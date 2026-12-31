import { db } from '@/db/database';
import type { GoalPriority, TaskItem } from '@/modules/goals/types';
import {
  DEFAULT_NOTE_CATEGORIES,
  DEFAULT_RECRUITMENT_STAGES,
  DEFAULT_SKILL_CATEGORIES,
} from './constants';
import type {
  AcademicExam,
  AcademicProfile,
  AcademicResource,
  CareerCertification,
  CareerCourse,
  CareerGoal,
  CareerMilestone,
  CareerNetworkingActivity,
  CareerNote,
  CareerProfile,
  CareerProject,
  CareerSkill,
  CareerTaxonomyItem,
  JobApplication,
  StudySession,
} from './types';

let seedPromise: Promise<void> | null = null;

export function makeCareerId(prefix: string): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function todayCareerIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`;
}

export async function ensureCareerSeeded(): Promise<void> {
  if (seedPromise) return seedPromise;
  seedPromise = (async () => {
    const now = new Date().toISOString();
    const [skillCats, stages, noteCats] = await Promise.all([
      db.careerSkillCategories.count(),
      db.careerRecruitmentStages.count(),
      db.careerNoteCategories.count(),
    ]);
    const ops: Promise<unknown>[] = [];
    if (skillCats === 0) {
      ops.push(
        db.careerSkillCategories.bulkPut(
          DEFAULT_SKILL_CATEGORIES.map((name, i) => ({
            id: `cscat-${i + 1}`,
            name,
            sortOrder: i,
            createdAt: now,
          })),
        ),
      );
    }
    if (stages === 0) {
      ops.push(
        db.careerRecruitmentStages.bulkPut(
          DEFAULT_RECRUITMENT_STAGES.map((name, i) => ({
            id: `crstg-${i + 1}`,
            name,
            sortOrder: i,
            createdAt: now,
          })),
        ),
      );
    }
    if (noteCats === 0) {
      ops.push(
        db.careerNoteCategories.bulkPut(
          DEFAULT_NOTE_CATEGORIES.map((name, i) => ({
            id: `cncat-${i + 1}`,
            name,
            sortOrder: i,
            createdAt: now,
          })),
        ),
      );
    }
    if (ops.length > 0) await Promise.all(ops);
  })();
  return seedPromise;
}

export interface CareerSnapshot {
  profile: CareerProfile;
  goals: CareerGoal[];
  skills: CareerSkill[];
  skillCategories: CareerTaxonomyItem[];
  courses: CareerCourse[];
  certifications: CareerCertification[];
  projects: CareerProject[];
  networking: CareerNetworkingActivity[];
  milestones: CareerMilestone[];
  applications: JobApplication[];
  recruitmentStages: CareerTaxonomyItem[];
  academicProfiles: AcademicProfile[];
  exams: AcademicExam[];
  studySessions: StudySession[];
  resources: AcademicResource[];
  notes: CareerNote[];
  noteCategories: CareerTaxonomyItem[];
}

export interface CareerCrossLinks {
  annualGoals: Array<{ id: string; title: string; year: number }>;
  tasks: TaskItem[];
  incomeSources: Array<{ id: string; name: string }>;
}

export const EMPTY_CAREER_PROFILE: CareerProfile = {
  id: 'default',
  currentTitle: '',
  currentField: '',
  careerInterests: '',
  targetRoles: '',
  industriesOfInterest: '',
  shortTermObjectives: '',
  longTermAspirations: '',
  strengths: '',
  areasToImprove: '',
  notes: '',
  updatedAt: '',
};

type TaxonomyTableKey =
  | 'careerSkillCategories'
  | 'careerRecruitmentStages'
  | 'careerNoteCategories';

async function createTaxonomyItem(tableKey: TaxonomyTableKey, prefix: string, name: string) {
  const existing = await db[tableKey].toArray();
  const maxSort = existing.reduce((m, c) => Math.max(m, c.sortOrder), -1);
  const item: CareerTaxonomyItem = {
    id: makeCareerId(prefix),
    name: name.trim(),
    sortOrder: maxSort + 1,
    createdAt: new Date().toISOString(),
  };
  await db[tableKey].put(item);
  return item;
}

export const careerRepository = {
  async loadSnapshot(): Promise<CareerSnapshot> {
    await ensureCareerSeeded();
    const [
      profileRow,
      goals,
      skills,
      skillCategories,
      courses,
      certifications,
      projects,
      networking,
      milestones,
      applications,
      recruitmentStages,
      academicProfiles,
      exams,
      studySessions,
      resources,
      notes,
      noteCategories,
    ] = await Promise.all([
      db.careerProfile.get('default'),
      db.careerGoals.toArray(),
      db.careerSkills.toArray(),
      db.careerSkillCategories.orderBy('sortOrder').toArray(),
      db.careerCourses.toArray(),
      db.careerCertifications.toArray(),
      db.careerProjects.toArray(),
      db.careerNetworking.toArray(),
      db.careerMilestones.toArray(),
      db.jobApplications.toArray(),
      db.careerRecruitmentStages.orderBy('sortOrder').toArray(),
      db.academicProfiles.toArray(),
      db.academicExams.toArray(),
      db.academicStudySessions.toArray(),
      db.academicResources.toArray(),
      db.careerNotes.toArray(),
      db.careerNoteCategories.orderBy('sortOrder').toArray(),
    ]);

    return {
      profile: profileRow ?? EMPTY_CAREER_PROFILE,
      goals,
      skills,
      skillCategories,
      courses,
      certifications,
      projects,
      networking,
      milestones,
      applications,
      recruitmentStages,
      academicProfiles,
      exams,
      studySessions,
      resources,
      notes,
      noteCategories,
    };
  },

  async loadCrossLinks(): Promise<CareerCrossLinks> {
    const [gRows, tRows, sRows] = await Promise.all([
      db.goals.toArray(),
      db.tasks.toArray(),
      db.incomeSources.toArray(),
    ]);
    return {
      annualGoals: gRows
        .filter((g) => !g.archivedAt)
        .sort((a, b) => b.year - a.year || a.title.localeCompare(b.title))
        .map((g) => ({ id: g.id, title: g.title, year: g.year })),
      tasks: tRows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
      incomeSources: sRows
        .filter((s) => s.status === 'active')
        .map((s) => ({ id: s.id, name: s.name })),
    };
  },

  // --- Shared task creation helper (never duplicates tasks) ---
  async createSharedTask(input: {
    title: string;
    dueDate: string | null;
    priority?: GoalPriority;
    goalId?: string | null;
  }): Promise<TaskItem> {
    const now = new Date().toISOString();
    const task: TaskItem = {
      id: makeCareerId('task'),
      title: input.title.trim(),
      description: '',
      goalId: input.goalId || null,
      objectiveId: null,
      dueDate: input.dueDate || null,
      priority: input.priority ?? 'medium',
      weight: 1,
      completed: false,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    await db.tasks.put(task);
    return task;
  },

  async toggleTask(taskId: string, completed: boolean): Promise<void> {
    const now = new Date().toISOString();
    await db.tasks.update(taskId, {
      completed,
      completedAt: completed ? now : null,
      updatedAt: now,
    });
  },

  // --- Taxonomies ---
  createSkillCategory: (name: string) =>
    createTaxonomyItem('careerSkillCategories', 'cscat', name),
  renameSkillCategory: (id: string, name: string) =>
    db.careerSkillCategories.update(id, { name: name.trim() }),
  async deleteSkillCategory(id: string) {
    await db.transaction('rw', [db.careerSkillCategories, db.careerSkills], async () => {
      await db.careerSkillCategories.delete(id);
      await db.careerSkills.where('categoryId').equals(id).modify({ categoryId: null });
    });
  },

  createRecruitmentStage: (name: string) =>
    createTaxonomyItem('careerRecruitmentStages', 'crstg', name),
  renameRecruitmentStage: (id: string, name: string) =>
    db.careerRecruitmentStages.update(id, { name: name.trim() }),
  deleteRecruitmentStage: (id: string) => db.careerRecruitmentStages.delete(id),

  createNoteCategory: (name: string) =>
    createTaxonomyItem('careerNoteCategories', 'cncat', name),
  renameNoteCategory: (id: string, name: string) =>
    db.careerNoteCategories.update(id, { name: name.trim() }),
  async deleteNoteCategory(id: string) {
    await db.transaction('rw', [db.careerNoteCategories, db.careerNotes], async () => {
      await db.careerNoteCategories.delete(id);
      await db.careerNotes.where('categoryId').equals(id).modify({ categoryId: null });
    });
  },

  // --- Career Profile ---
  async saveProfile(profile: Omit<CareerProfile, 'id' | 'updatedAt'>) {
    await db.careerProfile.put({
      ...profile,
      id: 'default',
      updatedAt: new Date().toISOString(),
    });
  },

  // --- Generic record savers/deleters ---
  async putGoal(item: CareerGoal) {
    await db.careerGoals.put({ ...item, updatedAt: new Date().toISOString() });
  },
  deleteGoal: (id: string) => db.careerGoals.delete(id),

  async putSkill(item: CareerSkill) {
    await db.careerSkills.put({ ...item, updatedAt: new Date().toISOString() });
  },
  deleteSkill: (id: string) => db.careerSkills.delete(id),

  async putCourse(item: CareerCourse) {
    await db.careerCourses.put({ ...item, updatedAt: new Date().toISOString() });
  },
  deleteCourse: (id: string) => db.careerCourses.delete(id),

  async putCertification(item: CareerCertification) {
    await db.careerCertifications.put({ ...item, updatedAt: new Date().toISOString() });
  },
  deleteCertification: (id: string) => db.careerCertifications.delete(id),

  async putProject(item: CareerProject) {
    await db.careerProjects.put({ ...item, updatedAt: new Date().toISOString() });
  },
  deleteProject: (id: string) => db.careerProjects.delete(id),

  async putNetworking(item: CareerNetworkingActivity) {
    await db.careerNetworking.put({ ...item, updatedAt: new Date().toISOString() });
  },
  deleteNetworking: (id: string) => db.careerNetworking.delete(id),

  async putMilestone(item: CareerMilestone) {
    await db.careerMilestones.put({ ...item, updatedAt: new Date().toISOString() });
  },
  deleteMilestone: (id: string) => db.careerMilestones.delete(id),

  async putApplication(item: JobApplication) {
    await db.jobApplications.put({ ...item, updatedAt: new Date().toISOString() });
  },
  deleteApplication: (id: string) => db.jobApplications.delete(id),

  async putAcademicProfile(item: AcademicProfile) {
    await db.academicProfiles.put({ ...item, updatedAt: new Date().toISOString() });
  },
  deleteAcademicProfile: (id: string) => db.academicProfiles.delete(id),

  async putExam(item: AcademicExam) {
    await db.academicExams.put({ ...item, updatedAt: new Date().toISOString() });
  },
  async deleteExam(id: string) {
    await db.transaction(
      'rw',
      [db.academicExams, db.academicStudySessions, db.academicResources],
      async () => {
        await db.academicStudySessions.where('examId').equals(id).modify({ examId: null });
        await db.academicResources.where('examId').equals(id).modify({ examId: null });
        await db.academicExams.delete(id);
      },
    );
  },

  async putStudySession(item: StudySession) {
    await db.academicStudySessions.put({ ...item, updatedAt: new Date().toISOString() });
  },
  deleteStudySession: (id: string) => db.academicStudySessions.delete(id),

  async putResource(item: AcademicResource) {
    await db.academicResources.put({ ...item, updatedAt: new Date().toISOString() });
  },
  deleteResource: (id: string) => db.academicResources.delete(id),

  async putNote(item: CareerNote) {
    await db.careerNotes.put({ ...item, updatedAt: new Date().toISOString() });
  },
  deleteNote: (id: string) => db.careerNotes.delete(id),
};