import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Cloud,
  Database,
  Download,
  LogOut,
  Moon,
  RefreshCw,
  Smartphone,
  Sun,
  Upload,
  UploadCloud,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { ConflictResolverModal } from '@/components/ConflictResolverModal';
import { MigrationModal } from '@/components/MigrationModal';
import { useAuth } from '@/sync/AuthContext';
import { syncEngine } from '@/sync/syncEngine';
import {
  downloadBackupFile,
  exportDatabaseBackup,
  getStorageStats,
  parseBackupFile,
  restoreDatabaseBackup,
  type BackupStats,
} from '@/db/backup';
import type { BackupMetadata } from '@/db/database';
import type { ThemeMode } from '@/lib/theme';

interface SettingsPageProps {
  theme: ThemeMode;
  onSetTheme: (theme: ThemeMode) => void;
  isOnline: boolean;
  isInstalled: boolean;
  canInstall: boolean;
  onInstall: () => Promise<'accepted' | 'dismissed' | 'unavailable'>;
}

interface FeedbackMessage {
  kind: 'success' | 'error';
  text: string;
}

export function SettingsPage({
  theme,
  onSetTheme,
  isOnline,
  isInstalled,
  canInstall,
  onInstall,
}: SettingsPageProps) {
  const { status: authStatus, user, syncSnapshot, signOut } = useAuth();
  const [migrationOpen, setMigrationOpen] = useState(false);
  const [conflictsOpen, setConflictsOpen] = useState(false);
  const [stats, setStats] = useState<BackupStats | null>(null);
  const [feedback, setFeedback] = useState<FeedbackMessage | null>(null);
  const [pendingBackup, setPendingBackup] = useState<{
    backup: BackupMetadata;
    fileName: string;
    recordCount: number;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const refreshStats = useCallback(async () => {
    try {
      const next = await getStorageStats();
      setStats(next);
    } catch {
      setStats(null);
    }
  }, []);

  useEffect(() => {
    void refreshStats();
  }, [refreshStats]);

  const handleExport = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      const backup = await exportDatabaseBackup();
      downloadBackupFile(backup);
      setFeedback({
        kind: 'success',
        text: 'Backup downloaded as a JSON file.',
      });
    } catch {
      setFeedback({
        kind: 'error',
        text: 'Unable to export backup. Check available storage and try again.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setFeedback(null);
    try {
      const rawText = await file.text();
      const backup = parseBackupFile(rawText);
      const recordCount = Object.values(backup.tables).reduce(
        (sum, rows) => sum + (Array.isArray(rows) ? rows.length : 0),
        0,
      );
      setPendingBackup({
        backup,
        fileName: file.name,
        recordCount,
      });
    } catch (error) {
      setPendingBackup(null);
      setFeedback({
        kind: 'error',
        text:
          error instanceof Error
            ? error.message
            : 'Unable to read this backup file. Choose a valid LifeOS JSON export.',
      });
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingBackup) return;
    setBusy(true);
    setFeedback(null);
    try {
      const { restoredRecords } = await restoreDatabaseBackup(pendingBackup.backup);
      await refreshStats();
      setPendingBackup(null);
      setFeedback({
        kind: 'success',
        text: `Backup restored (${restoredRecords} ${restoredRecords === 1 ? 'record' : 'records'}).`,
      });
    } catch {
      setFeedback({
        kind: 'error',
        text: 'Unable to restore backup. Keep your current file and try again.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleInstallClick = async () => {
    const outcome = await onInstall();
    if (outcome === 'accepted') {
      setFeedback({
        kind: 'success',
        text: 'LifeOS installation started.',
      });
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-balance text-2xl font-semibold tracking-tight text-text-primary sm:text-3xl">
          Settings
        </h1>
        <p className="text-pretty text-base text-text-secondary">
          Manage your cloud account, cross-device sync, appearance, and backups.
        </p>
      </header>

      {/* Cloud Account & Synchronisation */}
      <section aria-labelledby="cloud-sync-heading" className="card-surface rounded-2xl p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h2
              id="cloud-sync-heading"
              className="inline-flex items-center gap-2 text-base font-semibold text-text-primary"
            >
              <Cloud className="h-4.5 w-4.5 text-accent-text" strokeWidth={1.75} aria-hidden="true" />
              Cloud account & sync
            </h2>
            <p className="text-sm text-text-secondary">
              {authStatus === 'signed-in' && user
                ? `Signed in as ${user.email ?? 'your account'}`
                : 'Cloud backend is not configured yet. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to enable cross-device sync.'}
            </p>
          </div>
          {authStatus === 'signed-in' ? (
            <button
              type="button"
              onClick={() => void signOut()}
              className="pressable inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-border-strong bg-subtle px-3.5 text-xs font-semibold text-text-primary hover:bg-danger-bg hover:text-danger-text"
            >
              <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              Sign out
            </button>
          ) : null}
        </div>

        {authStatus === 'signed-in' ? (
          <div className="mt-4 flex flex-col gap-3">
            <dl className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl bg-subtle px-3.5 py-2.5">
                <dt className="text-[11px] font-medium text-text-muted">Sync status</dt>
                <dd className="text-sm font-semibold capitalize text-text-primary">
                  {syncSnapshot.status === 'saved' ? 'All changes saved' : syncSnapshot.status}
                </dd>
              </div>
              <div className="rounded-xl bg-subtle px-3.5 py-2.5">
                <dt className="text-[11px] font-medium text-text-muted">Pending changes</dt>
                <dd className="tabular-nums text-sm font-semibold text-text-primary">
                  {syncSnapshot.pendingCount}
                </dd>
              </div>
              <div className="rounded-xl bg-subtle px-3.5 py-2.5">
                <dt className="text-[11px] font-medium text-text-muted">Last synced</dt>
                <dd className="tabular-nums text-sm font-semibold text-text-primary">
                  {syncSnapshot.lastSyncedAt
                    ? new Date(syncSnapshot.lastSyncedAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : 'Not yet'}
                </dd>
              </div>
            </dl>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void syncEngine.syncNow()}
                className="pressable inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-3.5 text-xs font-semibold text-accent-ink hover:bg-accent-hover"
              >
                <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                Sync now
              </button>
              <button
                type="button"
                onClick={() => setMigrationOpen(true)}
                className="pressable inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-border-strong bg-subtle px-3.5 text-xs font-semibold text-text-primary hover:bg-accent-soft"
              >
                <UploadCloud className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                {syncSnapshot.migrationNeededCount > 0
                  ? `Migrate local records (${syncSnapshot.migrationNeededCount})`
                  : 'Check local migration'}
              </button>
              {syncSnapshot.conflictCount > 0 ? (
                <button
                  type="button"
                  onClick={() => setConflictsOpen(true)}
                  className="pressable inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-warning-bg px-3.5 text-xs font-semibold text-warning-text"
                >
                  <AlertTriangle className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  Resolve conflicts ({syncSnapshot.conflictCount})
                </button>
              ) : null}
            </div>

            <MigrationModal open={migrationOpen} onClose={() => setMigrationOpen(false)} />
            <ConflictResolverModal open={conflictsOpen} onClose={() => setConflictsOpen(false)} />
          </div>
        ) : null}
      </section>

      {/* Appearance */}
      <section aria-labelledby="appearance-heading" className="card-surface rounded-2xl p-6">
        <div className="flex flex-col gap-1">
          <h2 id="appearance-heading" className="text-base font-semibold text-text-primary">
            Appearance
          </h2>
          <p className="text-sm text-text-secondary">
            Choose the theme used across desktop and mobile.
          </p>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3" role="radiogroup" aria-label="Theme">
          <button
            type="button"
            role="radio"
            aria-checked={theme === 'light'}
            onClick={() => onSetTheme('light')}
            className={`pressable flex min-h-12 cursor-pointer items-center justify-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium ${
              theme === 'light'
                ? 'border-accent bg-accent-soft text-accent-text'
                : 'border-border-subtle bg-subtle text-text-secondary hover:bg-accent-soft hover:text-text-primary'
            }`}
          >
            <Sun className="h-4.5 w-4.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Light</span>
          </button>

          <button
            type="button"
            role="radio"
            aria-checked={theme === 'dark'}
            onClick={() => onSetTheme('dark')}
            className={`pressable flex min-h-12 cursor-pointer items-center justify-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium ${
              theme === 'dark'
                ? 'border-accent bg-accent-soft text-accent-text'
                : 'border-border-subtle bg-subtle text-text-secondary hover:bg-accent-soft hover:text-text-primary'
            }`}
          >
            <Moon className="h-4.5 w-4.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Dark</span>
          </button>
        </div>
      </section>

      {/* PWA Status */}
      <section aria-labelledby="pwa-heading" className="card-surface rounded-2xl p-6">
        <div className="flex flex-col gap-1">
          <h2 id="pwa-heading" className="text-base font-semibold text-text-primary">
            App installation and offline status
          </h2>
          <p className="text-sm text-text-secondary">
            Install LifeOS on your phone or computer to open it like a native app.
          </p>
        </div>

        <dl className="mt-5 grid gap-3 sm:grid-cols-2">
          <div className="flex items-center gap-3 rounded-xl bg-subtle px-4 py-3">
            {isOnline ? (
              <Wifi className="h-4.5 w-4.5 text-success-text" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <WifiOff className="h-4.5 w-4.5 text-warning-text" strokeWidth={1.75} aria-hidden="true" />
            )}
            <div>
              <dt className="text-xs font-medium text-text-muted">Network</dt>
              <dd className="text-sm font-semibold text-text-primary">
                {isOnline ? 'Connected' : 'Offline'}
              </dd>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl bg-subtle px-4 py-3">
            <Smartphone
              className="h-4.5 w-4.5 text-accent-text"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <div>
              <dt className="text-xs font-medium text-text-muted">Display mode</dt>
              <dd className="text-sm font-semibold text-text-primary">
                {isInstalled ? 'Installed app' : 'Web browser'}
              </dd>
            </div>
          </div>
        </dl>

        <div className="mt-5">
          {canInstall ? (
            <button
              type="button"
              onClick={handleInstallClick}
              className="pressable inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink hover:bg-accent-hover"
            >
              <Download className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              Install LifeOS
            </button>
          ) : isInstalled ? (
            <p className="text-sm text-text-secondary">
              LifeOS is already installed on this device.
            </p>
          ) : (
            <p className="text-sm text-text-secondary">
              To install manually, open your browser menu and select{' '}
              <span className="font-medium text-text-primary">Install app</span> or{' '}
              <span className="font-medium text-text-primary">Add to Home Screen</span>.
            </p>
          )}
        </div>
      </section>

      {/* Local Data & Backup */}
      <section aria-labelledby="data-heading" className="card-surface rounded-2xl p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h2 id="data-heading" className="text-base font-semibold text-text-primary">
              Local data and backups
            </h2>
            <p className="text-sm text-text-secondary">
              Data is stored on this device in IndexedDB so it stays available offline. Cloud sync
              can be connected to this layer later without rebuilding modules.
            </p>
          </div>
          <div className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-subtle text-text-primary sm:flex">
            <Database className="h-4.5 w-4.5" strokeWidth={1.75} aria-hidden="true" />
          </div>
        </div>

        <dl className="mt-5 grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-subtle px-4 py-3">
            <dt className="text-xs font-medium text-text-muted">Tables</dt>
            <dd className="tabular-nums text-lg font-semibold text-text-primary">
              {stats ? stats.tableCount : '—'}
            </dd>
          </div>
          <div className="rounded-xl bg-subtle px-4 py-3">
            <dt className="text-xs font-medium text-text-muted">Stored records</dt>
            <dd className="tabular-nums text-lg font-semibold text-text-primary">
              {stats ? stats.recordCount : '—'}
            </dd>
          </div>
        </dl>

        <div className="mt-5 flex flex-wrap gap-3">
          <button
            type="button"
            disabled={busy}
            onClick={handleExport}
            className="pressable inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-border-strong bg-surface px-4 py-2.5 text-sm font-medium text-text-primary hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Download className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            Export backup
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => fileInputRef.current?.click()}
            className="pressable inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-border-strong bg-surface px-4 py-2.5 text-sm font-medium text-text-primary hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Upload className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            Import backup
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileChange}
            className="sr-only"
            aria-label="Choose LifeOS backup JSON file"
          />
        </div>

        {/* Explicit confirmation before overwriting local IndexedDB records */}
        {pendingBackup ? (
          <div
            role="region"
            aria-label="Confirm backup restore"
            className="mt-5 rounded-2xl border border-danger-text/30 bg-danger-bg p-4"
          >
            <p className="text-sm font-semibold text-danger-text">Replace local data with backup?</p>
            <p className="mt-1 text-sm text-text-primary">
              <span className="font-medium">{pendingBackup.fileName}</span> contains{' '}
              <span className="tabular-nums font-medium">{pendingBackup.recordCount}</span>{' '}
              {pendingBackup.recordCount === 1 ? 'record' : 'records'}. Existing records in matching
              tables will be replaced.
            </p>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={handleConfirmRestore}
                className="pressable min-h-10 cursor-pointer rounded-xl bg-danger-solid px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Restore backup
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setPendingBackup(null)}
                className="pressable min-h-10 cursor-pointer rounded-xl border border-border-strong bg-surface px-4 py-2 text-sm font-medium text-text-primary hover:bg-subtle"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : null}

        {feedback ? (
          <div
            role={feedback.kind === 'error' ? 'alert' : 'status'}
            aria-live={feedback.kind === 'error' ? 'assertive' : 'polite'}
            className={`mt-4 flex items-start gap-2.5 rounded-xl px-4 py-3 text-sm ${
              feedback.kind === 'error'
                ? 'bg-danger-bg text-danger-text'
                : 'bg-success-bg text-success-text'
            }`}
          >
            {feedback.kind === 'error' ? (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            )}
            <span>{feedback.text}</span>
          </div>
        ) : (
          <div role="status" aria-live="polite" className="sr-only" />
        )}
      </section>
    </div>
  );
}
