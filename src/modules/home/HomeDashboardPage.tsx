import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  BookOpen,
  Briefcase,
  CalendarCheck2,
  Check,
  CheckCircle2,
  GraduationCap,
  Palette,
  PenTool,
  Plus,
  SlidersHorizontal,
  Target,
  Trash2,
  Wallet,
} from 'lucide-react';
import { ModalShell } from '@/modules/content/components/ModalShell';
import { PRODUCTION_STAGE_LABELS } from '@/modules/content/constants';
import { computeAnnualGoalsDashboardMetrics } from '@/modules/goals/progress';
import { formatHabitScheduleLabel, isHabitScheduledOnDate } from '@/modules/habits/calculations';
import { computeIncomeDashboardSummary, getPeriodRange } from '@/modules/income/calculations';
import { DEFAULT_CURRENCY } from '@/modules/income/constants';
import { formatMoney, formatShortMoney } from '@/modules/income/currency';
import type { CurrencyCode } from '@/modules/income/types';
import { QuickAddModal } from './QuickAddModal';
import { useHomeData, type DailyPriorityItem, type HomeWidgetId } from './useHomeData';

function getGreeting(hour: number): string {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function readPreferredCurrency(): CurrencyCode {
  try {
    const raw = localStorage.getItem('lifeos-income-currency');
    if (raw === 'NGN' || raw === 'USD' || raw === 'GBP' || raw === 'EUR' || raw === 'CAD') {
      return raw;
    }
  } catch {
    // Ignore storage errors
  }
  return DEFAULT_CURRENCY;
}

const SHORTCUTS = [
  { label: 'Mood Board', to: '/mood-board', icon: Palette },
  { label: 'Career & Academics', to: '/career', icon: GraduationCap },
  { label: 'Personal Knowledge', to: '/knowledge', icon: BookOpen },
  { label: 'Habits Tracker', to: '/habits', icon: CalendarCheck2 },
  { label: 'Content Workspace', to: '/content', icon: PenTool },
] as const;

interface TodayEntry {
  id: string;
  title: string;
  source: string;
  time?: string | null;
  statusTag: 'overdue' | 'due_today' | 'scheduled' | 'completed';
  to: string;
  toggle?: () => Promise<void>;
  completed?: boolean;
}

export function HomeDashboardPage() {
  const {
    todayIso,
    data,
    priorities,
    widgets,
    loading,
    error,
    refresh,
    savePriorities,
    saveWidgets,
    toggleTaskCompleted,
    toggleHabitToday,
  } = useHomeData();

  const [now, setNow] = useState(() => new Date());
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Daily Focus priority inputs
  const [priorityDraft, setPriorityDraft] = useState('');
  const [pickTaskId, setPickTaskId] = useState('');

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((cur) => (cur === msg ? null : cur));
    }, 3500);
  };

  const greeting = getGreeting(now.getHours());
  const dateLabel = new Intl.DateTimeFormat(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(now);
  const timeLabel = new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  }).format(now);

  const activeCurrency = readPreferredCurrency();

  // Today's Overview across ALL modules (deduplicated)
  const todayGroups = useMemo(() => {
    if (!data) return [];
    const seen = new Set<string>();
    const addUnique = (arr: TodayEntry[], entry: TodayEntry) => {
      if (seen.has(entry.id)) return;
      seen.add(entry.id);
      arr.push(entry);
    };

    const overdueTasks: TodayEntry[] = [];
    const dueTodayTasks: TodayEntry[] = [];
    for (const t of data.goals.tasks) {
      if (!t.dueDate) continue;
      if (t.dueDate === todayIso) {
        addUnique(dueTodayTasks, {
          id: `task:${t.id}`,
          title: t.title,
          source: t.goalId ? 'Goal task' : 'Task',
          statusTag: t.completed ? 'completed' : 'due_today',
          to: t.goalId ? `/goals/${encodeURIComponent(t.goalId)}` : '/goals/list',
          completed: t.completed,
          toggle: () => toggleTaskCompleted(t.id, !t.completed),
        });
      } else if (t.dueDate < todayIso && !t.completed) {
        addUnique(overdueTasks, {
          id: `task:${t.id}`,
          title: t.title,
          source: `Overdue (${t.dueDate})`,
          statusTag: 'overdue',
          to: t.goalId ? `/goals/${encodeURIComponent(t.goalId)}` : '/goals/list',
          completed: false,
          toggle: () => toggleTaskCompleted(t.id, true),
        });
      }
    }

    const todayHabits: TodayEntry[] = [];
    for (const h of data.habits.habits) {
      if (h.status !== 'active' || h.archivedAt) continue;
      if (!isHabitScheduledOnDate(h, todayIso)) continue;
      const log = data.habits.logs.find((l) => l.habitId === h.id && l.date === todayIso);
      const isDone = log?.status === 'completed';
      addUnique(todayHabits, {
        id: `habit:${h.id}`,
        title: h.name,
        source: formatHabitScheduleLabel(h, todayIso),
        statusTag: isDone ? 'completed' : 'scheduled',
        to: `/habits/${encodeURIComponent(h.id)}`,
        completed: isDone,
        toggle: () => toggleHabitToday(h.id, isDone, h.targetValue),
      });
    }

    const todayContent: TodayEntry[] = [];
    for (const item of data.content.items) {
      if (item.archivedAt || item.ideaStatus === 'archived') continue;
      if (item.publicationDate === todayIso) {
        addUnique(todayContent, {
          id: `cnt:${item.id}`,
          title: item.title,
          source: `Publish${item.platform ? ` · ${item.platform}` : ''}`,
          time: item.publicationTime,
          statusTag: item.productionStage === 'published' ? 'completed' : 'due_today',
          to: '/content/calendar',
        });
      } else if (item.plannedCreationDate === todayIso && item.productionStage !== 'published') {
        addUnique(todayContent, {
          id: `cnt:${item.id}`,
          title: item.title,
          source: `Production (${PRODUCTION_STAGE_LABELS[item.productionStage]})`,
          statusTag: 'scheduled',
          to: '/content/production',
        });
      }
    }

    const todayCareer: TodayEntry[] = [];
    for (const a of data.career.applications) {
      if (a.deadline === todayIso && ['interested', 'to_apply', 'preparing'].includes(a.status)) {
        addUnique(todayCareer, {
          id: `jdead:${a.id}`,
          title: `${a.company} — ${a.jobTitle}`,
          source: 'Application deadline',
          statusTag: 'due_today',
          to: `/career/applications?item=${encodeURIComponent(a.id)}`,
        });
      }
      if (a.nextFollowUpDate === todayIso && !a.followUpCompleted) {
        addUnique(todayCareer, {
          id: `jfup:${a.id}`,
          title: `Follow up: ${a.company}`,
          source: 'Job follow-up',
          statusTag: 'due_today',
          to: `/career/applications?item=${encodeURIComponent(a.id)}`,
        });
      }
      for (const iv of a.interviews) {
        if (iv.date === todayIso) {
          addUnique(todayCareer, {
            id: `jiv:${iv.id}`,
            title: `${a.company} (${iv.stage || iv.type})`,
            source: iv.type === 'assessment' ? 'Assessment' : 'Interview',
            statusTag: iv.outcome === 'pending' ? 'scheduled' : 'completed',
            to: `/career/applications?item=${encodeURIComponent(a.id)}`,
          });
        }
      }
    }
    for (const ex of data.career.exams) {
      if (ex.examDate === todayIso) {
        addUnique(todayCareer, {
          id: `exam:${ex.id}`,
          title: ex.name,
          source: 'Examination',
          statusTag: ex.status === 'completed' || ex.status === 'passed' ? 'completed' : 'due_today',
          to: '/career/academics?tab=exams',
        });
      }
      if (ex.registrationDeadline === todayIso && ex.registrationStatus === 'not_registered') {
        addUnique(todayCareer, {
          id: `exreg:${ex.id}`,
          title: `Register: ${ex.name}`,
          source: 'Exam deadline',
          statusTag: 'due_today',
          to: '/career/academics?tab=exams',
        });
      }
    }
    for (const s of data.career.studySessions) {
      if (s.plannedDate === todayIso) {
        addUnique(todayCareer, {
          id: `stdy:${s.id}`,
          title: `Study: ${s.subject}`,
          source: `${s.plannedMinutes} min planned`,
          statusTag: s.completed ? 'completed' : 'scheduled',
          to: '/career/academics?tab=study',
        });
      }
    }
    for (const cert of data.career.certifications) {
      if (cert.examDate === todayIso) {
        addUnique(todayCareer, {
          id: `cert:${cert.id}`,
          title: cert.name,
          source: 'Certification exam',
          statusTag: cert.status === 'passed' || cert.status === 'completed' ? 'completed' : 'due_today',
          to: '/career/development?tab=certifications',
        });
      }
    }

    const todayMilestones: TodayEntry[] = [];
    for (const ms of data.goals.milestones) {
      if (ms.targetDate === todayIso) {
        addUnique(todayMilestones, {
          id: `gms:${ms.id}`,
          title: ms.title,
          source: 'Goal milestone',
          statusTag: ms.status === 'completed' ? 'completed' : 'due_today',
          to: `/goals/${encodeURIComponent(ms.goalId)}`,
        });
      }
    }

    const groups = [
      { key: 'overdue', title: 'Overdue tasks', items: overdueTasks },
      { key: 'habits', title: "Today's habits", items: todayHabits },
      { key: 'tasks', title: 'Tasks due today', items: dueTodayTasks },
      { key: 'milestones', title: 'Goal milestones today', items: todayMilestones },
      { key: 'content', title: 'Content Creation today', items: todayContent },
      { key: 'career', title: 'Career & Academics today', items: todayCareer },
    ];
    return groups.filter((g) => g.items.length > 0);
  }, [data, todayIso, toggleTaskCompleted, toggleHabitToday]);

  // Income Overview (current month, exact calculation engine)
  const incomeSummary = useMemo(() => {
    if (!data) return null;
    const range = getPeriodRange('month', now);
    return computeIncomeDashboardSummary(
      data.income.records,
      data.income.payments,
      data.income.sources,
      data.income.targets,
      range,
      activeCurrency,
      'month',
    );
  }, [data, now, activeCurrency]);

  // Upcoming Content (chronological, excludes archived & published)
  const upcomingContent = useMemo(() => {
    if (!data) return [];
    return data.content.items
      .filter(
        (item) =>
          !item.archivedAt &&
          item.ideaStatus !== 'archived' &&
          item.productionStage !== 'published' &&
          item.publicationDate &&
          item.publicationDate >= todayIso,
      )
      .sort((a, b) => (a.publicationDate ?? '').localeCompare(b.publicationDate ?? ''))
      .slice(0, 5);
  }, [data, todayIso]);

  // 2027 Goals Overview (exact Annual Goals engine)
  const goals2027 = useMemo(() => {
    if (!data) return null;
    return computeAnnualGoalsDashboardMetrics(
      2027,
      data.goals.goals,
      data.goals.categories,
      data.goals.objectives,
      data.goals.milestones,
      data.goals.tasks,
      now,
    );
  }, [data, now]);

  // Upcoming Future Deadlines (> todayIso, never repeats Today items)
  const upcomingDeadlines = useMemo(() => {
    if (!data) return [];
    const list: Array<{ id: string; title: string; source: string; date: string; to: string }> = [];

    for (const ms of data.goals.milestones) {
      if (ms.targetDate && ms.targetDate > todayIso && ms.status !== 'completed') {
        list.push({
          id: `ums-${ms.id}`,
          title: ms.title,
          source: 'Goal milestone',
          date: ms.targetDate,
          to: `/goals/${encodeURIComponent(ms.goalId)}`,
        });
      }
    }
    for (const t of data.goals.tasks) {
      if (t.dueDate && t.dueDate > todayIso && !t.completed) {
        list.push({
          id: `ut-${t.id}`,
          title: t.title,
          source: t.goalId ? 'Goal task' : 'Task',
          date: t.dueDate,
          to: t.goalId ? `/goals/${encodeURIComponent(t.goalId)}` : '/goals/list',
        });
      }
    }
    for (const item of data.content.items) {
      if (
        !item.archivedAt &&
        item.productionStage !== 'published' &&
        item.publicationDate &&
        item.publicationDate > todayIso
      ) {
        list.push({
          id: `uc-${item.id}`,
          title: item.title,
          source: `Content${item.platform ? ` · ${item.platform}` : ''}`,
          date: item.publicationDate,
          to: '/content/calendar',
        });
      }
    }
    for (const a of data.career.applications) {
      if (a.deadline && a.deadline > todayIso && ['interested', 'to_apply', 'preparing'].includes(a.status)) {
        list.push({
          id: `ua-${a.id}`,
          title: `${a.company} — ${a.jobTitle}`,
          source: 'Job deadline',
          date: a.deadline,
          to: `/career/applications?item=${encodeURIComponent(a.id)}`,
        });
      }
    }
    for (const ex of data.career.exams) {
      if (ex.examDate && ex.examDate > todayIso) {
        list.push({
          id: `ue-${ex.id}`,
          title: ex.name,
          source: 'Examination',
          date: ex.examDate,
          to: '/career/academics?tab=exams',
        });
      }
    }
    for (const cert of data.career.certifications) {
      if (cert.examDate && cert.examDate > todayIso) {
        list.push({
          id: `ucert-${cert.id}`,
          title: cert.name,
          source: 'Certification',
          date: cert.examDate,
          to: '/career/development?tab=certifications',
        });
      }
    }

    return list.sort((a, b) => a.date.localeCompare(b.date)).slice(0, 7);
  }, [data, todayIso]);

  const uncompletedTasks = useMemo(
    () => (data ? data.goals.tasks.filter((t) => !t.completed).slice(0, 30) : []),
    [data],
  );

  const handleAddPriority = async (e: FormEvent) => {
    e.preventDefault();
    if (priorities.length >= 3) return;
    if (pickTaskId) {
      const task = data?.goals.tasks.find((t) => t.id === pickTaskId);
      if (!task) return;
      const item: DailyPriorityItem = {
        id: `pri-${Date.now()}`,
        taskId: task.id,
        title: task.title,
        completed: task.completed,
      };
      await savePriorities([...priorities, item]);
      setPickTaskId('');
      return;
    }
    const trimmed = priorityDraft.trim();
    if (!trimmed) return;
    await savePriorities([
      ...priorities,
      { id: `pri-${Date.now()}`, taskId: null, title: trimmed, completed: false },
    ]);
    setPriorityDraft('');
  };

  const handleTogglePriority = async (item: DailyPriorityItem) => {
    const nextDone = !item.completed;
    await savePriorities(
      priorities.map((p) => (p.id === item.id ? { ...p, completed: nextDone } : p)),
    );
    if (item.taskId) {
      await toggleTaskCompleted(item.taskId, nextDone);
    }
  };

  const moveWidget = async (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= widgets.length) return;
    const copy = [...widgets];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    await saveWidgets(copy);
  };

  const renderWidget = (id: HomeWidgetId) => {
    switch (id) {
      case 'priorities':
        return (
          <section key={id} className="card-surface flex flex-col gap-3 rounded-3xl p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-text-primary">Daily focus</h2>
                <p className="text-xs text-text-secondary">
                  Up to 3 top priorities for today ({priorities.length}/3).
                </p>
              </div>
            </div>

            {priorities.length === 0 ? (
              <p className="rounded-2xl bg-subtle p-3.5 text-xs text-text-secondary">
                Choose the 1–3 things that matter most today.
              </p>
            ) : (
              <ul className="flex flex-col gap-2">
                {priorities.map((p) => {
                  const linkedTask = p.taskId
                    ? data?.goals.tasks.find((t) => t.id === p.taskId)
                    : undefined;
                  const isDone = linkedTask ? linkedTask.completed : p.completed;
                  return (
                    <li
                      key={p.id}
                      className="flex items-center justify-between gap-2 rounded-2xl bg-subtle px-3.5 py-2.5"
                    >
                      <button
                        type="button"
                        onClick={() => void handleTogglePriority(p)}
                        className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-start"
                      >
                        <span
                          className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                            isDone
                              ? 'border-success-text bg-success-text text-white'
                              : 'border-border-strong bg-surface'
                          }`}
                        >
                          {isDone ? <Check className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" /> : null}
                        </span>
                        <span
                          className={`truncate text-sm font-medium ${
                            isDone ? 'text-text-muted line-through' : 'text-text-primary'
                          }`}
                        >
                          {linkedTask?.title ?? p.title}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void savePriorities(priorities.filter((x) => x.id !== p.id))
                        }
                        aria-label="Remove priority"
                        className="pressable inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-text-muted hover:bg-danger-bg hover:text-danger-text"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            {priorities.length < 3 ? (
              <form onSubmit={(e) => void handleAddPriority(e)} className="flex flex-col gap-2">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={priorityDraft}
                    onChange={(e) => {
                      setPriorityDraft(e.target.value);
                      if (pickTaskId) setPickTaskId('');
                    }}
                    placeholder="Add a priority for today…"
                    className="min-h-9 min-w-0 flex-1 rounded-xl border border-border-subtle bg-surface px-3 text-base text-text-primary placeholder:text-text-muted sm:text-xs"
                  />
                  <button
                    type="submit"
                    className="pressable min-h-9 shrink-0 cursor-pointer rounded-xl bg-accent px-3.5 text-xs font-semibold text-accent-ink"
                  >
                    Add
                  </button>
                </div>
                {uncompletedTasks.length > 0 ? (
                  <select
                    aria-label="Or pick an existing task"
                    value={pickTaskId}
                    onChange={(e) => {
                      setPickTaskId(e.target.value);
                      if (e.target.value) setPriorityDraft('');
                    }}
                    className="min-h-9 rounded-xl border border-border-subtle bg-surface px-2.5 text-base text-text-secondary sm:text-xs"
                  >
                    <option value="">Or pick an existing task…</option>
                    {uncompletedTasks.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title}
                      </option>
                    ))}
                  </select>
                ) : null}
              </form>
            ) : null}
          </section>
        );

      case 'income':
        return (
          <section key={id} className="card-surface flex flex-col gap-3 rounded-3xl p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Wallet className="h-4.5 w-4.5 text-accent-text" aria-hidden="true" />
                <h2 className="text-base font-semibold text-text-primary">Income this month</h2>
              </div>
              <Link to="/income" className="text-xs font-semibold text-accent-text hover:underline">
                Open
              </Link>
            </div>

            {incomeSummary ? (
              <>
                <div className="tabular-nums grid grid-cols-3 gap-2 text-xs">
                  <div className="rounded-xl bg-subtle p-2.5">
                    <p className="text-text-muted">Earned</p>
                    <p className="mt-0.5 truncate font-semibold text-text-primary">
                      {formatShortMoney(incomeSummary.earned, activeCurrency)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-subtle p-2.5">
                    <p className="text-text-muted">Received</p>
                    <p className="mt-0.5 truncate font-semibold text-success-text">
                      {formatShortMoney(incomeSummary.received, activeCurrency)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-subtle p-2.5">
                    <p className="text-text-muted">Owed</p>
                    <p className="mt-0.5 truncate font-semibold text-warning-text">
                      {formatShortMoney(incomeSummary.outstanding, activeCurrency)}
                    </p>
                  </div>
                </div>
                {incomeSummary.activeTarget ? (
                  <div className="flex flex-col gap-1">
                    <div className="h-2 overflow-hidden rounded-full bg-subtle">
                      <div
                        className="h-full rounded-full bg-accent"
                        style={{
                          width: `${
                            incomeSummary.targetProgressPct > 0
                              ? Math.max(4, incomeSummary.targetProgressPct)
                              : 0
                          }%`,
                        }}
                      />
                    </div>
                    <p className="tabular-nums text-[11px] text-text-secondary">
                      {incomeSummary.targetProgressPct}% of{' '}
                      {formatMoney(incomeSummary.activeTarget.targetAmount, activeCurrency)} target (
                      {incomeSummary.activeTarget.measurement})
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-text-muted">
                    No monthly target set for {activeCurrency} yet.
                  </p>
                )}
              </>
            ) : null}
          </section>
        );

      case 'content':
        return (
          <section key={id} className="card-surface flex flex-col gap-3 rounded-3xl p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-text-primary">Upcoming content</h2>
              <Link to="/content/calendar" className="text-xs font-semibold text-accent-text hover:underline">
                Calendar
              </Link>
            </div>

            {upcomingContent.length === 0 ? (
              <p className="rounded-2xl bg-subtle p-3.5 text-xs text-text-secondary">
                No upcoming scheduled content yet.
              </p>
            ) : (
              <ul className="flex flex-col gap-2">
                {upcomingContent.map((item) => {
                  const isToday = item.publicationDate === todayIso;
                  return (
                    <li key={item.id}>
                      <Link
                        to="/content/calendar"
                        className={`pressable flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 ${
                          isToday ? 'bg-accent-soft' : 'bg-subtle hover:bg-accent-soft/60'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-text-primary">
                            {item.title}
                          </p>
                          <p className="text-[11px] text-text-secondary">
                            {item.platform || 'Platform TBD'}
                            {item.format ? ` · ${item.format}` : ''} ·{' '}
                            {PRODUCTION_STAGE_LABELS[item.productionStage]}
                          </p>
                        </div>
                        <span className="tabular-nums shrink-0 text-[11px] font-semibold text-accent-text">
                          {isToday ? 'Today' : item.publicationDate}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        );

      case 'goals':
        return (
          <section key={id} className="card-surface flex flex-col gap-3 rounded-3xl p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Target className="h-4.5 w-4.5 text-accent-text" aria-hidden="true" />
                <h2 className="text-base font-semibold text-text-primary">2027 Goals</h2>
              </div>
              <Link to="/goals" className="text-xs font-semibold text-accent-text hover:underline">
                View all
              </Link>
            </div>

            {goals2027 && goals2027.totalGoals > 0 ? (
              <>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs text-text-secondary">
                    {goals2027.completedCount} of {goals2027.totalGoals} completed
                  </span>
                  <span className="tabular-nums text-xl font-semibold text-accent-text">
                    {goals2027.overallCompletion}%
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-subtle">
                  <div
                    className="h-full rounded-full bg-accent"
                    style={{ width: `${goals2027.overallCompletion}%` }}
                  />
                </div>
                {goals2027.categoryProgress.length > 0 ? (
                  <ul className="flex flex-col gap-1.5 text-xs">
                    {goals2027.categoryProgress.slice(0, 4).map((cat) => (
                      <li key={cat.categoryName} className="flex justify-between gap-2">
                        <span className="truncate text-text-secondary">{cat.categoryName}</span>
                        <span className="tabular-nums font-semibold text-text-primary">
                          {cat.averageProgress}%
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : null}
                <ul className="flex flex-col gap-1.5 border-t border-border-subtle pt-2.5 text-xs">
                  {goals2027.goalProgressList.slice(0, 3).map(({ goal, progress }) => (
                    <li key={goal.id}>
                      <Link
                        to={`/goals/${encodeURIComponent(goal.id)}`}
                        className="flex justify-between gap-2 rounded-lg py-1 hover:text-accent-text"
                      >
                        <span className="truncate font-medium text-text-primary">{goal.title}</span>
                        <span className="tabular-nums shrink-0 font-semibold text-accent-text">
                          {progress.percentage}%
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="rounded-2xl bg-subtle p-3.5 text-xs text-text-secondary">
                No 2027 goals created yet. Use Quick Add to add your first goal.
              </p>
            )}
          </section>
        );

      case 'upcoming':
        return (
          <section key={id} className="card-surface flex flex-col gap-3 rounded-3xl p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Briefcase className="h-4.5 w-4.5 text-accent-text" aria-hidden="true" />
                <h2 className="text-base font-semibold text-text-primary">Upcoming deadlines</h2>
              </div>
            </div>

            {upcomingDeadlines.length === 0 ? (
              <p className="rounded-2xl bg-subtle p-3.5 text-xs text-text-secondary">
                No upcoming future deadlines across your workspace right now.
              </p>
            ) : (
              <ul className="flex flex-col gap-2">
                {upcomingDeadlines.map((item) => (
                  <li key={item.id}>
                    <Link
                      to={item.to}
                      className="pressable flex items-center justify-between gap-2 rounded-2xl bg-subtle px-3.5 py-2.5 hover:bg-accent-soft"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-text-primary">
                          {item.title}
                        </p>
                        <p className="text-[11px] text-text-muted">{item.source}</p>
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
        );

      case 'shortcuts':
        return (
          <section key={id} className="card-surface flex flex-col gap-3 rounded-3xl p-5 sm:p-6">
            <h2 className="text-base font-semibold text-text-primary">Workspaces</h2>
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
              {SHORTCUTS.map((s) => {
                const Icon = s.icon;
                return (
                  <li key={s.to}>
                    <Link
                      to={s.to}
                      className="pressable flex min-h-12 items-center gap-2 rounded-2xl bg-subtle px-3 py-2 text-xs font-semibold text-text-primary hover:bg-accent-soft hover:text-accent-text"
                    >
                      <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      <span className="truncate">{s.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        );
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      {/* 1. Welcome Header */}
      <header className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:flex-row sm:items-center sm:justify-between sm:p-7">
        <div className="min-w-0">
          <p className="tabular-nums text-xs font-semibold text-accent-text">
            {dateLabel} · {timeLabel}
          </p>
          <h1 className="text-balance mt-1 text-2xl font-semibold tracking-tight text-text-primary sm:text-3xl">
            {greeting}
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            Here&apos;s what needs your attention today across your workspace.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
          <button
            type="button"
            onClick={() => setCustomizeOpen(true)}
            aria-label="Customize dashboard widgets"
            className="pressable inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-border-strong bg-subtle px-3.5 text-sm font-medium text-text-primary hover:bg-accent-soft"
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Customize</span>
          </button>

          <button
            type="button"
            onClick={() => setQuickAddOpen(true)}
            className="pressable inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover"
          >
            <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            Quick Add
          </button>
        </div>
      </header>

      {toastMsg ? (
        <div
          role="status"
          className="card-surface flex items-center gap-2 rounded-2xl bg-success-bg px-4 py-3 text-sm font-medium text-success-text"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          {toastMsg}
        </div>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="card-surface flex flex-col gap-3 rounded-2xl bg-danger-bg p-4 text-sm text-danger-text sm:flex-row sm:items-center sm:justify-between"
        >
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            {error}
          </span>
          <button
            type="button"
            onClick={() => void refresh()}
            className="pressable min-h-9 cursor-pointer rounded-xl bg-danger-solid px-4 text-xs font-semibold text-white"
          >
            Retry
          </button>
        </div>
      ) : null}

      {/* 2. Today's Overview (Always primary) */}
      <section aria-labelledby="today-overview-heading" className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="today-overview-heading" className="text-lg font-semibold text-text-primary">
              Today&apos;s overview
            </h2>
            <p className="text-xs text-text-secondary">
              Everything dated or scheduled for today across Tasks, Habits, Goals, Content, and Career.
            </p>
          </div>
        </div>

        {loading ? (
          <p className="text-sm text-text-secondary">Gathering today&apos;s activities…</p>
        ) : todayGroups.length === 0 ? (
          <div className="rounded-2xl bg-subtle p-6 text-center text-sm text-text-secondary">
            Nothing scheduled or due today yet. Use <strong>Quick Add</strong> to capture a task,
            habit, goal, or content idea.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {todayGroups.map((group) => (
              <div key={group.key} className="flex flex-col gap-2">
                <h3
                  className={`text-xs font-semibold uppercase tracking-wider ${
                    group.key === 'overdue' ? 'text-danger-text' : 'text-text-secondary'
                  }`}
                >
                  {group.title} ({group.items.length})
                </h3>
                <ul className="flex flex-col gap-1.5">
                  {group.items.map((entry) => (
                    <li
                      key={entry.id}
                      className={`flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 ${
                        entry.statusTag === 'overdue'
                          ? 'bg-danger-bg/60'
                          : entry.statusTag === 'completed'
                            ? 'bg-success-bg/45'
                            : 'bg-subtle'
                      }`}
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        {entry.toggle ? (
                          <button
                            type="button"
                            onClick={() => void entry.toggle?.()}
                            aria-label={
                              entry.completed
                                ? `Undo ${entry.title}`
                                : `Mark ${entry.title} completed`
                            }
                            className={`pressable inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-lg border ${
                              entry.completed
                                ? 'border-success-text bg-success-text text-white'
                                : 'border-border-strong bg-surface hover:border-accent'
                            }`}
                          >
                            {entry.completed ? (
                              <Check className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
                            ) : null}
                          </button>
                        ) : null}
                        <Link to={entry.to} className="min-w-0 flex-1 hover:text-accent-text">
                          <p
                            className={`truncate text-sm font-medium ${
                              entry.completed ? 'text-text-muted line-through' : 'text-text-primary'
                            }`}
                          >
                            {entry.title}
                          </p>
                          <p className="truncate text-[11px] text-text-secondary">
                            {entry.source}
                            {entry.time ? ` · ${entry.time}` : ''}
                          </p>
                        </Link>
                      </div>
                      <Link
                        to={entry.to}
                        aria-label={`Open ${entry.title}`}
                        className="shrink-0 text-text-muted hover:text-accent-text"
                      >
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Optional Customizable Widgets Grid */}
      <div className="grid gap-4 lg:grid-cols-2">
        {widgets
          .filter((w) => w.visible && w.id !== 'shortcuts')
          .map((w) => renderWidget(w.id))}
      </div>

      {widgets.some((w) => w.id === 'shortcuts' && w.visible)
        ? renderWidget('shortcuts')
        : null}

      {/* Quick Add Modal */}
      <QuickAddModal
        open={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        goalCategories={data?.goals.categories ?? []}
        habitCategories={data?.habits.categories ?? []}
        onCreated={async (msg) => {
          await refresh();
          showToast(msg);
        }}
      />

      {/* Customize Widgets Modal */}
      <ModalShell
        open={customizeOpen}
        onClose={() => setCustomizeOpen(false)}
        title="Customize Home widgets"
        description="Show, hide, or reorder optional sections. Welcome and Today's overview always remain visible."
        maxWidthClass="max-w-md"
      >
        <ul className="flex flex-col gap-2">
          {widgets.map((w, idx) => (
            <li
              key={w.id}
              className="flex items-center justify-between gap-2 rounded-2xl bg-subtle px-3.5 py-2.5"
            >
              <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-sm font-medium text-text-primary">
                <input
                  type="checkbox"
                  checked={w.visible}
                  onChange={() =>
                    void saveWidgets(
                      widgets.map((x) => (x.id === w.id ? { ...x, visible: !x.visible } : x)),
                    )
                  }
                  className="h-4 w-4 accent-[var(--accent)]"
                />
                <span className="truncate">{w.label}</span>
              </label>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => void moveWidget(idx, -1)}
                  aria-label={`Move ${w.label} up`}
                  className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-surface text-text-secondary disabled:opacity-40"
                >
                  <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  disabled={idx === widgets.length - 1}
                  onClick={() => void moveWidget(idx, 1)}
                  aria-label={`Move ${w.label} down`}
                  className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-surface text-text-secondary disabled:opacity-40"
                >
                  <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      </ModalShell>
    </div>
  );
}