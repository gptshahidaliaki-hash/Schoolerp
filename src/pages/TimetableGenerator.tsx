import { useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ArrowLeft, Loader2, Wand2, CheckCircle2, AlertTriangle, XCircle, Trash2 } from "lucide-react";
import { useNavigate } from "react-router-dom";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const MAX_RETRIES = 10;

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

interface Assignment {
  class_id: string;
  section_id: string | null;
  subject_id: string;
  teacher_id: string;
  period_id: string;
  day_of_week: string;
}

interface UnplacedItem {
  class_name: string;
  subject_name: string;
  teacher_name: string;
  reason: string;
}

export default function TimetableGenerator() {
  const { isAdmin } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [generating, setGenerating] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<{ total: number; placed: number; unplaced: number } | null>(null);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [unplacedItems, setUnplacedItems] = useState<UnplacedItem[]>([]);
  const [capacityWarning, setCapacityWarning] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [confirmApply, setConfirmApply] = useState(false);
  const [saving, setSaving] = useState(false);

  const generate = useCallback(async () => {
    setGenerating(true);
    setProgress(0);
    setResult(null);
    setUnplacedItems([]);
    setCapacityWarning(null);
    setSuggestions([]);

    try {
      const [periodsRes, classesRes, sectionsRes, subjectsRes, assignmentsRes, profilesRes] = await Promise.all([
        supabase.from("timetable_periods").select("*").order("period_number"),
        supabase.from("classes").select("id, name").order("name"),
        supabase.from("sections").select("id, name, class_id"),
        supabase.from("subjects").select("id, name, class_id"),
        supabase.from("teacher_assignments").select("*"),
        supabase.from("profiles").select("user_id, full_name"),
      ]);

      const periods = periodsRes.data || [];
      const classes = classesRes.data || [];
      const sections = sectionsRes.data || [];
      const subjects = subjectsRes.data || [];
      const tAssignments = assignmentsRes.data || [];
      const profiles = profilesRes.data || [];

      if (periods.length === 0 || classes.length === 0 || tAssignments.length === 0) {
        const missing: string[] = [];
        if (periods.length === 0) missing.push("set up periods in Timetable → Period Setup");
        if (classes.length === 0) missing.push("create at least one class");
        if (tAssignments.length === 0) missing.push("assign teachers to subjects in Subjects");
        toast({
          title: "Cannot generate yet",
          description: `Please ${missing.join(" and ")} before generating a timetable.`,
          variant: "destructive",
        });
        setGenerating(false);
        return;
      }

      const profileMap = new Map(profiles.map(p => [p.user_id, p.full_name]));
      const subjectMap = new Map(subjects.map(s => [s.id, s.name]));
      const classMap = new Map(classes.map(c => [c.id, c.name]));

      const classSubjectCount = new Map<string, number>();
      for (const s of subjects) {
        classSubjectCount.set(s.class_id, (classSubjectCount.get(s.class_id) || 0) + 1);
      }

      interface Task {
        class_id: string; class_name: string; section_ids: (string | null)[];
        subject_id: string; subject_name: string; teacher_id: string; teacher_name: string;
        periods_per_week: number;
      }

      const tasks: Task[] = tAssignments.map(ta => {
        const totalSlots = periods.length * DAYS.length;
        const numSubjects = classSubjectCount.get(ta.class_id) || 1;
        const ppw = Math.max(1, Math.floor(totalSlots / numSubjects));
        const cs = sections.filter(s => s.class_id === ta.class_id);
        return {
          class_id: ta.class_id, class_name: classMap.get(ta.class_id) || "",
          section_ids: cs.length > 0 ? cs.map(s => s.id) : [null],
          subject_id: ta.subject_id, subject_name: subjectMap.get(ta.subject_id) || "",
          teacher_id: ta.teacher_id, teacher_name: profileMap.get(ta.teacher_id) || "",
          periods_per_week: ppw,
        };
      });

      tasks.sort((a, b) => b.periods_per_week - a.periods_per_week);

      // Capacity check before generation
      const totalRequired = tasks.reduce((sum, t) => sum + t.periods_per_week * t.section_ids.length, 0);
      const teacherIdSet = new Set(tasks.map(t => t.teacher_id));
      const totalCapacity = teacherIdSet.size * periods.length * DAYS.length;
      if (totalRequired > totalCapacity) {
        setCapacityWarning(`Required ${totalRequired} slots exceed teacher capacity ${totalCapacity}. Consider adding more teachers or periods.`);
      }

      let bestAssignments: Assignment[] = [];
      let bestPlaced = 0;
      let bestUnplaced: UnplacedItem[] = [];
      let totalNeeded = 0;
      // Track failures across retries to prioritize struggling tasks
      const taskFailures = new Map<string, number>();

      for (let retry = 0; retry < MAX_RETRIES; retry++) {
        const teacherSlots = new Map<string, Set<string>>();
        const classSlots = new Map<string, Set<string>>();
        const newAssignments: Assignment[] = [];
        const newUnplaced: UnplacedItem[] = [];
        let needed = 0;
        let placed = 0;

        const getKey = (day: string, pid: string) => `${day}-${pid}`;

        // Shuffle tasks then bias struggling tasks to the front
        const shuffledTasks = shuffle(tasks).sort((a, b) => {
          const fa = taskFailures.get(`${a.class_id}-${a.subject_id}`) || 0;
          const fb = taskFailures.get(`${b.class_id}-${b.subject_id}`) || 0;
          return fb - fa;
        });

        for (const task of shuffledTasks) {
          for (const sectionId of task.section_ids) {
            let remaining = task.periods_per_week;
            needed += remaining;

            const shuffledSlots = DAYS.flatMap(day =>
              periods.map(p => ({ day, period_id: p.id, period_number: p.period_number }))
            ).sort(() => Math.random() - 0.5);

            // Track days used to spread across week
            const daysUsed = new Map<string, number>();

            for (const slot of shuffledSlots) {
              if (remaining <= 0) break;

              const slotKey = getKey(slot.day, slot.period_id);
              const classKey = `${task.class_id}-${sectionId || "none"}`;

              // Check teacher conflict
              const teacherSet = teacherSlots.get(task.teacher_id) || new Set();
              if (teacherSet.has(slotKey)) continue;

              // Check class conflict
              const classSet = classSlots.get(classKey) || new Set();
              if (classSet.has(slotKey)) continue;

              // Spread across days - max 2 per day per subject
              const dayCount = daysUsed.get(slot.day) || 0;
              if (dayCount >= 2) continue;

              teacherSet.add(slotKey);
              teacherSlots.set(task.teacher_id, teacherSet);
              classSet.add(slotKey);
              classSlots.set(classKey, classSet);
              daysUsed.set(slot.day, dayCount + 1);

              newAssignments.push({
                class_id: task.class_id, section_id: sectionId,
                subject_id: task.subject_id, teacher_id: task.teacher_id,
                period_id: slot.period_id, day_of_week: slot.day,
              });

              remaining--;
              placed++;
            }

            if (remaining > 0) {
              const fk = `${task.class_id}-${task.subject_id}`;
              taskFailures.set(fk, (taskFailures.get(fk) || 0) + remaining);
              const reason =
                remaining === task.periods_per_week
                  ? `Teacher ${task.teacher_name} is fully booked — assign another teacher or add more periods.`
                  : `${remaining} of ${task.periods_per_week} slot(s) could not be placed — try adding more periods or splitting the load with another teacher.`;
              newUnplaced.push({
                class_name: task.class_name,
                subject_name: task.subject_name,
                teacher_name: task.teacher_name,
                reason,
              });
            }
          }
        }

        totalNeeded = needed;
        if (placed > bestPlaced) {
          bestPlaced = placed;
          bestAssignments = newAssignments;
          bestUnplaced = newUnplaced;
        }

        setProgress(Math.round(((retry + 1) / MAX_RETRIES) * 100));

        // If ≥90% placed, stop
        if (placed / Math.max(needed, 1) >= 0.9) break;
      }

      setAssignments(bestAssignments);
      setUnplacedItems(bestUnplaced);
      setResult({ total: totalNeeded, placed: bestPlaced, unplaced: totalNeeded - bestPlaced });
      setProgress(100);

      // Smart suggestions based on actual data
      const tips: string[] = [];
      const placementPctNow = bestPlaced / Math.max(totalNeeded, 1);
      if (totalRequired > totalCapacity) {
        const deficit = totalRequired - totalCapacity;
        const extraTeachers = Math.ceil(deficit / (periods.length * DAYS.length));
        tips.push(`Add at least ${extraTeachers} more teacher(s) — required slots exceed capacity by ${deficit}.`);
      }
      // Subjects with highest unplaced count
      const subjFail = new Map<string, number>();
      for (const u of bestUnplaced) {
        const m = u.reason.match(/(\d+)/);
        const n = m ? parseInt(m[1]) : 1;
        subjFail.set(u.subject_name, (subjFail.get(u.subject_name) || 0) + n);
      }
      const topSubjects = [...subjFail.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2);
      for (const [name, count] of topSubjects) {
        if (count >= 3) tips.push(`Add 1–2 more ${name} teacher(s) — ${count} ${name} slot(s) unplaced.`);
      }
      // Teacher overload (more than 80% of capacity used)
      const teacherUsage = new Map<string, number>();
      for (const a of bestAssignments) teacherUsage.set(a.teacher_id, (teacherUsage.get(a.teacher_id) || 0) + 1);
      const overloaded = [...teacherUsage.values()].filter(v => v >= periods.length * DAYS.length * 0.85).length;
      if (overloaded > 0) tips.push(`${overloaded} teacher(s) are over 85% loaded — distribute classes more evenly.`);
      if (placementPctNow < 0.85 && periods.length < 8) {
        tips.push(`Increase periods per day (currently ${periods.length}) to gain ${(8 - periods.length) * DAYS.length} extra slots per teacher.`);
      }
      if (placementPctNow >= 0.95 && tips.length === 0) tips.push("Demo data balanced successfully — no changes needed.");
      setSuggestions(tips);
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setGenerating(false);
    }
  }, [toast]);

  const handleApply = async () => {
    setSaving(true);
    try {
      await supabase.from("timetable").delete().neq("id", "00000000-0000-0000-0000-000000000000");
      for (let i = 0; i < assignments.length; i += 50) {
        const { error } = await supabase.from("timetable").insert(assignments.slice(i, i + 50));
        if (error) throw error;
      }
      toast({ title: "Timetable applied", description: `${assignments.length} slots saved.` });
      setConfirmApply(false);
      navigate("/timetable");
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleDiscard = () => {
    setResult(null);
    setAssignments([]);
    setUnplacedItems([]);
    toast({ title: "Discarded", description: "Generated timetable was discarded." });
  };

  const placementPct = result ? Math.round((result.placed / Math.max(result.total, 1)) * 100) : 0;

  if (!isAdmin) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background">
        <p className="text-muted-foreground">Admin access only.</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-4xl items-center gap-4 px-6 py-4">
          <Button variant="ghost" size="icon" onClick={() => navigate("/dashboard")}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <Wand2 className="h-5 w-5 text-primary" />
          <h1 className="text-lg font-semibold text-foreground">Smart Timetable Assistant</h1>
        </div>
      </header>

      <div className="mx-auto max-w-4xl px-6 py-8 space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Generate Timetable</CardTitle>
            <CardDescription>
              Uses constraint-based scheduling with multiple retry attempts to create an optimal weekly timetable.
              Preview results before applying.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button onClick={generate} disabled={generating} size="lg">
              {generating ? (
                <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Generating ({MAX_RETRIES} attempts)...</>
              ) : (
                <><Wand2 className="mr-2 h-4 w-4" /> Generate Timetable</>
              )}
            </Button>
            {generating && (
              <div>
                <Progress value={progress} className="h-2" />
                <p className="text-xs text-muted-foreground mt-1">{progress}% — trying best placement...</p>
              </div>
            )}
          </CardContent>
        </Card>

        {capacityWarning && (
          <Card className="border-yellow-500/50">
            <CardContent className="pt-6 flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-yellow-600 mt-0.5 shrink-0" />
              <div className="text-sm">
                <p className="font-medium text-foreground">Capacity Warning</p>
                <p className="text-muted-foreground">{capacityWarning}</p>
              </div>
            </CardContent>
          </Card>
        )}

        {suggestions.length > 0 && (
          <Card className="border-primary/40 bg-primary/5">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Wand2 className="h-4 w-4 text-primary" /> Smart Suggestions
              </CardTitle>
              <CardDescription>Actionable tips based on this generation result.</CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-sm">
                {suggestions.map((s, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="text-primary">💡</span>
                    <span className="text-foreground">{s}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}

        {result && (
          <>
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  {placementPct >= 90 ? (
                    <><CheckCircle2 className="h-5 w-5 text-green-500" /> Timetable Preview — {placementPct}% Placed</>
                  ) : (
                    <><AlertTriangle className="h-5 w-5 text-yellow-500" /> Timetable Preview — {placementPct}% Placed</>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-3 gap-4 text-center">
                  <div className="p-4 rounded-lg bg-muted">
                    <p className="text-2xl font-bold text-foreground">{result.total}</p>
                    <p className="text-xs text-muted-foreground">Total Slots</p>
                  </div>
                  <div className="p-4 rounded-lg bg-green-100 dark:bg-green-900/20">
                    <p className="text-2xl font-bold text-green-600">{result.placed}</p>
                    <p className="text-xs text-muted-foreground">Placed</p>
                  </div>
                  <div className="p-4 rounded-lg bg-destructive/10">
                    <p className="text-2xl font-bold text-destructive">{result.unplaced}</p>
                    <p className="text-xs text-muted-foreground">Unplaced</p>
                  </div>
                </div>

                <div className="flex gap-2">
                  <Button onClick={() => setConfirmApply(true)} className="bg-green-600 hover:bg-green-700">
                    <CheckCircle2 className="mr-2 h-4 w-4" /> Apply Timetable
                  </Button>
                  <Button variant="outline" onClick={generate}>
                    <Wand2 className="mr-2 h-4 w-4" /> Regenerate
                  </Button>
                  <Button variant="destructive" onClick={handleDiscard}>
                    <Trash2 className="mr-2 h-4 w-4" /> Discard
                  </Button>
                </div>
              </CardContent>
            </Card>

            {unplacedItems.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <XCircle className="h-4 w-4 text-destructive" /> Unplaced Slots ({unplacedItems.length})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {unplacedItems.map((item, i) => (
                      <div key={i} className="flex items-center justify-between text-sm p-2 rounded bg-muted">
                        <div>
                          <span className="font-medium">{item.class_name}</span>
                          <span className="text-muted-foreground"> · {item.subject_name} · {item.teacher_name}</span>
                        </div>
                        <Badge variant="outline" className="text-xs">{item.reason}</Badge>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </>
        )}
      </div>

      <AlertDialog open={confirmApply} onOpenChange={setConfirmApply}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Apply Generated Timetable?</AlertDialogTitle>
            <AlertDialogDescription>
              This will replace the current timetable with {assignments.length} new slots. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleApply} disabled={saving}>
              {saving ? "Applying…" : "Apply Timetable"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}
