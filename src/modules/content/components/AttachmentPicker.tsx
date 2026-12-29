import { useRef, useState, type ChangeEvent } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import type { ContentAttachment } from '../types';

interface AttachmentPickerProps {
  label: string;
  attachments: ContentAttachment[];
  onChange: (next: ContentAttachment[]) => void;
  maxBytes?: number;
}

const DEFAULT_MAX_BYTES = 2 * 1024 * 1024; // 2 MB per image to keep IndexedDB nimble

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

export function AttachmentPicker({
  label,
  attachments,
  onChange,
  maxBytes = DEFAULT_MAX_BYTES,
}: AttachmentPickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFiles = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (files.length === 0) return;

    setError(null);
    const added: ContentAttachment[] = [];

    for (const file of files) {
      if (!file.type.startsWith('image/')) {
        setError('Only image files can be attached here (PNG, JPG, WebP, GIF).');
        continue;
      }
      if (file.size > maxBytes) {
        setError(`"${file.name}" exceeds the 2 MB limit. Choose a smaller image.`);
        continue;
      }
      try {
        const dataUrl = await readFileAsDataUrl(file);
        added.push({
          id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          name: file.name,
          mimeType: file.type,
          dataUrl,
          addedAt: new Date().toISOString(),
        });
      } catch {
        setError(`Unable to read "${file.name}". Try selecting the file again.`);
      }
    }

    if (added.length > 0) {
      onChange([...attachments, ...added]);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-text-primary">{label}</span>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="pressable inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-border-strong bg-subtle px-3 py-1.5 text-xs font-medium text-text-primary hover:bg-accent-soft hover:text-accent-text"
        >
          <ImagePlus className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          Add image
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={(e) => void handleFiles(e)}
          className="sr-only"
          aria-label={label}
        />
      </div>

      {error ? (
        <p role="alert" className="text-xs font-medium text-danger-text">
          {error}
        </p>
      ) : null}

      {attachments.length > 0 ? (
        <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {attachments.map((att) => (
            <li
              key={att.id}
              className="group relative overflow-hidden rounded-xl border border-border-subtle bg-subtle"
            >
              <img
                src={att.dataUrl}
                alt={att.name}
                className="h-24 w-full object-cover"
              />
              <button
                type="button"
                onClick={() => onChange(attachments.filter((item) => item.id !== att.id))}
                aria-label={`Remove ${att.name}`}
                className="pressable absolute top-1.5 end-1.5 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-black/60 text-white hover:bg-danger-solid"
              >
                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              </button>
              <p className="truncate px-2 py-1 text-[11px] text-text-secondary">{att.name}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-text-muted">Optional — up to 2 MB per image, stored offline.</p>
      )}
    </div>
  );
}
