import { db } from '@/db/database';
import {
  DEFAULT_JOURNAL_CATEGORIES,
  DEFAULT_RANDOM_NOTE_CATEGORIES,
} from './constants';
import type {
  BookRecord,
  JournalCategory,
  JournalEntry,
  RandomNote,
  RandomNoteCategory,
} from './types';

let seedPromise: Promise<void> | null = null;

export function makeKnowledgeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function nowLocalDateTimeInput(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${day}T${hh}:${mm}`;
}

/**
 * Seeds only the customizable default categories once when empty.
 * Inserts zero fake journal entries, notes, or books.
 */
export async function ensureKnowledgeSeeded(): Promise<void> {
  if (seedPromise) return seedPromise;
  seedPromise = (async () => {
    const now = new Date().toISOString();
    const [jCatCount, nCatCount] = await Promise.all([
      db.journalCategories.count(),
      db.randomNoteCategories.count(),
    ]);
    const ops: Promise<unknown>[] = [];
    if (jCatCount === 0) {
      ops.push(
        db.journalCategories.bulkPut(
          DEFAULT_JOURNAL_CATEGORIES.map((name, i) => ({
            id: `jcat-${i + 1}`,
            name,
            sortOrder: i,
            createdAt: now,
          })),
        ),
      );
    }
    if (nCatCount === 0) {
      ops.push(
        db.randomNoteCategories.bulkPut(
          DEFAULT_RANDOM_NOTE_CATEGORIES.map((name, i) => ({
            id: `ncat-${i + 1}`,
            name,
            sortOrder: i,
            createdAt: now,
          })),
        ),
      );
    }
    if (ops.length > 0) await Promise.all(ops);
  })();
  return seedPromise;
}

export interface KnowledgeSnapshot {
  journalEntries: JournalEntry[];
  journalCategories: JournalCategory[];
  randomNotes: RandomNote[];
  randomNoteCategories: RandomNoteCategory[];
  books: BookRecord[];
}

export const knowledgeRepository = {
  async loadSnapshot(): Promise<KnowledgeSnapshot> {
    await ensureKnowledgeSeeded();
    const [
      journalEntries,
      journalCategories,
      randomNotes,
      randomNoteCategories,
      books,
    ] = await Promise.all([
      db.journalEntries.toArray(),
      db.journalCategories.orderBy('sortOrder').toArray(),
      db.randomNotes.toArray(),
      db.randomNoteCategories.orderBy('sortOrder').toArray(),
      db.books.toArray(),
    ]);
    return {
      journalEntries,
      journalCategories,
      randomNotes,
      randomNoteCategories,
      books,
    };
  },

  // --- Journal Categories ---
  async createJournalCategory(name: string) {
    const existing = await db.journalCategories.toArray();
    const maxSort = existing.reduce((m, c) => Math.max(m, c.sortOrder), -1);
    await db.journalCategories.put({
      id: makeKnowledgeId('jcat'),
      name: name.trim(),
      sortOrder: maxSort + 1,
      createdAt: new Date().toISOString(),
    });
  },
  renameJournalCategory: (id: string, name: string) =>
    db.journalCategories.update(id, { name: name.trim() }),
  async deleteJournalCategory(id: string) {
    await db.transaction('rw', [db.journalCategories, db.journalEntries], async () => {
      await db.journalCategories.delete(id);
      await db.journalEntries.where('categoryId').equals(id).modify({ categoryId: null });
    });
  },

  // --- Random Note Categories ---
  async createRandomNoteCategory(name: string) {
    const existing = await db.randomNoteCategories.toArray();
    const maxSort = existing.reduce((m, c) => Math.max(m, c.sortOrder), -1);
    await db.randomNoteCategories.put({
      id: makeKnowledgeId('ncat'),
      name: name.trim(),
      sortOrder: maxSort + 1,
      createdAt: new Date().toISOString(),
    });
  },
  renameRandomNoteCategory: (id: string, name: string) =>
    db.randomNoteCategories.update(id, { name: name.trim() }),
  async deleteRandomNoteCategory(id: string) {
    await db.transaction('rw', [db.randomNoteCategories, db.randomNotes], async () => {
      await db.randomNoteCategories.delete(id);
      await db.randomNotes.where('categoryId').equals(id).modify({ categoryId: null });
    });
  },

  // --- Journal Entries ---
  async putJournalEntry(entry: JournalEntry) {
    await db.journalEntries.put({ ...entry, updatedAt: new Date().toISOString() });
  },
  deleteJournalEntry: (id: string) => db.journalEntries.delete(id),

  // --- Random Notes ---
  async putRandomNote(note: RandomNote) {
    await db.randomNotes.put({ ...note, updatedAt: new Date().toISOString() });
  },
  deleteRandomNote: (id: string) => db.randomNotes.delete(id),

  // --- Books ---
  async putBook(book: BookRecord) {
    await db.books.put({ ...book, updatedAt: new Date().toISOString() });
  },
  deleteBook: (id: string) => db.books.delete(id),
};