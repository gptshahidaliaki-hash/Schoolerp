import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";

export function SubstitutionTab() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    date: format(new Date(), "yyyy-MM-dd"),
    class_id: "", section_id: "", subject_id: "", period_id: "",
    original_teacher_id: "", substitute_teacher_id: "", notes: "",
  });

  const { data: classes } = useQuery({
    queryKey: ["classes"],
    queryFn: async () => { const { data } = await supabase.from("classes").select("*").order("name"); return data || []; },
  });

  const { data: sections } = useQuery({
    queryKey: ["sections", form.class_id],
    queryFn: async () => {
      if (!form.class_id) return [];
      const { data } = await supabase.from("sections").select("*").eq("class_id", form.class_id).order("name");
      return data || [];
    },
    enabled: !!form.class_id,
  });

  const { data: subjects } = useQuery({
    queryKey: ["subjects", form.class_id],
    queryFn: async () => {
      if (!form.class_id) return [];
      const { data } = await supabase.from("subjects").select("*").eq("class_id", form.class_id).order("name");
      return data || [];
    },
    enabled: !!form.class_id,
  });

  const { data: periods } = useQuery({
    queryKey: ["timetable_periods"],
    queryFn: async () => { const { data } = await supabase.from("timetable_periods").select("*").order("period_number"); return data || []; },
  });

  const { data: teachers } = useQuery({
    queryKey: ["teachers"],
    queryFn: async () => {
      const { data: roles } = await supabase.from("user_roles").select("user_id").eq("role", "teacher");
      if (!roles?.length) return [];
      const { data: profiles } = await supabase.from("profiles").select("*").in("user_id", roles.map(r => r.user_id));
      return profiles || [];
    },
  });

  const { data: substitutions, isLoading } = useQuery({
    queryKey: ["teacher_substitutions"],
    queryFn: async () => {
      const { data, error } = await supabase.from("teacher_substitutions").select("*, classes(name), sections(name), subjects(name), timetable_periods(period_number)").order("date", { ascending: false });
      if (error) throw error;
      // resolve teacher names
      const ids = [...new Set(data.flatMap(s => [s.original_teacher_id, s.substitute_teacher_id]))];
      const { data: profiles } = await supabase.from("profiles").select("user_id, full_name").in("user_id", ids);
      const nameMap: Record<string, string> = {};
      profiles?.forEach(p => { nameMap[p.user_id] = p.full_name; });
      return data.map(s => ({
        ...s,
        original_teacher_name: nameMap[s.original_teacher_id] || "Unknown",
        substitute_teacher_name: nameMap[s.substitute_teacher_id] || "Unknown",
      }));
    },
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("teacher_substitutions").insert({
        date: form.date,
        class_id: form.class_id,
        section_id: form.section_id || null,
        subject_id: form.subject_id,
        period_id: form.period_id,
        original_teacher_id: form.original_teacher_id,
        substitute_teacher_id: form.substitute_teacher_id,
        notes: form.notes,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["teacher_substitutions"] });
      setOpen(false);
      toast.success("Substitution assigned");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("teacher_substitutions").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["teacher_substitutions"] });
      toast.success("Substitution removed");
    },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>Teacher Substitutions</CardTitle>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm"><Plus className="mr-2 h-4 w-4" />Assign Substitute</Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader><DialogTitle>Assign Substitute Teacher</DialogTitle></DialogHeader>
            <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-2">
              <div className="space-y-2">
                <Label>Date</Label>
                <Input type="date" value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Class</Label>
                  <Select value={form.class_id} onValueChange={v => setForm(f => ({ ...f, class_id: v, section_id: "", subject_id: "" }))}>
                    <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                    <SelectContent>{classes?.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Section</Label>
                  <Select value={form.section_id} onValueChange={v => setForm(f => ({ ...f, section_id: v }))}>
                    <SelectTrigger><SelectValue placeholder="Optional" /></SelectTrigger>
                    <SelectContent>{sections?.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Subject</Label>
                  <Select value={form.subject_id} onValueChange={v => setForm(f => ({ ...f, subject_id: v }))}>
                    <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                    <SelectContent>{subjects?.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Period</Label>
                  <Select value={form.period_id} onValueChange={v => setForm(f => ({ ...f, period_id: v }))}>
                    <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                    <SelectContent>{periods?.map(p => <SelectItem key={p.id} value={p.id}>Period {p.period_number}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Original Teacher</Label>
                  <Select value={form.original_teacher_id} onValueChange={v => setForm(f => ({ ...f, original_teacher_id: v }))}>
                    <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                    <SelectContent>{teachers?.map(t => <SelectItem key={t.user_id} value={t.user_id}>{t.full_name || t.email}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Substitute Teacher</Label>
                  <Select value={form.substitute_teacher_id} onValueChange={v => setForm(f => ({ ...f, substitute_teacher_id: v }))}>
                    <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                    <SelectContent>{teachers?.map(t => <SelectItem key={t.user_id} value={t.user_id}>{t.full_name || t.email}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-2">
                <Label>Notes</Label>
                <Textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} placeholder="Optional notes" rows={2} />
              </div>
              <Button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending} className="w-full">Assign Substitute</Button>
            </div>
          </DialogContent>
        </Dialog>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Class</TableHead>
              <TableHead>Subject</TableHead>
              <TableHead>Period</TableHead>
              <TableHead>Original</TableHead>
              <TableHead>Substitute</TableHead>
              <TableHead>Notes</TableHead>
              <TableHead className="w-16"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={8} className="text-center text-muted-foreground">Loading...</TableCell></TableRow>
            ) : !substitutions?.length ? (
              <TableRow><TableCell colSpan={8} className="text-center text-muted-foreground">No substitutions</TableCell></TableRow>
            ) : substitutions.map(s => (
              <TableRow key={s.id}>
                <TableCell>{s.date}</TableCell>
                <TableCell>{s.classes?.name}{s.sections?.name ? ` - ${s.sections.name}` : ""}</TableCell>
                <TableCell>{s.subjects?.name}</TableCell>
                <TableCell>Period {s.timetable_periods?.period_number}</TableCell>
                <TableCell>{s.original_teacher_name}</TableCell>
                <TableCell><Badge variant="secondary">{s.substitute_teacher_name}</Badge></TableCell>
                <TableCell className="text-xs text-muted-foreground">{s.notes}</TableCell>
                <TableCell>
                  <Button variant="ghost" size="icon" onClick={() => deleteMutation.mutate(s.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
