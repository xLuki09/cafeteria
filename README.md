# Kantine: lunch pre-ordering for a school cafeteria

Teachers see the weekly menu and order meals up to the day before. Cafeteria workers see, per day, how many portions of each dish to cook and who ordered what. The interface is in German.

**Stack:** Astro + React + Tailwind (static site), Hono on a Cloudflare Worker (API), Cloudflare D1 (SQLite). One Worker serves both the static files and `/api/*`, so session cookies work without CORS.

## Run locally

```bash
npm install
echo "JWT_SECRET=$(openssl rand -hex 32)" > .dev.vars
npm run db:migrate:local
node db/generate-seed.mjs              # menu for the next 8 weeks (4-week rotation)
npm run db:seed:local
node scripts/create-worker.mjs "Küche" kueche@schule.de 'a-strong-password'

npm run build
npm run worker:dev                     # http://localhost:8787 (site + API)
```

For live-reloading UI work, run `npm run worker:dev` in one terminal and `npm run dev` in another; Astro proxies `/api` to the Worker.
After rebuilding `dist`, restart `worker:dev`, otherwise it serves a stale file index.

Teachers register themselves at `/register`. Workers cannot self-register; create them with `scripts/create-worker.mjs` (add `--remote` for production).

## Deploy to Cloudflare

```bash
npx wrangler login
npx wrangler d1 create kantine         # copy the database_id into wrangler.jsonc
npm run db:migrate:remote
npx wrangler d1 execute kantine --remote --file=db/seed.sql
npx wrangler secret put JWT_SECRET     # paste a long random string
npm run build && npx wrangler deploy
node scripts/create-worker.mjs "Küche" kueche@schule.de 'password' --remote
```

`.github/workflows/deploy.yml` does the same on every push to `main`. Add the repository secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` first. (The workflow has not been run yet.)

## Project structure

```
.
├── src/
│   ├── pages/          Astro pages: index, login, register, menu, my-orders, dashboard
│   ├── layouts/        Base page shell and the centred auth layout
│   ├── components/     React screens: WeekMenu, MyOrders (teachers), Dashboard (kitchen),
│   │                   AuthForm, AppFrame (session guard + header)
│   ├── lib/            Frontend API client, types and German formatting
│   ├── shared/         Date logic used by both frontend and Worker (incl. the order cutoff)
│   ├── styles/         Tailwind setup and design tokens (colours, fonts, ticket look)
│   └── worker/         Cloudflare Worker API (Hono)
│       ├── index.ts          app entry, routing
│       ├── auth.ts           register / login / logout / me
│       ├── menu.ts           weekly menu + menu management (workers)
│       ├── orders.ts         teacher orders: create, list, cancel
│       ├── worker-orders.ts  kitchen day and week views
│       ├── crypto.ts         PBKDF2 password hashing, JWT
│       └── middleware.ts     auth/role guard, same-origin check
├── db/
│   ├── migrations/     D1 schema (apply with wrangler)
│   └── generate-seed.mjs   builds db/seed.sql, a rotating 4-week menu
├── scripts/            create-worker.mjs (kitchen accounts)
├── .github/workflows/  deploy.yml (tests, build, migrate, deploy on push to main)
├── wrangler.jsonc      Worker + D1 + static assets config
└── astro.config.mjs    static build, dev proxy to the Worker
```

## Rules and assumptions

- **Order cutoff:** meals can be ordered or cancelled until the day before (Europe/Berlin). Change `isOrderable` in `src/shared/dates.ts` for a different rule.
- Cancelling keeps the row with `status = 'cancelled'`; ordering the same dish again reactivates it.
- Several dishes per day are allowed (e.g. a main and a salad).
- The menu is stored per calendar week. Generate more weeks with `node db/generate-seed.mjs <first Monday> <weeks>` (it overwrites `db/seed.sql`; it does not skip weeks that already exist).
- Menu editing has an API (`POST/PATCH/DELETE /api/menu`, workers only) but no screen yet.

## Known limits

- Passwords use PBKDF2-SHA256 with 100,000 iterations (the Workers maximum). Login/registration may exceed the free plan's 10 ms CPU limit; if you see error 1102, use the paid Workers plan (about $5/month) or move to OAuth.
- There is no rate limiting on login. Add Cloudflare rate-limiting rules for the production domain.
- No password reset or email notifications yet.

## Tests

```bash
npm test          # unit tests (crypto, dates)
npm run typecheck
```
