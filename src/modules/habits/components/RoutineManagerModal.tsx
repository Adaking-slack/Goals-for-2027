import { useState, type FormEvent } from 'react';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { ConfirmDialog } from '@/modules/content/components/ConfirmDialog';
import { ModalShell } from '@/modules/content/components/ModalShell';
import { HABIT_TIME_LABELS } from '../constants';
import type { HabitRoutine, HabitTimeOfDay } from '../types';

interface RoutineManagerModalProps {
  open: boolean;
  onClose: () => void;
  routines: HabitRoutine[];
  onCreate: (input: { name: string; description: string; timeOfDay: HabitTimeOfDay }) => Promise<void>;
  onUpdate: (
    id: string,
    input: { name: string; description: string; timeOfDay: HabitTimeOfDay },
  ) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export function RoutineManagerModal({
  open,
  onClose,
  routines,
  onCreate,
  onUpdate,
  onDelete,
}: RoutineManagerModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [timeOfDay, setTimeOfDay] = useState<HabitTimeOfDay>('morning');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editTime, setEditTime] = useState<HabitTimeOfDay>('morning');
  const [pendingDelete, setPendingDelete] = useState<HabitRoutine | null>(null);
  const [busy, setBusy] = useState(false);

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    try {
      await onCreate({ name, description, timeOfDay });
      setName('');
      setDescription('');
      setTimeOfDay('morning');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEdit = async (id: string) => {
    if (!editName.trim()) return;
    setBusy(true);
    try {
      await onUpdate(id, { name: editName, description: editDesc, timeOfDay: editTime });
      setEditingId(null);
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
      <ModalShell
        open={open}
        onClose={onClose}
        title="Manage routines"
        description="Group related habits into optional routines like Morning Routine, Evening Routine, or Study Routine."
        maxWidthClass="max-w-lg"
      >
        <div className="flex flex-col gap-5">
          <form onSubmit={(e) => void handleAdd(e)} className="flex flex-col gap-2.5 rounded-2xl bg-subtle p-4">
            <div className="flex gap-2">
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Morning Routine"
                aria-label="New routine name"
                className="min-h-10 min-w-0 flex-1 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
                required
              />
              <select
                aria-label="Routine time of day"
                value={timeOfDay}
                onChange={(e) => setTimeOfDay(e.target.value as HabitTimeOfDay)}
                className="min-h-10 rounded-xl border border-border-strong bg-surface px-2.5 text-base text-text-primary sm:text-xs"
              >
                {(Object.entries(HABIT_TIME_LABELS) as [HabitTimeOfDay, string][]).map(
                  ([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ),
                )}
              </select>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional description…"
                aria-label="Routine description"
                className="min-h-10 min-w-0 flex-1 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
              />
              <button
                type="submit"
                disabled={busy}
                className="pressable inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60"
              >
                <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                Add
              </button>
            </div>
          </form>

          {routines.length === 0 ? (
            <p className="rounded-xl bg-subtle p-4 text-sm text-text-secondary">
              No routines created yet. You can still track individual habits standalone.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {routines.map((r) => (
                <li
                  key={r.id}
                  className="flex items-start justify-between gap-2 rounded-2xl bg-subtle p-3.5"
                >
                  {editingId === r.id ? (
                    <div className="flex flex-1 flex-col gap-2">
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="min-h-9 min-w-0 flex-1 rounded-lg border border-border-strong bg-surface px-2.5 text-base text-text-primary sm:text-sm"
                        />
                        <select
                          value={editTime}
                          onChange={(e) => setEditTime(e.target.value as HabitTimeOfDay)}
                          className="min-h-9 rounded-lg border border-border-strong bg-surface px-2 text-base text-text-primary sm:text-xs"
                        >
                          {(Object.entries(HABIT_TIME_LABELS) as [HabitTimeOfDay, string][]).map(
                            ([key, label]) => (
                              <option key={key} value={key}>
                                {label}
                              </option>
                            ),
                          )}
                        </select>
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={editDesc}
                          onChange={(e) => setEditDesc(e.target.value)}
                          placeholder="Description"
                          className="min-h-9 min-w-0 flex-1 rounded-lg border border-border-strong bg-surface px-2.5 text-base text-text-primary sm:text-sm"
                        />
                        <button
                          type="button"
                          onClick={() => void handleSaveEdit(r.id)}
                          aria-label="Save routine"
                          className="pressable inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg bg-accent text-accent-ink"
                        >
                          <Check className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          aria-label="Cancel edit"
                          className="pressable inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-surface"
                        >
                          <X className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-text-primary">{r.name}</p>
                        <p className="text-xs text-text-secondary">
                          {HABIT_TIME_LABELS[r.timeOfDay]}
                          {r.description ? ` · ${r.description}` : ''}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(r.id);
                            setEditName(r.name);
                            setEditDesc(r.description);
                            setEditTime(r.timeOfDay);
                          }}
                          aria-label={`Edit ${r.name}`}
                          className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-surface hover:text-text-primary"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDelete(r)}
                          aria-label={`Delete ${r.name}`}
                          className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-danger-bg hover:text-danger-text"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </ModalShell>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        onConfirm={() => void handleConfirmDelete()}
        title="Delete routine?"
        description={`"${pendingDelete?.name ?? ''}" will be removed. Habits in this routine will remain active as standalone habits.`}
        confirmLabel="Delete routine"
        busy={busy}
      />
    </>
  );
}