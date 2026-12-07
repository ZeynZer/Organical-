// Économie de fond : la galerie de la raffinerie (un filon qui repousse toujours) et le lombricompost (revenu passif des creuseurs).
// Galerie : un puits étayé longe le bord droit du monde, du pied de la raffinerie jusqu'au fond. Ses niches portent
// chacune un minerai qui repousse après la récolte ; son niveau fixe le minerai (fer, puis cuivre, argent... opale).
// Quand un creuseur ne flaire rien autour de lui, il file vers la niche libre la plus proche : il ne revient jamais bredouille.
// Lombricompost : chaque creuseur digère la terre et produit un engrais vendu tout seul.
import { ORES, SURF, DEPTH, W, HOLES } from './config.js';
import { G, wormSt, larvaSt, taupeSt, serpentSt } from './game.js';
import { world, carve, surfAt } from './world.js';
import { rnd } from './util.js';

export const GX = W - 13;                // axe du puits
export const GAL_TOP = 26, GAL_STEP = 38; // profondeur de la première niche, écart entre niches
export const GHW = 8;                    // demi-largeur du puits
export const NICHES = [];
for (let d = GAL_TOP, k = 0; d < DEPTH - 90; d += GAL_STEP, k++) NICHES.push({ k, d, s: -1 });
// Niveaux : les sept premiers changent le minerai, les suivants accélèrent la repousse.
export const GAL = {
  max: 12,
  ore: (l) => ORES[Math.min(ORES.length - 1, l - 1)],
  cost: (l) => [0, 250, 1200, 5000, 20000, 85000, 380000, 1.2e6, 3e6, 8e6, 2e7, 5e7][l] ?? null, // prix pour passer au niveau l + 1
  grow: (l) => 32 / (1 + 0.3 * Math.max(0, l - 7)),
};
export const galOre = () => GAL.ore(G.gal.l);
export const galPrice = () => (G.gal.l >= GAL.max ? null : GAL.cost(G.gal.l));
const nx = () => GX - GHW - 6.5; // niches creusées dans la paroi côté terrain
const ny = (n) => SURF + n.d;

// Crée les niches (après la génération du monde et les filons sauvegardés) et creuse le puits.
export function galLoad() {
  const o = galOre();
  for (const n of NICHES) {
    const x = nx(n), y = ny(n);
    n.ore = { x, y, o, r: 4.4, v: (n.k * 7) % 4, sd: n.k * 13.7, tk: 0, rv: 1, rt: -9, cl: -1, gal: 1, gt: 0 };
    const id = world.ores.length; world.ores.push(n.ore);
    const b = Math.floor((y - SURF) / 20); (world.bands[b] = world.bands[b] || []).push(id);
  }
  (G.gal.t || []).forEach((t, i) => { const n = NICHES[i]; if (n && t > 0) { n.ore.tk = 1; n.ore.gt = t; } });
  const top = surfAt(GX) + 10, bot = SURF + NICHES[NICHES.length - 1].d + 10;
  for (let y = top; y <= bot; y += 2.2) { carve(GX - GHW * 0.45, y, GHW * 0.6); carve(GX + GHW * 0.45, y, GHW * 0.6); }
  for (const n of NICHES) { carve(nx(n), ny(n), 6); carve(nx(n) + 5, ny(n), 5.4); }
}
export const galSave = () => NICHES.map((n) => (n.ore && n.ore.tk ? Math.round(n.ore.gt * 10) / 10 || 1 : 0));

// Niche libre la plus proche que ce creuseur peut atteindre avec ce qu'il lui reste de galerie.
export function galTarget(hx, hy, dep, left, me) {
  let best = null, bd = left;
  for (const n of NICHES) {
    const o = n.ore; if (!o || o.tk || (o.cl >= 0 && o.cl !== me) || n.d > dep) continue;
    const d = Math.hypot(o.x - hx, o.y - hy); if (d < bd) { bd = d; best = o; }
  }
  return best;
}

/* ---------- Lombricompost ---------- */
// Niveau 0 : pas encore de composteur. Production par seconde et par « bouche » (ver 1, larve 2, taupe 3, serpent 6).
export const CMP = {
  max: 30,
  rate: (l) => (l ? 0.2 * Math.pow(1.5, l - 1) : 0),
  cost: (l) => Math.round(l ? 150 * Math.pow(1.7, l - 1) : 120),
};
export const mouths = () => G.worms.length + 2 * G.larvae.length + 3 * G.moles.length + 6 * G.snakes.length;
export const cmpRate = () => CMP.rate(G.cmp.l) * mouths() * (G.buf.bio > 0 ? 1.5 : 1);
export const cmpPrice = () => (G.cmp.l >= CMP.max ? null : CMP.cost(G.cmp.l));

/* ---------- Achats ---------- */
export function buyGal() {
  const p = galPrice(); if (p == null || G.money < p) return false;
  G.money -= p; G.gal.l++;
  // Le nouveau minerai remplace aussitôt ceux des niches.
  const o = galOre(); for (const n of NICHES) if (n.ore && !n.ore.tk) { n.ore.o = o; n.ore.rt = G.T; }
  G.emit('gal', G.gal.l); return true;
}
export function buyCmp() {
  const p = cmpPrice(); if (p == null || G.money < p) return false;
  G.money -= p; G.cmp.l++; G.emit('cmp', G.cmp.l); return true;
}

/* ---------- Tick ---------- */
let payT = 0;
export function ecoTick(dt, earnP) {
  // Repousse des niches : le minerai germe puis grossit (gt : temps restant).
  const g = GAL.grow(G.gal.l), o = galOre();
  for (const n of NICHES) {
    const q = n.ore; if (!q || !q.tk) continue;
    if (!q.gt) q.gt = g;
    q.gt -= dt;
    if (q.gt <= 0) { q.tk = 0; q.gt = 0; q.cl = -1; q.o = o; q.rt = G.T; q.rv = 1; G.rings.push({ x: q.x, y: q.y, t0: G.T, d: 0.6, r: 9, col: o.c }); }
  }
  // Lombricompost : versé toutes les 6 s, depuis un terrier au hasard.
  G.cmp.acc += cmpRate() * dt;
  if ((payT += dt) >= 6) {
    payT = 0;
    const v = Math.floor(G.cmp.acc);
    if (v >= 1 && G.worms.length) { G.cmp.acc -= v; G.cmp.tot += v; const h = HOLES[G.worms[Math.floor(rnd() * G.worms.length)].i]; earnP(v, h, surfAt(h) - 10, '#d9b48a', 'Lombricompost'); }
  }
}
export const galGrowth = (q) => (q.tk && q.gt > 0 ? 1 - q.gt / GAL.grow(G.gal.l) : 1);
// Niches prêtes et niches à portée des creuseurs actuels.
export function galReady() {
  const r = Math.max(wormSt().dep, G.larvae.length ? larvaSt().dep : 0, G.moles.length ? taupeSt().dep : 0, G.snakes.length ? serpentSt().dep : 0);
  let a = 0, b = 0; for (const n of NICHES) if (n.d <= r) { b++; if (n.ore && !n.ore.tk) a++; } return [a, b];
}
