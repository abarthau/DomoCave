/* © 2026 Aymeric Barthaux-Pavlin. Licence AGPL-3.0. */
/* ---------- Climat de la cave (Jeedom) : carte du tableau de bord + courbes ---------- */
(function () {
  let data = null, ctl = null, days = 7, fetched = 0, busy = false, ctlBusy = false, ctlMsg = '';
  try { days = +localStorage.getItem('climDays') || 7; } catch {}
  const RANGES = [[1, '24 h'], [7, '7 jours'], [30, '30 jours'], [365, '1 an']];
  const fmtD = (t, long) => new Date(t).toLocaleString((window.LOCALE || 'fr-FR'), days <= 1 && !long ? { hour: '2-digit', minute: '2-digit' } : days <= 30 && !long ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: '2-digit', ...(long ? { hour: '2-digit', minute: '2-digit' } : {}) });
  const num = (v, d = 1) => v === null || v === undefined ? '—' : Number(v).toLocaleString((window.LOCALE || 'fr-FR'), { maximumFractionDigits: d });

  function chart(series, idx, lo, hi, color, unit) {
    const pts = series.filter(p => p[idx] !== null); if (pts.length < 2) return '<p class="muted"><small>Pas encore assez de mesures pour tracer une courbe.</small></p>';
    const W = 600, H = 130, L = 40, R = 8, T = 8, B = 20, t0 = pts[0][0], t1 = pts[pts.length - 1][0];
    const vals = pts.map(p => p[idx]); let vmin = Math.min(lo, ...vals), vmax = Math.max(hi, ...vals); const pad = (vmax - vmin) * .12 || 1; vmin -= pad; vmax += pad;
    const x = t => L + (t - t0) / ((t1 - t0) || 1) * (W - L - R), y = v => T + (1 - (v - vmin) / (vmax - vmin)) * (H - T - B);
    const path = pts.map((p, i) => (i ? 'L' : 'M') + x(p[0]).toFixed(1) + ' ' + y(p[idx]).toFixed(1)).join('');
    const seps = (() => {   // séparation des jours (des mois sur 1 an) : bandes alternées très légères + trait fin à minuit
      const mo = days > 90, out = [], d = new Date(t0); d.setHours(0, 0, 0, 0); if (mo) d.setDate(1); let b = 0, g = '';
      const nx = c => { const n = new Date(c); if (mo) n.setMonth(n.getMonth() + 1); else n.setDate(n.getDate() + 1); return n.getTime(); };
      for (let c = d.getTime(); c < t1 && b < 400; c = nx(c), b++) {
        const a0 = Math.max(c, t0), a1 = Math.min(nx(c), t1), xa = x(a0), xb = x(a1); if (xb - xa < 0.5) continue;
        if (b % 2) g += `<rect x="${xa.toFixed(1)}" y="${T}" width="${(xb - xa).toFixed(1)}" height="${H - T - B}" fill="currentColor" opacity=".06"/>`;
        if (c > t0) g += `<line x1="${xa.toFixed(1)}" x2="${xa.toFixed(1)}" y1="${T}" y2="${H - B}" stroke="currentColor" stroke-width="1" opacity=".28" stroke-dasharray="2 3"/>`;
        if (days <= 7 && xb - xa > 34) g += `<text x="${((xa + xb) / 2).toFixed(1)}" y="${T + 10}" class="ax" text-anchor="middle" opacity=".75">${new Date(a0).toLocaleDateString((window.LOCALE || 'fr-FR'), { weekday: 'short' })}</text>`;
      }
      return g;
    })();
    const lastP = pts[pts.length - 1], mn = Math.min(...vals), mx = Math.max(...vals);
    return `<div class="climbox" data-ci="${idx}" data-unit="${unit}" data-lo="${lo}" data-hi="${hi}" data-color="${color}"><svg viewBox="0 0 ${W} ${H}" class="climsvg" tabindex="0" role="img" aria-label="Courbe ${unit} : de ${num(mn)} à ${num(mx)} ${unit}. Cliquez sur la courbe pour lire une valeur ; flèches gauche et droite pour parcourir.">
      <rect x="${L}" y="${y(hi).toFixed(1)}" width="${W - L - R}" height="${Math.max(1, y(lo) - y(hi)).toFixed(1)}" class="band"/>
      <text x="${L - 6}" y="${y(hi) + 4}" class="ax" text-anchor="end">${num(hi, 0)}</text><text x="${L - 6}" y="${y(lo) + 4}" class="ax" text-anchor="end">${num(lo, 0)}</text>
      ${seps}
      <path d="${path}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
      <circle cx="${x(lastP[0]).toFixed(1)}" cy="${y(lastP[idx]).toFixed(1)}" r="4" fill="${color}"/>
      <text x="${L}" y="${H - 4}" class="ax">${fmtD(t0)}</text><text x="${W - R}" y="${H - 4}" class="ax" text-anchor="end">${fmtD(t1)}</text></svg><div class="climread muted" aria-live="polite"><small>Cliquez sur la courbe pour lire la valeur d'un point.</small></div></div>`;
  }
  const state = (v, lo, hi) => v === null || v === undefined ? '' : v < lo ? 'low' : v > hi ? 'high' : 'ok';
  const tile = (label, v, unit, lo, hi, st, d) => {
    const s = state(v, lo, hi), msg = s === 'ok' ? `dans la plage ${num(lo, 0)}–${num(hi, 0)} ${unit}` : s === 'low' ? `trop bas (plage ${num(lo, 0)}–${num(hi, 0)} ${unit})` : s === 'high' ? `trop haut (plage ${num(lo, 0)}–${num(hi, 0)} ${unit})` : '';
    return `<div class="clim ${s}"><span class="kl">${label}</span><strong>${num(v, d)}<small> ${unit}</small></strong><span class="ks">${msg}${st ? ` · min ${num(st.min, d)} · moy. ${num(st.avg, d)} · max ${num(st.max, d)}` : ''}</span></div>`;
  };

  const MODES = { off: 'Arrêt', cool: 'Froid', heat: 'Chauffage', auto: 'Auto', heat_cool: 'Chaud / froid', dry: 'Déshumidifier', fan_only: 'Ventilation', on: 'Marche' };
  const ctlHTML = () => {
    if (!ctl || !(ctl.light.available || ctl.hvac.available)) return '';
    const dis = ctlBusy ? ' disabled' : '', L = ctl.light, H = ctl.hvac, err = ctl.errors && ctl.errors.length ? ctl.errors.join(' · ') : '';
    const light = L.available ? `<div class="ctlbox"><span class="kl">Éclairage</span><strong>${L.state === 'on' ? 'Allumé' : L.state === 'off' ? 'Éteint' : '—'}</strong>
        <span class="ctlbtn"><button type="button" data-ctl-light="on"${dis}>Allumer</button>${L.canOff ? `<button type="button" data-ctl-light="off"${dis}>Éteindre</button>` : ''}</span>${L.autoMin ? `<span class="ks">s'éteint seul après ${L.autoMin} min</span>` : ''}</div>` : '';
    const hvac = H.available ? `<div class="ctlbox"><span class="kl">Clim / chauffage</span><strong>${H.mode ? esc(MODES[H.mode] || H.mode) : '—'}${H.setpoint !== null && H.setpoint !== undefined ? `<small> · consigne ${num(H.setpoint)} °C</small>` : ''}</strong>
        ${H.canSetpoint ? `<span class="ctlbtn"><button type="button" data-ctl-sp="-"${dis} aria-label="Baisser la consigne">−</button><button type="button" data-ctl-sp="+"${dis} aria-label="Monter la consigne">+</button></span>` : ''}
        <span class="ctlbtn">${H.modes && H.modes.length ? H.modes.map(m => `<button type="button" data-ctl-mode="${esc(m)}" aria-pressed="${m === H.mode}"${dis}>${esc(MODES[m] || m)}</button>`).join('') : `${H.canOn ? `<button type="button" data-ctl-mode="on"${dis}>Marche</button>` : ''}${H.canOff ? `<button type="button" data-ctl-mode="off"${dis}>Arrêt</button>` : ''}`}</span>
        ${H.current !== null && H.current !== undefined ? `<span class="ks">température mesurée par l'appareil : ${num(H.current)} °C</span>` : ''}</div>` : '';
    return `<div class="climctl" role="group" aria-label="Commandes de la cave">${light}${hvac}</div>${ctlMsg || err ? `<p class="muted" role="status"><small><b class="warnt">${esc(ctlMsg || err)}</b></small></p>` : ''}`;
  };
  window.climHTML = () => {
    const head = `<h3>Climat de la cave</h3>`;
    if (!data) return head + '<p class="muted">Chargement…</p>';
    if (!data.configured) return head + `<p class="muted">Reliez Jeedom ou Home Assistant pour suivre la température et l'hygrométrie de la cave, et piloter la lumière et la clim.</p>${ctlHTML()}<p><button type="button" data-clim-cfg>Configurer la domotique…</button></p>`;
    const l = data.last, th = data.th, age = l ? Date.now() - l.t : 0, stale = l && age > Math.max(60, data.intervalMin * 3) * 60e3;
    return `<div class="climhead">${head}<div class="climranges" role="group" aria-label="Période">${RANGES.map(([d, t]) => `<button type="button" data-clim-days="${d}" aria-pressed="${d === days}">${t}</button>`).join('')}</div></div>
      ${ctlHTML()}
      ${l ? `<div class="climtiles">${tile('Température', l.temp, '°C', th.tMin, th.tMax, data.stats.temp, 1)}${tile('Hygrométrie', l.hum, '%', th.hMin, th.hMax, data.stats.hum, 0)}</div>
        <p class="muted"><small>Dernière mesure : ${fmtD(l.t, true)}${stale ? ' — <b class="warnt">données anciennes</b>' : ''}${data.error ? ` — <b class="warnt">${esc(data.error)}</b>` : ''}</small></p>` : `<p class="muted">Aucune mesure enregistrée pour l'instant${data.error ? ' : ' + esc(data.error) : ''}. <button type="button" data-clim-cfg>Ouvrir la configuration</button></p>`}
      <div class="climcharts"><div><h4>Température (°C)</h4>${chart(data.series, 1, th.tMin, th.tMax, 'var(--wine)', '°C')}</div><div><h4>Hygrométrie (%)</h4>${chart(data.series, 2, th.hMin, th.hMax, 'var(--glass)', '%')}</div></div>`;
  };
  const paint = () => { const c = document.querySelector('#climCard'); if (c) c.innerHTML = window.climHTML(); };
  window.climRefresh = async (force) => {
    if (busy || (!force && data && Date.now() - fetched < 30000)) { paint(); return; }
    busy = true;
    try { data = await api('/api/climate?days=' + days); fetched = Date.now(); } catch { data = data || { configured: false }; }
    try { ctl = await api('/api/cave/control'); } catch { ctl = ctl || null; }
    busy = false; paint();
  };

  /* lecture d'une valeur : clic (ou survol à la souris, ou glissé au doigt) sur la courbe → point le plus proche, repère + valeur et date exactes */
  const GEO = { W: 600, H: 130, L: 40, R: 8, T: 8, B: 20 };
  const pick = (box, i) => {
    const idx = +box.dataset.ci, pts = data.series.filter(p => p[idx] !== null); if (!pts.length) return;
    i = Math.max(0, Math.min(pts.length - 1, i)); const p = pts[i], svg = box.querySelector('svg');
    const t0 = pts[0][0], t1 = pts[pts.length - 1][0], lo = +box.dataset.lo, hi = +box.dataset.hi, vals = pts.map(q => q[idx]);
    let vmin = Math.min(lo, ...vals), vmax = Math.max(hi, ...vals); const pad = (vmax - vmin) * .12 || 1; vmin -= pad; vmax += pad;
    const x = GEO.L + (p[0] - t0) / ((t1 - t0) || 1) * (GEO.W - GEO.L - GEO.R), y = GEO.T + (1 - (p[idx] - vmin) / (vmax - vmin)) * (GEO.H - GEO.T - GEO.B);
    const old = svg.querySelector('.climsel'); if (old) old.remove();
    svg.insertAdjacentHTML('beforeend', `<g class="climsel"><line x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="${GEO.T}" y2="${GEO.H - GEO.B}"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5.5" fill="${box.dataset.color}"/></g>`);
    box.dataset.pi = i; const u = box.dataset.unit, st = state(p[idx], lo, hi);
    box.querySelector('.climread').innerHTML = `<b class="clr ${st}">${num(p[idx], u === '%' ? 0 : 1)} ${u}</b> <span>le ${fmtD(p[0], true)}</span>${st === 'low' ? ' <span class="warnt">· sous la plage</span>' : st === 'high' ? ' <span class="warnt">· au-dessus de la plage</span>' : ''}`;
  };
  const nearest = (box, ev) => {
    const idx = +box.dataset.ci, pts = data.series.filter(p => p[idx] !== null), svg = box.querySelector('svg'), r = svg.getBoundingClientRect();
    const vx = (ev.clientX - r.left) / r.width * GEO.W, t0 = pts[0][0], t1 = pts[pts.length - 1][0], t = t0 + (vx - GEO.L) / (GEO.W - GEO.L - GEO.R) * (t1 - t0);
    let best = 0, bd = Infinity; for (let i = 0; i < pts.length; i++) { const d = Math.abs(pts[i][0] - t); if (d < bd) { bd = d; best = i; } }
    return best;
  };
  const onPtr = e => { const box = e.target.closest && e.target.closest('.climbox'); if (!box || !data || (e.type === 'pointermove' && e.pointerType !== 'mouse' && !e.buttons)) return; pick(box, nearest(box, e)); };
  document.addEventListener('pointerdown', onPtr); document.addEventListener('pointermove', onPtr);
  document.addEventListener('keydown', e => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return; const box = e.target.closest && e.target.closest('.climbox'); if (!box || !data) return; e.preventDefault();
    const cur = box.dataset.pi === undefined ? (data.series.filter(p => p[+box.dataset.ci] !== null).length - 1) : +box.dataset.pi; pick(box, cur + (e.key === 'ArrowRight' ? 1 : -1));
  });
  const ctlDo = async (url, body) => {
    ctlBusy = true; ctlMsg = ''; paint();
    try { ctl = await api(url, 'POST', body); } catch (e) { ctlMsg = e.message; }
    ctlBusy = false; paint();
  };
  document.addEventListener('click', e => {
    const lb = e.target.closest('[data-ctl-light]'); if (lb) { ctlDo('/api/cave/light', { action: lb.dataset.ctlLight }); return; }
    const mb = e.target.closest('[data-ctl-mode]'); if (mb) { ctlDo('/api/cave/hvac', { mode: mb.dataset.ctlMode }); return; }
    const sb = e.target.closest('[data-ctl-sp]');
    if (sb && ctl && ctl.hvac) { const H = ctl.hvac, st = H.step || .5, cur = H.setpoint !== null && H.setpoint !== undefined ? H.setpoint : (H.current !== null && H.current !== undefined ? H.current : 12), nv = Math.min(H.max, Math.max(H.min, Math.round((cur + (sb.dataset.ctlSp === '+' ? st : -st)) / st) * st)); ctlDo('/api/cave/hvac', { setpoint: nv }); return; }
    const d = e.target.closest('[data-clim-days]'); if (d) { days = +d.dataset.climDays; try { localStorage.setItem('climDays', days); } catch {} window.climRefresh(true); return; }
    if (e.target.closest('[data-clim-cfg]')) { const b = document.querySelector('#cfgBtn'); if (b) { sessionStorage.setItem('cfgTab', 'clim'); b.click(); } }
  });
  setInterval(() => { if (!document.hidden && document.querySelector('#climCard')) window.climRefresh(true); }, 5 * 60e3);
})();
