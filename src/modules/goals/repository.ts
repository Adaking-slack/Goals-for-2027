import { db } from '@/db/database';
import { DEFAULT_GOAL_CATEGORIES } from './constants';
import { toIsoDate } from './dates';
import { computeGoalProgress } from './progress';
import type {
  AnnualGoal,
  GoalCategory,
  GoalMilestone,
  GoalObjective,
  GoalProgressSnapshot,
  GoalReview,
  ObjectiveLevel,
  TaskItem,
} from './types';

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

let seedPromise: Promise<void> | null = null;

/**
 * Seeds the 10 initial goal categories once when empty.
 * Intentionally inserts zero fake goals, objectives, milestones, tasks, or progress percentages.
 */
export async function ensureGoalCategoriesSeeded(): Promise<void> {
  if (seedPromise) return seedPromise;

  seedPromise = (async () => {
    const count = await db.goalCategories.count();
    if (count > 0) return;

    const now = new Date().toISOString();
    const defaults: GoalCategory[] = DEFAULT_GOAL_CATEGORIES.map((name, index) => ({
      id: `gcat-default-${index + 1}`,
      name,
      sortOrder: index,
      createdAt: now,
    }));
    await db.goalCategories.bulkPut(defaults);
  })();

  return seedPromise;
}

export interface AnnualGoalsSnapshot {
  goals: AnnualGoal[];
  categories: GoalCategory[];
  objectives: GoalObjective[];
  milestones: GoalMilestone[];
  tasks: TaskItem[];
  reviews: GoalReview[];
  progressHistory: GoalProgressSnapshot[];
}

async function recordProgressSnapshotInternal(goalId: string): Promise<void> {
  const goal = await db.goals.get(goalId);
  if (!goal) return;

  const [objectives, milestones, tasks] = await Promise.all([
    db.goalObjectives.where('goalId').equals(goalId).toArray(),
    db.goalMilestones.where('goalId').equals(goalId).toArray(),
    db.tasks.toArray(),
  ]);

  const computed = computeGoalProgress(goal, objectives, milestones, tasks);
  const today = toIsoDate(new Date());
  const now = new Date().toISOString();

  // Upsert one snapshot per goal per calendar day so history stays tidy and informative.
  const existing = await db.goalProgressHistory
    .where('goalId')
    .equals(goalId)
    .filter((snap) => snap.date === today)
    .first();

  await db.goalProgressHistory.put({
    id: existing?.id ?? createId('gph'),
    goalId,
    year: goal.year,
    date: today,
    progress: computed.percentage,
    recordedAt: now,
  });
}

function getNextQuarterTarget(year: number, quarter: number | null): { year: number; quarter: number } {
  const q = quarter ?? 1;
  if (q < 4) return { year, quarter: q + 1 };
  return { year: year + 1, quarter: 1 };
}

function getNextMonthTarget(year: number, month: number | null): { year: number; month: number; quarter: number } {
  const m = month ?? 1;
  if (m < 12) {
    const nextMonth = m + 1;
    return { year, month: nextMonth, quarter: Math.floor((nextMonth - 1) / 3) + 1 };
  }
  return { year: year + 1, month: 1, quarter: 1 };
}

export const goalsRepository = {
  async loadSnapshot(): Promise<AnnualGoalsSnapshot> {
    await ensureGoalCategoriesSeeded();

    const [goals, categories, objectives, milestones, tasks, reviews, progressHistory] =
      await Promise.all([
        db.goals.toArray(),
        db.goalCategories.orderBy('sortOrder').toArray(),
        db.goalObjectives.toArray(),
        db.goalMilestones.toArray(),
        db.tasks.toArray(),
        db.goalReviews.toArray(),
        db.goalProgressHistory.toArray(),
      ]);

    return {
      goals,
      categories,
      objectives,
      milestones,
      tasks,
      reviews,
      progressHistory,
    };
  },

  // ── Annual Goals ──────────────────────────────────────────────────────────

  async createGoal(
    input: Pick<AnnualGoal, 'title' | 'year'> &
      Partial<Omit<AnnualGoal, 'id' | 'createdAt' | 'updatedAt'>>,
  ): Promise<AnnualGoal> {
    const now = new Date().toISOString();
    const status = input.status ?? 'not_started';
    const record: AnnualGoal = {
      id: createId('goal'),
      year: input.year,
      title: input.title.trim(),
      description: input.description ?? '',
      categoryId: input.categoryId ?? null,
      why: input.why ?? '',
      successCriteria: input.successCriteria ?? '',
      expectedOutcome: input.expectedOutcome ?? '',
      targetDate: input.targetDate ?? null,
      priority: input.priority ?? 'medium',
      status,
      healthOverride: input.healthOverride ?? null,
      progressMode: input.progressMode ?? 'combined',
      manualProgress: input.manualProgress ?? 0,
      notes: input.notes ?? '',
      referenceLinks: input.referenceLinks ?? [],
      attachments: input.attachments ?? [],
      createdAt: now,
      updatedAt: now,
      completedAt: status === 'completed' ? now : null,
      archivedAt: status === 'archived' ? now : null,
    };

    await db.goals.put(record);
    await recordProgressSnapshotInternal(record.id);
    return record;
  },

  async updateGoal(
    id: string,
    patch: Partial<Omit<AnnualGoal, 'id' | 'createdAt'>>,
  ): Promise<void> {
    const existing = await db.goals.get(id);
    if (!existing) return;

    const now = new Date().toISOString();
    const nextStatus = patch.status ?? existing.status;

    await db.goals.update(id, {
      ...patch,
      updatedAt: now,
      completedAt:
        nextStatus === 'completed'
          ? existing.completedAt ?? now
          : patch.status !== undefined
            ? null
            : existing.completedAt,
      archivedAt:
        nextStatus === 'archived'
          ? existing.archivedAt ?? now
          : patch.status !== undefined
            ? null
            : existing.archivedAt,
    });

    await recordProgressSnapshotInternal(id);
  },

  async duplicateGoal(id: string): Promise<AnnualGoal | null> {
    const existing = await db.goals.get(id);
    if (!existing) return null;

    return goalsRepository.createGoal({
      year: existing.year,
      title: `${existing.title} (Copy)`,
      description: existing.description,
      categoryId: existing.categoryId,
      why: existing.why,
      successCriteria: existing.successCriteria,
      expectedOutcome: existing.expectedOutcome,
      targetDate: existing.targetDate,
      priority: existing.priority,
      status: 'not_started',
      healthOverride: null,
      progressMode: existing.progressMode,
      manualProgress: 0,
      notes: existing.notes,
      referenceLinks: [...existing.referenceLinks],
      attachments: existing.attachments.map((a) => ({ ...a, id: createId('gatt') })),
    });
  },

  async archiveGoal(id: string): Promise<void> {
    await goalsRepository.updateGoal(id, { status: 'archived' });
  },

  async restoreGoal(id: string): Promise<void> {
    const existing = await db.goals.get(id);
    if (!existing) return;
    await goalsRepository.updateGoal(id, {
      status: existing.completedAt ? 'completed' : 'in_progress',
    });
  },

  /**
   * Deletes a goal along with its objectives, milestones, and progress history.
   * Linked tasks are safely unlinked (kept intact as ordinary tasks so no user work is lost).
   */
  async deleteGoal(id: string): Promise<void> {
    await db.transaction(
      'rw',
      [db.goals, db.goalObjectives, db.goalMilestones, db.goalProgressHistory, db.tasks],
      async () => {
        const objectives = await db.goalObjectives.where('goalId').equals(id).toArray();
        const objIds = new Set(objectives.map((o) => o.id));

        await db.goals.delete(id);
        await db.goalObjectives.where('goalId').equals(id).delete();
        await db.goalMilestones.where('goalId').equals(id).delete();
        await db.goalProgressHistory.where('goalId').equals(id).delete();

        const now = new Date().toISOString();
        const allTasks = await db.tasks.toArray();
        for (const task of allTasks) {
          if (task.goalId === id || (task.objectiveId && objIds.has(task.objectiveId))) {
            await db.tasks.update(task.id, {
              goalId: null,
              objectiveId: null,
              updatedAt: now,
            });
          }
        }
      },
    );
  },

  // ── Goal Categories (Customizable) ────────────────────────────────────────

  async createCategory(name: string): Promise<GoalCategory> {
    const count = await db.goalCategories.count();
    const record: GoalCategory = {
      id: createId('gcat'),
      name: name.trim(),
      sortOrder: count,
      createdAt: new Date().toISOString(),
    };
    await db.goalCategories.put(record);
    return record;
  },

  async updateCategory(id: string, name: string): Promise<void> {
    await db.goalCategories.update(id, { name: name.trim() });
  },

  async deleteCategory(id: string): Promise<void> {
    await db.transaction('rw', [db.goalCategories, db.goals], async () => {
      await db.goalCategories.delete(id);
      const matching = await db.goals.where('categoryId').equals(id).toArray();
      const now = new Date().toISOString();
      for (const goal of matching) {
        await db.goals.update(goal.id, { categoryId: null, updatedAt: now });
      }
    });
  },

  // ── Objectives (Flexible Q / M / W Hierarchy) ─────────────────────────────

  async createObjective(
    input: Pick<GoalObjective, 'goalId' | 'year' | 'level' | 'title'> &
      Partial<Omit<GoalObjective, 'id' | 'createdAt' | 'updatedAt'>>,
  ): Promise<GoalObjective> {
    const now = new Date().toISOString();
    const status = input.status ?? 'not_started';
    const record: GoalObjective = {
      id: createId('obj'),
      goalId: input.goalId,
      year: input.year,
      level: input.level,
      parentObjectiveId: input.parentObjectiveId ?? null,
      title: input.title.trim(),
      description: input.description ?? '',
      quarter: input.quarter ?? null,
      month: input.month ?? null,
      weekStart: input.weekStart ?? null,
      targetDate: input.targetDate ?? null,
      weight: Math.max(0.1, input.weight ?? 1),
      status,
      manualProgress: input.manualProgress ?? null,
      dependsOnObjectiveIds: input.dependsOnObjectiveIds ?? [],
      carriedOverFrom: input.carriedOverFrom ?? null,
      notes: input.notes ?? '',
      createdAt: now,
      updatedAt: now,
      completedAt: status === 'completed' ? now : null,
    };

    await db.goalObjectives.put(record);
    await recordProgressSnapshotInternal(record.goalId);
    return record;
  },

  async updateObjective(
    id: string,
    patch: Partial<Omit<GoalObjective, 'id' | 'createdAt'>>,
  ): Promise<void> {
    const existing = await db.goalObjectives.get(id);
    if (!existing) return;

    const now = new Date().toISOString();
    const nextStatus = patch.status ?? existing.status;

    await db.goalObjectives.update(id, {
      ...patch,
      updatedAt: now,
      completedAt:
        nextStatus === 'completed'
          ? existing.completedAt ?? now
          : patch.status !== undefined
            ? null
            : existing.completedAt,
    });

    await recordProgressSnapshotInternal(existing.goalId);
  },

  async carryOverObjective(id: string): Promise<GoalObjective | null> {
    const existing = await db.goalObjectives.get(id);
    if (!existing) return null;

    let nextYear = existing.year;
    let nextQuarter = existing.quarter;
    let nextMonth = existing.month;
    let nextWeekStart = existing.weekStart;
    let periodLabel = `${existing.year}`;

    if (existing.level === 'quarterly') {
      periodLabel = `${existing.year} Q${existing.quarter ?? 1}`;
      const target = getNextQuarterTarget(existing.year, existing.quarter);
      nextYear = target.year;
      nextQuarter = target.quarter;
    } else if (existing.level === 'monthly') {
      periodLabel = `${existing.year}-${String(existing.month ?? 1).padStart(2, '0')}`;
      const target = getNextMonthTarget(existing.year, existing.month);
      nextYear = target.year;
      nextMonth = target.month;
      nextQuarter = target.quarter;
    } else if (existing.level === 'weekly') {
      periodLabel = existing.weekStart ? `Week of ${existing.weekStart}` : `${existing.year}`;
      if (existing.weekStart) {
        const [y, m, d] = existing.weekStart.split('-').map(Number);
        const dt = new Date(y, (m || 1) - 1, (d || 1) + 7);
        nextWeekStart = toIsoDate(dt);
        nextYear = dt.getFullYear();
        nextMonth = dt.getMonth() + 1;
        nextQuarter = Math.floor(dt.getMonth() / 3) + 1;
      }
    }

    await goalsRepository.updateObjective(existing.id, { status: 'carried_over' });

    const level: ObjectiveLevel = existing.level;
    return goalsRepository.createObjective({
      goalId: existing.goalId,
      year: nextYear,
      level,
      parentObjectiveId: existing.parentObjectiveId,
      title: existing.title,
      description: existing.description,
      quarter: nextQuarter,
      month: nextMonth,
      weekStart: nextWeekStart,
      targetDate: null,
      weight: existing.weight,
      status: 'not_started',
      dependsOnObjectiveIds: existing.dependsOnObjectiveIds,
      carriedOverFrom: periodLabel,
      notes: existing.notes,
    });
  },

  async deleteObjective(id: string): Promise<void> {
    const existing = await db.goalObjectives.get(id);
    if (!existing) return;

    await db.transaction(
      'rw',
      [db.goalObjectives, db.goalMilestones, db.tasks],
      async () => {
        await db.goalObjectives.delete(id);

        // Detach child objectives safely so they stay visible at their level.
        const children = await db.goalObjectives.where('parentObjectiveId').equals(id).toArray();
        const now = new Date().toISOString();
        for (const child of children) {
          await db.goalObjectives.update(child.id, { parentObjectiveId: null, updatedAt: now });
        }

        // Clean dependencies referencing this objective.
        const allGoalObjs = await db.goalObjectives.where('goalId').equals(existing.goalId).toArray();
        for (const obj of allGoalObjs) {
          if (obj.dependsOnObjectiveIds.includes(id)) {
            await db.goalObjectives.update(obj.id, {
              dependsOnObjectiveIds: obj.dependsOnObjectiveIds.filter((dep) => dep !== id),
              updatedAt: now,
            });
          }
        }

        // Unlink milestones and tasks from this objective while keeping them linked to the parent goal.
        const linkedMilestones = await db.goalMilestones.where('objectiveId').equals(id).toArray();
        for (const ms of linkedMilestones) {
          await db.goalMilestones.update(ms.id, { objectiveId: null, updatedAt: now });
        }

        const linkedTasks = await db.tasks.where('objectiveId').equals(id).toArray();
        for (const task of linkedTasks) {
          await db.tasks.update(task.id, { objectiveId: null, updatedAt: now });
        }
      },
    );

    await recordProgressSnapshotInternal(existing.goalId);
  },

  // ── Milestones ────────────────────────────────────────────────────────────

  async createMilestone(
    input: Pick<GoalMilestone, 'goalId' | 'year' | 'title'> &
      Partial<Omit<GoalMilestone, 'id' | 'createdAt' | 'updatedAt'>>,
  ): Promise<GoalMilestone> {
    const now = new Date().toISOString();
    const status = input.status ?? 'not_started';
    const record: GoalMilestone = {
      id: createId('ms'),
      goalId: input.goalId,
      year: input.year,
      objectiveId: input.objectiveId ?? null,
      title: input.title.trim(),
      description: input.description ?? '',
      targetDate: input.targetDate ?? null,
      status,
      weight: Math.max(0.1, input.weight ?? 1),
      notes: input.notes ?? '',
      completedAt: status === 'completed' ? input.completedAt ?? now : null,
      createdAt: now,
      updatedAt: now,
    };

    await db.goalMilestones.put(record);
    await recordProgressSnapshotInternal(record.goalId);
    return record;
  },

  async updateMilestone(
    id: string,
    patch: Partial<Omit<GoalMilestone, 'id' | 'createdAt'>>,
  ): Promise<void> {
    const existing = await db.goalMilestones.get(id);
    if (!existing) return;

    const now = new Date().toISOString();
    const nextStatus = patch.status ?? existing.status;

    await db.goalMilestones.update(id, {
      ...patch,
      updatedAt: now,
      completedAt:
        nextStatus === 'completed'
          ? patch.completedAt ?? existing.completedAt ?? now
          : patch.status !== undefined
            ? null
            : existing.completedAt,
    });

    await recordProgressSnapshotInternal(existing.goalId);
  },

  async deleteMilestone(id: string): Promise<void> {
    const existing = await db.goalMilestones.get(id);
    if (!existing) return;
    await db.goalMilestones.delete(id);
    await recordProgressSnapshotInternal(existing.goalId);
  },

  // ── Shared Tasks (linked or ordinary) ─────────────────────────────────────

  async createTask(
    input: Pick<TaskItem, 'title'> & Partial<Omit<TaskItem, 'id' | 'createdAt' | 'updatedAt'>>,
  ): Promise<TaskItem> {
    const now = new Date().toISOString();
    const completed = input.completed ?? false;
    const record: TaskItem = {
      id: createId('tsk'),
      title: input.title.trim(),
      description: input.description ?? '',
      goalId: input.goalId ?? null,
      objectiveId: input.objectiveId ?? null,
      dueDate: input.dueDate ?? null,
      priority: input.priority ?? 'medium',
      weight: Math.max(0.1, input.weight ?? 1),
      completed,
      completedAt: completed ? now : null,
      createdAt: now,
      updatedAt: now,
    };

    await db.tasks.put(record);
    if (record.goalId) {
      await recordProgressSnapshotInternal(record.goalId);
    }
    return record;
  },

  async updateTask(
    id: string,
    patch: Partial<Omit<TaskItem, 'id' | 'createdAt'>>,
  ): Promise<void> {
    const existing = await db.tasks.get(id);
    if (!existing) return;

    const now = new Date().toISOString();
    const nextCompleted = patch.completed ?? existing.completed;

    await db.tasks.update(id, {
      ...patch,
      updatedAt: now,
      completedAt: nextCompleted
        ? existing.completedAt ?? now
        : patch.completed !== undefined
          ? null
          : existing.completedAt,
    });

    const affectedGoalIds = new Set<string>();
    if (existing.goalId) affectedGoalIds.add(existing.goalId);
    if (patch.goalId) affectedGoalIds.add(patch.goalId);
    for (const gid of affectedGoalIds) {
      await recordProgressSnapshotInternal(gid);
    }
  },

  async toggleTaskCompletion(id: string): Promise<void> {
    const existing = await db.tasks.get(id);
    if (!existing) return;
    await goalsRepository.updateTask(id, { completed: !existing.completed });
  },

  async deleteTask(id: string): Promise<void> {
    const existing = await db.tasks.get(id);
    if (!existing) return;
    await db.tasks.delete(id);
    if (existing.goalId) {
      await recordProgressSnapshotInternal(existing.goalId);
    }
  },

  // ── Reviews & Reflections ─────────────────────────────────────────────────

  async saveReview(
    input: Omit<GoalReview, 'id' | 'createdAt' | 'updatedAt'> & { id?: string },
  ): Promise<GoalReview> {
    const now = new Date().toISOString();
    const existing = input.id
      ? await db.goalReviews.get(input.id)
      : await db.goalReviews
          .where('periodKey')
          .equals(input.periodKey)
          .filter((r) => r.periodType === input.periodType)
          .first();

    const record: GoalReview = {
      id: existing?.id ?? createId('rev'),
      year: input.year,
      periodType: input.periodType,
      periodKey: input.periodKey,
      accomplished: input.accomplished.trim(),
      incomplete: input.incomplete.trim(),
      progressedGoals: input.progressedGoals.trim(),
      behindGoals: input.behindGoals.trim(),
      challenges: input.challenges.trim(),
      lessonsLearned: input.lessonsLearned.trim(),
      nextFocus: input.nextFocus.trim(),
      reflection: input.reflection.trim(),
      completionSnapshot: input.completionSnapshot,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };

    await db.goalReviews.put(record);
    return record;
  },

  async deleteReview(id: string): Promise<void> {
    await db.goalReviews.delete(id);
  },
};
