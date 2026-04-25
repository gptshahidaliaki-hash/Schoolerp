/**
 * School-hours helpers — uses school_settings.school_start_time / school_end_time.
 * Times are stored as "HH:MM:SS" (Postgres TIME). Compared against local clock.
 */
export type SchoolPhase = "before" | "during" | "after";

function toMinutes(t?: string | null): number | null {
  if (!t) return null;
  const [h, m] = t.split(":").map(Number);
  if (isNaN(h) || isNaN(m)) return null;
  return h * 60 + m;
}

export function getSchoolPhase(
  start?: string | null,
  end?: string | null,
  now: Date = new Date()
): SchoolPhase {
  const s = toMinutes(start) ?? 8 * 60;
  const e = toMinutes(end) ?? 14 * 60;
  const cur = now.getHours() * 60 + now.getMinutes();
  if (cur < s) return "before";
  if (cur > e) return "after";
  return "during";
}

export function formatTime12(t?: string | null): string {
  if (!t) return "";
  const [hStr, mStr] = t.split(":");
  let h = parseInt(hStr, 10);
  const m = mStr ?? "00";
  const period = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${h}:${m} ${period}`;
}
