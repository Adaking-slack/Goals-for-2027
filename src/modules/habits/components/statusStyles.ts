import type { HabitLogStatus } from '../types';

export const HABIT_LOG_BADGE_CLASS: Record<HabitLogStatus, string> = {
  completed: 'bg-success-bg text-success-text',
  partial: 'bg-warning-bg text-warning-text',
  missed: 'bg-danger-bg text-danger-text',
  skipped: 'bg-subtle text-text-secondary',
};

export const HABIT_LOG_DOT_CLASS: Record<HabitLogStatus, string> = {
  completed: 'bg-success-text',
  partial: 'bg-warning-text',
  missed: 'bg-danger-text',
  skipped: 'bg-text-muted',
};