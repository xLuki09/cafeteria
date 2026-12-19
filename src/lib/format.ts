const euro = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' });
export const formatPrice = (cents: number) => euro.format(cents / 100);

const utc = (iso: string) => new Date(`${iso}T00:00:00Z`);

const longDay = new Intl.DateTimeFormat('de-DE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const weekdayOnly = new Intl.DateTimeFormat('de-DE', { weekday: 'long', timeZone: 'UTC' });
const shortDate = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long', timeZone: 'UTC' });
const shortWeekday = new Intl.DateTimeFormat('de-DE', { weekday: 'short', timeZone: 'UTC' });

export const formatLongDay = (iso: string) => longDay.format(utc(iso));
export const formatWeekday = (iso: string) => weekdayOnly.format(utc(iso));
export const formatShortDate = (iso: string) => shortDate.format(utc(iso));
export const formatShortWeekday = (iso: string) => shortWeekday.format(utc(iso));

export function formatWeekRange(mondayIso: string, fridayIso: string) {
  const from = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(utc(mondayIso));
  const to = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(utc(fridayIso));
  return `${from} bis ${to}`;
}

export const CATEGORY_LABEL: Record<string, string> = {
  main: 'Hauptgericht',
  vegetarian: 'Vegetarisch',
  salad: 'Salat',
  dessert: 'Dessert',
};
