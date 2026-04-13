import { sendPromptToAI } from "@/scripts";
import type { Suggestion, UserAnswer } from "@/types";
import { isNewSkillRatings } from "@/types";

/**
 * Generate smart, actionable suggestions based on the weakest answers.
 * Uses Groq API to analyze gaps and produce categorized improvement tips.
 */
export const generateSuggestions = async (
    feedbacks: UserAnswer[]
): Promise<Suggestion[]> => {
    if (feedbacks.length === 0) return [];

    // Sort by rating ascending — focus on the weakest answers
    const weakest = [...feedbacks]
        .sort((a, b) => a.rating - b.rating)
        .slice(0, 5); // Analyze up to 5 weakest answers

    const weakSummary = weakest
        .map((f, i) => {
            // Extract skill details if available
            let skillDetails = "";
            if (f.skills && isNewSkillRatings(f.skills)) {
                const entries = Object.entries(f.skills);
                const weakSkills = entries
                    .filter(([, v]) => v.score < 6)
                    .map(([k, v]) => `${k.replace(/_/g, " ")}: ${v.score}/10`)
                    .join(", ");
                if (weakSkills) {
                    skillDetails = `\n  Weak Dimensions: ${weakSkills}`;
                }
            }

            // Extract missing concepts from feedback
            const missingConcepts: string[] = [];
            if (f.feedback) {
                const matches = f.feedback.match(/["""]([^"""]+)["""]|missed?\s+(?:the\s+)?(?:concept\s+of\s+)?(\w[\w\s]{2,30})/gi);
                if (matches) {
                    matches.slice(0, 3).forEach((m) => {
                        const clean = m.replace(/["""]/g, "").replace(/^missed?\s+(the\s+)?(concept\s+of\s+)?/i, "").trim();
                        if (clean.length > 2 && clean.length < 40) missingConcepts.push(clean);
                    });
                }
            }

            return `
Question ${i + 1}: "${f.question}"
  User answered: "${f.user_ans.substring(0, 300)}"
  Ideal Answer: "${f.correct_ans.substring(0, 300)}"
  Score: ${f.rating}/10
  AI Feedback: "${f.feedback}"${skillDetails}
  Missing concepts: ${missingConcepts.length > 0 ? missingConcepts.join(", ") : "unclear"}
`;
        })
        .join("\n---\n");

    const prompt = `
You are a senior software engineering interview coach.

Analyze these interview answers that scored poorly. Compare the user's actual answers against the ideal answers and the AI feedback. Identify specific knowledge gaps, missed concepts, and structural weaknesses.

${weakSummary}

Based on your analysis, generate exactly 5 highly specific, actionable improvement suggestions. Each suggestion must:
- Reference the EXACT topic and concept from the question (e.g. "React state management", "load balancing", "SQL joins") — NEVER say "Answer 1" or "Question 2"
- Give a concrete action the user can take (not vague advice)
- Be prioritized by impact on interview performance

Categorize each suggestion as:
- "study_topic" — the user lacks knowledge in a specific technical concept
- "practice_skill" — the user needs hands-on practice (coding, mock interviews, whiteboarding)
- "answer_structure" — the user's answer was disorganized, too short, or missed the STAR format

Return ONLY valid JSON array, no markdown fences, no extra text:
[
  {
    "category": "study_topic",
    "tip": "specific actionable suggestion referencing what they missed, 2-3 sentences",
    "resource": "optional URL to a relevant learning resource, or empty string",
    "priority": 5
  }
]
`;

    try {
        const aiText = await sendPromptToAI(prompt);
        let cleanText = aiText.trim();
        // Strip markdown code fences if present
        cleanText = cleanText.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "");

        const parsed = JSON.parse(cleanText);
        const suggestions: Suggestion[] = Array.isArray(parsed) ? parsed : parsed.suggestions || [];
        return suggestions;
    } catch (error) {
        console.error("[Suggestions] Failed to generate:", error);
        return [];
    }
};
