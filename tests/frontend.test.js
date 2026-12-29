/* Contrôles statiques du site : syntaxe de chaque script, scripts présents, identifiants uniques, boutons et champs nommés. */
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), { execFileSync } = require('node:child_process');
const PUB = path.join(__dirname, '..', 'public');
const pages = fs.readdirSync(PUB).filter(f => f.endsWith('.html'));

test('chaque script JavaScript est syntaxiquement valide', () => {
  for (const f of fs.readdirSync(PUB).filter(f => f.endsWith('.js'))) execFileSync(process.execPath, ['--check', path.join(PUB, f)]);
});

test('chaque <script src> et <link href> des pages existe', () => {
  for (const pg of pages) {
    const h = fs.readFileSync(path.join(PUB, pg), 'utf8');
    for (const m of h.matchAll(/<(?:script[^>]+src|link[^>]+href)="([^"]+)"/g)) {
      if (/^(https?:)?\/\//.test(m[1])) continue;
      assert.ok(fs.existsSync(path.join(PUB, m[1].split('?')[0])), `${pg} : ${m[1]} est introuvable`);
    }
  }
});

test('index.html : pas d\'identifiant en double', () => {
  const h = fs.readFileSync(path.join(PUB, 'index.html'), 'utf8'), seen = new Map();
  for (const m of h.matchAll(/\sid="([^"$]+)"/g)) seen.set(m[1], (seen.get(m[1]) || 0) + 1);
  const dup = [...seen].filter(([, n]) => n > 1).map(([k]) => k);
  assert.deepEqual(dup, [], 'identifiants dupliqués : ' + dup.join(', '));
});

test('index.html : boutons et champs ont un nom accessible', () => {
  const h = fs.readFileSync(path.join(PUB, 'index.html'), 'utf8'), bad = [];
  for (const m of h.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)) { let txt = m[2].replace(/<svg[\s\S]*?<\/svg>/g, ''); let q; do { q = txt; txt = txt.replace(/<[^<>]+>/g, ''); } while (txt !== q); txt = txt.trim(); if (!txt && !/aria-label=|title=/.test(m[1])) bad.push(m[1].slice(0, 60)); }
  for (const m of h.matchAll(/<input\b([^>]*)>/g)) { const a = m[1]; if (/type="(hidden|checkbox|radio|file|range)"/.test(a)) continue; if (!/aria-label=|placeholder=|id="/.test(a)) bad.push(a.slice(0, 60)); }
  assert.deepEqual(bad, []);
});

test('les images ont un attribut alt', () => {
  for (const pg of pages) { const h = fs.readFileSync(path.join(PUB, pg), 'utf8'); for (const m of h.matchAll(/<img\b([^>]*)>/g)) assert.ok(/\salt=/.test(m[1]), `${pg} : <img ${m[1].slice(0, 50)}> sans alt`); }
});

test('carte de France : un Sancerre est placé à Sancerre, pas au centre de la Loire', () => {
  const vm = require('node:vm'), win = {}, ctx = { window: win, document: {}, localStorage: {}, console };
  vm.runInNewContext(fs.readFileSync(path.join(PUB, 'carte-france.js'), 'utf8'), ctx);
  const pos = b => { const h = win.franceMini(b), c = [...h.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)"/g)].pop(); return [+c[1], +c[2]]; };
  const sancerre = pos({ appellation: 'Sancerre', region: 'Loire', country: 'France' }), loire = pos({ region: 'Loire', country: 'France' });
  assert.ok(sancerre[0] > loire[0] + 60, 'Sancerre doit être nettement plus à l\'est que le centre de la région');
  assert.match(win.franceMini({ appellation: 'Sancerre', region: 'Bourgogne' }), /Sancerre, Vallée de la Loire/, "l'appellation prime sur une région mal saisie");
  assert.equal(win.franceMini({ appellation: 'Chianti', country: 'Italie' }), '');
});
