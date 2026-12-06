// Le sous-sol : couches, texture, minerais enfouis, et creusage.
import { W, SURF, H, Y0, ORES, HOLES, LAB_X, LAB_UG, FX } from './config.js';
import { TAU, clamp, rgba, lite, shade, seeded, vn, fbm, makeCanvas } from './util.js';

export const inLab = (x, d, m = 0) => x < LAB_UG.x1 + m && d < LAB_UG.d + m;
export const surfAt = (x) => SURF + Math.sin(x * 0.031) * 2.2 + Math.sin(x * 0.011 + 1.3) * 3;
const SX = [], WB = [];
for (let x = 0; x <= W; x++) { SX.push(surfAt(x)); WB.push((vn(x * 0.025, 3.7) - 0.5) * 38 + (vn(x * 0.09, 9.1) - 0.5) * 9); }

// Humus, terre, argile, marne, schiste.
const LAY = [[0, [44, 30, 22]], [30, [86, 58, 40]], [300, [122, 74, 46]], [680, [112, 98, 84]], [1100, [58, 64, 80]]];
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
  g.setTransform(R, 0, 0, R, 0, -Y0 * R); g.fillStyle = darkG; g.fillRect(sx0 / R, sy0 / R + Y0, sw / R, sh / R);
  // Couche fixe ajoutée par le rendu (lueurs des galeries), cuite dans l'image pour ne pas la redessiner à chaque image.
  if (world.overlay) { g.save(); g.beginPath(); g.rect(sx0 / R, sy0 / R + Y0, sw / R, sh / R); g.clip(); world.overlay(g, sx0 / R, sy0 / R + Y0, sw / R, sh / R); g.restore(); }
}
// Recompose une zone déjà affichée (les bandes jamais vues le seront à leur première apparition).
export const recompose = (x0, y0, w, h) => compose(x0, y0, w, h, false);
const R0 = seeded(7), R1 = seeded(19); // R1 : décor seul, pour ne pas déplacer les minerais des sauvegardes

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
      E[o] = col[0] * k * 0.2 + 6; E[o + 1] = col[1] * k * 0.19 + 7; E[o + 2] = col[2] * k * 0.2 + 9; E[o + 3] = al;
    }
  }
  const soil = makeCanvas(W * R, h * R), cav = makeCanvas(W * R, h * R);
  const sx = soil.getContext('2d'), cx = cav.getContext('2d');
  tc.putImageData(A, 0, 0); sx.imageSmoothingQuality = 'high'; sx.drawImage(tmp, 0, 0, soil.width, soil.height);
  tc.putImageData(B, 0, 0); cx.imageSmoothingQuality = 'high'; cx.drawImage(tmp, 0, 0, cav.width, cav.height);
  // Parois de galerie : légère humidité sur la cavité.
  cx.setTransform(R, 0, 0, R, 0, -Y0 * R);
  for (let i = 0; i < 2600; i++) { const x = R0() * W, y = SURF + R0() * (H - SURF); cx.fillStyle = `rgba(255,220,190,${0.03 + R0() * 0.05})`; cx.fillRect(x, y, 0.6, 0.6); }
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
    sx.save(); sx.translate(x, y);
    sx.fillStyle = 'rgba(0,0,0,.35)'; sx.beginPath(); sx.ellipse(0, 1.5, 6 * sc, 2.2 * sc, 0, 0, TAU); sx.fill();
    for (let k = 0; k < n; k++) {
      const a = -Math.PI / 2 + (R1() - 0.5) * 1.6, L = (5 + R1() * 7) * sc, w = (1.4 + R1() * 1.2) * sc, bx = (R1() - 0.5) * 6 * sc;
      sx.save(); sx.translate(bx, 0); sx.rotate(a + Math.PI / 2);
      sx.beginPath(); sx.moveTo(-w, 0); sx.lineTo(-w, -L * 0.75); sx.lineTo(0, -L); sx.lineTo(w, -L * 0.75); sx.lineTo(w, 0); sx.closePath();
      const g = sx.createLinearGradient(-w, 0, w, 0); g.addColorStop(0, rgba(shade(col, 0.45), 0.95)); g.addColorStop(0.45, rgba(lite(col, 0.35), 0.95)); g.addColorStop(1, rgba(shade(col, 0.3), 0.95)); sx.fillStyle = g; sx.fill();
      sx.fillStyle = 'rgba(255,255,255,.55)'; sx.beginPath(); sx.moveTo(-w * 0.2, -L * 0.1); sx.lineTo(-w * 0.2, -L * 0.72); sx.lineTo(0, -L * 0.9); sx.lineTo(w * 0.1, -L * 0.72); sx.lineTo(w * 0.1, -L * 0.1); sx.closePath(); sx.globalAlpha = 0.35; sx.fill(); sx.globalAlpha = 1;
      sx.restore();
    }
    sx.restore();
  }
  // Racines, sauf sous les bâtiments.
  const br = [];
  for (let i = 0; i < 52; i++) { const x = R0() * W; if (x < LAB_UG.x1 + 4 || Math.abs(x - FX) < 34) continue; br.push([x, surfAt(x) + 1, Math.PI / 2 + (R0() - 0.5) * 0.7, 14 + R0() * 80, 0.35 + R0() * 0.5]); }
  sx.lineCap = 'round'; sx.lineJoin = 'round';
  while (br.length) {
    let [x, y, a, len, w] = br.pop();
    sx.strokeStyle = `rgba(208,172,122,${0.12 + w * 0.22})`; sx.lineWidth = w; sx.beginPath(); sx.moveTo(x, y);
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
  world.soil = soil; world.cav = cav; world.sx = sx;
  world.comp = makeCanvas(W * R, h * R); world.cx = world.comp.getContext('2d');
  darkG = world.cx.createLinearGradient(0, SURF + 20, 0, SURF + 1600); darkG.addColorStop(0, 'rgba(6,4,6,0)'); darkG.addColorStop(0.15, 'rgba(6,4,8,.28)'); darkG.addColorStop(1, 'rgba(4,4,10,.72)');
  bandOk = new Array(Math.ceil(h / BAND)).fill(false);
  // Minerais : plus nombreux et plus précieux en profondeur.
  for (let y = SURF + 16; y < H - 12; y += 10) {
    const d = y - SURF, lam = Math.min(4, 0.5 + d / 140);
    let n = Math.floor(lam) + (R0() < lam % 1 ? 1 : 0);
    while (n--) { const x = 10 + R0() * (W - 20), yy = y + R0() * 10; if (inLab(x, yy - SURF, 10)) { R0(); R0(); R0(); continue; } addOre(x, yy, pickOre(d, R0()), 4.2 + R0() * 1.8 + Math.min(4, d / 250)); }
  }
  addOre(HOLES[0] + 14, SURF + 50, ORES[0], 5.4);
  addOre(HOLES[0] - 20, SURF + 94, ORES[1], 5.2);
}

export function carve(x, y, r) {
  const sx = world.sx;
  sx.globalCompositeOperation = 'destination-out'; sx.beginPath(); sx.arc(x, y, r, 0, TAU); sx.fill();
  sx.globalCompositeOperation = 'source-atop'; sx.strokeStyle = 'rgba(16,8,4,.045)'; sx.lineWidth = 1.4; sx.beginPath(); sx.arc(x, y, r + 0.7, 0, TAU); sx.stroke();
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
