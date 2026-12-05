// Démarrage, caméra verticale, entrées, boucle à 60 images par seconde.
import { W, SURF, H, LAB_X, FX } from './config.js';
import { clamp, fmt } from './util.js';
import { surfAt, genWorld } from './world.js';
import { setK } from './sprites.js';
import { bakeBuildings } from './buildings.js';
import { G, update, load, save, sendWorm, sell, pat, setFmt } from './game.js';
import { V, render } from './render.js';
import { initLab, openLab, isOpen, tickLab } from './lab.js';

const cv = document.getElementById('cv'), mv = document.getElementById('mv'), pillEl = document.querySelector('.money'), fpsEl = document.getElementById('fps');
V.c = cv.getContext('2d', { alpha: false });
setFmt(fmt);
let camV = 0, camT = null, dragging = false;

const clampCam = (v) => clamp(v, SURF - V.viewH * 0.42, H - V.viewH + 10);
function resize() {
  V.cssW = innerWidth; V.cssH = innerHeight; V.dpr = Math.min(devicePixelRatio || 1, 2);
  cv.width = Math.round(V.cssW * V.dpr); cv.height = Math.round(V.cssH * V.dpr);
  V.sc = Math.min(V.cssW / W, V.cssH / 560); V.offX = (V.cssW - W * V.sc) / 2; V.viewH = V.cssH / V.sc;
  setK(V.sc * V.dpr); bakeBuildings(Math.max(1, Math.round(V.sc * V.dpr * 4) / 4));
  const r = document.querySelector('.coin').getBoundingClientRect(); V.hud.x = r.left + r.width / 2; V.hud.y = r.top + r.height / 2;
  V.camY = clampCam(V.camY);
}

/* ---------- Entrées ---------- */
function tap(px, py) {
  for (const m of V.marks) if (px >= m.x && px <= m.x + m.w && py >= m.y && py <= m.y + m.h) { camT = clampCam(pat(m.w2.path, m.w2.s)[1] - V.viewH * 0.45); camV = 0; return; }
  const wx = (px - V.offX) / V.sc, wy = py / V.sc + V.camY;
  G.taps.push({ x: px, y: py, t0: G.T });
  for (const w of G.worms) { const b = surfAt(w.hx); if (w.st === 'rest' && wx > w.hx - 74 && wx < w.hx + 16 && wy > b - 30 && wy < b + 16) { sendWorm(w); buzz(8); return; } }
  const bl = surfAt(LAB_X); if (Math.abs(wx - LAB_X) < 46 && wy > bl - 82 && wy < bl + 8) { openLab(); buzz(6); return; }
  const bf = surfAt(FX); if (wx > FX - 58 && wx < FX + 44 && wy > bf - 96 && wy < bf + 8) {
    if (sell()) { buzz([10, 30, 10]); pillEl.classList.remove('bump'); void pillEl.offsetWidth; pillEl.classList.add('bump'); }
    else G.pops.push({ x: FX, y: bf - 92, txt: G.forge.cur || G.forge.queue.length ? 'Fonte en cours' : 'Rien à vendre', t0: G.T });
    return;
  }
}
function buzz(p) { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { /* non pris en charge */ } }
let pid = null, sy0 = 0, ly = 0, lt = 0, moved = false;
cv.addEventListener('pointerdown', (e) => { pid = e.pointerId; cv.setPointerCapture(pid); dragging = true; moved = false; sy0 = ly = e.clientY; lt = performance.now(); camV = 0; camT = null; });
cv.addEventListener('pointermove', (e) => {
  if (e.pointerId !== pid) return;
  const dy = e.clientY - ly, now = performance.now(); if (Math.abs(e.clientY - sy0) > 7) moved = true;
  V.camY = clampCam(V.camY - dy / V.sc); const dt = Math.max(1, now - lt) / 1000; camV = camV * 0.6 + (-dy / V.sc / dt) * 0.4; ly = e.clientY; lt = now;
});
const end = (e) => { if (e.pointerId !== pid) return; pid = null; dragging = false; if (!moved) { camV = 0; tap(e.clientX, e.clientY); } else if (performance.now() - lt > 90) camV = 0; };
cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
cv.addEventListener('wheel', (e) => { e.preventDefault(); camT = null; camV = 0; V.camY = clampCam(V.camY + e.deltaY / V.sc); }, { passive: false });
addEventListener('keydown', (e) => { if (isOpen()) return; if (e.key === 'ArrowDown' || e.key === 'ArrowUp') camT = clampCam((camT ?? V.camY) + (e.key === 'ArrowDown' ? 140 : -140)); });
addEventListener('resize', resize);

/* ---------- Boucle ---------- */
let last = performance.now(), shown = -1, fpsN = 0, fpsT = 0, disp = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (camT !== null) { V.camY += (camT - V.camY) * Math.min(1, dt * 7); if (Math.abs(camT - V.camY) < 0.5) camT = null; }
  else if (!dragging) { V.camY += camV * dt; camV *= Math.exp(-3.2 * dt); if (Math.abs(camV) < 1) camV = 0; }
  const cc = clampCam(V.camY); if (cc !== V.camY) { V.camY = cc; camV = 0; }
  update(dt);
  if (isOpen()) tickLab(G.T); else render();
  disp += (G.money - disp) * Math.min(1, dt * 7); if (Math.abs(G.money - disp) < 0.5) disp = G.money;
  const d = Math.floor(disp); if (d !== shown) { shown = d; mv.textContent = fmt(d); }
  if (fpsEl) { fpsN++; fpsT += dt; if (fpsT >= 0.5) { fpsEl.textContent = Math.round(fpsN / fpsT) + ' fps'; fpsN = 0; fpsT = 0; } }
  requestAnimationFrame(frame);
}

/* ---------- Démarrage ---------- */
resize();
genWorld(clamp(V.sc * V.dpr, 1, 2.2));
load();
initLab(() => {});
V.camY = V.cam0 = clampCam(SURF - V.viewH * 0.4);
if (location.hash === '#fps' && fpsEl) fpsEl.hidden = false;
setInterval(save, 5000); addEventListener('visibilitychange', () => { if (document.hidden) save(); }); addEventListener('pagehide', save);
document.fonts && document.fonts.ready.then(() => bakeBuildings(Math.max(1, Math.round(V.sc * V.dpr * 4) / 4)));
window.__organical = { G, V };
requestAnimationFrame(frame);
