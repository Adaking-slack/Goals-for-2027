import {
  BarChart3,
  Bookmark,
  BookOpen,
  CalendarCheck2,
  CalendarDays,
  GraduationCap,
  Home,
  KanbanSquare,
  Lightbulb,
  ListTodo,
  Palette,
  PenTool,
  Settings,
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
  },
  {
    id: 'goals-2027',
    label: '2027 Goals',
    path: '/goals',
    icon: Target,
    expandable: true,
  },
  {
    id: 'career-academics',
    label: 'Career & Academics',
    path: '/career',
    icon: GraduationCap,
    expandable: true,
  },
  {
    id: 'habits-tracker',
    label: 'Habits Tracker',
    path: '/habits',
    icon: CalendarCheck2,
  },
  {
    id: 'personal-knowledge',
    label: 'Personal Knowledge',
    path: '/knowledge',
    icon: BookOpen,
    expandable: true,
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
