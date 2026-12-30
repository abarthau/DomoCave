// © 2026 Aymeric Barthaux-Pavlin. Licence AGPL-3.0.
// Cave à vin — serveur local, zéro dépendance (Node 18+)
const http = require('http'), fs = require('fs'), path = require('path');
if (typeof fetch !== 'function') {
  console.error('Node 18 ou plus est requis. Version actuelle : ' + process.version + ' → installez la version LTS sur https://nodejs.org');
  process.exit(1);
}
const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '127.0.0.1';          // 127.0.0.1 = ce PC seulement ; 0.0.0.0 = tout le réseau local
const REQUIRE_PW = process.env.REQUIRE_PASSWORD === '1';   // exige un mot de passe : sans lui, seul ce PC (127.0.0.1) peut utiliser l'appli
const PASSWORD = process.env.CAVE_PASSWORD || '';      // facultatif : protège l'appli par un mot de passe
// Dossier des données : DATA_DIR s'il est défini (Docker : volume /data) ; sinon ./data, sauf pour une ancienne installation
// dont data.json est encore à côté de server.js (elle continue de fonctionner telle quelle).
const DATA_DIR = process.env.DATA_DIR || (fs.existsSync(path.join(__dirname, 'data.json')) ? __dirname : path.join(__dirname, 'data'));
try { fs.mkdirSync(DATA_DIR, { recursive: true }); } catch {}
const DATA = path.join(DATA_DIR, 'data.json');
const PUB = path.join(__dirname, 'public');

let db = { racks: [{ id: 'r1', name: 'Casier 1', rows: 6, cols: 8 }], bottles: [] };
try { db = JSON.parse(fs.readFileSync(DATA, 'utf8')); } catch {}
if (!Array.isArray(db.racks)) db.racks = []; if (!Array.isArray(db.bottles)) db.bottles = [];
if (!Array.isArray(db.trash)) db.trash = [];                             // benne à verre : fiches supprimées (les bouteilles bues restent dans db.bottles, statut « drunk »)
if (!db.catalog || typeof db.catalog !== 'object') db.catalog = {};   // base locale des codes-barres : { code: fiche }
/* Contrôle d'intégrité : une bouteille en cave dont l'emplacement est invalide (casier disparu, hors limites, déjà pris) devient « non affectée » au lieu de disparaître de l'affichage */
function repairDb() {
  const racks = new Map((db.racks || []).map(r => [r.id, r])), seen = new Set(); let n = 0;
  for (const b of db.bottles || []) {
    if (b.status !== 'in') continue;
    if (b.rack == null || b.rack === '') { if (b.rack !== null) { b.rack = b.row = b.col = null; n++; } continue; }
    const r = racks.get(b.rack), k = `${b.rack}/${b.row}/${b.col}`;
    if (!r || !Number.isInteger(b.row) || !Number.isInteger(b.col) || b.row < 0 || b.col < 0 || b.row >= r.rows || b.col >= r.cols || seen.has(k)) { b.rack = b.row = b.col = null; n++; continue; }
    seen.add(k);
  }
  return n;
}
const save = () => { const tmp = DATA + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(db, null, 2)); fs.renameSync(tmp, DATA); };   // écriture atomique : pas de fichier à moitié écrit en cas de coupure
const uid = () => Math.random().toString(36).slice(2, 10);

/* ---------- Journal (débogage) : DATA_DIR/logs/cave.log, 2 Mo max × 3 fichiers. LOG_LEVEL=debug pour tout tracer. ---------- */
const LOG_DIR = path.join(DATA_DIR, 'logs'), LOG_FILE = path.join(LOG_DIR, 'cave.log'), LEVELS = { debug: 0, info: 1, warn: 2, error: 3 };
const SET_FILE = path.join(DATA_DIR, 'settings.json');
const WIDGET_DEF = { view: 'both', title: '', showTotal: true, showColors: true, showDrink: true, mode: 'color', btnMode: true, soon: true, soonMax: 6, racks: [], theme: 'auto', bg: 'transparent', size: 18, detail: true, refresh: 300, btnCarte: true, btnApp: true, logo: false, gap: 10, base: '', boxW: 520, boxH: 340 };
const cleanWidget = w => {
  w = w || {}; const D = WIDGET_DEF, pick = (v, l, d) => l.includes(v) ? v : d, num = (v, lo, hi, d) => { v = Math.round(+v); return isNaN(v) ? d : Math.min(hi, Math.max(lo, v)); }, b = (v, d) => v === undefined ? d : !!v;
  return { mode: pick(w.mode, ['color', 'mature'], D.mode), view: pick(w.view, ['both', 'racks', 'stats'], D.view), title: String(w.title ?? D.title).slice(0, 80), showTotal: b(w.showTotal, D.showTotal), showColors: b(w.showColors, D.showColors), showDrink: b(w.showDrink, D.showDrink),
    soon: b(w.soon, D.soon), soonMax: num(w.soonMax, 1, 12, D.soonMax), racks: Array.isArray(w.racks) ? w.racks.map(x => String(x).slice(0, 40)).slice(0, 100) : [], theme: pick(w.theme, ['auto', 'dark', 'light'], D.theme),
    bg: pick(w.bg, ['transparent', 'card'], D.bg), size: num(w.size, 8, 60, D.size), detail: b(w.detail, D.detail), refresh: num(w.refresh, 30, 86400, D.refresh), btnCarte: b(w.btnCarte, D.btnCarte), btnApp: b(w.btnApp, D.btnApp), btnMode: b(w.btnMode, D.btnMode), logo: b(w.logo, D.logo), gap: num(w.gap, 0, 80, D.gap),
    base: /^https?:\/\/[^\s<>"']{1,190}$/i.test(String(w.base || '').trim()) ? String(w.base).trim().replace(/\/+$/, '') : '', boxW: num(w.boxW, 100, 2000, D.boxW), boxH: num(w.boxH, 60, 2000, D.boxH) };   // base/boxW/boxH : adresse du serveur et taille du cadre saisies dans Configuration > Widget
};
const SHOP_DEF = { level: 1, minStock: 1, low: 1, off: [], skip: [], custom: [], pin: [], fr: false };
const cleanShop = w => {   // réglages de la liste de course (Configuration > Liste de course)
  w = w || {}; const num = (v, lo, hi, d) => { v = Math.round(+v); return isNaN(v) ? d : Math.min(hi, Math.max(lo, v)); }, strs = (a, n, len) => Array.isArray(a) ? [...new Set(a.map(x => String(x ?? '').trim().slice(0, len)).filter(Boolean))].slice(0, n) : [];
  return { fr: w.fr === true, level: num(w.level, 1, 3, SHOP_DEF.level), minStock: num(w.minStock, 1, 12, SHOP_DEF.minStock), low: num(w.low, 0, 12, SHOP_DEF.low), off: strs(w.off, 20, 40), skip: strs(w.skip, 200, 90), pin: strs(w.pin, 200, 90),
    custom: (Array.isArray(w.custom) ? w.custom : []).slice(0, 30).map(c => ({ a: String(c && c.a || '').trim().slice(0, 80), kw: strs(String(c && c.kw || '').split(','), 12, 40), cat: String(c && c.cat || 'Mes ajouts').trim().slice(0, 40) || 'Mes ajouts', prio: num(c && c.prio, 1, 3, 2), pour: String(c && c.pour || '').trim().slice(0, 120) })).filter(c => c.a && c.kw.length) };
};
let SET = { autoBackup: true, keepBackups: 14, logLevel: '', widget: WIDGET_DEF, shop: SHOP_DEF }; try { Object.assign(SET, JSON.parse(fs.readFileSync(SET_FILE, 'utf8'))); } catch {}
SET.widget = cleanWidget(SET.widget); SET.shop = cleanShop(SET.shop);
if (SET.syslog && (SET.syslog.app === 'ma-cave' || SET.syslog.app === 'cavino')) SET.syslog.app = 'domocave';   // renommage de l'appli : l'ancien nom par défaut suit
SET.sec = Object.assign({ httpsOnly: false, widgetToken: '' }, SET.sec && typeof SET.sec === 'object' ? SET.sec : {});   // sécurité réseau : HTTPS obligatoire pour se connecter, jeton du widget
const saveSet = () => { const tmp = SET_FILE + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(SET, null, 2)); fs.renameSync(tmp, SET_FILE); };

/* ───────── Envoi des journaux vers un serveur syslog (UDP ou TCP, formats RFC 5424 / 3164) ───────── */
const SYS_DEF = { on: false, host: '', port: 514, proto: 'udp', facility: 16, level: 'info', app: 'domocave', fmt: '5424' };
const sysClean = (b, old) => {
  const o = { ...SYS_DEF, ...(old || {}) }, x = b || {};
  if (x.on !== undefined) o.on = !!x.on;
  if (x.host !== undefined) { const h = String(x.host).trim(); if (h && !/^[A-Za-z0-9._:-]{1,253}$/.test(h)) return { err: 'Adresse du serveur syslog invalide (nom ou adresse IP).' }; o.host = h; }
  if (x.port !== undefined) { const p = Math.round(+x.port); if (!(p >= 1 && p <= 65535)) return { err: 'Port invalide (1 à 65535).' }; o.port = p; }
  if (x.proto !== undefined) o.proto = x.proto === 'tcp' ? 'tcp' : 'udp';
  if (x.facility !== undefined) { const f = Math.round(+x.facility); o.facility = f >= 0 && f <= 23 ? f : 16; }
  if (x.level !== undefined) o.level = LEVELS[x.level] !== undefined ? x.level : 'info';
  if (x.app !== undefined) o.app = String(x.app).replace(/[^A-Za-z0-9._-]/g, '').slice(0, 32) || 'domocave';
  if (x.fmt !== undefined) o.fmt = x.fmt === '3164' ? '3164' : '5424';
  if (o.on && !o.host) return { err: 'Indiquez l\'adresse du serveur syslog.' };
  return { cfg: o };
};
const SYS_ST = { sent: 0, ok: null, err: '', at: 0 };
let sysSock = null, sysQ = [], sysKey = '';
const SYS_SEV = { debug: 7, info: 6, warn: 4, error: 3 };
const sysFormat = (c, level, msg, when) => {
  const pri = c.facility * 8 + (SYS_SEV[level] ?? 6), host = (require('os').hostname() || '-').replace(/\s/g, '-'), d = new Date(when || Date.now()), text = String(msg).slice(0, 900);
  if (c.fmt === '3164') { const M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()]; return `<${pri}>${M} ${String(d.getDate()).padStart(2, ' ')} ${d.toTimeString().slice(0, 8)} ${host} ${c.app}[${process.pid}]: ${text}`; }
  return `<${pri}>1 ${d.toISOString()} ${host} ${c.app} ${process.pid} - - ${text}`;
};
const sysNote = (ok, err) => { const changed = SYS_ST.ok !== ok; SYS_ST.ok = ok; SYS_ST.err = err || ''; SYS_ST.at = Date.now(); if (ok) SYS_ST.sent++; if (changed) { try { fs.appendFileSync(LOG_FILE, `${new Date().toISOString()} ${ok ? 'INFO ' : 'WARN '} syslog : ${ok ? 'envoi rétabli' : 'échec ' + err}\n`); } catch {} } };
function sysClose() { try { if (sysSock) { sysSock.destroy ? sysSock.destroy() : sysSock.close(); } } catch {} sysSock = null; sysQ = []; }
function sysSend(c, line, cb) {
  const key = [c.host, c.port, c.proto].join('|');
  if (c.proto === 'udp') {
    if (!sysSock || sysKey !== key || sysSock.__t !== 'udp') { sysClose(); sysKey = key; sysSock = require('dgram').createSocket(/:/.test(c.host) ? 'udp6' : 'udp4'); sysSock.__t = 'udp'; sysSock.on('error', e => sysNote(false, e.message)); sysSock.unref(); }
    sysSock.send(Buffer.from(line), c.port, c.host, e => { sysNote(!e, e && e.message); cb && cb(e); }); return;
  }
  if (!sysSock || sysKey !== key || sysSock.__t !== 'tcp' || sysSock.destroyed) {
    sysClose(); sysKey = key; const sk = require('net').connect({ host: c.host, port: c.port }); sk.__t = 'tcp'; sk.setTimeout(8000); sk.unref(); sysSock = sk;
    sk.on('connect', () => { sk.setTimeout(0); sysNote(true); for (const l of sysQ.splice(0)) sk.write(l + '\n'); cb && cb(null); cb = null; });
    sk.on('timeout', () => sk.destroy(new Error('délai dépassé')));
    sk.on('error', e => { sysNote(false, e.message); if (cb) { cb(e); cb = null; } });
    sk.on('close', () => { if (sysSock === sk) sysSock = null; });
  }
  if (sysSock.connecting) { sysQ.push(line); if (sysQ.length > 200) sysQ.shift(); } else { sysSock.write(line + '\n'); if (cb) cb(null); }
}
const sysForward = (level, msg) => {
  const c = SET.syslog; if (!c || !c.on || !c.host || (LEVELS[level] ?? 1) < (LEVELS[c.level] ?? 1)) return;
  try { sysSend(c, sysFormat(c, level, msg)); } catch (e) { sysNote(false, e.message); }
};
const logMin = () => LEVELS[String(SET.logLevel || process.env.LOG_LEVEL || 'info').toLowerCase()] ?? 1;
function log(level, msg, extra) {
  if ((LEVELS[level] ?? 1) < logMin()) return;
  let line = `${new Date().toISOString()} ${level.toUpperCase().padEnd(5)} ${String(msg).replace(/\s*\n\s*/g, ' ⏎ ').slice(0, 1500)}`;
  if (extra) { try { line += ' ' + JSON.stringify(extra).slice(0, 1500); } catch {} }
  if (LEVELS[level] >= 2) console.error(line); else if (logMin() === 0) console.log(line);
  try {
    fs.mkdirSync(LOG_DIR, { recursive: true });
    try { if (fs.statSync(LOG_FILE).size > 2e6) { for (let i = 2; i >= 1; i--) { try { fs.renameSync(i === 1 ? LOG_FILE : LOG_FILE + '.' + (i - 1), LOG_FILE + '.' + i); } catch {} } } } catch {}
    fs.appendFileSync(LOG_FILE, line + '\n');
  } catch {}
  sysForward(level, line.slice(line.indexOf(' ') + 1).replace(/^\w+\s+/, ''));
}
process.on('uncaughtException', e => { log('error', 'uncaughtException ' + (e && e.message || e)); if (e && e.stack) console.error(e.stack); });   // la pile d'appels va dans la console, jamais dans le journal consultable par l'appli
process.on('unhandledRejection', e => { log('error', 'unhandledRejection ' + (e && e.message || e)); if (e && e.stack) console.error(e.stack); });
const readLogs = (n, level) => {
  let txt = ''; try { txt = fs.readFileSync(LOG_FILE, 'utf8'); } catch {}
  let lines = txt.split('\n').filter(Boolean);
  if (level && LEVELS[level] > 0) lines = lines.filter(l => (LEVELS[(l.split(' ')[1] || '').toLowerCase()] ?? 1) >= LEVELS[level]);
  return lines.slice(-n);
};

/* ---------- Recherche d'infos sur internet ---------- */
const HTTP_OK_HOSTS = new Set(['world.openfoodfacts.org', 'search.openfoodfacts.org', 'api.upcitemdb.com']);   // seuls services interrogés par getJSON
async function getJSON(url) {
  const u = new URL(url);   // garde-fou : jamais d'adresse issue d'une saisie, seulement ces hôtes en HTTPS
  if (u.protocol !== 'https:' || !HTTP_OK_HOSTS.has(u.hostname)) throw new Error('Adresse non autorisée');
  const r = await fetch(u.href, { headers: { 'User-Agent': 'DomoCave/' + APP_VERSION + ' (usage local)' }, signal: AbortSignal.timeout(8000) });
  if (r.status === 404) return r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error('HTTP ' + r.status); e.status = r.status; throw e; }
  return r.json();
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function getRetry(url, tries = 2) {   // réessaie si le service est surchargé (503/429)
  for (let i = 0; ; i++) {
    try { return await getJSON(url); }
    catch (e) { if (i + 1 >= tries || ![429, 502, 503, 504].includes(e.status)) throw e; await sleep(1200 * (i + 1)); }
  }
}
const offMsg = e => e.status === 503 || e.status === 429 ? 'Open Food Facts est surchargé ou limite les requêtes (HTTP ' + e.status + ') : réessayez dans une minute' : 'Open Food Facts injoignable : ' + (e.cause?.code || e.message);
function guessColor(t) {
  t = (t || '').toLowerCase();
  if (/ros[ée]/.test(t)) return 'rosé';
  if (/champagne|cr[ée]mant|p[ée]tillant|sparkling|prosecco|brut/.test(t)) return 'effervescent';
  if (/blanc|white|chardonnay|sauvignon|riesling|chenin|muscadet|viognier/.test(t)) return 'blanc';
  if (/rouge|\bred\b|merlot|cabernet|pinot noir|syrah|grenache|malbec/.test(t)) return 'rouge';
  return '';
}
function remember(b) {   // mémorise la fiche d'une bouteille dans la base locale (clé = code-barres)
  const code = String(b.barcode || '').replace(/\D/g, ''); if (!code) return;
  const e = { ...(db.catalog[code] || {}) };
  FIELDS.forEach(f => { if (f !== 'barcode' && b[f] !== undefined && b[f] !== '') e[f] = b[f]; });
  e.savedAt = new Date().toISOString(); db.catalog[code] = e;
}
const GRAPE_RE = ['cabernet sauvignon', 'cabernet franc', 'merlot', 'petit verdot', 'malbec', 'pinot noir', 'pinot gris', 'pinot blanc', 'pinot meunier', 'syrah', 'shiraz', 'grenache', 'mourv[èe]dre', 'cinsault', 'carignan', 'tempranillo', 'sangiovese', 'nebbiolo', 'gamay', 'chardonnay', 'sauvignon blanc', 'sauvignon', 'chenin', 'riesling', 'gewurztraminer', 'gew[üu]rztraminer', 'viognier', 'muscat', 'semillon', 's[ée]millon', 'm[ée]lon de bourgogne', 'ugni blanc', 'marsanne', 'roussanne', 'vermentino', 'tannat', 'zinfandel'];
async function lookup(code) {
  const loc = db.catalog[code];
  if (loc) return { ...loc, barcode: code, found: true, local: true, sources: ['Base locale'], diag: [] };
  const out = { barcode: code, sources: [], diag: [] };
  try { // Open Food Facts (base collaborative, contient beaucoup de vins)
    const j = await getRetry(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json`);
    if (j.status === 1 && j.product) {
      const p = j.product;
      const name = p.product_name || p.generic_name || '';
      if (name) {
        const clean = t => String(t || '').split(',').map(x => x.trim().replace(/^[a-z]{2}:/i, '')).filter(Boolean).join(', ');
        const blob = [name, p.generic_name, p.categories, p.labels, p.ingredients_text, p.brands].join(' ');
        const grapes = []; for (const g of GRAPE_RE) { const m = blob.match(new RegExp('\\b' + g + '\\b', 'i')); if (m && !grapes.some(x => x.toLowerCase() === m[0].toLowerCase())) grapes.push(m[0].replace(/(^|[\s-])([a-zà-ÿ])/g, (z, a, b) => a + b.toUpperCase())); }
        const apell = (blob.match(/\bA\.?O\.?[CP]\.?\s+([A-Za-zÀ-ÿ' -]{3,40}?)(?=,|$|\.|\s{2})/) || [])[1] || '';
        const al = p.nutriments && (p.nutriments.alcohol ?? p.nutriments.alcohol_100g ?? p.nutriments.alcohol_value);
        const lab = clean(p.labels);
        Object.assign(out, {
          name, producer: clean(p.brands), volume: p.quantity || '',
          country: clean(p.countries) || clean(p.countries_tags),
          appellation: apell.trim(), region: clean(p.origins) || clean(p.manufacturing_places),
          grape: grapes.slice(0, 4).join(', '),
          image: p.image_front_url || p.image_url || '',
          alcohol: al != null && al !== '' ? String(al).replace('.', ',') : '',
          vintage: (name.match(/\b(19[5-9]\d|20[0-3]\d)\b/) || [])[1] || '',
          color: guessColor(name + ' ' + (p.categories || '')),
          notes: lab ? 'Labels : ' + lab : '',
          categories: p.categories || '', labels: p.labels || ''
        });
        out.sources.push('Open Food Facts');
      } else out.diag.push('Open Food Facts : fiche sans nom');
    } else out.diag.push('Open Food Facts : code absent de la base');
  } catch (e) { out.diag.push(offMsg(e)); }
  if (!out.name) try { // UPCitemdb (secours, ~100 requêtes/jour gratuites)
    const j = await getJSON(`https://api.upcitemdb.com/prod/trial/lookup?upc=${encodeURIComponent(code)}`);
    const it = j.items && j.items[0];
    if (it) {
      Object.assign(out, {
        name: it.title || '', producer: it.brand || '', volume: it.size || '',
        image: (it.images && it.images[0]) || '',
        vintage: ((it.title || '').match(/\b(19[5-9]\d|20[0-3]\d)\b/) || [])[1] || '',
        color: guessColor(it.title)
      });
      out.sources.push('UPCitemdb');
    } else out.diag.push('UPCitemdb : code absent de la base');
  } catch (e) { out.diag.push('UPCitemdb injoignable ou limite atteinte : ' + (e.cause?.code || e.message)); }
  out.found = !!out.name;
  return out;
}


/* ---------- Sauvegardes automatiques sur le disque du serveur ---------- */
const BK_DIR = path.join(DATA_DIR, 'sauvegardes');
function snapshot(label, keep) {
  fs.mkdirSync(BK_DIR, { recursive: true });
  const tag = String(label || 'auto').replace(/[^a-z0-9-]/gi, '').slice(0, 30) || 'auto', stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19), name = `domocave-${tag}-${stamp}.json`;
  fs.writeFileSync(path.join(BK_DIR, name), JSON.stringify({ app: 'domocave', version: 1, exportedAt: new Date().toISOString(), data: db }));
  const old = fs.readdirSync(BK_DIR).filter(f => (f.startsWith('domocave-' + tag + '-') || f.startsWith('cavino-' + tag + '-') || f.startsWith('ma-cave-' + tag + '-'))).sort();
  for (const f of old.slice(0, Math.max(0, old.length - keep))) { try { fs.unlinkSync(path.join(BK_DIR, f)); } catch {} }
  // les copies « avant-… » (prises avant une correction en masse, un vidage de benne, une restauration…) sont aussi rangées par ancienneté : au-delà de 90 jours on ne les garde plus ; les sauvegardes quotidiennes ne sont jamais touchées par cette règle
  try { const lim = Date.now() - 90 * 864e5; for (const f of fs.readdirSync(BK_DIR)) if (/^(domocave|cavino|ma-cave)-avant/.test(f)) { const p = path.join(BK_DIR, f); if (fs.statSync(p).mtimeMs < lim) fs.unlinkSync(p); } } catch {}
  log('info', 'Sauvegarde ' + name); return name;
}
function dailyBackup() {
  if (!SET.autoBackup) return;
  try {
    const today = new Date().toISOString().slice(0, 10);
    if (fs.existsSync(BK_DIR) && fs.readdirSync(BK_DIR).some(f => (f.startsWith('domocave-quotidienne-' + today) || f.startsWith('cavino-quotidienne-' + today) || f.startsWith('ma-cave-quotidienne-' + today)))) return;
    const f = snapshot('quotidienne', SET.keepBackups); BKLAST = { kind: 'quotidienne', ok: true, at: new Date().toISOString(), file: f, error: '', samba: null }; notifyDomo({ kind: 'quotidienne', ok: true, at: Date.now(), file: f }).catch(() => {});
  } catch (e) { log('error', 'Sauvegarde quotidienne impossible : ' + e.message); }
}


/* ---------- Jeedom : température et hygrométrie de la cave (lecture périodique + historique) ---------- */
const JEE_FILE = path.join(DATA_DIR, 'jeedom.json'), CLIM_FILE = path.join(DATA_DIR, 'climate.json');
let JEE = { enabled: false, provider: 'jeedom', url: '', apikey: '', tempId: '', humId: '', haUrl: '', haToken: '', tempEnt: '', humEnt: '', intervalMin: 15, tz: 'Europe/Paris', tMin: 10, tMax: 14, hMin: 60, hMax: 80,
  lightOnId: '', lightOffId: '', lightStateId: '', lightEnt: '', lightAutoMin: 0, hvacOnId: '', hvacOffId: '', hvacSetId: '', hvacStateId: '', hvacEnt: '', hvacMin: 8, hvacMax: 25 };   // Jeedom ou Home Assistant : capteurs + commandes (éclairage, clim / chauffage)
try { Object.assign(JEE, JSON.parse(fs.readFileSync(JEE_FILE, 'utf8'))); } catch {}
let CLIM = []; try { CLIM = JSON.parse(fs.readFileSync(CLIM_FILE, 'utf8')).points || []; } catch {}   // [[t(ms), température, hygrométrie], …] triés par date
let jeeErr = '', jeeLastTry = 0, jeeTimer = null;
const writeAtomic = (file, obj, mode) => { const tmp = file + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(obj), mode ? { mode } : undefined); fs.renameSync(tmp, file); };
const saveJee = () => writeAtomic(JEE_FILE, JEE, 0o600);
const saveClim = () => writeAtomic(CLIM_FILE, { points: CLIM });
const jeeBase = () => { let u = String(JEE.url || '').trim().replace(/\/+$/, ''); if (u && !/^https?:\/\//i.test(u)) u = 'http://' + u; return u.replace(/\/core\/api\/jeeApi\.php.*$/, ''); };
const isHA = () => JEE.provider === 'ha';
const domoName = () => isHA() ? 'Home Assistant' : 'Jeedom';
const haBase = () => { let u = String(JEE.haUrl || '').trim().replace(/\/+$/, ''); if (u && !/^https?:\/\//i.test(u)) u = 'http://' + u; return u.replace(/\/api(\/.*)?$/, ''); };
const domoCreds = () => isHA() ? !!(haBase() && JEE.haToken) : !!(jeeBase() && JEE.apikey);   // adresse + clé / jeton renseignés
const jeeReady = () => domoCreds() && (isHA() ? !!(JEE.tempEnt || JEE.humEnt) : !!(JEE.tempId || JEE.humId));
async function haReq(method, apiPath, body) {
  const r = await fetch(haBase() + apiPath, { method, signal: AbortSignal.timeout(20000), headers: { authorization: 'Bearer ' + JEE.haToken, 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text();
  if (r.status === 401 || r.status === 403) throw new Error('Home Assistant : jeton refusé (créez un « jeton d\'accès longue durée » dans votre profil Home Assistant)');
  if (r.status === 404) throw new Error('Home Assistant : entité ou service introuvable (' + apiPath.replace(/^\/api\//, '').slice(0, 60) + ')');
  if (!r.ok) throw new Error(`Home Assistant : erreur HTTP ${r.status} ${t.replace(/<[^>]+>/g, ' ').trim().slice(0, 100)}`);
  try { return t ? JSON.parse(t) : null; } catch { throw new Error('Réponse inattendue de Home Assistant (est-ce bien l\'adresse de Home Assistant, avec son port 8123 ?)'); }
}
async function haState(entity) { return haReq('GET', '/api/states/' + encodeURIComponent(entity)); }
async function haRead(entity) {
  const st = await haState(entity), v = num(st && st.state);
  if (v === null) throw new Error(`Valeur indisponible pour ${entity} (état « ${String(st && st.state).slice(0, 30)} »)`);
  return v;
}
const readSensor = kind => isHA() ? haRead(JEE[kind + 'Ent']) : jeeRead(JEE[kind + 'Id']);
const hasSensor = kind => isHA() ? !!JEE[kind + 'Ent'] : !!JEE[kind + 'Id'];
async function jeeRpc(method, params) {
  const r = await fetch(jeeBase() + '/core/api/jeeApi.php', { method: 'POST', signal: AbortSignal.timeout(20000), headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: String(Date.now()), method, params: { apikey: JEE.apikey, ...params } }) });
  const t = await r.text(); let j; try { j = JSON.parse(t); } catch { throw new Error(`Réponse inattendue de Jeedom (HTTP ${r.status}) : ${t.replace(/<[^>]+>/g, ' ').trim().slice(0, 120)}`); }
  if (j.error) throw new Error('Jeedom : ' + (j.error.message || JSON.stringify(j.error)));
  return j.result;
}
const errMsg = (e, what = 'le serveur distant') => { const c = e && e.cause && e.cause.code; return c === 'ECONNREFUSED' ? 'connexion refusée (adresse ou port incorrect ?)' : c === 'ENOTFOUND' || c === 'EAI_AGAIN' ? `adresse introuvable pour ${what} (DNS ou accès internet du serveur ?)` : c === 'ETIMEDOUT' || c === 'UND_ERR_CONNECT_TIMEOUT' || (e && (e.name === 'TimeoutError' || e.name === 'AbortError')) ? `délai dépassé : ${what} ne répond pas` : c ? `${e.message} (${c})` : (e && e.message) || 'erreur inconnue'; };
const num = v => { const n = parseFloat(String(v).replace(',', '.')); return Number.isFinite(n) ? n : null; };
async function jeeRead(id) {
  let rpcErr = null;
  try { const v = num(await jeeRpc('cmd::execCmd', { id: +id })); if (v !== null) return v; } catch (e) { if (!/Jeedom :/.test(e.message)) throw e; rpcErr = e; }
  const r = await fetch(jeeBase() + '/core/api/jeeApi.php', { method: 'POST', signal: AbortSignal.timeout(20000), headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ apikey: JEE.apikey, type: 'cmd', id: String(id) }) });   // API HTTP simple (repli)
  const v = num(await r.text()); if (v === null && rpcErr) throw rpcErr; if (v === null) throw new Error(`Valeur illisible pour la commande ${id} (est-ce bien une commande info numérique ?)`); return v;
}
async function jeePoll(force) {
  if (!jeeReady() || (!JEE.enabled && !force)) return null;
  jeeLastTry = Date.now(); let temp = null, hum = null; const errs = [];
  if (hasSensor('temp')) try { temp = await readSensor('temp'); } catch (e) { errs.push('température : ' + errMsg(e, domoName())); }
  if (hasSensor('hum')) try { hum = await readSensor('hum'); } catch (e) { errs.push('hygrométrie : ' + errMsg(e, domoName())); }
  const msg = errs.join(' · ');
  if (msg !== jeeErr) { if (msg) log('warn', domoName() + ' : ' + msg); else log('info', domoName() + ' : lecture rétablie'); }
  jeeErr = msg;
  if (temp === null && hum === null) return null;
  CLIM.push([Date.now(), temp, hum]);
  const cut = Date.now() - 400 * 864e5; if (CLIM[0] && CLIM[0][0] < cut) CLIM = CLIM.filter(p => p[0] >= cut);
  saveClim(); log('debug', `${domoName()} : ${temp} °C, ${hum} %`); return { t: Date.now(), temp, hum };
}
function jeeSchedule() {
  clearInterval(jeeTimer); jeeTimer = null;
  if (!JEE.enabled || !jeeReady()) return;
  jeeTimer = setInterval(() => jeePoll().catch(e => log('warn', domoName() + ' : ' + errMsg(e, domoName()))), Math.max(1, +JEE.intervalMin || 15) * 60e3); jeeTimer.unref();
  jeePoll().catch(e => log('warn', domoName() + ' : ' + errMsg(e, domoName())));
}
// heure « murale » d'un fuseau (celui de Jeedom) <-> millisecondes
const tzParts = (ms, tz) => Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(ms)).map(p => [p.type, p.value]));
const fmtTz = (ms, tz) => { const p = tzParts(ms, tz); return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}:${p.second}`; };
const parseTz = (str, tz) => { const m = String(str).match(/(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d):?(\d\d)?/); if (!m) return NaN; const asUtc = Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)); const p = tzParts(asUtc, tz), back = Date.UTC(+p.year, p.month - 1, +p.day, +p.hour, +p.minute, +p.second); return asUtc - (back - asUtc); };
async function jeeImport(days) {
  const end = Date.now(), start = end - days * 864e5, buckets = new Map(), H = 3600e3;
  for (const [idx, id] of isHA() ? [[1, JEE.tempEnt], [2, JEE.humEnt]] : [[1, JEE.tempId], [2, JEE.humId]]) {
    if (!id) continue;
    let rows;
    if (isHA()) { const res = await haReq('GET', `/api/history/period/${encodeURIComponent(new Date(start).toISOString())}?filter_entity_id=${encodeURIComponent(id)}&end_time=${encodeURIComponent(new Date(end).toISOString())}&minimal_response&no_attributes`); rows = (Array.isArray(res) && Array.isArray(res[0]) ? res[0] : []).map(r => ({ datetime: r.last_changed || r.last_updated, value: r.state, ms: Date.parse(r.last_changed || r.last_updated) })); }
    else { const res = await jeeRpc('cmd::getHistory', { id: +id, startTime: fmtTz(start, JEE.tz), endTime: fmtTz(end, JEE.tz) }); rows = Array.isArray(res) ? res : Object.values(res || {}); }
    for (const r of rows) {
      const t = r.ms !== undefined ? r.ms : parseTz(r.datetime ?? r[0], JEE.tz), v = num(r.value ?? r[1]); if (!Number.isFinite(t) || v === null) continue;
      const k = Math.floor(t / H) * H + H / 2, b = buckets.get(k) || { s: [0, 0, 0], n: [0, 0, 0] }; b.s[idx] += v; b.n[idx]++; buckets.set(k, b);
    }
  }
  const have = new Set(CLIM.map(p => Math.floor(p[0] / H))); let added = 0;
  for (const [k, b] of buckets) { if (have.has(Math.floor(k / H))) continue; CLIM.push([k, b.n[1] ? +(b.s[1] / b.n[1]).toFixed(2) : null, b.n[2] ? +(b.s[2] / b.n[2]).toFixed(1) : null]); added++; }
  CLIM.sort((a, b) => a[0] - b[0]); saveClim(); log('info', `${domoName()} : historique importé (${added} point(s) horaires sur ${days} jour(s))`); return { added, hours: buckets.size };
}
/* ---------- Commandes de la cave : éclairage, climatisation / chauffage (via Jeedom ou Home Assistant) ---------- */
const jeeExec = (id, options) => jeeRpc('cmd::execCmd', options ? { id: +id, options } : { id: +id });
const haCall = (domain, service, data) => haReq('POST', `/api/services/${domain}/${service}`, data);
const ctlAvail = () => domoCreds() ? { light: isHA() ? !!JEE.lightEnt : !!JEE.lightOnId, hvac: isHA() ? !!JEE.hvacEnt : !!(JEE.hvacOnId || JEE.hvacOffId || JEE.hvacSetId) } : { light: false, hvac: false };
let lightTimer = null;
async function caveControlView() {
  const av = ctlAvail(), out = { provider: JEE.provider, name: domoName(), light: { available: av.light }, hvac: { available: av.hvac }, errors: [] };
  if (av.light) {
    out.light.canOff = isHA() ? true : !!JEE.lightOffId; out.light.autoMin = JEE.lightAutoMin || 0; out.light.state = null;
    try {
      if (isHA()) { const st = await haState(JEE.lightEnt); out.light.state = st && st.state === 'on' ? 'on' : st && st.state === 'off' ? 'off' : null; }
      else if (JEE.lightStateId) { const v = await jeeRead(JEE.lightStateId); out.light.state = v > 0 ? 'on' : 'off'; }
    } catch (e) { out.errors.push('éclairage : ' + errMsg(e, domoName())); }
  }
  if (av.hvac) {
    Object.assign(out.hvac, { min: JEE.hvacMin, max: JEE.hvacMax, step: 0.5, mode: null, setpoint: null, current: null, modes: [], canSetpoint: isHA() ? true : !!JEE.hvacSetId, canPower: isHA() ? true : !!(JEE.hvacOnId || JEE.hvacOffId), canOn: isHA() ? true : !!JEE.hvacOnId, canOff: isHA() ? true : !!JEE.hvacOffId });
    try {
      if (isHA()) {
        const st = await haState(JEE.hvacEnt), a = (st && st.attributes) || {};
        out.hvac.mode = st ? String(st.state) : null; out.hvac.setpoint = num(a.temperature); out.hvac.current = num(a.current_temperature);
        out.hvac.modes = Array.isArray(a.hvac_modes) ? a.hvac_modes.map(String).slice(0, 12) : [];
        if (num(a.min_temp) !== null) out.hvac.min = Math.max(JEE.hvacMin, num(a.min_temp)); if (num(a.max_temp) !== null) out.hvac.max = Math.min(JEE.hvacMax, num(a.max_temp)); if (num(a.target_temp_step)) out.hvac.step = num(a.target_temp_step);
        if (out.hvac.min > out.hvac.max) { out.hvac.min = JEE.hvacMin; out.hvac.max = JEE.hvacMax; }
      } else if (JEE.hvacStateId) out.hvac.setpoint = await jeeRead(JEE.hvacStateId);
    } catch (e) { out.errors.push('clim / chauffage : ' + errMsg(e, domoName())); }
  }
  return out;
}
async function caveLight(on) {
  if (!ctlAvail().light) throw new Error("L'éclairage n'est pas configuré (Configuration > Domotique).");
  if (isHA()) await haCall('homeassistant', on ? 'turn_on' : 'turn_off', { entity_id: JEE.lightEnt });
  else { const id = on ? JEE.lightOnId : JEE.lightOffId; if (!id) throw new Error("Aucune commande d'extinction n'est configurée."); await jeeExec(id); }
  clearTimeout(lightTimer); lightTimer = null;
  if (on && JEE.lightAutoMin > 0 && (isHA() || JEE.lightOffId)) { lightTimer = setTimeout(() => caveLight(false).catch(e => log('warn', 'Extinction automatique de la cave : ' + errMsg(e, domoName()))), JEE.lightAutoMin * 60e3); lightTimer.unref(); }
  log('info', `Éclairage de la cave : ${on ? 'allumé' : 'éteint'} (${domoName()})`);
}
async function caveHvac(b) {
  const av = ctlAvail(); if (!av.hvac) throw new Error("La clim / le chauffage n'est pas configuré (Configuration > Domotique).");
  const did = [];
  if (b.mode !== undefined) {
    const m = String(b.mode).toLowerCase();
    if (isHA()) { if (!/^[a-z_]{2,20}$/.test(m)) throw new Error('Mode invalide'); await haCall('climate', 'set_hvac_mode', { entity_id: JEE.hvacEnt, hvac_mode: m }); }
    else if (m === 'off') { if (!JEE.hvacOffId) throw new Error("Aucune commande d'arrêt n'est configurée."); await jeeExec(JEE.hvacOffId); }
    else if (m === 'on') { if (!JEE.hvacOnId) throw new Error("Aucune commande de marche n'est configurée."); await jeeExec(JEE.hvacOnId); }
    else throw new Error('Mode invalide');
    did.push('mode ' + m);
  }
  if (b.setpoint !== undefined) {
    const t = num(b.setpoint); if (t === null || t < JEE.hvacMin || t > JEE.hvacMax) throw new Error(`Consigne hors limites (${JEE.hvacMin} à ${JEE.hvacMax} °C, réglable dans Configuration > Climat).`);
    if (isHA()) await haCall('climate', 'set_temperature', { entity_id: JEE.hvacEnt, temperature: t });
    else { if (!JEE.hvacSetId) throw new Error("Aucune commande de consigne n'est configurée."); await jeeExec(JEE.hvacSetId, { slider: t }); }
    did.push('consigne ' + t + ' °C');
  }
  if (!did.length) throw new Error('Rien à faire : précisez un mode ou une consigne.');
  log('info', `Clim / chauffage de la cave : ${did.join(', ')} (${domoName()})`);
}
function climateView(days) {
  const from = Date.now() - days * 864e5, pts = CLIM.filter(p => p[0] >= from), step = Math.max(1, Math.ceil((days * 864e5) / 300));
  const out = []; if (pts.length) { let cur = null; for (const p of pts) { const k = Math.floor(p[0] / step); if (!cur || cur.k !== k) { cur = { k, t: 0, n: 0, a: [0, 0], c: [0, 0] }; out.push(cur); } cur.t += p[0]; cur.n++; for (const i of [0, 1]) if (p[i + 1] !== null) { cur.a[i] += p[i + 1]; cur.c[i]++; } } }
  const series = out.map(c => [Math.round(c.t / c.n), c.c[0] ? +(c.a[0] / c.c[0]).toFixed(1) : null, c.c[1] ? +(c.a[1] / c.c[1]).toFixed(0) : null]);
  const st = i => { const v = pts.map(p => p[i]).filter(x => x !== null); return v.length ? { min: Math.min(...v), max: Math.max(...v), avg: +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(1) } : null; };
  const last = CLIM[CLIM.length - 1] || null;
  return { configured: jeeReady(), provider: JEE.provider, name: domoName(), enabled: !!JEE.enabled, intervalMin: JEE.intervalMin, error: jeeErr, last: last && { t: last[0], temp: last[1], hum: last[2] }, series, stats: { temp: st(1), hum: st(2) }, th: { tMin: JEE.tMin, tMax: JEE.tMax, hMin: JEE.hMin, hMax: JEE.hMax }, total: CLIM.length };
}


/* ---------- Assistants IA : clés et modèles modifiables dans l'appli (ai.json, 0600, hors sauvegardes) ; les variables d'environnement restent le repli ---------- */
const AI_FILE = path.join(DATA_DIR, 'ai.json');
let AI = { provider: 'auto', geminiKey: '', geminiModel: '', claudeKey: '', claudeModel: '', mistralKey: '', mistralModel: '', geminiWeb: 'https://gemini.google.com/app', copilotWeb: 'https://copilot.microsoft.com/', assistant: 'gemini' };
try { Object.assign(AI, JSON.parse(fs.readFileSync(AI_FILE, 'utf8'))); } catch {}
const saveAI = () => writeAtomic(AI_FILE, AI, 0o600);
const geminiKey = () => AI.geminiKey || process.env.GEMINI_API_KEY || '';
const claudeKey = () => AI.claudeKey || process.env.ANTHROPIC_API_KEY || '';
const mistralKey = () => AI.mistralKey || process.env.MISTRAL_API_KEY || '';
const geminiModel = () => AI.geminiModel || process.env.GEMINI_MODEL || 'gemini-flash-latest';
const claudeModel = () => AI.claudeModel || process.env.CLAUDE_MODEL || 'claude-sonnet-5-5';
const mistralModel = () => AI.mistralModel || process.env.MISTRAL_MODEL || 'mistral-medium-latest';

/* ---------- Grapeminds (base de vins, facultatif) : clé dans grapeminds.json (0600, hors sauvegardes) ; variables d'environnement en repli.
   Aucune requête sans clic de l'utilisateur ; compteur mensuel local pour ne pas épuiser l'offre gratuite (250 requêtes/mois) ---------- */
const GM_FILE = path.join(DATA_DIR, 'grapeminds.json');
let GM = { key: '', limit: 250, month: '', used: 0 };
try { Object.assign(GM, JSON.parse(fs.readFileSync(GM_FILE, 'utf8'))); } catch {}
const saveGM = () => writeAtomic(GM_FILE, GM, 0o600);
const gmKey = () => GM.key || process.env.GRAPEMINDS_API_KEY || '';
const gmBase = () => (process.env.GRAPEMINDS_URL || 'https://api.grapeminds.eu/public/v1').replace(/\/+$/, '');
const gmMonth = () => new Date().toISOString().slice(0, 7);
const gmUsed = () => GM.month === gmMonth() ? GM.used : 0;
const GM_CACHE = new Map();
const gmErr = (msg, status, extra) => Object.assign(new Error(msg), { status, ...extra });
async function gmGet(pth, lang, fresh) {
  const ck = pth + '|' + lang, hit = GM_CACHE.get(ck);
  if (!fresh && hit && hit.t > Date.now() - 864e5) return hit.v;
  if (!gmKey()) throw gmErr('Aucune clé Grapeminds : ajoutez-la dans Configuration > IA et API.', 400);
  if (gmUsed() >= GM.limit) throw gmErr(`Limite mensuelle atteinte (${GM.limit} requêtes). Vous pouvez la modifier dans Configuration > IA et API si votre forfait le permet.`, 429);
  if (GM.month !== gmMonth()) { GM.month = gmMonth(); GM.used = 0; }
  GM.used++; saveGM();
  let r;
  try { r = await fetch(gmBase() + pth, { headers: { Authorization: 'Bearer ' + gmKey(), Accept: 'application/json', 'Accept-Language': lang || 'fr', 'User-Agent': 'DomoCave/' + APP_VERSION }, signal: AbortSignal.timeout(10000) }); }
  catch (e) { throw gmErr('Grapeminds injoignable : ' + (e.cause?.code || e.message), 502); }
  const j = await r.json().catch(() => ({}));
  if (r.status === 404 && j && j.generating) throw gmErr('Grapeminds prépare cette fiche : réessayez dans une trentaine de secondes.', 404, { generating: true });
  if (r.status === 404) throw gmErr('Introuvable chez Grapeminds.', 404);
  if (r.status === 401 || r.status === 403) throw gmErr('Clé Grapeminds refusée (vérifiez-la dans Configuration > IA et API).', 502);
  if (r.status === 429) throw gmErr('Grapeminds limite les requêtes (HTTP 429) : réessayez plus tard.', 502);
  if (!r.ok) throw gmErr('Grapeminds : HTTP ' + r.status, 502);
  GM_CACHE.set(ck, { t: Date.now(), v: j }); if (GM_CACHE.size > 300) GM_CACHE.delete(GM_CACHE.keys().next().value);
  return j;
}
const gmColor = c => { c = String(c || '').toLowerCase(); return /ros[eé]|pink/.test(c) ? 'rosé' : /spark|p[ée]till|effervesc|sekt|schaum/.test(c) ? 'pétillant' : /red|rouge|rot\b|tinto/.test(c) ? 'rouge' : /white|blanc|wei[sß]|blanco/.test(c) ? 'blanc' : ''; };
const gmTxt = o => o && typeof o === 'object' ? String(o.text || '').trim() : String(o || '').trim();
const gmCountry = c => { c = String(c || '').trim(); if (/^[A-Za-z]{2}$/.test(c)) { try { return new Intl.DisplayNames(['fr'], { type: 'region' }).of(c.toUpperCase()) || c; } catch {} } return c; };
function gmFields(w, dp, vintage) {   // correspondance prudente : on ne remplit que ce que la réponse contient réellement
  const o = {}, hints = [], str = (v, n) => String(v || '').trim().slice(0, n);
  const prod = w.producer && (w.producer.display_name || w.producer.name) || w.producer_display_name || w.producer_name;
  if (prod) o.producer = str(prod, 120);
  if (w.region && w.region.name) o.region = str(w.region.name, 120);
  if (w.region && w.region.country) o.country = str(gmCountry(w.region.country), 60);
  if (Array.isArray(w.grapes) && w.grapes.length) o.grape = w.grapes.map(g => str(g && g.name, 60)).filter(Boolean).join(', ').slice(0, 200);
  const col = gmColor(w.color || w.type); if (col) o.color = col;
  const pr = gmTxt(w.pairing); if (pr) o.pairings = str(pr, 600);
  const ta = gmTxt(w.tasting_notes); if (ta) o.tasting = str(ta, 900);
  if (dp && dp.from != null && dp.to != null) {
    let a = +dp.from, b = +dp.to; const v = parseInt(vintage, 10);
    if (a >= 1900 && b >= 1900) o.window = a + '–' + b;
    else if (v >= 1900 && a >= 0 && b >= a && b < 200) { o.window = (v + a) + '–' + (v + b); hints.push('Période de garde calculée à partir du millésime (de ' + a + ' à ' + b + ' ans) : à vérifier.'); }
    else hints.push('Période de garde fournie en années après le millésime (' + a + ' à ' + b + ' ans) : renseignez le millésime pour la calculer.');
  }
  return { fields: o, hints };
}

/* ---------- Helpers API ---------- */
const FIELDS = ['barcode', 'name', 'producer', 'vintage', 'color', 'region', 'appellation', 'grape', 'country', 'volume', 'image', 'notes', 'price', 'priceMin', 'priceMax', 'rating', 'pairings', 'tasting', 'window', 'temp', 'aeration', 'infoSources', 'alcohol'];
const readBody = req => new Promise((ok, ko) => {
  let s = ''; req.on('data', c => { s += c; if (s.length > 20e6) { req.destroy(); ko(new Error('Requête trop volumineuse')); } });
  req.on('end', () => { try { ok(s ? JSON.parse(s) : {}); } catch (e) { ko(e); } });
});

/* ---------- Recherche à partir de l'étiquette ---------- */
const WINEISH = /wine|vin\b|vins\b|champagne|alcoholic|spirit|beer|bière|cidre|cider/i;
const offRow = p => {
  const name = p.product_name || '', brands = Array.isArray(p.brands) ? p.brands.join(', ') : (p.brands || '');
  const cats = Array.isArray(p.categories_tags) ? p.categories_tags.join(' ') : (p.categories || '');
  const ctry = Array.isArray(p.countries_tags) ? p.countries_tags.map(c => c.replace(/^en:/, '')).join(', ') : (p.countries || '').replace(/^en:/, '');
  return { name, cats, row: {
    barcode: p.code || '', name, producer: brands, volume: p.quantity || '', country: ctry, region: Array.isArray(p.origins_tags) ? p.origins_tags.map(c => c.replace(/^en:/, '')).join(', ') : (p.origins || ''),
    image: p.image_front_url || p.image_url || '', vintage: (name.match(/\b(19[5-9]\d|20[0-3]\d)\b/) || [])[1] || '', color: guessColor(name + ' ' + cats)
  } };
};
const offCache = new Map();
async function searchOFF(q) {   // recherche texte : moteur dédié d'abord, ancienne recherche en secours
  const hit = offCache.get(q); if (hit && Date.now() - hit.t < 10 * 60e3) return hit.v;
  let rows = null, err = null;
  try {   // 1) Search-a-licious (le moteur de recherche texte officiel)
    const j = await getRetry('https://search.openfoodfacts.org/search?page_size=25&langs=fr,en&fields=code,product_name,brands,quantity,countries_tags,origins_tags,categories_tags,image_front_url&q=' + encodeURIComponent(q));
    rows = (j.hits || []).map(offRow).filter(x => x.name && WINEISH.test(x.cats + ' ' + x.name));
  } catch (e) { err = e; }
  if (rows === null) try {   // 2) ancienne recherche
    const j = await getRetry('https://world.openfoodfacts.org/cgi/search.pl?action=process&json=1&page_size=12&search_simple=1&tagtype_0=categories&tag_contains_0=contains&tag_0=wines'
      + '&fields=code,product_name,brands,quantity,countries,origins,image_front_url,categories&search_terms=' + encodeURIComponent(q), 1);
    rows = (j.products || []).map(offRow).filter(x => x.name); err = null;
  } catch (e) { err = err || e; }
  if (rows === null) throw err;
  const v = rows.slice(0, 12).map(x => x.row);
  offCache.set(q, { t: Date.now(), v });
  return v;
}
async function labelSearch(queries) {
  const diag = [], tried = [];
  let results = [];
  for (const q of queries.slice(0, 3)) {
    if (!q) continue;
    tried.push(q);
    try { results = await searchOFF(q); } catch (e) { diag.push(offMsg(e)); break; }
    if (results.length) break;
    diag.push('Aucun résultat pour « ' + q + ' »');
  }
  return { results, tried, diag };
}
/* Recherche d'un code-barres à partir du nom, du domaine et du millésime : base locale, cave, puis Open Food Facts */
const bcToks = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(t => t.length > 1 && !/^(chateau|domaine|vin|vins|de|du|la|le|les|des|et|cl|ml|aoc|aop|igp)$/.test(t));
const bcOverlap = (a, b) => { const A = new Set(bcToks(a)), B = new Set(bcToks(b)); if (!A.size || !B.size) return 0; let n = 0; for (const t of A) if (B.has(t)) n++; return n / Math.min(A.size, B.size); };
async function barcodeSearch(w) {
  const name = String(w.name || '').trim(), prod = String(w.producer || '').trim(), vint = String(w.vintage || '').trim(), id = [name, prod].join(' ');
  const seen = new Set(), local = [];
  const add = (code, e, src) => { if (!/^\d{6,14}$/.test(String(code || '')) || seen.has(code)) return; if (bcOverlap(id, [e.name, e.producer].join(' ')) < 0.6) return; seen.add(code); local.push({ barcode: code, name: e.name || '', producer: e.producer || '', vintage: e.vintage || '', volume: e.volume || '', src }); };
  for (const [code, e] of Object.entries(db.catalog || {})) add(code, e, 'base locale');
  for (const b of db.bottles) add(b.barcode, b, 'votre cave');
  const queries = [...new Set([[name, prod, vint].filter(Boolean).join(' '), [name, prod].filter(Boolean).join(' '), name].filter(Boolean))];
  let online = [], diag = [];
  if (queries.length) {
    const r = await labelSearch(queries); diag = r.diag;
    online = r.results.filter(x => x.barcode && !seen.has(x.barcode)).map(x => ({ ...x, score: bcOverlap(id, [x.name, x.producer].join(' ')) })).filter(x => x.score >= 0.34).sort((a, b) => b.score - a.score).slice(0, 8)
      .map(x => ({ barcode: x.barcode, name: x.name, producer: x.producer, vintage: x.vintage, volume: x.volume, image: x.image, src: 'Open Food Facts' }));
  }
  return { local, online, diag };
}
const VISION_PROMPT = "Voici la photo d'une étiquette de bouteille de vin. Lis-la et réponds UNIQUEMENT par un objet JSON avec ces clés : "
  + 'name (nom de la cuvée ou du château), producer (domaine ou producteur), vintage (année sur 4 chiffres, ou ""), '
  + 'color (rouge, blanc, rosé ou effervescent, ou ""), region (région viticole, ex. Loire), appellation (ex. Chinon, Pauillac), grape (cépages), country (pays), '
  + 'volume (par exemple "75 cl"), notes (alcool ou autre mention utile). Mets "" pour toute information non visible ; n\'invente rien.';
async function visionLabel(dataUrl) {   // optionnel : nécessite ANTHROPIC_API_KEY
  const key = claudeKey();
  if (!key) throw new Error('Clé Claude non définie (Configuration, onglet IA)');
  const m = String(dataUrl).match(/^data:(image\/(?:jpeg|png|webp|gif));base64,(.+)$/);
  if (!m) throw new Error('Image invalide');
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST', signal: AbortSignal.timeout(40000),
    headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({
      model: claudeModel(), max_tokens: 700,
      messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: m[1], data: m[2] } }, { type: 'text', text: VISION_PROMPT }] }]
    })
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((j.error && j.error.message) || 'HTTP ' + r.status);
  const txt = (j.content || []).map(c => c.text || '').join('');
  const o = txt.match(/\{[\s\S]*\}/);
  if (!o) throw new Error('Réponse inattendue');
  const f = JSON.parse(o[0]), out = {};
  for (const k of ['name', 'producer', 'vintage', 'color', 'region', 'appellation', 'grape', 'country', 'volume', 'notes']) out[k] = String(f[k] ?? '').trim();
  return out;
}

/* Fiche détaillée : Claude + recherche web (nécessite ANTHROPIC_API_KEY). Les sources consultées sont renvoyées pour vérification. */
const RDESC = {
  price: '"price" (prix public indicatif en euros, ex. "45 € (35–60 €)", avec la source)',
  priceMin: '"priceMin" (le prix public le plus bas relevé, en euros, nombre seul, ex. 32)',
  priceMax: '"priceMax" (le prix public le plus haut relevé, en euros, nombre seul, ex. 45 ; si une seule source ou un seul prix, mets la même valeur que priceMin)',
  rating: '"rating" (notes d\'utilisateurs ou de critiques, ex. "4,2/5 sur Vivino (12 000 avis) · 94/100 Parker")',
  pairings: '"pairings" (accords mets-vins, 3 à 6 idées courtes)',
  tasting: '"tasting" (description de dégustation en 1 ou 2 phrases)',
  window: '"window" (période de garde, ex. "2025–2040")',
  temp: '"temp" (température de service, ex. "16–18 °C")',
  aeration: '"aeration" (temps d\'aération ou de carafage conseillé, ex. "30 min", "1 à 2 h", "inutile" ; vide si tu ne sais pas)',
  alcohol: '"alcohol" (degré d\'alcool en % vol, ex. "13,5")',
  producer: '"producer"', region: '"region" (région viticole, ex. "Loire", "Bordeaux", "Languedoc")', appellation: '"appellation" (appellation d\'origine, ex. "Chinon", "Pauillac", "IGP Pays d\'Oc", "Vin de France")', grape: '"grape" (cépages)', country: '"country"',
  color: '"color" (rouge, blanc, rosé ou effervescent)', volume: '"volume" (ex. "75 cl")'
};
const RFIELDS = Object.keys(RDESC);
const RESEARCH_PROMPT = w => {
  let only = Array.isArray(w.only) && w.only.length ? w.only.filter(k => RDESC[k]) : RFIELDS;
  if (only.includes('price')) only = [...new Set([...only, 'priceMin', 'priceMax'])];   // le prix s'accompagne toujours de sa fourchette
  const id = [w.name, w.producer, w.vintage, w.color, w.appellation, w.region, w.country, w.grape].filter(Boolean).join(' · ');
  return `Tu es sommelier-documentaliste. Fais de VRAIES recherches web pour compléter la fiche de ce vin, puis réponds UNIQUEMENT par un objet JSON (sans texte autour, sans markdown).
Vin : ${id}${w.volume ? '\nContenance : ' + String(w.volume).trim() : ''}
Méthode : lance plusieurs recherches (nom + producteur + millésime ; puis variantes plus courtes si rien) sur des sources variées : site du domaine, Vivino, Wine-Searcher, iDealwine, Twil, Hachette, La Revue du Vin de France, cavistes en ligne, interprofession de l'appellation. Recoupe les sources. Si le millésime exact est introuvable, utilise le même vin d'un millésime voisin et dis-le.
Clés attendues (et seulement celles-ci) : ${only.map(k => RDESC[k]).join(', ')}.
Règles :
- Contenance : ${w.volume ? 'ce vin est en « ' + String(w.volume).trim() + ' ». Les prix relevés, la période de garde et les notes doivent correspondre à CETTE contenance (un magnum coûte plus cher et se garde plus longtemps qu\'une bouteille de 75 cl) ; si tu ne trouves le prix qu\'en 75 cl, ne le recopie pas tel quel : précise-le ou mets "".' : 'non précisée : suppose une bouteille de 75 cl.'}
- Prix et notes : uniquement ce que tu as lu dans une source ; jamais inventés ; indique la source entre parenthèses. Pour le prix, donne la fourchette réellement relevée (plus bas / plus haut).
- Région, appellation, cépages, pays, couleur, degré, température de service, période de garde, dégustation, accords : tu peux compléter avec les connaissances établies sur l'appellation et le cépage quand le web ne dit rien de précis sur cette cuvée (reste sobre, pas de détail inventé sur la cuvée).
- Mets "" seulement si l'information est vraiment introuvable ; ne renvoie jamais tout vide sans avoir fait au moins 3 recherches.
- Textes en français, courts.`;
};
function parseResearch(txt, sources) {
  const o = String(txt).match(/\{[\s\S]*\}/);
  if (!o) throw new Error('Réponse inattendue (pas de JSON)');
  const f = JSON.parse(o[0]), out = {};
  for (const k of RFIELDS) out[k] = Array.isArray(f[k]) ? f[k].join(', ') : String(f[k] ?? '').trim();
  // fourchette de prix : nombres seuls ; une seule valeur => mini = maxi ; à défaut on la lit dans le texte du prix (« 45 € (35–60 €) »)
  const nums = t => (String(t).replace(/(\d)[\s\u202f](?=\d{3}\b)/g, '$1').match(/\d+(?:[.,]\d+)?/g) || []).map(x => parseFloat(x.replace(',', '.'))).filter(x => x > 0);
  let lo = nums(out.priceMin)[0], hi = nums(out.priceMax)[0];
  if (lo === undefined && hi === undefined) { const all = nums(out.price); if (all.length) { lo = Math.min(...all); hi = Math.max(...all); } }
  if (lo === undefined) lo = hi; if (hi === undefined) hi = lo;
  if (lo !== undefined && hi < lo) [lo, hi] = [hi, lo];
  out.priceMin = lo === undefined ? '' : String(lo); out.priceMax = hi === undefined ? '' : String(hi);
  if (!RFIELDS.some(k => k !== 'priceMin' && k !== 'priceMax' && out[k]) ) throw new Error('Aucune information trouvée pour ce vin (essayez en précisant producteur, appellation et millésime)');
  out.sources = [...(sources || [])].slice(0, 8).map(([url, title]) => ({ url, title }));
  return out;
}
const AI_KEYS = { gemini: geminiKey, claude: claudeKey, mistral: mistralKey };
const researchProvider = () => AI.provider === 'none' ? '' : AI_KEYS[AI.provider] ? (AI_KEYS[AI.provider]() ? AI.provider : '') : ['gemini', 'claude', 'mistral'].find(k => AI_KEYS[k]()) || '';   // « auto » : Gemini, puis Claude, puis Mistral selon la clé disponible
async function researchGemini(w, pr = RESEARCH_PROMPT, ps = parseResearch) {
  const model = geminiModel();
  const r = await fetch(`${process.env.GEMINI_URL || 'https://generativelanguage.googleapis.com'}/v1beta/models/${model}:generateContent`, {
    method: 'POST', signal: AbortSignal.timeout(120000),
    headers: { 'content-type': 'application/json', 'x-goog-api-key': geminiKey() },
    body: JSON.stringify({ contents: [{ parts: [{ text: pr(w) }] }], tools: [{ google_search: {} }] })
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(((j.error && j.error.message) || 'HTTP ' + r.status) + (r.status === 404 ? ' (modèle introuvable : définissez GEMINI_MODEL)' : r.status === 429 ? ' (quota gratuit atteint : réessayez plus tard ou utilisez le copier-coller)' : ''));
  const cand = (j.candidates || [])[0] || {}, sources = new Map();
  for (const c of (cand.groundingMetadata && cand.groundingMetadata.groundingChunks) || []) if (c.web && c.web.uri) sources.set(c.web.uri, c.web.title || c.web.uri);
  return ps(((cand.content && cand.content.parts) || []).map(p => p.text || '').join(''), sources);
}
async function researchClaude(w, pr = RESEARCH_PROMPT, ps = parseResearch) {
  const key = claudeKey();
  const messages = [{ role: 'user', content: pr(w) }], sources = new Map();
  let txt = '';
  for (let turn = 0; turn < 6; turn++) {
    const r = await fetch((process.env.ANTHROPIC_URL || 'https://api.anthropic.com') + '/v1/messages', {
      method: 'POST', signal: AbortSignal.timeout(120000),
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: claudeModel(), max_tokens: 4000, messages,
        tools: [{ type: 'web_search_20250305', name: 'web_search', max_uses: 8, user_location: { type: 'approximate', country: 'FR', timezone: 'Europe/Paris' } }] })
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error((j.error && j.error.message) || 'HTTP ' + r.status);
    for (const c of j.content || []) {
      if (c.type === 'web_search_tool_result' && Array.isArray(c.content)) for (const x of c.content) if (x.url) sources.set(x.url, x.title || x.url);
      if (c.type === 'text') { txt += c.text || ''; for (const ct of c.citations || []) if (ct.url) sources.set(ct.url, ct.title || ct.url); }
    }
    if (j.stop_reason !== 'pause_turn') break;
    messages.push({ role: 'assistant', content: j.content });
  }
  return ps(txt, sources);
}
async function researchMistral(w, pr = RESEARCH_PROMPT, ps = parseResearch) {   // API Conversations de Mistral avec l'outil intégré web_search (les sources viennent des fragments « tool_reference »)
  const r = await fetch((process.env.MISTRAL_URL || 'https://api.mistral.ai') + '/v1/conversations', {
    method: 'POST', signal: AbortSignal.timeout(120000),
    headers: { 'content-type': 'application/json', authorization: 'Bearer ' + mistralKey() },
    body: JSON.stringify({ model: mistralModel(), inputs: [{ role: 'user', content: pr(w) }], tools: [{ type: 'web_search' }], store: false })
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(mistralErr(j, r.status));
  const sources = new Map(); let txt = '';
  for (const o of j.outputs || []) if (o && o.type === 'message.output') {
    if (typeof o.content === 'string') txt += o.content;
    else for (const c of o.content || []) { if (c.type === 'text') txt += c.text || ''; else if (c.type === 'tool_reference' && c.url) sources.set(c.url, c.title || c.url); }
  }
  return ps(txt, sources);
}
const mistralErr = (j, st) => (typeof j.message === 'string' ? j.message : j.error && j.error.message ? j.error.message : typeof j.detail === 'string' ? j.detail : 'HTTP ' + st) + (st === 401 ? ' (clé refusée)' : st === 429 ? ' (limite atteinte : réessayez plus tard ou utilisez le copier-coller)' : '');
const RESEARCHERS = { gemini: researchGemini, claude: researchClaude, mistral: researchMistral };
const researchWith = (w, pr, ps) => RESEARCHERS[researchProvider()] ? RESEARCHERS[researchProvider()](w, pr, ps) : Promise.reject(new Error('Aucune clé API définie'));
const researchWine = w => researchWith(w);

/* ── Bonnes affaires : recherche en ligne d'offres pour un vin de la liste de courses ── */
const DEALS_PROMPT = w => {
  const id = [w.appellation, w.color, w.region].filter(Boolean).join(' · ');
  return `Tu es acheteur-sommelier. Fais de VRAIES recherches web (France, prix TTC en euros, bouteilles 75 cl sauf mention) pour trouver de BONNES AFFAIRES actuellement en vente sur : ${id}${w.budget ? '\nBudget maximum par bouteille : ' + w.budget + ' €' : ''}.
Sources à parcourir : cavistes et sites en ligne (iDealwine, Vinatis, Twil, Wine-Searcher, Millésima, V and B, Nicolas, Cdiscount, Auchan/Carrefour/Leclerc foires aux vins, ventes privées), puis compare avec le prix habituel du même vin ailleurs.
Réponds UNIQUEMENT par un objet JSON (sans texte autour, sans markdown) de la forme :
{"offers":[{"wine":"nom de la cuvée","producer":"domaine","vintage":"2019","price":18.5,"merchant":"site ou enseigne","url":"adresse exacte de la page de l'offre","refPrice":26,"refSource":"où tu as lu le prix habituel","why":"2 à 3 phrases"}],"note":"remarque courte éventuelle"}
Règles :
- 3 à 5 offres maximum, de la plus intéressante à la moins intéressante. Mieux vaut 1 offre sûre que 5 douteuses ; liste vide si tu n'en trouves aucune.
- price et refPrice : nombres seuls, en euros, relevés dans une page que tu as réellement consultée ; jamais estimés. Sans prix de comparaison lu, mets refPrice à 0.
- url : l'adresse de la page où l'offre figure, jamais inventée ni reconstruite de mémoire.
- why : l'argument chiffré et vérifiable qui fait la bonne affaire (écart avec le prix habituel, note d'un guide ou de Vivino, millésime à maturité, promotion limitée, petit domaine sous-coté, caisse dégressive…). N'invente aucune note ni remise. Signale si c'est une promotion à durée limitée ou des frais de port à prévoir.
- Écarte les vins défectueux ou trop anciens, les prix hors contenance 75 cl non précisés et les offres sans stock.
- Textes en français, courts.`;
};
function parseDeals(txt, sources) {
  const o = String(txt).match(/\{[\s\S]*\}/);
  if (!o) throw new Error('Réponse inattendue (pas de JSON)');
  const f = JSON.parse(o[0]), num = v => { const n = parseFloat(String(v ?? '').replace(/\s/g, '').replace(',', '.').replace(/[^\d.]/g, '')); return n > 0 && n < 100000 ? Math.round(n * 100) / 100 : 0; };
  const src = [...(sources || [])].map(([url, title]) => ({ url, title })), hosts = new Set();
  for (const x of src) { try { const h = new URL(x.url).hostname.replace(/^www\./, ''); if (!/vertexaisearch|googleusercontent/.test(h)) hosts.add(h); } catch {} }
  const offers = [];
  for (const x of Array.isArray(f.offers) ? f.offers : []) {
    const price = num(x.price); let url = '', host = '';
    try { const u = new URL(String(x.url || '').trim()); if (/^https?:$/.test(u.protocol)) { url = u.href; host = u.hostname.replace(/^www\./, ''); } } catch {}
    if (!price || !url || !String(x.wine || x.producer || '').trim()) continue;   // une offre sans prix ni lien vérifiable n'est pas une offre
    let ref = num(x.refPrice); if (ref && ref <= price) ref = 0;
    offers.push({ wine: String(x.wine || '').trim().slice(0, 120), producer: String(x.producer || '').trim().slice(0, 100), vintage: String(x.vintage || '').trim().slice(0, 10), price, merchant: String(x.merchant || host).trim().slice(0, 60), url,
      refPrice: ref, refSource: ref ? String(x.refSource || '').trim().slice(0, 120) : '', gain: ref ? Math.round(100 * (ref - price) / ref) : 0, why: String(x.why || '').trim().slice(0, 600),
      checked: hosts.size ? [...hosts].some(h => host === h || host.endsWith('.' + h) || h.endsWith('.' + host)) : null });
    if (offers.length >= 6) break;
  }
  return { offers, note: String(f.note || '').trim().slice(0, 300), sources: src.slice(0, 8) };
}
const dealsWine = w => researchWith(w, DEALS_PROMPT, parseDeals);

/* Recherche directe (sans IA) : pages de recherche de sites marchands, lecture des données structurées schema.org (JSON-LD) quand le site en fournit.
   Aucune offre n'est inventée : seuls les produits réellement lus (nom, prix, lien) sont retenus ; l'argument est calculé (écart avec la médiane des offres lues). */
const DEAL_SITES = (() => { try { const e = JSON.parse(process.env.DEALS_SITES || 'null'); if (Array.isArray(e) && e.length) return e; } catch {} return [
  { name: 'Vinatis', url: 'https://www.vinatis.com/recherche?search_query={q}' },
  { name: 'iDealwine', url: 'https://www.idealwine.com/fr/recherche?q={q}' },
  { name: 'Twil', url: 'https://www.twil.fr/recherche?q={q}' }]; })();
const normTxt = x => String(x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
function ldProducts(html) {
  const out = [], walk = n => {
    if (!n || typeof n !== 'object') return;
    if (Array.isArray(n)) return n.forEach(walk);
    const t = [].concat(n['@type'] || []).join(' ');
    if (/Product/.test(t) && n.name) {
      const o = [].concat(n.offers || []).flatMap(x => x && x.offers ? [].concat(x.offers) : [x]).filter(Boolean)[0] || {};
      const price = parseFloat(String(o.price ?? o.lowPrice ?? '').replace(',', '.'));
      const brand = typeof n.brand === 'string' ? n.brand : (n.brand && n.brand.name) || '';
      out.push({ name: String(n.name), brand: String(brand), price, url: n.url || o.url || '', cur: o.priceCurrency || 'EUR', avail: String(o.availability || '') });
    }
    for (const k of ['@graph', 'itemListElement', 'item', 'mainEntity']) if (n[k]) walk(n[k]);
  };
  for (const m of String(html).matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) { try { walk(JSON.parse(m[1].trim())); } catch {} }
  return out;
}
async function dealsDirect(w) {
  const app = String(w.appellation || ''), main = app.split(/[(,]| ou /)[0].trim(), words = normTxt(main).split(/[^a-z0-9]+/).filter(x => x.length >= 4);
  if (!words.length) throw new Error('Appellation trop courte pour une recherche');
  const budget = parseFloat(w.budget) > 0 ? parseFloat(w.budget) : 0, diag = [], found = [];
  await Promise.all(DEAL_SITES.map(async site => {
    try {
      const u = new URL(site.url.replace('{q}', encodeURIComponent(main + ' ' + (w.color || '')).trim()));
      const r = await fetch(u, { signal: AbortSignal.timeout(15000), redirect: 'follow', headers: { 'user-agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/124 Safari/537.36', 'accept': 'text/html,application/xhtml+xml', 'accept-language': 'fr-FR,fr;q=0.9' } });
      if (!r.ok) return diag.push({ site: site.name, status: 'inaccessible (HTTP ' + r.status + ')' });
      const html = (await r.text()).slice(0, 3e6), prods = ldProducts(html);
      if (!prods.length) return diag.push({ site: site.name, status: 'aucune donnée de prix exploitable sur cette page' });
      let n = 0;
      for (const p of prods) {
        const nm = normTxt(p.name + ' ' + p.brand);
        if (!(p.price > 2 && p.price < 5000) || p.cur !== 'EUR' || !words.some(x => nm.includes(x)) || /outofstock|soldout/i.test(p.avail)) continue;
        let url = ''; try { const uu = new URL(p.url, u); if (/^https?:$/.test(uu.protocol)) url = uu.href; } catch {}
        if (!url) continue;
        found.push({ wine: p.name.slice(0, 120), producer: p.brand.slice(0, 100), price: Math.round(p.price * 100) / 100, merchant: site.name, url }); n++;
      }
      diag.push({ site: site.name, status: n + ' offre(s) lue(s)' });
    } catch (e) { diag.push({ site: site.name, status: 'échec : ' + (e.name === 'TimeoutError' ? 'délai dépassé' : e.message) }); }
  }));
  if (!found.length) return { offers: [], note: '', sources: [], diag };
  const ps = found.map(x => x.price).sort((a, b) => a - b), med = ps.length % 2 ? ps[(ps.length - 1) / 2] : (ps[ps.length / 2 - 1] + ps[ps.length / 2]) / 2, ref = parseFloat(w.cavePrice) > 0 ? parseFloat(w.cavePrice) : 0;
  const seen = new Set(), offers = found.filter(x => !budget || x.price <= budget).filter(x => !seen.has(x.url) && seen.add(x.url)).sort((a, b) => a.price - b.price).slice(0, 6).map(x => {
    const gain = found.length >= 3 && med > x.price ? Math.round(100 * (med - x.price) / med) : 0, why = [];
    if (found.length >= 3) why.push(gain >= 5 ? `${x.price} € contre une médiane de ${Math.round(med * 100) / 100} € parmi ${found.length} offres lues aujourd'hui pour cette appellation (−${gain} %).` : `Dans la moyenne basse des ${found.length} offres lues aujourd'hui (médiane ${Math.round(med * 100) / 100} €) : pas de remise marquée.`);
    else why.push(`Seulement ${found.length} offre(s) lue(s) : pas assez pour comparer sérieusement.`);
    if (ref) why.push(x.price <= ref ? `Inférieur ou égal à ce que vous payez d'habitude pour cette appellation (≈ ${ref} €).` : `Plus cher que votre prix moyen habituel pour cette appellation (≈ ${ref} €).`);
    if (budget) why.push(`Dans votre budget (≤ ${budget} €).`);
    return { ...x, vintage: '', refPrice: gain ? Math.round(med * 100) / 100 : 0, refSource: gain ? 'médiane des offres lues' : '', gain, why: why.join(' '), checked: true };
  });
  return { offers, note: found.length + ' offre(s) lue(s) au total sur ' + new Set(found.map(x => x.merchant)).size + ' site(s). Résultats bruts de pages de recherche : le millésime et la contenance ne sont pas toujours précisés, ouvrez la fiche avant d\'acheter.', sources: [], diag };
}
function checkSlot(rackId, row, col, exceptId) {
  const r = db.racks.find(x => x.id === rackId);
  if (!r) return 'Casier inconnu';
  if (!Number.isInteger(row) || !Number.isInteger(col)) return 'Emplacement invalide';
  if (!(row >= 0 && row < r.rows && col >= 0 && col < r.cols)) return 'Emplacement hors du casier';
  if (db.bottles.some(b => b.status === 'in' && b.id !== exceptId && b.rack === rackId && b.row === row && b.col === col))
    return 'Emplacement déjà occupé';
  return null;
}
const clamp = v => Math.max(1, Math.min(30, parseInt(v) || 1));

const STARTED = Date.now();
let APP_VERSION = '0.3.0'; try { APP_VERSION = String(JSON.parse(fs.readFileSync(path.join(__dirname, 'package.json'), 'utf8')).version || APP_VERSION); } catch {}   // numéro de version : celui de package.json

/* ---------- Vérification de mise à jour (dépôt GitHub) ----------
   Uniquement à la demande (bouton Configuration > Version). Seule l'adresse IP du serveur est visible de GitHub : aucune donnée de la cave n'est envoyée. */
const UPDATE_REPO = 'abarthau/domocave';
const semver = v => { const m = /^v?(\d+)\.(\d+)\.(\d+)/.exec(String(v || '')); return m ? [+m[1], +m[2], +m[3]] : null; };
const semverGt = (a, b) => { const x = semver(a), y = semver(b); if (!x || !y) return false; for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
let UPD_CACHE = null;   // { t, data } : évite de solliciter GitHub plus d'une fois toutes les 10 minutes
async function checkUpdate(force) {
  if (!force && UPD_CACHE && Date.now() - UPD_CACHE.t < 6e5) return UPD_CACHE.data;
  const page = `https://github.com/${UPDATE_REPO}/releases`;
  const r = await fetch((process.env.UPDATE_URL || `https://api.github.com/repos/${UPDATE_REPO}/releases/latest`), { headers: { 'User-Agent': 'DomoCave/' + APP_VERSION, accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(10000) });
  let data;
  if (r.status === 404) data = { current: APP_VERSION, latest: null, newer: false, url: page, none: true };
  else if (!r.ok) { const e = new Error(r.status === 403 || r.status === 429 ? 'GitHub limite les requêtes : réessayez dans quelques minutes.' : 'GitHub a répondu HTTP ' + r.status); throw e; }
  else {
    const j = await r.json(), tag = String(j.tag_name || ''), ok = semver(tag);
    if (!ok) throw new Error('Réponse de GitHub inattendue.');
    const u = String(j.html_url || ''), notes = String(j.body || '').replace(/\r/g, '').slice(0, 1500);
    data = { current: APP_VERSION, latest: ok.join('.'), newer: semverGt(tag, APP_VERSION), url: u.startsWith(`https://github.com/${UPDATE_REPO}/`) ? u : page, name: String(j.name || tag).slice(0, 120), published: String(j.published_at || '').slice(0, 10), notes };
  }
  data.checkedAt = Date.now(); UPD_CACHE = { t: Date.now(), data }; return data;
}
// fichiers surveillés pour le bandeau « mise à jour disponible » : server.js + tout le dossier public (détecté à chaque appel, donc les nouveaux fichiers sont inclus sans rien lister)
const watchedFiles = () => { const out = ['server.js']; try { for (const f of fs.readdirSync(path.join(__dirname, 'public'))) if (/\.(js|css|html|svg)$/i.test(f)) out.push('public/' + f); } catch {} return out; };
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.gz': 'application/gzip', '.txt': 'text/plain; charset=utf-8' };

/* ---------- Sauvegarde sur un partage Samba (SMB) : s'appuie sur « smbclient » (paquet samba-client), sans dépendance Node ---------- */
const SMB_FILE = path.join(DATA_DIR, 'smb.json');
let SMB = { auto: false, host: '', port: 445, share: '', dir: '', user: '', domain: '', pass: '', encPass: '', proto: '', keep: 30, lastOk: 0, lastDay: '', lastFile: '', lastPath: '', lastErr: '', lastTry: 0 };
try { Object.assign(SMB, JSON.parse(fs.readFileSync(SMB_FILE, 'utf8'))); } catch {}
const saveSmb = () => writeAtomic(SMB_FILE, SMB, 0o600);
let smbBusy = false;
const SMB_ERRS = [
  [/NT_STATUS_LOGON_FAILURE|NT_STATUS_WRONG_PASSWORD|NT_STATUS_NO_SUCH_USER/, 'identifiant ou mot de passe refusé par le serveur de fichiers'],
  [/NT_STATUS_ACCOUNT_DISABLED|NT_STATUS_ACCOUNT_LOCKED_OUT|NT_STATUS_PASSWORD_EXPIRED/, 'compte désactivé, verrouillé ou mot de passe expiré sur le serveur de fichiers'],
  [/NT_STATUS_ACCESS_DENIED/, "accès refusé : ce compte n'a pas le droit d'écrire dans ce partage ou ce dossier"],
  [/NT_STATUS_BAD_NETWORK_NAME/, 'partage introuvable : saisissez le nom du dossier partagé, pas son chemin sur le disque'],
  [/NT_STATUS_OBJECT_PATH_NOT_FOUND|NT_STATUS_OBJECT_NAME_NOT_FOUND/, 'sous-dossier introuvable dans le partage'],
  [/NT_STATUS_DISK_FULL|NT_STATUS_QUOTA_EXCEEDED/, 'plus de place sur le partage'],
  [/NT_STATUS_HOST_UNREACHABLE|NT_STATUS_NETWORK_UNREACHABLE|NT_STATUS_IO_TIMEOUT|NT_STATUS_CONNECTION_REFUSED|NT_STATUS_CONNECTION_DISCONNECTED/, "Serveur de fichiers injoignable : vérifiez l'adresse, que le serveur est allumé et que le service SMB (port 445) est activé"],
  [/protocol negotiation failed|NT_STATUS_INVALID_NETWORK_RESPONSE|NT_STATUS_PROTOCOL_UNREACHABLE|NT_STATUS_NOT_SUPPORTED/, 'versions SMB incompatibles : essayez une autre « Version SMB »'],
  [/NT_STATUS_BAD_NETWORK_PATH|NT_STATUS_UNSUCCESSFUL|Unable to connect|Connection to .* failed/, "connexion impossible : adresse introuvable ou service SMB inaccessible (essayez l'adresse IP du serveur de fichiers)"],
];
function smbErrText(r) {
  if (r.enoent) return "le client Samba (smbclient) n'est pas installé sur ce serveur";
  if (r.timeout) return 'délai dépassé : le serveur de fichiers ne répond pas';
  const out = String(r.out || ''), code = (out.match(/NT_STATUS_[A-Z0-9_]+/) || [''])[0];
  for (const [re, msg] of SMB_ERRS) if (re.test(out)) return msg + (code ? ` (${code})` : '');
  return (code || out.trim().split('\n').pop() || 'erreur inconnue').slice(0, 200);
}
function smbRun(cfg, cmd, ms = 30000, tag = 'smbclient') {
  return new Promise(resolve => {
    const args = [`//${cfg.host}/${cfg.share}`, '-p', String(cfg.port || 445), '-c', cmd];
    if (cfg.user) { args.push('-U', cfg.user); if (cfg.domain) args.push('-W', cfg.domain); } else args.push('-N');
    if (cfg.proto) { args.push('-m', cfg.proto); if (cfg.proto === 'NT1') args.push('--option=client min protocol=NT1'); }
    const t0 = Date.now(), scrub = x => cfg.pass ? String(x).split(cfg.pass).join('***') : String(x);
    log('info', `Samba [${tag}] → //${cfg.host}/${cfg.share} : ${scrub(cmd)}`, { port: cfg.port || 445, user: cfg.user || '(invité)', domain: cfg.domain || '', proto: cfg.proto || 'auto', timeoutMs: ms });
    return smbSpawn(args, { PASSWD: cfg.pass || '' }, ms, r => {
      const txt = scrub(r.out || '').trim().slice(0, 700);
      log(r.ok ? 'info' : 'warn', `Samba [${tag}] ← ${r.ok ? 'OK' : 'ÉCHEC'} (${r.enoent ? 'smbclient absent' : r.timeout ? 'délai dépassé' : 'code ' + r.code}, ${Date.now() - t0} ms)`, { sortie: txt });
      resolve(r);
    });
  });
}
function smbSpawn(args, env, ms, resolve) {
  let out = '', done = false, to = null; const fin = r => { if (done) return; done = true; clearTimeout(to); resolve(r); };
  let ch; try { ch = require('child_process').spawn('smbclient', args, { env: { ...process.env, ...env, LANG: 'C', LC_ALL: 'C' }, stdio: ['ignore', 'pipe', 'pipe'] }); } catch (e) { return fin({ ok: false, enoent: true, out: '' }); }
  ch.stdout.on('data', d => { if (out.length < 20000) out += d; }); ch.stderr.on('data', d => { if (out.length < 20000) out += d; });
  ch.on('error', e => fin({ ok: false, enoent: e.code === 'ENOENT', out: out + (e.code === 'ENOENT' ? '' : e.message) }));
  ch.on('close', code => fin({ ok: code === 0 && !/NT_STATUS_[A-Z0-9_]+/.test(out), code, out }));
  to = setTimeout(() => { try { ch.kill('SIGKILL'); } catch {} fin({ ok: false, timeout: true, out }); }, ms);
}
const smbVersion = () => new Promise(r => smbSpawn(['--version'], {}, 5000, x => r(x.enoent ? null : String(x.out).trim().replace(/^Version\s+/i, '') || 'installé')));
const smbReady = c => !!(c.host && c.share);
const smbDirPath = cfg => (cfg.dir ? cfg.dir + '/' : '');
const smbShown = (cfg, name) => `\\\\${cfg.host}\\${cfg.share}\\${cfg.dir ? cfg.dir.split('/').join('\\') + '\\' : ''}${name || ''}`;   // \\hôte\partage\dossier\fichier
/* Le dossier de destination doit déjà exister : il n'est jamais créé. Retourne null s'il existe, sinon le message d'erreur. */
async function smbCheckDir(cfg, tag) {
  if (!cfg.dir) return null;
  const r = await smbRun(cfg, `cd "${cfg.dir}"`, 30000, tag + ' : dossier');
  if (r.ok) return null;
  if (r.enoent || r.timeout || !/NT_STATUS_(OBJECT_NAME_NOT_FOUND|OBJECT_PATH_NOT_FOUND|NO_SUCH_FILE|NOT_A_DIRECTORY)/.test(r.out || '')) return smbErrText(r);
  return `le dossier de destination « ${cfg.dir} » n'existe pas dans le partage « ${cfg.share} » (créez-le sur le serveur de fichiers, ou videz le champ pour utiliser la racine du partage)`;
}
async function smbPrune(cfg) {
  if (!(cfg.keep > 0)) return 0;
  const r = await smbRun(cfg, `ls "${smbDirPath(cfg)}*.json"`, 30000, 'nettoyage : liste'); if (!r.ok) return 0;
  const names = [...r.out.matchAll(/^\s+((?:domocave|cavino|ma-cave)-[\w-]+\.json)\s/gm)].map(m => m[1]), ts = n => (n.match(/(\d{4}-\d\d-\d\d-\d\d-\d\d-\d\d)\.json$/) || [, ''])[1];
  names.sort((a, b) => ts(a).localeCompare(ts(b)) || a.localeCompare(b));
  const old = names.slice(0, Math.max(0, names.length - cfg.keep)).slice(0, 50); if (!old.length) return 0;
  log('info', `Samba nettoyage : ${old.length} ancienne(s) copie(s) à supprimer (conservées : ${cfg.keep})`, { supprimées: old });
  const d = await smbRun(cfg, old.map(n => `del "${smbDirPath(cfg)}${n}"`).join('; '), 30000, 'nettoyage : suppression'); return d.ok ? old.length : 0;
}
/* Copie chiffrée (AES-256-GCM, clé dérivée de la phrase par scrypt) : le fichier posé sur le serveur de fichiers est illisible sans la phrase. Format : { app, version, enc, salt, iv, tag, ct } en base64. */
function encryptBackup(obj, phrase) {
  const salt = crypto.randomBytes(16), iv = crypto.randomBytes(12), key = crypto.scryptSync(String(phrase), salt, 32), c = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ct = Buffer.concat([c.update(JSON.stringify(obj), 'utf8'), c.final()]);
  return { app: 'domocave', version: 1, enc: 'aes-256-gcm', kdf: 'scrypt', salt: salt.toString('base64'), iv: iv.toString('base64'), tag: c.getAuthTag().toString('base64'), ct: ct.toString('base64') };
}
function decryptBackup(env, phrase) {
  try {
    const key = crypto.scryptSync(String(phrase), Buffer.from(env.salt, 'base64'), 32), d = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(env.iv, 'base64'));
    d.setAuthTag(Buffer.from(env.tag, 'base64')); return JSON.parse(Buffer.concat([d.update(Buffer.from(env.ct, 'base64')), d.final()]).toString('utf8'));
  } catch { return null; }
}
async function smbSend(tag, cfg = SMB) {
  const os = require('os'), stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19), name = `domocave-${tag}-${stamp}.json`;
  const tmp = path.join(os.tmpdir(), 'cave-smb-' + require('crypto').randomBytes(6).toString('hex') + '.json');
  const payload = { app: 'domocave', version: 1, exportedAt: new Date().toISOString(), data: db };
  fs.writeFileSync(tmp, JSON.stringify(cfg.encPass ? encryptBackup(payload, cfg.encPass) : payload), { mode: 0o600 });
  try {
    log('info', `Samba envoi (${tag}) : ${name} → ${smbShown(cfg)}`, { octets: fs.statSync(tmp).size, bouteilles: (db.bottles || []).length, chiffrée: !!cfg.encPass });
    const de = await smbCheckDir(cfg, 'envoi'); if (de) { log('warn', 'Samba envoi annulé : ' + de); return { ok: false, error: de }; }
    const r = await smbRun(cfg, `put "${tmp}" "${smbDirPath(cfg)}${name}"`, 120000, 'envoi : copie');
    if (!r.ok) return { ok: false, error: smbErrText(r) };
    let pruned = 0; try { pruned = await smbPrune(cfg); } catch (e) { log('warn', 'Samba nettoyage : ' + e.message); }
    return { ok: true, name, pruned, path: smbShown(cfg, name), dir: smbShown(cfg) };
  } finally { try { fs.unlinkSync(tmp); } catch {} }
}
async function smbAuto() {          // chaque jour, une copie part sur le partage ; en cas d'échec on réessaie à l'heure suivante
  const today = new Date().toISOString().slice(0, 10);
  if (!SMB.auto || !smbReady(SMB) || SMB.lastDay === today || smbBusy) return;
  smbBusy = true; SMB.lastTry = Date.now(); log('info', 'Samba : envoi automatique quotidien (' + today + ')');
  try {
    const r = await smbSend('quotidienne');
    if (r.ok) { SMB.lastOk = Date.now(); SMB.lastDay = today; SMB.lastFile = r.name; SMB.lastPath = r.path; SMB.lastErr = ''; log('info', 'Sauvegarde Samba envoyée : ' + r.path + (r.pruned ? ` (${r.pruned} ancienne(s) supprimée(s))` : '')); notifyDomo({ kind: 'samba', ok: true, at: Date.now(), file: r.name, samba: { ok: true, path: r.path } }).catch(() => {}); }
    else { SMB.lastErr = r.error; log('warn', 'Sauvegarde Samba impossible : ' + r.error); notifyDomo({ kind: 'samba', ok: false, at: Date.now(), error: r.error, samba: { ok: false, error: r.error } }).catch(() => {}); }
  } catch (e) { SMB.lastErr = e.message; log('error', 'Sauvegarde Samba : ' + e.message); }
  finally { smbBusy = false; try { saveSmb(); } catch {} }
}
/* « À boire » : fenêtre de dégustation lue dans la fiche (années), état de maturité pour une année donnée */
const winOf = b => { const y = String(b.window || '').match(/(19|20)\d\d/g); return y ? { from: +y[0], to: +y[y.length - 1] } : null; };
const matOf = (b, yr) => { const t = String(b.window || ''), ys = (t.match(/\b(19|20)\d{2}\b/g) || []).map(Number); if (!ys.length) return 'unk'; let lo, hi; if (ys.length >= 2) { lo = Math.min(...ys); hi = Math.max(...ys); } else if (/avant|jusqu/i.test(t)) { lo = 0; hi = ys[0]; } else if (/depuis|partir|apr[eè]s|d[eè]s/i.test(t)) { lo = ys[0]; hi = 9999; } else lo = hi = ys[0]; if (yr < lo) return 'wait'; if (yr > hi) return 'past'; if (hi < 9999 && hi - yr <= 1) return 'soon'; return (hi - lo >= 4 && hi < 9999 && lo > 0 && Math.abs(yr - (lo + hi) / 2) <= (hi - lo) / 6) ? 'peak' : 'now'; };
const parsePrice = v => {
  const t = String(v ?? '').replace(/[\s\u00a0\u202f](?=\d{3}(?!\d))/g, ''), m = t.match(/\d+(?:[.,]\d+)*/);
  if (!m) return 0; let s = m[0];
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, ''); else s = s.replace(',', '.');
  const n = parseFloat(s); return Number.isFinite(n) ? n : 0;
};
const priceOf = b => parsePrice(b.price) || (parsePrice(b.priceMin) && parsePrice(b.priceMax) ? (parsePrice(b.priceMin) + parsePrice(b.priceMax)) / 2 : parsePrice(b.priceMin) || parsePrice(b.priceMax));

/* Statistiques de la cave pour la domotique (GET /api/domo/stats). Pas de prix, d'emplacement précis, de notes ni de code-barres ; la valeur estimée n'est donnée que si l'option est cochée. */
function cellarStats() {
  const yr = new Date().getFullYear(), inn = db.bottles.filter(b => b.status === 'in'), n = inn.length, d30 = Date.now() - 30 * 864e5;
  const colors = { rouge: 0, blanc: 0, rose: 0, effervescent: 0, autre: 0 }; for (const b of inn) colors[b.color === 'rosé' ? 'rose' : b.color in colors ? b.color : 'autre']++;
  const maturity = { wait: 0, now: 0, peak: 0, soon: 0, past: 0, unk: 0 }; for (const b of inn) maturity[matOf(b, yr)]++;
  const top = (fn, k = 10) => { const m = new Map(); for (const b of inn) { const v = String(fn(b) || '').trim(); if (v) m.set(v, (m.get(v) || 0) + 1); } return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, k).map(([name, count]) => ({ name, count })); };
  const years = inn.map(b => parseInt(b.vintage, 10)).filter(y => y >= 1800 && y <= yr + 1).sort((a, b) => a - b);
  const slots = db.racks.reduce((t, r) => t + r.rows * r.cols, 0), placed = inn.filter(b => b.rack != null).length;
  const win = inn.map(winOf).filter(Boolean);
  const o = {
    updated: new Date().toISOString(), total: n, colors,
    toDrink: win.filter(w => w.from <= yr && yr <= w.to).length, urgent: win.filter(w => w.to <= yr + 1).length, maturity,
    unplaced: n - placed, slots, fillPct: slots ? Math.round(placed / slots * 100) : 0,
    added30: inn.filter(b => Date.parse(b.addedAt) > d30).length, drunk30: db.bottles.filter(b => b.status === 'drunk' && Date.parse(b.drunkAt) > d30).length, drunkTotal: db.bottles.filter(b => b.status === 'drunk').length,
    vintage: { oldest: years[0] || null, newest: years[years.length - 1] || null, median: years.length ? years[Math.floor(years.length / 2)] : null },
    regions: top(b => b.region), countries: top(b => b.country), appellations: top(b => b.appellation), producers: top(b => b.producer, 5),
    racks: db.racks.map(r => ({ name: r.name, bottles: inn.filter(b => b.rack === r.id).length, slots: r.rows * r.cols })),
  };
  if (DOMO.statsValue) { const pr = inn.map(priceOf).filter(x => x > 0), sum = pr.reduce((a, b) => a + b, 0); o.value = { estimated: Math.round(sum), priced: pr.length, withoutPrice: n - pr.length, average: pr.length ? Math.round(sum / pr.length * 100) / 100 : 0, currency: 'EUR' }; }
  return o;
}

/* ---------- API pour la domotique (Jeedom, Home Assistant) : déclencher une sauvegarde, lire son état, être prévenu, savoir si une mise à jour existe ----------
   Jeton dédié (domo.json, mode 0600), distinct de celui du widget : il peut déclencher une sauvegarde. Sans jeton défini, l'API est fermée. */
const DOMO_FILE = path.join(DATA_DIR, 'domo.json');
let DOMO = { token: '', notify: true, statsValue: false, haEvent: 'domocave_backup', jeeLastId: '', jeeDoneId: '', jeeUpdateId: '' };
try { Object.assign(DOMO, JSON.parse(fs.readFileSync(DOMO_FILE, 'utf8'))); } catch {}
const saveDomo = () => writeAtomic(DOMO_FILE, DOMO, 0o600);
const domoTokenOk = req => {
  if (!DOMO.token) return false;
  const h = String(req.headers.authorization || ''), q = new URL(req.url, 'http://x').searchParams.get('t');
  const given = h.startsWith('Bearer ') ? h.slice(7).trim() : String(req.headers['x-domocave-token'] || q || '');
  return given.length > 0 && crypto.timingSafeEqual(sha(given), sha(DOMO.token));
};
const lastLocalBackup = () => {
  let best = null;
  try { for (const f of fs.readdirSync(BK_DIR)) { if (!/^(?:domocave|cavino|ma-cave)-(?:quotidienne|manuelle|domotique)-/.test(f)) continue; const t = fs.statSync(path.join(BK_DIR, f)).mtimeMs; if (!best || t > best.t) best = { t, file: f }; } } catch {}
  return best;
};
let BKLAST = null, BKRUN = null;   // BKLAST : résultat de la dernière sauvegarde lancée depuis la domotique ou terminée depuis le démarrage ; BKRUN : promesse en cours
const iso = t => t ? new Date(t).toISOString() : null;
async function domoStatus(withUpdate) {
  const loc = lastLocalBackup(), smbT = SMB.lastOk || 0, last = Math.max(loc ? loc.t : 0, smbT) || 0;
  let update = null;
  if (withUpdate) { try { const d = await checkUpdate(false); update = { available: !!d.newer, latest: d.latest, current: d.current, url: d.url, checkedAt: iso(d.checkedAt) }; } catch (e) { update = { available: null, current: APP_VERSION, error: errMsg(e, 'GitHub') }; } }
  return {
    app: 'domocave', version: APP_VERSION, bottles: db.bottles.filter(b => b.status === 'in').length,
    backup: {
      last: iso(last), lastTs: last ? Math.round(last / 1000) : 0, ageHours: last ? Math.round((Date.now() - last) / 36e5 * 10) / 10 : null, running: !!BKRUN,
      lastFile: last && loc && loc.t === last ? loc.file : (smbT === last ? SMB.lastFile || '' : ''),
      local: { last: iso(loc && loc.t), file: loc ? loc.file : '' },
      samba: { configured: smbReady(SMB), last: iso(SMB.lastOk), error: SMB.lastErr || '' },
      lastRun: BKLAST,
    },
    update,
  };
}
const jeeStamp = () => { try { return new Date().toLocaleString('sv-SE', { timeZone: JEE.tz || 'Europe/Paris' }); } catch { return new Date().toISOString().replace('T', ' ').slice(0, 19); } };
async function jeeSetVirtual(id, value) {
  const r = await fetch(jeeBase() + '/core/api/jeeApi.php', { method: 'POST', signal: AbortSignal.timeout(20000), headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ apikey: JEE.apikey, type: 'virtual', id: String(id), value: String(value) }) });
  const t = (await r.text()).trim();
  if (!r.ok) throw new Error('Jeedom a répondu HTTP ' + r.status);
  if (/error|invalid|erreur/i.test(t) && t.length < 200) throw new Error('Jeedom : ' + t.slice(0, 100));
}
/* Prévient la domotique : événement Home Assistant (+ deux entités d'état) ou commandes virtuelles Jeedom. Ne lève jamais d'erreur : renvoie le détail par cible. */
async function notifyDomo(r, force) {
  const out = [];
  if (!force && !DOMO.notify) return out;
  if (!domoCreds()) return out;
  let upd = null; try { upd = await checkUpdate(false); } catch {}
  const when = r.at || Date.now(), name = domoName();
  const step = async (label, fn) => { try { await fn(); out.push({ target: label, ok: true }); } catch (e) { const m = errMsg(e, name); out.push({ target: label, ok: false, error: m }); log('warn', `Notification ${name} (${label}) : ${m}`); } };
  if (isHA()) {
    const ev = /^[a-z0-9_]{1,60}$/.test(DOMO.haEvent) ? DOMO.haEvent : 'domocave_backup';
    await step('événement ' + ev, () => haReq('POST', '/api/events/' + ev, { ok: !!r.ok, kind: r.kind, file: r.file || '', at: iso(when), samba: r.samba || null, error: r.error || '', test: r.kind === 'test' }));
    if (r.kind !== 'test' && r.ok) await step('sensor.domocave_last_backup', () => haReq('POST', '/api/states/sensor.domocave_last_backup', { state: iso(when), attributes: { friendly_name: 'DomoCave dernière sauvegarde', device_class: 'timestamp', file: r.file || '' } }));
    if (upd) await step('binary_sensor.domocave_update', () => haReq('POST', '/api/states/binary_sensor.domocave_update', { state: upd.newer ? 'on' : 'off', attributes: { friendly_name: 'DomoCave mise à jour disponible', device_class: 'update', current: APP_VERSION, latest: upd.latest || '' } }));
  } else {
    if (DOMO.jeeLastId && r.kind !== 'test' && r.ok) await step('dernière sauvegarde (' + DOMO.jeeLastId + ')', () => jeeSetVirtual(DOMO.jeeLastId, jeeStamp()));
    if (DOMO.jeeDoneId) await step('sauvegarde terminée (' + DOMO.jeeDoneId + ')', () => jeeSetVirtual(DOMO.jeeDoneId, (r.kind === 'test' ? 'TEST ' : r.ok ? 'OK ' : 'ERREUR ') + jeeStamp() + (r.ok ? '' : ' ' + String(r.error || '').slice(0, 80))));
    if (DOMO.jeeUpdateId && upd) await step('mise à jour disponible (' + DOMO.jeeUpdateId + ')', () => jeeSetVirtual(DOMO.jeeUpdateId, upd.newer ? 1 : 0));
  }
  return out;
}
/* Sauvegarde complète demandée par la domotique : copie sur le disque du serveur + envoi sur le partage Samba s'il est configuré. Une seule à la fois. */
function runDomoBackup() {
  if (BKRUN) return BKRUN;
  BKRUN = (async () => {
    const r = { kind: 'domotique', ok: true, at: Date.now(), file: '', error: '', samba: null };
    try { r.file = snapshot('domotique', SET.keepBackups); } catch (e) { r.ok = false; r.error = 'copie locale impossible : ' + errMsg(e, 'le disque'); log('error', 'Sauvegarde (domotique) : ' + r.error); }
    if (smbReady(SMB)) {
      if (smbBusy) r.samba = { ok: false, error: 'un envoi Samba est déjà en cours' };
      else { smbBusy = true; SMB.lastTry = Date.now(); try {
        const x = await smbSend('domotique');
        if (x.ok) { SMB.lastOk = Date.now(); SMB.lastFile = x.name; SMB.lastPath = x.path; SMB.lastErr = ''; r.samba = { ok: true, path: x.path }; } else { SMB.lastErr = x.error; r.samba = { ok: false, error: x.error }; }
      } catch (e) { SMB.lastErr = e.message; r.samba = { ok: false, error: e.message }; } finally { smbBusy = false; try { saveSmb(); } catch {} } }
      if (!r.samba.ok) { r.ok = false; r.error = (r.error ? r.error + ' ; ' : '') + 'Samba : ' + r.samba.error; }
    }
    r.ms = Date.now() - r.at; BKLAST = { ...r, at: iso(r.at) };
    log(r.ok ? 'info' : 'warn', 'Sauvegarde demandée par la domotique : ' + (r.ok ? 'terminée' : 'ÉCHEC (' + r.error + ')'), { fichier: r.file, samba: r.samba ? (r.samba.ok ? 'ok' : 'échec') : 'non configuré', ms: r.ms });
    r.notified = await notifyDomo(r);
    return r;
  })().finally(() => { BKRUN = null; });
  return BKRUN;
}
/* Nettoyage strict des champs : ils finissent dans la ligne de commande de smbclient (jamais dans un shell) */
function smbClean(b, base) {
  const c = { ...base }, bad = m => ({ err: m });
  if (b.host !== undefined) { c.host = String(b.host).trim().replace(/^\\\\|^\/\//, ''); if (c.host && !/^[A-Za-z0-9._-]{1,253}$/.test(c.host)) return bad("Adresse du serveur de fichiers invalide (nom ou adresse IP, sans « \\\\ » ni « / »)"); }
  if (b.port !== undefined) { const n = Math.round(+b.port); if (!(n >= 1 && n <= 65535)) return bad('Port invalide (445 par défaut)'); c.port = n; }
  if (b.share !== undefined) { c.share = String(b.share).trim().replace(/^[\\/]+|[\\/]+$/g, ''); if (c.share && !/^[\p{L}\p{N} ._$-]{1,80}$/u.test(c.share)) return bad('Nom du partage invalide (le nom du dossier partagé, sans « / »)'); }
  if (b.dir !== undefined) { const segs = String(b.dir).split(/[\\/]+/).map(s => s.trim()).filter(Boolean); if (segs.some(s => s === '..' || !/^[\p{L}\p{N} ._()-]{1,60}$/u.test(s))) return bad('Sous-dossier invalide (lettres, chiffres, espaces, . _ - ( ) ; séparez par « / »)'); c.dir = segs.join('/'); }
  if (b.user !== undefined) { c.user = String(b.user).trim(); if (c.user.length > 64 || /[%"';\u0000-\u001f]/.test(c.user)) return bad("Nom d'utilisateur invalide"); }
  if (b.domain !== undefined) { c.domain = String(b.domain).trim(); if (c.domain && !/^[\w.-]{1,40}$/.test(c.domain)) return bad('Domaine invalide'); }
  if (typeof b.pass === 'string' && b.pass !== '') c.pass = b.pass.replace(/[\u0000-\u001f]/g, '').slice(0, 128);
  if (b.clearPass) c.pass = '';
  if (typeof b.encPass === 'string' && b.encPass !== '') { if (b.encPass.length < 8) return bad('La phrase de chiffrement doit faire au moins 8 caractères.'); c.encPass = b.encPass.slice(0, 200); }
  if (b.clearEncPass) c.encPass = '';
  if (b.proto !== undefined) { if (!['', 'SMB3', 'SMB2', 'NT1'].includes(b.proto)) return bad('Version SMB inconnue'); c.proto = b.proto; }
  if (b.keep !== undefined) c.keep = Math.min(365, Math.max(0, Math.round(+b.keep) || 0));
  if (b.auto !== undefined) c.auto = !!b.auto;
  return { cfg: c };
}
const smbPublic = async () => { const { pass, encPass, ...o } = SMB; return { ...o, hasPass: !!pass, hasEncPass: !!encPass, client: await smbVersion(), canInstall: process.platform !== 'win32' && fs.existsSync('/sbin/apk') && process.getuid && process.getuid() === 0 }; };

/* Historique des prix : un point est ajouté à chaque changement du prix de la fiche (jamais inventé) */
function priceNum(v) { const t = String(v ?? '').replace(/[\s\u00a0\u202f](?=\d{3}(?!\d))/g, ''), m = t.match(/\d+(?:[.,]\d+)*/); if (!m) return 0; let x = m[0]; if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(x)) x = x.replace(/\./g, '').replace(',', '.'); else if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(x)) x = x.replace(/,/g, ''); else x = x.replace(',', '.'); const n = parseFloat(x); return Number.isFinite(n) ? n : 0; }
function trackPrice(b, oldPrice) {
  const n = priceNum(b.price); if (!(n > 0)) return;
  if (!Array.isArray(b.priceHist)) b.priceHist = [];
  const o = priceNum(oldPrice); if (!b.priceHist.length && o > 0 && o !== n && b.addedAt) b.priceHist.push({ d: String(b.addedAt).slice(0, 10), p: o });
  const last = b.priceHist[b.priceHist.length - 1];
  if (!last || last.p !== n) { b.priceHist.push({ d: new Date().toISOString().slice(0, 10), p: n }); if (b.priceHist.length > 60) b.priceHist.splice(0, b.priceHist.length - 60); }
}
const crypto = require('crypto');
const sha = x => crypto.createHash('sha256').update(String(x)).digest();
/* Mot de passe : modifiable depuis l'appli (stocké salé/haché dans DATA_DIR/auth.json, hors de data.json donc jamais exporté).
   S'il existe, auth.json prime sur la variable CAVE_PASSWORD. */
const AUTH_FILE = path.join(DATA_DIR, 'auth.json');
let AUTH = null; try { AUTH = JSON.parse(fs.readFileSync(AUTH_FILE, 'utf8')); } catch {}
const scrypt = (pw, salt) => crypto.scryptSync(String(pw), salt, 32);
const ENV_SALT = crypto.randomBytes(16);   // le mot de passe de l'environnement n'est gardé qu'en mémoire, haché par scrypt avec un sel propre au processus
const ENV_HASH = PASSWORD ? scrypt(PASSWORD, ENV_SALT) : null;
const hasPassword = () => AUTH ? !AUTH.disabled : !!ENV_HASH;
const verify = pw => {
  if (AUTH) return AUTH.disabled ? true : crypto.timingSafeEqual(scrypt(pw, Buffer.from(AUTH.salt, 'hex')), Buffer.from(AUTH.hash, 'hex'));
  return ENV_HASH ? crypto.timingSafeEqual(scrypt(pw, ENV_SALT), ENV_HASH) : true;
};
const writeAuth = a => { const tmp = AUTH_FILE + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(a), { mode: 0o600 }); fs.renameSync(tmp, AUTH_FILE); AUTH = a; };
{ const n = repairDb(); if (n) { log('warn', `Contrôle d'intégrité : ${n} bouteille(s) à l'emplacement invalide sont devenues « non affectées »`); save(); } }
/* Connexion par formulaire : sessions (cookie HttpOnly, jeton aléatoire, seul son empreinte est stockée dans sessions.json) et profil (identifiant facultatif, photo). */
const SESS_FILE = path.join(DATA_DIR, 'sessions.json'), PROF_FILE = path.join(DATA_DIR, 'profile.json'), AVATAR_FILE = path.join(DATA_DIR, 'avatar.bin');
let SESS = {}; try { SESS = JSON.parse(fs.readFileSync(SESS_FILE, 'utf8')) || {}; } catch {}
let PROF = { user: '', photoMime: '', photoAt: 0 }; try { Object.assign(PROF, JSON.parse(fs.readFileSync(PROF_FILE, 'utf8'))); } catch {}
const saveSess = () => { const now = Date.now(); for (const k of Object.keys(SESS)) if (!SESS[k] || SESS[k].exp < now) delete SESS[k]; try { const t = SESS_FILE + '.tmp'; fs.writeFileSync(t, JSON.stringify(SESS), { mode: 0o600 }); fs.renameSync(t, SESS_FILE); } catch {} };
const saveProf = () => { try { const t = PROF_FILE + '.tmp'; fs.writeFileSync(t, JSON.stringify(PROF), { mode: 0o600 }); fs.renameSync(t, PROF_FILE); } catch {} };
const tokHash = t => crypto.createHash('sha256').update(t).digest('hex');
const cookieTok = req => { const m = /(?:^|;\s*)cave_sid=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie || ''); return m ? m[1] : ''; };
const sessionOk = req => { const t = cookieTok(req); if (!t) return false; const s = SESS[tokHash(t)]; return !!s && s.exp > Date.now(); };
const isPrivateIp = a => /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1$|fe80:|f[cd][0-9a-f]{2}:)/i.test(String(a || '').replace('::ffff:', ''));
const isHttps = req => !!req.socket.encrypted || (isPrivateIp(req.socket.remoteAddress) && /https/i.test(req.headers['x-forwarded-proto'] || ''));   // l'en-tête du proxy n'est cru que s'il vient d'une adresse privée
function issueSession(req, res, remember) {
  const tok = crypto.randomBytes(32).toString('hex'); SESS[tokHash(tok)] = { exp: Date.now() + (remember ? 30 * 864e5 : 24 * 36e5), at: new Date().toISOString() }; saveSess();
  res.setHeader('Set-Cookie', `cave_sid=${tok}; Path=/; HttpOnly; SameSite=Lax${remember ? '; Max-Age=' + 30 * 86400 : ''}${isHttps(req) ? '; Secure' : ''}`);
}
const userOk = u => !PROF.user || String(u || '').trim().toLowerCase() === PROF.user.toLowerCase();
const PICKRATE = new Map();   // ip -> horodatages des sélections invités (limite de fréquence)
const FAILS = new Map();   // ip -> { n: échecs, t: dernier échec }
/* Limitation des tentatives de connexion : à partir de la 5e erreur, l'adresse est bloquée pendant un temps qui double à chaque nouvel échec
   (30 s, 1 min, 2 min… jusqu'à 15 min). Le compteur repart à zéro après 1 h sans erreur ou après une connexion réussie. */
const GFAILS = [];   // horodatages de tous les échecs (toutes adresses) : ralentit les attaques réparties sans jamais bloquer le propriétaire
const failWait = ip => {
  const f = FAILS.get(ip); if (!f) return 0;
  if (Date.now() - f.t > 3600e3) { FAILS.delete(ip); return 0; }
  if (f.n < 5) return 0;
  return Math.max(0, Math.ceil((f.t + Math.min(30 * 2 ** (f.n - 5), 900) * 1000 - Date.now()) / 1000));
};
const failAdd = ip => {
  const now = Date.now(), f = FAILS.get(ip), n = f && now - f.t <= 3600e3 ? f.n + 1 : 1;
  if (FAILS.size > 2000) for (const [k, v] of FAILS) if (now - v.t > 3600e3) FAILS.delete(k);
  FAILS.set(ip, { n, t: now }); GFAILS.push(now); while (GFAILS.length && now - GFAILS[0] > 600e3) GFAILS.shift();
  if (n === 5) secLog('warn', 'Trop de mots de passe erronés : blocage temporaire croissant', { ip });
  return n;
};
const failDelay = () => { const now = Date.now(); while (GFAILS.length && now - GFAILS[0] > 600e3) GFAILS.shift(); return GFAILS.length > 30 ? 2000 : 0; };
const waitMsg = () => 'Trop de tentatives : patientez avant de réessayer (le délai augmente à chaque nouvelle erreur).';
const authOk = req => {
  if (!hasPassword()) return true;
  if (sessionOk(req)) return true;
  const h = req.headers.authorization || '';
  if (!h.startsWith('Basic ')) return false;
  const given = Buffer.from(h.slice(6), 'base64').toString('utf8'), pw = given.slice(given.indexOf(':') + 1);   // pour les scripts : l'identifiant n'est contrôlé que s'il est défini dans le profil
  return userOk(given.slice(0, Math.max(0, given.indexOf(':')))) && verify(pw);
};

const secLog = (lv, msg, meta) => log(lv, '[sécurité] ' + msg, meta);
/* CSP : plus de 'unsafe-inline' ni de 'unsafe-eval' pour les scripts. Les petits scripts intégrés aux pages HTML sont autorisés un par un
   par leur empreinte SHA-256 (calculée ici à partir des fichiers : toute autre injection de script est refusée par le navigateur). */
const CSP_BASE = (scripts) => "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'" + scripts + "; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob: https: http:; media-src 'self' blob:; connect-src 'self'; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'";
const HASH_CACHE = new Map();   // fichier html -> { m: date de modification, h: [empreintes] }
function inlineScriptHashes() {
  const out = new Set();
  let files = []; try { files = fs.readdirSync(PUB).filter(f => f.endsWith('.html')); } catch {}
  for (const f of files) {
    try {
      const fp = path.join(PUB, f), m = fs.statSync(fp).mtimeMs; let c = HASH_CACHE.get(f);
      if (!c || c.m !== m) {
        const h = []; for (const x of fs.readFileSync(fp, 'utf8').matchAll(/<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/gi)) if (!/type=["']application\/ld\+json/i.test(x[1]) && x[2].trim()) h.push("'sha256-" + crypto.createHash('sha256').update(x[2]).digest('base64') + "'");
        c = { m, h }; HASH_CACHE.set(f, c);
      }
      for (const h of c.h) out.add(h);
    } catch {}
  }
  return out.size ? ' ' + [...out].join(' ') : '';
}
http.createServer(async (req, res) => {
  const p = new URL(req.url, 'http://x').pathname;
  const framable = p === '/widget.html' || p === '/api/widget';   // le widget est fait pour être intégré (Jeedom, Home Assistant) ; tout le reste refuse de s'afficher dans le cadre d'un autre site
  res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Referrer-Policy', 'no-referrer'); res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=(), payment=()');
  res.setHeader('Content-Security-Policy', CSP_BASE(/\.html$|^\/$/.test(p) ? inlineScriptHashes() : '') + (framable ? '' : "; frame-ancestors 'self'")); if (!framable) res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  if (isHttps(req)) res.setHeader('Strict-Transport-Security', 'max-age=15552000');   // HTTPS (direct ou via votre proxy) : le navigateur n'essaiera plus le HTTP simple
  if (p === '/healthz') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end('ok'); }   // sans mot de passe : pour la surveillance Docker
  // page « carte des vins » pour les invités (QR code) : accessible sans mot de passe, en lecture seule, sans prix. Tout le reste reste protégé.
  const MENU_OPTS = ['producer', 'vintage', 'region', 'grape', 'volume', 'notes', 'pairings', 'qty', 'count', 'price', 'guestpick', 'guestlink', 'guesttaste', 'guestself', 'stTotal', 'stColor', 'stMat', 'stVintage', 'stRegion', 'stAppell', 'stGrape', 'stCountry'], MENU_SHOW = ['web', 'pick', 'accord', 'search', 'chips', 'sheet', 'tasting', 'rating', 'score', 'window', 'image', 'fmap', 'listwait', 'listpast', 'gMat', 'gTemp', 'gMap', 'gScore', 'gPair', 'aide', 'swipe', 'filtres', 'surprise', 'compare'];
  // le champ « notes / avis » mélange notes chiffrées (4/5, 92/100, 17/20, 90 pts) et texte : on sépare par segment
  const SCORE = /\b\d{1,3}(?:[.,]\d+)?\s*(?:\/\s*(?:5|10|20|100)\b|pts?\b|points?\b|%)|\b(?:note|score)\s*:?\s*\d/i;
  const splitRating = t => { const sc = [], av = []; for (const seg of String(t || '').split(/\s*(?:[;|\n]|\s·\s|\s•\s)\s*/).map(x => x.trim()).filter(Boolean)) (SCORE.test(seg) && seg.length <= 45 ? sc : av).push(seg); return { score: sc.join(' · '), avis: av.join(' ; ') }; };
  const wineKey = b => [b.name, b.producer, b.vintage, b.volume, b.color].map(x => String(x || '').toLowerCase().trim()).join('|');
  const wineHash = b => crypto.createHash('sha1').update(wineKey(b)).digest('hex').slice(0, 12);
  // prénom de l'invité retrouvé (mots entiers, sans accents) dans les notes d'une bouteille : sert à « lier » un vin à l'invité
  const NN = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/œ/g, 'oe').replace(/[^a-z0-9]+/g, ' ').trim();
  const notesMention = (b, nameN) => nameN.length >= 3 && (' ' + NN(b.notes) + ' ').includes(' ' + nameN + ' ');
  // statistiques agrégées pour la carte des invités : uniquement des totaux par catégorie (jamais de prix, d'emplacement ni de nom de vin) ; seules les rubriques cochées sont calculées
  const menuStats = cfg => {
    const o = cfg.opts, want = ['stTotal', 'stColor', 'stMat', 'stVintage', 'stRegion', 'stAppell', 'stGrape', 'stCountry'].filter(k => o[k]); if (!want.length) return null;
    const inn = db.bottles.filter(b => b.status === 'in' && !cfg.hide[wineKey(b)]), yr = new Date().getFullYear(), st = {};
    const tally = (f, multi) => { const m = new Map(); for (const b of inn) { const vals = multi ? String(f(b) || '').split(/[,;/&]| et /i) : [f(b)]; for (let v of new Set(vals.map(x => String(x || '').trim().slice(0, 60)).filter(Boolean))) m.set(v, (m.get(v) || 0) + 1); } return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fr')).map(([k, n]) => ({ k, n })); };
    const top = (arr, n) => arr.length > n ? [...arr.slice(0, n), { k: 'Autres', n: arr.slice(n).reduce((a, x) => a + x.n, 0), other: 1 }] : arr;
    if (o.stTotal) st.total = { bottles: inn.length, wines: new Set(inn.map(wineKey)).size };
    if (o.stColor) st.color = tally(b => b.color || 'autre');
    if (o.stMat) { const c = { wait: 0, now: 0, peak: 0, soon: 0, past: 0, unk: 0 }; for (const b of inn) c[matOf(b, yr)]++; st.mat = c; }
    if (o.stVintage) st.vintage = tally(b => String(b.vintage || '').match(/^(19|20)\d{2}$/) ? b.vintage : '').sort((a, b) => a.k.localeCompare(b.k));
    if (o.stRegion) st.region = top(tally(b => b.region), 8);
    if (o.stAppell) st.appell = top(tally(b => b.appellation), 8);
    if (o.stGrape) st.grape = top(tally(b => b.grape, true), 8);
    if (o.stCountry) st.country = top(tally(b => b.country), 6);
    return st;
  };
  // ───── goûts des invités habituels (saisis par l'hôte) : propositions personnalisées sur la carte ─────
  const GT_COLORS = ['rouge', 'blanc', 'rosé', 'effervescent'];
  const gtTxt = (v, n) => String(v ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
  const gtList = a => (Array.isArray(a) ? a : String(a || '').split(/[,;\n]/)).map(x => gtTxt(x, 40)).filter(Boolean).slice(0, 30);
  const gtCol = a => (Array.isArray(a) ? a : []).filter(c => GT_COLORS.includes(c));
  const gtFind = who => {   // prénom seul accepté s'il est sans ambiguïté
    const n = NN(who); if (n.length < 2) return null; const gs = db.guestTastes || [];
    const exact = gs.filter(g => NN(g.name) === n || (g.aliases || []).some(a => NN(a) === n)); if (exact.length === 1) return exact[0]; if (exact.length > 1) return null;
    const first = gs.filter(g => NN(g.name).split(' ')[0] === n); return first.length === 1 ? first[0] : null;
  };
  const gtHas = (hay, kw) => { const k = NN(kw); return k && (' ' + hay + ' ').includes(' ' + k + ' '); };
  // ───── style des vins : seulement ce que dit la fiche (dégustation, alcool, nom) + une table indicative par cépage / appellation ─────
  const GT_STYLES = { fruite: 'fruité', boise: 'boisé', epice: 'épicé', mineral: 'minéral', floral: 'floral', frais: 'frais', rond: 'rond / souple', tannique: 'tannique' };
  const TX = { // mots de la fiche (déjà normalisés : sans accents)
    fruite: ['fruite', 'fruits', 'fruit'], boise: ['boise', 'fut', 'futs', 'vanille', 'toaste'], epice: ['epice', 'epices', 'poivre'], mineral: ['mineral', 'minerale', 'crayeux'], floral: ['floral', 'fleurs', 'fleur', 'violette', 'acacia'],
    frais: ['frais', 'fraiche', 'vif', 'vive', 'acidule', 'croquant'], rond: ['rond', 'ronde', 'souple', 'soyeux', 'velours', 'gourmand', 'onctueux'], tannique: ['tannique', 'tanins', 'tannins', 'charpente', 'astringent'],
    leger: ['leger', 'legere', 'digeste'], puissant: ['puissant', 'puissante', 'corse', 'robuste', 'genereux', 'concentre'], moelleux: ['moelleux', 'liquoreux', 'doux', 'vendanges tardives', 'grains nobles', 'botrytis', 'passerille'] };
  const TY = { // indicatif : style habituel de ces cépages / appellations
    tannique: ['cabernet sauvignon', 'syrah', 'shiraz', 'tannat', 'nebbiolo', 'malbec', 'mourvedre', 'petit verdot', 'madiran', 'cahors', 'pauillac', 'saint estephe', 'saint julien', 'barolo', 'barbaresco', 'bandol'],
    leger: ['gamay', 'beaujolais', 'poulsard', 'cinsault', 'muscadet', 'vinho verde', 'chasselas', 'pinot noir', 'sylvaner', 'picpoul', 'aligote'],
    puissant: ['syrah', 'shiraz', 'grenache', 'chateauneuf du pape', 'gigondas', 'rasteau', 'amarone', 'zinfandel', 'primitivo', 'priorat', 'cahors', 'madiran', 'tannat', 'malbec', 'banyuls', 'maury'],
    moelleux: ['sauternes', 'barsac', 'monbazillac', 'coteaux du layon', 'quarts de chaume', 'bonnezeaux', 'loupiac', 'cadillac', 'sainte croix du mont', 'muscat de beaumes de venise', 'banyuls', 'rivesaltes', 'maury', 'pineau des charentes', 'tokaji', 'coteaux de l aubance', 'cerons'],
    fruite: ['gamay', 'beaujolais', 'grenache', 'cinsault', 'zinfandel', 'primitivo', 'muscat', 'gewurztraminer'],
    frais: ['muscadet', 'sancerre', 'chablis', 'picpoul', 'vinho verde', 'riesling', 'sauvignon blanc', 'aligote', 'pouilly fume', 'menetou salon', 'quincy', 'reuilly', 'entre deux mers'],
    mineral: ['chablis', 'sancerre', 'pouilly fume', 'muscadet', 'riesling'] };
  const traitsOf = b => {
    const e = new Set(), t = new Set(), txt = ' ' + NN([b.tasting, b.name].join(' ')).replace(/ demi sec /g, ' demisec ') + ' ', typ = ' ' + NN([b.grape, b.appellation, b.name, b.region].join(' ')) + ' ';
    for (const [k, ws] of Object.entries(TX)) if (ws.some(w => txt.includes(' ' + w + ' '))) e.add(k);
    if (txt.includes(' demisec ')) e.add('moelleux');
    const alc = parseFloat(String(b.alcohol || '').replace(',', '.').match(/\d+(?:\.\d+)?/)?.[0]); if (alc) { if (alc <= 12.5) e.add('leger'); if (alc >= 14) e.add('puissant'); }
    for (const [k, ws] of Object.entries(TY)) if (!e.has(k) && ws.some(w => typ.includes(' ' + w + ' '))) t.add(k);
    return { e, t, alc: alc || 0 };
  };
  const gtPropose = (g, cfg) => {
    const yr = new Date().getFullYear(), seen = new Set(), out = [], sl = g.styleLike || [], sd = g.styleDislike || [];
    const positive = (g.likeColors || []).length || (g.like || []).length || sl.length || g.sweet === 'sweet' || g.body;
    for (const b of db.bottles) {
      if (b.status !== 'in' || cfg.hide[wineKey(b)] || seen.has(wineKey(b))) continue; seen.add(wineKey(b));
      const hay = NN([b.name, b.producer, b.appellation, b.region, b.grape, b.country, b.color, b.pairings].join(' '));
      if ((g.dislikeColors || []).includes(b.color) || (g.dislike || []).some(k => gtHas(hay, k))) continue;
      const m = matOf(b, yr); if (m === 'past' || (g.ready === 'ready' && m === 'wait')) continue;
      if (g.maxPrice) { const mm = String(b.price || '').replace(/(\d)[\s ](?=\d{3}\b)/g, '$1').match(/\d+(?:[.,]\d+)?/), pv = mm ? parseFloat(mm[0].replace(',', '.')) : 0; if (pv > g.maxPrice) continue; }
      if (g.minVintage) { const v = parseInt(b.vintage, 10); if (v && v < g.minVintage) continue; }
      const tr = traitsOf(b), has = k => tr.e.has(k) ? 3 : tr.t.has(k) ? 2 : 0, why = []; let sc = 0;
      if (g.sweet === 'dry' && has('moelleux')) continue;
      if (g.sweet === 'sweet' && has('moelleux')) { sc += 3; why.push('moelleux'); }
      if (g.body === 'light') { if (tr.alc >= 14 || has('puissant') === 3) continue; if (has('puissant')) sc -= 3; if (has('leger')) { sc += has('leger'); why.push('léger'); } }
      if (g.body === 'medium') { if (tr.alc && (tr.alc < 12 || tr.alc >= 14)) continue; if (!tr.alc && (has('puissant') === 3 || has('leger') === 3)) continue; if (tr.alc) { sc += 1; why.push('alcool modéré'); } }
      if (g.body === 'strong') { if ((tr.alc && tr.alc <= 12.5) || has('leger') === 3) continue; if (has('leger')) sc -= 3; if (has('puissant')) { sc += has('puissant'); why.push('puissant'); } }
      let bad = false;
      for (const k of sd) { if (tr.e.has(k)) { bad = true; break; } if (tr.t.has(k)) sc -= 4; }
      if (bad) continue;
      for (const k of sl) { const h = has(k); if (h) { sc += h; why.push(GT_STYLES[k]); } }
      if ((g.likeColors || []).includes(b.color)) { sc += 2; why.push(b.color); }
      for (const k of g.like || []) if (gtHas(hay, k)) { sc += 3; why.push(k); }
      if (g.sweet === 'dry' && b.color === 'blanc') { sc += 1; why.push('sec'); }
      if (!why.length && positive) continue;   // des goûts sont connus : il faut au moins un point commun
      sc += { now: 2, peak: 2, soon: 1, wait: g.ready === 'any' ? 0 : -1, unk: 0 }[m] || 0;
      if (sc > 0) out.push({ k: wineHash(b), sc, why: [...new Set(why)].slice(0, 5), n: b.name || '' });
    }
    return out.sort((a, b) => b.sc - a.sc || a.n.localeCompare(b.n, 'fr')).slice(0, 6).map(x => ({ k: x.k, why: x.why }));
  };
  const SKIN_IDS = ['chateau', 'champagne', 'bourgogne', 'ardoise', 'foret', 'contraste'];
  const menuCfg = () => {
    const m = db.menu || {}, sh = m.show || {};
    const show = { drink: ['off', 'ready', 'nopast', 'all'].includes(sh.drink) ? sh.drink : 'all', pickMax: Math.max(1, Math.min(8, +sh.pickMax || 4)) };
    for (const k of MENU_SHOW) show[k] = k in sh ? +!!sh[k] : 1;
    return { title: m.title || 'Carte des vins', subtitle: m.subtitle || '', group: ['color', 'region', 'appellation', 'country', 'none'].includes(m.group) ? m.group : 'color', sort: ['vintage', 'vintageDesc', 'appellation', 'producer'].includes(m.sort) ? m.sort : 'name', intro: m.intro || '', footer: m.footer || '', theme: ['light', 'dark'].includes(m.theme) ? m.theme : 'auto', accent: /^#[0-9a-f]{6}$/i.test(m.accent || '') ? m.accent : '', skin: SKIN_IDS.includes(m.skin) || m.skin === 'app' ? m.skin : '', appSkin: SKIN_IDS.includes(m.appSkin) ? m.appSkin : '', skinEff: m.skin === 'app' ? (SKIN_IDS.includes(m.appSkin) ? m.appSkin : '') : SKIN_IDS.includes(m.skin) ? m.skin : '',
      opts: { producer: 1, vintage: 1, region: 1, grape: 0, volume: 0, notes: 0, pairings: 1, qty: 0, count: 0, price: 0, guestpick: 0, guestlink: 1, guesttaste: 1, guestself: 1, stTotal: 0, stColor: 0, stMat: 0, stVintage: 0, stRegion: 0, stAppell: 0, stGrape: 0, stCountry: 0, ...(m.opts || {}) }, show, hide: m.hide || {} };
  };
  const GUEST = new Set(['/carte_des_vins.html', '/api/menu', '/api/menu/mine', '/api/menu/for', '/api/menu/me', '/login.html', '/api/login/info', '/widget.html', '/api/widget', '/pairing.js', '/accord.js', '/carte-france.js', '/skins.css', '/logo.svg', '/favicon.ico', '/favicon-32.png', '/apple-touch-icon.png', '/carte-plus.js', '/i18n.js', '/lang/en.js', '/manifest.webmanifest', '/sw.js', '/icon-192.png', '/icon-512.png']);
  const guest = ((req.method === 'GET' || req.method === 'HEAD') && (GUEST.has(p) || /^\/vendor\/(fonts\.css|fonts\/[\w.-]+\.woff2)$/.test(p)))   /* polices embarquées : nécessaires à la page de connexion et à la carte des invités */ || (req.method === 'POST' && (p === '/api/menu/pick' || p === '/api/menu/me' || p === '/api/login'));   // seule écriture ouverte aux invités : sélectionner un vin de la carte
  const cip = (req.socket.remoteAddress || '').replace('::ffff:', '');
  if (!guest && req.method !== 'GET' && req.method !== 'HEAD' && req.headers.origin) {   // protection CSRF : une autre page web ne peut pas agir sur la cave avec vos identifiants
    let same = false; try { same = new URL(req.headers.origin).host === req.headers.host; } catch {}
    if (!same) { secLog('warn', `Requête refusée (origine ${req.headers.origin}) : ${req.method} ${p}`, { ip: cip }); res.writeHead(403, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ error: 'Origine non autorisée' })); }
  }
  if (REQUIRE_PW && !hasPassword() && p !== '/healthz' && !/^(127\.|::1$)/.test(cip)) { res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('DomoCave exige un mot de passe (REQUIRE_PASSWORD=1) : définissez-le depuis le PC qui héberge l\'appli (Configuration > Profil et sécurité) ou avec CAVE_PASSWORD.'); }
  const domoRoute = p === '/api/domo/status' || p === '/api/domo/backup' || p === '/api/domo/stats';   // API domotique : protégée par son propre jeton, pas par le mot de passe de l'application
  const fw = (!guest && hasPassword()) || domoRoute ? failWait(cip) : 0;
  if (fw) { res.writeHead(429, { 'Retry-After': String(fw), 'Content-Type': 'text/plain; charset=utf-8' }); return res.end(waitMsg()); }
  if (!guest && !domoRoute && !authOk(req)) {
    const presented = !!req.headers.authorization;   // seuls les identifiants réellement présentés et refusés comptent comme échec
    if (presented) { failAdd(cip); await new Promise(r => setTimeout(r, 400 + failDelay())); }
    if (req.method === 'GET' && !p.startsWith('/api/') && /text\/html/.test(req.headers.accept || '')) { res.writeHead(302, { Location: '/login.html?next=' + encodeURIComponent(req.url.slice(0, 200)) }); return res.end(); }
    const hd = { 'Content-Type': 'text/plain; charset=utf-8' }; if (!/Mozilla/i.test(req.headers['user-agent'] || '')) hd['WWW-Authenticate'] = 'Basic realm="DomoCave", charset="UTF-8"';   // les navigateurs passent par la page de connexion, pas par la boîte native
    res.writeHead(401, hd); return res.end('Mot de passe requis');
  }
  if (!guest && !domoRoute) FAILS.delete(cip);
  const send = (c, o) => { res.writeHead(c, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
  const t0 = Date.now(), ip = (req.socket.remoteAddress || '').replace('::ffff:', '');
  res.on('finish', () => {
    if (!p.startsWith('/api/') || /^\/api\/(state|logs|log)\b/.test(p) && res.statusCode < 400) return;
    const lv = res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : req.method === 'GET' ? 'debug' : 'info';
    log(lv, `${req.method} ${p} → ${res.statusCode} (${Date.now() - t0} ms) ${ip}`);
  });
  try {
    if (p.startsWith('/api/')) {
      if (domoRoute) {
        if (!['GET', 'POST'].includes(req.method)) return send(405, { error: 'Méthode non autorisée' });
        if (!DOMO.token) return send(403, { error: "L'API domotique est désactivée : générez un jeton dans Configuration > Domotique." });
        if (!domoTokenOk(req)) { failAdd(cip); secLog('warn', 'API domotique : jeton manquant ou incorrect', { ip: cip, chemin: p }); await new Promise(r => setTimeout(r, 400 + failDelay())); return send(401, { error: 'Jeton manquant ou incorrect (en-tête « Authorization: Bearer … » ou paramètre ?t=).' }); }
        FAILS.delete(cip);
        const q = new URL(req.url, 'http://x').searchParams;
        if (p === '/api/domo/status') return send(200, await domoStatus(q.get('update') !== '0'));
        if (p === '/api/domo/stats') { res.setHeader('Cache-Control', 'no-store'); return send(200, cellarStats()); }
        // p === '/api/domo/backup' : lance la sauvegarde ; ?wait=1 attend la fin (120 s au plus) et renvoie le résultat
        if (BKRUN) { if (q.get('wait') !== '1') return send(202, { started: false, running: true }); }
        else if (BKLAST && BKLAST.kind === 'domotique' && Date.now() - Date.parse(BKLAST.at) < 30e3) return send(429, { error: 'Une sauvegarde vient d\'être faite (moins de 30 s) : réessayez plus tard.', last: BKLAST.at });
        log('info', 'Sauvegarde demandée par la domotique', { ip: cip });
        const job = runDomoBackup();
        if (q.get('wait') !== '1') { job.catch(() => {}); return send(202, { started: true, running: true }); }
        const r = await Promise.race([job, new Promise(ok => setTimeout(() => ok(null), 120e3))]);
        if (!r) return send(202, { started: true, running: true, note: 'toujours en cours après 120 s' });
        return send(r.ok ? 200 : 502, { ok: r.ok, file: r.file, error: r.error, samba: r.samba, at: iso(r.at), notified: r.notified });
      }
      if (req.method === 'POST' && (p === '/api/menu/pick' || p === '/api/menu/me' || p === '/api/login') && !(Number(req.headers['content-length']) > 0 && Number(req.headers['content-length']) <= 2000)) return send(413, { error: 'Requête invalide' });
      const body = ['POST', 'PUT'].includes(req.method) ? await readBody(req) : {};
      let m;
      if (p === '/api/state') return send(200, db);
      if (p === '/api/snapshot' && req.method === 'POST') { const f = snapshot(body.label || 'auto', 20); return send(200, { ok: true, file: 'sauvegardes/' + f }); }   // avant une opération en masse
      if (p === '/api/jeedom' && req.method === 'GET') { const { apikey, haToken, ...o } = JEE; return send(200, { ...o, hasKey: !!apikey, hasToken: !!haToken, error: jeeErr, lastTry: jeeLastTry, points: CLIM.length }); }
      if (p === '/api/jeedom' && req.method === 'POST') {
        const idv = v => String(v ?? '').replace(/\D/g, '').slice(0, 9), rng = (v, d, lo, hi) => { const n = parseFloat(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
        if (body.url !== undefined) { const u = String(body.url).trim().slice(0, 200); if (u && !/^(https?:\/\/)?[A-Za-z0-9._-]+(:\d{1,5})?(\/[^\s?#]*)?$/i.test(u)) return send(400, { error: 'Adresse de Jeedom invalide : http://adresse:port (http ou https uniquement).' }); JEE.url = u; }
        if (body.provider !== undefined) { if (!['jeedom', 'ha'].includes(body.provider)) return send(400, { error: 'Système inconnu (jeedom ou ha).' }); JEE.provider = body.provider; }
        if (body.haUrl !== undefined) { const u = String(body.haUrl).trim().slice(0, 200); if (u && !/^(https?:\/\/)?[A-Za-z0-9._-]+(:\d{1,5})?(\/[^\s?#]*)?$/i.test(u)) return send(400, { error: 'Adresse de Home Assistant invalide : http://adresse:8123 (http ou https uniquement).' }); JEE.haUrl = u; }
        if (typeof body.haToken === 'string' && body.haToken.trim()) { const t = body.haToken.trim(); if (!/^[A-Za-z0-9._-]{20,2000}$/.test(t)) return send(400, { error: 'Jeton Home Assistant invalide (jeton d\'accès longue durée, sans espace).' }); JEE.haToken = t; }
        if (body.clearToken) JEE.haToken = '';
        for (const k of ['tempEnt', 'humEnt', 'lightEnt', 'hvacEnt']) if (body[k] !== undefined) { const v = String(body[k]).trim().toLowerCase(); if (v && !/^[a-z_]+\.[a-z0-9_]+$/.test(v)) return send(400, { error: 'Entité Home Assistant invalide : forme domaine.nom (ex. sensor.cave_temperature).' }); JEE[k] = v; }
        for (const k of ['lightOnId', 'lightOffId', 'lightStateId', 'hvacOnId', 'hvacOffId', 'hvacSetId', 'hvacStateId']) if (body[k] !== undefined) JEE[k] = idv(body[k]);
        if (body.lightAutoMin !== undefined) JEE.lightAutoMin = Math.round(rng(body.lightAutoMin, 0, 0, 720));
        for (const k of ['hvacMin', 'hvacMax']) if (body[k] !== undefined) JEE[k] = rng(body[k], JEE[k], 0, 40);
        if (JEE.hvacMin > JEE.hvacMax) [JEE.hvacMin, JEE.hvacMax] = [JEE.hvacMax, JEE.hvacMin];
        if (typeof body.apikey === 'string' && body.apikey.trim()) JEE.apikey = body.apikey.trim().slice(0, 200);
        if (body.clearKey) JEE.apikey = '';
        if (body.tempId !== undefined) JEE.tempId = idv(body.tempId);
        if (body.humId !== undefined) JEE.humId = idv(body.humId);
        if (body.enabled !== undefined) JEE.enabled = !!body.enabled;
        if (body.intervalMin !== undefined) JEE.intervalMin = Math.round(rng(body.intervalMin, 15, 1, 1440));
        if (body.tz !== undefined) { try { new Intl.DateTimeFormat('fr', { timeZone: String(body.tz) }); JEE.tz = String(body.tz); } catch { return send(400, { error: 'Fuseau horaire inconnu (exemple : Europe/Paris)' }); } }
        for (const k of ['tMin', 'tMax', 'hMin', 'hMax']) if (body[k] !== undefined) JEE[k] = rng(body[k], JEE[k], -20, 100);
        saveJee(); jeeSchedule(); log('info', 'Configuration domotique modifiée', { provider: JEE.provider, enabled: JEE.enabled, url: isHA() ? haBase() : jeeBase(), intervalMin: JEE.intervalMin });
        const { apikey, haToken, ...o } = JEE; return send(200, { ...o, hasKey: !!apikey, hasToken: !!haToken });
      }
      if (p === '/api/jeedom/test' && req.method === 'POST') {
        if (!jeeReady()) return send(400, { error: isHA() ? "Renseignez l'adresse, le jeton et au moins une entité (température ou hygrométrie), puis enregistrez." : "Renseignez l'adresse, la clé API et au moins un identifiant de commande, puis enregistrez." });
        const r = { temp: null, hum: null, errors: [], name: domoName() };
        if (hasSensor('temp')) try { r.temp = await readSensor('temp'); } catch (e) { r.errors.push('Température : ' + errMsg(e, domoName())); }
        if (hasSensor('hum')) try { r.hum = await readSensor('hum'); } catch (e) { r.errors.push('Hygrométrie : ' + errMsg(e, domoName())); }
        log(r.errors.length ? 'warn' : 'info', 'Test ' + domoName() + ' : ' + (r.errors.join(' · ') || `${r.temp} °C, ${r.hum} %`)); return send(200, r);
      }
      if (p === '/api/jeedom/refresh' && req.method === 'POST') {
        if (!jeeReady()) return send(400, { error: domoName() + ' n\'est pas configuré.' });
        const r = await jeePoll(true); return send(r ? 200 : 502, r ? r : { error: jeeErr || 'Aucune valeur reçue' });
      }
      if (p === '/api/jeedom/import' && req.method === 'POST') {
        if (!jeeReady()) return send(400, { error: domoName() + ' n\'est pas configuré.' });
        try { return send(200, await jeeImport(Math.min(365, Math.max(1, Math.round(+body.days || 30))))); } catch (e) { log('warn', 'Import historique ' + domoName() + ' : ' + errMsg(e, domoName())); return send(502, { error: errMsg(e, domoName()) }); }
      }
      if (p === '/api/cave/control' && req.method === 'GET') return send(200, await caveControlView());
      if (p === '/api/cave/light' && req.method === 'POST') {
        if (body.action !== 'on' && body.action !== 'off') return send(400, { error: "Action inconnue (on ou off)." });
        try { await caveLight(body.action === 'on'); } catch (e) { log('warn', 'Éclairage de la cave : ' + errMsg(e, domoName())); return send(502, { error: errMsg(e, domoName()) }); }
        return send(200, await caveControlView());
      }
      if (p === '/api/cave/hvac' && req.method === 'POST') {
        try { await caveHvac(body); } catch (e) { log('warn', 'Clim / chauffage de la cave : ' + errMsg(e, domoName())); return send(502, { error: errMsg(e, domoName()) }); }
        return send(200, await caveControlView());
      }
      if (p === '/api/climate' && req.method === 'GET') return send(200, climateView(Math.min(365, Math.max(1, +new URL(req.url, 'http://x').searchParams.get('days') || 7))));
      if (p === '/api/grapeminds' && req.method === 'GET') return send(200, { hasKey: !!gmKey(), source: GM.key ? 'app' : process.env.GRAPEMINDS_API_KEY ? 'env' : '', used: gmUsed(), limit: GM.limit, month: gmMonth() });
      if (p === '/api/grapeminds' && req.method === 'POST') {
        if (typeof body.key === 'string' && body.key.trim()) GM.key = body.key.trim().replace(/[^\x21-\x7e]/g, '').slice(0, 300);
        if (body.clearKey) GM.key = '';
        if (body.limit !== undefined) { const n = Math.round(+body.limit); if (n >= 1 && n <= 1000000) GM.limit = n; }
        saveGM(); log('info', 'Configuration Grapeminds modifiée', { hasKey: !!gmKey(), limit: GM.limit });
        return send(200, { ok: true, hasKey: !!gmKey(), used: gmUsed(), limit: GM.limit });
      }
      if (p === '/api/grapeminds/test' && req.method === 'POST') {
        const t0 = Date.now();
        try { await gmGet('/ping', 'en', true); log('info', `Test Grapeminds OK (${Date.now() - t0} ms)`); return send(200, { ok: true, ms: Date.now() - t0, used: gmUsed(), limit: GM.limit }); }
        catch (e) { log('warn', 'Test Grapeminds échoué : ' + e.message); return send(e.status === 400 ? 400 : 502, { error: e.message }); }
      }
      if (p === '/api/grapeminds/search' && req.method === 'POST') {
        const q = String(body.q || '').trim().replace(/\s+/g, ' ');
        if (q.length < 3 || q.length > 255) return send(400, { error: 'Saisissez au moins 3 caractères.' });
        try {
          const j = await gmGet('/wines/search?q=' + encodeURIComponent(q) + '&limit=8', 'fr');
          const results = (Array.isArray(j.data) ? j.data : []).slice(0, 8).map(x => ({ id: +x.id, name: String(x.display_name || '').slice(0, 160), producer: String(x.producer_display_name || x.producer_name || '').slice(0, 120), color: gmColor(x.color) })).filter(x => x.id > 0);
          return send(200, { results, used: gmUsed(), limit: GM.limit });
        } catch (e) { return send(e.status >= 400 && e.status < 500 && e.status !== 404 ? e.status : 502, { error: e.message }); }
      }
      if (p === '/api/grapeminds/wine' && req.method === 'POST') {
        const id = Math.round(+body.id); if (!(id > 0 && id < 1e12)) return send(400, { error: 'Identifiant invalide.' });
        try {
          const w = await gmGet('/wines/' + id, 'fr'), wj = w && w.data && !Array.isArray(w.data) ? w.data : w;
          let dp = null, hints = [];
          try { const d = await gmGet('/drinking-periods/' + id + '?lang=fr', 'fr'); dp = d && d.data && !Array.isArray(d.data) ? d.data : d; }
          catch (e) { hints.push(e.generating ? 'Période de garde en cours de préparation chez Grapeminds : relancez dans une trentaine de secondes.' : /Limite mensuelle/.test(e.message) ? e.message : 'Période de garde indisponible.'); }
          const r = gmFields(wj, dp, body.vintage); hints.push(...r.hints);
          log('info', `Grapeminds : fiche ${id} (${Object.keys(r.fields).length} champs)`);
          return send(200, { ...r.fields, hints, name: String(wj.display_name || '').slice(0, 160), sources: [{ title: 'Grapeminds (base de vins)', url: 'https://grapeminds.eu/' }], used: gmUsed(), limit: GM.limit });
        } catch (e) { return send(e.status >= 400 && e.status < 500 && e.status !== 404 ? e.status : e.status === 404 ? 404 : 502, { error: e.message, generating: !!e.generating }); }
      }
      if (p === '/api/ai' && req.method === 'GET') {
        const src = (a, e) => a ? 'app' : e ? 'env' : '';
        return send(200, { provider: AI.provider, effective: researchProvider(), assistant: AI.assistant, geminiWeb: AI.geminiWeb, copilotWeb: AI.copilotWeb,
          gemini: { hasKey: !!geminiKey(), source: src(AI.geminiKey, process.env.GEMINI_API_KEY), model: AI.geminiModel, modelDefault: process.env.GEMINI_MODEL || 'gemini-flash-latest' },
          claude: { hasKey: !!claudeKey(), source: src(AI.claudeKey, process.env.ANTHROPIC_API_KEY), model: AI.claudeModel, modelDefault: process.env.CLAUDE_MODEL || 'claude-sonnet-5-5' },
          mistral: { hasKey: !!mistralKey(), source: src(AI.mistralKey, process.env.MISTRAL_API_KEY), model: AI.mistralModel, modelDefault: process.env.MISTRAL_MODEL || 'mistral-medium-latest' } });
      }
      if (p === '/api/ai' && req.method === 'POST') {
        const url = (v, d) => { const u = String(v ?? '').trim(); return /^https:\/\/[^\s]+$/i.test(u) ? u.slice(0, 300) : d; };
        if (['auto', 'gemini', 'claude', 'mistral', 'none'].includes(body.provider)) AI.provider = body.provider;
        if (['gemini', 'copilot'].includes(body.assistant)) AI.assistant = body.assistant;
        if (typeof body.geminiKey === 'string' && body.geminiKey.trim()) AI.geminiKey = body.geminiKey.trim().slice(0, 300);
        if (typeof body.claudeKey === 'string' && body.claudeKey.trim()) AI.claudeKey = body.claudeKey.trim().slice(0, 300);
        if (typeof body.mistralKey === 'string' && body.mistralKey.trim()) AI.mistralKey = body.mistralKey.trim().slice(0, 300);
        if (body.clearGeminiKey) AI.geminiKey = ''; if (body.clearClaudeKey) AI.claudeKey = ''; if (body.clearMistralKey) AI.mistralKey = '';
        if (body.geminiModel !== undefined) AI.geminiModel = String(body.geminiModel).trim().replace(/[^\w.\-]/g, '').slice(0, 80);
        if (body.claudeModel !== undefined) AI.claudeModel = String(body.claudeModel).trim().replace(/[^\w.\-]/g, '').slice(0, 80);
        if (body.mistralModel !== undefined) AI.mistralModel = String(body.mistralModel).trim().replace(/[^\w.\-]/g, '').slice(0, 80);
        if (body.geminiWeb !== undefined) AI.geminiWeb = url(body.geminiWeb, 'https://gemini.google.com/app');
        if (body.copilotWeb !== undefined) AI.copilotWeb = url(body.copilotWeb, 'https://copilot.microsoft.com/');
        saveAI(); log('info', 'Configuration IA modifiée', { provider: AI.provider, effective: researchProvider(), geminiModel: geminiModel(), claudeModel: claudeModel(), mistralModel: mistralModel(), mistralKey: !!mistralKey(), geminiKey: !!geminiKey(), claudeKey: !!claudeKey() });
        return send(200, { ok: true, effective: researchProvider() });
      }
      if (p === '/api/ai/test' && req.method === 'POST') {
        const t0 = Date.now();
        try {
          if (body.which === 'gemini') {
            if (!geminiKey()) return send(400, { error: 'Aucune clé Gemini.' });
            const r = await fetch(`${process.env.GEMINI_URL || 'https://generativelanguage.googleapis.com'}/v1beta/models/${geminiModel()}:generateContent`, { method: 'POST', signal: AbortSignal.timeout(30000), headers: { 'content-type': 'application/json', 'x-goog-api-key': geminiKey() }, body: JSON.stringify({ contents: [{ parts: [{ text: 'Réponds uniquement : OK' }] }] }) });
            const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(((j.error && j.error.message) || 'HTTP ' + r.status) + (r.status === 404 ? ' (modèle introuvable)' : r.status === 429 ? ' (quota atteint)' : ''));
            log('info', `Test Gemini OK (${geminiModel()}, ${Date.now() - t0} ms)`); return send(200, { ok: true, model: geminiModel(), ms: Date.now() - t0 });
          }
          if (body.which === 'claude') {
            if (!claudeKey()) return send(400, { error: 'Aucune clé Claude.' });
            const r = await fetch((process.env.ANTHROPIC_URL || 'https://api.anthropic.com') + '/v1/messages', { method: 'POST', signal: AbortSignal.timeout(30000), headers: { 'content-type': 'application/json', 'x-api-key': claudeKey(), 'anthropic-version': '2023-06-01' }, body: JSON.stringify({ model: claudeModel(), max_tokens: 10, messages: [{ role: 'user', content: 'Réponds uniquement : OK' }] }) });
            const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error((j.error && j.error.message) || 'HTTP ' + r.status);
            log('info', `Test Claude OK (${claudeModel()}, ${Date.now() - t0} ms)`); return send(200, { ok: true, model: claudeModel(), ms: Date.now() - t0 });
          }
          if (body.which === 'mistral') {
            if (!mistralKey()) return send(400, { error: 'Aucune clé Mistral.' });
            const r = await fetch((process.env.MISTRAL_URL || 'https://api.mistral.ai') + '/v1/chat/completions', { method: 'POST', signal: AbortSignal.timeout(30000), headers: { 'content-type': 'application/json', authorization: 'Bearer ' + mistralKey() }, body: JSON.stringify({ model: mistralModel(), max_tokens: 10, messages: [{ role: 'user', content: 'Réponds uniquement : OK' }] }) });
            const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(mistralErr(j, r.status));
            log('info', `Test Mistral OK (${mistralModel()}, ${Date.now() - t0} ms)`); return send(200, { ok: true, model: mistralModel(), ms: Date.now() - t0 });
          }
          return send(400, { error: 'Assistant inconnu' });
        } catch (e) { const who = { gemini: 'Gemini', mistral: 'Mistral' }[body.which] || 'Claude'; log('warn', `Test ${who} échoué : ${errMsg(e, who)}`); return send(502, { error: errMsg(e, who) }); }
      }
      if (p === '/api/settings' && req.method === 'GET') return send(200, { ...SET, logLevelEffective: Object.keys(LEVELS)[logMin()], logLevelEnv: process.env.LOG_LEVEL || '' });
      if (p === '/api/settings' && req.method === 'POST') {
        if (body.autoBackup !== undefined) SET.autoBackup = !!body.autoBackup;
        if (body.keepBackups !== undefined) SET.keepBackups = Math.min(365, Math.max(1, Math.round(+body.keepBackups) || 14));
        if (body.widget !== undefined) SET.widget = cleanWidget(body.widget);
        if (body.shop !== undefined) SET.shop = cleanShop(body.shop);
        if (body.logLevel !== undefined) SET.logLevel = LEVELS[body.logLevel] !== undefined ? body.logLevel : '';
        saveSet(); log('info', 'Configuration serveur modifiée', { autoBackup: SET.autoBackup, keepBackups: SET.keepBackups, logLevel: SET.logLevel });
        if (SET.autoBackup) dailyBackup(); return send(200, SET);
      }
      if (p === '/api/syslog' && req.method === 'GET') return send(200, { cfg: { ...SYS_DEF, ...(SET.syslog || {}) }, state: SYS_ST });
      if (p === '/api/syslog' && req.method === 'POST') {
        const r = sysClean(body, SET.syslog); if (r.err) return send(400, { error: r.err });
        SET.syslog = r.cfg; sysClose(); saveSet(); log('info', 'Configuration syslog enregistrée', { on: r.cfg.on, host: r.cfg.host, port: r.cfg.port, proto: r.cfg.proto, level: r.cfg.level });
        return send(200, { cfg: SET.syslog, state: SYS_ST });
      }
      if (p === '/api/syslog/test' && req.method === 'POST') {
        const r = sysClean({ ...body, on: true }, SET.syslog); if (r.err) return send(400, { error: r.err });
        const c = r.cfg, saved = sysSock, line = sysFormat(c, 'info', 'Test syslog depuis DomoCave : si vous lisez ce message, la liaison fonctionne.');
        sysSock = null; sysKey = '';
        const res = await new Promise(done => { const to = setTimeout(() => done({ ok: false, error: 'délai dépassé (serveur injoignable ?)' }), 6000); try { sysSend(c, line, e => { clearTimeout(to); done(e ? { ok: false, error: e.message } : { ok: true }); }); } catch (e) { clearTimeout(to); done({ ok: false, error: e.message }); } });
        sysClose(); sysSock = saved; sysKey = saved ? [c.host, c.port, c.proto].join('|') : '';
        return send(200, { ...res, note: c.proto === 'udp' && res.ok ? 'Message UDP envoyé (UDP ne confirme pas la réception : vérifiez sur le serveur syslog).' : '' });
      }
      if (p === '/api/smb' && req.method === 'GET') return send(200, await smbPublic());
      if (p === '/api/smb' && req.method === 'POST') {
        const r = smbClean(body, SMB); if (r.err) return send(400, { error: r.err });
        SMB = r.cfg; saveSmb(); log('info', 'Configuration Samba enregistrée', { host: SMB.host, port: SMB.port, share: SMB.share, dir: SMB.dir, user: SMB.user, domain: SMB.domain, proto: SMB.proto || 'auto', keep: SMB.keep, auto: SMB.auto, motDePasse: SMB.pass ? 'défini' : 'vide', destination: smbShown(SMB, 'cavino-….json') });
        if (SMB.auto) smbAuto(); return send(200, { ...(await smbPublic()), destination: smbShown(SMB, 'domocave-AAAA-MM-JJ-HH-MM-SS.json') });
      }
      if (p === '/api/smb/test' && req.method === 'POST') {
        const r = smbClean(body, SMB); if (r.err) { log('warn', 'Test Samba refusé : ' + r.err); return send(400, { error: r.err }); } const cfg = r.cfg, steps = [];
        log('info', 'Test Samba : début', { host: cfg.host, port: cfg.port, share: cfg.share, dir: cfg.dir, user: cfg.user || '(invité)', domain: cfg.domain, proto: cfg.proto || 'auto', motDePasse: cfg.pass ? 'défini' : 'vide' });
        if (!smbReady(cfg)) return send(400, { error: "Renseignez au moins l'adresse du serveur de fichiers et le nom du partage." });
        const fin = (ok, extra) => { log(ok ? 'info' : 'warn', 'Test Samba : ' + (ok ? 'RÉUSSI' : 'ÉCHEC') + ' — ' + steps.map(x => (x.ok ? '✔ ' : '✖ ') + x.label + ' : ' + x.detail).join(' | ')); return send(200, { ok, steps, destination: smbShown(cfg, ''), ...extra }); };
        const v = await smbVersion();
        if (!v) { steps.push({ ok: false, label: 'Client Samba (smbclient)', detail: 'non installé sur ce serveur' }); return fin(false, { canInstall: (await smbPublic()).canInstall }); }
        steps.push({ ok: true, label: 'Client Samba (smbclient)', detail: v });
        const ls = await smbRun(cfg, 'ls', 30000, 'test : connexion'), share = `\\\\${cfg.host}\\${cfg.share}`;
        if (!ls.ok) { steps.push({ ok: false, label: 'Connexion à ' + share, detail: smbErrText(ls) }); return fin(false); }
        steps.push({ ok: true, label: 'Connexion à ' + share, detail: 'identifiants acceptés, partage accessible' });
        if (cfg.dir) {
          const de = await smbCheckDir(cfg, 'test');
          steps.push({ ok: !de, label: 'Dossier de destination « ' + cfg.dir + ' »', detail: de ? de.charAt(0).toUpperCase() + de.slice(1) : 'existe (il n\'a pas été créé par l\'appli)' });
          if (de) return fin(false);
        }
        const t = 'test-cave-' + Date.now().toString(36) + '.txt', tmp = path.join(require('os').tmpdir(), t); fs.writeFileSync(tmp, 'Test de sauvegarde DomoCave\n');
        let w; try { w = await smbRun(cfg, `put "${tmp}" "${smbDirPath(cfg)}${t}"; rm "${smbDirPath(cfg)}${t}"`, 30000, 'test : écriture'); } finally { try { fs.unlinkSync(tmp); } catch {} }
        steps.push({ ok: w.ok, label: 'Écriture et suppression d\'un fichier test', detail: w.ok ? 'droits d\'écriture confirmés. Les sauvegardes iront dans ' + smbShown(cfg) : smbErrText(w) });
        return fin(w.ok);
      }
      if (p === '/api/smb/backup' && req.method === 'POST') {
        if (!smbReady(SMB)) return send(400, { error: "Samba n'est pas configuré : enregistrez d'abord l'adresse et le partage." });
        if (smbBusy) return send(409, { error: 'Un envoi est déjà en cours.' });
        smbBusy = true; SMB.lastTry = Date.now(); log('info', 'Samba : envoi manuel demandé');
        try {
          const r = await smbSend('manuelle');
          if (!r.ok) { SMB.lastErr = r.error; saveSmb(); log('warn', 'Sauvegarde Samba impossible : ' + r.error); notifyDomo({ kind: 'samba', ok: false, at: Date.now(), error: r.error, samba: { ok: false, error: r.error } }).catch(() => {}); return send(502, { error: r.error }); }
          SMB.lastOk = Date.now(); SMB.lastFile = r.name; SMB.lastPath = r.path; SMB.lastErr = ''; saveSmb(); log('info', 'Sauvegarde Samba envoyée : ' + r.path + (r.pruned ? ` (${r.pruned} ancienne(s) supprimée(s))` : '')); notifyDomo({ kind: 'samba', ok: true, at: Date.now(), file: r.name, samba: { ok: true, path: r.path } }).catch(() => {}); return send(200, { ok: true, file: r.name, path: r.path, dir: r.dir, pruned: r.pruned });
        } finally { smbBusy = false; }
      }
      if (p === '/api/smb/install' && req.method === 'POST') {
        const info = await smbPublic(); if (info.client) return send(200, { ok: true, out: 'Déjà installé' });
        if (!info.canInstall) return send(400, { error: "Installation automatique impossible ici (il faut un conteneur Alpine, exécuté en root). Installez le paquet « samba-client »." });
        const out = await new Promise(res => { let o = '', ch; try { ch = require('child_process').spawn('apk', ['add', '--no-cache', 'samba-client'], { stdio: ['ignore', 'pipe', 'pipe'] }); } catch (e) { return res(e.message); } const to = setTimeout(() => { try { ch.kill('SIGKILL'); } catch {} res(o + '\n(délai dépassé)'); }, 180000); ch.stdout.on('data', d => o += d); ch.stderr.on('data', d => o += d); ch.on('error', e => { clearTimeout(to); res(e.message); }); ch.on('close', () => { clearTimeout(to); res(o); }); });
        const now = await smbVersion(); log(now ? 'info' : 'warn', 'Installation samba-client : ' + (now ? 'ok' : out.slice(-300)));
        return now ? send(200, { ok: true, out: out.slice(-400) }) : send(502, { error: 'Échec de l\'installation (le conteneur a-t-il accès à Internet ?) : ' + out.slice(-300) });
      }
      if (p === '/api/backups' && req.method === 'GET') {
        let files = []; try { files = fs.readdirSync(BK_DIR).filter(f => /^(?:domocave|cavino|ma-cave)-[\w-]+\.json$/.test(f)).map(f => ({ name: f, size: fs.statSync(path.join(BK_DIR, f)).size })).sort((a, b) => b.name.localeCompare(a.name)); } catch {}
        return send(200, { dir: BK_DIR, files: files.slice(0, 30), total: files.length });
      }
      if ((m = p.match(/^\/api\/backups\/((?:domocave|cavino|ma-cave)-[\w-]+\.json)$/)) && req.method === 'GET') {
        const f = path.join(BK_DIR, m[1]); if (!fs.existsSync(f)) return send(404, { error: 'Introuvable' });
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': `attachment; filename="${m[1]}"` }); return fs.createReadStream(f).pipe(res);
      }
      if (p === '/api/info' && req.method === 'GET') {
        let size = 0; try { size = fs.statSync(DATA).size; } catch {}
        return send(200, { version: APP_VERSION, node: process.version, uptime: Math.round(process.uptime()), started: STARTED, dataFile: DATA, dataSize: size, bottles: db.bottles.length, racks: db.racks.length, catalog: Object.keys(db.catalog).length, research: researchProvider() || '', vision: !!claudeKey(), host: HOST, port: PORT, protected: hasPassword(), logFile: LOG_FILE });
      }
      if (p === '/api/login/info' && req.method === 'GET') return send(200, { protected: hasPassword(), user: hasPassword() && !!PROF.user });
      if (p === '/api/login' && req.method === 'POST') {
        let same = true; try { if (req.headers.origin) same = new URL(req.headers.origin).host === req.headers.host; } catch { same = false; }
        if (!same) return send(403, { error: 'Origine non autorisée' });
        if (!hasPassword()) return send(200, { ok: true });
        if (SET.sec.httpsOnly && !isHttps(req) && !/^(127\.|::1$)/.test(cip)) return send(403, { error: 'La connexion exige HTTPS (réglage Configuration > Profil et sécurité). Utilisez l\'adresse https:// de la cave.' });
        const fw = failWait(cip); if (fw) { res.setHeader('Retry-After', String(fw)); return send(429, { error: waitMsg() }); }
        if (!(userOk(body.user) && verify(String(body.password ?? '')))) {
          failAdd(cip);
          await new Promise(r => setTimeout(r, 600 + failDelay())); secLog('warn', 'Connexion refusée', { ip: cip, navigateur: String(req.headers['user-agent'] || '').slice(0, 80) }); return send(403, { error: PROF.user ? 'Identifiant ou mot de passe incorrect.' : 'Mot de passe incorrect.' });
        }
        FAILS.delete(cip); issueSession(req, res, !!body.remember); secLog('info', 'Connexion réussie', { ip: cip, navigateur: String(req.headers['user-agent'] || '').slice(0, 80), durable: !!body.remember }); return send(200, { ok: true });
      }
      if (p === '/api/logout' && req.method === 'POST') {
        const t = cookieTok(req); if (t) { delete SESS[tokHash(t)]; saveSess(); secLog('info', 'Déconnexion', { ip: cip }); }
        res.setHeader('Set-Cookie', `cave_sid=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${isHttps(req) ? '; Secure' : ''}`); return send(200, { ok: true });
      }
      if (p === '/api/profile' && req.method === 'GET') return send(200, { user: PROF.user || '', hasPhoto: !!PROF.photoMime && fs.existsSync(AVATAR_FILE), v: PROF.photoAt || 0, protected: hasPassword(), session: sessionOk(req) });
      if (p === '/api/profile' && req.method === 'POST') {
        if (hasPassword() && !verify(String(body.current ?? ''))) { await new Promise(r => setTimeout(r, 800)); return send(403, { error: 'Mot de passe actuel incorrect.' }); }
        const u = String(body.user ?? '').trim(); if (u && !/^[\p{L}\p{N}._@ -]{1,40}$/u.test(u)) return send(400, { error: 'Identifiant : 40 caractères maximum (lettres, chiffres, espace, . _ - @).' });
        PROF.user = u; saveProf(); log('info', 'Identifiant modifié', { identifiant: u || '(aucun)' }); return send(200, { ok: true, user: u });
      }
      if (p === '/api/profile/photo' && req.method === 'GET') {
        if (!PROF.photoMime || !fs.existsSync(AVATAR_FILE)) { res.writeHead(404); return res.end(); }
        res.writeHead(200, { 'Content-Type': PROF.photoMime, 'Cache-Control': 'private, max-age=0, must-revalidate', 'X-Content-Type-Options': 'nosniff' }); return res.end(fs.readFileSync(AVATAR_FILE));
      }
      if (p === '/api/profile/photo' && req.method === 'POST') {
        const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(body.data || '')); if (!m) return send(400, { error: 'Image non reconnue (JPEG, PNG ou WebP).' });
        const buf = Buffer.from(m[2], 'base64'); if (buf.length > 300000) return send(400, { error: 'Image trop lourde (300 Ko maximum).' });
        const ok = (m[1] === 'image/jpeg' && buf[0] === 0xff && buf[1] === 0xd8) || (m[1] === 'image/png' && buf.slice(1, 4).toString() === 'PNG') || (m[1] === 'image/webp' && buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP');
        if (!ok) return send(400, { error: "Le contenu ne correspond pas à une image valide." });
        fs.writeFileSync(AVATAR_FILE, buf, { mode: 0o600 }); PROF.photoMime = m[1]; PROF.photoAt = Date.now(); saveProf(); return send(200, { ok: true, v: PROF.photoAt });
      }
      if (p === '/api/profile/photo' && req.method === 'DELETE') { try { fs.unlinkSync(AVATAR_FILE); } catch {} PROF.photoMime = ''; PROF.photoAt = 0; saveProf(); return send(200, { ok: true }); }
      if (p === '/api/auth' && req.method === 'GET') return send(200, { protected: hasPassword(), source: AUTH ? (AUTH.disabled ? 'none' : 'app') : ENV_HASH ? 'env' : 'none' });
      if (p === '/api/password' && req.method === 'POST') {
        const cur = String(body.current ?? ''), next = String(body.next ?? '');
        if (hasPassword() && !verify(cur)) { await new Promise(r => setTimeout(r, 800)); secLog('warn', 'Changement de mot de passe refusé : mot de passe actuel incorrect', { ip: cip }); return send(403, { error: 'Mot de passe actuel incorrect.' }); }
        if (body.remove) { writeAuth({ disabled: true }); secLog('warn', 'Mot de passe supprimé : la cave est ouverte à tout le réseau', { ip: cip }); return send(200, { ok: true, protected: false }); }
        if (next.length < 10) return send(400, { error: 'Le nouveau mot de passe doit faire au moins 10 caractères (une phrase simple convient très bien).' });
        const salt = crypto.randomBytes(16); writeAuth({ salt: salt.toString('hex'), hash: scrypt(next, salt).toString('hex'), changedAt: new Date().toISOString() });
        SESS = {}; saveSess(); issueSession(req, res, true); secLog('info', 'Mot de passe modifié : toutes les sessions ont été fermées', { ip: cip }); return send(200, { ok: true, protected: true });
      }
      if (p === '/api/domo-cfg' && req.method === 'GET') return send(200, { token: DOMO.token, notify: DOMO.notify, statsValue: DOMO.statsValue, haEvent: DOMO.haEvent, jeeLastId: DOMO.jeeLastId, jeeDoneId: DOMO.jeeDoneId, jeeUpdateId: DOMO.jeeUpdateId, provider: JEE.provider, canNotify: domoCreds(), last: BKLAST });
      if (p === '/api/domo-cfg' && req.method === 'POST') {
        const idv = v => String(v ?? '').replace(/\D/g, '').slice(0, 9);
        if (body.token === 'new') DOMO.token = crypto.randomBytes(18).toString('hex'); else if (body.token === '') DOMO.token = '';
        if (body.notify !== undefined) DOMO.notify = !!body.notify;
        if (body.statsValue !== undefined) DOMO.statsValue = !!body.statsValue;
        if (body.haEvent !== undefined) { const v = String(body.haEvent).trim().toLowerCase(); if (!/^[a-z0-9_]{1,60}$/.test(v)) return send(400, { error: "Nom d'événement invalide : lettres minuscules, chiffres et _ (60 caractères au plus)." }); DOMO.haEvent = v; }
        for (const k of ['jeeLastId', 'jeeDoneId', 'jeeUpdateId']) if (body[k] !== undefined) DOMO[k] = idv(body[k]);
        saveDomo(); secLog('info', 'API domotique : réglages modifiés', { jeton: !!DOMO.token, notifications: DOMO.notify, ip: cip });
        return send(200, { ok: true, token: DOMO.token, notify: DOMO.notify, statsValue: DOMO.statsValue, haEvent: DOMO.haEvent, jeeLastId: DOMO.jeeLastId, jeeDoneId: DOMO.jeeDoneId, jeeUpdateId: DOMO.jeeUpdateId });
      }
      if (p === '/api/domo-cfg/test' && req.method === 'POST') {
        if (!domoCreds()) return send(400, { error: "Renseignez d'abord l'adresse et la clé (ou le jeton) de votre domotique ci-dessus, puis enregistrez." });
        const res2 = await notifyDomo({ kind: 'test', ok: true, at: Date.now() }, true);
        return send(200, { ok: res2.length > 0 && res2.every(x => x.ok), results: res2, none: res2.length === 0 });
      }
      if (p === '/api/security' && req.method === 'GET') {
        const lan = !/^(127\.0\.0\.1|localhost|::1)$/.test(HOST);
        return send(200, { password: hasPassword(), lan, host: HOST, https: isHttps(req), httpsOnly: SET.sec.httpsOnly, widgetToken: SET.sec.widgetToken, minPassword: 10, sessions: Object.keys(SESS).filter(k => SESS[k].exp > Date.now()).length,
          encrypted: !!SMB.encPass, events: readLogs(3000, '').filter(l => l.includes('[sécurité]')).slice(-15).reverse() });
      }
      if (p === '/api/security' && req.method === 'POST') {
        if (body.httpsOnly !== undefined) { if (body.httpsOnly && !isHttps(req)) return send(400, { error: 'Activez cette option depuis une page ouverte en https:// : sinon vous ne pourriez plus vous connecter.' }); SET.sec.httpsOnly = !!body.httpsOnly; }
        if (body.widgetToken === 'new') SET.sec.widgetToken = crypto.randomBytes(12).toString('hex'); else if (body.widgetToken === '') SET.sec.widgetToken = '';
        saveSet(); secLog('info', 'Réglages de sécurité modifiés', { httpsOnly: SET.sec.httpsOnly, jetonWidget: !!SET.sec.widgetToken, ip: cip }); return send(200, { ok: true, httpsOnly: SET.sec.httpsOnly, widgetToken: SET.sec.widgetToken });
      }
      if (p === '/api/sessions/revoke' && req.method === 'POST') {
        const keep = cookieTok(req) ? tokHash(cookieTok(req)) : ''; const n = Object.keys(SESS).filter(k => k !== keep).length;
        for (const k of Object.keys(SESS)) if (k !== keep) delete SESS[k]; saveSess(); secLog('info', 'Autres sessions fermées', { nombre: n, ip: cip }); return send(200, { ok: true, closed: n });
      }
      if (p === '/api/logs' && req.method === 'GET') {
        const q = new URL(req.url, 'http://x').searchParams;
        return send(200, { file: LOG_FILE, level: Object.keys(LEVELS)[logMin()], lines: readLogs(Math.min(2000, +q.get('n') || 300), q.get('level')) });
      }
      if (p === '/api/logs/download' && req.method === 'GET') {
        res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Content-Disposition': 'attachment; filename="domocave-journal.log"' });
        return res.end(readLogs(20000).join('\n') + '\n');
      }
      if (p === '/api/log' && req.method === 'POST') {   // erreurs JavaScript du navigateur
        log('warn', 'NAVIGATEUR ' + String(body.msg || '').slice(0, 800), { page: String(body.page || '').slice(0, 120), ua: String(req.headers['user-agent'] || '').slice(0, 100) });
        return send(200, { ok: true });
      }
      if (p === '/api/backup' && req.method === 'GET') {
        const d = new Date().toISOString().slice(0, 10);
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': `attachment; filename="domocave-sauvegarde-${d}.json"` });
        return res.end(JSON.stringify({ app: 'domocave', version: 1, exportedAt: new Date().toISOString(), data: db }, null, 2));
      }
      if (p === '/api/restore' && req.method === 'POST') {
        let src = body && body.data && typeof body.data === 'object' ? body.data : body;
        if (src && src.enc) {   // sauvegarde chiffrée : on a besoin de la phrase de chiffrement
          if (!body.passphrase) return send(200, { needPassphrase: true });
          const dec = decryptBackup(src, body.passphrase); if (!dec) { await new Promise(r => setTimeout(r, 800)); return send(400, { error: 'Phrase de chiffrement incorrecte, ou fichier abîmé.' }); }
          src = dec.data || dec;
        }
        if (!src || !Array.isArray(src.bottles) || !Array.isArray(src.racks)) return send(400, { error: "Ce fichier n'est pas une sauvegarde de DomoCave (bouteilles ou casiers manquants)." });
        const inc = { racks: src.racks.filter(r => r && r.id), bottles: src.bottles.filter(b => b && b.id), catalog: src.catalog && typeof src.catalog === 'object' && !Array.isArray(src.catalog) ? src.catalog : {}, menu: src.menu };
        if (body.preview) return send(200, { racks: inc.racks.length, bottles: inc.bottles.length, catalog: Object.keys(inc.catalog).length });
        try { fs.copyFileSync(DATA, DATA + '.avant-restauration'); } catch {}   // filet de sécurité : l'état précédent reste sur le disque
        let r;
        if (body.mode === 'merge') {
          const rackIds = new Set(db.racks.map(x => x.id)), ids = new Set(db.bottles.map(x => x.id));
          let ar = 0, ab = 0, ac = 0, skipped = 0;
          for (const x of inc.racks) if (!rackIds.has(x.id)) { db.racks.push(x); rackIds.add(x.id); ar++; }
          const taken = new Set(db.bottles.filter(b => b.status === 'in').map(b => `${b.rack}/${b.row}/${b.col}`));
          for (const b of inc.bottles) {
            if (ids.has(b.id)) continue;
            const k = `${b.rack}/${b.row}/${b.col}`, unplaced = b.rack == null;
            if (b.status === 'in' && !unplaced && (taken.has(k) || !rackIds.has(b.rack))) { skipped++; continue; }
            db.bottles.push(b); ids.add(b.id); if (b.status === 'in' && !unplaced) taken.add(k); ab++;
          }
          for (const [c, f] of Object.entries(inc.catalog)) if (!db.catalog[c]) { db.catalog[c] = f; ac++; }
          if (!db.menu && inc.menu) db.menu = inc.menu;
          r = { mode: 'merge', racks: ar, bottles: ab, catalog: ac, skipped };
        } else {
          db = { ...src, racks: inc.racks, bottles: inc.bottles, catalog: inc.catalog };
          if (!Array.isArray(db.trash)) db.trash = [];   // sauvegarde ancienne ou sans benne à verre : sans cela, la suppression d'une fiche planterait ensuite
          if (!inc.menu) delete db.menu;
          r = { mode: 'replace', racks: inc.racks.length, bottles: inc.bottles.length, catalog: Object.keys(inc.catalog).length };
        }
        const fixed = repairDb(); if (fixed) { r.nonAffectees = fixed; log('warn', `Restauration : ${fixed} bouteille(s) à l'emplacement invalide devenues non affectées`); }
        log('info', 'Restauration ' + JSON.stringify(r)); save(); return send(200, r);
      }
      if (p === '/api/capabilities') return send(200, { vision: !!claudeKey(), grapeminds: !!gmKey(), research: researchProvider(), links: { gemini: AI.geminiWeb, copilot: AI.copilotWeb }, assistant: AI.assistant });
      if (p === '/api/barcode/search' && req.method === 'POST') return send(200, await barcodeSearch(body));
      if (p === '/api/label/search' && req.method === 'POST') return send(200, await labelSearch((Array.isArray(body.queries) ? body.queries : [body.query]).map(q => String(q || '').trim()).filter(Boolean)));
      if (p === '/api/wine/prompt' && req.method === 'POST') return send(200, { prompt: RESEARCH_PROMPT(body) });
      if (p === '/api/wine/parse' && req.method === 'POST') {
        try { return send(200, parseResearch(body.text, [])); } catch (e) { return send(400, { error: e.message }); }
      }
      /* Sélection d'un vin par un invité (carte invité) : seule écriture sans mot de passe, bornée (vin existant, fréquence, tailles) */
      if (p === '/api/menu/for' && req.method === 'GET') {   // propositions selon les goûts enregistrés ; même réponse si l'invité est inconnu (on ne révèle pas qui est fiché)
        const cfg = menuCfg(); if (!cfg.opts.guesttaste) return send(200, { picks: [] });
        const now = Date.now(), rl = PICKRATE.get(cip) || [], recent = rl.filter(t => now - t < 60000); if (recent.length >= 30) return send(429, { error: 'Trop de demandes : réessayez dans une minute' });
        PICKRATE.set(cip, [...recent, now]);
        const g = gtFind(new URL(req.url, 'http://x').searchParams.get('who'));
        return send(200, { picks: g ? gtPropose(g, cfg) : [] });
      }
      /* « Mes préférences » par l'invité lui-même : champs de style uniquement (jamais budget, mots-clés ni remarque de l'hôte) ; ancienne version gardée pour restauration par l'hôte */
      if (p === '/api/menu/me') {
        const cfg = menuCfg(); if (!cfg.opts.guestself) return send(200, { off: true });
        const now = Date.now(), key = (req.method === 'POST' ? 'w' : '') + cip, rl = PICKRATE.get(key) || [], recent = rl.filter(t => now - t < 60000);
        if (recent.length >= (req.method === 'POST' ? 8 : 30)) return send(429, { error: 'Trop de demandes : réessayez dans une minute' });
        PICKRATE.set(key, [...recent, now]); if (PICKRATE.size > 800) PICKRATE.clear();
        const PF = g => ({ likeColors: g.likeColors || [], dislikeColors: g.dislikeColors || [], styleLike: g.styleLike || [], styleDislike: g.styleDislike || [], sweet: g.sweet || '', body: g.body || '', ready: g.ready || '' });
        const who = gtTxt(req.method === 'POST' ? body.who : new URL(req.url, 'http://x').searchParams.get('who'), 30), n = NN(who);
        if (n.length < 2) return send(200, { known: false, prefs: PF({}) });
        const gs = db.guestTastes || [], amb = gs.filter(g => NN(g.name) === n || NN(g.name).split(' ')[0] === n || (g.aliases || []).some(a => NN(a) === n)).length > 1 && !gtFind(who);
        const g = gtFind(who);
        if (req.method === 'GET') return send(200, { known: !!g, prefs: PF(g || {}) });
        if (req.method === 'POST') {
          if (amb) return send(409, { error: 'Plusieurs invités portent ce prénom : indiquez aussi votre nom.' });
          const b = body.prefs && typeof body.prefs === 'object' ? body.prefs : {}, sty = a => (Array.isArray(a) ? a : []).filter(k => k in GT_STYLES);
          const np = { likeColors: gtCol(b.likeColors), dislikeColors: gtCol(b.dislikeColors).filter(c => !gtCol(b.likeColors).includes(c)), styleLike: sty(b.styleLike), styleDislike: sty(b.styleDislike).filter(k => !sty(b.styleLike).includes(k)), sweet: ['dry', 'sweet'].includes(b.sweet) ? b.sweet : '', body: ['light', 'medium', 'strong'].includes(b.body) ? b.body : '', ready: ['ready', 'any'].includes(b.ready) ? b.ready : '' };
          db.guestTastes = Array.isArray(db.guestTastes) ? db.guestTastes : [];
          let created = false, gg = g;
          if (!gg) { if (db.guestTastes.length >= 200) return send(400, { error: 'Enregistrement impossible pour le moment' }); gg = { id: uid(), name: who, aliases: [], like: [], dislike: [], note: '', maxPrice: 0, minVintage: 0, self: true }; db.guestTastes.push(gg); created = true; }
          else gg.prev = PF(gg);
          Object.assign(gg, np, { selfAt: new Date().toISOString() });
          log('info', `Préférences mises à jour par l'invité « ${who} »${created ? ' (nouvelle fiche)' : ''}`); save();
          return send(200, { ok: true, created, picks: cfg.opts.guesttaste ? gtPropose(gg, cfg) : [] });
        }
      }
      if (p === '/api/guest-tastes' && req.method === 'GET') return send(200, db.guestTastes || []);
      if (p === '/api/guest-tastes' && req.method === 'POST') {
        if (body.id && body.restore) { const r = (db.guestTastes || []).find(x => x.id === body.id); if (!r || !r.prev) return send(404, { error: 'Rien à restaurer' }); Object.assign(r, r.prev); delete r.prev; delete r.selfAt; save(); return send(200, r); }
        const name = gtTxt(body.name, 60); if (!name) return send(400, { error: 'Le nom est obligatoire' });
        db.guestTastes = Array.isArray(db.guestTastes) ? db.guestTastes : [];
        let g = body.id ? db.guestTastes.find(x => x.id === body.id) : null;
        if (!g) { if (db.guestTastes.length >= 200) return send(400, { error: 'Trop d\'invités enregistrés' }); g = { id: uid() }; db.guestTastes.push(g); }
        const sty = a => (Array.isArray(a) ? a : []).filter(k => k in GT_STYLES), num = (v, lo, hi) => { const x = Math.round(+v); return x >= lo && x <= hi ? x : 0; };
        Object.assign(g, { name, aliases: gtList(body.aliases), likeColors: gtCol(body.likeColors), dislikeColors: gtCol(body.dislikeColors), like: gtList(body.like), dislike: gtList(body.dislike), note: gtTxt(body.note, 500),
          styleLike: sty(body.styleLike), styleDislike: sty(body.styleDislike), sweet: ['dry', 'sweet'].includes(body.sweet) ? body.sweet : '', body: ['light', 'medium', 'strong'].includes(body.body) ? body.body : '', ready: ['ready', 'any'].includes(body.ready) ? body.ready : '', maxPrice: num(body.maxPrice, 1, 9999), minVintage: num(body.minVintage, 1900, 2100) });
        delete g.prev; delete g.selfAt; delete g.self;
        save(); return send(200, g);
      }
      { const m = p.match(/^\/api\/guest-tastes\/(\w+)$/); if (m && req.method === 'DELETE') { db.guestTastes = (db.guestTastes || []).filter(x => x.id !== m[1]); save(); return send(200, { ok: true }); } }
      if (p === '/api/menu/mine' && req.method === 'GET') {   // vins dont les notes de l'hôte citent le prénom de l'invité : clés seulement, jamais le texte des notes
        const cfg = menuCfg(); if (!cfg.opts.guestpick || !cfg.opts.guestlink) return send(200, { keys: [] });
        const now = Date.now(), rl = PICKRATE.get(cip) || [], recent = rl.filter(t => now - t < 60000); if (recent.length >= 30) return send(429, { error: 'Trop de demandes : réessayez dans une minute' });
        PICKRATE.set(cip, [...recent, now]);
        const nameN = NN(new URL(req.url, 'http://x').searchParams.get('who')).slice(0, 40), keys = new Set();
        if (nameN.length >= 3) for (const b of db.bottles) if (b.status === 'in' && !cfg.hide[wineKey(b)] && notesMention(b, nameN)) keys.add(wineHash(b));
        return send(200, { keys: [...keys] });
      }
      if (p === '/api/menu/pick' && req.method === 'POST') {
        const cfg = menuCfg(); if (!cfg.opts.guestpick) return send(403, { error: 'La sélection par les invités est désactivée' });
        const now = Date.now(), rl = PICKRATE.get(cip) || [], recent = rl.filter(t => now - t < 60000); if (recent.length >= 30) return send(429, { error: 'Trop de demandes : réessayez dans une minute' });
        PICKRATE.set(cip, [...recent, now]); if (PICKRATE.size > 500) PICKRATE.clear();
        const k = String(body.k || ''), cid = String(body.cid || ''); if (!/^[0-9a-f]{12}$/.test(k) || !/^[\w-]{6,40}$/.test(cid)) return send(400, { error: 'Requête invalide' });
        const who = String(body.who || '').replace(/<[^>]*>/g, '').replace(/[\u0000-\u001f<>&"']/g, '').trim().slice(0, 30);
        const b = db.bottles.find(x => x.status === 'in' && wineHash(x) === k && !cfg.hide[wineKey(x)]); if (!b) return send(404, { error: 'Ce vin n\'est plus à la carte' });
        db.picks = Array.isArray(db.picks) ? db.picks : []; let e = db.picks.find(x => x.k === k);
        if (body.on === false) { if (e) { e.guests = e.guests.filter(g => g.id !== cid); if (!e.guests.length) db.picks = db.picks.filter(x => x !== e); save(); } return send(200, { ok: true, on: false }); }
        if (!e) { if (db.picks.length >= 300) return send(429, { error: 'Sélection pleine' }); e = { k, name: b.name || '', vintage: b.vintage || '', producer: b.producer || '', at: new Date().toISOString(), guests: [] }; db.picks.push(e); }
        const linked = !!(body.linked === true && cfg.opts.guestlink && who && db.bottles.some(x => x.status === 'in' && wineHash(x) === k && notesMention(x, NN(who))));   // vérifié ici, jamais cru sur parole
        const g = e.guests.find(x => x.id === cid); if (g) { g.name = who; g.linked = linked; } else if (e.guests.length < 50) e.guests.push({ id: cid, name: who, at: new Date().toISOString(), linked });
        save(); return send(200, { ok: true, on: true });
      }
      if (p === '/api/picks' && req.method === 'GET') {
        const inb = db.bottles.filter(b => b.status === 'in');
        return send(200, { picks: (db.picks || []).map(e => ({ k: e.k, name: e.name, vintage: e.vintage, producer: e.producer, at: e.at, guests: (e.guests || []).map(g => g.name || ''), linked: (e.guests || []).filter(g => g.linked && g.name).map(g => g.name), bottles: inb.filter(b => wineHash(b) === e.k).map(b => ({ id: b.id, rack: b.rack, row: b.row, col: b.col, placed: !!b.rack })) })) });
      }
      if (p === '/api/picks/remove' && req.method === 'POST') { db.picks = (db.picks || []).filter(e => e.k !== String(body.k || '')); save(); return send(200, { ok: true }); }
      if (p === '/api/picks/finish' && req.method === 'POST') {
        // fin de soirée : pour chaque vin, des bouteilles sont marquées « bues » (les autres restent en cave) ; la sélection est ensuite effacée
        const drink = Array.isArray(body.drink) ? body.drink.map(String) : [], ids = new Set(drink); let n = 0;
        if (ids.size) snapshot('avant-fin-soiree', 20);
        const keys = new Set((db.picks || []).map(e => e.k));
        for (const b of db.bottles) if (ids.has(b.id) && b.status === 'in' && keys.has(wineHash(b))) { b.status = 'drunk'; b.drunkAt = new Date().toISOString(); n++; }
        db.picks = []; save(); log('info', `Fin de soirée : ${n} bouteille(s) bue(s), sélection effacée`); return send(200, { ok: true, drunk: n });
      }
      if (p === '/api/deals/prompt' && req.method === 'POST') return send(200, { prompt: DEALS_PROMPT(body) });
      if (p === '/api/deals/parse' && req.method === 'POST') { try { return send(200, parseDeals(body.text, [])); } catch (e) { return send(400, { error: e.message }); } }
      if (p === '/api/deals/direct' && req.method === 'POST') {
        try { const t = Date.now(), r = await dealsDirect({ appellation: String(body.appellation || '').slice(0, 120), color: String(body.color || '').slice(0, 20), budget: body.budget, cavePrice: body.cavePrice }); log('info', `Bonnes affaires (directe) : ${body.appellation} → ${r.offers.length} offre(s) (${Date.now() - t} ms)`, { diag: r.diag }); return send(200, r); } catch (e) { return send(502, { error: e.message }); }
      }
      if (p === '/api/deals/search' && req.method === 'POST') {
        try { const t = Date.now(), r = await dealsWine({ appellation: String(body.appellation || '').slice(0, 120), color: String(body.color || '').slice(0, 20), region: String(body.region || '').slice(0, 60), budget: parseFloat(body.budget) > 0 ? parseFloat(body.budget) : '' }); log('info', `Bonnes affaires ${researchProvider()} : ${body.appellation} → ${r.offers.length} offre(s) (${Date.now() - t} ms)`); return send(200, r); } catch (e) { log('warn', 'Bonnes affaires échouées : ' + e.message); return send(502, { error: e.message }); }
      }
      if (p === '/api/wine/research' && req.method === 'POST') {
        try { const t = Date.now(), r = await researchWine(body); log('info', `Recherche ${researchProvider()} : ${[body.name, body.producer, body.vintage].filter(Boolean).join(' · ')} (${Date.now() - t} ms)`); return send(200, r); } catch (e) { log('warn', `Recherche échouée : ${[body.name, body.producer].filter(Boolean).join(' · ')} : ${e.message}`); return send(400, { error: e.message }); }
      }
      if (p === '/api/label/vision' && req.method === 'POST') {
        try { return send(200, await visionLabel(body.image)); } catch (e) { log('warn', 'Vision étiquette échouée : ' + e.message); return send(502, { error: e.message }); }
      }
      if (p === '/api/update-check' && req.method === 'GET') {
        try { return send(200, await checkUpdate(new URL(req.url, 'http://x').searchParams.get('force') === '1')); }
        catch (e) { log('warn', 'Vérification de mise à jour échouée : ' + e.message); return send(502, { error: /fetch failed|timeout|abort/i.test(e.message) ? 'GitHub est injoignable depuis le serveur (pas d\'accès Internet ?).' : e.message }); }
      }
      if (p === '/api/version') {
        const files = {};
        for (const f of watchedFiles()) { try { files[f] = fs.statSync(path.join(__dirname, f)).mtimeMs; } catch {} }
        return send(200, { started: STARTED, files, version: APP_VERSION });
      }
      if ((m = p.match(/^\/api\/lookup\/(\d+)$/))) { const r = await lookup(m[1]); log('info', `Code ${m[1]} : ${r.found ? 'identifié (' + (r.sources || []).join(', ') + ')' : 'inconnu'}`, r.diag && r.diag.length ? { diag: r.diag } : undefined); return send(200, r); }

      if (p === '/api/bottles' && req.method === 'POST') {
        if (!body.name) return send(400, { error: 'Le nom est obligatoire' });
        const free = body.unassigned === true || body.rack === null || body.rack === '';   // bouteille ajoutée à la base sans casier : à ranger plus tard
        const err = free ? null : checkSlot(body.rack, body.row, body.col);
        if (err) return send(400, { error: err });
        const b = { id: uid(), status: 'in', addedAt: new Date().toISOString(), rack: free ? null : body.rack, row: free ? null : body.row, col: free ? null : body.col };
        FIELDS.forEach(f => b[f] = body[f] ?? '');
        trackPrice(b); db.bottles.push(b); remember(b); save(); return send(200, b);
      }
      if (p === '/api/bottles/arrange' && req.method === 'POST') {   // rangement en lot (assistant « Optimiser le rangement ») : tout ou rien, sans collision
        const mv = Array.isArray(body.moves) ? body.moves : [];
        if (!mv.length || mv.length > 5000) return send(400, { error: 'Aucun déplacement valide' });
        const byId = new Map(db.bottles.filter(b => b.status === 'in').map(b => [b.id, b])), seen = new Set(), pos = new Map();
        for (const b of byId.values()) if (b.rack != null && b.rack !== '') pos.set(b.id, [b.rack, b.row, b.col]);
        for (const m of mv) {
          if (!byId.has(m.id) || seen.has(m.id)) return send(400, { error: 'Bouteille inconnue ou en double' });
          seen.add(m.id);
          if (m.rack === null || m.rack === '') { pos.delete(m.id); continue; }
          const r = db.racks.find(x => x.id === m.rack);
          if (!r || !Number.isInteger(m.row) || !Number.isInteger(m.col) || m.row < 0 || m.col < 0 || m.row >= r.rows || m.col >= r.cols) return send(400, { error: 'Emplacement invalide' });
          pos.set(m.id, [m.rack, m.row, m.col]);
        }
        const used = new Set();
        for (const [r, i, j] of pos.values()) { const key = r + '|' + i + '|' + j; if (used.has(key)) return send(400, { error: 'Deux bouteilles sur le même emplacement : opération annulée' }); used.add(key); }
        for (const m of mv) { const b = byId.get(m.id); if (m.rack === null || m.rack === '') Object.assign(b, { rack: null, row: null, col: null }); else Object.assign(b, { rack: m.rack, row: m.row, col: m.col }); }
        save(); return send(200, { ok: true, n: mv.length });
      }
      if (p === '/api/bottles/swap' && req.method === 'POST') {
        const A = db.bottles.find(b => b.id === body.a && b.status === 'in'), B = db.bottles.find(b => b.id === body.b && b.status === 'in');
        if (!A || !B) return send(404, { error: 'Bouteille introuvable' });
        for (const k of ['rack', 'row', 'col']) { const t = A[k]; A[k] = B[k]; B[k] = t; }
        save(); return send(200, { ok: true });
      }
      if (p === '/api/trash/restore' && req.method === 'POST') {     // benne à verre : tout est remis « non affecté » (l'ancienne place peut être prise)
        const ids = new Set(Array.isArray(body.ids) ? body.ids.map(String) : []); let n = 0;
        for (const b of db.bottles) if (ids.has(b.id) && b.status === 'drunk') { b.status = 'in'; delete b.drunkAt; Object.assign(b, { rack: null, row: null, col: null }); n++; }
        const keep = [];
        for (const t of db.trash) {
          if (ids.has(t.id) && !db.bottles.some(x => x.id === t.id)) { const { deletedAt, ...b } = t; Object.assign(b, { rack: null, row: null, col: null }); db.bottles.push(b); n++; }
          else keep.push(t);
        }
        db.trash = keep; save(); return send(200, { ok: true, restored: n });
      }
      if (p === '/api/trash/purge' && req.method === 'POST') {       // vider la benne : tout, les supprimées, les bues, ou une sélection ; option « plus vieux que N jours »
        const scope = ['deleted', 'drunk'].includes(body.scope) ? body.scope : 'all', ids = Array.isArray(body.ids) ? new Set(body.ids.map(String)) : null;
        const days = Number(body.olderThanDays) > 0 ? Number(body.olderThanDays) : 0, cutoff = days ? Date.now() - days * 864e5 : null;
        const old = (t, k) => cutoff == null || (Date.parse(t[k]) || 0) < cutoff;
        let nd = 0, nb = 0;
        if (ids || scope !== 'drunk') { const n0 = db.trash.length; db.trash = db.trash.filter(t => !(ids ? ids.has(t.id) : old(t, 'deletedAt'))); nd = n0 - db.trash.length; }
        if (ids || scope !== 'deleted') { const n0 = db.bottles.length; db.bottles = db.bottles.filter(b => !(b.status === 'drunk' && (ids ? ids.has(b.id) : old(b, 'drunkAt')))); nb = n0 - db.bottles.length; }
        save(); return send(200, { ok: true, deleted: nd, drunk: nb });
      }
      if ((m = p.match(/^\/api\/bottles\/(\w+)$/))) {
        const i = db.bottles.findIndex(b => b.id === m[1]);
        if (i < 0) return send(404, { error: 'Bouteille introuvable' });
        const b = db.bottles[i];
        if (req.method === 'DELETE') { db.bottles.splice(i, 1); db.trash.push({ ...b, deletedAt: new Date().toISOString() }); save(); return send(200, { ok: true, trashed: true }); }
        if (req.method === 'PUT') {
          if (body.rack === null || body.rack === '') Object.assign(b, { rack: null, row: null, col: null });   // retirer du casier
          else if (body.rack !== undefined) {
            const err = checkSlot(body.rack, body.row, body.col, b.id);
            if (err) return send(400, { error: err });
            Object.assign(b, { rack: body.rack, row: body.row, col: body.col });
          }
          const oldPrice = b.price;
          FIELDS.forEach(f => { if (body[f] !== undefined) b[f] = body[f]; });
          if (typeof body.addedAt === 'string' && body.addedAt) { const d = new Date(body.addedAt); if (!isNaN(d)) b.addedAt = d.toISOString(); }
          if (body.status === 'drunk') { b.status = 'drunk'; b.drunkAt = new Date().toISOString(); }
          trackPrice(b, oldPrice); remember(b); save(); return send(200, b);
        }
      }
      if (p === '/api/lan' && req.method === 'GET') {   // adresses du serveur sur le réseau local (pour le QR code)
        const ips = []; for (const list of Object.values(require('os').networkInterfaces())) for (const n of list || []) if (n.family === 'IPv4' && !n.internal) ips.push(n.address);
        return send(200, { port: PORT, urls: ips.map(ip => `http://${ip}:${PORT}`) });
      }
      if (p === '/api/widget' && req.method === 'GET') {
        if (SET.sec.widgetToken) { const t = String(new URL(req.url, 'http://x').searchParams.get('t') || ''), a = sha(t), b = sha(SET.sec.widgetToken); if (!crypto.timingSafeEqual(a, b)) return send(403, { error: 'Jeton du widget manquant ou incorrect.' }); }   // pour Jeedom (widget, scénarios) : lecture seule, sans prix ni code-barres
        const inn = db.bottles.filter(b => b.status === 'in'), yr = new Date().getFullYear(), colors = { rouge: 0, blanc: 0, 'rosé': 0, effervescent: 0, autre: 0 };
        for (const b of inn) colors[b.color in colors ? b.color : 'autre']++;
        const win = winOf;
        const mat = b => matOf(b, yr);
        const matCount = { now: 0, peak: 0, soon: 0, past: 0, wait: 0, unk: 0 }; for (const b of inn) if (b.rack != null) matCount[mat(b)]++;
        const cell = b => ({ m: mat(b), i: b.id, r: b.row, c: b.col, n: b.name || '', v: b.vintage || '', k: b.color || '', p: b.producer || '', a: b.appellation || b.region || '' });
        const racks = db.racks.map(r => ({ id: r.id, name: r.name, rows: r.rows, cols: r.cols, stack: !!r.stack, count: inn.filter(b => b.rack === r.id).length, slots: inn.filter(b => b.rack === r.id).map(cell) }));
        const soon = inn.filter(b => { const w = win(b); return w && w.to <= yr + 1; }).sort((a, b) => win(a).to - win(b).to).slice(0, 12).map(b => ({ n: b.name || '', v: b.vintage || '', k: b.color || '', to: win(b).to }));
        const peak = inn.filter(b => { const w = win(b); return w && w.from <= yr && yr <= w.to; }).length;
        res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Cache-Control', 'no-store');
        return send(200, { config: { ...SET.widget, base: undefined }, updated: new Date().toISOString(), total: inn.length, nonAffectees: inn.filter(b => b.rack == null).length, rouge: colors.rouge, blanc: colors.blanc, rose: colors['rosé'], effervescent: colors.effervescent, autre: colors.autre, aboire: peak, maturite: matCount, urgent: soon.length, soon, racks });
      }
      if (p === '/api/menu-config' && req.method === 'GET') return send(200, menuCfg());
      if (p === '/api/menu' && req.method === 'GET') {   // carte pour les invités (QR code) : sans prix, sans code-barres
        const cfg = menuCfg(), seen = new Map(), cnt = new Map(), kf = b => [b.name, b.producer, b.vintage, b.volume, b.color].map(x => String(x || '').toLowerCase().trim()).join('|');
        for (const b of db.bottles) if (b.status === 'in') cnt.set(kf(b), (cnt.get(kf(b)) || 0) + 1);
        for (const b of db.bottles.filter(b => b.status === 'in')) {
          const key = kf(b);
          if (cfg.hide[key] || seen.has(key)) continue;
          const o = cfg.opts, w = { name: b.name, color: b.color || '' }; if (o.qty) w.n = cnt.get(key) || 1; if (o.guestpick || o.guesttaste) w.k = wineHash(b);
          if (o.price) { const mm = String(b.price || '').replace(/(\d)[\s\u202f](?=\d{3}\b)/g, '$1').match(/\d+(?:[.,]\d+)?/), pv = mm ? parseFloat(mm[0].replace(',', '.')) : 0; if (pv > 0) w.price = (pv % 1 ? pv.toFixed(2).replace('.', ',') : String(pv)) + ' €'; }   // seul le premier montant du champ prix, jamais les fourchettes ni les notes
          if (o.vintage) w.vintage = b.vintage; if (o.producer) w.producer = b.producer; if (o.region) { w.region = b.region; w.appellation = b.appellation; } if (o.grape) w.grape = b.grape; if (o.volume) w.volume = b.volume; if (o.notes) w.notes = b.notes;
          w.country = b.country || ''; w.pairings = b.pairings || '';   // les accords servent toujours à la recherche ; opts.pairings décide de leur affichage
          // fiche détaillée (au clic sur un vin) : tout sauf le prix, le code-barres et l'emplacement — liste blanche explicite
          const pick = (...ks) => Object.fromEntries(ks.map(k => [k, String(b[k] ?? '').trim()]).filter(([, v]) => v));
          const sh = cfg.show;
          w.d = { ...pick('name', 'color', 'vintage', 'producer', 'appellation', 'region', 'country', 'grape', 'volume', 'alcohol', 'pairings', 'temp', 'aeration') };
          if (w.price) w.d.price = w.price;
          if (cfg.opts.notes) Object.assign(w.d, pick('notes'));   // notes perso : jamais dans la fiche si l'option est décochée
          { const sp = splitRating(b.rating); if (sh.score && sp.score) w.d.score = sp.score; if (sh.rating && sp.avis) w.d.rating = sp.avis; }
          if (sh.tasting) Object.assign(w.d, pick('tasting')); if (sh.window) Object.assign(w.d, pick('window'));
          w.win = String(b.window || '').trim();   // sert à la pastille « à boire », même si la ligne « À boire » de la fiche est masquée
          if (sh.image && /^https?:\/\//i.test(b.image || '')) w.d.image = b.image;
          seen.set(key, w);
        }
        const stats = menuStats(cfg);   // avant de retirer la liste des vins masqués
        delete cfg.hide;
        if (cfg.show.drink === 'off' && !cfg.show.pick && !cfg.show.accord && cfg.show.listwait && cfg.show.listpast) for (const w of seen.values()) delete w.win;
        return send(200, stats ? { config: cfg, wines: [...seen.values()], stats } : { config: cfg, wines: [...seen.values()] });
      }
      if (p === '/api/menu-config' && req.method === 'POST') {
        // mise à jour partielle : seuls les champs présents dans la requête changent (la carte imprimable n'envoie que « hide »)
        const str = (v, n) => String(v ?? '').slice(0, n), cur = db.menu || {}, nx = { ...cur };
        if ('title' in body) nx.title = str(body.title, 120);
        if ('subtitle' in body) nx.subtitle = str(body.subtitle, 200);
        if ('group' in body) nx.group = str(body.group, 12);
        if ('sort' in body) nx.sort = ['vintage', 'vintageDesc', 'appellation', 'producer'].includes(body.sort) ? body.sort : 'name';
        if ('intro' in body) nx.intro = str(body.intro, 400);
        if ('footer' in body) nx.footer = str(body.footer, 400);
        if ('theme' in body) nx.theme = ['light', 'dark'].includes(body.theme) ? body.theme : 'auto';
        if ('skin' in body) nx.skin = SKIN_IDS.includes(body.skin) || body.skin === 'app' ? body.skin : '';
        if ('appSkin' in body) nx.appSkin = SKIN_IDS.includes(body.appSkin) ? body.appSkin : '';
        if ('accent' in body) nx.accent = /^#[0-9a-f]{6}$/i.test(body.accent || '') ? body.accent : '';
        if (body.opts) { const o = body.opts; nx.opts = { ...(cur.opts || {}) }; for (const k of MENU_OPTS) if (k in o) nx.opts[k] = +!!o[k]; }
        if (body.show) { const o = body.show; nx.show = { ...(cur.show || {}) }; for (const k of MENU_SHOW) if (k in o) nx.show[k] = +!!o[k]; if ('drink' in o) nx.show.drink = ['off', 'ready', 'nopast', 'all'].includes(o.drink) ? o.drink : 'all'; if ('pickMax' in o) nx.show.pickMax = Math.max(1, Math.min(8, Math.round(+o.pickMax) || 4)); }
        if (body.hide) { nx.hide = {}; for (const [k, v] of Object.entries(body.hide)) if (v) nx.hide[str(k, 300)] = true; }
        db.menu = nx; save(); return send(200, { ok: true, config: menuCfg() });
      }
      if (p === '/api/catalog' && req.method === 'GET') return send(200, Object.entries(db.catalog).map(([code, e]) => ({ code, ...e })));
      { const m = p.match(/^\/api\/catalog\/(\d+)$/); if (m && req.method === 'DELETE') { delete db.catalog[m[1]]; save(); return send(200, { ok: true }); } }
      if (p === '/api/racks' && req.method === 'POST') {
        const r = { id: uid(), name: (body.name || 'Casier').trim(), rows: clamp(body.rows), cols: clamp(body.cols) };
        if (body.stack === true && db.racks.length) r.stack = true;
        db.racks.push(r); save(); return send(200, r);
      }
      if (p === '/api/racks/order' && req.method === 'POST') {
        const ids = Array.isArray(body.ids) ? body.ids : [];
        db.racks = [...ids.map(id => db.racks.find(r => r.id === id)).filter(Boolean), ...db.racks.filter(r => !ids.includes(r.id))];
        save(); return send(200, { ok: true });
      }
      if ((m = p.match(/^\/api\/racks\/(\w+)$/))) {
        const r = db.racks.find(x => x.id === m[1]);
        if (!r) return send(404, { error: 'Casier introuvable' });
        const inside = db.bottles.filter(b => b.status === 'in' && b.rack === r.id);
        if (req.method === 'DELETE') {
          if (inside.length) return send(400, { error: 'Ce casier contient encore des bouteilles' });
          db.racks = db.racks.filter(x => x.id !== r.id); save(); return send(200, { ok: true });
        }
        if (req.method === 'PUT') {
          const rows = clamp(body.rows), cols = clamp(body.cols);
          if (inside.some(b => b.row >= rows || b.col >= cols)) return send(400, { error: 'Des bouteilles sont en dehors de la nouvelle taille' });
          Object.assign(r, { name: (body.name || r.name).trim(), rows, cols });
          if (typeof body.stack === 'boolean') { if (body.stack) r.stack = true; else delete r.stack; }
          save(); return send(200, r);
        }
      }
      return send(404, { error: 'Route inconnue' });
    }
    // fichiers statiques
    const file = path.join(PUB, p === '/' ? 'index.html' : path.normalize(p).replace(/^(\.\.[/\\])+/, ''));
    if (!(file === PUB || file.startsWith(PUB + path.sep)) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': p.startsWith('/vendor/') ? 'public, max-age=2592000' : 'no-cache' });   // composants embarqués (polices, lecteur d'étiquette) : mis en cache un mois
    fs.createReadStream(file).pipe(res);
  } catch (e) { log('error', `${req.method} ${p} : ${e && e.message || e}`); if (e && e.stack) console.error(e.stack); send(500, { error: 'Erreur interne du serveur' }); }
}).listen(PORT, HOST, () => {
  const lan = [];
  for (const list of Object.values(require('os').networkInterfaces())) for (const n of list || []) if (n.family === 'IPv4' && !n.internal) lan.push(n.address);
  log('info', `Démarrage Node ${process.version} port ${PORT} · mot de passe ${hasPassword() ? (AUTH ? 'oui (modifié dans l\'appli)' : 'oui (CAVE_PASSWORD)') : 'non'} · recherche ${researchProvider() || 'aucune clé'} · données ${DATA}`);
  dailyBackup(); setInterval(dailyBackup, 3600e3).unref(); jeeSchedule(); setTimeout(smbAuto, 20e3).unref(); setInterval(smbAuto, 3600e3).unref();
  console.log(`Cave à vin → http://localhost:${PORT}`);
  if (HOST === '127.0.0.1' || HOST === 'localhost') console.log('Accessible depuis ce PC uniquement (pour le réseau local : HOST=0.0.0.0).');
  else {
    for (const a of lan) console.log(`Sur le réseau local → http://${a}:${PORT}`);
    if (!hasPassword()) console.log('ATTENTION : aucun mot de passe (CAVE_PASSWORD ou bouton Sauvegarde > Mot de passe) : toute personne du réseau peut modifier la cave.');
  }
  if (process.env.AUTO_RESTART === '1') {   // Docker : quand server.js est remplacé (déploiement), on s'arrête et Docker nous relance avec la nouvelle version
    let t = null;
    fs.watchFile(__filename, { interval: 3000 }, (cur, prev) => { if (cur.mtimeMs !== prev.mtimeMs) { clearTimeout(t); t = setTimeout(() => { console.log('server.js a changé : redémarrage…'); process.exit(0); }, 2500); } });
  }
  console.log('Données : ' + DATA + '\n© 2026 Aymeric Barthaux-Pavlin. Licence AGPL-3.0.');
});
