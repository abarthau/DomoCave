/* Invités habituels et leurs goûts : la Carte Invité reconnaît le prénom saisi par l'invité et lui propose des vins adaptés. */
(() => {
  const btn = $('#gtBtn'), dlg = $('#gtDlg'), body = $('#gtBody'); if (!btn || !dlg) return;
  let list = [], edit = null;
  const COLS = ['rouge', 'blanc', 'rosé', 'effervescent'], cap = v => v.charAt(0).toUpperCase() + v.slice(1);
  (function css() {
    const st = document.createElement('style');
    st.textContent = `#gtDlg{border:0;border-radius:18px;padding:20px 22px;width:min(720px,94vw);max-height:90vh;overflow:auto;background:var(--card);color:var(--ink);box-shadow:0 24px 60px rgba(0,0,0,.35)}#gtDlg::backdrop{background:rgba(10,14,18,.55);backdrop-filter:blur(2px)}
#gtDlg h3{margin:0 0 8px}#gtDlg .muted{color:var(--muted)}#gtDlg ul.gtL{list-style:none;margin:8px 0;padding:0;display:grid;gap:8px}#gtDlg ul.gtL li{display:flex;gap:10px;justify-content:space-between;align-items:center;flex-wrap:wrap;padding:10px 12px;border:1px solid var(--line);border-radius:10px}
#gtDlg label{display:block;margin:8px 0 3px;font-weight:600}#gtDlg input[type=text],#gtDlg textarea{width:100%;box-sizing:border-box;background:var(--field);color:var(--ink);border:1px solid var(--line);border-radius:8px;padding:7px 9px;font:inherit}
#gtDlg .gtCh{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0}#gtDlg .gtCh label{display:inline-flex;align-items:center;gap:5px;margin:0;padding:4px 10px;border:1px solid var(--line);border-radius:999px;font-weight:500;cursor:pointer}
#gtDlg .gtSg{display:flex;flex-wrap:wrap;gap:5px;margin:4px 0}#gtDlg .gtSg button{padding:2px 9px;font-size:12.5px;font-weight:500;border-radius:999px}
#gtDlg .gtSt{border-left:4px solid #8a6d1f;padding-left:10px;margin-top:8px}#gtDlg .gtRow{display:flex;flex-wrap:wrap;gap:10px}#gtDlg .gtRow label{flex:1 1 200px}#gtDlg select,#gtDlg input[type=number]{width:100%;box-sizing:border-box;background:var(--field);color:var(--ink);border:1px solid var(--line);border-radius:8px;padding:7px 9px;font:inherit;margin-top:3px}
#gtDlg .gtAct{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;margin-top:14px}#gtDlg .gtLike{border-left:4px solid #2f9a55;padding-left:10px}#gtDlg .gtNo{border-left:4px solid #b9402f;padding-left:10px}#gtDlg .gtPv{margin-top:10px;padding:10px 12px;border:1px dashed var(--line);border-radius:10px}`;
    document.head.appendChild(st);
  })();
  const esc2 = v => esc(v == null ? '' : v);
  async function load2() { try { list = await api('/api/guest-tastes'); } catch (e) { list = []; } btn.querySelector('b').textContent = list.length ? '(' + list.length + ')' : ''; }
  function sum(g) {
    const l = [...(g.likeColors || []).map(cap), ...(g.like || [])], d = [...(g.dislikeColors || []).map(cap), ...(g.dislike || [])];
    const STL = { fruite: 'fruité', boise: 'boisé', epice: 'épicé', mineral: 'minéral', floral: 'floral', frais: 'frais', rond: 'rond', tannique: 'tannique' };
    l.push(...(g.styleLike || []).map(k => STL[k])); d.push(...(g.styleDislike || []).map(k => STL[k]));
    if (g.sweet === 'dry') l.push('sec'); if (g.sweet === 'sweet') l.push('moelleux'); if (g.body === 'light') l.push('léger'); if (g.body === 'strong') l.push('puissant'); if (g.body === 'medium') l.push('alcool modéré');
    if (g.maxPrice) l.push('≤ ' + g.maxPrice + ' €'); if (g.minVintage) l.push('≥ ' + g.minVintage); if (g.ready === 'ready') l.push('prêts à boire');
    return (g.self ? '<b>🆕 Créée par l\'invité</b> · ' : g.selfAt ? '<b>✎ Modifiée par l\'invité</b> · ' : '') + (l.length ? '👍 ' + esc2(l.join(', ')) : '') + (l.length && d.length ? ' · ' : '') + (d.length ? '👎 ' + esc2(d.join(', ')) : '') || '<span class="muted">Aucun goût renseigné</span>';
  }
  function drawList() {
    edit = null;
    body.innerHTML = `<p class="muted">Enregistrez vos invités habituels et ce qu'ils aiment ou non. Sur la Carte Invité, quand l'invité saisit son prénom, la carte lui propose des vins adaptés (à boire maintenant, sans ce qu'il n'aime pas). Un prénom seul suffit s'il est unique.</p>
      ${list.length ? '<ul class="gtL">' + list.map(g => `<li><div><b>${esc2(g.name)}</b>${(g.aliases || []).length ? ' <span class="muted">(' + esc2(g.aliases.join(', ')) + ')</span>' : ''}<br><span class="sm">${sum(g)}</span></div><div><button type="button" data-e="${esc2(g.id)}">Modifier</button> ${g.prev ? `<button type="button" data-r="${esc2(g.id)}" title="Revenir aux préférences d'avant la modification par l'invité">Restaurer</button> ` : ''}<button type="button" data-d="${esc2(g.id)}">Supprimer</button></div></li>`).join('') + '</ul>' : '<p class="muted">Aucun invité enregistré.</p>'}
      <div class="gtAct"><button type="button" data-x="close">Fermer</button><button type="button" class="primary" data-x="new">+ Ajouter un invité</button></div>`;
  }
  function pool() {   // suggestions tirées de la cave : régions, appellations, cépages les plus présents
    const c = new Map(); for (const b of S.bottles.filter(b => b.status === 'in')) for (const k of [b.region, b.appellation, ...String(b.grape || '').split(/[,;/&]| et /i)]) { const v = String(k || '').trim(); if (v) c.set(v, (c.get(v) || 0) + 1); }
    return [...c].sort((a, b) => b[1] - a[1]).slice(0, 14).map(x => x[0]);
  }
  function drawEdit(g) {
    edit = g; const P = pool(), chips = (name, sel) => COLS.map(c => `<label><input type="checkbox" name="${name}" value="${c}"${(sel || []).includes(c) ? ' checked' : ''}> ${cap(c)}</label>`).join('');
    const STY = { fruite: 'Fruité', boise: 'Boisé', epice: 'Épicé', mineral: 'Minéral', floral: 'Floral', frais: 'Frais / vif', rond: 'Rond / souple', tannique: 'Tannique' }, sty = (n, sel) => Object.entries(STY).map(([k, v]) => `<label><input type="checkbox" name="${n}" value="${k}"${(sel || []).includes(k) ? ' checked' : ''}> ${v}</label>`).join('');
    const sg = f => `<div class="gtSg" data-for="${f}">${P.map(v => `<button type="button" data-s="${esc2(v)}">+ ${esc2(v)}</button>`).join('')}</div>`;
    body.innerHTML = `<form id="gtForm"><label for="gtN">Prénom (ou nom)</label><input id="gtN" type="text" maxlength="60" required value="${esc2(g.name || '')}" placeholder="ex. Léa">
      <label for="gtA">Autres façons de l'écrire (facultatif)</label><input id="gtA" type="text" value="${esc2((g.aliases || []).join(', '))}" placeholder="ex. Léa M, Léo (séparés par des virgules)">
      <div class="gtLike"><label>👍 Ce qu'il/elle aime : couleurs</label><div class="gtCh">${chips('lc', g.likeColors)}</div>
        <label for="gtL">Autres goûts (régions, appellations, cépages, mots comme « boisé »…)</label><input id="gtL" type="text" value="${esc2((g.like || []).join(', '))}" placeholder="ex. Bordeaux, Pinot noir, Sancerre">${sg('gtL')}</div>
      <div class="gtNo"><label>👎 Ce qu'il/elle n'aime pas : couleurs</label><div class="gtCh">${chips('dc', g.dislikeColors)}</div>
        <label for="gtD">À éviter (jamais proposé)</label><input id="gtD" type="text" value="${esc2((g.dislike || []).join(', '))}" placeholder="ex. liquoreux, Chardonnay">${sg('gtD')}</div>
      <div class="gtSt"><label>🎯 Style recherché</label>
        <div class="gtRow"><label>Sucrosité<select id="gtSw"><option value="">Indifférent</option><option value="dry"${g.sweet === 'dry' ? ' selected' : ''}>Sec uniquement (pas de moelleux / liquoreux)</option><option value="sweet"${g.sweet === 'sweet' ? ' selected' : ''}>Aime les moelleux / liquoreux</option></select></label>
        <label>Corps / alcool<select id="gtBd"><option value="">Indifférent</option><option value="light"${g.body === 'light' ? ' selected' : ''}>Plutôt léger (12,5 % et moins)</option><option value="medium"${g.body === 'medium' ? ' selected' : ''}>Alcool modéré (12 à 13,9 %)</option><option value="strong"${g.body === 'strong' ? ' selected' : ''}>Plutôt puissant (14 % et plus)</option></select></label>
        <label>Maturité<select id="gtRd"><option value="">Par défaut (prêts, un peu de garde)</option><option value="ready"${g.ready === 'ready' ? ' selected' : ''}>Prêts à boire seulement</option><option value="any"${g.ready === 'any' ? ' selected' : ''}>Ouvert aux vins à garder</option></select></label></div>
        <label>Aime (cocher)</label><div class="gtCh">${sty('sl', g.styleLike)}</div>
        <label>N'aime pas (cocher)</label><div class="gtCh">${sty('sd', g.styleDislike)}</div>
        <div class="gtRow"><label>Budget max par bouteille (€)<input id="gtPx" type="number" min="0" max="9999" value="${g.maxPrice || ''}" placeholder="aucun"></label>
        <label>Millésime minimum<input id="gtMv" type="number" min="0" max="2100" value="${g.minVintage || ''}" placeholder="aucun"></label></div>
        <p class="muted sm">Indicatif : le style se déduit de la dégustation, de l'alcool et du nom de la fiche, plus une petite table de cépages/appellations connus (ex. Syrah, Cahors = tanniques ; Gamay, Muscadet = légers). Aucune donnée n'est inventée : un vin dont la fiche est vide n'est ni favorisé ni écarté, sauf si cépage/appellation le décrit. Le budget et les remarques ne sont jamais visibles par l'invité.</p></div>
      <label for="gtNt">Remarque personnelle (jamais montrée à l'invité)</label><textarea id="gtNt" rows="2" maxlength="500" placeholder="ex. allergique aux sulfites, préfère les vins légers">${esc2(g.note || '')}</textarea>
      <div id="gtPv" class="gtPv" hidden></div>
      <div class="gtAct"><button type="button" data-x="cancel">Annuler</button><button type="button" data-x="preview"${g.id ? '' : ' hidden'}>Aperçu des vins proposés</button><button type="submit" class="primary">Enregistrer</button></div></form>`;
    body.querySelector('#gtN').focus();
  }
  const val = () => ({ id: edit && edit.id, name: body.querySelector('#gtN').value.trim(), aliases: body.querySelector('#gtA').value, like: body.querySelector('#gtL').value, dislike: body.querySelector('#gtD').value, note: body.querySelector('#gtNt').value, likeColors: [...body.querySelectorAll('[name=lc]:checked')].map(x => x.value), dislikeColors: [...body.querySelectorAll('[name=dc]:checked')].map(x => x.value),
    styleLike: [...body.querySelectorAll('[name=sl]:checked')].map(x => x.value), styleDislike: [...body.querySelectorAll('[name=sd]:checked')].map(x => x.value), sweet: body.querySelector('#gtSw').value, body: body.querySelector('#gtBd').value, ready: body.querySelector('#gtRd').value, maxPrice: body.querySelector('#gtPx').value, minVintage: body.querySelector('#gtMv').value });
  async function preview() {
    const v = val(), box = body.querySelector('#gtPv'); box.hidden = false; box.textContent = 'Calcul…';
    try {
      const [r, m] = await Promise.all([fetch('/api/menu/for?who=' + encodeURIComponent(v.name)).then(x => x.json()), fetch('/api/menu').then(x => x.json())]);
      const w = new Map((m.wines || []).map(x => [x.k, x]));
      box.innerHTML = r.picks.length ? '<b>La carte proposera :</b><ul>' + r.picks.map(p => { const x = w.get(p.k); return x ? `<li>${esc2(x.name)}${x.vintage ? ' ' + esc2(x.vintage) : ''}${p.why.length ? ' <span class="muted">— ' + esc2(p.why.join(', ')) + '</span>' : ''}</li>` : ''; }).join('') + '</ul><p class="muted sm">Calculé sur la dernière version enregistrée.</p>' : '<span class="muted">Aucune proposition pour le moment (enregistrez d\'abord, vérifiez l\'option « Proposer des vins selon les goûts » dans Configuration &gt; Carte Invité, et les goûts renseignés).</span>';
    } catch (e) { box.textContent = 'Aperçu impossible : ' + e.message; }
  }
  btn.addEventListener('click', async () => { await load2(); drawList(); if (!dlg.open) dlg.showModal(); });
  dlg.addEventListener('click', async e => {
    const t = e.target; if (t === dlg) return dlg.close();
    const x = t.closest('[data-x]'), s = t.closest('[data-s]'), ed = t.closest('[data-e]'), re = t.closest('[data-r]'), de = t.closest('[data-d]');
    if (s) { const f = s.parentElement.dataset.for, inp = body.querySelector('#' + f), cur = inp.value.split(/[,;]/).map(a => a.trim()).filter(Boolean); if (!cur.some(c => c.toLowerCase() === s.dataset.s.toLowerCase())) cur.push(s.dataset.s); inp.value = cur.join(', '); return; }
    if (re) { try { await api('/api/guest-tastes', 'POST', { id: re.dataset.r, restore: true }); await load2(); drawList(); toast('Préférences restaurées'); } catch (er) { toast(er.message); } return; }
    if (ed) return drawEdit(list.find(g => g.id === ed.dataset.e) || {});
    if (de) { const g = list.find(g => g.id === de.dataset.d); if (g && confirm('Supprimer « ' + g.name + ' » ?')) { try { await api('/api/guest-tastes/' + g.id, 'DELETE'); await load2(); drawList(); } catch (er) { toast(er.message); } } return; }
    if (!x) return;
    if (x.dataset.x === 'close') dlg.close(); else if (x.dataset.x === 'new') drawEdit({}); else if (x.dataset.x === 'cancel') drawList(); else if (x.dataset.x === 'preview') preview();
  });
  dlg.addEventListener('submit', async e => {
    if (e.target.id !== 'gtForm') return; e.preventDefault();
    try { const g = await api('/api/guest-tastes', 'POST', val()); toast('Invité enregistré'); await load2(); drawEdit(g); const b2 = body.querySelector('#gtPv'); b2.hidden = false; b2.innerHTML = '<span class="muted">Enregistré ✓ — vous pouvez voir l\'aperçu des vins proposés.</span>'; } catch (er) { toast(er.message); }
  });
  load2();
})();
