import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  CheckSquare,
  Flag,
  Pencil,
  Plus,
  Square,
  Trash2,
} from 'lucide-react';
import { MILESTONE_STATUS_LABELS } from '../constants';
import { daysUntil, formatShortDate, pluralize } from '../dates';
import { goalsRepository } from '../repository';
import { useAnnualGoals } from '../useAnnualGoals';
import { AnnualGoalsNav } from '../components/AnnualGoalsNav';
import { MilestoneFormModal, type MilestoneFormValues } from '../detail/MilestoneFormModal';
import { ConfirmDialog } from '@/modules/content/components/ConfirmDialog';
import type { GoalMilestone, MilestoneStatus } from '../types';

export function MilestonesPage() {
  const { selectedYear, setSelectedYear, availableYears, snapshot, loading, refresh } =
    useAnnualGoals();
  const [searchParams, setSearchParams] = useSearchParams();

  const [goalFilter, setGoalFilter] = useState(() => searchParams.get('goal') ?? '');
  const [statusFilter, setStatusFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingMs, setEditingMs] = useState<GoalMilestone | null>(null);
  const [deletingMs, setDeletingMs] = useState<GoalMilestone | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setEditingMs(null);
      setModalOpen(true);
      searchParams.delete('new');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const yearGoals = useMemo(
    () =>
      snapshot.goals.filter(
        (g) => g.year === selectedYear && g.status !== 'archived' && g.status !== 'cancelled',
      ),
    [snapshot.goals, selectedYear],
  );
  const goalById = useMemo(() => new Map(yearGoals.map((g) => [g.id, g])), [yearGoals]);
  const categoryById = useMemo(
    () => new Map(snapshot.categories.map((c) => [c.id, c.name])),
    [snapshot.categories],
  );

  const filteredMilestones = useMemo(() => {
    return snapshot.milestones
      .filter((ms) => {
        if (ms.year !== selectedYear || !goalById.has(ms.goalId)) return false;
        if (goalFilter && ms.goalId !== goalFilter) return false;
        if (statusFilter && ms.status !== statusFilter) return false;
        return true;
      })
      .sort((a, b) => {
        const aDone = a.status === 'completed' ? 1 : 0;
        const bDone = b.status === 'completed' ? 1 : 0;
        if (aDone !== bDone) return aDone - bDone;
        return (a.targetDate ?? '9999-99-99').localeCompare(b.targetDate ?? '9999-99-99');
      });
  }, [snapshot.milestones, selectedYear, goalById, goalFilter, statusFilter]);

  const completedCount = filteredMilestones.filter((m) => m.status === 'completed').length;

  const handleSave = async (values: MilestoneFormValues) => {
    if (editingMs) {
      await goalsRepository.updateMilestone(editingMs.id, values);
      setFeedback(`Updated milestone "${values.title}".`);
    } else {
      await goalsRepository.createMilestone({ ...values, year: selectedYear });
      setFeedback(`Added milestone "${values.title}".`);
    }
    await refresh();
  };

  const handleToggle = async (ms: GoalMilestone) => {
    await goalsRepository.updateMilestone(ms.id, {
      status: ms.status === 'completed' ? 'not_started' : 'completed',
    });
    await refresh();
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <AnnualGoalsNav />

      <header className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:flex-row sm:items-start sm:justify-between sm:p-6">
        <div className="flex min-w-0 items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent-text">
            <Flag className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h1 className="text-balance text-2xl font-semibold tracking-tight text-text-primary sm:text-3xl">
              Milestones
            </h1>
            <p className="text-pretty text-sm text-text-secondary sm:text-base">
              Track key checkpoints across all {selectedYear} goals. Completing a milestone updates
              its parent goal automatically.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Filter year"
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            className="tabular-nums min-h-10 rounded-xl border border-border-strong bg-subtle px-3 text-base font-semibold text-text-primary sm:text-sm"
          >
            {availableYears.map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={yearGoals.length === 0}
            onClick={() => {
              setEditingMs(null);
              setModalOpen(true);
            }}
            className="pressable inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-55"
          >
            <Plus className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
            Add milestone
          </button>
        </div>
      </header>

      {feedback ? (
        <div
          role="status"
          aria-live="polite"
          className="card-surface flex items-center justify-between gap-3 rounded-2xl bg-success-bg px-4 py-3 text-sm font-medium text-success-text"
        >
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            {feedback}
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="cursor-pointer text-xs font-semibold underline"
          >
            Dismiss
          </button>
        </div>
      ) : (
        <div role="status" aria-live="polite" className="sr-only" />
      )}

      {/* Filters */}
      <section className="card-surface flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
        <div className="flex flex-wrap gap-2.5">
          <select
            aria-label="Filter by goal"
            value={goalFilter}
            onChange={(e) => setGoalFilter(e.target.value)}
            className="min-h-10 rounded-xl border border-border-subtle bg-surface px-3 text-base text-text-primary sm:text-xs"
          >
            <option value="">All goals</option>
            {yearGoals.map((g) => (
              <option key={g.id} value={g.id}>
                {g.title}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="min-h-10 rounded-xl border border-border-subtle bg-surface px-3 text-base text-text-primary sm:text-xs"
          >
            <option value="">All statuses</option>
            {Object.entries(MILESTONE_STATUS_LABELS).map(([k, label]) => (
              <option key={k} value={k as MilestoneStatus}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <p className="tabular-nums text-xs font-medium text-text-secondary">
          {completedCount}/{filteredMilestones.length}{' '}
          {pluralize(filteredMilestones.length, 'milestone', 'milestones')} completed
        </p>
      </section>

      {loading ? (
        <div className="card-surface rounded-3xl p-8 text-sm text-text-secondary">
          Loading milestones…
        </div>
      ) : yearGoals.length === 0 ? (
        <div className="card-surface flex flex-col items-start gap-3 rounded-3xl p-8">
          <p className="text-base font-semibold text-text-primary">
            Create an annual goal first
          </p>
          <p className="max-w-[60ch] text-sm text-text-secondary">
            Milestones belong to an annual goal. Add a goal for {selectedYear} and then define its
            key checkpoints here.
          </p>
          <Link
            to="/goals/list?new=1"
            className="pressable inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink"
          >
            <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            Create goal
          </Link>
        </div>
      ) : filteredMilestones.length === 0 ? (
        <div className="card-surface flex flex-col items-start gap-3 rounded-3xl p-8">
          <p className="text-base font-semibold text-text-primary">No milestones found</p>
          <p className="text-sm text-text-secondary">
            Add your first milestone checkpoint to track progress toward your {selectedYear} goals.
          </p>
        </div>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {filteredMilestones.map((ms) => {
            const goal = goalById.get(ms.goalId)!;
            const catName = goal.categoryId ? categoryById.get(goal.categoryId) ?? 'Other' : 'Other';
            const done = ms.status === 'completed';
            const days = ms.targetDate ? daysUntil(ms.targetDate) : null;

            return (
              <li
                key={ms.id}
                className="card-surface flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <button
                    type="button"
                    onClick={() => void handleToggle(ms)}
                    aria-label={
                      done ? `Mark ${ms.title} incomplete` : `Mark ${ms.title} completed`
                    }
                    className="mt-0.5 shrink-0 cursor-pointer"
                  >
                    {done ? (
                      <CheckSquare className="h-5 w-5 text-accent-text" strokeWidth={2} aria-hidden="true" />
                    ) : (
                      <Square className="h-5 w-5 text-text-muted" strokeWidth={1.75} aria-hidden="true" />
                    )}
                  </button>

                  <div className="min-w-0">
                    <p
                      className={`text-sm font-semibold ${
                        done ? 'text-text-muted line-through' : 'text-text-primary'
                      }`}
                    >
                      {ms.title}
                    </p>
                    <p className="mt-0.5 text-xs text-text-secondary">
                      <Link
                        to={`/goals/${encodeURIComponent(goal.id)}`}
                        className="font-medium text-accent-text hover:underline"
                      >
                        {goal.title}
                      </Link>{' '}
                      · {catName}
                    </p>
                    {ms.description ? (
                      <p className="mt-1 text-xs text-text-muted">{ms.description}</p>
                    ) : null}
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <span className="rounded-full bg-subtle px-2.5 py-0.5 text-[11px] font-semibold text-text-secondary">
                    {MILESTONE_STATUS_LABELS[ms.status]}
                  </span>
                  {ms.targetDate ? (
                    <span
                      className={`tabular-nums rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        !done && days !== null && days < 0
                          ? 'bg-danger-bg text-danger-text'
                          : 'bg-surface text-text-secondary'
                      }`}
                    >
                      {!done && days !== null && days < 0
                        ? `${Math.abs(days)}d overdue`
                        : formatShortDate(ms.targetDate)}
                    </span>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => {
                      setEditingMs(ms);
                      setModalOpen(true);
                    }}
                    aria-label={`Edit milestone ${ms.title}`}
                    className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-subtle hover:text-text-primary"
                  >
                    <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingMs(ms)}
                    aria-label={`Delete milestone ${ms.title}`}
                    className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-danger-bg hover:text-danger-text"
                  >
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <MilestoneFormModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingMs(null);
        }}
        existingMilestone={editingMs}
        goals={yearGoals}
        objectives={snapshot.objectives}
        defaultGoalId={goalFilter || yearGoals[0]?.id}
        onSave={handleSave}
      />

      <ConfirmDialog
        open={Boolean(deletingMs)}
        onClose={() => setDeletingMs(null)}
        onConfirm={async () => {
          if (!deletingMs) return;
          await goalsRepository.deleteMilestone(deletingMs.id);
          setDeletingMs(null);
          setFeedback('Deleted milestone.');
          await refresh();
        }}
        title="Delete milestone?"
        description={`"${deletingMs?.title ?? ''}" will be permanently removed and parent goal progress will recalculate.`}
        confirmLabel="Delete milestone"
      />
    </div>
  );
}
