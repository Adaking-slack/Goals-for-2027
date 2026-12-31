import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  FileText,
  Image as ImageIcon,
  ImagePlus,
  Link2,
  Quote,
  Trash2,
} from 'lucide-react';
import { MOODBOARD_ITEM_TYPE_LABELS } from '../constants';
import { ModalShell } from '@/modules/content/components/ModalShell';
import {
  detectReferencePlatform,
  isValidUrl,
  normalizeUrl,
  parseTagsInput,
} from '@/modules/content/urlHelpers';
import type {
  MoodBoard,
  MoodBoardCollection,
  MoodBoardItem,
  MoodBoardItemType,
} from '../types';

export interface UploadedImageDraft {
  name: string;
  mimeType: string;
  dataUrl: string;
}

export interface AddEditItemPayload {
  type: MoodBoardItemType;
  title: string;
  description: string;
  body: string;
  attribution: string;
  sourceUrl: string | null;
  sourcePlatform: string | null;
  notes: string;
  tags: string[];
  collectionId: string | null;
  targetBoardId: string;
  /** Used when editing an existing item or replacing its single image. */
  imageDataUrl: string | null;
  imageMimeType: string | null;
  /** Used when adding multiple images at once. */
  batchImages?: UploadedImageDraft[];
}

interface AddEditItemModalProps {
  open: boolean;
  onClose: () => void;
  currentBoardId: string;
  allBoards: MoodBoard[];
  collections: MoodBoardCollection[];
  existingItem: MoodBoardItem | null;
  defaultType?: MoodBoardItemType;
  onSave: (payload: AddEditItemPayload) => Promise<void>;
  onDelete?: (item: MoodBoardItem) => void;
}

const MAX_IMAGE_BYTES = 3 * 1024 * 1024;

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.readAsDataURL(file);
  });
}

const TYPE_ICONS: Record<MoodBoardItemType, typeof ImageIcon> = {
  image: ImageIcon,
  external_image: ImageIcon,
  text: FileText,
  quote: Quote,
  link: Link2,
};

export function AddEditItemModal({
  open,
  onClose,
  currentBoardId,
  allBoards,
  collections,
  existingItem,
  defaultType = 'image',
  onSave,
  onDelete,
}: AddEditItemModalProps) {
  const [type, setType] = useState<MoodBoardItemType>(defaultType);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [body, setBody] = useState('');
  const [attribution, setAttribution] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [sourcePlatform, setSourcePlatform] = useState('');
  const [notes, setNotes] = useState('');
  const [tagsRaw, setTagsRaw] = useState('');
  const [collectionId, setCollectionId] = useState('');
  const [targetBoardId, setTargetBoardId] = useState(currentBoardId);

  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [imageMimeType, setImageMimeType] = useState<string | null>(null);
  const [batchImages, setBatchImages] = useState<UploadedImageDraft[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setBatchImages([]);
    if (existingItem) {
      setType(existingItem.type);
      setTitle(existingItem.title);
      setDescription(existingItem.description);
      setBody(existingItem.body);
      setAttribution(existingItem.attribution);
      setSourceUrl(existingItem.sourceUrl ?? '');
      setSourcePlatform(existingItem.sourcePlatform ?? '');
      setNotes(existingItem.notes);
      setTagsRaw(existingItem.tags.join(', '));
      setCollectionId(existingItem.collectionId ?? '');
      setTargetBoardId(existingItem.boardId);
      setImageDataUrl(existingItem.imageDataUrl);
      setImageMimeType(existingItem.imageMimeType);
    } else {
      setType(defaultType);
      setTitle('');
      setDescription('');
      setBody('');
      setAttribution('');
      setSourceUrl('');
      setSourcePlatform('');
      setNotes('');
      setTagsRaw('');
      setCollectionId('');
      setTargetBoardId(currentBoardId);
      setImageDataUrl(null);
      setImageMimeType(null);
    }
  }, [open, existingItem, defaultType, currentBoardId]);

  const handleFilesSelected = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (files.length === 0) return;

    setError(null);
    const loaded: UploadedImageDraft[] = [];

    for (const file of files) {
      if (!file.type.startsWith('image/')) {
        setError('Only image files (PNG, JPG, WebP, GIF) are supported.');
        continue;
      }
      if (file.size > MAX_IMAGE_BYTES) {
        setError(`"${file.name}" exceeds the 3 MB limit. Choose a smaller image.`);
        continue;
      }
      try {
        const dataUrl = await readFileAsDataUrl(file);
        loaded.push({
          name: file.name.replace(/\.[^.]+$/, ''),
          mimeType: file.type,
          dataUrl,
        });
      } catch {
        setError(`Unable to read "${file.name}".`);
      }
    }

    if (loaded.length === 0) return;

    if (existingItem || type === 'link') {
      // Single replacement or link thumbnail
      setImageDataUrl(loaded[0].dataUrl);
      setImageMimeType(loaded[0].mimeType);
    } else {
      setBatchImages((prev) => [...prev, ...loaded]);
      if (!title.trim() && loaded.length === 1) {
        setTitle(loaded[0].name);
      }
    }
  };

  const handleUrlBlur = () => {
    if (!sourceUrl.trim() || sourcePlatform.trim()) return;
    const detected = detectReferencePlatform(sourceUrl);
    if (detected) setSourcePlatform(detected);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    if (type === 'image' && !existingItem && batchImages.length === 0 && !imageDataUrl) {
      setError('Upload at least one image from your device.');
      return;
    }
    if ((type === 'external_image' || type === 'link') && (!sourceUrl.trim() || !isValidUrl(sourceUrl))) {
      setError('Enter a valid URL (for example https://example.com).');
      return;
    }
    if (type === 'text' && !body.trim() && !title.trim()) {
      setError('Enter a title or text content.');
      return;
    }
    if (type === 'quote' && !body.trim()) {
      setError('Enter the quote text.');
      return;
    }

    setSaving(true);
    try {
      await onSave({
        type,
        title: title.trim(),
        description: description.trim(),
        body: body.trim(),
        attribution: attribution.trim(),
        sourceUrl: sourceUrl.trim() ? normalizeUrl(sourceUrl) : null,
        sourcePlatform: sourcePlatform.trim() || null,
        notes: notes.trim(),
        tags: parseTagsInput(tagsRaw),
        collectionId: collectionId || null,
        targetBoardId,
        imageDataUrl,
        imageMimeType,
        batchImages: !existingItem && type === 'image' && batchImages.length > 0 ? batchImages : undefined,
      });
      onClose();
    } catch {
      setError('Unable to save this item. Check available storage and try again.');
    } finally {
      setSaving(false);
    }
  };

  const activeBoards = allBoards.filter((b) => !b.archivedAt || b.id === currentBoardId);

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={existingItem ? 'Edit item' : 'Add to mood board'}
      description="Images are stored offline on this device. External URLs keep their link even if previews are blocked."
      maxWidthClass="max-w-xl"
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4">
        {error ? (
          <p role="alert" className="rounded-xl bg-danger-bg px-3.5 py-2.5 text-sm font-medium text-danger-text">
            {error}
          </p>
        ) : null}

        {/* Content Type Selector (only on create) */}
        {!existingItem ? (
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Content type">
            {(['image', 'external_image', 'text', 'quote', 'link'] as MoodBoardItemType[]).map(
              (option) => {
                const Icon = TYPE_ICONS[option];
                const active = type === option;
                return (
                  <button
                    key={option}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => {
                      setType(option);
                      setError(null);
                    }}
                    className={`pressable inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold ${
                      active
                        ? 'border-accent bg-accent-soft text-accent-text'
                        : 'border-border-subtle bg-subtle text-text-secondary hover:bg-accent-soft'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    {MOODBOARD_ITEM_TYPE_LABELS[option]}
                  </button>
                );
              },
            )}
          </div>
        ) : null}

        {/* Uploaded Images */}
        {(type === 'image' || type === 'link') ? (
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-text-primary">
                {type === 'link'
                  ? 'Optional thumbnail'
                  : existingItem
                    ? 'Image'
                    : 'Upload image(s)'}
              </span>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="pressable inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-border-strong bg-subtle px-3 text-xs font-medium text-text-primary hover:bg-accent-soft"
              >
                <ImagePlus className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                {imageDataUrl || batchImages.length > 0 ? 'Add / replace' : 'Choose image'}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple={!existingItem && type === 'image'}
                onChange={(e) => void handleFilesSelected(e)}
                className="sr-only"
                aria-label="Choose image file"
              />
            </div>

            {existingItem || type === 'link' ? (
              imageDataUrl ? (
                <div className="relative overflow-hidden rounded-2xl border border-border-subtle bg-subtle">
                  <img
                    src={imageDataUrl}
                    alt={title || 'Preview'}
                    className="max-h-48 w-full object-contain"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setImageDataUrl(null);
                      setImageMimeType(null);
                    }}
                    aria-label="Remove image"
                    className="pressable absolute top-2 end-2 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-black/60 text-white hover:bg-danger-solid"
                  >
                    <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </div>
              ) : null
            ) : batchImages.length > 0 ? (
              <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {batchImages.map((img, idx) => (
                  <li
                    key={`${img.name}-${idx}`}
                    className="relative overflow-hidden rounded-xl border border-border-subtle bg-subtle"
                  >
                    <img src={img.dataUrl} alt={img.name} className="h-24 w-full object-cover" />
                    <button
                      type="button"
                      onClick={() =>
                        setBatchImages((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label={`Remove ${img.name}`}
                      className="pressable absolute top-1 end-1 inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg bg-black/60 text-white hover:bg-danger-solid"
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-text-muted">
                Select one or more images (up to 3 MB each). Saved offline on this device.
              </p>
            )}
          </div>
        ) : null}

        {/* Source URL for external_image, link, or optional source for quote/image */}
        {(type === 'external_image' || type === 'link' || type === 'quote' || type === 'image') ? (
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <label htmlFor="mbi-url" className="text-sm font-medium text-text-primary">
                {type === 'external_image'
                  ? 'Image or source URL'
                  : type === 'link'
                    ? 'External URL'
                    : 'Source URL (optional)'}
                {(type === 'external_image' || type === 'link') ? (
                  <span className="text-danger-text"> *</span>
                ) : null}
              </label>
              <input
                id="mbi-url"
                type="text"
                inputMode="url"
                value={sourceUrl}
                onChange={(e) => {
                  setSourceUrl(e.target.value);
                  if (error) setError(null);
                }}
                onBlur={handleUrlBlur}
                placeholder="https://…"
                className="min-h-10 rounded-xl border border-border-strong bg-surface px-3.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="mbi-platform" className="text-sm font-medium text-text-primary">
                Source / platform
              </label>
              <input
                id="mbi-platform"
                type="text"
                value={sourcePlatform}
                onChange={(e) => setSourcePlatform(e.target.value)}
                placeholder="Pinterest, Web…"
                className="min-h-10 rounded-xl border border-border-subtle bg-surface px-3 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
              />
            </div>
          </div>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <label htmlFor="mbi-title" className="text-sm font-medium text-text-primary">
            Title {type === 'quote' ? '(optional)' : ''}
          </label>
          <input
            id="mbi-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={
              type === 'text'
                ? 'e.g. Color direction note'
                : type === 'link'
                  ? 'e.g. Portfolio layout inspiration'
                  : 'Short label for this item'
            }
            className="min-h-10 rounded-xl border border-border-subtle bg-surface px-3.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
          />
        </div>

        {(type === 'text' || type === 'quote') ? (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="mbi-body" className="text-sm font-medium text-text-primary">
              {type === 'quote' ? 'Quote text' : 'Text / creative direction'}
              {type === 'quote' ? <span className="text-danger-text"> *</span> : null}
            </label>
            <textarea
              id="mbi-body"
              rows={4}
              value={body}
              onChange={(e) => {
                setBody(e.target.value);
                if (error) setError(null);
              }}
              placeholder={
                type === 'quote'
                  ? 'Enter the quote…'
                  : 'Capture an idea, direction, reminder, or why this inspires you…'
              }
              className="rounded-xl border border-border-strong bg-surface px-3.5 py-2.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
            />
          </div>
        ) : null}

        {(type === 'quote' || type === 'image' || type === 'external_image') ? (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="mbi-attr" className="text-sm font-medium text-text-primary">
              {type === 'quote' ? 'Author or source' : 'Attribution (optional)'}
            </label>
            <input
              id="mbi-attr"
              type="text"
              value={attribution}
              onChange={(e) => setAttribution(e.target.value)}
              placeholder={type === 'quote' ? 'e.g. Dieter Rams' : 'Photographer or creator'}
              className="min-h-10 rounded-xl border border-border-subtle bg-surface px-3.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
            />
          </div>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <label htmlFor="mbi-desc" className="text-sm font-medium text-text-primary">
            Description (optional)
          </label>
          <textarea
            id="mbi-desc"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Brief context…"
            className="rounded-xl border border-border-subtle bg-surface px-3.5 py-2 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="mbi-notes" className="text-sm font-medium text-text-primary">
            Notes (what you like about it)
          </label>
          <textarea
            id="mbi-notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Lighting, palette, mood, typography, layout…"
            className="rounded-xl border border-border-subtle bg-surface px-3.5 py-2 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="mbi-tags" className="text-sm font-medium text-text-primary">
              Tags
            </label>
            <input
              id="mbi-tags"
              type="text"
              value={tagsRaw}
              onChange={(e) => setTagsRaw(e.target.value)}
              placeholder="minimal, lighting, warm"
              className="min-h-10 rounded-xl border border-border-subtle bg-surface px-3 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
            />
          </div>

          {collections.length > 0 ? (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="mbi-col" className="text-sm font-medium text-text-primary">
                Collection (optional)
              </label>
              <select
                id="mbi-col"
                value={collectionId}
                onChange={(e) => setCollectionId(e.target.value)}
                className="min-h-10 rounded-xl border border-border-subtle bg-surface px-3 text-base text-text-primary sm:text-sm"
              >
                <option value="">No group</option>
                {collections.map((col) => (
                  <option key={col.id} value={col.id}>
                    {col.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
        </div>

        {/* Move to another board (when editing) */}
        {existingItem && activeBoards.length > 1 ? (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="mbi-board" className="text-sm font-medium text-text-primary">
              Move to board
            </label>
            <select
              id="mbi-board"
              value={targetBoardId}
              onChange={(e) => setTargetBoardId(e.target.value)}
              className="min-h-10 rounded-xl border border-border-subtle bg-surface px-3 text-base text-text-primary sm:text-sm"
            >
              {activeBoards.map((board) => (
                <option key={board.id} value={board.id}>
                  {board.title}
                </option>
              ))}
            </select>
          </div>
        ) : null}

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
              {saving
                ? 'Saving…'
                : existingItem
                  ? 'Save changes'
                  : batchImages.length > 1
                    ? `Add ${batchImages.length} images`
                    : 'Add item'}
            </button>
          </div>
        </div>
      </form>
    </ModalShell>
  );
}
