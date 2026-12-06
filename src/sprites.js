// Sprites mis en cache à la résolution de l'écran : minerais bruts, raffinés, halos, fumée, nuages, pièces.
import { TAU, grad, lin, blob, poly, lite, shade, rgba, hash, makeCanvas } from './util.js';
import { art, scaled } from './art.js';

// Minerais bruts peints (planche de 7, même ordre que ORES).
const MI = { fer: 0, cuivre: 1, argent: 2, quartz: 3, or: 4, amethyste: 5, opale: 6 };

let K = 2;
const cache = new Map();
export function setK(k) { k = Math.max(1, Math.round(k * 4) / 4); if (k !== K) { K = k; cache.clear(); } }
export const getK = () => K;

function sprite(key, size, fn) {
  let s = cache.get(key);
  if (!s) {
    const cv = makeCanvas(size * K, size * K), g = cv.getContext('2d');
    g.setTransform(K, 0, 0, K, 0, 0); fn(g, size / 2);
    s = { cv, h: size / 2 }; cache.set(key, s);
  }
  return s;
}

function prism(c, bx, by, ang, len, wd, col, a = 0.95) {
  const dx = Math.cos(ang), dy = Math.sin(ang), px = -dy, py = dx, hw = wd / 2;
  const L = [bx - px * hw, by - py * hw], R = [bx + px * hw, by + py * hw];
  const UR = [bx + dx * len * 0.7 + px * hw, by + dy * len * 0.7 + py * hw], TP = [bx + dx * len, by + dy * len], UL = [bx + dx * len * 0.7 - px * hw, by + dy * len * 0.7 - py * hw];
  poly(c, [L, R, UR, TP, UL]);
  c.fillStyle = lin(c, L[0], L[1], R[0], R[1], [[0, rgba(lite(col, 0.75), a)], [0.5, rgba(col, a * 0.9)], [1, rgba(shade(col, 0.5), a)]]); c.fill();
  c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 0.3; c.stroke();
  c.beginPath(); c.moveTo(bx + dx * len * 0.7, by + dy * len * 0.7); c.lineTo(TP[0], TP[1]); c.stroke();
}

// Minerai brut : une roche avec le métal en inclusions, ou des cristaux qui en sortent.
export function drawRaw(c, x, y, r, o, sd) {
  if (o.k === 'humus') { // motte de terre sombre et grumeleuse
    blob(c, x, y, r, 9, sd, 0.32, true); c.fillStyle = grad(c, x - r * 0.3, y - r * 0.4, 0, x, y, r * 1.2, [[0, '#7a5a40'], [0.6, '#4a3424'], [1, '#2a1c12']]); c.fill();
    c.fillStyle = 'rgba(160,190,90,.8)'; c.fillRect(x - r * 0.2, y - r * 0.95, r * 0.12, r * 0.45);
    for (let k = 0; k < 5; k++) { c.fillStyle = 'rgba(20,12,6,.6)'; c.beginPath(); c.arc(x + (hash(k, sd | 0) - 0.5) * r * 1.2, y + (hash(k + 3, sd | 0) - 0.5) * r * 1.1, r * 0.12, 0, TAU); c.fill(); }
    return;
  }
  blob(c, x, y, r, 9, sd, 0.2, true);
  c.fillStyle = grad(c, x - r * 0.35, y - r * 0.4, 0, x, y, r * 1.25, [[0, '#aaa196'], [0.55, '#6c635a'], [1, '#36302a']]); c.fill();
  c.save(); c.clip();
  if (o.m) {
    for (let k = 0; k < 6; k++) {
      const a = hash((sd * 31) | 0, k) * TAU, d = Math.sqrt(hash(k, (sd * 17) | 0)) * r * 0.62, px = x + Math.cos(a) * d, py = y + Math.sin(a) * d, q = r * (0.17 + 0.17 * hash(k + 7, sd | 0));
      blob(c, px, py, q, 6, sd + k, 0.3, true);
      c.fillStyle = grad(c, px - q * 0.4, py - q * 0.4, 0, px, py, q * 1.2, [[0, rgba(lite(o.c, 0.65), 1)], [0.5, rgba(o.c, 1)], [1, rgba(shade(o.c, 0.45), 1)]]); c.fill();
    }
  } else {
    for (const k of [-1, 1, 0]) prism(c, x + k * r * 0.32, y + r * 0.45, -Math.PI / 2 + k * 0.45, r * (1.15 - 0.22 * Math.abs(k)), r * 0.42, o.c);
  }
  c.fillStyle = grad(c, x, y, r * 0.55, x, y, r * 1.05, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(20,14,8,.42)']]); c.fillRect(x - r, y - r, r * 2, r * 2);
  c.restore();
  c.fillStyle = 'rgba(255,255,255,.32)'; c.beginPath(); c.ellipse(x - r * 0.4, y - r * 0.5, r * 0.26, r * 0.1, -0.6, 0, TAU); c.fill();
  blob(c, x, y, r, 9, sd, 0.2, true); c.strokeStyle = 'rgba(18,12,8,.55)'; c.lineWidth = Math.max(0.3, r * 0.07); c.stroke();
}

// Minerai raffiné : lingot pour les métaux, taille brillant pour les gemmes.
export function drawRefined(c, x, y, r, o) {
  if (o.k === 'humus') { // terreau tamisé en galette
    c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(x, y + r * 0.45, r * 0.95, r * 0.18, 0, 0, TAU); c.fill();
    c.fillStyle = lin(c, 0, y - r * 0.4, 0, y + r * 0.4, [[0, '#8a6646'], [1, '#3e2a1a']]); c.beginPath(); c.ellipse(x, y, r * 0.9, r * 0.45, 0, 0, TAU); c.fill();
    c.fillStyle = 'rgba(150,200,90,.9)'; c.beginPath(); c.ellipse(x + r * 0.1, y - r * 0.4, r * 0.28, r * 0.1, -0.5, 0, TAU); c.fill();
    return;
  }
  if (o.m) {
    const s = r;
    c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(x, y + s * 0.5, s * 1.05, s * 0.16, 0, 0, TAU); c.fill();
    const front = [[x - s, y + s * 0.45], [x + s, y + s * 0.45], [x + s * 0.8, y - s * 0.02], [x - s * 0.8, y - s * 0.02]];
    const top = [[x - s * 0.8, y - s * 0.02], [x + s * 0.8, y - s * 0.02], [x + s * 0.6, y - s * 0.42], [x - s * 0.6, y - s * 0.42]];
    poly(c, front); c.fillStyle = lin(c, 0, y - s * 0.02, 0, y + s * 0.45, [[0, rgba(o.c, 1)], [1, rgba(shade(o.c, 0.48), 1)]]); c.fill();
    c.strokeStyle = 'rgba(30,20,10,.45)'; c.lineWidth = 0.3; c.stroke();
    poly(c, top); c.fillStyle = lin(c, x - s, 0, x + s, 0, [[0, rgba(lite(o.c, 0.3), 1)], [0.45, rgba(lite(o.c, 0.75), 1)], [1, rgba(lite(o.c, 0.2), 1)]]); c.fill(); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 0.35; c.beginPath(); c.moveTo(x - s * 0.78, y - s * 0.02); c.lineTo(x + s * 0.78, y - s * 0.02); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = s * 0.08; c.beginPath(); c.moveTo(x - s * 0.42, y - s * 0.28); c.lineTo(x + s * 0.05, y - s * 0.28); c.stroke();
  } else {
    const n = 8, ro = Math.PI / 8;
    for (let k = 0; k < n; k++) {
      const a0 = (k / n) * TAU + ro, a1 = ((k + 1) / n) * TAU + ro;
      poly(c, [[x, y], [x + Math.cos(a0) * r, y + Math.sin(a0) * r], [x + Math.cos(a1) * r, y + Math.sin(a1) * r]]);
      const sh = 0.5 + 0.5 * Math.cos(a0 + 2.2);
      c.fillStyle = rgba(k % 2 ? lite(o.c, 0.25 + sh * 0.5) : shade(o.c, 0.55 + sh * 0.4), 1); c.fill();
    }
    c.beginPath(); for (let k = 0; k < n; k++) { const a = (k / n) * TAU + ro; c.lineTo(x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5); } c.closePath();
    c.fillStyle = rgba(lite(o.c, 0.7), 0.92); c.fill();
    c.beginPath(); for (let k = 0; k < n; k++) { const a = (k / n) * TAU + ro; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.closePath();
    c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 0.35; c.stroke();
    c.fillStyle = 'rgba(255,255,255,.9)'; c.beginPath(); c.ellipse(x - r * 0.25, y - r * 0.3, r * 0.2, r * 0.08, -0.6, 0, TAU); c.fill();
  }
}

export function blitOre(c, kind, o, x, y, r, v = 0) {
  if (kind === 'raw' && MI[o.k] != null) {
    const k = 'minerai' + MI[o.k], e = art(k);
    if (e) { const w = r * 2.7, h = (w * e.h) / e.w; c.drawImage(scaled(k, w * K * 1.4), x - w / 2, y - h / 2, w, h); return; }
  }
  r = Math.max(1.5, Math.round(r * 2) / 2); v = (((v | 0) % 4) + 4) % 4;
  const s = sprite(kind + o.k + r + '|' + v, r * 3.4 + 4, (g, h) => (kind === 'raw' ? drawRaw : drawRefined)(g, h, h, r, o, v * 13.7 + 2));
  c.drawImage(s.cv, x - s.h, y - s.h, s.h * 2, s.h * 2);
}
export function blitGlow(c, col, x, y, r, a) {
  const s = sprite('glow' + col.join(), 24, (g, h) => { g.fillStyle = grad(g, h, h, 0, h, h, h, [[0, rgba(col, 0.9)], [0.35, rgba(col, 0.3)], [1, rgba(col, 0)]]); g.fillRect(0, 0, h * 2, h * 2); });
  c.globalAlpha = a; c.drawImage(s.cv, x - r, y - r, r * 2, r * 2); c.globalAlpha = 1;
}
export function blitSoft(c, x, y, r, a, tone = 'smoke') {
  const s = sprite('soft' + tone, 24, (g, h) => {
    const col = tone === 'smoke' ? [196, 190, 186] : [255, 170, 80];
    g.fillStyle = grad(g, h * 0.85, h * 0.8, 0, h, h, h, [[0, rgba(lite(col, 0.2), 0.9)], [0.55, rgba(col, 0.45)], [1, rgba(col, 0)]]); g.fillRect(0, 0, h * 2, h * 2);
  });
  c.globalAlpha = a; c.drawImage(s.cv, x - r, y - r, r * 2, r * 2); c.globalAlpha = 1;
}
export function blitCloud(c, x, y, sc) {
  const s = sprite('cloud', 64, (g, h) => {
    for (const [col, dy] of [['rgba(196,212,228,.55)', 3], ['rgba(255,255,255,.95)', 0]])
      for (const [a, b, r] of [[-14, 3, 9], [-3, -4, 12], [10, 0, 10], [0, 5, 10], [-22, 6, 6], [19, 5, 7]]) { g.fillStyle = col; g.beginPath(); g.arc(h + a, h + b + dy, r, 0, TAU); g.fill(); }
  });
  c.drawImage(s.cv, x - s.h * sc, y - s.h * sc, s.h * 2 * sc, s.h * 2 * sc);
}
// Pièce en coordonnées écran (taille fixe en pixels CSS).
const coinCv = {}; let coinK = 0;
export function blitCoin(c, x, y, r, dpr) {
  if (coinK !== dpr) { coinK = dpr; coinCv.cv = null; }
  if (!coinCv.cv) {
    const S = 28, cv = makeCanvas(S * dpr, S * dpr), g = cv.getContext('2d'); g.scale(dpr, dpr);
    g.fillStyle = grad(g, 10, 9, 0, 14, 14, 13, [[0, '#fff6c8'], [0.45, '#f4c24a'], [1, '#9c6512']]); g.beginPath(); g.arc(14, 14, 12.5, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(120,70,8,.7)'; g.lineWidth = 1; g.beginPath(); g.arc(14, 14, 9.5, 0, TAU); g.stroke();
    g.fillStyle = 'rgba(120,70,8,.8)'; g.font = '700 13px "Exo 2",ui-sans-serif,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('€', 14, 14.8);
    g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.ellipse(9.5, 8.5, 4, 1.8, -0.6, 0, TAU); g.fill();
    coinCv.cv = cv;
  }
  const e = art('piece');
  if (e) { const w = r * 2.15; c.drawImage(scaled('piece', w * dpr), x - w / 2, y - w / 2, w, w); return; }
  c.drawImage(coinCv.cv, x - r, y - r, r * 2, r * 2);
}
