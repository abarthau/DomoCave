/* © 2026 Aymeric Barthaux-Pavlin. Licence AGPL-3.0. */
/* ---------- Changement du mot de passe ---------- */
(function () {
  if (!$('#pwSave')) return;
  const msg = $('#pwMsg'), cur = $('#pwCur'), n1 = $('#pwNew'), n2 = $('#pwNew2'), st = $('#pwState'), rm = $('#pwRemove');
  let prot = false;
  const show = (t, bad) => { msg.textContent = t; msg.style.color = bad ? 'var(--bad,#b3261e)' : ''; };
  window.pwLoad = async () => {
    cur.value = n1.value = n2.value = ''; show('');
    try { const a = await api('/api/auth'); prot = a.protected; st.textContent = prot ? 'Un mot de passe protège la cave.' + (a.source === 'env' ? ' (défini par la variable CAVE_PASSWORD ; le changer ici prendra le dessus)' : '') : "Aucun mot de passe : toute personne du réseau peut modifier la cave."; }
    catch { prot = true; }
    $('#pwCurRow').hidden = rm.hidden = !prot;
  };
  const send = async body => {
    try { await api('/api/password', 'POST', body); show('Mot de passe enregistré. La page va se recharger : saisissez le nouveau mot de passe si le navigateur le demande.'); setTimeout(() => location.reload(), 1800); }
    catch (e) { show(e.message, true); }
  };
  $('#pwSave').onclick = () => {
    if (n1.value.length < 10) return show('Au moins 10 caractères (une phrase simple convient).', true);
    if (n1.value !== n2.value) return show('Les deux saisies du nouveau mot de passe diffèrent.', true);
    send({ current: cur.value, next: n1.value });
  };
  rm.onclick = () => { if (!cur.value) return show('Saisissez le mot de passe actuel pour le supprimer.', true); if (confirm('Supprimer le mot de passe ? Toute personne du réseau pourra modifier la cave.')) send({ current: cur.value, remove: true }); };
})();
