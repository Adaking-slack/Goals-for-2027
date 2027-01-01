import { useCallback, useEffect, useState } from 'react';
import { settingsRepository } from '@/db/database';
import { careerRepository, type CareerSnapshot } from '@/modules/career/repository';
import { contentRepository, type ContentWorkspaceSnapshot } from '@/modules/content/repository';
import { goalsRepository, type AnnualGoalsSnapshot } from '@/modules/goals/repository';
import { habitsRepository, type HabitSnapshot } from '@/modules/habits/repository';
import { incomeRepository, type IncomeSnapshot } from '@/modules/income/repository';
import { todayLocalIso } from '@/modules/habits/calculations';
import { useSyncRefresh } from '@/sync/events';

const HOME_SYNC_TABLES = ['*'] as const;

export interface DailyPriorityItem {
  id: string;
  taskId: string | null;
  title: string;
  completed: boolean;
}

export type HomeWidgetId = 'priorities' | 'income' | 'content' | 'goals' | 'upcoming' | 'shortcuts';

export interface HomeWidgetPref {
  id: HomeWidgetId;
  label: string;
  visible: boolean;
}

export const DEFAULT_HOME_WIDGETS: HomeWidgetPref[] = [
  { id: 'priorities', label: 'Daily Focus (Top 3)', visible: true },
  { id: 'income', label: 'Income Overview', visible: true },
  { id: 'content', label: 'Upcoming Content', visible: true },
  { id: 'goals', label: '2027 Goals Overview', visible: true },
  { id: 'upcoming', label: 'Upcoming Deadlines', visible: true },
  { id: 'shortcuts', label: 'Workspace Shortcuts', visible: true },
];

const WIDGET_PREFS_KEY = 'home-widget-prefs';

export interface HomeDataBundle {
  goals: AnnualGoalsSnapshot;
  content: ContentWorkspaceSnapshot;
  income: IncomeSnapshot;
  habits: HabitSnapshot;
  career: CareerSnapshot;
}

export function useHomeData() {
  const [todayIso, setTodayIso] = useState(todayLocalIso);
  const [data, setData] = useState<HomeDataBundle | null>(null);
  const [priorities, setPriorities] = useState<DailyPriorityItem[]>([]);
  const [widgets, setWidgets] = useState<HomeWidgetPref[]>(DEFAULT_HOME_WIDGETS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const priorityKey = `home-daily-priorities-${todayIso}`;

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [goals, content, income, habits, career, savedPriorities, savedWidgets] =
        await Promise.all([
          goalsRepository.loadSnapshot(),
          contentRepository.loadWorkspaceSnapshot(),
          incomeRepository.loadSnapshot(),
          habitsRepository.loadSnapshot(),
          careerRepository.loadSnapshot(),
          settingsRepository.get<DailyPriorityItem[]>(priorityKey),
          settingsRepository.get<HomeWidgetPref[]>(WIDGET_PREFS_KEY),
        ]);

      setData({ goals, content, income, habits, career });
      setPriorities(Array.isArray(savedPriorities) ? savedPriorities : []);

      if (Array.isArray(savedWidgets) && savedWidgets.length > 0) {
        const knownIds = new Set(DEFAULT_HOME_WIDGETS.map((w) => w.id));
        const valid = savedWidgets.filter((w) => knownIds.has(w.id));
        for (const def of DEFAULT_HOME_WIDGETS) {
          if (!valid.some((w) => w.id === def.id)) valid.push(def);
        }
        setWidgets(valid);
      }
    } catch {
      setError('Unable to load dashboard data from local storage.');
    } finally {
      setLoading(false);
    }
  }, [priorityKey]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useSyncRefresh(HOME_SYNC_TABLES, refresh);

  // Detect local midnight date rollover
  useEffect(() => {
    const id = window.setInterval(() => {
      const current = todayLocalIso();
      if (current !== todayIso) {
        setTodayIso(current);
      }
    }, 30_000);
    return () => window.clearInterval(id);
  }, [todayIso]);

  const savePriorities = useCallback(
    async (next: DailyPriorityItem[]) => {
      const trimmed = next.slice(0, 3);
      setPriorities(trimmed);
      await settingsRepository.set(priorityKey, trimmed);
    },
    [priorityKey],
  );

  const saveWidgets = useCallback(async (next: HomeWidgetPref[]) => {
    setWidgets(next);
    await settingsRepository.set(WIDGET_PREFS_KEY, next);
  }, []);

  const toggleTaskCompleted = useCallback(
    async (taskId: string, nextCompleted: boolean) => {
      await goalsRepository.updateTask(taskId, { completed: nextCompleted });
      await refresh();
    },
    [refresh],
  );

  const toggleHabitToday = useCallback(
    async (habitId: string, isCurrentlyDone: boolean, targetValue: number | null) => {
      if (isCurrentlyDone) {
        await habitsRepository.removeLog(habitId, todayIso);
      } else {
        await habitsRepository.upsertLog({
          habitId,
          date: todayIso,
          status: 'completed',
          valueCompleted: targetValue ?? 1,
        });
      }
      await refresh();
    },
    [refresh, todayIso],
  );

  return {
    todayIso,
    data,
    priorities,
    widgets,
    loading,
    error,
    refresh,
    savePriorities,
    saveWidgets,
    toggleTaskCompleted,
    toggleHabitToday,
  };
}