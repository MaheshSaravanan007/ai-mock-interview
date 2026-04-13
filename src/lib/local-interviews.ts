import { Interview } from "@/types";

const LOCAL_INTERVIEWS_KEY = "local_mock_interviews_v1";

const readAll = (): Interview[] => {
  try {
    const raw = localStorage.getItem(LOCAL_INTERVIEWS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Interview[]) : [];
  } catch {
    return [];
  }
};

const writeAll = (interviews: Interview[]) => {
  localStorage.setItem(LOCAL_INTERVIEWS_KEY, JSON.stringify(interviews));
};

const toMillis = (value: unknown) => {
  if (typeof value === "string") {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? 0 : parsed;
  }

  if (
    typeof value === "object" &&
    value !== null &&
    "seconds" in (value as Record<string, unknown>)
  ) {
    return Number((value as { seconds: number }).seconds) * 1000;
  }

  return 0;
};

export const getLocalInterviewsByUser = (userId?: string | null): Interview[] => {
  if (!userId) return [];

  return readAll()
    .filter((item) => item.userId === userId)
    .sort((a, b) => toMillis((b as { createdAt?: unknown }).createdAt) - toMillis((a as { createdAt?: unknown }).createdAt));
};

export const getLocalInterviewById = (id: string): Interview | null => {
  return readAll().find((item) => item.id === id) || null;
};

export const saveLocalInterview = (
  interviewData: Omit<Interview, "id">
): Interview => {
  const current = readAll();
  const interview: Interview = {
    ...interviewData,
    id: `local-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
  };

  current.unshift(interview);
  writeAll(current);
  return interview;
};

const LOCAL_ANSWERS_KEY = "local_mock_answers_v1";

type LocalAnswer = Record<string, unknown> & {
  mock_id_ref?: string;
  question?: string;
  created_at?: string;
  id?: string;
};

const readAllAnswers = (): LocalAnswer[] => {
  try {
    const raw = localStorage.getItem(LOCAL_ANSWERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const writeAllAnswers = (answers: LocalAnswer[]) => {
  localStorage.setItem(LOCAL_ANSWERS_KEY, JSON.stringify(answers));
};

export const saveLocalAnswer = (answerData: LocalAnswer): LocalAnswer => {
  const current = readAllAnswers();
  // Check if answer already exists for this question
  const existingIdx = current.findIndex(
    (a) => a.mock_id_ref === answerData.mock_id_ref && a.question === answerData.question
  );

  const answer = {
    ...answerData,
    id: `local-ans-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    created_at: new Date().toISOString(),
  };

  if (existingIdx >= 0) {
    current[existingIdx] = { ...current[existingIdx], ...answer, created_at: current[existingIdx].created_at };
  } else {
    current.push(answer);
  }
  
  writeAllAnswers(current);
  return answer;
};

export const getLocalAnswersByInterview = (interviewId: string): LocalAnswer[] => {
  return readAllAnswers().filter((a) => a.mock_id_ref === interviewId);
};
