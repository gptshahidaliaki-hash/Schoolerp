import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useSchoolSettings } from "@/hooks/useSchoolSettings";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import {
  ArrowLeft, Loader2, GraduationCap, Users, BookOpen, ClipboardCheck, DollarSign, FileText, Printer,
} from "lucide-react";
import { printHtml } from "@/lib/printDoc";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";

const statusVariant: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  Active: "default", Transferred: "secondary", Withdrawn: "destructive", Graduated: "outline", Suspended: "destructive",
};

export default function StudentProfile() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { settings } = useSchoolSettings();
  const currency = settings?.currency || "SAR";

  const [loading, setLoading] = useState(true);
  const [student, setStudent] = useState<any>(null);
  const [className, setClassName] = useState("");
  const [sectionName, setSectionName] = useState("");
  const [parentInfo, setParentInfo] = useState<any>(null);
  const [siblings, setSiblings] = useState<any[]>([]);
  const [attendanceSummary, setAttendanceSummary] = useState({ present: 0, absent: 0, late: 0, total: 0 });
  const [examResults, setExamResults] = useState<any[]>([]);
  const [feeSummary, setFeeSummary] = useState({ total: 0, paid: 0, remaining: 0 });
  const [totalExams, setTotalExams] = useState(0);
  const [avgMarks, setAvgMarks] = useState(0);

  useEffect(() => {
    if (!id) return;
    loadProfile();
  }, [id]);

  const loadProfile = async () => {
    setLoading(true);
    try {
      // Student
      const { data: s } = await supabase.from("students").select("*").eq("id", id!).single();
      if (!s) { setLoading(false); return; }
      setStudent(s);

      // Class & Section names
      if (s.class_id) {
        const r = await supabase.from("classes").select("name").eq("id", s.class_id).single();
        setClassName(r.data?.name || "");
      }
      if (s.section_id) {
        const r = await supabase.from("sections").select("name").eq("id", s.section_id).single();
        setSectionName(r.data?.name || "");
      }

      // Parent info
      if (s.parent_id) {
        const r = await supabase.from("profiles").select("full_name, national_id, email").eq("user_id", s.parent_id).single();
        setParentInfo(r.data);
        // Siblings
        const sibRes = await supabase.from("students").select("id, full_name, class_id").eq("parent_id", s.parent_id).neq("id", id!);
        const sibs = sibRes.data || [];
        if (sibs.length > 0) {
          const classIds = [...new Set(sibs.map(sb => sb.class_id).filter(Boolean))];
          const { data: cls } = await supabase.from("classes").select("id, name").in("id", classIds as string[]);
          const clsMap = new Map(cls?.map(c => [c.id, c.name]) || []);
          setSiblings(sibs.map(sb => ({ ...sb, class_name: clsMap.get(sb.class_id!) || "" })));
        }
      }

      // Attendance
      const attRes = await supabase.from("attendance_students").select("status").eq("student_id", id!);
      const records = attRes.data || [];
      setAttendanceSummary({
        present: records.filter(a => a.status === "present").length,
        absent: records.filter(a => a.status === "absent").length,
        late: records.filter(a => a.status === "late").length,
        total: records.length,
      });

      // Marks & Exams
      const marksRes = await supabase.from("marks").select("marks_obtained, max_marks, grade, exam_id, subject_id").eq("student_id", id!);
      const marks = marksRes.data || [];
      if (marks.length > 0) {
        const examIds = [...new Set(marks.map(m => m.exam_id))];
        const subjectIds = [...new Set(marks.map(m => m.subject_id))];
        const [examsRes, subsRes] = await Promise.all([
          supabase.from("exams").select("id, exam_name").in("id", examIds),
          supabase.from("subjects").select("id, name").in("id", subjectIds),
        ]);
        const examMap = new Map(examsRes.data?.map(e => [e.id, e.exam_name]) || []);
        const subMap = new Map(subsRes.data?.map(sub => [sub.id, sub.name]) || []);
        const results = marks.map(m => ({
          exam: examMap.get(m.exam_id) || "",
          subject: subMap.get(m.subject_id) || "",
          marks: `${m.marks_obtained}/${m.max_marks}`,
          grade: m.grade || "—",
          percentage: m.max_marks > 0 ? Math.round((m.marks_obtained / m.max_marks) * 100) : 0,
        }));
        setExamResults(results);
        setTotalExams(examIds.length);
        setAvgMarks(results.length > 0 ? Math.round(results.reduce((a, r) => a + r.percentage, 0) / results.length) : 0);
      }

      // Fees
      const feeRes = await supabase.from("student_fees").select("total_amount, paid_amount, remaining_amount").eq("student_id", id!);
      const fees = feeRes.data || [];
      setFeeSummary({
        total: fees.reduce((a, f) => a + Number(f.total_amount), 0),
        paid: fees.reduce((a, f) => a + Number(f.paid_amount), 0),
        remaining: fees.reduce((a, f) => a + Number(f.remaining_amount || (f.total_amount - f.paid_amount)), 0),
      });
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </main>
    );
  }

  if (!student) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background">
        <p className="text-muted-foreground">Student not found.</p>
      </main>
    );
  }

  const getInitials = (name: string) => name.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2);
  const attendancePct = attendanceSummary.total > 0 ? Math.round((attendanceSummary.present / attendanceSummary.total) * 100) : 0;

  const handlePrintProfile = () => {
    const body = `
      <h2>Student Profile</h2>
      <div class="row"><span class="l">Name:</span><span><strong>${student.full_name}</strong></span></div>
      <div class="row"><span class="l">Student ID:</span><span>${student.student_id || student.id.slice(0,8)}</span></div>
      <div class="row"><span class="l">Class / Section:</span><span>${className || "—"} ${sectionName ? "/ " + sectionName : ""}</span></div>
      <div class="row"><span class="l">Date of Birth:</span><span>${student.date_of_birth || "—"}</span></div>
      <div class="row"><span class="l">Gender:</span><span>${student.gender}</span></div>
      <div class="row"><span class="l">Status:</span><span>${student.status}</span></div>
      <div class="row"><span class="l">Phone:</span><span>${student.phone || "—"}</span></div>
      <div class="row"><span class="l">Address:</span><span>${student.address || "—"}</span></div>
      <h2>Parent / Guardian</h2>
      <div class="row"><span class="l">Name:</span><span>${parentInfo?.full_name || "—"}</span></div>
      <div class="row"><span class="l">CNIC:</span><span>${parentInfo?.national_id || "—"}</span></div>
      <div class="row"><span class="l">Email:</span><span>${parentInfo?.email || "—"}</span></div>
      <h2>Attendance Summary</h2>
      <div class="row"><span class="l">Present:</span><span>${attendanceSummary.present}</span></div>
      <div class="row"><span class="l">Absent:</span><span>${attendanceSummary.absent}</span></div>
      <div class="row"><span class="l">Late:</span><span>${attendanceSummary.late}</span></div>
      <h2>Fees Summary</h2>
      <div class="row"><span class="l">Total:</span><span>${feeSummary.total} ${currency}</span></div>
      <div class="row"><span class="l">Paid:</span><span>${feeSummary.paid} ${currency}</span></div>
      <div class="row"><span class="l">Remaining:</span><span><strong>${feeSummary.remaining} ${currency}</strong></span></div>
    `;
    printHtml("Student Profile", body, settings?.school_name, settings?.logo_url || undefined);
  };

  const handlePrintReportCard = () => {
    const rows = examResults.map((r: any) =>
      `<tr><td>${r.exam_name}</td><td>${r.subject_name}</td><td style="text-align:right">${r.marks_obtained}/${r.max_marks}</td><td style="text-align:right">${r.percentage?.toFixed(1) ?? "—"}%</td><td>${r.grade ?? "—"}</td></tr>`
    ).join("");
    const body = `
      <h2>Report Card</h2>
      <div class="row"><span class="l">Student:</span><span><strong>${student.full_name}</strong></span></div>
      <div class="row"><span class="l">Class:</span><span>${className || "—"} ${sectionName ? "/ " + sectionName : ""}</span></div>
      <div class="row"><span class="l">Average:</span><span>${avgMarks.toFixed(1)}%</span></div>
      <table><thead><tr><th>Exam</th><th>Subject</th><th style="text-align:right">Marks</th><th style="text-align:right">%</th><th>Grade</th></tr></thead>
      <tbody>${rows || `<tr><td colspan="5" style="text-align:center">No marks recorded</td></tr>`}</tbody></table>
      <div class="footer"><div class="sign">Class Teacher</div><div class="sign">Principal</div></div>
    `;
    printHtml("Report Card", body, settings?.school_name, settings?.logo_url || undefined);
  };

  return (
    <main className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-5xl items-center gap-4 px-6 py-4">
          <Button variant="ghost" size="icon" onClick={() => navigate("/students")}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <h1 className="text-lg font-semibold text-foreground flex-1">Student Profile</h1>
          <Button variant="outline" size="sm" onClick={handlePrintProfile}>
            <Printer className="h-4 w-4 mr-2" /> Print Profile
          </Button>
          <Button variant="outline" size="sm" onClick={handlePrintReportCard}>
            <FileText className="h-4 w-4 mr-2" /> Report Card
          </Button>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-6 py-8 space-y-6">
        {/* Student Header */}
        <Card>
          <CardContent className="flex items-center gap-6 p-6">
            <Avatar className="h-20 w-20">
              {student.photo_url ? <AvatarImage src={student.photo_url} alt={student.full_name} /> : null}
              <AvatarFallback className="text-xl">{getInitials(student.full_name)}</AvatarFallback>
            </Avatar>
            <div className="flex-1 space-y-1">
              <div className="flex items-center gap-3">
                <h2 className="text-2xl font-bold text-foreground">{student.full_name}</h2>
                <Badge variant={statusVariant[student.status] || "secondary"}>{student.status}</Badge>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-sm text-muted-foreground">
                <span>ID: {student.id.slice(0, 8)}</span>
                <span>Class: {className || "—"}</span>
                <span>Section: {sectionName || "—"}</span>
                <span className="capitalize">Gender: {student.gender}</span>
                <span>DOB: {student.date_of_birth || "—"}</span>
                <span>Admitted: {student.admission_date}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Summary Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <SummaryCard icon={BookOpen} title="Total Exams" value={totalExams.toString()} />
          <SummaryCard icon={GraduationCap} title="Average Marks" value={`${avgMarks}%`} />
          <SummaryCard icon={ClipboardCheck} title="Attendance" value={`${attendancePct}%`} />
          <SummaryCard icon={DollarSign} title="Fee Balance" value={`${currency} ${feeSummary.remaining.toLocaleString()}`} />
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Parent Information */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2"><Users className="h-4 w-4" /> Parent Information</CardTitle>
            </CardHeader>
            <CardContent>
              {parentInfo ? (
                <div className="space-y-2 text-sm">
                  <div><span className="text-muted-foreground">Name:</span> {parentInfo.full_name}</div>
                  <div><span className="text-muted-foreground">CNIC:</span> {(parentInfo as any).national_id || "—"}</div>
                  <div><span className="text-muted-foreground">Email:</span> {parentInfo.email || "—"}</div>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No parent linked.</p>
              )}
            </CardContent>
          </Card>

          {/* Siblings */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2"><Users className="h-4 w-4" /> Siblings ({siblings.length})</CardTitle>
            </CardHeader>
            <CardContent>
              {siblings.length > 0 ? (
                <div className="space-y-2">
                  {siblings.map(s => (
                    <div key={s.id} className="flex items-center justify-between text-sm">
                      <span className="font-medium">{s.full_name}</span>
                      <Badge variant="outline">{s.class_name || "—"}</Badge>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No siblings found.</p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Attendance Summary */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2"><ClipboardCheck className="h-4 w-4" /> Attendance Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-4 gap-4 text-center">
              <div className="p-3 rounded-lg bg-primary/10">
                <p className="text-2xl font-bold text-primary">{attendanceSummary.present}</p>
                <p className="text-xs text-muted-foreground">Present</p>
              </div>
              <div className="p-3 rounded-lg bg-destructive/10">
                <p className="text-2xl font-bold text-destructive">{attendanceSummary.absent}</p>
                <p className="text-xs text-muted-foreground">Absent</p>
              </div>
              <div className="p-3 rounded-lg bg-secondary">
                <p className="text-2xl font-bold text-foreground">{attendanceSummary.late}</p>
                <p className="text-xs text-muted-foreground">Late</p>
              </div>
              <div className="p-3 rounded-lg bg-muted">
                <p className="text-2xl font-bold text-foreground">{attendancePct}%</p>
                <p className="text-xs text-muted-foreground">Rate</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Financial Status */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2"><DollarSign className="h-4 w-4" /> Financial Status</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-4 text-center">
              <div className="p-3 rounded-lg bg-muted">
                <p className="text-xl font-bold text-foreground">{currency} {feeSummary.total.toLocaleString()}</p>
                <p className="text-xs text-muted-foreground">Total Fee</p>
              </div>
              <div className="p-3 rounded-lg bg-primary/10">
                <p className="text-xl font-bold text-primary">{currency} {feeSummary.paid.toLocaleString()}</p>
                <p className="text-xs text-muted-foreground">Paid</p>
              </div>
              <div className="p-3 rounded-lg bg-destructive/10">
                <p className="text-xl font-bold text-destructive">{currency} {feeSummary.remaining.toLocaleString()}</p>
                <p className="text-xs text-muted-foreground">Remaining</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Recent Exam Results */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2"><FileText className="h-4 w-4" /> Recent Exam Results</CardTitle>
          </CardHeader>
          <CardContent>
            {examResults.length === 0 ? (
              <p className="text-sm text-muted-foreground">No exam results found.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Exam</TableHead>
                    <TableHead>Subject</TableHead>
                    <TableHead>Marks</TableHead>
                    <TableHead>Grade</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {examResults.slice(0, 20).map((r, i) => (
                    <TableRow key={i}>
                      <TableCell>{r.exam}</TableCell>
                      <TableCell>{r.subject}</TableCell>
                      <TableCell>{r.marks}</TableCell>
                      <TableCell><Badge variant="outline">{r.grade}</Badge></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}

function SummaryCard({ icon: Icon, title, value }: { icon: React.ElementType; title: string; value: string }) {
  return (
    <Card>
      <CardContent className="flex items-center gap-3 p-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
          <Icon className="h-5 w-5 text-primary" />
        </div>
        <div>
          <p className="text-sm text-muted-foreground">{title}</p>
          <p className="text-lg font-bold text-foreground">{value}</p>
        </div>
      </CardContent>
    </Card>
  );
}
