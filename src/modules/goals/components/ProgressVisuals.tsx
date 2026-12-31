import { Link } from 'react-router-dom';

interface ProgressDonutProps {
  percentage: number;
  label: string;
  sublabel?: string;
  size?: number;
}

/**
 * Responsive, accessible SVG donut ring using semantic design tokens.
 */
export function ProgressDonut({
  percentage,
  label,
  sublabel,
  size = 148,
}: ProgressDonutProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(percentage)));
  const strokeWidth = 14;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${label}: ${clamped}%`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--bg-subtle)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--accent-solid)"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-[stroke-dashoffset] duration-300 ease-[var(--ease-out)] motion-reduce:transition-none"
        />
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="tabular-nums text-3xl font-semibold tracking-tight text-text-primary">
          {clamped}%
        </span>
        {sublabel ? (
          <span className="mt-0.5 text-[11px] font-medium text-text-muted">{sublabel}</span>
        ) : null}
      </div>
    </div>
  );
}

export interface ProgressBarDatum {
  id: string;
  label: string;
  percentage: number;
  completedText: string;
  remainingText: string;
  hint?: string;
  to?: string;
}

interface ProgressBarChartProps {
  data: ProgressBarDatum[];
  emptyTitle: string;
  emptyDescription: string;
}

/**
 * Clean, responsive horizontal bar visualization built with semantic tokens
 * so it works offline, adapts cleanly to narrow mobile widths, and supports
 * light/dark frosted glass surfaces natively.
 */
export function ProgressBarChart({
  data,
  emptyTitle,
  emptyDescription,
}: ProgressBarChartProps) {
  if (data.length === 0) {
    return (
      <div className="flex flex-col items-start gap-1.5 rounded-2xl bg-subtle p-5">
        <p className="text-sm font-semibold text-text-primary">{emptyTitle}</p>
        <p className="max-w-[60ch] text-sm text-text-secondary">{emptyDescription}</p>
      </div>
    );
  }

  return (
    <ul className="flex flex-col gap-3">
      {data.map((row) => {
        const clamped = Math.max(0, Math.min(100, Math.round(row.percentage)));
        const content = (
          <>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-text-primary">{row.label}</p>
                {row.hint ? <p className="text-xs text-text-muted">{row.hint}</p> : null}
              </div>
              <span className="tabular-nums shrink-0 text-sm font-semibold text-accent-text">
                {clamped}%
              </span>
            </div>

            <div
              className="h-2.5 w-full overflow-hidden rounded-full bg-surface"
              role="progressbar"
              aria-valuenow={clamped}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={row.label}
            >
              <div
                className="h-full rounded-full bg-accent transition-[width] duration-300 ease-[var(--ease-out)] motion-reduce:transition-none"
                style={{ width: `${clamped === 0 ? 0 : Math.max(4, clamped)}%` }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-text-secondary">
              <span className="tabular-nums">{row.completedText}</span>
              <span className="tabular-nums text-text-muted">{row.remainingText}</span>
            </div>
          </>
        );

        return (
          <li key={row.id}>
            {row.to ? (
              <Link
                to={row.to}
                className="pressable flex flex-col gap-1.5 rounded-2xl bg-subtle p-3.5 hover:bg-accent-soft"
              >
                {content}
              </Link>
            ) : (
              <div className="flex flex-col gap-1.5 rounded-2xl bg-subtle p-3.5">{content}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
