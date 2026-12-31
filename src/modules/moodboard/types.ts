export type MoodBoardLayout = 'canvas' | 'grid';

export type MoodBoardBackground =
  | 'glass'
  | 'dots'
  | 'grid'
  | 'paper'
  | 'sky'
  | 'blush'
  | 'sage';

export type MoodBoardItemType =
  | 'image'
  | 'external_image'
  | 'text'
  | 'quote'
  | 'link';

export interface MoodBoardCategory {
  id: string;
  name: string;
  sortOrder: number;
  createdAt: string;
}

export interface MoodBoardCollection {
  id: string;
  boardId: string;
  name: string;
  sortOrder: number;
  createdAt: string;
}

export interface MoodBoard {
  id: string;
  title: string;
  description: string;
  categoryId: string | null;
  /** Persistent offline data URL for custom cover image, or null to show item collage. */
  coverImageDataUrl: string | null;
  preferredLayout: MoodBoardLayout;
  background: MoodBoardBackground;
  gridSpacing: 'compact' | 'comfortable' | 'airy';
  canvasZoom: number;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MoodBoardItem {
  id: string;
  boardId: string;
  collectionId: string | null;
  type: MoodBoardItemType;
  title: string;
  description: string;
  /** Primary body for text items or quote text. */
  body: string;
  /** Author/source attribution for quotes or images. */
  attribution: string;
  /** Persistent offline data URL for uploaded images. */
  imageDataUrl: string | null;
  imageMimeType: string | null;
  /** Original external URL for links and external images. */
  sourceUrl: string | null;
  sourcePlatform: string | null;
  notes: string;
  tags: string[];
  /** Canvas geometry preserved independently of Grid layout. */
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  /** Grid ordering preserved independently of Canvas coordinates. */
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}
