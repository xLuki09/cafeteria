import { Hono } from 'hono';
import { requireAuth } from './middleware';
import { dateOfMenuDay, isIsoDate, isoWeekday, mondayOf, todayBerlin } from '../shared/dates';
import type { AppEnv } from './env';

const CATEGORIES = ['main', 'vegetarian', 'salad', 'dessert'];

interface MenuRow {
  id: string;
  day_of_week: number;
  name: string;
  description: string | null;
  price_cents: number;
  category: string | null;
  is_available: number;
  order_id: string | null;
}

/** Resolves ?week= to a Monday. Defaults to the current week. Returns null if invalid. */
export function resolveWeek(param: string | undefined): string | null {
  if (param === undefined) return mondayOf(todayBerlin());
  if (!isIsoDate(param) || isoWeekday(param) !== 1) return null;
  return param;
}

export const menu = new Hono<AppEnv>();

// Weekly menu grouped by day. `orderId` is set when the caller has an active order for the dish.
menu.get('/', requireAuth(), async (c) => {
  const week = resolveWeek(c.req.query('week'));
  if (!week) return c.json({ error: 'Der Wochenstart muss ein Montag im Format JJJJ-MM-TT sein.' }, 400);

  const { results } = await c.env.DB
    .prepare(
      `SELECT m.id, m.day_of_week, m.name, m.description, m.price_cents, m.category, m.is_available,
              (SELECT o.id FROM orders o WHERE o.menu_item_id = m.id AND o.user_id = ? AND o.status != 'cancelled') AS order_id
         FROM menu_items m
        WHERE m.week_start = ?
        ORDER BY m.day_of_week, m.sort_order, m.name`,
    )
    .bind(c.get('user').id, week)
    .all<MenuRow>();

  const days = [1, 2, 3, 4, 5].map((day) => ({
    day,
    date: dateOfMenuDay(week, day),
    items: results
      .filter((r) => r.day_of_week === day)
      .map((r) => ({
        id: r.id,
        name: r.name,
        description: r.description,
        priceCents: r.price_cents,
        category: r.category,
        isAvailable: r.is_available === 1,
        orderId: r.order_id,
      })),
  }));

  return c.json({ week, today: todayBerlin(), days });
});

// ---- Menu management (workers only) ----

interface MenuInput {
  weekStart?: unknown;
  dayOfWeek?: unknown;
  name?: unknown;
  description?: unknown;
  priceCents?: unknown;
  category?: unknown;
  isAvailable?: unknown;
}

menu.post('/', requireAuth('worker'), async (c) => {
  const b = (await c.req.json<MenuInput>().catch(() => null)) ?? {};
  const name = String(b.name ?? '').trim();
  const day = Number(b.dayOfWeek);
  const price = Number(b.priceCents);
  const category = b.category == null ? null : String(b.category);
  const description = b.description ? String(b.description).trim() : null;

  if (!isIsoDate(b.weekStart) || isoWeekday(b.weekStart) !== 1) return c.json({ error: 'Der Wochenstart muss ein Montag sein.' }, 400);
  if (!Number.isInteger(day) || day < 1 || day > 5) return c.json({ error: 'Der Tag muss zwischen 1 (Montag) und 5 (Freitag) liegen.' }, 400);
  if (name.length < 2 || name.length > 120) return c.json({ error: 'Bitte geben Sie einen Namen für das Gericht an.' }, 400);
  if (!Number.isInteger(price) || price < 0 || price > 10_000) return c.json({ error: 'Ungültiger Preis.' }, 400);
  if (category !== null && !CATEGORIES.includes(category)) return c.json({ error: 'Ungültige Kategorie.' }, 400);

  const id = crypto.randomUUID();
  await c.env.DB
    .prepare('INSERT INTO menu_items (id, week_start, day_of_week, name, description, price_cents, category) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(id, b.weekStart, day, name, description, price, category)
    .run();
  return c.json({ id }, 201);
});

menu.patch('/:id', requireAuth('worker'), async (c) => {
  const b = (await c.req.json<MenuInput>().catch(() => null)) ?? {};
  const sets: string[] = [];
  const vals: unknown[] = [];

  if (b.name !== undefined) {
    const name = String(b.name).trim();
    if (name.length < 2 || name.length > 120) return c.json({ error: 'Ungültiger Name.' }, 400);
    sets.push('name = ?'); vals.push(name);
  }
  if (b.description !== undefined) { sets.push('description = ?'); vals.push(b.description ? String(b.description).trim() : null); }
  if (b.priceCents !== undefined) {
    const price = Number(b.priceCents);
    if (!Number.isInteger(price) || price < 0 || price > 10_000) return c.json({ error: 'Ungültiger Preis.' }, 400);
    sets.push('price_cents = ?'); vals.push(price);
  }
  if (b.category !== undefined) {
    if (b.category !== null && !CATEGORIES.includes(String(b.category))) return c.json({ error: 'Ungültige Kategorie.' }, 400);
    sets.push('category = ?'); vals.push(b.category);
  }
  if (b.isAvailable !== undefined) { sets.push('is_available = ?'); vals.push(b.isAvailable ? 1 : 0); }
  if (sets.length === 0) return c.json({ error: 'Keine Änderungen angegeben.' }, 400);

  const res = await c.env.DB.prepare(`UPDATE menu_items SET ${sets.join(', ')} WHERE id = ?`).bind(...vals, c.req.param('id')).run();
  if (!res.meta.changes) return c.json({ error: 'Gericht nicht gefunden.' }, 404);
  return c.json({ ok: true });
});

menu.delete('/:id', requireAuth('worker'), async (c) => {
  const id = c.req.param('id');
  const used = await c.env.DB.prepare("SELECT 1 FROM orders WHERE menu_item_id = ? AND status != 'cancelled' LIMIT 1").bind(id).first();
  if (used) return c.json({ error: 'Für dieses Gericht gibt es Bestellungen. Setzen Sie es stattdessen auf „nicht verfügbar“.' }, 409);
  await c.env.DB.batch([
    c.env.DB.prepare("DELETE FROM orders WHERE menu_item_id = ? AND status = 'cancelled'").bind(id),
    c.env.DB.prepare('DELETE FROM menu_items WHERE id = ?').bind(id),
  ]);
  return c.json({ ok: true });
});
