export type GoalPriority = 'high' | 'medium' | 'low';

export type GoalStatus =
  | 'not_started'
  | 'in_progress'
  | 'completed'
  | 'on_hold'
  | 'at_risk'
  | 'cancelled'
  | 'archived';

export type GoalHealth = 'on_track' | 'needs_attention' | 'at_risk' | 'completed';

export type ProgressCalculationMode =
  | 'tasks'
  | 'milestones'
  | 'combined'
  | 'objectives'
  | 'manual';

export type ObjectiveLevel = 'quarterly' | 'monthly' | 'weekly';

export type ObjectiveStatus =
  | 'not_started'
  | 'in_progress'
  | 'completed'
  | 'on_hold'
  | 'cancelled'
  | 'carried_over';

export type MilestoneStatus = 'not_started' | 'in_progress' | 'completed' | 'missed';

export type ReviewPeriodType = 'weekly' | 'monthly' | 'quarterly' | 'annual';

export interface GoalAttachment {
  id: string;
  name: string;
  mimeType: string;
  dataUrl: string;
  addedAt: string;
}

export interface GoalCategory {
  id: string;
  name: string;
  sortOrder: number;
  createdAt: string;
}

/**
 * Core Annual Goal record. Each year holds its own independent set of goals
 * while sharing customizable categories across years.
 */
export interface AnnualGoal {
  id: string;
  year: number;
  title: string;
  description: string;
  categoryId: string | null;
  why: string;
  successCriteria: string;
  expectedOutcome: string;
  targetDate: string | null; // YYYY-MM-DD
  priority: GoalPriority;
  status: GoalStatus;
  /** Optional manual override for health indicator; null uses automatic calculation. */
  healthOverride: GoalHealth | null;
  progressMode: ProgressCalculationMode;
  /** Used when progressMode === 'manual' (0–100). */
  manualProgress: number;
  notes: string;
  referenceLinks: string[];
  attachments: GoalAttachment[];
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  archivedAt: string | null;
}

/**
 * Flexible objective hierarchy under an Annual Goal:
 * quarterly (Q1–Q4) → monthly (1–12) → weekly (ISO Monday YYYY-MM-DD).
 * No level is mandatory; parentObjectiveId links child objectives when nested.
 */
export interface GoalObjective {
  id: string;
  goalId: string;
  year: number;
  level: ObjectiveLevel;
  parentObjectiveId: string | null;
  title: string;
  description: string;
  /** Quarter number 1–4 when level === 'quarterly'. */
  quarter: number | null;
  /** Month number 1–12 when level === 'monthly'. */
  month: number | null;
  /** ISO Monday date (YYYY-MM-DD) when level === 'weekly'. */
  weekStart: string | null;
  targetDate: string | null;
  weight: number;
  status: ObjectiveStatus;
  manualProgress: number | null;
  dependsOnObjectiveIds: string[];
  carriedOverFrom: string | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}

export interface GoalMilestone {
  id: string;
  goalId: string;
  year: number;
  objectiveId: string | null;
  title: string;
  description: string;
  targetDate: string | null;
  status: MilestoneStatus;
  weight: number;
  notes: string;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Shared task entity for LifeOS. Tasks without goalId/objectiveId remain
 * ordinary tasks and never affect annual goal progress calculations.
 */
export interface TaskItem {
  id: string;
  title: string;
  description: string;
  goalId: string | null;
  objectiveId: string | null;
  dueDate: string | null; // YYYY-MM-DD
  priority: GoalPriority;
  weight: number;
  completed: boolean;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface GoalReview {
  id: string;
  year: number;
  periodType: ReviewPeriodType;
  /**
   * Stable period identifier:
   * - annual: "2027"
   * - quarterly: "2027-Q1"
   * - monthly: "2027-01"
   * - weekly: "2027-01-04" (ISO Monday)
   */
  periodKey: string;
  accomplished: string;
  incomplete: string;
  progressedGoals: string;
  behindGoals: string;
  challenges: string;
  lessonsLearned: string;
  nextFocus: string;
  reflection: string;
  /** Snapshot of overall completion percentage when review was saved. */
  completionSnapshot: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface GoalProgressSnapshot {
  id: string;
  goalId: string;
  year: number;
  date: string; // YYYY-MM-DD
  progress: number; // 0–100
  recordedAt: string;
}
