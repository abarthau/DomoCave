/* Statistiques par casier (affichées sous chaque casier de la vue Casiers) ; éléments et ordre réglables dans Configuration > Casiers. */
(function () {
  const COL = { rouge: ['Rouge', '#6b1e37'], blanc: ['Blanc', '#dccb7c'], 'rosé': ['Rosé', '#e39aa6'], effervescent: ['Effervescent', '#b8c98d'], autre: ['Autre', '#7a8580'] };
  const MC = { now: ['À boire', '#2f9a55'], peak: ['Apogée', '#d4a82e'], soon: ['À boire vite', '#e2792a'], past: ['Dépassée', '#6b6b6b'], wait: ['À attendre', '#4b88c9'], unk: ['Non renseignée', '#8a8a8a'] };
  const esc2 = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const pp = v => (typeof parsePrice === 'function' ? parsePrice(v) : 0);
  const eur = n => Math.round(n).toLocaleString((window.LOCALE || 'fr-FR')) + ' €';
  const split = (items, defs) => { const tot = items.reduce((a, [, n]) => a + n, 0); if (!tot) return ''; return `<span class="rsbar" role="img" aria-label="${items.map(([k, n]) => defs[k][0] + ' ' + n).join(', ')}">${items.map(([k, n]) => `<i style="flex:${n};background:${defs[k][1]}" title="${defs[k][0]} : ${n}"></i>`).join('')}</span><small class="rsleg">${items.map(([k, n]) => `<span><i style="background:${defs[k][1]}"></i>${defs[k][0]} ${n}</span>`).join('')}</small>`; };
  const mat = b => (typeof maturity === 'function' ? maturity(b) : 'unk');

  const STATS = {
    fill: ['Remplissage', (r, L) => { const cap = r.rows * r.cols, pct = cap ? Math.round(L.length / cap * 100) : 0; return `<span class="rsbar fill"><i style="flex:${L.length};background:var(--wine)"></i><i style="flex:${Math.max(0, cap - L.length)}"></i></span><small>${L.length}/${cap} · ${pct} % · ${Math.max(0, cap - L.length)} libre${cap - L.length > 1 ? 's' : ''}</small>`; }],
    color: ['Couleurs', (r, L) => { const m = {}; L.forEach(b => { const k = COL[b.color] ? b.color : 'autre'; m[k] = (m[k] || 0) + 1; }); return split(Object.keys(COL).filter(k => m[k]).map(k => [k, m[k]]), COL); }],
    mat: ['Maturité', (r, L) => { const m = {}; L.forEach(b => { const k = mat(b); m[k] = (m[k] || 0) + 1; }); return split(Object.keys(MC).filter(k => m[k]).map(k => [k, m[k]]), MC); }],
    drink: ['À boire maintenant', (r, L) => { const m = L.map(mat), now = m.filter(k => k === 'now' || k === 'peak').length, urg = m.filter(k => k === 'soon' || k === 'past').length; return `<small><b>${now}</b> à boire ou à leur apogée${urg ? ` · <b class="rswarn">${urg}</b> à boire vite ou dépassée${urg > 1 ? 's' : ''}` : ''}</small>`; }],
    value: ['Valeur estimée', (r, L) => { const ps = L.map(b => pp(b.price)).filter(n => n > 0); return ps.length ? `<small>Valeur : <b>${eur(ps.reduce((a, c) => a + c, 0))}</b> (${ps.length} prix sur ${L.length})</small>` : ''; }],
    avgp: ['Prix moyen', (r, L) => { const ps = L.map(b => pp(b.price)).filter(n => n > 0); return ps.length ? `<small>Prix moyen : <b>${eur(ps.reduce((a, c) => a + c, 0) / ps.length)}</b> · de ${eur(Math.min(...ps))} à ${eur(Math.max(...ps))}</small>` : ''; }],
    vint: ['Millésimes', (r, L) => { const y = new Date().getFullYear(), vs = L.map(b => +b.vintage).filter(v => v > 1900 && v <= y + 1); return vs.length ? `<small>Millésimes : <b>${Math.min(...vs)}</b> à <b>${Math.max(...vs)}</b> · moyen ${Math.round(vs.reduce((a, c) => a + c, 0) / vs.length)}</small>` : ''; }],
    region: ['Régions principales', (r, L) => { const m = new Map(); L.forEach(b => { const k = String(b.region || '').trim(); if (k) m.set(k, (m.get(k) || 0) + 1); }); const t = [...m].sort((a, b) => b[1] - a[1]).slice(0, 2); return t.length ? `<small>${t.map(([k, n]) => `${esc2(k)} <b>${n}</b>`).join(' · ')}</small>` : ''; }]
  };
  const KEYS = Object.keys(STATS), DEF = ['fill', 'color', 'drink'];
  const read = () => { try { return (JSON.parse(localStorage.getItem('caveCfg') || '{}') || {}).rackStats || {}; } catch { return {}; } };
  const write = v => { try { const c = JSON.parse(localStorage.getItem('caveCfg') || '{}') || {}; c.rackStats = v; localStorage.setItem('caveCfg', JSON.stringify(c)); } catch {} };
  const cfg = () => { const d = read(), o = Array.isArray(d.order) ? d.order.filter(k => KEYS.includes(k)) : []; return { order: o.concat(KEYS.filter(k => !o.includes(k))), on: new Set(Array.isArray(d.on) ? d.on.filter(k => KEYS.includes(k)) : DEF) }; };

  window.rackStatsHtml = (r, list) => {
    const c = cfg(), rows = c.order.filter(k => c.on.has(k) && (list.length || k === 'fill')).map(k => { try { return STATS[k][1](r, list); } catch { return ''; } }).filter(Boolean);
    if (!rows.length) return '';
    const fold = read().fold || {}, cap = r.rows * r.cols;
    return `<details class="rstatsD" data-rid="${esc2(r.id)}"${fold[r.id] ? '' : ' open'}><summary>Statistiques<small>${list.length}${cap ? '/' + cap : ''} bouteille${list.length > 1 ? 's' : ''}</small></summary><div class="rstats">${rows.map(x => `<div class="rsrow">${x}</div>`).join('')}</div></details>`;
  };
  document.addEventListener('toggle', e => {   // replier / déplier : mémorisé par casier sur cet appareil
    const d = e.target; if (!d || !d.classList || !d.classList.contains('rstatsD')) return;
    const v = read(), f = Object.assign({}, v.fold || {}); if (d.open) delete f[d.dataset.rid]; else f[d.dataset.rid] = 1; write(Object.assign({}, v, { fold: f }));
  }, true);

  window.rackStatsCfgLoad = function () {
    const host = document.querySelector('#rackStatsBox'); if (!host) return;
    const c = cfg(), save = () => { write(Object.assign({}, read(), { order: c.order, on: [...c.on] })); if (typeof render === 'function') render(); };
    host.innerHTML = `<p class="muted">Choisissez les statistiques affichées sous chaque casier (vue Casiers) et leur ordre. Réglage propre à cet appareil, appliqué tout de suite.</p>
      <fieldset class="aibox"><legend>Statistiques par casier</legend><ul class="dclist">${c.order.map((k, i) => `<li class="dcrow" data-k="${k}"><label class="dcv"><input type="checkbox" data-act="vis"${c.on.has(k) ? ' checked' : ''}> ${STATS[k][0]}</label><span></span>
        <span class="dcmv"><button type="button" data-act="up" aria-label="Monter"${i === 0 ? ' disabled' : ''}>▲</button><button type="button" data-act="dn" aria-label="Descendre"${i === c.order.length - 1 ? ' disabled' : ''}>▼</button></span></li>`).join('')}</ul></fieldset>
      <p><button type="button" id="rsReset">Rétablir par défaut</button></p>`;
    host.onclick = e => {
      const bt = e.target.closest('button[data-act]'); if (!bt) return; const k = bt.closest('.dcrow').dataset.k, i = c.order.indexOf(k), j = i + (bt.dataset.act === 'up' ? -1 : 1);
      if (j < 0 || j >= c.order.length) return; [c.order[i], c.order[j]] = [c.order[j], c.order[i]]; save(); window.rackStatsCfgLoad();
      const nb = host.querySelector(`.dcrow[data-k="${k}"] button[data-act="${bt.dataset.act}"]`); if (nb && !nb.disabled) nb.focus();
    };
    host.onchange = e => { const t = e.target, li = t.closest('.dcrow'); if (li && t.dataset.act === 'vis') { t.checked ? c.on.add(li.dataset.k) : c.on.delete(li.dataset.k); save(); } };
    document.querySelector('#rsReset').onclick = () => { write({ fold: read().fold }); if (typeof render === 'function') render(); window.rackStatsCfgLoad(); if (typeof toast === 'function') toast('Statistiques rétablies par défaut'); };
  };
})();
