import { and, desc, eq, gte, isNull, like, lte, sql } from "drizzle-orm";

import { newId } from "./crypto";
import { getDb } from "./index";
import { entries, tasks, type Entry, type Task } from "./schema";

export type { Entry, Task };

export type DayData = {
  entryId: string | null;
  content: string;
  mood: number | null;
  tasks: Task[];
};

/** Everything shown for one day: the entry (if any) + its live tasks. */
export async function getDay(date: string): Promise<DayData> {
  const db = await getDb();
  const [entryRow] = await db
    .select()
    .from(entries)
    .where(and(eq(entries.entryDate, date), isNull(entries.deletedAt)))
    .limit(1);
  const taskRows = await db
    .select()
    .from(tasks)
    .where(and(eq(tasks.entryDate, date), isNull(tasks.deletedAt)))
    .orderBy(tasks.sortOrder);

  return {
    entryId: entryRow?.id ?? null,
    content: entryRow?.content ?? "",
    mood: entryRow?.mood ?? null,
    tasks: taskRows,
  };
}

/**
 * Insert or update the entry for a date. `mood === undefined` leaves the
 * stored mood untouched (home-screen autosave only carries content); pass
 * `null` to explicitly clear it.
 */
export async function upsertEntry(
  date: string,
  content: string,
  mood?: number | null
): Promise<void> {
  const db = await getDb();
  const now = new Date();
  const update: Record<string, unknown> = {
    content,
    updatedAt: now,
    version: sql`${entries.version} + 1`,
  };
  if (mood !== undefined) update.mood = mood;

  await db
    .insert(entries)
    .values({
      id: await newId(),
      entryDate: date,
      content,
      mood: mood ?? null,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({ target: entries.entryDate, set: update });
}

/** Dates in a month that have any entry or task — drives the calendar dots. */
export async function getMonthDates(
  year: number,
  monthIdx: number
): Promise<Set<string>> {
  const db = await getDb();
  const pad = String(monthIdx + 1).padStart(2, "0");
  const start = `${year}-${pad}-01`;
  const lastDay = new Date(year, monthIdx + 1, 0).getDate();
  const end = `${year}-${pad}-${String(lastDay).padStart(2, "0")}`;

  const [entryDates, taskDates] = await Promise.all([
    db
      .select({ d: entries.entryDate })
      .from(entries)
      .where(
        and(
          gte(entries.entryDate, start),
          lte(entries.entryDate, end),
          isNull(entries.deletedAt)
        )
      ),
    db
      .select({ d: tasks.entryDate })
      .from(tasks)
      .where(
        and(
          gte(tasks.entryDate, start),
          lte(tasks.entryDate, end),
          isNull(tasks.deletedAt)
        )
      ),
  ]);

  const dates = new Set<string>();
  entryDates.forEach((r) => dates.add(r.d));
  taskDates.forEach((r) => dates.add(r.d));
  return dates;
}

/** History feed, newest first. Optional case-insensitive content search. */
export async function listEntries(search?: string): Promise<Entry[]> {
  const db = await getDb();
  const filters = [isNull(entries.deletedAt)];
  if (search?.trim()) filters.push(like(entries.content, `%${search.trim()}%`));
  return db
    .select()
    .from(entries)
    .where(and(...filters))
    .orderBy(desc(entries.entryDate));
}

export async function addTask(
  date: string,
  label: string,
  sortOrder: number
): Promise<Task> {
  const db = await getDb();
  const now = new Date();
  const [row] = await db
    .insert(tasks)
    .values({
      id: await newId(),
      entryDate: date,
      label,
      sortOrder,
      createdAt: now,
      updatedAt: now,
    })
    .returning();
  return row;
}

export async function setTaskDone(id: string, isDone: boolean): Promise<void> {
  const db = await getDb();
  await db
    .update(tasks)
    .set({ isDone, updatedAt: new Date(), version: sql`${tasks.version} + 1` })
    .where(eq(tasks.id, id));
}

/** Soft delete — keeps a tombstone so the delete can propagate to backup. */
export async function deleteTask(id: string): Promise<void> {
  const db = await getDb();
  await db
    .update(tasks)
    .set({ deletedAt: new Date(), version: sql`${tasks.version} + 1` })
    .where(eq(tasks.id, id));
}
