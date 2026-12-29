import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  CheckSquare,
  Link2,
  Plus,
  Square,
  Trash2,
} from 'lucide-react';
import {
  BUILT_IN_FORMATS,
  BUILT_IN_PLATFORMS,
  PRODUCTION_STAGES,
  createDefaultChecklist,
} from '../constants';
import { AttachmentPicker } from '../components/AttachmentPicker';
import { ModalShell } from '../components/ModalShell';
import type {
  ContentAttachment,
  ContentCustomOption,
  ContentItem,
  ContentReference,
  ProductionChecklistItem,
  ProductionStage,
} from '../types';
import { normalizeUrl } from '../urlHelpers';

export interface ContentDetailValues {
  title: string;
  description: string;
  platform: string | null;
  format: string | null;
  objective: string;
  targetAudience: string;
  script: string;
  caption: string;
  researchNotes: string;
  productionNotes: string;
  editingNotes: string;
  publicationDate: string | null;
  publicationTime: string | null;
  productionStage: ProductionStage;
  referenceLinks: string[];
  referenceIds: string[];
  attachments: ContentAttachment[];
  checklist: ProductionChecklistItem[];
}

interface ContentDetailModalProps {
  open: boolean;
  onClose: () => void;
  existingItem: ContentItem | null;
  defaultStage: ProductionStage;
  customOptions: ContentCustomOption[];
  references: ContentReference[];
  onSave: (values: ContentDetailValues) => Promise<void>;
  onDelete?: (item: ContentItem) => void;
  onAddCustomOption: (kind: 'platform' | 'format', label: string) => Promise<ContentCustomOption>;
}

export function ContentDetailModal({
  open,
  onClose,
  existingItem,
  defaultStage,
  customOptions,
  references,
  onSave,
  onDelete,
  onAddCustomOption,
}: ContentDetailModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [platform, setPlatform] = useState('');
  const [format, setFormat] = useState('');
  const [objective, setObjective] = useState('');
  const [targetAudience, setTargetAudience] = useState('');
  const [script, setScript] = useState('');
  const [caption, setCaption] = useState('');
  const [researchNotes, setResearchNotes] = useState('');
  const [productionNotes, setProductionNotes] = useState('');
  const [editingNotes, setEditingNotes] = useState('');
  const [publicationDate, setPublicationDate] = useState('');
  const [publicationTime, setPublicationTime] = useState('');
  const [productionStage, setProductionStage] = useState<ProductionStage>(defaultStage);
  const [referenceLinks, setReferenceLinks] = useState<string[]>([]);
  const [newLink, setNewLink] = useState('');
  const [referenceIds, setReferenceIds] = useState<string[]>([]);
  const [attachments, setAttachments] = useState<ContentAttachment[]>([]);
  const [checklist, setChecklist] = useState<ProductionChecklistItem[]>([]);
  const [newTaskLabel, setNewTaskLabel] = useState('');
  const [customPlatformDraft, setCustomPlatformDraft] = useState('');
  const [customFormatDraft, setCustomFormatDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setNewLink('');
    setNewTaskLabel('');
    setCustomPlatformDraft('');
    setCustomFormatDraft('');
    if (existingItem) {
      setTitle(existingItem.title);
      setDescription(existingItem.description);
      setPlatform(existingItem.platform ?? '');
      setFormat(existingItem.format ?? '');
      setObjective(existingItem.objective);
      setTargetAudience(existingItem.targetAudience);
      setScript(existingItem.script);
      setCaption(existingItem.caption);
      setResearchNotes(existingItem.researchNotes);
      setProductionNotes(existingItem.productionNotes);
      setEditingNotes(existingItem.editingNotes);
      setPublicationDate(existingItem.publicationDate ?? '');
      setPublicationTime(existingItem.publicationTime ?? '');
      setProductionStage(existingItem.productionStage);
      setReferenceLinks(existingItem.referenceLinks);
      setReferenceIds(existingItem.referenceIds);
      setAttachments(existingItem.attachments);
      setChecklist(
        existingItem.checklist.length > 0
          ? existingItem.checklist
          : createDefaultChecklist(),
      );
    } else {
      setTitle('');
      setDescription('');
      setPlatform('');
      setFormat('');
      setObjective('');
      setTargetAudience('');
      setScript('');
      setCaption('');
      setResearchNotes('');
      setProductionNotes('');
      setEditingNotes('');
      setPublicationDate('');
      setPublicationTime('');
      setProductionStage(defaultStage);
      setReferenceLinks([]);
      setReferenceIds([]);
      setAttachments([]);
      setChecklist(createDefaultChecklist());
    }
  }, [open, existingItem, defaultStage]);

  const platformOptions = useMemo(() => {
    const extras = customOptions.filter((o) => o.kind === 'platform').map((o) => o.label);
    return Array.from(new Set([...BUILT_IN_PLATFORMS, ...extras]));
  }, [customOptions]);

  const formatOptions = useMemo(() => {
    const extras = customOptions.filter((o) => o.kind === 'format').map((o) => o.label);
    return Array.from(new Set([...BUILT_IN_FORMATS, ...extras]));
  }, [customOptions]);

  const completedTasks = checklist.filter((task) => task.completed).length;
  const checklistPct =
    checklist.length === 0 ? 0 : Math.round((completedTasks / checklist.length) * 100);

  const toggleChecklistTask = (id: string) => {
    setChecklist((prev) =>
      prev.map((task) => (task.id === id ? { ...task, completed: !task.completed } : task)),
    );
  };

  const addChecklistTask = () => {
    const trimmed = newTaskLabel.trim();
    if (!trimmed) return;
    setChecklist((prev) => [
      ...prev,
      {
        id: `chk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        label: trimmed,
        completed: false,
      },
    ]);
    setNewTaskLabel('');
  };

  const handleAddLink = () => {
    const normalized = normalizeUrl(newLink);
    if (!normalized) return;
    if (!referenceLinks.includes(normalized)) {
      setReferenceLinks((prev) => [...prev, normalized]);
    }
    setNewLink('');
  };

  const toggleReference = (refId: string) => {
    setReferenceIds((prev) =>
      prev.includes(refId) ? prev.filter((id) => id !== refId) : [...prev, refId],
    );
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) {
      setError('Enter a content title.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const pendingLink = newLink.trim() ? normalizeUrl(newLink) : null;
      const finalLinks =
        pendingLink && !referenceLinks.includes(pendingLink)
          ? [...referenceLinks, pendingLink]
          : referenceLinks;

      await onSave({
        title: title.trim(),
        description: description.trim(),
        platform: platform || null,
        format: format || null,
        objective: objective.trim(),
        targetAudience: targetAudience.trim(),
        script,
        caption,
        researchNotes,
        productionNotes,
        editingNotes,
        publicationDate: publicationDate || null,
        publicationTime: publicationTime || null,
        productionStage,
        referenceLinks: finalLinks,
        referenceIds,
        attachments,
        checklist,
      });
      onClose();
    } catch {
      setError('Unable to save this content workspace. Try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={existingItem ? 'Content workspace' : 'New production item'}
      description="Manage script, notes, checklist, references, and publication schedule in one record."
      maxWidthClass="max-w-3xl"
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-5">
        {error ? (
          <p role="alert" className="rounded-xl bg-danger-bg px-3.5 py-2.5 text-sm font-medium text-danger-text">
            {error}
          </p>
        ) : null}

        {/* Core Metadata */}
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="prod-title" className="text-sm font-medium text-text-primary">
              Content title <span className="text-danger-text">*</span>
            </label>
            <input
              id="prod-title"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError(null);
              }}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3.5 text-base font-medium text-text-primary sm:text-sm"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="prod-stage" className="text-sm font-medium text-text-primary">
                Production status
              </label>
              <select
                id="prod-stage"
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

            <div className="flex flex-col gap-1.5">
              <label htmlFor="prod-pub-date" className="text-sm font-medium text-text-primary">
                Publication date
              </label>
              <input
                id="prod-pub-date"
                type="date"
                value={publicationDate}
                onChange={(e) => setPublicationDate(e.target.value)}
                className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="prod-pub-time" className="text-sm font-medium text-text-primary">
                Time (optional)
              </label>
              <input
                id="prod-pub-time"
                type="time"
                value={publicationTime}
                onChange={(e) => setPublicationTime(e.target.value)}
                className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="prod-platform" className="text-sm font-medium text-text-primary">
                Platform
              </label>
              <select
                id="prod-platform"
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
                  placeholder="Custom platform…"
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
              <label htmlFor="prod-format" className="text-sm font-medium text-text-primary">
                Content format
              </label>
              <select
                id="prod-format"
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
                  placeholder="Custom format…"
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

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="prod-objective" className="text-sm font-medium text-text-primary">
                Content objective
              </label>
              <input
                id="prod-objective"
                type="text"
                value={objective}
                onChange={(e) => setObjective(e.target.value)}
                placeholder="e.g. Educate, inspire, generate leads"
                className="min-h-10 rounded-xl border border-border-subtle bg-surface px-3.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="prod-audience" className="text-sm font-medium text-text-primary">
                Target audience
              </label>
              <input
                id="prod-audience"
                type="text"
                value={targetAudience}
                onChange={(e) => setTargetAudience(e.target.value)}
                placeholder="e.g. Busy creators, junior designers"
                className="min-h-10 rounded-xl border border-border-subtle bg-surface px-3.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="prod-description" className="text-sm font-medium text-text-primary">
              Description
            </label>
            <textarea
              id="prod-description"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Core angle and summary…"
              className="rounded-xl border border-border-subtle bg-surface px-3.5 py-2.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
            />
          </div>
        </div>

        {/* Flexible Production Checklist */}
        <section
          aria-labelledby="prod-checklist-heading"
          className="flex flex-col gap-3 rounded-2xl border border-border-subtle bg-subtle p-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 id="prod-checklist-heading" className="text-sm font-semibold text-text-primary">
              Production checklist
            </h3>
            <span className="tabular-nums text-xs font-semibold text-accent-text">
              {completedTasks}/{checklist.length} ({checklistPct}%)
            </span>
          </div>

          <div className="h-2 overflow-hidden rounded-full bg-surface" aria-hidden="true">
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-200 ease-[var(--ease-out)] motion-reduce:transition-none"
              style={{ width: `${checklistPct}%` }}
            />
          </div>

          <ul className="flex flex-col gap-1.5">
            {checklist.map((task) => (
              <li
                key={task.id}
                className="flex items-center justify-between gap-2 rounded-xl bg-surface px-3 py-2"
              >
                <button
                  type="button"
                  onClick={() => toggleChecklistTask(task.id)}
                  className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-start"
                >
                  {task.completed ? (
                    <CheckSquare
                      className="h-4.5 w-4.5 shrink-0 text-accent-text"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                  ) : (
                    <Square
                      className="h-4.5 w-4.5 shrink-0 text-text-muted"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  )}
                  <span
                    className={`truncate text-sm ${
                      task.completed
                        ? 'text-text-muted line-through'
                        : 'font-medium text-text-primary'
                    }`}
                  >
                    {task.label}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setChecklist((prev) => prev.filter((item) => item.id !== task.id))
                  }
                  aria-label={`Remove task ${task.label}`}
                  className="pressable inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-text-muted hover:bg-danger-bg hover:text-danger-text"
                >
                  <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>

          <div className="flex gap-2">
            <input
              type="text"
              value={newTaskLabel}
              onChange={(e) => setNewTaskLabel(e.target.value)}
              placeholder="Add custom checklist step…"
              aria-label="Add custom checklist step"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addChecklistTask();
                }
              }}
              className="min-h-9 min-w-0 flex-1 rounded-xl border border-border-subtle bg-surface px-3 text-base text-text-primary placeholder:text-text-muted sm:text-xs"
            />
            <button
              type="button"
              onClick={addChecklistTask}
              className="pressable inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1 rounded-xl bg-accent-soft px-3 text-xs font-semibold text-accent-text hover:opacity-90"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
              Add
            </button>
          </div>
        </section>

        {/* Script & Caption */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="prod-script" className="text-sm font-medium text-text-primary">
              Script
            </label>
            <textarea
              id="prod-script"
              rows={5}
              value={script}
              onChange={(e) => setScript(e.target.value)}
              placeholder="Hook, talking points, CTA…"
              className="rounded-xl border border-border-subtle bg-surface px-3.5 py-2.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="prod-caption" className="text-sm font-medium text-text-primary">
              Caption
            </label>
            <textarea
              id="prod-caption"
              rows={5}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Post caption, description, hashtags…"
              className="rounded-xl border border-border-subtle bg-surface px-3.5 py-2.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
            />
          </div>
        </div>

        {/* Stage Notes */}
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="prod-research-notes" className="text-sm font-medium text-text-primary">
              Research notes
            </label>
            <textarea
              id="prod-research-notes"
              rows={3}
              value={researchNotes}
              onChange={(e) => setResearchNotes(e.target.value)}
              placeholder="Facts, sources, quotes…"
              className="rounded-xl border border-border-subtle bg-surface px-3 py-2 text-base text-text-primary placeholder:text-text-muted sm:text-xs"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="prod-production-notes" className="text-sm font-medium text-text-primary">
              Production notes
            </label>
            <textarea
              id="prod-production-notes"
              rows={3}
              value={productionNotes}
              onChange={(e) => setProductionNotes(e.target.value)}
              placeholder="Shots, props, lighting, B-roll…"
              className="rounded-xl border border-border-subtle bg-surface px-3 py-2 text-base text-text-primary placeholder:text-text-muted sm:text-xs"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="prod-editing-notes" className="text-sm font-medium text-text-primary">
              Editing notes
            </label>
            <textarea
              id="prod-editing-notes"
              rows={3}
              value={editingNotes}
              onChange={(e) => setEditingNotes(e.target.value)}
              placeholder="Cuts, pacing, music, captions…"
              className="rounded-xl border border-border-subtle bg-surface px-3 py-2 text-base text-text-primary placeholder:text-text-muted sm:text-xs"
            />
          </div>
        </div>

        {/* External Reference Links */}
        <div className="flex flex-col gap-2">
          <label htmlFor="prod-new-link" className="text-sm font-medium text-text-primary">
            Reference links
          </label>
          <div className="flex gap-2">
            <input
              id="prod-new-link"
              type="url"
              value={newLink}
              onChange={(e) => setNewLink(e.target.value)}
              placeholder="https://…"
              className="min-h-10 min-w-0 flex-1 rounded-xl border border-border-subtle bg-surface px-3.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
            />
            <button
              type="button"
              onClick={handleAddLink}
              className="pressable min-h-10 shrink-0 cursor-pointer rounded-xl border border-border-strong bg-subtle px-3.5 text-sm font-medium text-text-primary hover:bg-accent-soft"
            >
              Add
            </button>
          </div>
          {referenceLinks.length > 0 ? (
            <ul className="flex flex-col gap-1.5">
              {referenceLinks.map((url) => (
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
                    onClick={() =>
                      setReferenceLinks((prev) => prev.filter((l) => l !== url))
                    }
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

        {/* Linked Library References */}
        {references.length > 0 ? (
          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium text-text-primary">
              Linked items from Reference Library
            </span>
            <ul className="grid max-h-36 gap-1.5 overflow-y-auto overscroll-contain rounded-xl border border-border-subtle bg-subtle p-2.5 sm:grid-cols-2">
              {references.map((ref) => (
                <li key={ref.id}>
                  <label className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs hover:bg-surface">
                    <input
                      type="checkbox"
                      checked={referenceIds.includes(ref.id)}
                      onChange={() => toggleReference(ref.id)}
                      className="h-4 w-4 rounded accent-[var(--accent-solid)]"
                    />
                    <span className="truncate font-medium text-text-primary">{ref.title}</span>
                  </label>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <AttachmentPicker
          label="Attachments & visual assets"
          attachments={attachments}
          onChange={setAttachments}
        />

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-border-subtle pt-4">
          <div className="flex flex-wrap items-center gap-2">
            {existingItem && onDelete ? (
              <button
                type="button"
                onClick={() => onDelete(existingItem)}
                className="pressable inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-danger-bg px-3.5 text-sm font-medium text-danger-text hover:opacity-90"
              >
                <Trash2 className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                Delete
              </button>
            ) : null}

            {existingItem && productionStage === 'published' ? (
              <Link
                to={`/content/performance?item=${encodeURIComponent(existingItem.id)}`}
                className="pressable inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-accent-soft px-3.5 text-sm font-semibold text-accent-text hover:opacity-90"
              >
                <BarChart3 className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                Log performance
              </Link>
            ) : null}
          </div>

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
              {saving ? 'Saving…' : 'Save workspace'}
            </button>
          </div>
        </div>
      </form>
    </ModalShell>
  );
}
