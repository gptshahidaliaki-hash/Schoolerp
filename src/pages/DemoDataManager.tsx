import { useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ArrowLeft, Loader2, Database, Trash2, Upload } from "lucide-react";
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
const TEACHER_FIRST = [
  "Ahmed", "Mohammed", "Sara", "Fatima", "Omar", "Khalid", "Noor", "Layla",
  "Tariq", "Huda", "Bilal", "Amina", "Yousuf", "Maryam", "Hassan", "Aisha",
  "Ibrahim", "Zahra", "Faisal", "Rania", "Saad", "Dina", "Zaid", "Hana",
  "Mustafa", "Salma", "Nadia", "Karim", "Reem", "Jamal",
];
const TEACHER_LAST_POOL = ["Al-Rashid", "Khan", "Ibrahim", "Hassan", "Ali", "Malik", "Saeed", "Ahmed", "Al-Farsi", "Mohammed"];
function buildTeacherNames(count: number): string[] {
  const names: string[] = [];
  const seen = new Set<string>();
  let i = 0;
  while (names.length < count && i < 1000) {
    const f = TEACHER_FIRST[i % TEACHER_FIRST.length];
    const l = TEACHER_LAST_POOL[Math.floor(i / TEACHER_FIRST.length) % TEACHER_LAST_POOL.length];
    const n = `${f} ${l}`;
    if (!seen.has(n)) { seen.add(n); names.push(n); }
    i++;
  }
  return names;
}
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const PERIODS_PER_DAY = 6;
// Target weekly periods per subject per class (max 3-4 to avoid overload)
const SUBJECT_WEEKLY_PERIODS: Record<string, number> = {
  Math: 4, English: 4, Science: 3, Arabic: 3, "Islamic Studies": 3,
};

/**
 * Compute required slots & capacity, then derive teacher count needed
 * so that capacity >= 1.2 × required (20% headroom for conflicts).
 */
function computeTeacherPlan(numClasses: number, numSections: number) {
  const weeklySlotsPerSection = DEMO_SUBJECTS.reduce(
    (s, sub) => s + (SUBJECT_WEEKLY_PERIODS[sub] || 3), 0
  );
  const totalRequired = weeklySlotsPerSection * numSections;
  const capacityPerTeacher = PERIODS_PER_DAY * DAYS.length; // 30
  // headroom factor 1.25 to give algorithm flexibility
  const minTeachers = Math.ceil((totalRequired * 1.25) / capacityPerTeacher);
  // Also ensure per-subject minimums based on classes
  // Rule: every 4 classes => 2 teachers per subject
  const perSubjectMin = Math.max(2, Math.ceil(numClasses / 4) * 2);
  const subjectFloor = perSubjectMin * DEMO_SUBJECTS.length;
  const total = Math.max(minTeachers, subjectFloor, 12);
  return { total, perSubject: Math.max(perSubjectMin, Math.ceil(total / DEMO_SUBJECTS.length)), totalRequired, capacityPerTeacher };
}

function randomName(gender: string) {
  const first = gender === "male" ? MALE_NAMES[Math.floor(Math.random() * MALE_NAMES.length)] : FEMALE_NAMES[Math.floor(Math.random() * FEMALE_NAMES.length)];
  return `${first} ${LAST_NAMES[Math.floor(Math.random() * LAST_NAMES.length)]}`;
}

function randomDOB(classNum: number) {
  const year = 2020 - classNum;
  return `${year}-${String(Math.floor(Math.random() * 12) + 1).padStart(2, "0")}-${String(Math.floor(Math.random() * 28) + 1).padStart(2, "0")}`;
}

function randomGrade(pct: number): string {
  if (pct >= 90) return "A+"; if (pct >= 80) return "A"; if (pct >= 70) return "B";
  if (pct >= 60) return "C"; if (pct >= 50) return "D"; return "F";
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

  const callAdminApi = useCallback(async (body: Record<string, unknown>) => {
    const { data: { session } } = await supabase.auth.getSession();
    const res = await supabase.functions.invoke("admin-users", {
      body,
      headers: { Authorization: `Bearer ${session?.access_token}` },
    });
    if (res.error) throw new Error(res.error.message);
    if (res.data?.error) throw new Error(res.data.error);
    return res.data;
  }, []);

  const loadDemo = async () => {
    setConfirmLoad(false);
    setLoading(true);
    setProgress(0);
    setResults([]);
    try {
      // 0. Compute capacity-aware teacher plan
      const numClasses = DEMO_CLASSES.length;
      const numSections = DEMO_CLASSES.reduce((s, c) => s + c.sections.length, 0);
      const plan = computeTeacherPlan(numClasses, numSections);
      const TEACHER_NAMES = buildTeacherNames(plan.total);
      setResults(r => [...r, `📊 Capacity plan: ${plan.totalRequired} required slots → scaling to ${plan.total} teachers (${plan.perSubject}/subject)`]);

      // 1. Create demo teachers via edge function
      setStatus(`Creating ${TEACHER_NAMES.length} demo teachers...`);
      setProgress(3);
      const teacherIds: string[] = [];
      for (const name of TEACHER_NAMES) {
        try {
          const email = `demo.${name.toLowerCase().replace(/\s+/g, '.')}@demo.school`;
          const data = await callAdminApi({
            action: "create", email, password: "Demo@12345",
            full_name: name, role: "teacher", employment_status: "Active",
          });
          if (data?.user?.id) teacherIds.push(data.user.id);
        } catch {
          // Teacher might already exist, skip
        }
        setProgress(3 + Math.round((teacherIds.length / TEACHER_NAMES.length) * 7));
      }
      if (teacherIds.length > 0) {
        for (let i = 0; i < teacherIds.length; i += 20) {
          await supabase.from("profiles").update({ is_demo: true }).in("user_id", teacherIds.slice(i, i + 20));
        }
      }
      const { data: existingTeachers } = await supabase.from("user_roles").select("user_id").eq("role", "teacher");
      const allTeacherIds = [...new Set([...teacherIds, ...(existingTeachers?.map(t => t.user_id) || [])])];
      setResults(r => [...r, `✅ ${teacherIds.length} demo teachers created (${allTeacherIds.length} total)`]);

      // 2. Classes
      setStatus("Creating classes...");
      setProgress(12);
      const classInserts = DEMO_CLASSES.map(c => ({ name: c.name, gender: "mixed", is_demo: true }));
      const { data: createdClasses, error: clsErr } = await supabase.from("classes").insert(classInserts).select("id, name");
      if (clsErr) throw clsErr;
      setResults(r => [...r, `✅ ${createdClasses?.length} classes created`]);

      // 3. Sections
      setStatus("Creating sections...");
      setProgress(15);
      const sectionInserts: any[] = [];
      createdClasses?.forEach(cls => {
        const dc = DEMO_CLASSES.find(d => d.name === cls.name);
        dc?.sections.forEach(s => sectionInserts.push({ name: s, class_id: cls.id, gender: "mixed", is_demo: true }));
      });
      const { data: createdSections, error: secErr } = await supabase.from("sections").insert(sectionInserts).select("id, name, class_id");
      if (secErr) throw secErr;
      setResults(r => [...r, `✅ ${createdSections?.length} sections created`]);

      // 4. Subjects
      setStatus("Creating subjects...");
      setProgress(18);
      const subjectInserts: any[] = [];
      createdClasses?.forEach(cls => {
        DEMO_SUBJECTS.forEach(sub => subjectInserts.push({ name: sub, class_id: cls.id, is_demo: true }));
      });
      const { data: createdSubjects, error: subErr } = await supabase.from("subjects").insert(subjectInserts).select("id, name, class_id");
      if (subErr) throw subErr;
      setResults(r => [...r, `✅ ${createdSubjects?.length} subjects created`]);

      // 5. Create demo parents with CNIC and assign students
      setStatus("Creating parents & students...");
      setProgress(22);
      const PARENT_CNIC_PREFIX = "35201-";
      const parentProfiles: { userId: string; cnic: string }[] = [];
      const numParents = 80; // ~80 parents for 500 students (1-3 kids each)
      for (let p = 0; p < numParents; p++) {
        try {
          const pGender = Math.random() > 0.5 ? "male" : "female";
          const pName = randomName(pGender);
          const cnic = `${PARENT_CNIC_PREFIX}${String(1000000 + p).padStart(7, "0")}-${Math.floor(Math.random() * 10)}`;
          const email = `demo.parent.${p}@demo.school`;
          const data = await callAdminApi({
            action: "create", email, password: "Demo@12345",
            full_name: pName, role: "parent",
          });
          if (data?.user?.id) {
            parentProfiles.push({ userId: data.user.id, cnic });
            // Update profile with national_id and is_demo
            await supabase.from("profiles").update({ national_id: cnic, is_demo: true }).eq("user_id", data.user.id);
          }
        } catch { /* parent might exist */ }
        if (p % 10 === 0) setProgress(22 + Math.round((p / numParents) * 5));
      }
      setResults(r => [...r, `✅ ${parentProfiles.length} demo parents created with CNIC`]);

      // 5b. Students (25 per section, linked to parents with siblings)
      // Realistic patterns: ~5% Inactive/Graduated, designate problem & star sections
      setStatus("Creating students...");
      setProgress(28);
      const studentInserts: any[] = [];
      let parentIdx = 0;
      // Pick "problem" and "star" section ids for behavior patterns later
      const problemSectionId = createdSections?.[0]?.id; // e.g. Class 01-A: low attendance
      const starSectionId = createdSections?.[createdSections.length - 1]?.id; // last section: near perfect
      createdSections?.forEach(sec => {
        const classNum = parseInt(createdClasses?.find(c => c.id === sec.class_id)?.name.replace("Class ", "") || "1");
        for (let i = 0; i < 25; i++) {
          const gender = Math.random() > 0.5 ? "male" : "female";
          // Assign parent - some parents get multiple children (siblings)
          const parent = parentProfiles.length > 0 ? parentProfiles[parentIdx % parentProfiles.length] : null;
          if (i % 3 === 0) parentIdx++; // Every 3 students, move to next parent (creates 1-3 siblings)
          // ~3% Graduated (older classes), ~2% Inactive
          const roll = Math.random();
          let status = "Active";
          if (classNum >= 9 && roll < 0.03) status = "Graduated";
          else if (roll < 0.02) status = "Inactive";
          studentInserts.push({
            full_name: randomName(gender), gender, class_id: sec.class_id, section_id: sec.id,
            date_of_birth: randomDOB(classNum), admission_date: "2025-09-01", status, is_demo: true,
            parent_id: parent?.userId || null,
          });
        }
      });
      for (let i = 0; i < studentInserts.length; i += 100) {
        await supabase.from("students").insert(studentInserts.slice(i, i + 100));
        setProgress(28 + Math.round((i / studentInserts.length) * 7));
      }
      setResults(r => [...r, `✅ ${studentInserts.length} students created (incl. some inactive/graduated)`]);
      // 6. Periods
      setStatus("Creating periods...");
      setProgress(35);
      let periodIds: string[] = [];
      const existingPeriods = await supabase.from("timetable_periods").select("id").limit(1);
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
        setResults(r => [...r, `✅ 6 periods created`]);
      } else {
        const { data: allPeriods } = await supabase.from("timetable_periods").select("id").order("period_number");
        periodIds = allPeriods?.map(p => p.id) || [];
        setResults(r => [...r, `ℹ️ Using existing periods`]);
      }

      // 7. Teacher assignments — distribute 2-3 teachers per subject across classes (rotation)
      setStatus("Creating teacher assignments...");
      setProgress(40);
      const assignInserts: any[] = [];
      if (allTeacherIds.length > 0 && createdSubjects) {
        // Group subjects by name; assign a small pool of teachers per subject, rotated by class
        const subjectsByName = new Map<string, typeof createdSubjects>();
        createdSubjects.forEach(s => {
          const arr = subjectsByName.get(s.name) || [];
          arr.push(s);
          subjectsByName.set(s.name, arr);
        });
        const teachersPerSubject = Math.max(plan.perSubject, Math.min(5, Math.floor(allTeacherIds.length / DEMO_SUBJECTS.length)));
        let teacherCursor = 0;
        subjectsByName.forEach((subs) => {
          const pool: string[] = [];
          for (let i = 0; i < teachersPerSubject; i++) {
            pool.push(allTeacherIds[(teacherCursor + i) % allTeacherIds.length]);
          }
          teacherCursor += teachersPerSubject;
          subs.forEach((sub, idx) => {
            assignInserts.push({ teacher_id: pool[idx % pool.length], class_id: sub.class_id, subject_id: sub.id, is_demo: true });
          });
        });
        for (let i = 0; i < assignInserts.length; i += 50) {
          await supabase.from("teacher_assignments").insert(assignInserts.slice(i, i + 50));
        }
        setResults(r => [...r, `✅ ${assignInserts.length} teacher assignments created (rotated)`]);
      }

      // 8. Timetable (conflict-free)
      setStatus("Generating timetable...");
      setProgress(45);
      if (allTeacherIds.length > 0 && periodIds.length > 0) {
        // Clear any existing demo timetable
        const demoClassIds = createdClasses?.map(c => c.id) || [];
        if (demoClassIds.length > 0) {
          for (let i = 0; i < demoClassIds.length; i += 50) {
            await supabase.from("timetable").delete().in("class_id", demoClassIds.slice(i, i + 50));
          }
        }

        const teacherSlots = new Map<string, Set<string>>();
        const classSlots = new Map<string, Set<string>>();
        const ttInserts: any[] = [];

        createdSections?.forEach(sec => {
          const classSubjects = createdSubjects?.filter(s => s.class_id === sec.class_id) || [];
          const subjectAssignments = assignInserts.filter(a => a.class_id === sec.class_id);

          DAYS.forEach(day => {
            periodIds.forEach(pid => {
              const slotKey = `${day}-${pid}`;
              const classKey = `${sec.class_id}-${sec.id}`;

              // Find a subject that doesn't conflict
              for (const sa of subjectAssignments) {
                const tSet = teacherSlots.get(sa.teacher_id) || new Set();
                const cSet = classSlots.get(classKey) || new Set();
                if (tSet.has(slotKey) || cSet.has(slotKey)) continue;

                tSet.add(slotKey);
                teacherSlots.set(sa.teacher_id, tSet);
                cSet.add(slotKey);
                classSlots.set(classKey, cSet);

                ttInserts.push({
                  class_id: sec.class_id, section_id: sec.id,
                  subject_id: sa.subject_id, teacher_id: sa.teacher_id,
                  period_id: pid, day_of_week: day,
                });
                break;
              }
            });
          });
        });

        for (let i = 0; i < ttInserts.length; i += 50) {
          await supabase.from("timetable").insert(ttInserts.slice(i, i + 50));
          setProgress(45 + Math.round((i / ttInserts.length) * 10));
        }
        setResults(r => [...r, `✅ ${ttInserts.length} timetable entries created`]);
      }

      // 9. Student attendance (last ~60 weekdays ≈ 3 months) with realistic patterns
      setStatus("Creating attendance history (3 months)...");
      setProgress(58);
      const { data: demoStudents } = await supabase.from("students").select("id, class_id, section_id, status, parent_id").eq("is_demo", true).limit(2000);
      const activeStudents = (demoStudents || []).filter(s => s.status === "Active");
      // Assign each student an attendance archetype (stable per student)
      // 70% regular, 12% frequent-absentee, 12% always-late, 6% near-perfect
      const attArchetype = new Map<string, "regular" | "absentee" | "late" | "perfect">();
      activeStudents.forEach(s => {
        const r = Math.random();
        let a: "regular" | "absentee" | "late" | "perfect" = "regular";
        if (r < 0.06) a = "perfect";
        else if (r < 0.18) a = "absentee";
        else if (r < 0.30) a = "late";
        attArchetype.set(s.id, a);
      });
      const today = new Date();
      const attInserts: any[] = [];
      const pickStatus = (studentId: string, sectionId: string | null) => {
        const arch = attArchetype.get(studentId) || "regular";
        const inProblem = sectionId === problemSectionId;
        const inStar = sectionId === starSectionId;
        // Base probabilities of [present, late, absent]
        let pPresent = 0.92, pLate = 0.05;
        if (arch === "perfect") { pPresent = 0.99; pLate = 0.01; }
        else if (arch === "absentee") { pPresent = 0.70; pLate = 0.08; }
        else if (arch === "late") { pPresent = 0.70; pLate = 0.25; }
        if (inProblem) { pPresent -= 0.15; pLate += 0.05; }
        if (inStar) { pPresent = Math.min(0.99, pPresent + 0.05); pLate = Math.max(0.01, pLate - 0.02); }
        const r = Math.random();
        if (r < pPresent) return "present";
        if (r < pPresent + pLate) return "late";
        return "absent";
      };
      for (let d = 1; d <= 90; d++) {
        const date = new Date(today);
        date.setDate(date.getDate() - d);
        const dow = date.getDay();
        if (dow === 0 || dow === 6) continue; // skip weekends
        const dateStr = date.toISOString().split("T")[0];
        activeStudents.forEach(stu => {
          attInserts.push({
            student_id: stu.id, class_id: stu.class_id, section_id: stu.section_id,
            date: dateStr, status: pickStatus(stu.id, stu.section_id),
            marked_by: allTeacherIds[0] || "00000000-0000-0000-0000-000000000000",
          });
        });
      }
      for (let i = 0; i < attInserts.length; i += 500) {
        await supabase.from("attendance_students").insert(attInserts.slice(i, i + 500));
        setProgress(58 + Math.round((i / Math.max(attInserts.length, 1)) * 8));
      }
      setResults(r => [...r, `✅ ${attInserts.length} attendance records (3 months, behavior-based)`]);

      // 10. Staff attendance
      if (allTeacherIds.length > 0) {
        setStatus("Creating staff attendance...");
        setProgress(68);
        const staffAttInserts: any[] = [];
        for (let d = 1; d <= 7; d++) {
          const date = new Date(today);
          date.setDate(date.getDate() - d);
          if (date.getDay() === 0 || date.getDay() === 6) continue;
          const dateStr = date.toISOString().split("T")[0];
          allTeacherIds.forEach(tid => {
            staffAttInserts.push({
              user_id: tid, date: dateStr,
              status: Math.random() > 0.15 ? "present" : "leave",
              marked_by: allTeacherIds[0],
            });
          });
        }
        for (let i = 0; i < staffAttInserts.length; i += 100) {
          await supabase.from("attendance_staff").insert(staffAttInserts.slice(i, i + 100));
        }
        setResults(r => [...r, `✅ ${staffAttInserts.length} staff attendance records`]);
      }

      // 11. Exams (3: Term 1, Mid Term, Final)
      setStatus("Creating exams...");
      setProgress(75);
      const examInserts: any[] = [];
      createdClasses?.forEach(cls => {
        examInserts.push({ exam_name: "Term 1", class_id: cls.id, academic_year: "2025-2026", start_date: "2025-11-01", end_date: "2025-11-10" });
        examInserts.push({ exam_name: "Mid Term", class_id: cls.id, academic_year: "2025-2026", start_date: "2026-01-15", end_date: "2026-01-25" });
        examInserts.push({ exam_name: "Final", class_id: cls.id, academic_year: "2025-2026", start_date: "2026-03-15", end_date: "2026-03-25" });
      });
      const { data: createdExams } = await supabase.from("exams").insert(examInserts).select("id, class_id, exam_name");
      setResults(r => [...r, `✅ ${createdExams?.length} exams created (Term 1, Mid Term, Final)`]);

      // 12. Marks — per-student performance band + per-subject bias for realistic variation
      setStatus("Creating marks...");
      setProgress(80);
      // Stable per-student baseline (top performer / average / weak)
      const studentBand = new Map<string, number>(); // baseline mean %
      const studentSubjectBias = new Map<string, Record<string, number>>();
      activeStudents.forEach(s => {
        const r = Math.random();
        let mean = 70; // average
        if (r < 0.10) mean = 90;        // top 10%
        else if (r < 0.30) mean = 80;   // strong 20%
        else if (r < 0.75) mean = 68;   // average 45%
        else if (r < 0.92) mean = 55;   // weak 17%
        else mean = 42;                 // struggling 8%
        studentBand.set(s.id, mean);
        // Subject biases: e.g. strong in Math, weak in English
        const biases: Record<string, number> = {};
        DEMO_SUBJECTS.forEach(sub => { biases[sub] = Math.round((Math.random() - 0.5) * 20); });
        studentSubjectBias.set(s.id, biases);
      });
      const clamp = (n: number) => Math.max(15, Math.min(100, Math.round(n)));
      const marksInserts: any[] = [];
      createdExams?.forEach(exam => {
        const classSubjects = createdSubjects?.filter(s => s.class_id === exam.class_id) || [];
        const classStudents = activeStudents.filter(s => s.class_id === exam.class_id);
        // Slight per-exam shift: improvement curve
        const examShift = exam.exam_name === "Term 1" ? -3 : exam.exam_name === "Final" ? 3 : 0;
        classStudents.forEach(stu => {
          const baseline = studentBand.get(stu.id) ?? 65;
          const biases = studentSubjectBias.get(stu.id) || {};
          classSubjects.forEach(sub => {
            const noise = (Math.random() - 0.5) * 10; // ±5
            const pct = clamp(baseline + (biases[sub.name] || 0) + examShift + noise);
            marksInserts.push({
              exam_id: exam.id, student_id: stu.id, subject_id: sub.id,
              marks_obtained: pct, max_marks: 100, percentage: pct, grade: randomGrade(pct),
            });
          });
        });
      });
      for (let i = 0; i < marksInserts.length; i += 500) {
        await supabase.from("marks").insert(marksInserts.slice(i, i + 500));
      }
      setResults(r => [...r, `✅ ${marksInserts.length} marks (banded performance + subject variation)`]);

      // 13. Fee types
      setStatus("Creating fees...");
      setProgress(88);
      const feeInserts: any[] = [];
      createdClasses?.forEach(cls => {
        feeInserts.push({ fee_name: "Tuition Fee", class_id: cls.id, amount: 5000, frequency: "monthly" });
        feeInserts.push({ fee_name: "Transport Fee", class_id: cls.id, amount: 800, frequency: "monthly" });
      });
      const { data: createdFees } = await supabase.from("fee_types").insert(feeInserts).select("id, class_id, amount");
      setResults(r => [...r, `✅ ${createdFees?.length} fee types`]);

      // 14. Student fees & payments — payer archetypes per parent + sibling discounts
      setStatus("Creating payments with realistic patterns...");
      setProgress(92);
      // Group students by parent to apply sibling discounts and consistent payer behavior
      const byParent = new Map<string, typeof demoStudents>();
      (demoStudents || []).forEach(stu => {
        const key = stu.parent_id || `solo-${stu.id}`;
        const arr = byParent.get(key) || [];
        arr.push(stu);
        byParent.set(key, arr);
      });
      // Assign payer archetype per parent: 55% regular, 25% partial, 15% defaulter, 5% advance
      const parentArchetype = new Map<string, "regular" | "partial" | "defaulter" | "advance">();
      Array.from(byParent.keys()).forEach(pk => {
        const r = Math.random();
        let a: "regular" | "partial" | "defaulter" | "advance" = "regular";
        if (r < 0.05) a = "advance";
        else if (r < 0.60) a = "regular";
        else if (r < 0.85) a = "partial";
        else a = "defaulter";
        parentArchetype.set(pk, a);
      });
      const sfInserts: any[] = [];
      const payInserts: any[] = [];
      const today2 = new Date();
      byParent.forEach((siblings, parentKey) => {
        const arch = parentArchetype.get(parentKey) || "regular";
        // Sibling discount: 2nd child 10%, 3rd+ 20% (only when truly linked to a real parent)
        const isRealParent = !parentKey.startsWith("solo-") && siblings.length > 1;
        siblings.forEach((stu, idx) => {
          const stuFees = createdFees?.filter(f => f.class_id === stu.class_id) || [];
          const sibPct = isRealParent ? (idx === 0 ? 0 : idx === 1 ? 10 : 20) : 0;
          stuFees.forEach(ft => {
            const total = Number(ft.amount);
            const discount = Math.round((total * sibPct) / 100);
            const due = total - discount;
            let paid = 0;
            if (arch === "advance") paid = due; // fully paid
            else if (arch === "regular") paid = Math.random() < 0.85 ? due : Math.round(due * (0.6 + Math.random() * 0.3));
            else if (arch === "partial") paid = Math.round(due * (0.3 + Math.random() * 0.5));
            else paid = Math.random() < 0.4 ? Math.round(due * Math.random() * 0.3) : 0; // defaulter
            sfInserts.push({
              student_id: stu.id, fee_type_id: ft.id,
              total_amount: total, discount_amount: discount, sibling_discount_percent: sibPct,
              paid_amount: paid, remaining_amount: due - paid,
            });
            if (paid > 0) {
              const daysAgo = Math.floor(Math.random() * 60);
              const pd = new Date(today2); pd.setDate(pd.getDate() - daysAgo);
              payInserts.push({
                student_id: stu.id, fee_type_id: ft.id, amount_paid: paid,
                payment_method: ["cash", "bank", "online"][Math.floor(Math.random() * 3)],
                payment_date: pd.toISOString().split("T")[0],
              });
            }
          });
        });
      });
      for (let i = 0; i < sfInserts.length; i += 300) await supabase.from("student_fees").insert(sfInserts.slice(i, i + 300));
      for (let i = 0; i < payInserts.length; i += 300) await supabase.from("payments").insert(payInserts.slice(i, i + 300));
      setResults(r => [...r, `✅ ${sfInserts.length} student fees & ${payInserts.length} payments (sibling discounts + payer patterns)`]);

      setProgress(100);
      setStatus("Done! Full demo school created with timetable.");
      toast({ title: "Demo data loaded", description: "Complete school with teachers, timetable, and all data created." });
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
      // Get demo student IDs
      const { data: demoStudents } = await supabase.from("students").select("id").eq("is_demo", true);
      const studentIds = demoStudents?.map(s => s.id) || [];
      const { data: demoClasses } = await supabase.from("classes").select("id").eq("is_demo", true);
      const classIds = demoClasses?.map(c => c.id) || [];

      // Clean data in dependency order
      const cleanups = [
        { label: "payments", fn: async () => { for (let i = 0; i < studentIds.length; i += 50) await supabase.from("payments").delete().in("student_id", studentIds.slice(i, i + 50)); }},
        { label: "student fees", fn: async () => { for (let i = 0; i < studentIds.length; i += 50) await supabase.from("student_fees").delete().in("student_id", studentIds.slice(i, i + 50)); }},
        { label: "marks", fn: async () => { for (let i = 0; i < studentIds.length; i += 50) await supabase.from("marks").delete().in("student_id", studentIds.slice(i, i + 50)); }},
        { label: "exams", fn: async () => { for (let i = 0; i < classIds.length; i += 50) await supabase.from("exams").delete().in("class_id", classIds.slice(i, i + 50)); }},
        { label: "fee types", fn: async () => { for (let i = 0; i < classIds.length; i += 50) await supabase.from("fee_types").delete().in("class_id", classIds.slice(i, i + 50)); }},
        { label: "attendance", fn: async () => { for (let i = 0; i < studentIds.length; i += 50) await supabase.from("attendance_students").delete().in("student_id", studentIds.slice(i, i + 50)); }},
        { label: "timetable", fn: async () => { for (let i = 0; i < classIds.length; i += 50) await supabase.from("timetable").delete().in("class_id", classIds.slice(i, i + 50)); }},
      ];

      for (let i = 0; i < cleanups.length; i++) {
        setStatus(`Removing ${cleanups[i].label}...`);
        setProgress(Math.round((i / (cleanups.length + 6)) * 100));
        if (studentIds.length > 0 || classIds.length > 0) await cleanups[i].fn();
        setResults(r => [...r, `✅ Removed ${cleanups[i].label}`]);
      }

      // Remove demo staff attendance
      setStatus("Removing staff attendance...");
      const { data: demoProfiles } = await supabase.from("profiles").select("user_id").eq("is_demo", true);
      const demoUserIds = demoProfiles?.map(p => p.user_id) || [];
      if (demoUserIds.length > 0) {
        for (let i = 0; i < demoUserIds.length; i += 50) {
          await supabase.from("attendance_staff").delete().in("user_id", demoUserIds.slice(i, i + 50));
        }
      }
      setResults(r => [...r, "✅ Removed staff attendance"]);

      setStatus("Removing assignments...");
      await supabase.from("teacher_assignments").delete().eq("is_demo", true);
      setResults(r => [...r, "✅ Removed assignments"]);

      setStatus("Removing students...");
      await supabase.from("students").delete().eq("is_demo", true);
      setResults(r => [...r, "✅ Removed students"]);

      setStatus("Removing subjects...");
      await supabase.from("subjects").delete().eq("is_demo", true);
      setResults(r => [...r, "✅ Removed subjects"]);

      setStatus("Removing sections...");
      await supabase.from("sections").delete().eq("is_demo", true);
      setResults(r => [...r, "✅ Removed sections"]);

      setStatus("Removing classes...");
      await supabase.from("classes").delete().eq("is_demo", true);
      setResults(r => [...r, "✅ Removed classes"]);

      // Delete demo teachers via edge function
      if (demoUserIds.length > 0) {
        setStatus("Removing demo teachers...");
        for (const uid of demoUserIds) {
          try { await callAdminApi({ action: "delete", user_id: uid }); } catch { /* ignore */ }
        }
        setResults(r => [...r, `✅ Removed ${demoUserIds.length} demo teachers`]);
      }

      setProgress(100);
      setStatus("Done! All demo data removed.");
      toast({ title: "Demo data removed", description: "Only demo records were deleted." });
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
              Creates a complete demo school: teachers, 10 classes × 2 sections, 500 students (with some inactive/graduated),
              conflict-free timetable, 3 months of behavior-based attendance, 3 exams with banded performance,
              fees with sibling discounts and realistic payer patterns (regular, partial, defaulters).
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
            <CardDescription>Removes ALL demo data including teachers, attendance, exams, marks, fees, payments, and timetable. Your real data is safe.</CardDescription>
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
                  {results.map((r, i) => (<p key={i} className="text-sm text-muted-foreground">{r}</p>))}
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
              This will create a full demo school with 12 teachers, classes, students, timetable, attendance, exams, and fees. 
              Live Dashboard will immediately show data.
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
            <AlertDialogDescription>This will delete ALL demo data including demo teachers. Your real data will NOT be affected.</AlertDialogDescription>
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
