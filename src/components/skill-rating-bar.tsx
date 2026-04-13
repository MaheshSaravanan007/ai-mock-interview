import { cn } from "@/lib/utils";

interface SkillRatingBarProps {
    skill: string;
    score: number;
    feedback: string;
    maxScore?: number;
}

const getSegmentColor = (index: number, score: number, maxScore: number) => {
    if (index >= score) return "bg-gray-200";

    const ratio = score / maxScore;
    if (ratio >= 0.7) return "bg-emerald-500";
    if (ratio >= 0.5) return "bg-yellow-500";
    return "bg-red-500";
};

export const SkillRatingBar = ({
    skill,
    score,
    feedback,
    maxScore = 5,
}: SkillRatingBarProps) => {
    // For maxScore=10, show 10 segments; for maxScore=5, show 5
    const segmentCount = maxScore;

    return (
        <div className="space-y-2">
            <div className="flex items-center justify-between">
                <h4 className="font-semibold text-sm text-gray-900">{skill}</h4>
            </div>

            <div className="flex items-center gap-1">
                {Array.from({ length: segmentCount }).map((_, i) => (
                    <div
                        key={i}
                        className={cn(
                            "h-2.5 flex-1 rounded-full transition-all duration-300",
                            getSegmentColor(i, score, maxScore)
                        )}
                    />
                ))}
                <span className="ml-2 text-sm font-semibold text-gray-600 min-w-[40px]">
                    {score}/{maxScore}
                </span>
            </div>

            <p className="text-xs text-gray-500 leading-relaxed">{feedback}</p>
        </div>
    );
};
