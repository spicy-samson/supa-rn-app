import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

/**
 * Day model is implicit: a day == its `entryDate` string ("YYYY-MM-DD").
 * Calendar dots = distinct entryDate across both tables. No separate day table
 * until per-day metadata is needed.
 *
 * Sync-ready columns (updatedAt / version / deletedAt) exist from v1 so adding
 * last-write-wins backup later needs no migration. deletedAt = soft-delete
 * tombstone (a hard delete can't propagate to other devices).
 */

export const entries = sqliteTable("entries", {
  id: text("id").primaryKey(),
  entryDate: text("entry_date").notNull().unique(),
  content: text("content").notNull().default(""),
  mood: integer("mood"), // 0-4 index into MOODS, nullable
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  deletedAt: integer("deleted_at", { mode: "timestamp_ms" }),
  version: integer("version").notNull().default(1),
});

export const tasks = sqliteTable("tasks", {
  id: text("id").primaryKey(),
  entryDate: text("entry_date").notNull(),
  label: text("label").notNull(),
  isDone: integer("is_done", { mode: "boolean" }).notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  deletedAt: integer("deleted_at", { mode: "timestamp_ms" }),
  version: integer("version").notNull().default(1),
});


export const settings = sqliteTable("settings", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  value: text("value"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  deletedAt: integer("deleted_at", { mode: "timestamp_ms" }),
  version: integer("version").notNull().default(1),
});

export type Entry = typeof entries.$inferSelect;
export type Task = typeof tasks.$inferSelect;
