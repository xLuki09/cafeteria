(function () {
  'use strict';
  const K = window.Kantine, U = window.UI, $ = U.$, $$ = U.$$, esc = U.esc, fmt = K.fmt;
  const user = U.guard('worker'); if (!user) return;

  const VIEWS = ['tag', 'woche', 'plan'];
  let view = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'tag';
  let date = K.defaultDay();
  const open = new Set();         // aufgeklappte Gerichte (Tagesansicht)
  let sig = '';                   // erkennt, ob die Gerichteliste neu gebaut werden muss
  let editId = null, lastDay = 1; // Speiseplan pflegen
  const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;
  const money = c => fmt.price(c);
  const stand = () => { $('#stand').textContent = 'Stand ' + new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' }) + ' Uhr. Die Ansicht aktualisiert sich jede Minute.'; };

  /* ======================= Tag ======================= */
  function dayBar() {
    $('#view').innerHTML = `
      <div class="grid cols-4 no-print" style="border-top:1px solid var(--border)">
        <div class="cell btn-cell"><button class="btn btn--ghost" id="prev"><span>Vorheriger Tag</span></button></div>
        <div class="cell form-grid" style="padding:20px"><label for="date">Datum</label><input id="date" type="date" value="${date}"></div>
        <div class="cell btn-cell"><button class="btn btn--ghost" id="next"><span>Nächster Tag</span></button></div>
        <div class="cell btn-cell"><button class="btn btn--ghost" id="today"><span>Heute</span></button></div>
      </div>
      <div id="totals"></div><div id="list"></div>`;
    sig = ''; refreshDay();
  }
  function step(dir) { let d = K.addDays(date, dir); while (K.weekday(d) > 5) d = K.addDays(d, dir); date = d; dayBar(); }

  function refreshDay() {
    const r = K.dayReport(date), weekend = K.weekday(date) > 5, isToday = date === K.today();
    $('#heading').textContent = fmt.longDay(date) + (isToday ? ' (heute)' : '');
    $('#today').disabled = date === K.defaultDay();
    stand();
    const newSig = date + '|' + r.items.map(i => i.id + i.available).join(',');

    if (weekend || !r.items.length) {
      $('#totals').innerHTML = ''; sig = newSig;
      $('#list').innerHTML = `<div class="cell empty-cell" style="border-right:0"><p class="statement" style="max-width:30ch">${weekend ? 'Am Wochenende gibt es keine Essensausgabe.' : 'Für diesen Tag ist kein Speiseplan eingetragen.'}</p></div>`;
      return;
    }
    if (newSig !== sig) {      // Aufbau
      sig = newSig;
      $('#totals').innerHTML = `
        <div class="grid cols-4" style="border-top:1px solid var(--border)">
          <div class="cell cell--col" style="min-height:220px"><span class="wordmark wordmark--num rolling" id="t-por"></span><p class="statement">Portionen</p></div>
          <div class="cell cell--col"><span class="wordmark wordmark--num rolling" id="t-per"></span><p class="statement">Personen</p></div>
          <div class="cell btn-cell no-print"><button class="btn btn--ghost" id="all" style="height:100%;align-items:flex-end;padding-bottom:20px"><span></span>${U.ARROW('arrow--sm')}</button></div>
          <div class="cell btn-cell no-print"><button class="btn btn--accent" id="print" style="height:100%;align-items:flex-end;padding-bottom:20px"><span>Drucken</span>${U.ARROW('arrow--sm')}</button></div>
        </div>`;
      $('#list').innerHTML = r.items.map(i => `
        <article data-id="${i.id}" style="border-top:1px solid var(--border)">
          <div class="kitchen-row${i.count ? '' : ' none'}">
            <div class="cell count-cell" style="${i.count ? '' : 'opacity:.4'}"><span class="wordmark wordmark--num rolling" data-count="${i.id}"></span></div>
            <div class="cell"><h2 class="statement" style="font-weight:600;letter-spacing:-.02em">${esc(i.name)}</h2><p class="small" style="margin-top:8px">${[i.cat ? K.CAT[i.cat] : null, money(i.price), i.available ? null : 'nicht verfügbar'].filter(Boolean).join(', ')}</p>${i.desc ? `<p class="small" style="margin-top:4px">${esc(i.desc)}</p>` : ''}</div>
            <div class="cell btn-cell no-print">${i.count ? `<button class="btn btn--ghost" data-toggle="${i.id}" aria-controls="names-${i.id}" style="height:100%;align-items:flex-end;padding-bottom:20px"><span></span>${U.ARROW('arrow--sm')}</button>` : `<div class="btn" style="opacity:.4;height:100%;align-items:flex-end;padding-bottom:20px"><span>Keine Bestellungen</span></div>`}</div>
          </div>
          <ul class="names" id="names-${i.id}" hidden></ul>
        </article>`).join('');
    }
    // Aktualisierung an Ort und Stelle: Ziffern rollen nur, wenn sich etwas ändert
    U.setRolling($('#t-por'), r.totalPortions, plural(r.totalPortions, 'Portion', 'Portionen'));
    U.setRolling($('#t-per'), r.totalPeople, plural(r.totalPeople, 'Person', 'Personen'));
    r.items.forEach(i => {
      U.setRolling($(`[data-count="${i.id}"]`), i.count, plural(i.count, 'Portion', 'Portionen') + ' ' + i.name);
      const ul = document.getElementById('names-' + i.id); if (!ul) return;
      const html = i.people.map(n => `<li>${esc(n)}</li>`).join(''); if (ul.innerHTML !== html) ul.innerHTML = html;
      const t = $(`[data-toggle="${i.id}"]`), isOpen = open.has(i.id);
      ul.hidden = !isOpen;
      if (t) { t.setAttribute('aria-expanded', String(isOpen)); t.firstElementChild.textContent = isOpen ? 'Namen verbergen' : 'Namen anzeigen'; }
    });
    const allOpen = r.items.filter(i => i.count).every(i => open.has(i.id));
    $('#all').firstElementChild.textContent = allOpen ? 'Alle Namen verbergen' : 'Alle Namen anzeigen';
    $('#all').dataset.state = allOpen ? 'open' : 'closed';
  }

  /* ======================= Woche ======================= */
  function weekView() {
    const week = K.mondayOf(date), rep = K.weekReport(week);
    $('#heading').textContent = fmt.weekRange(week); stand();
    $('#view').innerHTML = `
      <div class="grid cols-3 no-print" style="border-top:1px solid var(--border)">
        <div class="cell btn-cell"><button class="btn btn--ghost" id="wprev"><span>Vorherige Woche</span></button></div>
        <div class="cell btn-cell"><button class="btn btn--ghost" id="wnow"><span>Diese Woche</span></button></div>
        <div class="cell btn-cell"><button class="btn btn--ghost" id="wnext"><span>Nächste Woche</span></button></div>
      </div>
      <div class="grid cols-5 week-grid" style="border-top:1px solid var(--border)">${rep.map(d => `
        <section class="cell cell--col" style="min-height:420px" aria-labelledby="w-${d.day}">
          <div><h2 class="statement" id="w-${d.day}" style="font-weight:600;letter-spacing:-.02em">${fmt.weekday(d.date)}</h2><p class="small">${fmt.ddmm(d.date)}</p></div>
          <ul style="display:grid;gap:12px">${d.items.map(i => `<li class="small" style="display:flex;justify-content:space-between;gap:12px"><span>${esc(i.name)}</span><strong>${i.count}</strong></li>`).join('')}</ul>
          <div><p class="statement" style="margin-bottom:12px">${plural(d.totalPortions, 'Portion', 'Portionen')}</p>
          <div class="no-print" style="margin:0 calc(var(--cell-pad)*-1) calc(var(--cell-pad)*-1);border-top:1px solid var(--border)"><button class="btn btn--ghost" data-goto="${d.date}" aria-label="Namen für ${fmt.weekday(d.date)} ansehen"><span>Namen ansehen</span>${U.ARROW('arrow--sm')}</button></div></div>
        </section>`).join('')}</div>
      <div class="grid cols-2 no-print" style="border-top:1px solid var(--border)"><div class="cell btn-cell" style="grid-column:1/-1"><button class="btn btn--accent" id="print"><span>Wochenübersicht drucken</span>${U.ARROW()}</button></div></div>`;
    $('#wnow').disabled = week === K.mondayOf(K.defaultDay());
  }

  /* ======================= Speiseplan pflegen ======================= */
  const parsePrice = v => { const n = Number(String(v).trim().replace(/\s/g, '').replace('€', '').replace(',', '.')); return Number.isFinite(n) && String(v).trim() !== '' ? Math.round(n * 100) : NaN; };

  function planShell() {
    const week = K.mondayOf(date);
    $('#heading').textContent = 'Speiseplan ' + fmt.weekRange(week); stand();
    $('#view').innerHTML = `
      <div class="grid cols-3 no-print" style="border-top:1px solid var(--border)">
        <div class="cell btn-cell"><button class="btn btn--ghost" id="wprev"><span>Vorherige Woche</span></button></div>
        <div class="cell btn-cell"><button class="btn btn--ghost" id="wnow"><span>Diese Woche</span></button></div>
        <div class="cell btn-cell"><button class="btn btn--ghost" id="wnext"><span>Nächste Woche</span></button></div>
      </div>
      <form id="pform" class="grid cols-2 form-grid no-print" style="border-top:1px solid var(--border)" novalidate>
        <div class="cell cell--inverse" style="grid-column:1/-1"><h2 class="statement" id="pform-title">Gericht hinzufügen</h2></div>
        <div class="cell"><label for="f-day">Tag</label><select id="f-day" name="day">${[1, 2, 3, 4, 5].map(d => `<option value="${d}">${fmt.weekday(K.addDays(week, d - 1))}, ${fmt.ddmm(K.addDays(week, d - 1))}</option>`).join('')}</select></div>
        <div class="cell"><label for="f-cat">Kategorie</label><select id="f-cat" name="cat"><option value="">Keine</option>${Object.entries(K.CAT).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div>
        <div class="cell"><label for="f-name">Name des Gerichts</label><input id="f-name" name="name" autocomplete="off"></div>
        <div class="cell"><label for="f-price">Preis in Euro</label><input id="f-price" name="price" inputmode="decimal" autocomplete="off" aria-describedby="f-price-h"><p class="hint" id="f-price-h">Zum Beispiel 4,50</p></div>
        <div class="cell" style="grid-column:1/-1"><label for="f-desc">Beschreibung (optional)</label><input id="f-desc" name="desc" autocomplete="off"></div>
        <div class="cell btn-cell"><button class="btn" type="submit" id="p-submit"><span>Gericht hinzufügen</span>${U.ARROW()}</button></div>
        <div class="cell btn-cell"><button class="btn btn--ghost" type="button" id="p-cancel" hidden><span>Abbrechen</span></button></div>
      </form>
      <div id="plist"></div>`;
    $('#f-day').value = String(lastDay); $('#wnow').disabled = week === K.mondayOf(K.defaultDay());
    planList();
  }
  function planList() {
    const week = K.mondayOf(date), items = K.weekItems(week);
    $('#plist').innerHTML = [1, 2, 3, 4, 5].map(d => {
      const dd = K.addDays(week, d - 1), list = items.filter(i => i.day === d);
      return `<section class="plan-day" style="border-top:1px solid var(--border)" aria-labelledby="p-${d}">
        <div class="cell cell--inverse cell--col"><h2 class="statement" id="p-${d}">${fmt.weekday(dd)}</h2><p class="small">${fmt.ddmm(dd)}</p></div>
        <div>${list.length ? list.map(i => `
          <div class="plan-row">
            <div class="cell"><p class="statement" style="font-weight:600;letter-spacing:-.02em">${esc(i.name)}</p>${i.desc ? `<p class="small" style="margin-top:6px">${esc(i.desc)}</p>` : ''}</div>
            <div class="cell small">${i.cat ? K.CAT[i.cat] : 'Ohne Kategorie'}</div>
            <div class="cell statement">${money(i.price)}</div>
            <div class="cell btn-cell"><button class="btn btn--ghost switch" role="switch" aria-checked="${i.available}" data-avail="${i.id}" aria-label="${esc(i.name)}: verfügbar"><span>${i.available ? 'Verfügbar' : 'Nicht verfügbar'}</span><span class="toggle" aria-hidden="true" style="${i.available ? 'background:var(--accent)' : ''}"><i></i><i></i></span></button></div>
            <div class="cell btn-cell"><button class="btn btn--ghost" data-edit="${i.id}" aria-label="${esc(i.name)} bearbeiten"><span>Bearbeiten</span></button></div>
            <div class="cell btn-cell"><button class="btn btn--ghost" data-del="${i.id}" data-name="${esc(i.name)}" aria-label="${esc(i.name)} löschen"><span>Löschen</span></button></div>
          </div>`).join('') : `<div class="cell" style="border-right:0"><p class="small">Kein Angebot an diesem Tag.</p></div>`}</div>
      </section>`;
    }).join('');
    $$('.switch .toggle').forEach(t => { const on = t.closest('.switch').getAttribute('aria-checked') === 'true'; t.style.flexDirection = on ? '' : 'row-reverse'; });
  }

  function pform(e) {
    e.preventDefault(); U.notice($('#msg'), 'ok', '');
    const f = $('#pform').elements, price = parsePrice(f.price.value);
    if (Number.isNaN(price)) { U.notice($('#msg'), 'err', 'Ungültiger Preis. Bitte eine Zahl wie 4,50 eingeben.'); f.price.setAttribute('aria-invalid', 'true'); f.price.focus(); return; }
    f.price.removeAttribute('aria-invalid');
    const fields = { name: f.name.value, desc: f.desc.value, price, cat: f.cat.value || null };
    const week = K.mondayOf(date); lastDay = +f.day.value;
    const res = editId ? K.patchItem(editId, { name: fields.name.trim(), desc: fields.desc.trim(), price, cat: fields.cat }) : K.addItem({ week, day: lastDay, ...fields });
    if (res.error) { U.notice($('#msg'), 'err', res.error); U.announce(res.error); f.name.focus(); return; }
    const t = editId ? `„${fields.name.trim()}“ gespeichert.` : `„${fields.name.trim()}“ hinzugefügt.`;
    U.notice($('#msg'), 'ok', t); U.announce(t); editId = null; planShell(); $('#f-name').focus();
  }
  function startEdit(id) {
    const it = K.weekItems(K.mondayOf(date)).find(i => i.id === id); if (!it) return;
    editId = id; const f = $('#pform').elements;
    f.day.value = String(it.day); f.day.disabled = true;     // Tag eines bestehenden Gerichts bleibt fest
    f.cat.value = it.cat || ''; f.name.value = it.name; f.desc.value = it.desc || '';
    f.price.value = (it.price / 100).toFixed(2).replace('.', ',');
    $('#pform-title').textContent = 'Gericht bearbeiten'; $('#p-submit span').textContent = 'Änderungen speichern'; $('#p-cancel').hidden = false;
    f.name.focus(); $('#pform').scrollIntoView({ block: 'nearest' });
  }

  /* ======================= Steuerung ======================= */
  function show() {
    VIEWS.forEach(v => { const t = $('#tab-' + v); t.setAttribute('aria-selected', String(v === view)); t.tabIndex = v === view ? 0 : -1; });
    $('#view').setAttribute('aria-labelledby', 'tab-' + view);
    U.notice($('#msg'), 'ok', '');
    if (view === 'tag') dayBar(); else if (view === 'woche') weekView(); else { editId = null; planShell(); }
  }
  function setView(v, focus) { view = v; history.replaceState(null, '', '#' + v); show(); if (focus) $('#tab-' + v).focus(); }

  document.addEventListener('click', e => {
    const b = e.target.closest('button, [data-goto]'); if (!b) return;
    const id = b.id, d = b.dataset;
    if (d.view) return setView(d.view);
    if (id === 'prev') return step(-1);
    if (id === 'next') return step(1);
    if (id === 'today') { date = K.defaultDay(); return dayBar(); }
    if (id === 'print') return window.print();
    if (id === 'wprev' || id === 'wnext' || id === 'wnow') {
      date = id === 'wnow' ? K.defaultDay() : K.addDays(K.mondayOf(date), id === 'wprev' ? -7 : 7); editId = null;
      return view === 'woche' ? weekView() : planShell();
    }
    if (d.goto) { date = d.goto; return setView('tag'); }
    if (d.toggle) { open.has(d.toggle) ? open.delete(d.toggle) : open.add(d.toggle); refreshDay(); return; }
    if (id === 'all') { const items = K.dayReport(date).items.filter(i => i.count); if (b.dataset.state === 'open') items.forEach(i => open.delete(i.id)); else items.forEach(i => open.add(i.id)); refreshDay(); return; }
    if (d.avail) { const it = K.weekItems(K.mondayOf(date)).find(i => i.id === d.avail); const res = K.patchItem(d.avail, { available: !it.available }); if (res.error) U.notice($('#msg'), 'err', res.error); else { const t = `„${it.name}“ ist jetzt ${it.available ? 'nicht verfügbar' : 'verfügbar'}.`; U.notice($('#msg'), 'ok', t); U.announce(t); } planList(); const nb = document.querySelector(`[data-avail="${d.avail}"]`); if (nb) nb.focus(); return; }
    if (d.edit) return startEdit(d.edit);
    if (id === 'p-cancel') { editId = null; return planShell(); }
    if (d.del) {
      if (!confirm(`„${d.name}“ wirklich aus dem Speiseplan löschen?`)) return;
      const res = K.removeItem(d.del);
      if (res.error) { U.notice($('#msg'), 'err', res.error); U.announce(res.error); } else { const t = `„${d.name}“ gelöscht.`; U.notice($('#msg'), 'ok', t); U.announce(t); }
      planList(); return;
    }
  });
  document.addEventListener('submit', e => { if (e.target.id === 'pform') pform(e); });
  document.addEventListener('change', e => { if (e.target.id === 'date' && K.isDate(e.target.value)) { date = e.target.value; dayBar(); } });
  $('.control-row[role=tablist]').addEventListener('keydown', e => {
    const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!k) return;
    setView(VIEWS[(VIEWS.indexOf(view) + k + VIEWS.length) % VIEWS.length], true); e.preventDefault();
  });

  // Live: jede Minute, und sofort, wenn eine Lehrkraft in einem anderen Tab bestellt
  const live = () => { if (view === 'tag') refreshDay(); else stand(); };
  setInterval(live, 60000);
  window.addEventListener('storage', live);
  window.addEventListener('beforeprint', () => { if (view === 'tag') K.dayReport(date).items.forEach(i => { const u = document.getElementById('names-' + i.id); if (u) u.hidden = false; }); });
  window.addEventListener('afterprint', () => { if (view === 'tag') refreshDay(); });

  document.addEventListener('DOMContentLoaded', show);
})();
