// Démarrage, caméra verticale, zoom d'entrée dans le labo, ciel, sons, boucle à 60 images par seconde.
import { DS, NEON, W, SURF, H, LAB_X, FX, LAB_UG, ORES, ANT_X, BIOMES, tierOf, EVENTS, RARITY, CORE_VIS, ZONE } from './config.js';
import { initZones, openZones, tickZones, warpIn, zonesOpen } from './zones.js';
import { clamp, fmt, fm } from './util.js';
import { surfAt, genWorld } from './world.js';
import { setK } from './sprites.js';
import { bakeBuildings } from './buildings.js';
import { G, update, load, save, sendWorm, boostWorm, boostSnail, boostAnts, sell, pat, wormPts, setFmt, grantOffline, SHOP, diggers, KEY, ADMIN, adminGive, adminAll, adminSkipGoal, tapEvent, adminAdn, adminEvent, mutTxt, adminCore } from './game.js';
import { V, render } from './render.js';
import { createSky, sunState } from './sky.js';
import { loadArt, onArt, art } from './art.js';
import { initSoilArt } from './ambiance.js';
import { initAudio, sfx, ambient } from './audio.js';
import { initLab, openLab, closeLab, isOpen, tickLab, setTab } from './lab.js';
import { initTuto, tickTuto, noteDrag, restartTuto } from './tuto.js';
import { initHud, hudFrame, setNav, toast, gain, buzz, onClaimCoins, onReset, openColony, openEco } from './hud.js';
import { GX, NICHES, galOre as GAL_ORE } from './eco.js';

const $ = (s) => document.querySelector(s);
const top = $('header.top'), toastsEl = $('#toasts'), cv = $('#cv'), skyCv = $('#sky'), fpsEl = $('#fps'), fx = $('#zfx'), stats = $('.stats'), nav = $('#nav');
V.c = cv.getContext('2d');
V.ui = true;
setFmt(fmt);
const sky = /nosky/.test(location.search) ? null : createSky(skyCv); // sans WebGL, le canvas garde son dégradé CSS
// Illustrations peintes : chargées en fond, chacune remplace son dessin en code dès qu'elle est prête.
onArt((k, e) => { if (k === 'ciel' && NEON && sky) sky.setImage(e.im); });
if (!/noart/.test(location.search)) loadArt();
let camV = 0, camT = null, dragging = false, speed = 1;
// Loupe : rester appuyé zoome sur la zone (le doigt la promène tant qu'il reste posé), le zoom reste après
// le relâchement ; on s'y déplace en glissant, on y touche normalement, et un nouvel appui long dézoome.
const HZ = { k: 0, dir: 0, fx: 0, fy: 0, ax: 0, ay: 0, hold: false, timer: 0, M: 2.6 };
const zoomed = () => HZ.k > 0 || HZ.dir !== 0;
let hudY = 0; // décalage du HUD du haut : il reste au-dessus de la surface et défile avec le terrain

// Le haut de l'écran est occupé par le HUD, le bas par la navigation : la caméra en tient compte.
// En bas, on voit le noyau terrestre sous la dernière couche.
const clampCam = (v) => clamp(v, SURF - V.viewH * 0.62, H + CORE_VIS - V.viewH + (V.insB || 0) / V.sc);
function layout() {
  const g = $('#goal'), gb = g.hidden ? stats.getBoundingClientRect() : g.getBoundingClientRect(), nb = nav.getBoundingClientRect();
  V.hudH = top.offsetHeight; V.insT0 = gb.bottom + hudY; V.insT = Math.max(0, V.insT0 - hudY); V.insB = V.cssH - nb.top;
  document.documentElement.style.setProperty('--labT', Math.round(stats.getBoundingClientRect().bottom + hudY + 10) + 'px');
  document.documentElement.style.setProperty('--labB', Math.round(V.cssH - nb.top + 8) + 'px');
  const r = $('.sc.cr .ic').getBoundingClientRect(); V.hud.x = r.left + r.width / 2; V.hud.y = r.top + r.height / 2;
}
// Position de repos : la surface juste sous le HUD, avec le dôme entier visible.
// Nuit cosmique : la surface remonte vers le milieu de l'écran (montagnes au-dessus, galeries en dessous).
const restCam = () => SURF - (NEON ? Math.max(V.insT0 + 150 * V.sc, V.cssH * 0.44) : V.insT0 + Math.max(110 * V.sc, (V.cssH - V.insT0 - V.insB) * 0.3)) / V.sc;
function resize() {
  V.cssW = innerWidth; V.cssH = innerHeight; V.dpr = Math.min(devicePixelRatio || 1, 2);
  cv.width = Math.round(V.cssW * V.dpr); cv.height = Math.round(V.cssH * V.dpr);
  V.sc = Math.min(V.cssW / W, V.cssH / 560); V.offX = (V.cssW - W * V.sc) / 2; V.viewH = V.cssH / V.sc;
  setK(V.sc * V.dpr); bakeBuildings(V.sc * V.dpr);
  if (sky) sky.resize(V.cssW, V.cssH, V.dpr);
  layout();
  V.camY = clampCam(V.camY);
}

/* ---------- Zoom d'entrée dans le labo ---------- */
// k va de 0 (vue normale) à 1 (au cœur du dôme). Interpolation géométrique de l'échelle,
// point focal glissé vers le centre de l'écran : la caméra plonge sans jamais déraper.
const Z = { k: 0, dir: 0, D: 0.9, tab: 'org' };
const eio = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
function zoomView() {
  const e = eio(Z.k), F = [LAB_X + 2, surfAt(LAB_X) - 34], zs = V.sc * Math.pow(Math.max(2.6, V.cssH / V.sc / 150), e);
  const fs0 = [V.offX + F[0] * V.sc, (F[1] - V.camY) * V.sc], fs1 = [V.cssW / 2, V.cssH * 0.5];
  const fsx = fs0[0] + (fs1[0] - fs0[0]) * e, fsy = fs0[1] + (fs1[1] - fs0[1]) * e;
  return { sc: zs, offX: fsx - F[0] * zs, camY: F[1] - fsy / zs, viewH: V.cssH / zs, e };
}
// Le point visé F glisse de sa place dans la vue normale vers l'ancre A (là où le doigt l'a désigné).
function holdView() {
  const e = eio(HZ.k), sc = V.sc * (1 + (HZ.M - 1) * e);
  const s0x = V.offX + HZ.fx * V.sc, s0y = (HZ.fy - V.camY) * V.sc, ax = s0x + (HZ.ax - s0x) * e, ay = s0y + (HZ.ay - s0y) * e;
  return { sc, offX: ax - HZ.fx * sc, camY: HZ.fy - ay / sc, viewH: V.cssH / sc, e: 0 };
}
function zoomIn(px, py) { HZ.fx = (px - V.offX) / V.sc; HZ.fy = py / V.sc + V.camY; HZ.ax = px; HZ.ay = py; HZ.dir = 1; HZ.hold = true; camV = 0; camT = null; buzz(12); sfx.whoosh(true); }
function zoomOut() { if (!zoomed()) return; HZ.hold = false; HZ.dir = -1; V.camY = clampCam(HZ.fy - HZ.ay / V.sc); camT = null; camV = 0; buzz(10); sfx.whoosh(false); }
// Garde la vue zoomée à l'intérieur du terrain.
function clampZoom() {
  const sc = V.sc * HZ.M, L = -V.offX / V.sc, Rr = (V.cssW - V.offX) / V.sc;
  HZ.fx = clamp(HZ.fx, L + HZ.ax / sc, Math.max(L + HZ.ax / sc, Rr - (V.cssW - HZ.ax) / sc));
  HZ.fy = clamp(HZ.fy, SURF - V.viewH * 0.62 + HZ.ay / sc, H + 10 - (V.cssH - HZ.ay) / sc);
}
function enterLab(tab) {
  Z.tab = tab; setNav(tab);
  if (isOpen()) { setTab(tab); return; }
  if (Z.dir > 0) return;
  if (zoomed()) { V.camY = clampCam(HZ.fy - HZ.ay / V.sc); HZ.dir = 0; HZ.k = 0; HZ.hold = false; }
  camT = null; camV = 0; Z.dir = 1; sfx.whoosh(true); buzz(8);
  document.body.classList.add('zooming');
}
function leaveLab() { setNav('home'); Z.dir = -1; Z.k = Math.min(Z.k, 1); sfx.whoosh(false); document.body.classList.remove('inlab'); document.body.classList.add('zooming'); }
function nav2(t) {
  if (t === 'lab') t = 'org';
  if (t === 'home') { if (zoomed() && !isOpen()) { zoomOut(); return; } if (isOpen()) closeLab(); else if (Z.dir > 0) leaveLab(); else camT = clampCam(restCam()); return; }
  enterLab(t);
}

/* ---------- Entrées ---------- */
function tap(px, py) {
  for (const m of V.marks) if (px >= m.x && px <= m.x + m.w && py >= m.y && py <= m.y + m.h) { camT = clampCam((m.w2.ev ? m.w2.y : pat(m.w2.path, m.w2.s)[1]) - V.viewH * 0.5); camV = 0; sfx.tap(); return; }
  if (py < V.insT || py > V.cssH - V.insB) return;
  const wx = (px - V.offX) / V.sc, wy = py / V.sc + V.camY, tol = 14 / Math.min(1.4, V.sc);
  G.taps.push({ x: px, y: py, t0: G.T });
  if (tapEvent(wx, wy)) { buzz(8); return; }
  // Noyau terrestre : ouvre l'objectif de zone (percée, voyage).
  if (wy > H - 4) { buzz(10); openZones(); return; }
  // Ver au repos : l'envoyer. Ver en route : le stimuler.
  for (const w of G.worms) { const b = surfAt(w.hx); if (w.st === 'rest' && Math.abs(wx - w.hx) < 10 && wy > b - 18 && wy < b + 14) { if (sendWorm(w)) buzz(8); return; } }
  let best = null, bd = tol;
  for (const w of diggers()) { if (w.st === 'rest') continue; for (const q of wormPts(w)) { const d = Math.hypot(q[0] - wx, q[1] - wy); if (d < bd) { bd = d; best = () => boostWorm(w); } } }
  for (const s of G.snails) { const d = Math.hypot(s.x - wx, surfAt(s.x) - 9 - wy); if (d < bd + 6) { bd = d - 6; best = () => boostSnail(s); } }
  if (G.hill) { const d = Math.hypot(ANT_X - wx, surfAt(ANT_X) - 5 - wy); if (d < bd + 10) { bd = d - 10; best = () => boostAnts(); } }
  // Fourmi touchée (en surface ou dans le nid) : ouvre la colonie avec elle sélectionnée. Prioritaire sur la fourmilière.
  if (G.hill) { let ab = null, ad = Math.max(7, tol * 0.8); for (const a of G.ants) { const ax = a.ug ? a.px : a.x, ay = a.ug ? a.py : surfAt(a.x) - 1.5, d = Math.hypot(ax - wx, ay - wy); if (d < ad) { ad = d; ab = a; } } if (ab) { buzz(8); sfx.tap(); openColony(ab.i); return; } }
  if (best) { best(); buzz(6); return; }
  // Galerie de la raffinerie (puits du bord droit) : ouvre le panneau Galerie et revenus.
  if (wx > GX - 13 && wy > surfAt(GX) + 4 && wy < SURF + NICHES[NICHES.length - 1].d + 14) { buzz(8); sfx.tap(); openEco(); return; }
  const bl = surfAt(LAB_X);
  if ((Math.abs(wx - LAB_X) < 58 * DS && wy > bl - (NEON && art('dome') ? 118 : 96) * DS && wy < bl + 6) || (wx > LAB_UG.x0 && wx < LAB_UG.x1 && wy > bl && wy < bl + LAB_UG.d)) { if (wy > bl + 4) camT = clampCam(restCam()); enterLab('org'); return; }
  const bf = surfAt(FX);
  if (wx > FX - 42 && wx < FX + 44 && wy > bf - 110 && wy < bf + 8) {
    if (sell()) buzz([10, 30, 10]);
    else { sfx.nope(); G.pops.push({ x: FX, y: bf - 104, txt: G.forge.cur || G.forge.queue.length ? 'Raffinage en cours' : 'Rien à vendre', t0: G.T, col: '#bfefff' }); }
  }
}
let pid = null, src = null, lx = 0, sx0 = 0, sy0 = 0, ly = 0, lt = 0, moved = false;
const busy = () => Z.dir || isOpen() || zonesOpen();
const goalEl = $('#goal');
const down = (e) => {
  initAudio(); if (busy() || pid !== null) return;
  pid = e.pointerId; src = e.currentTarget; try { src.setPointerCapture(pid); } catch (x) { /* déjà relâché */ }
  dragging = true; moved = false; sx0 = lx = e.clientX; sy0 = ly = e.clientY; lt = performance.now(); camV = 0; camT = null;
  clearTimeout(HZ.timer);
  if (src === cv) HZ.timer = setTimeout(() => { if (pid === null || moved || busy()) return; moved = true; if (HZ.k > 0 && HZ.dir >= 0) zoomOut(); else zoomIn(lx, ly); }, 420);
};
cv.addEventListener('pointerdown', down); goalEl.addEventListener('pointerdown', down);
const mv = (e) => {
  if (e.pointerId !== pid) return;
  const dx = e.clientX - lx, dy = e.clientY - ly, now = performance.now();
  lx = e.clientX;
  if (HZ.hold) { HZ.fx = (e.clientX - V.offX) / V.sc; HZ.fy = e.clientY / V.sc + V.camY; HZ.ax = e.clientX; HZ.ay = e.clientY; ly = e.clientY; return; }
  if (!moved && Math.hypot(e.clientX - sx0, e.clientY - sy0) > 7) { moved = true; clearTimeout(HZ.timer); noteDrag(); }
  if (!moved) return;
  if (HZ.k > 0 && HZ.dir >= 0) { const sc = V.sc * HZ.M; HZ.fx -= dx / sc; HZ.fy -= dy / sc; clampZoom(); ly = e.clientY; return; }
  V.camY = clampCam(V.camY - dy / V.sc); const dt = Math.max(1, now - lt) / 1000; camV = camV * 0.6 + (-dy / V.sc / dt) * 0.4; ly = e.clientY; lt = now;
};
cv.addEventListener('pointermove', mv); goalEl.addEventListener('pointermove', mv);
const end = (e) => {
  if (e.pointerId !== pid) return; pid = null; dragging = false; clearTimeout(HZ.timer);
  const fromGoal = src === goalEl; src = null;
  if (HZ.hold) { HZ.hold = false; clampZoom(); camV = 0; return; }
  if (fromGoal) { if (moved) goalEl.dataset.drag = String(Date.now()); else delete goalEl.dataset.drag; if (!moved || performance.now() - lt > 90) camV = 0; return; }
  if (moved) { if (performance.now() - lt > 90 || HZ.k > 0) camV = 0; return; }
  camV = 0;
  if (HZ.k > 0) { if (HZ.dir < 0) return; const b = { sc: V.sc, offX: V.offX, camY: V.camY, viewH: V.viewH }; Object.assign(V, holdView()); tap(e.clientX, e.clientY); Object.assign(V, b); return; }
  tap(e.clientX, e.clientY);
};
for (const el of [cv, goalEl]) { el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); }
cv.addEventListener('wheel', (e) => {
  e.preventDefault(); if (busy()) return; camT = null; camV = 0;
  if (HZ.k > 0 && HZ.dir >= 0) { HZ.fy += e.deltaY / (V.sc * HZ.M); clampZoom(); return; }
  V.camY = clampCam(V.camY + e.deltaY / V.sc);
}, { passive: false });
addEventListener('keydown', (e) => { if (busy() || zoomed()) return; if (e.key === 'ArrowDown' || e.key === 'ArrowUp') camT = clampCam((camT ?? V.camY) + (e.key === 'ArrowDown' ? 140 : -140)); });
addEventListener('resize', resize);
addEventListener('pointerdown', () => initAudio(), { capture: true });

/* ---------- Événements du jeu : sons, vibrations, notifications ---------- */
const swatch = (o) => `<i class="sw" style="--c:rgb(${o.c.join(',')})"></i>`;
G.emit = (ev, a) => {
  switch (ev) {
    case 'send': sfx.send(); break;
    case 'boost': sfx.boost(); break;
    case 'dig': sfx.dig(); break;
    case 'find': sfx.find(); break;
    case 'discover': { const t = tierOf(a); sfx.discover(t); buzz(t === 2 ? [20, 40, 20, 40, 80] : t ? [15, 40, 30] : [10, 40, 10]); } toast((L) => (L.length === 1
      ? `${swatch(L[0])}<div><b>Nouveau minerai : ${L[0].n}</b><span>${fmt(L[0].v)} l'unité une fois raffiné · carte ajoutée</span></div>`
      : `${swatch(L[L.length - 1])}<div><b>${L.length} nouveaux minerais</b><span>${L.map((o) => o.n).join(', ')} · cartes ajoutées</span></div>`), 'disc', a); break;
    case 'biome': sfx.biome(); buzz([30, 60, 30]); { const nw = ORES.filter((o) => o.d >= a.d && o.d < (BIOMES[BIOMES.indexOf(a) + 1] || { d: 1e9 }).d).map((o) => o.n);
      toast(`<svg class="i" style="color:rgb(${a.c.join(',')});width:24px;height:24px"><use href="#i-depth"/></svg><div><b>Nouveau biome : ${a.n}</b><span>${fm(a.d)} · ${a.t}${nw.length ? ' Nouveaux minerais : ' + nw.join(', ') + '.' : ''}</span></div>`); } break;
    case 'drop': sfx.drop(); break;
    case 'load': sfx.load(); break;
    case 'forge': sfx.forge(); break;
    case 'sell': sfx.sell(a); gain(G.log[G.log.length - 1].v); break;
    case 'coin': sfx.coin(); break;
    case 'claim': sfx.claim(); break;
    case 'evolve': sfx.evolve(); break;
    case 'fusion': sfx.discover(a.mu ? a.mu.r : 0); buzz([20, 40, 20, 40, 60]); if (!isOpen()) toast(`<svg class="i" style="color:#bfff9a;width:24px;height:24px"><use href="#i-dna"/></svg><div><b>Nouvelle espèce : ${a.n}</b><span>${a.mu ? `Mutation ${RARITY[a.mu.r].n.toLowerCase()} : ${mutTxt(a.mu)}` : 'Elle a rejoint la colonie et creuse déjà.'}</span></div>`); break;
    case 'reseq': sfx.discover(a.r); buzz(a.r >= 2 ? [20, 40, 60] : [12, 30, 12]); break;
    case 'event': sfx.event(); buzz([10, 50, 10]); toast((L) => { const e = L[L.length - 1], E = EVENTS[e.k]; return `<svg class="i" style="color:rgb(${(e.k === 'bloc' ? e.o.c : E.c).join(',')});width:24px;height:24px"><use href="#${E.ic}"/></svg><div><b>${E.n}${e.k === 'bloc' ? ' · ' + e.o.n : ''}</b><span>${fm(e.y - surfAt(e.x))} · ${E.d}</span></div>`; }, 'ev', a); break;
    case 'evdone': sfx.claim(); buzz([20, 40, 20]); toast((L) => { const r = L[L.length - 1], E = EVENTS[r.e.k]; return `<svg class="i" style="color:rgb(${E.c.join(',')});width:24px;height:24px"><use href="#i-check"/></svg><div><b>${E.n} : réussi</b><span>${r.txt}</span></div>`; }, 'evd', a); break;
    case 'evhit': sfx.hit(); break;
    case 'nest': if (a.room) { sfx.claim(); buzz([10, 30, 10]); toast(`<svg class="i" style="color:#ffc890;width:24px;height:24px"><use href="#i-depth"/></svg><div><b>Nouvelle salle : ${a.room.n}</b><span>${a.room.k === 'roy' ? 'Une reine peut s\'y installer et pondre.' : a.room.k === 'nur' ? 'Les nourrices y soigneront le couvain.' : a.room.k === 'gre' ? 'La réserve de la fourmilière s\'agrandit.' : `+${a.room.cap} places dans la colonie.`}</span></div>`); } break;
    case 'queen': sfx.evolve(); buzz([20, 40, 20, 40, 60]); toast(`<svg class="i" style="color:#ff96c8;width:24px;height:24px"><use href="#i-star"/></svg><div><b>${a === 1 ? 'La reine est installée' : 'Reine plus féconde'}</b><span>${a === 1 ? 'Elle pond dans la pouponnière : chaque œuf deviendra une ouvrière.' : 'Elle pond plus souvent.'}</span></div>`); break;
    case 'hatch': sfx.find(); break;
    case 'gal': sfx.evolve(); buzz([10, 30, 10]); toast(`<i class="sw" style="--c:rgb(${GAL_ORE().c.join(',')})"></i><div><b>${a <= 7 ? 'Filon de ' + GAL_ORE().n.toLowerCase() : 'Repousse plus rapide'}</b><span>${a <= 7 ? 'Les niches de la galerie se couvrent de ' + GAL_ORE().n.toLowerCase() + '.' : 'Les niches de la galerie repoussent plus vite.'}</span></div>`); break;
    case 'cmp': sfx.evolve(); if (a === 1) toast(`<svg class="i" style="color:#d9b48a;width:24px;height:24px"><use href="#i-leaf"/></svg><div><b>Composteur installé</b><span>L'engrais de vos creuseurs se vend tout seul.</span></div>`); break;
    case 'passive': sfx.coin(); break;
    case 'shop': sfx.evolve(); toast(`<svg class="i" style="color:var(--cy);width:24px;height:24px"><use href="#${a === 'bio' ? 'i-leaf' : 'i-bolt'}"/></svg><div><b>${SHOP[a].n} activé</b><span>${SHOP[a].d}</span></div>`); break;
  }
};
onClaimCoins((x, y) => { for (let i = 0; i < 12; i++) G.coins.push({ x: (x - V.offX) / V.sc, y: y / V.sc + V.camY, t0: G.T + i * 0.04, d: 0.55 + Math.random() * 0.2, sx: (Math.random() - 0.5) * 120, sy: 30 + Math.random() * 40 }); });
onReset(() => { try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } location.hash = 'reset'; location.reload(); });

/* ---------- Labo 3D ---------- */
// Chargé en différé après le démarrage (moteur 3D compris), puis préparé quand le navigateur est libre.
// Sans WebGL, ou avec ?no3d, le labo reste le panneau habituel.
let L3 = null;
// Le labo 3D est prévu dès le départ si WebGL répond : la navigation prend alors sa forme 3D (Terrain, Labo, Missions, Boutique, Réglages).
const can3d = !/[?&]no3d\b/.test(location.search) && (() => { try { const c = document.createElement('canvas'), g = c.getContext('webgl2') || c.getContext('webgl'); if (!g) return false; const x = g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); return true; } catch (e) { return false; } })();
const no3d = () => { document.body.classList.remove('nav3d'); setNav(isOpen() ? Z.tab : 'home', false); };
if (can3d) document.body.classList.add('nav3d');
if (can3d) setTimeout(() => {
  import('./lab3d.js').then((m) => {
    const go = () => { if (m.init({ onNav: (t) => { Z.tab = t; setNav(t); } })) { L3 = m; if (isOpen()) m.show(); } else no3d(); };
    (window.requestIdleCallback || ((f) => setTimeout(f, 200)))(go, { timeout: 2500 });
  }).catch(no3d);
}, 1800);

/* ---------- Boucle ---------- */
const PROF = { u: 0, s: 0, r: 0, h: 0, n: 0 }; // temps par partie (mesures, #fps)
let bootEl = document.getElementById('boot'), last = performance.now(), fpsN = 0, fpsT = 0, layT = 0;
let frameErr = 0;
// Une erreur ponctuelle ne fige jamais le jeu : elle est signalée une fois, la boucle continue.
function frame(now) {
  if (bootEl) { bootEl.classList.add('gone'); const b = bootEl; bootEl = null; setTimeout(() => b.remove(), 600); window.__booted && window.__booted(); warpIn(); }
  try { step(now); } catch (e) { if (frameErr++ < 3) console.error(e); }
  requestAnimationFrame(frame);
}
function step(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (camT !== null) { V.camY += (camT - V.camY) * Math.min(1, dt * 7); if (Math.abs(camT - V.camY) < 0.5) camT = null; }
  else if (!dragging) { V.camY += camV * dt; camV *= Math.exp(-3.2 * dt); if (Math.abs(camV) < 1) camV = 0; }
  const cc = clampCam(V.camY); if (cc !== V.camY) { V.camY = cc; camV = 0; }
  let t0 = performance.now(); for (let i = 0; i < speed; i++) update(dt); PROF.u += performance.now() - t0;
  if (HZ.dir) { HZ.k = clamp(HZ.k + HZ.dir * dt / (HZ.dir > 0 ? 0.32 : 0.26), 0, 1); if (HZ.dir < 0 && HZ.k <= 0) HZ.dir = 0; }
  V.ui = Z.k === 0 && !Z.dir && HZ.k < 0.02; if (!V.ui) V.marks = [];
  const S = sunState(G.T);
  ambient(dt, S.day, S.night);
  if (Z.dir) {
    Z.k = clamp(Z.k + (Z.dir * dt) / Z.D, 0, 1);
    if (Z.dir > 0 && Z.k >= 1) { Z.dir = 0; document.body.classList.remove('zooming'); document.body.classList.add('inlab'); openLab(Z.tab); if (L3 && L3.ready()) L3.show(); sfx.glass(); }
    if (Z.dir < 0 && Z.k <= 0) { Z.dir = 0; document.body.classList.remove('zooming'); }
  }
  if (L3) L3.frame(dt);
  if (isOpen() && !Z.dir) { tickLab(G.T); tickTuto(dt, false); } else {
    // Vue effective (zoomée ou non) pour le ciel et la scène.
    const base = { sc: V.sc, offX: V.offX, camY: V.camY, viewH: V.viewH }, zv = Z.k > 0 ? zoomView() : HZ.k > 0 ? holdView() : null;
    if (zv) Object.assign(V, zv);
    const horW = SURF - 40 + (V.camY - V.cam0) * 0.5, horY = (horW - V.camY) * V.sc, surfY = (SURF - V.camY) * V.sc;
    const sp = (p) => { const e = -Math.cos(p * Math.PI * 2) * 0.85 + 0.28, u = (p - 0.196) / 0.608; return [V.cssW * (0.06 + 0.88 * u), horY - e * Math.max(120, horY) * 0.78, e]; };
    const sun = sp(S.p), moon = sp((S.p + 0.5) % 1);
    V.sun = { ...S, sx: sun[0], sy: sun[1] };
    t0 = performance.now(); if (sky) { if (surfY > 0) { skyCv.style.visibility = ''; sky.draw(G.T, S.e, horY, sun, moon, V.camY * 0.004, (SURF - 40 - V.cam0) * base.sc); } else skyCv.style.visibility = 'hidden'; }
    V.labHot = !G.labSeen && G.st.sales > 0 && !Z.dir;
    PROF.s += performance.now() - t0; t0 = performance.now(); render(); PROF.r += performance.now() - t0;
    if (zv) fx.style.opacity = (zv.e * 0.95).toFixed(3); else if (fx.style.opacity !== '0') fx.style.opacity = '0';
    // Le tutoriel vise les objets dans la vue affichée (loupe comprise).
    tickTuto(dt, Z.dir !== 0 || Z.k > 0 || HZ.dir < 0);
    if (zv) Object.assign(V, base);
  }
  // HUD du haut : posé au-dessus de la surface, il défile avec le terrain (et revient pour le labo).
  {
    const lab = Z.k > 0 || Z.dir !== 0 || isOpen(), tgt = lab ? 0 : clamp((V.camY - V.cam0) * V.sc, 0, (V.hudH || 0) + 12);
    hudY = lab ? hudY + (tgt - hudY) * Math.min(1, dt * 10) : tgt; if (hudY < 0.3) hudY = 0;
    const t = hudY ? `translateY(${(-hudY).toFixed(1)}px)` : ''; if (top.style.transform !== t) top.style.transform = t;
    V.insT = Math.max(0, (V.insT0 || 0) - hudY); toastsEl.style.top = Math.round(Math.max(V.insT, 0) + 8) + 'px';
  }
  camButtons(dt); tickZones(dt, G.T);
  t0 = performance.now(); hudFrame(dt); PROF.h += performance.now() - t0; PROF.n++;
  if ((layT -= dt) <= 0) { layT = 0.5; layout(); }
  if (fpsEl && !fpsEl.hidden) { fpsN++; fpsT += dt; if (fpsT >= 0.5) { fpsEl.textContent = Math.round(fpsN / fpsT) + ' fps'; fpsN = 0; fpsT = 0; } }
}

/* ---------- Raccourcis de caméra ---------- */
// « Surface » quand on est sous terre ; « Plus profond » vers l'organisme actif le plus bas, s'il est hors de l'écran.
const camB = $('#camB'), cSurf = $('#cSurf'), cDeep = $('#cDeep'), cDeepL = cDeep.querySelector('small');
let deepW = null, camBT = 0, cbKey = '';
const go = (wy) => { camT = clampCam(wy); camV = 0; sfx.whoosh(wy > V.camY); buzz(8); };
cSurf.addEventListener('click', () => go(restCam()));
cDeep.addEventListener('click', () => { if (deepW) go(pat(deepW.path, deepW.s)[1] - ((V.insT || 0) + (V.cssH - (V.insT || 0) - (V.insB || 0)) * 0.5) / V.sc); });
function camButtons(dt) {
  if ((camBT -= dt) > 0) return; camBT = 0.2;
  const free = !isOpen() && !Z.dir && Z.k === 0 && HZ.k < 0.02;
  let dy = -1; deepW = null;
  for (const w of diggers()) { if (w.st === 'rest') continue; const y = pat(w.path, w.s)[1]; if (y > dy) { dy = y; deepW = w; } }
  // Bande réellement visible : entre le HUD du haut et la navigation.
  const vt = V.camY + (V.insT || 0) / V.sc, vb = V.camY + (V.cssH - (V.insB || 0)) / V.sc, vis = deepW && (dy < vt + 10 || dy > vb - 20);
  const surf = free && SURF < vt - 30, deep = free && !!vis;
  const k = `${surf}${deep}${deep && dy < vt + 10}${deep ? fm(dy - surfAt(pat(deepW.path, deepW.s)[0])) : ''}${Math.round(V.insB)}`;
  if (k === cbKey) return; cbKey = k;
  cSurf.classList.toggle('on', surf); cDeep.classList.toggle('on', deep);
  cDeep.classList.toggle('above', !!(deep && dy < vt + 10));
  if (deep) cDeepL.textContent = fm(Math.max(0, dy - surfAt(pat(deepW.path, deepW.s)[0])));
  camB.style.bottom = Math.round((V.insB || 90) + 14) + 'px';
}

/* ---------- Démarrage ---------- */
const band = () => V.cssH - (V.insT || 0) - (V.insB || 0);
initHud({
  onNav: nav2,
  admin: ADMIN ? {
    give: adminGive, all: adminAll, skip: adminSkipGoal, adn: adminAdn, event: (k) => { const e = adminEvent(k); if (e) { if (isOpen()) closeLab(); camT = clampCam(e.y - (V.insT + band() * 0.5) / V.sc); camV = 0; } return e; }, tuto: () => { restartTuto(); if (isOpen()) closeLab(); camT = clampCam(restCam()); },
    speed: (v) => { if (v != null) speed = v; return speed; },
    core: () => { adminCore(); goCore(); }, zones: () => openZones(),
  } : null,
});
// Descend jusqu'au noyau (après la percée, la caméra reste dessus pour l'onde de choc).
function goCore() { if (isOpen()) closeLab(); camT = clampCam(H + CORE_VIS); camV = 0; sfx.whoosh(true); }
initZones({ goCore });
initTuto({
  camTo: (wy) => { camT = clampCam(wy - (V.insT + band() * 0.5) / V.sc); camV = 0; },
  follow: (wy) => { const y = (wy - V.camY) * V.sc, t = V.insT + band() * 0.3, b = V.insT + band() * 0.7; if (y < t || y > b) { camT = clampCam(wy - (V.insT + band() * 0.5) / V.sc); camV = 0; } },
});
if (ADMIN) document.body.classList.add('admin');
if (NEON) document.body.classList.add('neon');
resize();
genWorld(clamp(V.sc * V.dpr, 1, 2.2));
let off = 0;
// Sauvegarde illisible : en mode admin on la met de côté et on repart proprement ; sinon le garde-fou de démarrage propose de réparer.
// Une seule tentative par session : si le chargement échoue encore, le garde-fou s'affiche au lieu de recharger en boucle.
try { off = load(); try { sessionStorage.removeItem('zl-fix'); } catch (e2) { /* ignore */ } } catch (e) {
  let tried = true; try { tried = !!sessionStorage.getItem('zl-fix'); } catch (e2) { /* ignore */ }
  if (!ADMIN || tried) throw e;
  try { sessionStorage.setItem('zl-fix', '1'); localStorage.setItem(KEY + '-secours-' + Date.now(), localStorage.getItem(KEY) || ''); localStorage.removeItem(KEY); } catch (e2) { /* ignore */ }
  location.reload(); throw e;
}
initSoilArt();
initLab(() => leaveLab());
hudFrame(0);
layout();
V.camY = V.cam0 = clampCam(restCam());
V.sun = sunState(G.T);
if (location.hash === '#fps' && fpsEl) fpsEl.hidden = false;
if (off > 0) {
  const m = $('#away'); $('#awayV').textContent = '+' + fmt(off); m.hidden = false; requestAnimationFrame(() => m.classList.add('in'));
  $('#awayOk').addEventListener('click', () => { initAudio(); grantOffline(off); sfx.claim(); gain(off); m.classList.remove('in'); setTimeout(() => (m.hidden = true), 400); }, { once: true });
}
setInterval(save, 5000); addEventListener('visibilitychange', () => { if (document.hidden) save(); }); addEventListener('pagehide', save);
document.fonts && document.fonts.ready.then(() => { bakeBuildings(V.sc * V.dpr); layout(); setNav('home', false); });
window.__organical = { G, V, Z, HZ, ORES, PROF };
requestAnimationFrame(frame);
// Appli installée : le service worker recharge toujours la dernière version de la page (voir sw.js).
if ('serviceWorker' in navigator && (location.protocol === 'https:' || /[?&]sw\b/.test(location.search))) addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => {}); });
