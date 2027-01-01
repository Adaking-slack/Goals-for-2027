import { lazy, Suspense, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './AppShell';
import { PRIMARY_NAV_ITEMS } from './navigation';
import { AuthGatePage } from '@/components/AuthGatePage';
import { RouteStub } from '@/components/RouteStub';
import { usePwaStatus } from '@/hooks/usePwaStatus';
import { useTheme } from '@/hooks/useTheme';
import { AuthProvider, useAuth } from '@/sync/AuthContext';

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
const AnnualGoalsDashboardPage = lazy(() =>
  import('@/modules/goals/AnnualGoalsDashboardPage').then((m) => ({
    default: m.AnnualGoalsDashboardPage,
  })),
);
const GoalsListPage = lazy(() =>
  import('@/modules/goals/goalsList/GoalsListPage').then((m) => ({
    default: m.GoalsListPage,
  })),
);
const GoalDetailPage = lazy(() =>
  import('@/modules/goals/detail/GoalDetailPage').then((m) => ({
    default: m.GoalDetailPage,
  })),
);
const MilestonesPage = lazy(() =>
  import('@/modules/goals/milestones/MilestonesPage').then((m) => ({
    default: m.MilestonesPage,
  })),
);
const ReviewsPage = lazy(() =>
  import('@/modules/goals/reviews/ReviewsPage').then((m) => ({
    default: m.ReviewsPage,
  })),
);
const MoodBoardCanvasPage = lazy(() =>
  import('@/modules/moodboard/MoodBoardCanvasPage').then((m) => ({
    default: m.MoodBoardCanvasPage,
  })),
);
const IncomeDashboardPage = lazy(() =>
  import('@/modules/income/IncomeDashboardPage').then((m) => ({
    default: m.IncomeDashboardPage,
  })),
);
const IncomeRecordsPage = lazy(() =>
  import('@/modules/income/records/IncomeRecordsPage').then((m) => ({
    default: m.IncomeRecordsPage,
  })),
);
const IncomeSourcesPage = lazy(() =>
  import('@/modules/income/sources/IncomeSourcesPage').then((m) => ({
    default: m.IncomeSourcesPage,
  })),
);
const IncomeTargetsPage = lazy(() =>
  import('@/modules/income/targets/IncomeTargetsPage').then((m) => ({
    default: m.IncomeTargetsPage,
  })),
);
const PaymentTrackerPage = lazy(() =>
  import('@/modules/income/payments/PaymentTrackerPage').then((m) => ({
    default: m.PaymentTrackerPage,
  })),
);
const HabitDashboardPage = lazy(() =>
  import('@/modules/habits/HabitDashboardPage').then((m) => ({
    default: m.HabitDashboardPage,
  })),
);
const MyHabitsPage = lazy(() =>
  import('@/modules/habits/list/MyHabitsPage').then((m) => ({
    default: m.MyHabitsPage,
  })),
);
const HabitDetailPage = lazy(() =>
  import('@/modules/habits/detail/HabitDetailPage').then((m) => ({
    default: m.HabitDetailPage,
  })),
);
const HabitCalendarPage = lazy(() =>
  import('@/modules/habits/calendar/HabitCalendarPage').then((m) => ({
    default: m.HabitCalendarPage,
  })),
);
const HabitAnalyticsPage = lazy(() =>
  import('@/modules/habits/analytics/HabitAnalyticsPage').then((m) => ({
    default: m.HabitAnalyticsPage,
  })),
);
const CareerDashboardPage = lazy(() =>
  import('@/modules/career/CareerDashboardPage').then((m) => ({
    default: m.CareerDashboardPage,
  })),
);
const ProfessionalDevelopmentPage = lazy(() =>
  import('@/modules/career/development/ProfessionalDevelopmentPage').then((m) => ({
    default: m.ProfessionalDevelopmentPage,
  })),
);
const JobApplicationsPage = lazy(() =>
  import('@/modules/career/applications/JobApplicationsPage').then((m) => ({
    default: m.JobApplicationsPage,
  })),
);
const AcademicsPage = lazy(() =>
  import('@/modules/career/academics/AcademicsPage').then((m) => ({
    default: m.AcademicsPage,
  })),
);
const CareerNotesPage = lazy(() =>
  import('@/modules/career/notes/CareerNotesPage').then((m) => ({
    default: m.CareerNotesPage,
  })),
);
const KnowledgeDashboardPage = lazy(() =>
  import('@/modules/knowledge/KnowledgeDashboardPage').then((m) => ({
    default: m.KnowledgeDashboardPage,
  })),
);
const JournalingPage = lazy(() =>
  import('@/modules/knowledge/journal/JournalingPage').then((m) => ({
    default: m.JournalingPage,
  })),
);
const RandomNotesPage = lazy(() =>
  import('@/modules/knowledge/notes/RandomNotesPage').then((m) => ({
    default: m.RandomNotesPage,
  })),
);
const BooksReadPage = lazy(() =>
  import('@/modules/knowledge/books/BooksReadPage').then((m) => ({
    default: m.BooksReadPage,
  })),
);
const HomeDashboardPage = lazy(() =>
  import('@/modules/home/HomeDashboardPage').then((m) => ({
    default: m.HomeDashboardPage,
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

function AuthenticatedLifeOS() {
  const { status: authStatus } = useAuth();
  const [allowLocalPreview, setAllowLocalPreview] = useState(false);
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

  if (authStatus === 'loading') {
    return (
      <main className="flex min-h-dvh items-center justify-center p-6">
        <div className="card-surface rounded-3xl px-6 py-4 text-sm font-medium text-text-secondary">
          Loading LifeOS…
        </div>
      </main>
    );
  }

  if (
    authStatus === 'signed-out' ||
    authStatus === 'password-recovery' ||
    (authStatus === 'unconfigured' && !allowLocalPreview)
  ) {
    return (
      <AuthGatePage
        onContinueLocal={
          authStatus === 'unconfigured' ? () => setAllowLocalPreview(true) : undefined
        }
      />
    );
  }

  const otherPrimaryItems = PRIMARY_NAV_ITEMS.filter(
    (item) =>
      item.id !== 'home' &&
      item.id !== 'content-workspace' &&
      item.id !== 'goals-2027' &&
      item.id !== 'mood-board' &&
      item.id !== 'income' &&
      item.id !== 'habits-tracker' &&
      item.id !== 'career-academics' &&
      item.id !== 'personal-knowledge',
  );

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
            <Route path="/" element={<HomeDashboardPage />} />
            {otherPrimaryItems.map((item) => (
              <Route key={item.id} path={item.path} element={<RouteStub item={item} />} />
            ))}

            {/* Personal Knowledge parent + 3 nested dropdown subsections */}
            <Route path="/knowledge">
              <Route index element={<KnowledgeDashboardPage />} />
              <Route path="journal" element={<JournalingPage />} />
              <Route path="notes" element={<RandomNotesPage />} />
              <Route path="books" element={<BooksReadPage />} />
            </Route>

            {/* Career & Academics parent + 4 nested dropdown subsections */}
            <Route path="/career">
              <Route index element={<CareerDashboardPage />} />
              <Route path="development" element={<ProfessionalDevelopmentPage />} />
              <Route path="applications" element={<JobApplicationsPage />} />
              <Route path="academics" element={<AcademicsPage />} />
              <Route path="notes" element={<CareerNotesPage />} />
            </Route>

            {/* Habits Tracker (internal tab navigation — no sidebar dropdown) */}
            <Route path="/habits">
              <Route index element={<HabitDashboardPage />} />
              <Route path="list" element={<MyHabitsPage />} />
              <Route path="calendar" element={<HabitCalendarPage />} />
              <Route path="analytics" element={<HabitAnalyticsPage />} />
              <Route path=":habitId" element={<HabitDetailPage />} />
            </Route>

            {/* Income & Financial Tracking (internal tab navigation — no sidebar dropdown) */}
            <Route path="/income">
              <Route index element={<IncomeDashboardPage />} />
              <Route path="records" element={<IncomeRecordsPage />} />
              <Route path="sources" element={<IncomeSourcesPage />} />
              <Route path="targets" element={<IncomeTargetsPage />} />
              <Route path="payments" element={<PaymentTrackerPage />} />
            </Route>

            {/* Single Central Mood Board Canvas (no sidebar dropdown, no multi-board UI) */}
            <Route path="/mood-board">
              <Route index element={<MoodBoardCanvasPage />} />
              <Route path="*" element={<Navigate to="/mood-board" replace />} />
            </Route>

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

            {/* Annual Goals & Objectives (internal tab navigation — no sidebar dropdown) */}
            <Route path="/goals">
              <Route index element={<AnnualGoalsDashboardPage />} />
              <Route path="list" element={<GoalsListPage />} />
              <Route path="milestones" element={<MilestonesPage />} />
              <Route path="reviews" element={<ReviewsPage />} />
              <Route path=":goalId" element={<GoalDetailPage />} />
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

export function App() {
  return (
    <AuthProvider>
      <AuthenticatedLifeOS />
    </AuthProvider>
  );
}
