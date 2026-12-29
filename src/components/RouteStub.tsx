import type { NavItem } from '@/app/navigation';

interface RouteStubProps {
  item: NavItem;
}

/**
 * Minimal shell placeholder used while validating navigation and layout.
 * Section pages and nested views will be designed and added individually.
 */
export function RouteStub({ item }: RouteStubProps) {
  const Icon = item.icon;

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
      <div className="card-surface flex flex-col gap-4 rounded-3xl p-6 sm:p-8">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent-text shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]">
            <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <h1 className="text-balance text-2xl font-semibold tracking-tight text-text-primary sm:text-3xl">
            {item.label}
          </h1>
        </div>

        <p className="text-pretty max-w-[65ch] text-base text-text-secondary">
          This section is connected to the navigation shell and ready to be designed in its own stage.
        </p>
      </div>
    </div>
  );
}
