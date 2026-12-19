export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      credentials: 'same-origin',
      ...init,
      headers: { 'Content-Type': 'application/json', ...init.headers },
    });
  } catch {
    throw new ApiError('Keine Verbindung zum Server. Bitte prüfen Sie Ihre Internetverbindung.', 0);
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(data?.error ?? 'Etwas ist schiefgelaufen. Bitte versuchen Sie es noch einmal.', res.status);
  return data as T;
}

export const post = <T>(path: string, body?: unknown) =>
  api<T>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) });

export type Role = 'teacher' | 'worker';

export interface User {
  id: string;
  email: string;
  role: Role;
  name: string;
}

export const homeFor = (role: Role) => (role === 'worker' ? '/dashboard' : '/menu');

export interface MenuItem {
  id: string;
  name: string;
  description: string | null;
  priceCents: number;
  category: string | null;
  isAvailable: boolean;
  orderId: string | null;
}

export interface MenuDay {
  day: number;
  date: string;
  items: MenuItem[];
}

export interface MenuResponse {
  week: string;
  today: string;
  days: MenuDay[];
}

export interface MyOrder {
  id: string;
  date: string;
  status: 'pending' | 'served';
  cancellable: boolean;
  item: { id: string; name: string; description: string | null; priceCents: number; category: string | null };
}

export interface DayItem {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  isAvailable: boolean;
  count: number;
  people: string[];
}

export interface WorkerDay {
  date: string;
  weekday: number;
  items: DayItem[];
  totalPortions: number;
  totalPeople: number;
}

export interface WeekSummary {
  week: string;
  days: { day: number; date: string; totalPortions: number; items: { id: string; name: string; category: string | null; count: number }[] }[];
}
