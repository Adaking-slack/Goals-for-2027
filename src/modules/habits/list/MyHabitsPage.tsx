import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Archive,
  ArchiveRestore,
  ArrowRight,
  Copy,
  Flame,
  FolderKanban,
  ListChecks,
  Pause,
  Pencil,
  Play,
  Plus,
  Search,
  Tags,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '@/modules/content/components/ConfirmDialog';
import { TaxonomyManagerModal } from '@/modules/content/components/TaxonomyManagerModal';
import {
  addDaysLocalIso,
  computeHabitConsistency,
  computeHabitStreak,
  formatHabitScheduleLabel,
  todayLocalIso,
} from '../calculations';
import { HABIT_TIME_LABELS, HABIT_TRACKING_LABELS } from '../constants';
import { habitsRepository, type HabitCrossLinks } from '../repository';
import { useHabits } from '../useHabits';
import { HabitFormModal } from '../components/HabitFormModal';
import { RoutineManagerModal } from '../components/RoutineManagerModal';
import type { Habit, HabitStatus } from '../types';

type StatusTab = 'active' | 'paused' | 'archived' | 'all';

export function MyHabitsPage() {
  const { snapshot, loading, error, refresh } = useHabits();
  const [searchParams, setSearchParams] = useSearchParams();

  const today = todayLocalIso();
  const thirtyDaysAgo = addDaysLocalIso(today, -29);

  const [crossLinks, setCrossLinks] = useState<HabitCrossLinks>({ goals: [], tasks: [] });
  const [query, setQuery] = useState('');
  const [statusTab, setStatusTab] = useState<StatusTab>('active');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [routineFilter, setRoutineFilter] = useState('');
  const [groupByRoutine, setGroupByRoutine] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [routinesOpen, setRoutinesOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Habit | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void habitsRepository
      .loadCrossLinks()
      .then(setCrossLinks)
      .catch(() => {
        // Non-fatal
      });
  }, []);

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setEditingHabit(null);
      setFormOpen(true);
      const next = new URLSearchParams(searchParams);
      next.delete('new');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const categoryById = useMemo(
    () => new Map(snapshot.categories.map((c) => [c.id, c.name])),
    [snapshot.categories],
  );
  const routineById = useMemo(
    () => new Map(snapshot.routines.map((r) => [r.id, r.name])),
    [snapshot.routines],
  );
  const goalById = useMemo(
    () => new Map(crossLinks.goals.map((g) => [g.id, g.title])),
    [crossLinks.goals],
  );

  const filteredHabits = useMemo(() => {
    const q = query.trim().toLowerCase();
    return snapshot.habits
      .filter((h) => {
        if (statusTab !== 'all' && h.status !== statusTab) return false;
        if (categoryFilter === '__none__' && h.categoryId !== null) return false;
        if (categoryFilter && categoryFilter !== '__none__' && h.categoryId !== categoryFilter) {
          return false;
        }
        if (routineFilter === '__none__' && h.routineId !== null) return false;
        if (routineFilter && routineFilter !== '__none__' && h.routineId !== routineFilter) {
          return false;
        }
        if (q) {
          const cat = (h.categoryId && categoryById.get(h.categoryId)) || '';
          const rtn = (h.routineId && routineById.get(h.routineId)) || '';
          const haystack = [h.name, h.description, h.reason, h.notes, cat, rtn]
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [snapshot.habits, statusTab, categoryFilter, routineFilter, query, categoryById, routineById]);

  const groupedHabits = useMemo(() => {
    if (!groupByRoutine) return [{ key: '__all__', label: '', habits: filteredHabits }];

    const groups = new Map<string, Habit[]>();
    for (const h of filteredHabits) {
      const key = h.routineId ?? '__standalone__';
      const arr = groups.get(key) ?? [];
      arr.push(h);
      groups.set(key, arr);
    }

    const result: Array<{ key: string; label: string; habits: Habit[] }> = [];
    for (const r of snapshot.routines) {
      const list = groups.get(r.id);
      if (list?.length) {
        result.push({ key: r.id, label: `${r.name} · ${HABIT_TIME_LABELS[r.timeOfDay]}`, habits: list });
      }
    }
    const standalone = groups.get('__standalone__');
    if (standalone?.length) {
      result.push({ key: '__standalone__', label: 'Standalone habits', habits: standalone });
    }
    return result;
  }, [groupByRoutine, filteredHabits, snapshot.routines]);

  const statusCounts = useMemo(() => {
    const counts: Record<HabitStatus, number> = { active: 0, paused: 0, archived: 0 };
    for (const h of snapshot.habits) counts[h.status] += 1;
    return counts;
  }, [snapshot.habits]);

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setBusy(true);
    try {
      await habitsRepository.deleteHabit(pendingDelete.id);
      setPendingDelete(null);
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  const renderHabitCard = (habit: Habit) => {
    const streak = computeHabitStreak(habit, snapshot.logs, today);
    const consistency = computeHabitConsistency(habit, snapshot.logs, thirtyDaysAgo, today, today);
    const categoryName = (habit.categoryId && categoryById.get(habit.categoryId)) || 'Uncategorized';
    const routineName = habit.routineId ? routineById.get(habit.routineId) : null;
    const goalName = habit.linkedGoalId ? goalById.get(habit.linkedGoalId) : null;

    return (
      <li
        key={habit.id}
        className="card-surface flex flex-col justify-between gap-4 rounded-3xl p-5"
      >
        <div className="flex flex-col gap-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <Link
                to={`/habits/${encodeURIComponent(habit.id)}`}
                className="truncate text-base font-semibold text-text-primary hover:text-accent-text hover:underline"
              >
                {habit.name}
              </Link>
              <p className="mt-0.5 text-xs text-text-secondary">
                {formatHabitScheduleLabel(habit, today)} · {HABIT_TRACKING_LABELS[habit.trackingMethod]}
              </p>
            </div>
            <span
              className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold capitalize ${
                habit.status === 'active'
                  ? 'bg-success-bg text-success-text'
                  : habit.status === 'paused'
                    ? 'bg-warning-bg text-warning-text'
                    : 'bg-subtle text-text-muted'
              }`}
            >
              {habit.status}
            </span>
          </div>

          {habit.description ? (
            <p className="line-clamp-2 text-xs leading-relaxed text-text-secondary">
              {habit.description}
            </p>
          ) : null}

          <div className="flex flex-wrap gap-1.5 text-[11px]">
            <span className="rounded-lg bg-subtle px-2 py-0.5 font-medium text-text-secondary">
              {categoryName}
            </span>
            {routineName ? (
              <span className="rounded-lg bg-accent-soft px-2 py-0.5 font-medium text-accent-text">
                {routineName}
              </span>
            ) : null}
            {goalName ? (
              <span className="max-w-full truncate rounded-lg bg-subtle px-2 py-0.5 font-medium text-text-primary">
                Goal: {goalName}
              </span>
            ) : null}
          </div>

          <div className="tabular-nums grid grid-cols-3 gap-2 rounded-2xl bg-subtle p-3 text-center text-xs">
            <div>
              <p className="text-[11px] text-text-muted">Streak</p>
              <p className="mt-0.5 inline-flex items-center gap-0.5 font-semibold text-accent-text">
                {streak.currentStreak > 0 ? <Flame className="h-3 w-3" aria-hidden="true" /> : null}
                {streak.currentStreak} {streak.unit}
                {streak.currentStreak === 1 ? '' : 's'}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-text-muted">Best</p>
              <p className="mt-0.5 font-semibold text-text-primary">{streak.bestStreak}</p>
            </div>
            <div>
              <p className="text-[11px] text-text-muted">30d rate</p>
              <p className="mt-0.5 font-semibold text-success-text">{consistency.pct}%</p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-3">
          <Link
            to={`/habits/${encodeURIComponent(habit.id)}`}
            className="inline-flex items-center gap-1 text-xs font-semibold text-accent-text hover:underline"
          >
            Details & history
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setEditingHabit(habit);
                setFormOpen(true);
              }}
              aria-label={`Edit ${habit.name}`}
              className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-subtle hover:text-text-primary"
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => void habitsRepository.duplicateHabit(habit.id).then(refresh)}
              aria-label={`Duplicate ${habit.name}`}
              className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-subtle hover:text-text-primary"
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            {habit.status === 'active' ? (
              <button
                type="button"
                onClick={() => void habitsRepository.pauseHabit(habit.id).then(refresh)}
                aria-label={`Pause ${habit.name}`}
                className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-warning-bg hover:text-warning-text"
              >
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ) : habit.status === 'paused' ? (
              <button
                type="button"
                onClick={() => void habitsRepository.resumeHabit(habit.id).then(refresh)}
                aria-label={`Resume ${habit.name}`}
                className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-success-bg hover:text-success-text"
              >
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ) : null}

            {habit.status === 'archived' ? (
              <button
                type="button"
                onClick={() => void habitsRepository.restoreHabit(habit.id).then(refresh)}
                aria-label={`Restore ${habit.name}`}
                className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-success-bg hover:text-success-text"
              >
                <ArchiveRestore className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void habitsRepository.archiveHabit(habit.id).then(refresh)}
                aria-label={`Archive ${habit.name}`}
                className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-subtle hover:text-text-primary"
              >
                <Archive className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}

            <button
              type="button"
              onClick={() => setPendingDelete(habit)}
              aria-label={`Delete ${habit.name}`}
              className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-danger-bg hover:text-danger-text"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </li>
    );
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <header className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:p-7">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-accent-text shadow-[inset_0_1px_0_rgba(255,255,255,0.78)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]">
              <ListChecks className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="text-balance text-2xl font-semibold tracking-tight text-text-primary sm:text-3xl">
                My Habits
              </h1>
              <p className="text-pretty max-w-[65ch] text-sm leading-relaxed text-text-secondary sm:text-base">
                Create habits, customize schedules and tracking methods, organize optional routines,
                and pause or archive without losing history.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
            <button
              type="button"
              onClick={() => setRoutinesOpen(true)}
              className="pressable inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-border-strong bg-subtle px-3.5 text-sm font-medium text-text-primary hover:bg-accent-soft"
            >
              <FolderKanban className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              Routines
            </button>
            <button
              type="button"
              onClick={() => setCategoriesOpen(true)}
              className="pressable inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-border-strong bg-subtle px-3.5 text-sm font-medium text-text-primary hover:bg-accent-soft"
            >
              <Tags className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              Categories
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingHabit(null);
                setFormOpen(true);
              }}
              className="pressable inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover"
            >
              <Plus className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
              New habit
            </button>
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

      {/* Filters */}
      <section aria-label="Filter habits" className="card-surface flex flex-col gap-3 rounded-3xl p-4 sm:p-5">
        <div className="flex flex-col gap-2.5 lg:flex-row">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search habits, descriptions, categories, or routines…"
              aria-label="Search habits"
              className="min-h-10 w-full rounded-xl border border-border-subtle bg-surface ps-10 pe-3.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="min-h-10 max-w-44 rounded-xl border border-border-subtle bg-surface px-3 text-base text-text-primary sm:text-xs"
            >
              <option value="">All categories</option>
              <option value="__none__">Uncategorized</option>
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
              className="min-h-10 max-w-44 rounded-xl border border-border-subtle bg-surface px-3 text-base text-text-primary sm:text-xs"
            >
              <option value="">All routines</option>
              <option value="__none__">Standalone only</option>
              {snapshot.routines.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-3">
          <div role="group" aria-label="Habit status tabs" className="inline-flex flex-wrap rounded-xl bg-subtle p-1">
            {(
              [
                { id: 'active', label: `Active (${statusCounts.active})` },
                { id: 'paused', label: `Paused (${statusCounts.paused})` },
                { id: 'archived', label: `Archived (${statusCounts.archived})` },
                { id: 'all', label: `All (${snapshot.habits.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusTab(tab.id)}
                aria-pressed={statusTab === tab.id}
                className={`pressable min-h-8 cursor-pointer rounded-lg px-3 text-xs font-semibold ${
                  statusTab === tab.id
                    ? 'bg-accent-soft text-accent-text'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-text-secondary">
            <input
              type="checkbox"
              checked={groupByRoutine}
              onChange={(e) => setGroupByRoutine(e.target.checked)}
              className="h-4 w-4 accent-[var(--accent)]"
            />
            Group by routine
          </label>
        </div>
      </section>

      {/* Habits Grid / Grouped Lists */}
      {loading ? (
        <div className="card-surface rounded-3xl p-6 text-sm text-text-secondary">
          Loading habits…
        </div>
      ) : filteredHabits.length === 0 ? (
        <div className="card-surface flex flex-col items-center gap-3 rounded-3xl px-6 py-12 text-center">
          <ListChecks className="h-8 w-8 text-text-muted" strokeWidth={1.5} aria-hidden="true" />
          <div className="max-w-md">
            <p className="text-base font-semibold text-text-primary">
              {snapshot.habits.length === 0 ? 'No habits yet' : 'No matching habits'}
            </p>
            <p className="mt-1 text-sm text-text-secondary">
              {snapshot.habits.length === 0
                ? 'Start with one simple habit—you can add categories, custom schedules, routines, and targets anytime.'
                : 'Try switching status tabs or clearing your filters.'}
            </p>
          </div>
          {snapshot.habits.length === 0 ? (
            <button
              type="button"
              onClick={() => {
                setEditingHabit(null);
                setFormOpen(true);
              }}
              className="pressable inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover"
            >
              <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              Create first habit
            </button>
          ) : null}
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          {groupedHabits.map((group) => (
            <section key={group.key} className="flex flex-col gap-3">
              {group.label ? (
                <h2 className="px-1 text-sm font-semibold text-text-primary">{group.label}</h2>
              ) : null}
              <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {group.habits.map(renderHabitCard)}
              </ul>
            </section>
          ))}
        </div>
      )}

      <HabitFormModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingHabit(null);
        }}
        habit={editingHabit}
        categories={snapshot.categories}
        routines={snapshot.routines}
        goals={crossLinks.goals}
        onCreate={async (input) => {
          await habitsRepository.createHabit(input);
          await refresh();
        }}
        onUpdate={async (id, input) => {
          await habitsRepository.updateHabit(id, input);
          await refresh();
        }}
      />

      <RoutineManagerModal
        open={routinesOpen}
        onClose={() => setRoutinesOpen(false)}
        routines={snapshot.routines}
        onCreate={async (input) => {
          await habitsRepository.createRoutine(input);
          await refresh();
        }}
        onUpdate={async (id, input) => {
          await habitsRepository.updateRoutine(id, input);
          await refresh();
        }}
        onDelete={async (id) => {
          await habitsRepository.deleteRoutine(id);
          await refresh();
        }}
      />

      <TaxonomyManagerModal
        open={categoriesOpen}
        onClose={() => setCategoriesOpen(false)}
        title="Manage habit categories"
        description="Customize the categories used to organize and filter your habits."
        singularLabel="Category"
        items={snapshot.categories.map((c) => ({ id: c.id, name: c.name }))}
        onCreate={async (name) => {
          await habitsRepository.createCategory(name);
          await refresh();
        }}
        onRename={async (id, name) => {
          await habitsRepository.renameCategory(id, name);
          await refresh();
        }}
        onDelete={async (id) => {
          await habitsRepository.deleteCategory(id);
          await refresh();
        }}
      />

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        onConfirm={() => void handleConfirmDelete()}
        title="Delete habit?"
        description={`"${pendingDelete?.name ?? ''}" and its completion history and linked challenges will be permanently deleted. Linked Annual Goals and Tasks will remain intact.`}
        confirmLabel="Delete habit"
        busy={busy}
      />
    </div>
  );
}