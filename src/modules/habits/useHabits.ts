import { useCallback, useEffect, useState } from 'react';
import { habitsRepository, type HabitSnapshot } from './repository';
import { useSyncRefresh } from '@/sync/events';

const HABITS_SYNC_TABLES = [
  'habits',
  'habitCategories',
  'habitRoutines',
  'habitLogs',
  'habitChallenges',
  'habitReviews',
] as const;

const EMPTY_SNAPSHOT: HabitSnapshot = {
  habits: [],
  categories: [],
  routines: [],
  logs: [],
  challenges: [],
  reviews: [],
};

export function useHabits() {
  const [snapshot, setSnapshot] = useState<HabitSnapshot>(EMPTY_SNAPSHOT);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const next = await habitsRepository.loadSnapshot();
      setSnapshot(next);
    } catch {
      setError('Unable to load habit data from local storage. Try reloading the page.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useSyncRefresh(HABITS_SYNC_TABLES, refresh);

  return { snapshot, loading, error, refresh };
}