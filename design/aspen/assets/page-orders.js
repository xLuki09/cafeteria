(function () {
  'use strict';
  const K = window.Kantine, U = window.UI, $ = U.$, esc = U.esc, fmt = K.fmt;
  const user = U.guard('teacher'); if (!user) return;

  function render() {
    const orders = K.upcoming(user.id);
    const total = orders.reduce((n, o) => n + o.item.price, 0);
    $('#sum').textContent = orders.length ? `Zusammen: ${orders.length} ${orders.length === 1 ? 'Gericht' : 'Gerichte'}, ${fmt.price(total)}.` : '';

    if (!orders.length) {
      $('#list').innerHTML = `<div class="grid cols-2"><div class="cell empty-cell"><p class="statement" style="max-width:26ch">Sie haben noch nichts bestellt.</p></div>
        <div class="cell btn-cell"><a class="btn btn--accent" href="menu.html" style="min-height:200px;align-items:flex-end;padding-bottom:20px"><span>Zum Speiseplan</span>${U.ARROW()}</a></div></div>`;
      return;
    }
    const byDate = new Map();
    orders.forEach(o => byDate.set(o.date, [...(byDate.get(o.date) || []), o]));
    $('#list').innerHTML = [...byDate].map(([date, list]) => `
      <section class="order-group" aria-labelledby="d-${date}">
        <div class="cell cell--inverse cell--col"><h2 class="statement" id="d-${date}">${fmt.longDay(date)}</h2><p class="small">${list.length === 1 ? '1 Gericht' : list.length + ' Gerichte'}</p></div>
        <div>${list.map(o => `
          <div class="order-row">
            <div class="cell"><p class="name statement" style="font-weight:600;letter-spacing:-.02em">${esc(o.item.name)}</p>${o.item.desc ? `<p class="desc small" style="margin-top:8px">${esc(o.item.desc)}</p>` : ''}</div>
            <div class="cell small">${o.item.cat ? K.CAT[o.item.cat] : ''}</div>
            <div class="cell statement">${fmt.price(o.item.price)}</div>
            <div class="cell btn-cell">${o.cancellable
              ? `<button class="btn btn--ghost" data-cancel="${o.id}" data-name="${esc(o.item.name)}" data-date="${date}" aria-label="${esc(o.item.name)} am ${fmt.longDay(date)} stornieren"><span>Stornieren</span></button>`
              : `<button class="btn btn--ghost" disabled><span>Nicht mehr änderbar</span></button>`}</div>
          </div>`).join('')}</div>
      </section>`).join('');
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-cancel]'); if (!b) return;
    const res = K.cancel(user.id, b.dataset.cancel);
    if (res.error) { U.notice($('#msg'), 'err', res.error); U.announce(res.error); }
    else { const t = `Bestellung „${b.dataset.name}“ für ${fmt.longDay(b.dataset.date)} storniert.`; U.notice($('#msg'), 'ok', t); U.announce(t); }
    render();
  });
  document.addEventListener('DOMContentLoaded', render);
})();
