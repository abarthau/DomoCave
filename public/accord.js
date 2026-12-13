/* © 2026 Aymeric Barthaux-Pavlin. Licence AGPL-3.0. */
/* Accord mets-vins inversé : on choisit un plat (même absent des fiches), des règles générales classent les bouteilles de la cave et proposent les 3 meilleures. */
(function (root) {
  const norm = s => String(s ?? '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’'-]/g, ' ').replace(/\s+/g, ' ').trim();

  /* ───────── Catalogue de plats : w puissance 1-5, fat gras, acid acidité, spice épices, sweet sucre (0-3) ───────── */
  const D = (g, n, k, p, tags, terroir) => ({ g, n, k, p, tags: tags || [], terroir: terroir || null });
  const CATALOG = [
    D('Apéritif', 'Gougères et toasts', /apero|tapas|gougere|toast|amuse bouche|cacahuete|olive/, { w: 2, fat: 1 }, ['apero']),
    D('Apéritif', 'Plateau de charcuterie', /charcuterie|saucisson|jambon sec|rillette|pate de campagne|terrine|coppa|rosette/, { w: 3, fat: 2 }, ['charcut']),
    D('Entrées', 'Huîtres', /huitre/, { w: 1, acid: 1 }, ['mer'], /muscadet|chablis|picpoul|entre deux mers|champagne|sancerre|aligote/),
    D('Entrées', 'Plateau de fruits de mer', /fruits? de mer|crustace|langoustine|crevette|bulot|bigorneau|tourteau|crabe|oursin|moule|coquillage/, { w: 2, acid: 1 }, ['mer'], /muscadet|chablis|picpoul|entre deux mers|champagne|sancerre|aligote/),
    D('Entrées', 'Saint-Jacques', /saint jacques|coquille/, { w: 2, fat: 1 }, ['mer']),
    D('Entrées', 'Homard', /homard|langouste/, { w: 3, fat: 2 }, ['mer']),
    D('Entrées', 'Foie gras', /foie gras/, { w: 4, fat: 3, sweet: 1 }, ['foie'], /sauternes|monbazillac|jurancon|gewurztraminer|vendange tardive|champagne|pacherenc|barsac|loupiac/),
    D('Poissons', 'Sushis et poisson cru', /sushi|sashimi|maki|poke|ceviche|tartare de (thon|saumon|poisson)|poisson cru|carpaccio de (saumon|thon|poisson|saint)/, { w: 2, acid: 1, spice: 1 }, ['poisson'], /champagne|riesling|chablis|muscadet|sancerre|saké|sake|gruner/, { fish: 1 }),
    D('Poissons', 'Bouillabaisse', /bouillabaisse|bourride|soupe de poisson|cotriade|aioli/, { w: 3, fat: 1, spice: 1 }, ['poisson'], /cassis|bandol|provence|rose|cotes de provence|palette|luberon/, { fish: 1 }),
    D('Poissons', 'Saumon grillé', /saumon|truite|thon|maquereau|sardine|poisson gras|anguille/, { w: 3, fat: 2, smoke: 1 }, ['poisson'], null, { fish: 2 }),
    D('Poissons', 'Poisson blanc', /cabillaud|sole|bar |dorade|merlu|lieu|turbot|lotte|poisson|raie|julienne|colin/, { w: 2, fat: 1 }, ['poisson'], null, { fish: 1 }),
    D('Poissons', 'Fritures', /friture|fish and chips|beignet|tempura|calamar/, { w: 2, fat: 3 }, ['poisson'], null, { fish: 1 }),
    D('Viandes', 'Coq au vin', /coq au vin/, { w: 4, fat: 2 }, ['volaille'], /bourgogne|pinot noir|beaujolais|cote de nuits|cote de beaune|mercurey|givry|pommard/),
    D('Viandes', 'Cassoulet', /cassoulet/, { w: 5, fat: 3 }, ['porc'], /cahors|madiran|minervois|corbieres|fronton|saint chinian|fitou|languedoc|sud ouest|bergerac|buzet|malepere/),
    D('Viandes', 'Choucroute', /choucroute|baeckeoffe|jambonneau|knack/, { w: 4, fat: 3, acid: 1 }, ['porc'], /alsace|riesling|pinot gris|sylvaner|pinot blanc|gewurz|cremant d alsace/),
    D('Viandes', 'Bœuf bourguignon', /bourguignon|daube|pot au feu|carbonade|joue de boeuf|ragout de boeuf|boeuf mijote|osso/, { w: 4, fat: 2 }, ['boeuf'], /bourgogne|cote de nuits|cote de beaune|pommard|gevrey|nuits|volnay|vosne|pinot noir|chinon|cote du rhone|madiran|cahors|saint joseph|crozes/, { red: 1 }),
    D('Viandes', 'Tajine et couscous', /tajine|couscous|merguez|harissa/, { w: 3, fat: 2, spice: 1, sweet: 1 }, ['epice'], /languedoc|corbieres|minervois|rose|cote du rhone|rhone|fitou|faugeres|saint chinian|tavel|cotes de provence|maroc/),
    D('Viandes', 'Gibier', /gibier|cerf|chevreuil|sanglier|lievre|biche|faisan|perdrix|civet|venaison/, { w: 5, fat: 2 }, ['gibier'], /pomerol|saint emilion|hermitage|cote rotie|chateauneuf|gevrey|pommard|bandol|vosne|nuits/, { red: 1, earthy: 1 }),
    D('Viandes', 'Magret de canard', /canard|magret|confit|cuisse de canard/, { w: 4, fat: 3 }, ['canard'], /madiran|cahors|saint emilion|bergerac|buzet|fronton|pomerol|pinot noir|bourgogne|bordeaux|saint estephe/),
    D('Viandes', 'Gigot d\'agneau', /agneau|gigot|carre d agneau|souris d agneau|epaule d agneau|mouton/, { w: 4, fat: 2 }, ['agneau'], /pauillac|saint julien|margaux|medoc|bordeaux|haut medoc|cote du rhone|chateauneuf|gigondas|saint emilion|saint estephe/, { red: 1 }),
    D('Viandes', 'Burger', /burger|hamburger|cheeseburger/, { w: 3, fat: 3 }, ['boeuf'], null, { red: 1 }),
    D('Viandes', 'Côte de bœuf grillée', /steak|entrecote|cote de boeuf|bavette|faux filet|onglet|rumsteck|filet de boeuf|boeuf|tournedos|viande rouge|rosbif|rostbeef/, { w: 4, fat: 2, smoke: 1 }, ['boeuf'], null, { red: 1 }),
    D('Viandes', 'Barbecue et grillades', /barbecue|bbq|grillade|brochette|plancha|saucisse grillee|chipolata/, { w: 3, fat: 2, smoke: 2 }, ['porc']),
    D('Viandes', 'Rôti de porc', /porc|cochon|filet mignon|travers|andouillette|saucisse|boudin|jambon|roti de porc|rillons/, { w: 3, fat: 2 }, ['porc']),
    D('Viandes', 'Blanquette de veau', /veau|blanquette|escalope|saltimbocca|vitello/, { w: 3, fat: 2 }, ['veau']),
    D('Viandes', 'Poulet rôti', /poulet|volaille|dinde|pintade|chapon|poule|cordon bleu|nuggets/, { w: 3, fat: 2 }, ['volaille']),
    D('Viandes', 'Lapin à la moutarde', /lapin|rable/, { w: 3, fat: 1, acid: 1 }, ['volaille']),
    D('Pâtes et cuisine du monde', 'Curry et cuisine épicée', /curry|thai|indien|pad thai|massala|korma|wok|chinois|asiatique|vietnamien|pimente|piment|kebab|chili|mexicain|tacos|fajitas|vindaloo|tikka|sichuan|bo bun|nems|burrito/, { w: 3, fat: 2, spice: 3 }, ['epice'], /riesling|gewurz|pinot gris|alsace|rose|gamay|beaujolais|viognier|chenin|vouvray|kabinett|spatlese/),
    D('Pâtes et cuisine du monde', 'Pizza et pâtes à la tomate', /bolognaise|tomate|lasagne|spaghetti|pizza|margherita|napolitain|arrabbiata|parmigiana|ratatouille|pates/, { w: 3, fat: 1, acid: 3 }, ['pasta'], /chianti|sangiovese|barbera|valpolicella|montepulciano|dolcetto|primitivo|cote du rhone|rose|toscane|italie|sicile|provence/),
    D('Pâtes et cuisine du monde', 'Risotto et pâtes à la crème', /carbonara|risotto|alfredo|gratin|tagliatelle|a la creme|ravioli|gnocchi|croque/, { w: 3, fat: 3 }, ['pasta']),
    D('Pâtes et cuisine du monde', 'Plat de légumes', /vegetarien|legume|asperge|artichaut|courgette|aubergine|poelee|gratin de legumes|champignon|veggie|tofu|falafel|houmous/, { w: 2, fat: 1 }, ['veg']),
    D('Fromages', 'Raclette et fondue', /raclette|fondue|tartiflette|reblochon|croziflette|berthoud|morbier|mont d or|vacherin/, { w: 4, fat: 3, acid: 1 }, ['presse'], /savoie|apremont|roussette|jacquere|chignin|crepy|bugey|jura|arbois|chasselas|gamay|pinot noir|mondeuse/),
    D('Fromages', 'Fromage de chèvre', /chevre|crottin|sainte maure|valencay|picodon|banon|cabecou|rocamadour/, { w: 2, fat: 1, acid: 2 }, ['chevre'], /sancerre|pouilly fume|menetou|quincy|reuilly|touraine|sauvignon|vouvray|chenin|muscadet/),
    D('Fromages', 'Fromage bleu', /roquefort|bleu|gorgonzola|stilton|fourme|persille/, { w: 4, fat: 2 }, ['bleu'], /sauternes|monbazillac|banyuls|maury|porto|muscat|jurancon|coteaux du layon|vin jaune|tokaj|barsac/, { salt: 3 }),
    D('Fromages', 'Brie, camembert, munster', /brie|camembert|munster|epoisses|maroilles|coulommiers|neufchatel|livarot|pont l eveque|saint marcellin|saint felicien|fromage a pate molle|croute fleurie|croute lavee/, { w: 3, fat: 3 }, ['molle'], /bourgogne|champagne|alsace|gewurztraminer|pinot noir|cote de nuits|pomerol|saint emilion/),
    D('Fromages', 'Comté et fromages à pâte pressée', /comte|beaufort|gruyere|emmental|cantal|salers|tomme|ossau|abondance|parmesan|parmigiano|manchego|cheddar|gouda|mimolette|saint nectaire|laguiole|fromage|plateau de fromages/, { w: 3, fat: 2 }, ['presse'], /jura|arbois|savoie|vin jaune|chardonnay|bourgogne|bordeaux|rhone|cote du rhone|madiran|pinot noir|saint emilion/),
    D('Entrées', 'Salade composée', /salade|crudite|cesar|tomate mozzarella/, { w: 1, acid: 2 }, ['veg']),
    D('Entrées', 'Quiche lorraine', /quiche|tarte salee|flammekueche|tarte flambee/, { w: 2, fat: 2 }, ['oeuf'], /alsace|riesling|pinot gris|sylvaner|pinot blanc|cremant d alsace/),
    D('Entrées', 'Soupe ou velouté', /soupe|veloute|potage/, { w: 2, fat: 1 }, ['veg']),
    D('Entrées', 'Omelette', /\boeuf|omelette|quenelle/, { w: 2, fat: 2 }, ['oeuf']),
    D('Desserts', 'Chocolat', /chocolat|brownie|fondant|mousse au chocolat|cacao|tiramisu|moka|cafe/, { w: 4, fat: 3, sweet: 3 }, ['dessert'], /banyuls|maury|porto|rivesaltes|pedro ximenez|recioto|zinfandel|late bottled/),
    D('Desserts', 'Fruits rouges et tartes aux fruits', /fruits rouges|fraise|framboise|cerise|tarte aux fruits|clafoutis|salade de fruits|myrtille|cassis|rhubarbe|tarte aux pommes|peche|abricot|melon/, { w: 2, acid: 1, sweet: 2 }, ['dessert'], /muscat|moscato|asti|champagne|vouvray|coteaux du layon|loupiac|brachetto|banyuls|rose/),
    D('Desserts', 'Tarte au citron', /citron|agrume|orange|pamplemousse|meringue|lemon|ananas|mangue|fruit de la passion/, { w: 2, acid: 3, sweet: 2 }, ['dessert'], /muscat|champagne|moscato|asti|vouvray|coteaux du layon|riesling|vendange tardive|chenin/),
    D('Desserts', 'Crème brûlée', /tatin|pomme|poire|caramel|creme brulee|flan|panna cotta|ile flottante|vanille|creme anglaise|riz au lait|crepe|noix|tarte aux noix|pain d epices/, { w: 3, fat: 2, sweet: 3 }, ['dessert'], /sauternes|monbazillac|jurancon|muscat|coteaux du layon|vouvray|loupiac|barsac|sainte croix|rivesaltes|tokaj|vendange tardive/),
    D('Desserts', 'Gâteau et pâtisserie', /gateau|patisserie|dessert|biscuit|macaron|millefeuille|eclair|opera|paris brest|glace|sorbet|sucre|galette|brioche|madeleine/, { w: 3, fat: 2, sweet: 3 }, ['dessert'])
  ];
  const DISH_GROUPS = [...new Set(CATALOG.map(d => d.g))];

  /* Modificateurs lus dans le texte (sauce, cuisson, épices…) */
  const MODS = [
    [/creme|cremeu|beurre blanc|beurre|gratin|carbonara|alfredo|fromage fondu|mayonnaise|hollandaise|bechamel/, p => { p.fat = Math.min(3, p.fat + 1); }, 'sauce crémeuse'],
    [/tomate|citron|vinaigre|vinaigrette|agrume|oseille|moutarde|cornichon|marine|ceviche|pickles/, p => { p.acid = Math.min(3, p.acid + 1); }, 'note acide'],
    [/epice|pimente|piment|curry|harissa|wasabi|gingembre|poivre|tandoori|cajun|chorizo|colombo/, p => { p.spice = Math.min(3, p.spice + 1); }, 'épices'],
    [/fume|grille|barbecue|bbq|plancha|brase|roti|saisi|flambe|poele/, p => { p.smoke = Math.min(2, p.smoke + 1); }, 'grillé ou fumé'],
    [/truffe|champignon|cepe|morille|girolle|sous bois|trompette|pleurote/, p => { p.earthy = 1; }, 'sous-bois'],
    [/miel|sucre sale|abricot|figue|pruneau|datte|confiture|chutney|fruits secs|orange|mangue|ananas/, p => { p.sweet = Math.min(3, Math.max(p.sweet, 1) + (p.sweet ? 0 : 0)); if (!p.sweet) p.sweet = 1; }, 'touche sucrée'],
    [/mijote|braise|ragout|sauce brune|longuement|confit/, p => { p.w = Math.min(5, p.w + 1); }, 'cuisson longue'],
    [/cru|carpaccio|tartare|a la vapeur|vapeur|pochee|poche|froid|vinaigrette/, p => { p.w = Math.max(1, p.w - 1); }, 'plat léger']
  ];

  function dishProfile(text) {
    const q = norm(text);
    const hits = CATALOG.filter(d => d.k.test(q + ' '));
    const base = hits[0];
    const p = Object.assign({ w: 3, fat: 1, acid: 0, spice: 0, sweet: 0, smoke: 0, earthy: 0, fish: 0, red: 0, salt: 0 }, base ? base.p : {});
    if (base && base.extra) Object.assign(p, base.extra);
    const dish = { name: '', text: String(text || '').trim(), known: !!base, w: p.w, fat: p.fat, acid: p.acid, spice: p.spice, sweet: p.sweet, smoke: p.smoke, earthy: p.earthy, fish: p.fish, red: p.red, salt: p.salt, tags: [], terroir: null, mods: [] };
    if (base) { dish.tags = base.tags.slice(); dish.terroir = base.terroir; dish.family = base.n; if (base.extra) { for (const k of ['fish', 'red', 'earthy', 'salt']) if (base.extra[k] != null) dish[k] = base.extra[k]; } }
    if (hits.length > 1) { const sec = hits.slice(1).map(h => h.tags[0]).filter(t => t && !dish.tags.includes(t)); dish.sec = [...new Set(sec)]; if (!dish.terroir) dish.terroir = hits.slice(1).map(h => h.terroir).find(Boolean) || null; } else dish.sec = [];
    if (base && base.tags[0] !== 'dessert') {
      for (const [re, fn, lab] of MODS) {
        if (re.test(q)) { const before = JSON.stringify([dish.w, dish.fat, dish.acid, dish.spice, dish.sweet, dish.smoke, dish.earthy]); const pr = { w: dish.w, fat: dish.fat, acid: dish.acid, spice: dish.spice, sweet: dish.sweet, smoke: dish.smoke, earthy: dish.earthy }; fn(pr); Object.assign(dish, pr); if (before !== JSON.stringify([dish.w, dish.fat, dish.acid, dish.spice, dish.sweet, dish.smoke, dish.earthy])) dish.mods.push(lab); }
      }
    } else if (!base) {
      for (const [re, fn, lab] of MODS) if (re.test(q)) { const pr = { w: dish.w, fat: dish.fat, acid: dish.acid, spice: dish.spice, sweet: dish.sweet, smoke: dish.smoke, earthy: dish.earthy }; fn(pr); Object.assign(dish, pr); dish.mods.push(lab); }
    }
    if (dish.sweet >= 2 && !dish.tags.includes('dessert') && !/sucre sale|miel|fruit/.test(q)) dish.sweet = 1;
    dish.name = base ? (q === norm(base.n) ? base.n : cap(dish.text)) : cap(dish.text);
    return dish;
  }
  const cap = s => { s = String(s || ''); return s.charAt(0).toUpperCase() + s.slice(1); };

  /* ───────── Profil d'un vin à partir de sa fiche ───────── */
  const WINE = [
    ['r', /pinot noir|bourgogne|cote de nuits|cote de beaune|marsannay|irancy|mercurey|givry|rully|santenay|savigny|aloxe/, { body: 2.5, tan: 1, acid: 3, earthy: 1 }],
    ['r', /gevrey|chambolle|vosne|nuits saint|volnay|pommard|corton|chambertin|morey|clos de|beaune/, { body: 3, tan: 1.5, acid: 3, earthy: 1 }],
    ['r', /gamay|beaujolais|chiroubles|regnie|chenas|julienas|saint amour|coteaux du lyonnais/, { body: 2, tan: 1, acid: 3 }],
    ['r', /morgon|moulin a vent|fleurie|brouilly/, { body: 2.5, tan: 1.5, acid: 3 }],
    ['r', /chinon|bourgueil|saumur|anjou|touraine|cabernet franc/, { body: 2.5, tan: 1.5, acid: 3 }],
    ['r', /arbois|trousseau|poulsard|jura|alsace/, { body: 2, tan: 1, acid: 3 }],
    ['r', /valpolicella|dolcetto|bardolino|lambrusco|frappato|schiava/, { body: 2, tan: 1, acid: 3 }],
    ['r', /chianti|sangiovese|montepulciano|barbera|nero d avola|primitivo|zinfandel|rioja|tempranillo|crianza|sicile/, { body: 3.5, tan: 2, acid: 3 }],
    ['r', /bordeaux|medoc|haut medoc|graves|fronsac|lalande|castillon|cotes de bourg|blaye|listrac|moulis|pessac|cote de bordeaux/, { body: 3.5, tan: 2.5, acid: 2.5 }],
    ['r', /saint emilion|pomerol|merlot/, { body: 4, tan: 2, acid: 2.5 }],
    ['r', /margaux|saint julien|pauillac|saint estephe|cabernet sauvignon/, { body: 4.5, tan: 3, acid: 2.5 }],
    ['r', /cote du rhone|rhone|ventoux|luberon|grenache|costieres|lirac|beaumes|rasteau|cairanne|vinsobres/, { body: 3.5, tan: 2, acid: 2 }],
    ['r', /gigondas|chateauneuf|vacqueyras/, { body: 4.5, tan: 2.5, acid: 2 }],
    ['r', /syrah|shiraz|hermitage|cote rotie|cornas|saint joseph|crozes/, { body: 4.5, tan: 3, acid: 2.5 }],
    ['r', /languedoc|corbieres|minervois|fitou|saint chinian|faugeres|roussillon|pic saint loup|larzac|cotes de provence|provence|fronton|buzet|bergerac|gaillac|carignan|mourvedre|gascogne|cotes catalanes|malepere/, { body: 4, tan: 2.5, acid: 2 }],
    ['r', /cahors|malbec|madiran|tannat|bandol|barolo|barbaresco|nebbiolo|brunello|amarone|priorat|ribera|toro|sagrantino|taurasi|aglianico/, { body: 5, tan: 3, acid: 2.5 }],
    ['b', /muscadet|sancerre|pouilly fume|menetou|quincy|reuilly|sauvignon|entre deux mers|picpoul|vinho verde|albarino|txakoli|gros plant|petit chablis|aligote|saint bris|soave|pinot grigio|vermentino|gascogne|bergerac|gruner|sylvaner|pinot blanc|chasselas|rueda/, { body: 2, acid: 3.5 }],
    ['b', /chablis|riesling|chenin|vouvray|montlouis|savennieres|anjou|touraine/, { body: 3, acid: 3.5 }],
    ['b', /riesling/, { aro: 1 }],
    ['b', /gewurztraminer|muscat|pinot gris|torrontes|viognier/, { body: 3.5, acid: 2, aro: 2, rich: 1 }],
    ['b', /chardonnay|bourgogne|macon|saint veran|montagny|vire clesse|saint aubin/, { body: 3.5, acid: 3, rich: 1 }],
    ['b', /meursault|puligny|chassagne|montrachet|corton|pouilly fuisse|graves|pessac/, { body: 4, acid: 2.5, rich: 2 }],
    ['b', /hermitage|crozes|saint joseph|marsanne|roussanne|cote du rhone|chateauneuf|condrieu|cassis|bandol|lirac|luberon|ventoux/, { body: 4, acid: 2, rich: 1.5 }],
    ['b', /condrieu/, { aro: 2, body: 4 }],
    ['b', /vin jaune|savagnin|chateau chalon|arbois|jura/, { body: 4, acid: 3, rich: 1.5 }],
    ['p', /tavel/, { body: 3.5, acid: 2 }],
    ['p', /provence|bandol|cotes de provence|luberon|ventoux/, { body: 2, acid: 2.5 }],
    ['p', /anjou|cabernet d anjou|rose d anjou/, { sweet: 1 }],
    ['e', /champagne|millesime|cuvee prestige|blanc de noirs|chardonnay|pinot/, { body: 3.5, acid: 3.5, rich: 1 }],
    ['e', /blanc de blancs/, { body: 2.5, acid: 4 }],
    ['e', /prosecco|moscato|clairette|blanquette|lambrusco/, { body: 2, sweet: 1 }],
    ['e', /asti|brachetto/, { body: 2, sweet: 3 }],
    ['e', /cremant|cava|franciacorta|trento|methode traditionnelle|petillant/, { body: 2.5, acid: 3 }],
    ['*', /sauternes|barsac|monbazillac|loupiac|cadillac|sainte croix du mont|cerons|pacherenc du vic bilh|coteaux du layon|quarts de chaume|bonnezeaux|moelleux|liquoreux|vendanges? tardives?|selection de grains nobles|\bsgn\b|tokaj|tokay|passito|recioto|vin santo|eiswein|icewine|late harvest|vin de paille|muscat de beaumes|beaumes de venise|muscat de frontignan|muscat de rivesaltes|rivesaltes|banyuls|maury|porto|pineau|pedro ximenez|jurancon|rasteau/, { sweet: 3, body: 4, acid: 3, tan: 0 }]
  ];
  const CODE = { rouge: 'r', blanc: 'b', 'rosé': 'p', rose: 'p', effervescent: 'e' };
  function wineProfile(b) {
    const code = CODE[norm(b.color)] || '';
    const t = norm([b.name, b.appellation, b.region, b.grape, b.producer].join(' ')) + ' ';
    const w = code === 'r' ? { body: 3, tan: 2, acid: 2.5 } : code === 'b' ? { body: 2.5, tan: 0, acid: 3 } : code === 'p' ? { body: 2.5, tan: 0, acid: 2.5 } : code === 'e' ? { body: 2.5, tan: 0, acid: 3.5 } : { body: 3, tan: 1, acid: 2.5 };
    w.color = code; w.sweet = 0; w.rich = 0; w.aro = 0; w.earthy = 0; w.known = false;
    for (const [c, re, pr] of WINE) if ((c === '*' || c === code) && re.test(t)) { Object.assign(w, pr); w.known = true; }
    if (/demi sec/.test(t)) w.sweet = Math.max(w.sweet, 2);
    else if (/\bdoux\b/.test(t)) w.sweet = 3;
    else if (/\bsec\b|brut nature|extra brut|\bbrut\b/.test(t) && !/moelleux|liquoreux|vendange/.test(t)) w.sweet = code === 'e' ? 0 : (/jurancon|rivesaltes/.test(t) ? 0 : w.sweet);
    const y = +b.vintage, age = y > 1900 ? new Date().getFullYear() - y : null;
    if (code === 'r' && age != null) { if (age >= 15) { w.tan = Math.max(0.5, w.tan - 1); w.earthy = 1; } else if (age >= 8) { w.tan = Math.max(0.5, w.tan - 0.5); w.earthy = Math.max(w.earthy, 0.5); } }
    return w;
  }

  /* ───────── Règles générales : chaque règle ajoute ou retire des points et dit pourquoi ───────── */
  const COLOR_PREF = {      // note de la couleur selon la famille de plat
    boeuf: { r: 20, b: -14, p: -8, e: -10 }, agneau: { r: 20, b: -14, p: -8, e: -10 }, gibier: { r: 22, b: -16, p: -10, e: -12 },
    canard: { r: 16, b: -2, p: -2, e: 0 }, porc: { r: 9, b: 8, p: 7, e: 2 }, veau: { r: 6, b: 10, p: 6, e: 4 }, volaille: { r: 8, b: 11, p: 6, e: 4 },
    poisson: { r: -18, b: 20, p: 8, e: 13 }, mer: { r: -26, b: 20, p: 3, e: 17 },
    chevre: { r: 3, b: 20, p: 5, e: 6 }, bleu: { r: 6, b: 3, p: -8, e: -4 }, molle: { r: 10, b: 9, p: 2, e: 10 }, presse: { r: 11, b: 13, p: 3, e: 3 },
    dessert: { r: -6, b: 6, p: -8, e: 6 }, apero: { r: -4, b: 11, p: 10, e: 20 }, foie: { r: -2, b: 10, p: -6, e: 7 }, oeuf: { r: 0, b: 10, p: 4, e: 6 },
    veg: { r: 3, b: 10, p: 8, e: 4 }, pasta: { r: 17, b: 2, p: 6, e: 0 }, charcut: { r: 10, b: 4, p: 10, e: 6 }, epice: { r: -4, b: 8, p: 9, e: 8 }
  };
  const STYLES = [
    { n: 'Rouge léger et fruité (gamay, pinot noir)', w: { color: 'r', body: 2, tan: 1, acid: 3, sweet: 0, rich: 0, aro: 0, earthy: 0 } },
    { n: 'Rouge souple et rond (merlot, grenache)', w: { color: 'r', body: 3.5, tan: 1.5, acid: 2.5, sweet: 0, rich: 0, aro: 0, earthy: 0 } },
    { n: 'Rouge structuré (cabernet, syrah, bordeaux)', w: { color: 'r', body: 4, tan: 3, acid: 2.5, sweet: 0, rich: 0, aro: 0, earthy: 0 } },
    { n: 'Rouge puissant et profond (cahors, madiran, barolo)', w: { color: 'r', body: 5, tan: 3, acid: 2.5, sweet: 0, rich: 0, aro: 0, earthy: 0.5 } },
    { n: 'Blanc sec et vif (sauvignon, muscadet, chablis)', w: { color: 'b', body: 2, tan: 0, acid: 3.5, sweet: 0, rich: 0, aro: 0, earthy: 0 } },
    { n: 'Blanc ample et boisé (chardonnay, viognier)', w: { color: 'b', body: 4, tan: 0, acid: 2.5, sweet: 0, rich: 2, aro: 1, earthy: 0 } },
    { n: 'Blanc aromatique (riesling, gewurztraminer, pinot gris)', w: { color: 'b', body: 3, tan: 0, acid: 3, sweet: 0.5, rich: 0, aro: 2, earthy: 0 } },
    { n: 'Rosé sec et frais', w: { color: 'p', body: 2.5, tan: 0, acid: 2.5, sweet: 0, rich: 0, aro: 0, earthy: 0 } },
    { n: 'Effervescent brut (champagne, crémant)', w: { color: 'e', body: 2.5, tan: 0, acid: 3.5, sweet: 0, rich: 0, aro: 0, earthy: 0 } },
    { n: 'Blanc doux ou liquoreux (sauternes, muscat, vendanges tardives)', w: { color: 'b', body: 4, tan: 0, acid: 3, sweet: 3, rich: 0, aro: 1, earthy: 0 } }
  ];

  function score(d, w, b) {
    let s = 50; const why = []; const add = (pts, txt) => { s += pts; if (txt) why.push({ ok: pts > 0, pts, txt }); };
    const sweetDish = d.sweet >= 2, weak = !d.known && !d.mods.length;
    // 1. Puissance
    const diff = w.body - d.w, ad = Math.abs(diff);
    if (ad <= 0.5) add(18, 'Même puissance que le plat');
    else if (ad <= 1) add(9, null);
    else add(-(sweetDish && w.sweet >= 2 ? 3 : 8) * (ad - 0.5), sweetDish && w.sweet >= 2 ? null : diff > 0 ? 'Vin plus puissant que le plat : il le couvrirait' : 'Vin trop léger pour ce plat');
    // 2. Famille de plat : couleur de vin
    if (w.color && d.tags.length) {
      const pr = d.tags.map((t, i) => (COLOR_PREF[t] ? COLOR_PREF[t][w.color] * (i ? 0.5 : 1) : 0));
      const sec = (d.sec || []).map(t => (COLOR_PREF[t] ? COLOR_PREF[t][w.color] * 0.4 : 0));
      let c = pr.reduce((a, x) => a + x, 0) + sec.reduce((a, x) => a + x, 0);
      if (d.fish === 2 && w.color === 'r' && w.tan <= 1.5) c += 10;           // saumon, thon : un rouge léger passe
      const nm = { r: 'rouge', b: 'blanc', p: 'rosé', e: 'effervescent' }[w.color];
      if (c >= 8) add(c, 'Un ' + nm + ' est un bon choix pour ce plat'); else if (c <= -8) add(c, 'Un ' + nm + ' s\'accorde mal avec ce plat'); else add(c, null);
    }
    // 3. Sucre
    if (sweetDish) {
      if (w.sweet >= d.sweet) add(24, 'Aussi sucré que le dessert (sinon le vin paraît aigre)');
      else add(-14 * (d.sweet - w.sweet) - 6, 'Pas assez sucré pour un dessert');
      if (w.color === 'e' && w.sweet >= 2) add(4, null);
    } else {
      if (d.tags.includes('bleu') || d.tags.includes('foie')) { if (w.sweet >= 2.5) add(26, 'Son sucre contraste avec le gras et le sel'); else if (w.sweet >= 1) add(8, null); }
      else if (d.spice >= 2) { if (w.sweet >= 1 && w.sweet < 3) add(8, 'Un soupçon de sucre apaise le piment'); else if (w.sweet >= 3) add(-12, 'Trop sucré pour ce plat'); }
      else if (w.sweet >= 2) add(-18, 'Vin sucré, le plat ne l\'est pas');
    }
    // 4. Tanins
    if (w.color === 'r') {
      if ((d.red || d.fat >= 3) && !d.fish) add(Math.min(10, w.tan * 4), w.tan >= 2 ? 'Ses tanins s\'accordent au gras et aux fibres de la viande' : null);
      if (d.fish || d.spice >= 2 || sweetDish || d.acid >= 3) add(-Math.min(14, w.tan * 5), w.tan >= 2 ? (d.fish ? 'Les tanins durcissent le poisson' : d.spice >= 2 ? 'Tanins et épices se heurtent' : 'Trop de tanins pour ce plat') : null);
    }
    // 5. Acidité
    if (d.acid >= 2) { const a = 6 * (w.acid - 2.5); add(a, a >= 5 ? 'Assez vif pour répondre à l\'acidité du plat' : a <= -5 ? 'Manque de vivacité pour un plat acide' : null); }
    if (d.fat >= 2) { const a = (w.acid >= 3 ? 7 : 0) + (w.color === 'e' ? 6 : 0); if (a) add(a, w.color === 'e' ? 'Les bulles et la fraîcheur nettoient le gras' : 'Son acidité coupe le gras'); }
    // 6. Épices
    if (d.spice >= 2) { if (w.aro >= 1) add(9, 'Aromatique et fruité, il tient les épices'); if (w.body > 3.5) add(-6 * (w.body - 3.5), 'Trop alcooleux pour des épices fortes'); if (w.color === 'e' || w.color === 'p') add(4, null); }
    // 7. Grillé, boisé, crémeux
    if (d.smoke >= 1 && w.rich >= 1) add(5, 'Sa rondeur boisée accompagne le grillé');
    if (d.fat >= 2 && w.color === 'b' && w.rich >= 1.5 && !d.fish) add(7, 'Un blanc ample accompagne bien un plat riche');
    if (d.w <= 2 && w.rich >= 2) add(-7, 'Trop boisé pour un plat délicat');
    // 8. Sous-bois
    if (d.earthy && w.earthy >= 0.5) add(8, 'Ses arômes de sous-bois répondent aux champignons ou au gibier');
    // 9. Terroir
    if (d.terroir) { const t = norm([b.appellation, b.region, b.name, b.grape].join(' ')); if (d.terroir.test(t)) add(12, 'Accord de terroir : ce vin se marie traditionnellement à ce plat'); }
    // 10. Fiche de la bouteille
    if (root.Pairing && b.pairings && d.text && root.Pairing.match(b.pairings, d.text)) add(10, 'Sa fiche cite déjà ce type de plat');
    // 11. Maturité
    const ws = typeof root.windowState === 'function' ? root.windowState(b) : null;
    if (ws === 0) add(6, 'À boire maintenant'); else if (ws === 1) add(-6, 'Encore jeune : fenêtre de dégustation pas ouverte'); else if (ws === -1) add(-8, 'Peut-être passé : fenêtre de dégustation dépassée');
    if (!w.known && weak) s = Math.min(s, 70);
    return { raw: s, score: Math.round(100 / (1 + Math.exp(-(s - 62) / 17))), why };
  }

  function rulesFor(d) {
    const r = [];
    r.push(d.w >= 4 ? 'Plat puissant : il faut un vin de caractère qui ne se laisse pas écraser.' : d.w <= 2 ? 'Plat délicat : un vin léger et frais, qui ne couvre pas le plat.' : 'Le vin doit avoir la même puissance que le plat.');
    if (d.fish) r.push('Poisson et fruits de mer : blanc sec, vif, ou bulles. Les tanins prennent un goût métallique.');
    if (d.red || d.tags.some(t => ['boeuf', 'agneau', 'gibier'].includes(t))) r.push('Viande rouge : des tanins fermes adoucissent la mâche et le gras.');
    if (d.fat >= 2) r.push('Plat gras : l\'acidité ou les bulles nettoient le palais.');
    if (d.acid >= 2) r.push('Plat acide (tomate, citron, vinaigrette) : le vin doit être vif, sinon il paraît plat.');
    if (d.spice >= 2) r.push('Plat épicé : peu de tanins, peu d\'alcool, un vin fruité ou aromatique, éventuellement un soupçon de sucre.');
    if (d.sweet >= 2) r.push('Dessert : le vin doit être au moins aussi sucré que lui, sinon il paraît aigre.');
    if (d.tags.includes('bleu')) r.push('Fromage bleu : le sucre d\'un vin liquoreux contraste avec le sel et le piquant.');
    if (d.tags.includes('foie')) r.push('Foie gras : le moelleux (sauternes, vendanges tardives) fait écho au gras.');
    if (d.tags.includes('chevre')) r.push('Chèvre : l\'acidité vive d\'un blanc répond à celle du fromage.');
    if (d.smoke >= 1) r.push('Grillé ou fumé : un vin rond, mûr ou légèrement boisé tient tête.');
    if (d.earthy) r.push('Champignons, truffe, gibier : des vins évolués ou de pinot noir, aux arômes de sous-bois.');
    if (d.terroir) r.push('Ce qui pousse ensemble va ensemble : les vins de la région du plat sont avantagés.');
    r.push('À qualité égale, les vins à boire maintenant passent avant ceux trop jeunes ou fatigués.');
    return r;
  }

  function bestStyles(d) {
    return STYLES.map(s => ({ n: s.n, sc: score(d, Object.assign({ known: true }, s.w), {}).score })).sort((a, b) => b.sc - a.sc).slice(0, 2);
  }

  /* Résultat complet : bouteilles en cave uniquement, doublons regroupés */
  function suggest(text, bottles) {
    const dish = dishProfile(text);
    const groups = new Map();
    for (const b of bottles) {
      if (b.status !== 'in') continue;
      const k = norm([b.name, b.producer, b.vintage, b.color].join('|'));
      const g = groups.get(k); if (g) { g.n++; g.ids.push(b.id); continue; }
      const w = wineProfile(b), r = score(dish, w, b);
      groups.set(k, { b, n: 1, ids: [b.id], w, score: r.score, raw: r.raw, why: r.why });
    }
    const all = [...groups.values()].sort((a, b) => b.raw - a.raw || (a.b.vintage || 0) - (b.b.vintage || 0));
    return { dish, rules: rulesFor(dish), styles: bestStyles(dish), top: all.slice(0, 3), total: all.length, all };
  }


  /* ───────── Liste de course : incontournables absents de la cave ───────── */
  const E = (cat, a, re, prio, pour) => ({ cat, a, re, prio, pour });
  const ESSENTIALS = [
    E('Bulles', 'Champagne', /champagne/, 1, 'apéritif, fêtes, fruits de mer, foie gras'),
    E('Bulles', 'Crémant (Alsace, Loire, Bourgogne)', /cremant/, 2, 'apéritif, desserts légers, repas entre amis'),
    E('Bulles', 'Prosecco, cava ou franciacorta', /prosecco|cava|franciacorta|trento|moscato d asti|asti/, 3, 'apéritif, brunch, fruits'),
    E('Blancs vifs', 'Chablis', /chablis/, 1, 'huîtres, poissons, fromages de chèvre'),
    E('Blancs vifs', 'Sancerre ou Pouilly-Fumé', /sancerre|pouilly fume|menetou|quincy|reuilly/, 1, 'chèvre, poissons, salades, asperges'),
    E('Blancs vifs', 'Muscadet', /muscadet/, 2, 'huîtres, fruits de mer, poissons'),
    E('Blancs vifs', 'Riesling d\'Alsace', /riesling/, 1, 'choucroute, poissons, cuisine épicée, sushis'),
    E('Blancs amples', 'Bourgogne blanc (Mâcon, Meursault, Saint-Véran…)', /macon|meursault|puligny|chassagne|saint veran|pouilly fuisse|montagny|saint aubin|bourgogne blanc|corton charlemagne|chardonnay/, 1, 'volaille, poisson à la crème, fromages à pâte pressée'),
    E('Blancs amples', 'Vallée du Rhône blanc (Condrieu, Hermitage, Saint-Joseph)', /condrieu|hermitage blanc|saint joseph|crozes|marsanne|roussanne|viognier|chateauneuf du pape blanc|cote du rhone blanc/, 3, 'poissons nobles, volaille en sauce, cuisine épicée douce'),
    E('Blancs amples', 'Vouvray, Savennières ou autre chenin', /vouvray|savennieres|montlouis|chenin|anjou blanc/, 2, 'porc, volaille, cuisine asiatique, fromages'),
    E('Blancs amples', 'Gewurztraminer ou Pinot gris d\'Alsace', /gewurztraminer|pinot gris|tokay/, 2, 'cuisine épicée, munster, foie gras, curry'),
    E('Blancs amples', 'Jura (Savagnin, vin jaune, Chardonnay)', /vin jaune|savagnin|chateau chalon|arbois|cotes du jura|jura/, 3, 'comté, volaille aux morilles, poulet au vin jaune'),
    E('Liquoreux', 'Sauternes ou Barsac', /sauternes|barsac|loupiac|cadillac|sainte croix du mont/, 2, 'foie gras, roquefort, desserts aux fruits'),
    E('Liquoreux', 'Jurançon, Monbazillac ou Coteaux du Layon', /jurancon|monbazillac|coteaux du layon|quarts de chaume|bonnezeaux|pacherenc|vendanges? tardives?|moelleux/, 3, 'fromages bleus, tartes, foie gras'),
    E('Liquoreux', 'Banyuls, Maury ou Porto', /banyuls|maury|porto|rivesaltes|muscat de beaumes|pineau/, 3, 'chocolat, fromages bleus, fin de repas'),
    E('Rosés', 'Rosé de Provence ou Bandol', /provence|bandol rose|cotes de provence|coteaux d aix|rose/, 2, 'apéritif, grillades d\'été, cuisine méditerranéenne'),
    E('Rosés', 'Tavel ou Lirac rosé', /tavel|lirac/, 3, 'charcuterie, plats épicés, barbecue'),
    E('Rouges légers', 'Bourgogne rouge (Pinot noir)', /pinot noir|bourgogne|cote de nuits|cote de beaune|gevrey|chambolle|vosne|volnay|pommard|mercurey|givry|marsannay|santenay/, 1, 'volaille, veau, gibier à plume, champignons'),
    E('Rouges légers', 'Beaujolais (Morgon, Fleurie, Brouilly…)', /beaujolais|morgon|fleurie|brouilly|moulin a vent|julienas|chenas|chiroubles|regnie|saint amour|gamay/, 1, 'charcuterie, pizza, repas du quotidien'),
    E('Rouges légers', 'Loire rouge (Chinon, Bourgueil, Saumur-Champigny)', /chinon|bourgueil|saumur champigny|saint nicolas|anjou rouge|touraine rouge|cabernet franc/, 2, 'rillettes, volaille, charcuterie, grillades légères'),
    E('Rouges souples', 'Côtes du Rhône (Villages, Cairanne…)', /cote du rhone|cairanne|rasteau|vinsobres|ventoux|luberon|costieres|lirac|rhone/, 1, 'cuisine familiale, pizza, viandes grillées'),
    E('Rouges souples', 'Saint-Émilion, Pomerol ou Bordeaux rive droite', /saint emilion|pomerol|fronsac|lalande|castillon|cotes de bourg|merlot/, 1, 'canard, agneau, fromages, viandes rôties'),
    E('Rouges souples', 'Languedoc-Roussillon', /languedoc|corbieres|minervois|fitou|saint chinian|faugeres|pic saint loup|larzac|roussillon|cotes catalanes|picpoul/, 2, 'grillades, cassoulet, plats du Sud'),
    E('Rouges souples', 'Italie (Chianti, Valpolicella, Barbera…)', /chianti|sangiovese|valpolicella|barbera|montepulciano|primitivo|nero d avola|dolcetto|toscane|piemont|sicile|italie/, 2, 'pâtes, pizza, osso buco'),
    E('Rouges souples', 'Espagne (Rioja, Ribera del Duero)', /rioja|ribera|tempranillo|priorat|navarra|espagne|toro/, 3, 'agneau, grillades, tapas, jambon'),
    E('Rouges structurés', 'Médoc, Haut-Médoc, Pauillac, Margaux…', /medoc|pauillac|margaux|saint julien|saint estephe|listrac|moulis|graves|pessac|bordeaux/, 1, 'côte de bœuf, agneau, fromages affinés'),
    E('Rouges structurés', 'Châteauneuf-du-Pape ou Gigondas', /chateauneuf|gigondas|vacqueyras|beaumes/, 2, 'gibier, viandes en sauce, daube'),
    E('Rouges structurés', 'Rhône nord (Crozes-Hermitage, Saint-Joseph, Côte-Rôtie)', /hermitage|cote rotie|cornas|saint joseph|crozes|syrah/, 2, 'viandes rouges, gibier, charcuterie fine'),
    E('Rouges structurés', 'Sud-Ouest (Cahors, Madiran)', /cahors|madiran|malbec|tannat|fronton|buzet|bergerac|gaillac|marcillac/, 2, 'cassoulet, canard, bœuf grillé'),
    E('Rouges structurés', 'Bandol, Bairrais ou grand rouge du Sud', /bandol|mourvedre|les baux|palette|baux de provence/, 3, 'daube, gibier, viandes rôties'),
    E('Rouges structurés', 'Piémont ou Toscane (Barolo, Barbaresco, Brunello)', /barolo|barbaresco|brunello|nebbiolo|amarone|taurasi|aglianico/, 3, 'gibier, truffe, osso buco, rôtis')
  ];

  /* régions et types de plats : chaque incontournable est rattaché à une région et aux plats qu'il sert */
  const PLATS = { apero: 'Apéritif', mer: 'Fruits de mer et huîtres', poisson: 'Poissons', volaille: 'Volaille et veau', charcuterie: 'Charcuterie et cochonnailles', grill: 'Viandes rouges et grillades', gibier: 'Gibier et plats mijotés', fromage: 'Fromages', foie: 'Foie gras et terrines', epice: 'Cuisine épicée et asiatique', pates: 'Pâtes, pizza et cuisine italienne', legumes: 'Légumes et végétarien', dessert: 'Desserts et chocolat' };
  const REGIONS = ['Champagne', 'Alsace', 'Bourgogne', 'Beaujolais', 'Jura et Savoie', 'Loire', 'Rhône', 'Provence et Corse', 'Languedoc-Roussillon', 'Sud-Ouest', 'Bordeaux', 'Italie', 'Espagne et Portugal', 'Allemagne et Autriche', 'Autres pays'];
  const META = [['Champagne', 'Champagne', 'apero mer foie dessert'], ['Crémant', 'Loire', 'apero dessert fromage'], ['Prosecco', 'Italie', 'apero legumes'], ['Chablis', 'Bourgogne', 'mer poisson fromage'], ['Sancerre', 'Loire', 'poisson fromage legumes apero'], ['Muscadet', 'Loire', 'mer poisson'], ['Riesling', 'Alsace', 'poisson epice charcuterie'], ['Bourgogne blanc', 'Bourgogne', 'volaille poisson fromage'], ['Vallée du Rhône blanc', 'Rhône', 'poisson volaille epice'], ['Vouvray', 'Loire', 'charcuterie volaille epice dessert'], ['Gewurztraminer', 'Alsace', 'epice fromage foie'], ['Jura', 'Jura et Savoie', 'fromage volaille'], ['Sauternes', 'Bordeaux', 'foie fromage dessert'], ['Jurançon', 'Sud-Ouest', 'dessert foie fromage'], ['Banyuls', 'Languedoc-Roussillon', 'dessert fromage'], ['Rosé de Provence', 'Provence et Corse', 'apero legumes epice'], ['Tavel', 'Rhône', 'charcuterie epice grill'], ['Bourgogne rouge', 'Bourgogne', 'volaille gibier legumes'], ['Beaujolais', 'Beaujolais', 'charcuterie pates apero'], ['Loire rouge', 'Loire', 'charcuterie volaille grill'], ['Côtes du Rhône', 'Rhône', 'grill pates charcuterie'], ['Saint-Émilion', 'Bordeaux', 'volaille grill fromage'], ['Languedoc', 'Languedoc-Roussillon', 'grill gibier charcuterie'], ['Italie', 'Italie', 'pates grill'], ['Espagne', 'Espagne et Portugal', 'grill charcuterie'], ['Médoc', 'Bordeaux', 'grill fromage'], ['Châteauneuf', 'Rhône', 'gibier grill'], ['Rhône nord', 'Rhône', 'grill gibier charcuterie'], ['Sud-Ouest', 'Sud-Ouest', 'gibier grill foie'], ['Bandol', 'Provence et Corse', 'gibier grill'], ['Piémont', 'Italie', 'gibier pates grill']];
  for (const e of ESSENTIALS) { const m = META.find(x => e.a.startsWith(x[0])); e.reg = m ? m[1] : 'Autres pays'; e.plats = (m ? m[2] : '').split(' ').filter(Boolean); }
  const X = (reg, cat, a, re, prio, pour, plats) => ESSENTIALS.push({ cat, a, re, prio, pour, reg, plats: plats.split(' ') });
  X('Champagne', 'Bulles', 'Champagne rosé ou blanc de noirs', /champagne rose|blanc de noirs|rose de saignee/, 3, 'charcuterie fine, volaille, saumon, desserts aux fruits rouges', 'apero charcuterie poisson dessert');
  X('Jura et Savoie', 'Bulles', 'Pétillant naturel, Bugey-Cerdon', /pet nat|petillant naturel|methode ancestrale|cerdon|bugey/, 3, 'apéritif, desserts aux fruits rouges, brunch', 'apero dessert');
  X('Rhône', 'Bulles', 'Clairette de Die', /clairette de die|diois/, 3, 'desserts, apéritif doux, fraises', 'apero dessert');
  X('Bordeaux', 'Blancs vifs', 'Entre-deux-Mers ou Bordeaux blanc', /entre deux mers|bordeaux blanc|bordeaux sauvignon/, 2, 'huîtres, poissons, crustacés', 'mer poisson apero');
  X('Languedoc-Roussillon', 'Blancs vifs', 'Picpoul de Pinet', /picpoul/, 3, 'huîtres, coquillages, poissons grillés', 'mer poisson apero');
  X('Espagne et Portugal', 'Blancs vifs', 'Albariño ou Vinho Verde', /vinho verde|alvarinho|albarino|rias baixas|verdejo|rueda/, 3, 'fruits de mer, poissons, tapas, sushis', 'mer poisson apero epice');
  X('Autres pays', 'Blancs vifs', 'Sauvignon blanc (Nouvelle-Zélande, Chili)', /marlborough|sauvignon blanc|nouvelle zelande|casablanca/, 3, 'asperges, salades, chèvre frais, cuisine thaï', 'legumes fromage epice poisson');
  X('Italie', 'Blancs vifs', 'Soave, Vermentino, Gavi ou Verdicchio', /soave|verdicchio|vermentino|pinot grigio|gavi|fiano|greco|falanghina|friulano|lugana/, 3, 'poissons, risotto, antipasti, fruits de mer', 'poisson mer pates apero');
  X('Allemagne et Autriche', 'Blancs vifs', 'Grüner Veltliner', /gruner|veltliner|wachau|kamptal|kremstal/, 3, 'asperges, escalope viennoise, légumes, cuisine asiatique', 'legumes volaille epice');
  X('Allemagne et Autriche', 'Blancs vifs', 'Riesling allemand (Moselle, Rheingau)', /mosel|rheingau|pfalz|kabinett|spatlese|nahe|rheinhessen|allemagne|saar|ruwer/, 2, 'cuisine asiatique, porc, poissons fumés, curry doux', 'epice poisson charcuterie');
  X('Jura et Savoie', 'Blancs vifs', 'Savoie blanc (Apremont, Chignin, Roussette)', /savoie|apremont|chignin|roussette|crepy|seyssel/, 3, 'fondue, raclette, poissons du lac, charcuterie', 'fromage poisson charcuterie');
  X('Alsace', 'Blancs vifs', 'Sylvaner, Pinot blanc ou Edelzwicker', /sylvaner|pinot blanc|edelzwicker|auxerrois/, 3, 'tarte flambée, choucroute légère, asperges, charcuterie', 'charcuterie legumes poisson');
  X('Bordeaux', 'Blancs amples', 'Pessac-Léognan ou Graves blanc', /pessac leognan blanc|graves blanc|pessac leognan|graves/, 3, 'poissons nobles, volaille à la crème, fromages de chèvre', 'poisson volaille fromage');
  X('Provence et Corse', 'Blancs amples', 'Provence blanc (Cassis, Bellet, Palette)', /cassis|bellet|palette blanc|provence blanc|vermentino de corse/, 3, 'bouillabaisse, poissons grillés, cuisine méditerranéenne', 'poisson mer legumes');
  X('Languedoc-Roussillon', 'Blancs amples', 'Limoux ou Languedoc blanc', /limoux|languedoc blanc|grenache blanc|terrasses du larzac blanc|chardonnay du languedoc/, 3, 'poissons, volaille, fromages de chèvre', 'poisson volaille fromage');
  X('Autres pays', 'Blancs amples', 'Chardonnay ou Chenin du Nouveau Monde', /napa|sonoma|california|californie|stellenbosch|swartland|hawke|barossa blanc|margaret river|afrique du sud/, 3, 'volaille rôtie, poissons gras, cuisine thaï, homard', 'volaille poisson epice');
  X('Alsace', 'Liquoreux', 'Alsace vendanges tardives ou SGN', /vendanges tardives|selection de grains nobles|sgn|\bvt\b/, 3, 'foie gras, munster, tartes aux fruits', 'foie fromage dessert');
  X('Languedoc-Roussillon', 'Liquoreux', 'Muscat doux (Rivesaltes, Frontignan, Beaumes-de-Venise)', /muscat de|frontignan|rivesaltes|lunel|mireval|beaumes de venise|muscat doux/, 3, 'melon, desserts aux fruits, apéritif doux', 'dessert apero');
  X('Autres pays', 'Liquoreux', 'Tokaji ou vin de paille', /tokaj|vin de paille|icewine|eiswein|trockenbeerenauslese/, 3, 'foie gras, desserts aux fruits secs, bleus', 'foie dessert fromage');
  X('Italie', 'Liquoreux', 'Vin Santo, Passito ou Recioto', /passito|vin santo|recioto|moscato passito/, 3, 'biscuits secs, fromages, desserts aux amandes', 'dessert fromage');
  X('Espagne et Portugal', 'Liquoreux', 'Xérès, Madère ou Porto vieux', /xeres|sherry|jerez|pedro ximenez|oloroso|amontillado|madere|porto|tawny/, 3, 'fromages affinés, chocolat, noix, fin de repas', 'fromage dessert foie');
  X('Loire', 'Rosés', 'Rosé de Loire (Anjou, Cabernet d\'Anjou)', /rose d anjou|cabernet d anjou|rose de loire|rose de touraine/, 3, 'apéritif, charcuterie, salades, cuisine épicée douce', 'apero charcuterie epice legumes');
  X('Bourgogne', 'Rosés', 'Marsannay ou Irancy rosé', /marsannay rose|irancy rose|rose de marsannay/, 3, 'charcuterie, poissons grillés, cuisine d\'été', 'apero charcuterie poisson');
  X('Jura et Savoie', 'Rouges légers', 'Jura rouge (Poulsard, Trousseau)', /poulsard|ploussard|trousseau|jura rouge|arbois rouge/, 3, 'charcuterie, comté, volaille, champignons', 'charcuterie fromage volaille');
  X('Jura et Savoie', 'Rouges légers', 'Savoie rouge (Mondeuse, Gamay)', /mondeuse|gamay de savoie|savoie rouge|persan/, 3, 'fondue, raclette, charcuterie, tartiflette', 'fromage charcuterie');
  X('Alsace', 'Rouges légers', 'Pinot noir d\'Alsace', /alsace pinot noir|pinot noir d alsace|alsace rouge/, 3, 'tarte flambée, choucroute, volaille, charcuterie', 'charcuterie volaille');
  X('Allemagne et Autriche', 'Rouges légers', 'Zweigelt, Blaufränkisch ou Spätburgunder', /zweigelt|blaufrankisch|st laurent|spatburgunder|burgenland/, 3, 'schnitzel, charcuterie, plats mijotés légers', 'charcuterie volaille gibier');
  X('Autres pays', 'Rouges légers', 'Pinot noir du Nouveau Monde (Oregon, Nouvelle-Zélande)', /oregon|willamette|central otago|nouvelle zelande pinot|sonoma pinot/, 3, 'canard, saumon, champignons, volaille', 'volaille poisson legumes');
  X('Bordeaux', 'Rouges souples', 'Bordeaux ou Bordeaux Supérieur', /bordeaux superieur|bordeaux rouge|cotes de bordeaux|bordeaux 20/, 2, 'cuisine familiale, rôtis, fromages', 'volaille grill fromage');
  X('Provence et Corse', 'Rouges souples', 'Provence rouge (Coteaux varois, Côtes de Provence)', /coteaux varois|cotes de provence|provence rouge|coteaux d aix/, 3, 'grillades, ratatouille, agneau aux herbes', 'grill legumes');
  X('Provence et Corse', 'Rouges souples', 'Corse (Patrimonio, Ajaccio, Sartène)', /corse|patrimonio|ajaccio|sciaccarello|nielluccio|sartene|figari/, 3, 'charcuterie corse, agneau, sanglier, fromages de brebis', 'charcuterie grill gibier fromage');
  X('Sud-Ouest', 'Rouges souples', 'Gaillac, Fronton ou Buzet', /gaillac|fronton|negrette|buzet|marmandais|duras|brulhois/, 3, 'cassoulet, charcuterie, grillades, magret', 'charcuterie grill gibier');
  X('Espagne et Portugal', 'Rouges souples', 'Portugal rouge (Douro, Dão, Alentejo)', /douro|\bdao\b|alentejo|bairrada|touriga|portugal/, 3, 'grillades, morue, ragoûts, cochon de lait', 'grill gibier');
  X('Autres pays', 'Rouges souples', 'Malbec argentin ou Carmenère chilien', /mendoza|argentine|carmenere|chili|maipo|colchagua/, 3, 'asado, grillades, empanadas, burgers', 'grill pates');
  X('Autres pays', 'Rouges souples', 'Californie, Australie ou Afrique du Sud (Shiraz, Zinfandel, Pinotage)', /shiraz|barossa|mclaren|pinotage|zinfandel|napa|sonoma|californie|australie|afrique du sud|swartland/, 3, 'barbecue, ribs, plats épicés, viandes marinées', 'grill epice');
  X('Bourgogne', 'Rouges structurés', 'Bourgogne grands crus et premiers crus', /grand cru|premier cru|1er cru|romanee|chambertin|musigny|richebourg|echezeaux|corton/, 3, 'gibier à plume, volaille truffée, fromages affinés', 'gibier volaille fromage');
  X('Sud-Ouest', 'Rouges structurés', 'Pécharmant ou Bergerac rouge', /pecharmant|bergerac rouge|bergerac/, 3, 'magret, confit, cèpes, viandes rôties', 'grill gibier foie');
  X('Languedoc-Roussillon', 'Rouges structurés', 'Grands rouges du Languedoc (Pic Saint-Loup, Terrasses du Larzac)', /pic saint loup|terrasses du larzac|larzac|montpeyroux|saint georges d orques/, 3, 'agneau, gibier, daube, fromages de brebis', 'grill gibier');
  let SHOP_CATS = [...new Set(ESSENTIALS.map(e => e.cat))];
  let SHOPCFG = { level: 1, minStock: 1, low: 1, off: [], skip: [], custom: [], pin: [], fr: false };   // réglages de Configuration > Liste de course
  const rx = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const customItems = cfg => (cfg.custom || []).map(c => { const kw = (Array.isArray(c.kw) ? c.kw : String(c.kw || '').split(',')).map(norm).filter(Boolean); return kw.length ? Object.assign(E(c.cat || 'Mes ajouts', c.a, new RegExp(kw.map(rx).join('|')), +c.prio || 2, c.pour || 'selon vos envies'), { reg: 'Mes ajouts', plats: [] }) : null; }).filter(Boolean);
  function shopping(bottles, cfg) {
    cfg = cfg || SHOPCFG;
    const NOT_FR = ['Italie', 'Espagne et Portugal', 'Allemagne et Autriche', 'Autres pays'];   // « Origine France uniquement » : on écarte les appellations étrangères
    const frItem = e => /^Banyuls/.test(e.a) ? Object.assign({}, e, { a: 'Banyuls, Maury ou Muscat de Beaumes-de-Venise', re: /banyuls|maury|rivesaltes|muscat de beaumes|pineau/ }) : e;
    const LIST = (cfg.fr ? ESSENTIALS.filter(e => !NOT_FR.includes(e.reg)).map(frItem) : ESSENTIALS).concat(customItems(cfg)).filter(e => !(cfg.skip || []).includes(e.a) && !(cfg.off || []).includes(e.cat)), minS = Math.max(1, cfg.minStock || 1);
    SHOP_CATS = [...new Set(LIST.map(e => e.cat))];
    const stock = bottles.filter(b => b.status === 'in');
    const txt = stock.map(b => ({ t: norm([b.name, b.appellation, b.region, b.grape, b.producer].join(' ')) + ' ', c: CODE[norm(b.color)] || '' }));
    const catColor = { 'Bulles': 'e', 'Rosés': 'p', 'Rouges légers': 'r', 'Rouges souples': 'r', 'Rouges structurés': 'r', 'Blancs vifs': 'b', 'Blancs amples': 'b', 'Liquoreux': '' };
    const items = LIST.map(e => {
      const n = txt.filter(x => e.re.test(x.t) && (!catColor[e.cat] || !x.c || x.c === catColor[e.cat] || e.cat === 'Liquoreux')).length;
      return Object.assign({ n }, e);
    });
    const cats = SHOP_CATS.map(c => {
      const l = items.filter(i => i.cat === c), wt = i => 4 - i.prio, tot = l.reduce((a, i) => a + wt(i), 0), got = l.reduce((a, i) => a + (i.n ? wt(i) : 0), 0);
      return { cat: c, pct: tot ? Math.round(100 * got / tot) : 100, items: l };
    });
    const all = items.reduce((a, i) => a + 4 - i.prio, 0), have = items.reduce((a, i) => a + (i.n >= minS ? 4 - i.prio : 0), 0);
    return { items, cats, pct: all ? Math.round(100 * have / all) : 100, missing: items.filter(i => i.n < minS), low: items.filter(i => i.prio === 1 && i.n >= minS && i.n <= (cfg.low || 0)), total: stock.length };
  }

  const shopState = { first: true };
  const api = { setShopCfg: c => { SHOPCFG = { level: +c.level || 1, minStock: +c.minStock || 1, low: c.low === undefined ? 1 : +c.low, off: c.off || [], skip: c.skip || [], custom: c.custom || [], pin: c.pin || [], fr: !!c.fr }; shopLevel = String(SHOPCFG.level); }, shopCats: () => [...new Set(ESSENTIALS.map(e => e.cat)), 'Mes ajouts'], suggest, shopping, ESSENTIALS, dishProfile, wineProfile, catalog: CATALOG, groups: DISH_GROUPS, norm };
  root.Accord = api;
  if (typeof module !== 'undefined') module.exports = api;

  /* ───────── Interface ───────── */
  if (typeof document === 'undefined' || !document.getElementById('accBtn')) return;   // interface de l'appli seulement (la carte invités a la sienne)
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const GENERAL = [
    'Accordez la puissance : un plat léger avec un vin léger, un plat riche avec un vin de caractère.',
    'Le gras aime l\'acidité, les bulles ou les tanins ; le sel aime le sucre (roquefort et sauternes).',
    'Les tanins vont avec la viande rouge, jamais avec le poisson, les épices ou le sucre.',
    'Un plat acide demande un vin vif ; un plat sucré, un vin au moins aussi sucré.',
    'Les épices fortes préfèrent un vin fruité, peu alcoolisé, sans tanins.',
    'Ce qui pousse ensemble va ensemble : plat régional, vin de la région.',
    'La sauce compte plus que la viande : on accorde le vin à la sauce et à la cuisson.',
    'Le dessert se choisit moins sucré que le vin, jamais l\'inverse.'
  ];
  const html = `<dialog id="accDialog" aria-labelledby="accTitle">
    <div class="hhead"><h3 id="accTitle">Accord mets-vins</h3><span class="muted" id="accSub">Choisissez un plat, même absent de vos fiches : les 3 meilleures bouteilles de votre cave s'affichent.</span><button type="button" id="accClose" aria-label="Fermer">×</button></div>
    <div class="tabs" role="tablist"><button type="button" role="tab" data-t="plat" aria-selected="true">Quel vin pour ce plat ?</button><button type="button" role="tab" data-t="shop" aria-selected="false">Liste de course</button></div>
    <div id="accShop" hidden></div>
    <div id="accMain">
      <form id="accForm" autocomplete="off"><input id="accQ" type="search" placeholder="Un plat : magret de canard, sushis, raclette, tarte au citron…" aria-label="Plat"><button class="btnlike" type="submit">Trouver mes vins</button></form>
      <details id="accIdeas"><summary>Idées de plats</summary><div class="ideas">${DISH_GROUPS.map(g => `<div><b>${g}</b><div class="chips">${CATALOG.filter(d => d.g === g).map(d => `<button type="button" class="chip" data-d="${esc(d.n)}">${esc(d.n)}</button>`).join('')}</div></div>`).join('')}</div></details>
      <div id="accOut" aria-live="polite"></div>
      <details id="accRules"><summary>Règles générales de l'accord</summary><ul>${GENERAL.map(x => `<li>${x}</li>`).join('')}</ul></details>
    </div></dialog>`;
  document.body.insertAdjacentHTML('beforeend', html);
  const dlg = document.getElementById('accDialog'), out = document.getElementById('accOut'), inp = document.getElementById('accQ');
  const DOT = { r: '#7b1f3d', b: '#d9c36a', p: '#e39aa6', e: '#8fb06a', '': '#7a8580' };
  const qual = s => s >= 80 ? 'Excellent' : s >= 65 ? 'Très bon' : s >= 50 ? 'Correct' : 'Limite';
  const pill = (t, on) => on ? `<span class="pill">${t}</span>` : '';

  function render(text) {
    const S_ = typeof S !== 'undefined' ? S : { bottles: [] };
    const r = suggest(text, S_.bottles), d = r.dish;
    const intens = ['', 'très léger', 'léger', 'moyen', 'puissant', 'très puissant'][Math.round(d.w)];
    let h = `<section class="accDish"><h4>${esc(d.name)}</h4><div class="pills">${pill('Plat ' + intens, true)}${pill('Gras', d.fat >= 2)}${pill('Acide', d.acid >= 2)}${pill('Épicé', d.spice >= 2)}${pill('Sucré', d.sweet >= 2)}${pill('Grillé ou fumé', d.smoke >= 1)}${pill('Sous-bois', d.earthy)}${pill(d.fish ? 'Poisson' : '', d.fish)}</div>
      ${d.known ? '' : '<p class="muted">Plat non reconnu : précisez l\'ingrédient principal (poulet, saumon, fromage…) pour un accord plus fiable. Règles générales appliquées.</p>'}</section>
      <section><h4>Style de vin recherché</h4><ul>${r.styles.map(s => `<li>${esc(s.n)}</li>`).join('')}</ul><details><summary>Règles appliquées à ce plat</summary><ul>${r.rules.map(x => `<li>${esc(x)}</li>`).join('')}</ul></details></section>`;
    if (!r.top.length) h += '<p class="muted">Aucune bouteille en cave à proposer.</p>';
    else {
      h += `<section><h4>Vos ${r.top.length > 1 ? r.top.length + ' meilleures bouteilles' : 'meilleure bouteille'}</h4><ol class="accTop">${r.top.map((x, i) => {
        const b = x.b, why = x.why.filter(y => y.txt).sort((a, c) => Math.abs(c.pts) - Math.abs(a.pts)).slice(0, 4);
        const meta = [b.appellation, b.vintage, x.n > 1 ? x.n + ' en cave' : ''].filter(Boolean).join(' · ');
        return `<li class="accCard"><div class="rk">${i + 1}</div><div class="bd"><div class="tt"><i class="dot" style="background:${DOT[x.w.color || '']}"></i><b>${esc(b.name || '(sans nom)')}</b>${b.producer ? ' <span class="muted">' + esc(b.producer) + '</span>' : ''}</div>
          <div class="muted">${esc(meta)}</div>
          <div class="bar" role="img" aria-label="Accord ${x.score} %"><span style="width:${x.score}%"></span></div><div class="sc"><b>${qual(x.score)}</b> · ${x.score} %</div>
          <ul class="why">${why.map(y => `<li class="${y.ok ? 'ok' : 'ko'}">${esc(y.txt)}</li>`).join('')}</ul>
          <button type="button" class="btnlike" data-open="${esc(b.id)}">Voir la bouteille</button></div></li>`;
      }).join('')}</ol></section>`;
      if (r.top[0].score < 45) h += '<p class="muted">Aucune bouteille ne convient vraiment à ce plat : pensez à en acheter une dans l\'un des styles recherchés ci-dessus.</p>';
    }
    out.innerHTML = h;
    out.scrollIntoView({ block: 'nearest' });
  }
  const run = t => { t = String(t || '').trim(); if (!t) { inp.focus(); return; } inp.value = t; render(t); };
  document.getElementById('accForm').addEventListener('submit', e => { e.preventDefault(); run(inp.value); });
  document.getElementById('accIdeas').addEventListener('click', e => { const c = e.target.closest('[data-d]'); if (c) run(c.dataset.d); });
  out.addEventListener('click', e => {
    const o = e.target.closest('[data-open]'); if (!o) return;
    const b = S.bottles.find(x => x.id === o.dataset.open); if (!b) return;
    dlg.close();
    if (!unplaced(b) && typeof setView === 'function') setView('racks');
    hl = new Set([b.id]); render_(); showBottle(b);
  });
  const render_ = () => { try { window.render ? window.render() : (typeof render_app === 'function' && render_app()); } catch {} };
  /* ── Liste de course ── */
  const shop = document.getElementById('accShop'), main = document.getElementById('accMain');
  const lsGet = () => { try { return JSON.parse(localStorage.getItem('caveCourses') || '{}'); } catch { return {}; } };
  const lsSet = o => { try { localStorage.setItem('caveCourses', JSON.stringify(o)); } catch {} };
  let shopLevel = '1';
  function renderShop() {
    const S_ = typeof S !== 'undefined' ? S : { bottles: [] }, r = shopping(S_.bottles), done = lsGet(), lv = +shopLevel;
    const pn = new Set(SHOPCFG.pin || []), miss = r.missing.filter(i => i.prio <= lv || pn.has(i.a));
    const lowl = r.low.filter(i => !miss.includes(i));
    let h = `<div class="shopTop"><div class="big">${r.pct} %</div><div><b>Diversité de la cave</b><div class="muted">${r.total} bouteille(s) en stock · ${r.items.length - r.missing.length} des ${r.items.length} incontournables représentés</div></div>
      <label class="lvl"><input type="checkbox" id="shopFr" ${SHOPCFG.fr ? 'checked' : ''}> Origine France uniquement</label>
      <label class="lvl">Afficher <select id="shopLv"><option value="1" ${lv === 1 ? 'selected' : ''}>Les indispensables</option><option value="2" ${lv === 2 ? 'selected' : ''}>Indispensables et importants</option><option value="3" ${lv === 3 ? 'selected' : ''}>Tout</option></select></label></div>
      <div class="cats">${r.cats.map(c => `<div class="cat"><span>${c.cat}</span><div class="bar"><span style="width:${c.pct}%"></span></div><b>${c.pct} %</b></div>`).join('')}</div>`;
    if (!r.total) h += '<p class="muted">La cave est vide : tout est à acheter.</p>';
    if (!miss.length) h += '<p class="shopOk">Rien ne manque à ce niveau : votre cave couvre tous les incontournables affichés.</p>';
    else {
      h += `<h4>À acheter (${miss.filter(i => !done[i.a]).length})</h4>${miss.some(i => pn.has(i.a) || i.reg === 'Mes ajouts') ? '<p class="muted"><span class="mineKey"></span> Les lignes encadrées en or sont celles que vous avez ajoutées vous-même.</p>' : ''}<div class="shopList">`;
      for (const c of SHOP_CATS) {
        const l = miss.filter(i => i.cat === c); if (!l.length) continue;
        h += `<div class="shopCat"><b>${c}</b>${l.map(i => `<label class="shopI ${done[i.a] ? 'got' : ''} ${pn.has(i.a) || i.reg === 'Mes ajouts' ? 'mine' : ''}"><input type="checkbox" data-a="${esc(i.a)}" ${done[i.a] ? 'checked' : ''}><span><b>${esc(i.a)}</b>${i.prio === 1 ? ' <em class="must">indispensable</em>' : ''}${pn.has(i.a) || i.reg === 'Mes ajouts' ? ' <em class="must mineB">★ ajouté par vous</em>' : ''}<small>Pour : ${esc(i.pour)}</small></span><button type="button" class="btnlike dealB" data-deal="${esc(i.a)}" data-reg="${esc(i.reg || '')}" title="Chercher des offres intéressantes en ligne pour ${esc(i.a)}">Bonnes affaires</button></label>`).join('')}</div>`;
      }
      h += `</div><div class="shopAct"><button class="btnlike" type="button" id="shopCopy">Copier la liste</button><button class="btnlike" type="button" id="shopReset">Tout décocher</button></div><p class="muted">Cochez ce que vous avez acheté ou mis de côté. Dès que la bouteille est ajoutée à la cave, elle disparaît de la liste.</p>`;
    }
    if (lowl.length) h += `<h4>À renforcer</h4><p class="muted">Indispensables dont il ne reste qu'une bouteille : ${lowl.map(i => esc(i.a)).join(', ')}.</p>`;
    h += expHtml();
    h += '<p class="muted">La liste dépend des champs « Appellation », « Région » et « Couleur » de vos fiches : complétez-les pour un résultat fiable.</p>';
    shop.innerHTML = h; renderExp();
  }
  /* ── Couverture par type de plat et exploration de toutes les appellations ── */
  const exp = { q: '', reg: '', plat: '', miss: true };
  const expData = () => { const S_ = typeof S !== 'undefined' ? S : { bottles: [] }; return shopping(S_.bottles, Object.assign({}, SHOPCFG, { skip: [], off: [] })); };
  function expHtml() {
    const r = expData(), minS = Math.max(1, SHOPCFG.minStock || 1);
    const cov = Object.keys(PLATS).map(k => { const l = r.items.filter(i => (i.plats || []).includes(k)), tot = l.reduce((a, i) => a + 4 - i.prio, 0), got = l.reduce((a, i) => a + (i.n >= minS ? 4 - i.prio : 0), 0); return { k, pct: tot ? Math.round(100 * got / tot) : 100, n: l.filter(i => i.n >= minS).length, m: l.length }; });
    return `<h4>Couverture par type de plat</h4><p class="muted">Part des appellations qui servent ce plat et que vous avez en cave. Touchez un plat pour voir ce qui manque.</p>
      <div class="cats platCov">${cov.map(c => `<button type="button" class="cat platB ${exp.plat === c.k ? 'on' : ''}" data-plat="${c.k}" title="${c.n} sur ${c.m} appellations en cave"><span>${esc(PLATS[c.k])}</span><div class="bar"><span style="width:${c.pct}%"></span></div><b>${c.pct} %</b></button>`).join('')}</div>
      <h4>Explorer toutes les appellations</h4>
      <div class="expBar"><input type="search" id="expQ" placeholder="Chercher une appellation, une région, un plat…" value="${esc(exp.q)}" aria-label="Rechercher une appellation">
        <select id="expReg" aria-label="Région"><option value="">Toutes les régions</option>${REGIONS.filter(g => !SHOPCFG.fr || !['Italie', 'Espagne et Portugal', 'Allemagne et Autriche', 'Autres pays'].includes(g)).map(g => `<option ${exp.reg === g ? 'selected' : ''}>${esc(g)}</option>`).join('')}</select>
        <select id="expPlat" aria-label="Type de plat"><option value="">Tous les plats</option>${Object.entries(PLATS).map(([k, v]) => `<option value="${k}" ${exp.plat === k ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>
        <label class="expMiss"><input type="checkbox" id="expMiss" ${exp.miss ? 'checked' : ''}> Seulement ce qui manque</label></div>
      <div id="expOut"></div>`;
  }
  function renderExp() {
    const out = document.getElementById('expOut'); if (!out) return;
    const r = expData(), minS = Math.max(1, SHOPCFG.minStock || 1), pn = new Set(SHOPCFG.pin || []), q = norm(exp.q);
    let l = r.items.filter(i => (!exp.reg || i.reg === exp.reg) && (!exp.plat || (i.plats || []).includes(exp.plat)) && (!exp.miss || i.n < minS) && (!q || norm([i.a, i.reg, i.cat, i.pour, ...(i.plats || []).map(p => PLATS[p])].join(' ')).includes(q)));
    l = l.sort((a, b) => a.prio - b.prio || REGIONS.indexOf(a.reg) - REGIONS.indexOf(b.reg) || a.a.localeCompare(b.a, 'fr'));
    if (!l.length) { out.innerHTML = '<p class="muted">Aucune appellation ne correspond' + (exp.miss ? ' (ou vous les avez déjà toutes). Décochez « Seulement ce qui manque » pour voir aussi celles que vous possédez.' : '.') + '</p>'; return; }
    const PR = { 1: 'indispensable', 2: 'important', 3: 'complément' };
    out.innerHTML = `<p class="muted">${l.length} appellation${l.length > 1 ? 's' : ''}</p><ul class="expList">${l.slice(0, 80).map(i => `<li class="${i.n >= minS ? 'have' : ''} ${pn.has(i.a) ? 'mine' : ''}"><div><b>${esc(i.a)}</b>${pn.has(i.a) ? ' <em class="must mineB">★ dans ma liste</em>' : ''} <span class="muted">· ${esc(i.reg)} · ${PR[i.prio]}</span><small>Pour : ${esc(i.pour)}</small></div>
      <div class="expAct">${i.n >= minS ? `<span class="muted">${i.n} en cave</span>` : pn.has(i.a) ? `<button type="button" class="btnlike" data-unpin="${esc(i.a)}">Retirer de ma liste</button>` : `<button type="button" class="btnlike" data-pin="${esc(i.a)}">Ajouter à ma liste</button>`}</div></li>`).join('')}</ul>${l.length > 80 ? '<p class="muted">Affinez la recherche pour voir les autres.</p>' : ''}`;
  }
  const savePins = pins => {
    SHOPCFG.pin = pins;
    return fetch('/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ shop: SHOPCFG }) }).then(r => r.ok ? r.json() : null).then(s => { if (s && s.shop) SHOPCFG.pin = s.shop.pin; }).catch(() => {});
  };
  shop.addEventListener('input', e => { if (e.target.id === 'expQ') { exp.q = e.target.value; renderExp(); } });
  shop.addEventListener('change', e => {
    if (e.target.id === 'shopFr') { SHOPCFG.fr = e.target.checked; renderShop(); fetch('/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ shop: SHOPCFG }) }).catch(() => {}); return; }
    if (e.target.id === 'shopLv') { shopLevel = e.target.value; renderShop(); return; }
    if (e.target.id === 'expReg') { exp.reg = e.target.value; renderExp(); return; }
    if (e.target.id === 'expPlat') { exp.plat = e.target.value; renderShop(); return; }
    if (e.target.id === 'expMiss') { exp.miss = e.target.checked; renderExp(); return; }
    const c = e.target.closest('[data-a]'); if (!c) return; const o = lsGet(); if (c.checked) o[c.dataset.a] = 1; else delete o[c.dataset.a]; lsSet(o); renderShop();
  });
  shop.addEventListener('click', e => {
    if (e.target.id === 'shopReset') { lsSet({}); renderShop(); }
    const pb = e.target.closest('[data-plat]'); if (pb) { exp.plat = exp.plat === pb.dataset.plat ? '' : pb.dataset.plat; exp.miss = true; renderShop(); const t = document.getElementById('expOut'); if (t) t.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return; }
    const ap = e.target.closest('[data-pin]'); if (ap) { savePins([...new Set([...(SHOPCFG.pin || []), ap.dataset.pin])]).then(() => renderShop()); return; }
    const up = e.target.closest('[data-unpin]'); if (up) { savePins((SHOPCFG.pin || []).filter(x => x !== up.dataset.unpin)).then(() => renderShop()); return; }
    if (e.target.id === 'shopCopy') {
      const r = shopping(S.bottles), done = lsGet(), lv = +shopLevel;
      const t = 'Liste de course – cave à vin\n' + SHOP_CATS.map(c => { const pn = new Set(SHOPCFG.pin || []), l = r.missing.filter(i => i.cat === c && (i.prio <= lv || pn.has(i.a)) && !done[i.a]); return l.length ? '\n' + c + '\n' + l.map(i => '- ' + i.a).join('\n') : ''; }).join('');
      (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => typeof toast === 'function' && toast('Liste copiée'), () => { const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); typeof toast === 'function' && toast('Liste copiée'); } catch {} ta.remove(); });
    }
  });

  /* ── Bonnes affaires : recherche en ligne d'offres pour une appellation de la liste ── */
  const dd = document.createElement('dialog'); dd.id = 'dealDlg'; dd.setAttribute('aria-label', 'Bonnes affaires'); dd.className = 'dealDlg'; document.body.appendChild(dd);
  const deal = { a: '', reg: '', busy: false, sug: { v: '', why: '' } };
  const dealSuggest = a => {
    const pp = typeof parsePrice === 'function' ? parsePrice : null, B = (typeof S !== 'undefined' ? S.bottles : []).filter(b => b.status === 'in'), px = l => l.map(b => pp ? pp(b.price) : parseFloat(b.price)).filter(n => n > 0);
    const key = norm(String(a).split(/[(,]| ou /)[0]).split(' ')[0], same = px(B.filter(b => key.length >= 4 && norm(b.appellation || b.name || '').includes(key))), all = px(B);
    const avg = l => l.reduce((x, y) => x + y, 0) / l.length, round = n => Math.max(5, Math.round(n * 1.2 / 5) * 5);
    if (same.length >= 2) return { v: round(avg(same)), avg: Math.round(avg(same)), why: `Suggestion : 20 % au-dessus de ce que vous payez d'habitude pour cette appellation (moyenne ≈ ${Math.round(avg(same))} € sur ${same.length} bouteilles de votre cave). Modifiable.` };
    if (all.length >= 3) return { v: round(avg(all)), avg: 0, why: `Suggestion : 20 % au-dessus du prix moyen de votre cave (≈ ${Math.round(avg(all))} € sur ${all.length} bouteilles). Modifiable.` };
    return { v: 30, avg: 0, why: 'Suggestion par défaut (aucun prix en cave pour estimer vos habitudes). Modifiable.' };
  };
  const dealEur = n => (Math.round(n * 100) / 100).toLocaleString((window.LOCALE || 'fr-FR'), { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }) + ' €';
  const dealCaps = async () => { try { if (typeof caps !== 'undefined' && caps && caps.research !== undefined) return caps; const c = await (await fetch('/api/capabilities')).json(); return c; } catch { return {}; } };
  const dealHead = () => `<div class="dealHead"><h3>Bonnes affaires : ${esc(deal.a)}</h3><button type="button" class="btnlike" data-dclose>Fermer</button></div>`;
  const dealForm = c => {
    const links = [['Wine-Searcher', 'https://www.wine-searcher.com/find/' + encodeURIComponent(deal.a) + '/-/france'], ['iDealwine', 'https://www.idealwine.com/fr/recherche?q=' + encodeURIComponent(deal.a)], ['Vinatis', 'https://www.vinatis.com/recherche?search_query=' + encodeURIComponent(deal.a)], ['Twil', 'https://www.twil.fr/recherche?q=' + encodeURIComponent(deal.a)], ['Google Shopping', 'https://www.google.com/search?tbm=shop&q=' + encodeURIComponent('vin ' + deal.a)]];
    dd.innerHTML = dealHead() + `<p class="muted">Recherche des offres actuellement en vente, comparées au prix habituel du même vin. Chaque offre est présentée avec son lien et l'argument qui en fait une bonne affaire : <b>vérifiez toujours le prix, le stock et les frais de port sur le site</b>.</p>
      <div class="dealOpt"><label>Prix maximum par bouteille <input type="number" id="dealBudget" min="1" step="1" value="${deal.sug.v}" placeholder="aucun" style="width:7em"> €</label> <button type="button" class="btnlike" data-dnobud>Sans limite</button><div class="muted">${esc(deal.sug.why)}</div></div>
      <div class="actions"><button type="button" class="${c.research ? '' : 'primary'}" data-ddirect>Recherche directe (sans IA)</button>${c.research ? `<button type="button" class="primary" data-dgo>Chercher avec l'IA</button>` : `<button type="button" data-dcopy>Copier la question pour ${c.assistant === 'copilot' ? 'Copilot' : 'Gemini'}</button>`}</div>
      <p class="muted">La recherche directe lit les pages de recherche de quelques sites marchands (prix et liens réellement affichés) et compare les offres entre elles ; elle ne donne rien si un site bloque ou ne publie pas ses prix.</p>
      ${c.research ? '' : `<p class="muted">Pas de clé IA : copiez la question, collez-la dans l'assistant, puis recollez sa réponse ici.</p><textarea id="dealPaste" rows="5" placeholder="Collez ici la réponse de l'assistant (JSON)" style="width:100%"></textarea><div class="actions"><button type="button" data-dparse>Analyser la réponse</button></div>`}
      <div id="dealOut" role="status"></div>
      <p class="muted">Ou cherchez vous-même : ${links.map(([n, u]) => `<a href="${u}" target="_blank" rel="noopener">${n}</a>`).join(' · ')}</p>`;
  };
  const dealShow = r => {
    const out = dd.querySelector('#dealOut'); if (!out) return;
    const dg = (r.diag || []).length ? `<p class="muted dealDiag">Sites interrogés : ${r.diag.map(x => `<b>${esc(x.site)}</b> ${esc(x.status)}`).join(' · ')}</p>` : '';
    if (!r.offers.length) { out.innerHTML = `<p class="muted">Aucune bonne affaire fiable trouvée pour le moment${r.note ? ' : ' + esc(r.note) : ''}. Essayez sans prix maximum, avec la recherche IA, ou plus tard.</p>${dg}`; return; }
    out.innerHTML = `<ul class="dealList">${r.offers.map(o => `<li class="deal"><div class="dealTop"><div><b>${esc(o.wine || o.producer)}</b>${o.producer && o.wine ? ' <span class="muted">· ' + esc(o.producer) + '</span>' : ''}${o.vintage ? ' <span class="muted">· ' + esc(o.vintage) + '</span>' : ''}</div>
        <div class="dealPrice"><b>${dealEur(o.price)}</b>${o.gain ? ` <s class="muted">${dealEur(o.refPrice)}</s> <em class="must">−${o.gain} %</em>` : ''}</div></div>
        <p class="dealWhy"><b>Pourquoi c'est une bonne affaire :</b> ${esc(o.why || 'Aucun argument fourni : comparez avant d\'acheter.')}${o.refSource ? ` <span class="muted">(prix habituel : ${esc(o.refSource)})</span>` : ''}</p>
        <div class="dealFoot"><span class="muted">${esc(o.merchant)}${o.checked === false ? ' · lien non recoupé avec les pages consultées, à vérifier' : ''}${o.gain ? '' : ' · pas de prix de comparaison trouvé'}</span> <a class="btnlike" href="${esc(o.url)}" target="_blank" rel="noopener noreferrer">Voir l'offre</a></div></li>`).join('')}</ul>
      ${r.note ? `<p class="muted">${esc(r.note)}</p>` : ''}${dg}<p class="muted">Les prix et stocks changent vite. La remise affichée est calculée à partir de prix réellement lus, pas annoncée par un assistant.</p>`;
  };
  const dealBody = () => ({ appellation: deal.a, region: deal.reg, cavePrice: deal.sug.avg || '', budget: (dd.querySelector('#dealBudget') || {}).value || '' });
  const dealPost = async (u, b) => { const r = await fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Erreur ' + r.status); return j; };
  dd.addEventListener('click', async e => {
    if (e.target === dd || e.target.closest('[data-dclose]')) return dd.close();
    const out = dd.querySelector('#dealOut');
    if (e.target.closest('[data-dnobud]')) { dd.querySelector('#dealBudget').value = ''; return; }
    if (e.target.closest('[data-ddirect]')) {
      if (deal.busy) return; deal.busy = true; const b = e.target.closest('[data-ddirect]'); b.disabled = true; out.innerHTML = '<p class="muted">Lecture des sites marchands en cours (quelques secondes)…</p>';
      try { dealShow(await dealPost('/api/deals/direct', dealBody())); } catch (err) { out.innerHTML = `<p class="notice">${esc(err.message)}</p>`; } finally { deal.busy = false; b.disabled = false; }
      return;
    }
    if (e.target.closest('[data-dgo]')) {
      if (deal.busy) return; deal.busy = true; const b = e.target.closest('[data-dgo]'); b.disabled = true; out.innerHTML = '<p class="muted">Recherche en cours sur plusieurs sites (jusqu\'à 2 minutes)…</p>';
      try { dealShow(await dealPost('/api/deals/search', dealBody())); } catch (err) { out.innerHTML = `<p class="notice">${esc(err.message)}</p>`; } finally { deal.busy = false; b.disabled = false; }
    } else if (e.target.closest('[data-dcopy]')) {
      try { const t = (await dealPost('/api/deals/prompt', dealBody())).prompt; await navigator.clipboard.writeText(t); out.innerHTML = '<p class="muted">Question copiée : collez-la dans l\'assistant, puis recollez sa réponse ci-dessus.</p>'; } catch (err) { out.innerHTML = `<p class="notice">Copie impossible : ${esc(err.message || err)}</p>`; }
    } else if (e.target.closest('[data-dparse]')) {
      const t = dd.querySelector('#dealPaste').value.trim(); if (!t) return;
      try { dealShow(await dealPost('/api/deals/parse', { text: t })); } catch (err) { out.innerHTML = `<p class="notice">${esc(err.message)}</p>`; }
    }
  });
  shop.addEventListener('click', async e => {
    const d = e.target.closest('[data-deal]'); if (!d) return; e.preventDefault(); e.stopPropagation();
    deal.a = d.dataset.deal; deal.reg = d.dataset.reg || ''; deal.busy = false; deal.sug = dealSuggest(deal.a); dealForm(await dealCaps()); if (!dd.open) dd.showModal();
  }, true);
  const tab = t => {
    dlg.querySelectorAll('.tabs [data-t]').forEach(b => b.setAttribute('aria-selected', b.dataset.t === t));
    main.hidden = t !== 'plat'; shop.hidden = t !== 'shop'; const am = document.getElementById('accMenu'); if (am) am.hidden = t !== 'menu';
    document.getElementById('accSub').textContent = t === 'menu' ? 'Saisissez tout votre menu et le nombre de convives : l\'appli propose les vins de votre cave, plat par plat.' : t === 'shop' ? 'Les appellations incontournables qui manquent à votre cave pour garder du choix.' : 'Choisissez un plat, même absent de vos fiches : les 3 meilleures bouteilles de votre cave s\'affichent.';
    if (t === 'shop') { fetch('/api/settings').then(r => r.ok ? r.json() : null).then(s => { if (s && s.shop && shopState.first) { api.setShopCfg(s.shop); shopState.first = false; } renderShop(); }, () => renderShop()); renderShop(); }
  };
  dlg.querySelector('.tabs').addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (b) tab(b.dataset.t); });
  document.getElementById('accClose').onclick = () => dlg.close();
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  root.openAccord = t => { dlg.showModal(); if (t === 'courses') { tab('shop'); return; } if (t === 'menu') { tab('menu'); return; } tab('plat'); inp.focus(); if (t) run(t); };
  const btn = document.getElementById('accBtn'); if (btn) btn.onclick = () => root.openAccord();
})(typeof window !== 'undefined' ? window : globalThis);
