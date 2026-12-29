import { settingsRepository } from '@/db/database';

export type ThemeMode = 'light' | 'dark';

const STORAGE_KEY = 'lifeos-theme';
const SETTING_KEY = 'theme';

export function getInitialTheme(): ThemeMode {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === 'light' || stored === 'dark') return stored;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

/**
 * Applies the theme immediately without crossfade smearing across surfaces,
 * persists synchronously in localStorage for zero-flash startup, and mirrors
 * into IndexedDB so it is included in backups.
 */
export function applyTheme(theme: ThemeMode, suppressTransitions = true): void {
  const root = document.documentElement;
  let styleEl: HTMLStyleElement | null = null;

  if (suppressTransitions) {
    styleEl = document.createElement('style');
    styleEl.textContent = '*,*::before,*::after{transition:none !important;}';
    document.head.appendChild(styleEl);
  }

  root.classList.toggle('dark', theme === 'dark');

  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Ignore storage quota or private-mode errors
  }

  void settingsRepository.set(SETTING_KEY, theme).catch(() => {
    // Non-blocking mirror into IndexedDB
  });

  if (styleEl) {
    // Force style recalculation so transition suppression covers the swap frame.
    void window.getComputedStyle(root).color;
    requestAnimationFrame(() => {
      styleEl?.remove();
    });
  }
}
