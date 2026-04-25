import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { DollarSign, CheckCircle2, ChevronRight } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useSchoolSettings } from "@/hooks/useSchoolSettings";

/**
 * Top-of-dashboard financial visibility card.
 * Sums student_fees.remaining_amount > 0 → "Rs. {x} outstanding from parents".
 */
export function FinancialOutstandingCard() {
  const navigate = useNavigate();
  const { settings } = useSchoolSettings();
  const currency = settings?.currency || "Rs.";

  const { data, isLoading } = useQuery({
    queryKey: ["financial-outstanding-total"],
    queryFn: async () => {
      const { data: rows } = await supabase
        .from("student_fees")
        .select("remaining_amount")
        .gt("remaining_amount", 0);
      const total = (rows ?? []).reduce(
        (s: number, r: any) => s + Number(r.remaining_amount || 0),
        0
      );
      return { total, count: rows?.length ?? 0 };
    },
  });

  if (isLoading) return null;
  const total = data?.total ?? 0;
  const hasDue = total > 0;

  return (
    <Card
      onClick={() => hasDue && navigate("/fees?tab=cashier")}
      className={`mb-6 ${hasDue ? "cursor-pointer border-destructive/30 bg-destructive/5 hover:bg-destructive/10" : "border-emerald-500/30 bg-emerald-500/5"}`}
    >
      <CardContent className="p-4 flex items-center gap-4">
        <div
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-lg ${
            hasDue ? "bg-destructive/10 text-destructive" : "bg-emerald-500/10 text-emerald-600"
          }`}
        >
          {hasDue ? <DollarSign className="h-6 w-6" /> : <CheckCircle2 className="h-6 w-6" />}
        </div>
        <div className="flex-1 min-w-0">
          {hasDue ? (
            <>
              <p className="text-xs text-muted-foreground">Total outstanding from parents</p>
              <p className="text-xl font-bold text-foreground">
                {currency} {total.toLocaleString()}
              </p>
              <p className="text-xs text-muted-foreground">Click to review and collect</p>
            </>
          ) : (
            <>
              <p className="text-sm font-semibold text-foreground">No outstanding fees</p>
              <p className="text-xs text-muted-foreground">All parents are up to date</p>
            </>
          )}
        </div>
        {hasDue && <ChevronRight className="h-5 w-5 text-muted-foreground shrink-0" />}
      </CardContent>
    </Card>
  );
}
