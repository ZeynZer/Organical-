// État et logique : vers, tas de brut, escargots, raffinerie, vente, boosts, découvertes, objectifs, sauvegarde.
import { RF, REFG, W, SURF, HOLES, HOPPER_X, FX, ORES, WORM, SNAIL, LARVA, TAUPE, SERPENT, ANT, ANT_X, FORGE, COST, PILE_MAX, BOOST, LAB_UG, LAB_X, TRAITS, FUSIONS, HUMUS, MAX_SNAILS, MAX_LARVAE, MAX_MOLES, MAX_SNAKES, SKINS, PATTERNS, AUTO_LVL, BIOMES, biomeAt, tierOf, DEPTH, RARITY, MUTS, RESEQ, PRESTIGE, GENOME, geneCost, EVENTS, FOSSILS, ZONE, NEXT_ZONE, CORE, CARRIER, zoneMeta, saveMeta } from './config.js';
import { surfAt, world, carve, nearOres, layerCol, inLab, addOre, pickOre } from './world.js';
import { TAU, clamp, rnd, angD, lite, rgba, fmt } from './util.js';
import { colTick, colLoad, newAnt, colStockPos, NEST, CHAMP } from './colony.js';
import { N, SP } from './worm.js';
export const NL = 11, SPL = 2.7; // larve : segments et espacement
export const NM = 5, SPM = 3.2;  // taupe : points du corps et espacement
export const TRM = 9.4;         // taupe : rayon de galerie
export const NSN = 30, SPS = 2.3, TRS = 5; // serpent : points du corps, espacement, rayon de galerie
import { GOALS, goalState, goalIdx, goalId } from './goals.js';
import { galLoad, galSave, galTarget, ecoTick, NICHES } from './eco.js';

export const TR = 5.2;      // rayon de galerie
const RIDX = 15;             // index du trou dans le chemin de repos

export const G = {
  money: 0, T: 0, wormLvl: 1, snailLvl: 1, forgeLvl: 1, labSeen: false, goal: 0,
  st: { trips: 0, sales: 0, maxDepth: 0, earned: 0, boosts: 0, run: 0, fos: 0, evok: 0 }, disc: new Set(), log: [],
  worms: [], snails: [], piles: HOLES.map(() => []), res: HOLES.map(() => 0),
  forge: { queue: [], cur: null, prog: 0, stock: [], autoT: 0, smoke: 0, pend: 0 },
  parts: [], fly: [], pops: [], coins: [], slime: [], puffs: [], taps: [], rings: [], flash: [], harv: [], fx: [],
  buf: { bio: 0, cat: 0 }, shopN: { bio: 0, cat: 0 }, rec: [], cardsSeen: 0, tut: 0,
  tr: { worm: { dig: 1, dep: 1, len: 1, sense: 1 }, snail: { spd: 1, cap: 1 }, larve: { dig: 1, dep: 1, cap: 1 }, taupe: { dig: 1, dep: 1, vein: 1 }, serpent: { dig: 1, dep: 1, vein: 1 }, fourmi: { spd: 1, cnt: 1 } },
  larvae: [], moles: [], snakes: [], ants: [], hill: 0, fl: { tr: [], rf: [] }, xo: [], regT: 6, larveLvl: 1, taupeLvl: 1, serpentLvl: 1, fourmiLvl: 1,
  pr: { a: 0, t: 0, n: 0, u: { vit: 0, val: 0, mut: 0, cap: 0 } }, hillMu: null, ev: [], evT: 50,
  // Colonie de fourmis (colony.js) : progression du nid, reine, couvain, réserve de la fourmilière, galeries des mineuses.
  col: { p: 0, q: 0, qt: 0, eg: [], born: 0, stock: [], res: 0, dirt: 0, bx: [], mined: 0, laid: 0, def: 'por', mush: 0, mtot: 0, v: 2 },
  // Galerie de la raffinerie (niveau, repousse des niches) et lombricompost (eco.js).
  gal: { l: 1, t: [] }, cmp: { l: 0, acc: 0, tot: 0 },
  emit: () => {},
};

/* ---------- Chemins (galeries) ---------- */
export const P = () => ({ x: [], y: [], s: [] });
export function pp(p, x, y) { const n = p.x.length; p.s.push(n ? p.s[n - 1] + Math.hypot(x - p.x[n - 1], y - p.y[n - 1]) : 0); p.x.push(x); p.y.push(y); }
export const plen = (p) => (p.s.length ? p.s[p.s.length - 1] : 0);
export function pat(p, s) {
  const n = p.x.length; if (s <= 0) return [p.x[0], p.y[0]]; if (s >= p.s[n - 1]) return [p.x[n - 1], p.y[n - 1]];
  let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (p.s[m] < s) lo = m; else hi = m; }
  const t = (s - p.s[lo]) / (p.s[hi] - p.s[lo] || 1); return [p.x[lo] + (p.x[hi] - p.x[lo]) * t, p.y[lo] + (p.y[hi] - p.y[lo]) * t];
}
// Au repos, le ver attend dans son terrier (un puits en biais), seule la tête dépasse : dix vers tiennent côte à côte.
function restPath(hx) { const p = P(), sy = surfAt(hx); for (let k = 0; k <= 14; k++) { const f = 1 - k / 14; pp(p, hx + 12 * f * f + Math.sin(f * 5) * 1.5, sy + 6 + 58 * f); } pp(p, hx, sy + 3); return p; }
// La larve vit dans une loge creusée contre le mur du complexe souterrain ; elle livre par le labo.
const larvaHome = (k) => [LAB_UG.x1 + 5, SURF + 86 + k * 24];
function larvaPath(k) { const [x, y] = larvaHome(k), p = P(); for (let j = 0; j <= 14; j++) pp(p, x + 30 - j * 2, y + 1.5 - Math.sin((j / 14) * Math.PI) * 1.2); pp(p, x, y); return p; }
// La taupe a son terrier sous le complexe ; comme la larve, elle livre par le labo.
export const moleHome = (k) => [56 + k * 52, SURF + 150 + k * 6];
function molePath(k) { const [x, y] = moleHome(k), p = P(); for (let j = 0; j <= 14; j++) pp(p, x + 26 - j * 1.86, y + Math.sin((j / 14) * Math.PI) * 1.5); pp(p, x, y); return p; }
// Le serpent dort enroulé dans un nid creusé sous le champ des vers : sa tête repose au centre de la spirale.
export const snakeHome = (k) => [222 + k * 64, SURF + 196 + (k % 2) * 14];
const SRI = 41; // index du point de départ des galeries dans le chemin du nid
function snakePath(k) { const [x, y] = snakeHome(k), p = P(); for (let j = 0; j < SRI; j++) { const u = j / (SRI - 1), a = 0.6 + u * TAU * 1.75, r = 14.5 - u * 10.5; pp(p, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.62); } return p; }
const homePath = (w) => (w.sp === 'larve' ? larvaPath(w.k) : w.sp === 'taupe' ? molePath(w.k) : w.sp === 'serpent' ? snakePath(w.k) : restPath(w.hx));
export function wormPts(w) { const L = w.sp === 'larve', M = w.sp === 'taupe', S = w.sp === 'serpent', n = L ? NL : M ? NM : S ? NSN : N, sp = L ? SPL : M ? SPM : S ? SPS : SP, Q = []; for (let i = 0; i < n; i++) Q.push(pat(w.path, w.s - i * sp)); return Q; }
let DG = null, DGk = '';
export const diggers = () => { const k = G.worms.length + '.' + G.larvae.length + '.' + G.moles.length + '.' + G.snakes.length; if (k !== DGk) { DGk = k; DG = G.worms.concat(G.larvae, G.moles, G.snakes); } return DG; };
export function syncLv() {
  const sum = (o) => Object.values(o).reduce((a, v) => a + v - 1, 0);
  G.wormLvl = 1 + sum(G.tr.worm); G.snailLvl = 1 + sum(G.tr.snail); G.larveLvl = 1 + sum(G.tr.larve); G.taupeLvl = 1 + sum(G.tr.taupe); G.serpentLvl = 1 + sum(G.tr.serpent); G.fourmiLvl = 1 + sum(G.tr.fourmi);
}
export const wormSt = () => WORM(G.tr.worm, G.wormLvl);
export const snailSt = () => SNAIL(G.tr.snail);
export const larvaSt = () => LARVA(G.tr.larve);
export const taupeSt = () => TAUPE(G.tr.taupe);
export const serpentSt = () => SERPENT(G.tr.serpent);
export const antSt = () => mutate(ANT(G.tr.fourmi), G.hillMu);
// Bonus permanents de la souche (prestige).
export const spdMult = () => 1 + 0.08 * G.pr.u.vit;
export const valMult = () => (1 + PRESTIGE.val * G.pr.t) * (1 + 0.1 * G.pr.u.val);
// Applique la mutation d'un individu à ses caractéristiques.
export function mutate(s, mu) {
  if (!mu || !MUTS[mu.k]) return s;
  const o = { ...s }, v = MUTS[mu.k].b[mu.r];
  if (mu.k === 'vif') { if (o.dig) { o.dig *= 1 + v; o.run *= 1 + v; } if (o.spd) o.spd *= 1 + v; }
  else if (mu.k === 'abyssal') o.dep = Math.min(DEPTH - 24, o.dep * (1 + v));
  else if (mu.k === 'flair') { o.sense *= 1 + v; if (o.vein) o.vein *= 1 + v; }
  else if (mu.k === 'endurant') o.len *= 1 + v;
  else if (mu.k === 'glouton') o.cap += v;
  else if (mu.k === 'colonie') o.n = Math.min(50, o.n + v);
  return o;
}
// Caractéristiques d'un creuseur, mutation comprise (recalculées seulement quand un niveau change).
const digSt = (w) => {
  const k = w.sp === 'larve' ? G.larveLvl : w.sp === 'taupe' ? G.taupeLvl : w.sp === 'serpent' ? G.serpentLvl : G.wormLvl;
  if (w._sk !== k || !w._st) { w._sk = k; w._st = mutate(w.sp === 'larve' ? larvaSt() : w.sp === 'taupe' ? taupeSt() : w.sp === 'serpent' ? serpentSt() : wormSt(), w.mu); }
  return w._st;
};
export function pilePos(h, k) { const col = k % 3, row = Math.floor(k / 3), x = HOLES[h] + 5 + col * 3.7 + (row % 2) * 1.8; return [x, surfAt(x) - 3 - row * 3.4]; }

/* ---------- Vers ---------- */
export function addWorm() {
  const i = G.worms.length, hx = HOLES[i];
  const w = { i, hx, st: 'rest', path: restPath(hx), rl: 0, s: 0, pe: 0, a: 0, wd: 0, dir: 1, carry: null, wait: 0.6, ph: 0, trips: 0, tun: [], lc: null, cr: 0, blk: false, inf: 0, boost: 0 };
  w.rl = plen(w.path); w.s = w.rl; G.worms.push(w);
  const sy = surfAt(hx); carve(hx, sy + 2, 4.2); carve(hx, sy + 6, TR);
  const p = w.path; for (let k = 0; k < p.x.length - 1; k++) carve(p.x[k], p.y[k], 4.3);
  return w;
}
export function addLarva() {
  const k = G.larvae.length, w = { i: 100 + k, k, sp: 'larve', hx: larvaHome(k)[0], st: 'rest', path: larvaPath(k), rl: 0, s: 0, pe: 0, a: 0, wd: 0, dir: 1, carry: null, bag: [], wait: 1.2, ph: 0, trips: 0, tun: [], lc: null, cr: 0, blk: false, inf: 0, boost: 0 };
  w.rl = plen(w.path); w.s = w.rl; G.larvae.push(w);
  const p = w.path; for (let j = 0; j < p.x.length; j++) carve(p.x[j], p.y[j], 5.4);
  return w;
}
export function addMole() {
  const k = G.moles.length, w = { i: 200 + k, k, sp: 'taupe', hx: moleHome(k)[0], st: 'rest', path: molePath(k), rl: 0, s: 0, pe: 0, a: 0, wd: 0, dir: 1, carry: null, bag: [], wait: 1.6, ph: 0, trips: 0, tun: [], lc: null, cr: 0, blk: false, inf: 0, boost: 0 };
  w.rl = plen(w.path); w.s = w.rl; G.moles.push(w);
  const p = w.path; for (let j = 0; j < p.x.length; j++) carve(p.x[j], p.y[j], TRM + 0.6);
  return w;
}
export function addSnake() {
  const k = G.snakes.length, w = { i: 300 + k, k, sp: 'serpent', hx: snakeHome(k)[0], st: 'rest', path: snakePath(k), rl: 0, s: 0, pe: 0, a: 0, wd: 0, dir: 1, carry: null, bag: [], wait: 2, ph: 0, trips: 0, tun: [], lc: null, cr: 0, blk: false, inf: 0, boost: 0, rb: [k % SKINS.length, 0] };
  w.rl = plen(w.path); w.s = w.rl; G.snakes.push(w);
  const p = w.path; for (let j = 0; j < p.x.length; j++) carve(p.x[j], p.y[j], 6.4);
  return w;
}
// Robe d'un serpent : couleur et motif, choisis librement dans sa fiche.
export function setSkin(i, c, m) { const w = G.snakes[i]; if (!w) return false; w.rb = [clamp(c | 0, 0, SKINS.length - 1), clamp(m | 0, 0, PATTERNS.length - 1)]; G.emit('skin', w); save(); return true; }
export function sendWorm(w) { if (w.st !== 'rest') return false; startTrip(w); G.emit('send', w); return true; }
export function boostWorm(w) { if (w.st === 'rest') return false; const was = w.boost > 0; w.boost = BOOST.t; if (!was) G.st.boosts++; G.emit('boost', w); return true; }
export function boostSnail(s) { const was = s.boost > 0; s.boost = BOOST.t; if (!was) G.st.boosts++; G.emit('boost', s); return true; }
function startTrip(w) {
  const p = homePath(w); let a = w.sp ? 0.5 : Math.PI / 2;
  if (w.tun.length && rnd() < 0.72) {
    const t = w.tun[Math.floor(rnd() * w.tun.length)], cut = plen(t) * (0.35 + rnd() * 0.6);
    let k = 1; for (; k < t.x.length && t.s[k] <= cut; k++) pp(p, t.x[k], t.y[k]);
    if (k > 2) a = Math.atan2(t.y[k - 1] - t.y[k - 2], t.x[k - 1] - t.x[k - 2]) + (rnd() - 0.5) * 1.3;
  }
  w.path = p; w.pe = plen(p); w.s = w.rl; w.a = a; w.st = 'down'; w.wd = 0; w.dir = rnd() < 0.35 ? -1 : 1; w.lc = null;
}
// Simplifie un tracé : retire les points presque alignés (écart < eps) et fusionne ceux trop proches (Douglas-Peucker).
function simplify(xs, ys, eps = 0.7) {
  const n = xs.length; if (n < 3) return [xs, ys];
  const keep = new Uint8Array(n); keep[0] = keep[n - 1] = 1; const st = [0, n - 1];
  while (st.length) {
    const b = st.pop(), a = st.pop(); let md = 0, mi = -1;
    const dx = xs[b] - xs[a], dy = ys[b] - ys[a], L = Math.hypot(dx, dy) || 1e-6;
    for (let k = a + 1; k < b; k++) { const d = Math.abs((xs[k] - xs[a]) * dy - (ys[k] - ys[a]) * dx) / L; if (d > md) { md = d; mi = k; } }
    // Garde aussi un point au moins tous les 24 cm pour que les impulsions lumineuses restent régulières.
    if (mi >= 0 && (md > eps || L > 24)) { keep[mi] = 1; st.push(a, mi, mi, b); }
  }
  const X = [], Y = []; for (let k = 0; k < n; k++) if (keep[k]) { X.push(xs[k]); Y.push(ys[k]); }
  return [X, Y];
}
function goUp(w) {
  const p = w.path;
  if (plen(p) > w.pe + 4) {
    const ri = w.sp === 'serpent' ? SRI - 1 : RIDX, [X, Y] = simplify(p.x.slice(ri), p.y.slice(ri)), t = P();
    for (let k = 0; k < X.length; k++) pp(t, X[k], Y[k]);
    w.tun.push(t); if (w.tun.length > 40) w.tun.shift();
  }
  for (const o of world.ores) if (o.cl === w.i && !o.tk) o.cl = -1;
  w.st = 'up';
}
function updWorm(w, dt) {
  const L = !!w.sp, S = w.sp === 'serpent', M = w.sp === 'taupe' || S, st = digSt(w), tr = S ? TRS : w.sp === 'taupe' ? TRM : TR; w.blk = false;
  const bf = (w.boost > 0 ? BOOST.worm : 1) * (G.buf.bio > 0 ? SHOP.bio.k : 1) * spdMult(); if (w.boost > 0) w.boost -= dt;
  if (w.st === 'rest') { w.ph += dt * 1.1; if (st.auto && (w.wait -= dt) <= 0) startTrip(w); return; }
  if (w.st === 'down') {
    if (w.s < w.pe - 0.01) { const v = st.run * bf * dt; w.s = Math.min(w.pe, w.s + v); w.ph += v * 0.32; return; }
    const p = w.path, n = p.x.length, hx = p.x[n - 1], hy = p.y[n - 1], d = hy - surfAt(hx), dug = plen(p) - w.rl;
    if (dug >= st.len) { if (L) { if (!w.bag.length) w.bag.push({ o: HUMUS, v: 0, r: 3.6 }); } else if (!w.carry) w.carry = { o: HUMUS, v: 0, r: 3.4 }; goUp(w); return; }
    let tg = null, bd = st.sense;
    nearOres(hx, hy, st.sense, (o) => { if (o.tk || (o.cl >= 0 && o.cl !== w.i)) return; const q = Math.hypot(o.x - hx, o.y - hy) - o.r; if (q < bd && o.y - surfAt(o.x) < st.dep + o.r) { bd = q; tg = o; } });
    // Événement proche : il attire le creuseur (sauf si un minerai est plus près).
    const ev = evNear(hx, hy, st), ed = ev ? Math.hypot(ev.x - hx, ev.y - hy) : 1e9;
    // Rien à flairer : la galerie de la raffinerie a toujours un minerai qui attend.
    if (!tg && !ev && dug >= 14) tg = galTarget(hx, hy, st.dep, (st.len - dug) * 0.92, w.i);
    if (ev && ev.k === 'bloc' && ed < ev.r + 3.5) { hitBloc(ev, st.dig * bf * dt * 1.6, hx, hy); w.ph += dt * 9; if ((w.cr -= dt) <= 0) { w.cr = 0.08; G.emit('dig'); } return; }
    if (ev && ev.k !== 'bloc' && ev.k !== 'geode' && ed < ev.r + 3) evReach(ev);
    let want;
    if (dug < 14) want = Math.PI / 2;
    else if (ev && (!tg || bd > 6)) want = Math.atan2(ev.y - hy, ev.x - hx); // l'événement passe avant les minerais, sauf un tout proche
    else if (tg) { want = Math.atan2(tg.y - hy, tg.x - hx); tg.cl = w.i; }
    else {
      w.wd = clamp(w.wd + (rnd() - 0.5) * dt * 6, -1.1, 1.1);
      want = (d < st.dep * 0.72 ? Math.PI / 2 - w.dir * 0.55 : w.dir > 0 ? 0.1 : Math.PI - 0.1) + w.wd;
      if (d > st.dep - 8) want = w.dir > 0 ? -0.35 : Math.PI + 0.35;
      if (d < 16) want = Math.PI / 2;
      if (hx < 16) { w.dir = 1; want = 0.25; } if (hx > W - 16) { w.dir = -1; want = Math.PI - 0.25; }
    }
    if (inLab(hx, d, 14)) { w.dir = 1; want = d < LAB_UG.d ? 0.15 : 0.9; }
    w.a += clamp(angD(want, w.a), -2.6 * dt * bf, 2.6 * dt * bf);
    const stp = st.dig * bf * dt; let nx = clamp(hx + Math.cos(w.a) * stp, 6, W - 6), ny = hy + Math.sin(w.a) * stp; const sa = surfAt(nx); ny = clamp(ny, sa + 8, sa + st.dep);
    if (inLab(nx, ny - sa, 8)) nx = LAB_UG.x1 + 8;
    pp(p, nx, ny); w.s = plen(p); w.ph += stp * 0.32;
    if (ny - sa > G.st.maxDepth) { const b0 = biomeAt(G.st.maxDepth); G.st.maxDepth = ny - sa; const b1 = biomeAt(G.st.maxDepth); if (b1 > b0) G.emit('biome', BIOMES[b1]); }
    if (!w.lc || Math.hypot(nx - w.lc[0], ny - w.lc[1]) > (w.sp === 'taupe' ? 1.4 : 0.8)) { carve(nx, ny, tr); w.lc = [nx, ny]; G.emit('dig'); if (G.T - (w.dfx || 0) > 0.7) { w.dfx = G.T; fx('poussiere', nx, ny + 2, { s: w.sp === 'serpent' || w.sp === 'taupe' ? 1.4 : 1 }); } }
    nearOres(nx, ny, st.sense * 0.9 + 6, (o) => { if (!o.rv && !o.tk) { o.rv = 1; o.rt = G.T; } });
    if ((w.cr -= dt) <= 0) { w.cr = w.boost > 0 ? 0.025 : 0.05; const col = layerCol(d, nx); G.parts.push({ x: nx + (rnd() - 0.5) * 4, y: ny + (rnd() - 0.5) * 4, vx: (rnd() - 0.5) * 14, vy: -rnd() * 6, l: 0.55, ml: 0.55, col: lite(col, 0.15), s: 0.5 + rnd() * 0.8, g: 50 }); if (w.boost > 0) G.parts.push({ x: nx, y: ny, vx: (rnd() - 0.5) * 20, vy: (rnd() - 0.5) * 20, l: 0.5, ml: 0.5, col: [140, 255, 220], s: 0.6, g: 0, sp: 1 }); }
    if (tg && Math.hypot(tg.x - nx, tg.y - ny) < tg.r + 3.5) {
      tg.tk = 1; tg.rv = 1; carve(tg.x, tg.y, tg.r + 1.2); if (L) { w.bag.push(tg); w.carry = tg; } else w.carry = tg;
      for (let i = 0; i < 12; i++) { const a = rnd() * TAU, v = 10 + rnd() * 24; G.parts.push({ x: tg.x, y: tg.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 0.6, ml: 0.6, col: lite(tg.o.c, 0.5), s: 0.7 + rnd() * 0.7, g: 0, sp: 1 }); }
      G.rings.push({ x: tg.x, y: tg.y, t0: G.T, d: 0.7, r: 18, col: lite(tg.o.c, 0.35) });
      fx('eclat', tg.x, tg.y, { col: tg.o.c });
      harvFx(w, tg);
      if (!G.disc.has(tg.o.k)) discFx(tg); else { G.emit('find', tg.o); if (tierOf(tg.o)) G.pops.push({ x: tg.x, y: tg.y - 8, txt: tg.o.n, t0: G.T, col: rgba(lite(tg.o.c, 0.3), 1) }); }
      // Taupe : elle flaire le filon et récolte les minerais voisins.
      if (M) nearOres(tg.x, tg.y, st.vein, (o) => {
        if (o.tk || w.bag.length >= st.cap || o.y - surfAt(o.x) > st.dep + o.r || Math.hypot(o.x - tg.x, o.y - tg.y) > st.vein + o.r) return;
        o.tk = 1; o.rv = 1; carve(o.x, o.y, o.r + 1.2); w.bag.push(o);
        G.rings.push({ x: o.x, y: o.y, t0: G.T, d: 0.6, r: 12, col: lite(o.o.c, 0.35) });
        for (let i = 0; i < 6; i++) G.parts.push({ x: o.x, y: o.y, vx: (tg.x - o.x) * 2 + (rnd() - 0.5) * 10, vy: (tg.y - o.y) * 2 + (rnd() - 0.5) * 10, l: 0.5, ml: 0.5, col: lite(o.o.c, 0.5), s: 0.6, g: 0, sp: 1 });
        if (!G.disc.has(o.o.k)) discFx(o);
      });
      if (!L || w.bag.length >= st.cap || dug >= st.len * 0.9) goUp(w);
    }
    return;
  }
  if (w.st === 'up') {
    const v = st.run * bf * dt * (w.carry ? 0.9 : 1); w.s -= v; w.ph -= v * (L ? 0.5 : 0.32);
    if (w.s <= w.rl) { w.s = w.rl; w.st = 'deliver'; if (L) return; const sy = surfAt(w.hx); for (let i = 0; i < 7; i++) G.parts.push({ x: w.hx + (rnd() - 0.5) * 6, y: sy, vx: (rnd() - 0.5) * 22, vy: -10 - rnd() * 14, l: 0.5, ml: 0.5, col: [92, 62, 40], s: 0.6 + rnd() * 0.7, g: 70 }); }
    return;
  }
  if (w.st === 'deliver') {
    w.ph += dt;
    if (L) { deliverLarva(w); return; }
    if (!w.carry) { w.st = 'rest'; w.wait = 0.5; return; }
    const pile = G.piles[w.i];
    if (pile.length + w.inf >= PILE_MAX) { w.blk = true; return; }
    const it = { o: w.carry.o, v: w.carry.v }, [px, py] = pilePos(w.i, pile.length + w.inf);
    w.inf++; w.carry = null; if (it.o !== HUMUS) { w.trips++; G.st.trips++; }
    G.fly.push({ x0: w.hx + 1, y0: surfAt(w.hx) - 1, x1: px, y1: py, t0: G.T, d: 0.42, it, kind: 'raw', r: 3.4, h: 12, cb: () => { w.inf--; pile.push(it); dust(px, py + 3, 4); if (it.o !== HUMUS) G.rec.push(G.T); G.rings.push({ x: px, y: py, t0: G.T, d: 0.5, r: 9, col: lite(it.o.c, 0.4) }); G.emit('drop'); } });
    w.st = 'rest'; w.wait = 0.8;
  }
}
// La larve dépose son butin dans le complexe : il est aspiré par le dôme puis expédié à la raffinerie.
function deliverLarva(w) {
  const [hx, hy] = w.sp === 'taupe' ? moleHome(w.k) : w.sp === 'serpent' ? snakeHome(w.k) : larvaHome(w.k), dy = surfAt(LAB_X) - 58;
  G.rings.push({ x: hx, y: hy, t0: G.T, d: 0.6, r: w.sp === 'serpent' ? 22 : 14, col: w.sp === 'taupe' ? [255, 190, 190] : w.sp === 'serpent' ? lite(SKINS[(w.rb || [0])[0]].a, 0.4) : [190, 240, 150] });
  w.bag.forEach((o, j) => {
    const it = { o: o.o, v: o.v }; G.forge.pend++;
    if (it.o !== HUMUS) { w.trips++; G.st.trips++; G.rec.push(G.T); }
    G.fly.push({ x0: LAB_X + 4, y0: dy, x1: FX + (REFG.ix + rnd() * 8) * RF, y1: surfAt(FX) + REFG.iy * RF, t0: G.T + 0.35 + j * 0.25, d: 0.9, it, kind: 'raw', r: 3.2, h: 46, cb: () => { G.forge.pend--; G.forge.queue.push(it); G.fl.tr.push(G.T); G.rings.push({ x: FX + (REFG.ix + 3) * RF, y: surfAt(FX) + REFG.iy * RF, t0: G.T, d: 0.4, r: 8, col: [190, 240, 150] }); G.emit('drop'); } });
  });
  w.bag = []; w.carry = null; w.st = 'rest'; w.wait = 1.4;
}
// Animation de récolte : impulsion au gisement, lumière qui remonte la galerie par le chemin du creuseur,
// rejoint la raffinerie et s'éteint dans un halo sur son cœur. Purement visuel.
export const HV = { pulse: 0.52, delay: 0.24, go: 1.35, end: 2.01 };
function harvFx(w, o) {
  if (G.harv.length >= 6) return;
  const pts = [], n = 22;
  for (let k = 0; k <= n; k++) pts.push(pat(w.path, w.s + (w.rl - w.s) * (k / n)));
  const sx = pts[n][0], sy = surfAt(sx), cx = FX + REFG.cx * RF, cy = surfAt(FX) + REFG.cy * RF;
  for (let k = 1; k <= 10; k++) { const u = k / 10; pts.push([sx + (cx - sx) * u, sy + (cy - sy) * u - Math.sin(u * Math.PI) * 38]); }
  const L = [0]; for (let k = 1; k < pts.length; k++) L.push(L[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
  G.harv.push({ t0: G.T, x: o.x, y: o.y, col: lite(o.o.c, 0.3), pts, L });
}
// Première découverte d'un minerai : éclair, gerbe d'étincelles et étiquette de valeur, selon sa rareté.
function discFx(o) {
  const t = tierOf(o.o); G.disc.add(o.o.k);
  G.flash.push({ x: o.x, y: o.y, t0: G.T, col: lite(o.o.c, 0.2), tier: t });
  for (let i = 0; i < 10 + t * 14; i++) { const a = rnd() * TAU, v = 16 + rnd() * (26 + t * 16); G.parts.push({ x: o.x, y: o.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 0.8 + t * 0.2, ml: 0.8 + t * 0.2, col: lite(o.o.c, 0.55), s: 0.8 + rnd() * 0.8, g: 0, sp: 1 }); }
  G.pops.push({ x: o.x, y: o.y - 12, txt: o.o.n + ' · ' + fmt(o.o.v), t0: G.T, d: 2 + t * 0.4, big: t ? 2 : 1, col: rgba(lite(o.o.c, 0.35), 1) });
  G.emit('discover', o.o);
}
// Minerai extrait par une mineuse : gerbe, anneau, découverte éventuelle.
export function foundOre(o) {
  for (let i = 0; i < 8; i++) { const a = rnd() * TAU, v = 8 + rnd() * 18; G.parts.push({ x: o.x, y: o.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 0.5, ml: 0.5, col: lite(o.o.c, 0.5), s: 0.6 + rnd() * 0.6, g: 0, sp: 1 }); }
  G.rings.push({ x: o.x, y: o.y, t0: G.T, d: 0.6, r: 12, col: lite(o.o.c, 0.35) });
  if (!G.disc.has(o.o.k)) discFx(o); else G.emit('find', o.o);
}
function dust(x, y, n) { for (let i = 0; i < n; i++) G.parts.push({ x: x + (rnd() - 0.5) * 3, y, vx: (rnd() - 0.5) * 16, vy: -4 - rnd() * 8, l: 0.4, ml: 0.4, col: [120, 90, 64], s: 0.5 + rnd() * 0.5, g: 40 }); }

/* ---------- Escargots ---------- */
export function addSnail() { const i = G.snails.length, home = HOPPER_X - 30 - i * 19; G.snails.push({ i, x: home + 30, home, dir: -1, st: 'idle', hole: -1, res: 0, load: [], t: 0, ph: rnd() * 6, lt: 0, boost: 0 }); }
function updSnail(s, dt) {
  const st = snailSt(), bf = (s.boost > 0 ? BOOST.snail : 1) * (G.buf.bio > 0 ? SHOP.bio.k : 1) * spdMult(); if (s.boost > 0) s.boost -= dt;
  const move = (tx) => {
    const d = tx - s.x; if (Math.abs(d) < 0.4) { s.x = tx; return true; }
    s.dir = Math.sign(d); const v = st.spd * bf * dt; s.x += clamp(d, -v, v); s.ph += v * 0.55;
    if (Math.abs(s.x - s.lt) > 1.5) { s.lt = s.x; G.slime.push({ x: s.x - s.dir * 14, y: surfAt(s.x) + 0.2, t: G.T }); }
    if (s.boost > 0 && rnd() < 0.3) G.parts.push({ x: s.x - s.dir * 12, y: surfAt(s.x) - 2, vx: -s.dir * 10, vy: -rnd() * 8, l: 0.5, ml: 0.5, col: [160, 230, 255], s: 0.6, g: 0, sp: 1 });
    return false;
  };
  if (s.st === 'idle') {
    s.ph += dt * 0.35;
    let best = -1, bv = -1e9;
    G.piles.forEach((p, i) => { const av = p.length - G.res[i]; if (av > 0) { const v = av * 100 - Math.abs(HOLES[i] + 12 - s.x); if (v > bv) { bv = v; best = i; } } });
    if (best >= 0) { s.res = Math.min(st.cap, G.piles[best].length - G.res[best]); G.res[best] += s.res; s.hole = best; s.st = 'go'; }
    else if (move(s.home)) s.dir = 1;
  } else if (s.st === 'go') { if (move(HOLES[s.hole] + 12)) { s.dir = -1; s.st = 'load'; s.t = 0.3; } }
  else if (s.st === 'load') {
    s.ph += dt * 0.6;
    if ((s.t -= dt) <= 0) {
      const p = G.piles[s.hole];
      if (s.res > 0 && p.length) {
        const k = p.length - 1, it = p.pop(), [px, py] = pilePos(s.hole, k); s.res--; G.res[s.hole]--;
        G.fly.push({ x0: px, y0: py, x1: s.x + 3, y1: surfAt(s.x) - 24, t0: G.T, d: 0.38, it, kind: 'raw', r: 3.1, h: 10, cb: () => { s.load.push(it); G.rings.push({ x: s.x + 3, y: surfAt(s.x) - 24, t0: G.T, d: 0.4, r: 7, col: [150, 235, 255] }); G.emit('load'); } });
        s.t = 0.42 / bf;
      } else { G.res[s.hole] -= s.res; s.res = 0; s.st = 'back'; }
    }
  } else if (s.st === 'back') { if (move(HOPPER_X - 26)) { s.dir = 1; s.st = 'unload'; s.t = 0.25; } }
  else if (s.st === 'unload') {
    s.ph += dt * 0.6;
    if ((s.t -= dt) <= 0) {
      if (s.load.length) { const it = s.load.pop(); G.forge.pend++; G.fly.push({ x0: s.x - 3, y0: surfAt(s.x) - 24, x1: FX + (REFG.ix + rnd() * 8) * RF, y1: surfAt(FX) + REFG.iy * RF, t0: G.T, d: 0.42, it, kind: 'raw', r: 3, h: 14, cb: () => { G.forge.pend--; G.forge.queue.push(it); G.fl.tr.push(G.T); } }); s.t = 0.32 / bf; }
      else s.st = 'idle';
    }
  }
}

/* ---------- Fourmis ---------- */
// Une file d'ouvrières : chacune réserve un brut sur un tas, le porte au convoyeur, puis repart.
export function syncAnts() {
  if (!G.hill) { G.ants.length = 0; return; }
  const n = antSt().n + G.col.born;
  while (G.ants.length < n) G.ants.push(newAnt(G.ants.length));
}
export function boostAnts() { let any = false; for (const a of G.ants) { if (a.boost <= 0) any = true; a.boost = BOOST.t; } if (any) G.st.boosts++; G.emit('boost', G.ants[0]); return G.ants.length > 0; }
function updAnt(a, dt) {
  const st = antSt(), bf = (a.boost > 0 ? BOOST.snail : 1) * (G.buf.bio > 0 ? SHOP.bio.k : 1) * spdMult(); if (a.boost > 0) a.boost -= dt;
  const move = (tx) => { const d = tx - a.x; if (Math.abs(d) < 0.3) { a.x = tx; return true; } a.dir = Math.sign(d); const v = st.spd * bf * dt; a.x += clamp(d, -v, v); a.ph += v * 1.9; return false; };
  if (a.t > 0) { a.t -= dt; return; }
  if (a.st === 'idle') {
    let best = -1, bv = -1e9;
    G.piles.forEach((p, i) => { const av = p.length - G.res[i]; if (av > 0) { const v = Math.min(av, 3) * 60 - Math.abs(HOLES[i] + 8 - a.x); if (v > bv) { bv = v; best = i; } } });
    // Réserve de la fourmilière (minerai remonté par les mineuses), prioritaire quand elle se remplit.
    const sv = G.col.stock.length - G.col.res; if (sv > 0) { const v = Math.min(sv, 3) * 60 + G.col.stock.length * 8 - Math.abs(colStockPos() - a.x); if (v > bv) { bv = v; best = -2; } }
    if (best === -2) { G.col.res++; a.hole = -2; a.st = 'go'; }
    else if (best >= 0) { G.res[best]++; a.hole = best; a.st = 'go'; }
    else if (move(ANT_X + 8 + a.off)) a.dir = -1;
  } else if (a.st === 'go') { if (move((a.hole === -2 ? colStockPos() + 2 : HOLES[a.hole] + 9) + a.off * 0.6)) { a.st = 'take'; a.t = 0.25; } }
  else if (a.st === 'take' && a.hole === -2) {
    G.col.res--; const it = G.col.stock.pop();
    if (it) { a.it = it; G.fly.push({ x0: colStockPos(), y0: surfAt(colStockPos()) - 3, x1: a.x, y1: surfAt(a.x) - 4, t0: G.T, d: 0.25, it, kind: 'raw', r: 1.9, h: 5, cb: () => {} }); a.t = 0.25; a.st = 'back'; }
    else a.st = 'idle';
  }
  else if (a.st === 'take') {
    const p = G.piles[a.hole]; G.res[a.hole]--;
    if (p.length) { const k = p.length - 1, it = p.pop(), [px, py] = pilePos(a.hole, k); a.it = it; G.fly.push({ x0: px, y0: py, x1: a.x, y1: surfAt(a.x) - 4, t0: G.T, d: 0.25, it, kind: 'raw', r: 1.9, h: 5, cb: () => {} }); a.t = 0.25; a.st = 'back'; }
    else a.st = 'idle';
  } else if (a.st === 'back') { if (move(HOPPER_X - 22 + a.off * 0.5)) { a.st = 'drop'; } }
  else if (a.st === 'drop') {
    const it = a.it; a.it = null; G.forge.pend++;
    G.fly.push({ x0: a.x, y0: surfAt(a.x) - 4, x1: FX + (REFG.ix + rnd() * 8) * RF, y1: surfAt(FX) + REFG.iy * RF, t0: G.T, d: 0.4, it, kind: 'raw', r: 2.4, h: 12, cb: () => { G.forge.pend--; G.forge.queue.push(it); G.fl.tr.push(G.T); } });
    a.st = 'idle'; a.t = 0.15;
  }
}

/* ---------- Raffinerie et vente ---------- */
function updForge(dt) {
  const f = G.forge, fs = FORGE(G.forgeLvl);
  if (!f.cur && f.queue.length) { f.cur = f.queue.shift(); f.prog = 0; }
  if (f.cur) {
    f.prog += (dt / fs.t) * (G.buf.cat > 0 ? SHOP.cat.k : 1);
    if (f.prog >= 1) {
      G.fl.rf.push(G.T);
      const it = f.cur, k = f.stock.length + (f.out || 0); f.cur = null; f.out = (f.out || 0) + 1;
      G.fly.push({ x0: FX + REFG.cx * RF, y0: surfAt(FX) + REFG.cy * RF, x1: FX + (REFG.ox + (k % 5) * 4.2) * RF, y1: surfAt(FX) + (REFG.oy - Math.floor(k / 5) * 3) * RF, t0: G.T, d: 0.4, it, kind: 'ref', r: 2.2, h: 8, cb: () => { f.out--; f.stock.push(it); } });
      for (let i = 0; i < 14; i++) { const a = rnd() * TAU, v = 14 + rnd() * 26; G.parts.push({ x: FX + REFG.cx * RF, y: surfAt(FX) + REFG.cy * RF, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 0.6, ml: 0.6, col: lite(it.o.c, 0.4), s: 0.5 + rnd() * 0.6, g: 20, sp: 1 }); }
      fx('etincelles', FX + REFG.cx * RF, surfAt(FX) + REFG.cy * RF + 4);
      G.emit('forge');
    }
  }
  f.smoke -= dt;
  if (f.smoke <= 0) { f.smoke = f.cur ? 0.22 : 0.8; G.puffs.push({ x: FX + REFG.smx * RF + rnd() * (REFG.top < -103 ? 26 : 3), y: surfAt(FX) + REFG.smy * RF, vx: 2 + rnd() * 3, vy: -7 - rnd() * 5, r: 2 + rnd(), l: 0, ml: 2.6 + rnd() * 1.4, a: f.cur ? 0.4 : 0.2 }); }
  if (fs.auto && f.stock.length) { f.autoT += dt; if (f.autoT > 1.4) { sell(); f.autoT = 0; } }
}
// Effet animé peint (pack ambiance, voir ambiance.js) ; nombre limité pour garder la fluidité.
export function fx(k, x, y, o) { if (G.fx.length < 40) G.fx.push({ k, x, y, t0: G.T, ...o }); }
export const stockValue = () => Math.round(G.forge.stock.reduce((s, it) => s + it.o.v, 0) * valMult());
// Crédits gagnés : comptés au total et pour la souche en cours (base du gain d'ADN).
function earn(v) { G.money += v; G.st.earned += v; G.st.run = (G.st.run || 0) + v; }
// Revenu de fond (lombricompost, champignons) : compté dans le rythme €/s et signalé là où il naît.
export function earnP(b, x, y, col, txt) {
  const v = Math.max(1, Math.round(b * valMult())); earn(v); G.log.push({ t: G.T, v });
  G.pops.push({ x, y, txt: '+' + fmtShort(v), t0: G.T, col, d: 1.6 }); G.emit('passive', txt); return v;
}
export function sell() {
  const f = G.forge; if (!f.stock.length) return 0;
  const v = stockValue(); earn(v); G.st.sales++; G.log.push({ t: G.T, v });
  const n = Math.min(14, 3 + f.stock.length);
  for (let i = 0; i < n; i++) G.coins.push({ x: FX + (REFG.ox + 8) * RF + (rnd() - 0.5) * 12, y: surfAt(FX) + (REFG.oy - 2) * RF, t0: G.T + i * 0.045, d: 0.75 + rnd() * 0.2, sx: (rnd() - 0.5) * 80, sy: -40 - rnd() * 50 });
  G.pops.push({ x: FX + 6, y: surfAt(FX) - 112, txt: '+' + fmtShort(v), t0: G.T, big: 1, col: '#ffd772' });
  fx('pluie_pieces', FX + (REFG.ox + 8) * RF, surfAt(FX) + REFG.oy * RF + 2, { s: Math.min(1.4, 0.8 + f.stock.length * 0.04) });
  G.emit('sell', f.stock.length); f.stock = []; return v;
}
export function rate() { const t0 = G.T - 60; while (G.log.length && G.log[0].t < t0 - 60) G.log.shift(); let s = 0; for (const e of G.log) if (e.t >= t0) s += e.v; return s; }
// Minerais remontés à la surface sur la dernière minute.
export function recRate() { while (G.rec.length && G.rec[0] < G.T - 60) G.rec.shift(); return G.rec.length; }
const perMin = (a) => { while (a.length && a[0] < G.T - 60) a.shift(); return a.length; };
// Chaîne de production : débit de chaque étape sur la dernière minute, ce qui attend entre les étapes, et l'étape qui bloque.
// Le goulet est l'étape devant laquelle la marchandise s'accumule.
export function chain() {
  const f = G.forge, fs = FORGE(G.forgeLvl), piles = G.piles.reduce((a, p) => a + p.length, 0), blocked = G.worms.filter((w) => w.blk).length;
  const S = {
    dig: { rate: recRate(), wait: 0 },
    tr: { rate: perMin(G.fl.tr), wait: piles, blocked },
    rf: { rate: perMin(G.fl.rf), wait: f.queue.length + (f.cur ? 1 : 0), cap: Math.round(60 / (fs.t / (G.buf.cat > 0 ? SHOP.cat.k : 1))) },
    sell: { rate: Math.round(rate()), wait: f.stock.length, value: stockValue(), auto: fs.auto },
  };
  let neck = 'dig';
  if (blocked > 0 || piles > Math.max(6, G.worms.length * 2)) neck = 'tr';
  else if (S.rf.wait > 6) neck = 'rf';
  else if (!fs.auto && f.stock.length >= 8) neck = 'sell';
  S.neck = neck; return S;
}

/* ---------- Boutique : effets temporaires payés en euros ---------- */
export const SHOP = {
  bio: { k: 2, t: 120, n: 'Engrais bioactif', d: 'Tous les organismes travaillent deux fois plus vite.' },
  cat: { k: 2.5, t: 120, n: 'Catalyseur plasma', d: 'La raffinerie traite le brut 2,5 fois plus vite.' },
};
// Prix : environ une minute et demie de revenus, jamais moins qu'un plancher qui monte un peu à chaque achat.
export function shopPrice(id) { const base = id === 'bio' ? 25 : 35; return Math.max(Math.round(base * Math.pow(1.35, G.shopN[id])), Math.round(rate() * 1.5)); }
export function buyShop(id) {
  const p = shopPrice(id); if (G.money < p) return false;
  G.money -= p; G.shopN[id]++; G.buf[id] = Math.min(G.buf[id] + SHOP[id].t, SHOP[id].t * 3);
  G.emit('shop', id); save(); return true;
}
let fmtShort = (v) => v + ' €';
export function setFmt(f) { fmtShort = f; }

/* ---------- Objectifs ---------- */
export function claimGoal() {
  const g = goalState(G); if (!g || !g.done) return 0;
  earn(g.r); G.goal++; G.emit('claim', g); save(); return g.r;
}

/* ---------- Améliorations ---------- */
export function price(kind) {
  switch (kind) {
    case 'forge': return COST.forge(G.forgeLvl);
    case 'wormPop': return G.worms.length < HOLES.length ? COST.wormPop(G.worms.length) : null;
    case 'snailPop': return G.snails.length < MAX_SNAILS ? COST.snailPop(G.snails.length) : null;
  }
  return null;
}
export function buy(kind) {
  const p = price(kind); if (p == null || G.money < p) return false;
  G.money -= p;
  if (kind === 'forge') G.forgeLvl++;
  else if (kind === 'wormPop') addWorm(); else if (kind === 'snailPop') addSnail();
  G.emit('evolve', kind); save(); return true;
}

/* ---------- Fiches : caractéristiques ---------- */
export const traitPrice = (sp, k) => COST.trait(sp, k, G.tr[sp][k]);
// Achat en lot : n niveaux (Infinity = autant que possible). Renvoie { n, cost } pour n niveaux abordables (au moins 1 pour l'affichage).
// Achat en lot : ×10 = exactement dix niveaux ; Max (Infinity) = autant que les crédits le permettent.
export function traitBulk(sp, k, want) {
  const L = G.tr[sp][k]; let n = 0, cost = 0;
  if (want !== Infinity) { for (; n < want; n++) cost += COST.trait(sp, k, L + n); return { n, cost, ok: G.money >= cost }; }
  for (;;) { const c = COST.trait(sp, k, L + n); if (cost + c > G.money || n >= 500) break; cost += c; n++; }
  if (!n) return { n: 1, cost: COST.trait(sp, k, L), ok: false };
  return { n, cost, ok: true };
}
export function buyTrait(sp, k, want = 1) {
  if (want !== 1) { const b = traitBulk(sp, k, want); if (!b.ok) return false; G.money -= b.cost; G.tr[sp][k] += b.n; syncLv(); if (sp === 'fourmi') syncAnts(); G.emit('evolve', sp); save(); return b.n; }
  const p = traitPrice(sp, k); if (G.money < p) return false;
  G.money -= p; G.tr[sp][k]++; syncLv(); if (sp === 'fourmi') syncAnts(); G.emit('evolve', sp); save(); return true;
}
// Valeur d'une caractéristique au niveau actuel et au suivant, pour l'affichage.
export function traitVals(sp, k, n = 1) {
  const t = G.tr[sp], nx = { ...t, [k]: t[k] + n };
  const f = { worm: (o) => WORM(o), snail: SNAIL, larve: LARVA, taupe: TAUPE, serpent: SERPENT, fourmi: ANT }[sp], key = sp === 'fourmi' && k === 'cnt' ? 'n' : k;
  return [f(t)[key], f(nx)[key]];
}

/* ---------- Fusion génétique ---------- */
export const owned = (sp) => (sp === 'worm' ? G.worms.length : sp === 'snail' ? G.snails.length : sp === 'larve' ? G.larvae.length : sp === 'taupe' ? G.moles.length : sp === 'serpent' ? G.snakes.length : sp === 'fourmi' ? G.hill : 0);
const PNAME = { worm: 'vers', snail: CARRIER.pl, larve: 'larves', taupe: 'taupes' }, P1 = { worm: 'ver', snail: CARRIER.n.toLowerCase(), larve: 'larve', taupe: 'taupe' };
export function fusionState(id) {
  const f = FUSIONS.find((x) => x.id === id); if (!f) return null;
  if (f.soon) return { f, ok: false, why: 'Séquençage en cours' };
  const n = owned(id); if (n >= f.max) return { f, ok: false, max: true, why: 'Maximum atteint' };
  const cost = f.cost[Math.min(n, f.cost.length - 1)];
  const needA = f.a === f.b ? f.need : 1;
  if (owned(f.a) < needA || owned(f.b) < 1) return { f, ok: false, cost, why: f.a === f.b ? `Il faut ${needA} ${PNAME[f.a]}` : `Il faut un parent ${P1[owned(f.a) < 1 ? f.a : f.b]}` };
  return { f, ok: G.money >= cost, cost, why: G.money >= cost ? '' : 'Crédits insuffisants' };
}
export function doFusion(id) {
  const s = fusionState(id); if (!s || !s.ok) return false;
  G.money -= s.cost;
  const mu = rollMut(id);
  if (id === 'larve') addLarva().mu = mu; else if (id === 'taupe') addMole().mu = mu; else if (id === 'serpent') addSnake().mu = mu; else if (id === 'fourmi') { G.hill = 1; G.hillMu = mu; syncAnts(); }
  G.emit('fusion', { ...s.f, mu }); save(); return mu;
}
// Tirage d'une mutation : le Mutagène du génome rend les raretés hautes plus probables.
export function rollMut(sp) {
  const ks = Object.keys(MUTS).filter((k) => MUTS[k].sp.includes(sp)), m = 1 + 0.25 * G.pr.u.mut;
  const ps = RARITY.map((r, i) => (i ? r.p * m : 0)); ps[0] = Math.max(0.05, 1 - ps.reduce((a, b) => a + b, 0));
  let q = rnd() * ps.reduce((a, b) => a + b, 0), r = 0; for (; r < ps.length - 1; r++) { q -= ps[r]; if (q <= 0) break; }
  return { k: ks[Math.floor(rnd() * ks.length)], r };
}
export const mutTxt = (mu) => { if (!mu) return ''; const m = MUTS[mu.k], v = m.b[mu.r]; return m.add ? `+${v} ${m.u}${v > 1 ? 's' : ''}${mu.k === 'glouton' ? ' par sortie' : ''}` : `+${Math.round(v * 100)} % ${m.u}`; };
// Individus mutables d'une espèce (la fourmilière compte pour un).
export const mutables = (sp) => (sp === 'larve' ? G.larvae : sp === 'taupe' ? G.moles : sp === 'serpent' ? G.snakes : sp === 'fourmi' && G.hill ? [{ mu: G.hillMu, hill: 1 }] : []);
// Re-séquençage : nouvelle mutation tirée contre de l'ADN rare (elle peut être moins bonne).
export function reseq(sp, i) {
  if (G.pr.a < RESEQ) return null; const L = mutables(sp), w = L[i]; if (!w) return null;
  G.pr.a -= RESEQ; const mu = rollMut(sp);
  if (w.hill) { G.hillMu = mu; syncAnts(); } else { w.mu = mu; w._st = null; }
  G.emit('reseq', mu); save(); return mu;
}

/* ---------- Nouvelle souche (prestige) ---------- */
export const adnGain = () => PRESTIGE.gain(G.st.run ?? G.st.earned);
export const geneLvl = (k) => G.pr.u[k] || 0;
export function genePrice(k) { const g = GENOME.find((x) => x.k === k), L = geneLvl(k); return g.max && L >= g.max ? null : geneCost(g, L); }
export function buyGene(k) {
  const p = genePrice(k); if (p == null || G.pr.a < p) return false;
  G.pr.a -= p; G.pr.u[k] = geneLvl(k) + 1; for (const w of diggers()) w._st = null;
  G.emit('evolve', 'gene'); save(); return true;
}
let frozen = false;
// Repart de zéro : on garde l'ADN, le génome, les cartes, les missions et les records. Le jeu est rechargé ensuite.
export function rebirth() {
  const g = adnGain(); if (g < 1) return false;
  const pr = { a: G.pr.a + g, t: G.pr.t + g, n: G.pr.n + 1, u: { ...G.pr.u } }, L = geneLvl('cap');
  try {
    localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), m: 1000 * L * L, pr, st: { ...G.st, run: 0 }, d: [...G.disc], g: G.goal, gi: goalId(G.goal), tu: -1, ls: true, cs: G.cardsSeen }));
  } catch (e) { return false; }
  frozen = true; return g;
}

/* ---------- Événements souterrains ---------- */
const reach = () => Math.max(wormSt().dep, G.larvae.length ? larvaSt().dep : 0, G.moles.length ? taupeSt().dep : 0, G.snakes.length ? serpentSt().dep : 0);
function evNear(x, y, st) {
  // Toute la colonie répond : chaque creuseur capable d'atteindre l'événement s'y dirige.
  let best = null, bd = 1e9;
  for (const e of G.ev) { if (e.done || (e.k === 'geode' && e.open)) continue; const d = Math.hypot(e.x - x, e.y - y); if (d < bd && e.y - surfAt(e.x) < st.dep + e.r) { bd = d; best = e; } }
  return best;
}
const burst = (x, y, col, n, v = 30) => { for (let i = 0; i < n; i++) { const a = rnd() * TAU, s = 10 + rnd() * v; G.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, l: 0.9, ml: 0.9, col, s: 0.7 + rnd() * 0.9, g: 0, sp: 1 }); } };
function spawnOre(x, y, o) {
  const r = 4.6 + rnd() * 1.6 + Math.min(3, (y - SURF) / 300); addOre(x, y, o, r);
  const ore = world.ores[world.ores.length - 1]; ore.rv = 1; ore.rt = G.T;
  G.xo.push([Math.round(x * 10) / 10, Math.round(y * 10) / 10, ORES.indexOf(o), Math.round(r * 10) / 10]); return ore;
}
// Gemme la plus précieuse disponible à cette profondeur (avec un peu de hasard).
const richOre = (d) => { const L = ORES.filter((o) => o.d <= d + 120); return L[Math.max(0, L.length - 1 - Math.floor(rnd() * Math.min(3, L.length)))]; };
export function spawnEvent(k) {
  const R0 = reach() - 18; if (R0 < 70) return null;
  if (!k) {
    const pool = Object.entries(EVENTS).map(([id, e]) => [id, id === 'eau' && R0 >= 950 ? e.w * 1.6 : e.w]);
    let q = rnd() * pool.reduce((a, b) => a + b[1], 0); k = pool.find((e) => (q -= e[1]) <= 0)[0];
  }
  for (let tries = 0; tries < 12; tries++) {
    const x = 30 + rnd() * (W - 60), lo = k === 'eau' && R0 >= 1000 ? 950 : Math.max(60, R0 * 0.35), d = lo + rnd() * Math.max(10, R0 - lo), y = surfAt(x) + d;
    if (inLab(x, d, 24) || (Math.abs(x - FX) < 40 && d < 60)) continue;
    const E = EVENTS[k], e = { ev: 1, k, x, y, t: E.dur, t0: G.T, r: k === 'bloc' ? 13 : k === 'fossile' ? 8.5 : 11, done: 0 };
    if (k === 'bloc') { e.hp0 = e.hp = Math.round(320 + d * 0.9); e.o = richOre(d + 200); e.sh = 0; }
    if (k === 'fossile') e.name = FOSSILS[Math.floor(rnd() * FOSSILS.length)];
    if (k === 'geode') { carve(x, y, 12); e.ids = []; const n = 5 + Math.floor(rnd() * 3); for (let i = 0; i < n; i++) { const a = (i / n) * TAU + rnd() * 0.3, rr = 16 + rnd() * 5; e.ids.push(spawnOre(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.75, richOre(d + 150))); } }
    G.ev.push(e); G.emit('event', e); return e;
  }
  return null;
}
// Un creuseur atteint l'événement.
function evReach(e) {
  if (e.done) return; e.done = 1; e.t = Math.min(e.t, 1.2); G.st.evok++;
  if (e.k === 'eau') { G.buf.bio = Math.min(G.buf.bio + 30, SHOP.bio.t * 3); burst(e.x, e.y, [150, 225, 255], 40, 50); G.rings.push({ x: e.x, y: e.y, t0: G.T, d: 1, r: 40, col: [140, 220, 255] }); G.emit('evdone', { e, txt: 'Colonie revigorée : vitesse ×2 pendant 30 s' }); }
  else if (e.k === 'fossile') {
    const v = Math.max(250, Math.round(rate() * 2.5)); earn(v); G.st.fos++;
    burst(e.x, e.y, [255, 236, 200], 30); G.pops.push({ x: e.x, y: e.y - 12, txt: e.name + ' · +' + fmtShort(v), t0: G.T, d: 2.4, big: 2, col: '#ffe9c4' });
    G.emit('evdone', { e, txt: `${e.name} dégagé : +${fmtShort(v)}` });
  }
}
// Coup porté au bloc (par un creuseur ou par le joueur).
function hitBloc(e, dmg, hx, hy) {
  if (e.done) return; e.hp -= dmg; e.sh = 0.15;
  if (rnd() < 0.3) G.parts.push({ x: hx ?? e.x, y: hy ?? e.y, vx: (rnd() - 0.5) * 30, vy: -rnd() * 20, l: 0.5, ml: 0.5, col: lite(e.o.c, 0.3), s: 0.6 + rnd() * 0.6, g: 40 });
  if (e.hp <= 0) {
    e.hp = 0; e.done = 1; e.t = 1.2; G.st.evok++; carve(e.x, e.y, e.r + 1);
    const n = 5; for (let i = 0; i < n; i++) { const a = (i / n) * TAU, o = spawnOre(e.x + Math.cos(a) * 11, e.y + Math.sin(a) * 9, e.o); if (!G.disc.has(o.o.k)) discFx(o); }
    burst(e.x, e.y, lite(e.o.c, 0.4), 50, 60); G.flash.push({ x: e.x, y: e.y, t0: G.T, col: lite(e.o.c, 0.2), tier: 1 });
    G.emit('evdone', { e, txt: `Bloc brisé : ${n} × ${e.o.n} libérés` });
  }
}
// Le joueur touche le monde : un bloc proche encaisse un coup.
export function tapEvent(x, y) {
  for (const e of G.ev) if (e.k === 'bloc' && !e.done && Math.hypot(e.x - x, e.y - y) < e.r + 10) { hitBloc(e, 14 + e.hp0 * 0.03, e.x + (rnd() - 0.5) * 10, e.y + (rnd() - 0.5) * 8); G.emit('evhit', e); return true; }
  return false;
}
function updEvents(dt) {
  for (let i = G.ev.length - 1; i >= 0; i--) {
    const e = G.ev[i]; e.t -= dt; if (e.sh > 0) e.sh -= dt;
    if (e.k === 'geode' && !e.done && e.ids.every((o) => o.tk)) { e.done = 1; e.t = 1.2; G.st.evok++; G.emit('evdone', { e, txt: 'Cavité de cristaux vidée' }); }
    if (e.k === 'geode' && !e.open && e.ids.some((o) => o.tk)) e.open = 1;
    if (e.t <= 0) G.ev.splice(i, 1);
  }
  // Pas d'événement pendant le tutoriel ni avant les dix premiers minerais.
  if (G.ev.length || G.tut !== -1 || G.st.trips < 10 || !diggers().some((w) => w.st !== 'rest')) return;
  if ((G.evT -= dt) <= 0) { G.evT = 70 + rnd() * 90; spawnEvent(); }
}

/* ---------- Filons qui se reforment ---------- */
// Tant que peu de minerais restent à portée, de nouveaux filons apparaissent lentement : on ne se retrouve jamais sans revenus.
function regrow(dt) {
  if ((G.regT -= dt) > 0) return; G.regT = 9;
  const nd = G.worms.length + G.larvae.length + G.moles.length + G.snakes.length; G.regT = Math.max(2.5, 9 / (1 + 0.12 * nd));
  const reach = Math.max(wormSt().dep, G.larvae.length ? larvaSt().dep : 0, G.moles.length ? taupeSt().dep : 0, G.snakes.length ? serpentSt().dep : 0) - 6;
  let n = 0; for (const o of world.ores) if (!o.tk && !o.gal && o.y - surfAt(o.x) < reach) n++;
  if (n >= 10 + G.worms.length * 3 + G.larvae.length * 4 + G.moles.length * 6 + G.snakes.length * 12) return;
  // Un filon se reforme d'abord dans une ancienne poche vidée (sans limite), sinon dans la terre neuve.
  for (let tries = 0; tries < 24; tries++) {
    const o = world.ores[Math.floor(Math.random() * world.ores.length)], d = o.y - surfAt(o.x);
    if (!o.tk || o.gal || d < 22 || d > reach || inLab(o.x, d, 12)) continue;
    o.tk = 0; o.cl = -1; o.rv = 1; o.rt = G.T; o.o = pickOre(d, Math.random()); G.rings.push({ x: o.x, y: o.y, t0: G.T, d: 0.7, r: 10, col: o.o.c }); return;
  }
  if (G.xo.length > 600) return;
  for (let tries = 0; tries < 8; tries++) {
    const x = 14 + Math.random() * (W - 28), d = 22 + Math.random() * (reach - 22), y = surfAt(x) + d;
    if (inLab(x, d, 12) || Math.abs(x - FX) < 30 && d < 40) continue;
    const o = pickOre(d, Math.random()), r = 4.2 + Math.random() * 1.8 + Math.min(4, d / 250);
    addOre(x, y, o, r); G.xo.push([Math.round(x * 10) / 10, Math.round(y * 10) / 10, ORES.indexOf(o), Math.round(r * 10) / 10]); return;
  }
}

/* ---------- Boucle ---------- */
export function update(dt) {
  G.T += dt;
  if (G.buf.bio > 0) G.buf.bio = Math.max(0, G.buf.bio - dt);
  if (G.buf.cat > 0) G.buf.cat = Math.max(0, G.buf.cat - dt);
  for (let i = G.rings.length - 1; i >= 0; i--) if (G.T - G.rings[i].t0 > G.rings[i].d) G.rings.splice(i, 1);
  for (let i = G.harv.length - 1; i >= 0; i--) if (G.T - G.harv[i].t0 > HV.end) G.harv.splice(i, 1);
  for (const w of G.worms) updWorm(w, dt);
  for (const w of G.larvae) updWorm(w, dt);
  for (const w of G.moles) updWorm(w, dt);
  for (const w of G.snakes) updWorm(w, dt);
  regrow(dt); updEvents(dt); ecoTick(dt, earnP);
  for (const s of G.snails) updSnail(s, dt);
  for (const a of G.ants) if ((a.r || 'por') === 'por' && !(a.q && a.q.length) && !a.ug) updAnt(a, dt);
  colTick(dt);
  updForge(dt);
  for (let i = G.fly.length - 1; i >= 0; i--) if (G.T - G.fly[i].t0 >= G.fly[i].d) { const f = G.fly.splice(i, 1)[0]; f.cb && f.cb(); }
  for (let i = G.parts.length - 1; i >= 0; i--) { const p = G.parts[i]; p.l -= dt; if (p.l <= 0) { G.parts.splice(i, 1); continue; } p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.96; }
  for (let i = G.puffs.length - 1; i >= 0; i--) { const p = G.puffs[i]; p.l += dt; if (p.l >= p.ml) { G.puffs.splice(i, 1); continue; } p.x += p.vx * dt; p.y += p.vy * dt; p.vx += 1.5 * dt; }
  for (let i = G.pops.length - 1; i >= 0; i--) if (G.T - G.pops[i].t0 > (G.pops[i].d || 1.4)) G.pops.splice(i, 1);
  for (let i = G.flash.length - 1; i >= 0; i--) if (G.T - G.flash[i].t0 > 2.2) G.flash.splice(i, 1);
  for (let i = G.coins.length - 1; i >= 0; i--) if (G.T - G.coins[i].t0 > G.coins[i].d) { G.coins.splice(i, 1); G.emit('coin'); }
  for (let i = G.taps.length - 1; i >= 0; i--) if (G.T - G.taps[i].t0 > 0.5) G.taps.splice(i, 1);
  for (let i = G.fx.length - 1; i >= 0; i--) if (G.T - G.fx[i].t0 > 1.4) G.fx.splice(i, 1);
  while (G.slime.length && G.T - G.slime[0].t > 9) G.slime.shift();
}

/* ---------- Sauvegarde ---------- */
// Le mode admin joue sur une sauvegarde à part : la vraie progression n'est jamais touchée.
export const ADMIN = typeof location !== 'undefined' && /[?&]admin\b/.test(location.search);
// Une sauvegarde par zone ; la Prairie garde la clé historique.
export const KEY = (ADMIN ? 'organical-admin' : 'organical-v2') + (ZONE.k === 'prairie' ? '' : '-' + ZONE.k);
const oi = (it) => [ORES.indexOf(it.o), it.v];
const io = (a) => ({ o: a[0] === -1 ? HUMUS : ORES[a[0]] || ORES[0], v: a[1] | 0 });
const tunOut = (w) => ({ ...(w.mu ? { u: [w.mu.k, w.mu.r] } : {}), ...(w.rb ? { c: w.rb } : {}), n: w.trips, t: w.tun.map((p) => { const a = []; for (let k = 0; k < p.x.length; k++) a.push(Math.round(p.x[k] * 10) / 10, Math.round(p.y[k] * 10) / 10); return a; }) });
function tunIn(w, sw, r = TR) {
  w.trips = sw.n || 0;
  for (const a of sw.t || []) {
    const p = P();
    for (let k = 0; k < a.length; k += 2) {
      pp(p, a[k], a[k + 1]);
      if (k) { const x0 = a[k - 2], y0 = a[k - 1], L = Math.hypot(a[k] - x0, a[k + 1] - y0), n = Math.ceil(L / 1.5); for (let j = 1; j <= n; j++) carve(x0 + ((a[k] - x0) * j) / n, y0 + ((a[k + 1] - y0) * j) / n, r); }
    }
    const [X, Y] = simplify(p.x, p.y), q = P(); for (let k = 0; k < X.length; k++) pp(q, X[k], Y[k]);
    w.tun.push(q);
  }
}
// Minerais pris ou vus : rang parmi les minerais du monde (niches de la galerie exclues, recréées à chaque chargement).
const ranks = (f) => { const a = []; let i = 0; for (const o of world.ores) { if (o.gal) continue; if (f(o)) a.push(i); i++; } return a; };
export function save() {
  if (frozen) return;
  try { localStorage.setItem(KEY, saveData()); } catch (e) {
    // Stockage plein : la copie automatique puis les plus anciennes copies de secours partent (la plus récente reste toujours).
    try { localStorage.removeItem(KEY + '-auto'); backups().slice(1).forEach((b) => localStorage.removeItem(b.k)); localStorage.setItem(KEY, saveData()); } catch (e2) { /* stockage indisponible */ }
  }
}
/* ---------- Copies de secours ---------- */
// « -secours… » : parties mises de côté par une réparation ; « -auto » : dernière partie qui a démarré sans erreur.
// Jamais effacées par le jeu (sauf la plus ancienne quand le stockage est plein) : on peut toujours revenir en arrière.
export function backups() {
  const out = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i); if (!(k.startsWith(KEY + '-secours') || k === KEY + '-auto')) continue;
      let d = null; try { d = JSON.parse(localStorage.getItem(k)); } catch (e) { /* illisible */ }
      if (d && typeof d === 'object') out.push({ k, at: +d.at || 0, m: +d.m || 0, auto: k === KEY + '-auto' });
    }
  } catch (e) { /* stockage indisponible */ }
  return out.sort((a, b) => b.at - a.at);
}
// Remet une copie en jeu ; la partie actuelle devient elle-même une copie de secours (rien n'est perdu).
export function restoreBackup(k) {
  try {
    const v = localStorage.getItem(k); if (!v) return false;
    frozen = true; const cur = localStorage.getItem(KEY);
    if (cur) localStorage.setItem(KEY + '-secours-' + Date.now(), cur);
    localStorage.setItem(KEY, v); if (k !== KEY + '-auto') localStorage.removeItem(k);
    return true;
  } catch (e) { return false; }
}
function saveData() {
  {
    const f = G.forge;
    return (JSON.stringify({
      at: Date.now(), r: rate(), m: G.money, wl: G.wormLvl, sl: G.snailLvl, fl: G.forgeLvl, ls: G.labSeen, g: G.goal, gi: goalId(G.goal), st: G.st, cs: G.cardsSeen, tu: G.tut, sh: G.shopN, bf: G.buf, d: [...G.disc], sn: G.snails.length,
      w: G.worms.map(tunOut), lv: G.larvae.map(tunOut), mo: G.moles.map(tunOut), se: G.snakes.map(tunOut), hl: G.hill, hm: G.hillMu && [G.hillMu.k, G.hillMu.r],
      co: { ...G.col, res: 0, stock: G.col.stock.map(oi), ro: G.ants.map((a) => (a.r || 'por')[0]) }, pr: G.pr, tr: G.tr, xo: G.xo,
      pl: G.piles.map((p) => p.map(oi)), fq: [...(f.cur ? [f.cur] : []), ...f.queue].map(oi), fs: f.stock.map(oi),
      sload: G.snails.map((s) => s.load.map(oi)), aload: G.ants.filter((a) => a.it || a.c).map((a) => oi(a.it || a.c)),
      tk: ranks((o) => o.tk), rv: ranks((o) => o.rv && !o.tk), gl: G.gal.l, gt: galSave(), cp: [G.cmp.l, Math.round(G.cmp.acc * 100) / 100, G.cmp.tot],
    }));
  }
}
// Renvoie les gains hors ligne proposés (0 si aucun).
export function load() {
  let d = null, raw = null;
  try { if (location.hash === '#reset') { localStorage.removeItem(KEY); history.replaceState(null, '', location.pathname + location.search); } raw = localStorage.getItem(KEY); d = JSON.parse(raw || 'null'); } catch (e) { d = null; }
  if (d && typeof d !== 'object') d = null;
  // Chaque partie de la sauvegarde se charge à part : un morceau illisible (ancienne version, donnée abîmée) est ignoré
  // au lieu de bloquer le démarrage ; la sauvegarde d'origine est alors gardée intacte en copie de secours.
  let bad = 0; const safe = (f) => { try { f(); } catch (e) { bad++; console.warn('Sauvegarde : partie ignorée', e); } };
  // Nouvelle partie. Dans une zone débloquée, le tutoriel est déjà connu : on démarre avec un petit capital.
  if (!d) { addWorm(); addSnail(); galLoad(); if (ZONE.lvl > 1) { G.tut = -1; G.money = 250 * ZONE.lvl; } return 0; }
  safe(() => {
    G.money = d.m || 0; G.forgeLvl = d.fl || 1;
  });
  safe(() => {
    if (d.pr) { G.pr.a = d.pr.a | 0; G.pr.t = d.pr.t | 0; G.pr.n = d.pr.n | 0; Object.assign(G.pr.u, d.pr.u || {}); }
  });
  safe(() => {
    if (d.tr) for (const sp in G.tr) Object.assign(G.tr[sp], d.tr[sp] || {});
    else { const wl = d.wl || 1, sl = d.sl || 1; for (const k in G.tr.worm) G.tr.worm[k] = wl; for (const k in G.tr.snail) G.tr.snail[k] = sl; } // anciennes sauvegardes : un seul niveau
  });
  safe(() => {
    syncLv();
  });
  // Filons reformés : recréés avant d'appliquer les minerais pris (leurs indices suivent ceux du monde généré).
  safe(() => {
    G.xo = d.xo || []; for (const a of G.xo) addOre(a[0], a[1], ORES[a[2]] || ORES[0], a[3]); G.labSeen = !!d.ls; G.goal = 'gi' in d ? (d.gi == null ? GOALS.length : goalIdx(d.gi)) : goalIdx(null, d.g || 0);
  });
  safe(() => {
    Object.assign(G.st, d.st || {}); (d.d || []).forEach((k) => G.disc.add(k));
  });
  safe(() => {
    G.cardsSeen = d.cs ?? G.disc.size; G.tut = d.tu ?? (G.st.sales > 0 ? -1 : 0); Object.assign(G.shopN, d.sh || {}); Object.assign(G.buf, d.bf || {});
  });
  safe(() => {
    (d.tk || []).forEach((i) => { const o = world.ores[i]; if (o) { o.tk = 1; o.rv = 1; } });
  });
  safe(() => {
    (d.rv || []).forEach((i) => { const o = world.ores[i]; if (o) o.rv = 1; });
  });
  const ws = d.w && d.w.length ? d.w : [{ n: 0, t: [] }];
  safe(() => {
    ws.forEach((sw) => tunIn(addWorm(), sw));
  });
  const muIn = (a) => (a && MUTS[a[0]] ? { k: a[0], r: clamp(a[1] | 0, 0, RARITY.length - 1) } : null);
  safe(() => {
    (d.lv || []).forEach((sw) => { const w = addLarva(); w.mu = muIn(sw.u); tunIn(w, sw); });
  });
  safe(() => {
    (d.mo || []).forEach((sw) => { const w = addMole(); w.mu = muIn(sw.u); tunIn(w, sw, TRM); });
  });
  safe(() => {
    (d.se || []).slice(0, MAX_SNAKES).forEach((sw) => { const w = addSnake(); w.mu = muIn(sw.u); if (Array.isArray(sw.c)) w.rb = [clamp(sw.c[0] | 0, 0, SKINS.length - 1), clamp(sw.c[1] | 0, 0, PATTERNS.length - 1)]; tunIn(w, sw, TRS); });
  });
  safe(() => {
    if (d.co) { const c = d.co; Object.assign(G.col, { p: +c.p || 0, q: c.q | 0, qt: +c.qt || 0, eg: Array.isArray(c.eg) ? c.eg.slice(0, 40) : [], born: c.born | 0, stock: (c.stock || []).map(io), dirt: c.dirt | 0, bx: Array.isArray(c.bx) ? c.bx : [], mined: c.mined | 0, laid: c.laid | 0, def: c.def || 'por', mush: +c.mush || 0, mtot: c.mtot | 0 });
      // Nid d'avant la champignonnière : la salle s'insère dans le plan, la progression déjà creusée est décalée d'autant.
      if (!c.v && G.col.p > NEST[CHAMP].a0) G.col.p += NEST[CHAMP].a1 - NEST[CHAMP].a0; }
  });
  safe(() => {
    G.hill = d.hl ? 1 : 0; G.hillMu = muIn(d.hm); syncAnts(); G.forge.queue.push(...(d.aload || []).map(io));
  });
  safe(() => {
    if (d.co && d.co.ro) { const M = { p: 'por', m: 'min', t: 'ter', n: 'nou', j: 'jar' }; G.ants.forEach((a, i) => { a.r = M[d.co.ro[i]] || 'por'; }); }
  });
  safe(() => {
    colLoad();
  });
  safe(() => {
    G.gal.l = Math.max(1, d.gl | 0); G.gal.t = Array.isArray(d.gt) ? d.gt : []; if (Array.isArray(d.cp)) { G.cmp.l = d.cp[0] | 0; G.cmp.acc = +d.cp[1] || 0; G.cmp.tot = +d.cp[2] || 0; }
  });
  safe(() => {
    galLoad();
  });
  safe(() => {
    for (let i = 0; i < Math.min(MAX_SNAILS, Math.max(1, d.sn || 1)); i++) addSnail();
  });
  safe(() => {
    (d.pl || []).forEach((p, i) => { if (G.piles[i]) G.piles[i] = p.map(io); });
  });
  safe(() => {
    (d.sload || []).forEach((l) => G.forge.queue.push(...l.map(io)));
  });
  safe(() => {
    G.forge.queue.push(...(d.fq || []).map(io)); G.forge.stock = (d.fs || []).map(io);
  });
  if (bad && raw) try { localStorage.setItem(KEY + '-secours-' + Date.now(), raw); } catch (e) { /* ignore */ }
  else if (raw) try { localStorage.setItem(KEY + '-auto', raw); } catch (e) { /* stockage plein : pas de copie */ }
  if (!G.worms.length) addWorm(); if (!G.snails.length) addSnail(); if (!NICHES[0].ore) safe(galLoad);
  G.loadBad = bad;
  // Hors ligne : seulement si la chaîne tourne seule (vers et vente autonomes), à 40 % du rythme, 2 h max.
  const away = (Date.now() - (d.at || Date.now())) / 1000;
  if (away > 90 && G.wormLvl >= AUTO_LVL && FORGE(G.forgeLvl).auto && d.r > 0) return Math.round((d.r / 60) * Math.min(away, 7200) * 0.4);
  return 0;
}
/* ---------- Noyau terrestre et zones ---------- */
// Percer le noyau : un creuseur doit être descendu assez bas, puis la sonde thermique se paie en crédits.
let META = null;
export const meta = () => META || (META = zoneMeta());
export function coreState() {
  const m = meta(), done = m.done.includes(ZONE.k), depOk = G.st.maxDepth >= CORE.dep;
  return { done, depOk, dep: Math.min(G.st.maxDepth, CORE.dep), need: CORE.dep, cost: CORE.cost, ok: !done && depOk && G.money >= CORE.cost, next: NEXT_ZONE };
}
export function pierceCore() {
  const s = coreState(); if (!s.ok) return false;
  G.money -= s.cost; const m = zoneMeta(); META = m; m.done.push(ZONE.k); if (NEXT_ZONE && !m.u.includes(NEXT_ZONE.k)) m.u.push(NEXT_ZONE.k); saveMeta(m);
  G.coreFx = G.T; G.emit('core', NEXT_ZONE); save(); return true;
}
// Change de zone : la partie en cours est sauvegardée, la page se recharge sur l'autre zone.
export function travel(k) { const m = zoneMeta(); META = m; if (!m.u.includes(k) || k === ZONE.k) return false; save(); m.cur = k; saveMeta(m); frozen = true; return true; }

/* ---------- Mode admin ---------- */
export function adminGive(v) { G.money += v; save(); }
export function adminAll() {
  for (const sp in G.tr) for (const k in G.tr[sp]) G.tr[sp][k] = Math.max(G.tr[sp][k], 12);
  syncLv(); G.forgeLvl = Math.max(G.forgeLvl, 12);
  while (G.worms.length < HOLES.length) addWorm();
  while (G.snails.length < MAX_SNAILS) addSnail();
  while (G.larvae.length < MAX_LARVAE) addLarva().mu = rollMut('larve');
  while (G.moles.length < MAX_MOLES) addMole().mu = rollMut('taupe');
  while (G.snakes.length < MAX_SNAKES) addSnake().mu = rollMut('serpent');
  if (!G.hill) G.hillMu = rollMut('fourmi'); G.hill = 1; syncAnts();
  for (const o of ORES) G.disc.add(o.k);
  G.money = Math.max(G.money, 1e6); G.labSeen = true; G.emit('evolve', 'all'); save();
}
export function adminCore() { G.st.maxDepth = Math.max(G.st.maxDepth, CORE.dep); G.money = Math.max(G.money, CORE.cost); save(); }
export function adminAdn(n) { G.pr.a += n; G.pr.t += n; save(); }
export function adminEvent(k) { G.ev.length = 0; return spawnEvent(k); }
export function adminSkipGoal() { if (G.goal < GOALS.length) { G.goal++; save(); } }
export function grantOffline(v) { earn(v); save(); }
export { GOALS };
