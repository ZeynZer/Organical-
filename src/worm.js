// Rendu du ver de terre : corps segmenté, onde de contraction, clitellum, anneaux, reflets humides.
import { clamp, grad } from './util.js';
import { drawChain } from './chain.js';
import { getK } from './sprites.js';

const VER = { h: 'ver_tete', b: 'ver_corps', t: 'ver_queue' };

export const N = 16, SP = 3.7, WR = 3.7;
const LD = [-0.3, -0.954]; // direction de la lumière (du haut, légèrement à gauche)

// Q : N points [x, y], de la tête vers la queue.
export function drawWorm(c, Q, ph, T, dark = 0, wr = WR, rim = 0) {
  // Ver peint (tête, anneaux, queue) quand les images sont là.
  if (drawChain(c, Q, wr * 2.3, VER, getK(), ph, { tmax: 0.3, hmax: 0.3, wave: 0.09 })) return;
  const n = Q.length, RR = [], NX = [], NY = [];
  for (let i = 0; i < n; i++) {
    const f = i / (n - 1);
    let r = wr;
    if (f < 0.14) r *= 0.5 + 0.5 * Math.sin((f / 0.14) * Math.PI / 2);
    else if (f > 0.66) r *= 1 - 0.55 * Math.pow((f - 0.66) / 0.34, 1.5);
    if (f > 0.2 && f < 0.36) r *= 1.13;
    r *= 1 + 0.12 * Math.sin(ph - i * 0.8);
    RR.push(r);
    const a = Q[Math.max(0, i - 1)], b = Q[Math.min(n - 1, i + 1)], dx = a[0] - b[0], dy = a[1] - b[1], l = Math.hypot(dx, dy) || 1;
    NX.push(-dy / l); NY.push(dx / l);
  }
  const body = new Path2D();
  body.moveTo(Q[0][0] + NX[0] * RR[0], Q[0][1] + NY[0] * RR[0]);
  for (let i = 1; i < n; i++) body.lineTo(Q[i][0] + NX[i] * RR[i], Q[i][1] + NY[i] * RR[i]);
  const tn = Math.atan2(NY[n - 1], NX[n - 1]); body.arc(Q[n - 1][0], Q[n - 1][1], RR[n - 1], tn, tn + Math.PI);
  for (let i = n - 2; i >= 0; i--) body.lineTo(Q[i][0] - NX[i] * RR[i], Q[i][1] - NY[i] * RR[i]);
  const hn = Math.atan2(-NY[0], -NX[0]); body.arc(Q[0][0], Q[0][1], RR[0], hn, hn + Math.PI);
  body.closePath();

  const g = c.createLinearGradient(Q[0][0], Q[0][1], Q[n - 1][0], Q[n - 1][1]);
  g.addColorStop(0, '#7c3240'); g.addColorStop(0.3, '#b45e68'); g.addColorStop(1, '#bb7c7e');
  c.fillStyle = g; c.fill(body);
  c.save(); c.clip(body); c.lineCap = 'round'; c.lineJoin = 'round';
  const side = (i) => clamp((NX[i] * LD[0] + NY[i] * LD[1]) * 3, -1, 1);
  const off = (k) => { c.beginPath(); for (let i = 0; i < n; i++) { const q = side(i) * RR[i] * k, x = Q[i][0] + NX[i] * q, y = Q[i][1] + NY[i] * q; i ? c.lineTo(x, y) : c.moveTo(x, y); } };
  off(-1.05); c.strokeStyle = 'rgba(58,12,24,.5)'; c.lineWidth = wr * 1.1; c.stroke();
  const c0 = Math.round(n * 0.25), c1 = Math.round(n * 0.37);
  c.beginPath(); for (let i = c0; i <= c1; i++) i === c0 ? c.moveTo(Q[i][0], Q[i][1]) : c.lineTo(Q[i][0], Q[i][1]);
  c.strokeStyle = 'rgba(238,142,112,.5)'; c.lineWidth = wr * 2.4; c.lineCap = 'butt'; c.stroke(); c.lineCap = 'round';
  off(0.45); c.strokeStyle = 'rgba(255,198,192,.36)'; c.lineWidth = wr * 0.75; c.stroke();
  c.strokeStyle = 'rgba(70,18,30,.3)'; c.lineWidth = wr * 0.11; c.beginPath();
  for (let i = 1; i < n - 1; i++) for (const h of [0, 0.5]) {
    const i1 = Math.min(n - 1, i + 1), x = Q[i][0] + (Q[i1][0] - Q[i][0]) * h, y = Q[i][1] + (Q[i1][1] - Q[i][1]) * h, r = RR[i] * 1.05;
    c.moveTo(x - NX[i] * r, y - NY[i] * r); c.lineTo(x + NX[i] * r, y + NY[i] * r);
  }
  c.stroke();
  c.lineWidth = wr * 0.13;
  for (let i = 1; i < n - 2; i++) {
    const a = 0.2 + 0.6 * Math.max(0, Math.sin(T * 2.2 + i * 0.9 - ph * 0.3)), q0 = side(i) * RR[i] * 0.6, q1 = side(i + 1) * RR[i + 1] * 0.6;
    c.strokeStyle = `rgba(255,246,242,${a})`; c.beginPath();
    c.moveTo(Q[i][0] + NX[i] * q0, Q[i][1] + NY[i] * q0); c.lineTo(Q[i + 1][0] + NX[i + 1] * q1, Q[i + 1][1] + NY[i + 1] * q1); c.stroke();
  }
  c.fillStyle = grad(c, Q[0][0], Q[0][1], 0, Q[0][0], Q[0][1], wr * 1.8, [[0, 'rgba(90,20,34,.55)'], [1, 'rgba(90,20,34,0)']]);
  c.fillRect(Q[0][0] - wr * 2, Q[0][1] - wr * 2, wr * 4, wr * 4);
  if (dark > 0) { c.fillStyle = `rgba(12,6,3,${dark})`; c.fill(body); }
  // Lumière de contre-jour bioluminescente (galeries) sur le flanc à l'ombre, et petits points lumineux du clitellum.
  if (rim > 0) {
    off(-0.92); c.strokeStyle = `rgba(110,230,255,${0.55 * rim})`; c.lineWidth = wr * 0.42; c.stroke();
    c.globalCompositeOperation = 'lighter';
    for (let i = c0; i <= c1; i++) { const a = rim * (0.35 + 0.35 * Math.sin(T * 3 + i)); c.fillStyle = `rgba(140,240,255,${a})`; c.beginPath(); c.arc(Q[i][0] + NX[i] * RR[i] * 0.3, Q[i][1] + NY[i] * RR[i] * 0.3, wr * 0.16, 0, Math.PI * 2); c.fill(); }
    c.globalCompositeOperation = 'source-over';
  }
  c.restore();
  c.strokeStyle = 'rgba(46,12,20,.55)'; c.lineWidth = wr * 0.15; c.stroke(body);
}

// Larve de hanneton : gros corps blanc crème en C, segments bombés, arrière translucide et sombre,
// capsule céphalique orangée, mandibules, trois paires de pattes. Q : points de la tête vers la queue.
export function drawLarva(c, Q, ph, T, dark = 0, wr = 5, rim = 0) {
  const n = Q.length, RR = [], NX = [], NY = [];
  for (let i = 0; i < n; i++) {
    const f = i / (n - 1);
    let r = wr * (f < 0.12 ? 0.78 : f > 0.72 ? 1.18 - 0.35 * Math.pow((f - 0.72) / 0.28, 2) : 0.9 + f * 0.3);
    r *= 1 + 0.06 * Math.sin(ph * 1.4 - i * 1.1);
    RR.push(r);
    const a = Q[Math.max(0, i - 1)], b = Q[Math.min(n - 1, i + 1)], dx = a[0] - b[0], dy = a[1] - b[1], l = Math.hypot(dx, dy) || 1;
    NX.push(-dy / l); NY.push(dx / l);
  }
  const body = new Path2D();
  body.moveTo(Q[0][0] + NX[0] * RR[0], Q[0][1] + NY[0] * RR[0]);
  for (let i = 1; i < n; i++) body.lineTo(Q[i][0] + NX[i] * RR[i], Q[i][1] + NY[i] * RR[i]);
  const tn = Math.atan2(NY[n - 1], NX[n - 1]); body.arc(Q[n - 1][0], Q[n - 1][1], RR[n - 1], tn, tn + Math.PI);
  for (let i = n - 2; i >= 0; i--) body.lineTo(Q[i][0] - NX[i] * RR[i], Q[i][1] - NY[i] * RR[i]);
  body.closePath();
  // Pattes (derrière le corps), près de la tête.
  c.strokeStyle = '#8a5a2c'; c.lineWidth = wr * 0.22; c.lineCap = 'round';
  for (let k = 1; k <= 3; k++) {
    const i = Math.min(n - 1, k), sw = Math.sin(T * 6 + k * 1.7) * 0.35;
    for (const sd of [1, -1]) { const bx = Q[i][0] + NX[i] * RR[i] * 0.6 * sd, by = Q[i][1] + NY[i] * RR[i] * 0.6 * sd; c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + NX[i] * wr * 0.9 * sd + (Q[i][0] - Q[i + 1][0]) * sw, by + NY[i] * wr * 0.9 * sd + (Q[i][1] - Q[i + 1][1]) * sw); c.stroke(); }
  }
  const g = c.createLinearGradient(Q[0][0], Q[0][1], Q[n - 1][0], Q[n - 1][1]);
  g.addColorStop(0, '#f6eedc'); g.addColorStop(0.6, '#eadfc4'); g.addColorStop(0.82, '#a9a6a2'); g.addColorStop(1, '#6e6d74');
  c.fillStyle = g; c.fill(body);
  c.save(); c.clip(body);
  const side = (i) => clamp((NX[i] * LD[0] + NY[i] * LD[1]) * 3, -1, 1);
  const off = (k) => { c.beginPath(); for (let i = 0; i < n; i++) { const q = side(i) * RR[i] * k, x = Q[i][0] + NX[i] * q, y = Q[i][1] + NY[i] * q; i ? c.lineTo(x, y) : c.moveTo(x, y); } };
  off(-1.05); c.strokeStyle = 'rgba(120,96,60,.45)'; c.lineWidth = wr * 1.2; c.lineJoin = 'round'; c.stroke();
  off(0.5); c.strokeStyle = 'rgba(255,255,250,.55)'; c.lineWidth = wr * 0.6; c.stroke();
  // Plis de segments.
  c.strokeStyle = 'rgba(140,112,70,.45)'; c.lineWidth = wr * 0.14; c.beginPath();
  for (let i = 1; i < n - 1; i++) { const r = RR[i] * 1.05; c.moveTo(Q[i][0] - NX[i] * r, Q[i][1] - NY[i] * r); c.quadraticCurveTo(Q[i][0] + (Q[i - 1][0] - Q[i][0]) * 0.35, Q[i][1] + (Q[i - 1][1] - Q[i][1]) * 0.35, Q[i][0] + NX[i] * r, Q[i][1] + NY[i] * r); }
  c.stroke();
  // Stigmates respiratoires.
  c.fillStyle = 'rgba(150,90,40,.8)';
  for (let i = 2; i < n - 2; i++) { const q = -side(i) * RR[i] * 0.55; c.beginPath(); c.arc(Q[i][0] + NX[i] * q, Q[i][1] + NY[i] * q, wr * 0.1, 0, TAU2); c.fill(); }
  if (dark > 0) { c.fillStyle = `rgba(12,6,3,${dark})`; c.fill(body); }
  if (rim > 0) { off(-0.92); c.strokeStyle = `rgba(190,255,170,${0.5 * rim})`; c.lineWidth = wr * 0.4; c.stroke(); }
  c.restore();
  c.strokeStyle = 'rgba(110,90,60,.55)'; c.lineWidth = wr * 0.12; c.stroke(body);
  // Tête : capsule orangée, mandibules qui mâchent.
  const hx = Q[0][0] + (Q[0][0] - Q[1][0]) * 0.55, hy = Q[0][1] + (Q[0][1] - Q[1][1]) * 0.55, ha = Math.atan2(Q[0][1] - Q[1][1], Q[0][0] - Q[1][0]), hr = wr * 0.82;
  c.save(); c.translate(hx, hy); c.rotate(ha);
  c.fillStyle = grad(c, -hr * 0.3, -hr * 0.4, 0, 0, 0, hr * 1.2, [[0, '#f0b060'], [0.6, '#c07428'], [1, '#6e3a12']]);
  c.beginPath(); c.ellipse(0, 0, hr, hr * 0.95, 0, 0, TAU2); c.fill();
  const m = 0.25 + 0.2 * Math.sin(T * 9);
  c.fillStyle = '#3a1e0a';
  for (const sd of [1, -1]) { c.beginPath(); c.moveTo(hr * 0.7, sd * hr * 0.2); c.quadraticCurveTo(hr * 1.5, sd * hr * (0.35 + m), hr * 1.25, sd * hr * 0.02); c.closePath(); c.fill(); }
  c.fillStyle = 'rgba(255,240,210,.7)'; c.beginPath(); c.ellipse(-hr * 0.2, -hr * 0.45, hr * 0.32, hr * 0.14, -0.4, 0, TAU2); c.fill();
  c.restore();
}
const TAU2 = Math.PI * 2;
