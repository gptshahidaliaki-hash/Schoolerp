import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { ArrowLeft, Loader2, Monitor, Clock, AlertTriangle, RefreshCw } from "lucide-react";
import { useNavigate } from "react-router-dom";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

interface PeriodSlot {
  period_number: number;
  start_time: string;
  end_time: string;
  period_id: string;
}

interface LiveRow {
  class_name: string;
  section_name: string;
  subject_name: string;
  teacher_name: string;
  teacher_id: string;
  is_absent: boolean;
  substitute_name: string | null;
  period: PeriodSlot;
}

export default function LiveDashboard() {
  const { role } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [currentPeriod, setCurrentPeriod] = useState<PeriodSlot | null>(null);
  const [nextPeriod, setNextPeriod] = useState<PeriodSlot | null>(null);
  const [currentRows, setCurrentRows] = useState<LiveRow[]>([]);
  const [nextRows, setNextRows] = useState<LiveRow[]>([]);
  const [countdown, setCountdown] = useState("");
  const [lastRefresh, setLastRefresh] = useState(new Date());

  const today = new Date();
  const dayName = DAYS[today.getDay()];

  const parseTime = (t: string) => {
    const [h, m] = t.split(":").map(Number);
    const d = new Date();
    d.setHours(h, m, 0, 0);
    return d;
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const now = new Date();

      // Load periods
      const { data: periods } = await supabase.from("timetable_periods").select("*").order("period_number");
      if (!periods || periods.length === 0) { setLoading(false); return; }

      const slots: PeriodSlot[] = periods.map(p => ({
        period_number: p.period_number,
        start_time: p.start_time,
        end_time: p.end_time,
        period_id: p.id,
      }));

      // Find current and next period
      let current: PeriodSlot | null = null;
      let next: PeriodSlot | null = null;
      for (let i = 0; i < slots.length; i++) {
        const start = parseTime(slots[i].start_time);
        const end = parseTime(slots[i].end_time);
        if (now >= start && now < end) {
          current = slots[i];
          next = slots[i + 1] || null;
          break;
        }
        if (now < start) {
          next = slots[i];
          break;
        }
      }
      setCurrentPeriod(current);
      setNextPeriod(next);

      // Load timetable for today
      const periodIds = [current?.period_id, next?.period_id].filter(Boolean) as string[];
      if (periodIds.length === 0) { setLoading(false); return; }

      const { data: ttEntries } = await supabase.from("timetable").select("*").eq("day_of_week", dayName).in("period_id", periodIds);
      if (!ttEntries) { setLoading(false); return; }

      // Load supporting data
      const classIds = [...new Set(ttEntries.map(t => t.class_id))];
      const subjectIds = [...new Set(ttEntries.map(t => t.subject_id))];
      const teacherIds = [...new Set(ttEntries.map(t => t.teacher_id))];
      const sectionIds = [...new Set(ttEntries.map(t => t.section_id).filter(Boolean))] as string[];

      const [classRes, subRes, profileRes, secRes] = await Promise.all([
        supabase.from("classes").select("id, name").in("id", classIds),
        supabase.from("subjects").select("id, name").in("id", subjectIds),
        supabase.from("profiles").select("user_id, full_name").in("user_id", teacherIds),
        sectionIds.length > 0 ? supabase.from("sections").select("id, name").in("id", sectionIds) : { data: [] },
      ]);

      const classMap = new Map(classRes.data?.map(c => [c.id, c.name]) || []);
      const subMap = new Map(subRes.data?.map(s => [s.id, s.name]) || []);
      const teacherMap = new Map(profileRes.data?.map(p => [p.user_id, p.full_name]) || []);
      const secMap = new Map((secRes.data as any[])?.map(s => [s.id, s.name]) || []);

      // Check staff attendance for today
      const todayStr = now.toISOString().split("T")[0];
      const { data: staffAtt } = await supabase.from("attendance_staff").select("user_id, status").eq("date", todayStr);
      const absentSet = new Set(staffAtt?.filter(a => a.status === "absent").map(a => a.user_id) || []);

      // Check substitutions for today
      const { data: subs } = await supabase.from("teacher_substitutions").select("*").eq("date", todayStr);
      const subLookup = new Map<string, string>();
      for (const sub of subs || []) {
        const key = `${sub.period_id}-${sub.class_id}-${sub.subject_id}`;
        subLookup.set(key, sub.substitute_teacher_id);
      }

      // Load substitute teacher names
      const subTeacherIds = [...new Set([...subLookup.values()])];
      let subTeacherMap = new Map<string, string>();
      if (subTeacherIds.length > 0) {
        const { data: subProfiles } = await supabase.from("profiles").select("user_id, full_name").in("user_id", subTeacherIds);
        subTeacherMap = new Map(subProfiles?.map(p => [p.user_id, p.full_name]) || []);
      }

      const buildRows = (periodId: string | undefined): LiveRow[] => {
        if (!periodId) return [];
        const period = slots.find(s => s.period_id === periodId)!;
        return ttEntries
          .filter(t => t.period_id === periodId)
          .map(t => {
            const subKey = `${t.period_id}-${t.class_id}-${t.subject_id}`;
            const subTeacherId = subLookup.get(subKey);
            return {
              class_name: classMap.get(t.class_id) || "",
              section_name: secMap.get(t.section_id!) || "",
              subject_name: subMap.get(t.subject_id) || "",
              teacher_name: teacherMap.get(t.teacher_id) || "",
              teacher_id: t.teacher_id,
              is_absent: absentSet.has(t.teacher_id),
              substitute_name: subTeacherId ? subTeacherMap.get(subTeacherId) || "Assigned" : null,
              period,
            };
          })
          .sort((a, b) => a.class_name.localeCompare(b.class_name));
      };

      setCurrentRows(buildRows(current?.period_id));
      setNextRows(buildRows(next?.period_id));
      setLastRefresh(new Date());
    } finally {
      setLoading(false);
    }
  }, [dayName]);

  useEffect(() => { loadData(); }, [loadData]);

  // Auto-refresh every 30 seconds
  useEffect(() => {
    const interval = setInterval(loadData, 30000);
    return () => clearInterval(interval);
  }, [loadData]);

  // Countdown timer
  useEffect(() => {
    if (!currentPeriod) { setCountdown(""); return; }
    const tick = () => {
      const end = parseTime(currentPeriod.end_time);
      const diff = end.getTime() - Date.now();
      if (diff <= 0) { setCountdown("Period ended"); return; }
      const m = Math.floor(diff / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      setCountdown(`${m}m ${s}s remaining`);
    };
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [currentPeriod]);

  if (role !== "admin") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background">
        <p className="text-muted-foreground">Admin access only.</p>
      </main>
    );
  }

  const renderTable = (rows: LiveRow[], label: string, periodInfo: PeriodSlot | null) => (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <Clock className="h-4 w-4" />
            {label}
            {periodInfo && (
              <Badge variant="outline">
                Period {periodInfo.period_number} ({periodInfo.start_time} – {periodInfo.end_time})
              </Badge>
            )}
          </CardTitle>
          {label.includes("Current") && countdown && (
            <Badge variant="secondary" className="animate-pulse">{countdown}</Badge>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground py-4 text-center">No classes scheduled.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Class</TableHead>
                <TableHead>Section</TableHead>
                <TableHead>Subject</TableHead>
                <TableHead>Teacher</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r, i) => (
                <TableRow key={i} className={r.is_absent && !r.substitute_name ? "bg-destructive/5" : ""}>
                  <TableCell className="font-medium">{r.class_name}</TableCell>
                  <TableCell>{r.section_name || "—"}</TableCell>
                  <TableCell>{r.subject_name}</TableCell>
                  <TableCell>
                    {r.substitute_name ? (
                      <div className="space-y-1">
                        <span className="line-through text-muted-foreground text-xs">{r.teacher_name}</span>
                        <div className="flex items-center gap-1">
                          <span>{r.substitute_name}</span>
                          <Badge variant="secondary" className="text-xs">Substitute</Badge>
                        </div>
                      </div>
                    ) : (
                      r.teacher_name
                    )}
                  </TableCell>
                  <TableCell>
                    {r.is_absent && !r.substitute_name ? (
                      <Badge variant="destructive" className="flex items-center gap-1 w-fit">
                        <AlertTriangle className="h-3 w-3" /> Absent – Sub Required
                      </Badge>
                    ) : r.substitute_name ? (
                      <Badge variant="secondary">Covered</Badge>
                    ) : (
                      <Badge variant="default">In Progress</Badge>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );

  return (
    <main className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => navigate("/dashboard")}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <Monitor className="h-5 w-5 text-primary" />
            <h1 className="text-lg font-semibold text-foreground">Live School Dashboard</h1>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm text-muted-foreground">{dayName} · Last refresh: {lastRefresh.toLocaleTimeString()}</span>
            <Button variant="outline" size="sm" onClick={loadData} disabled={loading}>
              <RefreshCw className={`h-4 w-4 mr-1 ${loading ? "animate-spin" : ""}`} /> Refresh
            </Button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-6 py-8 space-y-6">
        {loading && currentRows.length === 0 ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : (
          <>
            {renderTable(currentRows, "Current Period", currentPeriod)}
            {renderTable(nextRows, "Next Period", nextPeriod)}
          </>
        )}
      </div>
    </main>
  );
}
