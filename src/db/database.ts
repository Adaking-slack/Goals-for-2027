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

    // Version 4: Mood Board workspace (boards, categories, collections, canvas/grid items)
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

    // Version 5: Income & Financial Tracking module (records, sources, categories, targets, partial payments)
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

    // Version 6: Habits Tracker module (habits, categories, routines, logs, challenges, reviews)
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

    // Version 7: Career & Academics module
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

    // Version 8: Personal Knowledge module (journal, random notes, books read)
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
