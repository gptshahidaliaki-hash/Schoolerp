/**
 * LocalStorage tracker for attendance reminder cleanup.
 * Tracks only TODAY + YESTERDAY — older history is discarded.
 */
import { format, subDays } from "date-fns";

const KEY = "erp_att_discipline_v1";

type Store = { date: string; completed: boolean }[];

function load(): Store {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "[]");
  } catch {
    return [];
  }
}

function save(s: Store) {
  localStorage.setItem(KEY, JSON.stringify(s));
}

/** Prune to only today + yesterday. */
export function pruneOld() {
  const today = format(new Date(), "yyyy-MM-dd");
  const y = format(subDays(new Date(), 1), "yyyy-MM-dd");
  save(load().filter((r) => r.date === today || r.date === y));
}

export function markDayComplete(date: string) {
  const s = load().filter((r) => r.date !== date);
  s.push({ date, completed: true });
  save(s);
}

export function isDayMarkedComplete(date: string): boolean {
  return !!load().find((r) => r.date === date && r.completed);
}
