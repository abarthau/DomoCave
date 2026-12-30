/* © 2026 Aymeric Barthaux-Pavlin. Licence AGPL-3.0. */
/* ---------- Menu Configuration : onglets Général / Données / Sécurité / Diagnostic ---------- */
(function () {
  const dlg = $('#cfgDialog'); if (!dlg) return;
  const getCfg = () => CFG(), setCfg = o => { try { localStorage.setItem('caveCfg', JSON.stringify({ ...CFG(), ...o })); } catch {} };
  const fmtSize = n => n > 1e6 ? (n / 1e6).toFixed(1) + ' Mo' : Math.max(1, Math.round(n / 1e3)) + ' Ko';
  const fmtDur = s => s > 86400 ? Math.floor(s / 86400) + ' j ' + Math.floor(s % 86400 / 3600) + ' h' : s > 3600 ? Math.floor(s / 3600) + ' h ' + Math.floor(s % 3600 / 60) + ' min' : Math.max(1, Math.floor(s / 60)) + ' min';

  const loaders = {
    gen() {
      const c = getCfg(); fillLang(); $('#cfgTheme').value = c.theme || 'auto'; $('#cfgView').value = c.startView || 'dash'; $('#cfgBeep').checked = c.beep !== false; $('#cfgDon').checked = c.don !== false;
      try { $('#cfgBase').value = localStorage.getItem('qrBase') || ''; } catch {}
    },
    async data() {
      window.bkReset && window.bkReset();
      try {
        const s = await api('/api/settings'); $('#cfgAuto').checked = !!s.autoBackup; $('#cfgKeep').value = s.keepBackups;
        const b = await api('/api/backups');
        $('#cfgBackups').innerHTML = b.files.length ? `<p>Sauvegardes présentes sur le serveur (${b.total}) :</p>` + b.files.slice(0, 8).map(f => `<div><a href="/api/backups/${encodeURIComponent(f.name)}" download>${esc(f.name.replace(/^(?:cavino|ma-cave)-|\.json$/g, ''))}</a> <small>${fmtSize(f.size)}</small></div>`).join('') + `<p><small>Dossier : ${esc(b.dir)}</small></p>` : '<p>Aucune sauvegarde sur le serveur pour le moment.</p>';
      } catch (e) { $('#cfgBackups').textContent = 'Lecture impossible : ' + e.message; }
    },
    ai() { window.aiLoad && window.aiLoad(); window.gmLoad && window.gmLoad(); },
    async clim() {
      try {
        const j = await api('/api/jeedom');
        $('#domoProv').value = j.provider || 'jeedom'; domoShow();
        window.domoApiLoad && window.domoApiLoad();
        $('#jeeUrl').value = j.url || ''; $('#jeeKey').value = ''; $('#jeeKeyState').textContent = j.hasKey ? 'Clé enregistrée (laisser vide pour la conserver)' : '';
        $('#haUrl').value = j.haUrl || ''; $('#haToken').value = ''; $('#haTokenState').textContent = j.hasToken ? 'Jeton enregistré (laisser vide pour le conserver)' : '';
        $('#jeeTemp').value = j.tempId || ''; $('#jeeHum').value = j.humId || ''; $('#haTemp').value = j.tempEnt || ''; $('#haHum').value = j.humEnt || '';
        $('#jeeTmin').value = j.tMin; $('#jeeTmax').value = j.tMax; $('#jeeHmin').value = j.hMin; $('#jeeHmax').value = j.hMax;
        $('#jeeLOn').value = j.lightOnId || ''; $('#jeeLOff').value = j.lightOffId || ''; $('#jeeLSt').value = j.lightStateId || ''; $('#haLight').value = j.lightEnt || ''; $('#lightAuto').value = j.lightAutoMin || 0;
        $('#jeeHOn').value = j.hvacOnId || ''; $('#jeeHOff').value = j.hvacOffId || ''; $('#jeeHSet').value = j.hvacSetId || ''; $('#jeeHSt').value = j.hvacStateId || ''; $('#haClim').value = j.hvacEnt || ''; $('#hvacMin').value = j.hvacMin; $('#hvacMax').value = j.hvacMax;
        cfgFoldBy('#jeeLOn', j.lightOnId || j.lightEnt); cfgFoldBy('#jeeHOn', j.hvacOnId || j.hvacEnt || j.hvacSetId);
        $('#jeeOn').checked = !!j.enabled; $('#jeeEvery').value = j.intervalMin; $('#jeeTz').value = j.tz;
        $('#jeeMsg').textContent = j.points ? `${j.points} mesure(s) enregistrée(s).` + (j.error ? ' Dernière erreur : ' + j.error : '') : (j.error ? 'Dernière erreur : ' + j.error : '');
      } catch (e) { $('#jeeMsg').textContent = e.message; }
    },
    async menu() {
      try {
        const m = await api('/api/menu-config'), o = m.opts, sh = m.show;
        $('#mnTitle').value = m.title; $('#mnSub').value = m.subtitle; $('#mnGroup').value = m.group; $('#mnSort').value = m.sort; $('#mnIntro').value = m.intro || ''; $('#mnFooter').value = m.footer || ''; $('#mnTheme').value = m.theme || 'auto'; $('#mnSkin').value = m.skin || ''; { const a = $('#mnAccent'); a.value = m.accent || '#7b1f3d'; a.dataset.set = m.accent ? '1' : ''; $('#mnAccentMsg').textContent = m.accent ? '' : '(couleur par défaut)'; }
        document.querySelectorAll('[data-mo]').forEach(i => i.checked = !!o[i.dataset.mo]);
        document.querySelectorAll('[data-ms]').forEach(i => i.checked = !!sh[i.dataset.ms]);
        $('#mnDrink').value = sh.drink; $('#mnPickMax').value = sh.pickMax; $('#mnMsg').textContent = ''; $('#mnSave').classList.remove('dirty'); window.mnCounts && window.mnCounts();
      } catch (e) { $('#mnMsg').textContent = 'Lecture impossible : ' + e.message; }
    },
    shop() { window.shopCfgLoad && window.shopCfgLoad(); },
    dash() { window.dashCfgLoad && window.dashCfgLoad(); },
    fiche() { window.ficheCfgLoad && window.ficheCfgLoad(); },
    rstat() { window.rackStatsCfgLoad && window.rackStatsCfgLoad(); },
    bin() { window.benneLoad && window.benneLoad(); },
    wid() { widLoad(); },
    sec() { window.pwLoad && window.pwLoad(); window.secLoad && window.secLoad(); },
    ver() { window.verLoad && window.verLoad(); },
    async diag() {
      try {
        const [i, s] = await Promise.all([api('/api/info'), api('/api/settings')]);
        $('#cfgLogLevel').value = s.logLevel || '';
        const rows = [['Serveur', `Node ${i.node} · port ${i.port} · en marche depuis ${fmtDur(i.uptime)}`], ['Données', `${i.bottles} bouteille(s), ${i.racks} casier(s), ${i.catalog} code(s)-barres · ${fmtSize(i.dataSize)}`], ['Fichier', i.dataFile], ['Recherche web', i.research ? (i.research === 'gemini' ? 'Gemini (clé définie)' : 'Claude (clé définie)') : 'aucune clé API'], ['Lecture d\'étiquette par IA', i.vision ? 'disponible (clé Claude)' : 'non (pas de clé Claude)'], ['Mot de passe', i.protected ? 'oui' : 'non']];
        $('#cfgInfo').innerHTML = rows.map(r => `<dt>${r[0]}</dt><dd>${esc(r[1])}</dd>`).join('');
      } catch (e) { $('#cfgInfo').innerHTML = `<dt>Erreur</dt><dd>${esc(e.message)}</dd>`; }
      window.logLoad && window.logLoad();
      sysLoad();
    }
  };

  /* ---- Diagnostic : envoi vers un serveur syslog ---- */
  const sysBody = () => ({ on: $('#sysOn').checked, host: $('#sysHost').value, port: $('#sysPort').value, proto: $('#sysProto').value, fmt: $('#sysFmt').value, level: $('#sysLevel').value, facility: $('#sysFac').value, app: $('#sysApp').value });
  const sysShow = (j, extra) => {
    const c = j.cfg, st = j.state || {}; $('#sysOn').checked = !!c.on; $('#sysHost').value = c.host || ''; $('#sysPort').value = c.port; $('#sysProto').value = c.proto; $('#sysFmt').value = c.fmt; $('#sysLevel').value = c.level; $('#sysFac').value = String(c.facility); $('#sysApp').value = c.app || '';
    cfgFoldBy('#sysOn', c.on || c.host);
    const m = $('#sysMsg'); m.style.color = ''; m.textContent = extra || (c.on ? (st.ok === false ? 'Dernier envoi en échec : ' + st.err : st.sent ? `Actif : ${st.sent} message(s) envoyé(s) depuis le démarrage du serveur.` : 'Actif : en attente du prochain message de journal.') : 'Désactivé.');
    if (!extra && c.on && st.ok === false) m.style.color = 'var(--st-bad,#b3261e)';
  };
  async function sysLoad() { try { sysShow(await api('/api/syslog')); } catch (e) { $('#sysMsg').textContent = 'Lecture impossible : ' + e.message; } }
  $('#sysSave').onclick = async () => { try { sysShow(await api('/api/syslog', 'POST', sysBody()), 'Enregistré.'); toast('Syslog enregistré'); } catch (e) { const m = $('#sysMsg'); m.style.color = 'var(--st-bad,#b3261e)'; m.textContent = e.message; } };
  $('#sysTest').onclick = async () => {
    const m = $('#sysMsg'); m.style.color = ''; m.textContent = 'Envoi du test…';
    try { const r = await api('/api/syslog/test', 'POST', sysBody()); m.style.color = r.ok ? '' : 'var(--st-bad,#b3261e)'; m.textContent = r.ok ? 'Test envoyé. ' + (r.note || 'Connexion réussie.') : 'Échec : ' + r.error; }
    catch (e) { m.style.color = 'var(--st-bad,#b3261e)'; m.textContent = e.message; }
  };

  /* ---- Onglet Carte Invité ---- */
  $('#mnAccent').addEventListener('input', () => { $('#mnAccent').dataset.set = '1'; $('#mnAccentMsg').textContent = ''; });
  $('#mnAccentOff').onclick = () => { $('#mnAccent').dataset.set = ''; $('#mnAccent').value = '#7b1f3d'; $('#mnAccentMsg').textContent = '(couleur par défaut)'; };
  $('#mnSave').onclick = async () => {
    const opts = {}, show = { drink: $('#mnDrink').value, pickMax: +$('#mnPickMax').value || 4 };
    document.querySelectorAll('[data-mo]').forEach(i => opts[i.dataset.mo] = i.checked);
    document.querySelectorAll('[data-ms]').forEach(i => show[i.dataset.ms] = i.checked);
    try { await api('/api/menu-config', 'POST', { title: $('#mnTitle').value.trim(), subtitle: $('#mnSub').value.trim(), group: $('#mnGroup').value, sort: $('#mnSort').value, intro: $('#mnIntro').value.trim(), footer: $('#mnFooter').value.trim(), theme: $('#mnTheme').value, skin: $('#mnSkin').value, accent: $('#mnAccent').dataset.set ? $('#mnAccent').value : '', opts, show }); $('#mnMsg').textContent = 'Enregistré : la carte est à jour.'; toast('Carte Invité enregistrée'); }
    catch (e) { $('#mnMsg').textContent = 'Échec : ' + e.message; }
  };

  /* ---- Onglet Widget Jeedom ---- */
  let wRacks = [];
  const wv = () => ({
    view: $('#wView').value, mode: $('#wMode').value, title: $('#wTitle').value.trim(), showTotal: $('#wTotal').checked, showColors: $('#wColors').checked, showDrink: $('#wDrink').checked,
    btnCarte: $('#wBtnCarte').checked, btnApp: $('#wBtnApp').checked, btnMode: $('#wBtnMode').checked, logo: $('#wLogo').checked, soon: $('#wSoon').checked, soonMax: +$('#wSoonMax').value || 6, detail: $('#wDetail').checked, racks: [...document.querySelectorAll('#wRacks input:checked')].map(i => i.value),
    theme: $('#wTheme').value, bg: $('#wBg').value, size: +$('#wSize').value, gap: +$('#wGap').value, base: $('#wBase').value.trim(), boxW: +$('#wW').value || 520, boxH: +$('#wH').value || 340, refresh: Math.max(30, Math.round((+$('#wRefresh').value || 5) * 60))
  });
  const wBase = () => ($('#wBase').value.trim() || location.origin).replace(/\/+$/, '');
  function wRefreshCode() {
    $('#wSizeV').textContent = $('#wSize').value; $('#wGapV').textContent = $('#wGap').value;
    const u = wBase() + '/widget.html' + (window.secTok ? '?t=' + window.secTok : ''), w = +$('#wW').value || 520, h = +$('#wH').value || 340;
    $('#wCode').value = `<iframe src="${u}" style="width:${w}px;height:${h}px;border:0;background:transparent" loading="lazy"></iframe>`;
    $('#wOpen').href = u;
    try { localStorage.setItem('widgetBox', JSON.stringify({ w, h })); } catch {}
    haRefresh(u, w, h);
  }
  function haRefresh(u, w, h) {
    const base = wBase();
    $('#haCard').value = `type: iframe\nurl: ${u}\naspect_ratio: ${w}x${h}\n`;
    const s = (name, tpl, unit, extra) => `      - name: "${name}"\n        value_template: "{{ value_json.${tpl} }}"\n        unit_of_measurement: "${unit}"\n${extra || ''}`;
    $('#haYaml').value = `rest:\n  - resource: ${base}/api/widget${window.secTok ? '?t=' + window.secTok : ''}\n    scan_interval: 300\n    sensor:\n` +
      s('Cave bouteilles', 'total', 'bouteilles') + s('Cave rouge', 'rouge', 'bouteilles') + s('Cave blanc', 'blanc', 'bouteilles') + s('Cave rosé', 'rose', 'bouteilles') + s('Cave effervescent', 'effervescent', 'bouteilles') +
      s('Cave à boire', 'aboire', 'bouteilles') + s('Cave à boire vite', 'urgent', 'bouteilles', '        json_attributes:\n          - soon\n') + s('Cave non affectées', 'nonAffectees', 'bouteilles');
  }
  for (const [b, t] of [['#haCardCopy', '#haCard'], ['#haYamlCopy', '#haYaml']]) $(b).onclick = async () => { try { await navigator.clipboard.writeText($(t).value); toast('Copié'); } catch { $(t).select(); toast('Sélectionné : copiez avec Ctrl+C'); } };
  let wTimer = null;
  function wPreview() {   // l'aperçu reçoit les réglages du formulaire dans l'adresse : visible avant l'enregistrement
    clearTimeout(wTimer);
    wTimer = setTimeout(() => {
      const o = wv(), p = new URLSearchParams({ view: o.view, mode: o.mode, title: o.title, total: +o.showTotal, colors: +o.showColors, drink: +o.showDrink, soon: +o.soon, soonmax: o.soonMax, detail: +o.detail, carte: +o.btnCarte, app: +o.btnApp, logo: +o.logo, modebtn: +o.btnMode, theme: o.theme, bg: o.bg, d: o.size, gap: o.gap, refresh: o.refresh });
      if (o.racks.length) p.set('rackid', o.racks.join(','));
      const box = $('#wPrevBox'); box.classList.toggle('light', o.theme === 'light'); box.style.height = (+$('#wH').value || 340) + 'px'; box.style.width = Math.min(+$('#wW').value || 520, 900) + 'px';
      if (window.secTok) p.set('t', window.secTok);   // le jeton du widget (s'il existe) : sans lui, l'aperçu serait refusé (HTTP 403)
      $('#wPrev').src = '/widget.html?' + p.toString();
    }, 250);
  }
  /* Jeton du widget : indique clairement s'il est présent ou absent, et permet de le générer ou le retirer ici (même réglage que Profil et sécurité) */
  function wTokView() {
    const box = $('#wTok'); if (!box) return; const t = window.secTok || '';
    box.className = 'tokline ' + (t ? 'tok-on' : 'tok-off');
    box.innerHTML = t
      ? '<p><b>Jeton du widget : présent.</b> <span>Il est ajouté automatiquement à l\'adresse du code ci-dessous (Jeedom), au code Home Assistant et à l\'aperçu. Sans lui, le widget est refusé.</span></p><p><button type="button" id="wTokNew">Générer un nouveau jeton</button> <button type="button" id="wTokDel">Retirer le jeton</button></p>'
      : '<p><b>Jeton du widget : absent.</b> <span>Le widget est lisible, sans mot de passe, par toute personne qui connaît son adresse sur le réseau local (lecture seule, sans prix). Un jeton ajoute une clé secrète à l\'adresse.</span></p><p><button type="button" id="wTokNew">Générer un jeton</button></p>';
  }
  const wTokPost = async v => { try { const r = await api('/api/security', 'POST', { widgetToken: v }); window.secTok = r.widgetToken || ''; document.dispatchEvent(new Event('sectok')); if (window.secLoad) window.secLoad(); $('#wMsg').textContent = v === 'new' ? 'Nouveau jeton généré : mettez à jour le widget dans Jeedom / Home Assistant.' : 'Jeton retiré.'; } catch (e) { $('#wMsg').textContent = 'Échec : ' + e.message; } };
  document.addEventListener('click', e => {
    if (e.target.closest('#wTokNew')) { if (!window.secTok || confirm('Générer un nouveau jeton : le widget Jeedom / Home Assistant actuel cessera de fonctionner tant que vous ne l\'aurez pas mis à jour. Continuer ?')) wTokPost('new'); }
    else if (e.target.closest('#wTokDel')) wTokPost('');
  });
  async function widLoad() {
    try {
      const sec = await api('/api/security').catch(() => null); if (sec) window.secTok = sec.widgetToken || '';   // d'abord le jeton : sans lui, /api/widget répond 403 et rien ne se rechargeait
      const [s, w] = await Promise.all([api('/api/settings'), api('/api/widget' + (window.secTok ? '?t=' + encodeURIComponent(window.secTok) : ''))]), c = s.widget || {};
      wTokView();
      for (const id of ['#wTheme', '#wCode', '#haCard']) cfgFoldBy(id, false);   // réglages avancés et codes d'intégration : repliés tant qu'on ne les ouvre pas
      wRacks = w.racks.map(r => ({ id: r.id, name: r.name }));
      $('#wView').value = c.view || 'both'; $('#wMode').value = c.mode || 'color'; $('#wTitle').value = c.title || ''; $('#wTotal').checked = c.showTotal !== false; $('#wColors').checked = c.showColors !== false; $('#wDrink').checked = c.showDrink !== false;
      $('#wSoon').checked = c.soon !== false; $('#wSoonMax').value = c.soonMax || 6; $('#wDetail').checked = c.detail !== false; $('#wBtnCarte').checked = c.btnCarte !== false; $('#wBtnApp').checked = c.btnApp !== false; $('#wBtnMode').checked = c.btnMode !== false; $('#wLogo').checked = c.logo === true;
      $('#wRacks').innerHTML = wRacks.length ? wRacks.map(r => `<label><input type="checkbox" value="${esc(r.id)}" ${(c.racks || []).includes(r.id) ? 'checked' : ''}> ${esc(r.name)}</label>`).join('') : '<span class="muted">Aucun casier.</span>';
      $('#wTheme').value = c.theme || 'auto'; $('#wBg').value = c.bg || 'transparent'; $('#wSize').value = c.size || 18; $('#wGap').value = c.gap ?? 10; $('#wRefresh').value = Math.max(1, Math.round((c.refresh || 300) / 60));
      let b = {}; try { b = JSON.parse(localStorage.getItem('widgetBox') || '{}'); } catch {}
      $('#wW').value = c.boxW || b.w || 520; $('#wH').value = c.boxH || b.h || 340;   // enregistrés sur le serveur ; l'ancien stockage du navigateur ne sert qu'en repli
      let base = ''; try { base = localStorage.getItem('qrBase') || ''; } catch {} $('#wBase').value = c.base || $('#wBase').value || base || location.origin;
      $('#wMsg').textContent = ''; wRefreshCode(); wPreview();
    } catch (e) { $('#wMsg').textContent = 'Lecture impossible : ' + e.message; }
  }
  document.querySelector('[data-panel=wid]').addEventListener('input', e => { if (e.target.id === 'wBase' || e.target.id === 'wW' || e.target.id === 'wH' || e.target.id === 'wSize' || e.target.id === 'wGap') wRefreshCode(); wPreview(); });
  document.querySelector('[data-panel=wid]').addEventListener('change', wPreview);
  document.addEventListener('sectok', () => { wTokView(); wRefreshCode(); wPreview(); });   // jeton généré ou retiré : code et aperçu suivent
  /* Enregistrement sur le serveur (settings.json) : conservé après un redémarrage. Il est automatique quelques instants après chaque modification ; le bouton reste pour le faire tout de suite. */
  let wSaveTimer = null;
  async function wSaveNow(auto) {
    clearTimeout(wSaveTimer);
    try { await api('/api/settings', 'POST', { widget: wv() }); $('#wMsg').textContent = auto ? 'Enregistré automatiquement.' : 'Enregistré : le widget Jeedom se mettra à jour au prochain rafraîchissement.'; if (!auto) toast('Widget enregistré'); }
    catch (e) { $('#wMsg').textContent = 'Échec : ' + e.message; }
  }
  const wAuto = e => { if (!e.target.closest('#wSave') && e.target.matches('input:not([readonly]), select, textarea:not([readonly])')) { $('#wMsg').textContent = 'Modification…'; clearTimeout(wSaveTimer); wSaveTimer = setTimeout(() => wSaveNow(true), 900); } };
  document.querySelector('[data-panel=wid]').addEventListener('input', wAuto);
  document.querySelector('[data-panel=wid]').addEventListener('change', wAuto);
  $('#wSave').onclick = () => wSaveNow(false);
  $('#wCopy').onclick = async () => { try { await navigator.clipboard.writeText($('#wCode').value); toast('Code copié'); } catch { $('#wCode').select(); toast('Sélectionné : copiez avec Ctrl+C'); } };
  const HELP = { gen: 'config', dash: 'dash', fiche: 'graphiques', rstat: 'casiers', shop: 'accord', data: 'sauv', bin: 'benne', clim: 'climat', menu: 'carte', wid: 'widget', ai: 'ia', sec: 'secu', diag: 'depann', ver: 'config' };
  function tab(t) {
    dlg.dataset.tab = t;
    dlg.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === t));
    dlg.querySelectorAll('[data-panel]').forEach(p => p.hidden = p.dataset.panel !== t);
    try { sessionStorage.setItem('cfgTab', t); } catch {}
    const sec = dlg.querySelector(`[data-panel="${t}"]`), tb = dlg.querySelector(`[data-tab="${t}"]`); if (sec) { sec.scrollTop = 0; if (tb) sec.dataset.title = tb.textContent; }
    if (sec && !sec.querySelector(':scope>.cfgHelp') && HELP[t]) { const h = document.createElement('button'); h.type = 'button'; h.className = 'cfgHelp'; h.textContent = '?'; h.title = 'Aide sur cette page'; h.setAttribute('aria-label', 'Aide : ' + (tb ? tb.textContent : t)); h.onclick = () => window.openHelp && window.openHelp(HELP[t]); sec.prepend(h); }
    loaders[t]();
  }
  dlg.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => tab(b.dataset.tab));
  { const ob = $('#anoCfgOpen'); if (ob) ob.onclick = () => { dlg.close(); if (window.openAnomalies) window.openAnomalies(); }; }
  // « Actualiser les informations » (recherche web sur toute la cave) : on ferme la configuration avant d'ouvrir son dialogue
  { const bb = $('#bulkBtn'); if (bb) bb.addEventListener('click', () => { if (dlg.open) dlg.close(); }, true); }
  // filtre de la navigation : tape « sauvegarde », « mot de passe », « jeedom »… pour trouver la rubrique
  { const f = $('#cfgFind'), nav = dlg.querySelector('.cfgNav'), norm = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    if (f) f.addEventListener('input', () => {
      const q = norm(f.value).trim(); let any = false;
      nav.querySelectorAll('[data-tab]').forEach(b => { const ok = !q || norm(b.textContent + ' ' + (b.dataset.k || '')).includes(q); b.hidden = !ok; if (ok) any = true; });
      nav.querySelectorAll('.cfgGrp').forEach(g => { let n = g.nextElementSibling, vis = false; while (n && n.dataset && n.dataset.tab) { if (!n.hidden) vis = true; n = n.nextElementSibling; } g.hidden = !vis; });
      $('#cfgNone').hidden = any;
    });
    if (f) f.addEventListener('keydown', e => { if (e.key === 'Enter') { const b = nav.querySelector('[data-tab]:not([hidden])'); if (b) b.click(); } });
    // flèches haut/bas dans la liste
    nav.addEventListener('keydown', e => { if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return; const l = [...nav.querySelectorAll('[data-tab]:not([hidden])')], i = l.indexOf(document.activeElement); if (i < 0 && e.target !== f) return; e.preventDefault(); const j = e.key === 'ArrowDown' ? Math.min(l.length - 1, i + 1) : Math.max(0, i - 1); if (l[j]) l[j].focus(); });
  }
  $('#cfgBtn').onclick = () => { dlg.showModal(); { const f = $('#cfgFind'); if (f && f.value) { f.value = ''; f.dispatchEvent(new Event('input')); } } let t = 'gen'; try { t = sessionStorage.getItem('cfgTab') || 'gen'; } catch {} tab(loaders[t] ? t : 'gen'); };

  // Général : préférences de ce navigateur
  $('#cfgTheme').onchange = e => { setCfg({ theme: e.target.value }); const t = e.target.value; if (t === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t; };
  $('#cfgView').onchange = e => { setCfg({ startView: e.target.value }); toast('Ce sera la vue affichée à la prochaine ouverture'); };
  function fillLang() {
    const sel = $('#cfgLang'); if (!sel || sel.options.length) return;
    const L = Object.assign({ fr: 'Français', en: 'English' }, (window.I18N && I18N.langs) || {}), cur = (getCfg().lang) || 'auto';
    sel.innerHTML = '<option value="auto">Auto / Automatic</option>' + Object.keys(L).map(k => '<option value="' + k + '">' + L[k] + '</option>').join('');
    sel.value = cur;
  }
  $('#cfgLang').onchange = e => { setCfg({ lang: e.target.value }); location.reload(); };
  $('#cfgBeep').onchange = e => setCfg({ beep: e.target.checked });
  $('#cfgDon').onchange = e => { setCfg({ don: e.target.checked }); if (window.donApply) window.donApply(); };
  $('#cfgBase').onchange = e => { try { const v = e.target.value.trim().replace(/\/+$/, ''); v ? localStorage.setItem('qrBase', v) : localStorage.removeItem('qrBase'); toast('Adresse du QR code enregistrée'); } catch {} };
  $('#cfgReset').onclick = () => {
    if (!confirm("Réinitialiser l'affichage (colonnes du tableau, volets, taille des emplacements, réglages de caméra) ? Vos bouteilles ne sont pas touchées.")) return;
    try { for (const k of Object.keys(localStorage)) if (/^(caveCols|panes|panesCarte|slotSize|camId|engine|softContrast|camTune:|camDefaults:)/.test(k)) localStorage.removeItem(k); } catch {}
    location.reload();
  };
  // Climat (Jeedom)
  const domoShow = () => { const v = $('#domoProv').value; document.querySelectorAll('#cfgDialog [data-prov]').forEach(e => { e.hidden = e.dataset.prov !== v; }); };
  $('#domoProv').onchange = domoShow;
  const jeeBody = () => ({ provider: $('#domoProv').value, url: $('#jeeUrl').value, apikey: $('#jeeKey').value, haUrl: $('#haUrl').value, haToken: $('#haToken').value, tempId: $('#jeeTemp').value, humId: $('#jeeHum').value, tempEnt: $('#haTemp').value, humEnt: $('#haHum').value, tMin: $('#jeeTmin').value, tMax: $('#jeeTmax').value, hMin: $('#jeeHmin').value, hMax: $('#jeeHmax').value, enabled: $('#jeeOn').checked, intervalMin: $('#jeeEvery').value, tz: $('#jeeTz').value,
    lightOnId: $('#jeeLOn').value, lightOffId: $('#jeeLOff').value, lightStateId: $('#jeeLSt').value, lightEnt: $('#haLight').value, lightAutoMin: $('#lightAuto').value, hvacOnId: $('#jeeHOn').value, hvacOffId: $('#jeeHOff').value, hvacSetId: $('#jeeHSet').value, hvacStateId: $('#jeeHSt').value, hvacEnt: $('#haClim').value, hvacMin: $('#hvacMin').value, hvacMax: $('#hvacMax').value });
  const jmsg = (t, bad) => { const m = $('#jeeMsg'); m.textContent = t; m.style.color = bad ? 'var(--bad,#b3261e)' : ''; };
  const jcall = async (label, fn) => { jmsg(label + '…'); try { await fn(); } catch (e) { jmsg(e.message, true); } };
  $('#jeeSave').onclick = () => jcall('Enregistrement', async () => { await api('/api/jeedom', 'POST', jeeBody()); jmsg('Enregistré.'); loaders.clim(); window.climRefresh && window.climRefresh(true, true); });
  $('#jeeTest').onclick = () => jcall('Test', async () => { await api('/api/jeedom', 'POST', jeeBody()); const r = await api('/api/jeedom/test', 'POST', {}); jmsg(r.errors.length ? r.errors.join(' · ') : `Connexion réussie : ${r.temp ?? '—'} °C, ${r.hum ?? '—'} %`, !!r.errors.length); });
  $('#jeeNow').onclick = () => jcall('Relevé', async () => { await api('/api/jeedom', 'POST', jeeBody()); const r = await api('/api/jeedom/refresh', 'POST', {}); jmsg(`Mesure enregistrée : ${r.temp ?? '—'} °C, ${r.hum ?? '—'} %`); window.climRefresh && window.climRefresh(true); });
  $('#jeeImp').onclick = () => jcall("Import de l'historique (peut durer un moment)", async () => { await api('/api/jeedom', 'POST', jeeBody()); const r = await api('/api/jeedom/import', 'POST', { days: +$('#jeeDays').value || 30 }); jmsg(`${r.added} point(s) horaire(s) ajouté(s).`); window.climRefresh && window.climRefresh(true); });
  // Données : réglages du serveur
  const saveSrv = async o => { try { await api('/api/settings', 'POST', o); toast('Enregistré'); if ('autoBackup' in o) loaders.data(); } catch (e) { toast('Échec : ' + e.message); } };
  $('#cfgAuto').onchange = e => saveSrv({ autoBackup: e.target.checked });
  $('#cfgKeep').onchange = e => saveSrv({ keepBackups: +e.target.value });
  $('#cfgSplit').onclick = async () => {
    const msg = $('#cfgSplitMsg'), plan = [];
    let unknown = 0;
    for (const b of S.bottles) {
      const r = String(b.region || '').trim(); if (!r || String(b.appellation || '').trim()) continue;
      if (Appell.known(r)) plan.push({ id: b.id, appellation: r, region: Appell.region(r) });
      else if (!Appell.isRegion(r)) unknown++;
    }
    if (!plan.length) { msg.textContent = unknown ? `Rien d'automatique : ${unknown} fiche(s) ont une valeur de région inconnue (à vérifier à la main ou via « Actualiser les informations »).` : 'Rien à séparer.'; return; }
    if (!confirm(`${plan.length} fiche(s) ont une appellation connue dans le champ « Région » : l'appellation sera déplacée dans « Appellation » et la région viticole renseignée.\n${unknown ? unknown + " autre(s) fiche(s) à valeur inconnue resteront inchangées.\n" : ''}Une sauvegarde automatique est faite avant. Continuer ?`)) return;
    try {
      await api('/api/snapshot', 'POST', { label: 'avant-separation' });
      for (const p of plan) await api('/api/bottles/' + p.id, 'PUT', { appellation: p.appellation, region: p.region });
      await load(); msg.textContent = `${plan.length} fiche(s) mises à jour.`; toast('Région et appellation séparées');
    } catch (e) { msg.textContent = 'Échec : ' + e.message; }
  };
  $('#cfgCat').onclick = () => { dlg.close(); window.openCatalog(); };
  $('#cfgLogLevel').onchange = e => saveSrv({ logLevel: e.target.value });
})();
