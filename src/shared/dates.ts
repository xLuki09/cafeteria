// Date helpers shared by the Worker and the frontend. All dates are plain
// "YYYY-MM-DD" strings; arithmetic happens in UTC so DST never shifts a day.

export const TIME_ZONE = 'Europe/Berlin';

const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isIsoDate(s: unknown): s is string {
  if (typeof s !== 'string' || !ISO_RE.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

const toUtc = (s: string) => new Date(`${s}T00:00:00Z`);
const fmt = (d: Date) => d.toISOString().slice(0, 10);

export function addDays(s: string, days: number): string {
  const d = toUtc(s);
  d.setUTCDate(d.getUTCDate() + days);
  return fmt(d);
}

/** 1 = Monday … 7 = Sunday */
export function isoWeekday(s: string): number {
  return toUtc(s).getUTCDay() || 7;
}

export function mondayOf(s: string): string {
  return addDays(s, 1 - isoWeekday(s));
}

/** Today in the school's time zone. */
export function todayBerlin(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

/** Date of a menu item: its week's Monday plus (day_of_week - 1). */
export function dateOfMenuDay(weekStart: string, dayOfWeek: number): string {
  return addDays(weekStart, dayOfWeek - 1);
}

/**
 * Order rule: a meal can be ordered or cancelled until the day before.
 * (Change here if the kitchen needs a different cutoff.)
 */
export function isOrderable(mealDate: string, today = todayBerlin()): boolean {
  return mealDate > today;
}
