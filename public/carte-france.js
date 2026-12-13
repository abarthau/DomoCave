/* © 2026 Aymeric Barthaux-Pavlin. Licence AGPL-3.0. */
/* Carte de France du tableau de bord : une bulle par région viticole, dont la taille suit le nombre de bouteilles en cave. Zoomable, sans dépendance ni connexion. */
(() => {
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  // contour simplifié de la France métropolitaine et de la Corse : [longitude, latitude]
  const FR = [[2.4,51.05],[1.85,50.95],[1.6,50.7],[1.55,50.2],[1.1,49.93],[0.1,49.5],[0.25,49.4],[-0.4,49.35],[-1.2,49.4],[-1.6,49.65],[-1.85,49.2],[-1.6,48.85],[-1.5,48.65],[-2.0,48.65],[-2.3,48.68],[-3.0,48.8],[-3.4,48.8],[-4.0,48.72],[-4.75,48.45],[-4.7,48.04],[-4.35,47.8],[-3.4,47.72],[-3.1,47.5],[-2.4,47.3],[-2.2,47.27],[-2.2,46.95],[-1.8,46.5],[-1.2,46.15],[-1.1,45.6],[-1.2,45.0],[-1.25,44.65],[-1.3,44.0],[-1.45,43.65],[-1.78,43.37],[-1.3,43.25],[-0.7,42.95],[-0.2,42.78],[0.7,42.8],[1.45,42.45],[1.75,42.5],[2.0,42.35],[3.15,42.43],[3.05,42.7],[3.2,43.1],[3.7,43.4],[4.2,43.5],[4.85,43.4],[5.35,43.28],[5.9,43.1],[6.75,43.4],[7.0,43.55],[7.27,43.7],[7.5,43.78],[6.95,44.5],[6.75,45.0],[7.05,45.15],[6.9,45.85],[6.8,46.35],[6.15,46.15],[6.4,46.45],[6.9,47.0],[7.05,47.45],[7.55,47.6],[7.55,48.0],[7.8,48.6],[8.2,49.0],[7.6,49.05],[6.7,49.2],[6.4,49.5],[5.8,49.55],[5.4,49.55],[4.85,50.1],[4.2,50.25],[3.7,50.35],[3.1,50.78],[2.6,50.8]];
  const CORSE = [[9.35,42.97],[9.45,42.6],[9.55,42.1],[9.3,41.6],[9.15,41.38],[8.7,41.55],[8.6,41.95],[8.65,42.35],[8.8,42.65],[9.2,42.75]];
  const K = 40, X0 = -5.4, Y0 = 51.4, CX = Math.cos(46.5 * Math.PI / 180);
  const P = ([lo, la]) => [+((lo - X0) * CX * K).toFixed(1), +((Y0 - la) * K).toFixed(1)];
  const path = pts => 'M' + pts.map(p => P(p).join(',')).join('L') + 'Z';
  const W = Math.round((9.9 - X0) * CX * K) + 10, H = Math.round((Y0 - 41.0) * K) + 10;
  // régions viticoles : nom, point central, mots-clés (régions et appellations, sans accents)
  const REG = [
    ['Beaujolais', [4.6, 46.1], /beaujolais|brouilly|morgon|fleurie|moulin a vent|chiroubles|chenas|julienas|saint amour|regnie/],
    ['Champagne', [4.0, 49.0], /champagne/],
    ['Alsace', [7.4, 48.2], /alsace/],
    ['Jura', [5.7, 46.7], /\bjura\b|arbois|chateau chalon|\betoile\b|vin jaune|macvin/],
    ['Savoie et Bugey', [6.1, 45.6], /savoie|bugey|roussette|apremont|chignin|seyssel/],
    ['Bourgogne', [4.8, 47.0], /bourgogne|chablis|gevrey|chambolle|vosne|nuits|pommard|volnay|meursault|puligny|chassagne|corton|aloxe|beaune|santenay|mercurey|givry|rully|montagny|macon|pouilly fuisse|saint veran|vire clesse|marsannay|fixin|morey|vougeot|savigny|auxey|saint aubin|irancy|cote de nuits|cote de beaune|cote chalonnaise|clos de|montrachet|musigny|romanee|echezeaux|richebourg|pernand|ladoix|monthelie|saint romain|santenay|hautes cotes/],
    ['Vallée de la Loire', [-0.5, 47.3], /loire|sancerre|pouilly fume|muscadet|chinon|bourgueil|saumur|anjou|vouvray|montlouis|quincy|reuilly|menetou|savennieres|coteaux du layon|cheverny|jasnieres|touraine|fiefs vendeens|gros plant|coteaux de l aubance|quarts de chaume|bonnezeaux|cour cheverny/],
    ['Vallée du Rhône', [4.8, 44.4], /rhone|chateauneuf|hermitage|crozes|cote rotie|condrieu|gigondas|vacqueyras|cornas|saint joseph|tavel|lirac|rasteau|cairanne|ventoux|luberon|vinsobres|beaumes de venise|saint peray|grignan|costieres de nimes|chatillon en diois|clairette de die|diois/],
    ['Provence', [6.0, 43.55], /provence|bandol|cassis|palette|bellet|les baux|coteaux d aix|coteaux varois|cotes de provence|fregate|pierrevert/],
    ['Languedoc-Roussillon', [3.0, 43.4], /languedoc|roussillon|minervois|corbieres|saint chinian|faugeres|pic saint loup|picpoul|fitou|banyuls|maury|collioure|rivesaltes|limoux|cabardes|larzac|la clape|frontignan|cotes catalanes|mont tauch|malepere|saint drezery|grés de montpellier|gres de montpellier|terrasses du larzac|pays d oc/],
    ['Bordeaux', [-0.58, 44.85], /bordeaux|medoc|margaux|pauillac|saint estephe|saint julien|pomerol|saint emilion|graves|pessac|sauternes|barsac|fronsac|entre deux mers|listrac|moulis|cotes de bourg|blaye|castillon|lalande|cadillac|loupiac|sainte croix du mont|canon fronsac|francs cotes/],
    ['Sud-Ouest', [0.9, 44.0], /sud ouest|cahors|madiran|jurancon|gaillac|bergerac|monbazillac|buzet|fronton|irouleguy|pacherenc|cotes de gascogne|saussignac|duras|marmandais|pecharmant|tursan|saint mont|bearn|brulhois|armagnac|cotes du frontonnais|marcillac|entraygues|estaing|st mont|rosette|cotes de millau/],
    ['Cognac et Charentes', [-0.3, 45.7], /cognac|charente|pineau/],
    ['Corse', [9.05, 42.15], /corse|patrimonio|ajaccio|sartene|figari/],
  ];
  const where = b => {
    const c = norm(b.country);
    if (c && !/\bfrance\b|\bfr\b|^$/.test(c)) return { foreign: cap2(b.country) };
    for (const src of [b.appellation, b.region])  { const t = norm(src); if (!t) continue; for (const r of REG) if (r[2].test(t)) return { reg: r[0] }; }
    return { unknown: true };
  };
  const cap2 = s => { s = String(s || '').trim(); return s ? s[0].toUpperCase() + s.slice(1) : 'Pays non renseigné'; };
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // état conservé d'un affichage du tableau de bord à l'autre
  let z = 1, cx = W / 2, cy = H / 2, sel = '', selApp = '', root = null, data = null;

  // appellations connues par région : [mots-clés, nom, [longitude, latitude]] (positions approximatives, pour situer)
  const A = (re, n, lo, la) => [re, n, [lo, la]];
  const APP = {
    'Bordeaux': [A(/lalande de pomerol/, 'Lalande-de-Pomerol', -0.2, 44.96), A(/pomerol/, 'Pomerol', -0.2, 44.93), A(/saint emilion/, 'Saint-Émilion', -0.15, 44.89), A(/canon fronsac|fronsac/, 'Fronsac', -0.3, 44.92), A(/castillon/, 'Castillon', 0.03, 44.85), A(/francs/, 'Francs', 0.05, 44.9), A(/pauillac/, 'Pauillac', -0.75, 45.2), A(/saint estephe/, 'Saint-Estèphe', -0.77, 45.26), A(/saint julien/, 'Saint-Julien', -0.74, 45.15), A(/margaux/, 'Margaux', -0.68, 45.04), A(/listrac/, 'Listrac', -0.78, 45.07), A(/moulis/, 'Moulis', -0.75, 45.05), A(/haut medoc/, 'Haut-Médoc', -0.8, 45.1), A(/medoc/, 'Médoc', -0.95, 45.3), A(/pessac|leognan/, 'Pessac-Léognan', -0.62, 44.76), A(/sauternes/, 'Sauternes', -0.34, 44.54), A(/barsac/, 'Barsac', -0.33, 44.61), A(/graves/, 'Graves', -0.45, 44.6), A(/entre deux mers/, 'Entre-deux-Mers', -0.2, 44.75), A(/cotes de bourg|bourg/, 'Côtes de Bourg', -0.55, 45.03), A(/blaye/, 'Blaye', -0.66, 45.12), A(/cadillac|loupiac|sainte croix/, 'Cadillac', -0.32, 44.64)],
    'Bourgogne': [A(/chablis/, 'Chablis', 3.8, 47.81), A(/irancy/, 'Irancy', 3.74, 47.7), A(/marsannay/, 'Marsannay', 4.99, 47.27), A(/gevrey/, 'Gevrey-Chambertin', 4.97, 47.23), A(/morey/, 'Morey-Saint-Denis', 4.97, 47.2), A(/chambolle/, 'Chambolle-Musigny', 4.95, 47.18), A(/vougeot/, 'Clos de Vougeot', 4.96, 47.17), A(/vosne|romanee/, 'Vosne-Romanée', 4.95, 47.15), A(/nuits/, 'Nuits-Saint-Georges', 4.95, 47.14), A(/aloxe|corton/, 'Aloxe-Corton', 4.87, 47.06), A(/savigny/, 'Savigny-lès-Beaune', 4.8, 47.06), A(/beaune/, 'Beaune', 4.84, 47.02), A(/pommard/, 'Pommard', 4.78, 46.99), A(/volnay/, 'Volnay', 4.77, 46.96), A(/meursault/, 'Meursault', 4.77, 46.98), A(/puligny|montrachet/, 'Puligny-Montrachet', 4.75, 46.94), A(/chassagne/, 'Chassagne-Montrachet', 4.74, 46.93), A(/santenay/, 'Santenay', 4.68, 46.91), A(/mercurey/, 'Mercurey', 4.7, 46.87), A(/rully/, 'Rully', 4.7, 46.89), A(/givry/, 'Givry', 4.7, 46.78), A(/montagny/, 'Montagny', 4.7, 46.7), A(/pouilly fuisse/, 'Pouilly-Fuissé', 4.73, 46.3), A(/saint veran/, 'Saint-Véran', 4.75, 46.27), A(/vire|clesse/, 'Viré-Clessé', 4.82, 46.4), A(/macon/, 'Mâcon', 4.83, 46.31)],
    'Beaujolais': [A(/morgon/, 'Morgon', 4.68, 46.14), A(/fleurie/, 'Fleurie', 4.69, 46.19), A(/brouilly/, 'Brouilly', 4.65, 46.1), A(/moulin a vent/, 'Moulin-à-Vent', 4.73, 46.2), A(/julienas/, 'Juliénas', 4.73, 46.27), A(/chenas/, 'Chénas', 4.72, 46.22), A(/chiroubles/, 'Chiroubles', 4.65, 46.17), A(/saint amour/, 'Saint-Amour', 4.73, 46.3), A(/regnie/, 'Régnié', 4.65, 46.13)],
    'Vallée de la Loire': [A(/sancerre/, 'Sancerre', 2.84, 47.33), A(/pouilly fume/, 'Pouilly-Fumé', 2.95, 47.28), A(/menetou/, 'Menetou-Salon', 2.5, 47.2), A(/quincy/, 'Quincy', 2.15, 47.15), A(/muscadet/, 'Muscadet', -1.4, 47.15), A(/savennieres/, 'Savennières', -0.65, 47.4), A(/layon|quarts de chaume|bonnezeaux/, 'Coteaux du Layon', -0.5, 47.25), A(/anjou/, 'Anjou', -0.55, 47.3), A(/saumur/, 'Saumur', -0.08, 47.26), A(/chinon/, 'Chinon', 0.24, 47.16), A(/bourgueil/, 'Bourgueil', 0.17, 47.28), A(/vouvray/, 'Vouvray', 0.8, 47.42), A(/montlouis/, 'Montlouis', 0.83, 47.38), A(/touraine/, 'Touraine', 1.0, 47.35), A(/cheverny/, 'Cheverny', 1.45, 47.5)],
    'Vallée du Rhône': [A(/cote rotie/, 'Côte-Rôtie', 4.78, 45.49), A(/condrieu/, 'Condrieu', 4.75, 45.46), A(/saint joseph/, 'Saint-Joseph', 4.75, 45.2), A(/crozes/, 'Crozes-Hermitage', 4.85, 45.07), A(/hermitage/, 'Hermitage', 4.84, 45.07), A(/cornas/, 'Cornas', 4.88, 44.97), A(/chateauneuf/, 'Châteauneuf-du-Pape', 4.83, 44.06), A(/gigondas/, 'Gigondas', 5.0, 44.17), A(/vacqueyras/, 'Vacqueyras', 5.0, 44.15), A(/tavel/, 'Tavel', 4.7, 44.02), A(/lirac/, 'Lirac', 4.69, 44.05), A(/rasteau/, 'Rasteau', 4.97, 44.22), A(/cairanne/, 'Cairanne', 4.9, 44.25), A(/beaumes/, 'Beaumes-de-Venise', 5.03, 44.13), A(/vinsobres/, 'Vinsobres', 5.05, 44.3), A(/ventoux/, 'Ventoux', 5.2, 44.1), A(/luberon/, 'Luberon', 5.4, 43.8), A(/costieres/, 'Costières de Nîmes', 4.35, 43.75), A(/cote du rhone|rhone/, 'Côtes du Rhône', 4.8, 44.3)],
    'Provence': [A(/bandol/, 'Bandol', 5.75, 43.14), A(/cassis/, 'Cassis', 5.54, 43.21), A(/palette/, 'Palette', 5.58, 43.54), A(/baux/, 'Les Baux', 4.82, 43.74), A(/aix/, 'Coteaux d\'Aix', 5.45, 43.53), A(/bellet/, 'Bellet', 7.2, 43.75), A(/varois/, 'Coteaux varois', 6.0, 43.5), A(/provence/, 'Côtes de Provence', 6.2, 43.4)],
    'Languedoc-Roussillon': [A(/corbieres/, 'Corbières', 2.8, 43.1), A(/minervois/, 'Minervois', 2.7, 43.35), A(/fitou/, 'Fitou', 2.95, 42.9), A(/saint chinian/, 'Saint-Chinian', 2.95, 43.4), A(/faugeres/, 'Faugères', 3.15, 43.55), A(/pic saint loup/, 'Pic Saint-Loup', 3.85, 43.8), A(/picpoul/, 'Picpoul de Pinet', 3.55, 43.4), A(/la clape|clape/, 'La Clape', 3.1, 43.15), A(/limoux/, 'Limoux', 2.2, 43.05), A(/larzac/, 'Terrasses du Larzac', 3.4, 43.7), A(/banyuls/, 'Banyuls', 3.1, 42.48), A(/collioure/, 'Collioure', 3.08, 42.52), A(/maury/, 'Maury', 2.6, 42.82), A(/rivesaltes/, 'Rivesaltes', 2.87, 42.77), A(/roussillon|catalanes/, 'Côtes du Roussillon', 2.75, 42.7)],
    'Sud-Ouest': [A(/cahors/, 'Cahors', 1.44, 44.45), A(/madiran/, 'Madiran', -0.05, 43.58), A(/jurancon/, 'Jurançon', -0.4, 43.25), A(/gaillac/, 'Gaillac', 1.9, 43.9), A(/monbazillac/, 'Monbazillac', 0.5, 44.78), A(/saussignac/, 'Saussignac', 0.2, 44.8), A(/bergerac/, 'Bergerac', 0.48, 44.85), A(/buzet/, 'Buzet', 0.35, 44.3), A(/fronton/, 'Fronton', 1.4, 43.85), A(/irouleguy/, 'Irouléguy', -1.2, 43.15), A(/gascogne/, 'Côtes de Gascogne', 0.4, 43.7), A(/marcillac/, 'Marcillac', 2.45, 44.45)],
    'Jura': [A(/arbois/, 'Arbois', 5.77, 46.9), A(/chateau chalon/, 'Château-Chalon', 5.62, 46.78), A(/etoile/, 'L\'Étoile', 5.6, 46.55), A(/jura/, 'Côtes du Jura', 5.7, 46.7)],
    'Savoie et Bugey': [A(/apremont/, 'Apremont', 5.95, 45.5), A(/chignin/, 'Chignin', 6.0, 45.52), A(/roussette/, 'Roussette de Savoie', 5.9, 45.8), A(/bugey/, 'Bugey', 5.6, 45.9)],
    'Corse': [A(/patrimonio/, 'Patrimonio', 9.35, 42.65), A(/ajaccio/, 'Ajaccio', 8.75, 41.95), A(/figari/, 'Figari', 9.1, 41.5), A(/sartene/, 'Sartène', 8.95, 41.65)],
  };
  // appellations ajoutées (positions approximatives des zones de production) ; elles passent avant les entrées générales
  const EXTRA = {
    'Vallée de la Loire': [A(/pouilly sur loire/, 'Pouilly-sur-Loire', 2.95, 47.28), A(/reuilly/, 'Reuilly', 2.05, 47.08), A(/valencay/, 'Valençay', 1.57, 47.16), A(/jasnieres|coteaux du loir/, 'Coteaux du Loir', 0.5, 47.7), A(/giennois/, 'Coteaux du Giennois', 2.85, 47.6), A(/orleans/, 'Orléans', 1.9, 47.9), A(/aubance/, 'Coteaux de l\'Aubance', -0.4, 47.3), A(/fiefs vendeens|gros plant/, 'Fiefs vendéens', -1.3, 46.7)],
    'Alsace': [A(/riquewihr/, 'Riquewihr', 7.3, 48.16), A(/ribeauville/, 'Ribeauvillé', 7.32, 48.19), A(/eguisheim/, 'Eguisheim', 7.3, 48.04), A(/kaysersberg/, 'Kaysersberg', 7.26, 48.14), A(/barr|mittelbergheim/, 'Barr', 7.44, 48.41), A(/alsace|cremant d alsace/, 'Alsace', 7.35, 48.2)],
    'Champagne': [A(/montagne de reims/, 'Montagne de Reims', 4.0, 49.15), A(/cote des blancs/, 'Côte des Blancs', 3.97, 48.95), A(/vallee de la marne/, 'Vallée de la Marne', 3.8, 49.05), A(/cote des bar|aube/, 'Côte des Bar', 4.4, 48.1), A(/champagne/, 'Champagne', 4.0, 49.0)],
    'Vallée du Rhône': [A(/saint peray/, 'Saint-Péray', 4.85, 44.94), A(/clairette de die|diois/, 'Clairette de Die', 5.38, 44.75), A(/grignan/, 'Grignan-les-Adhémar', 4.9, 44.4), A(/vivarais/, 'Côtes du Vivarais', 4.5, 44.4)],
    'Languedoc-Roussillon': [A(/pezenas/, 'Pézenas', 3.42, 43.46), A(/frontignan/, 'Frontignan', 3.75, 43.45), A(/cabardes/, 'Cabardès', 2.35, 43.3), A(/malepere/, 'Malepère', 2.1, 43.2), A(/clairette du languedoc/, 'Clairette du Languedoc', 3.5, 43.6), A(/montpeyroux/, 'Montpeyroux', 3.55, 43.68), A(/saint drezery/, 'Saint-Drézéry', 3.9, 43.7), A(/lunel/, 'Muscat de Lunel', 4.1, 43.67)],
    'Sud-Ouest': [A(/pecharmant/, 'Pécharmant', 0.55, 44.85), A(/duras/, 'Côtes de Duras', 0.2, 44.68), A(/marmandais/, 'Côtes du Marmandais', 0.2, 44.5), A(/tursan/, 'Tursan', -0.55, 43.6), A(/saint mont/, 'Saint-Mont', 0.0, 43.7), A(/pacherenc/, 'Pacherenc du Vic-Bilh', -0.05, 43.55), A(/bearn/, 'Béarn', -0.7, 43.4), A(/brulhois/, 'Brulhois', 0.6, 44.2), A(/entraygues|fel/, 'Entraygues', 2.6, 44.65)],
    'Savoie et Bugey': [A(/seyssel/, 'Seyssel', 5.83, 45.95), A(/abymes/, 'Abymes', 5.98, 45.5), A(/crepy/, 'Crépy', 6.3, 46.3), A(/savoie/, 'Vin de Savoie', 6.0, 45.6)],
    'Provence': [A(/pierrevert/, 'Pierrevert', 5.9, 43.8)],
    'Cognac et Charentes': [A(/cognac|charente|pineau/, 'Cognac', -0.33, 45.7)],
  };
  for (const r of Object.keys(EXTRA)) APP[r] = EXTRA[r].concat(APP[r] || []);
  const appPos = (reg, b) => { const t = norm(b.appellation); if (!t) return null; const hit = (APP[reg] || []).find(a => a[0].test(t)); return hit ? { pos: hit[2], name: hit[1] } : null; };
  const appKey = b => norm(b.appellation) || '';
  const groupApps = (reg, list) => {   // appellations d'une région : { key, label, list, pos|null }
    const m = new Map();
    for (const b of list) {
      const key = appKey(b) || '-'; let g = m.get(key);
      if (!g) { const t = key === '-' ? '' : key, hit = (APP[reg] || []).find(a => a[0].test(t)); g = { key, label: key === '-' ? 'Appellation non renseignée' : String(b.appellation).trim(), list: [], pos: hit ? hit[2] : null }; m.set(key, g); }
      g.list.push(b);
    }
    return [...m.values()].sort((a, b) => b.list.length - a.list.length);
  };
  const APPZOOM = 2.2;   // à partir de ce zoom, les régions se décomposent en appellations

  let U = { one: 'bouteille', many: 'bouteilles', none: 'Aucune bouteille française avec une région ou une appellation reconnue.' };   // l'unité compte des bouteilles (tableau de bord) ou des vins/références (Carte Invité)
  const un = n => n > 1 ? U.many : U.one;
  function draw() {
    const { byReg, foreign, unknown } = data, regs = [...byReg.entries()].sort((a, b) => b[1].length - a[1].length), max = Math.max(1, ...regs.map(r => r[1].length));
    const vw = W / z, vh = H / z, x = Math.min(W - vw, Math.max(0, cx - vw / 2)), y = Math.min(H - vh, Math.max(0, cy - vh / 2));
    cx = x + vw / 2; cy = y + vh / 2;
    const k = 1 / Math.sqrt(z), ka = 1 / Math.pow(z, 0.85), appMode = z >= APPZOOM;
    let bubbles = '';
    if (!appMode) {
      bubbles = regs.map(([name, list]) => {
        const r = REG.find(q => q[0] === name), [px, py] = P(r[1]), rad = (7 + 17 * Math.sqrt(list.length / max)) * k, on = sel === name;
        return `<g class="frB ${on ? 'on' : ''}" data-reg="${esc(name)}" tabindex="0" role="button" aria-label="${esc(name)} : ${list.length} ${un(list.length)}">
          <title>${esc(name)} : ${list.length} ${un(list.length)}</title><circle cx="${px}" cy="${py}" r="${rad.toFixed(1)}"/><text x="${px}" y="${(py + 4 * k).toFixed(1)}" font-size="${(12 * k).toFixed(1)}" text-anchor="middle" class="frN">${list.length}</text>
          ${on ? `<text x="${px}" y="${(py + rad + 11 * k).toFixed(1)}" font-size="${(10.5 * k).toFixed(1)}" text-anchor="middle" class="frL">${esc(name)}</text>` : ''}</g>`;
      }).join('');
    } else {
      // une bulle par appellation, placée à sa position connue (sinon en couronne autour du centre de la région), puis écartée pour ne pas se chevaucher
      const nodes = [], maxA = Math.max(1, ...[...byReg.values()].flatMap(l => [...groupApps('', l)].map(g => g.list.length)));
      for (const [name, list] of regs) {
        const c = P(REG.find(q => q[0] === name)[1]), gs = groupApps(name, list), un = gs.filter(g => !g.pos);
        gs.forEach(g => {
          let ax, ay;
          if (g.pos) [ax, ay] = P(g.pos); else { const i = un.indexOf(g), a = (i / Math.max(1, un.length)) * 2 * Math.PI - Math.PI / 2, rr = un.length > 1 ? 11 : 0; ax = c[0] + Math.cos(a) * rr; ay = c[1] + Math.sin(a) * rr; }
          nodes.push({ reg: name, g, ax, ay, x: ax, y: ay, r: (4.5 + 11 * Math.sqrt(g.list.length / maxA)) * ka });
        });
      }
      for (let it = 0; it < 80; it++) {
        for (let a = 0; a < nodes.length; a++) for (let b = a + 1; b < nodes.length; b++) {
          const p = nodes[a], q = nodes[b]; let dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 0.01; const min = p.r + q.r + 1.2 * ka;
          if (d < min) { const f = (min - d) / 2 / d; if (d < 0.02) { dx = 1; dy = 0; } p.x -= dx * f; p.y -= dy * f; q.x += dx * f; q.y += dy * f; }
        }
        for (const n of nodes) { n.x += (n.ax - n.x) * 0.05; n.y += (n.ay - n.y) * 0.05; }
      }
      const regLab = regs.map(([name]) => { const c = P(REG.find(q => q[0] === name)[1]); return ''; }).join('');
      // étiquettes : placées par ordre d'importance, sans chevaucher une autre étiquette ni une bulle (les autres restent lisibles au survol ou en zoomant)
      const fs = 8.5 * ka, boxes = [], hit = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
      for (const n of nodes.slice().sort((a, b) => (sel === b.reg && selApp === b.g.key) - (sel === a.reg && selApp === a.g.key) || b.g.list.length - a.g.list.length)) {
        const t = n.g.label.length > 22 ? n.g.label.slice(0, 21) + '…' : n.g.label, w = t.length * fs * 0.56, h = fs * 1.1, g = 1;
        const cand = [   // dessous, dessus, à droite, à gauche
          { b: [n.x - w / 2, n.y + n.r + g, n.x + w / 2, n.y + n.r + g + h], x: n.x, y: n.y + n.r + g + fs * 0.85, a: 'middle' },
          { b: [n.x - w / 2, n.y - n.r - g - h, n.x + w / 2, n.y - n.r - g], x: n.x, y: n.y - n.r - g - fs * 0.2, a: 'middle' },
          { b: [n.x + n.r + g, n.y - h / 2, n.x + n.r + g + w, n.y + h / 2], x: n.x + n.r + g, y: n.y + fs * 0.35, a: 'start' },
          { b: [n.x - n.r - g - w, n.y - h / 2, n.x - n.r - g, n.y + h / 2], x: n.x - n.r - g, y: n.y + fs * 0.35, a: 'end' }];
        const ok = cand.find(c => !boxes.some(b => hit(b, c.b)) && !nodes.some(o => o !== n && hit([o.x - o.r, o.y - o.r, o.x + o.r, o.y + o.r], c.b)));
        const pick = ok || (sel === n.reg && selApp === n.g.key ? cand[0] : null);
        n.label = pick ? { t, x: pick.x, y: pick.y, a: pick.a } : null; if (pick) boxes.push(pick.b);
      }
      bubbles = regLab + nodes.map(n => {
        const on = sel === n.reg && selApp === n.g.key, n_ = n.g.list.length;
        return `<g class="frB frA ${on ? 'on' : ''}" data-reg="${esc(n.reg)}" data-app="${esc(n.g.key)}" tabindex="0" role="button" aria-label="${esc(n.g.label)}, ${esc(n.reg)} : ${n_} ${un(n_)}">
          <title>${esc(n.g.label)} (${esc(n.reg)}) : ${n_} ${un(n_)}</title><circle cx="${n.x.toFixed(1)}" cy="${n.y.toFixed(1)}" r="${n.r.toFixed(1)}"/><text x="${n.x.toFixed(1)}" y="${(n.y + 3.4 * ka).toFixed(1)}" font-size="${(Math.min(9.5 * ka, n.r * 1.25)).toFixed(1)}" text-anchor="middle" class="frN">${n_}</text>
          ${n.label ? `<text x="${n.label.x.toFixed(1)}" y="${n.label.y.toFixed(1)}" font-size="${fs.toFixed(1)}" text-anchor="${n.label.a}" class="frL">${esc(n.label.t)}</text>` : ''}</g>`;
      }).join('');
    }
    const rest = [];
    if (foreign.size) rest.push(`Hors France : ${[...foreign.values()].reduce((a, v) => a + v.length, 0)} (${[...foreign.entries()].sort((a, b) => b[1].length - a[1].length).slice(0, 4).map(([c, l]) => `${esc(c)} ${l.length}`).join(', ')}${foreign.size > 4 ? '…' : ''})`);
    if (unknown.length) rest.push(`Région française non reconnue : ${unknown.length}`);
    const regList = sel && byReg.get(sel) ? byReg.get(sel) : null, apps = regList ? groupApps(sel, regList) : [], curApp = apps.find(g => g.key === selApp), wines = curApp ? curApp.list : regList;
    const list = regs.length ? `<ul class="hbars frList">${regs.map(([name, l]) => `<li data-reg="${esc(name)}" tabindex="0" role="button" class="${sel === name ? 'on' : ''}"><span class="hl">${esc(name)}</span><span class="hb"><i style="width:${Math.max(3, l.length / max * 100)}%"></i></span><b>${l.length}</b></li>`).join('')}</ul>` : `<p class="muted">${U.none}</p>`;
    const maxA2 = Math.max(1, ...apps.map(g => g.list.length));
    const appList = apps.length ? `<h4>${esc(sel)} par appellation</h4><ul class="hbars frList frApps">${apps.map(g => `<li data-reg="${esc(sel)}" data-app="${esc(g.key)}" tabindex="0" role="button" class="${selApp === g.key ? 'on' : ''}"><span class="hl">${esc(g.label)}</span><span class="hb"><i style="width:${Math.max(3, g.list.length / maxA2 * 100)}%"></i></span><b>${g.list.length}</b></li>`).join('')}</ul>` : '';
    root.innerHTML = `<div class="frWrap"><div class="frMapBox">
      <svg class="frSvg ${z > 1 ? 'zoomed' : ''}" viewBox="${x.toFixed(1)} ${y.toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}" role="img" aria-label="Carte de France : ${U.many} par ${appMode ? 'appellation' : 'région'}">
        <path class="frLand" d="${path(FR)}"/><path class="frLand" d="${path(CORSE)}"/>${bubbles}</svg>
      <div class="frCtl"><button type="button" data-z="in" aria-label="Zoom avant">+</button><button type="button" data-z="out" aria-label="Zoom arrière">−</button><button type="button" data-z="reset" aria-label="Recentrer"${z === 1 ? ' disabled' : ''}>⟲</button></div>
      <p class="muted frHint">${appMode ? 'Vue par appellation (positions approximatives). ' : 'Zoomez pour décomposer chaque région par appellation. '}Molette + Ctrl, boutons +/−, double-clic (ou double touche sur une région) ou pincement ; glissez pour déplacer.</p></div>
      <div class="frSide">${list}${rest.length ? `<p class="muted frRest">${rest.join('<br>')}</p>` : ''}${appList}
      ${wines ? `<h4>${esc(curApp ? curApp.label + ' · ' + sel : sel)} · ${wines.length} ${un(wines.length)}</h4><ul class="latest frWines">${wines.slice().sort((a, b) => String(a.name).localeCompare(String(b.name), 'fr')).slice(0, 40).map(b => `<li data-id="${b.id}" tabindex="0" role="button"><span>${esc(b.name)} ${esc(b.vintage || '')}</span><small>${esc(b.appellation || b.producer || '')}</small></li>`).join('')}</ul>${wines.length > 40 ? `<p class="muted">… et ${wines.length - 40} autres (voir le tableau).</p>` : ''}` : '<p class="muted">Touchez une bulle ou une région pour voir ses vins.</p>'}</div></div>`;
  }

  function zoom(f, px, py) {   // px, py : point à garder fixe (coordonnées de la carte) ; sinon le centre
    const nz = Math.min(14, Math.max(1, z * f)); if (nz === z) return;
    if (px !== undefined) { cx = px - (px - cx) * z / nz; cy = py - (py - cy) * z / nz; }
    z = nz; if (z === 1) { cx = W / 2; cy = H / 2; } draw();
  }
  let last = { k: '', t: 0 };
  function pickReg(el) {   // une touche sélectionne ; deux touches rapprochées sur une région zooment dessus ; retoucher la sélection la retire
    const reg = el.dataset.reg, app = el.dataset.app || '', key = reg + '|' + app, now = Date.now();
    if (last.k === key && now - last.t < 450 && !app && el.closest('.frSvg')) { last = { k: '', t: 0 }; const r = REG.find(q => q[0] === reg); if (r) { const [px, py] = P(r[1]); sel = reg; selApp = ''; z = Math.max(z, 3.2); cx = px; cy = py; draw(); } return; }
    last = { k: key, t: now };
    if (sel === reg && selApp === app) { if (app) selApp = ''; else sel = ''; } else { sel = reg; selApp = app; }
    draw();
  }
  function bind() {
    root.addEventListener('click', e => {
      const zb = e.target.closest('[data-z]'); if (zb) { const a = zb.dataset.z; if (a === 'reset') { z = 1; cx = W / 2; cy = H / 2; draw(); } else zoom(a === 'in' ? 1.6 : 1 / 1.6); return; }
      if (drag && drag.moved) return;
      const r = e.target.closest('[data-reg]'); if (r) pickReg(r);
    });
    root.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-reg]')) { e.preventDefault(); pickReg(e.target); } });
    root.addEventListener('dblclick', e => {
      const s = e.target.closest('.frSvg'); if (!s) return;
      if (e.target.closest('[data-reg]')) return; const p = pt(s, e.clientX, e.clientY); zoom(2, p[0], p[1]);
    });
    root.addEventListener('wheel', e => { const s = e.target.closest('.frSvg'); if (!s || !(e.ctrlKey || e.metaKey)) return; e.preventDefault(); const p = pt(s, e.clientX, e.clientY); zoom(e.deltaY < 0 ? 1.25 : 0.8, p[0], p[1]); }, { passive: false });
    // glisser pour déplacer, pincer pour zoomer
    const ptrs = new Map(); let drag = null, pinch = 0;
    root.addEventListener('pointerdown', e => { const s = e.target.closest('.frSvg'); if (!s) return; ptrs.set(e.pointerId, [e.clientX, e.clientY]); drag = { x: e.clientX, y: e.clientY, cx, cy, moved: false }; if (ptrs.size === 2) pinch = dist(); });
    const dist = () => { const a = [...ptrs.values()]; return Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); };
    root.addEventListener('pointermove', e => {
      const s = root.querySelector('.frSvg'); if (!s || !ptrs.has(e.pointerId)) return; ptrs.set(e.pointerId, [e.clientX, e.clientY]);
      if (ptrs.size === 2) { const d = dist(); if (pinch) { const a = [...ptrs.values()], p = pt(s, (a[0][0] + a[1][0]) / 2, (a[0][1] + a[1][1]) / 2); zoom(d / pinch, p[0], p[1]); } pinch = d; if (drag) drag.moved = true; return; }
      if (!drag || z === 1) return; const r = s.getBoundingClientRect(), dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 4) return; drag.moved = true;
      cx = drag.cx - dx * (W / z) / r.width; cy = drag.cy - dy * (H / z) / r.height; draw();
    });
    const up = e => { ptrs.delete(e.pointerId); pinch = 0; setTimeout(() => { if (!ptrs.size) drag = null; }, 0); };
    root.addEventListener('pointerup', up); root.addEventListener('pointercancel', up);
  }
  const pt = (s, clientX, clientY) => { const r = s.getBoundingClientRect(), vb = s.viewBox.baseVal; return [vb.x + (clientX - r.left) / r.width * vb.width, vb.y + (clientY - r.top) / r.height * vb.height]; };

  /* mini-carte pour la fiche d'un vin : la région du vin en surbrillance (vide si hors France ou région non reconnue) */
  window.franceMini = b => {
    const w = where(b); if (!w.reg) return '';
    const r = REG.find(q => q[0] === w.reg), ap = appPos(w.reg, b), [px, py] = P(ap ? ap.pos : r[1]);   // l'appellation situe le vin bien mieux que le centre d'une grande région
    const reg = P(r[1]);
    return `<svg class="frMini" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(ap ? ap.name + ', ' + w.reg : w.reg)}"><path d="${path(FR)}" fill="var(--line)" stroke="var(--muted,var(--soft,#888))" stroke-width="1"/><path d="${path(CORSE)}" fill="var(--line)" stroke="var(--muted,var(--soft,#888))" stroke-width="1"/>
      ${ap ? '' : `<circle cx="${px}" cy="${py}" r="16" fill="var(--wine)" opacity=".25"/>`}<circle cx="${px}" cy="${py}" r="${ap ? 9 : 7}" fill="var(--wine)" opacity="${ap ? '.28' : '0'}"/><circle cx="${px}" cy="${py}" r="${ap ? 5 : 7}" fill="var(--wine)" stroke="#fff" stroke-width="2"/></svg><p class="muted" style="margin:2px 0 0;font-size:13px;color:var(--muted,var(--soft,#777))">${esc(w.reg)}${b.appellation ? ' · ' + esc(b.appellation) : ''}${ap ? '' : ' <i>(centre de la région)</i>'}</p>`;
  };
  window.franceMap = (el, bottles, unit) => {
    U = unit === 'vin' ? { one: 'vin', many: 'vins', none: 'Aucun vin français avec une région ou une appellation reconnue.' } : { one: 'bouteille', many: 'bouteilles', none: 'Aucune bouteille française avec une région ou une appellation reconnue.' };
    const byReg = new Map(), foreign = new Map(), unknown = [];
    for (const b of bottles) { const w = where(b); if (w.reg) (byReg.get(w.reg) || byReg.set(w.reg, []).get(w.reg)).push(b); else if (w.foreign) (foreign.get(w.foreign) || foreign.set(w.foreign, []).get(w.foreign)).push(b); else unknown.push(b); }
    if (sel && !byReg.has(sel)) { sel = ''; selApp = ''; }
    data = { byReg, foreign, unknown, total: bottles.length };
    if (root !== el) { root = el; bind(); }
    draw();
  };
})();
