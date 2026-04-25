import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useSchoolSettings } from "@/hooks/useSchoolSettings";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { GraduationCap, LogOut, ArrowLeft, Plus, Pencil, Trash2, DollarSign, Search, Printer, ArrowRight, CheckCircle2 } from "lucide-react";
import { ExportButtons } from "@/components/ExportButtons";
import { useNavigate, useSearchParams } from "react-router-dom";
import { format } from "date-fns";
import { printHtml } from "@/lib/printDoc";
import { assignFeesForStudent, AssignMode } from "@/lib/assignFees";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

// ─── Fee Structure Tab ───
function FeeStructureTab() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState({ fee_name: "", class_id: "", amount: "", frequency: "monthly" });

  const { data: classes } = useQuery({
    queryKey: ["classes"],
    queryFn: async () => {
      const { data, error } = await supabase.from("classes").select("*").order("name");
      if (error) throw error;
      return data;
    },
  });

  const { data: feeTypes, isLoading } = useQuery({
    queryKey: ["fee_types"],
    queryFn: async () => {
      const { data, error } = await supabase.from("fee_types").select("*, classes(name)").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = { fee_name: form.fee_name, class_id: form.class_id, amount: parseFloat(form.amount), frequency: form.frequency };
      if (editing) {
        const { error } = await supabase.from("fee_types").update(payload).eq("id", editing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("fee_types").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["fee_types"] });
      setOpen(false);
      setEditing(null);
      setForm({ fee_name: "", class_id: "", amount: "", frequency: "monthly" });
      toast({ title: editing ? "Fee type updated" : "Fee type created" });
    },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("fee_types").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["fee_types"] });
      toast({ title: "Fee type deleted" });
    },
  });

  const openEdit = (ft: any) => {
    setEditing(ft);
    setForm({ fee_name: ft.fee_name, class_id: ft.class_id, amount: String(ft.amount), frequency: ft.frequency });
    setOpen(true);
  };

  const openNew = () => {
    setEditing(null);
    setForm({ fee_name: "", class_id: "", amount: "", frequency: "monthly" });
    setOpen(true);
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-semibold text-foreground">Fee Types</h3>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm" onClick={openNew}><Plus className="h-4 w-4 mr-1" /> Add Fee Type</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>{editing ? "Edit" : "Create"} Fee Type</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div><Label>Fee Name</Label><Input value={form.fee_name} onChange={e => setForm(p => ({ ...p, fee_name: e.target.value }))} placeholder="e.g. Tuition" /></div>
              <div><Label>Class</Label>
                <Select value={form.class_id} onValueChange={v => setForm(p => ({ ...p, class_id: v }))}>
                  <SelectTrigger><SelectValue placeholder="Select class" /></SelectTrigger>
                  <SelectContent>{classes?.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div><Label>Amount</Label><Input type="number" value={form.amount} onChange={e => setForm(p => ({ ...p, amount: e.target.value }))} /></div>
              <div><Label>Frequency</Label>
                <Select value={form.frequency} onValueChange={v => setForm(p => ({ ...p, frequency: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="monthly">Monthly</SelectItem>
                    <SelectItem value="one-time">One-time</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button className="w-full" onClick={() => saveMutation.mutate()} disabled={!form.fee_name || !form.class_id || !form.amount}>
                {editing ? "Update" : "Create"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fee Name</TableHead>
              <TableHead>Class</TableHead>
              <TableHead>Amount</TableHead>
              <TableHead>Frequency</TableHead>
              <TableHead className="w-24">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground">Loading...</TableCell></TableRow>
            ) : feeTypes?.length === 0 ? (
              <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground">No fee types yet</TableCell></TableRow>
            ) : feeTypes?.map(ft => (
              <TableRow key={ft.id}>
                <TableCell className="font-medium">{ft.fee_name}</TableCell>
                <TableCell>{(ft as any).classes?.name}</TableCell>
                <TableCell>{ft.amount}</TableCell>
                <TableCell><Badge variant="outline">{ft.frequency}</Badge></TableCell>
                <TableCell>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" onClick={() => openEdit(ft)}><Pencil className="h-4 w-4" /></Button>
                    <Button variant="ghost" size="icon" onClick={() => deleteMutation.mutate(ft.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}

// ─── Student Fees Tab ───
function StudentFeesTab() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [assignOpen, setAssignOpen] = useState(false);
  const [classFilter, setClassFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "unpaid" | "partial" | "paid">("all");
  const [assignForm, setAssignForm] = useState({ student_id: "", fee_type_id: "" });
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkClassId, setBulkClassId] = useState("");
  const [bulkMode, setBulkMode] = useState<AssignMode>("skip");
  const [bulkRunning, setBulkRunning] = useState(false);

  const { data: classes } = useQuery({ queryKey: ["classes"], queryFn: async () => { const { data } = await supabase.from("classes").select("*").order("name"); return data || []; } });
  const { data: feeTypes } = useQuery({ queryKey: ["fee_types"], queryFn: async () => { const { data } = await supabase.from("fee_types").select("*"); return data || []; } });
  const { data: students } = useQuery({
    queryKey: ["students", classFilter],
    queryFn: async () => {
      let q = supabase.from("students").select("*").order("full_name");
      if (classFilter) q = q.eq("class_id", classFilter);
      const { data } = await q;
      return data || [];
    },
  });

  const { data: studentFees, isLoading } = useQuery({
    queryKey: ["student_fees", classFilter],
    queryFn: async () => {
      let q = supabase.from("student_fees").select("*, students(full_name, class_id, classes(name)), fee_types(fee_name, frequency)");
      if (classFilter) {
        const studentIds = students?.map(s => s.id) || [];
        if (studentIds.length > 0) q = q.in("student_id", studentIds);
        else return [];
      }
      const { data, error } = await q.order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !classFilter || (students && students.length > 0),
  });

  const assignMutation = useMutation({
    mutationFn: async () => {
      const ft = feeTypes?.find(f => f.id === assignForm.fee_type_id);
      if (!ft) throw new Error("Fee type not found");
      // Prevent duplicate (student + fee_type)
      const { data: dup } = await supabase
        .from("student_fees")
        .select("id")
        .eq("student_id", assignForm.student_id)
        .eq("fee_type_id", assignForm.fee_type_id)
        .maybeSingle();
      if (dup) throw new Error("This fee is already assigned to the student.");
      const { error } = await supabase.from("student_fees").insert({
        student_id: assignForm.student_id,
        fee_type_id: assignForm.fee_type_id,
        total_amount: ft.amount,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["student_fees"] });
      setAssignOpen(false);
      setAssignForm({ student_id: "", fee_type_id: "" });
      toast({ title: "Fee assigned", description: "Based on class structure. Adjust manually if needed (e.g., sibling discount)." });
    },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const runBulkAssign = async () => {
    if (!bulkClassId) return;
    setBulkRunning(true);
    try {
      const { data: classStudents } = await supabase
        .from("students")
        .select("id")
        .eq("class_id", bulkClassId)
        .eq("status", "Active");
      const list = classStudents || [];
      let created = 0, skipped = 0, overwritten = 0;
      for (const s of list) {
        const r = await assignFeesForStudent(s.id, bulkMode);
        created += r.created; skipped += r.skipped; overwritten += r.overwritten;
      }
      qc.invalidateQueries({ queryKey: ["student_fees"] });
      setBulkOpen(false);
      setBulkClassId("");
      setBulkMode("skip");
      toast({
        title: "Fees assigned based on class structure",
        description: `${created} created${overwritten ? `, ${overwritten} updated` : ""}${skipped ? `, ${skipped} unchanged` : ""}. Adjust manually if needed (e.g., sibling discount).`,
      });
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    } finally {
      setBulkRunning(false);
    }
  };

  const filteredFees = (studentFees ?? []).filter((sf: any) => {
    const remaining = Number(sf.remaining_amount ?? 0);
    const paid = Number(sf.paid_amount ?? 0);
    if (statusFilter === "unpaid") return remaining > 0 && paid === 0;
    if (statusFilter === "partial") return remaining > 0 && paid > 0;
    if (statusFilter === "paid") return remaining <= 0;
    return true;
  });

  const unpaidCount = (studentFees ?? []).filter((sf: any) => Number(sf.remaining_amount ?? 0) > 0).length;
  const totalDue = (studentFees ?? []).reduce((s: number, sf: any) => s + Number(sf.remaining_amount ?? 0), 0);

  return (
    <div className="space-y-4">
      {unpaidCount > 0 && (
        <Card className="border-amber-300/50 bg-amber-50 dark:bg-amber-950/30">
          <CardContent className="p-3 flex items-center justify-between gap-3 flex-wrap text-sm">
            <span className="text-foreground">
              💡 <strong>{unpaidCount}</strong> fee record{unpaidCount > 1 ? "s have" : " has"} outstanding balance ({totalDue.toLocaleString()} due). Follow up with parents.
            </span>
            <Button size="sm" variant="outline" onClick={() => setStatusFilter("unpaid")}>Show unpaid only</Button>
          </CardContent>
        </Card>
      )}
      <div className="flex flex-wrap justify-between items-center gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <Label>Class:</Label>
          <Select value={classFilter} onValueChange={(v) => setClassFilter(v === "all" ? "" : v)}>
            <SelectTrigger className="w-[160px]"><SelectValue placeholder="All classes" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All classes</SelectItem>
              {classes?.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Label>Status:</Label>
          <Select value={statusFilter} onValueChange={(v: any) => setStatusFilter(v)}>
            <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="unpaid">Unpaid</SelectItem>
              <SelectItem value="partial">Partial</SelectItem>
              <SelectItem value="paid">Paid</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex gap-2 flex-wrap">
        <Dialog open={bulkOpen} onOpenChange={setBulkOpen}>
          <DialogTrigger asChild>
            <Button size="sm" variant="outline"><Plus className="h-4 w-4 mr-1" /> Assign by Class</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Assign Fees to Class</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Assigns all fee types defined for the selected class to every active student in that class.
              </p>
              <div>
                <Label>Class</Label>
                <Select value={bulkClassId} onValueChange={setBulkClassId}>
                  <SelectTrigger><SelectValue placeholder="Select class" /></SelectTrigger>
                  <SelectContent>{classes?.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <Label>If fees already exist</Label>
                <RadioGroup value={bulkMode} onValueChange={(v) => setBulkMode(v as AssignMode)} className="mt-2 space-y-2">
                  <div className="flex items-start gap-2">
                    <RadioGroupItem value="skip" id="m-skip" className="mt-1" />
                    <Label htmlFor="m-skip" className="font-normal cursor-pointer">
                      Keep existing fees <span className="text-muted-foreground">(safe — only add missing)</span>
                    </Label>
                  </div>
                  <div className="flex items-start gap-2">
                    <RadioGroupItem value="overwrite" id="m-over" className="mt-1" />
                    <Label htmlFor="m-over" className="font-normal cursor-pointer">
                      Overwrite existing fees <span className="text-muted-foreground">(reset amount; only if no payment received)</span>
                    </Label>
                  </div>
                </RadioGroup>
              </div>
              <p className="text-xs text-muted-foreground">
                Sibling discounts are not applied automatically. Adjust manually after assignment if needed.
              </p>
              <Button className="w-full" disabled={!bulkClassId || bulkRunning} onClick={runBulkAssign}>
                {bulkRunning ? "Assigning..." : "Assign Fees"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
        <Dialog open={assignOpen} onOpenChange={setAssignOpen}>
          <DialogTrigger asChild><Button size="sm"><Plus className="h-4 w-4 mr-1" /> Assign Fee</Button></DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Assign Fee to Student</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div><Label>Student</Label>
                <Select value={assignForm.student_id} onValueChange={v => setAssignForm(p => ({ ...p, student_id: v }))}>
                  <SelectTrigger><SelectValue placeholder="Select student" /></SelectTrigger>
                  <SelectContent>{students?.map(s => <SelectItem key={s.id} value={s.id}>{s.full_name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div><Label>Fee Type</Label>
                <Select value={assignForm.fee_type_id} onValueChange={v => setAssignForm(p => ({ ...p, fee_type_id: v }))}>
                  <SelectTrigger><SelectValue placeholder="Select fee type" /></SelectTrigger>
                  <SelectContent>{feeTypes?.map(f => <SelectItem key={f.id} value={f.id}>{f.fee_name} ({f.amount})</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <Button className="w-full" onClick={() => assignMutation.mutate()} disabled={!assignForm.student_id || !assignForm.fee_type_id}>Assign</Button>
            </div>
          </DialogContent>
        </Dialog>
        </div>
      </div>
      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Student</TableHead>
              <TableHead>Class</TableHead>
              <TableHead>Fee</TableHead>
              <TableHead>Total</TableHead>
              <TableHead>Paid</TableHead>
              <TableHead>Remaining</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground">Loading...</TableCell></TableRow>
            ) : filteredFees.length === 0 ? (
              <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground">
                {studentFees?.length === 0 ? "No student fees assigned" : "No records match the selected filters"}
              </TableCell></TableRow>
            ) : filteredFees.map((sf: any) => (
              <TableRow key={sf.id}>
                <TableCell className="font-medium">{sf.students?.full_name}</TableCell>
                <TableCell>{sf.students?.classes?.name}</TableCell>
                <TableCell>{sf.fee_types?.fee_name}</TableCell>
                <TableCell>{sf.total_amount}</TableCell>
                <TableCell>{sf.paid_amount}</TableCell>
                <TableCell>{sf.remaining_amount}</TableCell>
                <TableCell>
                  <Badge variant={sf.remaining_amount <= 0 ? "default" : sf.paid_amount > 0 ? "secondary" : "destructive"}>
                    {sf.remaining_amount <= 0 ? "Paid" : sf.paid_amount > 0 ? "Partial" : "Unpaid"}
                  </Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}

// ─── Payments Tab ───
function PaymentsTab() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [payOpen, setPayOpen] = useState(false);
  const [payForm, setPayForm] = useState({ student_fee_id: "", amount_paid: "", payment_method: "cash" });

  const { data: studentFees } = useQuery({
    queryKey: ["student_fees_for_payment"],
    queryFn: async () => {
      const { data } = await supabase.from("student_fees").select("*, students(full_name), fee_types(fee_name)").gt("remaining_amount", 0);
      return data || [];
    },
  });

  const { data: payments, isLoading } = useQuery({
    queryKey: ["payments"],
    queryFn: async () => {
      const { data, error } = await supabase.from("payments").select("*, students(full_name), fee_types(fee_name)").order("payment_date", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const payMutation = useMutation({
    mutationFn: async () => {
      const sf = studentFees?.find((f: any) => f.id === payForm.student_fee_id) as any;
      if (!sf) throw new Error("Student fee not found");
      const amount = parseFloat(payForm.amount_paid);
      if (amount <= 0) throw new Error("Amount must be positive");
      if (amount > sf.remaining_amount) throw new Error(`Amount exceeds remaining balance (${sf.remaining_amount})`);
      const { error } = await supabase.from("payments").insert({
        student_id: sf.student_id,
        fee_type_id: sf.fee_type_id,
        amount_paid: amount,
        payment_method: payForm.payment_method,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["payments"] });
      qc.invalidateQueries({ queryKey: ["student_fees"] });
      qc.invalidateQueries({ queryKey: ["student_fees_for_payment"] });
      setPayOpen(false);
      setPayForm({ student_fee_id: "", amount_paid: "", payment_method: "cash" });
      toast({ title: "Payment recorded" });
    },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const selectedFee = studentFees?.find((f: any) => f.id === payForm.student_fee_id) as any;

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-semibold text-foreground">Payment History</h3>
        <div className="flex items-center gap-2">
          <ExportButtons
            data={(payments ?? []).map((p: any) => ({
              payment_date: p.payment_date, student_name: p.students?.full_name,
              fee_type: p.fee_types?.fee_name, amount_paid: p.amount_paid,
              payment_method: p.payment_method,
            }))}
            filename="payments"
          />
        <Dialog open={payOpen} onOpenChange={setPayOpen}>
          <DialogTrigger asChild><Button size="sm"><DollarSign className="h-4 w-4 mr-1" /> Record Payment</Button></DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Record Payment</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div><Label>Student Fee</Label>
                <Select value={payForm.student_fee_id} onValueChange={v => setPayForm(p => ({ ...p, student_fee_id: v }))}>
                  <SelectTrigger><SelectValue placeholder="Select student fee" /></SelectTrigger>
                  <SelectContent>
                    {studentFees?.map((sf: any) => (
                      <SelectItem key={sf.id} value={sf.id}>
                        {sf.students?.full_name} — {sf.fee_types?.fee_name} (Rem: {sf.remaining_amount})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {selectedFee && (
                <p className="text-sm text-muted-foreground">Remaining: {selectedFee.remaining_amount}</p>
              )}
              <div><Label>Amount</Label><Input type="number" value={payForm.amount_paid} onChange={e => setPayForm(p => ({ ...p, amount_paid: e.target.value }))} /></div>
              <div><Label>Method</Label>
                <Select value={payForm.payment_method} onValueChange={v => setPayForm(p => ({ ...p, payment_method: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cash">Cash</SelectItem>
                    <SelectItem value="bank">Bank</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button className="w-full" onClick={() => payMutation.mutate()} disabled={!payForm.student_fee_id || !payForm.amount_paid}>Record Payment</Button>
            </div>
          </DialogContent>
        </Dialog>
        </div>
      </div>
      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Student</TableHead>
              <TableHead>Fee</TableHead>
              <TableHead>Amount</TableHead>
              <TableHead>Method</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground">Loading...</TableCell></TableRow>
            ) : payments?.length === 0 ? (
              <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground">No payments recorded</TableCell></TableRow>
            ) : payments?.map((p: any) => (
              <TableRow key={p.id}>
                <TableCell>{format(new Date(p.payment_date), "PPP")}</TableCell>
                <TableCell className="font-medium">{p.students?.full_name}</TableCell>
                <TableCell>{p.fee_types?.fee_name}</TableCell>
                <TableCell>{p.amount_paid}</TableCell>
                <TableCell><Badge variant="outline">{p.payment_method}</Badge></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}

// ─── Cashier Mode Tab — fast student-search & one-click collect ───
function CashierTab() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const { settings } = useSchoolSettings();
  const [search, setSearch] = useState("");
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("cash");
  const [lastPayment, setLastPayment] = useState<any>(null);

  const { data: searchResults = [] } = useQuery({
    queryKey: ["cashier-search", search],
    queryFn: async () => {
      if (search.trim().length < 2) return [];
      const term = `%${search.trim()}%`;
      const { data } = await supabase
        .from("students")
        .select("id, full_name, student_id, classes(name)")
        .or(`full_name.ilike.${term},student_id.ilike.${term}`)
        .limit(8);
      return data || [];
    },
  });

  const { data: studentFees = [], isFetching } = useQuery({
    queryKey: ["cashier-student-fees", selectedStudentId],
    enabled: !!selectedStudentId,
    queryFn: async () => {
      const { data } = await supabase
        .from("student_fees")
        .select("*, fee_types(fee_name)")
        .eq("student_id", selectedStudentId!)
        .gt("remaining_amount", 0)
        .order("created_at");
      return data || [];
    },
  });

  const { data: studentInfo } = useQuery({
    queryKey: ["cashier-student-info", selectedStudentId],
    enabled: !!selectedStudentId,
    queryFn: async () => {
      const { data } = await supabase
        .from("students")
        .select("id, full_name, student_id, classes(name)")
        .eq("id", selectedStudentId!)
        .maybeSingle();
      return data;
    },
  });

  const totalDue = studentFees.reduce((s: number, f: any) => s + Number(f.remaining_amount || 0), 0);

  const collectMutation = useMutation({
    mutationFn: async () => {
      let remaining = parseFloat(amount);
      if (!remaining || remaining <= 0) throw new Error("Enter a valid amount");
      if (remaining > totalDue) throw new Error(`Amount exceeds total due (${totalDue.toLocaleString()} ${settings?.currency || ""})`);
      // Distribute across fees oldest-first
      const inserts: any[] = [];
      for (const f of studentFees) {
        if (remaining <= 0) break;
        const apply = Math.min(remaining, Number(f.remaining_amount));
        inserts.push({
          student_id: f.student_id,
          fee_type_id: f.fee_type_id,
          amount_paid: apply,
          payment_method: method,
        });
        remaining -= apply;
      }
      const { error } = await supabase.from("payments").insert(inserts);
      if (error) throw error;
      return inserts;
    },
    onSuccess: (inserts) => {
      qc.invalidateQueries({ queryKey: ["cashier-student-fees"] });
      qc.invalidateQueries({ queryKey: ["payments"] });
      qc.invalidateQueries({ queryKey: ["student_fees"] });
      qc.invalidateQueries({ queryKey: ["student_fees_for_payment"] });
      const total = inserts.reduce((s, i) => s + i.amount_paid, 0);
      setLastPayment({
        student: studentInfo,
        items: inserts.map((i) => ({
          ...i,
          fee_name: studentFees.find((sf: any) => sf.fee_type_id === i.fee_type_id)?.fee_types?.fee_name || "Fee",
        })),
        total,
        date: new Date(),
      });
      setAmount("");
      toast({ title: `Payment of ${total} recorded` });
    },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const handlePrintReceipt = () => {
    if (!lastPayment) return;
    const currency = settings?.currency || "";
    const receiptNo = `R-${Date.now().toString().slice(-8)}`;
    const rows = lastPayment.items
      .map(
        (i: any) =>
          `<tr><td>${i.fee_name}</td><td style="text-align:center">${method.toUpperCase()}</td><td style="text-align:right">${Number(i.amount_paid).toLocaleString()} ${currency}</td></tr>`
      )
      .join("");
    const body = `
      <div class="info-grid">
        <div class="row"><span class="l">Receipt No.</span><span class="v">${receiptNo}</span></div>
        <div class="row"><span class="l">Date</span><span class="v">${format(lastPayment.date, "PPP p")}</span></div>
        <div class="row"><span class="l">Student Name</span><span class="v">${lastPayment.student?.full_name ?? "—"}</span></div>
        <div class="row"><span class="l">Student ID</span><span class="v">${lastPayment.student?.student_id ?? "—"}</span></div>
        <div class="row"><span class="l">Class</span><span class="v">${lastPayment.student?.classes?.name ?? "—"}</span></div>
        <div class="row"><span class="l">Payment Method</span><span class="v">${method.toUpperCase()}</span></div>
      </div>
      <h2>Fee Items</h2>
      <table>
        <thead><tr><th>Fee Description</th><th style="text-align:center;width:90px">Method</th><th style="text-align:right;width:130px">Amount</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <div class="totals">
        <div class="row grand"><span>Total Paid</span><span>${Number(lastPayment.total).toLocaleString()} ${currency}</span></div>
      </div>
      <div class="footer">
        <div class="sign">Cashier Signature</div>
        <div class="sign">Parent / Guardian Signature</div>
      </div>
    `;
    printHtml("Fee Payment Receipt", body, settings?.school_name, settings?.logo_url || undefined);
  };

  const handleNext = () => {
    setLastPayment(null);
    setSelectedStudentId(null);
    setSearch("");
    setAmount("");
  };

  return (
    <div className="space-y-4 max-w-2xl mx-auto">
      {/* Step 1: Search */}
      {!selectedStudentId && !lastPayment && (
        <Card>
          <CardHeader><CardTitle className="text-base flex items-center gap-2"><Search className="h-4 w-4" /> Find Student</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <Input
              autoFocus
              placeholder="Type student name or ID…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search.trim().length >= 2 && (
              <ul className="rounded-md border divide-y">
                {searchResults.length === 0 ? (
                  <li className="p-3 text-sm text-muted-foreground">No matches</li>
                ) : searchResults.map((s: any) => (
                  <li key={s.id}>
                    <button
                      type="button"
                      onClick={() => { setSelectedStudentId(s.id); setSearch(""); }}
                      className="w-full text-left p-3 hover:bg-muted/60 transition-colors"
                    >
                      <p className="text-sm font-medium text-foreground">{s.full_name}</p>
                      <p className="text-xs text-muted-foreground">{s.student_id || "No ID"} • {s.classes?.name || "—"}</p>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}

      {/* Step 2: Collect */}
      {selectedStudentId && !lastPayment && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{studentInfo?.full_name || "…"}</CardTitle>
            <p className="text-xs text-muted-foreground">{studentInfo?.student_id || "—"} • {studentInfo?.classes?.name || "—"}</p>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-md border bg-muted/40 p-4 text-center">
              <p className="text-xs text-muted-foreground uppercase tracking-wide">Total Due</p>
              <p className="text-3xl font-bold text-foreground">
                {settings?.currency ? `${settings.currency} ` : ""}
                {totalDue.toLocaleString()}
              </p>
            </div>
            {isFetching ? (
              <p className="text-sm text-muted-foreground text-center">Loading fees…</p>
            ) : studentFees.length === 0 ? (
              <p className="text-sm text-emerald-600 text-center flex items-center justify-center gap-2"><CheckCircle2 className="h-4 w-4" /> No outstanding fees.</p>
            ) : (
              <ul className="text-sm divide-y rounded-md border">
                {studentFees.map((f: any) => (
                  <li key={f.id} className="flex justify-between p-2">
                    <span>{f.fee_types?.fee_name}</span>
                    <span className="font-medium">{Number(f.remaining_amount).toLocaleString()}</span>
                  </li>
                ))}
              </ul>
            )}
            {studentFees.length > 0 && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>Amount</Label>
                    <Input
                      type="number"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder="0"
                      max={totalDue}
                    />
                    {parseFloat(amount) > totalDue && (
                      <p className="text-xs text-destructive mt-1">Amount exceeds total due</p>
                    )}
                  </div>
                  <div>
                    <Label>Method</Label>
                    <Select value={method} onValueChange={setMethod}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="cash">Cash</SelectItem>
                        <SelectItem value="bank">Bank</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <Button
                  variant="secondary"
                  className="w-full"
                  onClick={() => setAmount(String(totalDue))}
                >
                  Pay Full Amount ({totalDue.toLocaleString()} {settings?.currency || ""})
                </Button>
                <Button
                  className="w-full h-14 text-lg"
                  onClick={() => collectMutation.mutate()}
                  disabled={!amount || collectMutation.isPending || parseFloat(amount) > totalDue || parseFloat(amount) <= 0}
                >
                  <DollarSign className="h-5 w-5 mr-2" />
                  Collect Fee
                </Button>
              </>
            )}
            <Button variant="ghost" size="sm" onClick={handleNext}>← Cancel / Search again</Button>
          </CardContent>
        </Card>
      )}

      {/* Step 3: Success */}
      {lastPayment && (
        <Card className="border-emerald-300/50">
          <CardContent className="p-6 space-y-4 text-center">
            <CheckCircle2 className="h-12 w-12 text-emerald-500 mx-auto" />
            <div>
              <p className="text-lg font-semibold text-foreground">Payment Recorded</p>
              <p className="text-sm text-muted-foreground">{lastPayment.total} {settings?.currency} from {lastPayment.student?.full_name}</p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2 justify-center">
              <Button onClick={handlePrintReceipt}><Printer className="h-4 w-4 mr-2" /> Print Receipt</Button>
              <Button variant="outline" onClick={handleNext}><ArrowRight className="h-4 w-4 mr-2" /> Next Student</Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// ─── Main Page ───
export default function FeesManagement() {
  const { user, role, signOut } = useAuth();
  const { settings } = useSchoolSettings();
  const navigate = useNavigate();
  const schoolName = settings?.school_name || "School ERP";
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get("tab") === "cashier" ? "cashier" : "structure";

  return (
    <main className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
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

      <div className="mx-auto max-w-5xl px-6 py-8">
        <div className="flex items-center gap-3 mb-6">
          <Button variant="ghost" size="icon" onClick={() => navigate("/dashboard")}><ArrowLeft className="h-4 w-4" /></Button>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">Fees & Finance</h2>
        </div>

        <Tabs defaultValue={initialTab} onValueChange={(v) => setSearchParams(v === "structure" ? {} : { tab: v })}>
          <TabsList className="mb-6 flex-wrap h-auto">
            <TabsTrigger value="cashier">⚡ Cashier</TabsTrigger>
            <TabsTrigger value="structure">Fee Structure</TabsTrigger>
            <TabsTrigger value="student-fees">Student Fees</TabsTrigger>
            <TabsTrigger value="payments">Payments</TabsTrigger>
          </TabsList>
          <TabsContent value="cashier"><CashierTab /></TabsContent>
          <TabsContent value="structure"><FeeStructureTab /></TabsContent>
          <TabsContent value="student-fees"><StudentFeesTab /></TabsContent>
          <TabsContent value="payments"><PaymentsTab /></TabsContent>
        </Tabs>
      </div>
    </main>
  );
}
