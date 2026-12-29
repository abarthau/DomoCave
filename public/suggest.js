/* © 2026 Aymeric Barthaux-Pavlin. Licence AGPL-3.0. */
/* Suggestion d'emplacement : propose jusqu'à 3 emplacements libres, à côté des bouteilles les plus proches
   (même vin, même appellation, même région, même couleur). Tout vient des fiches, rien n'est inventé. */
(function () {
  const N = s => String(s || '').trim().toLowerCase();
  const sim = (a, b) => (N(a.name) && N(a.name) === N(b.name) && N(a.producer) === N(b.producer) ? 5 : 0)
    + (N(a.appellation) && N(a.appellation) === N(b.appellation) ? 4 : 0)
    + (N(a.region) && N(a.region) === N(b.region) ? 2 : 0)
    + (N(a.color) && N(a.color) === N(b.color) ? 2 : 0)
    + (N(a.producer) && N(a.producer) === N(b.producer) ? 1 : 0);
  const word = (a, b) => N(a.appellation) && N(a.appellation) === N(b.appellation) ? a.appellation
    : N(a.region) && N(a.region) === N(b.region) ? a.region : N(a.color) && N(a.color) === N(b.color) ? a.color : '';
  const DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];

  // b : fiche (ou valeurs du formulaire) ; n : nombre de bouteilles à placer ; renvoie jusqu'à 3 propositions { slots, why, score }
  window.suggestSlots = function (b, n = 1) {
    const own = b.id, bt = (r, i, j) => { const x = at(r, i, j); return x && x.id !== own && x.status === 'in' ? x : null; };
    const cands = [];
    for (const r of S.racks) {
      const inRack = S.bottles.filter(x => x.status === 'in' && x.rack === r.id && x.id !== own);
      const aff = inRack.length ? inRack.reduce((t, x) => t + sim(b, x), 0) / inRack.length : 0;   // affinité du casier entier
      for (let i = 0; i < r.rows; i++) for (let j = 0; j < r.cols; j++) {
        if (bt(r.id, i, j) || (own && b.rack === r.id && b.row === i && b.col === j)) continue;
        let score = aff * 0.25, near = [];
        for (const [di, dj] of DIRS) { const x = bt(r.id, i + di, j + dj); if (x) { const s = sim(b, x); if (s) { score += s; near.push(x); } } }
        cands.push({ rack: r.id, row: i, col: j, score, near });
      }
    }
    if (!cands.length) return [];
    const order = (x, y) => y.score - x.score || S.racks.findIndex(r => r.id === x.rack) - S.racks.findIndex(r => r.id === y.rack) || x.row - y.row || x.col - y.col;
    cands.sort(order);
    const out = [], far = (a, c) => a.rack !== c.rack || Math.abs(a.row - c.row) + Math.abs(a.col - c.col) > 3;
    for (const c of cands) {
      if (out.length >= 3) break;
      if (out.some(o => !far(o.slots[0], c))) continue;
      const slots = [c];
      while (slots.length < n) {      // plusieurs bouteilles : on prolonge à côté des emplacements déjà retenus
        const nx = cands.filter(x => !slots.includes(x)).map(x => ({ x, s: x.score + 3 * slots.filter(p => p.rack === x.rack && Math.abs(p.row - x.row) + Math.abs(p.col - x.col) === 1).length }))
          .sort((p, q) => q.s - p.s || order(p.x, q.x))[0];
        if (!nx) break; slots.push(nx.x);
      }
      if (slots.length < n) continue;
      let why;
      if (c.near.length) { const w = word(b, c.near[0]); why = `à côté de ${c.near.length} bouteille${c.near.length > 1 ? 's' : ''} proche${c.near.length > 1 ? 's' : ''}${w ? ' (' + w + ')' : ''}`; }
      else if (c.score > 0) why = 'dans un casier de vins proches';
      else why = 'premier emplacement libre (aucune bouteille proche)';
      out.push({ slots: slots.map(({ rack, row, col }) => ({ rack, row, col })), why, score: c.score });
    }
    return out;
  };
  const txt = s => `${esc(rackOf(s.rack).name)} · rangée ${s.row + 1} · colonne ${s.col + 1}`;
  // Liste HTML des propositions ; labelOk : texte du bouton de validation
  window.suggestHtml = function (list, labelOk) {
    if (!list.length) return '<p class="muted">Aucun emplacement libre dans les casiers.</p>';
    return `<ul class="suggl">${list.map((o, k) => `<li><span><b>${txt(o.slots[0])}</b>${o.slots.length > 1 ? ` et ${o.slots.length - 1} voisin${o.slots.length > 2 ? 's' : ''}` : ''}<br><small class="muted">${esc(o.why)}</small></span>
      <span class="actions"><button type="button" data-sv="${k}">Voir</button><button type="button" class="primary" data-sk="${k}">${esc(labelOk)}</button></span></li>`).join('')}</ul>`;
  };
  // Montre les emplacements d'une proposition dans la cave (passe en vue casiers si besoin)
  window.suggestShow = function (o) {
    if (view !== 'racks') applyView('racks');
    target = o.slots[0]; render();
    const el = document.querySelector(`[data-r="${o.slots[0].rack}"][data-i="${o.slots[0].row}"][data-j="${o.slots[0].col}"]`);
    if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center', inline: 'center' });
  };
})();
