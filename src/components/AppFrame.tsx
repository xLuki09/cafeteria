import { useEffect, useState, type ReactNode } from 'react';
import { api, homeFor, post, type Role, type User } from '../lib/api';

const NAV: Record<Role, { href: string; label: string }[]> = {
  teacher: [
    { href: '/menu', label: 'Speiseplan' },
    { href: '/my-orders', label: 'Meine Bestellungen' },
  ],
  worker: [{ href: '/dashboard', label: 'Küche' }],
};

/** Checks the session, redirects if missing or wrong role, and renders the header. Children mount only once signed in. */
export default function AppFrame({ role, children }: { role: Role; children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    let cancelled = false;
    api<{ user: User }>('/api/auth/me')
      .then(({ user }) => {
        if (cancelled) return;
        if (user.role !== role) location.replace(homeFor(user.role));
        else setUser(user);
      })
      .catch(() => {
        if (!cancelled) location.replace('/login');
      });
    return () => {
      cancelled = true;
    };
  }, [role]);

  async function logout() {
    try {
      await post('/api/auth/logout');
    } finally {
      location.assign('/login');
    }
  }

  const here = typeof location === 'undefined' ? '' : location.pathname.replace(/\/$/, '');

  return (
    <>
      <header className="no-print border-b-2 border-ink bg-card">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <a href={user ? homeFor(user.role) : '/'} className="flex items-center gap-2 font-display text-xl font-bold">
            <span aria-hidden="true" className="grid size-7 place-items-center rounded-full bg-tray">
              <span className="size-3 rounded-full bg-mustard" />
            </span>
            Kantine
          </a>
          <nav aria-label="Hauptnavigation" className="flex flex-wrap gap-1">
            {NAV[role].map((l) => (
              <a
                key={l.href}
                href={l.href}
                aria-current={here === l.href ? 'page' : undefined}
                className={`rounded-md px-3 py-2 font-bold ${here === l.href ? 'bg-tray-tint text-tray-dark' : 'text-ink-soft hover:bg-paper'}`}
              >
                {l.label}
              </a>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <span className="text-ink-soft">{user?.name ?? ''}</span>
            <button type="button" className="btn" onClick={logout}>
              Abmelden
            </button>
          </div>
        </div>
      </header>
      <main id="main" className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
        {user ? children : <p className="text-ink-soft" role="status">Wird geladen …</p>}
      </main>
    </>
  );
}
