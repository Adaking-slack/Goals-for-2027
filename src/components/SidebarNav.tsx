import { NavLink } from 'react-router-dom';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { PRIMARY_NAV_ITEMS, SETTINGS_NAV_ITEM, type NavItem } from '@/app/navigation';
import { BrandMark } from '@/components/BrandMark';
import { ThemeToggle } from '@/components/ThemeToggle';
import type { ThemeMode } from '@/lib/theme';

interface SidebarNavProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
}

function SidebarNavItem({
  item,
  collapsed,
}: {
  item: NavItem;
  collapsed: boolean;
}) {
  const Icon = item.icon;
  // Structure ready for future nested pages when item.children is populated.
  const hasChildren = Boolean(item.children && item.children.length > 0);

  return (
    <li data-expandable={item.expandable ? 'true' : undefined} data-has-children={hasChildren ? 'true' : undefined}>
      <NavLink
        to={item.path}
        end={item.path === '/'}
        title={collapsed ? item.label : undefined}
        aria-label={collapsed ? item.label : undefined}
        className={({ isActive }) =>
          `pressable flex min-h-10 items-center rounded-xl text-sm font-medium ${
            collapsed ? 'mx-auto w-10 justify-center px-0' : 'w-full gap-3 px-3'
          } ${
            isActive
              ? 'bg-accent-soft text-accent-text shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]'
              : 'text-text-secondary hover:bg-subtle hover:text-text-primary'
          }`
        }
      >
        {({ isActive }) => (
          <>
            <Icon
              className="h-4.5 w-4.5 shrink-0"
              strokeWidth={isActive ? 2 : 1.75}
              aria-hidden="true"
            />
            {!collapsed ? <span className="truncate whitespace-nowrap">{item.label}</span> : null}
          </>
        )}
      </NavLink>
    </li>
  );
}

export function SidebarNav({
  collapsed,
  onToggleCollapse,
  theme,
  onToggleTheme,
}: SidebarNavProps) {
  return (
    /* Floating sidebar wrapper reserves exact 10px (2.5 = 0.625rem) from left, top, and bottom edges */
    <div className="sticky top-2.5 my-2.5 hidden h-[calc(100dvh-1.25rem)] shrink-0 ps-2.5 md:block">
      <aside
        aria-label="Sidebar navigation"
        className={`float-surface flex h-full flex-col rounded-3xl transition-[width] duration-200 ease-[var(--ease-out)] motion-reduce:transition-none ${
          collapsed ? 'w-16' : 'w-72'
        }`}
      >
        {/* Brand & collapse header (p-3 aligns concentrically with rounded-xl inner items inside rounded-3xl shell) */}
        <div
          className={`flex shrink-0 items-center border-b border-border-subtle p-3 ${
            collapsed ? 'flex-col gap-2.5' : 'justify-between gap-2'
          }`}
        >
          <NavLink
            to="/"
            aria-label="LifeOS Home"
            title={collapsed ? 'LifeOS' : undefined}
            className={`pressable flex min-h-10 items-center rounded-xl ${
              collapsed ? 'w-10 justify-center' : 'min-w-0 gap-2.5 px-1.5'
            }`}
          >
            <BrandMark className="h-7 w-7 shrink-0" />
            {!collapsed ? (
              <span className="truncate text-base font-semibold tracking-tight text-text-primary">
                LifeOS
              </span>
            ) : null}
          </NavLink>

          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!collapsed}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="pressable inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl text-text-secondary hover:bg-subtle hover:text-text-primary"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4.5 w-4.5" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <PanelLeftClose className="h-4.5 w-4.5" strokeWidth={1.75} aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Primary Navigation */}
        <nav aria-label="Main sections" className="flex-1 overflow-y-auto overscroll-contain p-3">
          <ul className="flex flex-col gap-1">
            {PRIMARY_NAV_ITEMS.map((item) => (
              <SidebarNavItem key={item.id} item={item} collapsed={collapsed} />
            ))}
          </ul>
        </nav>

        {/* Secondary Bottom Controls */}
        <div className="flex shrink-0 flex-col gap-1.5 border-t border-border-subtle p-3">
          <ul className="flex flex-col gap-1">
            <SidebarNavItem item={SETTINGS_NAV_ITEM} collapsed={collapsed} />
          </ul>

          <ThemeToggle
            theme={theme}
            onToggle={onToggleTheme}
            showLabel={!collapsed}
            className={
              collapsed
                ? 'mx-auto h-10 w-10 border-transparent bg-transparent px-0 shadow-none hover:bg-subtle'
                : 'w-full justify-start border-transparent bg-transparent px-3 shadow-none hover:bg-subtle'
            }
          />
        </div>
      </aside>
    </div>
  );
}
