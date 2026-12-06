// Rendu de l'escargot : pied qui ondule, coquille spiralée mise en cache, tentacules oculaires.
import { TAU, grad, lin, hash, makeCanvas } from './util.js';
import { blitOre } from './sprites.js';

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

// x, y : point au sol ; dir : 1 vers la droite, -1 vers la gauche.
export function drawSnail(c, x, y, dir, ph, T, load, K, scale = 1) {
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
