import { db } from '@/db/database';
import type { MoodBoardItem } from './types';

export const CENTRAL_BOARD_ID = 'central-mood-board';

function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `mbi-${crypto.randomUUID()}`;
  }
  return `mbi-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * Ensures there is a single central mood board and consolidates any existing
 * uploaded/external images from previous multiple boards into it without
 * duplicating or deleting user content.
 */
export async function loadCentralBoardImages(): Promise<MoodBoardItem[]> {
  const allItems = await db.moodBoardItems.toArray();
  const imageItems = allItems.filter(
    (item) =>
      (item.type === 'image' && Boolean(item.imageDataUrl)) ||
      (item.type === 'external_image' && Boolean(item.imageDataUrl || item.sourceUrl)),
  );

  // Deduplicate by exact image source string while preserving existing coordinates & order.
  const seenSrc = new Set<string>();
  const keptIds = new Set<string>();
  const occupiedSpots = new Set<string>();
  const updates: MoodBoardItem[] = [];

  // Prioritize items already belonging to the central board, then oldest-first.
  const sorted = [...imageItems].sort((a, b) => {
    const aCentral = a.boardId === CENTRAL_BOARD_ID ? 0 : 1;
    const bCentral = b.boardId === CENTRAL_BOARD_ID ? 0 : 1;
    if (aCentral !== bCentral) return aCentral - bCentral;
    return a.createdAt.localeCompare(b.createdAt);
  });

  const result: MoodBoardItem[] = [];
  let maxZ = 0;

  for (const item of sorted) {
    const srcKey = item.imageDataUrl || item.sourceUrl || item.id;
    if (seenSrc.has(srcKey)) {
      continue;
    }
    seenSrc.add(srcKey);
    keptIds.add(item.id);

    let nextX = Number.isFinite(item.x) ? Math.max(0, item.x) : 24;
    let nextY = Number.isFinite(item.y) ? Math.max(0, item.y) : 24;
    const spotKey = `${Math.round(nextX / 16)}:${Math.round(nextY / 16)}`;

    // Avoid piling consolidated images from different boards onto the exact same pixel.
    let changed = item.boardId !== CENTRAL_BOARD_ID;
    if (occupiedSpots.has(spotKey) && item.boardId !== CENTRAL_BOARD_ID) {
      const idx = result.length;
      nextX = 24 + (idx % 4) * 56;
      nextY = 24 + Math.floor(idx / 4) * 56;
      changed = true;
    }
    occupiedSpots.add(`${Math.round(nextX / 16)}:${Math.round(nextY / 16)}`);

    const zIndex = Number.isFinite(item.zIndex) && item.zIndex > 0 ? item.zIndex : ++maxZ;
    if (zIndex > maxZ) maxZ = zIndex;

    const normalized: MoodBoardItem = {
      ...item,
      boardId: CENTRAL_BOARD_ID,
      x: nextX,
      y: nextY,
      width: Number.isFinite(item.width) && item.width >= 60 ? item.width : 240,
      height: Number.isFinite(item.height) && item.height >= 60 ? item.height : 240,
      zIndex,
    };

    if (changed) {
      updates.push(normalized);
    }
    result.push(normalized);
  }

  if (updates.length > 0) {
    await db.transaction('rw', [db.moodBoards, db.moodBoardItems], async () => {
      const existingCentral = await db.moodBoards.get(CENTRAL_BOARD_ID);
      if (!existingCentral) {
        const now = new Date().toISOString();
        await db.moodBoards.put({
          id: CENTRAL_BOARD_ID,
          title: 'Mood Board',
          description: '',
          categoryId: null,
          coverImageDataUrl: null,
          preferredLayout: 'canvas',
          background: 'glass',
          gridSpacing: 'comfortable',
          canvasZoom: 1,
          archivedAt: null,
          createdAt: now,
          updatedAt: now,
        });
      }
      await db.moodBoardItems.bulkPut(updates);
    });
  }

  return result.sort((a, b) => a.zIndex - b.zIndex);
}

function readImageDimensions(dataUrl: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      resolve({
        width: img.naturalWidth || 260,
        height: img.naturalHeight || 260,
      });
    };
    img.onerror = () => resolve({ width: 260, height: 260 });
    img.src = dataUrl;
  });
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Could not read image file.'));
    };
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.readAsDataURL(file);
  });
}

export async function addCentralImages(
  files: File[],
  canvasWidth: number,
  existingItems: MoodBoardItem[],
): Promise<MoodBoardItem[]> {
  const validFiles = files.filter((f) => f.type.startsWith('image/'));
  if (validFiles.length === 0) return [];

  const now = new Date().toISOString();
  let maxZ = existingItems.reduce((m, it) => Math.max(m, it.zIndex || 0), 0);
  const created: MoodBoardItem[] = [];

  const defaultMaxW = Math.min(280, Math.max(160, canvasWidth * 0.42));

  for (let i = 0; i < validFiles.length; i += 1) {
    const file = validFiles[i];
    const dataUrl = await fileToDataUrl(file);
    const dims = await readImageDimensions(dataUrl);
    const aspect = dims.width / Math.max(1, dims.height);

    let width = defaultMaxW;
    let height = Math.round(width / aspect);
    if (height > 360) {
      height = 360;
      width = Math.round(height * aspect);
    }

    const col = (existingItems.length + i) % 3;
    const row = Math.floor((existingItems.length + i) / 3);
    const x = Math.max(16, Math.min(Math.max(16, canvasWidth - width - 16), 24 + col * 48));
    const y = 24 + row * 48;

    created.push({
      id: makeId(),
      boardId: CENTRAL_BOARD_ID,
      collectionId: null,
      type: 'image',
      title: file.name,
      description: '',
      body: '',
      attribution: '',
      imageDataUrl: dataUrl,
      imageMimeType: file.type || 'image/png',
      sourceUrl: null,
      sourcePlatform: null,
      notes: '',
      tags: [],
      x,
      y,
      width,
      height,
      zIndex: ++maxZ,
      sortOrder: existingItems.length + i,
      createdAt: now,
      updatedAt: now,
    });
  }

  await db.moodBoardItems.bulkPut(created);
  return created;
}

export async function updateCentralImageGeometry(
  id: string,
  patch: Pick<MoodBoardItem, 'x' | 'y' | 'width' | 'height' | 'zIndex'>,
): Promise<void> {
  await db.moodBoardItems.update(id, {
    ...patch,
    updatedAt: new Date().toISOString(),
  });
}

export async function persistZOrders(items: MoodBoardItem[]): Promise<void> {
  const now = new Date().toISOString();
  await db.transaction('rw', db.moodBoardItems, async () => {
    await Promise.all(
      items.map((item) =>
        db.moodBoardItems.update(item.id, { zIndex: item.zIndex, updatedAt: now }),
      ),
    );
  });
}

export async function deleteCentralImage(id: string): Promise<void> {
  await db.moodBoardItems.delete(id);
}