/* Sauvegarde puis restauration : on exporte une cave complète depuis un serveur, on la restaure dans un autre, on vérifie que rien ne se perd
   (bouteilles rangées, non affectées, bues, benne à verre, base de codes-barres), y compris pour une sauvegarde d'un format plus ancien. */
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { startServer } = require('./helpers');

const key = b => [b.name, b.vintage, b.status, b.rack, b.row, b.col].join('|');
let A, B, backup;
test.before(async () => { A = await startServer(); B = await startServer(); });
test.after(() => { A.stop(); B.stop(); });

test('cave de départ : rangées, non affectée, bue, supprimée', async () => {
  const mk = (o) => A.call('POST', '/api/bottles', { name: 'Vin', vintage: '2019', color: 'rouge', appellation: 'Margaux', ...o });
  const r1 = await mk({ name: 'Rangée 1', rack: 'r1', row: 0, col: 0 }), r2 = await mk({ name: 'Rangée 2', rack: 'r1', row: 2, col: 3, notes: 'à garder' });
  const un = await mk({ name: 'Sans casier', unassigned: true }), dr = await mk({ name: 'Bue', rack: 'r1', row: 1, col: 1 }), de = await mk({ name: 'Supprimée', rack: 'r1', row: 1, col: 2 });
  for (const x of [r1, r2, un, dr, de]) assert.equal(x.status, 200, x.text);
  assert.equal((await A.call('PUT', '/api/bottles/' + dr.json.id, { status: 'drunk' })).status, 200);
  assert.equal((await A.call('DELETE', '/api/bottles/' + de.json.id)).status, 200);
});

test('export puis restauration complète dans une autre cave', async () => {
  const exp = await A.call('GET', '/api/backup'); assert.equal(exp.status, 200);
  backup = exp.json; assert.equal(backup.app, 'domocave'); assert.ok(Array.isArray(backup.data.bottles));
  const pv = await B.call('POST', '/api/restore', { ...backup, preview: true });
  assert.equal(pv.json.bottles, backup.data.bottles.length, "l'aperçu annonce le bon nombre de bouteilles");
  await B.call('POST', '/api/bottles', { name: 'Avant', unassigned: true });   // la cave de destination a déjà un état (donc un data.json) à protéger
  const r = await B.call('POST', '/api/restore', { ...backup, mode: 'replace' });
  assert.equal(r.status, 200, r.text); assert.equal(r.json.mode, 'replace');
  const a = (await A.call('GET', '/api/state')).json, b = (await B.call('GET', '/api/state')).json;
  assert.deepEqual(b.bottles.map(key).sort(), a.bottles.map(key).sort());
  assert.equal(b.bottles.find(x => x.name === 'Rangée 2').notes, 'à garder');
  assert.equal(b.bottles.find(x => x.name === 'Sans casier').rack, null);
  assert.equal(b.bottles.find(x => x.name === 'Bue').status, 'drunk');
  const bin = (await B.call('GET', '/api/state')).json.trash || [];
  assert.ok(JSON.stringify(bin).includes('Supprimée'), 'la fiche supprimée est restée dans la benne à verre');
});

test("l'état restauré est écrit sur le disque, et l'ancien état est gardé", async () => {
  const saved = JSON.parse(fs.readFileSync(path.join(B.dir, 'data.json'), 'utf8'));
  assert.equal(saved.bottles.length, backup.data.bottles.length);
  assert.ok(fs.existsSync(path.join(B.dir, 'data.json.avant-restauration')), 'copie « avant restauration » présente');
});

test('une sauvegarde plus ancienne (sans benne, sans base de codes, emplacement invalide) se restaure sans erreur', async () => {
  const old = { app: 'domocave', version: 1, data: { racks: [{ id: 'r1', name: 'Casier 1', rows: 2, cols: 2 }], bottles: [
    { id: 'o1', name: 'Ancienne A', vintage: '2015', status: 'in', rack: 'r1', row: 0, col: 0 },
    { id: 'o2', name: 'Ancienne B', status: 'in', rack: 'r1', row: 9, col: 9 },          // hors limites : doit devenir « non affectée »
    { id: 'o3', name: 'Ancienne C', status: 'in', rack: 'r1', row: 0, col: 0 },          // place déjà prise
    { id: 'o4', name: 'Ancienne D', status: 'drunk' }] } };
  const r = await B.call('POST', '/api/restore', { ...old, mode: 'replace' });
  assert.equal(r.status, 200, r.text); assert.equal(r.json.nonAffectees, 2);
  const s = (await B.call('GET', '/api/state')).json, by = n => s.bottles.find(x => x.name === n);
  assert.equal(s.bottles.length, 4); assert.equal(by('Ancienne A').row, 0); assert.equal(by('Ancienne B').rack, null); assert.equal(by('Ancienne C').rack, null);
  for (const u of ['/api/state', '/api/backup', '/api/backups']) assert.ok((await B.call('GET', u)).status < 500, u + ' ne doit pas planter après une restauration ancienne');
  assert.equal((await B.call('POST', '/api/bottles', { name: 'Nouvelle', rack: 'r1', row: 1, col: 1 })).status, 200, 'on peut encore ajouter une bouteille');
  const del = await B.call('POST', '/api/bottles', { name: 'À supprimer', unassigned: true });
  assert.equal((await B.call('DELETE', '/api/bottles/' + del.json.id)).status, 200, 'la suppression (benne) fonctionne après une restauration sans benne');
});

test('fusion : rien n\'est écrasé, les doublons et les places prises sont ignorés', async () => {
  const before = (await B.call('GET', '/api/state')).json.bottles.length;
  const inc = { racks: [{ id: 'r1', name: 'Casier 1', rows: 2, cols: 2 }], bottles: [
    { id: 'o1', name: 'Doublon', status: 'in', rack: 'r1', row: 0, col: 0 },               // même id : ignoré
    { id: 'n1', name: 'Place prise', status: 'in', rack: 'r1', row: 0, col: 0 },           // place occupée : ignoré
    { id: 'n2', name: 'Fusionnée', status: 'in', rack: null }] };
  const r = await B.call('POST', '/api/restore', { data: inc, mode: 'merge' });
  assert.equal(r.status, 200); assert.equal(r.json.bottles, 1); assert.equal(r.json.skipped, 1);
  const s = (await B.call('GET', '/api/state')).json;
  assert.equal(s.bottles.length, before + 1); assert.equal(s.bottles.find(x => x.id === 'o1').name, 'Ancienne A');
});

test('fichier invalide refusé, la cave reste intacte', async () => {
  const before = (await B.call('GET', '/api/state')).json.bottles.length;
  assert.equal((await B.call('POST', '/api/restore', { data: { foo: 1 } })).status, 400);
  assert.equal((await B.call('POST', '/api/restore', { data: { racks: [], bottles: 'non' } })).status, 400);
  assert.equal((await B.call('GET', '/api/state')).json.bottles.length, before);
});

test('un fichier brut (la cave sans enveloppe « app / version / data ») est aussi accepté', async () => {
  const raw = { racks: [{ id: 'r1', name: 'Casier 1', rows: 2, cols: 2 }], bottles: [{ id: 'x1', name: 'Brut', status: 'in', rack: 'r1', row: 1, col: 1 }] };
  const r = await B.call('POST', '/api/restore', { ...raw, mode: 'replace' });
  assert.equal(r.status, 200, r.text); assert.equal((await B.call('GET', '/api/state')).json.bottles[0].name, 'Brut');
});
