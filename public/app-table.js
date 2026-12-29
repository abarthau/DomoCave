/* © 2026 Aymeric Barthaux-Pavlin. Licence AGPL-3.0. */
/* Vue en tableau : colonnes, tri, filtres, sélection. Script classique : partage les variables globales avec les autres fichiers app-*.js (ordre de chargement : voir index.html). */
/* ---------- Vue en tableau ---------- */
const COLS = [
  { k: 'name', t: 'Nom', v: b => b.name || '', def: 1, fixed: 1 },
  { k: 'producer', t: 'Domaine', v: b => b.producer || '', def: 1 },
  { k: 'vintage', t: 'Millésime', num: true, v: b => +b.vintage || 0, def: 1 },
  { k: 'color', t: 'Couleur', v: b => b.color || '', def: 1, pick: 1 },
  { k: 'appellation', t: 'Appellation', v: b => b.appellation || '', def: 1 },
  { k: 'region', t: 'Région', v: b => b.region || '', def: 1 },
  { k: 'grape', t: 'Cépages', v: b => b.grape || '', def: 1 },
  { k: 'country', t: 'Pays', v: b => b.country || '', def: 1 },
  { k: 'alcohol', t: 'Alcool', num: true, v: b => parseFloat(String(b.alcohol || '').replace(',', '.')) || 0, def: 1 },
  { k: 'price', t: 'Prix', num: true, v: b => parsePrice(b.price), def: 1 },
  { k: 'priceMin', t: 'Prix mini', num: true, v: b => parsePrice(b.priceMin) },
  { k: 'priceMax', t: 'Prix maxi', num: true, v: b => parsePrice(b.priceMax) },
  { k: 'loc', t: 'Emplacement', v: b => unplaced(b) ? -1 : b.status === 'in' ? (S.racks.findIndex(r => r.id === b.rack) + 1) * 1e6 + b.row * 1e3 + b.col : 1e9, def: 1 },
  { k: 'addedAt', t: 'Ajoutée le', num: true, v: b => Date.parse(b.addedAt) || 0, def: 1 },
  { k: 'volume', t: 'Contenance', v: b => b.volume || '' },
  { k: 'rating', t: 'Notes', v: b => b.rating || '' },
  { k: 'pairings', t: 'Accords', v: b => b.pairings || '' },
  { k: 'window', t: 'À boire', v: b => b.window || '' },
  { k: 'temp', t: 'Service', v: b => b.temp || '' },
  { k: 'aeration', t: 'Aération', v: b => b.aeration || '' },
  { k: 'tasting', t: 'Dégustation', v: b => b.tasting || '' },
  { k: 'notes', t: 'Notes perso', v: b => b.notes || '' },
  { k: 'barcode', t: 'Code-barres', v: b => b.barcode || '' }
];
const MISSING_KEYS = [['producer', 'Domaine'], ['vintage', 'Millésime'], ['color', 'Couleur'], ['appellation', 'Appellation'], ['region', 'Région'], ['grape', 'Cépages'], ['country', 'Pays'], ['alcohol', 'Alcool'], ['price', 'Prix'], ['volume', 'Contenance'], ['rating', 'Notes'], ['pairings', 'Accords'], ['window', 'À boire'], ['temp', 'Service'], ['tasting', 'Dégustation'], ['notes', 'Notes perso'], ['image', 'Image'], ['barcode', 'Code-barres']];
let missingSel = new Set(), missingAll = false;     // filtre « il manque ces champs »
let visCols = new Set(COLS.filter(c => c.def).map(c => c.k)), filters = {}, onlyIncomplete = false, onlyUnplaced = false;
try { const s = JSON.parse(localStorage.getItem('caveCols') || 'null'); if (Array.isArray(s)) visCols = new Set([...s, 'name']); } catch {}
const saveCols = () => { try { localStorage.setItem('caveCols', JSON.stringify([...visCols])); } catch {} };
const shownCols = () => COLS.filter(c => visCols.has(c.k));
const norm = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const dFr = iso => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString((window.LOCALE || 'fr-FR')); };
const cellText = (c, b) => {
  switch (c.k) {
    case 'loc': return b.status === 'in' ? loc(b).replace(/&amp;/g, '&') : 'Dans la benne à verre' + (b.status === 'drunk' ? ' (bue' + (b.drunkAt ? ' le ' + dFr(b.drunkAt) : '') + ')' : ' (supprimée)');
    case 'color': return cap(b.color);
    case 'addedAt': return dFr(b.addedAt);
    case 'alcohol': return b.alcohol ? (/%/.test(b.alcohol) ? b.alcohol : b.alcohol + ' %') : '';
    case 'priceMin': case 'priceMax': return b[c.k] ? b[c.k] + ' €' : '';
    case 'price': return b.price ? (/[€$]/.test(b.price) ? b.price : b.price + ' €') : '';
    default: return String(b[c.k] ?? '');
  }
};
const INCOMPLETE = ['region', 'grape', 'country', 'alcohol', 'price'];
const isIncomplete = b => INCOMPLETE.some(k => !String(b[k] ?? '').trim());
const activeFilters = () => Object.values(filters).filter(f => f && (f.t || f.min !== undefined && f.min !== '' || f.max !== undefined && f.max !== '')).length + (onlyIncomplete ? 1 : 0) + (onlyUnplaced ? 1 : 0) + (missingSel.size ? 1 : 0) + (idFilter ? 1 : 0);
function tableRows() {
  const q = norm(query.trim()), col = COLS.find(c => c.k === sort.key) || COLS[0];
  let rows = S.bottles.filter(b => showDrunk ? true : b.status === 'in');
  if (showDrunk) rows = rows.concat((S.trash || []).filter(t => !rows.some(b => b.id === t.id)).map(t => ({ ...t, status: 'trash' })));
  if (q) rows = rows.filter(b => (window.wineMatch ? window.wineMatch(b, query.trim()) : norm([b.name, b.producer, b.vintage, b.appellation, b.region, b.grape, b.color, b.country, b.alcohol, b.notes].join(' ')).includes(q)) || Pairing.match(b.pairings, query.trim()));
  if (idFilter) rows = rows.filter(b => idFilter.ids.has(b.id));
  if (onlyIncomplete) rows = rows.filter(b => b.status === 'in' && isIncomplete(b));
  if (onlyUnplaced) rows = rows.filter(b => b.status === 'in' && unplaced(b));
  if (missingSel.size) { const ks = [...missingSel]; rows = rows.filter(b => b.status === 'in' && (missingAll ? ks.every(k => !String(b[k] ?? '').trim()) : ks.some(k => !String(b[k] ?? '').trim()))); }
  for (const c of shownCols()) {
    const f = filters[c.k]; if (!f) continue;
    if (c.num && c.k !== 'addedAt') {
      const lo = f.min === '' || f.min === undefined ? null : parseFloat(String(f.min).replace(',', '.')), hi = f.max === '' || f.max === undefined ? null : parseFloat(String(f.max).replace(',', '.'));
      if (lo !== null && !isNaN(lo)) rows = rows.filter(b => c.v(b) >= lo);
      if (hi !== null && !isNaN(hi)) rows = rows.filter(b => c.v(b) > 0 && c.v(b) <= hi);
    } else if (f.t) {
      const t = norm(f.t.trim());
      rows = rows.filter(b => c.pick ? norm(b[c.k]) === t || (t === '(vide)' && !b[c.k]) : norm(cellText(c, b)).includes(t) || (c.k === 'pairings' && Pairing.match(b.pairings, f.t)));
    }
  }
  return rows.sort((x, y) => {
    const a = col.v(x), b = col.v(y);
    const r = col.num ? a - b : String(a).localeCompare(String(b), 'fr', { sensitivity: 'base' });
    return (r || String(x.name).localeCompare(String(y.name), 'fr')) * sort.dir;
  });
}
const filterCell = c => {
  const f = filters[c.k] || {};
  if (c.pick) return `<select data-f="${c.k}" data-part="t" aria-label="Filtrer ${c.t}"><option value="">Toutes</option>${['rouge', 'blanc', 'rosé', 'effervescent'].map(o => `<option value="${o}" ${norm(f.t) === norm(o) ? 'selected' : ''}>${cap(o)}</option>`).join('')}<option value="(vide)" ${f.t === '(vide)' ? 'selected' : ''}>Non renseignée</option></select>`;
  if (c.num && c.k !== 'addedAt') return `<span class="rng"><input data-f="${c.k}" data-part="min" inputmode="decimal" placeholder="min" value="${esc(f.min ?? '')}" aria-label="${c.t} minimum"><input data-f="${c.k}" data-part="max" inputmode="decimal" placeholder="max" value="${esc(f.max ?? '')}" aria-label="${c.t} maximum"></span>`;
  return `<input data-f="${c.k}" data-part="t" placeholder="Filtrer" value="${esc(f.t ?? '')}" aria-label="Filtrer ${c.t}">`;
};
function renderTable() {
  const cols = shownCols(), drunk = S.bottles.some(b => b.status !== 'in') || (S.trash || []).length > 0;
  $('#tableView').innerHTML = `<div class="tablebar"><strong id="tcount"></strong>${idFilter ? `<span class="idflt" role="status">Filtre : ${esc(idFilter.label)} <button type="button" id="idfOff" title="Afficher de nouveau toutes les bouteilles">Retirer</button></span>` : ''}
      <details class="colmenu"><summary>Colonnes (${cols.length}/${COLS.length})</summary><div class="menu">${COLS.map(c => `<label><input type="checkbox" data-col="${c.k}" ${visCols.has(c.k) ? 'checked' : ''} ${c.fixed ? 'disabled' : ''}> ${c.t}</label>`).join('')}
        <button type="button" id="colsReset">Colonnes par défaut</button></div></details>
      <details class="colmenu" id="missMenu"><summary>${missingSel.size ? `Champs manquants (${missingSel.size})` : 'Champs manquants'}</summary><div class="menu">
        <p class="muted" style="margin:0 0 6px">Afficher les bouteilles dont ces champs sont vides :</p>
        ${MISSING_KEYS.map(([k, t]) => `<label><input type="checkbox" data-miss="${k}" ${missingSel.has(k) ? 'checked' : ''}> ${t}</label>`).join('')}
        <label style="margin-top:6px"><input type="checkbox" id="missAll" ${missingAll ? 'checked' : ''}> Tous ces champs à la fois (sinon : au moins un)</label>
        <button type="button" id="missReset">Tout décocher</button></div></details>
      <label class="inl"><input type="checkbox" id="grpOn" ${grouped ? 'checked' : ''}> Regrouper les identiques</label>
      <button type="button" class="btnlike" id="dupBtn" title="Repérer les vins saisis plusieurs fois sous des écritures différentes">Fusionner les doublons</button>
      <label class="inl"><input type="checkbox" id="onlyInc" ${onlyIncomplete ? 'checked' : ''}> Fiches incomplètes</label>
      <label class="inl"><input type="checkbox" id="onlyUn" ${onlyUnplaced ? 'checked' : ''}> Non affectées à un casier</label>
      ${drunk ? `<label class="inl"><input type="checkbox" id="showDrunk" ${showDrunk ? 'checked' : ''}> Inclure la benne à verre (bouteilles bues ou supprimées)</label>` : ''}
      <span id="selbar" class="selbar" hidden><strong id="selN"></strong> <button type="button" id="selEdit" class="primary">Modifier la sélection</button> <button type="button" id="selMerge" class="btnlike" title="Harmoniser les fiches des lignes cochées pour les regrouper en un seul vin">Fusionner la sélection</button> <button type="button" id="selAssign" hidden>Affecter à un casier</button> <button type="button" id="selSame">Sélectionner les identiques</button> <button type="button" id="selDrink" title="Retirer de la cave les bouteilles cochées en les déclarant bues">Déclarer bue(s)</button> <button type="button" id="selDel" class="danger" title="Envoyer les bouteilles cochées dans la benne à verre">Supprimer la sélection</button> <button type="button" id="selClear">Désélectionner</button></span>
      <button id="fReset" hidden>Effacer les filtres</button>
      <button id="csv" style="margin-left:auto">Exporter en CSV</button></div>
    <div class="tablewrap"><table class="wines"><thead><tr><th class="selc"><input type="checkbox" id="selAll" aria-label="Tout sélectionner"></th>${cols.map(c => `<th scope="col" aria-sort="${sort.key === c.k ? (sort.dir > 0 ? 'ascending' : 'descending') : 'none'}"><button data-sort="${c.k}">${c.t}<span aria-hidden="true">${sort.key === c.k ? (sort.dir > 0 ? ' ▲' : ' ▼') : ''}</span></button><i class="rsz" data-rsz="${c.k}" title="Glisser pour ajuster la largeur (double-clic : largeur automatique)"></i></th>`).join('')}</tr>
      <tr class="frow"><th class="selc"></th>${cols.map(c => `<th>${filterCell(c)}</th>`).join('')}</tr></thead><tbody></tbody></table></div>`;
  renderBody(); fitCols();
}
/* Regroupement : les bouteilles du même vin (nom, domaine, millésime, couleur) forment une ligne dépliable */
let grouped = true, openGroups = new Set();
try { grouped = localStorage.getItem('caveGroup') !== '0'; } catch {}
const gkey = b => [b.name, b.producer, b.vintage, b.color].map(x => String(x || '').trim().toLowerCase()).join('|');
function groupRows(rows) {   // garde l'ordre du tri : un groupe se place à la position de sa première bouteille
  const m = new Map(), out = [];
  for (const b of rows) { const k = gkey(b); let g = m.get(k); if (!g) { g = { key: k, items: [] }; m.set(k, g); out.push(g); } g.items.push(b); }
  return out;
}
const common = (c, items) => { const t = items.map(b => cellText(c, b)); return t.every(x => x === t[0]) ? t[0] : null; };
function bottleRow(b, cols, child) {
  return `<tr tabindex="0" data-id="${b.id}" class="${b.status !== 'in' ? 'gone' : ''} ${hl.has(b.id) ? 'hl' : ''} ${selected.has(b.id) ? 'sel' : ''} ${child ? 'ch' : ''}"><td class="selc">${b.status === 'in' ? `<input type="checkbox" data-sel="${b.id}" ${selected.has(b.id) ? 'checked' : ''} aria-label="Sélectionner">` : ''}</td>${cols.map(c =>
    c.k === 'color' ? `<td><span class="dot ${colorClass(b.color)}"></span>${esc(cap(b.color))}</td>` : `<td${c.num ? ' class="num"' : ''}>${esc(cellText(c, b))}</td>`).join('')}</tr>`;
}
function groupHead(g, cols) {
  const it = g.items, open = openGroups.has(g.key), inn = it.filter(b => b.status === 'in'), all = inn.length && inn.every(b => selected.has(b.id));
  const cell = (c, i) => {
    if (c.k === 'name') return `<td><span class="chev" aria-hidden="true">${open ? '▾' : '▸'}</span> ${esc(it[0].name || '')} <span class="cnt">× ${it.length}</span></td>`;
    if (c.k === 'color') { const v = common(c, it); return v === null ? '<td></td>' : `<td><span class="dot ${colorClass(it[0].color)}"></span>${esc(v)}</td>`; }
    if (c.k === 'loc') return `<td class="muted">${inn.length} en cave${it.length > inn.length ? ', ' + (it.length - inn.length) + ' bue(s)' : ''}</td>`;
    const v = common(c, it); return `<td${c.num ? ' class="num"' : ''}>${v === null ? '<span class="muted">…</span>' : esc(v)}</td>`;
  };
  return `<tr tabindex="0" class="grp ${open ? 'open' : ''} ${all ? 'sel' : ''}" data-g="${esc(g.key)}" aria-expanded="${open}"><td class="selc">${inn.length ? `<input type="checkbox" data-selg="${esc(g.key)}" ${all ? 'checked' : ''} aria-label="Sélectionner les ${it.length} bouteilles">` : ''}</td>${cols.map(cell).join('')}</tr>`;
}
function syncGroupBoxes() {
  const trs = document.querySelectorAll('#tableView tr.grp'); if (!trs.length) return;
  const gm = new Map(groupRows(tableRows()).map(g => [g.key, g]));
  trs.forEach(tr => {
    const ids = gm.get(tr.dataset.g); if (!ids) return;
    const inn = ids.items.filter(b => b.status === 'in'), n = inn.filter(b => selected.has(b.id)).length, cb = tr.querySelector('[data-selg]');
    if (cb) { cb.checked = inn.length > 0 && n === inn.length; cb.indeterminate = n > 0 && n < inn.length; }
    tr.classList.toggle('sel', !!inn.length && n === inn.length);
  });
}
/* Largeur des colonnes du tableau : ajustable en glissant le bord de l'en-tête, mémorisée dans le navigateur */
let colW = {}; try { colW = JSON.parse(localStorage.getItem('caveColW') || '{}') || {}; } catch {}
const saveColW = () => { try { localStorage.setItem('caveColW', JSON.stringify(colW)); } catch {} };
function fitCols() {
  const t = $('#tableView table.wines'); if (!t) return;
  t.style.tableLayout = ''; t.style.width = ''; t.querySelector('colgroup')?.remove();
  const ths = [...t.querySelectorAll('thead tr:first-child th')], keys = ['', ...shownCols().map(c => c.k)];
  const ws = ths.map((th, i) => i === 0 ? 44 : Math.min(Math.max(colW[keys[i]] || Math.ceil(th.getBoundingClientRect().width), 50), 900));
  const cg = document.createElement('colgroup'); cg.innerHTML = ws.map(w => `<col style="width:${w}px">`).join('');
  t.prepend(cg); t.style.tableLayout = 'fixed'; t.style.width = ws.reduce((a, b) => a + b, 0) + 'px';
}
$('#tableView').addEventListener('pointerdown', e => {
  const h = e.target.closest('.rsz'); if (!h) return;
  e.preventDefault(); e.stopPropagation();
  const t = h.closest('table'), k = h.dataset.rsz, i = shownCols().findIndex(c => c.k === k) + 1, col = t.querySelectorAll('col')[i]; if (!col) return;
  const x0 = e.clientX, w0 = parseFloat(col.style.width), tw0 = parseFloat(t.style.width);
  h.setPointerCapture(e.pointerId); h.classList.add('on');
  const mv = ev => { const w = Math.min(900, Math.max(50, w0 + ev.clientX - x0)); col.style.width = w + 'px'; t.style.width = (tw0 - w0 + w) + 'px'; colW[k] = Math.round(w); };
  const up = () => { h.classList.remove('on'); h.removeEventListener('pointermove', mv); h.removeEventListener('pointerup', up); h.removeEventListener('pointercancel', up); saveColW(); };
  h.addEventListener('pointermove', mv); h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
});
$('#tableView').addEventListener('dblclick', e => { const h = e.target.closest('.rsz'); if (!h) return; delete colW[h.dataset.rsz]; saveColW(); renderTable(); });
function renderBody() {   // ne touche pas aux champs de filtre : on garde le curseur pendant la frappe
  const cols = shownCols(), rows = tableRows();
  $('#tcount').textContent = `${rows.length} bouteille(s)`;
  $('#fReset').hidden = !activeFilters();
  updateSel(rows);
  const ids = new Set(S.bottles.filter(b => b.status === 'in').map(b => b.id)); for (const id of [...selected]) if (!ids.has(id)) selected.delete(id);
  const gs = grouped ? groupRows(rows) : null, nGroups = gs ? gs.filter(g => g.items.length > 1).length : 0;
  $('#tcount').textContent = `${rows.length} bouteille(s)` + (nGroups ? ` · ${gs.length} vin(s)` : '');
  $('#tableView tbody').innerHTML = (gs
    ? gs.map(g => g.items.length === 1 ? bottleRow(g.items[0], cols, false) : groupHead(g, cols) + (openGroups.has(g.key) ? g.items.map(b => bottleRow(b, cols, true)).join('') : '')).join('')
    : rows.map(b => bottleRow(b, cols, false)).join(''))
    || `<tr><td colspan="${cols.length + 1}" class="muted" style="padding:24px;text-align:center">Aucune bouteille ne correspond${activeFilters() || query ? ' aux filtres' : ''}.</td></tr>`;
}
function refreshMiss() { $('#missMenu summary').textContent = missingSel.size ? `Champs manquants (${missingSel.size})` : 'Champs manquants'; renderBody(); }
function updateSel(rows) {
  syncGroupBoxes();
  const n = selected.size; $('#selbar').hidden = !n; $('#selN').textContent = n + ' sélectionnée' + (n > 1 ? 's' : '');
  { const bm = $('#selMerge'); if (bm) bm.hidden = n < 2; }
  { const u = [...selected].filter(id => { const b = S.bottles.find(x => x.id === id); return b && unplaced(b); }).length; const bt = $('#selAssign'); if (bt) { bt.hidden = !u; bt.textContent = u > 1 ? `Affecter ${u} bouteilles à un casier` : 'Affecter à un casier'; } }
  const sel = rows.filter(b => b.status === 'in'), all = $('#selAll'); if (all) { all.checked = sel.length > 0 && sel.every(b => selected.has(b.id)); all.indeterminate = !all.checked && sel.some(b => selected.has(b.id)); }
}
$('#tableView').addEventListener('input', e => {
  const f = e.target.dataset.f; if (!f) return;
  (filters[f] = filters[f] || {})[e.target.dataset.part] = e.target.value; renderBody();
});
$('#tableView').addEventListener('change', e => {
  if (e.target.dataset.miss) { e.target.checked ? missingSel.add(e.target.dataset.miss) : missingSel.delete(e.target.dataset.miss); refreshMiss(); return; }
  if (e.target.id === 'missAll') { missingAll = e.target.checked; renderBody(); return; }
  if (e.target.id === 'grpOn') { grouped = e.target.checked; try { localStorage.setItem('caveGroup', grouped ? '1' : '0'); } catch {} renderBody(); return; }
  if (e.target.dataset.selg) { const g = groupRows(tableRows()).find(x => x.key === e.target.dataset.selg); if (g) { for (const b of g.items) if (b.status === 'in') e.target.checked ? selected.add(b.id) : selected.delete(b.id); renderBody(); } return; }
  if (e.target.dataset.sel) { const id = e.target.dataset.sel; e.target.checked ? selected.add(id) : selected.delete(id); e.target.closest('tr').classList.toggle('sel', e.target.checked); updateSel(tableRows());
    if (e.target.checked) { const b = S.bottles.find(x => x.id === id); if (b && b.status === 'in') { if (window.foldScan) window.foldScan(); showBottle(b); } }
    return; }
  if (e.target.id === 'selAll') { for (const b of tableRows()) if (b.status === 'in') e.target.checked ? selected.add(b.id) : selected.delete(b.id); renderBody(); return; }
  if (e.target.dataset.col) {
    const k = e.target.dataset.col; e.target.checked ? visCols.add(k) : (visCols.delete(k), delete filters[k]);
    if (sort.key === k && !visCols.has(k)) sort = { key: 'name', dir: 1 };
    saveCols(); const open = $('.colmenu').open; renderTable(); $('.colmenu').open = open;
  } else if (e.target.dataset.f && e.target.tagName === 'SELECT') { (filters[e.target.dataset.f] = filters[e.target.dataset.f] || {}).t = e.target.value; renderBody(); }
  else if (e.target.id === 'onlyInc') { onlyIncomplete = e.target.checked; renderBody(); }
  else if (e.target.id === 'onlyUn') { onlyUnplaced = e.target.checked; renderBody(); }
  else if (e.target.id === 'showDrunk') { showDrunk = e.target.checked; renderTable(); }
});
$('#tableView').addEventListener('click', e => {
  const s = e.target.closest('[data-sort]'), tr = e.target.closest('tr[data-id]');
  if (s) { sort = { key: s.dataset.sort, dir: sort.key === s.dataset.sort ? -sort.dir : 1 }; renderTable(); }
  else if (e.target.id === 'csv') exportCsv();
  else if (e.target.id === 'selClear') { selected.clear(); renderBody(); }
  else if (e.target.id === 'selSame') { const key = b => [b.name, b.producer, b.vintage, b.color].map(x => String(x || '').trim().toLowerCase()).join('|'), keys = new Set([...selected].map(id => S.bottles.find(b => b.id === id)).filter(Boolean).map(key)); inCave().filter(b => keys.has(key(b))).forEach(b => selected.add(b.id)); renderBody(); }
  else if (e.target.id === 'selEdit') bulkEdit();
  else if (e.target.id === 'selDel') deleteSelection();
  else if (e.target.id === 'selDrink') drinkSelection();
  else if (e.target.id === 'selAssign') startAssign([...selected]);
  else if (e.target.closest('td.selc')) { /* la case gère la sélection */ }
  else if (e.target.id === 'idfOff') { idFilter = null; showDrunk = false; renderTable(); }
  else if (e.target.id === 'fReset') { filters = {}; onlyIncomplete = false; onlyUnplaced = false; missingSel.clear(); missingAll = false; idFilter = null; showDrunk = false; renderTable(); }
  else if (e.target.id === 'missReset') { missingSel.clear(); $('#missMenu').querySelectorAll('[data-miss]').forEach(c => c.checked = false); refreshMiss(); }
  else if (e.target.id === 'colsReset') { colW = {}; saveColW(); visCols = new Set(COLS.filter(c => c.def).map(c => c.k)); saveCols(); renderTable(); }
  else if (e.target.closest('tr[data-g]')) { const k = e.target.closest('tr[data-g]').dataset.g; openGroups.has(k) ? openGroups.delete(k) : openGroups.add(k); renderBody(); const t = [...document.querySelectorAll('#tableView tr[data-g]')].find(x => x.dataset.g === k); if (t) t.focus(); }
  else if (tr) { const b = S.bottles.find(x => x.id === tr.dataset.id); if (b && b.status === 'in') { if (window.foldScan) window.foldScan(); showBottle(b); } }
});
$('#tableView').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('tr[data-id],tr[data-g]')) e.target.click(); });
function exportCsv() {
  const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"', cols = shownCols();
  const lines = tableRows().map(b => cols.map(c => q(cellText(c, b))).join(';'));
  const blob = new Blob(['﻿' + [cols.map(c => q(c.t)).join(';'), ...lines].join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'domocave-' + new Date().toISOString().slice(0, 10) + '.csv';
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function applyView(v) {
  view = v;
  $('#dashView').hidden = v !== 'dash';
  $('#racks').hidden = $('#addRack').hidden = $('#sizeWrap').hidden = v !== 'racks'; if ($('#optRack')) $('#optRack').hidden = v !== 'racks'; if ($('#matLegend')) $('#matLegend').hidden = v !== 'racks' || slotMode() !== 'mature';
  $('#tableView').hidden = v !== 'table';
  for (const [id, on] of [['#vDash', v === 'dash'], ['#vRacks', v === 'racks'], ['#vTable', v === 'table']]) { $(id).classList.toggle('on', on); $(id).setAttribute('aria-selected', on); }
}
function setView(v) { applyView(v); render(); }
$('#vDash').onclick = () => setView('dash');
$('#vRacks').onclick = () => setView('racks');
$('#vTable').onclick = () => setView('table');
applyView(['dash', 'racks', 'table'].includes(CFG().startView) ? CFG().startView : 'dash');      // le tableau de bord est la première vue à l'ouverture
