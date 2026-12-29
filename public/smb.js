/* Configuration > Données : sauvegarde sur un partage Samba */
(() => {
  const f = id => $('#' + id), msg = f('smbMsg'), steps = f('smbSteps');
  if (!f('smbBox')) return;
  const FIELDS = ['Host', 'Port', 'Share', 'Dir', 'User', 'Domain', 'Proto', 'Keep'];
  let dirty = false;   // des champs ont été modifiés sans enregistrer : on ne les écrase jamais par les valeurs du serveur
  const draftGet = () => { try { return JSON.parse(sessionStorage.getItem('smbDraft') || 'null'); } catch { return null; } };
  const draftSet = () => { try { const b = body(); delete b.pass; delete b.encPass; sessionStorage.setItem('smbDraft', JSON.stringify(b)); } catch {} };
  const draftClear = () => { try { sessionStorage.removeItem('smbDraft'); } catch {} };
  const fmt = t => t ? new Date(t).toLocaleString((window.LOCALE || 'fr-FR'), { dateStyle: 'short', timeStyle: 'short' }) : '';
  const say = (t, bad) => { msg.textContent = t || ''; msg.style.color = bad ? 'var(--bad,#c0392b)' : ''; };
  const body = () => { const b = { auto: f('smbAuto').checked }; for (const k of FIELDS) b[k.toLowerCase()] = f('smb' + k).value; if (f('smbPass').value) b.pass = f('smbPass').value; if (f('smbEnc').value) b.encPass = f('smbEnc').value; return b; };
  function fill(c) {
    for (const k of FIELDS) { const v = c[k.toLowerCase()]; f('smb' + k).value = v === undefined || v === null ? '' : v; }
    f('smbAuto').checked = !!c.auto; f('smbPass').value = ''; f('smbEnc').value = '';
  }
  function show(c, force) {
    if (force || !dirty) fill(c);
    if (window.cfgFoldBy) cfgFoldBy('#smbHost', c.host || c.auto);   // replié tant qu'aucun partage n'est configuré
    f('smbPass').placeholder = c.hasPass ? '(enregistré)' : ''; f('smbEnc').placeholder = c.hasEncPass ? '(enregistrée : copies chiffrées)' : '8 caractères minimum'; f('smbEncClear').hidden = !c.hasEncPass;
    f('smbClient').textContent = c.client ? 'Client Samba : installé (' + c.client + ').' : 'Client Samba (smbclient) : non installé sur le serveur.';
    f('smbInstall').hidden = !!c.client || !c.canInstall;
    const bits = []; if (c.lastOk) bits.push('Dernier envoi réussi : ' + fmt(c.lastOk) + (c.lastPath ? ' → ' + c.lastPath : c.lastFile ? ' (' + c.lastFile + ')' : '')); if (c.lastErr) bits.push('Dernière erreur : ' + c.lastErr + (c.lastTry ? ' (' + fmt(c.lastTry) + ')' : ''));
    f('smbLast').textContent = bits.join(' · ');
  }
  async function load() { try { show(await api('/api/smb')); } catch {} }
  f('smbBox').addEventListener('input', () => { dirty = true; draftSet(); });
  f('smbBox').addEventListener('change', () => { dirty = true; draftSet(); });
  function drawSteps(list) {
    steps.hidden = !list || !list.length;
    steps.innerHTML = (list || []).map(s => `<li class="${s.ok ? 'ok' : 'ko'}"><b>${s.ok ? '✔' : '✖'} ${esc(s.label)}</b><small>${esc(s.detail || '')}</small></li>`).join('');
  }
  const busy = (b, on, t) => { b.disabled = on; if (on) { b.dataset.t = b.textContent; b.textContent = t; } else if (b.dataset.t) b.textContent = b.dataset.t; };
  f('smbSave').onclick = async () => { say('Enregistrement…'); try { const r = await api('/api/smb', 'POST', body()); dirty = false; draftClear(); show(r, true); say('Enregistré. Les sauvegardes iront dans ' + r.destination); } catch (e) { say(e.message || String(e), true); } };
  f('smbTest').onclick = async e => {
    const b = e.currentTarget; busy(b, true, 'Test en cours…'); say(''); drawSteps([]);
    try {
      const r = await api('/api/smb/test', 'POST', body()); drawSteps(r.steps);
      say(r.ok ? 'Connexion réussie : la sauvegarde pourra être écrite sur le partage. Pensez à enregistrer.' : 'Le test a échoué : voir le détail ci-dessous.', !r.ok);
      if (r.canInstall) f('smbInstall').hidden = false;
    } catch (er) { say(er.message || String(er), true); } finally { busy(b, false); }
  };
  f('smbNow').onclick = async e => {
    const b = e.currentTarget; busy(b, true, 'Envoi…'); say(''); drawSteps([]);
    try { const r = await api('/api/smb/backup', 'POST', {}); say('Sauvegarde enregistrée : ' + r.path + (r.pruned ? ' (' + r.pruned + ' ancienne(s) supprimée(s))' : '')); toast('Sauvegarde enregistrée : ' + r.path); load(); }
    catch (er) { say('Échec : ' + (er.message || er), true); load(); } finally { busy(b, false); }
  };
  f('smbInstall').onclick = async e => {
    const b = e.currentTarget; busy(b, true, 'Installation…'); say('Installation du client Samba (jusqu\'à 1 minute)…');
    try { await api('/api/smb/install', 'POST', {}); say('Client Samba installé. Relancez le test.'); load(); } catch (er) { say(er.message || String(er), true); } finally { busy(b, false); }
  };
  document.addEventListener('click', ev => { const t = ev.target.closest('[data-tab="data"]'); if (t) load(); });
  { const d = draftGet(); if (d) { fill(d); dirty = true; say('Modifications non enregistrées récupérées : pensez à enregistrer.'); } }
  load();
  f('smbEncClear').onclick = async () => { if (!confirm('Les prochaines copies ne seront plus chiffrées (les anciennes le restent). Continuer ?')) return; try { show(await api('/api/smb', 'POST', { clearEncPass: true }), true); say('Chiffrement désactivé.'); } catch (e) { say(e.message, true); } };
})();
