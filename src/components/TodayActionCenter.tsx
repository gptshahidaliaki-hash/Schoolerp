import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ClipboardCheck, DollarSign, FileText, CheckCircle2, ListTodo } from "lucide-react";
import { format } from "date-fns";
import { useNavigate } from "react-router-dom";

/**
 * TodayActionCenter — actionable task list shown at top of admin dashboard.
 * Each task is hidden once completed.
 */
export function TodayActionCenter() {
  const navigate = useNavigate();
  const today = format(new Date(), "yyyy-MM-dd");

  const { data: studentsCount = 0 } = useQuery({
    queryKey: ["tac-students-count"],
    queryFn: async () => {
      const { count } = await supabase.from("students").select("*", { count: "exact", head: true });
      return count ?? 0;
    },
  });

  const { data: attendanceMarkedToday = 0 } = useQuery({
    queryKey: ["tac-attendance-today", today],
    queryFn: async () => {
      const { count } = await supabase
        .from("attendance_students")
        .select("*", { count: "exact", head: true })
        .eq("date", today);
      return count ?? 0;
    },
  });

  const { data: unpaidCount = 0 } = useQuery({
    queryKey: ["tac-unpaid-count"],
    queryFn: async () => {
      const { count } = await supabase
        .from("student_fees")
        .select("*", { count: "exact", head: true })
        .gt("remaining_amount", 0);
      return count ?? 0;
    },
  });

  // Marks pending: any exam_subject without marks for at least one enrolled student
  const { data: marksPending = false } = useQuery({
    queryKey: ["tac-marks-pending"],
    queryFn: async () => {
      const { data: examSubs } = await supabase.from("exam_subjects").select("id, exam_id, subject_id").limit(50);
      if (!examSubs || examSubs.length === 0) return false;
      for (const es of examSubs) {
        const { count } = await supabase
          .from("marks")
          .select("*", { count: "exact", head: true })
          .eq("exam_id", es.exam_id)
          .eq("subject_id", es.subject_id);
        if ((count ?? 0) === 0) return true;
      }
      return false;
    },
  });

  type Task = { icon: React.ElementType; title: string; desc: string; cta: string; onClick: () => void; tone: "warn" | "info" };
  const tasks: Task[] = [];

  if (studentsCount > 0 && attendanceMarkedToday < studentsCount) {
    tasks.push({
      icon: ClipboardCheck,
      title: "Attendance not fully marked",
      desc: `${attendanceMarkedToday}/${studentsCount} students marked today`,
      cta: "Mark Attendance",
      onClick: () => navigate("/attendance"),
      tone: "warn",
    });
  }
  if (unpaidCount > 0) {
    tasks.push({
      icon: DollarSign,
      title: "Pending fee collection",
      desc: `${unpaidCount} student${unpaidCount > 1 ? "s have" : " has"} outstanding fees`,
      cta: "Collect Fee",
      onClick: () => navigate("/fees?tab=cashier"),
      tone: "warn",
    });
  }
  if (marksPending) {
    tasks.push({
      icon: FileText,
      title: "Exam marks pending",
      desc: "Some exam subjects have no marks entered yet",
      cta: "Enter Marks",
      onClick: () => navigate("/exams"),
      tone: "info",
    });
  }

  return (
    <Card className="mb-6 border-primary/20">
      <CardContent className="p-4 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <ListTodo className="h-4 w-4 text-primary" />
          Today's Tasks
        </div>
        {tasks.length === 0 ? (
          <div className="flex items-center gap-2 text-sm text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-4 w-4" />
            All caught up — no pending tasks for today.
          </div>
        ) : (
          <ul className="space-y-2">
            {tasks.map((t, i) => {
              const Icon = t.icon;
              return (
                <li
                  key={i}
                  className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 rounded-md border bg-card p-3"
                >
                  <div className="flex items-start gap-3">
                    <div className={`mt-0.5 rounded-md p-1.5 ${t.tone === "warn" ? "bg-destructive/10 text-destructive" : "bg-primary/10 text-primary"}`}>
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-foreground">{t.title}</p>
                      <p className="text-xs text-muted-foreground">{t.desc}</p>
                    </div>
                  </div>
                  <Button size="sm" onClick={t.onClick}>{t.cta}</Button>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
