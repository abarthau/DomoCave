/* Vérification de mise à jour : contre un faux serveur GitHub local. */
const test = require('node:test'), assert = require('node:assert/strict'), http = require('node:http');
const { startServer } = require('./helpers');
const pkg = require('../package.json');

test('mise à jour : plus récente, identique, aucune version, panne', async () => {
  let mode = 'newer';
  const gh = http.createServer((req, res) => {
    res.setHeader('content-type', 'application/json');
    if (mode === 'none') { res.statusCode = 404; return res.end('{}'); }
    if (mode === 'limit') { res.statusCode = 403; return res.end('{}'); }
    const v = mode === 'newer' ? '99.1.0' : pkg.version;
    res.end(JSON.stringify({ tag_name: 'v' + v, name: 'DomoCave ' + v, html_url: mode === 'evil' ? 'https://exemple.invalid/x' : 'https://github.com/abarthau/domocave/releases/tag/v' + v, published_at: '2030-01-02T00:00:00Z', body: 'Notes\r\n- une chose' }));
  });
  await new Promise(ok => gh.listen(0, '127.0.0.1', ok));
  const S = await startServer({ UPDATE_URL: `http://127.0.0.1:${gh.address().port}/latest` });
  try {
    let r = await S.call('GET', '/api/update-check?force=1');
    assert.equal(r.status, 200); assert.equal(r.json.newer, true); assert.equal(r.json.latest, '99.1.0'); assert.equal(r.json.current, pkg.version);
    assert.match(r.json.url, /^https:\/\/github\.com\/abarthau\/domocave\//); assert.ok(!r.json.notes.includes('\r'));
    mode = 'same'; r = await S.call('GET', '/api/update-check?force=1');
    assert.equal(r.json.newer, false); assert.equal(r.json.latest, pkg.version);
    mode = 'evil'; r = await S.call('GET', '/api/update-check?force=1');
    assert.match(r.json.url, /^https:\/\/github\.com\/abarthau\/domocave\//, 'un lien hors du dépôt est refusé');
    mode = 'none'; r = await S.call('GET', '/api/update-check?force=1');
    assert.equal(r.json.none, true); assert.equal(r.json.newer, false);
    mode = 'limit'; r = await S.call('GET', '/api/update-check?force=1');
    assert.equal(r.status, 502); assert.match(r.json.error, /limite/);
  } finally { S.stop(); gh.close(); }
});

test('mise à jour : refusée sans mot de passe quand l\'appli est protégée', async () => {
  const S = await startServer({ CAVE_PASSWORD: 'secret-de-test-123' });
  try { assert.equal((await S.call('GET', '/api/update-check')).status, 401); } finally { S.stop(); }
});
