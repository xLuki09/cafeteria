import { useEffect, useState, type SyntheticEvent } from 'react';
import { ApiError, api, homeFor, post, type User } from '../lib/api';

export default function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Already signed in? Skip the form.
  useEffect(() => {
    api<{ user: User }>('/api/auth/me').then(({ user }) => location.replace(homeFor(user.role))).catch(() => {});
  }, []);

  async function submit(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const body = mode === 'register' ? { name, email, password } : { email, password };
      const { user } = await post<{ user: User }>(`/api/auth/${mode}`, body);
      location.assign(homeFor(user.role));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Etwas ist schiefgelaufen.');
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      {mode === 'register' && (
        <div>
          <label htmlFor="name" className="mb-1 block font-bold">Name</label>
          <input id="name" className="field" autoComplete="name" required value={name} onChange={(e) => setName(e.target.value)} />
          <p className="mt-1 text-sm text-ink-soft">So sieht die Küche, wer bestellt hat.</p>
        </div>
      )}
      <div>
        <label htmlFor="email" className="mb-1 block font-bold">E-Mail-Adresse</label>
        <input id="email" type="email" className="field" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      <div>
        <label htmlFor="password" className="mb-1 block font-bold">Passwort</label>
        <input
          id="password"
          type="password"
          className="field"
          autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
          required
          minLength={mode === 'register' ? 8 : undefined}
          aria-describedby={mode === 'register' ? 'pw-hint' : undefined}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {mode === 'register' && <p id="pw-hint" className="mt-1 text-sm text-ink-soft">Mindestens 8 Zeichen.</p>}
      </div>

      {error && (
        <p role="alert" className="rounded-md border-2 border-brick bg-brick-tint px-3 py-2 font-bold text-brick">
          {error}
        </p>
      )}

      <button type="submit" className="btn btn-primary w-full" disabled={busy}>
        {busy ? 'Einen Moment …' : mode === 'register' ? 'Konto erstellen' : 'Anmelden'}
      </button>
    </form>
  );
}
