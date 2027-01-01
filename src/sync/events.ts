import { useEffect, useRef } from 'react';
import type { SyncSnapshot } from './types';

type DataChangedListener = (tables: ReadonlySet<string>) => void;
type SyncStateListener = (snapshot: SyncSnapshot) => void;

const dataListeners = new Set<DataChangedListener>();
const stateListeners = new Set<SyncStateListener>();

let pendingTables = new Set<string>();
let emitTimer: number | null = null;

/**
 * Emits a coalesced notification when remote sync updates local Dexie tables.
 * Module hooks subscribe via `useSyncRefresh` so cross-device updates appear live
 * without manual page reloads.
 */
export function emitDataChanged(tables: Iterable<string>): void {
  for (const name of tables) pendingTables.add(name);
  if (emitTimer !== null) return;
  emitTimer = window.setTimeout(() => {
    emitTimer = null;
    const batch = pendingTables;
    pendingTables = new Set<string>();
    if (batch.size === 0) return;
    for (const listener of dataListeners) {
      try {
        listener(batch);
      } catch {
        // Isolate subscriber errors
      }
    }
  }, 120);
}

export function onDataChanged(listener: DataChangedListener): () => void {
  dataListeners.add(listener);
  return () => {
    dataListeners.delete(listener);
  };
}

export function emitSyncState(snapshot: SyncSnapshot): void {
  for (const listener of stateListeners) {
    try {
      listener(snapshot);
    } catch {
      // Isolate subscriber errors
    }
  }
}

export function onSyncState(listener: SyncStateListener): () => void {
  stateListeners.add(listener);
  return () => {
    stateListeners.delete(listener);
  };
}

/**
 * Hook that triggers `refresh()` automatically whenever any of the specified
 * Dexie tables change via cloud sync, Realtime, or conflict resolution.
 */
export function useSyncRefresh(
  tables: readonly string[],
  refresh: () => void | Promise<void>,
): void {
  const refreshRef = useRef(refresh);
  const tablesKey = tables.join(',');

  useEffect(() => {
    refreshRef.current = refresh;
  }, [refresh]);

  useEffect(() => {
    const watched = new Set(tablesKey.split(',').filter(Boolean));
    return onDataChanged((changed) => {
      if (changed.has('*')) {
        void refreshRef.current();
        return;
      }
      for (const name of changed) {
        if (watched.has(name)) {
          void refreshRef.current();
          return;
        }
      }
    });
  }, [tablesKey]);
}
