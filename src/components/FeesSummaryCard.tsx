import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Wallet, Search, Wallet2, History, AlertTriangle, ChevronDown, ChevronUp } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useSchoolSettings } from "@/hooks/useSchoolSettings";
import { format, parseISO } from "date-fns";

/**
 * Outstanding Fees — accordion view with breakdown, monthly status, filters.
 * Uses existing tables: student_fees, fee_types, payments, students, classes, sections.
 */
export function FeesSummaryCard() {
  const navigate = useNavigate();
  const { settings } = useSchoolSettings();
  const currency = settings?.currency || "Rs.";
  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState<string>("all");
  const [monthFilter, setMonthFilter] = useState<string>("all");
  const [showAll, setShowAll] = useState(false);

  // 1. Outstanding student_fees rows
  const { data: rows = [] } = useQuery({
    queryKey: ["fees-summary-rows"],
    queryFn: async () => {
      const { data } = await supabase
        .from("student_fees")
        .select(
          `student_id, remaining_amount, total_amount, paid_amount,
           fee_types(fee_name, frequency),
           students(full_name, class_id, classes(name), sections(name))`
        )
        .gt("remaining_amount", 0);
      return data ?? [];
    },
  });

  // 2. Class list for filter
  const { data: classes = [] } = useQuery({
    queryKey: ["classes-for-fees-filter"],
    queryFn: async () => {
      const { data } = await supabase.from("classes").select("id, name").order("name");
      return data ?? [];
    },
  });

  // Aggregate per student
  const perStudent = useMemo(() => {
    const map = new Map<
      string,
      {
        id: string;
        name: string;
        className: string;
        sectionName: string;
        classId: string | null;
        amount: number;
        breakdown: { feeName: string; amount: number; frequency: string }[];
      }
    >();
    for (const r of rows as any[]) {
      const sid = r.student_id;
      const cur =
        map.get(sid) || {
          id: sid,
          name: r.students?.full_name || "Unknown",
          className: r.students?.classes?.name || "—",
          sectionName: r.students?.sections?.name || "",
          classId: r.students?.class_id || null,
          amount: 0,
          breakdown: [],
        };
      cur.amount += Number(r.remaining_amount || 0);
      cur.breakdown.push({
        feeName: r.fee_types?.fee_name || "Fee",
        amount: Number(r.remaining_amount || 0),
        frequency: r.fee_types?.frequency || "monthly",
      });
      map.set(sid, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.amount - a.amount);
  }, [rows]);

  // Apply filters
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return perStudent.filter((s) => {
      if (term && !s.name.toLowerCase().includes(term)) return false;
      if (classFilter !== "all" && s.classId !== classFilter) return false;
      return true;
    });
  }, [perStudent, search, classFilter]);

  // Build month options (last 12 months)
  const monthOptions = useMemo(() => {
    const out: { value: string; label: string }[] = [];
    const now = new Date();
    for (let i = 0; i < 12; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      out.push({
        value: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
        label: format(d, "MMM yyyy"),
      });
    }
    return out;
  }, []);

  if (perStudent.length === 0 && !search && classFilter === "all") return null;

  return (
    <Card className="mb-6 border-amber-500/30">
      <CardContent className="p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <Wallet className="h-4 w-4 text-amber-600" />
            <p className="text-sm font-semibold text-foreground">Outstanding Fees</p>
            <Badge variant="outline" className="text-[10px]">
              {filtered.length}
            </Badge>
          </div>
          <Button size="sm" variant="ghost" onClick={() => navigate("/fees?tab=cashier")}>
            Open Cashier
          </Button>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <div className="relative">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Search student..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-8 pl-7 text-xs"
            />
          </div>
          <Select value={classFilter} onValueChange={setClassFilter}>
            <SelectTrigger className="h-8 text-xs">
              <SelectValue placeholder="All classes" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All classes</SelectItem>
              {classes.map((c: any) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={monthFilter} onValueChange={setMonthFilter}>
            <SelectTrigger className="h-8 text-xs">
              <SelectValue placeholder="All months" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All months</SelectItem>
              {monthOptions.map((m) => (
                <SelectItem key={m.value} value={m.value}>
                  {m.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {filtered.length === 0 ? (
          <p className="text-xs text-muted-foreground py-4 text-center">No matching students.</p>
        ) : (
          <>
            <p className="text-[10px] text-muted-foreground italic">
              Showing top outstanding students
            </p>
            <Accordion type="single" collapsible className="w-full">
              {(showAll ? filtered : filtered.slice(0, 5)).map((s) => (
                <StudentRow
                  key={s.id}
                  student={s}
                  currency={currency}
                  monthFilter={monthFilter}
                  onCollect={() => navigate(`/fees?tab=cashier&student=${s.id}`)}
                />
              ))}
            </Accordion>
            {filtered.length > 5 && (
              <Button
                variant="ghost"
                size="sm"
                className="w-full text-xs"
                onClick={() => setShowAll((v) => !v)}
              >
                {showAll ? (
                  <>
                    <ChevronUp className="h-3 w-3 mr-1" /> Show less
                  </>
                ) : (
                  <>
                    <ChevronDown className="h-3 w-3 mr-1" /> Show all ({filtered.length})
                  </>
                )}
              </Button>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

// ── Single student accordion item ──
function StudentRow({
  student,
  currency,
  monthFilter,
  onCollect,
}: {
  student: {
    id: string;
    name: string;
    className: string;
    sectionName: string;
    amount: number;
    breakdown: { feeName: string; amount: number; frequency: string }[];
  };
  currency: string;
  monthFilter: string;
  onCollect: () => void;
}) {
  const navigate = useNavigate();

  // Lazy-load payments only when expanded
  const { data: payments = [] } = useQuery({
    queryKey: ["fees-summary-payments", student.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("payments")
        .select("amount_paid, payment_date, fee_type_id, fee_types(fee_name)")
        .eq("student_id", student.id)
        .order("payment_date", { ascending: false });
      return data ?? [];
    },
  });

  // Build last-12-month payment status
  const monthly = useMemo(() => {
    const months: { key: string; label: string; paid: number }[] = [];
    const now = new Date();
    for (let i = 0; i < 12; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      months.push({ key, label: format(d, "MMM yyyy"), paid: 0 });
    }
    for (const p of payments as any[]) {
      const d = parseISO(p.payment_date);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const m = months.find((x) => x.key === key);
      if (m) m.paid += Number(p.amount_paid || 0);
    }
    return monthFilter === "all" ? months : months.filter((m) => m.key === monthFilter);
  }, [payments, monthFilter]);

  const lastPaid = (payments as any[])[0];
  const overdue = student.amount > 0;

  return (
    <AccordionItem value={student.id} className="border rounded-md mb-1.5 bg-card">
      <AccordionTrigger className="px-3 py-2 hover:no-underline">
        <div className="flex items-center justify-between gap-2 w-full pr-2">
          <div className="min-w-0 flex-1 text-left">
            <p className="text-sm font-medium text-foreground truncate">{student.name}</p>
            <p className="text-[11px] text-muted-foreground">
              {student.className}
              {student.sectionName ? ` - ${student.sectionName}` : ""}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {overdue && (
              <Badge variant="destructive" className="text-[10px] gap-1">
                <AlertTriangle className="h-3 w-3" /> Overdue
              </Badge>
            )}
            <span className="text-sm font-semibold text-foreground">
              {currency} {student.amount.toLocaleString()}
            </span>
          </div>
        </div>
      </AccordionTrigger>
      <AccordionContent className="px-3 pb-3 space-y-3">
        {/* Fee breakdown */}
        <div>
          <p className="text-[11px] uppercase tracking-wide text-muted-foreground mb-1">
            Fee Breakdown (Outstanding)
          </p>
          <ul className="space-y-1">
            {student.breakdown.map((b, i) => (
              <li
                key={i}
                className="flex items-center justify-between text-xs border rounded px-2 py-1"
              >
                <span className="text-foreground">{b.feeName}</span>
                <span className="font-medium">
                  {currency} {b.amount.toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        </div>

        {/* Monthly status */}
        <div>
          <p className="text-[11px] uppercase tracking-wide text-muted-foreground mb-1">
            Monthly Payment Status
          </p>
          <ul className="grid grid-cols-2 gap-1">
            {monthly.map((m) => (
              <li
                key={m.key}
                className={`flex items-center justify-between text-[11px] rounded px-2 py-1 border ${
                  m.paid > 0
                    ? "border-emerald-500/30 bg-emerald-500/5"
                    : "border-rose-500/30 bg-rose-500/5"
                }`}
              >
                <span className="text-foreground">{m.label}</span>
                <span
                  className={
                    m.paid > 0
                      ? "text-emerald-600 font-medium"
                      : "text-rose-600 font-medium"
                  }
                >
                  {m.paid > 0 ? `Paid ${currency} ${m.paid.toLocaleString()}` : "Unpaid"}
                </span>
              </li>
            ))}
          </ul>
          {lastPaid && (
            <p className="text-[10px] text-muted-foreground mt-1.5">
              Last paid: {format(parseISO(lastPaid.payment_date), "dd MMM yyyy")} —{" "}
              {currency} {Number(lastPaid.amount_paid).toLocaleString()}
            </p>
          )}
        </div>

        {/* Total + actions */}
        <div className="flex items-center justify-between border-t pt-2">
          <div>
            <p className="text-[10px] uppercase text-muted-foreground">Total Outstanding</p>
            <p className="text-base font-bold text-foreground">
              {currency} {student.amount.toLocaleString()}
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => navigate(`/student/${student.id}`)}
            >
              <History className="h-3 w-3 mr-1" /> History
            </Button>
            <Button size="sm" onClick={onCollect}>
              <Wallet2 className="h-3 w-3 mr-1" /> Collect Fee
            </Button>
          </div>
        </div>
      </AccordionContent>
    </AccordionItem>
  );
}
