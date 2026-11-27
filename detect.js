/* Détection des rouleaux par la couleur des bandes (sans IA).
   Principe : chaque rouleau Brink's a une bande de couleur à chaque bout.
   1. On repère les pixels de chaque couleur (rouge, orange, jaune, vert, bleu, violet).
   2. Les bandes forment des « colonnes » : une colonne par bout de rouleau
      (ou double quand deux rouleaux se touchent bout à bout).
   3. L'écart entre deux colonnes = la longueur d'un rouleau. On en déduit le
      diamètre du rouleau (rapport longueur/diamètre connu pour chaque pièce),
      donc le nombre de rangées dans chaque colonne.
   4. Chaque rouleau reçoit un point placé en son centre. */
(function (global) {
  "use strict";

  // teinte (0-180), saturation et luminosité minimales (0-255)
  const COLORS = {
    red:    {coin: "0.05", hues: [[0, 5], [170, 180]], s: 90, v: 70},
    orange: {coin: "0.20", hues: [[6, 17]],            s: 100, v: 90},
    yellow: {coin: "1",    hues: [[18, 33]],           s: 70, v: 110},
    green:  {coin: "0.50", hues: [[35, 70]],           s: 50, v: 60},
    blue:   {coin: "0.10", hues: [[95, 125]],          s: 70, v: 50},
    purple: {coin: "2",    hues: [[130, 169]],         s: 35, v: 50}
  };
  // longueur du rouleau / diamètre de la pièce (corrigé sur photos réelles)
  let CL = 0.65;
  const RATIO = {red: 3.75, orange: 3.66, yellow: 2.375, green: 3.75, blue: 3.75, purple: 2.04};
  // diamètre des pièces (mm), pour l'échelle de la photo
  const DIAM = {red: 21.25, orange: 22.25, yellow: 23.25, green: 24.25, blue: 19.75, purple: 25.75};

  function hsvOf(r, g, b) {
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    let h = 0;
    if (d > 0) {
      if (mx === r) h = 60 * (((g - b) / d) % 6);
      else if (mx === g) h = 60 * ((b - r) / d + 2);
      else h = 60 * ((r - g) / d + 4);
    }
    if (h < 0) h += 360;
    return [Math.round(h / 2), mx === 0 ? 0 : Math.round(255 * d / mx), mx];
  }

  // morphologie séparable sur masque binaire
  function morph(src, w, h, kw, kh, dilate) {
    const tmp = new Uint8Array(w * h), out = new Uint8Array(w * h);
    const rx = kw >> 1, ry = kh >> 1;
    for (let y = 0; y < h; y++) {
      const row = y * w;
      for (let x = 0; x < w; x++) {
        let v = dilate ? 0 : 1;
        for (let k = -rx; k <= rx; k++) {
          const xx = x + k;
          const p = xx < 0 || xx >= w ? (dilate ? 0 : 1) : src[row + xx];
          if (dilate ? p : !p) { v = dilate ? 1 : 0; break; }
        }
        tmp[row + x] = v;
      }
    }
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let v = dilate ? 0 : 1;
        for (let k = -ry; k <= ry; k++) {
          const yy = y + k;
          const p = yy < 0 || yy >= h ? (dilate ? 0 : 1) : tmp[yy * w + x];
          if (dilate ? p : !p) { v = dilate ? 1 : 0; break; }
        }
        out[y * w + x] = v;
      }
    }
    return out;
  }
  const open = (m, w, h) => morph(morph(m, w, h, 3, 3, false), w, h, 3, 3, true);
  const close = (m, w, h, kw, kh) => morph(morph(m, w, h, kw, kh, true), w, h, kw, kh, false);

  function components(m, w, h) {
    const lab = new Int32Array(w * h), comps = [], stack = new Int32Array(w * h);
    let n = 0;
    for (let i = 0; i < w * h; i++) {
      if (!m[i] || lab[i]) continue;
      n++; let sp = 0, cnt = 0; stack[sp++] = i; lab[i] = n;
      while (sp) {
        const p = stack[--sp]; cnt++;
        const x = p % w, y = (p - x) / w;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx, yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
          const q = yy * w + xx;
          if (m[q] && !lab[q]) { lab[q] = n; stack[sp++] = q; }
        }
      }
      comps.push({id: n, area: cnt});
    }
    return {lab, comps};
  }

  const median = a => { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y), k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };
  function percentile(a, p) {
    const s = a.slice().sort((x, y) => x - y); if (!s.length) return 0;
    const r = (s.length - 1) * p / 100, lo = Math.floor(r), hi = Math.ceil(r);
    return s[lo] + (s[hi] - s[lo]) * (r - lo);
  }

  function stripes(m, w, h) {
    const mo = open(m, w, h);
    const mc = close(mo, w, h, 3, 5);
    const {lab, comps} = components(mc, w, h);
    const byId = new Map(comps.filter(c => c.area >= 120).map(c => [c.id, []]));
    for (let i = 0; i < w * h; i++) {
      if (!mo[i]) continue;
      const arr = byId.get(lab[i]); if (arr) arr.push(i);
    }
    const out = [];
    for (const pix of byId.values()) {
      if (pix.length < 60) continue;
      let sx = 0, sy = 0;
      for (const p of pix) { sx += p % w; sy += (p / w) | 0; }
      const cx = sx / pix.length, cy = sy / pix.length;
      let xx = 0, yy = 0, xy = 0;
      for (const p of pix) { const dx = p % w - cx, dy = ((p / w) | 0) - cy; xx += dx * dx; yy += dy * dy; xy += dx * dy; }
      const th = 0.5 * Math.atan2(2 * xy, xx - yy);
      let ax = [Math.cos(th), Math.sin(th)];
      if (ax[1] < 0) ax = [-ax[0], -ax[1]];
      const nr = [-ax[1], ax[0]];
      const ts = new Float64Array(pix.length);
      let tmin = Infinity;
      pix.forEach((p, k) => { const t = (p % w - cx) * ax[0] + (((p / w) | 0) - cy) * ax[1]; ts[k] = t; if (t < tmin) tmin = t; });
      let len = 0; for (const t of ts) len = Math.max(len, Math.floor(t - tmin) + 1);
      const prof = new Int32Array(len);
      for (const t of ts) prof[Math.floor(t - tmin)]++;
      const med = median(Array.from(prof).filter(v => v > 0));
      const low = Array.from(prof, v => v < 0.25 * med);
      const segs = []; let start = null;
      for (let j = 0; j < len; j++) {
        if (!low[j] && start === null) start = j;
        if (low[j] && start !== null) {
          let k = j; while (k < len && low[k]) k++;
          if (k - j >= 3) { segs.push([start, j]); start = null; }
        }
      }
      if (start !== null) segs.push([start, len]);
      for (const [a, b] of segs) {
        if (b - a < 6) continue;
        let n = 0, mx = 0, my = 0;
        pix.forEach((p, k) => { const u = ts[k] - tmin; if (u >= a && u < b) { n++; mx += p % w; my += (p / w) | 0; } });
        if (n < 60) continue;
        out.push({c: [mx / n, my / n], ax, nr, L: b - a, width: median(Array.from(prof.slice(a, b)).filter(v => v > 0)), n});
      }
    }
    return out;
  }

  /* imageData : ImageData déjà réduite (côté max ~1000 px).
     Renvoie {markers:[{x,y,coin}], counts:{coin:n}} en coordonnées de l'image. */
  function detect(img) {
    const {width: w, height: h, data} = img;
    const H = new Uint8Array(w * h), S = new Uint8Array(w * h), V = new Uint8Array(w * h);
    for (let i = 0, j = 0; i < w * h; i++, j += 4) {
      const [hh, ss, vv] = hsvOf(data[j], data[j + 1], data[j + 2]);
      H[i] = hh; S[i] = ss; V[i] = vv;
    }
    const markers = [], counts = {}, scales = [], rects = [];
    for (const [name, cfg] of Object.entries(COLORS)) {
      const m = new Uint8Array(w * h); let tot = 0;
      for (let i = 0; i < w * h; i++) {
        if (S[i] < cfg.s || V[i] < cfg.v) continue;
        const hv = H[i];
        if (cfg.hues.some(([a, b]) => hv >= a && hv <= b)) { m[i] = 1; tot++; }
      }
      if (tot < 300) continue;
      const ss = stripes(m, w, h);
      if (!ss.length) continue;
      const sw = percentile(ss.map(s => s.width), 25);
      for (const a of ss) {
        a.sp = null; a.plus = false; a.minus = false;
        for (const b of ss) {
          if (a === b) continue;
          const d = [b.c[0] - a.c[0], b.c[1] - a.c[1]];
          const dnS = d[0] * a.nr[0] + d[1] * a.nr[1], dn = Math.abs(dnS);
          const dt = Math.abs(d[0] * a.ax[0] + d[1] * a.ax[1]);
          if (dn < 2.5 * sw || dt > (a.L + b.L) / 4 + 10) continue;
          if (a.sp === null || dn < a.sp) { a.sp = dn; a.side = Math.sign(dnS); }
          if (dnS > 0) a.plus = true; else a.minus = true;
        }
      }
      const gsp = median(ss.filter(a => a.sp).map(a => a.sp)) || null;
      if (gsp) scales.push(gsp / RATIO[name] / DIAM[name]);
      const cands = [];
      let pitchAll = [];
      for (const a of ss) {
        const sp = a.sp && gsp && a.sp > 0.7 * gsp && a.sp < 1.4 * gsp ? a.sp : gsp;
        const pitch = sp ? sp / RATIO[name] : a.L;
        if (a.L < 0.75 * pitch) continue;                 // tache trop petite : ignorée
        pitchAll.push(pitch);
        const rows = Math.max(1, Math.floor(a.L / pitch + 0.5));
        const nb = a.width > 1.55 * sw ? 2 : 1;
        const sides = !sp ? [0] : nb === 2 ? [1, -1] : a.plus && a.minus ? [a.side] : a.plus ? [1] : a.minus ? [-1] : [0];
        for (let i = 0; i < rows; i++) {
          const t = -a.L / 2 + (i + 0.5) * a.L / rows;
          const px = a.c[0] + a.ax[0] * t, py = a.c[1] + a.ax[1] * t;
          for (const sd of sides) cands.push({x: px + a.nr[0] * sd * (sp || 0) / 2, y: py + a.nr[1] * sd * (sp || 0) / 2, r: pitch, u: a.nr, len: sp || pitch});
        }
      }
      // regroupe les points venant des deux bouts d'un même rouleau
      const cl = [];
      for (const p of cands) {
        let best = null, bd = Infinity;
        for (const c of cl) { const d = Math.hypot(c.x - p.x, c.y - p.y); if (d < bd) { bd = d; best = c; } }
        if (best && bd < CL * Math.min(best.r, p.r)) { best.x = (best.x * best.k + p.x) / (best.k + 1); best.y = (best.y * best.k + p.y) / (best.k + 1); best.k++; }
        else cl.push({x: p.x, y: p.y, r: p.r, u: p.u, len: p.len, k: 1});
      }
      for (const c of cl) { markers.push({x: c.x, y: c.y, coin: cfg.coin}); rects.push(c); }
      counts[cfg.coin] = (counts[cfg.coin] || 0) + cl.length;
    }
    plainRolls(img, H, S, V, scales.length ? median(scales) : null, rects, markers, counts);
    return {markers, counts};
  }

  /* ---------- rouleaux sans bande de couleur : blancs (1 ct) et gris (2 cts) ----------
     Les rouleaux rangés côte à côte forment des rayures régulières (un rouleau = une rayure).
     On cherche les zones où ces rayures ont exactement la largeur d'un rouleau de 1 ct / 2 cts
     (connue grâce à l'échelle des rouleaux de couleur), puis on compte d'après la surface. */
  const K_AREA = 1.25;               // correction surface visible → rouleaux (calée sur photos réelles)
  function boxBlur(src, w, h, r) {   // moyenne sur une fenêtre (2r+1)², par image intégrale
    const W = w + 1, I = new Float64Array(W * (h + 1)), out = new Float64Array(w * h);
    for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { row += src[y * w + x]; I[(y + 1) * W + x + 1] = I[y * W + x + 1] + row; } }
    for (let y = 0; y < h; y++) {
      const y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
      for (let x = 0; x < w; x++) {
        const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1);
        out[y * w + x] = (I[y1 * W + x1] - I[y0 * W + x1] - I[y1 * W + x0] + I[y0 * W + x0]) / ((y1 - y0) * (x1 - x0));
      }
    }
    return out;
  }
  function downscale(arr, w, h, f) {
    const sw = Math.max(1, Math.round(w * f)), sh = Math.max(1, Math.round(h * f)), out = new Float64Array(sw * sh);
    for (let y = 0; y < sh; y++) {
      const ya = Math.floor(y / f), yb = Math.max(ya + 1, Math.min(h, Math.floor((y + 1) / f)));
      for (let x = 0; x < sw; x++) {
        const xa = Math.floor(x / f), xb = Math.max(xa + 1, Math.min(w, Math.floor((x + 1) / f)));
        let sum = 0, n = 0;
        for (let yy = ya; yy < yb && yy < h; yy++) for (let xx = xa; xx < xb && xx < w; xx++) { sum += arr[yy * w + xx]; n++; }
        out[y * sw + x] = n ? sum / n : 0;
      }
    }
    return {a: out, w: sw, h: sh};
  }
  function periodicity(gray, w, h, lam) {
    const f = 8 / lam, g = downscale(gray, w, h, f), n = g.w * g.h, r = 8;
    const mu = boxBlur(g.a, g.w, g.h, r), d = new Float64Array(n), d2 = new Float64Array(n);
    for (let i = 0; i < n; i++) { d[i] = g.a[i] - mu[i]; d2[i] = d[i] * d[i]; }
    const sd = boxBlur(d2, g.w, g.h, r);
    const best = new Float64Array(n), re = new Float64Array(n), im = new Float64Array(n);
    for (let k = 0; k < 12; k++) {
      const th = k * Math.PI / 12, kx = 2 * Math.PI * Math.sin(th) / 8, ky = 2 * Math.PI * Math.cos(th) / 8;
      for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
        const i = y * g.w + x, ph = kx * x + ky * y;
        re[i] = d[i] * Math.cos(ph); im[i] = d[i] * Math.sin(ph);
      }
      const R1 = boxBlur(re, g.w, g.h, r), I1 = boxBlur(im, g.w, g.h, r);
      for (let i = 0; i < n; i++) { const v = Math.hypot(R1[i], I1[i]) / Math.sqrt(Math.max(sd[i], 1e-6)); if (v > best[i]) best[i] = v; }
    }
    return {R: boxBlur(best, g.w, g.h, r), w: g.w, h: g.h, f};
  }
  function plainRolls(img, H, S, V, pxmm, rects, markers, counts) {
    const {width: w, height: h, data} = img;
    const gray = new Float64Array(w * h);
    for (let i = 0, j = 0; i < w * h; i++, j += 4) gray[i] = 0.299 * data[j] + 0.587 * data[j + 1] + 0.114 * data[j + 2];
    let P;
    if (pxmm) P = periodicity(gray, w, h, 17.5 * pxmm);
    else {                                                  // pas d'échelle : on essaie plusieurs tailles
      let bestScore = -1;
      for (const lam of [16, 19, 22, 26, 30, 35, 40]) {
        const q = periodicity(gray, w, h, lam), s = Array.from(q.R).sort((a, b) => a - b);
        const score = s[Math.floor(s.length * 0.99)] / (s[s.length >> 1] || 1);
        if (score > bestScore) { bestScore = score; P = q; pxmm = lam / 17.5; }
      }
    }
    const {R, w: sw, h: sh, f} = P, n = sw * sh;
    const med = median(Array.from(R));
    // zones déjà comptées (rouleaux de couleur)
    const cover = new Uint8Array(n);
    for (const c of rects) {
      const hl = c.len / 2 * f, hw = c.r / 2 * f, cx = c.x * f, cy = c.y * f, ux = c.u[0], uy = c.u[1];
      const ext = Math.ceil(Math.hypot(hl, hw));
      for (let y = Math.max(0, Math.floor(cy - ext)); y <= Math.min(sh - 1, Math.ceil(cy + ext)); y++)
        for (let x = Math.max(0, Math.floor(cx - ext)); x <= Math.min(sw - 1, Math.ceil(cx + ext)); x++) {
          const dx = x - cx, dy = y - cy;
          if (Math.abs(dx * ux + dy * uy) <= hl && Math.abs(-dx * uy + dy * ux) <= hw) cover[y * sw + x] = 1;
        }
    }
    const Vs = downscale(Float64Array.from(V), w, h, f).a;
    const low = new Uint8Array(n);
    for (let i = 0; i < n; i++) low[i] = R[i] > 1.2 * med ? 1 : 0;
    const {lab, comps} = components(low, sw, sh);
    const pix = new Map(comps.map(c => [c.id, []]));
    for (let i = 0; i < n; i++) if (lab[i]) pix.get(lab[i]).push(i);
    for (const [id, arr] of pix) {
      if (!arr.some(i => R[i] > 1.9 * med)) continue;
      const vm = median(arr.map(i => Vs[i]));
      if (vm < 70) continue;
      if (arr.filter(i => cover[i]).length > 0.3 * arr.length) continue;
      const coin = vm > 150 ? "0.01" : "0.02";
      const fp = 88 * (coin === "0.01" ? 16.75 : 19.25) * pxmm * pxmm;
      const est = arr.length / (f * f) / fp * K_AREA;
      if (est < 0.6) continue;
      const k = Math.max(1, Math.round(est));
      // répartit k points dans la zone
      const pts = arr.map(i => [(i % sw + 0.5) / f, (Math.floor(i / sw) + 0.5) / f]);
      let cen = Array.from({length: k}, (_, j) => pts[Math.floor((j + 0.5) * pts.length / k)].slice());
      for (let it = 0; it < 10; it++) {
        const acc = cen.map(() => [0, 0, 0]);
        for (const p of pts) {
          let bj = 0, bd = Infinity;
          cen.forEach((c, j) => { const d = (c[0] - p[0]) ** 2 + (c[1] - p[1]) ** 2; if (d < bd) { bd = d; bj = j; } });
          acc[bj][0] += p[0]; acc[bj][1] += p[1]; acc[bj][2]++;
        }
        cen = cen.map((c, j) => acc[j][2] ? [acc[j][0] / acc[j][2], acc[j][1] / acc[j][2]] : c);
      }
      for (const c of cen) markers.push({x: c[0], y: c[1], coin});
      counts[coin] = (counts[coin] || 0) + k;
    }
  }

  global.RollDetect = {detect, hsvOf, COLORS, set cl(v) { CL = v; }};
})(window);
