import type {
  BuiltInFormat,
  BuiltInPlatform,
  IdeaStatus,
  ProductionChecklistItem,
  ProductionStage,
} from './types';

export const BUILT_IN_PLATFORMS: readonly BuiltInPlatform[] = [
  'Instagram',
  'TikTok',
  'YouTube',
  'LinkedIn',
  'Facebook',
  'X',
  'Blog / Website',
] as const;

export const BUILT_IN_FORMATS: readonly BuiltInFormat[] = [
  'Short-form video',
  'Long-form video',
  'Carousel',
  'Single-image post',
  'Story',
  'Text post',
  'Article',
] as const;

export const IDEA_STATUS_LABELS: Record<IdeaStatus, string> = {
  raw: 'Raw Idea',
  developing: 'Developing',
  ready: 'Ready to Create',
  planned: 'Added to Calendar',
  published: 'Published',
  archived: 'Archived',
};

export const PRODUCTION_STAGES: Array<{ id: ProductionStage; label: string; shortLabel: string }> = [
  { id: 'idea', label: 'Idea', shortLabel: 'Idea' },
  { id: 'research', label: 'Research', shortLabel: 'Research' },
  { id: 'scriptwriting', label: 'Scriptwriting', shortLabel: 'Script' },
  { id: 'production', label: 'Production', shortLabel: 'Produce' },
  { id: 'editing', label: 'Editing', shortLabel: 'Edit' },
  { id: 'ready_to_publish', label: 'Ready to Publish', shortLabel: 'Ready' },
  { id: 'published', label: 'Published', shortLabel: 'Published' },
];

export const PRODUCTION_STAGE_LABELS: Record<ProductionStage, string> = {
  idea: 'Idea',
  research: 'Research',
  scriptwriting: 'Scriptwriting',
  production: 'Production',
  editing: 'Editing',
  ready_to_publish: 'Ready to Publish',
  published: 'Published',
};

export const DEFAULT_CHECKLIST_LABELS: readonly string[] = [
  'Research completed',
  'Script completed',
  'Visual assets prepared',
  'Recording completed',
  'Editing completed',
  'Caption prepared',
  'Final review completed',
] as const;

export function createDefaultChecklist(): ProductionChecklistItem[] {
  return DEFAULT_CHECKLIST_LABELS.map((label, index) => ({
    id: `chk-${index + 1}`,
    label,
    completed: false,
  }));
}

/**
 * Customizable starter categories (metadata only — no fake content items are seeded).
 */
export const DEFAULT_IDEA_CATEGORIES: readonly string[] = [
  'Educational',
  'Storytelling',
  'Behind the Scenes',
  'Tips & Tutorials',
  'Opinion & Insights',
  'Product & Offers',
] as const;

/**
 * Customizable starter reference collections matching the workspace specification.
 */
export const DEFAULT_REFERENCE_COLLECTIONS: readonly string[] = [
  'Content Ideas',
  'Video Editing Inspiration',
  'Storytelling',
  'Hooks and Opening Lines',
  'Transitions',
  'Visual Inspiration',
  'Educational Content',
  'Branding',
  'Script Inspiration',
] as const;

export const REFERENCE_SOURCE_PLATFORMS: readonly string[] = [
  'TikTok',
  'Instagram',
  'YouTube',
  'LinkedIn',
  'X',
  'Website',
  'Blog',
  'Article',
  'Other',
] as const;
