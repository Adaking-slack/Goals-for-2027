import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './AppShell';
import { PRIMARY_NAV_ITEMS } from './navigation';
import { RouteStub } from '@/components/RouteStub';
import { usePwaStatus } from '@/hooks/usePwaStatus';
import { useTheme } from '@/hooks/useTheme';

const ContentDashboardPage = lazy(() =>
  import('@/modules/content/ContentDashboardPage').then((m) => ({
    default: m.ContentDashboardPage,
  })),
);
const ContentIdeasBankPage = lazy(() =>
  import('@/modules/content/ideas/ContentIdeasBankPage').then((m) => ({
    default: m.ContentIdeasBankPage,
  })),
);
const ContentCalendarPage = lazy(() =>
  import('@/modules/content/calendar/ContentCalendarPage').then((m) => ({
    default: m.ContentCalendarPage,
  })),
);
const WeeklyPlannerPage = lazy(() =>
  import('@/modules/content/planner/WeeklyPlannerPage').then((m) => ({
    default: m.WeeklyPlannerPage,
  })),
);
const ProductionTrackerPage = lazy(() =>
  import('@/modules/content/production/ProductionTrackerPage').then((m) => ({
    default: m.ProductionTrackerPage,
  })),
);
const PerformanceTrackerPage = lazy(() =>
  import('@/modules/content/performance/PerformanceTrackerPage').then((m) => ({
    default: m.PerformanceTrackerPage,
  })),
);
const ReferenceLibraryPage = lazy(() =>
  import('@/modules/content/references/ReferenceLibraryPage').then((m) => ({
    default: m.ReferenceLibraryPage,
  })),
);
const SettingsPage = lazy(() =>
  import('@/modules/settings/SettingsPage').then((m) => ({
    default: m.SettingsPage,
  })),
);

function RouteLoadingFallback() {
  return (
    <div className="mx-auto w-full max-w-4xl">
      <div className="card-surface rounded-3xl p-6 text-sm text-text-secondary">
        Loading section…
      </div>
    </div>
  );
}

export function App() {
  const { theme, setTheme, toggleTheme } = useTheme();
  const {
    isOnline,
    isInstalled,
    canInstall,
    offlineReady,
    needRefresh,
    promptInstall,
    updateServiceWorker,
    dismissUpdate,
  } = usePwaStatus();

  const otherPrimaryItems = PRIMARY_NAV_ITEMS.filter((item) => item.id !== 'content-workspace');

  return (
    <BrowserRouter>
      <AppShell
        theme={theme}
        onToggleTheme={toggleTheme}
        isOnline={isOnline}
        offlineReady={offlineReady}
        needRefresh={needRefresh}
        onUpdateSw={() => void updateServiceWorker(true)}
        onDismissSw={dismissUpdate}
      >
        <Suspense fallback={<RouteLoadingFallback />}>
          <Routes>
            {otherPrimaryItems.map((item) => (
              <Route key={item.id} path={item.path} element={<RouteStub item={item} />} />
            ))}

            {/* Content Creation Workspace parent + 6 nested subsections */}
            <Route path="/content">
              <Route index element={<ContentDashboardPage />} />
              <Route path="ideas" element={<ContentIdeasBankPage />} />
              <Route path="calendar" element={<ContentCalendarPage />} />
              <Route path="weekly-planner" element={<WeeklyPlannerPage />} />
              <Route path="production" element={<ProductionTrackerPage />} />
              <Route path="performance" element={<PerformanceTrackerPage />} />
              <Route path="references" element={<ReferenceLibraryPage />} />
            </Route>

            <Route
              path="/settings"
              element={
                <SettingsPage
                  theme={theme}
                  onSetTheme={setTheme}
                  isOnline={isOnline}
                  isInstalled={isInstalled}
                  canInstall={canInstall}
                  onInstall={promptInstall}
                />
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </AppShell>
    </BrowserRouter>
  );
}
