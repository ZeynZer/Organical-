// Le laboratoire : toutes les évolutions passent par ici. Chaque organisme vit dans sa cuve.
import { G, price, buy } from './game.js';
import { sfx } from './audio.js';
import { WORM, SNAIL, FORGE, AUTO_LVL, HOLES } from './config.js';
import { fmt, fm, TAU, lin, rrect, rgba, hash } from './util.js';
import { ORES } from './config.js';
import { drawWorm, N } from './worm.js';
import { drawSnail } from './snail.js';
import { drawRefinery } from './buildings.js';
import { getK, drawRefined } from './sprites.js';

const $ = (s, r = document) => r.querySelector(s);
const ORG = [
  { id: 'worm', tab: 'org', name: 'Ver de terre', lat: 'Lumbricus terrestris', col: [120, 255, 210], role: 'Creuse et remonte le brut' },
  { id: 'snail', tab: 'org', name: 'Escargot', lat: 'Cornu aspersum', col: [150, 226, 255], role: 'Transporte le brut jusqu\'à la raffinerie' },
  { id: 'larve', tab: 'org', name: 'Larve de hanneton', lat: 'Melolontha melolontha', col: [210, 220, 150], locked: 'Porteuse lourde, creuse lentement. Recherche à venir.' },
  { id: 'fourmi', tab: 'org', name: 'Fourmis', lat: 'Lasius niger', col: [230, 170, 120], locked: 'Colonie de transport en file continue. Recherche à venir.' },
  { id: 'taupe', tab: 'org', name: 'Taupe', lat: 'Talpa europaea', col: [190, 180, 230], locked: 'Creuse large et profond, flaire les filons. Recherche à venir.' },
  { id: 'forge', tab: 'ins', name: 'Raffinerie', lat: 'Chambre à plasma, convoyeur et plateau', col: [140, 220, 255], role: 'Transforme le brut en lingots et gemmes' },
];

function data(id) {
  if (id === 'worm') {
    const L = G.wormLvl, a = WORM(L), b = WORM(L + 1);
    return { L, rows: [['Creusage', `${Math.round(a.dig)} cm/s`, `${Math.round(b.dig)} cm/s`], ['Profondeur', fm(a.dep), fm(b.dep)], ['Galerie', fm(a.len), fm(b.len)], ['Flair', `${Math.round(a.sense)} cm`, `${Math.round(b.sense)} cm`]],
      ms: a.auto ? 'Autonome : creuse sans qu\'on le lui demande' : `Autonome au niveau ${AUTO_LVL}`, evo: 'worm', pop: 'wormPop', popN: `${G.worms.length} / ${HOLES.length}` };
  }
  if (id === 'snail') {
    const L = G.snailLvl, a = SNAIL(L), b = SNAIL(L + 1);
    return { L, rows: [['Vitesse', `${a.spd.toFixed(1).replace('.', ',')} cm/s`, `${b.spd.toFixed(1).replace('.', ',')} cm/s`], ['Charge', `${a.cap} brut`, `${b.cap} brut`]], ms: 'Ramasse le brut tout seul', evo: 'snail', pop: 'snailPop', popN: `${G.snails.length} / 3` };
  }
  const L = G.forgeLvl, a = FORGE(L), b = FORGE(L + 1);
  return { L, rows: [['Raffinage', `${a.t.toFixed(1).replace('.', ',')} s / pièce`, `${b.t.toFixed(1).replace('.', ',')} s`], ['Vente', a.auto ? 'Automatique' : 'À la main', b.auto ? 'Automatique' : 'À la main']], ms: a.auto ? 'Vend toute seule dès qu\'un lot est prêt' : `Vente automatique au niveau ${AUTO_LVL}`, evo: 'forge' };
}

let el, open = false, tab = 'org', cards = [], dpr = 1, flash = {}, coll, ores = [];
export const isOpen = () => open;

export function initLab(onClose) {
  el = $('#lab');
  const list = $('#labList');
  list.innerHTML = ORG.map((o) => `
    <article class="card${o.locked ? ' locked' : ''}" data-id="${o.id}" data-tab="${o.tab}">
      <div class="tank"><canvas></canvas></div>
      <div class="ci">
        <div class="ch"><div><h3>${o.name}</h3><p class="lat">${o.lat}</p></div>${o.locked ? '<span class="lvl lk">Verrouillé</span>' : '<span class="lvl"></span>'}</div>
        <p class="role">${o.locked || o.role}</p>
        ${o.locked ? '' : `<div class="chips"></div><div class="ms"><div class="dots">${'<i></i>'.repeat(AUTO_LVL)}</div><span></span></div>
        <div class="acts"><button class="evo" type="button"></button>${o.id === 'forge' ? '' : '<button class="pop" type="button"></button>'}</div>`}
      </div>
    </article>`).join('');
  list.insertAdjacentHTML('beforeend', `<section class="coll" data-tab="col"><p class="ch2"><b id="colN"></b> minerais découverts. Plus on creuse profond, plus ils sont rares et précieux.</p><div class="og">${ORES.map((o) => `<div class="oc" data-k="${o.k}"><canvas></canvas><b></b><span></span></div>`).join('')}</div></section>`);
  coll = list.querySelector('.coll'); ores = [...coll.querySelectorAll('.oc')].map((n, i) => ({ n, o: ORES[i], cv: n.querySelector('canvas') }));
  cards = [...list.querySelectorAll('.card')].map((n) => ({ n, o: ORG.find((o) => o.id === n.dataset.id), cv: n.querySelector('canvas') }));
  for (const c of cards) {
    if (c.o.locked) continue;
    const d = data(c.o.id);
    c.n.querySelector('.evo').addEventListener('click', () => { if (!buy(d.evo)) { sfx.nope(); return; } { flash[c.o.id] = performance.now(); c.n.classList.remove('up'); void c.n.offsetWidth; c.n.classList.add('up'); refresh(); } });
    const pb = c.n.querySelector('.pop'); if (pb) pb.addEventListener('click', () => { if (buy(d.pop)) { flash[c.o.id] = performance.now(); refresh(); } else sfx.nope(); });
  }
  el.querySelectorAll('.tabs button').forEach((b) => b.addEventListener('click', () => setTab(b.dataset.tab)));
  $('.scrim', el).addEventListener('click', () => closeLab());
  $('#labX').addEventListener('click', () => closeLab());
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) closeLab(); });
  el._onClose = onClose;
  setTab('org');
  setInterval(() => open && refresh(), 200);
}
function setTab(t) {
  tab = t;
  el.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === t));
  for (const c of cards) c.n.hidden = c.o.tab !== t;
  coll.hidden = t !== 'col';
  if (t === 'col') drawColl();
  el.querySelector('#labList').scrollTop = 0;
}
function drawColl() {
  $('#colN').textContent = `${G.disc.size} / ${ORES.length}`;
  for (const c of ores) {
    const has = G.disc.has(c.o.k), r = c.cv.getBoundingClientRect(), w = r.width || 56, h = r.height || 56;
    c.cv.width = Math.round(w * dpr); c.cv.height = Math.round(h * dpr);
    const g = c.cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    c.n.classList.toggle('lk', !has);
    c.n.querySelector('b').textContent = has ? c.o.n : '???';
    c.n.querySelector('span').textContent = has ? fmt(c.o.v) + ' / unité' : (c.o.d ? 'Sous ' + fm(c.o.d) : 'En surface');
    if (has) {
      const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.5); gr.addColorStop(0, rgba(c.o.c, 0.45)); gr.addColorStop(1, rgba(c.o.c, 0)); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      drawRefined(g, w / 2, h / 2, w * 0.27, c.o);
    } else { g.fillStyle = 'rgba(0,20,22,.55)'; g.beginPath(); g.arc(w / 2, h / 2, w * 0.24, 0, TAU); g.fill(); g.strokeStyle = 'rgba(210,255,245,.18)'; g.setLineDash([2, 3]); g.lineWidth = 1; g.stroke(); g.setLineDash([]); }
  }
}
export function openLab() {
  open = true; G.labSeen = true; el.classList.add('open'); el.setAttribute('aria-hidden', 'false');
  dpr = Math.min(devicePixelRatio || 1, 2.5);
  for (const c of cards) { const r = c.cv.getBoundingClientRect(); c.w = r.width || 88; c.h = r.height || 132; c.cv.width = Math.round(c.w * dpr); c.cv.height = Math.round(c.h * dpr); }
  refresh(); if (tab === 'col') drawColl();
}
export function closeLab() { if (!open) return; open = false; sfx.glass(); el.classList.remove('open'); el.setAttribute('aria-hidden', 'true'); el._onClose && el._onClose(); }

function refresh() {
  for (const c of cards) {
    if (c.o.locked) continue;
    const d = data(c.o.id), n = c.n;
    n.querySelector('.lvl').textContent = 'Niv. ' + d.L;
    n.querySelector('.chips').innerHTML = d.rows.map((r) => `<div class="chip"><span>${r[0]}</span><b>${r[1]}</b><em>${r[2] === r[1] ? '' : '→ ' + r[2]}</em></div>`).join('');
    n.querySelectorAll('.dots i').forEach((dot, i) => dot.classList.toggle('on', i < d.L));
    n.querySelector('.ms span').textContent = d.ms;
    const pe = price(d.evo), eb = n.querySelector('.evo');
    eb.innerHTML = `<span>Évoluer</span><b>${fmt(pe)}</b>`; eb.disabled = G.money < pe;
    const pb = n.querySelector('.pop');
    if (pb) { const pp = price(d.pop); pb.innerHTML = pp == null ? `<span>Population</span><b>${d.popN}</b>` : `<span>+1 individu · ${d.popN}</span><b>${fmt(pp)}</b>`; pb.disabled = pp == null || G.money < pp; }
  }
}

/* ---------- Cuves ---------- */
function specimen(g, id, w, h, T, y0, th) {
  if (id === 'worm') {
    const Q = []; for (let j = 0; j < N; j++) Q.push([w / 2 + Math.sin(j * 0.42 + T * 1.4) * w * 0.13, y0 + 20 + j * ((th - 44) / N) + Math.sin(T * 0.8) * 2]);
    drawWorm(g, Q, T * 4, T, 0, w * 0.052);
  } else if (id === 'snail') {
    drawSnail(g, w / 2 - 3, y0 + th * 0.62 + Math.sin(T * 0.9) * 2.5, 1, T * 1.6, T, null, getK(), w / 46);
  } else if (id === 'forge') {
    g.save(); g.translate(w / 2 + 2, y0 + th - 8); g.scale(w / 92, w / 92); drawRefinery(g, 0, 0, T, G.forge); g.restore();
  } else {
    g.save(); g.translate(w / 2, y0 + th * 0.5 + Math.sin(T * 0.8) * 2); g.fillStyle = 'rgba(4,14,16,.82)'; g.strokeStyle = 'rgba(4,14,16,.82)'; g.lineCap = 'round';
    if (id === 'larve') { g.lineWidth = w * 0.17; g.beginPath(); g.arc(0, 0, w * 0.17, 0.5, 5.1); g.stroke(); g.beginPath(); g.arc(w * 0.17 * Math.cos(5.1), w * 0.17 * Math.sin(5.1), w * 0.07, 0, TAU); g.fill(); }
    else if (id === 'fourmi') { for (let k = 0; k < 3; k++) { g.save(); g.translate(0, (k - 1) * h * 0.18); g.rotate(-0.2 + k * 0.2); for (const [x, r] of [[-7, 4.4], [0, 2.6], [6, 3]]) { g.beginPath(); g.ellipse(x, 0, r, r * 0.72, 0, 0, TAU); g.fill(); } g.lineWidth = 0.9; g.beginPath(); for (const s of [-1, 0, 1]) { g.moveTo(s * 2, 0); g.lineTo(s * 4 - 1, 5); g.moveTo(s * 2, 0); g.lineTo(s * 4 - 1, -5); } g.moveTo(8, -1); g.lineTo(12, -5); g.stroke(); g.restore(); } }
    else { g.beginPath(); g.ellipse(0, 0, w * 0.26, w * 0.17, 0, 0, TAU); g.fill(); g.beginPath(); g.ellipse(w * 0.26, -2, w * 0.1, w * 0.05, 0.2, 0, TAU); g.fill(); g.beginPath(); g.ellipse(-w * 0.05, w * 0.15, w * 0.08, w * 0.04, 0.4, 0, TAU); g.fill(); g.beginPath(); g.ellipse(w * 0.14, w * 0.14, w * 0.08, w * 0.04, -0.4, 0, TAU); g.fill(); }
    g.restore();
  }
}
function drawTank(c, T) {
  const g = c.cv.getContext('2d'), w = c.w, h = c.h, col = c.o.col, x0 = 6, y0 = 12, tw = w - 12, th = h - 24, fl = flash[c.o.id] ? Math.max(0, 1 - (performance.now() - flash[c.o.id]) / 900) : 0;
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
  rrect(g, x0, y0, tw, th, 16); g.fillStyle = lin(g, 0, y0, 0, y0 + th, [[0, rgba(col, 0.1)], [1, rgba(col.map((v) => v * 0.25), 0.6)]]); g.fill();
  g.save(); rrect(g, x0, y0, tw, th, 16); g.clip();
  const lv = y0 + 10 + Math.sin(T * 1.4) * 1.2;
  g.fillStyle = lin(g, 0, lv, 0, y0 + th, [[0, rgba(col, 0.28)], [1, rgba(col.map((v) => v * 0.3), 0.75)]]); g.fillRect(x0, lv, tw, th);
  g.fillStyle = rgba(col, 0.6); g.fillRect(x0, lv, tw, 1);
  g.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 3; k++) { const cx = w / 2 + Math.sin(T * 0.7 + k * 2.1) * tw * 0.3, cy = y0 + th * (0.3 + 0.25 * k) + Math.cos(T * 0.5 + k) * 8; const gr = g.createRadialGradient(cx, cy, 0, cx, cy, tw * 0.5); gr.addColorStop(0, rgba(col, 0.22 + fl * 0.4)); gr.addColorStop(1, rgba(col, 0)); g.fillStyle = gr; g.fillRect(x0, y0, tw, th); }
  g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 0.8;
  for (let k = 0; k < 9 + fl * 14; k++) { const p = (T * 0.22 * (1 + (k % 5) * 0.2) + hash(k, 3)) % 1, by = y0 + th - 6 - p * (th - 20), bx = x0 + 8 + hash(k, 9) * (tw - 16) + Math.sin(T * 2 + k) * 3, r = 1 + hash(k, 4) * 1.8; g.globalAlpha = (1 - p) * 0.8; g.beginPath(); g.arc(bx, by, r, 0, TAU); g.stroke(); }
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  specimen(g, c.o.id, w, h, T, y0, th);
  g.restore();
  g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 2.2; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0 + 6, y0 + 16); g.lineTo(x0 + 6, y0 + th - 14); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.15)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x0 + tw - 6, y0 + 20); g.lineTo(x0 + tw - 6, y0 + th - 20); g.stroke();
  rrect(g, x0, y0, tw, th, 16); g.strokeStyle = 'rgba(220,255,250,.3)'; g.lineWidth = 1; g.stroke();
  const met = (y, hh) => { rrect(g, x0 - 3, y, tw + 6, hh, 5); g.fillStyle = lin(g, 0, y, 0, y + hh, [[0, '#e6eef0'], [0.5, '#9db0b6'], [1, '#56656a']]); g.fill(); };
  met(y0 - 7, 11); met(y0 + th - 3, 12);
  g.fillStyle = rgba(col, 0.9); g.beginPath(); g.arc(w / 2, y0 + th + 3, 1.8, 0, TAU); g.fill();
}
export function tickLab(T) { if (!open) return; for (const c of cards) if (!c.n.hidden) drawTank(c, T); }
