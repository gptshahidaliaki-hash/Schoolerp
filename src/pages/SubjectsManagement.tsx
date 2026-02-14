import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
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
import {
  Collapsible, CollapsibleContent, CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import {
  ArrowLeft, Plus, Pencil, Trash2, BookOpen, Loader2,
  ChevronDown, ChevronRight, UserCheck,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

interface ClassItem { id: string; name: string; }
interface SubjectItem { id: string; name: string; description: string; class_id: string; }
interface TeacherProfile { user_id: string; full_name: string; email: string | null; }
interface AssignmentRow {
  id: string;
  teacher_id: string;
  subject_id: string;
  class_id: string;
  teacher_name?: string;
  teacher_email?: string;
  subject_name?: string;
  class_name?: string;
}

export default function SubjectsManagement() {
  const { toast } = useToast();
  const navigate = useNavigate();

  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [teachers, setTeachers] = useState<TeacherProfile[]>([]);
  const [assignments, setAssignments] = useState<AssignmentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [expandedClasses, setExpandedClasses] = useState<Set<string>>(new Set());

  // Subject form
  const [subjectDialogOpen, setSubjectDialogOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<SubjectItem | null>(null);
  const [subjectName, setSubjectName] = useState("");
  const [subjectDesc, setSubjectDesc] = useState("");
  const [subjectClassId, setSubjectClassId] = useState("");

  // Assignment form
  const [assignDialogOpen, setAssignDialogOpen] = useState(false);
  const [editingAssign, setEditingAssign] = useState<AssignmentRow | null>(null);
  const [assignTeacherId, setAssignTeacherId] = useState("");
  const [assignSubjectId, setAssignSubjectId] = useState("");
  const [assignClassId, setAssignClassId] = useState("");

  // Delete
  const [deleteTarget, setDeleteTarget] = useState<{ type: "subject" | "assignment"; id: string; label: string } | null>(null);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [classRes, subjectRes, assignRes, roleRes] = await Promise.all([
        supabase.from("classes").select("id, name").order("name"),
        supabase.from("subjects").select("id, name, description, class_id").order("name"),
        supabase.from("teacher_assignments").select("id, teacher_id, subject_id, class_id"),
        supabase.from("user_roles").select("user_id").eq("role", "teacher"),
      ]);

      const classList = classRes.data ?? [];
      const subjectList = subjectRes.data ?? [];
      setClasses(classList);
      setSubjects(subjectList);

      // Fetch teacher profiles
      const teacherIds = (roleRes.data ?? []).map((r) => r.user_id);
      let teacherList: TeacherProfile[] = [];
      if (teacherIds.length > 0) {
        const { data: profiles } = await supabase
          .from("profiles")
          .select("user_id, full_name, email")
          .in("user_id", teacherIds);
        teacherList = profiles ?? [];
      }
      setTeachers(teacherList);

      // Enrich assignments
      const enriched: AssignmentRow[] = (assignRes.data ?? []).map((a) => {
        const t = teacherList.find((tp) => tp.user_id === a.teacher_id);
        const s = subjectList.find((sb) => sb.id === a.subject_id);
        const c = classList.find((cl) => cl.id === a.class_id);
        return {
          ...a,
          teacher_name: t?.full_name ?? "Unknown",
          teacher_email: t?.email ?? "",
          subject_name: s?.name ?? "Unknown",
          class_name: c?.name ?? "Unknown",
        };
      });
      setAssignments(enriched);
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const toggleExpand = (id: string) => {
    setExpandedClasses((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  // ---- Subject CRUD ----
  const openCreateSubject = (classId?: string) => {
    setEditingSubject(null);
    setSubjectName("");
    setSubjectDesc("");
    setSubjectClassId(classId ?? (classes[0]?.id ?? ""));
    setSubjectDialogOpen(true);
  };

  const openEditSubject = (s: SubjectItem) => {
    setEditingSubject(s);
    setSubjectName(s.name);
    setSubjectDesc(s.description);
    setSubjectClassId(s.class_id);
    setSubjectDialogOpen(true);
  };

  const handleSaveSubject = async () => {
    if (!subjectName.trim() || !subjectClassId) {
      toast({ title: "Subject name and class are required", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const payload = { name: subjectName.trim(), description: subjectDesc.trim(), class_id: subjectClassId };
      if (editingSubject) {
        const { error } = await supabase.from("subjects").update(payload).eq("id", editingSubject.id);
        if (error) throw error;
        toast({ title: "Subject updated" });
      } else {
        const { error } = await supabase.from("subjects").insert(payload);
        if (error) throw error;
        toast({ title: "Subject created" });
      }
      setSubjectDialogOpen(false);
      fetchAll();
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  // ---- Assignment CRUD ----
  const openCreateAssign = () => {
    setEditingAssign(null);
    setAssignTeacherId("");
    setAssignSubjectId("");
    setAssignClassId(classes[0]?.id ?? "");
    setAssignDialogOpen(true);
  };

  const openEditAssign = (a: AssignmentRow) => {
    setEditingAssign(a);
    setAssignTeacherId(a.teacher_id);
    setAssignSubjectId(a.subject_id);
    setAssignClassId(a.class_id);
    setAssignDialogOpen(true);
  };

  const handleSaveAssign = async () => {
    if (!assignTeacherId || !assignSubjectId || !assignClassId) {
      toast({ title: "All fields are required", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      if (editingAssign) {
        const { error } = await supabase.from("teacher_assignments")
          .update({ teacher_id: assignTeacherId, subject_id: assignSubjectId, class_id: assignClassId })
          .eq("id", editingAssign.id);
        if (error) throw error;
        toast({ title: "Assignment updated" });
      } else {
        const { error } = await supabase.from("teacher_assignments")
          .insert({ teacher_id: assignTeacherId, subject_id: assignSubjectId, class_id: assignClassId });
        if (error) throw error;
        toast({ title: "Assignment created" });
      }
      setAssignDialogOpen(false);
      fetchAll();
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  // ---- Delete ----
  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      const table = deleteTarget.type === "subject" ? "subjects" : "teacher_assignments";
      const { error } = await supabase.from(table).delete().eq("id", deleteTarget.id);
      if (error) throw error;
      toast({ title: `${deleteTarget.type === "subject" ? "Subject" : "Assignment"} deleted` });
      setDeleteTarget(null);
      fetchAll();
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const subjectsForClass = (classId: string) => subjects.filter((s) => s.class_id === classId);

  return (
    <main className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => navigate("/dashboard")}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <BookOpen className="h-5 w-5 text-primary" />
            <h1 className="text-lg font-semibold text-foreground">Subjects & Teachers</h1>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-6 py-8">
        <Tabs defaultValue="subjects">
          <TabsList className="mb-6">
            <TabsTrigger value="subjects">Subjects</TabsTrigger>
            <TabsTrigger value="assignments">Teacher Assignments</TabsTrigger>
          </TabsList>

          {/* ===== SUBJECTS TAB ===== */}
          <TabsContent value="subjects">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-foreground">Subjects by Class</h2>
              <Button onClick={() => openCreateSubject()}>
                <Plus className="mr-2 h-4 w-4" /> Add Subject
              </Button>
            </div>

            {loading ? (
              <div className="flex items-center justify-center py-20">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : classes.length === 0 ? (
              <Card>
                <CardContent className="py-16 text-center">
                  <p className="text-muted-foreground">No classes found. Create classes first.</p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-3">
                {classes.map((cls) => {
                  const list = subjectsForClass(cls.id);
                  const isExpanded = expandedClasses.has(cls.id);
                  return (
                    <Card key={cls.id}>
                      <Collapsible open={isExpanded} onOpenChange={() => toggleExpand(cls.id)}>
                        <div className="flex items-center justify-between px-6 py-4">
                          <CollapsibleTrigger asChild>
                            <button className="flex items-center gap-3 text-left">
                              {isExpanded
                                ? <ChevronDown className="h-4 w-4 text-muted-foreground" />
                                : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
                              <div>
                                <span className="font-semibold text-foreground">{cls.name}</span>
                                <p className="text-xs text-muted-foreground">{list.length} subject(s)</p>
                              </div>
                            </button>
                          </CollapsibleTrigger>
                          <Button variant="ghost" size="sm" onClick={() => openCreateSubject(cls.id)}>
                            <Plus className="mr-1 h-3.5 w-3.5" /> Add
                          </Button>
                        </div>
                        <CollapsibleContent>
                          {list.length === 0 ? (
                            <div className="px-6 pb-4">
                              <p className="text-sm text-muted-foreground pl-7">No subjects yet.</p>
                            </div>
                          ) : (
                            <div className="px-6 pb-4">
                              <Table>
                                <TableHeader>
                                  <TableRow>
                                    <TableHead>Subject</TableHead>
                                    <TableHead>Description</TableHead>
                                    <TableHead className="text-right">Actions</TableHead>
                                  </TableRow>
                                </TableHeader>
                                <TableBody>
                                  {list.map((sub) => (
                                    <TableRow key={sub.id}>
                                      <TableCell className="font-medium">{sub.name}</TableCell>
                                      <TableCell className="text-muted-foreground text-sm">{sub.description || "—"}</TableCell>
                                      <TableCell className="text-right space-x-1">
                                        <Button variant="ghost" size="icon" onClick={() => openEditSubject(sub)}>
                                          <Pencil className="h-4 w-4" />
                                        </Button>
                                        <Button variant="ghost" size="icon" onClick={() => setDeleteTarget({ type: "subject", id: sub.id, label: sub.name })}>
                                          <Trash2 className="h-4 w-4 text-destructive" />
                                        </Button>
                                      </TableCell>
                                    </TableRow>
                                  ))}
                                </TableBody>
                              </Table>
                            </div>
                          )}
                        </CollapsibleContent>
                      </Collapsible>
                    </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>

          {/* ===== ASSIGNMENTS TAB ===== */}
          <TabsContent value="assignments">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-foreground">Teacher Assignments</h2>
              <Button onClick={openCreateAssign} disabled={teachers.length === 0 || subjects.length === 0}>
                <Plus className="mr-2 h-4 w-4" /> Assign Teacher
              </Button>
            </div>

            {loading ? (
              <div className="flex items-center justify-center py-20">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : assignments.length === 0 ? (
              <Card>
                <CardContent className="py-16 text-center">
                  <p className="text-muted-foreground">
                    {teachers.length === 0
                      ? "No teachers found. Create users with Teacher role first."
                      : subjects.length === 0
                        ? "No subjects found. Create subjects first."
                        : "No assignments yet. Assign a teacher to a subject."}
                  </p>
                </CardContent>
              </Card>
            ) : (
              <Card>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Teacher</TableHead>
                      <TableHead>Subject</TableHead>
                      <TableHead>Class</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {assignments.map((a) => (
                      <TableRow key={a.id}>
                        <TableCell>
                          <div>
                            <p className="font-medium">{a.teacher_name}</p>
                            <p className="text-xs text-muted-foreground">{a.teacher_email}</p>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="secondary">{a.subject_name}</Badge>
                        </TableCell>
                        <TableCell>{a.class_name}</TableCell>
                        <TableCell className="text-right space-x-1">
                          <Button variant="ghost" size="icon" onClick={() => openEditAssign(a)}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => setDeleteTarget({ type: "assignment", id: a.id, label: `${a.teacher_name} → ${a.subject_name}` })}>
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
        </Tabs>
      </div>

      {/* Subject Dialog */}
      <Dialog open={subjectDialogOpen} onOpenChange={setSubjectDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingSubject ? "Edit Subject" : "Create Subject"}</DialogTitle>
            <DialogDescription>{editingSubject ? "Update subject details." : "Add a new subject to a class."}</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="space-y-2">
              <Label>Subject Name *</Label>
              <Input value={subjectName} onChange={(e) => setSubjectName(e.target.value)} placeholder="e.g. Mathematics" />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Input value={subjectDesc} onChange={(e) => setSubjectDesc(e.target.value)} placeholder="Optional description" />
            </div>
            <div className="space-y-2">
              <Label>Class *</Label>
              <Select value={subjectClassId} onValueChange={setSubjectClassId}>
                <SelectTrigger><SelectValue placeholder="Select class" /></SelectTrigger>
                <SelectContent>
                  {classes.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSubjectDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSaveSubject} disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {editingSubject ? "Update" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Assignment Dialog */}
      <Dialog open={assignDialogOpen} onOpenChange={setAssignDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingAssign ? "Edit Assignment" : "Assign Teacher"}</DialogTitle>
            <DialogDescription>{editingAssign ? "Update teacher assignment." : "Assign a teacher to a subject and class."}</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="space-y-2">
              <Label>Teacher *</Label>
              <Select value={assignTeacherId} onValueChange={setAssignTeacherId}>
                <SelectTrigger><SelectValue placeholder="Select teacher" /></SelectTrigger>
                <SelectContent>
                  {teachers.map((t) => (
                    <SelectItem key={t.user_id} value={t.user_id}>
                      {t.full_name || t.email || t.user_id}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Class *</Label>
              <Select value={assignClassId} onValueChange={(val) => { setAssignClassId(val); setAssignSubjectId(""); }}>
                <SelectTrigger><SelectValue placeholder="Select class" /></SelectTrigger>
                <SelectContent>
                  {classes.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Subject *</Label>
              <Select value={assignSubjectId} onValueChange={setAssignSubjectId}>
                <SelectTrigger><SelectValue placeholder="Select subject" /></SelectTrigger>
                <SelectContent>
                  {subjects.filter((s) => s.class_id === assignClassId).map((s) => (
                    <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAssignDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSaveAssign} disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {editingAssign ? "Update" : "Assign"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {deleteTarget?.type}?</AlertDialogTitle>
            <AlertDialogDescription>
              "{deleteTarget?.label}" will be permanently removed. This action cannot be undone.
              {deleteTarget?.type === "subject" && " All teacher assignments for this subject will also be removed."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} disabled={saving}>
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}
