import { useState, useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Wallet, ChevronDown, ChevronUp, BellRing, BellOff } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useSchoolSettings } from "@/hooks/useSchoolSettings";

const NOTIFIED_KEY = "erp_parent_notified_v1";

function loadNotified(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(NOTIFIED_KEY) || "[]"));
  } catch {
    return new Set();
  }
}

function saveNotified(s: Set<string>) {
  localStorage.setItem(NOTIFIED_KEY, JSON.stringify(Array.from(s)));
}

/**
 * Consolidated Fees Summary — Outstanding (no due_date column in schema, so all unpaid are Outstanding).
 * Shows student name + amount due, with parent_notified flag (local-only).
 * Alerts persist until paid OR marked notified.
 */
export function FeesSummaryCard() {
  const navigate = useNavigate();
  const { settings } = useSchoolSettings();
  const currency = settings?.currency || "Rs.";
  const [expanded, setExpanded] = useState(false);
  const [notified, setNotified] = useState<Set<string>>(loadNotified());

  const { data: rows = [] } = useQuery({
    queryKey: ["fees-summary-rows"],
    queryFn: async () => {
      const { data } = await supabase
        .from("student_fees")
        .select("student_id, remaining_amount, students(full_name)")
        .gt("remaining_amount", 0);
      return data ?? [];
    },
  });

  // Aggregate per student
  const perStudent = useMemo(() => {
    const map = new Map<string, { name: string; amount: number }>();
    for (const r of rows as any[]) {
      const sid = r.student_id;
      const name = r.students?.full_name || "Unknown";
      const cur = map.get(sid) || { name, amount: 0 };
      cur.amount += Number(r.remaining_amount || 0);
      map.set(sid, cur);
    }
    return Array.from(map.entries())
      .map(([id, v]) => ({ id, ...v }))
      .sort((a, b) => b.amount - a.amount);
  }, [rows]);

  // Show alerts only for those not yet paid AND not yet marked notified
  const activeAlerts = perStudent.filter((s) => !notified.has(s.id));

  // Cleanup: drop notified flags for students that have paid (no longer in list)
  useEffect(() => {
    const stillUnpaid = new Set(perStudent.map((s) => s.id));
    const next = new Set(Array.from(notified).filter((id) => stillUnpaid.has(id)));
    if (next.size !== notified.size) {
      setNotified(next);
      saveNotified(next);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [perStudent.length]);

  if (perStudent.length === 0) return null;

  const toggleNotified = (id: string) => {
    const next = new Set(notified);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setNotified(next);
    saveNotified(next);
  };

  const visible = expanded ? perStudent : perStudent.slice(0, 4);

  return (
    <Card className="mb-6 border-amber-500/30">
      <CardContent className="p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Wallet className="h-4 w-4 text-amber-600" />
            <p className="text-sm font-semibold text-foreground">Fees Summary</p>
            <Badge variant="outline" className="text-[10px]">
              {activeAlerts.length} active
            </Badge>
          </div>
          <Button size="sm" variant="ghost" onClick={() => navigate("/fees?tab=cashier")}>
            Open Cashier
          </Button>
        </div>

        <div className="text-[11px] uppercase tracking-wide text-muted-foreground">
          🟡 Outstanding fees
        </div>

        <ul className="space-y-1.5">
          {visible.map((s) => {
            const isNotified = notified.has(s.id);
            return (
              <li
                key={s.id}
                className="flex items-center justify-between gap-2 rounded-md border bg-card p-2"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-foreground truncate">{s.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {currency} {s.amount.toLocaleString()} due ·{" "}
                    <span className={isNotified ? "text-emerald-600" : "text-destructive"}>
                      {isNotified ? "Parent informed" : "Not informed"}
                    </span>
                  </p>
                </div>
                <Button
                  size="sm"
                  variant={isNotified ? "outline" : "secondary"}
                  className="h-7 text-xs"
                  onClick={() => toggleNotified(s.id)}
                  title={isNotified ? "Mark as not informed" : "Mark parent as informed"}
                >
                  {isNotified ? (
                    <>
                      <BellOff className="h-3 w-3 mr-1" /> Informed
                    </>
                  ) : (
                    <>
                      <BellRing className="h-3 w-3 mr-1" /> Inform
                    </>
                  )}
                </Button>
              </li>
            );
          })}
        </ul>

        {perStudent.length > 4 && (
          <Button
            variant="ghost"
            size="sm"
            className="w-full text-xs"
            onClick={() => setExpanded((v) => !v)}
          >
            {expanded ? (
              <>
                <ChevronUp className="h-3 w-3 mr-1" /> Show less
              </>
            ) : (
              <>
                <ChevronDown className="h-3 w-3 mr-1" /> Show all {perStudent.length}
              </>
            )}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
