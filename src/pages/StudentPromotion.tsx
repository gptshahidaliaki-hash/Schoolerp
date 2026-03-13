import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useSchoolSettings } from "@/hooks/useSchoolSettings";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Loader2, ArrowUpCircle, RotateCcw, GraduationCap } from "lucide-react";
import { useNavigate } from "react-router-dom";

interface ClassItem { id: string; name: string; }

interface StudentRow {
  id: string;
  full_name: string;
  class_id: string | null;
  class_name: string;
  status: string;
  selected: boolean;
  action: "promote" | "repeat" | "graduate";
}

export default function StudentPromotion() {
  const { role } = useAuth();
  const { settings } = useSchoolSettings();
  const { toast } = useToast();
  const navigate = useNavigate();

  const academicYear = settings?.academic_year || "2025-2026";

  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [selectedClass, setSelectedClass] = useState("");
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [promoting, setPromoting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    supabase.from("classes").select("id, name").order("name").then(({ data }) => {
      setClasses(data || []);
    });
  }, []);

  const fetchStudents = useCallback(async (classId: string) => {
    setLoading(true);
    const { data } = await supabase.from("students").select("id, full_name, class_id, status").eq("class_id", classId).eq("status", "Active").order("full_name");

    const className = classes.find(c => c.id === classId)?.name || "";
    const classIndex = classes.findIndex(c => c.id === classId);
    const isLastClass = classIndex === classes.length - 1;

    setStudents((data || []).map(s => ({
      ...s,
      class_name: className,
      selected: true,
      action: isLastClass ? "graduate" : "promote",
    })));
    setLoading(false);
  }, [classes]);

  useEffect(() => {
    if (selectedClass) fetchStudents(selectedClass);
  }, [selectedClass, fetchStudents]);

  const toggleStudent = (id: string) => {
    setStudents(prev => prev.map(s => s.id === id ? { ...s, selected: !s.selected } : s));
  };

  const setAction = (id: string, action: "promote" | "repeat" | "graduate") => {
    setStudents(prev => prev.map(s => s.id === id ? { ...s, action } : s));
  };

  const handlePromote = async () => {
    setPromoting(true);
    try {
      const selected = students.filter(s => s.selected);
      const classIndex = classes.findIndex(c => c.id === selectedClass);
      const nextClass = classes[classIndex + 1];

      for (const student of selected) {
        if (student.action === "promote" && nextClass) {
          await supabase.from("students").update({ class_id: nextClass.id, section_id: null }).eq("id", student.id);
          await supabase.from("student_promotion_history").insert({
            student_id: student.id,
            academic_year: academicYear,
            previous_class_id: selectedClass,
            new_class_id: nextClass.id,
          });
        } else if (student.action === "graduate") {
          await supabase.from("students").update({ status: "Graduated" }).eq("id", student.id);
          await supabase.from("student_promotion_history").insert({
            student_id: student.id,
            academic_year: academicYear,
            previous_class_id: selectedClass,
            new_class_id: null,
          });
        }
        // "repeat" = no change
      }

      toast({ title: "Promotion complete", description: `${selected.length} students processed.` });
      setConfirmOpen(false);
      fetchStudents(selectedClass);
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setPromoting(false);
    }
  };

  if (role !== "admin") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background">
        <p className="text-muted-foreground">Admin access only.</p>
      </main>
    );
  }

  const selectedCount = students.filter(s => s.selected).length;

  return (
    <main className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-5xl items-center gap-4 px-6 py-4">
          <Button variant="ghost" size="icon" onClick={() => navigate("/dashboard")}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <ArrowUpCircle className="h-5 w-5 text-primary" />
          <h1 className="text-lg font-semibold text-foreground">Student Promotion</h1>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-6 py-8 space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Promote Students</CardTitle>
            <CardDescription>
              Select a class to promote active students to the next class. Academic year: {academicYear}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Select value={selectedClass} onValueChange={setSelectedClass}>
              <SelectTrigger className="max-w-xs">
                <SelectValue placeholder="Select class to promote from" />
              </SelectTrigger>
              <SelectContent>
                {classes.map(c => (
                  <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardContent>
        </Card>

        {selectedClass && (
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Active Students ({students.length})</CardTitle>
                {students.length > 0 && (
                  <Button onClick={() => setConfirmOpen(true)} disabled={selectedCount === 0}>
                    <ArrowUpCircle className="mr-2 h-4 w-4" />
                    Process {selectedCount} Students
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : students.length === 0 ? (
                <p className="text-center text-muted-foreground py-12">No active students in this class.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-10">Select</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Current Class</TableHead>
                      <TableHead>Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {students.map(s => {
                      const classIndex = classes.findIndex(c => c.id === selectedClass);
                      const isLastClass = classIndex === classes.length - 1;
                      const nextClassName = isLastClass ? "Graduate" : classes[classIndex + 1]?.name;

                      return (
                        <TableRow key={s.id}>
                          <TableCell>
                            <Checkbox checked={s.selected} onCheckedChange={() => toggleStudent(s.id)} />
                          </TableCell>
                          <TableCell className="font-medium">{s.full_name}</TableCell>
                          <TableCell>{s.class_name}</TableCell>
                          <TableCell>
                            <div className="flex gap-2">
                              {!isLastClass && (
                                <Button
                                  variant={s.action === "promote" ? "default" : "outline"}
                                  size="sm"
                                  onClick={() => setAction(s.id, "promote")}
                                >
                                  <ArrowUpCircle className="mr-1 h-3 w-3" /> → {nextClassName}
                                </Button>
                              )}
                              <Button
                                variant={s.action === "repeat" ? "default" : "outline"}
                                size="sm"
                                onClick={() => setAction(s.id, "repeat")}
                              >
                                <RotateCcw className="mr-1 h-3 w-3" /> Repeat
                              </Button>
                              {isLastClass && (
                                <Button
                                  variant={s.action === "graduate" ? "default" : "outline"}
                                  size="sm"
                                  onClick={() => setAction(s.id, "graduate")}
                                >
                                  <GraduationCap className="mr-1 h-3 w-3" /> Graduate
                                </Button>
                              )}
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
        )}
      </div>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm Promotion</AlertDialogTitle>
            <AlertDialogDescription>
              This will promote/graduate {selectedCount} students. This action is logged in promotion history.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handlePromote} disabled={promoting}>
              {promoting ? "Processing…" : "Confirm"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}
