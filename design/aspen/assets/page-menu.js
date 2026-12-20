(function () {
  'use strict';
  const K = window.Kantine, U = window.UI, $ = U.$, esc = U.esc, fmt = K.fmt;
  const user = U.guard('teacher'); if (!user) return;

  const CHECK = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 10.5l4 4 8-9"/></svg>';
  let week = K.defaultWeek(), activeDay = null, data = [];

  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  function firstOrderableDay() { const d = data.find(x => K.isOrderable(x.date)); return d ? d.day : 1; }

  function render() {
    data = K.menuWeek(week, user.id);
    if (activeDay === null) activeDay = firstOrderableDay();
    const today = K.today();

    $('#range').textContent = fmt.weekRange(week);
    $('#now').disabled = week === K.mondayOf(today) || (K.weekday(today) > 5 && week === K.defaultWeek());
    const ordered = data.flatMap(d => d.items.filter(i => i.orderId));
    const total = ordered.reduce((n, i) => n + i.price, 0);
    $('#sum').textContent = ordered.length ? `Diese Woche bestellt: ${plural(ordered.length, 'Gericht', 'Gerichte')}, zusammen ${fmt.price(total)}.` : 'Diese Woche haben Sie noch nichts bestellt.';

    // Tage
    $('#days').innerHTML = data.map(d => {
      const n = d.items.filter(i => i.orderId).length, sel = d.day === activeDay, open = K.isOrderable(d.date);
      const note = d.date === today ? 'Heute' : open ? 'offen' : 'Frist vorbei';
      return `<button class="cell day${open ? '' : ' locked'}" role="tab" id="tab-${d.day}" aria-selected="${sel}" aria-controls="panel" tabindex="${sel ? 0 : -1}" data-day="${d.day}" style="border-bottom:1px solid var(--border)">
        <span class="statement day-top"><span class="long">${fmt.weekday(d.date)}</span><span class="short">${fmt.shortWd(d.date)}</span></span>
        <span class="small">${fmt.ddmm(d.date)}<br>${n ? n + ' bestellt' : note}</span></button>`;
    }).join('');

    // Gerichte des gewählten Tages
    const day = data.find(d => d.day === activeDay), open = K.isOrderable(day.date);
    $('#panel').setAttribute('aria-labelledby', 'tab-' + activeDay);
    $('#panel').innerHTML = day.items.length ? `<div class="rows">${day.items.map(i => {
      const ord = !!i.orderId;
      let action;
      if (ord && open) action = `<button class="btn btn--ghost" data-cancel="${i.orderId}" data-name="${esc(i.name)}" aria-label="${esc(i.name)} stornieren"><span>Stornieren</span></button>`;
      else if (ord) action = `<button class="btn btn--ghost" disabled><span>Nicht mehr änderbar</span></button>`;
      else if (!open) action = `<button class="btn" disabled><span>Bestellfrist vorbei</span></button>`;
      else if (!i.available) action = `<button class="btn" disabled><span>Nicht verfügbar</span></button>`;
      else action = `<button class="btn" data-order="${i.id}" data-name="${esc(i.name)}" aria-label="${esc(i.name)} bestellen"><span>Bestellen</span>${U.ARROW()}</button>`;
      return `<div class="row${ord ? ' ordered' : ''}${!i.available && !ord ? ' off' : ''}">
        <div class="cell"><span class="check" role="img" aria-label="${ord ? 'Bestellt' : 'Nicht bestellt'}">${CHECK}</span></div>
        <div class="cell"><p class="name">${esc(i.name)}</p>${i.desc ? `<p class="desc">${esc(i.desc)}</p>` : ''}</div>
        <div class="cell small">${i.cat ? K.CAT[i.cat] : ''}${ord ? '<br><strong>Bestellt</strong>' : ''}</div>
        <div class="cell price">${fmt.price(i.price)}</div>
        <div class="cell btn-cell">${action}</div></div>`;
    }).join('')}</div>` : `<div class="cell empty-cell"><p class="statement">An diesem Tag gibt es kein Angebot.</p></div>`;

    $('#foot').innerHTML = `
      <div class="cell"><p class="small">Bestellfrist</p><p class="statement" style="margin-top:8px">Bis zum Vortag. Am Tag selbst ist nichts mehr zu ändern.</p></div>
      <div class="cell"><p class="small">Ihre Woche</p><p class="statement" style="margin-top:8px">${ordered.length ? `${plural(ordered.length, 'Gericht', 'Gerichte')}, ${fmt.price(total)}` : 'Noch nichts bestellt'}</p></div>
      <div class="cell btn-cell"><a class="btn" href="my-orders.html"><span>Meine Bestellungen</span>${U.ARROW()}</a></div>`;
  }

  function act(kind, res, name, date) {
    if (res.error) { U.notice($('#msg'), 'err', res.error); U.announce(res.error); }
    else { const t = kind === 'order' ? `„${name}“ für ${fmt.longDay(date)} bestellt.` : `Bestellung „${name}“ für ${fmt.longDay(date)} storniert.`; U.notice($('#msg'), 'ok', t); U.announce(t); }
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const date = data.find(d => d.day === activeDay).date;
    if (b.dataset.order) { const fid = b.dataset.order; act('order', K.order(user.id, fid), b.dataset.name, date); render(); focusRow(fid); }
    else if (b.dataset.cancel) { const name = b.dataset.name; const it = data.find(d => d.day === activeDay).items.find(i => i.orderId === b.dataset.cancel); act('cancel', K.cancel(user.id, b.dataset.cancel), name, date); render(); if (it) focusRow(it.id); }
    else if (b.dataset.day) { activeDay = +b.dataset.day; U.notice($('#msg'), 'ok', ''); render(); $('#tab-' + activeDay).focus(); }
  });
  // Nach dem Klick bleibt der Fokus auf dem gleichen Gericht (der Button wechselt nur seine Beschriftung)
  function focusRow(itemId) {
    const day = data.find(d => d.day === activeDay), i = day.items.findIndex(x => x.id === itemId);
    const btn = document.querySelectorAll('#panel .row')[i]?.querySelector('button'); if (btn) btn.focus();
  }
  // Pfeiltasten in der Tagesauswahl
  $('#days').addEventListener('keydown', e => {
    const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!k) return;
    activeDay = ((activeDay - 1 + k + 5) % 5) + 1; render(); $('#tab-' + activeDay).focus(); e.preventDefault();
  });

  const go = w => { week = w; activeDay = null; U.notice($('#msg'), 'ok', ''); render(); };
  $('#prev').addEventListener('click', () => go(K.addDays(week, -7)));
  $('#next').addEventListener('click', () => go(K.addDays(week, 7)));
  $('#now').addEventListener('click', () => go(K.defaultWeek()));

  document.addEventListener('DOMContentLoaded', render);
})();
