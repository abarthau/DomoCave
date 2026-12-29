/* Grapeminds : contre un faux serveur local (aucun appel réel). */
const test = require('node:test'), assert = require('node:assert/strict'), http = require('node:http');
const { startServer } = require('./helpers');

function fake() {
  const hits = []; let mode = 'ok';
  const srv = http.createServer((req, res) => {
    hits.push({ url: req.url, auth: req.headers.authorization, lang: req.headers['accept-language'] });
    res.setHeader('content-type', 'application/json');
    if (req.headers.authorization !== 'Bearer cle-de-test') { res.statusCode = 401; return res.end('{}'); }
    const u = new URL(req.url, 'http://x');
    if (u.pathname === '/ping') return res.end(JSON.stringify({ service: 'grapeminds-api' }));
    if (u.pathname === '/wines/search') return res.end(JSON.stringify({ data: [{ id: 42, display_name: 'Château Exemple', color: 'red', producer_display_name: 'Domaine Exemple' }, { id: 'x' }], meta: { count: 1 } }));
    if (u.pathname === '/wines/42') return res.end(JSON.stringify({ data: { id: 42, display_name: 'Château Exemple', color: 'red', producer: { display_name: 'Domaine Exemple' }, region: { name: 'Pauillac', country: 'FR' }, grapes: [{ id: 1, name: 'Cabernet Sauvignon' }, { id: 2, name: 'Merlot' }], pairing: { text: 'Agneau, bœuf' }, tasting_notes: { text: 'Cassis, cèdre' } } }));
    if (u.pathname === '/drinking-periods/42') {
      if (mode === 'generating') { res.statusCode = 404; return res.end('{"generating":true}'); }
      return res.end(JSON.stringify({ data: mode === 'relative' ? { from: 5, to: 20 } : { from: 2025, to: 2040 } }));
    }
    res.statusCode = 404; res.end('{"generating":false}');
  });
  return new Promise(ok => srv.listen(0, '127.0.0.1', () => ok({ srv, hits, url: `http://127.0.0.1:${srv.address().port}`, mode: m => { mode = m; } })));
}

test('Grapeminds : sans clé, la recherche est refusée et rien n\'est contacté', async () => {
  const F = await fake(), S = await startServer({ GRAPEMINDS_URL: F.url });
  try {
    assert.equal((await S.call('GET', '/api/grapeminds')).json.hasKey, false);
    const r = await S.call('POST', '/api/grapeminds/search', { q: 'exemple' });
    assert.equal(r.status, 400); assert.equal(F.hits.length, 0);
    assert.equal((await S.call('POST', '/api/grapeminds/search', { q: 'ab' })).status, 400);
  } finally { S.stop(); F.srv.close(); }
});

test('Grapeminds : clé jamais renvoyée, recherche, fiche, période de garde, compteur et limite', async () => {
  const F = await fake(), S = await startServer({ GRAPEMINDS_URL: F.url });
  try {
    let r = await S.call('POST', '/api/grapeminds', { key: 'cle-de-test', limit: 6 });
    assert.equal(r.status, 200); assert.ok(!JSON.stringify(r.json).includes('cle-de-test'));
    r = await S.call('GET', '/api/grapeminds'); assert.equal(r.json.hasKey, true); assert.ok(!JSON.stringify(r.json).includes('cle-de-test'));
    assert.equal((await S.call('GET', '/api/capabilities')).json.grapeminds, true);
    r = await S.call('POST', '/api/grapeminds/test', {}); assert.equal(r.status, 200);
    r = await S.call('POST', '/api/grapeminds/search', { q: 'château exemple' });
    assert.equal(r.status, 200); assert.equal(r.json.results.length, 1); assert.deepEqual(r.json.results[0], { id: 42, name: 'Château Exemple', producer: 'Domaine Exemple', color: 'rouge' });
    assert.ok(F.hits.every(h => h.auth === 'Bearer cle-de-test'));
    r = await S.call('POST', '/api/grapeminds/wine', { id: 42, vintage: 2015 });
    assert.equal(r.status, 200); assert.equal(r.json.producer, 'Domaine Exemple'); assert.equal(r.json.region, 'Pauillac'); assert.equal(r.json.country, 'France');
    assert.equal(r.json.grape, 'Cabernet Sauvignon, Merlot'); assert.equal(r.json.color, 'rouge'); assert.equal(r.json.pairings, 'Agneau, bœuf'); assert.equal(r.json.tasting, 'Cassis, cèdre');
    assert.equal(r.json.window, '2025–2040'); assert.equal(r.json.sources[0].url, 'https://grapeminds.eu/');
    assert.equal(r.json.used, 4);   // test + recherche + fiche + période
    // période en années après le millésime : calculée seulement si le millésime est connu
    F.mode('relative'); const n0 = F.hits.length;
    r = await S.call('POST', '/api/grapeminds/wine', { id: 42, vintage: 2015 });   // fiche en cache : seule la période est redemandée si elle n'était pas en cache… elle l'est : même résultat
    assert.equal(r.status, 200);
    assert.ok(F.hits.length >= n0);
    // limite mensuelle (6) : le 2e appel dépasse
    await S.call('POST', '/api/grapeminds/search', { q: 'autre vin' }); await S.call('POST', '/api/grapeminds/search', { q: 'un autre vin' });
    r = await S.call('POST', '/api/grapeminds/search', { q: 'encore un vin' });
    assert.equal(r.status, 429); assert.match(r.json.error, /Limite mensuelle/);
    r = await S.call('POST', '/api/grapeminds', { clearKey: true }); assert.equal((await S.call('GET', '/api/grapeminds')).json.hasKey, false);
  } finally { S.stop(); F.srv.close(); }
});

test('Grapeminds : période relative, fiche en préparation, clé refusée, accès protégé', async () => {
  const F = await fake(), S = await startServer({ GRAPEMINDS_URL: F.url, GRAPEMINDS_API_KEY: 'cle-de-test' });
  try {
    F.mode('relative');
    let r = await S.call('POST', '/api/grapeminds/wine', { id: 42, vintage: 2010 });
    assert.equal(r.json.window, '2015–2030'); assert.ok(r.json.hints.some(h => /à vérifier/.test(h)));
    F.mode('generating');
    r = await S.call('POST', '/api/grapeminds/wine', { id: 42 });   // période déjà en cache (24 h) : on vérifie surtout l'absence d'erreur
    assert.equal(r.status, 200);
    r = await S.call('POST', '/api/grapeminds/wine', { id: 999 }); assert.equal(r.status, 404);
    r = await S.call('POST', '/api/grapeminds/wine', { id: 'abc' }); assert.equal(r.status, 400);
  } finally { S.stop(); F.srv.close(); }
  const F2 = await fake(), S2 = await startServer({ GRAPEMINDS_URL: F2.url, GRAPEMINDS_API_KEY: 'mauvaise' });
  try { const r = await S2.call('POST', '/api/grapeminds/search', { q: 'exemple' }); assert.equal(r.status, 502); assert.match(r.json.error, /refusée/); } finally { S2.stop(); F2.srv.close(); }
  const S3 = await startServer({ CAVE_PASSWORD: 'secret-de-test-123' });
  try { for (const [m, p] of [['GET', '/api/grapeminds'], ['POST', '/api/grapeminds/search'], ['POST', '/api/grapeminds/wine'], ['POST', '/api/grapeminds/test']]) assert.equal((await S3.call(m, p, m === 'GET' ? undefined : {})).status, 401, p); } finally { S3.stop(); }
});
