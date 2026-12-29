import { CheckCircle2, RefreshCw, X } from 'lucide-react';

interface PwaUpdateBannerProps {
  offlineReady: boolean;
  needRefresh: boolean;
  onUpdate: () => void;
  onDismiss: () => void;
}

export function PwaUpdateBanner({
  offlineReady,
  needRefresh,
  onUpdate,
  onDismiss,
}: PwaUpdateBannerProps) {
  if (!offlineReady && !needRefresh) {
    return <div role="status" aria-live="polite" className="sr-only" />;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="float-surface fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-md items-center gap-3 rounded-2xl p-3.5 md:inset-x-auto md:end-6 md:bottom-6"
    >
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent-text">
        {needRefresh ? (
          <RefreshCw className="h-4.5 w-4.5" strokeWidth={1.75} aria-hidden="true" />
        ) : (
          <CheckCircle2 className="h-4.5 w-4.5" strokeWidth={1.75} aria-hidden="true" />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-text-primary">
          {needRefresh ? 'Update available' : 'Ready for offline use'}
        </p>
        <p className="text-xs text-text-secondary">
          {needRefresh
            ? 'Reload to apply the latest version of LifeOS.'
            : 'LifeOS is cached on this device.'}
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        {needRefresh ? (
          <button
            type="button"
            onClick={onUpdate}
            className="pressable min-h-9 cursor-pointer rounded-xl bg-accent px-3 py-1.5 text-xs font-semibold text-accent-ink hover:bg-accent-hover whitespace-nowrap"
          >
            Reload
          </button>
        ) : null}
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="pressable inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-text-secondary hover:bg-subtle hover:text-text-primary"
        >
          <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
