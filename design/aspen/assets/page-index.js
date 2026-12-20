(function () {
  'use strict';
  const K = window.Kantine, U = window.UI;
  const u = K.session();
  if (u) { /* Angemeldete landen direkt in ihrem Bereich, die Startseite bleibt über das Logo erreichbar */ }

  document.addEventListener('DOMContentLoaded', () => {
    const week = K.defaultWeek();
    const items = K.weekItems(week);
    U.marquee(U.$('#dishes'), [...new Set(items.map(i => i.name))]);
    U.setRolling(U.$('#n-dishes'), String(items.length), items.length + ' Gerichte');
    U.setRolling(U.$('#n-days'), '5', '5 Küchentage');
    U.setRolling(U.$('#n-lead'), '1', '1 Tag Vorlauf');
    U.halftones();
  });
})();
