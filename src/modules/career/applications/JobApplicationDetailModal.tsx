import { useState, type FormEvent } from 'react';
import {
  Check,
  ExternalLink,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '@/modules/content/components/ConfirmDialog';
import { ModalShell } from '@/modules/content/components/ModalShell';
import {
  EMPLOYMENT_TYPE_LABELS,
  JOB_STATUS_BADGE_CLASS,
  JOB_STATUS_LABELS,
} from '../constants';
import { makeCareerId, todayCareerIso } from '../repository';
import type {
  CareerTaxonomyItem,
  JobApplication,
  JobApplicationStatus,
  JobInterviewRecord,
} from '../types';

interface JobApplicationDetailModalProps {
  open: boolean;
  onClose: () => void;
  application: JobApplication | null;
  stages: CareerTaxonomyItem[];
  incomeSources: Array<{ id: string; name: string }>;
  onUpdate: (next: JobApplication) => Promise<void>;
  onEdit: (app: JobApplication) => void;
  onDelete: (id: string) => Promise<void>;
}

const inputCls =
  'min-h-10 w-full rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary placeholder:text-text-muted sm:text-sm';

export function JobApplicationDetailModal({
  open,
  onClose,
  application,
  stages,
  incomeSources,
  onUpdate,
  onEdit,
  onDelete,
}: JobApplicationDetailModalProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [docLabel, setDocLabel] = useState('');
  const [docUrl, setDocUrl] = useState('');

  const [ivType, setIvType] = useState<'interview' | 'assessment'>('interview');
  const [ivStage, setIvStage] = useState('');
  const [ivDate, setIvDate] = useState(todayCareerIso());
  const [ivInterviewer, setIvInterviewer] = useState('');
  const [ivNotes, setIvNotes] = useState('');
  const [ivOutcome, setIvOutcome] = useState<JobInterviewRecord['outcome']>('pending');
  const [busy, setBusy] = useState(false);

  if (!application) return null;

  const linkedIncome = application.linkedIncomeSourceId
    ? incomeSources.find((s) => s.id === application.linkedIncomeSourceId)
    : null;

  const handleAddDoc = async (e: FormEvent) => {
    e.preventDefault();
    if (!docLabel.trim()) return;
    setBusy(true);
    try {
      await onUpdate({
        ...application,
        documents: [
          ...application.documents,
          {
            id: makeCareerId('jdoc'),
            label: docLabel.trim(),
            urlOrNote: docUrl.trim(),
            addedAt: new Date().toISOString(),
          },
        ],
      });
      setDocLabel('');
      setDocUrl('');
    } finally {
      setBusy(false);
    }
  };

  const handleAddInterview = async (e: FormEvent) => {
    e.preventDefault();
    if (!ivDate) return;
    setBusy(true);
    try {
      const next: JobInterviewRecord = {
        id: makeCareerId('jiv'),
        type: ivType,
        stage: ivStage.trim() || (ivType === 'assessment' ? 'Online Assessment' : 'Interview'),
        date: ivDate,
        interviewer: ivInterviewer.trim(),
        preparationNotes: ivNotes.trim(),
        questionsAsked: '',
        feedback: '',
        outcome: ivOutcome,
        followUpAction: '',
      };
      await onUpdate({
        ...application,
        interviews: [...application.interviews, next].sort((a, b) =>
          b.date.localeCompare(a.date),
        ),
      });
      setIvStage('');
      setIvInterviewer('');
      setIvNotes('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <ModalShell
        open={open}
        onClose={onClose}
        title={`${application.company} — ${application.jobTitle}`}
        description={`${EMPLOYMENT_TYPE_LABELS[application.employmentType]}${
          application.location ? ` · ${application.location}` : ''
        }`}
        maxWidthClass="max-w-3xl"
      >
        <div className="flex flex-col gap-5">
          {/* Status / Stage quick controls */}
          <div className="grid gap-3 rounded-2xl bg-subtle p-4 sm:grid-cols-3">
            <label className="flex flex-col gap-1 text-xs font-semibold text-text-secondary">
              <span>Status</span>
              <select
                value={application.status}
                onChange={(e) =>
                  void onUpdate({
                    ...application,
                    status: e.target.value as JobApplicationStatus,
                  })
                }
                className={inputCls}
              >
                {Object.entries(JOB_STATUS_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 text-xs font-semibold text-text-secondary">
              <span>Recruitment stage</span>
              <select
                value={application.recruitmentStage}
                onChange={(e) =>
                  void onUpdate({ ...application, recruitmentStage: e.target.value })
                }
                className={inputCls}
              >
                <option value="">Unspecified</option>
                {stages.map((s) => (
                  <option key={s.id} value={s.name}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>

            <div className="flex flex-col justify-between gap-1 text-xs">
              <span className="font-semibold text-text-secondary">Follow-up</span>
              <button
                type="button"
                onClick={() =>
                  void onUpdate({
                    ...application,
                    followUpCompleted: !application.followUpCompleted,
                  })
                }
                className={`pressable inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold ${
                  application.followUpCompleted
                    ? 'border-success-text bg-success-bg text-success-text'
                    : 'border-border-strong bg-surface text-text-primary hover:bg-accent-soft'
                }`}
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                {application.followUpCompleted
                  ? 'Follow-up done'
                  : application.nextFollowUpDate
                    ? `Due ${application.nextFollowUpDate}`
                    : 'Mark follow-up done'}
              </button>
            </div>
          </div>

          <dl className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
            <div>
              <dt className="text-text-muted">Date applied</dt>
              <dd className="tabular-nums font-semibold text-text-primary">
                {application.dateApplied || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-text-muted">Deadline</dt>
              <dd className="tabular-nums font-semibold text-text-primary">
                {application.deadline || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-text-muted">Salary / Comp</dt>
              <dd className="font-semibold text-text-primary">{application.salary || '—'}</dd>
            </div>
            <div>
              <dt className="text-text-muted">Contact / Recruiter</dt>
              <dd className="font-semibold text-text-primary">{application.contact || '—'}</dd>
            </div>
          </dl>

          <div className="flex flex-wrap gap-2">
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${JOB_STATUS_BADGE_CLASS[application.status]}`}
            >
              {JOB_STATUS_LABELS[application.status]}
            </span>
            {application.jobUrl ? (
              <a
                href={application.jobUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent-text hover:underline"
              >
                Job description <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            ) : null}
            {application.applicationUrl ? (
              <a
                href={application.applicationUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent-text hover:underline"
              >
                Portal link <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            ) : null}
            {linkedIncome ? (
              <span className="rounded-full bg-success-bg px-3 py-1 text-xs font-semibold text-success-text">
                Income source: {linkedIncome.name}
              </span>
            ) : null}
          </div>

          {application.notes ? (
            <div className="rounded-2xl bg-subtle p-3.5 text-xs">
              <p className="font-semibold text-text-secondary">Notes</p>
              <p className="mt-1 whitespace-pre-wrap text-sm text-text-primary">
                {application.notes}
              </p>
            </div>
          ) : null}

          {/* Documents Used */}
          <section className="flex flex-col gap-2.5">
            <h3 className="text-sm font-semibold text-text-primary">
              Application documents ({application.documents.length})
            </h3>
            <form onSubmit={(e) => void handleAddDoc(e)} className="flex flex-col gap-2 sm:flex-row">
              <input
                placeholder="Document label (e.g., CV v3 - Strategy)"
                value={docLabel}
                onChange={(e) => setDocLabel(e.target.value)}
                className={inputCls}
              />
              <input
                placeholder="Link or note (optional)"
                value={docUrl}
                onChange={(e) => setDocUrl(e.target.value)}
                className={inputCls}
              />
              <button
                type="submit"
                disabled={busy || !docLabel.trim()}
                className="pressable inline-flex min-h-10 shrink-0 cursor-pointer items-center justify-center gap-1 rounded-xl bg-accent px-3.5 text-xs font-semibold text-accent-ink disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add
              </button>
            </form>
            {application.documents.length > 0 ? (
              <ul className="flex flex-col gap-1.5">
                {application.documents.map((d) => (
                  <li
                    key={d.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-subtle px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-text-primary">{d.label}</p>
                      {d.urlOrNote ? (
                        <p className="truncate text-text-secondary">{d.urlOrNote}</p>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void onUpdate({
                          ...application,
                          documents: application.documents.filter((x) => x.id !== d.id),
                        })
                      }
                      aria-label={`Remove ${d.label}`}
                      className="pressable inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-danger-bg hover:text-danger-text"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>

          {/* Assessments & Interviews History */}
          <section className="flex flex-col gap-2.5">
            <h3 className="text-sm font-semibold text-text-primary">
              Assessments & interviews ({application.interviews.length})
            </h3>
            <form
              onSubmit={(e) => void handleAddInterview(e)}
              className="flex flex-col gap-2 rounded-2xl bg-subtle p-3.5"
            >
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <select
                  value={ivType}
                  onChange={(e) => setIvType(e.target.value as 'interview' | 'assessment')}
                  className={inputCls}
                >
                  <option value="interview">Interview</option>
                  <option value="assessment">Assessment</option>
                </select>
                <input
                  placeholder="Stage (e.g., HR Call)"
                  value={ivStage}
                  onChange={(e) => setIvStage(e.target.value)}
                  className={inputCls}
                />
                <input
                  type="date"
                  value={ivDate}
                  onChange={(e) => setIvDate(e.target.value)}
                  className={inputCls}
                  required
                />
                <select
                  value={ivOutcome}
                  onChange={(e) => setIvOutcome(e.target.value as JobInterviewRecord['outcome'])}
                  className={inputCls}
                >
                  <option value="pending">Pending</option>
                  <option value="passed">Passed</option>
                  <option value="failed">Failed</option>
                  <option value="rescheduled">Rescheduled</option>
                </select>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  placeholder="Interviewer / contact (optional)"
                  value={ivInterviewer}
                  onChange={(e) => setIvInterviewer(e.target.value)}
                  className={inputCls}
                />
                <input
                  placeholder="Prep notes or questions asked"
                  value={ivNotes}
                  onChange={(e) => setIvNotes(e.target.value)}
                  className={inputCls}
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="pressable inline-flex min-h-9 w-fit cursor-pointer items-center gap-1 rounded-xl bg-accent px-3.5 text-xs font-semibold text-accent-ink"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add round
              </button>
            </form>

            {application.interviews.length > 0 ? (
              <ul className="flex flex-col gap-2">
                {application.interviews.map((iv) => (
                  <li
                    key={iv.id}
                    className="flex items-start justify-between gap-3 rounded-xl bg-subtle px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-text-primary">
                        {iv.stage} ({iv.type}) · <span className="tabular-nums">{iv.date}</span>
                      </p>
                      <p className="text-text-secondary">
                        Outcome: <strong className="capitalize">{iv.outcome}</strong>
                        {iv.interviewer ? ` · ${iv.interviewer}` : ''}
                      </p>
                      {iv.preparationNotes ? (
                        <p className="mt-1 text-text-primary">{iv.preparationNotes}</p>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void onUpdate({
                          ...application,
                          interviews: application.interviews.filter((x) => x.id !== iv.id),
                        })
                      }
                      aria-label="Remove interview round"
                      className="pressable inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-danger-bg hover:text-danger-text"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>

          <div className="flex items-center justify-between gap-2 border-t border-border-subtle pt-4">
            <button
              type="button"
              onClick={() => onEdit(application)}
              className="pressable inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-border-strong bg-subtle px-3.5 text-xs font-semibold text-text-primary hover:bg-accent-soft"
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              Edit details
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="pressable inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-danger-bg px-3.5 text-xs font-semibold text-danger-text hover:bg-danger-solid hover:text-white"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Delete application
            </button>
          </div>
        </div>
      </ModalShell>

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={async () => {
          setBusy(true);
          try {
            await onDelete(application.id);
            setConfirmDelete(false);
            onClose();
          } finally {
            setBusy(false);
          }
        }}
        title="Delete job application?"
        description={`Remove "${application.company} — ${application.jobTitle}" and all its documents and interview records?`}
        confirmLabel="Delete"
        busy={busy}
      />
    </>
  );
}