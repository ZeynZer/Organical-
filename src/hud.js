// HUD : compteurs du haut, mission, effets actifs, navigation, feuilles (statistiques, missions, réglages), notifications.
// Toutes les valeurs affichées viennent de l'état réel du jeu.
import { ORES, FORGE, CARRIER } from './config.js';
import { fmt, fm, clamp } from './util.js';
import { G, rate, recRate, claimGoal, SHOP, chain, sell, backups, restoreBackup } from './game.js';
import { GOALS, goalState } from './goals.js';
import { sfx, setMuted, isMuted, initAudio } from './audio.js';
import { badges, queueFiche } from './lab.js';
import { GAL, galOre, galPrice, buyGal, galReady, CMP, cmpRate, cmpPrice, buyCmp, mouths } from './eco.js';
import { CHAMP, mushRate, ROLES, RK, NEST, NEST_LEN, ROYAL, NURSERY, QUEEN, dug, curStep, nestDepth, bornCap, popCap, stockCap, roleCount, nurses, setRole, shiftRole, queenPrice, buyQueen } from './colony.js';

const $ = (s) => document.querySelector(s);
const nf1 = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
const nf0 = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
let vib = true; try { vib = localStorage.getItem('zl-vib') !== '0'; } catch (e) { /* stockage indisponible */ }
export const buzz = (p) => { if (!vib) return; try { navigator.vibrate && navigator.vibrate(p); } catch (e) { /* non pris en charge */ } };

const E = {};
let onNav = () => {}, cur = 'home', adm = null;
export function initHud(o) {
  onNav = o.onNav; adm = o.admin;
  for (const k of ['mv', 'rv', 'recV', 'recS', 'depV', 'depS', 'goal', 'buffs', 'toasts', 'nav', 'sheet', 'shT', 'shB', 'shI']) E[k] = document.getElementById(k);
  E.cr = $('.sc.cr'); E.gt = $('#goal .gt'); E.gd = $('#goal .gd'); E.gbar = $('#goal .gb i'); E.gbl = $('#goal .gb span'); E.gr = $('#goal .gr b'); E.hl = $('#nav .hl');
  E.nbs = [...document.querySelectorAll('.nb')];
  // Clavier : activation classique. Doigt et souris : gérés par la loupe (appui, glisser, relâcher).
  E.nbs.forEach((b) => b.addEventListener('click', (e) => { if (e.detail === 0) activate(b); }));
  navGlass();
  E.goal.addEventListener('click', (e) => { const dg = +E.goal.dataset.drag || 0; delete E.goal.dataset.drag; if (Date.now() - dg < 600) return; if (E.goal.classList.contains('done')) claim(e); else { sfx.tap(); sheet('goals'); } });
  $('#bStats').addEventListener('click', () => sheet('stats'));
  // Les chiffres du haut ouvrent leur fiche (totaux et minerais découverts y sont détaillés).
  for (const id of ['crC', 'depC']) { const el = $('#' + id); el.addEventListener('click', () => { sfx.tap(); sheet('stats'); }); el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') sheet('stats'); }); }
  E.recC = $('#recC'); E.recC.addEventListener('click', () => sheet('chain')); E.recC.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') sheet('chain'); });
  // Actions du panneau de production (délégation : le contenu est redessiné en continu).
  E.shB.addEventListener('click', (e) => {
    if (shKind === 'colony') { colClick(e); return; }
    if (shKind === 'eco') { ecoClick(e); return; }
    const b = e.target.closest('[data-go]'); if (!b || shKind !== 'chain') return; buzz(8);
    const g = b.dataset.go;
    if (g === 'sell') { if (!sell()) sfx.nope(); return; }
    closeSheet(); sfx.tap();
    if (g === 'ins') onNav('ins'); else { queueFiche(g); onNav('org'); }
  });
  $('#bGoals').addEventListener('click', () => sheet('goals'));
  $('#bSet').addEventListener('click', () => sheet('set'));
  if (adm) $('#bAdm').addEventListener('click', () => sheet('admin'));
  $('#shX').addEventListener('click', closeSheet);
  E.sheet.addEventListener('click', (e) => { if (e.target === E.sheet) closeSheet(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });
  addEventListener('resize', () => setNav(cur, false));
  setNav('home', false);
}

/* ---------- Navigation ---------- */
export function setNav(t, anim = true) {
  // Labo 3D : organismes, cartes et améliorations sont des machines du labo, le bouton Labo s'allume.
  if (document.body.classList.contains('nav3d') && (t === 'org' || t === 'col' || t === 'ins')) t = 'lab';
  cur = t;
  if (NV.on) { const bb = E.nbs.find((q) => q.dataset.go === t && q.offsetWidth > 0) || E.nbs.find((q) => q.offsetWidth > 0); E.nbs.forEach((n) => n.classList.toggle('on', n === bb)); if (bb) { NV.tx = bb.offsetLeft; if (!anim) { NV.x = NV.tx; NV.vx = 0; } } return; }
  const vis = (b) => b.offsetWidth > 0, j = E.nbs.findIndex((b) => b.dataset.go === t && vis(b)), i = Math.max(0, j >= 0 ? j : E.nbs.findIndex(vis)), b = E.nbs[i];
  E.nbs.forEach((n, k) => n.classList.toggle('on', k === i));
  if (!anim) E.hl.style.transition = 'none';
  E.hl.style.width = b.offsetWidth + 'px'; E.hl.style.transform = `translateX(${b.offsetLeft}px)`;
  if (!anim) { void E.hl.offsetWidth; E.hl.style.transition = ''; }
}

/* ---------- Barre en verre liquide ---------- */
// La sélection est une loupe de verre : on appuie, elle grossit sous le doigt, on la fait glisser
// d'un onglet à l'autre (elle s'étire avec la vitesse), on relâche et elle se pose sur l'onglet choisi.
// Chrome : vraie réfraction (carte de déplacement SVG dans backdrop-filter). Safari et Firefox : flou et saturation.
const NV = { on: false, x: 0, tx: 0, vx: 0, w: 0, lift: 0, lt: 0, drag: null, k: '' };
function activate(b) {
  initAudio(); sfx.tap(); buzz(8);
  const g = b.dataset.go; if (g === 'goals' || g === 'set') { sheet(g); return; } onNav(g);
}
const visBtns = () => E.nbs.filter((b) => b.offsetWidth > 0);
// Carte de réfraction d'une capsule w×h : biseau en quart de cercle, rayon réfracté (Snell), décalage encodé en R/G.
function lgMap(w, h, bezel, depth, ior) {
  w = Math.max(8, Math.round(w)); h = Math.max(8, Math.round(h)); const r = h / 2;
  const sd = (x, y) => { const qx = Math.abs(x - w / 2) - (w / 2 - r), qy = Math.abs(y - h / 2) - (h / 2 - r); return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r; };
  const off = new Float32Array(w * h * 2), eta = 1 / ior; let mx = 0.5;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const px = x + 0.5, py = y + 0.5, d = sd(px, py), t = Math.min(1, Math.max(0, -d / bezel));
    if (d > 0 || t >= 1) continue;
    const e = 1 - t, sl = Math.min(40, e / Math.sqrt(Math.max(1e-4, 1 - e * e))), hg = bezel * Math.sqrt(1 - e * e);
    let gx = sd(px + 1, py) - sd(px - 1, py), gy = sd(px, py + 1) - sd(px, py - 1); const gl = Math.hypot(gx, gy) || 1; gx /= gl; gy /= gl;
    let nx = gx * sl, ny = gy * sl, nz = 1; const nl = Math.hypot(nx, ny, nz); nx /= nl; ny /= nl; nz /= nl;
    const ci = nz, k = 1 - eta * eta * (1 - ci * ci); if (k < 0) continue;
    const f = eta * ci - Math.sqrt(k), rx = f * nx, ry = f * ny, rz = -eta + f * nz, dist = hg + depth;
    let ox = (rx / -rz) * dist, oy = (ry / -rz) * dist; const L = Math.hypot(ox, oy), cap = 3 * dist; if (L > cap) { ox *= cap / L; oy *= cap / L; }
    off[(y * w + x) * 2] = ox; off[(y * w + x) * 2 + 1] = oy; mx = Math.max(mx, Math.abs(ox), Math.abs(oy));
  }
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), im = g.createImageData(w, h);
  for (let i = 0; i < w * h; i++) { im.data[i * 4] = 128 + (off[i * 2] / mx) * 127; im.data[i * 4 + 1] = 128 + (off[i * 2 + 1] / mx) * 127; im.data[i * 4 + 2] = 128; im.data[i * 4 + 3] = 255; }
  g.putImageData(im, 0, 0);
  return { url: c.toDataURL(), w, h, scale: 2 * mx };
}
const SVGNS = 'http://www.w3.org/2000/svg';
function lgFilter(id, m) {
  let f = document.getElementById(id);
  if (!f) {
    let sv = document.getElementById('lgDefs'); if (!sv) { sv = document.createElementNS(SVGNS, 'svg'); sv.id = 'lgDefs'; sv.setAttribute('width', '0'); sv.setAttribute('height', '0'); sv.setAttribute('aria-hidden', 'true'); sv.style.position = 'absolute'; document.body.appendChild(sv); }
    f = document.createElementNS(SVGNS, 'filter'); f.id = id; f.setAttribute('filterUnits', 'userSpaceOnUse'); f.setAttribute('color-interpolation-filters', 'sRGB');
    f.innerHTML = '<feImage result="m" x="0" y="0" preserveAspectRatio="none"/><feDisplacementMap in="SourceGraphic" in2="m" xChannelSelector="R" yChannelSelector="G"/>'; sv.appendChild(f);
  }
  for (const [k, v] of [['x', 0], ['y', 0], ['width', m.w], ['height', m.h]]) f.setAttribute(k, v);
  const im = f.querySelector('feImage'); im.setAttribute('href', m.url); im.setAttribute('width', m.w); im.setAttribute('height', m.h);
  f.querySelector('feDisplacementMap').setAttribute('scale', m.scale.toFixed(1));
}
const REFRACT = /[?&]lgx\b/.test(location.search) || !!window.chrome && !/iPhone|iPad|iPod|Firefox/i.test(navigator.userAgent);
let lgKey = '';
function lgBuild() {
  if (!REFRACT) return;
  const nr = E.nav.getBoundingClientRect(), b = visBtns()[0]; if (!b || !nr.width) return;
  const k = `${nr.width | 0}x${nr.height | 0}`; if (k === lgKey) return; lgKey = k;
  lgFilter('lgNav', lgMap(nr.width, nr.height, 18, 14, 1.5));
  document.body.classList.add('lgx');
}
function navGlass() {
  NV.on = true; document.body.classList.add('lgnav');
  const nav = E.nav, local = (e) => e.clientX - nav.getBoundingClientRect().left;
  const nearest = (x) => { let bb = null, bd = 1e9; for (const b of visBtns()) { const d = Math.abs(b.offsetLeft + b.offsetWidth / 2 - x); if (d < bd) { bd = d; bb = b; } } return bb; };
  const follow = (x) => { const bs = visBtns(), w = bs[0] ? bs[0].offsetWidth : 60, lo = bs[0] ? bs[0].offsetLeft : 0, hi = bs.length ? bs[bs.length - 1].offsetLeft : 0; NV.tx = Math.min(hi, Math.max(lo, x - w / 2)); };
  nav.addEventListener('pointerdown', (e) => { if (e.button) return; initAudio(); NV.drag = { id: e.pointerId, x0: e.clientX, moved: false, last: null }; NV.lt = 1; follow(local(e)); try { nav.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ } });
  nav.addEventListener('pointermove', (e) => {
    const d = NV.drag; if (!d || d.id !== e.pointerId) return;
    if (!d.moved && Math.abs(e.clientX - d.x0) > 6) d.moved = true;
    if (d.moved) { follow(local(e)); const n = nearest(local(e)); if (n !== d.last) { d.last = n; buzz(4); } }
  });
  const up = (e, cancel) => {
    const d = NV.drag; if (!d || d.id !== e.pointerId) return; NV.drag = null; NV.lt = 0;
    const b = cancel ? null : nearest(local(e));
    if (b) activate(b);
    setNav(cur);
  };
  nav.addEventListener('pointerup', (e) => up(e, false)); nav.addEventListener('pointercancel', (e) => up(e, true));
  addEventListener('resize', () => { lgKey = ''; setTimeout(lgBuild, 50); });
  setTimeout(lgBuild, 0);
}
function navFrame(dt) {
  if (!NV.on) return;
  dt = Math.min(dt, 1 / 30);
  // Ressort : souple au repos (léger rebond), ferme sous le doigt.
  const K = NV.drag && NV.drag.moved ? 900 : 420, C = NV.drag && NV.drag.moved ? 55 : 26;
  // Petits pas fixes : à 30 images/s un seul pas rendait le ressort instable (la loupe s'envolait).
  for (let n = Math.ceil(dt / 0.004), h = dt / n, i = 0; i < n; i++) { NV.vx += (K * (NV.tx - NV.x) - C * NV.vx) * h; NV.x += NV.vx * h; }
  if (!Number.isFinite(NV.x)) { NV.x = NV.tx; NV.vx = 0; }
  if (Math.abs(NV.tx - NV.x) < 0.2 && Math.abs(NV.vx) < 2) { NV.x = NV.tx; NV.vx = 0; }
  NV.lift += (NV.lt - NV.lift) * Math.min(1, dt * 16);
  const st = Math.min(0.28, Math.abs(NV.vx) / 2400), L = NV.lift;
  const sx = (1 + 0.1 * L) * (1 + st), sy = (1 + 0.1 * L) * (1 - st * 0.45);
  const k = `${NV.x.toFixed(1)}|${sx.toFixed(3)}|${sy.toFixed(3)}`; if (k === NV.k) return; NV.k = k;
  E.hl.style.transform = `translate3d(${NV.x.toFixed(1)}px,0,0) scale(${sx.toFixed(3)},${sy.toFixed(3)})`;
  E.hl.classList.toggle('up', L > 0.5);
  // Les icônes sous la loupe grossissent (effet de lentille), surtout quand on la tient.
  const bs = visBtns(), w = bs[0] ? bs[0].offsetWidth : 60, cx = NV.x + w / 2;
  for (const b of bs) { const d = Math.abs(b.offsetLeft + w / 2 - cx) / w, m = 1 + (0.08 + 0.16 * L) * Math.max(0, 1 - d * 1.3); const v = m.toFixed(3); if (b._m !== v) { b._m = v; b.style.setProperty('--m', v); } }
  if (!NV.w || NV.w !== w) { NV.w = w; E.hl.style.width = w + 'px'; lgBuild(); }
}

/* ---------- Compteurs ---------- */
let disp = 0, shown = '', slow = 0, gKey = '', warnT = 0;
export function hudFrame(dt) {
  navFrame(dt);
  disp += (G.money - disp) * Math.min(1, dt * 7); if (Math.abs(G.money - disp) < 0.5) disp = G.money;
  const t = fmt(Math.floor(disp)); if (t !== shown) { shown = t; E.mv.textContent = t; }
  if ((slow -= dt) > 0) return; slow = 0.25;
  const r = rate() / 60;
  E.rv.textContent = '+' + (r === 0 ? '0' : r < 10 ? nf1.format(r) : nf0.format(r)) + ' €/s';
  E.recV.textContent = nf0.format(recRate());
  E.recS.textContent = nf0.format(G.st.trips) + ' au total';
  E.depV.textContent = fm(G.st.maxDepth);
  E.depS.textContent = `${G.disc.size}/${ORES.length} minerais`;
  goal();
  buffs();
  // Goulet hors creusage depuis quelques secondes : pastille sur le compteur de récupération.
  const ch = chain(); warnT = ch.neck === 'dig' ? 0 : warnT + 0.25; E.recC.classList.toggle('warn', warnT > 4);
  if (shOpen && shKind === 'chain') chainBody(ch);
  if (shOpen && shKind === 'colony' && (colT = (colT + 1) % 15) === 0) colBody();
  if (shOpen && shKind === 'eco' && (colT = (colT + 1) % 15) === 0) ecoBody();
  const bd = badges(); bd.lab = bd.org + bd.ins + bd.col;
  for (const b of E.nbs) { const i = b.querySelector('i'); if (!i) continue; const n = bd[b.dataset.go] || 0; i.textContent = n; i.classList.toggle('show', n > 0); }
}
export function gain(v) {
  E.cr.classList.remove('bump'); void E.cr.offsetWidth; E.cr.classList.add('bump');
  const s = document.createElement('span'); s.className = 'gain'; s.textContent = '+' + fmt(v); E.cr.appendChild(s); setTimeout(() => s.remove(), 1150);
}

/* ---------- Mission ---------- */
function goal() {
  const g = goalState(G);
  if (!g) { E.goal.hidden = true; return; }
  const k = g.t + g.a + g.done; if (k === gKey) return; gKey = k;
  E.goal.hidden = false;
  // Mission terminée : bref accent sur l'onglet Missions (la prime se récupère sur la pastille ou dans la fiche).
  if (g.done && !E.goal.classList.contains('done')) for (const b of E.nbs) if (b.dataset.go === 'goals') { b.classList.remove('ping'); void b.offsetWidth; b.classList.add('ping'); }
  E.goal.classList.toggle('done', g.done);
  E.gt.textContent = g.t; E.gd.textContent = g.done ? 'Touchez pour récupérer la prime' : g.d;
  E.gbar.style.transform = `scaleX(${g.b ? clamp(g.a / g.b, 0, 1) : 0})`;
  E.gbl.textContent = g.b >= 1000 ? `${nf0.format(g.a)} / ${nf0.format(g.b)}` : `${g.a} / ${g.b}`;
  E.gr.textContent = g.done ? 'Prime +' + fmt(g.r) : '+' + fmt(g.r);
}
function claim() {
  const r = claimGoal();
  if (!r) { sfx.nope(); E.goal.animate([{ translate: '0' }, { translate: '-4px' }, { translate: '4px' }, { translate: '0' }], { duration: 260 }); return; }
  buzz([8, 20, 8]); gain(r);
  E.goal.classList.remove('claim'); void E.goal.offsetWidth; E.goal.classList.add('claim');
  const b = E.goal.getBoundingClientRect();
  if (claim.onCoins) claim.onCoins(b.left + b.width - 50, b.top + b.height / 2);
  gKey = ''; setTimeout(goal, 350);
}
export const onClaimCoins = (f) => (claim.onCoins = f);

/* ---------- Effets actifs ---------- */
let bKey = '';
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function buffs() {
  const on = Object.keys(SHOP).filter((k) => G.buf[k] > 0), key = on.map((k) => k + mmss(G.buf[k])).join();
  if (key === bKey) return; bKey = key;
  E.buffs.innerHTML = on.map((k) => `<span class="bf gl"><svg class="i"><use href="#${k === 'bio' ? 'i-leaf' : 'i-bolt'}"/></svg>${SHOP[k].n}<b>${mmss(G.buf[k])}</b></span>`).join('');
}

/* ---------- Notifications ---------- */
// html : texte, ou fonction (liste des éléments regroupés) -> texte. Une notification de même clé encore
// affichée est complétée au lieu d'en empiler une nouvelle (« 3 nouveaux minerais »).
export function toast(html, key, item) {
  if (key) {
    const ex = [...E.toasts.children].find((t) => t.dataset.key === key && !t.classList.contains('out'));
    if (ex) { ex._items.push(item); ex.innerHTML = ex._fn(ex._items); ex.classList.remove('bump'); void ex.offsetWidth; ex.classList.add('bump'); arm(ex); return; }
  }
  const t = document.createElement('div'); t.className = 'toast gl';
  if (key) { t.dataset.key = key; t._items = [item]; t._fn = html; t.innerHTML = html(t._items); } else t.innerHTML = html;
  E.toasts.appendChild(t);
  requestAnimationFrame(() => t.classList.add('in'));
  arm(t);
  while (E.toasts.children.length > 2) E.toasts.firstChild.remove();
}
function arm(t) { clearTimeout(t._tm); t._tm = setTimeout(() => { t.classList.remove('in'); t.classList.add('out'); setTimeout(() => t.remove(), 500); }, 3400); }

/* ---------- Chaîne de production ---------- */
// Quatre étapes, leur débit réel sur la dernière minute, ce qui attend entre elles, et l'étape qui bloque.
let chKey = '';
function chainBody(c) {
  const tr = G.hill ? 'fourmi' : 'snail', fsA = FORGE(G.forgeLvl).auto, mx = Math.max(1, c.dig.rate, c.tr.rate, c.rf.rate);
  const stg = (id, ic, t, sub, rt, unit, v) => `<div class="stg${c.neck === id ? ' neck' : ''}"><span class="ti"><svg class="i"><use href="#${ic}"/></svg></span><div><b>${t}</b><small>${sub}</small></div><div class="rt">${rt}<small>${unit}</small></div><div class="bar"><i style="transform:scaleX(${clamp(v, 0, 1).toFixed(3)})"></i></div></div>`;
  const lnk = (n, t, full) => `<div class="lnk${full ? ' full' : ''}">${n ? `${nf0.format(n)} ${t}` : 'Rien en attente'}</div>`;
  const nd = G.worms.length + G.larvae.length + G.moles.length + G.snakes.length;
  let h = '<div class="chn">' +
    stg('dig', 'i-depth', 'Extraction', `${nd} creuseur${nd > 1 ? 's' : ''} · record ${fm(G.st.maxDepth)}`, nf0.format(c.dig.rate), 'minerais / min', c.dig.rate / mx) +
    lnk(c.tr.wait, c.tr.blocked ? `bruts sur les tas · ${c.tr.blocked} terrier${c.tr.blocked > 1 ? 's' : ''} plein${c.tr.blocked > 1 ? 's' : ''}` : 'bruts sur les tas', c.neck === 'tr') +
    stg('tr', 'i-org', 'Transport', `${G.snails.length} ${G.snails.length > 1 ? CARRIER.pl : CARRIER.n.toLowerCase()}${G.ants.length ? ` · ${G.ants.length} fourmis` : ''}${G.larvae.length + G.moles.length + G.snakes.length ? ' · livraisons du labo' : ''}`, nf0.format(c.tr.rate), 'bruts / min', c.tr.rate / mx) +
    lnk(c.rf.wait, 'bruts en file à la raffinerie', c.neck === 'rf') +
    stg('rf', 'i-flask', 'Raffinage', `Niveau ${G.forgeLvl} · capacité ${nf0.format(c.rf.cap)} / min`, nf0.format(c.rf.rate), 'pièces / min', c.rf.rate / Math.max(1, c.rf.cap)) +
    lnk(c.sell.wait, `lingots en attente · ${fmt(c.sell.value)}`, c.neck === 'sell') +
    stg('sell', 'i-coin', 'Vente', fsA ? 'Automatique' : 'À la main : touchez la raffinerie', fmt(c.sell.rate), 'par min', c.sell.rate > 0 ? 1 : 0) + '</div>';
  const M = {
    dig: ['<b>L\'extraction limite la production.</b> Le reste de la chaîne suit : des creuseurs plus rapides, plus nombreux ou qui vont plus profond rapportent davantage.', [['worm', 'Fiche du ver'], ...(G.larvae.length ? [['larve', 'Fiche de la larve']] : []), ...(G.moles.length ? [['taupe', 'Fiche de la taupe']] : []), ...(G.snakes.length ? [['serpent', 'Fiche du serpent']] : [])]],
    tr: [`<b>Le transport ne suit pas.</b> ${c.tr.blocked ? 'Des terriers sont pleins : leurs vers attendent au lieu de creuser.' : 'Le brut s\'entasse devant les terriers.'}`, [[tr, tr === 'fourmi' ? 'Fiche des fourmis' : 'Fiche de l\'escargot'], ...(tr === 'fourmi' ? [['snail', 'Fiche de l\'escargot']] : [])]],
    rf: [`<b>La raffinerie sature :</b> ${nf0.format(c.rf.wait)} bruts attendent d'être traités. Faites-la évoluer pour raffiner plus vite.`, [['ins', 'Améliorer la raffinerie']]],
    sell: [`<b>Des lingots attendent la vente</b> (${fmt(c.sell.value)}). La vente devient automatique quand la raffinerie atteint le niveau 5.`, [['sell', 'Vendre maintenant'], ['ins', 'Améliorer la raffinerie']]],
  }[c.neck];
  // Le conseil (goulet et action) en tête, la chaîne détaillée dessous.
  h = `<div class="nk${c.neck === 'dig' ? ' ok' : ''}"><p>${M[0]}</p><div class="acts">${M[1].map(([g, t], i) => `<button class="${i ? 'evo' : 'cta'}" data-go="${g}" type="button">${t}</button>`).join('')}</div></div>` + h;
  if (h !== chKey) { chKey = h; E.shB.innerHTML = h; }
}

/* ---------- Colonie de fourmis ---------- */
// Une fourmi touchée : son rôle se choisit en haut. Dessous : répartition des rôles, avancée du nid, reine et couvain.
let colKey = '', colT = 0;
export function openColony(i = null) { G.col.sel = i; sheet('colony'); }
addEventListener('zl-colony', () => setTimeout(() => openColony(null), 350));
function antStatus(a) {
  const r = a.r || 'por', q = a.q || [];
  if (r === 'por') return a.it ? 'Porte du brut vers la raffinerie' : a.st === 'go' ? 'Va chercher du brut' : a.ug ? 'Remonte à la surface' : 'Attend du brut à porter';
  if (r === 'min') return a.c ? `Remonte ${a.c.o.n.toLowerCase()}` : a.tg ? `Va extraire ${a.tg.o.n.toLowerCase()}` : 'Cherche un filon près du nid';
  if (r === 'ter') return !curStep() || curStep() < 0 ? 'Le nid est terminé' : a.dirt ? 'Remonte de la terre' : q.some((s) => s.k === 'dig') ? 'Creuse le nid' : 'Va au front de taille';
  if (r === 'jar') return !dug(CHAMP) ? 'Attend que la champignonnière soit creusée' : a.ug && a.at === CHAMP ? 'Cultive les champignons' : 'Descend à la champignonnière';
  return !dug(NURSERY) ? 'Attend que la pouponnière soit creusée' : a.ug && a.at === NURSERY ? 'Soigne le couvain' : 'Descend à la pouponnière';
}
function colBody() {
  const c = G.col, a = c.sel != null ? G.ants[c.sel] : null, cs = curStep(), nx = cs > 0 ? NEST.slice(cs).find((n) => n.room) : null;
  const eg = c.eg.filter((e) => e < 0.4).length, lv = c.eg.filter((e) => e >= 0.4 && e < 0.75).length, co = c.eg.length - eg - lv;
  let h = '';
  if (a) {
    const r = a.r || 'por';
    h += `<div class="csel" style="--rc:${ROLES[r].c.join(',')}"><div class="cst"><b>Fourmi n° ${a.i + 1}</b><small>${ROLES[r].n} · ${antStatus(a)}</small></div><div class="rls">${RK.map((k) => `<button type="button" data-role="${k}" aria-pressed="${k === r}" style="--rc:${ROLES[k].c.join(',')}"><i></i>${ROLES[k].n}</button>`).join('')}</div><p>${ROLES[r].d}</p></div>`;
  }
  h += `<div class="sbh">Répartition · ${G.ants.length} / ${popCap()} fourmis</div>`;
  h += RK.map((k) => `<div class="crow" style="--rc:${ROLES[k].c.join(',')}"><i></i><div><b>${ROLES[k].pl}</b><small>${ROLES[k].d}</small></div><button type="button" class="pm" data-sh="${k}:-1" aria-label="Une ${ROLES[k].n.toLowerCase()} de moins"${k === 'por' || !roleCount(k) ? ' disabled' : ''}>−</button><b class="cn">${roleCount(k)}</b><button type="button" class="pm" data-sh="${k}:1" aria-label="Une ${ROLES[k].n.toLowerCase()} de plus"${G.ants.length < 2 ? ' disabled' : ''}>+</button></div>`).join('');
  const pct = Math.round((c.p / NEST_LEN) * 100), ter = roleCount('ter');
  h += `<div class="sbh">Le nid · ${fm(nestDepth())} de profondeur</div><div class="nest"><div class="bar"><i style="width:${pct}%"></i></div><small>${cs < 0 ? 'Nid terminé : toutes les salles sont creusées.' : `${pct} % creusé · prochaine salle : <b>${nx ? nx.room.n : ''}</b>${nx ? ` (${nx.room.k === 'roy' ? 'accueille la reine' : nx.room.k === 'nur' ? 'couvain et nourrices' : nx.room.k === 'gre' ? 'réserve agrandie' : nx.room.k === 'cha' ? 'cultures des jardinières' : 'logement'}, +${nx.room.cap} places)` : ''}`}</small>${cs > 0 && !ter ? '<p class="hint">Personne ne creuse : affectez des terrassières.</p>' : ''}<div class="rooms">${NEST.filter((n) => n.room).map((n) => `<span class="${dug(n.i) ? 'ok' : ''}">${n.room.n}</span>`).join('')}</div></div>`;
  h += `<div class="sbh">Reine</div><div class="queen">`;
  if (!dug(ROYAL)) h += `<p>La chambre royale se creuse à ${fm(NEST[ROYAL].d)}. Une fois prête, une reine peut s'y installer et pondre de nouvelles ouvrières.</p>`;
  else if (!c.q) { const p = queenPrice(); h += `<p>La chambre royale est prête. La reine pond dans la pouponnière : chaque œuf devient une ouvrière.</p><button type="button" class="cta" data-q="1"${G.money < p ? ' disabled' : ''}><span>Installer une reine</span><b>${fmt(p)}</b></button>`; }
  else {
    const p = queenPrice();
    h += `<div class="row"><span>Fécondité</span><b>Niv. ${c.q} · une ponte toutes les ${Math.round(QUEEN.lay(c.q))} s</b></div>`;
    h += `<div class="row"><span>Couvain</span><b>${eg} œuf${eg > 1 ? 's' : ''} · ${lv} larve${lv > 1 ? 's' : ''} · ${co} cocon${co > 1 ? 's' : ''}</b></div>`;
    h += `<div class="row"><span>Nourrices au travail</span><b>${nurses()}${nurses() ? '' : ' (éclosion très lente)'}</b></div>`;
    h += `<div class="row"><span>Nées dans la colonie</span><b>${c.born} / ${bornCap()}</b></div>`;
    if (!dug(NURSERY)) h += '<p class="hint">Sans pouponnière, la reine ne pond pas.</p>';
    else if (G.ants.length + c.eg.length >= popCap()) h += '<p class="hint">Plus de place : creusez de nouvelles salles pour agrandir la colonie.</p>';
    h += p == null ? '<button type="button" class="evo" disabled><span>Fécondité maximale</span></button>' : `<button type="button" class="evo" data-q="1"${G.money < p ? ' disabled' : ''}><span>Fécondité +1</span><b>${fmt(p)}</b></button>`;
  }
  h += '</div>';
  h += `<div class="sbh">Nouvelles-nées</div><div class="rls def">${RK.map((k) => `<button type="button" data-def="${k}" aria-pressed="${k === (c.def || 'por')}" style="--rc:${ROLES[k].c.join(',')}"><i></i>${ROLES[k].pl}</button>`).join('')}</div>`;
  if (dug(CHAMP) || roleCount('jar')) h += `<div class="sbh">Champignonnière</div><div class="queen"><div class="row"><span>Jardinières au travail</span><b>${G.ants.filter((q) => q.r === 'jar' && q.ug && q.at === CHAMP).length} / ${roleCount('jar')}</b></div><div class="row"><span>Récolte</span><b>${nf1.format(mushRate() * 60)} € / min</b></div>${dug(CHAMP) ? '' : '<p class="hint">La champignonnière n\'est pas encore creusée.</p>'}</div>`;
  h += `<p class="mn">Réserve de la fourmilière : ${c.stock.length} / ${stockCap()} minerais · ${nf0.format(c.mined)} extraits par les mineuses.</p>`;
  if (h !== colKey) { colKey = h; E.shB.innerHTML = h; }
}
function colClick(e) {
  const b = e.target.closest('button'); if (!b || b.disabled) return; buzz(8); sfx.tap();
  const a = G.col.sel != null ? G.ants[G.col.sel] : null;
  if (b.dataset.role && a) setRole(a, b.dataset.role);
  else if (b.dataset.sh) { const [k, d] = b.dataset.sh.split(':'); if (!shiftRole(k, +d)) sfx.nope(); }
  else if (b.dataset.q) { if (buyQueen()) { buzz([10, 30, 10]); gain(0); } else sfx.nope(); }
  else if (b.dataset.def) G.col.def = b.dataset.def;
  colKey = ''; colBody();
}

/* ---------- Galerie de la raffinerie et revenus de fond ---------- */
export function openEco() { sheet('eco'); }
function ecoBody() {
  const l = G.gal.l, o = galOre(), p = galPrice(), [ra, rb] = galReady(), nxt = l < 7 ? GAL.ore(l + 1) : null;
  let h = `<div class="sbh">Galerie de la raffinerie · niveau ${l}</div><div class="queen">`;
  h += `<div class="row"><span>Minerai des niches</span><b><i class="sw" style="--c:rgb(${o.c.join(',')})"></i> ${o.n} · ${fmt(o.v)} pièce</b></div>`;
  h += `<div class="row"><span>Repousse</span><b>${Math.round(GAL.grow(l))} s par niche</b></div>`;
  h += `<div class="row"><span>Niches prêtes</span><b>${ra} / ${rb} à portée</b></div>`;
  h += '<p>Quand un creuseur ne flaire aucun minerai, il file vers la niche libre la plus proche. Plus il descend profond, plus il en atteint.</p>';
  h += p == null ? '<button type="button" class="evo" disabled><span>Galerie au maximum</span></button>' : `<button type="button" class="${nxt ? 'cta' : 'evo'}" data-e="gal"${G.money < p ? ' disabled' : ''}><span>${nxt ? `Filon de ${nxt.n.toLowerCase()}` : 'Repousse plus rapide'}</span><b>${fmt(p)}</b></button>`;
  h += '</div>';
  const c = G.cmp, cp = cmpPrice();
  h += `<div class="sbh">Lombricompost${c.l ? ` · niveau ${c.l}` : ''}</div><div class="queen">`;
  if (!c.l) h += `<p>Vos creuseurs digèrent la terre : un composteur récupère leur engrais et le vend tout seul, même quand ils se reposent.</p><button type="button" class="cta" data-e="cmp"${G.money < cp ? ' disabled' : ''}><span>Installer le composteur</span><b>${fmt(cp)}</b></button>`;
  else {
    h += `<div class="row"><span>Production</span><b>${nf1.format(cmpRate() * 60)} € / min</b></div>`;
    h += `<div class="row"><span>Bouches à nourrir</span><b>${mouths()}</b></div><p>Un ver compte pour 1, une larve 2, une taupe 3, un serpent 6.</p>`;
    h += `<div class="row"><span>Vendu au total</span><b>${fmt(c.tot)}</b></div>`;
    h += cp == null ? '<button type="button" class="evo" disabled><span>Digestion maximale</span></button>' : `<button type="button" class="evo" data-e="cmp"${G.money < cp ? ' disabled' : ''}><span>Digestion +1 (+50 %)</span><b>${fmt(cp)}</b></button>`;
  }
  h += '</div>';
  if (G.hill) h += `<div class="sbh">Champignonnière</div><div class="queen"><div class="row"><span>Récolte des jardinières</span><b>${nf1.format(mushRate() * 60)} € / min</b></div><button type="button" class="evo" data-e="col"><span>Gérer la colonie</span></button></div>`;
  if (h !== colKey) { colKey = h; E.shB.innerHTML = h; }
}
function ecoClick(e) {
  const b = e.target.closest('button'); if (!b || b.disabled) return; buzz(8); sfx.tap();
  const k = b.dataset.e;
  if (k === 'gal') { if (buyGal()) buzz([10, 30, 10]); else sfx.nope(); }
  else if (k === 'cmp') { if (buyCmp()) buzz([10, 30, 10]); else sfx.nope(); }
  else if (k === 'col') { openColony(null); return; }
  colKey = ''; ecoBody();
}

/* ---------- Feuilles ---------- */
let shOpen = false, shKind = '';
function closeSheet() { if (!shOpen) return; shOpen = false; G.col.sel = null; E.sheet.classList.remove('open'); E.sheet.setAttribute('aria-hidden', 'true'); }
function sheet(kind) {
  initAudio(); sfx.tap();
  const row = (a, b) => `<div class="row"><span>${a}</span><b>${b}</b></div>`;
  shKind = kind;
  if (kind === 'chain') { E.shT.textContent = 'Chaîne de production'; E.shI.setAttribute('href', '#i-flow'); E.shB.innerHTML = ''; chainBody(chain()); }
  else if (kind === 'eco') { E.shT.textContent = 'Galerie et revenus'; E.shI.setAttribute('href', '#i-depth'); colKey = ''; ecoBody(); }
  else if (kind === 'colony') { E.shT.textContent = 'Colonie de fourmis'; E.shI.setAttribute('href', '#i-org'); colKey = ''; colBody(); }
  else if (kind === 'stats') {
    E.shT.textContent = 'Statistiques'; E.shI.setAttribute('href', '#i-stats');
    const r = rate();
    E.shB.innerHTML = [
      row('Crédits gagnés au total', fmt(Math.floor(G.st.earned))), row('Revenus (dernière minute)', fmt(Math.round(r)) + ' / min'),
      row('Ventes', nf0.format(G.st.sales)), row('Minerais remontés', nf0.format(G.st.trips)), row('Profondeur record', fm(G.st.maxDepth)),
      row('Minerais découverts', `${G.disc.size} / ${ORES.length}`), row('Stimulations', nf0.format(G.st.boosts)),
      row(`Vers · ${CARRIER.n}s · Larves`, `${G.worms.length} · ${G.snails.length} · ${G.larvae.length}`), row('Taupes · Serpents · Fourmis', `${G.moles.length} · ${G.snakes.length} · ${G.ants.length}`), row('Niveaux ver · escargot · raffinerie', `${G.wormLvl} · ${G.snailLvl} · ${G.forgeLvl}`),
      row('Missions accomplies', `${G.goal} / ${GOALS.length}`),
      row('Souches lancées', nf0.format(G.pr.n)), row('ADN rare (disponible · total)', `${nf0.format(G.pr.a)} · ${nf0.format(G.pr.t)}`),
      row('Événements réussis · fossiles', `${nf0.format(G.st.evok || 0)} · ${nf0.format(G.st.fos || 0)}`),
    ].join('');
  } else if (kind === 'goals') {
    E.shT.textContent = 'Missions'; E.shI.setAttribute('href', '#i-trophy');
    E.shB.innerHTML = GOALS.map((g, i) => {
      const st = i < G.goal ? 'ok' : i === G.goal ? 'cur' : 'lk', [a, b] = g.v(G);
      const sub = i < G.goal ? 'Accomplie' : i === G.goal ? (a >= b ? 'Prime à récupérer' : `${nf0.format(Math.min(a, b))} / ${nf0.format(b)} · ${g.d}`) : g.d;
      return `<div class="mi ${st}"><svg class="i"><use href="#${st === 'ok' ? 'i-check' : st === 'cur' ? 'i-star' : 'i-lock'}"/></svg><div><b>${g.t}</b><small>${sub}</small></div><em>+${fmt(g.r)}</em></div>`;
    }).join('');
    requestAnimationFrame(() => { const c = E.shB.querySelector('.cur'); if (c) E.shB.scrollTop = c.offsetTop - E.shB.offsetTop - 60; });
  } else if (kind === 'admin') {
    E.shT.textContent = 'Mode admin'; E.shI.setAttribute('href', '#i-key');
    const sp = adm.speed();
    E.shB.innerHTML = `<div class="row"><span>Sauvegarde séparée : votre vraie partie n'est pas modifiée.</span></div>
      <div class="ag"><button class="big" data-a="all" type="button">Tout acquérir (caractéristiques 12, 10 vers, 6 ${CARRIER.pl}, 2 larves, 2 taupes, 3 serpents, fourmilière, tous les minerais, 1 M €)</button>
      <button data-a="g3" type="button">+1 000 €</button><button data-a="g5" type="button">+100 000 €</button>
      <button data-a="g7" type="button">+10 M €</button><button data-a="skip" type="button">Valider la mission</button>
      <button data-a="adn" type="button">+5 ADN rare</button><button data-a="ev" type="button">Événement souterrain</button>
      <button data-a="tuto" type="button">Rejouer le tutoriel</button><button data-a="reset" type="button">Repartir de zéro</button>
      <button data-a="core" type="button">Préparer la percée du noyau</button><button data-a="zones" type="button">Zones (toutes débloquées)</button>
      <button class="big wipe" data-a="wipe" type="button">Effacer toutes les sauvegardes (normale, admin, zones) et vider le cache</button></div>
      <div class="sbh">Vitesse du jeu</div><div class="sp">${[1, 2, 5, 10].map((v) => `<button type="button" data-s="${v}" aria-pressed="${v === sp}">×${v}</button>`).join('')}</div>`;
    E.shB.querySelectorAll('[data-a]').forEach((b) => b.addEventListener('click', () => {
      const a = b.dataset.a; buzz(8);
      if (a === 'all') { adm.all(); toast('<svg class="i" style="color:var(--gold);width:24px;height:24px"><use href="#i-key"/></svg><div><b>Tout est acquis</b><span>Chaîne complète et automatique.</span></div>'); }
      else if (a[0] === 'g') { const v = 10 ** +a.slice(1); adm.give(v); gain(v); }
      else if (a === 'skip') { adm.skip(); gKey = ''; }
      else if (a === 'adn') adm.adn(5);
      else if (a === 'ev') { closeSheet(); if (!adm.event()) toast('<div><b>Aucun événement possible</b><span>Il faut un creuseur qui descende à plus de 70 cm.</span></div>'); return; }
      else if (a === 'tuto') { closeSheet(); adm.tuto(); return; }
      else if (a === 'core') { closeSheet(); adm.core(); toast('<svg class="i" style="color:var(--gold);width:24px;height:24px"><use href="#i-key"/></svg><div><b>Percée prête</b><span>Record de profondeur et crédits suffisants : touchez le noyau.</span></div>'); return; }
      else if (a === 'zones') { closeSheet(); adm.zones(); return; }
      else if (a === 'reset') { if (sheet.onReset) sheet.onReset(); return; }
      else if (a === 'wipe') { if (confirm('Effacer toutes les sauvegardes de ce navigateur, y compris votre vraie partie ?')) location.replace(location.pathname + '?admin&purge=all'); return; }
      sfx.claim();
    }));
    E.shB.querySelectorAll('[data-s]').forEach((b) => b.addEventListener('click', () => {
      adm.speed(+b.dataset.s); sfx.tap();
      E.shB.querySelectorAll('[data-s]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    }));
  } else {
    E.shT.textContent = 'Réglages'; E.shI.setAttribute('href', '#i-gear');
    const tg = (id, ic, t, on) => `<div class="row"><span style="display:flex;align-items:center;gap:10px"><svg class="i"><use href="#${ic}"/></svg>${t}</span><button class="tg" id="${id}" type="button" role="switch" aria-checked="${on}" aria-label="${t}"></button></div>`;
    E.shB.innerHTML = tg('tSnd', 'i-sound', 'Son', !isMuted()) + tg('tVib', 'i-vib', 'Vibrations', vib) + bkHtml() + '<button class="danger" id="tReset" type="button">Réinitialiser la progression</button>';
    E.shB.querySelectorAll('[data-bk]').forEach((b) => b.addEventListener('click', () => {
      if (!b.classList.contains('arm')) { b.classList.add('arm'); b.querySelector('small').textContent = 'Toucher encore : la partie actuelle sera gardée en copie'; return; }
      if (restoreBackup(b.dataset.bk)) location.reload();
    }));
    $('#tSnd').addEventListener('click', (e) => { setMuted(!isMuted()); e.currentTarget.setAttribute('aria-checked', String(!isMuted())); });
    $('#tVib').addEventListener('click', (e) => { vib = !vib; try { localStorage.setItem('zl-vib', vib ? '1' : '0'); } catch (x) { /* ignore */ } e.currentTarget.setAttribute('aria-checked', String(vib)); buzz(10); });
    let armT = 0; const rb = $('#tReset');
    rb.addEventListener('click', () => {
      if (!rb.classList.contains('arm')) { rb.classList.add('arm'); rb.textContent = 'Toucher encore pour tout effacer'; clearTimeout(armT); armT = setTimeout(() => { rb.classList.remove('arm'); rb.textContent = 'Réinitialiser la progression'; }, 3000); return; }
      if (sheet.onReset) sheet.onReset();
    });
  }
  shOpen = true; E.sheet.classList.add('open'); E.sheet.setAttribute('aria-hidden', 'false');
}
// Copies de secours : parties mises de côté par une réparation et dernière partie qui a démarré sans erreur.
function bkHtml() {
  const l = backups().slice(0, 4); if (!l.length) return '';
  const when = (t) => (t ? new Date(t).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'date inconnue');
  return '<div class="sbh">Copies de secours</div>' + l.map((b) => `<button class="bk" data-bk="${b.k}" type="button"><b>${b.auto ? 'Dernier démarrage réussi' : 'Partie mise de côté'} · ${fmt(b.m)}</b><small>${when(b.at)} · toucher pour la reprendre</small></button>`).join('');
}
export const onReset = (f) => (sheet.onReset = f);
