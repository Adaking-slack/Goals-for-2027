import { useEffect, useState, type FormEvent } from 'react';
import { ModalShell } from '../components/ModalShell';
import { IDEA_STATUS_LABELS } from '../constants';
import type { ContentItem, ContentReference } from '../types';

interface LinkReferenceModalProps {
  open: boolean;
  onClose: () => void;
  reference: ContentReference | null;
  contentItems: ContentItem[];
  onSaveLinks: (referenceId: string, linkedContentIds: string[]) => Promise<void>;
}

export function LinkReferenceModal({
  open,
  onClose,
  reference,
  contentItems,
  onSaveLinks,
}: LinkReferenceModalProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open || !reference) return;
    setSelectedIds(reference.linkedContentIds);
  }, [open, reference]);

  const toggleId = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!reference) return;
    setBusy(true);
    try {
      await onSaveLinks(reference.id, selectedIds);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const activeItems = contentItems.filter((item) => !item.archivedAt);

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Link to content items"
      description={
        reference
          ? `Attach "${reference.title}" to existing ideas or production items.`
          : undefined
      }
      maxWidthClass="max-w-lg"
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4">
        {activeItems.length === 0 ? (
          <p className="rounded-xl bg-subtle p-4 text-sm text-text-secondary">
            No content ideas or items exist yet. You can convert this reference directly into a new
            idea instead.
          </p>
        ) : (
          <ul className="flex max-h-72 flex-col gap-1.5 overflow-y-auto overscroll-contain rounded-2xl border border-border-subtle bg-subtle p-2.5">
            {activeItems.map((item) => {
              const checked = selectedIds.includes(item.id);
              return (
                <li key={item.id}>
                  <label className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-surface">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleId(item.id)}
                      className="h-4 w-4 rounded accent-[var(--accent-solid)]"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-text-primary">{item.title}</p>
                      <p className="text-xs text-text-secondary">
                        {IDEA_STATUS_LABELS[item.ideaStatus]}
                        {item.platform ? ` · ${item.platform}` : ''}
                      </p>
                    </div>
                  </label>
                </li>
              );
            })}
          </ul>
        )}

        <div className="flex flex-wrap justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="pressable min-h-10 cursor-pointer rounded-xl border border-border-strong bg-subtle px-4 text-sm font-medium text-text-primary hover:bg-accent-soft"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy || activeItems.length === 0}
            className="pressable min-h-10 cursor-pointer rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? 'Saving…' : 'Save links'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
