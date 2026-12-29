import { ModalShell } from './ModalShell';

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel: string;
  busy?: boolean;
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel,
  busy = false,
}: ConfirmDialogProps) {
  return (
    <ModalShell open={open} onClose={onClose} title={title} maxWidthClass="max-w-md">
      <div className="flex flex-col gap-5">
        <p className="text-sm leading-relaxed text-text-secondary">{description}</p>
        <div className="flex flex-wrap justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="pressable min-h-10 cursor-pointer rounded-xl border border-border-strong bg-subtle px-4 py-2 text-sm font-medium text-text-primary hover:bg-accent-soft disabled:cursor-not-allowed disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="pressable min-h-10 cursor-pointer rounded-xl bg-danger-solid px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </ModalShell>
  );
}
