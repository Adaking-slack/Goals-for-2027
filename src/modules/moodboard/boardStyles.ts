import type { CSSProperties } from 'react';
import type { MoodBoardBackground } from './types';

export function getBoardBackgroundStyle(bg: MoodBoardBackground): CSSProperties {
  switch (bg) {
    case 'dots':
      return {
        backgroundImage:
          'radial-gradient(color-mix(in srgb, var(--text-primary) 16%, transparent) 1px, transparent 1px)',
        backgroundSize: '20px 20px',
      };
    case 'grid':
      return {
        backgroundImage:
          'linear-gradient(to right, color-mix(in srgb, var(--text-primary) 8%, transparent) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in srgb, var(--text-primary) 8%, transparent) 1px, transparent 1px)',
        backgroundSize: '24px 24px',
      };
    case 'paper':
      return { backgroundColor: 'color-mix(in srgb, #f5efe3 82%, transparent)' };
    case 'sky':
      return { backgroundColor: 'color-mix(in srgb, #d8ebfc 78%, transparent)' };
    case 'blush':
      return { backgroundColor: 'color-mix(in srgb, #fce2e6 78%, transparent)' };
    case 'sage':
      return { backgroundColor: 'color-mix(in srgb, #dcece2 78%, transparent)' };
    default:
      return {};
  }
}

export function getBoardBackgroundClass(bg: MoodBoardBackground): string {
  if (bg === 'paper' || bg === 'sky' || bg === 'blush' || bg === 'sage') {
    return 'dark:brightness-75';
  }
  return '';
}

export function getGridSpacingClasses(spacing: 'compact' | 'comfortable' | 'airy'): {
  columns: string;
  gap: string;
} {
  switch (spacing) {
    case 'compact':
      return { columns: 'columns-1 sm:columns-2 lg:columns-3 xl:columns-4 gap-3', gap: 'mb-3' };
    case 'airy':
      return { columns: 'columns-1 sm:columns-2 lg:columns-3 gap-6', gap: 'mb-6' };
    default:
      return { columns: 'columns-1 sm:columns-2 lg:columns-3 xl:columns-4 gap-4', gap: 'mb-4' };
  }
}
