import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { BookOpenCheck, CheckCircle2, Save, Trash2 } from 'lucide-react';
import {
  MONTH_LABELS,
  QUARTER_LABELS,
  REVIEW_PERIOD_LABELS,
} from '../constants';
import { formatShortDate, getCurrentQuarter, getWeekStartIso } from '../dates';
import { goalsRepository } from '../repository';
import { useAnnualGoals } from '../useAnnualGoals';
import { AnnualGoalsNav } from '../components/AnnualGoalsNav';
import { ConfirmDialog } from '@/modules/content/components/ConfirmDialog';
import type { GoalReview, ReviewPeriodType } from '../types';

interface ReviewDraft {
  accomplished: string;
  incomplete: string;
  progressedGoals: string;
  behindGoals: string;
  challenges: string;
  lessonsLearned: string;
  nextFocus: string;
  reflection: string;
}

const EMPTY_DRAFT: ReviewDraft = {
  accomplished: '',
  incomplete: '',
  progressedGoals: '',
  behindGoals: '',
  challenges: '',
  lessonsLearned: '',
  nextFocus: '',
  reflection: '',
};

const PROMPT_LABELS: Record<ReviewPeriodType, Array<[keyof ReviewDraft, string]>> = {
  weekly: [
    ['accomplished', 'What I accomplished this week'],
    ['progressedGoals', 'Objectives I made progress on'],
    ['incomplete', 'What I did not complete'],
    ['challenges', 'Challenges faced'],
    ['nextFocus', 'Focus for next week'],
    ['reflection', 'Personal reflection'],
  ],
  monthly: [
    ['accomplished', 'Monthly objectives & milestones achieved'],
    ['progressedGoals', 'Goals that made strong progress'],
    ['behindGoals', 'Goals that fell behind'],
    ['challenges', 'Challenges encountered'],
    ['lessonsLearned', 'Lessons learned'],
    ['nextFocus', 'Priorities for next month'],
  ],
  quarterly: [
    ['accomplished', 'Objectives & milestones completed this quarter'],
    ['incomplete', 'Objectives not completed / to carry over'],
    ['progressedGoals', 'Progress across annual goals'],
    ['behindGoals', 'Goals needing more attention'],
    ['lessonsLearned', 'Changes in priorities & lessons learned'],
    ['reflection', 'Quarterly reflection'],
  ],
  annual: [
    ['accomplished', 'Goals achieved & major milestones'],
    ['progressedGoals', 'Goals partially achieved'],
    ['incomplete', 'Goals not achieved'],
    ['lessonsLearned', 'Key lessons learned this year'],
    ['nextFocus', 'What to carry into next year'],
    ['reflection', 'Overall annual reflection'],
  ],
};

function computePeriodKey(
  periodType: ReviewPeriodType,
  year: number,
  quarter: number,
  month: number,
  weekStart: string,
): string {
  if (periodType === 'annual') return `${year}`;
  if (periodType === 'quarterly') return `${year}-Q${quarter}`;
  if (periodType === 'monthly') return `${year}-${String(month).padStart(2, '0')}`;
  return weekStart;
}

function formatPeriodDisplay(review: Pick<GoalReview, 'periodType' | 'year' | 'periodKey'>): string {
  if (review.periodType === 'annual') return `${review.year} Annual Review`;
  if (review.periodType === 'quarterly') return `${review.periodKey} Review`;
  if (review.periodType === 'monthly') {
    const [, monthStr] = review.periodKey.split('-');
    const idx = Math.max(0, Math.min(11, Number(monthStr) - 1));
    return `${MONTH_LABELS[idx]} ${review.year}`;
  }
  return `Week of ${formatShortDate(review.periodKey)}`;
}

export function ReviewsPage() {
  const { selectedYear, setSelectedYear, availableYears, snapshot, metrics, loading, refresh } =
    useAnnualGoals();

  const [periodType, setPeriodType] = useState<ReviewPeriodType>('monthly');
  const [quarter, setQuarter] = useState<number>(() => getCurrentQuarter());
  const [month, setMonth] = useState<number>(() => new Date().getMonth() + 1);
  const [weekStart, setWeekStart] = useState<string>(() => getWeekStartIso());

  const [draft, setDraft] = useState<ReviewDraft>(EMPTY_DRAFT);
  const [saving, setSaving] = useState(false);
  const [deletingReview, setDeletingReview] = useState<GoalReview | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const periodKey = computePeriodKey(periodType, selectedYear, quarter, month, weekStart);

  const existingReview = useMemo(
    () =>
      snapshot.reviews.find(
        (r) => r.periodType === periodType && r.periodKey === periodKey,
      ) ?? null,
    [snapshot.reviews, periodType, periodKey],
  );

  useEffect(() => {
    if (existingReview) {
      setDraft({
        accomplished: existingReview.accomplished,
        incomplete: existingReview.incomplete,
        progressedGoals: existingReview.progressedGoals,
        behindGoals: existingReview.behindGoals,
        challenges: existingReview.challenges,
        lessonsLearned: existingReview.lessonsLearned,
        nextFocus: existingReview.nextFocus,
        reflection: existingReview.reflection,
      });
    } else {
      setDraft(EMPTY_DRAFT);
    }
  }, [existingReview, periodType, periodKey]);

  const savedReviews = useMemo(
    () =>
      [...snapshot.reviews].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [snapshot.reviews],
  );

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      await goalsRepository.saveReview({
        id: existingReview?.id,
        year: selectedYear,
        periodType,
        periodKey,
        ...draft,
        completionSnapshot: metrics.overallCompletion,
      });
      setFeedback(`Saved ${REVIEW_PERIOD_LABELS[periodType].toLowerCase()} for ${periodKey}.`);
      await refresh();
    } finally {
      setSaving(false);
    }
  };

  const handleSelectSaved = (review: GoalReview) => {
    setSelectedYear(review.year);
    setPeriodType(review.periodType);
    if (review.periodType === 'quarterly') {
      const q = Number(review.periodKey.split('-Q')[1]);
      if (q >= 1 && q <= 4) setQuarter(q);
    } else if (review.periodType === 'monthly') {
      const m = Number(review.periodKey.split('-')[1]);
      if (m >= 1 && m <= 12) setMonth(m);
    } else if (review.periodType === 'weekly') {
      setWeekStart(review.periodKey);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <AnnualGoalsNav />

      <header className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:flex-row sm:items-start sm:justify-between sm:p-6">
        <div className="flex min-w-0 items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent-text">
            <BookOpenCheck className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h1 className="text-balance text-2xl font-semibold tracking-tight text-text-primary sm:text-3xl">
              Reviews & Reflections
            </h1>
            <p className="text-pretty text-sm text-text-secondary sm:text-base">
              Evaluate real progress across weekly, monthly, quarterly, and annual cycles. Past
              reviews stay archived for reference.
            </p>
          </div>
        </div>

        <select
          aria-label="Review year"
          value={selectedYear}
          onChange={(e) => setSelectedYear(Number(e.target.value))}
          className="tabular-nums min-h-10 self-start rounded-xl border border-border-strong bg-subtle px-3 text-base font-semibold text-text-primary sm:text-sm"
        >
          {availableYears.map((yr) => (
            <option key={yr} value={yr}>
              {yr}
            </option>
          ))}
        </select>
      </header>

      {feedback ? (
        <div
          role="status"
          aria-live="polite"
          className="card-surface flex items-center justify-between gap-3 rounded-2xl bg-success-bg px-4 py-3 text-sm font-medium text-success-text"
        >
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            {feedback}
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="cursor-pointer text-xs font-semibold underline"
          >
            Dismiss
          </button>
        </div>
      ) : (
        <div role="status" aria-live="polite" className="sr-only" />
      )}

      <div className="grid gap-4 lg:grid-cols-12">
        {/* Main Review Editor */}
        <form
          onSubmit={(e) => void handleSave(e)}
          className="card-surface flex flex-col gap-5 rounded-3xl p-5 sm:p-6 lg:col-span-8"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
            <div role="group" aria-label="Review period type" className="inline-flex flex-wrap rounded-xl bg-subtle p-1">
              {(['weekly', 'monthly', 'quarterly', 'annual'] as ReviewPeriodType[]).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setPeriodType(type)}
                  aria-pressed={periodType === type}
                  className={`pressable min-h-8 cursor-pointer rounded-lg px-3 text-xs font-semibold capitalize ${
                    periodType === type
                      ? 'bg-accent-soft text-accent-text'
                      : 'text-text-secondary hover:text-text-primary'
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              {periodType === 'quarterly' ? (
                <select
                  aria-label="Select quarter"
                  value={quarter}
                  onChange={(e) => setQuarter(Number(e.target.value))}
                  className="min-h-9 rounded-xl border border-border-subtle bg-surface px-3 text-base text-text-primary sm:text-xs"
                >
                  {Object.entries(QUARTER_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              ) : periodType === 'monthly' ? (
                <select
                  aria-label="Select month"
                  value={month}
                  onChange={(e) => setMonth(Number(e.target.value))}
                  className="min-h-9 rounded-xl border border-border-subtle bg-surface px-3 text-base text-text-primary sm:text-xs"
                >
                  {MONTH_LABELS.map((label, idx) => (
                    <option key={label} value={idx + 1}>
                      {label}
                    </option>
                  ))}
                </select>
              ) : periodType === 'weekly' ? (
                <input
                  type="date"
                  aria-label="Select week start Monday"
                  value={weekStart}
                  onChange={(e) => setWeekStart(e.target.value)}
                  className="min-h-9 rounded-xl border border-border-subtle bg-surface px-3 text-base text-text-primary sm:text-xs"
                />
              ) : null}

              <button
                type="submit"
                disabled={saving}
                className="pressable inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-4 text-xs font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60"
              >
                <Save className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                {saving ? 'Saving…' : existingReview ? 'Update review' : 'Save review'}
              </button>
            </div>
          </div>

          {/* Live Period Snapshot */}
          <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-xl bg-subtle px-3 py-2">
              <dt className="text-[11px] text-text-muted">Year completion</dt>
              <dd className="tabular-nums text-base font-semibold text-accent-text">
                {metrics.overallCompletion}%
              </dd>
            </div>
            <div className="rounded-xl bg-subtle px-3 py-2">
              <dt className="text-[11px] text-text-muted">Achieved</dt>
              <dd className="tabular-nums text-base font-semibold text-success-text">
                {metrics.completedCount}
              </dd>
            </div>
            <div className="rounded-xl bg-subtle px-3 py-2">
              <dt className="text-[11px] text-text-muted">In progress</dt>
              <dd className="tabular-nums text-base font-semibold text-text-primary">
                {metrics.inProgressCount}
              </dd>
            </div>
            <div className="rounded-xl bg-subtle px-3 py-2">
              <dt className="text-[11px] text-text-muted">Active goals</dt>
              <dd className="tabular-nums text-base font-semibold text-text-primary">
                {metrics.totalGoals}
              </dd>
            </div>
          </dl>

          <div className="grid gap-4 sm:grid-cols-2">
            {PROMPT_LABELS[periodType].map(([field, label]) => (
              <div key={field} className="flex flex-col gap-1.5">
                <label htmlFor={`rev-${field}`} className="text-sm font-medium text-text-primary">
                  {label}
                </label>
                <textarea
                  id={`rev-${field}`}
                  rows={3}
                  value={draft[field]}
                  onChange={(e) => setDraft((prev) => ({ ...prev, [field]: e.target.value }))}
                  placeholder="Write your notes…"
                  className="rounded-xl border border-border-subtle bg-surface px-3.5 py-2.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
                />
              </div>
            ))}
          </div>
        </form>

        {/* Past Reviews Archive */}
        <aside
          aria-labelledby="past-reviews-heading"
          className="card-surface flex flex-col gap-3 rounded-3xl p-5 sm:p-6 lg:col-span-4"
        >
          <h2 id="past-reviews-heading" className="text-base font-semibold text-text-primary">
            Past reviews
          </h2>

          {loading ? (
            <p className="text-sm text-text-secondary">Loading reviews…</p>
          ) : savedReviews.length === 0 ? (
            <p className="rounded-2xl bg-subtle p-4 text-sm text-text-secondary">
              Saved weekly, monthly, quarterly, and annual reviews will appear here so you can
              revisit your progress anytime.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {savedReviews.map((review) => {
                const isActive = existingReview?.id === review.id;
                return (
                  <li
                    key={review.id}
                    className={`flex items-center justify-between gap-2 rounded-2xl p-3 ${
                      isActive ? 'bg-accent-soft' : 'bg-subtle'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectSaved(review)}
                      className="min-w-0 flex-1 cursor-pointer text-start"
                    >
                      <p className="truncate text-sm font-semibold text-text-primary">
                        {formatPeriodDisplay(review)}
                      </p>
                      <p className="tabular-nums text-[11px] text-text-secondary">
                        {review.periodType}
                        {review.completionSnapshot !== null
                          ? ` · ${review.completionSnapshot}% snapshot`
                          : ''}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingReview(review)}
                      aria-label={`Delete ${formatPeriodDisplay(review)}`}
                      className="pressable inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-danger-bg hover:text-danger-text"
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>
      </div>

      <ConfirmDialog
        open={Boolean(deletingReview)}
        onClose={() => setDeletingReview(null)}
        onConfirm={async () => {
          if (!deletingReview) return;
          await goalsRepository.deleteReview(deletingReview.id);
          setDeletingReview(null);
          setFeedback('Deleted review.');
          await refresh();
        }}
        title="Delete review?"
        description="This saved reflection will be permanently deleted."
        confirmLabel="Delete review"
      />
    </div>
  );
}
