/* eslint-disable @typescript-eslint/no-unused-vars */
import { useAuth } from "@clerk/clerk-react";
import {
  CircleStop,
  Loader,
  Mic,
  RefreshCw,
  Save,
  Video,
  VideoOff,
  WebcamIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useWhisperSTT } from "@/lib/whisper-stt";
import { useFaceMonitor } from "@/lib/face-monitor";
import { useParams } from "react-router-dom";
import WebCam from "react-webcam";
import { TooltipButton } from "./tooltip-button";
import { toast } from "sonner";
import { sendPromptToAI } from "@/scripts";
import { SaveModal } from "./save-modal";
import { supabase } from "@/config/supabase.config";
import { MonitoringOverlay } from "./monitoring-overlay";
import { saveLocalAnswer } from "@/lib/local-interviews";

interface RecordAnswerProps {
  question: { question: string; answer: string };
  isWebCam: boolean;
  setIsWebCam: (value: boolean) => void;
}

interface SkillScore {
  score: number;
  feedback: string;
}

interface AIResponse {
  ratings: number;
  feedback: string;
  summary?: string;
  skills?: {
    relevance: SkillScore;
    completeness: SkillScore;
    clarity: SkillScore;
    technical_accuracy: SkillScore;
    communication: SkillScore;
    problem_solving: SkillScore;
  };
}

export const RecordAnswer = ({
  question,
  isWebCam,
  setIsWebCam,
}: RecordAnswerProps) => {
  const {
    isRecording,
    isTranscribing,
    transcript,
    startRecording,
    stopRecording,
    resetTranscript,
  } = useWhisperSTT();

  const webcamRef = useRef<WebCam>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  // Connect webcam's internal video element to face monitor
  useEffect(() => {
    if (webcamRef.current) {
      videoRef.current = webcamRef.current.video;
    }
  }, [isWebCam]);

  const { metrics, isModelLoading, hasModelError } = useFaceMonitor(videoRef, isWebCam);

  const [userAnswer, setUserAnswer] = useState("");
  const [isAiGenerating, setIsAiGenerating] = useState(false);
  const [aiResult, setAiResult] = useState<AIResponse | null>(null);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const { userId } = useAuth();
  const { interviewId } = useParams();

  const recordUserAnswer = async () => {
    if (isRecording) {
      stopRecording();
    } else {
      setUserAnswer("");
      resetTranscript();
      startRecording();
    }
  };

  // Update userAnswer when transcript changes
  useEffect(() => {
    if (transcript) {
      setUserAnswer(transcript);
    }
  }, [transcript]);

  // Handle auto-generation of feedback once transcription is done
  useEffect(() => {
    const handleTranscriptionComplete = async () => {
      if (!isTranscribing && !isRecording && transcript && transcript.length >= 30) {
        const result = await generateResult(
          question.question,
          question.answer,
          transcript
        );
        setAiResult(result);
      } else if (!isTranscribing && !isRecording && transcript && transcript.length < 30) {
        toast.error("Error", {
          description: "Your answer should be more than 30 characters",
        });
      }
    };

    handleTranscriptionComplete();
  }, [isTranscribing, isRecording, transcript, question.question, question.answer]);

    const cleanJsonResponse = (responseText: string) => {
        let cleanText = responseText.trim();
        cleanText = cleanText.replace(/^```(?:json)?/i, "").replace(/```$/i, "");

        try {
            return JSON.parse(cleanText);
        } catch {
            const jsonObjectMatch = cleanText.match(/\{[\s\S]*\}/);
            if (jsonObjectMatch) {
                try {
                    return JSON.parse(jsonObjectMatch[0]);
                } catch (e) {
                    console.error("Still failed to parse extracted JSON:", e);
                }
            }
        }

        throw new Error("Invalid JSON format");
    };

    const generateResult = async (
        qst: string,
        qstAns: string,
        userAns: string
    ): Promise<AIResponse> => {
        setIsAiGenerating(true);
        const prompt = `
      You are a strict, expert technical interviewer. You must evaluate the user's interview answer based on industry-standard engineering expectations.
      Grade realistically. A 10/10 means the answer is flawless and cannot be improved. A 5/10 is an average, acceptable answer with some gaps.
      
      Question: "${qst}"
      User Answer: "${userAns}"
      Ideal Answer: "${qstAns}"

      Evaluate the user's answer against the ideal answer using a 6-dimension rubric. Score each dimension from 0-10:

      1. relevance — does the answer address the specific question directly, or does it ramble?
      2. completeness — are all key concepts, tradeoffs, and details from the ideal answer covered?
      3. clarity — is the answer concise, well-structured, and easy to follow?
      4. technical_accuracy — are all facts, terminology, and concepts objectively correct?
      5. communication — is the tone professional, confident, and articulate?
      6. problem_solving — does the answer demonstrate analytical thinking and a logical approach?

      Also provide:
      - An overall rating (1-10, weighted average of the dimensions)
      - A 2-3 sentence summary of the answer quality, highlighting the main strength and the most critical gap.
      - Detailed overall feedback for improvement. Explain exactly what they missed compared to the ideal answer.

      Return ONLY valid JSON in this exact format, with NO markdown formatting, NO backticks, and NO additional text:
      {
        "ratings": 8,
        "feedback": "Overall feedback detailing exact missing concepts and areas to improve...",
        "summary": "2-3 sentence summary...",
        "skills": {
          "relevance": { "score": 8, "feedback": "specific feedback" },
          "completeness": { "score": 7, "feedback": "specific feedback" },
          "clarity": { "score": 9, "feedback": "specific feedback" },
          "technical_accuracy": { "score": 8, "feedback": "specific feedback" },
          "communication": { "score": 9, "feedback": "specific feedback" },
          "problem_solving": { "score": 7, "feedback": "specific feedback" }
        }
      }
    `;

        try {
            const aiText = await sendPromptToAI(prompt);
            const parsedResult: AIResponse = cleanJsonResponse(aiText);
            
            // Ensure skills object is valid
            if (!parsedResult.skills || typeof parsedResult.skills !== 'object') {
                 console.warn("AI didn't return skills object correctly");
            }
            
            return parsedResult;
        } catch (error) {
            console.error("generateResult Error:", error);
            toast("Warning", {
                description: "AI feedback failed, but your answer can still be saved.",
            });
            // Return a safe fallback so the user is not completely blocked from saving
            return { 
                ratings: 5, 
                feedback: "AI feedback generation failed. Please review your answer manually.",
                summary: "AI analysis unavailable.",
                skills: {
                    relevance: { score: 5, feedback: "N/A" },
                    completeness: { score: 5, feedback: "N/A" },
                    clarity: { score: 5, feedback: "N/A" },
                    technical_accuracy: { score: 5, feedback: "N/A" },
                    communication: { score: 5, feedback: "N/A" },
                    problem_solving: { score: 5, feedback: "N/A" }
                }
            };
        } finally {
            setIsAiGenerating(false);
        }
    };

  const recordNewAnswer = () => {
    setUserAnswer("");
    resetTranscript();
    if (isRecording) stopRecording();
    startRecording();
  };

  const saveUserAnswer = async () => {
    if (!aiResult) {
      toast.info("Generate feedback first", {
        description: "Record and stop your answer to generate AI feedback.",
      });
      return;
    }

    if (!userId) {
      toast.error("Sign in required", {
        description: "Please sign in before saving your interview answer.",
      });
      return;
    }

    setLoading(true);
    const currentQuestion = question.question;
    try {
      const isLocal = interviewId?.startsWith("local-");

      if (isLocal && interviewId) {
          // Handle saving to local storage
          saveLocalAnswer({
             mock_id_ref: interviewId,
             question: question.question,
             correct_ans: question.answer,
             user_ans: userAnswer,
             feedback: aiResult.feedback,
             rating: aiResult.ratings,
             user_id: userId,
             summary: aiResult.summary || "",
             skills: aiResult.skills || null,
          });
          toast("Saved", { description: "Your answer has been saved locally." });
      } else {
          // Handle saving to Supabase
          const { data: existingAnswers } = await supabase
            .from("user_answers")
            .select("id")
            .eq("user_id", userId)
            .eq("question", currentQuestion);

          if (existingAnswers && existingAnswers.length > 0) {
            toast.info("Already Answered", {
              description: "You have already answered this question",
            });
            return;
          } else {
            const { error } = await supabase.from("user_answers").insert({
              mock_id_ref: interviewId,
              question: question.question,
              correct_ans: question.answer,
              user_ans: userAnswer,
              feedback: aiResult.feedback,
              rating: aiResult.ratings,
              user_id: userId,
              summary: aiResult.summary || "",
              skills: aiResult.skills || null,
            });

            if (error) throw error;

            toast("Saved", { description: "Your answer has been saved." });
          }
      }

      setUserAnswer("");
      resetTranscript();
    } catch (error) {
      toast("Error", {
        description: "An error occurred while saving.",
      });
      console.log(error);
    } finally {
      setLoading(false);
      setOpen(false);
    }
  };

  return (
    <div className="w-full flex flex-col items-center gap-8 mt-4">
      {/* save modal */}
      <SaveModal
        isOpen={open}
        onClose={() => setOpen(false)}
        onConfirm={saveUserAnswer}
        loading={loading}
      />

      <div className="relative w-full h-[400px] md:w-96 flex flex-col items-center justify-center border p-4 bg-gray-50 rounded-md overflow-hidden">
        {isWebCam ? (
          <WebCam
            ref={webcamRef}
            onUserMedia={() => setIsWebCam(true)}
            onUserMediaError={() => setIsWebCam(false)}
            className="w-full h-full object-cover rounded-md"
          />
        ) : (
          <WebcamIcon className="min-w-24 min-h-24 text-muted-foreground" />
        )}

        {/* Monitoring gauges overlay */}
        <MonitoringOverlay
          confidence={metrics.confidence}
          gaze={metrics.gaze}
          posture={metrics.posture}
          engagement={metrics.engagement}
          nervousness={metrics.nervousness}
          dominantExpression={metrics.dominantExpression}
          isModelLoading={isModelLoading}
          hasModelError={hasModelError}
          isActive={isWebCam}
        />
      </div>

      <div className="flex itece justify-center gap-3">
        <TooltipButton
          content={isWebCam ? "Turn Off" : "Turn On"}
          icon={
            isWebCam ? (
              <VideoOff className="min-w-5 min-h-5" />
            ) : (
              <Video className="min-w-5 min-h-5" />
            )
          }
          onClick={() => setIsWebCam(!isWebCam)}
        />

        <TooltipButton
          content={isRecording ? "Stop Recording" : "Start Recording"}
          icon={
            isRecording ? (
              <CircleStop className="min-w-5 min-h-5" />
            ) : (
              <Mic className="min-w-5 min-h-5" />
            )
          }
          onClick={recordUserAnswer}
        />

        <TooltipButton
          content="Record Again"
          icon={<RefreshCw className="min-w-5 min-h-5" />}
          onClick={recordNewAnswer}
        />

        <TooltipButton
          content="Save Result"
          icon={
            isAiGenerating || isTranscribing ? (
              <Loader className="min-w-5 min-h-5 animate-spin" />
            ) : (
              <Save className="min-w-5 min-h-5" />
            )
          }
          onClick={saveUserAnswer}
          disabled={isAiGenerating || isTranscribing || loading}
        />
      </div>

      <div className="w-full mt-4 p-4 border rounded-md bg-gray-50">
        <h2 className="text-lg font-semibold">Your Answer:</h2>

        {isTranscribing ? (
          <div className="flex items-center gap-2 text-sky-600 mt-2">
            <Loader className="h-4 w-4 animate-spin" />
            <span className="text-sm font-medium">Transcribing your answer with Whisper...</span>
          </div>
        ) : (
          <p className="text-sm mt-2 text-gray-700 whitespace-normal">
            {userAnswer || (isRecording ? "Listening..." : "Start recording to see your answer here")}
          </p>
        )}
      </div>
    </div>
  );
};
