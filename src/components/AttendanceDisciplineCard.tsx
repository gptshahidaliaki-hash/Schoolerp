import { useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, CalendarX, ChevronRight } from "lucide-react";
import { format, subDays } from "date-fns";
import { useNavigate } from "react-router-dom";
import { useSchoolSettings } from "@/hooks/useSchoolSettings";
import { getSchoolPhase } from "@/lib/schoolHours";
import { pruneOld, markDayComplete, isDayMarkedComplete } from "@/lib/attendanceDiscipline";

/**
 * Attendance discipline:
 *  - TODAY missed (only after school ends): list students with no record, grouped by class.
 *  - YESTERDAY incomplete: top-priority reminder until completed; auto-clears when complete.
 *  - Tracks only today + yesterday; older history discarded.
 */
export function AttendanceDisciplineCard() {
  const navigate = useNavigate();
  const { settings } = useSchoolSettings();
  const today = format(new Date(), "yyyy-MM-dd");
  const yesterday = format(subDays(new Date(), 1), "yyyy-MM-dd");
  const phase = getSchoolPhase(settings?.school_start_time, settings?.school_end_time);

  useEffect(() => {
    pruneOld();
  }, []);

  // Active students with class info
  const { data: students = [] } = useQuery({
    queryKey: ["att-discipline-students"],
    queryFn: async () => {
      const { data } = await supabase
        .from("students")
        .select("id, full_name, class_id, status")
        .eq("status", "Active");
      return data ?? [];
    },
  });

  const { data: classes = [] } = useQuery({
    queryKey: ["att-discipline-classes"],
    queryFn: async () => {
      const { data } = await supabase.from("classes").select("id, name");
      return data ?? [];
    },
  });

  const { data: todayRecords = [] } = useQuery({
    queryKey: ["att-discipline-today", today],
    queryFn: async () => {
      const { data } = await supabase
        .from("attendance_students")
        .select("student_id")
        .eq("date", today);
      return data ?? [];
    },
  });

  const { data: yesterdayRecords = [] } = useQuery({
    queryKey: ["att-discipline-yesterday", yesterday],
    queryFn: async () => {
      const { data } = await supabase
        .from("attendance_students")
        .select("student_id")
        .eq("date", yesterday);
      return data ?? [];
    },
  });

  const classMap = useMemo(
    () => new Map(classes.map((c: any) => [c.id, c.name])),
    [classes]
  );

  const missedToday = useMemo(() => {
    const marked = new Set(todayRecords.map((r: any) => r.student_id));
    const groups = new Map<string, string[]>();
    for (const s of students as any[]) {
      if (!s.class_id || marked.has(s.id)) continue;
      const cname = classMap.get(s.class_id) || "Unassigned";
      if (!groups.has(cname)) groups.set(cname, []);
      groups.get(cname)!.push(s.full_name);
    }
    return groups;
  }, [students, todayRecords, classMap]);

  const yesterdayMissedCount = useMemo(() => {
    const marked = new Set(yesterdayRecords.map((r: any) => r.student_id));
    return (students as any[]).filter((s: any) => s.class_id && !marked.has(s.id)).length;
  }, [students, yesterdayRecords]);

  // Auto-clear yesterday flag when complete
  useEffect(() => {
    if (yesterdayMissedCount === 0 && students.length > 0) {
      markDayComplete(yesterday);
    }
  }, [yesterdayMissedCount, students.length, yesterday]);

  const showYesterday =
    yesterdayMissedCount > 0 && !isDayMarkedComplete(yesterday) && students.length > 0;
  const showToday = phase === "after" && missedToday.size > 0;

  if (!showYesterday && !showToday) return null;

  const totalMissedToday = Array.from(missedToday.values()).reduce(
    (s, arr) => s + arr.length,
    0
  );

  return (
    <div className="mb-6 space-y-3">
      {showYesterday && (
        <Card className="border-destructive/40 bg-destructive/5">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-foreground">
                Yesterday's attendance is incomplete
              </p>
              <p className="text-xs text-muted-foreground">
                {yesterdayMissedCount} student{yesterdayMissedCount > 1 ? "s" : ""} pending — please complete before starting today.
              </p>
            </div>
            <Button size="sm" onClick={() => navigate("/attendance")}>
              Complete Now
            </Button>
          </CardContent>
        </Card>
      )}

      {showToday && (
        <Card className="border-amber-500/40 bg-amber-500/5">
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600">
                <CalendarX className="h-5 w-5" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-foreground">
                  Missed Attendance Today
                </p>
                <p className="text-xs text-muted-foreground">
                  {totalMissedToday} student{totalMissedToday > 1 ? "s" : ""} across {missedToday.size} class
                  {missedToday.size > 1 ? "es" : ""} not marked.
                </p>
              </div>
              <Button size="sm" variant="outline" onClick={() => navigate("/attendance")}>
                Review
              </Button>
            </div>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {Array.from(missedToday.entries()).map(([cname, names]) => (
                <div key={cname} className="rounded-md border bg-card p-2">
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-xs font-medium text-foreground">{cname}</p>
                    <Badge variant="outline" className="text-[10px]">
                      {names.length}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground line-clamp-2">
                    {names.slice(0, 6).join(", ")}
                    {names.length > 6 ? ` +${names.length - 6} more` : ""}
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
