import type { MoodBoardBackground, MoodBoardItemType, MoodBoardLayout } from './types';

export const DEFAULT_MOODBOARD_CATEGORIES: readonly string[] = [
  'Career',
  'Finance',
  'Lifestyle',
  'Personal Development',
  'Travel',
  'Creative Projects',
  'Education',
  'Business',
  'Home and Living',
  'Other',
] as const;

export const MOODBOARD_LAYOUT_LABELS: Record<MoodBoardLayout, string> = {
  canvas: 'Free-form Canvas',
  grid: 'Pinterest-style Grid',
};

export const MOODBOARD_ITEM_TYPE_LABELS: Record<MoodBoardItemType, string> = {
  image: 'Image',
  external_image: 'External Image',
  text: 'Text Note',
  quote: 'Quote',
  link: 'Link',
};

export const MOODBOARD_BACKGROUND_OPTIONS: Array<{
  id: MoodBoardBackground;
  label: string;
}> = [
  { id: 'glass', label: 'Frosted Glass' },
  { id: 'dots', label: 'Dot Grid' },
  { id: 'grid', label: 'Fine Grid' },
  { id: 'paper', label: 'Warm Paper' },
  { id: 'sky', label: 'Sky Tint' },
  { id: 'blush', label: 'Soft Blush' },
  { id: 'sage', label: 'Calm Sage' },
];
