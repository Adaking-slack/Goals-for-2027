import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import {
  addDaysLocalIso,
  getIsoWeekStart,
  isHabitScheduledOnDate,
  parseLocalIso,
  toLocalIsoDate,
  todayLocalIso,
} from '../calculations';
import { DAY_OF_WEEK_SHORT, HABIT_LOG_STATUS_LABELS } from '../constants';
import { habitsRepository } from '../repository';
import { useHabits } from '../useHabits';
import { HabitLogModal } from '../components/HabitLogModal';
import { HABIT_LOG_BADGE_CLASS, HABIT_LOG_DOT_CLASS } from '../components/statusStyles';
import type { Habit, HabitLog, HabitLogStatus } from '../types';

type ViewMode = 'month' | 'week' | 'day';
type StatusFilter = '' | HabitLogStatus | 'not_due';

export function HabitCalendarPage() {
  const { snapshot, loading, error, refresh } = useHabits();
  const [searchParams] = useSearchParams();
  const today = todayLocalIso();

  const [viewMode, setViewMode] = useState<ViewMode>('month');
  const [cursorDate, setCursorDate] = useState(today);
  const [habitFilter, setHabitFilter] = useState(() => searchParams.get('habit') ?? '');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [routineFilter, setRoutineFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('');
  const [selectedDay, setSelectedDay] = useState(today);

  const [logTarget, setLogTarget] = useState<{
    habit: Habit;
    date: string;
    log: HabitLog | null;
  } | null>(null);

  useEffect(() => {
    const h = searchParams.get('habit');
    if (h) setHabitFilter(h);
  }, [searchParams]);

  const logLookup = useMemo(() => {
    const map = new Map<string, HabitLog>();
    for (const l of snapshot.logs) map.set(`${l.habitId}__${l.date}`, l);
    return map;
  }, [snapshot.logs]);

  const categoryById = useMemo(
    () => new Map(snapshot.categories.map((c) => [c.id, c.name])),
    [snapshot.categories],
  );

  const filteredHabits = useMemo(() => {
    return snapshot.habits.filter((h) => {
      if (habitFilter && h.id !== habitFilter) return false;
      if (categoryFilter && h.categoryId !== categoryFilter) return false;
      if (routineFilter === '__none__' && h.routineId !== null) return false;
      if (routineFilter && routineFilter !== '__none__' && h.routineId !== routineFilter) {
        return false;
      }
      // Show active/paused habits, or archived if specifically selected
      if (!habitFilter && h.status === 'archived') return false;
      return true;
    });
  }, [snapshot.habits, habitFilter, categoryFilter, routineFilter]);

  const getCellEntries = (dateIso: string) => {
    const items: Array<{ habit: Habit; log: HabitLog | null; status: HabitLogStatus | 'not_due' | 'due' }> = [];
    for (const h of filteredHabits) {
      const log = logLookup.get(`${h.id}__${dateIso}`) ?? null;
      const scheduled = isHabitScheduledOnDate(h, dateIso);
      if (!scheduled && !log) continue;

      let status: HabitLogStatus | 'not_due' | 'due';
      if (log) status = log.status;
      else if (dateIso > today) status = 'not_due';
      else if (dateIso < today) status = 'missed';
      else status = 'due';

      if (statusFilter) {
        if (statusFilter === 'not_due' && status !== 'not_due' && status !== 'due') continue;
        if (statusFilter !== 'not_due' && status !== statusFilter) continue;
      }
      items.push({ habit: h, log, status });
    }
    return items;
  };

  const shiftPeriod = (dir: -1 | 1) => {
    const dt = parseLocalIso(cursorDate);
    if (viewMode === 'month') {
      dt.setMonth(dt.getMonth() + dir);
      setCursorDate(toLocalIsoDate(dt));
    } else if (viewMode === 'week') {
      setCursorDate(addDaysLocalIso(cursorDate, dir * 7));
    } else {
      const next = addDaysLocalIso(cursorDate, dir);
      setCursorDate(next);
      setSelectedDay(next);
    }
  };

  const periodLabel = useMemo(() => {
    const dt = parseLocalIso(cursorDate);
    if (viewMode === 'month') {
      return new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(dt);
    }
    if (viewMode === 'week') {
      const start = getIsoWeekStart(cursorDate);
      const end = addDaysLocalIso(start, 6);
      const fmt = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
      return `${fmt.format(parseLocalIso(start))} – ${fmt.format(parseLocalIso(end))}`;
    }
    return new Intl.DateTimeFormat(undefined, {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    }).format(dt);
  }, [cursorDate, viewMode]);

  const monthCells = useMemo(() => {
    const dt = parseLocalIso(cursorDate);
    const first = new Date(dt.getFullYear(), dt.getMonth(), 1);
    const startOffset = first.getDay(); // Sun = 0
    const start = new Date(dt.getFullYear(), dt.getMonth(), 1 - startOffset);
    return Array.from({ length: 42 }, (_, idx) => {
      const cellDate = new Date(start.getFullYear(), start.getMonth(), start.getDate() + idx);
      return {
        iso: toLocalIsoDate(cellDate),
        dayNum: cellDate.getDate(),
        inCurrentMonth: cellDate.getMonth() === dt.getMonth(),
      };
    });
  }, [cursorDate]);

  const weekDates = useMemo(() => {
    const start = getIsoWeekStart(cursorDate);
    return Array.from({ length: 7 }, (_, i) => addDaysLocalIso(start, i));
  }, [cursorDate]);

  const selectedDayEntries = getCellEntries(viewMode === 'day' ? cursorDate : selectedDay);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <header className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:p-7">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-accent-text shadow-[inset_0_1px_0_rgba(255,255,255,0.78)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]">
              <CalendarDays className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="text-balance text-2xl font-semibold tracking-tight text-text-primary sm:text-3xl">
                Habit Calendar
              </h1>
              <p className="text-pretty max-w-[65ch] text-sm leading-relaxed text-text-secondary sm:text-base">
                Review completion patterns over time and tap any day or habit to log or correct
                historical entries.
              </p>
            </div>
          </div>

          <div role="group" aria-label="Calendar view mode" className="inline-flex self-start rounded-xl bg-subtle p-1 lg:self-auto">
            {(['month', 'week', 'day'] as ViewMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setViewMode(mode)}
                aria-pressed={viewMode === mode}
                className={`pressable min-h-9 cursor-pointer rounded-lg px-3.5 text-xs font-semibold capitalize ${
                  viewMode === mode
                    ? 'bg-accent-soft text-accent-text'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>
      </header>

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

      {/* Controls & Filters */}
      <section className="card-surface flex flex-col gap-3 rounded-3xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => shiftPeriod(-1)}
              aria-label="Previous period"
              className="pressable inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl bg-subtle text-text-primary hover:bg-accent-soft"
            >
              <ChevronLeft className="h-4.5 w-4.5" aria-hidden="true" />
            </button>
            <h2 className="min-w-36 text-center text-base font-semibold text-text-primary">
              {periodLabel}
            </h2>
            <button
              type="button"
              onClick={() => shiftPeriod(1)}
              aria-label="Next period"
              className="pressable inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl bg-subtle text-text-primary hover:bg-accent-soft"
            >
              <ChevronRight className="h-4.5 w-4.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => {
                setCursorDate(today);
                setSelectedDay(today);
              }}
              className="pressable ms-1 min-h-9 cursor-pointer rounded-xl bg-subtle px-3 text-xs font-semibold text-accent-text hover:bg-accent-soft"
            >
              Today
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            <select
              aria-label="Filter by habit"
              value={habitFilter}
              onChange={(e) => setHabitFilter(e.target.value)}
              className="min-h-9 max-w-44 rounded-xl border border-border-subtle bg-surface px-2.5 text-base text-text-primary sm:text-xs"
            >
              <option value="">All habits</option>
              {snapshot.habits.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                  {h.status === 'archived' ? ' (Archived)' : ''}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="min-h-9 max-w-40 rounded-xl border border-border-subtle bg-surface px-2.5 text-base text-text-primary sm:text-xs"
            >
              <option value="">All categories</option>
              {snapshot.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by routine"
              value={routineFilter}
              onChange={(e) => setRoutineFilter(e.target.value)}
              className="min-h-9 max-w-40 rounded-xl border border-border-subtle bg-surface px-2.5 text-base text-text-primary sm:text-xs"
            >
              <option value="">All routines</option>
              <option value="__none__">Standalone</option>
              {snapshot.routines.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              className="min-h-9 rounded-xl border border-border-subtle bg-surface px-2.5 text-base text-text-primary sm:text-xs"
            >
              <option value="">All statuses</option>
              <option value="completed">Completed</option>
              <option value="partial">Partially completed</option>
              <option value="missed">Missed</option>
              <option value="skipped">Skipped</option>
              <option value="not_due">Upcoming / due</option>
            </select>
          </div>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap gap-x-4 gap-y-1.5 border-t border-border-subtle pt-3 text-[11px] font-medium text-text-secondary">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-success-text" aria-hidden="true" />
            Completed
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-warning-text" aria-hidden="true" />
            Partial
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-danger-text" aria-hidden="true" />
            Missed
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-text-muted" aria-hidden="true" />
            Skipped
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full border border-border-strong bg-surface" aria-hidden="true" />
            Upcoming / due
          </span>
        </div>
      </section>

      {loading ? (
        <div className="card-surface rounded-3xl p-6 text-sm text-text-secondary">
          Loading habit calendar…
        </div>
      ) : viewMode === 'month' ? (
        <section className="card-surface overflow-hidden rounded-3xl p-3 sm:p-5">
          <div className="grid grid-cols-7 gap-1 pb-2 text-center text-[11px] font-semibold text-text-muted">
            {DAY_OF_WEEK_SHORT.map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
            {monthCells.map((cell) => {
              const entries = getCellEntries(cell.iso);
              const isSelected = cell.iso === selectedDay;
              const isToday = cell.iso === today;
              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => setSelectedDay(cell.iso)}
                  className={`pressable flex min-h-14 cursor-pointer flex-col items-start justify-between rounded-xl p-1.5 text-start transition-colors sm:min-h-20 sm:p-2 ${
                    isSelected
                      ? 'bg-accent-soft ring-2 ring-accent/40'
                      : cell.inCurrentMonth
                        ? 'bg-subtle hover:bg-accent-soft/60'
                        : 'bg-subtle/35 opacity-55 hover:bg-subtle/60'
                  }`}
                >
                  <span
                    className={`tabular-nums inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                      isToday ? 'bg-accent text-accent-ink' : 'text-text-primary'
                    }`}
                  >
                    {cell.dayNum}
                  </span>
                  {entries.length > 0 ? (
                    <div className="flex flex-wrap gap-1 pt-1">
                      {entries.slice(0, 6).map((e) => (
                        <span
                          key={e.habit.id}
                          title={`${e.habit.name}: ${
                            e.status === 'due'
                              ? 'Due today'
                              : e.status === 'not_due'
                                ? 'Upcoming'
                                : HABIT_LOG_STATUS_LABELS[e.status]
                          }`}
                          className={`h-2 w-2 rounded-full ${
                            e.status === 'due' || e.status === 'not_due'
                              ? 'border border-border-strong bg-surface'
                              : HABIT_LOG_DOT_CLASS[e.status]
                          }`}
                        />
                      ))}
                      {entries.length > 6 ? (
                        <span className="text-[9px] font-semibold text-text-muted">
                          +{entries.length - 6}
                        </span>
                      ) : null}
                    </div>
                  ) : null}
                </button>
              );
            })}
          </div>
        </section>
      ) : viewMode === 'week' ? (
        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-7">
          {weekDates.map((dateIso) => {
            const entries = getCellEntries(dateIso);
            const dt = parseLocalIso(dateIso);
            const isToday = dateIso === today;
            return (
              <div
                key={dateIso}
                className={`card-surface flex flex-col gap-2.5 rounded-2xl p-3.5 ${
                  isToday ? 'ring-2 ring-accent/40' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-text-primary">
                    {DAY_OF_WEEK_SHORT[dt.getDay()]}
                  </span>
                  <span
                    className={`tabular-nums rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      isToday ? 'bg-accent text-accent-ink' : 'bg-subtle text-text-secondary'
                    }`}
                  >
                    {dt.getDate()}
                  </span>
                </div>
                {entries.length === 0 ? (
                  <p className="text-[11px] text-text-muted">No scheduled habits</p>
                ) : (
                  <ul className="flex flex-col gap-1.5">
                    {entries.map((e) => (
                      <li key={e.habit.id}>
                        <button
                          type="button"
                          onClick={() =>
                            setLogTarget({ habit: e.habit, date: dateIso, log: e.log })
                          }
                          className="pressable flex w-full cursor-pointer items-center gap-2 rounded-xl bg-subtle px-2.5 py-2 text-start text-xs hover:bg-accent-soft"
                        >
                          <span
                            className={`h-2 w-2 shrink-0 rounded-full ${
                              e.status === 'due' || e.status === 'not_due'
                                ? 'border border-border-strong bg-surface'
                                : HABIT_LOG_DOT_CLASS[e.status]
                            }`}
                          />
                          <span className="truncate font-medium text-text-primary">
                            {e.habit.name}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </section>
      ) : null}

      {/* Day Detail Panel (shown always for Month & Day views) */}
      {viewMode !== 'week' ? (
        <section aria-labelledby="selected-day-heading" className="card-surface flex flex-col gap-3 rounded-3xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 id="selected-day-heading" className="text-base font-semibold text-text-primary">
                {viewMode === 'day' ? cursorDate : selectedDay}
                {(viewMode === 'day' ? cursorDate : selectedDay) === today ? ' (Today)' : ''}
              </h2>
              <p className="text-xs text-text-secondary">
                Click any habit below to record completion, partial progress, skip reason, or edit history.
              </p>
            </div>
          </div>

          {selectedDayEntries.length === 0 ? (
            <p className="rounded-2xl bg-subtle p-4 text-sm text-text-secondary">
              No scheduled habits match the current filters on this date.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {selectedDayEntries.map((entry) => {
                const dateForEntry = viewMode === 'day' ? cursorDate : selectedDay;
                const cat =
                  (entry.habit.categoryId && categoryById.get(entry.habit.categoryId)) ||
                  'Uncategorized';
                return (
                  <li
                    key={entry.habit.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-subtle px-4 py-3"
                  >
                    <div className="min-w-0 flex-1">
                      <Link
                        to={`/habits/${encodeURIComponent(entry.habit.id)}`}
                        className="truncate text-sm font-semibold text-text-primary hover:text-accent-text hover:underline"
                      >
                        {entry.habit.name}
                      </Link>
                      <p className="text-xs text-text-secondary">
                        {cat}
                        {entry.log?.valueCompleted !== null &&
                        entry.log?.valueCompleted !== undefined &&
                        entry.habit.targetValue
                          ? ` · ${entry.log.valueCompleted} / ${entry.habit.targetValue}${
                              entry.habit.targetUnit ? ` ${entry.habit.targetUnit}` : ''
                            }`
                          : ''}
                        {entry.log?.skipReason ? ` · ${entry.log.skipReason}` : ''}
                        {entry.log?.notes ? ` · ${entry.log.notes}` : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          entry.status === 'due' || entry.status === 'not_due'
                            ? 'bg-surface text-text-secondary'
                            : HABIT_LOG_BADGE_CLASS[entry.status]
                        }`}
                      >
                        {entry.status === 'due'
                          ? 'Due today'
                          : entry.status === 'not_due'
                            ? 'Upcoming'
                            : HABIT_LOG_STATUS_LABELS[entry.status]}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setLogTarget({
                            habit: entry.habit,
                            date: dateForEntry,
                            log: entry.log,
                          })
                        }
                        className="pressable min-h-8 cursor-pointer rounded-xl bg-accent px-3 text-xs font-semibold text-accent-ink hover:bg-accent-hover"
                      >
                        {entry.log ? 'Edit' : 'Log'}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      ) : null}

      <HabitLogModal
        open={Boolean(logTarget)}
        onClose={() => setLogTarget(null)}
        habit={logTarget?.habit ?? null}
        date={logTarget?.date ?? today}
        existingLog={logTarget?.log ?? null}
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