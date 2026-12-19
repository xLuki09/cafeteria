import { useEffect, useState } from 'react';
import AppFrame from './AppFrame';
import { ApiError, api, type MyOrder } from '../lib/api';
import { CATEGORY_LABEL, formatLongDay, formatPrice } from '../lib/format';

const errorText = (e: unknown) => (e instanceof ApiError ? e.message : 'Etwas ist schiefgelaufen. Bitte versuchen Sie es noch einmal.');

function Orders() {
  const [orders, setOrders] = useState<MyOrder[] | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    api<{ orders: MyOrder[] }>('/api/orders/upcoming')
      .then((d) => setOrders(d.orders))
      .catch((e) => {
        if (e instanceof ApiError && e.status === 401) location.replace('/login');
        else setError(errorText(e));
      });
  }, []);

  async function cancel(o: MyOrder) {
    setBusy(o.id);
    setError('');
    try {
      await api(`/api/orders/${o.id}`, { method: 'DELETE' });
      setOrders((list) => list?.filter((x) => x.id !== o.id) ?? null);
      setNotice(`Bestellung „${o.item.name}“ für ${formatLongDay(o.date)} storniert.`);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(null);
    }
  }

  const byDate = new Map<string, MyOrder[]>();
  for (const o of orders ?? []) byDate.set(o.date, [...(byDate.get(o.date) ?? []), o]);
  const total = (orders ?? []).reduce((n, o) => n + o.item.priceCents, 0);

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-3xl sm:text-4xl">Meine Bestellungen</h1>
      <p className="mt-1 text-ink-soft">Alles, was Sie ab heute bestellt haben.</p>

      <div aria-live="polite">
        {notice && <p role="status" className="mt-4 rounded-md border-2 border-tray bg-tray-tint px-3 py-2 font-bold text-tray-dark">{notice}</p>}
      </div>
      {error && <p role="alert" className="mt-4 rounded-md border-2 border-brick bg-brick-tint px-3 py-2 font-bold text-brick">{error}</p>}

      {orders === null && !error && <p className="mt-6 text-ink-soft" role="status">Bestellungen werden geladen …</p>}

      {orders && orders.length === 0 && (
        <div className="mt-6 rounded-ticket border-2 border-dashed border-line bg-card p-8 text-center">
          <p className="font-display text-xl font-bold">Sie haben noch nichts bestellt.</p>
          <a href="/menu" className="btn btn-primary mt-4">Zum Speiseplan</a>
        </div>
      )}

      <div className="mt-6 space-y-6">
        {[...byDate.entries()].map(([date, list]) => (
          <section key={date} aria-labelledby={`d-${date}`} className="overflow-hidden rounded-ticket drop-shadow-[0_4px_0_rgba(27,34,56,0.12)]">
            <h2 id={`d-${date}`} className="bg-ink px-4 py-3 font-display text-xl text-white">{formatLongDay(date)}</h2>
            <div className="perforation" aria-hidden="true" />
            <ul className="divide-y divide-line bg-card">
              {list.map((o) => (
                <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div>
                    <p className="font-display text-lg">{o.item.name}</p>
                    <p className="text-ink-soft">
                      {[o.item.category ? CATEGORY_LABEL[o.item.category] : null, formatPrice(o.item.priceCents)].filter(Boolean).join(', ')}
                    </p>
                  </div>
                  {o.cancellable ? (
                    <button type="button" className="btn" disabled={busy === o.id} onClick={() => cancel(o)} aria-label={`${o.item.name} am ${formatLongDay(o.date)} stornieren`}>
                      Stornieren
                    </button>
                  ) : (
                    <p className="text-sm text-ink-soft">Nicht mehr änderbar</p>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      {orders && orders.length > 0 && (
        <p className="mt-6 rounded-md bg-card px-4 py-3 text-lg">
          Zusammen: <strong>{orders.length} {orders.length === 1 ? 'Gericht' : 'Gerichte'}</strong>, <strong>{formatPrice(total)}</strong>
        </p>
      )}
    </div>
  );
}

export default function MyOrders() {
  return (
    <AppFrame role="teacher">
      <Orders />
    </AppFrame>
  );
}
