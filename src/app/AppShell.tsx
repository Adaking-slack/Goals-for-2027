import { useEffect, useRef, useState, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { Menu, WifiOff } from 'lucide-react';
import { resolveActiveNavLabel } from './navigation';
import { BrandMark } from '@/components/BrandMark';
import { ConflictResolverModal } from '@/components/ConflictResolverModal';
import { MigrationModal } from '@/components/MigrationModal';
import { MobileNavDrawer } from '@/components/MobileNavDrawer';
import { PwaUpdateBanner } from '@/components/PwaUpdateBanner';
import { SidebarNav } from '@/components/SidebarNav';
import { SyncStatusPill } from '@/components/SyncStatusPill';
import { ThemeToggle } from '@/components/ThemeToggle';
import type { ThemeMode } from '@/lib/theme';
import { useAuth } from '@/sync/AuthContext';

interface AppShellProps {
  children: ReactNode;
  theme: ThemeMode;
  onToggleTheme: () => void;
  isOnline: boolean;
  offlineReady: boolean;
  needRefresh: boolean;
  onUpdateSw: () => void;
  onDismissSw: () => void;
}

const DESKTOP_SIDEBAR_KEY = 'lifeos-sidebar-collapsed';

function readDesktopCollapsed(): boolean {
  try {
    return localStorage.getItem(DESKTOP_SIDEBAR_KEY) === 'true';
  } catch {
    return false;
  }
}

type ViewportTier = 'mobile' | 'tablet' | 'desktop';

function getViewportTier(): ViewportTier {
  if (typeof window === 'undefined') return 'desktop';
  if (window.matchMedia('(min-width: 1024px)').matches) return 'desktop';
  if (window.matchMedia('(min-width: 768px)').matches) return 'tablet';
  return 'mobile';
}

export function AppShell({
  children,
  theme,
  onToggleTheme,
  isOnline,
  offlineReady,
  needRefresh,
  onUpdateSw,
  onDismissSw,
}: AppShellProps) {
  const [viewport, setViewport] = useState<ViewportTier>(getViewportTier);
  const [desktopCollapsed, setDesktopCollapsed] = useState<boolean>(readDesktopCollapsed);
  // Tablet defaults to collapsed icon rail; user can expand/collapse freely.
  const [tabletCollapsed, setTabletCollapsed] = useState<boolean>(true);
  const { status: authStatus, syncSnapshot } = useAuth();
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [migrationOpen, setMigrationOpen] = useState(false);
  const [conflictsOpen, setConflictsOpen] = useState(false);
  const autoPromptedMigrationRef = useRef(false);

  // Automatically offer the non-destructive migration modal once when an authenticated
  // device has existing local records (e.g. goals created on your laptop before cloud sync).
  useEffect(() => {
    if (
      authStatus === 'signed-in' &&
      syncSnapshot.migrationNeededCount > 0 &&
      !autoPromptedMigrationRef.current
    ) {
      autoPromptedMigrationRef.current = true;
      setMigrationOpen(true);
    }
  }, [authStatus, syncSnapshot.migrationNeededCount]);

  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const location = useLocation();

  useEffect(() => {
    const desktopMq = window.matchMedia('(min-width: 1024px)');
    const tabletMq = window.matchMedia('(min-width: 768px)');

    const syncTier = () => {
      const next: ViewportTier = desktopMq.matches
        ? 'desktop'
        : tabletMq.matches
          ? 'tablet'
          : 'mobile';
      setViewport(next);
      if (next !== 'mobile') {
        setMobileDrawerOpen(false);
      }
    };

    desktopMq.addEventListener('change', syncTier);
    tabletMq.addEventListener('change', syncTier);
    return () => {
      desktopMq.removeEventListener('change', syncTier);
      tabletMq.removeEventListener('change', syncTier);
    };
  }, []);

  const mobileHeaderTitle = resolveActiveNavLabel(location.pathname);

  const isCollapsed = viewport === 'tablet' ? tabletCollapsed : desktopCollapsed;

  const handleToggleCollapse = () => {
    if (viewport === 'tablet') {
      setTabletCollapsed((prev) => !prev);
      return;
    }

    setDesktopCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(DESKTOP_SIDEBAR_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  return (
    <div className="min-h-dvh text-text-primary">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <div className="flex min-h-dvh" inert={mobileDrawerOpen ? true : undefined}>
        {/* Floating Sidebar (Desktop expanded by default, Tablet collapsed icon rail by default) */}
        <SidebarNav
          collapsed={isCollapsed}
          onToggleCollapse={handleToggleCollapse}
          theme={theme}
          onToggleTheme={onToggleTheme}
        />

        {/* Main Content Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Mobile Header (< md) */}
          <header className="pt-safe glass-header sticky top-0 z-30 flex min-h-14 items-center justify-between gap-2 px-3 md:hidden">
            <div className="flex min-w-0 items-center gap-2">
              <button
                ref={menuButtonRef}
                type="button"
                onClick={() => setMobileDrawerOpen(true)}
                aria-label="Open navigation menu"
                aria-expanded={mobileDrawerOpen}
                aria-controls="mobile-nav-drawer"
                className="pressable inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl text-text-primary hover:bg-subtle"
              >
                <Menu className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
              </button>

              <NavLink
                to="/"
                className="flex min-w-0 items-center gap-2 rounded-xl py-1"
                aria-label="LifeOS Home"
              >
                <BrandMark className="h-6.5 w-6.5 shrink-0" />
                <span className="truncate text-base font-semibold tracking-tight text-text-primary">
                  {mobileHeaderTitle}
                </span>
              </NavLink>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <SyncStatusPill
                compact
                onOpenConflicts={() => setConflictsOpen(true)}
                onOpenMigration={() => setMigrationOpen(true)}
              />
              {!isOnline && authStatus !== 'signed-in' ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-warning-bg px-2.5 py-1 text-xs font-medium text-warning-text">
                  <WifiOff className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  Offline
                </span>
              ) : null}
              <ThemeToggle theme={theme} onToggle={onToggleTheme} className="h-10 w-10 px-0" />
            </div>
          </header>

          {/* Desktop/Tablet Sync Status Bar */}
          {authStatus === 'signed-in' ? (
            <div className="hidden items-center justify-end px-8 pt-3 md:flex lg:px-10">
              <SyncStatusPill
                onOpenConflicts={() => setConflictsOpen(true)}
                onOpenMigration={() => setMigrationOpen(true)}
              />
            </div>
          ) : null}

          {/* Desktop/Tablet Offline Banner (only shown when offline) */}
          {!isOnline ? (
            <div
              role="status"
              className="mx-4 mt-2.5 hidden items-center justify-center gap-2 rounded-xl bg-warning-bg px-4 py-2 text-xs font-medium text-warning-text md:flex lg:mx-8"
            >
              <WifiOff className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              You are offline. LifeOS continues to work with locally stored data.
            </div>
          ) : null}

          <main
            id="main-content"
            tabIndex={-1}
            className="flex-1 px-4 py-6 sm:px-6 md:px-8 md:py-8 lg:px-10 lg:py-10"
          >
            {children}
          </main>
        </div>
      </div>

      {/* Mobile Navigation Drawer (< md) */}
      <MobileNavDrawer
        open={mobileDrawerOpen}
        onClose={() => setMobileDrawerOpen(false)}
        theme={theme}
        onToggleTheme={onToggleTheme}
        triggerRef={menuButtonRef}
      />

      <PwaUpdateBanner
        offlineReady={offlineReady}
        needRefresh={needRefresh}
        onUpdate={onUpdateSw}
        onDismiss={onDismissSw}
      />

      <MigrationModal open={migrationOpen} onClose={() => setMigrationOpen(false)} />
      <ConflictResolverModal open={conflictsOpen} onClose={() => setConflictsOpen(false)} />
    </div>
  );
}
