export type HabitFrequency =
  | 'daily'
  | 'specific_days'
  | 'times_per_week'
  | 'weekly'
  | 'monthly'
  | 'custom';

export type HabitTrackingMethod = 'simple' | 'quantity' | 'duration' | 'frequency';

export type HabitTimeOfDay = 'morning' | 'afternoon' | 'evening' | 'night' | 'anytime' | 'custom';

export type HabitStatus = 'active' | 'paused' | 'archived';

export type HabitLogStatus = 'completed' | 'partial' | 'missed' | 'skipped';

export interface HabitCategory {
  id: string;
  name: string;
  sortOrder: number;
  createdAt: string;
}

export interface HabitRoutine {
  id: string;
  name: string;
  description: string;
  timeOfDay: HabitTimeOfDay;
  sortOrder: number;
  createdAt: string;
}

/**
 * Versioned schedule rule. When a user changes a habit's future schedule, a new rule
 * is appended with `effectiveFrom` so historical records and streaks stay accurate.
 */
export interface HabitScheduleRule {
  effectiveFrom: string; // YYYY-MM-DD local date
  frequency: HabitFrequency;
  /** 0 = Sunday ... 6 = Saturday (used for specific_days and weekly preferred day). */
  daysOfWeek: number[];
  /** Target repetitions per week/month (used for times_per_week / frequency). */
  timesPerPeriod: number;
  /** Day of month 1–31 (used for monthly). */
  dayOfMonth: number | null;
  /** Repeat every N days starting from effectiveFrom (used for custom). */
  intervalDays: number | null;
}

export interface HabitReminder {
  enabled: boolean;
  /** HH:MM 24-hour local time. */
  time: string;
  daysOfWeek: number[];
}

export interface HabitPauseRange {
  start: string; // YYYY-MM-DD
  end: string | null; // YYYY-MM-DD or null if currently paused
}

export interface Habit {
  id: string;
  name: string;
  description: string;
  categoryId: string | null;
  routineId: string | null;
  reason: string;
  status: HabitStatus;
  trackingMethod: HabitTrackingMethod;
  /** Target quantity or duration minutes (or repetitions for frequency tracking). */
  targetValue: number | null;
  /** Unit label such as "pages", "litres", "minutes", "₦". */
  targetUnit: string;
  preferredTime: HabitTimeOfDay;
  customTimeLabel: string;
  startDate: string; // YYYY-MM-DD
  endDate: string | null; // YYYY-MM-DD
  /** Ordered ascending by effectiveFrom. Always contains at least one rule. */
  scheduleHistory: HabitScheduleRule[];
  reminder: HabitReminder;
  /** Optional link to an Annual Goal ID (supports goals without marking goal complete). */
  linkedGoalId: string | null;
  /** Optional links to specific task IDs in the shared tasks table. */
  linkedTaskIds: string[];
  /** Optional pause intervals so paused days never count as missed. */
  pausedRanges: HabitPauseRange[];
  notes: string;
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
}

/**
 * Single daily completion log per (habitId, date).
 * Enforced via Dexie compound index `[habitId+date]` and upsert logic.
 */
export interface HabitLog {
  id: string;
  habitId: string;
  date: string; // YYYY-MM-DD local date
  status: HabitLogStatus;
  /** Actual quantity completed or duration in minutes when applicable. */
  valueCompleted: number | null;
  skipReason: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface HabitChallenge {
  id: string;
  title: string;
  habitId: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  targetOccurrences: number;
  status: 'active' | 'completed' | 'cancelled';
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface HabitReview {
  id: string;
  periodType: 'weekly' | 'monthly';
  /** ISO Monday YYYY-MM-DD for weekly, YYYY-MM for monthly. */
  periodKey: string;
  maintainedWell: string;
  struggledWith: string;
  obstacles: string;
  gotEasier: string;
  scheduleAdjustments: string;
  nextFocus: string;
  createdAt: string;
  updatedAt: string;
}