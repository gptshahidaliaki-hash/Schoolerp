import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { useToast } from "@/hooks/use-toast";
import {
  ArrowLeft, Plus, Pencil, Trash2, BookOpen, Loader2, ChevronDown, ChevronRight, Layers,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

const genderOptions = [
  { value: "mixed", label: "Mixed" },
  { value: "male", label: "Boys Only" },
  { value: "female", label: "Girls Only" },
];

interface ClassItem {
  id: string;
  name: string;
  gender: string;
}

interface SectionItem {
  id: string;
  name: string;
  class_id: string;
  gender: string;
}

export default function ClassesManagement() {
  const { toast } = useToast();
  const navigate = useNavigate();

  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [sections, setSections] = useState<SectionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [expandedClasses, setExpandedClasses] = useState<Set<string>>(new Set());

  // Class form
  const [classDialogOpen, setClassDialogOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<ClassItem | null>(null);
  const [className, setClassName] = useState("");
  const [classGender, setClassGender] = useState("mixed");

  // Section form
  const [sectionDialogOpen, setSectionDialogOpen] = useState(false);
  const [editingSection, setEditingSection] = useState<SectionItem | null>(null);
  const [sectionName, setSectionName] = useState("");
  const [sectionGender, setSectionGender] = useState("mixed");
  const [sectionClassId, setSectionClassId] = useState("");

  // Delete
  const [deleteTarget, setDeleteTarget] = useState<{ type: "class" | "section"; item: ClassItem | SectionItem } | null>(null);

  // Student counts per class
  const [studentCounts, setStudentCounts] = useState<Map<string, number>>(new Map());

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [classRes, sectionRes, studentRes] = await Promise.all([
        supabase.from("classes").select("id, name, gender").order("name"),
        supabase.from("sections").select("id, name, class_id, gender").order("name"),
        supabase.from("students").select("class_id"),
      ]);
      setClasses(classRes.data ?? []);
      setSections(sectionRes.data ?? []);

      const counts = new Map<string, number>();
      (studentRes.data ?? []).forEach((s: any) => {
        if (s.class_id) counts.set(s.class_id, (counts.get(s.class_id) ?? 0) + 1);
      });
      setStudentCounts(counts);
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

  // Class CRUD
  const openCreateClass = () => {
    setEditingClass(null);
    setClassName("");
    setClassGender("mixed");
    setClassDialogOpen(true);
  };

  const openEditClass = (c: ClassItem) => {
    setEditingClass(c);
    setClassName(c.name);
    setClassGender(c.gender);
    setClassDialogOpen(true);
  };

  const handleSaveClass = async () => {
    if (!className.trim()) {
      toast({ title: "Class name required", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const payload = { name: className.trim(), gender: classGender };
      if (editingClass) {
        const { error } = await supabase.from("classes").update(payload).eq("id", editingClass.id);
        if (error) throw error;
        toast({ title: "Class updated" });
      } else {
        const { error } = await supabase.from("classes").insert(payload);
        if (error) throw error;
        toast({ title: "Class created" });
      }
      setClassDialogOpen(false);
      fetchAll();
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  // Section CRUD
  const openCreateSection = (classId: string) => {
    setEditingSection(null);
    setSectionName("");
    setSectionGender("mixed");
    setSectionClassId(classId);
    setSectionDialogOpen(true);
  };

  const openEditSection = (s: SectionItem) => {
    setEditingSection(s);
    setSectionName(s.name);
    setSectionGender(s.gender);
    setSectionClassId(s.class_id);
    setSectionDialogOpen(true);
  };

  const handleSaveSection = async () => {
    if (!sectionName.trim()) {
      toast({ title: "Section name required", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const payload = { name: sectionName.trim(), gender: sectionGender, class_id: sectionClassId };
      if (editingSection) {
        const { error } = await supabase.from("sections").update(payload).eq("id", editingSection.id);
        if (error) throw error;
        toast({ title: "Section updated" });
      } else {
        const { error } = await supabase.from("sections").insert(payload);
        if (error) throw error;
        toast({ title: "Section created" });
      }
      setSectionDialogOpen(false);
      fetchAll();
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  // Delete
  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      const { type, item } = deleteTarget;
      if (type === "class") {
        // Check for students
        const count = studentCounts.get(item.id) ?? 0;
        if (count > 0) {
          toast({ title: "Cannot delete", description: `This class has ${count} student(s). Remove them first.`, variant: "destructive" });
          setDeleteTarget(null);
          setSaving(false);
          return;
        }
        // Delete sections first
        await supabase.from("sections").delete().eq("class_id", item.id);
        const { error } = await supabase.from("classes").delete().eq("id", item.id);
        if (error) throw error;
        toast({ title: "Class deleted" });
      } else {
        const { error } = await supabase.from("sections").delete().eq("id", item.id);
        if (error) throw error;
        toast({ title: "Section deleted" });
      }
      setDeleteTarget(null);
      fetchAll();
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const genderBadge = (gender: string) => {
    const opt = genderOptions.find((g) => g.value === gender);
    return (
      <Badge variant="outline" className="text-xs">
        {opt?.label ?? gender}
      </Badge>
    );
  };

  return (
    <main className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => navigate("/dashboard")}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <BookOpen className="h-5 w-5 text-primary" />
            <h1 className="text-lg font-semibold text-foreground">Classes & Sections</h1>
          </div>
          <Button onClick={openCreateClass}>
            <Plus className="mr-2 h-4 w-4" /> Add Class
          </Button>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-6 py-8 space-y-4">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : classes.length === 0 ? (
          <Card>
            <CardContent className="py-16 text-center">
              <p className="text-muted-foreground">No classes yet. Create your first class.</p>
            </CardContent>
          </Card>
        ) : (
          classes.map((cls) => {
            const classSections = sections.filter((s) => s.class_id === cls.id);
            const isExpanded = expandedClasses.has(cls.id);
            const count = studentCounts.get(cls.id) ?? 0;

            return (
              <Card key={cls.id}>
                <Collapsible open={isExpanded} onOpenChange={() => toggleExpand(cls.id)}>
                  <div className="flex items-center justify-between px-6 py-4">
                    <CollapsibleTrigger asChild>
                      <button className="flex items-center gap-3 text-left">
                        {isExpanded ? <ChevronDown className="h-4 w-4 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-foreground">{cls.name}</span>
                            {genderBadge(cls.gender)}
                          </div>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {classSections.length} section(s) · {count} student(s)
                          </p>
                        </div>
                      </button>
                    </CollapsibleTrigger>
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="sm" onClick={() => openCreateSection(cls.id)}>
                        <Layers className="mr-1 h-3.5 w-3.5" /> Add Section
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => openEditClass(cls)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => setDeleteTarget({ type: "class", item: cls })}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </div>

                  <CollapsibleContent>
                    {classSections.length === 0 ? (
                      <div className="px-6 pb-4">
                        <p className="text-sm text-muted-foreground pl-7">No sections yet.</p>
                      </div>
                    ) : (
                      <div className="px-6 pb-4">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Section</TableHead>
                              <TableHead>Gender</TableHead>
                              <TableHead className="text-right">Actions</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {classSections.map((sec) => (
                              <TableRow key={sec.id}>
                                <TableCell className="font-medium">{sec.name}</TableCell>
                                <TableCell>{genderBadge(sec.gender)}</TableCell>
                                <TableCell className="text-right space-x-1">
                                  <Button variant="ghost" size="icon" onClick={() => openEditSection(sec)}>
                                    <Pencil className="h-4 w-4" />
                                  </Button>
                                  <Button variant="ghost" size="icon" onClick={() => setDeleteTarget({ type: "section", item: sec })}>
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
          })
        )}
      </div>

      {/* Class Dialog */}
      <Dialog open={classDialogOpen} onOpenChange={setClassDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingClass ? "Edit Class" : "Create Class"}</DialogTitle>
            <DialogDescription>
              {editingClass ? "Update class details." : "Add a new class to the school."}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="space-y-2">
              <Label>Class Name *</Label>
              <Input value={className} onChange={(e) => setClassName(e.target.value)} placeholder="e.g. Grade 1" />
            </div>
            <div className="space-y-2">
              <Label>Gender</Label>
              <Select value={classGender} onValueChange={setClassGender}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {genderOptions.map((g) => (
                    <SelectItem key={g.value} value={g.value}>{g.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setClassDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSaveClass} disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {editingClass ? "Update" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Section Dialog */}
      <Dialog open={sectionDialogOpen} onOpenChange={setSectionDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingSection ? "Edit Section" : "Add Section"}</DialogTitle>
            <DialogDescription>
              {editingSection ? "Update section details." : "Add a new section to this class."}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="space-y-2">
              <Label>Section Name *</Label>
              <Input value={sectionName} onChange={(e) => setSectionName(e.target.value)} placeholder="e.g. A" />
            </div>
            <div className="space-y-2">
              <Label>Gender</Label>
              <Select value={sectionGender} onValueChange={setSectionGender}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {genderOptions.map((g) => (
                    <SelectItem key={g.value} value={g.value}>{g.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSectionDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSaveSection} disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {editingSection ? "Update" : "Create"}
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
              {deleteTarget?.type === "class"
                ? "This will also delete all sections under this class. This action cannot be undone."
                : "This section will be permanently removed. This action cannot be undone."}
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
