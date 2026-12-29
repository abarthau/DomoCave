/* © 2026 Aymeric Barthaux-Pavlin. Licence AGPL-3.0. */
/* Fiche d'une bouteille : détail, modification, déplacement. Script classique : partage les variables globales avec les autres fichiers app-*.js (ordre de chargement : voir index.html). */
/* ---------- Fiche d'une bouteille en cave ---------- */
function selectSlot(r, i, j) {
  target = { rack: r, row: i, col: j }; hl.clear(); render();
  $('#panel').innerHTML = `<h2>Emplacement choisi</h2>
    <p>${esc(rackOf(r).name)} · rangée ${i + 1} · colonne ${j + 1}</p>
    <p class="muted">Scannez maintenant le code-barres de la bouteille, ou saisissez-le à la main.</p>
    <div class="actions"><button id="noCodeHere">Ajouter sans code-barres</button><button id="cancelTarget">Annuler</button></div>`;
  $('#noCodeHere').onclick = () => showForm({});
  $('#cancelTarget').onclick = () => { target = null; render(); $('#panel').innerHTML = '<p class="muted">Sélection annulée.</p>'; };
  if (!reader) startScan();   // démarre la caméra si elle ne tourne pas déjà
}

function showBottle(b) {
  attach = null;
  target = null; hl = new Set([b.id]); render();
  const gone = b.status && b.status !== 'in', un = unplaced(b), charts = window.ficheCharts ? window.ficheCharts(b) : '',
    seen = [], meta = [b.producer, b.appellation, b.region, b.grape, b.country].filter(Boolean).filter(v => { const k = String(v).toLowerCase().trim(); if (!k || seen.some(z => z === k || z.includes(k) || k.includes(z))) return false; seen.push(k); return true; });
  $('#panel').innerHTML = `<div class="fcol ${colorClass(b.color)}"><span class="fbot" aria-hidden="true"></span><b>${esc(b.color ? cap(b.color) : 'Couleur non renseignée')}</b>${b.volume ? `<span>${esc(b.volume)}</span>` : ''}</div>
    <h2 class="ftitle">${esc(b.name)} ${esc(b.vintage)}</h2>
    ${meta.length ? `<p class="muted fmeta">${meta.map(esc).join(' · ')}</p>` : ''}
    <p class="floc ${un ? 'off' : ''}"><svg class="ico" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>${gone ? '<em>Dans la benne à verre</em>' : un ? '<em>Non affectée à un casier</em>' : loc(b)}</p>
    ${gone ? `<p class="binnote" role="status"><b>Cette bouteille n'est plus en cave.</b> <span>${b.status === 'drunk' ? 'Bouteille bue' : 'Fiche supprimée'}</span>${b.status === 'drunk' && b.drunkAt ? ' · ' + esc(new Date(b.drunkAt).toLocaleDateString(window.LOCALE || 'fr-FR')) : ''} <span>Elle ne compte pas dans votre stock.</span></p>` : ''}
    <div class="actions fact">${gone ? '<button class="primary" id="undrink" title="Remettre la bouteille en cave, sans casier">Remettre en cave</button>' : '<button class="primary" id="drink" title="Retirer cette bouteille de la cave (bue)">Boire</button>'}<button id="edit">Modifier</button>${gone ? '' : `<button id="move">${un ? 'Ranger' : 'Déplacer'}</button><button id="suggest" title="Propose des emplacements libres à côté de vins proches (même appellation, même couleur…)">Suggérer un emplacement</button>`}
      <details class="more"><summary class="btnlike" aria-label="Autres actions">Plus ▾</summary><div class="morebox"><button id="dup">Dupliquer</button><button id="enrich">Compléter en ligne</button>${un || gone ? '' : '<button id="unplace">Retirer du casier</button>'}<button id="remove" class="danger">Supprimer</button></div></details></div>
    <div id="suggBox"></div>
    ${b.image ? `<img class="thumb" src="${esc(b.image)}" alt="">` : ''}
    ${b.notes ? `<p>${esc(b.notes)}</p>` : ''}${details(b, { price: /Évolution du prix|Prix <b>/.test(charts), range: /ourchette connue/.test(charts), alcohol: /Alcool <b>/.test(charts), window: charts.includes('Évolution de la maturité'), pairings: charts.includes('Accords mets-vins'), temp: charts.includes('Température de service'), rating: charts.includes('<h4>Ma note</h4>') })}${charts}${webLinks(b)}`;
  if ($('#undrink')) $('#undrink').onclick = async () => { await api('/api/trash/restore', 'POST', { ids: [b.id] }); toast('Bouteille remise en cave : à ranger depuis la vue tableau'); hl.clear(); await load(); const nb = S.bottles.find(x => x.id === b.id); if (nb) showBottle(nb); };
  if ($('#drink')) $('#drink').onclick = async () => { await api('/api/bottles/' + b.id, 'PUT', { status: 'drunk' }); toast('Bouteille retirée de la cave'); hl.clear(); await load(); $('#panel').innerHTML = '<p class="muted">Santé !</p>'; };
  $('#remove').onclick = async () => { if (confirm('Supprimer cette fiche ? Elle sera conservée dans la benne à verre (Configuration), d\'où vous pourrez la récupérer ou la supprimer définitivement.')) { await api('/api/bottles/' + b.id, 'DELETE'); hl.clear(); await load(); $('#panel').innerHTML = '<p class="muted">Fiche envoyée dans la benne à verre (Configuration &gt; Benne à verre).</p>'; } };
  $('#edit').onclick = () => editBottle(b);
  $('#dup').onclick = () => dupBottle(b);
  $('#enrich').onclick = () => editBottle(b, true);
  if ($('#unplace')) $('#unplace').onclick = async () => { await api('/api/bottles/' + b.id, 'PUT', { rack: null }); toast('Bouteille retirée du casier : elle reste en base, non affectée'); await load(); showBottle(S.bottles.find(x => x.id === b.id)); };
  if ($('#suggest')) $('#suggest').onclick = () => {
    const list = window.suggestSlots(b, 1), box = $('#suggBox');
    box.innerHTML = '<p class="muted" style="margin:6px 0 0">Emplacements proposés :</p>' + window.suggestHtml(list, un ? 'Ranger ici' : 'Déplacer ici');
    box.onclick = async e => {
      const v = e.target.closest('[data-sv]'), k = e.target.closest('[data-sk]');
      if (v) window.suggestShow(list[+v.dataset.sv]);
      else if (k) { const s = list[+k.dataset.sk].slots[0]; target = null; await api('/api/bottles/' + b.id, 'PUT', { rack: s.rack, row: s.row, col: s.col }); toast(un ? 'Bouteille rangée' : 'Bouteille déplacée'); await load(); showBottle(S.bottles.find(x => x.id === b.id)); }
    };
  };
  if ($('#move')) $('#move').onclick = () => { pick = { label: unplaced(b) ? 'Cliquez sur un emplacement libre pour ranger la bouteille' : 'Cliquez sur un emplacement libre pour déplacer la bouteille', cb: async (r, i, j) => { await api('/api/bottles/' + b.id, 'PUT', { rack: r, row: i, col: j }); toast(unplaced(b) ? 'Bouteille rangée' : 'Bouteille déplacée'); await load(); showBottle(S.bottles.find(x => x.id === b.id)); } }; render(); };
}
/* Affecter des bouteilles non affectées à des emplacements : un clic par bouteille, ou « placer le reste automatiquement » */
function startAssign(ids) {
  const left = ids.map(id => S.bottles.find(b => b.id === id)).filter(b => b && unplaced(b));
  if (!left.length) return toast('Aucune bouteille non affectée dans la sélection');
  if (!freeSlots().length) return toast('Aucun emplacement libre dans les casiers');
  if (view !== 'racks') { applyView('racks'); }
  busy = true; draft = null; const total = left.length; let done = 0;
  const end = async () => {
    pick = null; busy = false; await load(); render();
    $('#panel').innerHTML = `<h2>${done} bouteille(s) rangée(s)</h2>${left.length ? `<p class="muted">${left.length} reste(nt) non affectée(s) : retrouvez-les dans la vue tableau.</p>` : '<p class="muted">Toutes les bouteilles sélectionnées sont rangées.</p>'}`;
  };
  const place = async (r, i, j) => {
    const b = left.shift(); await api('/api/bottles/' + b.id, 'PUT', { rack: r, row: i, col: j });
    Object.assign(b, { rack: r, row: i, col: j }); selected.delete(b.id); done++; hl = new Set([b.id]);
    if (!left.length) await end();
  };
  pick = {
    sticky: true,
    label: () => left.length ? `Cliquez sur un emplacement libre pour : ${left[0].name} ${left[0].vintage || ''} (${left.length} restante(s) sur ${total})`.replace(/\s+\(/, ' (') : '',
    cb: place,
    auto: async () => { try { while (left.length) { const s = firstFree(); if (!s) break; await place(s.rack, s.row, s.col); } } catch (err) { toast(err.message); } if (left.length) await end(); },
    onEnd: () => end()
  };
  render();
}
/* Modification en groupe : les champs modifiés sont appliqués à toutes les bouteilles cochées */
function bulkEdit() {
  const list = [...selected].map(id => S.bottles.find(b => b.id === id)).filter(b => b && b.status === 'in');
  if (!list.length) return toast('Cochez d\'abord des lignes');
  attach = null; busy = true; draft = null;
  const FIELDSB = [['name', 'Nom de la cuvée'], ['producer', 'Domaine / producteur'], ['vintage', 'Millésime', 'number'], ['color', 'Couleur'], ['appellation', 'Appellation'], ['region', 'Région'], ['grape', 'Cépage(s)'], ['country', 'Pays'], ['volume', 'Contenance'], ['alcohol', 'Alcool (% vol)'], ['barcode', 'Code-barres'], ['image', "URL de l'image"], ['notes', 'Notes', 'area'], ['price', 'Prix (€)'], ['priceMin', 'Prix mini relevé (€)'], ['priceMax', 'Prix maxi relevé (€)'], ['rating', 'Notes des utilisateurs / critiques'], ['pairings', 'Accords mets-vins'], ['tasting', 'Dégustation', 'area'], ['window', 'À boire'], ['temp', 'Service'], ['aeration', 'Aération']];
  const common = k => { const v = String(list[0][k] ?? ''); return list.every(b => String(b[k] ?? '') === v) ? v : null; };
  const input = ([k, label, type]) => {
    const c = common(k), ph = c === null ? 'Valeurs différentes : vide = inchangé' : '';
    if (k === 'color') return `<label>${label}<select name="color"${c === null ? ' data-mixed="1"' : ''}>${c === null ? '<option value="">(valeurs différentes : inchangé)</option>' : ''}${['', 'rouge', 'blanc', 'rosé', 'effervescent'].map(x => `<option value="${x}" ${x === c ? 'selected' : ''}>${cap(x)}</option>`).join('')}</select></label>`;
    return type === 'area' ? `<label>${label}<textarea name="${k}" rows="2" placeholder="${ph}"${c === null ? ' data-mixed="1"' : ''}>${esc(c ?? '')}</textarea></label>` : `<label>${label}<input name="${k}" type="${type || 'text'}" value="${esc(c ?? '')}" placeholder="${ph}"${c === null ? ' data-mixed="1"' : ''}></label>`;
  };
  const names = [...new Set(list.map(b => `${b.name} ${b.vintage || ''}`.trim()))];
  const rep = {}; for (const [k] of FIELDSB) rep[k] = common(k) ?? '';
  $('#panel').innerHTML = `<h2>Modifier ${list.length} bouteille(s)</h2>
    <p class="muted">${esc(names.slice(0, 4).join(' · '))}${names.length > 4 ? ' …' : ''}<br>Seuls les champs que vous modifiez sont appliqués à toutes les bouteilles sélectionnées ; les autres restent inchangés.</p>
    <form id="bf">${FIELDSB.map(input).join('')}<input type="hidden" name="infoSources" value="">
      ${researchHTML(rep)}
      <div class="actions"><button class="primary" type="submit">Appliquer à ${list.length} bouteille(s)</button><button type="button" id="bcancel">Annuler</button></div></form>`;
  const dirty = new Set();
  wireResearch($('#bf'), false); wireBarcodeFind($('#bf'));
  autoCopyQ($('#bf'));
  $('#bf').addEventListener('input', e => e.target.name && dirty.add(e.target.name));
  $('#bf').addEventListener('change', e => e.target.name && dirty.add(e.target.name));
  const done = () => { busy = false; };
  $('#bcancel').onclick = () => { done(); $('#panel').innerHTML = '<p class="muted">Modification annulée.</p>'; };
  $('#bf').onsubmit = async e => {
    e.preventDefault();
    const fm = $('#bf'), data = {};
    const say = (m, bad) => { let n = fm.querySelector('.bfmsg'); if (!n) { n = document.createElement('div'); n.className = 'notice bfmsg'; n.setAttribute('role', 'alert'); [...fm.querySelectorAll('.actions')].pop().before(n); } n.textContent = m; n.style.display = ''; n.scrollIntoView({ block: 'nearest' }); toast(m); };
    for (const [k] of FIELDSB.concat([['infoSources']])) { const el = fm.elements[k]; if (!el) continue; const v = el.value; if (el.dataset.mixed ? (v !== '' && dirty.has(k)) : v !== (rep[k] || '')) data[k] = v; }
    if ('name' in data && !data.name.trim()) return say('Le nom ne peut pas être vide');
    if (!Object.keys(data).length) return say('Rien à enregistrer : aucune valeur n\'a été modifiée (vous avez conservé les valeurs actuelles). Cliquez sur « Annuler » pour fermer.');
    try { for (const b of list) await api('/api/bottles/' + b.id, 'PUT', data); }
    catch (err) { return say('Échec de l\'enregistrement : ' + (err.message || err)); }
    done(); selected.clear(); await load(); toast(list.length + ' bouteille(s) modifiée(s)');
    $('#panel').innerHTML = `<h2>${list.length} bouteille(s) modifiée(s)</h2><p class="muted">Champs modifiés : ${[...Object.keys(data)].map(k => (FIELDSB.find(f => f[0] === k) || [k, k])[1]).map(esc).join(', ')}.</p>`;
  };
}
/* Dupliquer : copie la fiche (toutes les informations) dans de nouveaux emplacements */
const freeSlots = () => { const out = []; for (const r of S.racks) for (let i = 0; i < r.rows; i++) for (let j = 0; j < r.cols; j++) if (!at(r.id, i, j)) out.push({ rack: r.id, row: i, col: j }); return out; };
function dupBottle(b) {
  const free = freeSlots().length;
  $('#panel').innerHTML = `<h2>Dupliquer la bouteille</h2><p>${esc(b.name)} ${esc(b.vintage)}</p>
    <p class="muted">Toutes les informations sont copiées (prix, notes, accords…). La date d'ajout est celle d'aujourd'hui. ${free} emplacement(s) libre(s).</p>
    <form id="df"><label>Nombre de copies<input id="dupN" type="number" min="1" max="500" value="1"></label>
    <div class="actions"><button class="primary" type="submit" ${free ? '' : 'disabled'}>Placer aux premiers emplacements libres</button>
    <button type="button" id="dupPick" ${free ? '' : 'disabled'}>Choisir les emplacements</button><button type="button" id="dupNone">Sans casier</button><button type="button" id="dupCancel">Annuler</button></div></form>`;
  $('#dupCancel').onclick = () => showBottle(b);
  $('#dupNone').onclick = async () => {   // copies ajoutées à la base sans emplacement : à ranger plus tard
    const n = Math.max(1, Math.min(parseInt($('#dupN').value) || 1, 500));
    const base = Object.fromEntries(Object.entries(b).filter(([k]) => !['id', 'status', 'addedAt', 'drunkAt', 'rack', 'row', 'col'].includes(k)));
    let last = null, done = 0;
    try { for (let i = 0; i < n; i++) { last = await api('/api/bottles', 'POST', { ...base, unassigned: true }); S.bottles.push(last); done++; } } catch (err) { toast(err.message); }
    pick = null; await load();
    if (last) { hl = new Set(); render(); showBottle(S.bottles.find(x => x.id === last.id)); toast(done + ' copie(s) ajoutée(s) sans casier : à ranger depuis la vue tableau'); }
  };
  const make = async first => {
    const n = Math.max(1, Math.min(parseInt($('#dupN').value) || 1, freeSlots().length));
    const base = Object.fromEntries(Object.entries(b).filter(([k]) => !['id', 'status', 'addedAt', 'drunkAt', 'rack', 'row', 'col'].includes(k)));
    let last = null, done = 0;
    try {
      for (let i = 0; i < n; i++) {
        let slot = i === 0 && first ? first : freeSlots()[0];
        if (!slot) break;
        last = await api('/api/bottles', 'POST', { ...base, ...slot }); S.bottles.push(last); done++;
      }
    } catch (err) { toast(err.message); }
    pick = null; await load();
    if (last) { hl = new Set([last.id]); render(); showBottle(S.bottles.find(x => x.id === last.id)); toast(done > 1 ? done + ' copies ajoutées' : 'Copie ajoutée : ' + loc(last).replace(/&amp;/g, '&')); }
  };
  $('#df').onsubmit = e => { e.preventDefault(); make(null); };
  $('#dupPick').onclick = () => {
    const n = Math.max(1, Math.min(parseInt($('#dupN').value) || 1, freeSlots().length));
    const base = Object.fromEntries(Object.entries(b).filter(([k]) => !['id', 'status', 'addedAt', 'drunkAt', 'rack', 'row', 'col'].includes(k)));
    startPlacing(base, n);
    $('#panel').innerHTML = `<h2>Placement de ${n} copie(s)</h2><p>${esc(b.name)} ${esc(b.vintage || '')}</p><p class="muted">Cliquez sur les emplacements libres de la cave.</p>`;
  };
}
/* ouverture d'une fiche (ou d'une sélection) : la question pour Gemini / Copilot est copiée automatiquement (désactivable, mémorisé sur l'appareil) */
function autoCopyQ(FORM) {
  const AQ = 'caveAutoCopyQ', on = () => { try { return localStorage.getItem(AQ) !== '0'; } catch { return true; } };
  const li = $('#copyQ') && $('#copyQ').closest('li');
  if (li) {
    const l = document.createElement('label'); l.style.cssText = 'display:flex;gap:6px;align-items:center;margin-top:4px;font-size:.85rem';
    l.innerHTML = '<input type="checkbox" id="autoQ" style="width:auto;margin:0"> Copier automatiquement la question à l\'ouverture d\'une fiche'; li.append(l);
    $('#autoQ').checked = on(); $('#autoQ').onchange = e => { try { localStorage.setItem(AQ, e.target.checked ? '1' : '0'); } catch {} };
  }
  if (!on()) return;
  const f = FORM.elements;
  if (!String(f.name.value || '').trim()) { if (f.name.dataset.mixed) toast('La sélection contient des vins différents : aucune question copiée (sélectionnez les bouteilles d\'un même vin)'); return; }
  (async () => {
    try {
      const { prompt: p } = await api('/api/wine/prompt', 'POST', { name: f.name.value, producer: f.producer.value, vintage: f.vintage.value, color: f.color.value, appellation: f.appellation.value, region: f.region.value, country: f.country.value, grape: f.grape.value, volume: f.volume ? f.volume.value : '', only: [] });
      await navigator.clipboard.writeText(p); toast('Question copiée : collez-la dans Gemini ou Copilot');
    } catch { toast('Copie automatique impossible : utilisez « Copier la question »'); }
  })();
}
function editBottle(b, autoSearch) {
  attach = null;
  const v = k => esc(b[k] ?? '');
  const field = (k, label, type = 'text') => `<label>${label}<input name="${k}" type="${type}" value="${v(k)}"></label>`;
  const same = k => [b.name, b.producer, b.vintage, b.color].map(x => String(x || '').toLowerCase()).join('|') === [k.name, k.producer, k.vintage, k.color].map(x => String(x || '').toLowerCase()).join('|');
  const twins = inCave().filter(x => x.id !== b.id && same(x));
  $('#panel').innerHTML = `<h2>Modifier la bouteille</h2><p class="muted">Emplacement : ${loc(b)}</p>
    <form id="ef">
      ${field('name', 'Nom de la cuvée *')}${field('producer', 'Domaine / producteur')}
      <div class="two">${field('vintage', 'Millésime', 'number')}
        <label>Couleur<select name="color">${['', 'rouge', 'blanc', 'rosé', 'effervescent'].map(c => `<option value="${c}" ${c === b.color ? 'selected' : ''}>${cap(c)}</option>`).join('')}</select></label></div>
      ${field('appellation', 'Appellation (ex. Chinon, Pauillac)')}
      ${field('region', 'Région viticole (ex. Loire, Bordeaux)')}
      <div class="two">${field('grape', 'Cépage(s)')}${field('country', 'Pays')}</div>
      <div class="two">${field('volume', 'Contenance')}${field('alcohol', 'Alcool (% vol)')}</div>
      <div class="two">${field('barcode', 'Code-barres')}<label>Ajoutée le<input name="addedAt" type="date" value="${esc((b.addedAt || '').slice(0, 10))}"></label></div>
      ${field('image', "URL de l'image")}
      <label>Notes<textarea name="notes" rows="3">${v('notes')}</textarea></label>
      <div class="two">${field('price', 'Prix (€)')}${field('rating', 'Notes des utilisateurs / critiques')}</div>
      <div class="two">${field('priceMin', 'Prix mini relevé (€)')}${field('priceMax', 'Prix maxi relevé (€)')}</div>
      ${field('pairings', 'Accords mets-vins')}
      <label>Dégustation<textarea name="tasting" rows="2">${v('tasting')}</textarea></label>
      <div class="two">${field('window', 'À boire')}${field('temp', 'Service')}</div>
      <div class="two">${field('aeration', 'Aération / carafage')}</div>
      <input type="hidden" name="infoSources" value="${v('infoSources')}">
      ${researchHTML(b)}
      ${twins.length ? `<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="applyTwins" style="width:auto"> Appliquer aussi aux ${twins.length} autre(s) bouteille(s) identique(s)</label>` : ''}
      <div class="actions"><button class="primary" type="submit">Enregistrer les modifications</button><button type="button" id="ecancel">Annuler</button></div>
    </form>`;
  $('#ecancel').onclick = () => showBottle(b);
  wireResearch($('#ef'), autoSearch); wireBarcodeFind($('#ef'));
  autoCopyQ($('#ef'));
  $('#ef').onsubmit = async e => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    if (!data.name.trim()) return toast('Le nom est obligatoire');
    try {
      await api('/api/bottles/' + b.id, 'PUT', data);
      if ($('#applyTwins')?.checked) { const { barcode, ...shared } = data; for (const t of twins) await api('/api/bottles/' + t.id, 'PUT', shared); }
      await load(); toast('Modifications enregistrées'); showBottle(S.bottles.find(x => x.id === b.id));
    } catch (err) { toast(err.message); }
  };
}
/* Bloc « fiche complète » + « informations en ligne », partagé entre la modification et l'ajout d'une bouteille */
function researchHTML(b) {
  return `<div class="notice"><strong>Fiche complète : prix, notes, accords</strong>
        <details open><summary>Avec Gemini ou Copilot (gratuits, sans clé)</summary>
          <ol class="muted" style="margin:6px 0 0;padding-left:18px">
            <li>Copiez la question : <button type="button" id="copyQ">Copier la question</button></li>
            <li>Collez-la dans ${(() => { const L = caps.links || {}, g = `<a href="${esc(L.gemini || 'https://gemini.google.com/app')}" target="_blank" rel="noopener">Gemini</a>`, c = `<a href="${esc(L.copilot || 'https://copilot.microsoft.com/')}" target="_blank" rel="noopener">Copilot</a>`; return caps.assistant === 'copilot' ? `${c} ou ${g}` : `${g} ou ${c}`; })()}</li>
            <li>Copiez sa réponse et collez-la ici :</li></ol>
          <textarea id="pasteA" rows="3" placeholder="Réponse de l'IA (le bloc JSON)…"></textarea>
          <div class="actions" style="margin-top:4px"><button type="button" id="pasteGo">Remplir la fiche</button></div></details>
        <label style="display:flex;gap:8px;align-items:flex-start;margin-top:8px"><input type="checkbox" id="onlyMissing" style="margin-top:3px"><span>Chercher seulement les informations manquantes<br><small id="missList"></small></span></label>
        ${caps.research ? `<details style="margin-top:6px"><summary>Ou recherche automatique (clé ${caps.research === 'gemini' ? 'Gemini' : 'Claude'} configurée)</summary>
          <p class="muted" style="margin:4px 0">Recherche web via ${caps.research === 'gemini' ? 'Gemini (Google)' : 'Claude'} : quelques dizaines de secondes.</p>
          <div class="actions" style="margin-top:4px"><button type="button" id="research">Rechercher la fiche complète</button></div></details>` : ''}
        <div id="researchRes" class="muted" style="margin-top:6px"></div></div>
      <div class="notice"><strong>Informations en ligne</strong>
        <div class="row"><input id="onlineQ" placeholder="Nom, domaine, millésime…" value="${esc([b.producer, b.name, b.vintage].filter(Boolean).join(' '))}"><button type="button" id="onlineGo">Chercher</button>${caps.grapeminds ? '<button type="button" id="gmGo" title="Cherche ce nom dans la base de vins Grapeminds (1 requête de votre quota mensuel)">Grapeminds</button>' : ''}</div>
        <div id="gmRes" class="muted" style="margin-top:6px"></div>
        <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="overwrite" style="width:auto"> Écraser les champs déjà remplis</label>
        <div id="onlineLinks" class="muted" style="margin-top:6px"></div>
        <div id="onlineRes" class="muted" style="margin-top:6px">${caps.research ? 'La recherche web (' + (caps.research === 'gemini' ? 'Gemini' : 'Claude') + ') complétera les champs vides.' : 'Les champs vides seront complétés avec la correspondance choisie (base Open Food Facts : peu de châteaux ; préférez la question à Gemini/Copilot ci-dessus).'}</div></div>`;
}
function wireResearch(FORM, autoSearch) {
  let found = [];
  const onlineSearch = async () => {
    const q = $('#onlineQ').value.trim(); if (!q) return;
    const out = $('#onlineRes');
    const L = $('#onlineLinks'), e = encodeURIComponent(q);
    if (L) L.innerHTML = 'Voir sur le web : ' + [['Google', 'https://www.google.com/search?q=' + e], ['Viniou', 'https://www.google.com/search?q=' + encodeURIComponent(q + ' site:viniou.com OR site:viniou.fr')], ['Vivino', 'https://www.vivino.com/search/wines?q=' + e], ['Wine-Searcher', 'https://www.wine-searcher.com/find/' + encodeURIComponent(q.replace(/\s+/g, '+'))]].map(([n, u]) => `<a href="${u}" target="_blank" rel="noopener">${n}</a>`).join(' · ');
    if (caps.research) {   // clé IA configurée : vraie recherche web (sources recoupées), pas seulement la base de codes-barres
      out.textContent = 'Recherche sur le web en cours (jusqu\'à 2 minutes)…';
      try {
        const f = fields(); if (!String(f.name).trim()) f.name = q; else if (!f.vintage) { const y = (q.match(/\b(19[5-9]\d|20[0-3]\d)\b/) || [])[1]; if (y) f.vintage = y; }
        const r = await api('/api/wine/research', 'POST', f);
        applyResearch(r); out.innerHTML = $('#researchRes').innerHTML; $('#researchRes').textContent = '';
      } catch (err) { out.textContent = 'Recherche impossible : ' + err.message; }
      return;
    }
    out.textContent = 'Recherche en ligne…';
    try {
      const words = q.split(/\s+/), queries = [q];
      if (words.length > 2) queries.push(words.slice(0, -1).join(' '), words.slice(0, 2).join(' '));
      const r = await api('/api/label/search', 'POST', { queries });
      found = r.results || [];
      out.innerHTML = found.length
        ? `<strong>${found.length} correspondance(s)</strong><ul style="list-style:none;padding:0;margin:4px 0 0">${found.map((x, i) => `<li style="display:flex;justify-content:space-between;gap:8px;align-items:center;padding:2px 0"><span>${esc(x.name)} ${esc(x.vintage)}<br><small>${esc([x.producer, x.region, x.country].filter(Boolean).join(' · '))}</small></span><button type="button" data-use="${i}">Utiliser</button></li>`).join('')}</ul>`
        : `Rien trouvé pour « ${esc((r.tried && r.tried[0]) || q)} ». Essayez d'autres mots (seulement le domaine, par exemple).${(r.diag || []).map(d => `<br><small>${esc(d)}</small>`).join('')}`;
      out.querySelectorAll('[data-use]').forEach(btn => btn.onclick = () => {
        const x = found[+btn.dataset.use], over = $('#overwrite').checked, got = [];
        for (const k of ['name', 'producer', 'vintage', 'color', 'appellation', 'region', 'grape', 'country', 'volume', 'notes', 'image', 'barcode']) {
          const el = FORM.elements[k]; if (!el || !x[k]) continue;
          if (over || isEmpty(el)) { if (el.value !== String(x[k])) got.push(k); el.value = x[k]; delete el.dataset.mixed; touch(el); }
        }
        toast(got.length ? 'Champs complétés : ' + got.join(', ') + ' — vérifiez puis enregistrez' : 'Rien à compléter : tous les champs sont déjà remplis');
      });
    } catch (err) { out.textContent = 'Recherche impossible : ' + err.message + ' (connexion internet requise).'; }
  };
  const RLAB = { price: 'prix', priceMin: 'prix mini', priceMax: 'prix maxi', rating: 'notes', pairings: 'accords', tasting: 'dégustation', window: 'à boire', temp: 'service', aeration: 'aération', alcohol: 'alcool', producer: 'domaine', appellation: 'appellation', region: 'région', grape: 'cépages', country: 'pays', color: 'couleur', volume: 'contenance' };
  const isEmpty = el => !String(el.value).trim() && !el.dataset.mixed;   // modification groupée : un champ aux valeurs différentes n'est ni « manquant » ni à écraser
  const touch = el => el.dispatchEvent(new Event('input', { bubbles: true }));
  const missing = () => Object.keys(RLAB).filter(k => FORM.elements[k] && isEmpty(FORM.elements[k]));
  const showMissing = () => { $('#missList').textContent = missing().length ? 'Manquant : ' + missing().map(k => RLAB[k]).join(', ') : 'Rien ne manque.'; };
  FORM.addEventListener('input', showMissing); showMissing();
  const fields = () => { const f = FORM.elements; return { name: f.name.value, producer: f.producer.value, vintage: f.vintage.value, color: f.color.value, appellation: f.appellation.value, region: f.region.value, country: f.country.value, grape: f.grape.value, volume: f.volume ? f.volume.value : '', only: $('#onlyMissing').checked ? missing() : [] }; };
  const noMissing = () => { if (!String(FORM.elements.name.value).trim()) { toast('Il faut un nom de vin : sélectionnez des bouteilles du même vin, ou saisissez le nom'); return true; } if ($('#onlyMissing').checked && !missing().length) { toast('Aucune information manquante'); return true; } };
  const cmpKey = v => String(v ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '');
  /* champs déjà remplis mais différents de la réponse : l'utilisateur choisit, champ par champ, de conserver ou de remplacer */
  const reviewDiffs = (out, diffs) => {
    const old = document.getElementById('researchRev'); if (old) old.remove(); if (!diffs.length) return;
    const box = document.createElement('div'); box.id = 'researchRev'; box.className = 'notice rev';
    box.innerHTML = `<strong>${diffs.length} champ${diffs.length > 1 ? 's' : ''} déjà rempli${diffs.length > 1 ? 's' : ''} avec une valeur différente</strong>
      <p class="muted" style="margin:2px 0 6px">Choisissez pour chacun : conserver votre valeur ou la remplacer par celle trouvée.</p>
      ${diffs.map((d, n) => `<fieldset class="revrow"><legend>${esc(RLAB[d.k] || d.k)}</legend>
        <div class="revval cur"><small>Actuel</small><div>${d.cur === null ? '<i>valeurs différentes selon les bouteilles</i>' : esc(d.cur)}</div></div>
        <div class="revval new"><small>Trouvé</small><div>${esc(d.nv)}</div></div>
        <div class="revch"><label><input type="radio" name="rv${n}" value="keep" checked> Conserver</label><label><input type="radio" name="rv${n}" value="new"> Remplacer</label></div></fieldset>`).join('')}
      <div class="actions"><button type="button" id="revApply" class="primary">Appliquer mes choix</button><button type="button" id="revAllNew">Tout remplacer</button><button type="button" id="revAllKeep">Tout conserver</button></div>`;
    out.insertAdjacentElement('afterend', box);
    const setAll = v => box.querySelectorAll(`input[value=${v}]`).forEach(r => r.checked = true);
    box.querySelector('#revAllNew').onclick = () => setAll('new'); box.querySelector('#revAllKeep').onclick = () => setAll('keep');
    box.querySelector('#revApply').onclick = () => {
      const done = [];
      try {
        diffs.forEach((d, n) => { const ch = box.querySelector(`input[name=rv${n}]:checked`); if (!ch || ch.value !== 'new') return; const el = FORM.elements[d.k]; if (!el) return; el.value = d.nv; delete el.dataset.mixed; try { touch(el); } catch (e) { console.error(e); } done.push(RLAB[d.k] || d.k); });
      } catch (e) { console.error(e); toast('Erreur en appliquant les choix : ' + (e.message || e)); return; }
      box.remove(); toast(done.length ? 'Remplacé : ' + done.join(', ') + ' — vérifiez puis cliquez sur « Enregistrer »' : 'Valeurs actuelles conservées — cliquez sur « Enregistrer » pour terminer');
      const sv = FORM.querySelector("[type=submit]"); if (sv && sv.scrollIntoView) setTimeout(() => sv.scrollIntoView({ block: "nearest" }), 30);
    };
  };
  const applyResearch = x => {
    const out = $('#researchRes'), f = FORM.elements, over = $('#overwrite').checked, got = [], diffs = [];
    for (const k of Object.keys(RLAB)) {
      const el = f[k]; if (!el || !x[k]) continue;
      if (over || isEmpty(el)) { el.value = x[k]; delete el.dataset.mixed; touch(el); got.push(k); }
      else if (el.dataset.mixed || cmpKey(el.value) !== cmpKey(x[k])) diffs.push({ k, cur: el.dataset.mixed ? null : el.value, nv: String(x[k]) });
    }
    if (x.sources && x.sources.length && f.infoSources) { f.infoSources.value = JSON.stringify(x.sources); touch(f.infoSources); }
    out.innerHTML = (got.length ? `${got.length} champ(s) complété(s) : relisez-les, puis enregistrez.` : diffs.length ? 'Aucun champ vide à compléter.' : 'Rien de nouveau trouvé (ou champs déjà remplis).')
      + (x.sources && x.sources.length ? '<br><small>Sources : ' + x.sources.map(z => `<a href="${esc(z.url)}" target="_blank" rel="noopener">${esc(z.title)}</a>`).join(' · ') + '</small>' : '');
    reviewDiffs(out, diffs);
  };
  if ($('#research')) $('#research').onclick = async () => {
    if (noMissing()) return;
    const out = $('#researchRes'), btn = $('#research');
    btn.disabled = true; out.textContent = 'Recherche sur le web en cours (jusqu\'à 2 minutes)…';
    try { applyResearch(await api('/api/wine/research', 'POST', fields())); } catch (err) { out.textContent = 'Recherche impossible : ' + err.message; }
    btn.disabled = false;
  };
  $('#copyQ').onclick = async () => {
    if (noMissing()) return;
    const { prompt: p } = await api('/api/wine/prompt', 'POST', fields());
    try { await navigator.clipboard.writeText(p); toast('Question copiée : collez-la dans Gemini ou Copilot'); }
    catch { $('#pasteA').value = p; $('#pasteA').select(); toast('Copie automatique impossible : le texte est dans la zone, copiez-le (Ctrl+C)'); }
  };
  $('#pasteGo').onclick = async () => {
    try { applyResearch(await api('/api/wine/parse', 'POST', { text: $('#pasteA').value })); }
    catch (err) { $('#researchRes').textContent = 'Réponse non reconnue : ' + err.message + '. Collez le bloc JSON complet donné par l\'IA.'; }
  };
  $('#onlineGo').onclick = onlineSearch;
  if ($('#gmGo')) {   // Grapeminds : recherche par nom (un clic = une requête), puis complétion des champs vides avec relecture
    const gmOut = $('#gmRes');
    $('#gmGo').onclick = async () => {
      const q = $('#onlineQ').value.trim(); if (q.length < 3) { gmOut.textContent = 'Saisissez au moins 3 caractères.'; return; }
      gmOut.textContent = 'Recherche dans Grapeminds…';
      try {
        const r = await api('/api/grapeminds/search', 'POST', { q });
        if (!r.results.length) { gmOut.textContent = `Rien trouvé pour « ${q} » (requêtes ce mois-ci : ${r.used} sur ${r.limit}). Essayez seulement le domaine ou la cuvée.`; return; }
        gmOut.innerHTML = `<strong>${r.results.length} correspondance(s)</strong> <small>(requêtes ce mois-ci : ${r.used} sur ${r.limit})</small><ul style="list-style:none;padding:0;margin:4px 0 0">${r.results.map((x, i) => `<li style="display:flex;justify-content:space-between;gap:8px;align-items:center;padding:2px 0"><span>${esc(x.name)}${x.producer ? ' <small>— ' + esc(x.producer) + '</small>' : ''}</span><button type="button" data-gm="${i}">Utiliser</button></li>`).join('')}</ul>`;
        gmOut.querySelectorAll('[data-gm]').forEach(btn => btn.onclick = async () => {
          const x = r.results[+btn.dataset.gm]; btn.disabled = true; gmOut.querySelector('small').textContent = 'Lecture de la fiche…';
          try {
            const w = await api('/api/grapeminds/wine', 'POST', { id: x.id, vintage: FORM.elements.vintage ? FORM.elements.vintage.value : '' });
            applyResearch(w);
            const hints = (w.hints || []).map(h => `<br><small>${esc(h)}</small>`).join('');
            $('#researchRes').insertAdjacentHTML('beforeend', hints + `<br><small>Requêtes Grapeminds ce mois-ci : ${w.used} sur ${w.limit}.</small>`);
            gmOut.innerHTML = '<span class="muted">Fiche Grapeminds lue : voir « Fiche complète » ci-dessus pour les champs complétés.</span>';
            $('#researchRes').scrollIntoView({ block: 'nearest' });
          } catch (err) { gmOut.textContent = 'Lecture impossible : ' + err.message; }
        });
      } catch (err) { gmOut.textContent = 'Recherche impossible : ' + err.message; }
    };
  }
  $('#onlineQ').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); onlineSearch(); } };
  if (autoSearch) onlineSearch();
}
const details = (b, skip = {}) => {
  const fmtDate = iso => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString((window.LOCALE || 'fr-FR'), { day: 'numeric', month: 'long', year: 'numeric' }); };
  const rows = [['Alcool', !skip.alcohol && b.alcohol && (/%/.test(b.alcohol) ? b.alcohol : b.alcohol + ' % vol')], ['Ajoutée le', b.addedAt && fmtDate(b.addedAt)], ['Fourchette de prix', !skip.range && (b.priceMin || b.priceMax) && (String(b.priceMin) === String(b.priceMax) || !b.priceMax || !b.priceMin ? (b.priceMin || b.priceMax) + ' €' : b.priceMin + ' – ' + b.priceMax + ' €')], ['Prix', !skip.price && b.price && (/[€$]/.test(b.price) ? b.price : b.price + ' €')], ['Notes', !skip.rating && b.rating], ['Accords', !skip.pairings && b.pairings], ['Dégustation', b.tasting], ['À boire', !skip.window && b.window], ['Service', !skip.temp && b.temp], ['Aération', b.aeration]].filter(r => r[1]);
  let src = []; try { src = JSON.parse(b.infoSources || '[]'); } catch {}
  if (!rows.length) return '';
  return `<dl class="details">${rows.map(r => `<dt>${r[0]}</dt><dd>${esc(r[1])}</dd>`).join('')}</dl>`
    + (src.length ? `<p class="muted"><small>Sources : ${src.map(z => `<a href="${esc(z.url)}" target="_blank" rel="noopener">${esc(z.title)}</a>`).join(' · ')}</small></p>` : '');
};
const webLinks = b => {
  const q = encodeURIComponent([b.name, b.producer, b.vintage].filter(Boolean).join(' '));
  return `<p class="webs"><a href="https://www.vivino.com/search/wines?q=${q}" target="_blank" rel="noopener">Voir sur Vivino</a><a href="https://www.google.com/search?q=${q}+vin" target="_blank" rel="noopener">Chercher sur Google</a></p>`;
};
