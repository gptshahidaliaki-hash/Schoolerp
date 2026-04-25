import { useState, useEffect, useCallback, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useToast } from "@/hooks/use-toast";
import {
  ArrowLeft, Loader2, CalendarIcon, Save, ClipboardCheck, Users,
} from "lucide-react";
import { ExportButtons } from "@/components/ExportButtons";
import { useNavigate } from "react-router-dom";
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isWeekend } from "date-fns";
import { cn } from "@/lib/utils";

type StudentStatus = "present" | "absent" | "late";
type StaffStatus = "present" | "absent" | "leave";

interface ClassItem { id: string; name: string; }
interface SectionItem { id: string; name: string; class_id: string; }
interface StudentItem { id: string; full_name: string; }
interface StaffItem { user_id: string; full_name: string; email: string | null; }

interface StudentAttendanceRow {
  student_id: string;
  status: StudentStatus;
  id?: string;
}

interface StaffAttendanceRow {
  user_id: string;
  status: StaffStatus;
  id?: string;
}

const studentStatusOptions: { value: StudentStatus; label: string; color: string }[] = [
  { value: "present", label: "Present", color: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200" },
  { value: "absent", label: "Absent", color: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200" },
  { value: "late", label: "Late", color: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200" },
];

const staffStatusOptions: { value: StaffStatus; label: string; color: string }[] = [
  { value: "present", label: "Present", color: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200" },
  { value: "absent", label: "Absent", color: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200" },
  { value: "leave", label: "Leave", color: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200" },
];

export default function AttendanceManagement() {
  const { toast } = useToast();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [activeTab, setActiveTab] = useState("students");
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [sections, setSections] = useState<SectionItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Student attendance state
  const [selectedClass, setSelectedClass] = useState("");
  const [selectedSection, setSelectedSection] = useState("all");
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [students, setStudents] = useState<StudentItem[]>([]);
  const [studentAttendance, setStudentAttendance] = useState<Map<string, StudentAttendanceRow>>(new Map());
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [savingStudents, setSavingStudents] = useState(false);
  const [unsavedChanges, setUnsavedChanges] = useState(false);

  // Staff attendance state
  const [staffDate, setStaffDate] = useState<Date>(new Date());
  const [staff, setStaff] = useState<StaffItem[]>([]);
  const [staffAttendance, setStaffAttendance] = useState<Map<string, StaffAttendanceRow>>(new Map());
  const [loadingStaff, setLoadingStaff] = useState(false);
  const [savingStaff, setSavingStaff] = useState(false);

  // Monthly report
  const [reportMonth, setReportMonth] = useState<Date>(new Date());
  const [reportClass, setReportClass] = useState("");
  const [monthlyData, setMonthlyData] = useState<any[]>([]);
  const [loadingReport, setLoadingReport] = useState(false);

  // Staff monthly report
  const [staffReportMonth, setStaffReportMonth] = useState<Date>(new Date());
  const [staffMonthlyData, setStaffMonthlyData] = useState<any[]>([]);
  const [loadingStaffReport, setLoadingStaffReport] = useState(false);

  // Fetch classes and sections
  useEffect(() => {
    (async () => {
      setLoading(true);
      const [classRes, sectionRes] = await Promise.all([
        supabase.from("classes").select("id, name").order("name"),
        supabase.from("sections").select("id, name, class_id").order("name"),
      ]);
      setClasses(classRes.data ?? []);
      setSections(sectionRes.data ?? []);
      setLoading(false);
    })();
  }, []);

  const filteredSections = useMemo(
    () => sections.filter((s) => s.class_id === selectedClass),
    [sections, selectedClass]
  );

  // Fetch students and their attendance for selected class/section/date
  const fetchStudentAttendance = useCallback(async () => {
    if (!selectedClass) return;
    setLoadingStudents(true);
    try {
      let query = supabase.from("students").select("id, full_name").eq("class_id", selectedClass).order("full_name");
      if (selectedSection && selectedSection !== "all") {
        query = query.eq("section_id", selectedSection);
      }
      const { data: studentData } = await query;
      setStudents(studentData ?? []);

      const dateStr = format(selectedDate, "yyyy-MM-dd");
      const { data: attendanceData } = await supabase
        .from("attendance_students")
        .select("id, student_id, status")
        .eq("class_id", selectedClass)
        .eq("date", dateStr);

      const map = new Map<string, StudentAttendanceRow>();
      (attendanceData ?? []).forEach((a: any) => {
        map.set(a.student_id, { student_id: a.student_id, status: a.status, id: a.id });
      });
      // Default unmarked students to present
      (studentData ?? []).forEach((s) => {
        if (!map.has(s.id)) {
          map.set(s.id, { student_id: s.id, status: "present" });
        }
      });
      setStudentAttendance(map);
      setUnsavedChanges(false);
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setLoadingStudents(false);
    }
  }, [selectedClass, selectedSection, selectedDate, toast]);

  useEffect(() => {
    if (selectedClass) fetchStudentAttendance();
  }, [selectedClass, selectedSection, selectedDate, fetchStudentAttendance]);

  const updateStudentStatus = (studentId: string, status: StudentStatus) => {
    setStudentAttendance((prev) => {
      const next = new Map(prev);
      const existing = next.get(studentId);
      next.set(studentId, { ...existing!, status });
      return next;
    });
    setUnsavedChanges(true);
  };

  const markAllPresent = () => {
    setStudentAttendance((prev) => {
      const next = new Map(prev);
      students.forEach((s) => {
        const existing = next.get(s.id);
        next.set(s.id, { ...(existing ?? { student_id: s.id }), status: "present" });
      });
      return next;
    });
    setUnsavedChanges(true);
    toast({ title: "All marked present", description: "Click SAVE to confirm attendance." });
  };

  const sameAsYesterday = async () => {
    if (!selectedClass) return;
    // Safety: warn if today already has attendance records
    const dateStr = format(selectedDate, "yyyy-MM-dd");
    const { count: existingCount } = await supabase
      .from("attendance_students")
      .select("*", { count: "exact", head: true })
      .eq("class_id", selectedClass)
      .eq("date", dateStr);
    if ((existingCount ?? 0) > 0) {
      const ok = window.confirm(`Today already has ${existingCount} attendance record(s) for this class. Overwrite with yesterday's data? (You still need to click Save to commit.)`);
      if (!ok) return;
    }
    const yest = new Date(selectedDate);
    yest.setDate(yest.getDate() - 1);
    const yStr = format(yest, "yyyy-MM-dd");
    const { data, error } = await supabase
      .from("attendance_students")
      .select("student_id, status")
      .eq("class_id", selectedClass)
      .eq("date", yStr);
    if (error || !data || data.length === 0) {
      toast({ title: "No attendance found for yesterday", variant: "destructive" });
      return;
    }
    const yMap = new Map(data.map((d: any) => [d.student_id, d.status as StudentStatus]));
    setStudentAttendance((prev) => {
      const next = new Map(prev);
      students.forEach((s) => {
        const status = yMap.get(s.id) ?? "present";
        const existing = next.get(s.id);
        next.set(s.id, { ...(existing ?? { student_id: s.id }), status });
      });
      return next;
    });
    setUnsavedChanges(true);
    toast({ title: "Copied from yesterday", description: `${data.length} student records loaded. Click SAVE to confirm attendance.` });
  };

  const saveStudentAttendance = async () => {
    if (!user) return;
    setSavingStudents(true);
    try {
      const dateStr = format(selectedDate, "yyyy-MM-dd");
      const records = Array.from(studentAttendance.values()).map((a) => ({
        student_id: a.student_id,
        class_id: selectedClass,
        section_id: selectedSection && selectedSection !== "all" ? selectedSection : null,
        date: dateStr,
        status: a.status,
        marked_by: user.id,
      }));

      // Upsert using the unique constraint (student_id, date)
      const { error } = await supabase
        .from("attendance_students")
        .upsert(records, { onConflict: "student_id,date" });

      if (error) throw error;
      toast({ title: "Attendance saved successfully" });
      setUnsavedChanges(false);
      fetchStudentAttendance();
    } catch (err: any) {
      toast({ title: "Error saving", description: err.message, variant: "destructive" });
    } finally {
      setSavingStudents(false);
    }
  };

  // Staff attendance
  const fetchStaffAttendance = useCallback(async () => {
    setLoadingStaff(true);
    try {
      // Get teachers from profiles + user_roles
      const { data: roleData } = await supabase
        .from("user_roles")
        .select("user_id")
        .eq("role", "teacher");
      const teacherIds = (roleData ?? []).map((r: any) => r.user_id);

      if (teacherIds.length > 0) {
        const { data: profileData } = await supabase
          .from("profiles")
          .select("user_id, full_name, email")
          .in("user_id", teacherIds)
          .order("full_name");
        setStaff(profileData ?? []);
      } else {
        setStaff([]);
      }

      const dateStr = format(staffDate, "yyyy-MM-dd");
      const { data: attendanceData } = await supabase
        .from("attendance_staff")
        .select("id, user_id, status")
        .eq("date", dateStr);

      const map = new Map<string, StaffAttendanceRow>();
      (attendanceData ?? []).forEach((a: any) => {
        map.set(a.user_id, { user_id: a.user_id, status: a.status, id: a.id });
      });
      // Default to present
      teacherIds.forEach((uid: string) => {
        if (!map.has(uid)) {
          map.set(uid, { user_id: uid, status: "present" });
        }
      });
      setStaffAttendance(map);
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setLoadingStaff(false);
    }
  }, [staffDate, toast]);

  useEffect(() => {
    if (activeTab === "staff") fetchStaffAttendance();
  }, [activeTab, staffDate, fetchStaffAttendance]);

  const updateStaffStatus = (userId: string, status: StaffStatus) => {
    setStaffAttendance((prev) => {
      const next = new Map(prev);
      const existing = next.get(userId);
      next.set(userId, { ...existing!, status });
      return next;
    });
  };

  const saveStaffAttendance = async () => {
    if (!user) return;
    setSavingStaff(true);
    try {
      const dateStr = format(staffDate, "yyyy-MM-dd");
      const records = Array.from(staffAttendance.values()).map((a) => ({
        user_id: a.user_id,
        date: dateStr,
        status: a.status,
        marked_by: user.id,
      }));

      const { error } = await supabase
        .from("attendance_staff")
        .upsert(records, { onConflict: "user_id,date" });

      if (error) throw error;
      toast({ title: "Staff attendance saved" });
      fetchStaffAttendance();
    } catch (err: any) {
      toast({ title: "Error saving", description: err.message, variant: "destructive" });
    } finally {
      setSavingStaff(false);
    }
  };

  // Monthly student report
  const fetchMonthlyReport = useCallback(async () => {
    if (!reportClass) return;
    setLoadingReport(true);
    try {
      const start = format(startOfMonth(reportMonth), "yyyy-MM-dd");
      const end = format(endOfMonth(reportMonth), "yyyy-MM-dd");

      const [{ data: studentData }, { data: attendanceData }] = await Promise.all([
        supabase.from("students").select("id, full_name").eq("class_id", reportClass).order("full_name"),
        supabase.from("attendance_students").select("student_id, date, status").eq("class_id", reportClass).gte("date", start).lte("date", end),
      ]);

      const attendanceMap = new Map<string, Map<string, string>>();
      (attendanceData ?? []).forEach((a: any) => {
        if (!attendanceMap.has(a.student_id)) attendanceMap.set(a.student_id, new Map());
        attendanceMap.get(a.student_id)!.set(a.date, a.status);
      });

      const days = eachDayOfInterval({ start: startOfMonth(reportMonth), end: endOfMonth(reportMonth) })
        .filter((d) => !isWeekend(d));

      const report = (studentData ?? []).map((s: any) => {
        const records = attendanceMap.get(s.id) ?? new Map();
        let present = 0, absent = 0, late = 0;
        records.forEach((status) => {
          if (status === "present") present++;
          else if (status === "absent") absent++;
          else if (status === "late") late++;
        });
        return { ...s, present, absent, late, total: days.length };
      });

      setMonthlyData(report);
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setLoadingReport(false);
    }
  }, [reportClass, reportMonth, toast]);

  useEffect(() => {
    if (activeTab === "student-report" && reportClass) fetchMonthlyReport();
  }, [activeTab, reportClass, reportMonth, fetchMonthlyReport]);

  // Monthly staff report
  const fetchStaffMonthlyReport = useCallback(async () => {
    setLoadingStaffReport(true);
    try {
      const start = format(startOfMonth(staffReportMonth), "yyyy-MM-dd");
      const end = format(endOfMonth(staffReportMonth), "yyyy-MM-dd");

      const { data: roleData } = await supabase.from("user_roles").select("user_id").eq("role", "teacher");
      const teacherIds = (roleData ?? []).map((r: any) => r.user_id);

      const [{ data: profileData }, { data: attendanceData }] = await Promise.all([
        supabase.from("profiles").select("user_id, full_name").in("user_id", teacherIds).order("full_name"),
        supabase.from("attendance_staff").select("user_id, date, status").gte("date", start).lte("date", end),
      ]);

      const attendanceMap = new Map<string, Map<string, string>>();
      (attendanceData ?? []).forEach((a: any) => {
        if (!attendanceMap.has(a.user_id)) attendanceMap.set(a.user_id, new Map());
        attendanceMap.get(a.user_id)!.set(a.date, a.status);
      });

      const days = eachDayOfInterval({ start: startOfMonth(staffReportMonth), end: endOfMonth(staffReportMonth) })
        .filter((d) => !isWeekend(d));

      const report = (profileData ?? []).map((p: any) => {
        const records = attendanceMap.get(p.user_id) ?? new Map();
        let present = 0, absent = 0, leave = 0;
        records.forEach((status) => {
          if (status === "present") present++;
          else if (status === "absent") absent++;
          else if (status === "leave") leave++;
        });
        return { ...p, present, absent, leave, total: days.length };
      });

      setStaffMonthlyData(report);
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setLoadingStaffReport(false);
    }
  }, [staffReportMonth, toast]);

  useEffect(() => {
    if (activeTab === "staff-report") fetchStaffMonthlyReport();
  }, [activeTab, staffReportMonth, fetchStaffMonthlyReport]);

  const DatePicker = ({ date, onSelect }: { date: Date; onSelect: (d: Date) => void }) => (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" className="w-[200px] justify-start text-left font-normal">
          <CalendarIcon className="mr-2 h-4 w-4" />
          {format(date, "PPP")}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0">
        <Calendar mode="single" selected={date} onSelect={(d) => d && onSelect(d)} initialFocus />
      </PopoverContent>
    </Popover>
  );

  const MonthPicker = ({ date, onSelect }: { date: Date; onSelect: (d: Date) => void }) => (
    <div className="flex items-center gap-2">
      <Input
        type="month"
        value={format(date, "yyyy-MM")}
        onChange={(e) => {
          const [y, m] = e.target.value.split("-").map(Number);
          onSelect(new Date(y, m - 1, 1));
        }}
        className="w-[180px]"
      />
    </div>
  );

  const StatusBadge = ({ status, options }: { status: string; options: { value: string; label: string; color: string }[] }) => {
    const opt = options.find((o) => o.value === status);
    return <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium", opt?.color)}>{opt?.label ?? status}</span>;
  };

  const attendanceSummary = useMemo(() => {
    let present = 0, absent = 0, late = 0;
    studentAttendance.forEach((a) => {
      if (a.status === "present") present++;
      else if (a.status === "absent") absent++;
      else if (a.status === "late") late++;
    });
    return { present, absent, late, total: studentAttendance.size };
  }, [studentAttendance]);

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => navigate("/dashboard")}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <ClipboardCheck className="h-5 w-5 text-primary" />
            <h1 className="text-lg font-semibold text-foreground">Attendance Management</h1>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-6 py-8">
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="mb-6">
            <TabsTrigger value="students">Student Attendance</TabsTrigger>
            <TabsTrigger value="staff">Staff Attendance</TabsTrigger>
            <TabsTrigger value="student-report">Student Report</TabsTrigger>
            <TabsTrigger value="staff-report">Staff Report</TabsTrigger>
          </TabsList>

          {/* Student Attendance Tab */}
          <TabsContent value="students" className="space-y-6">
            <Card>
              <CardContent className="pt-6">
                <div className="flex flex-wrap items-end gap-4">
                  <div className="space-y-2">
                    <Label>Class *</Label>
                    <Select value={selectedClass} onValueChange={(v) => { setSelectedClass(v); setSelectedSection("all"); }}>
                      <SelectTrigger className="w-[180px]"><SelectValue placeholder="Select class" /></SelectTrigger>
                      <SelectContent>
                        {classes.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Section</Label>
                    <Select value={selectedSection} onValueChange={setSelectedSection}>
                      <SelectTrigger className="w-[180px]"><SelectValue placeholder="All sections" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Sections</SelectItem>
                        {filteredSections.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Date</Label>
                    <DatePicker date={selectedDate} onSelect={setSelectedDate} />
                  </div>
                </div>
              </CardContent>
            </Card>

            {selectedClass && (
              <>
                {/* Summary cards */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <Card><CardContent className="pt-4 text-center"><p className="text-2xl font-bold text-foreground">{attendanceSummary.total}</p><p className="text-xs text-muted-foreground">Total</p></CardContent></Card>
                  <Card><CardContent className="pt-4 text-center"><p className="text-2xl font-bold text-green-600">{attendanceSummary.present}</p><p className="text-xs text-muted-foreground">Present</p></CardContent></Card>
                  <Card><CardContent className="pt-4 text-center"><p className="text-2xl font-bold text-red-600">{attendanceSummary.absent}</p><p className="text-xs text-muted-foreground">Absent</p></CardContent></Card>
                  <Card><CardContent className="pt-4 text-center"><p className="text-2xl font-bold text-yellow-600">{attendanceSummary.late}</p><p className="text-xs text-muted-foreground">Late</p></CardContent></Card>
                </div>

                <Card>
                  <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <CardTitle className="text-base">Mark Attendance — {format(selectedDate, "PPP")}</CardTitle>
                    <div className="flex flex-wrap gap-2">
                      <Button variant="outline" size="sm" onClick={markAllPresent} disabled={students.length === 0}>
                        ✓ All Present
                      </Button>
                      <Button variant="outline" size="sm" onClick={sameAsYesterday} disabled={students.length === 0}>
                        Same as Yesterday
                      </Button>
                      <Button
                        onClick={saveStudentAttendance}
                        disabled={savingStudents || students.length === 0}
                        className={cn(unsavedChanges && "ring-2 ring-primary ring-offset-2 animate-pulse")}
                      >
                        {savingStudents ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                        Save
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent>
                    {unsavedChanges && students.length > 0 && (
                      <div className="mb-4 rounded-md border border-yellow-300/60 bg-yellow-50 dark:bg-yellow-950/30 px-3 py-2 text-sm text-yellow-900 dark:text-yellow-200 flex items-center gap-2">
                        <Save className="h-4 w-4" />
                        Click <strong>SAVE</strong> to confirm attendance.
                      </div>
                    )}
                    {loadingStudents ? (
                      <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
                    ) : students.length === 0 ? (
                      <div className="text-center py-8 space-y-3">
                        <p className="text-sm text-muted-foreground">No students added to this class yet.</p>
                        <Button size="sm" variant="outline" onClick={() => navigate("/students")}>Add Student</Button>
                      </div>
                    ) : (
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="w-12">#</TableHead>
                            <TableHead>Student Name</TableHead>
                            <TableHead className="text-right">Status</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {students.map((s, i) => {
                            const att = studentAttendance.get(s.id);
                            return (
                              <TableRow key={s.id}>
                                <TableCell className="text-muted-foreground">{i + 1}</TableCell>
                                <TableCell className="font-medium">{s.full_name}</TableCell>
                                <TableCell className="text-right">
                                  <div className="flex justify-end gap-1">
                                    {studentStatusOptions.map((opt) => {
                                      const active = att?.status === opt.value;
                                      const activeTone =
                                        opt.value === "present" ? "bg-green-600 hover:bg-green-700 text-white border-green-600"
                                        : opt.value === "absent" ? "bg-red-600 hover:bg-red-700 text-white border-red-600"
                                        : "bg-yellow-500 hover:bg-yellow-600 text-white border-yellow-500";
                                      return (
                                        <Button
                                          key={opt.value}
                                          variant={active ? "default" : "outline"}
                                          size="sm"
                                          className={cn("text-xs h-7 px-2.5", active && activeTone)}
                                          onClick={() => updateStudentStatus(s.id, opt.value)}
                                        >
                                          {opt.label}
                                        </Button>
                                      );
                                    })}
                                  </div>
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    )}
                  </CardContent>
                </Card>
              </>
            )}
          </TabsContent>

          {/* Staff Attendance Tab */}
          <TabsContent value="staff" className="space-y-6">
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-end gap-4">
                  <div className="space-y-2">
                    <Label>Date</Label>
                    <DatePicker date={staffDate} onSelect={setStaffDate} />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-base">Staff Attendance — {format(staffDate, "PPP")}</CardTitle>
                <Button onClick={saveStaffAttendance} disabled={savingStaff || staff.length === 0}>
                  {savingStaff ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                  Save
                </Button>
              </CardHeader>
              <CardContent>
                {loadingStaff ? (
                  <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
                ) : staff.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-8">No staff members found.</p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-12">#</TableHead>
                        <TableHead>Name</TableHead>
                        <TableHead>Email</TableHead>
                        <TableHead className="text-right">Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {staff.map((s, i) => {
                        const att = staffAttendance.get(s.user_id);
                        return (
                          <TableRow key={s.user_id}>
                            <TableCell className="text-muted-foreground">{i + 1}</TableCell>
                            <TableCell className="font-medium">{s.full_name}</TableCell>
                            <TableCell className="text-muted-foreground">{s.email}</TableCell>
                            <TableCell className="text-right">
                              <div className="flex justify-end gap-1">
                                {staffStatusOptions.map((opt) => (
                                  <Button
                                    key={opt.value}
                                    variant={att?.status === opt.value ? "default" : "outline"}
                                    size="sm"
                                    className="text-xs h-7 px-2.5"
                                    onClick={() => updateStaffStatus(s.user_id, opt.value)}
                                  >
                                    {opt.label}
                                  </Button>
                                ))}
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Student Monthly Report */}
          <TabsContent value="student-report" className="space-y-6">
            <Card>
              <CardContent className="pt-6">
                <div className="flex flex-wrap items-end gap-4">
                  <div className="space-y-2">
                    <Label>Class</Label>
                    <Select value={reportClass} onValueChange={setReportClass}>
                      <SelectTrigger className="w-[180px]"><SelectValue placeholder="Select class" /></SelectTrigger>
                      <SelectContent>
                        {classes.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Month</Label>
                    <MonthPicker date={reportMonth} onSelect={setReportMonth} />
                  </div>
                </div>
              </CardContent>
            </Card>

            {reportClass && (
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle className="text-base">Monthly Attendance — {format(reportMonth, "MMMM yyyy")}</CardTitle>
                  <ExportButtons
                    data={monthlyData.map((s) => {
                      const pct = s.total > 0 ? Math.round(((s.present + s.late) / s.total) * 100) : 0;
                      return {
                        student_name: s.full_name,
                        class: classes.find((c) => c.id === reportClass)?.name || "",
                        month: format(reportMonth, "MMMM yyyy"),
                        present_count: s.present,
                        absent_count: s.absent,
                        late_count: s.late,
                        attendance_percentage: `${pct}%`,
                      };
                    })}
                    filename="attendance-report"
                  />
                </CardHeader>
                <CardContent>
                  {loadingReport ? (
                    <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
                  ) : monthlyData.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-8">No data found.</p>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>#</TableHead>
                          <TableHead>Student</TableHead>
                          <TableHead className="text-center">Present</TableHead>
                          <TableHead className="text-center">Absent</TableHead>
                          <TableHead className="text-center">Late</TableHead>
                          <TableHead className="text-center">Working Days</TableHead>
                          <TableHead className="text-center">%</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {monthlyData.map((s, i) => {
                          const pct = s.total > 0 ? Math.round(((s.present + s.late) / s.total) * 100) : 0;
                          return (
                            <TableRow key={s.id}>
                              <TableCell className="text-muted-foreground">{i + 1}</TableCell>
                              <TableCell className="font-medium">{s.full_name}</TableCell>
                              <TableCell className="text-center text-green-600 font-medium">{s.present}</TableCell>
                              <TableCell className="text-center text-red-600 font-medium">{s.absent}</TableCell>
                              <TableCell className="text-center text-yellow-600 font-medium">{s.late}</TableCell>
                              <TableCell className="text-center">{s.total}</TableCell>
                              <TableCell className="text-center">
                                <Badge variant={pct >= 75 ? "default" : "destructive"}>{pct}%</Badge>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Staff Monthly Report */}
          <TabsContent value="staff-report" className="space-y-6">
            <Card>
              <CardContent className="pt-6">
                <div className="space-y-2">
                  <Label>Month</Label>
                  <MonthPicker date={staffReportMonth} onSelect={setStaffReportMonth} />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Staff Monthly Attendance — {format(staffReportMonth, "MMMM yyyy")}</CardTitle>
              </CardHeader>
              <CardContent>
                {loadingStaffReport ? (
                  <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
                ) : staffMonthlyData.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-8">No data found.</p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>#</TableHead>
                        <TableHead>Staff</TableHead>
                        <TableHead className="text-center">Present</TableHead>
                        <TableHead className="text-center">Absent</TableHead>
                        <TableHead className="text-center">Leave</TableHead>
                        <TableHead className="text-center">Working Days</TableHead>
                        <TableHead className="text-center">%</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {staffMonthlyData.map((s, i) => {
                        const pct = s.total > 0 ? Math.round((s.present / s.total) * 100) : 0;
                        return (
                          <TableRow key={s.user_id}>
                            <TableCell className="text-muted-foreground">{i + 1}</TableCell>
                            <TableCell className="font-medium">{s.full_name}</TableCell>
                            <TableCell className="text-center text-green-600 font-medium">{s.present}</TableCell>
                            <TableCell className="text-center text-red-600 font-medium">{s.absent}</TableCell>
                            <TableCell className="text-center text-blue-600 font-medium">{s.leave}</TableCell>
                            <TableCell className="text-center">{s.total}</TableCell>
                            <TableCell className="text-center">
                              <Badge variant={pct >= 75 ? "default" : "destructive"}>{pct}%</Badge>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </main>
  );
}
