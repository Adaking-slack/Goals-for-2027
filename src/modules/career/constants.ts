import type {
  AcademicStatus,
  CareerGoalStatus,
  CareerPriority,
  CertificationStatus,
  CourseStatus,
  EmploymentType,
  ExamStatus,
  JobApplicationStatus,
  ProjectStatus,
  SkillLearningStatus,
  SkillProficiency,
} from './types';

export const DEFAULT_SKILL_CATEGORIES: readonly string[] = [
  'Technical Skills',
  'Business Skills',
  'Analytical Skills',
  'Communication Skills',
  'Leadership Skills',
  'Creative Skills',
  'Digital Skills',
  'Other',
] as const;

export const DEFAULT_RECRUITMENT_STAGES: readonly string[] = [
  'Application Submitted',
  'Initial Screening',
  'Online Assessment',
  'Technical Assessment',
  'HR Interview',
  'Technical Interview',
  'Final Interview',
  'Reference Check',
  'Offer Stage',
] as const;

export const DEFAULT_NOTE_CATEGORIES: readonly string[] = [
  'Career Planning',
  'Job Search',
  'Interview Preparation',
  'Professional Development',
  'Skills and Learning',
  'Certifications',
  'Academics and Examinations',
  'Networking',
  'General Notes',
] as const;

export const CAREER_PRIORITY_LABELS: Record<CareerPriority, string> = {
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

export const CAREER_GOAL_STATUS_LABELS: Record<CareerGoalStatus, string> = {
  not_started: 'Not Started',
  in_progress: 'In Progress',
  completed: 'Completed',
  on_hold: 'On Hold',
  archived: 'Archived',
};

export const SKILL_PROFICIENCY_LABELS: Record<SkillProficiency, string> = {
  beginner: 'Beginner',
  basic: 'Basic',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
  expert: 'Expert',
};

export const SKILL_PROFICIENCY_SCORE: Record<SkillProficiency, number> = {
  beginner: 20,
  basic: 40,
  intermediate: 60,
  advanced: 80,
  expert: 100,
};

export const SKILL_LEARNING_LABELS: Record<SkillLearningStatus, string> = {
  want_to_learn: 'Want to learn',
  developing: 'Developing',
  strengthened: 'Strengthened',
};

export const COURSE_STATUS_LABELS: Record<CourseStatus, string> = {
  not_started: 'Not Started',
  in_progress: 'In Progress',
  completed: 'Completed',
  paused: 'Paused',
  cancelled: 'Cancelled',
};

export const CERTIFICATION_STATUS_LABELS: Record<CertificationStatus, string> = {
  planned: 'Planned',
  preparing: 'Preparing',
  registered: 'Registered',
  exam_scheduled: 'Exam Scheduled',
  completed: 'Completed',
  passed: 'Passed',
  failed: 'Failed',
  deferred: 'Deferred',
  expired: 'Expired',
};

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  planned: 'Planned',
  in_progress: 'In Progress',
  completed: 'Completed',
  on_hold: 'On Hold',
};

export const JOB_STATUS_LABELS: Record<JobApplicationStatus, string> = {
  interested: 'Interested',
  to_apply: 'To Apply',
  preparing: 'Preparing Application',
  applied: 'Applied',
  under_review: 'Under Review',
  assessment: 'Assessment',
  interview: 'Interview',
  offer_received: 'Offer Received',
  rejected: 'Rejected',
  withdrawn: 'Withdrawn',
  no_response: 'No Response',
  closed: 'Closed',
};

export const JOB_STATUS_BADGE_CLASS: Record<JobApplicationStatus, string> = {
  interested: 'bg-subtle text-text-secondary',
  to_apply: 'bg-subtle text-text-primary',
  preparing: 'bg-accent-soft text-accent-text',
  applied: 'bg-accent-soft text-accent-text',
  under_review: 'bg-accent-soft text-accent-text',
  assessment: 'bg-warning-bg text-warning-text',
  interview: 'bg-warning-bg text-warning-text',
  offer_received: 'bg-success-bg text-success-text',
  rejected: 'bg-danger-bg text-danger-text',
  withdrawn: 'bg-subtle text-text-muted',
  no_response: 'bg-subtle text-text-muted',
  closed: 'bg-subtle text-text-muted',
};

export const EMPLOYMENT_TYPE_LABELS: Record<EmploymentType, string> = {
  full_time: 'Full-time',
  part_time: 'Part-time',
  contract: 'Contract',
  freelance: 'Freelance',
  internship: 'Internship',
  remote: 'Remote',
  other: 'Other',
};

export const EXAM_STATUS_LABELS: Record<ExamStatus, string> = {
  planned: 'Planned',
  preparing: 'Preparing',
  registered: 'Registered',
  scheduled: 'Scheduled',
  completed: 'Completed',
  passed: 'Passed',
  failed: 'Failed',
  deferred: 'Deferred',
};

export const ACADEMIC_STATUS_LABELS: Record<AcademicStatus, string> = {
  current: 'Current',
  completed: 'Completed',
  deferred: 'Deferred',
  planned: 'Planned',
};

export const NETWORKING_TYPES: readonly string[] = [
  'Mentorship',
  'Conference',
  'Webinar',
  'Networking meeting',
  'Informational interview',
  'Professional event',
  'Industry community',
  'Outreach',
  'Other',
] as const;

export const RESOURCE_KINDS = {
  notes: 'Study notes',
  reading: 'Reading material',
  course: 'Course link',
  past_questions: 'Past questions',
  reference: 'Reference document',
  other: 'Other',
} as const;