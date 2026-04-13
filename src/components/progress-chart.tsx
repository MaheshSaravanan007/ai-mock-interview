import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from "recharts";
import { getScoreHistory, getStreak, getMostImprovedSkill, getWeakAreas } from "@/lib/progress-tracker";
import { useMemo, useState } from "react";
import { Flame, TrendingUp, AlertTriangle } from "lucide-react";

const LINES = [
    { key: "score", label: "Overall", color: "#1D9E75", default: true },
    { key: "technical", label: "Technical", color: "#EF9F27", default: false },
    { key: "clarity", label: "Clarity", color: "#7F77DD", default: false },
    { key: "communication", label: "Communication", color: "#D85A30", default: false },
    { key: "relevance", label: "Relevance", color: "#378ADD", default: false },
    { key: "completeness", label: "Completeness", color: "#3B82F6", default: false },
];

export const ProgressChart = () => {
    const history = useMemo(() => getScoreHistory(), []);
    const streak = useMemo(() => getStreak(), []);
    const mostImproved = useMemo(() => getMostImprovedSkill(), []);
    const weakAreas = useMemo(() => getWeakAreas(), []);

    // Track which lines are visible (Overall always on by default)
    const [visibleLines, setVisibleLines] = useState<Set<string>>(
        new Set(LINES.filter(l => l.default).map(l => l.key))
    );

    const toggleLine = (key: string) => {
        setVisibleLines(prev => {
            const next = new Set(prev);
            if (next.has(key)) {
                // Don't allow removing the last line
                if (next.size > 1) next.delete(key);
            } else {
                next.add(key);
            }
            return next;
        });
    };

    if (history.length === 0) {
        return (
            <div className="text-center py-8 text-gray-400">
                <p className="text-sm">Complete more sessions to see your progress over time.</p>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <h3 className="text-lg font-bold text-gray-800">Progress Over Time</h3>

            {/* Stats row */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="flex items-center gap-3 p-3 bg-orange-50 rounded-lg border border-orange-100">
                    <Flame className="w-5 h-5 text-orange-500" />
                    <div>
                        <p className="text-xl font-black text-orange-600">{streak}</p>
                        <p className="text-[10px] text-orange-400 uppercase tracking-wide font-semibold">Day Streak</p>
                    </div>
                </div>
                {mostImproved && (
                    <div className="flex items-center gap-3 p-3 bg-emerald-50 rounded-lg border border-emerald-100">
                        <TrendingUp className="w-5 h-5 text-emerald-500" />
                        <div>
                            <p className="text-sm font-bold text-emerald-700 capitalize">{mostImproved.replace(/_/g, " ")}</p>
                            <p className="text-[10px] text-emerald-400 uppercase tracking-wide font-semibold">Most Improved</p>
                        </div>
                    </div>
                )}
                {weakAreas.length > 0 && (
                    <div className="flex items-center gap-3 p-3 bg-red-50 rounded-lg border border-red-100">
                        <AlertTriangle className="w-5 h-5 text-red-400" />
                        <div>
                            <div className="flex flex-wrap gap-1">
                                {weakAreas.map((area) => (
                                    <span key={area} className="text-xs font-medium text-red-600 capitalize bg-red-100 px-1.5 py-0.5 rounded">
                                        {area.replace(/_/g, " ")}
                                    </span>
                                ))}
                            </div>
                            <p className="text-[10px] text-red-400 uppercase tracking-wide font-semibold mt-0.5">Needs Work</p>
                        </div>
                    </div>
                )}
            </div>

            {/* Line toggle buttons */}
            <div className="flex flex-wrap gap-2">
                {LINES.map((line) => (
                    <button
                        key={line.key}
                        onClick={() => toggleLine(line.key)}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all border ${
                            visibleLines.has(line.key)
                                ? "text-white shadow-sm"
                                : "bg-white text-gray-500 border-gray-200 hover:border-gray-300"
                        }`}
                        style={visibleLines.has(line.key) ? { backgroundColor: line.color, borderColor: line.color } : {}}
                    >
                        {line.label}
                    </button>
                ))}
            </div>

            {/* Multi-line chart */}
            <div className="w-full h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={history}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                        <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#94a3b8" }} />
                        <YAxis domain={[0, 10]} tick={{ fontSize: 11, fill: "#94a3b8" }} />
                        <Tooltip
                            contentStyle={{
                                backgroundColor: "#1e293b",
                                border: "none",
                                borderRadius: "8px",
                                color: "#f8fafc",
                                fontSize: "13px",
                            }}
                            formatter={(value: number | string, name: number | string) => {
                                const lineConfig = LINES.find(l => l.key === String(name));
                                return [`${Number(value)}/10`, lineConfig?.label || String(name)];
                            }}
                        />
                        <Legend
                            verticalAlign="bottom"
                            height={30}
                            formatter={(value: string) => {
                                const lineConfig = LINES.find(l => l.key === value);
                                return lineConfig?.label || value;
                            }}
                        />
                        {LINES.filter(l => visibleLines.has(l.key)).map((line) => (
                            <Line
                                key={line.key}
                                type="monotone"
                                dataKey={line.key}
                                name={line.key}
                                stroke={line.color}
                                strokeWidth={line.key === "score" ? 2.5 : 1.5}
                                dot={{ r: line.key === "score" ? 4 : 3, fill: line.color, stroke: "#fff", strokeWidth: 2 }}
                                activeDot={{ r: 6 }}
                                strokeDasharray={line.key === "score" ? undefined : "5 5"}
                            />
                        ))}
                    </LineChart>
                </ResponsiveContainer>
            </div>
        </div>
    );
};
