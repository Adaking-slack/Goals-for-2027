import { useCallback, useEffect, useState } from 'react';
import { moodBoardRepository, type MoodBoardSnapshot } from './repository';
import { useSyncRefresh } from '@/sync/events';

const MOODBOARD_SYNC_TABLES = [
  'moodBoards',
  'moodBoardCategories',
  'moodBoardItems',
  'moodBoardCollections',
] as const;

const EMPTY_SNAPSHOT: MoodBoardSnapshot = {
  boards: [],
  categories: [],
  items: [],
  collections: [],
};

export function useMoodBoards() {
  const [snapshot, setSnapshot] = useState<MoodBoardSnapshot>(EMPTY_SNAPSHOT);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const next = await moodBoardRepository.loadSnapshot();
      setSnapshot(next);
    } catch {
      setError('Unable to load mood boards from local storage. Try reloading the page.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useSyncRefresh(MOODBOARD_SYNC_TABLES, refresh);

  return {
    snapshot,
    loading,
    error,
    refresh,
  };
}
