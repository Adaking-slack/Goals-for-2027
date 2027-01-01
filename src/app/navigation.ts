import {
  BarChart3,
  Bookmark,
  BookOpen,
  BookOpenCheck,
  Briefcase,
  CalendarCheck2,
  CalendarDays,
  Clock,
  Compass,
  Feather,
  FileText,
  Flag,
  GraduationCap,
  Home,
  KanbanSquare,
  Layers,
  LayoutDashboard,
  Lightbulb,
  ListChecks,
  ListTodo,
  Palette,
  PenTool,
  ReceiptText,
  Settings,
  StickyNote,
  Target,
  Wallet,
  type LucideIcon,
} from 'lucide-react';

/**
 * Shape for nested pages / dropdown submenus under a primary navigation item.
 */
export interface NavSubItem {
  id: string;
  label: string;
  path: string;
  icon?: LucideIcon;
  description?: string;
  stageLabel?: string;
}

export interface NavItem {
  id: string;
  label: string;
  path: string;
  icon: LucideIcon;
  /** Marks sections expected to hold dropdown/nested pages. */
  expandable?: boolean;
  /** Nested submenu entries rendered under the parent item when expanded. */
  children?: NavSubItem[];
}

export const CONTENT_SUB_ITEMS: NavSubItem[] = [
  {
    id: 'content-ideas',
    label: 'Content Ideas Bank',
    path: '/content/ideas',
    icon: Lightbulb,
    description:
      'Capture raw ideas quickly, organize them with customizable categories and tags, filter and sort, and convert ready ideas into planned content.',
    stageLabel: 'Stage 2',
  },
  {
    id: 'content-calendar',
    label: 'Content Calendar',
    path: '/content/calendar',
    icon: CalendarDays,
    description:
      'Schedule and manage content across monthly, weekly, and daily views with platform and format tracking.',
    stageLabel: 'Stage 3',
  },
  {
    id: 'content-weekly-planner',
    label: 'Weekly Planner',
    path: '/content/weekly-planner',
    icon: ListTodo,
    description:
      'Plan each week with custom content targets, progress tracking, synchronized calendar dates, and weekly reviews.',
    stageLabel: 'Stage 3',
  },
  {
    id: 'content-production',
    label: 'Production Tracker',
    path: '/content/production',
    icon: KanbanSquare,
    description:
      'Move content across seven production stages with a dedicated workspace for scripts, notes, references, and checklists.',
    stageLabel: 'Stage 4',
  },
  {
    id: 'content-performance',
    label: 'Performance Tracker',
    path: '/content/performance',
    icon: BarChart3,
    description:
      'Record manual post metrics, review performance history, compare formats and platforms, and capture lessons learned.',
    stageLabel: 'Stage 5',
  },
  {
    id: 'content-references',
    label: 'Reference Library',
    path: '/content/references',
    icon: Bookmark,
    description:
      'Save inspiration links, notes, and screenshots in customizable collections, then connect them directly to ideas and production items.',
    stageLabel: 'Stage 2',
  },
];

export const CAREER_SUB_ITEMS: NavSubItem[] = [
  {
    id: 'career-development',
    label: 'Professional Career Development',
    path: '/career/development',
    icon: Compass,
  },
  {
    id: 'career-applications',
    label: 'Job Applications',
    path: '/career/applications',
    icon: Briefcase,
  },
  {
    id: 'career-academics',
    label: 'Academics & Examinations',
    path: '/career/academics',
    icon: GraduationCap,
  },
  {
    id: 'career-notes',
    label: 'Notes',
    path: '/career/notes',
    icon: FileText,
  },
];

export const KNOWLEDGE_SUB_ITEMS: NavSubItem[] = [
  {
    id: 'knowledge-journal',
    label: 'Journaling & Reflection',
    path: '/knowledge/journal',
    icon: Feather,
  },
  {
    id: 'knowledge-notes',
    label: 'Random Notes',
    path: '/knowledge/notes',
    icon: StickyNote,
  },
  {
    id: 'knowledge-books',
    label: 'Books Read',
    path: '/knowledge/books',
    icon: BookOpen,
  },
];

export const GOALS_SUB_ITEMS: NavSubItem[] = [
  {
    id: 'goals-dashboard',
    label: 'Dashboard',
    path: '/goals',
    icon: LayoutDashboard,
  },
  {
    id: 'goals-list',
    label: 'Goals',
    path: '/goals/list',
    icon: Target,
  },
  {
    id: 'goals-milestones',
    label: 'Milestones',
    path: '/goals/milestones',
    icon: Flag,
  },
  {
    id: 'goals-reviews',
    label: 'Reviews & Reflections',
    path: '/goals/reviews',
    icon: BookOpenCheck,
  },
];

export const HABITS_SUB_ITEMS: NavSubItem[] = [
  {
    id: 'habits-dashboard',
    label: 'Dashboard',
    path: '/habits',
    icon: LayoutDashboard,
  },
  {
    id: 'habits-list',
    label: 'My Habits',
    path: '/habits/list',
    icon: ListChecks,
  },
  {
    id: 'habits-calendar',
    label: 'Habit Calendar',
    path: '/habits/calendar',
    icon: CalendarDays,
  },
  {
    id: 'habits-analytics',
    label: 'Habit Analytics',
    path: '/habits/analytics',
    icon: BarChart3,
  },
];

export const INCOME_SUB_ITEMS: NavSubItem[] = [
  {
    id: 'income-dashboard',
    label: 'Dashboard',
    path: '/income',
    icon: LayoutDashboard,
  },
  {
    id: 'income-records',
    label: 'Income Records',
    path: '/income/records',
    icon: ReceiptText,
  },
  {
    id: 'income-sources',
    label: 'Income Sources',
    path: '/income/sources',
    icon: Layers,
  },
  {
    id: 'income-targets',
    label: 'Income Targets',
    path: '/income/targets',
    icon: Target,
  },
  {
    id: 'income-payments',
    label: 'Payment Tracker',
    path: '/income/payments',
    icon: Clock,
  },
];

export const PRIMARY_NAV_ITEMS: NavItem[] = [
  {
    id: 'home',
    label: 'Home',
    path: '/',
    icon: Home,
  },
  {
    id: 'mood-board',
    label: 'Mood Board',
    path: '/mood-board',
    icon: Palette,
  },
  {
    id: 'content-workspace',
    label: 'Content Creation Workspace',
    path: '/content',
    icon: PenTool,
    expandable: true,
    children: CONTENT_SUB_ITEMS,
  },
  {
    id: 'income',
    label: 'Income',
    path: '/income',
    icon: Wallet,
    expandable: true,
    children: INCOME_SUB_ITEMS,
  },
  {
    id: 'goals-2027',
    label: '2027 Goals',
    path: '/goals',
    icon: Target,
    expandable: true,
    children: GOALS_SUB_ITEMS,
  },
  {
    id: 'career-academics',
    label: 'Career & Academics',
    path: '/career',
    icon: GraduationCap,
    expandable: true,
    children: CAREER_SUB_ITEMS,
  },
  {
    id: 'habits-tracker',
    label: 'Habits Tracker',
    path: '/habits',
    icon: CalendarCheck2,
    expandable: true,
    children: HABITS_SUB_ITEMS,
  },
  {
    id: 'personal-knowledge',
    label: 'Personal Knowledge',
    path: '/knowledge',
    icon: BookOpen,
    expandable: true,
    children: KNOWLEDGE_SUB_ITEMS,
  },
];

export const SETTINGS_NAV_ITEM: NavItem = {
  id: 'settings',
  label: 'Settings',
  path: '/settings',
  icon: Settings,
};

export const ALL_NAV_ITEMS: NavItem[] = [...PRIMARY_NAV_ITEMS, SETTINGS_NAV_ITEM];

export function resolveActiveNavLabel(pathname: string): string {
  for (const item of ALL_NAV_ITEMS) {
    if (item.children) {
      const child = item.children.find(
        (sub) => pathname === sub.path || pathname.startsWith(`${sub.path}/`),
      );
      if (child) return child.label;
    }
    if (item.path === '/') {
      if (pathname === '/') return 'LifeOS';
    } else if (pathname === item.path || pathname.startsWith(`${item.path}/`)) {
      return item.label;
    }
  }
  return 'LifeOS';
}
