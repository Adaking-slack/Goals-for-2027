import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Briefcase,
  Download,
  LayoutGrid,
  Plus,
  Search,
  Settings2,
  Table2,
} from 'lucide-react';
import { ModalShell } from '@/modules/content/components/ModalShell';
import { TaxonomyManagerModal } from '@/modules/content/components/TaxonomyManagerModal';
import {
  EMPLOYMENT_TYPE_LABELS,
  JOB_STATUS_BADGE_CLASS,
  JOB_STATUS_LABELS,
} from '../constants';
import { exportJobApplicationsCsv } from '../exportCsv';
import {
  careerRepository,
  makeCareerId,
  todayCareerIso,
  type CareerCrossLinks,
} from '../repository';
import { useCareer } from '../useCareer';
import { JobApplicationDetailModal } from './JobApplicationDetailModal';
import type {
  EmploymentType,
  JobApplication,
  JobApplicationStatus,
} from '../types';

type ViewMode = 'table' | 'cards';
type SortKey = 'date_applied' | 'company' | 'deadline' | 'follow_up';

const inputCls =
  'min-h-10 w-full rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary placeholder:text-text-muted sm:text-sm';

export function JobApplicationsPage() {
  const { snapshot, loading, error, refresh } = useCareer();
  const [searchParams, setSearchParams] = useSearchParams();

  const [crossLinks, setCrossLinks] = useState<CareerCrossLinks>({
    annualGoals: [],
    tasks: [],
    incomeSources: [],
  });

  const [viewMode, setViewMode] = useState<ViewMode>('table');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [stageFilter, setStageFilter] = useState('');
  const [empFilter, setEmpFilter] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('date_applied');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<JobApplication | null>(null);
  const [detailId, setDetailId] = useState<string | null>(() => searchParams.get('item'));
  const [stagesOpen, setStagesOpen] = useState(false);
  const [form, setForm] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void careerRepository
      .loadCrossLinks()
      .then(setCrossLinks)
      .catch(() => {
        // Non-fatal
      });
  }, []);

  const openForm = (app: JobApplication | null) => {
    setEditing(app);
    const today = todayCareerIso();
    setForm({
      company: app?.company ?? '',
      jobTitle: app?.jobTitle ?? '',
      category: app?.category ?? '',
      employmentType: app?.employmentType ?? 'full_time',
      location: app?.location ?? '',
      dateFound: app?.dateFound ?? today,
      deadline: app?.deadline ?? '',
      dateApplied: app?.dateApplied ?? '',
      applicationChannel: app?.applicationChannel ?? '',
      status: app?.status ?? 'to_apply',
      recruitmentStage: app?.recruitmentStage ?? snapshot.recruitmentStages[0]?.name ?? '',
      salary: app?.salary ?? '',
      jobUrl: app?.jobUrl ?? '',
      applicationUrl: app?.applicationUrl ?? '',
      contact: app?.contact ?? '',
      nextFollowUpDate: app?.nextFollowUpDate ?? '',
      linkedIncomeSourceId: app?.linkedIncomeSourceId ?? '',
      notes: app?.notes ?? '',
    });
    setFormOpen(true);
  };

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      openForm(null);
      const next = new URLSearchParams(searchParams);
      next.delete('new');
      setSearchParams(next, { replace: true });
    }
    const item = searchParams.get('item');
    if (item) setDetailId(item);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return snapshot.applications
      .filter((a) => {
        if (statusFilter && a.status !== statusFilter) return false;
        if (stageFilter && a.recruitmentStage !== stageFilter) return false;
        if (empFilter && a.employmentType !== empFilter) return false;
        if (q) {
          const haystack = [a.company, a.jobTitle, a.location, a.category, a.contact, a.notes]
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        switch (sortBy) {
          case 'company':
            return a.company.localeCompare(b.company);
          case 'deadline':
            return (a.deadline ?? '9999-99-99').localeCompare(b.deadline ?? '9999-99-99');
          case 'follow_up':
            return (a.nextFollowUpDate ?? '9999-99-99').localeCompare(
              b.nextFollowUpDate ?? '9999-99-99',
            );
          case 'date_applied':
          default:
            return (b.dateApplied ?? b.dateFound).localeCompare(a.dateApplied ?? a.dateFound);
        }
      });
  }, [snapshot.applications, query, statusFilter, stageFilter, empFilter, sortBy]);

  const summary = useMemo(() => {
    const list = snapshot.applications;
    return {
      total: list.length,
      submitted: list.filter((a) =>
        ['applied', 'under_review', 'assessment', 'interview', 'offer_received', 'rejected', 'no_response'].includes(
          a.status,
        ),
      ).length,
      awaiting: list.filter((a) => ['applied', 'under_review', 'no_response'].includes(a.status)).length,
      assessments: list.filter((a) => a.status === 'assessment').length,
      interviews: list.filter((a) => a.status === 'interview').length,
      offers: list.filter((a) => a.status === 'offer_received').length,
    };
  }, [snapshot.applications]);

  const activeDetail = useMemo(
    () => (detailId ? snapshot.applications.find((a) => a.id === detailId) ?? null : null),
    [detailId, snapshot.applications],
  );

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.company?.trim() || !form.jobTitle?.trim()) return;
    const now = new Date().toISOString();
    setBusy(true);
    try {
      const next: JobApplication = {
        id: editing?.id ?? makeCareerId('japp'),
        company: form.company.trim(),
        jobTitle: form.jobTitle.trim(),
        category: form.category ?? '',
        employmentType: (form.employmentType as EmploymentType) ?? 'full_time',
        location: form.location ?? '',
        dateFound: form.dateFound || todayCareerIso(),
        deadline: form.deadline || null,
        dateApplied: form.dateApplied || null,
        applicationChannel: form.applicationChannel ?? '',
        status: (form.status as JobApplicationStatus) ?? 'to_apply',
        recruitmentStage: form.recruitmentStage ?? '',
        salary: form.salary ?? '',
        jobDescription: editing?.jobDescription ?? '',
        jobUrl: form.jobUrl ?? '',
        applicationUrl: form.applicationUrl ?? '',
        contact: form.contact ?? '',
        nextFollowUpDate: form.nextFollowUpDate || null,
        followUpCompleted: editing?.followUpCompleted ?? false,
        documents: editing?.documents ?? [],
        interviews: editing?.interviews ?? [],
        linkedTaskIds: editing?.linkedTaskIds ?? [],
        linkedIncomeSourceId: form.linkedIncomeSourceId || null,
        notes: form.notes ?? '',
        createdAt: editing?.createdAt ?? now,
        updatedAt: now,
      };
      await careerRepository.putApplication(next);
      setFormOpen(false);
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  const setField = (k: string, v: string) => setForm((prev) => ({ ...prev, [k]: v }));

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <header className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:p-7">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-accent-text shadow-[inset_0_1px_0_rgba(255,255,255,0.78)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]">
              <Briefcase className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="text-balance text-2xl font-semibold tracking-tight text-text-primary sm:text-3xl">
                Job Applications
              </h1>
              <p className="text-pretty max-w-[65ch] text-sm leading-relaxed text-text-secondary sm:text-base">
                Spreadsheet-style job tracker with recruitment stages, documents, interview rounds,
                follow-up tracking, and CSV export.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
            <button
              type="button"
              onClick={() => setStagesOpen(true)}
              className="pressable inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-border-strong bg-subtle px-3 text-xs font-semibold text-text-primary hover:bg-accent-soft"
            >
              <Settings2 className="h-4 w-4" aria-hidden="true" />
              Stages
            </button>
            <button
              type="button"
              disabled={filtered.length === 0}
              onClick={() => exportJobApplicationsCsv(filtered)}
              className="pressable inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-border-strong bg-subtle px-3 text-xs font-semibold text-text-primary hover:bg-accent-soft disabled:opacity-50"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              CSV
            </button>
            <button
              type="button"
              onClick={() => openForm(null)}
              className="pressable inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover"
            >
              <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              Add application
            </button>
          </div>
        </div>
      </header>

      {/* Summary Strip */}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { label: 'Total', value: summary.total, tone: 'text-text-primary' },
          { label: 'Submitted', value: summary.submitted, tone: 'text-accent-text' },
          { label: 'Awaiting', value: summary.awaiting, tone: 'text-text-secondary' },
          { label: 'Assessments', value: summary.assessments, tone: 'text-warning-text' },
          { label: 'Interviews', value: summary.interviews, tone: 'text-warning-text' },
          { label: 'Offers', value: summary.offers, tone: 'text-success-text' },
        ].map((item) => (
          <li key={item.label} className="card-surface rounded-2xl p-3.5">
            <p className="text-[11px] font-medium text-text-secondary">{item.label}</p>
            <p className={`tabular-nums mt-0.5 text-xl font-semibold ${item.tone}`}>
              {loading ? '—' : item.value}
            </p>
          </li>
        ))}
      </ul>

      {error ? (
        <div role="alert" className="card-surface flex items-center gap-2 rounded-2xl bg-danger-bg p-4 text-sm text-danger-text">
          <AlertCircle className="h-4 w-4" aria-hidden="true" />
          {error}
        </div>
      ) : null}

      {/* Filter Bar */}
      <section className="card-surface flex flex-col gap-3 rounded-3xl p-4 sm:p-5">
        <div className="flex flex-col gap-2.5 lg:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search company, role, location, recruiter…"
              aria-label="Search job applications"
              className="min-h-10 w-full rounded-xl border border-border-subtle bg-surface ps-10 pe-3.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <select aria-label="Filter by status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="min-h-10 rounded-xl border border-border-subtle bg-surface px-2.5 text-base text-text-primary sm:text-xs">
              <option value="">All statuses</option>
              {Object.entries(JOB_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <select aria-label="Filter by stage" value={stageFilter} onChange={(e) => setStageFilter(e.target.value)} className="min-h-10 rounded-xl border border-border-subtle bg-surface px-2.5 text-base text-text-primary sm:text-xs">
              <option value="">All stages</option>
              {snapshot.recruitmentStages.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
            </select>
            <select aria-label="Filter by type" value={empFilter} onChange={(e) => setEmpFilter(e.target.value)} className="min-h-10 rounded-xl border border-border-subtle bg-surface px-2.5 text-base text-text-primary sm:text-xs">
              <option value="">All types</option>
              {Object.entries(EMPLOYMENT_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <select aria-label="Sort applications" value={sortBy} onChange={(e) => setSortBy(e.target.value as SortKey)} className="min-h-10 rounded-xl border border-border-subtle bg-surface px-2.5 text-base text-text-primary sm:text-xs">
              <option value="date_applied">Sort: Date applied</option>
              <option value="company">Sort: Company (A–Z)</option>
              <option value="deadline">Sort: Deadline</option>
              <option value="follow_up">Sort: Follow-up</option>
            </select>

            <div className="inline-flex rounded-xl bg-subtle p-1">
              <button type="button" onClick={() => setViewMode('table')} aria-label="Table view" aria-pressed={viewMode === 'table'} className={`pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg ${viewMode === 'table' ? 'bg-accent-soft text-accent-text' : 'text-text-secondary'}`}>
                <Table2 className="h-4 w-4" aria-hidden="true" />
              </button>
              <button type="button" onClick={() => setViewMode('cards')} aria-label="Card view" aria-pressed={viewMode === 'cards'} className={`pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg ${viewMode === 'cards' ? 'bg-accent-soft text-accent-text' : 'text-text-secondary'}`}>
                <LayoutGrid className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Tracker Body */}
      <section className="card-surface overflow-hidden rounded-3xl">
        {loading ? (
          <div className="p-6 text-sm text-text-secondary">Loading applications…</div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
            <Briefcase className="h-8 w-8 text-text-muted" strokeWidth={1.5} aria-hidden="true" />
            <p className="text-base font-semibold text-text-primary">
              {snapshot.applications.length === 0 ? 'No job applications yet' : 'No matching applications'}
            </p>
            {snapshot.applications.length === 0 ? (
              <button
                type="button"
                onClick={() => openForm(null)}
                className="pressable inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add first application
              </button>
            ) : null}
          </div>
        ) : viewMode === 'table' ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-start text-xs">
              <thead>
                <tr className="border-b border-border-subtle bg-subtle/60 font-semibold text-text-secondary">
                  <th className="px-4 py-3 text-start">Company</th>
                  <th className="px-3 py-3 text-start">Role</th>
                  <th className="px-3 py-3 text-start">Location / Type</th>
                  <th className="px-3 py-3 text-start">Applied</th>
                  <th className="px-3 py-3 text-start">Deadline</th>
                  <th className="px-3 py-3 text-start">Stage</th>
                  <th className="px-3 py-3 text-start">Follow-up</th>
                  <th className="px-4 py-3 text-end">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {filtered.map((a) => (
                  <tr
                    key={a.id}
                    onClick={() => setDetailId(a.id)}
                    className="cursor-pointer transition-colors hover:bg-accent-soft/45"
                  >
                    <td className="px-4 py-3 font-semibold text-text-primary">{a.company}</td>
                    <td className="px-3 py-3 text-text-primary">{a.jobTitle}</td>
                    <td className="px-3 py-3 text-text-secondary">
                      {a.location || '—'} · {EMPLOYMENT_TYPE_LABELS[a.employmentType]}
                    </td>
                    <td className="tabular-nums whitespace-nowrap px-3 py-3 text-text-secondary">
                      {a.dateApplied || '—'}
                    </td>
                    <td className="tabular-nums whitespace-nowrap px-3 py-3 text-text-secondary">
                      {a.deadline || '—'}
                    </td>
                    <td className="px-3 py-3 text-text-secondary">{a.recruitmentStage || '—'}</td>
                    <td className="tabular-nums whitespace-nowrap px-3 py-3 text-text-secondary">
                      {a.nextFollowUpDate
                        ? a.followUpCompleted
                          ? `${a.nextFollowUpDate} ✓`
                          : a.nextFollowUpDate
                        : '—'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-end">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${JOB_STATUS_BADGE_CLASS[a.status]}`}
                      >
                        {JOB_STATUS_LABELS[a.status]}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <ul className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((a) => (
              <li key={a.id}>
                <button
                  type="button"
                  onClick={() => setDetailId(a.id)}
                  className="pressable flex w-full cursor-pointer flex-col gap-2 rounded-2xl bg-subtle p-4 text-start hover:bg-accent-soft/60"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-text-primary">{a.company}</p>
                      <p className="truncate text-xs text-text-secondary">{a.jobTitle}</p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${JOB_STATUS_BADGE_CLASS[a.status]}`}
                    >
                      {JOB_STATUS_LABELS[a.status]}
                    </span>
                  </div>
                  <p className="tabular-nums text-[11px] text-text-muted">
                    {a.recruitmentStage || 'No stage'}
                    {a.dateApplied ? ` · Applied ${a.dateApplied}` : ''}
                    {a.interviews.length > 0 ? ` · ${a.interviews.length} round(s)` : ''}
                  </p>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Add/Edit Modal */}
      <ModalShell
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit job application' : 'Add job application'}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={(e) => void handleSave(e)} className="flex flex-col gap-3">
          <div className="grid gap-2.5 sm:grid-cols-2">
            <input required placeholder="Company *" value={form.company ?? ''} onChange={(e) => setField('company', e.target.value)} className={inputCls} />
            <input required placeholder="Job title *" value={form.jobTitle ?? ''} onChange={(e) => setField('jobTitle', e.target.value)} className={inputCls} />
          </div>
          <div className="grid gap-2.5 sm:grid-cols-3">
            <input placeholder="Industry / category" value={form.category ?? ''} onChange={(e) => setField('category', e.target.value)} className={inputCls} />
            <select value={form.employmentType ?? 'full_time'} onChange={(e) => setField('employmentType', e.target.value)} className={inputCls}>
              {Object.entries(EMPLOYMENT_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <input placeholder="Location" value={form.location ?? ''} onChange={(e) => setField('location', e.target.value)} className={inputCls} />
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <select value={form.status ?? 'to_apply'} onChange={(e) => setField('status', e.target.value)} className={inputCls}>
              {Object.entries(JOB_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <select value={form.recruitmentStage ?? ''} onChange={(e) => setField('recruitmentStage', e.target.value)} className={inputCls}>
              <option value="">Stage (optional)</option>
              {snapshot.recruitmentStages.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
            </select>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-3">
            <label className="flex flex-col gap-1 text-[11px] text-text-muted">Date applied<input type="date" value={form.dateApplied ?? ''} onChange={(e) => setField('dateApplied', e.target.value)} className={inputCls} /></label>
            <label className="flex flex-col gap-1 text-[11px] text-text-muted">Deadline<input type="date" value={form.deadline ?? ''} onChange={(e) => setField('deadline', e.target.value)} className={inputCls} /></label>
            <label className="flex flex-col gap-1 text-[11px] text-text-muted">Follow-up date<input type="date" value={form.nextFollowUpDate ?? ''} onChange={(e) => setField('nextFollowUpDate', e.target.value)} className={inputCls} /></label>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <input placeholder="Salary / compensation (optional)" value={form.salary ?? ''} onChange={(e) => setField('salary', e.target.value)} className={inputCls} />
            <input placeholder="Contact / recruiter" value={form.contact ?? ''} onChange={(e) => setField('contact', e.target.value)} className={inputCls} />
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <input type="url" placeholder="Job listing URL" value={form.jobUrl ?? ''} onChange={(e) => setField('jobUrl', e.target.value)} className={inputCls} />
            <input type="url" placeholder="Application portal URL" value={form.applicationUrl ?? ''} onChange={(e) => setField('applicationUrl', e.target.value)} className={inputCls} />
          </div>
          {crossLinks.incomeSources.length > 0 ? (
            <select value={form.linkedIncomeSourceId ?? ''} onChange={(e) => setField('linkedIncomeSourceId', e.target.value)} className={inputCls}>
              <option value="">Link to Income source (optional)</option>
              {crossLinks.incomeSources.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          ) : null}
          <textarea rows={2} placeholder="Notes" value={form.notes ?? ''} onChange={(e) => setField('notes', e.target.value)} className="w-full rounded-xl border border-border-strong bg-surface px-3 py-2 text-base text-text-primary sm:text-sm" />
          <div className="flex justify-end gap-2 border-t border-border-subtle pt-3">
            <button type="button" onClick={() => setFormOpen(false)} className="pressable min-h-10 cursor-pointer rounded-xl border border-border-strong bg-subtle px-4 text-sm font-medium text-text-primary">Cancel</button>
            <button type="submit" disabled={busy} className="pressable min-h-10 cursor-pointer rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink">{busy ? 'Saving…' : 'Save'}</button>
          </div>
        </form>
      </ModalShell>

      <JobApplicationDetailModal
        open={Boolean(activeDetail)}
        onClose={() => setDetailId(null)}
        application={activeDetail}
        stages={snapshot.recruitmentStages}
        incomeSources={crossLinks.incomeSources}
        onUpdate={async (next) => {
          await careerRepository.putApplication(next);
          await refresh();
        }}
        onEdit={(app) => {
          setDetailId(null);
          openForm(app);
        }}
        onDelete={async (id) => {
          await careerRepository.deleteApplication(id);
          await refresh();
        }}
      />

      <TaxonomyManagerModal
        open={stagesOpen}
        onClose={() => setStagesOpen(false)}
        title="Manage recruitment stages"
        description="Customize the pipeline stages shown in your job application tracker."
        singularLabel="Stage"
        items={snapshot.recruitmentStages.map((s) => ({ id: s.id, name: s.name }))}
        onCreate={async (name) => {
          await careerRepository.createRecruitmentStage(name);
          await refresh();
        }}
        onRename={async (id, name) => {
          await careerRepository.renameRecruitmentStage(id, name);
          await refresh();
        }}
        onDelete={async (id) => {
          await careerRepository.deleteRecruitmentStage(id);
          await refresh();
        }}
      />
    </div>
  );
}