import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Wallet, ChevronDown, ChevronUp } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useSchoolSettings } from "@/hooks/useSchoolSettings";

/**
 * Consolidated Fees Summary — purely driven by remaining_amount.
 * Auto-clears when paid (remaining_amount = 0). No flags, no notification tracking.
 */
export function FeesSummaryCard() {
  const navigate = useNavigate();
  const { settings } = useSchoolSettings();
  const currency = settings?.currency || "Rs.";
  const [expanded, setExpanded] = useState(false);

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

  if (perStudent.length === 0) return null;

  const visible = expanded ? perStudent : perStudent.slice(0, 4);

  return (
    <Card className="mb-6 border-amber-500/30">
      <CardContent className="p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Wallet className="h-4 w-4 text-amber-600" />
            <p className="text-sm font-semibold text-foreground">Fees Summary</p>
            <Badge variant="outline" className="text-[10px]">
              {perStudent.length} outstanding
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
          {visible.map((s) => (
            <li
              key={s.id}
              className="flex items-center justify-between gap-2 rounded-md border bg-card p-2"
            >
              <p className="text-sm text-foreground truncate min-w-0 flex-1">{s.name}</p>
              <p className="text-sm font-semibold text-foreground shrink-0">
                {currency} {s.amount.toLocaleString()}
              </p>
            </li>
          ))}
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
