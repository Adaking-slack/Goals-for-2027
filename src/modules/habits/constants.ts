import type {
  HabitFrequency,
  HabitLogStatus,
  HabitTimeOfDay,
  HabitTrackingMethod,
} from './types';

export const DEFAULT_HABIT_CATEGORIES: readonly string[] = [
  'Personal Development',
  'Health and Fitness',
  'Education and Learning',
  'Career',
  'Content Creation',
  'Finance',
  'Spiritual or Reflective Activities',
  'Lifestyle',
  'Other',
] as const;

export const HABIT_FREQUENCY_LABELS: Record<HabitFrequency, string> = {
  daily: 'Daily',
  specific_days: 'Specific days',
  times_per_week: 'Times per week',
  weekly: 'Weekly',
  monthly: 'Monthly',
  custom: 'Custom interval',
};

export const HABIT_TRACKING_LABELS: Record<HabitTrackingMethod, string> = {
  simple: 'Simple completion',
  quantity: 'Quantity-based',
  duration: 'Duration-based',
  frequency: 'Frequency-based',
};

export const HABIT_TIME_LABELS: Record<HabitTimeOfDay, string> = {
  morning: 'Morning',
  afternoon: 'Afternoon',
  evening: 'Evening',
  night: 'Night',
  anytime: 'Anytime',
  custom: 'Custom time',
};

export const HABIT_LOG_STATUS_LABELS: Record<HabitLogStatus, string> = {
  completed: 'Completed',
  partial: 'Partially completed',
  missed: 'Missed',
  skipped: 'Skipped',
};

export const SKIP_REASONS: readonly string[] = [
  'Not feeling well',
  'Schedule changed',
  'Unavailable',
  'Rest day',
  'Other',
] as const;

export const DAY_OF_WEEK_SHORT: readonly string[] = [
  'Sun',
  'Mon',
  'Tue',
  'Wed',
  'Thu',
  'Fri',
  'Sat',
] as const;

export const DAY_OF_WEEK_LABELS: readonly string[] = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;