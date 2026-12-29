import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  Bookmark,
  CalendarDays,
  CheckCircle2,
  Clock,
  Lightbulb,
  ListTodo,
  PenTool,
  Plus,
  Send,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { IDEA_STATUS_LABELS, PRODUCTION_STAGE_LABELS } from './constants';
import { formatCompactNumber, formatShortDate, formatWeekRange, pluralize } from './dates';
import { useContentWorkspace } from './useContentWorkspace';

const QUICK_ACTIONS = [
  {
    id: 'add-idea',
    label: 'Add content idea',
    to: '/content/ideas',
    icon: Lightbulb,
    primary: true,
  },
  {
    id: 'calendar-entry',
    label: 'New calendar entry',
    to: '/content/calendar',
    icon: CalendarDays,
  },
  {
    id: 'plan-week',
    label: 'Plan the week',
    to: '/content/weekly-planner',
    icon: ListTodo,
  },
  {
    id: 'add-reference',
    label: 'Add reference link',
    to: '/content/references',
    icon: Bookmark,
  },
  {
    id: 'record-performance',
    label: 'Record performance',
    to: '/content/performance',
    icon: BarChart3,
  },
] as const;

export function ContentDashboardPage() {
  const { metrics, loading, error, refresh } = useContentWorkspace();

  const overviewCards = [
    {
      id: 'total-ideas',
      label: 'Total ideas',
      value: metrics.overview.totalIdeas,
      icon: Lightbulb,
    },
    {
      id: 'developing',
      label: 'In development',
      value: metrics.overview.ideasInDevelopment,
      icon: Sparkles,
    },
    {
      id: 'ready',
      label: 'Ready to publish',
      value: metrics.overview.readyToPublish,
      icon: CheckCircle2,
    },
    {
      id: 'scheduled',
      label: 'Upcoming scheduled',
      value: metrics.overview.upcomingScheduled,
      icon: CalendarDays,
    },
    {
      id: 'published',
      label: 'Published',
      value: metrics.overview.published,
      icon: Send,
    },
    {
      id: 'awaiting',
      label: 'Awaiting completion',
      value: metrics.overview.awaitingCompletion,
      icon: Clock,
    },
  ];

  const maxStageCount = Math.max(
    1,
    ...metrics.productionStages.map((entry) => entry.count),
  );

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      {/* Header */}
      <header className="card-surface flex flex-col gap-5 rounded-3xl p-6 sm:p-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-accent-text shadow-[inset_0_1px_0_rgba(255,255,255,0.78)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]">
              <PenTool className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="flex min-w-0 flex-col gap-1">
              <h1 className="text-balance text-2xl font-semibold tracking-tight text-text-primary sm:text-3xl">
                Content Creation Workspace
              </h1>
              <p className="text-pretty max-w-[65ch] text-sm leading-relaxed text-text-secondary sm:text-base">
                Overview of your content pipeline—from raw ideas and weekly planning to production
                and published performance.
              </p>
            </div>
          </div>

          <Link
            to="/content/ideas"
            className="pressable inline-flex min-h-11 shrink-0 items-center justify-center gap-2 self-start rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink hover:bg-accent-hover sm:self-auto"
          >
            <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            Add idea
          </Link>
        </div>

        {/* G. Quick Actions */}
        <nav aria-label="Content quick actions" className="flex flex-wrap gap-2">
          {QUICK_ACTIONS.filter((action) => !('primary' in action)).map((action) => {
            const Icon = action.icon;
            return (
              <Link
                key={action.id}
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

      {/* Error State */}
      {error ? (
        <div
          role="alert"
          className="card-surface flex flex-col gap-3 rounded-2xl border-danger-text/30 bg-danger-bg p-5 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5 text-sm text-danger-text">
            <AlertCircle className="mt-0.5 h-4.5 w-4.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void refresh()}
            className="pressable min-h-10 shrink-0 cursor-pointer rounded-xl bg-danger-solid px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
          >
            Try again
          </button>
        </div>
      ) : null}

      {/* A. Content Overview */}
      <section aria-labelledby="content-overview-heading" className="flex flex-col gap-3">
        <h2
          id="content-overview-heading"
          className="sr-only"
        >
          Content overview
        </h2>
        <ul className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
          {overviewCards.map((card) => {
            const Icon = card.icon;
            return (
              <li
                key={card.id}
                className="card-surface flex flex-col justify-between gap-3 rounded-2xl p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-text-secondary">{card.label}</span>
                  <Icon
                    className="h-4 w-4 shrink-0 text-text-muted"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                </div>
                <p className="tabular-nums text-2xl font-semibold tracking-tight text-text-primary">
                  {loading ? '—' : card.value}
                </p>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Main Dashboard Grid */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Left Column: B. Upcoming Content + E. Production Overview */}
        <div className="flex flex-col gap-4 lg:col-span-7">
          {/* B. Upcoming Content */}
          <section
            aria-labelledby="upcoming-content-heading"
            className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:p-6"
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2
                  id="upcoming-content-heading"
                  className="text-base font-semibold text-text-primary"
                >
                  Upcoming content
                </h2>
                <p className="text-sm text-text-secondary">
                  Next scheduled posts from your content calendar.
                </p>
              </div>
              <Link
                to="/content/calendar"
                className="pressable inline-flex min-h-9 shrink-0 items-center gap-1 rounded-xl px-2.5 text-sm font-medium text-accent-text hover:bg-accent-soft whitespace-nowrap"
              >
                Calendar
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </Link>
            </div>

            {metrics.upcomingContent.length === 0 ? (
              <div className="flex flex-col items-start gap-2 rounded-2xl bg-subtle p-5">
                <p className="text-sm font-medium text-text-primary">
                  No scheduled content yet
                </p>
                <p className="text-sm text-text-secondary">
                  Items with a publication date in your Content Calendar will appear here.
                </p>
                <Link
                  to="/content/calendar"
                  className="pressable mt-1 inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-accent-soft px-3.5 py-2 text-xs font-semibold text-accent-text hover:opacity-90"
                >
                  Open Content Calendar
                </Link>
              </div>
            ) : (
              <ul className="flex flex-col gap-2">
                {metrics.upcomingContent.map((item) => (
                  <li key={item.id}>
                    <Link
                      to={`/content/production?item=${encodeURIComponent(item.id)}`}
                      className="pressable flex flex-col gap-1.5 rounded-2xl bg-subtle p-3.5 hover:bg-accent-soft sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-text-primary">
                          {item.title}
                        </p>
                        <p className="text-xs text-text-secondary">
                          {[item.platform, item.format].filter(Boolean).join(' · ') ||
                            'Platform and format not set'}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="rounded-lg bg-surface px-2 py-1 text-xs font-medium text-text-secondary whitespace-nowrap">
                          {PRODUCTION_STAGE_LABELS[item.productionStage]}
                        </span>
                        {item.publicationDate ? (
                          <span className="tabular-nums text-xs font-medium text-text-primary whitespace-nowrap">
                            {formatShortDate(item.publicationDate)}
                          </span>
                        ) : null}
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* E. Production Overview */}
          <section
            aria-labelledby="production-overview-heading"
            className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:p-6"
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2
                  id="production-overview-heading"
                  className="text-base font-semibold text-text-primary"
                >
                  Production overview
                </h2>
                <p className="text-sm text-text-secondary">
                  Count of content pieces across all seven stages.
                </p>
              </div>
              <Link
                to="/content/production"
                className="pressable inline-flex min-h-9 shrink-0 items-center gap-1 rounded-xl px-2.5 text-sm font-medium text-accent-text hover:bg-accent-soft whitespace-nowrap"
              >
                Board
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </Link>
            </div>

            <ul className="flex flex-col gap-2.5">
              {metrics.productionStages.map((entry) => {
                const widthPct = entry.count === 0 ? 0 : Math.max(8, (entry.count / maxStageCount) * 100);
                return (
                  <li key={entry.stage}>
                    <Link
                      to={`/content/production?stage=${entry.stage}`}
                      className="pressable flex items-center gap-3 rounded-lg px-1 py-1 hover:bg-subtle"
                    >
                      <span className="w-28 shrink-0 truncate text-xs font-medium text-text-secondary sm:w-32">
                        {entry.label}
                      </span>
                      <div
                        className="h-2.5 flex-1 overflow-hidden rounded-full bg-subtle"
                        aria-hidden="true"
                      >
                        <div
                          className="h-full rounded-full bg-accent transition-[width] duration-200 ease-[var(--ease-out)] motion-reduce:transition-none"
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                      <span className="tabular-nums w-8 shrink-0 text-end text-xs font-semibold text-text-primary">
                        {loading ? '—' : entry.count}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>

        {/* Right Column: C. Weekly Overview + D. Recent Ideas + F. Performance Snapshot */}
        <div className="flex flex-col gap-4 lg:col-span-5">
          {/* C. Weekly Overview */}
          <section
            aria-labelledby="weekly-overview-heading"
            className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:p-6"
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2
                  id="weekly-overview-heading"
                  className="text-base font-semibold text-text-primary"
                >
                  Weekly overview
                </h2>
                <p className="tabular-nums text-xs font-medium text-text-muted">
                  {formatWeekRange(metrics.weekly.weekStart)}
                </p>
              </div>
              <Link
                to="/content/weekly-planner"
                className="pressable inline-flex min-h-9 shrink-0 items-center gap-1 rounded-xl px-2.5 text-sm font-medium text-accent-text hover:bg-accent-soft whitespace-nowrap"
              >
                Planner
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </Link>
            </div>

            <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-2">
              <div className="rounded-xl bg-subtle px-3.5 py-2.5">
                <dt className="text-xs font-medium text-text-secondary">Planned</dt>
                <dd className="tabular-nums mt-0.5 text-lg font-semibold text-text-primary">
                  {loading ? '—' : metrics.weekly.planned}
                </dd>
              </div>
              <div className="rounded-xl bg-subtle px-3.5 py-2.5">
                <dt className="text-xs font-medium text-text-secondary">Completed</dt>
                <dd className="tabular-nums mt-0.5 text-lg font-semibold text-text-primary">
                  {loading ? '—' : metrics.weekly.completed}
                </dd>
              </div>
              <div className="rounded-xl bg-subtle px-3.5 py-2.5">
                <dt className="text-xs font-medium text-text-secondary">Published</dt>
                <dd className="tabular-nums mt-0.5 text-lg font-semibold text-text-primary">
                  {loading ? '—' : metrics.weekly.published}
                </dd>
              </div>
              <div className="rounded-xl bg-subtle px-3.5 py-2.5">
                <dt className="text-xs font-medium text-text-secondary">Outstanding</dt>
                <dd className="tabular-nums mt-0.5 text-lg font-semibold text-text-primary">
                  {loading ? '—' : metrics.weekly.outstanding}
                </dd>
              </div>
              <div className="col-span-2 rounded-xl bg-subtle px-3.5 py-2.5 sm:col-span-1 lg:col-span-2">
                <dt className="text-xs font-medium text-text-secondary">
                  Carried over from previous week
                </dt>
                <dd className="tabular-nums mt-0.5 text-lg font-semibold text-text-primary">
                  {loading ? '—' : metrics.weekly.carriedOver}
                </dd>
              </div>
            </dl>
          </section>

          {/* D. Recent Content Ideas */}
          <section
            aria-labelledby="recent-ideas-heading"
            className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:p-6"
          >
            <div className="flex items-center justify-between gap-3">
              <h2
                id="recent-ideas-heading"
                className="text-base font-semibold text-text-primary"
              >
                Recent content ideas
              </h2>
              <Link
                to="/content/ideas"
                className="pressable inline-flex min-h-9 shrink-0 items-center gap-1 rounded-xl px-2.5 text-sm font-medium text-accent-text hover:bg-accent-soft whitespace-nowrap"
              >
                View all
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </Link>
            </div>

            {metrics.recentIdeas.length === 0 ? (
              <div className="flex flex-col items-start gap-2 rounded-2xl bg-subtle p-4">
                <p className="text-sm font-medium text-text-primary">No ideas saved yet</p>
                <p className="text-sm text-text-secondary">
                  Capture quick titles or rough concepts in the Ideas Bank and develop them later.
                </p>
                <Link
                  to="/content/ideas"
                  className="pressable mt-1 inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-accent-soft px-3.5 py-2 text-xs font-semibold text-accent-text hover:opacity-90"
                >
                  <Plus className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                  Add first idea
                </Link>
              </div>
            ) : (
              <ul className="flex flex-col gap-2">
                {metrics.recentIdeas.map((idea) => (
                  <li key={idea.id}>
                    <Link
                      to={`/content/ideas?item=${encodeURIComponent(idea.id)}`}
                      className="pressable flex items-center justify-between gap-3 rounded-xl bg-subtle px-3.5 py-2.5 hover:bg-accent-soft"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-text-primary">
                          {idea.title}
                        </p>
                        <p className="text-xs text-text-secondary">
                          {IDEA_STATUS_LABELS[idea.ideaStatus]}
                          {idea.platform ? ` · ${idea.platform}` : ''}
                        </p>
                      </div>
                      <ArrowRight
                        className="h-4 w-4 shrink-0 text-text-muted"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* F. Performance Snapshot */}
          <section
            aria-labelledby="performance-snapshot-heading"
            className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:p-6"
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2
                  id="performance-snapshot-heading"
                  className="text-base font-semibold text-text-primary"
                >
                  Performance snapshot
                </h2>
                <p className="tabular-nums text-xs font-medium text-text-muted">
                  {loading
                    ? 'Loading metrics…'
                    : `${metrics.performance.trackedCount} ${pluralize(
                        metrics.performance.trackedCount,
                        'post tracked',
                        'posts tracked',
                      )}`}
                </p>
              </div>
              <Link
                to="/content/performance"
                className="pressable inline-flex min-h-9 shrink-0 items-center gap-1 rounded-xl px-2.5 text-sm font-medium text-accent-text hover:bg-accent-soft whitespace-nowrap"
              >
                Tracker
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </Link>
            </div>

            <dl className="grid grid-cols-3 gap-2">
              <div className="rounded-xl bg-subtle px-3 py-2.5">
                <dt className="text-[11px] font-medium text-text-secondary">Views</dt>
                <dd className="tabular-nums mt-0.5 text-base font-semibold text-text-primary">
                  {loading ? '—' : formatCompactNumber(metrics.performance.totalViews)}
                </dd>
              </div>
              <div className="rounded-xl bg-subtle px-3 py-2.5">
                <dt className="text-[11px] font-medium text-text-secondary">Engagement</dt>
                <dd className="tabular-nums mt-0.5 text-base font-semibold text-text-primary">
                  {loading ? '—' : formatCompactNumber(metrics.performance.totalEngagement)}
                </dd>
              </div>
              <div className="rounded-xl bg-subtle px-3 py-2.5">
                <dt className="text-[11px] font-medium text-text-secondary">Followers</dt>
                <dd className="tabular-nums mt-0.5 text-base font-semibold text-text-primary">
                  {loading
                    ? '—'
                    : `${metrics.performance.followerGrowth > 0 ? '+' : ''}${formatCompactNumber(
                        metrics.performance.followerGrowth,
                      )}`}
                </dd>
              </div>
            </dl>

            {metrics.performance.bestPerforming ? (
              <div className="flex items-start gap-2.5 rounded-2xl bg-subtle p-3.5">
                <TrendingUp
                  className="mt-0.5 h-4 w-4 shrink-0 text-accent-text"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="text-xs font-medium text-text-secondary">Best-performing content</p>
                  <p className="truncate text-sm font-semibold text-text-primary">
                    {metrics.performance.bestPerforming.title}
                  </p>
                  <p className="tabular-nums text-xs text-text-secondary">
                    {formatCompactNumber(metrics.performance.bestPerforming.views)} views ·{' '}
                    {formatCompactNumber(metrics.performance.bestPerforming.engagement)} engagement
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-xs text-text-secondary">
                No performance entries recorded yet. Add manual post metrics in the Performance
                Tracker to populate this snapshot.
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
