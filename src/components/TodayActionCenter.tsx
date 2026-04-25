import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FileText, ListTodo } from "lucide-react";
import { useNavigate } from "react-router-dom";

/**
 * TodayActionCenter — secondary task list (e.g. exam marks pending).
 * Daily attendance/timing flow is owned by DailyFlowCard.
 * Outstanding fees are owned by FinancialOutstandingCard.
 * Renders nothing when there are no actionable secondary tasks.
 */
export function TodayActionCenter() {
  const navigate = useNavigate();

  const { data: marksPending = false } = useQuery({
    queryKey: ["tac-marks-pending"],
    queryFn: async () => {
      const [{ data: examSubs }, { data: marks }] = await Promise.all([
        supabase.from("exam_subjects").select("exam_id, subject_id"),
        supabase.from("marks").select("exam_id, subject_id"),
      ]);
      if (!examSubs || examSubs.length === 0) return false;
      const have = new Set(
        (marks ?? []).map((m: any) => `${m.exam_id}:${m.subject_id}`)
      );
      return examSubs.some(
        (es: any) => !have.has(`${es.exam_id}:${es.subject_id}`)
      );
    },
  });

  type Task = {
    icon: React.ElementType;
    title: string;
    desc: string;
    cta: string;
    onClick: () => void;
  };
  const tasks: Task[] = [];

  if (marksPending) {
    tasks.push({
      icon: FileText,
      title: "Exam marks pending",
      desc: "Some exam subjects have no marks entered yet",
      cta: "Enter Marks",
      onClick: () => navigate("/exams"),
    });
  }

  if (tasks.length === 0) return null;

  return (
    <Card className="mb-6 border-primary/20">
      <CardContent className="p-4 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <ListTodo className="h-4 w-4 text-primary" />
          Today's Tasks
        </div>
        <ul className="space-y-2">
          {tasks.map((t, i) => {
            const Icon = t.icon;
            return (
              <li
                key={i}
                className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 rounded-md border bg-card p-3"
              >
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 rounded-md p-1.5 bg-primary/10 text-primary">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      {t.title}
                    </p>
                    <p className="text-xs text-muted-foreground">{t.desc}</p>
                  </div>
                </div>
                <Button size="sm" onClick={t.onClick}>
                  {t.cta}
                </Button>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
