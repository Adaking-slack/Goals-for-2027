import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Archive,
  Award,
  BookOpen,
  Compass,
  ExternalLink,
  Flag,
  FolderGit2,
  Pencil,
  Plus,
  Save,
  Sparkles,
  Tags,
  Trash2,
  Users,
} from 'lucide-react';
import { ConfirmDialog } from '@/modules/content/components/ConfirmDialog';
import { ModalShell } from '@/modules/content/components/ModalShell';
import { TaxonomyManagerModal } from '@/modules/content/components/TaxonomyManagerModal';
import {
  CAREER_GOAL_STATUS_LABELS,
  CAREER_PRIORITY_LABELS,
  CERTIFICATION_STATUS_LABELS,
  COURSE_STATUS_LABELS,
  NETWORKING_TYPES,
  PROJECT_STATUS_LABELS,
  SKILL_LEARNING_LABELS,
  SKILL_PROFICIENCY_LABELS,
  SKILL_PROFICIENCY_SCORE,
} from '../constants';
import {
  careerRepository,
  makeCareerId,
  todayCareerIso,
  type CareerCrossLinks,
} from '../repository';
import { useCareer } from '../useCareer';
import type {
  CareerCertification,
  CareerCourse,
  CareerGoal,
  CareerGoalStatus,
  CareerMilestone,
  CareerNetworkingActivity,
  CareerPriority,
  CareerProject,
  CareerSkill,
  CertificationStatus,
  CourseStatus,
  ProjectStatus,
  SkillLearningStatus,
  SkillProficiency,
} from '../types';

type DevTab =
  | 'profile'
  | 'goals'
  | 'skills'
  | 'courses'
  | 'certifications'
  | 'projects'
  | 'networking'
  | 'milestones';

const DEV_TABS: Array<{ id: DevTab; label: string; icon: typeof Compass }> = [
  { id: 'profile', label: 'Profile', icon: Compass },
  { id: 'goals', label: 'Goals', icon: Flag },
  { id: 'skills', label: 'Skills', icon: Sparkles },
  { id: 'courses', label: 'Courses', icon: BookOpen },
  { id: 'certifications', label: 'Certifications', icon: Award },
  { id: 'projects', label: 'Portfolio', icon: FolderGit2 },
  { id: 'networking', label: 'Networking', icon: Users },
  { id: 'milestones', label: 'Milestones', icon: Flag },
];

type GenericModalState =
  | null
  | { kind: 'goal'; item: CareerGoal | null }
  | { kind: 'skill'; item: CareerSkill | null }
  | { kind: 'course'; item: CareerCourse | null }
  | { kind: 'certification'; item: CareerCertification | null }
  | { kind: 'project'; item: CareerProject | null }
  | { kind: 'networking'; item: CareerNetworkingActivity | null }
  | { kind: 'milestone'; item: CareerMilestone | null };

const inputCls =
  'min-h-10 w-full rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary placeholder:text-text-muted sm:text-sm';
const areaCls =
  'w-full rounded-xl border border-border-strong bg-surface px-3 py-2 text-base text-text-primary placeholder:text-text-muted sm:text-sm';

export function ProfessionalDevelopmentPage() {
  const { snapshot, loading, error, refresh } = useCareer();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab = (searchParams.get('tab') as DevTab) || 'profile';
  const [activeTab, setActiveTab] = useState<DevTab>(
    DEV_TABS.some((t) => t.id === initialTab) ? initialTab : 'profile',
  );
  const [crossLinks, setCrossLinks] = useState<CareerCrossLinks>({
    annualGoals: [],
    tasks: [],
    incomeSources: [],
  });

  // Profile state
  const [profileForm, setProfileForm] = useState(snapshot.profile);
  const [profileSaved, setProfileSaved] = useState(false);

  // Modal & form states
  const [modal, setModal] = useState<GenericModalState>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [skillCatsOpen, setSkillCatsOpen] = useState(false);
  const [skillCatFilter, setSkillCatFilter] = useState('');
  const [pendingDelete, setPendingDelete] = useState<{
    label: string;
    run: () => Promise<void>;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void careerRepository
      .loadCrossLinks()
      .then(setCrossLinks)
      .catch(() => {
        // Non-fatal
      });
  }, []);

  useEffect(() => {
    setProfileForm(snapshot.profile);
  }, [snapshot.profile]);

  const skillCatById = useMemo(
    () => new Map(snapshot.skillCategories.map((c) => [c.id, c.name])),
    [snapshot.skillCategories],
  );
  const annualGoalById = useMemo(
    () => new Map(crossLinks.annualGoals.map((g) => [g.id, g.title])),
    [crossLinks.annualGoals],
  );

  const openModal = (state: NonNullable<GenericModalState>) => {
    const today = todayCareerIso();
    switch (state.kind) {
      case 'goal': {
        const g = state.item;
        setForm({
          title: g?.title ?? '',
          description: g?.description ?? '',
          reason: g?.reason ?? '',
          expectedOutcome: g?.expectedOutcome ?? '',
          targetDate: g?.targetDate ?? '',
          priority: g?.priority ?? 'medium',
          status: g?.status ?? 'not_started',
          linkedAnnualGoalId: g?.linkedAnnualGoalId ?? '',
          notes: g?.notes ?? '',
        });
        break;
      }
      case 'skill': {
        const s = state.item;
        setForm({
          name: s?.name ?? '',
          categoryId: s?.categoryId ?? snapshot.skillCategories[0]?.id ?? '',
          description: s?.description ?? '',
          currentLevel: s?.currentLevel ?? 'beginner',
          targetLevel: s?.targetLevel ?? 'intermediate',
          learningStatus: s?.learningStatus ?? 'developing',
          resource: s?.resource ?? '',
          evidenceProjects: s?.evidenceProjects ?? '',
          notes: s?.notes ?? '',
        });
        break;
      }
      case 'course': {
        const c = state.item;
        setForm({
          name: c?.name ?? '',
          provider: c?.provider ?? '',
          description: c?.description ?? '',
          category: c?.category ?? '',
          startDate: c?.startDate ?? '',
          expectedCompletionDate: c?.expectedCompletionDate ?? '',
          actualCompletionDate: c?.actualCompletionDate ?? '',
          url: c?.url ?? '',
          cost: c?.cost ?? '',
          status: c?.status ?? 'not_started',
          linkedGoalId: c?.linkedGoalId ?? '',
          certificateLink: c?.certificateLink ?? '',
          notes: c?.notes ?? '',
        });
        break;
      }
      case 'certification': {
        const c = state.item;
        setForm({
          name: c?.name ?? '',
          awardingBody: c?.awardingBody ?? '',
          category: c?.category ?? '',
          description: c?.description ?? '',
          registrationStatus: c?.registrationStatus ?? 'not_registered',
          registrationDate: c?.registrationDate ?? '',
          examDate: c?.examDate ?? '',
          expectedCompletionDate: c?.expectedCompletionDate ?? '',
          actualCompletionDate: c?.actualCompletionDate ?? '',
          expirationDate: c?.expirationDate ?? '',
          status: c?.status ?? 'planned',
          materials: c?.materials ?? '',
          linkedGoalId: c?.linkedGoalId ?? '',
          certificateUrl: c?.certificateUrl ?? '',
          notes: c?.notes ?? '',
        });
        break;
      }
      case 'project': {
        const p = state.item;
        setForm({
          title: p?.title ?? '',
          description: p?.description ?? '',
          category: p?.category ?? '',
          skillsDemonstrated: p?.skillsDemonstrated ?? '',
          toolsUsed: p?.toolsUsed ?? '',
          startDate: p?.startDate ?? '',
          completionDate: p?.completionDate ?? '',
          status: p?.status ?? 'in_progress',
          url: p?.url ?? '',
          keyOutcomes: p?.keyOutcomes ?? '',
          lessonsLearned: p?.lessonsLearned ?? '',
          linkedGoalId: p?.linkedGoalId ?? '',
        });
        break;
      }
      case 'networking': {
        const n = state.item;
        setForm({
          title: n?.title ?? '',
          personOrOrg: n?.personOrOrg ?? '',
          activityType: n?.activityType ?? NETWORKING_TYPES[0],
          date: n?.date ?? today,
          description: n?.description ?? '',
          followUpDate: n?.followUpDate ?? '',
          followUpStatus: n?.followUpStatus ?? 'none',
          linkedGoalId: n?.linkedGoalId ?? '',
          notes: n?.notes ?? '',
        });
        break;
      }
      case 'milestone': {
        const m = state.item;
        setForm({
          title: m?.title ?? '',
          description: m?.description ?? '',
          targetDate: m?.targetDate ?? '',
          completedDate: m?.completedDate ?? '',
          status: m?.status ?? 'planned',
          linkedGoalId: m?.linkedGoalId ?? '',
          notes: m?.notes ?? '',
        });
        break;
      }
    }
    setModal(state);
  };

  useEffect(() => {
    const t = searchParams.get('tab') as DevTab | null;
    if (t && DEV_TABS.some((d) => d.id === t)) {
      setActiveTab(t);
    }
    if (searchParams.get('new') === '1' && t && t !== 'profile') {
      const kindMap: Record<Exclude<DevTab, 'profile'>, NonNullable<GenericModalState>['kind']> = {
        goals: 'goal',
        skills: 'skill',
        courses: 'course',
        certifications: 'certification',
        projects: 'project',
        networking: 'networking',
        milestones: 'milestone',
      };
      openModal({ kind: kindMap[t], item: null } as NonNullable<GenericModalState>);
      const next = new URLSearchParams(searchParams);
      next.delete('new');
      setSearchParams(next, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await careerRepository.saveProfile({
        currentTitle: profileForm.currentTitle,
        currentField: profileForm.currentField,
        careerInterests: profileForm.careerInterests,
        targetRoles: profileForm.targetRoles,
        industriesOfInterest: profileForm.industriesOfInterest,
        shortTermObjectives: profileForm.shortTermObjectives,
        longTermAspirations: profileForm.longTermAspirations,
        strengths: profileForm.strengths,
        areasToImprove: profileForm.areasToImprove,
        notes: profileForm.notes,
      });
      await refresh();
      setProfileSaved(true);
      setTimeout(() => setProfileSaved(false), 2000);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveModal = async (e: FormEvent) => {
    e.preventDefault();
    if (!modal) return;
    const now = new Date().toISOString();
    setBusy(true);
    try {
      switch (modal.kind) {
        case 'goal': {
          if (!form.title?.trim()) return;
          const prev = modal.item;
          await careerRepository.putGoal({
            id: prev?.id ?? makeCareerId('cgoal'),
            title: form.title.trim(),
            description: form.description ?? '',
            reason: form.reason ?? '',
            expectedOutcome: form.expectedOutcome ?? '',
            targetDate: form.targetDate || null,
            priority: (form.priority as CareerPriority) ?? 'medium',
            status: (form.status as CareerGoalStatus) ?? 'not_started',
            linkedAnnualGoalId: form.linkedAnnualGoalId || null,
            linkedSkillIds: prev?.linkedSkillIds ?? [],
            linkedTaskIds: prev?.linkedTaskIds ?? [],
            notes: form.notes ?? '',
            archivedAt: form.status === 'archived' ? prev?.archivedAt ?? now : null,
            createdAt: prev?.createdAt ?? now,
            updatedAt: now,
          });
          break;
        }
        case 'skill': {
          if (!form.name?.trim()) return;
          const prev = modal.item;
          await careerRepository.putSkill({
            id: prev?.id ?? makeCareerId('cskl'),
            name: form.name.trim(),
            categoryId: form.categoryId || null,
            description: form.description ?? '',
            currentLevel: (form.currentLevel as SkillProficiency) ?? 'beginner',
            targetLevel: (form.targetLevel as SkillProficiency) ?? 'intermediate',
            learningStatus: (form.learningStatus as SkillLearningStatus) ?? 'developing',
            resource: form.resource ?? '',
            evidenceProjects: form.evidenceProjects ?? '',
            notes: form.notes ?? '',
            createdAt: prev?.createdAt ?? now,
            updatedAt: now,
          });
          break;
        }
        case 'course': {
          if (!form.name?.trim()) return;
          const prev = modal.item;
          await careerRepository.putCourse({
            id: prev?.id ?? makeCareerId('ccrs'),
            name: form.name.trim(),
            provider: form.provider ?? '',
            description: form.description ?? '',
            category: form.category ?? '',
            startDate: form.startDate || null,
            expectedCompletionDate: form.expectedCompletionDate || null,
            actualCompletionDate: form.actualCompletionDate || null,
            url: form.url ?? '',
            cost: form.cost ?? '',
            status: (form.status as CourseStatus) ?? 'not_started',
            linkedSkillIds: prev?.linkedSkillIds ?? [],
            linkedGoalId: form.linkedGoalId || null,
            linkedTaskIds: prev?.linkedTaskIds ?? [],
            certificateLink: form.certificateLink ?? '',
            notes: form.notes ?? '',
            createdAt: prev?.createdAt ?? now,
            updatedAt: now,
          });
          break;
        }
        case 'certification': {
          if (!form.name?.trim()) return;
          const prev = modal.item;
          await careerRepository.putCertification({
            id: prev?.id ?? makeCareerId('ccert'),
            name: form.name.trim(),
            awardingBody: form.awardingBody ?? '',
            category: form.category ?? '',
            description: form.description ?? '',
            registrationStatus:
              (form.registrationStatus as CareerCertification['registrationStatus']) ??
              'not_registered',
            registrationDate: form.registrationDate || null,
            examDate: form.examDate || null,
            expectedCompletionDate: form.expectedCompletionDate || null,
            actualCompletionDate: form.actualCompletionDate || null,
            expirationDate: form.expirationDate || null,
            status: (form.status as CertificationStatus) ?? 'planned',
            materials: form.materials ?? '',
            linkedSkillIds: prev?.linkedSkillIds ?? [],
            linkedGoalId: form.linkedGoalId || null,
            certificateUrl: form.certificateUrl ?? '',
            notes: form.notes ?? '',
            createdAt: prev?.createdAt ?? now,
            updatedAt: now,
          });
          break;
        }
        case 'project': {
          if (!form.title?.trim()) return;
          const prev = modal.item;
          await careerRepository.putProject({
            id: prev?.id ?? makeCareerId('cprj'),
            title: form.title.trim(),
            description: form.description ?? '',
            category: form.category ?? '',
            skillsDemonstrated: form.skillsDemonstrated ?? '',
            toolsUsed: form.toolsUsed ?? '',
            startDate: form.startDate || null,
            completionDate: form.completionDate || null,
            status: (form.status as ProjectStatus) ?? 'in_progress',
            url: form.url ?? '',
            keyOutcomes: form.keyOutcomes ?? '',
            lessonsLearned: form.lessonsLearned ?? '',
            linkedSkillIds: prev?.linkedSkillIds ?? [],
            linkedGoalId: form.linkedGoalId || null,
            createdAt: prev?.createdAt ?? now,
            updatedAt: now,
          });
          break;
        }
        case 'networking': {
          if (!form.title?.trim()) return;
          const prev = modal.item;
          await careerRepository.putNetworking({
            id: prev?.id ?? makeCareerId('cnet'),
            title: form.title.trim(),
            personOrOrg: form.personOrOrg ?? '',
            activityType: form.activityType ?? 'Other',
            date: form.date || todayCareerIso(),
            description: form.description ?? '',
            followUpDate: form.followUpDate || null,
            followUpStatus:
              (form.followUpStatus as CareerNetworkingActivity['followUpStatus']) ?? 'none',
            linkedGoalId: form.linkedGoalId || null,
            notes: form.notes ?? '',
            createdAt: prev?.createdAt ?? now,
            updatedAt: now,
          });
          break;
        }
        case 'milestone': {
          if (!form.title?.trim()) return;
          const prev = modal.item;
          await careerRepository.putMilestone({
            id: prev?.id ?? makeCareerId('cmil'),
            title: form.title.trim(),
            description: form.description ?? '',
            targetDate: form.targetDate || null,
            completedDate: form.completedDate || null,
            status: (form.status as CareerMilestone['status']) ?? 'planned',
            linkedGoalId: form.linkedGoalId || null,
            notes: form.notes ?? '',
            createdAt: prev?.createdAt ?? now,
            updatedAt: now,
          });
          break;
        }
      }
      setModal(null);
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  const setField = (k: string, v: string) => setForm((prev) => ({ ...prev, [k]: v }));

  const filteredSkills = skillCatFilter
    ? snapshot.skills.filter((s) => s.categoryId === skillCatFilter)
    : snapshot.skills;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <header className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:p-7">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-accent-text shadow-[inset_0_1px_0_rgba(255,255,255,0.78)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]">
              <Compass className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="text-balance text-2xl font-semibold tracking-tight text-text-primary sm:text-3xl">
                Professional Career Development
              </h1>
              <p className="text-pretty max-w-[65ch] text-sm leading-relaxed text-text-secondary sm:text-base">
                Document your direction, build skills, track courses, certifications, portfolio
                evidence, networking follow-ups, and career milestones.
              </p>
            </div>
          </div>

          {activeTab !== 'profile' ? (
            <button
              type="button"
              onClick={() => {
                const map: Record<Exclude<DevTab, 'profile'>, NonNullable<GenericModalState>['kind']> = {
                  goals: 'goal',
                  skills: 'skill',
                  courses: 'course',
                  certifications: 'certification',
                  projects: 'project',
                  networking: 'networking',
                  milestones: 'milestone',
                };
                openModal({ kind: map[activeTab], item: null } as NonNullable<GenericModalState>);
              }}
              className="pressable inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 self-start rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover lg:self-auto"
            >
              <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              Add {activeTab === 'projects' ? 'project' : activeTab.replace(/s$/, '')}
            </button>
          ) : null}
        </div>
      </header>

      {/* Internal Section Tabs */}
      <nav
        aria-label="Career development sections"
        className="card-surface flex gap-1 overflow-x-auto rounded-2xl p-1.5"
      >
        {DEV_TABS.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setActiveTab(t.id);
                setSearchParams({ tab: t.id }, { replace: true });
              }}
              className={`pressable inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap ${
                active ? 'bg-accent-soft text-accent-text' : 'text-text-secondary hover:bg-subtle hover:text-text-primary'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {t.label}
            </button>
          );
        })}
      </nav>

      {error ? (
        <div role="alert" className="card-surface flex items-center gap-2 rounded-2xl bg-danger-bg p-4 text-sm text-danger-text">
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="card-surface rounded-3xl p-6 text-sm text-text-secondary">Loading…</div>
      ) : activeTab === 'profile' ? (
        <form onSubmit={(e) => void handleSaveProfile(e)} className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-text-primary">Career profile & direction</h2>
              <p className="text-xs text-text-secondary">
                Update this anytime as your interests and target roles evolve.
              </p>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="pressable inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60"
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              {profileSaved ? 'Saved' : 'Save profile'}
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-xs font-semibold text-text-secondary">
              <span>Current professional title / role</span>
              <input
                type="text"
                value={profileForm.currentTitle}
                onChange={(e) => setProfileForm((p) => ({ ...p, currentTitle: e.target.value }))}
                placeholder="e.g., Accountant, Junior Designer"
                className={inputCls}
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-semibold text-text-secondary">
              <span>Current career field</span>
              <input
                type="text"
                value={profileForm.currentField}
                onChange={(e) => setProfileForm((p) => ({ ...p, currentField: e.target.value }))}
                placeholder="e.g., Finance, Product Design"
                className={inputCls}
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-semibold text-text-secondary">
              <span>Target roles</span>
              <input
                type="text"
                value={profileForm.targetRoles}
                onChange={(e) => setProfileForm((p) => ({ ...p, targetRoles: e.target.value }))}
                placeholder="e.g., Business Strategy Analyst"
                className={inputCls}
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-semibold text-text-secondary">
              <span>Industries of interest</span>
              <input
                type="text"
                value={profileForm.industriesOfInterest}
                onChange={(e) =>
                  setProfileForm((p) => ({ ...p, industriesOfInterest: e.target.value }))
                }
                placeholder="e.g., Fintech, Consulting, Tech"
                className={inputCls}
              />
            </label>
          </div>

          {[
            { key: 'careerInterests', label: 'Career interests', placeholder: 'What kinds of work excite you?' },
            { key: 'shortTermObjectives', label: 'Short-term career objectives (6–12 months)', placeholder: 'Key steps for this year…' },
            { key: 'longTermAspirations', label: 'Long-term aspirations (3–5+ years)', placeholder: 'Where do you want to grow?' },
            { key: 'strengths', label: 'Professional strengths', placeholder: 'What do you do consistently well?' },
            { key: 'areasToImprove', label: 'Areas to improve', placeholder: 'Skills or habits to strengthen…' },
            { key: 'notes', label: 'Additional career notes & transition log', placeholder: 'Reflections, pivot notes…' },
          ].map((f) => (
            <label key={f.key} className="flex flex-col gap-1 text-xs font-semibold text-text-secondary">
              <span>{f.label}</span>
              <textarea
                rows={2}
                value={String(profileForm[f.key as keyof typeof profileForm] ?? '')}
                onChange={(e) => setProfileForm((p) => ({ ...p, [f.key]: e.target.value }))}
                placeholder={f.placeholder}
                className={areaCls}
              />
            </label>
          ))}
        </form>
      ) : activeTab === 'goals' ? (
        <section className="flex flex-col gap-3">
          {snapshot.goals.length === 0 ? (
            <div className="card-surface rounded-3xl p-8 text-center text-sm text-text-secondary">
              No career development goals yet. Click &ldquo;Add goal&rdquo; above to create one.
            </div>
          ) : (
            <ul className="grid gap-4 md:grid-cols-2">
              {snapshot.goals.map((g) => (
                <li key={g.id} className="card-surface flex flex-col justify-between gap-3 rounded-3xl p-5">
                  <div className="flex flex-col gap-2">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-base font-semibold text-text-primary">{g.title}</h3>
                      <span className="shrink-0 rounded-full bg-accent-soft px-2.5 py-0.5 text-[10px] font-semibold text-accent-text">
                        {CAREER_GOAL_STATUS_LABELS[g.status]}
                      </span>
                    </div>
                    {g.description ? <p className="text-xs text-text-secondary">{g.description}</p> : null}
                    <p className="text-xs text-text-muted">
                      Priority: <strong className="text-text-primary">{CAREER_PRIORITY_LABELS[g.priority]}</strong>
                      {g.targetDate ? ` · Target ${g.targetDate}` : ''}
                    </p>
                    {g.linkedAnnualGoalId && annualGoalById.get(g.linkedAnnualGoalId) ? (
                      <Link
                        to={`/goals/${encodeURIComponent(g.linkedAnnualGoalId)}`}
                        className="inline-flex w-fit items-center gap-1 rounded-lg bg-subtle px-2.5 py-1 text-[11px] font-semibold text-accent-text hover:underline"
                      >
                        Annual Goal: {annualGoalById.get(g.linkedAnnualGoalId)}
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </Link>
                    ) : null}
                  </div>
                  <div className="flex items-center justify-end gap-1 border-t border-border-subtle pt-3">
                    <button
                      type="button"
                      onClick={() => openModal({ kind: 'goal', item: g })}
                      aria-label={`Edit ${g.title}`}
                      className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-subtle hover:text-text-primary"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void careerRepository
                          .putGoal({
                            ...g,
                            status: g.status === 'archived' ? 'in_progress' : 'archived',
                            archivedAt: g.status === 'archived' ? null : new Date().toISOString(),
                          })
                          .then(refresh)
                      }
                      aria-label="Toggle archive"
                      className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-subtle hover:text-text-primary"
                    >
                      <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPendingDelete({
                          label: g.title,
                          run: async () => {
                            await careerRepository.deleteGoal(g.id);
                          },
                        })
                      }
                      aria-label={`Delete ${g.title}`}
                      className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-danger-bg hover:text-danger-text"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : activeTab === 'skills' ? (
        <section className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <select
              aria-label="Filter skills by category"
              value={skillCatFilter}
              onChange={(e) => setSkillCatFilter(e.target.value)}
              className="min-h-9 rounded-xl border border-border-subtle bg-surface px-3 text-base text-text-primary sm:text-xs"
            >
              <option value="">All categories</option>
              {snapshot.skillCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setSkillCatsOpen(true)}
              className="pressable inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-border-strong bg-subtle px-3 text-xs font-semibold text-text-primary hover:bg-accent-soft"
            >
              <Tags className="h-3.5 w-3.5" aria-hidden="true" />
              Categories
            </button>
          </div>

          {filteredSkills.length === 0 ? (
            <div className="card-surface rounded-3xl p-8 text-center text-sm text-text-secondary">
              No skills added yet. Track your current, developing, and target skills here.
            </div>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filteredSkills.map((s) => {
                const curPct = SKILL_PROFICIENCY_SCORE[s.currentLevel];
                const tgtPct = SKILL_PROFICIENCY_SCORE[s.targetLevel];
                return (
                  <li key={s.id} className="card-surface flex flex-col justify-between gap-3 rounded-3xl p-5">
                    <div className="flex flex-col gap-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-semibold text-text-primary">{s.name}</h3>
                          <p className="text-[11px] text-text-muted">
                            {(s.categoryId && skillCatById.get(s.categoryId)) || 'Uncategorized'}
                          </p>
                        </div>
                        <span className="shrink-0 rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-semibold text-accent-text">
                          {SKILL_LEARNING_LABELS[s.learningStatus]}
                        </span>
                      </div>

                      <div className="flex flex-col gap-1 text-[11px]">
                        <div className="flex justify-between">
                          <span className="text-text-secondary">{SKILL_PROFICIENCY_LABELS[s.currentLevel]}</span>
                          <span className="text-text-muted">Target: {SKILL_PROFICIENCY_LABELS[s.targetLevel]}</span>
                        </div>
                        <div className="relative h-2 overflow-hidden rounded-full bg-subtle">
                          <div
                            className="absolute inset-y-0 start-0 rounded-full bg-border-strong"
                            style={{ width: `${tgtPct}%` }}
                          />
                          <div
                            className="absolute inset-y-0 start-0 rounded-full bg-accent"
                            style={{ width: `${curPct}%` }}
                          />
                        </div>
                      </div>

                      {s.evidenceProjects ? (
                        <p className="text-[11px] text-text-secondary">
                          <strong>Evidence:</strong> {s.evidenceProjects}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex justify-end gap-1 border-t border-border-subtle pt-2.5">
                      <button
                        type="button"
                        onClick={() => openModal({ kind: 'skill', item: s })}
                        className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-subtle"
                        aria-label={`Edit ${s.name}`}
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPendingDelete({
                            label: s.name,
                            run: async () => {
                              await careerRepository.deleteSkill(s.id);
                            },
                          })
                        }
                        className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-danger-bg hover:text-danger-text"
                        aria-label={`Delete ${s.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      ) : activeTab === 'courses' ? (
        <section>
          {snapshot.courses.length === 0 ? (
            <div className="card-surface rounded-3xl p-8 text-center text-sm text-text-secondary">
              No courses or workshops logged yet.
            </div>
          ) : (
            <ul className="grid gap-4 md:grid-cols-2">
              {snapshot.courses.map((c) => (
                <li key={c.id} className="card-surface flex flex-col justify-between gap-3 rounded-3xl p-5">
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-semibold text-text-primary">{c.name}</h3>
                        <p className="text-xs text-text-secondary">
                          {c.provider || 'Provider not set'}
                          {c.cost ? ` · ${c.cost}` : ''}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-accent-soft px-2.5 py-0.5 text-[10px] font-semibold text-accent-text">
                        {COURSE_STATUS_LABELS[c.status]}
                      </span>
                    </div>
                    {c.description ? <p className="text-xs text-text-secondary">{c.description}</p> : null}
                    <p className="tabular-nums text-[11px] text-text-muted">
                      {c.startDate ? `Start: ${c.startDate}` : ''}
                      {c.expectedCompletionDate ? ` · Due: ${c.expectedCompletionDate}` : ''}
                      {c.actualCompletionDate ? ` · Completed: ${c.actualCompletionDate}` : ''}
                    </p>
                    {c.url ? (
                      <a
                        href={c.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex w-fit items-center gap-1 text-xs font-semibold text-accent-text hover:underline"
                      >
                        Open course <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    ) : null}
                  </div>
                  <div className="flex justify-end gap-1 border-t border-border-subtle pt-2.5">
                    <button
                      type="button"
                      onClick={() => openModal({ kind: 'course', item: c })}
                      aria-label={`Edit ${c.name}`}
                      className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-subtle"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPendingDelete({
                          label: c.name,
                          run: async () => {
                            await careerRepository.deleteCourse(c.id);
                          },
                        })
                      }
                      aria-label={`Delete ${c.name}`}
                      className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-danger-bg hover:text-danger-text"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : activeTab === 'certifications' ? (
        <section>
          {snapshot.certifications.length === 0 ? (
            <div className="card-surface rounded-3xl p-8 text-center text-sm text-text-secondary">
              No certifications or professional qualifications added yet.
            </div>
          ) : (
            <ul className="grid gap-4 md:grid-cols-2">
              {snapshot.certifications.map((c) => (
                <li key={c.id} className="card-surface flex flex-col justify-between gap-3 rounded-3xl p-5">
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-semibold text-text-primary">{c.name}</h3>
                        <p className="text-xs text-text-secondary">
                          {c.awardingBody || 'Awarding body not set'}
                          {c.category ? ` · ${c.category}` : ''}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-accent-soft px-2.5 py-0.5 text-[10px] font-semibold text-accent-text">
                        {CERTIFICATION_STATUS_LABELS[c.status]}
                      </span>
                    </div>
                    <p className="tabular-nums text-[11px] text-text-muted">
                      {c.examDate ? `Exam: ${c.examDate}` : ''}
                      {c.expirationDate ? ` · Renews/Expires: ${c.expirationDate}` : ''}
                    </p>
                    {c.certificateUrl ? (
                      <a
                        href={c.certificateUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex w-fit items-center gap-1 text-xs font-semibold text-accent-text hover:underline"
                      >
                        Certificate link <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    ) : null}
                  </div>
                  <div className="flex justify-end gap-1 border-t border-border-subtle pt-2.5">
                    <button
                      type="button"
                      onClick={() => openModal({ kind: 'certification', item: c })}
                      aria-label={`Edit ${c.name}`}
                      className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-subtle"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPendingDelete({
                          label: c.name,
                          run: async () => {
                            await careerRepository.deleteCertification(c.id);
                          },
                        })
                      }
                      aria-label={`Delete ${c.name}`}
                      className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-danger-bg hover:text-danger-text"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : activeTab === 'projects' ? (
        <section>
          {snapshot.projects.length === 0 ? (
            <div className="card-surface rounded-3xl p-8 text-center text-sm text-text-secondary">
              No portfolio projects logged yet. Document case studies, analysis, and creative work here.
            </div>
          ) : (
            <ul className="grid gap-4 md:grid-cols-2">
              {snapshot.projects.map((p) => (
                <li key={p.id} className="card-surface flex flex-col justify-between gap-3 rounded-3xl p-5">
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-base font-semibold text-text-primary">{p.title}</h3>
                      <span className="shrink-0 rounded-full bg-accent-soft px-2.5 py-0.5 text-[10px] font-semibold text-accent-text">
                        {PROJECT_STATUS_LABELS[p.status]}
                      </span>
                    </div>
                    {p.description ? <p className="text-xs text-text-secondary">{p.description}</p> : null}
                    {p.skillsDemonstrated ? (
                      <p className="text-[11px] text-text-muted">Skills: {p.skillsDemonstrated}</p>
                    ) : null}
                    {p.url ? (
                      <a
                        href={p.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex w-fit items-center gap-1 text-xs font-semibold text-accent-text hover:underline"
                      >
                        View project <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    ) : null}
                  </div>
                  <div className="flex justify-end gap-1 border-t border-border-subtle pt-2.5">
                    <button
                      type="button"
                      onClick={() => openModal({ kind: 'project', item: p })}
                      aria-label={`Edit ${p.title}`}
                      className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-subtle"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPendingDelete({
                          label: p.title,
                          run: async () => {
                            await careerRepository.deleteProject(p.id);
                          },
                        })
                      }
                      aria-label={`Delete ${p.title}`}
                      className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-danger-bg hover:text-danger-text"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : activeTab === 'networking' ? (
        <section>
          {snapshot.networking.length === 0 ? (
            <div className="card-surface rounded-3xl p-8 text-center text-sm text-text-secondary">
              No networking activities or mentorship conversations logged yet.
            </div>
          ) : (
            <ul className="grid gap-3 md:grid-cols-2">
              {snapshot.networking.map((n) => (
                <li key={n.id} className="card-surface flex flex-col justify-between gap-3 rounded-3xl p-5">
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-semibold text-text-primary">{n.title}</h3>
                        <p className="text-xs text-text-secondary">
                          {n.activityType}
                          {n.personOrOrg ? ` · ${n.personOrOrg}` : ''}
                        </p>
                      </div>
                      <span className="tabular-nums text-[11px] text-text-muted">{n.date}</span>
                    </div>
                    {n.followUpDate ? (
                      <p className="tabular-nums text-[11px] font-medium text-accent-text">
                        Follow-up: {n.followUpDate} ({n.followUpStatus})
                      </p>
                    ) : null}
                  </div>
                  <div className="flex justify-end gap-1 border-t border-border-subtle pt-2.5">
                    <button
                      type="button"
                      onClick={() => openModal({ kind: 'networking', item: n })}
                      aria-label={`Edit ${n.title}`}
                      className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-subtle"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPendingDelete({
                          label: n.title,
                          run: async () => {
                            await careerRepository.deleteNetworking(n.id);
                          },
                        })
                      }
                      aria-label={`Delete ${n.title}`}
                      className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-danger-bg hover:text-danger-text"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : (
        <section>
          {snapshot.milestones.length === 0 ? (
            <div className="card-surface rounded-3xl p-8 text-center text-sm text-text-secondary">
              No career milestones recorded yet.
            </div>
          ) : (
            <ul className="grid gap-3 md:grid-cols-2">
              {snapshot.milestones.map((m) => (
                <li key={m.id} className="card-surface flex flex-col justify-between gap-3 rounded-3xl p-5">
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-semibold text-text-primary">{m.title}</h3>
                      <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-[10px] font-semibold capitalize text-accent-text">
                        {m.status.replace('_', ' ')}
                      </span>
                    </div>
                    {m.description ? <p className="text-xs text-text-secondary">{m.description}</p> : null}
                    <p className="tabular-nums text-[11px] text-text-muted">
                      {m.targetDate ? `Target: ${m.targetDate}` : ''}
                      {m.completedDate ? ` · Done: ${m.completedDate}` : ''}
                    </p>
                  </div>
                  <div className="flex justify-end gap-1 border-t border-border-subtle pt-2.5">
                    <button
                      type="button"
                      onClick={() => openModal({ kind: 'milestone', item: m })}
                      aria-label={`Edit ${m.title}`}
                      className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-subtle"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPendingDelete({
                          label: m.title,
                          run: async () => {
                            await careerRepository.deleteMilestone(m.id);
                          },
                        })
                      }
                      aria-label={`Delete ${m.title}`}
                      className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-danger-bg hover:text-danger-text"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Generic CRUD Modal for the 7 Development Tabs */}
      <ModalShell
        open={Boolean(modal)}
        onClose={() => setModal(null)}
        title={
          modal
            ? `${modal.item ? 'Edit' : 'Add'} ${modal.kind}`
            : ''
        }
        maxWidthClass="max-w-xl"
      >
        {modal ? (
          <form onSubmit={(e) => void handleSaveModal(e)} className="flex flex-col gap-3">
            {modal.kind === 'goal' ? (
              <>
                <input required placeholder="Goal title *" value={form.title ?? ''} onChange={(e) => setField('title', e.target.value)} className={inputCls} />
                <textarea rows={2} placeholder="Description" value={form.description ?? ''} onChange={(e) => setField('description', e.target.value)} className={areaCls} />
                <div className="grid grid-cols-2 gap-2.5">
                  <select value={form.priority ?? 'medium'} onChange={(e) => setField('priority', e.target.value)} className={inputCls}>
                    {Object.entries(CAREER_PRIORITY_LABELS).map(([k, v]) => <option key={k} value={k}>{v} priority</option>)}
                  </select>
                  <select value={form.status ?? 'not_started'} onChange={(e) => setField('status', e.target.value)} className={inputCls}>
                    {Object.entries(CAREER_GOAL_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <input type="date" aria-label="Target date" value={form.targetDate ?? ''} onChange={(e) => setField('targetDate', e.target.value)} className={inputCls} />
                  <select value={form.linkedAnnualGoalId ?? ''} onChange={(e) => setField('linkedAnnualGoalId', e.target.value)} className={inputCls}>
                    <option value="">Link Annual Goal (optional)</option>
                    {crossLinks.annualGoals.map((g) => <option key={g.id} value={g.id}>{g.title} ({g.year})</option>)}
                  </select>
                </div>
                <input placeholder="Expected outcome" value={form.expectedOutcome ?? ''} onChange={(e) => setField('expectedOutcome', e.target.value)} className={inputCls} />
                <textarea rows={2} placeholder="Notes" value={form.notes ?? ''} onChange={(e) => setField('notes', e.target.value)} className={areaCls} />
              </>
            ) : modal.kind === 'skill' ? (
              <>
                <input required placeholder="Skill name *" value={form.name ?? ''} onChange={(e) => setField('name', e.target.value)} className={inputCls} />
                <div className="grid grid-cols-2 gap-2.5">
                  <select value={form.categoryId ?? ''} onChange={(e) => setField('categoryId', e.target.value)} className={inputCls}>
                    <option value="">Uncategorized</option>
                    {snapshot.skillCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                  <select value={form.learningStatus ?? 'developing'} onChange={(e) => setField('learningStatus', e.target.value)} className={inputCls}>
                    {Object.entries(SKILL_LEARNING_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <select value={form.currentLevel ?? 'beginner'} onChange={(e) => setField('currentLevel', e.target.value)} className={inputCls}>
                    {Object.entries(SKILL_PROFICIENCY_LABELS).map(([k, v]) => <option key={k} value={k}>Current: {v}</option>)}
                  </select>
                  <select value={form.targetLevel ?? 'intermediate'} onChange={(e) => setField('targetLevel', e.target.value)} className={inputCls}>
                    {Object.entries(SKILL_PROFICIENCY_LABELS).map(([k, v]) => <option key={k} value={k}>Target: {v}</option>)}
                  </select>
                </div>
                <input placeholder="Course or learning resource" value={form.resource ?? ''} onChange={(e) => setField('resource', e.target.value)} className={inputCls} />
                <input placeholder="Evidence projects / exercises" value={form.evidenceProjects ?? ''} onChange={(e) => setField('evidenceProjects', e.target.value)} className={inputCls} />
                <textarea rows={2} placeholder="Notes" value={form.notes ?? ''} onChange={(e) => setField('notes', e.target.value)} className={areaCls} />
              </>
            ) : modal.kind === 'course' ? (
              <>
                <input required placeholder="Course name *" value={form.name ?? ''} onChange={(e) => setField('name', e.target.value)} className={inputCls} />
                <div className="grid grid-cols-2 gap-2.5">
                  <input placeholder="Provider (e.g., Coursera)" value={form.provider ?? ''} onChange={(e) => setField('provider', e.target.value)} className={inputCls} />
                  <select value={form.status ?? 'not_started'} onChange={(e) => setField('status', e.target.value)} className={inputCls}>
                    {Object.entries(COURSE_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <input type="date" aria-label="Start date" value={form.startDate ?? ''} onChange={(e) => setField('startDate', e.target.value)} className={inputCls} />
                  <input type="date" aria-label="Expected completion" value={form.expectedCompletionDate ?? ''} onChange={(e) => setField('expectedCompletionDate', e.target.value)} className={inputCls} />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <input placeholder="Cost (optional)" value={form.cost ?? ''} onChange={(e) => setField('cost', e.target.value)} className={inputCls} />
                  <input type="url" placeholder="Course URL" value={form.url ?? ''} onChange={(e) => setField('url', e.target.value)} className={inputCls} />
                </div>
                <input type="url" placeholder="Certificate URL (optional)" value={form.certificateLink ?? ''} onChange={(e) => setField('certificateLink', e.target.value)} className={inputCls} />
                <textarea rows={2} placeholder="Notes" value={form.notes ?? ''} onChange={(e) => setField('notes', e.target.value)} className={areaCls} />
              </>
            ) : modal.kind === 'certification' ? (
              <>
                <input required placeholder="Certification name *" value={form.name ?? ''} onChange={(e) => setField('name', e.target.value)} className={inputCls} />
                <div className="grid grid-cols-2 gap-2.5">
                  <input placeholder="Awarding body" value={form.awardingBody ?? ''} onChange={(e) => setField('awardingBody', e.target.value)} className={inputCls} />
                  <select value={form.status ?? 'planned'} onChange={(e) => setField('status', e.target.value)} className={inputCls}>
                    {Object.entries(CERTIFICATION_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <label className="flex flex-col gap-1 text-[11px] text-text-muted">Exam date<input type="date" value={form.examDate ?? ''} onChange={(e) => setField('examDate', e.target.value)} className={inputCls} /></label>
                  <label className="flex flex-col gap-1 text-[11px] text-text-muted">Expiration / renewal<input type="date" value={form.expirationDate ?? ''} onChange={(e) => setField('expirationDate', e.target.value)} className={inputCls} /></label>
                </div>
                <input placeholder="Learning materials" value={form.materials ?? ''} onChange={(e) => setField('materials', e.target.value)} className={inputCls} />
                <input type="url" placeholder="Certificate link" value={form.certificateUrl ?? ''} onChange={(e) => setField('certificateUrl', e.target.value)} className={inputCls} />
                <textarea rows={2} placeholder="Notes" value={form.notes ?? ''} onChange={(e) => setField('notes', e.target.value)} className={areaCls} />
              </>
            ) : modal.kind === 'project' ? (
              <>
                <input required placeholder="Project title *" value={form.title ?? ''} onChange={(e) => setField('title', e.target.value)} className={inputCls} />
                <textarea rows={2} placeholder="Description" value={form.description ?? ''} onChange={(e) => setField('description', e.target.value)} className={areaCls} />
                <div className="grid grid-cols-2 gap-2.5">
                  <input placeholder="Category" value={form.category ?? ''} onChange={(e) => setField('category', e.target.value)} className={inputCls} />
                  <select value={form.status ?? 'in_progress'} onChange={(e) => setField('status', e.target.value)} className={inputCls}>
                    {Object.entries(PROJECT_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </div>
                <input placeholder="Skills demonstrated" value={form.skillsDemonstrated ?? ''} onChange={(e) => setField('skillsDemonstrated', e.target.value)} className={inputCls} />
                <input placeholder="Tools used" value={form.toolsUsed ?? ''} onChange={(e) => setField('toolsUsed', e.target.value)} className={inputCls} />
                <input type="url" placeholder="Project / portfolio link" value={form.url ?? ''} onChange={(e) => setField('url', e.target.value)} className={inputCls} />
                <textarea rows={2} placeholder="Key outcomes & lessons learned" value={form.keyOutcomes ?? ''} onChange={(e) => setField('keyOutcomes', e.target.value)} className={areaCls} />
              </>
            ) : modal.kind === 'networking' ? (
              <>
                <input required placeholder="Activity title *" value={form.title ?? ''} onChange={(e) => setField('title', e.target.value)} className={inputCls} />
                <div className="grid grid-cols-2 gap-2.5">
                  <input placeholder="Person or organization" value={form.personOrOrg ?? ''} onChange={(e) => setField('personOrOrg', e.target.value)} className={inputCls} />
                  <select value={form.activityType ?? NETWORKING_TYPES[0]} onChange={(e) => setField('activityType', e.target.value)} className={inputCls}>
                    {NETWORKING_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <label className="flex flex-col gap-1 text-[11px] text-text-muted">Date<input type="date" value={form.date ?? ''} onChange={(e) => setField('date', e.target.value)} className={inputCls} /></label>
                  <label className="flex flex-col gap-1 text-[11px] text-text-muted">Follow-up<input type="date" value={form.followUpDate ?? ''} onChange={(e) => setField('followUpDate', e.target.value)} className={inputCls} /></label>
                  <label className="flex flex-col gap-1 text-[11px] text-text-muted">Status
                    <select value={form.followUpStatus ?? 'none'} onChange={(e) => setField('followUpStatus', e.target.value)} className={inputCls}>
                      <option value="none">None</option>
                      <option value="pending">Pending</option>
                      <option value="completed">Done</option>
                    </select>
                  </label>
                </div>
                <textarea rows={2} placeholder="Notes" value={form.notes ?? ''} onChange={(e) => setField('notes', e.target.value)} className={areaCls} />
              </>
            ) : (
              <>
                <input required placeholder="Milestone title *" value={form.title ?? ''} onChange={(e) => setField('title', e.target.value)} className={inputCls} />
                <textarea rows={2} placeholder="Description" value={form.description ?? ''} onChange={(e) => setField('description', e.target.value)} className={areaCls} />
                <div className="grid grid-cols-3 gap-2">
                  <select value={form.status ?? 'planned'} onChange={(e) => setField('status', e.target.value)} className={inputCls}>
                    <option value="planned">Planned</option>
                    <option value="in_progress">In progress</option>
                    <option value="completed">Completed</option>
                  </select>
                  <input type="date" aria-label="Target date" value={form.targetDate ?? ''} onChange={(e) => setField('targetDate', e.target.value)} className={inputCls} />
                  <input type="date" aria-label="Completed date" value={form.completedDate ?? ''} onChange={(e) => setField('completedDate', e.target.value)} className={inputCls} />
                </div>
                <textarea rows={2} placeholder="Notes" value={form.notes ?? ''} onChange={(e) => setField('notes', e.target.value)} className={areaCls} />
              </>
            )}

            <div className="flex justify-end gap-2 border-t border-border-subtle pt-3">
              <button type="button" onClick={() => setModal(null)} className="pressable min-h-10 cursor-pointer rounded-xl border border-border-strong bg-subtle px-4 text-sm font-medium text-text-primary">Cancel</button>
              <button type="submit" disabled={busy} className="pressable min-h-10 cursor-pointer rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60">
                {busy ? 'Saving…' : 'Save'}
              </button>
            </div>
          </form>
        ) : null}
      </ModalShell>

      <TaxonomyManagerModal
        open={skillCatsOpen}
        onClose={() => setSkillCatsOpen(false)}
        title="Manage skill categories"
        description="Customize categories for your professional skills tracker."
        singularLabel="Category"
        items={snapshot.skillCategories.map((c) => ({ id: c.id, name: c.name }))}
        onCreate={async (name) => {
          await careerRepository.createSkillCategory(name);
          await refresh();
        }}
        onRename={async (id, name) => {
          await careerRepository.renameSkillCategory(id, name);
          await refresh();
        }}
        onDelete={async (id) => {
          await careerRepository.deleteSkillCategory(id);
          await refresh();
        }}
      />

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        onConfirm={async () => {
          if (!pendingDelete) return;
          setBusy(true);
          try {
            await pendingDelete.run();
            setPendingDelete(null);
            await refresh();
          } finally {
            setBusy(false);
          }
        }}
        title="Delete record?"
        description={`"${pendingDelete?.label ?? ''}" will be permanently removed.`}
        confirmLabel="Delete"
        busy={busy}
      />
    </div>
  );
}