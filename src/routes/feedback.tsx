import { supabase } from "@/config/supabase.config";
import { Interview, UserAnswer, isNewSkillRatings } from "@/types";
import { useAuth } from "@clerk/clerk-react";
import { useEffect, useMemo, useState } from "react";
import { Navigate, Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { LoaderPage } from "./loader-page";
import { CustomBreadCrumb } from "@/components/custom-bread-crumb";
import { getLocalAnswersByInterview } from "@/lib/local-interviews";
import { Headings } from "@/components/headings";
import { InterviewPin } from "@/components/pin";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { cn } from "@/lib/utils";
import { CircleCheck, Star, MessageSquareText, FileText, BarChart3 } from "lucide-react";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { SkillRatingBar } from "@/components/skill-rating-bar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";

export const Feedback = () => {
  const { interviewId } = useParams<{ interviewId: string }>();
  const [interview, setInterview] = useState<Interview | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [feedbacks, setFeedbacks] = useState<UserAnswer[]>([]);
  const [activeFeed, setActiveFeed] = useState("");
  const { userId } = useAuth();
  const navigate = useNavigate();


  useEffect(() => {
    if (interviewId) {
      const fetchInterview = async () => {
        if (interviewId) {
          try {
            const { data, error } = await supabase
              .from("interviews")
              .select("*")
              .eq("id", interviewId)
              .single();

            if (error) throw error;

            if (data) {
              setInterview({
                id: data.id,
                position: data.position,
                description: data.description,
                experience: data.experience,
                userId: data.user_id,
                techStack: data.tech_stack,
                questions: data.questions,
                createdAt: data.created_at,
                updateAt: data.updated_at,
              } as Interview);
            }
          } catch (error) {
            console.log(error);
          }
        }
      };

      const fetchFeedbacks = async () => {
        setIsLoading(true);
        try {
          let interviewData: UserAnswer[] = [];

          if (interviewId.startsWith("local-")) {
              const localAnswers = getLocalAnswersByInterview(interviewId);
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              interviewData = localAnswers.map((row: any) => ({
                  id: row.id,
                  mockIdRef: row.mock_id_ref,
                  question: row.question,
                  correct_ans: row.correct_ans,
                  user_ans: row.user_ans,
                  feedback: row.feedback,
                  rating: row.rating,
                  userId: row.user_id,
                  summary: row.summary || "",
                  skills: row.skills || null,
                  createdAt: row.created_at,
                  updateAt: row.updated_at,
              }));
          } else {
              const { data, error } = await supabase
                .from("user_answers")
                .select("*")
                .eq("user_id", userId)
                .eq("mock_id_ref", interviewId);

              if (error) throw error;

              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              interviewData = (data || []).map((row: any) => ({
                id: row.id,
                mockIdRef: row.mock_id_ref,
                question: row.question,
                correct_ans: row.correct_ans,
                user_ans: row.user_ans,
                feedback: row.feedback,
                rating: row.rating,
                userId: row.user_id,
                summary: row.summary || "",
                skills: row.skills || null,
                createdAt: row.created_at,
                updateAt: row.updated_at,
              }));
          }

          setFeedbacks(interviewData);
        } catch (error) {
          console.log(error);
          toast("Error", {
            description: "Something went wrong. Please try again later..",
          });
        } finally {
          setIsLoading(false);
        }
      };
      fetchInterview();
      fetchFeedbacks();
    }
  }, [interviewId, navigate, userId]);

  const overAllRating = useMemo(() => {
    if (feedbacks.length === 0) return "0.0";
    const totalRatings = feedbacks.reduce(
      (acc, feedback) => acc + feedback.rating,
      0
    );
    return (totalRatings / feedbacks.length).toFixed(1);
  }, [feedbacks]);

  if (isLoading) {
    return <LoaderPage className="w-full h-[70vh]" />;
  }

  if (!interviewId) {
    return <Navigate to="/generate" replace />;
  }

  return (
    <div className="flex flex-col w-full gap-8 py-5">
      <div className="flex items-center justify-between w-full gap-2">
        <CustomBreadCrumb
          breadCrumbPage={"Feedback"}
          breadCrumpItems={[
            { label: "Mock Interviews", link: "/generate" },
            {
              label: `${interview?.position}`,
              link: `/generate/interview/${interview?.id}`,
            },
          ]}
        />
        <Link to={`/generate/report/${interviewId}`}>
          <Button size="sm" className="gap-2">
            <BarChart3 className="w-4 h-4" />
            View Full Report
          </Button>
        </Link>
      </div>

      <Headings
        title="Congratulations !"
        description="Your personalized feedback is now available. Dive in to see your strengths, areas for improvement, and tips to help you ace your next interview."
      />

      <p className="text-base text-muted-foreground">
        Your overall interview ratings :{" "}
        <span className="text-emerald-500 font-semibold text-xl">
          {overAllRating} / 10
        </span>
      </p>

      {interview && <InterviewPin interview={interview} onMockPage />}

      <Headings title="Interview Feedback" isSubHeading />

      {feedbacks && (
        <Accordion type="single" collapsible className="space-y-6">
          {feedbacks.map((feed) => (
            <AccordionItem
              key={feed.id}
              value={feed.id}
              className="border rounded-lg shadow-md"
            >
              <AccordionTrigger
                onClick={() => setActiveFeed(feed.id)}
                className={cn(
                  "px-5 py-3 flex items-center justify-between text-base rounded-t-lg transition-colors hover:no-underline",
                  activeFeed === feed.id
                    ? "bg-gradient-to-r from-purple-50 to-blue-50"
                    : "hover:bg-gray-50"
                )}
              >
                <span>{feed.question}</span>
              </AccordionTrigger>

              <AccordionContent className="px-5 py-6 bg-white rounded-b-lg shadow-inner">
                <Tabs defaultValue="feedback" className="w-full">
                  <TabsList className="mb-4 bg-gray-100">
                    <TabsTrigger value="feedback" className="flex items-center gap-1.5 text-xs">
                      <MessageSquareText className="w-3.5 h-3.5" />
                      AI Feedback
                    </TabsTrigger>
                    <TabsTrigger value="transcript" className="flex items-center gap-1.5 text-xs">
                      <FileText className="w-3.5 h-3.5" />
                      Transcript
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="feedback" className="space-y-5">
                    <div className="text-lg font-semibold text-gray-700">
                      <Star className="inline mr-2 text-yellow-400" />
                      Rating : {feed.rating} / 10
                    </div>

                    {/* Summary */}
                    {feed.summary && (
                      <Card className="border-none space-y-2 p-4 bg-blue-50/50 rounded-lg shadow-sm">
                        <CardTitle className="text-sm font-semibold text-gray-800">
                          Summary
                        </CardTitle>
                        <CardDescription className="text-sm text-gray-600 leading-relaxed">
                          {feed.summary}
                        </CardDescription>
                      </Card>
                    )}

                    {/* Skill-based ratings — supports both old 4-skill and new 6-dimension */}
                    {feed.skills && (
                      <div className="space-y-4 p-4 bg-gray-50 rounded-lg">
                        {isNewSkillRatings(feed.skills) ? (
                          <>
                            <SkillRatingBar skill="Relevance" score={feed.skills.relevance.score} feedback={feed.skills.relevance.feedback} maxScore={10} />
                            <div className="border-t" />
                            <SkillRatingBar skill="Completeness" score={feed.skills.completeness.score} feedback={feed.skills.completeness.feedback} maxScore={10} />
                            <div className="border-t" />
                            <SkillRatingBar skill="Clarity" score={feed.skills.clarity.score} feedback={feed.skills.clarity.feedback} maxScore={10} />
                            <div className="border-t" />
                            <SkillRatingBar skill="Technical Accuracy" score={feed.skills.technical_accuracy.score} feedback={feed.skills.technical_accuracy.feedback} maxScore={10} />
                            <div className="border-t" />
                            <SkillRatingBar skill="Communication" score={feed.skills.communication.score} feedback={feed.skills.communication.feedback} maxScore={10} />
                            <div className="border-t" />
                            <SkillRatingBar skill="Problem Solving" score={feed.skills.problem_solving.score} feedback={feed.skills.problem_solving.feedback} maxScore={10} />
                          </>
                        ) : (
                          <>
                            <SkillRatingBar skill="Communication" score={feed.skills.communication.score} feedback={feed.skills.communication.feedback} />
                            <div className="border-t" />
                            <SkillRatingBar skill="Problem Solving" score={feed.skills.problem_solving.score} feedback={feed.skills.problem_solving.feedback} />
                            <div className="border-t" />
                            <SkillRatingBar skill="Collaboration" score={feed.skills.collaboration.score} feedback={feed.skills.collaboration.feedback} />
                            <div className="border-t" />
                            <SkillRatingBar skill="Confidence" score={feed.skills.confidence.score} feedback={feed.skills.confidence.feedback} />
                          </>
                        )}
                      </div>
                    )}

                    {/* Fallback: old-style feedback */}
                    {!feed.skills && (
                      <>
                        <Card className="border-none space-y-3 p-4 bg-green-50 rounded-lg shadow-md">
                          <CardTitle className="flex items-center text-lg">
                            <CircleCheck className="mr-2 text-green-600" />
                            Expected Answer
                          </CardTitle>
                          <CardDescription className="font-medium text-gray-700">
                            {feed.correct_ans}
                          </CardDescription>
                        </Card>

                        <Card className="border-none space-y-3 p-4 bg-red-50 rounded-lg shadow-md">
                          <CardTitle className="flex items-center text-lg">
                            <CircleCheck className="mr-2 text-red-600" />
                            Feedback
                          </CardTitle>
                          <CardDescription className="font-medium text-gray-700">
                            {feed.feedback}
                          </CardDescription>
                        </Card>
                      </>
                    )}
                  </TabsContent>

                  <TabsContent value="transcript" className="space-y-4">
                    <Card className="border-none space-y-3 p-4 bg-slate-50 rounded-lg">
                      <CardTitle className="text-sm font-semibold text-gray-800">
                        Question
                      </CardTitle>
                      <CardDescription className="text-sm text-gray-700 font-medium">
                        {feed.question}
                      </CardDescription>
                    </Card>

                    <Card className="border-none space-y-3 p-4 bg-yellow-50/50 rounded-lg">
                      <CardTitle className="text-sm font-semibold text-gray-800">
                        Your Answer (Transcript)
                      </CardTitle>
                      <CardDescription className="text-sm text-gray-700 italic leading-relaxed">
                        {feed.user_ans}
                      </CardDescription>
                    </Card>

                    <Card className="border-none space-y-3 p-4 bg-green-50/50 rounded-lg">
                      <CardTitle className="text-sm font-semibold text-gray-800">
                        Expected Answer
                      </CardTitle>
                      <CardDescription className="text-sm text-gray-700 leading-relaxed">
                        {feed.correct_ans}
                      </CardDescription>
                    </Card>
                  </TabsContent>
                </Tabs>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      )}
    </div>
  );
};
