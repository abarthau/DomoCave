/* © 2026 Aymeric Barthaux-Pavlin. Licence AGPL-3.0. */
/* ---------- Actualiser les informations : recherche web sur toute la cave, puis validation des propositions ---------- */
(function () {
  const LAB = { price: 'Prix', priceMin: 'Prix mini', priceMax: 'Prix maxi', rating: 'Notes', pairings: 'Accords', tasting: 'Dégustation', window: 'À boire', temp: 'Service', aeration: 'Aération', alcohol: 'Alcool', producer: 'Domaine', appellation: 'Appellation', region: 'Région', grape: 'Cépages', country: 'Pays', color: 'Couleur', volume: 'Contenance', barcode: 'Code-barres (Open Food Facts : à vérifier)' };
  const DEFAULT = ['price', 'rating', 'pairings', 'tasting', 'window', 'temp', 'aeration', 'alcohol', 'appellation', 'region', 'grape', 'country', 'producer'];
  const dlg = $('#bulkDialog'), box = $('#bulkBody');
  let stop = false, running = false, results = [];

  const key = b => [b.name, b.producer, b.vintage].map(x => norm(x).replace(/[^a-z0-9]+/g, ' ').trim()).join('|');
  const groups = onlyIncomplete => {
    const m = new Map(), fields = sel();
    for (const b of S.bottles.filter(b => b.status === 'in' && b.name)) {
      const k = key(b); if (!m.has(k)) m.set(k, []); m.get(k).push(b);
    }
    let g = [...m.values()];
    if (onlyIncomplete) g = g.filter(bs => fields.some(f => bs.some(b => !String(b[f] || '').trim())));
    return g;
  };
  const sel = () => [...new Set([...box.querySelectorAll('[name=bf]:checked')].flatMap(x => x.value === 'price' ? ['price', 'priceMin', 'priceMax'] : [x.value]))];   // le prix s'accompagne de sa fourchette mini / maxi
  const over = () => !!(box.querySelector('#bOver') || {}).checked;

  async function setup() {
    let cap = {}; try { cap = await api('/api/capabilities'); } catch {}
    if (!cap.research) {
      box.innerHTML = `<p>La recherche automatique en masse nécessite une clé API sur le serveur (<code>GEMINI_API_KEY</code>, <code>ANTHROPIC_API_KEY</code> ou <code>MISTRAL_API_KEY</code>) : sans clé, Gemini et Copilot ne peuvent être utilisés qu'à la main, bouteille par bouteille, par copier-coller.</p><p class="muted">Définissez la clé dans les variables d'environnement du conteneur (Portainer) ou de Windows, puis redémarrez le serveur.</p>`;
      return;
    }
    box.innerHTML = `<p class="muted">Interroge le web (${aiName(cap.research)}) pour chaque vin de la cave, puis vous propose les mises à jour. <b>Rien n'est modifié avant votre validation</b>, et une sauvegarde automatique est faite avant chaque actualisation.</p>
      <fieldset><legend>Informations à rechercher</legend><div class="bfields">${Object.keys(LAB).filter(k => !/^price(Min|Max)$/.test(k)).map(k => `<label><input type="checkbox" name="bf" value="${k}"${DEFAULT.includes(k) ? ' checked' : ''}> ${k === 'price' ? 'Prix (mini, maxi)' : LAB[k]}</label>`).join('')}</div></fieldset>
      <p><label><input type="checkbox" id="bInc" checked> Seulement les vins où il manque au moins une de ces informations</label><br>
      <label><input type="checkbox" id="bOver"> Proposer aussi de remplacer les valeurs déjà renseignées (ex. actualiser les prix)</label></p>
      <p><label>Nombre maximum de vins : <input type="number" id="bMax" min="1" max="500" value="25" style="width:5em"></label> <span id="bCount" class="muted"></span></p>
      <p class="muted"><small>Chaque vin = une recherche web (plusieurs secondes). Les offres gratuites ont un quota : commencez par un petit nombre. Un même vin en plusieurs exemplaires n'est cherché qu'une fois.</small></p>
      <button type="button" class="primary" id="bStart">Lancer la recherche</button>`;
    const upd = () => {
      const g = groups($('#bInc').checked); $('#bCount').textContent = `${g.length} vin(s) concerné(s), ${g.reduce((n, x) => n + x.length, 0)} bouteille(s)`;
      $('#bStart').disabled = !sel().length || !g.length;
    };
    box.oninput = upd; upd();
    $('#bStart').onclick = () => run(cap);
  }

  async function run() {
    const fields = sel(), ov = over(), max = Math.max(1, +$('#bMax').value || 25);
    const todo = groups($('#bInc').checked).slice(0, max);
    try { await api('/api/snapshot', 'POST', { label: 'avant-actualisation' }); }
    catch (e) { toast('Sauvegarde automatique impossible : actualisation annulée (' + e.message + ')'); return; }
    stop = false; running = true; results = [];
    box.innerHTML = `<p id="bProg">0 / ${todo.length}</p><progress id="bBar" max="${todo.length}" value="0" style="width:100%"></progress><p id="bCur" class="muted"></p><ul id="bLog" class="muted"></ul><button type="button" id="bStop">Arrêter et voir les résultats</button>`;
    $('#bStop').onclick = () => { stop = true; $('#bStop').disabled = true; };
    const log = t => { const li = document.createElement('li'); li.textContent = t; $('#bLog').append(li); };
    let done = 0;
    for (const bs of todo) {
      if (stop) break;
      const w = bs[0];
      $('#bCur').textContent = [w.name, w.producer, w.vintage].filter(Boolean).join(' · ');
      const want = ov ? fields : fields.filter(f => bs.some(b => !String(b[f] || '').trim()));
      if (!want.length) { done++; continue; }
      try {
        const wantR = want.filter(f => f !== 'barcode'), props = [];
        const x = wantR.length ? await api('/api/wine/research', 'POST', { name: w.name, producer: w.producer, vintage: w.vintage, color: w.color, appellation: w.appellation, region: w.region, country: w.country, grape: w.grape, only: wantR }) : {};
        if (want.includes('barcode')) {   // codes-barres : base locale / cave en priorité, sinon Open Food Facts ; à cocher une par une (proposition non cochée par défaut)
          const c = await api('/api/barcode/search', 'POST', { name: w.name, producer: w.producer, vintage: w.vintage });
          const best = (c.local || [])[0] || (c.online || [])[0];
          const targets = bs.filter(b => !String(b.barcode || '').trim());
          if (best && targets.length) props.push({ f: 'barcode', v: best.barcode, cur: '', targets: targets.map(b => b.id), on: false, hint: `${best.src || ''} : ${[best.name, best.producer].filter(Boolean).join(' · ')}` });
        }
        for (const f of wantR) {
          const v = String(x[f] || '').trim(); if (!v) continue;
          const targets = bs.filter(b => (ov || !String(b[f] || '').trim()) && norm(b[f]) !== norm(v));
          if (targets.length) props.push({ f, v, cur: ov ? (bs.map(b => b[f]).find(Boolean) || '') : '', targets: targets.map(b => b.id), on: true });
        }
        if (props.length) results.push({ label: [w.name, w.producer, w.vintage].filter(Boolean).join(' · '), n: bs.length, props, sources: x.sources || [] });
      } catch (e) {
        log(`${w.name} : ${e.message}`);
        if (/429|quota|clé|key|401|403/i.test(e.message)) { log('Arrêt : problème de quota ou de clé API.'); break; }
      }
      done++; $('#bProg').textContent = `${done} / ${todo.length}`; $('#bBar').value = done;
      await new Promise(r => setTimeout(r, 1500));
    }
    running = false; review(done, todo.length);
  }

  function review(done, total) {
    if (!results.length) { box.innerHTML = `<p>${done} / ${total} vin(s) traité(s) : aucune mise à jour à proposer.</p><button type="button" id="bBack">Retour</button>`; $('#bBack').onclick = setup; return; }
    box.innerHTML = `<p>${done} / ${total} vin(s) traité(s) : <b>${results.length}</b> avec des propositions. Décochez ce que vous ne voulez pas.</p>
      <p><button type="button" id="bAll">Tout cocher</button> <button type="button" id="bNone">Tout décocher</button></p>
      <div id="bRes">${results.map((r, i) => `<details class="bw" open><summary><b>${esc(r.label)}</b> <span class="muted">(${r.n} bouteille${r.n > 1 ? 's' : ''})</span></summary>
        ${r.props.map((p, j) => `<label class="bp"><input type="checkbox" data-i="${i}" data-j="${j}" ${p.on ? 'checked' : ''}> <span class="bl">${LAB[p.f]}</span> <span class="bv">${p.cur ? `<s>${esc(p.cur)}</s> → ` : ''}${esc(p.v)}</span>${p.hint ? ` <small class="muted">(${esc(p.hint)} : vérifiez avant de cocher)</small>` : ''}</label>`).join('')}
        ${r.sources.length ? `<small class="muted">Sources : ${r.sources.map(z => `<a href="${esc(z.url)}" target="_blank" rel="noopener">${esc(z.title)}</a>`).join(' · ')}</small>` : ''}</details>`).join('')}</div>
      <p><button type="button" class="primary" id="bApply">Appliquer la sélection</button> <button type="button" id="bBack">Annuler</button></p><p class="muted"><small>Une sauvegarde automatique est faite juste avant l'application (dossier sauvegardes du serveur).</small></p>`;
    box.querySelectorAll('[data-i]').forEach(c => c.onchange = () => { results[+c.dataset.i].props[+c.dataset.j].on = c.checked; });
    $('#bAll').onclick = () => box.querySelectorAll('[data-i]').forEach(c => { c.checked = true; c.onchange(); });
    $('#bNone').onclick = () => box.querySelectorAll('[data-i]').forEach(c => { c.checked = false; c.onchange(); });
    $('#bBack').onclick = setup;
    $('#bApply').onclick = apply;
  }

  async function apply() {
    const per = new Map(); let nf = 0;
    for (const r of results) for (const p of r.props) if (p.on) for (const id of p.targets) {
      if (!per.has(id)) per.set(id, { body: {}, src: r.sources }); per.get(id).body[p.f] = p.v; nf++;
    }
    $('#bApply').disabled = true; let ok = 0, ko = 0;
    try { await api('/api/snapshot', 'POST', { label: 'avant-application' }); }
    catch (e) { toast('Sauvegarde automatique impossible : rien n\'a été modifié (' + e.message + ')'); $('#bApply').disabled = false; return; }
    for (const [id, { body, src }] of per) {
      const b = S.bottles.find(x => x.id === id);
      if (src.length && (!b || !String(b.infoSources || '').trim() || over())) body.infoSources = JSON.stringify(src);
      try { await api('/api/bottles/' + id, 'PUT', body); ok++; } catch { ko++; }
    }
    await load(); dlg.close();
    toast(`${ok} bouteille(s) mises à jour (${nf} valeur(s))` + (ko ? ` — ${ko} échec(s)` : ''));
  }

  $('#bulkBtn').onclick = () => { if (!running) setup(); dlg.showModal(); };
  dlg.addEventListener('cancel', e => { if (running) e.preventDefault(); });
  $('#bulkClose').onclick = () => { if (running) { stop = true; } dlg.close(); };
})();
