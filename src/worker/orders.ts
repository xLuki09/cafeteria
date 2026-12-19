import { Hono } from 'hono';
import { requireAuth } from './middleware';
import { dateOfMenuDay, isOrderable, todayBerlin } from '../shared/dates';
import { resolveWeek } from './menu';
import type { AppEnv } from './env';

const MAX_ITEMS_PER_REQUEST = 10;

export const orders = new Hono<AppEnv>();

// Order one or more dishes. Ordering a dish that was cancelled before reactivates it.
orders.post('/', requireAuth('teacher'), async (c) => {
  const body = await c.req.json<{ menuItemIds?: unknown }>().catch(() => null);
  const ids = body?.menuItemIds;
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > MAX_ITEMS_PER_REQUEST || !ids.every((i) => typeof i === 'string')) {
    return c.json({ error: `Bitte wählen Sie 1 bis ${MAX_ITEMS_PER_REQUEST} Gerichte aus.` }, 400);
  }
  const unique = [...new Set(ids as string[])];
  const userId = c.get('user').id;
  const db = c.env.DB;

  const placeholders = unique.map(() => '?').join(',');
  const { results: items } = await db
    .prepare(`SELECT id, week_start, day_of_week, name, is_available FROM menu_items WHERE id IN (${placeholders})`)
    .bind(...unique)
    .all<{ id: string; week_start: string; day_of_week: number; name: string; is_available: number }>();

  if (items.length !== unique.length) return c.json({ error: 'Mindestens ein Gericht gibt es nicht.' }, 404);

  const today = todayBerlin();
  for (const it of items) {
    if (!it.is_available) return c.json({ error: `„${it.name}“ ist nicht verfügbar.` }, 409);
    if (!isOrderable(dateOfMenuDay(it.week_start, it.day_of_week), today)) {
      return c.json({ error: `„${it.name}“ kann nicht mehr bestellt werden. Bestellungen sind bis zum Vortag möglich.` }, 409);
    }
  }

  const now = Date.now();
  await db.batch(
    items.map((it) =>
      db
        .prepare(
          `INSERT INTO orders (id, user_id, menu_item_id, order_date, created_at, status)
           VALUES (?, ?, ?, ?, ?, 'pending')
           ON CONFLICT (user_id, menu_item_id) DO UPDATE SET status = 'pending', created_at = excluded.created_at
           WHERE orders.status = 'cancelled'`,
        )
        .bind(crypto.randomUUID(), userId, it.id, dateOfMenuDay(it.week_start, it.day_of_week), now),
    ),
  );

  return c.json({ ok: true, count: items.length }, 201);
});

// The caller's active orders for a week.
orders.get('/my', requireAuth('teacher'), async (c) => {
  const week = resolveWeek(c.req.query('week'));
  if (!week) return c.json({ error: 'Der Wochenstart muss ein Montag im Format JJJJ-MM-TT sein.' }, 400);

  const { results } = await c.env.DB
    .prepare(
      `SELECT o.id, o.order_date, o.status, m.id AS menu_item_id, m.name, m.description, m.price_cents, m.category
         FROM orders o JOIN menu_items m ON m.id = o.menu_item_id
        WHERE o.user_id = ? AND m.week_start = ? AND o.status != 'cancelled'
        ORDER BY o.order_date, m.sort_order`,
    )
    .bind(c.get('user').id, week)
    .all<{ id: string; order_date: string; status: string; menu_item_id: string; name: string; description: string | null; price_cents: number; category: string | null }>();

  const today = todayBerlin();
  return c.json({
    week,
    orders: results.map((r) => ({
      id: r.id,
      date: r.order_date,
      status: r.status,
      cancellable: r.status === 'pending' && isOrderable(r.order_date, today),
      item: { id: r.menu_item_id, name: r.name, description: r.description, priceCents: r.price_cents, category: r.category },
    })),
  });
});

// Upcoming orders across all weeks (used by the "Meine Bestellungen" page).
orders.get('/upcoming', requireAuth('teacher'), async (c) => {
  const today = todayBerlin();
  const { results } = await c.env.DB
    .prepare(
      `SELECT o.id, o.order_date, o.status, m.id AS menu_item_id, m.name, m.description, m.price_cents, m.category
         FROM orders o JOIN menu_items m ON m.id = o.menu_item_id
        WHERE o.user_id = ? AND o.order_date >= ? AND o.status != 'cancelled'
        ORDER BY o.order_date, m.sort_order`,
    )
    .bind(c.get('user').id, today)
    .all<{ id: string; order_date: string; status: string; menu_item_id: string; name: string; description: string | null; price_cents: number; category: string | null }>();

  return c.json({
    today,
    orders: results.map((r) => ({
      id: r.id,
      date: r.order_date,
      status: r.status,
      cancellable: r.status === 'pending' && isOrderable(r.order_date, today),
      item: { id: r.menu_item_id, name: r.name, description: r.description, priceCents: r.price_cents, category: r.category },
    })),
  });
});

// Cancel one of my orders (soft cancel: status = 'cancelled').
orders.delete('/:id', requireAuth('teacher'), async (c) => {
  const row = await c.env.DB
    .prepare('SELECT order_date, status FROM orders WHERE id = ? AND user_id = ?')
    .bind(c.req.param('id'), c.get('user').id)
    .first<{ order_date: string; status: string }>();

  if (!row || row.status === 'cancelled') return c.json({ error: 'Bestellung nicht gefunden.' }, 404);
  if (row.status !== 'pending' || !isOrderable(row.order_date)) {
    return c.json({ error: 'Diese Bestellung kann nicht mehr storniert werden. Stornierungen sind bis zum Vortag möglich.' }, 409);
  }

  await c.env.DB.prepare("UPDATE orders SET status = 'cancelled' WHERE id = ? AND user_id = ?").bind(c.req.param('id'), c.get('user').id).run();
  return c.json({ ok: true });
});
