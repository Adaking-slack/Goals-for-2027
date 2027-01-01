import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { ArrowDownToLine, ArrowUpToLine, ImagePlus, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '@/modules/content/components/ConfirmDialog';
import {
  addCentralImages,
  deleteCentralImage,
  loadCentralBoardImages,
  persistZOrders,
  updateCentralImageGeometry,
} from './centralBoard';
import type { MoodBoardItem } from './types';
import { useSyncRefresh } from '@/sync/events';

const MOODBOARD_CANVAS_TABLES = ['moodBoards', 'moodBoardItems'] as const;

interface DragState {
  kind: 'move' | 'resize';
  id: string;
  pointerId: number;
  startX: number;
  startY: number;
  origX: number;
  origY: number;
  origW: number;
  origH: number;
  aspect: number;
  moved: boolean;
}

const MIN_SIZE = 72;
const LONG_PRESS_MS = 400;

export function MoodBoardCanvasPage() {
  const [items, setItems] = useState<MoodBoardItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<MoodBoardItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const canvasRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragRef = useRef<DragState | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const itemsRef = useRef<MoodBoardItem[]>([]);

  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  useEffect(() => {
    let active = true;
    void loadCentralBoardImages()
      .then((loaded) => {
        if (active) setItems(loaded);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useSyncRefresh(MOODBOARD_CANVAS_TABLES, async () => {
    if (dragRef.current) return; // Don't interrupt an active pointer drag
    const loaded = await loadCentralBoardImages();
    setItems(loaded);
  });

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  useEffect(() => () => clearLongPress(), []);

  // Dynamically grow canvas height so images arranged lower down always have open space.
  const canvasHeight = Math.max(
    640,
    ...items.map((it) => it.y + it.height + 140),
  );

  const handleUploadChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    const files = Array.from(fileList);
    e.target.value = ''; // allow re-uploading same file

    setUploading(true);
    try {
      const width = canvasRef.current?.clientWidth ?? 800;
      const added = await addCentralImages(files, width, itemsRef.current);
      if (added.length > 0) {
        setItems((prev) => [...prev, ...added].sort((a, b) => a.zIndex - b.zIndex));
        setSelectedId(added[added.length - 1].id);
      }
    } finally {
      setUploading(false);
    }
  };

  const handleItemPointerDown = (
    e: ReactPointerEvent<HTMLDivElement>,
    item: MoodBoardItem,
  ) => {
    e.stopPropagation();
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    const isTouch = e.pointerType === 'touch';

    // Desktop selects immediately on click/press; mobile selects on long-press (or if already selected).
    if (!isTouch) {
      setSelectedId(item.id);
    } else if (selectedId !== item.id) {
      clearLongPress();
      longPressTimerRef.current = window.setTimeout(() => {
        setSelectedId(item.id);
        longPressTimerRef.current = null;
      }, LONG_PRESS_MS);
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      kind: 'move',
      id: item.id,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: item.x,
      origY: item.y,
      origW: item.width,
      origH: item.height,
      aspect: item.width / Math.max(1, item.height),
      moved: false,
    };
  };

  const handleResizePointerDown = (
    e: ReactPointerEvent<HTMLButtonElement>,
    item: MoodBoardItem,
  ) => {
    e.stopPropagation();
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    clearLongPress();

    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      kind: 'resize',
      id: item.id,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: item.x,
      origY: item.y,
      origW: item.width,
      origH: item.height,
      aspect: item.width / Math.max(1, item.height),
      moved: false,
    };
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (Math.abs(dx) > 6 || Math.abs(dy) > 6) {
      clearLongPress();
      drag.moved = true;
    }

    const canvasW = canvasRef.current?.clientWidth ?? 1200;

    if (drag.kind === 'move') {
      const nextX = Math.max(0, Math.min(Math.max(0, canvasW - drag.origW), drag.origX + dx));
      const nextY = Math.max(0, drag.origY + dy);
      setItems((prev) =>
        prev.map((it) => (it.id === drag.id ? { ...it, x: nextX, y: nextY } : it)),
      );
    } else {
      const rawW = drag.origW + dx;
      const maxW = Math.max(MIN_SIZE, canvasW - drag.origX);
      const nextW = Math.max(MIN_SIZE, Math.min(maxW, rawW));
      const nextH = Math.max(MIN_SIZE, Math.round(nextW / drag.aspect));
      setItems((prev) =>
        prev.map((it) =>
          it.id === drag.id ? { ...it, width: nextW, height: nextH } : it,
        ),
      );
    }
  };

  const handlePointerUp = async (e: ReactPointerEvent<HTMLDivElement>) => {
    clearLongPress();
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    dragRef.current = null;

    if (drag.moved) {
      const latest = itemsRef.current.find((it) => it.id === drag.id);
      if (latest) {
        await updateCentralImageGeometry(latest.id, {
          x: Math.round(latest.x),
          y: Math.round(latest.y),
          width: Math.round(latest.width),
          height: Math.round(latest.height),
          zIndex: latest.zIndex,
        });
      }
    }
  };

  const bringForward = async (item: MoodBoardItem) => {
    const maxZ = items.reduce((m, it) => Math.max(m, it.zIndex), 0);
    const nextZ = maxZ + 1;
    const next = items
      .map((it) => (it.id === item.id ? { ...it, zIndex: nextZ } : it))
      .sort((a, b) => a.zIndex - b.zIndex);
    setItems(next);
    await persistZOrders(next);
  };

  const sendBackward = async (item: MoodBoardItem) => {
    const ordered = [...items].sort((a, b) => a.zIndex - b.zIndex);
    const without = ordered.filter((it) => it.id !== item.id);
    const reordered = [item, ...without].map((it, idx) => ({ ...it, zIndex: idx + 1 }));
    setItems(reordered);
    await persistZOrders(reordered);
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteCentralImage(pendingDelete.id);
      setItems((prev) => prev.filter((it) => it.id !== pendingDelete.id));
      if (selectedId === pendingDelete.id) setSelectedId(null);
      setPendingDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100dvh-5rem)] w-full flex-col gap-3">
      {/* Single prominent action at top — no headings, filters, search, or board chrome */}
      <div className="flex items-center">
        <button
          type="button"
          disabled={uploading}
          onClick={() => fileInputRef.current?.click()}
          className="pressable inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink shadow-[0_6px_18px_rgba(26,86,176,0.28)] hover:bg-accent-hover disabled:opacity-60"
        >
          <ImagePlus className="h-4.5 w-4.5 shrink-0" strokeWidth={2} aria-hidden="true" />
          {uploading ? 'Adding…' : 'Add Image'}
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/*"
          multiple
          onChange={(e) => void handleUploadChange(e)}
          className="sr-only"
          aria-label="Upload images to mood board"
        />
      </div>

      {/* Large open free-form canvas */}
      <div
        ref={canvasRef}
        onClick={() => setSelectedId(null)}
        onPointerMove={handlePointerMove}
        onPointerUp={(e) => void handlePointerUp(e)}
        onPointerCancel={(e) => void handlePointerUp(e)}
        style={{ minHeight: `${canvasHeight}px` }}
        className="relative w-full flex-1 overflow-x-hidden rounded-3xl bg-white/35 backdrop-blur-md dark:bg-slate-950/35"
      >
        {!loading && items.length === 0 ? (
          <div className="pointer-events-none flex h-[60vh] items-center justify-center p-6 text-center text-sm text-text-secondary">
            Click <strong className="mx-1 text-text-primary">Add Image</strong> to place photos on
            your canvas.
          </div>
        ) : null}

        {items.map((item) => {
          const isSelected = selectedId === item.id;
          const imgSrc = item.imageDataUrl || item.sourceUrl || '';
          const toolbarAbove = item.y >= 52;

          return (
            <div
              key={item.id}
              onClick={(e) => e.stopPropagation()}
              onPointerDown={(e) => handleItemPointerDown(e, item)}
              style={{
                left: `${item.x}px`,
                top: `${item.y}px`,
                width: `${item.width}px`,
                height: `${item.height}px`,
                zIndex: isSelected ? item.zIndex + 1000 : item.zIndex,
                touchAction: 'none',
              }}
              className={`absolute select-none rounded-2xl transition-shadow ${
                isSelected
                  ? 'cursor-grabbing ring-2 ring-accent shadow-[0_14px_34px_rgba(16,32,58,0.28)]'
                  : 'cursor-grab shadow-[0_6px_18px_rgba(16,32,58,0.16)] hover:shadow-[0_10px_24px_rgba(16,32,58,0.22)]'
              }`}
            >
              <img
                src={imgSrc}
                alt={item.title || 'Mood board image'}
                draggable={false}
                className="pointer-events-none h-full w-full rounded-2xl object-cover"
              />

              {/* Contextual controls appear ONLY when selected */}
              {isSelected ? (
                <>
                  <div
                    onPointerDown={(e) => e.stopPropagation()}
                    className={`absolute start-0 flex items-center gap-1 rounded-xl bg-surface/95 p-1 shadow-lg backdrop-blur-md ${
                      toolbarAbove ? '-top-12' : 'top-2 start-2'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void bringForward(item);
                      }}
                      aria-label="Bring forward"
                      title="Bring forward"
                      className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-primary hover:bg-accent-soft hover:text-accent-text"
                    >
                      <ArrowUpToLine className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void sendBackward(item);
                      }}
                      aria-label="Send backward"
                      title="Send backward"
                      className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-primary hover:bg-accent-soft hover:text-accent-text"
                    >
                      <ArrowDownToLine className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setPendingDelete(item);
                      }}
                      aria-label="Delete image"
                      title="Delete image"
                      className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-danger-text hover:bg-danger-bg"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  {/* Proportional corner resize handle */}
                  <button
                    type="button"
                    aria-label="Resize image"
                    title="Drag to resize"
                    onPointerDown={(e) => handleResizePointerDown(e, item)}
                    style={{ touchAction: 'none' }}
                    className="absolute -end-2 -bottom-2 h-6 w-6 cursor-nwse-resize rounded-full border-2 border-white bg-accent shadow-md"
                  />
                </>
              ) : null}
            </div>
          );
        })}
      </div>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        onConfirm={() => void handleConfirmDelete()}
        title="Delete image?"
        description="Remove this image from your Mood Board canvas?"
        confirmLabel="Delete image"
        busy={deleting}
      />
    </div>
  );
}