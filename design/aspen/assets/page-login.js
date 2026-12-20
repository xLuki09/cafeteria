(function () {
  'use strict';
  const K = window.Kantine, U = window.UI, $ = U.$;
  const cur = K.session();
  if (cur) { location.replace(K.homeFor(cur.role)); return; }

  let mode = new URLSearchParams(location.search).get('mode') === 'register' ? 'register' : 'login';
  const form = $('#form'), msg = $('#msg');

  function clearErrors() {
    U.notice(msg, 'ok', '');
    U.$$('.field-err', form).forEach(e => e.remove());
    U.$$('[aria-invalid]', form).forEach(i => i.removeAttribute('aria-invalid'));
  }
  function setMode(m, focus) {
    mode = m; clearErrors();
    const reg = m === 'register';
    $('#tab-login').setAttribute('aria-selected', String(!reg)); $('#tab-login').tabIndex = reg ? -1 : 0;
    $('#tab-register').setAttribute('aria-selected', String(reg)); $('#tab-register').tabIndex = reg ? 0 : -1;
    form.setAttribute('aria-labelledby', reg ? 'tab-register' : 'tab-login');
    $('#title').textContent = reg ? 'Konto erstellen' : 'Anmelden';
    document.title = (reg ? 'Konto erstellen' : 'Anmelden') + ', Kantine';
    $('#row-name').hidden = !reg; $('#pw-hint').hidden = !reg;
    $('#password').autocomplete = reg ? 'new-password' : 'current-password';
    $('#submit span').textContent = reg ? 'Konto erstellen' : 'Anmelden';
    if (focus) $(reg ? '#name' : '#email').focus();
  }
  // Tabs: Pfeiltasten wechseln (Tablist-Muster)
  ['login', 'register'].forEach((m, i, arr) => {
    const t = $('#tab-' + m);
    t.addEventListener('click', () => setMode(m, true));
    t.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const n = arr[(i + (e.key === 'ArrowRight' ? 1 : arr.length - 1)) % arr.length]; setMode(n); $('#tab-' + n).focus(); e.preventDefault(); }
    });
  });

  function fail(text, field) {
    U.notice(msg, 'err', text);
    if (field && form.elements[field]) {
      const el = form.elements[field]; el.setAttribute('aria-invalid', 'true');
      el.closest('.cell').insertAdjacentHTML('beforeend', `<p class="field-err" id="err-${field}">${U.esc(text)}</p>`);
      el.setAttribute('aria-describedby', ((el.getAttribute('aria-describedby') || '') + ' err-' + field).trim());
      el.focus();
    }
  }
  function go(res) { if (res.error) return fail(res.error, res.field); location.assign(K.homeFor(res.user.role)); }

  form.addEventListener('submit', e => {
    e.preventDefault(); clearErrors();
    const d = Object.fromEntries(new FormData(form));
    go(mode === 'register' ? K.register(d) : K.login(d));
  });
  U.$$('[data-demo]').forEach(b => b.addEventListener('click', () => go(K.login(K.demo[b.dataset.demo]))));

  setMode(mode);
})();
