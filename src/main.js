// Démarrage, caméra verticale, zoom d'entrée dans le labo, ciel, sons, HUD, boucle à 60 images par seconde.
import { W, SURF, H, LAB_X, FX, LAB_UG, ORES } from './config.js';
import { clamp, fmt } from './util.js';
import { surfAt, genWorld } from './world.js';
import { setK } from './sprites.js';
import { bakeBuildings } from './buildings.js';
import { G, update, load, save, sendWorm, boostWorm, boostSnail, sell, pat, wormPts, setFmt, rate, claimGoal, grantOffline } from './game.js';
import { goalState } from './goals.js';
import { V, render } from './render.js';
import { createSky, sunState } from './sky.js';
import { initAudio, sfx, ambient, setMuted, isMuted } from './audio.js';
import { initLab, openLab, closeLab, isOpen, tickLab } from './lab.js';

const $ = (s) => document.querySelector(s);
const cv = $('#cv'), skyCv = $('#sky'), mv = $('#mv'), rv = $('#rv'), money = $('.money'), fpsEl = $('#fps'), fx = $('#zfx');
const goalEl = $('#goal'), goalT = $('#goal .gt'), goalB = $('#goal .gb i'), goalR = $('#goal .gr'), toasts = $('#toasts'), sndBtn = $('#snd');
V.c = cv.getContext('2d');
V.ui = true;
setFmt(fmt);
const sky = /nosky/.test(location.search) ? null : createSky(skyCv);
// Sans WebGL, le canvas garde son dégradé CSS.
let camV = 0, camT = null, dragging = false;

const clampCam = (v) => clamp(v, SURF - V.viewH * 0.42, H - V.viewH + 10);
function resize() {
  V.cssW = innerWidth; V.cssH = innerHeight; V.dpr = Math.min(devicePixelRatio || 1, 2);
  cv.width = Math.round(V.cssW * V.dpr); cv.height = Math.round(V.cssH * V.dpr);
  V.sc = Math.min(V.cssW / W, V.cssH / 560); V.offX = (V.cssW - W * V.sc) / 2; V.viewH = V.cssH / V.sc;
  setK(V.sc * V.dpr); bakeBuildings(V.sc * V.dpr);
  if (sky) sky.resize(V.cssW, V.cssH, V.dpr);
  const r = $('.coin').getBoundingClientRect(); V.hud.x = r.left + r.width / 2; V.hud.y = r.top + r.height / 2;
  V.camY = clampCam(V.camY);
}
const buzz = (p) => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { /* non pris en charge */ } };
const bump = () => { money.classList.remove('bump'); void money.offsetWidth; money.classList.add('bump'); };

/* ---------- Zoom d'entrée dans le labo ---------- */
// k va de 0 (vue normale) à 1 (au cœur du dôme). Interpolation géométrique de l'échelle,
// point focal glissé vers le centre de l'écran : la caméra plonge sans jamais déraper.
const Z = { k: 0, dir: 0, D: 0.95 };
const eio = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
function zoomView() {
  const e = eio(Z.k), F = [LAB_X + 2, surfAt(LAB_X) - 34], zs = V.sc * Math.pow(Math.max(2.6, V.cssH / V.sc / 150), e);
  const fs0 = [V.offX + F[0] * V.sc, (F[1] - V.camY) * V.sc], fs1 = [V.cssW / 2, V.cssH * 0.47];
  const fsx = fs0[0] + (fs1[0] - fs0[0]) * e, fsy = fs0[1] + (fs1[1] - fs0[1]) * e;
  return { sc: zs, offX: fsx - F[0] * zs, camY: F[1] - fsy / zs, viewH: V.cssH / zs, e };
}
function enterLab() {
  if (Z.dir || isOpen()) return;
  camT = null; camV = 0; Z.dir = 1; V.ui = false; sfx.whoosh(true); buzz(8);
  document.body.classList.add('zooming');
}
function leaveLab() { Z.dir = -1; Z.k = 1; sfx.whoosh(false); document.body.classList.remove('inlab'); document.body.classList.add('zooming'); }

/* ---------- Entrées ---------- */
function tap(px, py) {
  for (const m of V.marks) if (px >= m.x && px <= m.x + m.w && py >= m.y && py <= m.y + m.h) { camT = clampCam(pat(m.w2.path, m.w2.s)[1] - V.viewH * 0.45); camV = 0; sfx.tap(); return; }
  const wx = (px - V.offX) / V.sc, wy = py / V.sc + V.camY, tol = 14 / Math.min(1.4, V.sc);
  G.taps.push({ x: px, y: py, t0: G.T });
  // Ver au repos : l'envoyer. Ver en route : le stimuler.
  for (const w of G.worms) { const b = surfAt(w.hx); if (w.st === 'rest' && wx > w.hx - 74 && wx < w.hx + 16 && wy > b - 30 && wy < b + 16) { if (sendWorm(w)) buzz(8); return; } }
  let best = null, bd = tol;
  for (const w of G.worms) { if (w.st === 'rest') continue; for (const q of wormPts(w)) { const d = Math.hypot(q[0] - wx, q[1] - wy); if (d < bd) { bd = d; best = () => boostWorm(w); } } }
  for (const s of G.snails) { const d = Math.hypot(s.x - wx, surfAt(s.x) - 9 - wy); if (d < bd + 6) { bd = d - 6; best = () => boostSnail(s); } }
  if (best) { best(); buzz(6); return; }
  const bl = surfAt(LAB_X);
  if ((Math.abs(wx - LAB_X) < 58 && wy > bl - 96 && wy < bl + 6) || (wx > LAB_UG.x0 && wx < LAB_UG.x1 && wy > bl && wy < bl + LAB_UG.d)) { if (wy > bl + 4) { camT = clampCam(SURF - V.viewH * 0.4); } enterLab(); return; }
  const bf = surfAt(FX);
  if (wx > FX - 42 && wx < FX + 42 && wy > bf - 106 && wy < bf + 8) {
    if (sell()) { buzz([10, 30, 10]); }
    else { sfx.nope(); G.pops.push({ x: FX, y: bf - 100, txt: G.forge.cur || G.forge.queue.length ? 'Raffinage en cours' : 'Rien à vendre', t0: G.T, col: '#ffd9c2' }); }
  }
}
let pid = null, sy0 = 0, ly = 0, lt = 0, moved = false;
cv.addEventListener('pointerdown', (e) => { initAudio(); if (Z.dir || isOpen()) return; pid = e.pointerId; cv.setPointerCapture(pid); dragging = true; moved = false; sy0 = ly = e.clientY; lt = performance.now(); camV = 0; camT = null; });
cv.addEventListener('pointermove', (e) => {
  if (e.pointerId !== pid) return;
  const dy = e.clientY - ly, now = performance.now(); if (Math.abs(e.clientY - sy0) > 7) moved = true;
  V.camY = clampCam(V.camY - dy / V.sc); const dt = Math.max(1, now - lt) / 1000; camV = camV * 0.6 + (-dy / V.sc / dt) * 0.4; ly = e.clientY; lt = now;
});
const end = (e) => { if (e.pointerId !== pid) return; pid = null; dragging = false; if (!moved) { camV = 0; tap(e.clientX, e.clientY); } else if (performance.now() - lt > 90) camV = 0; };
cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
cv.addEventListener('wheel', (e) => { e.preventDefault(); if (Z.dir || isOpen()) return; camT = null; camV = 0; V.camY = clampCam(V.camY + e.deltaY / V.sc); }, { passive: false });
addEventListener('keydown', (e) => { if (isOpen() || Z.dir) return; if (e.key === 'ArrowDown' || e.key === 'ArrowUp') camT = clampCam((camT ?? V.camY) + (e.key === 'ArrowDown' ? 140 : -140)); });
addEventListener('resize', resize);
addEventListener('pointerdown', () => initAudio(), { capture: true });

/* ---------- HUD ---------- */
sndBtn.addEventListener('click', () => { initAudio(); setMuted(!isMuted()); sndBtn.classList.toggle('off', isMuted()); sndBtn.setAttribute('aria-pressed', String(isMuted())); });
sndBtn.classList.toggle('off', isMuted()); sndBtn.setAttribute('aria-pressed', String(isMuted()));
goalEl.addEventListener('click', () => { const r = claimGoal(); if (r) { buzz([8, 20, 8]); const b = goalEl.getBoundingClientRect(); for (let i = 0; i < 10; i++) G.coins.push({ x: (b.left + b.width / 2 - V.offX) / V.sc, y: (b.top + b.height / 2) / V.sc + V.camY, t0: G.T + i * 0.04, d: 0.6 + Math.random() * 0.2, sx: (Math.random() - 0.5) * 120, sy: 30 + Math.random() * 40 }); goalEl.classList.add('swap'); setTimeout(() => goalEl.classList.remove('swap'), 420); } else sfx.nope(); });
let gKey = '';
function hudGoal() {
  const g = goalState(G);
  if (!g) { goalEl.hidden = true; return; }
  const k = g.t + g.a + g.done;
  if (k === gKey) return; gKey = k;
  goalEl.hidden = false; goalEl.classList.toggle('done', g.done);
  goalT.textContent = g.t;
  goalB.style.transform = `scaleX(${g.b ? g.a / g.b : 0})`;
  goalR.textContent = g.done ? 'Récupérer +' + fmt(g.r) : (g.b > 1 ? `${g.b >= 1000 ? fmt(g.a).replace(' €', '') : g.a} / ${g.b >= 1000 ? fmt(g.b) : g.b}` : '+' + fmt(g.r));
}
function toast(html, cls = '') {
  const t = document.createElement('div'); t.className = 'toast ' + cls; t.innerHTML = html; toasts.appendChild(t);
  requestAnimationFrame(() => t.classList.add('in'));
  setTimeout(() => { t.classList.remove('in'); t.classList.add('out'); setTimeout(() => t.remove(), 500); }, 3400);
  while (toasts.children.length > 2) toasts.firstChild.remove();
}
const swatch = (o) => `<i class="sw" style="--c:rgb(${o.c.join(',')})"></i>`;
G.emit = (ev, a) => {
  switch (ev) {
    case 'send': sfx.send(); break;
    case 'boost': sfx.boost(); break;
    case 'dig': sfx.dig(); break;
    case 'find': sfx.find(); break;
    case 'discover': sfx.discover(); buzz([10, 40, 10]); toast(`${swatch(a)}<div><b>Nouveau minerai : ${a.n}</b><span>${fmt(a.v)} l'unité une fois raffiné</span></div>`, 'disc'); break;
    case 'drop': sfx.drop(); break;
    case 'load': sfx.load(); break;
    case 'forge': sfx.forge(); break;
    case 'sell': sfx.sell(a); bump(); break;
    case 'coin': sfx.coin(); break;
    case 'claim': sfx.claim(); bump(); break;
    case 'evolve': sfx.evolve(); break;
  }
};

/* ---------- Boucle ---------- */
let last = performance.now(), shown = -1, fpsN = 0, fpsT = 0, disp = 0, rateT = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (camT !== null) { V.camY += (camT - V.camY) * Math.min(1, dt * 7); if (Math.abs(camT - V.camY) < 0.5) camT = null; }
  else if (!dragging) { V.camY += camV * dt; camV *= Math.exp(-3.2 * dt); if (Math.abs(camV) < 1) camV = 0; }
  const cc = clampCam(V.camY); if (cc !== V.camY) { V.camY = cc; camV = 0; }
  update(dt);
  const S = sunState(G.T);
  ambient(dt, S.day, S.night);
  if (Z.dir) {
    Z.k = clamp(Z.k + (Z.dir * dt) / Z.D, 0, 1);
    if (Z.dir > 0 && Z.k >= 1) { Z.dir = 0; document.body.classList.remove('zooming'); document.body.classList.add('inlab'); openLab(); sfx.glass(); }
    if (Z.dir < 0 && Z.k <= 0) { Z.dir = 0; V.ui = true; document.body.classList.remove('zooming'); }
  }
  if (isOpen() && !Z.dir) tickLab(G.T);
  else {
    // Vue effective (zoomée ou non) pour le ciel et la scène.
    const base = { sc: V.sc, offX: V.offX, camY: V.camY, viewH: V.viewH }, zv = Z.k > 0 ? zoomView() : null;
    if (zv) Object.assign(V, zv);
    const horW = SURF - 40 + (V.camY - V.cam0) * 0.5, horY = (horW - V.camY) * V.sc, surfY = (SURF - V.camY) * V.sc;
    const sp = (p) => { const e = -Math.cos(p * Math.PI * 2) * 0.85 + 0.28, u = (p - 0.196) / 0.608; return [V.cssW * (0.06 + 0.88 * u), horY - e * Math.max(120, horY) * 0.78, e]; };
    const sun = sp(S.p), moon = sp((S.p + 0.5) % 1);
    V.sun = { ...S, sx: sun[0], sy: sun[1] };
    if (sky) { if (surfY > 0) { skyCv.style.visibility = ''; sky.draw(G.T, S.e, horY, sun, moon, V.camY * 0.004); } else skyCv.style.visibility = 'hidden'; }
    V.labHot = !G.labSeen && G.st.sales > 0 && !Z.dir;
    render();
    if (zv) { fx.style.opacity = (zv.e * 0.95).toFixed(3); Object.assign(V, base); } else if (fx.style.opacity !== '0') fx.style.opacity = '0';
  }
  disp += (G.money - disp) * Math.min(1, dt * 7); if (Math.abs(G.money - disp) < 0.5) disp = G.money;
  const d = Math.floor(disp); if (d !== shown) { shown = d; mv.textContent = fmt(d); }
  if ((rateT -= dt) <= 0) { rateT = 1; const r = rate(); rv.textContent = r > 0 ? fmt(r) + ' / min' : ''; rv.parentElement.classList.toggle('has', r > 0); hudGoal(); }
  if (fpsEl && !fpsEl.hidden) { fpsN++; fpsT += dt; if (fpsT >= 0.5) { fpsEl.textContent = Math.round(fpsN / fpsT) + ' fps'; fpsN = 0; fpsT = 0; } }
  requestAnimationFrame(frame);
}

/* ---------- Démarrage ---------- */
resize();
genWorld(clamp(V.sc * V.dpr, 1, 2.2));
const off = load();
initLab(() => leaveLab());
V.camY = V.cam0 = clampCam(SURF - V.viewH * 0.4);
V.sun = sunState(G.T);
if (location.hash === '#fps' && fpsEl) fpsEl.hidden = false;
if (off > 0) {
  const m = $('#away'); $('#awayV').textContent = '+' + fmt(off); m.hidden = false; requestAnimationFrame(() => m.classList.add('in'));
  $('#awayOk').addEventListener('click', () => { initAudio(); grantOffline(off); sfx.claim(); bump(); m.classList.remove('in'); setTimeout(() => (m.hidden = true), 400); }, { once: true });
}
hudGoal();
setInterval(save, 5000); addEventListener('visibilitychange', () => { if (document.hidden) save(); }); addEventListener('pagehide', save);
document.fonts && document.fonts.ready.then(() => bakeBuildings(V.sc * V.dpr));
window.__organical = { G, V, Z, ORES };
requestAnimationFrame(frame);
