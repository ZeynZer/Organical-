// Noyau terrestre : sous la dernière couche, une cavité de magma s'ouvre sur la surface incandescente du noyau.
// Plasma qui circule (convection), couronne pulsante, protubérances, braises qui montent, croûte rocheuse éclairée par-dessous.
// Une fois percé, un vortex aux couleurs de la zone suivante tourne au sommet du noyau.
import { W, H, CORE_GAP, CORE_VIS, NEXT_ZONE } from './config.js';
import { TAU, clamp, hash, fbm, vn, makeCanvas, rgba } from './util.js';

export const CR = 380;                       // rayon du noyau (on n'en voit que la calotte)
export const CX = W / 2, CY = H + CORE_GAP + CR; // centre
export const coreTop = (x) => { const dx = x - CX; return CY - Math.sqrt(Math.max(0, CR * CR - dx * dx)); };

// Texture de plasma : bruit fractal « veiné » (crêtes claires, cellules sombres), calculée une seule fois.
let PL = null, LIP = null;
function plasma() {
  const w = 256, h = 72, cv = makeCanvas(w, h), g = cv.getContext('2d'), im = g.createImageData(w, h), D = im.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    // Bruit périodique horizontalement : la texture défile sans couture.
    const a = (x / w) * TAU, n = fbm(Math.cos(a) * 3 + 7, Math.sin(a) * 3 + y * 0.09), r = 1 - Math.abs(n * 2 - 1), v = Math.pow(r, 3.2), cell = vn(x * 0.08, y * 0.16);
    const o = (y * w + x) * 4;
    D[o] = 255; D[o + 1] = 120 + v * 135; D[o + 2] = 30 + v * 170; D[o + 3] = clamp(v * 255 * 1.1 - cell * 40, 0, 255);
  }
  g.putImageData(im, 0, 0); return cv;
}
// Rebord de roche au bas du sous-sol : dentelé, avec stalactites, tracé une fois.
function lip() {
  const P = [];
  for (let x = -40; x <= W + 40; x += 4) { const st = hash(x, 5) < 0.12 ? 6 + hash(x, 9) * 14 : 0; P.push([x, H + 2 + hash(x, 3) * 5 + (vn(x * 0.05, 2) - 0.5) * 6, st]); }
  return P;
}

export function drawCore(c, T, camY, viewH, xl, xr, st, fx) {
  if (camY + viewH < H - 140) return;
  if (!PL) { PL = plasma(); LIP = lip(); }
  const e = fx == null ? 9 : T - fx, boom = e < 3 ? Math.max(0, 1 - e / 3) : 0, flare = e < 0.5 ? 1 - e / 0.5 : 0;
  const pulse = 0.85 + 0.15 * Math.sin(T * 1.7) + boom * 0.8;
  // Chaleur qui remonte dans les dernières couches du sol.
  c.globalCompositeOperation = 'lighter';
  { const g = c.createLinearGradient(0, H - 150, 0, H + 4); g.addColorStop(0, 'rgba(255,80,20,0)'); g.addColorStop(1, `rgba(255,90,24,${0.32 * pulse})`); c.fillStyle = g; c.fillRect(xl, H - 150, xr - xl, 154); }
  c.globalCompositeOperation = 'source-over';
  // Cavité sous le sol.
  { const g = c.createLinearGradient(0, H, 0, H + CORE_VIS); g.addColorStop(0, '#1a0603'); g.addColorStop(0.5, '#2c0b04'); g.addColorStop(1, '#3a1004'); c.fillStyle = g; c.fillRect(xl, H, xr - xl, CORE_VIS + 4); }
  // Couronne : halo pulsant autour du noyau.
  c.globalCompositeOperation = 'lighter';
  { const g = c.createRadialGradient(CX, CY, CR - 6, CX, CY, CR + 90); g.addColorStop(0, `rgba(255,170,60,${0.55 * pulse})`); g.addColorStop(0.35, `rgba(255,90,30,${0.22 * pulse})`); g.addColorStop(1, 'rgba(255,60,20,0)'); c.fillStyle = g; c.fillRect(xl, H, xr - xl, CORE_VIS + 4); }
  c.globalCompositeOperation = 'source-over';
  // Corps du noyau : très chaud au sommet, assombri sur les bords (sphère).
  c.save(); c.beginPath(); c.arc(CX, CY, CR, 0, TAU); c.clip();
  { const g = c.createRadialGradient(CX, CY - CR * 0.98, 10, CX, CY - CR * 0.6, CR * 0.95); const w = Math.min(1, 0.2 + boom * 0.8); g.addColorStop(0, `rgb(255,${246 - w * 10},${200 + w * 55})`); g.addColorStop(0.18, '#ffd25a'); g.addColorStop(0.42, '#ff8a1e'); g.addColorStop(0.7, '#d8400e'); g.addColorStop(1, '#6a1004'); c.fillStyle = g; c.fillRect(xl, H, xr - xl, CORE_VIS + 4); }
  // Convection : deux couches de plasma qui glissent en sens contraire.
  const tw = W * 1.6, th = 150, y0 = CY - CR - 6;
  c.globalCompositeOperation = 'lighter';
  for (const [sp, a, dy] of [[9, 0.55, 0], [-6, 0.35, 22]]) {
    const off = ((T * sp) % tw + tw) % tw; c.globalAlpha = a * (0.8 + boom);
    for (let k = -1; k <= 1; k++) c.drawImage(PL, CX - tw / 2 + off + k * tw - tw * 0.5, y0 + dy, tw, th);
  }
  c.globalAlpha = 1;
  // Taches sombres de croûte qui dérivent.
  c.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 9; i++) {
    const u = ((T * 0.006 * (1 + hash(i, 2)) + hash(i, 1)) % 1), x = xl - 40 + u * (xr - xl + 80), y = coreTop(x) + 10 + hash(i, 3) * 40, r = 10 + hash(i, 4) * 16;
    const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(70,10,4,.42)'); g.addColorStop(1, 'rgba(70,10,4,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(x, y, r * 1.6, r * 0.7, 0, 0, TAU); c.fill();
  }
  c.restore();
  // Liseré éblouissant au bord du noyau.
  c.globalCompositeOperation = 'lighter'; c.lineWidth = 2.2; c.strokeStyle = `rgba(255,236,170,${0.75 * pulse})`; c.beginPath(); c.arc(CX, CY, CR, Math.PI * 1.15, Math.PI * 1.85); c.stroke();
  c.lineWidth = 7; c.strokeStyle = `rgba(255,160,60,${0.25 * pulse})`; c.stroke();
  // Protubérances : arcs de plasma qui jaillissent puis retombent.
  for (let i = 0; i < 4; i++) {
    const per = 7 + i * 1.7, u = ((T + hash(i, 7) * per) % per) / per; if (u > 0.55) continue;
    const k = Math.sin((u / 0.55) * Math.PI), x0 = 40 + hash(i, 8) * (W - 80), x1 = x0 + 26 + hash(i, 9) * 30, a0 = coreTop(x0), a1 = coreTop(x1), hh = (22 + hash(i, 6) * 26) * k;
    c.lineCap = 'round';
    for (const [lw, al] of [[6, 0.18], [2.6, 0.45], [1, 0.9]]) { c.lineWidth = lw; c.strokeStyle = `rgba(255,${190 + (lw < 2 ? 50 : 0)},${90 + (lw < 2 ? 100 : 0)},${al * k})`; c.beginPath(); c.moveTo(x0, a0 + 1); c.bezierCurveTo(x0 - 6, a0 - hh * 1.3, x1 + 6, a1 - hh * 1.3, x1, a1 + 1); c.stroke(); }
  }
  // Braises qui montent vers le sol.
  for (let i = 0; i < 46; i++) {
    const per = 3 + hash(i, 1) * 4, u = ((T + hash(i, 2) * per) % per) / per, x = hash(i, 3) * W + Math.sin(T * 1.3 + i) * 6, y = coreTop(x) - u * (CORE_GAP + 70 + hash(i, 5) * 60);
    const a = Math.sin(u * Math.PI) * (0.5 + boom * 0.5), r = 0.5 + hash(i, 4) * 0.9;
    c.fillStyle = `rgba(255,${170 + hash(i, 6) * 80},90,${a})`; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  }
  c.globalCompositeOperation = 'source-over';
  // Rebord rocheux, éclairé par en dessous.
  c.fillStyle = '#140504'; c.beginPath(); c.moveTo(xl - 40, H - 6);
  for (const [x, y, s] of LIP) { if (s) { c.lineTo(x - 2, y); c.lineTo(x, y + s); c.lineTo(x + 2, y); } else c.lineTo(x, y); }
  c.lineTo(xr + 40, H - 6); c.fill();
  c.strokeStyle = `rgba(255,120,40,${0.55 * pulse})`; c.lineWidth = 0.8; c.beginPath();
  for (const [x, y, s] of LIP) { if (s) { c.lineTo(x - 2, y); c.lineTo(x, y + s); c.lineTo(x + 2, y); } else c.lineTo(x, y); } c.stroke();
  // Vortex vers la zone suivante, une fois le noyau percé.
  if (st.done && NEXT_ZONE) {
    const vx = CX, vy = CY - CR + 4, col = NEXT_ZONE.col;
    c.globalCompositeOperation = 'lighter';
    { const g = c.createRadialGradient(vx, vy, 0, vx, vy, 60); g.addColorStop(0, rgba(col, 0.9)); g.addColorStop(0.3, rgba(col, 0.35)); g.addColorStop(1, rgba(col, 0)); c.fillStyle = g; c.beginPath(); c.ellipse(vx, vy, 60, 24, 0, 0, TAU); c.fill(); }
    c.lineCap = 'round';
    for (let k = 0; k < 7; k++) { const r = 8 + k * 6, a0 = T * (2.2 - k * 0.2) + k; c.strokeStyle = rgba(col, 0.75 - k * 0.08); c.lineWidth = 1.6 - k * 0.15; c.beginPath(); c.ellipse(vx, vy, r, r * 0.38, 0, a0, a0 + 2.2); c.stroke(); }
    for (let i = 0; i < 18; i++) { const u = ((T * 0.4 + i / 18) % 1), a = i * 2.4 + T * 1.5, r = 50 * (1 - u); c.fillStyle = rgba(col, u); c.beginPath(); c.arc(vx + Math.cos(a) * r, vy + Math.sin(a) * r * 0.38, 0.9, 0, TAU); c.fill(); }
    c.globalCompositeOperation = 'source-over';
  } else if (st.ok) {
    // Prêt à percer : un anneau d'appel bat au sommet du noyau.
    const u = (T * 0.8) % 1; c.strokeStyle = `rgba(255,240,200,${0.8 * (1 - u)})`; c.lineWidth = 1.4; c.beginPath(); c.ellipse(CX, CY - CR + 2, 12 + u * 50, (12 + u * 50) * 0.36, 0, 0, TAU); c.stroke();
  }
  // Percée : ondes de choc et éclair.
  if (boom > 0) {
    c.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 3; k++) { const q = clamp(e * 0.7 - k * 0.25, 0, 1); if (q <= 0 || q >= 1) continue; c.strokeStyle = `rgba(255,236,190,${(1 - q) * 0.9})`; c.lineWidth = 3 * (1 - q) + 0.5; c.beginPath(); c.ellipse(CX, CY - CR, q * 320, q * 120, 0, 0, TAU); c.stroke(); }
    if (flare > 0) { c.fillStyle = `rgba(255,250,230,${flare * 0.85})`; c.fillRect(xl, camY, xr - xl, viewH); }
    c.globalCompositeOperation = 'source-over';
  }
}
