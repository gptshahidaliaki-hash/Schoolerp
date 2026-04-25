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
      toast({ title: "Fee assigned to student" });
    },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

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
              💡 <strong>{unpaidCount}</strong> fee record{unpaidCount > 1 ? "s have" : " has"} pending balance ({totalDue.toLocaleString()} due). Follow up with parents.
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

// ─── Main Page ───
export default function FeesManagement() {
  const { user, role, signOut } = useAuth();
  const { settings } = useSchoolSettings();
  const navigate = useNavigate();
  const schoolName = settings?.school_name || "School ERP";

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

        <Tabs defaultValue="structure">
          <TabsList className="mb-6">
            <TabsTrigger value="structure">Fee Structure</TabsTrigger>
            <TabsTrigger value="student-fees">Student Fees</TabsTrigger>
            <TabsTrigger value="payments">Payments</TabsTrigger>
          </TabsList>
          <TabsContent value="structure"><FeeStructureTab /></TabsContent>
          <TabsContent value="student-fees"><StudentFeesTab /></TabsContent>
          <TabsContent value="payments"><PaymentsTab /></TabsContent>
        </Tabs>
      </div>
    </main>
  );
}
