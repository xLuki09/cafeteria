/* Mock-Backend für die Skizzen: alles läuft im Browser (localStorage), es gibt keinen Server.
   Regeln wie in der echten App: Bestellen/Stornieren bis zum Vortag, Zeitzone Europe/Berlin. */
(function () {
  'use strict';

  /* ---------- Speicher (fällt auf Arbeitsspeicher zurück, falls localStorage gesperrt ist) ---------- */
  const mem = {};
  const store = (() => {
    try { localStorage.setItem('__t', '1'); localStorage.removeItem('__t'); return localStorage; }
    catch { return { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } }; }
  })();
  const P = 'kantine.';
  const load = (k, d) => { try { const v = store.getItem(P + k); return v ? JSON.parse(v) : d; } catch { return d; } };
  const save = (k, v) => { try { store.setItem(P + k, JSON.stringify(v)); } catch { /* voll oder gesperrt: Demo läuft weiter */ } };

  /* ---------- Datum (reine "JJJJ-MM-TT"-Strings, Rechnung in UTC) ---------- */
  const iso = d => d.toISOString().slice(0, 10);
  const utc = s => new Date(s + 'T00:00:00Z');
  const addDays = (s, n) => { const d = utc(s); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
  const weekday = s => utc(s).getUTCDay() || 7;           // 1 = Montag … 7 = Sonntag
  const mondayOf = s => addDays(s, 1 - weekday(s));
  const isDate = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && iso(utc(s)) === s;

  // ?today=2026-12-21 überschreibt "heute" (für Demos der Bestellfrist) und bleibt gespeichert; ?today=reset hebt es auf.
  try {
    const q = new URLSearchParams(location.search).get('today');
    if (q === 'reset') store.removeItem(P + 'today');
    else if (q && isDate(q)) store.setItem(P + 'today', q);
  } catch { /* ohne URL-Parameter weiter */ }
  const today = () => store.getItem(P + 'today') || new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const isOrderable = date => date > today();
  /** Am Wochenende ist die nächste Woche die nützliche. */
  const defaultWeek = () => { const t = today(); return weekday(t) > 5 ? addDays(mondayOf(t), 7) : mondayOf(t); };
  const defaultDay = () => { const t = today(); const w = weekday(t); return w > 5 ? addDays(t, 8 - w) : t; };

  /* ---------- Formatierung (Deutsch) ---------- */
  const f = (o) => new Intl.DateTimeFormat('de-DE', { timeZone: 'UTC', ...o });
  const euro = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' });
  const fmt = {
    price: c => euro.format(c / 100),
    longDay: s => f({ weekday: 'long', day: 'numeric', month: 'long' }).format(utc(s)),
    weekday: s => f({ weekday: 'long' }).format(utc(s)),
    shortWd: s => f({ weekday: 'short' }).format(utc(s)).replace('.', ''),
    ddmm: s => s.slice(8) + '.' + s.slice(5, 7) + '.',
    dayMonth: s => f({ day: 'numeric', month: 'long' }).format(utc(s)),
    weekRange: m => f({ day: 'numeric', month: 'long' }).format(utc(m)) + ' bis ' + f({ day: 'numeric', month: 'long', year: 'numeric' }).format(utc(addDays(m, 4))),
  };
  const CAT = { main: 'Hauptgericht', vegetarian: 'Vegetarisch', salad: 'Salat', dessert: 'Dessert' };

  /* ---------- Speiseplan: 4-Wochen-Rotation (wie db/generate-seed.mjs) ---------- */
  // [Name, Beschreibung, Preis in Cent, Kategorie]
  const ROT = [
    [[['Spaghetti Bolognese', 'Hackfleischsauce, Parmesan', 450, 'main'], ['Gemüselasagne', 'Zucchini, Spinat, Béchamel', 450, 'vegetarian'], ['Gemischter Salat', 'Mit Joghurtdressing', 250, 'salad']],
     [['Hähnchengeschnetzeltes', 'Champignonrahm, Reis', 520, 'main'], ['Käsespätzle', 'Röstzwiebeln, Bergkäse', 480, 'vegetarian'], ['Obstsalat', 'Saisonales Obst', 230, 'dessert']],
     [['Currywurst', 'Pommes frites', 450, 'main'], ['Linseneintopf', 'Mit Wiener Würstchen oder vegan', 420, 'vegetarian'], ['Karottenrohkost', 'Orange-Honig-Dressing', 230, 'salad']],
     [['Schweineschnitzel', 'Kartoffelsalat, Zitrone', 550, 'main'], ['Gemüsepfanne', 'Süßkartoffel, Paprika, Kokosmilch', 480, 'vegetarian'], ['Griechischer Salat', 'Feta, Oliven, Gurke', 280, 'salad']],
     [['Fischstäbchen', 'Kartoffelpüree, Erbsen', 450, 'main'], ['Pfannkuchen', 'Apfelmus, Zimt-Zucker', 400, 'vegetarian'], ['Quarkspeise', 'Mit Beeren', 230, 'dessert']]],
    [[['Chili con Carne', 'Reis, saure Sahne', 480, 'main'], ['Gemüsecurry', 'Kichererbsen, Basmatireis', 450, 'vegetarian'], ['Bohnensalat', 'Rote Zwiebeln, Essig-Öl', 250, 'salad']],
     [['Rinderroulade', 'Rotkohl, Klöße', 620, 'main'], ['Kartoffelgratin', 'Mit Blattsalat', 480, 'vegetarian'], ['Vanillepudding', 'Mit Kirschen', 230, 'dessert']],
     [['Hühnerfrikassee', 'Reis, Spargel, Erbsen', 520, 'main'], ['Tomatensuppe', 'Mit Brot', 380, 'vegetarian'], ['Coleslaw', 'Weißkohl, Möhre', 230, 'salad']],
     [['Frikadellen', 'Kartoffelpüree, Rahmsoße', 480, 'main'], ['Falafel-Bowl', 'Hummus, Tomate, Gurke', 500, 'vegetarian'], ['Caesar Salad', 'Mit Hähnchenstreifen', 320, 'salad']],
     [['Lachsfilet', 'Dillsoße, Petersilienkartoffeln', 650, 'main'], ['Gnocchi', 'Tomaten-Basilikum-Soße', 450, 'vegetarian'], ['Griesbrei', 'Mit Himbeersoße', 230, 'dessert']]],
    [[['Gulasch', 'Nudeln, Gurkensalat', 520, 'main'], ['Spinat-Ricotta-Tortelloni', 'Tomatensoße', 480, 'vegetarian'], ['Tomaten-Mozzarella', 'Basilikum', 280, 'salad']],
     [['Pizza Salami', 'Hausgemacht', 450, 'main'], ['Pizza Margherita', 'Hausgemacht', 420, 'vegetarian'], ['Obstsalat', 'Saisonales Obst', 230, 'dessert']],
     [['Kasseler', 'Sauerkraut, Püree', 560, 'main'], ['Kürbissuppe', 'Kürbiskerne, Brot', 400, 'vegetarian'], ['Rote-Bete-Salat', 'Meerrettich', 250, 'salad']],
     [['Hähnchenkeule', 'Reis, Gemüse', 500, 'main'], ['Ofengemüse', 'Feta, Kartoffeln', 470, 'vegetarian'], ['Nudelsalat', 'Mais, Paprika', 250, 'salad']],
     [['Backfisch', 'Remoulade, Kartoffelsalat', 520, 'main'], ['Milchreis', 'Zimt, Apfelkompott', 380, 'vegetarian'], ['Joghurt', 'Mit Honig und Nüssen', 230, 'dessert']]],
    [[['Königsberger Klopse', 'Kapernsoße, Kartoffeln', 520, 'main'], ['Gemüse-Risotto', 'Parmesan', 460, 'vegetarian'], ['Gurkensalat', 'Dill, Joghurt', 230, 'salad']],
     [['Burger', 'Rindfleisch, Pommes', 580, 'main'], ['Veggie-Burger', 'Bohnenpatty, Pommes', 540, 'vegetarian'], ['Karamellpudding', '', 230, 'dessert']],
     [['Erbsensuppe', 'Mit Würstchen', 420, 'main'], ['Kartoffelpuffer', 'Apfelmus, Kräuterquark', 450, 'vegetarian'], ['Möhren-Apfel-Salat', '', 230, 'salad']],
     [['Putengeschnetzeltes', 'Paprikarahm, Nudeln', 520, 'main'], ['Tofu-Wok', 'Gemüse, Reis, Sojasoße', 480, 'vegetarian'], ['Asia-Salat', 'Sesamdressing', 260, 'salad']],
     [['Bratwurst', 'Sauerkraut, Püree', 480, 'main'], ['Quarkkeulchen', 'Pflaumenmus', 420, 'vegetarian'], ['Obstquark', '', 230, 'dessert']]],
  ];
  // Woche A beginnt am 21.12.2026, genau wie das Seed-Skript der echten App.
  const weekIndex = monday => (((Math.round((utc(monday) - utc('2026-12-21')) / (7 * 864e5)) % 4) + 4) % 4);

  const patches = () => load('menu.patch', {});     // id -> geänderte Felder
  const removed = () => load('menu.removed', []);   // ausgeblendete/gelöschte Basis-Gerichte
  const extras = () => load('menu.extra', []);      // von der Küche neu angelegte Gerichte

  function weekItems(week) {
    const out = [];
    ROT[weekIndex(week)].forEach((dishes, d) => dishes.forEach(([name, desc, price, cat], i) => {
      out.push({ id: `${week}:${d + 1}:${i}`, week, day: d + 1, name, desc, price, cat, available: true, order: i });
    }));
    extras().filter(x => x.week === week).forEach((x, i) => out.push({ ...x, order: 100 + i }));
    const gone = new Set(removed()); const pat = patches();
    return out.filter(x => !gone.has(x.id)).map(x => ({ ...x, ...(pat[x.id] || {}) }))
      .sort((a, b) => a.day - b.day || a.order - b.order);
  }
  const findItem = id => { const week = id.split(':')[0]; if (id.startsWith('x')) { const e = extras().find(x => x.id === id); return e && weekItems(e.week).find(x => x.id === id); } return weekItems(week).find(x => x.id === id); };
  const itemDate = it => addDays(it.week, it.day - 1);

  /* ---------- Konten (Demo: Klartext-Passwörter, nur für diese Skizzen!) ---------- */
  const DEFAULT_USERS = [
    { id: 'u-demo-teacher', email: 'lehrer@schule.de', pw: 'passwort123', role: 'teacher', name: 'Berta Beispiel' },
    { id: 'u-demo-worker', email: 'kueche@schule.de', pw: 'kueche123', role: 'worker', name: 'Küche Test' },
  ];
  const users = () => { const u = load('users', null); if (u) return u; save('users', DEFAULT_USERS); return DEFAULT_USERS.slice(); };
  const session = () => { const id = load('session', null); return id ? users().find(u => u.id === id) || null : null; };
  const pub = u => ({ id: u.id, email: u.email, role: u.role, name: u.name });

  function register({ name, email, password }) {
    name = String(name || '').trim(); email = String(email || '').trim().toLowerCase(); password = String(password || '');
    if (name.length < 2 || name.length > 80) return { error: 'Bitte geben Sie Ihren Namen an.', field: 'name' };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: 'Bitte geben Sie eine gültige E-Mail-Adresse an.', field: 'email' };
    if (password.length < 8) return { error: 'Das Passwort muss mindestens 8 Zeichen lang sein.', field: 'password' };
    const all = users();
    if (all.some(u => u.email === email)) return { error: 'Mit dieser E-Mail-Adresse gibt es schon ein Konto.', field: 'email' };
    const u = { id: 'u-' + Math.random().toString(36).slice(2, 10), email, pw: password, role: 'teacher', name };
    all.push(u); save('users', all); save('session', u.id);
    return { user: pub(u) };
  }
  function login({ email, password }) {
    email = String(email || '').trim().toLowerCase();
    const u = users().find(x => x.email === email && x.pw === String(password || ''));
    if (!u) return { error: 'E-Mail-Adresse oder Passwort ist falsch.' };
    save('session', u.id);
    return { user: pub(u) };
  }
  const logout = () => store.removeItem(P + 'session');
  const homeFor = role => (role === 'worker' ? 'dashboard.html' : 'menu.html');

  /* ---------- Bestellungen ---------- */
  const orders = () => load('orders', []);
  function order(userId, itemId) {
    const it = findItem(itemId);
    if (!it) return { error: 'Dieses Gericht gibt es nicht.' };
    if (!it.available) return { error: `„${it.name}“ ist nicht verfügbar.` };
    if (!isOrderable(itemDate(it))) return { error: `„${it.name}“ kann nicht mehr bestellt werden. Bestellungen sind bis zum Vortag möglich.` };
    const all = orders(); let o = all.find(x => x.userId === userId && x.itemId === itemId);
    if (o && o.status !== 'cancelled') return { ok: true, order: o };       // schon bestellt: nichts doppelt
    if (o) { o.status = 'pending'; o.at = Date.now(); }                     // storniert: wieder aktivieren
    else { o = { id: 'o-' + Math.random().toString(36).slice(2, 10), userId, itemId, date: itemDate(it), at: Date.now(), status: 'pending' }; all.push(o); }
    save('orders', all);
    return { ok: true, order: o };
  }
  function cancel(userId, orderId) {
    const all = orders(); const o = all.find(x => x.id === orderId && x.userId === userId);
    if (!o || o.status === 'cancelled') return { error: 'Bestellung nicht gefunden.' };
    if (!isOrderable(o.date)) return { error: 'Diese Bestellung kann nicht mehr storniert werden. Stornierungen sind bis zum Vortag möglich.' };
    o.status = 'cancelled'; save('orders', all);
    return { ok: true };
  }
  const activeOrder = (userId, itemId) => orders().find(o => o.userId === userId && o.itemId === itemId && o.status !== 'cancelled') || null;

  /** Speiseplan einer Woche für eine Lehrkraft, mit ihren eigenen Bestellungen. */
  function menuWeek(week, userId) {
    const items = weekItems(week);
    return [1, 2, 3, 4, 5].map(day => ({
      day, date: addDays(week, day - 1),
      items: items.filter(i => i.day === day).map(i => { const o = userId ? activeOrder(userId, i.id) : null; return { ...i, orderId: o ? o.id : null }; }),
    }));
  }
  function upcoming(userId) {
    const t = today();
    return orders().filter(o => o.userId === userId && o.status !== 'cancelled' && o.date >= t)
      .map(o => ({ ...o, item: findItem(o.itemId) })).filter(o => o.item)
      .sort((a, b) => a.date.localeCompare(b.date) || a.item.order - b.item.order)
      .map(o => ({ id: o.id, date: o.date, item: o.item, cancellable: isOrderable(o.date) }));
  }

  /* ---------- Küche: andere Kolleg:innen sind simuliert, damit die Zahlen etwas hergeben ---------- */
  const NAMES = ['Anna Berger', 'Daniel Weiß', 'Elif Kaya', 'Frank Moser', 'Gisela Braun', 'Hannes Roth', 'Ines Vogel', 'Jonas Keller', 'Katja Neumann', 'Lars Hoffmann', 'Marta Kowalski', 'Nils Schäfer', 'Olga Petrova', 'Paul Lindner', 'Qendresa Hoxha', 'Rita Albrecht', 'Stefan Maier', 'Tamara Böhm', 'Udo Franke', 'Vera Lang', 'Walter Engel', 'Xenia Bauer', 'Yusuf Demir', 'Zoe Hartmann', 'Axel Brandt', 'Bianca Sommer', 'Clemens Arnold', 'Doris Winter', 'Emil Fuchs'];
  const hash = s => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  function fakeBuyers(itemId) {
    if (itemId.startsWith('x')) return [];                 // neu angelegte Gerichte haben noch keine Bestellungen
    const h = hash(itemId), n = 2 + (h % 13), start = (h >>> 5) % NAMES.length, out = [];
    for (let i = 0; i < n; i++) out.push(NAMES[(start + i * 7) % NAMES.length]);   // 29 Namen, Schritt 7: keine Wiederholung
    return out;
  }
  function buyers(itemId) {
    const real = orders().filter(o => o.itemId === itemId && o.status !== 'cancelled').map(o => (users().find(u => u.id === o.userId) || {}).name).filter(Boolean);
    return [...fakeBuyers(itemId), ...real].sort((a, b) => a.localeCompare(b, 'de'));
  }
  function dayReport(date) {
    const wd = weekday(date);
    if (wd > 5) return { date, weekday: wd, items: [], totalPortions: 0, totalPeople: 0 };
    const items = weekItems(mondayOf(date)).filter(i => i.day === wd).map(i => { const p = buyers(i.id); return { id: i.id, name: i.name, desc: i.desc, cat: i.cat, available: i.available, price: i.price, count: p.length, people: p }; });
    const all = new Set(); items.forEach(i => i.people.forEach(n => all.add(n)));
    return { date, weekday: wd, items, totalPortions: items.reduce((n, i) => n + i.count, 0), totalPeople: all.size };
  }
  function weekReport(week) {
    return [1, 2, 3, 4, 5].map(d => { const r = dayReport(addDays(week, d - 1)); return { day: d, date: r.date, items: r.items, totalPortions: r.totalPortions }; });
  }

  /* ---------- Speiseplan pflegen (nur Küche) ---------- */
  function validItem(b) {
    const name = String(b.name || '').trim(); const price = Math.round(Number(b.price));
    if (name.length < 2 || name.length > 120) return 'Bitte geben Sie einen Namen für das Gericht an.';
    if (!Number.isFinite(price) || price < 0 || price > 10000) return 'Ungültiger Preis.';
    if (b.cat && !CAT[b.cat]) return 'Ungültige Kategorie.';
    return null;
  }
  function addItem({ week, day, name, desc, price, cat }) {
    const err = validItem({ name, price, cat }); if (err) return { error: err };
    if (!(day >= 1 && day <= 5)) return { error: 'Der Tag muss zwischen Montag und Freitag liegen.' };
    const list = extras(); const id = 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    list.push({ id, week, day, name: String(name).trim(), desc: String(desc || '').trim(), price: Math.round(Number(price)), cat: cat || null, available: true });
    save('menu.extra', list); return { ok: true, id };
  }
  function patchItem(id, fields) {
    const it = findItem(id); if (!it) return { error: 'Gericht nicht gefunden.' };
    if (fields.name !== undefined || fields.price !== undefined) {
      const err = validItem({ name: fields.name ?? it.name, price: fields.price ?? it.price, cat: fields.cat ?? it.cat }); if (err) return { error: err };
    }
    if (id.startsWith('x')) { const list = extras(); const e = list.find(x => x.id === id); Object.assign(e, fields); save('menu.extra', list); }
    else { const p = patches(); p[id] = { ...(p[id] || {}), ...fields }; save('menu.patch', p); }
    return { ok: true };
  }
  function removeItem(id) {
    if (buyers(id).length) return { error: 'Für dieses Gericht gibt es Bestellungen. Setzen Sie es stattdessen auf „nicht verfügbar“.' };
    if (id.startsWith('x')) save('menu.extra', extras().filter(x => x.id !== id));
    else save('menu.removed', [...removed(), id]);
    return { ok: true };
  }
  function resetDemo() { ['users', 'session', 'orders', 'menu.patch', 'menu.removed', 'menu.extra', 'today'].forEach(k => store.removeItem(P + k)); }

  window.Kantine = {
    today, addDays, weekday, mondayOf, isDate, isOrderable, defaultWeek, defaultDay, fmt, CAT,
    session, register, login, logout, homeFor,
    weekItems, itemDate, menuWeek, order, cancel, upcoming,
    dayReport, weekReport, addItem, patchItem, removeItem, resetDemo,
    demo: { teacher: { email: 'lehrer@schule.de', password: 'passwort123' }, worker: { email: 'kueche@schule.de', password: 'kueche123' } },
  };
})();
