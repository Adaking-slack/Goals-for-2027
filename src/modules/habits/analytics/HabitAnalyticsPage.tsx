import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Flame,
  Plus,
  Trash2,
  Trophy,
} from 'lucide-react';
import { ConfirmDialog } from '@/modules/content/components/ConfirmDialog';
import { ModalShell } from '@/modules/content/components/ModalShell';
import {
  addDaysLocalIso,
  computeHabitConsistency,
  computeHabitStreak,
  getIsoWeekStart,
  isHabitScheduledOnDate,
  parseLocalIso,
  todayLocalIso,
} from '../calculations';
import { habitsRepository } from '../repository';
import { useHabits } from '../useHabits';
import type { HabitChallenge } from '../types';

type PeriodMode = 'daily' | 'weekly' | 'monthly' | 'yearly';

function getPeriodBounds(mode: PeriodMode, todayIso: string): { start: string; end: string; prevStart: string; prevEnd: string; label: string; prevLabel: string } {
  const dt = parseLocalIso(todayIso);
  if (mode === 'daily') {
    const yesterday = addDaysLocalIso(todayIso, -1);
    return {
      start: todayIso,
      end: todayIso,
      prevStart: yesterday,
      prevEnd: yesterday,
      label: 'Today',
      prevLabel: 'Yesterday',
    };
  }
  if (mode === 'weekly') {
    const wStart = getIsoWeekStart(todayIso);
    return {
      start: wStart,
      end: todayIso,
      prevStart: addDaysLocalIso(wStart, -7),
      prevEnd: addDaysLocalIso(wStart, -1),
      label: 'This week',
      prevLabel: 'Last week',
    };
  }
  if (mode === 'yearly') {
    const y = dt.getFullYear();
    return {
      start: `${y}-01-01`,
      end: todayIso,
      prevStart: `${y - 1}-01-01`,
      prevEnd: `${y - 1}-12-31`,
      label: `${y}`,
      prevLabel: `${y - 1}`,
    };
  }
  const y = dt.getFullYear();
  const m = dt.getMonth();
  const mStart = `${y}-${String(m + 1).padStart(2, '0')}-01`;
  const prevEndDt = new Date(y, m, 0);
  const prevStartDt = new Date(prevEndDt.getFullYear(), prevEndDt.getMonth(), 1);
  const fmt = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return {
    start: mStart,
    end: todayIso,
    prevStart: fmt(prevStartDt),
    prevEnd: fmt(prevEndDt),
    label: 'This month',
    prevLabel: 'Last month',
  };
}

export function HabitAnalyticsPage() {
  const { snapshot, loading, error, refresh } = useHabits();
  const today = todayLocalIso();

  const [periodMode, setPeriodMode] = useState<PeriodMode>('monthly');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [selectedHabitId, setSelectedHabitId] = useState('');

  // Challenge Modal state
  const [challengeOpen, setChallengeOpen] = useState(false);
  const [chgTitle, setChgTitle] = useState('');
  const [chgHabitId, setChgHabitId] = useState('');
  const [chgStart, setChgStart] = useState(today);
  const [chgDays, setChgDays] = useState(30);
  const [chgTarget, setChgTarget] = useState(30);
  const [chgNotes, setChgNotes] = useState('');
  const [pendingDeleteChallenge, setPendingDeleteChallenge] = useState<HabitChallenge | null>(null);

  // Review state
  const [reviewPeriodType, setReviewPeriodType] = useState<'weekly' | 'monthly'>('weekly');
  const reviewPeriodKey =
    reviewPeriodType === 'weekly' ? getIsoWeekStart(today) : today.slice(0, 7);
  const [reviewFormOpen, setReviewFormOpen] = useState(false);
  const [maintainedWell, setMaintainedWell] = useState('');
  const [struggledWith, setStruggledWith] = useState('');
  const [obstacles, setObstacles] = useState('');
  const [gotEasier, setGotEasier] = useState('');
  const [scheduleAdjustments, setScheduleAdjustments] = useState('');
  const [nextFocus, setNextFocus] = useState('');
  const [busy, setBusy] = useState(false);

  const bounds = useMemo(() => getPeriodBounds(periodMode, today), [periodMode, today]);

  const activeHabits = useMemo(
    () => snapshot.habits.filter((h) => h.status !== 'archived'),
    [snapshot.habits],
  );

  const scopedHabits = useMemo(() => {
    return activeHabits.filter((h) => {
      if (selectedHabitId && h.id !== selectedHabitId) return false;
      if (categoryFilter && h.categoryId !== categoryFilter) return false;
      return true;
    });
  }, [activeHabits, selectedHabitId, categoryFilter]);

  const analytics = useMemo(() => {
    let scheduled = 0;
    let completed = 0;
    let partial = 0;
    let skipped = 0;
    let missed = 0;
    let prevScheduled = 0;
    let prevCompleted = 0;

    const perHabit = scopedHabits.map((habit) => {
      const curr = computeHabitConsistency(habit, snapshot.logs, bounds.start, bounds.end, today);
      const prev = computeHabitConsistency(
        habit,
        snapshot.logs,
        bounds.prevStart,
        bounds.prevEnd,
        today,
      );
      const streak = computeHabitStreak(habit, snapshot.logs, today);

      scheduled += curr.scheduled;
      completed += curr.completed;
      partial += curr.partial;
      skipped += curr.skipped;
      missed += curr.missed;
      prevScheduled += prev.scheduled;
      prevCompleted += prev.completed;

      return { habit, curr, prev, streak };
    });

    const overallPct = scheduled > 0 ? Math.round((completed / scheduled) * 100) : 0;
    const prevPct = prevScheduled > 0 ? Math.round((prevCompleted / prevScheduled) * 100) : null;

    // Progress by category across all active habits
    const catMap = new Map<
      string,
      { id: string; name: string; scheduled: number; completed: number }
    >();
    const catNames = new Map(snapshot.categories.map((c) => [c.id, c.name]));
    for (const h of activeHabits) {
      const id = h.categoryId ?? '__none__';
      const name = (h.categoryId && catNames.get(h.categoryId)) || 'Uncategorized';
      const c = computeHabitConsistency(h, snapshot.logs, bounds.start, bounds.end, today);
      const prev = catMap.get(id) ?? { id, name, scheduled: 0, completed: 0 };
      prev.scheduled += c.scheduled;
      prev.completed += c.completed;
      catMap.set(id, prev);
    }
    const byCategory = Array.from(catMap.values())
      .filter((c) => c.scheduled > 0)
      .map((c) => ({ ...c, pct: Math.round((c.completed / c.scheduled) * 100) }))
      .sort((a, b) => b.pct - a.pct);

    // 8-week trend bars
    const curWeekStart = getIsoWeekStart(today);
    const weeklyTrend = Array.from({ length: 8 }, (_, idx) => {
      const ws = addDaysLocalIso(curWeekStart, (idx - 7) * 7);
      const we = addDaysLocalIso(ws, 6);
      let s = 0;
      let c = 0;
      for (const h of scopedHabits) {
        const res = computeHabitConsistency(h, snapshot.logs, ws, we, today);
        s += res.scheduled;
        c += res.completed;
      }
      const label = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(
        parseLocalIso(ws),
      );
      return { weekStart: ws, label, scheduled: s, completed: c, pct: s > 0 ? Math.round((c / s) * 100) : 0 };
    });

    // 84-day (12-week) activity heatmap
    const heatmap: Array<{ date: string; completed: number; scheduled: number; ratio: number }> = [];
    for (let offset = 83; offset >= 0; offset -= 1) {
      const d = addDaysLocalIso(today, -offset);
      let s = 0;
      let c = 0;
      for (const h of scopedHabits) {
        if (isHabitScheduledOnDate(h, d)) {
          s += 1;
          if (snapshot.logs.some((l) => l.habitId === h.id && l.date === d && l.status === 'completed')) {
            c += 1;
          }
        }
      }
      heatmap.push({ date: d, completed: c, scheduled: s, ratio: s > 0 ? c / s : 0 });
    }

    const withEnoughData = perHabit.filter((r) => r.curr.scheduled >= 2);
    const bestHabits = [...withEnoughData].sort((a, b) => b.curr.pct - a.curr.pct).slice(0, 3);
    const leastConsistent = [...withEnoughData]
      .filter((r) => r.curr.pct < 70)
      .sort((a, b) => a.curr.pct - b.curr.pct)
      .slice(0, 3);

    return {
      scheduled,
      completed,
      partial,
      skipped,
      missed,
      overallPct,
      prevScheduled,
      prevPct,
      perHabit,
      byCategory,
      weeklyTrend,
      heatmap,
      bestHabits,
      leastConsistent,
    };
  }, [scopedHabits, activeHabits, snapshot.categories, snapshot.logs, bounds, today]);

  const challengeRows = useMemo(() => {
    const habitById = new Map(snapshot.habits.map((h) => [h.id, h]));
    return snapshot.challenges.map((c) => {
      const habit = habitById.get(c.habitId);
      const completed = snapshot.logs.filter(
        (l) =>
          l.habitId === c.habitId &&
          l.date >= c.startDate &&
          l.date <= c.endDate &&
          l.status === 'completed',
      ).length;
      const pct = Math.min(100, Math.round((completed / Math.max(1, c.targetOccurrences)) * 100));
      return { challenge: c, habit, completed, pct };
    });
  }, [snapshot.challenges, snapshot.habits, snapshot.logs]);

  const sortedReviews = useMemo(
    () => [...snapshot.reviews].sort((a, b) => b.periodKey.localeCompare(a.periodKey)),
    [snapshot.reviews],
  );

  const openReviewModal = (type: 'weekly' | 'monthly') => {
    setReviewPeriodType(type);
    const key = type === 'weekly' ? getIsoWeekStart(today) : today.slice(0, 7);
    const existing = snapshot.reviews.find((r) => r.periodType === type && r.periodKey === key);
    setMaintainedWell(existing?.maintainedWell ?? '');
    setStruggledWith(existing?.struggledWith ?? '');
    setObstacles(existing?.obstacles ?? '');
    setGotEasier(existing?.gotEasier ?? '');
    setScheduleAdjustments(existing?.scheduleAdjustments ?? '');
    setNextFocus(existing?.nextFocus ?? '');
    setReviewFormOpen(true);
  };

  const handleSaveChallenge = async (e: FormEvent) => {
    e.preventDefault();
    if (!chgTitle.trim() || !chgHabitId) return;
    setBusy(true);
    try {
      const endDate = addDaysLocalIso(chgStart, Math.max(1, chgDays) - 1);
      await habitsRepository.createChallenge({
        title: chgTitle,
        habitId: chgHabitId,
        startDate: chgStart,
        endDate,
        targetOccurrences: Math.max(1, chgTarget),
        notes: chgNotes,
      });
      setChallengeOpen(false);
      setChgTitle('');
      setChgNotes('');
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  const handleSaveReview = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await habitsRepository.upsertReview({
        periodType: reviewPeriodType,
        periodKey: reviewPeriodKey,
        maintainedWell,
        struggledWith,
        obstacles,
        gotEasier,
        scheduleAdjustments,
        nextFocus,
      });
      setReviewFormOpen(false);
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  // Donut arc calculation
  const totalLogsDist = Math.max(
    1,
    analytics.completed + analytics.partial + analytics.skipped + analytics.missed,
  );
  const compDeg = (analytics.completed / totalLogsDist) * 360;
  const partDeg = (analytics.partial / totalLogsDist) * 360;
  const skipDeg = (analytics.skipped / totalLogsDist) * 360;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <header className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:p-7">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-accent-text shadow-[inset_0_1px_0_rgba(255,255,255,0.78)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]">
              <BarChart3 className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="text-balance text-2xl font-semibold tracking-tight text-text-primary sm:text-3xl">
                Habit Analytics & Reviews
              </h1>
              <p className="text-pretty max-w-[65ch] text-sm leading-relaxed text-text-secondary sm:text-base">
                Analyze real consistency across scheduled opportunities, spot patterns, run
                time-bound challenges, and capture weekly or monthly reflections.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 self-start lg:self-auto">
            <button
              type="button"
              onClick={() => openReviewModal('weekly')}
              className="pressable inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-border-strong bg-subtle px-3.5 text-xs font-semibold text-text-primary hover:bg-accent-soft"
            >
              Weekly review
            </button>
            <button
              type="button"
              onClick={() => {
                setChgHabitId(activeHabits[0]?.id ?? '');
                setChallengeOpen(true);
              }}
              disabled={activeHabits.length === 0}
              className="pressable inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-4 text-xs font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-50"
            >
              <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              New challenge
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-border-subtle pt-4">
          <div role="group" aria-label="Analytics period" className="inline-flex flex-wrap rounded-xl bg-subtle p-1">
            {(['daily', 'weekly', 'monthly', 'yearly'] as PeriodMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setPeriodMode(mode)}
                aria-pressed={periodMode === mode}
                className={`pressable min-h-8 cursor-pointer rounded-lg px-3 text-xs font-semibold capitalize ${
                  periodMode === mode
                    ? 'bg-accent-soft text-accent-text'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            <select
              aria-label="Filter analytics by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="min-h-9 max-w-44 rounded-xl border border-border-subtle bg-surface px-2.5 text-base text-text-primary sm:text-xs"
            >
              <option value="">All categories</option>
              {snapshot.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter analytics by habit"
              value={selectedHabitId}
              onChange={(e) => setSelectedHabitId(e.target.value)}
              className="min-h-9 max-w-48 rounded-xl border border-border-subtle bg-surface px-2.5 text-base text-text-primary sm:text-xs"
            >
              <option value="">All habits</option>
              {activeHabits.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                </option>
              ))}
            </select>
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

      {/* Overall Consistency + Comparison + Donut */}
      <div className="grid gap-4 lg:grid-cols-12">
        <section className="card-surface flex flex-col justify-between gap-4 rounded-3xl p-5 sm:p-6 lg:col-span-5">
          <div>
            <h2 className="text-base font-semibold text-text-primary">
              Overall consistency ({bounds.label})
            </h2>
            <p className="text-xs text-text-secondary">
              {analytics.prevPct !== null && analytics.prevScheduled >= 2
                ? `Compared to ${bounds.prevLabel}: ${analytics.prevPct}% (${
                    analytics.overallPct - analytics.prevPct >= 0 ? '+' : ''
                  }${analytics.overallPct - analytics.prevPct}% pts)`
                : `Insufficient data in ${bounds.prevLabel} for comparison yet.`}
            </p>
          </div>

          <div className="flex items-center gap-5">
            <div
              className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-full"
              style={{
                background:
                  analytics.completed + analytics.partial + analytics.skipped + analytics.missed > 0
                    ? `conic-gradient(var(--success-text) 0deg ${compDeg}deg, var(--warning-text) ${compDeg}deg ${
                        compDeg + partDeg
                      }deg, var(--text-muted) ${compDeg + partDeg}deg ${
                        compDeg + partDeg + skipDeg
                      }deg, var(--danger-text) ${compDeg + partDeg + skipDeg}deg 360deg)`
                    : 'var(--bg-subtle)',
              }}
              aria-label={`Overall consistency ${analytics.overallPct}%`}
            >
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-surface">
                <span className="tabular-nums text-lg font-semibold text-text-primary">
                  {loading ? '—' : `${analytics.overallPct}%`}
                </span>
              </div>
            </div>

            <dl className="tabular-nums grid flex-1 grid-cols-2 gap-x-4 gap-y-2 text-xs">
              <div>
                <dt className="text-text-muted">Completed</dt>
                <dd className="font-semibold text-success-text">{analytics.completed}</dd>
              </div>
              <div>
                <dt className="text-text-muted">Scheduled</dt>
                <dd className="font-semibold text-text-primary">{analytics.scheduled}</dd>
              </div>
              <div>
                <dt className="text-text-muted">Partial</dt>
                <dd className="font-semibold text-warning-text">{analytics.partial}</dd>
              </div>
              <div>
                <dt className="text-text-muted">Missed / Skip</dt>
                <dd className="font-semibold text-danger-text">
                  {analytics.missed} / {analytics.skipped}
                </dd>
              </div>
            </dl>
          </div>
        </section>

        {/* 8-week trend bar chart */}
        <section className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:p-6 lg:col-span-7">
          <div>
            <h2 className="text-base font-semibold text-text-primary">8-week consistency trend</h2>
            <p className="text-xs text-text-secondary">
              Weekly completion percentage across scheduled occurrences.
            </p>
          </div>
          <div className="grid grid-cols-8 gap-2 pt-2">
            {analytics.weeklyTrend.map((w) => (
              <div key={w.weekStart} className="flex flex-col items-center gap-1.5">
                <span className="tabular-nums text-[10px] font-semibold text-text-secondary">
                  {w.scheduled > 0 ? `${w.pct}%` : '—'}
                </span>
                <div
                  title={`${w.label}: ${w.completed}/${w.scheduled} (${w.pct}%)`}
                  className="flex h-28 w-full max-w-8 items-end overflow-hidden rounded-xl bg-subtle p-0.5"
                >
                  <div
                    className={`w-full rounded-lg transition-[height] duration-300 ease-[var(--ease-out)] motion-reduce:transition-none ${
                      w.pct >= 80 ? 'bg-success-text' : 'bg-accent'
                    }`}
                    style={{ height: `${w.scheduled > 0 && w.pct > 0 ? Math.max(8, w.pct) : 0}%` }}
                  />
                </div>
                <span className="tabular-nums text-[10px] text-text-muted">{w.label.split(' ')[1] || w.label}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Category Progress + Observations */}
      <div className="grid gap-4 lg:grid-cols-12">
        <section className="card-surface flex flex-col gap-3 rounded-3xl p-5 sm:p-6 lg:col-span-6">
          <h2 className="text-base font-semibold text-text-primary">
            Progress by category ({bounds.label})
          </h2>
          {analytics.byCategory.length === 0 ? (
            <p className="rounded-2xl bg-subtle p-4 text-sm text-text-secondary">
              No scheduled category activity in this period yet.
            </p>
          ) : (
            <ul className="flex flex-col gap-2.5">
              {analytics.byCategory.map((cat) => (
                <li key={cat.id} className="flex flex-col gap-1">
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setCategoryFilter(cat.id === '__none__' ? '' : cat.id)}
                      className="cursor-pointer truncate font-semibold text-text-primary hover:text-accent-text hover:underline"
                    >
                      {cat.name}
                    </button>
                    <span className="tabular-nums shrink-0 text-text-secondary">
                      {cat.completed}/{cat.scheduled} ({cat.pct}%)
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-subtle">
                    <div
                      className="h-full rounded-full bg-accent"
                      style={{ width: `${cat.pct}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card-surface flex flex-col gap-3 rounded-3xl p-5 sm:p-6 lg:col-span-6">
          <h2 className="text-base font-semibold text-text-primary">Consistency observations</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl bg-subtle p-3.5">
              <p className="text-xs font-semibold text-success-text">Most consistent</p>
              {analytics.bestHabits.length === 0 ? (
                <p className="mt-1.5 text-xs text-text-muted">Need at least 2 occurrences.</p>
              ) : (
                <ul className="mt-2 flex flex-col gap-1.5 text-xs">
                  {analytics.bestHabits.map((r) => (
                    <li key={r.habit.id} className="flex justify-between gap-2">
                      <span className="truncate text-text-primary">{r.habit.name}</span>
                      <span className="tabular-nums shrink-0 font-semibold text-success-text">
                        {r.curr.pct}%
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-2xl bg-subtle p-3.5">
              <p className="text-xs font-semibold text-warning-text">May need schedule adjustment</p>
              {analytics.leastConsistent.length === 0 ? (
                <p className="mt-1.5 text-xs text-text-muted">Everything looks steady.</p>
              ) : (
                <ul className="mt-2 flex flex-col gap-1.5 text-xs">
                  {analytics.leastConsistent.map((r) => (
                    <li key={r.habit.id} className="flex justify-between gap-2">
                      <span className="truncate text-text-primary">{r.habit.name}</span>
                      <span className="tabular-nums shrink-0 font-semibold text-warning-text">
                        {r.curr.pct}%
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* 12-Week Activity Heatmap */}
      <section className="card-surface flex flex-col gap-3 rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-text-primary">
              12-week consistency heatmap
            </h2>
            <p className="text-xs text-text-secondary">
              Daily ratio of completed vs. scheduled habits over the last 84 days.
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-text-muted">
            <span>Less</span>
            <span className="h-3 w-3 rounded bg-subtle" aria-hidden="true" />
            <span className="h-3 w-3 rounded bg-success-text/30" aria-hidden="true" />
            <span className="h-3 w-3 rounded bg-success-text/60" aria-hidden="true" />
            <span className="h-3 w-3 rounded bg-success-text" aria-hidden="true" />
            <span>More</span>
          </div>
        </div>

        <div className="grid grid-cols-12 gap-1 sm:grid-cols-14 sm:gap-1.5">
          {analytics.heatmap.map((cell) => {
            const tone =
              cell.scheduled === 0
                ? 'bg-subtle/40'
                : cell.ratio === 0
                  ? 'bg-subtle'
                  : cell.ratio < 0.5
                    ? 'bg-success-text/30'
                    : cell.ratio < 1
                      ? 'bg-success-text/65'
                      : 'bg-success-text';
            return (
              <div
                key={cell.date}
                title={`${cell.date}: ${cell.completed}/${cell.scheduled} completed`}
                className={`aspect-square rounded-md ${tone}`}
              />
            );
          })}
        </div>
      </section>

      {/* Individual Habit Performance Table */}
      <section className="card-surface overflow-hidden rounded-3xl">
        <div className="border-b border-border-subtle px-5 py-4 sm:px-6">
          <h2 className="text-base font-semibold text-text-primary">
            Individual habit performance ({bounds.label})
          </h2>
        </div>
        {analytics.perHabit.length === 0 ? (
          <p className="px-6 py-8 text-center text-sm text-text-secondary">
            No active habits match your current filters.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-start text-sm">
              <thead>
                <tr className="border-b border-border-subtle bg-subtle/60 text-xs font-semibold text-text-secondary">
                  <th className="px-5 py-3 text-start">Habit</th>
                  <th className="px-4 py-3 text-end">Completed</th>
                  <th className="px-4 py-3 text-end">Missed</th>
                  <th className="px-4 py-3 text-end">Skipped</th>
                  <th className="px-4 py-3 text-end">Current streak</th>
                  <th className="px-4 py-3 text-end">Best</th>
                  <th className="px-5 py-3 text-end">Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {analytics.perHabit.map(({ habit, curr, streak }) => (
                  <tr key={habit.id}>
                    <td className="px-5 py-3">
                      <Link
                        to={`/habits/${encodeURIComponent(habit.id)}`}
                        className="font-semibold text-text-primary hover:text-accent-text hover:underline"
                      >
                        {habit.name}
                      </Link>
                    </td>
                    <td className="tabular-nums px-4 py-3 text-end text-success-text">
                      {curr.completed}/{curr.scheduled}
                    </td>
                    <td className="tabular-nums px-4 py-3 text-end text-danger-text">{curr.missed}</td>
                    <td className="tabular-nums px-4 py-3 text-end text-text-secondary">
                      {curr.skipped}
                    </td>
                    <td className="tabular-nums whitespace-nowrap px-4 py-3 text-end text-accent-text">
                      {streak.currentStreak > 0 ? (
                        <span className="inline-flex items-center gap-0.5 font-semibold">
                          <Flame className="h-3 w-3" aria-hidden="true" />
                          {streak.currentStreak} {streak.unit}
                          {streak.currentStreak === 1 ? '' : 's'}
                        </span>
                      ) : (
                        '0'
                      )}
                    </td>
                    <td className="tabular-nums px-4 py-3 text-end text-text-primary">
                      {streak.bestStreak}
                    </td>
                    <td className="tabular-nums px-5 py-3 text-end font-semibold text-text-primary">
                      {curr.pct}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Time-bound Habit Challenges */}
      <section className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Trophy className="h-4.5 w-4.5 text-accent-text" aria-hidden="true" />
            <h2 className="text-base font-semibold text-text-primary">Habit challenges</h2>
          </div>
          <button
            type="button"
            disabled={activeHabits.length === 0}
            onClick={() => {
              setChgHabitId(activeHabits[0]?.id ?? '');
              setChallengeOpen(true);
            }}
            className="pressable inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-xl bg-subtle px-3 text-xs font-semibold text-accent-text hover:bg-accent-soft disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add challenge
          </button>
        </div>

        {challengeRows.length === 0 ? (
          <p className="rounded-2xl bg-subtle p-4 text-sm text-text-secondary">
            Start a focused challenge like &ldquo;Read every day for 30 days&rdquo; using any habit.
          </p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {challengeRows.map(({ challenge, habit, completed, pct }) => (
              <li
                key={challenge.id}
                className="flex flex-col gap-2.5 rounded-2xl bg-subtle p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-text-primary">
                      {challenge.title}
                    </p>
                    <p className="truncate text-xs text-text-secondary">
                      {habit?.name ?? 'Habit'} · {challenge.startDate} → {challenge.endDate}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPendingDeleteChallenge(challenge)}
                    aria-label={`Delete ${challenge.title}`}
                    className="pressable inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-danger-bg hover:text-danger-text"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                <div className="h-2 overflow-hidden rounded-full bg-surface">
                  <div
                    className={`h-full rounded-full ${
                      pct >= 100 ? 'bg-success-text' : 'bg-accent'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>

                <div className="tabular-nums flex items-center justify-between text-xs text-text-secondary">
                  <span>
                    {completed} / {challenge.targetOccurrences} completed
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-text-primary">
                    {pct >= 100 ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-success-text" aria-hidden="true" />
                    ) : null}
                    {pct}%
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Weekly & Monthly Reviews */}
      <section className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-text-primary">Habit reviews</h2>
            <p className="text-xs text-text-secondary">
              Reflect weekly or monthly and revisit past reviews anytime.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => openReviewModal('weekly')}
              className="pressable min-h-9 cursor-pointer rounded-xl bg-subtle px-3 text-xs font-semibold text-accent-text hover:bg-accent-soft"
            >
              + Weekly review
            </button>
            <button
              type="button"
              onClick={() => openReviewModal('monthly')}
              className="pressable min-h-9 cursor-pointer rounded-xl bg-subtle px-3 text-xs font-semibold text-accent-text hover:bg-accent-soft"
            >
              + Monthly review
            </button>
          </div>
        </div>

        {sortedReviews.length === 0 ? (
          <p className="rounded-2xl bg-subtle p-4 text-sm text-text-secondary">
            No habit reviews saved yet. Start a weekly or monthly reflection above.
          </p>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {sortedReviews.map((r) => (
              <li key={r.id} className="flex flex-col gap-2 rounded-2xl bg-subtle p-4 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold capitalize text-text-primary">
                    {r.periodType} review · <span className="tabular-nums">{r.periodKey}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => void habitsRepository.deleteReview(r.id).then(refresh)}
                    aria-label="Delete review"
                    className="pressable inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-danger-bg hover:text-danger-text"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
                {r.maintainedWell ? (
                  <p className="text-text-secondary">
                    <strong className="text-text-primary">Maintained well:</strong> {r.maintainedWell}
                  </p>
                ) : null}
                {r.struggledWith ? (
                  <p className="text-text-secondary">
                    <strong className="text-text-primary">Struggled with:</strong> {r.struggledWith}
                  </p>
                ) : null}
                {r.nextFocus ? (
                  <p className="text-text-secondary">
                    <strong className="text-text-primary">Next focus:</strong> {r.nextFocus}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* New Challenge Modal */}
      <ModalShell
        open={challengeOpen}
        onClose={() => setChallengeOpen(false)}
        title="Start a habit challenge"
        maxWidthClass="max-w-md"
      >
        <form onSubmit={(e) => void handleSaveChallenge(e)} className="flex flex-col gap-3.5">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="chg-title" className="text-xs font-semibold text-text-secondary">
              Challenge title <span className="text-danger-text">*</span>
            </label>
            <input
              id="chg-title"
              type="text"
              value={chgTitle}
              onChange={(e) => setChgTitle(e.target.value)}
              placeholder="e.g., 30-day reading sprint"
              className="min-h-10 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
              required
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="chg-habit" className="text-xs font-semibold text-text-secondary">
              Habit
            </label>
            <select
              id="chg-habit"
              value={chgHabitId}
              onChange={(e) => setChgHabitId(e.target.value)}
              className="min-h-10 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
              required
            >
              {activeHabits.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <label className="flex flex-col gap-1 text-xs font-semibold text-text-secondary">
              <span>Start</span>
              <input
                type="date"
                value={chgStart}
                onChange={(e) => setChgStart(e.target.value)}
                className="min-h-10 rounded-xl border border-border-strong bg-surface px-2 text-base text-text-primary sm:text-xs"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-semibold text-text-secondary">
              <span>Days</span>
              <input
                type="number"
                min={1}
                value={chgDays}
                onChange={(e) => setChgDays(Number(e.target.value))}
                className="tabular-nums min-h-10 rounded-xl border border-border-strong bg-surface px-2 text-base text-text-primary sm:text-sm"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-semibold text-text-secondary">
              <span>Target</span>
              <input
                type="number"
                min={1}
                value={chgTarget}
                onChange={(e) => setChgTarget(Number(e.target.value))}
                className="tabular-nums min-h-10 rounded-xl border border-border-strong bg-surface px-2 text-base text-text-primary sm:text-sm"
              />
            </label>
          </div>

          <textarea
            rows={2}
            value={chgNotes}
            onChange={(e) => setChgNotes(e.target.value)}
            placeholder="Optional notes or reward…"
            className="rounded-xl border border-border-strong bg-surface px-3 py-2 text-base text-text-primary sm:text-sm"
          />

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setChallengeOpen(false)}
              className="pressable min-h-10 cursor-pointer rounded-xl border border-border-strong bg-subtle px-4 text-sm font-medium text-text-primary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="pressable min-h-10 cursor-pointer rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink"
            >
              Create challenge
            </button>
          </div>
        </form>
      </ModalShell>

      {/* Review Modal */}
      <ModalShell
        open={reviewFormOpen}
        onClose={() => setReviewFormOpen(false)}
        title={`${reviewPeriodType === 'weekly' ? 'Weekly' : 'Monthly'} habit review`}
        description={`Period: ${reviewPeriodKey}`}
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={(e) => void handleSaveReview(e)} className="flex flex-col gap-3">
          {[
            { id: 'rev-well', label: 'Which habits did I maintain consistently?', value: maintainedWell, set: setMaintainedWell },
            { id: 'rev-str', label: 'Which habits did I struggle with?', value: struggledWith, set: setStruggledWith },
            { id: 'rev-obs', label: 'What prevented me from completing certain habits?', value: obstacles, set: setObstacles },
            { id: 'rev-easy', label: 'Which habits have become easier?', value: gotEasier, set: setGotEasier },
            { id: 'rev-adj', label: 'Do I need to change any schedules?', value: scheduleAdjustments, set: setScheduleAdjustments },
            { id: 'rev-next', label: `What should I focus on next ${reviewPeriodType === 'weekly' ? 'week' : 'month'}?`, value: nextFocus, set: setNextFocus },
          ].map((field) => (
            <div key={field.id} className="flex flex-col gap-1">
              <label htmlFor={field.id} className="text-xs font-semibold text-text-secondary">
                {field.label}
              </label>
              <textarea
                id={field.id}
                rows={2}
                value={field.value}
                onChange={(e) => field.set(e.target.value)}
                className="rounded-xl border border-border-strong bg-surface px-3 py-2 text-base text-text-primary sm:text-sm"
              />
            </div>
          ))}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setReviewFormOpen(false)}
              className="pressable min-h-10 cursor-pointer rounded-xl border border-border-strong bg-subtle px-4 text-sm font-medium text-text-primary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="pressable min-h-10 cursor-pointer rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink"
            >
              Save review
            </button>
          </div>
        </form>
      </ModalShell>

      <ConfirmDialog
        open={Boolean(pendingDeleteChallenge)}
        onClose={() => setPendingDeleteChallenge(null)}
        onConfirm={async () => {
          if (!pendingDeleteChallenge) return;
          setBusy(true);
          try {
            await habitsRepository.deleteChallenge(pendingDeleteChallenge.id);
            setPendingDeleteChallenge(null);
            await refresh();
          } finally {
            setBusy(false);
          }
        }}
        title="Delete challenge?"
        description={`Remove "${pendingDeleteChallenge?.title ?? ''}"? Your habit and completion history will stay intact.`}
        confirmLabel="Delete challenge"
        busy={busy}
      />
    </div>
  );
}