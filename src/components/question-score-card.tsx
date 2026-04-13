import { cn } from "@/lib/utils";
import { RotateCcw, ChevronDown, ChevronUp } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { isNewSkillRatings, type UserAnswer } from "@/types";

interface QuestionScoreCardProps {
    answer: UserAnswer;
    index: number;
    interviewId: string;
}

const getRatingBadge = (rating: number) => {
    if (rating >= 7) return { bg: "bg-[#EAF3DE]", text: "text-[#3B6D11]", label: "Strong" };
    if (rating >= 4) return { bg: "bg-[#FAEEDA]", text: "text-[#854F0B]", label: "Fair" };
    return { bg: "bg-[#FCEBEB]", text: "text-[#A32D2D]", label: "Weak" };
};

const DIMENSION_COLORS: Record<string, string> = {
    relevance: "#1D9E75",
    completeness: "#378ADD",
    clarity: "#7F77DD",
    technical_accuracy: "#EF9F27",
    communication: "#D85A30",
    problem_solving: "#3B82F6",
};

const DIMENSION_LABELS: Record<string, string> = {
    relevance: "Relevance",
    completeness: "Completeness",
    clarity: "Clarity",
    technical_accuracy: "Technical",
    communication: "Communication",
    problem_solving: "Problem Solving",
};

export const QuestionScoreCard = ({ answer, index, interviewId }: QuestionScoreCardProps) => {
    const [expanded, setExpanded] = useState(false);
    const badge = getRatingBadge(answer.rating);

    // Extract missing concepts from feedback text (keywords in quotes or after "missed"/"missing")
    const missingConcepts: string[] = [];
    if (answer.feedback) {
        const matches = answer.feedback.match(/[""]([^""]+)[""]|missed?\s+(?:the\s+)?(?:concept\s+of\s+)?(\w[\w\s]{2,30})/gi);
        if (matches) {
            matches.slice(0, 5).forEach((m) => {
                const clean = m.replace(/[""]/g, "").replace(/^missed?\s+(the\s+)?(concept\s+of\s+)?/i, "").trim();
                if (clean.length > 2 && clean.length < 40) missingConcepts.push(clean);
            });
        }
    }

    return (
        <div className="border rounded-xl overflow-hidden bg-white shadow-sm transition-all hover:shadow-md">
            {/* Header */}
            <button
                onClick={() => setExpanded(!expanded)}
                className="w-full flex items-center justify-between px-5 py-4 hover:bg-gray-50/50 transition-colors text-left"
            >
                <div className="flex items-center gap-3 flex-1 min-w-0">
                    <span className="text-xs font-bold text-gray-400 min-w-[28px]">Q{index + 1}</span>
                    <p className="text-sm font-medium text-gray-800 truncate">{answer.question}</p>
                </div>
                <div className="flex items-center gap-2 ml-3">
                    <span className={cn("px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap", badge.bg, badge.text)}>
                        {answer.rating}/10 · {badge.label}
                    </span>
                    {expanded ? (
                        <ChevronUp className="w-4 h-4 text-gray-400 shrink-0" />
                    ) : (
                        <ChevronDown className="w-4 h-4 text-gray-400 shrink-0" />
                    )}
                </div>
            </button>

            {/* Expanded content */}
            {expanded && (
                <div className="px-5 pb-5 space-y-4 border-t">
                    {/* Mini dimension bars for this question */}
                    {answer.skills && isNewSkillRatings(answer.skills) && (
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mt-4">
                            {Object.entries(answer.skills).map(([key, val]) => (
                                <div key={key} className="space-y-1">
                                    <div className="flex items-center justify-between">
                                        <span className="text-[11px] font-medium text-gray-500">
                                            {DIMENSION_LABELS[key] || key}
                                        </span>
                                        <span className="text-[11px] font-bold" style={{ color: DIMENSION_COLORS[key] || "#888" }}>
                                            {val.score}/10
                                        </span>
                                    </div>
                                    <div className="w-full h-1.5 rounded-full bg-gray-100 overflow-hidden">
                                        <div
                                            className="h-full rounded-full transition-all duration-700"
                                            style={{
                                                width: `${val.score * 10}%`,
                                                backgroundColor: DIMENSION_COLORS[key] || "#888",
                                            }}
                                        />
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    {/* User answer vs ideal answer — side by side */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
                        <div className="p-4 bg-gray-50 rounded-lg">
                            <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-2">Your Answer</p>
                            <p className="text-sm text-gray-700 leading-relaxed">{answer.user_ans}</p>
                        </div>
                        <div className="p-4 bg-[#EAF3DE] rounded-lg">
                            <p className="text-[11px] font-bold text-[#3B6D11] uppercase tracking-wider mb-2">Ideal Answer</p>
                            <p className="text-sm text-gray-700 leading-relaxed">{answer.correct_ans}</p>
                        </div>
                    </div>

                    {/* Missing concepts */}
                    {missingConcepts.length > 0 && (
                        <div className="mt-2">
                            <p className="text-[11px] font-bold text-[#A32D2D] uppercase tracking-wider mb-2">Missing Concepts</p>
                            <div className="flex flex-wrap gap-2">
                                {missingConcepts.map((concept, i) => (
                                    <span key={i} className="bg-[#FCEBEB] text-[#A32D2D] px-2.5 py-1 rounded-full text-xs font-medium">
                                        {concept}
                                    </span>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Summary */}
                    {answer.summary && (
                        <div className="p-3 bg-blue-50/60 rounded-lg border border-blue-100 mt-2">
                            <p className="text-[11px] font-bold text-blue-600 uppercase tracking-wider mb-1">Summary</p>
                            <p className="text-sm text-gray-700 leading-relaxed">{answer.summary}</p>
                        </div>
                    )}

                    {/* Feedback + Retry */}
                    <div className="flex items-start justify-between gap-4 mt-2">
                        {answer.feedback && (
                            <div className="flex-1 p-3 bg-indigo-50/50 rounded-lg border border-indigo-100">
                                <p className="text-[11px] font-bold text-indigo-500 uppercase tracking-wider mb-1">AI Feedback</p>
                                <p className="text-sm text-gray-600 leading-relaxed">{answer.feedback}</p>
                            </div>
                        )}
                        {answer.rating < 6 && (
                            <Link to={`/generate/interview/${interviewId}/start`} className="shrink-0">
                                <button className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-600 bg-white border rounded-lg hover:bg-gray-50 hover:border-gray-300 transition-all">
                                    <RotateCcw className="w-3.5 h-3.5" />
                                    Retry
                                </button>
                            </Link>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};
