export const MainRoutes = [
  {
    label: "Home",
    href: "/",
  },
  {
    label: "Contact Us",
    href: "/contact",
  },
  {
    label: "About Us",
    href: "/about",
  },
  {
    label: "Services",
    href: "/services",
  },
];

/**
 * Normalize a questions array that may be malformed from AI responses.
 * Handles: nested arrays, error objects, missing fields, etc.
 * Always returns a flat array of { question: string; answer: string }.
 */
export const normalizeQuestions = (
  raw: unknown
): { question: string; answer: string }[] => {
  if (!raw || !Array.isArray(raw)) return [];

  // Flatten one level of nesting (e.g. [{error}, [{q,a},{q,a}]])
  const flattened: unknown[] = [];
  for (const item of raw) {
    if (Array.isArray(item)) {
      flattened.push(...item);
    } else {
      flattened.push(item);
    }
  }

  // Normalize keys aggressively (looks for 'question' or 'q' and 'answer' or 'a')
  const normalizedKeys = flattened.map((item) => {
    if (typeof item === "object" && item !== null) {
      const obj = item as Record<string, unknown>;
      let q = "";
      let a = "";
      
      for (const key in obj) {
        const lowerKey = key.toLowerCase();
        if (lowerKey.includes("question") || lowerKey === "q") {
          q = typeof obj[key] === "string" ? obj[key] as string : JSON.stringify(obj[key] || "");
        }
        if (lowerKey.includes("answer") || lowerKey === "a") {
          a = typeof obj[key] === "string" ? obj[key] as string : JSON.stringify(obj[key] || "");
        }
      }
      
      if (q) {
        return { question: q.trim(), answer: a.trim() };
      }
    }
    return item;
  });

  // Keep only objects that successfully matched a question string
  return normalizedKeys.filter(
    (item): item is { question: string; answer: string } =>
      typeof item === "object" &&
      item !== null &&
      "question" in item &&
      typeof (item as Record<string, unknown>).question === "string" &&
      (item as Record<string, unknown>).question !== ""
  );
};
