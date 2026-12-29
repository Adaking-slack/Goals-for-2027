import { useState, type FormEvent } from 'react';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { ConfirmDialog } from './ConfirmDialog';
import { ModalShell } from './ModalShell';

interface TaxonomyItem {
  id: string;
  name: string;
}

interface TaxonomyManagerModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description: string;
  singularLabel: string;
  items: TaxonomyItem[];
  onCreate: (name: string) => Promise<void>;
  onRename: (id: string, name: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export function TaxonomyManagerModal({
  open,
  onClose,
  title,
  description,
  singularLabel,
  items,
  onCreate,
  onRename,
  onDelete,
}: TaxonomyManagerModalProps) {
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [pendingDelete, setPendingDelete] = useState<TaxonomyItem | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleAdd = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) {
      setError(`Enter a ${singularLabel.toLowerCase()} name.`);
      return;
    }
    if (items.some((item) => item.name.toLowerCase() === trimmed.toLowerCase())) {
      setError(`That ${singularLabel.toLowerCase()} already exists.`);
      return;
    }

    setBusy(true);
    setError(null);
    try {
      await onCreate(trimmed);
      setNewName('');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveRename = async (id: string) => {
    const trimmed = editingName.trim();
    if (!trimmed) {
      setError(`Enter a ${singularLabel.toLowerCase()} name.`);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onRename(id, trimmed);
      setEditingId(null);
      setEditingName('');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setBusy(true);
    try {
      await onDelete(pendingDelete.id);
      setPendingDelete(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <ModalShell open={open} onClose={onClose} title={title} description={description} maxWidthClass="max-w-lg">
        <div className="flex flex-col gap-5">
          <form onSubmit={(e) => void handleAdd(e)} className="flex gap-2">
            <label htmlFor="new-taxonomy-input" className="sr-only">
              New {singularLabel}
            </label>
            <input
              id="new-taxonomy-input"
              type="text"
              value={newName}
              onChange={(e) => {
                setNewName(e.target.value);
                if (error) setError(null);
              }}
              placeholder={`Add a ${singularLabel.toLowerCase()}…`}
              className="min-h-11 min-w-0 flex-1 rounded-xl border border-border-strong bg-surface px-3.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
            />
            <button
              type="submit"
              disabled={busy}
              className="pressable inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Plus className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
              Add
            </button>
          </form>

          {error ? (
            <p role="alert" className="text-xs font-medium text-danger-text">
              {error}
            </p>
          ) : null}

          {items.length === 0 ? (
            <p className="rounded-xl bg-subtle px-4 py-4 text-sm text-text-secondary">
              No {singularLabel.toLowerCase()} items yet. Add one above.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {items.map((item) => {
                const isEditing = editingId === item.id;
                return (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-subtle px-3 py-2"
                  >
                    {isEditing ? (
                      <div className="flex min-w-0 flex-1 items-center gap-2">
                        <input
                          type="text"
                          value={editingName}
                          onChange={(e) => setEditingName(e.target.value)}
                          aria-label={`Rename ${item.name}`}
                          className="min-h-9 min-w-0 flex-1 rounded-lg border border-border-strong bg-surface px-2.5 text-base text-text-primary sm:text-sm"
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              void handleSaveRename(item.id);
                            }
                            if (e.key === 'Escape') {
                              setEditingId(null);
                            }
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => void handleSaveRename(item.id)}
                          aria-label="Save name"
                          className="pressable inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-accent text-accent-ink"
                        >
                          <Check className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          aria-label="Cancel rename"
                          className="pressable inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-surface"
                        >
                          <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <span className="truncate ps-1 text-sm font-medium text-text-primary">
                          {item.name}
                        </span>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(item.id);
                              setEditingName(item.name);
                              setError(null);
                            }}
                            aria-label={`Rename ${item.name}`}
                            className="pressable inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-surface hover:text-text-primary"
                          >
                            <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDelete(item)}
                            aria-label={`Delete ${item.name}`}
                            className="pressable inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-danger-bg hover:text-danger-text"
                          >
                            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                          </button>
                        </div>
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </ModalShell>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        onConfirm={() => void handleConfirmDelete()}
        title={`Delete ${singularLabel.toLowerCase()}?`}
        description={`"${pendingDelete?.name ?? ''}" will be removed. Existing records will stay saved and simply have this field cleared.`}
        confirmLabel={`Delete ${singularLabel.toLowerCase()}`}
        busy={busy}
      />
    </>
  );
}
