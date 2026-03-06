import { useState, useMemo } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useSchoolSettings } from "@/hooks/useSchoolSettings";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Label } from "@/components/ui/label";
import { GraduationCap, LogOut, ArrowLeft, Users, DollarSign, ClipboardCheck, FileText } from "lucide-react";
import { ExportButtons } from "@/components/ExportButtons";
import { useNavigate } from "react-router-dom";
import { format, startOfMonth, endOfMonth, parseISO } from "date-fns";

// ─── Shared hooks ───
function useClasses() {
  return useQuery({
    queryKey: ["classes"],
    queryFn: async () => {
      const { data } = await supabase.from("classes").select("*").order("name");
      return data || [];
    },
  });
}

const MONTHS = Array.from({ length: 12 }, (_, i) => {
  const d = new Date(2026, i, 1);
  return { value: String(i), label: format(d, "MMMM") };
});

// ─── Summary Cards ───
function SummaryCards() {
  const now = new Date();
  const monthStart = format(startOfMonth(now), "yyyy-MM-dd");
  const monthEnd = format(endOfMonth(now), "yyyy-MM-dd");

  const { data: totalStudents } = useQuery({
    queryKey: ["report-total-students"],
    queryFn: async () => {
      const { count } = await supabase.from("students").select("*", { count: "exact", head: true });
      return count || 0;
    },
  });

  const { data: totalTeachers } = useQuery({
    queryKey: ["report-total-teachers"],
    queryFn: async () => {
      const { count } = await supabase.from("user_roles").select("*", { count: "exact", head: true }).eq("role", "teacher");
      return count || 0;
    },
  });

  const { data: feesCollected } = useQuery({
    queryKey: ["report-fees-collected", monthStart],
    queryFn: async () => {
      const { data } = await supabase.from("payments").select("amount_paid").gte("payment_date", monthStart).lte("payment_date", monthEnd);
      return data?.reduce((s, p) => s + Number(p.amount_paid), 0) || 0;
    },
  });

  const { data: outstandingBalance } = useQuery({
    queryKey: ["report-outstanding"],
    queryFn: async () => {
      const { data } = await supabase.from("student_fees").select("remaining_amount");
      return data?.reduce((s, f) => s + Number(f.remaining_amount), 0) || 0;
    },
  });

  const { data: avgAttendance } = useQuery({
    queryKey: ["report-avg-attendance", monthStart],
    queryFn: async () => {
      const { data } = await supabase.from("attendance_students").select("status").gte("date", monthStart).lte("date", monthEnd);
      if (!data || data.length === 0) return 0;
      const present = data.filter(a => a.status === "present").length;
      return Math.round((present / data.length) * 100);
    },
  });

  const cards = [
    { icon: GraduationCap, label: "Total Students", value: totalStudents },
    { icon: Users, label: "Total Teachers", value: totalTeachers },
    { icon: DollarSign, label: "Fees Collected (This Month)", value: feesCollected },
    { icon: DollarSign, label: "Outstanding Balance", value: outstandingBalance },
    { icon: ClipboardCheck, label: "Avg Attendance % (This Month)", value: `${avgAttendance}%` },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
      {cards.map((c) => (
        <Card key={c.label}>
          <CardContent className="flex items-center gap-3 p-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
              <c.icon className="h-5 w-5 text-primary" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">{c.label}</p>
              <p className="text-xl font-bold text-foreground">{c.value ?? "—"}</p>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

// ─── Attendance Reports ───
function AttendanceReports() {
  const { data: classes } = useClasses();
  const [classId, setClassId] = useState("");
  const [month, setMonth] = useState(String(new Date().getMonth()));

  const year = 2026;
  const monthStart = format(new Date(year, parseInt(month), 1), "yyyy-MM-dd");
  const monthEnd = format(endOfMonth(new Date(year, parseInt(month), 1)), "yyyy-MM-dd");

  const { data: students } = useQuery({
    queryKey: ["report-att-students", classId],
    queryFn: async () => {
      if (!classId) return [];
      const { data } = await supabase.from("students").select("id, full_name").eq("class_id", classId).order("full_name");
      return data || [];
    },
    enabled: !!classId,
  });

  const { data: attendance } = useQuery({
    queryKey: ["report-att-records", classId, monthStart],
    queryFn: async () => {
      if (!classId) return [];
      const { data } = await supabase.from("attendance_students").select("student_id, status").eq("class_id", classId).gte("date", monthStart).lte("date", monthEnd);
      return data || [];
    },
    enabled: !!classId,
  });

  const summary = useMemo(() => {
    if (!students || !attendance) return [];
    return students.map((s) => {
      const records = attendance.filter((a) => a.student_id === s.id);
      const present = records.filter((r) => r.status === "present").length;
      const absent = records.filter((r) => r.status === "absent").length;
      const late = records.filter((r) => r.status === "late").length;
      const total = records.length;
      const pct = total > 0 ? Math.round((present / total) * 100) : 0;
      return { ...s, present, absent, late, total, pct };
    });
  }, [students, attendance]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <Label>Class</Label>
          <Select value={classId} onValueChange={setClassId}>
            <SelectTrigger className="w-[180px]"><SelectValue placeholder="Select class" /></SelectTrigger>
            <SelectContent>{classes?.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div>
          <Label>Month</Label>
          <Select value={month} onValueChange={setMonth}>
            <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
            <SelectContent>{MONTHS.map((m) => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        {classId && summary.length > 0 && (
          <ExportButtons
            data={summary.map((s) => ({
              student_name: s.full_name, present_count: s.present, absent_count: s.absent,
              late_count: s.late, total_days: s.total, attendance_percentage: `${s.pct}%`,
            }))}
            filename="attendance-report"
          />
        )}
      </div>
      {classId ? (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student</TableHead>
                <TableHead>Present</TableHead>
                <TableHead>Absent</TableHead>
                <TableHead>Late</TableHead>
                <TableHead>Total Days</TableHead>
                <TableHead>Attendance %</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {summary.length === 0 ? (
                <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground">No data</TableCell></TableRow>
              ) : summary.map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="font-medium">{s.full_name}</TableCell>
                  <TableCell>{s.present}</TableCell>
                  <TableCell>{s.absent}</TableCell>
                  <TableCell>{s.late}</TableCell>
                  <TableCell>{s.total}</TableCell>
                  <TableCell>
                    <Badge variant={s.pct >= 75 ? "default" : "destructive"}>{s.pct}%</Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      ) : (
        <p className="text-muted-foreground">Select a class to view attendance report.</p>
      )}
    </div>
  );
}

// ─── Exam Performance Reports ───
function ExamPerformanceReports() {
  const { data: classes } = useClasses();
  const [classId, setClassId] = useState("");
  const [examId, setExamId] = useState("");

  const { data: exams } = useQuery({
    queryKey: ["report-exams", classId],
    queryFn: async () => {
      if (!classId) return [];
      const { data } = await supabase.from("exams").select("*").eq("class_id", classId).order("created_at", { ascending: false });
      return data || [];
    },
    enabled: !!classId,
  });

  const { data: marks } = useQuery({
    queryKey: ["report-marks", examId],
    queryFn: async () => {
      if (!examId) return [];
      const { data } = await supabase.from("marks").select("*, students(full_name), subjects(name)").eq("exam_id", examId);
      return data || [];
    },
    enabled: !!examId,
  });

  const summary = useMemo(() => {
    if (!marks || marks.length === 0) return null;
    const percentages = marks.map((m) => Number(m.percentage) || 0);
    const avg = Math.round(percentages.reduce((a, b) => a + b, 0) / percentages.length);
    const highest = Math.max(...percentages);
    const lowest = Math.min(...percentages);
    const pass = percentages.filter((p) => p >= 40).length;
    const fail = percentages.filter((p) => p < 40).length;

    // Group by student
    const byStudent: Record<string, { name: string; total: number; max: number; pct: number }> = {};
    marks.forEach((m: any) => {
      const sid = m.student_id;
      if (!byStudent[sid]) byStudent[sid] = { name: m.students?.full_name || "", total: 0, max: 0, pct: 0 };
      byStudent[sid].total += Number(m.marks_obtained);
      byStudent[sid].max += Number(m.max_marks);
    });
    Object.values(byStudent).forEach((s) => { s.pct = s.max > 0 ? Math.round((s.total / s.max) * 100) : 0; });

    return { avg, highest, lowest, pass, fail, students: Object.values(byStudent) };
  }, [marks]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <div>
          <Label>Class</Label>
          <Select value={classId} onValueChange={(v) => { setClassId(v); setExamId(""); }}>
            <SelectTrigger className="w-[180px]"><SelectValue placeholder="Select class" /></SelectTrigger>
            <SelectContent>{classes?.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
          </Select>
        {summary && (
          <ExportButtons
            data={summary.students.map((s) => ({
              student_name: s.name, total_marks: s.total, max_marks: s.max,
              percentage: `${s.pct}%`, result: s.pct >= 40 ? "Pass" : "Fail",
            }))}
            filename="exam-results"
          />
        )}
      </div>
        <div>
          <Label>Exam</Label>
          <Select value={examId} onValueChange={setExamId}>
            <SelectTrigger className="w-[200px]"><SelectValue placeholder="Select exam" /></SelectTrigger>
            <SelectContent>{exams?.map((e) => <SelectItem key={e.id} value={e.id}>{e.exam_name}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </div>
      {summary ? (
        <>
          <div className="grid gap-3 sm:grid-cols-5">
            <Card><CardContent className="p-4 text-center"><p className="text-xs text-muted-foreground">Average %</p><p className="text-2xl font-bold">{summary.avg}%</p></CardContent></Card>
            <Card><CardContent className="p-4 text-center"><p className="text-xs text-muted-foreground">Highest %</p><p className="text-2xl font-bold">{summary.highest}%</p></CardContent></Card>
            <Card><CardContent className="p-4 text-center"><p className="text-xs text-muted-foreground">Lowest %</p><p className="text-2xl font-bold">{summary.lowest}%</p></CardContent></Card>
            <Card><CardContent className="p-4 text-center"><p className="text-xs text-muted-foreground">Pass</p><p className="text-2xl font-bold text-primary">{summary.pass}</p></CardContent></Card>
            <Card><CardContent className="p-4 text-center"><p className="text-xs text-muted-foreground">Fail</p><p className="text-2xl font-bold text-destructive">{summary.fail}</p></CardContent></Card>
          </div>
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>Total Marks</TableHead>
                  <TableHead>Max Marks</TableHead>
                  <TableHead>Percentage</TableHead>
                  <TableHead>Result</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {summary.students.map((s, i) => (
                  <TableRow key={i}>
                    <TableCell className="font-medium">{s.name}</TableCell>
                    <TableCell>{s.total}</TableCell>
                    <TableCell>{s.max}</TableCell>
                    <TableCell>{s.pct}%</TableCell>
                    <TableCell><Badge variant={s.pct >= 40 ? "default" : "destructive"}>{s.pct >= 40 ? "Pass" : "Fail"}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </>
      ) : (
        <p className="text-muted-foreground">{classId ? "Select an exam to view results." : "Select a class and exam."}</p>
      )}
    </div>
  );
}

// ─── Financial Reports ───
function FinancialReports() {
  const { data: classes } = useClasses();
  const [classFilter, setClassFilter] = useState("");
  const [month, setMonth] = useState(String(new Date().getMonth()));

  const year = 2026;
  const monthStart = format(new Date(year, parseInt(month), 1), "yyyy-MM-dd");
  const monthEnd = format(endOfMonth(new Date(year, parseInt(month), 1)), "yyyy-MM-dd");

  const { data: payments } = useQuery({
    queryKey: ["report-payments", monthStart],
    queryFn: async () => {
      const { data } = await supabase.from("payments").select("*, students(full_name, class_id, classes(name))").gte("payment_date", monthStart).lte("payment_date", monthEnd);
      return data || [];
    },
  });

  const { data: studentFees } = useQuery({
    queryKey: ["report-student-fees"],
    queryFn: async () => {
      const { data } = await supabase.from("student_fees").select("*, students(full_name, class_id, classes(name)), fee_types(fee_name)");
      return data || [];
    },
  });

  const filteredPayments = useMemo(() => {
    if (!payments) return [];
    if (!classFilter) return payments;
    return payments.filter((p: any) => p.students?.class_id === classFilter);
  }, [payments, classFilter]);

  const totalCollected = filteredPayments.reduce((s: number, p: any) => s + Number(p.amount_paid), 0);

  const dueList = useMemo(() => {
    if (!studentFees) return [];
    let list = studentFees.filter((sf: any) => Number(sf.remaining_amount) > 0);
    if (classFilter) list = list.filter((sf: any) => sf.students?.class_id === classFilter);
    return list;
  }, [studentFees, classFilter]);

  const totalOutstanding = dueList.reduce((s: number, sf: any) => s + Number(sf.remaining_amount), 0);

  // Class-wise collection
  const classWise = useMemo(() => {
    const map: Record<string, { name: string; collected: number }> = {};
    filteredPayments.forEach((p: any) => {
      const cid = p.students?.class_id || "unknown";
      const cname = p.students?.classes?.name || "Unknown";
      if (!map[cid]) map[cid] = { name: cname, collected: 0 };
      map[cid].collected += Number(p.amount_paid);
    });
    return Object.values(map);
  }, [filteredPayments]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <div>
          <Label>Class</Label>
          <Select value={classFilter} onValueChange={setClassFilter}>
            <SelectTrigger className="w-[180px]"><SelectValue placeholder="All classes" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All classes</SelectItem>
              {classes?.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label>Month</Label>
          <Select value={month} onValueChange={setMonth}>
            <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
            <SelectContent>{MONTHS.map((m) => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <ExportButtons
          data={dueList.map((sf: any) => ({
            student_name: sf.students?.full_name, class: sf.students?.classes?.name,
            fee_type: sf.fee_types?.fee_name, total_amount: sf.total_amount,
            paid_amount: sf.paid_amount, remaining_amount: sf.remaining_amount,
          }))}
          filename="fee-report"
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Card><CardContent className="p-4 text-center"><p className="text-xs text-muted-foreground">Total Collected ({MONTHS[parseInt(month)].label})</p><p className="text-2xl font-bold text-primary">{totalCollected}</p></CardContent></Card>
        <Card><CardContent className="p-4 text-center"><p className="text-xs text-muted-foreground">Total Outstanding</p><p className="text-2xl font-bold text-destructive">{totalOutstanding}</p></CardContent></Card>
      </div>

      {classWise.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="text-sm">Class-wise Collection</CardTitle></CardHeader>
          <Table>
            <TableHeader><TableRow><TableHead>Class</TableHead><TableHead>Amount Collected</TableHead></TableRow></TableHeader>
            <TableBody>
              {classWise.map((c, i) => (
                <TableRow key={i}><TableCell className="font-medium">{c.name}</TableCell><TableCell>{c.collected}</TableCell></TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle className="text-sm">Student-wise Due List</CardTitle></CardHeader>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Student</TableHead>
              <TableHead>Class</TableHead>
              <TableHead>Fee</TableHead>
              <TableHead>Total</TableHead>
              <TableHead>Paid</TableHead>
              <TableHead>Due</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {dueList.length === 0 ? (
              <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground">No outstanding dues</TableCell></TableRow>
            ) : dueList.map((sf: any) => (
              <TableRow key={sf.id}>
                <TableCell className="font-medium">{sf.students?.full_name}</TableCell>
                <TableCell>{sf.students?.classes?.name}</TableCell>
                <TableCell>{sf.fee_types?.fee_name}</TableCell>
                <TableCell>{sf.total_amount}</TableCell>
                <TableCell>{sf.paid_amount}</TableCell>
                <TableCell><Badge variant="destructive">{sf.remaining_amount}</Badge></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}

// ─── Main Page ───
export default function ReportsAnalytics() {
  const { user, role, signOut } = useAuth();
  const { settings } = useSchoolSettings();
  const navigate = useNavigate();
  const schoolName = settings?.school_name || "School ERP";

  return (
    <main className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <GraduationCap className="h-6 w-6 text-primary" />
            <h1 className="text-lg font-semibold text-foreground">{schoolName}</h1>
          </div>
          <div className="flex items-center gap-4">
            <Badge variant="default">{role}</Badge>
            <span className="text-sm text-muted-foreground">{user?.email}</span>
            <Button variant="ghost" size="icon" onClick={signOut}><LogOut className="h-4 w-4" /></Button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-6 py-8">
        <div className="flex items-center gap-3 mb-6">
          <Button variant="ghost" size="icon" onClick={() => navigate("/dashboard")}><ArrowLeft className="h-4 w-4" /></Button>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">Reports & Analytics</h2>
        </div>

        <SummaryCards />

        <Tabs defaultValue="attendance" className="mt-8">
          <TabsList className="mb-6">
            <TabsTrigger value="attendance">Attendance</TabsTrigger>
            <TabsTrigger value="exams">Exam Performance</TabsTrigger>
            <TabsTrigger value="financial">Financial</TabsTrigger>
          </TabsList>
          <TabsContent value="attendance"><AttendanceReports /></TabsContent>
          <TabsContent value="exams"><ExamPerformanceReports /></TabsContent>
          <TabsContent value="financial"><FinancialReports /></TabsContent>
        </Tabs>
      </div>
    </main>
  );
}
