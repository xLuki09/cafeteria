import { useEffect, useState } from 'react';
import AppFrame from './AppFrame';
import { ApiError, api, type DayItem, type WeekSummary, type WorkerDay } from '../lib/api';
import { CATEGORY_LABEL, formatLongDay, formatWeekRange } from '../lib/format';
import { addDays, isoWeekday, mondayOf, todayBerlin } from '../shared/dates';

const errorText = (e: unknown) => (e instanceof ApiError ? e.message : 'Etwas ist schiefgelaufen. Bitte versuchen Sie es noch einmal.');
const REFRESH_MS = 60_000;

/** Today, or the next Monday on weekends. */
function initialDate() {
  const t = todayBerlin();
  const wd = isoWeekday(t);
  return wd > 5 ? addDays(t, 8 - wd) : t;
}

function stepWeekday(date: string, dir: 1 | -1) {
  let d = addDays(date, dir);
  while (isoWeekday(d) > 5) d = addDays(d, dir);
  return d;
}

function Chevron() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className="chev size-5 shrink-0 transition-transform" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 8l5 5 5-5" />
    </svg>
  );
}

function ItemRow({ item, open, onToggle }: { item: DayItem; open: boolean; onToggle: (open: boolean) => void }) {
  const has = item.count > 0;
  const head = (
    <>
      <span className={`w-16 shrink-0 text-center font-display text-4xl font-bold tabular-nums ${has ? 'text-ink' : 'text-line'}`} aria-label={`${item.count} Portionen`}>
        {item.count}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block break-words font-display text-xl leading-tight">{item.name}</span>
        <span className="block text-sm text-ink-soft">
          {[item.category ? CATEGORY_LABEL[item.category] : null, item.isAvailable ? null : 'nicht verfügbar', has ? null : 'keine Bestellungen'].filter(Boolean).join(', ')}
        </span>
      </span>
    </>
  );

  if (!has) {
    return <li className="print-plain flex items-center gap-4 rounded-ticket border-2 border-line bg-card p-4 opacity-80">{head}</li>;
  }
  return (
    <li className="print-plain rounded-ticket border-2 border-ink bg-card">
      <details
        open={open}
        onToggle={(e) => {
          if (e.currentTarget.open !== open) onToggle(e.currentTarget.open);
        }}
        className="group"
      >
        <summary className="flex min-h-16 cursor-pointer list-none items-center gap-4 p-4 [&::-webkit-details-marker]:hidden">
          {head}
          <span className="no-print group-open:[&_.chev]:rotate-180"><Chevron /></span>
        </summary>
        <ul className="grid gap-x-6 gap-y-1 border-t-2 border-dashed border-line px-4 py-3 sm:grid-cols-2 lg:grid-cols-3">
          {item.people.map((p, i) => (
            <li key={`${p}-${i}`} className="py-0.5">{p}</li>
          ))}
        </ul>
      </details>
    </li>
  );
}

function DayView({ date, onDate }: { date: string; onDate: (d: string) => void }) {
  const [data, setData] = useState<WorkerDay | null>(null);
  const [error, setError] = useState('');
  const [openIds, setOpenIds] = useState<Set<string>>(new Set());
  const [showAll, setShowAll] = useState(false);
  const [updated, setUpdated] = useState<Date | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let ignore = false;
    api<WorkerDay>(`/api/worker/orders?date=${date}`)
      .then((d) => {
        if (ignore) return;
        setData(d);
        setError('');
        setUpdated(new Date());
      })
      .catch((e) => {
        if (ignore) return;
        if (e instanceof ApiError && e.status === 401) location.replace('/login');
        else setError(errorText(e));
      });
    return () => {
      ignore = true;
    };
  }, [date, tick]);

  // The kitchen leaves this screen open: refresh quietly.
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), REFRESH_MS);
    return () => clearInterval(id);
  }, []);

  // Printing always shows every name.
  useEffect(() => {
    let before = false;
    const on = () => { before = showAll; setShowAll(true); };
    const off = () => setShowAll(before);
    window.addEventListener('beforeprint', on);
    window.addEventListener('afterprint', off);
    return () => {
      window.removeEventListener('beforeprint', on);
      window.removeEventListener('afterprint', off);
    };
  }, [showAll]);

  const weekend = isoWeekday(date) > 5;
  const today = todayBerlin();

  return (
    <>
      <div className="no-print mb-5 flex flex-wrap items-end gap-3">
        <button type="button" className="btn" onClick={() => onDate(stepWeekday(date, -1))}>Vorheriger Tag</button>
        <div>
          <label htmlFor="date" className="mb-1 block text-sm font-bold">Datum</label>
          <input id="date" type="date" className="field w-auto" value={date} onChange={(e) => e.target.value && onDate(e.target.value)} />
        </div>
        <button type="button" className="btn" onClick={() => onDate(stepWeekday(date, 1))}>Nächster Tag</button>
        <button type="button" className="btn" disabled={date === today} onClick={() => onDate(initialDate())}>Heute</button>
        <button type="button" className="btn ml-auto" onClick={() => window.print()}>Drucken</button>
      </div>

      <h2 className="font-display text-2xl sm:text-3xl">{formatLongDay(date)}{date === today ? ' (heute)' : ''}</h2>

      {error && <p role="alert" className="my-4 rounded-md border-2 border-brick bg-brick-tint px-3 py-2 font-bold text-brick">{error}</p>}
      {!data && !error && <p className="mt-4 text-ink-soft" role="status">Bestellungen werden geladen …</p>}

      {data && weekend && <p className="mt-4 rounded-ticket border-2 border-dashed border-line bg-card p-6 text-center text-lg">Am Wochenende gibt es keine Essensausgabe.</p>}

      {data && !weekend && data.items.length === 0 && (
        <p className="mt-4 rounded-ticket border-2 border-dashed border-line bg-card p-6 text-center text-lg">Für diesen Tag ist kein Speiseplan eingetragen.</p>
      )}

      {data && !weekend && data.items.length > 0 && (
        <>
          <p className="mt-3 text-lg" aria-live="polite">
            <strong className="font-display text-2xl tabular-nums">{data.totalPortions}</strong> {data.totalPortions === 1 ? 'Portion' : 'Portionen'} von{' '}
            <strong className="tabular-nums">{data.totalPeople}</strong> {data.totalPeople === 1 ? 'Person' : 'Personen'}
          </p>
          <div className="no-print mt-3">
            <button type="button" className="btn" onClick={() => setShowAll((s) => !s)}>
              {showAll ? 'Alle Namen ausblenden' : 'Alle Namen anzeigen'}
            </button>
          </div>
          <ul className="mt-4 space-y-3">
            {data.items.map((item) => (
              <ItemRow
                key={item.id}
                item={item}
                open={showAll || openIds.has(item.id)}
                onToggle={(o) => {
                  if (showAll) return;
                  setOpenIds((s) => {
                    const n = new Set(s);
                    if (o) n.add(item.id); else n.delete(item.id);
                    return n;
                  });
                }}
              />
            ))}
          </ul>
          {updated && (
            <p className="no-print mt-4 text-sm text-ink-soft">
              Stand {updated.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr, aktualisiert sich jede Minute.
            </p>
          )}
        </>
      )}
    </>
  );
}

function WeekOverview({ date, onWeek, onDay }: { date: string; onWeek: (d: string) => void; onDay: (d: string) => void }) {
  const week = mondayOf(date);
  const [data, setData] = useState<WeekSummary | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let ignore = false;
    setData(null);
    api<WeekSummary>(`/api/worker/orders/summary?week=${week}`)
      .then((d) => !ignore && setData(d))
      .catch((e) => {
        if (ignore) return;
        if (e instanceof ApiError && e.status === 401) location.replace('/login');
        else setError(errorText(e));
      });
    return () => {
      ignore = true;
    };
  }, [week]);

  return (
    <>
      <div className="no-print mb-5 flex flex-wrap items-center gap-3">
        <button type="button" className="btn" onClick={() => onWeek(addDays(week, -7))}>Vorherige Woche</button>
        <button type="button" className="btn" onClick={() => onWeek(addDays(week, 7))}>Nächste Woche</button>
        <button type="button" className="btn" onClick={() => onWeek(initialDate())}>Diese Woche</button>
        <button type="button" className="btn ml-auto" onClick={() => window.print()}>Drucken</button>
      </div>
      <h2 className="font-display text-2xl sm:text-3xl">{formatWeekRange(week, addDays(week, 4))}</h2>
      {error && <p role="alert" className="my-4 rounded-md border-2 border-brick bg-brick-tint px-3 py-2 font-bold text-brick">{error}</p>}
      {!data && !error && <p className="mt-4 text-ink-soft" role="status">Wochenübersicht wird geladen …</p>}
      {data && (
        <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.days.map((d) => (
            <section key={d.day} className="print-plain overflow-hidden rounded-ticket border-2 border-ink bg-card">
              <div className="flex items-center justify-between gap-2 bg-ink px-4 py-2 text-white print:bg-white print:text-black">
                <h3 className="font-display text-lg">{formatLongDay(d.date)}</h3>
                <p className="font-bold tabular-nums">{d.totalPortions} Portionen</p>
              </div>
              {d.items.length === 0 ? (
                <p className="p-4 text-ink-soft">Kein Speiseplan</p>
              ) : (
                <ul className="divide-y divide-line">
                  {d.items.map((i) => (
                    <li key={i.id} className="flex items-baseline justify-between gap-3 px-4 py-2">
                      <span>{i.name}</span>
                      <span className={`font-display text-xl font-bold tabular-nums ${i.count ? '' : 'text-line'}`}>{i.count}</span>
                    </li>
                  ))}
                </ul>
              )}
              <div className="no-print border-t-2 border-dashed border-line p-2">
                <button type="button" className="btn w-full" onClick={() => onDay(d.date)}>
                  Namen für {new Intl.DateTimeFormat('de-DE', { weekday: 'long', timeZone: 'UTC' }).format(new Date(`${d.date}T00:00:00Z`))} ansehen
                </button>
              </div>
            </section>
          ))}
        </div>
      )}
    </>
  );
}

function Board() {
  const [date, setDate] = useState(initialDate);
  const [view, setView] = useState<'day' | 'week'>('day');

  return (
    <div>
      <div className="no-print mb-5 flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-3xl sm:text-4xl">Küche</h1>
        <div role="tablist" aria-label="Ansicht" className="flex gap-1">
          {(['day', 'week'] as const).map((v) => (
            <button
              key={v}
              type="button"
              role="tab"
              aria-selected={view === v}
              onClick={() => setView(v)}
              className={`min-h-11 rounded-md border-2 px-4 font-bold ${view === v ? 'border-ink bg-ink text-white' : 'border-line bg-card'}`}
            >
              {v === 'day' ? 'Tag' : 'Woche'}
            </button>
          ))}
        </div>
      </div>
      {view === 'day' ? (
        <DayView date={date} onDate={setDate} />
      ) : (
        <WeekOverview
          date={date}
          onWeek={setDate}
          onDay={(d) => {
            setDate(d);
            setView('day');
          }}
        />
      )}
    </div>
  );
}

export default function Dashboard() {
  return (
    <AppFrame role="worker">
      <Board />
    </AppFrame>
  );
}
