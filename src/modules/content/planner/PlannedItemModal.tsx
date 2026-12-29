import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { BUILT_IN_FORMATS, BUILT_IN_PLATFORMS, PRODUCTION_STAGES } from '../constants';
import { ModalShell } from '../components/ModalShell';
import type {
  ContentCustomOption,
  ContentItem,
  PriorityLevel,
  ProductionStage,
} from '../types';

export interface PlannedItemFormResult {
  linkedItemId: string | null;
  title: string;
  platform: string | null;
  format: string | null;
  objective: string;
  plannedCreationDate: string | null;
  publicationDate: string | null;
  priority: PriorityLevel;
  productionStage: ProductionStage;
  notes: string;
}

interface PlannedItemModalProps {
  open: boolean;
  onClose: () => void;
  existingItem: ContentItem | null;
  availableIdeas: ContentItem[];
  customOptions: ContentCustomOption[];
  defaultWeekStart: string;
  onSave: (values: PlannedItemFormResult) => Promise<void>;
}

export function PlannedItemModal({
  open,
  onClose,
  existingItem,
  availableIdeas,
  customOptions,
  defaultWeekStart,
  onSave,
}: PlannedItemModalProps) {
  const [linkedItemId, setLinkedItemId] = useState<string>('');
  const [title, setTitle] = useState('');
  const [platform, setPlatform] = useState('');
  const [format, setFormat] = useState('');
  const [objective, setObjective] = useState('');
  const [plannedCreationDate, setPlannedCreationDate] = useState('');
  const [publicationDate, setPublicationDate] = useState('');
  const [priority, setPriority] = useState<PriorityLevel>('medium');
  const [productionStage, setProductionStage] = useState<ProductionStage>('idea');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (existingItem) {
      setLinkedItemId(existingItem.id);
      setTitle(existingItem.title);
      setPlatform(existingItem.platform ?? '');
      setFormat(existingItem.format ?? '');
      setObjective(existingItem.objective);
      setPlannedCreationDate(existingItem.plannedCreationDate ?? '');
      setPublicationDate(existingItem.publicationDate ?? '');
      setPriority(existingItem.priority);
      setProductionStage(existingItem.productionStage);
      setNotes(existingItem.notes);
    } else {
      setLinkedItemId('');
      setTitle('');
      setPlatform('');
      setFormat('');
      setObjective('');
      setPlannedCreationDate(defaultWeekStart);
      setPublicationDate('');
      setPriority('medium');
      setProductionStage('idea');
      setNotes('');
    }
  }, [open, existingItem, defaultWeekStart]);

  const handleLinkIdeaChange = (ideaId: string) => {
    setLinkedItemId(ideaId);
    const idea = availableIdeas.find((i) => i.id === ideaId);
    if (idea) {
      setTitle(idea.title);
      setPlatform(idea.platform ?? '');
      setFormat(idea.format ?? '');
      setObjective(idea.objective);
      setPlannedCreationDate(idea.plannedCreationDate ?? defaultWeekStart);
      setPublicationDate(idea.publicationDate ?? '');
      setPriority(idea.priority);
      setProductionStage(idea.productionStage);
      setNotes(idea.notes);
    }
  };

  const platformOptions = useMemo(() => {
    const extras = customOptions.filter((o) => o.kind === 'platform').map((o) => o.label);
    return Array.from(new Set([...BUILT_IN_PLATFORMS, ...extras]));
  }, [customOptions]);

  const formatOptions = useMemo(() => {
    const extras = customOptions.filter((o) => o.kind === 'format').map((o) => o.label);
    return Array.from(new Set([...BUILT_IN_FORMATS, ...extras]));
  }, [customOptions]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) {
      setError('Enter a title or pick an existing idea.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onSave({
        linkedItemId: linkedItemId || null,
        title: title.trim(),
        platform: platform || null,
        format: format || null,
        objective: objective.trim(),
        plannedCreationDate: plannedCreationDate || null,
        publicationDate: publicationDate || null,
        priority,
        productionStage,
        notes: notes.trim(),
      });
      onClose();
    } catch {
      setError('Unable to save this planned item. Try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={existingItem ? 'Edit planned content' : 'Plan content for this week'}
      description="Setting a publication date automatically synchronizes this item with your Content Calendar."
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4">
        {error ? (
          <p role="alert" className="rounded-xl bg-danger-bg px-3.5 py-2.5 text-sm font-medium text-danger-text">
            {error}
          </p>
        ) : null}

        {!existingItem && availableIdeas.length > 0 ? (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="plan-existing-idea" className="text-sm font-medium text-text-primary">
              Link an existing idea (optional)
            </label>
            <select
              id="plan-existing-idea"
              value={linkedItemId}
              onChange={(e) => handleLinkIdeaChange(e.target.value)}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
            >
              <option value="">Create a new content item…</option>
              {availableIdeas.map((idea) => (
                <option key={idea.id} value={idea.id}>
                  {idea.title}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <label htmlFor="plan-title" className="text-sm font-medium text-text-primary">
            Content title <span className="text-danger-text">*</span>
          </label>
          <input
            id="plan-title"
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (error) setError(null);
            }}
            placeholder="e.g. Q1 design workflow breakdown"
            className="min-h-11 rounded-xl border border-border-strong bg-surface px-3.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="plan-platform" className="text-sm font-medium text-text-primary">
              Platform
            </label>
            <select
              id="plan-platform"
              value={platform}
              onChange={(e) => setPlatform(e.target.value)}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
            >
              <option value="">Any platform</option>
              {platformOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="plan-format" className="text-sm font-medium text-text-primary">
              Content format
            </label>
            <select
              id="plan-format"
              value={format}
              onChange={(e) => setFormat(e.target.value)}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
            >
              <option value="">Any format</option>
              {formatOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="plan-objective" className="text-sm font-medium text-text-primary">
            Content objective
          </label>
          <input
            id="plan-objective"
            type="text"
            value={objective}
            onChange={(e) => setObjective(e.target.value)}
            placeholder="e.g. Educate, drive saves, build trust…"
            className="min-h-11 rounded-xl border border-border-strong bg-surface px-3.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="plan-creation-date" className="text-sm font-medium text-text-primary">
              Planned creation date
            </label>
            <input
              id="plan-creation-date"
              type="date"
              value={plannedCreationDate}
              onChange={(e) => setPlannedCreationDate(e.target.value)}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="plan-publication-date" className="text-sm font-medium text-text-primary">
              Planned publication date
            </label>
            <input
              id="plan-publication-date"
              type="date"
              value={publicationDate}
              onChange={(e) => setPublicationDate(e.target.value)}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="plan-priority" className="text-sm font-medium text-text-primary">
              Priority
            </label>
            <select
              id="plan-priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as PriorityLevel)}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
            >
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="plan-stage" className="text-sm font-medium text-text-primary">
              Status
            </label>
            <select
              id="plan-stage"
              value={productionStage}
              onChange={(e) => setProductionStage(e.target.value as ProductionStage)}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
            >
              {PRODUCTION_STAGES.map((stage) => (
                <option key={stage.id} value={stage.id}>
                  {stage.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="plan-notes" className="text-sm font-medium text-text-primary">
            Notes
          </label>
          <textarea
            id="plan-notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Additional details or production reminders…"
            className="rounded-xl border border-border-strong bg-surface px-3.5 py-2.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
          />
        </div>

        <div className="flex flex-wrap justify-end gap-2.5 border-t border-border-subtle pt-4">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="pressable min-h-10 cursor-pointer rounded-xl border border-border-strong bg-subtle px-4 text-sm font-medium text-text-primary hover:bg-accent-soft"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="pressable min-h-10 cursor-pointer rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? 'Saving…' : existingItem ? 'Save changes' : 'Add to week'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
