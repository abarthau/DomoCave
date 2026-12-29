const test = require('node:test'), assert = require('node:assert/strict');
const { startServer } = require('./helpers');

test('HSTS seulement derrière un proxy HTTPS', async () => {
  const S = await startServer();
  try {
    assert.equal((await S.call('GET', '/healthz')).headers.get('strict-transport-security'), null);
    const r = await S.call('GET', '/healthz', undefined, { 'X-Forwarded-Proto': 'https' });
    assert.match(r.headers.get('strict-transport-security') || '', /max-age=\d+/);
  } finally { S.stop(); }
});

test('REQUIRE_PASSWORD : ce PC peut encore définir le mot de passe', async () => {
  const S = await startServer({ REQUIRE_PASSWORD: '1' });
  try { assert.equal((await S.call('GET', '/api/capabilities')).status, 200); } finally { S.stop(); }
});

test("CSP : pas d'unsafe-inline ni d'unsafe-eval pour les scripts, empreintes pour les scripts intégrés", async () => {
  const S = await startServer();
  try {
    for (const p of ['/', '/login.html', '/carte_des_vins.html', '/widget.html']) {
      const csp = (await S.call('GET', p)).headers.get('content-security-policy') || '';
      const script = (csp.match(/script-src([^;]*)/) || [])[1] || '';
      assert.ok(script, p); assert.doesNotMatch(script, /'unsafe-(inline|eval)'/, p); assert.match(script, /'sha256-/, p);
    }
    const js = (await S.call('GET', '/app-main.js')).headers.get('content-security-policy') || '';
    assert.doesNotMatch((js.match(/script-src([^;]*)/) || [])[1], /sha256/);
  } finally { S.stop(); }
});

test('aucun gestionnaire en ligne (onclick, onerror…) dans les pages', () => {
  const fs = require('node:fs'), path = require('node:path'), dir = path.join(__dirname, '..', 'public');
  for (const f of fs.readdirSync(dir).filter(x => x.endsWith('.html'))) assert.doesNotMatch(fs.readFileSync(path.join(dir, f), 'utf8'), /\son[a-z]+\s*=\s*["']/i, f);
});

test("aucun secret (mot de passe, clés d'API, jetons) n'apparaît dans les réponses de l'API ni dans le journal", async () => {
  const SECRETS = { CAVE_PASSWORD: 'mdp-secret-9f3a1c77', GEMINI_API_KEY: 'gem-secret-4b7d2e91', ANTHROPIC_API_KEY: 'ant-secret-c1e85a02', MISTRAL_API_KEY: 'mi-secret-5d2f8a13', GRAPEMINDS_API_KEY: 'gm-secret-77aa31d4' };
  const HA = 'ha-token-secret-5e0b9c13', JEE = 'jeedom-secret-d2c4f6a8';
  const S = await startServer(SECRETS), auth = { Authorization: 'Basic ' + Buffer.from('x:' + SECRETS.CAVE_PASSWORD).toString('base64') };
  try {
    await S.call('POST', '/api/jeedom', { provider: 'ha', haUrl: 'http://127.0.0.1:9', haToken: HA, tempEnt: 'sensor.cave_t' }, auth);
    await S.call('POST', '/api/jeedom', { provider: 'jeedom', url: 'http://127.0.0.1:9', apikey: JEE }, auth);
    await S.call('POST', '/api/grapeminds', { key: 'gm-saisie-secret-aa11bb22' }, auth);
    const all = [...Object.values(SECRETS), HA, JEE, 'gm-saisie-secret-aa11bb22'];
    const urls = ['/api/state', '/api/capabilities', '/api/jeedom', '/api/grapeminds', '/api/ai', '/api/settings', '/api/syslog', '/api/smb', '/api/backups', '/api/info', '/api/profile', '/api/auth', '/api/security', '/api/logs', '/api/logs/download', '/api/backup', '/api/menu-config', '/api/menu', '/api/widget', '/api/climate', '/api/lan', '/api/picks'];
    let seen = 0;
    for (const u of urls) {
      const r = await S.call('GET', u, undefined, auth);
      if (r.status === 200) seen++;
      for (const sec of all) assert.ok(!r.text.includes(sec), `${u} laisse échapper un secret`);
    }
    assert.ok(seen >= 10, 'assez de routes ont répondu pour que le test compte');
  } finally { S.stop(); }
});

test('plus aucun hôte externe dans la CSP, ni chargement de script ou de police externe', async () => {
  const fs = require('node:fs'), path = require('node:path'), dir = path.join(__dirname, '..', 'public');
  const S = await startServer();
  try {
    const csp = (await S.call('GET', '/')).headers.get('content-security-policy') || '';
    assert.doesNotMatch(csp.replace(/img-src[^;]*;/, ''), /https?:\/\//, 'hôte externe dans la CSP (hors images)');
    assert.match(csp, /connect-src 'self';/); assert.match(csp, /font-src 'self';/);
  } finally { S.stop(); }
  for (const f of fs.readdirSync(dir).filter(x => /\.(html|js|css)$/.test(x))) {
    const t = fs.readFileSync(path.join(dir, f), 'utf8');
    assert.doesNotMatch(t, /(src|href)\s*=\s*["']https?:\/\/(cdn\.|fonts\.|unpkg|cdnjs)/i, f);
    assert.doesNotMatch(t, /cdn\.jsdelivr\.net|fonts\.googleapis|fonts\.gstatic|projectnaptha/i, f);
  }
});

test('composants embarqués : polices ouvertes aux invités, lecteur d\'étiquette derrière le mot de passe', async () => {
  const S = await startServer({ CAVE_PASSWORD: 'abc12345-xyz' });
  try {
    for (const u of ['/vendor/fonts.css', '/vendor/fonts/manrope-v23-latin-regular.woff2', '/vendor/fonts/fraunces-v40-latin-600.woff2']) assert.equal((await S.call('GET', u)).status, 200, u);
    assert.equal((await S.call('GET', '/vendor/fonts/../../server.js')).status === 200, false);
    for (const u of ['/vendor/tesseract/tesseract.min.js', '/vendor/tesseract/lang/fra.traineddata.gz', '/vendor/LICENSES.txt']) assert.equal((await S.call('GET', u)).status, 401, u);
    const auth = { Authorization: 'Basic ' + Buffer.from('x:abc12345-xyz').toString('base64') };
    for (const [u, ct] of [['/vendor/tesseract/core/tesseract-core-simd-lstm.wasm.js', /javascript/], ['/vendor/tesseract/core/tesseract-core-lstm.wasm.js', /javascript/], ['/vendor/tesseract/worker.min.js', /javascript/], ['/vendor/tesseract/lang/eng.traineddata.gz', /gzip/]]) {
      const r = await S.call('GET', u, undefined, auth); assert.equal(r.status, 200, u); assert.match(r.headers.get('content-type'), ct, u);
    }
  } finally { S.stop(); }
});
