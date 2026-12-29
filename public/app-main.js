/* © 2026 Aymeric Barthaux-Pavlin. Licence AGPL-3.0. */
/* Version, recherche de code-barres, catalogue local, couleurs des casiers, démarrage. Script classique : partage les variables globales avec les autres fichiers app-*.js (ordre de chargement : voir index.html). */
/* Les formulaires marqués data-nosubmit ne rechargent jamais la page (pas de gestionnaire en ligne : la CSP les interdit) */
document.addEventListener('submit', e => { if (e.target.matches('form[data-nosubmit]')) e.preventDefault(); });
/* ---------- Version : dates de modification des fichiers ---------- */
const PAGE_LOADED = Date.now();
const fmt = ms => new Date(ms).toLocaleString((window.LOCALE || 'fr-FR'), { dateStyle: 'short', timeStyle: 'medium' });
async function showVersion() {
  const el = $('#version');
  try {
    const v = await api('/api/version');
    const entries = Object.entries(v.files);
    const newest = entries.reduce((a, b) => (b[1] > a[1] ? b : a));
    const serverStale = v.files['server.js'] > v.started;
    const pageStale = entries.some(([f, t]) => f.startsWith('public/') && t > PAGE_LOADED);
    const status = serverStale ? `<span class="warn">server.js a changé depuis le démarrage : arrêtez le serveur (Ctrl + C) et relancez <code>node server.js</code>.</span>`
      : pageStale ? `<span class="warn">Des fichiers de la page ont changé : rechargez avec Ctrl + F5.</span>`
      : `<span class="ok">À jour</span>`;
    window.__ver = { v, newest, entries, status };
    el.innerHTML = `${status} · <span>Version</span> <strong>${esc(v.version || '')}</strong> · Dernière mise à jour : <strong>${fmt(newest[1])}</strong>`;
    if (window.verRefresh) window.verRefresh();
  } catch { el.textContent = 'Version : serveur injoignable (ou ancien serveur : relancez node server.js).'; }
}
/* Configuration > Version et fichiers : le détail qui était avant dans le pied de page */
window.verLoad = async () => { const box = $('#verBox'); if (!window.__ver) await showVersion(); window.verRefresh(); };
window.verRefresh = () => {
  const box = $('#verBox'), W = window.__ver; if (!box || !W) return;
  box.className = ''; box.innerHTML = `<p class="verNum"><b>Domo<span class="cvV">Cave</span></b> version <b>${esc(W.v.version || '')}</b></p><div class="updBox"><button type="button" id="updBtn">Vérifier les mises à jour</button> <span id="updRes" class="muted" role="status" aria-live="polite"></span><p class="muted"><small>Interroge le dépôt GitHub de DomoCave, à votre demande seulement. GitHub voit l\'adresse IP du serveur ; aucune donnée de votre cave n\'est envoyée.</small></p></div><p class="muted apropos">DomoCave est né du mélange de mes passions : le vin, la domotique et les bons repas en famille ou entre amis. Je le développe à mes heures perdues. Je l\'ai d\'abord conçu pour gérer ma propre cave, en lien avec mon système domotique. Après quelques bons repas, présentations et sollicitations, j\'ai décidé de le partager gratuitement.<br>Si vous aimez cet outil et qu\'il vous est utile, j\'en suis ravi ! Un don est toujours le bienvenu, mais bien sûr jamais obligatoire.<br>Bonnes dégustations à tous<br>DomoCave est un logiciel libre, distribué sous licence GNU AGPL-3.0 : vous pouvez l\'utiliser, l\'étudier, le modifier et le partager, à condition que toute version modifiée proposée à d\'autres utilisateurs reste sous la même licence, code source compris.</p><p class="donP">DomoCave est gratuit. S'il vous est utile, vous pouvez soutenir son développement par un don libre : <a class="donA" href="${window.DON_URL || 'https://paypal.me/ThankYouCaVino'}" target="_blank" rel="noopener noreferrer">♥ Soutenir DomoCave (PayPal)</a></p><p>${W.status}</p><dl class="details"><dt>Dernière modification</dt><dd>${fmt(W.newest[1])} (${esc(W.newest[0])})</dd><dt>Serveur démarré</dt><dd>${fmt(W.v.started)}</dd><dt>Page chargée</dt><dd>${fmt(PAGE_LOADED)}</dd></dl>
    <p><b>Fichiers</b></p><table class="verT"><tbody>${W.entries.sort((x, y) => y[1] - x[1]).map(([f, t]) => `<tr><td>${esc(f)}</td><td>${fmt(t)}</td></tr>`).join('')}</tbody></table>`;
};
/* Vérification de mise à jour (dépôt GitHub), à la demande */
document.addEventListener('click', async e => {
  const b = e.target.closest && e.target.closest('#updBtn'); if (!b) return;
  const out = $('#updRes'); b.disabled = true; out.className = 'muted'; out.textContent = 'Vérification…';
  try {
    const r = await api('/api/update-check?force=1');
    if (r.error) { out.className = 'warn'; out.textContent = r.error; }
    else if (r.none) { out.className = 'muted'; out.innerHTML = 'Aucune version publiée sur GitHub pour l\'instant. <a href="' + esc(r.url) + '" target="_blank" rel="noopener">Voir le dépôt</a>'; }
    else if (r.newer) {
      out.className = 'warn'; out.innerHTML = '<b>Nouvelle version disponible :</b> <b>' + esc(r.latest) + '</b> <span>(version installée : <span>' + esc(r.current) + '</span>)</span> <a href="' + esc(r.url) + '" target="_blank" rel="noopener">Voir les nouveautés et télécharger</a>' + (r.notes ? '<pre class="updNotes">' + esc(r.notes) + '</pre>' : '');
    } else { out.className = 'ok'; out.innerHTML = 'Vous avez la dernière version <span>(' + esc(r.current) + ')</span>'; }
  } catch (err) { out.className = 'warn'; out.innerHTML = '<span>Vérification impossible.</span> <span>' + esc(err && err.message ? err.message : 'serveur injoignable') + '</span>'; }
  b.disabled = false;
});
showVersion(); setInterval(showVersion, 10000);

/* Lien direct vers une fiche : /#bottle=<id> (utilisé par le widget Jeedom) */
function openFromHash() {
  const sl = /^#slot=([^,]+),(\d+),(\d+)$/.exec(location.hash);   // emplacement vide : prêt à ajouter une bouteille
  if (sl) {
    const rid = decodeURIComponent(sl[1]), i = +sl[2], j = +sl[3], rk = S && S.racks.find(x => x.id === rid);
    if (!rk) { toast('Casier introuvable.'); return; }
    if (S.bottles.some(b => b.status === 'in' && b.rack === rid && b.row === i && b.col === j)) { toast('Cet emplacement vient d\'être occupé.'); return; }
    if (view !== 'racks') { applyView('racks'); render(); }
    selectSlot(rid, i, j); return;
  }
  const m = /^#bottle=(.+)$/.exec(location.hash); if (!m) return;
  const b = S && S.bottles.find(x => String(x.id) === decodeURIComponent(m[1]));
  if (!b) { toast('Fiche introuvable : la bouteille a peut-être été retirée.'); return; }
  if (b.status !== 'in' && view === 'racks') applyView('table');
  else if (view !== 'racks') { applyView('racks'); render(); }
  showBottle(b);
  setTimeout(() => { const el = document.querySelector('.slot.hl, .hl'); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' }); }, 50);
}
window.addEventListener('hashchange', openFromHash);
load().then(openFromHash);
/* Plusieurs appareils : la cave se met à jour toute seule quand quelqu'un d'autre la modifie (sauf pendant une saisie ou un glisser-déposer) */
setInterval(async () => {
  if (document.hidden || busy || pick || multi || dragId || dragRack || $('#resultDialog').open) return;
  try { const j = await api('/api/state'), raw = JSON.stringify(j); if (raw !== lastRaw) { S = j; lastRaw = raw; render(); } } catch {}
}, 8000);



/* ---------- Recherche d'un code-barres (ajout sans code, modification) ---------- */
function wireBarcodeFind(form) {
  const inp = form && form.querySelector('input[name=barcode]'); if (!inp || form.querySelector('.bcfind')) return;
  const box = document.createElement('div'); box.className = 'bcfind';
  box.innerHTML = '<button type="button" class="bcgo">Rechercher le code-barres</button> <button type="button" class="bcscan">Scanner le code-barres</button> <label class="btnlike bcpho" hidden>Photo du code…<input type="file" accept="image/*" capture="environment" hidden></label> <a class="bcweb" target="_blank" rel="noopener" hidden>Chercher sur le web</a><div class="bcres muted" role="status"></div>';
  const host = inp.closest('.two') || inp.closest('label'); host.after(box);
  const res = box.querySelector('.bcres'), web = box.querySelector('.bcweb'), val = n => (form.elements[n]?.value || '').trim();
  const use = c => { inp.value = c.barcode; inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true })); res.textContent = 'Code ' + c.barcode + ' repris dans la fiche (pensez à enregistrer).'; toast('Code-barres repris'); };
  /* scan du code-barres directement depuis la fiche (caméra dédiée, ou photo si la caméra est indisponible) */
  const sb = box.querySelector('.bcscan'), pho = box.querySelector('.bcpho'); let cam = null, cs = null;
  const sync = () => { sb.hidden = !!inp.value.trim() && !cam; };
  inp.addEventListener('input', sync); sync();
  const stopCam = () => { if (cs) { cs.getTracks().forEach(t => t.stop()); cs = null; } if (cam) { cam.remove(); cam = null; } sb.textContent = 'Scanner le code-barres'; sync(); };
  const got = code => { stopCam(); inp.value = code; inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true })); beep(); res.textContent = 'Code ' + code + ' lu et repris dans la fiche (pensez à enregistrer).'; };
  const dec = async c => { if (!detector && engine !== 'builtin') detector = await makeDetector(); return decodeCanvas(c, true); };
  pho.querySelector('input').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    res.textContent = 'Analyse de la photo…';
    try {
      const bmp = await createImageBitmap(f), k = Math.min(1, 2400 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
      c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); c.getContext('2d', { willReadFrequently: true }).drawImage(bmp, 0, 0, c.width, c.height);
      const hit = await dec(c); if (hit) got(hit.code); else res.textContent = 'Aucun code-barres lisible sur cette photo : rapprochez-vous, évitez les reflets, ou saisissez le code à la main.';
    } catch (err) { res.textContent = 'Image illisible : ' + err.message; }
  };
  sb.onclick = async () => {
    if (cam) return stopCam();
    if (stream) stopScan();                                   // la caméra principale ne peut pas être partagée
    if (!navigator.mediaDevices || !window.isSecureContext) { pho.hidden = false; res.textContent = 'Caméra indisponible sur cette adresse (HTTPS requis) : prenez le code en photo, ou saisissez-le.'; return; }
    try { cs = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } }); }
    catch (e) { pho.hidden = false; res.textContent = 'Caméra refusée ou absente (' + (e.name || e.message) + ') : prenez le code en photo, ou saisissez-le.'; return; }
    cam = document.createElement('div'); cam.className = 'bccam';
    cam.innerHTML = '<video muted playsinline></video><p class="muted">Présentez le code-barres de la bouteille, bien net et entier.</p>';
    box.appendChild(cam); pho.hidden = false; sb.hidden = false; sb.textContent = 'Arrêter la caméra'; res.textContent = '';
    const v = cam.querySelector('video'); v.srcObject = cs; await v.play().catch(() => {});
    const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
    if (!detector && engine !== 'builtin') { try { detector = await makeDetector(); } catch {} }
    const tick = async () => {
      if (!cam) return;
      try {
        if (v.readyState >= 2 && v.videoWidth) {
          c.width = v.videoWidth; c.height = v.videoHeight; x.drawImage(v, 0, 0);
          const hit = await decodeCanvas(c, false, x.getImageData(0, 0, c.width, c.height));
          if (hit) return got(hit.code);
        }
      } catch {}
      setTimeout(tick, 60);
    };
    tick();
  };
  form.addEventListener('submit', () => stopCam());
  new MutationObserver(() => { if (!form.isConnected) stopCam(); }).observe(document.body, { childList: true, subtree: true });
  box.querySelector('.bcgo').onclick = async () => {
    const w = { name: val('name'), producer: val('producer'), vintage: val('vintage'), volume: val('volume') };
    if (!w.name) { res.textContent = form.id === 'bf' ? 'Le nom doit être renseigné : sélectionnez des bouteilles du même vin (ou saisissez le nom dans la fiche).' : 'Renseignez au moins le nom de la cuvée.'; return; }
    web.hidden = false; web.href = 'https://www.google.com/search?q=' + encodeURIComponent([w.name, w.producer, w.vintage, 'code barre EAN'].filter(Boolean).join(' '));
    res.textContent = 'Recherche en cours…';
    try {
      const r = await api('/api/barcode/search', 'POST', w), all = [...r.local, ...r.online];
      if (!all.length) { res.innerHTML = 'Aucun code-barres trouvé pour « ' + esc(w.name) + ' ».' + (r.diag && r.diag.length ? ' ' + esc(r.diag[r.diag.length - 1]) : '') + ' Les vins de domaine sont rares dans la base Open Food Facts : essayez « Chercher sur le web », ou scannez la bouteille.'; return; }
      res.innerHTML = '<ul class="bclist">' + all.map((c, i) => `<li><span>${c.image ? `<img src="${esc(c.image)}" alt="" loading="lazy">` : ''}<b>${esc(c.name)}</b>${c.producer ? ' · ' + esc(c.producer) : ''}${c.vintage ? ' · ' + esc(c.vintage) : ''}${c.volume ? ' · ' + esc(c.volume) : ''}<br><small>${esc(c.barcode)} · ${esc(c.src)}${c.vintage && w.vintage && c.vintage !== w.vintage ? ' · millésime différent' : ''}</small></span><button type="button" data-i="${i}">Utiliser</button></li>`).join('') + '</ul>';
      res.querySelectorAll('button[data-i]').forEach(bt => bt.onclick = () => use(all[+bt.dataset.i]));
    } catch (e) { res.textContent = 'Recherche impossible : ' + e.message; }
  };
}

/* ---------- Après l'enregistrement : proposer de scanner le code-barres ---------- */
let attach = null;      // { ids } : le prochain code lu (caméra ou saisie) est rattaché à ces bouteilles
function offerBarcode(list) {
  const ids = list.filter(b => b && !b.barcode).map(b => b.id); if (!ids.length) return;
  attach = { ids };
  const box = document.createElement('div'); box.className = 'notice'; box.id = 'bcOffer';
  box.innerHTML = `<strong>Code-barres de cette bouteille</strong>
    <p class="muted" id="bcMsg">Scannez-le maintenant : la prochaine fois, la bouteille sera reconnue automatiquement (base locale).</p>
    <div class="actions"><button class="primary" id="bcScan">Scanner le code-barres</button><button id="bcLater">Plus tard</button></div>
    <div class="row"><input id="bcManual" inputmode="numeric" placeholder="ou tapez le code"><button id="bcGo">Associer</button></div>`;
  $('#panel').appendChild(box);
  const scan = async () => { if (!reader) await startScan(); $('#scanState').textContent = 'Présentez le code-barres de la bouteille à la caméra…'; $('#bcMsg').textContent = 'En attente du code-barres… (présentez-le à la caméra)'; };
  const later = () => { attach = null; box.remove(); };
  $('#bcScan').onclick = scan; $('#bcLater').onclick = later;
  $('#bcGo').onclick = () => { const c = $('#bcManual').value.replace(/\D/g, ''); if (c.length >= 6) attachCode(c); else toast('Code trop court'); };
  popup('ok', 'Bouteille enregistrée', ['Scannez maintenant son code-barres pour qu\'elle soit reconnue automatiquement la prochaine fois.'],
    [{ label: 'Scanner le code-barres', fn: scan }, { label: 'Plus tard', fn: later }]);
}
async function attachCode(raw) {
  const code = String(raw).replace(/\D/g, ''); if (!code || !attach) return;
  const ids = attach.ids, mine = S.bottles.find(b => b.id === ids[0]);
  let cat = []; try { cat = await api('/api/catalog'); } catch {}
  const other = cat.find(e => e.code === code && mine && (e.name || '') !== (mine.name || '')) || inCave().find(b => b.barcode === code && mine && !ids.includes(b.id) && b.name !== mine.name);
  if (other && !confirm(`Le code ${code} est déjà associé à « ${other.name} ». L'associer plutôt à « ${mine.name} » ?`)) return;
  for (const id of ids) await api('/api/bottles/' + id, 'PUT', { barcode: code });
  attach = null; await load();
  $('#bcOffer')?.remove();
  const fresh = S.bottles.find(b => b.id === ids[ids.length - 1]);
  if ($('#again') && fresh) $('#again').onclick = () => showForm(fresh, inCave().filter(x => x.barcode && x.barcode === fresh.barcode));
  $('#panel').insertAdjacentHTML('beforeend', `<div class="notice">Code ${esc(code)} associé : cette bouteille sera reconnue au prochain scan.</div>`);
  $('#scanState').textContent = 'Code associé : ' + code; toast('Code-barres enregistré dans la base locale');
}

/* ---------- Base locale des codes-barres ---------- */
/* Fiche d'un vin de la base locale : celle de la cave s'il y en a, sinon la fiche mémorisée */
function viewCatalogEntry(e) {
  if (!e) return;
  attach = null;
  const ex = inCave().filter(b => b.barcode === e.code);
  if (ex.length) return showBottle(ex[0]);
  hl.clear(); render();
  const info = { ...e, barcode: e.code };
  $('#panel').innerHTML = `<h2>${esc(`${e.name || ''} ${e.vintage || ''}`.trim())}</h2>${e.image ? `<img class="thumb" src="${esc(e.image)}" alt="">` : ''}
    <p class="muted">${[e.producer, cap(e.color), e.appellation, e.region, e.grape, e.country, e.volume].filter(Boolean).map(esc).join(' · ')}</p>
    <p class="muted">Code ${esc(e.code)} · pas en cave actuellement (fiche de la base locale).</p>${e.notes ? `<p>${esc(e.notes)}</p>` : ''}${details(e)}${webLinks(e)}
    <div class="actions"><button class="primary" id="kAdd">Ajouter à la cave</button></div>`;
  $('#kAdd').onclick = () => showForm({ ...info, title: 'Ajouter à la cave', subtitle: 'Fiche reconnue : vérifiez, choisissez l\'emplacement puis enregistrez.' }, []);
}
async function openCatalog() {
  const d = $('#catDialog'), box = $('#catList');
  const draw = async () => {
    let list = []; try { list = await api('/api/catalog'); } catch (e) { box.textContent = e.message; return; }
    list.sort((x, y) => String(x.name).localeCompare(String(y.name)));
    box.innerHTML = list.length ? `<table class="cattable">${list.map(e => `<tr><td>${esc(e.code)}</td><td>${esc(e.name || '')} ${esc(e.vintage || '')}</td><td class="catact"><button type="button" data-view="${esc(e.code)}">Consulter</button><button type="button" data-del="${esc(e.code)}">Oublier</button></td></tr>`).join('')}</table>` : '<p class="muted">Vide pour le moment.</p>';
    box.querySelectorAll('[data-view]').forEach(bt => bt.onclick = () => { d.close(); viewCatalogEntry(list.find(e => e.code === bt.dataset.view)); });
    box.querySelectorAll('[data-del]').forEach(bt => bt.onclick = async () => { await api('/api/catalog/' + bt.dataset.del, 'DELETE'); draw(); });
  };
  await draw(); d.showModal();
}
window.openCatalog = openCatalog;
(() => {
  let pending = null, busy = false, pass = '';
  const info = $('#bkInfo'), mode = $('#bkMode'), res = $('#bkRes'), nm = $('#bkName');
  window.bkReset = () => { $('#bkFile').value = ''; info.hidden = mode.hidden = true; pending = null; res.textContent = nm.textContent = ''; };
  $('#bkFile').onchange = async e => {
    const f = e.target.files[0]; pending = null; info.hidden = mode.hidden = true; res.textContent = ''; nm.textContent = f ? f.name : ''; if (!f) return;
    try {
      const j = JSON.parse(await f.text()), data = j && j.data ? j.data : j;
      pass = '';
      if (data && data.enc) { pass = window.prompt('Cette sauvegarde est chiffrée. Saisissez la phrase de chiffrement :') || ''; if (!pass) throw new Error('phrase de chiffrement non saisie'); }
      const r = await api('/api/restore', 'POST', { data, passphrase: pass, preview: true });
      pending = data; info.hidden = mode.hidden = false;
      info.innerHTML = `Fichier valide : <b>${r.bottles}</b> bouteille(s), <b>${r.racks}</b> casier(s), <b>${r.catalog}</b> code(s)-barres. Actuellement dans la cave : <b>${S.bottles.filter(b => b.status === 'in').length}</b> bouteille(s) en stock, <b>${S.racks.length}</b> casier(s).`;
    } catch (err) { info.hidden = false; info.textContent = 'Fichier refusé : ' + (err.message || err); }
  };
  async function go(m) {
    if (!pending || busy) return;
    if (m === 'replace' && !confirm("REMPLACER toute la cave actuelle par le contenu du fichier ?\n\nBouteilles, casiers et base locale seront remplacés. L'état actuel est conservé sur le serveur dans data.json.avant-restauration.")) return;
    busy = true; mode.querySelectorAll('button').forEach(b => b.disabled = true); res.textContent = 'Traitement…';
    try {
      const r = await api('/api/restore', 'POST', { data: pending, passphrase: pass, mode: m });
      await load(); $('#cfgDialog').close();
      toast(m === 'merge' ? `Fusion terminée : ${r.bottles} bouteille(s) ajoutée(s), ${r.catalog} code(s)-barres` + (r.skipped ? ` — ${r.skipped} ignorée(s) (emplacement occupé)` : '') + (r.nonAffectees ? ` — ${r.nonAffectees} non affectée(s)` : '') : `Cave remplacée : ${r.bottles} bouteille(s), ${r.racks} casier(s)`);
    } catch (err) { res.textContent = 'Échec : ' + (err.message || err); }
    busy = false; mode.querySelectorAll('button').forEach(b => b.disabled = false);
  }
  $('#bkMerge').onclick = () => go('merge');
  $('#bkReplace').onclick = () => go('replace');
})();

// Saisie d'une appellation connue : la région viticole se remplit toute seule si elle est vide
document.addEventListener('change', e => {
  const el = e.target; if (!el.matches || !el.matches('input[name=appellation]') || !window.Appell) return;
  const f = el.form, reg = f && f.elements.region; if (!reg || reg.value.trim()) return;
  const r = Appell.region(el.value); if (r) { reg.value = r; toast('Région renseignée : ' + r); }
});

/* ---------- Casiers : colorer les bouteilles par couleur de vin ou par maturité ---------- */
(() => { const sel = $('#slotMode'); if (!sel) return; sel.value = slotMode();
  sel.addEventListener('change', () => { try { localStorage.setItem('slotMode', sel.value); } catch {} render(); }); })();

document.addEventListener('toggle', e => { const d = e.target; if (!d || !d.classList || !d.classList.contains('rkTools')) return; const o = window.__rkOpen || (window.__rkOpen = new Set()); d.open ? o.add(d.dataset.rid) : o.delete(d.dataset.rid); }, true);
