/* © 2026 Aymeric Barthaux-Pavlin. Licence AGPL-3.0. */
/* Configuration > Liste de course : niveau, seuils, catégories et appellations suivies, ajouts personnels. */
(() => {
  const $ = s => document.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const PR = { 1: 'indispensable', 2: 'important', 3: 'complément' };
  let cfg = null;
  const catOptions = sel => window.Accord.shopCats().map(c => `<option ${c === sel ? 'selected' : ''}>${esc(c)}</option>`).join('');
  const rowHtml = (c = {}) => `<tr class="scRow"><td><input type="text" class="scA" maxlength="80" value="${esc(c.a || '')}" placeholder="ex. Bandol rouge" aria-label="Nom"></td>
    <td><input type="text" class="scKw" maxlength="200" value="${esc(Array.isArray(c.kw) ? c.kw.join(', ') : c.kw || '')}" placeholder="ex. bandol, mourvèdre" aria-label="Mots-clés"></td>
    <td><select class="scCat" aria-label="Catégorie">${catOptions(c.cat || 'Mes ajouts')}</select></td>
    <td><select class="scPrio" aria-label="Priorité">${[1, 2, 3].map(p => `<option value="${p}" ${+c.prio === p || (!c.prio && p === 2) ? 'selected' : ''}>${PR[p]}</option>`).join('')}</select></td>
    <td><button type="button" class="btnlike scDel" aria-label="Supprimer cette ligne">×</button></td></tr>`;
  function fill(c) {
    cfg = c; $('#scFr').checked = !!c.fr; $('#scLevel').value = c.level; $('#scMin').value = c.minStock; $('#scLow').value = c.low;
    const A = window.Accord, cats = [...new Set(A.ESSENTIALS.map(e => e.cat))];
    $('#scCats').innerHTML = cats.map(k => `<label><input type="checkbox" data-cat="${esc(k)}" ${c.off.includes(k) ? '' : 'checked'}> ${esc(k)}</label>`).join('');
    $('#scItems').innerHTML = cats.map(k => `<details class="scG"><summary>${esc(k)}</summary>${A.ESSENTIALS.filter(e => e.cat === k).map(e => `<label class="scI"><input type="checkbox" data-item="${esc(e.a)}" ${c.skip.includes(e.a) ? '' : 'checked'}> <span>${esc(e.a)} <em class="muted">${PR[e.prio]}</em></span></label>`).join('')}</details>`).join('');
    $('#scCustom').innerHTML = c.custom.map(rowHtml).join('');
  }
  const collect = () => ({
    fr: $('#scFr').checked, level: +$('#scLevel').value, minStock: +$('#scMin').value || 1, low: Math.max(0, +$('#scLow').value || 0),
    pin: cfg && cfg.pin ? cfg.pin : [],
    off: [...document.querySelectorAll('[data-cat]')].filter(i => !i.checked).map(i => i.dataset.cat),
    skip: [...document.querySelectorAll('[data-item]')].filter(i => !i.checked).map(i => i.dataset.item),
    custom: [...document.querySelectorAll('.scRow')].map(r => ({ a: r.querySelector('.scA').value.trim(), kw: r.querySelector('.scKw').value, cat: r.querySelector('.scCat').value, prio: +r.querySelector('.scPrio').value })).filter(c => c.a && c.kw.trim())
  });
  window.shopCfgLoad = async () => {
    try { const s = await api('/api/settings'); fill(s.shop || { level: 1, minStock: 1, low: 1, off: [], skip: [], custom: [] }); $('#scMsg').textContent = ''; }
    catch (e) { $('#scMsg').textContent = 'Lecture impossible : ' + e.message; }
  };
  const root = $('#scPanel'); if (!root) return;
  root.addEventListener('click', async e => {
    if (e.target.id === 'scAdd') { $('#scCustom').insertAdjacentHTML('beforeend', rowHtml()); $('#scCustom').lastElementChild.querySelector('.scA').focus(); return; }
    if (e.target.closest('.scDel')) { e.target.closest('tr').remove(); return; }
    if (e.target.id === 'scAll') { root.querySelectorAll('[data-cat],[data-item]').forEach(i => i.checked = true); return; }
    if (e.target.id === 'scDef') { fill({ level: 1, minStock: 1, low: 1, off: [], skip: [], custom: [] }); $('#scMsg').textContent = 'Valeurs par défaut rétablies : cliquez sur Enregistrer pour les appliquer.'; return; }
    if (e.target.id === 'scSave') {
      try { const r = await api('/api/settings', 'POST', { shop: collect() }); cfg = r.shop; window.Accord.setShopCfg(cfg); fill(cfg); $('#scMsg').textContent = 'Enregistré : la liste de course est à jour.'; toast('Liste de course enregistrée'); }
      catch (err) { $('#scMsg').textContent = 'Échec : ' + err.message; }
    }
  });
})();
