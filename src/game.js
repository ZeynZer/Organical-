// État et logique : vers, tas de brut, escargots, fonderie, vente, améliorations, sauvegarde.
import { W, SURF, HOLES, HOPPER_X, FX, ORES, WORM, SNAIL, FORGE, COST, PILE_MAX } from './config.js';
import { surfAt, world, carve, nearOres, layerCol } from './world.js';
import { TAU, clamp, rnd, angD, rgba, lite } from './util.js';
import { N, SP } from './worm.js';

export const TR = 5.2;      // rayon de galerie
const RIDX = 17;             // index du trou dans le chemin de repos

export const G = {
  money: 0, T: 0, wormLvl: 1, snailLvl: 1, forgeLvl: 1, labSeen: false, sold: 0,
  worms: [], snails: [], piles: HOLES.map(() => []), res: HOLES.map(() => 0),
  forge: { queue: [], cur: null, prog: 0, stock: [], autoT: 0, smoke: 0 },
  parts: [], fly: [], pops: [], coins: [], slime: [], puffs: [], taps: [],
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
function restPath(hx) { const p = P(); for (let k = 0; k <= 16; k++) { const x = hx - 66 + k * 4; pp(p, x, surfAt(x) - 3.4 - Math.sin((k / 16) * Math.PI) * 2.4); } pp(p, hx, surfAt(hx) + 3); return p; }
export function wormPts(w) { const Q = []; for (let i = 0; i < N; i++) Q.push(pat(w.path, w.s - i * SP)); return Q; }
export function pilePos(h, k) { const col = k % 4, row = Math.floor(k / 4), x = HOLES[h] + 9 + col * 4.6 + row * 2.3; return [x, surfAt(x) - 3 - row * 3.8]; }

/* ---------- Vers ---------- */
export function addWorm() {
  const i = G.worms.length, hx = HOLES[i];
  const w = { i, hx, st: 'rest', path: restPath(hx), rl: 0, s: 0, pe: 0, a: 0, wd: 0, dir: 1, carry: null, wait: 0.6, ph: 0, trips: 0, tun: [], lc: null, cr: 0, blk: false, inf: 0, wake: 0 };
  w.rl = plen(w.path); w.s = w.rl; G.worms.push(w);
  const sy = surfAt(hx); carve(hx, sy + 2, 4.2); carve(hx, sy + 6, TR);
  return w;
}
export function sendWorm(w) { if (w.st !== 'rest') return false; startTrip(w); return true; }
function startTrip(w) {
  const p = restPath(w.hx); let a = Math.PI / 2;
  if (w.tun.length && rnd() < 0.72) {
    const t = w.tun[Math.floor(rnd() * w.tun.length)], cut = plen(t) * (0.35 + rnd() * 0.6);
    let k = 1; for (; k < t.x.length && t.s[k] <= cut; k++) pp(p, t.x[k], t.y[k]);
    if (k > 2) a = Math.atan2(t.y[k - 1] - t.y[k - 2], t.x[k - 1] - t.x[k - 2]) + (rnd() - 0.5) * 1.3;
  }
  w.path = p; w.pe = plen(p); w.s = w.rl; w.a = a; w.st = 'down'; w.wd = 0; w.dir = rnd() < 0.5 ? -1 : 1; w.lc = null; w.wake = G.T;
}
function goUp(w) {
  const p = w.path;
  if (plen(p) > w.pe + 4) {
    const t = P(); let lx = -99, ly = -99;
    for (let k = RIDX; k < p.x.length; k++) if (k === p.x.length - 1 || Math.hypot(p.x[k] - lx, p.y[k] - ly) >= 3) { pp(t, p.x[k], p.y[k]); lx = p.x[k]; ly = p.y[k]; }
    w.tun.push(t);
  }
  for (const o of world.ores) if (o.cl === w.i && !o.tk) o.cl = -1;
  w.st = 'up';
}
function updWorm(w, dt) {
  const st = WORM(G.wormLvl); w.blk = false;
  if (w.st === 'rest') { w.ph += dt * 1.1; if (st.auto && (w.wait -= dt) <= 0) startTrip(w); return; }
  if (w.st === 'down') {
    if (w.s < w.pe - 0.01) { const v = st.run * dt; w.s = Math.min(w.pe, w.s + v); w.ph += v * 0.32; return; }
    const p = w.path, n = p.x.length, hx = p.x[n - 1], hy = p.y[n - 1], d = hy - surfAt(hx), dug = plen(p) - w.rl;
    if (dug >= st.len) { goUp(w); return; }
    let tg = null, bd = st.sense;
    nearOres(hx, hy, st.sense, (o) => { if (o.tk || (o.cl >= 0 && o.cl !== w.i)) return; const q = Math.hypot(o.x - hx, o.y - hy) - o.r; if (q < bd && o.y - surfAt(o.x) < st.dep + o.r) { bd = q; tg = o; } });
    let want;
    if (dug < 14) want = Math.PI / 2;
    else if (tg) { want = Math.atan2(tg.y - hy, tg.x - hx); tg.cl = w.i; }
    else {
      w.wd = clamp(w.wd + (rnd() - 0.5) * dt * 6, -1.1, 1.1);
      want = (d < st.dep * 0.72 ? Math.PI / 2 - w.dir * 0.55 : w.dir > 0 ? 0.1 : Math.PI - 0.1) + w.wd;
      if (d > st.dep - 8) want = w.dir > 0 ? -0.35 : Math.PI + 0.35;
      if (d < 16) want = Math.PI / 2;
      if (hx < 16) { w.dir = 1; want = 0.25; } if (hx > W - 16) { w.dir = -1; want = Math.PI - 0.25; }
    }
    w.a += clamp(angD(want, w.a), -2.6 * dt, 2.6 * dt);
    const stp = st.dig * dt; let nx = clamp(hx + Math.cos(w.a) * stp, 6, W - 6), ny = hy + Math.sin(w.a) * stp; const sa = surfAt(nx); ny = clamp(ny, sa + 8, sa + st.dep);
    pp(p, nx, ny); w.s = plen(p); w.ph += stp * 0.32;
    if (!w.lc || Math.hypot(nx - w.lc[0], ny - w.lc[1]) > 0.8) { carve(nx, ny, TR); w.lc = [nx, ny]; }
    nearOres(nx, ny, st.sense * 0.9 + 6, (o) => { if (!o.rv && !o.tk) { o.rv = 1; o.rt = G.T; } });
    if ((w.cr -= dt) <= 0) { w.cr = 0.05; const col = layerCol(d, nx); G.parts.push({ x: nx + (rnd() - 0.5) * 4, y: ny + (rnd() - 0.5) * 4, vx: (rnd() - 0.5) * 14, vy: -rnd() * 6, l: 0.55, ml: 0.55, col: lite(col, 0.15), s: 0.5 + rnd() * 0.8, g: 50 }); }
    if (tg && Math.hypot(tg.x - nx, tg.y - ny) < tg.r + 3.5) {
      tg.tk = 1; tg.rv = 1; w.carry = tg; carve(tg.x, tg.y, tg.r + 1.2);
      for (let i = 0; i < 12; i++) { const a = rnd() * TAU, v = 10 + rnd() * 24; G.parts.push({ x: tg.x, y: tg.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 0.6, ml: 0.6, col: lite(tg.o.c, 0.5), s: 0.7 + rnd() * 0.7, g: 0, sp: 1 }); }
      goUp(w);
    }
    return;
  }
  if (w.st === 'up') {
    const v = st.run * dt * (w.carry ? 0.9 : 1); w.s -= v; w.ph -= v * 0.32;
    if (w.s <= w.rl) { w.s = w.rl; w.st = 'deliver'; const sy = surfAt(w.hx); for (let i = 0; i < 7; i++) G.parts.push({ x: w.hx + (rnd() - 0.5) * 6, y: sy, vx: (rnd() - 0.5) * 22, vy: -10 - rnd() * 14, l: 0.5, ml: 0.5, col: [92, 62, 40], s: 0.6 + rnd() * 0.7, g: 70 }); }
    return;
  }
  if (w.st === 'deliver') {
    w.ph += dt;
    if (!w.carry) { w.st = 'rest'; w.wait = 0.5; return; }
    const pile = G.piles[w.i];
    if (pile.length + w.inf >= PILE_MAX) { w.blk = true; return; }
    const it = { o: w.carry.o, v: w.carry.v }, [px, py] = pilePos(w.i, pile.length + w.inf);
    w.inf++; w.carry = null; w.trips++;
    G.fly.push({ x0: w.hx + 1, y0: surfAt(w.hx) - 1, x1: px, y1: py, t0: G.T, d: 0.42, it, kind: 'raw', r: 3.4, h: 12, cb: () => { w.inf--; pile.push(it); dust(px, py + 3, 4); } });
    w.st = 'rest'; w.wait = 0.8;
  }
}
function dust(x, y, n) { for (let i = 0; i < n; i++) G.parts.push({ x: x + (rnd() - 0.5) * 3, y, vx: (rnd() - 0.5) * 16, vy: -4 - rnd() * 8, l: 0.4, ml: 0.4, col: [120, 90, 64], s: 0.5 + rnd() * 0.5, g: 40 }); }

/* ---------- Escargots ---------- */
export function addSnail() { const i = G.snails.length, home = HOPPER_X - 30 - i * 28; G.snails.push({ i, x: home + 40, home, dir: -1, st: 'idle', hole: -1, res: 0, load: [], t: 0, ph: rnd() * 6, lt: 0 }); }
function updSnail(s, dt) {
  const st = SNAIL(G.snailLvl);
  const move = (tx) => {
    const d = tx - s.x; if (Math.abs(d) < 0.4) { s.x = tx; return true; }
    s.dir = Math.sign(d); const v = st.spd * dt; s.x += clamp(d, -v, v); s.ph += v * 0.55;
    if (Math.abs(s.x - s.lt) > 1.5) { s.lt = s.x; G.slime.push({ x: s.x - s.dir * 14, y: surfAt(s.x) + 0.2, t: G.T }); }
    return false;
  };
  if (s.st === 'idle') {
    s.ph += dt * 0.35;
    let best = -1, bv = -1e9;
    G.piles.forEach((p, i) => { const av = p.length - G.res[i]; if (av > 0) { const v = av * 100 - Math.abs(HOLES[i] + 38 - s.x); if (v > bv) { bv = v; best = i; } } });
    if (best >= 0) { s.res = Math.min(st.cap, G.piles[best].length - G.res[best]); G.res[best] += s.res; s.hole = best; s.st = 'go'; }
    else if (!move(s.home)) { /* retour au poste */ } else s.dir = 1;
  } else if (s.st === 'go') { if (move(HOLES[s.hole] + 38)) { s.dir = -1; s.st = 'load'; s.t = 0.3; } }
  else if (s.st === 'load') {
    s.ph += dt * 0.6;
    if ((s.t -= dt) <= 0) {
      const p = G.piles[s.hole];
      if (s.res > 0 && p.length) {
        const k = p.length - 1, it = p.pop(), [px, py] = pilePos(s.hole, k); s.res--; G.res[s.hole]--;
        G.fly.push({ x0: px, y0: py, x1: s.x + 3, y1: surfAt(s.x) - 24, t0: G.T, d: 0.38, it, kind: 'raw', r: 3.1, h: 10, cb: () => s.load.push(it) });
        s.t = 0.42;
      } else { G.res[s.hole] -= s.res; s.res = 0; s.st = 'back'; }
    }
  } else if (s.st === 'back') { if (move(HOPPER_X - 30)) { s.dir = 1; s.st = 'unload'; s.t = 0.25; } }
  else if (s.st === 'unload') {
    s.ph += dt * 0.6;
    if ((s.t -= dt) <= 0) {
      if (s.load.length) { const it = s.load.pop(); G.forge.pend = (G.forge.pend || 0) + 1; G.fly.push({ x0: s.x - 3, y0: surfAt(s.x) - 24, x1: FX - 40, y1: surfAt(FX) - 30, t0: G.T, d: 0.42, it, kind: 'raw', r: 3, h: 14, cb: () => { G.forge.pend--; G.forge.queue.push(it); } }); s.t = 0.32; }
      else if (!G.fly.some((f) => f.it && s.load.includes(f.it))) s.st = 'idle';
    }
  }
}

/* ---------- Fonderie et vente ---------- */
function updForge(dt) {
  const f = G.forge, fs = FORGE(G.forgeLvl);
  if (!f.cur && f.queue.length) { f.cur = f.queue.shift(); f.prog = 0; }
  if (f.cur) {
    f.prog += dt / fs.t;
    if (f.prog >= 1) {
      const it = f.cur; f.cur = null;
      G.fly.push({ x0: FX, y0: surfAt(FX) - 6, x1: FX + 20.5 + (f.stock.length % 5) * 4.6, y1: surfAt(FX) - 7.2 - Math.floor(f.stock.length / 5) * 3.2, t0: G.T, d: 0.35, it, kind: 'ref', r: 2.3, h: 6, cb: () => f.stock.push(it) });
      for (let i = 0; i < 14; i++) { const a = -Math.PI / 2 + (rnd() - 0.5) * 2.2, v = 18 + rnd() * 30; G.parts.push({ x: FX, y: surfAt(FX) - 6, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 0.7, ml: 0.7, col: [255, 170 + rnd() * 60, 70], s: 0.5 + rnd() * 0.6, g: 60, sp: 1 }); }
    }
  }
  f.smoke -= dt;
  if (f.smoke <= 0) { f.smoke = f.cur ? 0.18 : 0.55; G.puffs.push({ x: FX + 12.5 + (rnd() - 0.5) * 3, y: surfAt(FX) - 81, vx: 3 + rnd() * 3, vy: -9 - rnd() * 5, r: 2.5 + rnd(), l: 0, ml: 3.5 + rnd() * 1.5, a: f.cur ? 0.55 : 0.32 }); }
  if (fs.auto && f.stock.length) { f.autoT += dt; if (f.autoT > 1.4) { sell(); f.autoT = 0; } }
}
export const stockValue = () => G.forge.stock.reduce((s, it) => s + it.o.v, 0);
export function sell() {
  const f = G.forge; if (!f.stock.length) return 0;
  const v = stockValue(); G.money += v; G.sold += v;
  const n = Math.min(14, 3 + f.stock.length);
  for (let i = 0; i < n; i++) G.coins.push({ x: FX + 29 + (rnd() - 0.5) * 12, y: surfAt(FX) - 10, t0: G.T + i * 0.045, d: 0.75 + rnd() * 0.2, sx: (rnd() - 0.5) * 70, sy: -40 - rnd() * 50 });
  G.pops.push({ x: FX + 10, y: surfAt(FX) - 92, txt: '+' + fmtShort(v), t0: G.T, big: 1 });
  f.stock = []; return v;
}
let fmtShort = (v) => v + ' €';
export function setFmt(f) { fmtShort = f; }

/* ---------- Améliorations ---------- */
export function price(kind) {
  switch (kind) {
    case 'worm': return COST.worm(G.wormLvl);
    case 'snail': return COST.snail(G.snailLvl);
    case 'forge': return COST.forge(G.forgeLvl);
    case 'wormPop': return G.worms.length < HOLES.length ? COST.wormPop[G.worms.length] : null;
    case 'snailPop': return G.snails.length < 3 ? COST.snailPop[G.snails.length] : null;
  }
  return null;
}
export function buy(kind) {
  const p = price(kind); if (p == null || G.money < p) return false;
  G.money -= p;
  if (kind === 'worm') G.wormLvl++; else if (kind === 'snail') G.snailLvl++; else if (kind === 'forge') G.forgeLvl++;
  else if (kind === 'wormPop') addWorm(); else if (kind === 'snailPop') addSnail();
  save(); return true;
}

/* ---------- Boucle ---------- */
export function update(dt) {
  G.T += dt;
  for (const w of G.worms) updWorm(w, dt);
  for (const s of G.snails) updSnail(s, dt);
  updForge(dt);
  for (let i = G.fly.length - 1; i >= 0; i--) if (G.T - G.fly[i].t0 >= G.fly[i].d) { const f = G.fly.splice(i, 1)[0]; f.cb && f.cb(); }
  for (let i = G.parts.length - 1; i >= 0; i--) { const p = G.parts[i]; p.l -= dt; if (p.l <= 0) { G.parts.splice(i, 1); continue; } p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.96; }
  for (let i = G.puffs.length - 1; i >= 0; i--) { const p = G.puffs[i]; p.l += dt; if (p.l >= p.ml) { G.puffs.splice(i, 1); continue; } p.x += p.vx * dt; p.y += p.vy * dt; p.vx += 1.5 * dt; p.vy *= 0.995; }
  for (let i = G.pops.length - 1; i >= 0; i--) if (G.T - G.pops[i].t0 > 1.4) G.pops.splice(i, 1);
  for (let i = G.coins.length - 1; i >= 0; i--) if (G.T - G.coins[i].t0 > G.coins[i].d) G.coins.splice(i, 1);
  for (let i = G.taps.length - 1; i >= 0; i--) if (G.T - G.taps[i].t0 > 0.5) G.taps.splice(i, 1);
  while (G.slime.length && G.T - G.slime[0].t > 9) G.slime.shift();
}

/* ---------- Sauvegarde ---------- */
const KEY = 'organical-v1';
const oi = (it) => [ORES.indexOf(it.o), it.v];
const io = (a) => ({ o: ORES[a[0]] || ORES[0], v: a[1] | 0 });
export function save() {
  try {
    const f = G.forge;
    localStorage.setItem(KEY, JSON.stringify({
      m: G.money, wl: G.wormLvl, sl: G.snailLvl, fl: G.forgeLvl, ls: G.labSeen, sold: G.sold, sn: G.snails.length,
      w: G.worms.map((w) => ({ n: w.trips, t: w.tun.map((p) => { const a = []; for (let k = 0; k < p.x.length; k++) a.push(Math.round(p.x[k] * 10) / 10, Math.round(p.y[k] * 10) / 10); return a; }) })),
      pl: G.piles.map((p) => p.map(oi)), fq: [...(f.cur ? [f.cur] : []), ...f.queue].map(oi), fs: f.stock.map(oi),
      sload: G.snails.map((s) => s.load.map(oi)),
      tk: world.ores.reduce((a, o, i) => (o.tk && a.push(i), a), []), rv: world.ores.reduce((a, o, i) => (o.rv && !o.tk && a.push(i), a), []),
    }));
  } catch (e) { /* stockage indisponible */ }
}
export function load() {
  let d = null;
  try { if (location.hash === '#reset') { localStorage.removeItem(KEY); history.replaceState(null, '', location.pathname + location.search); } d = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { d = null; }
  if (!d) { addWorm(); addSnail(); return false; }
  G.money = d.m || 0; G.wormLvl = d.wl || 1; G.snailLvl = d.sl || 1; G.forgeLvl = d.fl || 1; G.labSeen = !!d.ls; G.sold = d.sold || 0;
  (d.tk || []).forEach((i) => { const o = world.ores[i]; if (o) { o.tk = 1; o.rv = 1; } });
  (d.rv || []).forEach((i) => { const o = world.ores[i]; if (o) o.rv = 1; });
  const ws = d.w && d.w.length ? d.w : [{ n: 0, t: [] }];
  ws.forEach((sw) => {
    const w = addWorm(); w.trips = sw.n || 0;
    for (const a of sw.t || []) {
      const p = P();
      for (let k = 0; k < a.length; k += 2) {
        pp(p, a[k], a[k + 1]);
        if (k) { const x0 = a[k - 2], y0 = a[k - 1], L = Math.hypot(a[k] - x0, a[k + 1] - y0), n = Math.ceil(L / 1.5); for (let j = 1; j <= n; j++) carve(x0 + ((a[k] - x0) * j) / n, y0 + ((a[k + 1] - y0) * j) / n, TR); }
      }
      w.tun.push(p);
    }
  });
  for (let i = 0; i < Math.max(1, d.sn || 1); i++) addSnail();
  (d.pl || []).forEach((p, i) => { if (G.piles[i]) G.piles[i] = p.map(io); });
  (d.sload || []).forEach((l, i) => { if (G.snails[i]) G.forge.queue.push(...l.map(io)); });
  G.forge.queue.push(...(d.fq || []).map(io)); G.forge.stock = (d.fs || []).map(io);
  return true;
}
