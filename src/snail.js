// Rendu de l'escargot : pied qui ondule, coquille spiralée mise en cache, tentacules oculaires.
import { TAU, grad, lin, hash, makeCanvas } from './util.js';
import { blitOre } from './sprites.js';
import { CARRIER } from './config.js';
import { art, scaled } from './art.js';

const SR = 10; // rayon de la coquille
const SHELLS = new Map(); let shell = null;
function bakeShell(K) {
  const S = SR * 2 + 2, cv = makeCanvas(S * K, S * K), g = cv.getContext('2d');
  g.setTransform(K, 0, 0, K, S * K / 2, S * K / 2);
  g.fillStyle = grad(g, -SR * 0.3, -SR * 0.35, SR * 0.1, 0, 0, SR, [[0, '#f4cf92'], [0.45, '#c98a46'], [0.85, '#8a4f22'], [1, '#5b3014']]);
  g.beginPath(); g.arc(0, 0, SR, 0, TAU); g.fill();
  g.save(); g.beginPath(); g.arc(0, 0, SR, 0, TAU); g.clip(); g.lineCap = 'round';
  const b = Math.log(10) / (2.6 * Math.PI);
  const spiral = (k, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); for (let th = 0; th <= 2.6 * Math.PI; th += 0.06) { const r = SR * 0.1 * Math.exp(b * th) * k, a = th + 0.6; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.stroke(); };
  spiral(0.84, SR * 0.22, 'rgba(92,46,18,.42)');
  spiral(0.93, SR * 0.06, 'rgba(255,228,176,.32)');
  spiral(1, SR * 0.05, 'rgba(58,26,10,.85)');
  g.strokeStyle = 'rgba(70,35,12,.16)'; g.lineWidth = 0.3;
  for (let k = 0; k < 52; k++) { const a = (k / 52) * TAU, r0 = SR * (0.25 + 0.15 * hash(k, 3)); g.beginPath(); g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); g.lineTo(Math.cos(a) * SR, Math.sin(a) * SR); g.stroke(); }
  g.fillStyle = grad(g, -SR * 0.2, -SR * 0.25, SR * 0.5, 0, 0, SR * 1.05, [[0, 'rgba(30,12,4,0)'], [1, 'rgba(30,12,4,.42)']]); g.fillRect(-SR, -SR, SR * 2, SR * 2);
  g.restore();
  g.fillStyle = 'rgba(255,250,235,.75)'; g.beginPath(); g.ellipse(-SR * 0.38, -SR * 0.46, SR * 0.32, SR * 0.14, -0.7, 0, TAU); g.fill();
  g.fillStyle = 'rgba(255,250,235,.4)'; g.beginPath(); g.arc(SR * 0.5, -SR * 0.2, SR * 0.06, 0, TAU); g.fill();
  g.strokeStyle = 'rgba(50,24,8,.6)'; g.lineWidth = 0.6; g.beginPath(); g.arc(0, 0, SR - 0.3, 0, TAU); g.stroke();
  shell = { cv, S, K }; if (SHELLS.size > 6) SHELLS.clear(); SHELLS.set(K, shell);
}

function stalk(c, o, a, T, ph) {
  const sw = Math.sin(T * 1.7 + o * 2) * 1.3, bx = 12.4 + o, by = -9.6;
  const tx = 16.4 + o + sw, ty = -19.2 + Math.sin(T * 2.3 + o) * 0.6 + Math.sin(ph) * 0.3;
  c.strokeStyle = `rgba(176,152,120,${a})`; c.lineWidth = 1.5; c.lineCap = 'round';
  c.beginPath(); c.moveTo(bx, by); c.quadraticCurveTo(14 + o + sw * 0.3, -15, tx, ty); c.stroke();
  c.strokeStyle = `rgba(220,200,170,${a * 0.5})`; c.lineWidth = 0.45; c.beginPath(); c.moveTo(bx - 0.4, by); c.quadraticCurveTo(13.6 + o + sw * 0.3, -15, tx - 0.4, ty); c.stroke();
  c.fillStyle = `rgba(36,26,18,${a})`; c.beginPath(); c.arc(tx, ty, 1.3, 0, TAU); c.fill();
  c.fillStyle = `rgba(255,255,255,${0.85 * a})`; c.beginPath(); c.arc(tx - 0.4, ty - 0.45, 0.4, 0, TAU); c.fill();
}

// x, y : point au sol ; dir : 1 vers la droite, -1 vers la gauche. Sur la plage, le transporteur est un crabe.
export function drawSnail(c, x, y, dir, ph, T, load, K, scale = 1) {
  if (CARRIER.k === 'crabe') drawCrab(c, x, y, dir, ph, T, load, scale); else drawSnailRaw(c, x, y, dir, ph, T, load, K, scale);
}
// Escargot peint : corps qui s'étire et se contracte en rampant, coquille qui tangue par-dessus, brut porté sur le dos.
const SW = 36;
function drawSnailArt(c, x, y, dir, ph, T, load, K, scale) {
  const B = art('escargot_corps'), S = art('escargot_coquille'); if (!B || !S) return false;
  c.save(); c.translate(x, y); c.scale(dir * scale, scale);
  c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(0, 0.6, 17, 2, 0, 0, TAU); c.fill();
  const st = 1 + Math.sin(ph) * 0.045, bh = (SW * B.h) / B.w, kx = K * scale * 1.6;
  c.drawImage(scaled('escargot_corps', SW * kx), -SW / 2, 0.8 - bh, SW * st, bh * (2 - st));
  const sw = SW * 0.665, sh = (sw * S.h) / S.w, bob = Math.sin(ph) * 0.4;
  c.save(); c.translate(-SW / 2 + SW * 0.109 + sw / 2, 0.8 - bh + sh / 2 + bob); c.rotate(-0.04 + Math.sin(ph) * 0.025);
  c.drawImage(scaled('escargot_coquille', sw * kx), -sw / 2, -sh / 2, sw, sh);
  if (load && load.length) for (let i = 0; i < load.length; i++) { const it = load[i]; blitOre(c, 'raw', it.o, (i - (load.length - 1) / 2) * 5.2, -sh / 2 - 1.6 - (i % 2) * 1.2, 3.1, it.v); }
  c.restore(); c.restore();
  return true;
}
export function drawSnailRaw(c, x, y, dir, ph, T, load, K, scale = 1) {
  if (drawSnailArt(c, x, y, dir, ph, T, load, K, scale)) return;
  K = Math.round(K * 4) / 4; if (!shell || shell.K !== K) { shell = SHELLS.get(K); if (!shell) bakeShell(K); }
  c.save(); c.translate(x, y); c.scale(dir * scale, scale);
  const sx = 1 + Math.sin(ph) * 0.05;
  c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(0, 0.8, 17, 2, 0, 0, TAU); c.fill();
  stalk(c, -1.8, 0.55, T + 0.7, ph);
  const body = new Path2D();
  body.moveTo(-16 * sx, 0.4);
  body.quadraticCurveTo(-8 * sx, -3.4, 0, -4.8);
  body.quadraticCurveTo(7, -5.8, 10.5, -9.2);
  body.quadraticCurveTo(13.6, -11.4, 15.2, -8.6);
  body.quadraticCurveTo(16.6, -5.5, 15.2, -2);
  body.quadraticCurveTo(14, 0, 11, 0.4);
  body.closePath();
  c.fillStyle = lin(c, 0, -11, 0, 1, [[0, '#dcc6a8'], [0.6, '#b49b7b'], [1, '#7e6a52']]); c.fill(body);
  c.save(); c.clip(body);
  c.fillStyle = 'rgba(90,70,50,.22)';
  for (let k = 0; k < 16; k++) { c.beginPath(); c.ellipse(-15 + hash(k, 3) * 30, -hash(k, 5) * 9, 0.7 + hash(k, 9) * 0.9, 0.5 + hash(k, 2) * 0.5, 0, 0, TAU); c.fill(); }
  c.fillStyle = 'rgba(60,45,30,.2)';
  for (let k = 0; k < 7; k++) { const px = (((k * 5 + ph * 2.2) % 32) + 32) % 32 - 16; c.fillRect(px * sx, -1.8, 1.2, 2.2); }
  c.fillStyle = 'rgba(255,240,220,.2)'; c.fillRect(-17, -1.1, 34, 0.5);
  c.restore();
  c.strokeStyle = 'rgba(255,248,236,.55)'; c.lineWidth = 0.7; c.lineCap = 'round';
  c.beginPath(); c.moveTo(-12 * sx, -1.9); c.quadraticCurveTo(-4, -4.5, 4, -5.1); c.quadraticCurveTo(8, -6, 11.2, -9); c.stroke();
  c.strokeStyle = 'rgba(60,44,30,.5)'; c.lineWidth = 0.5; c.stroke(body);
  c.strokeStyle = 'rgba(176,152,120,.95)'; c.lineWidth = 1; c.beginPath(); c.moveTo(15, -3.8); c.quadraticCurveTo(17, -4, 18.4, -2.6); c.stroke();
  stalk(c, 0, 1, T, ph);
  const bob = Math.sin(ph) * 0.35, S = shell.S;
  c.save(); c.translate(-3, -12.5 + bob); c.rotate(-0.12 + Math.sin(ph) * 0.02);
  c.drawImage(shell.cv, -S / 2, -S / 2, S, S);
  if (load && load.length) for (let i = 0; i < load.length; i++) { const it = load[i]; blitOre(c, 'raw', it.o, (i - (load.length - 1) / 2) * 5.2, -SR - 2.2 - (i % 2) * 1.2, 3.1, it.v); }
  c.restore();
  c.restore();
}

// Crabe vu de face, qui marche en crabe : carapace vernie, huit pattes articulées qui se lèvent en alternance,
// pinces levées qui portent le minerai au-dessus de la tête (ou qui pincent dans le vide), yeux pédonculés.
function leg(c, bx, by, sd, k, ph, col) {
  const lift = Math.max(0, Math.sin(ph + k * 1.6 + (sd > 0 ? Math.PI : 0))) * 2.4, reach = 6.4 + k * 1.1;
  const kx = bx + sd * (reach * 0.62), ky = by - 4.6 - lift * 0.6 + k * 0.3, fx = bx + sd * (reach + 1.4 + Math.cos(ph + k) * 0.8), fy = -lift;
  c.strokeStyle = col; c.lineWidth = 1.5 - k * 0.12; c.beginPath(); c.moveTo(bx, by); c.lineTo(kx, ky); c.lineTo(fx, fy); c.stroke();
  c.strokeStyle = 'rgba(255,220,190,.35)'; c.lineWidth = 0.4; c.beginPath(); c.moveTo(bx, by - 0.4); c.lineTo(kx, ky - 0.5); c.stroke();
}
function claw(c, sd, up, T, ph) {
  const snap = up ? 0.12 : 0.25 + 0.25 * Math.max(0, Math.sin(T * 3.1 + sd * 1.3)), sx = sd * 9.5, sy = -10.5;
  const ex = up ? sd * 7.5 : sd * 15.5, ey = up ? -22 : -15 + Math.sin(ph * 0.5 + sd) * 0.8, hx = up ? sd * 4.2 : sd * 17.2, hy = up ? -27.5 : -21;
  c.strokeStyle = '#b43c24'; c.lineWidth = 2.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(sx, sy); c.quadraticCurveTo(sd * (up ? 13 : 14), up ? -15 : -11, ex, ey); c.stroke();
  const a = Math.atan2(hy - ey, hx - ex);
  c.save(); c.translate(ex, ey); c.rotate(a);
  c.fillStyle = lin(c, 0, -3, 0, 3, [[0, '#ff8a5c'], [0.55, '#d24a2c'], [1, '#8e2a18']]);
  c.beginPath(); c.ellipse(3.2, 0, 4.4, 3.1, 0, 0, TAU); c.fill();
  // Doigt fixe et doigt mobile (qui pince).
  c.beginPath(); c.moveTo(6.4, -1.6); c.quadraticCurveTo(10.2, -2.6, 11, -0.6); c.quadraticCurveTo(9, -0.4, 6.6, 0.2); c.fill();
  c.save(); c.translate(6.4, 0.8); c.rotate(snap); c.beginPath(); c.moveTo(0, -0.4); c.quadraticCurveTo(3.4, 0.4, 4.2, 2.2); c.quadraticCurveTo(2.2, 1.8, 0, 1.4); c.fill(); c.restore();
  c.fillStyle = '#2a120c'; c.beginPath(); c.arc(10.8, -0.7, 0.45, 0, TAU); c.fill();
  c.fillStyle = 'rgba(255,240,220,.55)'; c.beginPath(); c.ellipse(2.4, -1.5, 2, 0.7, -0.1, 0, TAU); c.fill();
  c.restore();
}
export function drawCrab(c, x, y, dir, ph, T, load, scale = 1) {
  const up = !!(load && load.length), bob = Math.abs(Math.sin(ph * 1.1)) * 0.7, tilt = dir * 0.04 * Math.sin(ph * 1.1);
  c.save(); c.translate(x, y); c.scale(scale * 0.92, scale * 0.92);
  c.fillStyle = 'rgba(0,0,0,.24)'; c.beginPath(); c.ellipse(0, 0.8, 17, 2, 0, 0, TAU); c.fill();
  c.lineCap = 'round'; c.lineJoin = 'round';
  for (let k = 3; k >= 0; k--) for (const sd of [-1, 1]) leg(c, sd * (6 - k * 0.8), -6.5 - bob + k * 0.6, sd, k, ph * 1.1, k % 2 ? '#a8361f' : '#c4462a');
  c.save(); c.translate(0, -bob); c.rotate(tilt);
  // Pinces derrière la carapace quand elles portent, devant sinon.
  if (up) { claw(c, -1, true, T, ph); claw(c, 1, true, T, ph); }
  // Yeux pédonculés.
  for (const sd of [-1, 1]) {
    const ex = sd * 3.4 + Math.sin(T * 1.9 + sd) * 0.3, ey = -17.4 + Math.sin(T * 2.6 + sd * 2) * 0.3;
    c.strokeStyle = '#b8442a'; c.lineWidth = 1.1; c.beginPath(); c.moveTo(sd * 2.6, -12.5); c.lineTo(ex, ey); c.stroke();
    c.fillStyle = '#16100e'; c.beginPath(); c.arc(ex, ey, 1.2, 0, TAU); c.fill();
    c.fillStyle = 'rgba(255,255,255,.9)'; c.beginPath(); c.arc(ex - 0.35, ey - 0.4, 0.38, 0, TAU); c.fill();
  }
  // Carapace : ovale large, bord dentelé, reflets.
  const shell = new Path2D(); shell.moveTo(-12, -9.5);
  for (let k = 0; k <= 8; k++) { const a = Math.PI + (k / 8) * Math.PI, r = k % 2 ? 12.4 : 11.6; shell.lineTo(Math.cos(a) * r, -9 + Math.sin(a) * 6.4 * (r / 12)); }
  shell.quadraticCurveTo(10.4, -4.4, 0, -3.6); shell.quadraticCurveTo(-10.4, -4.4, -12, -9.5); shell.closePath();
  c.fillStyle = grad(c, -3, -13.5, 1, 0, -9, 13, [[0, '#ff9b6a'], [0.45, '#e2552f'], [0.85, '#a8321c'], [1, '#7a2212']]); c.fill(shell);
  c.save(); c.clip(shell);
  c.fillStyle = 'rgba(255,214,170,.35)'; for (let k = 0; k < 14; k++) { c.beginPath(); c.arc(-9 + hash(k, 4) * 18, -13 + hash(k, 7) * 7, 0.35 + hash(k, 9) * 0.5, 0, TAU); c.fill(); }
  c.fillStyle = 'rgba(80,16,8,.25)'; c.beginPath(); c.ellipse(0, -4.6, 12, 2.4, 0, 0, TAU); c.fill();
  c.restore();
  c.strokeStyle = 'rgba(90,20,10,.7)'; c.lineWidth = 0.5; c.stroke(shell);
  c.strokeStyle = 'rgba(120,30,16,.45)'; c.lineWidth = 0.35; c.beginPath(); c.moveTo(-4, -13.6); c.quadraticCurveTo(0, -11.6, 4, -13.6); c.moveTo(-6, -10.6); c.quadraticCurveTo(0, -8.8, 6, -10.6); c.stroke();
  c.fillStyle = 'rgba(255,248,236,.6)'; c.beginPath(); c.ellipse(-4.6, -13.4, 3.4, 0.9, -0.2, 0, TAU); c.fill();
  // Bouche qui mâchonne.
  c.strokeStyle = 'rgba(70,16,8,.8)'; c.lineWidth = 0.45; c.beginPath(); c.moveTo(-1.2, -5.4); c.quadraticCurveTo(0, -5 + Math.sin(T * 7) * 0.3, 1.2, -5.4); c.stroke();
  if (!up) { claw(c, -1, false, T, ph); claw(c, 1, false, T, ph); }
  if (up) for (let i = 0; i < load.length; i++) { const it = load[i]; blitOre(c, 'raw', it.o, (i - (load.length - 1) / 2) * 5, -29.5 - (i % 2) * 1.6, 3.1, it.v); }
  c.restore(); c.restore();
}
