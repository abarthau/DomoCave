/* Carte Invité : expérience des invités (réglages ⚙, langue, taille du texte, installation,
   aide au choix, surprise, filtres, comparaison, glisser entre les vins).
   Chaque fonction se règle dans l'appli principale : Configuration > Carte Invité > « Expérience des invités ».
   Aucune donnée n'est écrite sur le serveur : les réglages restent sur le téléphone de l'invité. */
(function () {
  'use strict';
  const flag = k => ((data.config && data.config.show) || {})[k] !== 0;

  /* ───────── Langue ───────── */
  const EN = {
    '🎁 Lié à vous': '🎁 Linked to you', 'Ajouter à ma sélection': 'Add to my picks', '✓ Dans votre sélection': '✓ In your picks', 'Ce vin est lié à vous : votre prénom figure dans les notes de votre hôte.': 'This wine is linked to you: your name appears in your host\'s notes.',
    'Statistiques Cave': 'Cellar statistics', 'Total': 'Total', 'Par couleur': 'By colour', 'Maturité du stock': 'Stock maturity', 'Par millésime': 'By vintage', 'Principales régions': 'Main regions', 'Principales appellations': 'Main appellations', 'Principaux cépages': 'Main grape varieties', 'Par pays': 'By country', 'Autres': 'Others', 'Rouge': 'Red', 'Blanc': 'White', 'Rosé': 'Rosé', 'Effervescent': 'Sparkling', 'Autre': 'Other', 'À attendre': 'Too young', 'À boire': 'Ready', 'Apogée': 'Peak', 'À boire vite': 'Drink soon', 'Dépassé': 'Past its best', 'Non renseigné': 'Unknown', 'cuvées': 'wines', 'bouteilles': 'bottles',
    '🌐 Rechercher sur internet plus d’infos sur ce vin': '🌐 Search the web for more about this wine', 'Recherche sur internet': 'Web search', 'Un lien en bas de chaque fiche lance une recherche internet sur le vin.': 'A link at the bottom of each sheet starts a web search for the wine.',
    'Choisis d’après vos goûts, prêts à boire.': 'Picked from your tastes, ready to drink.', 'Vous aimez : ': 'You like: ', 'Vins selon vos goûts': 'Wines for your tastes', 'Si votre prénom est connu de votre hôte, la carte vous propose des vins selon vos goûts.': 'If your host knows your name, the list suggests wines matching your tastes.',
    'Bienvenue !': 'Welcome!', 'Comment vous appelez-vous ? (facultatif)': 'What is your name? (optional)', 'Votre prénom sera montré à votre hôte quand vous sélectionnez un vin.': 'Your name will be shown to your host when you pick a wine.', 'Votre prénom': 'Your first name', 'Continuer': 'Continue', 'Passer': 'Skip', 'Votre prénom (facultatif)': 'Your first name (optional)', 'Utilisé pour vos sélections de vins.': 'Used for your wine picks.',
    'Chargement de la carte…': 'Loading the list…', 'Chercher un vin': 'Search a wine', 'Fiche du vin': 'Wine sheet', 'Réglages': 'Settings',
    '🍽 Quel vin pour ce plat ?': '🍽 Which wine with this dish?', 'Quel vin pour ce plat ?': 'Which wine with this dish?', '🗺 Carte de France': '🗺 Map of France', 'Carte de France': 'Map of France',
    '🧭 Aidez-moi à choisir': '🧭 Help me choose', 'Aidez-moi à choisir': 'Help me choose', '🎲 Surprenez-moi': '🎲 Surprise me', 'Surprenez-moi': 'Surprise me',
    'Chercher': 'Search', 'Idées de plats': 'Dish ideas', 'Un plat : magret, sushis, raclette…': 'A dish: duck breast, sushi, raclette…', 'Plat': 'Dish',
    'Fermer': 'Close', 'Fermer la fiche': 'Close the sheet', 'Tous': 'All', 'Effervescents': 'Sparkling', 'Blancs': 'Whites', 'Rosés': 'Rosés', 'Rouges': 'Reds', 'Autres': 'Others',
    'Vins blancs': 'White wines', 'Vins rosés': 'Rosé wines', 'Vins rouges': 'Red wines', 'Autres vins': 'Other wines',
    'À boire maintenant': 'Ready to drink', 'À son apogée': 'At its peak', 'À boire vite': 'Drink soon', 'À attendre': 'Keep waiting', 'Passé': 'Past its best',
    'À boire en ce moment': 'Drinking well right now', "Prêts maintenant, les plus pressés d'abord": 'Ready now, most urgent first',
    'Aucun vin ne correspond.': 'No wine matches.', 'La carte est vide pour le moment.': 'The list is empty for now.',
    'Note': 'Score', 'Appellation': 'Appellation', 'Région': 'Region', 'Pays': 'Country', 'Cépages': 'Grapes', 'Contenance': 'Size', 'Alcool': 'Alcohol', 'À boire': 'Drink', 'Service': 'Serving', 'Prix': 'Price',
    'Dégustation': 'Tasting', 'À table': 'With food', 'Avis': 'Review', 'Notes': 'Notes', 'Étiquette': 'Label',
    'Maturité': 'Maturity', 'Température de service': 'Serving temperature', 'Origine': 'Origin', "Accords en un coup d'œil": 'Pairings at a glance',
    'Aujourd’hui': 'Today',
    'Fromage': 'Cheese', 'Viande rouge': 'Red meat', 'Viande': 'Meat', 'Volaille': 'Poultry', 'Plat en sauce': 'Dish in sauce', 'Poisson': 'Fish', 'Fruits de mer': 'Seafood', 'Dessert': 'Dessert', 'Apéritif': 'Aperitif', 'Pâtes et pizza': 'Pasta and pizza', 'Légumes': 'Vegetables', 'Cuisine épicée': 'Spicy food', 'Gibier': 'Game', 'Foie gras': 'Foie gras',
    '⭐ Sélectionner ce vin': '⭐ Pick this wine', '★ Sélectionné : retirer': '★ Picked: remove', 'Voir toute la carte': 'See the whole list', 'Dans votre sélection': 'In your picks', 'Votre prénom (facultatif)': 'Your first name (optional)',
    "C'est noté : votre hôte voit que ce vin vous plaît.": 'Noted: your host can see you like this wine.', 'Vin retiré de votre sélection.': 'Wine removed from your picks.', 'Envoi…': 'Sending…',
    'Style de vin recherché': 'Wine style to look for', 'Règles appliquées': 'Rules applied', 'Notre meilleur choix': 'Our best choice', 'Aucun vin à proposer.': 'No wine to suggest.',
    'Excellent': 'Excellent', 'Très bon': 'Very good', 'Correct': 'Fair', 'Limite': 'Borderline',
    'Filtres ▾': 'Filters ▾', 'Filtres ▴': 'Filters ▴', 'Bulles': 'Bubbles', 'Réinitialiser': 'Reset', 'Toutes les régions': 'All regions', 'Tous les cépages': 'All grapes',
    'Qu’allez-vous manger ?': 'What are you eating?', 'Une couleur en tête ?': 'A colour in mind?', 'Les vins prêts à boire seulement ?': 'Only wines that are ready to drink?',
    'Peu importe': 'Anything', 'Rouge': 'Red', 'Blanc': 'White', 'Rosé': 'Rosé', 'Prêts à boire': 'Ready to drink', 'Recommencer': 'Start over', 'Retour': 'Back', 'Nos suggestions': 'Our suggestions',
    'Viande rouge ': 'Red meat', 'Pâtes, pizza': 'Pasta, pizza', 'Épicé': 'Spicy', 'Charcuterie, apéro': 'Charcuterie, aperitif', 'Légumes': 'Vegetables',
    'Aucun vin ne correspond à tous vos critères : voici les plus proches.': 'No wine fits every criterion: here are the closest.', 'Aucun vin disponible.': 'No wine available.',
    'Voir la fiche': 'See the sheet', 'Un autre ?': 'Another one?', 'Pourquoi pas celui-ci ?': 'Why not this one?',
    '⇄ Comparer avec un autre vin': '⇄ Compare with another wine', 'Annuler': 'Cancel', 'Comparer': 'Compare', 'Comparer deux vins': 'Compare two wines',
    'Couleur': 'Colour', 'Millésime': 'Vintage', 'Producteur': 'Producer', 'État': 'Status', 'Accords': 'Pairings', 'Quantité': 'Quantity',
    'Cette carte des vins est gérée avec DomoCave, l’application de gestion de cave à vin.': 'This wine list is managed with DomoCave, the wine cellar management app.',
    'Langue': 'Language', 'Taille du texte': 'Text size', 'Installer sur l’écran d’accueil': 'Add to home screen', 'Installer maintenant': 'Install now',
    '✓ Déjà installée sur cet appareil.': '✓ Already installed on this device.',
    "Touchez le bouton Partager de Safari (carré avec une flèche), puis « Sur l'écran d'accueil ».": 'Tap Safari’s Share button (square with an arrow), then “Add to Home Screen”.',
    'Ouvrez le menu ⋮ du navigateur, puis « Installer l’application » ou « Ajouter à l’écran d’accueil ».': 'Open the browser’s ⋮ menu, then “Install app” or “Add to Home screen”.',
    "L'installation demande une connexion sécurisée (https).": 'Installing requires a secure connection (https).',
    'Les noms des vins et les textes de votre hôte ne sont pas traduits.': 'Wine names and your host’s texts are not translated.',
    'Habillage': 'Theme', 'Choix de l’hôte': 'Host’s choice', 'Classique': 'Classic', 'Ardoise': 'Slate', 'Forêt': 'Forest', 'Contraste élevé': 'High contrast',
    '🤔 Lequel boire ? Aide à la décision': '🤔 Which one to drink? Decision help', 'Décider': 'Decide', 'Un plat ou une occasion : magret, apéritif, pizza…': 'A dish or occasion: duck, aperitif, pizza…',
    'Aucun plat': 'No dish', 'Pizza, pâtes': 'Pizza, pasta', 'Fonctionnalités de la carte': 'What this list can do', 'Aide': 'Help',
    'Petit': 'Small', 'Normal': 'Normal', 'Grand': 'Large', 'Très grand': 'Extra large', 'Vin précédent': 'Previous wine', 'Vin suivant': 'Next wine', 'Les vins prêts maintenant': 'Ready now'
  };
  const PAT = [
    [/^(\d+) vins? à la carte$/, (m) => m[1] + ' wine' + (m[1] > 1 ? 's' : '') + ' on the list'],
    [/^★ Ma sélection \((\d+)\)$/, m => '★ My picks (' + m[1] + ')'],
    [/^Nos (\d+) meilleurs choix$/, m => 'Our ' + m[1] + ' best choices'],
    [/^(\d+) vins?$/, m => m[1] + ' wine' + (m[1] > 1 ? 's' : '')],
    [/^Question (\d+) sur (\d+)$/, m => 'Question ' + m[1] + ' of ' + m[2]],
    [/^Choisissez le vin à comparer avec « (.*) »$/, m => 'Pick the wine to compare with “' + m[1] + '”'],
    [/^Filtres (\(\d+\) )?([▾▴])$/, m => 'Filters ' + (m[1] || '') + m[2]]
  ];
  let lang = LS.get('caveLang', 'fr') === 'en' ? 'en' : 'fr';
  const FRS = new WeakMap();           // nœud ou élément -> texte d'origine (français)
  function trText(s) {
    const k = s.trim(); if (!k) return s;
    let r = EN[k]; if (r === undefined) for (const [re, f] of PAT) { const m = k.match(re); if (m) { r = f(m); break; } }
    return r === undefined ? s : s.replace(k, r);
  }
  function tr(root) {
    if (lang !== 'en') return; root = root || document.body;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT); let n;
    while ((n = w.nextNode())) {
      if (n.nodeType === 3) {
        const p = n.parentElement; if (!p) continue;
        if (p.closest('script,style,.wine h3,.wine .det,.wine .y,dd,p.t,.pair span,#sheet .top h2,#sheet .meta,.aw h4,.aw .sm,.aw .why,table.cmp th,table.cmp td:not(:first-child),.dwN,.goName,#accChips,#accOut .pills,#accOut ul,#accOut h3:first-child,.pk,.pr,.qty,#title,#sub,#intro,#footnote')) { if (!p.closest('.st')) continue; }
        const o = FRS.has(n) ? FRS.get(n) : n.nodeValue, t = trText(o); if (t !== o) { FRS.set(n, o); n.nodeValue = t; }
      } else for (const a of ['placeholder', 'aria-label', 'title']) {
        if (!n.hasAttribute(a) || n.closest('.wine,.aw,#sheet .top,table.cmp td,#title')) continue;
        const key = 'f' + a, o = n[key] !== undefined ? n[key] : n.getAttribute(a), t = trText(o); if (t !== o) { n[key] = o; n.setAttribute(a, t); }
      }
    }
  }
  function untr() {
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT); let n;
    while ((n = w.nextNode())) {
      if (n.nodeType === 3) { if (FRS.has(n)) { n.nodeValue = FRS.get(n); FRS.delete(n); } }
      else for (const a of ['placeholder', 'aria-label', 'title']) { const key = 'f' + a; if (n[key] !== undefined) { n.setAttribute(a, n[key]); delete n[key]; } }
    }
  }
  window.trDom = tr;
  function setLang(l) {
    lang = l === 'en' ? 'en' : 'fr'; LS.set('caveLang', lang); document.documentElement.lang = lang; untr();
    chips(); render(); pkSync(); buildFilters(); tr(document.body);
    const s = $('#sheet'); if (s.open && curIdx >= 0 && data.wines[curIdx]) openSheet(data.wines[curIdx]);
    if ($('#helpSheet').open) helpStep(); if ($('#gearSheet').open) gearDraw(); if ($('#infoSheet').open) infoDraw();
  }

  /* ───────── Taille du texte ───────── */
  const SIZES = [['A', 0.92, 'Petit'], ['A', 1, 'Normal'], ['A', 1.14, 'Grand'], ['A', 1.3, 'Très grand']];
  let tz = +LS.get('caveTz', 1) || 1;
  const applyTz = () => document.documentElement.style.setProperty('--tz', String(tz));
  applyTz();

  /* ───────── Habillage (skin) choisi par l'invité ───────── */
  const SKN = [['', 'Classique', ['#eef0f3', '#ffffff', '#7b1f3d']], ['chateau', 'Château', ['#efe9df', '#fbf8f2', '#8a3b1f']], ['champagne', 'Champagne', ['#f6f1e3', '#fffdf6', '#8a6a12']], ['bourgogne', 'Bourgogne', ['#f3ecee', '#ffffff', '#6b1230']], ['ardoise', 'Ardoise', ['#e9eef2', '#ffffff', '#2f5f8a']], ['foret', 'Forêt', ['#eaeee6', '#fbfcf8', '#4a6b2a']], ['contraste', 'Contraste élevé', ['#ffffff', '#ffffff', '#7a0019']]];
  const guestSkin = () => { const v = LS.get('caveSkin', null); return typeof v === 'string' && SKN.some(x => x[0] === v) ? v : null; };
  function applySkin() { const v = guestSkin(); if (v === null) return; const r = document.documentElement; if (v) r.dataset.skin = v; else delete r.dataset.skin; }

  /* ───────── Installation (écran d'accueil) ───────── */
  let deferred = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; if ($('#gearSheet').open) gearDraw(); });
  window.addEventListener('appinstalled', () => { deferred = null; if ($('#gearSheet').open) gearDraw(); });
  try { if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {}); } catch {}
  const standalone = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  /* ───────── Fenêtre Réglages ───────── */
  function gearDraw() {
    const inst = standalone() ? '<p class="note">✓ Déjà installée sur cet appareil.</p>'
      : deferred ? '<button class="btn" type="button" id="instGo" style="width:100%">Installer maintenant</button>'
      : `<p class="note">${isIOS() ? "Touchez le bouton Partager de Safari (carré avec une flèche), puis « Sur l'écran d'accueil »." : 'Ouvrez le menu ⋮ du navigateur, puis « Installer l’application » ou « Ajouter à l’écran d’accueil ».'}</p>${window.isSecureContext ? '' : "<p class=\"note\">L'installation demande une connexion sécurisée (https).</p>"}`;
    const pk = data.config.opts && (data.config.opts.guestpick || data.config.opts.guestself), nm = LS.get('caveWho', '');
    $('#gearBody').innerHTML = `${pk ? `<h3>Votre prénom</h3><input id="gearWho" type="text" maxlength="30" value="${String(nm).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';')}" placeholder="Votre prénom (facultatif)" autocomplete="given-name" style="width:100%;min-height:42px;border-radius:10px;border:1px solid var(--line);background:var(--card);color:var(--ink);padding:0 12px;font-size:16px"><p class="note">Utilisé pour vos sélections de vins.</p>` : ''}${data.config.opts && data.config.opts.guestself && cleanName(nm).length >= 2 ? '<button class="btn" type="button" id="prefGo" style="width:100%;margin:6px 0">🎯 Mes préférences</button>' : ''}<h3>Langue</h3><div class="seg"><button class="chip" type="button" data-lg="fr" aria-pressed="${lang === 'fr'}">Français</button><button class="chip" type="button" data-lg="en" aria-pressed="${lang === 'en'}">English</button></div>
      <p class="note">Les noms des vins et les textes de votre hôte ne sont pas traduits.</p>
      <h3>Taille du texte</h3><div class="seg tsz">${SIZES.map(([t, z, n], i) => `<button class="chip" type="button" data-tz="${z}" aria-pressed="${Math.abs(tz - z) < 0.01}" aria-label="${n}" style="font-size:${13 + i * 3}px">${t}</button>`).join('')}</div>
      <h3>Habillage</h3><div class="skg"><button class="skb" type="button" data-sk="" data-host="1" aria-pressed="${guestSkin() === null}"><span>Choix de l’hôte</span></button>${SKN.map(([id, n, sw]) => `<button class="skb" type="button" data-sk="${id}" aria-pressed="${guestSkin() === id}"><i style="background:linear-gradient(90deg,${sw[0]} 0 34%,${sw[1]} 34% 67%,${sw[2]} 67%)"></i><span>${n}</span></button>`).join('')}</div>
      <h3>Installer sur l’écran d’accueil</h3>${inst}
      <h3 class="cvH"><img src="logo.svg" alt="" width="22" height="22" style="vertical-align:-5px;border-radius:6px;margin-right:6px">Domo<span class="cvV">Cave</span></h3><p class="note">Cette carte des vins est gérée avec DomoCave, l’application de gestion de cave à vin.</p>`;
    tr($('#gearBody'));
  }
  $('#gearBtn').addEventListener('click', () => { gearDraw(); openD('#gearSheet'); tr($('#gearSheet')); });
  $('#gearBody').addEventListener('change', e => { if (e.target.id === 'gearWho') { LS.set('caveWho', cleanName(e.target.value)); mineFetch(); tasteFetch(); } });
  $('#gearBody').addEventListener('click', async e => {
    if (e.target.closest('#prefGo')) { prefStart(); return; }
    const l = e.target.closest('[data-lg]'); if (l) { setLang(l.dataset.lg); gearDraw(); return; }
    const k = e.target.closest('[data-sk]'); if (k) { if (k.dataset.host) { LS.set('caveSkin', null); load().then(gearDraw).catch(() => {}); return; } LS.set('caveSkin', k.dataset.sk); applySkin(); gearDraw(); return; }
    const z = e.target.closest('[data-tz]'); if (z) { tz = +z.dataset.tz; LS.set('caveTz', tz); applyTz(); gearDraw(); return; }
    if (e.target.closest('#instGo') && deferred) { try { deferred.prompt(); await deferred.userChoice; } catch {} deferred = null; gearDraw(); }
  });

  /* ───────── Statistiques Cave : totaux agrégés fournis par le serveur (rubriques cochées par l'hôte) ───────── */
  (function () { const st = document.createElement('style'); st.textContent = '.webLnk{margin:14px 0 0;text-align:center;font-size:15px}.webLnk a{color:var(--wine);font-weight:600;text-decoration:underline;text-underline-offset:3px}'; document.head.appendChild(st); })();
  function statCss() {
    if (document.getElementById('statCss')) return;
    const st = document.createElement('style'); st.id = 'statCss';
    st.textContent = '#statBody .stC{margin:0 0 14px;padding:14px;border:1px solid var(--line);border-radius:16px;background:var(--card);color:var(--ink)}#statBody h3{margin:0 0 10px;font-size:16px}#statBody .stTot{display:flex;gap:10px}#statBody .stTot div{flex:1;text-align:center;padding:10px 6px;border-radius:12px;background:var(--chip)}#statBody .stTot b{display:block;font-size:30px;line-height:1.1;color:var(--wine)}#statBody .stTot span{font-size:14px;color:var(--soft)}#statBody .stDn{display:flex;align-items:center;gap:16px;flex-wrap:wrap}#statBody .stDn svg{width:130px;height:130px;flex:none}#statBody .stLg{list-style:none;margin:0;padding:0;display:grid;gap:5px;font-size:14px;flex:1 1 140px}#statBody .stLg i{display:inline-block;width:11px;height:11px;border-radius:3px;margin-right:7px;vertical-align:-1px}#statBody .stLg b{float:right;margin-left:10px}#statBody .stSt{display:flex;height:22px;border-radius:8px;overflow:hidden;margin:0 0 10px;background:var(--chip)}#statBody .stSt span{display:block;height:100%}#statBody .stBr{display:grid;grid-template-columns:minmax(80px,38%) 1fr auto;gap:4px 8px;align-items:center;font-size:14px}#statBody .stBr .stBar{display:block;height:12px;border-radius:6px;background:var(--chip);overflow:hidden}#statBody .stBr .stBar span{display:block;height:100%;background:var(--wine);border-radius:6px}#statBody .stBr .lb{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#statBody .stCol{display:flex;align-items:flex-end;gap:4px;height:130px}#statBody .stCol div{flex:1;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;height:100%;min-width:0}#statBody .stCol span{display:block;width:100%;background:var(--wine);border-radius:5px 5px 0 0;min-height:2px}#statBody .stCol em{font-style:normal;font-size:11px;color:var(--soft);margin-top:3px;white-space:nowrap}#statBody .stCol small{font-size:11px;color:var(--ink)}';
    document.head.appendChild(st);
  }
  const E2 = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const CAP = v => v ? v.charAt(0).toUpperCase() + v.slice(1) : v;
  function donut(parts) {
    const tot = parts.reduce((a, p) => a + p.n, 0) || 1; let off = 25;
    const arcs = parts.map(p => { const f = 100 * p.n / tot, a = `<circle cx="21" cy="21" r="15.9155" fill="none" stroke="${p.c}" stroke-width="7" stroke-dasharray="${f} ${100 - f}" stroke-dashoffset="${off}"/>`; off -= f; return a; }).join('');
    return `<div class="stDn"><svg viewBox="0 0 42 42" role="img" aria-label="Répartition"><circle cx="21" cy="21" r="15.9155" fill="none" stroke="var(--chip)" stroke-width="7"/>${arcs}<text x="21" y="22.5" text-anchor="middle" font-size="7" font-weight="700" fill="currentColor">${tot}</text></svg><ul class="stLg">${parts.map(p => `<li><i style="background:${p.c}"></i>${E2(p.t)}<b>${p.n}</b></li>`).join('')}</ul></div>`;
  }
  function bars(list) {
    const mx = Math.max(1, ...list.map(x => x.n));
    return `<div class="stBr">${list.map(x => `<span class="lb" title="${E2(x.k)}">${E2(x.k)}</span><span class="stBar"><span style="width:${Math.max(3, Math.round(100 * x.n / mx))}%${x.other ? ';background:var(--soft)' : ''}"></span></span><b>${x.n}</b>`).join('')}</div>`;
  }
  function columns(list) {
    let cols = list.map(x => ({ t: x.k.slice(2), n: x.n }));
    if (list.length > 14) { const g = new Map(); for (const x of list) { const y = Math.floor(+x.k / 5) * 5; g.set(y, (g.get(y) || 0) + x.n); } cols = [...g].sort((a, b) => a[0] - b[0]).map(([y, n]) => ({ t: String(y).slice(2) + '-' + String((y + 4) % 100).padStart(2, '0'), n })); }
    const mx = Math.max(1, ...cols.map(c => c.n));
    return `<div class="stCol" role="img" aria-label="Millésimes">${cols.map(c => `<div title="${c.t} : ${c.n}"><small>${c.n}</small><span style="height:${Math.max(3, Math.round(100 * c.n / mx * .8))}%"></span><em>${c.t}</em></div>`).join('')}</div>`;
  }
  function statDraw() {
    statCss(); const S0 = data.stats || {}, out = [], card = (t, h) => out.push(`<section class="stC"><h3>${t}</h3>${h}</section>`);
    if (S0.total) card('Total', `<div class="stTot"><div><b>${S0.total.bottles}</b><span>bouteilles</span></div><div><b>${S0.total.wines}</b><span>cuvées</span></div></div>`);
    if (S0.color && S0.color.length) card('Par couleur', donut(S0.color.map(x => ({ n: x.n, c: FILL[x.k] || FILL[''], t: x.k === 'autre' ? 'Autre' : CAP(x.k) }))));
    if (S0.mat) { const M = [['wait', 'À attendre', '#4b88c9'], ['now', 'À boire', '#2f9a55'], ['peak', 'Apogée', '#d4a82e'], ['soon', 'À boire vite', '#e2792a'], ['past', 'Dépassé', '#6b6b6b'], ['unk', 'Non renseigné', '#b9b2a8']].map(([k, t, c]) => ({ n: S0.mat[k] || 0, c, t })).filter(x => x.n); const tot = M.reduce((a, x) => a + x.n, 0) || 1; card('Maturité du stock', `<div class="stSt" role="img" aria-label="Maturité">${M.map(x => `<span style="width:${100 * x.n / tot}%;background:${x.c}" title="${E2(x.t)} : ${x.n}"></span>`).join('')}</div><ul class="stLg">${M.map(x => `<li><i style="background:${x.c}"></i>${x.t}<b>${x.n}</b></li>`).join('')}</ul>`); }
    if (S0.vintage && S0.vintage.length) card('Par millésime', columns(S0.vintage));
    if (S0.region && S0.region.length) card('Principales régions', bars(S0.region));
    if (S0.appell && S0.appell.length) card('Principales appellations', bars(S0.appell));
    if (S0.grape && S0.grape.length) card('Principaux cépages', bars(S0.grape));
    if (S0.country && S0.country.length) card('Par pays', bars(S0.country));
    $('#statBody').innerHTML = out.join('') || '<p class="note">Aucune statistique à afficher.</p>'; tr($('#statBody'));
  }
  $('#statBtn').addEventListener('click', () => { statDraw(); openD('#statSheet'); tr($('#statSheet')); });

  /* ───────── Dialogues : fermeture commune ───────── */
  for (const id of ['#helpSheet', '#surpSheet', '#cmpSheet', '#gearSheet', '#statSheet']) {
    const d = $(id); d.addEventListener('click', e => { if (e.target.closest('[data-close]') || e.target === d) closeD(d); });
  }

  /* ───────── Filtres combinables ───────── */
  const F = { now: false, bulles: false, region: '', grape: '' };
  const wf = (w, k) => w[k] || (w.d && w.d[k]) || '';
  const grapesOf = w => String(wf(w, 'grape')).split(/\s*[,;/&]\s*|\s+et\s+/i).map(x => x.trim()).filter(Boolean);
  window.fOk = function (w) {
    if (!flag('filtres')) return true;
    if (F.now) { const i = winInfo(w); if (!i || i.s !== 0) return false; }
    if (F.bulles && (w.color || '') !== 'effervescent') return false;
    if (F.region && String(wf(w, 'region')).trim() !== F.region) return false;
    if (F.grape && !grapesOf(w).some(g => norm(g) === norm(F.grape))) return false;
    return true;
  };
  function buildFilters() {
    const ws = data.wines.filter(listOk), regs = [...new Set(ws.map(w => String(wf(w, 'region')).trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));
    const gm = new Map(); ws.forEach(w => grapesOf(w).forEach(g => { if (!gm.has(norm(g))) gm.set(norm(g), g); }));
    const gs = [...gm.values()].sort((a, b) => a.localeCompare(b, 'fr'));
    if (F.region && !regs.includes(F.region)) F.region = ''; if (F.grape && !gs.some(g => norm(g) === norm(F.grape))) F.grape = '';
    const reg = $('#fReg'), gra = $('#fGra');
    reg.innerHTML = '<option value="">Toutes les régions</option>' + regs.map(r => `<option${r === F.region ? ' selected' : ''}>${esc(r)}</option>`).join(''); reg.hidden = !regs.length;
    gra.innerHTML = '<option value="">Tous les cépages</option>' + gs.map(g => `<option${norm(g) === norm(F.grape) ? ' selected' : ''}>${esc(g)}</option>`).join(''); gra.hidden = !gs.length;
    document.querySelectorAll('#fPanel [data-f]').forEach(b => b.setAttribute('aria-pressed', String(!!F[b.dataset.f])));
    tr($('#fbar'));
  }
  function fCount() { const n = F.now + F.bulles + !!F.region + !!F.grape; FRS.delete($('#fTog').firstChild); $('#fTog').firstChild.nodeValue = 'Filtres ' + (n ? '(' + n + ') ' : '') + ($('#fPanel').hidden ? '▾' : '▴'); }
  $('#fTog').addEventListener('click', () => { const h = $('#fPanel').hidden = !$('#fPanel').hidden; $('#fTog').setAttribute('aria-expanded', String(!h)); afterRender(); });
  $('#fPanel').addEventListener('click', e => {
    const b = e.target.closest('[data-f]'); if (b) { F[b.dataset.f] = !F[b.dataset.f]; b.setAttribute('aria-pressed', String(F[b.dataset.f])); render(); return; }
    if (e.target.closest('#fRaz')) { F.now = F.bulles = false; F.region = F.grape = ''; buildFilters(); render(); }
  });
  $('#fReg').addEventListener('change', e => { F.region = e.target.value; render(); });
  $('#fGra').addEventListener('change', e => { F.grape = e.target.value; render(); });

  /* ───────── Ordre des fiches (glisser) ───────── */
  let curIdx = -1;
  const order = () => { const seen = new Set(), o = []; document.querySelectorAll('#list .wine').forEach(e => { const k = +e.dataset.k; if (!seen.has(k)) { seen.add(k); o.push(k); } }); return o; };

  window.afterRender = function () {
    if (!flag('filtres')) { $('#fbar').hidden = true; mineBadges(); return; }
    $('#fbar').hidden = data.wines.length < 2;
    const n = new Set([...document.querySelectorAll('#list .wine')].map(e => e.dataset.k)).size;
    $('#fCnt').innerHTML = `${n} vin${n > 1 ? 's' : ''}`; fCount(); mineBadges();
    if (lang === 'en') tr(document.body);
  };
  /* ───────── Prénom de l'invité (facultatif), demandé à l'ouverture : utilisé pour la sélection ───────── */
  const cleanName = v => String(v || '').replace(/[\u0000-\u001f<>&"']/g, '').trim().slice(0, 30);
  let whoDone = false;
  function askWho() {
    if (whoDone) return; whoDone = true;
    if (!(data.config.opts && (data.config.opts.guestpick || data.config.opts.guestself)) || !data.wines.length || LS.get('caveWhoAsked', false)) return;
    if (!document.getElementById('whoCss')) {
      const st = document.createElement('style'); st.id = 'whoCss';
      st.textContent = '#whoSheet{border:0;padding:0;width:min(92vw,380px);border-radius:20px;background:var(--paper,#fff);color:var(--ink,#222);box-shadow:0 20px 60px rgba(0,0,0,.45)}#whoSheet::backdrop{background:rgba(15,10,8,.6);backdrop-filter:blur(2px)}#whoSheet form{padding:22px 20px 18px}#whoSheet h2{margin:0 0 6px;font-size:22px}#whoSheet p{margin:0 0 12px;color:var(--soft,#666);font-size:15px;line-height:1.4}#whoSheet label{display:block;font-weight:700;margin:0 0 6px}#whoSheet input{width:100%;min-height:46px;border-radius:12px;border:1px solid var(--line,#ccc);background:var(--card,#fff);color:var(--ink,#222);padding:0 12px;font-size:17px}#whoSheet .bt{display:flex;gap:8px;margin-top:14px}#whoSheet button{flex:1;min-height:46px;border-radius:12px;border:1px solid var(--wine,#6b1e37);background:var(--wine,#6b1e37);color:#fff;font-weight:700;font-size:16px;cursor:pointer}#whoSheet button.alt{background:transparent;color:var(--wine,#6b1e37)}';
      document.head.appendChild(st);
    }
    const d = document.createElement('dialog'); d.id = 'whoSheet'; d.setAttribute('aria-labelledby', 'whoT');
    d.innerHTML = '<form method="dialog"><h2 id="whoT">Bienvenue !</h2><p>Votre prénom sera montré à votre hôte quand vous sélectionnez un vin.</p><label for="whoIn">Comment vous appelez-vous ? (facultatif)</label><input id="whoIn" type="text" maxlength="30" autocomplete="given-name" placeholder="Votre prénom"><div class="bt"><button type="button" class="alt" id="whoSkip">Passer</button><button type="submit" id="whoOk">Continuer</button></div></form>';
    document.body.appendChild(d); d.querySelector('#whoIn').value = LS.get('caveWho', '') || '';
    const fin = async save => {
      const v = save ? cleanName(d.querySelector('#whoIn').value) : ''; if (v) LS.set('caveWho', v); LS.set('caveWhoAsked', true);
      const done = () => { if (d.open) d.close(); d.remove(); if (save) { mineFetch(); tasteFetch(); } };
      if (v.length >= 2 && data.config.opts && data.config.opts.guestself) {
        let me = null; try { const r = await fetch('/api/menu/me?who=' + encodeURIComponent(v)); if (r.ok) me = await r.json(); } catch (e) { /* hors ligne */ }
        if (me && !me.off) {
          const nm = E2(v);
          d.innerHTML = `<form method="dialog" id="whoGreet"><h2>${me.known ? 'Heureux de vous revoir' : 'Heureux de vous rencontrer'}, ${nm} !</h2><p>${me.known ? 'Voulez-vous consulter la carte ou ajuster vos goûts ?' : 'Souhaitez-vous consulter la carte, ou nous dire ce que vous aimez pour des suggestions sur mesure ?'}</p><div class="bt" style="flex-direction:column"><button type="button" id="gtCarte">📖 Consulter la carte</button><button type="button" class="alt" id="gtPref">🎯 Mettre à jour mes préférences</button></div></form>`;
          tr(d); d.querySelector('#gtCarte').addEventListener('click', done);
          d.querySelector('#gtPref').addEventListener('click', () => { done(); prefOpen(v, me.prefs || {}); }); return;
        }
      }
      done();
    };
    d.querySelector('form').addEventListener('submit', e => { e.preventDefault(); fin(true); });
    d.querySelector('#whoSkip').addEventListener('click', () => fin(false));
    d.addEventListener('cancel', () => LS.set('caveWhoAsked', true));      // Échap = passer
    d.showModal(); tr(d); setTimeout(() => d.querySelector('#whoIn').focus(), 50);
  }


  /* ───────── « Mes préférences » : l'invité renseigne ses goûts (champs de style uniquement) ───────── */
  const PSTY = [['fruite', 'Fruité'], ['boise', 'Boisé'], ['epice', 'Épicé'], ['mineral', 'Minéral'], ['floral', 'Floral'], ['frais', 'Frais / vif'], ['rond', 'Rond / souple'], ['tannique', 'Tannique']], PCOL = [['rouge', 'Rouge'], ['blanc', 'Blanc'], ['rose', 'Rosé'], ['effervescent', 'Effervescent']];
  function prefOpen(who, pf) {
    if (!document.getElementById('prefCss')) {
      const st = document.createElement('style'); st.id = 'prefCss';
      st.textContent = '#prefSheet{border:0;padding:0;width:min(94vw,440px);max-height:92vh;border-radius:20px;background:var(--paper,#fff);color:var(--ink,#222);box-shadow:0 20px 60px rgba(0,0,0,.45)}#prefSheet::backdrop{background:rgba(15,10,8,.6)}#prefSheet form{padding:20px 18px 16px}#prefSheet h2{margin:0 0 4px;font-size:21px}#prefSheet h3{margin:14px 0 6px;font-size:15px}#prefSheet p.n{margin:0 0 6px;color:var(--soft,#666);font-size:14px}#prefSheet .ch{display:flex;flex-wrap:wrap;gap:6px}#prefSheet .ch label{display:inline-flex;align-items:center;gap:6px;min-height:40px;padding:0 12px;border:1px solid var(--line,#ccc);border-radius:999px;background:var(--card,#fff);font-size:15px}#prefSheet select{width:100%;min-height:44px;border-radius:10px;border:1px solid var(--line,#ccc);background:var(--card,#fff);color:var(--ink,#222);padding:0 10px;font-size:16px;margin-bottom:6px}#prefSheet .bt{display:flex;gap:8px;margin-top:16px}#prefSheet button{flex:1;min-height:46px;border-radius:12px;border:1px solid var(--wine,#6b1e37);background:var(--wine,#6b1e37);color:#fff;font-weight:700;font-size:16px;cursor:pointer}#prefSheet button.alt{background:transparent;color:var(--wine,#6b1e37)}#prefSheet .msg{min-height:20px;margin:8px 0 0;font-size:14px}';
      document.head.appendChild(st);
    }
    document.getElementById('prefSheet')?.remove();
    const ck = (n, list, sel) => list.map(([k, v]) => `<label><input type="checkbox" name="${n}" value="${k}"${(sel || []).includes(k) ? ' checked' : ''}> ${v}</label>`).join(''), sl = (id, sel, opts) => `<select id="${id}">${opts.map(([k, v]) => `<option value="${k}"${sel === k ? ' selected' : ''}>${v}</option>`).join('')}</select>`;
    const d = document.createElement('dialog'); d.id = 'prefSheet'; d.setAttribute('aria-label', 'Mes préférences');
    d.innerHTML = `<form method="dialog"><h2>Mes préférences</h2><p class="n">${E2(who)} : ces choix servent à vous proposer des vins qui vous plaisent. Votre hôte peut les consulter.</p>
      <h3>👍 J'aime</h3><div class="ch">${ck('pl', PCOL, pf.likeColors)}</div><div class="ch" style="margin-top:6px">${ck('ps', PSTY, pf.styleLike)}</div>
      <h3>👎 Je n'aime pas</h3><div class="ch">${ck('pd', PCOL, pf.dislikeColors)}</div><div class="ch" style="margin-top:6px">${ck('pn', PSTY, pf.styleDislike)}</div>
      <h3>Sucrosité</h3>${sl('pfSw', pf.sweet, [['', 'Peu importe'], ['dry', 'Plutôt sec'], ['sweet', "J'aime les moelleux"]])}
      <h3>Degré d'alcool</h3>${sl('pfBd', pf.body, [['', 'Peu importe'], ['light', 'Plutôt léger, peu alcoolisé'], ['medium', 'Alcool modéré'], ['strong', 'Plutôt puissant, plus alcoolisé']])}
      <h3>Maturité</h3>${sl('pfRd', pf.ready, [['', 'Peu importe'], ['ready', 'Prêt à boire'], ['any', 'Ouvert aux vins à garder']])}
      <p class="msg" id="pfMsg" role="status"></p><div class="bt"><button type="button" class="alt" id="pfNo">Annuler</button><button type="submit" id="pfOk">Enregistrer</button></div></form>`;
    document.body.appendChild(d); tr(d);
    const vals = n => [...d.querySelectorAll(`[name=${n}]:checked`)].map(x => x.value);
    d.querySelector('#pfNo').addEventListener('click', () => { d.close(); d.remove(); });
    d.addEventListener('cancel', () => setTimeout(() => d.remove(), 0));
    d.querySelector('form').addEventListener('submit', async e => {
      e.preventDefault(); const ok = d.querySelector('#pfOk'), msg = d.querySelector('#pfMsg'); ok.disabled = true; msg.textContent = 'Envoi…';
      try {
        const r = await fetch('/api/menu/me', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ who, prefs: { likeColors: vals('pl'), styleLike: vals('ps'), dislikeColors: vals('pd'), styleDislike: vals('pn'), sweet: d.querySelector('#pfSw').value, body: d.querySelector('#pfBd').value, ready: d.querySelector('#pfRd').value } }) });
        const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Erreur');
        msg.textContent = 'Merci ! Vos préférences sont enregistrées.'; setTimeout(() => { d.close(); d.remove(); tasteFetch(); }, 900);
      } catch (er) { msg.textContent = er.message; ok.disabled = false; }
    });
    d.showModal();
  }
  async function prefStart() {
    const who = cleanName(LS.get('caveWho', '')); if (who.length < 2) return;
    let pf = {}; try { const r = await fetch('/api/menu/me?who=' + encodeURIComponent(who)); if (r.ok) { const j = await r.json(); if (!j.off) pf = j.prefs || {}; } } catch (e) { /* hors ligne */ }
    closeD('#gearSheet'); prefOpen(who, pf);
  }

  /* ───────── Vins liés à l'invité : son prénom figure dans les notes de l'hôte (le serveur ne renvoie que les clés) ───────── */
  let linkSet = new Set();
  window.cpLinked = k => linkSet.has(k);
  function mineCss() {
    if (document.getElementById('mineCss')) return;
    const st = document.createElement('style'); st.id = 'mineCss';
    st.textContent = '#tasteBox{margin:12px 16px;padding:14px;border:1px solid var(--brass,#b08d3c);border-radius:16px;background:var(--chip,#f6efe2);color:var(--ink,#222)}#tasteBox p{margin:0 0 8px;font-size:14px;color:var(--soft,#666)}#tasteBox ul{list-style:none;margin:0;padding:0;display:grid;gap:6px}#tasteBox li button{width:100%;text-align:left;min-height:42px;border-radius:10px;border:1px solid var(--line,#ccc);background:var(--card,#fff);color:var(--ink,#222);padding:6px 12px;font-size:15px;cursor:pointer}#tasteBox .mnTog{display:flex;width:100%;justify-content:space-between;align-items:center;gap:8px;background:none;border:0;padding:0 0 4px;margin:0;font:inherit;font-size:18px;font-weight:700;color:inherit;cursor:pointer;text-align:left;min-height:36px}#tasteBox .mnTog small{font-weight:400;color:var(--soft,#666);font-size:14px}#tasteBox #tasteBody[hidden]{display:none}#mineBox{margin:12px 16px;padding:14px;border:1px solid var(--brass,#b08d3c);border-radius:16px;background:var(--chip,#f6efe2);color:var(--ink,#222)}#mineBox .mnTog{display:flex;width:100%;justify-content:space-between;align-items:center;gap:8px;background:none;border:0;padding:0 0 4px;margin:0;font:inherit;font-size:18px;font-weight:700;color:inherit;cursor:pointer;text-align:left;min-height:36px}#mineBox .mnTog small{font-weight:400;color:var(--soft,#666);font-size:14px}#mineBox .chv{font-size:18px}#mineBox #mineBody[hidden]{display:none}#mineBox p{margin:0 0 8px;font-size:14px;color:var(--soft,#666)}#mineBox ul{list-style:none;margin:0 0 10px;padding:0;display:grid;gap:6px}#mineBox li button{width:100%;text-align:left;min-height:42px;border-radius:10px;border:1px solid var(--line,#ccc);background:var(--card,#fff);color:var(--ink,#222);padding:6px 12px;font-size:15px;cursor:pointer}#mineBox .add{width:100%;min-height:46px;border-radius:12px;border:1px solid var(--wine,#6b1e37);background:var(--wine,#6b1e37);color:#fff;font-weight:700;font-size:16px;cursor:pointer}#mineBox .add:disabled{background:transparent;color:var(--wine,#6b1e37)}.lnk{font-size:13px;white-space:nowrap}.lnkNote{margin:10px 0 0;padding:8px 12px;border-radius:10px;background:var(--chip,#f6efe2);font-size:14px}';
    document.head.appendChild(st);
  }
  function mineDraw() {
    mineCss(); let box = document.getElementById('mineBox');
    const who = cleanName(LS.get('caveWho', '')), ws = [...linkSet].map(k => data.wines.find(w => w.k === k)).filter(Boolean);
    if (!ws.length) { if (box) box.remove(); return; }
    if (!box) { box = document.createElement('section'); box.id = 'mineBox'; box.setAttribute('aria-label', 'Vins liés à vous'); const ref = $('#fbar') || $('#list'); ref.parentNode.insertBefore(box, ref); }
    const picks = LS.get('cavePicks', {}), all = ws.every(w => picks[w.k]), esc2 = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
    const fold = !!LS.get('caveMineFold', false);
    box.innerHTML = `<button type="button" class="mnTog" id="mineTog" aria-expanded="${!fold}" aria-controls="mineBody"><span>🎁 Pour vous, ${esc2(who)} <small>(${ws.length})</small></span><span class="chv" aria-hidden="true">${fold ? '▸' : '▾'}</span></button><div id="mineBody"${fold ? ' hidden' : ''}><p>Votre prénom figure dans les notes de votre hôte pour ${ws.length > 1 ? 'ces ' + ws.length + ' vins' : 'ce vin'} : ${ws.length > 1 ? 'ils vous sont' : 'il vous est'} peut-être destiné${ws.length > 1 ? 's' : ''}.</p><ul>${ws.map(w => `<li><button type="button" data-ml="${data.wines.indexOf(w)}">${esc2(w.name)}${w.vintage ? ' · ' + esc2(w.vintage) : ''}</button></li>`).join('')}</ul><button type="button" class="add" id="mineAdd"${all ? ' disabled' : ''}>${all ? '✓ Dans votre sélection' : 'Ajouter à ma sélection'}</button><p id="mineMsg" aria-live="polite" style="margin:8px 0 0"></p></div>`;
    tr(box);
  }
  function mineBadges() {
    document.querySelectorAll('#list .wine').forEach(el => { const w = data.wines[+el.dataset.k]; if (w && linkSet.has(w.k) && !el.querySelector('.lnk')) { const h = el.querySelector('h3'); if (h) h.insertAdjacentHTML('beforeend', ' <span class="lnk" title="Lié à vous">🎁</span>'); } });
  }
  async function mineFetch() {
    const o = data.config.opts || {}, who = cleanName(LS.get('caveWho', ''));
    linkSet = new Set();
    if (o.guestpick && o.guestlink && who.length >= 3) {
      try { const r = await fetch('/api/menu/mine?who=' + encodeURIComponent(who)); if (r.ok) { const j = await r.json(); linkSet = new Set((j.keys || []).filter(k => data.wines.some(w => w.k === k))); } } catch (e) { /* hors ligne : pas de vins liés */ }
    }
    mineDraw(); mineBadges();
  }
  document.addEventListener('click', async e => {
    const tg = e.target.closest('#mineTog'); if (tg) { const f = tg.getAttribute('aria-expanded') === 'true'; LS.set('caveMineFold', f); tg.setAttribute('aria-expanded', String(!f)); tg.querySelector('.chv').textContent = f ? '▸' : '▾'; document.getElementById('mineBody').hidden = f; return; }
    const m = e.target.closest('#mineBox [data-ml]'); if (m && data.wines[+m.dataset.ml]) { openSheet(data.wines[+m.dataset.ml]); return; }
    const a = e.target.closest('#mineAdd'); if (!a || a.disabled) return;
    const who = cleanName(LS.get('caveWho', '')), picks = LS.get('cavePicks', {}), msg = document.getElementById('mineMsg'); a.disabled = true; msg.textContent = 'Envoi…';
    let ok = 0, ko = 0;
    for (const w of [...linkSet].map(k => data.wines.find(x => x.k === k)).filter(w => w && !picks[w.k]).slice(0, 20)) {
      try { const r = await fetch('/api/menu/pick', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ k: w.k, cid: myCid(), who, on: true, linked: true }) }); if (!r.ok) throw 0; picks[w.k] = 1; ok++; } catch (x) { ko++; }
    }
    LS.set('cavePicks', picks); render(); pkSync(); mineDraw(); mineBadges();
    const m2 = document.getElementById('mineMsg'); if (m2) m2.textContent = ko ? `${ok} ajouté${ok > 1 ? 's' : ''}, ${ko} impossible${ko > 1 ? 's' : ''} pour le moment.` : `${ok} vin${ok > 1 ? 's' : ''} ajouté${ok > 1 ? 's' : ''} : votre hôte voit qu'ils sont liés à vous.`;
  });

  /* ───────── Propositions selon les goûts enregistrés par l'hôte (prénom reconnu côté serveur) ───────── */
  let tastePicks = [];
  function tasteDraw() {
    mineCss(); let box = document.getElementById('tasteBox');
    const ws = tastePicks.map(p => ({ w: data.wines.find(x => x.k === p.k), why: p.why })).filter(x => x.w), who = cleanName(LS.get('caveWho', ''));
    if (!ws.length) { if (box) box.remove(); return; }
    if (!box) { box = document.createElement('section'); box.id = 'tasteBox'; box.className = 'mineLike'; box.setAttribute('aria-label', 'Vins proposés selon vos goûts'); const ref = $('#fbar') || $('#list'); ref.parentNode.insertBefore(box, ref); }
    const fold = !!LS.get('caveTasteFold', false);
    box.innerHTML = `<button type="button" class="mnTog" id="tasteTog" aria-expanded="${!fold}" aria-controls="tasteBody"><span>✨ Pour vous, ${E2(who)} <small>(${ws.length})</small></span><span class="chv" aria-hidden="true">${fold ? '▸' : '▾'}</span></button><div id="tasteBody"${fold ? ' hidden' : ''}><p>Choisis d’après vos goûts, prêts à boire.</p><ul>${ws.map(x => `<li><button type="button" data-tl="${data.wines.indexOf(x.w)}">${E2(x.w.name)}${x.w.vintage ? ' · ' + E2(x.w.vintage) : ''}${x.why.length ? `<small style="display:block;color:var(--soft)">Vous aimez : ${E2(x.why.join(', '))}</small>` : ''}</button></li>`).join('')}</ul></div>`;
    tr(box);
  }
  async function tasteFetch() {
    const o = data.config.opts || {}, who = cleanName(LS.get('caveWho', '')); tastePicks = [];
    if (o.guesttaste && who.length >= 2) {
      try { const r = await fetch('/api/menu/for?who=' + encodeURIComponent(who)); if (r.ok) { const j = await r.json(); tastePicks = (j.picks || []).filter(p => data.wines.some(w => w.k === p.k)); } } catch (e) { /* hors ligne */ }
    }
    tasteDraw();
  }
  document.addEventListener('click', e => {
    const tg = e.target.closest('#tasteTog'); if (tg) { const f = tg.getAttribute('aria-expanded') === 'true'; LS.set('caveTasteFold', f); tg.setAttribute('aria-expanded', String(!f)); tg.querySelector('.chv').textContent = f ? '▸' : '▾'; document.getElementById('tasteBody').hidden = f; return; }
    const m = e.target.closest('#tasteBox [data-tl]'); if (m && data.wines[+m.dataset.tl]) openSheet(data.wines[+m.dataset.tl]);
  });

  window.afterLoad = function () {
    const sh = data.config.show || {}, any = data.wines.length > 0;
    $('#helpGo').hidden = !any || sh.aide === 0; $('#surpGo').hidden = !any || sh.surprise === 0; $('#goRow2').hidden = $('#helpGo').hidden && $('#surpGo').hidden;
    $('#gearBtn').hidden = false; $('#infoBtn').hidden = false; $('#statBtn').hidden = !(data.stats && Object.keys(data.stats).length); buildFilters();
    applySkin(); document.documentElement.lang = lang; tr(document.body);
    askWho(); mineFetch(); tasteFetch();
  };

  /* ───────── Fiche : navigation, glisser, comparer, animations ───────── */
  window.afterSheet = function (w) {
    curIdx = data.wines.indexOf(w); const sh = data.config.show || {}, g = $('#sheet .grab');
    const o = order(), p = o.indexOf(curIdx);
    if (sh.swipe !== 0 && o.length > 1 && p >= 0) {
      g.className = 'grab nv'; g.innerHTML = `<button type="button" data-nav="-1" aria-label="Vin précédent"${p === 0 ? ' disabled' : ''}>‹</button><span>${p + 1} / ${o.length}</span><button type="button" data-nav="1" aria-label="Vin suivant"${p === o.length - 1 ? ' disabled' : ''}>›</button>`;
    } else { g.className = 'grab'; g.innerHTML = ''; }
    if (sh.web !== 0 && !$('#sheetIn .webLnk')) {
      const q = [w.name, w.producer && !String(w.name).toLowerCase().includes(String(w.producer).toLowerCase()) ? w.producer : '', w.vintage, 'vin'].filter(Boolean).join(' ');
      $('#sheetIn').insertAdjacentHTML('beforeend', `<p class="webLnk"><a href="https://www.google.com/search?q=${encodeURIComponent(q)}" target="_blank" rel="noopener noreferrer">🌐 Rechercher sur internet plus d’infos sur ce vin</a></p>`);
    }
    if (sh.compare !== 0 && data.wines.length > 1) $('#sheetIn').insertAdjacentHTML('beforeend', '<button type="button" class="btn alt cmpBtn" id="cmpGo">⇄ Comparer avec un autre vin</button>');
    const im = $('#sheetIn img.lab'); if (im) { if (im.complete && im.naturalWidth) im.classList.add('ok'); else im.addEventListener('load', () => im.classList.add('ok')); }
    if (linkSet.has(w.k) && $('#sheetIn') && !$('#sheetIn .lnkNote')) { const pb = $('#sheetIn .pkBox'); const html = '<p class="lnkNote">🎁 Ce vin est lié à vous : votre prénom figure dans les notes de votre hôte.</p>'; if (pb) pb.insertAdjacentHTML('beforebegin', html); else $('#sheetIn').insertAdjacentHTML('beforeend', html); }
    tr($('#sheet'));
  };
  function go(dir) {
    const o = order(), p = o.indexOf(curIdx), n = p + dir; if (p < 0 || n < 0 || n >= o.length) return;
    openSheet(data.wines[o[n]]); const s = $('#sheetIn'); s.classList.remove('swl', 'swr'); void s.offsetWidth; s.classList.add(dir > 0 ? 'swl' : 'swr');
  }
  $('#sheet').addEventListener('click', e => { const b = e.target.closest('[data-nav]'); if (b && !b.disabled) go(+b.dataset.nav); if (e.target.closest('#cmpGo')) startCmp(); });
  { let x0 = 0, y0 = 0, t0 = 0, on_ = false;
    const sh = $('#sheet');
    sh.addEventListener('touchstart', e => { if (e.touches.length !== 1 || (data.config.show || {}).swipe === 0) { on_ = false; return; } x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; t0 = Date.now(); on_ = !e.target.closest('input,textarea,svg.frSvg,.frWrap'); }, { passive: true });
    sh.addEventListener('touchend', e => {
      if (!on_) return; on_ = false; const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0, ax = Math.abs(dx), ay = Math.abs(dy);
      if (Date.now() - t0 > 900) return;
      if (ax > 70 && ax > ay * 1.6) go(dx < 0 ? 1 : -1);
      else if (dy > 110 && dy > ax * 2 && sh.scrollTop <= 0) closeSheet();
    }, { passive: true }); }
  document.addEventListener('keydown', e => { const s = $('#sheet'); if (!s.open || (data.config.show || {}).swipe === 0 || e.target.matches('input,textarea,select')) return; if (e.key === 'ArrowRight') go(1); else if (e.key === 'ArrowLeft') go(-1); });

  /* ───────── Comparer deux vins ───────── */
  let cmpA = -1, cmpPair = [0, 0];
  function startCmp() { cmpA = curIdx; closeSheet(); $('#cmpMsg').textContent = 'Choisissez le vin à comparer avec « ' + data.wines[cmpA].name + ' »'; $('#cmpBar').hidden = false; tr($('#cmpBar')); }
  function endCmp() { cmpA = -1; $('#cmpBar').hidden = true; }
  $('#cmpNo').addEventListener('click', endCmp);
  window.cmpPick = function (i) {
    if (cmpA < 0) return false; if (i === cmpA) return true; const a = cmpA; endCmp(); cmpShow(a, i); return true;
  };
  const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
  function cmpShow(a, b) {
    cmpPair = [a, b]; const A = data.wines[a], B = data.wines[b], da = A.d || A, db = B.d || B;
    const T = x => lang === 'en' ? trText(String(x || '')) : x, st = w => { const i = winInfo(w); return i ? T(ST[i.k]) : ''; };
    const fam = d => window.Pairing && d.pairings ? window.Pairing.families([d.pairings]) : [];
    const fa = fam(da), fb = fam(db), common = fa.filter(x => fb.includes(x));
    const famH = (f) => f.map(x => common.includes(x) ? `<b class="com">${esc(x)}</b>` : esc(x)).join(', ');
    const rows = [['Couleur', T(cap(da.color)), T(cap(db.color))], ['Millésime', da.vintage, db.vintage], ['Producteur', da.producer, db.producer], ['Appellation', da.appellation, db.appellation], ['Région', da.region, db.region], ['Pays', da.country, db.country], ['Cépages', da.grape, db.grape], ['Alcool', da.alcohol && !/%/.test(da.alcohol) ? da.alcohol + ' %' : da.alcohol, db.alcohol && !/%/.test(db.alcohol) ? db.alcohol + ' %' : db.alcohol], ['État', st(A), st(B)], ['À boire', A.win || da.window, B.win || db.window], ['Service', da.temp, db.temp], ['Note', da.score, db.score], ['Prix', da.price, db.price]]
      .filter(r => r[1] || r[2]).map(r => `<tr><td>${r[0]}</td><td${String(r[1]) === String(r[2]) ? ' class="eq"' : ''}>${esc(r[1] || '–')}</td><td${String(r[1]) === String(r[2]) ? ' class="eq"' : ''}>${esc(r[2] || '–')}</td></tr>`);
    if (fa.length || fb.length) rows.push(`<tr><td>Accords</td><td>${famH(fa) || '–'}</td><td>${famH(fb) || '–'}</td></tr>`);
    $('#cmpBody').innerHTML = `<table class="cmp"><thead><tr><th></th><th data-i="${a}">${esc(A.name)}</th><th data-i="${b}">${esc(B.name)}</th></tr></thead><tbody>${rows.join('')}</tbody></table>${common.length ? '<p class="note">En commun : ' + common.map(esc).join(', ') + '</p>' : ''}<div id="decide"><button class="btn" id="decGo" type="button" style="width:100%;margin-top:16px">🤔 Lequel boire ? Aide à la décision</button></div><div class="row2"><button class="btn alt" type="button" id="cmpAgain">Fermer</button></div>`;
    openD('#cmpSheet'); tr($('#cmpSheet'));
  }
  /* ── Aide à la décision : plat ou occasion + maturité à la date du jour ── */
  const L = (fr, en) => lang === 'en' ? en : fr;
  const DEC = [['Apéritif', 'charcuterie'], ['Viande rouge', 'boeuf'], ['Volaille', 'poulet'], ['Poisson', 'saumon'], ['Fromage', 'fromage'], ['Pizza, pâtes', 'pizza'], ['Épicé', 'curry'], ['Dessert', 'tarte aux pommes'], ['Aucun plat', '']];
  const MADJ = { peak: 14, now: 9, soon: 8, wait: -45, past: -35 };
  function matLine(w) {
    const i = winInfo(w), win = w.win || (w.d && w.d.window) || ''; if (!i) return { adj: 0, txt: L('Fenêtre de dégustation inconnue', 'Drinking window unknown'), k: '' };
    const tail = win ? ` (${win})` : '';
    const t = { peak: L('À son apogée', 'At its peak'), now: L('Prêt à boire', 'Ready to drink'), soon: L('À boire vite', 'Drink soon'), wait: L('Trop jeune, à attendre', 'Too young, keep waiting'), past: L('Passé son apogée', 'Past its best') }[i.k];
    return { adj: MADJ[i.k], txt: t + tail, k: i.k };
  }
  function decide(dishTxt) {
    const [a, b] = cmpPair, ws = [data.wines[a], data.wines[b]], mk = (w, i) => Object.assign({}, w.d || {}, { window: w.win || (w.d && w.d.window) || '', id: i, status: 'in', name: w.name + '#' + i, color: w.color || (w.d && w.d.color) || '' });
    const r = dishTxt ? Accord.suggest(dishTxt, ws.map(mk)) : null, known = !!(r && r.dish.known);
    const rows = ws.map((w, i) => { const x = known ? r.all.find(y => y.b.id === i) : null, m = matLine(w); return { w, i, x, m, tot: (x ? x.score : 50) + m.adj }; });
    const win = rows[0].tot === rows[1].tot ? null : rows[0].tot > rows[1].tot ? rows[0] : rows[1], lose = win ? rows.find(y => y !== win) : null;
    const now = new Date().toLocaleDateString(lang === 'en' ? 'en-GB' : 'fr-FR', { month: 'long', year: 'numeric' });
    const why = x => (x.x ? x.x.why.filter(y => y.txt && y.pts > 0).sort((p, q) => q.pts - p.pts).slice(0, 2).map(y => `<li class="ok">${esc(y.txt)}</li>`).join('') : '') ;
    const card = (y, title) => `<article class="aw" style="cursor:default"><div class="bd"><p class="sm" style="margin:0">${title}</p><h4>${esc(y.w.name)}</h4>${y.x ? `<div class="bar2"><i style="width:${y.x.score}%"></i></div><div class="sm">${L('Accord avec le plat', 'Match with the dish')} : <b>${y.x.score}</b>/100</div>` : ''}<ul class="why"><li class="${y.m.adj >= 0 ? 'ok' : 'ko'}">${esc(y.m.txt)}</li>${why(y)}</ul></div></article>`;
    let h = `<h3 style="margin-top:18px">${L('Notre conseil', 'Our advice')}</h3><p class="note">${L('Nous sommes en', 'It is now')} ${esc(now)}${dishTxt ? (known ? '' : ' · ' + L('plat non reconnu : choix fondé sur la maturité seule', 'dish not recognised: choice based on maturity only')) : ' · ' + L('sans plat : choix fondé sur la maturité', 'no dish: choice based on maturity')}.</p>`;
    h += win ? (win.m.k === 'wait' || win.m.k === 'past' ? `<p class="note">${L('Aucun des deux n’est idéal aujourd’hui : voici le moins mauvais choix.', 'Neither is ideal today: this is the lesser compromise.')}</p>` : '') + card(win, '🏆 ' + L('À boire en priorité', 'Drink this one first')) + card(lose, L('À garder pour plus tard ou une autre occasion', 'Keep for later or another occasion')) : `<p class="note">${L('Les deux vins se valent pour cette occasion : choisissez selon votre envie.', 'Both wines are equally good for this: pick whichever you fancy.')}</p>` + card(rows[0], '') + card(rows[1], '');
    h += `<div class="row2"><button class="btn alt" type="button" id="decGo">${L('Essayer un autre plat', 'Try another dish')}</button></div>`;
    $('#decide').innerHTML = h; tr($('#decide'));
  }
  function decAsk() {
    $('#decide').innerHTML = `<h3 style="margin-top:18px">${L('Pour quel plat ou quelle occasion ?', 'For which dish or occasion?')}</h3><form id="decForm" class="row2" style="margin-top:0" autocomplete="off"><input id="decQ" type="search" placeholder="Un plat ou une occasion : magret, apéritif, pizza…" aria-label="Plat" style="flex:1;min-width:0;min-height:46px;border-radius:14px;border:1px solid var(--line);background:var(--card);color:var(--ink);padding:0 14px;font:500 16px Manrope,system-ui,sans-serif"><button class="btn" type="submit" style="flex:none">Décider</button></form><div class="opts" style="margin-top:10px">${DEC.map((d, i) => `<button class="chip" type="button" data-dec="${i}">${d[0]}</button>`).join('')}</div>`;
    tr($('#decide')); const q = $('#decQ'); if (q && lang === 'en') q.placeholder = 'A dish or occasion: duck, aperitif, pizza…';
  }
  $('#cmpBody').addEventListener('submit', e => { if (e.target.id === 'decForm') { e.preventDefault(); decide($('#decQ').value.trim()); } });
  $('#cmpBody').addEventListener('click', e => { if (e.target.closest('#decGo')) return decAsk(); const c = e.target.closest('[data-dec]'); if (c) return decide(DEC[+c.dataset.dec][1]); if (e.target.closest('#cmpAgain')) return closeD('#cmpSheet'); const th = e.target.closest('th[data-i]'); if (th) { closeD('#cmpSheet'); openSheet(data.wines[+th.dataset.i]); } });

  /* ───────── Aidez-moi à choisir ───────── */
  const DISHES = [['🥩', 'Viande rouge', 'boeuf'], ['🍗', 'Volaille', 'poulet'], ['🐟', 'Poisson', 'saumon'], ['🦪', 'Fruits de mer', 'huîtres'], ['🧀', 'Fromage', 'fromage'], ['🍝', 'Pâtes, pizza', 'pizza'], ['🌶️', 'Épicé', 'curry'], ['🥗', 'Légumes', 'légumes grillés'], ['🥨', 'Charcuterie, apéro', 'charcuterie'], ['🍰', 'Dessert', 'tarte aux pommes']];
  const COLS = [['', 'Peu importe'], ['rouge', 'Rouge'], ['blanc', 'Blanc'], ['rosé', 'Rosé'], ['effervescent', 'Bulles']];
  let H = { s: 0, dish: null, col: '', ready: false };
  function pool(col, ready) {
    return data.wines.map((w, i) => ({ w, i })).filter(x => listOk(x.w) && (!col || (x.w.color || '') === col) && (!ready || (winInfo(x.w) || {}).s === 0));
  }
  function suggest(dish, col, ready) {
    let relaxed = false, p = pool(col, ready);
    if (!p.length && ready) { relaxed = true; p = pool(col, false); }
    if (!p.length && col) { relaxed = true; p = pool('', false); }
    const list = p.map(x => Object.assign({}, x.w.d || {}, { window: x.w.win || (x.w.d && x.w.d.window) || '', id: x.i, status: 'in', name: x.w.name, color: x.w.color || (x.w.d && x.w.d.color) || '' }));
    return { relaxed, top: list.length ? Accord.suggest(dish, list).top : [] };
  }
  const awCard = (x, i) => { const b = x.b; return `<article class="aw" tabindex="0" role="button" data-k="${b.id}" aria-label="${esc(b.name)}"><div class="rk">${i + 1}</div><div class="bd"><h4>${esc(b.name)}</h4><div class="sm">${[b.appellation, b.vintage, b.producer].filter(Boolean).map(esc).join(' · ')}</div>${(() => { const n = winInfo(data.wines[b.id]); return n ? `<p class="dr" style="margin:6px 0 0"><span class="st st-${n.k}">${ST[n.k]}</span></p>` : ''; })()}</div></article>`; };
  function helpStep() {
    const el = $('#helpBody'), q = (t, n) => `<p class="step">Question ${n} sur 3</p><h3 style="margin-top:0;font-size:19px;color:var(--ink)">${t}</h3>`;
    if (H.s === 0) el.innerHTML = q('Qu’allez-vous manger ?', 1) + `<div class="opts">${DISHES.map((d, i) => `<button class="chip" type="button" data-d="${i}"><span aria-hidden="true">${d[0]}</span> ${d[1]}</button>`).join('')}</div>`;
    else if (H.s === 1) el.innerHTML = q('Une couleur en tête ?', 2) + `<div class="opts">${COLS.map(c => `<button class="chip" type="button" data-c="${c[0]}">${c[1]}</button>`).join('')}</div><div class="row2"><button class="btn alt" type="button" data-back>Retour</button></div>`;
    else if (H.s === 2) el.innerHTML = q('Les vins prêts à boire seulement ?', 3) + `<div class="opts"><button class="chip" type="button" data-r="1">Prêts à boire</button><button class="chip" type="button" data-r="0">Peu importe</button></div><div class="row2"><button class="btn alt" type="button" data-back>Retour</button></div>`;
    else {
      const r = suggest(DISHES[H.dish][2], H.col, H.ready);
      el.innerHTML = `<h3 style="margin-top:0;font-size:19px;color:var(--ink)">Nos suggestions</h3>${r.relaxed ? '<p class="note">Aucun vin ne correspond à tous vos critères : voici les plus proches.</p>' : ''}${r.top.length ? r.top.slice(0, 3).map(awCard).join('') : '<p class="note">Aucun vin disponible.</p>'}<div class="row2"><button class="btn alt" type="button" data-again>Recommencer</button></div>`;
    }
    tr(el);
  }
  $('#helpGo').addEventListener('click', () => { H = { s: 0, dish: null, col: '', ready: false }; helpStep(); openD('#helpSheet'); tr($('#helpSheet')); });
  $('#helpBody').addEventListener('click', e => {
    const t = e.target;
    if (t.closest('[data-d]')) { H.dish = +t.closest('[data-d]').dataset.d; H.s = 1; helpStep(); }
    else if (t.closest('[data-c]')) { H.col = t.closest('[data-c]').dataset.c; H.s = 2; helpStep(); }
    else if (t.closest('[data-r]')) { H.ready = t.closest('[data-r]').dataset.r === '1'; H.s = 3; helpStep(); }
    else if (t.closest('[data-back]')) { H.s = Math.max(0, H.s - 1); helpStep(); }
    else if (t.closest('[data-again]')) { H = { s: 0, dish: null, col: '', ready: false }; helpStep(); }
    else { const c = t.closest('.aw'); if (c && data.wines[+c.dataset.k]) { closeD('#helpSheet'); openSheet(data.wines[+c.dataset.k]); } }
  });
  $('#helpBody').addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.aw')) { e.preventDefault(); e.target.click(); } });

  /* ───────── Surprenez-moi ───────── */
  let lastSurp = -1;
  function surprise() {
    let p = pool('', true); if (!p.length) p = pool('', false); if (!p.length) { $('#surpBody').innerHTML = '<p class="note">Aucun vin disponible.</p>'; tr($('#surpBody')); return; }
    if (p.length > 1) p = p.filter(x => x.i !== lastSurp);
    const x = p[Math.floor(Math.random() * p.length)]; lastSurp = x.i; const w = x.w, i = winInfo(w);
    $('#surpBody').innerHTML = `<div style="text-align:center"><span class="dice" aria-hidden="true">🎲</span></div><h3 style="text-align:center;margin:6px 0 10px">Pourquoi pas celui-ci ?</h3>
      <article class="aw" tabindex="0" role="button" data-k="${x.i}" aria-label="${esc(w.name)}"><div class="bd"><h4>${esc(w.name)}</h4><div class="sm">${[w.appellation, w.vintage, w.producer].filter(Boolean).map(esc).join(' · ')}</div>${i ? `<p class="dr" style="margin:6px 0 0"><span class="st st-${i.k}">${ST[i.k]}</span></p>` : ''}</div></article>
      <div class="row2"><button class="btn alt" type="button" data-again>Un autre ?</button><button class="btn" type="button" data-see="${x.i}">Voir la fiche</button></div>`;
    tr($('#surpBody'));
  }
  $('#surpGo').addEventListener('click', () => { surprise(); openD('#surpSheet'); tr($('#surpSheet')); });
  $('#surpBody').addEventListener('click', e => {
    if (e.target.closest('[data-again]')) return surprise();
    const s = e.target.closest('[data-see]') || e.target.closest('.aw'), k = s && +(s.dataset.see || s.dataset.k); if (s && data.wines[k]) { closeD('#surpSheet'); openSheet(data.wines[k]); }
  });
  $('#surpBody').addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.aw')) { e.preventDefault(); e.target.click(); } });


  /* ───────── Bouton d'aide « ? » : décrit uniquement ce qui est activé ───────── */
  const INFO = [
    ['', '✨', 'Vins selon vos goûts', 'Si votre prénom est connu de votre hôte, la carte vous propose des vins selon vos goûts.', 'Wines for your tastes', 'If your host knows your name, the list suggests wines matching your tastes.'],
    ['web', '🌐', 'Recherche sur internet', 'Un lien en bas de chaque fiche lance une recherche internet sur le vin.', 'Web search', 'A link at the bottom of each sheet starts a web search for the wine.'],
    ['sheet', '📖', 'Fiche d’un vin', 'Touchez un vin pour voir sa fiche : origine, maturité, température de service, accords.', 'Wine sheet', 'Tap a wine to see its sheet: origin, maturity, serving temperature, pairings.'],
    ['chips', '🎨', 'Filtre par couleur', 'Les boutons en haut limitent la carte aux rouges, blancs, rosés ou bulles.', 'Colour filter', 'The buttons at the top limit the list to reds, whites, rosés or sparkling.'],
    ['search', '🔎', 'Recherche', 'Tapez un nom, un domaine, une région, un cépage ou même un plat.', 'Search', 'Type a name, producer, region, grape or even a dish.'],
    ['filtres', '🎚️', 'Filtres', 'Combinez « à boire maintenant », bulles, région et cépage ; le compteur indique combien de vins restent.', 'Filters', 'Combine “ready to drink”, bubbles, region and grape; the counter shows how many wines remain.'],
    ['accord', '🍽', 'Quel vin pour ce plat ?', 'Indiquez un plat : la carte propose les 3 meilleurs vins avec les raisons du choix.', 'Which wine with this dish?', 'Enter a dish: the list suggests the 3 best wines with the reasons.'],
    ['aide', '🧭', 'Aidez-moi à choisir', 'Trois questions rapides (plat, couleur, prêt à boire) et la carte vous suggère trois vins.', 'Help me choose', 'Three quick questions (dish, colour, ready to drink) and the list suggests three wines.'],
    ['surprise', '🎲', 'Surprenez-moi', 'Un vin prêt à boire tiré au hasard ; « Un autre ? » pour recommencer.', 'Surprise me', 'A random wine that is ready to drink; “Another one?” to draw again.'],
    ['fmap', '🗺', 'Carte de France', 'Voyez d’où viennent les vins et touchez une région pour les lister.', 'Map of France', 'See where the wines come from and tap a region to list them.'],
    ['compare', '⇄', 'Comparer', 'Depuis une fiche, « Comparer » puis touchez un second vin : tableau côte à côte.', 'Compare', 'From a sheet, tap “Compare” then pick a second wine: side-by-side table.'],
    ['swipe', '👆', 'Glisser', 'Dans une fiche, glissez à gauche ou à droite (ou ‹ ›) pour changer de vin, vers le bas pour fermer.', 'Swipe', 'In a sheet, swipe left or right (or use ‹ ›) to change wine, swipe down to close.'],
    ['pick', '⭐', 'À boire en ce moment', 'Le bandeau du haut met en avant les vins prêts à boire, les plus pressés d’abord.', 'Drinking well now', 'The top banner shows wines that are ready, most urgent first.'],
    ['gear', '⚙', 'Réglages', 'La roue crantée permet de choisir la langue (FR/EN), la taille du texte et d’installer la carte sur l’écran d’accueil.', 'Settings', 'The gear lets you choose the language (FR/EN), text size and add the list to your home screen.']
  ];
  function infoDraw() {
    const sh = data.config.show || {}, en = lang === 'en';
    const rows = INFO.filter(r => sh[r[0]] !== 0 && !(r[0] === 'fmap' && $('#mapGo').hidden) && !(r[0] === 'accord' && $('#accGo').hidden) && !(r[1] === '✨' && !(data.config.opts && data.config.opts.guesttaste)));
    if (data.config.opts && data.config.opts.guestpick) rows.push(['', '★', 'Ma sélection', 'Dans une fiche, « Sélectionner ce vin » prévient votre hôte que ce vin vous plaît.', 'My picks', 'In a sheet, “Pick this wine” lets your host know you like it.']);
    if (data.stats && Object.keys(data.stats).length) rows.push(['', '<svg class="ico" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-3px"><path d="M5 20V11M12 20V4M19 20v-6"/></svg>', 'Statistiques Cave', 'Le bouton en barres en haut de la page montre la répartition de la cave (couleurs, maturité, millésimes, régions…).', 'Cellar statistics', 'The bar-chart button at the top shows how the cellar is split (colours, maturity, vintages, regions…).']);
    $('#infoBody').innerHTML = '<dl>' + rows.map(r => `<dt><span aria-hidden="true">${r[1]}</span> ${esc(en ? r[4] : r[2])}</dt><dd>${esc(en ? r[5] : r[3])}</dd>`).join('') + '</dl>';
  }
  $('#infoBtn').addEventListener('click', () => { infoDraw(); openD('#infoSheet'); tr($('#infoSheet')); });
  $('#infoSheet').addEventListener('click', e => { if (e.target.closest('[data-close]') || e.target === $('#infoSheet')) closeD('#infoSheet'); });

  /* traduit aussi l'assistant « plat » et la carte de France quand ils s'ouvrent */
  for (const id of ['#accSheet', '#mapSheet']) new MutationObserver(() => tr($(id))).observe($(id), { childList: true, subtree: true });
  new MutationObserver(() => { if (lang === 'en') tr($('#pkGo').parentElement); }).observe($('#pkGo'), { childList: true, characterData: true });
  document.documentElement.lang = lang;
})();
