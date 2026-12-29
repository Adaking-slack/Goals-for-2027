import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link2, Plus, Trash2 } from 'lucide-react';
import { BUILT_IN_FORMATS, BUILT_IN_PLATFORMS, IDEA_STATUS_LABELS } from '../constants';
import { formatShortDate } from '../dates';
import { AttachmentPicker } from '../components/AttachmentPicker';
import { ModalShell } from '../components/ModalShell';
import type {
  ContentAttachment,
  ContentCategory,
  ContentCustomOption,
  ContentItem,
  ContentReference,
  IdeaStatus,
} from '../types';
import { normalizeUrl, parseTagsInput } from '../urlHelpers';

export interface IdeaFormValues {
  title: string;
  description: string;
  topic: string;
  categoryId: string | null;
  platform: string | null;
  format: string | null;
  ideaStatus: IdeaStatus;
  tags: string[];
  notes: string;
  referenceLinks: string[];
  referenceIds: string[];
  attachments: ContentAttachment[];
}

interface IdeaFormModalProps {
  open: boolean;
  onClose: () => void;
  existingIdea: ContentItem | null;
  categories: ContentCategory[];
  customOptions: ContentCustomOption[];
  references: ContentReference[];
  onSave: (values: IdeaFormValues) => Promise<void>;
  onAddCustomOption: (kind: 'platform' | 'format', label: string) => Promise<ContentCustomOption>;
  onOpenCategories: () => void;
}

const STATUS_OPTIONS: IdeaStatus[] = [
  'raw',
  'developing',
  'ready',
  'planned',
  'published',
  'archived',
];

export function IdeaFormModal({
  open,
  onClose,
  existingIdea,
  categories,
  customOptions,
  references,
  onSave,
  onAddCustomOption,
  onOpenCategories,
}: IdeaFormModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [topic, setTopic] = useState('');
  const [categoryId, setCategoryId] = useState<string>('');
  const [platform, setPlatform] = useState<string>('');
  const [format, setFormat] = useState<string>('');
  const [ideaStatus, setIdeaStatus] = useState<IdeaStatus>('raw');
  const [tagsRaw, setTagsRaw] = useState('');
  const [notes, setNotes] = useState('');
  const [links, setLinks] = useState<string[]>([]);
  const [newLink, setNewLink] = useState('');
  const [referenceIds, setReferenceIds] = useState<string[]>([]);
  const [attachments, setAttachments] = useState<ContentAttachment[]>([]);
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
    if (existingIdea) {
      setTitle(existingIdea.title);
      setDescription(existingIdea.description);
      setTopic(existingIdea.topic);
      setCategoryId(existingIdea.categoryId ?? '');
      setPlatform(existingIdea.platform ?? '');
      setFormat(existingIdea.format ?? '');
      setIdeaStatus(existingIdea.ideaStatus);
      setTagsRaw(existingIdea.tags.join(', '));
      setNotes(existingIdea.notes);
      setLinks(existingIdea.referenceLinks);
      setReferenceIds(existingIdea.referenceIds);
      setAttachments(existingIdea.attachments);
    } else {
      setTitle('');
      setDescription('');
      setTopic('');
      setCategoryId('');
      setPlatform('');
      setFormat('');
      setIdeaStatus('raw');
      setTagsRaw('');
      setNotes('');
      setLinks([]);
      setReferenceIds([]);
      setAttachments([]);
    }
  }, [open, existingIdea]);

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
    if (!links.includes(normalized)) {
      setLinks([...links, normalized]);
    }
    setNewLink('');
  };

  const handleAddCustomPlatform = async () => {
    const trimmed = customPlatformDraft.trim();
    if (!trimmed) return;
    const saved = await onAddCustomOption('platform', trimmed);
    setPlatform(saved.label);
    setCustomPlatformDraft('');
  };

  const handleAddCustomFormat = async () => {
    const trimmed = customFormatDraft.trim();
    if (!trimmed) return;
    const saved = await onAddCustomOption('format', trimmed);
    setFormat(saved.label);
    setCustomFormatDraft('');
  };

  const toggleReference = (refId: string) => {
    setReferenceIds((prev) =>
      prev.includes(refId) ? prev.filter((id) => id !== refId) : [...prev, refId],
    );
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) {
      setError('Enter a title for this content idea.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const pendingNormalized = newLink.trim() ? normalizeUrl(newLink) : null;
      const finalLinks =
        pendingNormalized && !links.includes(pendingNormalized)
          ? [...links, pendingNormalized]
          : links;

      await onSave({
        title: title.trim(),
        description: description.trim(),
        topic: topic.trim(),
        categoryId: categoryId || null,
        platform: platform || null,
        format: format || null,
        ideaStatus,
        tags: parseTagsInput(tagsRaw),
        notes: notes.trim(),
        referenceLinks: finalLinks,
        referenceIds,
        attachments,
      });
      onClose();
    } catch {
      setError('Unable to save this idea. Check available storage and try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={existingIdea ? 'Edit content idea' : 'Add content idea'}
      description={
        existingIdea
          ? `Added ${formatShortDate(existingIdea.createdAt.slice(0, 10))}`
          : 'Only the title is required — fill in the rest whenever you are ready.'
      }
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-5">
        {error ? (
          <p role="alert" className="rounded-xl bg-danger-bg px-3.5 py-2.5 text-sm font-medium text-danger-text">
            {error}
          </p>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <label htmlFor="idea-title" className="text-sm font-medium text-text-primary">
            Idea title <span className="text-danger-text">*</span>
          </label>
          <input
            id="idea-title"
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (error) setError(null);
            }}
            placeholder="e.g. 5 morning habits that actually stick"
            className="min-h-11 rounded-xl border border-border-strong bg-surface px-3.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="idea-description" className="text-sm font-medium text-text-primary">
            Description or explanation
          </label>
          <textarea
            id="idea-description"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Brief angle, hook, or takeaway…"
            className="rounded-xl border border-border-strong bg-surface px-3.5 py-2.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="idea-topic" className="text-sm font-medium text-text-primary">
              Topic or subject
            </label>
            <input
              id="idea-topic"
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g. Productivity, Design"
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="idea-category" className="text-sm font-medium text-text-primary">
                Category
              </label>
              <button
                type="button"
                onClick={onOpenCategories}
                className="cursor-pointer text-xs font-medium text-accent-text hover:underline"
              >
                Manage
              </button>
            </div>
            <select
              id="idea-category"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
            >
              <option value="">No category</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="idea-platform" className="text-sm font-medium text-text-primary">
              Intended platform
            </label>
            <select
              id="idea-platform"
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
            <div className="flex gap-1.5">
              <input
                type="text"
                value={customPlatformDraft}
                onChange={(e) => setCustomPlatformDraft(e.target.value)}
                placeholder="Custom…"
                aria-label="Add custom platform"
                className="min-h-8 min-w-0 flex-1 rounded-lg border border-border-subtle bg-subtle px-2.5 text-base text-text-primary placeholder:text-text-muted sm:text-xs"
              />
              <button
                type="button"
                onClick={() => void handleAddCustomPlatform()}
                className="pressable inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-subtle text-text-primary hover:bg-accent-soft"
                aria-label="Save custom platform"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="idea-format" className="text-sm font-medium text-text-primary">
              Content format
            </label>
            <select
              id="idea-format"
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
            <div className="flex gap-1.5">
              <input
                type="text"
                value={customFormatDraft}
                onChange={(e) => setCustomFormatDraft(e.target.value)}
                placeholder="Custom…"
                aria-label="Add custom format"
                className="min-h-8 min-w-0 flex-1 rounded-lg border border-border-subtle bg-subtle px-2.5 text-base text-text-primary placeholder:text-text-muted sm:text-xs"
              />
              <button
                type="button"
                onClick={() => void handleAddCustomFormat()}
                className="pressable inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-subtle text-text-primary hover:bg-accent-soft"
                aria-label="Save custom format"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="idea-status" className="text-sm font-medium text-text-primary">
              Status
            </label>
            <select
              id="idea-status"
              value={ideaStatus}
              onChange={(e) => setIdeaStatus(e.target.value as IdeaStatus)}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
            >
              {STATUS_OPTIONS.map((st) => (
                <option key={st} value={st}>
                  {IDEA_STATUS_LABELS[st]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="idea-tags" className="text-sm font-medium text-text-primary">
            Tags
          </label>
          <input
            id="idea-tags"
            type="text"
            value={tagsRaw}
            onChange={(e) => setTagsRaw(e.target.value)}
            placeholder="Comma-separated, e.g. storytelling, hook, beginner"
            className="min-h-11 rounded-xl border border-border-strong bg-surface px-3.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="idea-notes" className="text-sm font-medium text-text-primary">
            Additional notes
          </label>
          <textarea
            id="idea-notes"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Bullet points, hook variations, reminders…"
            className="rounded-xl border border-border-strong bg-surface px-3.5 py-2.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
          />
        </div>

        {/* External Reference URLs */}
        <div className="flex flex-col gap-2">
          <label htmlFor="idea-new-link" className="text-sm font-medium text-text-primary">
            Reference links
          </label>
          <div className="flex gap-2">
            <input
              id="idea-new-link"
              type="url"
              value={newLink}
              onChange={(e) => setNewLink(e.target.value)}
              placeholder="https://…"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddLink();
                }
              }}
              className="min-h-10 min-w-0 flex-1 rounded-xl border border-border-strong bg-surface px-3.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
            />
            <button
              type="button"
              onClick={handleAddLink}
              className="pressable inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-border-strong bg-subtle px-3.5 text-sm font-medium text-text-primary hover:bg-accent-soft"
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

        {/* Linked Saved References from Reference Library */}
        {references.length > 0 ? (
          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium text-text-primary">
              Linked items from Reference Library
            </span>
            <ul className="grid max-h-40 gap-1.5 overflow-y-auto overscroll-contain rounded-xl border border-border-subtle bg-subtle p-2.5 sm:grid-cols-2">
              {references.map((ref) => {
                const checked = referenceIds.includes(ref.id);
                return (
                  <li key={ref.id}>
                    <label className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs hover:bg-surface">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleReference(ref.id)}
                        className="h-4 w-4 rounded accent-[var(--accent-solid)]"
                      />
                      <span className="truncate font-medium text-text-primary">{ref.title}</span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}

        <AttachmentPicker
          label="Images or attachments"
          attachments={attachments}
          onChange={setAttachments}
        />

        <div className="flex flex-wrap justify-end gap-2.5 border-t border-border-subtle pt-4">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="pressable min-h-11 cursor-pointer rounded-xl border border-border-strong bg-subtle px-4 text-sm font-medium text-text-primary hover:bg-accent-soft"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="pressable min-h-11 cursor-pointer rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? 'Saving…' : existingIdea ? 'Save changes' : 'Save idea'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
