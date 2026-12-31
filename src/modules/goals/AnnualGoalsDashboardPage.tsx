import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  BookOpenCheck,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Flag,
  Layers,
  Link2,
  Plus,
  Target,
} from 'lucide-react';
import {
  GOAL_STATUS_LABELS,
  MILESTONE_STATUS_LABELS,
  MONTH_LABELS,
  QUARTER_LABELS,
} from './constants';
import { daysUntil, formatShortDate, pluralize } from './dates';
import { computeObjectiveProgress } from './progress';
import { useAnnualGoals } from './useAnnualGoals';
import { AnnualGoalsNav } from './components/AnnualGoalsNav';
import {
  ProgressBarChart,
  ProgressDonut,
  type ProgressBarDatum,
} from './components/ProgressVisuals';
import type { GoalStatus } from './types';

type TimeFilter = 'year' | 'quarter' | 'month' | 'week';
type ChartViewMode = 'categories' | 'goals';

const QUICK_ACTIONS = [
  { label: 'Create annual goal', to: '/goals/list?new=1', icon: Plus, primary: true },
  { label: 'Add milestone', to: '/goals/milestones?new=1', icon: Flag },
  { label: 'Quarterly objectives', to: '/goals/list?level=quarterly', icon: Layers },
  { label: 'Monthly objectives', to: '/goals/list?level=monthly', icon: CalendarClock },
  { label: 'Link existing task', to: '/goals/list?linkTask=1', icon: Link2 },
  { label: 'Start review', to: '/goals/reviews?new=1', icon: BookOpenCheck },
] as const;

const STATUS_BADGE_CLASS: Record<GoalStatus, string> = {
  not_started: 'bg-subtle text-text-secondary',
  in_progress: 'bg-accent-soft text-accent-text',
  completed: 'bg-success-bg text-success-text',
  on_hold: 'bg-warning-bg text-warning-text',
  at_risk: 'bg-danger-bg text-danger-text',
  cancelled: 'bg-subtle text-text-muted',
  archived: 'bg-subtle text-text-muted',
};

export function AnnualGoalsDashboardPage() {
  const {
    selectedYear,
    setSelectedYear,
    availableYears,
    snapshot,
    metrics,
    loading,
    error,
    refresh,
  } = useAnnualGoals();

  const [chartMode, setChartMode] = useState<ChartViewMode>('goals');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [goalFilter, setGoalFilter] = useState<string>('all');
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('year');

  const categoryById = useMemo(
    () => new Map(snapshot.categories.map((cat) => [cat.id, cat.name])),
    [snapshot.categories],
  );

  // Filtered graph dataset updates automatically whenever goals, objectives, milestones, or tasks change.
  const chartData: ProgressBarDatum[] = useMemo(() => {
    if (chartMode === 'categories') {
      const rows =
        categoryFilter === 'all'
          ? metrics.categoryProgress
          : metrics.categoryProgress.filter(
              (row) => (row.categoryId ?? '__uncategorized__') === categoryFilter,
            );

      return rows.map((row) => ({
        id: row.categoryId ?? '__uncategorized__',
        label: row.categoryName,
        percentage: row.averageProgress,
        hint: `${row.goalCount} ${pluralize(row.goalCount, 'goal', 'goals')} · ${row.completedCount} completed`,
        completedText: `${row.completedWork} ${pluralize(row.completedWork, 'item', 'items')} done`,
        remainingText: `${row.remainingWork} remaining`,
        to: row.categoryId ? `/goals/list?category=${encodeURIComponent(row.categoryId)}` : '/goals/list',
      }));
    }

    // Individual Goal or Time-Period view
    const periodObjectiveIds = new Set<string>();
    const hasTimeFilter = timeFilter !== 'year';
    if (hasTimeFilter) {
      const sourceObjectives =
        timeFilter === 'quarter'
          ? metrics.currentPeriod.quarterlyObjectives
          : timeFilter === 'month'
            ? metrics.currentPeriod.monthlyObjectives
            : metrics.currentPeriod.weeklyObjectives;
      for (const obj of sourceObjectives) {
        periodObjectiveIds.add(obj.goalId);
      }
    }

    return metrics.goalProgressList
      .filter(({ goal }) => {
        if (categoryFilter !== 'all' && (goal.categoryId ?? '__uncategorized__') !== categoryFilter) {
          return false;
        }
        if (goalFilter !== 'all' && goal.id !== goalFilter) {
          return false;
        }
        if (hasTimeFilter && !periodObjectiveIds.has(goal.id)) {
          return false;
        }
        return true;
      })
      .map(({ goal, progress }) => {
        const catName = goal.categoryId ? categoryById.get(goal.categoryId) ?? 'Other' : 'Uncategorized';
        const periodLabel =
          timeFilter === 'quarter'
            ? QUARTER_LABELS[metrics.currentPeriod.quarter]
            : timeFilter === 'month'
              ? MONTH_LABELS[metrics.currentPeriod.month - 1]
              : timeFilter === 'week'
                ? `Week of ${formatShortDate(metrics.currentPeriod.weekStart)}`
                : `${selectedYear}`;

        return {
          id: goal.id,
          label: goal.title,
          percentage: progress.percentage,
          hint: `${catName} · ${GOAL_STATUS_LABELS[goal.status]} · ${periodLabel}`,
          completedText: `${progress.completedMilestones}/${progress.totalMilestones} milestones · ${progress.completedTasks}/${progress.totalTasks} tasks`,
          remainingText: `${progress.remainingWorkCount} remaining`,
          to: `/goals/${encodeURIComponent(goal.id)}`,
        };
      });
  }, [chartMode, categoryFilter, goalFilter, timeFilter, metrics, categoryById, selectedYear]);

  const statusOverviewRows = [
    { key: 'not_started' as const, label: 'Not Started', count: metrics.statusCounts.not_started },
    { key: 'in_progress' as const, label: 'In Progress', count: metrics.statusCounts.in_progress },
    { key: 'completed' as const, label: 'Completed', count: metrics.statusCounts.completed },
    { key: 'on_hold' as const, label: 'On Hold', count: metrics.statusCounts.on_hold },
    { key: 'at_risk' as const, label: 'At Risk', count: metrics.statusCounts.at_risk },
    {
      key: 'archived' as const,
      label: 'Cancelled / Archived',
      count: metrics.statusCounts.cancelled + metrics.statusCounts.archived,
    },
  ];

  const goalById = useMemo(
    () => new Map(snapshot.goals.map((g) => [g.id, g])),
    [snapshot.goals],
  );

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      {/* Header with Year Selector */}
      <header className="card-surface flex flex-col gap-5 rounded-3xl p-5 sm:p-7">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-accent-text shadow-[inset_0_1px_0_rgba(255,255,255,0.78)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]">
              <Target className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="text-balance text-2xl font-semibold tracking-tight text-text-primary sm:text-3xl">
                {selectedYear} Annual Goals
              </h1>
              <p className="text-pretty max-w-[65ch] text-sm leading-relaxed text-text-secondary sm:text-base">
                Connect your ambitions for {selectedYear} to quarterly, monthly, and weekly
                objectives, milestones, and linked tasks.
              </p>
            </div>
          </div>

          {/* A. Multi-Year Switcher */}
          <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
            <div className="inline-flex items-center rounded-xl bg-subtle p-1">
              <button
                type="button"
                onClick={() => setSelectedYear(selectedYear - 1)}
                aria-label={`View ${selectedYear - 1} goals`}
                className="pressable inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-surface hover:text-text-primary"
              >
                <ChevronLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </button>

              <label htmlFor="goal-year-select" className="sr-only">
                Select goal year
              </label>
              <select
                id="goal-year-select"
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                className="tabular-nums min-h-9 cursor-pointer rounded-lg bg-transparent px-2.5 text-base font-semibold text-text-primary sm:text-sm"
              >
                {availableYears.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setSelectedYear(selectedYear + 1)}
                aria-label={`View ${selectedYear + 1} goals`}
                className="pressable inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-surface hover:text-text-primary"
              >
                <ChevronRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>

            <Link
              to="/goals/list?new=1"
              className="pressable inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover"
            >
              <Plus className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
              New goal
            </Link>
          </div>
        </div>

        {/* H. Quick Actions */}
        <nav aria-label="Annual Goals quick actions" className="flex flex-wrap gap-2">
          {QUICK_ACTIONS.filter((a) => !('primary' in a)).map((action) => {
            const Icon = action.icon;
            return (
              <Link
                key={action.label}
                to={action.to}
                className="pressable inline-flex min-h-10 items-center gap-2 rounded-xl border border-border-strong bg-subtle px-3.5 py-2 text-sm font-medium text-text-primary hover:bg-accent-soft hover:text-accent-text"
              >
                <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span className="whitespace-nowrap">{action.label}</span>
              </Link>
            );
          })}
        </nav>
      </header>

      {/* Internal Section Navigation (no main-sidebar dropdown!) */}
      <AnnualGoalsNav />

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
            className="pressable min-h-10 shrink-0 cursor-pointer rounded-xl bg-danger-solid px-4 text-sm font-semibold text-white hover:opacity-90"
          >
            Try again
          </button>
        </div>
      ) : null}

      {/* B. Overall Annual Progress + E. Status Overview */}
      <div className="grid gap-4 lg:grid-cols-12">
        <section
          aria-labelledby="overall-progress-heading"
          className="card-surface flex flex-col items-center gap-6 rounded-3xl p-6 sm:flex-row sm:items-center lg:col-span-7"
        >
          <ProgressDonut
            percentage={loading ? 0 : metrics.overallCompletion}
            label={`Overall ${selectedYear} goal completion`}
            sublabel={`${selectedYear} complete`}
          />

          <div className="flex min-w-0 flex-1 flex-col gap-4 text-center sm:text-start">
            <div>
              <h2
                id="overall-progress-heading"
                className="text-lg font-semibold text-text-primary"
              >
                Overall annual progress
              </h2>
              <p className="mt-0.5 text-sm text-text-secondary">
                {metrics.totalGoals === 0
                  ? `No annual goals added for ${selectedYear} yet. Progress calculates automatically from your goals, milestones, and linked tasks.`
                  : `Calculated dynamically across ${metrics.totalGoals} active ${pluralize(
                      metrics.totalGoals,
                      'goal',
                      'goals',
                    )} in ${selectedYear}.`}
              </p>
            </div>

            <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-xl bg-subtle px-3 py-2.5">
                <dt className="text-[11px] font-medium text-text-secondary">Total</dt>
                <dd className="tabular-nums mt-0.5 text-xl font-semibold text-text-primary">
                  {loading ? '—' : metrics.totalGoals}
                </dd>
              </div>
              <div className="rounded-xl bg-subtle px-3 py-2.5">
                <dt className="text-[11px] font-medium text-text-secondary">Completed</dt>
                <dd className="tabular-nums mt-0.5 text-xl font-semibold text-success-text">
                  {loading ? '—' : metrics.completedCount}
                </dd>
              </div>
              <div className="rounded-xl bg-subtle px-3 py-2.5">
                <dt className="text-[11px] font-medium text-text-secondary">In progress</dt>
                <dd className="tabular-nums mt-0.5 text-xl font-semibold text-accent-text">
                  {loading ? '—' : metrics.inProgressCount}
                </dd>
              </div>
              <div className="rounded-xl bg-subtle px-3 py-2.5">
                <dt className="text-[11px] font-medium text-text-secondary">Not started</dt>
                <dd className="tabular-nums mt-0.5 text-xl font-semibold text-text-primary">
                  {loading ? '—' : metrics.notStartedCount}
                </dd>
              </div>
            </dl>
          </div>
        </section>

        {/* E. Goal Status Overview */}
        <section
          aria-labelledby="status-overview-heading"
          className="card-surface flex flex-col gap-3 rounded-3xl p-6 lg:col-span-5"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 id="status-overview-heading" className="text-base font-semibold text-text-primary">
              Status overview
            </h2>
            <Link
              to="/goals/list"
              className="text-xs font-semibold text-accent-text hover:underline"
            >
              Manage goals
            </Link>
          </div>

          <ul className="grid grid-cols-2 gap-2">
            {statusOverviewRows.map((row) => (
              <li key={row.key}>
                <Link
                  to={row.key === 'archived' ? '/goals/list?status=archived' : `/goals/list?status=${row.key}`}
                  className="pressable flex items-center justify-between gap-2 rounded-xl bg-subtle px-3 py-2.5 hover:bg-accent-soft"
                >
                  <span className="truncate text-xs font-medium text-text-secondary">
                    {row.label}
                  </span>
                  <span
                    className={`tabular-nums shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_BADGE_CLASS[row.key]}`}
                  >
                    {loading ? '—' : row.count}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* C. Goal Progress Graphs and Visualisations */}
      <section
        aria-labelledby="progress-graph-heading"
        className="card-surface flex flex-col gap-5 rounded-3xl p-5 sm:p-6"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex items-start gap-2.5">
            <BarChart3
              className="mt-0.5 h-5 w-5 shrink-0 text-accent-text"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <div>
              <h2 id="progress-graph-heading" className="text-base font-semibold text-text-primary">
                Goal progress visualisation
              </h2>
              <p className="text-sm text-text-secondary">
                Filter completion percentages by category, individual goal, or time period.
              </p>
            </div>
          </div>

          {/* Graph Mode & Filters */}
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Chart grouping"
              className="inline-flex rounded-xl bg-subtle p-1"
            >
              <button
                type="button"
                onClick={() => setChartMode('goals')}
                aria-pressed={chartMode === 'goals'}
                className={`pressable min-h-8 cursor-pointer rounded-lg px-3 text-xs font-semibold ${
                  chartMode === 'goals'
                    ? 'bg-accent-soft text-accent-text'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                By goal
              </button>
              <button
                type="button"
                onClick={() => setChartMode('categories')}
                aria-pressed={chartMode === 'categories'}
                className={`pressable min-h-8 cursor-pointer rounded-lg px-3 text-xs font-semibold ${
                  chartMode === 'categories'
                    ? 'bg-accent-soft text-accent-text'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                By category
              </button>
            </div>

            <select
              aria-label="Filter graph by category"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setGoalFilter('all');
              }}
              className="min-h-9 rounded-xl border border-border-subtle bg-surface px-3 text-base text-text-primary sm:text-xs"
            >
              <option value="all">All categories</option>
              {snapshot.categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>

            {chartMode === 'goals' ? (
              <select
                aria-label="Filter graph by individual goal"
                value={goalFilter}
                onChange={(e) => setGoalFilter(e.target.value)}
                className="min-h-9 rounded-xl border border-border-subtle bg-surface px-3 text-base text-text-primary sm:text-xs"
              >
                <option value="all">All goals</option>
                {metrics.goalProgressList
                  .filter(({ goal }) =>
                    categoryFilter === 'all'
                      ? true
                      : (goal.categoryId ?? '__uncategorized__') === categoryFilter,
                  )
                  .map(({ goal }) => (
                    <option key={goal.id} value={goal.id}>
                      {goal.title}
                    </option>
                  ))}
              </select>
            ) : null}

            <select
              aria-label="Filter graph by time period"
              value={timeFilter}
              onChange={(e) => setTimeFilter(e.target.value as TimeFilter)}
              className="min-h-9 rounded-xl border border-border-subtle bg-surface px-3 text-base text-text-primary sm:text-xs"
            >
              <option value="year">Full year ({selectedYear})</option>
              <option value="quarter">
                Current quarter ({QUARTER_LABELS[metrics.currentPeriod.quarter]})
              </option>
              <option value="month">
                Current month ({MONTH_LABELS[metrics.currentPeriod.month - 1]})
              </option>
              <option value="week">Current week</option>
            </select>
          </div>
        </div>

        <ProgressBarChart
          data={chartData}
          emptyTitle={
            metrics.totalGoals === 0
              ? `No goals for ${selectedYear} yet`
              : 'No goals match the selected filters'
          }
          emptyDescription={
            metrics.totalGoals === 0
              ? 'Once you create annual goals in Stage 2, their live completion bars will render here and update automatically as tasks and milestones are completed.'
              : 'Try switching back to All categories, All goals, or Full year.'
          }
        />
      </section>

      <div className="grid gap-4 lg:grid-cols-12">
        {/* D. Progress by Category */}
        <section
          aria-labelledby="category-progress-heading"
          className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:p-6 lg:col-span-6"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2
                id="category-progress-heading"
                className="text-base font-semibold text-text-primary"
              >
                Progress by category
              </h2>
              <p className="text-xs text-text-secondary">
                Select any category to view its goals.
              </p>
            </div>
            <Link
              to="/goals/list"
              className="inline-flex items-center gap-1 text-xs font-semibold text-accent-text hover:underline whitespace-nowrap"
            >
              All goals
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </div>

          {metrics.categoryProgress.length === 0 ? (
            <div className="flex flex-col gap-2 rounded-2xl bg-subtle p-4">
              <p className="text-sm font-medium text-text-primary">No categories active yet</p>
              <p className="text-xs text-text-secondary">
                {snapshot.categories.length} default categories are ready (Personal, Work, School
                and Education, Career, Content Creation, Finance, Health and Fitness, Relationships,
                Skills Development, Other).
              </p>
            </div>
          ) : (
            <ul className="grid gap-2.5 sm:grid-cols-2">
              {metrics.categoryProgress.map((cat) => (
                <li key={cat.categoryId ?? '__uncategorized__'}>
                  <Link
                    to={
                      cat.categoryId
                        ? `/goals/list?category=${encodeURIComponent(cat.categoryId)}`
                        : '/goals/list'
                    }
                    className="pressable flex flex-col gap-2 rounded-2xl bg-subtle p-3.5 hover:bg-accent-soft"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-sm font-semibold text-text-primary">
                        {cat.categoryName}
                      </span>
                      <span className="tabular-nums text-sm font-semibold text-accent-text">
                        {cat.averageProgress}%
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-surface" aria-hidden="true">
                      <div
                        className="h-full rounded-full bg-accent"
                        style={{
                          width: `${cat.averageProgress === 0 ? 0 : Math.max(5, cat.averageProgress)}%`,
                        }}
                      />
                    </div>
                    <span className="tabular-nums text-xs text-text-muted">
                      {cat.goalCount} {pluralize(cat.goalCount, 'goal', 'goals')}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* F. Upcoming Milestones and Deadlines */}
        <section
          aria-labelledby="upcoming-milestones-heading"
          className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:p-6 lg:col-span-6"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2
                id="upcoming-milestones-heading"
                className="text-base font-semibold text-text-primary"
              >
                Upcoming milestones
              </h2>
              <p className="text-xs text-text-secondary">
                Next important checkpoints and deadlines in {selectedYear}.
              </p>
            </div>
            <Link
              to="/goals/milestones"
              className="inline-flex items-center gap-1 text-xs font-semibold text-accent-text hover:underline whitespace-nowrap"
            >
              View all
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </div>

          {metrics.upcomingMilestones.length === 0 ? (
            <div className="flex flex-col items-start gap-2 rounded-2xl bg-subtle p-4">
              <p className="text-sm font-medium text-text-primary">No upcoming milestones</p>
              <p className="text-xs text-text-secondary">
                Add key checkpoints under any annual goal to track deadlines here.
              </p>
            </div>
          ) : (
            <ul className="flex flex-col gap-2">
              {metrics.upcomingMilestones.map(({ milestone, goal, categoryName, goalProgress }) => {
                const days = milestone.targetDate ? daysUntil(milestone.targetDate) : null;
                return (
                  <li key={milestone.id}>
                    <Link
                      to={`/goals/milestones?goal=${encodeURIComponent(goal.id)}`}
                      className="pressable flex flex-col gap-1.5 rounded-2xl bg-subtle p-3.5 hover:bg-accent-soft sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-text-primary">
                          {milestone.title}
                        </p>
                        <p className="truncate text-xs text-text-secondary">
                          {goal.title} · {categoryName}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2 text-xs">
                        <span className="rounded-lg bg-surface px-2 py-1 font-medium text-text-secondary whitespace-nowrap">
                          {MILESTONE_STATUS_LABELS[milestone.status]}
                        </span>
                        <span className="tabular-nums font-semibold text-accent-text whitespace-nowrap">
                          {goalProgress}%
                        </span>
                        {milestone.targetDate ? (
                          <span className="tabular-nums text-text-muted whitespace-nowrap">
                            {days !== null && days < 0
                              ? `${Math.abs(days)}d overdue`
                              : formatShortDate(milestone.targetDate)}
                          </span>
                        ) : null}
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* G. Current Period Overview */}
      <section
        aria-labelledby="current-period-heading"
        className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:p-6"
      >
        <div>
          <h2 id="current-period-heading" className="text-base font-semibold text-text-primary">
            Current period focus
          </h2>
          <p className="text-xs text-text-secondary">
            {QUARTER_LABELS[metrics.currentPeriod.quarter]} ·{' '}
            {MONTH_LABELS[metrics.currentPeriod.month - 1]} {selectedYear}
          </p>
        </div>

        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
          {[
            {
              title: 'Quarter objectives',
              items: metrics.currentPeriod.quarterlyObjectives.map((obj) => ({
                id: obj.id,
                label: obj.title,
                meta: `${computeObjectiveProgress(obj, snapshot.objectives, snapshot.tasks)}% · ${goalById.get(obj.goalId)?.title ?? 'Goal'}`,
              })),
              empty: 'No quarterly objectives set for this quarter yet.',
            },
            {
              title: 'Monthly objectives',
              items: metrics.currentPeriod.monthlyObjectives.map((obj) => ({
                id: obj.id,
                label: obj.title,
                meta: `${computeObjectiveProgress(obj, snapshot.objectives, snapshot.tasks)}% · ${goalById.get(obj.goalId)?.title ?? 'Goal'}`,
              })),
              empty: 'No monthly objectives set for this month yet.',
            },
            {
              title: 'Weekly priorities',
              items: metrics.currentPeriod.weeklyObjectives.map((obj) => ({
                id: obj.id,
                label: obj.title,
                meta: `${computeObjectiveProgress(obj, snapshot.objectives, snapshot.tasks)}% · ${goalById.get(obj.goalId)?.title ?? 'Goal'}`,
              })),
              empty: 'No weekly objectives planned yet.',
            },
            {
              title: 'Linked tasks',
              items: metrics.currentPeriod.linkedTasks.map((task) => ({
                id: task.id,
                label: task.title,
                meta: task.dueDate ? `Due ${formatShortDate(task.dueDate)}` : goalById.get(task.goalId ?? '')?.title ?? 'Goal task',
              })),
              empty: 'No open tasks linked to annual goals yet.',
            },
          ].map((panel) => (
            <div key={panel.title} className="flex flex-col gap-2.5 rounded-2xl bg-subtle p-4">
              <h3 className="text-xs font-semibold tracking-wide text-text-primary uppercase">
                {panel.title}
              </h3>
              {panel.items.length === 0 ? (
                <p className="text-xs leading-relaxed text-text-secondary">{panel.empty}</p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {panel.items.slice(0, 4).map((item) => (
                    <li key={item.id} className="rounded-xl bg-surface px-3 py-2">
                      <p className="truncate text-xs font-semibold text-text-primary">
                        {item.label}
                      </p>
                      <p className="tabular-nums truncate text-[11px] text-text-muted">
                        {item.meta}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
