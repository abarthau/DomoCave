/* © 2026 Aymeric Barthaux-Pavlin. Licence AGPL-3.0. */
/* ---------- Profil : photo facultative dans l'en-tête, identifiant, déconnexion ---------- */
(function () {
  const menu = $('#meMenu'); if (!menu) return;
  let P = { user: '', hasPhoto: false, v: 0, protected: false, session: false };
  const photoUrl = () => '/api/profile/photo?v=' + P.v;
  const paint = () => {
    const img = $('#meImg'), ico = $('#meIco'), pi = $('#profImg'), pico = $('#profIco');
    for (const [i, c] of [[img, ico], [pi, pico]]) { i.hidden = !P.hasPhoto; c.style.display = P.hasPhoto ? 'none' : ''; if (P.hasPhoto) i.src = photoUrl(); }
    const nm = $('#meName'); nm.hidden = !P.user; nm.textContent = P.user;
    $('#meOut').hidden = !(P.protected && P.session);
    $('#profDel').hidden = !P.hasPhoto; $('#profUser').value = P.user; $('#profCurRow').hidden = !P.protected;
  };
  const load = async () => { try { P = await api('/api/profile'); paint(); } catch {} };
  load();
  window.profLoad = load;
  const closeMenu = () => { menu.open = false; };
  menu.addEventListener('click', e => { if (e.target.closest('.mi')) closeMenu(); });
  document.addEventListener('click', e => { if (menu.open && !menu.contains(e.target)) closeMenu(); });
  menu.addEventListener('keydown', e => { if (e.key === 'Escape' && menu.open) { closeMenu(); menu.querySelector('summary').focus(); e.stopPropagation(); } });
  $('#meProf').onclick = () => { try { sessionStorage.setItem('cfgTab', 'sec'); } catch {} $('#cfgBtn').click(); };
  $('#meOut').onclick = async () => { try { await fetch('/api/logout', { method: 'POST' }); } catch {} location.href = '/login.html'; };
  const msg = (t, bad) => { const m = $('#profMsg'); m.textContent = t; m.style.color = bad ? 'var(--st-bad,#b3261e)' : ''; };
  $('#profSave').onclick = async () => {
    try { await api('/api/profile', 'POST', { user: $('#profUser').value, current: $('#profCur').value }); $('#profCur').value = ''; msg('Enregistré.'); await load(); }
    catch (e) { msg(e.message, true); }
  };
  // photo : recadrage carré 256 px côté navigateur (JPEG léger), l'original n'est jamais envoyé
  $('#profFile').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try {
      const bmp = await createImageBitmap(f), s = Math.min(bmp.width, bmp.height), c = document.createElement('canvas'); c.width = c.height = 256;
      c.getContext('2d').drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, 256, 256);
      await api('/api/profile/photo', 'POST', { data: c.toDataURL('image/jpeg', 0.86) }); msg('Photo enregistrée.'); await load();
    } catch (er) { msg('Photo refusée : ' + er.message, true); }
  };
  $('#profDel').onclick = async () => { try { await api('/api/profile/photo', 'DELETE'); msg('Photo retirée.'); await load(); } catch (e) { msg(e.message, true); } };
})();
