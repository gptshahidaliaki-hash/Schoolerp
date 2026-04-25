import { supabase } from "@/integrations/supabase/client";

export type AssignMode = "skip" | "overwrite";

export interface AssignResult {
  created: number;
  skipped: number;
  overwritten: number;
}

/**
 * Assign fees to a student based on the predefined fee structure of their class.
 * - No sibling auto-detection
 * - No automatic discounts
 * - Prevents duplicates (student_id + fee_type_id)
 *
 * mode:
 *   "skip"      -> keep existing student_fees rows (default, safe)
 *   "overwrite" -> reset total_amount/discount to class fee amount (only if no payments yet)
 */
export async function assignFeesForStudent(
  studentId: string,
  mode: AssignMode = "skip"
): Promise<AssignResult> {
  const result: AssignResult = { created: 0, skipped: 0, overwritten: 0 };

  const { data: student, error: sErr } = await supabase
    .from("students")
    .select("id, class_id")
    .eq("id", studentId)
    .single();
  if (sErr || !student?.class_id) return result;

  const { data: feeTypes } = await supabase
    .from("fee_types")
    .select("id, amount")
    .eq("class_id", student.class_id);
  if (!feeTypes || feeTypes.length === 0) return result;

  const { data: existing } = await supabase
    .from("student_fees")
    .select("id, fee_type_id, paid_amount")
    .eq("student_id", studentId);

  const existingMap = new Map<string, { id: string; paid_amount: number }>();
  (existing ?? []).forEach((e: any) =>
    existingMap.set(e.fee_type_id, { id: e.id, paid_amount: Number(e.paid_amount ?? 0) })
  );

  for (const ft of feeTypes) {
    const ex = existingMap.get(ft.id);
    if (!ex) {
      const { error } = await supabase.from("student_fees").insert({
        student_id: studentId,
        fee_type_id: ft.id,
        total_amount: ft.amount,
      });
      if (!error) result.created++;
    } else if (mode === "overwrite" && ex.paid_amount === 0) {
      const { error } = await supabase
        .from("student_fees")
        .update({ total_amount: ft.amount, discount_amount: 0 })
        .eq("id", ex.id);
      if (!error) result.overwritten++;
      else result.skipped++;
    } else {
      result.skipped++;
    }
  }

  return result;
}
