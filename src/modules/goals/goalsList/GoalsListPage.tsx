import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Archive,
  ArchiveRestore,
  ArrowRight,
  CheckCircle2,
  Copy,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  Search,
  Settings2,
  Target,
  Trash2,
} from 'lucide-react';
import {
  GOAL_HEALTH_LABELS,
  GOAL_PRIORITY_LABELS,
  GOAL_STATUS_LABELS,
} from '../constants';
import { formatShortDate, pluralize } from '../dates';
import {
  GOAL_HEALTH_BADGE_CLASS,
  GOAL_PRIORITY_BADGE_CLASS,
  GOAL_STATUS_BADGE_CLASS,
} from '../goalStyles';
import { computeGoalProgress } from '../progress';
import { goalsRepository } from '../repository';
import { useAnnualGoals } from '../useAnnualGoals';
import { AnnualGoalsNav } from '../components/AnnualGoalsNav';
import { GoalFormModal, type GoalFormValues } from './GoalFormModal';
import { ConfirmDialog } from '@/modules/content/components/ConfirmDialog';
import { TaxonomyManagerModal } from '@/modules/content/components/TaxonomyManagerModal';
import type { AnnualGoal, GoalPriority, GoalStatus } from '../types';

type ViewMode = 'cards' | 'list';
type SortOption = 'deadline' | 'priority' | 'progress' | 'created';
type StatusFilter = 'active' | 'all' | GoalStatus;

const PRIORITY_RANK: Record<GoalPriority, number> = { high: 0, medium: 1, low: 2 };

export function GoalsListPage() {
  const {
    selectedYear,
    setSelectedYear,
    availableYears,
    snapshot,
    loading,
    refresh,
  } = useAnnualGoals();
  const [searchParams, setSearchParams] = useSearchParams();

  const [viewMode, setViewMode] = useState<ViewMode>('cards');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState(() => searchParams.get('category') ?? '');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(
    () => (searchParams.get('status') as StatusFilter) || 'active',
  );
  const [sortBy, setSortBy] = useState<SortOption>('deadline');

  const [formOpen, setFormOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<AnnualGoal | null>(null);
  const [deletingGoal, setDeletingGoal] = useState<AnnualGoal | null>(null);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setEditingGoal(null);
      setFormOpen(true);
      searchParams.delete('new');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const categoryById = useMemo(
    () => new Map(snapshot.categories.map((cat) => [cat.id, cat.name])),
    [snapshot.categories],
  );

  const yearGoalsWithProgress = useMemo(
    () =>
      snapshot.goals
        .filter((goal) => goal.year === selectedYear)
        .map((goal) => ({
          goal,
          progress: computeGoalProgress(
            goal,
            snapshot.objectives,
            snapshot.milestones,
            snapshot.tasks,
          ),
        })),
    [snapshot.goals, snapshot.objectives, snapshot.milestones, snapshot.tasks, selectedYear],
  );

  const filteredGoals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = yearGoalsWithProgress.filter(({ goal }) => {
      if (statusFilter === 'active' && (goal.status === 'archived' || goal.status === 'cancelled')) {
        return false;
      }
      if (
        statusFilter !== 'active' &&
        statusFilter !== 'all' &&
        goal.status !== statusFilter
      ) {
        return false;
      }
      if (categoryFilter && goal.categoryId !== categoryFilter) return false;
      if (priorityFilter && goal.priority !== priorityFilter) return false;
      if (q) {
        const hay = [
          goal.title,
          goal.description,
          goal.why,
          goal.expectedOutcome,
          goal.notes,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return list.sort((a, b) => {
      if (sortBy === 'priority') return PRIORITY_RANK[a.goal.priority] - PRIORITY_RANK[b.goal.priority];
      if (sortBy === 'progress') return b.progress.percentage - a.progress.percentage;
      if (sortBy === 'created') return b.goal.createdAt.localeCompare(a.goal.createdAt);
      return (a.goal.targetDate ?? '9999-99-99').localeCompare(
        b.goal.targetDate ?? '9999-99-99',
      );
    });
  }, [yearGoalsWithProgress, searchQuery, categoryFilter, priorityFilter, statusFilter, sortBy]);

  const handleSave = async (values: GoalFormValues) => {
    if (editingGoal) {
      await goalsRepository.updateGoal(editingGoal.id, {
        title: values.title,
        description: values.description,
        year: values.year,
        categoryId: values.categoryId,
        why: values.why,
        successCriteria: values.successCriteria,
        expectedOutcome: values.expectedOutcome,
        targetDate: values.targetDate,
        priority: values.priority,
        status: values.status,
        healthOverride: values.healthOverride,
        progressMode: values.progressMode,
        manualProgress: values.manualProgress,
        notes: values.notes,
        referenceLinks: values.referenceLinks,
        attachments: values.attachments,
      });
      setFeedback(`Updated "${values.title}".`);
    } else {
      const created = await goalsRepository.createGoal({
        title: values.title,
        description: values.description,
        year: values.year,
        categoryId: values.categoryId,
        why: values.why,
        successCriteria: values.successCriteria,
        expectedOutcome: values.expectedOutcome,
        targetDate: values.targetDate,
        priority: values.priority,
        status: values.status,
        healthOverride: values.healthOverride,
        progressMode: values.progressMode,
        manualProgress: values.manualProgress,
        notes: values.notes,
        referenceLinks: values.referenceLinks,
        attachments: values.attachments,
      });

      if (values.template) {
        for (const q of values.template.suggestedQuarters) {
          await goalsRepository.createObjective({
            goalId: created.id,
            year: values.year,
            level: 'quarterly',
            quarter: q.quarter,
            title: q.title,
          });
        }
        for (const msTitle of values.template.suggestedMilestones) {
          await goalsRepository.createMilestone({
            goalId: created.id,
            year: values.year,
            title: msTitle,
          });
        }
      }

      if (values.year !== selectedYear) {
        setSelectedYear(values.year);
      }
      setFeedback(`Created "${values.title}".`);
    }
    await refresh();
  };

  const handleDuplicate = async (goal: AnnualGoal) => {
    await goalsRepository.duplicateGoal(goal.id);
    setFeedback(`Duplicated "${goal.title}".`);
    await refresh();
  };

  const handleArchiveToggle = async (goal: AnnualGoal) => {
    if (goal.status === 'archived') {
      await goalsRepository.restoreGoal(goal.id);
      setFeedback(`Restored "${goal.title}".`);
    } else {
      await goalsRepository.archiveGoal(goal.id);
      setFeedback(`Archived "${goal.title}".`);
    }
    await refresh();
  };

  const handleConfirmDelete = async () => {
    if (!deletingGoal) return;
    const title = deletingGoal.title;
    await goalsRepository.deleteGoal(deletingGoal.id);
    setDeletingGoal(null);
    setFeedback(`Deleted "${title}". Any previously linked tasks remain safely saved.`);
    await refresh();
  };

  const hasFilters = Boolean(
    searchQuery || categoryFilter || priorityFilter || statusFilter !== 'active',
  );

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <AnnualGoalsNav />

      {/* Header */}
      <header className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:flex-row sm:items-start sm:justify-between sm:p-6">
        <div className="flex min-w-0 items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent-text">
            <Target className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h1 className="text-balance text-2xl font-semibold tracking-tight text-text-primary sm:text-3xl">
              {selectedYear} Goals
            </h1>
            <p className="text-pretty text-sm text-text-secondary sm:text-base">
              Create, categorize, prioritize, and open any goal to manage its objectives,
              milestones, and linked tasks.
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
            onClick={() => setCategoriesOpen(true)}
            className="pressable inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-border-strong bg-subtle px-3.5 text-sm font-medium text-text-primary hover:bg-accent-soft"
          >
            <Settings2 className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            Categories
          </button>

          <button
            type="button"
            onClick={() => {
              setEditingGoal(null);
              setFormOpen(true);
            }}
            className="pressable inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover"
          >
            <Plus className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
            New goal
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

      {/* Search, Filter, Sort & View Mode */}
      <section aria-label="Filter and sort goals" className="card-surface flex flex-col gap-3 rounded-2xl p-4">
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-text-muted"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <label htmlFor="goals-search" className="sr-only">
              Search goals
            </label>
            <input
              id="goals-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search titles, descriptions, reasons, or notes…"
              className="min-h-10 w-full rounded-xl border border-border-subtle bg-surface ps-10 pe-3.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
            />
          </div>

          <div role="group" aria-label="View layout" className="inline-flex self-start rounded-xl bg-subtle p-1">
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              aria-pressed={viewMode === 'cards'}
              aria-label="Card view"
              className={`pressable inline-flex h-8 w-9 cursor-pointer items-center justify-center rounded-lg ${
                viewMode === 'cards' ? 'bg-accent-soft text-accent-text' : 'text-text-secondary'
              }`}
            >
              <LayoutGrid className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-pressed={viewMode === 'list'}
              aria-label="List view"
              className={`pressable inline-flex h-8 w-9 cursor-pointer items-center justify-center rounded-lg ${
                viewMode === 'list' ? 'bg-accent-soft text-accent-text' : 'text-text-secondary'
              }`}
            >
              <List className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="min-h-10 rounded-xl border border-border-subtle bg-surface px-3 text-base text-text-primary sm:text-xs"
          >
            <option value="">All categories</option>
            {snapshot.categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="min-h-10 rounded-xl border border-border-subtle bg-surface px-3 text-base text-text-primary sm:text-xs"
          >
            <option value="">All priorities</option>
            {Object.entries(GOAL_PRIORITY_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
            className="min-h-10 rounded-xl border border-border-subtle bg-surface px-3 text-base text-text-primary sm:text-xs"
          >
            <option value="active">Active goals</option>
            <option value="all">All statuses</option>
            {Object.entries(GOAL_STATUS_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>

          <select
            aria-label="Sort goals"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="min-h-10 rounded-xl border border-border-subtle bg-surface px-3 text-base text-text-primary sm:text-xs"
          >
            <option value="deadline">Target deadline</option>
            <option value="priority">Priority</option>
            <option value="progress">Highest progress</option>
            <option value="created">Date created</option>
          </select>
        </div>

        <div className="flex items-center justify-between gap-2 text-xs text-text-secondary">
          <span className="tabular-nums">
            Showing {filteredGoals.length} {pluralize(filteredGoals.length, 'goal', 'goals')} in{' '}
            {selectedYear}
          </span>
          {hasFilters ? (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setCategoryFilter('');
                setPriorityFilter('');
                setStatusFilter('active');
              }}
              className="cursor-pointer font-semibold text-accent-text hover:underline"
            >
              Clear filters
            </button>
          ) : null}
        </div>
      </section>

      {/* Goals Collection */}
      {loading ? (
        <div className="card-surface rounded-3xl p-8 text-sm text-text-secondary">
          Loading goals…
        </div>
      ) : filteredGoals.length === 0 ? (
        <div className="card-surface flex flex-col items-start gap-3 rounded-3xl p-8">
          <p className="text-base font-semibold text-text-primary">
            {yearGoalsWithProgress.length === 0
              ? `No goals set for ${selectedYear} yet`
              : 'No goals match your filters'}
          </p>
          <p className="max-w-[60ch] text-sm text-text-secondary">
            {yearGoalsWithProgress.length === 0
              ? 'Create your first annual goal from scratch or start with an optional template.'
              : 'Try broadening your search or clearing the active filters.'}
          </p>
          {yearGoalsWithProgress.length === 0 ? (
            <button
              type="button"
              onClick={() => {
                setEditingGoal(null);
                setFormOpen(true);
              }}
              className="pressable inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover"
            >
              <Plus className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
              Create first goal
            </button>
          ) : null}
        </div>
      ) : viewMode === 'cards' ? (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredGoals.map(({ goal, progress }) => {
            const catName = goal.categoryId ? categoryById.get(goal.categoryId) ?? 'Other' : 'Uncategorized';
            const isArchived = goal.status === 'archived';
            return (
              <li key={goal.id} className="flex">
                <article className="card-surface flex w-full flex-col justify-between gap-4 rounded-3xl p-5">
                  <div className="flex flex-col gap-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${GOAL_STATUS_BADGE_CLASS[goal.status]}`}
                      >
                        {GOAL_STATUS_LABELS[goal.status]}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${GOAL_PRIORITY_BADGE_CLASS[goal.priority]}`}
                      >
                        {GOAL_PRIORITY_LABELS[goal.priority]}
                      </span>
                      <span className="rounded-full bg-surface px-2.5 py-0.5 text-[11px] font-medium text-text-secondary">
                        {catName}
                      </span>
                    </div>

                    <Link
                      to={`/goals/${encodeURIComponent(goal.id)}`}
                      className="group flex flex-col gap-1"
                    >
                      <h2 className="text-base font-semibold leading-snug text-text-primary group-hover:text-accent-text">
                        {goal.title}
                      </h2>
                      {goal.description ? (
                        <p className="line-clamp-2 text-sm text-text-secondary">
                          {goal.description}
                        </p>
                      ) : null}
                    </Link>

                    {/* Live Progress Bar */}
                    <div className="flex flex-col gap-1.5 rounded-2xl bg-subtle p-3">
                      <div className="flex items-center justify-between text-xs">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${GOAL_HEALTH_BADGE_CLASS[progress.health]}`}
                        >
                          {GOAL_HEALTH_LABELS[progress.health]}
                        </span>
                        <span className="tabular-nums font-semibold text-accent-text">
                          {progress.percentage}%
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-surface" aria-hidden="true">
                        <div
                          className="h-full rounded-full bg-accent transition-[width] duration-200 ease-[var(--ease-out)] motion-reduce:transition-none"
                          style={{
                            width: `${progress.percentage === 0 ? 0 : Math.max(4, progress.percentage)}%`,
                          }}
                        />
                      </div>
                      <div className="tabular-nums flex flex-wrap justify-between gap-2 text-[11px] text-text-muted">
                        <span>
                          {progress.completedMilestones}/{progress.totalMilestones} milestones ·{' '}
                          {progress.completedTasks}/{progress.totalTasks} tasks
                        </span>
                        {goal.targetDate ? <span>Due {formatShortDate(goal.targetDate)}</span> : null}
                      </div>
                    </div>

                    {progress.suggestedStatus ? (
                      <p className="rounded-xl bg-warning-bg px-3 py-1.5 text-[11px] font-medium text-warning-text">
                        Suggested status: {GOAL_STATUS_LABELS[progress.suggestedStatus]}
                      </p>
                    ) : null}
                  </div>

                  {/* Card Footer */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-3">
                    <Link
                      to={`/goals/${encodeURIComponent(goal.id)}`}
                      className="pressable inline-flex min-h-9 items-center gap-1 rounded-xl bg-accent-soft px-3 text-xs font-semibold text-accent-text hover:opacity-90"
                    >
                      Open
                      <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    </Link>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingGoal(goal);
                          setFormOpen(true);
                        }}
                        aria-label={`Edit ${goal.title}`}
                        className="pressable inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-text-secondary hover:bg-subtle hover:text-text-primary"
                      >
                        <Pencil className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDuplicate(goal)}
                        aria-label={`Duplicate ${goal.title}`}
                        className="pressable inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-text-secondary hover:bg-subtle hover:text-text-primary"
                      >
                        <Copy className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleArchiveToggle(goal)}
                        aria-label={isArchived ? `Restore ${goal.title}` : `Archive ${goal.title}`}
                        className="pressable inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-text-secondary hover:bg-subtle hover:text-text-primary"
                      >
                        {isArchived ? (
                          <ArchiveRestore className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                        ) : (
                          <Archive className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingGoal(goal)}
                        aria-label={`Delete ${goal.title}`}
                        className="pressable inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-text-secondary hover:bg-danger-bg hover:text-danger-text"
                      >
                        <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="card-surface overflow-x-auto rounded-3xl p-4">
          <table className="w-full min-w-[46rem] border-collapse text-start text-sm">
            <thead>
              <tr className="border-b border-border-subtle text-xs font-semibold text-text-secondary">
                <th className="py-2.5 pe-3 text-start">Goal</th>
                <th className="px-3 py-2.5 text-start">Category</th>
                <th className="px-3 py-2.5 text-start">Priority</th>
                <th className="px-3 py-2.5 text-start">Status</th>
                <th className="px-3 py-2.5 text-start">Due</th>
                <th className="px-3 py-2.5 text-end">Progress</th>
                <th className="py-2.5 ps-3 text-end">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle/70">
              {filteredGoals.map(({ goal, progress }) => {
                const catName = goal.categoryId ? categoryById.get(goal.categoryId) ?? 'Other' : 'Uncategorized';
                return (
                  <tr key={goal.id}>
                    <td className="py-3 pe-3">
                      <Link
                        to={`/goals/${encodeURIComponent(goal.id)}`}
                        className="font-semibold text-text-primary hover:text-accent-text hover:underline"
                      >
                        {goal.title}
                      </Link>
                    </td>
                    <td className="px-3 py-3 text-xs text-text-secondary whitespace-nowrap">
                      {catName}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${GOAL_PRIORITY_BADGE_CLASS[goal.priority]}`}
                      >
                        {GOAL_PRIORITY_LABELS[goal.priority]}
                      </span>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${GOAL_STATUS_BADGE_CLASS[goal.status]}`}
                      >
                        {GOAL_STATUS_LABELS[goal.status]}
                      </span>
                    </td>
                    <td className="tabular-nums px-3 py-3 text-xs text-text-secondary whitespace-nowrap">
                      {goal.targetDate ? formatShortDate(goal.targetDate) : '—'}
                    </td>
                    <td className="tabular-nums px-3 py-3 text-end font-semibold text-accent-text">
                      {progress.percentage}%
                    </td>
                    <td className="py-2.5 ps-3 text-end whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingGoal(goal);
                            setFormOpen(true);
                          }}
                          aria-label={`Edit ${goal.title}`}
                          className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-subtle hover:text-text-primary"
                        >
                          <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingGoal(goal)}
                          aria-label={`Delete ${goal.title}`}
                          className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-danger-bg hover:text-danger-text"
                        >
                          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <GoalFormModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingGoal(null);
        }}
        existingGoal={editingGoal}
        defaultYear={selectedYear}
        categories={snapshot.categories}
        onSave={handleSave}
        onOpenCategories={() => setCategoriesOpen(true)}
      />

      <TaxonomyManagerModal
        open={categoriesOpen}
        onClose={() => setCategoriesOpen(false)}
        title="Manage goal categories"
        description="Customize the life categories available across all years."
        singularLabel="Category"
        items={snapshot.categories}
        onCreate={async (name) => {
          await goalsRepository.createCategory(name);
          await refresh();
        }}
        onRename={async (id, name) => {
          await goalsRepository.updateCategory(id, name);
          await refresh();
        }}
        onDelete={async (id) => {
          await goalsRepository.deleteCategory(id);
          if (categoryFilter === id) setCategoryFilter('');
          await refresh();
        }}
      />

      <ConfirmDialog
        open={Boolean(deletingGoal)}
        onClose={() => setDeletingGoal(null)}
        onConfirm={() => void handleConfirmDelete()}
        title="Delete annual goal?"
        description={`"${deletingGoal?.title ?? ''}" and its objectives and milestones will be deleted. Any linked tasks will remain saved as ordinary tasks.`}
        confirmLabel="Delete goal"
      />
    </div>
  );
}
