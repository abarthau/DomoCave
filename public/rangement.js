/* Assistant « Optimiser le rangement » (vue Casiers) : propose un nouvel ordre des bouteilles
   (regroupement par appellation / région / couleur / cépage / producteur, à boire vite en haut ou
   vins plus frais en bas, suppression des trous), montre un avant/après, puis applique en une fois
   (annulable). Aucune donnée inventée : tout vient des fiches. */
(function () {
  const COL_ORDER = { rouge: 0, 'rosé': 1, blanc: 2, effervescent: 3 };
  const KEYS = { appellation: ['Appellation', b => b.appellation], region: ['Région', b => b.region], color: ['Couleur', b => b.color], grape: ['Cépage', b => b.grape], producer: ['Producteur', b => b.producer], none: ['Aucun (garder l\'ordre actuel)', () => ''] };
  const norm = s => String(s || '').trim().toLowerCase();
  const gk = (b, k) => norm(KEYS[k][1](b)) || '~ non renseigné';
  const gl = (b, k) => String(KEYS[k][1](b) || '').trim() || 'Non renseigné';
  const band = (b, mode) => {
    if (mode === 'maturity') return { soon: 0, past: 0, now: 1, peak: 2, unk: 2, wait: 3 }[maturity(b)] ?? 2;   // à boire vite en haut, à garder en bas
    if (mode === 'cool') return { rouge: 0, 'rosé': 1, blanc: 1, effervescent: 2 }[b.color] ?? 0;               // le bas est plus frais et plus stable
    return 0;
  };
  const cmpK = (a, b) => (a[0] === '~') - (b[0] === '~') || a.localeCompare(b, 'fr');   // « non renseigné » toujours en dernier
  const vint = b => parseInt(b.vintage, 10) || 9999;

  const MATS = { vite: ['soon', 'past'], bon: ['now', 'peak'], garde: ['wait'] };
  const hasRule = rl => !!(rl && (rl.color || rl.zone || rl.mat));
  const ruleOf = rl => b => (!rl.color || b.color === rl.color)
    && (!rl.zone || norm(rl.zone[0] === 'r' ? b.region : b.appellation) === norm(rl.zone.slice(2)))
    && (!rl.mat || MATS[rl.mat].includes(maturity(b)));
  const keyOf = x => x.rack + '|' + x.row + '|' + x.col;

  function plan(o) {
    const racks = S.racks.filter(r => o.racks.has(r.id));
    const mine = S.bottles.filter(b => b.status === 'in' && (o.racks.has(b.rack) || (o.unplaced && unplaced(b)) || (o.aside && o.aside.has(b.id) && unplaced(b))));
    const constrained = racks.some(r => hasRule(o.rules[r.id]));
    // sans contrainte : un seul ensemble de casiers ; avec contraintes : chaque casier a ses propres règles
    const groups = (constrained ? racks.map(r => [r]) : [racks]).map(rs => ({ racks: rs, rule: constrained && hasRule(o.rules[rs[0].id]) ? ruleOf(o.rules[rs[0].id]) : null, items: [] }));
    for (const g of groups) {
      g.slots = [];
      for (const r of g.racks) for (let i = 0; i < r.rows; i++) for (let j = 0; j < r.cols; j++) g.slots.push({ rack: r.id, row: i, col: j, ri: S.racks.indexOf(r) });
      // avec un critère vertical, les rangées du haut de tous les casiers d'un même ensemble sont remplies d'abord
      g.slots.sort(o.vertical === 'none' ? (a, b) => a.ri - b.ri || a.row - b.row || a.col - b.col : (a, b) => a.row - b.row || a.ri - b.ri || a.col - b.col);
    }
    // départage à l'identique de l'ordre des emplacements (sinon des bouteilles identiques échangeraient leur place sans raison)
    const cur = b => (unplaced(b) ? 1e9 : o.vertical === 'none' || !constrained && racks.length < 2 ? S.racks.indexOf(rackOf(b.rack)) * 1e6 + b.row * 1e3 + b.col : (constrained ? S.racks.indexOf(rackOf(b.rack)) * 1e6 + b.row * 1e3 + b.col : b.row * 1e6 + S.racks.indexOf(rackOf(b.rack)) * 1e3 + b.col));
    const sorted = [...mine].sort((a, b) => band(a, o.vertical) - band(b, o.vertical)
      || (o.group === 'none' ? 0 : cmpK(gk(a, o.group), gk(b, o.group)))
      || (o.group2 === 'none' ? 0 : cmpK(gk(a, o.group2), gk(b, o.group2)))
      || vint(a) - vint(b) || String(a.name).localeCompare(String(b.name), 'fr') || cur(a) - cur(b));
    const idx = new Map(sorted.map((b, n) => [b.id, n]));
    const fits = (g, b) => !g.rule || g.rule(b);
    // bouteilles qui ne conviennent à aucun casier : elles restent en place (leur emplacement est réservé)
    const nomatch = [], reserved = new Set(), pending = [];
    for (const b of sorted) { if (!groups.some(g => fits(g, b))) { nomatch.push(b); if (!unplaced(b)) reserved.add(keyOf(b)); } else pending.push(b); }
    for (const g of groups) g.slots = g.slots.filter(s => !reserved.has(keyOf(s)));
    const noroom = [];
    // les bouteilles déjà rangées sont servies avant les non affectées ; un casier à contrainte est préféré à un casier libre
    for (const b of [...pending.filter(b => !unplaced(b)), ...pending.filter(unplaced)]) {
      const c = groups.filter(g => fits(g, b) && g.items.length < g.slots.length);
      const g = c.find(x => x.rule) || c[0];
      if (g) g.items.push(b); else noroom.push(b);
    }
    const target = new Map();
    for (const g of groups) {
      g.items.sort((a, b) => idx.get(a.id) - idx.get(b.id));
      let slots = g.slots;
      if (!o.compact && !constrained) {     // sans « supprimer les trous » : on réutilise d'abord les emplacements déjà occupés
        const was = new Set(mine.filter(b => !unplaced(b)).map(keyOf));
        slots = slots.filter(s => was.has(keyOf(s))).concat(slots.filter(s => !was.has(keyOf(s))));
      }
      g.items.forEach((b, n) => target.set(b.id, slots[n]));
    }
    const moves = [], undo = [];
    for (const b of mine) {
      const t = target.get(b.id);
      if (t) { if (b.rack !== t.rack || b.row !== t.row || b.col !== t.col) { moves.push({ id: b.id, rack: t.rack, row: t.row, col: t.col }); undo.push({ id: b.id, rack: unplaced(b) ? null : b.rack, row: b.row, col: b.col }); } }
      else if (noroom.includes(b) && !unplaced(b)) { moves.push({ id: b.id, rack: null }); undo.push({ id: b.id, rack: b.rack, row: b.row, col: b.col }); }
    }
    return { racks, mine, target, moves, undo, nomatch: nomatch.length, noroom: noroom.length, noroomPlaced: noroom.filter(b => !unplaced(b)).length, constrained };
  }

  // part des voisins (horizontal + vertical) du même groupe, avant / après
  function cohesion(racks, posOf, bottles, k) {
    if (k === 'none') return null;
    const g = new Map(); for (const b of bottles) { const p = posOf(b); if (p) g.set(p.rack + '|' + p.row + '|' + p.col, gk(b, k)); }
    let same = 0, tot = 0;
    for (const [key, v] of g) { const [r, i, j] = key.split('|'); for (const nk of [r + '|' + i + '|' + (+j + 1), r + '|' + (+i + 1) + '|' + j]) if (g.has(nk)) { tot++; if (g.get(nk) === v) same++; } }
    return tot ? Math.round(100 * same / tot) : null;
  }

  function css() {
    if (document.getElementById('rgCss')) return;
    const st = document.createElement('style'); st.id = 'rgCss';
    st.textContent = `
#rgOv{position:fixed;inset:0;z-index:90;background:rgba(0,0,0,.55);display:flex;align-items:flex-start;justify-content:center;overflow:auto;padding:18px 10px}
#rgBox{background:var(--card);color:var(--ink);border:1px solid var(--line);border-radius:14px;max-width:880px;width:100%;padding:16px 18px;box-shadow:0 12px 40px rgba(0,0,0,.4)}
#rgBox h2{margin:0 0 4px;font-size:20px}#rgBox .muted{color:var(--muted)}
#rgBox fieldset{border:1px solid var(--line);border-radius:10px;margin:10px 0;padding:8px 12px}#rgBox legend{font-weight:700;padding:0 6px}
#rgBox label{display:block;margin:5px 0;line-height:1.35}#rgBox select{max-width:100%;background:var(--field);color:var(--ink);border:1px solid var(--line);border-radius:8px;padding:5px 8px}
#rgBox .rgRow{display:flex;gap:14px;flex-wrap:wrap}#rgBox .rgRow>fieldset{flex:1 1 260px}
#rgBox .rgKpi{display:flex;gap:10px;flex-wrap:wrap;margin:10px 0}#rgBox .rgKpi b{font-size:18px}
#rgBox .rgKpi span{background:var(--field);border:1px solid var(--line);border-radius:10px;padding:6px 12px}
#rgBox .rgCmp{display:grid;grid-template-columns:1fr 1fr;gap:10px}@media(max-width:620px){#rgBox .rgCmp{grid-template-columns:1fr}}
#rgBox .rgR{margin:0 0 8px}#rgBox .rgR h4{margin:0 0 3px;font-size:13px}
#rgBox .rgG{display:grid;gap:2px}#rgBox .rgG i{display:block;aspect-ratio:1;border-radius:50%;background:color-mix(in srgb,var(--ink) 8%,transparent);min-width:6px}
#rgBox .rgLeg{display:flex;flex-wrap:wrap;gap:4px 12px;font-size:13px;margin:8px 0}#rgBox .rgLeg i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:4px}
#rgBox .rgAct{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;margin-top:12px}
#rgBox .rgAct button{background:var(--card);color:var(--ink)}#rgBox .rgAct .rgGo{background:var(--wine);border-color:var(--wine);color:#fff}#rgBox .rgAct .rgGo:disabled{opacity:.5}
#rgBox .rgG i.c-rouge{background:radial-gradient(circle at 38% 32%,#a63358,#6b1e37 62%,#451226)}
#rgBox .rgG i.c-blanc{background:radial-gradient(circle at 38% 32%,#f2e69a,#dccb7c 62%,#b3a14e)}
#rgBox .rgG i.c-rose{background:radial-gradient(circle at 38% 32%,#f7b9c3,#e39aa6 62%,#c27381)}
#rgBox .rgG i.c-effervescent{background:radial-gradient(circle at 38% 32%,#d3e5ab,#b8c98d 62%,#8ea462)}
#rgBox .rgG i.c-x{background:radial-gradient(circle at 38% 32%,#9aa5ae,#7a8580 62%,#58625d)}
#rgBox .rgG i.m-now{background:radial-gradient(circle at 38% 32%,#6fd08c,#2f9a55 62%,#1c6b38)}
#rgBox .rgG i.m-peak{background:radial-gradient(circle at 38% 32%,#f6d97a,#d4a82e 62%,#9c7a14)}
#rgBox .rgG i.m-soon{background:radial-gradient(circle at 38% 32%,#ffb877,#e2792a 62%,#a9500f)}
#rgBox .rgG i.m-past{background:radial-gradient(circle at 38% 32%,#8e8e8e,#5f5f5f 62%,#3a3a3a)}
#rgBox .rgG i.m-wait{background:radial-gradient(circle at 38% 32%,#8fc0f2,#4b88c9 62%,#2d5e96)}
#rgBox .rgG i.m-unk{background:transparent;box-shadow:inset 0 0 0 2px color-mix(in srgb,var(--ink) 35%,transparent)}
#rgBox .rgLeg i.c-rouge{background:#6b1e37}#rgBox .rgLeg i.c-blanc{background:#dccb7c}#rgBox .rgLeg i.c-rose{background:#e39aa6}#rgBox .rgLeg i.c-effervescent{background:#b8c98d}#rgBox .rgLeg i.c-x{background:#7a8580}
#rgBox .rgLeg i.m-now{background:#2f9a55}#rgBox .rgLeg i.m-peak{background:#d4a82e}#rgBox .rgLeg i.m-soon{background:#e2792a}#rgBox .rgLeg i.m-past{background:#5f5f5f}#rgBox .rgLeg i.m-wait{background:#4b88c9}#rgBox .rgLeg i.m-unk{background:transparent;box-shadow:inset 0 0 0 2px #888}
#rgBox .rgRk{display:flex;flex-wrap:wrap;gap:4px 8px;align-items:center;border-top:1px solid var(--line);padding:5px 0}#rgBox .rgRk:first-child{border-top:0}#rgBox .rgRkN{flex:1 1 150px;margin:0}#rgBox .rgRk select{flex:1 1 170px;font-size:13px}
#rgBox .rgBar{height:6px;border-radius:4px;background:var(--field);overflow:hidden;margin:4px 0 10px}#rgBox .rgBar div{height:100%;background:var(--wine)}
#rgBox .rgBot{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:16px}#rgBox .rgDot{display:inline-block;width:18px;height:18px;border-radius:50%}
#rgBox .rgDot.c-rouge{background:#6b1e37}#rgBox .rgDot.c-blanc{background:#dccb7c}#rgBox .rgDot.c-rose{background:#e39aa6}#rgBox .rgDot.c-effervescent{background:#b8c98d}#rgBox .rgDot.c-x{background:#7a8580}
#rgBox .rgMini i{border-radius:50%;box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--ink) 18%,transparent)}
#rgBox .rgMini i.c-rouge{background:#6b1e37}#rgBox .rgMini i.c-blanc{background:#dccb7c}#rgBox .rgMini i.c-rose{background:#e39aa6}#rgBox .rgMini i.c-effervescent{background:#b8c98d}#rgBox .rgMini i.c-x{background:#7a8580}
#rgBox .rgMini i.from{box-shadow:0 0 0 3px #e2792a;position:relative;z-index:1}#rgBox .rgMini i.to{box-shadow:0 0 0 3px #2f9a55,inset 0 0 0 2px #fff;position:relative;z-index:1;background-color:color-mix(in srgb,#2f9a55 35%,transparent)}
#rgBox .rgSw{display:inline-block;width:12px;height:12px;border-radius:50%}#rgBox .rgSw.from{box-shadow:0 0 0 3px #e2792a}#rgBox .rgSw.to{box-shadow:0 0 0 3px #2f9a55}
#rgBox .rgTr{display:flex;flex-wrap:wrap;gap:6px 8px;align-items:center}#rgBox .rgTr select,#rgBox .rgTr input{flex:1 1 160px;background:var(--field);color:var(--ink);border:1px solid var(--line);border-radius:8px;padding:6px 8px}#rgBox .rgTr button{flex:0 0 auto;background:var(--card);color:var(--ink)}
#rgBox .rgTip{font-size:13px;margin:4px 0 0}`;
    document.head.appendChild(st);
  }

    function grid(r, colorOf) {
    const cells = [];
    for (let i = 0; i < r.rows; i++) for (let j = 0; j < r.cols; j++) { const c = colorOf(r.id, i, j); cells.push(`<i class="${c ? c.c : ''}" title="${esc(c ? c.t : 'Libre')}"></i>`); }
    return `<div class="rgG" style="grid-template-columns:repeat(${r.cols},1fr);max-width:${Math.min(r.cols * 16, 360)}px">${cells.join('')}</div>`;
  }

  const RL_KEY = 'caveRgRules';
  const loadRules = () => { try { return JSON.parse(localStorage.getItem(RL_KEY)) || {}; } catch (e) { return {}; } };
  const saveRules = o => { try { localStorage.setItem(RL_KEY, JSON.stringify(o)); } catch (e) { /* stockage indisponible */ } };
  function rkRow(r) {
    const rl = (window.__rgRules || {})[r.id] || {}, inn = S.bottles.filter(b => b.status === 'in');
    const uniq = f => [...new Set(inn.map(b => String(b[f] || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));
    const so = (v, t, sel) => `<option value="${esc(v)}"${v === sel ? ' selected' : ''}>${esc(t)}</option>`;
    return `<div class="rgRk" data-id="${esc(r.id)}"><label class="rgRkN"><input type="checkbox" value="${esc(r.id)}" checked> ${esc(r.name)} <span class="muted">(${r.rows}×${r.cols})</span></label>
      <select data-f="color" aria-label="Couleur autorisée dans ${esc(r.name)}">${so('', 'Toutes couleurs', rl.color || '')}${['rouge', 'blanc', 'rosé', 'effervescent'].map(c => so(c, 'Que du ' + c, rl.color)).join('')}</select>
      <select data-f="zone" aria-label="Région ou appellation autorisée dans ${esc(r.name)}">${so('', 'Toutes régions / appellations', rl.zone || '')}<optgroup label="Région">${uniq('region').map(v => so('r:' + v, v, rl.zone)).join('')}</optgroup><optgroup label="Appellation">${uniq('appellation').map(v => so('a:' + v, v, rl.zone)).join('')}</optgroup></select>
      <select data-f="mat" aria-label="Maturité autorisée dans ${esc(r.name)}">${so('', 'Toutes maturités', rl.mat || '')}${so('vite', 'À boire vite (bientôt ou dépassé)', rl.mat)}${so('bon', 'À boire (maintenant ou apogée)', rl.mat)}${so('garde', 'À garder (pas encore prêt)', rl.mat)}</select></div>`;
  }

  /* ---------- mémoire locale : paramétrage, essais, bouteilles posées de côté, annulation ---------- */
  const LSK = { cfg: 'caveRgCfg', trials: 'caveRgTrials', aside: 'caveRgAside', undo: 'caveRgUndo' };
  const lget = (k, d) => { try { const v = JSON.parse(localStorage.getItem(LSK[k])); return v == null ? d : v; } catch (e) { return d; } };
  const lset = (k, v) => { try { localStorage.setItem(LSK[k], JSON.stringify(v)); } catch (e) { /* stockage indisponible */ } };

  /* ---------- ordre sûr des déplacements : jamais vers un emplacement encore occupé ---------- */
  function buildSteps(moves) {
    const pos = new Map(), occ = new Map(), pending = new Map(), steps = [];
    const key = (r, i, j) => r + '|' + i + '|' + j;
    for (const b of S.bottles) if (b.status === 'in' && !unplaced(b)) { pos.set(b.id, { rack: b.rack, row: b.row, col: b.col }); occ.set(key(b.rack, b.row, b.col), b.id); }
    for (const m of moves) pending.set(m.id, m.rack == null ? null : { rack: m.rack, row: m.row, col: m.col });
    const asideNow = new Set();
    let guard = moves.length * 3 + 10;
    while (pending.size && guard-- > 0) {
      let pick = null;
      for (const [id, t] of pending) if (t === null || !occ.has(key(t.rack, t.row, t.col))) { pick = id; break; }
      if (pick) {
        const t = pending.get(pick), from = pos.get(pick) || null;
        steps.push({ id: pick, kind: asideNow.has(pick) ? 'fromAside' : 'move', from, to: t });
        if (from) occ.delete(key(from.rack, from.row, from.col));
        if (t) { pos.set(pick, t); occ.set(key(t.rack, t.row, t.col), pick); } else pos.delete(pick);
        asideNow.delete(pick); pending.delete(pick); continue;
      }
      // cycle : on sort une bouteille et on la pose de côté pour libérer la chaîne
      const cyc = [...pending.keys()].find(id => pos.has(id));
      if (!cyc) break;
      const from = pos.get(cyc);
      steps.push({ id: cyc, kind: 'aside', from, to: null });
      occ.delete(key(from.rack, from.row, from.col)); pos.delete(cyc); asideNow.add(cyc);
    }
    return steps;
  }

  /* ---------- guidage pas à pas ---------- */
  function guide(steps, undoAll) {
    css();
    const st = document.createElement('div'); st.id = 'rgRun'; st.setAttribute('role', 'dialog'); st.setAttribute('aria-modal', 'true'); st.setAttribute('aria-label', 'Rangement guidé');
    st.style.cssText = 'position:fixed;inset:0;z-index:95;background:rgba(0,0,0,.6);display:flex;align-items:flex-start;justify-content:center;overflow:auto;padding:14px 10px';
    document.body.appendChild(st);
    let n = 0; const done = [];     // done : étapes validées (pour « Précédent »)
    const name = b => `${b.name || 'Bouteille'} ${b.vintage || ''}`.trim();
    const where = p => p ? `${esc(rackOf(p.rack)?.name || '?')} · rangée ${p.row + 1} · colonne ${p.col + 1}` : '';
    const mini = (rid, mark) => { const r = rackOf(rid); if (!r) return ''; let h = ''; for (let i = 0; i < r.rows; i++) for (let j = 0; j < r.cols; j++) { const b = S.bottles.find(x => x.status === 'in' && x.rack === rid && x.row === i && x.col === j); const m = mark.find(k => k[0] === i && k[1] === j); h += `<i class="${(b ? colorClass(b.color) : '') + (m ? ' ' + m[2] : '')}"></i>`; } return `<div class="rgR"><h4>${esc(r.name)}</h4><div class="rgG rgMini" style="grid-template-columns:repeat(${r.cols},1fr);max-width:${Math.min(r.cols * 20, 420)}px">${h}</div></div>`; };
    const stop = (msg) => { st.remove(); document.removeEventListener('keydown', onKey); toast(msg); load(); };
    const onKey = e => { if (e.key === 'Escape') { /* pas de fermeture accidentelle : on passe par « Arrêter » */ e.stopPropagation(); } };
    document.addEventListener('keydown', onKey, true);
    function draw(msg) {
      if (n >= steps.length) {
        lset('aside', lget('aside', []).filter(id => { const b = S.bottles.find(x => x.id === id); return b && unplaced(b); }));
        st.innerHTML = `<div id="rgBox"><h2>✅ Rangement terminé</h2><p>${done.length} étape${done.length > 1 ? 's' : ''} validée${done.length > 1 ? 's' : ''}. Chaque bouteille est à sa nouvelle place dans l'application.</p><div class="rgAct"><button type="button" id="rgPrev"${done.length ? '' : ' hidden'}>↶ Revenir d'une étape</button><button type="button" class="rgGo" id="rgEnd">Terminer</button></div></div>`;
        st.querySelector('#rgEnd').onclick = () => stop('Rangement terminé');
        st.querySelector('#rgPrev').onclick = back; return;
      }
      const sp = steps[n], b = S.bottles.find(x => x.id === sp.id); if (!b) { n++; return draw(); }
      let title, line, marks = [];
      if (sp.kind === 'aside') { title = 'Sortez cette bouteille et posez-la de côté'; line = `<p>Prenez-la en <b>${where(sp.from)}</b> et gardez-la à portée de main : elle libère la place d'une autre bouteille. Vous la rangerez dans une prochaine étape.</p>`; }
      else if (!sp.to) { title = 'Sortez cette bouteille du casier'; line = `<p>Prenez-la en <b>${where(sp.from)}</b>. Elle deviendra « non affectée » (plus de place dans les casiers qui l'acceptent).</p>`; }
      else if (!sp.from) { title = sp.kind === 'fromAside' ? 'Rangez la bouteille mise de côté' : 'Rangez cette bouteille'; line = `<p>${sp.kind === 'fromAside' ? 'Reprenez-la et posez-la' : 'Posez-la'} en <b>${where(sp.to)}</b>.</p>`; }
      else { title = 'Déplacez cette bouteille'; line = `<p>De <b>${where(sp.from)}</b> vers <b>${where(sp.to)}</b>.</p>`; }
      const racksShown = [...new Set([sp.from && sp.from.rack, sp.to && sp.to.rack].filter(Boolean))];
      const grids = racksShown.map(rid => mini(rid, [sp.from && sp.from.rack === rid ? [sp.from.row, sp.from.col, 'from'] : null, sp.to && sp.to.rack === rid ? [sp.to.row, sp.to.col, 'to'] : null].filter(Boolean))).join('');
      st.innerHTML = `<div id="rgBox"><div class="rgKpi"><span>Étape <b>${n + 1}</b> / ${steps.length}</span></div><div class="rgBar"><div style="width:${Math.round(100 * n / steps.length)}%"></div></div>
        <h2>${esc(title)}</h2>
        <p class="rgBot"><i class="rgDot ${colorClass(b.color)}"></i><b>${esc(name(b))}</b>${b.appellation ? ' · ' + esc(b.appellation) : ''}${b.producer ? ' · ' + esc(b.producer) : ''}</p>${line}
        <div class="rgLeg"><span><i class="rgSw from"></i>Départ</span>${sp.to ? '<span><i class="rgSw to"></i>Arrivée</span>' : ''}</div><div class="rgCmp">${grids}</div>
        ${msg ? `<p class="rgTip" style="color:#c0392b">${esc(msg)}</p>` : ''}
        <p class="muted rgTip">Faites le geste, puis validez : l'application n'enregistre le changement qu'à ce moment-là. Vous pouvez arrêter quand vous voulez ; la reprise recalcule ce qui reste.</p>
        <div class="rgAct"><button type="button" id="rgStop">Arrêter</button><button type="button" id="rgPrev"${done.length ? '' : ' hidden'}>↶ Étape précédente</button><button type="button" class="rgGo" id="rgOk">✓ C'est fait</button></div></div>`;
      st.querySelector('#rgOk').focus();
      st.querySelector('#rgStop').onclick = () => stop(`Rangement interrompu après ${done.length} étape${done.length > 1 ? 's' : ''}. Rouvrez « Optimiser le rangement » pour reprendre.`);
      st.querySelector('#rgPrev').onclick = back;
      st.querySelector('#rgOk').onclick = async ev => {
        const btn = ev.currentTarget; btn.disabled = true;
        try {
          await api('/api/bottles/' + sp.id, 'PUT', sp.to ? { rack: sp.to.rack, row: sp.to.row, col: sp.to.col } : { rack: null });
          if (sp.kind === 'aside' || !sp.to) { const a = lget('aside', []); if (!a.includes(sp.id)) { a.push(sp.id); lset('aside', a); } }
          if (sp.kind === 'fromAside') lset('aside', lget('aside', []).filter(x => x !== sp.id));
          await load(); done.push(n); n++; draw();
        } catch (e) { draw('Impossible d\'enregistrer cette étape : ' + e.message); }
      };
    }
    async function back() {
      if (!done.length) return; const k = done[done.length - 1], sp = steps[k];
      try {
        await api('/api/bottles/' + sp.id, 'PUT', sp.from ? { rack: sp.from.rack, row: sp.from.row, col: sp.from.col } : { rack: null });
        if (sp.kind === 'aside') lset('aside', lget('aside', []).filter(x => x !== sp.id));
        if (sp.kind === 'fromAside') { const a = lget('aside', []); if (!a.includes(sp.id)) { a.push(sp.id); lset('aside', a); } }
        await load(); done.pop(); n = k; draw();
      } catch (e) { draw('Retour impossible : ' + e.message); }
    }
    draw();
  }

  function open() {
    window.__rgRules = loadRules();
    css(); if (document.getElementById('rgOv')) return;
    const ov = document.createElement('div'); ov.id = 'rgOv'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Optimiser le rangement');
    const opt = (m, sel) => Object.entries(m).map(([k, v]) => `<option value="${k}"${k === sel ? ' selected' : ''}>${esc(Array.isArray(v) ? v[0] : v)}</option>`).join('');
    const unp = S.bottles.filter(b => b.status === 'in' && unplaced(b)).length;
    ov.innerHTML = `<div id="rgBox"><h2>💡 Optimiser le rangement</h2>
      <p class="muted">Propose un nouvel ordre des bouteilles. Rien n'est enregistré tant que vous ne validez pas chaque déplacement, un par un, après l'avoir fait réellement.</p>
      <div class="rgRow"><fieldset><legend>Regrouper</legend>
        <label>Par <select id="rgG1">${opt(KEYS, 'appellation')}</select></label>
        <label>puis, à l'intérieur, par <select id="rgG2">${opt(KEYS, 'none')}</select></label>
        <p class="muted rgTip">À critère égal, les bouteilles sont classées par millésime.</p></fieldset>
      <fieldset><legend>Hauteur</legend>
        <label>Placer en haut <select id="rgV">${opt({ none: 'Pas de préférence', maturity: 'À boire vite en haut, à garder en bas', cool: 'Rouges en haut, blancs / rosés / bulles en bas (plus frais)' }, 'none')}</select></label>
        <p class="muted rgTip">En haut = accès facile pour les vins à boire bientôt. En bas = plus frais et plus stable pour la garde. Avec ce critère, les rangées du haut de tous les casiers sont remplies d'abord.</p></fieldset></div>
      <fieldset><legend>Casiers et contraintes</legend><p class="muted rgTip">Cochez les casiers à ranger. Une contrainte réserve un casier aux seules bouteilles qui la respectent (exemple : « Rouge » + « Bordeaux », ou « À boire vite »). Elle ne bouge pas les autres casiers.</p><div id="rgRacks">${S.racks.map(r => rkRow(r)).join('')}</div>
        <label><input type="checkbox" id="rgCompact" checked> Supprimer les trous (tout remonter, libres regroupés en bas ou à droite)</label>
        ${unp ? `<label><input type="checkbox" id="rgUnp"> Ranger aussi les ${unp} bouteille${unp > 1 ? 's' : ''} non affectée${unp > 1 ? 's' : ''}</label>` : ''}</fieldset>
      <fieldset><legend>Essais d'organisation</legend><div class="rgTr"><select id="rgTSel" aria-label="Essais enregistrés"></select><button type="button" id="rgTLoad">Charger</button><button type="button" id="rgTDel">Supprimer</button></div>
        <div class="rgTr" style="margin-top:6px"><input id="rgTName" type="text" maxlength="60" placeholder="Nom de l'essai (ex. : Bordeaux en haut)" aria-label="Nom de l'essai"><button type="button" id="rgTSave">Enregistrer cet essai</button></div>
        <p class="muted rgTip">Un essai garde tout le paramétrage (regroupement, hauteur, casiers cochés, contraintes). Le dernier paramétrage est aussi rechargé automatiquement à chaque ouverture.</p></fieldset>
      <div id="rgOut"></div>
      <div class="rgAct"><button type="button" id="rgUndo" hidden>↶ Annuler le dernier rangement</button><button type="button" id="rgClose">Fermer</button><button type="button" class="rgGo" id="rgApply">C'est parti</button></div></div>`;
    document.body.appendChild(ov);
    const $o = s => ov.querySelector(s);
    const close = () => { ov.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = e => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    ov.addEventListener('mousedown', e => { if (e.target === ov) close(); });
    $o('#rgClose').onclick = close;
    let cur = null;
    const opts = () => ({ group: $o('#rgG1').value, group2: $o('#rgG2').value, vertical: $o('#rgV').value, compact: $o('#rgCompact').checked, unplaced: !!($o('#rgUnp') && $o('#rgUnp').checked), aside: new Set(lget('aside', [])), racks: new Set([...ov.querySelectorAll('#rgRacks input:checked')].map(x => x.value)), rules: (() => { const R = {}; ov.querySelectorAll('.rgRk').forEach(d => { const rl = {}; d.querySelectorAll('select').forEach(x => { if (x.value) rl[x.dataset.f] = x.value; }); R[d.dataset.id] = rl; }); window.__rgRules = R; saveRules(R); return R; })() });
    function refresh() {
      const o = opts(); cur = plan(o);
      lset('cfg', { group: o.group, group2: o.group2, vertical: o.vertical, compact: o.compact, unplaced: o.unplaced, off: S.racks.filter(r => !o.racks.has(r.id)).map(r => r.id) });
      const out = $o('#rgOut'), ap = $o('#rgApply');
      if (!cur.mine.length) { out.innerHTML = '<p class="muted">Aucune bouteille dans les casiers choisis.</p>'; ap.disabled = true; return; }
      const gKeys = [...new Set(cur.mine.map(b => gk(b, o.group)))].sort(cmpK), gi = new Map(gKeys.map((k, i) => [k, i]));
      const mat = slotMode() === 'mature', colOf = (b, k) => ({ c: mat ? 'm-' + maturity(b) : colorClass(b.color), t: `${b.name} ${b.vintage || ''} — ${gl(b, o.group === 'none' ? 'appellation' : o.group)}`.trim() });
      const before = new Map(), after = new Map();
      for (const b of cur.mine) { if (!unplaced(b)) before.set(b.rack + '|' + b.row + '|' + b.col, colOf(b)); const t = cur.target.get(b.id); if (t) after.set(t.rack + '|' + t.row + '|' + t.col, colOf(b)); }
      const cb = cohesion(cur.racks, b => (unplaced(b) ? null : b), cur.mine, o.group), ca = cohesion(cur.racks, b => cur.target.get(b.id), cur.mine, o.group);
      const counts = {}; for (const b of cur.mine) counts[gk(b, o.group)] = (counts[gk(b, o.group)] || 0) + 1;
      const lgd = mat ? [['m-now', MAT.now], ['m-peak', MAT.peak], ['m-soon', MAT.soon], ['m-past', MAT.past], ['m-wait', MAT.wait], ['m-unk', MAT.unk]] : [['c-rouge', 'Rouge'], ['c-blanc', 'Blanc'], ['c-rose', 'Rosé'], ['c-effervescent', 'Effervescent'], ['c-x', 'Autre']];
      const leg = `<div class="rgLeg">${lgd.map(([c, t]) => `<span><i class="${c}"></i>${esc(t)}</span>`).join('')}</div>` + (o.group === 'none' ? '' : `<p class="rgTip muted">Groupes (${gKeys.length}) : ${gKeys.slice(0, 12).map(k => esc(k.startsWith('~') ? 'Non renseigné' : gl(cur.mine.find(b => gk(b, o.group) === k), o.group)) + ' (' + counts[k] + ')').join(', ')}${gKeys.length > 12 ? '…' : ''}. Survolez une bouteille pour voir son nom.</p>`);
      out.innerHTML = `<div class="rgKpi"><span><b>${cur.moves.length}</b> bouteille${cur.moves.length > 1 ? 's' : ''} à déplacer sur ${cur.mine.length}</span>${cb != null && ca != null ? `<span>Regroupement : <b>${cb} %</b> → <b>${ca} %</b></span>` : ''}</div>${leg}
        <div class="rgCmp"><div><strong>Avant</strong>${cur.racks.map(r => `<div class="rgR"><h4>${esc(r.name)}</h4>${grid(r, (id, i, j) => before.get(id + '|' + i + '|' + j))}</div>`).join('')}</div>
        <div><strong>Après</strong>${cur.racks.map(r => `<div class="rgR"><h4>${esc(r.name)}</h4>${grid(r, (id, i, j) => after.get(id + '|' + i + '|' + j))}</div>`).join('')}</div></div>
        ${cur.nomatch ? `<p class="rgTip">⚠ ${cur.nomatch} bouteille${cur.nomatch > 1 ? 's' : ''} ne correspondent à aucune contrainte de casier : elles restent là où elles sont.</p>` : ''}
        ${cur.noroom ? `<p class="rgTip">⚠ ${cur.noroom} bouteille${cur.noroom > 1 ? 's' : ''} n'ont pas assez de place dans les casiers qui les acceptent${cur.noroomPlaced ? ` : ${cur.noroomPlaced} déjà rangée${cur.noroomPlaced > 1 ? 's' : ''} deviendr${cur.noroomPlaced > 1 ? 'ont' : 'a'} non affectée${cur.noroomPlaced > 1 ? 's' : ''} (annulable)` : ' et resteront non affectées'}.</p>` : ''}
        ${cur.constrained ? '<p class="rgTip muted">Avec des contraintes, le critère de hauteur et le regroupement s\'appliquent casier par casier, et les trous sont toujours supprimés.</p>' : ''}
        ${cur.moves.length ? '' : '<p class="rgTip">Le rangement correspond déjà à ces critères : rien à déplacer.</p>'}`;
      ap.disabled = !cur.moves.length; ap.textContent = cur.moves.length ? `C'est parti (${cur.moves.length} déplacement${cur.moves.length > 1 ? 's' : ''})` : 'C\'est parti';
    }
    ov.querySelectorAll('select,input[type=checkbox]').forEach(e => e.addEventListener('change', refresh));
    // --- paramétrage mémorisé ---
    const setCfg = c => {
      if (!c) return;
      if (c.group && KEYS[c.group]) $o('#rgG1').value = c.group; if (c.group2 && KEYS[c.group2]) $o('#rgG2').value = c.group2; if (c.vertical) $o('#rgV').value = c.vertical;
      if (typeof c.compact === 'boolean') $o('#rgCompact').checked = c.compact; if ($o('#rgUnp') && typeof c.unplaced === 'boolean') $o('#rgUnp').checked = c.unplaced;
      const off = new Set(c.off || []); ov.querySelectorAll('#rgRacks input[type=checkbox]').forEach(x => { x.checked = !off.has(x.value); });
    };
    const setRules = R => { ov.querySelectorAll('.rgRk').forEach(d => { const rl = (R || {})[d.dataset.id] || {}; d.querySelectorAll('select').forEach(x => { x.value = rl[x.dataset.f] || ''; }); }); };
    setCfg(lget('cfg', null));
    // --- essais d'organisation ---
    const fillTrials = sel => { const T = lget('trials', []); $o('#rgTSel').innerHTML = `<option value="">${T.length ? '— Choisir un essai —' : 'Aucun essai enregistré'}</option>` + T.map(t => `<option value="${esc(t.name)}"${t.name === sel ? ' selected' : ''}>${esc(t.name)}</option>`).join(''); };
    fillTrials();
    $o('#rgTSave').onclick = () => {
      const nm = $o('#rgTName').value.trim(); if (!nm) { toast('Donnez un nom à cet essai'); $o('#rgTName').focus(); return; }
      const o = opts(), T = lget('trials', []).filter(t => t.name !== nm);
      T.push({ name: nm, cfg: { group: o.group, group2: o.group2, vertical: o.vertical, compact: o.compact, unplaced: o.unplaced, off: S.racks.filter(r => !o.racks.has(r.id)).map(r => r.id) }, rules: o.rules });
      T.sort((a, b) => a.name.localeCompare(b.name, 'fr')); lset('trials', T); fillTrials(nm); $o('#rgTName').value = ''; toast('Essai « ' + nm + ' » enregistré');
    };
    $o('#rgTLoad').onclick = () => { const t = lget('trials', []).find(x => x.name === $o('#rgTSel').value); if (!t) { toast('Choisissez un essai à charger'); return; } setCfg(t.cfg); setRules(t.rules); refresh(); toast('Essai « ' + t.name + ' » chargé'); };
    $o('#rgTDel').onclick = () => { const nm = $o('#rgTSel').value; if (!nm) { toast('Choisissez un essai à supprimer'); return; } if (!confirm('Supprimer l\'essai « ' + nm + ' » ?')) return; lset('trials', lget('trials', []).filter(t => t.name !== nm)); fillTrials(); toast('Essai supprimé'); };
    // --- annulation du dernier rangement ---
    const und = lget('undo', null); if (und && und.length) $o('#rgUndo').hidden = false;
    $o('#rgUndo').onclick = async () => {
      if (!confirm('Remettre toutes les bouteilles du dernier rangement à leur place d\'origine ?')) return;
      try { await api('/api/bottles/arrange', 'POST', { moves: lget('undo', []) }); lset('undo', []); lset('aside', []); toast('Rangement précédent rétabli'); await load(); close(); } catch (e) { toast(e.message); }
    };
    $o('#rgApply').onclick = () => {
      if (!cur || !cur.moves.length) return;
      const steps = buildSteps(cur.moves);
      if (!steps.length) { toast('Aucune étape à réaliser'); return; }
      lset('undo', cur.undo); close(); guide(steps);
    };
    refresh(); $o('#rgG1').focus();
  }

  window.openRangement = open;
  const b = document.getElementById('optRack'); if (b) b.onclick = open;
})();
