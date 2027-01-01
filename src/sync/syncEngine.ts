import type { RealtimeChannel } from '@supabase/supabase-js';
import {
  applyRemoteBatch,
  db,
  getPrimaryKeyField,
  makeSyncCompositeKey,
  setSyncRuntimeContext,
  shouldSyncRecord,
  SYNCED_TABLE_SET,
} from '@/db/database';
import { emitDataChanged, emitSyncState } from './events';
import { hydratePayloadFromCloud, preparePayloadForCloud } from './mediaSync';
import { inspectLocalMigrationCandidates, runLocalToCloudMigration } from './migration';
import { isSupabaseConfigured, supabase } from './supabaseClient';
import type {
  CloudRecordRow,
  MigrationReport,
  SyncConflictRecord,
  SyncOutboxRecord,
  SyncSnapshot,
  SyncStatusKind,
} from './types';

const DEVICE_ID_KEY = 'device-id';
const POLL_INTERVAL_MS = 45_000;
const PUSH_DEBOUNCE_MS = 180;
const PULL_PAGE_SIZE = 500;

function makeCursorKey(userId: string): string {
  return `last-pulled-at:${userId}`;
}

function makeLastSyncedKey(userId: string): string {
  return `last-synced-at:${userId}`;
}

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function isNetworkFailure(err: unknown): boolean {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true;
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /failed to fetch|networkerror|network request failed|load failed|timeout/i.test(msg);
}

class LifeOSSyncEngine {
  private userId: string | null = null;
  private deviceId: string | null = null;
  private channel: RealtimeChannel | null = null;
  private pollTimer: number | null = null;
  private pushTimer: number | null = null;
  private syncing = false;
  private migrating = false;
  private pullQueued = false;
  private pushQueued = false;
  private lastError: string | null = null;
  private lastSyncedAt: string | null = null;
  private migrationNeededCount = 0;
  private lastMigrationReport: MigrationReport | null = null;
  private initializedListeners = false;

  private boundOnline = () => {
    void this.syncNow();
  };
  private boundOffline = () => {
    void this.publishState();
  };
  private boundVisibility = () => {
    if (document.visibilityState === 'visible') {
      void this.syncNow();
    }
  };
  private boundFocus = () => {
    void this.syncNow();
  };

  async getDeviceId(): Promise<string> {
    if (this.deviceId) return this.deviceId;
    const existing = await db.syncMeta.get(DEVICE_ID_KEY);
    if (existing?.value) {
      this.deviceId = existing.value;
      return existing.value;
    }
    const next = createId('dev');
    await db.syncMeta.put({
      key: DEVICE_ID_KEY,
      value: next,
      updatedAt: new Date().toISOString(),
    });
    this.deviceId = next;
    return next;
  }

  async start(userId: string): Promise<void> {
    if (!isSupabaseConfigured || !supabase) return;
    if (this.userId === userId && this.channel) return;

    await this.stop();
    this.userId = userId;
    this.lastError = null;
    await this.getDeviceId();

    const savedLastSynced = await db.syncMeta.get(makeLastSyncedKey(userId));
    this.lastSyncedAt = savedLastSynced?.value ?? null;

    // Tell the Dexie middleware who owns local mutations and wake push on write.
    setSyncRuntimeContext(userId, () => {
      this.schedulePush();
    });

    if (!this.initializedListeners && typeof window !== 'undefined') {
      window.addEventListener('online', this.boundOnline);
      window.addEventListener('offline', this.boundOffline);
      window.addEventListener('focus', this.boundFocus);
      document.addEventListener('visibilitychange', this.boundVisibility);
      this.initializedListeners = true;
    }

    // Pull latest cloud state first so we detect existing cloud records before checking migration.
    await this.pullUpdates();
    await this.refreshMigrationNeeded();

    // Flush any pending outbox items that already belong to this user.
    await this.flushOutbox();

    // Load any unresolved conflicts from cloud into local store.
    await this.pullOpenConflicts();

    this.subscribeRealtime(userId);
    this.pollTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void this.syncNow();
      }
    }, POLL_INTERVAL_MS);

    await this.publishState();
  }

  async stop(): Promise<void> {
    setSyncRuntimeContext(null, null);

    if (this.pushTimer !== null) {
      window.clearTimeout(this.pushTimer);
      this.pushTimer = null;
    }
    if (this.pollTimer !== null) {
      window.clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    if (this.channel && supabase) {
      await supabase.removeChannel(this.channel);
      this.channel = null;
    }
    if (this.initializedListeners && typeof window !== 'undefined') {
      window.removeEventListener('online', this.boundOnline);
      window.removeEventListener('offline', this.boundOffline);
      window.removeEventListener('focus', this.boundFocus);
      document.removeEventListener('visibilitychange', this.boundVisibility);
      this.initializedListeners = false;
    }

    this.userId = null;
    this.syncing = false;
    this.migrating = false;
    this.pullQueued = false;
    this.pushQueued = false;
    this.lastError = null;
    this.migrationNeededCount = 0;

    emitSyncState(await this.getSnapshot());
  }

  private schedulePush(): void {
    void this.publishState();
    if (!this.userId || !navigator.onLine) return;
    if (this.pushTimer !== null) {
      window.clearTimeout(this.pushTimer);
    }
    this.pushTimer = window.setTimeout(() => {
      this.pushTimer = null;
      void this.flushOutbox();
    }, PUSH_DEBOUNCE_MS);
  }

  async syncNow(): Promise<void> {
    if (!this.userId || !isSupabaseConfigured || !supabase) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      await this.publishState();
      return;
    }
    if (this.syncing) {
      this.pushQueued = true;
      this.pullQueued = true;
      return;
    }
    this.lastError = null;
    await this.flushOutbox();
    await this.pullUpdates();
    await this.pullOpenConflicts();
    await this.refreshMigrationNeeded();
    await this.publishState();
  }

  async refreshMigrationNeeded(): Promise<number> {
    if (!this.userId) {
      this.migrationNeededCount = 0;
      return 0;
    }
    const check = await inspectLocalMigrationCandidates(this.userId);
    this.migrationNeededCount = check.totalCount;
    await this.publishState();
    return check.totalCount;
  }

  async runMigration(
    onProgress?: (done: number, total: number, currentModule: string) => void,
  ): Promise<MigrationReport> {
    if (!this.userId) {
      throw new Error('Sign in before migrating local records.');
    }
    this.migrating = true;
    await this.publishState();
    try {
      const deviceId = await this.getDeviceId();
      const report = await runLocalToCloudMigration(this.userId, deviceId, onProgress);
      this.lastMigrationReport = report;
      await this.pullUpdates();
      await this.pullOpenConflicts();
      await this.refreshMigrationNeeded();
      return report;
    } finally {
      this.migrating = false;
      await this.publishState();
    }
  }

  private subscribeRealtime(userId: string): void {
    if (!supabase) return;
    this.channel = supabase
      .channel(`lifeos-sync-${userId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'lifeos_records',
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const row = payload.new as Partial<CloudRecordRow> | undefined;
          if (!row || !row.table_name || !row.record_id) return;
          // Ignore echoes emitted by this exact device right after our own push.
          if (row.device_id && row.device_id === this.deviceId) return;
          void this.applyIncomingRows([row as CloudRecordRow]);
        },
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          void this.publishState();
        }
      });
  }

  async pullUpdates(): Promise<void> {
    if (!this.userId || !supabase || !navigator.onLine) return;
    if (this.syncing) {
      this.pullQueued = true;
      return;
    }

    this.syncing = true;
    await this.publishState();
    const userId = this.userId;

    try {
      const cursorKey = makeCursorKey(userId);
      const cursorMeta = await db.syncMeta.get(cursorKey);
      let cursor = cursorMeta?.value ?? '1970-01-01T00:00:00.000Z';

      let keepPaging = true;
      while (keepPaging) {
        const { data, error } = await supabase
          .from('lifeos_records')
          .select(
            'user_id, table_name, record_id, payload, version, client_updated_at, updated_at, deleted_at, device_id',
          )
          .eq('user_id', userId)
          .gt('updated_at', cursor)
          .order('updated_at', { ascending: true })
          .limit(PULL_PAGE_SIZE);

        if (error) {
          throw new Error(error.message);
        }

        const rows = (data ?? []) as CloudRecordRow[];
        if (rows.length === 0) break;

        await this.applyIncomingRows(rows);
        cursor = rows[rows.length - 1].updated_at;
        await db.syncMeta.put({
          key: cursorKey,
          value: cursor,
          updatedAt: new Date().toISOString(),
        });

        keepPaging = rows.length === PULL_PAGE_SIZE;
      }

      const nowIso = new Date().toISOString();
      this.lastSyncedAt = nowIso;
      this.lastError = null;
      await db.syncMeta.put({
        key: makeLastSyncedKey(userId),
        value: nowIso,
        updatedAt: nowIso,
      });
    } catch (err) {
      if (!isNetworkFailure(err)) {
        this.lastError = err instanceof Error ? err.message : 'Unable to pull cloud updates.';
      }
    } finally {
      this.syncing = false;
      if (this.pullQueued) {
        this.pullQueued = false;
        void this.pullUpdates();
      } else if (this.pushQueued) {
        this.pushQueued = false;
        void this.flushOutbox();
      } else {
        await this.publishState();
      }
    }
  }

  private async applyIncomingRows(rows: CloudRecordRow[]): Promise<void> {
    if (!this.userId || rows.length === 0) return;
    const userId = this.userId;

    const validRows = rows.filter(
      (r) => SYNCED_TABLE_SET.has(r.table_name) && shouldSyncRecord(r.table_name, r.record_id),
    );
    if (validRows.length === 0) return;

    // Never overwrite a record that currently has an un-synced local edit in the outbox.
    const outboxKeys = validRows.map((r) => makeSyncCompositeKey(r.table_name, r.record_id));
    const pendingOutbox = await db.syncOutbox.bulkGet(outboxKeys);
    const affectedTables = new Set<string>();

    // Hydrate signed URLs for media before entering the IndexedDB transaction.
    const prepared: Array<{
      row: CloudRecordRow;
      hydrated: Record<string, unknown> | null;
      stateKey: string;
    }> = [];

    for (let i = 0; i < validRows.length; i += 1) {
      const row = validRows[i];
      if (pendingOutbox[i]) {
        // Keep pending local edit safe; push/conflict logic handles convergence.
        continue;
      }
      const hydrated = row.deleted_at ? null : await hydratePayloadFromCloud(row.payload ?? {});
      prepared.push({
        row,
        hydrated,
        stateKey: outboxKeys[i],
      });
    }

    if (prepared.length === 0) return;

    const tableNamesToLock = [
      ...new Set(prepared.map((p) => p.row.table_name)),
      'syncRecordState',
    ];

    await applyRemoteBatch(tableNamesToLock, async () => {
      for (const item of prepared) {
        const { row, hydrated, stateKey } = item;
        const table = db.table(row.table_name);
        affectedTables.add(row.table_name);

        if (row.deleted_at) {
          await table.delete(row.record_id);
        } else if (hydrated) {
          const pkField = getPrimaryKeyField(row.table_name);
          const recordToWrite = {
            ...hydrated,
            [pkField]: hydrated[pkField] ?? row.record_id,
          };
          await table.put(recordToWrite);
        }

        await db.syncRecordState.put({
          stateKey,
          userId,
          tableName: row.table_name,
          recordId: row.record_id,
          version: Number(row.version),
          updatedAt: row.updated_at,
          deletedAt: row.deleted_at,
        });
      }
    });

    if (affectedTables.size > 0) {
      emitDataChanged(affectedTables);
    }
  }

  async flushOutbox(): Promise<void> {
    if (!this.userId || !supabase || !navigator.onLine) return;
    if (this.syncing) {
      this.pushQueued = true;
      return;
    }

    const userId = this.userId;
    const allPending = await db.syncOutbox.orderBy('updatedAt').toArray();
    const myPending = allPending.filter((item) => !item.userId || item.userId === userId);
    if (myPending.length === 0) return;

    this.syncing = true;
    await this.publishState();
    const deviceId = await this.getDeviceId();
    const affectedTables = new Set<string>();

    try {
      for (const entry of myPending) {
        try {
          if (entry.operation === 'upsert' && entry.payload) {
            const { cloudPayload } = await preparePayloadForCloud(
              userId,
              entry.tableName,
              entry.recordId,
              entry.payload,
            );

            const { data, error } = await supabase.rpc('lifeos_upsert_record', {
              p_table_name: entry.tableName,
              p_record_id: entry.recordId,
              p_payload: cloudPayload,
              p_base_version: entry.baseVersion,
              p_client_updated_at: entry.clientUpdatedAt,
              p_device_id: deviceId,
              p_force: false,
            });

            if (error) throw new Error(error.message);

            await this.handleMutationRpcResult(entry, cloudPayload, data, userId, affectedTables);
          } else if (entry.operation === 'delete') {
            const { data, error } = await supabase.rpc('lifeos_delete_record', {
              p_table_name: entry.tableName,
              p_record_id: entry.recordId,
              p_base_version: entry.baseVersion,
              p_client_updated_at: entry.clientUpdatedAt,
              p_device_id: deviceId,
              p_force: false,
            });

            if (error) throw new Error(error.message);

            await this.handleMutationRpcResult(entry, null, data, userId, affectedTables);
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Unable to sync record';
          await db.syncOutbox.update(entry.outboxKey, {
            attempts: entry.attempts + 1,
            lastError: msg,
          });
          if (isNetworkFailure(err)) {
            break;
          }
          this.lastError = msg;
        }
      }

      const nowIso = new Date().toISOString();
      this.lastSyncedAt = nowIso;
      await db.syncMeta.put({
        key: makeLastSyncedKey(userId),
        value: nowIso,
        updatedAt: nowIso,
      });
    } finally {
      this.syncing = false;
      if (affectedTables.size > 0) emitDataChanged(affectedTables);
      if (this.pushQueued) {
        this.pushQueued = false;
        void this.flushOutbox();
      } else if (this.pullQueued) {
        this.pullQueued = false;
        void this.pullUpdates();
      } else {
        await this.publishState();
      }
    }
  }

  private async handleMutationRpcResult(
    entry: SyncOutboxRecord,
    cloudPayload: Record<string, unknown> | null,
    rawResult: unknown,
    userId: string,
    affectedTables: Set<string>,
  ): Promise<void> {
    const result = (rawResult ?? {}) as {
      status?: string;
      version?: number;
      updated_at?: string;
      deleted_at?: string | null;
      conflict_id?: string;
      cloud_version?: number;
      cloud_payload?: Record<string, unknown>;
      cloud_deleted?: boolean;
    };

    if (result.status === 'ok') {
      await db.syncRecordState.put({
        stateKey: entry.outboxKey,
        userId,
        tableName: entry.tableName,
        recordId: entry.recordId,
        version: Number(result.version ?? 1),
        updatedAt: String(result.updated_at ?? new Date().toISOString()),
        deletedAt: result.deleted_at ?? null,
      });
      await db.syncOutbox.delete(entry.outboxKey);
      return;
    }

    if (result.status === 'conflict') {
      const conflictId = result.conflict_id ?? createId('conf');
      await db.syncConflicts.put({
        id: conflictId,
        userId,
        tableName: entry.tableName,
        recordId: entry.recordId,
        localPayload: cloudPayload,
        localDeleted: entry.operation === 'delete',
        cloudPayload: result.cloud_payload ?? null,
        cloudDeleted: Boolean(result.cloud_deleted),
        baseVersion: entry.baseVersion,
        cloudVersion: Number(result.cloud_version ?? 1),
        detectedAt: new Date().toISOString(),
        resolvedAt: null,
        resolution: null,
      });
      // Remove from outbox so it stops retrying and waits for explicit user choice.
      await db.syncOutbox.delete(entry.outboxKey);
      affectedTables.add(entry.tableName);
    }
  }

  private async pullOpenConflicts(): Promise<void> {
    if (!this.userId || !supabase || !navigator.onLine) return;
    const { data, error } = await supabase
      .from('lifeos_conflicts')
      .select('*')
      .eq('user_id', this.userId)
      .is('resolved_at', null)
      .order('detected_at', { ascending: false });

    if (error || !data) return;

    for (const row of data) {
      await db.syncConflicts.put({
        id: String(row.id),
        userId: String(row.user_id),
        tableName: String(row.table_name),
        recordId: String(row.record_id),
        localPayload: (row.local_payload as Record<string, unknown> | null) ?? null,
        localDeleted: Boolean(row.local_deleted),
        cloudPayload: (row.cloud_payload as Record<string, unknown> | null) ?? null,
        cloudDeleted: Boolean(row.cloud_deleted),
        baseVersion: row.base_version != null ? Number(row.base_version) : null,
        cloudVersion: Number(row.cloud_version ?? 1),
        detectedAt: String(row.detected_at),
        resolvedAt: null,
        resolution: null,
      });
    }
  }

  async getOpenConflicts(): Promise<SyncConflictRecord[]> {
    if (!this.userId) return [];
    const all = await db.syncConflicts.where('userId').equals(this.userId).toArray();
    return all
      .filter((c) => !c.resolvedAt)
      .sort((a, b) => b.detectedAt.localeCompare(a.detectedAt));
  }

  async resolveConflict(
    conflictId: string,
    resolution: 'local' | 'cloud' | 'duplicate',
  ): Promise<void> {
    if (!this.userId || !supabase) throw new Error('Not signed in.');
    const conflict = await db.syncConflicts.get(conflictId);
    if (!conflict) return;

    const deviceId = await this.getDeviceId();
    const userId = this.userId;
    const stateKey = makeSyncCompositeKey(conflict.tableName, conflict.recordId);
    const nowIso = new Date().toISOString();

    if (resolution === 'cloud') {
      await applyRemoteBatch([conflict.tableName, 'syncRecordState'], async () => {
        const table = db.table(conflict.tableName);
        if (conflict.cloudDeleted || !conflict.cloudPayload) {
          await table.delete(conflict.recordId);
        } else {
          const hydrated = await hydratePayloadFromCloud(conflict.cloudPayload);
          const pkField = getPrimaryKeyField(conflict.tableName);
          await table.put({ ...hydrated, [pkField]: hydrated[pkField] ?? conflict.recordId });
        }
        await db.syncRecordState.put({
          stateKey,
          userId,
          tableName: conflict.tableName,
          recordId: conflict.recordId,
          version: conflict.cloudVersion,
          updatedAt: nowIso,
          deletedAt: conflict.cloudDeleted ? nowIso : null,
        });
      });
    } else if (resolution === 'local') {
      if (conflict.localDeleted) {
        const { data, error } = await supabase.rpc('lifeos_delete_record', {
          p_table_name: conflict.tableName,
          p_record_id: conflict.recordId,
          p_base_version: conflict.cloudVersion,
          p_client_updated_at: nowIso,
          p_device_id: deviceId,
          p_force: true,
        });
        if (error) throw new Error(error.message);
        const res = data as { version?: number; updated_at?: string; deleted_at?: string };
        await applyRemoteBatch([conflict.tableName, 'syncRecordState'], async () => {
          await db.table(conflict.tableName).delete(conflict.recordId);
          await db.syncRecordState.put({
            stateKey,
            userId,
            tableName: conflict.tableName,
            recordId: conflict.recordId,
            version: Number(res.version ?? conflict.cloudVersion + 1),
            updatedAt: String(res.updated_at ?? nowIso),
            deletedAt: String(res.deleted_at ?? nowIso),
          });
        });
      } else if (conflict.localPayload) {
        const { data, error } = await supabase.rpc('lifeos_upsert_record', {
          p_table_name: conflict.tableName,
          p_record_id: conflict.recordId,
          p_payload: conflict.localPayload,
          p_base_version: conflict.cloudVersion,
          p_client_updated_at: nowIso,
          p_device_id: deviceId,
          p_force: true,
        });
        if (error) throw new Error(error.message);
        const res = data as { version?: number; updated_at?: string };
        const hydrated = await hydratePayloadFromCloud(conflict.localPayload);
        await applyRemoteBatch([conflict.tableName, 'syncRecordState'], async () => {
          const pkField = getPrimaryKeyField(conflict.tableName);
          await db
            .table(conflict.tableName)
            .put({ ...hydrated, [pkField]: hydrated[pkField] ?? conflict.recordId });
          await db.syncRecordState.put({
            stateKey,
            userId,
            tableName: conflict.tableName,
            recordId: conflict.recordId,
            version: Number(res.version ?? conflict.cloudVersion + 1),
            updatedAt: String(res.updated_at ?? nowIso),
            deletedAt: null,
          });
        });
      }
    } else if (resolution === 'duplicate') {
      // Keep the cloud version at the original ID, and save this device's copy as a new record.
      await applyRemoteBatch([conflict.tableName, 'syncRecordState'], async () => {
        const table = db.table(conflict.tableName);
        if (conflict.cloudDeleted || !conflict.cloudPayload) {
          await table.delete(conflict.recordId);
        } else {
          const hydrated = await hydratePayloadFromCloud(conflict.cloudPayload);
          const pkField = getPrimaryKeyField(conflict.tableName);
          await table.put({ ...hydrated, [pkField]: hydrated[pkField] ?? conflict.recordId });
        }
        await db.syncRecordState.put({
          stateKey,
          userId,
          tableName: conflict.tableName,
          recordId: conflict.recordId,
          version: conflict.cloudVersion,
          updatedAt: nowIso,
          deletedAt: conflict.cloudDeleted ? nowIso : null,
        });
      });

      const pkField = getPrimaryKeyField(conflict.tableName);
      if (conflict.localPayload && pkField === 'id') {
        const copyId = `${conflict.recordId}-copy-${Date.now().toString(36)}`;
        const copyRecord: Record<string, unknown> = {
          ...conflict.localPayload,
          id: copyId,
          updatedAt: nowIso,
        };
        if (typeof copyRecord.title === 'string') {
          copyRecord.title = `${copyRecord.title} (Local copy)`;
        } else if (typeof copyRecord.name === 'string') {
          copyRecord.name = `${copyRecord.name} (Local copy)`;
        }
        await db.table(conflict.tableName).put(copyRecord);
      }
    }

    await supabase
      .from('lifeos_conflicts')
      .update({ resolved_at: nowIso, resolution })
      .eq('id', conflictId)
      .eq('user_id', userId);

    await db.syncConflicts.update(conflictId, {
      resolvedAt: nowIso,
      resolution,
    });

    emitDataChanged([conflict.tableName]);
    await this.publishState();
  }

  async getSnapshot(): Promise<SyncSnapshot> {
    const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
    const pendingCount = this.userId
      ? (await db.syncOutbox.toArray()).filter((i) => !i.userId || i.userId === this.userId).length
      : 0;
    const conflictCount = this.userId ? (await this.getOpenConflicts()).length : 0;

    let status: SyncStatusKind = 'idle';
    if (this.migrating) status = 'migrating';
    else if (!isOnline) status = 'offline';
    else if (this.syncing) status = 'syncing';
    else if (conflictCount > 0) status = 'conflict';
    else if (this.lastError) status = 'error';
    else if (pendingCount > 0) status = 'pending';
    else if (this.lastSyncedAt) status = 'saved';

    return {
      status,
      isOnline,
      pendingCount,
      conflictCount,
      lastSyncedAt: this.lastSyncedAt,
      error: this.lastError,
      userId: this.userId,
      migrationNeededCount: this.migrationNeededCount,
      lastMigrationReport: this.lastMigrationReport,
    };
  }

  private async publishState(): Promise<void> {
    emitSyncState(await this.getSnapshot());
  }
}

export const syncEngine = new LifeOSSyncEngine();
