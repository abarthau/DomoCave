/* © 2026 Aymeric Barthaux-Pavlin. Licence AGPL-3.0. */
/* ---------- Appellations → région viticole (principales appellations françaises) ---------- */
window.Appell = (function () {
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’']/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
  const G = {
    'Bordeaux': 'Bordeaux Clairet|Bordeaux Rosé|Crémant de Bordeaux|Bordeaux|Bordeaux Supérieur|Médoc|Haut-Médoc|Pauillac|Margaux|Saint-Julien|Saint-Estèphe|Moulis|Listrac-Médoc|Pessac-Léognan|Graves|Sauternes|Barsac|Pomerol|Lalande-de-Pomerol|Saint-Émilion|Saint-Émilion Grand Cru|Montagne-Saint-Émilion|Lussac-Saint-Émilion|Puisseguin-Saint-Émilion|Castillon-Côtes de Bordeaux|Fronsac|Canon-Fronsac|Côtes de Bourg|Blaye-Côtes de Bordeaux|Entre-deux-Mers|Cadillac|Loupiac|Sainte-Croix-du-Mont|Côtes de Bordeaux|Francs-Côtes de Bordeaux',
    'Bourgogne': 'Bourgogne|Chablis|Petit Chablis|Chablis Premier Cru|Chablis Grand Cru|Irancy|Gevrey-Chambertin|Chambolle-Musigny|Morey-Saint-Denis|Vougeot|Vosne-Romanée|Nuits-Saint-Georges|Fixin|Marsannay|Savigny-lès-Beaune|Beaune|Pommard|Volnay|Aloxe-Corton|Corton|Pernand-Vergelesses|Meursault|Puligny-Montrachet|Chassagne-Montrachet|Montrachet|Santenay|Maranges|Auxey-Duresses|Saint-Aubin|Rully|Mercurey|Givry|Montagny|Pouilly-Fuissé|Pouilly-Loché|Pouilly-Vinzelles|Saint-Véran|Mâcon|Mâcon-Villages|Viré-Clessé|Bourgogne Aligoté|Crémant de Bourgogne|Côte de Nuits-Villages|Côte de Beaune|Chorey-lès-Beaune|Hautes-Côtes de Beaune|Hautes-Côtes de Nuits|Corton|Corton-Charlemagne|Beaune|Vosne-Romanée|Nuits-Saint-Georges|Pernand-Vergelesses|Ladoix|Savigny-lès-Beaune|Maranges|Santenay|Chassagne-Montrachet|Puligny-Montrachet|Saint-Aubin|Saint-Romain|Auxey-Duresses|Monthélie|Blagny|Fixin|Marsannay|Morey-Saint-Denis|Chambolle-Musigny|Vougeot|Flagey-Echézeaux',
    'Beaujolais': 'Beaujolais|Beaujolais-Villages|Brouilly|Côte de Brouilly|Chiroubles|Chénas|Fleurie|Juliénas|Morgon|Moulin-à-Vent|Régnié|Saint-Amour',
    'Vallée du Rhône': 'Côtes du Rhône|Côtes du Rhône Villages|Châteauneuf-du-Pape|Gigondas|Vacqueyras|Rasteau|Cairanne|Vinsobres|Lirac|Tavel|Côte-Rôtie|Condrieu|Château-Grillet|Saint-Joseph|Crozes-Hermitage|Hermitage|Cornas|Saint-Péray|Costières de Nîmes|Ventoux|Luberon|Grignan-les-Adhémar|Beaumes-de-Venise|Muscat de Beaumes-de-Venise|Clairette de Die|Crémant de Die|Châtillon-en-Diois',
    'Val de Loire': 'Sancerre|Pouilly-Fumé|Pouilly-sur-Loire|Menetou-Salon|Quincy|Reuilly|Chinon|Bourgueil|Saint-Nicolas-de-Bourgueil|Saumur|Saumur-Champigny|Vouvray|Montlouis-sur-Loire|Touraine|Cheverny|Cour-Cheverny|Anjou|Anjou-Villages|Savennières|Coteaux du Layon|Quarts de Chaume|Bonnezeaux|Coteaux de l\'Aubance|Muscadet|Muscadet Sèvre et Maine|Coteaux d\'Ancenis|Fiefs Vendéens|Jasnières|Coteaux du Loir|Valençay|Orléans|Crémant de Loire|Rosé d\'Anjou|Cabernet d\'Anjou|Châteaumeillant|Touraine-Amboise|Touraine-Mesland|Touraine-Azay-le-Rideau|Côte Roannaise|Côtes du Forez',
    'Alsace': 'Alsace|Crémant d\'Alsace|Alsace Grand Cru',
    'Champagne': 'Champagne|Coteaux Champenois|Rosé des Riceys',
    'Languedoc': 'Languedoc|Faugères|Saint-Chinian|Corbières|Corbières-Boutenac|Minervois|Minervois-la-Livinière|Pic Saint-Loup|Terrasses du Larzac|Picpoul de Pinet|La Clape|Fitou|Limoux|Crémant de Limoux|Cabardès|Malepère|Clairette du Languedoc|Muscat de Frontignan|Muscat de Lunel|Muscat de Mireval|Grès de Montpellier|Pézenas|Montpeyroux|Saint-Drézéry|Saint-Georges-d\'Orques|Sommières|Languedoc Montpeyroux|Montpeyroux|IGP Pays d\'Oc|Pays d\'Oc|IGP Côtes de Thongue|IGP Hérault|IGP Pays d\'Hérault|IGP Côtes Catalanes|Clairette du Languedoc|Muscat de Frontignan|Muscat de Lunel|Muscat de Mireval|Muscat de Saint-Jean-de-Minervois|Saint-Drézéry|Saint-Georges-d\'Orques|Grès de Montpellier|Malepère|Cabardès|Quatourze|Pézenas|Sommières',
    'Roussillon': 'Côtes du Roussillon|Côtes du Roussillon Villages|Collioure|Banyuls|Banyuls Grand Cru|Maury|Rivesaltes|Muscat de Rivesaltes|Côtes Catalanes',
    'Provence': 'Côtes de Provence|Coteaux d\'Aix-en-Provence|Coteaux Varois en Provence|Bandol|Cassis|Palette|Les Baux-de-Provence|Bellet|Pierrevert',
    'Sud-Ouest': 'Cahors|Madiran|Pacherenc du Vic-Bilh|Jurançon|Irouléguy|Gaillac|Fronton|Bergerac|Monbazillac|Pécharmant|Saussignac|Côtes de Duras|Buzet|Marmandais|Côtes du Marmandais|Tursan|Saint-Mont|Béarn|Marcillac|Côtes de Gascogne|Côtes du Brulhois|Rosette|Côtes de Bergerac|IGP Comté Tolosan|Comté Tolosan|IGP Côtes du Lot|Côtes du Lot|Gaillac Perlé|IGP Côtes de Gascogne|Côtes de Gascogne|IGP Côtes du Tarn|IGP Agenais|IGP Lot-et-Garonne|Rosette|Brulhois|Entraygues|Estaing|Marcillac|Côtes de Millau|Saint-Sardos|Lavilledieu',
    'Jura': 'Arbois|Château-Chalon|L\'Étoile|Côtes du Jura|Crémant du Jura|Macvin du Jura',
    'Savoie': 'Savoie|Vin de Savoie|Roussette de Savoie|Crémant de Savoie|Seyssel|Bugey|Chignin|Chignin-Bergeron|Roussette du Bugey|Abymes|Apremont|Arbin|Cruet|Jongieux|Marestel|Ripaille|Crépy|Frangy|Ayze|Montmélian',
    'Corse': 'Corse|Ajaccio|Patrimonio|Vin de Corse',
  };
  const map = new Map(), names = [], seen = new Set();
  for (const [reg, list] of Object.entries(G)) for (const a of list.split('|')) { const k = norm(a); map.set(k, reg); if (!seen.has(k)) { seen.add(k); names.push(a); } }
  // vins d'Alsace étiquetés par cépage (« Riesling », « Gewurztraminer »…) : reconnus comme Alsace, mais pas proposés comme appellations
  for (const a of ['Riesling', 'Gewurztraminer', 'Gewürztraminer', 'Pinot Gris', 'Tokay Pinot Gris', 'Sylvaner', 'Pinot Blanc', 'Muscat d\'Alsace', 'Edelzwicker', 'Klevener de Heiligenstein', 'Pinot Noir d\'Alsace']) map.set(norm(a), 'Alsace');
  // appellations étrangères courantes : pays correspondant (ne comptent pas comme « françaises »)
  const F = {
    'Espagne': 'Rioja|Ribera del Duero|Jumilla|Priorat|Rueda|Rías Baixas|Navarra|Toro|Bierzo|Penedès|Cava|La Mancha|Valdepeñas|Montsant|Campo de Borja|Somontano|Jerez|Xérès|Utiel-Requena|Alicante|Yecla|Calatayud|Cariñena',
    'Italie': 'Chianti|Chianti Classico|Barolo|Barbaresco|Brunello di Montalcino|Montepulciano d\'Abruzzo|Vino Nobile di Montepulciano|Valpolicella|Amarone della Valpolicella|Soave|Prosecco|Franciacorta|Gavi|Barbera d\'Asti|Barbera d\'Alba|Dolcetto d\'Alba|Nebbiolo d\'Alba|Primitivo|Primitivo di Manduria|Nero d\'Avola|Etna|Verdicchio|Vermentino di Sardegna|Lugana|Bolgheri|Taurasi|Aglianico del Vulture|Asti|Lambrusco|Toscana IGT',
    'Portugal': 'Douro|Porto|Dão|Alentejo|Vinho Verde|Bairrada|Madère|Setúbal|Colares|Tejo|Lisboa',
    'Allemagne': 'Mosel|Rheingau|Pfalz|Rheinhessen|Nahe|Baden|Franken|Württemberg',
    'Autriche': 'Wachau|Kamptal|Burgenland|Kremstal|Wagram|Steiermark',
    'Suisse': 'Valais|Vaud|Lavaux|Dézaley|Fendant',
  };
  const fmap = new Map(), fnames = [];
  for (const [c, list] of Object.entries(F)) for (const a of list.split('|')) { const k = norm(a); if (!map.has(k)) { fmap.set(k, c); fnames.push(a); } }
  // « Corton Grand Cru », « Beaune 1er Cru »… : on ignore la mention de cru pour retrouver l'appellation
  const stripCru = k => k.replace(/ (1er|premier) cru$| grand cru$| grands crus$| 1er cru [a-z0-9 ]+$/, '').trim();
  const find = a => { const k = norm(a); return map.get(k) || map.get(stripCru(k)) || ''; };
  const regions = new Set([...Object.keys(G), 'Vallée de la Loire', 'Loire', 'Rhône', 'Vallée du Rhône', 'Sud Ouest', 'Provence-Corse', 'Italie', 'Espagne', 'Portugal'].map(norm));
  return {
    region: a => find(a),               // région viticole d'une appellation connue
    known: a => !!find(a),
    country: a => fmap.get(norm(a)) || '',                // pays d'une appellation étrangère connue (Rioja → Espagne)
    foreignNames: () => fnames.slice(),
    isRegion: r => regions.has(norm(r)),
    all: () => [...map.keys()],
    names: () => names.slice(),                          // appellations avec leur orthographe d'origine
    regionNames: () => Object.keys(G),
  };
})();
