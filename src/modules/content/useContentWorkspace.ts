import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  computeContentDashboardMetrics,
  type ContentDashboardMetrics,
} from './metrics';
import {
  contentRepository,
  type ContentWorkspaceSnapshot,
} from './repository';
import { useSyncRefresh } from '@/sync/events';

const CONTENT_SYNC_TABLES = [
  'contentItems',
  'contentCategories',
  'contentCustomOptions',
  'weeklyPlans',
  'performanceRecords',
  'contentReferences',
  'referenceCollections',
] as const;

const EMPTY_SNAPSHOT: ContentWorkspaceSnapshot = {
  items: [],
  categories: [],
  customOptions: [],
  weeklyPlans: [],
  performanceRecords: [],
  references: [],
  collections: [],
};

export function useContentWorkspace() {
  const [snapshot, setSnapshot] = useState<ContentWorkspaceSnapshot>(EMPTY_SNAPSHOT);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const next = await contentRepository.loadWorkspaceSnapshot();
      setSnapshot(next);
    } catch {
      setError('Unable to load content workspace data from local storage. Try reloading the page.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useSyncRefresh(CONTENT_SYNC_TABLES, refresh);

  const metrics: ContentDashboardMetrics = useMemo(
    () => computeContentDashboardMetrics(snapshot.items, snapshot.performanceRecords),
    [snapshot.items, snapshot.performanceRecords],
  );

  return {
    snapshot,
    metrics,
    loading,
    error,
    refresh,
  };
}
