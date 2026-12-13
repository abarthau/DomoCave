/* © 2026 Aymeric Barthaux-Pavlin. Licence AGPL-3.0. */
/* ---------- Volets : redimensionnement à la souris, repli par les flèches de la barre ---------- */
(function () {
  const $ = s => document.querySelector(s);
  const main = $('main'), split = $('#split'), DEF = 390, MIN = 300, SNAP = 190, KEY = document.body.dataset.panes || 'panes';
  if (!main || !split) return;
  let st = { side: true, cave: true, w: DEF };
  try { Object.assign(st, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch {}
  if (!st.side && !st.cave) st.side = true;
  const maxW = () => Math.max(MIN, main.clientWidth - 60 - 260);
  const clamp = w => Math.min(maxW(), Math.max(MIN, Math.round(w) || DEF));
  const apply = () => {
    st.w = clamp(st.w);
    main.style.setProperty('--sw', st.w + 'px');
    main.classList.toggle('noside', !st.side); main.classList.toggle('nocave', !st.cave);
    $('#splL').title = !st.cave ? 'Rouvrir le volet de droite' : 'Replier le panneau de gauche';
    $('#splR').title = !st.side ? 'Rouvrir le panneau de gauche' : 'Replier le volet de droite';
    split.setAttribute('aria-valuenow', st.side && st.cave ? st.w : st.side ? 100 : 0);
    try { localStorage.setItem(KEY, JSON.stringify(st)); } catch {}
  };
  const left = () => { if (!st.cave) st.cave = true; else st.side = false; apply(); };      // ‹ : la barre va vers la gauche
  const right = () => { if (!st.side) st.side = true; else st.cave = false; apply(); };      // › : la barre va vers la droite
  $('#splL').onclick = e => { e.stopPropagation(); left(); };
  $('#splR').onclick = e => { e.stopPropagation(); right(); };
  split.addEventListener('dblclick', e => { if (e.target.closest('.sbtn')) return; st = { side: true, cave: true, w: DEF }; apply(); });
  split.addEventListener('pointerdown', e => {
    if (e.target.closest('.sbtn') || e.button) return;
    e.preventDefault(); split.setPointerCapture(e.pointerId); main.classList.add('dragging');
    const box = main.getBoundingClientRect(), pad = parseFloat(getComputedStyle(main).paddingLeft) || 0, off = st.side && st.cave ? e.clientX - (box.left + pad + st.w) : 0;
    const move = ev => {
      const x = ev.clientX - off - box.left - pad;                      // position voulue de la barre
      if (x < SNAP) { st.side = false; st.cave = true; }
      else if (x > main.clientWidth - 2 * pad - SNAP) { st.cave = false; st.side = true; }
      else { st.side = st.cave = true; st.w = x; }
      apply();
    };
    const up = () => { main.classList.remove('dragging'); split.removeEventListener('pointermove', move); split.removeEventListener('pointerup', up); split.removeEventListener('pointercancel', up); };
    split.addEventListener('pointermove', move); split.addEventListener('pointerup', up); split.addEventListener('pointercancel', up);
  });
  split.addEventListener('keydown', e => {
    if (e.target !== split) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); if (st.side && st.cave) { st.w - 24 < MIN ? left() : (st.w -= 24, apply()); } else left(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); if (st.side && st.cave) { st.w + 24 > maxW() ? right() : (st.w += 24, apply()); } else right(); }
    else if (e.key === 'Home' || e.key === 'Enter') { e.preventDefault(); st = { side: true, cave: true, w: DEF }; apply(); }
  });
  // une fiche, un formulaire ou un résultat de scan s'affiche dans le panneau de gauche : on le rouvre si besoin
  if ($('#panel')) new MutationObserver(() => { if (!st.side) { st.side = true; apply(); } }).observe($('#panel'), { childList: true });
  window.addEventListener('resize', apply);
  apply();
})();
