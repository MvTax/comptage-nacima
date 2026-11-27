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
    const markers = [], counts = {};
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
          for (const sd of sides) cands.push({x: px + a.nr[0] * sd * (sp || 0) / 2, y: py + a.nr[1] * sd * (sp || 0) / 2, r: pitch});
        }
      }
      // regroupe les points venant des deux bouts d'un même rouleau
      const cl = [];
      for (const p of cands) {
        let best = null, bd = Infinity;
        for (const c of cl) { const d = Math.hypot(c.x - p.x, c.y - p.y); if (d < bd) { bd = d; best = c; } }
        if (best && bd < CL * Math.min(best.r, p.r)) { best.x = (best.x * best.k + p.x) / (best.k + 1); best.y = (best.y * best.k + p.y) / (best.k + 1); best.k++; }
        else cl.push({x: p.x, y: p.y, r: p.r, k: 1});
      }
      for (const c of cl) markers.push({x: c.x, y: c.y, coin: cfg.coin});
      counts[cfg.coin] = (counts[cfg.coin] || 0) + cl.length;
    }
    return {markers, counts};
  }

  global.RollDetect = {detect, hsvOf, COLORS, set cl(v) { CL = v; }};
})(window);
