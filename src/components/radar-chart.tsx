import { Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ResponsiveContainer, Tooltip } from "recharts";

interface SkillRadarChartProps {
    data: { skill: string; score: number; fullMark: number }[];
}

export const SkillRadarChart = ({ data }: SkillRadarChartProps) => {
    return (
        <div className="w-full h-[320px]">
            <ResponsiveContainer width="100%" height="100%">
                <RadarChart cx="50%" cy="50%" outerRadius="75%" data={data}>
                    <PolarGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <PolarAngleAxis
                        dataKey="skill"
                        tick={{ fill: "#64748b", fontSize: 12, fontWeight: 500 }}
                    />
                    <PolarRadiusAxis
                        angle={30}
                        domain={[0, 10]}
                        tick={{ fill: "#94a3b8", fontSize: 10 }}
                        tickCount={6}
                    />
                    <Radar
                        name="Score"
                        dataKey="score"
                        stroke="#6366f1"
                        fill="#6366f1"
                        fillOpacity={0.25}
                        strokeWidth={2}
                    />
                    <Tooltip
                        contentStyle={{
                            backgroundColor: "#1e293b",
                            border: "none",
                            borderRadius: "8px",
                            color: "#f8fafc",
                            fontSize: "13px",
                        }}
                        formatter={(value) => [`${value}/10`, "Score"]}
                    />
                </RadarChart>
            </ResponsiveContainer>
        </div>
    );
};
