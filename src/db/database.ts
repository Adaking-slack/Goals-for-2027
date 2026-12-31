import Dexie, { type EntityTable } from 'dexie';
import type {
  ContentCategory,
  ContentCustomOption,
  ContentItem,
  ContentReference,
  PerformanceRecord,
  ReferenceCollection,
  WeeklyPlan,
} from '@/modules/content/types';
import type {
  AnnualGoal,
  GoalCategory,
  GoalMilestone,
  GoalObjective,
  GoalProgressSnapshot,
  GoalReview,
  TaskItem,
} from '@/modules/goals/types';

export interface AppSettingRecord {
  key: string;
  value: unknown;
  updatedAt: string;
}

export interface BackupMetadata {
  schemaVersion: number;
  appName: string;
  exportedAt: string;
  tables: Record<string, unknown[]>;
}

/**
 * Central IndexedDB database for LifeOS.
 * As each module is approved and built, add its typed tables and bump
 * the schema version inside a new `this.version(N).stores(...)` block.
 *
 * Components should read/write through module repositories rather than
 * querying `db` directly so a cloud-sync adapter (e.g. Supabase) can be
 * introduced later without rewriting UI modules.
 */
export class LifeOSDatabase extends Dexie {
  appSettings!: EntityTable<AppSettingRecord, 'key'>;
  contentItems!: EntityTable<ContentItem, 'id'>;
  contentCategories!: EntityTable<ContentCategory, 'id'>;
  contentCustomOptions!: EntityTable<ContentCustomOption, 'id'>;
  weeklyPlans!: EntityTable<WeeklyPlan, 'weekStart'>;
  performanceRecords!: EntityTable<PerformanceRecord, 'id'>;
  contentReferences!: EntityTable<ContentReference, 'id'>;
  referenceCollections!: EntityTable<ReferenceCollection, 'id'>;
  goals!: EntityTable<AnnualGoal, 'id'>;
  goalCategories!: EntityTable<GoalCategory, 'id'>;
  goalObjectives!: EntityTable<GoalObjective, 'id'>;
  goalMilestones!: EntityTable<GoalMilestone, 'id'>;
  tasks!: EntityTable<TaskItem, 'id'>;
  goalReviews!: EntityTable<GoalReview, 'id'>;
  goalProgressHistory!: EntityTable<GoalProgressSnapshot, 'id'>;

  constructor() {
    super('lifeos_db');

    this.version(1).stores({
      appSettings: '&key, updatedAt',
    });

    // Version 2: Content Creation Workspace shared relational schema
    this.version(2).stores({
      appSettings: '&key, updatedAt',
      contentItems:
        '&id, ideaStatus, productionStage, platform, format, categoryId, publicationDate, plannedWeekStart, inIdeasBank, inCalendar, archivedAt, createdAt, updatedAt, *tags, *referenceIds',
      contentCategories: '&id, name, sortOrder',
      contentCustomOptions: '&id, kind, label',
      weeklyPlans: '&weekStart, updatedAt',
      performanceRecords: '&id, contentItemId, platform, recordedAt, updatedAt',
      contentReferences: '&id, platform, collectionId, savedAt, updatedAt, *tags, *linkedContentIds',
      referenceCollections: '&id, name, sortOrder',
    });

    // Version 3: Annual Goals, Objectives, Milestones, Reviews & shared Tasks table
    this.version(3).stores({
      appSettings: '&key, updatedAt',
      contentItems:
        '&id, ideaStatus, productionStage, platform, format, categoryId, publicationDate, plannedWeekStart, inIdeasBank, inCalendar, archivedAt, createdAt, updatedAt, *tags, *referenceIds',
      contentCategories: '&id, name, sortOrder',
      contentCustomOptions: '&id, kind, label',
      weeklyPlans: '&weekStart, updatedAt',
      performanceRecords: '&id, contentItemId, platform, recordedAt, updatedAt',
      contentReferences: '&id, platform, collectionId, savedAt, updatedAt, *tags, *linkedContentIds',
      referenceCollections: '&id, name, sortOrder',
      goals: '&id, year, categoryId, status, priority, targetDate, archivedAt, createdAt, updatedAt',
      goalCategories: '&id, name, sortOrder',
      goalObjectives:
        '&id, goalId, year, level, parentObjectiveId, quarter, month, weekStart, status, targetDate',
      goalMilestones: '&id, goalId, year, objectiveId, status, targetDate',
      tasks: '&id, goalId, objectiveId, dueDate, completed, priority, createdAt, updatedAt',
      goalReviews: '&id, year, periodType, periodKey, updatedAt',
      goalProgressHistory: '&id, goalId, year, date, recordedAt',
    });
  }
}

export const db = new LifeOSDatabase();

export const settingsRepository = {
  async get<T>(key: string): Promise<T | undefined> {
    const record = await db.appSettings.get(key);
    return record?.value as T | undefined;
  },

  async set<T>(key: string, value: T): Promise<void> {
    await db.appSettings.put({
      key,
      value,
      updatedAt: new Date().toISOString(),
    });
  },

  async getAll(): Promise<AppSettingRecord[]> {
    return db.appSettings.toArray();
  },

  async remove(key: string): Promise<void> {
    await db.appSettings.delete(key);
  },

  async clear(): Promise<void> {
    await db.appSettings.clear();
  },
};
