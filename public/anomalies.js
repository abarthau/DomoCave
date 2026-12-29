/* © 2026 Aymeric Barthaux-Pavlin. Licence AGPL-3.0. */
/* ---------- Recherche d'anomalies dans les fiches (locale, sans IA ni internet) ---------- */
(function () {
  const dlg = $('#bulkDialog'), web = $('#bulkBody'); if (!dlg || !web) return;
  const YEAR = new Date().getFullYear();
  const stripTags = t => { let p; do { p = t; t = t.replace(/<[^<>]*>/g, ''); } while (t !== p); return t; };   // répété : « <scr<b>ipt> » ne doit pas redevenir une balise
  const N = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’']/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
  const COLORS = ['rouge', 'blanc', 'rosé', 'effervescent'];
  const TXT = ['name', 'producer', 'appellation', 'region', 'country', 'grape', 'color', 'volume', 'alcohol', 'window', 'temp', 'aeration', 'pairings', 'tasting', 'rating', 'barcode', 'image', 'price', 'priceMin', 'priceMax'];
  const L = { name: 'Nom', producer: 'Domaine', appellation: 'Appellation', region: 'Région', country: 'Pays', grape: 'Cépage', color: 'Couleur', volume: 'Contenance', alcohol: 'Alcool', window: 'À boire', temp: 'Service', aeration: 'Aération', pairings: 'Accords', tasting: 'Dégustation', rating: 'Notes', barcode: 'Code-barres', image: 'Image', price: 'Prix', priceMin: 'Prix mini', priceMax: 'Prix maxi', vintage: 'Millésime' };
  const WHITE_G = 'chardonnay|sauvignon blanc|sauvignon|chenin|riesling|viognier|gewurztraminer|melon de bourgogne|muscadet|aligote|semillon|marsanne|roussanne|vermentino|rolle|picpoul|gros manseng|petit manseng|muscat|savagnin|pinot gris|pinot blanc|sylvaner|albarino|verdejo|grenache blanc|clairette|ugni blanc|colombard|melon|trebbiano|cortese|garganega'.split('|');
  const RED_G = 'merlot|cabernet sauvignon|cabernet franc|cabernet|syrah|shiraz|grenache|mourvedre|malbec|cot|tannat|gamay|carignan|cinsault|nebbiolo|sangiovese|tempranillo|petit verdot|carmenere|zinfandel|primitivo|nielluccio|negrette|mondeuse|poulsard|trousseau|barbera|montepulciano|touriga nacional'.split('|');
  const WHITE_A = 'chablis|sauternes|barsac|pouilly fuisse|puligny montrachet|montrachet|condrieu|muscadet|savennieres|vouvray|jurancon|monbazillac|picpoul de pinet|chateau chalon|pouilly fume|sancerre blanc|saint veran|meursault'.split('|');
  const RED_A = 'pauillac|margaux|saint julien|saint estephe|pomerol|saint emilion|pommard|volnay|gevrey chambertin|chambolle musigny|vosne romanee|nuits saint georges|cote rotie|cahors|madiran|fleurie|morgon|moulin a vent|brouilly|julienas|chenas|chiroubles|regnie|saint amour|cornas|haut medoc|medoc|pessac leognan'.split('|');
  const SPARK_A = /champagne|cremant|cava\b|prosecco|franciacorta|asti\b|blanquette|clairette de die|petillant|mousseux/;
  const FORTIF = /porto|banyuls|maury|rivesaltes|xeres|sherry|madere|marsala|pineau|muscat de|vin doux/;
  const SIZES = [18.75, 20, 25, 37.5, 50, 62, 70, 75, 100, 150, 300, 450, 600, 900, 1200];
  const isReg = r => { const x = N(r); return ['alsace', 'bordeaux', 'bourgogne', 'champagne', 'beaujolais', 'jura', 'savoie', 'corse', 'provence', 'languedoc', 'roussillon', 'languedoc roussillon', 'jura et savoie', 'provence et corse', 'sud ouest', 'rhone', 'vallee du rhone', 'loire', 'val de loire', 'vallee de la loire'].includes(x); };
  // régions « parapluie » : Languedoc-Roussillon couvre Languedoc et Roussillon, etc.
  const UMB = { 'languedoc roussillon': ['languedoc', 'roussillon'], 'jura et savoie': ['jura', 'savoie'], 'provence et corse': ['provence', 'corse'], 'provence corse': ['provence', 'corse'] };
  const regOk = (a, b) => { const x = regKey(a), y = regKey(b); return x === y || (UMB[x] || []).includes(y) || (UMB[y] || []).includes(x); };
  const regKey = r => { const x = N(r).replace(/^vallee (de la|du|de) /, '').replace(/^val de /, ''); return x === 'rhone' ? 'rhone' : x; };

  /* ----- règles : { id, grp, sev, label, check(b, ctx) → [{ msg, fix }] } ----- */
  const num = s => { const m = String(s ?? '').replace(',', '.').match(/-?\d+(?:\.\d+)?/); return m ? parseFloat(m[0]) : NaN; };
  const price = v => (typeof parsePrice === 'function' ? parsePrice(v) : num(v));
  const cl = v => {
    const t = N(v).replace(/\s+/g, ''); const x = num(v); if (!Number.isFinite(x)) return NaN;
    if (/ml/.test(t)) return x / 10; if (/cl/.test(t)) return x; if (/l$|litre|^[\d.]+l\b/.test(t)) return x * 100;
    return x > 20 ? x : x < 5 ? x * 100 : x;     // « 75 » = cl, « 0,75 » = litres
  };
  const ean = c => {
    if (!/^\d+$/.test(c) || ![8, 12, 13, 14].includes(c.length)) return false;
    const d = c.split('').map(Number), chk = d.pop(); let s = 0;
    d.reverse().forEach((x, i) => { s += x * (i % 2 ? 1 : 3); });
    return (10 - s % 10) % 10 === chk;
  };
  const title = s => s.toLowerCase().replace(/(^|[\s\-'’(])([a-zà-ÿ])/g, (m, a, b) => a + b.toUpperCase()).replace(/\b(De|Du|Des|La|Le|Les|Et|Sur|Sous|En|Aux|Au|D|L)\b(?!$)/g, w => w.toLowerCase()).replace(/^./, c => c.toUpperCase());
  const yearsIn = t => (String(t || '').match(/\b(1[5-9]|20)\d{2}\b/g) || []).map(Number);
  const lev = (a, b) => { if (Math.abs(a.length - b.length) > 2) return 9; const d = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) d[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; };
  const GRP = { saisie: 'Erreurs de saisie', coh: 'Incohérences', dates: 'Dates et fenêtre « À boire »', texte: 'Présentation du texte', fiches: 'Entre fiches (variantes, contradictions)', manque: 'Informations manquantes' };

  const RULES = [
    { id: 'nom', grp: 'saisie', sev: 'error', label: 'Nom absent', check: b => String(b.name || '').trim() ? [] : [{ msg: 'La fiche n\'a pas de nom.' }] },
    { id: 'millesime', grp: 'saisie', sev: 'error', label: 'Millésime impossible', check: b => {
      if (b.vintage === '' || b.vintage == null) return [];
      const v = Number(b.vintage);
      if (!Number.isInteger(v) || v < 1800 || v > YEAR) return [{ msg: `Millésime « ${b.vintage} » impossible (entre 1800 et ${YEAR}).` }];
      return [];
    } },
    { id: 'couleur-inv', grp: 'saisie', sev: 'error', label: 'Couleur non reconnue', check: b => {
      const c = String(b.color || '').trim(); if (!c || COLORS.includes(c)) return [];
      const m = { rose: 'rosé', rosee: 'rosé', rouges: 'rouge', blancs: 'blanc', mousseux: 'effervescent', petillant: 'effervescent', champagne: 'effervescent', pétillant: 'effervescent' }[N(c)] || (COLORS.find(x => N(x) === N(c)));
      return [m ? { msg: `Couleur « ${c} » mal écrite.`, fix: { color: m } } : { msg: `Couleur « ${c} » non reconnue (rouge, blanc, rosé, effervescent).` }];
    } },
    { id: 'alcool', grp: 'saisie', sev: 'warn', label: 'Degré d\'alcool douteux', check: b => {
      const t = String(b.alcohol ?? '').trim(); if (!t) return []; const x = num(t);
      if (!Number.isFinite(x)) return [{ msg: `Alcool « ${t} » illisible.` }];
      const fort = FORTIF.test(N(b.appellation) + ' ' + N(b.name));
      if (x > 0 && x < 1) return [{ msg: `Alcool ${t} : sans doute en fraction (${Math.round(x * 1000) / 10} % ?).` }];
      if (x < 5 || x > (fort ? 24 : 17.5)) return [{ msg: `Alcool ${t} % vol : valeur inhabituelle pour ${fort ? 'un vin fortifié' : 'un vin'}.` }];
      if (!fort && x < 8.5 && b.color !== 'effervescent') return [{ msg: `Alcool ${t} % vol : très faible (vin doux ou moelleux ?).`, sev: 'info' }];
      return [];
    } },
    { id: 'contenance', grp: 'saisie', sev: 'warn', label: 'Contenance inhabituelle', check: b => {
      const t = String(b.volume ?? '').trim(); if (!t) return []; const c = cl(t);
      if (!Number.isFinite(c)) return [{ msg: `Contenance « ${t} » illisible.` }];
      return SIZES.some(s => Math.abs(s - c) < 0.6) ? [] : [{ msg: `Contenance « ${t} » (${Math.round(c * 10) / 10} cl) : format non standard.`, sev: 'info' }];
    } },
    { id: 'prix', grp: 'saisie', sev: 'warn', label: 'Prix incohérent', check: b => {
      const out = [], p = price(b.price), lo = price(b.priceMin), hi = price(b.priceMax), raw = String(b.price ?? '').trim();
      if (raw && !(p > 0)) out.push({ msg: `Prix « ${raw} » illisible ou nul.` });
      else if (p > 50000) out.push({ msg: `Prix ${p} € : très élevé, à vérifier.`, sev: 'info' });
      if (lo > 0 && hi > 0 && lo > hi) out.push({ msg: `Prix mini (${lo}) supérieur au prix maxi (${hi}).`, fix: { priceMin: String(hi), priceMax: String(lo) } });
      else if (p > 0 && ((lo > 0 && p < lo) || (hi > 0 && p > hi))) {   // prix hors de la fourchette relevée : on propose de le ramener à la borne la plus proche
        let to = lo > 0 && p < lo ? lo : hi;
        if (to % 1) { const r = to === lo && lo > 0 && p < lo ? Math.ceil(to) : Math.floor(to); to = (hi > 0 && r > hi) || (lo > 0 && r < lo) ? Math.round(to) : r; }   // prix rond, arrondi vers l'intérieur de la fourchette
        const rng = lo > 0 && hi > 0 ? `${lo}–${hi} €` : lo > 0 ? `mini ${lo} €` : `maxi ${hi} €`;
        out.push({ msg: `Prix ${p} € hors de la fourchette relevée (${rng}) : à ramener à ${to} €.`, sev: 'warn', fix: { price: String(to) } });
      }
      if (raw && p > 0 && !/^\d+([.,]\d+)?$/.test(raw) && !/^\d+([.,]\d+)?\s*(€|eur|euros)?\s*(\([^)]*\))?\s*$/i.test(raw)) out.push({ msg: `Prix « ${raw} » : texte libre, valeur retenue ${p} €.`, sev: 'info', fix: { price: String(Math.round(p)) } });
      return out;
    } },
    { id: 'notes-score', grp: 'saisie', sev: 'warn', label: 'Note hors échelle', check: b => {
      const t = String(b.rating || ''); const out = [];
      for (const m of t.matchAll(/(\d+(?:[.,]\d+)?)\s*\/\s*(\d+)/g)) { const x = parseFloat(m[1].replace(',', '.')), s = +m[2]; if (x > s) out.push({ msg: `Note « ${m[0]} » : supérieure à l'échelle.` }); }
      return out.slice(0, 1);
    } },
    { id: 'temp', grp: 'saisie', sev: 'info', label: 'Température de service douteuse', check: b => {
      const t = String(b.temp || '').trim(); if (!t) return []; const v = (t.match(/\d+(?:[.,]\d+)?/g) || []).map(x => +x.replace(',', '.'));
      return v.length && v.some(x => x < 4 || x > 22) ? [{ msg: `Service « ${t} » : hors de 4–22 °C.` }] : [];
    } },
    { id: 'barcode', grp: 'saisie', sev: 'warn', label: 'Code-barres invalide', check: b => {
      const c = String(b.barcode || '').trim(); if (!c) return [];
      const d = c.replace(/\D/g, '');
      if (d !== c) return [{ msg: `Code-barres « ${c} » : caractères non numériques.`, fix: ean(d) ? { barcode: d } : undefined }];
      return ean(c) ? [] : [{ msg: `Code-barres ${c} : longueur ou clé de contrôle incorrecte.` }];
    } },
    { id: 'image', grp: 'saisie', sev: 'info', label: 'Adresse d\'image douteuse', check: b => { const u = String(b.image || '').trim(); return u && !/^(https?:\/\/|data:image\/|\/)/i.test(u) ? [{ msg: `Image « ${u.slice(0, 50)} » : adresse non valide.` }] : []; } },

    { id: 'couleur-app', grp: 'coh', sev: 'warn', label: 'Couleur incompatible avec l\'appellation', check: b => {
      const a = N(b.appellation); if (!a || !b.color) return [];
      if (SPARK_A.test(a)) return b.color === 'effervescent' ? [] : [{ msg: `${b.appellation} est un effervescent, la fiche indique « ${b.color} ».`, fix: { color: 'effervescent' } }];
      const w = WHITE_A.find(x => a === x || a.startsWith(x + ' ')), r = RED_A.find(x => a === x || a.startsWith(x + ' '));
      if (w && b.color === 'rouge') return [{ msg: `${b.appellation} est (presque) toujours blanc, la fiche indique « rouge ».` }];
      if (r && b.color === 'blanc') return [{ msg: `${b.appellation} est (presque) toujours rouge, la fiche indique « blanc ».` }];
      return [];
    } },
    { id: 'couleur-cepage', grp: 'coh', sev: 'warn', label: 'Couleur incompatible avec le cépage', check: b => {
      const gs = String(b.grape || '').split(/[,;/+&]|\bet\b/).map(N).filter(Boolean); if (!gs.length || !['rouge', 'blanc'].includes(b.color)) return [];
      const inList = (g, l) => l.some(x => g === x || g.startsWith(x + ' ') || g.endsWith(' ' + x));
      const white = gs.every(g => inList(g, WHITE_G) && !inList(g, RED_G)), red = gs.every(g => inList(g, RED_G) && !inList(g, WHITE_G));
      if (white && b.color === 'rouge') return [{ msg: `Cépage(s) blanc(s) (${b.grape}) pour un vin « rouge ».` }];
      if (red && b.color === 'blanc') return [{ msg: `Cépage(s) rouge(s) (${b.grape}) pour un vin « blanc » (blanc de noirs ?).`, sev: 'info' }];
      return [];
    } },
    { id: 'region-app', grp: 'coh', sev: 'warn', label: 'Région différente de celle de l\'appellation', check: b => {
      if (!window.Appell || !b.appellation) return []; const r = Appell.region(b.appellation); if (!r) return [];
      const cur = String(b.region || '').trim();
      if (!cur) return [{ msg: `Région vide : « ${b.appellation} » est en ${r}.`, sev: 'info', fix: { region: r } }];
      return regOk(cur, r) ? [] : [{ msg: `Région « ${cur} » mais « ${b.appellation} » est en ${r}.`, fix: { region: r } }];
    } },
    { id: 'pays', grp: 'coh', sev: 'warn', label: 'Pays incohérent', check: b => {
      const fc = window.Appell && b.appellation && Appell.country ? Appell.country(b.appellation) : '';
      if (fc && N(b.country) && !N(b.country).includes(N(fc))) return [{ msg: `Pays « ${b.country} » mais « ${b.appellation} » est en ${fc}.`, fix: { country: fc } }];
      if (fc && !N(b.country)) return [{ msg: `Pays vide : « ${b.appellation} » est en ${fc}.`, sev: 'info', fix: { country: fc } }];
      const c = N(b.country), french = (window.Appell && b.appellation && Appell.known(b.appellation)) || (b.region && isReg(b.region) && !['italie', 'espagne', 'portugal'].includes(N(b.region)));
      if (french && !c) return [{ msg: 'Pays vide pour une appellation française.', sev: 'info', fix: { country: 'France' } }];
      if (french && c && !/france/.test(c)) return [{ msg: `Pays « ${b.country} » pour « ${b.appellation || b.region} » (France ?).`, fix: { country: 'France' } }];
      return [];
    } },
    { id: 'millesime-nom', grp: 'coh', sev: 'info', label: 'Millésime répété ou différent dans le nom', check: b => {
      const ys = yearsIn(b.name), v = Number(b.vintage); if (!ys.length) return [];
      if (v && ys.includes(v)) { const nn = String(b.name).replace(new RegExp('\\s*[-–(]?\\s*' + v + '\\s*\\)?', 'g'), '').replace(/\s{2,}/g, ' ').trim(); return nn ? [{ msg: `Le nom contient déjà le millésime ${v}.`, fix: { name: nn } }] : []; }
      return v ? [{ msg: `Le nom mentionne ${ys[0]} mais le millésime est ${v}.`, sev: 'warn' }] : [{ msg: `Le nom mentionne ${ys[0]} mais le millésime est vide.`, fix: { vintage: ys[0] } }];
    } },
    { id: 'nom-domaine', grp: 'coh', sev: 'info', label: 'Nom identique au domaine', check: b => b.name && b.producer && N(b.name) === N(b.producer) ? [{ msg: 'Nom de cuvée identique au domaine : le nom de la cuvée est-il renseigné ?' }] : [] },

    { id: 'fenetre', grp: 'dates', sev: 'warn', label: 'Fenêtre « À boire » incohérente', check: b => {
      const t = String(b.window || '').trim(); if (!t) return []; const ys = yearsIn(t), v = Number(b.vintage) || 0;
      if (!ys.length) return /\d/.test(t) ? [{ msg: `« À boire » : « ${t} » ne contient pas d'année exploitable.` }] : [{ msg: `« À boire » : « ${t} » : aucune année, la maturité ne peut pas être calculée.`, sev: 'info' }];
      const endOnly = ys.length === 1 && /avant|jusqu/i.test(t), openEnd = ys.length === 1 && !endOnly && /depuis|partir|apr[eè]s|d[eè]s/i.test(t);   // « Jusqu'en 2089 » n'indique pas le début ; « À partir de 2025 » n'indique pas la fin
      const out = [], lo = endOnly ? 0 : Math.min(...ys), hi = openEnd ? 9999 : Math.max(...ys);
      if (ys.length >= 2 && ys[0] > ys[1]) out.push({ msg: `« À boire » : années à l'envers (« ${t} »).`, sev: 'info' });
      if (v && hi < v) out.push({ msg: `« À boire » (${t}) se termine avant le millésime ${v}.`, sev: 'error' });
      else if (v && lo && lo < v) out.push({ msg: `« À boire » (${t}) commence avant le millésime ${v}.` });
      if (v && lo && lo - v > 60) out.push({ msg: `« À boire » (${t}) commence ${lo - v} ans après le millésime.` });
      if (!endOnly && hi - lo > 70 && hi < 9999) out.push({ msg: `« À boire » (${t}) : durée de ${hi - lo} ans.`, sev: 'info' });
      if (hi < 9999 && hi > YEAR + 120) out.push({ msg: `« À boire » (${t}) : année très lointaine.` });
      return out;
    } },
    { id: 'depassee', grp: 'dates', sev: 'info', label: 'Fenêtre « À boire » dépassée (en cave)', check: b => {
      if (b.status !== 'in' || typeof maturity !== 'function') return [];
      return maturity(b) === 'past' ? [{ msg: `Fenêtre « ${b.window} » dépassée : à boire en priorité (ou fenêtre à réviser).` }] : [];
    } },
    { id: 'dates', grp: 'dates', sev: 'warn', label: 'Dates d\'entrée / de sortie incohérentes', check: b => {
      const a = b.addedAt && Date.parse(b.addedAt), d = b.drunkAt && Date.parse(b.drunkAt), now = Date.now() + 864e5, out = [];
      if (a && a > now) out.push({ msg: 'Date d\'ajout dans le futur.' });
      if (d && d > now) out.push({ msg: 'Date de sortie dans le futur.' });
      if (a && d && d < a - 864e5) out.push({ msg: 'Bue avant d\'avoir été ajoutée.' });
      if (b.status === 'in' && d) out.push({ msg: 'En cave mais avec une date de sortie.' });
      if (b.status === 'drunk' && !d) out.push({ msg: 'Marquée bue sans date de sortie.', sev: 'info' });
      const v = Number(b.vintage); if (v && a && new Date(a).getFullYear() < v) out.push({ msg: `Ajoutée en ${new Date(a).getFullYear()}, avant son millésime ${v}.` });
      return out;
    } },

    { id: 'espaces', grp: 'texte', sev: 'info', label: 'Espaces en trop', check: b => {
      // les retours à la ligne et les espaces insécables sont légitimes : seuls les vrais espaces superflus sont signalés (et la correction conserve les retours à la ligne)
      const clean = t => t.split('\n').map(l => l.replace(/[ \t]{2,}/g, ' ').replace(/^[ \t]+|[ \t]+$/g, '')).join('\n').replace(/\n{3,}/g, '\n\n').replace(/^\n+|\n+$/g, '');
      const fix = {}, det = [];
      for (const k of TXT) {
        const t = b[k]; if (typeof t !== 'string') continue; const x = t.replace(/\r\n?/g, '\n'), why = [];
        if (/[ \t]{2,}/.test(x)) why.push('espaces doubles');
        if (/^[ \t\n]|[ \t\n]$/.test(x)) why.push('espace ou ligne vide au début ou à la fin');
        if (/[ \t]\n|\n[ \t]/.test(x)) why.push('espace en bord de ligne');
        if (/\n{3,}/.test(x)) why.push('lignes vides multiples');
        if (why.length) { fix[k] = clean(x); det.push(`${L[k] || k} : ${why.join(', ')}`); }
      }
      return det.length ? [{ msg: `Espaces superflus (${det.join(' ; ')}).`, fix }] : [];
    } },
    { id: 'parasites', grp: 'texte', sev: 'warn', label: 'Valeurs parasites (undefined, null, balises…)', check: b => {
      const fix = {}, ks = []; for (const k of TXT.concat(['notes'])) { const t = b[k]; if (typeof t !== 'string') continue; if (/^(undefined|null|nan|n\/a|none|-|\?)$/i.test(t.trim()) || /<\/?[a-z][^>]*>|&nbsp;|&amp;/i.test(t)) { ks.push(k); fix[k] = /<|&/.test(t) ? stripTags(t).replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').trim() : ''; } }
      return ks.length ? [{ msg: `Valeur parasite dans : ${ks.map(k => L[k] || k).join(', ')}.`, fix }] : [];
    } },
    { id: 'casse', grp: 'texte', sev: 'info', label: 'Texte tout en majuscules / minuscules', check: b => {
      const fix = {}, ks = []; for (const k of ['name', 'producer', 'appellation']) { const t = String(b[k] || '').trim(); if (t.replace(/[^A-Za-zÀ-ÿ]/g, '').length >= 5 && (t === t.toUpperCase() || t === t.toLowerCase())) { ks.push(k); fix[k] = title(t); } }
      return ks.length ? [{ msg: `${ks.map(k => L[k]).join(', ')} : casse à revoir.`, fix, off: true }] : [];
    } },

    { id: 'manque-base', grp: 'manque', sev: 'info', label: 'Informations de base manquantes', check: b => {
      const m = []; if (!String(b.color || '').trim()) m.push('couleur'); if (!String(b.producer || '').trim()) m.push('domaine'); if (!String(b.appellation || '').trim()) m.push('appellation'); if (b.vintage === '' || b.vintage == null) { if (b.color !== 'effervescent') m.push('millésime'); }
      return m.length ? [{ msg: 'Manque : ' + m.join(', ') + '.' }] : [];
    } },
    { id: 'manque-conso', grp: 'manque', sev: 'info', label: 'Pas de fenêtre « À boire » ni de prix', check: b => { const m = []; if (b.status === 'in') { if (!String(b.window || '').trim()) m.push('« À boire »'); if (!String(b.price || '').trim()) m.push('prix'); } return m.length ? [{ msg: 'Manque : ' + m.join(', ') + '.' }] : []; } },
  ];

  /* contrôle d'une seule fiche (utilisé à l'enregistrement d'une bouteille) */
  window.AnoCheck = b => {
    const skip = ['manque-base', 'manque-conso', 'depassee', 'casse', 'espaces', 'dates', 'couleur-inv'], out = [];
    for (const r of RULES) { if (skip.includes(r.id)) continue; let res = []; try { res = r.check(b) || []; } catch {} for (const x of res) out.push({ rule: r.id, sev: x.sev || r.sev, msg: x.msg, fix: x.fix }); }
    return out;
  };

  /* ----- règles entre fiches ----- */
  const wineKey = b => [N(b.name), N(b.producer), b.vintage || ''].join('|');
  function cross(list) {
    const out = [], by = new Map();
    for (const b of list) { const k = wineKey(b); if (!by.has(k)) by.set(k, []); by.get(k).push(b); }
    // 1. même vin (nom + domaine + millésime), valeurs contradictoires
    for (const bs of by.values()) {
      if (bs.length < 2) continue;
      for (const f of ['color', 'appellation', 'region', 'country', 'grape', 'volume', 'alcohol']) {
        const c = new Map(); for (const b of bs) { const v = String(b[f] || '').trim(); if (v) c.set(v, (c.get(v) || 0) + 1); }
        if (c.size < 2) continue;
        const best = [...c.entries()].sort((a, b) => b[1] - a[1])[0][0], vals = [...c.keys()].map(v => `« ${v} »`).join(' / ');
        const ids = bs.filter(b => String(b[f] || '').trim() !== best).map(b => b.id);
        out.push({ rule: 'contradiction', grp: 'fiches', sev: 'warn', ids, ref: bs[0], msg: `${L[f]} différent entre les exemplaires : ${vals}.`, fix: { [f]: best } });
      }
      // vide chez certains, rempli chez d'autres
      for (const f of ['price', 'window', 'tasting', 'pairings', 'rating', 'barcode']) {
        if (f === 'barcode') continue;
        const filled = bs.find(b => String(b[f] || '').trim()), empty = bs.filter(b => !String(b[f] || '').trim());
        if (filled && empty.length) out.push({ rule: 'incomplet', grp: 'fiches', sev: 'info', ids: empty.map(b => b.id), ref: bs[0], msg: `${L[f]} renseigné sur ${bs.length - empty.length} exemplaire(s) du même vin mais pas sur ${empty.length}.`, fix: { [f]: String(filled[f]) } });
      }
    }
    // 2. variantes d'écriture (domaine, appellation, région, pays, cépage)
    for (const f of ['producer', 'appellation', 'region', 'country']) {
      const cnt = new Map(); for (const b of list) { const v = String(b[f] || '').trim(); if (v) cnt.set(v, (cnt.get(v) || 0) + 1); }
      const vals = [...cnt.keys()], groups = new Map();
      for (const v of vals) { const n = N(v); let key = n; if (n.length >= 7) for (const g of groups.keys()) if (lev(n, g) === 1) { key = g; break; } if (!groups.has(key)) groups.set(key, []); groups.get(key).push(v); }
      for (const vs of groups.values()) {
        if (vs.length < 2) continue;
        const best = vs.sort((a, b) => cnt.get(b) - cnt.get(a) || (/[A-ZÀ-Ý]/.test(b[0]) - /[A-ZÀ-Ý]/.test(a[0])))[0];
        const bs = list.filter(b => vs.includes(String(b[f] || '').trim()) && String(b[f]).trim() !== best);
        out.push({ rule: 'variantes-' + f, grp: 'fiches', sev: 'info', ids: bs.map(b => b.id), ref: bs[0], label: L[f], msg: `${L[f]} écrit de plusieurs façons : ${vs.map(v => `« ${v} » (${cnt.get(v)})`).join(', ')}. Forme la plus courante : « ${best} ».`, fix: { [f]: best } });
      }
    }
    // 3. même code-barres sur des vins différents
    const bc = new Map(); for (const b of list) { const c = String(b.barcode || '').trim(); if (c) { if (!bc.has(c)) bc.set(c, []); bc.get(c).push(b); } }
    for (const [c, bs] of bc) { const ks = new Set(bs.map(wineKey)); if (ks.size > 1) out.push({ rule: 'barcode-double', grp: 'fiches', sev: 'warn', ids: bs.map(b => b.id), ref: bs[0], msg: `Code-barres ${c} partagé par ${ks.size} vins différents.` }); }
    // 4. prix très éloigné des vins comparables (même appellation + couleur)
    const cmp = new Map(); for (const b of list) { const p = price(b.price); if (p > 0 && b.appellation) { const k = N(b.appellation) + '|' + b.color; if (!cmp.has(k)) cmp.set(k, new Map()); cmp.get(k).set(wineKey(b), { p, b }); } }
    for (const m of cmp.values()) {
      if (m.size < 5) continue; const ps = [...m.values()].map(x => x.p).sort((a, b) => a - b), med = ps[ps.length >> 1];
      for (const { p, b } of m.values()) if (p >= med * 8 || p <= med / 8) out.push({ rule: 'prix-ecart', grp: 'fiches', sev: 'info', ids: list.filter(x => wineKey(x) === wineKey(b)).map(x => x.id), ref: b, msg: `Prix ${p} € très éloigné de la médiane des « ${b.appellation} » ${b.color || ''} (${med} €).` });
    }
    return out;
  }
  const CROSS_LABEL = { contradiction: 'Valeurs contradictoires entre exemplaires du même vin', incomplet: 'Information présente sur certains exemplaires seulement', 'variantes-producer': 'Domaine écrit de plusieurs façons', 'variantes-appellation': 'Appellation écrite de plusieurs façons', 'variantes-region': 'Région écrite de plusieurs façons', 'variantes-country': 'Pays écrit de plusieurs façons', 'barcode-double': 'Même code-barres sur des vins différents', 'prix-ecart': 'Prix très éloigné des vins comparables' };

  /* ----- analyse ----- */
  function analyse(list, on) {
    const found = new Map(), add = a => {
      const k = [a.rule, wineKey(a.ref), a.msg, JSON.stringify(a.fix || {})].join('§');
      const x = found.get(k); if (x) { for (const id of a.ids) if (!x.ids.includes(id)) x.ids.push(id); } else found.set(k, a);
    };
    for (const b of list) for (const r of RULES) {
      if (!on.rules.has(r.id)) continue;
      let res = []; try { res = r.check(b) || []; } catch {}
      for (const x of res) add({ rule: r.id, grp: r.grp, sev: x.sev || r.sev, ids: [b.id], ref: b, msg: x.msg, fix: x.fix, off: x.off });
    }
    for (const a of cross(list)) if (on.rules.has('x-' + a.rule) && a.ids.length) add(a);
    return [...found.values()];
  }

  /* ----- interface ----- */
  const SEV = { error: ['Erreur', 'ano-e'], warn: ['À vérifier', 'ano-w'], info: ['Suggestion', 'ano-i'] };
  const STEP = { price: 1, priceMin: 1, priceMax: 1, alcohol: 0.5, vintage: 1 };   // champs de correction avec boutons − / +
  const body = document.createElement('div'); body.id = 'anoBody'; body.hidden = true;
  const tabs = document.createElement('div'); tabs.className = 'anotabs'; tabs.setAttribute('role', 'tablist');
  tabs.innerHTML = '<button type="button" role="tab" id="tabWeb" aria-selected="true">Recherche web</button><button type="button" role="tab" id="tabAno" aria-selected="false">Anomalies</button>';
  web.before(tabs); web.after(body);
  const show = ano => { web.hidden = ano; body.hidden = !ano; $('#tabWeb').setAttribute('aria-selected', String(!ano)); $('#tabAno').setAttribute('aria-selected', String(ano)); if (ano) setup(); };
  $('#tabWeb').onclick = () => show(false); $('#tabAno').onclick = () => show(true);
  $('#bulkBtn').addEventListener('click', () => show(false));
  window.openAnomalies = () => { $('#bulkBtn').click(); show(true); };   // ouverture directe (Configuration > Données)
  body.addEventListener('click', e => {
    const b = e.target.closest('.stp[data-sd]'); if (!b) return;
    const inp = b.parentElement.querySelector('input[data-ek]'), st = STEP[inp.dataset.ek] || 1, old = inp.value, m = String(old).replace(',', '.').match(/\d+(?:\.\d+)?/), cur = m ? parseFloat(m[0]) : 0;
    const n = Math.max(0, Math.round((cur + (+b.dataset.sd) * st) * 100) / 100), t = String(n);
    inp.value = /,/.test(old) ? t.replace('.', ',') : t; inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true }));
  });

  const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('anoc.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('anoc.' + k, JSON.stringify(v)); } catch {} } };
  const allIds = () => RULES.map(r => r.id).concat(Object.keys(CROSS_LABEL).map(k => 'x-' + k));
  const defaultOn = () => new Set(allIds().filter(i => !/^manque|^x-incomplet|^x-prix-ecart/.test(i)));
  let on = { rules: new Set(store.get('rules', [...defaultOn()])) }, ignored = new Set(store.get('ign', [])), res = [];
  const sig = a => a.rule + '|' + wineKey(a.ref) + '|' + a.msg;
  const nm = b => [b.name, b.producer, b.vintage].filter(Boolean).join(' · ') || '(sans nom)';

  function setup() {
    const grpHtml = Object.entries(GRP).map(([g, t]) => {
      const rs = RULES.filter(r => r.grp === g).map(r => [r.id, r.label]).concat(g === 'fiches' ? Object.entries(CROSS_LABEL).map(([k, v]) => ['x-' + k, v]) : []);
      return rs.length ? `<fieldset class="anofs"><legend>${t}</legend>${rs.map(([i, l]) => `<label><input type="checkbox" name="ar" value="${i}"${on.rules.has(i) ? ' checked' : ''}> ${esc(l)}</label>`).join('')}</fieldset>` : '';
    }).join('');
    body.innerHTML = `<p class="muted">Contrôle toutes les fiches <b>sur cet appareil, sans IA ni connexion</b> : valeurs impossibles, incohérences (couleur / appellation / cépage / région), fenêtre « À boire », variantes d'écriture entre fiches, codes-barres… Rien n'est modifié sans votre accord.</p>
      <details class="anoopt"><summary>Contrôles à effectuer</summary>${grpHtml}
        <p><button type="button" id="anoAll">Tout cocher</button> <button type="button" id="anoDef">Réglage conseillé</button></p></details>
      <p><button type="button" class="primary" id="anoRun">Lancer l'analyse</button> ${ignored.size ? `<button type="button" id="anoReset">Réafficher les ${ignored.size} anomalie(s) ignorée(s)</button>` : ''}</p>`;
    const saveOn = () => { on.rules = new Set([...body.querySelectorAll('[name=ar]:checked')].map(x => x.value)); store.set('rules', [...on.rules]); };
    body.querySelectorAll('input').forEach(x => x.onchange = saveOn);
    $('#anoAll').onclick = () => { body.querySelectorAll('[name=ar]').forEach(x => x.checked = true); saveOn(); };
    $('#anoDef').onclick = () => { const d = defaultOn(); body.querySelectorAll('[name=ar]').forEach(x => x.checked = d.has(x.value)); saveOn(); };
    if ($('#anoReset')) $('#anoReset').onclick = () => { ignored.clear(); store.set('ign', []); setup(); };
    $('#anoRun').onclick = () => { saveOn(); run(); };
  }

  let snapped = false;
  const ensureSnap = async () => { if (!snapped) { await api('/api/snapshot', 'POST', { label: 'avant-correction-anomalies' }); snapped = true; } };
  const editor = (i, k, v) => {
    const val = String(v ?? '');
    if (k === 'color') return `<label class="anoe">${L[k]} <select data-ek="${k}" data-ei="${i}">${['', ...COLORS].map(c => `<option value="${c}"${c === val ? ' selected' : ''}>${c || '(vide)'}</option>`).join('')}</select></label>`;
    if (val.length > 70 || /\n/.test(val)) return `<label class="anoe">${L[k] || k} <textarea rows="3" data-ek="${k}" data-ei="${i}">${esc(val)}</textarea></label>`;
    if (STEP[k]) return `<label class="anoe">${L[k] || k} <span class="stpwrap"><button type="button" class="stp" data-sd="-1" tabindex="-1" aria-label="Diminuer : ${esc(L[k] || k)}">−</button><input type="text" inputmode="decimal" data-ek="${k}" data-ei="${i}" value="${esc(val)}" placeholder="(vide)"><button type="button" class="stp" data-sd="1" tabindex="-1" aria-label="Augmenter : ${esc(L[k] || k)}">+</button></span></label>`;
    return `<label class="anoe">${L[k] || k} <input type="text" data-ek="${k}" data-ei="${i}" value="${esc(val)}" placeholder="(vide)"></label>`;
  };
  function run() {
    snapped = false; openG.clear();
    const list = S.bottles.filter(b => b.status === 'in');
    res = analyse(list, on).filter(a => !ignored.has(sig(a)));
    res.forEach(a => { if (a.fix && /^\s*\d+[.,]\d+\s*$/.test(String(a.fix.price ?? ''))) a.fix.price = String(Math.round(parseFloat(String(a.fix.price).replace(',', '.')))); });   // un prix proposé est toujours arrondi à l'euro
    show2(list.length);
  }
  const rank = { error: 0, warn: 1, info: 2 };
  const openG = new Map();   // état ouvert/fermé de chaque regroupement, conservé quand on valide ou ignore une ligne
  function show2(n) {
    const scr = [body, body.parentElement, dlg].filter(Boolean), tops = scr.map(x => x.scrollTop);
    const sevOn = new Set(store.get('sev', ['error', 'warn', 'info']));
    const lab = a => (RULES.find(r => r.id === a.rule) || {}).label || CROSS_LABEL[a.rule] || a.label || a.rule;
    const cnt = { error: 0, warn: 0, info: 0 }; res.forEach(a => cnt[a.sev]++);
    const vis = res.filter(a => sevOn.has(a.sev));
    const byRule = new Map(); for (const a of vis) { if (!byRule.has(a.rule)) byRule.set(a.rule, []); byRule.get(a.rule).push(a); }
    const groups = [...byRule.entries()].sort((x, y) => rank[x[1][0].sev] - rank[y[1][0].sev] || y[1].length - x[1].length);
    const fixable = vis.filter(a => a.fix && Object.keys(a.fix).length);
    body.innerHTML = `<p><b>${n}</b> bouteille(s) contrôlée(s) : <b>${res.length}</b> anomalie(s) — ${Object.entries(SEV).map(([k, [t]]) => `<label class="anosev"><input type="checkbox" data-sev="${k}"${sevOn.has(k) ? ' checked' : ''}> ${t} <b>${cnt[k]}</b></label>`).join(' ')}</p>
      ${res.length ? '' : '<p class="notice">Aucune anomalie trouvée avec les contrôles choisis.</p>'}
      <div id="anoRes">${groups.map(([r, as]) => `<details class="bw" data-rule="${esc(r)}"${(openG.has(r) ? openG.get(r) : as.length <= 8 || as[0].sev === 'error') ? ' open' : ''}><summary><span class="ano ${SEV[as[0].sev][1]}">${SEV[as[0].sev][0]}</span> <b>${esc(lab(as[0]))}</b> <span class="muted">(${as.length})</span></summary>
        ${as.map(a => { const i = res.indexOf(a), b = a.ref, ex = a.ids.length, fx = a.fix && Object.keys(a.fix).length; return `<div class="anorow"><div class="anomain"><label class="bp">${fx ? `<input type="checkbox" data-fx="${i}"${a.off ? '' : ' checked'} aria-label="Inclure dans « Appliquer les corrections cochées »">` : '<span class="anonofx"></span>'}
          <span class="bl">${esc(nm(b))}${ex > 1 ? ` <span class="muted">(${ex} bouteilles)</span>` : ''}</span>
          <span class="bv">${esc(a.msg)}</span></label>
          ${fx ? `<div class="anoed"><small class="muted">Correction proposée (modifiable) :</small>${Object.entries(a.fix).map(([k, v]) => editor(i, k, v)).join('')}</div>` : ''}</div>
          <span class="anoact">${fx ? `<button type="button" class="primary" data-ok="${i}" title="Appliquer tout de suite cette correction (avec les valeurs ci-contre)">Valider</button>` : ''}<button type="button" data-open="${i}">Ouvrir</button><button type="button" data-ign="${i}" title="Ne plus signaler cette anomalie">Ignorer</button></span></div>`; }).join('')}</details>`).join('')}</div>
      <p class="actions">${fixable.length ? `<button type="button" class="primary" id="anoApply">Appliquer les corrections cochées</button> <button type="button" id="anoNone">Tout décocher</button> ` : ''}<button type="button" id="anoBack">Réglages</button> <button type="button" id="anoRe">Relancer l'analyse</button></p>
      <p class="muted"><small>Une sauvegarde automatique est faite juste avant l'application. Les anomalies sans correction proposée s'ouvrent dans la fiche pour être corrigées à la main.</small></p>`;
    scr.forEach((x, i) => { x.scrollTop = tops[i]; });
    body.querySelectorAll('details[data-rule]').forEach(d => d.addEventListener('toggle', () => openG.set(d.dataset.rule, d.open)));
    body.querySelectorAll('[data-sev]').forEach(c => c.onchange = () => { store.set('sev', [...body.querySelectorAll('[data-sev]:checked')].map(x => x.dataset.sev)); show2(n); });
    body.querySelectorAll('[data-open]').forEach(bt => bt.onclick = () => { const a = res[+bt.dataset.open]; if (a && window.openInTable(a.ids, 'anomalie « ' + lab(a) + ' »')) dlg.close(); });
    body.querySelectorAll('[data-ign]').forEach(bt => bt.onclick = () => { const a = res[+bt.dataset.ign]; ignored.add(sig(a)); store.set('ign', [...ignored]); res.splice(res.indexOf(a), 1); show2(n); });
    body.querySelectorAll('[data-ek]').forEach(el => { const f = () => { const a = res[+el.dataset.ei]; if (a && a.fix) a.fix[el.dataset.ek] = el.value; }; el.addEventListener('input', f); el.addEventListener('change', f); });
    body.querySelectorAll('[data-ok]').forEach(bt => bt.onclick = async () => {
      const a = res[+bt.dataset.ok]; if (!a || !a.fix) return; bt.disabled = true;
      try {
        await ensureSnap();
        for (const id of a.ids) await api('/api/bottles/' + id, 'PUT', a.fix);
        res.splice(res.indexOf(a), 1); await load(); toast(`Correction validée (${a.ids.length} bouteille${a.ids.length > 1 ? 's' : ''})`); show2(n);
      } catch (e) { toast('Correction non appliquée : ' + e.message); bt.disabled = false; }
    });
    $('#anoBack').onclick = setup; $('#anoRe').onclick = run;
    if ($('#anoNone')) $('#anoNone').onclick = () => body.querySelectorAll('[data-fx]').forEach(c => c.checked = false);
    if ($('#anoApply')) $('#anoApply').onclick = apply;
  }

  async function apply() {
    const per = new Map();
    body.querySelectorAll('[data-fx]:checked').forEach(c => { const a = res[+c.dataset.fx]; for (const id of a.ids) per.set(id, Object.assign(per.get(id) || {}, a.fix)); });
    if (!per.size) return toast('Aucune correction cochée');
    $('#anoApply').disabled = true;
    try { await ensureSnap(); }
    catch (e) { toast('Sauvegarde automatique impossible : rien n\'a été modifié (' + e.message + ')'); $('#anoApply').disabled = false; return; }
    let ok = 0, ko = 0;
    for (const [id, f] of per) { try { await api('/api/bottles/' + id, 'PUT', f); ok++; } catch { ko++; } }
    await load(); run();
    toast(`${ok} bouteille(s) corrigée(s)` + (ko ? ` — ${ko} échec(s)` : ''));
  }
})();
