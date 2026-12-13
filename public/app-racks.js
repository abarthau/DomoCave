/* © 2026 Aymeric Barthaux-Pavlin. Licence AGPL-3.0. */
/* Casiers côte à côte : ordre, taille des emplacements. Script classique : partage les variables globales avec les autres fichiers app-*.js (ordre de chargement : voir index.html). */
/* ---------- Casiers côte à côte : ordre modifiable (glisser la poignée ou boutons ◀ ▶) et taille des emplacements ---------- */
async function saveRackOrder(ids) { await api('/api/racks/order', 'POST', { ids }); await load(); }
async function moveRack(id, dir) {
  const ids = S.racks.map(r => r.id), i = ids.indexOf(id), j = i + dir;
  if (i < 0 || j < 0 || j >= ids.length) return;
  [ids[i], ids[j]] = [ids[j], ids[i]];
  try { await saveRackOrder(ids); const el = document.querySelector(`[data-mv="${id}"][data-dir="${dir}"]`) || document.querySelector(`[data-mv="${id}"]:not([disabled])`); if (el) el.focus(); } catch (err) { toast(err.message); }
}
let dragRack = null;
const clearRackDrag = () => document.querySelectorAll('.rack-dragging,.drop-before,.drop-after').forEach(x => x.classList.remove('rack-dragging', 'drop-before', 'drop-after'));
$('#racks').addEventListener('dragstart', e => {
  const h = e.target.closest && e.target.closest('[data-grab]'); if (!h) return;
  dragRack = h.dataset.grab; const rk = h.closest('.rack');
  e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', 'casier'); e.dataTransfer.setDragImage(rk, 24, 24);
  requestAnimationFrame(() => rk.classList.add('rack-dragging'));
});
$('#racks').addEventListener('dragover', e => {
  if (!dragRack) return;
  const rk = e.target.closest('.rack'); if (!rk || rk.dataset.id === dragRack) return;
  e.preventDefault(); e.dataTransfer.dropEffect = 'move';
  const r = rk.getBoundingClientRect(), after = rk.closest('.rackCol') ? e.clientY > r.top + r.height / 2 : e.clientX > r.left + r.width / 2;
  document.querySelectorAll('.drop-before,.drop-after').forEach(x => x.classList.remove('drop-before', 'drop-after'));
  rk.classList.add(after ? 'drop-after' : 'drop-before');
});
$('#racks').addEventListener('drop', async e => {
  if (!dragRack) return;
  const rk = e.target.closest('.rack'); if (!rk || rk.dataset.id === dragRack) return;
  e.preventDefault();
  const r = rk.getBoundingClientRect(), after = rk.closest('.rackCol') ? e.clientY > r.top + r.height / 2 : e.clientX > r.left + r.width / 2, from = dragRack;
  dragRack = null; clearRackDrag();
  const ids = S.racks.map(x => x.id).filter(id => id !== from), at0 = ids.indexOf(rk.dataset.id);
  ids.splice(at0 + (after ? 1 : 0), 0, from);
  try { await saveRackOrder(ids); toast('Casier déplacé'); } catch (err) { toast(err.message); }
});
$('#racks').addEventListener('dragend', () => { if (dragRack) { dragRack = null; clearRackDrag(); } });
{
  // Zoom des casiers : agrandit ou réduit chaque casier en entier (emplacements, titre et boutons) pour une vue d'ensemble ou un gros plan
  const MIN = 15, MAX = 200;
  let z = 100; try { z = +localStorage.getItem('rackZoom') || 100; } catch {}
  const racksEl = $('#racks'), cave = $('#cave');
  const apply = (v, save = true) => {
    z = Math.min(MAX, Math.max(MIN, Math.round(v))); racksEl.style.setProperty('--z', z / 100); $('#slotSize').value = z; $('#zoomVal').textContent = z + ' %';
    if (save) try { localStorage.setItem('rackZoom', z); } catch {}
  };
  const naturalSize = el => { const old = racksEl.style.getPropertyValue('--z'); racksEl.style.setProperty('--z', 1); const r = { w: el.offsetWidth, h: el.offsetHeight }; racksEl.style.setProperty('--z', old); return r; };
  const availW = () => cave.clientWidth - 24, availH = () => cave.clientHeight - 24;
  window.zoomFitAll = () => {
    const rs = [...racksEl.querySelectorAll('.rack')]; if (!rs.length) return;
    const sz = rs.map(naturalSize), gap = 18, row = window.matchMedia('(min-width:601px)').matches;
    const w = row ? sz.reduce((n, s) => n + s.w, 0) + gap * (rs.length - 1) : Math.max(...sz.map(s => s.w)), h = row ? Math.max(...sz.map(s => s.h)) : sz.reduce((n, s) => n + s.h, 0) + gap * (rs.length - 1);
    apply(Math.floor(Math.min(availW() / w, availH() / h) * 100));
    cave.scrollTo({ left: 0, top: 0 });
  };
  window.zoomOnRack = id => {
    const rk = racksEl.querySelector(`.rack[data-id="${id}"]`); if (!rk) return;
    const s = naturalSize(rk); apply(Math.floor(Math.min(availW() / s.w, availH() / s.h, 2) * 100));
    requestAnimationFrame(() => rk.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }));
  };
  apply(z, false);
  $('#slotSize').oninput = e => apply(+e.target.value);
  $('#zoomAll').onclick = window.zoomFitAll;
  $('#zoom100').onclick = () => apply(100);
}

/* glisser-déposer : sur un emplacement libre = déplacer, sur une autre bouteille = échanger */
let dragId = null;
const slotOf = e => e.target.closest && e.target.closest('.slot');
$('#racks').addEventListener('dragstart', e => {
  if (e.target.closest && e.target.closest('[data-grab]')) return;   // déplacement d'un casier : géré plus bas
  const s = slotOf(e); if (!s || !s.dataset.id) return e.preventDefault();
  dragId = s.dataset.id; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragId);
  requestAnimationFrame(() => s.classList.add('dragging'));
});
$('#racks').addEventListener('dragend', () => { dragId = null; document.querySelectorAll('.dragging,.over').forEach(x => x.classList.remove('dragging', 'over')); });
$('#racks').addEventListener('dragover', e => {
  const s = slotOf(e); if (!dragId || !s) return;
  e.preventDefault(); e.dataTransfer.dropEffect = 'move';
  document.querySelectorAll('.over').forEach(x => x !== s && x.classList.remove('over')); s.classList.add('over');
});
$('#racks').addEventListener('dragleave', e => { const s = slotOf(e); if (s && !s.contains(e.relatedTarget)) s.classList.remove('over'); });
$('#racks').addEventListener('drop', async e => {
  const s = slotOf(e); if (!dragId || !s) return;
  e.preventDefault();
  const id = dragId, { r, i, j } = s.dataset, other = at(r, +i, +j);
  dragId = null; document.querySelectorAll('.dragging,.over').forEach(x => x.classList.remove('dragging', 'over'));
  if (other && other.id === id) return;
  try {
    if (other) { await api('/api/bottles/swap', 'POST', { a: id, b: other.id }); toast('Bouteilles échangées'); }
    else { await api('/api/bottles/' + id, 'PUT', { rack: r, row: +i, col: +j }); toast('Bouteille déplacée'); }
    hl = new Set([id]); await load();
    if (!busy) showBottle(S.bottles.find(x => x.id === id));
  } catch (err) { toast(err.message); }
});
$('#pickBanner').addEventListener('click', async e => {
  if (e.target.id === 'cancelPick') { const p = pick; pick = null; if (p && p.onEnd) await p.onEnd(); else render(); }
  else if (e.target.id === 'autoRest' && pick && pick.auto) await pick.auto();
});

/* Placement multiple : on saisit la fiche une fois, puis on clique sur chaque emplacement libre */
let multi = null;
function startPlacing(base, n, already = []) {
  multi = { base, total: n + already.length, left: n, placed: [...already] };
  busy = true; draft = null;
  const left = () => multi.left;
  const place = async slot => {
    const b = await api('/api/bottles', 'POST', { ...multi.base, ...slot });
    S.bottles.push(b); multi.placed.push(b.id); multi.left--; hl = new Set(multi.placed);
    if (multi.left <= 0) { pick = null; await finishPlacing(); }
  };
  pick = {
    sticky: true,
    label: () => `Cliquez sur les emplacements libres : ${left()} bouteille(s) restante(s) sur ${multi.total}`,
    cb: (r, i, j) => place({ rack: r, row: i, col: j }),
    auto: async () => {
      try { while (multi.left > 0) { const s = firstFree(); if (!s) break; await place({ rack: s.rack, row: s.row, col: s.col }); } } catch (err) { toast(err.message); }
      if (multi && multi.left > 0) { pick = null; await finishPlacing(); }
    },
    onEnd: () => finishPlacing()
  };
  render();
}
async function finishPlacing() {
  const m = multi; multi = null; pick = null; busy = false; draft = null; pendingBarcode = ''; labelBase = null;
  await load();
  const placed = m.placed.map(id => S.bottles.find(x => x.id === id)).filter(Boolean), b = placed[placed.length - 1];
  hl = new Set(m.placed); render();
  const missed = m.total - placed.length;
  $('#panel').innerHTML = `<h2>${placed.length} bouteille(s) ajoutée(s)</h2><p>${esc(m.base.name)} ${esc(m.base.vintage || '')}</p>
    ${missed > 0 ? `<p class="muted">${missed} bouteille(s) non placée(s)${freeSlots().length ? '' : ' : la cave est pleine'}.</p>` : ''}
    <div class="actions">${b ? '<button class="primary" id="again">Ajouter une autre identique</button>' : ''}</div>`;
  if (b) $('#again').onclick = () => showForm(b, inCave().filter(x => x.barcode && x.barcode === b.barcode));
  offerBarcode(placed);
}
$('#addRack').onclick = async () => {
  const name = prompt('Nom du casier', 'Casier ' + (S.racks.length + 1)); if (name === null) return;
  const rows = prompt('Nombre de rangées', 6); if (rows === null) return;
  const cols = prompt('Nombre de colonnes', 8); if (cols === null) return;
  try { await api('/api/racks', 'POST', { name, rows, cols }); await load(); } catch (err) { toast(err.message); }
};
$('#search').addEventListener('input', e => { query = e.target.value; hl.clear(); render(); });
