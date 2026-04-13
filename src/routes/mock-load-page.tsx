import { supabase } from "@/config/supabase.config";
import { Interview } from "@/types";
import { useEffect, useState } from "react";
import { Navigate, Link, useNavigate, useParams } from "react-router-dom";
import { LoaderPage } from "./loader-page";
import { CustomBreadCrumb } from "@/components/custom-bread-crumb";
import { Button } from "@/components/ui/button";
import { BarChart3, Lightbulb, Sparkles, WebcamIcon } from "lucide-react";
import { InterviewPin } from "@/components/pin";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import WebCam from "react-webcam";
import { getLocalInterviewById } from "@/lib/local-interviews";
import { normalizeQuestions } from "@/lib/helpers";

export const MockLoadPage = () => {
  const { interviewId } = useParams<{ interviewId: string }>();
  const [interview, setInterview] = useState<Interview | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isWebCamEnabled, setIsWebCamEnabled] = useState(false);

  const navigate = useNavigate();

  useEffect(() => {
    const fetchInterview = async () => {
      if (!interviewId) return;

      try {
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
      <div className="flex items-center justify-between w-full gap-2">
        <CustomBreadCrumb
          breadCrumbPage={interview?.position || ""}
          breadCrumpItems={[{ label: "Mock Interviews", link: "/generate" }]}
        />

        <div className="flex items-center gap-2">
          <Link to={`/generate/report/${interviewId}`}>
            <Button size={"sm"} variant={"outline"} className="gap-2">
              <BarChart3 className="w-4 h-4" /> Report
            </Button>
          </Link>
          <Link to={`/generate/interview/${interviewId}/start`}>
            <Button size={"sm"}>
              Start <Sparkles />
            </Button>
          </Link>
        </div>
      </div>

      {interview && <InterviewPin interview={interview} onMockPage />}

      <Alert className="bg-yellow-100/50 border-yellow-200 p-4 rounded-lg flex items-start gap-3 -mt-3">
        <Lightbulb className="h-5 w-5 text-yellow-600" />
        <div>
          <AlertTitle className="text-yellow-800 font-semibold">
            Important Information
          </AlertTitle>
          <AlertDescription className="text-sm text-yellow-700 mt-1">
            Please enable your webcam and microphone to start the AI-generated
            mock interview. The interview consists of five questions. You'll
            receive a personalized report based on your responses at the end.{" "}
            <br />
            <br />
            <span className="font-medium">Note:</span> Your video is{" "}
            <strong>never recorded</strong>. You can disable your webcam at any
            time.
          </AlertDescription>
        </div>
      </Alert>

      <div className="flex items-center justify-center w-full h-full">
        <div className="w-full h-[400px] md:w-96 flex flex-col items-center justify-center border p-4 bg-gray-50 rounded-md">
          {isWebCamEnabled ? (
            <WebCam
              onUserMedia={() => setIsWebCamEnabled(true)}
              onUserMediaError={() => setIsWebCamEnabled(false)}
              className="w-full h-full object-cover rounded-md"
            />
          ) : (
            <WebcamIcon className="min-w-24 min-h-24 text-muted-foreground" />
          )}
        </div>
      </div>

      <div className="flex items-center justify-center">
        <Button onClick={() => setIsWebCamEnabled(!isWebCamEnabled)}>
          {isWebCamEnabled ? "Disable Webcam" : "Enable Webcam"}
        </Button>
      </div>
    </div>
  );
};
