// Le sous-sol : couches, texture, minerais enfouis, et creusage.
import { W, SURF, H, Y0, ORES, HOLES, LAB_X, LAB_UG, LAB_GEN, FX, BEACH, NEON } from './config.js';
import { TAU, clamp, rgba, lite, shade, seeded, vn, fbm, makeCanvas } from './util.js';

export const inLab = (x, d, m = 0) => x < LAB_UG.x1 + m && d < LAB_UG.d + m;
const inLabGen = (x, d, m = 0) => x < LAB_GEN.x1 + m && d < LAB_GEN.d + m;
export const surfAt = (x) => SURF + Math.sin(x * 0.031) * 2.2 + Math.sin(x * 0.011 + 1.3) * 3;
const SX = [], WB = [];
for (let x = 0; x <= W; x++) { SX.push(surfAt(x)); WB.push((vn(x * 0.025, 3.7) - 0.5) * 38 + (vn(x * 0.09, 9.1) - 0.5) * 9); }

// Humus, terre, argile, marne, schiste.
// Calées sur les biomes : terreau, argile, grottes de cristal (marne mauve), nappe (roche bleutée), basalte.
// Plage : sable sec, sable mouillé, grès, récif fossile (gris-vert), grotte marine, basalte.
const LAY = BEACH ? [[0, [206, 168, 110]], [30, [168, 128, 84]], [300, [146, 108, 76]], [680, [86, 112, 116]], [950, [52, 80, 102]], [1200, [54, 42, 42]]]
  : NEON ? [[0, [24, 18, 18]], [30, [33, 24, 22]], [300, [40, 27, 25]], [680, [36, 27, 48]], [950, [22, 29, 46]], [1200, [40, 24, 22]]]
  : [[0, [44, 30, 22]], [30, [86, 58, 40]], [300, [122, 74, 46]], [680, [104, 90, 106]], [950, [62, 76, 92]], [1200, [54, 42, 42]]];
export function layerCol(d, x) {
  const w = d + (d > 20 ? WB[clamp(x | 0, 0, W)] : 0);
  let i = 0; while (i < LAY.length - 1 && w >= LAY[i + 1][0]) i++;
  const a = LAY[i][1];
  if (i < LAY.length - 1) { const b = LAY[i + 1][1], t = (w - (LAY[i + 1][0] - 18)) / 18; if (t > 0) return a.map((v, k) => v + (b[k] - v) * t); }
  return a;
}

export const world = { soil: null, cav: null, comp: null, sx: null, cx: null, R: 1, ores: [], bands: [], deco: [], overlay: null };
let darkG = null;
// Image finale du sous-sol = cavité + terre + assombrissement de profondeur, recomposée seulement là où l'on creuse.
const BAND = 96; let bandOk = [];
// Les bandes du sous-sol ne sont composées qu'au moment où elles deviennent visibles : démarrage immédiat.
export function ensureComp(y0, y1) {
  if (!world.comp) return;
  flushDirty(y0, y1);
  const b0 = Math.max(0, Math.floor((y0 - Y0) / BAND)), b1 = Math.min(bandOk.length - 1, Math.floor((y1 - Y0) / BAND));
  for (let b = b0; b <= b1; b++) if (!bandOk[b]) { bandOk[b] = true; compose(0, Y0 + b * BAND, W, BAND, true); }
}
function compose(x0, y0, w, h, force) {
  if (!force) { const b0 = Math.floor((y0 - Y0) / BAND), b1 = Math.floor((y0 + h - Y0) / BAND); let any = false; for (let b = Math.max(0, b0); b <= b1; b++) if (bandOk[b]) any = true; if (!any) return; }
  const g = world.cx, R = world.R, sx0 = Math.max(0, Math.floor((x0) * R)), sy0 = Math.max(0, Math.floor((y0 - Y0) * R));
  const sw = Math.min(world.comp.width - sx0, Math.ceil(w * R) + 2), sh = Math.min(world.comp.height - sy0, Math.ceil(h * R) + 2); if (sw <= 0 || sh <= 0) return;
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(sx0, sy0, sw, sh);
  g.drawImage(world.cav, sx0, sy0, sw, sh, sx0, sy0, sw, sh); g.drawImage(world.soil, sx0, sy0, sw, sh, sx0, sy0, sw, sh);
  g.setTransform(R, 0, 0, R, 0, -Y0 * R); if (!NEON) { g.fillStyle = darkG; g.fillRect(sx0 / R, sy0 / R + Y0, sw / R, sh / R); }
  // Couche fixe ajoutée par le rendu (lueurs des galeries), cuite dans l'image pour ne pas la redessiner à chaque image.
  if (world.overlay) { g.save(); g.beginPath(); g.rect(sx0 / R, sy0 / R + Y0, sw / R, sh / R); g.clip(); world.overlay(g, sx0 / R, sy0 / R + Y0, sw / R, sh / R); g.restore(); }
}
// Recompose une zone déjà affichée (les bandes jamais vues le seront à leur première apparition).
export const recompose = (x0, y0, w, h) => compose(x0, y0, w, h, false);
const R0 = seeded(7), R1 = seeded(19), R2 = seeded(31); // R1 : décor seul, pour ne pas déplacer les minerais des sauvegardes

export function pickOre(d, r) {
  let tot = 0;
  const ws = ORES.map((o) => { if (d < o.d) return 0; let w = o.w * Math.min(3, 1 + (d - o.d) / 260); if (o.v < 10) w *= Math.max(0.15, 1 - d / 800); tot += w; return w; });
  let q = r * tot; for (let i = 0; i < ws.length; i++) { q -= ws[i]; if (q <= 0) return ORES[i]; }
  return ORES[0];
}
export function addOre(x, y, o, r) {
  const id = world.ores.length;
  world.ores.push({ x, y, o, r, v: (R0() * 4) | 0, sd: R0() * 100, tk: 0, rv: 0, rt: -9, cl: -1 });
  const b = Math.floor((y - SURF) / 20); (world.bands[b] = world.bands[b] || []).push(id);
}
export function nearOres(x, y, rad, f) {
  const b0 = Math.floor((y - rad - SURF) / 20), b1 = Math.floor((y + rad - SURF) / 20);
  for (let b = b0; b <= b1; b++) { const L = world.bands[b]; if (L) for (const i of L) { const o = world.ores[i]; if (Math.abs(o.x - x) < rad + o.r && Math.abs(o.y - y) < rad + o.r) f(o, i); } }
}

export function genWorld(R) {
  world.R = R;
  // Texture de base calculée à demi-résolution (4 fois moins de pixels), puis agrandie avec lissage.
  const h = H - Y0, hw = W >> 1, hh = Math.ceil(h / 2), tmp = makeCanvas(hw, hh), tc = tmp.getContext('2d');
  const A = tc.createImageData(hw, hh), B = tc.createImageData(hw, hh), D = A.data, E = B.data;
  // Bruit basse fréquence sur une grille de 8 unités, interpolé : même rendu, bien moins de calculs.
  const GS = 8, gw = Math.ceil(W / GS) + 2, gh = Math.ceil(h / GS) + 2, FN = new Float32Array(gw * gh);
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) FN[j * gw + i] = fbm(i * GS * 0.05, (j * GS + Y0) * 0.05);
  const fbmAt = (x, y) => { const fx = x / GS, fy = (y - Y0) / GS, i = fx | 0, j = fy | 0, tx = fx - i, ty = fy - j, k = j * gw + i, a = FN[k] + (FN[k + 1] - FN[k]) * tx, b = FN[k + gw] + (FN[k + gw + 1] - FN[k + gw]) * tx; return a + (b - a) * ty; };
  for (let yy = 0; yy < hh; yy++) {
    const wy = yy * 2 + Y0;
    for (let xx = 0; xx < hw; xx++) {
      const x = xx * 2, d = wy - SX[x]; if (d < -2) continue;
      const o = (yy * hw + xx) * 4, col = layerCol(d, x), n = fbmAt(x, wy), m = vn(x * 0.23, wy * 0.23);
      let k = 0.74 + n * 0.46 + (m - 0.5) * 0.18; if (d < 6) k *= 0.45 + 0.55 * Math.max(0, d) / 6;
      const al = clamp((d + 2) / 2, 0, 1) * 255;
      D[o] = col[0] * k; D[o + 1] = col[1] * k; D[o + 2] = col[2] * k; D[o + 3] = al;
      if (NEON) { const q = 0.45 + n * 0.8 + (m - 0.5) * 0.3; E[o] = 6 + 14 * q; E[o + 1] = 30 + 70 * q; E[o + 2] = 110 + 120 * q; }
      else { E[o] = col[0] * k * 0.2 + 6; E[o + 1] = col[1] * k * 0.19 + 7; E[o + 2] = col[2] * k * 0.2 + 9; }
      E[o + 3] = al;
    }
  }
  const soil = makeCanvas(W * R, h * R), cav = makeCanvas(W * R, h * R);
  const sx = soil.getContext('2d'), cx = cav.getContext('2d');
  tc.putImageData(A, 0, 0); sx.imageSmoothingQuality = 'high'; sx.drawImage(tmp, 0, 0, soil.width, soil.height);
  tc.putImageData(B, 0, 0); cx.imageSmoothingQuality = 'high'; cx.drawImage(tmp, 0, 0, cav.width, cav.height);
  // Parois de galerie : légère humidité sur la cavité.
  cx.setTransform(R, 0, 0, R, 0, -Y0 * R);
  for (let i = 0; i < 2600; i++) { const x = R0() * W, y = SURF + R0() * (H - SURF); cx.fillStyle = NEON ? `rgba(150,235,255,${0.18 + R0() * 0.5})` : `rgba(255,220,190,${0.03 + R0() * 0.05})`; cx.fillRect(x, y, 0.6, 0.6); }
  // Galeries bioluminescentes : courants plus clairs et paillettes dans la cavité (révélés en creusant).
  if (NEON) {
    const R3 = seeded(53); cx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 420; i++) { let x = R3() * W, y = SURF + R3() * (H - SURF), a = R3() * TAU; cx.strokeStyle = `rgba(60,170,255,${0.03 + R3() * 0.05})`; cx.lineWidth = 1 + R3() * 2.5; cx.beginPath(); cx.moveTo(x, y); for (let s2 = 0; s2 < 8; s2++) { a += (R3() - 0.5) * 0.8; x += Math.cos(a) * 4; y += Math.sin(a) * 4; cx.lineTo(x, y); } cx.stroke(); }
    for (let i = 0; i < 2200; i++) { const x = R3() * W, y = SURF + R3() * (H - SURF), r = 0.3 + R3() * 0.6; cx.fillStyle = R3() < 0.15 ? 'rgba(255,255,255,.9)' : `rgba(120,220,255,${0.4 + R3() * 0.5})`; cx.fillRect(x - r / 2, y - r / 2, r, r); }
    cx.globalCompositeOperation = 'source-over';
  }
  sx.setTransform(R, 0, 0, R, 0, -Y0 * R);
  const below = (x, y) => y - surfAt(x);
  // Grains : regroupés par teinte (quantifiée) pour un seul remplissage par couleur.
  const grains = new Map();
  for (let i = 0; i < 28000; i++) {
    const x = R0() * W, y = SURF + R0() * (H - SURF), d = below(x, y); if (d < 2) continue;
    const col = layerCol(d, x), l = R0() < 0.5 ? 1.35 : 0.6, s = 0.4 + R0() * 0.8;
    const key = col.map((v) => Math.min(255, Math.round((v * l) / 6) * 6)).join();
    let L = grains.get(key); if (!L) grains.set(key, (L = [])); L.push(x, y, s);
  }
  for (const [key, L] of grains) { sx.fillStyle = `rgba(${key},.4)`; sx.beginPath(); for (let k = 0; k < L.length; k += 3) sx.rect(L[k], L[k + 1], L[k + 2], L[k + 2]); sx.fill(); }
  for (let i = 0; i < 1500; i++) {
    const x = R0() * W, y = SURF + Math.pow(R0(), 0.85) * (H - SURF), d = below(x, y); if (d < 4) continue;
    const r = 0.7 + R0() * (d > 650 ? 4.2 : d > 300 ? 2.8 : 2), col = layerCol(d, x).map((v, k) => v * 0.55 + [150, 140, 128][k] * 0.45), rot = R0() * 3, e = 0.6 + R0() * 0.4;
    sx.save(); sx.translate(x, y); sx.rotate(rot);
    sx.fillStyle = 'rgba(0,0,0,.32)'; sx.beginPath(); sx.ellipse(0.5, 0.8, r, r * e, 0, 0, TAU); sx.fill();
    const g = sx.createRadialGradient(-r * 0.35, -r * 0.35 * e, 0, 0, 0, r * 1.1);
    g.addColorStop(0, rgba(lite(col, 0.4), 1)); g.addColorStop(0.6, rgba(col, 1)); g.addColorStop(1, rgba(shade(col, 0.55), 1));
    sx.fillStyle = g; sx.beginPath(); sx.ellipse(0, 0, r, r * e, 0, 0, TAU); sx.fill(); sx.restore();
  }
  // Strates : fines veines claires et sombres qui ondulent avec les couches.
  for (let i = 0; i < 34; i++) {
    const y0 = SURF + 40 + R1() * (H - SURF - 60), amp = 2 + R1() * 6, f = 0.01 + R1() * 0.02, ph = R1() * 9, light = R1() < 0.5;
    sx.strokeStyle = light ? `rgba(255,226,190,${0.04 + R1() * 0.05})` : `rgba(10,5,3,${0.12 + R1() * 0.12})`; sx.lineWidth = 0.6 + R1() * 1.6; sx.beginPath();
    for (let x = 0; x <= W; x += 6) { const y = y0 + Math.sin(x * f + ph) * amp + (WB[Math.min(W, x)] || 0) * 0.3; x ? sx.lineTo(x, y) : sx.moveTo(x, y); }
    sx.stroke();
  }
  // Grappes de cristaux décoratifs, de plus en plus nombreuses en profondeur ; leur halo est animé au rendu.
  const CRY = [[90, 230, 255], [170, 120, 255], [255, 196, 90], [120, 255, 210]];
  for (let i = 0; i < 30; i++) {
    const y = SURF + 220 + Math.pow(R1(), 0.85) * (H - SURF - 260), x = 12 + R1() * (W - 24), col = CRY[(R1() * (y > SURF + 800 ? 4 : 2)) | 0], n = 3 + ((R1() * 4) | 0), sc = 0.7 + R1() * 0.6 + (y - SURF) / 2400;
    if (inLab(x, y - SURF, 20)) continue;
    world.deco.push({ x, y, col, s: sc, ph: R1() * 9 });
    cluster(sx, x, y, col, sc, n, R1);
  }
  // Racines, sauf sous les bâtiments.
  const br = [];
  for (let i = 0; i < 52; i++) { const x = R0() * W; if (x < LAB_UG.x1 + 4 || Math.abs(x - FX) < 34) continue; br.push([x, surfAt(x) + 1, Math.PI / 2 + (R0() - 0.5) * 0.7, 14 + R0() * 80, 0.35 + R0() * 0.5]); }
  sx.lineCap = 'round'; sx.lineJoin = 'round';
  while (br.length) {
    let [x, y, a, len, w] = br.pop();
    sx.strokeStyle = NEON ? `rgba(120,96,130,${0.1 + w * 0.2})` : `rgba(208,172,122,${0.12 + w * 0.22})`; sx.lineWidth = w; sx.beginPath(); sx.moveTo(x, y);
    for (let s = 0; s < len; s += 2.5) {
      a += (R0() - 0.5) * 0.55; a += (Math.PI / 2 - a) * 0.04; x += Math.cos(a) * 2.5; y += Math.sin(a) * 2.5; sx.lineTo(x, y);
      if (w > 0.25 && R0() < 0.06) br.push([x, y, a + (R0() < 0.5 ? -1 : 1) * (0.5 + R0() * 0.6), len * 0.5 * R0() + 5, w * 0.6]);
    }
    sx.stroke();
  }
  // Halo de lumière du complexe souterrain sur la terre.
  { const g = sx.createRadialGradient(LAB_UG.x1 - 40, SURF + 60, 10, LAB_UG.x1 - 40, SURF + 60, 150); g.addColorStop(0, 'rgba(90,220,255,.18)'); g.addColorStop(1, 'rgba(90,220,255,0)'); sx.fillStyle = g; sx.fillRect(0, SURF, LAB_UG.x1 + 120, LAB_UG.d + 110); }
  { const g = sx.createLinearGradient(0, SURF, 0, SURF + 20); g.addColorStop(0, 'rgba(40,28,20,.5)'); g.addColorStop(1, 'rgba(40,28,20,0)'); sx.fillStyle = g; sx.fillRect(FX - 34, SURF - 4, 68, 24); }
  // Fossiles dans l'argile et la marne.
  for (let i = 0; i < 18; i++) {
    const x = 10 + R0() * (W - 20), y = SURF + 320 + R0() * 720, s = 0.8 + R0() * 0.7;
    sx.strokeStyle = 'rgba(234,218,186,.42)'; sx.lineWidth = 0.55; sx.beginPath();
    for (let th = 0; th < 4.4 * Math.PI; th += 0.2) { const r = (1 + th * 0.5) * s; sx.lineTo(x + Math.cos(th) * r, y + Math.sin(th) * r); }
    sx.stroke();
    for (let th = Math.PI; th < 4.4 * Math.PI; th += 0.7) { const r = (1 + th * 0.5) * s; sx.beginPath(); sx.moveTo(x + Math.cos(th) * r * 0.82, y + Math.sin(th) * r * 0.82); sx.lineTo(x + Math.cos(th) * r, y + Math.sin(th) * r); sx.stroke(); }
  }
  for (let i = 0; i < 40; i++) { const x = R0() * W, y = SURF + 700 + R0() * 380; sx.fillStyle = 'rgba(255,240,210,.06)'; sx.beginPath(); sx.ellipse(x, y, 30 + R0() * 60, 1.2 + R0() * 1.5, 0, 0, TAU); sx.fill(); }
  for (let i = 0; i < 80; i++) {
    let x = R0() * W, y = SURF + 1120 + R0() * 520, a = R0() * TAU;
    sx.strokeStyle = 'rgba(18,20,26,.65)'; sx.lineWidth = 0.6; sx.beginPath(); sx.moveTo(x, y);
    for (let s = 0; s < 8; s++) { a += (R0() - 0.5) * 1.2; x += Math.cos(a) * 4; y += Math.sin(a) * 4; sx.lineTo(x, y); }
    sx.stroke();
  }
  biomes(sx);
  world.soil = soil; world.cav = cav; world.sx = sx;
  world.comp = makeCanvas(W * R, h * R); world.cx = world.comp.getContext('2d');
  darkG = world.cx.createLinearGradient(0, SURF + 20, 0, SURF + 1600); darkG.addColorStop(0, 'rgba(6,4,6,0)'); darkG.addColorStop(0.15, 'rgba(6,4,8,.28)'); darkG.addColorStop(1, 'rgba(6,4,8,.6)');
  bandOk = new Array(Math.ceil(h / BAND)).fill(false);
  // Minerais : plus nombreux et plus précieux en profondeur.
  for (let y = SURF + 16; y < H - 12; y += 10) {
    const d = y - SURF, lam = Math.min(4, 0.5 + d / 140);
    let n = Math.floor(lam) + (R0() < lam % 1 ? 1 : 0);
    while (n--) { const x = 10 + R0() * (W - 20), yy = y + R0() * 10; if (inLabGen(x, yy - SURF, 10)) { R0(); R0(); R0(); continue; } addOre(x, yy, pickOre(d, R0()), 4.2 + R0() * 1.8 + Math.min(4, d / 250)); }
  }
  addOre(HOLES[0] + 14, SURF + 50, ORES[0], 5.4);
  addOre(HOLES[0] - 20, SURF + 94, ORES[1], 5.2);
  // Minerais recouverts par l'étage ajouté du complexe : retirés des bandes (index conservés pour les sauvegardes).
  for (let b = 0; b < world.bands.length; b++) { const L = world.bands[b]; if (L) world.bands[b] = L.filter((i) => { const o = world.ores[i]; return !inLab(o.x, o.y - SURF, 6); }); }
  if (NEON) {
    crystals();
    // Assombrissement de profondeur cuit dans la terre seule : les galeries gardent leur bleu vif.
    const sx = world.sx, g = sx.createLinearGradient(0, SURF + 20, 0, SURF + 1600); g.addColorStop(0, 'rgba(4,3,8,0)'); g.addColorStop(0.15, 'rgba(4,3,8,.3)'); g.addColorStop(1, 'rgba(4,3,8,.62)');
    sx.globalCompositeOperation = 'source-atop'; sx.fillStyle = g; sx.fillRect(0, SURF, W, H - SURF); sx.globalCompositeOperation = 'source-over';
  }
}

// Nuit cosmique : grandes grappes de cristaux lumineux enchâssées dans la terre (générateur à part, décor seul).
const BIG = [[176, 96, 255], [255, 170, 60], [70, 150, 255], [90, 230, 255], [236, 110, 255]];
function crystals() {
  const R = seeded(71), sx = world.sx, K = world.R;
  for (let i = 0; i < 30; i++) {
    const y = SURF + 60 + Math.pow(R(), 1.25) * (H - SURF - 110), x = 18 + R() * (W - 36), col = BIG[(R() * BIG.length) | 0], sc = 2.3 + R() * 1.6 + (y - SURF) / 1400, n = 8 + ((R() * 5) | 0);
    if (inLab(x, y - SURF, 30) || Math.abs(x - FX) < 44 && y < SURF + 70) { R(); continue; }
    // Roche éclairée autour de la grappe (dans la terre), grappe elle-même en image à part : les galeries ne l'effacent pas.
    const g = sx.createRadialGradient(x, y - 4 * sc, 0, x, y - 4 * sc, 18 * sc); g.addColorStop(0, rgba(col, 0.26)); g.addColorStop(1, rgba(col, 0));
    sx.fillStyle = g; sx.fillRect(x - 18 * sc, y - 22 * sc, 36 * sc, 36 * sc);
    const bw = 30 * sc, bh = 26 * sc, cv = makeCanvas(Math.ceil(bw * K), Math.ceil(bh * K)), cg = cv.getContext('2d');
    cg.setTransform(K, 0, 0, K, bw / 2 * K, (bh - 5 * sc) * K); cluster(cg, 0, 0, col, sc, n, R);
    // Cœur lumineux qui transparaît dans les prismes.
    cg.globalCompositeOperation = 'source-atop'; const gl = cg.createRadialGradient(0, -6 * sc, 0, 0, -6 * sc, 12 * sc); gl.addColorStop(0, rgba(lite(col, 0.55), 0.85)); gl.addColorStop(0.5, rgba(col, 0.35)); gl.addColorStop(1, rgba(col, 0)); cg.fillStyle = gl; cg.fillRect(-15 * sc, -21 * sc, 30 * sc, 26 * sc); cg.globalCompositeOperation = 'source-over';
    world.deco.push({ x, y, col, s: sc * 1.15, ph: R() * 9, t: 'big', img: cv, iw: bw, ih: bh, oy: bh - 5 * sc });
  }
}
// Grappe de cristaux (n prismes) posée en (x, y).
function cluster(sx, x, y, col, sc, n, R) {
  sx.save(); sx.translate(x, y);
  sx.fillStyle = 'rgba(0,0,0,.35)'; sx.beginPath(); sx.ellipse(0, 1.5, 6 * sc, 2.2 * sc, 0, 0, TAU); sx.fill();
  for (let k = 0; k < n; k++) {
    const a = -Math.PI / 2 + (R() - 0.5) * 1.6, L = (5 + R() * 7) * sc, w = (1.4 + R() * 1.2) * sc, bx = (R() - 0.5) * 6 * sc;
    prism(sx, bx, 0, a, L, w, col);
  }
  sx.restore();
}
function prism(sx, x, y, a, L, w, col) {
  sx.save(); sx.translate(x, y); sx.rotate(a + Math.PI / 2);
  sx.beginPath(); sx.moveTo(-w, 0); sx.lineTo(-w, -L * 0.75); sx.lineTo(0, -L); sx.lineTo(w, -L * 0.75); sx.lineTo(w, 0); sx.closePath();
  const g = sx.createLinearGradient(-w, 0, w, 0); g.addColorStop(0, rgba(shade(col, 0.45), 0.95)); g.addColorStop(0.45, rgba(lite(col, 0.35), 0.95)); g.addColorStop(1, rgba(shade(col, 0.3), 0.95)); sx.fillStyle = g; sx.fill();
  sx.fillStyle = 'rgba(255,255,255,.55)'; sx.beginPath(); sx.moveTo(-w * 0.2, -L * 0.1); sx.lineTo(-w * 0.2, -L * 0.72); sx.lineTo(0, -L * 0.9); sx.lineTo(w * 0.1, -L * 0.72); sx.lineTo(w * 0.1, -L * 0.1); sx.closePath(); sx.globalAlpha = 0.35; sx.fill(); sx.globalAlpha = 1;
  sx.restore();
}
// Décor propre à chaque biome, cuit une fois dans la texture (rien de plus à dessiner par image).
// Générateur séparé (R2) : les minerais des sauvegardes restent à leur place.
function biomes(sx) {
  const R = R2, rn = (a, b) => a + R() * (b - a), S = (d) => SURF + d, ok = (x, y) => !inLab(x, y - SURF, 16) && Math.abs(x - FX) > 40 || y > SURF + 140;
  sx.lineCap = 'round'; sx.lineJoin = 'round';
  // Terreau : réseaux de mycélium, filaments blancs ramifiés ponctués de nœuds.
  for (let i = 0; i < 16; i++) {
    const st = [[rn(8, W - 8), S(rn(18, 240)), R() * TAU, 26 + R() * 30]];
    if (!ok(st[0][0], st[0][1])) continue;
    sx.strokeStyle = 'rgba(244,236,218,.16)'; sx.lineWidth = 0.3; sx.beginPath();
    const dots = [];
    while (st.length) {
      let [x, y, a, len] = st.pop(); sx.moveTo(x, y);
      for (let s = 0; s < len; s += 2) { a += (R() - 0.5) * 0.9; x += Math.cos(a) * 2; y += Math.sin(a) * 2; sx.lineTo(x, y); if (R() < 0.07 && len > 8) { st.push([x, y, a + (R() - 0.5) * 2.4, len * 0.45]); dots.push(x, y); } }
    }
    sx.stroke(); sx.fillStyle = 'rgba(250,244,228,.32)'; sx.beginPath(); for (let k = 0; k < dots.length; k += 2) sx.rect(dots[k] - 0.35, dots[k + 1] - 0.35, 0.7, 0.7); sx.fill();
  }
  // Argile fossile : coquillages (côtes rayonnantes), squelettes de poissons, lentilles d'argile rouge.
  for (let i = 0; i < 26; i++) { const x = rn(10, W - 10), y = S(rn(310, 670)), r = rn(3, 6.5); sx.fillStyle = `rgba(150,82,52,${rn(0.12, 0.24)})`; sx.beginPath(); sx.ellipse(x, y, r * rn(4, 9), r * 0.7, rn(-0.15, 0.15), 0, TAU); sx.fill(); }
  for (let i = 0; i < 24; i++) {
    const x = rn(10, W - 10), y = S(rn(310, 670)), r = rn(2.4, 4.6), a = R() * TAU;
    sx.save(); sx.translate(x, y); sx.rotate(a);
    sx.fillStyle = 'rgba(226,206,172,.38)'; sx.beginPath(); sx.moveTo(0, 0); sx.arc(0, 0, r, -2.5, -0.64); sx.closePath(); sx.fill();
    sx.strokeStyle = 'rgba(120,80,52,.5)'; sx.lineWidth = 0.25; sx.beginPath(); for (let k = 0; k <= 6; k++) { const u = -2.5 + k * 0.31; sx.moveTo(0, 0); sx.lineTo(Math.cos(u) * r, Math.sin(u) * r); } sx.stroke();
    sx.fillStyle = 'rgba(226,206,172,.45)'; sx.fillRect(-0.8, -0.4, 1.6, 0.8); sx.restore();
  }
  for (let i = 0; i < 6; i++) {
    const x = rn(40, W - 40), y = S(rn(330, 650)), L = rn(18, 30), a = rn(-0.3, 0.3), f = R() < 0.5 ? 1 : -1;
    sx.save(); sx.translate(x, y); sx.rotate(a); sx.scale(f, 1);
    sx.strokeStyle = 'rgba(232,214,182,.42)'; sx.lineWidth = 0.55; sx.beginPath(); sx.moveTo(-L / 2, 0); sx.quadraticCurveTo(0, -1.5, L / 2, 0);
    for (let k = 1; k < 9; k++) { const u = -L / 2 + (k / 9) * L * 0.85, h = (2 + Math.sin((k / 9) * Math.PI) * 3.4); sx.moveTo(u, -1); sx.lineTo(u - 1.4, -h); sx.moveTo(u, -0.6); sx.lineTo(u - 1.4, h - 1); }
    sx.moveTo(-L / 2, 0); sx.lineTo(-L / 2 - 3.5, -2.6); sx.moveTo(-L / 2, 0); sx.lineTo(-L / 2 - 3.5, 2.6); sx.stroke();
    sx.fillStyle = 'rgba(232,214,182,.4)'; sx.beginPath(); sx.moveTo(L / 2 - 1, -2.4); sx.lineTo(L / 2 + 4.5, 0.2); sx.lineTo(L / 2 - 1, 2.4); sx.closePath(); sx.fill();
    sx.fillStyle = 'rgba(30,16,10,.7)'; sx.beginPath(); sx.arc(L / 2 + 1, -0.5, 0.6, 0, TAU); sx.fill(); sx.restore();
  }
  // Grottes de cristal : filons de quartz, géodes ouvertes tapissées de prismes, grappes supplémentaires.
  for (let i = 0; i < 22; i++) { let x = rn(0, W), y = S(rn(690, 940)), a = R() * TAU; sx.strokeStyle = `rgba(226,206,255,${rn(0.08, 0.18)})`; sx.lineWidth = rn(0.4, 1.1); sx.beginPath(); sx.moveTo(x, y); for (let s = 0; s < 10; s++) { a += (R() - 0.5) * 0.7; x += Math.cos(a) * 4; y += Math.sin(a) * 4; sx.lineTo(x, y); } sx.stroke(); }
  const GEO = [[176, 120, 255], [120, 220, 255], [236, 150, 255]];
  for (let i = 0; i < 7; i++) {
    const x = rn(30, W - 30), y = S(rn(705, 925)), rx = rn(10, 16), ry = rx * rn(0.62, 0.8), col = GEO[(R() * 3) | 0], n = 26, ph = R() * 9;
    const rad = Array.from({ length: n }, (_, k) => 1 + Math.sin(k * 0.9 + ph) * 0.08 + (R() - 0.5) * 0.12);
    const shape = (k0) => { sx.beginPath(); for (let k = 0; k <= n; k++) { const u = (k / n) * TAU, q = rad[k % n] * k0; k ? sx.lineTo(x + Math.cos(u) * rx * q, y + Math.sin(u) * ry * q) : sx.moveTo(x + Math.cos(u) * rx * q, y + Math.sin(u) * ry * q); } sx.closePath(); };
    // Coque de calcédoine en bandes, puis cavité sombre au fond coloré.
    sx.fillStyle = 'rgba(0,0,0,.4)'; shape(1.32); sx.fill();
    sx.fillStyle = 'rgba(222,214,204,.9)'; shape(1.22); sx.fill();
    sx.fillStyle = rgba(lite(col, 0.55), 0.85); shape(1.1); sx.fill();
    const g = sx.createRadialGradient(x, y - ry * 0.2, 0, x, y, rx); g.addColorStop(0, rgba(lite(col, 0.1), 1)); g.addColorStop(0.55, rgba(shade(col, 0.4), 1)); g.addColorStop(1, rgba(shade(col, 0.72), 1));
    sx.fillStyle = g; shape(1); sx.fill();
    // Pointes de cristal plantées dans la paroi, orientées vers le cœur, de tailles inégales.
    for (let k = 0; k < 34; k++) {
      const u = R() * TAU, q = rad[Math.floor((u / TAU) * n) % n] * 0.98, px = x + Math.cos(u) * rx * q, py = y + Math.sin(u) * ry * q, L = rx * rn(0.22, 0.5);
      prism(sx, px, py, Math.atan2(y - py, x - px), L, rn(0.8, 1.5), lite(col, R() * 0.3));
    }
    world.deco.push({ x, y: y + 5, col, s: rx / 12, ph: R() * 9 });
  }
  for (let i = 0; i < 14; i++) { const x = rn(12, W - 12), y = S(rn(690, 940)), col = GEO[(R() * 3) | 0], sc = rn(0.9, 1.5); cluster(sx, x, y, col, sc, 3 + ((R() * 4) | 0), R); world.deco.push({ x, y, col, s: sc, ph: R() * 9 }); }
  // Nappe phréatique : voile bleuté, roche ruisselante, poches d'eau à la surface lisse.
  { const g = sx.createLinearGradient(0, S(930), 0, S(1220)); g.addColorStop(0, 'rgba(60,150,210,0)'); g.addColorStop(0.25, 'rgba(60,150,210,.1)'); g.addColorStop(0.8, 'rgba(60,150,210,.1)'); g.addColorStop(1, 'rgba(60,150,210,0)'); sx.fillStyle = g; sx.fillRect(0, S(930), W, 290); }
  for (let i = 0; i < 60; i++) { const x = rn(0, W), y = S(rn(950, 1190)), L = rn(6, 22); sx.fillStyle = `rgba(150,215,255,${rn(0.05, 0.12)})`; sx.fillRect(x, y, 0.5, L); sx.beginPath(); sx.arc(x + 0.25, y + L, 0.6, 0, TAU); sx.fill(); }
  for (let i = 0; i < 9; i++) {
    const x = rn(30, W - 30), y = S(rn(965, 1180)), w = rn(14, 26), h = w * rn(0.45, 0.65);
    sx.fillStyle = 'rgba(10,20,30,.7)'; sx.beginPath(); sx.moveTo(x - w - 1.4, y - 1); sx.quadraticCurveTo(x, y + h * 2 + 2, x + w + 1.4, y - 1); sx.closePath(); sx.fill();
    const g = sx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, 'rgba(70,170,230,.95)'); g.addColorStop(1, 'rgba(14,48,86,.95)');
    sx.fillStyle = g; sx.beginPath(); sx.moveTo(x - w, y); sx.quadraticCurveTo(x, y + h * 2, x + w, y); sx.closePath(); sx.fill();
    sx.strokeStyle = 'rgba(200,245,255,.75)'; sx.lineWidth = 0.5; sx.beginPath(); sx.moveTo(x - w + 1, y); sx.lineTo(x + w - 1, y); sx.stroke();
    sx.strokeStyle = 'rgba(200,245,255,.22)'; sx.lineWidth = 0.35; sx.beginPath(); for (let k = 0; k < 3; k++) { const yy = y + 1.4 + k * 1.6, ww = w * (0.6 - k * 0.15); sx.moveTo(x - ww, yy); sx.lineTo(x + ww * 0.4, yy); } sx.stroke();
    world.deco.push({ x, y: y + h * 0.5, col: [80, 190, 255], s: w / 16, ph: R() * 9, t: 'eau' });
  }
  // Roche volcanique : chaleur montant du fond, éclats d'obsidienne, veines et poches de magma.
  { const g = sx.createLinearGradient(0, S(1180), 0, H); g.addColorStop(0, 'rgba(255,90,30,0)'); g.addColorStop(1, 'rgba(255,90,30,.2)'); sx.fillStyle = g; sx.fillRect(0, S(1180), W, H - S(1180)); }
  for (let i = 0; i < 34; i++) {
    const x = rn(6, W - 6), y = S(rn(1210, 1640)), r = rn(2, 4.5), a = R() * TAU;
    sx.save(); sx.translate(x, y); sx.rotate(a); sx.fillStyle = 'rgba(12,10,16,.9)'; sx.beginPath(); sx.moveTo(-r, r * 0.4); sx.lineTo(0, -r); sx.lineTo(r * 0.8, r * 0.6); sx.closePath(); sx.fill();
    sx.strokeStyle = 'rgba(170,180,220,.4)'; sx.lineWidth = 0.3; sx.beginPath(); sx.moveTo(-r * 0.5, 0); sx.lineTo(0, -r * 0.8); sx.stroke(); sx.restore();
  }
  for (let i = 0; i < 9; i++) {
    let x = rn(10, W - 10), y = S(rn(1220, 1620)), a = R() * TAU; const pts = [[x, y]];
    for (let s = 0; s < 16; s++) { a += (R() - 0.5) * 0.8; x = clamp(x + Math.cos(a) * 5, 2, W - 2); y = clamp(y + Math.sin(a) * 5, S(1205), H - 4); pts.push([x, y]); }
    const line = (w, st) => { sx.strokeStyle = st; sx.lineWidth = w; sx.beginPath(); pts.forEach(([u, v], k) => (k ? sx.lineTo(u, v) : sx.moveTo(u, v))); sx.stroke(); };
    line(7, 'rgba(255,90,30,.1)'); line(3.2, 'rgba(18,8,6,.85)'); line(1.4, 'rgb(240,96,32)'); line(0.5, 'rgb(255,214,120)');
    for (let k = 2; k < pts.length; k += 6) world.deco.push({ x: pts[k][0], y: pts[k][1], col: [255, 110, 40], s: rn(0.8, 1.2), ph: R() * 9, t: 'lave' });
  }
  for (let i = 0; i < 4; i++) {
    const x = rn(40, W - 40), y = S(rn(1420, 1620)), rx = rn(10, 18), ry = rx * 0.42;
    sx.fillStyle = 'rgba(20,8,6,.9)'; sx.beginPath(); sx.ellipse(x, y, rx + 2, ry + 1.8, 0, 0, TAU); sx.fill();
    const g = sx.createRadialGradient(x, y - ry * 0.3, 0, x, y, rx); g.addColorStop(0, 'rgb(255,236,150)'); g.addColorStop(0.35, 'rgb(255,150,50)'); g.addColorStop(0.8, 'rgb(190,46,20)'); g.addColorStop(1, 'rgb(70,14,8)');
    sx.fillStyle = g; sx.beginPath(); sx.ellipse(x, y, rx, ry, 0, 0, TAU); sx.fill();
    sx.strokeStyle = 'rgba(40,12,8,.75)'; sx.lineWidth = 0.6; sx.beginPath(); for (let k = 0; k < 5; k++) { const u = rn(-rx * 0.7, rx * 0.5); sx.moveTo(x + u, y + rn(-ry, ry) * 0.6); sx.lineTo(x + u + rn(3, 6), y + rn(-ry, ry) * 0.6); } sx.stroke();
    world.deco.push({ x, y, col: [255, 130, 40], s: rx / 9, ph: R() * 9, t: 'lave' });
  }
}

export function carve(x, y, r) {
  const sx = world.sx;
  sx.globalCompositeOperation = 'destination-out'; sx.beginPath(); sx.arc(x, y, r, 0, TAU); sx.fill();
  sx.globalCompositeOperation = 'source-atop'; sx.strokeStyle = NEON ? 'rgba(90,210,255,.06)' : 'rgba(16,8,4,.045)'; sx.lineWidth = NEON ? 2.4 : 1.4; sx.beginPath(); sx.arc(x, y, r + (NEON ? 1.1 : 0.7), 0, TAU); sx.stroke();
  sx.globalCompositeOperation = 'source-over';
  markDirty(x - r - 3, y - r - 3, r * 2 + 6, r * 2 + 6);
}
// Zones creusées en attente : regroupées, puis recomposées une seule fois par image (au moment du rendu).
// Une zone hors de l'écran invalide simplement sa bande, recomposée quand elle redeviendra visible.
const DIRTY = [];
function markDirty(x, y, w, h) {
  for (const d of DIRTY) if (x < d[2] + 10 && x + w > d[0] - 10 && y < d[3] + 10 && y + h > d[1] - 10) {
    d[0] = Math.min(d[0], x); d[1] = Math.min(d[1], y); d[2] = Math.max(d[2], x + w); d[3] = Math.max(d[3], y + h); return;
  }
  DIRTY.push([x, y, x + w, y + h]);
}
function flushDirty(y0, y1) {
  for (const d of DIRTY) {
    if (d[3] < y0 - 4 || d[1] > y1 + 4) { const b0 = Math.max(0, Math.floor((d[1] - Y0) / BAND)), b1 = Math.min(bandOk.length - 1, Math.floor((d[3] - Y0) / BAND)); for (let b = b0; b <= b1; b++) bandOk[b] = false; }
    else compose(d[0], d[1], d[2] - d[0], d[3] - d[1]);
  }
  DIRTY.length = 0;
}
