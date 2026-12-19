import { Hono } from 'hono';
import { setCookie, deleteCookie } from 'hono/cookie';
import { hashPassword, signJwt, verifyPassword } from './crypto';
import { SESSION_COOKIE, requireAuth } from './middleware';
import type { AppEnv } from './env';

const SESSION_SECONDS = 60 * 60 * 24 * 7;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Verified against when the email is unknown, so login timing doesn't reveal which emails exist.
let dummyHash: Promise<string> | undefined;
const getDummyHash = () => (dummyHash ??= hashPassword('dummy-password-for-timing'));

interface UserRow {
  id: string;
  email: string;
  password_hash: string;
  role: 'teacher' | 'worker';
  name: string;
}

async function startSession(c: Parameters<typeof setCookie>[0], secret: string, user: Pick<UserRow, 'id' | 'role' | 'name'>) {
  const token = await signJwt(
    { sub: user.id, role: user.role, name: user.name, exp: Math.floor(Date.now() / 1000) + SESSION_SECONDS },
    secret,
  );
  const secure = new URL(c.req.url).protocol === 'https:';
  setCookie(c, SESSION_COOKIE, token, {
    httpOnly: true,
    secure,
    sameSite: 'Lax',
    path: '/',
    maxAge: SESSION_SECONDS,
  });
}

export const auth = new Hono<AppEnv>();

auth.post('/register', async (c) => {
  const body = await c.req.json<Record<string, unknown>>().catch(() => null);
  const name = String(body?.name ?? '').trim();
  const email = String(body?.email ?? '').trim().toLowerCase();
  const password = String(body?.password ?? '');

  if (name.length < 2 || name.length > 80) return c.json({ error: 'Bitte geben Sie Ihren Namen an.' }, 400);
  if (!EMAIL_RE.test(email) || email.length > 200) return c.json({ error: 'Bitte geben Sie eine gültige E-Mail-Adresse an.' }, 400);
  if (password.length < 8 || password.length > 200) return c.json({ error: 'Das Passwort muss mindestens 8 Zeichen lang sein.' }, 400);

  const exists = await c.env.DB.prepare('SELECT 1 FROM users WHERE email = ?').bind(email).first();
  if (exists) return c.json({ error: 'Mit dieser E-Mail-Adresse gibt es schon ein Konto.' }, 409);

  const id = crypto.randomUUID();
  // Self-registration always creates teachers. Workers are created by an admin (see scripts/create-worker.mjs).
  await c.env.DB
    .prepare('INSERT INTO users (id, email, password_hash, role, name, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(id, email, await hashPassword(password), 'teacher', name, Date.now())
    .run();

  await startSession(c, c.env.JWT_SECRET, { id, role: 'teacher', name });
  return c.json({ user: { id, role: 'teacher', name, email } }, 201);
});

auth.post('/login', async (c) => {
  const body = await c.req.json<Record<string, unknown>>().catch(() => null);
  const email = String(body?.email ?? '').trim().toLowerCase();
  const password = String(body?.password ?? '');

  const user = await c.env.DB
    .prepare('SELECT id, email, password_hash, role, name FROM users WHERE email = ?')
    .bind(email)
    .first<UserRow>();

  const ok = await verifyPassword(password, user?.password_hash ?? (await getDummyHash()));
  if (!user || !ok) return c.json({ error: 'E-Mail-Adresse oder Passwort ist falsch.' }, 401);

  await startSession(c, c.env.JWT_SECRET, user);
  return c.json({ user: { id: user.id, role: user.role, name: user.name, email: user.email } });
});

auth.post('/logout', requireAuth(), (c) => {
  deleteCookie(c, SESSION_COOKIE, { path: '/' });
  return c.json({ ok: true });
});

auth.get('/me', requireAuth(), async (c) => {
  const { id } = c.get('user');
  const user = await c.env.DB
    .prepare('SELECT id, email, role, name FROM users WHERE id = ?')
    .bind(id)
    .first<Omit<UserRow, 'password_hash'>>();
  if (!user) {
    deleteCookie(c, SESSION_COOKIE, { path: '/' });
    return c.json({ error: 'Nicht angemeldet.' }, 401);
  }
  return c.json({ user });
});
