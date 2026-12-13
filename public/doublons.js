/* © 2026 Aymeric Barthaux-Pavlin. Licence AGPL-3.0. */
/* Doublons : repère les vins saisis plusieurs fois sous des écritures différentes et harmonise leurs fiches pour qu'ils soient regroupés. */
(() => {
  const ROWS = [['name', 'Nom'], ['producer', 'Domaine'], ['appellation', 'Appellation'], ['region', 'Région'], ['grape', 'Cépages'], ['country', 'Pays'], ['alcohol', 'Alcool'], ['priceMin', 'Prix mini relevé'], ['priceMax', 'Prix maxi relevé'], ['rating', 'Notes / avis'], ['window', 'À boire'], ['temp', 'Service'], ['pairings', 'Accords'], ['tasting', 'Dégustation'], ['barcode', 'Code-barres'], ['image', 'Image'], ['vintage', 'Millésime'], ['color', 'Couleur'], ['volume', 'Contenance']];
  const EX = ['vintage', 'color', 'volume'];   // lignes affichées seulement pour une fusion manuelle (la détection automatique exige déjà les mêmes)
  const KEEP = [['price', "Prix d'achat"], ['notes', 'Notes perso']];   // propres à chaque bouteille : inchangés tant qu'on ne choisit rien
  const KK = KEEP.map(r => r[0]), ROWK = ROWS.concat(KEEP);
  const IDENT = ROWS.slice(0, 6).map(r => r[0]), FILL = ROWS.slice(6).map(r => r[0]);
  const N = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const E = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ALL = [...IDENT, ...FILL, 'price', 'notes'];
  const full = b => ALL.filter(k => String(b[k] || '').trim()).length;
  const sig = c => c.vars.map(v => v.key).sort().join('¦');
  const ign = () => { try { return JSON.parse(localStorage.getItem('caveDupIgnore') || '[]'); } catch { return []; } };
  const setIgn = a => { try { localStorage.setItem('caveDupIgnore', JSON.stringify(a)); } catch {} };
  let manual = false;
  let clusters = [], level = 0.75; const merged = new Set();   // bouteilles déjà fusionnées pendant cette session : leur groupe ne doit plus être reproposé

  function mkVars(bottles) {
    const vars = new Map();
    for (const b of bottles) {
      const key = [b.name, b.producer, b.vintage, b.volume, b.color].map(N).join('|');
      (vars.get(key) || vars.set(key, { key, bottles: [], f: b }).get(key)).bottles.push(b);
    }
    for (const v of vars.values()) { v.f = { ...v.bottles[0] }; for (const k of [...IDENT, ...FILL]) if (!String(v.f[k] || '').trim()) { const o = v.bottles.find(x => String(x[k] || '').trim()); if (o) v.f[k] = o[k]; } }   // fiche représentative : champs vides comblés par les bouteilles identiques
    return [...vars.values()];
  }
  function scan() {
    const V = mkVars(S.bottles.filter(x => x.status === 'in')), par = V.map((_, i) => i), find = i => par[i] === i ? i : (par[i] = find(par[i]));
    for (let i = 0; i < V.length; i++) for (let j = i + 1; j < V.length; j++) {
      const a = V[i].f, b = V[j].f;
      if (N(a.color) !== N(b.color) || N(a.volume) !== N(b.volume)) continue;
      if (String(a.vintage || '') !== String(b.vintage || '')) continue;
      if (similarity(a, b) >= level) par[find(i)] = find(j);
    }
    const g = new Map(); V.forEach((v, i) => (g.get(find(i)) || g.set(find(i), []).get(find(i))).push(v));
    const skip = new Set(ign());
    return [...g.values()].filter(x => x.length > 1).map(vs => {
      const ref = vs.slice().sort((a, b) => full(b.f) + b.bottles.length / 100 - full(a.f) - a.bottles.length / 100)[0];
      return { vars: vs, ref: ref.key };
    }).filter(c => !skip.has(sig(c)) && !c.vars.every(v => v.bottles.every(b => merged.has(b.id))));
  }

  const best = (c, k) => { const ref = c.vars.find(v => v.key === c.ref); if (ref && String(ref.f[k] || '').trim()) return ref.key; const v = c.vars.find(x => String(x.f[k] || '').trim()); return v ? v.key : ''; };
  const initPick = c => { c.val = {}; c.touched = {}; for (const [k] of ROWS) { const key = best(c, k); c.val[k] = key ? String(c.vars.find(x => x.key === key).f[k] || '') : ''; } for (const [k] of KEEP) { c.val[k] = ''; c.touched[k] = false; } };
  const patchFor = (c, b) => {
    const p = {};
    for (const [k] of ROWK) {
      const v = String(c.val[k] ?? '').trim();
      if (!v && !c.touched[k]) continue;                     // champ vide non touché : on ne supprime rien
      if (v !== String(b[k] || '').trim()) p[k] = v;
    }
    return p;
  };
  const cell = v => { const t = String(v ?? '').trim(); return t ? `<span title="${E(t)}">${E(t.length > 160 ? t.slice(0, 160) + '…' : t)}</span>` : '<em class="none">vide</em>'; };

  function draw() {
    const out = document.getElementById('dupOut');
    document.getElementById('dupSum').textContent = manual ? (clusters[0].vars.length > 1 ? `${clusters[0].vars.reduce((a, v) => a + v.bottles.length, 0)} bouteilles sélectionnées, ${clusters[0].vars.length} fiches différentes.` : 'Les bouteilles sélectionnées ont déjà la même fiche : vous pouvez tout de même la corriger.') : clusters.length ? `${clusters.length} groupe(s) de vins qui semblent identiques.` : 'Aucun doublon probable pour cette sensibilité.';
    out.innerHTML = clusters.map((c, i) => {
      if (!c.val) initPick(c);
      const n = c.vars.reduce((a, v) => a + v.bottles.length, 0), f0 = c.vars[0].f;
      const head = `<tr><th></th>${c.vars.map((v, n) => `<th><b>Fiche ${String.fromCharCode(65 + n)}</b> · ${v.bottles.length} bouteille(s)<small>${v.bottles.filter(unplaced).length ? v.bottles.filter(unplaced).length + ' non rangée(s)' : 'toutes rangées'}</small><button type="button" class="dupTake" data-take="${i}:${n}">Tout prendre de cette fiche</button></th>`).join('')}<th class="dupResH">Résultat de la fusion<small>modifiable : tapez ou collez</small></th></tr>`;
      const rows = ROWK.map(([k, lab]) => {
        if (EX.includes(k) && !c.manual) return '';
        const kp = KK.includes(k);
        const vals = c.vars.map(v => String(v.f[k] || '').trim()), distinct = new Set(vals.filter(Boolean));
        const diff = distinct.size > 1 || (distinct.size === 1 && vals.some(x => !x));
        if (!vals.some(Boolean) && !String(c.val[k] || '').trim()) return '';
        return `<tr class="${kp ? 'diff keep' : diff ? 'diff' : 'same'}"><th scope="row">${lab}${kp ? '<small>propre à chaque bouteille : laisser vide = chacune garde le sien</small>' : diff ? '<small>à choisir</small>' : '<small>identique</small>'}</th>${c.vars.map(v => {
          const has = String(v.f[k] || '').trim();
          return `<td>${(diff || kp) && has ? `<label class="dupPick"><input type="radio" name="p${i}_${k}" data-i="${i}" data-k="${k}" value="${E(v.key)}" ${String(c.val[k] || '').trim() === has ? 'checked' : ''}> ${cell(v.f[k])}</label>` : cell(v.f[k])}</td>`;
        }).join('')}<td class="dupRes">${['tasting', 'pairings', 'rating', 'image'].includes(k) ? `<textarea rows="3" class="dupIn" data-i="${i}" data-k="${k}" aria-label="${lab} : résultat">${E(c.val[k] || '')}</textarea>` : `<input type="text" class="dupIn" data-i="${i}" data-k="${k}" value="${E(c.val[k] || '')}" ${kp ? 'placeholder="inchangé (chaque bouteille garde le sien)"' : ''} aria-label="${lab} : résultat">`}</td></tr>`;
      }).join('');
      const keep = [].map(([k, lab]) => `<tr class="keep"><th scope="row">${lab}<small>conservé sur chaque bouteille</small></th>${c.vars.map(v => `<td>${cell([...new Set(v.bottles.map(b => String(b[k] || '').trim()).filter(Boolean))].join(' · '))}</td>`).join('')}<td></td></tr>`).join('');
      return `<section class="dupG" data-i="${i}"><h4>${E(f0.name)} <span class="muted">· ${E(f0.vintage || 'sans millésime')} · ${E(f0.color || '')} · ${n} bouteilles</span></h4>
        <p class="muted">Cochez la valeur à garder dans chaque ligne « à choisir » : elle passe dans la colonne <b>Résultat de la fusion</b>, que vous pouvez corriger à la main (copier-coller du texte d'une fiche à l'autre, effacer, compléter). Ce résultat sera appliqué aux ${n} bouteilles.</p>
        <div class="dupT"><table><thead>${head}</thead><tbody>${rows}${keep}</tbody></table></div>
        <div class="dupA"><button type="button" class="btnlike primary" data-merge="${i}">${c.manual ? 'Fusionner la sélection' : 'Fusionner ce groupe'}</button>${c.manual ? '' : `<button type="button" class="btnlike" data-ign="${i}">Ce ne sont pas les mêmes</button>`}</div></section>`;
    }).join('');
  }
  function refresh() { if (manual) { draw(); return; } clusters = scan(); draw(); }

  const html = `<dialog id="dupDialog" aria-labelledby="dupT"><div class="hhead"><h3 id="dupT">Fusionner les doublons</h3><span class="muted">Vins saisis plusieurs fois sous des écritures différentes (même millésime, couleur et contenance). Comparez les fiches, choisissez ce qu'il faut garder, puis fusionnez.</span><button type="button" id="dupClose" aria-label="Fermer">×</button></div>
    <div class="dupBody"><p><label>Sensibilité <select id="dupLv"><option value="0.85">Stricte</option><option value="0.75" selected>Normale</option><option value="0.55">Large</option></select></label> <button type="button" class="btnlike" id="dupAll">Tout fusionner</button> <span id="dupSum" class="muted"></span></p><div id="dupOut"></div></div></dialog>`;
  document.body.insertAdjacentHTML('beforeend', html);
  const dlg = document.getElementById('dupDialog');
  async function mergeOne(i) {
    const c = clusters[i]; let n = 0;
    for (const v of c.vars) for (const b of v.bottles) { const p = patchFor(c, b); if (Object.keys(p).length) { await api('/api/bottles/' + b.id, 'PUT', p); n++; } }
    return n;
  }
  document.addEventListener('click', async e => {
    if (e.target.closest('#dupBtn')) { await load(); manual = false; setMode(); level = +document.getElementById('dupLv').value; refresh(); dlg.showModal(); return; }
    if (e.target.closest('#selMerge')) {   // fusion manuelle des lignes cochées dans le tableau
      await load(); const bs = [...selected].map(id => S.bottles.find(b => b.id === id)).filter(b => b && b.status === 'in');
      if (bs.length < 2) { toast('Cochez au moins 2 lignes à fusionner.'); return; }
      const vs = mkVars(bs), ref = vs.slice().sort((a, b) => full(b.f) + b.bottles.length / 100 - full(a.f) - a.bottles.length / 100)[0];
      manual = true; setMode(); clusters = [{ vars: vs, ref: ref.key, manual: true }]; draw(); dlg.showModal(); return;
    }
    if (!dlg.open) return;
    if (e.target.id === 'dupClose' || e.target === dlg) { dlg.close(); return; }
    const t = e.target.closest('[data-take]');
    if (t) { const [i, n] = t.dataset.take.split(':'), c = clusters[+i], key = c.vars[+n].key; for (const [k] of ROWS) { const v = c.vars.find(x => x.key === key); if (v && String(v.f[k] || '').trim()) { c.val[k] = String(v.f[k]); c.touched[k] = false; } } c.ref = key; const y = dlg.querySelector('.dupBody').scrollTop; draw(); dlg.querySelector('.dupBody').scrollTop = y; return; }
    const m = e.target.closest('[data-merge]'), g = e.target.closest('[data-ign]');
    if (g) { const c = clusters[+g.dataset.ign]; setIgn([...ign(), sig(c)]); refresh(); return; }
    if (m || e.target.id === 'dupAll') {
      if (manual && m) {
        const c = clusters[0], col = String(c.val.color || '').trim().toLowerCase(); if (col && !['rouge', 'blanc', 'rosé', 'effervescent'].includes(col)) { toast('Couleur invalide : rouge, blanc, rosé ou effervescent.'); return; }
        c.val.color = col; const nb = c.vars.reduce((a, v) => a + v.bottles.length, 0);
        if (!confirm(`Appliquer la fiche « Résultat de la fusion » aux ${nb} bouteilles sélectionnées ? Elles seront ensuite regroupées. Une sauvegarde est faite avant.`)) return;
        e.target.disabled = true;
        try { await api('/api/snapshot', 'POST', { label: 'avant-fusion-selection' }); const n = await mergeOne(0); selected.clear(); dlg.close(); await load(); toast(`Sélection fusionnée : ${n} fiche(s) harmonisée(s)`); }
        catch (err) { toast('Échec : ' + (err.message || err)); }
        e.target.disabled = false; return;
      }
      const list = m ? [+m.dataset.merge] : clusters.map((_, i) => i);
      if (!m && !confirm(`Fusionner les ${list.length} groupes proposés avec les choix actuels (par défaut : la fiche la plus complète) ? Une sauvegarde est faite avant.`)) return;
      e.target.disabled = true;
      try {
        await api('/api/snapshot', 'POST', { label: 'avant-fusion-doublons' });
        let n = 0; for (const i of list) { n += await mergeOne(i); clusters[i].vars.forEach(v => v.bottles.forEach(b => merged.add(b.id))); }
        clusters = clusters.filter((_, i) => !list.includes(i)); draw();
        await load(); refresh(); toast(`${list.length} groupe(s) fusionné(s) : ${n} fiche(s) harmonisée(s)`);
      } catch (err) { toast('Échec : ' + (err.message || err)); }
      e.target.disabled = false;
    }
  });
  function setMode() {
    document.getElementById('dupT').textContent = manual ? 'Fusionner la sélection' : 'Fusionner les doublons';
    document.getElementById('dupLv').closest('label').hidden = document.getElementById('dupAll').hidden = manual;
  }
  dlg.addEventListener('close', () => { manual = false; });
  document.getElementById('dupLv').addEventListener('change', e => { level = +e.target.value; refresh(); });
  dlg.addEventListener('change', e => {   // case cochée : sa valeur passe dans le résultat
    const r = e.target; if (r.type !== 'radio' || !r.dataset.k) return;
    const c = clusters[+r.dataset.i], k = r.dataset.k, v = String(c.vars.find(x => x.key === r.value).f[k] || '');
    c.val[k] = v; c.touched[k] = false; const inp = dlg.querySelector(`.dupIn[data-i="${r.dataset.i}"][data-k="${k}"]`); if (inp) inp.value = v;
  });
  dlg.addEventListener('input', e => {    // saisie manuelle : la valeur du résultat change, les cases qui ne correspondent plus se décochent
    const t = e.target; if (!t.classList || !t.classList.contains('dupIn')) return;
    const c = clusters[+t.dataset.i], k = t.dataset.k; c.val[k] = t.value; c.touched[k] = true;
    dlg.querySelectorAll(`input[type=radio][data-i="${t.dataset.i}"][data-k="${k}"]`).forEach(r => { r.checked = String(c.vars.find(x => x.key === r.value).f[k] || '').trim() === t.value.trim(); });
  });
})();
