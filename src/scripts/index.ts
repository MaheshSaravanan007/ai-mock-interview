import Groq from "groq-sdk";

const apiKey = import.meta.env.VITE_GROQ_API_KEY;
if (!apiKey) {
  throw new Error("Missing VITE_GROQ_API_KEY");
}

const groq = new Groq({
  apiKey,
  dangerouslyAllowBrowser: true,
});

const defaultModelCandidates = [
  "llama-3.3-70b-versatile",
  "llama-3.1-8b-instant",
  "mixtral-8x7b-32768",
];

const envModelCandidates = (import.meta.env.VITE_GROQ_MODEL || "")
  .split(",")
  .map((value: string) => value.trim())
  .filter(Boolean);

const modelCandidates = Array.from(
  new Set([...envModelCandidates, ...defaultModelCandidates])
);

export const sendPromptToAI = async (prompt: string) => {
  const failures: string[] = [];
  const timeoutMs = 15000;

  for (const modelName of modelCandidates) {
    try {
      const chatCompletion = await Promise.race([
        groq.chat.completions.create({
          messages: [
            {
              role: "user",
              content: prompt,
            },
          ],
          model: modelName,
          temperature: 1,
          max_tokens: 2048,
          top_p: 0.95,
          response_format: { type: "json_object" },
        }),
        new Promise<never>((_, reject) =>
          setTimeout(
            () => reject(new Error(`Request timeout after ${timeoutMs}ms`)),
            timeoutMs
          )
        ),
      ]);

      const content = chatCompletion.choices[0]?.message?.content;
      if (!content) {
        throw new Error("Empty response from Groq");
      }
      return content;
    } catch (error) {
      failures.push(
        `${modelName}: ${(error as Error)?.message || "unknown error"}`
      );
    }
  }

  throw new Error(`Groq request failed. ${failures.join(" | ")}`);
};
