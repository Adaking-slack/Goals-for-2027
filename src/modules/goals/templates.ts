import type { GoalPriority, ProgressCalculationMode } from './types';

export interface GoalTemplate {
  id: string;
  label: string;
  categoryName: string;
  title: string;
  description: string;
  why: string;
  successCriteria: string;
  expectedOutcome: string;
  priority: GoalPriority;
  progressMode: ProgressCalculationMode;
  suggestedMilestones: string[];
  suggestedQuarters: Array<{ quarter: number; title: string }>;
}

/**
 * Optional starting templates for common goal types.
 * Never forced — users can always create blank goals from scratch.
 */
export const GOAL_TEMPLATES: readonly GoalTemplate[] = [
  {
    id: 'career',
    label: 'Career development',
    categoryName: 'Career',
    title: 'Advance into a higher-impact role',
    description: 'Build target skills, showcase practical work, and expand professional reach.',
    why: 'Grow career autonomy, impact, and long-term earning potential.',
    successCriteria: 'Portfolio updated, core skills demonstrated, and active interviews or promotion secured.',
    expectedOutcome: 'Measurable progression in role scope, title, or compensation.',
    priority: 'high',
    progressMode: 'combined',
    suggestedMilestones: [
      'Define target role requirements and skill gaps',
      'Complete one flagship portfolio project',
      'Refresh CV and professional profile',
      'Complete targeted outreach and applications',
    ],
    suggestedQuarters: [
      { quarter: 1, title: 'Assess gaps and build core foundations' },
      { quarter: 2, title: 'Complete practical projects and proof of work' },
      { quarter: 3, title: 'Network and apply to aligned opportunities' },
      { quarter: 4, title: 'Close next role or review annual growth' },
    ],
  },
  {
    id: 'education',
    label: 'Education & exams',
    categoryName: 'School and Education',
    title: 'Complete certification or examinations',
    description: 'Structured study plan covering syllabus completion, revision, and mock tests.',
    why: 'Strengthen credentials and deepen domain mastery.',
    successCriteria: 'Finish full syllabus, pass mock exams, and sit for final examinations.',
    expectedOutcome: 'Successful completion and verified qualification.',
    priority: 'high',
    progressMode: 'milestones',
    suggestedMilestones: [
      'Register for examinations',
      'Complete first study phase',
      'Finish full revision and past papers',
      'Sit for examinations',
      'Receive results',
    ],
    suggestedQuarters: [
      { quarter: 1, title: 'Complete core modules and study routine' },
      { quarter: 2, title: 'Finish revision cycles and practice tests' },
    ],
  },
  {
    id: 'finance',
    label: 'Financial goal',
    categoryName: 'Finance',
    title: 'Build savings and side-income target',
    description: 'Grow consistent savings or income streams with regular monthly checkpoints.',
    why: 'Increase financial security and fund future opportunities.',
    successCriteria: 'Reach annual target balance or recurring monthly revenue milestone.',
    expectedOutcome: 'Stronger financial runway and disciplined tracking habits.',
    priority: 'high',
    progressMode: 'manual',
    suggestedMilestones: [
      'Set annual target and monthly contribution plan',
      'Reach 25% of annual target',
      'Reach 50% of annual target',
      'Reach 100% of annual target',
    ],
    suggestedQuarters: [
      { quarter: 1, title: 'Establish budget and baseline tracking' },
      { quarter: 2, title: 'Review Q1 variance and optimize streams' },
      { quarter: 3, title: 'Accelerate top-performing income source' },
      { quarter: 4, title: 'Lock in annual target and plan next year' },
    ],
  },
  {
    id: 'personal',
    label: 'Personal development',
    categoryName: 'Personal',
    title: 'Build a stronger reading & reflection habit',
    description: 'Read consistently, capture takeaways, and apply practical lessons.',
    why: 'Broaden perspective and sharpen daily decision-making.',
    successCriteria: 'Complete target books/reflections and document key insights.',
    expectedOutcome: 'Consistent self-growth backed by a written knowledge base.',
    priority: 'medium',
    progressMode: 'tasks',
    suggestedMilestones: [
      'Curate annual reading list',
      'Complete Q1 reflection notes',
      'Finish half of annual target',
    ],
    suggestedQuarters: [
      { quarter: 1, title: 'Establish daily reading cadence' },
      { quarter: 2, title: 'Synthesize and apply lessons learned' },
    ],
  },
  {
    id: 'content',
    label: 'Content creation',
    categoryName: 'Content Creation',
    title: 'Publish consistently across chosen channels',
    description: 'Maintain a realistic publishing rhythm tied to ideas, planning, and analytics.',
    why: 'Build audience trust and share useful work consistently.',
    successCriteria: 'Hit monthly publishing cadence and review top-performing formats.',
    expectedOutcome: 'Growing body of work and stronger audience engagement.',
    priority: 'medium',
    progressMode: 'combined',
    suggestedMilestones: [
      'Define content pillars and weekly cadence',
      'Publish first 10 pieces consistently',
      'Review performance insights and refine format',
    ],
    suggestedQuarters: [
      { quarter: 1, title: 'Build idea bank and sustainable schedule' },
      { quarter: 2, title: 'Double down on best-performing topics' },
    ],
  },
  {
    id: 'health',
    label: 'Health & fitness',
    categoryName: 'Health and Fitness',
    title: 'Maintain consistent movement and energy',
    description: 'Build sustainable exercise, sleep, and nutrition routines.',
    why: 'Support long-term health, stamina, and daily focus.',
    successCriteria: 'Sustain weekly training rhythm and hit personal fitness checkpoints.',
    expectedOutcome: 'Higher energy levels and measurable strength or endurance gains.',
    priority: 'high',
    progressMode: 'combined',
    suggestedMilestones: [
      'Set weekly movement schedule',
      'Complete 30 consistent days',
      'Assess mid-year fitness checkpoint',
    ],
    suggestedQuarters: [
      { quarter: 1, title: 'Build baseline consistency' },
      { quarter: 2, title: 'Increase intensity progressively' },
    ],
  },
];
