// lib/store.ts
import { create } from 'zustand';
import { db, initDb, getTodayStr, getYdayStr, getDateStr, addDays } from './db';
import type { Habit, Intent, PlanDay, Reason, DosingType, HabitRule, DayInsight } from './types';
import { sendBlunt, sendSupportive, scheduleDailyCheckIn, scheduleTodayAt } from './notify';

type Store = {
  ready: boolean;

  habits: Habit[];
  activeHabits: Habit[];
  currentHabitId: number | null;

  today: PlanDay | null;
  todayTotal: number;

  // NEW: yesterday
  ydayPlan: PlanDay | null;
  ydayActual: number;

  reasons: Reason[];
  reminderTimes: number[];

  checkInHour: number;
  checkInMinute: number;

  onboarded: boolean;

  // Rules
  weekdayRule: HabitRule | null;
  weekendRule: HabitRule | null;

  bootstrap: () => Promise<void>;
  reloadToday: () => Promise<void>;
  loadYesterday: () => Promise<void>;
  saveYesterday: (actual: number) => Promise<void>;
  setCurrentHabit: (id: number) => void;

  // Habits
  addPresetHabit: (preset: PresetKey) => Promise<void>;
  addCustomHabit: (name: string, dosing: DosingType, unit: string, step: number) => Promise<void>;
  setHabitActive: (id: number, active: boolean) => Promise<void>;
  deleteHabit: (id: number) => Promise<void>;
  setWeeklyGoal: (goal: number | null) => Promise<void>;

  // Plans & logging
  setTodayPlan: (intent: Intent, limit?: number | null) => Promise<void>;
  confirmYesterday: (met: boolean, actual?: number | null) => Promise<void>;
  logAmount: (amount?: number) => Promise<void>;

  // Reasons
  loadReasons: () => Promise<void>;
  addReason: (text: string) => Promise<void>;
  deleteReason: (id: number) => Promise<void>;

  // Reminder times
  loadReminderTimes: () => Promise<void>;
  addReminderTime: (minute: number) => Promise<void>;
  removeReminderTime: (minute: number) => Promise<void>;

  // Rules
  loadRules: () => Promise<void>;
  setRule: (kind: 'weekday'|'weekend', intent: Intent, limit?: number | null) => Promise<void>;
  getDefaultForToday: () => { intent: Intent; limit: number | null } | null;

  // Settings
  loadSettings: () => Promise<void>;
  setCheckInTime: (hour: number, minute: number) => Promise<void>;
  setOnboarded: () => Promise<void>;

  // Insights
  getTrailingDays: (days: number) => DayInsight[];
  getCurrentWeekRange: () => { start: string; end: string; rangeLabel: string };
  getCurrentWeekTotal: () => number;
  getStreak: () => number;
};

export const useStore = create<Store>((set, get) => ({
  ready: false,

  habits: [],
  activeHabits: [],
  currentHabitId: null,

  today: null,
  todayTotal: 0,

  ydayPlan: null,
  ydayActual: 0,

  reasons: [],
  reminderTimes: [],

  checkInHour: 9,
  checkInMinute: 0,

  onboarded: false,

  weekdayRule: null,
  weekendRule: null,

  bootstrap: async () => {
    initDb();

    const hasAny = db.getFirstSync<{ c: number }>('SELECT COUNT(*) as c FROM habits');
    if (!hasAny || (hasAny.c ?? 0) === 0) seedPresets();

    ensurePresetShape();

    const habits = db.getAllSync<Habit>('SELECT * FROM habits ORDER BY id ASC');
    const activeHabits = habits.filter(h => h.active === 1);
    const currentHabitId = activeHabits[0]?.id ?? null;

    set({ habits, activeHabits, currentHabitId });

    await get().loadSettings();
    await get().loadReasons();
    await get().loadReminderTimes();
    await get().loadRules();
    await get().reloadToday();
    await get().loadYesterday();

    set({ ready: true });
  },

  reloadToday: async () => {
    const hid = get().currentHabitId;
    if (!hid) { set({ today: null, todayTotal: 0 }); return; }
    const today = getTodayStr();
    const plan = db.getFirstSync<PlanDay>('SELECT * FROM plan_days WHERE date = ? AND habit_id = ?', [today, hid]) ?? null;
    const sumRow = db.getFirstSync<{ s: number }>(
      "SELECT IFNULL(SUM(value),0) as s FROM events WHERE habit_id = ? AND date(at, 'localtime') = ?",
      [hid, today]
    );
    set({ today: plan, todayTotal: sumRow?.s ?? 0 });
  },

  loadYesterday: async () => {
    const hid = get().currentHabitId;
    if (!hid) { set({ ydayPlan: null, ydayActual: 0 }); return; }
    const y = getYdayStr();
    const plan = db.getFirstSync<PlanDay>('SELECT * FROM plan_days WHERE date = ? AND habit_id = ?', [y, hid]) ?? null;
    const sumRow = db.getFirstSync<{ s: number }>(
      "SELECT IFNULL(SUM(value),0) as s FROM events WHERE habit_id = ? AND date(at, 'localtime') = ?",
      [hid, y]
    );
    const actual = (plan?.actual_number ?? null) != null ? (plan!.actual_number as number) : (sumRow?.s ?? 0);
    set({ ydayPlan: plan, ydayActual: actual });
  },

  saveYesterday: async (actual) => {
    const hid = get().currentHabitId;
    if (!hid) return;
    const y = getYdayStr();
    const plan = db.getFirstSync<PlanDay>('SELECT * FROM plan_days WHERE date = ? AND habit_id = ?', [y, hid]) ?? null;

    let met = true;
    if (plan) {
      if (plan.intent === 'abstain') met = actual === 0;
      else if (plan.intent === 'limit') met = (plan.limit_number ?? Infinity) >= actual;
      else met = true;
    }
    await get().confirmYesterday(met, actual);
    await get().loadYesterday();
  },

  setCurrentHabit: (id) => {
    set({ currentHabitId: id });
    get().loadReasons();
    get().loadReminderTimes();
    get().loadRules();
    get().reloadToday();
    get().loadYesterday();
  },

  addPresetHabit: async (preset) => {
    const p = PRESETS[preset];
    if (!p) return;

    const existing = db.getFirstSync<Habit>('SELECT * FROM habits WHERE type = ?', [p.type]);
    if (existing) {
      db.runSync('UPDATE habits SET active = 1, dosing_type = ?, unit = ?, step = ?, name = ? WHERE id = ?',
        [p.dosing_type, p.unit, p.step, p.name, existing.id]);
    } else {
      db.runSync(
        'INSERT INTO habits (name, type, dosing_type, unit, step, active, weekly_goal) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [p.name, p.type, p.dosing_type, p.unit, p.step, 1, p.weekly_goal ?? null]
      );
    }

    const habits = db.getAllSync<Habit>('SELECT * FROM habits ORDER BY id ASC');
    const activeHabits = habits.filter(h => h.active === 1);
    set({ habits, activeHabits, currentHabitId: activeHabits[activeHabits.length - 1]?.id ?? get().currentHabitId });
    await get().loadReasons();
    await get().loadReminderTimes();
    await get().loadRules();
    await get().reloadToday();
    await get().loadYesterday();
  },

  addCustomHabit: async (name, dosing, unit, step) => {
    const clean = name.trim();
    if (!clean) return;
    db.runSync('INSERT INTO habits (name, type, dosing_type, unit, step, active) VALUES (?, ?, ?, ?, ?, ?)', [
      clean, 'custom', dosing, unit.trim(), step, 1,
    ]);
    const habits = db.getAllSync<Habit>('SELECT * FROM habits ORDER BY id ASC');
    const activeHabits = habits.filter(h => h.active === 1);
    set({ habits, activeHabits, currentHabitId: activeHabits[activeHabits.length - 1]?.id ?? get().currentHabitId });
    await get().loadReasons();
    await get().loadReminderTimes();
    await get().loadRules();
    await get().reloadToday();
    await get().loadYesterday();
  },

  setHabitActive: async (id, active) => {
    db.runSync('UPDATE habits SET active = ? WHERE id = ?', [active ? 1 : 0, id]);
    const habits = db.getAllSync<Habit>('SELECT * FROM habits ORDER BY id ASC');
    const activeHabits = habits.filter(h => h.active === 1);
    let current = get().currentHabitId;
    if (current && !activeHabits.find(h => h.id === current)) current = activeHabits[0]?.id ?? null;
    set({ habits, activeHabits, currentHabitId: current });
    await get().loadReasons();
    await get().loadReminderTimes();
    await get().loadRules();
    await get().reloadToday();
    await get().loadYesterday();
  },

  deleteHabit: async (id) => {
    db.runSync('UPDATE habits SET active = 0 WHERE id = ?', [id]);
    const habits = db.getAllSync<Habit>('SELECT * FROM habits ORDER BY id ASC');
    const activeHabits = habits.filter(h => h.active === 1);
    let current = get().currentHabitId;
    if (current === id) current = activeHabits[0]?.id ?? null;
    set({ habits, activeHabits, currentHabitId: current });
    await get().loadReasons();
    await get().loadReminderTimes();
    await get().loadRules();
    await get().reloadToday();
    await get().loadYesterday();
  },

  setWeeklyGoal: async (goal) => {
    const hid = get().currentHabitId;
    if (!hid) return;
    db.runSync('UPDATE habits SET weekly_goal = ? WHERE id = ?', [goal ?? null, hid]);
    const habits = db.getAllSync<Habit>('SELECT * FROM habits ORDER BY id ASC');
    const activeHabits = habits.filter(h => h.active === 1);
    set({ habits, activeHabits });
  },

  setTodayPlan: async (intent, limit) => {
    const hid = get().currentHabitId;
    if (!hid) return;
    const todayStr = getTodayStr();
    db.runSync(
      'INSERT OR REPLACE INTO plan_days (date, habit_id, intent, limit_number) VALUES (?, ?, ?, ?)',
      [todayStr, hid, intent, limit ?? null]
    );
    const existing = get().today;
    const updated: PlanDay = {
      id: existing?.id ?? -1,
      date: todayStr,
      habit_id: hid,
      intent,
      limit_number: limit ?? null,
      actual_number: existing?.actual_number ?? null,
    };
    set({ today: updated });

    const habit = get().habits.find(h => h.id === hid)!;
    const unit = habit?.unit || '';
    const label =
      intent === 'abstain' ? `Abstain from ${habit.name} today.`
      : intent === 'limit' && typeof limit === 'number' ? `Plan: up to ${limit} ${unit} for ${habit.name}.`
      : `Free day — stay intentional with ${habit.name}.`;
    const times = get().reminderTimes;
    for (const m of times) {
      const hour = Math.floor(m / 60), minute = m % 60;
      await scheduleTodayAt(hour, minute, label);
    }

    if (intent === 'abstain') await sendSupportive('Abstain day set. Line up an easy alternative for the urge window.');
    else if (intent === 'limit' && typeof limit === 'number') await sendSupportive(`Plan set: up to ${limit} ${unit}.`);
    else await sendSupportive('Free day. Stay intentional.');
  },

  confirmYesterday: async (met, actual) => {
    const hid = get().currentHabitId;
    if (!hid) return;
    const y = getYdayStr();
    const yPlan = db.getFirstSync<PlanDay>('SELECT * FROM plan_days WHERE date = ? AND habit_id = ?', [y, hid]);
    if (!yPlan) {
      db.runSync('INSERT INTO plan_days (date, habit_id, intent, limit_number, actual_number) VALUES (?, ?, ?, ?, ?)',
        [y, hid, 'free', null, actual ?? null]
      );
    } else {
      db.runSync('UPDATE plan_days SET actual_number = ? WHERE id = ?', [actual ?? null, (yPlan as any).id]);
    }
    if (met) await sendSupportive('Nice—yesterday stayed on plan.');
    else await sendBlunt('Yesterday drifted. Today is a reset—decide your plan now and stick to it.');
  },

  logAmount: async (amount) => {
    const hid = get().currentHabitId;
    if (!hid) return;
    const habit = get().habits.find(h => h.id === hid)!;
    const delta = typeof amount === 'number' ? amount : (habit.step || 1);
    db.runSync('INSERT INTO events (habit_id, kind, value) VALUES (?, ?, ?)', [hid, 'log', delta]);

    const todayStr = getTodayStr();
    const sumRow = db.getFirstSync<{ s: number }>(
      "SELECT IFNULL(SUM(value),0) as s FROM events WHERE habit_id = ? AND date(at, 'localtime') = ?",
      [hid, todayStr]
    );
    set({ todayTotal: sumRow?.s ?? 0 });
  },

  // Reasons
  loadReasons: async () => {
    const hid = get().currentHabitId;
    if (!hid) { set({ reasons: [] }); return; }
    const reasons = db.getAllSync<Reason>('SELECT id, habit_id, text FROM reasons WHERE habit_id = ? ORDER BY id DESC', [hid]);
    set({ reasons });
  },
  addReason: async (text: string) => {
    const hid = get().currentHabitId;
    if (!hid || !text.trim()) return;
    db.runSync('INSERT INTO reasons (habit_id, text) VALUES (?, ?)', [hid, text.trim()]);
    await get().loadReasons();
  },
  deleteReason: async (id: number) => {
    db.runSync('DELETE FROM reasons WHERE id = ?', [id]);
    await get().loadReasons();
  },

  // Reminder times
  loadReminderTimes: async () => {
    const hid = get().currentHabitId;
    if (!hid) { set({ reminderTimes: [] }); return; }
    const rows = db.getAllSync<{ minute: number }>('SELECT minute FROM reminders WHERE habit_id = ? ORDER BY minute ASC', [hid]);
    set({ reminderTimes: rows.map(r => r.minute) });
  },
  addReminderTime: async (minute: number) => {
    const hid = get().currentHabitId;
    if (!hid) return;
    db.runSync('INSERT OR IGNORE INTO reminders (habit_id, minute) VALUES (?, ?)', [hid, minute]);
    await get().loadReminderTimes();
  },
  removeReminderTime: async (minute: number) => {
    const hid = get().currentHabitId;
    if (!hid) return;
    db.runSync('DELETE FROM reminders WHERE habit_id = ? AND minute = ?', [hid, minute]);
    await get().loadReminderTimes();
  },

  // Rules
  loadRules: async () => {
    const hid = get().currentHabitId;
    if (!hid) { set({ weekdayRule: null, weekendRule: null }); return; }
    const weekday = db.getFirstSync<HabitRule>('SELECT habit_id, kind, intent, limit_number FROM habit_rules WHERE habit_id = ? AND kind = ?', [hid, 'weekday']) ?? null;
    const weekend = db.getFirstSync<HabitRule>('SELECT habit_id, kind, intent, limit_number FROM habit_rules WHERE habit_id = ? AND kind = ?', [hid, 'weekend']) ?? null;
    set({ weekdayRule: weekday, weekendRule: weekend });
  },
  setRule: async (kind, intent, limit) => {
    const hid = get().currentHabitId;
    if (!hid) return;
    db.runSync('INSERT OR REPLACE INTO habit_rules (habit_id, kind, intent, limit_number) VALUES (?, ?, ?, ?)', [hid, kind, intent, limit ?? null]);
    await get().loadRules();
  },
  getDefaultForToday: () => {
    const hid = get().currentHabitId;
    if (!hid) return null;
    const now = new Date();
    const dow = now.getDay(); // 0 Sun ... 6 Sat
    const isWeekend = dow === 0 || dow === 6;
    const rule = isWeekend ? get().weekendRule : get().weekdayRule;
    if (!rule) return null;
    return { intent: rule.intent, limit: rule.limit_number ?? null };
  },

  // Settings
  loadSettings: async () => {
    const rowH = db.getFirstSync<{ value: string }>('SELECT value FROM settings WHERE key = ?', ['checkInHour']);
    const rowM = db.getFirstSync<{ value: string }>('SELECT value FROM settings WHERE key = ?', ['checkInMinute']);
    const h = rowH ? parseInt(rowH.value, 10) : 9;
    const m = rowM ? parseInt(rowM.value, 10) : 0;
    const onboarded = (db.getFirstSync<{ value: string }>('SELECT value FROM settings WHERE key = ?', ['onboarded'])?.value ?? '0') === '1';
    set({ checkInHour: Number.isFinite(h) ? h : 9, checkInMinute: Number.isFinite(m) ? m : 0, onboarded });
  },
  setCheckInTime: async (hour, minute) => {
    db.runSync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', ['checkInHour', String(hour)]);
    db.runSync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', ['checkInMinute', String(minute)]);
    set({ checkInHour: hour, checkInMinute: minute });
    await scheduleDailyCheckIn(hour, minute);
    await sendSupportive(`Daily check-in set for ${fmtTime(hour, minute)}.`);
  },
  setOnboarded: async () => {
    db.runSync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', ['onboarded', '1']);
    set({ onboarded: true });
  },

  // Insights — prefer corrected totals (plan_days.actual_number) when present
  getTrailingDays: (days) => {
    const hid = get().currentHabitId;
    if (!hid) return [];
    const out: DayInsight[] = [];
    const today = new Date();
    for (let i = days - 1; i >= 0; i--) {
      const d = addDays(today, -i);
      const ds = getDateStr(d);
      const plan = db.getFirstSync<PlanDay>('SELECT * FROM plan_days WHERE date = ? AND habit_id = ?', [ds, hid]) ?? null;
      const sumRow = db.getFirstSync<{ s: number }>("SELECT IFNULL(SUM(value),0) as s FROM events WHERE habit_id = ? AND date(at, 'localtime') = ?", [hid, ds]);
      const actual = (plan?.actual_number ?? null) != null ? (plan!.actual_number as number) : (sumRow?.s ?? 0);
      let onPlan: boolean | null = null;
      if (plan) {
        if (plan.intent === 'abstain') onPlan = actual === 0;
        else if (plan.intent === 'limit') onPlan = (plan.limit_number ?? Infinity) >= actual;
        else onPlan = true;
      }
      out.push({ date: ds, intent: plan?.intent ?? null, limit: plan?.limit_number ?? null, actual, onPlan });
    }
    return out;
  },
  getCurrentWeekRange: () => {
    const today = new Date();
    const dow = (today.getDay() + 6) % 7; // Mon start
    const start = addDays(today, -dow);
    const end = addDays(start, 6);
    const startS = getDateStr(start);
    const endS = getDateStr(end);
    const rangeLabel = fmtRangeLabel(start, end);
    return { start: startS, end: endS, rangeLabel };
  },
  getCurrentWeekTotal: () => {
    const hid = get().currentHabitId;
    if (!hid) return 0;
    const { start } = get().getCurrentWeekRange();
    // Sum day-by-day so we can use corrected totals
    let total = 0;
    for (let i = 0; i < 7; i++) {
      const ds = getDateStr(addDays(new Date(start), i));
      const plan = db.getFirstSync<PlanDay>('SELECT * FROM plan_days WHERE date = ? AND habit_id = ?', [ds, hid]) ?? null;
      const sumRow = db.getFirstSync<{ s: number }>("SELECT IFNULL(SUM(value),0) as s FROM events WHERE habit_id = ? AND date(at, 'localtime') = ?", [hid, ds]);
      const actual = (plan?.actual_number ?? null) != null ? (plan!.actual_number as number) : (sumRow?.s ?? 0);
      total += actual;
    }
    return total;
  },
  getStreak: () => {
    const hid = get().currentHabitId;
    if (!hid) return 0;
    let streak = 0;
    for (let i = 0; i < 90; i++) {
      const d = addDays(new Date(), -i);
      const ds = getDateStr(d);
      const plan = db.getFirstSync<PlanDay>('SELECT * FROM plan_days WHERE date = ? AND habit_id = ?', [ds, hid]) ?? null;
      if (!plan) break;
      const sumRow = db.getFirstSync<{ s: number }>("SELECT IFNULL(SUM(value),0) as s FROM events WHERE habit_id = ? AND date(at, 'localtime') = ?", [hid, ds]);
      const actual = (plan?.actual_number ?? null) != null ? (plan!.actual_number as number) : (sumRow?.s ?? 0);
      let ok = false;
      if (plan.intent === 'abstain') ok = actual === 0;
      else if (plan.intent === 'limit') ok = (plan.limit_number ?? Infinity) >= actual;
      else ok = true;
      if (ok) streak++; else break;
    }
    return streak;
  },
}));

function fmtTime(h: number, m: number) {
  const hh = ((h + 11) % 12) + 1;
  const ampm = h < 12 ? 'AM' : 'PM';
  return `${hh}:${m.toString().padStart(2,'0')} ${ampm}`;
}
function fmtRangeLabel(start: Date, end: Date) {
  const opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' };
  const s = start.toLocaleDateString(undefined, opts);
  const e = end.toLocaleDateString(undefined, opts);
  return `${s}–${e}`;
}

// ---------- Presets ----------
type Preset = { name: string; type: string; dosing_type: DosingType; unit: string; step: number; weekly_goal?: number };
type PresetKey =
  | 'alcohol' | 'cannabis' | 'nicotine' | 'caffeine'
  | 'snacks' | 'screen_time' | 'video_games' | 'porn';
export type { PresetKey };

const PRESETS: Record<PresetKey, Preset> = {
  alcohol:     { name: 'Alcohol',     type: 'alcohol',     dosing_type: 'count',    unit: 'drinks',   step: 1 },
  cannabis:    { name: 'Cannabis',    type: 'cannabis',    dosing_type: 'count',    unit: 'sessions', step: 1 },
  nicotine:    { name: 'Nicotine',    type: 'nicotine',    dosing_type: 'count',    unit: 'cigs',     step: 1 },
  caffeine:    { name: 'Caffeine',    type: 'caffeine',    dosing_type: 'quantity', unit: 'mg',       step: 50 },
  snacks:      { name: 'Snacks',      type: 'snacks',      dosing_type: 'count',    unit: 'servings', step: 1 },
  screen_time: { name: 'Screen time', type: 'screen_time', dosing_type: 'duration', unit: 'minutes',  step: 15 },
  video_games: { name: 'Video games', type: 'video_games', dosing_type: 'duration', unit: 'minutes',  step: 15 },
  porn:        { name: 'Porn',        type: 'porn',        dosing_type: 'duration', unit: 'minutes',  step: 15 },
};

function seedPresets() {
  Object.values(PRESETS).forEach(p => {
    db.runSync(
      'INSERT INTO habits (name, type, dosing_type, unit, step, active) VALUES (?, ?, ?, ?, ?, ?)',
      [p.name, p.type, p.dosing_type, p.unit, p.step, 0]
    );
  });
}
function ensurePresetShape() {
  Object.values(PRESETS).forEach(p => {
    const row = db.getFirstSync<Habit>('SELECT * FROM habits WHERE type = ?', [p.type]);
    if (!row) return;
    const needsUpdate =
      row.dosing_type !== p.dosing_type ||
      row.unit !== p.unit ||
      Number(row.step) !== Number(p.step) ||
      row.name !== p.name;
    if (needsUpdate) {
      db.runSync('UPDATE habits SET dosing_type = ?, unit = ?, step = ?, name = ? WHERE id = ?',
        [p.dosing_type, p.unit, p.step, p.name, row.id]);
    }
  });
}
