// HUD : compteurs du haut, mission, effets actifs, navigation, feuilles (statistiques, missions, réglages), notifications.
// Toutes les valeurs affichées viennent de l'état réel du jeu.
import { ORES, FORGE } from './config.js';
import { fmt, fm, clamp } from './util.js';
import { G, rate, recRate, claimGoal, SHOP, chain, sell } from './game.js';
import { GOALS, goalState } from './goals.js';
import { sfx, setMuted, isMuted, initAudio } from './audio.js';
import { badges, queueFiche } from './lab.js';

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
  E.nbs.forEach((b) => b.addEventListener('click', () => { initAudio(); sfx.tap(); const g = b.dataset.go; if (g === 'goals' || g === 'set') { sheet(g); return; } onNav(g); }));
  E.goal.addEventListener('click', (e) => { const dg = +E.goal.dataset.drag || 0; delete E.goal.dataset.drag; if (Date.now() - dg < 600) return; claim(e); });
  $('#bStats').addEventListener('click', () => sheet('stats'));
  E.recC = $('#recC'); E.recC.addEventListener('click', () => sheet('chain')); E.recC.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') sheet('chain'); });
  // Actions du panneau de production (délégation : le contenu est redessiné en continu).
  E.shB.addEventListener('click', (e) => {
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
  const vis = (b) => b.offsetWidth > 0, j = E.nbs.findIndex((b) => b.dataset.go === t && vis(b)), i = Math.max(0, j >= 0 ? j : E.nbs.findIndex(vis)), b = E.nbs[i];
  E.nbs.forEach((n, k) => n.classList.toggle('on', k === i));
  if (!anim) E.hl.style.transition = 'none';
  E.hl.style.width = b.offsetWidth + 'px'; E.hl.style.transform = `translateX(${b.offsetLeft}px)`;
  if (!anim) { void E.hl.offsetWidth; E.hl.style.transition = ''; }
}

/* ---------- Compteurs ---------- */
let disp = 0, shown = '', slow = 0, gKey = '', warnT = 0;
export function hudFrame(dt) {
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
  E.goal.hidden = false; E.goal.classList.toggle('done', g.done);
  E.gt.textContent = g.t; E.gd.textContent = g.done ? 'Touchez pour récupérer la prime' : g.d;
  E.gbar.style.transform = `scaleX(${g.b ? clamp(g.a / g.b, 0, 1) : 0})`;
  E.gbl.textContent = g.b >= 1000 ? `${nf0.format(g.a)} / ${nf0.format(g.b)}` : `${g.a} / ${g.b}`;
  E.gr.textContent = '+' + fmt(g.r);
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
  const nd = G.worms.length + G.larvae.length + G.moles.length;
  let h = '<div class="chn">' +
    stg('dig', 'i-depth', 'Extraction', `${nd} creuseur${nd > 1 ? 's' : ''} · record ${fm(G.st.maxDepth)}`, nf0.format(c.dig.rate), 'minerais / min', c.dig.rate / mx) +
    lnk(c.tr.wait, c.tr.blocked ? `bruts sur les tas · ${c.tr.blocked} terrier${c.tr.blocked > 1 ? 's' : ''} plein${c.tr.blocked > 1 ? 's' : ''}` : 'bruts sur les tas', c.neck === 'tr') +
    stg('tr', 'i-org', 'Transport', `${G.snails.length} escargot${G.snails.length > 1 ? 's' : ''}${G.ants.length ? ` · ${G.ants.length} fourmis` : ''}${G.larvae.length + G.moles.length ? ' · livraisons du labo' : ''}`, nf0.format(c.tr.rate), 'bruts / min', c.tr.rate / mx) +
    lnk(c.rf.wait, 'bruts en file à la raffinerie', c.neck === 'rf') +
    stg('rf', 'i-flask', 'Raffinage', `Niveau ${G.forgeLvl} · capacité ${nf0.format(c.rf.cap)} / min`, nf0.format(c.rf.rate), 'pièces / min', c.rf.rate / Math.max(1, c.rf.cap)) +
    lnk(c.sell.wait, `lingots en attente · ${fmt(c.sell.value)}`, c.neck === 'sell') +
    stg('sell', 'i-coin', 'Vente', fsA ? 'Automatique' : 'À la main : touchez la raffinerie', fmt(c.sell.rate), 'par min', c.sell.rate > 0 ? 1 : 0) + '</div>';
  const M = {
    dig: ['<b>L\'extraction limite la production.</b> Le reste de la chaîne suit : des creuseurs plus rapides, plus nombreux ou qui vont plus profond rapportent davantage.', [['worm', 'Fiche du ver'], ...(G.larvae.length ? [['larve', 'Fiche de la larve']] : []), ...(G.moles.length ? [['taupe', 'Fiche de la taupe']] : [])]],
    tr: [`<b>Le transport ne suit pas.</b> ${c.tr.blocked ? 'Des terriers sont pleins : leurs vers attendent au lieu de creuser.' : 'Le brut s\'entasse devant les terriers.'}`, [[tr, tr === 'fourmi' ? 'Fiche des fourmis' : 'Fiche de l\'escargot'], ...(tr === 'fourmi' ? [['snail', 'Fiche de l\'escargot']] : [])]],
    rf: [`<b>La raffinerie sature :</b> ${nf0.format(c.rf.wait)} bruts attendent d'être traités. Faites-la évoluer pour raffiner plus vite.`, [['ins', 'Améliorer la raffinerie']]],
    sell: [`<b>Des lingots attendent la vente</b> (${fmt(c.sell.value)}). La vente devient automatique quand la raffinerie atteint le niveau 5.`, [['sell', 'Vendre maintenant'], ['ins', 'Améliorer la raffinerie']]],
  }[c.neck];
  // Le conseil (goulet et action) en tête, la chaîne détaillée dessous.
  h = `<div class="nk${c.neck === 'dig' ? ' ok' : ''}"><p>${M[0]}</p><div class="acts">${M[1].map(([g, t], i) => `<button class="${i ? 'evo' : 'cta'}" data-go="${g}" type="button">${t}</button>`).join('')}</div></div>` + h;
  if (h !== chKey) { chKey = h; E.shB.innerHTML = h; }
}

/* ---------- Feuilles ---------- */
let shOpen = false, shKind = '';
function closeSheet() { if (!shOpen) return; shOpen = false; E.sheet.classList.remove('open'); E.sheet.setAttribute('aria-hidden', 'true'); }
function sheet(kind) {
  initAudio(); sfx.tap();
  const row = (a, b) => `<div class="row"><span>${a}</span><b>${b}</b></div>`;
  shKind = kind;
  if (kind === 'chain') { E.shT.textContent = 'Chaîne de production'; E.shI.setAttribute('href', '#i-flow'); E.shB.innerHTML = ''; chainBody(chain()); }
  else if (kind === 'stats') {
    E.shT.textContent = 'Statistiques'; E.shI.setAttribute('href', '#i-stats');
    const r = rate();
    E.shB.innerHTML = [
      row('Crédits gagnés au total', fmt(Math.floor(G.st.earned))), row('Revenus (dernière minute)', fmt(Math.round(r)) + ' / min'),
      row('Ventes', nf0.format(G.st.sales)), row('Minerais remontés', nf0.format(G.st.trips)), row('Profondeur record', fm(G.st.maxDepth)),
      row('Minerais découverts', `${G.disc.size} / ${ORES.length}`), row('Stimulations', nf0.format(G.st.boosts)),
      row('Vers · Escargots · Larves', `${G.worms.length} · ${G.snails.length} · ${G.larvae.length}`), row('Taupes · Fourmis', `${G.moles.length} · ${G.ants.length}`), row('Niveaux ver · escargot · raffinerie', `${G.wormLvl} · ${G.snailLvl} · ${G.forgeLvl}`),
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
      <div class="ag"><button class="big" data-a="all" type="button">Tout acquérir (caractéristiques 12, 10 vers, 6 escargots, 2 larves, 2 taupes, fourmilière, tous les minerais, 1 M €)</button>
      <button data-a="g3" type="button">+1 000 €</button><button data-a="g5" type="button">+100 000 €</button>
      <button data-a="g7" type="button">+10 M €</button><button data-a="skip" type="button">Valider la mission</button>
      <button data-a="adn" type="button">+5 ADN rare</button><button data-a="ev" type="button">Événement souterrain</button>
      <button data-a="tuto" type="button">Rejouer le tutoriel</button><button data-a="reset" type="button">Repartir de zéro</button></div>
      <div class="sbh">Vitesse du jeu</div><div class="sp">${[1, 2, 5, 10].map((v) => `<button type="button" data-s="${v}" aria-pressed="${v === sp}">×${v}</button>`).join('')}</div>`;
    E.shB.querySelectorAll('[data-a]').forEach((b) => b.addEventListener('click', () => {
      const a = b.dataset.a; buzz(8);
      if (a === 'all') { adm.all(); toast('<svg class="i" style="color:var(--gold);width:24px;height:24px"><use href="#i-key"/></svg><div><b>Tout est acquis</b><span>Chaîne complète et automatique.</span></div>'); }
      else if (a[0] === 'g') { const v = 10 ** +a.slice(1); adm.give(v); gain(v); }
      else if (a === 'skip') { adm.skip(); gKey = ''; }
      else if (a === 'adn') adm.adn(5);
      else if (a === 'ev') { closeSheet(); if (!adm.event()) toast('<div><b>Aucun événement possible</b><span>Il faut un creuseur qui descende à plus de 70 cm.</span></div>'); return; }
      else if (a === 'tuto') { closeSheet(); adm.tuto(); return; }
      else if (a === 'reset') { if (sheet.onReset) sheet.onReset(); return; }
      sfx.claim();
    }));
    E.shB.querySelectorAll('[data-s]').forEach((b) => b.addEventListener('click', () => {
      adm.speed(+b.dataset.s); sfx.tap();
      E.shB.querySelectorAll('[data-s]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    }));
  } else {
    E.shT.textContent = 'Réglages'; E.shI.setAttribute('href', '#i-gear');
    const tg = (id, ic, t, on) => `<div class="row"><span style="display:flex;align-items:center;gap:10px"><svg class="i"><use href="#${ic}"/></svg>${t}</span><button class="tg" id="${id}" type="button" role="switch" aria-checked="${on}" aria-label="${t}"></button></div>`;
    E.shB.innerHTML = tg('tSnd', 'i-sound', 'Son', !isMuted()) + tg('tVib', 'i-vib', 'Vibrations', vib) + '<button class="danger" id="tReset" type="button">Réinitialiser la progression</button>';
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
export const onReset = (f) => (sheet.onReset = f);
