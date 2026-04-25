import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { DollarSign, CalendarX, Sparkles, CheckCircle2, Clock } from "lucide-react";
import { format } from "date-fns";
import { useSchoolSettings } from "@/hooks/useSchoolSettings";
import { getSchoolPhase, formatTime12 } from "@/lib/schoolHours";

/**
 * SmartAlerts — assistant-style guidance shown at the top of the admin dashboard.
 * Consistent with TodayActionCenter — never shows "All clear" if attendance incomplete.
 */
export function SmartAlerts() {
  const today = format(new Date(), "yyyy-MM-dd");
  const { settings } = useSchoolSettings();
  const phase = getSchoolPhase(
    (settings as any)?.school_start_time,
    (settings as any)?.school_end_time
  );

  const { data: studentsCount = 0 } = useQuery({
    queryKey: ["alerts-students-count"],
    queryFn: async () => {
      const { count } = await supabase.from("students").select("*", { count: "exact", head: true });
      return count ?? 0;
    },
  });

  const { data: classCounts = { total: 0, marked: 0 } } = useQuery({
    queryKey: ["alerts-class-attendance", today],
    queryFn: async () => {
      const [{ data: classes }, { data: marked }] = await Promise.all([
        supabase.from("classes").select("id"),
        supabase.from("attendance_students").select("class_id").eq("date", today),
      ]);
      const markedIds = new Set((marked ?? []).map((r: any) => r.class_id));
      return { total: (classes ?? []).length, marked: markedIds.size };
    },
  });

  const { data: attendanceToday = [] } = useQuery({
    queryKey: ["alerts-attendance-today", today],
    queryFn: async () => {
      const { data } = await supabase.from("attendance_students").select("status").eq("date", today);
      return data ?? [];
    },
  });

  const { data: unpaid = [] } = useQuery({
    queryKey: ["alerts-unpaid"],
    queryFn: async () => {
      const { data } = await supabase
        .from("student_fees")
        .select("student_id, remaining_amount")
        .gt("remaining_amount", 0);
      return data ?? [];
    },
  });

  const presentRate = attendanceToday.length
    ? (attendanceToday.filter((a: any) => a.status === "present" || a.status === "late").length /
        attendanceToday.length) *
      100
    : null;

  const unpaidStudents = new Set(unpaid.map((u: any) => u.student_id)).size;
  const totalDue = unpaid.reduce((s: number, u: any) => s + Number(u.remaining_amount || 0), 0);

  const attendanceComplete =
    classCounts.total > 0 && classCounts.marked >= classCounts.total;

  const alerts: { tone: "warn" | "info" | "ok"; icon: React.ElementType; text: string }[] = [];

  if (studentsCount === 0) {
    alerts.push({
      tone: "info",
      icon: Sparkles,
      text: "No students yet — load demo data or import students to get started.",
    });
  }

  // Attendance messaging — only relevant during/after school hours
  if (studentsCount > 0 && phase === "before") {
    alerts.push({
      tone: "info",
      icon: Clock,
      text: `School has not started yet${
        (settings as any)?.school_start_time
          ? ` — starts at ${formatTime12((settings as any).school_start_time)}`
          : ""
      }.`,
    });
  } else if (studentsCount > 0 && !attendanceComplete && classCounts.total > 0) {
    const missing = classCounts.total - classCounts.marked;
    alerts.push({
      tone: "warn",
      icon: CalendarX,
      text: `Attendance incomplete — ${missing} class${missing > 1 ? "es have" : " has"} not marked attendance.`,
    });
  } else if (presentRate !== null && presentRate < 75) {
    alerts.push({
      tone: "warn",
      icon: CalendarX,
      text: `Low attendance today (${presentRate.toFixed(0)}%) — follow up with absent students' parents.`,
    });
  }

  if (unpaidStudents > 0) {
    alerts.push({
      tone: "warn",
      icon: DollarSign,
      text: `${unpaidStudents} student${unpaidStudents > 1 ? "s have" : " has"} outstanding fees (total: ${totalDue.toLocaleString()}).`,
    });
  }

  // "All clear" only when every check is healthy
  if (
    studentsCount > 0 &&
    attendanceComplete &&
    (presentRate === null || presentRate >= 75) &&
    unpaidStudents === 0 &&
    phase !== "before"
  ) {
    alerts.push({
      tone: "ok",
      icon: CheckCircle2,
      text:
        phase === "after"
          ? "School hours ended — everything looks healthy today."
          : "All clear — attendance and fees look healthy today.",
    });
  }

  if (alerts.length === 0) return null;

  return (
    <Card className="mb-6 border-primary/20 bg-gradient-to-br from-primary/5 to-transparent">
      <CardContent className="p-4 space-y-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <Sparkles className="h-4 w-4 text-primary" />
          Smart Insights
        </div>
        <ul className="space-y-1.5">
          {alerts.map((a, i) => {
            const Icon = a.icon;
            const tone =
              a.tone === "warn"
                ? "text-destructive"
                : a.tone === "ok"
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-muted-foreground";
            return (
              <li key={i} className="flex items-start gap-2 text-sm">
                <Icon className={`h-4 w-4 mt-0.5 shrink-0 ${tone}`} />
                <span className="text-foreground">{a.text}</span>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
