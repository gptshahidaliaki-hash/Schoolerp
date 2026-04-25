import { useState, useMemo } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useSchoolSettings } from "@/hooks/useSchoolSettings";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { GraduationCap, LogOut, Users, CalendarCheck, FileText, DollarSign } from "lucide-react";
import { format } from "date-fns";

export default function ParentPortal() {
  const { user, signOut } = useAuth();
  const { settings } = useSchoolSettings();
  const [selectedChildId, setSelectedChildId] = useState<string>("");
  const [attendanceMonth, setAttendanceMonth] = useState(() => format(new Date(), "yyyy-MM"));

  // Fetch children linked to this parent
  const { data: children = [] } = useQuery({
    queryKey: ["parent-children", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("students")
        .select("id, full_name, gender, class_id, section_id, classes:class_id(name), sections:section_id(name)")
        .eq("parent_id", user!.id);
      return data ?? [];
    },
    enabled: !!user,
  });

  const activeChildId = selectedChildId || children[0]?.id || "";
  const activeChild = children.find((c: any) => c.id === activeChildId);

  // Attendance
  const { data: attendance = [] } = useQuery({
    queryKey: ["parent-attendance", activeChildId, attendanceMonth],
    queryFn: async () => {
      const start = `${attendanceMonth}-01`;
      const endDate = new Date(Number(attendanceMonth.split("-")[0]), Number(attendanceMonth.split("-")[1]), 0);
      const end = format(endDate, "yyyy-MM-dd");
      const { data } = await supabase
        .from("attendance_students")
        .select("date, status")
        .eq("student_id", activeChildId)
        .gte("date", start)
        .lte("date", end);
      return data ?? [];
    },
    enabled: !!activeChildId,
  });

  const attendanceSummary = useMemo(() => {
    const total = attendance.length;
    const present = attendance.filter((a: any) => a.status === "present").length;
    const absent = attendance.filter((a: any) => a.status === "absent").length;
    const late = attendance.filter((a: any) => a.status === "late").length;
    const pct = total > 0 ? ((present + late) / total * 100).toFixed(1) : "0";
    return { total, present, absent, late, pct };
  }, [attendance]);

  // Exams & marks
  const { data: marks = [] } = useQuery({
    queryKey: ["parent-marks", activeChildId],
    queryFn: async () => {
      const { data } = await supabase
        .from("marks")
        .select("id, marks_obtained, max_marks, percentage, grade, exam_id, subject_id, exams:exam_id(exam_name, academic_year), subjects:subject_id(name)")
        .eq("student_id", activeChildId);
      return data ?? [];
    },
    enabled: !!activeChildId,
  });

  const examGroups = useMemo(() => {
    const map = new Map<string, { exam: any; marks: any[] }>();
    marks.forEach((m: any) => {
      if (!map.has(m.exam_id)) map.set(m.exam_id, { exam: m.exams, marks: [] });
      map.get(m.exam_id)!.marks.push(m);
    });
    return Array.from(map.values());
  }, [marks]);

  // Fees
  const { data: fees = [] } = useQuery({
    queryKey: ["parent-fees", activeChildId],
    queryFn: async () => {
      const { data } = await supabase
        .from("student_fees")
        .select("id, total_amount, paid_amount, remaining_amount, fee_type_id, fee_types:fee_type_id(fee_name, frequency)")
        .eq("student_id", activeChildId);
      return data ?? [];
    },
    enabled: !!activeChildId,
  });

  const { data: payments = [] } = useQuery({
    queryKey: ["parent-payments", activeChildId],
    queryFn: async () => {
      const { data } = await supabase
        .from("payments")
        .select("id, amount_paid, payment_date, payment_method, fee_types:fee_type_id(fee_name)")
        .eq("student_id", activeChildId)
        .order("payment_date", { ascending: false });
      return data ?? [];
    },
    enabled: !!activeChildId,
  });

  const feeSummary = useMemo(() => {
    const total = fees.reduce((s: number, f: any) => s + Number(f.total_amount), 0);
    const paid = fees.reduce((s: number, f: any) => s + Number(f.paid_amount), 0);
    return { total, paid, remaining: total - paid };
  }, [fees]);

  const months = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(new Date().getFullYear(), i, 1);
    return { value: format(d, "yyyy-MM"), label: format(d, "MMMM yyyy") };
  });

  return (
    <main className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <GraduationCap className="h-6 w-6 text-primary" />
            <h1 className="text-lg font-semibold text-foreground">{settings?.school_name || "School ERP"}</h1>
          </div>
          <div className="flex items-center gap-4">
            <Badge variant="outline">Parent</Badge>
            <span className="text-sm text-muted-foreground">{user?.email}</span>
            <Button variant="ghost" size="icon" onClick={signOut}><LogOut className="h-4 w-4" /></Button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-6 py-8 space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold tracking-tight text-foreground">Parent Portal</h2>
          {children.length > 1 && (
            <Select value={activeChildId} onValueChange={setSelectedChildId}>
              <SelectTrigger className="w-[220px]"><SelectValue placeholder="Select child" /></SelectTrigger>
              <SelectContent>
                {children.map((c: any) => (
                  <SelectItem key={c.id} value={c.id}>{c.full_name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>

        {children.length === 0 ? (
          <Card><CardContent className="p-6 text-center text-muted-foreground">No children linked to your account. Please contact the school administrator.</CardContent></Card>
        ) : (
          <>
            {/* Summary Cards */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <SummaryCard icon={Users} label="Child" value={activeChild?.full_name ?? "—"} />
              <SummaryCard icon={CalendarCheck} label="Attendance %" value={`${attendanceSummary.pct}%`} />
              <SummaryCard icon={FileText} label="Exams Taken" value={String(examGroups.length)} />
              <SummaryCard icon={DollarSign} label="Balance Due" value={`${feeSummary.remaining.toLocaleString()}`} />
            </div>

            {(feeSummary.remaining > 0 || (attendance.length > 0 && Number(attendanceSummary.pct) < 75)) && (
              <Card className="border-amber-300/50 bg-amber-50 dark:bg-amber-950/30">
                <CardContent className="p-4 space-y-1.5 text-sm">
                  <p className="font-semibold text-foreground">Important updates</p>
                  {feeSummary.remaining > 0 && (
                    <p className="text-foreground">💰 Pending fees: <strong>{feeSummary.remaining.toLocaleString()}</strong> — please clear at the earliest.</p>
                  )}
                  {attendance.length > 0 && Number(attendanceSummary.pct) < 75 && (
                    <p className="text-foreground">📉 Low attendance this month: <strong>{attendanceSummary.pct}%</strong>. Encourage regular school visits.</p>
                  )}
                </CardContent>
              </Card>
            )}

            <Tabs defaultValue="attendance">
              <TabsList className="grid w-full grid-cols-4">
                <TabsTrigger value="attendance">Attendance</TabsTrigger>
                <TabsTrigger value="exams">Exam Results</TabsTrigger>
                <TabsTrigger value="fees">Fees</TabsTrigger>
                <TabsTrigger value="children">Children</TabsTrigger>
              </TabsList>

              {/* Attendance */}
              <TabsContent value="attendance" className="space-y-4">
                <div className="flex items-center gap-4">
                  <Select value={attendanceMonth} onValueChange={setAttendanceMonth}>
                    <SelectTrigger className="w-[200px]"><SelectValue /></SelectTrigger>
                    <SelectContent>{months.map(m => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="grid gap-4 sm:grid-cols-4">
                  <MiniCard label="Total Days" value={attendanceSummary.total} />
                  <MiniCard label="Present" value={attendanceSummary.present} />
                  <MiniCard label="Absent" value={attendanceSummary.absent} />
                  <MiniCard label="Late" value={attendanceSummary.late} />
                </div>
                {attendance.length > 0 && (
                  <Table>
                    <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
                    <TableBody>
                      {attendance.map((a: any, i: number) => (
                        <TableRow key={i}>
                          <TableCell>{a.date}</TableCell>
                          <TableCell><Badge variant={a.status === "present" ? "default" : a.status === "late" ? "secondary" : "destructive"}>{a.status}</Badge></TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </TabsContent>

              {/* Exam Results */}
              <TabsContent value="exams" className="space-y-6">
                {examGroups.length === 0 ? (
                  <p className="text-muted-foreground text-center py-8">No exam results available.</p>
                ) : examGroups.map((eg, idx) => {
                  const total = eg.marks.reduce((s: number, m: any) => s + Number(m.marks_obtained), 0);
                  const max = eg.marks.reduce((s: number, m: any) => s + Number(m.max_marks), 0);
                  const pct = max > 0 ? (total / max * 100).toFixed(1) : "0";
                  return (
                    <Card key={idx}>
                      <CardHeader>
                        <CardTitle className="text-base">{eg.exam?.exam_name}</CardTitle>
                        <CardDescription>{eg.exam?.academic_year}</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <Table>
                          <TableHeader><TableRow><TableHead>Subject</TableHead><TableHead>Marks</TableHead><TableHead>Max</TableHead><TableHead>%</TableHead><TableHead>Grade</TableHead></TableRow></TableHeader>
                          <TableBody>
                            {eg.marks.map((m: any) => (
                              <TableRow key={m.id}>
                                <TableCell>{(m.subjects as any)?.name}</TableCell>
                                <TableCell>{m.marks_obtained}</TableCell>
                                <TableCell>{m.max_marks}</TableCell>
                                <TableCell>{m.percentage ?? (Number(m.max_marks) > 0 ? (Number(m.marks_obtained)/Number(m.max_marks)*100).toFixed(1) : "—")}%</TableCell>
                                <TableCell>{m.grade || "—"}</TableCell>
                              </TableRow>
                            ))}
                            <TableRow className="font-semibold">
                              <TableCell>Total</TableCell>
                              <TableCell>{total}</TableCell>
                              <TableCell>{max}</TableCell>
                              <TableCell>{pct}%</TableCell>
                              <TableCell />
                            </TableRow>
                          </TableBody>
                        </Table>
                      </CardContent>
                    </Card>
                  );
                })}
              </TabsContent>

              {/* Fees */}
              <TabsContent value="fees" className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-3">
                  <MiniCard label="Total Fees" value={feeSummary.total.toLocaleString()} />
                  <MiniCard label="Paid" value={feeSummary.paid.toLocaleString()} />
                  <MiniCard label="Remaining" value={feeSummary.remaining.toLocaleString()} />
                </div>
                <Card>
                  <CardHeader><CardTitle className="text-base">Fee Breakdown</CardTitle></CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader><TableRow><TableHead>Fee</TableHead><TableHead>Frequency</TableHead><TableHead>Total</TableHead><TableHead>Paid</TableHead><TableHead>Remaining</TableHead></TableRow></TableHeader>
                      <TableBody>
                        {fees.map((f: any) => (
                          <TableRow key={f.id}>
                            <TableCell>{(f.fee_types as any)?.fee_name}</TableCell>
                            <TableCell><Badge variant="outline">{(f.fee_types as any)?.frequency}</Badge></TableCell>
                            <TableCell>{Number(f.total_amount).toLocaleString()}</TableCell>
                            <TableCell>{Number(f.paid_amount).toLocaleString()}</TableCell>
                            <TableCell>{Number(f.remaining_amount ?? (f.total_amount - f.paid_amount)).toLocaleString()}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader><CardTitle className="text-base">Payment History</CardTitle></CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Fee</TableHead><TableHead>Amount</TableHead><TableHead>Method</TableHead></TableRow></TableHeader>
                      <TableBody>
                        {payments.map((p: any) => (
                          <TableRow key={p.id}>
                            <TableCell>{p.payment_date}</TableCell>
                            <TableCell>{(p.fee_types as any)?.fee_name}</TableCell>
                            <TableCell>{Number(p.amount_paid).toLocaleString()}</TableCell>
                            <TableCell><Badge variant="outline">{p.payment_method}</Badge></TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* Children List */}
              <TabsContent value="children">
                <Table>
                  <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Gender</TableHead><TableHead>Class</TableHead><TableHead>Section</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {children.map((c: any) => (
                      <TableRow key={c.id} className={c.id === activeChildId ? "bg-muted/50" : ""} onClick={() => setSelectedChildId(c.id)} style={{ cursor: "pointer" }}>
                        <TableCell className="font-medium">{c.full_name}</TableCell>
                        <TableCell>{c.gender}</TableCell>
                        <TableCell>{(c.classes as any)?.name ?? "—"}</TableCell>
                        <TableCell>{(c.sections as any)?.name ?? "—"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TabsContent>
            </Tabs>
          </>
        )}
      </div>
    </main>
  );
}

function SummaryCard({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: string }) {
  return (
    <Card>
      <CardContent className="flex items-center gap-4 p-6">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
          <Icon className="h-5 w-5 text-primary" />
        </div>
        <div>
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="text-lg font-semibold text-foreground">{value}</p>
        </div>
      </CardContent>
    </Card>
  );
}

function MiniCard({ label, value }: { label: string; value: string | number }) {
  return (
    <Card>
      <CardContent className="p-4 text-center">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="text-xl font-bold text-foreground">{String(value)}</p>
      </CardContent>
    </Card>
  );
}
