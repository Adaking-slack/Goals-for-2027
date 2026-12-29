import { Link } from 'react-router-dom';
import { ArrowLeft, Clock } from 'lucide-react';
import type { NavSubItem } from '@/app/navigation';

interface ContentSectionStubProps {
  item: NavSubItem;
}

/**
 * Placeholder page for nested Content Creation Workspace subsections while
 * each stage is built incrementally.
 */
export function ContentSectionStub({ item }: ContentSectionStubProps) {
  const Icon = item.icon;

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5">
      <Link
        to="/content"
        className="pressable inline-flex min-h-9 w-fit items-center gap-1.5 rounded-xl bg-subtle px-3 py-1.5 text-sm font-medium text-text-primary hover:bg-accent-soft hover:text-accent-text"
      >
        <ArrowLeft className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        Back to Content Creation Workspace
      </Link>

      <div className="card-surface flex flex-col gap-4 rounded-3xl p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-3">
          {Icon ? (
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent-text shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]">
              <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </div>
          ) : null}
          <span className="inline-flex items-center gap-1.5 rounded-full bg-subtle px-3 py-1 text-xs font-medium text-text-secondary whitespace-nowrap">
            <Clock className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            Scheduled for {item.stageLabel ?? 'upcoming stage'}
          </span>
        </div>

        <h1 className="text-balance text-2xl font-semibold tracking-tight text-text-primary sm:text-3xl">
          {item.label}
        </h1>

        <p className="text-pretty max-w-[65ch] text-base text-text-secondary">
          {item.description ??
            'This subsection is connected to the shared Content Creation data layer and ready to be implemented in its scheduled stage.'}
        </p>
      </div>
    </div>
  );
}
