import { Hono } from 'hono';
import { requireAuth } from './middleware';
import { dateOfMenuDay, isIsoDate, isoWeekday, mondayOf, todayBerlin } from '../shared/dates';
import { resolveWeek } from './menu';
import type { AppEnv } from './env';

export const workerOrders = new Hono<AppEnv>();
workerOrders.use('*', requireAuth('worker'));

// One day: every dish of that day with its count and the names of who ordered it.
workerOrders.get('/orders', async (c) => {
  const date = c.req.query('date') ?? todayBerlin();
  if (!isIsoDate(date)) return c.json({ error: 'Das Datum muss im Format JJJJ-MM-TT angegeben werden.' }, 400);

  const weekday = isoWeekday(date);
  if (weekday > 5) return c.json({ date, weekday, items: [], totalPortions: 0, totalPeople: 0 });

  const week = mondayOf(date);
  const { results } = await c.env.DB
    .prepare(
      `SELECT m.id, m.name, m.description, m.category, m.is_available, u.name AS person, o.status
         FROM menu_items m
         LEFT JOIN orders o ON o.menu_item_id = m.id AND o.status != 'cancelled'
         LEFT JOIN users u ON u.id = o.user_id
        WHERE m.week_start = ? AND m.day_of_week = ?
        ORDER BY m.sort_order, m.name, u.name COLLATE NOCASE`,
    )
    .bind(week, weekday)
    .all<{ id: string; name: string; description: string | null; category: string | null; is_available: number; person: string | null; status: string | null }>();

  const byItem = new Map<string, { id: string; name: string; description: string | null; category: string | null; isAvailable: boolean; count: number; people: string[] }>();
  for (const r of results) {
    let item = byItem.get(r.id);
    if (!item) {
      item = { id: r.id, name: r.name, description: r.description, category: r.category, isAvailable: r.is_available === 1, count: 0, people: [] };
      byItem.set(r.id, item);
    }
    if (r.person) {
      item.count++;
      item.people.push(r.person);
    }
  }

  const items = [...byItem.values()];
  const totalPortions = items.reduce((n, i) => n + i.count, 0);
  const { n: totalPeople } = (await c.env.DB
    .prepare(
      `SELECT COUNT(DISTINCT o.user_id) AS n FROM orders o JOIN menu_items m ON m.id = o.menu_item_id
        WHERE o.status != 'cancelled' AND m.week_start = ? AND m.day_of_week = ?`,
    )
    .bind(week, weekday)
    .first<{ n: number }>())!;

  return c.json({ date, weekday, items, totalPortions, totalPeople });
});

// One week: counts per dish per day.
workerOrders.get('/orders/summary', async (c) => {
  const week = resolveWeek(c.req.query('week'));
  if (!week) return c.json({ error: 'Der Wochenstart muss ein Montag im Format JJJJ-MM-TT sein.' }, 400);

  const { results } = await c.env.DB
    .prepare(
      `SELECT m.id, m.day_of_week, m.name, m.category, m.sort_order,
              COUNT(o.id) AS count
         FROM menu_items m
         LEFT JOIN orders o ON o.menu_item_id = m.id AND o.status != 'cancelled'
        WHERE m.week_start = ?
        GROUP BY m.id
        ORDER BY m.day_of_week, m.sort_order, m.name`,
    )
    .bind(week)
    .all<{ id: string; day_of_week: number; name: string; category: string | null; count: number }>();

  const days = [1, 2, 3, 4, 5].map((day) => {
    const items = results.filter((r) => r.day_of_week === day).map((r) => ({ id: r.id, name: r.name, category: r.category, count: r.count }));
    return { day, date: dateOfMenuDay(week, day), items, totalPortions: items.reduce((n, i) => n + i.count, 0) };
  });

  return c.json({ week, days });
});
