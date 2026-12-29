/* © 2026 Aymeric Barthaux-Pavlin. Licence AGPL-3.0. */
/* Lecture de l'étiquette : détection, OCR ou IA, recherche en ligne. Script classique : partage les variables globales avec les autres fichiers app-*.js (ordre de chargement : voir index.html). */
/* ---------- Lecture de l'étiquette : détection, prétraitement, OCR (ou IA), puis recherche en ligne ---------- */
let caps = { vision: false };
api('/api/capabilities').then(c => { caps = c; }).catch(() => {});
let labelMode = null, labelBusy = null, ocrWorker = null, ocrState = () => {};
const LABEL_STABLE = 6;        // nombre d'images consécutives où l'étiquette doit rester immobile
const loadScript = src => new Promise((ok, ko) => {
  const el = document.createElement('script'); el.src = src; el.onload = ok;
  el.onerror = () => ko(new Error('Impossible de charger le lecteur de texte (connexion internet requise).')); document.head.appendChild(el);
});
const boxIou = (a, b) => {
  const x1 = Math.max(a.x, b.x), y1 = Math.max(a.y, b.y), x2 = Math.min(a.x + a.w, b.x + b.w), y2 = Math.min(a.y + a.h, b.y + b.h);
  const i = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
  return i / (a.w * a.h + b.w * b.h - i);
};
const padBox = (r, p, W, H) => {
  const mx = r.w * p, my = r.h * p, x = Math.max(0, r.x - mx), y = Math.max(0, r.y - my);
  return { x, y, w: Math.min(W - x, r.w + 2 * mx), h: Math.min(H - y, r.h + 2 * my) };
};
const boxPts = b => [{ x: b.x, y: b.y }, { x: b.x + b.w, y: b.y + b.h }];
const letters = s => (String(s).match(/[A-Za-zÀ-ÿ]/g) || []).length;

function fullCanvas(bmp, max) {
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d', { willReadFrequently: true }).drawImage(bmp, 0, 0, c.width, c.height); return c;
}
async function getWorker() {
  if (!window.Tesseract) await loadScript('vendor/tesseract/tesseract.min.js');   // moteur embarqué : aucune requête vers l'extérieur
  if (!ocrWorker) ocrWorker = Tesseract.createWorker('fra+eng', 1, { workerPath: 'vendor/tesseract/worker.min.js', corePath: 'vendor/tesseract/core', langPath: 'vendor/tesseract/lang', workerBlobURL: false, logger: m => ocrState(m) });
  try { return await ocrWorker; } catch (e) { ocrWorker = null; throw e; }
}
/* deux lectures (bloc de texte, puis texte épars) : on garde celle qui contient le plus de vrais mots */
async function ocrBest(c, setState, tag = '', deadline = 0) {
  const w = await getWorker();
  let pass = 1, best = null;
  ocrState = m => setState(m.status === 'recognizing text' ? `Lecture du texte${tag} (passe ${pass}/2)… ${Math.round(m.progress * 100)} %` : 'Préparation du lecteur de texte (la première fois, quelques secondes)…');
  for (const psm of ['6', '11']) {
    if (pass > 1 && deadline && Date.now() > deadline) break;
    await w.setParameters({ tessedit_pageseg_mode: psm });
    const { data } = await w.recognize(c);
    let score = 0;
    for (const x of data.words || []) { const n = letters(x.text); if (x.confidence >= 65 && n >= 3) score += n; }
    // texte reconstruit ligne par ligne, sans les mots à faible confiance ; on garde la hauteur des lettres (le gros texte pèse plus)
    const lines = [];
    for (const l of data.lines || []) {
      const ws = (l.words || []).filter(x => { const n = letters(x.text); return n >= 3 ? (x.confidence >= 15 || n >= 5) : x.confidence >= 70; });
      if (!ws.length) continue;
      const hs = ws.map(x => x.bbox ? x.bbox.y1 - x.bbox.y0 : 0).filter(Boolean).sort((p, q) => p - q);
      lines.push({ text: ws.map(x => x.text).join(' '), h: hs.length ? hs[hs.length >> 1] : 0 });
    }
    const text = lines.length ? lines.map(l => l.text).join('\n') : (data.text || '');
    if (!best || score > best.score) best = { text, score, lines };
    pass++;
  }
  return best;
}

async function readLabel(bmp) {
  { const f0 = $('#f'); if (f0) labelBase = { ...(labelBase || {}), ...Object.fromEntries(new FormData(f0)) }; }   // ce qui est déjà saisi ou identifié est conservé
  const src = fullCanvas(bmp, 2400), W = src.width, H = src.height;
  const state = t => { const el = $('#ocrState'); if (el) el.textContent = t; };
  // 1. détection de l'étiquette
  const img = src.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H);
  const det = LabelFind.find(LabelFind.toGrayF(img.data, W, H), W, H);
  const box = det.ok ? padBox(det, 0.08, W, H) : { x: 0, y: 0, w: W, h: H };
  // aperçu avec carré vert
  const pv = document.createElement('canvas'), k = Math.min(1, 900 / W); pv.width = Math.round(W * k); pv.height = Math.round(H * k);
  const px = pv.getContext('2d'); px.drawImage(src, 0, 0, pv.width, pv.height);
  if (det.ok) { const sh = det.paper || box; px.lineWidth = 4; px.strokeStyle = '#3ddc84'; px.fillStyle = 'rgba(61,220,132,.12)'; px.beginPath(); px.roundRect(sh.x * k, sh.y * k, sh.w * k, sh.h * k, 8); px.fill(); px.stroke(); }
  const preview = pv.toDataURL('image/jpeg', 0.75);
  $('#panel').innerHTML = `<h2>Lecture de l'étiquette…</h2>
    <p class="muted">${det.ok ? 'Étiquette repérée (carré vert).' : 'Aucune étiquette nettement repérée : l\'image entière est analysée.'}</p>
    <p id="ocrState" class="muted">Préparation…</p><img alt="Image analysée" style="width:100%;border-radius:8px" src="${preview}">`;
  await new Promise(r => setTimeout(r, 30));
  // 2. lecture : IA si disponible, sinon OCR sur l'image préparée
  let fields = null, text = '', how = '';
  if (caps.vision) {
    try {
      state('Lecture par l\'IA…');
      const crop = document.createElement('canvas'), ck = Math.min(1, 1600 / Math.max(box.w, box.h)); crop.width = Math.round(box.w * ck); crop.height = Math.round(box.h * ck);
      crop.getContext('2d').drawImage(src, box.x, box.y, box.w, box.h, 0, 0, crop.width, crop.height);
      fields = await api('/api/label/vision', 'POST', { image: crop.toDataURL('image/jpeg', 0.88) }); how = 'IA (Claude)';
    } catch (e) { toast('Lecture par IA impossible (' + e.message + ') : passage à l\'OCR'); }
  }
  let search = null;
  if (!fields) {
    // on insiste (autres zones, résolutions, polarités) jusqu'à obtenir une fiche cohérente, dans la limite du temps imparti
    const LIMIT = 90000, COH = 3.25, T0 = Date.now(), deadline = T0 + LIMIT;
    const full = det.ok ? [{ b: null, tag: ' (image entière)' }] : [];
    const attempts = [{ b: box, o: {} }, ...full.map(f => ({ b: null, o: {} })), { b: box, o: { width: 1700 } }, { b: null, o: { width: 1700, flip: true } }, { b: box, o: { flip: true } }];
    let bestA = null;
    try {
      for (let n = 0; n < attempts.length; n++) {
        if (n > 0 && Date.now() > deadline) break;
        const at = attempts[n], tag = n ? ` (essai ${n + 1}/${attempts.length})` : '';
        state(n ? `Résultat peu cohérent : nouvel essai ${n + 1}/${attempts.length}…` : 'Préparation de l\'image…');
        await new Promise(r => setTimeout(r, 20));
        const r = await ocrBest(LabelFind.prepare(src, at.b, undefined, at.o), state, tag, deadline);
        const f = LabelParse.parse(r.lines.length ? r.lines : r.text), sc = LabelParse.score(f);
        if (!bestA || sc > bestA.sc) bestA = { r, f, sc, s: null };
        if (sc >= COH) break;
        if (sc >= 2 && f.queries && f.queries.length) {       // lecture plausible : une correspondance en ligne vaut confirmation
          try { state('Vérification en ligne…'); const s = await api('/api/label/search', 'POST', { queries: f.queries }); if (s.results && s.results.length) { bestA = { r, f, sc: sc + 10, s }; break; } } catch {}
        }
      }
    } catch (e) { $('#panel').innerHTML = '<p class="muted">Lecture impossible.</p>'; labelBusy = null; return popup('error', 'Lecture de l\'étiquette impossible', [e.message]); }
    text = bestA.r.text; fields = bestA.f; search = bestA.s; how = 'OCR';
  }
  labelBusy = null;
  fields.queries = fields.queries && fields.queries.length ? fields.queries
    : [[fields.producer || fields.name, fields.vintage], [fields.producer || fields.name, fields.name !== fields.producer ? fields.name : '']].map(a => a.filter(Boolean).join(' ')).filter(Boolean);
  // 3. recherche en ligne
  state('Recherche en ligne…');
  if (!search) search = { results: [], diag: [] };
  if (!search.results.length && fields.queries.length) { try { search = await api('/api/label/search', 'POST', { queries: fields.queries }); } catch (e) { search.diag.push(e.message); } }
  labelResult = { fields, text, how, search, preview };
  labelStep();
}
/* Ressemblances entre la lecture de l'étiquette et les vins déjà connus (cave + base locale) */
const normTok = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(t => t.length >= 3 && !/^(domaine|chateau|clos|cave|les|des|the|pour|vin|vins|rouge|blanc|rose|cuvee|grand|reserve)$/.test(t));
const lev = (x, y) => { const d = Array.from({ length: x.length + 1 }, (_, i) => [i]); for (let j = 1; j <= y.length; j++) d[0][j] = j; for (let i = 1; i <= x.length; i++) for (let j = 1; j <= y.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1)); return d[x.length][y.length]; };
const sameTok = (x, y) => x === y || (Math.min(x.length, y.length) >= 5 && lev(x, y) <= 1);
function similarity(f, w) {
  const A = [...new Set([...normTok(f.producer), ...normTok(f.name)])], B = [...new Set([...normTok(w.producer), ...normTok(w.name)])];
  if (!A.length || !B.length) return 0;
  if (f.vintage && w.vintage && String(f.vintage) !== String(w.vintage)) return 0;
  const common = A.filter(x => B.some(y => sameTok(x, y))).length;
  return common / Math.min(A.length, B.length) * (common >= 2 || Math.min(A.length, B.length) === 1 ? 1 : 0.6);
}
async function findSimilar(f) {
  const groups = new Map();
  for (const b of inCave()) { const k = [b.name, b.producer, b.vintage, b.color].join('|').toLowerCase(); (groups.get(k) || groups.set(k, []).get(k)).push(b); }
  const out = [];
  for (const g of groups.values()) { const s = similarity(f, g[0]); if (s >= 0.6) out.push({ s, info: g[0], ex: g }); }
  let cat = []; try { cat = await api('/api/catalog'); } catch {}
  for (const e of cat) { if (out.some(o => o.ex.some(b => b.barcode === e.code))) continue; const s = similarity(f, e); if (s >= 0.6) out.push({ s, info: { ...e, barcode: e.code }, ex: [] }); }
  return out.sort((x, y) => y.s - x.s).slice(0, 3);
}

/* Étape intermédiaire : données détectées → rescanner ou travailler dessus */
async function labelStep() {
  const { fields, text, how, search, preview } = labelResult;
  busy = true;
  const similar = await findSimilar(fields);
  const rows = [['Nom', fields.name], ['Producteur', fields.producer], ['Millésime', fields.vintage], ['Couleur', cap(fields.color || '')], ['Appellation', fields.appellation], ['Région', fields.region], ['Cépage', fields.grape], ['Pays', fields.country], ['Contenance', fields.volume], ['Alcool', fields.alcohol]].filter(r => r[1]);
  const q = (search.tried && search.tried[0]) || fields.queries[0] || '';
  $('#panel').innerHTML = `<h2>Étiquette lue</h2><p class="muted">Lecture par ${esc(how)}. Les erreurs de lecture sont fréquentes.</p>
    ${rows.length ? `<dl class="details">${rows.map(r => `<dt>${r[0]}</dt><dd>${esc(r[1])}</dd>`).join('')}</dl>` : '<p>Peu de texte reconnu : mieux vaut rescanner (étiquette nette, de face, bien éclairée).</p>'}
    ${search.results.length ? `<div class="notice"><strong>${search.results.length} correspondance(s) en ligne</strong><ul>${search.results.map((r, i) => `<li><span>${esc(r.name)} ${esc(r.vintage)}<br><small>${esc(r.producer)}</small></span><button data-cand="${i}">Utiliser</button></li>`).join('')}</ul></div>` : `<p class="muted">Rien trouvé en ligne pour « ${esc(q)} ».</p>`}
    ${similar.length ? `<div class="notice"><strong>Cette bouteille ressemble à un vin déjà connu. Est-ce le même ?</strong><ul>${similar.map((s, i) => `<li><span>${esc(s.info.name)} ${esc(s.info.vintage || '')}<br><small>${esc(s.info.producer || '')} · ${s.ex.length ? s.ex.length + ' en cave' : 'base locale, pas en cave'}</small></span><button data-sim="${i}">Oui, c'est lui</button></li>`).join('')}</ul></div>` : ''}
    <div class="actions"><button class="primary" id="lsWork">Travailler sur ces données</button><button id="lsAgain">Rescanner l'étiquette</button><button id="lsCancel">Annuler</button></div>
    ${preview ? `<details><summary>Image analysée</summary><img alt="Image analysée" style="width:100%;border-radius:8px;margin-top:6px" src="${preview}"></details>` : ''}
    ${text ? `<details><summary>Texte lu sur l'étiquette</summary><pre class="ocr">${esc(text)}</pre></details>` : ''}`;
  const work = () => renderLabelResult(null, false), again = () => { busy = false; labelSnap(); };
  $('#lsWork').onclick = work; $('#lsAgain').onclick = again;
  $('#lsCancel').onclick = () => { pendingBarcode = ''; labelBase = null; busy = false; $('#panel').innerHTML = '<p class="muted">Annulé. Scannez une autre bouteille.</p>'; };
  $('#panel').querySelectorAll('[data-cand]').forEach(b => b.onclick = () => renderLabelResult(search.results[+b.dataset.cand]));
  const same = s => { busy = false; knownChoice('Étiquette reconnue : ' + s.info.name, s.info, s.ex); };
  $('#panel').querySelectorAll('[data-sim]').forEach(b => b.onclick = () => same(similar[+b.dataset.sim]));
  const got = rows.slice(0, 3).map(r => r[0] + ' : ' + r[1]).join(' · ') || 'Peu de texte reconnu.';
  popup(rows.length ? 'ok' : 'warn', 'Étiquette lue (' + how + ')', [got, ...(similar.length ? [`Elle ressemble à : ${similar[0].info.name} ${similar[0].info.vintage || ''} (${similar[0].ex.length ? similar[0].ex.length + ' en cave' : 'base locale'}).`] : []), 'Rescanner l\'étiquette, ou travailler sur ces données (compléter à la main, recherche en ligne ou IA) ?'],
    [...(similar.length ? [{ label: `C'est « ${similar[0].info.name} »`, fn: () => same(similar[0]) }] : []), { label: 'Travailler sur ces données', fn: work }, { label: 'Rescanner', fn: again }]);
}
function renderLabelResult(chosen, announce) {
  const { fields, text, how, search, preview } = labelResult, keys = ['name', 'producer', 'vintage', 'color', 'appellation', 'region', 'grape', 'country', 'volume', 'alcohol', 'notes', 'image'];
  const base = labelBase || {};      // fiche déjà identifiée (code-barres) : ses champs remplis sont conservés, l'étiquette ne comble que les vides
  const info = { ...base, barcode: pendingBarcode || base.barcode || (chosen && chosen.barcode) || '', found: true, sources: [...(base.sources || []), how] };
  for (const k of keys) info[k] = (base[k] !== undefined && base[k] !== '' && base[k] !== null ? base[k] : (chosen && chosen[k]) || fields[k] || '');
  info.title = labelBase ? 'Fiche complétée par l\'étiquette' : chosen ? 'Fiche trouvée en ligne' : 'Étiquette lue : vérifiez la fiche';
  info.subtitle = labelBase ? 'Les informations déjà connues sont conservées ; seuls les champs vides sont remplis par l\'étiquette.' : chosen ? `Données d'Open Food Facts, étiquette lue par ${how}.` : `Lecture par ${how}. Les erreurs de lecture sont fréquentes : corrigez les champs.`;
  const q = (search.tried && search.tried[0]) || fields.queries[0] || '';
  const list = search.results.length
    ? `<strong>${search.results.length} correspondance(s) en ligne</strong><ul>${search.results.map((r, i) => `<li><span>${esc(r.name)} ${esc(r.vintage)}<br><small>${esc(r.producer)}</small></span><button data-cand="${i}">Utiliser</button></li>`).join('')}</ul>`
    : `<strong>Rien trouvé en ligne pour « ${esc(q)} ».</strong> Vérifiez la fiche ci-dessous.${(search.diag || []).map(d => `<br><small>${esc(d)}</small>`).join('')}`;
  const extra = `<div class="notice">${list}</div>`
    + (preview ? `<details><summary>Image analysée</summary><img alt="Image analysée" style="width:100%;border-radius:8px;margin-top:6px" src="${preview}"></details>` : '')
    + (text ? `<details><summary>Texte lu sur l'étiquette</summary><pre class="ocr">${esc(text)}</pre></details>` : '');
  if (draft?.slot) target = draft.slot;     // garde l'emplacement déjà choisi
  showForm(info, [], extra);
  $('#panel').querySelectorAll('[data-cand]').forEach(b => b.onclick = () => renderLabelResult(search.results[+b.dataset.cand]));
  if (announce) popup(search.results.length ? 'ok' : 'warn', 'Étiquette lue (' + how + ')', [
    [fields.name && 'Nom : ' + fields.name, fields.producer && 'Producteur : ' + fields.producer, fields.vintage && 'Millésime : ' + fields.vintage].filter(Boolean).join(' · ') || 'Peu de texte reconnu : vérifiez que l\'étiquette est nette, bien éclairée et de face.',
    search.results.length ? search.results.length + ' correspondance(s) trouvée(s) en ligne : choisissez la bonne dans le panneau, ou corrigez la fiche.' : 'Rien trouvé en ligne : complétez la fiche à la main (les liens Vivino et Google peuvent aider).'
  ]);
}

/* Mode étiquette en direct : carré vert autour de l'étiquette, lecture automatique quand elle ne bouge plus */
function labelFrame(img, W, H) {            // appelé à chaque image de la caméra quand le mode est actif
  if (!labelMode || labelBusy) return;
  const r = LabelFind.find(LabelFind.toGrayF(img.data, W, H), W, H);
  if (!r.ok) { labelMode.stable = 0; labelMode.last = null; $('#scanState').textContent = 'Cherchez l\'étiquette : cadrez-la de face, bien éclairée.'; return; }
  const box = r.paper || padBox(r, 0.08, W, H);        // carré = bord du papier de l'étiquette si on le trouve
  labelMode.stable = labelMode.last && boxIou(box, labelMode.last) > 0.7 ? labelMode.stable + 1 : 1;
  labelMode.last = box;
  drawBox(boxPts(box), `Étiquette détectée — ne bougez plus (${Math.min(labelMode.stable, LABEL_STABLE)}/${LABEL_STABLE})`);
  $('#scanState').textContent = 'Étiquette détectée : ne bougez plus…';
  if (labelMode.stable >= LABEL_STABLE) labelRead();
}
async function labelRead() {
  if (!stream || labelBusy) return;
  labelBusy = { box: labelMode?.last || null };
  labelMode = null; $('#labelSnap').textContent = 'Lire l\'étiquette (caméra)';
  $('#scanState').textContent = 'Analyse de l\'étiquette…';
  try { readLabel(await captureStill(false)); } catch (e) { labelBusy = null; toast('Capture impossible : ' + e.message); }
}
const labelSnap = async () => {
  if (!stream) await startScan();
  if (!stream) return;
  if (labelMode) return labelRead();                                  // 2e clic : lire tout de suite
  labelMode = { stable: 0, last: null }; $('#labelSnap').textContent = 'Lire maintenant';
  $('#scanState').textContent = 'Cadrez l\'étiquette de face : le carré vert apparaît, puis ne bougez plus.';
};
$('#labelSnap').onclick = labelSnap;
$('#labelPhoto').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { readLabel(await createImageBitmap(f)); } catch (err) { toast('Image illisible : ' + err.message); }
};
/* Édition directe : la fiche est déjà affichée dans le panneau, on la rend modifiable tout de suite (sans lire l'étiquette) */
const EDIT_ACTION = { label: 'Modifier la fiche', fn: () => { const f = $('#f'); if (!f) return; const n = f.querySelector('[name=name]'); (n || f).scrollIntoView({ block: 'center', behavior: 'smooth' }); if (n) n.focus(); toast('Complétez ou corrigez la fiche, puis enregistrez.'); } };
const LABEL_ACTIONS = [{ label: 'Lire l\'étiquette (caméra)', fn: () => labelSnap() }, { label: 'Étiquette : choisir une photo', fn: () => $('#labelPhoto').click() }];

$('#toggleScan').onclick = () => reader ? stopScan() : startScan();
$('#camSelect').onchange = e => { camId = e.target.value; saveSetting('camId', camId); if (reader) { stopScan(); startScan(); } };
$('#engineSelect').value = engine;
$('#engineSelect').onchange = e => { engine = e.target.value; saveSetting('engine', engine); if (reader) { stopScan(); startScan(); } };
listCameras();
$('#manualGo').onclick = () => { handleCode($('#manual').value); $('#manual').value = ''; };
$('#manual').addEventListener('keydown', e => { if (e.key === 'Enter') $('#manualGo').click(); });
$('#noCode').onclick = () => showForm({});
