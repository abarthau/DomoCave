/* © 2026 Aymeric Barthaux-Pavlin. Licence AGPL-3.0. */
/* Choix de l'habillage (skin) de l'application : mémorisé dans ce navigateur (caveCfg.skin), appliqué dès le chargement par un petit script dans l'en-tête. */
(function () {
  const SKINS = [{"id": "", "name": "Classique", "desc": "L'habillage d'origine : grenat et laiton", "sw": ["#eef0f3", "#ffffff", "#7b1f3d", "#c9a04a", "#1f7a68"]}, {"id": "chateau", "name": "Château", "desc": "Pierre et terre cuite, titres en serif", "sw": ["#efe9df", "#fbf8f2", "#8a3b1f", "#b88a2e", "#4d6b3a"]}, {"id": "champagne", "name": "Champagne", "desc": "Crème et or, lumineux", "sw": ["#f6f1e3", "#fffdf6", "#8a6a12", "#c9a04a", "#2f7d6b"]}, {"id": "bourgogne", "name": "Bourgogne", "desc": "Grenat profond, fond rosé", "sw": ["#f3ecee", "#ffffff", "#6b1230", "#b98f3a", "#3b6e8c"]}, {"id": "ardoise", "name": "Ardoise", "desc": "Gris-bleu de Loire, sobre", "sw": ["#e9eef2", "#ffffff", "#2f5f8a", "#b8923a", "#1f7a68"]}, {"id": "foret", "name": "Forêt", "desc": "Vert mousse du Rhône", "sw": ["#eaeee6", "#fbfcf8", "#4a6b2a", "#b98f3a", "#7a3b4f"]}, {"id": "contraste", "name": "Contraste élevé", "desc": "Noir et blanc, texte plus grand", "sw": ["#ffffff", "#ffffff", "#7a0019", "#7a4f00", "#005a4a"]}];
  const grid = document.getElementById('skinGrid'); if (!grid) return;
  const cur = () => { try { return (JSON.parse(localStorage.getItem('caveCfg') || '{}') || {}).skin || ''; } catch { return ''; } };
  const apply = id => {
    if (id) document.documentElement.dataset.skin = id; else delete document.documentElement.dataset.skin;
    try { const c = JSON.parse(localStorage.getItem('caveCfg') || '{}') || {}; if (id) c.skin = id; else delete c.skin; localStorage.setItem('caveCfg', JSON.stringify(c)); } catch {}
    paint();
    fetch('/api/menu-config', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ appSkin: id }) }).catch(() => {});   // mémorisé aussi sur le serveur : la carte invité peut « coller » à l'habillage de l'application
  };
  const paint = () => { const c = cur(); grid.innerHTML = SKINS.map(s => `<button type="button" class="skinOpt" data-skin="${s.id}" aria-pressed="${s.id === c}"><span class="skinSw">${s.sw.map(x => `<i style="background:${x}"></i>`).join('')}</span><b>${s.name}</b><small>${s.desc}</small></button>`).join(''); };
  grid.addEventListener('click', e => { const b = e.target.closest('[data-skin]'); if (b) apply(b.dataset.skin); });
  window.skinPaint = paint; paint();
  // synchronisation unique à l'ouverture : l'habillage déjà choisi sur ce navigateur est aussi enregistré sur le serveur
  fetch('/api/menu-config').then(r => r.ok ? r.json() : null).then(m => { if (m && (m.appSkin || '') !== cur()) apply(cur()); }).catch(() => {});
})();
