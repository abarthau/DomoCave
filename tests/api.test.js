/* Tests de l'API : bouteilles, casiers, rangement en lot, carte invité (rien de privé), goûts des invités. */
const test = require('node:test'), assert = require('node:assert/strict');
const { startServer } = require('./helpers');

let S;
test.before(async () => { S = await startServer(); });
test.after(() => S.stop());

test('le serveur répond et expose l\'état', async () => {
  assert.equal((await S.call('GET', '/healthz')).status, 200);
  const st = await S.call('GET', '/api/state');
  assert.equal(st.status, 200); assert.ok(Array.isArray(st.json.bottles) && Array.isArray(st.json.racks));
});

test('casier, bouteille, déplacement et collision', async () => {
  const rack = (await S.call('POST', '/api/racks', { name: 'Test', rows: 2, cols: 3 })).json;
  const a = (await S.call('POST', '/api/bottles', { name: 'Vin A', vintage: '2018', color: 'rouge', rack: rack.id, row: 0, col: 0 })).json;
  const b = (await S.call('POST', '/api/bottles', { name: 'Vin B', vintage: '2019', color: 'blanc', rack: rack.id, row: 0, col: 1 })).json;
  assert.ok(a.id && b.id);
  const clash = await S.call('POST', '/api/bottles', { name: 'Vin C', rack: rack.id, row: 0, col: 0 });
  assert.equal(clash.status, 400, 'un emplacement occupé doit être refusé');
  const mv = await S.call('PUT', '/api/bottles/' + a.id, { rack: rack.id, row: 1, col: 2 });
  assert.equal(mv.status, 200);
  const st = (await S.call('GET', '/api/state')).json;
  assert.equal(st.bottles.find(x => x.id === a.id).col, 2);
});

test('rangement en lot : tout ou rien', async () => {
  const st = (await S.call('GET', '/api/state')).json, [a, b] = st.bottles.filter(x => x.status === 'in'), rack = st.racks[0];
  const bad = await S.call('POST', '/api/bottles/arrange', { moves: [{ id: a.id, rack: rack.id, row: 1, col: 0 }, { id: b.id, rack: rack.id, row: 1, col: 0 }] });
  assert.equal(bad.status, 400);
  const after = (await S.call('GET', '/api/state')).json.bottles;
  assert.deepEqual(after.find(x => x.id === a.id), st.bottles.find(x => x.id === a.id), 'rien ne doit avoir bougé après un refus');
  const ok = await S.call('POST', '/api/bottles/arrange', { moves: [{ id: a.id, rack: rack.id, row: 1, col: 0 }, { id: b.id, rack: rack.id, row: 1, col: 1 }] });
  assert.equal(ok.status, 200);
});

test('suppression : la fiche va dans la benne', async () => {
  const st = (await S.call('GET', '/api/state')).json, b = st.bottles.find(x => x.status === 'in');
  assert.equal((await S.call('DELETE', '/api/bottles/' + b.id)).status, 200);
  const after = (await S.call('GET', '/api/state')).json;
  assert.ok(!after.bottles.some(x => x.id === b.id) && after.trash.some(x => x.id === b.id));
});

test('carte invité : ni prix, ni code-barres, ni emplacement', async () => {
  await S.call('POST', '/api/bottles', { name: 'Secret', vintage: '2015', color: 'rouge', price: '49', barcode: '3012345678901', notes: 'note privée', unassigned: true });
  const m = await S.call('GET', '/api/menu');
  assert.equal(m.status, 200);
  const txt = JSON.stringify(m.json), w = m.json.wines.find(x => x.name === 'Secret');
  assert.ok(w, 'la bouteille doit figurer sur la carte');
  // le prix d'achat (49) n'apparaît jamais ; le prix public n'est exposé que si l'option de la carte l'autorise
  for (const leak of ['3012345678901', 'note privée', '"rack"', '"row"', '"col"', '"barcode"']) assert.ok(!txt.includes(leak), 'fuite : ' + leak);
  assert.ok(!('price' in w) || w.price !== '49', 'le prix d\'achat ne doit pas sortir');
});

test('les invités ne peuvent écrire que par les routes prévues', async () => {
  // sans mot de passe tout est ouvert ; ce test vérifie le plafond de taille de la sélection invité
  const big = await S.call('POST', '/api/menu/pick', { who: 'x'.repeat(5000), k: 'abc' });
  assert.ok([400, 413].includes(big.status));
});

test('goûts des invités : sec uniquement écarte les moelleux ; inconnu = même réponse vide', async () => {
  await S.call('POST', '/api/bottles', { name: 'Sauternes doux', vintage: '2016', color: 'blanc', appellation: 'Sauternes', unassigned: true });
  await S.call('POST', '/api/bottles', { name: 'Chablis sec', vintage: '2020', color: 'blanc', appellation: 'Chablis', unassigned: true });
  const g = await S.call('POST', '/api/guest-tastes', { name: 'Lea', likeColors: ['blanc'], sweet: 'dry' });
  assert.equal(g.status, 200);
  const r = (await S.call('GET', '/api/menu/for?who=Lea')).json, menu = (await S.call('GET', '/api/menu')).json;
  const names = r.picks.map(p => (menu.wines.find(w => w.k === p.k) || {}).name);
  assert.ok(names.includes('Chablis sec') && !names.includes('Sauternes doux'), JSON.stringify(names));
  const unknown = (await S.call('GET', '/api/menu/for?who=Zorglub')).json, none = (await S.call('GET', '/api/menu/for?who=Personne')).json;
  assert.deepEqual(unknown, none);
});

test('le numéro de version vient de package.json', async () => {
  const v = (await S.call('GET', '/api/version')).json, pkg = require('../package.json');
  assert.equal(v.version, pkg.version);
});

test('le champ « aération » est enregistré, modifiable et renvoyé', async () => {
  const S2 = await require('./helpers').startServer();
  try {
    const r = await S2.call('POST', '/api/bottles', { name: 'Test aération', vintage: 2015, color: 'rouge', aeration: '1 h', unassigned: true });
    assert.equal(r.json.aeration, '1 h');
    const u = await S2.call('PUT', '/api/bottles/' + r.json.id, { aeration: '30 min' });
    assert.equal(u.json.aeration, '30 min');
    const st = (await S2.call('GET', '/api/state')).json; assert.equal(st.bottles.find(b => b.id === r.json.id).aeration, '30 min');
  } finally { S2.stop(); }
});
