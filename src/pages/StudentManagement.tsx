import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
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
  ArrowLeft, Plus, Pencil, Trash2, GraduationCap, Loader2, Search, Eye, Upload, X, FileText, Camera,
} from "lucide-react";
import { ExportButtons } from "@/components/ExportButtons";
import { useNavigate } from "react-router-dom";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { assignFeesForStudent } from "@/lib/assignFees";

interface ClassItem { id: string; name: string; }
interface SectionItem { id: string; name: string; class_id: string; }
interface ParentUser { user_id: string; full_name: string; national_id?: string; }

interface StudentItem {
  id: string;
  student_id: string | null;
  full_name: string;
  gender: string;
  date_of_birth: string | null;
  class_id: string | null;
  section_id: string | null;
  parent_id: string | null;
  phone: string;
  address: string;
  admission_date: string;
  status: string;
  photo_url: string | null;
  created_at: string;
  class_name?: string;
  section_name?: string;
  parent_name?: string;
  parent_national_id?: string;
}

interface DocItem { id: string; file_name: string; file_url: string; uploaded_at: string; }
const genderOptions = ["male", "female"];
const STATUS_OPTIONS = ["Active", "Transferred", "Withdrawn", "Graduated", "Suspended"];
const statusVariant: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  Active: "default",
  Transferred: "secondary",
  Withdrawn: "destructive",
  Graduated: "outline",
  Suspended: "destructive",
};

export default function StudentManagement() {
  const { toast } = useToast();
  const navigate = useNavigate();

  const [students, setStudents] = useState<StudentItem[]>([]);
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [sections, setSections] = useState<SectionItem[]>([]);
  const [parents, setParents] = useState<ParentUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("Active");
  const [classFilter, setClassFilter] = useState("all");
  const [genderFilter, setGenderFilter] = useState("all");
  // Form state
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<StudentItem | null>(null);
  const [formName, setFormName] = useState("");
  const [formGender, setFormGender] = useState("male");
  const [formDob, setFormDob] = useState("");
  const [formClassId, setFormClassId] = useState("");
  const [formSectionId, setFormSectionId] = useState("");
  const [formParentId, setFormParentId] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [formAddress, setFormAddress] = useState("");
  const [formAdmissionDate, setFormAdmissionDate] = useState(new Date().toISOString().split("T")[0]);
  const [formStatus, setFormStatus] = useState("Active");
  const [formPhotoFile, setFormPhotoFile] = useState<File | null>(null);
  const [formPhotoPreview, setFormPhotoPreview] = useState<string | null>(null);

  // Profile view
  const [viewStudent, setViewStudent] = useState<StudentItem | null>(null);
  const [viewDocs, setViewDocs] = useState<DocItem[]>([]);
  const [viewDocsLoading, setViewDocsLoading] = useState(false);

  const [deleteStudent, setDeleteStudent] = useState<StudentItem | null>(null);
  const [uploadingFile, setUploadingFile] = useState(false);

  const filteredSections = sections.filter((s) => s.class_id === formClassId);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [classRes, sectionRes, parentRes, studentRes] = await Promise.all([
        supabase.from("classes").select("id, name").order("name"),
        supabase.from("sections").select("id, name, class_id").order("name"),
        supabase.from("profiles").select("user_id, full_name, national_id").then(async (profileRes) => {
          const { data: parentRoles } = await supabase.from("user_roles").select("user_id").eq("role", "parent" as any);
          const parentIds = new Set(parentRoles?.map((r) => r.user_id) ?? []);
          return { data: profileRes.data?.filter((p) => parentIds.has(p.user_id)) ?? [] };
        }),
        supabase.from("students").select("*").order("created_at", { ascending: false }),
      ]);

      const clsList = classRes.data ?? [];
      const secList = sectionRes.data ?? [];
      const parentList = parentRes.data ?? [];
      setClasses(clsList);
      setSections(secList);
      setParents(parentList as any);

      const classMap = new Map(clsList.map((c) => [c.id, c.name]));
      const secMap = new Map(secList.map((s) => [s.id, s.name]));
      const parentMap = new Map(parentList.map((p) => [p.user_id, p.full_name]));
      const parentNidMap = new Map(parentList.map((p: any) => [p.user_id, p.national_id || ""]));

      const mapped: StudentItem[] = (studentRes.data ?? []).map((s: any) => ({
        ...s,
        phone: s.phone ?? "",
        address: s.address ?? "",
        status: s.status ?? "Active",
        photo_url: s.photo_url ?? null,
        class_name: classMap.get(s.class_id) ?? "",
        section_name: secMap.get(s.section_id) ?? "",
        parent_name: parentMap.get(s.parent_id) ?? "",
        parent_national_id: parentNidMap.get(s.parent_id) ?? "",
      }));
      setStudents(mapped);
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const openCreate = () => {
    setEditingStudent(null);
    setFormName(""); setFormGender("male"); setFormDob(""); setFormClassId("");
    setFormSectionId(""); setFormParentId(""); setFormPhone(""); setFormAddress("");
    setFormAdmissionDate(new Date().toISOString().split("T")[0]);
    setFormStatus("Active"); setFormPhotoFile(null); setFormPhotoPreview(null);
    setDialogOpen(true);
  };

  const openEdit = (s: StudentItem) => {
    setEditingStudent(s);
    setFormName(s.full_name); setFormGender(s.gender); setFormDob(s.date_of_birth ?? "");
    setFormClassId(s.class_id ?? ""); setFormSectionId(s.section_id ?? "");
    setFormParentId(s.parent_id ?? ""); setFormPhone(s.phone); setFormAddress(s.address);
    setFormAdmissionDate(s.admission_date); setFormStatus(s.status);
    setFormPhotoFile(null); setFormPhotoPreview(s.photo_url);
    setDialogOpen(true);
  };

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toast({ title: "Photo too large", description: "Max 2MB allowed.", variant: "destructive" });
      return;
    }
    if (!["image/jpeg", "image/png"].includes(file.type)) {
      toast({ title: "Invalid format", description: "Only JPG or PNG.", variant: "destructive" });
      return;
    }
    setFormPhotoFile(file);
    setFormPhotoPreview(URL.createObjectURL(file));
  };

  const uploadPhoto = async (studentId: string): Promise<string | null> => {
    if (!formPhotoFile) return null;
    const ext = formPhotoFile.name.split(".").pop();
    const path = `${studentId}/${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from("student-photos").upload(path, formPhotoFile);
    if (error) throw error;
    const { data } = supabase.storage.from("student-photos").getPublicUrl(path);
    return data.publicUrl;
  };

  const handleSave = async () => {
    if (!formName.trim()) {
      toast({ title: "Name required", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const payload: any = {
        full_name: formName.trim(),
        gender: formGender,
        date_of_birth: formDob || null,
        class_id: formClassId || null,
        section_id: formSectionId || null,
        parent_id: formParentId || null,
        phone: formPhone,
        address: formAddress,
        admission_date: formAdmissionDate,
        status: formStatus,
      };

      if (editingStudent) {
        if (formPhotoFile) {
          const photoUrl = await uploadPhoto(editingStudent.id);
          if (photoUrl) payload.photo_url = photoUrl;
        }
        const { error } = await supabase.from("students").update(payload).eq("id", editingStudent.id);
        if (error) throw error;
        toast({ title: "Student updated" });
      } else {
        const { data: newStudent, error } = await supabase.from("students").insert(payload).select("id").single();
        if (error) throw error;
        if (formPhotoFile && newStudent) {
          const photoUrl = await uploadPhoto(newStudent.id);
          if (photoUrl) {
            await supabase.from("students").update({ photo_url: photoUrl }).eq("id", newStudent.id);
          }
        }
        // Auto-assign fees from class structure (no sibling auto-detection)
        let feeMsg = "";
        if (newStudent?.id && payload.class_id) {
          try {
            const r = await assignFeesForStudent(newStudent.id, "skip");
            if (r.created > 0) {
              feeMsg = ` ${r.created} fee${r.created > 1 ? "s" : ""} assigned based on class structure. Adjust manually if needed (e.g., sibling discount).`;
            }
          } catch { /* non-blocking */ }
        }
        toast({ title: "Student added", description: feeMsg || undefined });
      }
      setDialogOpen(false);
      fetchAll();
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteStudent) return;
    setSaving(true);
    try {
      const { error } = await supabase.from("students").delete().eq("id", deleteStudent.id);
      if (error) throw error;
      toast({ title: "Student deleted" });
      setDeleteStudent(null);
      if (viewStudent?.id === deleteStudent.id) setViewStudent(null);
      fetchAll();
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const openProfile = async (s: StudentItem) => {
    setViewStudent(s);
    setViewDocsLoading(true);
    try {
      const { data } = await supabase.from("student_documents").select("*").eq("student_id", s.id).order("uploaded_at", { ascending: false });
      setViewDocs(data ?? []);
    } catch { setViewDocs([]); }
    finally { setViewDocsLoading(false); }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !viewStudent) return;
    setUploadingFile(true);
    try {
      const path = `${viewStudent.id}/${Date.now()}_${file.name}`;
      const { error: upErr } = await supabase.storage.from("student-documents").upload(path, file);
      if (upErr) throw upErr;
      const { data: urlData } = supabase.storage.from("student-documents").getPublicUrl(path);
      await supabase.from("student_documents").insert({
        student_id: viewStudent.id, file_name: file.name, file_url: urlData.publicUrl,
      });
      toast({ title: "Document uploaded" });
      const { data } = await supabase.from("student_documents").select("*").eq("student_id", viewStudent.id).order("uploaded_at", { ascending: false });
      setViewDocs(data ?? []);
    } catch (err: any) {
      toast({ title: "Upload failed", description: err.message, variant: "destructive" });
    } finally { setUploadingFile(false); e.target.value = ""; }
  };

  const handleDeleteDoc = async (doc: DocItem) => {
    try {
      await supabase.from("student_documents").delete().eq("id", doc.id);
      setViewDocs((prev) => prev.filter((d) => d.id !== doc.id));
      toast({ title: "Document removed" });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  const filtered = students.filter((s) => {
    const q = search.toLowerCase();
    const matchesSearch = !q || s.full_name.toLowerCase().includes(q) 
      || (s.class_name ?? "").toLowerCase().includes(q) 
      || (s.section_name ?? "").toLowerCase().includes(q)
      || s.phone.includes(q)
      || (s.parent_name ?? "").toLowerCase().includes(q)
      || (s.parent_national_id ?? "").toLowerCase().includes(q)
      || (s.student_id ?? "").toLowerCase().includes(q);
    const matchesStatus = statusFilter === "all" || s.status === statusFilter;
    const matchesClass = classFilter === "all" || s.class_id === classFilter;
    const matchesGender = genderFilter === "all" || s.gender === genderFilter;
    return matchesSearch && matchesStatus && matchesClass && matchesGender;
  });
  const getInitials = (name: string) => name.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2);

  return (
    <main className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => navigate("/dashboard")}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <GraduationCap className="h-5 w-5 text-primary" />
            <h1 className="text-lg font-semibold text-foreground">Student Management</h1>
          </div>
          <div className="flex items-center gap-2">
            <ExportButtons
              data={filtered.map((s) => ({
                student_id: s.student_id || "", student_name: s.full_name, class: s.class_name || "", section: s.section_name || "",
                gender: s.gender, parent_name: s.parent_name || "", parent_phone: s.phone || "",
                parent_national_id: s.parent_national_id || "",
                date_of_birth: s.date_of_birth || "", admission_date: s.admission_date, status: s.status,
              }))}
              filename="students"
            />
            <Button onClick={openCreate}>
              <Plus className="mr-2 h-4 w-4" /> Add Student
            </Button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-6 py-8 space-y-6">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="relative min-w-[200px] flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input className="pl-9" placeholder="Name, class, parent, CNIC, phone…" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <Select value={classFilter} onValueChange={setClassFilter}>
            <SelectTrigger className="w-36">
              <SelectValue placeholder="Class" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Classes</SelectItem>
              {classes.map((c) => (
                <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={genderFilter} onValueChange={setGenderFilter}>
            <SelectTrigger className="w-32">
              <SelectValue placeholder="Gender" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Genders</SelectItem>
              <SelectItem value="male">Male</SelectItem>
              <SelectItem value="female">Female</SelectItem>
            </SelectContent>
          </Select>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-36">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              {STATUS_OPTIONS.map((s) => (
                <SelectItem key={s} value={s}>{s}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Students ({filtered.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : filtered.length === 0 ? (
              <p className="text-center text-muted-foreground py-12">No students found.</p>
            ) : (
              <div className="overflow-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Photo</TableHead>
                      <TableHead>ID</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Gender</TableHead>
                      <TableHead>Class</TableHead>
                      <TableHead>Section</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Admission</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map((s) => (
                      <TableRow key={s.id}>
                        <TableCell>
                          <Avatar className="h-8 w-8">
                            {s.photo_url ? <AvatarImage src={s.photo_url} alt={s.full_name} /> : null}
                            <AvatarFallback className="text-xs">{getInitials(s.full_name)}</AvatarFallback>
                          </Avatar>
                        </TableCell>
                        <TableCell><Badge variant="outline" className="text-xs font-mono">{s.student_id || "—"}</Badge></TableCell>
                        <TableCell className="font-medium">{s.full_name}</TableCell>
                        <TableCell><Badge variant="outline" className="capitalize">{s.gender}</Badge></TableCell>
                        <TableCell>{s.class_name || "—"}</TableCell>
                        <TableCell>{s.section_name || "—"}</TableCell>
                        <TableCell>
                          <Badge variant={statusVariant[s.status] || "secondary"}>{s.status}</Badge>
                        </TableCell>
                        <TableCell>{s.admission_date}</TableCell>
                        <TableCell className="text-right space-x-1">
                          <Button variant="ghost" size="icon" onClick={() => navigate(`/student/${s.id}`)}>
                            <Eye className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => openEdit(s)}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => setDeleteStudent(s)}>
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Create / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingStudent ? "Edit Student" : "Admission Form"}</DialogTitle>
            <DialogDescription>
              {editingStudent ? "Update student details." : "Fill in the student admission form."}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            {/* Photo Upload */}
            <div className="flex items-center gap-4">
              <Avatar className="h-16 w-16">
                {formPhotoPreview ? <AvatarImage src={formPhotoPreview} /> : null}
                <AvatarFallback><Camera className="h-6 w-6 text-muted-foreground" /></AvatarFallback>
              </Avatar>
              <div>
                <label className="cursor-pointer">
                  <input type="file" accept="image/jpeg,image/png" className="hidden" onChange={handlePhotoSelect} />
                  <Button variant="outline" size="sm" asChild>
                    <span><Upload className="mr-2 h-3 w-3" /> Upload Photo</span>
                  </Button>
                </label>
                <p className="text-xs text-muted-foreground mt-1">JPG or PNG, max 2MB</p>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Full Name *</Label>
              <Input value={formName} onChange={(e) => setFormName(e.target.value)} placeholder="Student full name" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Gender *</Label>
                <Select value={formGender} onValueChange={setFormGender}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {genderOptions.map((g) => (<SelectItem key={g} value={g} className="capitalize">{g}</SelectItem>))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Date of Birth</Label>
                <Input type="date" value={formDob} onChange={(e) => setFormDob(e.target.value)} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Class</Label>
                <Select value={formClassId} onValueChange={(v) => { setFormClassId(v); setFormSectionId(""); }}>
                  <SelectTrigger><SelectValue placeholder="Select class" /></SelectTrigger>
                  <SelectContent>
                    {classes.map((c) => (<SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Section</Label>
                <Select value={formSectionId} onValueChange={setFormSectionId} disabled={!formClassId}>
                  <SelectTrigger><SelectValue placeholder="Select section" /></SelectTrigger>
                  <SelectContent>
                    {filteredSections.map((s) => (<SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Parent</Label>
              <Select value={formParentId} onValueChange={setFormParentId}>
                <SelectTrigger><SelectValue placeholder="Select parent" /></SelectTrigger>
                <SelectContent>
                  {parents.map((p) => (<SelectItem key={p.user_id} value={p.user_id}>{p.full_name}</SelectItem>))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Phone</Label>
                <Input value={formPhone} onChange={(e) => setFormPhone(e.target.value)} placeholder="+966…" />
              </div>
              <div className="space-y-2">
                <Label>Admission Date *</Label>
                <Input type="date" value={formAdmissionDate} onChange={(e) => setFormAdmissionDate(e.target.value)} />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Status</Label>
              <Select value={formStatus} onValueChange={setFormStatus}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {STATUS_OPTIONS.map((s) => (<SelectItem key={s} value={s}>{s}</SelectItem>))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Address</Label>
              <Textarea value={formAddress} onChange={(e) => setFormAddress(e.target.value)} placeholder="Student address" rows={2} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {editingStudent ? "Save Changes" : "Add Student"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm */}
      <AlertDialog open={!!deleteStudent} onOpenChange={(open) => !open && setDeleteStudent(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Student</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete <strong>{deleteStudent?.full_name}</strong>? This will also remove all their documents.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} disabled={saving}>
              {saving ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}
