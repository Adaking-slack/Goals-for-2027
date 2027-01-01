import Dexie, { type DBCore, type DBCoreMutateRequest, type DBCoreTable, type EntityTable } from 'dexie';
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
import type {
  MoodBoard,
  MoodBoardCategory,
  MoodBoardCollection,
  MoodBoardItem,
} from '@/modules/moodboard/types';
import type {
  IncomeCategory,
  IncomePayment,
  IncomeRecord,
  IncomeSource,
  IncomeTarget,
} from '@/modules/income/types';
import type {
  Habit,
  HabitCategory,
  HabitChallenge,
  HabitLog,
  HabitReview,
  HabitRoutine,
} from '@/modules/habits/types';
import type {
  AcademicExam,
  AcademicProfile,
  AcademicResource,
  CareerCertification,
  CareerCourse,
  CareerGoal,
  CareerMilestone,
  CareerNetworkingActivity,
  CareerNote,
  CareerProfile,
  CareerProject,
  CareerSkill,
  CareerTaxonomyItem,
  JobApplication,
  StudySession,
} from '@/modules/career/types';
import type {
  BookRecord,
  JournalCategory,
  JournalEntry,
  RandomNote,
  RandomNoteCategory,
} from '@/modules/knowledge/types';
import type {
  MediaCacheRecord,
  SyncConflictRecord,
  SyncMetaRecord,
  SyncOutboxRecord,
  SyncRecordState,
} from '@/sync/types';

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
 * All 52 application data tables synchronised with the central Supabase backend.
 * Internal sync tables (syncOutbox, syncRecordState, syncConflicts, syncMeta, mediaCache)
 * are intentionally excluded.
 */
export const SYNCED_TABLE_NAMES = [
  'appSettings',
  'contentItems',
  'contentCategories',
  'contentCustomOptions',
  'weeklyPlans',
  'performanceRecords',
  'contentReferences',
  'referenceCollections',
  'goals',
  'goalCategories',
  'goalObjectives',
  'goalMilestones',
  'tasks',
  'goalReviews',
  'goalProgressHistory',
  'moodBoards',
  'moodBoardCategories',
  'moodBoardItems',
  'moodBoardCollections',
  'incomeRecords',
  'incomeSources',
  'incomeCategories',
  'incomeTargets',
  'incomePayments',
  'habits',
  'habitCategories',
  'habitRoutines',
  'habitLogs',
  'habitChallenges',
  'habitReviews',
  'careerProfile',
  'careerGoals',
  'careerSkills',
  'careerSkillCategories',
  'careerCourses',
  'careerCertifications',
  'careerProjects',
  'careerNetworking',
  'careerMilestones',
  'jobApplications',
  'careerRecruitmentStages',
  'academicProfiles',
  'academicExams',
  'academicStudySessions',
  'academicResources',
  'careerNotes',
  'careerNoteCategories',
  'journalEntries',
  'journalCategories',
  'randomNotes',
  'randomNoteCategories',
  'books',
] as const;

export type SyncedTableName = (typeof SYNCED_TABLE_NAMES)[number];

export const SYNCED_TABLE_SET: ReadonlySet<string> = new Set<string>(SYNCED_TABLE_NAMES);

/** Device-local `appSettings` keys that should stay per-device (not synced across devices). */
const DEVICE_ONLY_SETTING_KEYS = new Set<string>(['theme']);

export function getPrimaryKeyField(tableName: string): string {
  if (tableName === 'appSettings') return 'key';
  if (tableName === 'weeklyPlans') return 'weekStart';
  return 'id';
}

export function extractRecordId(tableName: string, record: Record<string, unknown>): string | null {
  const pkField = getPrimaryKeyField(tableName);
  const raw = record[pkField];
  if (typeof raw === 'string' && raw.length > 0) return raw;
  if (typeof raw === 'number' && Number.isFinite(raw)) return String(raw);
  return null;
}

export function shouldSyncRecord(tableName: string, recordId: string): boolean {
  if (!SYNCED_TABLE_SET.has(tableName)) return false;
  if (tableName === 'appSettings' && DEVICE_ONLY_SETTING_KEYS.has(recordId)) return false;
  return true;
}

export function makeSyncCompositeKey(tableName: string, recordId: string): string {
  return `${tableName}:${recordId}`;
}

export interface RawOutboxEvent {
  tableName: string;
  recordId: string;
  operation: 'upsert' | 'delete';
  payload: Record<string, unknown> | null;
  clientUpdatedAt: string;
}

type OutboxListener = () => void;
let outboxListener: OutboxListener | null = null;
let activeSyncUserId: string | null = null;

export function setSyncRuntimeContext(userId: string | null, listener: OutboxListener | null): void {
  activeSyncUserId = userId;
  outboxListener = listener;
}

export function getActiveSyncUserId(): string | null {
  return activeSyncUserId;
}

/**
 * Tracks Dexie/IDB transactions originating from remote cloud sync so pulled
 * rows never echo back into `syncOutbox`. Stored in a WeakSet on both the
 * Dexie transaction wrapper and its underlying native IDBTransaction so it is
 * 100% concurrency-safe across overlapping async transactions.
 */
const remoteApplyTransactions = new WeakSet<object>();

function isRemoteApplyTx(reqTrans: unknown): boolean {
  if (reqTrans && typeof reqTrans === 'object' && remoteApplyTransactions.has(reqTrans)) {
    return true;
  }
  const current = Dexie.currentTransaction as unknown as { idbtrans?: object } | undefined;
  if (current) {
    if (remoteApplyTransactions.has(current)) return true;
    if (current.idbtrans && remoteApplyTransactions.has(current.idbtrans)) return true;
  }
  return false;
}

function enqueueRawOutboxEvents(events: RawOutboxEvent[]): void {
  const filtered = events.filter((ev) => shouldSyncRecord(ev.tableName, ev.recordId));
  if (filtered.length === 0) return;

  void (async () => {
    try {
      const stateKeys = filtered.map((ev) => makeSyncCompositeKey(ev.tableName, ev.recordId));
      const existingStates = await db.syncRecordState.bulkGet(stateKeys);

      const records: SyncOutboxRecord[] = filtered.map((ev, idx) => {
        const state = existingStates[idx];
        const outboxKey = stateKeys[idx];
        return {
          outboxKey,
          userId: activeSyncUserId,
          tableName: ev.tableName,
          recordId: ev.recordId,
          operation: ev.operation,
          payload: ev.payload,
          baseVersion: state ? state.version : null,
          clientUpdatedAt: ev.clientUpdatedAt,
          attempts: 0,
          lastError: null,
          updatedAt: new Date().toISOString(),
        };
      });

      await db.syncOutbox.bulkPut(records);
      outboxListener?.();
    } catch {
      // Never crash a local UI mutation if background outbox write fails
    }
  })();
}

/**
 * Central IndexedDB database for LifeOS.
 * With Supabase cloud sync enabled, IndexedDB serves strictly as a fast
 * offline cache, outbox queue, and conflict store while Postgres is the
 * single source of truth across devices.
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
  moodBoards!: EntityTable<MoodBoard, 'id'>;
  moodBoardCategories!: EntityTable<MoodBoardCategory, 'id'>;
  moodBoardItems!: EntityTable<MoodBoardItem, 'id'>;
  moodBoardCollections!: EntityTable<MoodBoardCollection, 'id'>;
  incomeRecords!: EntityTable<IncomeRecord, 'id'>;
  incomeSources!: EntityTable<IncomeSource, 'id'>;
  incomeCategories!: EntityTable<IncomeCategory, 'id'>;
  incomeTargets!: EntityTable<IncomeTarget, 'id'>;
  incomePayments!: EntityTable<IncomePayment, 'id'>;
  habits!: EntityTable<Habit, 'id'>;
  habitCategories!: EntityTable<HabitCategory, 'id'>;
  habitRoutines!: EntityTable<HabitRoutine, 'id'>;
  habitLogs!: EntityTable<HabitLog, 'id'>;
  habitChallenges!: EntityTable<HabitChallenge, 'id'>;
  habitReviews!: EntityTable<HabitReview, 'id'>;
  careerProfile!: EntityTable<CareerProfile, 'id'>;
  careerGoals!: EntityTable<CareerGoal, 'id'>;
  careerSkills!: EntityTable<CareerSkill, 'id'>;
  careerSkillCategories!: EntityTable<CareerTaxonomyItem, 'id'>;
  careerCourses!: EntityTable<CareerCourse, 'id'>;
  careerCertifications!: EntityTable<CareerCertification, 'id'>;
  careerProjects!: EntityTable<CareerProject, 'id'>;
  careerNetworking!: EntityTable<CareerNetworkingActivity, 'id'>;
  careerMilestones!: EntityTable<CareerMilestone, 'id'>;
  jobApplications!: EntityTable<JobApplication, 'id'>;
  careerRecruitmentStages!: EntityTable<CareerTaxonomyItem, 'id'>;
  academicProfiles!: EntityTable<AcademicProfile, 'id'>;
  academicExams!: EntityTable<AcademicExam, 'id'>;
  academicStudySessions!: EntityTable<StudySession, 'id'>;
  academicResources!: EntityTable<AcademicResource, 'id'>;
  careerNotes!: EntityTable<CareerNote, 'id'>;
  careerNoteCategories!: EntityTable<CareerTaxonomyItem, 'id'>;
  journalEntries!: EntityTable<JournalEntry, 'id'>;
  journalCategories!: EntityTable<JournalCategory, 'id'>;
  randomNotes!: EntityTable<RandomNote, 'id'>;
  randomNoteCategories!: EntityTable<RandomNoteCategory, 'id'>;
  books!: EntityTable<BookRecord, 'id'>;

  // Version 9: Cloud sync support tables (local-only metadata, cache & outbox)
  syncOutbox!: EntityTable<SyncOutboxRecord, 'outboxKey'>;
  syncRecordState!: EntityTable<SyncRecordState, 'stateKey'>;
  syncConflicts!: EntityTable<SyncConflictRecord, 'id'>;
  syncMeta!: EntityTable<SyncMetaRecord, 'key'>;
  mediaCache!: EntityTable<MediaCacheRecord, 'storagePath'>;

  constructor() {
    super('lifeos_db');

    this.version(1).stores({
      appSettings: '&key, updatedAt',
    });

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

    this.version(4).stores({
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
      moodBoards: '&id, categoryId, preferredLayout, archivedAt, createdAt, updatedAt',
      moodBoardCategories: '&id, name, sortOrder',
      moodBoardItems:
        '&id, boardId, collectionId, type, sortOrder, createdAt, updatedAt, *tags',
      moodBoardCollections: '&id, boardId, name, sortOrder',
    });

    this.version(5).stores({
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
      moodBoards: '&id, categoryId, preferredLayout, archivedAt, createdAt, updatedAt',
      moodBoardCategories: '&id, name, sortOrder',
      moodBoardItems:
        '&id, boardId, collectionId, type, sortOrder, createdAt, updatedAt, *tags',
      moodBoardCollections: '&id, boardId, name, sortOrder',
      incomeRecords:
        '&id, sourceId, categoryId, currency, dateEarned, expectedPaymentDate, cancelled, archivedAt, linkedContentItemId, linkedGoalId, createdAt, updatedAt',
      incomeSources: '&id, categoryId, incomeType, frequency, status, createdAt, updatedAt',
      incomeCategories: '&id, name, sortOrder',
      incomeTargets: '&id, periodType, year, month, currency, linkedGoalId',
      incomePayments: '&id, incomeRecordId, currency, dateReceived, createdAt',
    });

    this.version(6).stores({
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
      moodBoards: '&id, categoryId, preferredLayout, archivedAt, createdAt, updatedAt',
      moodBoardCategories: '&id, name, sortOrder',
      moodBoardItems:
        '&id, boardId, collectionId, type, sortOrder, createdAt, updatedAt, *tags',
      moodBoardCollections: '&id, boardId, name, sortOrder',
      incomeRecords:
        '&id, sourceId, categoryId, currency, dateEarned, expectedPaymentDate, cancelled, archivedAt, linkedContentItemId, linkedGoalId, createdAt, updatedAt',
      incomeSources: '&id, categoryId, incomeType, frequency, status, createdAt, updatedAt',
      incomeCategories: '&id, name, sortOrder',
      incomeTargets: '&id, periodType, year, month, currency, linkedGoalId',
      incomePayments: '&id, incomeRecordId, currency, dateReceived, createdAt',
      habits:
        '&id, categoryId, routineId, status, startDate, endDate, linkedGoalId, createdAt, updatedAt, archivedAt',
      habitCategories: '&id, name, sortOrder',
      habitRoutines: '&id, name, timeOfDay, sortOrder',
      habitLogs: '&id, habitId, date, status, [habitId+date], updatedAt',
      habitChallenges: '&id, habitId, status, startDate, endDate',
      habitReviews: '&id, periodType, periodKey, updatedAt',
    });

    this.version(7).stores({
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
      moodBoards: '&id, categoryId, preferredLayout, archivedAt, createdAt, updatedAt',
      moodBoardCategories: '&id, name, sortOrder',
      moodBoardItems:
        '&id, boardId, collectionId, type, sortOrder, createdAt, updatedAt, *tags',
      moodBoardCollections: '&id, boardId, name, sortOrder',
      incomeRecords:
        '&id, sourceId, categoryId, currency, dateEarned, expectedPaymentDate, cancelled, archivedAt, linkedContentItemId, linkedGoalId, createdAt, updatedAt',
      incomeSources: '&id, categoryId, incomeType, frequency, status, createdAt, updatedAt',
      incomeCategories: '&id, name, sortOrder',
      incomeTargets: '&id, periodType, year, month, currency, linkedGoalId',
      incomePayments: '&id, incomeRecordId, currency, dateReceived, createdAt',
      habits:
        '&id, categoryId, routineId, status, startDate, endDate, linkedGoalId, createdAt, updatedAt, archivedAt',
      habitCategories: '&id, name, sortOrder',
      habitRoutines: '&id, name, timeOfDay, sortOrder',
      habitLogs: '&id, habitId, date, status, [habitId+date], updatedAt',
      habitChallenges: '&id, habitId, status, startDate, endDate',
      habitReviews: '&id, periodType, periodKey, updatedAt',
      careerProfile: '&id',
      careerGoals: '&id, status, priority, targetDate, linkedAnnualGoalId, archivedAt, updatedAt',
      careerSkills: '&id, categoryId, learningStatus, currentLevel, updatedAt',
      careerSkillCategories: '&id, name, sortOrder',
      careerCourses: '&id, status, expectedCompletionDate, linkedGoalId, updatedAt',
      careerCertifications: '&id, status, examDate, expirationDate, linkedGoalId, updatedAt',
      careerProjects: '&id, status, linkedGoalId, updatedAt',
      careerNetworking: '&id, date, followUpDate, followUpStatus, linkedGoalId, updatedAt',
      careerMilestones: '&id, status, targetDate, linkedGoalId, updatedAt',
      jobApplications:
        '&id, company, status, recruitmentStage, deadline, dateApplied, nextFollowUpDate, updatedAt',
      careerRecruitmentStages: '&id, name, sortOrder',
      academicProfiles: '&id, status, updatedAt',
      academicExams: '&id, status, examDate, registrationDeadline, linkedAnnualGoalId, updatedAt',
      academicStudySessions: '&id, examId, plannedDate, completed, linkedTaskId, updatedAt',
      academicResources: '&id, examId, kind, updatedAt',
      careerNotes: '&id, categoryId, pinned, archivedAt, updatedAt, *tags',
      careerNoteCategories: '&id, name, sortOrder',
    });

    this.version(8).stores({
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
      moodBoards: '&id, categoryId, preferredLayout, archivedAt, createdAt, updatedAt',
      moodBoardCategories: '&id, name, sortOrder',
      moodBoardItems:
        '&id, boardId, collectionId, type, sortOrder, createdAt, updatedAt, *tags',
      moodBoardCollections: '&id, boardId, name, sortOrder',
      incomeRecords:
        '&id, sourceId, categoryId, currency, dateEarned, expectedPaymentDate, cancelled, archivedAt, linkedContentItemId, linkedGoalId, createdAt, updatedAt',
      incomeSources: '&id, categoryId, incomeType, frequency, status, createdAt, updatedAt',
      incomeCategories: '&id, name, sortOrder',
      incomeTargets: '&id, periodType, year, month, currency, linkedGoalId',
      incomePayments: '&id, incomeRecordId, currency, dateReceived, createdAt',
      habits:
        '&id, categoryId, routineId, status, startDate, endDate, linkedGoalId, createdAt, updatedAt, archivedAt',
      habitCategories: '&id, name, sortOrder',
      habitRoutines: '&id, name, timeOfDay, sortOrder',
      habitLogs: '&id, habitId, date, status, [habitId+date], updatedAt',
      habitChallenges: '&id, habitId, status, startDate, endDate',
      habitReviews: '&id, periodType, periodKey, updatedAt',
      careerProfile: '&id',
      careerGoals: '&id, status, priority, targetDate, linkedAnnualGoalId, archivedAt, updatedAt',
      careerSkills: '&id, categoryId, learningStatus, currentLevel, updatedAt',
      careerSkillCategories: '&id, name, sortOrder',
      careerCourses: '&id, status, expectedCompletionDate, linkedGoalId, updatedAt',
      careerCertifications: '&id, status, examDate, expirationDate, linkedGoalId, updatedAt',
      careerProjects: '&id, status, linkedGoalId, updatedAt',
      careerNetworking: '&id, date, followUpDate, followUpStatus, linkedGoalId, updatedAt',
      careerMilestones: '&id, status, targetDate, linkedGoalId, updatedAt',
      jobApplications:
        '&id, company, status, recruitmentStage, deadline, dateApplied, nextFollowUpDate, updatedAt',
      careerRecruitmentStages: '&id, name, sortOrder',
      academicProfiles: '&id, status, updatedAt',
      academicExams: '&id, status, examDate, registrationDeadline, linkedAnnualGoalId, updatedAt',
      academicStudySessions: '&id, examId, plannedDate, completed, linkedTaskId, updatedAt',
      academicResources: '&id, examId, kind, updatedAt',
      careerNotes: '&id, categoryId, pinned, archivedAt, updatedAt, *tags',
      careerNoteCategories: '&id, name, sortOrder',
      journalEntries: '&id, entryDateTime, categoryId, mood, pinned, updatedAt, *tags',
      journalCategories: '&id, name, sortOrder',
      randomNotes: '&id, categoryId, pinned, createdAt, updatedAt, *tags',
      randomNoteCategories: '&id, name, sortOrder',
      books: '&id, title, author, status, genre, rating, dateCompleted, updatedAt, *tags',
    });

    // Version 9: Add cloud sync metadata, outbox queue, conflict log & media URL cache
    this.version(9).stores({
      syncOutbox: '&outboxKey, userId, tableName, recordId, updatedAt',
      syncRecordState: '&stateKey, userId, tableName, recordId',
      syncConflicts: '&id, userId, tableName, recordId, detectedAt, resolvedAt',
      syncMeta: '&key',
      mediaCache: '&storagePath, expiresAt',
    });

    // Transparently capture every local mutation on the 52 synced tables into syncOutbox.
    // Remote cloud sync pulls tag their transaction with `__lifeosRemoteApply = true`
    // so pulled records never echo back to the cloud.
    this.use({
      stack: 'dbcore',
      name: 'LifeOSCloudSyncOutbox',
      create(downlevelDatabase: DBCore): DBCore {
        return {
          ...downlevelDatabase,
          table(tableName: string): DBCoreTable {
            const downlevelTable = downlevelDatabase.table(tableName);
            if (!SYNCED_TABLE_SET.has(tableName)) {
              return downlevelTable;
            }

            return {
              ...downlevelTable,
              async mutate(req: DBCoreMutateRequest) {
                const isRemoteApply = isRemoteApplyTx(req.trans);

                // Only queue local user mutations while a user is signed in.
                // Local records created prior to sign-in are handled explicitly by
                // the safe one-time migration wizard rather than an unowned outbox.
                const shouldTrack = !isRemoteApply && Boolean(activeSyncUserId);
                const nowIso = new Date().toISOString();

                // Capture keys for deleteRange before mutating if tracking.
                let rangeKeys: string[] = [];
                if (shouldTrack && req.type === 'deleteRange' && req.range) {
                  try {
                    const found = await downlevelTable.query({
                      query: { index: downlevelTable.schema.primaryKey, range: req.range },
                      values: false,
                      trans: req.trans,
                    });
                    rangeKeys = found.result
                      .map((k) => (typeof k === 'string' ? k : k != null ? String(k) : ''))
                      .filter(Boolean);
                  } catch {
                    rangeKeys = [];
                  }
                }

                const res = await downlevelTable.mutate(req);

                if (shouldTrack && res.numFailures === 0) {
                  const events: RawOutboxEvent[] = [];

                  if (req.type === 'add' || req.type === 'put') {
                    for (const rawVal of req.values) {
                      if (!rawVal || typeof rawVal !== 'object') continue;
                      const rec = rawVal as Record<string, unknown>;
                      const recordId = extractRecordId(tableName, rec);
                      if (!recordId) continue;
                      events.push({
                        tableName,
                        recordId,
                        operation: 'upsert',
                        payload: JSON.parse(JSON.stringify(rec)) as Record<string, unknown>,
                        clientUpdatedAt:
                          typeof rec.updatedAt === 'string' ? rec.updatedAt : nowIso,
                      });
                    }
                  } else if (req.type === 'delete') {
                    for (const rawKey of req.keys) {
                      const recordId =
                        typeof rawKey === 'string' ? rawKey : rawKey != null ? String(rawKey) : '';
                      if (!recordId) continue;
                      events.push({
                        tableName,
                        recordId,
                        operation: 'delete',
                        payload: null,
                        clientUpdatedAt: nowIso,
                      });
                    }
                  } else if (req.type === 'deleteRange') {
                    for (const recordId of rangeKeys) {
                      events.push({
                        tableName,
                        recordId,
                        operation: 'delete',
                        payload: null,
                        clientUpdatedAt: nowIso,
                      });
                    }
                  }

                  if (events.length > 0) {
                    enqueueRawOutboxEvents(events);
                  }
                }

                return res;
              },
            };
          },
        };
      },
    });
  }
}

export const db = new LifeOSDatabase();

/**
 * Runs a callback inside a Dexie transaction tagged as originating from remote
 * cloud sync, so writes applied from Supabase never re-trigger the outbox.
 */
export async function applyRemoteBatch(
  tableNames: readonly string[],
  fn: () => Promise<void>,
): Promise<void> {
  const uniqueNames = Array.from(new Set(tableNames));
  if (uniqueNames.length === 0) return;

  const tables = uniqueNames.map((name) => db.table(name));
  await db.transaction('rw', tables, async (tx) => {
    remoteApplyTransactions.add(tx as unknown as object);
    const idbTx = (tx as unknown as { idbtrans?: object }).idbtrans;
    if (idbTx) {
      remoteApplyTransactions.add(idbTx);
    }
    await fn();
  });
}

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
