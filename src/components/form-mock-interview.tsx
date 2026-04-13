import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormProvider, useForm } from "react-hook-form";

import { Interview } from "@/types";

import { CustomBreadCrumb } from "./custom-bread-crumb";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@clerk/clerk-react";
import { toast } from "sonner";
import { Headings } from "./headings";
import { Button } from "./ui/button";
import { Loader, Trash2 } from "lucide-react";
import { Separator } from "./ui/separator";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "./ui/form";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";
import { sendPromptToAI } from "@/scripts";
import { supabase } from "@/config/supabase.config";
import { saveLocalInterview } from "@/lib/local-interviews";
import { normalizeQuestions } from "@/lib/helpers";

interface FormMockInterviewProps {
  initialData: Interview | null;
}

const formSchema = z.object({
  position: z
    .string()
    .min(1, "Position is required")
    .max(100, "Position must be 100 characters or less"),
  description: z
    .string()
    .min(3, "Description must be at least 3 characters"),
  experience: z.coerce
    .number()
    .min(0, "Experience cannot be empty or negative"),
  techStack: z.string().min(1, "Tech stack must be at least a character"),
});

type FormData = z.infer<typeof formSchema>;

export const FormMockInterview = ({ initialData }: FormMockInterviewProps) => {
  const SUPABASE_WRITE_TIMEOUT_MS = 30000;

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    mode: "onChange",
    reValidateMode: "onChange",
    defaultValues: initialData || {},
  });

  const { isValid, isSubmitting } = form.formState;
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { userId } = useAuth();

  const title = initialData
    ? initialData.position
    : "Create a new mock interview";

  const breadCrumpPage = initialData ? initialData?.position : "Create";
  const actions = initialData ? "Save Changes" : "Create";
  const toastMessage = initialData
    ? { title: "Updated..!", description: "Changes saved successfully..." }
    : { title: "Created..!", description: "New Mock Interview created..." };

  const cleanAiResponse = (responseText: string) => {
    let cleanText = responseText.trim();
    cleanText = cleanText.replace(/^```(?:json)?/i, "").replace(/```$/i, "");
    // eslint-disable-next-line no-control-regex
    cleanText = cleanText.replace(/\u0000/g, "");

    console.log("[AI Response Raw]:", cleanText);

    let result: unknown;

    try {
      const parsed = JSON.parse(cleanText);
      if (Array.isArray(parsed)) result = parsed;
      else if (Array.isArray(parsed?.questions)) result = parsed.questions;
      else result = parsed;
    } catch {
      const jsonArrayMatch = cleanText.match(/\[[\s\S]*\]/);
      if (jsonArrayMatch) {
        result = JSON.parse(jsonArrayMatch[0]);
      } else {
        // Fallback parser for partially truncated JSON responses.
        const matches = [
          ...cleanText.matchAll(
            /"(?:[^"]*question[^"]*|q"\s*)\s*:\s*"((?:\\.|[^"\\])*)"\s*,\s*"(?:[^"]*answer[^"]*|a"\s*)\s*:\s*"((?:\\.|[^"\\])*)"/gi
          ),
        ];

        if (matches.length > 0) {
          result = matches.map((match) => ({
            question: JSON.parse(`"${match[1]}"`),
            answer: JSON.parse(`"${match[2]}"`),
          }));
        } else {
          throw new Error("Invalid JSON format in AI response");
        }
      }
    }

    // Always normalize: flatten nested arrays, filter out non-question objects
    const normalized = normalizeQuestions(Array.isArray(result) ? result : [result]);
    if (normalized.length === 0) {
      throw new Error("AI response contained no valid questions");
    }
    return normalized;
  };

  const getErrorMessage = (error: unknown) => {
    if (error instanceof Error) {
      return error.message;
    }

    return "Something went wrong. Please try again later";
  };

  const buildFallbackQuestions = (data: FormData) => {
    const role = data.position;
    const tech = data.techStack;
    const exp = data.experience;

    return [
      {
        question: `Explain your approach to building a ${role} project using ${tech}.`,
        answer:
          "I start by clarifying requirements, breaking work into modules, choosing a clean architecture, and delivering incrementally with tests and code reviews.",
      },
      {
        question: `How would you design scalable components and reusable patterns in ${tech}?`,
        answer:
          "I create small composable components, isolate shared logic, enforce conventions, and profile performance early to avoid expensive refactors.",
      },
      {
        question: `Describe a debugging strategy for a production issue in a ${role} application.`,
        answer:
          "I reproduce the issue, check logs and metrics, isolate the failing layer, validate assumptions with small experiments, and ship a minimal safe fix first.",
      },
      {
        question: `What testing strategy would you apply for a ${role} with ${exp} years of experience?`,
        answer:
          "I combine unit tests for logic, integration tests for workflows, and a few end-to-end tests for critical paths, then automate them in CI.",
      },
      {
        question: `How do you balance delivery speed and code quality while working with ${tech}?`,
        answer:
          "I prioritize critical user value, keep pull requests small, enforce linting and reviews, and pay down technical debt continuously instead of delaying it.",
      },
    ];
  };

  const withTimeout = async <T,>(promise: Promise<T>, timeoutMs: number) => {
    return (await Promise.race([
      promise,
      new Promise<never>((_, reject) =>
        setTimeout(
          () =>
            reject(
              new Error(
                `Request timed out after ${Math.round(timeoutMs / 1000)} seconds`
              )
            ),
          timeoutMs
        )
      ),
    ])) as T;
  };

  const generateAiResponse = async (data: FormData) => {
    const prompt = `
        As an experienced prompt engineer, generate a JSON array containing 5 technical interview questions along with detailed answers based on the following job information. Each object in the array should have the fields "question" and "answer", formatted as follows:

        [
          { "question": "<Question text>", "answer": "<Answer text>" },
          ...
        ]

        Job Information:
        - Job Position: ${data?.position}
        - Job Description: ${data?.description}
        - Years of Experience Required: ${data?.experience}
        - Tech Stacks: ${data?.techStack}

        The questions should assess skills in ${data?.techStack} development and best practices, problem-solving, and experience handling complex requirements. Keep each answer concise (max 80 words). Please format the output strictly as an array of JSON objects without any additional labels, code blocks, or explanations. Return only the JSON array with questions and answers.
        `;

    try {
      const aiText = await sendPromptToAI(prompt);
      return cleanAiResponse(aiText);
    } catch (error) {
      const message = error instanceof Error ? error.message.toLowerCase() : "";
      const isQuotaOrTimeout =
        message.includes("quota") ||
        message.includes("429") ||
        message.includes("rate") ||
        message.includes("timeout");

      // Note: If parsing explicitly fails ("no valid questions" or "invalid json"), we should also fallback
      const isParseError = message.includes("valid questions") || message.includes("invalid json format");

      if (isQuotaOrTimeout || isParseError) {
        toast.info("Using fallback questions", {
          description: isParseError
            ? "AI returned an invalid format. Using guaranteed fallback questions instead."
            : "AI is rate-limited right now. Generated local interview questions instead.",
        });
        return buildFallbackQuestions(data);
      }

      throw error;
    }
  };

  const onSubmit = async (data: FormData) => {
    try {
      setLoading(true);

      if (initialData) {
        // update
        if (isValid) {
          const aiResult = await generateAiResponse(data);

          await withTimeout(
            Promise.resolve(
              supabase
                .from("interviews")
                .update({
                  questions: aiResult,
                  position: data.position,
                  description: data.description,
                  experience: data.experience,
                  tech_stack: data.techStack,
                  updated_at: new Date().toISOString(),
                })
                .eq("id", initialData.id)
            ).then(({ error }) => {
              if (error) throw error;
            }),
            SUPABASE_WRITE_TIMEOUT_MS
          );
          toast(toastMessage.title, { description: toastMessage.description });
        }
      } else {
        // create a new mock interview
        if (isValid) {
          if (!userId) {
            throw new Error("You must be signed in to create an interview.");
          }

          const aiResult = await generateAiResponse(data);
          const interviewPayload = {
            position: data.position,
            description: data.description,
            experience: data.experience,
            tech_stack: data.techStack,
            user_id: userId,
            questions: aiResult,
          };

          try {
            const { data: createdRow, error } = await withTimeout(
              Promise.resolve(
                supabase
                  .from("interviews")
                  .insert(interviewPayload)
                  .select("id")
                  .single()
              ),
              SUPABASE_WRITE_TIMEOUT_MS
            );

            if (error || !createdRow) throw error || new Error("Failed to create interview");

            toast(toastMessage.title, { description: toastMessage.description });
            navigate(`/generate/interview/${createdRow.id}/start`, {
              replace: true,
            });
            return;
          } catch {
            const localInterview = saveLocalInterview({
              position: data.position,
              description: data.description,
              experience: data.experience,
              techStack: data.techStack,
              userId,
              questions: aiResult,
              createdAt: new Date().toISOString(),
              updateAt: new Date().toISOString(),
            } as Omit<Interview, "id">);

            toast.info("Saved locally", {
              description:
                "Database is unavailable right now. Interview saved locally and ready to use.",
            });
            navigate(`/generate/interview/${localInterview.id}/start`, {
              replace: true,
            });
            return;
          }
        }
      }

      navigate("/generate", { replace: true });
    } catch (error) {
      console.log(error);
      toast.error("Error..", {
        description: getErrorMessage(error),
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialData) {
      form.reset({
        position: initialData.position,
        description: initialData.description,
        experience: initialData.experience,
        techStack: initialData.techStack,
      });
    }
  }, [initialData, form]);

  return (
    <div className="w-full flex-col space-y-4">
      <CustomBreadCrumb
        breadCrumbPage={breadCrumpPage}
        breadCrumpItems={[{ label: "Mock Interviews", link: "/generate" }]}
      />

      <div className="mt-4 flex items-center justify-between w-full">
        <Headings title={title} isSubHeading />

        {initialData && (
          <Button size={"icon"} variant={"ghost"}>
            <Trash2 className="min-w-4 min-h-4 text-red-500" />
          </Button>
        )}
      </div>

      <Separator className="my-4" />

      <div className="my-6"></div>

      <FormProvider {...form}>
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="w-full p-8 rounded-lg flex-col flex items-start justify-start gap-6 shadow-md "
        >
          <FormField
            control={form.control}
            name="position"
            render={({ field }) => (
              <FormItem className="w-full space-y-4">
                <div className="w-full flex items-center justify-between">
                  <FormLabel>Job Role / Job Position</FormLabel>
                  <FormMessage className="text-sm" />
                </div>
                <FormControl>
                  <Input
                    className="h-12"
                    disabled={loading}
                    placeholder="eg:- Full Stack Developer"
                    {...field}
                    value={field.value || ""}
                  />
                </FormControl>
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="description"
            render={({ field }) => (
              <FormItem className="w-full space-y-4">
                <div className="w-full flex items-center justify-between">
                  <FormLabel>Job Description</FormLabel>
                  <FormMessage className="text-sm" />
                </div>
                <FormControl>
                  <Textarea
                    className="h-12"
                    disabled={loading}
                    placeholder="eg:- describle your job role"
                    {...field}
                    value={field.value || ""}
                  />
                </FormControl>
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="experience"
            render={({ field }) => (
              <FormItem className="w-full space-y-4">
                <div className="w-full flex items-center justify-between">
                  <FormLabel>Years of Experience</FormLabel>
                  <FormMessage className="text-sm" />
                </div>
                <FormControl>
                  <Input
                    type="number"
                    className="h-12"
                    disabled={loading}
                    placeholder="eg:- 5 Years"
                    {...field}
                    value={field.value || ""}
                  />
                </FormControl>
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="techStack"
            render={({ field }) => (
              <FormItem className="w-full space-y-4">
                <div className="w-full flex items-center justify-between">
                  <FormLabel>Tech Stacks</FormLabel>
                  <FormMessage className="text-sm" />
                </div>
                <FormControl>
                  <Textarea
                    className="h-12"
                    disabled={loading}
                    placeholder="eg:- React, Typescript..."
                    {...field}
                    value={field.value || ""}
                  />
                </FormControl>
              </FormItem>
            )}
          />

          <div className="w-full flex items-center justify-end gap-6">
            <Button
              type="reset"
              size={"sm"}
              variant={"outline"}
              disabled={isSubmitting || loading}
            >
              Reset
            </Button>
            <Button
              type="submit"
              size={"sm"}
              disabled={isSubmitting || !isValid || loading}
            >
              {loading ? (
                <Loader className="text-gray-50 animate-spin" />
              ) : (
                actions
              )}
            </Button>
          </div>
        </form>
      </FormProvider>
    </div>
  );
};
