/* © 2026 Aymeric Barthaux-Pavlin. Licence AGPL-3.0. */
/* Extraction des informations d'un vin à partir du texte lu sur son étiquette (OCR). */
(function (root) {
  const SMALL = new Set(['de', 'du', 'des', 'la', 'le', 'les', 'et', 'en', 'au', 'aux', 'di', 'del', 'della', 'da', 'von', 'van', 'y', 'the', 'of']);
  const BOILER = /(mis en bouteille|mise en bouteille|embouteill|bottled|produit de|product of|produce of|contient|contains|sulfites|alc\b|alcool|alcohol|vol\.?\b|r[ée]colte|propri[ée]taire|vigneron|exploitant|import|grossesse|pregnan|www\.|http|@|\.com|\.fr|tel\b|\bcl\b|\bml\b|consommer|mod[ée]ration|recycl|tri\b|point vert|lot\b|\bean\b)/i;
  const PRODUCER = /\b(ch[âa]teau|chateau|domaine|clos|maison|mas|bodega|bodegas|tenuta|cantina|weingut|cave|famille|ch\.)\b/i;
  const NOT_NAME = /\b(appell\w*|grand cru|premier cru|1er cru|cru class[ée]|r[ée]serve|appellation|a\.?o\.?[cp]\.?|i\.?g\.?p\.?|denominazione|denominaci[oó]n|vin de france|contr[oô]l[ée]e|prot[ée]g[ée]e|origine|classé|classe)\b/i;
  const GRAPES = ['cabernet sauvignon', 'cabernet franc', 'merlot', 'petit verdot', 'malbec', 'pinot noir', 'pinot gris', 'pinot blanc', 'pinot meunier', 'syrah', 'shiraz', 'grenache', 'mourv[èe]dre', 'cinsault', 'carignan', 'gamay', 'tannat', 'tempranillo', 'sangiovese', 'nebbiolo', 'barbera', 'montepulciano', 'primitivo', 'zinfandel', 'chardonnay', 'sauvignon blanc', 'sauvignon', 'chenin', 'riesling', 'gew[üu]rztraminer', 'viognier', 's[ée]millon', 'muscadet', 'melon de bourgogne', 'aligot[ée]', 'marsanne', 'roussanne', 'vermentino', 'albari[ñn]o', 'verdejo', 'garnacha', 'm[ée]lon', 'muscat', 'grüner veltliner', 'trebbiano', 'glera'];

  const CONNECT = new Set(['de', 'du', 'des', 'la', 'le', 'les', 'et', 'en', 'au', 'aux', 'di', 'del', 'della', 'da', 'von', 'van', 'y', 'of', 'the', 'd', 'l']);
  const junkTok = t => {                          // « ù », « ny », « | », « = » : parasites typiques des bords de l'étiquette
    if (/^\d{2,}%?$/.test(t)) return false;
    const lw = t.toLowerCase().replace(/[^a-zà-ÿ]/g, '');
    return lw.length === 1 || (lw.length === 2 && !CONNECT.has(lw));
  };
  const trimJunk = l => {
    const ws = l.split(/\s+/).filter(Boolean);
    while (ws.length && junkTok(ws[0])) ws.shift();
    while (ws.length && junkTok(ws[ws.length - 1])) ws.pop();
    return ws.join(' ');
  };
  const goodLine = l => {                         // écarte les fragments de bruit de l'OCR (mots de 1-2 lettres, etc.)
    const ws = l.split(/\s+/).filter(Boolean);
    if (!ws.length) return false;
    for (const w of ws) { const lw = w.toLowerCase().replace(/[^a-zà-ÿ'’-]/g, ''); if (lw.length < 3 && !CONNECT.has(lw.replace(/['’].*$/, ''))) return false; }
    return ws.some(w => w.replace(/[^A-Za-zÀ-ÿ]/g, '').length >= 4);
  };
  const titleCase = s => {
    if (s !== s.toUpperCase()) return s;
    return s.toLowerCase().replace(/(^|[\s'’-])([a-zà-ÿ])/g, (m, a, b, off) => {
      const word = s.toLowerCase().slice(off + a.length).split(/[\s'’-]/)[0];
      return a + (off > 0 && SMALL.has(word) ? b : b.toUpperCase());
    });
  };
  const cleanLine = l => l.replace(/[|_~=<>{}\[\]\\^`*“”"«»]+/g, ' ').replace(/[—–]/g, '-').replace(/\s+/g, ' ').replace(/^[^A-Za-zÀ-ÿ0-9]+|[^A-Za-zÀ-ÿ0-9.%)]+$/g, '').trim();
  const letterRatio = l => (l.match(/[A-Za-zÀ-ÿ]/g) || []).length / Math.max(1, l.replace(/\s/g, '').length);

  /* input : texte brut, ou tableau de lignes { text, h } où h = hauteur des lettres (le gros texte pèse plus que le petit) */
  function parse(input) {
    const arr = Array.isArray(input) ? input : String(input || '').replace(/\r/g, '').split('\n').map(t => ({ text: t, h: 0 }));
    const items = arr.map(o => ({ t: titleCase(cleanLine(String(o.text))).replace(/\bch[aâ]teau\b/gi, 'Château'), h: o.h || 0 })).filter(o => o.t.length > 1);
    const lines = items.map(o => o.t);
    const all = lines.join(' \n ');
    const res = { name: '', producer: '', vintage: '', color: '', appellation: '', region: '', grape: '', country: '', volume: '', alcohol: '', notes: '', lines: [], query: '', queries: [] };
    const thisYear = new Date().getFullYear();

    // millésime (corrige les confusions O/0, I/l/1 de l'OCR dans les nombres)
    for (const tok of all.split(/[^A-Za-z0-9]+/)) {
      if (!/^[12][0-9OoIl]{3}$/.test(tok)) continue;
      const y = parseInt(tok.replace(/[Oo]/g, '0').replace(/[Il]/g, '1'), 10);
      if (y >= 1900 && y <= thisYear + 1) { res.vintage = String(y); break; }
    }
    // contenance
    let m = all.match(/\b(\d{2,4})\s*(cl|ml)\b/i);
    if (m) { const v = m[2].toLowerCase() === 'ml' ? Math.round(+m[1] / 10) : +m[1]; if ([18.7, 20, 25, 37, 37.5, 50, 75, 100, 150, 300, 600].includes(v) || v >= 10) res.volume = v + ' cl'; }
    else if ((m = all.match(/\b(0[.,]75|0[.,]375|1[.,]5)\s*(l|litre)/i))) res.volume = Math.round(parseFloat(m[1].replace(',', '.')) * 100) + ' cl';
    // alcool
    if ((m = all.match(/(\d{1,2}(?:[.,]\d)?)\s*%/))) { const a = parseFloat(m[1].replace(',', '.')); if (a >= 5 && a <= 22) res.alcohol = m[1].replace('.', ','); }
    // couleur
    const lc = all.toLowerCase();
    if (/\b(brut|champagne|cr[ée]mant|prosecco|spumante|cava|sekt|extra dry|p[ée]tillant|mousseux)\b/.test(lc)) res.color = 'effervescent';
    else if (/\bros[ée](?![a-zà-ÿ])|\brosato\b|\brosado\b/.test(lc)) res.color = 'rosé';
    else if (/\b(blanc|white|bianco|blanco|weiss|weiß|chardonnay|riesling|sauvignon|chenin|muscadet|sauternes|viognier)\b/.test(lc)) res.color = 'blanc';
    else if (/\b(rouge|red|rosso|tinto|rot|merlot|cabernet|pinot noir|syrah|grenache|malbec|médoc|medoc|pomerol|saint-[ée]milion)\b/.test(lc)) res.color = 'rouge';
    // pays
    if (/produit de france|product of france|\bfrance\b|bordeaux|bourgogne|burgundy|champagne|alsace|vall[ée]e de la loire|rh[oô]ne|languedoc|provence|beaujolais|m[ée]doc|sauternes|pomerol|margaux|pauillac|saint-[ée]milion/.test(lc)) res.country = 'France';
    else if (/italia|italy|italiano|denominazione|docg?\b|toscana|piemonte|veneto|chianti|barolo/.test(lc)) res.country = 'Italie';
    else if (/espa[ñn]a|spain|rioja|ribera del duero|denominaci[oó]n/.test(lc)) res.country = 'Espagne';
    else if (/portugal|douro|alentejo/.test(lc)) res.country = 'Portugal';
    else if (/germany|deutschland|qualit[aä]tswein|mosel|rheingau/.test(lc)) res.country = 'Allemagne';
    // cépages
    const found = [];
    for (const g of GRAPES) { const r = lc.match(new RegExp('\\b' + g + '\\b')); if (r && !found.some(f => f.includes(r[0]) || r[0].includes(f))) found.push(r[0]); }
    res.grape = found.slice(0, 3).map(g => g.replace(/(^|[\s-])([a-zà-ÿ])/g, (m, a, b) => a + b.toUpperCase())).join(', ');
    // appellation / région
    for (const l of lines) {
      let r;
      if ((r = l.match(/appellation\s+(.+?)\s+(?:contr[oô]l[ée]e|prot[ée]g[ée]e|d['’]origine)/i))) { res.appellation = titleCase(r[1].trim()); break; }
      if ((r = l.match(/\bA\.?O\.?[CP]\.?\s+(.{3,})/i))) { res.appellation = titleCase(r[1].trim()); break; }
      if ((r = l.match(/\bI\.?G\.?P\.?\s+(.{3,})/i))) { res.appellation = titleCase(r[1].trim()); break; }
      if (/vin de france/i.test(l)) { res.appellation = 'Vin de France'; }
    }
    // titres : lignes plausibles
    const fixChateau = l => l.replace(/\bch[aâ]teau\b/gi, 'Château');
    let T = items.map(o => ({ t: fixChateau(titleCase(trimJunk(o.t))), h: o.h })).filter(o => o.t.length >= 4 && o.t.length <= 48 && letterRatio(o.t) >= 0.65 && !BOILER.test(o.t) && !/\d{4}/.test(o.t) && goodLine(o.t));
    for (let i = 0; i < T.length - 1; i++) {   // « Domaine de la » + « Romanée-Conti » forment un seul nom
      if (/\b(de|du|des|la|le|les|d['’]|l['’])$/i.test(T[i].t) && !NOT_NAME.test(T[i + 1].t) && !PRODUCER.test(T[i + 1].t)) { T.splice(i, 2, { t: T[i].t + ' ' + T[i + 1].t, h: Math.max(T[i].h, T[i + 1].h) }); }
    }
    const titles = T.map(o => o.t);
    res.lines = titles.slice(0, 6);
    // le texte en gros prime : parmi les candidats, on prend la plus grande ligne (à 15 % près, l'ordre de lecture départage)
    const biggest = list => { const mx = Math.max(0, ...list.map(o => o.h)); return list.find(o => o.h >= mx * 0.85) || null; };
    const prodObj = biggest(T.filter(o => PRODUCER.test(o.t)));
    const nameObj = biggest(T.filter(o => o !== prodObj && !PRODUCER.test(o.t) && !NOT_NAME.test(o.t)));
    const prodLine = prodObj && prodObj.t, nameLine = nameObj && nameObj.t;
    res.producer = prodLine ? titleCase(prodLine) : '';
    res.name = titleCase(nameLine || prodLine || titles[0] || '');
    if (!res.producer) { const o = biggest(T.filter(x => x !== nameObj && !NOT_NAME.test(x.t))); if (o) res.producer = titleCase(o.t); }
    // requête de recherche : producteur + cuvée + millésime
    // requêtes de recherche, de la plus fiable à la plus large (le « nom » lu peut être du bruit : on ne l'utilise pas en premier)
    const main = res.producer || res.name, extra = res.name && res.name !== res.producer ? res.name : '';
    const qs = [[main, res.vintage], [main, extra, res.vintage], [main, extra], [main], [extra, res.vintage]]
      .map(a => a.filter(Boolean).join(' ').split(/\s+/).slice(0, 7).join(' ').trim()).filter(Boolean);
    res.queries = qs.filter((q, i) => qs.indexOf(q) === i);
    res.query = res.queries[0] || '';
    return res;
  }

  /* cohérence d'une lecture : plus c'est haut, plus la fiche est plausible (producteur + cuvée + millésime ≈ 3,5) */
  function score(r) {
    return (r.producer ? 1.5 : 0) + (r.name ? 1 : 0) + (r.vintage ? 1 : 0) + ((r.appellation || r.region) ? 0.75 : 0) + (r.grape ? 0.5 : 0) + (r.volume || r.alcohol ? 0.25 : 0) + (r.color ? 0.25 : 0);
  }
  root.LabelParse = { parse, score };
  if (typeof module !== 'undefined') module.exports = root.LabelParse;
})(typeof window !== 'undefined' ? window : globalThis);
