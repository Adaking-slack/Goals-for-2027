import { db } from '@/db/database';
import type { GoalPriority, TaskItem } from '@/modules/goals/types';
import { DEFAULT_HABIT_CATEGORIES } from './constants';
import { todayLocalIso } from './calculations';
import type {
  Habit,
  HabitCategory,
  HabitChallenge,
  HabitLog,
  HabitLogStatus,
  HabitReview,
  HabitRoutine,
  HabitScheduleRule,
  HabitTimeOfDay,
  HabitTrackingMethod,
} from './types';

let seedPromise: Promise<void> | null = null;

function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Seeds the 9 initial habit category labels once when empty.
 * Intentionally inserts zero fake habits, logs, routines, challenges, or reviews.
 */
export async function ensureHabitCategoriesSeeded(): Promise<void> {
  if (seedPromise) return seedPromise;

  seedPromise = (async () => {
    const count = await db.habitCategories.count();
    if (count > 0) return;

    const now = new Date().toISOString();
    const defaults: HabitCategory[] = DEFAULT_HABIT_CATEGORIES.map((name, index) => ({
      id: `hcat-default-${index + 1}`,
      name,
      sortOrder: index,
      createdAt: now,
    }));
    await db.habitCategories.bulkPut(defaults);
  })();

  return seedPromise;
}

export interface HabitSnapshot {
  habits: Habit[];
  categories: HabitCategory[];
  routines: HabitRoutine[];
  logs: HabitLog[];
  challenges: HabitChallenge[];
  reviews: HabitReview[];
}

export interface HabitCrossLinks {
  goals: Array<{ id: string; title: string; year: number }>;
  tasks: TaskItem[];
}

export interface CreateHabitInput {
  name: string;
  description: string;
  categoryId: string | null;
  routineId: string | null;
  reason: string;
  trackingMethod: HabitTrackingMethod;
  targetValue: number | null;
  targetUnit: string;
  preferredTime: HabitTimeOfDay;
  customTimeLabel: string;
  startDate: string;
  endDate: string | null;
  scheduleRule: Omit<HabitScheduleRule, 'effectiveFrom'>;
  reminder: { enabled: boolean; time: string; daysOfWeek: number[] };
  linkedGoalId: string | null;
  notes: string;
}

export interface UpdateHabitInput extends CreateHabitInput {
  /** Date from which a modified schedule rule takes effect (preserves prior history). */
  scheduleEffectiveFrom: string;
}

export const habitsRepository = {
  async loadSnapshot(): Promise<HabitSnapshot> {
    await ensureHabitCategoriesSeeded();

    const [habits, categories, routines, logs, challenges, reviews] = await Promise.all([
      db.habits.toArray(),
      db.habitCategories.orderBy('sortOrder').toArray(),
      db.habitRoutines.orderBy('sortOrder').toArray(),
      db.habitLogs.toArray(),
      db.habitChallenges.toArray(),
      db.habitReviews.toArray(),
    ]);

    return { habits, categories, routines, logs, challenges, reviews };
  },

  async loadCrossLinks(): Promise<HabitCrossLinks> {
    const [goalRows, taskRows] = await Promise.all([
      db.goals.toArray(),
      db.tasks.toArray(),
    ]);
    const goals = goalRows
      .filter((g) => !g.archivedAt)
      .sort((a, b) => b.year - a.year || a.title.localeCompare(b.title))
      .map((g) => ({ id: g.id, title: g.title, year: g.year }));
    const tasks = taskRows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return { goals, tasks };
  },

  // --- Categories ---
  async createCategory(name: string): Promise<HabitCategory> {
    const existing = await db.habitCategories.toArray();
    const maxSort = existing.reduce((max, c) => Math.max(max, c.sortOrder), -1);
    const category: HabitCategory = {
      id: makeId('hcat'),
      name: name.trim(),
      sortOrder: maxSort + 1,
      createdAt: new Date().toISOString(),
    };
    await db.habitCategories.put(category);
    return category;
  },

  async renameCategory(id: string, name: string): Promise<void> {
    await db.habitCategories.update(id, { name: name.trim() });
  },

  async deleteCategory(id: string): Promise<void> {
    await db.transaction('rw', [db.habitCategories, db.habits], async () => {
      await db.habitCategories.delete(id);
      await db.habits
        .where('categoryId')
        .equals(id)
        .modify({ categoryId: null, updatedAt: new Date().toISOString() });
    });
  },

  // --- Routines ---
  async createRoutine(input: {
    name: string;
    description: string;
    timeOfDay: HabitTimeOfDay;
  }): Promise<HabitRoutine> {
    const existing = await db.habitRoutines.toArray();
    const maxSort = existing.reduce((max, r) => Math.max(max, r.sortOrder), -1);
    const routine: HabitRoutine = {
      id: makeId('hrtn'),
      name: input.name.trim(),
      description: input.description.trim(),
      timeOfDay: input.timeOfDay,
      sortOrder: maxSort + 1,
      createdAt: new Date().toISOString(),
    };
    await db.habitRoutines.put(routine);
    return routine;
  },

  async updateRoutine(
    id: string,
    input: { name: string; description: string; timeOfDay: HabitTimeOfDay },
  ): Promise<void> {
    await db.habitRoutines.update(id, {
      name: input.name.trim(),
      description: input.description.trim(),
      timeOfDay: input.timeOfDay,
    });
  },

  async deleteRoutine(id: string): Promise<void> {
    await db.transaction('rw', [db.habitRoutines, db.habits], async () => {
      await db.habitRoutines.delete(id);
      await db.habits
        .where('routineId')
        .equals(id)
        .modify({ routineId: null, updatedAt: new Date().toISOString() });
    });
  },

  // --- Habits ---
  async createHabit(input: CreateHabitInput): Promise<Habit> {
    const now = new Date().toISOString();
    const habit: Habit = {
      id: makeId('hab'),
      name: input.name.trim(),
      description: input.description.trim(),
      categoryId: input.categoryId || null,
      routineId: input.routineId || null,
      reason: input.reason.trim(),
      status: 'active',
      trackingMethod: input.trackingMethod,
      targetValue: input.targetValue,
      targetUnit: input.targetUnit.trim(),
      preferredTime: input.preferredTime,
      customTimeLabel: input.customTimeLabel.trim(),
      startDate: input.startDate || todayLocalIso(),
      endDate: input.endDate || null,
      scheduleHistory: [
        {
          effectiveFrom: input.startDate || todayLocalIso(),
          ...input.scheduleRule,
        },
      ],
      reminder: input.reminder,
      linkedGoalId: input.linkedGoalId || null,
      linkedTaskIds: [],
      pausedRanges: [],
      notes: input.notes.trim(),
      createdAt: now,
      updatedAt: now,
      archivedAt: null,
    };
    await db.habits.put(habit);
    return habit;
  },

  async updateHabit(id: string, input: UpdateHabitInput): Promise<void> {
    const existing = await db.habits.get(id);
    if (!existing) return;

    const latestRule = [...existing.scheduleHistory].sort((a, b) =>
      a.effectiveFrom.localeCompare(b.effectiveFrom),
    )[existing.scheduleHistory.length - 1];

    const newRuleCore = input.scheduleRule;
    const scheduleChanged =
      !latestRule ||
      latestRule.frequency !== newRuleCore.frequency ||
      latestRule.timesPerPeriod !== newRuleCore.timesPerPeriod ||
      latestRule.dayOfMonth !== newRuleCore.dayOfMonth ||
      latestRule.intervalDays !== newRuleCore.intervalDays ||
      [...latestRule.daysOfWeek].sort().join(',') !==
        [...newRuleCore.daysOfWeek].sort().join(',');

    let nextScheduleHistory = [...existing.scheduleHistory];
    if (scheduleChanged) {
      const eff = input.scheduleEffectiveFrom || todayLocalIso();
      const filtered = nextScheduleHistory.filter((r) => r.effectiveFrom !== eff);
      filtered.push({ effectiveFrom: eff, ...newRuleCore });
      nextScheduleHistory = filtered.sort((a, b) =>
        a.effectiveFrom.localeCompare(b.effectiveFrom),
      );
    }

    await db.habits.update(id, {
      name: input.name.trim(),
      description: input.description.trim(),
      categoryId: input.categoryId || null,
      routineId: input.routineId || null,
      reason: input.reason.trim(),
      trackingMethod: input.trackingMethod,
      targetValue: input.targetValue,
      targetUnit: input.targetUnit.trim(),
      preferredTime: input.preferredTime,
      customTimeLabel: input.customTimeLabel.trim(),
      startDate: input.startDate,
      endDate: input.endDate || null,
      scheduleHistory: nextScheduleHistory,
      reminder: input.reminder,
      linkedGoalId: input.linkedGoalId || null,
      notes: input.notes.trim(),
      updatedAt: new Date().toISOString(),
    });
  },

  async updateHabitNotes(id: string, notes: string): Promise<void> {
    await db.habits.update(id, {
      notes,
      updatedAt: new Date().toISOString(),
    });
  },

  async duplicateHabit(id: string): Promise<Habit | null> {
    const existing = await db.habits.get(id);
    if (!existing) return null;
    const now = new Date().toISOString();
    const today = todayLocalIso();
    const latestRule = [...existing.scheduleHistory].sort((a, b) =>
      a.effectiveFrom.localeCompare(b.effectiveFrom),
    )[existing.scheduleHistory.length - 1];
    const copy: Habit = {
      ...existing,
      id: makeId('hab'),
      name: `${existing.name} (Copy)`,
      status: 'active',
      startDate: today,
      endDate: null,
      scheduleHistory: latestRule ? [{ ...latestRule, effectiveFrom: today }] : [],
      linkedTaskIds: [],
      pausedRanges: [],
      archivedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    await db.habits.put(copy);
    return copy;
  },

  async pauseHabit(id: string): Promise<void> {
    const existing = await db.habits.get(id);
    if (!existing || existing.status === 'paused') return;
    const today = todayLocalIso();
    await db.habits.update(id, {
      status: 'paused',
      pausedRanges: [...(existing.pausedRanges ?? []), { start: today, end: null }],
      updatedAt: new Date().toISOString(),
    });
  },

  async resumeHabit(id: string): Promise<void> {
    const existing = await db.habits.get(id);
    if (!existing) return;
    const today = todayLocalIso();
    const pausedRanges = (existing.pausedRanges ?? []).map((r) =>
      r.end === null ? { ...r, end: today >= r.start ? today : r.start } : r,
    );
    await db.habits.update(id, {
      status: 'active',
      pausedRanges,
      updatedAt: new Date().toISOString(),
    });
  },

  async archiveHabit(id: string): Promise<void> {
    const now = new Date().toISOString();
    await db.habits.update(id, {
      status: 'archived',
      archivedAt: now,
      updatedAt: now,
    });
  },

  async restoreHabit(id: string): Promise<void> {
    const existing = await db.habits.get(id);
    if (!existing) return;
    const now = new Date().toISOString();
    await db.habits.update(id, {
      status: 'active',
      archivedAt: null,
      updatedAt: now,
    });
  },

  async deleteHabit(id: string): Promise<void> {
    await db.transaction(
      'rw',
      [db.habits, db.habitLogs, db.habitChallenges],
      async () => {
        await db.habitLogs.where('habitId').equals(id).delete();
        await db.habitChallenges.where('habitId').equals(id).delete();
        await db.habits.delete(id);
      },
    );
  },

  // --- Logs ---
  async upsertLog(input: {
    habitId: string;
    date: string;
    status: HabitLogStatus;
    valueCompleted?: number | null;
    skipReason?: string;
    notes?: string;
  }): Promise<HabitLog> {
    const now = new Date().toISOString();
    const existing = await db.habitLogs
      .where('[habitId+date]')
      .equals([input.habitId, input.date])
      .first();

    const record: HabitLog = {
      id: existing?.id ?? makeId('hlog'),
      habitId: input.habitId,
      date: input.date,
      status: input.status,
      valueCompleted: input.valueCompleted !== undefined ? input.valueCompleted : existing?.valueCompleted ?? null,
      skipReason: input.skipReason !== undefined ? input.skipReason : existing?.skipReason ?? '',
      notes: input.notes !== undefined ? input.notes : existing?.notes ?? '',
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };

    await db.habitLogs.put(record);
    return record;
  },

  async removeLog(habitId: string, date: string): Promise<void> {
    await db.habitLogs.where('[habitId+date]').equals([habitId, date]).delete();
  },

  // --- Linked Tasks (reuses shared `tasks` table without duplicating) ---
  async createLinkedTask(input: {
    habitId: string;
    title: string;
    dueDate: string | null;
    priority: GoalPriority;
    goalId: string | null;
  }): Promise<TaskItem> {
    const now = new Date().toISOString();
    const task: TaskItem = {
      id: makeId('task'),
      title: input.title.trim(),
      description: '',
      goalId: input.goalId || null,
      objectiveId: null,
      dueDate: input.dueDate || null,
      priority: input.priority,
      weight: 1,
      completed: false,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    };

    await db.transaction('rw', [db.tasks, db.habits], async () => {
      await db.tasks.put(task);
      const habit = await db.habits.get(input.habitId);
      if (habit) {
        const nextIds = Array.from(new Set([...(habit.linkedTaskIds ?? []), task.id]));
        await db.habits.update(input.habitId, {
          linkedTaskIds: nextIds,
          updatedAt: now,
        });
      }
    });

    return task;
  },

  async linkExistingTask(habitId: string, taskId: string): Promise<void> {
    const habit = await db.habits.get(habitId);
    if (!habit) return;
    const nextIds = Array.from(new Set([...(habit.linkedTaskIds ?? []), taskId]));
    await db.habits.update(habitId, {
      linkedTaskIds: nextIds,
      updatedAt: new Date().toISOString(),
    });
  },

  async unlinkTask(habitId: string, taskId: string): Promise<void> {
    const habit = await db.habits.get(habitId);
    if (!habit) return;
    await db.habits.update(habitId, {
      linkedTaskIds: (habit.linkedTaskIds ?? []).filter((id) => id !== taskId),
      updatedAt: new Date().toISOString(),
    });
  },

  async toggleTaskCompleted(taskId: string, completed: boolean): Promise<void> {
    const now = new Date().toISOString();
    await db.tasks.update(taskId, {
      completed,
      completedAt: completed ? now : null,
      updatedAt: now,
    });
  },

  // --- Challenges ---
  async createChallenge(input: {
    title: string;
    habitId: string;
    startDate: string;
    endDate: string;
    targetOccurrences: number;
    notes: string;
  }): Promise<HabitChallenge> {
    const now = new Date().toISOString();
    const challenge: HabitChallenge = {
      id: makeId('hchg'),
      title: input.title.trim(),
      habitId: input.habitId,
      startDate: input.startDate,
      endDate: input.endDate,
      targetOccurrences: Math.max(1, input.targetOccurrences),
      status: 'active',
      notes: input.notes.trim(),
      createdAt: now,
      updatedAt: now,
    };
    await db.habitChallenges.put(challenge);
    return challenge;
  },

  async updateChallengeStatus(
    id: string,
    status: HabitChallenge['status'],
  ): Promise<void> {
    await db.habitChallenges.update(id, { status, updatedAt: new Date().toISOString() });
  },

  async deleteChallenge(id: string): Promise<void> {
    await db.habitChallenges.delete(id);
  },

  // --- Reviews ---
  async upsertReview(input: {
    periodType: 'weekly' | 'monthly';
    periodKey: string;
    maintainedWell: string;
    struggledWith: string;
    obstacles: string;
    gotEasier: string;
    scheduleAdjustments: string;
    nextFocus: string;
  }): Promise<HabitReview> {
    const now = new Date().toISOString();
    const existingList = await db.habitReviews
      .where('periodKey')
      .equals(input.periodKey)
      .toArray();
    const existing = existingList.find((r) => r.periodType === input.periodType);

    const review: HabitReview = {
      id: existing?.id ?? makeId('hrev'),
      periodType: input.periodType,
      periodKey: input.periodKey,
      maintainedWell: input.maintainedWell.trim(),
      struggledWith: input.struggledWith.trim(),
      obstacles: input.obstacles.trim(),
      gotEasier: input.gotEasier.trim(),
      scheduleAdjustments: input.scheduleAdjustments.trim(),
      nextFocus: input.nextFocus.trim(),
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    await db.habitReviews.put(review);
    return review;
  },

  async deleteReview(id: string): Promise<void> {
    await db.habitReviews.delete(id);
  },
};