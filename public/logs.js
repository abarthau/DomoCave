/* © 2026 Aymeric Barthaux-Pavlin. Licence AGPL-3.0. */
/* ---------- Journal de débogage : erreurs du navigateur envoyées au serveur + fenêtre de consultation ---------- */
(function () {
  const sent = new Set();
  const report = msg => {
    msg = String(msg).slice(0, 800); if (sent.has(msg) || sent.size > 30) return; sent.add(msg);
    try { fetch('/api/log', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ msg, page: location.pathname }), keepalive: true }).catch(() => {}); } catch {}
  };
  window.addEventListener('error', e => report(`${e.message} (${(e.filename || '').split('/').pop()}:${e.lineno}:${e.colno})`));
  window.addEventListener('unhandledrejection', e => report('Promesse rejetée : ' + ((e.reason && (e.reason.stack || e.reason.message)) || e.reason)));
  const dlg = document.querySelector('#cfgDialog'); if (!dlg || !dlg.querySelector('#logText')) return;
  const pre = dlg.querySelector('#logText'), lvl = dlg.querySelector('#logLevel'), info = dlg.querySelector('#logInfo');
  let lines = [];
  const load = async () => {
    pre.textContent = 'Chargement…';
    try {
      const r = await fetch('/api/logs?n=400&level=' + lvl.value).then(r => r.json());
      lines = r.lines; info.textContent = `Fichier : ${r.file} · niveau d'enregistrement : ${r.level} (variable LOG_LEVEL=debug pour tout tracer)`;
      pre.textContent = lines.length ? lines.join('\n') : 'Journal vide pour ce niveau.';
      pre.scrollTop = pre.scrollHeight;
    } catch (e) { pre.textContent = 'Impossible de lire le journal : ' + e.message; }
  };
  window.logLoad = load;
  lvl.onchange = load; dlg.querySelector('#logRefresh').onclick = load;
  dlg.querySelector('#logCopy').onclick = async () => {
    try { await navigator.clipboard.writeText(lines.join('\n')); toast('Journal copié'); }
    catch { const r = document.createRange(); r.selectNodeContents(pre); const s = getSelection(); s.removeAllRanges(); s.addRange(r); toast('Sélectionné : faites Ctrl+C'); }
  };
})();
