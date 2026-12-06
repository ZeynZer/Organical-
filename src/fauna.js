// Rendu procédural des espèces obtenues par fusion : taupe, fourmis, fourmilière.
import { TAU, grad, hash, clamp } from './util.js';

// Taupe : corps de velours gris-noir, museau rose pointu, grosses pattes-pelles qui grattent la terre.
// (x, y) : centre du corps ; a : orientation (vers la tête) ; ph : phase de creusage ; s : échelle (1 = 16 cm de long).
export function drawMole(c, x, y, a, ph, T, s = 1, dark = 0) {
  c.save(); c.translate(x, y); c.rotate(a); c.scale(s, Math.cos(a) < 0 ? -s : s);
  const br = 1 + Math.sin(ph * 0.7) * 0.03, dig = Math.sin(ph * 2.2);
  // Pattes arrière et queue.
  c.fillStyle = '#e6a0a0'; c.strokeStyle = '#b06a6e'; c.lineWidth = 0.3;
  c.beginPath(); c.ellipse(-5.6, 4.2, 1.8, 1, 0.5 + dig * 0.2, 0, TAU); c.fill(); c.stroke();
  c.strokeStyle = '#d99a9a'; c.lineWidth = 0.9; c.lineCap = 'round'; c.beginPath(); c.moveTo(-8.4, 0.6); c.quadraticCurveTo(-10.4, 1, -11, -0.6 + Math.sin(T * 3) * 0.4); c.stroke();
  // Patte-pelle arrière (côté éloigné).
  paw(c, 4.6, 3.4, -0.4 - dig * 0.5, 0.82);
  // Corps.
  c.fillStyle = grad(c, -1, -3.5, 0.5, 0, 0, 9.5, [[0, '#6c6872'], [0.55, '#34303a'], [1, '#141218']]);
  c.beginPath(); c.ellipse(0, 0, 8.8 * br, 5.4 * br, 0, 0, TAU); c.fill();
  // Reflet du velours et poils.
  c.strokeStyle = 'rgba(200,196,214,.22)'; c.lineWidth = 0.35; c.beginPath();
  for (let k = 0; k < 14; k++) { const u = -6.5 + k, v = -4.2 + Math.sin(k * 1.7) * 0.5; c.moveTo(u, v); c.lineTo(u - 0.9, v - 0.25); }
  c.stroke();
  c.fillStyle = 'rgba(230,226,240,.2)'; c.beginPath(); c.ellipse(-0.5, -2.8, 5.5, 1.3, -0.06, 0, TAU); c.fill();
  // Tête : museau rose, petit œil caché dans le poil.
  c.fillStyle = '#2a262e'; c.beginPath(); c.ellipse(7.4, -0.4, 3.4, 3.3, 0, 0, TAU); c.fill();
  c.fillStyle = grad(c, 11, -1.2, 0, 11, -0.5, 2.6, [[0, '#ffc6c6'], [1, '#d07a80']]);
  c.beginPath(); c.moveTo(9.4, -2); c.quadraticCurveTo(13.6, -1.4, 13.4, -0.1); c.quadraticCurveTo(13.2, 0.9, 9.6, 1.1); c.closePath(); c.fill();
  c.fillStyle = '#7a3a44'; c.beginPath(); c.arc(13, -0.5, 0.35, 0, TAU); c.fill();
  c.strokeStyle = 'rgba(255,240,240,.55)'; c.lineWidth = 0.18; c.beginPath();
  for (const k of [-1, 0, 1]) { c.moveTo(11.6, -0.4); c.lineTo(14.2, -0.6 + k * 1.1); }
  c.stroke();
  c.fillStyle = '#05040a'; c.beginPath(); c.arc(8.4, -1.9, 0.45, 0, TAU); c.fill();
  c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.arc(8.3, -2.05, 0.15, 0, TAU); c.fill();
  // Patte-pelle avant (côté proche), qui gratte.
  paw(c, 5.6, 3.6, 0.3 + dig * 0.6, 1);
  if (dark > 0) { c.globalCompositeOperation = 'source-atop'; c.fillStyle = `rgba(10,6,4,${dark})`; c.fillRect(-12, -7, 27, 14); c.globalCompositeOperation = 'source-over'; }
  c.restore();
}
function paw(c, x, y, a, k) {
  c.save(); c.translate(x, y); c.rotate(a); c.scale(k, k);
  c.fillStyle = grad(c, 1, -0.5, 0, 1.4, 0.4, 3.4, [[0, '#ffd0cc'], [1, '#c8777c']]);
  c.beginPath(); c.ellipse(1.6, 0.6, 2.9, 2, 0.3, 0, TAU); c.fill();
  c.strokeStyle = '#efe6d8'; c.lineWidth = 0.42; c.lineCap = 'round'; c.beginPath();
  for (let i = 0; i < 5; i++) { const u = -0.7 + i * 0.36; c.moveTo(1.6 + Math.cos(u) * 2.6, 0.6 + Math.sin(u) * 2.2); c.lineTo(1.6 + Math.cos(u) * 3.9, 0.6 + Math.sin(u) * 3.1); }
  c.stroke(); c.restore();
}

// Fourmi ouvrière : tête, thorax, pétiole, gastre luisant, six pattes en tripode, antennes coudées.
// (x, y) : point au sol ; dir : 1 vers la droite ; ph : phase de marche ; s : échelle (1 = 5 cm).
export function drawAnt(c, x, y, dir, ph, s = 1) {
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
