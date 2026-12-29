/* © 2026 Aymeric Barthaux-Pavlin. Licence AGPL-3.0. */
/* Socle : variables globales, accès API, aides communes, affichage des casiers. Script classique : partage les variables globales avec les autres fichiers app-*.js (ordre de chargement : voir index.html). */
const $ = s => document.querySelector(s);
const CFG = () => { try { return JSON.parse(localStorage.getItem('caveCfg') || '{}'); } catch { return {}; } };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let S = { racks: [], bottles: [] };
let pick = null;          // { cb, label } quand on attend un clic sur un emplacement libre
let draft = null;         // { slot } pendant l'ajout d'une bouteille
let idFilter = null;           // {ids:Set,label} : vue tableau limitée à des fiches précises (ex. depuis les anomalies)
let selected = new Set();      // lignes cochées dans le tableau
let view = 'racks', sort = { key: 'name', dir: 1 }, showDrunk = false;
let labelBase = null, hl = new Set(), query = '', target = null, pendingBarcode = '', labelResult = null; // target = emplacement choisi avant le scan

const api = async (url, method = 'GET', body) => {
  const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401) { location.href = '/login.html?next=' + encodeURIComponent(location.pathname + location.hash); throw new Error('Session expirée : reconnexion…'); }
  if (!r.ok) throw new Error(j.error || 'Erreur ' + r.status);
  return j;
};
const toast = msg => { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); setTimeout(() => t.classList.remove('show'), 2600); };
const inCave = () => S.bottles.filter(b => b.status === 'in');
const slotMode = () => { try { return localStorage.getItem('slotMode') === 'mature' ? 'mature' : 'color'; } catch { return 'color'; } };
const rackOf = id => S.racks.find(r => r.id === id);
const at = (r, i, j) => inCave().find(b => b.rack === r && b.row === i && b.col === j);
const aiName = p => ({ gemini: 'Gemini', claude: 'Claude', mistral: 'Mistral' })[p] || String(p || '');   // nom affiché du service de recherche en ligne
const unplaced = b => b.status === 'in' && (b.rack == null || b.rack === '' || !rackOf(b.rack));
const loc = b => b.status && b.status !== 'in' ? 'Dans la benne à verre' : unplaced(b) ? 'Non affectée à un casier' : `${esc(rackOf(b.rack)?.name || '?')} · rangée ${b.row + 1} · colonne ${b.col + 1}`;
const cap = s => { s = String(s || ''); return s.charAt(0).toUpperCase() + s.slice(1); };
const colorClass = c => 'c-' + ({ 'rouge': 'rouge', 'blanc': 'blanc', 'rosé': 'rose', 'effervescent': 'effervescent' }[c] || 'x');
let lastRaw = '';
const load = async () => { S = await api('/api/state'); lastRaw = JSON.stringify(S); render(); };

/* ---------- Affichage de la cave ---------- */
function render() {
  const q = query.trim().toLowerCase();
  const match = b => q && ((window.wineMatch ? window.wineMatch(b, q) : [b.name, b.producer, b.vintage, b.appellation, b.region, b.grape, b.color, b.country, b.notes].join(' ').toLowerCase().includes(q)) || Pairing.match(b.pairings, q));
  { const u = inCave().filter(unplaced).length; $('#count').textContent = `${inCave().length} bouteille(s) en cave` + (u ? ` · ${u} non affectée(s)` : ''); }
  $('#cave').classList.toggle('picking', !!pick);
  $('#racks').innerHTML = S.racks.map((r, k0) => {
    let cells = '';
    for (let i = 0; i < r.rows; i++) for (let j = 0; j < r.cols; j++) {
      const b = at(r.id, i, j);
      const cur = draft?.slot || target;
      const isSel = draft?.slots?.length ? draft.slots.some(x => x.rack === r.id && x.row === i && x.col === j) : cur && cur.rack === r.id && cur.row === i && cur.col === j;
      const mode = slotMode(), cls = ['slot', b ? (mode === 'mature' ? 'm-' + maturity(b) : colorClass(b.color)) : 'free', b && (hl.has(b.id) || match(b)) ? 'hl' : '', q && b && !match(b) ? 'dim' : '', isSel ? 'sel' : ''].join(' ');
      const tip = b ? `${b.name} ${b.vintage || ''}`.trim() + (mode === 'mature' ? ' — ' + MAT[maturity(b)] : '') : `Libre (rangée ${i + 1}, colonne ${j + 1})`;
      cells += `<button class="${cls}" data-r="${r.id}" data-i="${i}" data-j="${j}" ${b ? `draggable="true" data-id="${b.id}"` : ''} title="${esc(b ? tip + ' — glissez pour déplacer' : tip)}" aria-label="${esc(tip)}"></button>`;
    }
    const n = inCave().filter(b => b.rack === r.id).length;
    const k = S.racks.indexOf(r);
    const stk = !!r.stack && k0 > 0;
    return `<!--${stk ? 'S' : 'N'}--><section class="rack${stk ? ' stacked' : ''}" data-id="${r.id}"><header><button class="grab" draggable="true" data-grab="${r.id}" title="Glissez pour déplacer le casier" aria-label="Déplacer le casier ${esc(r.name)} (glisser)">⠿</button><h3>${esc(r.name)}</h3>
      <details class="rkTools" data-rid="${r.id}"${(window.__rkOpen || (window.__rkOpen = new Set())).has(r.id) ? ' open' : ''}><summary title="Afficher les actions du casier" aria-label="Actions du casier ${esc(r.name)}">⚙ Actions</summary><div class="rkMenu">
      <button data-mv="${r.id}" data-dir="-1" title="Déplacer vers la gauche" aria-label="Casier ${esc(r.name)} : déplacer avant" ${k === 0 ? 'disabled' : ''}>◀</button><button data-mv="${r.id}" data-dir="1" title="Déplacer vers la droite" aria-label="Casier ${esc(r.name)} : déplacer après" ${k === S.racks.length - 1 ? 'disabled' : ''}>▶</button>
      <button data-stack="${r.id}" title="${r.stack ? 'Détacher : remettre à côté du casier précédent' : 'Superposer au-dessus du casier précédent'}" ${k === 0 ? 'disabled' : ''} aria-pressed="${!!r.stack}">${r.stack ? '⇣ Détacher' : '⇡ Superposer'}</button><button data-edit="${r.id}">Modifier</button><button data-del="${r.id}">Supprimer</button></div></details></header>
      ${window.rackStatsHtml ? window.rackStatsHtml(r, inCave().filter(b => b.rack === r.id)) : ''}<div class="grid" style="grid-template-columns:repeat(${r.cols},var(--slot,40px))">${cells}</div></section>`;
  }).join('').split('<!--N-->').filter(Boolean).map(g => { const parts = g.split('<!--S-->'); return parts.length > 1 ? `<div class="rackCol">${parts.join('')}</div>` : parts[0]; }).join('');
  { const lg = $('#matLegend'), m = slotMode() === 'mature'; lg.hidden = !m || view !== 'racks';
    if (m) { const c = {}; for (const b of inCave().filter(b => !unplaced(b))) { const k = maturity(b); c[k] = (c[k] || 0) + 1; }
      lg.innerHTML = ['now', 'peak', 'soon', 'past', 'wait', 'unk'].map(k => `<span class="mk"><i class="m-${k}"></i>${MAT[k]} <b>${c[k] || 0}</b></span>`).join(''); } }
  if (view === 'table') renderTable();
  if (view === 'dash') renderDash();
  const pb = $('#pickBanner');
  pb.hidden = !pick;
  if (pick) pb.innerHTML = `<span>${esc(typeof pick.label === 'function' ? pick.label() : pick.label)}</span>${pick.sticky ? '<button id="autoRest">Placer le reste automatiquement</button>' : ''}<button id="cancelPick">${pick.sticky ? 'Terminer' : 'Annuler'}</button>`;
}

$('#racks').addEventListener('click', async e => {
  const stk = e.target.closest('[data-stack]');
  if (stk) { const r = rackOf(stk.dataset.stack); try { await api('/api/racks/' + r.id, 'PUT', { name: r.name, rows: r.rows, cols: r.cols, stack: !r.stack }); await load(); } catch (err) { toast(err.message); } return; }
  const slot = e.target.closest('.slot'), ed = e.target.closest('[data-edit]'), del = e.target.closest('[data-del]'), mv = e.target.closest('[data-mv]');
  if (mv) return moveRack(mv.dataset.mv, +mv.dataset.dir);
  try {
    if (slot) {
      const { r, i, j } = slot.dataset, b = at(r, +i, +j);
      if (b && pick && pick.sticky) return;               // placement multiple en cours : on ignore les cases occupées
      if (!b && pick) { const p = pick; if (!p.sticky) pick = null; await p.cb(r, +i, +j); render(); }
      else if (!b && draft?.set) draft.set(r, +i, +j);   // formulaire ouvert : change l'emplacement
      else if (!b) selectSlot(r, +i, +j);                // sinon : prépare l'ajout ici
      else if (b) showBottle(b);
    } else if (ed) {
      const r = rackOf(ed.dataset.edit);
      const name = prompt('Nom du casier', r.name); if (name === null) return;
      const rows = prompt('Nombre de rangées', r.rows); if (rows === null) return;
      const cols = prompt('Nombre de colonnes', r.cols); if (cols === null) return;
      await api('/api/racks/' + r.id, 'PUT', { name, rows, cols }); await load();
    } else if (del) {
      if (confirm('Supprimer ce casier ?')) { await api('/api/racks/' + del.dataset.del, 'DELETE'); await load(); }
    }
  } catch (err) { toast(err.message); }
});
