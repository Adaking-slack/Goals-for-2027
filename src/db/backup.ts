import { db, SYNCED_TABLE_SET, type BackupMetadata } from './database';

export const BACKUP_APP_NAME = 'LifeOS';

export interface BackupStats {
  tableCount: number;
  recordCount: number;
  tables: Array<{ name: string; count: number }>;
}

function getDataTables() {
  return db.tables.filter((t) => SYNCED_TABLE_SET.has(t.name));
}

export async function getStorageStats(): Promise<BackupStats> {
  const tables = await Promise.all(
    getDataTables().map(async (table) => ({
      name: table.name,
      count: await table.count(),
    })),
  );

  return {
    tableCount: tables.length,
    recordCount: tables.reduce((sum, table) => sum + table.count, 0),
    tables,
  };
}

export async function exportDatabaseBackup(): Promise<BackupMetadata> {
  const tables: Record<string, unknown[]> = {};

  for (const table of getDataTables()) {
    tables[table.name] = await table.toArray();
  }

  return {
    schemaVersion: db.verno,
    appName: BACKUP_APP_NAME,
    exportedAt: new Date().toISOString(),
    tables,
  };
}

export function downloadBackupFile(backup: BackupMetadata): void {
  const dateStamp = backup.exportedAt.slice(0, 10);
  const blob = new Blob([JSON.stringify(backup, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `lifeos-backup-${dateStamp}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function parseBackupFile(rawText: string): BackupMetadata {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('The selected file is not valid JSON. Choose a LifeOS backup file.');
  }

  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    !('tables' in parsed) ||
    typeof (parsed as BackupMetadata).tables !== 'object' ||
    (parsed as BackupMetadata).tables === null
  ) {
    throw new Error('This file is missing backup table data. Choose a valid LifeOS export.');
  }

  const candidate = parsed as BackupMetadata;
  if (candidate.appName !== BACKUP_APP_NAME) {
    throw new Error('This backup does not match LifeOS. Choose a file exported from LifeOS.');
  }

  return candidate;
}

export async function restoreDatabaseBackup(
  backup: BackupMetadata,
): Promise<{ restoredRecords: number }> {
  const targetTables = getDataTables().filter((t) => t.name in backup.tables);

  let restoredRecords = 0;

  await db.transaction('rw', targetTables, async () => {
    for (const [tableName, rows] of Object.entries(backup.tables)) {
      if (!SYNCED_TABLE_SET.has(tableName) || !Array.isArray(rows)) continue;
      const table = db.table(tableName);
      await table.clear();
      if (rows.length > 0) {
        await table.bulkPut(rows);
        restoredRecords += rows.length;
      }
    }
  });

  return { restoredRecords };
}
