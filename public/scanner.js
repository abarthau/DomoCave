/* © 2026 Aymeric Barthaux-Pavlin. Licence AGPL-3.0. */
/* Lecteur EAN-13 intégré, sans dépendance.
   Principe : on lit l'image le long de nombreuses lignes (plusieurs angles, horizontal et vertical),
   on repère les bords des barres avec une précision inférieure au pixel, puis on décode les largeurs
   (garde / 6 chiffres / garde centrale / 6 chiffres / garde) et on vérifie la clé de contrôle. */
(function (root) {
  const L = ['3211', '2221', '2122', '1411', '1132', '1231', '1114', '1312', '1213', '3112'].map(s => s.split('').map(Number));
  const G = L.map(a => a.slice().reverse());
  const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
  const DIGIT_MAX_ERR = 0.8;

  const E = p => [p[0] + p[1], p[1] + p[2], p[2] + p[3]];
  const LE = L.map(E), GE = G.map(E);
  const W_WEIGHT = 0.35;

  /* pos = positions des bords, b = premier bord du chiffre (4 éléments = bords b..b+4), u = taille d'un module */
  function matchDigit(pos, b, sets, u) {
    const w0 = (pos[b + 1] - pos[b]) / u, w1 = (pos[b + 2] - pos[b + 1]) / u, w2 = (pos[b + 3] - pos[b + 2]) / u, w3 = (pos[b + 4] - pos[b + 3]) / u;
    const e1 = (pos[b + 2] - pos[b]) / u, e2 = (pos[b + 3] - pos[b + 1]) / u, e3 = (pos[b + 4] - pos[b + 2]) / u;
    const tot = (pos[b + 4] - pos[b]) / u;
    if (tot < 5.2 || tot > 8.8) return null;
    let best = null;
    for (let si = 0; si < sets.length; si++) {
      const P = sets[si] === L ? L : G, PE = sets[si] === L ? LE : GE;
      for (let d = 0; d < 10; d++) {
        const p = P[d], q = PE[d];
        const ee = (e1 - q[0]) ** 2 + (e2 - q[1]) ** 2 + (e3 - q[2]) ** 2;
        const ww = (w0 - p[0]) ** 2 + (w1 - p[1]) ** 2 + (w2 - p[2]) ** 2 + (w3 - p[3]) ** 2;
        const err = ee / 3 + W_WEIGHT * ww / 4 * 3;
        if (!best || err < best.err) best = { err, digit: d, kind: sets[si] === L ? 'L' : 'G' };
      }
    }
    return best && best.err < DIGIT_MAX_ERR ? best : null;
  }

  function checksumOK(d) {
    let s = 0;
    for (let i = 0; i < 12; i++) s += d[i] * (i % 2 ? 3 : 1);
    return (10 - (s % 10)) % 10 === d[12];
  }

  /* i = indice du premier bord (descendant : entrée dans la 1re barre de la garde de départ) */
  function decodeAt(pos, i) {
    if (i + 59 >= pos.length) return null;
    const unit = (pos[i + 58] - pos[i]) / 94;            // distance entre deux bords de même sens
    if (unit < 0.8) return null;
    for (const a of [0, 1, 2, 27, 28, 29, 30, 31, 56, 57, 58]) { const r = (pos[i + a + 1] - pos[i + a]) / unit; if (r < 0.35 || r > 2.2) return null; }
    let kinds = '', digits = [], errSum = 0;
    for (let k = 0; k < 6; k++) {
      const m = matchDigit(pos, i + 3 + k * 4, [L, G], unit);
      if (!m) return null;
      kinds += m.kind; digits.push(m.digit); errSum += m.err;
    }
    const first = PARITY.indexOf(kinds);
    if (first < 0) return null;
    const right = [];
    for (let k = 0; k < 6; k++) {
      const m = matchDigit(pos, i + 32 + k * 4, [L], unit);
      if (!m) return null;
      right.push(m.digit); errSum += m.err;
    }
    const all = [first, ...digits, ...right];
    return checksumOK(all) ? { code: all.join(''), err: errSum / 12 } : null;
  }

  /* profil 1D -> liste des bords (position sous-pixel, polarité) */
  function findEdges(p, passes) {
    const n = p.length;
    let s = p;
    for (let pass = 0; pass < passes; pass++) {
      const dst = new Float32Array(n);
      dst[0] = s[0]; dst[n - 1] = s[n - 1];
      for (let i = 1; i < n - 1; i++) dst[i] = (s[i - 1] + 2 * s[i] + s[i + 1]) / 4;
      s = dst;
    }
    let mn = 255, mx = 0;
    for (let i = 0; i < n; i++) { if (s[i] < mn) mn = s[i]; if (s[i] > mx) mx = s[i]; }
    const range = mx - mn;
    if (range < 25) return null;
    const T = range * 0.06;
    const d = new Float32Array(n);
    for (let i = 1; i < n - 1; i++) d[i] = (s[i + 1] - s[i - 1]) / 2;
    const pos = [], pol = [], mag = [];
    for (let i = 2; i < n - 2; i++) {
      const v = d[i];
      let sign = 0;
      if (v > T && v >= d[i - 1] && v > d[i + 1]) sign = 1;
      else if (v < -T && v <= d[i - 1] && v < d[i + 1]) sign = -1;
      if (!sign) continue;
      const den = d[i - 1] - 2 * v + d[i + 1];
      const off = den ? 0.5 * (d[i - 1] - d[i + 1]) / den : 0;
      const e = i + Math.max(-0.5, Math.min(0.5, off)), m = Math.abs(v);
      const last = pos.length - 1;
      if (last >= 0 && pol[last] === sign) {          // deux bords de même sens : on garde le plus net
        if (m > mag[last]) { pos[last] = e; mag[last] = m; }
      } else { pos.push(e); pol.push(sign); mag.push(m); }
    }
    return pos.length >= 60 ? { pos, pol } : null;
  }

  function decodeProfile(p, passList) {
    for (const passes of passList || [1, 2]) {
      const r = decodeEdges(findEdges(p, passes));
      if (r) return r;
    }
    return null;
  }
  function decodeEdges(ed) {
    if (!ed) return null;
    const { pos, pol } = ed, n = pos.length;
    for (let i = 0; i + 59 < n; i++) {
      if (pol[i] !== -1) continue;
      const c = decodeAt(pos, i);
      if (c) return { code: c.code, err: c.err, a: pos[i], b: pos[i + 59] };
    }
    // sens inverse (code-barres à l'envers)
    const rp = new Array(n), rl = new Array(n);
    for (let k = 0; k < n; k++) { rp[k] = -pos[n - 1 - k]; rl[k] = -pol[n - 1 - k]; }
    for (let i = 0; i + 59 < n; i++) {
      if (rl[i] !== -1) continue;
      const c = decodeAt(rp, i);
      if (c) return { code: c.code, err: c.err, a: -rp[i + 59], b: -rp[i] };
    }
    return null;
  }

  function toGray(img) {
    const { data, width: W, height: H } = img, g = new Uint8Array(W * H);
    for (let i = 0, j = 0; j < g.length; i += 4, j++) g[j] = (data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29) >> 8;
    return g;
  }

  /* options : { deep:boolean }  -> { code, pts, hits } ou null */
  function scan(img, opts) {
    opts = opts || {};
    const W = img.width, H = img.height, g = img.gray || toGray(img);
    const deep = !!opts.deep, step = deep ? 0.5 : (opts.step || 0.75), nLines = deep ? 48 : 18;
    const angles = [];
    if (deep) { for (let a = -40; a <= 40; a += 2) { angles.push(a); angles.push(90 + a); } }
    else for (const a of [0, 3, -3, 6, -6, 10, -10, 15, -15, 22, -22, 30, -30, 90, 94, 86, 99, 81, 108, 72]) angles.push(a);
    const found = new Map();
    const cx = W / 2, cy = H / 2;
    for (const ang of angles) {
      const r = ang * Math.PI / 180, dx = Math.cos(r), dy = Math.sin(r), px = -dy, py = dx;
      const tmax = (Math.abs(px) * W + Math.abs(py) * H) / 2 * 0.96;
      for (let li = 0; li < nLines; li++) {
        const t = nLines === 1 ? 0 : -tmax + (2 * tmax) * (li + 0.5) / nLines;
        // portion de la droite située dans l'image
        let s0 = -1e9, s1 = 1e9;
        const clip = (c0, dc, lo, hi) => {
          if (Math.abs(dc) < 1e-9) { if (c0 < lo || c0 > hi) { s0 = 1; s1 = 0; } return; }
          let a = (lo - c0) / dc, b = (hi - c0) / dc; if (a > b) { const x = a; a = b; b = x; }
          if (a > s0) s0 = a; if (b < s1) s1 = b;
        };
        clip(cx + t * px, dx, 1, W - 2); clip(cy + t * py, dy, 1, H - 2);
        if (s1 - s0 < 100) continue;
        const n = Math.floor((s1 - s0) / step);
        const prof = new Float32Array(n);
        let x = cx + t * px + s0 * dx, y = cy + t * py + s0 * dy;
        const sx = dx * step, sy = dy * step;
        for (let k = 0; k < n; k++, x += sx, y += sy) {
          const xi = x | 0, yi = y | 0, fx = x - xi, fy = y - yi, o = yi * W + xi;
          prof[k] = (g[o] * (1 - fx) + g[o + 1] * fx) * (1 - fy) + (g[o + W] * (1 - fx) + g[o + W + 1] * fx) * fy;
        }
        const res = decodeProfile(prof, [0, 1, 2]);
        if (!res) continue;
        const pt = u => ({ x: cx + t * px + (s0 + u * step) * dx, y: cy + t * py + (s0 + u * step) * dy });
        const e = found.get(res.code) || { count: 0, pts: [], err: 9 };
        e.count++; if (res.err < e.err) e.err = res.err; e.pts.push(pt(res.a), pt(res.b));
        found.set(res.code, e);
      }
      if (!deep) for (const e of found.values()) if (e.count >= 3) return finish(found);
    }
    return finish(found);
    function finish(map) {
      let best = null;
      for (const [code, e] of map) if (!best || e.count > best.hits) best = { code, pts: e.pts, hits: e.count, err: e.err };
      return best && (best.hits >= 2 || best.err < 0.25) ? best : null;
    }
  }

  root.BarcodeScan = { scan, decodeProfile, toGray };
  if (typeof module !== 'undefined') module.exports = root.BarcodeScan;
})(typeof window !== 'undefined' ? window : globalThis);
