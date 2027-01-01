import { useCallback, useEffect, useMemo, useState } from 'react';
import { DEFAULT_GOAL_YEAR } from './constants';
import {
  computeAnnualGoalsDashboardMetrics,
  type AnnualGoalsDashboardMetrics,
} from './progress';
import { goalsRepository, type AnnualGoalsSnapshot } from './repository';
import { useSyncRefresh } from '@/sync/events';

const GOALS_SYNC_TABLES = [
  'goals',
  'goalCategories',
  'goalObjectives',
  'goalMilestones',
  'tasks',
  'goalReviews',
  'goalProgressHistory',
] as const;

const YEAR_STORAGE_KEY = 'lifeos-goals-selected-year';

const EMPTY_SNAPSHOT: AnnualGoalsSnapshot = {
  goals: [],
  categories: [],
  objectives: [],
  milestones: [],
  tasks: [],
  reviews: [],
  progressHistory: [],
};

function readInitialYear(): number {
  try {
    const raw = localStorage.getItem(YEAR_STORAGE_KEY);
    if (raw) {
      const parsed = Number(raw);
      if (Number.isInteger(parsed) && parsed >= 2000 && parsed <= 2100) {
        return parsed;
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return DEFAULT_GOAL_YEAR;
}

export function useAnnualGoals() {
  const [selectedYear, setSelectedYearState] = useState<number>(readInitialYear);
  const [snapshot, setSnapshot] = useState<AnnualGoalsSnapshot>(EMPTY_SNAPSHOT);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const setSelectedYear = useCallback((year: number) => {
    const clamped = Math.max(2000, Math.min(2100, Math.round(year)));
    setSelectedYearState(clamped);
    try {
      localStorage.setItem(YEAR_STORAGE_KEY, String(clamped));
    } catch {
      // Ignore storage write errors
    }
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const next = await goalsRepository.loadSnapshot();
      setSnapshot(next);
    } catch {
      setError('Unable to load annual goals data from local storage. Try reloading the page.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useSyncRefresh(GOALS_SYNC_TABLES, refresh);

  const availableYears = useMemo(() => {
    const set = new Set<number>([selectedYear, DEFAULT_GOAL_YEAR, DEFAULT_GOAL_YEAR + 1, DEFAULT_GOAL_YEAR + 2]);
    for (const goal of snapshot.goals) {
      set.add(goal.year);
    }
    for (const review of snapshot.reviews) {
      set.add(review.year);
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [selectedYear, snapshot.goals, snapshot.reviews]);

  const metrics: AnnualGoalsDashboardMetrics = useMemo(
    () =>
      computeAnnualGoalsDashboardMetrics(
        selectedYear,
        snapshot.goals,
        snapshot.categories,
        snapshot.objectives,
        snapshot.milestones,
        snapshot.tasks,
      ),
    [
      selectedYear,
      snapshot.goals,
      snapshot.categories,
      snapshot.objectives,
      snapshot.milestones,
      snapshot.tasks,
    ],
  );

  return {
    selectedYear,
    setSelectedYear,
    availableYears,
    snapshot,
    metrics,
    loading,
    error,
    refresh,
  };
}
