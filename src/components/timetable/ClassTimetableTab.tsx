import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday"];

export function ClassTimetableTab() {
  const { role } = useAuth();
  const qc = useQueryClient();
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ subject_id: "", teacher_id: "", period_id: "", day_of_week: "" });

  const { data: classes } = useQuery({
    queryKey: ["classes"],
    queryFn: async () => {
      const { data, error } = await supabase.from("classes").select("*").order("name");
      if (error) throw error;
      return data;
    },
  });

  const { data: sections } = useQuery({
    queryKey: ["sections", classId],
    queryFn: async () => {
      if (!classId) return [];
      const { data, error } = await supabase.from("sections").select("*").eq("class_id", classId).order("name");
      if (error) throw error;
      return data;
    },
    enabled: !!classId,
  });

  const { data: subjects } = useQuery({
    queryKey: ["subjects", classId],
    queryFn: async () => {
      if (!classId) return [];
      const { data, error } = await supabase.from("subjects").select("*").eq("class_id", classId).order("name");
      if (error) throw error;
      return data;
    },
    enabled: !!classId,
  });

  const { data: teachers } = useQuery({
    queryKey: ["teachers"],
    queryFn: async () => {
      const { data, error } = await supabase.from("user_roles").select("user_id").eq("role", "teacher");
      if (error) throw error;
      const ids = data.map(r => r.user_id);
      if (ids.length === 0) return [];
      const { data: profiles, error: pe } = await supabase.from("profiles").select("*").in("user_id", ids);
      if (pe) throw pe;
      return profiles;
    },
  });

  const { data: periods } = useQuery({
    queryKey: ["timetable_periods"],
    queryFn: async () => {
      const { data, error } = await supabase.from("timetable_periods").select("*").order("period_number");
      if (error) throw error;
      return data;
    },
  });

  const { data: timetable } = useQuery({
    queryKey: ["timetable", classId, sectionId],
    queryFn: async () => {
      if (!classId) return [];
      let q = supabase.from("timetable").select("*, classes(name), sections(name), subjects(name), timetable_periods(period_number, start_time, end_time)").eq("class_id", classId);
      if (sectionId) q = q.eq("section_id", sectionId);
      const { data, error } = await q;
      if (error) throw error;
      // Fetch teacher names
      const teacherIds = [...new Set(data.map(t => t.teacher_id))];
      if (teacherIds.length > 0) {
        const { data: profiles } = await supabase.from("profiles").select("user_id, full_name").in("user_id", teacherIds);
        const nameMap: Record<string, string> = {};
        profiles?.forEach(p => { nameMap[p.user_id] = p.full_name; });
        return data.map(t => ({ ...t, teacher_name: nameMap[t.teacher_id] || "Unknown" }));
      }
      return data.map(t => ({ ...t, teacher_name: "Unknown" }));
    },
    enabled: !!classId,
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      // Check class-period-day conflict
      const sectionFilter = sectionId || null;
      let conflictQ = supabase.from("timetable").select("id")
        .eq("class_id", classId)
        .eq("period_id", form.period_id)
        .eq("day_of_week", form.day_of_week);
      if (sectionFilter) conflictQ = conflictQ.eq("section_id", sectionFilter);
      const { data: classConflict } = await conflictQ;
      if (classConflict && classConflict.length > 0) {
        throw new Error("This class already has a subject assigned in this period and day.");
      }

      // Check teacher schedule conflict
      const { data: teacherConflict } = await supabase.from("timetable").select("id")
        .eq("teacher_id", form.teacher_id)
        .eq("period_id", form.period_id)
        .eq("day_of_week", form.day_of_week);
      if (teacherConflict && teacherConflict.length > 0) {
        throw new Error("This teacher is already assigned to another class in this period and day.");
      }

      const payload = {
        class_id: classId,
        section_id: sectionFilter,
        subject_id: form.subject_id,
        teacher_id: form.teacher_id,
        period_id: form.period_id,
        day_of_week: form.day_of_week,
      };
      const { error } = await supabase.from("timetable").insert(payload);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["timetable", classId, sectionId] });
      setOpen(false);
      setForm({ subject_id: "", teacher_id: "", period_id: "", day_of_week: "" });
      toast.success("Slot added");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("timetable").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["timetable", classId, sectionId] });
      toast.success("Slot removed");
    },
    onError: (e: any) => toast.error(e.message),
  });

  // Build grid: rows = periods, cols = days
  const grid: Record<string, Record<string, any>> = {};
  periods?.forEach(p => {
    grid[p.id] = {};
    DAYS.forEach(d => { grid[p.id][d] = null; });
  });
  timetable?.forEach(t => {
    if (grid[t.period_id]) grid[t.period_id][t.day_of_week] = t;
  });

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between flex-wrap gap-4">
        <CardTitle>Weekly Timetable</CardTitle>
        <div className="flex items-center gap-3 flex-wrap">
          <div className="space-y-1">
            <Label className="text-xs">Class</Label>
            <Select value={classId} onValueChange={(v) => { setClassId(v); setSectionId(""); }}>
              <SelectTrigger className="w-36"><SelectValue placeholder="Select" /></SelectTrigger>
              <SelectContent>{classes?.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Section</Label>
            <Select value={sectionId} onValueChange={setSectionId}>
              <SelectTrigger className="w-36"><SelectValue placeholder="All" /></SelectTrigger>
              <SelectContent>{sections?.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          {role === "admin" && classId && (
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button size="sm" className="mt-5"><Plus className="mr-2 h-4 w-4" />Add Slot</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>Add Timetable Slot</DialogTitle></DialogHeader>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label>Day</Label>
                    <Select value={form.day_of_week} onValueChange={v => setForm(f => ({ ...f, day_of_week: v }))}>
                      <SelectTrigger><SelectValue placeholder="Select day" /></SelectTrigger>
                      <SelectContent>{DAYS.map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Period</Label>
                    <Select value={form.period_id} onValueChange={v => setForm(f => ({ ...f, period_id: v }))}>
                      <SelectTrigger><SelectValue placeholder="Select period" /></SelectTrigger>
                      <SelectContent>{periods?.map(p => <SelectItem key={p.id} value={p.id}>Period {p.period_number} ({p.start_time}-{p.end_time})</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Subject</Label>
                    <Select value={form.subject_id} onValueChange={v => setForm(f => ({ ...f, subject_id: v }))}>
                      <SelectTrigger><SelectValue placeholder="Select subject" /></SelectTrigger>
                      <SelectContent>{subjects?.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Teacher</Label>
                    <Select value={form.teacher_id} onValueChange={v => setForm(f => ({ ...f, teacher_id: v }))}>
                      <SelectTrigger><SelectValue placeholder="Select teacher" /></SelectTrigger>
                      <SelectContent>{teachers?.map(t => <SelectItem key={t.user_id} value={t.user_id}>{t.full_name || t.email}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <Button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending} className="w-full">Add Slot</Button>
                </div>
              </DialogContent>
            </Dialog>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {!classId ? (
          <p className="text-center text-muted-foreground py-8">Select a class to view timetable</p>
        ) : !periods?.length ? (
          <p className="text-center text-muted-foreground py-8">No periods defined. Set up periods first.</p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-32">Period</TableHead>
                  {DAYS.map(d => <TableHead key={d}>{d}</TableHead>)}
                </TableRow>
              </TableHeader>
              <TableBody>
                {periods.map(p => (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium">
                      <div>Period {p.period_number}</div>
                      <div className="text-xs text-muted-foreground">{p.start_time}-{p.end_time}</div>
                    </TableCell>
                    {DAYS.map(d => {
                      const slot = grid[p.id]?.[d];
                      return (
                        <TableCell key={d} className="min-w-[120px]">
                          {slot ? (
                            <div className="rounded-md bg-primary/10 p-2 text-xs space-y-1 relative group">
                              <div className="font-medium text-foreground">{slot.subjects?.name}</div>
                              <div className="text-muted-foreground">{slot.teacher_name}</div>
                              {role === "admin" && (
                                <Button variant="ghost" size="icon" className="absolute top-0 right-0 h-6 w-6 opacity-0 group-hover:opacity-100" onClick={() => deleteMutation.mutate(slot.id)}>
                                  <Trash2 className="h-3 w-3 text-destructive" />
                                </Button>
                              )}
                            </div>
                          ) : (
                            <span className="text-muted-foreground text-xs">—</span>
                          )}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
