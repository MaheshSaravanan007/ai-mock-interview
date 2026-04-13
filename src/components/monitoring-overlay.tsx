import { cn } from "@/lib/utils";
import type { FaceMetrics } from "@/lib/face-monitor";

interface MonitoringOverlayProps extends FaceMetrics {
    isModelLoading: boolean;
    hasModelError: boolean;
    isActive: boolean;
}

const getColor = (value: number) => {
    if (value >= 70) return { text: "text-emerald-400", ring: "ring-emerald-500/30" };
    if (value >= 40) return { text: "text-yellow-400", ring: "ring-yellow-500/30" };
    return { text: "text-red-400", ring: "ring-red-500/30" };
};

const getLabel = (value: number) => {
    if (value >= 70) return "Good";
    if (value >= 40) return "Fair";
    return "Low";
};

const CircularGauge = ({
    value,
    label,
    icon,
}: {
    value: number;
    label: string;
    icon: string;
}) => {
    const colors = getColor(value);
    const circumference = 2 * Math.PI * 28;
    const strokeDashoffset = circumference - (value / 100) * circumference;

    return (
        <div className="flex flex-col items-center gap-0.5">
            <div className={cn("relative w-14 h-14 rounded-full ring-2", colors.ring)}>
                <svg className="w-full h-full -rotate-90" viewBox="0 0 64 64">
                    <circle
                        cx="32" cy="32" r="28"
                        stroke="rgba(255,255,255,0.1)"
                        strokeWidth="4" fill="none"
                    />
                    <circle
                        cx="32" cy="32" r="28"
                        stroke="currentColor"
                        strokeWidth="4" fill="none"
                        strokeDasharray={circumference}
                        strokeDashoffset={strokeDashoffset}
                        strokeLinecap="round"
                        className={cn("transition-all duration-500", colors.text)}
                    />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-xs">{icon}</span>
                    <span className={cn("text-[9px] font-bold", colors.text)}>
                        {Math.round(value)}%
                    </span>
                </div>
            </div>
            <span className="text-[8px] font-medium text-white/80 tracking-wide uppercase">
                {label}
            </span>
            <span className={cn("text-[7px] font-semibold", colors.text)}>
                {getLabel(value)}
            </span>
        </div>
    );
};

/* Nervousness uses an inverted color scale (high = bad) */
const getNervColor = (value: number) => {
    if (value <= 30) return "text-emerald-400";
    if (value <= 60) return "text-yellow-400";
    return "text-red-400";
};

export const MonitoringOverlay = ({
    confidence,
    gaze,
    posture,
    engagement,
    nervousness,
    dominantExpression,
    isModelLoading,
    hasModelError,
    isActive,
}: MonitoringOverlayProps) => {
    if (!isActive) return null;

    if (isModelLoading) {
        return (
            <div className="absolute bottom-2 left-2 right-2 bg-black/60 backdrop-blur-sm rounded-lg px-3 py-2 flex items-center justify-center">
                <div className="flex items-center gap-2 text-white/70">
                    <div className="w-3 h-3 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                    <span className="text-xs">Loading MediaPipe models…</span>
                </div>
            </div>
        );
    }

    if (hasModelError) {
        return (
            <div className="absolute bottom-2 left-2 right-2 bg-red-600/80 backdrop-blur-sm rounded-lg px-3 py-2 text-white text-xs text-center">
                Failed to load MediaPipe models. Check browser console.
            </div>
        );
    }

    return (
        <div className="absolute bottom-1 left-1 right-1 bg-black/60 backdrop-blur-sm rounded-lg px-2 py-2">
            {/* Gauges row */}
            <div className="flex items-center justify-around">
                <CircularGauge value={confidence} label="Confidence" icon="😊" />
                <CircularGauge value={gaze} label="Eye Contact" icon="👁️" />
                <CircularGauge value={posture} label="Posture" icon="🧍" />
                <CircularGauge value={engagement} label="Engagement" icon="🎯" />
            </div>

            {/* Bottom info bar */}
            <div className="mt-1 flex items-center justify-between px-2">
                <span className="text-[8px] text-white/50">
                    Mood: <span className="text-white/70 capitalize">{dominantExpression}</span>
                </span>
                <span className={cn("text-[8px] font-semibold", getNervColor(nervousness))}>
                    Nervousness: {Math.round(nervousness)}%
                </span>
            </div>
        </div>
    );
};
