import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ClipboardCheck, DollarSign, FileText, CheckCircle2, ListTodo, Clock } from "lucide-react";
import { format } from "date-fns";
import { useNavigate } from "react-router-dom";
import { useSchoolSettings } from "@/hooks/useSchoolSettings";
import { getSchoolPhase, formatTime12 } from "@/lib/schoolHours";

const MAX_TASKS = 3;

/**
 * TodayActionCenter — actionable task list shown at top of admin dashboard.
 * Each task is hidden once completed. Capped at top {MAX_TASKS} priority items.
 */
export function TodayActionCenter() {
  const navigate = useNavigate();
  const today = format(new Date(), "yyyy-MM-dd");
  const { settings } = useSchoolSettings();
  const phase = getSchoolPhase(
    (settings as any)?.school_start_time,
    (settings as any)?.school_end_time
  );

  // Per-class attendance check: classes with NO records today
  const { data: classesMissingAttendance = 0 } = useQuery({
    queryKey: ["tac-classes-missing-attendance", today],
    queryFn: async () => {
      const [{ data: classes }, { data: marked }] = await Promise.all([
        supabase.from("classes").select("id"),
        supabase.from("attendance_students").select("class_id").eq("date", today),
      ]);
      const markedIds = new Set((marked ?? []).map((r: any) => r.class_id));
      return (classes ?? []).filter((c: any) => !markedIds.has(c.id)).length;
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

  // Marks pending: batched
  const { data: marksPending = false } = useQuery({
    queryKey: ["tac-marks-pending"],
    queryFn: async () => {
      const [{ data: examSubs }, { data: marks }] = await Promise.all([
        supabase.from("exam_subjects").select("exam_id, subject_id"),
        supabase.from("marks").select("exam_id, subject_id"),
      ]);
      if (!examSubs || examSubs.length === 0) return false;
      const have = new Set((marks ?? []).map((m: any) => `${m.exam_id}:${m.subject_id}`));
      return examSubs.some((es: any) => !have.has(`${es.exam_id}:${es.subject_id}`));
    },
  });

  type Task = {
    icon: React.ElementType;
    title: string;
    desc: string;
    cta: string;
    onClick: () => void;
    tone: "warn" | "info";
    priority: number;
  };
  const tasks: Task[] = [];

  // Attendance task only during/after school hours (avoid false urgency before opening)
  if (classesMissingAttendance > 0 && phase !== "before") {
    tasks.push({
      icon: ClipboardCheck,
      title: "Attendance not marked",
      desc: `${classesMissingAttendance} class${classesMissingAttendance > 1 ? "es have" : " has"} no attendance for today`,
      cta: "Mark Attendance",
      onClick: () => navigate("/attendance"),
      tone: "warn",
      priority: 1,
    });
  }
  if (unpaidCount > 0) {
    tasks.push({
      icon: DollarSign,
      title: "Outstanding fees",
      desc: `${unpaidCount} student${unpaidCount > 1 ? "s have" : " has"} outstanding balance`,
      cta: "Collect Fee",
      onClick: () => navigate("/fees?tab=cashier"),
      tone: "warn",
      priority: 2,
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
      priority: 3,
    });
  }

  // Sort by priority and cap
  tasks.sort((a, b) => a.priority - b.priority);
  const visibleTasks = tasks.slice(0, MAX_TASKS);

  const beforeSchoolMsg =
    phase === "before"
      ? `School has not started yet${
          (settings as any)?.school_start_time
            ? ` — starts at ${formatTime12((settings as any).school_start_time)}`
            : ""
        }.`
      : null;

  return (
    <Card className="mb-6 border-primary/20">
      <CardContent className="p-4 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <ListTodo className="h-4 w-4 text-primary" />
          Today's Tasks
        </div>
        {beforeSchoolMsg && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Clock className="h-4 w-4" />
            {beforeSchoolMsg}
          </div>
        )}
        {visibleTasks.length === 0 ? (
          <div className="flex items-center gap-2 text-sm text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-4 w-4" />
            All caught up — no pending tasks for today.
          </div>
        ) : (
          <ul className="space-y-2">
            {visibleTasks.map((t, i) => {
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
