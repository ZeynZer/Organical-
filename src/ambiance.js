// Pack « Ambiance néon » : ciel vivant (aurore, nuages, étoiles filantes, lucioles), décor peint dans la terre
// (racines lumineuses, fossiles, flaques), effets animés (éclat de récolte, pièces, étincelles, poussière, onde du noyau).
// Tout est facultatif : tant qu'une image n'est pas chargée, rien n'est dessiné à sa place.
import { W, SURF, LAB_UG, BEACH } from './config.js';
import { art, scaled, put, recolor, onArt } from './art.js';
import { getK } from './sprites.js';
import { G } from './game.js';
import { paintSoil, world } from './world.js';
import { seeded, lite } from './util.js';
import { GX } from './eco.js';

/* ---------- Ciel ---------- */
// Dessiné derrière les montagnes ; k : décalage de parallaxe de la caméra.
export function skyFx(c, T, k) {
  const K = getK(), cy = SURF - 175 + k * 0.6;
  const au = art('aurore');
  if (au) {
    // Aurore : rideau qui ondule doucement et respire, en lumière additive.
    const w = 640, h = (w * au.h) / au.w, x = W / 2 - w / 2 + Math.sin(T * 0.05) * 40, cv = scaled('aurore', w * K);
    c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.26 + 0.1 * Math.sin(T * 0.35) + 0.05 * Math.sin(T * 0.9);
    c.drawImage(cv, x, cy - h / 2, w, h); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  }
  const nu = art('nuages');
  if (nu) {
    // Nuages fins qui dérivent de gauche à droite et reviennent par l'autre bord.
    const w = 720, h = (w * nu.h) / nu.w, span = W + w + 200, x = ((T * 3.2) % span) - w - 100, cv = scaled('nuages', w * K);
    c.globalAlpha = 0.42; c.drawImage(cv, x, cy + 10 - h / 2, w, h); c.globalAlpha = 1;
  }
  const sf = art('etoile_filante');
  if (sf) {
    // Une étoile filante toutes les 9 à 15 s, à un endroit différent à chaque fois.
    const per = 12, n = Math.floor(T / per), r = seeded(n * 7 + 3), at = r() * (per - 4), e = (T - n * per - at) / 0.9;
    if (e > 0 && e < 1) {
      const w = 70, h = (w * sf.h) / sf.w, x0 = W * (0.45 + r() * 0.6), y0 = cy - 70 + r() * 60, x = x0 - e * 150, y = y0 + e * 50;
      c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.sin(e * Math.PI);
      c.drawImage(scaled('etoile_filante', w * K), x, y - h / 2, w, h); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    }
  }
}
// Lucioles peintes (cyan, or, magenta) ; renvoie false si l'image n'est pas prête.
export function firefly(c, x, y, i, a) {
  if (!art('lucioles')) return false;
  c.globalAlpha = a; put(c, 'lucioles', x, y, 5, getK(), 0.5, 0.5, i % 8); c.globalAlpha = 1; return true;
}

/* ---------- Décor peint dans la terre ---------- */
const DONE = new Set();
function soilArt() {
  if (BEACH) return;
  const r = seeded(4242), inLab = (x, y) => x < LAB_UG.x1 + 10 && y - SURF < LAB_UG.d + 10;
  if (!DONE.has('racines') && art('racines') && paintSoil((g) => {
    // Racines lumineuses qui pendent sous l'herbe, sur toute la largeur.
    const e = art('racines'), w = 210, h = (w * e.h) / e.w, cv = scaled('racines', w * world.R * 1.5);
    g.globalAlpha = 0.85; for (let x = -20; x < W; x += w) g.drawImage(cv, x, SURF - 7, w, h);
  })) DONE.add('racines');
  if (!DONE.has('fossiles') && art('fossiles') && paintSoil((g) => {
    for (let i = 0; i < 22; i++) {
      const x = 14 + r() * (W - 40), y = SURF + 70 + r() * 1380, f = (r() * 6) | 0, w = 8 + r() * 5, a = (r() - 0.5) * 1.6;
      if (inLab(x, y) || x > GX - 16) continue;
      g.save(); g.translate(x, y); g.rotate(a); g.globalAlpha = 0.9; put(g, 'fossiles', 0, 0, w, world.R * 1.5, 0.5, 0.5, f); g.restore();
    }
  })) DONE.add('fossiles');
  if (!DONE.has('flaque') && art('flaque') && paintSoil((g) => {
    for (let i = 0; i < 7; i++) {
      const x = 20 + r() * (W - 60), y = SURF + 120 + r() * 1200, w = 18 + r() * 10;
      if (inLab(x, y) || x > GX - 20) continue;
      put(g, 'flaque', x, y, w, world.R * 1.5, 0.5, 0.5);
    }
  })) DONE.add('flaque');
}
onArt(() => soilArt());
export const initSoilArt = soilArt;

/* ---------- Effets animés ---------- */
// k : planche ; w : largeur (unités du monde) ; fps ; ay : ancrage vertical ; add : lumière additive ; tint : recoloré.
const FXD = {
  eclat: { w: 44, fps: 20, ay: 0.5, add: 1, tint: 1 },
  pluie_pieces: { w: 64, fps: 14, ay: 0.95 },
  etincelles: { w: 44, fps: 16, ay: 0.85, add: 1 },
  poussiere: { w: 22, fps: 14, ay: 0.8 },
  onde: { w: 300, fps: 11, ay: 0.5, add: 1 },
};
export const fxLife = (k) => { const d = FXD[k], e = art(k); return e ? (e.n || 1) / d.fps : 0; };
function tinted(k, col) {
  const nk = k + '_' + col.join('.');
  return recolor(k, nk, col.map((v) => v * 0.35), col, lite(col, 0.75), 0.1) ? nk : k;
}
export function drawFx(c, T, camY, viewH) {
  if (!G.fx.length) return;
  const K = getK();
  for (const f of G.fx) {
    const d = FXD[f.k], e = art(f.k); if (!d || !e || f.y < camY - 160 || f.y > camY + viewH + 160) continue;
    const fr = Math.floor((T - f.t0) * d.fps); if (fr < 0 || fr >= (e.n || 1)) continue;
    const key = d.tint && f.col ? tinted(f.k, f.col) : f.k;
    if (d.add) c.globalCompositeOperation = 'lighter';
    put(c, key, f.x, f.y, d.w * (f.s || 1), K, 0.5, d.ay, fr);
    if (d.add) c.globalCompositeOperation = 'source-over';
  }
}
// Le noyau percé : grande onde de choc, centrée sur sa calotte.
export function coreWave(c, T, x, y) {
  if (G.coreFx == null) return;
  const e = art('onde'), d = FXD.onde, fr = Math.floor((T - G.coreFx) * d.fps); if (!e || fr < 0 || fr >= e.n) return;
  c.globalCompositeOperation = 'lighter'; put(c, 'onde', x, y, d.w, getK(), 0.5, 0.5, fr); c.globalCompositeOperation = 'source-over';
}
