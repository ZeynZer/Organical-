// Rendu de la scène : ciel, sous-sol, minerais, bâtiments, créatures, effets, interface dans le monde.
import { W, SURF, H, Y0, LAB_X, HOLES, FX, ORES, WORM, FORGE, AUTO_LVL } from './config.js';
import { TAU, clamp, rgba, lite, grad, rrect, fmt, fm, seeded, hash, ease } from './util.js';
import { surfAt, world } from './world.js';
import { blitOre, blitGlow, blitSoft, blitCloud, blitCoin, getK } from './sprites.js';
import { drawWorm, N, SP } from './worm.js';
import { drawSnail } from './snail.js';
import { drawLab, drawForge } from './buildings.js';
import { G, pat, wormPts, pilePos, stockValue } from './game.js';

export const V = { c: null, dpr: 1, sc: 1, offX: 0, camY: 0, viewH: 0, cssW: 0, cssH: 0, cam0: 0, marks: [], hud: { x: 0, y: 0 } };

/* Herbe : brins regroupés par teinte pour peu d'appels de dessin. */
const BACK = [], FRONT = [], DAISY = [];
{
  const r = seeded(11), pal = (f) => Array.from({ length: 6 }, (_, i) => `hsl(${84 + i * 5},${42 + i * 3}%,${f ? 36 + i * 2.4 : 24 + i * 2.6}%)`);
  const pb = pal(0), pf = pal(1);
  for (const g of pb) BACK.push({ col: g, b: [] }); for (const g of pf) FRONT.push({ col: g, b: [] });
  for (let x = 0; x < W; x += 1.2) {
    const f = r() < 0.36, bl = { x: x + r() * 1.2, h: (f ? 4 : 6) + r() * (f ? 5 : 9), ln: (r() - 0.5) * 2.4 };
    if (Math.abs(bl.x - LAB_X) < 41 && !f) bl.h *= 0.6;
    (f ? FRONT : BACK)[(r() * 6) | 0].b.push(bl);
  }
  for (let i = 0, n = 0; i < 40 && n < 8; i++) { const x = 8 + r() * (W - 16); if (HOLES.some((h) => Math.abs(x - h) < 30) || Math.abs(x - LAB_X) < 46 || x > FX - 58) continue; n++; DAISY.push({ x, h: 7 + r() * 5, s: 0.8 + r() * 0.4 }); }
}
function grass(c, groups, T, front) {
  c.lineCap = 'round'; c.lineWidth = front ? 0.8 : 1.05;
  const holes = G.worms.map((w) => w.hx);
  for (const g of groups) {
    c.strokeStyle = g.col; c.beginPath();
    for (const b of g.b) {
      if (holes.some((h) => Math.abs(b.x - h) < 6)) continue;
      const by = surfAt(b.x) + 1, sw = Math.sin(T * 1.3 + b.x * 0.04) * 1.4 + Math.sin(T * 2.7 + b.x * 0.13) * 0.5;
      c.moveTo(b.x, by); c.quadraticCurveTo(b.x + b.ln * 0.4, by - b.h * 0.6, b.x + b.ln + sw, by - b.h);
    }
    c.stroke();
  }
  if (!front) return;
  for (const d of DAISY) {
    const by = surfAt(d.x), sw = Math.sin(T * 1.3 + d.x * 0.04) * 1.2, tx = d.x + sw, ty = by - d.h;
    c.strokeStyle = '#5d8a3e'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(d.x, by); c.quadraticCurveTo(d.x, by - d.h * 0.5, tx, ty); c.stroke();
    c.fillStyle = '#fbfaf3'; for (let k = 0; k < 7; k++) { const a = (k / 7) * TAU; c.beginPath(); c.ellipse(tx + Math.cos(a) * 1.4 * d.s, ty + Math.sin(a) * 1.4 * d.s, 1 * d.s, 0.5 * d.s, a, 0, TAU); c.fill(); }
    c.fillStyle = '#f2c33a'; c.beginPath(); c.arc(tx, ty, 0.75 * d.s, 0, TAU); c.fill();
  }
}
function hill(c, y0, amp, f, col, xl, xr) { c.fillStyle = col; c.beginPath(); c.moveTo(xl, y0 + 80); for (let x = xl; x <= xr + 6; x += 6) c.lineTo(x, y0 - amp * (0.6 + 0.4 * Math.sin(x * f + 1.7)) - amp * 0.35 * Math.sin(x * f * 2.3)); c.lineTo(xr, y0 + 80); c.fill(); }
export function pill(c, x, y, txt, hot, sz = 7.5) {
  c.font = `600 ${sz}px Fredoka,ui-rounded,sans-serif`; const w = c.measureText(txt).width + sz * 1.4, h = sz + 6;
  x = clamp(x, w / 2 + 3, W - w / 2 - 3);
  rrect(c, x - w / 2, y - h / 2, w, h, h / 2); c.fillStyle = hot ? 'rgba(212,98,40,.94)' : 'rgba(22,14,9,.8)'; c.fill();
  c.strokeStyle = hot ? 'rgba(255,214,170,.5)' : 'rgba(255,236,210,.18)'; c.lineWidth = 0.5; c.stroke();
  c.fillStyle = '#fbf1e4'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, x, y + 0.4);
}
function butterfly(c, i, T) {
  const x = 120 + i * 120 + Math.sin(T * 0.37 + i * 2) * 70 + Math.sin(T * 1.3 + i) * 8, y = SURF - 34 - i * 14 + Math.sin(T * 0.9 + i * 3) * 12 + Math.sin(T * 5 + i) * 2;
  const f = Math.abs(Math.sin(T * 13 + i)), col = i ? '#fff6d8' : '#ffe08a';
  c.save(); c.translate(x, y); c.scale(Math.cos(T * 0.37 + i * 2) > 0 ? 1 : -1, 1);
  c.fillStyle = col; c.strokeStyle = 'rgba(80,60,30,.5)'; c.lineWidth = 0.3;
  for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 0.2, -1.6 * f, 2.2, 1.6 * f + 0.25, s * 0.5, 0, TAU); c.fill(); c.stroke(); }
  c.fillStyle = '#3a2a1a'; c.fillRect(-0.4, -0.6, 2.6, 0.9);
  c.restore();
}

let darkG = null, liteRef = 0;
export function render() {
  const { c, dpr, sc, offX, cssW, cssH } = V, camY = V.camY, viewH = V.viewH, T = G.T, K = getK();
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const sy = (SURF - camY) * sc, xl = -offX / sc - 2, xr = (cssW - offX) / sc + 2;
  if (sy > 0) {
    const g = c.createLinearGradient(0, sy - cssH * 0.9, 0, sy); g.addColorStop(0, '#4f93d0'); g.addColorStop(0.65, '#a7d0ec'); g.addColorStop(1, '#e8f3ee');
    c.fillStyle = g; c.fillRect(0, 0, cssW, sy + 2);
    const sx0 = cssW * 0.8, sy0 = sy - cssH * 0.5;
    c.fillStyle = grad(c, sx0, sy0, 0, sx0, sy0, cssH * 0.55, [[0, 'rgba(255,250,224,.85)'], [0.08, 'rgba(255,244,210,.5)'], [0.3, 'rgba(255,240,200,.12)'], [1, 'rgba(255,240,200,0)']]); c.fillRect(0, 0, cssW, sy);
  }
  c.fillStyle = '#22150d'; c.fillRect(0, Math.max(0, sy), cssW, cssH);
  c.setTransform(dpr * sc, 0, 0, dpr * sc, dpr * offX, -dpr * sc * camY);
  if (camY < SURF + 20) {
    const k = camY - V.cam0;
    for (let i = 0; i < 5; i++) { const span = xr - xl + 200; blitCloud(c, xl - 100 + ((((i * 113 + T * (2.5 + i * 0.8)) % span) + span) % span), SURF - 160 - i * 26 + k * 0.45, 0.75 + (i % 3) * 0.2); }
    hill(c, SURF - 24 + k * 0.3, 20, 0.012, '#a6c5ac', xl, xr);
    hill(c, SURF - 7 + k * 0.15, 12, 0.02, '#80ab71', xl, xr);
    butterfly(c, 0, T); butterfly(c, 1, T);
  }
  // Sous-sol.
  const y0 = Math.max(Y0, camY - 2), y1 = Math.min(H, camY + viewH + 2), R = world.R;
  if (y1 > y0) {
    const a = (y0 - Y0) * R, hh = (y1 - y0) * R;
    c.drawImage(world.comp, 0, a, world.comp.width, hh, 0, y0, W, y1 - y0);
  }
  // Minerais découverts.
  const b0 = Math.max(0, Math.floor((camY - 20 - SURF) / 20)), b1 = Math.floor((camY + viewH + 20 - SURF) / 20);
  c.globalCompositeOperation = 'lighter';
  for (let b = b0; b <= b1; b++) { const L = world.bands[b]; if (L) for (const i of L) { const o = world.ores[i]; if (o.rv && !o.tk) blitGlow(c, o.o.c, o.x, o.y, o.r * 3, 0.18 + clamp((o.y - SURF) / 900, 0, 1) * 0.3); } }
  c.globalCompositeOperation = 'source-over';
  for (let b = b0; b <= b1; b++) {
    const L = world.bands[b]; if (!L) continue;
    for (const i of L) {
      const o = world.ores[i]; if (!o.rv || o.tk) continue;
      blitOre(c, 'raw', o.o, o.x, o.y, o.r, o.v);
      const ph = (T * 0.5 + o.sd) % 2.6;
      if (ph < 0.4) { const e = Math.sin((ph / 0.4) * Math.PI), gx = o.x + o.r * 0.35, gy = o.y - o.r * 0.45, s = o.r * 0.9 * e; c.strokeStyle = `rgba(255,255,255,${e})`; c.lineWidth = 0.6; c.beginPath(); c.moveTo(gx - s, gy); c.lineTo(gx + s, gy); c.moveTo(gx, gy - s); c.lineTo(gx, gy + s); c.stroke(); }
      const e = T - o.rt; if (e < 1.2) { c.strokeStyle = rgba(lite(o.o.c, 0.4), 0.8 * (1 - e / 1.2)); c.lineWidth = 1.2; c.beginPath(); c.arc(o.x, o.y, o.r + 2 + e * 20, 0, TAU); c.stroke(); }
    }
  }
  // Surface : herbe arrière, bâtiments, terriers, tas.
  grass(c, BACK, T, false);
  drawLab(c, LAB_X, surfAt(LAB_X) + 1, T, !G.labSeen && G.money >= 12);
  const pend = drawForge(c, FX, surfAt(FX) + 1, T, G.forge, G.forge.pend);
  for (const w of G.worms) {
    const x = w.hx, b = surfAt(x);
    c.fillStyle = '#150b05'; c.beginPath(); c.ellipse(x, b + 0.6, 4.8, 2.1, 0, 0, TAU); c.fill();
    const n = Math.min(9, 2 + w.trips);
    for (let k = 0; k < n; k++) { const hx = x - 4 - hash(w.i, k) * 9, hy = b - 0.4 - hash(k, w.i + 5) * 1.1, r = 1.2 + hash(k + 3, w.i) * 1; c.fillStyle = '#4a3020'; c.beginPath(); c.arc(hx, hy, r, 0, TAU); c.fill(); c.fillStyle = 'rgba(160,120,90,.35)'; c.beginPath(); c.arc(hx - r * 0.3, hy - r * 0.35, r * 0.45, 0, TAU); c.fill(); }
    const p = G.piles[w.i];
    for (let k = 0; k < p.length; k++) { const [px, py] = pilePos(w.i, k); blitOre(c, 'raw', p[k].o, px, py, 3.4, p[k].v); }
  }
  // Vers.
  const wst = WORM(G.wormLvl);
  for (const w of G.worms) {
    const Q = wormPts(w);
    if (w.st === 'rest') { const sw = Math.sin(T * 2.2 + w.i) * 1.6, lift = 1.5 + Math.sin(T * 1.1 + w.i) * 0.6; for (let i = 0; i < 4; i++) { const f = 1 - i / 4; Q[i][0] += sw * f * 0.4; Q[i][1] -= lift * f * f * 2.2; } }
    drawWorm(c, Q, w.ph, T, clamp((Q[0][1] - SURF) / 1500, 0, 1) * 0.5);
    if (w.carry) { const q = pat(w.path, w.s + 4.5); blitOre(c, 'raw', w.carry.o, q[0], q[1], w.carry.r * 0.8, w.carry.v); }
  }
  grass(c, FRONT, T, true);
  // Bave des escargots.
  if (G.slime.length > 1) {
    c.lineCap = 'round'; c.lineWidth = 1.1;
    for (let i = 1; i < G.slime.length; i++) { const a = G.slime[i - 1], b2 = G.slime[i]; if (Math.abs(a.x - b2.x) > 4) continue; const al = Math.max(0, 1 - (T - b2.t) / 9) * 0.5; c.strokeStyle = `rgba(235,245,255,${al})`; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b2.x, b2.y); c.stroke(); }
  }
  for (const s of G.snails) drawSnail(c, s.x, surfAt(s.x) + 0.6, s.dir, s.ph, T + s.i * 1.7, s.load, K, 1);
  // Fumée.
  for (const p of G.puffs) { const e = p.l / p.ml; blitSoft(c, p.x, p.y, p.r + e * 10, p.a * Math.sin(Math.min(1, e * 4) * Math.PI / 2) * (1 - e)); }
  // Objets en vol.
  for (const f of G.fly) { const e = ease(clamp((G.T - f.t0) / f.d, 0, 1)), x = f.x0 + (f.x1 - f.x0) * e, y = f.y0 + (f.y1 - f.y0) * e - Math.sin(e * Math.PI) * f.h; blitOre(c, f.kind, f.it.o, x, y, f.r * (1 + 0.2 * Math.sin(e * Math.PI)), f.it.v); }
  // Particules.
  for (const p of G.parts) {
    const a = p.l / p.ml;
    if (p.sp) { c.globalCompositeOperation = 'lighter'; c.fillStyle = rgba(p.col, a); c.beginPath(); c.arc(p.x, p.y, p.s * a + 0.2, 0, TAU); c.fill(); c.globalCompositeOperation = 'source-over'; }
    else { c.fillStyle = rgba(p.col, Math.min(1, a * 1.6)); c.fillRect(p.x, p.y, p.s, p.s); }
  }
  // Repères dans le monde.
  for (const w of G.worms) {
    const b = surfAt(w.hx);
    if (w.blk) pill(c, w.hx + 16, b - 22 + Math.sin(T * 3), 'Tas plein', true);
    else if (w.st === 'rest' && !wst.auto) { const p = (T * 0.9 + w.i * 0.3) % 1; c.strokeStyle = `rgba(255,190,130,${0.7 * (1 - p)})`; c.lineWidth = 1; c.beginPath(); c.ellipse(w.hx - 22, b - 3, 18 + p * 14, 5 + p * 5, 0, 0, TAU); c.stroke(); if (w.trips === 0 && G.sold === 0) pill(c, w.hx - 20, b - 26 + Math.sin(T * 2.4) * 1.5, 'Touchez le ver pour creuser', true, 8); }
  }
  const sv = stockValue(), fb = surfAt(FX);
  if (G.forge.stock.length) pill(c, FX - 2, fb - 92 + Math.sin(T * 2.6) * (FORGE(G.forgeLvl).auto ? 0 : 1.2), FORGE(G.forgeLvl).auto ? fmt(sv) : 'Vendre · ' + fmt(sv), !FORGE(G.forgeLvl).auto, 8);
  else if (G.forge.cur || G.forge.queue.length || pend) pill(c, FX - 2, fb - 92, 'Fonte · ' + (G.forge.queue.length + (G.forge.cur ? 1 : 0)) + ' brut', false, 7);
  if (!G.labSeen && G.money >= 12) pill(c, LAB_X, surfAt(LAB_X) - 86 + Math.sin(T * 2.4) * 1.5, 'Labo : faites évoluer vos organismes', true, 8);
  for (const p of G.pops) { const e = (T - p.t0) / 1.4; c.globalAlpha = 1 - e * e; c.font = `700 ${p.big ? 12 : 9}px Fredoka,ui-rounded,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 2.6; c.strokeStyle = 'rgba(40,20,8,.7)'; const y = p.y - ease(Math.min(1, e * 1.5)) * 16; c.strokeText(p.txt, p.x, y); c.fillStyle = '#ffe3b3'; c.fillText(p.txt, p.x, y); c.globalAlpha = 1; }
  if (H < camY + viewH) { c.fillStyle = '#120c0a'; c.fillRect(0, H, W, camY + viewH - H + 10); }
  // Écran : bandes latérales, règle, marqueurs, pièces.
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (offX > 1) {
    const ys = Math.max(0, sy); c.fillStyle = '#24160e'; c.fillRect(0, ys, offX, cssH); c.fillRect(offX + W * sc, ys, cssW, cssH);
    if (sy > -6) { c.fillStyle = '#5b8a3c'; c.fillRect(0, sy - 3, offX, 5); c.fillRect(offX + W * sc, sy - 3, cssW, 5); }
    for (const [x, d] of [[offX, 1], [offX + W * sc, -1]]) { const g = c.createLinearGradient(x, 0, x + d * 24, 0); g.addColorStop(0, 'rgba(0,0,0,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(Math.min(x, x + d * 24), ys, 24, cssH); }
  }
  c.font = '500 10.5px Fredoka,ui-rounded,sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle';
  c.strokeStyle = 'rgba(255,236,210,.32)'; c.lineWidth = 1; c.beginPath();
  for (let d = 25; d <= 1650; d += 25) { const y = (SURF + d - camY) * sc; if (y < 0 || y > cssH) continue; const L = d % 100 === 0 ? 10 : d % 50 === 0 ? 6 : 3; c.moveTo(offX, y); c.lineTo(offX + L, y); }
  c.stroke();
  for (let d = 50; d <= 1650; d += 50) { const y = (SURF + d - camY) * sc; if (y < 0 || y > cssH) continue; const t = String(d / 100).replace('.', ',') + ' m'; c.lineWidth = 2.4; c.strokeStyle = 'rgba(0,0,0,.35)'; c.strokeText(t, offX + 13, y); c.fillStyle = 'rgba(255,236,210,.62)'; c.fillText(t, offX + 13, y); }
  V.marks = []; c.font = '600 12px Fredoka,ui-rounded,sans-serif'; c.textAlign = 'center';
  for (const w of G.worms) {
    const hd = pat(w.path, w.s), ys = (hd[1] - camY) * sc; let top;
    if (ys < 70 && hd[1] > SURF + 2) top = true; else if (ys > cssH - 24) top = false; else continue;
    const t = 'Ver ' + (w.i + 1) + ' · ' + fm(Math.max(0, hd[1] - surfAt(hd[0]))), ww = c.measureText(t).width + 30, x = clamp(offX + hd[0] * sc, ww / 2 + 6, cssW - ww / 2 - 6), y = top ? 92 : cssH - 26;
    rrect(c, x - ww / 2, y - 14, ww, 28, 14); c.fillStyle = 'rgba(22,14,9,.82)'; c.fill(); c.strokeStyle = 'rgba(255,236,210,.18)'; c.lineWidth = 1; c.stroke();
    c.fillStyle = '#e8904f'; c.beginPath(); const ax = x - ww / 2 + 12; if (top) { c.moveTo(ax - 4, y + 2); c.lineTo(ax + 4, y + 2); c.lineTo(ax, y - 4); } else { c.moveTo(ax - 4, y - 2); c.lineTo(ax + 4, y - 2); c.lineTo(ax, y + 4); } c.fill();
    c.fillStyle = '#fbf1e4'; c.textBaseline = 'middle'; c.fillText(t, x + 6, y + 0.5); V.marks.push({ x: x - ww / 2, y: y - 14, w: ww, h: 28, w2: w });
  }
  for (const t of G.taps) { const e = (T - t.t0) / 0.5; c.strokeStyle = `rgba(255,240,220,${0.6 * (1 - e)})`; c.lineWidth = 1.5; c.beginPath(); c.arc(t.x, t.y, 8 + e * 22, 0, TAU); c.stroke(); }
  for (const k of G.coins) {
    const e = (T - k.t0) / k.d; if (e < 0) continue;
    const sx0 = offX + k.x * sc, sy0 = (k.y - camY) * sc, mx = sx0 + k.sx, my = sy0 + k.sy, te = ease(e), u = 1 - te;
    const x = u * u * sx0 + 2 * u * te * mx + te * te * V.hud.x, y = u * u * sy0 + 2 * u * te * my + te * te * V.hud.y;
    blitCoin(c, x, y, 9 * (1 - e * 0.35), dpr);
  }
}
