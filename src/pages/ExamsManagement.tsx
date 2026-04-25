import { useState, useEffect, useCallback, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useSchoolSettings } from "@/hooks/useSchoolSettings";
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
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import {
  ArrowLeft, Plus, Pencil, Trash2, Loader2, Save, FileText, ClipboardList, Award,
} from "lucide-react";
import { ExportButtons } from "@/components/ExportButtons";
import { useNavigate } from "react-router-dom";
import { format } from "date-fns";

interface ClassItem { id: string; name: string; }
interface SubjectItem { id: string; name: string; class_id: string; }
interface ExamItem {
  id: string; exam_name: string; class_id: string; academic_year: string;
  start_date: string | null; end_date: string | null; created_at: string;
}
interface StudentItem { id: string; full_name: string; }
interface MarkRow {
  student_id: string; subject_id: string; marks_obtained: number;
  max_marks: number; id?: string;
}

function calcGrade(pct: number): string {
  if (pct >= 90) return "A+";
  if (pct >= 80) return "A";
  if (pct >= 70) return "B";
  if (pct >= 60) return "C";
  if (pct >= 50) return "D";
  return "F";
}

export default function ExamsManagement() {
  const { toast } = useToast();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { settings } = useSchoolSettings();

  const [activeTab, setActiveTab] = useState("exams");
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [exams, setExams] = useState<ExamItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Exam form
  const [examDialogOpen, setExamDialogOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<ExamItem | null>(null);
  const [examName, setExamName] = useState("");
  const [examClassId, setExamClassId] = useState("");
  const [examAcademicYear, setExamAcademicYear] = useState(settings?.academic_year || "2025-2026");
  const [examStartDate, setExamStartDate] = useState("");
  const [examEndDate, setExamEndDate] = useState("");
  const [saving, setSaving] = useState(false);

  // Delete
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; label: string } | null>(null);

  // Marks entry state
  const [marksExamId, setMarksExamId] = useState("");
  const [marksSubjectId, setMarksSubjectId] = useState("");
  const [marksStudents, setMarksStudents] = useState<StudentItem[]>([]);
  const [marksData, setMarksData] = useState<Map<string, MarkRow>>(new Map());
  const [loadingMarks, setLoadingMarks] = useState(false);
  const [savingMarks, setSavingMarks] = useState(false);
  const [marksMaxMarks, setMarksMaxMarks] = useState(100);

  // Results state
  const [resultExamId, setResultExamId] = useState("");
  const [resultData, setResultData] = useState<any[]>([]);
  const [loadingResults, setLoadingResults] = useState(false);

  // Student result history
  const [historyStudentId, setHistoryStudentId] = useState("");
  const [historyData, setHistoryData] = useState<any[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [allStudents, setAllStudents] = useState<StudentItem[]>([]);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    const [classRes, subjectRes, examRes, studentRes] = await Promise.all([
      supabase.from("classes").select("id, name").order("name"),
      supabase.from("subjects").select("id, name, class_id").order("name"),
      supabase.from("exams").select("*").order("created_at", { ascending: false }),
      supabase.from("students").select("id, full_name").order("full_name"),
    ]);
    setClasses(classRes.data ?? []);
    setSubjects(subjectRes.data ?? []);
    setExams(examRes.data ?? []);
    setAllStudents(studentRes.data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const selectedExam = useMemo(() => exams.find((e) => e.id === marksExamId), [exams, marksExamId]);
  const resultExam = useMemo(() => exams.find((e) => e.id === resultExamId), [exams, resultExamId]);

  const subjectsForExamClass = useMemo(() => {
    const exam = selectedExam;
    if (!exam) return [];
    return subjects.filter((s) => s.class_id === exam.class_id);
  }, [selectedExam, subjects]);

  const resultSubjects = useMemo(() => {
    if (!resultExam) return [];
    return subjects.filter((s) => s.class_id === resultExam.class_id);
  }, [resultExam, subjects]);

  // ---- Exam CRUD ----
  const openCreateExam = () => {
    setEditingExam(null);
    setExamName("");
    setExamClassId(classes[0]?.id ?? "");
    setExamAcademicYear(settings?.academic_year || "2025-2026");
    setExamStartDate("");
    setExamEndDate("");
    setExamDialogOpen(true);
  };

  const openEditExam = (e: ExamItem) => {
    setEditingExam(e);
    setExamName(e.exam_name);
    setExamClassId(e.class_id);
    setExamAcademicYear(e.academic_year);
    setExamStartDate(e.start_date ?? "");
    setExamEndDate(e.end_date ?? "");
    setExamDialogOpen(true);
  };

  const handleSaveExam = async () => {
    if (!examName.trim() || !examClassId) {
      toast({ title: "Exam name and class are required", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const payload = {
        exam_name: examName.trim(),
        class_id: examClassId,
        academic_year: examAcademicYear,
        start_date: examStartDate || null,
        end_date: examEndDate || null,
      };
      if (editingExam) {
        const { error } = await supabase.from("exams").update(payload).eq("id", editingExam.id);
        if (error) throw error;
        toast({ title: "Exam updated" });
      } else {
        const { error } = await supabase.from("exams").insert(payload);
        if (error) throw error;
        toast({ title: "Exam created" });
      }
      setExamDialogOpen(false);
      fetchAll();
    } catch (err: any) {
      toast({ title: "Error", description: "Failed to save exam. Please try again.", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteExam = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      const { error } = await supabase.from("exams").delete().eq("id", deleteTarget.id);
      if (error) throw error;
      toast({ title: "Exam deleted" });
      setDeleteTarget(null);
      fetchAll();
    } catch (err: any) {
      toast({ title: "Error", description: "Failed to delete exam.", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  // ---- Marks Entry ----
  const fetchMarksForSubject = useCallback(async () => {
    if (!marksExamId || !marksSubjectId) return;
    const exam = exams.find((e) => e.id === marksExamId);
    if (!exam) return;
    setLoadingMarks(true);
    try {
      const [{ data: studentData }, { data: marksRes }] = await Promise.all([
        supabase.from("students").select("id, full_name").eq("class_id", exam.class_id).order("full_name"),
        supabase.from("marks").select("id, student_id, subject_id, marks_obtained, max_marks")
          .eq("exam_id", marksExamId).eq("subject_id", marksSubjectId),
      ]);
      setMarksStudents(studentData ?? []);

      const map = new Map<string, MarkRow>();
      (marksRes ?? []).forEach((m: any) => {
        map.set(m.student_id, {
          student_id: m.student_id, subject_id: m.subject_id,
          marks_obtained: m.marks_obtained, max_marks: m.max_marks, id: m.id,
        });
      });
      // Set max marks from first existing record or default
      if (marksRes && marksRes.length > 0) {
        setMarksMaxMarks(marksRes[0].max_marks);
      }
      // Default unmarked students
      (studentData ?? []).forEach((s) => {
        if (!map.has(s.id)) {
          map.set(s.id, { student_id: s.id, subject_id: marksSubjectId, marks_obtained: 0, max_marks: marksMaxMarks });
        }
      });
      setMarksData(map);
    } catch (err: any) {
      toast({ title: "Error loading marks", variant: "destructive" });
    } finally {
      setLoadingMarks(false);
    }
  }, [marksExamId, marksSubjectId, exams, marksMaxMarks, toast]);

  useEffect(() => {
    if (marksExamId && marksSubjectId) fetchMarksForSubject();
  }, [marksExamId, marksSubjectId, fetchMarksForSubject]);

  const updateMark = (studentId: string, value: number) => {
    setMarksData((prev) => {
      const next = new Map(prev);
      const existing = next.get(studentId);
      if (existing) {
        next.set(studentId, { ...existing, marks_obtained: value, max_marks: marksMaxMarks });
      }
      return next;
    });
  };

  const saveMarks = async () => {
    if (!user) return;
    setSavingMarks(true);
    try {
      const records = Array.from(marksData.values()).map((m) => ({
        exam_id: marksExamId,
        student_id: m.student_id,
        subject_id: m.subject_id,
        marks_obtained: m.marks_obtained,
        max_marks: marksMaxMarks,
        grade: calcGrade((m.marks_obtained / marksMaxMarks) * 100),
      }));

      const { error } = await supabase
        .from("marks")
        .upsert(records, { onConflict: "exam_id,student_id,subject_id" });

      if (error) throw error;
      toast({ title: "Marks saved successfully" });
      fetchMarksForSubject();
    } catch (err: any) {
      toast({ title: "Error saving marks", variant: "destructive" });
    } finally {
      setSavingMarks(false);
    }
  };

  // ---- Results ----
  const fetchResults = useCallback(async () => {
    if (!resultExamId) return;
    const exam = exams.find((e) => e.id === resultExamId);
    if (!exam) return;
    setLoadingResults(true);
    try {
      const [{ data: studentData }, { data: marksRes }] = await Promise.all([
        supabase.from("students").select("id, full_name").eq("class_id", exam.class_id).order("full_name"),
        supabase.from("marks").select("student_id, subject_id, marks_obtained, max_marks, percentage, grade")
          .eq("exam_id", resultExamId),
      ]);
      const examSubjects = subjects.filter((s) => s.class_id === exam.class_id);

      const results = (studentData ?? []).map((s) => {
        const studentMarks = (marksRes ?? []).filter((m: any) => m.student_id === s.id);
        const subjectResults = examSubjects.map((sub) => {
          const mark = studentMarks.find((m: any) => m.subject_id === sub.id);
          return {
            subject_name: sub.name,
            marks_obtained: mark?.marks_obtained ?? "-",
            max_marks: mark?.max_marks ?? "-",
            percentage: mark?.percentage ?? "-",
            grade: mark?.grade ?? "-",
          };
        });
        const totalObtained = studentMarks.reduce((s: number, m: any) => s + (m.marks_obtained || 0), 0);
        const totalMax = studentMarks.reduce((s: number, m: any) => s + (m.max_marks || 0), 0);
        const overallPct = totalMax > 0 ? Math.round((totalObtained / totalMax) * 100 * 100) / 100 : 0;

        return {
          ...s,
          subjects: subjectResults,
          total_obtained: totalObtained,
          total_max: totalMax,
          overall_percentage: overallPct,
          overall_grade: calcGrade(overallPct),
        };
      });
      setResultData(results);
    } catch {
      toast({ title: "Error loading results", variant: "destructive" });
    } finally {
      setLoadingResults(false);
    }
  }, [resultExamId, exams, subjects, toast]);

  useEffect(() => {
    if (resultExamId) fetchResults();
  }, [resultExamId, fetchResults]);

  // ---- Student History ----
  const fetchStudentHistory = useCallback(async () => {
    if (!historyStudentId) return;
    setLoadingHistory(true);
    try {
      const { data: marksRes } = await supabase
        .from("marks")
        .select("exam_id, subject_id, marks_obtained, max_marks, percentage, grade")
        .eq("student_id", historyStudentId);

      // Group by exam
      const examMap = new Map<string, any[]>();
      (marksRes ?? []).forEach((m: any) => {
        if (!examMap.has(m.exam_id)) examMap.set(m.exam_id, []);
        examMap.get(m.exam_id)!.push(m);
      });

      const history = Array.from(examMap.entries()).map(([examId, marks]) => {
        const exam = exams.find((e) => e.id === examId);
        const totalObtained = marks.reduce((s: number, m: any) => s + (m.marks_obtained || 0), 0);
        const totalMax = marks.reduce((s: number, m: any) => s + (m.max_marks || 0), 0);
        const pct = totalMax > 0 ? Math.round((totalObtained / totalMax) * 100 * 100) / 100 : 0;
        return {
          exam_name: exam?.exam_name ?? "Unknown",
          academic_year: exam?.academic_year ?? "",
          class_name: classes.find((c) => c.id === exam?.class_id)?.name ?? "",
          total_obtained: totalObtained,
          total_max: totalMax,
          percentage: pct,
          grade: calcGrade(pct),
          subjects: marks.map((m: any) => ({
            subject_name: subjects.find((s) => s.id === m.subject_id)?.name ?? "Unknown",
            marks_obtained: m.marks_obtained,
            max_marks: m.max_marks,
            percentage: m.percentage,
            grade: m.grade,
          })),
        };
      });
      setHistoryData(history);
    } catch {
      toast({ title: "Error loading history", variant: "destructive" });
    } finally {
      setLoadingHistory(false);
    }
  }, [historyStudentId, exams, subjects, classes, toast]);

  useEffect(() => {
    if (historyStudentId) fetchStudentHistory();
  }, [historyStudentId, fetchStudentHistory]);

  const classNameFor = (id: string) => classes.find((c) => c.id === id)?.name ?? "";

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
            <FileText className="h-5 w-5 text-primary" />
            <h1 className="text-lg font-semibold text-foreground">Exams & Results</h1>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-6 py-8">
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="mb-6">
            <TabsTrigger value="exams">Exams</TabsTrigger>
            <TabsTrigger value="marks">Marks Entry</TabsTrigger>
            <TabsTrigger value="results">Results</TabsTrigger>
            <TabsTrigger value="history">Student History</TabsTrigger>
          </TabsList>

          {/* ===== EXAMS TAB ===== */}
          <TabsContent value="exams" className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-foreground">All Exams</h2>
              <Button onClick={openCreateExam}><Plus className="mr-2 h-4 w-4" /> Create Exam</Button>
            </div>

            {exams.length === 0 ? (
              <Card><CardContent className="py-16 text-center"><p className="text-muted-foreground">No exams created yet.</p></CardContent></Card>
            ) : (
              <Card>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Exam Name</TableHead>
                      <TableHead>Class</TableHead>
                      <TableHead>Academic Year</TableHead>
                      <TableHead>Start Date</TableHead>
                      <TableHead>End Date</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {exams.map((e) => (
                      <TableRow key={e.id}>
                        <TableCell className="font-medium">{e.exam_name}</TableCell>
                        <TableCell><Badge variant="secondary">{classNameFor(e.class_id)}</Badge></TableCell>
                        <TableCell>{e.academic_year}</TableCell>
                        <TableCell>{e.start_date ? format(new Date(e.start_date), "PPP") : "—"}</TableCell>
                        <TableCell>{e.end_date ? format(new Date(e.end_date), "PPP") : "—"}</TableCell>
                        <TableCell className="text-right space-x-1">
                          <Button variant="ghost" size="icon" onClick={() => openEditExam(e)}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => setDeleteTarget({ id: e.id, label: e.exam_name })}>
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Card>
            )}
          </TabsContent>

          {/* ===== MARKS ENTRY TAB ===== */}
          <TabsContent value="marks" className="space-y-6">
            <Card>
              <CardContent className="pt-6">
                <div className="flex flex-wrap items-end gap-4">
                  <div className="space-y-2">
                    <Label>Exam *</Label>
                    <Select value={marksExamId} onValueChange={(v) => { setMarksExamId(v); setMarksSubjectId(""); }}>
                      <SelectTrigger className="w-[220px]"><SelectValue placeholder="Select exam" /></SelectTrigger>
                      <SelectContent>
                        {exams.map((e) => (
                          <SelectItem key={e.id} value={e.id}>{e.exam_name} — {classNameFor(e.class_id)}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Subject *</Label>
                    <Select value={marksSubjectId} onValueChange={setMarksSubjectId} disabled={!marksExamId}>
                      <SelectTrigger className="w-[200px]"><SelectValue placeholder="Select subject" /></SelectTrigger>
                      <SelectContent>
                        {subjectsForExamClass.map((s) => (
                          <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Max Marks</Label>
                    <Input
                      type="number" min={1} className="w-[100px]"
                      value={marksMaxMarks}
                      onChange={(e) => setMarksMaxMarks(Number(e.target.value) || 100)}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            {marksExamId && marksSubjectId && (
              <>
                {loadingMarks ? (
                  <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
                ) : marksStudents.length === 0 ? (
                  <Card><CardContent className="py-10 text-center"><p className="text-muted-foreground">No students in this class.</p></CardContent></Card>
                ) : (
                  <Card>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>#</TableHead>
                          <TableHead>Student</TableHead>
                          <TableHead>Marks (/{marksMaxMarks})</TableHead>
                          <TableHead>Percentage</TableHead>
                          <TableHead>Grade</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {marksStudents.map((s, i) => {
                          const m = marksData.get(s.id);
                          const pct = m && marksMaxMarks > 0 ? Math.round((m.marks_obtained / marksMaxMarks) * 100) : 0;
                          return (
                            <TableRow key={s.id}>
                              <TableCell>{i + 1}</TableCell>
                              <TableCell className="font-medium">{s.full_name}</TableCell>
                              <TableCell>
                                <Input
                                  type="number" min={0} max={marksMaxMarks}
                                  className="w-[90px]"
                                  value={m?.marks_obtained ?? 0}
                                  onChange={(e) => updateMark(s.id, Math.min(Number(e.target.value) || 0, marksMaxMarks))}
                                />
                              </TableCell>
                              <TableCell>{pct}%</TableCell>
                              <TableCell><Badge variant="outline">{calcGrade(pct)}</Badge></TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                    <div className="flex justify-end p-4">
                      <Button onClick={saveMarks} disabled={savingMarks}>
                        {savingMarks ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                        Save All Marks
                      </Button>
                    </div>
                  </Card>
                )}
              </>
            )}
          </TabsContent>

          {/* ===== RESULTS TAB ===== */}
          <TabsContent value="results" className="space-y-6">
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-end gap-4">
                  <div className="space-y-2">
                    <Label>Exam *</Label>
                    <Select value={resultExamId} onValueChange={setResultExamId}>
                      <SelectTrigger className="w-[280px]"><SelectValue placeholder="Select exam" /></SelectTrigger>
                      <SelectContent>
                        {exams.map((e) => (
                          <SelectItem key={e.id} value={e.id}>{e.exam_name} — {classNameFor(e.class_id)}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  {resultData.length > 0 && (
                    <ExportButtons
                      data={resultData.flatMap((s: any) =>
                        s.subjects.map((sub: any) => ({
                          student_name: s.full_name, exam_name: resultExam?.exam_name || "",
                          class: classNameFor(resultExam?.class_id || ""), subject: sub.subject_name,
                          marks_obtained: sub.marks_obtained, percentage: sub.percentage,
                          grade: sub.grade,
                        }))
                      )}
                      filename="exam-results"
                    />
                  )}
                </div>
              </CardContent>
            </Card>

            {resultExamId && (
              loadingResults ? (
                <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
              ) : resultData.length === 0 ? (
                <Card><CardContent className="py-10 text-center"><p className="text-muted-foreground">No results available.</p></CardContent></Card>
              ) : (
                <div className="space-y-4">
                  {(() => {
                    const passing = 40;
                    const withMarks = resultData.filter((s: any) => s.total_max > 0);
                    const top = [...withMarks].sort((a: any, b: any) => b.overall_percentage - a.overall_percentage).slice(0, 3);
                    const failing = withMarks.filter((s: any) => s.overall_percentage < passing);
                    if (withMarks.length === 0) return null;
                    return (
                      <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-transparent">
                        <CardContent className="p-4 space-y-2 text-sm">
                          <div className="flex items-center gap-2 font-semibold"><Award className="h-4 w-4 text-primary" /> Smart Insights</div>
                          {top.length > 0 && (
                            <p className="text-foreground">🏆 Top performers: {top.map((s: any) => `${s.full_name} (${s.overall_percentage}%)`).join(", ")}</p>
                          )}
                          {failing.length > 0 ? (
                            <p className="text-destructive">⚠ {failing.length} student{failing.length > 1 ? "s are" : " is"} below passing ({passing}%) — consider remedial sessions.</p>
                          ) : (
                            <p className="text-emerald-600 dark:text-emerald-400">✓ All students are above the passing threshold.</p>
                          )}
                        </CardContent>
                      </Card>
                    );
                  })()}
                  {resultData.map((student) => (
                    <Card key={student.id}>
                      <CardHeader className="pb-2">
                        <div className="flex items-center justify-between">
                          <CardTitle className="text-base">{student.full_name}</CardTitle>
                          <div className="flex items-center gap-2">
                            <Badge variant="outline">{student.overall_percentage}%</Badge>
                            <Badge className={
                              student.overall_grade === "A+" || student.overall_grade === "A"
                                ? "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200"
                                : student.overall_grade === "F"
                                  ? "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200"
                                  : "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200"
                            }>{student.overall_grade}</Badge>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Subject</TableHead>
                              <TableHead>Marks</TableHead>
                              <TableHead>Percentage</TableHead>
                              <TableHead>Grade</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {student.subjects.map((sub: any, i: number) => (
                              <TableRow key={i}>
                                <TableCell>{sub.subject_name}</TableCell>
                                <TableCell>{sub.marks_obtained}/{sub.max_marks}</TableCell>
                                <TableCell>{sub.percentage !== "-" ? `${sub.percentage}%` : "—"}</TableCell>
                                <TableCell><Badge variant="outline">{sub.grade}</Badge></TableCell>
                              </TableRow>
                            ))}
                            <TableRow className="font-semibold border-t-2">
                              <TableCell>Total</TableCell>
                              <TableCell>{student.total_obtained}/{student.total_max}</TableCell>
                              <TableCell>{student.overall_percentage}%</TableCell>
                              <TableCell><Badge variant="outline">{student.overall_grade}</Badge></TableCell>
                            </TableRow>
                          </TableBody>
                        </Table>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )
            )}
          </TabsContent>

          {/* ===== STUDENT HISTORY TAB ===== */}
          <TabsContent value="history" className="space-y-6">
            <Card>
              <CardContent className="pt-6">
                <div className="space-y-2">
                  <Label>Select Student</Label>
                  <Select value={historyStudentId} onValueChange={setHistoryStudentId}>
                    <SelectTrigger className="w-[300px]"><SelectValue placeholder="Search student..." /></SelectTrigger>
                    <SelectContent>
                      {allStudents.map((s) => (
                        <SelectItem key={s.id} value={s.id}>{s.full_name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>

            {historyStudentId && (
              loadingHistory ? (
                <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
              ) : historyData.length === 0 ? (
                <Card><CardContent className="py-10 text-center"><p className="text-muted-foreground">No exam history for this student.</p></CardContent></Card>
              ) : (
                <div className="space-y-4">
                  {historyData.map((exam, idx) => (
                    <Card key={idx}>
                      <CardHeader className="pb-2">
                        <div className="flex items-center justify-between">
                          <div>
                            <CardTitle className="text-base">{exam.exam_name}</CardTitle>
                            <p className="text-sm text-muted-foreground">{exam.class_name} • {exam.academic_year}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge variant="outline">{exam.percentage}%</Badge>
                            <Badge className={
                              exam.grade === "A+" || exam.grade === "A"
                                ? "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200"
                                : exam.grade === "F"
                                  ? "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200"
                                  : "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200"
                            }>{exam.grade}</Badge>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Subject</TableHead>
                              <TableHead>Marks</TableHead>
                              <TableHead>Percentage</TableHead>
                              <TableHead>Grade</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {exam.subjects.map((sub: any, i: number) => (
                              <TableRow key={i}>
                                <TableCell>{sub.subject_name}</TableCell>
                                <TableCell>{sub.marks_obtained}/{sub.max_marks}</TableCell>
                                <TableCell>{sub.percentage}%</TableCell>
                                <TableCell><Badge variant="outline">{sub.grade}</Badge></TableCell>
                              </TableRow>
                            ))}
                            <TableRow className="font-semibold border-t-2">
                              <TableCell>Total</TableCell>
                              <TableCell>{exam.total_obtained}/{exam.total_max}</TableCell>
                              <TableCell>{exam.percentage}%</TableCell>
                              <TableCell><Badge variant="outline">{exam.grade}</Badge></TableCell>
                            </TableRow>
                          </TableBody>
                        </Table>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )
            )}
          </TabsContent>
        </Tabs>
      </div>

      {/* Exam Dialog */}
      <Dialog open={examDialogOpen} onOpenChange={setExamDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingExam ? "Edit Exam" : "Create Exam"}</DialogTitle>
            <DialogDescription>{editingExam ? "Update exam details." : "Create a new exam."}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Exam Name *</Label>
              <Input value={examName} onChange={(e) => setExamName(e.target.value)} placeholder="e.g. Term 1, Mid Term" />
            </div>
            <div className="space-y-2">
              <Label>Class *</Label>
              <Select value={examClassId} onValueChange={setExamClassId}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {classes.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Academic Year</Label>
              <Input value={examAcademicYear} onChange={(e) => setExamAcademicYear(e.target.value)} placeholder="2025-2026" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Start Date</Label>
                <Input type="date" value={examStartDate} onChange={(e) => setExamStartDate(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>End Date</Label>
                <Input type="date" value={examEndDate} onChange={(e) => setExamEndDate(e.target.value)} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setExamDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSaveExam} disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {editingExam ? "Update" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Exam</AlertDialogTitle>
            <AlertDialogDescription>
              Delete "{deleteTarget?.label}"? This will also delete all associated marks. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteExam} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}
