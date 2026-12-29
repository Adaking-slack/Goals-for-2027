/**
 * Local-timezone calendar date helpers (YYYY-MM-DD) to avoid UTC day-shift bugs.
 */
export function toIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseIsoDate(isoDate: string): Date {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

/** Returns ISO Monday (YYYY-MM-DD) for the week containing the given date. */
export function getWeekStartIso(input: Date = new Date()): string {
  const date = new Date(input.getFullYear(), input.getMonth(), input.getDate());
  const day = date.getDay(); // 0 = Sunday, 1 = Monday, ...
  const diff = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + diff);
  return toIsoDate(date);
}

export function addDaysIso(isoDate: string, days: number): string {
  const date = parseIsoDate(isoDate);
  date.setDate(date.getDate() + days);
  return toIsoDate(date);
}

export function getWeekDates(weekStartIso: string): string[] {
  return Array.from({ length: 7 }, (_, index) => addDaysIso(weekStartIso, index));
}

export function getMonthGridDates(year: number, monthIndex: number): string[] {
  const firstOfMonth = new Date(year, monthIndex, 1);
  const startIso = getWeekStartIso(firstOfMonth);
  const lastOfMonth = new Date(year, monthIndex + 1, 0);
  const endWeekStart = getWeekStartIso(lastOfMonth);
  const endIso = addDaysIso(endWeekStart, 6);

  const dates: string[] = [];
  let cursor = startIso;
  while (cursor <= endIso && dates.length < 42) {
    dates.push(cursor);
    cursor = addDaysIso(cursor, 1);
  }
  return dates;
}

export function formatShortDate(isoDate: string): string {
  const date = parseIsoDate(isoDate);
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
  }).format(date);
}

export function formatMonthYear(year: number, monthIndex: number): string {
  return new Intl.DateTimeFormat(undefined, {
    month: 'long',
    year: 'numeric',
  }).format(new Date(year, monthIndex, 1));
}

export function formatDayHeader(isoDate: string): string {
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(parseIsoDate(isoDate));
}

export function formatWeekdayShort(isoDate: string): string {
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
  }).format(parseIsoDate(isoDate));
}

export function formatWeekRange(weekStartIso: string): string {
  const start = parseIsoDate(weekStartIso);
  const end = parseIsoDate(addDaysIso(weekStartIso, 6));
  const sameMonth = start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear();

  const startStr = new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
  }).format(start);

  const endStr = new Intl.DateTimeFormat(undefined, {
    month: sameMonth ? undefined : 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(end);

  return `${startStr}–${endStr}`;
}

export function formatTimeDisplay(time24: string | null): string | null {
  if (!time24) return null;
  const [hoursStr, minsStr] = time24.split(':');
  const hours = Number(hoursStr);
  const mins = Number(minsStr);
  if (Number.isNaN(hours) || Number.isNaN(mins)) return time24;
  const d = new Date();
  d.setHours(hours, mins, 0, 0);
  return new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  }).format(d);
}

const pluralRules = new Intl.PluralRules('en-US');

export function pluralize(count: number, singular: string, plural: string): string {
  return pluralRules.select(count) === 'one' ? singular : plural;
}

export function formatCompactNumber(value: number): string {
  if (Math.abs(value) >= 1000) {
    return new Intl.NumberFormat(undefined, {
      notation: 'compact',
      maximumFractionDigits: 1,
    }).format(value);
  }
  return new Intl.NumberFormat(undefined).format(value);
}
