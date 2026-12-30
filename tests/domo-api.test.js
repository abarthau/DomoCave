/* API domotique : déclencher une sauvegarde, lire la dernière, notification de fin (Home Assistant / Jeedom), indicateur de mise à jour.
   Tout se passe contre de faux serveurs locaux (aucun vrai Home Assistant ni Jeedom n'a servi à ces tests). */
const test = require('node:test'), assert = require('node:assert/strict'), http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { startServer } = require('./helpers');
const pkg = require('../package.json');
const HAT = 'abcdefghijklmnopqrstuvwxyz0123456789';

const fake = handler => new Promise(ok => { const calls = [], srv = http.createServer((req, res) => { let b = ''; req.on('data', d => b += d); req.on('end', () => { calls.push({ method: req.method, url: req.url, headers: req.headers, body: b }); handler(req, res, b); }); }); srv.listen(0, '127.0.0.1', () => ok({ srv, calls, url: 'http://127.0.0.1:' + srv.address().port })); });
const json = (res, o, code = 200) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
const auth = t => ({ Authorization: 'Bearer ' + t });

test('API domotique : jeton, sauvegarde, état, notification Home Assistant, indicateur de mise à jour', async () => {
  let newer = true;
  const gh = await fake((req, res) => { const v = newer ? '99.1.0' : pkg.version; json(res, { tag_name: 'v' + v, name: 'v' + v, html_url: 'https://github.com/abarthau/domocave/releases/tag/v' + v, published_at: '2026-12-01T00:00:00Z', body: '' }); });
  const ha = await fake((req, res) => { if (req.headers.authorization !== 'Bearer ' + HAT) return json(res, {}, 401); json(res, { message: 'ok' }); });
  const S = await startServer({ UPDATE_URL: gh.url + '/latest', CAVE_PASSWORD: 'motdepasse-solide-123' });
  const basic = { Authorization: 'Basic ' + Buffer.from(':motdepasse-solide-123').toString('base64') };
  try {
    // sans jeton défini : l'API est fermée
    let r = await S.call('GET', '/api/domo/status'); assert.equal(r.status, 403);
    r = await S.call('POST', '/api/domo/backup'); assert.equal(r.status, 403);
    // réglages : protégés par le mot de passe
    assert.equal((await S.call('GET', '/api/domo-cfg')).status, 401);
    r = await S.call('POST', '/api/domo-cfg', { token: 'new' }, basic); assert.equal(r.status, 200); const T = r.json.token; assert.match(T, /^[0-9a-f]{36}$/);
    // jeton : en-tête Bearer, X-DomoCave-Token ou ?t=
    assert.equal((await S.call('GET', '/api/domo/status?update=0', undefined, auth('faux'))).status, 401);
    assert.equal((await S.call('GET', '/api/domo/status?update=0')).status, 401);
    for (const [u, h] of [['/api/domo/status', auth(T)], ['/api/domo/status', { 'X-DomoCave-Token': T }], ['/api/domo/status?t=' + T, {}]]) assert.equal((await S.call('GET', u, undefined, h)).status, 200);
    // l'API domotique ne donne pas accès au reste de l'application
    assert.equal((await S.call('GET', '/api/state', undefined, auth(T))).status, 401);
    // état avant toute sauvegarde + indicateur de mise à jour
    r = await S.call('GET', '/api/domo/status', undefined, auth(T));
    assert.equal(r.json.app, 'domocave'); assert.equal(r.json.version, pkg.version); assert.ok(r.json.backup.last, 'la sauvegarde quotidienne faite au démarrage compte'); assert.match(r.json.backup.lastFile, /quotidienne/); assert.equal(r.json.backup.running, false);
    assert.equal(r.json.update.available, true); assert.equal(r.json.update.latest, '99.1.0'); assert.equal(r.json.update.current, pkg.version);
    newer = false; r = await S.call('GET', '/api/domo/status?update=1', undefined, auth(T)); assert.equal(r.json.update.available, true, 'résultat de GitHub gardé 10 min en mémoire');
    r = await S.call('GET', '/api/domo/status?update=0', undefined, auth(T)); assert.equal(r.json.update, null);
    // domotique : Home Assistant
    r = await S.call('POST', '/api/jeedom', { provider: 'ha', haUrl: ha.url, haToken: HAT, tempEnt: 'sensor.cave_t' }, basic); assert.equal(r.status, 200);
    r = await S.call('POST', '/api/domo-cfg/test', {}, basic); assert.equal(r.json.ok, true);
    assert.ok(ha.calls.some(c => c.url === '/api/events/domocave_backup' && JSON.parse(c.body).test === true));
    ha.calls.length = 0;
    // déclenchement avec attente
    r = await S.call('POST', '/api/domo/backup?wait=1', undefined, auth(T));
    assert.equal(r.status, 200); assert.equal(r.json.ok, true); assert.match(r.json.file, /^domocave-domotique-.*\.json$/);
    assert.ok(fs.existsSync(path.join(S.dir, 'sauvegardes', r.json.file)), 'le fichier de sauvegarde existe');
    const ev = ha.calls.find(c => c.url === '/api/events/domocave_backup'); assert.ok(ev, 'événement envoyé à Home Assistant');
    const evd = JSON.parse(ev.body); assert.equal(evd.ok, true); assert.equal(evd.kind, 'domotique'); assert.equal(evd.file, r.json.file);
    const st = ha.calls.find(c => c.url === '/api/states/sensor.domocave_last_backup'); assert.ok(st); assert.equal(JSON.parse(st.body).attributes.device_class, 'timestamp');
    const up = ha.calls.find(c => c.url === '/api/states/binary_sensor.domocave_update'); assert.ok(up); assert.equal(JSON.parse(up.body).state, 'on');
    // la date de dernière sauvegarde est lisible
    r = await S.call('GET', '/api/domo/status?update=0', undefined, auth(T));
    assert.ok(r.json.backup.last && Math.abs(Date.now() - Date.parse(r.json.backup.last)) < 60e3); assert.ok(r.json.backup.lastTs > 1e9); assert.ok(r.json.backup.ageHours < 0.1);
    assert.equal(r.json.backup.lastRun.ok, true); assert.match(r.json.backup.lastFile, /domotique/);
    // pas deux sauvegardes à la suite (boucle de scénario)
    r = await S.call('POST', '/api/domo/backup', undefined, auth(T)); assert.equal(r.status, 429);
    // les notifications peuvent être coupées
    await S.call('POST', '/api/domo-cfg', { notify: false }, basic); ha.calls.length = 0;
    assert.equal((await S.call('POST', '/api/domo-cfg/test', {}, basic)).status, 200);
    // le jeton n'apparaît ni dans le journal ni dans une sauvegarde de la cave
    const logs = await S.call('GET', '/api/logs', undefined, basic); assert.ok(!logs.text.includes(T), 'jeton absent du journal');
    const bk = await S.call('GET', '/api/backup', undefined, basic); assert.ok(!bk.text.includes(T), 'jeton absent des sauvegardes');
    // retirer le jeton referme l'API
    await S.call('POST', '/api/domo-cfg', { token: '' }, basic);
    assert.equal((await S.call('GET', '/api/domo/status', undefined, auth(T))).status, 403);
  } finally { S.stop(); gh.srv.close(); ha.srv.close(); }
});

test('API domotique : notification Jeedom (commandes virtuelles) et réglages invalides', async () => {
  const jee = await fake((req, res, body) => { res.writeHead(200, { 'content-type': 'text/plain' }); res.end(''); });
  const gh = await fake((req, res) => json(res, { tag_name: 'v99.1.0', name: 'v99.1.0', html_url: 'https://github.com/abarthau/domocave/releases/tag/v99.1.0', published_at: '2026-12-01T00:00:00Z', body: '' }));
  const S = await startServer({ UPDATE_URL: gh.url + '/latest' });
  try {
    let r = await S.call('POST', '/api/domo-cfg', { token: 'new' }); const T = r.json.token;
    assert.equal((await S.call('POST', '/api/domo-cfg', { haEvent: 'Pas Valable!' })).status, 400);
    r = await S.call('POST', '/api/domo-cfg', { jeeLastId: '12a', jeeDoneId: '13', jeeUpdateId: '14' }); assert.equal(r.json.jeeLastId, '12');
    await S.call('POST', '/api/jeedom', { provider: 'jeedom', url: jee.url, apikey: 'CLE-JEEDOM-SECRETE', tempId: '1' });
    r = await S.call('POST', '/api/domo/backup?wait=1', undefined, auth(T)); assert.equal(r.json.ok, true);
    const got = jee.calls.map(c => Object.fromEntries(new URLSearchParams(c.body))).filter(p => p.type === 'virtual');
    const byId = Object.fromEntries(got.map(p => [p.id, p.value]));
    assert.match(byId['12'], /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/, 'date de dernière sauvegarde');
    assert.match(byId['13'], /^OK \d{4}-/, 'sauvegarde terminée'); assert.equal(byId['14'], '1', 'mise à jour disponible');
    assert.ok(got.every(p => p.apikey === 'CLE-JEEDOM-SECRETE'));
    // mode asynchrone : réponse immédiate 202
    await new Promise(ok => setTimeout(ok, 100));
    r = await S.call('GET', '/api/domo-cfg'); assert.equal(r.json.last.kind, 'domotique');
  } finally { S.stop(); gh.srv.close(); jee.srv.close(); }
});

test('API domotique : trop de jetons faux bloquent temporairement l\'adresse', async () => {
  const S = await startServer();
  try {
    const T = (await S.call('POST', '/api/domo-cfg', { token: 'new' })).json.token;
    let last = 0; for (let i = 0; i < 6; i++) last = (await S.call('GET', '/api/domo/status?update=0', undefined, auth('faux' + i))).status;
    assert.equal(last, 429);
    assert.equal((await S.call('GET', '/api/domo/status?update=0', undefined, auth(T))).status, 429, 'même avec le bon jeton pendant le blocage');
  } finally { S.stop(); }
});

test('API domotique : statistiques de la cave (sans prix par défaut, valeur sur option)', async () => {
  const S = await startServer({ UPDATE_URL: 'http://127.0.0.1:9/none' });
  try {
    const T = (await S.call('POST', '/api/domo-cfg', { token: 'new' })).json.token, yr = new Date().getFullYear();
    const rack = (await S.call('POST', '/api/racks', { name: 'Cave 1', rows: 2, cols: 3 })).json;
    const add = o => S.call('POST', '/api/bottles', { barcode: '3760000000001', notes: 'NOTE-PRIVEE', ...o });
    await add({ name: 'A', vintage: '2015', color: 'rouge', region: 'Bordeaux', country: 'France', producer: 'Dom A', price: '30 €', window: `${yr - 1}-${yr + 5}`, rack: rack.id, row: 0, col: 0 });
    await add({ name: 'B', vintage: '2020', color: 'blanc', region: 'Loire', country: 'France', window: `${yr - 3}-${yr}`, price: '20 €', rack: rack.id, row: 0, col: 1 });
    await add({ name: 'C', vintage: '2010', color: 'rosé', region: 'Bordeaux', rack: null });
    const d = (await add({ name: 'D', color: 'rouge', rack: null })).json; await S.call('PUT', '/api/bottles/' + d.id, { status: 'drunk' });
    assert.equal((await S.call('GET', '/api/domo/stats')).status, 401);
    let r = await S.call('GET', '/api/domo/stats', undefined, auth(T)); assert.equal(r.status, 200);
    const j = r.json;
    assert.equal(j.total, 3); assert.equal(j.colors.rouge, 1); assert.equal(j.colors.blanc, 1); assert.equal(j.colors.rose, 1);
    const allSlots = (await S.call('GET', '/api/state')).json.racks.reduce((t, k) => t + k.rows * k.cols, 0);
    assert.equal(j.unplaced, 1); assert.equal(j.slots, allSlots); assert.equal(j.fillPct, Math.round(2 / allSlots * 100)); assert.equal(j.drunkTotal, 1); assert.equal(j.drunk30, 1); assert.equal(j.added30, 3);
    assert.equal(j.toDrink, 2); assert.equal(j.urgent, 1); assert.equal(j.vintage.oldest, 2010); assert.equal(j.vintage.newest, 2020);
    assert.deepEqual(j.regions[0], { name: 'Bordeaux', count: 2 }); assert.equal(j.countries[0].name, 'France');
    assert.deepEqual(j.racks.find(k => k.name === 'Cave 1'), { name: 'Cave 1', bottles: 2, slots: 6 });
    assert.equal(j.value, undefined, 'pas de valeur sans option');
    assert.ok(!r.text.includes('NOTE-PRIVEE') && !r.text.includes('3760000000001') && !/price|prix/i.test(r.text.replace(/"priced"/g, '')), 'ni notes, ni code-barres, ni prix');
    // valeur estimée : uniquement si l'option est cochée
    await S.call('POST', '/api/domo-cfg', { statsValue: true });
    r = await S.call('GET', '/api/domo/stats', undefined, auth(T));
    assert.deepEqual(r.json.value, { estimated: 50, priced: 2, withoutPrice: 1, average: 25, currency: 'EUR' });
  } finally { S.stop(); }
});
