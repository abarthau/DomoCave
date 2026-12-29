const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), vm = require('vm');
// Suggestion d'emplacement : logique pure, chargée dans un contexte isolé avec des casiers simulés
function load(S) {
  const ctx = { window: {}, S, esc: s => String(s), view: 'racks' };
  ctx.at = (r, i, j) => S.bottles.find(b => b.status === 'in' && b.rack === r && b.row === i && b.col === j);
  ctx.rackOf = id => S.racks.find(r => r.id === id);
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'public', 'suggest.js'), 'utf8'), ctx);
  return ctx.window;
}
const mk = (id, rack, row, col, o) => ({ id, status: 'in', rack, row, col, name: 'X' + id, ...o });
test('propose un emplacement à côté de la même appellation', () => {
  const S = { racks: [{ id: 'a', name: 'A', rows: 3, cols: 4 }, { id: 'b', name: 'B', rows: 3, cols: 4 }], bottles: [
    mk(1, 'a', 0, 0, { appellation: 'Margaux', color: 'rouge' }), mk(2, 'a', 0, 1, { appellation: 'Margaux', color: 'rouge' }),
    mk(3, 'b', 0, 0, { appellation: 'Chablis', color: 'blanc' })] };
  const w = load(S), l = w.suggestSlots({ appellation: 'Margaux', color: 'rouge' }, 1);
  assert.equal(l[0].slots[0].rack, 'a'); assert.equal(l[0].slots[0].row, 0); assert.equal(l[0].slots[0].col, 2);
  assert.match(l[0].why, /Margaux/);
  const c = w.suggestSlots({ appellation: 'Chablis', color: 'blanc' }, 1);
  assert.equal(c[0].slots[0].rack, 'b');
});
test('plusieurs bouteilles : emplacements voisins ; cave pleine : aucune proposition ; sa propre place est exclue', () => {
  const S = { racks: [{ id: 'a', name: 'A', rows: 2, cols: 3 }], bottles: [mk(1, 'a', 0, 0, { color: 'rouge' })] };
  const w = load(S), l = w.suggestSlots({ color: 'rouge' }, 3);
  assert.equal(l[0].slots.length, 3);
  const full = { racks: [{ id: 'a', name: 'A', rows: 1, cols: 1 }], bottles: [mk(1, 'a', 0, 0, {})] };
  assert.equal(load(full).suggestSlots({}, 1).length, 0);
  const own = { racks: [{ id: 'a', name: 'A', rows: 1, cols: 2 }], bottles: [mk(1, 'a', 0, 0, { color: 'rouge' })] };
  const r = load(own).suggestSlots({ id: 1, rack: 'a', row: 0, col: 0, color: 'rouge' }, 1);
  assert.equal(r[0].slots[0].col, 1);
});
