import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  Pencil,
  Plus,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { formatCompactNumber, formatShortDate, pluralize, toIsoDate, addDaysIso } from '../dates';
import { getPlatformDotClass } from '../platformStyles';
import { contentRepository } from '../repository';
import { useContentWorkspace } from '../useContentWorkspace';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { PerformanceFormModal, type PerformanceFormValues } from './PerformanceFormModal';
import type { PerformanceRecord } from '../types';

type PeriodFilter = 'all' | '30d' | '90d' | 'year';

function calcEngagement(record: PerformanceRecord): number {
  return (
    (record.likes ?? 0) +
    (record.comments ?? 0) +
    (record.shares ?? 0) +
    (record.saves ?? 0)
  );
}

interface ComparisonRow {
  label: string;
  count: number;
  views: number;
  engagement: number;
}

function buildComparison(
  records: PerformanceRecord[],
  getKey: (record: PerformanceRecord) => string | null,
): ComparisonRow[] {
  const map = new Map<string, ComparisonRow>();
  for (const record of records) {
    const key = getKey(record);
    if (!key) continue;
    const prev = map.get(key) ?? { label: key, count: 0, views: 0, engagement: 0 };
    prev.count += 1;
    prev.views += record.views ?? 0;
    prev.engagement += calcEngagement(record);
    map.set(key, prev);
  }
  return Array.from(map.values()).sort((a, b) =>
    b.views !== a.views ? b.views - a.views : b.engagement - a.engagement,
  );
}

export function PerformanceTrackerPage() {
  const { snapshot, loading, refresh } = useContentWorkspace();
  const [searchParams, setSearchParams] = useSearchParams();

  const [period, setPeriod] = useState<PeriodFilter>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<PerformanceRecord | null>(null);
  const [preselectedContentId, setPreselectedContentId] = useState<string | null>(null);
  const [deletingRecord, setDeletingRecord] = useState<PerformanceRecord | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const itemById = useMemo(
    () => new Map(snapshot.items.map((item) => [item.id, item])),
    [snapshot.items],
  );
  const categoryById = useMemo(
    () => new Map(snapshot.categories.map((cat) => [cat.id, cat.name])),
    [snapshot.categories],
  );

  // Support deep linking from Production Tracker ("Log performance")
  useEffect(() => {
    const itemId = searchParams.get('item');
    if (!itemId || loading) return;
    setEditingRecord(null);
    setPreselectedContentId(itemId);
    setModalOpen(true);
    searchParams.delete('item');
    setSearchParams(searchParams, { replace: true });
  }, [searchParams, setSearchParams, loading]);

  const filteredRecords = useMemo(() => {
    const today = toIsoDate(new Date());
    const cutoff =
      period === '30d'
        ? addDaysIso(today, -30)
        : period === '90d'
          ? addDaysIso(today, -90)
          : period === 'year'
            ? `${new Date().getFullYear()}-01-01`
            : null;

    return [...snapshot.performanceRecords]
      .filter((record) => {
        if (!cutoff) return true;
        const dateKey = record.publicationDate ?? record.recordedAt.slice(0, 10);
        return dateKey >= cutoff;
      })
      .sort((a, b) => {
        const da = a.publicationDate ?? a.recordedAt.slice(0, 10);
        const dbDate = b.publicationDate ?? b.recordedAt.slice(0, 10);
        return dbDate.localeCompare(da);
      });
  }, [snapshot.performanceRecords, period]);

  const summary = useMemo(() => {
    const count = filteredRecords.length;
    let totalViews = 0;
    let totalEngagement = 0;
    let followerGrowth = 0;
    let viewsPosts = 0;

    for (const r of filteredRecords) {
      if (r.views !== null) {
        totalViews += r.views;
        viewsPosts += 1;
      }
      totalEngagement += calcEngagement(r);
      followerGrowth += r.followersGained ?? 0;
    }

    return {
      count,
      totalViews,
      totalEngagement,
      avgViews: viewsPosts > 0 ? Math.round(totalViews / viewsPosts) : 0,
      avgEngagement: count > 0 ? Math.round(totalEngagement / count) : 0,
      followerGrowth,
    };
  }, [filteredRecords]);

  const bestContent = useMemo(
    () =>
      [...filteredRecords]
        .sort((a, b) => {
          const va = a.views ?? 0;
          const vb = b.views ?? 0;
          return vb !== va ? vb - va : calcEngagement(b) - calcEngagement(a);
        })
        .slice(0, 5),
    [filteredRecords],
  );

  const byPlatform = useMemo(
    () =>
      buildComparison(
        filteredRecords,
        (r) => r.platform ?? itemById.get(r.contentItemId)?.platform ?? null,
      ),
    [filteredRecords, itemById],
  );

  const byFormat = useMemo(
    () =>
      buildComparison(
        filteredRecords,
        (r) => itemById.get(r.contentItemId)?.format ?? null,
      ),
    [filteredRecords, itemById],
  );

  const byCategory = useMemo(
    () =>
      buildComparison(filteredRecords, (r) => {
        const item = itemById.get(r.contentItemId);
        if (!item) return null;
        if (item.categoryId && categoryById.has(item.categoryId)) {
          return categoryById.get(item.categoryId)!;
        }
        return item.topic.trim() || null;
      }),
    [filteredRecords, itemById, categoryById],
  );

  const handleSave = async (values: PerformanceFormValues) => {
    let targetContentId = values.contentItemId;

    if (!editingRecord && !targetContentId && values.newItemTitle) {
      const created = await contentRepository.createItem({
        title: values.newItemTitle,
        platform: values.platform,
        publicationDate: values.publicationDate,
        inIdeasBank: false,
        inCalendar: Boolean(values.publicationDate),
        ideaStatus: 'published',
        productionStage: 'published',
        publishedAt: new Date().toISOString(),
      });
      targetContentId = created.id;
    }

    if (editingRecord) {
      await contentRepository.updatePerformanceRecord(editingRecord.id, {
        platform: values.platform,
        publicationDate: values.publicationDate,
        views: values.views,
        likes: values.likes,
        comments: values.comments,
        shares: values.shares,
        saves: values.saves,
        reach: values.reach,
        impressions: values.impressions,
        followersGained: values.followersGained,
        observations: values.observations,
      });
      setFeedback('Updated performance record.');
    } else {
      await contentRepository.createPerformanceRecord({
        contentItemId: targetContentId,
        platform: values.platform,
        publicationDate: values.publicationDate,
        views: values.views,
        likes: values.likes,
        comments: values.comments,
        shares: values.shares,
        saves: values.saves,
        reach: values.reach,
        impressions: values.impressions,
        followersGained: values.followersGained,
        observations: values.observations,
      });
      setFeedback('Saved performance metrics.');
    }
    await refresh();
  };

  const handleConfirmDelete = async () => {
    if (!deletingRecord) return;
    await contentRepository.deletePerformanceRecord(deletingRecord.id);
    setDeletingRecord(null);
    setFeedback('Deleted performance record.');
    await refresh();
  };

  const renderComparisonList = (title: string, rows: ComparisonRow[]) => (
    <section className="card-surface flex flex-col gap-3 rounded-3xl p-5">
      <h3 className="text-sm font-semibold text-text-primary">{title}</h3>
      {rows.length === 0 ? (
        <p className="text-xs text-text-secondary">
          Not enough data yet for this comparison.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {rows.slice(0, 5).map((row) => (
            <li
              key={row.label}
              className="flex items-center justify-between gap-3 rounded-xl bg-subtle px-3 py-2.5 text-xs"
            >
              <div className="min-w-0">
                <p className="truncate font-semibold text-text-primary">{row.label}</p>
                <p className="tabular-nums text-text-muted">
                  {row.count} {pluralize(row.count, 'post', 'posts')}
                </p>
              </div>
              <div className="shrink-0 text-end tabular-nums">
                <p className="font-semibold text-text-primary">
                  {formatCompactNumber(row.views)} views
                </p>
                <p className="text-text-secondary">
                  {formatCompactNumber(row.engagement)} eng.
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <Link
        to="/content"
        className="pressable inline-flex min-h-9 w-fit items-center gap-1.5 rounded-xl bg-subtle px-3 py-1.5 text-sm font-medium text-text-primary hover:bg-accent-soft hover:text-accent-text"
      >
        <ArrowLeft className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        Content Creation Workspace
      </Link>

      {/* Header */}
      <header className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:flex-row sm:items-start sm:justify-between sm:p-6">
        <div className="flex min-w-0 items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent-text">
            <BarChart3 className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h1 className="text-balance text-2xl font-semibold tracking-tight text-text-primary sm:text-3xl">
              Performance Tracker
            </h1>
            <p className="text-pretty text-sm text-text-secondary sm:text-base">
              Record manual metrics for published content, compare platforms and formats, and log
              what worked.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter period"
            value={period}
            onChange={(e) => setPeriod(e.target.value as PeriodFilter)}
            className="min-h-10 rounded-xl border border-border-subtle bg-subtle px-3 text-base text-text-primary sm:text-xs"
          >
            <option value="all">All time</option>
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
            <option value="year">This year</option>
          </select>

          <button
            type="button"
            onClick={() => {
              setEditingRecord(null);
              setPreselectedContentId(null);
              setModalOpen(true);
            }}
            className="pressable inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover"
          >
            <Plus className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
            Record metrics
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

      {/* Performance Overview KPIs */}
      <section aria-label="Performance overview">
        <ul className="grid grid-cols-2 gap-3 lg:grid-cols-6">
          {[
            { label: 'Total views', value: formatCompactNumber(summary.totalViews) },
            { label: 'Total engagement', value: formatCompactNumber(summary.totalEngagement) },
            { label: 'Avg views / post', value: formatCompactNumber(summary.avgViews) },
            { label: 'Avg engagement', value: formatCompactNumber(summary.avgEngagement) },
            {
              label: 'Follower growth',
              value: `${summary.followerGrowth > 0 ? '+' : ''}${formatCompactNumber(summary.followerGrowth)}`,
            },
            { label: 'Posts tracked', value: String(summary.count) },
          ].map((stat) => (
            <li key={stat.label} className="card-surface rounded-2xl p-4">
              <p className="text-xs font-medium text-text-secondary">{stat.label}</p>
              <p className="tabular-nums mt-1 text-xl font-semibold text-text-primary sm:text-2xl">
                {loading ? '—' : stat.value}
              </p>
            </li>
          ))}
        </ul>
      </section>

      {/* Comparisons */}
      {filteredRecords.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-3">
          {renderComparisonList('Best platforms', byPlatform)}
          {renderComparisonList('Best formats', byFormat)}
          {renderComparisonList('Best categories & topics', byCategory)}
        </div>
      ) : null}

      {/* Best Performing Highlight */}
      {bestContent.length > 0 ? (
        <section aria-labelledby="best-content-heading" className="card-surface flex flex-col gap-3 rounded-3xl p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4.5 w-4.5 text-accent-text" strokeWidth={1.75} aria-hidden="true" />
            <h2 id="best-content-heading" className="text-base font-semibold text-text-primary">
              Top-performing content
            </h2>
          </div>

          <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {bestContent.map((record, index) => {
              const item = itemById.get(record.contentItemId);
              const title = item?.title ?? 'Untitled content';
              const eng = calcEngagement(record);
              return (
                <li
                  key={record.id}
                  className="flex flex-col justify-between gap-2 rounded-2xl bg-subtle p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="tabular-nums rounded-lg bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent-text">
                      #{index + 1}
                    </span>
                    <span className="text-xs font-medium text-text-secondary">
                      {record.platform ?? item?.platform ?? '—'}
                    </span>
                  </div>
                  <p className="line-clamp-2 text-sm font-semibold text-text-primary">{title}</p>
                  <p className="tabular-nums text-xs text-text-secondary">
                    {formatCompactNumber(record.views ?? 0)} views · {formatCompactNumber(eng)} eng.
                  </p>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {/* Performance History */}
      <section aria-labelledby="perf-history-heading" className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:p-6">
        <h2 id="perf-history-heading" className="text-base font-semibold text-text-primary">
          Performance history
        </h2>

        {loading ? (
          <p className="text-sm text-text-secondary">Loading performance records…</p>
        ) : filteredRecords.length === 0 ? (
          <div className="flex flex-col items-start gap-2 rounded-2xl bg-subtle p-6">
            <p className="text-sm font-semibold text-text-primary">
              No performance records yet
            </p>
            <p className="max-w-[60ch] text-sm text-text-secondary">
              Once a post is published, enter its views, likes, comments, shares, saves, or reach
              here to track trends and identify what resonates.
            </p>
            <button
              type="button"
              onClick={() => {
                setEditingRecord(null);
                setPreselectedContentId(null);
                setModalOpen(true);
              }}
              className="pressable mt-1 inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover"
            >
              <Plus className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
              Record first post
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[44rem] border-collapse text-start text-sm">
              <thead>
                <tr className="border-b border-border-subtle text-xs font-semibold text-text-secondary">
                  <th className="py-2.5 pe-3 text-start">Content</th>
                  <th className="px-3 py-2.5 text-start">Platform</th>
                  <th className="px-3 py-2.5 text-start">Date</th>
                  <th className="px-3 py-2.5 text-end">Views</th>
                  <th className="px-3 py-2.5 text-end">Engagement</th>
                  <th className="px-3 py-2.5 text-end">Followers</th>
                  <th className="py-2.5 ps-3 text-end">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle/70">
                {filteredRecords.map((record) => {
                  const item = itemById.get(record.contentItemId);
                  const title = item?.title ?? 'Untitled content';
                  const platform = record.platform ?? item?.platform ?? null;
                  const eng = calcEngagement(record);

                  return (
                    <tr key={record.id} className="align-top">
                      <td className="py-3 pe-3">
                        <Link
                          to={`/content/production?item=${encodeURIComponent(record.contentItemId)}`}
                          className="font-semibold text-text-primary hover:text-accent-text hover:underline"
                        >
                          {title}
                        </Link>
                        {record.observations ? (
                          <p className="mt-0.5 max-w-[38ch] text-xs text-text-secondary">
                            {record.observations}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-3 py-3 text-xs text-text-secondary whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className={`h-2 w-2 rounded-full ${getPlatformDotClass(platform)}`}
                            aria-hidden="true"
                          />
                          {platform ?? '—'}
                        </span>
                      </td>
                      <td className="tabular-nums px-3 py-3 text-xs text-text-secondary whitespace-nowrap">
                        {record.publicationDate
                          ? formatShortDate(record.publicationDate)
                          : formatShortDate(record.recordedAt.slice(0, 10))}
                      </td>
                      <td className="tabular-nums px-3 py-3 text-end font-medium text-text-primary">
                        {record.views !== null ? formatCompactNumber(record.views) : '—'}
                      </td>
                      <td className="tabular-nums px-3 py-3 text-end font-medium text-text-primary">
                        {formatCompactNumber(eng)}
                      </td>
                      <td className="tabular-nums px-3 py-3 text-end text-text-secondary">
                        {record.followersGained !== null
                          ? `${record.followersGained > 0 ? '+' : ''}${formatCompactNumber(record.followersGained)}`
                          : '—'}
                      </td>
                      <td className="py-2.5 ps-3 text-end whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingRecord(record);
                              setPreselectedContentId(null);
                              setModalOpen(true);
                            }}
                            aria-label={`Edit metrics for ${title}`}
                            className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-subtle hover:text-text-primary"
                          >
                            <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingRecord(record)}
                            aria-label={`Delete metrics for ${title}`}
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
      </section>

      <PerformanceFormModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingRecord(null);
          setPreselectedContentId(null);
        }}
        existingRecord={editingRecord}
        preselectedContentId={preselectedContentId}
        contentItems={snapshot.items}
        customOptions={snapshot.customOptions}
        onSave={handleSave}
      />

      <ConfirmDialog
        open={Boolean(deletingRecord)}
        onClose={() => setDeletingRecord(null)}
        onConfirm={() => void handleConfirmDelete()}
        title="Delete performance record?"
        description="These recorded metrics will be removed. The linked content item will stay intact."
        confirmLabel="Delete record"
      />
    </div>
  );
}
