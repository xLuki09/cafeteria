import { Hono } from 'hono';
import { auth } from './auth';
import { sameOriginOnly } from './middleware';
import type { AppEnv } from './env';

const app = new Hono<AppEnv>();

app.use('/api/*', sameOriginOnly);
app.route('/api/auth', auth);

app.get('/api/health', (c) => c.json({ ok: true }));
app.all('/api/*', (c) => c.json({ error: 'Nicht gefunden.' }, 404));

app.onError((err, c) => {
  console.error(err);
  return c.json({ error: 'Interner Fehler. Bitte versuchen Sie es später noch einmal.' }, 500);
});

export default app;
