/* © 2026 Aymeric Barthaux-Pavlin. Licence AGPL-3.0. */
/* Tableau de bord : indicateurs et cartes. Script classique : partage les variables globales avec les autres fichiers app-*.js (ordre de chargement : voir index.html). */
/* ---------- Tableau de bord ---------- */
const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const COLOR_FILL = { rouge: '#7b1f3d', blanc: '#d9c36a', 'rosé': '#e39aa6', effervescent: '#8fb06a', '': '#7a8580' };
function windowState(b) {      // « à boire » : -1 trop tard, 0 à boire maintenant, 1 pas encore, null inconnu
  const t = String(b.window || ''), ys = (t.match(/\b(19|20)\d{2}\b/g) || []).map(Number), y = new Date().getFullYear();
  if (!ys.length) return null;
  let lo, hi;
  if (ys.length >= 2) { lo = Math.min(...ys); hi = Math.max(...ys); }
  else if (/avant|jusqu/i.test(t)) { lo = 0; hi = ys[0]; }
  else if (/depuis|partir|apr[eè]s|d[eè]s/i.test(t)) { lo = ys[0]; hi = 9999; }
  else { lo = hi = ys[0]; }
  return y < lo ? 1 : y > hi ? -1 : 0;
}
// maturité détaillée d'une bouteille : wait (à attendre) | now (à boire) | peak (apogée) | soon (à boire vite) | past (dépassée) | unk (fenêtre inconnue)
const MAT = { wait: 'À attendre', now: 'À boire maintenant', peak: 'À son apogée', soon: 'À boire vite', past: 'Dépassée', unk: 'Période non renseignée' };
function maturity(b, yr) {
  const t = String(b.window || ''), ys = (t.match(/\b(19|20)\d{2}\b/g) || []).map(Number), y = yr || new Date().getFullYear();
  if (!ys.length) return 'unk';
  let lo, hi;
  if (ys.length >= 2) { lo = Math.min(...ys); hi = Math.max(...ys); } else if (/avant|jusqu/i.test(t)) { lo = 0; hi = ys[0]; } else if (/depuis|partir|apr[eè]s|d[eè]s/i.test(t)) { lo = ys[0]; hi = 9999; } else lo = hi = ys[0];
  if (y < lo) return 'wait'; if (y > hi) return 'past';
  const span = hi - lo; if (hi < 9999 && hi - y <= 1) return 'soon';
  return (span >= 4 && hi < 9999 && lo > 0 && Math.abs(y - (lo + hi) / 2) <= span / 6) ? 'peak' : 'now';
}
const money = n => n.toLocaleString((window.LOCALE || 'fr-FR'), { maximumFractionDigits: 0 }) + ' €';
// Lit le premier montant d'un texte libre : « 45 € (35–60 €) » → 45, « 1 200 € » → 1200, « 1.200,50 » → 1200.5 ; sans prix mais avec une fourchette → milieu de la fourchette
const parsePrice = v => {
  const t = String(v ?? '').replace(/[\s\u00a0\u202f](?=\d{3}(?!\d))/g, ''), m = t.match(/\d+(?:[.,]\d+)*/);
  if (!m) return 0; let s = m[0];
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, ''); else s = s.replace(',', '.');
  const n = parseFloat(s); return Number.isFinite(n) ? n : 0;
};
const priceOf = b => parsePrice(b.price) || (parsePrice(b.priceMin) && parsePrice(b.priceMax) ? (parsePrice(b.priceMin) + parsePrice(b.priceMax)) / 2 : parsePrice(b.priceMin) || parsePrice(b.priceMax));
function renderDash() {
  const DL = window.dashCfg ? window.dashCfg() : { kOrder: ['main','inc','fill','value','avgp','drink','unpl','recent'], cOrder: ['clim','color','mat','soon','vint','comp','moves','france','region','app','grape','prod','country','racks','latest'], hide: new Set(), wide: {}, cols: 0, top: 7, compact: false };
  const MCOL = { wait: '#4b88c9', now: '#2f9a55', peak: '#d4a82e', soon: '#e2792a', past: '#5f5f5f', unk: '#8a8a8a' };
  const yNow = new Date().getFullYear();
  const list = inCave(), n = list.length, gone = S.bottles.length - n;
  const slots = S.racks.reduce((s, r) => s + r.rows * r.cols, 0), pctFill = slots ? Math.round(n / slots * 100) : 0;
  const inc = list.filter(isIncomplete), pctInc = n ? Math.round(inc.length / n * 100) : 0;
  const INC_LAB = { region: 'région', grape: 'cépages', country: 'pays', alcohol: 'alcool', price: 'prix' };
  const miss = INCOMPLETE.map(k => [k, list.filter(b => !String(b[k] ?? '').trim()).length]).filter(x => x[1]).sort((x, y) => y[1] - x[1]);
  const priced = list.filter(b => priceOf(b) > 0), value = priced.reduce((s, b) => s + priceOf(b), 0);
  const ws = list.map(windowState), now = ws.filter(x => x === 0).length, late = ws.filter(x => x === -1).length;
  const d30 = Date.now() - 30 * 864e5, recent = list.filter(b => Date.parse(b.addedAt) > d30).length;
  const count = (fn, empty = 'Non renseigné') => { const m = new Map(); for (const b of list) { const k = String(fn(b) || '').trim() || empty; m.set(k, (m.get(k) || 0) + 1); } return [...m].sort((x, y) => y[1] - x[1]); };
  const hbars = (items, key, max) => { const top = Math.max(1, ...items.map(x => x[1])); return `<ul class="hbars">${items.map(([lab, v]) => `<li ${key && lab !== 'Non renseigné' ? `data-go="${key}" data-val="${esc(lab)}" tabindex="0" role="button"` : ''}><span class="hl">${esc(cap(lab))}</span><span class="hb"><i style="width:${Math.max(3, v / top * 100)}%"></i></span><b>${v}</b></li>`).join('')}</ul>`; };
  const cols = count(b => b.color, '');
  const colorBar = n ? `<div class="stack" role="img" aria-label="Répartition par couleur">${cols.map(([k, v]) => `<i style="flex:${v};background:${COLOR_FILL[k] || COLOR_FILL['']}" title="${esc(cap(k) || 'Non renseignée')} : ${v}"></i>`).join('')}</div>
    <ul class="legend">${cols.map(([k, v]) => `<li ${k ? `data-go="color" data-val="${esc(k)}" tabindex="0" role="button"` : ''}><span class="dot" style="background:${COLOR_FILL[k] || COLOR_FILL['']}"></span>${esc(cap(k) || 'Non renseignée')}<b>${v}</b><small>${Math.round(v / n * 100)} %</small></li>`).join('')}</ul>` : '<p class="muted">Aucune bouteille.</p>';
  // millésimes : par année si l'étendue est courte, sinon par décennie
  const years = list.map(b => parseInt(b.vintage)).filter(y => y > 1800), none = n - years.length;
  let vint = '<p class="muted">Aucun millésime renseigné.</p>';
  if (years.length) {
    const span = Math.max(...years) - Math.min(...years), dec = span > 18, m = new Map();
    for (const y of years) { const k = dec ? Math.floor(y / 10) * 10 : y; m.set(k, (m.get(k) || 0) + 1); }
    const ks = []; for (let k = Math.min(...m.keys()); k <= Math.max(...m.keys()); k += dec ? 10 : 1) ks.push(k);
    const top = Math.max(...m.values());
    vint = `<div class="vcols" style="--n:${ks.length}">${ks.map(k => `<div title="${dec ? k + 's' : k} : ${m.get(k) || 0}"><b>${m.get(k) || ''}</b><i style="height:${(m.get(k) || 0) / top * 100}%"></i><span>${dec ? k + 's' : String(k).slice(ks.length > 14 ? 2 : 0)}</span></div>`).join('')}</div>${none ? `<p class="muted sm">${none} sans millésime</p>` : ''}`;
  }
  // mouvements des 12 derniers mois
  const mo = []; const t0 = new Date(); for (let i = 11; i >= 0; i--) { const d = new Date(t0.getFullYear(), t0.getMonth() - i, 1); mo.push({ y: d.getFullYear(), m: d.getMonth(), add: 0, out: 0 }); }
  const slot = iso => { const d = new Date(iso); return isNaN(d) ? null : mo.find(x => x.y === d.getFullYear() && x.m === d.getMonth()); };
  for (const b of S.bottles) { const a = b.addedAt && slot(b.addedAt); if (a) a.add++; const o = b.status !== 'in' && b.drunkAt && slot(b.drunkAt); if (o) o.out++; }
  const mtop = Math.max(1, ...mo.map(x => Math.max(x.add, x.out)));
  const moves = `<div class="vcols mv" style="--n:12">${mo.map(x => `<div title="${MONTHS[x.m]} ${x.y} : ${x.add} ajoutée(s), ${x.out} bue(s)"><div class="pair"><i class="add" style="height:${x.add / mtop * 100}%"></i><i class="out" style="height:${x.out / mtop * 100}%"></i></div><span>${MONTHS[x.m].replace('.', '')}</span></div>`).join('')}</div>
    <p class="legend2"><span><i class="add"></i>Ajoutées</span><span><i class="out"></i>Bues</span></p>`;
  const racks = S.racks.map(r => { const c = list.filter(b => b.rack === r.id).length, cap_ = r.rows * r.cols; return `<li><span class="hl">${esc(r.name)}</span><span class="hb"><i style="width:${cap_ ? Math.max(c ? 3 : 0, c / cap_ * 100) : 0}%"></i></span><b>${c}<small>/${cap_}</small></b></li>`; }).join('');
  const FILL = [['appellation', 'Appellation'], ['region', 'Région'], ['grape', 'Cépages'], ['country', 'Pays'], ['alcohol', 'Alcool'], ['price', 'Prix'], ['pairings', 'Accords'], ['window', 'À boire'], ['tasting', 'Dégustation'], ['barcode', 'Code-barres']];
  const fill = FILL.map(([k, t]) => { const f = list.filter(b => String(b[k] ?? '').trim()).length; return [k, t, f, n ? Math.round(f / n * 100) : 0]; });
  const comp = `<ul class="hbars comp">${fill.map(([k, t, f, p]) => `<li data-go="miss" data-val="${k}" tabindex="0" role="button" title="Afficher les bouteilles sans ${t.toLowerCase()}"><span class="hl">${t}</span><span class="hb"><i class="${p < 50 ? 'low' : ''}" style="width:${Math.max(p ? 3 : 0, p)}%"></i></span><b>${p} %</b></li>`).join('')}</ul>`;
  const T0 = Math.min(DL.top, 8);
  const unkL = list.filter(b => maturity(b) === 'unk'), est = {}; for (const b of unkL) { const k = estClass(b); est[k] = (est[k] || 0) + 1; }
  const estHtml = unkL.length ? `<div class="matest"><p class="muted sm"><b>${unkL.length} sans période « à boire »</b> : estimation <b>indicative</b> d'après le millésime, la couleur et l'appellation. Elle n'est pas enregistrée dans les fiches et reste à confirmer.</p><ul class="legend">${['now', 'soon', 'wait', 'past', 'nov'].filter(k => est[k]).map(k => `<li data-go="est" data-val="${k}" tabindex="0" role="button" title="Afficher ces bouteilles dans le tableau"><span class="dot" style="background:${k === 'nov' ? '#8a8a8a' : MCOL[k]};opacity:.6"></span>≈ ${EST_LAB[k]}<b>${est[k]}</b></li>`).join('')}</ul></div>` : '';
  // maturité du stock
  const mat = {}; for (const b of list) { const k = maturity(b); mat[k] = (mat[k] || 0) + 1; }
  const MK = ['now', 'peak', 'soon', 'past', 'wait', 'unk'].filter(k => mat[k]);
  const matHtml = n ? `<div class="stack" role="img" aria-label="Maturité du stock">${MK.map(k => `<i style="flex:${mat[k]};background:${MCOL[k]}" title="${MAT[k]} : ${mat[k]}"></i>`).join('')}</div>
    <ul class="legend">${MK.map(k => `<li data-go="mat" data-val="${k}" tabindex="0" role="button" title="Afficher ces bouteilles dans le tableau"><span class="dot" style="background:${MCOL[k]}"></span>${MAT[k]}<b>${mat[k]}</b><small>${Math.round(mat[k] / n * 100)} %</small></li>`).join('')}</ul>${estHtml}` : '<p class="muted">Aucune bouteille.</p>';
  // fin de la fenêtre « à boire » (année) : lit les mêmes formulations que maturity()
  const winEnd = b => { const t = String(b.window || ''), ys = (t.match(/\b(19|20)\d{2}\b/g) || []).map(Number); if (!ys.length) return null; if (ys.length >= 2) return Math.max(...ys); if (/depuis|partir|apr[eè]s|d[eè]s/i.test(t) && !/avant|jusqu/i.test(t)) return null; return ys[0]; };
  const soonL = list.filter(b => { const h = winEnd(b); return h !== null && h >= yNow && h <= yNow + 1; }).sort((x, y) => winEnd(x) - winEnd(y) || String(x.name).localeCompare(String(y.name), 'fr'));
  const SOON_MAX = 40, soonLi = b => `<li data-id="${b.id}" tabindex="0" role="button"><span>${esc(b.name)} ${esc(b.vintage || '')}</span><small>jusqu'en ${winEnd(b)} · ${loc(b)}</small></li>`;
  window.__soon = { items: soonL.slice(0, SOON_MAX).map(soonLi), total: soonL.length, def: T0 };   // la carte « À boire avant fin… » ajuste le nombre de lignes à la hauteur des autres cartes (fitSoon)
  const soonHtml = soonL.length ? `<p class="muted sm">Fenêtre qui se ferme en ${yNow} ou ${yNow + 1} : <b>${soonL.length}</b> bouteille${soonL.length > 1 ? 's' : ''}.</p><ul class="latest soonList">${window.__soon.items.slice(0, T0).join('')}</ul><p class="soonBtn"><button type="button" class="btnlike" data-go="soon" tabindex="0">${soonL.length > T0 ? `Voir les ${soonL.length} dans le tableau` : 'Voir dans le tableau'}</button></p>` : `<p class="muted">Aucune bouteille dont la fenêtre se ferme en ${yNow} ou ${yNow + 1}.</p>`;
  // prix moyen
  const pv = priced.map(priceOf).sort((a, b) => a - b), avgP = pv.length ? value / pv.length : 0, medP = pv.length ? (pv.length % 2 ? pv[(pv.length - 1) / 2] : (pv[pv.length / 2 - 1] + pv[pv.length / 2]) / 2) : 0;
  // cépages : une fiche « Merlot, Cabernet franc » compte pour chacun des deux
  const gm = new Map(); for (const b of list) for (const g of String(b.grape || '').split(/\s*(?:,|;|\/|\+|&|\bet\b)\s*/i).map(x => x.replace(/^\d+\s*%\s*/, '').trim()).filter(Boolean)) { const k = g.toLowerCase(); const o = gm.get(k) || { lab: g, v: 0 }; o.v++; gm.set(k, o); }
  const grapes = [...gm.values()].sort((x, y) => y.v - x.v);
  const latest = [...list].sort((x, y) => (Date.parse(y.addedAt) || 0) - (Date.parse(x.addedAt) || 0)).slice(0, 5);
  const kpi = (cls, label, big, sub, go) => `<div class="kpi ${cls}" ${go ? `data-go="${go}" tabindex="0" role="button"` : ''}><span class="kl">${label}</span><strong>${big}</strong><span class="ks">${sub}</span></div>`;
  const alertK = (cls, big, label, sub, go) => `<div class="alert ${cls}" ${go ? `data-go="${go}" tabindex="0" role="button"` : ''}><svg class="ico" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${cls === 'ok' ? '<path d="M5 12.5l4.5 4.5L19 7.5"/>' : '<path d="M12 4l9 16H3z"/><path d="M12 10v4"/><path d="M12 17.5v.1"/>'}</svg><span class="at"><b>${big}</b> ${label}${sub ? `<small>${sub}</small>` : ''}</span>${go ? '<u>Afficher</u>' : ''}</div>`;
  const T = DL.top, KP = {
    main: kpi('main', 'Bouteilles en cave', n, `${gone ? gone + ' déjà bue' + (gone > 1 ? 's' : '') + ' · ' : ''}${S.racks.length} casier${S.racks.length > 1 ? 's' : ''}`),
    inc: !n ? '' : inc.length ? alertK('warn', inc.length, inc.length > 1 ? 'fiches incomplètes' : 'fiche incomplète', `${pctInc} % de la cave${miss.length ? ' · manque : ' + miss.slice(0, 3).map(([k, v]) => `${INC_LAB[k]} (${v})`).join(', ') : ''}`, 'incomplete') : alertK('ok', '', 'Toutes les fiches sont complètes', '', ''),
    fill: kpi('', 'Remplissage', pctFill + ' %', `${n} / ${slots} emplacements<span class="meter"><i style="width:${pctFill}%"></i></span>`),
    value: kpi('', 'Valeur estimée', priced.length ? money(value) : '—', priced.length ? `${priced.length} bouteille${priced.length > 1 ? 's' : ''} avec un prix${n - priced.length ? ' · ' + (n - priced.length) + ' sans' : ''}` : 'Aucun prix renseigné'),
    drink: kpi(late ? 'warn' : '', 'À boire maintenant', now, late ? `${late} dépassée${late > 1 ? 's' : ''} (fenêtre passée)` : 'selon la fenêtre « à boire »'),
    unpl: list.some(unplaced) ? alertK('warn', list.filter(unplaced).length, list.filter(unplaced).length > 1 ? 'bouteilles non affectées' : 'bouteille non affectée', 'à ranger dans un casier', 'unplaced') : '',
    avgp: kpi('', 'Prix moyen par bouteille', pv.length ? money(avgP) : '—', pv.length ? `médiane ${money(medP)} · ${pv.length} prix connu${pv.length > 1 ? 's' : ''}` : 'Aucun prix renseigné'),
    recent: kpi('', 'Ajoutées en 30 jours', recent, (gone ? `${gone} bouteille${gone > 1 ? 's' : ''} bue${gone > 1 ? 's' : ''} au total` : 'Aucune bouteille bue pour l\'instant')),
  }, CARD = {
    clim: { t: 'Climat de la cave', w: 1, html: `${window.climHTML ? window.climHTML() : ''}`, id: 'climCard', raw: 1 },
    color: { t: 'Couleurs', w: 0, html: `${colorBar}` },
    vint: { t: 'Millésimes', w: 0, html: `${vint}` },
    comp: { t: 'Complétude des fiches', w: 0, html: `${comp}` },
    moves: { t: 'Mouvements sur 12 mois', w: 1, html: `${moves}` },
    france: { t: 'Carte de France', w: 1, html: `<div id="frMap"></div>` },
    region: { t: 'Régions', w: 0, html: `${n ? hbars(count(b => b.region).slice(0, T), 'region') : '<p class="muted">—</p>'}` },
    app: { t: 'Appellations', w: 0, html: `${n ? hbars(count(b => b.appellation).slice(0, T), 'appellation') : '<p class="muted">—</p>'}` },
    prod: { t: 'Domaines', w: 0, html: `${n ? hbars(count(b => b.producer).slice(0, T), 'producer') : '<p class="muted">—</p>'}` },
    country: { t: 'Pays', w: 0, html: `${n ? hbars(count(b => b.country).slice(0, T), 'country') : '<p class="muted">—</p>'}` },
    mat: { t: 'Maturité du stock', w: 0, html: matHtml },
    soon: { t: `À boire avant fin ${yNow + 1}`, w: 0, html: soonHtml },
    grape: { t: 'Cépages', w: 0, html: grapes.length ? hbars(grapes.slice(0, T).map(g => [g.lab, g.v]), 'grape') : '<p class="muted">—</p>' },
    racks: { t: 'Casiers', w: 0, html: `<ul class="hbars">${racks || '<li class="muted">Aucun casier</li>'}</ul>` },
    latest: { t: 'Derniers ajouts', w: 0, html: `${latest.length ? `<ul class="latest">${latest.map(b => `<li data-id="${b.id}" tabindex="0" role="button"><span>${esc(b.name)} ${esc(b.vintage || '')}</span><small>${esc(b.producer || '')}</small></li>`).join('')}</ul>` : '<p class="muted">—</p>'}` },
  };
  const ALERTS = ['inc', 'unpl'], vis = k => !DL.hide.has(k) && KP[k];
  const alertHtml = DL.kOrder.filter(k => ALERTS.includes(k) && vis(k)).map(k => KP[k]).join('');
  const heroHtml = DL.kOrder.includes('main') && vis('main') ? KP.main : '', rowHtml = DL.kOrder.filter(k => k !== 'main' && !ALERTS.includes(k) && vis(k)).map(k => KP[k]).join('');
  const kpHtml = heroHtml || rowHtml || alertHtml ? `${heroHtml || rowHtml ? `<div class="kpis${heroHtml && rowHtml ? ' withHero' : ''}">${heroHtml}${rowHtml ? `<div class="kpRow">${rowHtml}</div>` : ''}</div>` : ''}${alertHtml ? `<div class="alerts">${alertHtml}</div>` : ''}` : '';
  const cardHtml = DL.cOrder.filter(k => !DL.hide.has(k) && CARD[k]).map(k => { const c = CARD[k], w = k in DL.wide ? DL.wide[k] : !!c.w;
    return c.raw ? `<section class="dcard${w ? ' wide' : ''}" id="${c.id}">${c.html}</section>` : `<section class="dcard${w ? ' wide' : ''}" data-card="${k}"><h3>${c.t}</h3>${c.html}</section>`; }).join('');
  $('#dashView').innerHTML = `<div class="dash${DL.compact ? ' compact' : ''}" style="${DL.cols ? `--dcols:${DL.cols}` : ''}">
    ${kpHtml}
    ${cardHtml ? `<div class="dgrid${DL.cols ? ' fixed' : ''}">${cardHtml}</div>` : ''}
    ${!kpHtml && !cardHtml ? '<p class="notice">Tout est masqué : réglez le tableau de bord dans Configuration &gt; Tableau de bord.</p>' : ''}</div>`;
  if (window.franceMap && $('#frMap')) window.franceMap($('#frMap'), list);
  if (window.climRefresh) window.climRefresh();
  fitSoon(); setTimeout(fitSoon, 700); setTimeout(fitSoon, 2500);
}
/* La carte « À boire avant fin … » s'adapte en hauteur aux autres cartes de sa rangée : plus ou moins de lignes, le reste étant derrière « Voir les N dans le tableau ». */
function fitSoon() {
  const card = document.querySelector('.dgrid [data-card="soon"]'), W = window.__soon, grid = card && card.parentElement; if (!card || !W || !W.items.length) return;
  const ul = card.querySelector('.soonList'), btn = card.querySelector('.soonBtn button'); if (!ul || !btn) return;
  const top = card.getBoundingClientRect().top, row = [...grid.children].filter(c => c !== card && Math.abs(c.getBoundingClientRect().top - top) < 4);
  const paint = n => { ul.innerHTML = W.items.slice(0, n).join(''); btn.textContent = W.total > n ? `Voir les ${W.total} dans le tableau` : 'Voir dans le tableau'; };
  if (!row.length) { paint(Math.min(W.def, W.items.length)); return; }   // seule sur sa rangée : nombre par défaut
  const prev = grid.style.alignItems; grid.style.alignItems = 'start';      // hauteurs naturelles (sans étirement)
  const target = Math.max(...row.map(c => c.getBoundingClientRect().height)); let n = W.items.length; paint(n);
  while (n > 2 && card.getBoundingClientRect().height > target + 1) { n--; paint(n); }
  grid.style.alignItems = prev;
}
let __fitT; window.addEventListener('resize', () => { clearTimeout(__fitT); __fitT = setTimeout(fitSoon, 150); });

/* Estimation INDICATIVE d'une fenêtre « à boire » quand la fiche n'en a pas : d'après le millésime, la couleur et l'appellation.
   Jamais enregistrée dans les fiches ; sert seulement aux cartes du tableau de bord. Renvoie null sans millésime. */
const estNorm = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ');
function estWin(b) {
  const v = parseInt(String(b.vintage || '').match(/\b(19|20)\d{2}\b/), 10); if (!v) return null;
  const t = estNorm([b.appellation, b.name, b.region, b.grape].join(' ')), c = estNorm(b.color), has = re => re.test(t);
  let a, z, why;
  if (has(/sauternes|barsac|monbazillac|layon|quarts de chaume|bonnezeaux|jurancon|banyuls|maury|rivesaltes|porto|tokaji|vendanges tardives|grains nobles|muscat de (beaumes|rivesaltes|frontignan)/)) { a = 5; z = 30; why = 'vin doux / liquoreux'; }
  else if (/petill|effervesc|mousseux/.test(c) || has(/champagne|cremant|prosecco|cava|petillant|franciacorta/)) { if (has(/champagne/) && b.vintage) { a = 3; z = 12; why = 'champagne millésimé'; } else { a = 1; z = 4; why = 'effervescent'; } }
  else if (/ros/.test(c)) { a = 0; z = 2; why = 'rosé'; }
  else if (/blanc/.test(c)) { if (has(/chablis grand|chablis premier|meursault|puligny|chassagne|montrachet|corton charlemagne|hermitage|condrieu|savennieres|vouvray|arbois|chateau chalon|jura|alsace grand cru|pessac|graves/)) { a = 4; z = 18; why = 'blanc de garde'; } else if (has(/riesling|gewurz|pinot gris|tokay|sylvaner|alsace/)) { a = 2; z = 12; why = 'blanc d\'Alsace'; } else if (has(/chenin|sancerre|pouilly|saint veran|macon|bourgogne|rully|montagny|menetou/)) { a = 1; z = 7; why = 'blanc'; } else { a = 1; z = 6; why = 'blanc'; } }
  else if (has(/pauillac|margaux|saint julien|saint estephe|pomerol|saint emilion|grand cru|1er cru|premier cru|chateauneuf|hermitage|cote rotie|cornas|gigondas|bandol|cahors|madiran|barolo|barbaresco|brunello|corton|chambertin|romanee|pommard|volnay|nuits|pessac|graves|haut medoc|medoc/)) { a = 6; z = 25; why = 'rouge de garde'; }
  else if (has(/beaujolais|chinon|bourgueil|saumur|cotes du rhone|vacqueyras|languedoc|minervois|corbieres|fitou|pays d oc|igp|bordeaux|cotes de bergerac|buzet|fronton|gaillac|touraine|rioja|valpolicella|chianti|chateaumeillant/)) { a = 2; z = 10; why = 'rouge de consommation courante'; }
  else { a = 3; z = 14; why = 'rouge'; }
  return { lo: v + a, hi: v + z, why };
}
function estClass(b) {
  const w = estWin(b); if (!w) return 'nov'; const y = new Date().getFullYear();
  return y < w.lo ? 'wait' : y > w.hi ? 'past' : (w.hi - y <= 1 ? 'soon' : 'now');
}
const EST_LAB = { now: 'à boire', soon: 'à boire vite', wait: 'à attendre', past: 'fenêtre estimée dépassée : à goûter ou vérifier', nov: 'sans millésime : pas d\'estimation possible' };
/* Déclarer bues les bouteilles cochées : confirmation, sauvegarde automatique, puis statut « bue » (elles restent consultables avec « Inclure les bouteilles bues ») */
function drinkSelection() {
  const list = S.bottles.filter(b => selected.has(b.id) && b.status === 'in'); if (!list.length) return;
  const groups = new Map(); for (const b of list) { const k = [b.name, b.vintage, b.producer].join('|'); const g = groups.get(k) || { b, n: 0 }; g.n++; groups.set(k, g); }
  const rows = [...groups.values()], shown = rows.slice(0, 8), n = list.length;
  let d = $('#drinkDialog'); if (d) d.remove();
  d = document.createElement('dialog'); d.id = 'drinkDialog'; d.setAttribute('aria-labelledby', 'drinkTitle');
  d.innerHTML = `<form method="dialog"><h2 id="drinkTitle">Déclarer ${n} bouteille${n > 1 ? 's' : ''} comme bue${n > 1 ? 's' : ''} ?</h2>
    <ul class="dellist">${shown.map(g => `<li><b>${esc(g.b.name || '(sans nom)')}</b>${g.b.vintage ? ' ' + esc(g.b.vintage) : ''}${g.b.producer ? ' <span class="muted">· ' + esc(g.b.producer) + '</span>' : ''}${g.n > 1 ? ' <span class="muted">× ' + g.n + '</span>' : ''}</li>`).join('')}${rows.length > shown.length ? `<li class="muted">… et ${rows.length - shown.length} autre(s) vin(s)</li>` : ''}</ul>
    <p class="muted">Les bouteilles quittent leur emplacement et sont datées d'aujourd'hui. Elles restent consultables avec « Inclure les bouteilles bues ». Une sauvegarde automatique est faite avant.</p>
    <div class="actions"><button type="button" id="drGo" class="primary">Déclarer ${n > 1 ? 'les ' + n + ' bouteilles' : 'la bouteille'} bue${n > 1 ? 's' : ''}</button><button type="button" id="drNo" autofocus>Annuler</button></div></form>`;
  document.body.appendChild(d); d.showModal();
  const close = () => { d.close(); d.remove(); };
  d.addEventListener('cancel', () => setTimeout(() => d.remove(), 0));
  $('#drNo').onclick = close;
  $('#drGo').onclick = async () => {
    const go = $('#drGo'); go.disabled = true; go.textContent = 'Enregistrement…';
    try {
      await api('/api/snapshot', 'POST', { label: 'avant-bues-selection' });
      let ok = 0; for (const b of list) { await api('/api/bottles/' + b.id, 'PUT', { status: 'drunk' }); ok++; }
      selected.clear(); close(); hl.clear(); await load(); render(); toast(ok + ' bouteille' + (ok > 1 ? 's déclarées bues' : ' déclarée bue'));
    } catch (er) { go.disabled = false; go.textContent = 'Réessayer'; toast('Échec : ' + (er.message || er)); await load(); render(); }
  };
}
/* Suppression de la sélection : fenêtre de confirmation, sauvegarde automatique, puis envoi dans la benne à verre (récupérable) */
function deleteSelection() {
  const list = S.bottles.filter(b => selected.has(b.id)); if (!list.length) return;
  const groups = new Map(); for (const b of list) { const k = [b.name, b.vintage, b.producer].join('|'); const g = groups.get(k) || { b, n: 0 }; g.n++; groups.set(k, g); }
  const rows = [...groups.values()], shown = rows.slice(0, 8), n = list.length, big = n >= 10;
  let d = $('#delDialog'); if (d) d.remove();
  d = document.createElement('dialog'); d.id = 'delDialog'; d.setAttribute('aria-labelledby', 'delTitle');
  d.innerHTML = `<form method="dialog" id="delForm"><h2 id="delTitle">Supprimer ${n} bouteille${n > 1 ? 's' : ''} ?</h2>
    <ul class="dellist">${shown.map(g => `<li><b>${esc(g.b.name || '(sans nom)')}</b>${g.b.vintage ? ' ' + esc(g.b.vintage) : ''}${g.b.producer ? ' <span class="muted">· ' + esc(g.b.producer) + '</span>' : ''}${g.n > 1 ? ' <span class="muted">× ' + g.n + '</span>' : ''}</li>`).join('')}${rows.length > shown.length ? `<li class="muted">… et ${rows.length - shown.length} autre${rows.length - shown.length > 1 ? 's' : ''} vin${rows.length - shown.length > 1 ? 's' : ''}</li>` : ''}</ul>
    <p class="muted">Les fiches sont envoyées dans la <b>benne à verre</b> (Configuration) : vous pourrez les récupérer tant que vous ne l'avez pas vidée. Une sauvegarde automatique est faite avant.</p>
    ${big ? `<label class="delchk"><input type="checkbox" id="delOk"> Je confirme la suppression de ${n} bouteilles</label>` : ''}
    <div class="actions"><button type="button" id="delGo" class="danger" ${big ? 'disabled' : ''}>Supprimer ${n > 1 ? 'les ' + n + ' bouteilles' : 'la bouteille'}</button><button type="button" id="delNo" autofocus>Annuler</button></div></form>`;
  document.body.appendChild(d); d.showModal();
  const close = () => { d.close(); d.remove(); };
  d.addEventListener('cancel', () => setTimeout(() => d.remove(), 0));
  $('#delNo').onclick = close;
  if (big) $('#delOk').onchange = e => { $('#delGo').disabled = !e.target.checked; };
  $('#delGo').onclick = async () => {
    const go = $('#delGo'); go.disabled = true; go.textContent = 'Suppression…';
    try {
      await api('/api/snapshot', 'POST', { label: 'avant-suppression-selection' });
      let ok = 0; for (const b of list) { await api('/api/bottles/' + b.id, 'DELETE'); ok++; }
      selected.clear(); close(); hl.clear(); await load(); toast(ok + ' bouteille' + (ok > 1 ? 's envoyées' : ' envoyée') + ' dans la benne à verre');
    } catch (e) { go.disabled = false; go.textContent = 'Réessayer'; toast('Échec de la suppression : ' + (e.message || e)); }
  };
}
/* Affiche dans la vue tableau uniquement les fiches données, et les sélectionne (pour « Modifier la sélection ») */
window.openInTable = function (ids, label) {
  const bs = S.bottles.filter(b => ids.includes(b.id)); if (!bs.length) return false;
  filters = {}; onlyIncomplete = false; onlyUnplaced = false; missingSel = new Set(); missingAll = false; query = ''; hl.clear();
  const se = $('#search'); if (se) se.value = '';
  idFilter = { ids: new Set(bs.map(b => b.id)), label: label || 'Fiches sélectionnées' };
  if (bs.some(b => b.status !== 'in')) showDrunk = true;
  bs.forEach(b => openGroups.add(gkey(b)));
  selected = new Set(bs.filter(b => b.status === 'in').map(b => b.id));
  setView('table');
  return true;
};
function dashGo(el) {
  const go = el.dataset.go, val = el.dataset.val, id = el.dataset.id;
  if (id) { const b = S.bottles.find(x => x.id === id); if (b) { setView('racks'); showBottle(b); } return; }
  if (!go) return;
  if (go === 'est') { const ids = inCave().filter(b => maturity(b) === 'unk' && estClass(b) === val).map(b => b.id); openInTable(ids, 'estimation : ' + EST_LAB[val]); return; }
  if (go === 'mat' || go === 'soon') {
    const ids = inCave().filter(b => go === 'mat' ? maturity(b) === val : (() => { const t = String(b.window || ''), ys = (t.match(/\b(19|20)\d{2}\b/g) || []).map(Number); if (!ys.length || (ys.length < 2 && /depuis|partir|apr[eè]s|d[eè]s/i.test(t) && !/avant|jusqu/i.test(t))) return false; const h = Math.max(...ys), y = new Date().getFullYear(); return h >= y && h <= y + 1; })()).map(b => b.id);
    openInTable(ids, go === 'mat' ? MAT[val] : 'fenêtre « à boire » qui se ferme bientôt'); return;
  }
  filters = {}; onlyIncomplete = false; onlyUnplaced = false; missingSel = new Set(); missingAll = false; idFilter = null;
  if (go === 'incomplete') onlyIncomplete = true;
  else if (go === 'unplaced') onlyUnplaced = true;
  else if (go === 'miss') missingSel = new Set([val]);
  else { if (!visCols.has(go)) { visCols.add(go); saveCols(); } filters[go] = { t: val }; }
  setView('table');
}
$('#dashView').addEventListener('click', e => { const el = e.target.closest('[data-go],[data-id]'); if (el) dashGo(el); });
$('#dashView').addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-go],[data-id]')) { e.preventDefault(); dashGo(e.target); } });
