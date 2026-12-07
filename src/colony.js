// Colonie de fourmis : le nid que les ouvrières creusent sous la fourmilière, leurs rôles et la reine.
// Porteuse : porte le brut des tas (et la réserve de la fourmilière) à la raffinerie (voir game.js).
// Mineuse : descend dans le nid, perce une galerie vers le minerai le plus proche, le remonte à la fourmilière.
// Terrassière : agrandit le nid (galeries, salles) en suivant le plan, et remonte la terre sur la fourmilière.
// Nourrice : soigne le couvain dans la pouponnière ; sans elles, œufs et larves se développent très lentement.
// Reine : installée dans la chambre royale, elle pond ; chaque œuf devient une nouvelle ouvrière.
import { ANT_X, SURF } from './config.js';
import { G, antSt, foundOre, SHOP, spdMult, earnP } from './game.js';
import { surfAt, carve, nearOres, layerCol, inLab } from './world.js';
import { rnd } from './util.js';

const TAU = Math.PI * 2;
export const ROLES = {
  por: { n: 'Porteuse', pl: 'Porteuses', d: 'Porte le brut des terriers et de la réserve jusqu\'à la raffinerie.', c: [255, 196, 110] },
  min: { n: 'Mineuse', pl: 'Mineuses', d: 'Perce des galeries depuis le nid et remonte le minerai qu\'elle trouve.', c: [110, 230, 255] },
  ter: { n: 'Terrassière', pl: 'Terrassières', d: 'Agrandit le nid : nouvelles galeries et nouvelles salles, plus profond.', c: [214, 150, 96] },
  nou: { n: 'Nourrice', pl: 'Nourrices', d: 'Soigne le couvain : les œufs de la reine éclosent bien plus vite.', c: [255, 150, 200] },
  jar: { n: 'Jardinière', pl: 'Jardinières', d: 'Cultive les champignons de la champignonnière, vendus tout seuls.', c: [160, 230, 110] },
};
export const RK = Object.keys(ROLES);

// Plan du nid : chaque étape creuse une galerie depuis un nœud déjà creusé (p) jusqu'en (x, profondeur d),
// et parfois une salle au bout. Le nid longe le labo puis s'étend dessous, jusqu'à 9 m.
export const NEST = [
  { x: ANT_X + 10, d: 1 },
  { p: 0, x: 160, d: 34 },
  { p: 1, x: 166, d: 110 },
  { p: 2, x: 163, d: 196 },
  { p: 3, x: 128, d: 216, room: { n: 'Salle des ouvrières', k: 'ouv', rx: 15, ry: 6.5, cap: 6 } },
  { p: 3, x: 168, d: 272 },
  { p: 5, x: 120, d: 292, room: { n: 'Pouponnière', k: 'nur', rx: 17, ry: 7, cap: 4 } },
  { p: 5, x: 206, d: 302, room: { n: 'Champignonnière', k: 'cha', rx: 16, ry: 6.5, cap: 2 } },
  { p: 5, x: 160, d: 352 },
  { p: 8, x: 148, d: 412 },
  { p: 9, x: 198, d: 432, room: { n: 'Grenier', k: 'gre', rx: 14, ry: 6, cap: 4 } },
  { p: 9, x: 136, d: 470 },
  { p: 11, x: 88, d: 494, room: { n: 'Chambre royale', k: 'roy', rx: 21, ry: 8.5, cap: 4 } },
  { p: 11, x: 152, d: 560 },
  { p: 13, x: 202, d: 584, room: { n: 'Salle des ouvrières II', k: 'ouv', rx: 16, ry: 6.5, cap: 8 } },
  { p: 13, x: 132, d: 660 },
  { p: 15, x: 150, d: 760 },
  { p: 16, x: 98, d: 782, room: { n: 'Salle des ouvrières III', k: 'ouv', rx: 17, ry: 7, cap: 10 } },
  { p: 16, x: 166, d: 880 },
  { p: 18, x: 216, d: 902, room: { n: 'Grand dortoir', k: 'ouv', rx: 20, ry: 8, cap: 12 } },
];
const GR = 3.1; // rayon des galeries du nid
let acc = 0;
for (const [i, n] of NEST.entries()) {
  n.i = i; n.X = n.x; if (n.room) { n.room.rx *= 1.3; n.room.ry *= 1.25; } n.Y = i ? SURF + n.d : surfAt(n.x) + 1.5;
  if (!i) { n.a0 = n.a1 = 0; n.lg = 0; continue; }
  const q = NEST[n.p]; n.lg = Math.hypot(n.X - q.X, n.Y - q.Y); n.lr = n.room ? n.room.rx * 2.4 : 0;
  n.a0 = acc; acc += n.lg + n.lr; n.a1 = acc;
}
export const NEST_LEN = acc;
export const ROYAL = NEST.findIndex((n) => n.room && n.room.k === 'roy'), NURSERY = NEST.findIndex((n) => n.room && n.room.k === 'nur'), GRENIER = NEST.findIndex((n) => n.room && n.room.k === 'gre'), CHAMP = NEST.findIndex((n) => n.room && n.room.k === 'cha');
// Champignons : revenu par jardinière au travail (et par seconde), selon le niveau des fourmis.
export const MUSH = { rate: () => 0.5 * Math.pow(1.3, (G.fourmiLvl || 1) - 1), max: 10 };
export const gardeners = () => G.ants.reduce((s, a) => s + (a.r === 'jar' && a.ug && a.at === CHAMP ? 1 : 0), 0);
export const mushRate = () => Math.min(MUSH.max, gardeners()) * MUSH.rate() * (G.buf.bio > 0 ? 1.5 : 1);
export const QUEEN = { cost: 20000, up: (q) => Math.round(14000 * Math.pow(1.85, q - 1)), lay: (q) => 36 / (1 + 0.3 * (q - 1)), max: 10 };
const HATCH = 70, DIG = 0.5, HILL_STOCK = ANT_X + 15;

export const col = () => G.col;
export const dug = (i) => G.col.p >= NEST[i].a1 - 1e-6;
export const nestDepth = () => { let d = 0; for (const n of NEST) if (n.i && dug(n.i)) d = Math.max(d, n.d); return d; };
export const bornCap = () => NEST.reduce((s, n) => s + (n.room && dug(n.i) ? n.room.cap : 0), 0);
export const stockCap = () => 12 + (dug(GRENIER) ? 24 : 0);
export const popCap = () => antSt().n + bornCap();
export const roleCount = (r) => G.ants.reduce((s, a) => s + ((a.r || 'por') === r ? 1 : 0), 0);
export const nurses = () => G.ants.reduce((s, a) => s + (a.r === 'nou' && a.ug && a.at === NURSERY ? 1 : 0), 0);
// Étape en cours : index du nœud dont la galerie ou la salle se creuse.
export const curStep = () => { for (let i = 1; i < NEST.length; i++) if (!dug(i)) return i; return -1; };

/* ---------- Creusage (sauvegardé : progression le long du plan, galeries des mineuses) ---------- */
let carved = 0;
function carveSeg(x0, y0, x1, y1, f0, f1, r) { const L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(((f1 - f0) * L) / 1.2)); for (let k = 0; k <= n; k++) { const f = f0 + ((f1 - f0) * k) / n; carve(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f, r); } }
function carveRoom(n, w0, w1) {
  const { rx, ry } = n.room, span = rx - ry * 0.9;
  if (w0 <= 0) carve(n.X, n.Y, ry);
  for (let w = Math.max(0, w0); w <= w1; w += 1) for (const s of [-1, 1]) { const u = w / Math.max(1, span); carve(n.X + s * w, n.Y + u * u * 1.2, ry * (1 - u * u * 0.25)); }
}
// Creuse tout ce qui va de la progression déjà creusée jusqu'à p.
function carveTo(p) {
  if (p <= carved) return;
  for (const n of NEST) {
    if (!n.i || n.a1 <= carved || n.a0 >= p) continue;
    const q = NEST[n.p], a = Math.max(carved, n.a0), b = Math.min(p, n.a1);
    if (a < n.a0 + n.lg) carveSeg(q.X, q.Y, n.X, n.Y, (a - n.a0) / n.lg, Math.min(1, (b - n.a0) / n.lg), GR);
    if (n.room && b > n.a0 + n.lg) { const span = n.room.rx - n.room.ry * 0.9, w0 = ((Math.max(a, n.a0 + n.lg) - n.a0 - n.lg) / n.lr) * span, w1 = ((b - n.a0 - n.lg) / n.lr) * span; carveRoom(n, a <= n.a0 + n.lg ? 0 : w0, w1); }
  }
  carved = p;
}
// Point du front de taille (là où travaillent les terrassières).
export function front() {
  const i = curStep(); if (i < 0) return null;
  const n = NEST[i], q = NEST[n.p], u = G.col.p - n.a0;
  if (u < n.lg) { const f = Math.max(0, u / n.lg), x = q.X + (n.X - q.X) * f, y = q.Y + (n.Y - q.Y) * f; return { i, par: n.p, x, y, via: [[q.X, q.Y], [x, y]] }; }
  const span = n.room.rx - n.room.ry * 0.9, w = ((u - n.lg) / n.lr) * span, s = Math.floor(G.T / 9) % 2 ? 1 : -1, x = n.X + s * w, y = n.Y + n.room.ry * 0.4;
  return { i, par: n.p, room: 1, x, y, via: [[q.X, q.Y], [n.X, n.Y + n.room.ry * 0.4], [x, y]] };
}

/* ---------- Trajets ---------- */
const chainTo = (i) => { const c = []; for (let k = i; k > 0; k = NEST[k].p) c.push(k); c.push(0); return c.reverse(); };
// Points de passage d'un nœud à un autre en suivant le nid (en remontant jusqu'à l'ancêtre commun).
function between(a, b) {
  const A = chainTo(a), B = chainTo(b); let k = 0; while (k < A.length && k < B.length && A[k] === B[k]) k++;
  const up = A.slice(k - 1).reverse(), down = B.slice(k);
  return up.concat(down).map((i) => [NEST[i].X, NEST[i].Y]);
}
// Ajoute un trajet souterrain depuis la position actuelle de la fourmi jusqu'au nœud i (en entrant si besoin).
function goNode(a, i) {
  if (!a.ug) { a.q.push({ k: 's', x: NEST[0].X }, { k: 'in' }); a.at = 0; }
  if (a.at !== i) a.q.push({ k: 'p', pts: between(a.at, i), to: i });
}
function goOut(a) { if (!a.ug && !a.q.some((s) => s.k === 'in')) return; a.q.push({ k: 'p', pts: between(a.at, 0), to: 0 }, { k: 'out' }); }

/* ---------- Rôles ---------- */
export function setRole(a, r) {
  if (!ROLES[r] || (a.r || 'por') === r) return false;
  // On ne perd rien : ce qu'elle porte rejoint la réserve, ses réservations sont libérées.
  if (a.it) { G.col.stock.push(a.it); a.it = null; }
  if (a.c) { G.col.stock.push(a.c); a.c = null; }
  if (a.tg && !a.tg.tk) a.tg.cl = -1; a.tg = null;
  if (a.st === 'go' && a.hole >= 0) G.res[a.hole]--; else if (a.st === 'go' && a.hole === -2) G.col.res--;
  a.dirt = 0; a.st = 'idle'; a.t = 0; a.r = r; a.q.length = 0;
  if (a.ug) a.q.push({ k: 'p', pts: between(a.at, 0), to: 0 }, { k: 'out' });
  return true;
}
// Répartition : +1 dans un rôle (prise chez les porteuses, sinon dans le rôle le plus nombreux), -1 (rendue aux porteuses).
export function shiftRole(r, d) {
  if (d > 0) {
    let src = G.ants.find((a) => (a.r || 'por') === 'por' && !a.ug && !a.it) || G.ants.find((a) => (a.r || 'por') === 'por');
    if (!src || r === 'por') { const big = RK.filter((k) => k !== r).sort((x, y) => roleCount(y) - roleCount(x))[0]; src = G.ants.slice().reverse().find((a) => (a.r || 'por') === big); }
    return src ? setRole(src, r) : false;
  }
  const a = G.ants.slice().reverse().find((q) => (q.r || 'por') === r); return a && r !== 'por' ? setRole(a, 'por') : false;
}

/* ---------- Comportements ---------- */
function brain(a) {
  const r = a.r || 'por';
  if (r === 'por') { if (a.ug) goOut(a); return; }
  if (r === 'ter') {
    const f = front();
    if (!f) { wander(a); return; }
    goNode(a, f.par);
    a.q.push({ k: 'p', pts: f.via, to: f.par });
    a.q.push({ k: 'dig', t: 4.5 + rnd() * 2 });
    a.q.push({ k: 'f', f: () => { a.dirt = 1; } });
    a.q.push({ k: 'p', pts: f.via.slice().reverse(), to: f.par });
    goOutFrom(a, f.par);
    a.q.push({ k: 's', x: ANT_X + (rnd() - 0.5) * 6 }, { k: 'f', f: () => { if (a.dirt) { a.dirt = 0; G.col.dirt++; } } }, { k: 'w', t: 0.3 });
    return;
  }
  if (r === 'nou' || r === 'jar') {
    const R = r === 'nou' ? NURSERY : CHAMP;
    if (!dug(R)) { wander(a); return; }
    if (a.at !== R || !a.ug) { goNode(a, R); return; }
    const n = NEST[R], x = n.X + (rnd() - 0.5) * (n.room.rx * 1.5), y = n.Y + n.room.ry * 0.55;
    a.q.push({ k: 'p', pts: [[a.px, a.py], [x, y]], to: R }, { k: 'w', t: 1.5 + rnd() * 3 });
    return;
  }
  if (r === 'min') {
    const tg = target(a);
    if (!tg) { if (a.ug) goOut(a); else wander(a); return; }
    const [o, ni] = tg; o.cl = 50 + a.i; a.tg = o; a.tn = ni;
    goNode(a, ni);
    a.q.push({ k: 'p', pts: [[NEST[ni].X, NEST[ni].Y], [o.x, o.y]], to: ni, cv: 1, back: 1 });
    a.q.push({ k: 'mine', t: 2 + rnd() * 1.2 });
    a.q.push({ k: 'p', pts: [[o.x, o.y], [NEST[ni].X, NEST[ni].Y]], to: ni });
    goOutFrom(a, ni);
    a.q.push({ k: 's', x: HILL_STOCK + (rnd() - 0.5) * 4 }, { k: 'drop' });
  }
}
function goOutFrom(a, i) { a.q.push({ k: 'p', pts: between(i, 0), to: 0 }, { k: 'out' }); }
function wander(a) { a.q.push({ k: 's', x: ANT_X - 6 + rnd() * 24 }, { k: 'w', t: 1 + rnd() * 2 }); }
// Portée des galeries de mineuses depuis le nid : grandit avec le niveau des fourmis.
export const mineRange = () => Math.min(130, 64 + 4 * ((G.fourmiLvl || 1) - 1));
// Minerai libre le plus intéressant à portée d'un nœud creusé du nid.
function target(a) {
  let best = null, bs = 1e9; const R = mineRange();
  for (const n of NEST) {
    if (!n.i || !dug(n.i)) continue;
    nearOres(n.X, n.Y, R, (o) => {
      if (o.tk || o.cl >= 0 || !o.o || o.o.v == null || inLab(o.x, o.y - SURF, 6)) return;
      const d = Math.hypot(o.x - n.X, o.y - n.Y); if (d > R) return;
      const s = d - Math.log(1 + o.o.v) * 7 + (o.y - SURF) * 0.004; if (s < bs) { bs = s; best = [o, n.i]; }
    });
  }
  void a; return best;
}

function particles(x, y, col, n, v = 14) { for (let i = 0; i < n; i++) G.parts.push({ x, y, vx: (rnd() - 0.5) * v, vy: -rnd() * v * 0.6, l: 0.45, ml: 0.45, col, s: 0.4 + rnd() * 0.4, g: 30 }); }

// Avance la fourmi d'un pas de son programme. sp : vitesse (unités par seconde).
function run(a, dt, sp) {
  const s = a.q[0]; if (!s) return;
  if (s.k === 's') {
    const d = s.x - a.x; if (Math.abs(d) < 0.4) { a.x = s.x; a.q.shift(); return; }
    a.dir = Math.sign(d); const v = sp * dt; a.x += Math.max(-v, Math.min(v, d)); a.ph += v * 1.9; return;
  }
  if (s.k === 'in') { a.ug = true; a.at = 0; a.px = NEST[0].X; a.py = NEST[0].Y; a.q.shift(); return; }
  if (s.k === 'out') { a.ug = false; a.at = -1; a.x = NEST[0].X; a.q.shift(); return; }
  if (s.k === 'p') {
    if (s.pts.length < 2) { a.q.shift(); a.at = s.to; return; }
    if (!s.L) { s.L = [0]; for (let k = 1; k < s.pts.length; k++) s.L.push(s.L[k - 1] + Math.hypot(s.pts[k][0] - s.pts[k - 1][0], s.pts[k][1] - s.pts[k - 1][1])); s.s = 0; s.lc = 0; }
    const T = s.L[s.L.length - 1]; s.s = Math.min(T, s.s + sp * dt * (s.cv ? 0.55 : 1)); a.ph += sp * dt * 1.9;
    let k = 1; while (k < s.L.length - 1 && s.L[k] < s.s) k++;
    const p0 = s.pts[k - 1], p1 = s.pts[k], f = (s.s - s.L[k - 1]) / Math.max(1e-6, s.L[k] - s.L[k - 1]);
    a.px = p0[0] + (p1[0] - p0[0]) * f; a.py = p0[1] + (p1[1] - p0[1]) * f; a.ang = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
    // Galerie d'une mineuse : percée au fur et à mesure, gardée dans la sauvegarde.
    if (s.cv && s.s - s.lc > 1.1) { carve(a.px, a.py, 2.2); s.lc = s.s; if (rnd() < 0.4) particles(a.px, a.py, layerCol(a.py - SURF, a.px), 1); }
    if (s.s >= T) {
      a.q.shift(); a.at = s.to;
      if (s.cv) { const [x0, y0] = s.pts[0], [x1, y1] = s.pts[s.pts.length - 1]; G.col.bx.push([Math.round(x0), Math.round(y0), Math.round(x1), Math.round(y1)]); if (G.col.bx.length > 300) G.col.bx.shift(); }
    }
    return;
  }
  if (s.k === 'w') { s.t -= dt; if (s.t <= 0) a.q.shift(); return; }
  if (s.k === 'f') { a.q.shift(); s.f(); return; }
  if (s.k === 'dig') {
    // Le front avance tant qu'une terrassière y travaille ; la terre part en miettes.
    s.t -= dt; a.ph += dt * 6;
    if (curStep() >= 0) { const was = curStep(); G.col.p = Math.min(NEST_LEN, G.col.p + DIG * (antSt().spd / 15) * dt * (a.boost > 0 ? 2 : 1)); carveTo(G.col.p); if (curStep() !== was) G.emit('nest', NEST[was]); G.st.maxDepth = Math.max(G.st.maxDepth, a.py - SURF); }
    if (rnd() < dt * 6) particles(a.px + Math.cos(a.ang) * 2, a.py + Math.sin(a.ang) * 2, layerCol(a.py - SURF, a.px), 2);
    if (s.t <= 0) a.q.shift();
    return;
  }
  if (s.k === 'mine') {
    s.t -= dt; a.ph += dt * 6; const o = a.tg;
    if (o && rnd() < dt * 8) particles(o.x, o.y, o.o.c, 1, 18);
    if (s.t > 0) return;
    a.q.shift();
    // Filon pris entre-temps (ver, taupe) : elle revient au nid et en cherche un autre.
    if (!o || o.tk) { a.tg = null; a.q.length = 0; a.q.push({ k: 'p', pts: [[a.px, a.py], [NEST[a.tn].X, NEST[a.tn].Y]], to: a.tn }); return; }
    if (o && !o.tk) { o.tk = 1; o.rv = 1; carve(o.x, o.y, o.r + 1.2); a.c = { o: o.o, v: o.v }; foundOre(o); G.st.maxDepth = Math.max(G.st.maxDepth, o.y - SURF); }
    a.tg = null;
    return;
  }
  if (s.k === 'drop') {
    if (!a.c) { a.q.shift(); return; }
    if (G.col.stock.length >= stockCap()) { a.ph += dt; return; } // réserve pleine : elle attend
    G.col.stock.push(a.c); a.c = null; a.q.shift(); G.st.trips++; G.rec.push(G.T); G.col.mined++;
    G.rings.push({ x: HILL_STOCK, y: surfAt(HILL_STOCK) - 2, t0: G.T, d: 0.5, r: 8, col: [255, 210, 150] });
  }
}

/* ---------- Reine et couvain ---------- */
export const queenPrice = () => (G.col.q ? (G.col.q >= QUEEN.max ? null : QUEEN.up(G.col.q)) : QUEEN.cost);
export function buyQueen() {
  const p = queenPrice(); if (p == null || !dug(ROYAL) || G.money < p) return false;
  G.money -= p; G.col.q = (G.col.q || 0) + 1; if (G.col.q === 1) G.col.qt = 6; G.emit('queen', G.col.q); return true;
}
function brood(dt) {
  const c = G.col;
  if (c.q && dug(ROYAL) && dug(NURSERY)) {
    const room = G.ants.length + c.eg.length < popCap() && c.eg.length < 6 + c.q * 2;
    if (room) { c.qt -= dt; if (c.qt <= 0) { c.qt = QUEEN.lay(c.q); c.eg.push(0); c.laid++; G.emit('egg'); } }
  }
  if (!c.eg.length) return;
  const k = (0.2 + 0.55 * Math.min(nurses(), 8)) / HATCH;
  for (let i = c.eg.length - 1; i >= 0; i--) {
    c.eg[i] += dt * k;
    if (c.eg[i] >= 1) { c.eg.splice(i, 1); hatch(); }
  }
}
function hatch() {
  const n = NEST[NURSERY], i = G.ants.length;
  const a = newAnt(i); a.ug = true; a.at = NURSERY; a.px = n.X; a.py = n.Y + n.room.ry * 0.5; a.ang = 0; a.r = G.col.def || 'por';
  G.ants.push(a); G.col.born++;
  G.rings.push({ x: a.px, y: a.py, t0: G.T, d: 0.8, r: 10, col: [255, 230, 200] });
  G.emit('hatch', a);
}
export const newAnt = (i) => ({ i, x: ANT_X + 8, dir: 1, st: 'idle', hole: -1, it: null, ph: rnd() * 6, t: i * 0.45, off: (rnd() - 0.5) * 5, boost: 0, q: [], ug: false, at: -1, px: 0, py: 0, ang: 0 });

/* ---------- Tick ---------- */
export function colTick(dt) {
  if (!G.hill) return;
  carveTo(G.col.p);
  const st = antSt(), bio = (G.buf.bio > 0 ? SHOP.bio.k : 1) * spdMult();
  for (const a of G.ants) {
    if (!a.q) a.q = [];
    if (a.boost > 0 && (a.r || 'por') !== 'por') a.boost -= dt;
    if ((a.r || 'por') === 'por' && !a.q.length && !a.ug) continue; // porteuse en surface : game.js
    if (a.t > 0) { a.t -= dt; continue; }
    if (a.tg && a.tg.tk && a.q.length && a.q[0].k === 'p' && !a.q[0].cv && a.q.some((s) => s.k === 'mine')) { a.tg = null; a.q.length = 0; } // filon perdu avant de partir vers lui
    if (!a.q.length) brain(a);
    run(a, dt, st.spd * bio * (a.boost > 0 ? 1.6 : 1));
  }
  brood(dt);
  // Champignonnière : la récolte des jardinières est vendue toutes les 6 s.
  G.col.mush = (G.col.mush || 0) + mushRate() * dt;
  if ((mushT += dt) >= 6) { mushT = 0; const v = Math.floor(G.col.mush); if (v >= 1) { G.col.mush -= v; G.col.mtot = (G.col.mtot || 0) + v; const n = NEST[CHAMP]; earnP(v, n.X, n.Y - n.room.ry - 8, '#c8f08a', 'Champignons'); } }
}
let mushT = 0;
// Après chargement : recreuse le nid et les galeries des mineuses.
export function colLoad() {
  carved = 0; carveTo(G.col.p);
  for (const b of G.col.bx) carveSeg(b[0], b[1], b[2], b[3], 0, 1, 2.2);
}
export const colReset = () => { carved = 0; };
export const colStockPos = () => HILL_STOCK;
export const roleOf = (a) => a.r || 'por';
