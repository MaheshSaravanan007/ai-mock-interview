import { Interview } from "@/types";
import { useEffect, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { LoaderPage } from "./loader-page";
import { supabase } from "@/config/supabase.config";
import { CustomBreadCrumb } from "@/components/custom-bread-crumb";
import { Button } from "@/components/ui/button";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { BarChart3, Lightbulb, Newspaper } from "lucide-react";
import { QuestionSection } from "@/components/question-section";
import { getLocalInterviewById } from "@/lib/local-interviews";
import { normalizeQuestions } from "@/lib/helpers";

export const MockInterviewPage = () => {
  const { interviewId } = useParams<{ interviewId: string }>();
  const [interview, setInterview] = useState<Interview | null>(null);

  const [isLoading, setIsLoading] = useState(true);

  const navigate = useNavigate();

  useEffect(() => {
    const fetchInterview = async () => {
      if (!interviewId) return;

      try {
        // Try Supabase first
        const { data, error } = await supabase
          .from("interviews")
          .select("*")
          .eq("id", interviewId)
          .single();

        if (!error && data) {
          setInterview({
            id: data.id,
            position: data.position,
            description: data.description,
            experience: data.experience,
            userId: data.user_id,
            techStack: data.tech_stack,
            questions: normalizeQuestions(data.questions),
            createdAt: data.created_at,
            updateAt: data.updated_at,
          } as Interview);
          setIsLoading(false);
          return;
        }
      } catch (error) {
        console.log("Supabase fetch failed, trying local:", error);
      }

      // Fallback: try local storage
      const localInterview = getLocalInterviewById(interviewId);
      if (localInterview) {
        setInterview({
          ...localInterview,
          questions: normalizeQuestions(localInterview.questions),
        });
      }
      setIsLoading(false);
    };

    fetchInterview();
  }, [interviewId, navigate]);

  if (isLoading) {
    return <LoaderPage className="w-full h-[70vh]" />;
  }

  if (!interviewId || !interview) {
    return <Navigate to="/generate" replace />;
  }

  return (
    <div className="flex flex-col w-full gap-8 py-5">
      <CustomBreadCrumb
        breadCrumbPage="Start"
        breadCrumpItems={[
          { label: "Mock Interviews", link: "/generate" },
          {
            label: interview?.position || "",
            link: `/generate/interview/${interview?.id}`,
          },
        ]}
      />

      <div className="w-full">
        <Alert className="bg-sky-100 border border-sky-200 p-4 rounded-lg flex items-start gap-3">
          <Lightbulb className="h-5 w-5 text-sky-600" />
          <div>
            <AlertTitle className="text-sky-800 font-semibold">
              Important Note
            </AlertTitle>
            <AlertDescription className="text-sm text-sky-700 mt-1 leading-relaxed">
              Press "Record Answer" to begin answering the question. Once you
              finish the interview, you&apos;ll receive feedback comparing your
              responses with the ideal answers.
              <br />
              <br />
              <strong>Note:</strong>{" "}
              <span className="font-medium">Your video is never recorded.</span>{" "}
              You can disable the webcam anytime if preferred.
            </AlertDescription>
          </div>
        </Alert>
      </div>

      {interview?.questions && interview?.questions.length > 0 && (
        <div className="mt-4 w-full flex flex-col items-start gap-4">
          <QuestionSection questions={interview?.questions} />
        </div>
      )}

      {/* End Interview Section */}
      <div className="w-full flex flex-col items-center gap-4 mt-6 pb-8">
        <div className="w-full border-t pt-6">
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <Button
              size="lg"
              className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-8"
              onClick={() => navigate(`/generate/report/${interviewId}`)}
            >
              <BarChart3 className="w-5 h-5" />
              End Interview & View Report
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="gap-2 px-8"
              onClick={() => navigate(`/generate/feedback/${interviewId}`)}
            >
              <Newspaper className="w-5 h-5" />
              View Feedback
            </Button>
          </div>
          <p className="text-xs text-center text-muted-foreground mt-3">
            Make sure you've saved your answers before viewing the report.
          </p>
        </div>
      </div>
    </div>
  );
};
