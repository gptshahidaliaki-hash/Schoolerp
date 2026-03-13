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
import { ArrowLeft, Loader2, Wand2, CheckCircle2, AlertTriangle } from "lucide-react";
import { useNavigate } from "react-router-dom";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

interface TeachingTask {
  class_id: string;
  class_name: string;
  section_ids: string[];
  subject_id: string;
  subject_name: string;
  teacher_id: string;
  teacher_name: string;
  periods_per_week: number;
}

interface TimeSlot {
  day: string;
  period_id: string;
  period_number: number;
}

interface Assignment {
  class_id: string;
  section_id: string | null;
  subject_id: string;
  teacher_id: string;
  period_id: string;
  day_of_week: string;
}

export default function TimetableGenerator() {
  const { role } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [generating, setGenerating] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<{ total: number; placed: number; unplaced: number } | null>(null);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [confirmSave, setConfirmSave] = useState(false);
  const [saving, setSaving] = useState(false);

  const generate = useCallback(async () => {
    setGenerating(true);
    setProgress(0);
    setResult(null);

    try {
      // Load all needed data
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
        toast({ title: "Missing data", description: "Ensure periods, classes, and teacher assignments exist.", variant: "destructive" });
        setGenerating(false);
        return;
      }

      const profileMap = new Map(profiles.map(p => [p.user_id, p.full_name]));
      const subjectMap = new Map(subjects.map(s => [s.id, s.name]));
      const classMap = new Map(classes.map(c => [c.id, c.name]));

      // Build teaching tasks: each teacher_assignment = 1 task
      // Periods per week = total available slots / number of subjects for that class
      const classSubjectCount = new Map<string, number>();
      for (const s of subjects) {
        classSubjectCount.set(s.class_id, (classSubjectCount.get(s.class_id) || 0) + 1);
      }

      const tasks: TeachingTask[] = tAssignments.map(ta => {
        const totalSlots = periods.length * DAYS.length;
        const numSubjects = classSubjectCount.get(ta.class_id) || 1;
        const periodsPerWeek = Math.max(1, Math.floor(totalSlots / numSubjects));
        const classSections = sections.filter(s => s.class_id === ta.class_id);

        return {
          class_id: ta.class_id,
          class_name: classMap.get(ta.class_id) || "",
          section_ids: classSections.length > 0 ? classSections.map(s => s.id) : [null as any],
          subject_id: ta.subject_id,
          subject_name: subjectMap.get(ta.subject_id) || "",
          teacher_id: ta.teacher_id,
          teacher_name: profileMap.get(ta.teacher_id) || "",
          periods_per_week: periodsPerWeek,
        };
      });

      // Sort tasks by periods_per_week descending (hardest to place first)
      tasks.sort((a, b) => b.periods_per_week - a.periods_per_week);

      // Create time slots
      const timeSlots: TimeSlot[] = [];
      for (const day of DAYS) {
        for (const p of periods) {
          timeSlots.push({ day, period_id: p.id, period_number: p.period_number });
        }
      }

      // Constraint tracking
      const teacherSlots = new Map<string, Set<string>>(); // teacher_id -> Set of "day-period_id"
      const classSlots = new Map<string, Set<string>>(); // "class_id-section_id" -> Set of "day-period_id"

      const getSlotKey = (day: string, periodId: string) => `${day}-${periodId}`;

      const newAssignments: Assignment[] = [];
      let totalNeeded = 0;
      let placed = 0;

      for (const task of tasks) {
        for (const sectionId of task.section_ids) {
          let remaining = task.periods_per_week;
          totalNeeded += remaining;

          // Shuffle time slots for randomness
          const shuffled = [...timeSlots].sort(() => Math.random() - 0.5);

          for (const slot of shuffled) {
            if (remaining <= 0) break;

            const slotKey = getSlotKey(slot.day, slot.period_id);
            const classKey = `${task.class_id}-${sectionId || "none"}`;

            // Check teacher conflict
            const teacherSet = teacherSlots.get(task.teacher_id) || new Set();
            if (teacherSet.has(slotKey)) continue;

            // Check class conflict
            const classSet = classSlots.get(classKey) || new Set();
            if (classSet.has(slotKey)) continue;

            // Place assignment
            teacherSet.add(slotKey);
            teacherSlots.set(task.teacher_id, teacherSet);
            classSet.add(slotKey);
            classSlots.set(classKey, classSet);

            newAssignments.push({
              class_id: task.class_id,
              section_id: sectionId || null,
              subject_id: task.subject_id,
              teacher_id: task.teacher_id,
              period_id: slot.period_id,
              day_of_week: slot.day,
            });

            remaining--;
            placed++;
          }

          setProgress(Math.round((placed / Math.max(totalNeeded, 1)) * 100));
        }
      }

      setAssignments(newAssignments);
      setResult({ total: totalNeeded, placed, unplaced: totalNeeded - placed });
      setProgress(100);
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setGenerating(false);
    }
  }, [toast]);

  const handleSave = async () => {
    setSaving(true);
    try {
      // Clear existing timetable
      await supabase.from("timetable").delete().neq("id", "00000000-0000-0000-0000-000000000000");

      // Insert in batches
      const batchSize = 50;
      for (let i = 0; i < assignments.length; i += batchSize) {
        const batch = assignments.slice(i, i + batchSize);
        const { error } = await supabase.from("timetable").insert(batch);
        if (error) throw error;
      }

      toast({ title: "Timetable saved", description: `${assignments.length} slots created.` });
      setConfirmSave(false);
      navigate("/timetable");
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  if (role !== "admin") {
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
          <h1 className="text-lg font-semibold text-foreground">Automatic Timetable Generator</h1>
        </div>
      </header>

      <div className="mx-auto max-w-4xl px-6 py-8 space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Generate Timetable</CardTitle>
            <CardDescription>
              Uses constraint-based scheduling to automatically create a weekly timetable from your classes, subjects, teachers, and periods.
              Existing timetable will be replaced.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button onClick={generate} disabled={generating} size="lg">
              {generating ? (
                <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Generating...</>
              ) : (
                <><Wand2 className="mr-2 h-4 w-4" /> Generate Timetable</>
              )}
            </Button>

            {generating && (
              <div>
                <Progress value={progress} className="h-2" />
                <p className="text-xs text-muted-foreground mt-1">{progress}% complete</p>
              </div>
            )}
          </CardContent>
        </Card>

        {result && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                {result.unplaced === 0 ? (
                  <><CheckCircle2 className="h-4 w-4 text-primary" /> Generation Complete</>
                ) : (
                  <><AlertTriangle className="h-4 w-4 text-destructive" /> Generation Complete (with conflicts)</>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-3 gap-4 text-center">
                <div className="p-4 rounded-lg bg-muted">
                  <p className="text-2xl font-bold text-foreground">{result.total}</p>
                  <p className="text-xs text-muted-foreground">Total Needed</p>
                </div>
                <div className="p-4 rounded-lg bg-primary/10">
                  <p className="text-2xl font-bold text-primary">{result.placed}</p>
                  <p className="text-xs text-muted-foreground">Placed</p>
                </div>
                <div className="p-4 rounded-lg bg-destructive/10">
                  <p className="text-2xl font-bold text-destructive">{result.unplaced}</p>
                  <p className="text-xs text-muted-foreground">Unplaced</p>
                </div>
              </div>

              <div className="flex gap-2">
                <Button onClick={() => setConfirmSave(true)}>
                  Save to Timetable
                </Button>
                <Button variant="outline" onClick={generate}>
                  Regenerate
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      <AlertDialog open={confirmSave} onOpenChange={setConfirmSave}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Replace Existing Timetable?</AlertDialogTitle>
            <AlertDialogDescription>
              This will delete the current timetable and save the generated one ({assignments.length} slots). This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleSave} disabled={saving}>
              {saving ? "Saving…" : "Replace & Save"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}
