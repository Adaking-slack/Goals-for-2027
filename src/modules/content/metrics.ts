import { PRODUCTION_STAGES } from './constants';
import { addDaysIso, getWeekStartIso, toIsoDate } from './dates';
import type { ContentItem, PerformanceRecord, ProductionStage } from './types';

export interface ContentDashboardMetrics {
  overview: {
    totalIdeas: number;
    ideasInDevelopment: number;
    readyToPublish: number;
    upcomingScheduled: number;
    published: number;
    awaitingCompletion: number;
  };
  upcomingContent: ContentItem[];
  weekly: {
    weekStart: string;
    weekEnd: string;
    planned: number;
    completed: number;
    published: number;
    outstanding: number;
    carriedOver: number;
  };
  recentIdeas: ContentItem[];
  productionStages: Array<{
    stage: ProductionStage;
    label: string;
    shortLabel: string;
    count: number;
  }>;
  performance: {
    trackedCount: number;
    totalViews: number;
    totalEngagement: number;
    followerGrowth: number;
    bestPerforming: {
      contentItemId: string;
      title: string;
      platform: string | null;
      views: number;
      engagement: number;
    } | null;
  };
}

function getEngagement(record: PerformanceRecord): number {
  return (
    (record.likes ?? 0) +
    (record.comments ?? 0) +
    (record.shares ?? 0) +
    (record.saves ?? 0)
  );
}

/**
 * Pure selector computing all dashboard widgets straight from persisted records.
 * Returns honest zeroes and nulls when the workspace is empty.
 */
export function computeContentDashboardMetrics(
  items: ContentItem[],
  performanceRecords: PerformanceRecord[],
  referenceDate: Date = new Date(),
): ContentDashboardMetrics {
  const todayIso = toIsoDate(referenceDate);
  const weekStart = getWeekStartIso(referenceDate);
  const weekEnd = addDaysIso(weekStart, 6);

  const activeItems = items.filter((item) => !item.archivedAt);
  const itemById = new Map(items.map((item) => [item.id, item]));

  const ideas = activeItems.filter((item) => item.inIdeasBank);
  const ideasInDevelopment = ideas.filter((item) => item.ideaStatus === 'developing');
  const readyToPublish = activeItems.filter(
    (item) => item.productionStage === 'ready_to_publish',
  );
  const published = activeItems.filter(
    (item) => item.productionStage === 'published' || item.ideaStatus === 'published',
  );
  const upcomingScheduled = activeItems
    .filter(
      (item) =>
        item.publicationDate !== null &&
        item.publicationDate >= todayIso &&
        item.productionStage !== 'published',
    )
    .sort((a, b) => (a.publicationDate ?? '').localeCompare(b.publicationDate ?? ''));

  const awaitingCompletion = activeItems.filter(
    (item) =>
      item.productionStage !== 'published' &&
      (item.inCalendar ||
        item.plannedWeekStart !== null ||
        item.productionStage !== 'idea'),
  );

  // Weekly metrics
  const currentWeekItems = activeItems.filter(
    (item) =>
      item.plannedWeekStart === weekStart ||
      (item.publicationDate !== null &&
        item.publicationDate >= weekStart &&
        item.publicationDate <= weekEnd),
  );
  const weeklyCompleted = currentWeekItems.filter(
    (item) =>
      item.productionStage === 'ready_to_publish' ||
      item.productionStage === 'published',
  );
  const weeklyPublished = currentWeekItems.filter(
    (item) => item.productionStage === 'published',
  );
  const weeklyOutstanding = currentWeekItems.filter(
    (item) =>
      item.productionStage !== 'ready_to_publish' &&
      item.productionStage !== 'published',
  );
  const carriedOver = activeItems.filter(
    (item) =>
      item.plannedWeekStart !== null &&
      item.plannedWeekStart < weekStart &&
      item.productionStage !== 'published',
  );

  const recentIdeas = [...ideas]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 5);

  const stageCounts = new Map<ProductionStage, number>();
  for (const stage of PRODUCTION_STAGES) {
    stageCounts.set(stage.id, 0);
  }
  for (const item of activeItems) {
    stageCounts.set(item.productionStage, (stageCounts.get(item.productionStage) ?? 0) + 1);
  }

  // Performance snapshot
  let totalViews = 0;
  let totalEngagement = 0;
  let followerGrowth = 0;
  let bestRecord: PerformanceRecord | null = null;
  let bestScore = -1;

  for (const record of performanceRecords) {
    const views = record.views ?? 0;
    const engagement = getEngagement(record);
    totalViews += views;
    totalEngagement += engagement;
    followerGrowth += record.followersGained ?? 0;

    const score = views > 0 ? views : engagement;
    if (score > bestScore && score > 0) {
      bestScore = score;
      bestRecord = record;
    }
  }

  const bestItem = bestRecord ? itemById.get(bestRecord.contentItemId) : undefined;

  return {
    overview: {
      totalIdeas: ideas.length,
      ideasInDevelopment: ideasInDevelopment.length,
      readyToPublish: readyToPublish.length,
      upcomingScheduled: upcomingScheduled.length,
      published: published.length,
      awaitingCompletion: awaitingCompletion.length,
    },
    upcomingContent: upcomingScheduled.slice(0, 5),
    weekly: {
      weekStart,
      weekEnd,
      planned: currentWeekItems.length,
      completed: weeklyCompleted.length,
      published: weeklyPublished.length,
      outstanding: weeklyOutstanding.length,
      carriedOver: carriedOver.length,
    },
    recentIdeas,
    productionStages: PRODUCTION_STAGES.map((stage) => ({
      stage: stage.id,
      label: stage.label,
      shortLabel: stage.shortLabel,
      count: stageCounts.get(stage.id) ?? 0,
    })),
    performance: {
      trackedCount: performanceRecords.length,
      totalViews,
      totalEngagement,
      followerGrowth,
      bestPerforming: bestRecord
        ? {
            contentItemId: bestRecord.contentItemId,
            title: bestItem?.title ?? 'Untitled content',
            platform: bestRecord.platform ?? bestItem?.platform ?? null,
            views: bestRecord.views ?? 0,
            engagement: getEngagement(bestRecord),
          }
        : null,
    },
  };
}
