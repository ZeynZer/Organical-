// Outils partagés : maths, bruit, couleurs, formes et formats.
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const rnd = Math.random;
export const angD = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
export const rgba = (k, a) => `rgba(${k[0] | 0},${k[1] | 0},${k[2] | 0},${a})`;
export const lite = (k, f) => k.map((v) => v + (255 - v) * f);
export const shade = (k, f) => k.map((v) => v * f);

export function seeded(a) {
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const hash = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function vn(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), e = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (e - a) * v + (a - b - e + d) * u * v;
}
export function fbm(x, y) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < 4; i++) { s += a * vn(x * f, y * f); f *= 2.03; a *= 0.5; } return s / 0.9375; }

export function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }
export function grad(c, x0, y0, r0, x1, y1, r1, stops) { const g = c.createRadialGradient(x0, y0, r0, x1, y1, r1); for (const [o, s] of stops) g.addColorStop(o, s); return g; }
export function lin(c, x0, y0, x1, y1, stops) { const g = c.createLinearGradient(x0, y0, x1, y1); for (const [o, s] of stops) g.addColorStop(o, s); return g; }
export function rrect(c, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
export function poly(c, pts) { c.beginPath(); pts.forEach((p, k) => (k ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); }
// Contour organique irrégulier, lissé si `smooth`.
export function blob(c, x, y, r, n, sd, j, smooth) {
  const Q = [];
  for (let k = 0; k < n; k++) { const a = (k / n) * TAU + sd, q = r * (1 - j + 2 * j * hash((sd * 977) | 0, k)); Q.push([x + Math.cos(a) * q, y + Math.sin(a) * q]); }
  c.beginPath();
  if (smooth) {
    const m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const s = m(Q[n - 1], Q[0]); c.moveTo(s[0], s[1]);
    for (let k = 0; k < n; k++) { const e = m(Q[k], Q[(k + 1) % n]); c.quadraticCurveTo(Q[k][0], Q[k][1], e[0], e[1]); }
  } else Q.forEach((p, k) => (k ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
  c.closePath();
}

const NB = ' ';
export function fmt(v) {
  v = Math.floor(v);
  if (v < 1e4) return v.toLocaleString('fr-FR') + NB + '€';
  for (const [d, s] of [[1e12, 'T€'], [1e9, 'G€'], [1e6, 'M€'], [1e3, 'k€']]) if (v >= d) { const q = v / d; return q.toFixed(q < 100 ? 1 : 0).replace('.', ',') + NB + s; }
}
export const fm = (px) => (px / 100).toFixed(2).replace('.', ',') + ' m';
export const ease = (t) => 1 - (1 - t) ** 3;
export const easeBack = (t) => { const a = 1.70158, b = a + 1; return 1 + b * (t - 1) ** 3 + a * (t - 1) ** 2; };
