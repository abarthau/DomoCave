/* © 2026 Aymeric Barthaux-Pavlin. Licence AGPL-3.0. */
/* ---------- Menu « Scanner » repliable : la fiche du vin sélectionné reste bien visible ---------- */
(function () {
  const card = document.getElementById('scanCard'), btn = document.getElementById('scanMenu'), body = document.getElementById('scanBody'), tog = document.getElementById('toggleScan');
  if (!card || !btn || !body || !tog) return;
  const KEY = 'caveScanOpen';
  const pref = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
  const set = (open, save) => {
    card.dataset.open = open ? '1' : '0'; btn.setAttribute('aria-expanded', String(open)); body.hidden = !open;
    if (save) { try { localStorage.setItem(KEY, open ? '1' : '0'); } catch {} }
  };
  set(pref());
  btn.addEventListener('click', () => set(card.dataset.open !== '1', true));
  /* caméra active : un petit aperçu reste visible même replié */
  const live = () => card.classList.toggle('live', /Arrêter/.test(tog.textContent));
  new MutationObserver(live).observe(tog, { childList: true, characterData: true, subtree: true }); live();
  /* démarrer la caméra déplie le menu (pour cadrer) ; une fois un code lu, il se replie si ce n'était pas le choix permanent */
  tog.addEventListener('click', () => { if (!/Arrêter/.test(tog.textContent) && card.dataset.open !== '1') set(true); });
  window.foldScan = () => set(false);      // appelé quand on sélectionne une fiche dans le tableau : la fiche prend la place du menu Scanner (sans toucher au choix permanent)
  const orig = window.handleCode;
  if (typeof orig === 'function') window.handleCode = async function () { const r = await orig.apply(this, arguments); if (!pref()) set(false); return r; };
})();
