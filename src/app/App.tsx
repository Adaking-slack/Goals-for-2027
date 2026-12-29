import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './AppShell';
import { PRIMARY_NAV_ITEMS } from './navigation';
import { RouteStub } from '@/components/RouteStub';
import { usePwaStatus } from '@/hooks/usePwaStatus';
import { useTheme } from '@/hooks/useTheme';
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
          {PRIMARY_NAV_ITEMS.map((item) => (
            <Route key={item.id} path={item.path} element={<RouteStub item={item} />} />
          ))}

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
