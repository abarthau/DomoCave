/* Recherche de la page principale : suggestions pendant la saisie (vins et propriétés réellement présents en cave) + recherche tolérante (accents, mots dans le désordre). */
(function () {
  const N = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/œ/g, 'oe').replace(/[^a-z0-9]+/g, ' ').replace(/\bst\b/g, 'saint').replace(/\bste\b/g, 'sainte').trim();
  const bs = () => ((typeof S !== 'undefined' && S.bottles) || []).filter(b => b.status === 'in');
  const hay = b => N([b.name, b.producer, b.vintage, b.appellation, b.region, b.grape, b.color, b.country, b.alcohol, b.notes].join(' '));
  /* utilisé aussi par les vues Casiers et Tableau pour filtrer : tous les mots tapés doivent se retrouver, dans n'importe quel ordre */
  window.wineMatch = (b, q) => { const nq = N(q); if (!nq) return true; const h = hay(b); return nq.split(' ').every(t => h.includes(t)); };

  const lev = (a, b) => { const m = a.length, n = b.length, d = Array.from({ length: m + 1 }, (_, i) => [i]); for (let j = 1; j <= n; j++) d[0][j] = j; for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[m][n]; };
  const score = (nv, nq, fuzzy) => {
    if (nv === nq) return 6; if (nv.startsWith(nq)) return 5;
    const ws = nv.split(' '), qs = nq.split(' ');
    if (ws.some(w => w.startsWith(nq))) return 4;
    if (qs.every(t => ws.some(w => w.startsWith(t)))) return 3.5;
    if (qs.every(t => nv.includes(t))) return 2;
    if (fuzzy && nq.length >= 4 && qs.every(t => t.length < 3 || ws.some(w => lev(t, w.slice(0, t.length)) <= (t.length >= 8 ? 2 : t.length >= 4 ? 1 : 0)))) return 1;
    return 0;
  };
  const mark = (v, q) => {
    const fold = x => x.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(), f = fold(v); if (f.length !== v.length) return esc(v);
    const mk = new Array(v.length).fill(false);
    for (const t of fold(q).split(/[^a-z0-9]+/).filter(Boolean)) { let k = f.indexOf(t); while (k >= 0) { for (let c = k; c < k + t.length; c++) mk[c] = true; k = f.indexOf(t, k + t.length); } }
    let out = '', on = false; for (let c = 0; c < v.length; c++) { if (mk[c] !== on) { out += on ? '</mark>' : '<mark>'; on = mk[c]; } out += esc(v[c]); } return out + (on ? '</mark>' : '');
  };
  const PROPS = [['producer', 'Domaine'], ['appellation', 'Appellation'], ['region', 'Région'], ['grape', 'Cépage', true], ['country', 'Pays'], ['color', 'Couleur'], ['vintage', 'Millésime']];

  function suggest(q) {
    const nq = N(q); if (nq.length < 2) return { wines: [], props: [] };
    const all = bs(), groups = new Map();
    for (const b of all) { const k = [N(b.name), N(b.producer), b.vintage].join('|'), g = groups.get(k) || groups.set(k, { b, n: 0, ids: [] }).get(k); g.n++; g.ids.push(b); }
    const rank = (list, textOf) => { let r = list.map(x => [score(N(textOf(x)), nq, false), x]).filter(a => a[0] > 0); if (r.length < 2) r = r.concat(list.map(x => [score(N(textOf(x)), nq, true), x]).filter(a => a[0] > 0 && !r.some(y => y[1] === a[1]))); return r; };
    const wines = rank([...groups.values()], g => [g.b.name, g.b.producer, g.b.vintage, g.b.appellation].join(' ')).sort((a, b) => b[0] - a[0] || b[1].n - a[1].n).slice(0, 5).map(a => a[1]);
    const pm = new Map();
    for (const [f, label, multi] of PROPS) for (const b of all) {
      const raw = String(b[f] ?? '').trim(); if (!raw) continue;
      for (const v of (multi ? raw.split(/\s*[,;/+&]\s*/) : [raw]).map(x => x.trim()).filter(Boolean)) { const k = f + '|' + N(v), e = pm.get(k) || pm.set(k, { f, label, v, n: 0 }).get(k); e.n++; }
    }
    if (window.Pairing && Pairing.families) { const fam = Pairing.families(all.map(b => b.pairings).filter(Boolean)); for (const v of fam) pm.set('acc|' + N(v), { f: 'acc', label: 'Accord', v, n: all.filter(b => b.pairings && Pairing.match(b.pairings, v)).length }); }
    const props = rank([...pm.values()], e => e.v).sort((a, b) => b[0] - a[0] || b[1].n - a[1].n).slice(0, 6).map(a => a[1]);
    return { wines, props };
  }

  function init() {
    const inp = document.getElementById('search'); if (!inp || inp.dataset.sg) return; inp.dataset.sg = '1';
    const ul = document.createElement('ul'); ul.id = 'sgList'; ul.className = 'sg'; ul.setAttribute('role', 'listbox'); ul.hidden = true; document.body.appendChild(ul);
    inp.setAttribute('role', 'combobox'); inp.setAttribute('aria-autocomplete', 'list'); inp.setAttribute('aria-controls', 'sgList'); inp.setAttribute('aria-expanded', 'false'); inp.autocomplete = 'off';
    let rows = [], sel = -1, quiet = false;
    const place = () => { const r = inp.getBoundingClientRect(); ul.style.left = r.left + 'px'; ul.style.top = (r.bottom + 4) + 'px'; ul.style.width = Math.max(260, r.width) + 'px'; };
    const close = () => { ul.hidden = true; sel = -1; inp.setAttribute('aria-expanded', 'false'); inp.removeAttribute('aria-activedescendant'); };
    const hi = i => { sel = i; ul.querySelectorAll('li[role=option]').forEach((li, k) => li.setAttribute('aria-selected', String(k === i))); if (i >= 0) { const li = ul.querySelectorAll('li[role=option]')[i]; inp.setAttribute('aria-activedescendant', li.id); li.scrollIntoView({ block: 'nearest' }); } else inp.removeAttribute('aria-activedescendant'); };
    const open = () => {
      const q = inp.value, s = suggest(q); rows = [];
      let html = '';
      if (s.wines.length) { html += '<li class="sgh" role="presentation">Vins de la cave</li>'; for (const g of s.wines) { const i = rows.push({ k: 'w', g }) - 1, b = g.b; html += `<li role="option" id="sg-${i}" data-i="${i}"><span>${mark(`${b.name}${b.vintage ? ' ' + b.vintage : ''}`, q)}</span><small>${esc([b.producer && b.producer !== b.name ? b.producer : '', b.appellation].filter(Boolean).join(' · '))}${g.n > 1 ? ' · ' + g.n + ' bouteilles' : ''}</small></li>`; } }
      if (s.props.length) { html += '<li class="sgh" role="presentation">Filtrer sur</li>'; for (const e of s.props) { const i = rows.push({ k: 'p', e }) - 1; html += `<li role="option" id="sg-${i}" data-i="${i}"><span><em>${esc(e.label)}</em> ${mark(e.v, q)}</span><small>${e.n} bouteille${e.n > 1 ? 's' : ''}</small></li>`; } }
      if (!rows.length) return close();
      ul.innerHTML = html; place(); ul.hidden = false; sel = -1; inp.setAttribute('aria-expanded', 'true');
    };
    const fire = () => { quiet = true; inp.dispatchEvent(new Event('input', { bubbles: true })); quiet = false; };
    const pick = i => {
      const r = rows[i]; if (!r) return; close();
      if (r.k === 'w') { inp.value = r.g.b.name; fire(); if (typeof showBottle === 'function') showBottle(r.g.ids[0]); }
      else { inp.value = r.e.v; fire(); }
      inp.focus();
    };
    inp.addEventListener('input', () => { if (!quiet) open(); });
    inp.addEventListener('focus', () => { if (inp.value.trim().length >= 2) open(); });
    inp.addEventListener('blur', () => setTimeout(close, 150));
    window.addEventListener('resize', () => { if (!ul.hidden) place(); });
    inp.addEventListener('keydown', e => {
      if (ul.hidden) { if (e.key === 'ArrowDown' && inp.value.trim().length >= 2) { open(); e.preventDefault(); } return; }
      const n = rows.length;
      if (e.key === 'ArrowDown') { hi((sel + 1) % n); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { hi((sel - 1 + n) % n); e.preventDefault(); }
      else if (e.key === 'Enter' && sel >= 0) { pick(sel); e.preventDefault(); }
      else if (e.key === 'Escape') { close(); e.preventDefault(); e.stopPropagation(); }
    });
    ul.addEventListener('mousedown', e => { const li = e.target.closest('li[data-i]'); if (li) { e.preventDefault(); pick(+li.dataset.i); } });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
