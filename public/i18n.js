/* © 2026 Aymeric Barthaux-Pavlin. Licence AGPL-3.0. */
/* Traduction de l'interface. Le français est la langue d'origine des textes ; chaque langue ajoute un dictionnaire (lang/xx.js)
   qui associe un texte français (avec {1}, {2}… pour les valeurs variables) à sa traduction. Le moteur traduit le texte affiché
   (contenu, title, placeholder, aria-label) au chargement et à chaque modification de la page, ainsi que alert/confirm/prompt. */
(function () {
  const KEY = 'caveCfg', LANGS = { fr: 'Français', en: 'English' };
  const dicts = {};
  const norm = s => String(s).replace(/\s+/g, ' ').trim();
  let pref = 'auto'; try { pref = JSON.parse(localStorage.getItem(KEY) || '{}').lang || 'auto'; } catch {}
  const browser = ((navigator.languages && navigator.languages[0]) || navigator.language || 'fr').slice(0, 2).toLowerCase();
  let lang = pref === 'auto' ? (browser === 'fr' ? 'fr' : 'en') : pref;
  if (lang !== 'fr' && !(lang in LANGS)) lang = 'en';
  const LOC = { fr: 'fr-FR', en: 'en-GB' };
  window.LOCALE = LOC[lang] || 'en-GB';
  document.documentElement.lang = lang;

  const I18N = window.I18N = {
    lang, pref, langs: LANGS,
    register(code, name, dict) { LANGS[code] = name; dicts[code] = dict; if (code === lang) compile(); },
    t: s => tr(s)
  };
  let exact = new Map(), pats = [], cache = new Map();
  function compile() {
    const d = dicts[lang]; exact = new Map(); pats = []; cache = new Map(); if (!d) return;
    for (const [k, v] of Object.entries(d)) {
      if (!/\{\d+\}/.test(k)) { exact.set(norm(k), v); continue; }
      const names = []; const re = '^' + norm(k).replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{(\d+)\}/g, (m, n) => { names.push(+n); return '(.*?)'; }) + '$';
      pats.push({ re: new RegExp(re), names, out: v, len: k.length });
    }
    pats.sort((a, b) => b.len - a.len);
  }
  function tr(s) {
    if (lang === 'fr' || s == null) return s;
    const str = String(s), n = norm(str); if (!n || !/[A-Za-zÀ-ÿ]{2}/.test(n)) return s;
    let r = cache.get(n);
    if (r === undefined) {
      r = exact.get(n);
      if (r === undefined) for (const p of pats) {
        const m = n.match(p.re); if (!m) continue;
        r = p.out.replace(/\{(\d+)\}/g, (x, i) => { const g = m[p.names.indexOf(+i) + 1]; return g === undefined ? x : tr(g); }); break;
      }
      if (r === undefined && /^[^A-Za-zÀ-ÿ]+\S?\s*[A-Za-zÀ-ÿ]/.test(n) && /^[^A-Za-zÀ-ÿ]+/.test(n)) {   // préfixe symbolique (👍, ·, ≈…)
        const pre = n.match(/^[^A-Za-zÀ-ÿ]+/)[0], rest = tr(n.slice(pre.length)); if (rest !== n.slice(pre.length)) r = pre + rest;
      }
      if (r === undefined && /( · |, | — | \/ )/.test(n)) {   // chaîne composée : on traduit chaque morceau
        let hit = false; const parts = n.split(/( · |, | — | \/ )/).map((x, i) => { if (i % 2) return x; const t = tr(x); if (t !== x) hit = true; return t; });
        if (hit) r = parts.join('');
      }
      if (r === undefined) r = null;
      cache.set(n, r);
    }
    if (r === null) return s;
    const lead = str.match(/^\s*/)[0], trail = str.match(/\s*$/)[0];
    return lead + r + trail;
  }
  const ATTR = ['title', 'placeholder', 'aria-label', 'alt'];
  const skip = el => !el || el.closest('script,style,textarea,[data-noi18n],code,pre.log,#logBox,.nofr,.cvV');
  function node(n) {
    if (n.nodeType === 3) { const p = n.parentElement; if (skip(p)) return; const t = tr(n.nodeValue); if (t !== n.nodeValue) n.nodeValue = t; }
    else if (n.nodeType === 1) {
      if (n.closest('script,style,[data-noi18n],.nofr,.cvV')) return;
      for (const a of ATTR) if (n.hasAttribute(a)) { const v = n.getAttribute(a), t = tr(v); if (t !== v) n.setAttribute(a, t); }
      if (n.tagName === 'INPUT' && /^(button|submit|reset)$/.test(n.type) && n.value) { const t = tr(n.value); if (t !== n.value) n.value = t; }
    }
  }
  function walk(root) {
    if (lang === 'fr' || !root) return;
    node(root);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT); let n;
    while ((n = w.nextNode())) node(n);
  }
  I18N.walk = walk;
  if (lang !== 'fr') {
    if (!dicts[lang]) document.write('<script src="lang/' + lang + '.js"><\/script>');
    for (const f of ['alert', 'confirm', 'prompt']) { const o = window[f].bind(window); window[f] = (m, d) => o(tr(m), d); }
    const start = () => {
      compile(); walk(document.documentElement);
      new MutationObserver(ms => {
        for (const m of ms) {
          if (m.type === 'characterData') node(m.target);
          else if (m.type === 'attributes') node(m.target);
          else m.addedNodes.forEach(x => walk(x));
        }
        const t = tr(document.title); if (t !== document.title) document.title = t;
      }).observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTR });
    };
    if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', start, { once: true }); } else start();
  }
})();
