import type {
  GoalHealth,
  GoalPriority,
  GoalStatus,
  MilestoneStatus,
  ObjectiveLevel,
  ObjectiveStatus,
  ProgressCalculationMode,
  ReviewPeriodType,
} from './types';

export const DEFAULT_GOAL_CATEGORIES: readonly string[] = [
  'Personal',
  'Work',
  'School and Education',
  'Career',
  'Content Creation',
  'Finance',
  'Health and Fitness',
  'Relationships',
  'Skills Development',
  'Other',
] as const;

export const GOAL_STATUS_LABELS: Record<GoalStatus, string> = {
  not_started: 'Not Started',
  in_progress: 'In Progress',
  completed: 'Completed',
  on_hold: 'On Hold',
  at_risk: 'At Risk',
  cancelled: 'Cancelled',
  archived: 'Archived',
};

export const GOAL_PRIORITY_LABELS: Record<GoalPriority, string> = {
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

export const GOAL_HEALTH_LABELS: Record<GoalHealth, string> = {
  on_track: 'On Track',
  needs_attention: 'Needs Attention',
  at_risk: 'At Risk',
  completed: 'Completed',
};

export const PROGRESS_MODE_LABELS: Record<ProgressCalculationMode, string> = {
  combined: 'Combined (tasks & milestones)',
  tasks: 'Task-based progress',
  milestones: 'Milestone-based progress',
  objectives: 'Child objectives rollup',
  manual: 'Manual progress',
};

export const OBJECTIVE_LEVEL_LABELS: Record<ObjectiveLevel, string> = {
  quarterly: 'Quarterly Objective',
  monthly: 'Monthly Objective',
  weekly: 'Weekly Objective',
};

export const OBJECTIVE_STATUS_LABELS: Record<ObjectiveStatus, string> = {
  not_started: 'Not Started',
  in_progress: 'In Progress',
  completed: 'Completed',
  on_hold: 'On Hold',
  cancelled: 'Cancelled',
  carried_over: 'Carried Over',
};

export const MILESTONE_STATUS_LABELS: Record<MilestoneStatus, string> = {
  not_started: 'Not Started',
  in_progress: 'In Progress',
  completed: 'Completed',
  missed: 'Missed',
};

export const REVIEW_PERIOD_LABELS: Record<ReviewPeriodType, string> = {
  weekly: 'Weekly Review',
  monthly: 'Monthly Review',
  quarterly: 'Quarterly Review',
  annual: 'Annual Review',
};

export const QUARTER_LABELS: Record<number, string> = {
  1: 'Q1 (Jan–Mar)',
  2: 'Q2 (Apr–Jun)',
  3: 'Q3 (Jul–Sep)',
  4: 'Q4 (Oct–Dec)',
};

export const MONTH_LABELS: string[] = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const DEFAULT_GOAL_YEAR = new Date().getFullYear() >= 2027 ? new Date().getFullYear() : 2027;
