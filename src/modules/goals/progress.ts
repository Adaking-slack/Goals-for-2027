import { getCurrentQuarter, getWeekStartIso, toIsoDate } from './dates';
import type {
  AnnualGoal,
  GoalCategory,
  GoalHealth,
  GoalMilestone,
  GoalObjective,
  GoalStatus,
  TaskItem,
} from './types';

export interface ComputedGoalProgress {
  goalId: string;
  percentage: number;
  source: AnnualGoal['progressMode'];
  completedTasks: number;
  totalTasks: number;
  completedMilestones: number;
  totalMilestones: number;
  completedObjectives: number;
  totalObjectives: number;
  remainingWorkCount: number;
  health: GoalHealth;
  suggestedStatus: GoalStatus | null;
}

function clampPct(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function weightedPercentage(
  entries: Array<{ done: number; weight: number }>,
): number {
  const totalWeight = entries.reduce((sum, entry) => sum + Math.max(0.1, entry.weight), 0);
  if (totalWeight <= 0) return 0;
  const weightedDone = entries.reduce(
    (sum, entry) => sum + entry.done * Math.max(0.1, entry.weight),
    0,
  );
  return clampPct((weightedDone / totalWeight) * 100);
}

/**
 * Computes progress for an individual objective from its child objectives and/or directly linked tasks,
 * ensuring no task is double-counted across levels.
 */
export function computeObjectiveProgress(
  objective: GoalObjective,
  allObjectives: GoalObjective[],
  allTasks: TaskItem[],
): number {
  if (objective.status === 'completed') return 100;
  if (objective.status === 'cancelled') return 0;
  if (typeof objective.manualProgress === 'number') return clampPct(objective.manualProgress);

  const directChildren = allObjectives.filter(
    (obj) => obj.parentObjectiveId === objective.id && obj.status !== 'cancelled',
  );
  const directTasks = allTasks.filter((task) => task.objectiveId === objective.id);

  if (directChildren.length > 0) {
    const childEntries = directChildren.map((child) => ({
      done: computeObjectiveProgress(child, allObjectives, allTasks) / 100,
      weight: child.weight || 1,
    }));
    // Include tasks directly attached to this objective alongside child rollups without duplicating child tasks.
    const taskEntries = directTasks.map((task) => ({
      done: task.completed ? 1 : 0,
      weight: task.weight || 1,
    }));
    return weightedPercentage([...childEntries, ...taskEntries]);
  }

  if (directTasks.length > 0) {
    return weightedPercentage(
      directTasks.map((task) => ({ done: task.completed ? 1 : 0, weight: task.weight || 1 })),
    );
  }

  return objective.status === 'in_progress' ? 25 : 0;
}

/**
 * Computes time-aware Goal Health using target date, year elapsed fraction, and current completion.
 * Does not mark low percentages "At Risk" when plenty of time remains in the year/schedule.
 */
export function computeGoalHealth(
  goal: AnnualGoal,
  percentage: number,
  referenceDate: Date = new Date(),
): GoalHealth {
  if (goal.healthOverride) return goal.healthOverride;
  if (goal.status === 'completed' || percentage >= 100) return 'completed';
  if (goal.status === 'at_risk') return 'at_risk';

  const startOfYear = new Date(goal.year, 0, 1).getTime();
  const targetMs = goal.targetDate
    ? new Date(`${goal.targetDate}T23:59:59`).getTime()
    : new Date(goal.year, 11, 31, 23, 59, 59).getTime();
  const nowMs = referenceDate.getTime();

  // If the target year hasn't started yet, goals are cleanly on track.
  if (nowMs < startOfYear) return 'on_track';

  const totalSpan = Math.max(1, targetMs - startOfYear);
  const expectedPct = Math.min(100, Math.max(0, ((nowMs - startOfYear) / totalSpan) * 100));

  if (nowMs > targetMs && percentage < 100) return 'at_risk';
  const lag = expectedPct - percentage;
  if (lag >= 30) return 'at_risk';
  if (lag >= 15) return 'needs_attention';
  return 'on_track';
}

export function computeGoalProgress(
  goal: AnnualGoal,
  objectives: GoalObjective[],
  milestones: GoalMilestone[],
  tasks: TaskItem[],
  referenceDate: Date = new Date(),
): ComputedGoalProgress {
  const goalObjectives = objectives.filter(
    (obj) => obj.goalId === goal.id && obj.status !== 'cancelled',
  );
  const goalMilestones = milestones.filter((m) => m.goalId === goal.id);
  // Deduplicate tasks by ID so a task linked to both a goal and an objective is counted exactly once.
  const objectiveIdSet = new Set(goalObjectives.map((obj) => obj.id));
  const taskMap = new Map<string, TaskItem>();
  for (const task of tasks) {
    if (task.goalId === goal.id || (task.objectiveId && objectiveIdSet.has(task.objectiveId))) {
      taskMap.set(task.id, task);
    }
  }
  const goalTasks = Array.from(taskMap.values());

  const completedTasks = goalTasks.filter((t) => t.completed).length;
  const completedMilestones = goalMilestones.filter((m) => m.status === 'completed').length;
  const completedObjectives = goalObjectives.filter((o) => o.status === 'completed').length;

  let percentage = 0;

  if (goal.status === 'completed') {
    percentage = 100;
  } else if (goal.progressMode === 'manual') {
    percentage = clampPct(goal.manualProgress);
  } else if (goal.progressMode === 'tasks') {
    percentage =
      goalTasks.length > 0
        ? weightedPercentage(
            goalTasks.map((t) => ({ done: t.completed ? 1 : 0, weight: t.weight || 1 })),
          )
        : 0;
  } else if (goal.progressMode === 'milestones') {
    percentage =
      goalMilestones.length > 0
        ? weightedPercentage(
            goalMilestones.map((m) => ({
              done: m.status === 'completed' ? 1 : 0,
              weight: m.weight || 1,
            })),
          )
        : 0;
  } else if (goal.progressMode === 'objectives') {
    const rootObjectives = goalObjectives.filter(
      (obj) => !obj.parentObjectiveId || !objectiveIdSet.has(obj.parentObjectiveId),
    );
    percentage =
      rootObjectives.length > 0
        ? weightedPercentage(
            rootObjectives.map((obj) => ({
              done: computeObjectiveProgress(obj, goalObjectives, goalTasks) / 100,
              weight: obj.weight || 1,
            })),
          )
        : 0;
  } else {
    // 'combined': deduplicated weighted tasks + milestones
    const combinedEntries = [
      ...goalTasks.map((t) => ({ done: t.completed ? 1 : 0, weight: t.weight || 1 })),
      ...goalMilestones.map((m) => ({
        done: m.status === 'completed' ? 1 : 0,
        weight: m.weight || 1,
      })),
    ];
    percentage = combinedEntries.length > 0 ? weightedPercentage(combinedEntries) : 0;
  }

  const health = computeGoalHealth(goal, percentage, referenceDate);

  let suggestedStatus: GoalStatus | null = null;
  if (goal.status !== 'completed' && goal.status !== 'cancelled' && goal.status !== 'archived') {
    if (health === 'at_risk' && goal.status !== 'at_risk' && goal.status !== 'on_hold') {
      suggestedStatus = 'at_risk';
    } else if (percentage > 0 && percentage < 100 && goal.status === 'not_started') {
      suggestedStatus = 'in_progress';
    }
  }

  const remainingWorkCount =
    goal.progressMode === 'milestones'
      ? goalMilestones.length - completedMilestones
      : goal.progressMode === 'tasks'
        ? goalTasks.length - completedTasks
        : goal.progressMode === 'objectives'
          ? goalObjectives.length - completedObjectives
          : goalTasks.length - completedTasks + (goalMilestones.length - completedMilestones);

  return {
    goalId: goal.id,
    percentage,
    source: goal.progressMode,
    completedTasks,
    totalTasks: goalTasks.length,
    completedMilestones,
    totalMilestones: goalMilestones.length,
    completedObjectives,
    totalObjectives: goalObjectives.length,
    remainingWorkCount: Math.max(0, remainingWorkCount),
    health,
    suggestedStatus,
  };
}

export interface CategoryProgressRow {
  categoryId: string | null;
  categoryName: string;
  goalCount: number;
  completedCount: number;
  averageProgress: number;
  completedWork: number;
  remainingWork: number;
}

export interface AnnualGoalsDashboardMetrics {
  year: number;
  totalGoals: number;
  completedCount: number;
  inProgressCount: number;
  notStartedCount: number;
  overallCompletion: number;
  statusCounts: Record<GoalStatus, number>;
  goalProgressList: Array<{ goal: AnnualGoal; progress: ComputedGoalProgress }>;
  categoryProgress: CategoryProgressRow[];
  upcomingMilestones: Array<{
    milestone: GoalMilestone;
    goal: AnnualGoal;
    categoryName: string;
    goalProgress: number;
  }>;
  currentPeriod: {
    quarter: number;
    month: number;
    weekStart: string;
    quarterlyObjectives: GoalObjective[];
    monthlyObjectives: GoalObjective[];
    weeklyObjectives: GoalObjective[];
    linkedTasks: TaskItem[];
  };
}

export function computeAnnualGoalsDashboardMetrics(
  year: number,
  goals: AnnualGoal[],
  categories: GoalCategory[],
  objectives: GoalObjective[],
  milestones: GoalMilestone[],
  tasks: TaskItem[],
  referenceDate: Date = new Date(),
): AnnualGoalsDashboardMetrics {
  const yearGoals = goals.filter((goal) => goal.year === year);
  const activeGoals = yearGoals.filter(
    (goal) => goal.status !== 'archived' && goal.status !== 'cancelled',
  );
  const categoryById = new Map(categories.map((c) => [c.id, c.name]));

  const statusCounts: Record<GoalStatus, number> = {
    not_started: 0,
    in_progress: 0,
    completed: 0,
    on_hold: 0,
    at_risk: 0,
    cancelled: 0,
    archived: 0,
  };

  for (const goal of yearGoals) {
    statusCounts[goal.status] += 1;
  }

  const goalProgressList = activeGoals.map((goal) => ({
    goal,
    progress: computeGoalProgress(goal, objectives, milestones, tasks, referenceDate),
  }));

  const overallCompletion =
    goalProgressList.length > 0
      ? clampPct(
          goalProgressList.reduce((sum, entry) => sum + entry.progress.percentage, 0) /
            goalProgressList.length,
        )
      : 0;

  // Progress by category
  const catBuckets = new Map<
    string,
    {
      categoryId: string | null;
      categoryName: string;
      goalCount: number;
      completedCount: number;
      progressSum: number;
      completedWork: number;
      remainingWork: number;
    }
  >();

  for (const { goal, progress } of goalProgressList) {
    const key = goal.categoryId ?? '__uncategorized__';
    const name = goal.categoryId ? categoryById.get(goal.categoryId) ?? 'Other' : 'Uncategorized';
    const bucket = catBuckets.get(key) ?? {
      categoryId: goal.categoryId,
      categoryName: name,
      goalCount: 0,
      completedCount: 0,
      progressSum: 0,
      completedWork: 0,
      remainingWork: 0,
    };
    bucket.goalCount += 1;
    if (goal.status === 'completed' || progress.percentage >= 100) {
      bucket.completedCount += 1;
    }
    bucket.progressSum += progress.percentage;
    bucket.completedWork += progress.completedTasks + progress.completedMilestones;
    bucket.remainingWork += progress.remainingWorkCount;
    catBuckets.set(key, bucket);
  }

  const categoryProgress: CategoryProgressRow[] = Array.from(catBuckets.values())
    .map((bucket) => ({
      categoryId: bucket.categoryId,
      categoryName: bucket.categoryName,
      goalCount: bucket.goalCount,
      completedCount: bucket.completedCount,
      averageProgress: clampPct(bucket.progressSum / Math.max(1, bucket.goalCount)),
      completedWork: bucket.completedWork,
      remainingWork: bucket.remainingWork,
    }))
    .sort((a, b) => b.averageProgress - a.averageProgress);

  // Upcoming milestones (incomplete, sorted by due date)
  const goalById = new Map(activeGoals.map((g) => [g.id, g]));
  const progressByGoalId = new Map(goalProgressList.map((e) => [e.goal.id, e.progress.percentage]));

  const upcomingMilestones = milestones
    .filter(
      (m) =>
        m.year === year &&
        m.status !== 'completed' &&
        goalById.has(m.goalId),
    )
    .sort((a, b) => (a.targetDate ?? '9999-99-99').localeCompare(b.targetDate ?? '9999-99-99'))
    .slice(0, 6)
    .map((milestone) => {
      const goal = goalById.get(milestone.goalId)!;
      return {
        milestone,
        goal,
        categoryName: goal.categoryId ? categoryById.get(goal.categoryId) ?? 'Other' : 'Other',
        goalProgress: progressByGoalId.get(goal.id) ?? 0,
      };
    });

  // Current period focus (uses referenceDate if inside selected year; otherwise Q1/Jan of selected year)
  const isCurrentYear = referenceDate.getFullYear() === year;
  const activeQuarter = isCurrentYear ? getCurrentQuarter(referenceDate) : 1;
  const activeMonth = isCurrentYear ? referenceDate.getMonth() + 1 : 1;
  const activeWeekStart = isCurrentYear
    ? getWeekStartIso(referenceDate)
    : toIsoDate(new Date(year, 0, 1));

  const yearObjectives = objectives.filter(
    (obj) => obj.year === year && obj.status !== 'cancelled' && goalById.has(obj.goalId),
  );

  const quarterlyObjectives = yearObjectives.filter(
    (obj) => obj.level === 'quarterly' && obj.quarter === activeQuarter,
  );
  const monthlyObjectives = yearObjectives.filter(
    (obj) => obj.level === 'monthly' && obj.month === activeMonth,
  );
  const weeklyObjectives = yearObjectives.filter(
    (obj) => obj.level === 'weekly' && (!isCurrentYear || obj.weekStart === activeWeekStart),
  );

  const yearGoalIds = new Set(activeGoals.map((g) => g.id));
  const linkedTasks = tasks
    .filter((task) => task.goalId && yearGoalIds.has(task.goalId) && !task.completed)
    .sort((a, b) => (a.dueDate ?? '9999-99-99').localeCompare(b.dueDate ?? '9999-99-99'))
    .slice(0, 6);

  return {
    year,
    totalGoals: activeGoals.length,
    completedCount: statusCounts.completed,
    inProgressCount: statusCounts.in_progress + statusCounts.at_risk,
    notStartedCount: statusCounts.not_started,
    overallCompletion,
    statusCounts,
    goalProgressList,
    categoryProgress,
    upcomingMilestones,
    currentPeriod: {
      quarter: activeQuarter,
      month: activeMonth,
      weekStart: activeWeekStart,
      quarterlyObjectives,
      monthlyObjectives,
      weeklyObjectives,
      linkedTasks,
    },
  };
}
