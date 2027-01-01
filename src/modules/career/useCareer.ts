import { useCallback, useEffect, useState } from 'react';
import {
  careerRepository,
  EMPTY_CAREER_PROFILE,
  type CareerSnapshot,
} from './repository';
import { useSyncRefresh } from '@/sync/events';

const CAREER_SYNC_TABLES = [
  'careerProfile',
  'careerGoals',
  'careerSkills',
  'careerSkillCategories',
  'careerCourses',
  'careerCertifications',
  'careerProjects',
  'careerNetworking',
  'careerMilestones',
  'jobApplications',
  'careerRecruitmentStages',
  'academicProfiles',
  'academicExams',
  'academicStudySessions',
  'academicResources',
  'careerNotes',
  'careerNoteCategories',
] as const;

const EMPTY_SNAPSHOT: CareerSnapshot = {
  profile: EMPTY_CAREER_PROFILE,
  goals: [],
  skills: [],
  skillCategories: [],
  courses: [],
  certifications: [],
  projects: [],
  networking: [],
  milestones: [],
  applications: [],
  recruitmentStages: [],
  academicProfiles: [],
  exams: [],
  studySessions: [],
  resources: [],
  notes: [],
  noteCategories: [],
};

export function useCareer() {
  const [snapshot, setSnapshot] = useState<CareerSnapshot>(EMPTY_SNAPSHOT);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const next = await careerRepository.loadSnapshot();
      setSnapshot(next);
    } catch {
      setError('Unable to load Career & Academics data from local storage.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useSyncRefresh(CAREER_SYNC_TABLES, refresh);

  return { snapshot, loading, error, refresh };
}