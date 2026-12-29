/* Mistral AI : contre un faux serveur local (aucun appel réel). Vérifie ce que DomoCave envoie et comment il lit la réponse ;
   le format de réponse est celui décrit par la documentation de l'API Conversations de Mistral, non vérifié avec un vrai compte. */
const test = require('node:test'), assert = require('node:assert/strict'), http = require('node:http');
const { startServer } = require('./helpers');

function fake() {
  const hits = [];
  const srv = http.createServer((req, res) => {
    let b = ''; req.on('data', c => b += c); req.on('end', () => {
      hits.push({ url: req.url, auth: req.headers.authorization, body: b ? JSON.parse(b) : null });
      res.setHeader('content-type', 'application/json');
      if (req.headers.authorization !== 'Bearer cle-mistral-test') { res.statusCode = 401; return res.end('{"message":"Unauthorized"}'); }
      if (req.url === '/v1/chat/completions') return res.end(JSON.stringify({ choices: [{ message: { content: 'OK' } }] }));
      if (req.url === '/v1/conversations') return res.end(JSON.stringify({ object: 'conversation.response', outputs: [
        { type: 'tool.execution', name: 'web_search' },
        { type: 'message.output', role: 'assistant', content: [
          { type: 'text', text: '{"producer":"Domaine Exemple","appellation":"Margaux","region":"Bordeaux","country":"France","grape":"Cabernet Sauvignon, Merlot","price":"45","priceMin":"35","priceMax":"60"}' },
          { type: 'tool_reference', tool: 'web_search', title: 'Page du domaine', url: 'https://exemple.test/domaine', source: 'brave' }] }] }));
      res.statusCode = 404; res.end('{}');
    });
  });
  return new Promise(ok => srv.listen(0, '127.0.0.1', () => ok({ srv, hits, url: `http://127.0.0.1:${srv.address().port}` })));
}

test('Mistral : test de connexion, recherche web, sources, et la clé ne ressort jamais', async () => {
  const F = await fake(), S = await startServer({ MISTRAL_API_KEY: 'cle-mistral-test', MISTRAL_URL: F.url });
  try {
    const ai = (await S.call('GET', '/api/ai')).json;
    assert.equal(ai.mistral.hasKey, true); assert.equal(ai.mistral.source, 'env'); assert.equal(ai.effective, 'mistral');
    assert.ok(!JSON.stringify(ai).includes('cle-mistral-test'), 'la clé ne doit jamais être renvoyée');
    const t = await S.call('POST', '/api/ai/test', { which: 'mistral' });
    assert.equal(t.status, 200, t.text); assert.equal(t.json.model, 'mistral-medium-latest');
    const r = await S.call('POST', '/api/wine/research', { name: 'Château Exemple', vintage: '2018' });
    assert.equal(r.status, 200, r.text); assert.equal(r.json.appellation || (r.json.fields || {}).appellation, 'Margaux');
    assert.match(JSON.stringify(r.json), /exemple\.test\/domaine/, 'les sources de recherche sont reprises');
    const h = F.hits.find(x => x.url === '/v1/conversations');
    assert.deepEqual(h.body.tools, [{ type: 'web_search' }]); assert.equal(h.body.store, false); assert.match(h.body.inputs[0].content, /Château Exemple/);
    assert.ok(!(await S.call('GET', '/api/logs/download')).text.includes('cle-mistral-test'), 'la clé ne doit pas apparaître dans le journal');
  } finally { S.stop(); F.srv.close(); }
});

test('Mistral : clé enregistrée dans l\'appli, mauvaise clé refusée, choix du fournisseur', async () => {
  const F = await fake(), S = await startServer({ MISTRAL_URL: F.url });
  try {
    assert.equal((await S.call('GET', '/api/ai')).json.effective, '');
    assert.equal((await S.call('POST', '/api/ai/test', { which: 'mistral' })).status, 400, 'sans clé : refusé, rien n\'est contacté');
    assert.equal(F.hits.length, 0);
    await S.call('POST', '/api/ai', { mistralKey: 'mauvaise', provider: 'mistral' });
    const bad = await S.call('POST', '/api/ai/test', { which: 'mistral' }); assert.equal(bad.status, 502); assert.match(bad.json.error, /Unauthorized|refus/);
    await S.call('POST', '/api/ai', { mistralKey: 'cle-mistral-test', mistralModel: 'mistral-small-latest' });
    const ok = await S.call('POST', '/api/ai/test', { which: 'mistral' }); assert.equal(ok.status, 200); assert.equal(ok.json.model, 'mistral-small-latest');
    const g = (await S.call('GET', '/api/ai')).json; assert.equal(g.mistral.source, 'app'); assert.equal(g.effective, 'mistral'); assert.ok(!JSON.stringify(g).includes('cle-mistral-test'));
    await S.call('POST', '/api/ai', { provider: 'none' }); assert.equal((await S.call('GET', '/api/ai')).json.effective, '');
    await S.call('POST', '/api/ai', { provider: 'auto', clearMistralKey: true }); assert.equal((await S.call('GET', '/api/ai')).json.mistral.hasKey, false);
  } finally { S.stop(); F.srv.close(); }
});
