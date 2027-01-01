import {
  db,
  extractRecordId,
  makeSyncCompositeKey,
  shouldSyncRecord,
  SYNCED_TABLE_NAMES,
} from '@/db/database';
import { preparePayloadForCloud } from './mediaSync';
import { supabase } from './supabaseClient';
import type { MigrationModuleSummary, MigrationReport } from './types';

const MODULE_GROUPS: Array<{ module: string; tables: string[] }> = [
  { module: 'Home & Settings', tables: ['appSettings'] },
  {
    module: '2027 Annual Goals',
    tables: [
      'goals',
      'goalCategories',
      'goalObjectives',
      'goalMilestones',
      'tasks',
      'goalReviews',
      'goalProgressHistory',
    ],
  },
  {
    module: 'Content Creation Workspace',
    tables: [
      'contentItems',
      'contentCategories',
      'contentCustomOptions',
      'weeklyPlans',
      'performanceRecords',
      'contentReferences',
      'referenceCollections',
    ],
  },
  {
    module: 'Mood Board',
    tables: ['moodBoards', 'moodBoardCategories', 'moodBoardItems', 'moodBoardCollections'],
  },
  {
    module: 'Income & Financial Tracking',
    tables: [
      'incomeRecords',
      'incomeSources',
      'incomeCategories',
      'incomeTargets',
      'incomePayments',
    ],
  },
  {
    module: 'Habits Tracker',
    tables: [
      'habits',
      'habitCategories',
      'habitRoutines',
      'habitLogs',
      'habitChallenges',
      'habitReviews',
    ],
  },
  {
    module: 'Career & Academics',
    tables: [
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
    ],
  },
  {
    module: 'Personal Knowledge',
    tables: [
      'journalEntries',
      'journalCategories',
      'randomNotes',
      'randomNoteCategories',
      'books',
    ],
  },
];

export function getMigrationMetaKey(userId: string): string {
  return `migration-completed:${userId}`;
}

/**
 * Counts local records across all 52 tables that do not yet have a confirmed
 * cloud sync state for the signed-in user.
 */
export async function inspectLocalMigrationCandidates(userId: string): Promise<{
  totalCount: number;
  byModule: MigrationModuleSummary[];
}> {
  const states = await db.syncRecordState.where('userId').equals(userId).toArray();
  const syncedKeys = new Set(states.map((s) => s.stateKey));

  const byModule: MigrationModuleSummary[] = [];
  let totalCount = 0;

  for (const group of MODULE_GROUPS) {
    let localCount = 0;
    for (const tableName of group.tables) {
      const rows = await db.table(tableName).toArray();
      for (const raw of rows) {
        if (!raw || typeof raw !== 'object') continue;
        const recordId = extractRecordId(tableName, raw as Record<string, unknown>);
        if (!recordId || !shouldSyncRecord(tableName, recordId)) continue;
        if (!syncedKeys.has(makeSyncCompositeKey(tableName, recordId))) {
          localCount += 1;
        }
      }
    }
    if (localCount > 0) {
      byModule.push({ module: group.module, tables: group.tables, localCount });
      totalCount += localCount;
    }
  }

  return { totalCount, byModule };
}

/**
 * Safely migrates existing local IndexedDB records to Supabase for `userId`.
 * - Never overwrites newer cloud records with stale local data.
 * - Never deletes local records.
 * - Deduplicates by (table_name, record_id).
 * - Uploads base64 images/covers to private `lifeos-media` Storage.
 * - Reports every failed record instead of silently discarding it.
 */
export async function runLocalToCloudMigration(
  userId: string,
  deviceId: string,
  onProgress?: (done: number, total: number, currentModule: string) => void,
): Promise<MigrationReport> {
  if (!supabase) {
    throw new Error('Cloud backend is not configured.');
  }

  // First load existing cloud record metadata so we never overwrite newer cloud items.
  const cloudMeta = new Map<string, { version: number; updatedAt: string; deleted: boolean; payload: Record<string, unknown> }>();
  const { data: existingCloud, error: fetchErr } = await supabase
    .from('lifeos_records')
    .select('table_name, record_id, version, updated_at, deleted_at, payload')
    .eq('user_id', userId);

  if (fetchErr) {
    throw new Error(`Unable to inspect existing cloud records: ${fetchErr.message}`);
  }

  for (const row of existingCloud ?? []) {
    cloudMeta.set(makeSyncCompositeKey(row.table_name, row.record_id), {
      version: Number(row.version),
      updatedAt: String(row.updated_at),
      deleted: row.deleted_at !== null,
      payload: (row.payload ?? {}) as Record<string, unknown>,
    });
  }

  const queue: Array<{
    moduleLabel: string;
    tableName: string;
    recordId: string;
    record: Record<string, unknown>;
  }> = [];

  const moduleByTable = new Map<string, string>();
  for (const group of MODULE_GROUPS) {
    for (const t of group.tables) moduleByTable.set(t, group.module);
  }

  for (const tableName of SYNCED_TABLE_NAMES) {
    const rows = await db.table(tableName).toArray();
    for (const raw of rows) {
      if (!raw || typeof raw !== 'object') continue;
      const rec = raw as Record<string, unknown>;
      const recordId = extractRecordId(tableName, rec);
      if (!recordId || !shouldSyncRecord(tableName, recordId)) continue;
      queue.push({
        moduleLabel: moduleByTable.get(tableName) ?? tableName,
        tableName,
        recordId,
        record: rec,
      });
    }
  }

  const report: MigrationReport = {
    totalLocal: queue.length,
    uploaded: 0,
    skippedIdentical: 0,
    skippedOlderThanCloud: 0,
    mediaUploaded: 0,
    failed: [],
    completedAt: '',
  };

  for (let i = 0; i < queue.length; i += 1) {
    const item = queue[i];
    onProgress?.(i, queue.length, item.moduleLabel);
    const key = makeSyncCompositeKey(item.tableName, item.recordId);

    try {
      const { cloudPayload, mediaUploaded } = await preparePayloadForCloud(
        userId,
        item.tableName,
        item.recordId,
        item.record,
      );
      report.mediaUploaded += mediaUploaded;

      const existing = cloudMeta.get(key);
      if (existing) {
        const localStr = JSON.stringify(cloudPayload);
        const cloudStr = JSON.stringify(existing.payload);
        if (!existing.deleted && localStr === cloudStr) {
          await db.syncRecordState.put({
            stateKey: key,
            userId,
            tableName: item.tableName,
            recordId: item.recordId,
            version: existing.version,
            updatedAt: existing.updatedAt,
            deletedAt: null,
          });
          report.skippedIdentical += 1;
          continue;
        }

        const localUpdatedRaw =
          typeof item.record.updatedAt === 'string'
            ? Date.parse(item.record.updatedAt)
            : typeof item.record.createdAt === 'string'
              ? Date.parse(item.record.createdAt)
              : 0;
        const cloudUpdatedMs = Date.parse(existing.updatedAt);
        if (Number.isFinite(cloudUpdatedMs) && cloudUpdatedMs > localUpdatedRaw) {
          report.skippedOlderThanCloud += 1;
          continue;
        }
      }

      const clientUpdatedAt =
        typeof item.record.updatedAt === 'string'
          ? item.record.updatedAt
          : new Date().toISOString();

      const { data, error } = await supabase.rpc('lifeos_upsert_record', {
        p_table_name: item.tableName,
        p_record_id: item.recordId,
        p_payload: cloudPayload,
        p_base_version: existing ? existing.version : null,
        p_client_updated_at: clientUpdatedAt,
        p_device_id: deviceId,
        p_force: false,
      });

      if (error) {
        report.failed.push({
          tableName: item.tableName,
          recordId: item.recordId,
          reason: error.message,
        });
        continue;
      }

      const result = data as {
        status: string;
        version?: number;
        updated_at?: string;
        conflict_id?: string;
        cloud_version?: number;
        cloud_updated_at?: string;
        cloud_payload?: Record<string, unknown>;
        cloud_deleted?: boolean;
      };

      if (result.status === 'ok') {
        await db.syncRecordState.put({
          stateKey: key,
          userId,
          tableName: item.tableName,
          recordId: item.recordId,
          version: Number(result.version ?? 1),
          updatedAt: String(result.updated_at ?? new Date().toISOString()),
          deletedAt: null,
        });
        report.uploaded += 1;
      } else if (result.status === 'conflict') {
        await db.syncConflicts.put({
          id: result.conflict_id ?? `conf-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          userId,
          tableName: item.tableName,
          recordId: item.recordId,
          localPayload: cloudPayload,
          localDeleted: false,
          cloudPayload: result.cloud_payload ?? null,
          cloudDeleted: Boolean(result.cloud_deleted),
          baseVersion: existing?.version ?? null,
          cloudVersion: Number(result.cloud_version ?? 1),
          detectedAt: new Date().toISOString(),
          resolvedAt: null,
          resolution: null,
        });
        report.failed.push({
          tableName: item.tableName,
          recordId: item.recordId,
          reason: 'Conflict detected with a newer cloud version (saved to Conflicts for review).',
        });
      }
    } catch (err) {
      report.failed.push({
        tableName: item.tableName,
        recordId: item.recordId,
        reason: err instanceof Error ? err.message : 'Unexpected migration error',
      });
    }
  }

  report.completedAt = new Date().toISOString();
  onProgress?.(queue.length, queue.length, 'Complete');

  await db.syncMeta.put({
    key: getMigrationMetaKey(userId),
    value: JSON.stringify(report),
    updatedAt: report.completedAt,
  });

  return report;
}
