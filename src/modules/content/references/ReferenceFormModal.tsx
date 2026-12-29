import { useEffect, useState, type FormEvent } from 'react';
import { REFERENCE_SOURCE_PLATFORMS } from '../constants';
import { formatShortDate } from '../dates';
import { AttachmentPicker } from '../components/AttachmentPicker';
import { ModalShell } from '../components/ModalShell';
import type {
  ContentAttachment,
  ContentReference,
  ReferenceCollection,
} from '../types';
import { detectReferencePlatform, isValidUrl, normalizeUrl, parseTagsInput } from '../urlHelpers';

export interface ReferenceFormValues {
  title: string;
  url: string;
  platform: string;
  description: string;
  whySaved: string;
  whatInteresting: string;
  potentialIdeas: string;
  collectionId: string | null;
  tags: string[];
  screenshots: ContentAttachment[];
}

interface ReferenceFormModalProps {
  open: boolean;
  onClose: () => void;
  existingRef: ContentReference | null;
  collections: ReferenceCollection[];
  onSave: (values: ReferenceFormValues) => Promise<void>;
  onOpenCollections: () => void;
}

export function ReferenceFormModal({
  open,
  onClose,
  existingRef,
  collections,
  onSave,
  onOpenCollections,
}: ReferenceFormModalProps) {
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [platform, setPlatform] = useState<string>('Website');
  const [collectionId, setCollectionId] = useState('');
  const [description, setDescription] = useState('');
  const [whySaved, setWhySaved] = useState('');
  const [whatInteresting, setWhatInteresting] = useState('');
  const [potentialIdeas, setPotentialIdeas] = useState('');
  const [tagsRaw, setTagsRaw] = useState('');
  const [screenshots, setScreenshots] = useState<ContentAttachment[]>([]);
  const [platformTouched, setPlatformTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (existingRef) {
      setTitle(existingRef.title);
      setUrl(existingRef.url);
      setPlatform(existingRef.platform);
      setCollectionId(existingRef.collectionId ?? '');
      setDescription(existingRef.description);
      setWhySaved(existingRef.whySaved);
      setWhatInteresting(existingRef.whatInteresting);
      setPotentialIdeas(existingRef.potentialIdeas);
      setTagsRaw(existingRef.tags.join(', '));
      setScreenshots(existingRef.screenshots);
      setPlatformTouched(true);
    } else {
      setTitle('');
      setUrl('');
      setPlatform('Website');
      setCollectionId('');
      setDescription('');
      setWhySaved('');
      setWhatInteresting('');
      setPotentialIdeas('');
      setTagsRaw('');
      setScreenshots([]);
      setPlatformTouched(false);
    }
  }, [open, existingRef]);

  const handleUrlBlur = () => {
    if (!url.trim() || platformTouched) return;
    const detected = detectReferencePlatform(url);
    if (detected) setPlatform(detected);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) {
      setError('Enter a title for this reference.');
      return;
    }
    if (url.trim() && !isValidUrl(url)) {
      setError('Enter a valid URL (for example https://example.com/post).');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onSave({
        title: title.trim(),
        url: url.trim() ? normalizeUrl(url) : '',
        platform,
        collectionId: collectionId || null,
        description: description.trim(),
        whySaved: whySaved.trim(),
        whatInteresting: whatInteresting.trim(),
        potentialIdeas: potentialIdeas.trim(),
        tags: parseTagsInput(tagsRaw),
        screenshots,
      });
      onClose();
    } catch {
      setError('Unable to save this reference. Check available storage and try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={existingRef ? 'Edit reference' : 'Save reference'}
      description={
        existingRef
          ? `Saved ${formatShortDate(existingRef.savedAt.slice(0, 10))}`
          : 'Keep the original link and capture why it stood out so you can turn it into future content.'
      }
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-5">
        {error ? (
          <p role="alert" className="rounded-xl bg-danger-bg px-3.5 py-2.5 text-sm font-medium text-danger-text">
            {error}
          </p>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <label htmlFor="ref-title" className="text-sm font-medium text-text-primary">
            Reference title <span className="text-danger-text">*</span>
          </label>
          <input
            id="ref-title"
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (error) setError(null);
            }}
            placeholder="e.g. Crisp 3-second hook breakdown"
            className="min-h-11 rounded-xl border border-border-strong bg-surface px-3.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="ref-url" className="text-sm font-medium text-text-primary">
            Original URL
          </label>
          <input
            id="ref-url"
            type="text"
            inputMode="url"
            value={url}
            onChange={(e) => {
              setUrl(e.target.value);
              if (error) setError(null);
            }}
            onBlur={handleUrlBlur}
            placeholder="https://www.tiktok.com/..."
            className="min-h-11 rounded-xl border border-border-strong bg-surface px-3.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
          />
          <p className="text-xs text-text-muted">
            Always stored directly even when platforms block automatic previews.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="ref-platform" className="text-sm font-medium text-text-primary">
              Source platform
            </label>
            <select
              id="ref-platform"
              value={platform}
              onChange={(e) => {
                setPlatform(e.target.value);
                setPlatformTouched(true);
              }}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
            >
              {REFERENCE_SOURCE_PLATFORMS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="ref-collection" className="text-sm font-medium text-text-primary">
                Collection
              </label>
              <button
                type="button"
                onClick={onOpenCollections}
                className="cursor-pointer text-xs font-medium text-accent-text hover:underline"
              >
                Manage
              </button>
            </div>
            <select
              id="ref-collection"
              value={collectionId}
              onChange={(e) => setCollectionId(e.target.value)}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
            >
              <option value="">No collection</option>
              {collections.map((col) => (
                <option key={col.id} value={col.id}>
                  {col.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="ref-description" className="text-sm font-medium text-text-primary">
            Description
          </label>
          <textarea
            id="ref-description"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Brief summary of the piece…"
            className="rounded-xl border border-border-strong bg-surface px-3.5 py-2.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="ref-why" className="text-sm font-medium text-text-primary">
              Why I saved it
            </label>
            <textarea
              id="ref-why"
              rows={2}
              value={whySaved}
              onChange={(e) => setWhySaved(e.target.value)}
              placeholder="What caught your attention?"
              className="rounded-xl border border-border-strong bg-surface px-3.5 py-2.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="ref-interesting" className="text-sm font-medium text-text-primary">
              What I found interesting
            </label>
            <textarea
              id="ref-interesting"
              rows={2}
              value={whatInteresting}
              onChange={(e) => setWhatInteresting(e.target.value)}
              placeholder="Pacing, framing, transition, structure…"
              className="rounded-xl border border-border-strong bg-surface px-3.5 py-2.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="ref-ideas" className="text-sm font-medium text-text-primary">
            Ideas I could develop from it
          </label>
          <textarea
            id="ref-ideas"
            rows={2}
            value={potentialIdeas}
            onChange={(e) => setPotentialIdeas(e.target.value)}
            placeholder="Angles or adaptations you want to try…"
            className="rounded-xl border border-border-strong bg-surface px-3.5 py-2.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="ref-tags" className="text-sm font-medium text-text-primary">
            Tags
          </label>
          <input
            id="ref-tags"
            type="text"
            value={tagsRaw}
            onChange={(e) => setTagsRaw(e.target.value)}
            placeholder="Comma-separated, e.g. hook, pacing, color-grading"
            className="min-h-11 rounded-xl border border-border-strong bg-surface px-3.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
          />
        </div>

        <AttachmentPicker
          label="Screenshots or visual references"
          attachments={screenshots}
          onChange={setScreenshots}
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
            {saving ? 'Saving…' : existingRef ? 'Save changes' : 'Save reference'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
