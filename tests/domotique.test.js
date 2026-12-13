/* Test des intégrations Home Assistant et Jeedom (capteurs, éclairage, clim / chauffage) contre de faux serveurs locaux. */
const test = require('node:test'), assert = require('node:assert/strict'), http = require('node:http');
const { startServer } = require('./helpers');
const TOKEN = 'abcdefghijklmnopqrstuvwxyz0123456789';

const fake = handler => new Promise(ok => { const calls = [], srv = http.createServer((req, res) => { let b = ''; req.on('data', d => b += d); req.on('end', () => { calls.push({ method: req.method, url: req.url, auth: req.headers.authorization, body: b }); handler(req, res, b, calls); }); }).listen(0, '127.0.0.1', () => ok({ srv, calls, url: 'http://127.0.0.1:' + srv.address().port })); });
const json = (res, o, code = 200) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };

test('Home Assistant : capteurs, éclairage, clim / chauffage', async () => {
  const light = { state: 'off' }, clim = { state: 'off', attributes: { temperature: 12, current_temperature: 13.5, hvac_modes: ['off', 'cool', 'heat'], min_temp: 7, max_temp: 30 } };
  const ha = await fake((req, res, body) => {
    if (req.headers.authorization !== 'Bearer ' + TOKEN) return json(res, { message: 'no' }, 401);
    const u = req.url;
    if (u === '/api/states/sensor.cave_t') return json(res, { state: '12.4' });
    if (u === '/api/states/sensor.cave_h') return json(res, { state: '71' });
    if (u === '/api/states/sensor.absent') return json(res, {}, 404);
    if (u === '/api/states/light.cave') return json(res, light);
    if (u === '/api/states/climate.cave') return json(res, clim);
    if (u === '/api/services/homeassistant/turn_on') { light.state = 'on'; return json(res, []); }
    if (u === '/api/services/homeassistant/turn_off') { light.state = 'off'; return json(res, []); }
    if (u === '/api/services/climate/set_hvac_mode') { clim.state = JSON.parse(body).hvac_mode; return json(res, []); }
    if (u === '/api/services/climate/set_temperature') { clim.attributes.temperature = JSON.parse(body).temperature; return json(res, []); }
    if (u.startsWith('/api/history/period/')) return json(res, [[{ state: '12', last_changed: new Date(Date.now() - 3 * 3600e3).toISOString() }, { state: '13', last_changed: new Date(Date.now() - 2 * 3600e3).toISOString() }]]);
    json(res, {}, 404);
  });
  const S = await startServer();
  try {
    assert.equal((await S.call('POST', '/api/jeedom', { provider: 'x' })).status, 400);
    assert.equal((await S.call('POST', '/api/jeedom', { provider: 'ha', tempEnt: 'pas une entité' })).status, 400);
    const c = await S.call('POST', '/api/jeedom', { provider: 'ha', haUrl: ha.url, haToken: TOKEN, tempEnt: 'sensor.cave_t', humEnt: 'sensor.cave_h', lightEnt: 'light.cave', hvacEnt: 'climate.cave', lightAutoMin: 0 });
    assert.equal(c.status, 200); assert.equal(c.json.hasToken, true); assert.equal(c.json.haToken, undefined);
    assert.ok(!JSON.stringify((await S.call('GET', '/api/jeedom')).json).includes(TOKEN), 'le jeton ne doit jamais être renvoyé');
    const t = (await S.call('POST', '/api/jeedom/test', {})).json; assert.deepEqual([t.temp, t.hum, t.errors.length], [12.4, 71, 0]);
    const r = (await S.call('POST', '/api/jeedom/refresh', {})); assert.equal(r.json.temp, 12.4);
    const imp = (await S.call('POST', '/api/jeedom/import', { days: 1 })); assert.equal(imp.status, 200); assert.ok(imp.json.hours >= 1);
    let v = (await S.call('GET', '/api/cave/control')).json;
    assert.equal(v.light.state, 'off'); assert.equal(v.hvac.mode, 'off'); assert.equal(v.hvac.setpoint, 12); assert.deepEqual(v.hvac.modes, ['off', 'cool', 'heat']); assert.equal(v.hvac.max, 25);
    v = (await S.call('POST', '/api/cave/light', { action: 'on' })).json; assert.equal(v.light.state, 'on');
    v = (await S.call('POST', '/api/cave/light', { action: 'off' })).json; assert.equal(v.light.state, 'off');
    assert.equal((await S.call('POST', '/api/cave/light', { action: 'toggle' })).status, 400);
    v = (await S.call('POST', '/api/cave/hvac', { mode: 'cool', setpoint: 11.5 })).json; assert.equal(v.hvac.mode, 'cool'); assert.equal(v.hvac.setpoint, 11.5);
    assert.equal((await S.call('POST', '/api/cave/hvac', { setpoint: 40 })).status, 502);
    assert.equal((await S.call('POST', '/api/cave/hvac', { mode: 'rm -rf' })).status, 502);
    assert.equal((await S.call('POST', '/api/cave/hvac', {})).status, 502);
    assert.ok(ha.calls.every(x => x.auth === 'Bearer ' + TOKEN));
    // jeton refusé
    await S.call('POST', '/api/jeedom', { haToken: 'zzzzzzzzzzzzzzzzzzzzzzzzzzzz' });
    const bad = (await S.call('POST', '/api/jeedom/test', {})).json; assert.match(bad.errors[0], /jeton refusé/);
    // sans accès : les commandes exigent l'authentification comme le reste
  } finally { S.stop(); ha.srv.close(); }
});

test('Jeedom : commandes d\'éclairage et de clim par identifiant', async () => {
  const seen = [];
  const jee = await fake((req, res, body) => {
    const j = JSON.parse(body || '{}'); seen.push(j);
    if (j.params.apikey !== 'cle') return json(res, { jsonrpc: '2.0', error: { message: 'Clé API invalide' } });
    const id = j.params.id; json(res, { jsonrpc: '2.0', id: j.id, result: id === 11 ? 1 : id === 22 ? 12.5 : id === 1 ? 12.1 : id === 2 ? 70 : true });
  });
  const S = await startServer();
  try {
    await S.call('POST', '/api/jeedom', { provider: 'jeedom', url: jee.url, apikey: 'cle', tempId: '1', humId: '2', lightOnId: '10', lightOffId: '12', lightStateId: '11', hvacOnId: '20', hvacOffId: '21', hvacSetId: '23', hvacStateId: '22' });
    const t = (await S.call('POST', '/api/jeedom/test', {})).json; assert.deepEqual([t.temp, t.hum], [12.1, 70]);
    let v = (await S.call('GET', '/api/cave/control')).json; assert.equal(v.light.state, 'on'); assert.equal(v.hvac.setpoint, 12.5); assert.equal(v.hvac.canSetpoint, true);
    seen.length = 0;
    await S.call('POST', '/api/cave/light', { action: 'on' }); await S.call('POST', '/api/cave/light', { action: 'off' });
    await S.call('POST', '/api/cave/hvac', { mode: 'on' }); await S.call('POST', '/api/cave/hvac', { mode: 'off' }); await S.call('POST', '/api/cave/hvac', { setpoint: 13 });
    const ids = seen.filter(x => x.method === 'cmd::execCmd').map(x => x.params.id);
    assert.ok(ids.includes(10) && ids.includes(12) && ids.includes(20) && ids.includes(21) && ids.includes(23));
    assert.deepEqual(seen.find(x => x.params.id === 23 && x.params.options).params.options, { slider: 13 });
    assert.equal((await S.call('POST', '/api/cave/hvac', { setpoint: 3 })).status, 502);
    // non configuré
    await S.call('POST', '/api/jeedom', { lightOnId: '', hvacOnId: '', hvacOffId: '', hvacSetId: '' });
    assert.equal((await S.call('POST', '/api/cave/light', { action: 'on' })).status, 502);
  } finally { S.stop(); jee.srv.close(); }
});

test('les commandes de la cave exigent la connexion', async () => {
  const S = await startServer({ CAVE_PASSWORD: 'secret-test' });
  try {
    for (const [m, u, b] of [['GET', '/api/cave/control'], ['POST', '/api/cave/light', { action: 'on' }], ['POST', '/api/cave/hvac', { mode: 'off' }]]) {
      const r = await S.call(m, u, b); assert.ok([401, 403, 302].includes(r.status), `${u} → ${r.status}`);
    }
  } finally { S.stop(); }
});
