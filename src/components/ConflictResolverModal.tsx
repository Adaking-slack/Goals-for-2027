import { useEffect, useState } from 'react';
import { AlertTriangle, Copy, Loader2 } from 'lucide-react';
import { ModalShell } from '@/modules/content/components/ModalShell';
import { syncEngine } from '@/sync/syncEngine';
import type { SyncConflictRecord } from '@/sync/types';

interface ConflictResolverModalProps {
  open: boolean;
  onClose: () => void;
}

function summarizeRecord(payload: Record<string, unknown> | null, deleted: boolean): string {
  if (deleted) return 'Deleted';
  if (!payload) return 'No data';
  const title =
    typeof payload.title === 'string'
      ? payload.title
      : typeof payload.name === 'string'
        ? payload.name
        : typeof payload.description === 'string'
          ? payload.description.slice(0, 80)
          : '';
  const updated =
    typeof payload.updatedAt === 'string'
      ? new Date(payload.updatedAt).toLocaleString()
      : 'Timestamp unavailable';
  const status = typeof payload.status === 'string' ? ` · Status: ${payload.status}` : '';
  return `${title ? `${title}\n` : ''}Updated: ${updated}${status}`;
}

export function ConflictResolverModal({ open, onClose }: ConflictResolverModalProps) {
  const [conflicts, setConflicts] = useState<SyncConflictRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setConflicts(await syncEngine.getOpenConflicts());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) void load();
  }, [open]);

  const handleResolve = async (
    id: string,
    choice: 'local' | 'cloud' | 'duplicate',
  ) => {
    setBusyId(id);
    setError(null);
    try {
      await syncEngine.resolveConflict(id, choice);
      const next = await syncEngine.getOpenConflicts();
      setConflicts(next);
      if (next.length === 0) onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to resolve conflict. Try again.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <ModalShell
      open={open}
      title="Resolve Sync Conflicts"
      description="Both this device and another device edited these records before syncing. Nothing was silently overwritten."
      onClose={onClose}
    >
      <div className="flex flex-col gap-4">
        {loading ? (
          <div className="flex items-center gap-2 rounded-2xl bg-subtle p-4 text-sm text-text-secondary">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Loading conflicts…
          </div>
        ) : conflicts.length === 0 ? (
          <p className="rounded-2xl bg-subtle p-4 text-sm text-text-secondary">
            No unresolved conflicts remain.
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {conflicts.map((conflict) => {
              const isBusy = busyId === conflict.id;
              return (
                <li
                  key={conflict.id}
                  className="flex flex-col gap-3 rounded-2xl border border-warning-text/25 bg-subtle p-4"
                >
                  <div className="flex items-center gap-2 text-xs font-semibold text-warning-text">
                    <AlertTriangle className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span>
                      {conflict.tableName} · {conflict.recordId}
                    </span>
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <div className="rounded-xl bg-surface p-3 text-xs">
                      <p className="font-semibold text-text-primary">This device</p>
                      <p className="mt-1 whitespace-pre-line text-text-secondary">
                        {summarizeRecord(conflict.localPayload, conflict.localDeleted)}
                      </p>
                    </div>
                    <div className="rounded-xl bg-surface p-3 text-xs">
                      <p className="font-semibold text-text-primary">Cloud version</p>
                      <p className="mt-1 whitespace-pre-line text-text-secondary">
                        {summarizeRecord(conflict.cloudPayload, conflict.cloudDeleted)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleResolve(conflict.id, 'local')}
                      className="pressable min-h-9 cursor-pointer rounded-xl bg-accent px-3 text-xs font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60"
                    >
                      Keep this device
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleResolve(conflict.id, 'cloud')}
                      className="pressable min-h-9 cursor-pointer rounded-xl border border-border-strong bg-surface px-3 text-xs font-semibold text-text-primary hover:bg-accent-soft disabled:opacity-60"
                    >
                      Keep cloud
                    </button>
                    {!conflict.localDeleted &&
                    conflict.localPayload &&
                    conflict.tableName !== 'appSettings' &&
                    conflict.tableName !== 'weeklyPlans' ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleResolve(conflict.id, 'duplicate')}
                        className="pressable inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-border-strong bg-surface px-3 text-xs font-semibold text-text-primary hover:bg-accent-soft disabled:opacity-60"
                      >
                        <Copy className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                        Keep both
                      </button>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {error ? (
          <p role="alert" className="text-sm font-medium text-danger-text">
            {error}
          </p>
        ) : null}
      </div>
    </ModalShell>
  );
}
