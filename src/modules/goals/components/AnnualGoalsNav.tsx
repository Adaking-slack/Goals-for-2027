import { NavLink } from 'react-router-dom';
import { BookOpenCheck, Flag, LayoutDashboard, Target } from 'lucide-react';

const INTERNAL_TABS = [
  { id: 'dashboard', label: 'Dashboard', to: '/goals', icon: LayoutDashboard, end: true },
  { id: 'goals', label: 'Goals', to: '/goals/list', icon: Target, end: false },
  { id: 'milestones', label: 'Milestones', to: '/goals/milestones', icon: Flag, end: false },
  {
    id: 'reviews',
    label: 'Reviews & Reflections',
    to: '/goals/reviews',
    icon: BookOpenCheck,
    end: false,
  },
] as const;

/**
 * Internal tab navigation for the Annual Goals section.
 * Keeps the main sidebar clean without a dropdown or extra top-level items.
 */
export function AnnualGoalsNav() {
  return (
    <nav
      aria-label="Annual Goals sections"
      className="card-surface flex gap-1 overflow-x-auto rounded-2xl p-1.5"
    >
      {INTERNAL_TABS.map((tab) => {
        const Icon = tab.icon;
        return (
          <NavLink
            key={tab.id}
            to={tab.to}
            end={tab.end}
            className={({ isActive }) =>
              `pressable inline-flex min-h-10 shrink-0 items-center gap-2 rounded-xl px-3.5 text-sm font-medium whitespace-nowrap ${
                isActive
                  ? 'bg-accent-soft text-accent-text shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]'
                  : 'text-text-secondary hover:bg-subtle hover:text-text-primary'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <Icon
                  className="h-4 w-4 shrink-0"
                  strokeWidth={isActive ? 2 : 1.75}
                  aria-hidden="true"
                />
                <span>{tab.label}</span>
              </>
            )}
          </NavLink>
        );
      })}
    </nav>
  );
}
