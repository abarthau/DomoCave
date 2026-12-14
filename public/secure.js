/* © 2026 Aymeric Barthaux-Pavlin. Licence AGPL-3.0. */
/* ---------- Sécurité du réseau : bandeau d'alerte, état, HTTPS obligatoire, jeton du widget, sessions, événements ---------- */
(function () {
  const esc2 = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let cur = null;
  const banner = c => {
    const b = $('#secBanner'); if (!b) return;
    if (c && !c.password && c.lan) {
      b.hidden = false;
      b.innerHTML = 'Aucun mot de passe : toute personne connectée à votre réseau peut modifier la cave. <button type="button" id="secFix" class="primary">Définir un mot de passe</button>';
      $('#secFix').onclick = () => { try { sessionStorage.setItem('cfgTab', 'sec'); } catch {} $('#cfgBtn').click(); };
    } else b.hidden = true;
  };
  async function fetchSec() { try { cur = await api('/api/security'); const old = window.secTok; window.secTok = cur.widgetToken || ''; banner(cur); if (old !== undefined && old !== window.secTok) document.dispatchEvent(new Event('sectok')); } catch {} return cur; }
  fetchSec();
  window.secLoad = async function () {
    const c = await fetchSec(); if (!c || !$('#secList')) return;
    const li = (ok, t) => `<li class="${ok ? 'ok' : 'bad'}"><b aria-hidden="true">${ok ? '✓' : '!'}</b> ${t}</li>`;
    $('#secList').innerHTML = li(c.password, c.password ? 'Un mot de passe protège la cave.' : 'Aucun mot de passe.')
      + li(!c.lan || c.password, c.lan ? 'Le serveur écoute sur le réseau (' + esc2(c.host) + ').' : 'Le serveur n\'écoute que sur cet ordinateur.')
      + li(c.https, c.https ? 'Cette page est servie en HTTPS.' : 'Cette page est en HTTP : le mot de passe circule sans chiffrement sur le réseau. Utilisez l\'adresse https:// si vous en avez une.')
      + li(c.encrypted, c.encrypted ? 'Les copies Samba sont chiffrées.' : 'Les copies Samba ne sont pas chiffrées (Configuration &gt; Données &gt; Samba).')
      + `<li class="ok"><b aria-hidden="true">i</b> ${c.sessions} session(s) ouverte(s).</li>`;
    $('#secHttps').checked = !!c.httpsOnly;
    $('#secTok').textContent = c.widgetToken || 'aucun'; $('#secTokDel').hidden = !c.widgetToken; if ((window.secTok || '') !== (c.widgetToken || '')) { window.secTok = c.widgetToken || ''; document.dispatchEvent(new Event('sectok')); }
    $('#secEv').innerHTML = c.events.length ? c.events.map(l => '<li>' + esc2(l.replace('[sécurité] ', '')) + '</li>').join('') : '<li class="muted">Aucun événement pour l\'instant.</li>';
  };
  const say = (t, bad) => { const m = $('#secMsg'); if (m) { m.textContent = t; m.style.color = bad ? 'var(--st-bad)' : ''; } };
  const post = async b => { try { await api('/api/security', 'POST', b); say('Enregistré.'); } catch (e) { say(e.message, true); } await window.secLoad(); if (window.wRefreshCode) window.wRefreshCode(); };
  if ($('#secHttps')) {
    $('#secHttps').onchange = e => post({ httpsOnly: e.target.checked });
    $('#secTokNew').onclick = () => { if (!cur || !cur.widgetToken || confirm('Générer un nouveau jeton : le widget Jeedom / Home Assistant actuel cessera de fonctionner tant que vous ne l\'aurez pas mis à jour. Continuer ?')) post({ widgetToken: 'new' }); };
    $('#secTokDel').onclick = () => post({ widgetToken: '' });
    $('#secRevoke').onclick = async () => { try { const r = await api('/api/sessions/revoke', 'POST', {}); say(r.closed + ' autre(s) session(s) fermée(s).'); } catch (e) { say(e.message, true); } window.secLoad(); };
  }
})();
