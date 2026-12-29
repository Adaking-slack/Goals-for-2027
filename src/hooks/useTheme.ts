import { useCallback, useEffect, useState } from 'react';
import { applyTheme, getInitialTheme, type ThemeMode } from '@/lib/theme';

export function useTheme() {
  const [theme, setThemeState] = useState<ThemeMode>(() => getInitialTheme());

  useEffect(() => {
    applyTheme(theme, false);
  }, []); // Ensure IndexedDB mirrors initial preference once on mount

  const setTheme = useCallback((next: ThemeMode) => {
    setThemeState(next);
    applyTheme(next, true);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next: ThemeMode = prev === 'dark' ? 'light' : 'dark';
      applyTheme(next, true);
      return next;
    });
  }, []);

  return { theme, setTheme, toggleTheme };
}
