import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  BookOpen,
  Check,
  ExternalLink,
  GraduationCap,
  Library,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '@/modules/content/components/ConfirmDialog';
import { ModalShell } from '@/modules/content/components/ModalShell';
import {
  ACADEMIC_STATUS_LABELS,
  EXAM_STATUS_LABELS,
  RESOURCE_KINDS,
} from '../constants';
import {
  careerRepository,
  makeCareerId,
  todayCareerIso,
  type CareerCrossLinks,
} from '../repository';
import { useCareer } from '../useCareer';
import type {
  AcademicExam,
  AcademicProfile,
  AcademicResource,
  AcademicStatus,
  ExamPaper,
  ExamStatus,
  StudySession,
} from '../types';

type AcadTab = 'exams' | 'study' | 'profiles' | 'resources';

const inputCls =
  'min-h-10 w-full rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary placeholder:text-text-muted sm:text-sm';
const areaCls =
  'w-full rounded-xl border border-border-strong bg-surface px-3 py-2 text-base text-text-primary placeholder:text-text-muted sm:text-sm';

export function AcademicsPage() {
  const { snapshot, loading, error, refresh } = useCareer();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab = (searchParams.get('tab') as AcadTab) || 'exams';
  const [activeTab, setActiveTab] = useState<AcadTab>(
    ['exams', 'study', 'profiles', 'resources'].includes(initialTab) ? initialTab : 'exams',
  );
  const [crossLinks, setCrossLinks] = useState<CareerCrossLinks>({
    annualGoals: [],
    tasks: [],
    incomeSources: [],
  });

  const [modalKind, setModalKind] = useState<null | 'exam' | 'study' | 'profile' | 'resource'>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [paperTitle, setPaperTitle] = useState('');
  const [paperDate, setPaperDate] = useState('');
  const [paperOwnerExam, setPaperOwnerExam] = useState<AcademicExam | null>(null);
  const [pendingDelete, setPendingDelete] = useState<{ label: string; run: () => Promise<void> } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void careerRepository
      .loadCrossLinks()
      .then(setCrossLinks)
      .catch(() => {
        // Non-fatal
      });
  }, []);

  const examById = useMemo(
    () => new Map(snapshot.exams.map((e) => [e.id, e.name])),
    [snapshot.exams],
  );
  const annualGoalById = useMemo(
    () => new Map(crossLinks.annualGoals.map((g) => [g.id, g.title])),
    [crossLinks.annualGoals],
  );

  const openModal = (
    kind: 'exam' | 'study' | 'profile' | 'resource',
    item: AcademicExam | StudySession | AcademicProfile | AcademicResource | null = null,
  ) => {
    setModalKind(kind);
    setEditingId(item?.id ?? null);
    if (kind === 'exam') {
      const e = item as AcademicExam | null;
      setForm({
        name: e?.name ?? '',
        examiningBody: e?.examiningBody ?? '',
        subjectOrPaper: e?.subjectOrPaper ?? '',
        examDate: e?.examDate ?? '',
        registrationDeadline: e?.registrationDeadline ?? '',
        registrationStatus: e?.registrationStatus ?? 'not_registered',
        status: e?.status ?? 'planned',
        result: e?.result ?? '',
        linkedAnnualGoalId: e?.linkedAnnualGoalId ?? '',
        notes: e?.notes ?? '',
      });
    } else if (kind === 'study') {
      const s = item as StudySession | null;
      setForm({
        examId: s?.examId ?? snapshot.exams[0]?.id ?? '',
        subject: s?.subject ?? '',
        objective: s?.objective ?? '',
        plannedDate: s?.plannedDate ?? todayCareerIso(),
        plannedMinutes: String(s?.plannedMinutes ?? 60),
        actualMinutes: s?.actualMinutes !== null && s?.actualMinutes !== undefined ? String(s.actualMinutes) : '',
        notes: s?.notes ?? '',
      });
    } else if (kind === 'profile') {
      const p = item as AcademicProfile | null;
      setForm({
        institution: p?.institution ?? '',
        qualification: p?.qualification ?? '',
        fieldOfStudy: p?.fieldOfStudy ?? '',
        startDate: p?.startDate ?? '',
        completionDate: p?.completionDate ?? '',
        status: p?.status ?? 'current',
        notes: p?.notes ?? '',
      });
    } else {
      const r = item as AcademicResource | null;
      setForm({
        examId: r?.examId ?? '',
        title: r?.title ?? '',
        kind: r?.kind ?? 'notes',
        url: r?.url ?? '',
        subject: r?.subject ?? '',
        notes: r?.notes ?? '',
      });
    }
  };

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      openModal('exam', null);
      const next = new URLSearchParams(searchParams);
      next.delete('new');
      setSearchParams(next, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!modalKind) return;
    const now = new Date().toISOString();
    setBusy(true);
    try {
      if (modalKind === 'exam') {
        if (!form.name?.trim()) return;
        const prev = editingId ? snapshot.exams.find((x) => x.id === editingId) : null;
        await careerRepository.putExam({
          id: prev?.id ?? makeCareerId('exam'),
          name: form.name.trim(),
          examiningBody: form.examiningBody ?? '',
          subjectOrPaper: form.subjectOrPaper ?? '',
          examDate: form.examDate || null,
          registrationDeadline: form.registrationDeadline || null,
          registrationStatus: (form.registrationStatus as AcademicExam['registrationStatus']) ?? 'not_registered',
          status: (form.status as ExamStatus) ?? 'planned',
          result: form.result ?? '',
          resultDate: prev?.resultDate ?? null,
          papers: prev?.papers ?? [],
          linkedAnnualGoalId: form.linkedAnnualGoalId || null,
          linkedTaskIds: prev?.linkedTaskIds ?? [],
          notes: form.notes ?? '',
          createdAt: prev?.createdAt ?? now,
          updatedAt: now,
        });
      } else if (modalKind === 'study') {
        if (!form.subject?.trim()) return;
        const prev = editingId ? snapshot.studySessions.find((x) => x.id === editingId) : null;
        let linkedTaskId = prev?.linkedTaskId ?? null;
        if (!prev && form.createTask === 'yes') {
          const task = await careerRepository.createSharedTask({
            title: `Study: ${form.subject.trim()}${form.objective ? ` — ${form.objective.trim()}` : ''}`,
            dueDate: form.plannedDate || null,
          });
          linkedTaskId = task.id;
        }
        await careerRepository.putStudySession({
          id: prev?.id ?? makeCareerId('stdy'),
          examId: form.examId || null,
          subject: form.subject.trim(),
          objective: form.objective ?? '',
          plannedDate: form.plannedDate || todayCareerIso(),
          plannedMinutes: Math.max(5, Number(form.plannedMinutes) || 60),
          actualMinutes: form.actualMinutes ? Number(form.actualMinutes) : null,
          completed: prev?.completed ?? false,
          linkedTaskId,
          notes: form.notes ?? '',
          createdAt: prev?.createdAt ?? now,
          updatedAt: now,
        });
      } else if (modalKind === 'profile') {
        if (!form.institution?.trim()) return;
        const prev = editingId ? snapshot.academicProfiles.find((x) => x.id === editingId) : null;
        await careerRepository.putAcademicProfile({
          id: prev?.id ?? makeCareerId('aprf'),
          institution: form.institution.trim(),
          qualification: form.qualification ?? '',
          fieldOfStudy: form.fieldOfStudy ?? '',
          startDate: form.startDate || null,
          completionDate: form.completionDate || null,
          status: (form.status as AcademicStatus) ?? 'current',
          notes: form.notes ?? '',
          createdAt: prev?.createdAt ?? now,
          updatedAt: now,
        });
      } else {
        if (!form.title?.trim()) return;
        const prev = editingId ? snapshot.resources.find((x) => x.id === editingId) : null;
        await careerRepository.putResource({
          id: prev?.id ?? makeCareerId('ares'),
          examId: form.examId || null,
          title: form.title.trim(),
          kind: (form.kind as AcademicResource['kind']) ?? 'notes',
          url: form.url ?? '',
          subject: form.subject ?? '',
          notes: form.notes ?? '',
          createdAt: prev?.createdAt ?? now,
          updatedAt: now,
        });
      }
      setModalKind(null);
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  const handleAddPaper = async (e: FormEvent) => {
    e.preventDefault();
    if (!paperOwnerExam || !paperTitle.trim()) return;
    setBusy(true);
    try {
      const nextPaper: ExamPaper = {
        id: makeCareerId('eppr'),
        title: paperTitle.trim(),
        examDate: paperDate || null,
        status: 'planned',
        result: '',
        notes: '',
      };
      await careerRepository.putExam({
        ...paperOwnerExam,
        papers: [...paperOwnerExam.papers, nextPaper],
      });
      setPaperTitle('');
      setPaperDate('');
      setPaperOwnerExam(null);
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  const studyCompletedCount = snapshot.studySessions.filter((s) => s.completed).length;
  const studyPct =
    snapshot.studySessions.length > 0
      ? Math.round((studyCompletedCount / snapshot.studySessions.length) * 100)
      : 0;
  const setField = (k: string, v: string) => setForm((p) => ({ ...p, [k]: v }));

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <header className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:p-7">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-accent-text shadow-[inset_0_1px_0_rgba(255,255,255,0.78)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]">
              <GraduationCap className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="text-balance text-2xl font-semibold tracking-tight text-text-primary sm:text-3xl">
                Academics & Examinations
              </h1>
              <p className="text-pretty max-w-[65ch] text-sm leading-relaxed text-text-secondary sm:text-base">
                Track degree or professional examination commitments, individual papers, study
                plans, progress, and learning resources.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              openModal(
                activeTab === 'exams'
                  ? 'exam'
                  : activeTab === 'study'
                    ? 'study'
                    : activeTab === 'profiles'
                      ? 'profile'
                      : 'resource',
                null,
              )
            }
            className="pressable inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 self-start rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover lg:self-auto"
          >
            <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            Add {activeTab === 'exams' ? 'exam' : activeTab === 'study' ? 'study session' : activeTab === 'profiles' ? 'academic record' : 'resource'}
          </button>
        </div>
      </header>

      <nav className="card-surface flex gap-1 overflow-x-auto rounded-2xl p-1.5" aria-label="Academics sections">
        {(
          [
            { id: 'exams', label: 'Examinations', icon: GraduationCap },
            { id: 'study', label: 'Study Planner', icon: BookOpen },
            { id: 'profiles', label: 'Academic Profile', icon: GraduationCap },
            { id: 'resources', label: 'Resources', icon: Library },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setActiveTab(t.id);
                setSearchParams({ tab: t.id }, { replace: true });
              }}
              className={`pressable inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap ${
                activeTab === t.id ? 'bg-accent-soft text-accent-text' : 'text-text-secondary hover:bg-subtle hover:text-text-primary'
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {t.label}
            </button>
          );
        })}
      </nav>

      {/* Study progress summary strip */}
      <div className="tabular-nums grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="card-surface rounded-2xl p-4">
          <p className="text-xs text-text-secondary">Exams tracked</p>
          <p className="mt-1 text-xl font-semibold text-text-primary">{snapshot.exams.length}</p>
        </div>
        <div className="card-surface rounded-2xl p-4">
          <p className="text-xs text-text-secondary">Sessions done</p>
          <p className="mt-1 text-xl font-semibold text-success-text">
            {studyCompletedCount} / {snapshot.studySessions.length}
          </p>
        </div>
        <div className="card-surface rounded-2xl p-4">
          <p className="text-xs text-text-secondary">Study progress</p>
          <p className="mt-1 text-xl font-semibold text-accent-text">{studyPct}%</p>
        </div>
        <div className="card-surface rounded-2xl p-4">
          <p className="text-xs text-text-secondary">Saved resources</p>
          <p className="mt-1 text-xl font-semibold text-text-primary">{snapshot.resources.length}</p>
        </div>
      </div>

      {error ? (
        <div role="alert" className="card-surface flex items-center gap-2 rounded-2xl bg-danger-bg p-4 text-sm text-danger-text">
          <AlertCircle className="h-4 w-4" aria-hidden="true" />
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="card-surface rounded-3xl p-6 text-sm text-text-secondary">Loading…</div>
      ) : activeTab === 'exams' ? (
        snapshot.exams.length === 0 ? (
          <div className="card-surface rounded-3xl p-8 text-center text-sm text-text-secondary">
            No examinations added yet. Track professional or university exams and their papers here.
          </div>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {snapshot.exams.map((ex) => (
              <li key={ex.id} className="card-surface flex flex-col justify-between gap-3 rounded-3xl p-5">
                <div className="flex flex-col gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-semibold text-text-primary">{ex.name}</h3>
                      <p className="text-xs text-text-secondary">
                        {ex.examiningBody || 'Examining body not set'}
                        {ex.subjectOrPaper ? ` · ${ex.subjectOrPaper}` : ''}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-accent-soft px-2.5 py-0.5 text-[10px] font-semibold text-accent-text">
                      {EXAM_STATUS_LABELS[ex.status]}
                    </span>
                  </div>
                  <p className="tabular-nums text-[11px] text-text-muted">
                    {ex.examDate ? `Exam: ${ex.examDate}` : 'Date TBD'}
                    {ex.registrationDeadline ? ` · Reg deadline: ${ex.registrationDeadline}` : ''}
                    {ex.result ? ` · Result: ${ex.result}` : ''}
                  </p>
                  {ex.linkedAnnualGoalId && annualGoalById.get(ex.linkedAnnualGoalId) ? (
                    <Link
                      to={`/goals/${encodeURIComponent(ex.linkedAnnualGoalId)}`}
                      className="inline-flex w-fit items-center gap-1 rounded-lg bg-subtle px-2.5 py-1 text-[11px] font-semibold text-accent-text hover:underline"
                    >
                      Goal: {annualGoalById.get(ex.linkedAnnualGoalId)}
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </Link>
                  ) : null}

                  {/* Papers list */}
                  <div className="flex flex-col gap-1.5 border-t border-border-subtle pt-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-text-secondary">
                        Papers / subjects ({ex.papers.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => setPaperOwnerExam(ex)}
                        className="cursor-pointer text-[11px] font-semibold text-accent-text hover:underline"
                      >
                        + Add paper
                      </button>
                    </div>
                    {ex.papers.map((p) => (
                      <div key={p.id} className="flex items-center justify-between gap-2 rounded-xl bg-subtle px-3 py-1.5 text-xs">
                        <span className="truncate font-medium text-text-primary">{p.title}</span>
                        <div className="flex items-center gap-2">
                          <select
                            aria-label={`Status for ${p.title}`}
                            value={p.status}
                            onChange={(e) =>
                              void careerRepository
                                .putExam({
                                  ...ex,
                                  papers: ex.papers.map((x) =>
                                    x.id === p.id ? { ...x, status: e.target.value as ExamStatus } : x,
                                  ),
                                })
                                .then(refresh)
                            }
                            className="rounded-lg border border-border-subtle bg-surface px-1.5 py-0.5 text-[10px] text-text-primary"
                          >
                            {Object.entries(EXAM_STATUS_LABELS).map(([k, v]) => (
                              <option key={k} value={k}>{v}</option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() =>
                              void careerRepository
                                .putExam({ ...ex, papers: ex.papers.filter((x) => x.id !== p.id) })
                                .then(refresh)
                            }
                            aria-label={`Remove ${p.title}`}
                            className="cursor-pointer text-text-muted hover:text-danger-text"
                          >
                            <Trash2 className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="flex justify-end gap-1 border-t border-border-subtle pt-2.5">
                  <button type="button" onClick={() => openModal('exam', ex)} aria-label={`Edit ${ex.name}`} className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-subtle">
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button type="button" onClick={() => setPendingDelete({ label: ex.name, run: async () => { await careerRepository.deleteExam(ex.id); } })} aria-label={`Delete ${ex.name}`} className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-danger-bg hover:text-danger-text">
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )
      ) : activeTab === 'study' ? (
        snapshot.studySessions.length === 0 ? (
          <div className="card-surface rounded-3xl p-8 text-center text-sm text-text-secondary">
            No study sessions planned yet. Schedule topics and optionally sync them to shared Tasks.
          </div>
        ) : (
          <ul className="flex flex-col gap-2.5">
            {[...snapshot.studySessions]
              .sort((a, b) => a.plannedDate.localeCompare(b.plannedDate))
              .map((s) => (
                <li key={s.id} className="card-surface flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
                  <button
                    type="button"
                    onClick={async () => {
                      const nextCompleted = !s.completed;
                      await careerRepository.putStudySession({ ...s, completed: nextCompleted });
                      if (s.linkedTaskId) {
                        await careerRepository.toggleTask(s.linkedTaskId, nextCompleted);
                      }
                      await refresh();
                    }}
                    className="flex min-w-0 flex-1 cursor-pointer items-start gap-3 text-start"
                  >
                    <span className={`mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border ${s.completed ? 'border-success-text bg-success-text text-white' : 'border-border-strong bg-surface'}`}>
                      {s.completed ? <Check className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" /> : null}
                    </span>
                    <div className="min-w-0">
                      <p className={`text-sm font-semibold ${s.completed ? 'text-text-muted line-through' : 'text-text-primary'}`}>
                        {s.subject}
                        {s.objective ? ` — ${s.objective}` : ''}
                      </p>
                      <p className="tabular-nums text-xs text-text-secondary">
                        {s.plannedDate} · {s.plannedMinutes} min planned
                        {s.examId && examById.get(s.examId) ? ` · ${examById.get(s.examId)}` : ''}
                      </p>
                    </div>
                  </button>
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => openModal('study', s)} className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-subtle" aria-label="Edit study session">
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button type="button" onClick={() => setPendingDelete({ label: s.subject, run: async () => { await careerRepository.deleteStudySession(s.id); } })} className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-danger-bg hover:text-danger-text" aria-label="Delete study session">
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
          </ul>
        )
      ) : activeTab === 'profiles' ? (
        snapshot.academicProfiles.length === 0 ? (
          <div className="card-surface rounded-3xl p-8 text-center text-sm text-text-secondary">
            No academic profile records added yet.
          </div>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {snapshot.academicProfiles.map((p) => (
              <li key={p.id} className="card-surface flex flex-col justify-between gap-2 rounded-3xl p-5">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-base font-semibold text-text-primary">{p.institution}</h3>
                    <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-[10px] font-semibold text-accent-text">
                      {ACADEMIC_STATUS_LABELS[p.status]}
                    </span>
                  </div>
                  <p className="text-sm text-text-secondary">
                    {p.qualification}
                    {p.fieldOfStudy ? ` · ${p.fieldOfStudy}` : ''}
                  </p>
                  <p className="tabular-nums mt-1 text-xs text-text-muted">
                    {p.startDate || '—'} → {p.completionDate || 'Present'}
                  </p>
                </div>
                <div className="flex justify-end gap-1 border-t border-border-subtle pt-2.5">
                  <button type="button" onClick={() => openModal('profile', p)} className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-subtle" aria-label="Edit academic record">
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button type="button" onClick={() => setPendingDelete({ label: p.institution, run: async () => { await careerRepository.deleteAcademicProfile(p.id); } })} className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-danger-bg hover:text-danger-text" aria-label="Delete academic record">
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )
      ) : snapshot.resources.length === 0 ? (
        <div className="card-surface rounded-3xl p-8 text-center text-sm text-text-secondary">
          No academic resources saved yet. Add reading materials, past questions, or course links.
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {snapshot.resources.map((r) => (
            <li key={r.id} className="card-surface flex flex-col justify-between gap-2 rounded-2xl p-4">
              <div>
                <span className="rounded-lg bg-subtle px-2 py-0.5 text-[10px] font-semibold text-text-secondary">
                  {RESOURCE_KINDS[r.kind]}
                </span>
                <h3 className="mt-1.5 text-sm font-semibold text-text-primary">{r.title}</h3>
                <p className="text-xs text-text-secondary">
                  {r.subject || (r.examId && examById.get(r.examId)) || 'General'}
                </p>
                {r.url ? (
                  <a href={r.url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-accent-text hover:underline">
                    Open resource <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                ) : null}
              </div>
              <div className="flex justify-end gap-1 border-t border-border-subtle pt-2">
                <button type="button" onClick={() => openModal('resource', r)} className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-subtle" aria-label="Edit resource">
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button type="button" onClick={() => setPendingDelete({ label: r.title, run: async () => { await careerRepository.deleteResource(r.id); } })} className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-danger-bg hover:text-danger-text" aria-label="Delete resource">
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {/* Main CRUD Modal */}
      <ModalShell open={Boolean(modalKind)} onClose={() => setModalKind(null)} title={modalKind ? `${editingId ? 'Edit' : 'Add'} ${modalKind}` : ''} maxWidthClass="max-w-lg">
        {modalKind ? (
          <form onSubmit={(e) => void handleSave(e)} className="flex flex-col gap-3">
            {modalKind === 'exam' ? (
              <>
                <input required placeholder="Examination name *" value={form.name ?? ''} onChange={(e) => setField('name', e.target.value)} className={inputCls} />
                <div className="grid grid-cols-2 gap-2.5">
                  <input placeholder="Examining body (e.g., ICAN)" value={form.examiningBody ?? ''} onChange={(e) => setField('examiningBody', e.target.value)} className={inputCls} />
                  <select value={form.status ?? 'planned'} onChange={(e) => setField('status', e.target.value)} className={inputCls}>
                    {Object.entries(EXAM_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <label className="flex flex-col gap-1 text-[11px] text-text-muted">Exam date<input type="date" value={form.examDate ?? ''} onChange={(e) => setField('examDate', e.target.value)} className={inputCls} /></label>
                  <label className="flex flex-col gap-1 text-[11px] text-text-muted">Reg. deadline<input type="date" value={form.registrationDeadline ?? ''} onChange={(e) => setField('registrationDeadline', e.target.value)} className={inputCls} /></label>
                </div>
                <select value={form.linkedAnnualGoalId ?? ''} onChange={(e) => setField('linkedAnnualGoalId', e.target.value)} className={inputCls}>
                  <option value="">Link Annual Goal (optional)</option>
                  {crossLinks.annualGoals.map((g) => <option key={g.id} value={g.id}>{g.title} ({g.year})</option>)}
                </select>
                <input placeholder="Result (optional)" value={form.result ?? ''} onChange={(e) => setField('result', e.target.value)} className={inputCls} />
                <textarea rows={2} placeholder="Notes" value={form.notes ?? ''} onChange={(e) => setField('notes', e.target.value)} className={areaCls} />
              </>
            ) : modalKind === 'study' ? (
              <>
                <input required placeholder="Subject or topic *" value={form.subject ?? ''} onChange={(e) => setField('subject', e.target.value)} className={inputCls} />
                <input placeholder="Study objective" value={form.objective ?? ''} onChange={(e) => setField('objective', e.target.value)} className={inputCls} />
                <select value={form.examId ?? ''} onChange={(e) => setField('examId', e.target.value)} className={inputCls}>
                  <option value="">No linked exam</option>
                  {snapshot.exams.map((ex) => <option key={ex.id} value={ex.id}>{ex.name}</option>)}
                </select>
                <div className="grid grid-cols-2 gap-2.5">
                  <input type="date" value={form.plannedDate ?? ''} onChange={(e) => setField('plannedDate', e.target.value)} className={inputCls} />
                  <input type="number" min={5} placeholder="Minutes" value={form.plannedMinutes ?? '60'} onChange={(e) => setField('plannedMinutes', e.target.value)} className={inputCls} />
                </div>
                {!editingId ? (
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-text-secondary">
                    <input type="checkbox" checked={form.createTask === 'yes'} onChange={(e) => setField('createTask', e.target.checked ? 'yes' : 'no')} className="h-4 w-4 accent-[var(--accent)]" />
                    Also create a linked task in the shared task list
                  </label>
                ) : null}
                <textarea rows={2} placeholder="Notes" value={form.notes ?? ''} onChange={(e) => setField('notes', e.target.value)} className={areaCls} />
              </>
            ) : modalKind === 'profile' ? (
              <>
                <input required placeholder="Institution *" value={form.institution ?? ''} onChange={(e) => setField('institution', e.target.value)} className={inputCls} />
                <input placeholder="Qualification (e.g., B.Sc., MBA)" value={form.qualification ?? ''} onChange={(e) => setField('qualification', e.target.value)} className={inputCls} />
                <input placeholder="Field of study" value={form.fieldOfStudy ?? ''} onChange={(e) => setField('fieldOfStudy', e.target.value)} className={inputCls} />
                <select value={form.status ?? 'current'} onChange={(e) => setField('status', e.target.value)} className={inputCls}>
                  {Object.entries(ACADEMIC_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
                <div className="grid grid-cols-2 gap-2.5">
                  <input type="date" value={form.startDate ?? ''} onChange={(e) => setField('startDate', e.target.value)} className={inputCls} />
                  <input type="date" value={form.completionDate ?? ''} onChange={(e) => setField('completionDate', e.target.value)} className={inputCls} />
                </div>
              </>
            ) : (
              <>
                <input required placeholder="Resource title *" value={form.title ?? ''} onChange={(e) => setField('title', e.target.value)} className={inputCls} />
                <div className="grid grid-cols-2 gap-2.5">
                  <select value={form.kind ?? 'notes'} onChange={(e) => setField('kind', e.target.value)} className={inputCls}>
                    {Object.entries(RESOURCE_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                  <select value={form.examId ?? ''} onChange={(e) => setField('examId', e.target.value)} className={inputCls}>
                    <option value="">No linked exam</option>
                    {snapshot.exams.map((ex) => <option key={ex.id} value={ex.id}>{ex.name}</option>)}
                  </select>
                </div>
                <input type="url" placeholder="Link URL (optional)" value={form.url ?? ''} onChange={(e) => setField('url', e.target.value)} className={inputCls} />
                <input placeholder="Subject" value={form.subject ?? ''} onChange={(e) => setField('subject', e.target.value)} className={inputCls} />
                <textarea rows={2} placeholder="Notes" value={form.notes ?? ''} onChange={(e) => setField('notes', e.target.value)} className={areaCls} />
              </>
            )}

            <div className="flex justify-end gap-2 border-t border-border-subtle pt-3">
              <button type="button" onClick={() => setModalKind(null)} className="pressable min-h-10 cursor-pointer rounded-xl border border-border-strong bg-subtle px-4 text-sm font-medium text-text-primary">Cancel</button>
              <button type="submit" disabled={busy} className="pressable min-h-10 cursor-pointer rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink">{busy ? 'Saving…' : 'Save'}</button>
            </div>
          </form>
        ) : null}
      </ModalShell>

      <ModalShell open={Boolean(paperOwnerExam)} onClose={() => setPaperOwnerExam(null)} title={`Add paper to ${paperOwnerExam?.name ?? ''}`} maxWidthClass="max-w-md">
        <form onSubmit={(e) => void handleAddPaper(e)} className="flex flex-col gap-3">
          <input required placeholder="Paper / subject title *" value={paperTitle} onChange={(e) => setPaperTitle(e.target.value)} className={inputCls} />
          <input type="date" aria-label="Paper exam date" value={paperDate} onChange={(e) => setPaperDate(e.target.value)} className={inputCls} />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setPaperOwnerExam(null)} className="pressable min-h-10 cursor-pointer rounded-xl border border-border-strong bg-subtle px-4 text-sm font-medium text-text-primary">Cancel</button>
            <button type="submit" disabled={busy} className="pressable min-h-10 cursor-pointer rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink">Add paper</button>
          </div>
        </form>
      </ModalShell>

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