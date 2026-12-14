/* Réglages du widget : enregistrés sur le serveur, conservés après redémarrage, adresse du serveur non exposée au public. */
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { startServer } = require('./helpers');

test('widget : réglages conservés, adresse nettoyée et non publique', async () => {
  const S = await startServer();
  try {
    const w = { title: 'Ma cave', logo: true, size: 22, base: 'https://192.168.1.180:3001/', boxW: 640, boxH: 300 };
    assert.equal((await S.call('POST', '/api/settings', { widget: w })).status, 200);
    let c = (await S.call('GET', '/api/settings')).json.widget;
    assert.equal(c.logo, true); assert.equal(c.base, 'https://192.168.1.180:3001'); assert.equal(c.boxW, 640); assert.equal(c.boxH, 300);
    const saved = JSON.parse(fs.readFileSync(path.join(S.dir, 'settings.json'), 'utf8'));
    assert.equal(saved.widget.title, 'Ma cave', 'écrit dans settings.json (donc conservé après redémarrage)');
    assert.equal((await S.call('GET', '/api/widget')).json.config.base, undefined, 'adresse absente du widget public');
    await S.call('POST', '/api/settings', { widget: { base: 'javascript:alert(1)', boxW: 99999 } });
    c = (await S.call('GET', '/api/settings')).json.widget;
    assert.equal(c.base, ''); assert.equal(c.boxW, 2000);
  } finally { S.stop(); }
});
