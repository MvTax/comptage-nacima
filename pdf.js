/* Création du PDF de comptage (même mise en page que le modèle envoyé à la compta). */
(function (global) {
"use strict";
const STORE = "Mangos Créteil Soleil", WHO = "Nacima IBERRAKEN";
const COINS = [
  {k:"0.01", lab:"1 centime",   col:"#E6E6E6", n:50, v:0.01},
  {k:"0.02", lab:"2 centimes",  col:"#A7A9AC", n:50, v:0.02},
  {k:"0.05", lab:"5 centimes",  col:"#D9534F", n:50, v:0.05},
  {k:"0.10", lab:"10 centimes", col:"#3B7DD8", n:40, v:0.10},
  {k:"0.20", lab:"20 centimes", col:"#F08A3C", n:40, v:0.20},
  {k:"0.50", lab:"50 centimes", col:"#5BB04A", n:40, v:0.50},
  {k:"1",    lab:"1 euro",      col:"#F2D230", n:25, v:1},
  {k:"2",    lab:"2 euros",     col:"#9B5BA5", n:25, v:2}
];
const MONTHS = ["janvier","février","mars","avril","mai","juin","juillet","août","septembre","octobre","novembre","décembre"];
let counts = {};
function fr(x, dec = 2) {
  let [i, d] = Math.abs(x).toFixed(dec).split(".");
  i = i.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return (x < 0 ? "-" : "") + i + (dec ? "," + d : "");
}
const cents = c => Math.round(c.n * c.v * 100);
function totals() {
  let r = 0, p = 0, v = 0;
  for (const c of COINS) { const q = counts[c.k] || 0; r += q; p += q * c.n; v += q * cents(c); }
  return {r, p, v: v / 100};
}
/* ---------- générateur PDF (identique au modèle) ---------- */
const WID = {"Helvetica":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,761,556,0,222,556,333,1000,556,556,333,1000,667,333,1000,0,611,0,0,222,222,333,333,350,556,1000,333,1000,500,333,944,0,500,667,278,333,556,556,556,556,260,556,333,737,370,556,584,333,737,333,400,584,333,333,333,556,537,278,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,584,611,556,556,556,556,500,556,500],"Helvetica-Bold":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584,761,556,0,278,556,500,1000,556,556,333,1000,667,333,1000,0,611,0,0,278,278,500,500,350,556,1000,333,1000,556,333,944,0,500,667,278,333,556,556,556,556,280,556,333,737,370,556,584,333,737,333,400,584,333,333,333,611,556,278,333,333,365,556,834,834,834,611,722,722,722,722,722,722,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,556,556,556,556,556,278,278,278,278,611,611,611,611,611,611,611,584,611,611,611,611,611,556,611,556]};
const CP = {"€":128,"‚":130,"…":133,"Œ":140,"‘":145,"’":146,"“":147,"”":148,"–":150,"—":151,"œ":156};
const bytes = s => Array.from(s, ch => CP[ch] ?? (ch.charCodeAt(0) < 256 ? ch.charCodeAt(0) : 63));
const sw = (s, f, z) => bytes(s).reduce((a, b) => a + WID[f][b], 0) * z / 1000;
const n3 = v => (Math.round(v * 1000) / 1000).toString();
const rgb = h => [1,3,5].map(i => n3(parseInt(h.slice(i, i+2), 16) / 255)).join(" ");

function Doc() {
  let o = "", font = "Helvetica", size = 12;
  const pages = [], images = [];
  const F = {"Helvetica":"F1","Helvetica-Bold":"F2"};
  const api = {
    fill: h => { o += rgb(h) + " rg\n"; },
    stroke: h => { o += rgb(h) + " RG\n"; },
    lw: w => { o += n3(w) + " w\n"; },
    font: (f, z) => { font = f; size = z; },
    rect: (x, y, w, h) => { o += [x,y,w,h].map(n3).join(" ") + " re f\n"; },
    line: (x1, y1, x2, y2) => { o += `${n3(x1)} ${n3(y1)} m ${n3(x2)} ${n3(y2)} l S\n`; },
    rrect: (x, y, w, h, r, stroke) => {
      const k = r * 0.5523, p = (...a) => a.map(n3).join(" ");
      o += `${p(x+r,y)} m ${p(x+w-r,y)} l ${p(x+w-r+k,y,x+w,y+r-k,x+w,y+r)} c ${p(x+w,y+h-r)} l ${p(x+w,y+h-r+k,x+w-r+k,y+h,x+w-r,y+h)} c ${p(x+r,y+h)} l ${p(x+r-k,y+h,x,y+h-r+k,x,y+h-r)} c ${p(x,y+r)} l ${p(x,y+r-k,x+r-k,y,x+r,y)} c h ${stroke ? "B" : "f"}\n`;
    },
    text: (x, y, s) => {
      const t = bytes(s).map(b => (b === 40 || b === 41 || b === 92 ? "\\" : "") + String.fromCharCode(b)).join("");
      o += `BT /${F[font]} ${n3(size)} Tf ${n3(x)} ${n3(y)} Td (${t}) Tj ET\n`;
    },
    right: (x, y, s) => api.text(x - sw(s, font, size), y, s),
    center: (x, y, s) => api.text(x - sw(s, font, size) / 2, y, s),
    // image JPEG (chaîne binaire), dessinée dans le rectangle x, y, w, h
    image: (jpg, pw, ph, x, y, w, h) => {
      const name = "Im" + (images.length + 1);
      images.push({jpg, pw, ph, name, page: pages.length});
      o += `q ${n3(w)} 0 0 ${n3(h)} ${n3(x)} ${n3(y)} cm /${name} Do Q\n`;
    },
    newPage: () => { pages.push(o); o = ""; },
    build: title => {
      pages.push(o);
      const W = 595.2756, H = 841.8898, np = pages.length;
      // 1 catalogue, 2 pages, 3-4 polices, 5 infos, puis page/contenu, puis images
      const pageObj = i => 6 + i * 2, imgObj = j => 6 + np * 2 + j;
      const objs = [
        "<< /Type /Catalog /Pages 2 0 R >>",
        `<< /Type /Pages /Kids [${pages.map((_, i) => pageObj(i) + " 0 R").join(" ")}] /Count ${np} >>`,
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
        `<< /Title (${title}) /Producer (Comptage des especes) >>`
      ];
      pages.forEach((content, i) => {
        const xo = images.map((im, j) => [im, j]).filter(([im]) => im.page === i).map(([im, j]) => `/${im.name} ${imgObj(j)} 0 R`).join(" ");
        objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >>${xo ? " /XObject << " + xo + " >>" : ""} >> /Contents ${pageObj(i) + 1} 0 R >>`);
        objs.push(`<< /Length ${content.length} >>\nstream\n${content}endstream`);
      });
      images.forEach(im => objs.push(`<< /Type /XObject /Subtype /Image /Width ${im.pw} /Height ${im.ph} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.jpg.length} >>\nstream\n${im.jpg}\nendstream`));
      const parts = ["%PDF-1.4\n%\xE2\xE3\xCF\xD3\n"]; let len = parts[0].length; const offs = [];
      objs.forEach((b, i) => { offs.push(len); const t = `${i+1} 0 obj\n${b}\nendobj\n`; parts.push(t); len += t.length; });
      parts.push(`xref\n0 ${objs.length+1}\n0000000000 65535 f \n` + offs.map(v => String(v).padStart(10,"0") + " 00000 n \n").join("") +
                 `trailer\n<< /Size ${objs.length+1} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${len}\n%%EOF\n`);
      const total = parts.reduce((a, p) => a + p.length, 0), u = new Uint8Array(total); let k = 0;
      for (const p of parts) for (let i = 0; i < p.length; i++) u[k++] = p.charCodeAt(i) & 255;
      return u;
    }
  };
  return api;
}

function makePdf(dateStr, photos) {
  const [Y, Mo, D] = dateStr.split("-").map(Number);
  const longDate = D + " " + MONTHS[Mo-1] + " " + Y;
  const shortDate = String(D).padStart(2,"0") + "/" + String(Mo).padStart(2,"0") + "/" + Y;
  const rows = COINS;   // toutes les pièces, même à 0
  const t = totals();
  const c = Doc(), W = 595.2756, H = 841.8898, M = 48;
  const navy = "#1F2A44", grey = "#6B7280", line = "#D9DCE3", soft = "#F4F5F8", white = "#FFFFFF";

  c.fill(navy); c.rect(0, H-130, W, 130);
  c.fill(white); c.font("Helvetica-Bold", 24); c.text(M, H-68, "Comptage des espèces");
  c.font("Helvetica", 12); c.text(M, H-90, "Pièces en rouleaux Brink's  ·  Conditionnement Banque de France");
  c.font("Helvetica-Bold", 12); c.right(W-M, H-68, longDate);
  c.font("Helvetica", 11); c.right(W-M, H-90, STORE);

  let y = H-235; const bw = (W-2*M-2*14)/3;
  [["MONTANT TOTAL", fr(t.v)+" €", true], ["NOMBRE DE ROULEAUX", fr(t.r,0), false], ["NOMBRE DE PIÈCES", fr(t.p,0), false]].forEach(([lab, val, main], i) => {
    const x = M + i*(bw+14);
    c.fill(main ? navy : soft); c.rrect(x, y, bw, 78, 8, false);
    c.fill(main ? "#C9D1E3" : grey); c.font("Helvetica-Bold", 8.5); c.text(x+16, y+56, lab);
    c.fill(main ? white : navy); c.font("Helvetica-Bold", 22); c.text(x+16, y+22, val);
  });

  y -= 38;
  c.fill(navy); c.font("Helvetica-Bold", 13); c.text(M, y, "Détail par valeur");
  y -= 18;
  const R = [M+175, M+265, M+340, M+410, W-M-10];
  // en-têtes sur deux lignes
  const HEAD = [["VALEUR", "DE LA PIÈCE"], ["PIÈCES", "PAR ROULEAU"], ["VALEUR", "D'UN ROULEAU"],
                ["NOMBRE", "DE ROULEAUX"], ["NOMBRE", "DE PIÈCES"], ["MONTANT", "TOTAL"]];
  c.fill(soft); c.rect(M, y-34, W-2*M, 34);
  c.fill(grey); c.font("Helvetica-Bold", 7.5);
  HEAD.forEach(([a, b], j) => {
    if (j === 0) { c.text(M+10, y-14, a); c.text(M+10, y-24, b); }
    else { c.right(R[j-1], y-14, a); c.right(R[j-1], y-24, b); }
  });
  y -= 34;
  const rh = 32;
  for (const r of rows) {
    const q = counts[r.k] || 0, col = r.col, edge = col === "#E6E6E6" ? "#BBBBBB" : col;
    c.stroke(line); c.lw(0.6); c.line(M, y-rh, W-M, y-rh);
    const cy = y - rh/2 - 4;
    c.fill(col); c.stroke(edge); c.lw(1); c.rrect(M+10, y-rh/2-7, 22, 14, 3, true);
    c.fill(navy); c.font("Helvetica-Bold", 11); c.text(M+42, cy, r.lab);
    c.font("Helvetica", 11); c.fill("#333333");
    c.right(R[0], cy, String(r.n));
    c.right(R[1], cy, fr(cents(r)/100)+" €");
    const pw = 36, ph = 19, px = R[2]-pw+4, py = y-rh/2-ph/2;
    c.fill(col); c.stroke(edge); c.rrect(px, py, pw, ph, 9.5, true);
    c.fill(col === "#E6E6E6" || col === "#F2D230" ? navy : white); c.font("Helvetica-Bold", 11);
    c.center(px+pw/2, cy, String(q));
    c.font("Helvetica", 11); c.fill("#333333");
    c.right(R[3], cy, fr(r.n*q, 0));
    c.font("Helvetica-Bold", 11); c.fill(navy);
    c.right(R[4], cy, fr(q*cents(r)/100)+" €");
    y -= rh;
  }
  c.fill(navy); c.rect(M, y-34, W-2*M, 34);
  c.fill(white); c.font("Helvetica-Bold", 11.5);
  const cy = y-21;
  c.text(M+10, cy, "TOTAL");
  c.center(R[2]-14, cy, String(t.r));
  c.right(R[3], cy, fr(t.p, 0));
  c.right(R[4], cy, fr(t.v)+" €");
  y -= 34;

  y -= 44;
  c.fill(navy); c.font("Helvetica-Bold", 13); c.text(M, y, "Informations");
  y -= 28;
  const fw = (W-2*M-30)/2;
  [["Magasin", STORE], ["Compté par", WHO]].forEach(([lab, val], k) => {
    const x = M + k*(fw+30);
    c.fill(grey); c.font("Helvetica", 9); c.text(x, y, lab);
    c.fill(navy); c.font("Helvetica-Bold", 12); c.text(x, y-18, val);
    c.stroke(line); c.lw(0.8); c.line(x, y-26, x+fw, y-26);
  });
  c.fill(grey); c.font("Helvetica", 7.5);
  const foot = STORE + "  ·  Comptage des espèces du " + shortDate + "  ·  Document destiné à la comptabilité";
  c.center(W/2, 22, foot);

  // une page par photo
  (photos || []).forEach((ph, i) => {
    c.newPage();
    c.fill(navy); c.rect(0, H-70, W, 70);
    c.fill(white); c.font("Helvetica-Bold", 16); c.text(M, H-42, "Photos du comptage");
    c.font("Helvetica", 11); c.right(W-M, H-42, "Photo " + (i+1) + " sur " + photos.length + "  ·  " + longDate);
    const bx = M, by = 50, bwid = W - 2*M, bh = H - 70 - 24 - by;
    const s = Math.min(bwid / ph.w, bh / ph.h), iw = ph.w * s, ih = ph.h * s;
    c.image(ph.jpg, ph.w, ph.h, bx + (bwid - iw) / 2, by + (bh - ih) / 2 + (bh - ih) / 2, iw, ih);
    c.fill(grey); c.font("Helvetica", 7.5); c.center(W/2, 22, foot);
  });

  return {data: c.build("Comptage des especes - " + shortDate), name: "Comptage_especes_Mangos_Creteil_Soleil_" + shortDate.replace(/\//g, "-") + ".pdf"};
}


global.CashPdf = {
  COINS, fr, cents,
  totals: c => { counts = c; return totals(); },
  make: (c, dateStr, photos) => { counts = c; return makePdf(dateStr, photos); }
};
})(window);
