import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { ImagePlus, LayoutGrid, Move, Trash2 } from 'lucide-react';
import { ModalShell } from '@/modules/content/components/ModalShell';
import type { MoodBoard, MoodBoardCategory, MoodBoardLayout } from './types';

export interface BoardFormValues {
  title: string;
  description: string;
  categoryId: string | null;
  preferredLayout: MoodBoardLayout;
  coverImageDataUrl: string | null;
}

interface BoardFormModalProps {
  open: boolean;
  onClose: () => void;
  existingBoard: MoodBoard | null;
  categories: MoodBoardCategory[];
  onSave: (values: BoardFormValues) => Promise<void>;
  onOpenCategories: () => void;
}

const MAX_COVER_BYTES = 3 * 1024 * 1024;

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.readAsDataURL(file);
  });
}

export function BoardFormModal({
  open,
  onClose,
  existingBoard,
  categories,
  onSave,
  onOpenCategories,
}: BoardFormModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [preferredLayout, setPreferredLayout] = useState<MoodBoardLayout>('canvas');
  const [coverImageDataUrl, setCoverImageDataUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (existingBoard) {
      setTitle(existingBoard.title);
      setDescription(existingBoard.description);
      setCategoryId(existingBoard.categoryId ?? '');
      setPreferredLayout(existingBoard.preferredLayout);
      setCoverImageDataUrl(existingBoard.coverImageDataUrl);
    } else {
      setTitle('');
      setDescription('');
      setCategoryId(categories[0]?.id ?? '');
      setPreferredLayout('canvas');
      setCoverImageDataUrl(null);
    }
  }, [open, existingBoard, categories]);

  const handleCoverChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setError('Choose an image file (PNG, JPG, WebP, or GIF) for the cover.');
      return;
    }
    if (file.size > MAX_COVER_BYTES) {
      setError('Cover image exceeds the 3 MB limit. Choose a smaller image.');
      return;
    }

    try {
      const dataUrl = await readFileAsDataUrl(file);
      setCoverImageDataUrl(dataUrl);
      setError(null);
    } catch {
      setError('Unable to read the selected cover image.');
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) {
      setError('Enter a board title.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onSave({
        title: title.trim(),
        description: description.trim(),
        categoryId: categoryId || null,
        preferredLayout,
        coverImageDataUrl,
      });
      onClose();
    } catch {
      setError('Unable to save this mood board. Check available storage and try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={existingBoard ? 'Edit mood board' : 'Create mood board'}
      description="Only the title is required. You can switch between Free-form Canvas and Grid anytime."
      maxWidthClass="max-w-lg"
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4">
        {error ? (
          <p role="alert" className="rounded-xl bg-danger-bg px-3.5 py-2.5 text-sm font-medium text-danger-text">
            {error}
          </p>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <label htmlFor="mb-title" className="text-sm font-medium text-text-primary">
            Board title <span className="text-danger-text">*</span>
          </label>
          <input
            id="mb-title"
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (error) setError(null);
            }}
            placeholder="e.g. Dream Workspace 2027"
            className="min-h-11 rounded-xl border border-border-strong bg-surface px-3.5 text-base font-medium text-text-primary placeholder:text-text-muted sm:text-sm"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="mb-desc" className="text-sm font-medium text-text-primary">
            Short description
          </label>
          <textarea
            id="mb-desc"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What vibe, project, or vision does this board capture?"
            className="rounded-xl border border-border-subtle bg-surface px-3.5 py-2.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="mb-category" className="text-sm font-medium text-text-primary">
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
            id="mb-category"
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

        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-text-primary">Preferred layout</span>
          <div className="grid grid-cols-2 gap-2.5" role="radiogroup" aria-label="Preferred layout">
            <button
              type="button"
              role="radio"
              aria-checked={preferredLayout === 'canvas'}
              onClick={() => setPreferredLayout('canvas')}
              className={`pressable flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 text-sm font-medium ${
                preferredLayout === 'canvas'
                  ? 'border-accent bg-accent-soft text-accent-text'
                  : 'border-border-subtle bg-subtle text-text-secondary hover:bg-accent-soft'
              }`}
            >
              <Move className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>Canvas</span>
            </button>

            <button
              type="button"
              role="radio"
              aria-checked={preferredLayout === 'grid'}
              onClick={() => setPreferredLayout('grid')}
              className={`pressable flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 text-sm font-medium ${
                preferredLayout === 'grid'
                  ? 'border-accent bg-accent-soft text-accent-text'
                  : 'border-border-subtle bg-subtle text-text-secondary hover:bg-accent-soft'
              }`}
            >
              <LayoutGrid className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>Grid</span>
            </button>
          </div>
        </div>

        {/* Cover Image Upload (persisted offline as data URL) */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-text-primary">Cover image (optional)</span>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="pressable inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-border-strong bg-subtle px-3 text-xs font-medium text-text-primary hover:bg-accent-soft"
            >
              <ImagePlus className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              {coverImageDataUrl ? 'Replace' : 'Upload'}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => void handleCoverChange(e)}
              className="sr-only"
              aria-label="Upload cover image"
            />
          </div>

          {coverImageDataUrl ? (
            <div className="relative overflow-hidden rounded-2xl border border-border-subtle bg-subtle">
              <img
                src={coverImageDataUrl}
                alt="Board cover preview"
                className="h-36 w-full object-cover"
              />
              <button
                type="button"
                onClick={() => setCoverImageDataUrl(null)}
                aria-label="Remove cover image"
                className="pressable absolute top-2 end-2 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-black/60 text-white hover:bg-danger-solid"
              >
                <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
          ) : (
            <p className="text-xs text-text-muted">
              Without a cover image, your board card automatically previews a collage of items
              inside it.
            </p>
          )}
        </div>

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
            {saving ? 'Saving…' : existingBoard ? 'Save changes' : 'Create board'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
