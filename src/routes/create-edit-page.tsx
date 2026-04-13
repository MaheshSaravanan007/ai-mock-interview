import { FormMockInterview } from "@/components/form-mock-interview";
import { supabase } from "@/config/supabase.config";
import { Interview } from "@/types";
import { useEffect, useState } from "react";
import { normalizeQuestions } from "@/lib/helpers";
import { useParams } from "react-router-dom";

export const CreateEditPage = () => {
  const { interviewId } = useParams<{ interviewId: string }>();
  const [interview, setInterview] = useState<Interview | null>(null);

  useEffect(() => {
    const fetchInterview = async () => {
      if (interviewId) {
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
          }
        } catch (error) {
          console.log(error);
        }
      }
    };

    fetchInterview();
  }, [interviewId]);

  return (
    <div className="my-4 flex-col w-full">
      <FormMockInterview initialData={interview} />
    </div>
  );
};
