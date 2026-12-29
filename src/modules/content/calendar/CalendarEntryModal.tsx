import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link2, Plus, Trash2 } from 'lucide-react';
import { BUILT_IN_FORMATS, BUILT_IN_PLATFORMS, PRODUCTION_STAGES } from '../constants';
import { ModalShell } from '../components/ModalShell';
import type { ContentCustomOption, ContentItem, ProductionStage } from '../types';
import { normalizeUrl } from '../urlHelpers';

export interface CalendarEntryValues {
  title: string;
  description: string;
  platform: string | null;
  format: string | null;
  publicationDate: string | null;
  publicationTime: string | null;
  caption: string;
  productionStage: ProductionStage;
  notes: string;
  referenceLinks: string[];
}

interface CalendarEntryModalProps {
  open: boolean;
  onClose: () => void;
  existingItem: ContentItem | null;
  defaultDate: string;
  customOptions: ContentCustomOption[];
  onSave: (values: CalendarEntryValues) => Promise<void>;
  onDelete?: (item: ContentItem) => void;
  onAddCustomOption: (kind: 'platform' | 'format', label: string) => Promise<ContentCustomOption>;
}

export function CalendarEntryModal({
  open,
  onClose,
  existingItem,
  defaultDate,
  customOptions,
  onSave,
  onDelete,
  onAddCustomOption,
}: CalendarEntryModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [platform, setPlatform] = useState('');
  const [format, setFormat] = useState('');
  const [publicationDate, setPublicationDate] = useState('');
  const [publicationTime, setPublicationTime] = useState('');
  const [caption, setCaption] = useState('');
  const [productionStage, setProductionStage] = useState<ProductionStage>('idea');
  const [notes, setNotes] = useState('');
  const [links, setLinks] = useState<string[]>([]);
  const [newLink, setNewLink] = useState('');
  const [customPlatformDraft, setCustomPlatformDraft] = useState('');
  const [customFormatDraft, setCustomFormatDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setNewLink('');
    setCustomPlatformDraft('');
    setCustomFormatDraft('');
    if (existingItem) {
      setTitle(existingItem.title);
      setDescription(existingItem.description);
      setPlatform(existingItem.platform ?? '');
      setFormat(existingItem.format ?? '');
      setPublicationDate(existingItem.publicationDate ?? '');
      setPublicationTime(existingItem.publicationTime ?? '');
      setCaption(existingItem.caption);
      setProductionStage(existingItem.productionStage);
      setNotes(existingItem.notes);
      setLinks(existingItem.referenceLinks);
    } else {
      setTitle('');
      setDescription('');
      setPlatform('');
      setFormat('');
      setPublicationDate(defaultDate);
      setPublicationTime('');
      setCaption('');
      setProductionStage('idea');
      setNotes('');
      setLinks([]);
    }
  }, [open, existingItem, defaultDate]);

  const platformOptions = useMemo(() => {
    const extras = customOptions.filter((o) => o.kind === 'platform').map((o) => o.label);
    return Array.from(new Set([...BUILT_IN_PLATFORMS, ...extras]));
  }, [customOptions]);

  const formatOptions = useMemo(() => {
    const extras = customOptions.filter((o) => o.kind === 'format').map((o) => o.label);
    return Array.from(new Set([...BUILT_IN_FORMATS, ...extras]));
  }, [customOptions]);

  const handleAddLink = () => {
    const normalized = normalizeUrl(newLink);
    if (!normalized) return;
    if (!links.includes(normalized)) setLinks([...links, normalized]);
    setNewLink('');
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) {
      setError('Enter a title for this calendar entry.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const pendingLink = newLink.trim() ? normalizeUrl(newLink) : null;
      const finalLinks =
        pendingLink && !links.includes(pendingLink) ? [...links, pendingLink] : links;

      await onSave({
        title: title.trim(),
        description: description.trim(),
        platform: platform || null,
        format: format || null,
        publicationDate: publicationDate || null,
        publicationTime: publicationTime || null,
        caption: caption.trim(),
        productionStage,
        notes: notes.trim(),
        referenceLinks: finalLinks,
      });
      onClose();
    } catch {
      setError('Unable to save this calendar entry. Try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={existingItem ? 'Edit calendar entry' : 'New calendar entry'}
      description="Schedule when this content should be published. Updating the date keeps the Weekly Planner in sync."
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-5">
        {error ? (
          <p role="alert" className="rounded-xl bg-danger-bg px-3.5 py-2.5 text-sm font-medium text-danger-text">
            {error}
          </p>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <label htmlFor="cal-title" className="text-sm font-medium text-text-primary">
            Content title <span className="text-danger-text">*</span>
          </label>
          <input
            id="cal-title"
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (error) setError(null);
            }}
            placeholder="e.g. Behind-the-scenes desk reset reel"
            className="min-h-11 rounded-xl border border-border-strong bg-surface px-3.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="cal-date" className="text-sm font-medium text-text-primary">
              Publication date
            </label>
            <input
              id="cal-date"
              type="date"
              value={publicationDate}
              onChange={(e) => setPublicationDate(e.target.value)}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="cal-time" className="text-sm font-medium text-text-primary">
              Time (optional)
            </label>
            <input
              id="cal-time"
              type="time"
              value={publicationTime}
              onChange={(e) => setPublicationTime(e.target.value)}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="cal-stage" className="text-sm font-medium text-text-primary">
              Production status
            </label>
            <select
              id="cal-stage"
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

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="cal-platform" className="text-sm font-medium text-text-primary">
              Platform
            </label>
            <select
              id="cal-platform"
              value={platform}
              onChange={(e) => setPlatform(e.target.value)}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
            >
              <option value="">Select platform</option>
              {platformOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={customPlatformDraft}
                onChange={(e) => setCustomPlatformDraft(e.target.value)}
                placeholder="Add custom platform…"
                aria-label="Add custom platform"
                className="min-h-8 min-w-0 flex-1 rounded-lg border border-border-subtle bg-subtle px-2.5 text-base text-text-primary placeholder:text-text-muted sm:text-xs"
              />
              <button
                type="button"
                onClick={async () => {
                  if (!customPlatformDraft.trim()) return;
                  const saved = await onAddCustomOption('platform', customPlatformDraft.trim());
                  setPlatform(saved.label);
                  setCustomPlatformDraft('');
                }}
                aria-label="Save custom platform"
                className="pressable inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-subtle text-text-primary hover:bg-accent-soft"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="cal-format" className="text-sm font-medium text-text-primary">
              Content format
            </label>
            <select
              id="cal-format"
              value={format}
              onChange={(e) => setFormat(e.target.value)}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
            >
              <option value="">Select format</option>
              {formatOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={customFormatDraft}
                onChange={(e) => setCustomFormatDraft(e.target.value)}
                placeholder="Add custom format…"
                aria-label="Add custom format"
                className="min-h-8 min-w-0 flex-1 rounded-lg border border-border-subtle bg-subtle px-2.5 text-base text-text-primary placeholder:text-text-muted sm:text-xs"
              />
              <button
                type="button"
                onClick={async () => {
                  if (!customFormatDraft.trim()) return;
                  const saved = await onAddCustomOption('format', customFormatDraft.trim());
                  setFormat(saved.label);
                  setCustomFormatDraft('');
                }}
                aria-label="Save custom format"
                className="pressable inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-subtle text-text-primary hover:bg-accent-soft"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="cal-description" className="text-sm font-medium text-text-primary">
            Description
          </label>
          <textarea
            id="cal-description"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Brief overview of what this post covers…"
            className="rounded-xl border border-border-strong bg-surface px-3.5 py-2.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="cal-caption" className="text-sm font-medium text-text-primary">
            Caption or draft copy
          </label>
          <textarea
            id="cal-caption"
            rows={3}
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="Write a hook, draft caption, or hashtags…"
            className="rounded-xl border border-border-strong bg-surface px-3.5 py-2.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="cal-notes" className="text-sm font-medium text-text-primary">
            Notes
          </label>
          <textarea
            id="cal-notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Reminders, posting cues, visual notes…"
            className="rounded-xl border border-border-strong bg-surface px-3.5 py-2.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
          />
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="cal-link" className="text-sm font-medium text-text-primary">
            Reference links
          </label>
          <div className="flex gap-2">
            <input
              id="cal-link"
              type="url"
              value={newLink}
              onChange={(e) => setNewLink(e.target.value)}
              placeholder="https://…"
              className="min-h-10 min-w-0 flex-1 rounded-xl border border-border-strong bg-surface px-3.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
            />
            <button
              type="button"
              onClick={handleAddLink}
              className="pressable min-h-10 shrink-0 cursor-pointer rounded-xl border border-border-strong bg-subtle px-3.5 text-sm font-medium text-text-primary hover:bg-accent-soft"
            >
              Add
            </button>
          </div>
          {links.length > 0 ? (
            <ul className="flex flex-col gap-1.5">
              {links.map((url) => (
                <li
                  key={url}
                  className="flex items-center justify-between gap-2 rounded-xl bg-subtle px-3 py-2 text-xs"
                >
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-w-0 items-center gap-1.5 text-accent-text hover:underline"
                  >
                    <Link2 className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span className="truncate">{url}</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => setLinks(links.filter((l) => l !== url))}
                    aria-label={`Remove link ${url}`}
                    className="pressable inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-danger-bg hover:text-danger-text"
                  >
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-border-subtle pt-4">
          {existingItem && onDelete ? (
            <button
              type="button"
              onClick={() => onDelete(existingItem)}
              className="pressable inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-danger-bg px-3.5 text-sm font-medium text-danger-text hover:opacity-90"
            >
              <Trash2 className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              Delete
            </button>
          ) : (
            <span />
          )}

          <div className="flex flex-wrap gap-2.5">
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
              {saving ? 'Saving…' : existingItem ? 'Save changes' : 'Schedule entry'}
            </button>
          </div>
        </div>
      </form>
    </ModalShell>
  );
}
