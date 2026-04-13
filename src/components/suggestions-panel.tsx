import { BookOpen, Code, FileText, Lightbulb } from "lucide-react";
import type { Suggestion } from "@/types";

interface SuggestionsPanelProps {
    suggestions: Suggestion[];
}

const TYPE_CONFIG: Record<string, { bg: string; text: string; border: string; label: string; icon: JSX.Element }> = {
    study_topic: {
        bg: "bg-[#E6F1FB]",
        text: "text-[#185FA5]",
        border: "border-l-[#185FA5]",
        label: "Study",
        icon: <BookOpen className="w-4 h-4" />,
    },
    practice_skill: {
        bg: "bg-[#EAF3DE]",
        text: "text-[#3B6D11]",
        border: "border-l-[#3B6D11]",
        label: "Practice",
        icon: <Code className="w-4 h-4" />,
    },
    answer_structure: {
        bg: "bg-[#FAEEDA]",
        text: "text-[#854F0B]",
        border: "border-l-[#854F0B]",
        label: "Structure",
        icon: <FileText className="w-4 h-4" />,
    },
};

export const SuggestionsPanel = ({ suggestions }: SuggestionsPanelProps) => {
    if (!suggestions || suggestions.length === 0) return null;

    // Sort by priority (highest first)
    const sorted = [...suggestions].sort((a, b) => b.priority - a.priority);

    return (
        <div className="space-y-4">
            <div className="flex items-center gap-2 mb-2">
                <Lightbulb className="w-5 h-5 text-amber-500" />
                <h3 className="text-lg font-bold text-gray-800">Smart Suggestions</h3>
            </div>

            <div className="space-y-3">
                {sorted.map((suggestion, i) => {
                    const config = TYPE_CONFIG[suggestion.category] || TYPE_CONFIG.study_topic;
                    return (
                        <div
                            key={i}
                            className={`border rounded-xl p-4 border-l-4 ${config.border} bg-white shadow-sm transition-all hover:shadow-md`}
                        >
                            <div className="flex items-start justify-between gap-3 mb-2">
                                <div className="flex items-center gap-2">
                                    <span className={config.text}>{config.icon}</span>
                                    <span className="text-sm font-semibold text-gray-800">
                                        Suggestion #{i + 1}
                                    </span>
                                </div>
                                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${config.bg} ${config.text}`}>
                                    {config.label}
                                </span>
                            </div>
                            <p className="text-sm text-gray-600 leading-relaxed mb-2">{suggestion.tip}</p>
                            {suggestion.resource && (
                                <a
                                    href={suggestion.resource}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className={`text-xs font-medium ${config.text} hover:underline inline-flex items-center gap-1`}
                                >
                                    📎 Learn more →
                                </a>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
};
