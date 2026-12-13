/* © 2026 Aymeric Barthaux-Pavlin. Licence AGPL-3.0. */
/* ---------- Benne à verre : bouteilles bues et fiches supprimées, récupérables ou à vider sur demande ---------- */
(function () {
  const N = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const DOT = { rouge: '#7b1f3d', blanc: '#d9c36a', 'rosé': '#e39aa6', effervescent: '#8fb06a' };
  const AGES = [[0, 'sans condition d\'âge'], [30, 'plus vieux que 1 mois'], [180, 'plus vieux que 6 mois'], [365, 'plus vieux que 1 an'], [730, 'plus vieux que 2 ans']];
  let f = 'all', q = '', sel = new Set(), show = 100, ask = null, msg = '';
  const fmt = t => { const d = Date.parse(t); return d ? new Date(d).toLocaleDateString((window.LOCALE || 'fr-FR')) : 'date inconnue'; };
  const items = () => {
    const out = [];
    for (const b of S.bottles) if (b.status === 'drunk') out.push({ b, kind: 'drunk', at: b.drunkAt || '' });
    for (const t of S.trash || []) out.push({ b: t, kind: 'deleted', at: t.deletedAt || '' });
    return out.sort((x, y) => (Date.parse(y.at) || 0) - (Date.parse(x.at) || 0));
  };
  const matching = (all, scope, days) => {                       // même règle que le serveur
    const cut = days ? Date.now() - days * 864e5 : null;
    return all.filter(x => (scope === 'all' || scope === x.kind) && (cut == null || (Date.parse(x.at) || 0) < cut));
  };

  window.benneLoad = function () {
    const host = document.getElementById('binBox'); if (!host) return;
    const all = items(), nd = all.filter(x => x.kind === 'drunk').length, nx = all.length - nd;
    sel = new Set([...sel].filter(id => all.some(x => x.b.id === id)));
    const list = all.filter(x => (f === 'all' || f === x.kind) && (!q || N([x.b.name, x.b.producer, x.b.appellation, x.b.vintage].join(' ')).includes(N(q))));
    const shown = list.slice(0, show);
    host.innerHTML = `<p class="muted">La benne à verre garde une trace des <b>bouteilles bues</b> et des <b>fiches supprimées</b>. Rien n'y est effacé tant que vous ne videz pas la benne ; chaque élément peut être remis en cave.</p>
      <div class="binsum"><div><strong>${nd}</strong> bue${nd > 1 ? 's' : ''}</div><div><strong>${nx}</strong> supprimée${nx > 1 ? 's' : ''}</div></div>
      ${msg ? `<p class="notice" role="status">${msg}</p>` : ''}
      <div class="binbar"><div class="chips" role="group" aria-label="Filtrer">${[['all', 'Tout (' + all.length + ')'], ['drunk', 'Bues (' + nd + ')'], ['deleted', 'Supprimées (' + nx + ')']].map(([k, t]) => `<button type="button" class="chip" data-f="${k}" aria-pressed="${f === k}">${t}</button>`).join('')}</div>
        <input type="search" id="binQ" placeholder="Rechercher un vin, un domaine…" value="${esc(q)}" aria-label="Rechercher dans la benne"></div>
      ${list.length ? `<div class="binact"><label><input type="checkbox" id="binAll"${list.every(x => sel.has(x.b.id)) ? ' checked' : ''}> Tout sélectionner (${list.length})</label>
        <button type="button" id="binRestore"${sel.size ? '' : ' disabled'}>Remettre en cave (${sel.size})</button><button type="button" id="binDelSel"${sel.size ? '' : ' disabled'}>Supprimer définitivement (${sel.size})</button></div>
      <ul class="binlist">${shown.map(x => `<li class="binrow"><label class="binck"><input type="checkbox" data-id="${esc(x.b.id)}"${sel.has(x.b.id) ? ' checked' : ''} aria-label="Sélectionner"></label>
          <i class="dot" style="background:${DOT[x.b.color] || '#7a8580'}"></i>
          <span class="bininfo"><b>${esc(x.b.name || '(sans nom)')}</b>${x.b.vintage ? ' ' + esc(x.b.vintage) : ''}<br><small class="muted">${esc([x.b.producer, x.b.appellation].filter(Boolean).join(' · '))}</small></span>
          <span class="binwhen"><span class="binbadge ${x.kind}">${x.kind === 'drunk' ? 'Bue' : 'Supprimée'}</span><br><small class="muted">${fmt(x.at)}</small></span>
          <button type="button" data-one="${esc(x.b.id)}" data-act="restore" title="${x.kind === 'drunk' ? 'Remettre cette bouteille en cave (non affectée)' : 'Restaurer cette fiche (non affectée)'}">Remettre</button></li>`).join('')}</ul>
      ${list.length > shown.length ? `<p><button type="button" id="binMore">Afficher plus (${list.length - shown.length} restants)</button></p>` : ''}`
      : `<p class="muted">${all.length ? 'Aucun élément ne correspond.' : 'La benne est vide.'}</p>`}
      <fieldset class="aibox"><legend>Vider la benne</legend>
        <p class="muted">Suppression <b>définitive</b> (une sauvegarde automatique est faite juste avant). Vider les bouteilles bues retire aussi ces dégustations de l'historique et des statistiques.</p>
        <p><label>Contenu à vider <select id="binScope"><option value="all">Tout (bues et supprimées)</option><option value="deleted">Seulement les fiches supprimées</option><option value="drunk">Seulement les bouteilles bues</option></select></label>
        <label>Âge <select id="binAge">${AGES.map(([d, t]) => `<option value="${d}">${t}</option>`).join('')}</select></label></p>
        ${ask ? `<div class="notice" role="alert"><b>${ask.count} élément${ask.count > 1 ? 's seront supprimés' : ' sera supprimé'} définitivement.</b> Cette action est irréversible (hors sauvegarde).
            <div class="actions"><button type="button" class="primary" id="binGo"${ask.count ? '' : ' disabled'}>Oui, vider</button><button type="button" id="binNo">Annuler</button></div></div>`
          : '<p><button type="button" id="binEmpty">Vider…</button></p>'}
      </fieldset>`;
    if (ask) { $('#binScope').value = ask.scope; $('#binAge').value = String(ask.days); }
    const redo = () => window.benneLoad();
    host.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { f = b.dataset.f; show = 100; redo(); });
    $('#binQ').oninput = e => { q = e.target.value; show = 100; const pos = e.target.selectionStart; redo(); const n = $('#binQ'); n.focus(); n.setSelectionRange(pos, pos); };
    host.querySelectorAll('[data-id]').forEach(c => c.onchange = () => { c.checked ? sel.add(c.dataset.id) : sel.delete(c.dataset.id); redo(); });
    if ($('#binAll')) $('#binAll').onchange = e => { list.forEach(x => e.target.checked ? sel.add(x.b.id) : sel.delete(x.b.id)); redo(); };
    if ($('#binMore')) $('#binMore').onclick = () => { show += 200; redo(); };
    const restore = async ids => { try { const r = await api('/api/trash/restore', 'POST', { ids }); sel.clear(); msg = `${r.restored} élément${r.restored > 1 ? 's' : ''} remis en cave (non affectés : à ranger depuis la vue tableau).`; await load(); } catch (e) { msg = esc(e.message); } redo(); };
    host.querySelectorAll('[data-one]').forEach(b => b.onclick = () => restore([b.dataset.one]));
    if ($('#binRestore')) $('#binRestore').onclick = () => restore([...sel]);
    if ($('#binDelSel')) $('#binDelSel').onclick = () => { ask = { ids: [...sel], count: sel.size, scope: 'all', days: 0 }; redo(); };
    if ($('#binEmpty')) $('#binEmpty').onclick = () => { const scope = $('#binScope').value, days = +$('#binAge').value; ask = { scope, days, count: matching(all, scope, days).length }; redo(); };
    if ($('#binNo')) $('#binNo').onclick = () => { ask = null; redo(); };
    if ($('#binGo')) $('#binGo').onclick = async () => {
      const a = ask; $('#binGo').disabled = true;
      try {
        await api('/api/snapshot', 'POST', { label: 'avant-vidage-benne' });
        const r = await api('/api/trash/purge', 'POST', a.ids ? { ids: a.ids } : { scope: a.scope, olderThanDays: a.days });
        msg = `${r.deleted + r.drunk} élément${r.deleted + r.drunk > 1 ? 's' : ''} supprimé${r.deleted + r.drunk > 1 ? 's' : ''} définitivement.`; sel.clear(); ask = null; await load();
      } catch (e) { msg = esc(e.message); ask = null; }
      redo();
    };
  };
})();
