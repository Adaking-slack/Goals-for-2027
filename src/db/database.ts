import Dexie, { type EntityTable } from 'dexie';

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

  constructor() {
    super('lifeos_db');

    this.version(1).stores({
      appSettings: '&key, updatedAt',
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
