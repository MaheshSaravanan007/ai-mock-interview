export interface User {
  id: string;
  name: string;
  email: string;
  imageUrl: string;
  createdAt: string;
  updateAt: string;
}

export interface Interview {
  id: string;
  position: string;
  description: string;
  experience: number;
  userId: string;
  techStack: string;
  questions: { question: string; answer: string }[];
  createdAt: string;
  updateAt: string;
}

export interface SkillScore {
  score: number;
  feedback: string;
}

/* 6-dimension scoring rubric */
export interface SkillRatings {
  relevance: SkillScore;
  completeness: SkillScore;
  clarity: SkillScore;
  technical_accuracy: SkillScore;
  communication: SkillScore;
  problem_solving: SkillScore;
}

/* Backwards compatibility: old 4-skill format from earlier answers */
export interface LegacySkillRatings {
  communication: SkillScore;
  problem_solving: SkillScore;
  collaboration: SkillScore;
  confidence: SkillScore;
}

export interface Suggestion {
  category: "study_topic" | "practice_skill" | "answer_structure";
  tip: string;
  resource?: string;
  priority: number;
}

export interface UserAnswer {
  id: string;
  mockIdRef: string;
  question: string;
  correct_ans: string;
  user_ans: string;
  feedback: string;
  rating: number;
  userId: string;
  summary?: string;
  skills?: SkillRatings | LegacySkillRatings;
  createdAt: string;
  updateAt: string;
}

export interface SessionReport {
  interviewId: string;
  overallScore: number;
  verdict: "Interview Ready" | "Strong Candidate" | "Needs Practice";
  topStrength: string;
  biggestGap: string;
  totalQuestions: number;
  answeredQuestions: number;
  suggestions: Suggestion[];
  skillAverages: Record<string, number>;
  createdAt: string;
}

/* Type guard: check if skills use the new 6-dimension format */
export const isNewSkillRatings = (
  skills: SkillRatings | LegacySkillRatings
): skills is SkillRatings => {
  return "relevance" in skills;
};
