/* Tests de sécurité : en-têtes, jeton du widget, mot de passe minimal, chiffrement des sauvegardes, journal des événements. */
const test = require('node:test'), assert = require('node:assert/strict'), crypto = require('node:crypto');
const { startServer } = require('./helpers');

let S, cookie;
test.before(async () => { S = await startServer({ CAVE_PASSWORD: 'une-phrase-solide' }); const r = await S.call('POST', '/api/login', { password: 'une-phrase-solide' }); cookie = r.headers.get('set-cookie').split(';')[0]; });
test.after(() => S.stop());
const A = (m, u, b) => S.call(m, u, b, { Cookie: cookie });

test('en-têtes de sécurité sur toutes les réponses', async () => {
  for (const u of ['/login.html', '/carte_des_vins.html', '/api/menu']) {
    const r = await S.call('GET', u);
    assert.equal(r.headers.get('x-content-type-options'), 'nosniff', u);
    assert.equal(r.headers.get('referrer-policy'), 'no-referrer', u);
    assert.match(r.headers.get('content-security-policy'), /object-src 'none'/, u);
    assert.equal(r.headers.get('x-frame-options'), 'SAMEORIGIN', u);
  }
  const w = await S.call('GET', '/widget.html');
  assert.equal(w.headers.get('x-frame-options'), null, 'le widget reste intégrable');
});

test('la carte invité reste accessible sans connexion', async () => {
  assert.equal((await S.call('GET', '/carte_des_vins.html')).status, 200);
  assert.equal((await S.call('GET', '/api/menu')).status, 200);
});

test('mot de passe : 10 caractères minimum', async () => {
  const short = await A('POST', '/api/password', { current: 'une-phrase-solide', next: 'court123' });
  assert.equal(short.status, 400);
});

test('jeton du widget : sans jeton refusé, avec jeton accepté, retrait possible', async () => {
  assert.equal((await S.call('GET', '/api/widget')).status, 200, 'ouvert tant qu\'aucun jeton');
  const t = (await A('POST', '/api/security', { widgetToken: 'new' })).json.widgetToken;
  assert.match(t, /^[a-f0-9]{24}$/);
  assert.equal((await S.call('GET', '/api/widget')).status, 403);
  assert.equal((await S.call('GET', '/api/widget?t=faux')).status, 403);
  assert.equal((await S.call('GET', '/api/widget?t=' + t)).status, 200);
  await A('POST', '/api/security', { widgetToken: '' });
  assert.equal((await S.call('GET', '/api/widget')).status, 200);
});

test('HTTPS obligatoire : refusé depuis une page http', async () => {
  assert.equal((await A('POST', '/api/security', { httpsOnly: true })).status, 400);
});

test('/api/security demande une connexion', async () => {
  assert.equal((await S.call('GET', '/api/security')).status, 401);
  const r = await A('GET', '/api/security');
  assert.equal(r.status, 200); assert.equal(r.json.password, true);
});

test('le journal retient connexions refusées et réussies', async () => {
  await S.call('POST', '/api/login', { password: 'mauvais' });
  const ev = (await A('GET', '/api/security')).json.events.join('\n');
  assert.match(ev, /Connexion refusée/); assert.match(ev, /Connexion réussie/);
});

test('sauvegarde chiffrée : mauvaise phrase refusée, bonne phrase restaure', async () => {
  const payload = { app: 'domocave', version: 1, data: { racks: [{ id: 'r1', name: 'X', rows: 1, cols: 1 }], bottles: [], catalog: {} } };
  const salt = crypto.randomBytes(16), iv = crypto.randomBytes(12), key = crypto.scryptSync('ma phrase secrète', salt, 32), c = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ct = Buffer.concat([c.update(JSON.stringify(payload)), c.final()]);
  const env = { app: 'domocave', version: 1, enc: 'aes-256-gcm', kdf: 'scrypt', salt: salt.toString('base64'), iv: iv.toString('base64'), tag: c.getAuthTag().toString('base64'), ct: ct.toString('base64') };
  assert.equal((await A('POST', '/api/restore', { data: env, preview: true })).json.needPassphrase, true);
  assert.equal((await A('POST', '/api/restore', { data: env, passphrase: 'non', preview: true })).status, 400);
  const ok = await A('POST', '/api/restore', { data: env, passphrase: 'ma phrase secrète', preview: true });
  assert.equal(ok.status, 200); assert.equal(ok.json.racks, 1);
});
