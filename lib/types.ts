// lib/types.ts
export type DosingType = 'count' | 'duration' | 'quantity' | 'boolean';
export type Intent = 'abstain' | 'limit' | 'free';

export type Habit = {
  id: number;
  name: string;
  type: string;
  dosing_type: DosingType;
  unit: string;
  step: number;
  active: number;
  weekly_goal?: number | null;
};

export type PlanDay = {
  id: number;
  date: string;
  habit_id: number;
  intent: Intent;
  limit_number?: number | null;
  actual_number?: number | null;
};

export type Reason = { id: number; habit_id: number; text: string };

export type HabitRule = {
  habit_id: number;
  kind: 'weekday' | 'weekend';
  intent: Intent;
  limit_number?: number | null;
};

// Insights
export type DayInsight = {
  date: string;               // YYYY-MM-DD
  intent: Intent | null;      // null if no plan
  limit: number | null;       // null if not applicable
  actual: number;             // sum of events
  onPlan: boolean | null;     // null if no plan
};
