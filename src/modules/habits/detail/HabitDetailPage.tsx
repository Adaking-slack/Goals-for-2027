import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  Check,
  ExternalLink,
  Flame,
  Link2,
  Pause,
  Pencil,
  Play,
  Plus,
  Save,
  Trash2,
  Unlink,
} from 'lucide-react';
import { ConfirmDialog } from '@/modules/content/components/ConfirmDialog';
import {
  addDaysLocalIso,
  computeHabitConsistency,
  computeHabitStreak,
  formatHabitScheduleLabel,
  todayLocalIso,
} from '../calculations';
import {
  HABIT_FREQUENCY_LABELS,
  HABIT_LOG_STATUS_LABELS,
  HABIT_TIME_LABELS,
  HABIT_TRACKING_LABELS,
} from '../constants';
import { habitsRepository, type HabitCrossLinks } from '../repository';
import { useHabits } from '../useHabits';
import { HabitFormModal } from '../components/HabitFormModal';
import { HabitLogModal } from '../components/HabitLogModal';
import { HABIT_LOG_BADGE_CLASS } from '../components/statusStyles';
import type { HabitLog } from '../types';

export function HabitDetailPage() {
  const { habitId } = useParams<{ habitId: string }>();
  const navigate = useNavigate();
  const { snapshot, loading, refresh } = useHabits();

  const today = todayLocalIso();

  const [crossLinks, setCrossLinks] = useState<HabitCrossLinks>({ goals: [], tasks: [] });
  const [editOpen, setEditOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [logModalDate, setLogModalDate] = useState<string | null>(null);
  const [notesDraft, setNotesDraft] = useState('');
  const [notesSavedMsg, setNotesSavedMsg] = useState(false);

  // Task link controls
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDue, setNewTaskDue] = useState('');
  const [existingTaskId, setExistingTaskId] = useState('');
  const [busy, setBusy] = useState(false);

  const loadCrossLinks = async () => {
    try {
      const next = await habitsRepository.loadCrossLinks();
      setCrossLinks(next);
    } catch {
      // Non-fatal
    }
  };

  useEffect(() => {
    void loadCrossLinks();
  }, []);

  const habit = useMemo(
    () => snapshot.habits.find((h) => h.id === habitId) ?? null,
    [snapshot.habits, habitId],
  );

  useEffect(() => {
    if (habit) setNotesDraft(habit.notes);
  }, [habit?.id, habit?.notes]);

  const categoryName = useMemo(() => {
    if (!habit?.categoryId) return 'Uncategorized';
    return snapshot.categories.find((c) => c.id === habit.categoryId)?.name ?? 'Uncategorized';
  }, [habit, snapshot.categories]);

  const routineName = useMemo(() => {
    if (!habit?.routineId) return null;
    return snapshot.routines.find((r) => r.id === habit.routineId)?.name ?? null;
  }, [habit, snapshot.routines]);

  const linkedGoal = useMemo(() => {
    if (!habit?.linkedGoalId) return null;
    return crossLinks.goals.find((g) => g.id === habit.linkedGoalId) ?? null;
  }, [habit, crossLinks.goals]);

  const linkedTasks = useMemo(() => {
    if (!habit) return [];
    const set = new Set(habit.linkedTaskIds ?? []);
    return crossLinks.tasks.filter((t) => set.has(t.id));
  }, [habit, crossLinks.tasks]);

  const unlinkableTasks = useMemo(() => {
    if (!habit) return [];
    const set = new Set(habit.linkedTaskIds ?? []);
    return crossLinks.tasks.filter((t) => !set.has(t.id));
  }, [habit, crossLinks.tasks]);

  const habitLogs = useMemo(() => {
    if (!habit) return [];
    return snapshot.logs
      .filter((l) => l.habitId === habit.id)
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [habit, snapshot.logs]);

  const stats = useMemo(() => {
    if (!habit) return null;
    const streak = computeHabitStreak(habit, snapshot.logs, today);
    const overall = computeHabitConsistency(habit, snapshot.logs, habit.startDate, today, today);
    const last30 = computeHabitConsistency(
      habit,
      snapshot.logs,
      addDaysLocalIso(today, -29),
      today,
      today,
    );
    return { streak, overall, last30 };
  }, [habit, snapshot.logs, today]);

  const editingLog: HabitLog | null = useMemo(() => {
    if (!logModalDate || !habit) return null;
    return habitLogs.find((l) => l.date === logModalDate) ?? null;
  }, [logModalDate, habit, habitLogs]);

  const handleSaveNotes = async () => {
    if (!habit) return;
    setBusy(true);
    try {
      await habitsRepository.updateHabitNotes(habit.id, notesDraft);
      await refresh();
      setNotesSavedMsg(true);
      setTimeout(() => setNotesSavedMsg(false), 2000);
    } finally {
      setBusy(false);
    }
  };

  const handleCreateTask = async (e: FormEvent) => {
    e.preventDefault();
    if (!habit || !newTaskTitle.trim()) return;
    setBusy(true);
    try {
      await habitsRepository.createLinkedTask({
        habitId: habit.id,
        title: newTaskTitle,
        dueDate: newTaskDue || null,
        priority: 'medium',
        goalId: habit.linkedGoalId,
      });
      setNewTaskTitle('');
      setNewTaskDue('');
      await Promise.all([refresh(), loadCrossLinks()]);
    } finally {
      setBusy(false);
    }
  };

  const handleLinkExistingTask = async () => {
    if (!habit || !existingTaskId) return;
    setBusy(true);
    try {
      await habitsRepository.linkExistingTask(habit.id, existingTaskId);
      setExistingTaskId('');
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!habit) return;
    setBusy(true);
    try {
      await habitsRepository.deleteHabit(habit.id);
      navigate('/habits/list', { replace: true });
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-6xl">
        <div className="card-surface rounded-3xl p-6 text-sm text-text-secondary">
          Loading habit details…
        </div>
      </div>
    );
  }

  if (!habit || !stats) {
    return (
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
        <div className="card-surface flex flex-col items-start gap-3 rounded-3xl p-6">
          <p className="text-base font-semibold text-text-primary">Habit not found</p>
          <Link
            to="/habits/list"
            className="pressable inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to My Habits
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <header className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            to="/habits/list"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent-text hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to My Habits
          </Link>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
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

        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <h1 className="text-balance text-2xl font-semibold tracking-tight text-text-primary sm:text-3xl">
              {habit.name}
            </h1>
            <p className="mt-1 text-sm text-text-secondary">
              {categoryName} · {formatHabitScheduleLabel(habit, today)}
              {routineName ? ` · Routine: ${routineName}` : ''}
            </p>
            {habit.description ? (
              <p className="mt-2 max-w-[65ch] text-sm leading-relaxed text-text-primary">
                {habit.description}
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setLogModalDate(today)}
              className="pressable inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover"
            >
              <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              Log today
            </button>
            <button
              type="button"
              onClick={() => setEditOpen(true)}
              className="pressable inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-border-strong bg-subtle px-3.5 text-sm font-medium text-text-primary hover:bg-accent-soft"
            >
              <Pencil className="h-4 w-4" aria-hidden="true" />
              Edit
            </button>
            {habit.status === 'active' ? (
              <button
                type="button"
                onClick={() => void habitsRepository.pauseHabit(habit.id).then(refresh)}
                className="pressable inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-border-strong bg-subtle px-3.5 text-sm font-medium text-text-primary hover:bg-warning-bg hover:text-warning-text"
              >
                <Pause className="h-4 w-4" aria-hidden="true" />
                Pause
              </button>
            ) : habit.status === 'paused' ? (
              <button
                type="button"
                onClick={() => void habitsRepository.resumeHabit(habit.id).then(refresh)}
                className="pressable inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-border-strong bg-subtle px-3.5 text-sm font-medium text-text-primary hover:bg-success-bg hover:text-success-text"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                Resume
              </button>
            ) : null}
            {habit.status === 'archived' ? (
              <button
                type="button"
                onClick={() => void habitsRepository.restoreHabit(habit.id).then(refresh)}
                className="pressable inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-border-strong bg-subtle px-3.5 text-sm font-medium text-text-primary hover:bg-success-bg hover:text-success-text"
              >
                <ArchiveRestore className="h-4 w-4" aria-hidden="true" />
                Restore
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void habitsRepository.archiveHabit(habit.id).then(refresh)}
                className="pressable inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-border-strong bg-subtle px-3.5 text-sm font-medium text-text-primary hover:bg-accent-soft"
              >
                <Archive className="h-4 w-4" aria-hidden="true" />
                Archive
              </button>
            )}
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              aria-label="Delete habit"
              className="pressable inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl bg-danger-bg text-danger-text hover:bg-danger-solid hover:text-white"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Progress Summary */}
      <section aria-label="Habit progress summary">
        <ul className="grid grid-cols-2 gap-3 lg:grid-cols-6">
          <li className="card-surface rounded-2xl p-4">
            <p className="text-xs text-text-muted">Current streak</p>
            <p className="tabular-nums mt-1 inline-flex items-center gap-1 text-xl font-semibold text-accent-text">
              <Flame className="h-4.5 w-4.5" aria-hidden="true" />
              {stats.streak.currentStreak} {stats.streak.unit}
              {stats.streak.currentStreak === 1 ? '' : 's'}
            </p>
          </li>
          <li className="card-surface rounded-2xl p-4">
            <p className="text-xs text-text-muted">Best streak</p>
            <p className="tabular-nums mt-1 text-xl font-semibold text-text-primary">
              {stats.streak.bestStreak} {stats.streak.unit}
              {stats.streak.bestStreak === 1 ? '' : 's'}
            </p>
          </li>
          <li className="card-surface rounded-2xl p-4">
            <p className="text-xs text-text-muted">Overall consistency</p>
            <p className="tabular-nums mt-1 text-xl font-semibold text-success-text">
              {stats.overall.pct}%
            </p>
          </li>
          <li className="card-surface rounded-2xl p-4">
            <p className="text-xs text-text-muted">Completed</p>
            <p className="tabular-nums mt-1 text-xl font-semibold text-success-text">
              {stats.overall.completed}
            </p>
          </li>
          <li className="card-surface rounded-2xl p-4">
            <p className="text-xs text-text-muted">Missed</p>
            <p className="tabular-nums mt-1 text-xl font-semibold text-danger-text">
              {stats.overall.missed}
            </p>
          </li>
          <li className="card-surface rounded-2xl p-4">
            <p className="text-xs text-text-muted">Skipped</p>
            <p className="tabular-nums mt-1 text-xl font-semibold text-text-secondary">
              {stats.overall.skipped}
            </p>
          </li>
        </ul>
      </section>

      {/* Info & Schedule History + Linked Goal/Tasks */}
      <div className="grid gap-4 lg:grid-cols-12">
        <section className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:p-6 lg:col-span-5">
          <h2 className="text-base font-semibold text-text-primary">Habit details</h2>
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-xs text-text-muted">Tracking</dt>
              <dd className="font-medium text-text-primary">
                {HABIT_TRACKING_LABELS[habit.trackingMethod]}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-text-muted">Target</dt>
              <dd className="tabular-nums font-medium text-text-primary">
                {habit.targetValue
                  ? `${habit.targetValue}${habit.targetUnit ? ` ${habit.targetUnit}` : ''}`
                  : 'Completion'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-text-muted">Preferred time</dt>
              <dd className="font-medium text-text-primary">
                {habit.preferredTime === 'custom' && habit.customTimeLabel
                  ? habit.customTimeLabel
                  : HABIT_TIME_LABELS[habit.preferredTime]}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-text-muted">Start / End</dt>
              <dd className="tabular-nums text-xs font-medium text-text-primary">
                {habit.startDate}
                {habit.endDate ? ` → ${habit.endDate}` : ' → Ongoing'}
              </dd>
            </div>
            <div className="col-span-2">
              <dt className="text-xs text-text-muted">Last 30 days consistency</dt>
              <dd className="tabular-nums font-medium text-text-primary">
                {stats.last30.completed} of {stats.last30.scheduled} scheduled ({stats.last30.pct}%)
              </dd>
            </div>
          </dl>

          {habit.reason ? (
            <div className="rounded-2xl bg-subtle p-3.5">
              <p className="text-xs font-semibold text-text-secondary">Why this matters</p>
              <p className="mt-1 text-sm text-text-primary">{habit.reason}</p>
            </div>
          ) : null}

          {linkedGoal ? (
            <div className="flex flex-col gap-1.5 rounded-2xl bg-accent-soft p-3.5">
              <p className="text-[11px] font-semibold text-accent-text">
                Supports Annual Goal (supporting habit, does not auto-complete goal)
              </p>
              <Link
                to={`/goals/${encodeURIComponent(linkedGoal.id)}`}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent-text hover:underline"
              >
                <span>
                  {linkedGoal.title} ({linkedGoal.year})
                </span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </Link>
            </div>
          ) : null}

          {/* Versioned Schedule History */}
          {habit.scheduleHistory.length > 0 ? (
            <div className="flex flex-col gap-2 border-t border-border-subtle pt-3">
              <p className="text-xs font-semibold text-text-secondary">Schedule history</p>
              <ul className="flex flex-col gap-1.5 text-xs">
                {[...habit.scheduleHistory]
                  .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom))
                  .map((rule) => (
                    <li
                      key={rule.effectiveFrom}
                      className="flex items-center justify-between gap-2 rounded-xl bg-subtle px-3 py-2"
                    >
                      <span className="font-medium text-text-primary">
                        {HABIT_FREQUENCY_LABELS[rule.frequency]}
                      </span>
                      <span className="tabular-nums text-text-muted">
                        From {rule.effectiveFrom}
                      </span>
                    </li>
                  ))}
              </ul>
            </div>
          ) : null}
        </section>

        {/* Reflections / Notes & Linked Tasks */}
        <div className="flex flex-col gap-4 lg:col-span-7">
          <section className="card-surface flex flex-col gap-3 rounded-3xl p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-text-primary">Notes & reflections</h2>
                <p className="text-xs text-text-secondary">
                  Record observations, challenges, and what helps you stay consistent.
                </p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSaveNotes()}
                className="pressable inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-3.5 text-xs font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                {notesSavedMsg ? 'Saved' : 'Save notes'}
              </button>
            </div>
            <textarea
              rows={4}
              value={notesDraft}
              onChange={(e) => setNotesDraft(e.target.value)}
              placeholder="Write observations, obstacles, or schedule adjustments…"
              aria-label="Habit notes and reflections"
              className="rounded-2xl border border-border-subtle bg-surface px-3.5 py-2.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
            />
          </section>

          <section className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:p-6">
            <div>
              <h2 className="text-base font-semibold text-text-primary">Linked tasks</h2>
              <p className="text-xs text-text-secondary">
                Connect specific deliverables from the shared task list without turning every
                habit occurrence into a task.
              </p>
            </div>

            <form onSubmit={(e) => void handleCreateTask(e)} className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder="Create a new linked task…"
                aria-label="New linked task title"
                className="min-h-10 min-w-0 flex-1 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
              />
              <input
                type="date"
                value={newTaskDue}
                onChange={(e) => setNewTaskDue(e.target.value)}
                aria-label="Task due date"
                className="min-h-10 rounded-xl border border-border-strong bg-surface px-2.5 text-base text-text-primary sm:text-xs"
              />
              <button
                type="submit"
                disabled={busy || !newTaskTitle.trim()}
                className="pressable inline-flex min-h-10 shrink-0 cursor-pointer items-center justify-center gap-1 rounded-xl bg-accent px-4 text-xs font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add task
              </button>
            </form>

            {unlinkableTasks.length > 0 ? (
              <div className="flex gap-2">
                <select
                  value={existingTaskId}
                  onChange={(e) => setExistingTaskId(e.target.value)}
                  aria-label="Link existing task"
                  className="min-h-9 min-w-0 flex-1 rounded-xl border border-border-subtle bg-surface px-3 text-base text-text-primary sm:text-xs"
                >
                  <option value="">Link an existing task…</option>
                  {unlinkableTasks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                      {t.completed ? ' (Done)' : ''}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={busy || !existingTaskId}
                  onClick={() => void handleLinkExistingTask()}
                  className="pressable inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-border-strong bg-subtle px-3 text-xs font-semibold text-text-primary hover:bg-accent-soft disabled:opacity-50"
                >
                  <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Link
                </button>
              </div>
            ) : null}

            {linkedTasks.length === 0 ? (
              <p className="rounded-2xl bg-subtle p-4 text-xs text-text-secondary">
                No tasks linked to this habit yet.
              </p>
            ) : (
              <ul className="flex flex-col gap-2">
                {linkedTasks.map((task) => (
                  <li
                    key={task.id}
                    className="flex items-center justify-between gap-2 rounded-2xl bg-subtle px-3.5 py-2.5"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        void habitsRepository
                          .toggleTaskCompleted(task.id, !task.completed)
                          .then(loadCrossLinks)
                      }
                      className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-start"
                    >
                      <span
                        className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                          task.completed
                            ? 'border-success-text bg-success-text text-white'
                            : 'border-border-strong bg-surface'
                        }`}
                      >
                        {task.completed ? <Check className="h-3.5 w-3.5" strokeWidth={2.5} /> : null}
                      </span>
                      <span
                        className={`truncate text-sm ${
                          task.completed ? 'text-text-muted line-through' : 'text-text-primary'
                        }`}
                      >
                        {task.title}
                      </span>
                      {task.dueDate ? (
                        <span className="tabular-nums shrink-0 text-[11px] text-text-muted">
                          {task.dueDate}
                        </span>
                      ) : null}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void habitsRepository.unlinkTask(habit.id, task.id).then(refresh)
                      }
                      aria-label={`Unlink ${task.title}`}
                      className="pressable inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-surface hover:text-text-primary"
                    >
                      <Unlink className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      {/* Completion History */}
      <section aria-labelledby="habit-history-heading" className="card-surface overflow-hidden rounded-3xl">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle px-5 py-4 sm:px-6">
          <div>
            <h2 id="habit-history-heading" className="text-base font-semibold text-text-primary">
              Completion history ({habitLogs.length})
            </h2>
            <p className="text-xs text-text-secondary">
              Click any row to edit status, quantity/duration, skip reason, or notes.
            </p>
          </div>
          <Link
            to={`/habits/calendar?habit=${encodeURIComponent(habit.id)}`}
            className="text-xs font-semibold text-accent-text hover:underline"
          >
            View in calendar
          </Link>
        </div>

        {habitLogs.length === 0 ? (
          <p className="px-6 py-8 text-center text-sm text-text-secondary">
            No completion records logged for this habit yet.
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-border-subtle">
            {habitLogs.map((log) => (
              <li key={log.id}>
                <button
                  type="button"
                  onClick={() => setLogModalDate(log.date)}
                  className="pressable flex w-full cursor-pointer flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-start hover:bg-accent-soft/40"
                >
                  <div className="min-w-0">
                    <p className="tabular-nums text-sm font-semibold text-text-primary">
                      {log.date}
                    </p>
                    <p className="truncate text-xs text-text-secondary">
                      {log.valueCompleted !== null && habit.targetValue
                        ? `${log.valueCompleted} / ${habit.targetValue}${habit.targetUnit ? ` ${habit.targetUnit}` : ''}`
                        : null}
                      {log.skipReason ? ` · Reason: ${log.skipReason}` : null}
                      {log.notes ? ` · ${log.notes}` : null}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${HABIT_LOG_BADGE_CLASS[log.status]}`}
                  >
                    {HABIT_LOG_STATUS_LABELS[log.status]}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <HabitFormModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        habit={habit}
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

      <HabitLogModal
        open={Boolean(logModalDate)}
        onClose={() => setLogModalDate(null)}
        habit={habit}
        date={logModalDate ?? today}
        existingLog={editingLog}
        onSave={async (input) => {
          await habitsRepository.upsertLog(input);
          await refresh();
        }}
        onClear={async (id, d) => {
          await habitsRepository.removeLog(id, d);
          await refresh();
        }}
      />

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => void handleConfirmDelete()}
        title="Delete habit?"
        description={`"${habit.name}" and its completion history will be permanently deleted.`}
        confirmLabel="Delete habit"
        busy={busy}
      />
    </div>
  );
}