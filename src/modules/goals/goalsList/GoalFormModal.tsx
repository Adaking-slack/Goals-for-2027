import { useEffect, useState, type FormEvent } from 'react';
import { Link2, Sparkles, Trash2 } from 'lucide-react';
import {
  GOAL_HEALTH_LABELS,
  GOAL_PRIORITY_LABELS,
  GOAL_STATUS_LABELS,
  PROGRESS_MODE_LABELS,
} from '../constants';
import { GOAL_TEMPLATES, type GoalTemplate } from '../templates';
import { AttachmentPicker } from '@/modules/content/components/AttachmentPicker';
import { ModalShell } from '@/modules/content/components/ModalShell';
import { normalizeUrl } from '@/modules/content/urlHelpers';
import type {
  AnnualGoal,
  GoalAttachment,
  GoalCategory,
  GoalHealth,
  GoalPriority,
  GoalStatus,
  ProgressCalculationMode,
} from '../types';

export interface GoalFormValues {
  title: string;
  description: string;
  year: number;
  categoryId: string | null;
  why: string;
  successCriteria: string;
  expectedOutcome: string;
  targetDate: string | null;
  priority: GoalPriority;
  status: GoalStatus;
  healthOverride: GoalHealth | null;
  progressMode: ProgressCalculationMode;
  manualProgress: number;
  notes: string;
  referenceLinks: string[];
  attachments: GoalAttachment[];
  template?: GoalTemplate | null;
}

interface GoalFormModalProps {
  open: boolean;
  onClose: () => void;
  existingGoal: AnnualGoal | null;
  defaultYear: number;
  categories: GoalCategory[];
  onSave: (values: GoalFormValues) => Promise<void>;
  onOpenCategories: () => void;
}

export function GoalFormModal({
  open,
  onClose,
  existingGoal,
  defaultYear,
  categories,
  onSave,
  onOpenCategories,
}: GoalFormModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [year, setYear] = useState(defaultYear);
  const [categoryId, setCategoryId] = useState('');
  const [why, setWhy] = useState('');
  const [successCriteria, setSuccessCriteria] = useState('');
  const [expectedOutcome, setExpectedOutcome] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [priority, setPriority] = useState<GoalPriority>('medium');
  const [status, setStatus] = useState<GoalStatus>('not_started');
  const [healthOverride, setHealthOverride] = useState<string>('');
  const [progressMode, setProgressMode] = useState<ProgressCalculationMode>('combined');
  const [manualProgress, setManualProgress] = useState(0);
  const [notes, setNotes] = useState('');
  const [referenceLinks, setReferenceLinks] = useState<string[]>([]);
  const [newLink, setNewLink] = useState('');
  const [attachments, setAttachments] = useState<GoalAttachment[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState<GoalTemplate | null>(null);
  const [applyTemplateScaffold, setApplyTemplateScaffold] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setNewLink('');
    setSelectedTemplate(null);
    setApplyTemplateScaffold(true);
    if (existingGoal) {
      setTitle(existingGoal.title);
      setDescription(existingGoal.description);
      setYear(existingGoal.year);
      setCategoryId(existingGoal.categoryId ?? '');
      setWhy(existingGoal.why);
      setSuccessCriteria(existingGoal.successCriteria);
      setExpectedOutcome(existingGoal.expectedOutcome);
      setTargetDate(existingGoal.targetDate ?? '');
      setPriority(existingGoal.priority);
      setStatus(existingGoal.status);
      setHealthOverride(existingGoal.healthOverride ?? '');
      setProgressMode(existingGoal.progressMode);
      setManualProgress(existingGoal.manualProgress);
      setNotes(existingGoal.notes);
      setReferenceLinks(existingGoal.referenceLinks);
      setAttachments(existingGoal.attachments);
    } else {
      setTitle('');
      setDescription('');
      setYear(defaultYear);
      setCategoryId(categories[0]?.id ?? '');
      setWhy('');
      setSuccessCriteria('');
      setExpectedOutcome('');
      setTargetDate(`${defaultYear}-12-31`);
      setPriority('medium');
      setStatus('not_started');
      setHealthOverride('');
      setProgressMode('combined');
      setManualProgress(0);
      setNotes('');
      setReferenceLinks([]);
      setAttachments([]);
    }
  }, [open, existingGoal, defaultYear, categories]);

  const applyTemplate = (tpl: GoalTemplate) => {
    setSelectedTemplate(tpl);
    setTitle(tpl.title);
    setDescription(tpl.description);
    setWhy(tpl.why);
    setSuccessCriteria(tpl.successCriteria);
    setExpectedOutcome(tpl.expectedOutcome);
    setPriority(tpl.priority);
    setProgressMode(tpl.progressMode);
    const matchingCategory = categories.find(
      (cat) => cat.name.toLowerCase() === tpl.categoryName.toLowerCase(),
    );
    if (matchingCategory) setCategoryId(matchingCategory.id);
    setError(null);
  };

  const handleAddLink = () => {
    const normalized = normalizeUrl(newLink);
    if (!normalized) return;
    if (!referenceLinks.includes(normalized)) {
      setReferenceLinks((prev) => [...prev, normalized]);
    }
    setNewLink('');
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) {
      setError('Enter a goal title.');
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
        year,
        categoryId: categoryId || null,
        why: why.trim(),
        successCriteria: successCriteria.trim(),
        expectedOutcome: expectedOutcome.trim(),
        targetDate: targetDate || null,
        priority,
        status,
        healthOverride: (healthOverride || null) as GoalHealth | null,
        progressMode,
        manualProgress: Math.max(0, Math.min(100, Number(manualProgress) || 0)),
        notes: notes.trim(),
        referenceLinks: finalLinks,
        attachments,
        template: !existingGoal && applyTemplateScaffold ? selectedTemplate : null,
      });
      onClose();
    } catch {
      setError('Unable to save this goal. Check available storage and try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={existingGoal ? 'Edit annual goal' : 'Create annual goal'}
      description="Only the goal title is required. You can break it down into objectives and milestones anytime."
      maxWidthClass="max-w-2xl"
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-5">
        {error ? (
          <p role="alert" className="rounded-xl bg-danger-bg px-3.5 py-2.5 text-sm font-medium text-danger-text">
            {error}
          </p>
        ) : null}

        {/* Optional Templates for New Goals */}
        {!existingGoal ? (
          <div className="flex flex-col gap-2 rounded-2xl bg-subtle p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-text-primary">
              <Sparkles className="h-3.5 w-3.5 text-accent-text" strokeWidth={1.75} aria-hidden="true" />
              Optional starting templates
            </div>
            <div className="flex flex-wrap gap-1.5">
              {GOAL_TEMPLATES.map((tpl) => {
                const active = selectedTemplate?.id === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => applyTemplate(tpl)}
                    className={`pressable min-h-8 cursor-pointer rounded-xl px-3 text-xs font-medium ${
                      active
                        ? 'bg-accent text-accent-ink'
                        : 'bg-surface text-text-primary hover:bg-accent-soft'
                    }`}
                  >
                    {tpl.label}
                  </button>
                );
              })}
            </div>
            {selectedTemplate ? (
              <label className="mt-1 flex cursor-pointer items-center gap-2 text-xs text-text-secondary">
                <input
                  type="checkbox"
                  checked={applyTemplateScaffold}
                  onChange={(e) => setApplyTemplateScaffold(e.target.checked)}
                  className="h-4 w-4 rounded accent-[var(--accent-solid)]"
                />
                <span>
                  Include starter quarters ({selectedTemplate.suggestedQuarters.length}) & milestones ({selectedTemplate.suggestedMilestones.length})
                </span>
              </label>
            ) : null}
          </div>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <label htmlFor="goal-title" className="text-sm font-medium text-text-primary">
            Goal title <span className="text-danger-text">*</span>
          </label>
          <input
            id="goal-title"
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (error) setError(null);
            }}
            placeholder="e.g. Complete my professional examinations"
            className="min-h-11 rounded-xl border border-border-strong bg-surface px-3.5 text-base font-medium text-text-primary placeholder:text-text-muted sm:text-sm"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="goal-year" className="text-sm font-medium text-text-primary">
              Year
            </label>
            <input
              id="goal-year"
              type="number"
              min={2000}
              max={2100}
              value={year}
              onChange={(e) => setYear(Number(e.target.value) || defaultYear)}
              className="tabular-nums min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
            />
          </div>

          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="goal-category" className="text-sm font-medium text-text-primary">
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
              id="goal-category"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
            >
              <option value="">Uncategorized</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="goal-priority" className="text-sm font-medium text-text-primary">
              Priority
            </label>
            <select
              id="goal-priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as GoalPriority)}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
            >
              {Object.entries(GOAL_PRIORITY_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="goal-status" className="text-sm font-medium text-text-primary">
              Status
            </label>
            <select
              id="goal-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as GoalStatus)}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
            >
              {Object.entries(GOAL_STATUS_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="goal-target-date" className="text-sm font-medium text-text-primary">
              Target date
            </label>
            <input
              id="goal-target-date"
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="goal-progress-mode" className="text-sm font-medium text-text-primary">
              Progress calculation
            </label>
            <select
              id="goal-progress-mode"
              value={progressMode}
              onChange={(e) => setProgressMode(e.target.value as ProgressCalculationMode)}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
            >
              {Object.entries(PROGRESS_MODE_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="goal-health-override" className="text-sm font-medium text-text-primary">
              Health indicator
            </label>
            <select
              id="goal-health-override"
              value={healthOverride}
              onChange={(e) => setHealthOverride(e.target.value)}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
            >
              <option value="">Automatic (schedule-aware)</option>
              {Object.entries(GOAL_HEALTH_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {progressMode === 'manual' ? (
          <div className="flex flex-col gap-2 rounded-2xl bg-subtle p-4">
            <div className="flex items-center justify-between text-sm font-medium text-text-primary">
              <label htmlFor="goal-manual-pct">Manual completion percentage</label>
              <span className="tabular-nums font-semibold text-accent-text">
                {manualProgress}%
              </span>
            </div>
            <input
              id="goal-manual-pct"
              type="range"
              min={0}
              max={100}
              step={1}
              value={manualProgress}
              onChange={(e) => setManualProgress(Number(e.target.value))}
              className="w-full accent-[var(--accent-solid)]"
            />
          </div>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <label htmlFor="goal-description" className="text-sm font-medium text-text-primary">
            Detailed description
          </label>
          <textarea
            id="goal-description"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What is the full scope of this goal?"
            className="rounded-xl border border-border-subtle bg-surface px-3.5 py-2.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="goal-why" className="text-sm font-medium text-text-primary">
            Why I want to achieve it
          </label>
          <textarea
            id="goal-why"
            rows={2}
            value={why}
            onChange={(e) => setWhy(e.target.value)}
            placeholder="Your core motivation…"
            className="rounded-xl border border-border-subtle bg-surface px-3.5 py-2.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="goal-success" className="text-sm font-medium text-text-primary">
              What success looks like
            </label>
            <textarea
              id="goal-success"
              rows={2}
              value={successCriteria}
              onChange={(e) => setSuccessCriteria(e.target.value)}
              placeholder="Clear completion criteria…"
              className="rounded-xl border border-border-subtle bg-surface px-3.5 py-2 text-base text-text-primary placeholder:text-text-muted sm:text-xs"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="goal-outcome" className="text-sm font-medium text-text-primary">
              Expected outcome
            </label>
            <textarea
              id="goal-outcome"
              rows={2}
              value={expectedOutcome}
              onChange={(e) => setExpectedOutcome(e.target.value)}
              placeholder="Result or transformation…"
              className="rounded-xl border border-border-subtle bg-surface px-3.5 py-2 text-base text-text-primary placeholder:text-text-muted sm:text-xs"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="goal-notes" className="text-sm font-medium text-text-primary">
            Related notes
          </label>
          <textarea
            id="goal-notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Resources, constraints, ideas…"
            className="rounded-xl border border-border-subtle bg-surface px-3.5 py-2 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
          />
        </div>

        {/* Reference Links */}
        <div className="flex flex-col gap-2">
          <label htmlFor="goal-new-link" className="text-sm font-medium text-text-primary">
            Reference links
          </label>
          <div className="flex gap-2">
            <input
              id="goal-new-link"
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
                    onClick={() => setReferenceLinks((prev) => prev.filter((l) => l !== url))}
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

        <AttachmentPicker
          label="Attachments or images"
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
            {saving ? 'Saving…' : existingGoal ? 'Save changes' : 'Create goal'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
