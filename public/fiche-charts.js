/* Graphiques de la fiche d'un vin : évolution du prix (points réellement enregistrés) et de la maturité (déduite de la période « À boire »). */
(function () {
  const MC = { wait: '#4b88c9', now: '#2f9a55', peak: '#d4a82e', soon: '#e2792a', past: '#6b6b6b' };
  const ML = { wait: 'À attendre', now: 'À boire', peak: 'Apogée', soon: 'À boire vite', past: 'Dépassée' };
  const eur = n => (Math.round(n * 100) / 100).toLocaleString((window.LOCALE || 'fr-FR')) + ' €';
  const W = 300, pp = v => (typeof parsePrice === 'function' ? parsePrice(v) : 0);

  function maturityChart(b) {
    const t = String(b.window || ''), ys = (t.match(/\b(19|20)\d{2}\b/g) || []).map(Number), now = new Date().getFullYear();
    if (!ys.length) return `<p class="muted"><small>Maturité : période « À boire » non renseignée sur cette fiche.</small></p>`;
    const v = +b.vintage || 0, lo = Math.min(...ys), hi = Math.max(...ys);
    let a = Math.min(v > 1900 ? v : lo, lo, now), z = Math.max(hi, now);
    if (/depuis|partir|apr[eè]s|d[eè]s/i.test(t) && ys.length === 1) z = Math.max(now, lo) + 10;
    z += Math.max(2, Math.round((z - a) * 0.08)); if (z - a < 6) z = a + 6;
    const n = z - a + 1, cw = (W - 20) / n, H = 74;
    let rects = '';
    for (let y = a; y <= z; y++) { const k = (window.maturity ? window.maturity(b, y) : 'unk'); if (!MC[k]) continue; rects += `<rect x="${(10 + (y - a) * cw).toFixed(1)}" y="16" width="${(cw + 0.4).toFixed(1)}" height="26" fill="${MC[k]}"><title>${y} : ${ML[k]}</title></rect>`; }
    const step = n > 40 ? 10 : n > 20 ? 5 : n > 10 ? 2 : 1; let ticks = '';
    for (let y = Math.ceil(a / step) * step; y <= z; y += step) ticks += `<text x="${(10 + (y - a + 0.5) * cw).toFixed(1)}" y="56" text-anchor="middle" font-size="9" fill="var(--muted)">${y}</text>`;
    const tx = 10 + (now - a + 0.5) * cw, k0 = window.maturity ? window.maturity(b) : 'unk';
    const used = [...new Set(Array.from({ length: n }, (_, i) => window.maturity(b, a + i)))].filter(k => MC[k]);
    return `<div class="fchart"><h4>Évolution de la maturité</h4>
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Maturité année par année, aujourd'hui : ${ML[k0] || 'inconnue'}">${rects}
        <line x1="${tx.toFixed(1)}" x2="${tx.toFixed(1)}" y1="10" y2="48" stroke="var(--ink)" stroke-width="2"/><text x="${tx.toFixed(1)}" y="8" text-anchor="middle" font-size="9" font-weight="700" fill="var(--ink)">${now}</text>${ticks}</svg>
      <p class="fleg">${used.map(k => `<span><i style="background:${MC[k]}"></i>${ML[k]}</span>`).join('')}</p>
      <p class="muted"><small>Déduit de la période « ${esc(t)} » : aujourd'hui, ${(ML[k0] || '').toLowerCase()}.</small></p></div>`;
  }

  function priceChart(b) {
    let h = Array.isArray(b.priceHist) ? b.priceHist.filter(x => x && x.p > 0 && !isNaN(new Date(x.d))) : [];
    if (!h.length) { const p = pp(b.price); if (p > 0) h = [{ d: String(b.addedAt || '').slice(0, 10) || new Date().toISOString().slice(0, 10), p }]; }
    const lo = pp(b.priceMin), hi = pp(b.priceMax);
    if (!h.length) return `<p class="muted"><small>Prix : aucun prix renseigné sur cette fiche.</small></p>`;
    const fd = d => new Date(d).toLocaleDateString((window.LOCALE || 'fr-FR'), { day: 'numeric', month: 'short', year: 'numeric' });
    if (h.length === 1) return `<div class="fchart"><h4>Évolution du prix</h4><p class="fone"><b>${eur(h[0].p)}</b> <small>relevé le ${fd(h[0].d)}</small></p>${lo || hi ? `<p class="muted"><small>Fourchette connue : ${lo ? eur(lo) : '…'} – ${hi ? eur(hi) : '…'}</small></p>` : ''}<p class="muted"><small>La courbe apparaîtra au prochain changement de prix.</small></p></div>`;
    const t0 = +new Date(h[0].d), t1 = +new Date(h[h.length - 1].d) || t0 + 1, ps = h.map(x => x.p), mn = Math.min(...ps), mx = Math.max(...ps), pad = (mx - mn || mx) * 0.2;
    const y0 = mn - pad, y1 = mx + pad, H = 110, X = x => 14 + (t1 > t0 ? (+new Date(x.d) - t0) / (t1 - t0) : h.indexOf(x) / (h.length - 1)) * (W - 28), Y = p => 14 + (1 - (p - y0) / (y1 - y0)) * (H - 40);
    const pts = h.map(x => `${X(x).toFixed(1)},${Y(x.p).toFixed(1)}`).join(' ');
    const dots = h.map((x, i) => `<circle cx="${X(x).toFixed(1)}" cy="${Y(x.p).toFixed(1)}" r="3.5" fill="var(--wine)"><title>${fd(x.d)} : ${eur(x.p)}</title></circle>${i === 0 || i === h.length - 1 ? `<text x="${Math.min(W - 4, Math.max(4, X(x))).toFixed(1)}" y="${(Y(x.p) - 8).toFixed(1)}" text-anchor="${i ? 'end' : 'start'}" font-size="10" font-weight="700" fill="var(--ink)">${eur(x.p)}</text>` : ''}`).join('');
    const d = ((h[h.length - 1].p - h[0].p) / h[0].p * 100);
    return `<div class="fchart"><h4>Évolution du prix</h4>
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Prix de ${eur(h[0].p)} à ${eur(h[h.length - 1].p)}"><line x1="14" x2="${W - 14}" y1="${H - 24}" y2="${H - 24}" stroke="var(--line)"/>
        <polyline points="${pts}" fill="none" stroke="var(--wine)" stroke-width="2"/>${dots}
        <text x="14" y="${H - 8}" font-size="9" fill="var(--muted)">${fd(h[0].d)}</text><text x="${W - 14}" y="${H - 8}" text-anchor="end" font-size="9" fill="var(--muted)">${fd(h[h.length - 1].d)}</text></svg>
      <p class="muted"><small>${h.length} relevés · ${d >= 0 ? '+' : ''}${d.toFixed(0)} % depuis le premier${lo || hi ? ` · fourchette connue ${lo ? eur(lo) : '…'} – ${hi ? eur(hi) : '…'}` : ''}</small></p></div>`;
  }

  /* ---------- utilitaires ---------- */
  const bottlesAll = () => (typeof S !== 'undefined' && S.bottles) || [];
  const inCaveL = () => bottlesAll().filter(x => x.status === 'in');
  const rate = v => { const m = String(v ?? '').match(/(\d+(?:[.,]\d+)?)\s*\/\s*(\d+)/); if (!m) return 0; const a = parseFloat(m[1].replace(',', '.')), d = +m[2]; return d > 0 && a >= 0 && a <= d ? a / d * 10 : 0; };
  const alc = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return n > 0 && n < 100 ? n : 0; };
  const nk = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const fd2 = d => { const x = new Date(d); return isNaN(x) ? '' : x.toLocaleDateString((window.LOCALE || 'fr-FR'), { day: 'numeric', month: 'long', year: 'numeric' }); };

  /* ---------- température de service ---------- */
  function tempChart(b) {
    const ns = (String(b.temp || '').match(/\d+(?:[.,]\d+)?/g) || []).map(x => parseFloat(x.replace(',', '.'))).filter(n => n >= 0 && n <= 30);
    if (!ns.length) return '';
    let lo = Math.min(ns[0], ns[1] ?? ns[0]), hi = Math.max(ns[0], ns[1] ?? ns[0]); if (lo === hi) { lo -= 0.5; hi += 0.5; }
    const A = 2, Z = 22, H = 56, X = t => 12 + (Math.min(Z, Math.max(A, t)) - A) / (Z - A) * (W - 24);
    let ticks = ''; for (let t = 4; t <= 20; t += 4) ticks += `<text x="${X(t).toFixed(1)}" y="50" text-anchor="middle" font-size="9" fill="var(--muted)">${t}°</text>`;
    const txt = ns.length > 1 ? `${ns[0]}–${ns[1]} °C` : `${ns[0]} °C`;
    return `<div class="fchart"><h4>Température de service</h4>
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Servir à ${txt}"><defs><linearGradient id="tg" x1="0" x2="1"><stop offset="0" stop-color="#4b88c9"/><stop offset=".5" stop-color="#d4a82e"/><stop offset="1" stop-color="#c0392b"/></linearGradient></defs>
        <rect x="12" y="18" width="${W - 24}" height="10" rx="5" fill="url(#tg)" opacity=".35"/>
        <rect x="${X(lo).toFixed(1)}" y="14" width="${Math.max(6, X(hi) - X(lo)).toFixed(1)}" height="18" rx="5" fill="url(#tg)" stroke="var(--ink)" stroke-width="1.5"/>
        <text x="${((X(lo) + X(hi)) / 2).toFixed(1)}" y="10" text-anchor="middle" font-size="10" font-weight="700" fill="var(--ink)">${txt}</text>${ticks}</svg></div>`;
  }

  /* ---------- position dans la cave ---------- */
  function rankChart(b) {
    const list = inCaveL().filter(x => x.id !== b.id), M = [
      ['Prix', v => pp(v.price), 'plus cher que', pp(b.price), n => eur(n)],
      ['Alcool', v => alc(v.alcohol), 'plus alcoolisé que', alc(b.alcohol), n => String(n).replace('.', ',') + ' %'],
      ['Ma note', v => rate(v.rating), 'mieux noté que', rate(b.rating), n => String(Math.round(n * 10) / 10).replace('.', ',') + '/10']];
    const rows = M.map(([lab, f, verb, val, fmt]) => {
      if (!(val > 0)) return ''; const vs = list.map(f).filter(n => n > 0); if (vs.length < 5) return '';
      const pct = Math.round(vs.filter(n => n < val).length / vs.length * 100);
      return `<li><span class="fr-l">${lab} <b>${fmt(val)}</b></span><span class="fr-bar" title="${pct} %"><i style="left:${Math.min(98, Math.max(2, pct))}%"></i></span><small>${verb} ${pct} % des ${vs.length} autres bouteilles renseignées</small></li>`;
    }).join('');
    return rows ? `<div class="fchart"><h4>Position dans la cave</h4><ul class="frank">${rows}</ul></div>` : '';
  }

  /* ---------- stock et consommation ---------- */
  function stockChart(b) {
    const k = [nk(b.name), nk(b.producer), nk(b.vintage)].join('|'), same = bottlesAll().filter(x => [nk(x.name), nk(x.producer), nk(x.vintage)].join('|') === k);
    const inn = same.filter(x => x.status === 'in').length, dr = same.filter(x => x.status === 'drunk');
    if (same.length < 2) return '';
    const cap = 24, icon = on => `<svg viewBox="0 0 10 28" width="9" height="25" aria-hidden="true"><path d="M4 1h2v6c0 2 2 3 2 6v13a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V13c0-3 2-4 2-6z" fill="${on ? 'var(--wine)' : 'none'}" stroke="var(--wine)" stroke-width="1.2"/></svg>`;
    const shown = [...Array(inn).fill(1), ...Array(dr.length).fill(0)].slice(0, cap);
    const dates = dr.map(x => x.drunkAt).filter(Boolean).sort(), adds = same.map(x => x.addedAt).filter(Boolean).sort();
    return `<div class="fchart"><h4>Stock et consommation</h4><div class="fbot">${shown.map(icon).join('')}${same.length > cap ? `<small>+${same.length - cap}</small>` : ''}</div>
      <p class="muted"><small><b>${inn}</b> en cave · <b>${dr.length}</b> bue${dr.length > 1 ? 's' : ''} (bouteilles pleines = en cave, vides = bues)${dates.length ? ` · dernière bue le ${fd2(dates[dates.length - 1])}` : ''}${adds.length ? ` · première entrée le ${fd2(adds[0])}` : ''}</small></p></div>`;
  }

  /* ---------- carte ---------- */
  function mapChart(b) { const m = typeof window.franceMini === 'function' ? window.franceMini(b) : ''; return m ? `<div class="fchart"><h4>Origine</h4>${m}</div>` : ''; }

  /* ---------- note ---------- */
  function ratingChart(b) {
    const r = rate(b.rating); if (!(r > 0)) return '';
    const all = inCaveL().map(x => rate(x.rating)).filter(n => n > 0), avg = all.length >= 3 ? all.reduce((a, c) => a + c, 0) / all.length : 0;
    let pips = ''; for (let i = 0; i < 10; i++) { const f = Math.min(1, Math.max(0, r - i)); pips += `<rect x="${i * 28 + 1}" y="2" width="24" height="12" rx="3" fill="var(--line)"/><rect x="${i * 28 + 1}" y="2" width="${(24 * f).toFixed(1)}" height="12" rx="3" fill="var(--wine)"/>`; }
    const f1 = n => String(Math.round(n * 10) / 10).replace('.', ',');
    return `<div class="fchart"><h4>Ma note</h4><svg viewBox="0 0 280 16" role="img" aria-label="Note ${f1(r)} sur 10">${pips}</svg>
      <p class="muted"><small><b>${f1(r)}/10</b>${avg ? ` · moyenne de vos notes : ${f1(avg)}/10 (${all.length} bouteilles)` : ''}</small></p></div>`;
  }

  /* ---------- accords ---------- */
  const PE = { 'Fromage': '🧀', 'Viande rouge': '🥩', 'Viande': '🍖', 'Volaille': '🍗', 'Plat en sauce': '🍲', 'Poisson': '🐟', 'Fruits de mer': '🦪', 'Dessert': '🍰', 'Apéritif': '🥨', 'Pâtes et pizza': '🍝', 'Légumes': '🥗', 'Cuisine épicée': '🌶️', 'Gibier': '🦌', 'Foie gras': '🦆' };
  function pairChart(b) {
    const f = window.Pairing && b.pairings ? window.Pairing.families([b.pairings]) : []; if (!f.length) return '';
    return `<div class="fchart"><h4>Accords mets-vins</h4><p class="fpair">${f.map(x => `<span><b aria-hidden="true">${PE[x] || '🍽️'}</b>${esc(x)}</span>`).join('')}</p></div>`;
  }

  const MODS = { price: ['Évolution du prix', priceChart], mat: ['Évolution de la maturité', maturityChart], temp: ['Température de service', tempChart], stock: ['Stock et consommation', stockChart], rank: ['Position dans la cave', rankChart], map: ['Origine sur la carte de France', mapChart], rating: ['Ma note', ratingChart], pair: ['Accords mets-vins (pictogrammes)', pairChart] };
  const KEYS = Object.keys(MODS);
  const read = () => { try { return (JSON.parse(localStorage.getItem('caveCfg') || '{}') || {}).fiche || {}; } catch { return {}; } };
  const write = f => { try { const c = JSON.parse(localStorage.getItem('caveCfg') || '{}') || {}; c.fiche = f; localStorage.setItem('caveCfg', JSON.stringify(c)); } catch {} };
  const cfg = () => { const d = read(), o = Array.isArray(d.order) ? d.order.filter(k => KEYS.includes(k)) : []; return { order: o.concat(KEYS.filter(k => !o.includes(k))), hide: new Set(Array.isArray(d.hide) ? d.hide.filter(k => KEYS.includes(k)) : []) }; };
  window.ficheCharts = b => { const c = cfg(); return c.order.filter(k => !c.hide.has(k)).map(k => { try { return MODS[k][1](b); } catch { return ''; } }).join(''); };

  /* ---------- Configuration > Fiche du vin ---------- */
  window.ficheCfgLoad = function () {
    const host = document.querySelector('#ficheCfgBox'); if (!host) return;
    const c = cfg(), save = () => write({ order: c.order, hide: [...c.hide] });
    host.innerHTML = `<p class="muted">Choisissez les graphiques et illustrations affichés dans la fiche d'un vin, et leur ordre. Réglage propre à cet appareil ; il s'applique à la prochaine ouverture d'une fiche. Un graphique sans donnée pour un vin n'apparaît pas.</p>
      <fieldset class="aibox"><legend>Éléments de la fiche</legend><ul class="dclist">${c.order.map((k, i) => `<li class="dcrow" data-k="${k}"><label class="dcv"><input type="checkbox" data-act="vis"${c.hide.has(k) ? '' : ' checked'}> ${MODS[k][0]}</label><span></span>
        <span class="dcmv"><button type="button" data-act="up" aria-label="Monter"${i === 0 ? ' disabled' : ''}>▲</button><button type="button" data-act="dn" aria-label="Descendre"${i === c.order.length - 1 ? ' disabled' : ''}>▼</button></span></li>`).join('')}</ul></fieldset>
      <p><button type="button" id="fcReset">Rétablir par défaut</button></p>`;
    host.onclick = e => {
      const bt = e.target.closest('button[data-act]'); if (!bt) return; const k = bt.closest('.dcrow').dataset.k, i = c.order.indexOf(k), j = i + (bt.dataset.act === 'up' ? -1 : 1);
      if (j < 0 || j >= c.order.length) return; [c.order[i], c.order[j]] = [c.order[j], c.order[i]]; save(); window.ficheCfgLoad();
      const nb = host.querySelector(`.dcrow[data-k="${k}"] button[data-act="${bt.dataset.act}"]`); if (nb && !nb.disabled) nb.focus();
    };
    host.onchange = e => { const t = e.target, li = t.closest('.dcrow'); if (li && t.dataset.act === 'vis') { t.checked ? c.hide.delete(li.dataset.k) : c.hide.add(li.dataset.k); save(); } };
    document.querySelector('#fcReset').onclick = () => { write({}); window.ficheCfgLoad(); if (typeof toast === 'function') toast('Fiche rétablie par défaut'); };
  };
})();
