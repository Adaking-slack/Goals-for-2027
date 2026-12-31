/**
 * Local-timezone date helpers scoped to the Annual Goals module.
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

export function getWeekStartIso(input: Date = new Date()): string {
  const date = new Date(input.getFullYear(), input.getMonth(), input.getDate());
  const day = date.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + diff);
  return toIsoDate(date);
}

export function getCurrentQuarter(input: Date = new Date()): number {
  return Math.floor(input.getMonth() / 3) + 1;
}

export function formatShortDate(isoDate: string): string {
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(parseIsoDate(isoDate));
}

export function daysUntil(isoDate: string, reference: Date = new Date()): number {
  const today = new Date(reference.getFullYear(), reference.getMonth(), reference.getDate());
  const target = parseIsoDate(isoDate);
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

const pluralRules = new Intl.PluralRules('en-US');

export function pluralize(count: number, singular: string, plural: string): string {
  return pluralRules.select(count) === 'one' ? singular : plural;
}
