import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { CalendarX, Sparkles } from "lucide-react";
import { format } from "date-fns";
import { useSchoolSettings } from "@/hooks/useSchoolSettings";
import { getSchoolPhase } from "@/lib/schoolHours";

/**
 * SmartAlerts — secondary insights only.
 * Timing, attendance-completion and "all clear" messages are owned by DailyFlowCard.
 * This component is limited to: low present-rate insight (during/after school).
 */
export function SmartAlerts() {
  const today = format(new Date(), "yyyy-MM-dd");
  const { settings } = useSchoolSettings();
  const phase = getSchoolPhase(
    (settings as any)?.school_start_time,
    (settings as any)?.school_end_time
  );

  const { data: attendanceToday = [] } = useQuery({
    queryKey: ["alerts-attendance-today", today],
    queryFn: async () => {
      const { data } = await supabase
        .from("attendance_students")
        .select("status")
        .eq("date", today);
      return data ?? [];
    },
  });

  const presentRate = attendanceToday.length
    ? (attendanceToday.filter(
        (a: any) => a.status === "present" || a.status === "late"
      ).length /
        attendanceToday.length) *
      100
    : null;

  const alerts: { icon: React.ElementType; text: string }[] = [];

  if (phase !== "before" && presentRate !== null && presentRate < 75) {
    alerts.push({
      icon: CalendarX,
      text: `Low attendance today (${presentRate.toFixed(0)}%) — follow up with absent students' parents.`,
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
