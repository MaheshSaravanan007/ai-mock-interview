/**
 * Progress tracking using localStorage.
 * Stores session scores, practice streaks, category-level scores, and weakest areas.
 */

interface SessionEntry {
    interviewId: string;
    score: number;
    date: string;
    skillAverages: Record<string, number>;
    questionCount?: number;
    verdict?: string;
}

const STORAGE_KEY = "interview_progress";
const STREAK_KEY = "interview_streak";

const loadProgress = (): SessionEntry[] => {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        return raw ? JSON.parse(raw) : [];
    } catch {
        return [];
    }
};

const saveProgress = (entries: SessionEntry[]) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
};

/**
 * Record a completed session's score with category-level breakdowns
 */
export const recordSession = (
    interviewId: string,
    score: number,
    skillAverages: Record<string, number>,
    questionCount?: number,
    verdict?: string
) => {
    const entries = loadProgress();
    // Avoid duplicates
    const existing = entries.findIndex((e) => e.interviewId === interviewId);
    const entry: SessionEntry = {
        interviewId,
        score,
        date: new Date().toISOString().split("T")[0],
        skillAverages,
        questionCount,
        verdict,
    };

    if (existing >= 0) {
        entries[existing] = entry;
    } else {
        entries.push(entry);
    }
    saveProgress(entries);
    updateStreak();
};

/**
 * Get full score history for line chart — includes category-level scores
 */
export const getScoreHistory = (): {
    date: string;
    score: number;
    technical: number;
    clarity: number;
    communication: number;
    relevance: number;
    completeness: number;
    problem_solving: number;
}[] => {
    return loadProgress().map((e) => ({
        date: e.date,
        score: e.score,
        technical: e.skillAverages?.technical_accuracy ?? 0,
        clarity: e.skillAverages?.clarity ?? 0,
        communication: e.skillAverages?.communication ?? 0,
        relevance: e.skillAverages?.relevance ?? 0,
        completeness: e.skillAverages?.completeness ?? 0,
        problem_solving: e.skillAverages?.problem_solving ?? 0,
    }));
};

/**
 * Get practice streak (consecutive unique days)
 */
const updateStreak = () => {
    const today = new Date().toISOString().split("T")[0];
    const streakData = JSON.parse(localStorage.getItem(STREAK_KEY) || '{"lastDate":"","count":0}');

    if (streakData.lastDate === today) return; // Already counted today

    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = yesterday.toISOString().split("T")[0];

    if (streakData.lastDate === yesterdayStr) {
        streakData.count += 1;
    } else {
        streakData.count = 1;
    }
    streakData.lastDate = today;
    localStorage.setItem(STREAK_KEY, JSON.stringify(streakData));
};

export const getStreak = (): number => {
    try {
        const data = JSON.parse(localStorage.getItem(STREAK_KEY) || '{"count":0}');
        return data.count || 0;
    } catch {
        return 0;
    }
};

/**
 * Get the most improved skill (comparing last 3 sessions)
 */
export const getMostImprovedSkill = (): string | null => {
    const entries = loadProgress();
    if (entries.length < 2) return null;

    const recent = entries.slice(-3);
    const first = recent[0].skillAverages;
    const last = recent[recent.length - 1].skillAverages;

    let bestImprovement = -Infinity;
    let bestSkill: string | null = null;

    for (const skill of Object.keys(last)) {
        const improvement = (last[skill] || 0) - (first[skill] || 0);
        if (improvement > bestImprovement) {
            bestImprovement = improvement;
            bestSkill = skill;
        }
    }

    return bestImprovement > 0 ? bestSkill : null;
};

/**
 * Get areas still needing work (lowest average across last 3 sessions)
 */
export const getWeakAreas = (): string[] => {
    const entries = loadProgress();
    if (entries.length === 0) return [];

    const recent = entries.slice(-3);
    const skillTotals: Record<string, { sum: number; count: number }> = {};

    for (const entry of recent) {
        for (const [skill, score] of Object.entries(entry.skillAverages)) {
            if (!skillTotals[skill]) skillTotals[skill] = { sum: 0, count: 0 };
            skillTotals[skill].sum += score;
            skillTotals[skill].count += 1;
        }
    }

    return Object.entries(skillTotals)
        .map(([skill, data]) => ({ skill, avg: data.sum / data.count }))
        .filter((s) => s.avg < 6)
        .sort((a, b) => a.avg - b.avg)
        .slice(0, 3)
        .map((s) => s.skill);
};
