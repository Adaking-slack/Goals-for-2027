import { db } from '@/db/database';
import {
  DEFAULT_IDEA_CATEGORIES,
  DEFAULT_REFERENCE_COLLECTIONS,
  createDefaultChecklist,
} from './constants';
import { getWeekStartIso, parseIsoDate } from './dates';
import type {
  ContentCategory,
  ContentCustomOption,
  ContentItem,
  ContentReference,
  PerformanceRecord,
  ReferenceCollection,
  WeeklyPlan,
  WeeklyReview,
} from './types';

export function createEmptyWeeklyReview(): WeeklyReview {
  return {
    accomplished: '',
    incomplete: '',
    performedWell: '',
    challenges: '',
    lessonsLearned: '',
    improveNextWeek: '',
  };
}

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

let seedPromise: Promise<void> | null = null;

/**
 * Seeds customizable taxonomy defaults (idea categories and reference collections)
 * exactly once when empty. Intentionally creates zero fake content or metric records.
 */
export async function ensureContentTaxonomySeeded(): Promise<void> {
  if (seedPromise) return seedPromise;

  seedPromise = (async () => {
    const now = new Date().toISOString();
    const [catCount, colCount] = await Promise.all([
      db.contentCategories.count(),
      db.referenceCollections.count(),
    ]);

    if (catCount === 0) {
      const categories: ContentCategory[] = DEFAULT_IDEA_CATEGORIES.map((name, index) => ({
        id: `cat-default-${index + 1}`,
        name,
        sortOrder: index,
        createdAt: now,
      }));
      await db.contentCategories.bulkPut(categories);
    }

    if (colCount === 0) {
      const collections: ReferenceCollection[] = DEFAULT_REFERENCE_COLLECTIONS.map(
        (name, index) => ({
          id: `col-default-${index + 1}`,
          name,
          sortOrder: index,
          createdAt: now,
        }),
      );
      await db.referenceCollections.bulkPut(collections);
    }
  })();

  return seedPromise;
}

export interface ContentWorkspaceSnapshot {
  items: ContentItem[];
  categories: ContentCategory[];
  customOptions: ContentCustomOption[];
  weeklyPlans: WeeklyPlan[];
  performanceRecords: PerformanceRecord[];
  references: ContentReference[];
  collections: ReferenceCollection[];
}

export const contentRepository = {
  async loadWorkspaceSnapshot(): Promise<ContentWorkspaceSnapshot> {
    await ensureContentTaxonomySeeded();

    const [
      items,
      categories,
      customOptions,
      weeklyPlans,
      performanceRecords,
      references,
      collections,
    ] = await Promise.all([
      db.contentItems.toArray(),
      db.contentCategories.orderBy('sortOrder').toArray(),
      db.contentCustomOptions.toArray(),
      db.weeklyPlans.toArray(),
      db.performanceRecords.toArray(),
      db.contentReferences.toArray(),
      db.referenceCollections.orderBy('sortOrder').toArray(),
    ]);

    return {
      items,
      categories,
      customOptions,
      weeklyPlans,
      performanceRecords,
      references,
      collections,
    };
  },

  // ── Content Items (Ideas / Plans / Calendar / Production) ─────────────────

  async createItem(
    input: Pick<ContentItem, 'title'> & Partial<Omit<ContentItem, 'id' | 'createdAt' | 'updatedAt'>>,
  ): Promise<ContentItem> {
    const now = new Date().toISOString();
    const record: ContentItem = {
      id: createId('cnt'),
      title: input.title.trim(),
      description: input.description ?? '',
      topic: input.topic ?? '',
      categoryId: input.categoryId ?? null,
      platform: input.platform ?? null,
      format: input.format ?? null,
      tags: input.tags ?? [],
      objective: input.objective ?? '',
      targetAudience: input.targetAudience ?? '',
      script: input.script ?? '',
      caption: input.caption ?? '',
      notes: input.notes ?? '',
      researchNotes: input.researchNotes ?? '',
      productionNotes: input.productionNotes ?? '',
      editingNotes: input.editingNotes ?? '',
      referenceLinks: input.referenceLinks ?? [],
      referenceIds: input.referenceIds ?? [],
      attachments: input.attachments ?? [],
      ideaStatus: input.ideaStatus ?? 'raw',
      productionStage: input.productionStage ?? 'idea',
      checklist: input.checklist ?? createDefaultChecklist(),
      inIdeasBank: input.inIdeasBank ?? true,
      inCalendar: input.inCalendar ?? Boolean(input.publicationDate),
      plannedWeekStart: input.plannedWeekStart ?? null,
      plannedCreationDate: input.plannedCreationDate ?? null,
      publicationDate: input.publicationDate ?? null,
      publicationTime: input.publicationTime ?? null,
      priority: input.priority ?? 'medium',
      publishedAt: input.publishedAt ?? null,
      createdAt: now,
      updatedAt: now,
      archivedAt: input.archivedAt ?? null,
    };

    await db.transaction('rw', [db.contentItems, db.contentReferences], async () => {
      await db.contentItems.put(record);
      for (const refId of record.referenceIds) {
        const ref = await db.contentReferences.get(refId);
        if (ref && !ref.linkedContentIds.includes(record.id)) {
          await db.contentReferences.update(refId, {
            linkedContentIds: [...ref.linkedContentIds, record.id],
            updatedAt: now,
          });
        }
      }
    });

    return record;
  },

  async updateItem(id: string, patch: Partial<Omit<ContentItem, 'id' | 'createdAt'>>): Promise<void> {
    const now = new Date().toISOString();

    await db.transaction('rw', [db.contentItems, db.contentReferences], async () => {
      const existing = await db.contentItems.get(id);
      if (!existing) return;

      await db.contentItems.update(id, {
        ...patch,
        updatedAt: now,
      });

      // Keep bidirectional reference links synchronized whenever referenceIds changes.
      if (patch.referenceIds) {
        const prevSet = new Set(existing.referenceIds);
        const nextSet = new Set(patch.referenceIds);

        for (const refId of nextSet) {
          if (!prevSet.has(refId)) {
            const ref = await db.contentReferences.get(refId);
            if (ref && !ref.linkedContentIds.includes(id)) {
              await db.contentReferences.update(refId, {
                linkedContentIds: [...ref.linkedContentIds, id],
                updatedAt: now,
              });
            }
          }
        }

        for (const refId of prevSet) {
          if (!nextSet.has(refId)) {
            const ref = await db.contentReferences.get(refId);
            if (ref && ref.linkedContentIds.includes(id)) {
              await db.contentReferences.update(refId, {
                linkedContentIds: ref.linkedContentIds.filter((cid) => cid !== id),
                updatedAt: now,
              });
            }
          }
        }
      }
    });
  },

  async duplicateItem(id: string): Promise<ContentItem | null> {
    const existing = await db.contentItems.get(id);
    if (!existing) return null;

    return contentRepository.createItem({
      title: `${existing.title} (Copy)`,
      description: existing.description,
      topic: existing.topic,
      categoryId: existing.categoryId,
      platform: existing.platform,
      format: existing.format,
      tags: [...existing.tags],
      objective: existing.objective,
      targetAudience: existing.targetAudience,
      script: existing.script,
      caption: existing.caption,
      notes: existing.notes,
      researchNotes: existing.researchNotes,
      productionNotes: existing.productionNotes,
      editingNotes: existing.editingNotes,
      referenceLinks: [...existing.referenceLinks],
      referenceIds: [...existing.referenceIds],
      attachments: existing.attachments.map((att) => ({ ...att, id: createId('att') })),
      ideaStatus: existing.ideaStatus === 'archived' ? 'raw' : existing.ideaStatus,
      productionStage: 'idea',
      checklist: createDefaultChecklist(),
      inIdeasBank: true,
      inCalendar: false,
      plannedWeekStart: null,
      plannedCreationDate: null,
      publicationDate: null,
      publicationTime: null,
      priority: existing.priority,
      publishedAt: null,
      archivedAt: null,
    });
  },

  async archiveItem(id: string): Promise<void> {
    await contentRepository.updateItem(id, {
      ideaStatus: 'archived',
      archivedAt: new Date().toISOString(),
    });
  },

  async restoreItem(id: string): Promise<void> {
    const existing = await db.contentItems.get(id);
    if (!existing) return;
    await contentRepository.updateItem(id, {
      ideaStatus: existing.inCalendar ? 'planned' : 'raw',
      archivedAt: null,
    });
  },

  /**
   * Moves an existing idea into planned content (Weekly Planner / Content Calendar)
   * without duplicating the record.
   */
  async convertIdeaToPlannedContent(
    id: string,
    plan: {
      plannedWeekStart: string | null;
      publicationDate: string | null;
      publicationTime?: string | null;
      addToCalendar: boolean;
    },
  ): Promise<void> {
    await contentRepository.updateItem(id, {
      ideaStatus: 'planned',
      inCalendar: plan.addToCalendar || Boolean(plan.publicationDate),
      plannedWeekStart: plan.plannedWeekStart,
      publicationDate: plan.publicationDate,
      publicationTime: plan.publicationTime ?? null,
      archivedAt: null,
    });
  },

  async deleteItem(id: string): Promise<void> {
    await db.transaction(
      'rw',
      [db.contentItems, db.performanceRecords, db.contentReferences],
      async () => {
        await db.contentItems.delete(id);
        await db.performanceRecords.where('contentItemId').equals(id).delete();

        const linkedRefs = await db.contentReferences
          .where('linkedContentIds')
          .equals(id)
          .toArray();
        for (const ref of linkedRefs) {
          await db.contentReferences.update(ref.id, {
            linkedContentIds: ref.linkedContentIds.filter((itemId) => itemId !== id),
            updatedAt: new Date().toISOString(),
          });
        }
      },
    );
  },

  // ── Idea Categories (Customizable) ────────────────────────────────────────

  async createCategory(name: string): Promise<ContentCategory> {
    const trimmed = name.trim();
    const count = await db.contentCategories.count();
    const record: ContentCategory = {
      id: createId('cat'),
      name: trimmed,
      sortOrder: count,
      createdAt: new Date().toISOString(),
    };
    await db.contentCategories.put(record);
    return record;
  },

  async updateCategory(id: string, name: string): Promise<void> {
    await db.contentCategories.update(id, { name: name.trim() });
  },

  async deleteCategory(id: string): Promise<void> {
    await db.transaction('rw', [db.contentCategories, db.contentItems], async () => {
      await db.contentCategories.delete(id);
      const matching = await db.contentItems.where('categoryId').equals(id).toArray();
      const now = new Date().toISOString();
      for (const item of matching) {
        await db.contentItems.update(item.id, { categoryId: null, updatedAt: now });
      }
    });
  },

  // ── Custom Platforms & Formats ────────────────────────────────────────────

  async addCustomOption(kind: 'platform' | 'format', label: string): Promise<ContentCustomOption> {
    const trimmed = label.trim();
    const existing = await db.contentCustomOptions
      .where('kind')
      .equals(kind)
      .filter((opt) => opt.label.toLowerCase() === trimmed.toLowerCase())
      .first();
    if (existing) return existing;

    const record: ContentCustomOption = {
      id: createId(kind === 'platform' ? 'plt' : 'fmt'),
      kind,
      label: trimmed,
      createdAt: new Date().toISOString(),
    };
    await db.contentCustomOptions.put(record);
    return record;
  },

  async deleteCustomOption(id: string): Promise<void> {
    await db.contentCustomOptions.delete(id);
  },

  // ── Reference Collections (Customizable) ──────────────────────────────────

  async createCollection(name: string): Promise<ReferenceCollection> {
    const trimmed = name.trim();
    const count = await db.referenceCollections.count();
    const record: ReferenceCollection = {
      id: createId('col'),
      name: trimmed,
      sortOrder: count,
      createdAt: new Date().toISOString(),
    };
    await db.referenceCollections.put(record);
    return record;
  },

  async updateCollection(id: string, name: string): Promise<void> {
    await db.referenceCollections.update(id, { name: name.trim() });
  },

  async deleteCollection(id: string): Promise<void> {
    await db.transaction('rw', [db.referenceCollections, db.contentReferences], async () => {
      await db.referenceCollections.delete(id);
      const matching = await db.contentReferences.where('collectionId').equals(id).toArray();
      const now = new Date().toISOString();
      for (const ref of matching) {
        await db.contentReferences.update(ref.id, { collectionId: null, updatedAt: now });
      }
    });
  },

  // ── Reference Library ─────────────────────────────────────────────────────

  async createReference(
    input: Pick<ContentReference, 'title' | 'url' | 'platform'> &
      Partial<Omit<ContentReference, 'id' | 'savedAt' | 'updatedAt'>>,
  ): Promise<ContentReference> {
    const now = new Date().toISOString();
    const record: ContentReference = {
      id: createId('ref'),
      title: input.title.trim(),
      url: input.url.trim(),
      platform: input.platform,
      description: input.description ?? '',
      whySaved: input.whySaved ?? '',
      whatInteresting: input.whatInteresting ?? '',
      potentialIdeas: input.potentialIdeas ?? '',
      collectionId: input.collectionId ?? null,
      tags: input.tags ?? [],
      screenshots: input.screenshots ?? [],
      linkedContentIds: input.linkedContentIds ?? [],
      savedAt: now,
      updatedAt: now,
    };

    await db.transaction('rw', [db.contentReferences, db.contentItems], async () => {
      await db.contentReferences.put(record);
      for (const contentId of record.linkedContentIds) {
        const item = await db.contentItems.get(contentId);
        if (item && !item.referenceIds.includes(record.id)) {
          await db.contentItems.update(contentId, {
            referenceIds: [...item.referenceIds, record.id],
            updatedAt: now,
          });
        }
      }
    });

    return record;
  },

  async updateReference(
    id: string,
    patch: Partial<Omit<ContentReference, 'id' | 'savedAt'>>,
  ): Promise<void> {
    const now = new Date().toISOString();
    await db.transaction('rw', [db.contentReferences, db.contentItems], async () => {
      const existing = await db.contentReferences.get(id);
      if (!existing) return;

      await db.contentReferences.update(id, {
        ...patch,
        updatedAt: now,
      });

      if (patch.linkedContentIds) {
        const prevSet = new Set(existing.linkedContentIds);
        const nextSet = new Set(patch.linkedContentIds);

        for (const contentId of nextSet) {
          if (!prevSet.has(contentId)) {
            const item = await db.contentItems.get(contentId);
            if (item && !item.referenceIds.includes(id)) {
              await db.contentItems.update(contentId, {
                referenceIds: [...item.referenceIds, id],
                updatedAt: now,
              });
            }
          }
        }

        for (const contentId of prevSet) {
          if (!nextSet.has(contentId)) {
            const item = await db.contentItems.get(contentId);
            if (item && item.referenceIds.includes(id)) {
              await db.contentItems.update(contentId, {
                referenceIds: item.referenceIds.filter((rid) => rid !== id),
                updatedAt: now,
              });
            }
          }
        }
      }
    });
  },

  async deleteReference(id: string): Promise<void> {
    await db.transaction('rw', [db.contentReferences, db.contentItems], async () => {
      await db.contentReferences.delete(id);
      const linkedItems = await db.contentItems.where('referenceIds').equals(id).toArray();
      const now = new Date().toISOString();
      for (const item of linkedItems) {
        await db.contentItems.update(item.id, {
          referenceIds: item.referenceIds.filter((rid) => rid !== id),
          updatedAt: now,
        });
      }
    });
  },

  async convertReferenceToIdea(referenceId: string): Promise<ContentItem | null> {
    const ref = await db.contentReferences.get(referenceId);
    if (!ref) return null;

    const noteParts: string[] = [];
    if (ref.whySaved.trim()) noteParts.push(`Why saved: ${ref.whySaved.trim()}`);
    if (ref.whatInteresting.trim()) noteParts.push(`What stood out: ${ref.whatInteresting.trim()}`);
    if (ref.potentialIdeas.trim()) noteParts.push(`Ideas to develop: ${ref.potentialIdeas.trim()}`);

    const created = await contentRepository.createItem({
      title: ref.title,
      description: ref.description,
      platform: ['Instagram', 'TikTok', 'YouTube', 'LinkedIn', 'X'].includes(ref.platform)
        ? ref.platform
        : ref.platform === 'Blog' || ref.platform === 'Article' || ref.platform === 'Website'
          ? 'Blog / Website'
          : null,
      tags: [...ref.tags],
      notes: noteParts.join('\n\n'),
      referenceLinks: ref.url ? [ref.url] : [],
      referenceIds: [ref.id],
      attachments: ref.screenshots.map((shot) => ({ ...shot, id: createId('att') })),
      ideaStatus: 'raw',
      productionStage: 'idea',
      inIdeasBank: true,
    });

    return created;
  },

  // ── Calendar Scheduling & Weekly Plans ────────────────────────────────────

  async moveItemToDate(
    id: string,
    publicationDate: string | null,
    publicationTime?: string | null,
  ): Promise<void> {
    const existing = await db.contentItems.get(id);
    if (!existing) return;

    const plannedWeekStart = publicationDate
      ? getWeekStartIso(parseIsoDate(publicationDate))
      : existing.plannedWeekStart;

    const shouldAdvanceIdeaStatus =
      Boolean(publicationDate) &&
      (existing.ideaStatus === 'raw' ||
        existing.ideaStatus === 'developing' ||
        existing.ideaStatus === 'ready');

    await contentRepository.updateItem(id, {
      publicationDate,
      publicationTime:
        publicationTime !== undefined ? publicationTime : existing.publicationTime,
      plannedWeekStart,
      inCalendar: Boolean(publicationDate),
      ideaStatus: shouldAdvanceIdeaStatus ? 'planned' : existing.ideaStatus,
      archivedAt: null,
    });
  },

  async saveWeeklyPlan(
    weekStart: string,
    patch: Partial<Pick<WeeklyPlan, 'targets' | 'review'>>,
  ): Promise<WeeklyPlan> {
    const existing = await db.weeklyPlans.get(weekStart);
    const next: WeeklyPlan = {
      weekStart,
      targets: patch.targets ?? existing?.targets ?? [],
      review: patch.review ?? existing?.review ?? createEmptyWeeklyReview(),
      updatedAt: new Date().toISOString(),
    };
    await db.weeklyPlans.put(next);
    return next;
  },

  // ── Performance Tracker (Manual Metrics) ──────────────────────────────────

  async createPerformanceRecord(
    input: Omit<PerformanceRecord, 'id' | 'recordedAt' | 'updatedAt'>,
  ): Promise<PerformanceRecord> {
    const now = new Date().toISOString();
    const record: PerformanceRecord = {
      ...input,
      id: createId('perf'),
      observations: input.observations.trim(),
      recordedAt: now,
      updatedAt: now,
    };

    await db.transaction('rw', [db.performanceRecords, db.contentItems], async () => {
      await db.performanceRecords.put(record);
      const item = await db.contentItems.get(record.contentItemId);
      if (item && item.productionStage !== 'published') {
        await db.contentItems.update(item.id, {
          productionStage: 'published',
          ideaStatus: 'published',
          publishedAt: item.publishedAt ?? now,
          updatedAt: now,
        });
      }
    });

    return record;
  },

  async updatePerformanceRecord(
    id: string,
    patch: Partial<Omit<PerformanceRecord, 'id' | 'recordedAt'>>,
  ): Promise<void> {
    await db.performanceRecords.update(id, {
      ...patch,
      updatedAt: new Date().toISOString(),
    });
  },

  async deletePerformanceRecord(id: string): Promise<void> {
    await db.performanceRecords.delete(id);
  },
};
