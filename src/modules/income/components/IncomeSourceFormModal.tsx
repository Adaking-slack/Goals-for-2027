import { useEffect, useState, type FormEvent } from 'react';
import { ModalShell } from '@/modules/content/components/ModalShell';
import { INCOME_FREQUENCY_LABELS, INCOME_SOURCE_TYPE_LABELS } from '../constants';
import type { IncomeSourceInput } from '../repository';
import type {
  IncomeCategory,
  IncomeFrequency,
  IncomeSource,
  IncomeSourceType,
} from '../types';

interface IncomeSourceFormModalProps {
  open: boolean;
  onClose: () => void;
  source?: IncomeSource | null;
  categories: IncomeCategory[];
  onCreate: (input: IncomeSourceInput) => Promise<void>;
  onUpdate: (id: string, input: IncomeSourceInput) => Promise<void>;
}

export function IncomeSourceFormModal({
  open,
  onClose,
  source,
  categories,
  onCreate,
  onUpdate,
}: IncomeSourceFormModalProps) {
  const isEdit = Boolean(source);
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [description, setDescription] = useState('');
  const [incomeType, setIncomeType] = useState<IncomeSourceType>('freelance');
  const [frequency, setFrequency] = useState<IncomeFrequency>('irregular');
  const [startDate, setStartDate] = useState('');
  const [linkedSkillOrProject, setLinkedSkillOrProject] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (source) {
      setName(source.name);
      setCategoryId(source.categoryId ?? '');
      setDescription(source.description);
      setIncomeType(source.incomeType);
      setFrequency(source.frequency);
      setStartDate(source.startDate ?? '');
      setLinkedSkillOrProject(source.linkedSkillOrProject);
      setNotes(source.notes);
    } else {
      setName('');
      setCategoryId('');
      setDescription('');
      setIncomeType('freelance');
      setFrequency('irregular');
      setStartDate('');
      setLinkedSkillOrProject('');
      setNotes('');
    }
  }, [open, source]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Enter a name for this income source.');
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const payload: IncomeSourceInput = {
        name: trimmed,
        categoryId: categoryId || null,
        description,
        incomeType,
        frequency,
        startDate: startDate || null,
        linkedSkillOrProject,
        notes,
      };
      if (source) {
        await onUpdate(source.id, payload);
      } else {
        await onCreate(payload);
      }
      onClose();
    } catch {
      setError('Could not save this income source. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={isEdit ? 'Edit income source' : 'Add income source'}
      description="Organize jobs, freelance services, creative work, digital products, and side businesses."
      maxWidthClass="max-w-lg"
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4">
        {error ? (
          <p
            role="alert"
            className="rounded-xl bg-danger-bg px-3.5 py-2.5 text-sm font-medium text-danger-text"
          >
            {error}
          </p>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <label htmlFor="isrc-name" className="text-xs font-semibold text-text-secondary">
            Source name <span className="text-danger-text">*</span>
          </label>
          <input
            id="isrc-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Freelance Product Design"
            className="min-h-11 rounded-xl border border-border-strong bg-surface px-3.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
            required
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="isrc-type" className="text-xs font-semibold text-text-secondary">
              Income type
            </label>
            <select
              id="isrc-type"
              value={incomeType}
              onChange={(e) => setIncomeType(e.target.value as IncomeSourceType)}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
            >
              {(Object.entries(INCOME_SOURCE_TYPE_LABELS) as [IncomeSourceType, string][]).map(
                ([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ),
              )}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="isrc-frequency" className="text-xs font-semibold text-text-secondary">
              Expected frequency
            </label>
            <select
              id="isrc-frequency"
              value={frequency}
              onChange={(e) => setFrequency(e.target.value as IncomeFrequency)}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
            >
              {(Object.entries(INCOME_FREQUENCY_LABELS) as [IncomeFrequency, string][]).map(
                ([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ),
              )}
            </select>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="isrc-category" className="text-xs font-semibold text-text-secondary">
              Category
            </label>
            <select
              id="isrc-category"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
            >
              <option value="">Uncategorized</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="isrc-start" className="text-xs font-semibold text-text-secondary">
              Start date
            </label>
            <input
              id="isrc-start"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="isrc-description" className="text-xs font-semibold text-text-secondary">
            Description
          </label>
          <input
            id="isrc-description"
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Brief description of what you offer or earn from"
            className="min-h-11 rounded-xl border border-border-strong bg-surface px-3.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="isrc-skill" className="text-xs font-semibold text-text-secondary">
            Related skill or project (optional)
          </label>
          <input
            id="isrc-skill"
            type="text"
            value={linkedSkillOrProject}
            onChange={(e) => setLinkedSkillOrProject(e.target.value)}
            placeholder="e.g., UI Design, AI Video Production"
            className="min-h-11 rounded-xl border border-border-strong bg-surface px-3.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="isrc-notes" className="text-xs font-semibold text-text-secondary">
            Notes
          </label>
          <textarea
            id="isrc-notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional notes, pricing structure, or retainer details…"
            className="rounded-xl border border-border-strong bg-surface px-3.5 py-2.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
          />
        </div>

        <div className="flex flex-wrap justify-end gap-2.5 border-t border-border-subtle pt-4">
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
            {busy ? 'Saving…' : isEdit ? 'Save changes' : 'Add source'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}