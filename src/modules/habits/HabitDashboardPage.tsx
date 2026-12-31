import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Bell,
  CalendarCheck2,
  Check,
  ChevronLeft,
  ChevronRight,
  Flame,
  Plus,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import {
  addDaysLocalIso,
  computeHabitDashboardSummary,
  getIsoWeekStart,
  parseLocalIso,
  todayLocalIso,
} from './calculations';
import { HABIT_TIME_LABELS } from './constants';
import {
  getDueRemindersToday,
  getNotificationPermissionState,
  showHabitBrowserNotification,
} from './notifications';
import { habitsRepository } from './repository';
import { useHabits } from './useHabits';
import { HabitLogModal } from './components/HabitLogModal';
import type { Habit, HabitLog } from './types';

function formatWeekRangeLabel(weekStartIso: string): string {
  const start = parseLocalIso(weekStartIso);
  const end = parseLocalIso(addDaysLocalIso(weekStartIso, 6));
  const fmt = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
  return `${fmt.format(start)} – ${fmt.format(end)}`;
}

export function HabitDashboardPage() {
  const { snapshot, loading, error, refresh } = useHabits();
  const todayIso = todayLocalIso();
  const currentWeekStart = getIsoWeekStart(todayIso);

  const [selectedWeekStart, setSelectedWeekStart] = useState(currentWeekStart);
  const [busyHabitId, setBusyHabitId] = useState<string | null>(null);
  const [logModalTarget, setLogModalTarget] = useState<{
    habit: Habit;
    log: HabitLog | null;
  } | null>(null);
  const [dismissedReminderIds, setDismissedReminderIds] = useState<string[]>([]);

  const dueReminders = useMemo(
    () =>
      getDueRemindersToday(snapshot.habits, snapshot.logs, todayIso).filter(
        (h) => !dismissedReminderIds.includes(h.id),
      ),
    [snapshot.habits, snapshot.logs, todayIso, dismissedReminderIds],
  );
  const notifPermission = getNotificationPermissionState();

  const todayDisplayLabel = useMemo(
    () =>
      new Intl.DateTimeFormat(undefined, {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
      }).format(parseLocalIso(todayIso)),
    [todayIso],
  );

  const summary = useMemo(
    () =>
      computeHabitDashboardSummary(
        snapshot.habits,
        snapshot.logs,
        snapshot.categories,
        selectedWeekStart,
        todayIso,
      ),
    [snapshot.habits, snapshot.logs, snapshot.categories, selectedWeekStart, todayIso],
  );

  const handleToggleCompleteToday = async (habit: Habit, isCompleted: boolean) => {
    setBusyHabitId(habit.id);
    try {
      if (isCompleted) {
        await habitsRepository.removeLog(habit.id, todayIso);
      } else {
        await habitsRepository.upsertLog({
          habitId: habit.id,
          date: todayIso,
          status: 'completed',
          valueCompleted:
            habit.trackingMethod === 'quantity' || habit.trackingMethod === 'duration'
              ? habit.targetValue
              : 1,
        });
      }
      await refresh();
    } finally {
      setBusyHabitId(null);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      {/* Header sits directly on the main blue page background — no decorative panel */}
      <header className="flex flex-col gap-4 pt-1 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-balance text-2xl font-semibold tracking-tight text-white drop-shadow-[0_1px_12px_rgba(12,32,74,0.45)] sm:text-3xl">
            Habits Tracker
          </h1>
          <p className="text-pretty mt-1 max-w-[65ch] text-sm leading-relaxed text-white/90 drop-shadow-[0_1px_8px_rgba(12,32,74,0.4)] sm:text-base">
            {todayDisplayLabel} · Build lasting consistency across your daily, weekly, and
            custom routines.
          </p>
        </div>

        <Link
          to="/habits/list?new=1"
          className="pressable inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 self-start rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink shadow-[0_6px_18px_rgba(18,48,108,0.28)] hover:bg-accent-hover sm:self-auto"
        >
          <Plus className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
          New habit
        </Link>
      </header>

      {dueReminders.length > 0 ? (
        <section
          aria-label="Due habit reminders"
          className="card-surface flex flex-col gap-2.5 rounded-2xl border-accent/25 bg-accent-soft/80 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex min-w-0 items-start gap-2.5 text-sm text-accent-text">
            <Bell className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
            <div className="min-w-0">
              <p className="font-semibold">
                {dueReminders.length} reminder{dueReminders.length === 1 ? '' : 's'} due today
              </p>
              <p className="truncate text-xs opacity-90">
                {dueReminders.map((h) => `${h.name} (${h.reminder.time})`).join(' · ')}
                {notifPermission !== 'granted'
                  ? ' — shown in-app while LifeOS is open'
                  : ''}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {notifPermission === 'granted' ? (
              <button
                type="button"
                onClick={() => {
                  const first = dueReminders[0];
                  showHabitBrowserNotification(
                    `Habit reminder: ${first.name}`,
                    `Scheduled for ${first.reminder.time} today.`,
                  );
                }}
                className="pressable min-h-8 cursor-pointer rounded-xl bg-accent px-3 text-xs font-semibold text-accent-ink"
              >
                Notify
              </button>
            ) : null}
            <button
              type="button"
              onClick={() =>
                setDismissedReminderIds((prev) => [
                  ...prev,
                  ...dueReminders.map((h) => h.id),
                ])
              }
              className="pressable min-h-8 cursor-pointer rounded-xl bg-surface px-3 text-xs font-semibold text-text-secondary hover:text-text-primary"
            >
              Dismiss
            </button>
          </div>
        </section>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="card-surface flex flex-col gap-3 rounded-2xl border-danger-text/30 bg-danger-bg p-5 sm:flex-row sm:items-center sm:justify-between"
        >
          <span className="inline-flex items-start gap-2.5 text-sm text-danger-text">
            <AlertCircle className="mt-0.5 h-4.5 w-4.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            {error}
          </span>
          <button
            type="button"
            onClick={() => void refresh()}
            className="pressable min-h-10 shrink-0 cursor-pointer rounded-xl bg-danger-solid px-4 text-sm font-semibold text-white"
          >
            Try again
          </button>
        </div>
      ) : null}

      {/* B. Daily Progress & C. Overall Summary */}
      <section aria-label="Daily progress and habit summary" className="grid gap-4 lg:grid-cols-12">
        <div className="card-surface flex flex-col justify-between gap-4 rounded-3xl p-5 sm:p-6 lg:col-span-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-text-primary">Daily progress</h2>
              <p className="text-xs text-text-secondary">
                Calculated from habits scheduled for today.
              </p>
            </div>
            <span className="tabular-nums text-2xl font-semibold tracking-tight text-accent-text">
              {loading ? '—' : `${summary.dailyPct}%`}
            </span>
          </div>

          <div
            className="h-3 w-full overflow-hidden rounded-full bg-subtle"
            role="progressbar"
            aria-valuenow={summary.dailyPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Today's habit completion"
          >
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-300 ease-[var(--ease-out)] motion-reduce:transition-none"
              style={{
                width: `${summary.dailyPct > 0 ? Math.max(4, summary.dailyPct) : 0}%`,
              }}
            />
          </div>

          <div className="tabular-nums grid grid-cols-3 gap-2 text-center text-xs">
            <div className="rounded-xl bg-subtle p-2.5">
              <p className="text-text-muted">Scheduled</p>
              <p className="mt-0.5 text-base font-semibold text-text-primary">
                {loading ? '—' : summary.scheduledToday}
              </p>
            </div>
            <div className="rounded-xl bg-subtle p-2.5">
              <p className="text-text-muted">Completed</p>
              <p className="mt-0.5 text-base font-semibold text-success-text">
                {loading ? '—' : summary.completedToday}
              </p>
            </div>
            <div className="rounded-xl bg-subtle p-2.5">
              <p className="text-text-muted">Remaining</p>
              <p className="mt-0.5 text-base font-semibold text-warning-text">
                {loading ? '—' : summary.remainingToday}
              </p>
            </div>
          </div>
        </div>

        <ul className="grid grid-cols-2 gap-3 lg:col-span-7">
          <li className="card-surface flex flex-col justify-center rounded-2xl p-4 sm:p-5">
            <p className="text-xs font-medium text-text-secondary">Active habits</p>
            <p className="tabular-nums mt-1 text-2xl font-semibold tracking-tight text-text-primary">
              {loading ? '—' : summary.activeHabitsCount}
            </p>
            <p className="mt-0.5 text-[11px] text-text-muted">Paused & archived excluded</p>
          </li>

          <li className="card-surface flex flex-col justify-center rounded-2xl p-4 sm:p-5">
            <p className="text-xs font-medium text-text-secondary">Active streaks</p>
            <p className="tabular-nums mt-1 text-2xl font-semibold tracking-tight text-accent-text">
              {loading ? '—' : summary.activeStreaks.length}
            </p>
            <p className="mt-0.5 text-[11px] text-text-muted">Habits on a consecutive run</p>
          </li>

          <li className="card-surface flex flex-col justify-center rounded-2xl p-4 sm:p-5">
            <p className="text-xs font-medium text-text-secondary">Best performing (30d)</p>
            <p className="mt-1 truncate text-sm font-semibold text-success-text">
              {loading
                ? '—'
                : summary.bestPerforming[0]
                  ? `${summary.bestPerforming[0].habit.name} (${summary.bestPerforming[0].pct}%)`
                  : 'Not enough data yet'}
            </p>
          </li>

          <li className="card-surface flex flex-col justify-center rounded-2xl p-4 sm:p-5">
            <p className="text-xs font-medium text-text-secondary">Needs attention (30d)</p>
            <p className="mt-1 truncate text-sm font-semibold text-warning-text">
              {loading
                ? '—'
                : summary.needsAttention[0]
                  ? `${summary.needsAttention[0].habit.name} (${summary.needsAttention[0].pct}%)`
                  : 'All steady'}
            </p>
          </li>
        </ul>
      </section>

      {/* A. Today's Habits (Most prominent interactive section) */}
      <section aria-labelledby="todays-habits-heading" className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="todays-habits-heading" className="text-lg font-semibold text-text-primary">
              Today&apos;s habits
            </h2>
            <p className="text-xs text-text-secondary">
              Tap a habit to mark it completed right away, or tap again to undo.
            </p>
          </div>
          <Link
            to="/habits/list"
            className="text-xs font-semibold text-accent-text hover:underline whitespace-nowrap"
          >
            Manage habits
          </Link>
        </div>

        {loading ? (
          <div className="rounded-2xl bg-subtle p-5 text-sm text-text-secondary">
            Loading today&apos;s habits…
          </div>
        ) : summary.todayHabits.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl bg-subtle px-6 py-10 text-center">
            <CalendarCheck2 className="h-8 w-8 text-text-muted" strokeWidth={1.5} aria-hidden="true" />
            <div className="max-w-md">
              <p className="text-base font-semibold text-text-primary">
                {snapshot.habits.length === 0
                  ? 'No habits created yet'
                  : 'Nothing scheduled for today'}
              </p>
              <p className="mt-1 text-sm text-text-secondary">
                {snapshot.habits.length === 0
                  ? 'Add your first habit in My Habits and everything scheduled for today will appear right here for one-tap tracking.'
                  : 'Enjoy your unscheduled rest day, or manage your habit schedules in My Habits.'}
              </p>
            </div>
        <Link
          to="/habits/list?new=1"
          className="pressable inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover"
        >
          <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
          Create habit
        </Link>
          </div>
        ) : (
          <ul className="flex flex-col gap-2.5">
            {summary.todayHabits.map(({ habit, categoryName, scheduleLabel, log, streak }) => {
              const isDone = log?.status === 'completed';
              const isPartial = log?.status === 'partial';
              const isSkipped = log?.status === 'skipped';
              const isBusy = busyHabitId === habit.id;
              const targetProgressPct =
                habit.targetValue && habit.targetValue > 0 && log?.valueCompleted
                  ? Math.min(100, Math.round((log.valueCompleted / habit.targetValue) * 100))
                  : isDone
                    ? 100
                    : 0;

              return (
                <li
                  key={habit.id}
                  className={`flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between ${
                    isDone ? 'bg-success-bg/55' : 'bg-subtle'
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleToggleCompleteToday(habit, isDone)}
                      aria-label={isDone ? `Undo ${habit.name}` : `Mark ${habit.name} completed`}
                      aria-pressed={isDone}
                      className={`pressable mt-0.5 inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border transition-colors ${
                        isDone
                          ? 'border-success-text bg-success-text text-white'
                          : 'border-border-strong bg-surface text-text-secondary hover:border-accent hover:text-accent-text'
                      } disabled:opacity-60`}
                    >
                      {isDone ? (
                        <Check className="h-5 w-5" strokeWidth={2.5} aria-hidden="true" />
                      ) : isPartial ? (
                        <span className="h-2.5 w-2.5 rounded-full bg-warning-text" aria-hidden="true" />
                      ) : isSkipped ? (
                        <RotateCcw className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                      ) : null}
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={`/habits/${encodeURIComponent(habit.id)}`}
                          className={`truncate text-sm font-semibold hover:underline ${
                            isDone ? 'text-text-secondary line-through' : 'text-text-primary hover:text-accent-text'
                          }`}
                        >
                          {habit.name}
                        </Link>
                        <span className="rounded-lg bg-surface px-2 py-0.5 text-[10px] font-semibold text-text-secondary">
                          {categoryName}
                        </span>
                        {streak.currentStreak > 0 ? (
                          <span className="tabular-nums inline-flex items-center gap-1 rounded-lg bg-accent-soft px-2 py-0.5 text-[10px] font-semibold text-accent-text">
                            <Flame className="h-3 w-3" strokeWidth={2} aria-hidden="true" />
                            {streak.currentStreak} {streak.unit}
                            {streak.currentStreak === 1 ? '' : 's'}
                          </span>
                        ) : null}
                      </div>

                      <p className="mt-0.5 text-xs text-text-secondary">
                        {scheduleLabel}
                        {habit.preferredTime !== 'anytime'
                          ? ` · ${
                              habit.preferredTime === 'custom' && habit.customTimeLabel
                                ? habit.customTimeLabel
                                : HABIT_TIME_LABELS[habit.preferredTime]
                            }`
                          : ''}
                        {habit.targetValue
                          ? ` · Target: ${habit.targetValue}${habit.targetUnit ? ` ${habit.targetUnit}` : ''}`
                          : ''}
                        {isSkipped ? ' · Skipped' : isPartial ? ' · Partially completed' : ''}
                      </p>

                      {(habit.trackingMethod === 'quantity' ||
                        habit.trackingMethod === 'duration') &&
                      habit.targetValue ? (
                        <div className="mt-2 h-1.5 max-w-xs overflow-hidden rounded-full bg-surface">
                          <div
                            className={`h-full rounded-full ${
                              isDone ? 'bg-success-text' : 'bg-accent'
                            }`}
                            style={{ width: `${targetProgressPct}%` }}
                          />
                        </div>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5 self-end sm:self-center">
                    <button
                      type="button"
                      onClick={() => setLogModalTarget({ habit, log })}
                      aria-label={`Log details or skip ${habit.name}`}
                      className="pressable inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-border-subtle bg-surface text-text-secondary hover:bg-accent-soft hover:text-accent-text"
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleToggleCompleteToday(habit, isDone)}
                      className={`pressable min-h-9 shrink-0 cursor-pointer rounded-xl px-3.5 text-xs font-semibold ${
                        isDone
                          ? 'border border-border-strong bg-surface text-text-secondary hover:text-text-primary'
                          : 'bg-accent text-accent-ink hover:bg-accent-hover'
                      } disabled:opacity-60`}
                    >
                      {isDone ? 'Undo' : 'Complete'}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* D. Weekly Overview + E. Current Streaks */}
      <div className="grid gap-4 lg:grid-cols-12">
        <section
          aria-labelledby="weekly-overview-heading"
          className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:p-6 lg:col-span-7"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 id="weekly-overview-heading" className="text-base font-semibold text-text-primary">
                Weekly overview
              </h2>
              <p className="tabular-nums text-xs text-text-secondary">
                {formatWeekRangeLabel(selectedWeekStart)}
                {selectedWeekStart === currentWeekStart ? ' (This week)' : ''}
              </p>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setSelectedWeekStart(addDaysLocalIso(selectedWeekStart, -7))}
                aria-label="Previous week"
                className="pressable inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl bg-subtle text-text-primary hover:bg-accent-soft"
              >
                <ChevronLeft className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              </button>
              {selectedWeekStart !== currentWeekStart ? (
                <button
                  type="button"
                  onClick={() => setSelectedWeekStart(currentWeekStart)}
                  className="pressable min-h-9 cursor-pointer rounded-xl bg-subtle px-2.5 text-xs font-semibold text-accent-text hover:bg-accent-soft"
                >
                  Today
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setSelectedWeekStart(addDaysLocalIso(selectedWeekStart, 7))}
                aria-label="Next week"
                className="pressable inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl bg-subtle text-text-primary hover:bg-accent-soft"
              >
                <ChevronRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="tabular-nums grid grid-cols-3 gap-2.5 text-center text-xs">
            <div className="rounded-2xl bg-subtle p-3">
              <p className="text-text-muted">Completed</p>
              <p className="mt-0.5 text-lg font-semibold text-success-text">
                {summary.weekCompleted} / {summary.weekScheduled}
              </p>
            </div>
            <div className="rounded-2xl bg-subtle p-3">
              <p className="text-text-muted">Completion</p>
              <p className="mt-0.5 text-lg font-semibold text-accent-text">{summary.weekPct}%</p>
            </div>
            <div className="rounded-2xl bg-subtle p-3">
              <p className="text-text-muted">Missed / skipped</p>
              <p className="mt-0.5 text-lg font-semibold text-warning-text">
                {summary.weekSkippedOrMissed}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-2 pt-2">
            {summary.weekDays.map((day) => {
              const isToday = day.date === todayIso;
              const pct =
                day.scheduled > 0
                  ? Math.min(100, Math.round((day.completed / day.scheduled) * 100))
                  : day.completed > 0
                    ? 100
                    : 0;
              return (
                <div key={day.date} className="flex flex-col items-center gap-1.5">
                  <div
                    title={`${day.date}: ${day.completed} / ${day.scheduled}`}
                    className={`flex h-24 w-full max-w-9 items-end overflow-hidden rounded-xl bg-subtle p-0.5 ${
                      isToday ? 'ring-2 ring-accent/40' : ''
                    }`}
                  >
                    <div
                      className={`w-full rounded-lg transition-[height] duration-300 ease-[var(--ease-out)] motion-reduce:transition-none ${
                        pct >= 100 ? 'bg-success-text' : 'bg-accent'
                      }`}
                      style={{ height: `${pct > 0 ? Math.max(10, pct) : 0}%` }}
                    />
                  </div>
                  <span
                    className={`text-[11px] font-semibold ${
                      isToday ? 'text-accent-text' : 'text-text-secondary'
                    }`}
                  >
                    {day.dayShort}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        <section
          aria-labelledby="current-streaks-heading"
          className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:p-6 lg:col-span-5"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 id="current-streaks-heading" className="text-base font-semibold text-text-primary">
                Current streaks
              </h2>
              <p className="text-xs text-text-secondary">
                Consecutive scheduled opportunities completed.
              </p>
            </div>
            <Flame className="h-4.5 w-4.5 text-accent-text" strokeWidth={1.75} aria-hidden="true" />
          </div>

          {summary.activeStreaks.length === 0 ? (
            <div className="rounded-2xl bg-subtle p-4 text-sm text-text-secondary">
              Complete scheduled habits to start building frequency-aware streaks.
            </div>
          ) : (
            <ul className="flex flex-col gap-2">
              {summary.activeStreaks.map(({ habit, streak }) => (
                <li
                  key={habit.id}
                  className="flex items-center justify-between gap-3 rounded-2xl bg-subtle px-3.5 py-2.5"
                >
                  <span className="truncate text-sm font-medium text-text-primary">
                    {habit.name}
                  </span>
                  <span className="tabular-nums shrink-0 rounded-lg bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent-text">
                    {streak.currentStreak} {streak.unit}
                    {streak.currentStreak === 1 ? '' : 's'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* F. Upcoming Activities */}
      <section aria-labelledby="upcoming-habits-heading" className="card-surface flex flex-col gap-3 rounded-3xl p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <h2 id="upcoming-habits-heading" className="text-base font-semibold text-text-primary">
            Upcoming habit activities
          </h2>
          <Link
            to="/habits/calendar"
            className="text-xs font-semibold text-accent-text hover:underline whitespace-nowrap"
          >
            Open calendar
          </Link>
        </div>

        {summary.upcomingActivities.length === 0 ? (
          <p className="rounded-2xl bg-subtle p-4 text-sm text-text-secondary">
            No upcoming fixed-day habit activities in the next 7 days.
          </p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {summary.upcomingActivities.map((item) => (
              <li
                key={`${item.habit.id}-${item.date}`}
                className="flex flex-col gap-1 rounded-2xl bg-subtle p-3.5"
              >
                <p className="truncate text-sm font-semibold text-text-primary">
                  {item.habit.name}
                </p>
                <p className="tabular-nums text-xs font-medium text-accent-text">
                  {item.dayLabel}
                </p>
                <p className="text-[11px] text-text-muted">{item.categoryName}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <HabitLogModal
        open={Boolean(logModalTarget)}
        onClose={() => setLogModalTarget(null)}
        habit={logModalTarget?.habit ?? null}
        date={todayIso}
        existingLog={logModalTarget?.log ?? null}
        onSave={async (input) => {
          await habitsRepository.upsertLog(input);
          await refresh();
        }}
        onClear={async (id, d) => {
          await habitsRepository.removeLog(id, d);
          await refresh();
        }}
      />
    </div>
  );
}