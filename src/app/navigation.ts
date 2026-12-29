import {
  BookOpen,
  CalendarCheck2,
  GraduationCap,
  Home,
  Palette,
  PenTool,
  Settings,
  Target,
  Wallet,
  type LucideIcon,
} from 'lucide-react';

/**
 * Reserved shape for future nested pages / dropdown submenus.
 * Do not populate items until each section's scope is defined and approved.
 */
export interface NavSubItem {
  id: string;
  label: string;
  path: string;
  icon?: LucideIcon;
}

export interface NavItem {
  id: string;
  label: string;
  path: string;
  icon: LucideIcon;
  /** Marks sections expected to hold dropdown/nested pages in a future stage. */
  expandable?: boolean;
  /** Future submenu entries; intentionally empty until approved per section. */
  children?: NavSubItem[];
}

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
