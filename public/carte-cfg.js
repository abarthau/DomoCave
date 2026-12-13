/* © 2026 Aymeric Barthaux-Pavlin. Licence AGPL-3.0. */
/* ---------- Configuration > Carte Invité : préréglages, compteurs par rubrique, aperçu téléphone, enregistrement repérable ---------- */
(function () {
  const panel = document.querySelector('[data-panel="menu"]'); if (!panel || !$('#mnSave')) return;
  const ALL = v => Object.fromEntries(['pick', 'chips', 'search', 'accord', 'fmap', 'aide', 'surprise', 'filtres', 'compare', 'web', 'swipe', 'sheet', 'window', 'tasting', 'score', 'rating', 'image', 'gMat', 'gTemp', 'gMap', 'gScore', 'gPair'].map(k => [k, v]));
  const ST = v => Object.fromEntries(['stTotal', 'stColor', 'stMat', 'stVintage', 'stRegion', 'stAppell', 'stGrape', 'stCountry'].map(k => [k, v]));
  const PRESETS = {
    simple: { name: 'Simple', ...ALL(false), ...ST(false), pick: true, chips: true, search: true, accord: true, aide: true, surprise: true, sheet: true, swipe: true, window: true, tasting: true, gPair: true,
      producer: true, vintage: true, region: true, grape: false, volume: false, notes: false, pairings: false, qty: false, count: true, price: false, guestpick: true, guestlink: true, guesttaste: true, guestself: true },
    complete: { name: 'Complète', ...ALL(true), ...ST(true), producer: true, vintage: true, region: true, grape: true, volume: true, notes: false, pairings: true, qty: true, count: true, price: false, guestpick: true, guestlink: true, guesttaste: true, guestself: true },
    minimal: { name: 'Minimale', ...ALL(false), ...ST(false), chips: true, search: true, sheet: true, producer: true, vintage: true, region: true, grape: false, volume: false, notes: false, pairings: false, qty: false, count: false, price: false, guestpick: false, guestlink: false, guesttaste: false, guestself: false }
  };
  const boxes = () => [...panel.querySelectorAll('input[data-mo],input[data-ms]')];
  const counts = () => panel.querySelectorAll('details.mnF').forEach(d => { const c = [...d.querySelectorAll('input[type=checkbox]')]; const el = d.querySelector('.mnCnt'); if (el) el.textContent = c.length ? `${c.filter(x => x.checked).length}/${c.length}` : ''; });
  window.mnCounts = counts;
  const say = (t) => { const m = $('#mnMsg'); if (m) m.textContent = t; };
  panel.querySelectorAll('[data-preset]').forEach(b => b.onclick = () => {
    const p = PRESETS[b.dataset.preset];
    for (const i of boxes()) { const k = i.dataset.mo || i.dataset.ms; if (k in p) i.checked = !!p[k]; }
    counts(); $('#mnPreMsg').textContent = 'Préréglage « ' + p.name + ' » appliqué : vérifiez puis cliquez sur Enregistrer.'; say('Modifications non enregistrées'); $('#mnSave').classList.add('dirty');
  });
  panel.addEventListener('change', () => { counts(); say('Modifications non enregistrées'); $('#mnSave').classList.add('dirty'); });
  panel.addEventListener('input', e => { if (e.target.matches('input[type=text],textarea')) { say('Modifications non enregistrées'); $('#mnSave').classList.add('dirty'); } });
  const prev = $('#mnPrev'), reload = () => { if (prev.src) prev.contentWindow.location.reload(); };
  $('#mnPrevBox').addEventListener('toggle', e => { if (e.target.open && !prev.getAttribute('src')) prev.src = '/carte_des_vins.html'; });
  $('#mnSave').addEventListener('click', () => setTimeout(() => { $('#mnSave').classList.remove('dirty'); reload(); counts(); }, 900));
  // les cases sont remplies à l'ouverture de l'onglet : on met les compteurs à jour juste après
  new MutationObserver(counts).observe(panel, { attributes: true, attributeFilter: ['hidden'] }); setTimeout(counts, 600);
})();
