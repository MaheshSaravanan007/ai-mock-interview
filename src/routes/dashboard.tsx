import { Headings } from "@/components/headings";
import { InterviewPin } from "@/components/pin";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/config/supabase.config";
import { Interview } from "@/types";
import { useAuth } from "@clerk/clerk-react";
import { Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { getLocalInterviewsByUser } from "@/lib/local-interviews";

export const Dashboard = () => {
  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [loading, setLoading] = useState(false);
  const { userId } = useAuth();

  useEffect(() => {
    const localInterviews = getLocalInterviewsByUser(userId);
    setInterviews(localInterviews);
    setLoading(true);

    // Initial fetch
    const fetchInterviews = async () => {
      try {
        const { data, error } = await supabase
          .from("interviews")
          .select("*")
          .eq("user_id", userId)
          .order("created_at", { ascending: false });

        if (error) throw error;

        const interviewList: Interview[] = (data || []).map((row) => ({
          id: row.id,
          position: row.position,
          description: row.description,
          experience: row.experience,
          userId: row.user_id,
          techStack: row.tech_stack,
          questions: row.questions,
          createdAt: row.created_at,
          updateAt: row.updated_at,
        }));

        const merged = [...localInterviews, ...interviewList].reduce(
          (acc, item) => {
            acc.set(item.id, item);
            return acc;
          },
          new Map<string, Interview>()
        );

        setInterviews(Array.from(merged.values()));
        setLoading(false);
      } catch (error) {
        console.log("Error on fetching : ", error);
        toast.info("Offline mode", {
          description: "Showing locally saved interviews.",
        });
        setLoading(false);
      }
    };

    fetchInterviews();

    // Realtime subscription
    const channel = supabase
      .channel("interviews-realtime")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "interviews",
          filter: `user_id=eq.${userId}`,
        },
        () => {
          // Re-fetch on any change
          fetchInterviews();
        }
      )
      .subscribe();

    const loadingTimeout = setTimeout(() => setLoading(false), 4000);

    return () => {
      clearTimeout(loadingTimeout);
      supabase.removeChannel(channel);
    };
  }, [userId]);

  return (
    <>
      <div className="flex w-full items-center justify-between">
        {/* headings */}
        <Headings
          title="Dashboard"
          description="Create and start you AI Mock interview"
        />
        <Link to={"/generate/create"}>
          <Button size={"sm"}>
            <Plus /> Add New
          </Button>
        </Link>
      </div>

      <Separator className="my-8" />
      {/* content section */}

      <div className="md:grid md:grid-cols-3 gap-3 py-4">
        {loading ? (
          Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-24 md:h-32 rounded-md" />
          ))
        ) : interviews.length > 0 ? (
          interviews.map((interview) => (
            <InterviewPin key={interview.id} interview={interview} />
          ))
        ) : (
          <div className="md:col-span-3 w-full flex flex-grow items-center justify-center h-96 flex-col">
            <img
              src="/assets/svg/not-found.svg"
              className="w-44 h-44 object-contain"
              alt=""
            />

            <h2 className="text-lg font-semibold text-muted-foreground">
              No Data Found
            </h2>

            <p className="w-full md:w-96 text-center text-sm text-neutral-400 mt-4">
              There is no available data to show. Please add some new mock
              interviews
            </p>

            <Link to={"/generate/create"} className="mt-4">
              <Button size={"sm"}>
                <Plus className="min-w-5 min-h-5 mr-1" />
                Add New
              </Button>
            </Link>
          </div>
        )}
      </div>
    </>
  );
};
