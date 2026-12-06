// Zones : panneau « Carte des zones » (objectif de la zone, percée du noyau, cartes des zones), voyage animé entre zones.
// Chaque zone est une partie à part ; la suivante s'ouvre en perçant le noyau terrestre de la précédente.
import { ZONES, ZONE, NEXT_ZONE, CORE, CARRIER } from './config.js';
import { G, coreState, pierceCore, travel, meta } from './game.js';
import { TAU, fmt, fm, clamp, hash, lin, rgba } from './util.js';
import { drawSnailRaw, drawCrab } from './snail.js';
import { drawWorm, N } from './worm.js';
import { getK } from './sprites.js';
import { sfx, initAudio } from './audio.js';

const $ = (s, r = document) => r.querySelector(s);
let vibOn = true; try { vibOn = localStorage.getItem('zl-vib') !== '0'; } catch (e) { /* ignore */ }
const vib = (p) => { if (vibOn) try { navigator.vibrate && navigator.vibrate(p); } catch (e) { /* ignore */ } };
let el = null, open = false, cards = [], hook = {}, hold = { on: false, k: 0, tick: 0 }, focusK = null, pend = 0;

// Décors des aperçus : ciel, sol (couches), surface, transporteur.
const LOOK = {
  prairie: { sky: ['#5fb4ec', '#cfeaf6'], hill: '#6f9e5e', top: '#7cb35f', lay: ['#3a2818', '#5a3c26', '#7a4a2e', '#685a6a', '#3e4c5c', '#36292a'], sea: null },
  plage: { sky: ['#3fb2e0', '#d8f2f6'], hill: '#e3c48c', top: '#f0d6a0', lay: ['#cfa86c', '#a88054', '#926c4c', '#567074', '#345066', '#36292a'], sea: ['#6cd2e0', '#1e96b0'] },
};

export function initZones(o) {
  hook = o;
  el = document.createElement('div'); el.id = 'zones'; el.className = 'zn'; el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `<div class="znb gl" role="dialog" aria-label="Carte des zones">
    <div class="znh"><h2><svg class="i"><use href="#i-globe"/></svg>Zones</h2><button class="tb gl" type="button" data-x aria-label="Fermer"><svg class="i"><use href="#i-x"/></svg></button></div>
    <section class="zobj"></section>
    <div class="zcar" role="list">${ZONES.map((z, i) => `<article class="zc" role="listitem" data-k="${z.k}" style="--zc:${rgba(z.col, 1)}"><div class="zpv"><canvas></canvas><span class="zst"></span></div><div class="zi"><small>ZONE ${z.lvl}</small><h3>${z.n}</h3><p>${z.d}</p><div class="zch"><span><svg class="i"><use href="#i-gem"/></svg>Minerais ×${z.val}</span><span><svg class="i"><use href="#i-org"/></svg>${z.carrier.pl[0].toUpperCase() + z.carrier.pl.slice(1)}</span></div><button class="zgo" type="button"></button></div></article>`).join('')}</div>
    <div class="zdots">${ZONES.map(() => '<i></i>').join('')}</div>
  </div>`;
  document.body.appendChild(el);
  el.addEventListener('click', (e) => { if (e.target === el || e.target.closest('[data-x]')) close(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) close(); });
  cards = [...el.querySelectorAll('.zc')].map((n) => ({ n, z: ZONES.find((z) => z.k === n.dataset.k), cv: $('canvas', n), w: 0, h: 0 }));
  for (const c of cards) $('.zgo', c.n).addEventListener('click', (e) => go(c.z, e));
  const car = $('.zcar', el), dots = [...el.querySelectorAll('.zdots i')];
  car.addEventListener('scroll', () => { const i = Math.round(car.scrollLeft / Math.max(1, car.clientWidth * 0.86)); dots.forEach((d, k) => d.classList.toggle('on', k === i)); }, { passive: true });
  // Le compteur de profondeur mène aussi à l'objectif de zone.
  const dep = document.getElementById('depV'); const sc = dep && dep.closest('.sc');
  if (sc) { sc.setAttribute('role', 'button'); sc.tabIndex = 0; sc.setAttribute('aria-label', 'Zones et noyau terrestre'); sc.addEventListener('click', () => openZones()); sc.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') openZones(); }); }
  const zb = document.getElementById('bZone'); if (zb) { zb.querySelector('em').textContent = ZONE.lvl; zb.addEventListener('click', () => openZones()); }
}
export const zonesOpen = () => open;
export function openZones(fk = null) {
  initAudio(); sfx.glass(); open = true; focusK = fk; el.classList.add('open'); el.setAttribute('aria-hidden', 'false'); vib(8);
  objective(true); state();
  const car = $('.zcar', el), k = fk || ZONE.k, i = ZONES.findIndex((z) => z.k === k);
  requestAnimationFrame(() => { size(); car.scrollTo({ left: i * car.clientWidth * 0.86, behavior: fk ? 'smooth' : 'auto' }); });
  if (fk) { const c = cards.find((q) => q.z.k === fk); if (c) { c.n.classList.remove('new'); void c.n.offsetWidth; c.n.classList.add('new'); } }
}
function close() { if (!open) return; open = false; hold.on = false; el.classList.remove('open'); el.setAttribute('aria-hidden', 'true'); sfx.tap(); }
function size() { const d = Math.min(devicePixelRatio || 1, 2); for (const c of cards) { const r = c.cv.getBoundingClientRect(); c.w = r.width; c.h = r.height; c.cv.width = Math.round(r.width * d); c.cv.height = Math.round(r.height * d); c.d = d; } }

// Objectif de la zone : conditions de percée du noyau, appui long pour percer.
let oKey = '';
function objective(force) {
  const s = coreState(), box = $('.zobj', el), pc = (a, b) => clamp(a / b, 0, 1);
  const rq = (ok, ic, t, v, p) => `<div class="zr${ok ? ' ok' : ''}"><span class="zri"><svg class="i"><use href="#${ok ? 'i-check' : ic}"/></svg></span><div><b>${t}</b><span>${v}</span><i><em style="transform:scaleX(${p.toFixed(3)})"></em></i></div></div>`;
  const key = [s.done, s.depOk, s.ok, Math.floor(s.dep), Math.floor(G.money / Math.max(1, CORE.cost / 200))].join();
  if (!force && key === oKey) return; oKey = key;
  const nx = NEXT_ZONE;
  box.innerHTML = s.done
    ? `<div class="zot"><span class="zb">Zone ${ZONE.lvl} terminée</span><b>Noyau percé</b><p>${nx ? `Le vortex au fond de la carte mène à la zone ${nx.lvl} : ${nx.n}.` : 'La zone suivante arrive bientôt.'}</p></div><div class="zact"><button class="zsee" type="button"><svg class="i"><use href="#i-depth"/></svg>Voir le noyau</button>${nx ? `<button class="cta zgo2" type="button">Voyager : ${nx.n}</button>` : ''}</div>`
    : `<div class="zot"><span class="zb">Objectif de la zone ${ZONE.lvl}</span><b>Percer le noyau terrestre</b><p>${nx ? `Ouvre la route vers la zone ${nx.lvl} : ${nx.n}. Votre partie ici est conservée.` : 'La zone suivante arrive bientôt : préparez la percée.'}</p></div>
      ${rq(s.depOk, 'i-depth', `Atteindre ${fm(s.need)}`, `Record : ${fm(s.dep)}`, pc(s.dep, s.need))}
      ${rq(G.money >= s.cost, 'i-coin', 'Sonde thermique', `${fmt(Math.min(G.money, s.cost))} / ${fmt(s.cost)}`, pc(G.money, s.cost))}
      <div class="zact"><button class="zsee" type="button"><svg class="i"><use href="#i-depth"/></svg>Voir le noyau</button><button class="hold zpi" type="button"${s.ok && nx ? '' : ' disabled'}><i></i><span>${nx ? (s.ok ? 'Maintenir pour percer' : 'Conditions manquantes') : 'Bientôt'}</span></button></div>`;
  $('.zsee', box).addEventListener('click', () => { close(); hook.goCore && hook.goCore(); });
  const g2 = $('.zgo2', box); if (g2) g2.addEventListener('click', (e) => go(nx, e));
  const pb = $('.zpi', box);
  if (pb) {
    const on = (e) => { e.preventDefault(); if (pb.disabled) { sfx.nope(); return; } hold.on = true; hold.tick = 0; sfx.whoosh(true); };
    const off = () => { hold.on = false; };
    pb.addEventListener('pointerdown', on); for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) pb.addEventListener(ev, off);
    pb.addEventListener('contextmenu', (e) => e.preventDefault());
  }
}
// État des cartes : zone actuelle, débloquée, verrouillée.
function state() {
  const m = meta();
  for (const c of cards) {
    const z = c.z, here = z.k === ZONE.k, un = m.u.includes(z.k), prev = ZONES[ZONES.indexOf(z) - 1];
    c.n.classList.toggle('here', here); c.n.classList.toggle('lk', !un);
    $('.zst', c.n).innerHTML = here ? '<svg class="i"><use href="#i-check"/></svg>Vous êtes ici' : un ? 'Débloquée' : '<svg class="i"><use href="#i-lock"/></svg>Verrouillée';
    const b = $('.zgo', c.n); b.disabled = here || !un;
    b.innerHTML = here ? 'Zone actuelle' : un ? `<span>Voyager</span><svg class="i"><use href="#i-next"/></svg>` : `Percez le noyau : ${prev ? prev.n : ''}`;
    b.classList.toggle('cta', !here && un);
  }
}

// Boucle : jauge d'appui, aperçus animés, objectif à jour.
export function tickZones(dt, T) {
  if (pend && (pend -= dt) <= 0) { pend = 0; openZones(NEXT_ZONE && NEXT_ZONE.k); }
  if (!open) return;
  const pb = $('.zpi', el);
  if (hold.on) {
    hold.k = Math.min(1, hold.k + dt / 2.2);
    if ((hold.tick -= dt) <= 0) { hold.tick = 0.28 - hold.k * 0.2; vib(Math.round(8 + hold.k * 30)); sfx.dig(); }
    if (hold.k >= 1) { hold.on = false; hold.k = 0; pierce(); return; }
  } else hold.k = Math.max(0, hold.k - dt * 1.8);
  if (pb) { pb.querySelector('i').style.transform = `scaleX(${hold.k})`; el.classList.toggle('heat', hold.k > 0.02); el.style.setProperty('--heat', hold.k.toFixed(3)); }
  objective(false);
  for (const c of cards) if (c.w) preview(c, T);
}
function pierce() {
  if (!pierceCore()) { sfx.nope(); return; }
  sfx.rebirth(); vib([40, 60, 120, 60, 200]); close(); hook.goCore && hook.goCore(true);
  pend = 2.8; // la carte de la nouvelle zone s'ouvre après l'onde de choc
}

// Aperçu d'une zone : coupe animée (ciel, mer, surface, transporteur, couches, lueur du noyau).
function preview(c, T) {
  const g = c.cv.getContext('2d'), w = c.w, h = c.h, z = c.z, L = LOOK[z.k], lk = c.n.classList.contains('lk'), gy = h * 0.46;
  g.setTransform(c.d, 0, 0, c.d, 0, 0);
  g.fillStyle = lin(g, 0, 0, 0, gy, [[0, L.sky[0]], [1, L.sky[1]]]); g.fillRect(0, 0, w, gy);
  g.fillStyle = 'rgba(255,248,220,.95)'; g.beginPath(); g.arc(w * 0.8, h * 0.13, 9, 0, TAU); g.fill();
  g.fillStyle = 'rgba(255,244,200,.25)'; g.beginPath(); g.arc(w * 0.8, h * 0.13, 17, 0, TAU); g.fill();
  if (L.sea) {
    g.fillStyle = lin(g, 0, gy - 26, 0, gy, [[0, L.sea[0]], [1, L.sea[1]]]); g.fillRect(0, gy - 26, w, 26);
    g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1; for (let i = 0; i < 3; i++) { const u = (T * 0.15 + i / 3) % 1, y = gy - 24 + u * 20; g.globalAlpha = Math.sin(u * Math.PI); g.beginPath(); for (let x = 0; x <= w; x += 8) g.lineTo(x, y + Math.sin(x * 0.06 + T + i) * 1.2); g.stroke(); } g.globalAlpha = 1;
    // Palmier.
    g.strokeStyle = '#4a6a40'; g.lineWidth = 2.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(w * 0.16, gy); g.quadraticCurveTo(w * 0.15, gy - 26, w * 0.2, gy - 44); g.stroke();
    g.fillStyle = '#3f7a48'; for (let k = 0; k < 6; k++) { const a = -Math.PI / 2 + (k - 2.5) * 0.6 + Math.sin(T + k) * 0.05; g.beginPath(); g.ellipse(w * 0.2 + Math.cos(a) * 11, gy - 44 + Math.sin(a) * 6 + 4, 12, 3, a, 0, TAU); g.fill(); }
  } else {
    g.fillStyle = L.hill; g.beginPath(); g.moveTo(0, gy); for (let x = 0; x <= w; x += 6) g.lineTo(x, gy - 14 - Math.sin(x * 0.03 + 1) * 10 - Math.sin(x * 0.07) * 4); g.lineTo(w, gy); g.fill();
  }
  // Couches du sol et lueur du noyau.
  const lh = (h - gy) / L.lay.length;
  L.lay.forEach((col, i) => { g.fillStyle = col; g.fillRect(0, gy + i * lh, w, lh + 1); });
  g.fillStyle = 'rgba(0,0,0,.18)'; for (let i = 0; i < 70; i++) { g.beginPath(); g.arc(hash(i, 1) * w, gy + 6 + hash(i, 2) * (h - gy - 6), 0.6 + hash(i, 3) * 1.6, 0, TAU); g.fill(); }
  const cg = g.createRadialGradient(w / 2, h + 80, 60, w / 2, h + 80, 120); cg.addColorStop(0, 'rgba(255,220,120,1)'); cg.addColorStop(0.55, `rgba(255,120,40,${0.75 + 0.2 * Math.sin(T * 2)})`); cg.addColorStop(1, 'rgba(255,80,20,0)'); g.fillStyle = cg; g.fillRect(0, h - 50, w, 50);
  g.fillStyle = L.top; g.fillRect(0, gy - 2, w, 4);
  // Ver qui creuse et transporteur qui marche.
  const Q = []; for (let j = 0; j < N; j++) Q.push([w * 0.34 + Math.sin(j * 0.4 + T * 1.6) * 4, gy + 10 + j * 3.6]); drawWorm(g, Q, T * 4, T, 0, 2.2);
  const u = (T * 0.05 + (z.lvl * 0.3)) % 1, dir = u < 0.5 ? 1 : -1, x = w * (0.45 + (u < 0.5 ? u : 1 - u) * 0.8);
  if (z.carrier.k === 'crabe') drawCrab(g, x, gy, dir, T * 6, T, null, 1.05); else drawSnailRaw(g, x, gy, dir, T * 2, T, null, getK(), 1);
  if (lk) { g.fillStyle = 'rgba(8,14,24,.62)'; g.fillRect(0, 0, w, h); }
}

// Voyage : rideau circulaire aux couleurs de la zone, titre, rechargement sur la zone choisie.
function go(z, e) {
  if (!z || z.k === ZONE.k || !travel(z.k)) { sfx.nope(); return; }
  initAudio(); sfx.whoosh(true); vib([20, 40, 80]);
  const r = e && e.currentTarget ? e.currentTarget.getBoundingClientRect() : null;
  warpShow(z, r ? r.left + r.width / 2 : innerWidth / 2, r ? r.top + r.height / 2 : innerHeight / 2);
  try { sessionStorage.setItem('zl-warp', JSON.stringify({ k: z.k, n: z.n, l: z.lvl, c: z.col, t: Date.now() })); } catch (x) { /* ignore */ }
  setTimeout(() => location.reload(), 1250);
}
function warpShow(z, x, y) {
  const w = document.getElementById('warp');
  w.style.setProperty('--zc', rgba(z.col, 1)); w.style.setProperty('--wx', x + 'px'); w.style.setProperty('--wy', y + 'px');
  $('small', w).textContent = 'ZONE ' + z.lvl; $('b', w).textContent = z.n;
  w.className = 'out';
}
// À l'arrivée : le titre reste un instant, puis le rideau s'ouvre sur la nouvelle zone.
export function warpIn() {
  const root = document.documentElement; if (!root.classList.contains('warp')) return;
  try { sessionStorage.removeItem('zl-warp'); } catch (e) { /* ignore */ }
  const w = document.getElementById('warp');
  setTimeout(() => { w.className = 'in'; sfx.whoosh(false); }, 700);
  setTimeout(() => { root.classList.remove('warp'); w.className = ''; }, 1700);
}
