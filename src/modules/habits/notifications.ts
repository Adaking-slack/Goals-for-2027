import { parseLocalIso, todayLocalIso } from './calculations';
import type { Habit, HabitLog } from './types';

export type NotificationSupportState = 'unsupported' | 'denied' | 'default' | 'granted';

export function getNotificationPermissionState(): NotificationSupportState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<NotificationSupportState> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

/**
 * Returns active habits whose reminder is enabled for today, due now or earlier,
 * and not already marked completed today.
 * Note: Client-side PWAs cannot reliably fire background alarms while closed
 * without a push server, so reminders are surfaced transparently while open.
 */
export function getDueRemindersToday(
  habits: Habit[],
  logs: HabitLog[],
  todayIso: string = todayLocalIso(),
): Habit[] {
  const now = new Date();
  const dow = parseLocalIso(todayIso).getDay();
  const hhmmNow = `${String(now.getHours()).padStart(2, '0')}:${String(
    now.getMinutes(),
  ).padStart(2, '0')}`;

  return habits.filter((h) => {
    if (h.status !== 'active' || h.archivedAt || !h.reminder?.enabled) return false;
    if (h.reminder.daysOfWeek.length > 0 && !h.reminder.daysOfWeek.includes(dow)) {
      return false;
    }
    if (h.reminder.time && h.reminder.time > hhmmNow) return false;
    const completedToday = logs.some(
      (l) => l.habitId === h.id && l.date === todayIso && l.status === 'completed',
    );
    return !completedToday;
  });
}

export function showHabitBrowserNotification(title: string, body: string): boolean {
  if (getNotificationPermissionState() !== 'granted') return false;
  try {
    new Notification(title, { body, icon: '/pwa-192x192.png' });
    return true;
  } catch {
    return false;
  }
}