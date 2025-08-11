// lib/db.ts
import * as SQLite from "expo-sqlite";

// Use the synchronous API (SDK 53)
export const db = SQLite.openDatabaseSync("guardrail.db");

export function initDb() {
  // Be safe on every boot
  db.execSync("PRAGMA foreign_keys = ON;");

  // Core tables (create if missing)
  db.execSync(`
    CREATE TABLE IF NOT EXISTS habits (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      dosing_type TEXT NOT NULL,     -- 'count' | 'duration' | 'quantity'
      unit TEXT NOT NULL,
      step INTEGER NOT NULL DEFAULT 1,
      active INTEGER NOT NULL DEFAULT 1,
      weekly_goal INTEGER NULL
    );

    CREATE TABLE IF NOT EXISTS plan_days (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,            -- YYYY-MM-DD (local)
      habit_id INTEGER NOT NULL,
      intent TEXT NOT NULL,          -- 'abstain' | 'limit' | 'free'
      limit_number INTEGER NULL,
      actual_number INTEGER NULL,    -- <-- corrected total (migration ensures it exists)
      UNIQUE(date, habit_id),
      FOREIGN KEY (habit_id) REFERENCES habits(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      habit_id INTEGER NOT NULL,
      kind TEXT NOT NULL,            -- 'log'
      value INTEGER NOT NULL,        -- amount (step-sized)
      at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (habit_id) REFERENCES habits(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS reasons (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      habit_id INTEGER NOT NULL,
      text TEXT NOT NULL,
      FOREIGN KEY (habit_id) REFERENCES habits(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS reminders (
      habit_id INTEGER NOT NULL,
      minute INTEGER NOT NULL,       -- minute of day (0..1439)
      UNIQUE(habit_id, minute)
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT
    );

    CREATE TABLE IF NOT EXISTS habit_rules (
      habit_id INTEGER NOT NULL,
      kind TEXT NOT NULL,            -- 'weekday' | 'weekend'
      intent TEXT NOT NULL,
      limit_number INTEGER NULL,
      UNIQUE(habit_id, kind),
      FOREIGN KEY (habit_id) REFERENCES habits(id) ON DELETE CASCADE
    );
  `);

  // --- Migrations for existing installs ---

  // Ensure plan_days.actual_number exists (older DBs won’t have it)
  if (!columnExists("plan_days", "actual_number")) {
    db.execSync(`ALTER TABLE plan_days ADD COLUMN actual_number INTEGER NULL;`);
  }

  // Ensure helpful indexes
  db.execSync(`
    CREATE INDEX IF NOT EXISTS idx_events_habit_date ON events(habit_id, at);
    CREATE INDEX IF NOT EXISTS idx_plan_days_habit_date ON plan_days(habit_id, date);
  `);
}

function columnExists(table: string, column: string): boolean {
  const rows = db.getAllSync<any>(`PRAGMA table_info(${table});`);
  return rows.some((r) => (r.name as string).toLowerCase() === column.toLowerCase());
}

// ---- Date helpers (local, simple) ----
export function getTodayStr(d: Date = new Date()) {
  return getDateStr(d);
}
export function getYdayStr(d: Date = new Date()) {
  return getDateStr(addDays(d, -1));
}
export function getDateStr(d: Date) {
  const y = d.getFullYear();
  const m = (d.getMonth() + 1).toString().padStart(2, "0");
  const day = d.getDate().toString().padStart(2, "0");
  return `${y}-${m}-${day}`;
}
export function addDays(d: Date, n: number) {
  const c = new Date(d);
  c.setDate(c.getDate() + n);
  return c;
}
