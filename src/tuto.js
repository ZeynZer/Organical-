// Tutoriel guidé : un projecteur met en lumière chaque élément (dôme, ver, escargot, raffinerie, mission, labo)
// et attend que le joueur fasse l'action demandée. L'étape en cours est sauvegardée (G.tut, -1 = terminé).
import { LAB_X, FX, CARRIER } from './config.js';
import { G, pat, traitPrice } from './game.js';
import { surfAt } from './world.js';
import { V } from './render.js';
import { isOpen, curView } from './lab.js';
import { fmt } from './util.js';
import { sfx } from './audio.js';

const $ = (s) => document.querySelector(s);
let E = null, api = null, cur = -2, sp = null, dragAt = -1e9, stepT = 0;

// Cible dans le monde : cercle autour d'un point, rayon en unités monde (minimum lisible en pixels).
const world = (x, y, r) => { const R = Math.max(42, r * V.sc); return { x: V.offX + x * V.sc - R, y: (y - V.camY) * V.sc - R, w: 2 * R, h: 2 * R, round: 1 }; };
const dom = (sel, pad = 8) => { const n = $(sel); if (!n || n.hidden) return null; const b = n.getBoundingClientRect(); if (!b.width) return null; return { x: b.left - pad, y: b.top - pad, w: b.width + 2 * pad, h: b.height + 2 * pad, round: 0 }; };
const worm = () => G.worms[0], snail = () => G.snails[0];
// Labo 3D : on entre par le bouton Labo et on touche directement la cuve.
const is3d = () => document.body.classList.contains('nav3d');
const forgeBusy = () => { const f = G.forge; return f.pend > 0 || f.queue.length > 0 || !!f.cur || f.stock.length > 0 || (f.out || 0) > 0; };

const STEPS = [
  { t: 'Bienvenue chez Zeynzer Labs', p: 'Votre laboratoire élève des organismes qui extraient des minerais du sous-sol. Voyons comment tout fonctionne.',
    btn: 'Commencer', tgt: () => world(LAB_X, surfAt(LAB_X) - 40, 62), wy: () => surfAt(LAB_X) - 40 },
  { t: 'Le ver de terre', p: 'C\'est votre foreur. Touchez-le pour l\'envoyer creuser.',
    tgt: () => { const w = worm(); return world(w.hx, surfAt(w.hx) - 4, 24); }, wy: () => surfAt(worm().hx), done: () => worm().st !== 'rest' || G.st.trips > 0 },
  { t: 'Sous la surface', p: 'Le ver creuse une galerie, repère un minerai et le remonte. Faites glisser l\'écran pour explorer, ou restez appuyé pour zoomer.',
    tgt: () => { const w = worm(), q = pat(w.path, w.s); return world(q[0], q[1], 26); }, follow: () => pat(worm().path, worm().s)[1], done: () => G.st.trips > 0 },
  { t: `${CARRIER.n} transporteur`, p: 'Il ramasse le minerai brut au bord du terrier et l\'apporte à la raffinerie. Touchez-le pour l\'accélérer.',
    tgt: () => { const s = snail(); return world(s.x, surfAt(s.x) - 10, 28); }, wy: () => surfAt(snail().x), done: forgeBusy },
  { t: 'La raffinerie', p: () => (G.forge.stock.length ? 'Les lingots sont prêts : touchez la raffinerie pour les vendre.' : 'Elle transforme le brut en lingots. Encore quelques secondes…'),
    tgt: () => world(FX, surfAt(FX) - 52, 62), wy: () => surfAt(FX) - 40, done: () => G.st.sales > 0 },
  { t: 'Les missions', p: 'Chaque mission accomplie rapporte une prime. Touchez la carte pour la récupérer.',
    tgt: () => dom('#goal'), done: () => { const g = $('#goal'); return G.goal > 0 && (g.hidden || !g.classList.contains('done')); } },
  { t: 'Le laboratoire', p: () => (is3d() ? 'Touchez Labo pour entrer dans le laboratoire, où tout s\'améliore.' : 'Touchez Organismes pour entrer dans le labo, où tout s\'améliore.'),
    tgt: () => dom(is3d() ? '.nb[data-go=lab]' : '.nb[data-go=org]', 2), done: () => isOpen() },
  { t: 'La fiche du ver', p: () => (is3d() ? 'Chaque organisme vit dans sa cuve : touchez celle du ver de terre pour l\'ouvrir.' : 'Chaque organisme a sa fiche : touchez la carte du ver de terre pour l\'ouvrir.'),
    tgt: () => (isOpen() ? dom(document.body.classList.contains('in3d') ? '.htag[data-id=worm]' : '.card[data-id=worm]', 6) : null), done: () => curView() === 'fiche' || G.wormLvl >= 2 },
  { t: 'Caractéristiques', p: () => { const c = traitPrice('worm', 'dig'); return G.money >= c ? 'Améliorez le Creusage : le ver creusera plus vite.' : `Améliorez une caractéristique dès que vous aurez ${fmt(c)}.`; },
    tgt: () => (isOpen() && curView() === 'fiche' ? dom('.trait[data-k=dig] .evo', 6) : null), done: () => G.wormLvl >= 2,
    enter: () => setTimeout(() => { const n = $('.trait[data-k=dig]'); n && n.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 350) },
  { t: 'À vous de jouer', p: 'Les missions vous guident pour la suite, et le labo génétique fusionne deux vers en larve. Astuce : restez appuyé sur une zone pour zoomer dessus.', btn: 'Terminer', tgt: () => null },
];

export function initTuto(o) {
  api = o;
  const d = document.createElement('div'); d.id = 'tut'; d.hidden = true;
  d.innerHTML = '<div class="spot"></div><div class="tip gl" role="dialog" aria-live="polite"><small></small><b></b><p></p><div class="ta"><button class="skip" type="button">Passer le tutoriel</button><button class="nx" type="button"></button></div></div>';
  document.body.appendChild(d);
  E = { d, spot: d.querySelector('.spot'), tip: d.querySelector('.tip'), n: d.querySelector('small'), t: d.querySelector('b'), p: d.querySelector('p'), nx: d.querySelector('.nx'), skip: d.querySelector('.skip') };
  E.skip.addEventListener('click', () => { sfx.tap(); end(); });
  E.nx.addEventListener('click', () => { sfx.tap(); next(); });
}
export const tutoActive = () => G.tut >= 0;
export function restartTuto() { G.tut = 0; cur = -2; }
export const noteDrag = () => { dragAt = performance.now(); };
function end() { G.tut = -1; cur = -2; E.d.hidden = true; E.d.classList.remove('in'); }
function next() { G.tut++; if (G.tut >= STEPS.length) end(); }

export function tickTuto(dt, hidden) {
  if (!E) return;
  if (G.tut < 0) { if (!E.d.hidden) end(); return; }
  // Une étape déjà accomplie (partie reprise) est sautée.
  while (G.tut < STEPS.length && STEPS[G.tut].done && STEPS[G.tut].done()) G.tut++;
  if (G.tut >= STEPS.length) { end(); return; }
  const s = STEPS[G.tut];
  if (cur !== G.tut) {
    cur = G.tut; stepT = 0; dragAt = -1e9;
    E.n.textContent = `Étape ${cur + 1} / ${STEPS.length}`; E.t.textContent = s.t;
    E.nx.hidden = !s.btn; E.nx.textContent = s.btn || ''; E.skip.hidden = cur === STEPS.length - 1;
    E.d.hidden = false; requestAnimationFrame(() => E.d.classList.add('in'));
    E.tip.classList.remove('pop'); void E.tip.offsetWidth; E.tip.classList.add('pop');
    if (s.wy) api.camTo(s.wy());
    if (s.enter) s.enter();
  }
  stepT += dt;
  const p = typeof s.p === 'function' ? s.p() : s.p; if (E.p.textContent !== p) E.p.textContent = p;
  // Suivi caméra (le joueur garde la main : un glissé suspend le suivi quelques secondes).
  if (s.follow && performance.now() - dragAt > 3500) api.follow(s.follow());
  E.d.classList.toggle('hide', !!hidden);
  const r = hidden ? null : s.tgt();
  if (r) {
    if (!sp) sp = { ...r };
    const k = Math.min(1, dt * 12); for (const q of ['x', 'y', 'w', 'h']) sp[q] += (r[q] - sp[q]) * k; sp.round = r.round;
    E.spot.style.cssText = `opacity:1;transform:translate(${sp.x.toFixed(1)}px,${sp.y.toFixed(1)}px);width:${sp.w.toFixed(1)}px;height:${sp.h.toFixed(1)}px;border-radius:${r.round ? '50%' : '18px'}`;
  } else { sp = null; E.spot.style.opacity = '0'; }
  // Bulle : au-dessus ou en dessous de la cible, dans la zone libre entre le HUD et la navigation.
  const th = E.tip.offsetHeight, top = 10, bot = V.cssH - (V.insB || 0) - 10;
  let y;
  if (!r) y = (V.cssH - th) / 2;
  else { const cy = r.y + r.h / 2; y = cy > V.cssH * 0.5 ? r.y - th - 14 : r.y + r.h + 14; if (y < top) y = r.y + r.h + 14; if (y + th > bot) y = Math.max(top, r.y - th - 14); }
  E.tip.style.transform = `translateY(${Math.round(Math.max(top, Math.min(bot - th, y)))}px)`;
  if (s.done && s.done()) next();
}
