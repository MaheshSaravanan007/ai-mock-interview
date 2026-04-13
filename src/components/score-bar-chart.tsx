import { BarChart, Bar, XAxis, YAxis, Tooltip, Cell, ResponsiveContainer, CartesianGrid } from "recharts";
import type { UserAnswer } from "@/types";

interface ScoreBarChartProps {
    feedbacks: UserAnswer[];
}

const getBarColor = (score: number): string => {
    if (score >= 7) return "#1D9E75";
    if (score >= 4) return "#EF9F27";
    return "#E24B4A";
};

export const ScoreBarChart = ({ feedbacks }: ScoreBarChartProps) => {
    if (feedbacks.length === 0) return null;

    const barData = feedbacks.map((r, i) => ({
        name: `Q${i + 1}`,
        score: r.rating,
        fill: getBarColor(r.rating),
    }));

    return (
        <div className="space-y-4">
            <h3 className="text-lg font-bold text-gray-800">Per-Question Scores</h3>
            <div className="w-full h-[200px]">
                <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={barData} barSize={32}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                        <XAxis dataKey="name" tick={{ fontSize: 12, fill: "#64748b" }} />
                        <YAxis domain={[0, 10]} tick={{ fontSize: 12, fill: "#64748b" }} />
                        <Tooltip
                            contentStyle={{
                                backgroundColor: "#1e293b",
                                border: "none",
                                borderRadius: "8px",
                                color: "#f8fafc",
                                fontSize: "13px",
                            }}
                            formatter={(v: number) => [`${v}/10`, "Score"]}
                        />
                        <Bar dataKey="score" radius={[6, 6, 0, 0]}>
                            {barData.map((entry, i) => (
                                <Cell key={i} fill={entry.fill} />
                            ))}
                        </Bar>
                    </BarChart>
                </ResponsiveContainer>
            </div>
        </div>
    );
};
