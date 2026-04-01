import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ArrowLeft, Loader2, Database, Trash2, Upload, CheckCircle } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";

const DEMO_CLASSES = Array.from({ length: 10 }, (_, i) => ({
  name: `Class ${String(i + 1).padStart(2, "0")}`,
  sections: ["A", "B"],
}));

const DEMO_SUBJECTS = ["Math", "English", "Science", "Arabic", "Islamic Studies"];

const MALE_NAMES = ["Ahmed", "Mohammed", "Omar", "Ali", "Hassan", "Khalid", "Yousuf", "Ibrahim", "Faisal", "Saad", "Tariq", "Bilal", "Zaid"];
const FEMALE_NAMES = ["Fatima", "Aisha", "Maryam", "Sara", "Huda", "Noor", "Layla", "Zahra", "Amina", "Khadija", "Rania", "Dina", "Hana"];
const LAST_NAMES = ["Al-Rashid", "Khan", "Ahmed", "Ali", "Hassan", "Ibrahim", "Mohammed", "Al-Farsi", "Malik", "Saeed"];

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

function randomName(gender: string) {
  const first = gender === "male" ? MALE_NAMES[Math.floor(Math.random() * MALE_NAMES.length)] : FEMALE_NAMES[Math.floor(Math.random() * FEMALE_NAMES.length)];
  const last = LAST_NAMES[Math.floor(Math.random() * LAST_NAMES.length)];
  return `${first} ${last}`;
}

function randomDOB(classNum: number) {
  const year = 2020 - classNum;
  const month = Math.floor(Math.random() * 12) + 1;
  const day = Math.floor(Math.random() * 28) + 1;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function randomGrade(pct: number): string {
  if (pct >= 90) return "A+";
  if (pct >= 80) return "A";
  if (pct >= 70) return "B";
  if (pct >= 60) return "C";
  if (pct >= 50) return "D";
  return "F";
}

export default function DemoDataManager() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState("");
  const [confirmLoad, setConfirmLoad] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [results, setResults] = useState<string[]>([]);

  const loadDemo = async () => {
    setConfirmLoad(false);
    setLoading(true);
    setProgress(0);
    setResults([]);
    try {
      // 1. Create classes
      setStatus("Creating classes...");
      setProgress(5);
      const classInserts = DEMO_CLASSES.map((c) => ({ name: c.name, gender: "mixed" as string, is_demo: true }));
      const { data: createdClasses, error: clsErr } = await supabase.from("classes").insert(classInserts).select("id, name");
      if (clsErr) throw clsErr;
      setResults(r => [...r, `✅ ${createdClasses?.length} classes created`]);

      // 2. Create sections
      setStatus("Creating sections...");
      setProgress(10);
      const sectionInserts: any[] = [];
      createdClasses?.forEach((cls) => {
        const dc = DEMO_CLASSES.find((d) => d.name === cls.name);
        dc?.sections.forEach((s) => sectionInserts.push({ name: s, class_id: cls.id, gender: "mixed", is_demo: true }));
      });
      const { data: createdSections, error: secErr } = await supabase.from("sections").insert(sectionInserts).select("id, name, class_id");
      if (secErr) throw secErr;
      setResults(r => [...r, `✅ ${createdSections?.length} sections created`]);

      // 3. Create subjects
      setStatus("Creating subjects...");
      setProgress(15);
      const subjectInserts: any[] = [];
      createdClasses?.forEach((cls) => {
        DEMO_SUBJECTS.forEach((sub) => subjectInserts.push({ name: sub, class_id: cls.id, is_demo: true }));
      });
      const { data: createdSubjects, error: subErr } = await supabase.from("subjects").insert(subjectInserts).select("id, name, class_id");
      if (subErr) throw subErr;
      setResults(r => [...r, `✅ ${createdSubjects?.length} subjects created`]);

      // 4. Create students (25 per section)
      setStatus("Creating students...");
      setProgress(20);
      const studentInserts: any[] = [];
      createdSections?.forEach((sec) => {
        const classNum = parseInt(createdClasses?.find((c) => c.id === sec.class_id)?.name.replace("Class ", "") || "1");
        for (let i = 0; i < 25; i++) {
          const gender = Math.random() > 0.5 ? "male" : "female";
          studentInserts.push({
            full_name: randomName(gender),
            gender,
            class_id: sec.class_id,
            section_id: sec.id,
            date_of_birth: randomDOB(classNum),
            admission_date: "2025-09-01",
            status: "Active",
            is_demo: true,
          });
        }
      });
      for (let i = 0; i < studentInserts.length; i += 100) {
        const batch = studentInserts.slice(i, i + 100);
        const { error } = await supabase.from("students").insert(batch);
        if (error) throw error;
        setProgress(20 + Math.round((i / studentInserts.length) * 15));
      }
      setResults(r => [...r, `✅ ${studentInserts.length} students created`]);

      // 5. Create timetable periods
      setStatus("Creating timetable periods...");
      setProgress(38);
      const existingPeriods = await supabase.from("timetable_periods").select("id").limit(1);
      let periodIds: string[] = [];
      if (!existingPeriods.data?.length) {
        const periodInserts = [
          { period_number: 1, start_time: "08:00", end_time: "08:40" },
          { period_number: 2, start_time: "08:40", end_time: "09:20" },
          { period_number: 3, start_time: "09:20", end_time: "10:00" },
          { period_number: 4, start_time: "10:20", end_time: "11:00" },
          { period_number: 5, start_time: "11:00", end_time: "11:40" },
          { period_number: 6, start_time: "11:40", end_time: "12:20" },
        ];
        const { data: periods } = await supabase.from("timetable_periods").insert(periodInserts).select("id");
        periodIds = periods?.map(p => p.id) || [];
        setResults(r => [...r, `✅ 6 timetable periods created`]);
      } else {
        const { data: allPeriods } = await supabase.from("timetable_periods").select("id").order("period_number");
        periodIds = allPeriods?.map(p => p.id) || [];
        setResults(r => [...r, `ℹ️ Using existing periods`]);
      }

      // 6. Check for existing teachers
      setStatus("Checking for teachers...");
      setProgress(42);
      const { data: teacherRoles } = await supabase.from("user_roles").select("user_id").eq("role", "teacher");
      const teacherIds = teacherRoles?.map(t => t.user_id) || [];

      if (teacherIds.length > 0 && createdSubjects && periodIds.length > 0) {
        // 7. Create teacher assignments
        setStatus("Creating teacher assignments...");
        setProgress(45);
        const assignInserts: any[] = [];
        createdSubjects.forEach((sub, idx) => {
          const teacherId = teacherIds[idx % teacherIds.length];
          assignInserts.push({ teacher_id: teacherId, class_id: sub.class_id, subject_id: sub.id, is_demo: true });
        });
        for (let i = 0; i < assignInserts.length; i += 50) {
          await supabase.from("teacher_assignments").insert(assignInserts.slice(i, i + 50));
        }
        setResults(r => [...r, `✅ ${assignInserts.length} teacher assignments created`]);

        // 8. Create timetable entries
        setStatus("Creating timetable...");
        setProgress(50);
        const ttInserts: any[] = [];
        createdSections?.forEach(sec => {
          const classSubjects = createdSubjects.filter(s => s.class_id === sec.class_id);
          DAYS.forEach(day => {
            periodIds.forEach((pid, pIdx) => {
              const sub = classSubjects[pIdx % classSubjects.length];
              const assignment = assignInserts.find(a => a.subject_id === sub.id && a.class_id === sec.class_id);
              if (assignment) {
                ttInserts.push({
                  class_id: sec.class_id,
                  section_id: sec.id,
                  subject_id: sub.id,
                  teacher_id: assignment.teacher_id,
                  period_id: pid,
                  day_of_week: day,
                });
              }
            });
          });
        });
        for (let i = 0; i < ttInserts.length; i += 100) {
          await supabase.from("timetable").insert(ttInserts.slice(i, i + 100));
        }
        setResults(r => [...r, `✅ ${ttInserts.length} timetable entries created`]);
      } else {
        setResults(r => [...r, `⚠️ No teachers found — skipped assignments & timetable. Create teachers in User Management first.`]);
      }

      // 9. Fetch created students for further data
      setStatus("Fetching students for attendance & exams...");
      setProgress(58);
      const { data: demoStudents } = await supabase.from("students").select("id, class_id, section_id").eq("is_demo", true).limit(1000);

      // 10. Student attendance (last 7 days)
      setStatus("Creating student attendance...");
      setProgress(62);
      const today = new Date();
      const attInserts: any[] = [];
      const statuses = ["present", "present", "present", "present", "absent", "late"];
      for (let d = 1; d <= 7; d++) {
        const date = new Date(today);
        date.setDate(date.getDate() - d);
        if (date.getDay() === 0 || date.getDay() === 6) continue;
        const dateStr = date.toISOString().split("T")[0];
        demoStudents?.forEach(stu => {
          attInserts.push({
            student_id: stu.id,
            class_id: stu.class_id,
            section_id: stu.section_id,
            date: dateStr,
            status: statuses[Math.floor(Math.random() * statuses.length)],
            marked_by: teacherIds[0] || "00000000-0000-0000-0000-000000000000",
          });
        });
      }
      for (let i = 0; i < attInserts.length; i += 200) {
        await supabase.from("attendance_students").insert(attInserts.slice(i, i + 200));
      }
      setResults(r => [...r, `✅ ${attInserts.length} attendance records created`]);

      // 11. Staff attendance
      if (teacherIds.length > 0) {
        setStatus("Creating staff attendance...");
        setProgress(68);
        const staffAttInserts: any[] = [];
        for (let d = 1; d <= 7; d++) {
          const date = new Date(today);
          date.setDate(date.getDate() - d);
          if (date.getDay() === 0 || date.getDay() === 6) continue;
          const dateStr = date.toISOString().split("T")[0];
          teacherIds.forEach(tid => {
            staffAttInserts.push({
              user_id: tid,
              date: dateStr,
              status: Math.random() > 0.15 ? "present" : "leave",
              marked_by: teacherIds[0],
            });
          });
        }
        for (let i = 0; i < staffAttInserts.length; i += 100) {
          await supabase.from("attendance_staff").insert(staffAttInserts.slice(i, i + 100));
        }
        setResults(r => [...r, `✅ ${staffAttInserts.length} staff attendance records created`]);
      }

      // 12. Exams
      setStatus("Creating exams...");
      setProgress(72);
      const examInserts: any[] = [];
      createdClasses?.forEach(cls => {
        examInserts.push({ exam_name: "Term 1", class_id: cls.id, academic_year: "2025-2026", start_date: "2025-11-01", end_date: "2025-11-10" });
        examInserts.push({ exam_name: "Mid Term", class_id: cls.id, academic_year: "2025-2026", start_date: "2026-01-15", end_date: "2026-01-25" });
      });
      const { data: createdExams } = await supabase.from("exams").insert(examInserts).select("id, class_id, exam_name");
      setResults(r => [...r, `✅ ${createdExams?.length} exams created`]);

      // 13. Marks
      setStatus("Creating marks & results...");
      setProgress(76);
      const marksInserts: any[] = [];
      createdExams?.forEach(exam => {
        const classSubjects = createdSubjects?.filter(s => s.class_id === exam.class_id) || [];
        const classStudents = demoStudents?.filter(s => s.class_id === exam.class_id) || [];
        classStudents.forEach(stu => {
          classSubjects.forEach(sub => {
            const marks = Math.floor(Math.random() * 60) + 40;
            const pct = marks;
            marksInserts.push({
              exam_id: exam.id,
              student_id: stu.id,
              subject_id: sub.id,
              marks_obtained: marks,
              max_marks: 100,
              percentage: pct,
              grade: randomGrade(pct),
            });
          });
        });
      });
      for (let i = 0; i < marksInserts.length; i += 200) {
        await supabase.from("marks").insert(marksInserts.slice(i, i + 200));
      }
      setResults(r => [...r, `✅ ${marksInserts.length} marks records created`]);

      // 14. Fee types
      setStatus("Creating fee types...");
      setProgress(84);
      const feeInserts: any[] = [];
      createdClasses?.forEach(cls => {
        feeInserts.push({ fee_name: "Tuition Fee", class_id: cls.id, amount: 5000, frequency: "monthly" });
        feeInserts.push({ fee_name: "Transport Fee", class_id: cls.id, amount: 800, frequency: "monthly" });
      });
      const { data: createdFees } = await supabase.from("fee_types").insert(feeInserts).select("id, class_id, fee_name, amount");
      setResults(r => [...r, `✅ ${createdFees?.length} fee types created`]);

      // 15. Student fees & payments
      setStatus("Creating student fees & payments...");
      setProgress(88);
      const sfInserts: any[] = [];
      const payInserts: any[] = [];
      demoStudents?.forEach(stu => {
        const stuFees = createdFees?.filter(f => f.class_id === stu.class_id) || [];
        stuFees.forEach(ft => {
          const total = Number(ft.amount);
          const paid = Math.floor(Math.random() * total * 0.8);
          sfInserts.push({
            student_id: stu.id,
            fee_type_id: ft.id,
            total_amount: total,
            paid_amount: paid,
            remaining_amount: total - paid,
          });
          if (paid > 0) {
            payInserts.push({
              student_id: stu.id,
              fee_type_id: ft.id,
              amount_paid: paid,
              payment_method: ["cash", "bank", "online"][Math.floor(Math.random() * 3)],
              payment_date: "2025-10-15",
            });
          }
        });
      });
      for (let i = 0; i < sfInserts.length; i += 200) {
        await supabase.from("student_fees").insert(sfInserts.slice(i, i + 200));
      }
      for (let i = 0; i < payInserts.length; i += 200) {
        await supabase.from("payments").insert(payInserts.slice(i, i + 200));
      }
      setResults(r => [...r, `✅ ${sfInserts.length} student fees & ${payInserts.length} payments created`]);

      setProgress(100);
      setStatus("Done! Full demo school created.");
      toast({ title: "Demo data loaded", description: "Complete school data generated successfully." });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const resetDemo = async () => {
    setConfirmReset(false);
    setLoading(true);
    setProgress(0);
    setResults([]);
    try {
      const steps = [
        { label: "payments", table: "payments" as const, filter: async () => {
          const { data: demoStudents } = await supabase.from("students").select("id").eq("is_demo", true);
          const ids = demoStudents?.map(s => s.id) || [];
          if (ids.length > 0) {
            for (let i = 0; i < ids.length; i += 50) {
              await supabase.from("payments").delete().in("student_id", ids.slice(i, i + 50));
            }
          }
        }},
        { label: "student fees", table: "student_fees" as const, filter: async () => {
          const { data: demoStudents } = await supabase.from("students").select("id").eq("is_demo", true);
          const ids = demoStudents?.map(s => s.id) || [];
          if (ids.length > 0) {
            for (let i = 0; i < ids.length; i += 50) {
              await supabase.from("student_fees").delete().in("student_id", ids.slice(i, i + 50));
            }
          }
        }},
        { label: "marks", table: "marks" as const, filter: async () => {
          const { data: demoStudents } = await supabase.from("students").select("id").eq("is_demo", true);
          const ids = demoStudents?.map(s => s.id) || [];
          if (ids.length > 0) {
            for (let i = 0; i < ids.length; i += 50) {
              await supabase.from("marks").delete().in("student_id", ids.slice(i, i + 50));
            }
          }
        }},
        { label: "exams (demo classes)", table: "exams" as const, filter: async () => {
          const { data: demoClasses } = await supabase.from("classes").select("id").eq("is_demo", true);
          const ids = demoClasses?.map(c => c.id) || [];
          if (ids.length > 0) {
            for (let i = 0; i < ids.length; i += 50) {
              await supabase.from("exams").delete().in("class_id", ids.slice(i, i + 50));
            }
          }
        }},
        { label: "fee types (demo classes)", table: "fee_types" as const, filter: async () => {
          const { data: demoClasses } = await supabase.from("classes").select("id").eq("is_demo", true);
          const ids = demoClasses?.map(c => c.id) || [];
          if (ids.length > 0) {
            for (let i = 0; i < ids.length; i += 50) {
              await supabase.from("fee_types").delete().in("class_id", ids.slice(i, i + 50));
            }
          }
        }},
        { label: "attendance (demo students)", table: "attendance_students" as const, filter: async () => {
          const { data: demoStudents } = await supabase.from("students").select("id").eq("is_demo", true);
          const ids = demoStudents?.map(s => s.id) || [];
          if (ids.length > 0) {
            for (let i = 0; i < ids.length; i += 50) {
              await supabase.from("attendance_students").delete().in("student_id", ids.slice(i, i + 50));
            }
          }
        }},
        { label: "timetable (demo classes)", table: "timetable" as const, filter: async () => {
          const { data: demoClasses } = await supabase.from("classes").select("id").eq("is_demo", true);
          const ids = demoClasses?.map(c => c.id) || [];
          if (ids.length > 0) {
            for (let i = 0; i < ids.length; i += 50) {
              await supabase.from("timetable").delete().in("class_id", ids.slice(i, i + 50));
            }
          }
        }},
      ];

      for (let i = 0; i < steps.length; i++) {
        setStatus(`Removing ${steps[i].label}...`);
        setProgress(Math.round((i / (steps.length + 4)) * 100));
        await steps[i].filter();
        setResults(r => [...r, `✅ Removed ${steps[i].label}`]);
      }

      setStatus("Removing demo teacher assignments...");
      setProgress(75);
      await supabase.from("teacher_assignments").delete().eq("is_demo", true);
      setResults(r => [...r, "✅ Removed demo teacher assignments"]);

      setStatus("Removing demo students...");
      setProgress(80);
      await supabase.from("students").delete().eq("is_demo", true);
      setResults(r => [...r, "✅ Removed demo students"]);

      setStatus("Removing demo subjects...");
      setProgress(85);
      await supabase.from("subjects").delete().eq("is_demo", true);
      setResults(r => [...r, "✅ Removed demo subjects"]);

      setStatus("Removing demo sections...");
      setProgress(90);
      await supabase.from("sections").delete().eq("is_demo", true);
      setResults(r => [...r, "✅ Removed demo sections"]);

      setStatus("Removing demo classes...");
      setProgress(95);
      await supabase.from("classes").delete().eq("is_demo", true);
      setResults(r => [...r, "✅ Removed demo classes"]);

      setProgress(100);
      setStatus("Done! All demo data removed.");
      toast({ title: "Demo data removed", description: "Only demo records were deleted. Your real data is safe." });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-3xl items-center gap-4 px-6 py-4">
          <Button variant="ghost" size="icon" onClick={() => navigate("/dashboard")}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <Database className="h-5 w-5 text-primary" />
          <div>
            <h1 className="text-lg font-semibold text-foreground">Demo Data Manager</h1>
            <p className="text-sm text-muted-foreground">Load or reset complete school demo data</p>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-3xl px-6 py-8 space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2"><Upload className="h-4 w-4" /> Load Demo Data</CardTitle>
            <CardDescription>
              Creates a complete demo school: 10 classes (A & B), 25 students each, 5 subjects, timetable, 
              attendance (7 days), exams with marks, fees & payments. If teachers exist, also creates assignments & timetable.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => setConfirmLoad(true)} disabled={loading}>
              {loading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Upload className="h-4 w-4 mr-2" />}
              Load Demo Data
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2 text-destructive"><Trash2 className="h-4 w-4" /> Reset Demo Data</CardTitle>
            <CardDescription>Removes ALL demo data including attendance, exams, marks, fees, payments, timetable. Your real data is safe.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="destructive" onClick={() => setConfirmReset(true)} disabled={loading}>
              {loading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Trash2 className="h-4 w-4 mr-2" />}
              Reset Demo Data
            </Button>
          </CardContent>
        </Card>

        {(loading || results.length > 0) && (
          <Card>
            <CardContent className="p-4 space-y-3">
              {loading && (
                <>
                  <p className="text-sm text-muted-foreground font-medium">{status}</p>
                  <Progress value={progress} className="h-2" />
                  <p className="text-xs text-muted-foreground">{progress}%</p>
                </>
              )}
              {results.length > 0 && (
                <div className="space-y-1 pt-2">
                  {results.map((r, i) => (
                    <p key={i} className="text-sm text-muted-foreground flex items-start gap-1">
                      {r}
                    </p>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      <AlertDialog open={confirmLoad} onOpenChange={setConfirmLoad}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Load Demo Data?</AlertDialogTitle>
            <AlertDialogDescription>
              This will create a full demo school with classes, sections, subjects, students, attendance, exams, marks, fees, and payments. 
              Tip: Create teachers first in User Management for full timetable & assignment generation.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={loadDemo}>Load Demo Data</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={confirmReset} onOpenChange={setConfirmReset}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reset Demo Data?</AlertDialogTitle>
            <AlertDialogDescription>This will delete ALL demo data including attendance, marks, fees, payments, and timetable entries linked to demo records. Your real data will NOT be affected.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={resetDemo} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Reset Demo Data</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}
