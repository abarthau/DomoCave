/* En-tête repliable sur téléphone : les boutons (actualiser, configuration, carte, QR, accord, aide) se replient derrière « Menu ». */
(() => {
  const top = document.querySelector('header.top'), btn = document.getElementById('topToggle'), acts = document.getElementById('topActs');
  if (!top || !btn || !acts) return;
  const KEY = 'caveTopOpen';
  const get = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
  const set = o => {
    top.dataset.open = o ? '1' : '0'; btn.setAttribute('aria-expanded', String(o));
    btn.querySelector('span').textContent = o ? 'Replier' : 'Menu';
  };
  set(get());
  btn.addEventListener('click', () => { const o = top.dataset.open !== '1'; set(o); try { localStorage.setItem(KEY, o ? '1' : '0'); } catch {} });
  // après un choix dans le menu, on le replie pour rendre la place à l'écran (sur téléphone seulement)
  acts.addEventListener('click', e => {
    if (!e.target.closest('button, a')) return;
    if (getComputedStyle(btn).display !== 'none') { set(false); try { localStorage.setItem(KEY, '0'); } catch {} }
  });
  // Échap replie aussi
  top.addEventListener('keydown', e => { if (e.key === 'Escape' && top.dataset.open === '1' && getComputedStyle(btn).display !== 'none') { set(false); btn.focus(); } });
})();
/* Menu « Réceptions » : se ferme après un choix, au clic ailleurs et avec Échap ; le badge totalise les sélections d'invités */
(() => {
  const m = document.getElementById('recMenu'); if (!m) return;
  m.addEventListener('click', e => { if (e.target.closest('.mi')) m.open = false; });
  document.addEventListener('click', e => { if (m.open && !m.contains(e.target)) m.open = false; });
  m.addEventListener('keydown', e => { if (e.key === 'Escape' && m.open) { m.open = false; m.querySelector('summary').focus(); e.stopPropagation(); } });
  const sync = () => { const n = document.getElementById('pickN'); document.getElementById('recN').textContent = n ? n.textContent.replace(/[()]/g, '') : ''; };
  const n = document.getElementById('pickN'); if (n) new MutationObserver(sync).observe(n, { childList: true, characterData: true, subtree: true }); sync();
})();
