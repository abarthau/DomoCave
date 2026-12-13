/* © 2026 Aymeric Barthaux-Pavlin. Licence AGPL-3.0. */
/* ---------- Ergonomie de la fiche bouteille : autocomplétion, pastilles de couleur, avertissement à l'enregistrement ---------- */
(function () {
  const N = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’']/g, ' ').replace(/[^a-z0-9]+/g, ' ').replace(/\bst\b/g, 'saint').replace(/\bste\b/g, 'sainte').trim();
  const COUNTRIES = 'France|Italie|Espagne|Portugal|Allemagne|Autriche|Suisse|Luxembourg|Belgique|Grèce|Hongrie|Géorgie|Liban|Roumanie|Slovénie|Croatie|États-Unis|Argentine|Chili|Afrique du Sud|Australie|Nouvelle-Zélande|Uruguay|Brésil|Israël|Maroc'.split('|');
  const GRAPES = 'Cabernet Sauvignon|Cabernet Franc|Merlot|Petit Verdot|Malbec|Pinot Noir|Gamay|Syrah|Grenache|Mourvèdre|Cinsault|Carignan|Tannat|Négrette|Mondeuse|Poulsard|Trousseau|Pineau d\'Aunis|Chardonnay|Sauvignon Blanc|Sémillon|Chenin|Riesling|Gewurztraminer|Pinot Gris|Pinot Blanc|Muscat|Sylvaner|Viognier|Marsanne|Roussanne|Grenache Blanc|Vermentino|Clairette|Ugni Blanc|Colombard|Gros Manseng|Petit Manseng|Melon de Bourgogne|Aligoté|Savagnin|Meunier|Nebbiolo|Sangiovese|Tempranillo|Barbera|Montepulciano|Primitivo|Zinfandel|Touriga Nacional|Albariño|Verdejo|Garnacha|Cot|Nielluccio|Sciaccarello'.split('|');
  const VOLUMES = '75 cl|37,5 cl|50 cl|150 cl (magnum)|300 cl (jéroboam)|20 cl|10 cl|1 L|3 L|6 L'.split('|');
  const SPARK = /champagne|cremant|cava\b|prosecco|franciacorta|asti\b|blanquette|clairette de die|petillant|mousseux/;
  const COL = [['rouge', 'Rouge', '#7b1f3d'], ['blanc', 'Blanc', '#d9c36a'], ['rosé', 'Rosé', '#e39aa6'], ['effervescent', 'Bulles', '#8fb06a']];
  const bottles = () => (typeof S !== 'undefined' && S.bottles) || [];

  /* ----- sources de suggestions ----- */
  function source(field) {
    const cnt = new Map();
    for (const b of bottles()) { const v = String(b[field] || '').trim(); if (v) { const k = N(v), e = cnt.get(k); if (e) e.n++; else cnt.set(k, { v, n: 1 }); } }
    if (field === 'name') { const pr = new Map(); for (const b of bottles()) { const k = N(b.name), p = String(b.producer || '').trim(); if (k && p) (pr.get(k) || pr.set(k, new Set()).get(k)).add(p); } for (const [k, e] of cnt) { const ps = pr.get(k); e.p = ps && ps.size === 1 && N([...ps][0]) !== k ? [...ps][0] : ''; } }
    const items = [...cnt.values()].map(x => ({ v: x.v, n: x.n, sub: x.n + ' fiche' + (x.n > 1 ? 's' : '') + (x.p ? ' · ' + x.p : '') }));
    const seen = new Set(items.map(x => N(x.v))), add = (v, sub) => { const k = N(v); if (!seen.has(k)) { seen.add(k); items.push({ v, n: 0, sub: sub || '' }); } };
    const Ap = window.Appell;
    if (field === 'appellation' && Ap && Ap.names) { Ap.names().forEach(a => add(a, Ap.region(a))); if (Ap.foreignNames) Ap.foreignNames().forEach(a => add(a, Ap.country(a))); }
    if (field === 'region' && Ap && Ap.regionNames) Ap.regionNames().forEach(r => add(r));
    if (field === 'country') COUNTRIES.forEach(c => add(c));
    if (field === 'grape') GRAPES.forEach(g => add(g));
    if (field === 'volume') VOLUMES.forEach(g => add(g));
    return items;
  }
  const lev = (a, b) => { const m = a.length, n = b.length, d = Array.from({ length: m + 1 }, (_, i) => [i]); for (let j = 1; j <= n; j++) d[0][j] = j; for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) { d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1); } return d[m][n]; };
  /* score : début du texte > début d'un mot > tous les mots tapés (dans n'importe quel ordre) > contenu > faute de frappe (tolérance 1 ou 2 lettres) */
  function score(nv, nq, fuzzy) {
    if (nv.startsWith(nq)) return 5;
    const ws = nv.split(' '), qs = nq.split(' ');
    if (ws.some(w => w.startsWith(nq))) return 4;
    if (qs.length > 1 && qs.every(t => ws.some(w => w.startsWith(t)))) return 3.5;
    if (qs.every(t => nv.includes(t))) return nv.includes(nq) ? 2 : 1.8;
    if (fuzzy && nq.length >= 4) { const tol = nq.length >= 9 ? 2 : 1; if (qs.length === 1 ? ws.some(w => lev(nq, w.slice(0, nq.length)) <= tol) : qs.every(t => t.length < 3 || ws.some(w => lev(t, w.slice(0, t.length)) <= (t.length >= 8 ? 2 : t.length >= 4 ? 1 : 0)))) return 1; }
    return 0;
  }
  function match(items, q, fit) {
    const nq = N(q), ok = x => (fit ? (fit(x) ? 1 : 0) : 0);
    const byN = (a, b) => ok(b) - ok(a) || b.n - a.n || a.v.localeCompare(b.v);
    if (!nq) return (fit ? items.filter(x => x.n || ok(x)) : items.filter(x => x.n)).sort(byN).slice(0, 8);
    let r = [];
    for (const x of items) { const nv = N(x.v), sc = nv === nq ? 0 : score(nv, nq, false); if (sc > 0) r.push([sc, x]); }
    if (r.length < 3) { const have = new Set(r.map(a => a[1])); for (const x of items) { if (have.has(x)) continue; const nv = N(x.v); if (nv !== nq && score(nv, nq, true) > 0) r.push([1, x]); } }
    return r.sort((a, b) => b[0] - a[0] || ok(b[1]) - ok(a[1]) || b[1].n - a[1].n || a[1].v.localeCompare(b[1].v)).slice(0, 8).map(x => x[1]);
  }
  /* met en gras les lettres tapées dans une suggestion (insensible aux accents et à la casse) */
  function mark(v, q) {
    const fold = x => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), f = fold(v); if (f.length !== v.length) return esc(v);
    const mk = new Array(v.length).fill(false);
    for (const t of fold(q).split(/[^a-z0-9]+/).filter(Boolean)) { let k = f.indexOf(t); while (k >= 0) { if (k === 0 || !/[a-z0-9]/.test(f[k - 1]) || t.length > 2) for (let c = k; c < k + t.length; c++) mk[c] = true; k = f.indexOf(t, k + t.length); } }
    let out = '', on = false; for (let c = 0; c < v.length; c++) { if (mk[c] !== on) { out += on ? '</mark>' : '<mark>'; on = mk[c]; } out += esc(v[c]); } return out + (on ? '</mark>' : '');
  }
  /* champs voisins déjà renseignés : les suggestions cohérentes avec eux passent en premier */
  function fitFor(form, field) {
    const val = n => N((form.querySelector(`[name=${n}]`) || {}).value || ''), Ap = window.Appell, prod = val('producer'), reg = val('region'), app = val('appellation');
    const mine = f => new Set(bottles().filter(b => prod && N(b.producer) === prod).map(b => N(b[f])).filter(Boolean));
    if (field === 'appellation') { const own = mine('appellation'); return x => own.has(N(x.v)) || !!(reg && Ap && Ap.region && N(Ap.region(x.v)) === reg); }
    if (field === 'region') { const own = mine('region'); return x => own.has(N(x.v)) || !!(app && Ap && Ap.region && N(x.v) === N(Ap.region(app))); }
    if (field === 'producer') return app ? x => bottles().some(b => N(b.producer) === N(x.v) && N(b.appellation) === app) : null;
    if (field === 'name') return prod ? x => bottles().some(b => N(b.name) === N(x.v) && N(b.producer) === prod) : null;
    return null;
  }

  /* ----- autocomplétion ----- */
  let uid = 0;
  function autocomplete(form, field) {
    const inp = form.querySelector(`input[name=${field}]`); if (!inp) return;
    const lab = inp.closest('label') || inp.parentElement; lab.classList.add('acwrap');
    const multi = field === 'grape', id = 'ac' + (++uid);
    const ul = document.createElement('ul'); ul.className = 'ac'; ul.id = id; ul.setAttribute('role', 'listbox'); ul.hidden = true; lab.appendChild(ul);
    inp.setAttribute('role', 'combobox'); inp.setAttribute('aria-autocomplete', 'list'); inp.setAttribute('aria-controls', id); inp.setAttribute('aria-expanded', 'false'); inp.autocomplete = 'off';
    let items = null, cur = [], sel = -1, quiet = false;
    const part = () => { if (!multi) return { pre: '', q: inp.value }; const m = inp.value.match(/^(.*[,;/+&]\s*)([^,;/+&]*)$/); return m ? { pre: m[1], q: m[2] } : { pre: '', q: inp.value }; };
    const close = () => { ul.hidden = true; sel = -1; inp.setAttribute('aria-expanded', 'false'); inp.removeAttribute('aria-activedescendant'); };
    const open = () => {
      if (!items) items = source(field);
      cur = match(items, part().q.trim(), fitFor(form, field));
      if (!cur.length) return close();
      ul.innerHTML = cur.map((x, i) => `<li role="option" id="${id}-${i}" data-i="${i}"><span>${mark(x.v, part().q.trim())}</span>${x.sub ? `<small>${esc(x.sub)}</small>` : ''}</li>`).join('');
      ul.hidden = false; sel = -1; inp.setAttribute('aria-expanded', 'true');
    };
    const hi = i => { sel = i; ul.querySelectorAll('li').forEach((li, k) => li.setAttribute('aria-selected', String(k === i))); if (i >= 0) { inp.setAttribute('aria-activedescendant', id + '-' + i); ul.children[i].scrollIntoView({ block: 'nearest' }); } };
    const pickIt = i => {
      const x = cur[i]; if (!x) return; const p = part();
      quiet = true; inp.value = p.pre + x.v; inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true })); quiet = false; close();
      complete(form, field, x.v);
    };
    inp.addEventListener('input', () => { if (!quiet && document.activeElement === inp) open(); });
    inp.addEventListener('focus', () => { if (!inp.value) open(); });
    inp.addEventListener('click', () => { if (ul.hidden && document.activeElement === inp) open(); });
    inp.addEventListener('blur', () => setTimeout(close, 120));
    inp.addEventListener('keydown', e => {
      if (ul.hidden) { if (e.key === 'ArrowDown') { open(); e.preventDefault(); } return; }
      if (e.key === 'ArrowDown') { hi((sel + 1) % cur.length); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { hi((sel - 1 + cur.length) % cur.length); e.preventDefault(); }
      else if (e.key === 'Enter' && sel >= 0) { pickIt(sel); e.preventDefault(); e.stopPropagation(); }
      else if (e.key === 'Tab' && sel >= 0) pickIt(sel);
      else if (e.key === 'Escape') { close(); e.stopPropagation(); e.preventDefault(); }
    });
    ul.addEventListener('mousedown', e => { const li = e.target.closest('li'); if (li) { e.preventDefault(); pickIt(+li.dataset.i); } });
  }
  const setVal = (form, name, v) => { const el = form.querySelector(`[name=${name}]`); if (!el || String(el.value || '').trim() || !v) return false; el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); return true; };
  function complete(form, field, v) {                          // une valeur choisie renseigne les champs voisins encore vides
    const Ap = window.Appell;
    if (field === 'appellation' && Ap) {
      const r = Ap.region(v), fc = Ap.country ? Ap.country(v) : '', n = [];
      if (r && setVal(form, 'region', r)) n.push('région'); if (r && setVal(form, 'country', 'France')) n.push('pays'); if (fc && setVal(form, 'country', fc)) n.push('pays');
      if (SPARK.test(N(v)) && setPill(form, 'effervescent', true)) n.push('couleur');
      if (n.length) hint(form, `Appellation reconnue : ${n.join(', ')} renseigné${n.length > 1 ? 's' : ''}.`);
    } else if (field === 'name') {                              // cuvée déjà connue : reprend ses caractéristiques (jamais le millésime ni le prix)
      const pv = N((form.querySelector('[name=producer]') || {}).value || ''), all = bottles().filter(b => N(b.name) === N(v)), pool = pv ? all.filter(b => N(b.producer) === pv) : all;
      const bs = (pool.length ? pool : all).slice().sort((a, b) => String(b.addedAt || '').localeCompare(String(a.addedAt || ''))); if (!bs.length) return;
      const ref = bs[0], n = [];
      for (const [f, lab] of [['producer', 'domaine'], ['appellation', 'appellation'], ['region', 'région'], ['country', 'pays'], ['grape', 'cépages'], ['volume', 'contenance'], ['alcohol', 'alcool']]) if (ref[f] && setVal(form, f, ref[f])) n.push(lab);
      if (ref.color && setPill(form, ref.color, true)) n.push('couleur');
      if (n.length) hint(form, `Cuvée connue : ${n.join(', ')} repris de votre fiche la plus récente.`);
    } else if (field === 'producer') {
      const bs = bottles().filter(b => N(b.producer) === N(v)); if (!bs.length) return;
      const n = [];
      for (const f of ['appellation', 'region', 'country']) { const vals = [...new Set(bs.map(b => String(b[f] || '').trim()).filter(Boolean))]; if (vals.length === 1 && setVal(form, f, vals[0])) n.push({ appellation: 'appellation', region: 'région', country: 'pays' }[f]); }
      if (n.length) hint(form, `Repris de vos ${bs.length} fiche${bs.length > 1 ? 's' : ''} de ce domaine : ${n.join(', ')}.`);
    }
  }
  const hint = (form, t) => { let h = form.querySelector('.achint'); if (!h) { h = document.createElement('p'); h.className = 'muted achint'; h.setAttribute('role', 'status'); const f = form.querySelector('input[name=appellation]'); (f.closest('label') || f).before(h); } h.textContent = t; };

  /* ----- pastilles de couleur ----- */
  let setPill = () => false;
  function pills(form) {
    const sel = form.querySelector('select[name=color]'); if (!sel || sel.dataset.mixed) return;
    const lab = sel.closest('label'); lab.classList.add('colwrap');
    const box = document.createElement('div'); box.className = 'cpills'; box.setAttribute('role', 'radiogroup'); box.setAttribute('aria-label', 'Couleur');
    box.innerHTML = COL.map(([v, t, c]) => `<button type="button" role="radio" data-v="${v}" aria-checked="false"><i style="background:${c}"></i>${t}</button>`).join('');
    sel.classList.add('colsel'); sel.tabIndex = -1; sel.setAttribute('aria-hidden', 'true'); sel.before(box);
    const sync = () => box.querySelectorAll('button').forEach(b => { const on = b.dataset.v === sel.value; b.setAttribute('aria-checked', String(on)); b.tabIndex = on || (!sel.value && b.dataset.v === 'rouge') ? 0 : -1; });
    const proto = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');      // la couleur peut être posée par le code (recherche en ligne) : on suit
    Object.defineProperty(sel, 'value', { get() { return proto.get.call(this); }, set(v) { proto.set.call(this, v); sync(); } });
    const set = v => { proto.set.call(sel, v); sync(); sel.dispatchEvent(new Event('change', { bubbles: true })); };
    box.addEventListener('click', e => { const b = e.target.closest('button'); if (b) set(b.dataset.v === sel.value ? '' : b.dataset.v); });
    box.addEventListener('keydown', e => {
      const k = e.key, bs = [...box.querySelectorAll('button')], i = bs.indexOf(document.activeElement); if (i < 0) return;
      if (k === 'ArrowRight' || k === 'ArrowDown') { bs[(i + 1) % bs.length].focus(); set(bs[(i + 1) % bs.length].dataset.v); e.preventDefault(); }
      else if (k === 'ArrowLeft' || k === 'ArrowUp') { bs[(i - 1 + bs.length) % bs.length].focus(); set(bs[(i - 1 + bs.length) % bs.length].dataset.v); e.preventDefault(); }
    });
    sel.addEventListener('change', sync); sync(); form._pill = v => { if (sel.value) return false; set(v); return true; };
  }
  setPill = (form, v) => (form._pill ? form._pill(v) : false);

  /* ----- avertissement à l'enregistrement ----- */
  const FIELDS = ['name', 'producer', 'vintage', 'color', 'appellation', 'region', 'grape', 'country', 'volume', 'alcohol', 'barcode', 'image', 'price', 'priceMin', 'priceMax', 'rating', 'window', 'temp', 'aeration'];
  const readForm = form => Object.fromEntries(FIELDS.map(k => [k, (form.querySelector(`[name=${k}]`) || {}).value || '']).concat([['status', 'in']]));
  const idKey = d => [N(d.name), N(d.producer), String(d.vintage || '').trim()].join('|');
  function issues(form, isAdd, first) {
    const d = readForm(form), out = [];
    if (!d.name.trim()) return out;                                  // le champ obligatoire est géré par le formulaire
    if (window.AnoCheck) for (const x of window.AnoCheck(d)) if (x.sev !== 'info' || x.fix) out.push(x);
    if (isAdd && idKey(d) !== first) {                               // cuvée déjà en cave (sauf formulaire ouvert exprès pour une bouteille identique)
      const same = bottles().filter(b => b.status === 'in' && idKey(b) === idKey(d));
      if (same.length) out.unshift({ sev: 'warn', msg: `Vous avez déjà ${same.length} bouteille${same.length > 1 ? 's' : ''} identique${same.length > 1 ? 's' : ''} en cave. S'agit-il bien d'un nouvel achat ? (Vous pouvez régler la quantité plus haut.)` });
    }
    return out;
  }
  function guard(form, isAdd) {
    const first = idKey(readForm(form)); let ok = false;
    const clear = () => { const w = form.querySelector('.savewarn'); if (w) w.remove(); };
    form.addEventListener('input', () => { ok = false; clear(); });
    form.addEventListener('submit', e => {
      if (ok) { ok = false; return; }
      const list = issues(form, isAdd, first); if (!list.length) return;
      e.preventDefault(); e.stopImmediatePropagation();
      const prev = form.querySelector('.savewarn');
      if (prev) {   // 2e clic sur « Enregistrer » alors que l'avertissement est déjà affiché : on le remet en évidence au lieu de le recréer sans rien montrer
        prev.classList.remove('pulse'); void prev.offsetWidth; prev.classList.add('pulse'); prev.scrollIntoView({ block: 'center', behavior: 'smooth' });
        const go = prev.querySelector('[data-sv=go]'); if (go) go.focus();
        if (window.toast) toast('Pas encore enregistré : corrigez, ou cliquez sur « Enregistrer quand même » dans le cadre orange');
        return;
      }
      const box = document.createElement('div'); box.className = 'notice savewarn'; box.setAttribute('role', 'alert');
      box.innerHTML = `<b>À vérifier avant d'enregistrer</b><ul>${list.map((x, i) => `<li>${esc(x.msg)}${x.fix ? ` <button type="button" class="chip" data-fix="${i}">Corriger : ${Object.values(x.fix).map(v => '« ' + esc(String(v).slice(0, 30)) + ' »').join(', ')}</button>` : ''}</li>`).join('')}</ul>
        <div class="actions"><button type="button" class="primary" data-sv="fix">Revenir à la fiche</button><button type="button" data-sv="go">Enregistrer quand même</button></div>`;
      const act = [...form.querySelectorAll('.actions')].pop(); act.before(box); box.scrollIntoView({ block: 'center', behavior: 'smooth' });
      if (window.toast) toast('Pas encore enregistré : ' + list.length + ' point' + (list.length > 1 ? 's' : '') + ' à vérifier (cadre orange)');
      box.addEventListener('click', ev => {
        const f = ev.target.closest('[data-fix]'), s = ev.target.closest('[data-sv]');
        if (f) { const fx = list[+f.dataset.fix].fix; for (const [k, v] of Object.entries(fx)) { const el = form.querySelector(`[name=${k}]`); if (el) { el.value = v; el.dispatchEvent(new Event('change', { bubbles: true })); } } f.closest('li').remove(); if (!box.querySelector('li')) clear(); }
        else if (s && s.dataset.sv === 'go') { ok = true; clear(); form.requestSubmit(); }
        else if (s) { clear(); (form.querySelector('[name=name]') || form).focus(); }
      });
      box.querySelector('[data-sv=fix]').focus();
    }, true);
  }

  /* ----- millésime et alcool : boutons − / + et flèches du clavier ----- */
  function steppers(form) {
    const Y = new Date().getFullYear();
    const defs = { vintage: { min: 1800, max: Y + 1, step: 1, start: Y - 1, get: v => { const n = parseInt(v, 10); return Number.isFinite(n) ? n : null; }, fmt: (n) => String(n) },
      alcohol: { min: 0, max: 25, step: 0.5, start: 13, get: v => { const m = String(v).replace(',', '.').match(/\d+(?:\.\d+)?/); return m ? parseFloat(m[0]) : null; },
        fmt: (n, old) => { const t = String(Math.round(n * 10) / 10); const s = /,/.test(old) ? t.replace('.', ',') : t; return /%/.test(old) ? s + ' %' : s; } } };
    for (const [name, d] of Object.entries(defs)) {
      const inp = form.querySelector(`input[name=${name}]`); if (!inp || inp.dataset.stp) continue; inp.dataset.stp = '1';
      const box = document.createElement('span'); box.className = 'stpwrap'; inp.before(box); box.appendChild(inp);
      const mkb = (t, dir, lab) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'stp'; b.tabIndex = -1; b.textContent = t; b.setAttribute('aria-label', lab); b.onclick = () => go(dir); return b; };
      const go = dir => {
        const cur = d.get(inp.value), n = cur === null ? d.start : Math.min(d.max, Math.max(d.min, Math.round((cur + dir * d.step) * 10) / 10));
        inp.value = d.fmt(n, inp.value); inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true }));
      };
      const lab = name === 'vintage' ? 'millésime' : 'degré d\'alcool';
      box.prepend(mkb('−', -1, 'Diminuer le ' + lab)); box.appendChild(mkb('+', 1, 'Augmenter le ' + lab));
      inp.addEventListener('keydown', e => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { go(e.key === 'ArrowUp' ? 1 : -1); e.preventDefault(); } });
      inp.addEventListener('wheel', e => { if (document.activeElement === inp) { go(e.deltaY < 0 ? 1 : -1); e.preventDefault(); } }, { passive: false });
    }
  }

  /* ----- branchement sur les fiches d'ajout (#f) et de modification (#ef) ----- */
  function enhance(id, isAdd) {
    const form = document.getElementById(id); if (!form || form.dataset.enh) return; form.dataset.enh = '1';
    pills(form); ['name', 'producer', 'appellation', 'region', 'grape', 'country', 'volume'].forEach(f => autocomplete(form, f)); steppers(form); guard(form, isAdd);
  }
  const wrap = (name, id, isAdd) => { const orig = window[name]; if (typeof orig !== 'function') return; window[name] = function () { const r = orig.apply(this, arguments); try { enhance(id, isAdd); } catch (e) { console.error(e); } return r; }; };
  wrap('showForm', 'f', true); wrap('editBottle', 'ef', false);
})();
