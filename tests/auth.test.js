/* Tests de la connexion : redirection, refus, session par cookie, déconnexion, Basic pour les scripts. */
const test = require('node:test'), assert = require('node:assert/strict');
const { startServer } = require('./helpers');

let S;
test.before(async () => { S = await startServer({ CAVE_PASSWORD: 'secret123' }); });
test.after(() => S.stop());

test('sans identifiants : page → redirection vers la connexion, API → 401', async () => {
  const page = await S.call('GET', '/', undefined, { Accept: 'text/html' });
  assert.equal(page.status, 302); assert.match(page.headers.get('location'), /^\/login\.html/);
  assert.equal((await S.call('GET', '/api/state')).status, 401);
  assert.equal((await S.call('GET', '/login.html')).status, 200, 'la page de connexion est publique');
});

test('mauvais mot de passe refusé, bon mot de passe → cookie de session', async () => {
  assert.equal((await S.call('POST', '/api/login', { password: 'non' })).status, 403);
  const ok = await S.call('POST', '/api/login', { password: 'secret123', remember: true });
  assert.equal(ok.status, 200);
  const ck = ok.headers.get('set-cookie'); assert.match(ck, /cave_sid=[a-f0-9]{64}/); assert.match(ck, /HttpOnly/); assert.match(ck, /SameSite=Lax/);
  const cookie = ck.split(';')[0];
  assert.equal((await S.call('GET', '/api/state', undefined, { Cookie: cookie })).status, 200);
  assert.equal((await S.call('POST', '/api/logout', {}, { Cookie: cookie })).status, 200);
  assert.equal((await S.call('GET', '/api/state', undefined, { Cookie: cookie })).status, 401, 'la session doit être fermée');
});

test('HTTP Basic accepté pour les scripts', async () => {
  const h = { Authorization: 'Basic ' + Buffer.from('x:secret123').toString('base64') };
  assert.equal((await S.call('GET', '/api/state', undefined, h)).status, 200);
});

test('les invités gardent la carte, jamais le reste', async () => {
  assert.equal((await S.call('GET', '/api/menu')).status, 200);
  assert.equal((await S.call('POST', '/api/bottles', { name: 'Intrus' })).status, 401);
  assert.equal((await S.call('GET', '/api/profile/photo')).status, 401);
});

test('un site tiers ne peut pas tenter une connexion (origine)', async () => {
  const r = await S.call('POST', '/api/login', { password: 'secret123' }, { Origin: 'http://evil.example' });
  assert.equal(r.status, 403);
});

test('le blocage après 10 échecs', async () => {
  const S2 = await startServer({ CAVE_PASSWORD: 'abc12345' });
  try { let last; for (let i = 0; i < 11; i++) last = await S2.call('POST', '/api/login', { password: 'faux' + i }); assert.equal(last.status, 429); } finally { S2.stop(); }
});
