import { useEffect, useState } from 'react';
import AppFrame from './AppFrame';
import { ApiError, api, post, type MenuDay, type MenuItem, type MenuResponse } from '../lib/api';
import { CATEGORY_LABEL, formatLongDay, formatPrice, formatShortDate, formatShortWeekday, formatWeekRange, formatWeekday } from '../lib/format';
import { addDays, isoWeekday, mondayOf, todayBerlin } from '../shared/dates';

type Notice = { kind: 'ok' | 'error'; text: string } | null;

const errorText = (e: unknown) => (e instanceof ApiError ? e.message : 'Etwas ist schiefgelaufen. Bitte versuchen Sie es noch einmal.');

/** On weekends the next week is the useful one. */
function initialWeek() {
  const t = todayBerlin();
  return isoWeekday(t) > 5 ? addDays(mondayOf(t), 7) : mondayOf(t);
}

function CheckIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className="size-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 10.5l4 4 8-9" />
    </svg>
  );
}

function ItemCard({ item, orderable, busy, onToggle }: { item: MenuItem; orderable: boolean; busy: boolean; onToggle: () => void }) {
  const ordered = item.orderId !== null;
  return (
    <li className={`rounded-lg border-2 p-3 ${ordered ? 'border-mustard bg-mustard-tint' : 'border-line bg-white'} ${!item.isAvailable && !ordered ? 'opacity-70' : ''}`}>
      <h3 className="font-display text-lg leading-snug break-words hyphens-auto">{item.name}</h3>
      {item.description && <p className="text-ink-soft break-words hyphens-auto">{item.description}</p>}
      <p className="mt-1 flex items-baseline justify-between gap-2">
        <span className="text-sm text-ink-soft">{item.category ? CATEGORY_LABEL[item.category] : ''}</span>
        <span className="font-bold tabular-nums whitespace-nowrap">{formatPrice(item.priceCents)}</span>
      </p>

      {ordered && (
        <p className="mt-2 flex items-center gap-1 font-bold text-ink">
          <CheckIcon /> Bestellt
        </p>
      )}

      <div className="mt-3">
        {ordered && orderable && (
          <button type="button" className="btn w-full" disabled={busy} onClick={onToggle} aria-label={`${item.name} stornieren`}>
            Stornieren
          </button>
        )}
        {ordered && !orderable && <p className="text-sm text-ink-soft">Nicht mehr änderbar</p>}
        {!ordered && orderable && item.isAvailable && (
          <button type="button" className="btn btn-primary w-full" disabled={busy} onClick={onToggle} aria-label={`${item.name} bestellen`}>
            Bestellen
          </button>
        )}
        {!ordered && orderable && !item.isAvailable && (
          <button type="button" className="btn w-full" disabled>
            Nicht verfügbar
          </button>
        )}
        {!ordered && !orderable && (
          <button type="button" className="btn w-full" disabled>
            Bestellfrist vorbei
          </button>
        )}
      </div>
    </li>
  );
}

function WeekView() {
  const [week, setWeek] = useState(initialWeek);
  const [data, setData] = useState<MenuResponse | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const [notice, setNotice] = useState<Notice>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [activeDay, setActiveDay] = useState<number | null>(null);

  useEffect(() => {
    let ignore = false;
    api<MenuResponse>(`/api/menu?week=${week}`)
      .then((d) => {
        if (ignore) return;
        setData(d);
        setError('');
        // Default tab (small screens): the first day that can still be ordered, else Monday.
        setActiveDay((cur) => cur ?? (d.days.find((x) => x.date > d.today)?.day ?? 1));
      })
      .catch((e) => {
        if (ignore) return;
        if (e instanceof ApiError && e.status === 401) location.replace('/login');
        else setError(errorText(e));
      });
    return () => {
      ignore = true;
    };
  }, [week, reloadKey]);

  function go(w: string) {
    setData(null);
    setError('');
    setNotice(null);
    setActiveDay(null);
    setWeek(w);
  }

  function patchItem(id: string, orderId: string | null) {
    setData((d) => d && { ...d, days: d.days.map((day) => ({ ...day, items: day.items.map((it) => (it.id === id ? { ...it, orderId } : it)) })) });
  }

  async function toggle(day: MenuDay, item: MenuItem) {
    if (busy.has(item.id)) return;
    const ordering = item.orderId === null;
    setBusy((b) => new Set(b).add(item.id));
    patchItem(item.id, ordering ? 'pending' : null); // optimistic
    try {
      if (ordering) await post('/api/orders', { menuItemIds: [item.id] });
      else await api(`/api/orders/${item.orderId}`, { method: 'DELETE' });
      setNotice({
        kind: 'ok',
        text: ordering ? `„${item.name}“ für ${formatLongDay(day.date)} bestellt.` : `Bestellung „${item.name}“ für ${formatLongDay(day.date)} storniert.`,
      });
    } catch (e) {
      patchItem(item.id, item.orderId);
      setNotice({ kind: 'error', text: errorText(e) });
    } finally {
      setBusy((b) => {
        const n = new Set(b);
        n.delete(item.id);
        return n;
      });
      setReloadKey((k) => k + 1); // pick up real order ids and any changes by the kitchen
    }
  }

  const thisWeek = mondayOf(todayBerlin());
  const days = data?.days ?? [];
  const orderedItems = days.flatMap((d) => d.items.filter((i) => i.orderId !== null));
  const total = orderedItems.reduce((n, i) => n + i.priceCents, 0);
  const hasMenu = days.some((d) => d.items.length > 0);

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl">Speiseplan</h1>
          <p className="mt-1 text-ink-soft" aria-live="polite">{formatWeekRange(week, addDays(week, 4))}</p>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Woche wechseln">
          <button type="button" className="btn" onClick={() => go(addDays(week, -7))}>Vorherige Woche</button>
          <button type="button" className="btn" onClick={() => go(thisWeek)} disabled={week === thisWeek}>Diese Woche</button>
          <button type="button" className="btn" onClick={() => go(addDays(week, 7))}>Nächste Woche</button>
        </div>
      </div>

      <div aria-live="polite" className="min-h-0">
        {notice && (
          <p role={notice.kind === 'error' ? 'alert' : 'status'} className={`mb-4 rounded-md border-2 px-3 py-2 font-bold ${notice.kind === 'error' ? 'border-brick bg-brick-tint text-brick' : 'border-tray bg-tray-tint text-tray-dark'}`}>
            {notice.text}
          </p>
        )}
      </div>

      {error && (
        <p role="alert" className="mb-4 rounded-md border-2 border-brick bg-brick-tint px-3 py-2 font-bold text-brick">
          {error}{' '}
          <button type="button" className="underline" onClick={() => setReloadKey((k) => k + 1)}>Erneut laden</button>
        </p>
      )}

      {!data && !error && <p className="text-ink-soft" role="status">Speiseplan wird geladen …</p>}

      {data && !hasMenu && (
        <div className="rounded-ticket border-2 border-dashed border-line bg-card p-8 text-center">
          <p className="font-display text-xl font-bold">Für diese Woche gibt es noch keinen Speiseplan.</p>
          <p className="mt-1 text-ink-soft">Schauen Sie später noch einmal vorbei oder wechseln Sie die Woche.</p>
        </div>
      )}

      {data && hasMenu && (
        <>
          {/* Day tabs: small and medium screens */}
          <div role="tablist" aria-label="Wochentag" className="mb-4 grid grid-cols-5 gap-1 lg:hidden">
            {days.map((d) => {
              const n = d.items.filter((i) => i.orderId !== null).length;
              const selected = activeDay === d.day;
              return (
                <button
                  key={d.day}
                  type="button"
                  role="tab"
                  id={`tab-${d.day}`}
                  aria-selected={selected}
                  aria-controls={`panel-${d.day}`}
                  onClick={() => setActiveDay(d.day)}
                  className={`min-h-14 rounded-md border-2 px-1 py-1 text-center font-bold ${selected ? 'border-ink bg-ink text-white' : 'border-line bg-card'}`}
                >
                  <span className="block">{formatShortWeekday(d.date)}</span>
                  <span className="block text-sm font-normal">{d.date.slice(8)}.{d.date.slice(5, 7)}.</span>
                  {n > 0 && <span className="sr-only">, {n} bestellt</span>}
                  {n > 0 && <span aria-hidden="true" className="mx-auto mt-0.5 block h-1.5 w-6 rounded-full bg-mustard" />}
                </button>
              );
            })}
          </div>

          <div className="grid gap-4 lg:grid-cols-5">
            {days.map((d) => {
              const orderable = d.date > data.today;
              const n = d.items.filter((i) => i.orderId !== null).length;
              return (
                <section
                  key={d.day}
                  id={`panel-${d.day}`}
                  role="tabpanel"
                  aria-labelledby={`tab-${d.day}`}
                  className={`${activeDay === d.day ? 'block' : 'hidden'} overflow-hidden rounded-ticket drop-shadow-[0_4px_0_rgba(27,34,56,0.12)] lg:block`}
                >
                  <div className="flex items-baseline justify-between gap-2 bg-ink px-4 py-3 text-white">
                    <div>
                      <h2 className="font-display text-xl">{formatWeekday(d.date)}</h2>
                      <p className="text-sm text-white/80">{formatShortDate(d.date)}{d.date === data.today ? ' · Heute' : ''}</p>
                    </div>
                    {n > 0 && <p className="rounded-full bg-mustard px-2 py-0.5 text-sm font-bold text-ink">{n} bestellt</p>}
                  </div>
                  <div className="perforation" aria-hidden="true" />
                  <div className="bg-card p-3">
                    {d.items.length === 0 ? (
                      <p className="py-4 text-center text-ink-soft">Kein Angebot</p>
                    ) : (
                      <ul className="space-y-3">
                        {d.items.map((item) => (
                          <ItemCard key={item.id} item={item} orderable={orderable} busy={busy.has(item.id)} onToggle={() => toggle(d, item)} />
                        ))}
                      </ul>
                    )}
                  </div>
                </section>
              );
            })}
          </div>

          <p className="mt-6 rounded-md bg-card px-4 py-3 text-lg" aria-live="polite">
            {orderedItems.length === 0 ? (
              'Diese Woche haben Sie noch nichts bestellt.'
            ) : (
              <>
                Diese Woche bestellt: <strong>{orderedItems.length} {orderedItems.length === 1 ? 'Gericht' : 'Gerichte'}</strong>, zusammen <strong>{formatPrice(total)}</strong>
              </>
            )}
          </p>
        </>
      )}
    </div>
  );
}

export default function WeekMenu() {
  return (
    <AppFrame role="teacher">
      <WeekView />
    </AppFrame>
  );
}
