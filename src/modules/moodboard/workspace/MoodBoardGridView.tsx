import { useState, type DragEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  ExternalLink,
  Link2,
  Pencil,
  Trash2,
} from 'lucide-react';
import {
  getBoardBackgroundClass,
  getBoardBackgroundStyle,
  getGridSpacingClasses,
} from '../boardStyles';
import { extractDomain } from '@/modules/content/urlHelpers';
import type { MoodBoard, MoodBoardCollection, MoodBoardItem } from '../types';

interface MoodBoardGridViewProps {
  board: MoodBoard;
  items: MoodBoardItem[];
  collections: MoodBoardCollection[];
  onEditItem: (item: MoodBoardItem) => void;
  onDuplicateItem: (item: MoodBoardItem) => void;
  onDeleteItem: (item: MoodBoardItem) => void;
  onReorder: (orderedIds: string[]) => void;
}

function ExternalImagePreview({
  src,
  alt,
  sourceUrl,
}: {
  src: string;
  alt: string;
  sourceUrl: string | null;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div className="flex flex-col items-center justify-center gap-1.5 bg-subtle px-4 py-8 text-center text-xs text-text-secondary">
        <Link2 className="h-5 w-5 text-text-muted" strokeWidth={1.75} aria-hidden="true" />
        <span className="font-medium text-text-primary">Preview unavailable</span>
        {sourceUrl ? (
          <a
            href={sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-accent-text hover:underline"
          >
            Open original link
            <ExternalLink className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
          </a>
        ) : null}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className="w-full object-cover"
    />
  );
}

export function MoodBoardGridView({
  board,
  items,
  collections,
  onEditItem,
  onDuplicateItem,
  onDeleteItem,
  onReorder,
}: MoodBoardGridViewProps) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const collectionById = new Map(collections.map((c) => [c.id, c.name]));
  const spacing = getGridSpacingClasses(board.gridSpacing);
  const sorted = [...items].sort((a, b) => a.sortOrder - b.sortOrder);

  const moveIndex = (fromIndex: number, toIndex: number) => {
    if (toIndex < 0 || toIndex >= sorted.length || fromIndex === toIndex) return;
    const next = [...sorted];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    onReorder(next.map((i) => i.id));
  };

  const handleDragStart = (event: DragEvent<HTMLElement>, id: string) => {
    event.dataTransfer.setData('text/plain', id);
    event.dataTransfer.effectAllowed = 'move';
    setDraggingId(id);
  };

  const handleDrop = (event: DragEvent<HTMLElement>, targetId: string) => {
    event.preventDefault();
    const sourceId = event.dataTransfer.getData('text/plain') || draggingId;
    setDraggingId(null);
    if (!sourceId || sourceId === targetId) return;
    const fromIdx = sorted.findIndex((i) => i.id === sourceId);
    const toIdx = sorted.findIndex((i) => i.id === targetId);
    moveIndex(fromIdx, toIdx);
  };

  return (
    <div
      style={getBoardBackgroundStyle(board.background)}
      className={`card-surface min-h-[55dvh] rounded-3xl p-4 sm:p-6 ${getBoardBackgroundClass(board.background)}`}
    >
      <div className={spacing.columns}>
        {sorted.map((item, idx) => {
          const collectionName = item.collectionId
            ? collectionById.get(item.collectionId)
            : null;
          const domain = item.sourceUrl ? extractDomain(item.sourceUrl) : null;

          return (
            <article
              key={item.id}
              draggable
              onDragStart={(e) => handleDragStart(e, item.id)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => handleDrop(e, item.id)}
              onDragEnd={() => setDraggingId(null)}
              className={`group break-inside-avoid overflow-hidden rounded-2xl border border-border-subtle bg-surface/92 shadow-[0_4px_16px_rgba(18,48,108,0.08)] dark:bg-surface/90 ${spacing.gap} ${
                draggingId === item.id ? 'opacity-60' : ''
              }`}
            >
              {/* Visual Media */}
              {item.type === 'image' && item.imageDataUrl ? (
                <button
                  type="button"
                  onClick={() => onEditItem(item)}
                  className="block w-full cursor-pointer overflow-hidden"
                >
                  <img
                    src={item.imageDataUrl}
                    alt={item.title || 'Mood board image'}
                    className="w-full object-cover"
                  />
                </button>
              ) : null}

              {item.type === 'external_image' && item.sourceUrl ? (
                <ExternalImagePreview
                  src={item.sourceUrl}
                  alt={item.title || 'External inspiration image'}
                  sourceUrl={item.sourceUrl}
                />
              ) : null}

              {item.type === 'link' && item.imageDataUrl ? (
                <img
                  src={item.imageDataUrl}
                  alt={item.title || 'Link preview'}
                  className="w-full object-cover"
                />
              ) : null}

              <div className="flex flex-col gap-2.5 p-4">
                {item.type === 'quote' ? (
                  <blockquote className="flex flex-col gap-2">
                    <p className="text-base font-medium italic leading-relaxed text-text-primary">
                      “{item.body}”
                    </p>
                    {item.attribution ? (
                      <footer className="text-xs font-semibold text-text-secondary">
                        — {item.attribution}
                      </footer>
                    ) : null}
                  </blockquote>
                ) : null}

                {item.type === 'text' ? (
                  <div className="flex flex-col gap-1">
                    {item.title ? (
                      <h3 className="text-sm font-semibold text-text-primary">{item.title}</h3>
                    ) : null}
                    {item.body ? (
                      <p className="whitespace-pre-wrap text-sm leading-relaxed text-text-secondary">
                        {item.body}
                      </p>
                    ) : null}
                  </div>
                ) : item.title ? (
                  <h3 className="text-sm font-semibold leading-snug text-text-primary">
                    {item.title}
                  </h3>
                ) : null}

                {item.description ? (
                  <p className="text-xs leading-relaxed text-text-secondary">{item.description}</p>
                ) : null}

                {item.notes ? (
                  <p className="rounded-xl bg-subtle px-2.5 py-2 text-xs text-text-secondary">
                    {item.notes}
                  </p>
                ) : null}

                {item.sourceUrl ? (
                  <a
                    href={item.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-8 items-center justify-between gap-2 rounded-xl bg-subtle px-2.5 py-1 text-xs font-medium text-accent-text hover:bg-accent-soft"
                  >
                    <span className="truncate">
                      {item.sourcePlatform ?? domain ?? item.sourceUrl}
                    </span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  </a>
                ) : null}

                {(collectionName || item.tags.length > 0) ? (
                  <div className="flex flex-wrap gap-1">
                    {collectionName ? (
                      <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-semibold text-accent-text">
                        {collectionName}
                      </span>
                    ) : null}
                    {item.tags.slice(0, 4).map((tag) => (
                      <span
                        key={tag}
                        className="rounded-md bg-subtle px-2 py-0.5 text-[10px] font-medium text-text-secondary"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                ) : null}

                {/* Item Controls */}
                <div className="flex items-center justify-between gap-1 border-t border-border-subtle pt-2.5">
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveIndex(idx, idx - 1)}
                      aria-label="Move item earlier"
                      className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-subtle disabled:opacity-35"
                    >
                      <ArrowUp className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === sorted.length - 1}
                      onClick={() => moveIndex(idx, idx + 1)}
                      aria-label="Move item later"
                      className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-subtle disabled:opacity-35"
                    >
                      <ArrowDown className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  </div>

                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => onEditItem(item)}
                      aria-label={`Edit ${item.title || 'item'}`}
                      className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-subtle hover:text-text-primary"
                    >
                      <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDuplicateItem(item)}
                      aria-label={`Duplicate ${item.title || 'item'}`}
                      className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-subtle hover:text-text-primary"
                    >
                      <Copy className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteItem(item)}
                      aria-label={`Delete ${item.title || 'item'}`}
                      className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-danger-bg hover:text-danger-text"
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
