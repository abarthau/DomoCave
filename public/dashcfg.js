/* © 2026 Aymeric Barthaux-Pavlin. Licence AGPL-3.0. */
/* ---------- Configuration du tableau de bord : éléments affichés, ordre, largeur des cartes, colonnes ---------- */
(function () {
  const KPI = { main: 'Bouteilles en cave', inc: 'Fiches incomplètes', fill: 'Remplissage', value: 'Valeur estimée', avgp: 'Prix moyen par bouteille', drink: 'À boire maintenant', unpl: 'Non affectées (si besoin)', recent: 'Ajoutées en 30 jours' };
  const CARD = { clim: ['Climat de la cave', 1], color: ['Couleurs', 0], mat: ['Maturité du stock', 0], soon: ['À boire dans l\'année', 0], grape: ['Cépages', 0], vint: ['Millésimes', 0], comp: ['Complétude des fiches', 0], moves: ['Mouvements sur 12 mois', 1], france: ['Carte de France', 1], region: ['Régions', 0], app: ['Appellations', 0], prod: ['Domaines', 0], country: ['Pays', 0], racks: ['Casiers', 0], latest: ['Derniers ajouts', 0] };
  const KO = Object.keys(KPI), CO = Object.keys(CARD);
  const read = () => { try { return (JSON.parse(localStorage.getItem('caveCfg') || '{}') || {}).dash || {}; } catch { return {}; } };
  const write = d => { try { const c = JSON.parse(localStorage.getItem('caveCfg') || '{}') || {}; c.dash = d; localStorage.setItem('caveCfg', JSON.stringify(c)); } catch {} };
  const fixOrder = (o, all) => { const a = Array.isArray(o) ? o.filter(k => all.includes(k)) : []; return a.concat(all.filter(k => !a.includes(k))); };   // les nouveaux éléments s'ajoutent à la fin
  window.dashCfg = () => {
    const d = read(), w = {}; for (const k of CO) if (d.wide && typeof d.wide[k] === 'boolean') w[k] = d.wide[k];
    return { kOrder: fixOrder(d.kOrder, KO), cOrder: fixOrder(d.cOrder, CO), hide: new Set(Array.isArray(d.hide) ? d.hide : []), wide: w, cols: [1, 2, 3, 4].includes(+d.cols) ? +d.cols : 0, top: Math.min(15, Math.max(3, +d.top || 7)), compact: !!d.compact };
  };
  const apply = () => { try { if (typeof renderDash === 'function') renderDash(); } catch {} };
  const save = c => { write({ kOrder: c.kOrder, cOrder: c.cOrder, hide: [...c.hide], wide: c.wide, cols: c.cols, top: c.top, compact: c.compact }); apply(); };

  window.dashCfgLoad = function () {
    const host = document.querySelector('#dashCfgBox'); if (!host) return;
    const c = window.dashCfg();
    const row = (k, lab, kind, i, n) => {
      const w = kind === 'c' ? (k in c.wide ? c.wide[k] : !!CARD[k][1]) : null;
      return `<li class="dcrow" data-k="${k}" data-kind="${kind}"><label class="dcv"><input type="checkbox" data-act="vis"${c.hide.has(k) ? '' : ' checked'}> ${lab}</label>
        ${kind === 'c' ? `<select data-act="wide" aria-label="Largeur de ${lab}"><option value="0"${w ? '' : ' selected'}>Normale</option><option value="1"${w ? ' selected' : ''}>Pleine largeur</option></select>` : '<span></span>'}
        <span class="dcmv"><button type="button" data-act="up" aria-label="Monter"${i === 0 ? ' disabled' : ''}>▲</button><button type="button" data-act="dn" aria-label="Descendre"${i === n - 1 ? ' disabled' : ''}>▼</button></span></li>`;
    };
    host.innerHTML = `<p class="muted">Réglages propres à cet appareil (ordinateur, tablette et téléphone peuvent avoir une disposition différente). Les changements s'appliquent tout de suite.</p>
      <fieldset class="aibox"><legend>Indicateurs (bandeau du haut)</legend><ul class="dclist">${c.kOrder.map((k, i) => row(k, KPI[k], 'k', i, c.kOrder.length)).join('')}</ul></fieldset>
      <fieldset class="aibox"><legend>Cartes</legend><ul class="dclist">${c.cOrder.map((k, i) => row(k, CARD[k][0], 'c', i, c.cOrder.length)).join('')}</ul></fieldset>
      <fieldset class="aibox"><legend>Disposition</legend>
        <p><label>Colonnes des cartes<br><select id="dcCols"><option value="0">Automatique (selon la largeur de l'écran)</option><option value="1">1 colonne</option><option value="2">2 colonnes</option><option value="3">3 colonnes</option><option value="4">4 colonnes</option></select></label></p>
        <p><label>Lignes affichées dans les classements (régions, appellations, domaines, pays)<br><input type="number" id="dcTop" min="3" max="15" style="width:5em"></label></p>
        <p><label><input type="checkbox" id="dcCompact"> Affichage compact (moins d'espace, textes plus petits)</label></p></fieldset>
      <p><button type="button" id="dcReset">Rétablir la disposition d'origine</button></p>`;
    $('#dcCols').value = String(c.cols); $('#dcTop').value = c.top; $('#dcCompact').checked = c.compact;
    const move = (arr, k, d) => { const i = arr.indexOf(k), j = i + d; if (j < 0 || j >= arr.length) return; [arr[i], arr[j]] = [arr[j], arr[i]]; };
    host.onclick = e => {
      const b = e.target.closest('button[data-act]'); if (!b) return; const li = b.closest('.dcrow'), k = li.dataset.k;
      move(li.dataset.kind === 'k' ? c.kOrder : c.cOrder, k, b.dataset.act === 'up' ? -1 : 1); save(c); window.dashCfgLoad();
      const nb = host.querySelector(`.dcrow[data-k="${k}"] button[data-act="${b.dataset.act}"]`); if (nb && !nb.disabled) nb.focus();
    };
    host.onchange = e => {
      const t = e.target, li = t.closest('.dcrow');
      if (li) { const k = li.dataset.k; if (t.dataset.act === 'vis') { t.checked ? c.hide.delete(k) : c.hide.add(k); } else if (t.dataset.act === 'wide') c.wide[k] = t.value === '1'; }
      else if (t.id === 'dcCols') c.cols = +t.value; else if (t.id === 'dcTop') c.top = Math.min(15, Math.max(3, +t.value || 7)); else if (t.id === 'dcCompact') c.compact = t.checked;
      save(c);
    };
    $('#dcReset').onclick = () => { write({}); apply(); window.dashCfgLoad(); if (typeof toast === 'function') toast('Disposition rétablie'); };
  };
})();
