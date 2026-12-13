/* © 2026 Aymeric Barthaux-Pavlin. Licence AGPL-3.0. */
/* Recherche par accord mets-vins : « fromage », « plat en sauce », « viande rouge »… trouvent les vins dont les accords mentionnent un plat de la même famille. */
(function (root) {
  const norm = s => String(s ?? '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’']/g, ' ').replace(/\s+/g, ' ').trim();
  // label : nom de la famille (puces) ; q : ce que l'utilisateur peut taper ; t : plats cités dans les fiches
  const G = [
    { label: 'Fromage', q: /fromage|creme?rie|comte|chevre|roquefort|camembert|brie|munster|raclette|fondue/, t: ['fromage', 'comte', 'chevre', 'roquefort', 'camembert', 'brie', 'munster', 'cheddar', 'reblochon', 'epoisses', 'bleu', 'parmesan', 'gruyere', 'raclette', 'fondue', 'tomme', 'cantal', 'morbier', 'pecorino', 'emmental', 'mont d or', 'saint nectaire'] },
    { label: 'Viande rouge', q: /viande rouge|boeuf|steak|entrecote|cote de boeuf|bavette|grillade|barbecue|bbq/, t: ['viande rouge', 'boeuf', 'steak', 'entrecote', 'cote de boeuf', 'bavette', 'rumsteck', 'grillade', 'barbecue', 'bbq', 'agneau', 'gigot', 'magret', 'canard', 'gibier', 'cerf', 'chevreuil', 'sanglier', 'viande grillee'] },
    { label: 'Viande', q: /viande(?! rouge)|porc|veau|jambon|roti|charcuterie|cochon|lapin/, t: ['viande', 'boeuf', 'agneau', 'porc', 'veau', 'volaille', 'poulet', 'dinde', 'canard', 'gibier', 'steak', 'grillade', 'roti', 'cote', 'charcuterie', 'lapin', 'pintade', 'cochon', 'jambon', 'magret', 'gigot'] },
    { label: 'Volaille', q: /volaille|poulet|dinde|pintade|chapon/, t: ['volaille', 'poulet', 'dinde', 'pintade', 'chapon', 'canard', 'lapin'] },
    { label: 'Plat en sauce', q: /sauce|mijot|braise|ragout|daube|bourguignon|blanquette|civet|cassoulet|tajine|plat (en )?sauce/, t: ['sauce', 'mijote', 'braise', 'ragout', 'daube', 'bourguignon', 'blanquette', 'civet', 'cassoulet', 'pot au feu', 'osso buco', 'estouffade', 'tajine', 'curry', 'plat en sauce', 'viande en sauce'] },
    { label: 'Poisson', q: /poisson|saumon|thon|cabillaud|sole|dorade|truite|lotte|turbot|sushi|sashimi/, t: ['poisson', 'saumon', 'thon', 'cabillaud', 'sole', 'bar', 'dorade', 'truite', 'merlu', 'lotte', 'turbot', 'sushi', 'sashimi', 'ceviche'] },
    { label: 'Fruits de mer', q: /fruits? de mer|crustace|coquillage|huitre|crevette|homard|langouste|moule|saint jacques|crabe|oursin/, t: ['fruits de mer', 'crustace', 'coquillage', 'huitre', 'crevette', 'homard', 'langouste', 'moule', 'saint jacques', 'coquille', 'tourteau', 'crabe', 'oursin', 'bigorneau', 'bulot'] },
    { label: 'Dessert', q: /dessert|sucre|chocolat|gateau|tarte|patisserie|gourmand/, t: ['dessert', 'chocolat', 'gateau', 'tarte', 'fruits rouges', 'creme', 'patisserie', 'sucre', 'foie gras', 'glace', 'pomme', 'poire'] },
    { label: 'Apéritif', q: /aperitif|apero|tapas|saucisson|olive|toast/, t: ['aperitif', 'apero', 'tapas', 'saucisson', 'charcuterie', 'olive', 'toast', 'cacahuete', 'amuse bouche', 'gougere'] },
    { label: 'Pâtes et pizza', q: /pate|pasta|risotto|pizza|lasagne|italien|bolognaise/, t: ['pate', 'pates', 'pasta', 'risotto', 'pizza', 'lasagne', 'italien', 'bolognaise', 'spaghetti'] },
    { label: 'Légumes', q: /legume|vegetarien|salade|crudite|quiche|gratin|asperge|champignon|ratatouille/, t: ['legume', 'vegetarien', 'salade', 'crudite', 'quiche', 'gratin', 'asperge', 'champignon', 'ratatouille', 'tarte salee'] },
    { label: 'Cuisine épicée', q: /epice|asiatique|exotique|curry|thai|indien|pimente|wok|cuisine du monde/, t: ['epice', 'asiatique', 'exotique', 'curry', 'thai', 'indien', 'pimente', 'wok', 'sushi', 'tajine', 'cuisine du monde', 'marocain', 'mexicain'] },
    { label: 'Gibier', q: /gibier|cerf|chevreuil|sanglier|lievre|faisan|perdrix|biche/, t: ['gibier', 'cerf', 'chevreuil', 'sanglier', 'lievre', 'faisan', 'perdrix', 'biche', 'venaison'] },
    { label: 'Foie gras', q: /foie gras|terrine/, t: ['foie gras', 'terrine'] }
  ];
  const has = (text, term) => term.length <= 3 ? new RegExp('(^| )' + term + '( |s|$)').test(text) : text.includes(term);
  /* termes à chercher dans les accords pour une requête : les mots tapés + les plats des familles reconnues */
  function terms(query) {
    const q = norm(query); if (!q) return [];
    const out = new Set(q.split(' ').filter(w => w.length >= 3 && !/^(les|des|aux|avec|pour|plat|plats|vin|vins|en|de|du|un|une|et)$/.test(w)));
    if (q.length >= 3) out.add(q);
    for (const g of G) if (g.q.test(q)) g.t.forEach(t => out.add(t));
    return [...out];
  }
  /* true si le texte d'accords (ou de dégustation) évoque la requête */
  function match(text, query) {
    const t = norm(text); if (!t) return false;
    return terms(query).some(x => has(t, x));
  }
  /* familles de plats présentes dans une liste de textes d'accords (pour proposer des raccourcis) */
  function families(texts) {
    const ts = texts.map(norm).filter(Boolean);
    return G.filter(g => ts.some(t => g.t.some(x => has(t, x)))).map(g => g.label);
  }
  root.Pairing = { match, terms, families, norm };
  if (typeof module !== 'undefined') module.exports = root.Pairing;
})(typeof window !== 'undefined' ? window : globalThis);
