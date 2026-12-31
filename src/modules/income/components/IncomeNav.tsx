import { NavLink } from 'react-router-dom';
import {
  Clock,
  Layers,
  LayoutDashboard,
  ReceiptText,
  Target,
} from 'lucide-react';

const INCOME_TABS = [
  { id: 'dashboard', label: 'Dashboard', to: '/income', icon: LayoutDashboard, end: true },
  { id: 'records', label: 'Income Records', to: '/income/records', icon: ReceiptText, end: false },
  { id: 'sources', label: 'Income Sources', to: '/income/sources', icon: Layers, end: false },
  { id: 'targets', label: 'Income Targets', to: '/income/targets', icon: Target, end: false },
  { id: 'payments', label: 'Payment Tracker', to: '/income/payments', icon: Clock, end: false },
] as const;

/**
 * Internal tab navigation for the Income module.
 * Keeps the main application sidebar clean without a dropdown or extra top-level items.
 */
export function IncomeNav() {
  return (
    <nav
      aria-label="Income sections"
      className="card-surface flex gap-1 overflow-x-auto rounded-2xl p-1.5"
    >
      {INCOME_TABS.map((tab) => {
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
