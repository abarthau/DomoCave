/* © 2026 Aymeric Barthaux-Pavlin. Licence AGPL-3.0. */
/* Identification par code-barres, popup de résultat, scanner webcam. Script classique : partage les variables globales avec les autres fichiers app-*.js (ordre de chargement : voir index.html). */
/* ---------- Identification d'un code-barres + ajout ---------- */
function firstFree() {
  for (const r of S.racks) for (let i = 0; i < r.rows; i++) for (let j = 0; j < r.cols; j++) if (!at(r.id, i, j)) return { rack: r.id, row: i, col: j };
  return null;
}
/* Pastille de résultat du dernier code-barres lu (visible même quand le menu Scanner est replié) */
const SCAN_RES = {
  wait: ['…', 'Recherche en cours'], online: ['✓', 'Trouvé en ligne'], none: ['✗', 'Introuvable en ligne'], cave: ['⌂', 'Déjà dans votre cave'],
  base: ['▣', 'Connu dans la base locale'], maybe: ['≈', 'Proche d\'une fiche non rangée'], err: ['!', 'Recherche en ligne impossible']
};
function scanBadge(kind, code, extra) {
  const el = $('#scanResult'); if (!el) return;
  if (!kind) { el.hidden = true; el.textContent = ''; return; }
  const [sym, lab] = SCAN_RES[kind];
  el.hidden = false; el.dataset.k = kind;
  el.innerHTML = `<span class="sym" aria-hidden="true">${sym}</span><span><b>${esc(lab)}</b>${extra ? '<span class="ex">' + esc(extra) + '</span>' : ''}<small>code ${esc(code)}</small></span>`;
}
async function handleCode(raw) {
  attach = null;
  const code = String(raw).replace(/\D/g, ''); if (!code) return;
  $('#panel').innerHTML = `<p class="muted">Recherche du code ${esc(code)}…</p>`; scanBadge('wait', code);
  const ex = inCave().filter(b => b.barcode === code);
  let info = { barcode: code }, lookupError = '';
  try { info = await api('/api/lookup/' + code); } catch (e) { lookupError = e.message; }
  if (ex.length) info = { ...ex[0], found: true, sources: ['Votre cave'] };
  pendingBarcode = (!ex.length && !info.found) ? code : '';
  const cands0 = !ex.length && !info.local && info.found && info.name ? inCave().filter(b => unplaced(b) && !b.barcode && similarity(info, b) >= 0.75) : [];
  scanBadge(ex.length ? 'cave' : info.local ? 'base' : cands0.length ? 'maybe' : lookupError ? 'err' : info.found ? 'online' : 'none', code,
    ex.length ? ex.length + ' bouteille' + (ex.length > 1 ? 's' : '') : info.found && info.name && !info.local ? info.name : '');
  hl = new Set(ex.map(b => b.id)); render();
  const head = `Lecture OK · code-barres : ${code}`;
  if (ex.length || info.local) return knownChoice(head, info, ex);   // code connu : on demande quoi faire
  const cands = info.found && info.name ? inCave().filter(b => unplaced(b) && !b.barcode && similarity(info, b) >= 0.75) : [];
  if (cands.length) { pendingBarcode = code; hl = new Set(cands.map(b => b.id)); render(); return knownChoice(head, { ...info, barcode: code }, cands); }   // correspond peut-être à des bouteilles déjà en base mais non rangées
  showForm(info, ex);
  if (info.found && !info.local) labelBase = info;     // fiche partielle trouvée en ligne : l'étiquette pourra la compléter
  if (lookupError) popup('error', head, ['Recherche en ligne impossible : ' + lookupError, 'Vérifiez que le serveur tourne et que l\'ordinateur est connecté à internet.', 'Vous pouvez remplir la fiche à la main.'], [EDIT_ACTION]);
  else if (info.found) popup('ok', head, [`Identifiée en ligne : ${info.name}`, 'Source : ' + (info.sources || []).join(', '), 'Fiche souvent incomplète : lisez l\'étiquette pour la compléter (les champs déjà remplis ne seront pas modifiés), ou vérifiez la fiche et enregistrez.'], [EDIT_ACTION, ...LABEL_ACTIONS]);
  else popup('warn', head, ['Rien trouvé en ligne pour ce code.', ...(info.diag || []), 'Code inconnu : lisez l\'étiquette ou remplissez la fiche (avec recherche web si besoin). À l\'enregistrement, ce code sera mémorisé dans la base locale et reconnu au prochain scan.'], [EDIT_ACTION, ...LABEL_ACTIONS]);
}

/* Code connu (en cave ou dans la base locale) : ajouter, boire ou consulter */
function knownChoice(head, info, ex) {
  const name = `${info.name || ''} ${info.vintage || ''}`.trim();
  const add = () => { hl.clear(); render(); showForm({ ...info, barcode: info.barcode || pendingBarcode || '', title: 'Ajouter à la cave', subtitle: 'Fiche reconnue : vérifiez, choisissez l\'emplacement puis enregistrez.' }, ex); };
  const look = b => b ? showBottle(b) : consult();
  const consult = () => {
    $('#panel').innerHTML = `<h2>${esc(name)}</h2>${info.image ? `<img class="thumb" src="${esc(info.image)}" alt="">` : ''}
      <p class="muted">${[info.producer, cap(info.color), info.appellation, info.region, info.grape, info.country, info.volume].filter(Boolean).map(esc).join(' · ')}</p>
      <p class="muted">Pas en cave actuellement (fiche de la base locale).</p>${info.notes ? `<p>${esc(info.notes)}</p>` : ''}${details(info)}${webLinks(info)}
      <div class="actions"><button class="primary" id="kAdd">Ajouter à la cave</button></div>`;
    $('#kAdd').onclick = add;
  };
  const drink = async b => { await api('/api/bottles/' + b.id, 'PUT', { status: 'drunk' }); toast('Bouteille retirée de la cave'); hl.clear(); await load(); const ids = new Set(ex.map(x => x.id)); ex = inCave().filter(x => ids.has(x.id)); panel(); };
  const un = () => ex.filter(unplaced);
  const doPlace = async ids => {   // range des bouteilles déjà en base mais sans casier ; le code-barres identifié leur est associé
    const code = info.barcode || pendingBarcode || '';
    try { if (code) for (const id of ids) { const b = S.bottles.find(x => x.id === id); if (b && !b.barcode) await api('/api/bottles/' + id, 'PUT', { barcode: code }); } } catch (e) { toast(e.message); }
    startAssign(ids);
  };
  const placeFlow = () => {
    const u = un(); if (!u.length) return;
    panel();
    if (u.length === 1) return doPlace([u[0].id]);
    const l = $('#kList'); l.hidden = false;
    l.innerHTML = `<p><b>${u.length} bouteilles de ce vin ne sont pas rangées.</b> Combien voulez-vous en placer maintenant ?</p>
      <p><input type="number" id="kN" min="1" max="${u.length}" value="${u.length}" style="width:5em"> sur ${u.length} <button class="primary" id="kGoPlace">Choisir les emplacements</button></p>
      <p class="muted"><small>Cliquez ensuite sur un emplacement libre pour chaque bouteille, ou placez le reste automatiquement.</small></p>`;
    $('#kGoPlace').onclick = () => { const n = Math.max(1, Math.min(u.length, +$('#kN').value || 1)); doPlace(u.slice(0, n).map(b => b.id)); };
    $('#kN').focus();
  };
  const panel = () => {
    $('#panel').innerHTML = `<h2>${esc(name)}</h2><p class="muted">${info.barcode ? 'Code ' + esc(info.barcode) + ' · ' : ''}${ex.length ? `${ex.length} bouteille(s) en cave` : 'pas en cave actuellement'}${un().length ? `, dont <b>${un().length} non rangée(s)</b>` : ''}. Que voulez-vous faire ?</p>
      <div class="actions">${un().length ? `<button class="primary" id="kPlace">Ranger dans un casier (${un().length})</button>` : ''}<button ${un().length ? '' : 'class="primary" '}id="kAdd">Ajouter une bouteille</button>${ex.length ? '<button id="kDrink">Boire (sortir de la cave)</button>' : ''}${ex.length ? '<button id="kEdit">Modifier la fiche</button>' : ''}<button id="kLook">Consulter la fiche</button></div>
      ${ex.length ? `<div class="notice" id="kList" hidden></div>` : ''}`;
    $('#kAdd').onclick = add;
    if ($('#kPlace')) $('#kPlace').onclick = placeFlow;
    if ($('#kEdit')) $('#kEdit').onclick = () => ex.length === 1 ? editBottle(ex[0]) : pickOne('Modifier', editBottle);
    $('#kLook').onclick = () => ex.length === 1 ? look(ex[0]) : ex.length ? pickOne('Consulter', look) : consult();
    if (ex.length) $('#kDrink').onclick = () => ex.length === 1 ? drink(ex[0]) : pickOne('Boire', drink);
  };
  const pickOne = (verb, fn) => {
    const l = $('#kList'); l.hidden = false;
    l.innerHTML = `<ul>${ex.map(b => `<li><span>${loc(b)}</span><button data-k="${b.id}">${verb}</button></li>`).join('')}</ul>`;
    l.querySelectorAll('[data-k]').forEach(bt => bt.onclick = () => fn(ex.find(b => b.id === bt.dataset.k)));
  };
  panel();
  const lines = ex.length ? [`Bouteille déjà en cave (${ex.length}) : ${name}`, ...ex.map(b => 'Emplacement : ' + loc(b).replace(/&amp;/g, '&'))] : [`Reconnue dans votre base locale : ${name}`];
  const acts = [...(un().length ? [{ label: 'Ranger dans un casier', fn: placeFlow }] : []), { label: 'Ajouter une bouteille', fn: add }];
  if (ex.length) acts.push({ label: 'Boire', fn: () => ex.length === 1 ? drink(ex[0]) : (panel(), $('#kDrink').click()) });
  if (ex.length) acts.push({ label: 'Modifier la fiche', fn: () => ex.length === 1 ? editBottle(ex[0]) : (panel(), $('#kEdit').click()) });
  acts.push({ label: 'Consulter', fn: () => ex.length === 1 ? look(ex[0]) : ex.length ? (panel(), $('#kLook').click()) : consult() });
  popup('ok', head, [...lines, ...(un().length ? [`${un().length} bouteille(s) de ce vin ne sont pas rangées dans un casier : voulez-vous les placer maintenant ?`] : []), 'Que voulez-vous faire ?'], acts);
}

/* ---------- Popup de résultat de lecture ---------- */
function popup(kind, title, lines, actions = []) {
  const d = $('#resultDialog');
  d.className = kind;
  $('#resultTitle').textContent = title;
  $('#resultLines').innerHTML = lines.map(l => `<li>${esc(l)}</li>`).join('');
  const box = $('#resultActions'); box.innerHTML = '';
  for (const a of actions) { const b = document.createElement('button'); b.textContent = a.label; b.onclick = () => { d.close(); a.fn(); }; box.appendChild(b); }
  if (!d.open) d.showModal();
  $('#resultOk').focus();
}
$('#resultOk').onclick = () => $('#resultDialog').close();
function showForm(info, ex = [], extra = '') {
  attach = null;
  draft = { slot: null, slots: [] }; busy = true;
  const v = k => esc(info[k] ?? '');
  const field = (k, label, type = 'text') => `<label>${label}<input name="${k}" type="${type}" value="${v(k)}"></label>`;
  const colors = ['', 'rouge', 'blanc', 'rosé', 'effervescent'];
  $('#panel').innerHTML = `<h2>${esc(info.title || (info.found ? 'Bouteille identifiée' : info.barcode ? 'Code non trouvé en ligne' : 'Nouvelle bouteille'))}</h2>
    <p class="muted">${esc(info.subtitle || (info.found ? 'Source : ' + (info.sources || []).join(', ') : 'Complétez la fiche à la main, elle sera reconnue au prochain scan.'))}</p>
    ${extra}
    ${ex.length ? `<div class="notice">Déjà en cave : ${ex.length} bouteille(s)<ul>${ex.map(b => `<li><span>${loc(b)}</span><button data-drink="${b.id}">Boire</button></li>`).join('')}</ul></div>` : ''}
    ${info.image ? `<img class="thumb" src="${v('image')}" alt="">` : ''}
    <form id="f">
      ${field('name', 'Nom de la cuvée *')}${field('producer', 'Domaine / producteur')}
      <div class="two">${field('vintage', 'Millésime', 'number')}
        <label>Couleur<select name="color">${colors.map(c => `<option value="${c}" ${c === info.color ? 'selected' : ''}>${cap(c)}</option>`).join('')}</select></label></div>
      ${field('appellation', 'Appellation (ex. Chinon, Pauillac)')}
      ${field('region', 'Région viticole (ex. Loire, Bordeaux)')}
      <div class="two">${field('grape', 'Cépage(s)')}${field('country', 'Pays')}</div>
      <div class="two">${field('volume', 'Contenance')}${field('alcohol', 'Alcool (% vol)')}</div>
      ${field('image', "URL de l'image")}
      <label>Notes<textarea name="notes" rows="2">${v('notes')}</textarea></label>
      <details id="moreF" ${info.price || info.rating || info.pairings || info.tasting || info.window || info.temp || info.aeration ? 'open' : ''}><summary>Prix, notes, accords, garde…</summary>
        <div class="two">${field('price', 'Prix (€)')}${field('rating', 'Notes des utilisateurs / critiques')}</div>
      <div class="two">${field('priceMin', 'Prix mini relevé (€)')}${field('priceMax', 'Prix maxi relevé (€)')}</div>
        ${field('pairings', 'Accords mets-vins')}
        <label>Dégustation<textarea name="tasting" rows="2">${v('tasting')}</textarea></label>
        <div class="two">${field('window', 'À boire')}${field('temp', 'Service')}</div>
        <div class="two">${field('aeration', 'Aération / carafage')}</div></details>
      <input type="hidden" name="infoSources" value="${v('infoSources')}">
      ${field('barcode', 'Code-barres (facultatif)')}
      ${researchHTML(info)}
      <label>Nombre de bouteilles identiques<input id="qty" type="number" min="1" max="500" value="1"></label>
      <p class="muted" id="qtyHint" hidden style="margin:4px 0 0">Cliquez dans la cave sur autant d'emplacements libres que de bouteilles (cliquez de nouveau pour en retirer un). Ceux que vous n'avez pas choisis seront à placer après « Enregistrer ».</p>
      <div class="slotline"><strong>Emplacement :</strong> <span id="slotLabel">à choisir</span>
        <div class="actions"><button type="button" id="suggest">Proposer un emplacement</button><button type="button" id="choose">Choisir dans la cave</button><button type="button" id="noRack">Sans casier</button></div></div>
      <div id="suggBox"></div>
      <div class="actions"><button class="primary" type="submit">Enregistrer</button><button type="button" id="cancel">Annuler</button></div>
    </form><div id="webs">${webLinks(info)}</div>`;
  const qtyN = () => Math.max(1, Math.min(parseInt($('#qty').value) || 1, 500));
  const slotTxt = s => `${rackOf(s.rack).name} · rangée ${s.row + 1} · colonne ${s.col + 1}`;
  const label = () => {
    const l = draft.slots, n = qtyN();
    $('#slotLabel').textContent = draft.unassigned ? 'aucun casier (à ranger plus tard)' : n > 1 ? (l.length ? `${l.length} sur ${n} emplacement${l.length > 1 ? 's' : ''} choisi${l.length > 1 ? 's' : ''} (${l.slice(0, 3).map(slotTxt).join(' ; ')}${l.length > 3 ? ' ; …' : ''})` : `à choisir (jusqu'à ${n})`) : draft.slot ? slotTxt(draft.slot) : 'à choisir';
    render();
  };
  const setSlot = (r, i, j) => {   // 1 bouteille : un seul emplacement ; plusieurs : on coche / décoche autant d'emplacements que de bouteilles
    const n = qtyN(), s = { rack: r, row: i, col: j }; draft.unassigned = false;
    if (n > 1) {
      const k = draft.slots.findIndex(x => x.rack === r && x.row === i && x.col === j);
      if (k >= 0) draft.slots.splice(k, 1); else if (draft.slots.length < n) draft.slots.push(s); else toast(`Vous avez déjà choisi ${n} emplacements : cliquez sur l'un d'eux pour le retirer.`);
    } else draft.slots = [s];
    draft.slot = draft.slots[0] || null; label();
  };
  // « Choisir dans la cave » : on passe automatiquement en vue casiers, puis on revient à la vue d'origine (tableau, tableau de bord) une fois l'emplacement choisi ou le choix annulé
  let back = null;
  const goBack = () => { const v = back; back = null; if (v && v !== 'racks') setView(v); else render(); };
  const suggest = () => {   // propositions à partir de ce qui est saisi dans le formulaire
    const f = Object.fromEntries(new FormData($('#f'))), n = qtyN(), list = window.suggestSlots(f, n), box = $('#suggBox');
    box.innerHTML = '<p class="muted" style="margin:6px 0 0">Emplacements proposés' + (n > 1 ? ' pour ' + n + ' bouteilles' : '') + ' :</p>' + window.suggestHtml(list, 'Choisir');
    box.onclick = e => {
      const v = e.target.closest('[data-sv]'), k = e.target.closest('[data-sk]');
      if (v) { const o = list[+v.dataset.sv]; window.suggestShow(o); }
      else if (k) { const o = list[+k.dataset.sk]; target = null; draft.unassigned = false; draft.slots = o.slots.slice(0, n); draft.slot = draft.slots[0] || null; box.innerHTML = ''; label(); }
    };
  };
  $('#suggest').onclick = suggest;
  $('#noRack').onclick = () => { draft.slot = null; draft.slots = []; draft.unassigned = true; pick = null; const v = back; back = null; label(); if (v && v !== 'racks') setView(v); };
  $('#choose').onclick = () => {
    if (qtyN() > 1) { if (view !== 'racks') applyView('racks'); label(); toast(`Cliquez sur ${qtyN()} emplacements libres de la cave (recliquez pour retirer).`); const rk = $('#racks'); if (rk && rk.scrollIntoView) rk.scrollIntoView({ block: 'nearest' }); return; }
    back = back || view;
    pick = { label: 'Cliquez sur un emplacement libre pour ranger la bouteille', cb: (r, i, j) => { setSlot(r, i, j); goBack(); }, onEnd: goBack };
    if (view !== 'racks') applyView('racks');
    render();
    const rk = $('#racks'); if (rk && rk.scrollIntoView) rk.scrollIntoView({ block: 'nearest' });
  };
  draft.set = setSlot;
  wireResearch($('#f'), false); wireBarcodeFind($('#f'));
  $('#qty').oninput = () => { $('#qtyHint').hidden = !(parseInt($('#qty').value) > 1); const n = qtyN(); if (draft.slots.length > n) draft.slots.length = n; draft.slot = draft.slots[0] || null; label(); };
  if (target && !at(target.rack, target.row, target.col)) setSlot(target.rack, target.row, target.col);
  target = null;
  $('#cancel').onclick = () => { pendingBarcode = ''; labelBase = null; draft = null; busy = false; pick = null; hl.clear(); render(); $('#panel').innerHTML = '<p class="muted">Annulé. Scannez une autre bouteille.</p>'; };
  $('#panel').querySelectorAll('[data-drink]').forEach(btn => btn.onclick = async () => { await api('/api/bottles/' + btn.dataset.drink, 'PUT', { status: 'drunk' }); toast('Bouteille retirée'); await load(); handleCode(info.barcode); });
  $('#f').onsubmit = async e => {
    e.preventDefault();
    const qty = Math.max(1, Math.min(parseInt($('#qty').value) || 1, 500));
    if (qty > 1 && !draft.unassigned && freeSlots().length < qty) return toast(`Il n'y a que ${freeSlots().length} emplacement(s) libre(s) pour ${qty} bouteilles`);
    if (qty === 1 && !draft.slot && !draft.unassigned) { suggest(); return toast('Choisissez un emplacement (propositions ci-dessous), ou « Sans casier »'); }
    const data = Object.fromEntries(new FormData(e.target));
    if (draft.unassigned) {   // ajout à la base sans casier
      try {
        const made = []; for (let k = 0; k < qty; k++) made.push(await api('/api/bottles', 'POST', { ...data, unassigned: true }));
        pendingBarcode = ''; labelBase = null; draft = null; busy = false; pick = null; hl = new Set(); await load();
        $('#panel').innerHTML = `<h2>${made.length} bouteille(s) ajoutée(s) sans casier</h2><p>${esc(made[0].name)} ${esc(made[0].vintage)}</p><p class="muted">Retrouvez-les dans la vue tableau (filtre « Non affectées à un casier ») pour les ranger.</p>
          <div class="actions"><button class="primary" id="again">Ajouter une autre identique</button></div>`;
        $('#again').onclick = () => showForm(made[0], inCave().filter(x => x.barcode && x.barcode === made[0].barcode));
        offerBarcode(made);
      } catch (err) { toast(err.message); }
      return;
    }
    if (qty > 1) {
      try {
        const chosen = draft.slots.slice(0, qty), made = [];
        for (const sl of chosen) { const nb = await api('/api/bottles', 'POST', { ...data, ...sl }); S.bottles.push(nb); made.push(nb.id); }
        startPlacing(data, qty - made.length, made);
        if (qty - made.length <= 0) await finishPlacing();
        else $('#panel').innerHTML = `<h2>Placement de ${qty} bouteilles</h2><p>${esc(data.name)} ${esc(data.vintage || '')}</p><p class="muted">${made.length ? made.length + ' déjà rangée(s). ' : ''}Cliquez sur les emplacements libres de la cave. « Terminer » arrête le placement, « Placer le reste automatiquement » remplit les premiers emplacements libres.</p>`;
      } catch (err) { toast(err.message); }
      return;
    }
    Object.assign(data, draft.slot);
    try {
      const b = await api('/api/bottles', 'POST', data);
      pendingBarcode = ''; labelBase = null; draft = null; busy = false; pick = null; hl = new Set([b.id]); await load();
      $('#panel').innerHTML = `<h2>Ajoutée</h2><p>${esc(b.name)} ${esc(b.vintage)} → ${loc(b)}</p>
        <div class="actions"><button class="primary" id="again">Ajouter une autre identique</button></div>`;
      $('#again').onclick = () => showForm(b, inCave().filter(x => x.barcode && x.barcode === b.barcode));
      offerBarcode([b]);
    } catch (err) { toast(err.message); }
  };
}

/* ---------- Scanner webcam (ZXing) ---------- */
let reader = null, busy = false, last = { code: '', t: 0 };
const beep = () => { if (CFG().beep === false) return; try { const a = new AudioContext(), o = a.createOscillator(); o.frequency.value = 880; o.connect(a.destination); o.start(); setTimeout(() => { o.stop(); a.close(); }, 120); } catch {} };
function onCode(code) {
  const now = Date.now();
  if (attach) { if (code === last.code && now - last.t < 3000) return; last = { code, t: now }; beep(); attachCode(code); return; }
  if (document.querySelector('#f, #ef, #df, #bf, #lsWork')) {      // fiche en cours de saisie : le scan est suspendu pour ne pas perdre les données
    $('#scanState').textContent = 'Saisie en cours : enregistrez ou annulez la fiche pour reprendre le scan.';
    return;
  }
  if (code === last.code && now - last.t < 4000) return;
  if (busy && $('#f input[name=barcode]')?.value === code) return;   // fiche déjà ouverte pour ce code
  last = { code, t: now };
  labelMode = null; $('#labelSnap').textContent = 'Lire l\'étiquette (caméra)';
  beep();
  $('#scanState').textContent = 'Dernier code lu : ' + code;
  if (draft?.slot) target = draft.slot;      // on garde l'emplacement déjà choisi
  draft = null; busy = false; pick = null;   // un nouveau scan remplace la fiche en cours
  handleCode(code);
}
/* Cadre autour du code détecté (pts = points en pixels de la vidéo) */
let boxTimer = null;
function clearBox() { const c = $('#overlay'); c.getContext('2d').clearRect(0, 0, c.width, c.height); }
function drawBox(pts, text) {
  const v = $('#video'), c = $('#overlay');
  if (!v.videoWidth || !pts || !pts.length) return;
  const W = c.width = c.clientWidth, H = c.height = c.clientHeight;
  const s = Math.max(W / v.videoWidth, H / v.videoHeight);          // object-fit: cover
  const ox = (W - v.videoWidth * s) / 2, oy = (H - v.videoHeight * s) / 2;
  const xs = pts.map(p => p.x * s + ox), ys = pts.map(p => p.y * s + oy);
  let x1 = Math.min(...xs), x2 = Math.max(...xs), y1 = Math.min(...ys), y2 = Math.max(...ys);
  const minH = (x2 - x1) * 0.4;                                       // un code 1D donne parfois une simple ligne
  if (y2 - y1 < minH) { const m = (y1 + y2) / 2; y1 = m - minH / 2; y2 = m + minH / 2; }
  const pad = 10; x1 -= pad; x2 += pad; y1 -= pad; y2 += pad;
  const g = c.getContext('2d');
  g.lineWidth = 4; g.strokeStyle = '#3ddc84'; g.fillStyle = 'rgba(61,220,132,.15)';
  g.beginPath(); g.roundRect(x1, y1, x2 - x1, y2 - y1, 8); g.fill(); g.stroke();
  const t = text || 'Code détecté — ne bougez plus';
  g.font = '600 14px system-ui,sans-serif';
  const tw = g.measureText(t).width + 16, ty = Math.max(0, y1 - 28);
  g.fillStyle = '#3ddc84'; g.fillRect(x1, ty, tw, 24);
  g.fillStyle = '#10201a'; g.fillText(t, x1 + 8, ty + 17);
  clearTimeout(boxTimer); boxTimer = setTimeout(clearBox, 1500);
}

let stream = null, loop = null, camId = '', engine = 'auto', diagTimer = null, detector = null;
try { camId = localStorage.getItem('camId') || ''; engine = localStorage.getItem('engine') || 'auto'; } catch {}
if (!['auto', 'builtin', 'native'].includes(engine)) engine = 'auto';
const diag = { frames: 0, builtin: 0, native: 0, ms: 0, lastError: '', engine: '' };
const grab = document.createElement('canvas'), gctx = grab.getContext('2d', { willReadFrequently: true });
const running = () => { $('#scanState').textContent = 'Caméra active, en attente d\'un code…'; $('#toggleScan').textContent = 'Arrêter la caméra'; };
const camError = e => { reader = null; $('#scanState').textContent = 'Scan impossible : ' + (e.name && e.name !== 'Error' ? e.name + ' — ' : '') + (e.message || 'caméra inaccessible') + '. Autorisez la caméra dans le navigateur, ou choisissez une autre caméra.'; };
let softMode = 'auto';
try { softMode = localStorage.getItem('softContrast') || 'auto'; } catch {}
if (!['auto', 'strong', 'off'].includes(softMode)) softMode = 'auto';
/* Étirement du contraste : ramène la plage de gris réellement utilisée sur 0–255 (utile si l'image est terne, sombre ou voilée) */
function enhance(img) {
  if (softMode === 'off') return;
  const d = img.data, n = d.length / 4, h = new Uint32Array(256), step = 4;
  for (let i = 0, c = 0; i < d.length; i += 4 * step, c++) h[d[i + 1]]++;
  const tot = h.reduce((s, v) => s + v, 0), cut = softMode === 'strong' ? 0.05 : 0.01;
  let acc = 0, lo = 0, hi = 255;
  for (let i = 0; i < 256; i++) { acc += h[i]; if (acc >= tot * cut) { lo = i; break; } }
  acc = 0; for (let i = 255; i >= 0; i--) { acc += h[i]; if (acc >= tot * cut) { hi = i; break; } }
  diag.range = [lo, hi];
  if (hi - lo >= (softMode === 'strong' ? 200 : 170) || hi - lo < 8) return;   // déjà assez contrasté (ou image uniforme)
  const lut = new Uint8ClampedArray(256), s = 255 / (hi - lo);
  for (let i = 0; i < 256; i++) lut[i] = (i - lo) * s;
  for (let i = 0; i < d.length; i += 4) { d[i] = lut[d[i]]; d[i + 1] = lut[d[i + 1]]; d[i + 2] = lut[d[i + 2]]; }
  diag.boosted = (diag.boosted || 0) + 1;
}
const saveSetting = (k, v) => { try { localStorage.setItem(k, v); } catch {} };

function showDiag() {
  const v = $('#video');
  $('#scanDiag').textContent = `Image ${v.videoWidth || 0}×${v.videoHeight || 0} · analyses : ${diag.frames} (${Math.round(diag.ms)} ms)` +
    ` · lecteur intégré : ${diag.builtin} lecture(s)` + (detector ? ` · natif : ${diag.native}` : ' · natif : indisponible') +
    (diag.range ? ` · gris ${diag.range[0]}–${diag.range[1]}${diag.boosted ? ' (contraste renforcé ×' + diag.boosted + ')' : ''}` : '') + (diag.lastError ? ` · erreur : ${diag.lastError}` : '');
}

/* Liste des caméras (les noms n'apparaissent qu'après l'autorisation d'accès) */
async function listCameras() {
  try {
    const devs = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput');
    const sel = $('#camSelect');
    sel.innerHTML = devs.length
      ? devs.map((d, i) => `<option value="${esc(d.deviceId)}">${esc(d.label || 'Caméra ' + (i + 1))}</option>`).join('')
      : '<option value="">Aucune caméra détectée</option>';
    if (camId && devs.some(d => d.deviceId === camId)) sel.value = camId; else camId = sel.value || '';
  } catch {}
}
const videoConstraints = () => ({ ...(camId ? { deviceId: { exact: camId } } : {}), width: { ideal: 1920 }, height: { ideal: 1080 } });

/* Réglages matériels de la caméra (selon ce que le pilote propose) : contraste, luminosité, netteté, exposition, zoom, mise au point, torche */
const TUNE = [['contrast', 'Contraste'], ['brightness', 'Luminosité'], ['sharpness', 'Netteté'], ['exposureCompensation', 'Exposition'], ['zoom', 'Zoom'], ['focusDistance', 'Mise au point']];
const tuneKey = () => 'camTune:' + (camId || 'default');
const loadTune = () => { try { return JSON.parse(localStorage.getItem(tuneKey()) || '{}'); } catch { return {}; } };
const saveTune = t => saveSetting(tuneKey(), JSON.stringify(t));
async function applyTune(track, k, v) {
  const adv = { [k]: v };
  if (k === 'focusDistance') adv.focusMode = 'manual';
  await track.applyConstraints({ advanced: [adv] });
}
async function buildTune(track, remember = true) {
  const box = $('#camCtl'), caps = track.getCapabilities ? track.getCapabilities() : {}, saved = loadTune(), set = track.getSettings();
  const rows = TUNE.filter(([k]) => caps[k] && typeof caps[k].min === 'number' && caps[k].max > caps[k].min);
  // valeurs d'origine de la caméra : mémorisées la première fois qu'on la voit, avant tout réglage de notre part
  try {
    const dk = 'camDefaults:' + (camId || 'default');
    if (remember && !localStorage.getItem(dk) && !Object.keys(saved).length) localStorage.setItem(dk, JSON.stringify(Object.fromEntries(rows.filter(([k]) => set[k] !== undefined).map(([k]) => [k, set[k]]))));
  } catch {}
  let html = rows.map(([k, t]) => `<label class="slide">${t}<input type="range" data-tune="${k}" min="${caps[k].min}" max="${caps[k].max}" step="${caps[k].step || (caps[k].max - caps[k].min) / 100}" value="${saved[k] ?? set[k] ?? (caps[k].min + caps[k].max) / 2}"></label>`).join('');
  if (caps.torch) html += `<label class="inl"><input type="checkbox" data-torch ${saved.torch ? 'checked' : ''}> Lampe de la caméra</label>`;
  if (caps.focusMode && caps.focusMode.includes('continuous')) html += `<label class="inl"><input type="checkbox" data-autofocus ${saved.focusDistance === undefined ? 'checked' : ''}> Mise au point automatique</label>`;
  box.innerHTML = html || 'Cette caméra n\'expose aucun réglage : le contraste logiciel ci-dessus reste actif. Vous pouvez aussi régler l\'image dans les paramètres de votre caméra (application Caméra de Windows) ou ajouter de la lumière.';
  for (const [k] of rows) if (saved[k] !== undefined) try { await applyTune(track, k, +saved[k]); } catch {}
  if (saved.torch) try { await track.applyConstraints({ advanced: [{ torch: true }] }); } catch {}
}
$('#camCtl').addEventListener('input', async e => {
  const track = stream && stream.getVideoTracks()[0]; if (!track) return;
  const k = e.target.dataset.tune; if (!k) return;
  try { await applyTune(track, k, +e.target.value); const t = loadTune(); t[k] = +e.target.value; saveTune(t); const af = $('#camCtl [data-autofocus]'); if (k === 'focusDistance' && af) af.checked = false; } catch (err) { toast('Réglage refusé par la caméra : ' + (err.message || err.name)); }
});
$('#camCtl').addEventListener('change', async e => {
  const track = stream && stream.getVideoTracks()[0]; if (!track) return;
  try {
    if (e.target.dataset.torch !== undefined) { await track.applyConstraints({ advanced: [{ torch: e.target.checked }] }); const t = loadTune(); t.torch = e.target.checked; saveTune(t); }
    if (e.target.dataset.autofocus !== undefined) { await track.applyConstraints({ advanced: [{ focusMode: e.target.checked ? 'continuous' : 'manual' }] }); if (e.target.checked) { const t = loadTune(); delete t.focusDistance; saveTune(t); } }
  } catch (err) { toast('Réglage refusé par la caméra : ' + (err.message || err.name)); }
});
$('#softContrast').value = softMode;
$('#softContrast').onchange = e => { softMode = e.target.value; saveSetting('softContrast', softMode); };
/* Remise à zéro : valeurs d'origine mémorisées si on les a, sinon valeur « neutre » (milieu de la plage ; 0 pour l'exposition ; minimum pour le zoom) */
const neutral = (k, c) => {
  if (k === 'zoom') return c.min;
  if (k === 'exposureCompensation' && c.min <= 0 && c.max >= 0) return 0;
  const st = c.step || 1, mid = (c.min + c.max) / 2;
  return Math.min(c.max, Math.max(c.min, Math.round((mid - c.min) / st) * st + c.min));
};
$('#tuneReset').onclick = async () => {
  try { localStorage.removeItem(tuneKey()); } catch {}
  const track = stream && stream.getVideoTracks()[0];
  if (!track) return toast('Réglages mémorisés effacés (démarrez la caméra pour les remettre à zéro)');
  const caps = track.getCapabilities ? track.getCapabilities() : {};
  let orig = {}; try { orig = JSON.parse(localStorage.getItem('camDefaults:' + (camId || 'default')) || '{}'); } catch {}
  let n = 0, fail = 0;
  for (const [k] of TUNE) {
    const c = caps[k]; if (!c || typeof c.min !== 'number') continue;
    const v = orig[k] !== undefined ? orig[k] : neutral(k, c);
    try { await track.applyConstraints({ advanced: [{ [k]: v }] }); n++; } catch { fail++; }
  }
  for (const adv of [{ focusMode: 'continuous' }, { exposureMode: 'continuous' }, { whiteBalanceMode: 'continuous' }, { torch: false }]) try { await track.applyConstraints({ advanced: [adv] }); } catch {}
  await buildTune(track, false);
  toast(n ? 'Réglages remis par défaut' + (Object.keys(orig).length ? '' : ' (valeurs neutres : l\'origine de la caméra n\'était pas connue)') + (fail ? ` — ${fail} refusé(s) par la caméra` : '') : 'Réglages mémorisés effacés');
};

/* Retient la caméra réellement ouverte, active la mise au point continue si possible, rafraîchit la liste */
async function afterOpen(mediaStream) {
  const track = mediaStream?.getVideoTracks()[0];
  if (track) {
    const id = track.getSettings().deviceId; if (id) camId = id;
    try { if (loadTune().focusDistance === undefined) await track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }); } catch {}
    try { await buildTune(track); } catch {}
  }
  await listCameras();
}

async function makeDetector() {
  try {
    if ('BarcodeDetector' in window && (await BarcodeDetector.getSupportedFormats()).includes('ean_13'))
      return new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] });
  } catch {}
  return null;
}
function halt() {
  clearTimeout(loop); loop = null;
  stream?.getTracks().forEach(t => t.stop()); stream = null;
  reader = null; $('#video').srcObject = null; clearTimeout(boxTimer); clearBox();
}

/* Analyse d'une image (canvas déjà dessiné) : natif si dispo, puis lecteur intégré */
async function decodeCanvas(c, deep, img) {
  if (softMode !== 'off') { img = img || c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height); enhance(img); c.getContext('2d').putImageData(img, 0, 0); }
  if (detector && engine !== 'builtin') {
    try { const r = await detector.detect(c); if (r[0]) { diag.native++; const b = r[0].boundingBox; return { code: r[0].rawValue, pts: r[0].cornerPoints?.length ? r[0].cornerPoints : [{ x: b.x, y: b.y }, { x: b.x + b.width, y: b.y + b.height }] }; } }
    catch (e) { diag.lastError = e.name || e.message; }
  }
  if (engine !== 'native') {
    const r = BarcodeScan.scan(img || c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height), { deep });
    if (r) { diag.builtin++; return r; }
  }
  return null;
}

async function startScan() {
  if (!navigator.mediaDevices || !window.isSecureContext) {
    $('#scanState').textContent = 'Caméra indisponible sur cette adresse.';
    $('#scanDiag').textContent = 'Le navigateur n\'autorise la caméra qu\'en HTTPS (ou sur localhost). Utilisez « Analyser une photo… » (elle ouvre l\'appareil photo du téléphone) ou passez l\'appli en HTTPS : voir le fichier docs/LISEZMOI.txt.';
    return;
  }
  $('#scanState').textContent = 'Démarrage de la caméra…';
  Object.assign(diag, { frames: 0, builtin: 0, native: 0, ms: 0, lastError: '', range: null, boosted: 0 });
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: videoConstraints() });
    const v = $('#video'); v.srcObject = stream; await v.play();
    await afterOpen(stream);
    detector = engine === 'builtin' ? null : await makeDetector();
    reader = { running: true };
    const tick = async () => {
      if (!stream) return;
      const t0 = performance.now();
      try {
        if (v.readyState >= 2 && v.videoWidth) {
          grab.width = v.videoWidth; grab.height = v.videoHeight; gctx.drawImage(v, 0, 0);
          const img = gctx.getImageData(0, 0, grab.width, grab.height);
          const hit = await decodeCanvas(grab, false, img);
          diag.frames++;
          if (hit) { drawBox(hit.pts); onCode(hit.code); }
          else if (labelBusy && labelBusy.box) drawBox(boxPts(labelBusy.box), 'Analyse de l\'étiquette…');
          else labelFrame(img, grab.width, grab.height);
        }
      } catch (e) { diag.lastError = e.name || e.message; }
      diag.ms = performance.now() - t0;
      loop = setTimeout(tick, 40);
    };
    tick(); running();
    clearInterval(diagTimer); diagTimer = setInterval(showDiag, 500); showDiag();
  } catch (e) {
    halt();
    if (e.name === 'OverconstrainedError' && camId) { camId = ''; saveSetting('camId', ''); return startScan(); }   // caméra mémorisée absente
    camError(e);
  }
}
function stopScan() {
  halt(); clearInterval(diagTimer); diagTimer = null; labelMode = null; labelBusy = null; $('#labelSnap').textContent = 'Lire l\'étiquette (caméra)';
  $('#scanState').textContent = ''; $('#scanDiag').textContent = ''; $('#toggleScan').textContent = 'Démarrer la caméra';
}

/* Analyse approfondie d'une image fixe : capture de la caméra en haute résolution, ou photo choisie */
async function analyzeBitmap(bmp, label) {
  const MAX = 2400, k = Math.min(1, MAX / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d', { willReadFrequently: true }).drawImage(bmp, 0, 0, c.width, c.height);
  $('#panel').innerHTML = `<p class="muted">Analyse approfondie de ${esc(label)} (${bmp.width}×${bmp.height})…</p>`;
  await new Promise(r => setTimeout(r, 40));
  if (!detector && engine !== 'builtin') detector = await makeDetector();
  const hit = await decodeCanvas(c, true);
  if (hit) { last = { code: '', t: 0 }; onCode(hit.code); return; }
  $('#panel').innerHTML = `<h2>Aucun code-barres lu</h2>
    <p class="muted">Image analysée (${bmp.width}×${bmp.height}) : vérifiez qu'elle est nette et que le code-barres est entier.</p>
    <img alt="Image analysée" style="width:100%;border-radius:8px" src="${c.toDataURL('image/jpeg', 0.8)}">`;
  popup('warn', 'Aucun code-barres lisible dans cette image', ['Rapprochez la bouteille jusqu\'à ce que le code remplisse environ la moitié de la largeur de l\'image.', 'Évitez les reflets sur le verre et éclairez de face.', 'Si l\'image est floue, éloignez un peu la bouteille : la plupart des webcams ne font pas la mise au point de très près.']);
}
async function captureStill(hires = true) {   // photo haute résolution de la caméra, ou image vidéo (identique à ce que montre le cadre vert)
  let bmp = null;
  try { if (hires && 'ImageCapture' in window) bmp = await createImageBitmap(await new ImageCapture(stream.getVideoTracks()[0]).takePhoto()); } catch {}
  if (!bmp) { const v = $('#video'); grab.width = v.videoWidth; grab.height = v.videoHeight; gctx.drawImage(v, 0, 0); bmp = await createImageBitmap(grab); }
  return bmp;
}
$('#snap').onclick = async () => {
  if (!stream) return toast('Démarrez d\'abord la caméra');
  analyzeBitmap(await captureStill(), 'l\'image de la caméra');
};
$('#photo').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { analyzeBitmap(await createImageBitmap(f), 'la photo'); } catch (err) { toast('Image illisible : ' + err.message); }
};
