import { useEffect, useState, type FormEvent } from 'react';
import { getWeekStartIso, parseIsoDate } from '../dates';
import { ModalShell } from '../components/ModalShell';
import type { ContentItem } from '../types';

interface PlanIdeaModalProps {
  open: boolean;
  onClose: () => void;
  idea: ContentItem | null;
  onConfirm: (plan: {
    plannedWeekStart: string | null;
    publicationDate: string | null;
    publicationTime: string | null;
    addToCalendar: boolean;
  }) => Promise<void>;
}

export function PlanIdeaModal({ open, onClose, idea, onConfirm }: PlanIdeaModalProps) {
  const [publicationDate, setPublicationDate] = useState('');
  const [publicationTime, setPublicationTime] = useState('');
  const [weekStart, setWeekStart] = useState('');
  const [addToCalendar, setAddToCalendar] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open || !idea) return;
    setPublicationDate(idea.publicationDate ?? '');
    setPublicationTime(idea.publicationTime ?? '');
    setWeekStart(idea.plannedWeekStart ?? getWeekStartIso());
    setAddToCalendar(true);
  }, [open, idea]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!idea) return;

    setBusy(true);
    try {
      const resolvedWeekStart = publicationDate
        ? getWeekStartIso(parseIsoDate(publicationDate))
        : weekStart || null;

      await onConfirm({
        plannedWeekStart: resolvedWeekStart,
        publicationDate: publicationDate || null,
        publicationTime: publicationTime || null,
        addToCalendar,
      });
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Turn idea into planned content"
      description={
        idea
          ? `"${idea.title}" keeps its details and ID — no duplicate copy will be created.`
          : undefined
      }
      maxWidthClass="max-w-md"
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="plan-week-start" className="text-sm font-medium text-text-primary">
            Planned week (Monday start)
          </label>
          <input
            id="plan-week-start"
            type="date"
            value={weekStart}
            onChange={(e) => setWeekStart(e.target.value)}
            className="min-h-11 rounded-xl border border-border-strong bg-surface px-3.5 text-base text-text-primary sm:text-sm"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="plan-pub-date" className="text-sm font-medium text-text-primary">
              Publication date
            </label>
            <input
              id="plan-pub-date"
              type="date"
              value={publicationDate}
              onChange={(e) => setPublicationDate(e.target.value)}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3.5 text-base text-text-primary sm:text-sm"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="plan-pub-time" className="text-sm font-medium text-text-primary">
              Time (optional)
            </label>
            <input
              id="plan-pub-time"
              type="time"
              value={publicationTime}
              onChange={(e) => setPublicationTime(e.target.value)}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3.5 text-base text-text-primary sm:text-sm"
            />
          </div>
        </div>

        <label className="flex cursor-pointer items-center gap-2.5 rounded-xl bg-subtle px-3.5 py-3 text-sm font-medium text-text-primary">
          <input
            type="checkbox"
            checked={addToCalendar}
            onChange={(e) => setAddToCalendar(e.target.checked)}
            className="h-4 w-4 rounded accent-[var(--accent-solid)]"
          />
          <span>Add directly to Content Calendar</span>
        </label>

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
            disabled={busy}
            className="pressable min-h-10 cursor-pointer rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? 'Planning…' : 'Move to planned'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
