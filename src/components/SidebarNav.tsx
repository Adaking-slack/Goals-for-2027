import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { ChevronDown, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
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

const EXPANDED_GROUPS_KEY = 'lifeos-nav-expanded-groups';

function readExpandedGroups(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(EXPANDED_GROUPS_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

function SidebarNavItem({
  item,
  collapsed,
  isExpanded,
  onToggleExpand,
}: {
  item: NavItem;
  collapsed: boolean;
  isExpanded: boolean;
  onToggleExpand: (id: string) => void;
}) {
  const location = useLocation();
  const Icon = item.icon;
  const children = item.children ?? [];
  const hasChildren = children.length > 0;

  const isExactParentActive =
    item.path === '/' ? location.pathname === '/' : location.pathname === item.path;
  const isChildActive =
    hasChildren &&
    children.some(
      (child) =>
        location.pathname === child.path || location.pathname.startsWith(`${child.path}/`),
    );

  const submenuId = `sidebar-submenu-${item.id}`;

  if (!hasChildren) {
    return (
      <li data-expandable={item.expandable ? 'true' : undefined}>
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

  // Collapsed icon rail: link navigates directly to parent dashboard.
  if (collapsed) {
    return (
      <li data-expandable="true" data-has-children="true">
        <NavLink
          to={item.path}
          end
          title={item.label}
          aria-label={item.label}
          className={`pressable mx-auto flex min-h-10 w-10 items-center justify-center rounded-xl px-0 text-sm font-medium ${
            isExactParentActive || isChildActive
              ? 'bg-accent-soft text-accent-text shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]'
              : 'text-text-secondary hover:bg-subtle hover:text-text-primary'
          }`}
        >
          <Icon
            className="h-4.5 w-4.5 shrink-0"
            strokeWidth={isExactParentActive || isChildActive ? 2 : 1.75}
            aria-hidden="true"
          />
        </NavLink>
      </li>
    );
  }

  // Expanded sidebar: split row — parent label navigates to /content, chevron only toggles dropdown.
  return (
    <li data-expandable="true" data-has-children="true" className="flex flex-col">
      <div
        className={`flex min-h-10 items-center rounded-xl ${
          isExactParentActive
            ? 'bg-accent-soft text-accent-text shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]'
            : isChildActive
              ? 'bg-subtle text-text-primary ring-1 ring-inset ring-accent/25 dark:ring-accent/35'
              : 'text-text-secondary hover:bg-subtle hover:text-text-primary'
        }`}
      >
        <NavLink
          to={item.path}
          end
          className="pressable flex min-h-10 min-w-0 flex-1 items-center gap-2.5 rounded-xl ps-3 pe-1 text-sm font-medium"
        >
          <Icon
            className={`h-4.5 w-4.5 shrink-0 ${isChildActive && !isExactParentActive ? 'text-accent-text' : ''}`}
            strokeWidth={isExactParentActive || isChildActive ? 2 : 1.75}
            aria-hidden="true"
          />
          <span className="truncate whitespace-nowrap">{item.label}</span>
        </NavLink>

        <button
          type="button"
          onClick={() => onToggleExpand(item.id)}
          aria-expanded={isExpanded}
          aria-controls={submenuId}
          aria-label={
            isExpanded ? `Collapse ${item.label} sections` : `Expand ${item.label} sections`
          }
          title={isExpanded ? 'Collapse sections' : 'Expand sections'}
          className="pressable me-1 inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-current hover:bg-black/5 dark:hover:bg-white/10"
        >
          <ChevronDown
            className={`h-4 w-4 transition-transform duration-200 ease-[var(--ease-out)] motion-reduce:transition-none ${
              isExpanded ? 'rotate-180' : 'rotate-0'
            }`}
            strokeWidth={1.75}
            aria-hidden="true"
          />
        </button>
      </div>

      {/* Smooth collapsible dropdown list (inert when closed so links aren't tabbable) */}
      <div
        id={submenuId}
        aria-hidden={!isExpanded}
        inert={!isExpanded ? true : undefined}
        className={`grid transition-[grid-template-rows,opacity] duration-200 ease-[var(--ease-out)] motion-reduce:transition-[opacity] ${
          isExpanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
        }`}
      >
        <div className="overflow-hidden">
          <ul
            aria-label={`${item.label} subsections`}
            className="ms-5 mt-1 flex flex-col gap-0.5 border-s border-border-strong/50 ps-2.5 pb-1"
          >
            {children.map((sub) => {
              const SubIcon = sub.icon;
              return (
                <li key={sub.id}>
                  <NavLink
                    to={sub.path}
                    end={sub.path === item.path}
                    className={({ isActive }) =>
                      `pressable flex min-h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13px] font-medium ${
                        isActive
                          ? 'bg-accent-soft text-accent-text shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]'
                          : 'text-text-secondary hover:bg-subtle hover:text-text-primary'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {SubIcon ? (
                          <SubIcon
                            className="h-4 w-4 shrink-0"
                            strokeWidth={isActive ? 2 : 1.75}
                            aria-hidden="true"
                          />
                        ) : null}
                        <span className="truncate whitespace-nowrap">{sub.label}</span>
                      </>
                    )}
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </li>
  );
}

export function SidebarNav({
  collapsed,
  onToggleCollapse,
  theme,
  onToggleTheme,
}: SidebarNavProps) {
  const location = useLocation();
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>(() => {
    const stored = readExpandedGroups();
    // Auto-expand any group whose child route is active on first load.
    const next = { ...stored };
    for (const item of PRIMARY_NAV_ITEMS) {
      if (
        item.children?.some(
          (child) =>
            location.pathname === child.path || location.pathname.startsWith(`${child.path}/`),
        )
      ) {
        next[item.id] = true;
      }
    }
    return next;
  });

  useEffect(() => {
    setExpandedGroups((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const item of PRIMARY_NAV_ITEMS) {
        if (
          item.children?.some(
            (child) =>
              location.pathname === child.path || location.pathname.startsWith(`${child.path}/`),
          ) &&
          !next[item.id]
        ) {
          next[item.id] = true;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [location.pathname]);

  const handleToggleExpand = (id: string) => {
    setExpandedGroups((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        localStorage.setItem(EXPANDED_GROUPS_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  return (
    /* Floating sidebar wrapper reserves exact 10px (2.5 = 0.625rem) from left, top, and bottom edges */
    <div className="sticky top-2.5 my-2.5 hidden h-[calc(100dvh-1.25rem)] shrink-0 ps-2.5 md:block">
      <aside
        aria-label="Sidebar navigation"
        className={`float-surface flex h-full flex-col rounded-3xl transition-[width] duration-200 ease-[var(--ease-out)] motion-reduce:transition-none ${
          collapsed ? 'w-16' : 'w-80'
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
              <SidebarNavItem
                key={item.id}
                item={item}
                collapsed={collapsed}
                isExpanded={Boolean(expandedGroups[item.id])}
                onToggleExpand={handleToggleExpand}
              />
            ))}
          </ul>
        </nav>

        {/* Secondary Bottom Controls */}
        <div className="flex shrink-0 flex-col gap-1.5 border-t border-border-subtle p-3">
          <ul className="flex flex-col gap-1">
            <SidebarNavItem
              item={SETTINGS_NAV_ITEM}
              collapsed={collapsed}
              isExpanded={false}
              onToggleExpand={() => {}}
            />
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
