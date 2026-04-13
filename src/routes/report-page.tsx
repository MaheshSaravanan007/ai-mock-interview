import { supabase } from "@/config/supabase.config";
import { isNewSkillRatings, type Interview, type Suggestion, type UserAnswer } from "@/types";
import { useAuth } from "@clerk/clerk-react";
import { useEffect, useMemo, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { LoaderPage } from "./loader-page";
import { CustomBreadCrumb } from "@/components/custom-bread-crumb";
import { Headings } from "@/components/headings";
import { ReportSummaryCard } from "@/components/report-summary-card";
import { SkillRadarChart } from "@/components/radar-chart";
import { DimensionBars } from "@/components/dimension-bars";
import { QuestionScoreCard } from "@/components/question-score-card";
import { SuggestionsPanel } from "@/components/suggestions-panel";
import { ProgressChart } from "@/components/progress-chart";
import { ScoreBarChart } from "@/components/score-bar-chart";
import { generateSuggestions } from "@/lib/generate-suggestions";
import { recordSession } from "@/lib/progress-tracker";
import { exportReportAsPDF } from "@/lib/export-pdf";
import { getLocalAnswersByInterview, getLocalInterviewById } from "@/lib/local-interviews";
import { normalizeQuestions } from "@/lib/helpers";
import { Download, Loader } from "lucide-react";
import { Button } from "@/components/ui/button";

const SKILL_LABELS: Record<string, string> = {
    relevance: "Relevance",
    completeness: "Completeness",
    clarity: "Clarity",
    technical_accuracy: "Technical Accuracy",
    communication: "Communication",
    problem_solving: "Problem Solving",
};

export const ReportPage = () => {
    const { interviewId } = useParams<{ interviewId: string }>();
    const [interview, setInterview] = useState<Interview | null>(null);
    const [feedbacks, setFeedbacks] = useState<UserAnswer[]>([]);
    const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isGeneratingSuggestions, setIsGeneratingSuggestions] = useState(false);
    const [isExporting, setIsExporting] = useState(false);
    const { userId } = useAuth();
    const navigate = useNavigate();


    useEffect(() => {
        if (!interviewId || !userId) return;

        const fetchData = async () => {
            setIsLoading(true);
            try {
                // Fetch interview (local or Supabase)
                if (interviewId.startsWith("local-")) {
                    const localInterview = getLocalInterviewById(interviewId);
                    if (localInterview) {
                        setInterview(localInterview);
                    }
                } else {
                    const { data: interviewData } = await supabase
                        .from("interviews")
                        .select("*")
                        .eq("id", interviewId)
                        .single();

                    if (interviewData) {
                        setInterview({
                            id: interviewData.id,
                            position: interviewData.position,
                            description: interviewData.description,
                            experience: interviewData.experience,
                            userId: interviewData.user_id,
                            techStack: interviewData.tech_stack,
                            questions: normalizeQuestions(interviewData.questions),
                            createdAt: interviewData.created_at,
                            updateAt: interviewData.updated_at,
                        } as Interview);
                    }
                }

                // Fetch answers
                let answers: UserAnswer[] = [];
                
                if (interviewId.startsWith("local-")) {
                    const localAnswers = getLocalAnswersByInterview(interviewId);
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    answers = localAnswers.map((row: any) => ({
                        id: row.id,
                        mockIdRef: row.mock_id_ref,
                        question: row.question,
                        correct_ans: row.correct_ans,
                        user_ans: row.user_ans,
                        feedback: row.feedback,
                        rating: row.rating,
                        userId: row.user_id,
                        summary: row.summary || "",
                        skills: row.skills || null,
                        createdAt: row.created_at,
                        updateAt: row.updated_at,
                    }));
                } else {
                    const { data: answerData } = await supabase
                        .from("user_answers")
                        .select("*")
                        .eq("user_id", userId)
                        .eq("mock_id_ref", interviewId);

                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    answers = (answerData || []).map((row: any) => ({
                        id: row.id,
                        mockIdRef: row.mock_id_ref,
                        question: row.question,
                        correct_ans: row.correct_ans,
                        user_ans: row.user_ans,
                        feedback: row.feedback,
                        rating: row.rating,
                        userId: row.user_id,
                        summary: row.summary || "",
                        skills: row.skills || null,
                        createdAt: row.created_at,
                        updateAt: row.updated_at,
                    }));
                }

                setFeedbacks(answers);

                // Generate suggestions
                if (answers.length > 0) {
                    setIsGeneratingSuggestions(true);
                    const tips = await generateSuggestions(answers);
                    setSuggestions(tips);
                    setIsGeneratingSuggestions(false);
                }

                // Record to progress tracker with category-level data
                if (answers.length > 0) {
                    const avg = answers.reduce((s, a) => s + a.rating, 0) / answers.length;
                    const sklAvg = computeSkillAverages(answers);
                    const v = avg >= 7.5 ? "Interview Ready" : avg >= 5 ? "Strong Candidate" : "Needs Practice";
                    recordSession(interviewId, avg, sklAvg, answers.length, v);
                }
            } catch (error) {
                console.error("Failed to fetch report data:", error);
                toast.error("Failed to load report data");
            } finally {
                setIsLoading(false);
            }
        };

        fetchData();
    }, [interviewId, userId, navigate]);

    // Compute skill averages across all answers
    const computeSkillAverages = (answers: UserAnswer[]): Record<string, number> => {
        const totals: Record<string, { sum: number; count: number }> = {};

        for (const answer of answers) {
            if (!answer.skills) continue;
            if (isNewSkillRatings(answer.skills)) {
                for (const [key, val] of Object.entries(answer.skills)) {
                    if (!totals[key]) totals[key] = { sum: 0, count: 0 };
                    totals[key].sum += val.score;
                    totals[key].count += 1;
                }
            }
        }

        const averages: Record<string, number> = {};
        for (const [key, data] of Object.entries(totals)) {
            averages[key] = Math.round((data.sum / data.count) * 10) / 10;
        }
        return averages;
    };

    const skillAverages = useMemo(() => computeSkillAverages(feedbacks), [feedbacks]);

    const overallScore = useMemo(() => {
        if (feedbacks.length === 0) return 0;
        return feedbacks.reduce((s, f) => s + f.rating, 0) / feedbacks.length;
    }, [feedbacks]);

    const verdict = useMemo(() => {
        if (overallScore >= 7.5) return "Interview Ready";
        if (overallScore >= 5) return "Strong Candidate";
        return "Needs Practice";
    }, [overallScore]);

    const topStrength = useMemo(() => {
        const entries = Object.entries(skillAverages);
        if (entries.length === 0) return "N/A";
        const best = entries.sort(([, a], [, b]) => b - a)[0];
        return SKILL_LABELS[best[0]] || best[0];
    }, [skillAverages]);

    const biggestGap = useMemo(() => {
        const entries = Object.entries(skillAverages);
        if (entries.length === 0) return "N/A";
        const worst = entries.sort(([, a], [, b]) => a - b)[0];
        return SKILL_LABELS[worst[0]] || worst[0];
    }, [skillAverages]);

    const radarData = useMemo(() => {
        return Object.entries(skillAverages).map(([key, score]) => ({
            skill: SKILL_LABELS[key] || key,
            score,
            fullMark: 10,
        }));
    }, [skillAverages]);

    // Total questions: from interview object, fallback to feedbacks.length
    const totalQuestions = interview?.questions?.length || feedbacks.length;

    const handleExportPDF = async () => {
        setIsExporting(true);
        try {
            await exportReportAsPDF({
                overallScore,
                verdict,
                answeredQuestions: feedbacks.length,
                totalQuestions,
                skillAverages,
                feedbacks,
                suggestions,
                position: interview?.position,
            }, `${interview?.position || "interview"}-report-${new Date().toISOString().slice(0, 10)}.pdf`);
            toast.success("PDF exported successfully!");
        } catch (error) {
            console.error("PDF export failed:", error);
            toast.error("Failed to export PDF");
        } finally {
            setIsExporting(false);
        }
    };

    if (isLoading) {
        return <LoaderPage className="w-full h-[70vh]" />;
    }

    if (!interviewId) {
        return <Navigate to="/generate" replace />;
    }

    return (
        <div className="flex flex-col w-full gap-8 py-5">
            {/* Breadcrumb + Export */}
            <div className="flex items-center justify-between w-full gap-2">
                <CustomBreadCrumb
                    breadCrumbPage="Report"
                    breadCrumpItems={[
                        { label: "Mock Interviews", link: "/generate" },
                        {
                            label: `${interview?.position || "Interview"}`,
                            link: `/generate/interview/${interview?.id}`,
                        },
                    ]}
                />
                <Button
                    onClick={handleExportPDF}
                    disabled={isExporting || feedbacks.length === 0}
                    size="sm"
                    className="gap-2"
                >
                    {isExporting ? <Loader className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                    Export PDF
                </Button>
            </div>

            <Headings
                title="Interview Report"
                description={`Detailed performance analysis for your ${interview?.position || ""} mock interview.`}
            />

            {feedbacks.length === 0 ? (
                <div className="text-center py-16 text-gray-400">
                    <p className="text-lg mb-2">No answers recorded yet</p>
                    <p className="text-sm">Complete the interview first to see your report.</p>
                </div>
            ) : (
                <div id="report-container" className="space-y-8">
                    {/* ─── Section 1: Summary Card ─── */}
                    <ReportSummaryCard
                        overallScore={overallScore}
                        verdict={verdict}
                        totalQuestions={totalQuestions}
                        answeredQuestions={feedbacks.length}
                        topStrength={topStrength}
                        biggestGap={biggestGap}
                    />

                    {/* ─── Section 2: Radar Chart + Dimension Bars ─── */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        {radarData.length > 0 && (
                            <div className="bg-white rounded-xl border p-6 shadow-sm">
                                <h3 className="text-lg font-bold text-gray-800 mb-4">Skill Radar</h3>
                                <SkillRadarChart data={radarData} />
                            </div>
                        )}

                        <div className="bg-white rounded-xl border p-6 shadow-sm">
                            <DimensionBars scores={skillAverages} />
                        </div>
                    </div>

                    {/* ─── Section 2.5: Score Bar Chart ─── */}
                    <div className="bg-white rounded-xl border p-6 shadow-sm">
                        <ScoreBarChart feedbacks={feedbacks} />
                    </div>

                    {/* ─── Section 3: Per-Question Breakdown ─── */}
                    <div>
                        <Headings title="Per-Question Breakdown" isSubHeading />
                        <p className="text-sm text-muted-foreground -mt-2 mb-4">
                            Click any question to expand and see your answer vs. the ideal answer, dimension scores, and feedback.
                        </p>
                        <div className="space-y-3">
                            {feedbacks.map((answer, index) => (
                                <QuestionScoreCard
                                    key={answer.id}
                                    answer={answer}
                                    index={index}
                                    interviewId={interviewId || ""}
                                />
                            ))}
                        </div>
                    </div>

                    {/* ─── Section 4: Smart Suggestions ─── */}
                    <div className="bg-white rounded-xl border p-6 shadow-sm">
                        {isGeneratingSuggestions ? (
                            <div className="flex items-center justify-center h-32 gap-3 text-gray-400">
                                <Loader className="w-5 h-5 animate-spin" />
                                <p className="text-sm">Generating smart suggestions...</p>
                            </div>
                        ) : (
                            <SuggestionsPanel suggestions={suggestions} />
                        )}
                    </div>

                    {/* ─── Section 5: Progress Over Time ─── */}
                    <div className="bg-white rounded-xl border p-6 shadow-sm">
                        <ProgressChart />
                    </div>
                </div>
            )}
        </div>
    );
};
