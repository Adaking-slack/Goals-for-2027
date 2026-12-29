import { useEffect, useRef } from 'react';
import { NavLink } from 'react-router-dom';
import { X } from 'lucide-react';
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

function DrawerNavItem({ item, onClose }: { item: NavItem; onClose: () => void }) {
  const Icon = item.icon;
  const hasChildren = Boolean(item.children && item.children.length > 0);

  return (
    <li data-expandable={item.expandable ? 'true' : undefined} data-has-children={hasChildren ? 'true' : undefined}>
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

export function MobileNavDrawer({
  open,
  onClose,
  theme,
  onToggleTheme,
  triggerRef,
}: MobileNavDrawerProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const wasOpenRef = useRef(false);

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
        className={`float-surface absolute inset-y-2.5 start-2.5 flex w-[min(18.5rem,calc(100vw-1.25rem))] flex-col rounded-3xl pt-safe pb-safe transition-[transform,opacity] ease-[var(--ease-drawer)] motion-reduce:transition-[opacity] motion-reduce:duration-160 ${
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
              <DrawerNavItem key={item.id} item={item} onClose={onClose} />
            ))}
          </ul>
        </nav>

        <div className="flex shrink-0 flex-col gap-1.5 border-t border-border-subtle p-3">
          <ul className="flex flex-col gap-1">
            <DrawerNavItem item={SETTINGS_NAV_ITEM} onClose={onClose} />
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
