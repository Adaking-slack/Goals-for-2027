export type IdeaStatus =
  | 'raw'
  | 'developing'
  | 'ready'
  | 'planned'
  | 'published'
  | 'archived';

export type ProductionStage =
  | 'idea'
  | 'research'
  | 'scriptwriting'
  | 'production'
  | 'editing'
  | 'ready_to_publish'
  | 'published';

export type PriorityLevel = 'low' | 'medium' | 'high';

export type BuiltInPlatform =
  | 'Instagram'
  | 'TikTok'
  | 'YouTube'
  | 'LinkedIn'
  | 'Facebook'
  | 'X'
  | 'Blog / Website';

export type BuiltInFormat =
  | 'Short-form video'
  | 'Long-form video'
  | 'Carousel'
  | 'Single-image post'
  | 'Story'
  | 'Text post'
  | 'Article';

export interface ProductionChecklistItem {
  id: string;
  label: string;
  completed: boolean;
}

export interface ContentAttachment {
  id: string;
  name: string;
  mimeType: string;
  /** Stored as a data URL for offline-first local persistence. */
  dataUrl: string;
  addedAt: string;
}

/**
 * Single source of truth for a content piece across the entire Content Creation Workspace.
 * Workflow: Ideas Bank → Weekly Planner → Content Calendar → Production Tracker → Performance Tracker.
 * Keeping one record with a stable ID prevents duplicate or conflicting titles/dates across views.
 */
export interface ContentItem {
  id: string;
  title: string;
  description: string;
  topic: string;
  categoryId: string | null;
  platform: string | null;
  format: string | null;
  tags: string[];
  objective: string;
  targetAudience: string;
  script: string;
  caption: string;
  notes: string;
  researchNotes: string;
  productionNotes: string;
  editingNotes: string;
  referenceLinks: string[];
  /** Links to records in `contentReferences`. */
  referenceIds: string[];
  attachments: ContentAttachment[];
  ideaStatus: IdeaStatus;
  productionStage: ProductionStage;
  checklist: ProductionChecklistItem[];
  inIdeasBank: boolean;
  inCalendar: boolean;
  /** ISO Monday date (YYYY-MM-DD) when planned inside Weekly Planner. */
  plannedWeekStart: string | null;
  /** ISO date (YYYY-MM-DD). */
  plannedCreationDate: string | null;
  /** ISO date (YYYY-MM-DD). */
  publicationDate: string | null;
  /** Optional 24h time string (HH:mm). */
  publicationTime: string | null;
  priority: PriorityLevel;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
}

export interface ContentCategory {
  id: string;
  name: string;
  sortOrder: number;
  createdAt: string;
}

export interface ContentCustomOption {
  id: string;
  kind: 'platform' | 'format';
  label: string;
  createdAt: string;
}

export interface WeeklyContentTarget {
  id: string;
  label: string;
  format: string | null;
  categoryId: string | null;
  targetCount: number;
}

export interface WeeklyReview {
  accomplished: string;
  incomplete: string;
  performedWell: string;
  challenges: string;
  lessonsLearned: string;
  improveNextWeek: string;
}

export interface WeeklyPlan {
  /** ISO Monday date (YYYY-MM-DD) used as primary key. */
  weekStart: string;
  targets: WeeklyContentTarget[];
  review: WeeklyReview;
  updatedAt: string;
}

export interface PerformanceRecord {
  id: string;
  contentItemId: string;
  platform: string | null;
  publicationDate: string | null;
  views: number | null;
  likes: number | null;
  comments: number | null;
  shares: number | null;
  saves: number | null;
  reach: number | null;
  impressions: number | null;
  followersGained: number | null;
  observations: string;
  recordedAt: string;
  updatedAt: string;
}

export interface ReferenceCollection {
  id: string;
  name: string;
  sortOrder: number;
  createdAt: string;
}

export interface ContentReference {
  id: string;
  title: string;
  url: string;
  platform: string;
  description: string;
  whySaved: string;
  whatInteresting: string;
  potentialIdeas: string;
  collectionId: string | null;
  tags: string[];
  screenshots: ContentAttachment[];
  /** Links to records in `contentItems`. */
  linkedContentIds: string[];
  savedAt: string;
  updatedAt: string;
}
