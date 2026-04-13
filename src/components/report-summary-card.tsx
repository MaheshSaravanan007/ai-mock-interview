import { cn } from "@/lib/utils";
import { Trophy, Target, TrendingUp, AlertTriangle } from "lucide-react";

interface ReportSummaryCardProps {
    overallScore: number;
    verdict: string;
    totalQuestions: number;
    answeredQuestions: number;
    topStrength: string;
    biggestGap: string;
}

const getVerdictStyles = (verdict: string) => {
    switch (verdict) {
        case "Interview Ready":
            return { bg: "bg-emerald-50 border-emerald-200", text: "text-emerald-700", badge: "bg-emerald-500" };
        case "Strong Candidate":
            return { bg: "bg-blue-50 border-blue-200", text: "text-blue-700", badge: "bg-blue-500" };
        default:
            return { bg: "bg-amber-50 border-amber-200", text: "text-amber-700", badge: "bg-amber-500" };
    }
};

const getScoreColor = (score: number) => {
    if (score >= 7) return "text-emerald-500";
    if (score >= 4) return "text-amber-500";
    return "text-red-500";
};

export const ReportSummaryCard = ({
    overallScore,
    verdict,
    totalQuestions,
    answeredQuestions,
    topStrength,
    biggestGap,
}: ReportSummaryCardProps) => {
    const styles = getVerdictStyles(verdict);

    return (
        <div className={cn("rounded-xl border-2 p-6 shadow-sm", styles.bg)}>
            {/* Top row: Verdict + Score */}
            <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                    <Trophy className={cn("w-8 h-8", styles.text)} />
                    <div>
                        <span className={cn("px-3 py-1 rounded-full text-xs font-bold text-white", styles.badge)}>
                            {verdict}
                        </span>
                        <p className="text-sm text-gray-500 mt-1">Interview Performance</p>
                    </div>
                </div>
                <div className="text-center">
                    <p className={cn("text-4xl font-black", getScoreColor(overallScore))}>
                        {overallScore.toFixed(1)}
                    </p>
                    <p className="text-xs text-gray-400 font-medium">out of 10</p>
                </div>
            </div>

            {/* Stats row */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="flex items-center gap-2 bg-white/60 rounded-lg p-3">
                    <Target className="w-4 h-4 text-indigo-500" />
                    <div>
                        <p className="text-lg font-bold text-gray-800">{answeredQuestions}/{totalQuestions}</p>
                        <p className="text-[10px] text-gray-500 uppercase tracking-wide">Questions</p>
                    </div>
                </div>
                <div className="flex items-center gap-2 bg-white/60 rounded-lg p-3">
                    <TrendingUp className="w-4 h-4 text-emerald-500" />
                    <div>
                        <p className="text-sm font-semibold text-gray-800 truncate">{topStrength}</p>
                        <p className="text-[10px] text-gray-500 uppercase tracking-wide">Top Strength</p>
                    </div>
                </div>
                <div className="flex items-center gap-2 bg-white/60 rounded-lg p-3 md:col-span-2">
                    <AlertTriangle className="w-4 h-4 text-amber-500" />
                    <div>
                        <p className="text-sm font-semibold text-gray-800 truncate">{biggestGap}</p>
                        <p className="text-[10px] text-gray-500 uppercase tracking-wide">Needs Work</p>
                    </div>
                </div>
            </div>
        </div>
    );
};
