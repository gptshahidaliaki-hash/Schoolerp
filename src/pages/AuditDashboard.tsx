import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, RefreshCw, CheckCircle2, AlertTriangle, XCircle, Database, ShieldAlert, Activity } from "lucide-react";

type Severity = "ok" | "low" | "medium" | "critical";

interface CheckResult {
  id: string;
  category: string;
  title: string;
  description: string;
  severity: Severity;
  count?: number;
  suggestion?: string;
}

const severityMeta: Record<Severity, { label: string; icon: React.ElementType; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  ok: { label: "OK", icon: CheckCircle2, variant: "secondary" },
  low: { label: "Low", icon: Activity, variant: "outline" },
  medium: { label: "Medium", icon: AlertTriangle, variant: "default" },
  critical: { label: "Critical", icon: XCircle, variant: "destructive" },
};

export default function AuditDashboard() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [results, setResults] = useState<CheckResult[]>([]);
  const [lastRun, setLastRun] = useState<Date | null>(null);

  const runAudit = async () => {
    setLoading(true);
    const checks: CheckResult[] = [];

    try {
      // Fetch core data in parallel
      const [
        studentsRes,
        classesRes,
        sectionsRes,
        feeTypesRes,
        studentFeesRes,
        paymentsRes,
        attendanceRes,
        examsRes,
        examSubjectsRes,
        marksRes,
      ] = await Promise.all([
        supabase.from("students").select("id, class_id, section_id, parent_id, status"),
        supabase.from("classes").select("id"),
        supabase.from("sections").select("id, class_id"),
        supabase.from("fee_types").select("id, class_id"),
        supabase.from("student_fees").select("id, student_id, fee_type_id, total_amount, paid_amount"),
        supabase.from("payments").select("id, student_id, fee_type_id, amount_paid"),
        supabase.from("attendance_students").select("id, student_id, class_id, date"),
        supabase.from("exams").select("id, class_id"),
        supabase.from("exam_subjects").select("id, exam_id, subject_id"),
        supabase.from("marks").select("id, exam_id, student_id, subject_id, marks_obtained, max_marks"),
      ]);

      const students = studentsRes.data ?? [];
      const classes = classesRes.data ?? [];
      const sections = sectionsRes.data ?? [];
      const feeTypes = feeTypesRes.data ?? [];
      const studentFees = studentFeesRes.data ?? [];
      const payments = paymentsRes.data ?? [];
      const attendance = attendanceRes.data ?? [];
      const exams = examsRes.data ?? [];
      const examSubjects = examSubjectsRes.data ?? [];
      const marks = marksRes.data ?? [];

      const classIds = new Set(classes.map((c) => c.id));
      const sectionIds = new Set(sections.map((s) => s.id));
      const studentIds = new Set(students.map((s) => s.id));
      const feeTypeIds = new Set(feeTypes.map((f) => f.id));
      const examIds = new Set(exams.map((e) => e.id));

      // 1. Students missing class/section
      const studentsMissingClass = students.filter((s) => !s.class_id || !s.section_id).length;
      checks.push({
        id: "students-missing-class",
        category: "Data Hygiene",
        title: "Students missing class or section",
        description: `${studentsMissingClass} of ${students.length} students have no class or section assigned.`,
        severity: studentsMissingClass === 0 ? "ok" : studentsMissingClass < 5 ? "low" : "medium",
        count: studentsMissingClass,
        suggestion: "Open Student Management and assign class & section to these records.",
      });

      // 2. Orphan student class references
      const orphanStudentClass = students.filter((s) => s.class_id && !classIds.has(s.class_id)).length;
      checks.push({
        id: "orphan-student-class",
        category: "Referential Integrity",
        title: "Students referencing missing classes",
        description: `${orphanStudentClass} students reference a class_id that no longer exists.`,
        severity: orphanStudentClass === 0 ? "ok" : "critical",
        count: orphanStudentClass,
        suggestion: "Add FK constraint students.class_id → classes(id) ON DELETE SET NULL.",
      });

      // 3. Orphan section.class_id
      const orphanSections = sections.filter((s) => !classIds.has(s.class_id)).length;
      checks.push({
        id: "orphan-sections",
        category: "Referential Integrity",
        title: "Sections referencing missing classes",
        description: `${orphanSections} sections reference a class_id that no longer exists.`,
        severity: orphanSections === 0 ? "ok" : "critical",
        count: orphanSections,
      });

      // 4. Fee coverage
      const studentsWithFees = new Set(studentFees.map((f) => f.student_id)).size;
      const feeCoveragePct = students.length ? Math.round((studentsWithFees / students.length) * 100) : 0;
      checks.push({
        id: "fee-coverage",
        category: "Coverage",
        title: "Student fee coverage",
        description: `${studentsWithFees} of ${students.length} students (${feeCoveragePct}%) have fee records.`,
        severity: feeCoveragePct >= 90 ? "ok" : feeCoveragePct >= 50 ? "medium" : "critical",
        count: students.length - studentsWithFees,
        suggestion: "Use bulk fee assignment in Fees Management.",
      });

      // 5. Arithmetic violations: paid > total
      const overpaid = studentFees.filter((f) => Number(f.paid_amount) > Number(f.total_amount)).length;
      checks.push({
        id: "overpaid",
        category: "Financial Integrity",
        title: "Fees with paid > total",
        description: `${overpaid} student_fees rows where paid_amount exceeds total_amount.`,
        severity: overpaid === 0 ? "ok" : "critical",
        count: overpaid,
      });

      // 6. Orphan payments (student or fee_type missing)
      const orphanPayments = payments.filter(
        (p) => !studentIds.has(p.student_id) || !feeTypeIds.has(p.fee_type_id)
      ).length;
      checks.push({
        id: "orphan-payments",
        category: "Referential Integrity",
        title: "Payments with missing references",
        description: `${orphanPayments} payments reference a deleted student or fee type.`,
        severity: orphanPayments === 0 ? "ok" : "critical",
        count: orphanPayments,
      });

      // 7. Duplicate attendance per student/date
      const seen = new Map<string, number>();
      attendance.forEach((a) => {
        const k = `${a.student_id}|${a.date}`;
        seen.set(k, (seen.get(k) ?? 0) + 1);
      });
      const dupAttendance = Array.from(seen.values()).filter((n) => n > 1).length;
      checks.push({
        id: "dup-attendance",
        category: "Data Integrity",
        title: "Duplicate attendance entries",
        description: `${dupAttendance} (student, date) pairs have multiple attendance rows.`,
        severity: dupAttendance === 0 ? "ok" : "medium",
        count: dupAttendance,
        suggestion: "Add UNIQUE (student_id, date) on attendance_students.",
      });

      // 8. Exams without subjects
      const examsWithSubjects = new Set(examSubjects.map((e) => e.exam_id));
      const examsNoSubjects = exams.filter((e) => !examsWithSubjects.has(e.id)).length;
      checks.push({
        id: "exams-no-subjects",
        category: "Coverage",
        title: "Exams without subjects",
        description: `${examsNoSubjects} of ${exams.length} exams have no subjects configured.`,
        severity: examsNoSubjects === 0 ? "ok" : examsNoSubjects === exams.length ? "medium" : "low",
        count: examsNoSubjects,
      });

      // 9. Marks > max_marks
      const invalidMarks = marks.filter((m) => Number(m.marks_obtained) > Number(m.max_marks)).length;
      checks.push({
        id: "invalid-marks",
        category: "Data Integrity",
        title: "Marks exceeding max",
        description: `${invalidMarks} marks rows where marks_obtained > max_marks.`,
        severity: invalidMarks === 0 ? "ok" : "critical",
        count: invalidMarks,
      });

      // 10. Orphan marks (exam missing)
      const orphanMarks = marks.filter((m) => !examIds.has(m.exam_id) || !studentIds.has(m.student_id)).length;
      checks.push({
        id: "orphan-marks",
        category: "Referential Integrity",
        title: "Marks with missing references",
        description: `${orphanMarks} marks reference a deleted exam or student.`,
        severity: orphanMarks === 0 ? "ok" : "critical",
        count: orphanMarks,
      });

      setResults(checks);
      setLastRun(new Date());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runAudit();
  }, []);

  const counts = {
    critical: results.filter((r) => r.severity === "critical").length,
    medium: results.filter((r) => r.severity === "medium").length,
    low: results.filter((r) => r.severity === "low").length,
    ok: results.filter((r) => r.severity === "ok").length,
  };

  const overallStatus =
    counts.critical > 0 ? "critical" : counts.medium > 0 ? "medium" : counts.low > 0 ? "low" : "ok";

  return (
    <main className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 py-4 flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => navigate("/dashboard")}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <ShieldAlert className="h-6 w-6 text-primary" />
            <h1 className="text-lg font-semibold">System Audit Dashboard</h1>
          </div>
          <Button onClick={runAudit} disabled={loading} size="sm">
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} />
            Re-run audit
          </Button>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-4 sm:px-6 py-6 space-y-6">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Database className="h-5 w-5" />
                  Overall Health
                </CardTitle>
                <CardDescription>
                  {lastRun ? `Last checked ${lastRun.toLocaleString()}` : "Running…"}
                </CardDescription>
              </div>
              <Badge variant={severityMeta[overallStatus].variant} className="text-sm px-3 py-1">
                {overallStatus === "ok" ? "Healthy" : `${counts.critical + counts.medium + counts.low} issue(s)`}
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <StatBox label="Critical" value={counts.critical} tone="destructive" />
              <StatBox label="Medium" value={counts.medium} tone="default" />
              <StatBox label="Low" value={counts.low} tone="outline" />
              <StatBox label="OK" value={counts.ok} tone="secondary" />
            </div>
          </CardContent>
        </Card>

        <div className="space-y-3">
          {loading && results.length === 0 && (
            <Card>
              <CardContent className="py-10 text-center text-muted-foreground">
                Running audit checks…
              </CardContent>
            </Card>
          )}

          {results.map((r) => {
            const meta = severityMeta[r.severity];
            const Icon = meta.icon;
            return (
              <Card key={r.id}>
                <CardContent className="p-4 flex items-start gap-3">
                  <div
                    className={`mt-0.5 h-8 w-8 shrink-0 rounded-full flex items-center justify-center ${
                      r.severity === "critical"
                        ? "bg-destructive/10 text-destructive"
                        : r.severity === "medium"
                        ? "bg-primary/10 text-primary"
                        : r.severity === "low"
                        ? "bg-muted text-muted-foreground"
                        : "bg-secondary text-secondary-foreground"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <p className="font-medium text-foreground">{r.title}</p>
                      <Badge variant={meta.variant}>{meta.label}</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">{r.category}</p>
                    <p className="text-sm text-foreground mt-2">{r.description}</p>
                    {r.suggestion && r.severity !== "ok" && (
                      <p className="text-xs text-muted-foreground mt-2 italic">💡 {r.suggestion}</p>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        <p className="text-xs text-center text-muted-foreground">
          Read-only diagnostics — no data is modified by this audit.
        </p>
      </div>
    </main>
  );
}

function StatBox({ label, value, tone }: { label: string; value: number; tone: "destructive" | "default" | "outline" | "secondary" }) {
  const toneClass =
    tone === "destructive"
      ? "border-destructive/30 bg-destructive/5 text-destructive"
      : tone === "default"
      ? "border-primary/30 bg-primary/5 text-primary"
      : tone === "outline"
      ? "border-border bg-muted/40 text-foreground"
      : "border-border bg-secondary text-secondary-foreground";
  return (
    <div className={`rounded-lg border p-3 text-center ${toneClass}`}>
      <p className="text-2xl font-bold">{value}</p>
      <p className="text-xs uppercase tracking-wide opacity-80">{label}</p>
    </div>
  );
}
