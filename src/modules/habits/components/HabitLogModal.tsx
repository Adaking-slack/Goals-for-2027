import { useEffect, useState, type FormEvent } from 'react';
import { Trash2 } from 'lucide-react';
import { ModalShell } from '@/modules/content/components/ModalShell';
import { HABIT_LOG_STATUS_LABELS, SKIP_REASONS } from '../constants';
import type { Habit, HabitLog, HabitLogStatus } from '../types';

interface HabitLogModalProps {
  open: boolean;
  onClose: () => void;
  habit: Habit | null;
  date: string;
  existingLog?: HabitLog | null;
  onSave: (input: {
    habitId: string;
    date: string;
    status: HabitLogStatus;
    valueCompleted: number | null;
    skipReason: string;
    notes: string;
  }) => Promise<void>;
  onClear: (habitId: string, date: string) => Promise<void>;
}

export function HabitLogModal({
  open,
  onClose,
  habit,
  date,
  existingLog = null,
  onSave,
  onClear,
}: HabitLogModalProps) {
  const [status, setStatus] = useState<HabitLogStatus>('completed');
  const [valueInput, setValueInput] = useState('');
  const [skipReason, setSkipReason] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);

  const hasQuantitativeTarget =
    habit?.trackingMethod === 'quantity' || habit?.trackingMethod === 'duration';

  useEffect(() => {
    if (!open || !habit) return;
    if (existingLog) {
      setStatus(existingLog.status);
      setValueInput(
        existingLog.valueCompleted !== null ? String(existingLog.valueCompleted) : '',
      );
      setSkipReason(existingLog.skipReason);
      setNotes(existingLog.notes);
    } else {
      setStatus('completed');
      setValueInput(
        hasQuantitativeTarget && habit.targetValue ? String(habit.targetValue) : '',
      );
      setSkipReason('');
      setNotes('');
    }
  }, [open, habit, existingLog, hasQuantitativeTarget]);

  if (!habit) return null;

  const progressPct =
    hasQuantitativeTarget && habit.targetValue && Number(valueInput) > 0
      ? Math.min(100, Math.round((Number(valueInput) / habit.targetValue) * 100))
      : status === 'completed'
        ? 100
        : 0;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const parsedVal =
        hasQuantitativeTarget && valueInput !== ''
          ? Math.max(0, Number(valueInput))
          : status === 'completed'
            ? habit.targetValue ?? 1
            : null;
      await onSave({
        habitId: habit.id,
        date,
        status,
        valueCompleted: parsedVal,
        skipReason: status === 'skipped' || status === 'missed' ? skipReason : '',
        notes,
      });
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const handleClear = async () => {
    setBusy(true);
    try {
      await onClear(habit.id, date);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={habit.name}
      description={`Log activity for ${date}`}
      maxWidthClass="max-w-md"
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4">
        <fieldset className="flex flex-col gap-2">
          <legend className="text-xs font-semibold text-text-secondary">Status</legend>
          <div className="grid grid-cols-2 gap-2">
            {(Object.entries(HABIT_LOG_STATUS_LABELS) as [HabitLogStatus, string][]).map(
              ([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStatus(key)}
                  aria-pressed={status === key}
                  className={`pressable min-h-10 cursor-pointer rounded-xl border px-3 text-xs font-semibold ${
                    status === key
                      ? key === 'completed'
                        ? 'border-success-text bg-success-bg text-success-text'
                        : key === 'partial'
                          ? 'border-warning-text bg-warning-bg text-warning-text'
                          : key === 'missed'
                            ? 'border-danger-text bg-danger-bg text-danger-text'
                            : 'border-accent bg-accent-soft text-accent-text'
                      : 'border-border-subtle bg-subtle text-text-secondary hover:text-text-primary'
                  }`}
                >
                  {label}
                </button>
              ),
            )}
          </div>
        </fieldset>

        {hasQuantitativeTarget && (status === 'completed' || status === 'partial') ? (
          <div className="flex flex-col gap-2 rounded-2xl bg-subtle p-3.5">
            <label htmlFor="hlog-val" className="text-xs font-semibold text-text-secondary">
              Actual {habit.trackingMethod === 'duration' ? 'duration' : 'quantity'}{' '}
              {habit.targetUnit ? `(${habit.targetUnit})` : ''}
              {habit.targetValue ? ` · Target: ${habit.targetValue}` : ''}
            </label>
            <input
              id="hlog-val"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.5"
              value={valueInput}
              onChange={(e) => {
                const v = e.target.value;
                setValueInput(v);
                if (habit.targetValue && v !== '') {
                  const num = Number(v);
                  if (num >= habit.targetValue) setStatus('completed');
                  else if (num > 0) setStatus('partial');
                }
              }}
              className="tabular-nums min-h-10 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
            />
            {habit.targetValue ? (
              <div className="flex items-center gap-2">
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface">
                  <div
                    className={`h-full rounded-full ${
                      progressPct >= 100 ? 'bg-success-text' : 'bg-accent'
                    }`}
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <span className="tabular-nums text-[11px] font-semibold text-text-secondary">
                  {progressPct}%
                </span>
              </div>
            ) : null}
          </div>
        ) : null}

        {status === 'skipped' || status === 'missed' ? (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="hlog-reason" className="text-xs font-semibold text-text-secondary">
              Reason (optional)
            </label>
            <select
              id="hlog-reason"
              value={skipReason}
              onChange={(e) => setSkipReason(e.target.value)}
              className="min-h-10 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
            >
              <option value="">No reason recorded</option>
              {SKIP_REASONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <label htmlFor="hlog-notes" className="text-xs font-semibold text-text-secondary">
            Notes (optional)
          </label>
          <textarea
            id="hlog-notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="How did it go today?"
            className="rounded-xl border border-border-strong bg-surface px-3 py-2 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-4">
          {existingLog ? (
            <button
              type="button"
              onClick={() => void handleClear()}
              disabled={busy}
              className="pressable inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-danger-bg px-3 text-xs font-semibold text-danger-text hover:bg-danger-solid hover:text-white"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Clear entry
            </button>
          ) : (
            <span />
          )}

          <div className="flex gap-2">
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
              disabled={busy}
              className="pressable min-h-10 cursor-pointer rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60"
            >
              {busy ? 'Saving…' : 'Save entry'}
            </button>
          </div>
        </div>
      </form>
    </ModalShell>
  );
}