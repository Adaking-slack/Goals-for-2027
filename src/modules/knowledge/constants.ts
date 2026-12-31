import type { BookReadingStatus, JournalMood } from './types';

export const DEFAULT_JOURNAL_CATEGORIES: readonly string[] = [
  'Daily Journal',
  'Personal Reflection',
  'Gratitude',
  'Lessons Learned',
  'Goals & Aspirations',
  'Experiences',
  'Other',
] as const;

export const DEFAULT_RANDOM_NOTE_CATEGORIES: readonly string[] = [
  'General',
  'Ideas',
  'Reminders',
  'Interesting Info',
  'Quotes',
  'To Explore',
] as const;

export const JOURNAL_MOOD_LABELS: Record<JournalMood, string> = {
  calm: 'Calm',
  grateful: 'Grateful',
  energized: 'Energized',
  reflective: 'Reflective',
  neutral: 'Neutral',
  stressed: 'Stressed',
  sad: 'Sad',
};

export const REFLECTION_PROMPTS: readonly string[] = [
  'What did I learn about myself today?',
  'What is something I am grateful for?',
  'What challenged me recently, and how did I respond?',
  'What would I do differently if I had another opportunity?',
  'What is one thing I want to improve?',
  'What am I currently thinking about?',
  'What gave me energy today, and what drained it?',
  'What small win am I overlooking right now?',
] as const;

export const BOOK_STATUS_LABELS: Record<BookReadingStatus, string> = {
  want_to_read: 'Want to Read',
  currently_reading: 'Currently Reading',
  completed: 'Completed',
  abandoned: 'Abandoned',
};

export const BOOK_STATUS_BADGE_CLASS: Record<BookReadingStatus, string> = {
  want_to_read: 'bg-subtle text-text-secondary',
  currently_reading: 'bg-accent-soft text-accent-text',
  completed: 'bg-success-bg text-success-text',
  abandoned: 'bg-warning-bg text-warning-text',
};