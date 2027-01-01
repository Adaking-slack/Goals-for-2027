import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  CloudOff,
  Loader2,
  RefreshCw,
  UploadCloud,
} from 'lucide-react';
import { useAuth } from '@/sync/AuthContext';
import { syncEngine } from '@/sync/syncEngine';

interface SyncStatusPillProps {
  onOpenConflicts?: () => void;
  onOpenMigration?: () => void;
  compact?: boolean;
}

export function SyncStatusPill({
  onOpenConflicts,
  onOpenMigration,
  compact = false,
}: SyncStatusPillProps) {
  const { status: authStatus, syncSnapshot } = useAuth();

  if (authStatus !== 'signed-in') return null;

  const { status, pendingCount, conflictCount, migrationNeededCount } = syncSnapshot;

  let label = 'All changes saved';
  let toneClass = 'bg-white/75 text-text-secondary dark:bg-slate-900/70 dark:text-text-secondary';
  let icon = <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-success-text" strokeWidth={2} aria-hidden="true" />;
  let onClick: () => void = () => void syncEngine.syncNow();
  let title = 'Synced with LifeOS Cloud. Click to check for updates.';

  if (status === 'migrating') {
    label = 'Migrating…';
    toneClass = 'bg-accent-soft text-accent-text';
    icon = <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" strokeWidth={2} aria-hidden="true" />;
    title = 'Uploading existing local records to your cloud account.';
  } else if (status === 'conflict' || conflictCount > 0) {
    label = `${conflictCount} ${conflictCount === 1 ? 'conflict' : 'conflicts'}`;
    toneClass = 'bg-warning-bg text-warning-text';
    icon = <AlertTriangle className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />;
    onClick = () => onOpenConflicts?.();
    title = 'Two devices changed the same record. Click to review and choose which to keep.';
  } else if (migrationNeededCount > 0 && onOpenMigration) {
    label = `${migrationNeededCount} local to sync`;
    toneClass = 'bg-accent-soft text-accent-text';
    icon = <UploadCloud className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />;
    onClick = onOpenMigration;
    title = 'Existing local records found on this device. Click to migrate safely to the cloud.';
  } else if (status === 'offline') {
    label = pendingCount > 0 ? `Offline · ${pendingCount} queued` : 'Offline';
    toneClass = 'bg-warning-bg text-warning-text';
    icon = <CloudOff className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />;
    title = 'Changes are queued safely on this device and will upload automatically when back online.';
  } else if (status === 'syncing') {
    label = 'Syncing…';
    toneClass = 'bg-white/80 text-text-primary dark:bg-slate-900/75';
    icon = <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-accent-text" strokeWidth={2} aria-hidden="true" />;
  } else if (status === 'error') {
    label = 'Sync failed · Retry';
    toneClass = 'bg-danger-bg text-danger-text';
    icon = <RefreshCw className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />;
    title = syncSnapshot.error ?? 'Unable to reach cloud database. Click to retry.';
  } else if (status === 'pending' && pendingCount > 0) {
    label = `${pendingCount} waiting to sync`;
    toneClass = 'bg-white/80 text-text-primary dark:bg-slate-900/75';
    icon = <Cloud className="h-3.5 w-3.5 shrink-0 text-accent-text" strokeWidth={2} aria-hidden="true" />;
  }

  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-label={label}
      className={`pressable inline-flex min-h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-white/40 px-3 text-xs font-medium backdrop-blur-md dark:border-white/15 ${toneClass}`}
    >
      {icon}
      {compact ? (
        <span className="sr-only sm:not-sr-only">{label}</span>
      ) : (
        <span className="whitespace-nowrap">{label}</span>
      )}
    </button>
  );
}
