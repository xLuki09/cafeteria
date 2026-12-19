import { createMiddleware } from 'hono/factory';
import { getCookie } from 'hono/cookie';
import { verifyJwt } from './crypto';
import type { AppEnv, Role } from './env';

export const SESSION_COOKIE = 'session';

/** Requires a valid session; optionally restricts to one role. */
export const requireAuth = (role?: Role) =>
  createMiddleware<AppEnv>(async (c, next) => {
    const token = getCookie(c, SESSION_COOKIE);
    const payload = token ? await verifyJwt(token, c.env.JWT_SECRET) : null;
    if (!payload) return c.json({ error: 'Nicht angemeldet.' }, 401);
    if (role && payload.role !== role) return c.json({ error: 'Keine Berechtigung.' }, 403);
    c.set('user', { id: payload.sub, role: payload.role, name: payload.name });
    await next();
  });

/**
 * CSRF defence in depth (on top of SameSite=Lax): state-changing requests must
 * come from the same origin as the API.
 */
export const sameOriginOnly = createMiddleware<AppEnv>(async (c, next) => {
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(c.req.method)) {
    const origin = c.req.header('Origin');
    if (origin && origin !== new URL(c.req.url).origin) {
      return c.json({ error: 'Ungültige Herkunft der Anfrage.' }, 403);
    }
  }
  await next();
});
