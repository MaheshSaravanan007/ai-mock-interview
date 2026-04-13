import { useMemo } from "react";

interface DimensionBarProps {
    label: string;
    score: number;
    maxScore?: number;
    color: string;
}

const DimensionBar = ({ label, score, maxScore = 10, color }: DimensionBarProps) => {
    const percentage = Math.min((score / maxScore) * 100, 100);

    return (
        <div className="space-y-1.5">
            <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-700">{label}</span>
                <span className="text-sm font-bold" style={{ color }}>{score}/{maxScore}</span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-gray-100 overflow-hidden">
                <div
                    className="h-full rounded-full transition-all duration-1000 ease-out"
                    style={{ width: `${percentage}%`, backgroundColor: color }}
                />
            </div>
        </div>
    );
};

interface DimensionBarsProps {
    scores: {
        relevance?: number;
        completeness?: number;
        clarity?: number;
        technical_accuracy?: number;
        communication?: number;
        problem_solving?: number;
    };
}

const DIMENSIONS = [
    { key: "relevance", label: "Relevance", color: "#1D9E75" },
    { key: "completeness", label: "Completeness", color: "#378ADD" },
    { key: "clarity", label: "Clarity", color: "#7F77DD" },
    { key: "technical_accuracy", label: "Technical Accuracy", color: "#EF9F27" },
    { key: "communication", label: "Communication", color: "#D85A30" },
    { key: "problem_solving", label: "Problem Solving", color: "#3B82F6" },
];

export const DimensionBars = ({ scores }: DimensionBarsProps) => {
    const bars = useMemo(() =>
        DIMENSIONS.map((dim) => ({
            ...dim,
            score: (scores as Record<string, number>)[dim.key] || 0,
        })),
        [scores]
    );

    const overallWeighted = useMemo(() => {
        const weights: Record<string, number> = {
            relevance: 0.25,
            completeness: 0.2,
            clarity: 0.15,
            technical_accuracy: 0.2,
            communication: 0.1,
            problem_solving: 0.1,
        };
        let total = 0;
        for (const dim of DIMENSIONS) {
            total += ((scores as Record<string, number>)[dim.key] || 0) * (weights[dim.key] || 0);
        }
        return total;
    }, [scores]);

    return (
        <div className="space-y-5">
            <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-gray-800">Dimension Scores</h3>
                <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-500 uppercase tracking-wide">Weighted</span>
                    <span className="text-xl font-black text-gray-800">{overallWeighted.toFixed(1)}</span>
                    <span className="text-xs text-gray-400">/10</span>
                </div>
            </div>
            <div className="space-y-4">
                {bars.map((bar) => (
                    <DimensionBar
                        key={bar.key}
                        label={bar.label}
                        score={bar.score}
                        color={bar.color}
                    />
                ))}
            </div>
        </div>
    );
};
