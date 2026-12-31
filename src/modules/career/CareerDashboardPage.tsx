import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Award,
  BookOpen,
  Briefcase,
  Compass,
  FileText,
  GraduationCap,
  Plus,
  Sparkles,
} from 'lucide-react';
import { JOB_STATUS_LABELS, SKILL_PROFICIENCY_SCORE } from './constants';
import { todayCareerIso } from './repository';
import { useCareer } from './useCareer';

const QUICK_ACTIONS = [
  { label: 'Career goal', to: '/career/development?tab=goals&new=1', icon: Compass },
  { label: 'Add skill', to: '/career/development?tab=skills&new=1', icon: Sparkles },
  { label: 'Course / cert', to: '/career/development?tab=certifications&new=1', icon: Award },
  { label: 'Job application', to: '/career/applications?new=1', icon: Briefcase },
  { label: 'Academic exam', to: '/career/academics?tab=exams&new=1', icon: GraduationCap },
  { label: 'Career note', to: '/career/notes?new=1', icon: FileText },
] as const;

export function CareerDashboardPage() {
  const { snapshot, loading, error, refresh } = useCareer();
  const today = todayCareerIso();

  const stats = useMemo(() => {
    const activeGoals = snapshot.goals.filter(
      (g) => !g.archivedAt && g.status !== 'completed' && g.status !== 'archived',
    ).length;
    const skillsDeveloping = snapshot.skills.filter((s) => s.learningStatus === 'developing').length;
    const coursesInProgress = snapshot.courses.filter((c) => c.status === 'in_progress').length;
    const coursesCompleted = snapshot.courses.filter((c) => c.status === 'completed').length;
    const certsInProgress = snapshot.certifications.filter((c) =>
      ['planned', 'preparing', 'registered', 'exam_scheduled'].includes(c.status),
    ).length;
    const certsCompleted = snapshot.certifications.filter((c) =>
      ['completed', 'passed'].includes(c.status),
    ).length;
    const milestonesAchieved = snapshot.milestones.filter((m) => m.status === 'completed').length;
    const projectsCompleted = snapshot.projects.filter((p) => p.status === 'completed').length;

    const avgSkillPct =
      snapshot.skills.length > 0
        ? Math.round(
            snapshot.skills.reduce(
              (sum, s) => sum + SKILL_PROFICIENCY_SCORE[s.currentLevel],
              0,
            ) / snapshot.skills.length,
          )
        : 0;

    // Applications summary
    const appCounts = {
      total: snapshot.applications.length,
      submitted: snapshot.applications.filter((a) =>
        ['applied', 'under_review', 'assessment', 'interview', 'offer_received', 'rejected', 'no_response'].includes(
          a.status,
        ),
      ).length,
      awaiting: snapshot.applications.filter((a) =>
        ['applied', 'under_review', 'no_response'].includes(a.status),
      ).length,
      assessment: snapshot.applications.filter((a) => a.status === 'assessment').length,
      interview: snapshot.applications.filter((a) => a.status === 'interview').length,
      offers: snapshot.applications.filter((a) => a.status === 'offer_received').length,
      rejected: snapshot.applications.filter((a) => a.status === 'rejected').length,
      withdrawn: snapshot.applications.filter((a) => a.status === 'withdrawn').length,
    };

    const stageMap = new Map<string, number>();
    for (const a of snapshot.applications) {
      if (['rejected', 'withdrawn', 'closed'].includes(a.status)) continue;
      const key = a.recruitmentStage || 'Unspecified';
      stageMap.set(key, (stageMap.get(key) ?? 0) + 1);
    }
    const pipeline = Array.from(stageMap.entries())
      .map(([stage, count]) => ({ stage, count }))
      .sort((a, b) => b.count - a.count);

    // Academics
    const activeExams = snapshot.exams.filter((e) =>
      ['planned', 'preparing', 'registered', 'scheduled'].includes(e.status),
    ).length;
    const passedExams = snapshot.exams.filter((e) =>
      ['completed', 'passed'].includes(e.status),
    ).length;
    const pendingStudy = snapshot.studySessions.filter((s) => !s.completed).length;

    // Upcoming events across module
    const upcoming: Array<{ id: string; title: string; kind: string; date: string; to: string }> = [];
    for (const cert of snapshot.certifications) {
      if (cert.examDate && cert.examDate >= today) {
        upcoming.push({
          id: `cert-${cert.id}`,
          title: cert.name,
          kind: 'Certification exam',
          date: cert.examDate,
          to: '/career/development?tab=certifications',
        });
      }
    }
    for (const c of snapshot.courses) {
      if (c.expectedCompletionDate && c.expectedCompletionDate >= today && c.status !== 'completed') {
        upcoming.push({
          id: `crs-${c.id}`,
          title: c.name,
          kind: 'Course target',
          date: c.expectedCompletionDate,
          to: '/career/development?tab=courses',
        });
      }
    }
    for (const m of snapshot.milestones) {
      if (m.targetDate && m.targetDate >= today && m.status !== 'completed') {
        upcoming.push({
          id: `ms-${m.id}`,
          title: m.title,
          kind: 'Career milestone',
          date: m.targetDate,
          to: '/career/development?tab=milestones',
        });
      }
    }
    for (const n of snapshot.networking) {
      if (n.followUpDate && n.followUpDate >= today && n.followUpStatus === 'pending') {
        upcoming.push({
          id: `net-${n.id}`,
          title: n.title,
          kind: 'Networking follow-up',
          date: n.followUpDate,
          to: '/career/development?tab=networking',
        });
      }
    }
    for (const a of snapshot.applications) {
      if (a.deadline && a.deadline >= today && ['interested', 'to_apply', 'preparing'].includes(a.status)) {
        upcoming.push({
          id: `ad-${a.id}`,
          title: `${a.company} — ${a.jobTitle}`,
          kind: 'Application deadline',
          date: a.deadline,
          to: `/career/applications?item=${encodeURIComponent(a.id)}`,
        });
      }
      if (a.nextFollowUpDate && a.nextFollowUpDate >= today && !a.followUpCompleted) {
        upcoming.push({
          id: `af-${a.id}`,
          title: `${a.company} — ${a.jobTitle}`,
          kind: 'Application follow-up',
          date: a.nextFollowUpDate,
          to: `/career/applications?item=${encodeURIComponent(a.id)}`,
        });
      }
      for (const iv of a.interviews) {
        if (iv.date && iv.date >= today && iv.outcome === 'pending') {
          upcoming.push({
            id: `iv-${iv.id}`,
            title: `${a.company} (${iv.stage || iv.type})`,
            kind: iv.type === 'assessment' ? 'Assessment' : 'Interview',
            date: iv.date,
            to: `/career/applications?item=${encodeURIComponent(a.id)}`,
          });
        }
      }
    }
    for (const ex of snapshot.exams) {
      if (ex.examDate && ex.examDate >= today) {
        upcoming.push({
          id: `ex-${ex.id}`,
          title: ex.name,
          kind: 'Exam date',
          date: ex.examDate,
          to: '/career/academics?tab=exams',
        });
      }
      if (ex.registrationDeadline && ex.registrationDeadline >= today && ex.registrationStatus === 'not_registered') {
        upcoming.push({
          id: `exr-${ex.id}`,
          title: `${ex.name} (Registration)`,
          kind: 'Exam deadline',
          date: ex.registrationDeadline,
          to: '/career/academics?tab=exams',
        });
      }
    }
    upcoming.sort((a, b) => a.date.localeCompare(b.date));

    // Recent activity
    const recent: Array<{ id: string; title: string; kind: string; updatedAt: string; to: string }> = [
      ...snapshot.applications.map((a) => ({
        id: `a-${a.id}`,
        title: `${a.company} — ${a.jobTitle} (${JOB_STATUS_LABELS[a.status]})`,
        kind: 'Application',
        updatedAt: a.updatedAt,
        to: `/career/applications?item=${encodeURIComponent(a.id)}`,
      })),
      ...snapshot.courses.map((c) => ({
        id: `c-${c.id}`,
        title: c.name,
        kind: 'Course',
        updatedAt: c.updatedAt,
        to: '/career/development?tab=courses',
      })),
      ...snapshot.certifications.map((c) => ({
        id: `cert-${c.id}`,
        title: c.name,
        kind: 'Certification',
        updatedAt: c.updatedAt,
        to: '/career/development?tab=certifications',
      })),
      ...snapshot.goals.map((g) => ({
        id: `g-${g.id}`,
        title: g.title,
        kind: 'Career goal',
        updatedAt: g.updatedAt,
        to: '/career/development?tab=goals',
      })),
      ...snapshot.notes.map((n) => ({
        id: `n-${n.id}`,
        title: n.title,
        kind: 'Note',
        updatedAt: n.updatedAt,
        to: `/career/notes?note=${encodeURIComponent(n.id)}`,
      })),
    ]
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, 6);

    return {
      activeGoals,
      skillsDeveloping,
      coursesInProgress,
      coursesCompleted,
      certsInProgress,
      certsCompleted,
      milestonesAchieved,
      projectsCompleted,
      avgSkillPct,
      appCounts,
      pipeline,
      activeExams,
      passedExams,
      pendingStudy,
      upcoming: upcoming.slice(0, 8),
      recent,
    };
  }, [snapshot, today]);

  const maxPipeline = Math.max(1, ...stats.pipeline.map((p) => p.count));
  const coursePct =
    snapshot.courses.length > 0
      ? Math.round((stats.coursesCompleted / snapshot.courses.length) * 100)
      : 0;
  const certPct =
    snapshot.certifications.length > 0
      ? Math.round((stats.certsCompleted / snapshot.certifications.length) * 100)
      : 0;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      {/* Header */}
      <header className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:p-7">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-accent-text shadow-[inset_0_1px_0_rgba(255,255,255,0.78)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]">
              <GraduationCap className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="text-balance text-2xl font-semibold tracking-tight text-text-primary sm:text-3xl">
                Career & Academics
              </h1>
              <p className="text-pretty max-w-[65ch] text-sm leading-relaxed text-text-secondary sm:text-base">
                {snapshot.profile.currentTitle
                  ? `${snapshot.profile.currentTitle}${
                      snapshot.profile.targetRoles ? ` → ${snapshot.profile.targetRoles}` : ''
                    }`
                  : 'Plan your career direction, track skills and certifications, manage job applications, and stay on top of examinations.'}
              </p>
            </div>
          </div>

          <Link
            to="/career/applications?new=1"
            className="pressable inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 self-start rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover lg:self-auto"
          >
            <Plus className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
            Log application
          </Link>
        </div>

        <nav aria-label="Career quick actions" className="flex flex-wrap gap-2 border-t border-border-subtle pt-4">
          {QUICK_ACTIONS.map((a) => {
            const Icon = a.icon;
            return (
              <Link
                key={a.label}
                to={a.to}
                className="pressable inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-border-strong bg-subtle px-3 text-xs font-medium text-text-primary hover:bg-accent-soft hover:text-accent-text"
              >
                <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span className="whitespace-nowrap">{a.label}</span>
              </Link>
            );
          })}
        </nav>
      </header>

      {error ? (
        <div
          role="alert"
          className="card-surface flex flex-col gap-3 rounded-2xl border-danger-text/30 bg-danger-bg p-5 sm:flex-row sm:items-center sm:justify-between"
        >
          <span className="inline-flex items-start gap-2.5 text-sm text-danger-text">
            <AlertCircle className="mt-0.5 h-4.5 w-4.5 shrink-0" aria-hidden="true" />
            {error}
          </span>
          <button
            type="button"
            onClick={() => void refresh()}
            className="pressable min-h-10 cursor-pointer rounded-xl bg-danger-solid px-4 text-sm font-semibold text-white"
          >
            Try again
          </button>
        </div>
      ) : null}

      {/* A. Career Overview Cards */}
      <section aria-label="Career and academic overview">
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <li className="card-surface rounded-2xl p-4">
            <p className="text-xs text-text-secondary">Career goals</p>
            <p className="tabular-nums mt-1 text-2xl font-semibold text-text-primary">
              {loading ? '—' : stats.activeGoals}
            </p>
            <p className="text-[11px] text-text-muted">Active</p>
          </li>
          <li className="card-surface rounded-2xl p-4">
            <p className="text-xs text-text-secondary">Skills developing</p>
            <p className="tabular-nums mt-1 text-2xl font-semibold text-accent-text">
              {loading ? '—' : stats.skillsDeveloping}
            </p>
            <p className="text-[11px] text-text-muted">of {snapshot.skills.length} total</p>
          </li>
          <li className="card-surface rounded-2xl p-4">
            <p className="text-xs text-text-secondary">Courses active</p>
            <p className="tabular-nums mt-1 text-2xl font-semibold text-text-primary">
              {loading ? '—' : stats.coursesInProgress}
            </p>
            <p className="text-[11px] text-text-muted">{stats.coursesCompleted} completed</p>
          </li>
          <li className="card-surface rounded-2xl p-4">
            <p className="text-xs text-text-secondary">Certifications</p>
            <p className="tabular-nums mt-1 text-2xl font-semibold text-success-text">
              {loading ? '—' : stats.certsCompleted}
            </p>
            <p className="text-[11px] text-text-muted">{stats.certsInProgress} in progress</p>
          </li>
          <li className="card-surface rounded-2xl p-4">
            <p className="text-xs text-text-secondary">Applications</p>
            <p className="tabular-nums mt-1 text-2xl font-semibold text-accent-text">
              {loading ? '—' : stats.appCounts.submitted}
            </p>
            <p className="text-[11px] text-text-muted">{stats.appCounts.awaiting} awaiting reply</p>
          </li>
          <li className="card-surface rounded-2xl p-4">
            <p className="text-xs text-text-secondary">Interviews</p>
            <p className="tabular-nums mt-1 text-2xl font-semibold text-warning-text">
              {loading ? '—' : stats.appCounts.interview}
            </p>
            <p className="text-[11px] text-text-muted">{stats.appCounts.offers} offers</p>
          </li>
        </ul>
      </section>

      {/* Progress & Pipeline */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* C. Career Development Progress */}
        <section className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:p-6 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-text-primary">Development progress</h2>
            <Link
              to="/career/development"
              className="inline-flex items-center gap-1 text-xs font-semibold text-accent-text hover:underline"
            >
              Open
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="flex flex-col gap-3.5 text-xs">
            {[
              { label: 'Average skill proficiency', pct: stats.avgSkillPct, meta: `${snapshot.skills.length} skills` },
              { label: 'Course completion', pct: coursePct, meta: `${stats.coursesCompleted}/${snapshot.courses.length}` },
              { label: 'Certification completion', pct: certPct, meta: `${stats.certsCompleted}/${snapshot.certifications.length}` },
            ].map((bar) => (
              <div key={bar.label} className="flex flex-col gap-1">
                <div className="flex justify-between gap-2">
                  <span className="font-medium text-text-primary">{bar.label}</span>
                  <span className="tabular-nums text-text-secondary">
                    {bar.pct}% ({bar.meta})
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-subtle">
                  <div
                    className="h-full rounded-full bg-accent transition-[width] duration-300 ease-[var(--ease-out)] motion-reduce:transition-none"
                    style={{ width: `${bar.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="tabular-nums grid grid-cols-2 gap-2 border-t border-border-subtle pt-3 text-xs">
            <div className="rounded-xl bg-subtle p-3">
              <p className="text-text-muted">Portfolio projects</p>
              <p className="mt-0.5 text-base font-semibold text-text-primary">
                {stats.projectsCompleted} / {snapshot.projects.length}
              </p>
            </div>
            <div className="rounded-xl bg-subtle p-3">
              <p className="text-text-muted">Milestones achieved</p>
              <p className="mt-0.5 text-base font-semibold text-text-primary">
                {stats.milestonesAchieved} / {snapshot.milestones.length}
              </p>
            </div>
          </div>
        </section>

        {/* D. Job Application Overview */}
        <section className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:p-6 lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-text-primary">Job application pipeline</h2>
            <Link
              to="/career/applications"
              className="inline-flex items-center gap-1 text-xs font-semibold text-accent-text hover:underline"
            >
              Tracker
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="tabular-nums grid grid-cols-2 gap-2 sm:grid-cols-4 text-xs">
            <div className="rounded-xl bg-subtle p-2.5">
              <p className="text-text-muted">Total</p>
              <p className="text-lg font-semibold text-text-primary">{stats.appCounts.total}</p>
            </div>
            <div className="rounded-xl bg-subtle p-2.5">
              <p className="text-text-muted">Assessment</p>
              <p className="text-lg font-semibold text-warning-text">{stats.appCounts.assessment}</p>
            </div>
            <div className="rounded-xl bg-subtle p-2.5">
              <p className="text-text-muted">Offers</p>
              <p className="text-lg font-semibold text-success-text">{stats.appCounts.offers}</p>
            </div>
            <div className="rounded-xl bg-subtle p-2.5">
              <p className="text-text-muted">Rejected / Withdrawn</p>
              <p className="text-lg font-semibold text-text-secondary">
                {stats.appCounts.rejected} / {stats.appCounts.withdrawn}
              </p>
            </div>
          </div>

          {stats.pipeline.length === 0 ? (
            <p className="rounded-2xl bg-subtle p-4 text-sm text-text-secondary">
              No active job applications yet. Start tracking roles in Job Applications.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {stats.pipeline.map((row) => (
                <li key={row.stage} className="flex flex-col gap-1">
                  <div className="flex justify-between gap-2 text-xs">
                    <span className="truncate font-medium text-text-primary">{row.stage}</span>
                    <span className="tabular-nums font-semibold text-accent-text">{row.count}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-subtle">
                    <div
                      className="h-full rounded-full bg-accent"
                      style={{ width: `${Math.max(6, (row.count / maxPipeline) * 100)}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* B. Academic Snapshot + E. Upcoming + F. Recent */}
      <div className="grid gap-4 lg:grid-cols-3">
        <section className="card-surface flex flex-col gap-3 rounded-3xl p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-text-primary">Academics snapshot</h2>
            <Link
              to="/career/academics"
              className="text-xs font-semibold text-accent-text hover:underline"
            >
              Manage
            </Link>
          </div>
          <div className="tabular-nums flex flex-col gap-2 text-xs">
            <div className="flex items-center justify-between rounded-xl bg-subtle px-3.5 py-3">
              <span className="inline-flex items-center gap-2 text-text-secondary">
                <GraduationCap className="h-4 w-4 text-accent-text" aria-hidden="true" />
                Active exams
              </span>
              <strong className="text-base text-text-primary">{stats.activeExams}</strong>
            </div>
            <div className="flex items-center justify-between rounded-xl bg-subtle px-3.5 py-3">
              <span className="inline-flex items-center gap-2 text-text-secondary">
                <Award className="h-4 w-4 text-success-text" aria-hidden="true" />
                Passed / completed
              </span>
              <strong className="text-base text-success-text">{stats.passedExams}</strong>
            </div>
            <div className="flex items-center justify-between rounded-xl bg-subtle px-3.5 py-3">
              <span className="inline-flex items-center gap-2 text-text-secondary">
                <BookOpen className="h-4 w-4 text-warning-text" aria-hidden="true" />
                Planned study sessions
              </span>
              <strong className="text-base text-warning-text">{stats.pendingStudy}</strong>
            </div>
            <div className="flex items-center justify-between rounded-xl bg-subtle px-3.5 py-3">
              <span className="inline-flex items-center gap-2 text-text-secondary">
                <FileText className="h-4 w-4 text-text-secondary" aria-hidden="true" />
                Saved notes
              </span>
              <strong className="text-base text-text-primary">{snapshot.notes.length}</strong>
            </div>
          </div>
        </section>

        <section className="card-surface flex flex-col gap-3 rounded-3xl p-5 sm:p-6">
          <h2 className="text-base font-semibold text-text-primary">Upcoming activities</h2>
          {stats.upcoming.length === 0 ? (
            <p className="rounded-2xl bg-subtle p-4 text-sm text-text-secondary">
              No upcoming exams, interviews, deadlines, or follow-ups scheduled yet.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {stats.upcoming.map((item) => (
                <li key={item.id}>
                  <Link
                    to={item.to}
                    className="pressable flex items-center justify-between gap-2 rounded-xl bg-subtle px-3.5 py-2.5 hover:bg-accent-soft"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-text-primary">{item.title}</p>
                      <p className="text-[11px] text-text-muted">{item.kind}</p>
                    </div>
                    <span className="tabular-nums shrink-0 text-[11px] font-semibold text-accent-text">
                      {item.date}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card-surface flex flex-col gap-3 rounded-3xl p-5 sm:p-6">
          <h2 className="text-base font-semibold text-text-primary">Recent activity</h2>
          {stats.recent.length === 0 ? (
            <p className="rounded-2xl bg-subtle p-4 text-sm text-text-secondary">
              Your recently updated goals, applications, courses, and notes will appear here.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {stats.recent.map((item) => (
                <li key={item.id}>
                  <Link
                    to={item.to}
                    className="pressable flex items-center justify-between gap-2 rounded-xl bg-subtle px-3.5 py-2.5 hover:bg-accent-soft"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-text-primary">{item.title}</p>
                      <p className="text-[11px] text-text-muted">{item.kind}</p>
                    </div>
                    <span className="tabular-nums shrink-0 text-[11px] text-text-muted">
                      {item.updatedAt.slice(0, 10)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}