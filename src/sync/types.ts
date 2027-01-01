export type SyncStatusKind =
  | 'idle'
  | 'syncing'
  | 'saved'
  | 'offline'
  | 'pending'
  | 'conflict'
  | 'error'
  | 'migrating';

export type SyncOperation = 'upsert' | 'delete';

export interface SyncOutboxRecord {
  /** Composite key: `${tableName}:${recordId}` */
  outboxKey: string;
  userId: string | null;
  tableName: string;
  recordId: string;
  operation: SyncOperation;
  payload: Record<string, unknown> | null;
  baseVersion: number | null;
  clientUpdatedAt: string;
  attempts: number;
  lastError: string | null;
  updatedAt: string;
}

export interface SyncRecordState {
  /** Composite key: `${tableName}:${recordId}` */
  stateKey: string;
  userId: string;
  tableName: string;
  recordId: string;
  version: number;
  updatedAt: string;
  deletedAt: string | null;
}

export interface SyncConflictRecord {
  id: string;
  userId: string;
  tableName: string;
  recordId: string;
  localPayload: Record<string, unknown> | null;
  localDeleted: boolean;
  cloudPayload: Record<string, unknown> | null;
  cloudDeleted: boolean;
  baseVersion: number | null;
  cloudVersion: number;
  detectedAt: string;
  resolvedAt: string | null;
  resolution: 'local' | 'cloud' | 'duplicate' | null;
}

export interface SyncMetaRecord {
  key: string;
  value: string;
  updatedAt: string;
}

export interface MediaCacheRecord {
  storagePath: string;
  signedUrl: string;
  expiresAt: number;
  updatedAt: string;
}

export interface CloudRecordRow {
  user_id: string;
  table_name: string;
  record_id: string;
  payload: Record<string, unknown>;
  version: number;
  client_updated_at: string;
  updated_at: string;
  deleted_at: string | null;
  device_id: string | null;
}

export interface MigrationModuleSummary {
  module: string;
  tables: string[];
  localCount: number;
}

export interface MigrationReport {
  totalLocal: number;
  uploaded: number;
  skippedIdentical: number;
  skippedOlderThanCloud: number;
  mediaUploaded: number;
  failed: Array<{ tableName: string; recordId: string; reason: string }>;
  completedAt: string;
}

export interface SyncSnapshot {
  status: SyncStatusKind;
  isOnline: boolean;
  pendingCount: number;
  conflictCount: number;
  lastSyncedAt: string | null;
  error: string | null;
  userId: string | null;
  migrationNeededCount: number;
  lastMigrationReport: MigrationReport | null;
}
