import { supabase } from "./supabase";

export type JournalEntry = {
  id: number;
  entry_date: string;
  content: string;
};

export type ChecklistItem = {
  id: number;
  entry_date: string;
  label: string;
  is_done: boolean;
  sort_order: number;
};

export const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export const MOODS = ["😞", "😐", "🙂", "😊", "🤩"];

export function formatDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function getCalendarDays(year: number, month: number): (number | null)[] {
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length < 42) cells.push(null);
  return cells;
}

export async function fetchMonthDots(year: number, monthIdx: number) {
  const monthStart = `${year}-${String(monthIdx + 1).padStart(2, "0")}-01`;
  const lastDay = new Date(year, monthIdx + 1, 0).getDate();
  const monthEnd = `${year}-${String(monthIdx + 1).padStart(2, "0")}-${lastDay}`;

  const [journalRes, checkRes] = await Promise.all([
    supabase
      .from("journal_entries")
      .select("entry_date")
      .gte("entry_date", monthStart)
      .lte("entry_date", monthEnd),
    supabase
      .from("checklist_items")
      .select("entry_date")
      .gte("entry_date", monthStart)
      .lte("entry_date", monthEnd),
  ]);

  const dates = new Set<string>();
  journalRes.data?.forEach((r) => dates.add(r.entry_date));
  checkRes.data?.forEach((r) => dates.add(r.entry_date));
  return dates;
}
