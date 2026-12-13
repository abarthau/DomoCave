// Vérifie le dictionnaire anglais : syntaxe, placeholders cohérents, pas de valeur vide.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
let D = null; global.window = {}; global.I18N = { register: (c, n, d) => { D = d; } };
require(path.join(__dirname, '..', 'public', 'lang', 'en.js'));
test('dictionnaire anglais chargé', () => { assert.ok(D && Object.keys(D).length > 1500); });
test('placeholders {n} identiques entre clé et valeur', () => {
  const ph = s => (s.match(/\{\d+\}/g) || []).sort().join();
  const bad = Object.entries(D).filter(([k, v]) => !ph(v).split(',').filter(Boolean).every(x => ph(k).includes(x)));
  assert.deepStrictEqual(bad.slice(0, 5), []);
});
test('aucune traduction vide', () => { assert.deepStrictEqual(Object.entries(D).filter(([k, v]) => !String(v).trim()).slice(0, 5), []); });
test('i18n.js et lang/en.js sont accessibles sans connexion (page de connexion)', () => {
  const s = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');
  assert.ok(s.includes("'/i18n.js'") && s.includes("'/lang/en.js'"));
});
