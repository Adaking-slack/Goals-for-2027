import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  ArrowDown,
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpToLine,
  Copy,
  ExternalLink,
  Layers,
  Link2,
  Maximize2,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { getBoardBackgroundClass, getBoardBackgroundStyle } from '../boardStyles';
import { extractDomain } from '@/modules/content/urlHelpers';
import type { MoodBoard, MoodBoardItem } from '../types';

interface MoodBoardCanvasViewProps {
  board: MoodBoard;
  items: MoodBoardItem[];
  onCommitItemLayout: (
    itemId: string,
    patch: Partial<Pick<MoodBoardItem, 'x' | 'y' | 'width' | 'height' | 'zIndex'>>,
  ) => void;
  onZoomChange: (zoom: number) => void;
  onEditItem: (item: MoodBoardItem) => void;
  onDuplicateItem: (item: MoodBoardItem) => void;
  onDeleteItem: (item: MoodBoardItem) => void;
}

interface ActiveDrag {
  mode: 'move' | 'resize' | 'pan';
  itemId?: string;
  startPointerX: number;
  startPointerY: number;
  startX: number;
  startY: number;
  startWidth: number;
  startHeight: number;
  aspectRatio: number;
  preserveAspect: boolean;
}

function CanvasExternalImage({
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
      <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-subtle p-3 text-center text-xs text-text-secondary">
        <Link2 className="h-5 w-5 text-text-muted" strokeWidth={1.75} aria-hidden="true" />
        <span className="font-medium text-text-primary">Preview unavailable</span>
        {sourceUrl ? (
          <a
            href={sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            onPointerDown={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1 font-semibold text-accent-text hover:underline"
          >
            Open link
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
      draggable={false}
      onError={() => setFailed(true)}
      className="h-full w-full select-none object-cover pointer-events-none"
    />
  );
}

const MIN_SIZE = 120;
const MIN_ZOOM = 0.4;
const MAX_ZOOM = 2;

export function MoodBoardCanvasView({
  board,
  items,
  onCommitItemLayout,
  onZoomChange,
  onEditItem,
  onDuplicateItem,
  onDeleteItem,
}: MoodBoardCanvasViewProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [zoom, setZoom] = useState<number>(board.canvasZoom || 1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [draftItems, setDraftItems] = useState<Map<string, MoodBoardItem>>(() => new Map());
  const dragRef = useRef<ActiveDrag | null>(null);

  useEffect(() => {
    setZoom(board.canvasZoom || 1);
  }, [board.id, board.canvasZoom]);

  const resolvedItems = items.map((item) => draftItems.get(item.id) ?? item);
  const selectedItem = selectedId
    ? resolvedItems.find((i) => i.id === selectedId) ?? null
    : null;

  const setZoomClamped = (next: number) => {
    const clamped = Math.round(Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, next)) * 100) / 100;
    setZoom(clamped);
    onZoomChange(clamped);
  };

  const handleFitToScreen = () => {
    const vp = viewportRef.current;
    if (!vp || resolvedItems.length === 0) {
      setZoomClamped(1);
      setPan({ x: 0, y: 0 });
      return;
    }

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    for (const item of resolvedItems) {
      minX = Math.min(minX, item.x);
      minY = Math.min(minY, item.y);
      maxX = Math.max(maxX, item.x + item.width);
      maxY = Math.max(maxY, item.y + item.height);
    }

    const contentW = Math.max(200, maxX - minX + 80);
    const contentH = Math.max(200, maxY - minY + 80);
    const scaleX = vp.clientWidth / contentW;
    const scaleY = vp.clientHeight / contentH;
    const nextZoom = Math.max(MIN_ZOOM, Math.min(1.25, Math.min(scaleX, scaleY)));
    const clamped = Math.round(nextZoom * 100) / 100;

    setZoom(clamped);
    setPan({
      x: Math.round((vp.clientWidth - contentW * clamped) / 2 - (minX - 40) * clamped),
      y: Math.round((vp.clientHeight - contentH * clamped) / 2 - (minY - 40) * clamped),
    });
    onZoomChange(clamped);
  };

  const handlePointerDownBackground = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    setSelectedId(null);
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      mode: 'pan',
      startPointerX: event.clientX,
      startPointerY: event.clientY,
      startX: pan.x,
      startY: pan.y,
      startWidth: 0,
      startHeight: 0,
      aspectRatio: 1,
      preserveAspect: false,
    };
  };

  const handleStartMove = (event: ReactPointerEvent<HTMLElement>, item: MoodBoardItem) => {
    event.stopPropagation();
    setSelectedId(item.id);
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    dragRef.current = {
      mode: 'move',
      itemId: item.id,
      startPointerX: event.clientX,
      startPointerY: event.clientY,
      startX: item.x,
      startY: item.y,
      startWidth: item.width,
      startHeight: item.height,
      aspectRatio: item.width / Math.max(1, item.height),
      preserveAspect: false,
    };
  };

  const handleStartResize = (event: ReactPointerEvent<HTMLButtonElement>, item: MoodBoardItem) => {
    event.stopPropagation();
    setSelectedId(item.id);
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      mode: 'resize',
      itemId: item.id,
      startPointerX: event.clientX,
      startPointerY: event.clientY,
      startX: item.x,
      startY: item.y,
      startWidth: item.width,
      startHeight: item.height,
      aspectRatio: item.width / Math.max(1, item.height),
      preserveAspect: item.type === 'image' || item.type === 'external_image',
    };
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    const active = dragRef.current;
    if (!active) return;

    const dx = event.clientX - active.startPointerX;
    const dy = event.clientY - active.startPointerY;

    if (active.mode === 'pan') {
      setPan({ x: Math.round(active.startX + dx), y: Math.round(active.startY + dy) });
      return;
    }

    if (!active.itemId) return;
    const baseItem = resolvedItems.find((i) => i.id === active.itemId);
    if (!baseItem) return;

    const worldDx = dx / zoom;
    const worldDy = dy / zoom;

    if (active.mode === 'move') {
      const updated: MoodBoardItem = {
        ...baseItem,
        x: Math.round(active.startX + worldDx),
        y: Math.round(active.startY + worldDy),
      };
      setDraftItems((prev) => new Map(prev).set(active.itemId!, updated));
    } else if (active.mode === 'resize') {
      const nextWidth = Math.max(MIN_SIZE, Math.round(active.startWidth + worldDx));
      const nextHeight = active.preserveAspect
        ? Math.max(MIN_SIZE * 0.6, Math.round(nextWidth / active.aspectRatio))
        : Math.max(MIN_SIZE * 0.6, Math.round(active.startHeight + worldDy));

      const updated: MoodBoardItem = {
        ...baseItem,
        width: nextWidth,
        height: nextHeight,
      };
      setDraftItems((prev) => new Map(prev).set(active.itemId!, updated));
    }
  };

  const handlePointerUp = () => {
    const active = dragRef.current;
    dragRef.current = null;
    if (!active || active.mode === 'pan' || !active.itemId) return;

    const draft = draftItems.get(active.itemId);
    if (draft) {
      onCommitItemLayout(active.itemId, {
        x: draft.x,
        y: draft.y,
        width: draft.width,
        height: draft.height,
      });
      setDraftItems((prev) => {
        const next = new Map(prev);
        next.delete(active.itemId!);
        return next;
      });
    }
  };

  const adjustLayer = (item: MoodBoardItem, action: 'forward' | 'backward' | 'front' | 'back') => {
    const sorted = [...resolvedItems].sort((a, b) => a.zIndex - b.zIndex);
    const maxZ = sorted.length > 0 ? sorted[sorted.length - 1].zIndex : 1;
    const minZ = sorted.length > 0 ? sorted[0].zIndex : 1;

    if (action === 'front') {
      onCommitItemLayout(item.id, { zIndex: maxZ + 1 });
    } else if (action === 'back') {
      onCommitItemLayout(item.id, { zIndex: Math.max(0, minZ - 1) });
    } else if (action === 'forward') {
      onCommitItemLayout(item.id, { zIndex: item.zIndex + 1 });
    } else {
      onCommitItemLayout(item.id, { zIndex: Math.max(0, item.zIndex - 1) });
    }
  };

  const nudgeSelected = (dx: number, dy: number) => {
    if (!selectedItem) return;
    onCommitItemLayout(selectedItem.id, {
      x: Math.round(selectedItem.x + dx),
      y: Math.round(selectedItem.y + dy),
    });
  };

  const resizeSelected = (deltaW: number) => {
    if (!selectedItem) return;
    const preserveAspect =
      selectedItem.type === 'image' || selectedItem.type === 'external_image';
    const ratio = selectedItem.width / Math.max(1, selectedItem.height);
    const nextWidth = Math.max(MIN_SIZE, Math.round(selectedItem.width + deltaW));
    const nextHeight = preserveAspect
      ? Math.max(80, Math.round(nextWidth / ratio))
      : Math.max(80, Math.round(selectedItem.height + deltaW * 0.7));
    onCommitItemLayout(selectedItem.id, { width: nextWidth, height: nextHeight });
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Canvas Controls Bar */}
      <div className="card-surface flex flex-wrap items-center justify-between gap-2 rounded-2xl px-3.5 py-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setZoomClamped(zoom - 0.15)}
            aria-label="Zoom out"
            className="pressable inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-text-secondary hover:bg-subtle hover:text-text-primary"
          >
            <ZoomOut className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
          <span className="tabular-nums min-w-12 text-center text-xs font-semibold text-text-primary">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoomClamped(zoom + 0.15)}
            aria-label="Zoom in"
            className="pressable inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-text-secondary hover:bg-subtle hover:text-text-primary"
          >
            <ZoomIn className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={handleFitToScreen}
            className="pressable ms-1 inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-subtle px-2.5 text-xs font-medium text-text-primary hover:bg-accent-soft"
          >
            <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            Fit
          </button>
          <button
            type="button"
            onClick={() => {
              setZoomClamped(1);
              setPan({ x: 0, y: 0 });
            }}
            aria-label="Reset zoom and position"
            className="pressable inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-text-secondary hover:bg-subtle hover:text-text-primary"
          >
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <p className="text-xs text-text-muted">
          Drag elements to move · Drag empty space to pan · Corner handle to resize
        </p>
      </div>

      {/* Selected Element Toolbar (great for layering + accessible mobile positioning/resizing) */}
      {selectedItem ? (
        <div
          role="region"
          aria-label="Selected element controls"
          className="card-surface flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-2.5"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="max-w-[12rem] truncate text-xs font-semibold text-text-primary">
              {selectedItem.title || selectedItem.type}
            </span>

            <div className="flex items-center gap-0.5 rounded-xl bg-subtle p-0.5">
              <button
                type="button"
                onClick={() => adjustLayer(selectedItem, 'back')}
                title="Send to back"
                aria-label="Send to back"
                className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-surface hover:text-text-primary"
              >
                <ArrowDownToLine className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => adjustLayer(selectedItem, 'backward')}
                title="Send backward"
                aria-label="Send backward"
                className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-surface hover:text-text-primary"
              >
                <Layers className="h-3.5 w-3.5 opacity-60" strokeWidth={1.75} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => adjustLayer(selectedItem, 'forward')}
                title="Bring forward"
                aria-label="Bring forward"
                className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-surface hover:text-text-primary"
              >
                <Layers className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => adjustLayer(selectedItem, 'front')}
                title="Bring to front"
                aria-label="Bring to front"
                className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-surface hover:text-text-primary"
              >
                <ArrowUpToLine className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>

            {/* Accessible touch/keyboard nudge & resize */}
            <div className="flex items-center gap-0.5 rounded-xl bg-subtle p-0.5">
              <button
                type="button"
                onClick={() => nudgeSelected(-24, 0)}
                aria-label="Nudge left"
                className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-surface"
              >
                <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => nudgeSelected(0, -24)}
                aria-label="Nudge up"
                className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-surface"
              >
                <ArrowUp className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => nudgeSelected(0, 24)}
                aria-label="Nudge down"
                className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-surface"
              >
                <ArrowDown className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => nudgeSelected(24, 0)}
                aria-label="Nudge right"
                className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-surface"
              >
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>

            <div className="flex items-center gap-0.5 rounded-xl bg-subtle p-0.5">
              <button
                type="button"
                onClick={() => resizeSelected(-32)}
                aria-label="Decrease size"
                className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-surface"
              >
                <Minus className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => resizeSelected(32)}
                aria-label="Increase size"
                className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-surface"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onEditItem(selectedItem)}
              className="pressable inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-xl bg-accent-soft px-3 text-xs font-semibold text-accent-text"
            >
              <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              Edit
            </button>
            <button
              type="button"
              onClick={() => onDuplicateItem(selectedItem)}
              aria-label="Duplicate selected item"
              className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl text-text-secondary hover:bg-subtle hover:text-text-primary"
            >
              <Copy className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onDeleteItem(selectedItem)}
              aria-label="Delete selected item"
              className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl text-text-secondary hover:bg-danger-bg hover:text-danger-text"
            >
              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : null}

      {/* Free-form Canvas Viewport */}
      <div
        ref={viewportRef}
        onPointerDown={handlePointerDownBackground}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        style={getBoardBackgroundStyle(board.background)}
        className={`card-surface relative h-[68dvh] min-h-[26rem] w-full cursor-grab overflow-hidden rounded-3xl active:cursor-grabbing ${getBoardBackgroundClass(board.background)}`}
      >
        <div
          className="absolute top-0 left-0 origin-top-left"
          style={{
            transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
          }}
        >
          {resolvedItems.map((item) => {
            const isSelected = selectedId === item.id;
            const domain = item.sourceUrl ? extractDomain(item.sourceUrl) : null;

            return (
              <div
                key={item.id}
                onPointerDown={(e) => handleStartMove(e, item)}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  onEditItem(item);
                }}
                style={{
                  transform: `translate3d(${item.x}px, ${item.y}px, 0)`,
                  width: item.width,
                  height: item.height,
                  zIndex: item.zIndex,
                  touchAction: 'none',
                }}
                className={`absolute flex cursor-move select-none flex-col overflow-hidden rounded-2xl border bg-surface/94 shadow-[0_8px_24px_rgba(18,48,108,0.14)] dark:bg-surface/92 ${
                  isSelected
                    ? 'border-accent ring-2 ring-accent/40'
                    : 'border-border-subtle hover:border-border-strong'
                }`}
              >
                {item.type === 'image' && item.imageDataUrl ? (
                  <img
                    src={item.imageDataUrl}
                    alt={item.title || 'Mood board image'}
                    draggable={false}
                    className="h-full w-full pointer-events-none select-none object-cover"
                  />
                ) : item.type === 'external_image' && item.sourceUrl ? (
                  <CanvasExternalImage
                    src={item.sourceUrl}
                    alt={item.title || 'External image'}
                    sourceUrl={item.sourceUrl}
                  />
                ) : item.type === 'quote' ? (
                  <div className="flex h-full flex-col justify-center gap-2 overflow-y-auto p-4">
                    <p className="text-sm font-medium italic leading-relaxed text-text-primary">
                      “{item.body}”
                    </p>
                    {item.attribution ? (
                      <p className="text-xs font-semibold text-text-secondary">
                        — {item.attribution}
                      </p>
                    ) : null}
                  </div>
                ) : item.type === 'text' ? (
                  <div className="flex h-full flex-col gap-1.5 overflow-y-auto p-4">
                    {item.title ? (
                      <h3 className="text-sm font-semibold text-text-primary">{item.title}</h3>
                    ) : null}
                    <p className="whitespace-pre-wrap text-xs leading-relaxed text-text-secondary">
                      {item.body}
                    </p>
                  </div>
                ) : (
                  <div className="flex h-full flex-col justify-between gap-2 overflow-hidden p-3.5">
                    {item.imageDataUrl ? (
                      <img
                        src={item.imageDataUrl}
                        alt={item.title || 'Link preview'}
                        draggable={false}
                        className="h-20 w-full rounded-xl object-cover pointer-events-none"
                      />
                    ) : null}
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-text-primary">
                        {item.title || domain || 'Saved link'}
                      </p>
                      {item.description ? (
                        <p className="line-clamp-2 text-xs text-text-secondary">
                          {item.description}
                        </p>
                      ) : null}
                    </div>
                    {item.sourceUrl ? (
                      <a
                        href={item.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onPointerDown={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-accent-text hover:underline"
                      >
                        <span className="truncate">{item.sourcePlatform ?? domain ?? 'Open'}</span>
                        <ExternalLink className="h-3 w-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      </a>
                    ) : null}
                  </div>
                )}

                {/* Corner Resize Handle */}
                {isSelected ? (
                  <button
                    type="button"
                    aria-label="Resize element"
                    onPointerDown={(e) => handleStartResize(e, item)}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerCancel={handlePointerUp}
                    style={{ touchAction: 'none' }}
                    className="absolute right-1.5 bottom-1.5 flex h-6 w-6 cursor-nwse-resize items-center justify-center rounded-lg bg-accent text-accent-ink shadow-md"
                  >
                    <span className="h-2 w-2 rounded-sm border-r-2 border-b-2 border-current" />
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
