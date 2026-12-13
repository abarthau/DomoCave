/* © 2026 Aymeric Barthaux-Pavlin. Licence AGPL-3.0. */
/* Détection d'une étiquette dans une image + préparation de l'image pour l'OCR.
   - find()    : repère la zone qui contient le plus de texte (traits fins dans les deux directions)
   - prepare() : recadre, agrandit, supprime l'éclairage inégal (reflets, ombres) et renforce les contours */
(function (root) {
  /* ---------- outils ---------- */
  function boxBlurPass(src, dst, W, H, r) {            // flou de boîte horizontal puis vertical, bords répliqués
    const tmp = new Float32Array(W * H), d = 2 * r + 1;
    for (let y = 0; y < H; y++) {
      const o = y * W; let acc = 0;
      for (let k = -r; k <= r; k++) acc += src[o + Math.min(W - 1, Math.max(0, k))];
      for (let x = 0; x < W; x++) {
        tmp[o + x] = acc / d;
        acc += src[o + Math.min(W - 1, x + r + 1)] - src[o + Math.max(0, x - r)];
      }
    }
    for (let x = 0; x < W; x++) {
      let acc = 0;
      for (let k = -r; k <= r; k++) acc += tmp[Math.min(H - 1, Math.max(0, k)) * W + x];
      for (let y = 0; y < H; y++) {
        dst[y * W + x] = acc / d;
        acc += tmp[Math.min(H - 1, y + r + 1) * W + x] - tmp[Math.max(0, y - r) * W + x];
      }
    }
  }
  function gaussBlur(src, W, H, sigma) {                // 3 flous de boîte ≈ gaussienne
    const r = Math.max(1, Math.round((Math.sqrt(12 * sigma * sigma / 3 + 1) - 1) / 2));
    let a = Float32Array.from(src), b = new Float32Array(W * H);
    for (let i = 0; i < 3; i++) { boxBlurPass(a, b, W, H, r); const t = a; a = b; b = t; }
    return a;
  }
  function toGrayF(data, W, H) {                         // RGBA -> gris flottant
    const g = new Float32Array(W * H);
    for (let i = 0, j = 0; j < g.length; i += 4, j++) g[j] = (data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29) / 256;
    return g;
  }
  function downscale(g, W, H, tw) {                      // moyenne par blocs
    const k = W / tw, th = Math.max(1, Math.round(H / k)), out = new Float32Array(tw * th);
    for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) {
      const x0 = Math.floor(x * k), x1 = Math.max(x0 + 1, Math.floor((x + 1) * k)), y0 = Math.floor(y * k), y1 = Math.max(y0 + 1, Math.floor((y + 1) * k));
      let s = 0, n = 0;
      for (let yy = y0; yy < y1 && yy < H; yy++) for (let xx = x0; xx < x1 && xx < W; xx++) { s += g[yy * W + xx]; n++; }
      out[y * tw + x] = n ? s / n : 0;
    }
    return { g: out, w: tw, h: th, k };
  }

  /* Prolonge la zone de texte jusqu'au bord du papier : on avance côté par côté tant que la luminosité reste stable,
     et on s'arrête à un saut net (bord de l'étiquette). Renvoie null si aucun bord net n'est trouvé. */
  function paperBox(a, w, h, t) {
    const vals = [];
    for (let y = t.y0; y <= t.y1; y += 2) for (let x = t.x0; x <= t.x1; x += 2) vals.push(a[y * w + x]);
    vals.sort((p, q) => p - q);
    const med = vals[vals.length >> 1], P = med < 110 ? vals[Math.floor(vals.length * 0.3)] : vals[Math.floor(vals.length * 0.7)];
    const jump = Math.max(20, 0.2 * P);
    const mean = (x0, y0, x1, y1) => { let s = 0, n = 0; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { s += a[y * w + x]; n++; } return n ? s / n : 0; };
    const box = { x0: t.x0, y0: t.y0, x1: t.x1, y1: t.y1 }, bw = t.x1 - t.x0 + 1, bh = t.y1 - t.y0 + 1;
    let found = 0;
    const grow = (dir, maxSteps) => {
      const hist = [];
      for (let step = 1; step <= maxSteps; step++) {
        let v;
        if (dir === 'l') { const x = box.x0 - step; if (x < 1) return false; v = mean(x, box.y0, x, box.y1); }
        else if (dir === 'r') { const x = box.x1 + step; if (x > w - 2) return false; v = mean(x, box.y0, x, box.y1); }
        else if (dir === 't') { const y = box.y0 - step; if (y < 1) return false; v = mean(box.x0, y, box.x1, y); }
        else { const y = box.y1 + step; if (y > h - 2) return false; v = mean(box.x0, y, box.x1, y); }
        if (hist.length >= 3) {
          const ref = (hist[hist.length - 1] + hist[hist.length - 2] + hist[hist.length - 3]) / 3;
          if (Math.abs(v - ref) > jump) {                    // saut net : le papier s'arrête ici
            const e = Math.max(0, step - 1);
            if (dir === 'l') box.x0 -= e; else if (dir === 'r') box.x1 += e; else if (dir === 't') box.y0 -= e; else box.y1 += e;
            found++; return true;
          }
        }
        hist.push(v);
      }
      return false;
    };
    const L = grow('l', Math.round(bw * 0.5)), R = grow('r', Math.round(bw * 0.5));
    const T = grow('t', Math.round(bh * 0.6)), B = grow('b', Math.round(bh * 1.3));
    return { box, edges: found, sides: { L, R, T, B } };
  }

  /* ---------- détection ---------- */
  /* g : gris (Float32Array/Uint8Array) W×H.  Renvoie { x, y, w, h, ok, score } en pixels de l'image source. */
  function find(g, W, H, opts) {
    opts = opts || {};
    const tw = Math.min(opts.tw || 480, W), s = downscale(g, W, H, tw), w = s.w, h = s.h, a = s.g;
    let sum = 0, cnt = 0;
    const gx = new Float32Array(w * h), gy = new Float32Array(w * h);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      gx[i] = Math.abs(a[i + 1] - a[i - 1]); gy[i] = Math.abs(a[i + w] - a[i - w]);
      sum += gx[i] + gy[i]; cnt++;
    }
    const T = Math.max(14, Math.min(60, (sum / Math.max(1, cnt)) * 1.6));
    const C = Math.max(6, Math.round(w / 40)), cw = Math.floor(w / C), ch = Math.floor(h / C), Tw = T * (opts.weakT || 0.5);
    const mask = new Uint8Array(cw * ch), weak = new Uint8Array(cw * ch);
    for (let cy = 0; cy < ch; cy++) for (let cx = 0; cx < cw; cx++) {
      let ex = 0, ey = 0, wx = 0, wy = 0;
      for (let y = cy * C; y < cy * C + C; y++) for (let x = cx * C; x < cx * C + C; x++) {
        const i = y * w + x; if (gx[i] > T) ex++; if (gy[i] > T) ey++; if (gx[i] > Tw) wx++; if (gy[i] > Tw) wy++;
      }
      const n = C * C, fx = ex / n, fy = ey / n, ux = wx / n, uy = wy / n;
      mask[cy * cw + cx] = (fx >= 0.05 && fy >= 0.05 && fx + fy <= 1.3) ? 1 : 0;   // du texte a des traits dans les deux sens
      weak[cy * cw + cx] = (ux >= 0.04 && uy >= 0.04 && ux + uy <= 1.5) ? 1 : 0;  // texte plus fin / moins contrasté
    }
    // hystérésis : les cellules « faibles » rejoignent le texte net quand elles lui sont collées (petites lignes sous le titre)
    for (let round = 0; round < (opts.rounds == null ? 0 : opts.rounds); round++) {
      const add = [];
      for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
        if (mask[y * cw + x] || !weak[y * cw + x]) continue;
        let near = false;
        for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1; dx++) { const yy = y + dy, xx = x + dx; if (yy >= 0 && yy < ch && xx >= 0 && xx < cw && mask[yy * cw + xx]) { near = true; break; } }
        if (near) add.push(y * cw + x);
      }
      for (const i of add) mask[i] = 1;
    }
    // fermeture (dilatation 3x3) pour relier les lignes de texte, puis composantes connexes
    const dil = new Uint8Array(cw * ch);
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
      if (!mask[y * cw + x]) continue;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const yy = y + dy, xx = x + dx; if (yy >= 0 && yy < ch && xx >= 0 && xx < cw) dil[yy * cw + xx] = 1; }
    }
    const lab = new Int32Array(cw * ch).fill(-1);
    let best = null;
    for (let y0 = 0; y0 < ch; y0++) for (let x0 = 0; x0 < cw; x0++) {
      if (!dil[y0 * cw + x0] || lab[y0 * cw + x0] >= 0) continue;
      const st = [[x0, y0]]; lab[y0 * cw + x0] = 1;
      let n = 0, wsum = 0, minx = 1e9, maxx = -1, miny = 1e9, maxy = -1;
      const cells = [];
      while (st.length) {
        const [x, y] = st.pop();
        if (mask[y * cw + x]) {
          cells.push(x, y); n++; minx = Math.min(minx, x); maxx = Math.max(maxx, x); miny = Math.min(miny, y); maxy = Math.max(maxy, y);
          const ccx = (x + 0.5) / cw - 0.5, ccy = (y + 0.5) / ch - 0.5;
          wsum += Math.exp(-(ccx * ccx + ccy * ccy) / (2 * 0.38 * 0.38));          // on favorise ce qui est au centre
        }
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const xx = x + dx, yy = y + dy;
          if (xx >= 0 && xx < cw && yy >= 0 && yy < ch && dil[yy * cw + xx] && lab[yy * cw + xx] < 0) { lab[yy * cw + xx] = 1; st.push([xx, yy]); }
        }
      }
      if (n < 6) continue;
      const area = (maxx - minx + 1) * (maxy - miny + 1), fill = n / area;
      const score = wsum * Math.min(1, fill / 0.35);
      if (!best || score > best.score) best = { score, n, fill, minx, maxx, miny, maxy, cells };
    }
    if (!best) return { ok: false, score: 0 };
    {   // rogne les colonnes / lignes presque vides en bordure (débordement sur un rayonnage voisin, un reflet…)
      const cs = new Int32Array(cw), rs = new Int32Array(ch);
      for (let i = 0; i < best.cells.length; i += 2) { cs[best.cells[i]]++; rs[best.cells[i + 1]]++; }
      const mc = Math.max(...cs), mr = Math.max(...rs), tc = Math.max(1, Math.round(mc * 0.25)), tr = Math.max(1, Math.round(mr * 0.25));
      while (best.minx < best.maxx && cs[best.minx] < tc) best.minx++;
      while (best.maxx > best.minx && cs[best.maxx] < tc) best.maxx--;
      while (best.miny < best.maxy && rs[best.miny] < tr) best.miny++;
      while (best.maxy > best.miny && rs[best.maxy] < tr) best.maxy--;
    }
    const pad = 0.6;                                                                  // marge d'une demi-cellule environ
    const f = s.k * C;
    let paper = null;
    {
      const t = { x0: Math.max(1, best.minx * C), y0: Math.max(1, best.miny * C), x1: Math.min(w - 2, (best.maxx + 1) * C - 1), y1: Math.min(h - 2, (best.maxy + 1) * C - 1) };
      const pb = paperBox(a, w, h, t), sd = pb.sides;
      const tb = { x0: t.x0, y0: t.y0, x1: t.x1, y1: t.y1 }, ex = pb.box;
      // un côté sans bord net garde une marge raisonnable autour du texte
      const m = 0.6 * C;
      const X0 = sd.L ? ex.x0 : tb.x0 - m, X1 = sd.R ? ex.x1 : tb.x1 + m, Y0 = sd.T ? ex.y0 : tb.y0 - m, Y1 = sd.B ? ex.y1 : tb.y1 + m;
      if (pb.edges >= 2) paper = { x: Math.max(0, X0 * s.k), y: Math.max(0, Y0 * s.k), w: (Math.min(w, X1 + 1) - Math.max(0, X0)) * s.k, h: (Math.min(h, Y1 + 1) - Math.max(0, Y0)) * s.k };
    }
    const x = Math.max(0, (best.minx - pad) * f), y = Math.max(0, (best.miny - pad) * f);
    const x2 = Math.min(W, (best.maxx + 1 + pad) * f), y2 = Math.min(H, (best.maxy + 1 + pad) * f);
    if (opts.debug) opts.debug.out = { cw, ch, C, k: s.k, mask, weak, best };
    return { paper, x, y, w: x2 - x, h: y2 - y, ok: best.n >= (opts.minCells || 14) && best.fill >= 0.22, score: best.score, cells: best.n, fill: best.fill };
  }

  /* ---------- préparation OCR ---------- */
  /* canvasSrc : canvas/ImageBitmap/video ; box : zone à recadrer (optionnelle) ; renvoie un canvas en niveaux de gris prêt pour l'OCR */
  function prepare(src, box, doc, opt) {
    opt = opt || {};
    doc = doc || (typeof document !== 'undefined' ? document : null);
    const sw = src.width || src.videoWidth, sh = src.height || src.videoHeight;
    const b = box ? { x: Math.max(0, box.x), y: Math.max(0, box.y), w: Math.min(sw, box.w), h: Math.min(sh, box.h) } : { x: 0, y: 0, w: sw, h: sh };
    const k = (opt.width || 1100) / b.w, W = Math.round(b.w * k), H = Math.round(b.h * k);
    const c = doc.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(src, b.x, b.y, b.w, b.h, 0, 0, W, H);
    const img = ctx.getImageData(0, 0, W, H);
    const out = process(toGrayF(img.data, W, H), W, H, opt.flip);
    for (let i = 0, j = 0; j < out.length; i += 4, j++) { img.data[i] = img.data[i + 1] = img.data[i + 2] = out[j]; img.data[i + 3] = 255; }
    ctx.putImageData(img, 0, 0);
    return c;
  }
  /* gris -> gris : éclairage aplati, netteté, inversion si fond sombre */
  function process(g, W, H, flip) {
    const bg = gaussBlur(g, W, H, Math.max(15, W / 30));
    const f = new Float32Array(W * H);
    for (let i = 0; i < f.length; i++) f[i] = Math.min(255, Math.max(0, g[i] / Math.max(1, bg[i]) * 140));
    const bl = gaussBlur(f, W, H, 2), out = new Uint8ClampedArray(W * H);
    for (let i = 0; i < out.length; i++) out[i] = Math.min(255, Math.max(0, 1.8 * f[i] - 0.8 * bl[i]));
    const sorted = Float32Array.from(g.length > 40000 ? g.filter((_, i) => i % 7 === 0) : g).sort();
    if ((sorted[sorted.length >> 1] < 110) !== !!flip) for (let i = 0; i < out.length; i++) out[i] = 255 - out[i];
    return out;
  }

  root.LabelFind = { find, prepare, process, downscale, toGrayF };
  if (typeof module !== 'undefined') module.exports = root.LabelFind;
})(typeof window !== 'undefined' ? window : globalThis);
