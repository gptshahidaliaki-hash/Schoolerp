import { useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AlertTriangle,
  CalendarX,
  CheckCircle2,
  Clock,
  Loader2,
} from "lucide-react";
import { format, subDays } from "date-fns";
import { useNavigate } from "react-router-dom";
import { useSchoolSettings } from "@/hooks/useSchoolSettings";
import { getSchoolPhase, formatTime12 } from "@/lib/schoolHours";
import {
  pruneOld,
  markDayComplete,
  isDayMarkedComplete,
} from "@/lib/attendanceDiscipline";

/**
 * DailyFlowCard — single source of truth for the daily attendance/timing message.
 *
 * Strict priority order (only ONE state shown):
 *   1. Yesterday attendance incomplete → red, blocks all other messages
 *   2. Today attendance status (depends on phase: before / during / after)
 *   3. Healthy ready/completed message
 *
 * Color states:
 *   🔴 destructive  — incomplete / missed
 *   🟡 amber       — in progress
 *   🟢 emerald     — completed / ready
 */
export function DailyFlowCard() {
  const navigate = useNavigate();
  const { settings } = useSchoolSettings();
  const today = format(new Date(), "yyyy-MM-dd");
  const yesterday = format(subDays(new Date(), 1), "yyyy-MM-dd");
  const phase = getSchoolPhase(
    (settings as any)?.school_start_time,
    (settings as any)?.school_end_time
  );

  useEffect(() => {
    pruneOld();
  }, []);

  const { data: students = [] } = useQuery({
    queryKey: ["dailyflow-students"],
    queryFn: async () => {
      const { data } = await supabase
        .from("students")
        .select("id, full_name, class_id, status")
        .eq("status", "Active");
      return data ?? [];
    },
  });

  const { data: classes = [] } = useQuery({
    queryKey: ["dailyflow-classes"],
    queryFn: async () => {
      const { data } = await supabase.from("classes").select("id, name");
      return data ?? [];
    },
  });

  const { data: todayRecords = [] } = useQuery({
    queryKey: ["dailyflow-today", today],
    queryFn: async () => {
      const { data } = await supabase
        .from("attendance_students")
        .select("student_id, class_id")
        .eq("date", today);
      return data ?? [];
    },
  });

  const { data: yesterdayRecords = [] } = useQuery({
    queryKey: ["dailyflow-yesterday", yesterday],
    queryFn: async () => {
      const { data } = await supabase
        .from("attendance_students")
        .select("student_id")
        .eq("date", yesterday);
      return data ?? [];
    },
  });

  const classMap = useMemo(
    () => new Map((classes as any[]).map((c) => [c.id, c.name])),
    [classes]
  );

  const yesterdayMissedCount = useMemo(() => {
    const marked = new Set(yesterdayRecords.map((r: any) => r.student_id));
    return (students as any[]).filter(
      (s: any) => s.class_id && !marked.has(s.id)
    ).length;
  }, [students, yesterdayRecords]);

  // Auto-clear yesterday flag once complete
  useEffect(() => {
    if (yesterdayMissedCount === 0 && (students as any[]).length > 0) {
      markDayComplete(yesterday);
    }
  }, [yesterdayMissedCount, students, yesterday]);

  const yesterdayBlocked =
    yesterdayMissedCount > 0 &&
    !isDayMarkedComplete(yesterday) &&
    (students as any[]).length > 0;

  // Today computations
  const markedClassIds = useMemo(
    () => new Set((todayRecords as any[]).map((r) => r.class_id)),
    [todayRecords]
  );
  const totalClasses = (classes as any[]).length;
  const classesRemaining = Math.max(totalClasses - markedClassIds.size, 0);
  const todayComplete = totalClasses > 0 && classesRemaining === 0;

  const missedTodayByClass = useMemo(() => {
    const marked = new Set((todayRecords as any[]).map((r) => r.student_id));
    const groups = new Map<string, string[]>();
    for (const s of students as any[]) {
      if (!s.class_id || marked.has(s.id)) continue;
      const cname = classMap.get(s.class_id) || "Unassigned";
      if (!groups.has(cname)) groups.set(cname, []);
      groups.get(cname)!.push(s.full_name);
    }
    return groups;
  }, [students, todayRecords, classMap]);
  const totalMissedToday = Array.from(missedTodayByClass.values()).reduce(
    (s, a) => s + a.length,
    0
  );

  if ((students as any[]).length === 0) return null;

  // ───────── PRIORITY 1: Yesterday incomplete ─────────
  if (yesterdayBlocked) {
    return (
      <Wrapper tone="red">
        <Row
          icon={AlertTriangle}
          tone="red"
          title="Yesterday's attendance is incomplete"
          desc={`${yesterdayMissedCount} student${
            yesterdayMissedCount > 1 ? "s" : ""
          } pending — please complete before starting today.`}
          cta="Complete Attendance"
          onClick={() => navigate("/attendance")}
        />
      </Wrapper>
    );
  }

  // ───────── PRIORITY 2: Today, by phase ─────────
  if (phase === "before") {
    const startTxt = (settings as any)?.school_start_time
      ? formatTime12((settings as any).school_start_time)
      : null;
    return (
      <Wrapper tone="green">
        <Row
          icon={Clock}
          tone="green"
          title={
            startTxt
              ? `School has not started yet — starts at ${startTxt}`
              : "School has not started yet"
          }
          desc="You're ready for today."
        />
      </Wrapper>
    );
  }

  if (phase === "during") {
    if (todayComplete) {
      return (
        <Wrapper tone="green">
          <Row
            icon={CheckCircle2}
            tone="green"
            title="Attendance completed for today"
            desc="All classes have marked attendance."
          />
        </Wrapper>
      );
    }
    return (
      <Wrapper tone="amber">
        <Row
          icon={Loader2}
          tone="amber"
          title={`Attendance in progress — ${classesRemaining} class${
            classesRemaining > 1 ? "es" : ""
          } remaining`}
          desc="Mark attendance for the remaining classes."
          cta="Mark Attendance"
          onClick={() => navigate("/attendance")}
        />
      </Wrapper>
    );
  }

  // phase === "after"
  if (todayComplete) {
    return (
      <Wrapper tone="green">
        <Row
          icon={CheckCircle2}
          tone="green"
          title="All attendance marked for today"
          desc="School hours have ended."
        />
      </Wrapper>
    );
  }

  return (
    <Wrapper tone="red">
      <div className="space-y-3">
        <Row
          icon={CalendarX}
          tone="red"
          title={`Missed Attendance Today — ${totalMissedToday} student${
            totalMissedToday > 1 ? "s" : ""
          } not marked`}
          desc={`Across ${missedTodayByClass.size} class${
            missedTodayByClass.size > 1 ? "es" : ""
          }.`}
          cta="Review"
          onClick={() => navigate("/attendance")}
        />
        <div className="space-y-2 max-h-48 overflow-y-auto">
          {Array.from(missedTodayByClass.entries()).map(([cname, names]) => (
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
      </div>
    </Wrapper>
  );
}

type Tone = "red" | "amber" | "green";

function Wrapper({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  const cls =
    tone === "red"
      ? "border-destructive/40 bg-destructive/5"
      : tone === "amber"
        ? "border-amber-500/40 bg-amber-500/5"
        : "border-emerald-500/40 bg-emerald-500/5";
  return (
    <Card className={`mb-6 ${cls}`}>
      <CardContent className="p-4">{children}</CardContent>
    </Card>
  );
}

function Row({
  icon: Icon,
  tone,
  title,
  desc,
  cta,
  onClick,
}: {
  icon: React.ElementType;
  tone: Tone;
  title: string;
  desc?: string;
  cta?: string;
  onClick?: () => void;
}) {
  const iconWrap =
    tone === "red"
      ? "bg-destructive/10 text-destructive"
      : tone === "amber"
        ? "bg-amber-500/10 text-amber-600"
        : "bg-emerald-500/10 text-emerald-600";
  return (
    <div className="flex items-center gap-4">
      <div
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${iconWrap}`}
      >
        <Icon className={`h-5 w-5 ${tone === "amber" ? "animate-spin" : ""}`} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-foreground">{title}</p>
        {desc && <p className="text-xs text-muted-foreground">{desc}</p>}
      </div>
      {cta && onClick && (
        <Button size="sm" onClick={onClick}>
          {cta}
        </Button>
      )}
    </div>
  );
}
