// Labo (dôme de verre, cuves vivantes) et fonderie (four en pierre, feu, trémie, plateau).
// Les parties fixes sont pré-rendues ; seuls le liquide, le feu et la lumière sont dessinés à chaque image.
import { TAU, grad, lin, rrect, hash, makeCanvas, rgba, lite, vn, poly } from './util.js';
import { blitOre, blitGlow } from './sprites.js';
import { drawWorm, N } from './worm.js';

let K = 2, labB, labF, forgeB;
function bake(x0, y0, w, h, fn) { const cv = makeCanvas(w * K, h * K), g = cv.getContext('2d'); g.setTransform(K, 0, 0, K, -x0 * K, -y0 * K); fn(g); return { cv, x0, y0, w, h }; }
const put = (c, b, ox, oy) => c.drawImage(b.cv, ox + b.x0, oy + b.y0, b.w, b.h);
export function bakeBuildings(k) { K = k; labB = bake(-48, -82, 96, 90, labBack); labF = bake(-48, -82, 96, 90, labFront); forgeB = bake(-54, -84, 104, 92, forgeBody); }

/* ---------------- Labo ---------------- */
const TANKS = [{ x: -21, w: 12, h: 25, col: [110, 255, 200] }, { x: 0, w: 16, h: 36, col: [90, 230, 255] }, { x: 21, w: 12, h: 21, col: [190, 255, 120] }];
const dome = (g) => { g.beginPath(); g.ellipse(0, -6, 36, 50, 0, Math.PI, TAU); g.closePath(); };
function metal(g, x0, y0, x1, y1) { return lin(g, x0, y0, x1, y1, [[0, '#e3ecef'], [0.45, '#9fb0b6'], [1, '#5d6b70']]); }

function labBack(g) {
  g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(0, 2, 46, 4, 0, 0, TAU); g.fill();
  dome(g); g.fillStyle = grad(g, 0, -18, 4, 0, -14, 54, [[0, '#2f726c'], [0.6, '#163e41'], [1, '#0b2326']]); g.fill();
  g.save(); dome(g); g.clip();
  g.strokeStyle = 'rgba(140,230,215,.07)'; g.lineWidth = 0.5;
  for (let x = -36; x <= 36; x += 6) { g.beginPath(); g.moveTo(x, -60); g.lineTo(x, 0); g.stroke(); }
  for (let y = -54; y <= 0; y += 6) { g.beginPath(); g.moveTo(-40, y); g.lineTo(40, y); g.stroke(); }
  g.fillStyle = '#4f6468'; g.fillRect(-15, -45.5, 30, 1.4);
  for (const [x, col] of [[-10, [255, 120, 180]], [-1, [120, 255, 210]], [9, [255, 210, 90]]]) {
    g.beginPath(); g.moveTo(x - 0.9, -53); g.lineTo(x + 0.9, -53); g.lineTo(x + 0.9, -50); g.lineTo(x + 3.2, -45.6); g.lineTo(x - 3.2, -45.6); g.lineTo(x - 0.9, -50); g.closePath();
    g.fillStyle = 'rgba(220,255,250,.22)'; g.fill();
    g.fillStyle = rgba(col, 0.85); g.beginPath(); g.moveTo(x - 2.2, -47.6); g.lineTo(x + 2.2, -47.6); g.lineTo(x + 3.2, -45.6); g.lineTo(x - 3.2, -45.6); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 0.3; g.stroke();
  }
  g.strokeStyle = '#71878c'; g.lineWidth = 1.2;
  for (const t of TANKS) { g.beginPath(); g.moveTo(t.x, -6 - t.h - 2); g.lineTo(t.x, -6 - t.h - 6); g.quadraticCurveTo(t.x, -6 - t.h - 9, t.x + (t.x > 0 ? -4 : 4), -6 - t.h - 9); g.stroke(); }
  g.restore();
  g.fillStyle = metal(g, 0, -7, 0, 2); g.fillRect(-42, -7, 84, 9);
  g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(-42, -7, 84, 0.6);
  g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(-42, 1.4, 84, 0.6);
  g.fillStyle = '#4a575b'; for (let x = -37; x <= 37; x += 10.5) { g.beginPath(); g.arc(x, -2.6, 0.7, 0, TAU); g.fill(); }
}
function labFront(g) {
  for (const t of TANKS) {
    const top = -6 - t.h;
    g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(t.x - t.w / 2 + 1.4, top + 1.5, 0.9, t.h - 3);
    g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(t.x + t.w / 2 - 2.6, top + 2, 0.6, t.h - 4);
    rrect(g, t.x - t.w / 2 - 1, top - 2.5, t.w + 2, 3.2, 1.2); g.fillStyle = metal(g, 0, top - 2.5, 0, top + 0.7); g.fill();
    rrect(g, t.x - t.w / 2 - 1, -8.2, t.w + 2, 2.8, 1); g.fillStyle = metal(g, 0, -8.2, 0, -5.4); g.fill();
  }
  dome(g); g.fillStyle = lin(g, 0, -56, 0, -6, [[0, 'rgba(230,255,255,.14)'], [1, 'rgba(200,240,240,.04)']]); g.fill();
  g.save(); dome(g); g.clip();
  g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 2.2; g.lineCap = 'round'; g.beginPath(); g.ellipse(-3, -8, 29, 44, 0, Math.PI * 1.1, Math.PI * 1.42); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 0.8; g.beginPath(); g.ellipse(-3, -8, 25, 40, 0, Math.PI * 1.12, Math.PI * 1.32); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 1.4; g.beginPath(); g.ellipse(4, -8, 30, 44, 0, Math.PI * 1.7, Math.PI * 1.85); g.stroke();
  g.restore();
  g.strokeStyle = '#a7bcc0'; g.lineWidth = 1.4;
  g.beginPath(); g.ellipse(0, -6, 36, 50, 0, Math.PI, TAU); g.stroke();
  g.beginPath(); g.ellipse(0, -6, 18, 50, 0, Math.PI, TAU); g.stroke();
  g.beginPath(); g.moveTo(0, -56); g.lineTo(0, -6); g.stroke();
  const cy = -31, hw = 36 * Math.sqrt(1 - (25 / 50) ** 2); g.beginPath(); g.moveTo(-hw, cy); g.lineTo(hw, cy); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 0.4;
  g.beginPath(); g.ellipse(0, -6, 35.4, 49.4, 0, Math.PI * 1.05, Math.PI * 1.5); g.stroke();
  g.fillStyle = '#5d6c70'; for (const [x, y] of [[-hw, cy], [hw, cy], [0, cy], [-17.4, -19], [17.4, -19]]) { g.beginPath(); g.arc(x, y, 0.8, 0, TAU); g.fill(); }
  rrect(g, -5.5, -60, 11, 5, 1.6); g.fillStyle = metal(g, 0, -60, 0, -55); g.fill();
  rrect(g, -13, -5.4, 26, 6.8, 2.2); g.fillStyle = '#123336'; g.fill(); g.strokeStyle = 'rgba(160,255,230,.45)'; g.lineWidth = 0.4; g.stroke();
  g.fillStyle = '#c8fff0'; g.font = '600 4.6px Fredoka,ui-rounded,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Labo', 0, -1.9);
}
function tankLiquid(c, t, i, T) {
  const top = -6 - t.h, x0 = t.x - t.w / 2;
  rrect(c, x0, top, t.w, t.h, 2.5); c.fillStyle = rgba(t.col, 0.1); c.fill();
  c.save(); rrect(c, x0, top, t.w, t.h, 2.5); c.clip();
  const lv = top + 3 + Math.sin(T * 1.6 + i) * 0.5;
  c.fillStyle = lin(c, 0, lv, 0, -6, [[0, rgba(lite(t.col, 0.35), 0.7)], [1, rgba(t.col.map((v) => v * 0.35), 0.9)]]); c.fillRect(x0, lv, t.w, -6 - lv);
  c.fillStyle = rgba(lite(t.col, 0.6), 0.8); c.fillRect(x0, lv, t.w, 0.5);
  c.globalCompositeOperation = 'lighter';
  c.fillStyle = grad(c, t.x, (lv - 6) / 2, 0, t.x, (lv - 6) / 2, t.h * 0.6, [[0, rgba(t.col, 0.35)], [1, rgba(t.col, 0)]]); c.fillRect(x0, top, t.w, t.h);
  c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 0.35;
  for (let k = 0; k < 5; k++) {
    const p = (T * 0.3 * (1 + k * 0.17) + hash(k, i)) % 1, by = -8 - p * (t.h - 6), bx = t.x + Math.sin(T * 2 + k * 1.7) * t.w * 0.25, r = 0.45 + hash(k, i + 3) * 0.6;
    c.globalAlpha = 1 - p; c.beginPath(); c.arc(bx, by, r, 0, TAU); c.stroke();
  }
  c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  if (i === 1) {
    const Q = []; for (let j = 0; j < N; j++) Q.push([t.x + Math.sin(j * 0.5 + T * 1.4) * 3, top + 6 + j * 1.7 + Math.sin(T * 0.9) * 0.8]);
    drawWorm(c, Q, T * 3, T, 0.1, 1.45);
  } else if (i === 0) {
    for (let k = 0; k < 4; k++) {
      const cx = t.x + Math.sin(T * 0.6 + k * 2) * 3, cy = top + 7 + k * 4.8 + Math.sin(T + k) * 1, r = 1.3 + hash(k, 8) * 0.8;
      c.fillStyle = 'rgba(200,255,235,.35)'; c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.fill();
      c.strokeStyle = 'rgba(230,255,245,.6)'; c.lineWidth = 0.25; c.stroke();
      c.fillStyle = 'rgba(40,140,110,.75)'; c.beginPath(); c.arc(cx + r * 0.2, cy - r * 0.1, r * 0.38, 0, TAU); c.fill();
    }
  } else {
    c.lineCap = 'round';
    for (let k = 0; k < 4; k++) {
      const bx = t.x - 3.5 + k * 2.3; c.strokeStyle = `rgba(${70 + k * 20},${150 + k * 15},60,.9)`; c.lineWidth = 0.8; c.beginPath(); c.moveTo(bx, -7);
      for (let s = 1; s <= 5; s++) c.lineTo(bx + Math.sin(T * 1.5 + k + s * 0.8) * s * 0.35, -7 - s * (t.h - 10) / 5 * (0.6 + hash(k, 2) * 0.4));
      c.stroke();
    }
  }
  c.restore();
}
export function drawLab(c, ox, oy, T, hot) {
  put(c, labB, ox, oy);
  c.save(); c.translate(ox, oy);
  TANKS.forEach((t, i) => tankLiquid(c, t, i, T));
  c.restore();
  put(c, labF, ox, oy);
  c.save(); c.translate(ox, oy);
  c.strokeStyle = '#8fa1a5'; c.lineWidth = 0.7; c.beginPath(); c.moveTo(3, -60); c.lineTo(3, -71); c.stroke();
  const on = (T * 1.2) % 1 < 0.5;
  c.fillStyle = on ? '#9dffe0' : '#2c6b5c'; c.beginPath(); c.arc(3, -72, 1.3, 0, TAU); c.fill();
  c.globalCompositeOperation = 'lighter';
  if (on) blitGlow(c, [120, 255, 210], 3, -72, 7, 0.6);
  blitGlow(c, [90, 240, 210], 0, -26, 58, 0.1 + 0.04 * Math.sin(T * 1.3) + (hot ? 0.1 + 0.08 * Math.sin(T * 5) : 0));
  c.globalCompositeOperation = 'source-over';
  c.restore();
}

/* ---------------- Fonderie ---------------- */
const kiln = (g) => { g.beginPath(); g.moveTo(-28, 0); g.lineTo(-28, -28); g.bezierCurveTo(-28, -46, -14, -52, 0, -52); g.bezierCurveTo(14, -52, 28, -46, 28, -28); g.lineTo(28, 0); g.closePath(); };
export const mouth = (g) => { g.beginPath(); g.moveTo(-11, 0); g.lineTo(-11, -16); g.arc(0, -16, 11, Math.PI, TAU); g.lineTo(11, 0); g.closePath(); };
const STONE = ['#9a8b7d', '#867868', '#a89888', '#7b6e62', '#918272'];
function forgeBody(g) {
  g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(-6, 2, 50, 4, 0, 0, TAU); g.fill();
  // Trémie en bois (gauche).
  g.strokeStyle = '#5a3a20'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-46, -10); g.lineTo(-47, 0); g.moveTo(-34, -10); g.lineTo(-33, 0); g.stroke();
  poly(g, [[-52, -27], [-28, -27], [-33, -10], [-47, -10]]);
  g.fillStyle = lin(g, 0, -27, 0, -10, [[0, '#cf9d68'], [1, '#7e5030']]); g.fill();
  g.strokeStyle = 'rgba(70,40,18,.55)'; g.lineWidth = 0.45; for (const y of [-21.5, -16]) { g.beginPath(); g.moveTo(-50 + (y + 27) * 0.3, y); g.lineTo(-30 - (y + 27) * 0.3, y); g.stroke(); }
  g.fillStyle = '#4a2c16'; g.fillRect(-52.5, -28.5, 25, 2.2);
  g.fillStyle = 'rgba(255,230,190,.35)'; g.fillRect(-52.5, -28.5, 25, 0.5);
  // Cheminée.
  g.fillStyle = '#4a2a1c'; g.fillRect(6, -78, 13, 42);
  for (let r = 0; r < 7; r++) for (let k = 0; k < 2; k++) {
    const x = 6 + k * 6.5 - (r % 2) * 3.25, y = -78 + r * 6;
    const xx = Math.max(6, x), ww = Math.min(19, x + 6.5) - xx - 0.6; if (ww <= 0) continue;
    g.fillStyle = ['#8c4a32', '#7a3e2a', '#9a5638'][(r + k) % 3]; g.fillRect(xx + 0.3, y + 0.3, ww, 5.4);
    g.fillStyle = 'rgba(255,210,170,.18)'; g.fillRect(xx + 0.3, y + 0.3, ww, 0.6);
  }
  rrect(g, 4, -81, 17, 4, 1); g.fillStyle = '#3a3432'; g.fill(); g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(4.5, -81, 16, 0.6);
  // Four en pierre.
  kiln(g); g.fillStyle = '#43362f'; g.fill();
  g.save(); kiln(g); g.clip();
  for (let r = 0; r < 9; r++) {
    const y = -54 + r * 6.1, off = (r % 2) * 5;
    for (let x = -34 - off; x < 30; x += 10) {
      const w = 9 + hash(r, x | 0) * 2, col = STONE[(hash(x | 0, r + 7) * STONE.length) | 0];
      rrect(g, x + 0.5, y + 0.5, w - 1, 5.2, 1.8); g.fillStyle = lin(g, 0, y, 0, y + 6, [[0, col], [1, '#5a4c42']]); g.fill();
      g.fillStyle = 'rgba(255,240,220,.16)'; g.fillRect(x + 1.5, y + 0.8, w - 3, 0.6);
    }
  }
  g.fillStyle = grad(g, -6, -30, 10, 0, -24, 40, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(20,10,4,.45)']]); g.fillRect(-30, -54, 60, 56);
  g.restore();
  kiln(g); g.strokeStyle = '#2e241e'; g.lineWidth = 0.8; g.stroke();
  // Bouche voûtée.
  mouth(g); g.fillStyle = '#100703'; g.fill();
  for (let k = 0; k < 9; k++) {
    const a0 = Math.PI + (k * Math.PI) / 9, a1 = a0 + Math.PI / 9;
    g.beginPath(); g.arc(0, -16, 15, a0, a1); g.arc(0, -16, 11, a1, a0, true); g.closePath();
    g.fillStyle = k % 2 ? '#b3a493' : '#9c8d7e'; g.fill(); g.strokeStyle = '#3a2e27'; g.lineWidth = 0.5; g.stroke();
  }
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { rrect(g, s > 0 ? 11 : -15, -16 + k * 5.4, 4, 5.2, 1); g.fillStyle = k % 2 ? '#a69685' : '#928373'; g.fill(); g.strokeStyle = '#3a2e27'; g.lineWidth = 0.4; g.stroke(); }
  // Plateau de sortie (droite).
  g.strokeStyle = '#4b5257'; g.lineWidth = 1; g.beginPath(); g.moveTo(21, -2); g.lineTo(21, 0.5); g.moveTo(39, -2); g.lineTo(39, 0.5); g.stroke();
  rrect(g, 17, -5, 25, 3.2, 1.2); g.fillStyle = lin(g, 0, -5, 0, -1.8, [[0, '#c3ccd1'], [1, '#5f676d']]); g.fill();
  g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(17.6, -5, 24, 0.45);
}
export function drawForge(c, ox, oy, T, f, pending) {
  put(c, forgeB, ox, oy);
  c.save(); c.translate(ox, oy);
  const I = f.cur ? 1 : 0.5, fl = 0.85 + 0.12 * Math.sin(T * 17) + 0.08 * Math.sin(T * 7.3);
  c.save(); mouth(c); c.clip();
  c.fillStyle = grad(c, 0, -2, 0, 0, -6, 20, [[0, `rgba(255,205,100,${0.95 * I * fl})`], [0.4, `rgba(240,110,30,${0.75 * I})`], [1, 'rgba(60,10,0,0)']]); c.fillRect(-12, -28, 24, 28);
  c.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 5; k++) {
    const fx = -7 + k * 3.5, h = (5 + 9 * vn(T * 2.6 + k * 3.1, k)) * (0.55 + 0.45 * I) * fl;
    c.beginPath(); c.moveTo(fx - 2.6, 0); c.quadraticCurveTo(fx - 2.2, -h * 0.5, fx + Math.sin(T * 5 + k) * 1.3, -h); c.quadraticCurveTo(fx + 2.2, -h * 0.5, fx + 2.6, 0); c.closePath();
    c.fillStyle = lin(c, 0, 0, 0, -h, [[0, 'rgba(255,240,180,.85)'], [0.4, 'rgba(255,150,40,.65)'], [1, 'rgba(255,60,0,0)']]); c.fill();
  }
  c.globalCompositeOperation = 'source-over';
  if (f.cur) {
    c.fillStyle = '#2a1a12'; c.beginPath(); c.moveTo(-5, -7); c.lineTo(5, -7); c.lineTo(4, -2.5); c.lineTo(-4, -2.5); c.closePath(); c.fill();
    c.fillStyle = rgba(lite(f.cur.o.c, 0.4 + 0.4 * f.prog), 0.95); c.beginPath(); c.ellipse(0, -7, 4.6, 1.3, 0, 0, TAU); c.fill();
  }
  c.restore();
  c.globalCompositeOperation = 'lighter';
  blitGlow(c, [255, 150, 60], 0, -8, 46, 0.22 * (0.6 + 0.4 * I) * fl);
  c.globalCompositeOperation = 'source-over';
  if (f.cur) { c.strokeStyle = 'rgba(255,196,120,.95)'; c.lineWidth = 1.3; c.lineCap = 'round'; c.beginPath(); c.arc(0, -16, 17.2, Math.PI, Math.PI + Math.PI * Math.min(1, f.prog)); c.stroke(); }
  const q = f.queue.length + (pending || 0);
  for (let k = 0; k < Math.min(6, f.queue.length); k++) blitOre(c, 'raw', f.queue[k].o, -46 + (k % 3) * 6, -27.5 - Math.floor(k / 3) * 3.4, 3, f.queue[k].v);
  for (let k = 0; k < Math.min(15, f.stock.length); k++) { const col = k % 5, row = Math.floor(k / 5); blitOre(c, 'ref', f.stock[k].o, 20.5 + col * 4.6 + (row % 2) * 1.5, -7.2 - row * 3.2, 2.3, 0); }
  c.restore();
  return q;
}
