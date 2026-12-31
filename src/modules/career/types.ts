export type CareerPriority = 'high' | 'medium' | 'low';

export type CareerGoalStatus = 'not_started' | 'in_progress' | 'completed' | 'on_hold' | 'archived';

export type SkillProficiency = 'beginner' | 'basic' | 'intermediate' | 'advanced' | 'expert';
export type SkillLearningStatus = 'want_to_learn' | 'developing' | 'strengthened';

export type CourseStatus = 'not_started' | 'in_progress' | 'completed' | 'paused' | 'cancelled';

export type CertificationStatus =
  | 'planned'
  | 'preparing'
  | 'registered'
  | 'exam_scheduled'
  | 'completed'
  | 'passed'
  | 'failed'
  | 'deferred'
  | 'expired';

export type ProjectStatus = 'planned' | 'in_progress' | 'completed' | 'on_hold';

export type JobApplicationStatus =
  | 'interested'
  | 'to_apply'
  | 'preparing'
  | 'applied'
  | 'under_review'
  | 'assessment'
  | 'interview'
  | 'offer_received'
  | 'rejected'
  | 'withdrawn'
  | 'no_response'
  | 'closed';

export type EmploymentType =
  | 'full_time'
  | 'part_time'
  | 'contract'
  | 'freelance'
  | 'internship'
  | 'remote'
  | 'other';

export type ExamStatus =
  | 'planned'
  | 'preparing'
  | 'registered'
  | 'scheduled'
  | 'completed'
  | 'passed'
  | 'failed'
  | 'deferred';

export type AcademicStatus = 'current' | 'completed' | 'deferred' | 'planned';

export type CareerLinkType =
  | 'goal'
  | 'skill'
  | 'course'
  | 'certification'
  | 'project'
  | 'application'
  | 'exam';

export interface CareerAttachment {
  id: string;
  name: string;
  mimeType: string;
  dataUrl: string;
  addedAt: string;
}

export interface CareerTaxonomyItem {
  id: string;
  name: string;
  sortOrder: number;
  createdAt: string;
}

export interface CareerProfile {
  id: string; // singleton 'default'
  currentTitle: string;
  currentField: string;
  careerInterests: string;
  targetRoles: string;
  industriesOfInterest: string;
  shortTermObjectives: string;
  longTermAspirations: string;
  strengths: string;
  areasToImprove: string;
  notes: string;
  updatedAt: string;
}

export interface CareerGoal {
  id: string;
  title: string;
  description: string;
  reason: string;
  expectedOutcome: string;
  targetDate: string | null;
  priority: CareerPriority;
  status: CareerGoalStatus;
  linkedAnnualGoalId: string | null;
  linkedSkillIds: string[];
  linkedTaskIds: string[];
  notes: string;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CareerSkill {
  id: string;
  name: string;
  categoryId: string | null;
  description: string;
  currentLevel: SkillProficiency;
  targetLevel: SkillProficiency;
  learningStatus: SkillLearningStatus;
  resource: string;
  evidenceProjects: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface CareerCourse {
  id: string;
  name: string;
  provider: string;
  description: string;
  category: string;
  startDate: string | null;
  expectedCompletionDate: string | null;
  actualCompletionDate: string | null;
  url: string;
  cost: string;
  status: CourseStatus;
  linkedSkillIds: string[];
  linkedGoalId: string | null;
  linkedTaskIds: string[];
  certificateLink: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface CareerCertification {
  id: string;
  name: string;
  awardingBody: string;
  category: string;
  description: string;
  registrationStatus: 'not_registered' | 'registered' | 'pending';
  registrationDate: string | null;
  examDate: string | null;
  expectedCompletionDate: string | null;
  actualCompletionDate: string | null;
  expirationDate: string | null;
  status: CertificationStatus;
  materials: string;
  linkedSkillIds: string[];
  linkedGoalId: string | null;
  certificateUrl: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface CareerProject {
  id: string;
  title: string;
  description: string;
  category: string;
  skillsDemonstrated: string;
  toolsUsed: string;
  startDate: string | null;
  completionDate: string | null;
  status: ProjectStatus;
  url: string;
  keyOutcomes: string;
  lessonsLearned: string;
  linkedSkillIds: string[];
  linkedGoalId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CareerNetworkingActivity {
  id: string;
  title: string;
  personOrOrg: string;
  activityType: string;
  date: string;
  description: string;
  followUpDate: string | null;
  followUpStatus: 'none' | 'pending' | 'completed';
  linkedGoalId: string | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface CareerMilestone {
  id: string;
  title: string;
  description: string;
  targetDate: string | null;
  completedDate: string | null;
  status: 'planned' | 'in_progress' | 'completed';
  linkedGoalId: string | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface JobInterviewRecord {
  id: string;
  type: 'assessment' | 'interview';
  stage: string;
  date: string;
  interviewer: string;
  preparationNotes: string;
  questionsAsked: string;
  feedback: string;
  outcome: 'pending' | 'passed' | 'failed' | 'rescheduled';
  followUpAction: string;
}

export interface JobDocumentRef {
  id: string;
  label: string; // e.g., CV v3 - Strategy, Cover Letter
  urlOrNote: string;
  addedAt: string;
}

export interface JobApplication {
  id: string;
  company: string;
  jobTitle: string;
  category: string;
  employmentType: EmploymentType;
  location: string;
  dateFound: string;
  deadline: string | null;
  dateApplied: string | null;
  applicationChannel: string;
  status: JobApplicationStatus;
  recruitmentStage: string;
  salary: string;
  jobDescription: string;
  jobUrl: string;
  applicationUrl: string;
  contact: string;
  nextFollowUpDate: string | null;
  followUpCompleted: boolean;
  documents: JobDocumentRef[];
  interviews: JobInterviewRecord[];
  linkedTaskIds: string[];
  linkedIncomeSourceId: string | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface AcademicProfile {
  id: string;
  institution: string;
  qualification: string;
  fieldOfStudy: string;
  startDate: string | null;
  completionDate: string | null;
  status: AcademicStatus;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface ExamPaper {
  id: string;
  title: string;
  examDate: string | null;
  status: ExamStatus;
  result: string;
  notes: string;
}

export interface AcademicExam {
  id: string;
  name: string;
  examiningBody: string;
  subjectOrPaper: string;
  examDate: string | null;
  registrationDeadline: string | null;
  registrationStatus: 'not_registered' | 'registered' | 'exempt';
  status: ExamStatus;
  result: string;
  resultDate: string | null;
  papers: ExamPaper[];
  linkedAnnualGoalId: string | null;
  linkedTaskIds: string[];
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface StudySession {
  id: string;
  examId: string | null;
  subject: string;
  objective: string;
  plannedDate: string;
  plannedMinutes: number;
  actualMinutes: number | null;
  completed: boolean;
  linkedTaskId: string | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface AcademicResource {
  id: string;
  examId: string | null;
  title: string;
  kind: 'notes' | 'reading' | 'course' | 'past_questions' | 'reference' | 'other';
  url: string;
  subject: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface CareerNoteLink {
  type: CareerLinkType;
  id: string;
  label: string;
}

export interface CareerNote {
  id: string;
  title: string;
  content: string;
  categoryId: string | null;
  tags: string[];
  pinned: boolean;
  archivedAt: string | null;
  links: CareerNoteLink[];
  attachments: CareerAttachment[];
  createdAt: string;
  updatedAt: string;
}