import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './AppShell';
import { CONTENT_SUB_ITEMS, PRIMARY_NAV_ITEMS } from './navigation';
import { RouteStub } from '@/components/RouteStub';
import { usePwaStatus } from '@/hooks/usePwaStatus';
import { useTheme } from '@/hooks/useTheme';
import { ContentDashboardPage } from '@/modules/content/ContentDashboardPage';
import { ContentSectionStub } from '@/modules/content/ContentSectionStub';
import { ContentIdeasBankPage } from '@/modules/content/ideas/ContentIdeasBankPage';
import { ReferenceLibraryPage } from '@/modules/content/references/ReferenceLibraryPage';
import { SettingsPage } from '@/modules/settings/SettingsPage';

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
  const remainingContentSubs = CONTENT_SUB_ITEMS.filter(
    (sub) => sub.id !== 'content-ideas' && sub.id !== 'content-references',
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
        <Routes>
          {otherPrimaryItems.map((item) => (
            <Route key={item.id} path={item.path} element={<RouteStub item={item} />} />
          ))}

          {/* Content Creation Workspace parent + 6 nested subsections */}
          <Route path="/content">
            <Route index element={<ContentDashboardPage />} />
            <Route path="ideas" element={<ContentIdeasBankPage />} />
            <Route path="references" element={<ReferenceLibraryPage />} />
            {remainingContentSubs.map((sub) => (
              <Route
                key={sub.id}
                path={sub.path.replace('/content/', '')}
                element={<ContentSectionStub item={sub} />}
              />
            ))}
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
      </AppShell>
    </BrowserRouter>
  );
}
