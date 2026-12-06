// Rendu procédural des espèces obtenues par fusion : taupe, serpent, fourmis, fourmilière.
import { TAU, grad, lin, hash, clamp, rgba } from './util.js';
import { SKINS, PATTERNS } from './config.js';
import { art, scaled, recolor } from './art.js';
import { drawChain } from './chain.js';
import { getK } from './sprites.js';

// Poses peintes : image fr de la planche k, largeur w (unités), centrée en (0, y0).
const frame = (c, k, fr, w, y0 = 0, ay = 0.5) => { const e = art(k); if (!e) return false; const cv = scaled(k, w * getK() * 1.5, fr), h = (w * e.h) / e.fw; c.drawImage(cv, -w / 2, y0 - h * ay, w, h); return true; };
// Robes du serpent : l'émeraude est l'illustration d'origine, les autres en sont des recolorations.
const SN = ['tete', 'gueule', 'corps', 'queue'];
function snakeParts(i) {
  const sk = SKINS[i] || SKINS[0], base = 'serpent_emeraude_';
  if (!art(base + 'corps')) return null;
  if (i === 0 || sk.k === 'emeraude') return { h: base + 'tete', b: base + 'corps', t: base + 'queue', o: base + 'gueule' };
  const P = {}; for (const n of SN) if (!recolor(base + n, 'serpent_' + sk.k + '_' + n, sk.p, sk.a, sk.b, sk.ir ? 0.35 : 0.2)) return null;
  return { h: 'serpent_' + sk.k + '_tete', b: 'serpent_' + sk.k + '_corps', t: 'serpent_' + sk.k + '_queue', o: 'serpent_' + sk.k + '_gueule' };
}

// Taupe d'Europe, de profil (tête vers +x). Corps fuselé sans cou, velours noir à reflets, long groin rose qui renifle,
// énormes pattes-pelles tournées vers l'extérieur qui creusent en brasse alternée, pattes arrière qui poussent.
// (x, y) : centre du corps ; a : orientation ; ph : phase de creusage ; s : échelle (1 = 16 cm) ; dark : ombre de profondeur ;
// act : intensité du mouvement (1 en creusage, faible au repos).
const HAIRS = []; // poils du velours, précalculés (position, longueur, clair ou sombre)
for (let i = 0; i < 110; i++) { const u = hash(i, 7), v = hash(i, 13); HAIRS.push([-9.6 + u * 20, -6 + v * 11.6, 0.7 + hash(i, 3) * 0.7, v]); }
function moleBody(c) {
  c.beginPath(); c.moveTo(-10.2, 0.8);
  c.bezierCurveTo(-10.6, -3.6, -6.4, -6.2, -0.6, -6.1);
  c.bezierCurveTo(4.6, -6, 8.4, -4.4, 10.2, -2.6);
  c.bezierCurveTo(11.2, -1.8, 11.6, -0.6, 11.4, 0.4);
  c.bezierCurveTo(11.1, 1.8, 9.6, 2.8, 7.6, 4);
  c.bezierCurveTo(4.4, 5.9, -1.6, 6.3, -5.6, 5.6);
  c.bezierCurveTo(-8.6, 5, -10.1, 3.2, -10.2, 0.8);
  c.closePath();
}
export function drawMole(c, x, y, a, ph, T, s = 1, dark = 0, act = 1) {
  if (art('taupe')) {
    c.save(); c.translate(x, y); c.rotate(a); c.scale(s, Math.cos(a) < 0 ? -s : s);
    const fr = act > 0.5 ? ((Math.floor(ph * 1.2) % 4) + 4) % 4 : 0, br = act > 0.5 ? 0 : Math.sin(T * 1.6) * 0.15;
    frame(c, 'taupe', fr, 17 + br, 0.8);
    c.restore(); return;
  }
  c.save(); c.translate(x, y); c.rotate(a); c.scale(s, Math.cos(a) < 0 ? -s : s);
  const p = ph * 1.5, A = Math.max(0.15, act);
  const pull = Math.sin(p), str = 1 + 0.035 * pull * A, sq = 1 / Math.sqrt(str);
  const sniff = Math.sin(T * 17) * Math.max(0, Math.sin(T * 1.3)) * 0.35;
  // Brasse : chaque pelle part loin devant le groin et repousse la terre le long du flanc.
  const sweep = (o) => { const u = (Math.sin(p + o) + 1) / 2, e = u * u * (3 - 2 * u); return -0.95 + e * 2.1 * A + (1 - A) * 0.6; };
  const arm = (o) => { const g = sweep(o); return [6.4 + Math.cos(g) * 4.6, 2.2 + Math.sin(g) * 2.4 + 0.8, g]; };
  // Mottes de terre repoussées sous le ventre, derrière le corps.
  if (act > 0.5) {
    for (let k = 0; k < 3; k++) {
      const u = ((p / TAU + k / 3) % 1 + 1) % 1, ox = 4 - u * 13, oy = 5.8 + Math.sin(u * Math.PI) * 1.6;
      c.fillStyle = `rgba(92,64,42,${(1 - u) * 0.85})`; c.beginPath(); c.arc(ox, oy, 0.55 + (k % 2) * 0.25, 0, TAU); c.fill();
    }
  }
  // Patte-pelle éloignée (derrière le corps, plus sombre).
  { const [px, py, g] = arm(Math.PI); spade(c, px - 0.6, py - 0.4, g + 0.25, 0.86, 0.45); }
  // Pied arrière éloigné.
  foot(c, -6.4 + Math.sin(p + Math.PI) * 0.9 * A, 4.6, 0.4, 0.4);
  c.save(); c.scale(str, sq);
  // Queue : courte, épaisse, qui frétille.
  const tw = Math.sin(T * 5.2) * 0.35 + Math.sin(p) * 0.15;
  c.strokeStyle = '#2b2730'; c.lineWidth = 1.5; c.lineCap = 'round';
  c.beginPath(); c.moveTo(-9.6, 0.4); c.quadraticCurveTo(-11.3, 0.2 + tw * 0.4, -12.2, -0.9 + tw); c.stroke();
  c.strokeStyle = 'rgba(210,190,200,.55)'; c.lineWidth = 0.18; c.beginPath(); c.moveTo(-12.2, -0.9 + tw); c.lineTo(-12.9, -1.5 + tw); c.moveTo(-12.1, -1 + tw); c.lineTo(-12.6, -1.9 + tw); c.stroke();
  // Corps : velours (dégradé), reflet sur le dos, poils, bord duveteux.
  moleBody(c);
  c.fillStyle = lin(c, 0, -6.2, 0, 6.2, [[0, '#5f5a68'], [0.32, '#36323d'], [0.75, '#1b1920'], [1, '#0d0c11']]); c.fill();
  c.save(); moleBody(c); c.clip();
  c.fillStyle = grad(c, -1.2, -4.4, 0, -1.2, -4.4, 8, [[0, 'rgba(225,220,240,.34)'], [0.45, 'rgba(200,195,220,.1)'], [1, 'rgba(200,195,220,0)']]);
  c.beginPath(); c.ellipse(-1.2, -4.4, 8.5, 2.6, -0.04, 0, TAU); c.fill();
  c.lineWidth = 0.22; c.lineCap = 'round';
  c.strokeStyle = 'rgba(205,200,222,.2)'; c.beginPath();
  for (const [hx, hy, l, v] of HAIRS) if (v < 0.5) { c.moveTo(hx, hy); c.lineTo(hx - l, hy - l * 0.2); }
  c.stroke();
  c.strokeStyle = 'rgba(0,0,0,.35)'; c.beginPath();
  for (const [hx, hy, l, v] of HAIRS) if (v >= 0.5) { c.moveTo(hx, hy); c.lineTo(hx - l, hy + l * 0.15); }
  c.stroke();
  // Ventre légèrement plus clair et ombre de contact.
  c.fillStyle = 'rgba(120,110,125,.12)'; c.beginPath(); c.ellipse(-1, 5.4, 7, 1.4, 0, 0, TAU); c.fill();
  c.restore();
  moleBody(c); c.setLineDash([0.25, 0.5]); c.lineWidth = 0.9; c.strokeStyle = 'rgba(70,66,78,.75)'; c.stroke(); c.setLineDash([]);
  c.lineWidth = 0.28; c.strokeStyle = 'rgba(190,186,206,.28)'; c.beginPath(); c.moveTo(-8.6, -3.2); c.bezierCurveTo(-6, -5.6, 2, -6.3, 8.6, -3.9); c.stroke();
  // Groin : long, rose, plissé, narines au bout ; il frémit.
  const tx = 15.4, ty = -0.6 + sniff;
  c.fillStyle = lin(c, 10, -2, tx, ty, [[0, '#c98a90'], [0.6, '#f0b2b4'], [1, '#ffd2cf']]);
  c.beginPath(); c.moveTo(10.2, -2.3); c.bezierCurveTo(12.4, -2.4, 14.2, -1.9 + sniff, tx, ty - 0.7);
  c.quadraticCurveTo(tx + 0.7, ty, tx, ty + 0.65); c.bezierCurveTo(14, ty + 1.2, 12.2, 1.1, 10.6, 1.4); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(150,80,90,.45)'; c.lineWidth = 0.16; c.beginPath();
  for (let k = 0; k < 4; k++) { const ux = 11.6 + k * 0.85; c.moveTo(ux, -1.9 + k * 0.08 + sniff * k * 0.2); c.quadraticCurveTo(ux + 0.25, -0.5, ux, 0.9 - k * 0.05); }
  c.stroke();
  c.fillStyle = '#e48d96'; c.beginPath(); c.ellipse(tx - 0.1, ty, 0.62, 0.72, 0, 0, TAU); c.fill();
  c.fillStyle = '#7d3640'; c.beginPath(); c.arc(tx + 0.12, ty - 0.24, 0.17, 0, TAU); c.arc(tx + 0.12, ty + 0.26, 0.17, 0, TAU); c.fill();
  // Vibrisses.
  c.strokeStyle = 'rgba(255,242,236,.6)'; c.lineWidth = 0.12; c.beginPath();
  for (const k of [-1.2, -0.4, 0.4, 1.1]) { c.moveTo(13.4, -0.3 + sniff * 0.6); c.quadraticCurveTo(15, -0.6 + k * 0.6, 16.6, -0.9 + k * 1.3 + sniff); }
  c.stroke();
  // Œil minuscule, presque caché dans le poil.
  c.fillStyle = '#020104'; c.beginPath(); c.ellipse(8.9, -2.35, 0.42, 0.34, -0.2, 0, TAU); c.fill();
  c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.arc(8.8, -2.48, 0.12, 0, TAU); c.fill();
  c.strokeStyle = 'rgba(60,56,66,.9)'; c.lineWidth = 0.3; c.beginPath(); c.moveTo(8.2, -2.9); c.quadraticCurveTo(8.9, -3.1, 9.6, -2.7); c.stroke();
  c.restore();
  // Pied arrière proche, puis patte-pelle proche (devant le corps).
  foot(c, -6 + Math.sin(p) * 0.9 * A, 4.9, 0.2, 0);
  { const [px, py, g] = arm(0); spade(c, px, py, g, 1, 0); }
  if (dark > 0) { c.save(); c.scale(str, sq); moleBody(c); c.fillStyle = `rgba(10,6,4,${dark})`; c.fill(); c.restore(); }
  c.restore();
}
// Pelle : bras court et velu, paume rose large tournée vers l'extérieur, cinq longues griffes nacrées.
function spade(c, x, y, g, k, sh) {
  c.save(); c.translate(x, y); c.rotate(g + 0.35); c.scale(k, k);
  c.fillStyle = sh ? '#1d1a22' : '#2a2630'; c.beginPath(); c.ellipse(-1.6, -0.2, 2.2, 1.6, 0, 0, TAU); c.fill();
  c.fillStyle = sh ? '#b97880' : lin(c, -1, -2, 1.5, 2.2, [[0, '#ffd8d2'], [0.55, '#f0a8a8'], [1, '#c4747c']]);
  c.beginPath(); c.moveTo(-0.6, -1.9); c.bezierCurveTo(1.6, -2.6, 3.4, -1.6, 3.6, 0); c.bezierCurveTo(3.6, 1.7, 1.6, 2.6, -0.5, 2); c.bezierCurveTo(-1.4, 1.1, -1.4, -1.1, -0.6, -1.9); c.fill();
  c.strokeStyle = sh ? 'rgba(120,70,76,.6)' : 'rgba(160,82,92,.5)'; c.lineWidth = 0.14; c.beginPath(); c.moveTo(0.2, -0.9); c.quadraticCurveTo(1.6, 0, 0.3, 1.1); c.stroke();
  c.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const u = -0.78 + i * 0.39, bx = 1.1 + Math.cos(u) * 2.4, by = Math.sin(u) * 1.9, ex = 1.1 + Math.cos(u) * 4.3, ey = Math.sin(u) * 3.1;
    c.strokeStyle = sh ? '#a59a8a' : '#f6efe2'; c.lineWidth = 0.55; c.beginPath(); c.moveTo(bx, by); c.quadraticCurveTo((bx + ex) / 2 + 0.3, (by + ey) / 2 + 0.25, ex, ey); c.stroke();
    if (!sh) { c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 0.16; c.beginPath(); c.moveTo(bx + 0.15, by - 0.1); c.lineTo((bx + ex) / 2, (by + ey) / 2 - 0.05); c.stroke(); }
  }
  c.restore();
}
function foot(c, x, y, r, sh) {
  c.save(); c.translate(x, y); c.rotate(r);
  c.fillStyle = sh ? '#b97880' : lin(c, -1.5, -1, 1.5, 1, [[0, '#f5b8b6'], [1, '#c87a80']]);
  c.beginPath(); c.ellipse(0, 0, 1.9, 0.95, 0, 0, TAU); c.fill();
  c.strokeStyle = sh ? '#9b8f80' : '#efe6d8'; c.lineWidth = 0.28; c.lineCap = 'round'; c.beginPath();
  for (let i = 0; i < 4; i++) { const u = -0.5 + i * 0.33; c.moveTo(1.6, u * 0.8); c.lineTo(2.5, u * 1.1); }
  c.stroke(); c.restore();
}

// Serpent vu de dessus, d'après les points de son corps (tête en premier). Corps en tube verni : arête sombre, robe,
// motifs (losanges, anneaux, taches), écailles en chevrons, reflet spéculaire ; tête en écusson, yeux ronds dorés,
// langue fourchue qui sort par à-coups. rb : [robe, motif] ; r : demi-largeur max ; act : intensité de l'ondulation.
const SX = [], SY = [], SNX = [], SNY = [], SW = [];
const shade = (c, k) => `rgb(${(c[0] * k) | 0},${(c[1] * k) | 0},${(c[2] * k) | 0})`;
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
function band(c, f, ox = 0, oy = 0, i0 = 1) {
  const n = SX.length; c.beginPath();
  for (let i = i0; i < n; i++) { const w = SW[i] * f; i === i0 ? c.moveTo(SX[i] + SNX[i] * w + ox, SY[i] + SNY[i] * w + oy) : c.lineTo(SX[i] + SNX[i] * w + ox, SY[i] + SNY[i] * w + oy); }
  const tx = SX[n - 1] - SNY[n - 1] * SW[1] * 0.9, ty = SY[n - 1] + SNX[n - 1] * SW[1] * 0.9; // pointe de la queue
  c.lineTo(tx + ox, ty + oy);
  for (let i = n - 1; i >= i0; i--) { const w = SW[i] * f; c.lineTo(SX[i] - SNX[i] * w + ox, SY[i] - SNY[i] * w + oy); }
  c.closePath();
}
export function drawSnake(c, Q, T, rb, r = 1.9, dark = 0, act = 1, seed = 0) {
  const SP = snakeParts(rb ? rb[0] : 0);
  if (SP) {
    // Gueule ouverte par moments quand il file dans les galeries, ondulation latérale du corps.
    const n = Q.length, amp = r * 0.5 * act, R = [];
    for (let i = 0; i < n; i++) { const a = Q[Math.max(0, i - 1)], b = Q[Math.min(n - 1, i + 1)], dx = a[0] - b[0], dy = a[1] - b[1], l = Math.hypot(dx, dy) || 1, w = Math.sin(T * 5 * act + seed - i * 0.55) * amp * Math.min(1, i / 4); R.push([Q[i][0] - (dy / l) * w, Q[i][1] + (dx / l) * w]); }
    const open = act > 0.9 && Math.sin(T * 0.8 + seed) > 0.85;
    if (drawChain(c, R, r * 2.6, SP, getK(), T * 4 * act, { head: open ? SP.o : null, hmax: 0.32, tmax: 0.3, wave: 0.04 })) return;
  }
  const sk = SKINS[rb ? rb[0] : 0] || SKINS[0], pt = (PATTERNS[rb ? rb[1] : 0] || PATTERNS[0]).k, n = Q.length;
  // Ligne médiane lissée, puis ondulation latérale qui part du cou et court vers la queue.
  for (let i = 0; i < n; i++) { const a = Q[Math.max(0, i - 1)], b = Q[i], d = Q[Math.min(n - 1, i + 1)]; SX[i] = (a[0] + 2 * b[0] + d[0]) / 4; SY[i] = (a[1] + 2 * b[1] + d[1]) / 4; }
  SX.length = SY.length = SNX.length = SNY.length = SW.length = n;
  for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1); let tx = SX[a] - SX[b], ty = SY[a] - SY[b]; const l = Math.hypot(tx, ty) || 1; SNX[i] = -ty / l; SNY[i] = tx / l; }
  const amp = r * 0.55 * act;
  for (let i = 1; i < n; i++) { const e = Math.min(1, i / 5) * (1 - 0.4 * (i / n)), o = Math.sin(i * 0.62 - T * 6.5 * (0.4 + act) + seed) * amp * e; SX[i] += SNX[i] * o; SY[i] += SNY[i] * o; }
  for (let i = 0; i < n; i++) { const u = i / (n - 1); SW[i] = r * (u < 0.08 ? 0.78 + (u / 0.08) * 0.1 : u < 0.32 ? 0.88 + ((u - 0.08) / 0.24) * 0.12 : u < 0.55 ? 1 : Math.max(0.08, 1 - Math.pow((u - 0.55) / 0.45, 1.3) * 0.92)); }
  const A = sk.a, B = sk.b, Pc = sk.p, sh = r * 0.35;
  // Ombre portée, arête sombre, robe.
  band(c, 1.12, r * 0.35, r * 0.55, 0); c.fillStyle = 'rgba(0,0,0,.32)'; c.fill();
  band(c, 1, 0, 0, 0); c.fillStyle = shade(A, 0.42); c.fill();
  band(c, 0.86, 0, 0, 0); c.fillStyle = rgba(A, 1); c.fill();
  c.save(); band(c, 0.86, 0, 0, 0); c.clip();
  // Motifs le long de l'échine.
  if (pt === 'losanges') {
    c.fillStyle = rgba(Pc, 0.9);
    for (let i = 2; i < n - 2; i += 2) { const w = SW[i] * 0.62, tx = SNY[i], ty = -SNX[i], L = r * 1.05; c.beginPath(); c.moveTo(SX[i] + tx * L, SY[i] + ty * L); c.lineTo(SX[i] + SNX[i] * w, SY[i] + SNY[i] * w); c.lineTo(SX[i] - tx * L, SY[i] - ty * L); c.lineTo(SX[i] - SNX[i] * w, SY[i] - SNY[i] * w); c.closePath(); c.fill(); }
    c.fillStyle = rgba(mix(A, B, 0.55), 0.85);
    for (let i = 2; i < n - 2; i += 2) { const w = SW[i] * 0.24, tx = SNY[i], ty = -SNX[i], L = r * 0.45; c.beginPath(); c.moveTo(SX[i] + tx * L, SY[i] + ty * L); c.lineTo(SX[i] + SNX[i] * w, SY[i] + SNY[i] * w); c.lineTo(SX[i] - tx * L, SY[i] - ty * L); c.lineTo(SX[i] - SNX[i] * w, SY[i] - SNY[i] * w); c.closePath(); c.fill(); }
    c.fillStyle = rgba(Pc, 0.55);
    for (let i = 3; i < n - 2; i += 2) for (const sd of [-1, 1]) { const w = SW[i] * 0.78 * sd; c.beginPath(); c.arc(SX[i] + SNX[i] * w, SY[i] + SNY[i] * w, SW[i] * 0.2, 0, TAU); c.fill(); }
  } else if (pt === 'anneaux') {
    for (let i = 2, k = 0; i < n - 1; i += 1.5, k++) {
      const j = Math.floor(i), col = k % 4 === 1 || k % 4 === 3 ? B : k % 4 === 2 ? Pc : null; if (!col) continue;
      const w = SW[j] * 1.1, tx = SNY[j] * r * 0.42, ty = -SNX[j] * r * 0.42;
      c.fillStyle = rgba(col, 0.95); c.beginPath(); c.moveTo(SX[j] + SNX[j] * w + tx, SY[j] + SNY[j] * w + ty); c.lineTo(SX[j] - SNX[j] * w + tx, SY[j] - SNY[j] * w + ty); c.lineTo(SX[j] - SNX[j] * w - tx, SY[j] - SNY[j] * w - ty); c.lineTo(SX[j] + SNX[j] * w - tx, SY[j] + SNY[j] * w - ty); c.closePath(); c.fill();
    }
  } else if (pt === 'taches') {
    for (let i = 2; i < n - 1; i++) {
      if (hash(i, 31) < 0.35) continue;
      const sd = hash(i, 17) < 0.5 ? -1 : 1, w = SW[i] * (0.15 + hash(i, 5) * 0.5) * sd, x = SX[i] + SNX[i] * w, y = SY[i] + SNY[i] * w, rr = SW[i] * (0.32 + hash(i, 9) * 0.25);
      c.fillStyle = rgba(mix(A, B, 0.45), 0.7); c.beginPath(); c.arc(x, y, rr * 1.35, 0, TAU); c.fill();
      c.fillStyle = rgba(Pc, 0.9); c.beginPath(); c.arc(x, y, rr, 0, TAU); c.fill();
    }
  } else { c.fillStyle = rgba(mix(A, B, 0.25), 0.55); band(c, 0.2); c.fill(); }
  // Écailles : arcs en quinconce, bord libre tourné vers la queue.
  c.strokeStyle = 'rgba(0,0,0,.17)'; c.lineWidth = r * 0.06; c.beginPath();
  for (let i = 1; i < n - 1; i++) for (let h = 0; h < 2; h++) {
    const j = i + h * 0.5, i0 = Math.floor(j), f = j - i0, i1 = Math.min(n - 1, i0 + 1);
    const cx = SX[i0] + (SX[i1] - SX[i0]) * f, cy = SY[i0] + (SY[i1] - SY[i0]) * f, nx = SNX[i0], ny = SNY[i0], w0 = SW[i0], ang = Math.atan2(nx, -ny);
    for (const q of h ? [-0.5, 0, 0.5] : [-0.75, -0.25, 0.25, 0.75]) { const x = cx + nx * w0 * q, y = cy + ny * w0 * q, rr = w0 * 0.22; c.moveTo(x + Math.cos(ang - 1.2) * rr, y + Math.sin(ang - 1.2) * rr); c.arc(x, y, rr, ang - 1.2, ang + 1.2); }
  }
  c.stroke();
  // Tube : reflet verni le long du dos.
  c.fillStyle = 'rgba(255,255,255,.1)'; band(c, 0.55, 0, -sh * 0.7); c.fill();
  c.fillStyle = 'rgba(255,255,255,.26)'; band(c, 0.14, 0, -sh * 1.2, 2); c.fill();
  if (sk.ir) {
    c.globalCompositeOperation = 'lighter'; c.lineWidth = r * 0.5; c.lineCap = 'butt';
    for (let i = 1; i < n - 2; i++) { c.strokeStyle = `hsla(${(i * 16 + T * 50) % 360},95%,58%,.3)`; c.beginPath(); c.moveTo(SX[i], SY[i] - sh * 0.6); c.lineTo(SX[i + 1], SY[i + 1] - sh * 0.6); c.stroke(); }
    c.globalCompositeOperation = 'source-over';
  }
  if (dark > 0) { c.fillStyle = `rgba(8,5,3,${dark})`; band(c, 0.86, 0, 0, 0); c.fill(); }
  c.restore();
  // Tête.
  const hx = SX[0], hy = SY[0], ha = Math.atan2(SY[0] - SY[2], SX[0] - SX[2]);
  c.save(); c.translate(hx, hy); c.rotate(ha);
  const head = (k) => { c.beginPath(); c.moveTo(-0.9 * r, -0.74 * r * k); c.bezierCurveTo(-0.1 * r, -0.86 * r * k, 0.5 * r, -1.22 * r * k, 1.25 * r, -1.08 * r * k); c.bezierCurveTo(1.95 * r, -0.92 * r * k, 2.35 * r, -0.45 * r * k, 2.4 * r, 0); c.bezierCurveTo(2.35 * r, 0.45 * r * k, 1.95 * r, 0.92 * r * k, 1.25 * r, 1.08 * r * k); c.bezierCurveTo(0.5 * r, 1.22 * r * k, -0.1 * r, 0.86 * r * k, -0.9 * r, 0.74 * r * k); c.closePath(); };
  // Langue fourchue : elle jaillit, frémit et rentre.
  const tf = (T * 0.8 + seed * 0.37) % 1.7;
  if (tf < 0.5) {
    const e = Math.sin((tf / 0.5) * Math.PI), fl = Math.sin(T * 55) * 0.22 * e, L = 2.4 * r + 1.9 * r * e;
    c.strokeStyle = '#c8203c'; c.lineWidth = r * 0.16; c.lineCap = 'round'; c.beginPath();
    c.moveTo(2.2 * r, 0); c.quadraticCurveTo((2.2 * r + L) / 2, fl * r, L, fl * r * 1.6);
    c.lineTo(L + 0.55 * r * e, (fl * 1.6 - 0.36) * r); c.moveTo(L, fl * r * 1.6); c.lineTo(L + 0.55 * r * e, (fl * 1.6 + 0.36) * r); c.stroke();
  }
  head(1.08); c.fillStyle = 'rgba(0,0,0,.3)'; c.save(); c.translate(r * 0.3, r * 0.5); c.fill(); c.restore();
  head(1); c.fillStyle = shade(A, 0.42); c.fill();
  head(0.88); c.fillStyle = rgba(A, 1); c.fill();
  c.save(); head(0.88); c.clip();
  if (pt === 'losanges') { c.fillStyle = rgba(Pc, 0.9); c.beginPath(); c.moveTo(1.3 * r, 0); c.lineTo(-0.9 * r, -0.62 * r); c.lineTo(-0.5 * r, 0); c.lineTo(-0.9 * r, 0.62 * r); c.closePath(); c.fill(); }
  else if (pt === 'anneaux') { c.fillStyle = rgba(B, 0.95); c.fillRect(-0.9 * r, -1.3 * r, 0.7 * r, 2.6 * r); c.fillStyle = rgba(Pc, 0.95); c.fillRect(0.2 * r, -1.3 * r, 1.1 * r, 2.6 * r); }
  else if (pt === 'taches') { c.fillStyle = rgba(Pc, 0.85); c.beginPath(); c.arc(0, -0.3 * r, 0.3 * r, 0, TAU); c.arc(0.3 * r, 0.35 * r, 0.22 * r, 0, TAU); c.fill(); }
  // Plaques céphaliques et reflet.
  c.strokeStyle = 'rgba(0,0,0,.22)'; c.lineWidth = r * 0.07; c.beginPath(); c.moveTo(0.1 * r, 0); c.lineTo(1.5 * r, 0); c.moveTo(0.7 * r, -0.62 * r); c.quadraticCurveTo(0.95 * r, 0, 0.7 * r, 0.62 * r); c.moveTo(1.45 * r, -0.5 * r); c.quadraticCurveTo(1.6 * r, 0, 1.45 * r, 0.5 * r); c.stroke();
  c.fillStyle = 'rgba(255,255,255,.22)'; c.beginPath(); c.ellipse(1.05 * r, -0.28 * r, 0.95 * r, 0.26 * r, -0.08, 0, TAU); c.fill();
  if (dark > 0) { c.fillStyle = `rgba(8,5,3,${dark})`; c.fillRect(-r, -1.4 * r, 3.6 * r, 2.8 * r); }
  c.restore();
  // Yeux : iris doré, pupille ronde, sourcil d'écaille, reflet.
  for (const sd of [-1, 1]) {
    const ex = 1.3 * r, ey = 0.86 * r * sd;
    c.fillStyle = shade(A, 0.3); c.beginPath(); c.ellipse(ex, ey, 0.36 * r, 0.3 * r, 0, 0, TAU); c.fill();
    c.fillStyle = sk.ir ? '#ff6a3c' : '#e6b648'; c.beginPath(); c.ellipse(ex + 0.02 * r, ey, 0.28 * r, 0.23 * r, 0, 0, TAU); c.fill();
    c.fillStyle = '#060406'; c.beginPath(); c.arc(ex + 0.04 * r, ey, 0.14 * r, 0, TAU); c.fill();
    c.fillStyle = 'rgba(255,255,255,.9)'; c.beginPath(); c.arc(ex + 0.1 * r, ey - 0.08 * r, 0.06 * r, 0, TAU); c.fill();
    c.strokeStyle = shade(A, 0.3); c.lineWidth = r * 0.1; c.beginPath(); c.moveTo(ex - 0.34 * r, ey - 0.18 * r * sd); c.quadraticCurveTo(ex, ey - 0.42 * r * sd, ex + 0.36 * r, ey - 0.2 * r * sd); c.stroke();
  }
  // Narines.
  c.fillStyle = 'rgba(0,0,0,.55)'; c.beginPath(); c.arc(2.05 * r, -0.3 * r, 0.07 * r, 0, TAU); c.arc(2.05 * r, 0.3 * r, 0.07 * r, 0, TAU); c.fill();
  c.restore();
}

// Fourmi ouvrière : tête, thorax, pétiole, gastre luisant, six pattes en tripode, antennes coudées.
// (x, y) : point au sol ; dir : 1 vers la droite ; ph : phase de marche ; s : échelle (1 = 5 cm).
export function drawAnt(c, x, y, dir, ph, s = 1) {
  if (art('fourmi')) { c.save(); c.translate(x, y + 0.3); c.scale(dir, 1); frame(c, 'fourmi', ((Math.floor(ph / 1.6) % 4) + 4) % 4, 4.6 * s, 0, 1); c.restore(); return; }
  c.save(); c.translate(x, y - 1.25 * s); c.scale(dir * s, s);
  const st = Math.sin(ph), st2 = Math.sin(ph + Math.PI);
  c.strokeStyle = '#2a140a'; c.lineWidth = 0.22; c.lineCap = 'round'; c.beginPath();
  // Pattes : deux tripodes en opposition de phase.
  const leg = (bx, sw, fwd) => { const kx = bx + fwd * 0.5 + sw * 0.5; c.moveTo(bx, 0.1); c.lineTo(kx, -0.45); c.lineTo(kx + fwd * 0.7 + sw * 0.4, 1.25); };
  leg(0.6, st, 1); leg(-0.1, st2, 0.2); leg(-0.8, st, -1);
  leg(0.6, st2, 1); leg(-0.1, st, 0.2); leg(-0.8, st2, -1);
  c.stroke();
  // Corps.
  c.fillStyle = grad(c, -2.4, -0.6, 0, -2.2, 0, 1.6, [[0, '#7a3c1c'], [0.6, '#3a1a0c'], [1, '#160804']]);
  c.beginPath(); c.ellipse(-2.2, -0.1, 1.45, 1.05, -0.15, 0, TAU); c.fill();
  c.fillStyle = '#3a1a0c'; c.beginPath(); c.arc(-0.75, 0.05, 0.38, 0, TAU); c.fill();
  c.beginPath(); c.ellipse(0.3, -0.15, 0.95, 0.55, -0.1, 0, TAU); c.fill();
  c.fillStyle = grad(c, 1.9, -0.6, 0, 1.9, -0.3, 1, [[0, '#6a3218'], [1, '#1c0a04']]);
  c.beginPath(); c.ellipse(1.75, -0.35, 0.82, 0.72, 0, 0, TAU); c.fill();
  // Antennes et mandibules.
  const aw = Math.sin(ph * 0.5) * 0.3;
  c.strokeStyle = '#2a140a'; c.lineWidth = 0.16; c.beginPath();
  c.moveTo(2.1, -0.9); c.lineTo(2.5, -1.9 + aw); c.lineTo(3.3, -1.5 + aw);
  c.moveTo(1.9, -0.95); c.lineTo(2.1, -1.95 - aw); c.lineTo(2.9, -1.8 - aw);
  c.moveTo(2.4, -0.1); c.lineTo(2.85, 0.05);
  c.stroke();
  c.fillStyle = 'rgba(255,220,190,.55)'; c.beginPath(); c.ellipse(-2.5, -0.65, 0.6, 0.22, -0.3, 0, TAU); c.fill();
  c.restore();
}

// Fourmilière : dôme de terre fine, aiguilles et brindilles, entrée sombre.
const HILL = Array.from({ length: 70 }, (_, i) => [hash(i, 1), hash(i, 2), hash(i, 3), hash(i, 4)]);
export function drawHill(c, x, y, T, act = 0) {
  if (art('fourmiliere')) {
    c.save(); c.translate(x, y + 1.5); const e = art('fourmiliere'), w = 34, h = (w * e.h) / e.w;
    c.drawImage(scaled('fourmiliere', w * getK() * 1.5), -w / 2, -h, w, h);
    if (act) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.25 + 0.15 * Math.sin(T * 6); c.fillStyle = 'rgba(255,160,80,1)'; c.beginPath(); c.ellipse(w * 0.06, -h * 0.4, 4, 3, 0, 0, TAU); c.fill(); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
    c.restore(); return;
  }
  c.save(); c.translate(x, y);
  c.fillStyle = 'rgba(0,0,0,.22)'; c.beginPath(); c.ellipse(0, 0.8, 17, 2.4, 0, 0, TAU); c.fill();
  c.fillStyle = grad(c, -3, -9, 0.5, 0, -2, 16, [[0, '#a3784e'], [0.55, '#76522f'], [1, '#4a321c']]);
  c.beginPath(); c.moveTo(-16, 0.8); c.bezierCurveTo(-11, -4, -6, -10.5, 0, -10.5); c.bezierCurveTo(6, -10.5, 11, -4, 16, 0.8); c.closePath(); c.fill();
  for (const [u, v, r, k] of HILL) {
    const px = (u - 0.5) * 28, top = -10.5 * (1 - Math.pow(Math.abs(px) / 16, 2)), py = top * (0.1 + v * 0.85);
    if (k < 0.18) { c.strokeStyle = k < 0.09 ? 'rgba(70,46,22,.7)' : 'rgba(150,120,70,.6)'; c.lineWidth = 0.35; c.beginPath(); c.moveTo(px, py); c.lineTo(px + 2.2 * Math.cos(r * 6), py + 0.9 * Math.sin(r * 6)); c.stroke(); }
    else { c.fillStyle = k < 0.5 ? 'rgba(40,26,12,.35)' : 'rgba(200,170,120,.3)'; c.fillRect(px, py, 0.5 + r * 0.6, 0.5 + r * 0.5); }
  }
  // Entrées : une au sommet, une sur le flanc vers les terriers.
  c.fillStyle = '#1a0e06';
  c.beginPath(); c.ellipse(0, -9.6, 1.9, 0.8, 0, 0, TAU); c.fill();
  c.beginPath(); c.ellipse(9.5, -3.4, 1.5, 1.1, -0.5, 0, TAU); c.fill();
  if (act > 0) { c.globalCompositeOperation = 'lighter'; c.fillStyle = `rgba(255,190,110,${0.18 * act * (0.7 + 0.3 * Math.sin(T * 3))})`; c.beginPath(); c.ellipse(0, -9.6, 3, 1.4, 0, 0, TAU); c.fill(); c.globalCompositeOperation = 'source-over'; }
  c.restore();
}
export const moleDark = (d) => clamp(d / 1500, 0, 1) * 0.3;
