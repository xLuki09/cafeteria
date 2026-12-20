/* Gemeinsame Bausteine für alle Skizzen-Seiten: Header, Uhr, rollende Ziffern, Halftone, Laufband, Footer. */
(function () {
  'use strict';
  const K = window.Kantine;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  const ARROW = (cls = '') => `<svg class="arrow ${cls}" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M3 10h13M11 4l6 6-6 6"/></svg>`;
  const LOGO = '<svg viewBox="0 0 32 32" aria-hidden="true"><path fill="#fff" fill-rule="evenodd" d="M16 3 4 29h6l2.2-5h7.6l2.2 5h6L16 3Zm0 10.5 2.6 6.5h-5.2L16 13.5Z"/></svg>';

  /* ---------- Rollende Ziffern (Uhr und Zähler): jede Stelle läuft einzeln nach unten ---------- */
  function setRolling(el, text, label) {
    text = String(text);
    if (label !== undefined) el.setAttribute('aria-label', label);
    el.setAttribute('role', 'img');
    const chars = [...text];
    if (el.children.length !== chars.length) {
      el.innerHTML = chars.map(c => `<span class="ch" aria-hidden="true"><span>${c === ' ' ? '&nbsp;' : esc(c)}</span></span>`).join('');
      return;
    }
    chars.forEach((c, i) => {
      const ch = el.children[i], inner = ch.firstChild, t = c === ' ' ? '\u00a0' : c;
      if (inner.textContent === t) return;
      inner.textContent = t;
      if (reduced()) return;
      ch.classList.remove('roll'); void ch.offsetWidth; ch.classList.add('roll');
    });
  }

  function startClock(el) {
    const fmt = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit', hour12: true });
    const tick = () => { const t = fmt.format(new Date()).replace(/\u202f/g, ' ') + ' BER'; setRolling(el, t, 'Uhrzeit in Berlin: ' + t); };
    tick(); setInterval(tick, 1000);
  }

  /* ---------- Header: 60px Logo | Uhr | Navigation + Umschalter | 200px Button ---------- */
  function header() {
    const host = $('#header'); if (!host) return;
    const u = K.session(); const here = location.pathname.split('/').pop() || 'index.html';
    const links = !u ? [['index.html', 'Start'], ['login.html', 'Anmelden']]
      : u.role === 'worker' ? [['dashboard.html', 'Küche']]
      : [['menu.html', 'Speiseplan'], ['my-orders.html', 'Meine Bestellungen']];
    host.className = 'header';
    host.innerHTML = `
      <a class="logo-mark" href="${u ? K.homeFor(u.role) : 'index.html'}" aria-label="Kantine, Startseite">${LOGO}</a>
      <div class="clock-cell"><span class="clock"></span></div>
      <div class="nav-cell">
        <nav class="nav-links nav-text" aria-label="Hauptnavigation">${links.map(([h, t]) => `<a href="${h}"${here === h ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav>
        <span style="display:flex;align-items:center;gap:20px">
          ${u ? `<span class="user-tag">${esc(u.name)}</span>` : ''}
          <button class="toggle" type="button" aria-disabled="true" aria-label="Hell/Dunkel: das dunkle Design ist in design.json nicht erfasst" title="Dunkles Design ist in design.json nicht erfasst"><i></i><i></i></button>
        </span>
      </div>
      ${u ? `<button class="contact-btn" type="button" id="logout"><span>Abmelden</span>${ARROW()}</button>`
          : `<a class="contact-btn" href="login.html"><span>Anmelden</span>${ARROW()}</a>`}`;
    startClock($('.clock', host));
    const lo = $('#logout', host); if (lo) lo.addEventListener('click', () => { K.logout(); location.assign('index.html'); });
  }

  /* ---------- Footer ---------- */
  function footer() {
    const host = $('#footer'); if (!host) return;
    host.innerHTML = `
      <div class="grid cols-2 no-print" style="border-top:1px solid var(--border)">
        <div class="cell cell--col" style="min-height:160px"><p class="statement" style="max-width:34ch">Skizze: Alle Daten liegen nur in diesem Browser. Es gibt keinen Server.</p><p class="mono-note">© 2026 Kantine, Entwurf</p></div>
        <div class="cell btn-cell" style="padding:0"><button class="btn btn--ghost" type="button" id="reset" style="height:100%;min-height:160px;align-items:flex-end;padding-bottom:20px"><span class="cta-label">Demo zurücksetzen</span>${ARROW('arrow--sm')}</button></div>
      </div>`;
    $('#reset', host).addEventListener('click', () => { if (confirm('Alle Demo-Daten (Konten, Bestellungen, Änderungen am Speiseplan) in diesem Browser löschen?')) { K.resetDemo(); location.assign('index.html'); } });
  }

  /* ---------- Rollen-Schutz ---------- */
  function guard(role) {
    const u = K.session();
    if (!u) { location.replace('login.html'); return null; }
    if (u.role !== role) { location.replace(K.homeFor(u.role)); return null; }
    return u;
  }

  /* ---------- Hinweise (Erfolg/Fehler) + Screenreader-Ansage ---------- */
  function notice(host, kind, text) {
    host.innerHTML = text ? `<div class="notice notice--${kind === 'err' ? 'err' : 'ok'}" role="${kind === 'err' ? 'alert' : 'status'}"><span>${esc(text)}</span><button type="button" class="dismiss" aria-label="Hinweis schließen">Schließen</button></div>` : '';
    const b = $('.dismiss', host); if (b) b.addEventListener('click', () => { host.innerHTML = ''; });
  }

  /* ---------- Halftone: 1-Bit-Raster (Bayer 8x8), Punktabstand 4px, schwarz auf weiß ---------- */
  const BAYER = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21];
  const PITCH = 4;
  const clamp = v => Math.max(0, Math.min(1, v));
  const FIELDS = {
    // Teller von oben: Rand, Spiegel, Essen in der Mitte, Licht von links oben
    plate(u, v, a) {
      const dx = (u - .5) * a, dy = v - .52, r = Math.hypot(dx, dy), light = -dx - dy;
      if (r > .4) return .05 + .2 * v;
      if (r > .34) return .78 - (r - .34) * 6 + light * .15;
      if (r > .25) return .2 + light * .32 + .12;
      return .5 + (.25 - r) * 2.4 + light * .5 + .1 * Math.sin(dx * 70) * Math.sin(dy * 70);
    },
    // weiche organische Flächen (Teig, Dampf)
    blobs(u, v, a) {
      const pts = [[.25, .3, .2], [.62, .55, .27], [.8, .22, .16], [.4, .82, .22]];
      let s = 0; for (const [cx, cy, sz] of pts) s += Math.exp(-(((u - cx) * a) ** 2 + (v - cy) ** 2) / (sz * sz * .55));
      return clamp(s * .9 - .04);
    },
    // Verlauf mit Welle für Seitenköpfe
    wave(u, v, a) { return clamp(.95 - u * .9 + .12 * Math.sin(v * 9 + u * 6) + (v - .5) * .2); },
  };
  function drawHalftone(canvas) {
    const host = canvas.parentElement; const W = host.clientWidth, H = host.clientHeight;
    if (!W || !H) return;
    const w = Math.ceil(W / PITCH), h = Math.ceil(H / PITCH);
    canvas.width = w; canvas.height = h;
    const field = FIELDS[canvas.dataset.halftone] || FIELDS.blobs, a = w / h;
    const ctx = canvas.getContext('2d'), img = ctx.createImageData(w, h), d = img.data;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const ink = clamp(field(x / w, y / h, a)) > (BAYER[(y & 7) * 8 + (x & 7)] + .5) / 64;
      const i = (y * w + x) * 4, c = ink ? 0 : 255;
      d[i] = d[i + 1] = d[i + 2] = c; d[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }
  const SHAPES = {
    a: 'M58 0 Q64 42 100 56 L100 100 Q58 74 50 0 Z',
    b: 'M0 62 Q38 58 52 100 L0 100 Z',
    c: 'M100 0 L100 46 Q72 38 56 0 Z',
  };
  function halftones() {
    $$('canvas[data-halftone]').forEach(c => {
      const shape = c.dataset.shape;
      if (shape && !c.parentElement.querySelector('.shape')) c.insertAdjacentHTML('afterend', `<svg class="shape" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="${SHAPES[shape]}"/></svg>`);
      c.setAttribute('aria-hidden', 'true'); drawHalftone(c);
    });
    let t; new ResizeObserver(() => { clearTimeout(t); t = setTimeout(() => $$('canvas[data-halftone]').forEach(drawHalftone), 120); }).observe(document.body);
  }

  /* ---------- Laufband: linear, endlos, einfarbig ---------- */
  function marquee(host, items) {
    const track = document.createElement('div'); track.className = 'marquee-track';
    track.setAttribute('aria-hidden', 'true');
    track.innerHTML = [...items, ...items].map(t => `<span>${esc(t)}</span>`).join('');
    host.appendChild(track);
  }

  /* ---------- kleine Formular-Helfer ---------- */
  const announce = (() => { let r; return text => { if (!r) { r = document.createElement('div'); r.className = 'sr'; r.setAttribute('aria-live', 'polite'); document.body.appendChild(r); } r.textContent = ''; setTimeout(() => { r.textContent = text; }, 30); }; })();

  window.UI = { $, $$, esc, ARROW, setRolling, header, footer, guard, notice, halftones, drawHalftone, marquee, announce };

  document.addEventListener('DOMContentLoaded', () => { header(); footer(); });
})();
