import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { BUILT_IN_PLATFORMS } from '../constants';
import { ModalShell } from '../components/ModalShell';
import type { ContentCustomOption, ContentItem, PerformanceRecord } from '../types';

export interface PerformanceFormValues {
  contentItemId: string;
  newItemTitle?: string;
  platform: string | null;
  publicationDate: string | null;
  views: number | null;
  likes: number | null;
  comments: number | null;
  shares: number | null;
  saves: number | null;
  reach: number | null;
  impressions: number | null;
  followersGained: number | null;
  observations: string;
}

interface PerformanceFormModalProps {
  open: boolean;
  onClose: () => void;
  existingRecord: PerformanceRecord | null;
  preselectedContentId: string | null;
  contentItems: ContentItem[];
  customOptions: ContentCustomOption[];
  onSave: (values: PerformanceFormValues) => Promise<void>;
}

function parseOptionalNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num < 0) return null;
  return Math.round(num);
}

export function PerformanceFormModal({
  open,
  onClose,
  existingRecord,
  preselectedContentId,
  contentItems,
  customOptions,
  onSave,
}: PerformanceFormModalProps) {
  const [contentItemId, setContentItemId] = useState('');
  const [newItemTitle, setNewItemTitle] = useState('');
  const [platform, setPlatform] = useState('');
  const [publicationDate, setPublicationDate] = useState('');
  const [views, setViews] = useState('');
  const [likes, setLikes] = useState('');
  const [comments, setComments] = useState('');
  const [shares, setShares] = useState('');
  const [saves, setSaves] = useState('');
  const [reach, setReach] = useState('');
  const [impressions, setImpressions] = useState('');
  const [followersGained, setFollowersGained] = useState('');
  const [observations, setObservations] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const activeItems = useMemo(
    () =>
      contentItems
        .filter((item) => !item.archivedAt)
        .sort((a, b) => {
          // Put published items first for easy selection
          if (a.productionStage === 'published' && b.productionStage !== 'published') return -1;
          if (b.productionStage === 'published' && a.productionStage !== 'published') return 1;
          return b.updatedAt.localeCompare(a.updatedAt);
        }),
    [contentItems],
  );

  const platformOptions = useMemo(() => {
    const extras = customOptions.filter((o) => o.kind === 'platform').map((o) => o.label);
    return Array.from(new Set([...BUILT_IN_PLATFORMS, ...extras]));
  }, [customOptions]);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setNewItemTitle('');
    if (existingRecord) {
      setContentItemId(existingRecord.contentItemId);
      setPlatform(existingRecord.platform ?? '');
      setPublicationDate(existingRecord.publicationDate ?? '');
      setViews(existingRecord.views !== null ? String(existingRecord.views) : '');
      setLikes(existingRecord.likes !== null ? String(existingRecord.likes) : '');
      setComments(existingRecord.comments !== null ? String(existingRecord.comments) : '');
      setShares(existingRecord.shares !== null ? String(existingRecord.shares) : '');
      setSaves(existingRecord.saves !== null ? String(existingRecord.saves) : '');
      setReach(existingRecord.reach !== null ? String(existingRecord.reach) : '');
      setImpressions(existingRecord.impressions !== null ? String(existingRecord.impressions) : '');
      setFollowersGained(
        existingRecord.followersGained !== null ? String(existingRecord.followersGained) : '',
      );
      setObservations(existingRecord.observations);
    } else {
      const targetId = preselectedContentId ?? '';
      const matched = activeItems.find((i) => i.id === targetId);
      setContentItemId(matched ? matched.id : '');
      setPlatform(matched?.platform ?? '');
      setPublicationDate(
        matched?.publicationDate ?? matched?.publishedAt?.slice(0, 10) ?? '',
      );
      setViews('');
      setLikes('');
      setComments('');
      setShares('');
      setSaves('');
      setReach('');
      setImpressions('');
      setFollowersGained('');
      setObservations('');
    }
  }, [open, existingRecord, preselectedContentId, activeItems]);

  const handleSelectItem = (nextId: string) => {
    setContentItemId(nextId);
    const matched = activeItems.find((i) => i.id === nextId);
    if (matched) {
      setPlatform(matched.platform ?? platform);
      setPublicationDate(
        matched.publicationDate ?? matched.publishedAt?.slice(0, 10) ?? publicationDate,
      );
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!existingRecord && !contentItemId && !newItemTitle.trim()) {
      setError('Select an existing content item or enter a title for a new published post.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onSave({
        contentItemId,
        newItemTitle: !contentItemId ? newItemTitle.trim() : undefined,
        platform: platform || null,
        publicationDate: publicationDate || null,
        views: parseOptionalNumber(views),
        likes: parseOptionalNumber(likes),
        comments: parseOptionalNumber(comments),
        shares: parseOptionalNumber(shares),
        saves: parseOptionalNumber(saves),
        reach: parseOptionalNumber(reach),
        impressions: parseOptionalNumber(impressions),
        followersGained: parseOptionalNumber(followersGained),
        observations: observations.trim(),
      });
      onClose();
    } catch {
      setError('Unable to save performance metrics. Try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={existingRecord ? 'Edit performance record' : 'Record content performance'}
      description="All metrics are optional — fill in whichever numbers the platform provides."
      maxWidthClass="max-w-2xl"
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4">
        {error ? (
          <p role="alert" className="rounded-xl bg-danger-bg px-3.5 py-2.5 text-sm font-medium text-danger-text">
            {error}
          </p>
        ) : null}

        {!existingRecord ? (
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="perf-item" className="text-sm font-medium text-text-primary">
                Linked content piece
              </label>
              <select
                id="perf-item"
                value={contentItemId}
                onChange={(e) => handleSelectItem(e.target.value)}
                className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
              >
                <option value="">Create a new published entry…</option>
                {activeItems.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title}
                    {item.productionStage === 'published' ? ' (Published)' : ''}
                  </option>
                ))}
              </select>
            </div>

            {!contentItemId ? (
              <div className="flex flex-col gap-1.5">
                <label htmlFor="perf-new-title" className="text-sm font-medium text-text-primary">
                  Content title <span className="text-danger-text">*</span>
                </label>
                <input
                  id="perf-new-title"
                  type="text"
                  value={newItemTitle}
                  onChange={(e) => {
                    setNewItemTitle(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="e.g. How I organize my week in 20 minutes"
                  className="min-h-11 rounded-xl border border-border-strong bg-surface px-3.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
                />
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="perf-platform" className="text-sm font-medium text-text-primary">
              Platform
            </label>
            <select
              id="perf-platform"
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
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="perf-pub-date" className="text-sm font-medium text-text-primary">
              Publication date
            </label>
            <input
              id="perf-pub-date"
              type="date"
              value={publicationDate}
              onChange={(e) => setPublicationDate(e.target.value)}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
            />
          </div>
        </div>

        {/* Flexible Manual Metrics */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {(
            [
              ['views', 'Views', views, setViews],
              ['likes', 'Likes', likes, setLikes],
              ['comments', 'Comments', comments, setComments],
              ['shares', 'Shares', shares, setShares],
              ['saves', 'Saves', saves, setSaves],
              ['reach', 'Reach', reach, setReach],
              ['impressions', 'Impressions', impressions, setImpressions],
              ['followers', 'Followers gained', followersGained, setFollowersGained],
            ] as const
          ).map(([id, label, value, setter]) => (
            <div key={id} className="flex flex-col gap-1">
              <label htmlFor={`perf-${id}`} className="text-xs font-medium text-text-secondary">
                {label}
              </label>
              <input
                id={`perf-${id}`}
                type="number"
                inputMode="numeric"
                min={0}
                value={value}
                onChange={(e) => setter(e.target.value)}
                placeholder="—"
                className="min-h-10 rounded-xl border border-border-subtle bg-surface px-3 text-base tabular-nums text-text-primary placeholder:text-text-muted sm:text-sm"
              />
            </div>
          ))}
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="perf-observations" className="text-sm font-medium text-text-primary">
            Observations & lessons learned
          </label>
          <textarea
            id="perf-observations"
            rows={3}
            value={observations}
            onChange={(e) => setObservations(e.target.value)}
            placeholder="Did the hook, topic, format, or storytelling approach stand out?"
            className="rounded-xl border border-border-subtle bg-surface px-3.5 py-2.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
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
            {saving ? 'Saving…' : existingRecord ? 'Save changes' : 'Save metrics'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
