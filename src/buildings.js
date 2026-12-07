// Labo (dôme géodésique et complexe souterrain sur deux étages) et raffinerie à plasma.
// Les parties fixes sont pré-rendues (plus finement pour le labo, qu'on regarde en zoom) ;
// liquides, hologrammes, plasma et lumières sont animés à chaque image.
import { TAU, grad, lin, rrect, hash, makeCanvas, rgba, lite, vn, poly, clamp } from './util.js';
import { blitOre, blitGlow } from './sprites.js';
import { drawWorm, N } from './worm.js';
import { drawSnail } from './snail.js';
import { NEON, DS, RF as RFS, REFG } from './config.js';
import { art, scaled, onArt } from './art.js';

// Illustrations peintes (nuit cosmique) : dôme et raffinerie. Repères mesurés sur les images (fractions de largeur/hauteur).
const DOME = { w: 133, by: 3, tube: [-69, -29] }, REFI = { w: 66, x0: -33, by: 2, port: [0.666, 0.845, 0.09], emb: [0.587, 0.376], ant: [0.577, 0.01] };
const domeArt = () => NEON && art('dome'), refArt = () => NEON && art('raffinerie');
const img = (c, k, x, y, w, h, px) => { const cv = scaled(k, px); if (cv) c.drawImage(cv, x, y, w, h); };
onArt((k, e) => {
  if (k !== 'raffinerie' || !NEON) return;
  const h = (REFI.w * e.h) / e.w, top = REFI.by - h, cx = REFI.x0 + REFI.port[0] * REFI.w, cy = top + REFI.port[1] * h, r = REFI.port[2] * REFI.w;
  CH[0] = cx; CH[1] = cy; CH[2] = r;
  Object.assign(REFG, { cx, cy, r, ix: cx - 4, iy: cy, ox: cx - 9, oy: -2.5, top, smx: REFI.x0 + REFI.ant[0] * REFI.w, smy: top + 2 });
});

// Nuit cosmique : bâtiments plus grands, métal sombre teinté, verre et filets bleutés.
function tint(b, col) { const g = b.cv.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = col; g.fillRect(0, 0, b.cv.width, b.cv.height); g.globalCompositeOperation = 'source-over'; }

let K = 2, KL = 4, dB, dF, uB, uF, rB, rF;
function bake(k, x0, y0, w, h, fn) { const cv = makeCanvas(w * k, h * k), g = cv.getContext('2d'); g.setTransform(k, 0, 0, k, -x0 * k, -y0 * k); fn(g); return { cv, x0, y0, w, h }; }
const put = (c, b, ox, oy) => c.drawImage(b.cv, ox + b.x0, oy + b.y0, b.w, b.h);
export function bakeBuildings(k) {
  K = k; KL = Math.min(6, k * 2.4);
  dB = bake(KL * DS, -64, -100, 128, 110, domeBack); dF = bake(KL * DS, -64, -100, 128, 110, domeFront);
  uB = bake(KL, -62, -2, 160, UGH + 8, ugBack); uF = bake(KL, -62, -2, 160, UGH + 8, ugFront);
  rB = bake(K * 1.5 * RFS, -40, -104, 84, 110, refBack); rF = bake(K * 1.5 * RFS, -40, -104, 84, 110, refFront);
  if (NEON) { tint(dB, 'rgba(22,16,72,.5)'); tint(dF, 'rgba(60,120,255,.42)'); tint(uB, 'rgba(10,8,44,.58)'); tint(uF, 'rgba(40,80,210,.45)'); tint(rB, 'rgba(34,18,84,.5)'); tint(rF, 'rgba(120,90,255,.2)'); }
}
const metal = (g, y0, y1) => lin(g, 0, y0, 0, y1, [[0, '#eef4f6'], [0.45, '#a9b9bf'], [1, '#5b6a70']]);
const pearl = (g, x0, x1) => lin(g, x0, 0, x1, 0, [[0, '#ffffff'], [0.55, '#e3e8ec'], [1, '#aeb8c0']]);

/* ======================= Labo : dôme ======================= */
const RX = 54, RY = 78, DY = -10;
const dome = (g) => { g.beginPath(); g.ellipse(0, DY, RX, RY, 0, Math.PI, TAU); g.closePath(); };
const halfW = (y) => RX * Math.sqrt(Math.max(0, 1 - ((y - DY) / RY) ** 2));
function leaf(g, x, y, a, L, wd, col) {
  g.save(); g.translate(x, y); g.rotate(a);
  g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(L * 0.5, -wd, L, 0); g.quadraticCurveTo(L * 0.5, wd * 0.7, 0, 0); g.closePath();
  g.fillStyle = lin(g, 0, -wd, 0, wd, [[0, lite(col, 0.25).join ? rgba(lite(col, 0.25), 1) : col], [1, rgba(col.map((v) => v * 0.6), 1)]]); g.fill();
  g.strokeStyle = 'rgba(230,255,200,.35)'; g.lineWidth = 0.35; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(L * 0.5, -wd * 0.15, L * 0.95, 0); g.stroke();
  g.restore();
}
function domeBack(g) {
  g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(0, 2, 66, 5, 0, 0, TAU); g.fill();
  dome(g); g.fillStyle = grad(g, 0, -30, 6, 0, -20, 86, [[0, '#2e7d74'], [0.55, '#15423f'], [1, '#081f22']]); g.fill();
  g.save(); dome(g); g.clip();
  g.strokeStyle = 'rgba(108,234,255,.06)'; g.lineWidth = 0.5;
  for (let x = -54; x <= 54; x += 7) { g.beginPath(); g.moveTo(x, -90); g.lineTo(x, -10); g.stroke(); }
  // Sol du dôme.
  g.fillStyle = lin(g, 0, -16, 0, -10, [[0, '#9fb3b8'], [1, '#56676c']]); g.fillRect(-56, -16, 112, 6);
  // Jardin (gauche) : bac et feuillage.
  rrect(g, -48, -24, 30, 9, 2.5); g.fillStyle = metal(g, -24, -15); g.fill();
  for (let k = 0; k < 11; k++) leaf(g, -33 + (hash(k, 1) - 0.5) * 18, -23, -Math.PI / 2 + (hash(k, 2) - 0.5) * 2.4, 12 + hash(k, 3) * 12, 3 + hash(k, 4) * 2, [60 + k * 6, 150 + k * 6, 80]);
  // Tube de l'ascenseur (droite).
  g.fillStyle = 'rgba(115,237,255,.08)'; g.fillRect(30, -56, 12, 44);
  g.strokeStyle = 'rgba(144,247,255,.35)'; g.lineWidth = 0.6; g.strokeRect(30, -56, 12, 44);
  // Fond du réacteur central.
  rrect(g, -14, -66, 28, 52, 6); g.fillStyle = 'rgba(86,227,255,.08)'; g.fill();
  g.restore();
  // Socle et bandeau.
  rrect(g, -62, -13, 124, 14, 5); g.fillStyle = metal(g, -13, 1); g.fill();
  g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(-60, -12.6, 120, 0.6);
  g.fillStyle = '#1b2427'; g.fillRect(-58, -6.5, 116, 2.2);
}
function geodesic(g) {
  const rows = [-12, -26, -40, -53, -64, -73, -80, -85];
  const pts = rows.map((y, r) => { const hw = halfW(y), n = Math.max(1, 8 - r); return Array.from({ length: n + 1 }, (_, j) => [-hw + (2 * hw * j) / n + ((r % 2) * hw) / n * 0.5 * (j > 0 && j < n ? 1 : 0), y]); });
  pts.push([[0, DY - RY]]);
  // Facettes teintées.
  for (let r = 0; r < pts.length - 1; r++) for (let j = 0; j < pts[r].length - 1; j++) {
    const a = pts[r][j], b = pts[r][j + 1], up = pts[r + 1][Math.min(j, pts[r + 1].length - 1)];
    if (hash(r, j) < 0.35) { poly(g, [a, b, up]); g.fillStyle = `rgba(255,255,255,${0.04 + hash(j, r) * 0.08})`; g.fill(); }
  }
  g.strokeStyle = 'rgba(225,245,248,.8)'; g.lineWidth = 0.75; g.beginPath();
  for (let r = 0; r < pts.length - 1; r++) {
    const row = pts[r], nx = pts[r + 1];
    for (let j = 0; j < row.length - 1; j++) { g.moveTo(row[j][0], row[j][1]); g.lineTo(row[j + 1][0], row[j + 1][1]); }
    for (let j = 0; j < row.length; j++) { const t = nx.length === 1 ? 0 : (j / (row.length - 1)) * (nx.length - 1); const u = nx[Math.min(nx.length - 1, Math.floor(t))], v = nx[Math.min(nx.length - 1, Math.ceil(t))]; g.moveTo(row[j][0], row[j][1]); g.lineTo(u[0], u[1]); if (v !== u) { g.moveTo(row[j][0], row[j][1]); g.lineTo(v[0], v[1]); } }
  }
  g.stroke();
  g.fillStyle = '#d7e3e6'; for (const row of pts) for (const p of row) { g.beginPath(); g.arc(p[0], p[1], 0.7, 0, TAU); g.fill(); }
}
function domeFront(g) {
  // Capots du réacteur.
  rrect(g, -16, -70, 32, 6, 2.5); g.fillStyle = metal(g, -70, -64); g.fill();
  rrect(g, -16, -18, 32, 6, 2.5); g.fillStyle = metal(g, -18, -12); g.fill();
  g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(-11, -63, 1.4, 44);
  for (const x of [-14.5, 13]) { g.fillStyle = metal(g, -64, -18); g.fillRect(x, -64, 1.5, 46); }
  // Verre du dôme.
  dome(g); g.fillStyle = lin(g, 0, -88, 0, -10, [[0, 'rgba(235,255,255,.13)'], [1, 'rgba(200,240,240,.03)']]); g.fill();
  g.save(); dome(g); g.clip();
  g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.ellipse(-5, -12, 44, 70, 0, Math.PI * 1.1, Math.PI * 1.4); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 1; g.beginPath(); g.ellipse(-5, -12, 39, 64, 0, Math.PI * 1.12, Math.PI * 1.3); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.16)'; g.lineWidth = 2; g.beginPath(); g.ellipse(6, -12, 46, 70, 0, Math.PI * 1.72, Math.PI * 1.86); g.stroke();
  geodesic(g);
  g.restore();
  dome(g); g.strokeStyle = '#e8f1f3'; g.lineWidth = 1.6; g.stroke();
  // Porte coulissante.
  rrect(g, 44, -32, 9, 19, 2); g.fillStyle = 'rgba(20,60,60,.75)'; g.fill(); g.strokeStyle = '#dfe9ec'; g.lineWidth = 0.8; g.stroke();
  // Sas et antenne.
  rrect(g, -7, -92, 14, 7, 2.5); g.fillStyle = metal(g, -92, -85); g.fill();
  g.strokeStyle = '#9fb0b5'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(3, -92); g.lineTo(3, -98); g.stroke();
  // La plaque « LABORATOIRE » est dessinée par le rendu, en étiquette holographique.
}

/* ================= Labo : complexe souterrain ================= */
// Coordonnées locales : x = monde - LAB_X, y = profondeur sous la surface.
const UGX0 = -58, UGX1 = 94, FL1 = [10, 62], FL2 = [68, 120], FL3 = [126, 178], UGH = 180, ELX = [30, 42];
const TANKS3 = [{ x: -44, col: [90, 240, 230] }, { x: -24, col: [255, 170, 70] }, { x: -4, col: [200, 120, 255] }];
const TANKS1 = [{ x: -44, sp: 'worm', col: [86, 227, 255] }, { x: -22, sp: 'cells', col: [110, 230, 255] }, { x: 58, sp: 'snail', col: [150, 220, 255] }, { x: 80, sp: 'larva', col: [210, 220, 150] }];
function ugBack(g) {
  rrect(g, UGX0 - 2, 2, UGX1 - UGX0 + 4, UGH + 2, 10); g.fillStyle = '#1c2225'; g.fill();
  rrect(g, UGX0, 4, UGX1 - UGX0, UGH - 2, 9); g.fillStyle = lin(g, 0, 4, 0, UGH + 2, [[0, '#2f383c'], [1, '#1d2427']]); g.fill();
  for (const [y0, y1] of [FL1, FL2, FL3]) {
    rrect(g, UGX0 + 3, y0, UGX1 - UGX0 - 6, y1 - y0, 4);
    g.fillStyle = lin(g, 0, y0, 0, y1, [[0, '#0f3335'], [0.6, '#0b2729'], [1, '#081c1e']]); g.fill();
    g.strokeStyle = 'rgba(101,232,255,.05)'; g.lineWidth = 0.5;
    for (let x = UGX0 + 8; x < UGX1 - 4; x += 8) { g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y1); g.stroke(); }
    g.fillStyle = metal(g, y1 - 2, y1 + 6); g.fillRect(UGX0 + 3, y1 - 1, UGX1 - UGX0 - 6, 6);
    g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(UGX0 + 3, y1 - 1, UGX1 - UGX0 - 6, 0.5);
    g.fillStyle = '#2b3437'; g.fillRect(UGX0 + 3, y0, UGX1 - UGX0 - 6, 2.4);
  }
  // Cuves : fonds de verre.
  for (const t of TANKS1) { rrect(g, t.x - 8, 20, 16, 40, 4); g.fillStyle = rgba(t.col, 0.06); g.fill(); }
  // Baies de serveurs.
  for (const x of [-52, -38]) {
    rrect(g, x, 74, 12, 44, 1.5); g.fillStyle = lin(g, x, 0, x + 12, 0, [[0, '#2c3337'], [1, '#14191b']]); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = 0.4; for (let y = 78; y < 116; y += 4) { g.beginPath(); g.moveTo(x + 1, y); g.lineTo(x + 11, y); g.stroke(); }
  }
  // Projecteur d'hologramme.
  rrect(g, -4, 114, 20, 5, 2); g.fillStyle = metal(g, 114, 119); g.fill();
  g.fillStyle = '#163c3a'; g.beginPath(); g.ellipse(6, 114, 7, 1.4, 0, 0, TAU); g.fill();
  // Poste de travail.
  rrect(g, 48, 103, 42, 3, 1); g.fillStyle = metal(g, 103, 106); g.fill();
  g.fillStyle = '#4a575c'; g.fillRect(52, 106, 1.5, 13); g.fillRect(85, 106, 1.5, 13);
  for (const x of [52, 70]) { rrect(g, x, 82, 16, 12, 1.5); g.fillStyle = '#0a1416'; g.fill(); g.strokeStyle = '#5c6b70'; g.lineWidth = 0.8; g.stroke(); g.fillStyle = '#4a575c'; g.fillRect(x + 7, 94, 2, 9); }
  // Microscope.
  g.fillStyle = '#d9e2e6'; g.fillRect(86, 96, 2.4, 7); g.beginPath(); g.ellipse(88, 103, 3, 0.9, 0, 0, TAU); g.fill(); g.save(); g.translate(87.5, 96); g.rotate(-0.5); g.fillRect(-1, -6, 2, 7); g.restore();
  // Étage « Évolution » : trois colonnes de mutation, socle d'hologramme moléculaire, console.
  for (const t of TANKS3) { rrect(g, t.x - 8, 136, 16, 36, 4); g.fillStyle = rgba(t.col, 0.07); g.fill(); }
  rrect(g, 52, 170, 30, 5, 2); g.fillStyle = metal(g, 170, 175); g.fill();
  g.fillStyle = '#163c4a'; g.beginPath(); g.ellipse(67, 170, 11, 1.8, 0, 0, TAU); g.fill();
  // Gaine d'ascenseur.
  g.fillStyle = 'rgba(108,234,255,.07)'; g.fillRect(ELX[0], 4, ELX[1] - ELX[0], UGH - 4);
  g.strokeStyle = 'rgba(144,247,255,.25)'; g.lineWidth = 0.6; g.strokeRect(ELX[0], 4, ELX[1] - ELX[0], UGH - 4);
}
function ugFront(g) {
  for (const t of TANKS1) {
    rrect(g, t.x - 9.5, 16, 19, 5, 2); g.fillStyle = metal(g, 16, 21); g.fill();
    rrect(g, t.x - 9.5, 58, 19, 4.5, 2); g.fillStyle = metal(g, 58, 62.5); g.fill();
    g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(t.x - 6, 22, 1.2, 35);
  }
  for (const t of TANKS3) {
    rrect(g, t.x - 9.5, 132, 19, 5, 2); g.fillStyle = metal(g, 132, 137); g.fill();
    rrect(g, t.x - 9.5, 170, 19, 4.5, 2); g.fillStyle = metal(g, 170, 174.5); g.fill();
    g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(t.x - 6, 138, 1.2, 31);
  }
  // Garde-corps.
  g.strokeStyle = 'rgba(210,235,240,.55)'; g.lineWidth = 0.6;
  for (const y of [FL1[1], FL2[1], FL3[1]]) { g.beginPath(); g.moveTo(UGX0 + 4, y - 8); g.lineTo(UGX1 - 4, y - 8); for (let x = UGX0 + 8; x < UGX1 - 4; x += 10) { g.moveTo(x, y - 8); g.lineTo(x, y - 1); } g.stroke(); }
  // Reflets de la vitre de coupe.
  g.save(); rrect(g, UGX0, 4, UGX1 - UGX0, UGH - 2, 9); g.clip();
  g.fillStyle = 'rgba(255,255,255,.05)'; poly(g, [[UGX0, 4], [UGX0 + 40, 4], [UGX0 - 50, UGH + 2], [UGX0 - 90, UGH + 2]]); g.fill();
  g.fillStyle = 'rgba(255,255,255,.035)'; poly(g, [[UGX0 + 60, 4], [UGX0 + 74, 4], [UGX0 - 16, UGH + 2], [UGX0 - 30, UGH + 2]]); g.fill();
  g.restore();
  rrect(g, UGX0, 4, UGX1 - UGX0, UGH - 2, 9); g.strokeStyle = NEON ? 'rgba(110,200,255,.8)' : 'rgba(200,240,240,.35)'; g.lineWidth = 0.8; g.stroke();
  rrect(g, UGX0 - 2, 2, UGX1 - UGX0 + 4, UGH + 2, 10); g.strokeStyle = '#0d1113'; g.lineWidth = 1.2; g.stroke();
  // Plaques d'étage.
  for (const [t, y, x] of [["GÉNÉRATEUR D'ORGANISMES", FL1[0] + 4.6, 18], ['CENTRE DE CONTRÔLE', FL2[0] + 4.6, 18], ['ÉVOLUTION', FL3[0] + 4.6, 18]]) {
    g.font = '600 3.3px "Exo 2",ui-sans-serif,sans-serif'; const w = g.measureText(t).width + t.length * 0.25 + 7;
    rrect(g, x - w / 2, y - 2.9, w, 5.8, 1.6); g.fillStyle = 'rgba(6,20,28,.92)'; g.fill(); g.strokeStyle = 'rgba(110,225,255,.55)'; g.lineWidth = 0.35; g.stroke();
    g.fillStyle = '#c9f4ff'; g.textAlign = 'center'; g.textBaseline = 'middle'; if ('letterSpacing' in g) g.letterSpacing = '0.25px'; g.fillText(t, x, y + 0.2); if ('letterSpacing' in g) g.letterSpacing = '0px';
  }
}

/* ---------- Parties animées du labo ---------- */
function liquid(c, x0, top, w, h, col, T, i, sp) {
  c.save(); rrect(c, x0, top, w, h, 4); c.clip();
  const lv = top + 3 + Math.sin(T * 1.5 + i) * 0.6;
  c.fillStyle = lin(c, 0, lv, 0, top + h, [[0, rgba(lite(col, 0.35), 0.72)], [1, rgba(col.map((v) => v * 0.32), 0.92)]]); c.fillRect(x0, lv, w, top + h - lv);
  c.fillStyle = rgba(lite(col, 0.6), 0.8); c.fillRect(x0, lv, w, 0.5);
  c.globalCompositeOperation = 'lighter';
  blitGlow(c, col, x0 + w / 2, top + h * 0.55, h * 0.6, 0.35);
  c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 0.35;
  for (let k = 0; k < 6; k++) { const p = (T * 0.3 * (1 + k * 0.17) + hash(k, i)) % 1, by = top + h - 2 - p * (h - 6), bx = x0 + w / 2 + Math.sin(T * 2 + k * 1.7) * w * 0.28, r = 0.45 + hash(k, i + 3) * 0.6; c.globalAlpha = 1 - p; c.beginPath(); c.arc(bx, by, r, 0, TAU); c.stroke(); }
  c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  const cx = x0 + w / 2;
  if (sp === 'worm') { const Q = []; for (let j = 0; j < N; j++) Q.push([cx + Math.sin(j * 0.5 + T * 1.4) * w * 0.2, top + 6 + j * ((h - 12) / N) + Math.sin(T * 0.9 + i) * 0.8]); drawWorm(c, Q, T * 3, T, 0.08, w * 0.1); }
  else if (sp === 'cells') {
    for (let k = 0; k < 5; k++) { const px = cx + Math.sin(T * 0.6 + k * 2) * w * 0.25, py = top + 7 + k * (h - 12) / 5 + Math.sin(T + k) * 1, r = 1.4 + hash(k, 8) * 1.1; c.fillStyle = 'rgba(144,247,255,.35)'; c.beginPath(); c.arc(px, py, r, 0, TAU); c.fill(); c.strokeStyle = 'rgba(230,255,245,.6)'; c.lineWidth = 0.25; c.stroke(); c.fillStyle = 'rgba(40,140,110,.75)'; c.beginPath(); c.arc(px + r * 0.2, py - r * 0.1, r * 0.38, 0, TAU); c.fill(); }
  } else if (sp === 'snail') drawSnail(c, cx - 1.5, top + h * 0.62 + Math.sin(T * 0.9) * 1.2, 1, T * 1.6, T, null, K, w / 40);
  else if (sp === 'larva') { c.strokeStyle = 'rgba(4,14,16,.8)'; c.lineWidth = w * 0.24; c.lineCap = 'round'; c.beginPath(); c.arc(cx, top + h * 0.5 + Math.sin(T) * 1, w * 0.2, 0.5, 5.1); c.stroke(); }
  else if (sp === 'algae') {
    c.lineCap = 'round'; for (let k = 0; k < 5; k++) { const bx = x0 + 4 + k * (w - 8) / 4; c.strokeStyle = `rgba(${70 + k * 20},${160 + k * 12},70,.9)`; c.lineWidth = 0.9; c.beginPath(); c.moveTo(bx, top + h - 1); for (let s = 1; s <= 6; s++) c.lineTo(bx + Math.sin(T * 1.5 + k + s * 0.8) * s * 0.4, top + h - 1 - s * (h - 10) / 6 * (0.6 + hash(k, 2) * 0.4)); c.stroke(); }
  }
  c.restore();
}
function helix(c, x, y0, y1, T, col, sc = 1) {
  c.globalCompositeOperation = 'lighter';
  const A = col ? rgba(lite(col, 0.3), 0.95) : 'rgba(122,240,255,.95)', B = col ? rgba(lite(col, 0.6), 0.85) : 'rgba(255,140,210,.85)', L = col ? rgba(col, 0.35) : 'rgba(115,237,255,.3)';
  if (!col) { c.fillStyle = lin(c, 0, y1, 0, y0, [[0, 'rgba(86,227,255,.25)'], [1, 'rgba(86,227,255,0)']]); poly(c, [[x - 7, y1], [x + 7, y1], [x + 13, y0], [x - 13, y0]]); c.fill(); }
  else blitGlow(c, col, x, (y0 + y1) / 2, (y1 - y0) * 0.7, 0.3);
  const n = Math.round(22 * Math.max(0.6, sc));
  for (let k = 0; k < n; k++) {
    const y = y1 - 2 - (k / n) * (y1 - y0 - 4), a = T * 1.6 + k * 0.55, s = Math.sin(a), z = Math.cos(a), w = 9 * sc;
    const xa = x + s * w, xb = x - s * w;
    c.strokeStyle = L; c.lineWidth = 0.5; c.beginPath(); c.moveTo(xa, y); c.lineTo(xb, y); c.stroke();
    c.fillStyle = z > 0 ? A : B; c.beginPath(); c.arc(xa, y, (1.1 + 0.3 * z) * Math.max(0.7, sc), 0, TAU); c.fill();
    c.fillStyle = z > 0 ? B : A; c.beginPath(); c.arc(xb, y, (1.1 - 0.3 * z) * Math.max(0.7, sc), 0, TAU); c.fill();
  }
  c.globalCompositeOperation = 'source-over';
}
// Molécule holographique : atomes reliés qui tournent au-dessus du socle.
function holo(c, x, y, T) {
  c.globalCompositeOperation = 'lighter';
  c.fillStyle = lin(c, 0, y + 18, 0, y - 14, [[0, 'rgba(86,227,255,.28)'], [1, 'rgba(86,227,255,0)']]); poly(c, [[x - 9, y + 18], [x + 9, y + 18], [x + 16, y - 14], [x - 16, y - 14]]); c.fill();
  const P = []; for (let k = 0; k < 7; k++) { const a = T * 0.9 + k * 0.9, b = k * 2.1; P.push([x + Math.cos(a) * Math.cos(b) * 10, y + Math.sin(b) * 8, Math.sin(a)]); }
  c.strokeStyle = 'rgba(140,240,255,.6)'; c.lineWidth = 0.45; c.beginPath(); for (let k = 1; k < P.length; k++) { c.moveTo(P[0][0], P[0][1]); c.lineTo(P[k][0], P[k][1]); if (k > 1) { c.moveTo(P[k - 1][0], P[k - 1][1]); c.lineTo(P[k][0], P[k][1]); } } c.stroke();
  for (const [px, py, z] of P) { blitGlow(c, [90, 230, 255], px, py, 5, 0.4); c.fillStyle = z > 0 ? 'rgba(200,250,255,.95)' : 'rgba(120,200,255,.7)'; c.beginPath(); c.arc(px, py, 1.1 + z * 0.4, 0, TAU); c.fill(); }
  c.fillStyle = 'rgba(255,255,255,.95)'; c.beginPath(); c.arc(P[0][0], P[0][1], 1.6, 0, TAU); c.fill();
  c.globalCompositeOperation = 'source-over';
}
export function elevatorY(T) { const p = (T / 18) % 1, stops = [-16, 61, 119, 177], seg = Math.floor(p * 8), f = (p * 8) % 1; const order = [0, 0, 1, 2, 3, 3, 2, 1], a = stops[order[seg]], b = stops[order[(seg + 1) % 8]], e = f < 0.35 ? 0 : (f - 0.35) / 0.65; return a + (b - a) * (e * e * (3 - 2 * e)); }
// Labo souterrain peint : trois salles empilées, animées (portail, cuves, double hélice) et titrées.
const ROOMS = [
  { k: 'generateur', t: 'GÉNÉRATEUR D\'ORGANISMES', fl: FL1 },
  { k: 'controle', t: 'CENTRE DE CONTRÔLE', fl: FL2 },
  { k: 'evolution', t: 'ÉVOLUTION', fl: FL3 },
];
function ugArt(c, ox, oy, T) {
  c.save(); c.translate(ox, oy);
  const x0 = UGX0 - 2, w = UGX1 - UGX0 + 4;
  for (const R of ROOMS) {
    const e = art('salle_' + R.k), h = (w * e.h) / e.w, y = R.fl[0] - 4, X = (f) => x0 + w * f, Y = (f) => y + h * f;
    img(c, 'salle_' + R.k, x0, y, w, h, w * KL);
    c.globalCompositeOperation = 'lighter';
    if (R.k === 'generateur') {
      // Portail de génération qui tourne et respire, bulles dans les cuves.
      const px = X(0.735), py = Y(0.6), p = 0.75 + 0.25 * Math.sin(T * 2);
      blitGlow(c, [60, 230, 220], px, py, 16, 0.35 * p); blitGlow(c, [200, 255, 250], px, py, 5, 0.4 * p);
      c.strokeStyle = `rgba(120,255,240,${0.5 * p})`; c.lineWidth = 0.5; c.setLineDash([1.6, 2.4]); c.lineDashOffset = -T * 6; c.beginPath(); c.arc(px, py, 9.5, 0, TAU); c.stroke(); c.setLineDash([]);
      for (const f of [0.16, 0.3, 0.445]) bubbles(c, X(f), Y(0.36), Y(0.78), T, f * 9);
    } else if (R.k === 'controle') {
      blitGlow(c, [80, 220, 255], X(0.5), Y(0.5), 18, 0.18 + 0.08 * Math.sin(T * 1.7));
      helix(c, X(0.5), Y(0.26), Y(0.74), T, [90, 230, 255], 0.55);
      // Balayage des écrans.
      for (const f of [0.2, 0.8]) { const sy = Y(0.22) + ((T * 0.5 + f) % 1) * h * 0.22; c.fillStyle = 'rgba(120,230,255,.25)'; c.fillRect(X(f) - 9, sy, 18, 0.5); }
    } else {
      [[0.272, [90, 240, 230]], [0.5, [255, 170, 70]], [0.72, [200, 120, 255]]].forEach(([f, col], i) => { blitGlow(c, col, X(f), Y(0.55), 12, 0.22 + 0.1 * Math.sin(T * 1.5 + i * 2)); bubbles(c, X(f), Y(0.36), Y(0.78), T, i * 3 + 1); });
    }
    c.globalCompositeOperation = 'source-over';
    roomTag(c, X(0.5), y + 2.6, R.t, T);
  }
  c.restore();
}
function bubbles(c, x, y0, y1, T, sd) {
  for (let k = 0; k < 4; k++) { const p = (T * 0.3 * (1 + k * 0.2) + hash(k, sd)) % 1, by = y1 - p * (y1 - y0), bx = x + Math.sin(T * 2 + k * 1.9 + sd) * 2.2; c.fillStyle = `rgba(210,250,255,${0.55 * (1 - p)})`; c.beginPath(); c.arc(bx, by, 0.35 + hash(k, sd + 3) * 0.35, 0, TAU); c.fill(); }
}
function roomTag(c, x, y, t, T) {
  c.font = '600 3.4px "Exo 2",ui-sans-serif,sans-serif'; const w = c.measureText(t).width + 7, h = 5.4;
  rrect(c, x - w / 2, y - h / 2, w, h, 1.6); c.fillStyle = 'rgba(5,14,30,.82)'; c.fill();
  c.strokeStyle = `rgba(100,225,255,${0.5 + 0.2 * Math.sin(T * 2)})`; c.lineWidth = 0.35; c.stroke();
  c.fillStyle = '#dff8ff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, x, y + 0.2);
}
export function drawLab(c, ox, oy, T, camY, viewH, hot) {
  const vis0 = oy - 125 * DS < camY + viewH && oy + 10 > camY, vis1 = oy + UGH + 6 > camY && oy < camY + viewH;
  const ua = vis1 && NEON && art('salle_generateur') && art('salle_controle') && art('salle_evolution');
  if (ua) ugArt(c, ox, oy, T);
  else if (vis1) {
    put(c, uB, ox, oy);
    c.save(); c.translate(ox, oy);
    TANKS1.forEach((t, i) => liquid(c, t.x - 8, 20, 16, 40, t.col, T, i, t.sp));
    helix(c, 6, 74, 113, T);
    // Évolution : colonnes à double hélice colorée, molécule holographique qui tourne.
    TANKS3.forEach((t, i) => { liquid(c, t.x - 8, 136, 16, 36, t.col, T, i + 4, 'none'); helix(c, t.x, 140, 170, T * (0.8 + i * 0.2) + i, t.col, 0.42); });
    holo(c, 67, 152, T);
    // Écrans : courbes vivantes.
    for (const [x, k] of [[52, 0], [70, 1]]) {
      c.save(); c.beginPath(); c.rect(x + 1, 83, 14, 10); c.clip(); c.fillStyle = 'rgba(30,90,90,.5)'; c.fillRect(x + 1, 83, 14, 10);
      c.strokeStyle = k ? 'rgba(255,170,220,.9)' : 'rgba(101,232,255,.9)'; c.lineWidth = 0.5; c.beginPath();
      for (let i = 0; i <= 28; i++) { const xx = x + 1 + i * 0.5, v = k ? Math.sin(i * 0.5 - T * 3) * 2 + Math.sin(i * 1.3 + T) : (vn(i * 0.3 + T * 2, k) - 0.5) * 7; c.lineTo(xx, 88 + v); }
      c.stroke(); c.restore();
    }
    // Voyants des serveurs.
    for (const x of [-52, -38]) for (let y = 79; y < 116; y += 4) for (let j = 0; j < 3; j++) { const on = hash(((T * 4) | 0) + j, y + x) > 0.45; c.fillStyle = on ? (j === 2 ? '#ffb86b' : '#7fe6ff') : '#1f3a36'; c.fillRect(x + 2 + j * 2.4, y - 1.6, 1.4, 0.9); }
    // Ascenseur.
    const ey = elevatorY(T);
    if (ey > 4) {
    rrect(c, ELX[0] + 1, ey - 13, ELX[1] - ELX[0] - 2, 13, 2); c.fillStyle = 'rgba(220,250,250,.35)'; c.fill(); c.strokeStyle = '#e6f0f2'; c.lineWidth = 0.7; c.stroke();
    c.fillStyle = 'rgba(108,234,255,.6)'; c.fillRect(ELX[0] + 2, ey - 12.5, ELX[1] - ELX[0] - 4, 0.8);
    }
    c.restore();
    put(c, uF, ox, oy);
    c.save(); c.translate(ox, oy); c.globalCompositeOperation = 'lighter';
    for (const [y0] of [FL1, FL2, FL3]) for (let x = UGX0 + 14; x < UGX1 - 10; x += 26) { c.fillStyle = 'rgba(144,247,255,.9)'; c.fillRect(x - 5, y0 + 2.4, 10, 0.7); blitGlow(c, [101, 232, 255], x, y0 + 8, 14, 0.16); }
    c.globalCompositeOperation = 'source-over'; c.restore();
  }
  const da = domeArt();
  if (vis0 && da) {
    c.save(); c.translate(ox, oy); c.scale(DS, DS);
    const h = (DOME.w * da.h) / da.w;
    img(c, 'dome', -DOME.w / 2, DOME.by - h, DOME.w, h, DOME.w * DS * K * 1.5);
    // ADN qui tourne dans le tube, bulles qui montent.
    const [t0, t1] = DOME.tube;
    helix(c, 0, t0 + 3, t1 - 3, T);
    c.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 7; k++) { const p = (T * 0.25 * (1 + k * 0.13) + hash(k, 5)) % 1, by = t1 - 2 - p * (t1 - t0 - 6), bx = Math.sin(T * 1.7 + k * 2.1) * 8; c.fillStyle = `rgba(200,250,255,${0.6 * (1 - p)})`; c.beginPath(); c.arc(bx, by, 0.5 + hash(k, 9) * 0.6, 0, TAU); c.fill(); }
    c.globalCompositeOperation = 'source-over';
    c.restore();
  } else if (vis0) {
    c.save(); c.translate(ox, oy); c.scale(DS, DS);
    put(c, dB, 0, 0);
    if (NEON) { liquid(c, -13, -64, 26, 46, [60, 160, 255], T, 7, 'none'); helix(c, 0, -62, -20, T, [80, 220, 255], 0.9); }
    else liquid(c, -13, -64, 26, 46, [79, 224, 255], T, 7, 'worm');
    const ey = elevatorY(T);
    if (ey < 2) { rrect(c, 31, ey - 13, 10, 13, 2); c.fillStyle = 'rgba(220,250,250,.35)'; c.fill(); }
    put(c, dF, 0, 0);
    c.restore();
  }
}
// Lumières émissives, dessinées après la teinte de nuit.
export function drawLabLights(c, ox, oy, T, night, hot) {
  c.save(); c.translate(ox, oy); c.scale(DS, DS); c.globalCompositeOperation = 'lighter';
  if (domeArt()) {
    // Illustration : halo du dôme, tube qui pulse, voyant d'antenne.
    const p = 0.5 + 0.5 * Math.sin(T * 1.3);
    blitGlow(c, [120, 90, 255], 0, -50, 100, 0.1);
    blitGlow(c, [72, 222, 255], 0, -48, 60, 0.12 + p * 0.06 + (hot ? 0.12 + 0.08 * Math.sin(T * 5) : 0));
    blitGlow(c, [86, 227, 255], 0, -48, 20, 0.18 + p * 0.1);
    const on = (T * 1.2) % 1 < 0.5; if (on) blitGlow(c, [101, 232, 255], 0, -121, 6, 0.8);
    // Néons peints du dôme : ils respirent lentement et s'allument plus fort quand on peut entrer.
    const ne = art('neon_dome');
    if (ne) { const h = (DOME.w * ne.h) / ne.w; c.globalAlpha = 0.22 + 0.14 * p + (hot ? 0.2 + 0.1 * Math.sin(T * 5) : 0); img(c, 'neon_dome', -DOME.w / 2, DOME.by - h, DOME.w, h, DOME.w * DS * K * 1.5); c.globalAlpha = 1; }
    c.restore(); return;
  }
  if (NEON) {
    // Arêtes du dôme qui scintillent, anneau de base néon.
    blitGlow(c, [120, 90, 255], 0, -30, 95, 0.12);
    c.strokeStyle = `rgba(110,220,255,${0.35 + 0.15 * Math.sin(T * 1.4)})`; c.lineWidth = 0.9; c.beginPath(); c.ellipse(0, -10, 54, 78, 0, Math.PI, TAU); c.stroke();
    for (let k = 0; k < 9; k++) { const a = Math.PI + (k + 0.5) / 9 * Math.PI, tw = Math.max(0, Math.sin(T * 1.7 + k * 2.3)); if (tw > 0.6) blitGlow(c, [180, 240, 255], Math.cos(a) * 54, -10 + Math.sin(a) * 78, 7, (tw - 0.6) * 2); }
  }
  const p = 0.5 + 0.5 * Math.sin(T * 1.3);
  blitGlow(c, [72, 222, 255], 0, -40, 70, 0.08 + night * 0.28 + p * 0.03 + (hot ? 0.1 + 0.08 * Math.sin(T * 5) : 0));
  blitGlow(c, [86, 227, 255], 0, -40, 26, 0.1 + night * 0.35);
  for (let x = -54; x <= 54; x += 6) { const a = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(T * 2 - x * 0.12)); c.fillStyle = `rgba(86,227,255,${a * (0.5 + night * 0.5)})`; c.fillRect(x, -6.2, 3.6, 1.2); }
  const on = (T * 1.2) % 1 < 0.5; if (on) blitGlow(c, [101, 232, 255], 3, -99, 6, 0.8);
  c.fillStyle = on ? '#b8f2ff' : '#24566b'; c.beginPath(); c.arc(3, -99, 1.2, 0, TAU); c.fill();
  if (night > 0.05) { c.fillStyle = `rgba(115,237,255,${night * 0.35})`; c.fillRect(45, -31, 7, 17); blitGlow(c, [108, 234, 255], 48, -10, 22, night * 0.25); }
  c.restore();
}

/* ======================= Raffinerie ======================= */
const CH = [4, -50, 13]; // centre et rayon de la chambre (déplacés sur le portail de l'illustration quand elle est chargée)
const gun = (g, x0, x1) => lin(g, x0, 0, x1, 0, [[0, '#2a3238'], [0.22, '#6d7a84'], [0.42, '#a9b6bf'], [0.62, '#5d6a74'], [1, '#1d2328']]);
const pipe = (g, pts, w) => {
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (const [lw, col] of [[w + 1.2, '#14191d'], [w, '#5b6770'], [w * 0.45, '#9eabb3'], [w * 0.15, 'rgba(255,255,255,.55)']]) { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); }
};
const flange = (g, x, y, w, h) => { rrect(g, x - w / 2, y - h / 2, w, h, 0.8); g.fillStyle = lin(g, x - w / 2, 0, x + w / 2, 0, [[0, '#3a444b'], [0.5, '#b4c0c8'], [1, '#2a3136']]); g.fill(); };
function refBack(g) {
  g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.ellipse(2, 2, 44, 4.5, 0, 0, TAU); g.fill();
  // Tuyauteries arrière (droite).
  pipe(g, [[34, 0], [34, -58], [24, -66]], 3.4); pipe(g, [[40, 0], [40, -36], [24, -40]], 2.6);
  flange(g, 34, -30, 5.4, 2); flange(g, 40, -18, 4.6, 1.8); flange(g, 34, -52, 5.4, 2);
  // Convoyeur d'entrée (gauche) : rail métal, bande sombre, pieds.
  rrect(g, -38, -36, 22, 6, 2); g.fillStyle = gun(g, -38, -16); g.fill();
  poly(g, [[-36, -30], [-18, -30], [-22, -20], [-32, -20]]); g.fillStyle = lin(g, 0, -30, 0, -20, [[0, '#1c242a'], [1, '#0c1114']]); g.fill();
  g.strokeStyle = '#59656d'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-34, -20); g.lineTo(-35, 0); g.moveTo(-21, -20); g.lineTo(-20, 0); g.stroke();
  // Cuve principale : cylindre de métal brossé, chapeau bombé.
  rrect(g, -20, -86, 46, 80, 7); g.fillStyle = gun(g, -20, 26); g.fill();
  g.beginPath(); g.ellipse(3, -86, 23, 6, 0, Math.PI, TAU); g.fillStyle = gun(g, -20, 26); g.fill();
  g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(-20, -86, 46, 1.2);
  // Cerclages et rivets.
  for (const y of [-74, -24]) { g.fillStyle = lin(g, 0, y - 1.6, 0, y + 1.6, [[0, '#cfd9df'], [1, '#3a444b']]); g.fillRect(-21, y - 1.6, 48, 3.2); for (let x = -17; x <= 23; x += 5) { g.fillStyle = '#e2eaee'; g.beginPath(); g.arc(x, y, 0.45, 0, TAU); g.fill(); } }
  // Lignes de panneaux.
  g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 0.4; g.beginPath(); g.moveTo(-8, -72); g.lineTo(-8, -26); g.moveTo(16, -72); g.lineTo(16, -26); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.moveTo(-7.4, -72); g.lineTo(-7.4, -26); g.stroke();
  // Grille de ventilation rétroéclairée (bas).
  rrect(g, -12, -21, 26, 12, 2); g.fillStyle = '#0a1418'; g.fill();
  for (let y = -19.5; y < -9.5; y += 2.2) { g.fillStyle = '#3a464e'; g.fillRect(-11, y, 24, 1); }
  // Antennes et capteurs.
  for (let k = 0; k < 5; k++) { const x = -10 + k * 6, h = 8 + (k % 2) * 4; g.fillStyle = lin(g, x - 0.7, 0, x + 0.7, 0, [[0, '#59656d'], [0.5, '#dfe7eb'], [1, '#3b454c']]); g.fillRect(x - 0.7, -92 - h, 1.4, h + 4); g.fillStyle = '#c9d3d9'; g.fillRect(x - 1.2, -92 - h, 2.4, 1.2); }
  rrect(g, -14, -93, 34, 4, 1.5); g.fillStyle = gun(g, -14, 20); g.fill();
  // Logement du hublot : bague épaisse boulonnée.
  g.beginPath(); g.arc(CH[0], CH[1], CH[2] + 6, 0, TAU); g.fillStyle = lin(g, 0, CH[1] - 19, 0, CH[1] + 19, [[0, '#c3ced5'], [0.5, '#56626b'], [1, '#1c2328']]); g.fill();
  g.beginPath(); g.arc(CH[0], CH[1], CH[2] + 3, 0, TAU); g.fillStyle = '#10171b'; g.fill();
  for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU; g.fillStyle = '#e1e9ed'; g.beginPath(); g.arc(CH[0] + Math.cos(a) * (CH[2] + 4.6), CH[1] + Math.sin(a) * (CH[2] + 4.6), 0.55, 0, TAU); g.fill(); }
  g.beginPath(); g.arc(CH[0], CH[1], CH[2], 0, TAU); g.fillStyle = grad(g, CH[0], CH[1], 0, CH[0], CH[1], CH[2], [[0, '#0b2a3a'], [1, '#03080c']]); g.fill();
  // Socle lourd.
  rrect(g, -32, -8, 66, 9, 3); g.fillStyle = lin(g, 0, -8, 0, 1, [[0, '#3b444b'], [1, '#101417']]); g.fill();
  g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(-30, -7.6, 62, 0.5);
}
function refFront(g) {
  // Vitre du hublot : reflets.
  g.save(); g.beginPath(); g.arc(CH[0], CH[1], CH[2], 0, TAU); g.clip();
  g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 2; g.lineCap = 'round'; g.beginPath(); g.arc(CH[0], CH[1], CH[2] - 3, Math.PI * 1.08, Math.PI * 1.42); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 1; g.beginPath(); g.arc(CH[0], CH[1], CH[2] - 2, Math.PI * 0.1, Math.PI * 0.3); g.stroke();
  g.restore();
  g.beginPath(); g.arc(CH[0], CH[1], CH[2], 0, TAU); g.strokeStyle = '#d6e0e6'; g.lineWidth = 0.9; g.stroke();
  // Reflet vertical sur la cuve.
  g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(-14, -84, 2.2, 58);
  // Plateau de sortie en verre.
  rrect(g, 18, -16, 22, 2.6, 1.2); g.fillStyle = 'rgba(190,235,250,.5)'; g.fill(); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 0.4; g.stroke();
  g.fillStyle = '#7d8a92'; g.fillRect(38, -16, 1.4, 8);
  g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(-37, -36, 20, 0.6);
}
export function drawRefinery(c, ox, oy, T, f) {
  c.save(); c.translate(ox, oy); c.scale(RFS, RFS);
  const ra = refArt(), I = f.cur ? 1 : 0.35, col = f.cur ? lite(f.cur.o.c, 0.25) : [120, 220, 255];
  if (ra) {
    const h = (REFI.w * ra.h) / ra.w;
    img(c, 'raffinerie', REFI.x0, REFI.by - h, REFI.w, h, REFI.w * RFS * K * 1.5);
    // File d'attente : le brut tourne autour du portail avant d'y plonger.
    for (let k = 0; k < Math.min(6, f.queue.length); k++) { const a = T * 0.9 + (k / 6) * TAU; blitOre(c, 'raw', f.queue[k].o, CH[0] + Math.cos(a) * (CH[2] + 5), CH[1] + Math.sin(a) * (CH[2] + 5) * 0.9, 2.6, f.queue[k].v); }
  } else {
  put(c, rB, 0, 0);
  // Bande transporteuse animée.
  c.save(); poly(c, [[-36, -30], [-18, -30], [-22, -20], [-32, -20]]); c.clip(); c.strokeStyle = 'rgba(120,135,145,.5)'; c.lineWidth = 0.6;
  for (let k = 0; k < 8; k++) { const y = -30 + ((k * 2 + T * 6) % 12); c.beginPath(); c.moveTo(-36, y); c.lineTo(-18, y); c.stroke(); }
  c.restore();
  for (let k = 0; k < Math.min(6, f.queue.length); k++) blitOre(c, 'raw', f.queue[k].o, -33 + (k % 3) * 6, -33.5 - Math.floor(k / 3) * 3.4, 3, f.queue[k].v);
  }
  // Plasma.
  c.save(); c.beginPath(); c.arc(CH[0], CH[1], CH[2], 0, TAU); c.clip();
  c.globalCompositeOperation = 'lighter';
  blitGlow(c, col, CH[0], CH[1], CH[2] * 1.6, 0.55 * I + 0.15);
  for (let k = 0; k < 5; k++) { const a = T * (1.1 + k * 0.3) + k * 1.3; blitGlow(c, k % 2 ? col : [180, 140, 255], CH[0] + Math.cos(a) * CH[2] * 0.45, CH[1] + Math.sin(a * 0.9) * CH[2] * 0.45, CH[2] * 0.7, 0.35 * I + 0.08); }
  if (f.cur) {
    const fr = Math.floor(T * 16); c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 0.5;
    for (let i = 0; i < 4; i++) { c.beginPath(); let a = hash(fr * 7 + i, 1) * TAU, px = CH[0], py = CH[1]; c.moveTo(px, py); for (let s = 1; s <= 5; s++) { a += (hash(fr * 13 + i * 5 + s, 2) - 0.5) * 1.1; px = CH[0] + Math.cos(a) * CH[2] * s / 5; py = CH[1] + Math.sin(a) * CH[2] * s / 5; c.lineTo(px, py); } c.stroke(); }
    c.globalCompositeOperation = 'source-over';
    const r = 3.2 + Math.sin(T * 6) * 0.3; c.fillStyle = grad(c, CH[0] - 1, CH[1] - 1, 0, CH[0], CH[1], r, [[0, '#fff'], [0.5, rgba(lite(col, 0.5), 1)], [1, rgba(col, 0.9)]]); c.beginPath(); c.arc(CH[0], CH[1] + Math.sin(T * 2) * 0.6, r, 0, TAU); c.fill();
  }
  c.restore();
  if (!ra) put(c, rF, 0, 0);
  // Anneaux magnétiques.
  c.lineWidth = 0.8;
  for (let k = 0; k < 2; k++) { const a = T * (0.9 + k * 0.4) + k, sy = Math.abs(Math.sin(a)) * 0.9 + 0.1; c.strokeStyle = rgba(lite(col, 0.4), 0.35 + 0.4 * I); c.beginPath(); c.ellipse(CH[0], CH[1], CH[2] + 6 + k * 2.5, (CH[2] + 6 + k * 2.5) * sy, k ? 0.5 : -0.4, 0, TAU); c.stroke(); }
  // Progression.
  if (f.cur) { c.strokeStyle = 'rgba(108,234,255,.95)'; c.lineWidth = 1.4; c.lineCap = 'round'; c.beginPath(); c.arc(CH[0], CH[1], CH[2] + 4, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, f.prog)); c.stroke(); }
  for (let k = 0; k < Math.min(15, f.stock.length); k++) { const cc = k % 5, row = Math.floor(k / 5); blitOre(c, 'ref', f.stock[k].o, REFG.ox + cc * 4.2 + (row % 2) * 1.4, REFG.oy - row * 3, 2.2, 0); }
  c.restore();
}
export function drawRefineryLights(c, ox, oy, T, f, night) {
  c.save(); c.translate(ox, oy); c.scale(RFS, RFS); c.globalCompositeOperation = 'lighter';
  const col = f.cur ? lite(f.cur.o.c, 0.25) : [90, 210, 255], I = f.cur ? 1 : 0.35;
  const ra0 = refArt();
  if (ra0) {
    // Illustration : cœur cyan qui respire, emblème de cristal, halo de nuit.
    const h = (REFI.w * ra0.h) / ra0.w, ex = REFI.x0 + REFI.emb[0] * REFI.w, ey = REFI.by - h + REFI.emb[1] * h, p = 0.8 + 0.2 * Math.sin(T * 2.2), q = 0.85 + 0.15 * Math.sin(T * 1.6);
    blitGlow(c, [40, 200, 255], CH[0], CH[1], 22, (0.3 + I * 0.25) * p); blitGlow(c, [200, 250, 255], CH[0], CH[1], 6, 0.5 * p);
    blitGlow(c, [220, 80, 255], ex, ey, 16, 0.4 * q);
    blitGlow(c, col, CH[0], CH[1], 30, (0.1 + night * 0.2) * (0.5 + I * 0.5));
    // Néons peints de la raffinerie : pulsation lente, plus vive pendant le raffinage, scintillement bref de temps en temps.
    const ne = art('neon_raffinerie');
    if (ne) { const fl = Math.sin(T * 23) > 0.96 && Math.sin(T * 0.7) > 0.8 ? 0.6 : 1; c.globalAlpha = (0.2 + 0.12 * p + I * 0.18) * fl; img(c, 'neon_raffinerie', REFI.x0, REFI.by - h, REFI.w, h, REFI.w * RFS * K * 1.5); c.globalAlpha = 1; }
    c.restore(); return;
  }
  if (NEON) {
    // Portail : anneaux concentriques bleus autour du hublot, emblème de cristal violet au-dessus, tuyaux néon.
    const p = 0.8 + 0.2 * Math.sin(T * 2.2);
    blitGlow(c, [60, 140, 255], CH[0], CH[1], 40, 0.35 * p); blitGlow(c, [150, 200, 255], CH[0], CH[1], 12, 0.6 * p);
    for (let k = 0; k < 3; k++) { c.strokeStyle = `rgba(${k ? 120 : 190},${k ? 170 : 230},255,${(0.7 - k * 0.18) * p})`; c.lineWidth = 1.1 - k * 0.25; c.beginPath(); c.arc(CH[0], CH[1], CH[2] + 2 + k * 3.2, 0, TAU); c.stroke(); }
    c.strokeStyle = `rgba(200,140,255,${0.5 * p})`; c.lineWidth = 0.6; c.setLineDash([2, 3]); c.lineDashOffset = -T * 8; c.beginPath(); c.arc(CH[0], CH[1], CH[2] + 12, 0, TAU); c.stroke(); c.setLineDash([]);
    const ra = refArt(), q = 0.85 + 0.15 * Math.sin(T * 1.6);
    if (ra) {
      const h = (REFI.w * ra.h) / ra.w, ex = REFI.x0 + REFI.emb[0] * REFI.w, ey = REFI.by - h + REFI.emb[1] * h;
      blitGlow(c, [190, 100, 255], ex, ey, 26, 0.45 * q); blitGlow(c, [230, 180, 255], ex, ey, 8, 0.5 * q);
      blitGlow(c, col, CH[0], CH[1], 34, (0.12 + night * 0.25) * (0.5 + I * 0.5));
      c.restore(); return;
    }
    const ex = 4, ey = -76;
    blitGlow(c, [190, 100, 255], ex, ey, 20, 0.5 * q);
    for (const [dx, h, w] of [[0, 9, 2.6], [-3.2, 6, 1.8], [3.2, 6.5, 1.8]]) { c.fillStyle = `rgba(215,150,255,${0.9 * q})`; c.beginPath(); c.moveTo(ex + dx - w, ey + 3); c.lineTo(ex + dx - w, ey + 3 - h * 0.7); c.lineTo(ex + dx, ey + 3 - h); c.lineTo(ex + dx + w, ey + 3 - h * 0.7); c.lineTo(ex + dx + w, ey + 3); c.fill(); }
    c.fillStyle = 'rgba(255,240,255,.9)'; c.fillRect(ex - 0.4, ey - 4, 0.8, 5);
    c.strokeStyle = `rgba(190,110,255,${0.55 * p})`; c.lineWidth = 0.8; c.beginPath(); c.moveTo(34, 0); c.lineTo(34, -58); c.lineTo(24, -66); c.moveTo(40, 0); c.lineTo(40, -36); c.lineTo(24, -40); c.stroke();
  }
  blitGlow(c, col, CH[0], CH[1], 34, (0.12 + night * 0.25) * (0.5 + I * 0.5));
  const run = f.cur || f.queue.length;
  for (let x = -28; x <= 28; x += 4) { const a = run ? 0.5 + 0.5 * Math.sin(T * 6 - x * 0.3) : 0.35; c.fillStyle = `rgba(86,227,255,${a * (0.55 + night * 0.45)})`; c.fillRect(x, -3.4, 2.6, 0.9); }
  c.restore();
}
