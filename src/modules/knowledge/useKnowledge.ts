import { useCallback, useEffect, useState } from 'react';
import { knowledgeRepository, type KnowledgeSnapshot } from './repository';
import { useSyncRefresh } from '@/sync/events';

const KNOWLEDGE_SYNC_TABLES = [
  'journalEntries',
  'journalCategories',
  'randomNotes',
  'randomNoteCategories',
  'books',
] as const;

const EMPTY_SNAPSHOT: KnowledgeSnapshot = {
  journalEntries: [],
  journalCategories: [],
  randomNotes: [],
  randomNoteCategories: [],
  books: [],
};

export function useKnowledge() {
  const [snapshot, setSnapshot] = useState<KnowledgeSnapshot>(EMPTY_SNAPSHOT);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const next = await knowledgeRepository.loadSnapshot();
      setSnapshot(next);
    } catch {
      setError('Unable to load Personal Knowledge data from local storage.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useSyncRefresh(KNOWLEDGE_SYNC_TABLES, refresh);

  return { snapshot, loading, error, refresh };
}