/* © 2026 Aymeric Barthaux-Pavlin. Licence AGPL-3.0. */
/* ---------- Accord mets-vins : menu complet (apéritif, entrées, plats, fromages, desserts) et nombre de convives ---------- */
(function () {
  const A = window.Accord, dlg = document.getElementById('accDialog'); if (!A || !dlg) return;
  const tabs = dlg.querySelector('.tabs'), shopDiv = document.getElementById('accShop'); if (!tabs || !shopDiv) return;
  const COURSES = [
    { id: 'apero', t: 'Apéritif', gl: 0.8, ph: 'gougères\nblinis au saumon fumé' },
    { id: 'entree', t: 'Entrée(s)', gl: 0.6, ph: 'foie gras\nsalade de chèvre chaud' },
    { id: 'plat', t: 'Plat(s)', gl: 1.2, ph: 'magret de canard\nsaumon en croûte' },
    { id: 'fromage', t: 'Fromages', gl: 0.7, ph: 'comté\nroquefort\nchèvre' },
    { id: 'dessert', t: 'Dessert(s)', gl: 0.5, ph: 'tarte au citron\nfondant au chocolat' }
  ];
  const PRESETS = {
    'Repas de fête': { apero: 'champagne et gougères\nblinis au saumon fumé', entree: 'foie gras\nsaint-jacques poêlées', plat: 'chapon rôti aux marrons\nsaumon en croûte', fromage: 'comté\nbrie\nroquefort', dessert: 'bûche au chocolat\nsalade d\'agrumes' },
    'Barbecue entre amis': { apero: 'chips et tapenade\nbrochettes de chorizo', entree: 'salade de tomates mozzarella', plat: 'côte de boeuf grillée\nbrochettes de poulet\nmerguez', fromage: 'chèvre frais\ncamembert', dessert: 'tarte aux fraises\nglace vanille' },
    'Raclette': { apero: 'charcuterie', entree: '', plat: 'raclette', fromage: '', dessert: 'salade de fruits' },
    'Dîner de la mer': { apero: 'huîtres', entree: 'saint-jacques', plat: 'bar en croûte de sel\nrisotto aux fruits de mer', fromage: 'chèvre', dessert: 'tarte au citron' },
    'Repas italien': { apero: 'bruschetta', entree: 'carpaccio de boeuf', plat: 'lasagnes\nosso buco', fromage: 'parmesan', dessert: 'tiramisu' }
  };
  const COL = { r: 'rouge', b: 'blanc', p: 'rosé', e: 'bulles' }, DOT = { r: '#7b1f3d', b: '#d9c36a', p: '#e39aa6', e: '#8fb06a', '': '#7a8580' };
  const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
  /* Profil des convives : on n'ouvre pas une grande bouteille pour des néophytes. Le « niveau » d'une bouteille vient de son prix (1er montant saisi) ou, à défaut, de mentions comme grand cru. */
  const PROF = {
    '': { t: 'Pas de préférence' },
    fete: { t: 'Fêtards', d: 'on veut de la convivialité, pas de grandes bouteilles', fit: [0, 3, -6, -18, -30], max: 2 },
    amat: { t: 'Amateurs', d: 'de bons vins, sans les plus prestigieux', fit: [0, -2, 3, -6, -16], max: 3 },
    conn: { t: 'Connaisseurs', d: 'les belles bouteilles sont bienvenues', fit: [0, -10, -4, 4, 8], max: 4 }
  };
  const TIERL = ['', 'vin simple', 'bon vin', 'belle bouteille', 'grande bouteille'];
  const priceOf = b => { const m = String(b.price || '').replace(/\s/g, '').match(/\d+(?:[.,]\d+)?/); return m ? parseFloat(m[0].replace(',', '.')) : null; };
  const tierOf = b => {
    const p = priceOf(b); if (p != null && p > 0) return { t: p <= 15 ? 1 : p <= 40 ? 2 : p <= 100 ? 3 : 4, p };
    const txt = [b.name, b.appellation, b.notes].join(' ').toLowerCase();
    if (/grand[s]? cru|cru class[ée]|premier grand cru|grand vin/.test(txt)) return { t: 3, p: null, kw: true };
    if (/premier[s]? cru|\b1ers? crus?\b/.test(txt)) return { t: 3, p: null, kw: true };
    return { t: 0, p: null };       // niveau inconnu : traité comme un bon vin, sans bonus ni pénalité forte
  };
  const qual = s => s >= 80 ? 'Excellent' : s >= 65 ? 'Très bon' : s >= 50 ? 'Correct' : 'Limite';
  const MATL = { wait: 'trop jeune', now: 'à boire', peak: 'à son apogée', soon: 'à boire vite', past: 'dépassé', unk: '' };

  /* ----- interface ----- */
  const tabBtn = document.createElement('button'); tabBtn.type = 'button'; tabBtn.role = 'tab'; tabBtn.dataset.t = 'menu'; tabBtn.setAttribute('aria-selected', 'false'); tabBtn.textContent = 'Menu complet';
  tabs.insertBefore(tabBtn, tabs.querySelector('[data-t=shop]'));
  const root = document.createElement('div'); root.id = 'accMenu'; root.hidden = true; shopDiv.before(root);
  root.innerHTML = `<form id="mrForm" autocomplete="off">
      <div class="mrrow"><label>Occasion (facultatif)<input id="mrName" type="text" placeholder="Dîner du 24 décembre, anniversaire…"></label>
        <label>Convives<input id="mrN" type="number" min="1" max="60" value="6"></label>
        <label>dont buveurs de vin<input id="mrD" type="number" min="0" max="60" placeholder="tous"></label></div>
      <label class="mrprof">Vos convives sont plutôt… <select id="mrProf">${Object.entries(PROF).map(([k, v]) => `<option value="${k}">${v.t}${v.d ? ' : ' + v.d : ''}</option>`).join('')}</select></label>
      <fieldset class="mrfs"><legend>Goûts de vos convives (facultatif)</legend>
        ${Object.entries(COL).map(([k, v]) => `<label><input type="checkbox" name="mrPref" value="${k}"> ${v === 'bulles' ? 'Bulles' : v[0].toUpperCase() + v.slice(1)}</label>`).join(' ')}
        <label><input type="checkbox" id="mrSweet"> Aiment le moelleux</label></fieldset>
      <p class="mropts"><label><input type="checkbox" id="mrAlt" checked> Proposer aussi une alternative d'une autre couleur (pour tous les goûts)</label>
        <label><input type="checkbox" id="mrMat" checked> Privilégier les vins prêts à boire</label>
        <label>Consommation <select id="mrCons"><option value="0.75">Légère (sobres, voiture)</option><option value="1" selected>Normale</option><option value="1.3">Généreuse (grands buveurs)</option></select></label></p>
      <div class="mrcourses">${COURSES.map(c => `<label>${c.t} <small class="muted">(un plat par ligne)</small><textarea id="mr_${c.id}" rows="3" placeholder="${c.ph.replace(/\n/g, ' ⏎ ')}"></textarea></label>`).join('')}</div>
      <div class="mrpre"><span class="muted">Modèles :</span> ${Object.keys(PRESETS).map(k => `<button type="button" class="chip" data-pre="${k}">${k}</button>`).join('')}</div>
      <div class="mract"><button type="submit" class="btnlike primary">Composer mes accords</button><button type="button" class="btnlike" id="mrClear">Effacer</button>
        <button type="button" class="btnlike" id="mrSave">Enregistrer ce menu</button><select id="mrLoad" aria-label="Menus enregistrés"><option value="">Menus enregistrés…</option></select><button type="button" class="btnlike" id="mrDel" hidden>Supprimer</button></div>
    </form><div id="mrOut" aria-live="polite"></div>`;
  const $m = s => root.querySelector(s);

  const read = () => ({
    name: $m('#mrName').value.trim(), n: Math.max(1, Math.min(60, +$m('#mrN').value || 1)), d: $m('#mrD').value === '' ? null : Math.max(0, Math.min(60, +$m('#mrD').value || 0)),
    prof: $m('#mrProf').value, prefs: [...root.querySelectorAll('[name=mrPref]:checked')].map(x => x.value), sweet: $m('#mrSweet').checked, alt: $m('#mrAlt').checked, mat: $m('#mrMat').checked, cons: +$m('#mrCons').value || 1,
    c: Object.fromEntries(COURSES.map(c => [c.id, $m('#mr_' + c.id).value]))
  });
  const fill = m => {
    $m('#mrName').value = m.name || ''; $m('#mrN').value = m.n || 6; $m('#mrD').value = m.d == null ? '' : m.d;
    $m('#mrProf').value = PROF[m.prof] ? m.prof : '';
    root.querySelectorAll('[name=mrPref]').forEach(x => x.checked = (m.prefs || []).includes(x.value)); $m('#mrSweet').checked = !!m.sweet; $m('#mrAlt').checked = m.alt !== false; $m('#mrMat').checked = m.mat !== false; $m('#mrCons').value = String(m.cons || 1); if ($m('#mrCons').value === '') $m('#mrCons').value = '1';
    for (const c of COURSES) $m('#mr_' + c.id).value = (m.c || {})[c.id] || '';
  };
  const saved = () => store.get('caveMenus', []);
  const refreshSaved = sel => {
    const l = saved(); $m('#mrLoad').innerHTML = '<option value="">Menus enregistrés…</option>' + l.map((x, i) => `<option value="${i}">${esc(x.name || 'Menu ' + (i + 1))}</option>`).join('');
    if (sel != null) $m('#mrLoad').value = String(sel); $m('#mrDel').hidden = $m('#mrLoad').value === '';
  };
  fill(store.get('caveMenuLast', { n: 6 })); refreshSaved();

  /* ----- calcul ----- */
  const dishesOf = t => String(t || '').split(/\n|;/).map(x => x.trim()).filter(Boolean).slice(0, 8);
  const volCl = b => { const t = String(b.volume || ''), m = t.replace(',', '.').match(/\d+(?:\.\d+)?/); let x = m ? parseFloat(m[0]) : 75; if (/ml/i.test(t)) x /= 10; else if (/(^|\d)\s*l\b|litre/i.test(t) && x < 10) x *= 100; else if (x < 5) x *= 100; return x >= 10 && x <= 1500 ? x : 75; };
  const glassesPer = g => Math.max(2, volCl(g.b) / 12.5);

  function compute(m) {
    const bottles = (typeof S !== 'undefined' ? S.bottles : []).filter(b => b.status === 'in');
    const drinkers = m.d == null ? m.n : Math.min(m.d, m.n), cache = new Map();
    const res = d => { if (!cache.has(d)) { const r = A.suggest(d, bottles), mp = new Map(); for (const x of r.all) mp.set(x.ids[0], x); cache.set(d, { r, mp }); } return cache.get(d); };
    const stock = new Map(); let prevBody = null; const out = [];
    for (const c of COURSES) {
      const dishes = dishesOf(m.c[c.id]); if (!dishes.length) continue;
      const rs = dishes.map(res), glasses = Math.round(drinkers * c.gl * (m.cons || 1) * 10) / 10;
      const cand = [];
      for (const x of rs[0].r.all) {
        const id = x.ids[0], per = rs.map(r => (r.mp.get(id) || { score: 0 }).score), mean = per.reduce((a, b) => a + b, 0) / per.length, mr = Math.min(...per);
        const wmin = ['apero', 'fromage', 'dessert'].includes(c.id) ? 0.3 : 0.5;     // fromages, desserts, bouchées : on goûte à tout ; plats : chacun choisit le sien
        let sc = dishes.length > 1 ? wmin * mr + (1 - wmin) * mean : per[0];
        const col = x.w.color || '', tr = tierOf(x.b), pf = PROF[m.prof || ''] || PROF[''];
        const fit = pf.fit ? pf.fit[tr.t || 2] : 0, tooGood = !!pf.max && tr.t > pf.max;
        if (m.prefs.length) sc += m.prefs.includes(col) ? 5 : -4;
        if (m.sweet && x.w.sweet >= 2 && c.id !== 'apero') sc += 5;
        if (m.mat && typeof maturity === 'function') sc += { wait: -12, past: -10, soon: 2, now: 3, peak: 5 }[maturity(x.b)] || 0;
        if (prevBody != null && c.id !== 'dessert' && c.id !== 'fromage' && x.w.body < prevBody - 1) sc -= Math.min(10, 5 * (prevBody - 1 - x.w.body));
        if (!stock.has(id)) stock.set(id, x.n);
        cand.push({ g: x, id, adj: sc + (m.sw && m.sw[c.id] === id ? 1000 : 0), per, col, tr, fit, tooGood });
      }
      cand.sort((a, b) => (b.adj + b.fit) - (a.adj + a.fit));
      const picks = []; let missing = 0, left = glasses;
      const take = (cd, gl, role) => {
        const gpb = glassesPer(cd.g), need = Math.max(1, Math.ceil(gl / gpb - 0.25)), av = stock.get(cd.id) || 0, got = Math.min(av, need);
        if (got <= 0) return 0;
        stock.set(cd.id, av - got);
        picks.push({ ...cd, role, qty: got, need, av, gl: Math.min(gl, got * gpb) }); return got * gpb;
      };
      const ok0 = cand.filter(x => x.adj >= 42 && (stock.get(x.id) || 0) > 0), ok1 = ok0.filter(x => !x.tooGood), ok = ok1.length ? ok1 : ok0;   // profil : on écarte les bouteilles trop prestigieuses pour ces convives, sauf s'il n'y a rien d'autre
      const kept = ok0.length - ok1.length;
      if (ok.length) {
        const prim = ok[0];
        const alt = m.alt ? ok.find(x => x.col !== prim.col && x.adj >= 45 && x.id !== prim.id) : null;
        // nombre de bouteilles du service (tolérance d'un quart de bouteille), réparti entre le vin conseillé (≈ 65 %) et l'alternative d'une autre couleur (≈ 35 %) sans arrondir deux fois
        const gpb0 = glassesPer(prim.g), total = Math.max(1, Math.ceil(glasses / gpb0 - 0.25)), altB = alt && total >= 2 ? Math.max(1, Math.round(total * 0.35)) : 0, tol = gpb0 * 0.3;
        let done = take(prim, (total - altB) * gpb0, 'principal');
        if (altB) done += take(alt, altB * glassesPer(alt.g), 'alternative');
        // complément si le stock du vin principal ne suffit pas
        for (const f of ok.slice(1)) {
          if (done >= glasses - tol) break;
          if (f === alt || f.col !== prim.col || f.adj < prim.adj - 15) continue;
          done += take(f, glasses - done, 'complément');
        }
        if (done < glasses - tol) {                                   // dernier recours : n'importe quel vin correct restant
          for (const f of ok.slice(1)) { if (done >= glasses - tol) break; if (picks.some(p => p.id === f.id)) continue; done += take(f, glasses - done, 'complément'); }
        }
        missing = Math.max(0, Math.ceil((glasses - done - tol) / 6));
        prevBody = prim.g.w.body;
      } else missing = Math.max(1, Math.ceil(glasses / 6));
      // autres vins possibles pour ce service (au choix, sans doubler les quantités) : d'abord une autre couleur, puis des appellations différentes
      const used = new Set(picks.map(x => x.id)), pool = cand.filter(x => !used.has(x.id) && x.adj >= 40 && x.adj < 900 && (stock.get(x.id) || 0) > 0 && (!x.tooGood || !ok1.length));
      const others = []; const seenApp = new Set(picks.map(x => (x.g.b.appellation || x.g.b.name || '').toLowerCase()));
      const addO = x => { others.push(x); seenApp.add((x.g.b.appellation || x.g.b.name || '').toLowerCase()); };
      for (const col of [...new Set(pool.map(x => x.col))]) { if (picks.some(x => x.col === col) || others.length >= 3) continue; const x = pool.find(y => y.col === col && !others.includes(y)); if (x) addO(x); }
      for (const x of pool) { if (others.length >= 3) break; if (others.includes(x) || seenApp.has((x.g.b.appellation || x.g.b.name || '').toLowerCase())) continue; addO(x); }
      for (const x of pool) { if (others.length >= 3) break; if (!others.includes(x)) addO(x); }
      const altList = others.map(x => ({ ...x, need: Math.max(1, Math.ceil(glasses / glassesPer(x.g) - 0.25)), av: x.g.n }));
      // meilleur vin propre à chaque plat quand il diffère nettement du choix commun
      const alone = [];
      if (dishes.length > 1) dishes.forEach((d, i) => { const best = rs[i].r.all[0], mine0 = picks.length ? (picks[0].per[i] || 0) : 0; if (best && !picks.some(p => p.id === best.ids[0]) && best.score >= 60 && best.score > mine0 + 10) alone.push({ d, g: best, score: best.score, mine: mine0 }); });
      out.push({ c, kept: ok1.length ? kept : 0, dishes, glasses, picks, missing, alone, altList, swapped: !!(m.sw && m.sw[c.id] && picks.some(x => x.id === m.sw[c.id])), styles: rs[0].r.styles, per: rs.map(r => r.r) });
    }
    return { courses: out, drinkers, n: m.n };
  }

  /* ----- affichage ----- */
  const pickHtml = (p, dishes) => {
    const b = p.g.b, why = p.g.why.filter(y => y.txt).sort((a, c) => Math.abs(c.pts) - Math.abs(a.pts)).slice(0, 3), sc = Math.round(Math.max(0, Math.min(100, p.adj)));
    const mt = typeof maturity === 'function' ? MATL[maturity(b)] : '';
    const roleT = { principal: 'Vin conseillé', alternative: 'Alternative (autre couleur)', 'complément': 'Complément (stock)' }[p.role];
    return `<li class="accCard mrpick ${p.role}"><div class="bd"><div class="mrrole">${roleT}</div>
      <div class="tt"><i class="dot" style="background:${DOT[p.col] || DOT['']}"></i><b>${esc(b.name || '(sans nom)')}</b>${b.producer ? ' <span class="muted">' + esc(b.producer) + '</span>' : ''}</div>
      <div class="muted">${esc([b.appellation, b.vintage, mt].filter(Boolean).join(' · '))}${p.tr && p.tr.t ? ` · <span class="mrtier t${p.tr.t}">${esc(TIERL[p.tr.t])}${p.tr.p ? ' ≈ ' + Math.round(p.tr.p) + ' €' : ''}</span>` : ''}</div>
      <div class="bar" role="img" aria-label="Accord ${sc} %"><span style="width:${sc}%"></span></div><div class="sc"><b>${qual(sc)}</b> · ${sc} %${dishes.length > 1 ? ' (tous les plats)' : ''}</div>
      ${dishes.length > 1 ? `<div class="mrper">${dishes.map((d, i) => `<span class="pill">${esc(d)} : ${Math.round(p.per[i])} %</span>`).join('')}</div>` : ''}
      <div class="mrqty"><b>À sortir : ${p.qty} bouteille${p.qty > 1 ? 's' : ''}</b> <span class="muted">(${p.av} en cave${p.qty < p.need ? ', il en faudrait ' + p.need : ''})</span></div>
      <ul class="why">${why.map(y => `<li class="${y.ok ? 'ok' : 'ko'}">${esc(y.txt)}</li>`).join('')}</ul>
      <button type="button" class="btnlike" data-open="${esc(b.id)}">Voir la bouteille</button></div></li>`;
  };
  function show(m, r) {
    const tot = new Map(); for (const c of r.courses) for (const p of c.picks) { const k = p.id, t = tot.get(k) || { p, q: 0, cs: [] }; t.q += p.qty; t.cs.push(c.c.t); tot.set(k, t); }
    const nb = [...tot.values()].reduce((a, t) => a + t.q, 0), short = r.courses.reduce((a, c) => a + c.missing, 0);
    let h = `<h4>${esc(m.name || 'Votre menu')} <span class="muted">· ${m.n} convive${m.n > 1 ? 's' : ''}${r.drinkers !== m.n ? ' (' + r.drinkers + ' buveur' + (r.drinkers > 1 ? 's' : '') + ')' : ''}${PROF[m.prof] && m.prof ? ' · ' + PROF[m.prof].t.toLowerCase() : ''}</span></h4>`;
    if (!r.courses.length) { root.querySelector('#mrOut').innerHTML = '<p class="muted">Saisissez au moins un plat (un par ligne) dans l\'une des parties du menu.</p>'; return; }
    h += `<div class="mrsum"><div><strong>${nb}</strong> bouteille${nb > 1 ? 's' : ''} à sortir</div><div><strong>${r.drinkers ? Math.round(nb / r.drinkers * 100) / 100 : 0}</strong> bouteille par buveur</div><div><strong>${tot.size}</strong> vin${tot.size > 1 ? 's' : ''} différent${tot.size > 1 ? 's' : ''}</div><div class="${short ? 'warn' : ''}"><strong>${short}</strong> à acheter</div></div>`;
    for (const c of r.courses) {
      h += `<section class="mcourse"><h4>${c.c.t} <span class="muted">· ≈ ${Math.round(c.glasses)} verres</span></h4><div class="pills">${c.dishes.map(d => `<span class="pill">${esc(d)}</span>`).join('')}</div>`;
      if (c.picks.length) h += `<ul class="accTop">${c.picks.map(p => pickHtml(p, c.dishes)).join('')}</ul>`;
      if (c.altList.length) h += `<div class="mralts"><p><b>${c.picks.length ? 'Autres vins possibles pour ce service' : 'Vins envisageables'}</b> <span class="muted">(au choix, à la place du vin conseillé, mêmes quantités)</span>${c.swapped ? ' <button type="button" class="chip" data-unswap="' + c.c.id + '">Revenir au choix automatique</button>' : ''}</p><ul class="mraltl">${c.altList.map(a => { const sc = Math.round(Math.max(0, Math.min(100, a.adj))); return `<li><i class="dot" style="background:${DOT[a.col] || DOT['']}"></i><span class="mran"><b>${esc(a.g.b.name || '(sans nom)')}</b>${a.g.b.vintage ? ' ' + esc(a.g.b.vintage) : ''}${a.g.b.appellation ? ' <span class="muted">' + esc(a.g.b.appellation) + '</span>' : ''} <span class="muted">· ${sc} % · ${a.av} en cave${a.av < a.need ? ' (il en faudrait ' + a.need + ')' : ', ' + a.need + ' à sortir'}</span></span> <button type="button" class="chip" data-swap="${c.c.id}" data-id="${esc(a.id)}">Choisir celui-ci</button> <button type="button" class="chip" data-open="${esc(a.g.b.id)}">Voir</button></li>`; }).join('')}</ul></div>`;
      if (c.alone.length) h += `<p class="mralone"><b>Meilleur vin pour un plat en particulier</b> (à ouvrir si une partie des convives le choisit) :</p><ul>${c.alone.map(a => `<li><b>${esc(a.d)}</b> : ${esc(a.g.b.name)}${a.g.b.vintage ? ' ' + esc(a.g.b.vintage) : ''} <span class="muted">(${a.score} % au lieu de ${Math.round(a.mine)} %)</span> <button type="button" class="chip" data-open="${esc(a.g.b.id)}">Voir</button></li>`).join('')}</ul>`;
      if (c.kept) h += `<p class="muted mrkept">${c.kept} bouteille${c.kept > 1 ? 's' : ''} de ce service ${c.kept > 1 ? 'ont' : 'a'} été écartée${c.kept > 1 ? 's' : ''} : trop prestigieuse${c.kept > 1 ? 's' : ''} pour des ${esc(PROF[m.prof].t.toLowerCase())}. Gardez-les pour une autre occasion.</p>`;
      if (c.missing) h += `<p class="notice">${c.picks.length ? 'Le stock ne suffit pas pour ' + c.missing + ' bouteille(s) de plus' : 'Aucune bouteille de votre cave ne convient vraiment'} : pensez à acheter ${c.styles.slice(0, 2).map(s => '« ' + esc(s.n) + ' »').join(' ou ')}.</p>`;
      h += '</section>';
    }
    h += `<section class="mrrecap"><h4>Récapitulatif à sortir de la cave</h4><table><thead><tr><th>Vin</th><th>Qté</th><th>Service</th></tr></thead><tbody>${[...tot.values()].map(t => `<tr><td>${esc(t.p.g.b.name)}${t.p.g.b.vintage ? ' ' + esc(t.p.g.b.vintage) : ''}</td><td>${t.q}</td><td>${esc(t.cs.join(', '))}</td></tr>`).join('')}</tbody></table>
      <p class="mract"><button type="button" class="btnlike" id="mrCopy">Copier le menu</button><button type="button" class="btnlike" id="mrPrint">Imprimer</button></p>
      <p class="muted"><small>Quantités calculées pour une consommation « ${({ 0.75: 'légère', 1: 'normale', 1.3: 'généreuse' })[m.cons || 1] || 'normale'} » : environ ${Math.round(r.courses.reduce((a, c) => a + c.glasses, 0) / Math.max(1, r.drinkers) * 10) / 10} verre(s) par buveur sur tout le repas, 12,5 cl par verre ; les vins déjà utilisés dans un service ne sont plus comptés dans les suivants. Les choix tiennent compte de l'ordre du repas (du plus léger au plus puissant), de la maturité et des goûts indiqués.</small></p></section>`;
    root.querySelector('#mrOut').innerHTML = h;
    last = { m, r, nb, tot };
  }
  let last = null;
  const textOf = () => {
    const { m, r, nb } = last; const L = [`${m.name || 'Menu'} – ${m.n} convive(s)${PROF[m.prof] && m.prof ? ' (' + PROF[m.prof].t.toLowerCase() + ')' : ''}`, ''];
    for (const c of r.courses) {
      L.push(c.c.t + ' : ' + c.dishes.join(' / '));
      for (const p of c.picks) L.push(`   ${p.role === 'alternative' ? 'Alternative' : p.role === 'complément' ? 'Complément' : 'Vin'} : ${p.g.b.name}${p.g.b.vintage ? ' ' + p.g.b.vintage : ''}${p.g.b.producer ? ' (' + p.g.b.producer + ')' : ''} × ${p.qty}`);
      if (c.altList && c.altList.length) L.push('   Autres idées : ' + c.altList.map(a => a.g.b.name + (a.g.b.vintage ? ' ' + a.g.b.vintage : '')).join(' ; '));
      if (c.missing) L.push(`   À acheter : ${c.missing} bouteille(s) (${c.styles[0].n})`);
      L.push('');
    }
    L.push(`Total : ${nb} bouteille(s) à sortir.`); return L.join('\n');
  };

  /* ----- actions ----- */
  root.querySelector('#mrForm').addEventListener('submit', e => { e.preventDefault(); const m = read(); store.set('caveMenuLast', m); show(m, compute(m)); root.querySelector('#mrOut').scrollIntoView({ block: 'nearest' }); });
  root.addEventListener('click', e => {
    const pre = e.target.closest('[data-pre]'); if (pre) { const p = PRESETS[pre.dataset.pre], m = read(); for (const c of COURSES) m.c[c.id] = p[c.id] || ''; m.name = m.name || pre.dataset.pre; fill(m); return; }
    if (e.target.id === 'mrClear') { fill({ n: 6 }); root.querySelector('#mrOut').innerHTML = ''; store.set('caveMenuLast', { n: 6 }); return; }
    if (e.target.id === 'mrSave') { const m = read(); if (!Object.values(m.c).some(x => x.trim())) { toast('Saisissez au moins un plat'); return; } m.name = m.name || 'Menu du ' + new Date().toLocaleDateString((window.LOCALE || 'fr-FR')); const l = saved().filter(x => x.name !== m.name); l.unshift(m); store.set('caveMenus', l.slice(0, 30)); refreshSaved(0); toast('Menu enregistré sur cet appareil'); return; }
    if (e.target.id === 'mrDel') { const i = +$m('#mrLoad').value, l = saved(); l.splice(i, 1); store.set('caveMenus', l); refreshSaved(); return; }
    if (e.target.id === 'mrCopy' && last) { const t = textOf(); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast('Menu copié'), () => { const ta = document.createElement('textarea'); ta.value = t; document.body.append(ta); ta.select(); try { document.execCommand('copy'); toast('Menu copié'); } catch {} ta.remove(); }); return; }
    if (e.target.id === 'mrPrint' && last) {
      const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;width:0;height:0;border:0'; document.body.append(f);
      f.contentDocument.write(`<!doctype html><meta charset="utf-8"><title>${esc(last.m.name || 'Menu')}</title><style>body{font:14px/1.5 system-ui,sans-serif;margin:24px}pre{white-space:pre-wrap;font:inherit}</style><h2>${esc(last.m.name || 'Menu')}</h2><pre>${esc(textOf())}</pre>`); f.contentDocument.close();
      f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => f.remove(), 2000); return;
    }
    const sw = e.target.closest('[data-swap]'); if (sw && last) { last.m.sw = { ...(last.m.sw || {}), [sw.dataset.swap]: sw.dataset.id }; show(last.m, compute(last.m)); return; }
    const un = e.target.closest('[data-unswap]'); if (un && last) { const q = { ...(last.m.sw || {}) }; delete q[un.dataset.unswap]; last.m.sw = q; show(last.m, compute(last.m)); return; }
    const o = e.target.closest('[data-open]'); if (o) {
      const b = S.bottles.find(x => x.id === o.dataset.open); if (!b) return; dlg.close();
      try { if (!unplaced(b) && typeof setView === 'function') setView('racks'); hl = new Set([b.id]); render(); showBottle(b); } catch {}
    }
  });
  $m('#mrLoad').addEventListener('change', e => { const i = e.target.value; if (i !== '') fill(saved()[+i] || {}); $m('#mrDel').hidden = i === ''; });
})();
