import { DAY_OF_WEEK_SHORT, HABIT_FREQUENCY_LABELS } from './constants';
import type {
  Habit,
  HabitCategory,
  HabitLog,
  HabitScheduleRule,
} from './types';

/** Local YYYY-MM-DD formatter (respects user's local timezone). */
export function toLocalIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function todayLocalIso(): string {
  return toLocalIsoDate(new Date());
}

export function parseLocalIso(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDaysLocalIso(iso: string, days: number): string {
  const dt = parseLocalIso(iso);
  dt.setDate(dt.getDate() + days);
  return toLocalIsoDate(dt);
}

export function diffDaysLocal(startIso: string, endIso: string): number {
  const a = parseLocalIso(startIso);
  const b = parseLocalIso(endIso);
  a.setHours(12, 0, 0, 0);
  b.setHours(12, 0, 0, 0);
  return Math.round((b.getTime() - a.getTime()) / 86_400_000);
}

export function getIsoWeekStart(iso: string): string {
  const dt = parseLocalIso(iso);
  const day = dt.getDay();
  const diff = day === 0 ? -6 : 1 - day; // Monday start
  dt.setDate(dt.getDate() + diff);
  return toLocalIsoDate(dt);
}

export function getScheduleForDate(habit: Habit, dateIso: string): HabitScheduleRule | null {
  if (!habit.scheduleHistory || habit.scheduleHistory.length === 0) return null;
  const sorted = [...habit.scheduleHistory].sort((a, b) =>
    a.effectiveFrom.localeCompare(b.effectiveFrom),
  );
  let active: HabitScheduleRule | null = null;
  for (const rule of sorted) {
    if (rule.effectiveFrom <= dateIso) active = rule;
  }
  return active ?? sorted[0];
}

export function isHabitPausedOnDate(habit: Habit, dateIso: string): boolean {
  for (const range of habit.pausedRanges ?? []) {
    if (dateIso >= range.start && (!range.end || dateIso <= range.end)) {
      return true;
    }
  }
  return false;
}

export function isHabitWithinActiveWindow(habit: Habit, dateIso: string): boolean {
  if (dateIso < habit.startDate) return false;
  if (habit.endDate && dateIso > habit.endDate) return false;
  if (habit.archivedAt && dateIso > habit.archivedAt.slice(0, 10)) return false;
  return true;
}

/**
 * Returns true if the habit is scheduled / expected on `dateIso`.
 * Flexible `times_per_week` habits are eligible every day of the week until their
 * weekly target is met, but individual unlogged days are never marked missed.
 */
export function isHabitScheduledOnDate(habit: Habit, dateIso: string): boolean {
  if (!isHabitWithinActiveWindow(habit, dateIso)) return false;
  if (isHabitPausedOnDate(habit, dateIso)) return false;

  const rule = getScheduleForDate(habit, dateIso);
  if (!rule) return false;

  const dt = parseLocalIso(dateIso);
  const dow = dt.getDay();

  switch (rule.frequency) {
    case 'daily':
      return true;
    case 'specific_days':
      return rule.daysOfWeek.includes(dow);
    case 'times_per_week':
      return true;
    case 'weekly': {
      const targetDow = rule.daysOfWeek[0] ?? parseLocalIso(habit.startDate).getDay();
      return dow === targetDow;
    }
    case 'monthly': {
      const lastDay = new Date(dt.getFullYear(), dt.getMonth() + 1, 0).getDate();
      const targetDom = Math.min(rule.dayOfMonth ?? parseLocalIso(habit.startDate).getDate(), lastDay);
      return dt.getDate() === targetDom;
    }
    case 'custom': {
      const interval = Math.max(1, rule.intervalDays ?? 1);
      const diff = diffDaysLocal(rule.effectiveFrom, dateIso);
      return diff >= 0 && diff % interval === 0;
    }
    default:
      return false;
  }
}

export function formatHabitScheduleLabel(habit: Habit, dateIso: string = todayLocalIso()): string {
  const rule = getScheduleForDate(habit, dateIso);
  if (!rule) return 'Unscheduled';

  switch (rule.frequency) {
    case 'daily':
      return 'Daily';
    case 'specific_days': {
      if (rule.daysOfWeek.length === 7) return 'Every day';
      return [...rule.daysOfWeek]
        .sort((a, b) => a - b)
        .map((d) => DAY_OF_WEEK_SHORT[d])
        .join(', ');
    }
    case 'times_per_week':
      return `${rule.timesPerPeriod}× / week`;
    case 'weekly': {
      const dow = rule.daysOfWeek[0];
      return dow !== undefined ? `Weekly (${DAY_OF_WEEK_SHORT[dow]})` : 'Weekly';
    }
    case 'monthly':
      return rule.dayOfMonth ? `Monthly (day ${rule.dayOfMonth})` : 'Monthly';
    case 'custom':
      return `Every ${rule.intervalDays ?? 2} days`;
    default:
      return HABIT_FREQUENCY_LABELS[rule.frequency];
  }
}

export interface HabitStreakResult {
  currentStreak: number;
  bestStreak: number;
  unit: 'day' | 'time' | 'week' | 'month';
}

/**
 * Frequency-aware streak calculation.
 * - Unscheduled and paused days never break a streak.
 * - Skipped logs do not count as completed.
 * - Current unfinished day/week/month does not break an active streak.
 */
export function computeHabitStreak(
  habit: Habit,
  allLogs: HabitLog[],
  todayIso: string = todayLocalIso(),
): HabitStreakResult {
  const logByDate = new Map<string, HabitLog>();
  for (const log of allLogs) {
    if (log.habitId === habit.id) logByDate.set(log.date, log);
  }

  const latestRule = getScheduleForDate(habit, todayIso);
  const frequency = latestRule?.frequency ?? 'daily';
  const effectiveStart = habit.startDate;
  const effectiveEnd = habit.endDate && habit.endDate < todayIso ? habit.endDate : todayIso;

  if (effectiveStart > effectiveEnd) {
    return {
      currentStreak: 0,
      bestStreak: 0,
      unit:
        frequency === 'daily'
          ? 'day'
          : frequency === 'monthly'
            ? 'month'
            : frequency === 'times_per_week' || frequency === 'weekly'
              ? 'week'
              : 'time',
    };
  }

  // Weekly / times_per_week streak evaluated by ISO week
  if (frequency === 'times_per_week' || frequency === 'weekly') {
    const targetPerWeek =
      frequency === 'weekly' ? 1 : Math.max(1, latestRule?.timesPerPeriod ?? 1);
    const currentWeekStart = getIsoWeekStart(todayIso);
    const firstWeekStart = getIsoWeekStart(effectiveStart);

    let weekCursor = firstWeekStart;
    const weekPassed: Array<{ weekStart: string; passed: boolean }> = [];

    while (weekCursor <= currentWeekStart) {
      let completedCount = 0;
      for (let i = 0; i < 7; i += 1) {
        const d = addDaysLocalIso(weekCursor, i);
        if (logByDate.get(d)?.status === 'completed') completedCount += 1;
      }
      const isFullyPaused = Array.from({ length: 7 }, (_, i) =>
        addDaysLocalIso(weekCursor, i),
      ).every((d) => isHabitPausedOnDate(habit, d) || d < effectiveStart || d > effectiveEnd);

      if (!isFullyPaused) {
        weekPassed.push({ weekStart: weekCursor, passed: completedCount >= targetPerWeek });
      }
      weekCursor = addDaysLocalIso(weekCursor, 7);
    }

    let best = 0;
    let running = 0;
    for (const w of weekPassed) {
      if (w.passed) {
        running += 1;
        if (running > best) best = running;
      } else if (w.weekStart !== currentWeekStart) {
        running = 0;
      }
    }

    let current = 0;
    for (let i = weekPassed.length - 1; i >= 0; i -= 1) {
      const w = weekPassed[i];
      if (w.passed) {
        current += 1;
      } else if (w.weekStart === currentWeekStart) {
        continue;
      } else {
        break;
      }
    }

    return { currentStreak: current, bestStreak: best, unit: 'week' };
  }

  // Monthly streak evaluated by calendar month
  if (frequency === 'monthly') {
    const currentYm = todayIso.slice(0, 7);
    const startDt = parseLocalIso(effectiveStart);
    let y = startDt.getFullYear();
    let m = startDt.getMonth();
    const months: Array<{ ym: string; passed: boolean }> = [];

    while (true) {
      const ym = `${y}-${String(m + 1).padStart(2, '0')}`;
      if (ym > currentYm) break;
      const completed = Array.from(logByDate.values()).some(
        (l) => l.date.startsWith(ym) && l.status === 'completed',
      );
      months.push({ ym, passed: completed });
      m += 1;
      if (m > 11) {
        m = 0;
        y += 1;
      }
    }

    let best = 0;
    let running = 0;
    for (const mo of months) {
      if (mo.passed) {
        running += 1;
        if (running > best) best = running;
      } else if (mo.ym !== currentYm) {
        running = 0;
      }
    }

    let current = 0;
    for (let i = months.length - 1; i >= 0; i -= 1) {
      if (months[i].passed) current += 1;
      else if (months[i].ym === currentYm) continue;
      else break;
    }

    return { currentStreak: current, bestStreak: best, unit: 'month' };
  }

  // Scheduled occurrence streak (daily, specific_days, custom)
  const scheduledDates: string[] = [];
  let cursor = effectiveStart;
  let guard = 0;
  while (cursor <= effectiveEnd && guard < 1500) {
    if (isHabitScheduledOnDate(habit, cursor)) {
      scheduledDates.push(cursor);
    }
    cursor = addDaysLocalIso(cursor, 1);
    guard += 1;
  }

  let best = 0;
  let running = 0;
  for (const d of scheduledDates) {
    if (logByDate.get(d)?.status === 'completed') {
      running += 1;
      if (running > best) best = running;
    } else if (d !== todayIso) {
      running = 0;
    }
  }

  let current = 0;
  for (let i = scheduledDates.length - 1; i >= 0; i -= 1) {
    const d = scheduledDates[i];
    if (logByDate.get(d)?.status === 'completed') {
      current += 1;
    } else if (d === todayIso) {
      continue;
    } else {
      break;
    }
  }

  return {
    currentStreak: current,
    bestStreak: best,
    unit: frequency === 'daily' ? 'day' : 'time',
  };
}

export interface HabitConsistencyResult {
  scheduled: number;
  completed: number;
  partial: number;
  skipped: number;
  missed: number;
  pct: number;
}

export function computeHabitConsistency(
  habit: Habit,
  allLogs: HabitLog[],
  rangeStartIso: string,
  rangeEndIso: string,
  todayIso: string = todayLocalIso(),
): HabitConsistencyResult {
  const effectiveStart = habit.startDate > rangeStartIso ? habit.startDate : rangeStartIso;
  const effectiveEnd = rangeEndIso < todayIso ? rangeEndIso : todayIso;

  if (effectiveStart > effectiveEnd) {
    return { scheduled: 0, completed: 0, partial: 0, skipped: 0, missed: 0, pct: 0 };
  }

  const logByDate = new Map<string, HabitLog>();
  for (const l of allLogs) {
    if (l.habitId === habit.id) logByDate.set(l.date, l);
  }

  // Handle times_per_week by summing weekly targets rather than 7x days
  const latestRule = getScheduleForDate(habit, effectiveEnd);
  if (latestRule?.frequency === 'times_per_week') {
    let weekCursor = getIsoWeekStart(effectiveStart);
    const lastWeek = getIsoWeekStart(effectiveEnd);
    let scheduled = 0;
    let completed = 0;
    let partial = 0;
    let skipped = 0;
    let missed = 0;

    while (weekCursor <= lastWeek) {
      const rule = getScheduleForDate(habit, weekCursor) ?? latestRule;
      const target = Math.max(1, rule.timesPerPeriod);
      const weekEnd = addDaysLocalIso(weekCursor, 6);
      const isPausedWeek = Array.from({ length: 7 }, (_, i) =>
        addDaysLocalIso(weekCursor, i),
      ).every((d) => isHabitPausedOnDate(habit, d) || d < habit.startDate);

      if (!isPausedWeek) {
        let weekComp = 0;
        let weekPart = 0;
        let weekSkip = 0;
        for (let i = 0; i < 7; i += 1) {
          const d = addDaysLocalIso(weekCursor, i);
          if (d < effectiveStart || d > effectiveEnd) continue;
          const status = logByDate.get(d)?.status;
          if (status === 'completed') weekComp += 1;
          else if (status === 'partial') weekPart += 1;
          else if (status === 'skipped') weekSkip += 1;
        }
        scheduled += target;
        completed += Math.min(target, weekComp);
        partial += weekPart;
        skipped += weekSkip;
        if (weekEnd < todayIso) {
          missed += Math.max(0, target - weekComp - weekSkip);
        }
      }
      weekCursor = addDaysLocalIso(weekCursor, 7);
    }

    const pct = scheduled > 0 ? Math.round((completed / scheduled) * 100) : 0;
    return { scheduled, completed, partial, skipped, missed, pct };
  }

  let scheduled = 0;
  let completed = 0;
  let partial = 0;
  let skipped = 0;
  let missed = 0;

  let cursor = effectiveStart;
  let guard = 0;
  while (cursor <= effectiveEnd && guard < 1500) {
    if (isHabitScheduledOnDate(habit, cursor)) {
      scheduled += 1;
      const status = logByDate.get(cursor)?.status;
      if (status === 'completed') completed += 1;
      else if (status === 'partial') partial += 1;
      else if (status === 'skipped') skipped += 1;
      else if (status === 'missed' || cursor < todayIso) missed += 1;
    }
    cursor = addDaysLocalIso(cursor, 1);
    guard += 1;
  }

  const pct = scheduled > 0 ? Math.round((completed / scheduled) * 100) : 0;
  return { scheduled, completed, partial, skipped, missed, pct };
}

export interface TodayHabitItem {
  habit: Habit;
  categoryName: string;
  scheduleLabel: string;
  log: HabitLog | null;
  streak: HabitStreakResult;
}

export interface WeeklyDayBucket {
  date: string;
  dayShort: string;
  scheduled: number;
  completed: number;
}

export interface UpcomingHabitItem {
  habit: Habit;
  categoryName: string;
  date: string;
  dayLabel: string;
}

export interface HabitDashboardSummary {
  activeHabitsCount: number;
  todayHabits: TodayHabitItem[];
  scheduledToday: number;
  completedToday: number;
  partialToday: number;
  remainingToday: number;
  dailyPct: number;
  activeStreaks: Array<{ habit: Habit; streak: HabitStreakResult }>;
  bestPerforming: Array<{ habit: Habit; pct: number }>;
  needsAttention: Array<{ habit: Habit; pct: number }>;
  weekDays: WeeklyDayBucket[];
  weekScheduled: number;
  weekCompleted: number;
  weekSkippedOrMissed: number;
  weekPct: number;
  upcomingActivities: UpcomingHabitItem[];
}

export function computeHabitDashboardSummary(
  habits: Habit[],
  logs: HabitLog[],
  categories: HabitCategory[],
  weekStartIso: string,
  todayIso: string = todayLocalIso(),
): HabitDashboardSummary {
  const categoryById = new Map(categories.map((c) => [c.id, c.name]));
  const activeHabits = habits.filter((h) => h.status === 'active' && !h.archivedAt);

  const todayHabits: TodayHabitItem[] = activeHabits
    .filter((h) => isHabitScheduledOnDate(h, todayIso))
    .map((habit) => {
      const log = logs.find((l) => l.habitId === habit.id && l.date === todayIso) ?? null;
      return {
        habit,
        categoryName: (habit.categoryId && categoryById.get(habit.categoryId)) || 'Uncategorized',
        scheduleLabel: formatHabitScheduleLabel(habit, todayIso),
        log,
        streak: computeHabitStreak(habit, logs, todayIso),
      };
    });

  const scheduledToday = todayHabits.length;
  const completedToday = todayHabits.filter((t) => t.log?.status === 'completed').length;
  const partialToday = todayHabits.filter((t) => t.log?.status === 'partial').length;
  const remainingToday = Math.max(0, scheduledToday - completedToday);
  const dailyPct = scheduledToday > 0 ? Math.round((completedToday / scheduledToday) * 100) : 0;

  // Streaks & 30-day consistency
  const thirtyDaysAgo = addDaysLocalIso(todayIso, -29);
  const streakRows = activeHabits.map((habit) => ({
    habit,
    streak: computeHabitStreak(habit, logs, todayIso),
    consistency: computeHabitConsistency(habit, logs, thirtyDaysAgo, todayIso, todayIso),
  }));

  const activeStreaks = streakRows
    .filter((r) => r.streak.currentStreak > 0)
    .sort((a, b) => b.streak.currentStreak - a.streak.currentStreak)
    .slice(0, 6);

  const withScheduled = streakRows.filter((r) => r.consistency.scheduled >= 2);
  const bestPerforming = [...withScheduled]
    .filter((r) => r.consistency.pct >= 70)
    .sort((a, b) => b.consistency.pct - a.consistency.pct)
    .slice(0, 3)
    .map((r) => ({ habit: r.habit, pct: r.consistency.pct }));

  const needsAttention = [...withScheduled]
    .filter((r) => r.consistency.pct < 50)
    .sort((a, b) => a.consistency.pct - b.consistency.pct)
    .slice(0, 3)
    .map((r) => ({ habit: r.habit, pct: r.consistency.pct }));

  // Weekly overview buckets (Mon–Sun)
  const weekDays: WeeklyDayBucket[] = [];
  let weekScheduled = 0;
  let weekCompleted = 0;
  let weekSkippedOrMissed = 0;

  for (let i = 0; i < 7; i += 1) {
    const d = addDaysLocalIso(weekStartIso, i);
    const dt = parseLocalIso(d);
    let daySched = 0;
    let dayComp = 0;
    for (const h of activeHabits) {
      const rule = getScheduleForDate(h, d);
      if (!rule || rule.frequency === 'times_per_week') {
        const log = logs.find((l) => l.habitId === h.id && l.date === d);
        if (log?.status === 'completed') dayComp += 1;
        continue;
      }
      if (isHabitScheduledOnDate(h, d)) {
        daySched += 1;
        const log = logs.find((l) => l.habitId === h.id && l.date === d);
        if (log?.status === 'completed') dayComp += 1;
        else if (log?.status === 'skipped' || (log?.status === 'missed') || d < todayIso) {
          weekSkippedOrMissed += 1;
        }
      }
    }
    weekDays.push({
      date: d,
      dayShort: DAY_OF_WEEK_SHORT[dt.getDay()],
      scheduled: daySched,
      completed: dayComp,
    });
    weekScheduled += daySched;
    weekCompleted += dayComp;
  }

  // Add flexible times_per_week targets to weekly totals
  const weekEndIso = addDaysLocalIso(weekStartIso, 6);
  for (const h of activeHabits) {
    const rule = getScheduleForDate(h, weekEndIso);
    if (rule?.frequency === 'times_per_week' && isHabitWithinActiveWindow(h, weekEndIso)) {
      const isPaused = isHabitPausedOnDate(h, weekStartIso) && isHabitPausedOnDate(h, weekEndIso);
      if (!isPaused) {
        const target = Math.max(1, rule.timesPerPeriod);
        weekScheduled += target;
        let done = 0;
        for (let i = 0; i < 7; i += 1) {
          const d = addDaysLocalIso(weekStartIso, i);
          if (logs.some((l) => l.habitId === h.id && l.date === d && l.status === 'completed')) {
            done += 1;
          }
        }
        weekCompleted += Math.min(target, done);
        if (weekEndIso < todayIso) {
          weekSkippedOrMissed += Math.max(0, target - done);
        }
      }
    }
  }

  const weekPct = weekScheduled > 0 ? Math.round((weekCompleted / weekScheduled) * 100) : 0;

  // Upcoming scheduled activities (tomorrow through +7 days, skipping flexible times_per_week)
  const upcomingActivities: UpcomingHabitItem[] = [];
  for (let offset = 1; offset <= 7 && upcomingActivities.length < 8; offset += 1) {
    const d = addDaysLocalIso(todayIso, offset);
    const dayLabel =
      offset === 1
        ? 'Tomorrow'
        : new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' }).format(
            parseLocalIso(d),
          );
    for (const h of activeHabits) {
      const rule = getScheduleForDate(h, d);
      if (!rule || rule.frequency === 'times_per_week') continue;
      if (isHabitScheduledOnDate(h, d)) {
        upcomingActivities.push({
          habit: h,
          categoryName: (h.categoryId && categoryById.get(h.categoryId)) || 'Uncategorized',
          date: d,
          dayLabel,
        });
        if (upcomingActivities.length >= 8) break;
      }
    }
  }

  return {
    activeHabitsCount: activeHabits.length,
    todayHabits,
    scheduledToday,
    completedToday,
    partialToday,
    remainingToday,
    dailyPct,
    activeStreaks,
    bestPerforming,
    needsAttention,
    weekDays,
    weekScheduled,
    weekCompleted,
    weekSkippedOrMissed,
    weekPct,
    upcomingActivities,
  };
}