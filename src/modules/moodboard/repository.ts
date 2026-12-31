import { db } from '@/db/database';
import { DEFAULT_MOODBOARD_CATEGORIES } from './constants';
import type {
  MoodBoard,
  MoodBoardCategory,
  MoodBoardCollection,
  MoodBoardItem,
} from './types';

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

let seedPromise: Promise<void> | null = null;

/**
 * Seeds the 10 initial mood board categories once when empty.
 * Intentionally seeds zero fake boards or items.
 */
export async function ensureMoodBoardCategoriesSeeded(): Promise<void> {
  if (seedPromise) return seedPromise;

  seedPromise = (async () => {
    const count = await db.moodBoardCategories.count();
    if (count > 0) return;

    const now = new Date().toISOString();
    const defaults: MoodBoardCategory[] = DEFAULT_MOODBOARD_CATEGORIES.map((name, index) => ({
      id: `mbcat-default-${index + 1}`,
      name,
      sortOrder: index,
      createdAt: now,
    }));
    await db.moodBoardCategories.bulkPut(defaults);
  })();

  return seedPromise;
}

export interface MoodBoardSnapshot {
  boards: MoodBoard[];
  categories: MoodBoardCategory[];
  items: MoodBoardItem[];
  collections: MoodBoardCollection[];
}

export const moodBoardRepository = {
  async loadSnapshot(): Promise<MoodBoardSnapshot> {
    await ensureMoodBoardCategoriesSeeded();

    const [boards, categories, items, collections] = await Promise.all([
      db.moodBoards.toArray(),
      db.moodBoardCategories.orderBy('sortOrder').toArray(),
      db.moodBoardItems.toArray(),
      db.moodBoardCollections.orderBy('sortOrder').toArray(),
    ]);

    return { boards, categories, items, collections };
  },

  // ── Boards ────────────────────────────────────────────────────────────────

  async createBoard(
    input: Pick<MoodBoard, 'title'> &
      Partial<Omit<MoodBoard, 'id' | 'createdAt' | 'updatedAt'>>,
  ): Promise<MoodBoard> {
    const now = new Date().toISOString();
    const record: MoodBoard = {
      id: createId('brd'),
      title: input.title.trim(),
      description: input.description ?? '',
      categoryId: input.categoryId ?? null,
      coverImageDataUrl: input.coverImageDataUrl ?? null,
      preferredLayout: input.preferredLayout ?? 'canvas',
      background: input.background ?? 'glass',
      gridSpacing: input.gridSpacing ?? 'comfortable',
      canvasZoom: input.canvasZoom ?? 1,
      archivedAt: input.archivedAt ?? null,
      createdAt: now,
      updatedAt: now,
    };

    await db.moodBoards.put(record);
    return record;
  },

  async updateBoard(
    id: string,
    patch: Partial<Omit<MoodBoard, 'id' | 'createdAt'>>,
  ): Promise<void> {
    await db.moodBoards.update(id, {
      ...patch,
      updatedAt: new Date().toISOString(),
    });
  },

  async duplicateBoard(id: string): Promise<MoodBoard | null> {
    const existing = await db.moodBoards.get(id);
    if (!existing) return null;

    const now = new Date().toISOString();
    const newBoardId = createId('brd');

    const [items, collections] = await Promise.all([
      db.moodBoardItems.where('boardId').equals(id).toArray(),
      db.moodBoardCollections.where('boardId').equals(id).toArray(),
    ]);

    const colIdMap = new Map<string, string>();
    const duplicatedCollections: MoodBoardCollection[] = collections.map((col) => {
      const nextId = createId('mbcol');
      colIdMap.set(col.id, nextId);
      return {
        ...col,
        id: nextId,
        boardId: newBoardId,
        createdAt: now,
      };
    });

    const duplicatedItems: MoodBoardItem[] = items.map((item) => ({
      ...item,
      id: createId('mbi'),
      boardId: newBoardId,
      collectionId: item.collectionId ? colIdMap.get(item.collectionId) ?? null : null,
      createdAt: now,
      updatedAt: now,
    }));

    const duplicatedBoard: MoodBoard = {
      ...existing,
      id: newBoardId,
      title: `${existing.title} (Copy)`,
      archivedAt: null,
      createdAt: now,
      updatedAt: now,
    };

    await db.transaction(
      'rw',
      [db.moodBoards, db.moodBoardCollections, db.moodBoardItems],
      async () => {
        await db.moodBoards.put(duplicatedBoard);
        if (duplicatedCollections.length > 0) {
          await db.moodBoardCollections.bulkPut(duplicatedCollections);
        }
        if (duplicatedItems.length > 0) {
          await db.moodBoardItems.bulkPut(duplicatedItems);
        }
      },
    );

    return duplicatedBoard;
  },

  async archiveBoard(id: string): Promise<void> {
    await moodBoardRepository.updateBoard(id, { archivedAt: new Date().toISOString() });
  },

  async restoreBoard(id: string): Promise<void> {
    await moodBoardRepository.updateBoard(id, { archivedAt: null });
  },

  async deleteBoard(id: string): Promise<void> {
    await db.transaction(
      'rw',
      [db.moodBoards, db.moodBoardItems, db.moodBoardCollections],
      async () => {
        await db.moodBoards.delete(id);
        await db.moodBoardItems.where('boardId').equals(id).delete();
        await db.moodBoardCollections.where('boardId').equals(id).delete();
      },
    );
  },

  // ── Categories (Customizable) ─────────────────────────────────────────────

  async createCategory(name: string): Promise<MoodBoardCategory> {
    const count = await db.moodBoardCategories.count();
    const record: MoodBoardCategory = {
      id: createId('mbcat'),
      name: name.trim(),
      sortOrder: count,
      createdAt: new Date().toISOString(),
    };
    await db.moodBoardCategories.put(record);
    return record;
  },

  async updateCategory(id: string, name: string): Promise<void> {
    await db.moodBoardCategories.update(id, { name: name.trim() });
  },

  async deleteCategory(id: string): Promise<void> {
    await db.transaction('rw', [db.moodBoardCategories, db.moodBoards], async () => {
      await db.moodBoardCategories.delete(id);
      const matching = await db.moodBoards.where('categoryId').equals(id).toArray();
      const now = new Date().toISOString();
      for (const board of matching) {
        await db.moodBoards.update(board.id, { categoryId: null, updatedAt: now });
      }
    });
  },

  // ── Board Collections (Optional Groups) ───────────────────────────────────

  async createCollection(boardId: string, name: string): Promise<MoodBoardCollection> {
    const count = await db.moodBoardCollections.where('boardId').equals(boardId).count();
    const record: MoodBoardCollection = {
      id: createId('mbcol'),
      boardId,
      name: name.trim(),
      sortOrder: count,
      createdAt: new Date().toISOString(),
    };
    await db.moodBoardCollections.put(record);
    await db.moodBoards.update(boardId, { updatedAt: new Date().toISOString() });
    return record;
  },

  async updateCollection(id: string, name: string): Promise<void> {
    const existing = await db.moodBoardCollections.get(id);
    if (!existing) return;
    const now = new Date().toISOString();
    await db.moodBoardCollections.update(id, { name: name.trim() });
    await db.moodBoards.update(existing.boardId, { updatedAt: now });
  },

  async deleteCollection(id: string): Promise<void> {
    const existing = await db.moodBoardCollections.get(id);
    if (!existing) return;
    const now = new Date().toISOString();
    await db.transaction(
      'rw',
      [db.moodBoardCollections, db.moodBoardItems, db.moodBoards],
      async () => {
        await db.moodBoardCollections.delete(id);
        const items = await db.moodBoardItems.where('collectionId').equals(id).toArray();
        for (const item of items) {
          await db.moodBoardItems.update(item.id, { collectionId: null, updatedAt: now });
        }
        await db.moodBoards.update(existing.boardId, { updatedAt: now });
      },
    );
  },

  // ── Board Items ───────────────────────────────────────────────────────────

  async createItem(
    input: Pick<MoodBoardItem, 'boardId' | 'type'> &
      Partial<Omit<MoodBoardItem, 'id' | 'createdAt' | 'updatedAt'>>,
  ): Promise<MoodBoardItem> {
    const existing = await db.moodBoardItems.where('boardId').equals(input.boardId).toArray();
    const maxZ = existing.reduce((max, i) => Math.max(max, i.zIndex), 0);
    const maxOrder = existing.reduce((max, i) => Math.max(max, i.sortOrder), -1);
    const idx = existing.length;

    // Gentle staggered placement on Canvas so new items never stack invisibly on top of each other.
    const defaultX = 48 + (idx % 4) * 56;
    const defaultY = 48 + Math.floor(idx / 4) * 48 + (idx % 3) * 28;
    const defaultWidth =
      input.type === 'quote' || input.type === 'text'
        ? 280
        : input.type === 'link'
          ? 270
          : 260;
    const defaultHeight =
      input.type === 'text' ? 160 : input.type === 'quote' ? 190 : input.type === 'link' ? 160 : 220;

    const now = new Date().toISOString();
    const record: MoodBoardItem = {
      id: createId('mbi'),
      boardId: input.boardId,
      collectionId: input.collectionId ?? null,
      type: input.type,
      title: input.title?.trim() ?? '',
      description: input.description ?? '',
      body: input.body ?? '',
      attribution: input.attribution ?? '',
      imageDataUrl: input.imageDataUrl ?? null,
      imageMimeType: input.imageMimeType ?? null,
      sourceUrl: input.sourceUrl ?? null,
      sourcePlatform: input.sourcePlatform ?? null,
      notes: input.notes ?? '',
      tags: input.tags ?? [],
      x: input.x ?? defaultX,
      y: input.y ?? defaultY,
      width: input.width ?? defaultWidth,
      height: input.height ?? defaultHeight,
      zIndex: input.zIndex ?? maxZ + 1,
      sortOrder: input.sortOrder ?? maxOrder + 1,
      createdAt: now,
      updatedAt: now,
    };

    await db.transaction('rw', [db.moodBoardItems, db.moodBoards], async () => {
      await db.moodBoardItems.put(record);
      await db.moodBoards.update(input.boardId, { updatedAt: now });
    });

    return record;
  },

  async updateItem(
    id: string,
    patch: Partial<Omit<MoodBoardItem, 'id' | 'createdAt'>>,
  ): Promise<void> {
    const existing = await db.moodBoardItems.get(id);
    if (!existing) return;
    const now = new Date().toISOString();
    await db.transaction('rw', [db.moodBoardItems, db.moodBoards], async () => {
      await db.moodBoardItems.update(id, { ...patch, updatedAt: now });
      await db.moodBoards.update(existing.boardId, { updatedAt: now });
      if (patch.boardId && patch.boardId !== existing.boardId) {
        await db.moodBoards.update(patch.boardId, { updatedAt: now });
      }
    });
  },

  async duplicateItem(id: string): Promise<MoodBoardItem | null> {
    const existing = await db.moodBoardItems.get(id);
    if (!existing) return null;
    return moodBoardRepository.createItem({
      ...existing,
      title: existing.title ? `${existing.title} (Copy)` : '',
      x: existing.x + 28,
      y: existing.y + 28,
    });
  },

  async moveItemToBoard(id: string, targetBoardId: string): Promise<void> {
    const existing = await db.moodBoardItems.get(id);
    if (!existing || existing.boardId === targetBoardId) return;
    await moodBoardRepository.updateItem(id, {
      boardId: targetBoardId,
      collectionId: null,
    });
  },

  async reorderItems(boardId: string, orderedIds: string[]): Promise<void> {
    const now = new Date().toISOString();
    await db.transaction('rw', [db.moodBoardItems, db.moodBoards], async () => {
      for (let i = 0; i < orderedIds.length; i++) {
        await db.moodBoardItems.update(orderedIds[i], { sortOrder: i, updatedAt: now });
      }
      await db.moodBoards.update(boardId, { updatedAt: now });
    });
  },

  async deleteItem(id: string): Promise<void> {
    const existing = await db.moodBoardItems.get(id);
    if (!existing) return;
    const now = new Date().toISOString();
    await db.transaction('rw', [db.moodBoardItems, db.moodBoards], async () => {
      await db.moodBoardItems.delete(id);
      await db.moodBoards.update(existing.boardId, { updatedAt: now });
    });
  },
};
