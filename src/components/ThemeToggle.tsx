import { Moon, Sun } from 'lucide-react';
import type { ThemeMode } from '@/lib/theme';

interface ThemeToggleProps {
  theme: ThemeMode;
  onToggle: () => void;
  showLabel?: boolean;
  className?: string;
}

export function ThemeToggle({
  theme,
  onToggle,
  showLabel = false,
  className = '',
}: ThemeToggleProps) {
  const isDark = theme === 'dark';
  const label = isDark ? 'Switch to light mode' : 'Switch to dark mode';

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={label}
      title={label}
      className={`pressable inline-flex items-center justify-center gap-2.5 rounded-xl border border-border-subtle bg-surface text-text-secondary hover:bg-subtle hover:text-text-primary cursor-pointer min-h-10 min-w-10 px-2.5 ${className}`}
    >
      <span className="relative flex h-4.5 w-4.5 items-center justify-center" aria-hidden="true">
        <Sun
          strokeWidth={1.75}
          className={`absolute h-4.5 w-4.5 transition-[opacity,scale,filter] duration-200 ease-[var(--ease-out)] motion-reduce:transition-none ${
            isDark
              ? 'opacity-100 scale-100 blur-0'
              : 'opacity-0 scale-25 blur-[4px] pointer-events-none'
          }`}
        />
        <Moon
          strokeWidth={1.75}
          className={`absolute h-4.5 w-4.5 transition-[opacity,scale,filter] duration-200 ease-[var(--ease-out)] motion-reduce:transition-none ${
            isDark
              ? 'opacity-0 scale-25 blur-[4px] pointer-events-none'
              : 'opacity-100 scale-100 blur-0'
          }`}
        />
      </span>
      {showLabel ? (
        <span className="text-sm font-medium text-text-primary whitespace-nowrap">
          {isDark ? 'Light mode' : 'Dark mode'}
        </span>
      ) : null}
    </button>
  );
}
