import { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { ChevronDown, X } from 'lucide-react';
import { PRIMARY_NAV_ITEMS, SETTINGS_NAV_ITEM, type NavItem } from '@/app/navigation';
import { BrandMark } from '@/components/BrandMark';
import { ThemeToggle } from '@/components/ThemeToggle';
import type { ThemeMode } from '@/lib/theme';

interface MobileNavDrawerProps {
  open: boolean;
  onClose: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  triggerRef: React.RefObject<HTMLButtonElement | null>;
}

function DrawerNavItem({
  item,
  onClose,
  isExpanded,
  onToggleExpand,
}: {
  item: NavItem;
  onClose: () => void;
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

  const submenuId = `drawer-submenu-${item.id}`;

  if (!hasChildren) {
    return (
      <li data-expandable={item.expandable ? 'true' : undefined}>
        <NavLink
          to={item.path}
          end={item.path === '/'}
          onClick={onClose}
          className={({ isActive }) =>
            `pressable flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium ${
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
              <span className="truncate">{item.label}</span>
            </>
          )}
        </NavLink>
      </li>
    );
  }

  return (
    <li data-expandable="true" data-has-children="true" className="flex flex-col">
      <div
        className={`flex min-h-11 items-center rounded-xl ${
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
          onClick={onClose}
          className="pressable flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-xl ps-3 pe-1 text-sm font-medium"
        >
          <Icon
            className={`h-4.5 w-4.5 shrink-0 ${isChildActive && !isExactParentActive ? 'text-accent-text' : ''}`}
            strokeWidth={isExactParentActive || isChildActive ? 2 : 1.75}
            aria-hidden="true"
          />
          <span className="truncate">{item.label}</span>
        </NavLink>

        <button
          type="button"
          onClick={() => onToggleExpand(item.id)}
          aria-expanded={isExpanded}
          aria-controls={submenuId}
          aria-label={
            isExpanded ? `Collapse ${item.label} sections` : `Expand ${item.label} sections`
          }
          className="pressable inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl text-current hover:bg-black/5 dark:hover:bg-white/10"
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
                    onClick={onClose}
                    className={({ isActive }) =>
                      `pressable flex min-h-10 items-center gap-2.5 rounded-lg px-2.5 text-[13px] font-medium ${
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
                        <span className="truncate">{sub.label}</span>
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

export function MobileNavDrawer({
  open,
  onClose,
  theme,
  onToggleTheme,
  triggerRef,
}: MobileNavDrawerProps) {
  const location = useLocation();
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const wasOpenRef = useRef(false);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});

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

  useEffect(() => {
    if (open) {
      wasOpenRef.current = true;
      closeButtonRef.current?.focus();

      const handleKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'Escape') {
          onClose();
        }
      };

      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      document.addEventListener('keydown', handleKeyDown);

      return () => {
        document.body.style.overflow = originalOverflow;
        document.removeEventListener('keydown', handleKeyDown);
      };
    } else if (wasOpenRef.current) {
      wasOpenRef.current = false;
      triggerRef.current?.focus();
    }
  }, [open, onClose, triggerRef]);

  const handleToggleExpand = (id: string) => {
    setExpandedGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div
      id="mobile-nav-drawer"
      role="dialog"
      aria-modal="true"
      aria-label="Navigation menu"
      aria-hidden={!open}
      inert={!open ? true : undefined}
      className={`fixed inset-0 z-50 md:hidden ${open ? 'visible' : 'invisible pointer-events-none'} transition-[visibility] ${
        open ? 'duration-0' : 'delay-220 duration-0'
      }`}
    >
      {/* Backdrop */}
      <div
        onClick={onClose}
        aria-hidden="true"
        className={`absolute inset-0 bg-[#0d2247]/30 backdrop-blur-[4px] transition-opacity duration-200 ease-[var(--ease-out)] motion-reduce:transition-none ${
          open ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Drawer panel */}
      <aside
        className={`float-surface absolute inset-y-2.5 start-2.5 flex w-[min(19.5rem,calc(100vw-1.25rem))] flex-col rounded-3xl pt-safe pb-safe transition-[transform,opacity] ease-[var(--ease-drawer)] motion-reduce:transition-[opacity] motion-reduce:duration-160 ${
          open
            ? 'translate-x-0 opacity-100 duration-280'
            : '-translate-x-[calc(100%+1rem)] opacity-0 duration-220 motion-reduce:translate-x-0'
        }`}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-border-subtle p-3">
          <NavLink
            to="/"
            onClick={onClose}
            aria-label="LifeOS Home"
            className="pressable flex min-h-10 items-center gap-2.5 rounded-xl px-1.5"
          >
            <BrandMark className="h-7 w-7 shrink-0" />
            <span className="text-base font-semibold tracking-tight text-text-primary">
              LifeOS
            </span>
          </NavLink>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="pressable inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl text-text-secondary hover:bg-subtle hover:text-text-primary"
          >
            <X className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <nav aria-label="Mobile sections" className="flex-1 overflow-y-auto overscroll-contain p-3">
          <ul className="flex flex-col gap-1">
            {PRIMARY_NAV_ITEMS.map((item) => (
              <DrawerNavItem
                key={item.id}
                item={item}
                onClose={onClose}
                isExpanded={Boolean(expandedGroups[item.id])}
                onToggleExpand={handleToggleExpand}
              />
            ))}
          </ul>
        </nav>

        <div className="flex shrink-0 flex-col gap-1.5 border-t border-border-subtle p-3">
          <ul className="flex flex-col gap-1">
            <DrawerNavItem
              item={SETTINGS_NAV_ITEM}
              onClose={onClose}
              isExpanded={false}
              onToggleExpand={() => {}}
            />
          </ul>

          <ThemeToggle
            theme={theme}
            onToggle={onToggleTheme}
            showLabel
            className="min-h-11 w-full justify-start border-transparent bg-transparent px-3 shadow-none hover:bg-subtle"
          />
        </div>
      </aside>
    </div>
  );
}
