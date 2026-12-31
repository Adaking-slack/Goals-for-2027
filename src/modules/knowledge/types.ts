export type JournalMood =
  | 'calm'
  | 'grateful'
  | 'energized'
  | 'reflective'
  | 'stressed'
  | 'sad'
  | 'neutral';

export type BookReadingStatus =
  | 'want_to_read'
  | 'currently_reading'
  | 'completed'
  | 'abandoned';

export type KnowledgeRecordKind = 'journal' | 'note' | 'book';

export interface KnowledgeLink {
  kind: KnowledgeRecordKind;
  id: string;
  label: string;
}

export interface JournalCategory {
  id: string;
  name: string;
  sortOrder: number;
  createdAt: string;
}

export interface JournalEntry {
  id: string;
  title: string; // Optional
  content: string;
  /** Editable local ISO datetime string (YYYY-MM-DDTHH:mm). */
  entryDateTime: string;
  categoryId: string | null;
  tags: string[];
  mood: JournalMood | null;
  promptUsed: string;
  pinned: boolean;
  links: KnowledgeLink[];
  createdAt: string;
  updatedAt: string;
}

export interface RandomNoteCategory {
  id: string;
  name: string;
  sortOrder: number;
  createdAt: string;
}

export interface RandomNote {
  id: string;
  title: string;
  content: string;
  categoryId: string | null;
  tags: string[];
  pinned: boolean;
  links: KnowledgeLink[];
  createdAt: string;
  updatedAt: string;
}

export interface BookRecord {
  id: string;
  title: string;
  author: string;
  /** Optional uploaded cover image stored offline as data URL. */
  coverDataUrl: string;
  dateStarted: string | null; // YYYY-MM-DD
  dateCompleted: string | null; // YYYY-MM-DD
  status: BookReadingStatus;
  genre: string;
  rating: number | null; // 1–5
  review: string;
  keyLessons: string;
  favoriteQuotes: string;
  tags: string[];
  links: KnowledgeLink[];
  createdAt: string;
  updatedAt: string;
}