import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Loader2,
  UploadCloud,
} from 'lucide-react';
import { downloadBackupFile, exportDatabaseBackup } from '@/db/backup';
import { ModalShell } from '@/modules/content/components/ModalShell';
import { useAuth } from '@/sync/AuthContext';
import { inspectLocalMigrationCandidates } from '@/sync/migration';
import { syncEngine } from '@/sync/syncEngine';
import type { MigrationModuleSummary, MigrationReport } from '@/sync/types';

interface MigrationModalProps {
  open: boolean;
  onClose: () => void;
}

export function MigrationModal({ open, onClose }: MigrationModalProps) {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [candidates, setCandidates] = useState<{
    totalCount: number;
    byModule: MigrationModuleSummary[];
  }>({ totalCount: 0, byModule: [] });
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number; module: string } | null>(
    null,
  );
  const [report, setReport] = useState<MigrationReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [backedUp, setBackedUp] = useState(false);

  useEffect(() => {
    if (!open || !user) return;
    setLoading(true);
    setError(null);
    setReport(null);
    void inspectLocalMigrationCandidates(user.id)
      .then(setCandidates)
      .catch(() => setError('Unable to scan local records.'))
      .finally(() => setLoading(false));
  }, [open, user]);

  const handleBackup = async () => {
    setError(null);
    try {
      const backup = await exportDatabaseBackup();
      downloadBackupFile(backup);
      setBackedUp(true);
    } catch {
      setError('Unable to generate backup file. Try again.');
    }
  };

  const handleMigrate = async () => {
    setRunning(true);
    setError(null);
    setProgress({ done: 0, total: candidates.totalCount, module: 'Preparing…' });
    try {
      const result = await syncEngine.runMigration((done, total, currentModule) => {
        setProgress({ done, total, module: currentModule });
      });
      setReport(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Migration failed. Your local records are intact.');
    } finally {
      setRunning(false);
    }
  };

  const pct =
    progress && progress.total > 0
      ? Math.min(100, Math.round((progress.done / progress.total) * 100))
      : 0;

  return (
    <ModalShell
      open={open}
      title="Migrate Local Records to Cloud"
      description="Safely upload records already saved on this device without overwriting newer cloud data."
      onClose={() => {
        if (!running) onClose();
      }}
    >
      <div className="flex flex-col gap-4">
        {loading ? (
          <div className="flex items-center gap-2 rounded-2xl bg-subtle p-4 text-sm text-text-secondary">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Scanning local database…
          </div>
        ) : report ? (
          <div className="flex flex-col gap-3">
            <div className="flex items-start gap-2.5 rounded-2xl bg-success-bg p-4 text-sm text-success-text">
              <CheckCircle2 className="mt-0.5 h-4.5 w-4.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <div className="flex flex-col gap-1">
                <p className="font-semibold">Migration complete</p>
                <p className="tabular-nums text-xs">
                  {report.uploaded} uploaded · {report.mediaUploaded} images uploaded ·{' '}
                  {report.skippedIdentical} already synced · {report.skippedOlderThanCloud} kept
                  newer cloud version
                </p>
              </div>
            </div>

            {report.failed.length > 0 ? (
              <div className="flex flex-col gap-2 rounded-2xl bg-warning-bg p-4 text-xs text-warning-text">
                <p className="inline-flex items-center gap-1.5 font-semibold">
                  <AlertTriangle className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  {report.failed.length} record(s) need attention (preserved locally):
                </p>
                <ul className="max-h-36 list-disc space-y-1 overflow-y-auto ps-5">
                  {report.failed.map((f, idx) => (
                    <li key={`${f.tableName}-${f.recordId}-${idx}`}>
                      <strong>{f.tableName}</strong> ({f.recordId}): {f.reason}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <button
              type="button"
              onClick={onClose}
              className="pressable min-h-11 cursor-pointer rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover"
            >
              Done
            </button>
          </div>
        ) : (
          <>
            {candidates.totalCount === 0 ? (
              <p className="rounded-2xl bg-subtle p-4 text-sm text-text-secondary">
                All local records on this device are already synced with your cloud account.
              </p>
            ) : (
              <div className="flex flex-col gap-2.5">
                <p className="text-sm text-text-secondary">
                  Found <strong className="tabular-nums text-text-primary">{candidates.totalCount}</strong>{' '}
                  local records waiting to sync. Existing local data will{' '}
                  <strong className="text-text-primary">not</strong> be deleted.
                </p>
                <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {candidates.byModule.map((m) => (
                    <li
                      key={m.module}
                      className="flex items-center justify-between rounded-xl bg-subtle px-3 py-2 text-xs"
                    >
                      <span className="truncate font-medium text-text-primary">{m.module}</span>
                      <span className="tabular-nums ms-2 rounded-full bg-surface px-2 py-0.5 font-semibold text-accent-text">
                        {m.localCount}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {running && progress ? (
              <div className="flex flex-col gap-1.5">
                <div className="flex justify-between text-xs text-text-secondary">
                  <span>{progress.module}</span>
                  <span className="tabular-nums">
                    {progress.done} / {progress.total} ({pct}%)
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-subtle">
                  <div
                    className="h-full rounded-full bg-accent transition-[width] duration-200"
                    style={{ width: `${Math.max(4, pct)}%` }}
                  />
                </div>
              </div>
            ) : null}

            {error ? (
              <p role="alert" className="rounded-xl bg-danger-bg px-3.5 py-2.5 text-sm text-danger-text">
                {error}
              </p>
            ) : null}

            <div className="flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                disabled={running}
                onClick={() => void handleBackup()}
                className="pressable inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-border-strong bg-subtle px-4 text-sm font-semibold text-text-primary hover:bg-accent-soft disabled:opacity-60"
              >
                <Download className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                {backedUp ? 'Backup saved' : 'Download backup first'}
              </button>

              {candidates.totalCount > 0 ? (
                <button
                  type="button"
                  disabled={running}
                  onClick={() => void handleMigrate()}
                  className="pressable inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60"
                >
                  {running ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <UploadCloud className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  )}
                  {running ? 'Migrating…' : 'Migrate to cloud'}
                </button>
              ) : null}
            </div>
          </>
        )}
      </div>
    </ModalShell>
  );
}
