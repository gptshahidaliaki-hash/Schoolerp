import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Loader2, Monitor, Clock, AlertTriangle, RefreshCw, Maximize, Minimize, BookOpen, User, Activity } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { ViewerBanner } from "@/components/ViewerBanner";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

interface PeriodSlot {
  period_number: number;
  start_time: string;
  end_time: string;
  period_id: string;
}

interface LiveCard {
  class_name: string;
  section_name: string;
  subject_name: string;
  teacher_name: string;
  teacher_id: string;
  is_absent: boolean;
  substitute_name: string | null;
  period: PeriodSlot;
  next_subject?: string;
  next_teacher?: string;
  next_start?: string;
}

export default function LiveDashboard() {
  const { isAdmin, isViewer } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [currentPeriod, setCurrentPeriod] = useState<PeriodSlot | null>(null);
  const [cards, setCards] = useState<LiveCard[]>([]);
  const [countdown, setCountdown] = useState("");
  const [lastRefresh, setLastRefresh] = useState(new Date());
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [noTimetable, setNoTimetable] = useState(false);
  const [liveTime, setLiveTime] = useState(new Date());

  const today = new Date();
  const dayName = DAYS[today.getDay()];

  const parseTime = (t: string) => {
    const [h, m] = t.split(":").map(Number);
    const d = new Date();
    d.setHours(h, m, 0, 0);
    return d;
  };

  // Live clock
  useEffect(() => {
    const i = setInterval(() => setLiveTime(new Date()), 1000);
    return () => clearInterval(i);
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const now = new Date();
      const { data: periods } = await supabase.from("timetable_periods").select("*").order("period_number");
      if (!periods || periods.length === 0) { setNoTimetable(true); setLoading(false); return; }

      const slots: PeriodSlot[] = periods.map(p => ({
        period_number: p.period_number, start_time: p.start_time, end_time: p.end_time, period_id: p.id,
      }));

      let current: PeriodSlot | null = null;
      let next: PeriodSlot | null = null;
      for (let i = 0; i < slots.length; i++) {
        const start = parseTime(slots[i].start_time);
        const end = parseTime(slots[i].end_time);
        if (now >= start && now < end) { current = slots[i]; next = slots[i + 1] || null; break; }
        if (now < start) { next = slots[i]; break; }
      }
      setCurrentPeriod(current);

      const periodIds = [current?.period_id, next?.period_id].filter(Boolean) as string[];
      if (periodIds.length === 0) { setCards([]); setNoTimetable(false); setLoading(false); return; }

      const { data: ttEntries } = await supabase.from("timetable").select("*").eq("day_of_week", dayName).in("period_id", periodIds);
      if (!ttEntries || ttEntries.length === 0) { setCards([]); setNoTimetable(true); setLoading(false); return; }
      setNoTimetable(false);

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

      const todayStr = now.toISOString().split("T")[0];
      const { data: staffAtt } = await supabase.from("attendance_staff").select("user_id, status").eq("date", todayStr);
      const absentSet = new Set(staffAtt?.filter(a => a.status === "absent" || a.status === "leave").map(a => a.user_id) || []);

      const { data: subs } = await supabase.from("teacher_substitutions").select("*").eq("date", todayStr);
      const subLookup = new Map<string, string>();
      for (const sub of subs || []) {
        subLookup.set(`${sub.period_id}-${sub.class_id}-${sub.subject_id}`, sub.substitute_teacher_id);
      }

      const subTeacherIds = [...new Set([...subLookup.values()])];
      let subTeacherMap = new Map<string, string>();
      if (subTeacherIds.length > 0) {
        const { data: subProfiles } = await supabase.from("profiles").select("user_id, full_name").in("user_id", subTeacherIds);
        subTeacherMap = new Map(subProfiles?.map(p => [p.user_id, p.full_name]) || []);
      }

      const currentEntries = ttEntries.filter(t => t.period_id === current?.period_id);
      const nextEntries = ttEntries.filter(t => t.period_id === next?.period_id);

      const liveCards: LiveCard[] = currentEntries.map(t => {
        const subKey = `${t.period_id}-${t.class_id}-${t.subject_id}`;
        const subTeacherId = subLookup.get(subKey);
        const nextEntry = nextEntries.find(n => n.class_id === t.class_id && n.section_id === t.section_id);
        return {
          class_name: classMap.get(t.class_id) || "",
          section_name: secMap.get(t.section_id!) || "",
          subject_name: subMap.get(t.subject_id) || "",
          teacher_name: teacherMap.get(t.teacher_id) || "",
          teacher_id: t.teacher_id,
          is_absent: absentSet.has(t.teacher_id),
          substitute_name: subTeacherId ? subTeacherMap.get(subTeacherId) || "Assigned" : null,
          period: current!,
          next_subject: nextEntry ? subMap.get(nextEntry.subject_id) || "" : undefined,
          next_teacher: nextEntry ? teacherMap.get(nextEntry.teacher_id) || "" : undefined,
          next_start: next ? next.start_time : undefined,
        };
      }).sort((a, b) => a.class_name.localeCompare(b.class_name));

      setCards(liveCards);
      setLastRefresh(new Date());
    } finally {
      setLoading(false);
    }
  }, [dayName]);

  useEffect(() => { loadData(); }, [loadData]);
  useEffect(() => { const i = setInterval(loadData, 30000); return () => clearInterval(i); }, [loadData]);

  useEffect(() => {
    if (!currentPeriod) { setCountdown(""); return; }
    const tick = () => {
      const end = parseTime(currentPeriod.end_time);
      const diff = end.getTime() - Date.now();
      if (diff <= 0) { setCountdown("Period ended"); return; }
      const m = Math.floor(diff / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      setCountdown(`${m}m ${s}s`);
    };
    tick();
    const i = setInterval(tick, 1000);
    return () => clearInterval(i);
  }, [currentPeriod]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen();
      setIsFullscreen(true);
    } else {
      document.exitFullscreen();
      setIsFullscreen(false);
    }
  };

  const getMinutesRemaining = () => {
    if (!currentPeriod) return 999;
    const end = parseTime(currentPeriod.end_time);
    return Math.floor((end.getTime() - Date.now()) / 60000);
  };

  const getCardColor = (card: LiveCard) => {
    if (card.is_absent && !card.substitute_name) return "border-destructive bg-destructive/5 shadow-destructive/20";
    const mins = getMinutesRemaining();
    if (mins <= 5) return "border-yellow-500 bg-yellow-50 dark:bg-yellow-900/10 shadow-yellow-500/20";
    return "border-green-500 bg-green-50 dark:bg-green-900/10 shadow-green-500/20";
  };

  const activeCount = cards.filter(c => !c.is_absent || c.substitute_name).length;

  if (!isAdmin && !isViewer) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background">
        <p className="text-muted-foreground">Admin or Viewer access only.</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-background">
      {isViewer && <ViewerBanner />}
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6 py-3 flex-wrap gap-2">
          <div className="flex items-center gap-3">
            {!isFullscreen && (
              <Button variant="ghost" size="icon" onClick={() => navigate("/dashboard")}>
                <ArrowLeft className="h-4 w-4" />
              </Button>
            )}
            <Monitor className="h-5 w-5 text-primary" />
            <div>
              <h1 className="text-lg font-bold text-foreground">LIVE SCHOOL ACTIVITY</h1>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span>{dayName}</span>
                <span>•</span>
                <span className="font-mono">{liveTime.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</span>
                {currentPeriod && (
                  <>
                    <span>•</span>
                    <span>Period {currentPeriod.period_number}</span>
                  </>
                )}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {cards.length > 0 && (
              <Badge variant="outline" className="text-sm px-3 py-1">
                <Activity className="h-3 w-3 mr-1" />
                Active: {activeCount} / {cards.length}
              </Badge>
            )}
            {currentPeriod && countdown && (
              <Badge variant="secondary" className="animate-pulse text-sm px-3 py-1">
                <Clock className="h-3 w-3 mr-1" /> {countdown}
              </Badge>
            )}
            <Button variant="outline" size="sm" onClick={loadData} disabled={loading}>
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            </Button>
            <Button variant="outline" size="sm" onClick={toggleFullscreen}>
              {isFullscreen ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
            </Button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 py-6">
        {currentPeriod && (
          <div className="mb-4 flex items-center gap-2 flex-wrap">
            <Badge variant="default" className="text-sm">
              Period {currentPeriod.period_number} · {currentPeriod.start_time} – {currentPeriod.end_time}
            </Badge>
            <span className="text-xs text-muted-foreground">Last refresh: {lastRefresh.toLocaleTimeString()}</span>
          </div>
        )}

        {loading && cards.length === 0 ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : noTimetable ? (
          <div className="flex flex-col items-center justify-center py-20 text-center px-4">
            <AlertTriangle className="h-12 w-12 text-yellow-500 mb-4" />
            <h2 className="text-xl font-semibold text-foreground mb-2">⚠ Timetable not generated</h2>
            <p className="text-muted-foreground max-w-md">
              No timetable data found for {dayName}. Generate a timetable from the Smart Timetable Assistant or add entries manually.
            </p>
            {isAdmin && (
              <Button className="mt-4" onClick={() => navigate("/timetable-generator")}>
                Generate Timetable
              </Button>
            )}
          </div>
        ) : cards.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <Clock className="h-12 w-12 text-muted-foreground mb-4" />
            <h2 className="text-xl font-semibold text-foreground mb-2">No active period</h2>
            <p className="text-muted-foreground">School hours have ended or haven't started yet.</p>
          </div>
        ) : (
          <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {cards.map((card, i) => (
              <div
                key={i}
                className={`rounded-xl border-2 p-4 shadow-lg transition-all hover:scale-[1.02] ${getCardColor(card)}`}
              >
                {/* Header */}
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-bold text-foreground text-lg">
                    {card.class_name} {card.section_name && `(${card.section_name})`}
                  </h3>
                  {card.is_absent && !card.substitute_name ? (
                    <Badge variant="destructive" className="text-xs">
                      <AlertTriangle className="h-3 w-3 mr-1" /> No Sub
                    </Badge>
                  ) : card.substitute_name ? (
                    <Badge variant="secondary" className="text-xs">Covered</Badge>
                  ) : (
                    <Badge className="text-xs bg-green-600 hover:bg-green-700">Active</Badge>
                  )}
                </div>

                {/* Current */}
                <div className="space-y-2 mb-3">
                  <div className="flex items-center gap-2 text-sm">
                    <BookOpen className="h-4 w-4 text-primary shrink-0" />
                    <span className="font-medium text-foreground">{card.subject_name}</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <User className="h-4 w-4 text-muted-foreground shrink-0" />
                    {card.substitute_name ? (
                      <div className="min-w-0">
                        <span className="line-through text-muted-foreground text-xs">{card.teacher_name}</span>
                        <span className="ml-1 font-medium text-foreground">{card.substitute_name}</span>
                      </div>
                    ) : (
                      <span className={`truncate ${card.is_absent ? "text-destructive font-medium" : "text-foreground"}`}>
                        {card.teacher_name} {card.is_absent && "(Absent)"}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <Clock className="h-4 w-4 text-muted-foreground shrink-0" />
                    <span className="text-muted-foreground">
                      Ends {card.period.end_time} · {countdown}
                    </span>
                  </div>
                </div>

                {/* Next */}
                {card.next_subject ? (
                  <div className="border-t pt-2 mt-2">
                    <p className="text-xs text-muted-foreground mb-1">Next:</p>
                    <div className="flex items-center justify-between text-xs gap-1">
                      <span className="font-medium text-blue-600 dark:text-blue-400 truncate">{card.next_subject}</span>
                      <span className="text-muted-foreground truncate">{card.next_teacher}</span>
                    </div>
                    {card.next_start && (
                      <p className="text-xs text-muted-foreground mt-1">Starts {card.next_start}</p>
                    )}
                  </div>
                ) : (
                  <div className="border-t pt-2 mt-2">
                    <p className="text-xs text-muted-foreground italic">No next class scheduled</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
