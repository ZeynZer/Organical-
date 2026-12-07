// Le laboratoire : organismes (liste, fiches détaillées, labo génétique), installations, collection et boutique.
// Il s'ouvre entre les compteurs du haut et la navigation ; chaque onglet de la navigation y mène.
import { G, price, buy, SHOP, shopPrice, buyShop, traitPrice, buyTrait, traitBulk, traitVals, fusionState, doFusion, wormSt, snailSt, larvaSt, taupeSt, serpentSt, setSkin, antSt, owned, mutables, mutTxt, reseq, adnGain, genePrice, geneLvl, buyGene, rebirth, valMult } from './game.js';
import { sfx } from './audio.js';
import { FORGE, AUTO_LVL, HOLES, ORES, TRAITS, FUSIONS, MAX_SNAILS, MAX_LARVAE, MAX_MOLES, MAX_SNAKES, SKINS, PATTERNS, RARITY, MUTS, RESEQ, PRESTIGE, GENOME, CARRIER } from './config.js';
import { drawMole, drawSnake, drawAnt, drawHill } from './fauna.js';
import { fmt, fm, TAU, lin, rrect, rgba, hash, clamp, ease, easeBack } from './util.js';
import { drawWorm, drawLarva, N } from './worm.js';
import { drawSnail } from './snail.js';
import { drawRefinery } from './buildings.js';
import { getK, drawRefined, blitOre } from './sprites.js';

const $ = (s, r = document) => r.querySelector(s);
const vib = (p) => { try { if (localStorage.getItem('zl-vib') !== '0' && navigator.vibrate) navigator.vibrate(p); } catch (e) { /* non pris en charge */ } };
const ORG = [
  { id: 'worm', tab: 'org', name: 'Ver de terre', lat: 'Lumbricus terrestris', col: [110, 230, 255], role: 'Creuse et remonte le brut' },
  { id: 'snail', tab: 'org', name: CARRIER.n, lat: CARRIER.lat, col: [130, 200, 255], role: 'Transporte le brut jusqu\'à la raffinerie' },
  { id: 'larve', tab: 'org', name: 'Larve de hanneton', lat: 'Melolontha melolontha', col: [190, 240, 150], role: 'Creuse profond et ramène plusieurs minerais', fusion: 'larve' },
  { id: 'fourmi', tab: 'org', name: 'Fourmis', lat: 'Lasius niger', col: [230, 170, 120], role: 'Une file d\'ouvrières porte le brut à la raffinerie', fusion: 'fourmi' },
  { id: 'taupe', tab: 'org', name: 'Taupe', lat: 'Talpa europaea', col: [255, 180, 190], role: 'Creuse très profond et récolte des filons entiers', fusion: 'taupe' },
  { id: 'serpent', tab: 'org', name: 'Serpent', lat: 'Zamenis longissimus', col: [150, 245, 190], role: 'Plonge jusqu\'aux roches volcaniques et engloutit des filons entiers', fusion: 'serpent' },
  { id: 'forge', tab: 'ins', name: 'Raffinerie', lat: 'Chambre à plasma, convoyeur et plateau', col: [90, 210, 255], role: 'Transforme le brut en lingots et gemmes' },
];
const HEAD = {
  org: ['Organismes', 'i-org', 'Ouvrez une fiche pour améliorer chaque caractéristique.'],
  ins: ['Améliorations', 'i-up', 'Perfectionnez vos installations.'],
  col: ['Cartes', 'i-cards', 'Les minerais découverts dans les profondeurs.'],
  shop: ['Boutique', 'i-shop', 'Des accélérateurs temporaires, payés en crédits.'],
};
const SHOPI = { bio: 'i-leaf', cat: 'i-bolt' };
const n1 = (v) => v.toFixed(1).replace('.', ',');
// Affichage des valeurs de caractéristiques.
const FMT = {
  worm: { dig: (v) => `${Math.round(v)} cm/s`, dep: fm, len: fm, sense: (v) => `${Math.round(v)} cm` },
  snail: { spd: (v) => `${n1(v)} cm/s`, cap: (v) => `${v} brut` },
  larve: { dig: (v) => `${Math.round(v)} cm/s`, dep: fm, cap: (v) => `${v} minerais` },
  taupe: { dig: (v) => `${Math.round(v)} cm/s`, dep: fm, vein: (v) => `${Math.round(v)} cm` },
  serpent: { dig: (v) => `${Math.round(v)} cm/s`, dep: fm, vein: (v) => `${Math.round(v)} cm` },
  fourmi: { spd: (v) => `${n1(v)} cm/s`, cnt: (v) => `${v} ouvrières` },
};
const SPECIES = ['worm', 'snail', 'larve', 'taupe', 'serpent', 'fourmi'];
const owns = (id) => id === 'worm' || id === 'snail' || owned(id) > 0;
const lvlOf = (sp) => ({ worm: G.wormLvl, snail: G.snailLvl, larve: G.larveLvl, taupe: G.taupeLvl, serpent: G.serpentLvl, fourmi: G.fourmiLvl }[sp]);
const FUS = (id) => FUSIONS.find((f) => f.id === id);
const PN = { worm: 'Ver', snail: CARRIER.n, larve: 'Larve', taupe: 'Taupe', fourmi: 'Fourmis', serpent: 'Serpent' };
// Bouton d'achat : grisé si on ne peut pas payer, avec une jauge de ce qu'on a déjà (cost null : maximum atteint).
function aff(b, cost, have) {
  const mx = cost == null, ok = !mx && have >= cost; b.disabled = !ok; b.classList.toggle('mx', mx);
  const p = mx || ok ? '0%' : Math.max(3, Math.min(99, (have / cost) * 100)).toFixed(1) + '%'; if (b._p !== p) { b._p = p; b.style.setProperty('--p', p); }
}

// Nombre d'achats possibles par onglet, pour les pastilles de la navigation.
export function badges() {
  const can = (p) => (p != null && G.money >= p ? 1 : 0);
  let org = can(price('wormPop')) + can(price('snailPop'));
  for (const sp of SPECIES) if (owns(sp)) for (const t of TRAITS[sp]) org += can(traitPrice(sp, t.k));
  for (const f of FUSIONS) { const fs = fusionState(f.id); if (fs && fs.ok) org++; }
  for (const g of GENOME) { const p = genePrice(g.k); if (p != null && G.pr.a >= p) org++; }
  return { org, ins: can(price('forge')), col: Math.max(0, G.disc.size - G.cardsSeen), shop: 0 };
}

let el, list, open = false, tab = 'org', view = 'list', cur = 'worm', cards = [], dpr = 1, flash = {}, ores = [], shops = [];
export const isOpen = () => open;
// Branchements du labo 3D : il est prévenu de chaque changement de vue, et peut piloter le panneau.
export const hooks = { view: null, m3: false };
const notify = () => hooks.view && hooks.view(tab, view, cur);
export const labState = () => ({ tab, view, cur, fu: FU && { id: FU.id, ch: FU.ch, ph: FU.ph, t0: FU.t0 }, so: SO && { ch: SO.ch, done: SO.done } });
// Navigation demandée depuis la scène 3D (poste touché, balayage).
export function labGo(st, sp) {
  if (!open) return;
  if (st === 'tank') { setTab('org'); if (owns(sp)) openFiche(sp); else openFusion(FUS(sp) ? sp : 'larve'); return; }
  if (st === 'org') { if (tab !== 'org') setTab('org'); else if (view !== 'list') showView('list'); else notify(); return; }
  if (st === 'fusion') { if (tab !== 'org') setTab('org', false); openFusion(FU.id); return; }
  if (st === 'souche') { if (tab !== 'org') setTab('org', false); showView('souche'); return; }
  setTab(st);
}
// Carte de minerai mise en avant (touchée dans la vitrine 3D).
export function focusOre(k) { const n = list.querySelector(`.oc[data-k="${k}"]`); if (!n) return; n.scrollIntoView({ block: 'center', behavior: 'smooth' }); n.classList.remove('hl'); void n.offsetWidth; n.classList.add('hl'); }
export const curTab = () => tab;
// Labo 3D : les blocs de commande sont posés contre les machines (fiche, fusion, souche, raffinerie, boutique).
export const labNodes = () => ({ fiche: sec.fiche, fusion: sec.fusion, souche: sec.souche, shop: sec.shop, forge: cards.find((c) => c.o.id === 'forge').n });
// Étiquette d'une cuve : possédée, niveau, et une amélioration est-elle à portée ?
export function tankInfo(id) {
  if (!owns(id)) { const fs = fusionState(id); return { own: false, can: !!(fs && fs.ok) }; }
  let can = TRAITS[id].some((t) => G.money >= traitPrice(id, t.k));
  if (id === 'worm' || id === 'snail') { const p = price(id === 'worm' ? 'wormPop' : 'snailPop'); can = can || (p != null && G.money >= p); }
  return { own: true, lvl: lvlOf(id), can };
}
export const fusionInfo = () => FUSIONS.some((f) => { const fs = fusionState(f.id); return fs && fs.ok; });
export const curView = () => view;
const sec = {};
let FI = null, FU = null, SO = null; // fiche, fusion, nouvelle souche

export function initLab(onClose) {
  el = $('#lab'); list = $('#labList');
  const card = (o) => `
    <article class="card${o.locked ? ' locked' : ''}" data-id="${o.id}" data-tab="${o.tab}">
      <div class="tank"><canvas></canvas></div>
      <div class="ci">
        <div class="ch"><div><h3>${o.name}</h3><p class="lat">${o.lat}</p></div><span class="lvl${o.locked ? ' lk' : ''}">${o.locked ? 'Verrouillé' : ''}</span></div>
        <p class="role">${o.locked || o.role}</p>
        ${o.locked ? '' : o.id === 'forge'
    ? `<div class="chips"></div><div class="ms"><div class="dots">${'<i></i>'.repeat(AUTO_LVL)}</div><span></span></div><div class="acts"><button class="evo" type="button"></button></div>`
    : '<div class="chips"></div><div class="ms"><span class="pn"></span></div><div class="acts"><button class="evo fiche" type="button"></button></div>'}
      </div>
    </article>`;
  list.innerHTML =
    `<section class="sec orgL" data-tab="org">
      <button class="gene" type="button"><span class="gx"><svg class="i"><use href="#i-dna"/></svg></span><span><b>Labo génétique</b><small>Fusionnez l'ADN de deux organismes pour créer une nouvelle espèce.</small></span><svg class="i nx"><use href="#i-next"/></svg></button>
      <button class="gene sou" type="button"><span class="gx"><svg class="i"><use href="#i-hex"/></svg></span><span><b>Nouvelle souche</b><small></small></span><svg class="i nx"><use href="#i-next"/></svg></button>
      ${ORG.filter((o) => o.tab === 'org').map(card).join('')}
    </section>
    <section class="sec view" data-tab="souche">
      <button class="back" type="button"><svg class="i"><use href="#i-next"/></svg>Organismes</button>
      <div class="adn"><span class="gx"><svg class="i"><use href="#i-dna"/></svg></span><div><small>ADN rare</small><b></b><p></p></div></div>
      <p class="fi so1"></p>
      <div class="kp"><div><b>Conservé</b><span>ADN rare et génome, cartes de minerais, missions, records</span></div><div><b>Remis à zéro</b><span>Crédits, organismes, caractéristiques, raffinerie, sous-sol</span></div></div>
      <button class="hold reb" type="button"><i></i><span>Maintenir pour lancer la souche</span></button>
      <h4 class="gh">Génome <small>Améliorations permanentes, payées en ADN rare</small></h4>
      <div class="traits gen">${GENOME.map((g) => `<div class="trait" data-k="${g.k}"><span class="ti"><svg class="i"><use href="#${g.ic}"/></svg></span><div class="tt"><b>${g.n}<em></em></b><small>${g.d}</small><span class="tv"></span></div><button class="evo" type="button"></button></div>`).join('')}</div>
    </section>
    <section class="sec view" data-tab="fiche">
      <button class="back" type="button"><svg class="i"><use href="#i-next"/></svg>Organismes</button>
      <div class="terra"><canvas></canvas><span class="tlv"></span></div>
      <div class="fh"><div><h3></h3><p class="lat"></p></div><span class="pc"></span></div>
      <div class="auto"></div>
      <div class="mus"></div>
      <div class="robe" hidden></div>
      <div class="bulk" role="radiogroup" aria-label="Quantité achetée"><span>Achat</span><button type="button" data-n="1">×1</button><button type="button" data-n="10">×10</button><button type="button" data-n="max">Max</button></div>
      <div class="traits"></div>
      <div class="acts popA"><button class="pop" type="button"></button></div>
    </section>
    <section class="sec view" data-tab="fusion">
      <button class="back" type="button"><svg class="i"><use href="#i-next"/></svg>Organismes</button>
      <div class="fus"><canvas></canvas><div class="res" hidden><small>Nouvelle espèce</small><b></b><em class="mu"></em><p></p><button class="cta" type="button">Libérer dans la colonie</button></div></div>
      <div class="recipes">${FUSIONS.map((f) => `<button type="button" class="rcp" data-id="${f.id}"><span>${PN[f.a]} + ${PN[f.b]}</span><b>${f.n}</b></button>`).join('')}</div>
      <p class="fi"></p>
      <button class="hold" type="button"><i></i><span>Maintenir pour fusionner</span></button>
    </section>` +
    ORG.filter((o) => o.tab === 'ins').map(card).join('') +
    `<section class="sec" data-tab="col"><p class="ch2"><b id="colN"></b> minerais découverts. Plus on creuse profond, plus ils sont rares et précieux.</p><div class="og">${ORES.map((o) => `<div class="oc" data-k="${o.k}"><canvas></canvas><b></b><span></span></div>`).join('')}</div></section>` +
    `<section class="sec shopL" data-tab="shop">${Object.entries(SHOP).map(([id, s]) => `<article class="shop" data-id="${id}"><span class="si"><svg class="i"><use href="#${SHOPI[id]}"/></svg></span><div><h3>${s.n}</h3><p>${s.d} Durée : ${s.t / 60} min, cumulable.</p><div class="tm"></div><div class="acts"><button class="evo" type="button"></button></div></div></article>`).join('')}</section>`;
  cards = [...list.querySelectorAll('.card')].map((n) => ({ n, o: ORG.find((o) => o.id === n.dataset.id), cv: n.querySelector('canvas') }));
  list.querySelectorAll('.sec').forEach((n) => (sec[n.dataset.tab] = n));
  ores = [...list.querySelectorAll('.oc')].map((n, i) => ({ n, o: ORES[i], cv: n.querySelector('canvas') }));
  shops = [...list.querySelectorAll('.shop')].map((n) => ({ n, id: n.dataset.id }));
  // Cartes d'organismes : la carte entière ouvre la fiche (ou le labo génétique pour une espèce à créer).
  for (const c of cards) {
    if (c.o.locked) continue;
    if (c.o.id === 'forge') {
      c.n.querySelector('.evo').addEventListener('click', () => { if (!buy('forge')) { sfx.nope(); return; } flash.forge = performance.now(); c.n.classList.remove('up'); void c.n.offsetWidth; c.n.classList.add('up'); refresh(); });
      continue;
    }
    c.n.addEventListener('click', () => { sfx.tap(); if (owns(c.o.id)) openFiche(c.o.id); else openFusion(c.o.fusion); });
  }
  $('.gene', list).addEventListener('click', () => { sfx.tap(); openFusion('larve'); });
  list.querySelectorAll('.back').forEach((b) => b.addEventListener('click', () => { sfx.tap(); showView('list'); }));
  for (const s of shops) s.n.querySelector('.evo').addEventListener('click', () => { if (buyShop(s.id)) { s.n.classList.remove('up'); void s.n.offsetWidth; refresh(); } else sfx.nope(); });
  initFiche(); initFusion(); initSouche();
  $('.gene.sou', list).addEventListener('click', () => { sfx.tap(); showView('souche'); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) { if (view !== 'list') showView('list'); else closeLab(); } });
  el._onClose = onClose;
  setInterval(() => open && refresh(), 250);
}
export function setTab(t, anim = true) {
  const ch = t !== tab; tab = t; if (ch) view = 'list';
  const [ti, ic, p] = HEAD[t]; $('#labT').textContent = ti; $('#labP').textContent = p; el.querySelector('.lh use').setAttribute('href', '#' + ic);
  applyView();
  if (t === 'col') drawColl();
  list.scrollTop = 0;
  if (anim && ch) swap();
  if (open) { sizeCanvases(); refresh(); }
  notify();
}
function swap() { list.classList.remove('swap'); void list.offsetWidth; list.classList.add('swap'); }
function applyView() {
  if (hooks.m3) { for (const k in sec) sec[k].hidden = !['fiche', 'fusion', 'souche', 'shop'].includes(k); for (const c of cards) c.n.hidden = c.o.id !== 'forge'; return; }
  const vt = tab === 'org' && view !== 'list' ? view : tab === 'org' ? 'org' : tab;
  for (const c of cards) c.n.hidden = c.o.tab === 'ins' && tab !== 'ins';
  for (const k in sec) sec[k].hidden = k !== vt;
}
export function labRefresh() { applyView(); if (open) refresh(); }
function showView(v) { view = v; applyView(); list.scrollTop = 0; swap(); sizeCanvases(); refresh(); notify(); }
function sizeCanvases() {
  dpr = Math.min(devicePixelRatio || 1, 2.5);
  const fit = (cv, o) => { const r = cv.getBoundingClientRect(); o.w = r.width || o.w || 84; o.h = r.height || o.h || 146; cv.width = Math.round(o.w * dpr); cv.height = Math.round(o.h * dpr); };
  for (const c of cards) if (!c.n.hidden && c.n.offsetParent) fit(c.cv, c);
  if (view === 'fiche') fit(FI.cv, FI);
  if (view === 'fusion') fit(FU.cv, FU);
}
// Ouvre directement la fiche d'un organisme (depuis la chaîne de production) ; en attente si le labo n'est pas encore ouvert.
let pendFiche = null;
export function queueFiche(sp) { if (open) { setTab('org'); if (owns(sp)) openFiche(sp); } else pendFiche = sp; }
export function openLab(t) {
  open = true; G.labSeen = true; el.classList.add('open'); el.setAttribute('aria-hidden', 'false');
  setTab(t || tab, false);
  if (pendFiche && tab === 'org' && owns(pendFiche)) openFiche(pendFiche); pendFiche = null;
  sizeCanvases(); refresh();
}
export function closeLab() { if (!open) return; open = false; hooks.close && hooks.close(); view = 'list'; sfx.glass(); el.classList.remove('open'); el.setAttribute('aria-hidden', 'true'); el._onClose && el._onClose(); }

/* ---------- Fiche d'un organisme ---------- */
function initFiche() {
  const s = sec.fiche;
  FI = { s, cv: $('.terra canvas', s), w: 340, h: 190, sp: 'worm' };
  let bk = '1'; try { bk = localStorage.getItem('zl-bulk') || '1'; } catch (e) { /* stockage indisponible */ }
  const setBulk = (v) => { FI.bulk = v === 'max' ? Infinity : +v; s.querySelectorAll('.bulk button').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.n === v))); try { localStorage.setItem('zl-bulk', v); } catch (e) { /* ignore */ } refresh(); };
  s.querySelectorAll('.bulk button').forEach((b) => { b.setAttribute('role', 'radio'); b.addEventListener('click', () => { sfx.tap(); setBulk(b.dataset.n); }); });
  FI.bulk = 1; setTimeout(() => setBulk(bk), 0);
  $('.pop', s).addEventListener('click', () => {
    if (FUS(FI.sp)) { sfx.tap(); openFusion(FI.sp); return; }
    if (buy(FI.sp === 'worm' ? 'wormPop' : 'snailPop')) { flash.fiche = performance.now(); refresh(); } else sfx.nope();
  });
}
function openFiche(sp) {
  cur = sp; FI.sp = sp; const o = ORG.find((x) => x.id === sp), s = FI.s;
  $('.fh h3', s).textContent = o.name; $('.fh .lat', s).textContent = o.lat;
  $('.traits', s).innerHTML = TRAITS[sp].map((t) => `<div class="trait" data-k="${t.k}"><span class="ti"><svg class="i"><use href="#${t.ic}"/></svg></span><div class="tt"><b>${t.n}<em></em></b><small>${t.d}</small><span class="tv"></span></div><button class="evo" type="button"></button></div>`).join('');
  s.querySelectorAll('.trait').forEach((r) => $('.evo', r).addEventListener('click', () => {
    if (!buyTrait(sp, r.dataset.k, FI.bulk)) { sfx.nope(); return; }
    flash.fiche = performance.now(); vib(10); r.classList.remove('up'); void r.offsetWidth; r.classList.add('up'); refresh();
  }));
  showView('fiche');
}
function refreshFiche() {
  const sp = FI.sp, s = FI.s, L = lvlOf(sp);
  $('.tlv', s).textContent = 'NIV. ' + L;
  $('.pc', s).textContent = sp === 'worm' ? `${G.worms.length} / ${HOLES.length}` : sp === 'snail' ? `${G.snails.length} / ${MAX_SNAILS}` : sp === 'fourmi' ? `${G.ants.length} ouvrières` : `${owned(sp)} / ${FUS(sp).max}`;
  const au = $('.auto', s);
  if (sp === 'worm') { const k = Math.min(AUTO_LVL - 1, G.wormLvl - 1); au.hidden = false; au.innerHTML = G.wormLvl >= AUTO_LVL ? '<b>Autonome</b> : creuse sans qu\'on le lui demande' : `<div class="dots">${Array.from({ length: AUTO_LVL - 1 }, (_, i) => `<i class="${i < k ? 'on' : ''}"></i>`).join('')}</div><span>Autonome après ${AUTO_LVL - 1} améliorations (${k} / ${AUTO_LVL - 1})</span>`; }
  else { au.hidden = false; au.innerHTML = { snail: '<b>Autonome</b> : ramasse le brut tout seul', larve: '<b>Autonome</b> : creuse et livre par le labo', taupe: '<b>Autonome</b> : récolte des filons entiers et livre par le labo', serpent: '<b>Autonome</b> : plonge jusqu\'aux roches volcaniques, ne remonte que la gueule pleine', fourmi: '<b>Autonome</b> : touchez une fourmi pour lui donner un rôle<button type="button" class="colbtn">Gérer la colonie</button>' }[sp]; const cb = $('.colbtn', au); if (cb && !G.hill) cb.remove(); else if (cb) cb.onclick = () => { closeLab(); window.dispatchEvent(new CustomEvent('zl-colony')); }; }
  refreshMus(sp, s); refreshRobe(sp, s);
  for (const r of s.querySelectorAll('.traits .trait')) {
    const k = r.dataset.k, f = FMT[sp][k], bu = FI.bulk === 1 ? { n: 1, cost: traitPrice(sp, k), ok: G.money >= traitPrice(sp, k) } : traitBulk(sp, k, FI.bulk);
    const [a, b] = traitVals(sp, k, bu.n);
    $('em', r).textContent = 'Niv. ' + G.tr[sp][k]; $('.tv', r).innerHTML = `${f(a)} <i>→ ${f(b)}</i>`;
    const bt = $('.evo', r), h = `<span>${bu.n > 1 ? 'Améliorer ×' + bu.n : 'Améliorer'}</span><b>${fmt(bu.cost)}</b>`; if (bt._h !== h) { bt._h = h; bt.innerHTML = h; } aff(bt, bu.cost, G.money); if (!bu.ok) bt.disabled = true;
  }
  const pb = $('.pop', s);
  if (FUS(sp)) { const fs = fusionState(sp); pb.innerHTML = fs.max ? `<span>Maximum atteint</span><b>${FUS(sp).max} / ${FUS(sp).max}</b>` : `<span>Nouvelle fusion</span><b>${fmt(fs.cost)}</b>`; pb.disabled = !!fs.max; }
  else { const pp = price(sp === 'worm' ? 'wormPop' : 'snailPop'); pb.innerHTML = pp == null ? '<span>Population complète</span><b>MAX</b>' : `<span>+1 individu</span><b>${fmt(pp)}</b>`; aff(pb, pp, G.money); }
}

// Étiquette de mutation : rareté en couleur, nom et effet.
function muTag(n, mu) { const R = RARITY[mu.r]; n.style.setProperty('--rc', `rgb(${R.c.join(',')})`); n.innerHTML = `<i>${R.n}</i> ${MUTS[mu.k].n} · ${mutTxt(mu)}`; }
// Mutations des individus d'une espèce, avec re-séquençage contre de l'ADN rare.
function refreshMus(sp, s) {
  const box = $('.mus', s), L = mutables(sp); box.hidden = !L.length; if (!L.length) return;
  const nm = (i) => (sp === 'fourmi' ? 'Fourmilière' : ({ larve: 'Larve ', taupe: 'Taupe ', serpent: 'Serpent ' }[sp]) + (i + 1));
  const h = `<div class="mh"><b>Mutations</b><span>ADN rare : ${G.pr.a}</span></div>` + L.map((w, i) => {
    const mu = w.mu, R = mu ? RARITY[mu.r] : null;
    return `<div class="mu" style="--rc:${R ? `rgb(${R.c.join(',')})` : 'rgba(190,236,255,.5)'}"><span class="rb">${R ? R.n : 'Origine'}</span><div><b>${nm(i)}${mu ? ' · ' + MUTS[mu.k].n : ''}</b><small>${mu ? mutTxt(mu) : 'Souche d\'origine, sans mutation'}</small></div><button class="evo" type="button" data-i="${i}"${G.pr.a < RESEQ ? ' disabled' : ''}><span>${mu ? 'Re-séquencer' : 'Séquencer'}</span><b>${RESEQ} ADN</b></button></div>`;
  }).join('') + (G.pr.t ? '' : '<p class="mn">L\'ADN rare s\'obtient en lançant une nouvelle souche. Un re-séquençage tire une nouvelle mutation, parfois moins bonne.</p>');
  if (box._h === h) return; box._h = h; box.innerHTML = h;
  box.querySelectorAll('.evo').forEach((b) => b.addEventListener('click', () => {
    const mu = reseq(sp, +b.dataset.i); if (!mu) { sfx.nope(); return; }
    flash.fiche = performance.now(); vib(mu.r >= 2 ? [20, 40, 60] : 12); box._h = ''; refresh();
    const row = box.querySelectorAll('.mu')[+b.dataset.i]; if (row) { row.classList.remove('up'); void row.offsetWidth; row.classList.add('up'); }
  }));
}

// Robe des serpents : couleur et motif, gratuits et modifiables à tout moment.
const skinOf = () => (G.snakes[FI.rk] || G.snakes[0] || { rb: [0, 0] }).rb;
function refreshRobe(sp, s) {
  const box = $('.robe', s), on = sp === 'serpent' && G.snakes.length; box.hidden = !on; if (!on) { box._h = ''; return; }
  if (FI.rk == null || FI.rk >= G.snakes.length) FI.rk = 0;
  const h = `<div class="mh"><b>Robe</b><span>Personnalisation gratuite</span></div>` + G.snakes.map((w, i) => `<div class="rw${i === FI.rk ? ' on' : ''}" data-i="${i}"><b>Serpent ${i + 1}<small>${SKINS[w.rb[0]].n} · ${PATTERNS[w.rb[1]].n}</small></b>
    <div class="rsw" role="radiogroup" aria-label="Couleur du serpent ${i + 1}">${SKINS.map((k, j) => `<button type="button" role="radio" aria-checked="${w.rb[0] === j}" aria-label="${k.n}" data-c="${j}" style="--a:rgb(${k.a.join(',')});--p:rgb(${k.p.join(',')});--b:rgb(${k.b.join(',')})"${k.ir ? ' class="ir"' : ''}></button>`).join('')}</div>
    <div class="rpt" role="radiogroup" aria-label="Motif du serpent ${i + 1}">${PATTERNS.map((m, j) => `<button type="button" role="radio" aria-checked="${w.rb[1] === j}" data-m="${j}">${m.n}</button>`).join('')}</div></div>`).join('');
  if (box._h === h) return; box._h = h; box.innerHTML = h;
  box.querySelectorAll('.rw').forEach((r) => {
    const i = +r.dataset.i, w = G.snakes[i];
    r.querySelectorAll('[data-c]').forEach((b) => b.addEventListener('click', () => { FI.rk = i; setSkin(i, +b.dataset.c, w.rb[1]); sfx.tap(); vib(8); flash.fiche = performance.now(); refresh(); }));
    r.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => { FI.rk = i; setSkin(i, w.rb[0], +b.dataset.m); sfx.tap(); vib(8); flash.fiche = performance.now(); refresh(); }));
  });
}
// Serpent enroulé, tête posée au centre (cuves, capsules, aperçus).
function snakeCoil(g, cx, cy, s, T, rb, seed = 0) {
  const Q = []; for (let i = 0; i < 30; i++) { const u = i / 29, a = -1.3 + u * TAU * 1.5 + Math.sin(T * 0.7 + seed) * 0.06, r = (2.6 + u * 11) * s; Q.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.72]); }
  drawSnake(g, Q, T, rb, 2.1 * s, 0, 0.12, seed);
}

/* ---------- Nouvelle souche (prestige) ---------- */
function initSouche() {
  const s = sec.souche; SO = { s, ch: 0, hold: false, done: false, tick: 0 };
  const hb = $('.reb', s), on = (e) => { e.preventDefault(); if (SO.done) return; if (adnGain() < 1) { sfx.nope(); hb.animate([{ translate: '0' }, { translate: '-5px' }, { translate: '5px' }, { translate: '0' }], { duration: 240 }); return; } SO.hold = true; sfx.whoosh(true); };
  const off = () => { SO.hold = false; };
  hb.addEventListener('pointerdown', on); hb.addEventListener('pointerup', off); hb.addEventListener('pointerleave', off); hb.addEventListener('pointercancel', off);
  hb.addEventListener('contextmenu', (e) => e.preventDefault());
  s.querySelectorAll('.gen .trait').forEach((r) => $('.evo', r).addEventListener('click', () => {
    if (!buyGene(r.dataset.k)) { sfx.nope(); return; }
    vib(10); r.classList.remove('up'); void r.offsetWidth; r.classList.add('up'); refresh();
  }));
}
function refreshSouche() {
  const s = SO.s, g = adnGain(), run = G.st.run ?? G.st.earned, nx = Math.pow(g + 1, 2) * PRESTIGE.min;
  $('.adn b', s).textContent = `${G.pr.a} disponible${G.pr.a > 1 ? 's' : ''}`;
  $('.adn p', s).textContent = `${G.pr.t} gagné${G.pr.t > 1 ? 's' : ''} au total · ventes +${Math.round((valMult() - 1) * 100)} % · ${G.pr.n} souche${G.pr.n > 1 ? 's' : ''} lancée${G.pr.n > 1 ? 's' : ''}`;
  $('.so1', s).innerHTML = g >= 1
    ? `La colonie repart de zéro et vous gagnez <b class="g">+${g} ADN rare</b>, soit <b>+${Math.round(g * PRESTIGE.val * 100)} %</b> de plus sur toutes les ventes, pour toujours. Prochain fragment à ${fmt(nx)} gagnés dans cette souche (actuellement ${fmt(Math.floor(run))}).`
    : `Il faut avoir gagné <b class="g">${fmt(PRESTIGE.min)}</b> dans cette souche pour obtenir de l'ADN rare (actuellement ${fmt(Math.floor(run))}). Chaque fragment ajoute <b>+${Math.round(PRESTIGE.val * 100)} %</b> sur toutes les ventes, pour toujours.`;
  const hb = $('.reb', s); hb.disabled = g < 1 && !SO.done; hb.classList.toggle('ready', g >= 1);
  for (const r of s.querySelectorAll('.gen .trait')) {
    const G0 = GENOME.find((x) => x.k === r.dataset.k), L = geneLvl(G0.k), p = genePrice(G0.k);
    $('em', r).textContent = 'Niv. ' + L; $('.tv', r).innerHTML = `${L ? G0.f(L) : 'Aucun'} <i>→ ${p == null ? 'maximum' : G0.f(L + 1)}</i>`;
    const bt = $('.evo', r), h = p == null ? '<span>Maximum</span><b>—</b>' : `<span>Améliorer</span><b>${p} ADN</b>`; if (bt._h !== h) { bt._h = h; bt.innerHTML = h; } aff(bt, p, G.pr.a);
  }
}
function tickSouche(dt) {
  if (SO.done) return;
  if (SO.hold && adnGain() >= 1) { SO.ch = Math.min(1, SO.ch + dt / 2.6); if ((SO.tick -= dt) <= 0) { SO.tick = 0.3 - SO.ch * 0.2; vib(Math.round(8 + SO.ch * 30)); sfx.dig(); } }
  else SO.ch = Math.max(0, SO.ch - dt * 1.6);
  $('.reb i', SO.s).style.transform = `scaleX(${SO.ch})`;
  if (SO.ch >= 1) {
    const g = rebirth(); if (!g) { SO.ch = 0; return; }
    SO.done = true; sfx.rebirth(); vib([40, 60, 120]);
    const ov = document.createElement('div'); ov.className = 'reborn'; ov.innerHTML = `<div><svg class="i"><use href="#i-dna"/></svg><b>Nouvelle souche</b><span>+${g} ADN rare</span></div>`; document.body.appendChild(ov);
    setTimeout(() => location.reload(), 2200);
  }
}

/* ---------- Labo génétique : fusion interactive ---------- */
function initFusion() {
  const s = sec.fusion;
  FU = { s, cv: $('.fus canvas', s), w: 340, h: 300, id: 'larve', ch: 0, hold: false, ph: 'idle', t0: 0, parts: [], tick: 0, res: $('.res', s) };
  s.querySelectorAll('.rcp').forEach((b) => b.addEventListener('click', () => { if (FU.ph !== 'idle') return; sfx.tap(); FU.id = b.dataset.id; refresh(); }));
  const hb = $('.hold', s), on = (e) => { e.preventDefault(); const st = fusionState(FU.id); if (FU.ph !== 'idle') return; if (!st.ok) { sfx.nope(); hb.animate([{ translate: '0' }, { translate: '-5px' }, { translate: '5px' }, { translate: '0' }], { duration: 240 }); return; } FU.hold = true; sfx.whoosh(true); };
  const off = () => { FU.hold = false; };
  hb.addEventListener('pointerdown', on); hb.addEventListener('pointerup', off); hb.addEventListener('pointerleave', off); hb.addEventListener('pointercancel', off);
  hb.addEventListener('contextmenu', (e) => e.preventDefault());
  $('.cta', FU.res).addEventListener('click', () => { sfx.claim(); FU.ph = 'idle'; FU.ch = 0; FU.res.hidden = true; showView('list'); });
}
function openFusion(id) { FU.id = id || 'larve'; if (FU.ph === 'done') { FU.ph = 'idle'; FU.ch = 0; FU.res.hidden = true; } showView('fusion'); }
function refreshFusion() {
  const s = FU.s, st = fusionState(FU.id);
  s.querySelectorAll('.rcp').forEach((b) => { b.classList.toggle('on', b.dataset.id === FU.id); b.classList.toggle('soon', !!FUSIONS.find((f) => f.id === b.dataset.id).soon); });
  const f = st.f, hb = $('.hold', s);
  $('.fi', s).innerHTML = f.soon ? `<b>${f.n}</b> · ${f.d} <em>Séquençage en cours, bientôt disponible.</em>`
    : st.max ? `<b>${f.n}</b> · maximum atteint (${f.max}).`
      : `<b>${f.n}</b> · ${f.d} Coût : <b class="g">${fmt(st.cost)}</b>${st.why ? ` · <em>${st.why}</em>` : ''}`;
  hb.disabled = !st.ok && FU.ph === 'idle'; hb.classList.toggle('ready', st.ok);
}
// Dessin : deux capsules (parents), brins d'ADN qui convergent, chambre de fusion au centre.
function drawFusion(dt, T) {
  const g = FU.cv.getContext('2d'), w = FU.w, h = FU.h, st = fusionState(FU.id), f = st.f;
  // Charge : monte en maintenant, redescend si on lâche.
  if (FU.ph === 'idle') {
    if (FU.hold && st.ok) { FU.ch = Math.min(1, FU.ch + dt / 2.4); if ((FU.tick -= dt) <= 0) { FU.tick = 0.28 - FU.ch * 0.18; vib(Math.round(8 + FU.ch * 30)); sfx.dig(); } }
    else FU.ch = Math.max(0, FU.ch - dt * 1.6);
    if (FU.ch >= 1) {
      const mu = doFusion(FU.id);
      if (mu) { FU.ph = 'done'; FU.t0 = T; FU.hold = false; vib([30, 40, 80]); sfx.evolve(); FU.res.hidden = false; $('b', FU.res).textContent = f.n; $('p', FU.res).textContent = f.d; muTag($('.mu', FU.res), mu); for (let i = 0; i < 90; i++) { const a = Math.random() * TAU, v = 40 + Math.random() * 220; FU.parts.push({ x: w / 2, y: h * 0.44, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 1, c: Math.random() < 0.5 ? [140, 240, 255] : [200, 255, 160] }); } }
      else FU.ch = 0;
    }
  }
  // En 3D, le canevas est caché : la scène 3D montre la fusion, on ne garde que la logique.
  if (hooks.m3) { FU.parts.length = 0; return; }
  const c = easeBack(Math.min(1, FU.ch)) * 0.98, done = FU.ph === 'done', te = done ? T - FU.t0 : 0;
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
  const shake = !done && FU.ch > 0.6 ? (FU.ch - 0.6) * 5 : 0; g.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  // Fond : grille holographique.
  g.fillStyle = lin(g, 0, 0, 0, h, [[0, 'rgba(6,30,46,.9)'], [1, 'rgba(2,10,18,.95)']]); rrect(g, 0, 0, w, h, 18); g.fill();
  g.save(); rrect(g, 0, 0, w, h, 18); g.clip();
  g.strokeStyle = 'rgba(95,227,255,.07)'; g.lineWidth = 1; g.beginPath(); for (let x = (T * 8) % 22; x < w; x += 22) { g.moveTo(x, 0); g.lineTo(x, h); } for (let y = 0; y < h; y += 22) { g.moveTo(0, y); g.lineTo(w, y); } g.stroke();
  const cx = w / 2, cy = h * 0.44, P = [[w * 0.17, cy], [w * 0.83, cy]], R = Math.min(w, h) * 0.17;
  // Brins d'ADN des capsules vers la chambre.
  g.globalCompositeOperation = 'lighter';
  for (const [k, [px, py]] of P.entries()) {
    const sd = k ? -1 : 1, x0 = px + sd * 26, x1 = cx - sd * R * 0.9, L = Math.abs(x1 - x0), amp = 10 + c * 4, sp = T * (3 + c * 12);
    for (const off of [0, Math.PI]) {
      g.strokeStyle = `rgba(${k ? '200,255,160' : '120,235,255'},${0.35 + c * 0.6})`; g.lineWidth = 1.6 + c * 1.4; g.beginPath();
      for (let i = 0; i <= 40; i++) { const u = i / 40, x = x0 + (x1 - x0) * u, y = py + Math.sin(u * 9 - sp * sd + off) * amp * Math.sin(u * Math.PI); i ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.stroke();
    }
    g.lineWidth = 1; g.strokeStyle = `rgba(255,255,255,${0.15 + c * 0.4})`; g.beginPath();
    for (let i = 1; i < 14; i++) { const u = i / 14, x = x0 + (x1 - x0) * u, a = Math.sin(u * 9 - sp * sd) * amp * Math.sin(u * Math.PI), b = Math.sin(u * 9 - sp * sd + Math.PI) * amp * Math.sin(u * Math.PI); g.moveTo(x, py + a); g.lineTo(x, py + b); }
    g.stroke();
    // Particules d'ADN aspirées vers le centre.
    if (!done && Math.random() < c * 1.4) FU.parts.push({ x: px, y: py + (Math.random() - 0.5) * 30, tx: cx, ty: cy, l: 1, s: 1, c: k ? [200, 255, 160] : [120, 235, 255] });
  }
  for (let i = FU.parts.length - 1; i >= 0; i--) {
    const p = FU.parts[i];
    if (p.tx != null) { p.x += (p.tx - p.x) * dt * 3.2; p.y += (p.ty - p.y) * dt * 3.2 + Math.sin(T * 9 + i) * 0.6; if (Math.hypot(p.tx - p.x, p.ty - p.y) < 6) p.l = 0; }
    else { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.96; p.vy *= 0.96; p.l -= dt * 0.8; }
    if (p.l <= 0) { FU.parts.splice(i, 1); continue; }
    const gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, 7); gr.addColorStop(0, rgba(p.c, 0.8 * p.l)); gr.addColorStop(1, rgba(p.c, 0)); g.fillStyle = gr; g.fillRect(p.x - 7, p.y - 7, 14, 14);
  }
  // Chambre de fusion.
  const core = done ? 1 : c, pr = R * (0.55 + core * 0.35);
  let gr = g.createRadialGradient(cx, cy, 0, cx, cy, R * 1.8); gr.addColorStop(0, `rgba(160,245,255,${0.25 + core * 0.55})`); gr.addColorStop(0.5, `rgba(60,190,255,${0.1 + core * 0.25})`); gr.addColorStop(1, 'rgba(60,190,255,0)'); g.fillStyle = gr; g.fillRect(cx - R * 2, cy - R * 2, R * 4, R * 4);
  g.globalCompositeOperation = 'source-over';
  for (let k = 0; k < 3; k++) {
    const rr = R * (1 + k * 0.16), a0 = T * (0.6 + c * 5) * (k % 2 ? -1 : 1) + k;
    g.strokeStyle = `rgba(110,230,255,${0.5 - k * 0.12 + c * 0.3})`; g.lineWidth = 2 - k * 0.5;
    for (let s = 0; s < 6; s++) { g.beginPath(); g.arc(cx, cy, rr, a0 + (s / 6) * TAU, a0 + (s / 6) * TAU + 0.6); g.stroke(); }
  }
  g.fillStyle = lin(g, cx, cy - pr, cx, cy + pr, [[0, 'rgba(200,250,255,.25)'], [1, 'rgba(20,80,110,.4)']]); g.beginPath(); g.arc(cx, cy, pr, 0, TAU); g.fill();
  g.strokeStyle = 'rgba(220,255,255,.5)'; g.lineWidth = 1; g.stroke();
  // Capsules des parents.
  for (const [k, [px, py]] of P.entries()) {
    const sp = k ? f.b : f.a, have = owned(sp) >= (sp === 'worm' && f.a === f.b ? (f.need || 1) : 1);
    const cw = 44, chh = 92, x = px - cw / 2, y = py - chh / 2;
    rrect(g, x, y, cw, chh, 14); g.fillStyle = lin(g, 0, y, 0, y + chh, [[0, 'rgba(120,230,255,.12)'], [1, 'rgba(10,60,90,.55)']]); g.fill();
    g.save(); rrect(g, x, y, cw, chh, 14); g.clip();
    const sc = done ? 0 : 1 - c * 0.85;
    if (sc > 0.02) { g.globalAlpha = have ? 1 : 0.35; specimenAt(g, sp, px, py, sc, T, k); g.globalAlpha = 1; }
    if (!have && !f.soon) { g.fillStyle = 'rgba(255,140,140,.8)'; g.font = '700 11px "Exo 2",sans-serif'; g.textAlign = 'center'; g.fillText('MANQUANT', px, y + chh - 10); }
    g.restore();
    rrect(g, x, y, cw, chh, 14); g.strokeStyle = `rgba(160,240,255,${0.35 + c * 0.5})`; g.lineWidth = 1.2; g.stroke();
    const met = (yy) => { rrect(g, x - 3, yy, cw + 6, 8, 3); g.fillStyle = lin(g, 0, yy, 0, yy + 8, [[0, '#e6eef0'], [1, '#56656a']]); g.fill(); };
    met(y - 5); met(y + chh - 3);
    g.fillStyle = 'rgba(190,236,255,.8)'; g.font = '600 10px "Exo 2",sans-serif'; g.textAlign = 'center'; g.fillText(sp === 'worm' ? 'VER' : sp === 'snail' ? CARRIER.n.toUpperCase() : 'LARVE', px, y + chh + 18);
  }
  // Résultat : l'espèce créée apparaît dans la chambre.
  if (done || f.soon) {
    const e = done ? easeBack(clamp(te / 0.9, 0, 1)) : 1;
    g.save(); g.globalAlpha = done ? 1 : 0.18; specimenAt(g, f.id, cx, cy, e * 1.25, T, 2); g.restore();
    if (f.soon) { g.fillStyle = 'rgba(190,236,255,.85)'; g.font = '700 22px "Exo 2",sans-serif'; g.textAlign = 'center'; g.fillText('?', cx, cy + 8); }
  }
  if (done && te < 0.6) { g.fillStyle = `rgba(230,255,255,${0.9 * (1 - te / 0.6)})`; g.fillRect(0, 0, w, h); g.strokeStyle = `rgba(160,245,255,${1 - te / 0.6})`; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, R + ease(te / 0.6) * w * 0.6, 0, TAU); g.stroke(); }
  // Jauge de charge.
  if (!done && FU.ch > 0) { g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.arc(cx, cy, R * 1.42, -Math.PI / 2, -Math.PI / 2 + FU.ch * TAU); g.stroke(); g.lineCap = 'butt'; }
  g.restore();
  $('.hold i', FU.s).style.transform = `scaleX(${FU.ch})`;
}
// Un organisme dessiné à une position et une échelle données (capsules, chambre).
export function specimenAt(g, id, x, y, s, T, seed) {
  g.save(); g.translate(x, y); g.scale(s, s);
  if (id === 'worm') { const Q = []; for (let j = 0; j < N; j++) Q.push([Math.sin(j * 0.42 + T * 1.6 + seed) * 6, -34 + j * 4.3]); drawWorm(g, Q, T * 4, T, 0, 2.6); }
  else if (id === 'larve') { const Q = [], br = 1 + Math.sin(T * 2) * 0.04; for (let j = 0; j < 11; j++) { const a = -0.6 + j * 0.44; Q.push([Math.cos(a) * 13 * br, Math.sin(a) * 13 * br]); } drawLarva(g, Q, T * 2, T, 0, 4.6); }
  else if (id === 'snail') drawSnail(g, -2, 10, 1, T * 1.6, T, null, getK(), 0.9);
  else if (id === 'taupe') drawMole(g, 0, 0, Math.sin(T * 1.2) * 0.12, T * 3, T, 1.6);
  else if (id === 'serpent') snakeCoil(g, 0, 0, 1.25, T, [seed > 1 ? 1 : 0, 0], seed);
  else if (id === 'fourmi') { for (let k = 0; k < 3; k++) drawAnt(g, -14 + k * 14, 12 - k * 9 + Math.sin(T * 2 + k) * 1.2, 1, T * 9 + k * 2, 2.4); }
  else { g.fillStyle = 'rgba(190,236,255,.25)'; g.beginPath(); g.ellipse(0, 0, 16, 10, 0, 0, TAU); g.fill(); }
  g.restore();
}

/* ---------- Terrarium de la fiche ---------- */
function drawTerra(T) {
  const g = FI.cv.getContext('2d'), w = FI.w, h = FI.h, sp = FI.sp, fl = flash.fiche ? Math.max(0, 1 - (performance.now() - flash.fiche) / 900) : 0;
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
  g.save(); rrect(g, 0, 0, w, h, 18); g.clip();
  const gy = sp === 'snail' || sp === 'fourmi' ? h * 0.72 : sp === 'worm' || sp === 'taupe' || sp === 'serpent' ? h * 0.2 : -10;
  g.fillStyle = lin(g, 0, 0, 0, gy, [[0, '#0b2a40'], [1, '#2d6b7c']]); g.fillRect(0, 0, w, Math.max(0, gy));
  g.fillStyle = lin(g, 0, gy, 0, h, [[0, '#4a3020'], [0.5, '#2c1c12'], [1, '#170e08']]); g.fillRect(0, gy, w, h - gy);
  for (let i = 0; i < 160; i++) { const x = hash(i, 1) * w, y = gy + 4 + hash(i, 2) * (h - gy), r = 0.6 + hash(i, 3) * 1.8; g.fillStyle = `rgba(${hash(i, 4) < 0.5 ? '210,170,120' : '10,6,3'},${0.15 + hash(i, 5) * 0.25})`; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
  g.strokeStyle = 'rgba(255,220,170,.06)'; g.lineWidth = 2; for (let k = 0; k < 4; k++) { g.beginPath(); for (let x = 0; x <= w; x += 8) { const y = gy + 30 + k * 34 + Math.sin(x * 0.03 + k) * 5; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
  if (gy > 0) { g.strokeStyle = '#4f8a3a'; g.lineWidth = 1.2; g.beginPath(); for (let x = 2; x < w; x += 3) { const hh = 4 + hash(x, 9) * 8 + Math.sin(T * 1.4 + x * 0.05) * 1.5; g.moveTo(x, gy + 1); g.lineTo(x + 1.5, gy - hh); } g.stroke(); }
  const k = h / 70;
  if (sp === 'worm') {
    // Galerie en boucle, le ver la parcourt.
    const cur = (u) => [w / 2 + Math.sin(u) * w * 0.33, gy + (h - gy) * 0.52 + Math.sin(u * 2) * (h - gy) * 0.24];
    g.strokeStyle = 'rgba(8,4,2,.75)'; g.lineWidth = 9 * k; g.lineCap = 'round'; g.beginPath(); for (let i = 0; i <= 80; i++) { const p = cur((i / 80) * TAU); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); } g.closePath(); g.stroke();
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 26; i++) { const p = cur((i / 26) * TAU), a = 0.2 + 0.5 * Math.max(0, Math.sin(i * 0.6 - T * 3)); g.fillStyle = `rgba(110,225,255,${a * 0.6})`; g.beginPath(); g.arc(p[0], p[1], 1.4, 0, TAU); g.fill(); }
    g.globalCompositeOperation = 'source-over';
    const u0 = T * (0.35 + wormSt().run / 400), Q = []; for (let j = 0; j < N; j++) Q.push(cur(u0 - j * 0.07));
    drawWorm(g, Q, T * 6, T, 0, 3.4 * k, 1);
  } else if (sp === 'snail') {
    const x = w / 2 + Math.sin(T * 0.25 * (snailSt().spd / 10)) * w * 0.3, dir = Math.cos(T * 0.25 * (snailSt().spd / 10)) >= 0 ? 1 : -1;
    drawSnail(g, x, gy - 2, dir, T * 2, T, null, getK(), k * 1.15);
  } else if (sp === 'taupe') {
    // La taupe file dans une large galerie en boucle.
    const cur = (u) => [w / 2 + Math.cos(u) * w * 0.32, gy + (h - gy) * 0.5 + Math.sin(u) * (h - gy) * 0.26];
    g.strokeStyle = 'rgba(8,4,2,.78)'; g.lineWidth = 14 * k; g.lineCap = 'round'; g.beginPath(); for (let i = 0; i <= 60; i++) { const p = cur((i / 60) * TAU); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); } g.stroke();
    const u = T * (0.3 + taupeSt().run / 500), p = cur(u), q = cur(u + 0.05);
    drawMole(g, p[0], p[1], Math.atan2(q[1] - p[1], q[0] - p[0]), T * 6, T, 1.55 * k);
    for (let i = 0; i < 3; i++) { const e = ((T * 2 + i / 3) % 1), b = cur(u - 0.1); g.fillStyle = `rgba(150,110,80,${0.6 * (1 - e)})`; g.beginPath(); g.arc(b[0] + (hash(i, 7) - 0.5) * 16 * e, b[1] - 10 * e * k, 1.4 * k, 0, TAU); g.fill(); }
  } else if (sp === 'serpent') {
    // Le serpent ondule dans une galerie étroite en huit, la langue en éclaireur.
    const cur = (u) => [w / 2 + Math.sin(u) * w * 0.36, gy + (h - gy) * 0.5 + Math.sin(u * 2) * (h - gy) * 0.28];
    g.strokeStyle = 'rgba(8,4,2,.78)'; g.lineWidth = 8 * k; g.lineCap = 'round'; g.beginPath(); for (let i = 0; i <= 90; i++) { const p = cur((i / 90) * TAU); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); } g.stroke();
    const u0 = T * (0.25 + serpentSt().run / 900), Q = []; for (let j = 0; j < 30; j++) Q.push(cur(u0 - j * 0.045));
    drawSnake(g, Q, T, skinOf(), 2.6 * k, 0, 0.8, 0);
  } else if (sp === 'fourmi') {
    // Fourmilière à gauche, file d'ouvrières qui rapportent des minerais.
    g.save(); g.translate(w * 0.16, gy + 1); g.scale(k * 1.6, k * 1.6); drawHill(g, 0, 0, T, 0); g.restore();
    const n = Math.min(9, antSt().n), sp2 = antSt().spd;
    for (let i = 0; i < n; i++) {
      const u = ((T * sp2 * 0.012 + i / n) % 1), out = u < 0.5, f = out ? u * 2 : (1 - u) * 2, x = w * 0.26 + f * w * 0.66;
      drawAnt(g, x, gy - 1 + (out ? 0 : 3 * k * 0.3), out ? 1 : -1, T * 14 + i * 2, 1.25 * k);
      if (!out) blitOre(g, 'raw', ORES[i % 3], x - 3 * k, gy - 5.5 * k, 2.3 * k, i);
    }
  } else {
    // Loge ovale, la larve respire et mâche.
    const cx = w / 2, cy = h * 0.52; g.fillStyle = 'rgba(8,4,2,.7)'; g.beginPath(); g.ellipse(cx, cy, 30 * k, 22 * k, 0, 0, TAU); g.fill();
    const Q = [], br = 1 + Math.sin(T * 1.6) * 0.05; for (let j = 0; j < 11; j++) { const a = -0.5 + j * 0.45 + Math.sin(T * 0.6) * 0.08; Q.push([cx + Math.cos(a) * 15 * k * br, cy + Math.sin(a) * 13 * k * br]); }
    drawLarva(g, Q, T * 2, T, 0, 5 * k, 1);
  }
  if (fl > 0) { g.globalCompositeOperation = 'lighter'; const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.6); gr.addColorStop(0, `rgba(140,240,255,${fl * 0.5})`); gr.addColorStop(1, 'rgba(140,240,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over'; }
  g.restore();
}

/* ---------- Collection ---------- */
function drawColl() {
  dpr = Math.min(devicePixelRatio || 1, 2.5);
  $('#colN').textContent = `${G.disc.size} / ${ORES.length}`;
  const fresh = new Set([...G.disc].slice(G.cardsSeen));
  for (const c of ores) {
    const has = G.disc.has(c.o.k), w = 62, h = 62;
    c.cv.width = Math.round(w * dpr); c.cv.height = Math.round(h * dpr);
    const g = c.cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    c.n.classList.toggle('lk', !has); c.n.classList.toggle('new', fresh.has(c.o.k));
    c.n.querySelector('b').textContent = has ? c.o.n : '???';
    c.n.querySelector('span').textContent = has ? fmt(c.o.v) + ' / unité' : (c.o.d ? 'Sous ' + fm(c.o.d) : 'En surface');
    if (has) {
      const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.5); gr.addColorStop(0, rgba(c.o.c, 0.5)); gr.addColorStop(1, rgba(c.o.c, 0)); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      drawRefined(g, w / 2, h / 2, w * 0.27, c.o);
    } else { g.strokeStyle = 'rgba(110,225,255,.3)'; g.setLineDash([2, 3]); g.lineWidth = 1; g.beginPath(); g.moveTo(w / 2, h * 0.24); g.lineTo(w * 0.74, h / 2); g.lineTo(w / 2, h * 0.76); g.lineTo(w * 0.26, h / 2); g.closePath(); g.stroke(); g.setLineDash([]); }
  }
  // Les cartes sont vues : la pastille s'éteint, la surbrillance reste jusqu'à la prochaine ouverture.
  if (open) G.cardsSeen = G.disc.size;
}

const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function refresh() {
  if (hooks.m3) { if (view === 'fiche') refreshFiche(); refreshFusion(); refreshSouche(); }
  else {
    if (tab === 'org' && view === 'fiche') refreshFiche();
    if (tab === 'org' && view === 'fusion') refreshFusion();
    if (tab === 'org' && view === 'souche') refreshSouche();
  }
  if (tab === 'org' && view === 'list') { const g = adnGain(), b = $('.gene.sou small', list); b.textContent = g >= 1 ? `Repartez de zéro contre +${g} ADN rare et des bonus permanents.` : G.pr.t ? `${G.pr.a} ADN rare · génome et bonus permanents` : `Repartez de zéro contre de l'ADN rare (dès ${fmt(PRESTIGE.min)} gagnés).`; $('.gene.sou', list).classList.toggle('rdy', g >= 1); }
  for (const c of cards) {
    if (c.o.locked || c.n.hidden || !c.n.offsetParent) continue;
    const n = c.n;
    if (c.o.id === 'forge') {
      const L = G.forgeLvl, a = FORGE(L), b = FORGE(L + 1);
      n.querySelector('.lvl').textContent = 'NIV. ' + L;
      n.querySelector('.chips').innerHTML = [['Raffinage', `${n1(a.t)} s / pièce`, `${n1(b.t)} s`], ['Vente', a.auto ? 'Automatique' : 'À la main', b.auto ? 'Automatique' : 'À la main']].map((r) => `<div class="chip"><span>${r[0]}</span><b>${r[1]}</b><em>${r[2] === r[1] ? '' : '→ ' + r[2]}</em></div>`).join('');
      n.querySelectorAll('.dots i').forEach((dot, i) => dot.classList.toggle('on', i < L));
      n.querySelector('.ms span').textContent = a.auto ? 'Vend toute seule dès qu\'un lot est prêt' : `Vente automatique au niveau ${AUTO_LVL}`;
      const pe = price('forge'), eb = n.querySelector('.evo'); eb.innerHTML = `<span>Évoluer</span><b>${fmt(pe)}</b>`; aff(eb, pe, G.money);
      continue;
    }
    const id = c.o.id, has = owns(id), fb = n.querySelector('.fiche');
    n.classList.toggle('egg', !has);
    if (id === 'worm') { const s = wormSt(); n.querySelector('.lvl').textContent = 'NIV. ' + G.wormLvl; chips(n, [['Creusage', `${Math.round(s.dig)} cm/s`], ['Profondeur', fm(s.dep)]]); n.querySelector('.pn').textContent = `${G.worms.length} / ${HOLES.length} vers${G.wormLvl >= AUTO_LVL ? ' · autonomes' : ''}`; }
    else if (id === 'snail') { const s = snailSt(); n.querySelector('.lvl').textContent = 'NIV. ' + G.snailLvl; chips(n, [['Vitesse', `${n1(s.spd)} cm/s`], ['Charge', `${s.cap} brut`]]); n.querySelector('.pn').textContent = `${G.snails.length} / ${MAX_SNAILS} ${CARRIER.pl}`; }
    else if (has) {
      n.querySelector('.lvl').textContent = 'NIV. ' + lvlOf(id);
      if (id === 'larve') { const s = larvaSt(); chips(n, [['Profondeur', fm(s.dep)], ['Charge', `${s.cap} minerais`]]); n.querySelector('.pn').textContent = `${G.larvae.length} / ${MAX_LARVAE} larves`; }
      else if (id === 'serpent') { const s = serpentSt(); chips(n, [['Profondeur', fm(s.dep)], ['Gueule', `${s.cap} minerais`]]); n.querySelector('.pn').textContent = `${G.snakes.length} / ${MAX_SNAKES} serpents`; }
      else if (id === 'taupe') { const s = taupeSt(); chips(n, [['Profondeur', fm(s.dep)], ['Filon', `${Math.round(s.vein)} cm · ${s.cap} max`]]); n.querySelector('.pn').textContent = `${G.moles.length} / ${MAX_MOLES} taupes`; }
      else { const s = antSt(); chips(n, [['Vitesse', `${n1(s.spd)} cm/s`], ['Ouvrières', `${s.n}`]]); n.querySelector('.pn').textContent = '1 fourmilière'; }
    } else {
      const f = FUS(id), nm = (x) => PN[x];
      n.querySelector('.lvl').textContent = 'À CRÉER'; chips(n, [['Fusion', `${nm(f.a)} + ${nm(f.b)}`], ['Coût', fmt(f.cost[0])]]); n.querySelector('.pn').textContent = 'Obtenue par fusion génétique';
    }
    fb.innerHTML = has ? '<span>Fiche et améliorations</span><svg class="i"><use href="#i-next"/></svg>' : '<span>Labo génétique</span><svg class="i"><use href="#i-dna"/></svg>';
  }
  for (const s of shops) {
    if (!s.n.offsetParent) continue;
    const p = shopPrice(s.id), b = s.n.querySelector('.evo'), t = G.buf[s.id];
    b.innerHTML = `<span>${t > 0 ? 'Prolonger' : 'Activer'}</span><b>${fmt(p)}</b>`; aff(b, t >= SHOP[s.id].t * 3 - 1 ? null : p, G.money);
    s.n.querySelector('.tm').textContent = t > 0 ? 'Actif · ' + mmss(t) + ' restantes' : '';
  }
}
function chips(n, rows) { const h = rows.map((r) => `<div class="chip"><span>${r[0]}</span><b>${r[1]}</b></div>`).join(''); const c = n.querySelector('.chips'); if (c._h !== h) { c._h = h; c.innerHTML = h; } }

/* ---------- Cuves des cartes ---------- */
export function specimen(g, id, w, h, T, y0, th) {
  if (id === 'worm') {
    const Q = []; for (let j = 0; j < N; j++) Q.push([w / 2 + Math.sin(j * 0.42 + T * 1.4) * w * 0.13, y0 + 20 + j * ((th - 44) / N) + Math.sin(T * 0.8) * 2]);
    drawWorm(g, Q, T * 4, T, 0, w * 0.052);
  } else if (id === 'snail') {
    drawSnail(g, w / 2 - 3, y0 + th * 0.62 + Math.sin(T * 0.9) * 2.5, 1, T * 1.6, T, null, getK(), w / 46);
  } else if (id === 'forge') {
    g.save(); g.translate(w / 2 + 2, y0 + th - 8); g.scale(w / 92, w / 92); drawRefinery(g, 0, 0, T, G.forge); g.restore();
  } else if (id === 'taupe' && G.moles.length) {
    drawMole(g, w / 2, y0 + th * 0.55 + Math.sin(T * 0.8) * 2, -Math.PI / 2 + Math.sin(T * 0.7) * 0.15, T * 2, T, w / 26);
  } else if (id === 'serpent' && G.snakes.length) {
    snakeCoil(g, w / 2, y0 + th * 0.55 + Math.sin(T * 0.8) * 2, w / 27, T, G.snakes[(FI && FI.rk) || 0].rb, 0);
  } else if (id === 'fourmi' && G.hill) {
    for (let k = 0; k < 3; k++) { const yy = y0 + th * (0.3 + k * 0.22), p = ((T * 0.3 + k * 0.33) % 1), xx = 12 + p * (w - 24); drawAnt(g, xx, yy, 1, T * 10 + k, w / 26); }
  } else if (id === 'larve' && G.larvae.length) {
    const Q = [], cx = w / 2, cy = y0 + th * 0.5 + Math.sin(T * 0.8) * 2; for (let j = 0; j < 11; j++) { const a = -0.5 + j * 0.45; Q.push([cx + Math.cos(a) * w * 0.2, cy + Math.sin(a) * w * 0.18]); }
    drawLarva(g, Q, T * 2, T, 0, w * 0.07);
  } else {
    g.save(); g.translate(w / 2, y0 + th * 0.5 + Math.sin(T * 0.8) * 2); g.fillStyle = 'rgba(4,14,16,.82)'; g.strokeStyle = 'rgba(4,14,16,.82)'; g.lineCap = 'round';
    if (id === 'larve') { g.lineWidth = w * 0.17; g.beginPath(); g.arc(0, 0, w * 0.17, 0.5, 5.1); g.stroke(); g.beginPath(); g.arc(w * 0.17 * Math.cos(5.1), w * 0.17 * Math.sin(5.1), w * 0.07, 0, TAU); g.fill(); }
    else if (id === 'fourmi') { for (let k = 0; k < 3; k++) { g.save(); g.translate(0, (k - 1) * h * 0.18); g.rotate(-0.2 + k * 0.2); for (const [x, r] of [[-7, 4.4], [0, 2.6], [6, 3]]) { g.beginPath(); g.ellipse(x, 0, r, r * 0.72, 0, 0, TAU); g.fill(); } g.lineWidth = 0.9; g.beginPath(); for (const s of [-1, 0, 1]) { g.moveTo(s * 2, 0); g.lineTo(s * 4 - 1, 5); g.moveTo(s * 2, 0); g.lineTo(s * 4 - 1, -5); } g.moveTo(8, -1); g.lineTo(12, -5); g.stroke(); g.restore(); } }
    else if (id === 'serpent') { g.lineWidth = w * 0.075; g.beginPath(); for (let i = 0; i <= 40; i++) { const u = i / 40, x = (u - 0.5) * w * 0.62, y = Math.sin(u * TAU * 1.2) * w * 0.12 * (0.4 + u * 0.6); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); g.beginPath(); g.ellipse(w * 0.33, Math.sin(TAU * 1.2) * w * 0.12, w * 0.07, w * 0.05, 0, 0, TAU); g.fill(); }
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
let lastT = 0;
export function tickLab(T) {
  if (!open) return; const now = performance.now() / 1000, dt = Math.min(0.05, Math.max(0, now - lastT)); lastT = now;
  // En 3D, les dessins sont faits par la scène : on ne garde que la logique (maintien des boutons).
  if (hooks.m3) { drawFusion(dt, T); tickSouche(dt); return; }
  if (tab === 'org' && view === 'fiche') drawTerra(T);
  else if (tab === 'org' && view === 'fusion') drawFusion(dt, T);
  else if (tab === 'org' && view === 'souche') tickSouche(dt);
  else for (const c of cards) if (!c.n.hidden && c.n.offsetParent && c.w) drawTank(c, T);
}
