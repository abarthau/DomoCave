/* © 2026 Aymeric Barthaux-Pavlin. Licence AGPL-3.0. */
/* ---------- Blocs repliables de la fenêtre Configuration ----------
   Un bloc (fieldset.aibox ou div.bkBox) se replie sur son titre ; un clic sur le titre (ou Entrée / Espace) le bascule.
   cfgFold(bloc, ouvert, parUtilisateur) : l'état automatique (selon ce qui est configuré) ne remplace plus un choix manuel
   tant que la fenêtre reste ouverte. Les blocs que personne n'a réglé restent dépliés par défaut. */
(function () {
  const head = box => box && box.querySelector(':scope>legend, :scope>h4');
  window.cfgFold = (box, open, byUser) => {
    if (!box || (!byUser && box.dataset.user)) return;
    if (byUser) box.dataset.user = '1';
    box.classList.toggle('collapsed', !open);
    const h = head(box); if (h) h.setAttribute('aria-expanded', String(!!open));
  };
  const init = box => {
    const h = head(box); if (!h || box.classList.contains('fold')) return;
    box.classList.add('fold'); h.tabIndex = 0; h.setAttribute('role', 'button'); h.setAttribute('aria-expanded', 'true');
    const flip = () => window.cfgFold(box, box.classList.contains('collapsed'), true);
    h.addEventListener('click', e => { if (e.target.closest('button,a,input,select,label')) return; flip(); });
    h.addEventListener('keydown', e => { if (e.target === h && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); flip(); } });
  };
  const sel = '#cfgDialog fieldset.aibox, #cfgDialog #smbBox';
  document.querySelectorAll(sel).forEach(init);
  /* Aide : décide de l'état d'un bloc d'après un test sur ses champs (ouvert s'il est renseigné). */
  window.cfgFoldBy = (id, open) => { const el = document.querySelector(id); window.cfgFold(el && el.closest('fieldset.aibox, .bkBox'), !!open, false); };
})();
