import type { GoalHealth, GoalPriority, GoalStatus } from './types';

export const GOAL_STATUS_BADGE_CLASS: Record<GoalStatus, string> = {
  not_started: 'bg-subtle text-text-secondary',
  in_progress: 'bg-accent-soft text-accent-text',
  completed: 'bg-success-bg text-success-text',
  on_hold: 'bg-warning-bg text-warning-text',
  at_risk: 'bg-danger-bg text-danger-text',
  cancelled: 'bg-subtle text-text-muted',
  archived: 'bg-subtle text-text-muted',
};

export const GOAL_PRIORITY_BADGE_CLASS: Record<GoalPriority, string> = {
  high: 'bg-danger-bg text-danger-text',
  medium: 'bg-warning-bg text-warning-text',
  low: 'bg-subtle text-text-secondary',
};

export const GOAL_HEALTH_BADGE_CLASS: Record<GoalHealth, string> = {
  on_track: 'bg-success-bg text-success-text',
  needs_attention: 'bg-warning-bg text-warning-text',
  at_risk: 'bg-danger-bg text-danger-text',
  completed: 'bg-success-bg text-success-text',
};
