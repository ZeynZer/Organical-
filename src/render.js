// Rendu de la scène. Le ciel est un shader WebGL derrière ce canvas (zones transparentes) ;
// ici : paysage en couches, sous-sol, minerais, bâtiments, créatures, lumière du jour et de la nuit, effets.
import { W, SURF, H, Y0, LAB_X, HOLES, FX, REFG, RF, FORGE, AUTO_LVL, ANT_X, BIOMES, biomeAt, EVENTS, SKINS, BEACH, NEON, CORE_GAP, CORE_VIS, CORE, ZONE, NEXT_ZONE } from './config.js';
import { TAU, clamp, rgba, lite, grad, lin, rrect, fmt, fm, seeded, hash, ease, vn, makeCanvas } from './util.js';
import { surfAt, world, ensureComp, recompose } from './world.js';
import { blitOre, blitGlow, blitSoft, blitCoin, getK } from './sprites.js';
import { drawWorm, drawLarva } from './worm.js';
import { drawMole, drawSnake, drawAnt, drawHill } from './fauna.js';
import { drawSnail } from './snail.js';
import { drawLab, drawLabLights, drawRefinery, drawRefineryLights } from './buildings.js';
import { G, pat, wormPts, pilePos, stockValue, diggers, coreState, HV } from './game.js';
import { drawCore, CX as CORE_X } from './core.js';
import { art, scaled, put, recolor } from './art.js';
import { NEST, ROLES, ROYAL, NURSERY, CHAMP, QUEEN, dug, colStockPos, gardeners } from './colony.js';
import { GX, GHW, NICHES, GAL_STEP, galOre, galGrowth } from './eco.js';
import { skyFx, firefly, drawFx, coreWave } from './ambiance.js';

export const V = { c: null, dpr: 1, sc: 1, offX: 0, camY: 0, viewH: 0, cssW: 0, cssH: 0, cam0: 0, marks: [], hud: { x: 0, y: 0 }, sun: null, labHot: false };

/* ---------- Nid des fourmis ---------- */
// Pastille de rôle au-dessus de chaque fourmi, anneau autour de celle qu'on a sélectionnée.
function antMark(c, a, x, y, T) {
  const col = ROLES[a.r || 'por'].c;
  c.fillStyle = rgba(col, 0.95); c.beginPath(); c.arc(x, y, 0.95, 0, TAU); c.fill();
  if (G.col.sel === a.i) { c.strokeStyle = rgba(col, 0.6 + 0.4 * Math.sin(T * 6)); c.lineWidth = 0.6; c.beginPath(); c.arc(x, y + 5, 6.5, 0, TAU); c.stroke(); }
}
// Couvain (œuf, larve, cocon), reine dans sa chambre, noms des salles, fourmis dans les galeries.
function drawNest(c, T) {
  // Galeries du nid et des mineuses : intérieur tiède, pour que les fourmis sombres s'y détachent.
  c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = 'rgba(176,112,62,.24)'; c.lineWidth = 5.4; c.beginPath();
  const P = G.col.p;
  for (const n of NEST) { if (!n.i || P <= n.a0) continue; const q = NEST[n.p], f = Math.min(1, (P - n.a0) / n.lg); c.moveTo(q.X, q.Y); c.lineTo(q.X + (n.X - q.X) * f, q.Y + (n.Y - q.Y) * f); }
  c.stroke(); c.lineWidth = 3.8; c.strokeStyle = 'rgba(176,112,62,.18)'; c.beginPath();
  for (const b of G.col.bx) { c.moveTo(b[0], b[1]); c.lineTo(b[2], b[3]); }
  c.stroke();
  c.textAlign = 'center'; c.textBaseline = 'middle';
  // Salles : sol tiède et lueur douce pour qu'on les repère, puis leur nom.
  for (const n of NEST) if (n.room && dug(n.i)) {
    const { rx, ry } = n.room;
    // Décor peint de la chambre (pack fourmilière), découpé à la forme de la salle et fondu sur ses bords.
    const ck = n.room.k === 'roy' || n.room.k === 'ouv' && n.i % 2 ? 'chambre_g' : 'chambre_d';
    if (art(ck)) {
      c.save(); c.beginPath(); c.ellipse(n.X, n.Y + ry * 0.05, rx * 0.97, ry * 0.96, 0, 0, TAU); c.clip();
      put(c, ck, n.X, n.Y + ry * 1.25, rx * 2.15, getK(), 0.5, 1);
      const v = c.createRadialGradient(n.X, n.Y, ry * 0.5, n.X, n.Y, rx); v.addColorStop(0, 'rgba(20,10,4,0)'); v.addColorStop(0.75, 'rgba(20,10,4,.25)'); v.addColorStop(1, 'rgba(12,6,2,.85)');
      c.fillStyle = v; c.fillRect(n.X - rx, n.Y - ry * 1.2, rx * 2, ry * 2.4); c.restore();
      continue;
    }
    const g = c.createRadialGradient(n.X, n.Y + ry * 0.2, 1, n.X, n.Y, rx);
    g.addColorStop(0, n.room.k === 'roy' ? 'rgba(255,170,120,.22)' : n.room.k === 'nur' ? 'rgba(255,170,210,.18)' : 'rgba(255,200,140,.14)'); g.addColorStop(1, 'rgba(255,190,130,0)');
    c.fillStyle = g; c.beginPath(); c.ellipse(n.X, n.Y, rx, ry, 0, 0, TAU); c.fill();
    c.fillStyle = 'rgba(122,82,48,.55)'; c.beginPath(); c.ellipse(n.X, n.Y + ry * 0.82, rx * 0.86, ry * 0.2, 0, 0, TAU); c.fill();
  }
  c.font = '700 5px "Exo 2",ui-sans-serif,sans-serif'; c.lineWidth = 1.6; c.strokeStyle = 'rgba(20,10,4,.7)'; c.lineJoin = 'round';
  for (const n of NEST) if (n.room && dug(n.i)) { const y = n.Y - n.room.ry - 3.4; c.strokeText(n.room.n, n.X, y); c.fillStyle = 'rgba(255,226,190,.85)'; c.fillText(n.room.n, n.X, y); }
  if (dug(CHAMP)) {
    // Champignonnière : meules de champignons, plus hautes et plus lumineuses quand les jardinières y travaillent.
    const n = NEST[CHAMP], fy = n.Y + n.room.ry * 0.78, gw = Math.min(1, gardeners() / 4), grow = (G.col.mush % 1);
    if (NEON && art('champignons')) {
      // Grappes de champignons lumineux : la petite au début, toutes en pleine pousse quand les jardinières sont là.
      const K = getK(), sw = 0.94 + 0.06 * Math.sin(grow * TAU);
      [[-0.5, 1, 0.5], [0.08, 2, 0.75], [0.55, 0, 0.3]].forEach(([dx, fr, need], k) => {
        if (k && gw < need * 0.5 && G.col.mtot < 3) return;
        const w = n.room.rx * (fr === 2 ? 0.62 : fr === 1 ? 0.48 : 0.34) * (0.8 + 0.2 * gw) * sw;
        put(c, 'champignons', n.X + dx * n.room.rx, fy + 0.6, w, K, 0.5, 1, fr);
      });
      c.globalCompositeOperation = 'lighter'; blitGlow(c, [120, 200, 255], n.X, fy - 6, 22, 0.14 + 0.12 * gw); c.globalCompositeOperation = 'source-over';
    } else
    for (let k = 0; k < 9; k++) {
      const x = n.X + (k - 4) * 3.6 + Math.sin(k * 2.3) * 0.8, h = (2.6 + ((k * 37) % 5) * 0.55) * (0.6 + 0.4 * gw) * (0.85 + 0.15 * Math.sin(grow * TAU + k)), cr = 1.7 + ((k * 13) % 4) * 0.35;
      c.fillStyle = '#efe2c8'; c.fillRect(x - 0.5, fy - h, 1, h);
      c.fillStyle = k % 3 ? '#d9a46a' : '#c98c56'; c.beginPath(); c.ellipse(x, fy - h, cr, cr * 0.62, 0, Math.PI, TAU); c.fill();
      c.fillStyle = 'rgba(255,240,210,.55)'; c.beginPath(); c.arc(x - cr * 0.35, fy - h - cr * 0.25, 0.28, 0, TAU); c.fill();
    }
    if (gw) { c.globalCompositeOperation = 'lighter'; blitGlow(c, [170, 240, 120], n.X, fy - 2, 18, 0.12 + 0.1 * gw); c.globalCompositeOperation = 'source-over'; }
  }
  if (dug(NURSERY)) {
    const n = NEST[NURSERY], fy = n.Y + n.room.ry * 0.62;
    G.col.eg.forEach((e, k) => {
      const pa = !!art('couvain_oeuf'), x = n.X + ((k % 7) - 3) * (pa ? 4.6 : 3.6), y = fy - Math.floor(k / 7) * (pa ? 3.4 : 2.6) - (pa ? 1.2 : 0);
      // Couvain peint : œuf, larve (qui remue un peu), cocon.
      if (art('couvain_oeuf')) { const k2 = e < 0.4 ? 'couvain_oeuf' : e < 0.75 ? 'couvain_larve' : 'couvain_cocon', w = e < 0.4 ? 3.2 : e < 0.75 ? 5.6 : 5.4; c.save(); c.translate(x, y); if (e >= 0.4 && e < 0.75) c.rotate(Math.sin(T * 2 + k) * 0.08); put(c, k2, 0, 0.3, w, getK(), 0.5, 1); c.restore(); return; }
      if (e < 0.4) { c.fillStyle = '#f4f1e6'; c.beginPath(); c.ellipse(x, y - 0.8, 0.9, 1.25, 0.3, 0, TAU); c.fill(); }
      else if (e < 0.75) { c.strokeStyle = '#f6efe0'; c.lineWidth = 1.1; c.lineCap = 'round'; c.beginPath(); c.arc(x, y - 1.2, 1.2, 0.4 + Math.sin(T * 2 + k) * 0.2, 4.6); c.stroke(); }
      else { c.fillStyle = '#d9b98a'; c.beginPath(); c.ellipse(x, y - 1, 1.15, 1.9, 0.15, 0, TAU); c.fill(); c.fillStyle = 'rgba(120,80,40,.5)'; c.fillRect(x - 1, y - 1.2, 2, 0.35); }
    });
  }
  if (dug(ROYAL) && G.col.q) {
    const n = NEST[ROYAL], x = n.X, y = n.Y + n.room.ry * 0.7, br = 1 + Math.sin(T * 1.7) * 0.04, lay = G.col.qt < 1.2;
    // Ponte : quatre poses (120, 140, 180, 140 ms) au moment où l'œuf est pondu, puis retour au repos.
    const lt = QUEEN.lay(G.col.q) - G.col.qt, fr = lt < 0 || lt >= 0.58 ? 0 : lt < 0.12 ? 0 : lt < 0.26 ? 1 : lt < 0.44 ? 2 : 3;
    if (art('reine')) {
      put(c, 'reine', x - 2, y + 0.6, 36, getK(), 0.5, 1, fr);
      // L'œuf apparaît sous le gastre à la troisième pose, puis s'estompe (il rejoint la pouponnière).
      if (lt >= 0.26 && lt < 2.2 && art('couvain_oeuf')) { c.globalAlpha = lt < 1.4 ? 1 : 1 - (lt - 1.4) / 0.8; put(c, 'couvain_oeuf', x - 17, y + 0.4, 2.6, getK(), 0.5, 1); c.globalAlpha = 1; }
    }
    else {
      // Reine : gastre énorme et luisant derrière une fourmi agrandie.
      c.save(); c.translate(x, y);
      const g = c.createRadialGradient(-9, -5, 0.5, -8, -4, 8); g.addColorStop(0, '#8a4a26'); g.addColorStop(0.55, '#4a2210'); g.addColorStop(1, '#1a0904');
      c.fillStyle = g; c.beginPath(); c.ellipse(-8, -4, 7.5 * br, 4.8 * br, -0.08, 0, TAU); c.fill();
      c.strokeStyle = 'rgba(255,220,180,.18)'; c.lineWidth = 0.4; for (let k = -2; k <= 2; k++) { c.beginPath(); c.ellipse(-8 + k * 2.4, -4, 0.6, 4.4 * br, 0, 0, TAU); c.stroke(); }
      c.fillStyle = 'rgba(255,230,200,.35)'; c.beginPath(); c.ellipse(-10, -7, 3, 1, -0.3, 0, TAU); c.fill();
      c.restore();
      drawAnt(c, x + 1.5, y, 1, T * 0.8, 3.4);
    }
    if (lay) { c.globalCompositeOperation = 'lighter'; blitGlow(c, [255, 236, 200], x - 15, y - 2, 6, 0.6 * (1 - G.col.qt / 1.2)); c.globalCompositeOperation = 'source-over'; }
  }
  for (const a of G.ants) {
    if (!a.ug) continue;
    const L = Math.cos(a.ang) < 0;
    c.save(); c.translate(a.px, a.py); c.rotate(L ? a.ang + Math.PI : a.ang);
    drawAnt(c, 0, 2.4, L ? -1 : 1, a.ph, 2.1);
    if (a.c) blitOre(c, 'raw', a.c.o, (L ? -1 : 1) * 5, -2.8, 2.3, a.c.v);
    if (a.dirt) { c.fillStyle = '#7a5434'; c.beginPath(); c.arc((L ? -1 : 1) * 5, -2.4, 1.6, 0, TAU); c.fill(); }
    c.restore();
    antMark(c, a, a.px, a.py - 5, T);
  }
}

// Galerie de la raffinerie : puits étayé au bord droit, lanternes, niches dont le minerai repousse.
function drawGallery(c, T, camY, viewH) {
  const top = surfAt(GX) + 10, last = SURF + NICHES[NICHES.length - 1].d + 10, y0 = Math.max(top, camY - 10), y1 = Math.min(last, camY + viewH + 10);
  if (y1 <= y0) return;
  const hw = GHW, xl = GX - hw, xr = GX + hw;
  // Fond tiède et lumière de lanterne.
  c.fillStyle = 'rgba(92,56,30,.55)'; c.fillRect(xl + 0.6, y0, hw * 2 - 1.2, y1 - y0);
  c.fillStyle = 'rgba(255,200,130,.06)'; for (let k = 0; k < 4; k++) c.fillRect(xl + 2 + k * (hw * 2 - 4) / 4, y0, 0.4, y1 - y0);
  // Montants et traverses.
  c.fillStyle = '#5a3a20'; c.fillRect(xl - 0.4, y0, 1.5, y1 - y0); c.fillRect(xr - 1.1, y0, 1.5, y1 - y0);
  c.fillStyle = 'rgba(255,214,160,.10)'; c.fillRect(xl + 0.2, y0, 0.5, y1 - y0); c.fillRect(xr - 0.9, y0, 0.5, y1 - y0);
  const st = GAL_STEP / 2, k0 = Math.floor((y0 - top) / st), k1 = Math.ceil((y1 - top) / st);
  const PA = NEON && art('etai') && art('echelle') && art('lanterne'), K = getK();
  if (PA) {
    // Puits peint : échelle répétée, étais de bois à chaque palier.
    const le = art('echelle'), lw = 5.5, lh = (lw * le.h) / le.w, lc = scaled('echelle', lw * K);
    for (let y = top + Math.floor((y0 - top) / lh) * lh; y < y1; y += lh) c.drawImage(lc, GX - lw / 2, y, lw, lh);
    for (let k = k0; k <= k1; k++) { const y = top + k * st; if (y < top || y > last) continue; put(c, 'etai', GX, y + 3.2, hw * 2 + 5, K, 0.5, 0.28); }
  }
  for (let k = k0; k <= k1; k++) {
    const y = top + k * st; if (PA || y < top || y > last) continue;
    c.fillStyle = '#6b4526'; c.fillRect(xl - 1, y - 0.9, hw * 2 + 2, 1.8); c.fillStyle = 'rgba(255,220,170,.16)'; c.fillRect(xl - 1, y - 0.9, hw * 2 + 2, 0.45);
    c.strokeStyle = 'rgba(70,44,24,.9)'; c.lineWidth = 0.7; c.beginPath(); c.moveTo(xl + 0.5, y + 0.9); c.lineTo(xl + 3.2, y + 3.6); c.moveTo(xr - 0.5, y + 0.9); c.lineTo(xr - 3.2, y + 3.6); c.stroke();
  }
  // Échelle.
  if (!PA) {
  c.strokeStyle = 'rgba(150,104,62,.75)'; c.lineWidth = 0.55; c.beginPath(); c.moveTo(GX - 1.8, y0); c.lineTo(GX - 1.8, y1); c.moveTo(GX + 1.8, y0); c.lineTo(GX + 1.8, y1);
  for (let y = Math.ceil(y0 / 4) * 4; y < y1; y += 4) { c.moveTo(GX - 1.8, y); c.lineTo(GX + 1.8, y); } c.stroke();
  }
  // Niches : tablette, lanterne, minerai qui germe puis grossit.
  const o = galOre();
  for (const n of NICHES) {
    const q = n.ore, y = SURF + n.d; if (!q || y < camY - 20 || y > camY + viewH + 20) continue;
    const x = q.x, lx = xl + 2.6, ly = y - 8.5, fl = 0.85 + 0.15 * Math.sin(T * 7 + n.k * 3.1);
    c.fillStyle = '#4b3220'; c.beginPath(); c.ellipse(x + 2, y + 4.8, 7.5, 1.5, 0, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,210,150,.12)'; c.fillRect(x - 5, y + 3.6, 14, 0.5);
    c.globalCompositeOperation = 'lighter'; blitGlow(c, [255, 190, 110], lx, ly, 16, 0.32 * fl); blitGlow(c, [255, 226, 170], lx, ly, 3.5, 0.6 * fl); c.globalCompositeOperation = 'source-over';
    if (PA) { c.save(); c.translate(lx, ly - 4.6); c.rotate(Math.sin(T * 1.3 + n.k) * 0.06); put(c, 'lanterne', 0, 0, 4.6, K, 0.5, 0.04, Math.floor(T * 8 + n.k * 2) % 6); c.restore(); }
    else {
    c.strokeStyle = '#2a1a0e'; c.lineWidth = 0.5; c.beginPath(); c.moveTo(lx, ly - 3.2); c.lineTo(lx, ly - 1.6); c.stroke();
    c.fillStyle = '#2a1a0e'; c.fillRect(lx - 1.1, ly - 1.6, 2.2, 0.6); c.fillStyle = `rgba(255,214,140,${0.85 * fl})`; c.fillRect(lx - 0.8, ly - 1, 1.6, 1.9);
    }
    if (q.tk) {
      const g = galGrowth(q); if (g <= 0.05) continue;
      // Cristal peint qui pousse en quatre étapes, teinté du minerai de la galerie.
      const ck = NEON && art('cristal') && recolor('cristal', 'cristal_' + o.k, o.c.map((v) => v * 0.3), o.c, lite(o.c, 0.7), 0.15);
      if (ck) put(c, 'cristal_' + o.k, x, y + 4.6, 9 + g * 3, K, 0.5, 1, Math.min(3, Math.floor(g * 4)));
      else { c.globalAlpha = 0.35 + 0.5 * g; blitOre(c, 'raw', o, x, y + (1 - g) * 2.5, q.r * (0.3 + 0.6 * g), q.v); c.globalAlpha = 1; }
      if (g > 0.85) { c.strokeStyle = rgba(lite(o.c, 0.4), 0.5 * Math.sin(T * 8) + 0.5); c.lineWidth = 0.5; c.beginPath(); c.arc(x, y, q.r + 1.5, 0, TAU); c.stroke(); }
    }
  }
  if (top > camY - 30 && top < camY + viewH) pill(c, GX - 18, top + 9, `GALERIE · ${o.n.toUpperCase()}`, false, 5.6, true);
}

/* Herbe : brins regroupés par teinte pour peu d'appels de dessin. */
const BACK = [], FRONT = [], DAISY = [], FLIES = [];
{
  // Plage : oyats clairsemés, plus hauts et plus pâles.
  const r = seeded(11), pal = (f) => Array.from({ length: 6 }, (_, i) => NEON ? `hsl(${168 + i * 7},${34 + i * 4}%,${f ? 13 + i * 2.6 : 8 + i * 2}%)` : BEACH ? `hsl(${54 + i * 4},${30 + i * 3}%,${f ? 50 + i * 3 : 36 + i * 3}%)` : `hsl(${84 + i * 5},${42 + i * 3}%,${f ? 36 + i * 2.4 : 24 + i * 2.6}%)`);
  const pb = pal(0), pf = pal(1);
  for (const g of pb) BACK.push({ col: g, b: [] }); for (const g of pf) FRONT.push({ col: g, b: [] });
  for (let x = 0; x < W; x += 1.2) {
    const f = r() < 0.36, bl = { x: x + r() * 1.2, h: (f ? 4 : 6) + r() * (f ? 5 : 9), ln: (r() - 0.5) * 2.4 };
    if (Math.abs(bl.x - LAB_X) < 60 && f) continue;
    if (BEACH) { if ((Math.sin(x * 0.045) + Math.sin(x * 0.13)) < 0.7 || r() < 0.35) continue; bl.h *= 1.35; bl.ln *= 1.8; }
    (f ? FRONT : BACK)[(r() * 6) | 0].b.push(bl);
  }
  for (let i = 0, n = 0; i < 90 && n < 14; i++) { const x = 8 + r() * (W - 16); if (HOLES.some((h) => Math.abs(x - h) < 9) || Math.abs(x - LAB_X) < 64 || x > FX - 44) continue; n++; DAISY.push({ x, h: 7 + r() * 5, s: 0.8 + r() * 0.4, col: NEON ? ['#ffb44a', '#ff8a3a', '#ffd36b', '#ff9a5a'][(r() * 4) | 0] : ['#fbfaf3', '#c9a2ff', '#ff9fcf', '#fbfaf3'][(r() * 4) | 0] }); }
  // Plage : coquillages et étoiles de mer posés sur le sable.
  if (BEACH) { DAISY.length = 0; for (let i = 0, n = 0; i < 120 && n < 22; i++) { const x = 6 + r() * (W - 12); if (HOLES.some((h) => Math.abs(x - h) < 8) || Math.abs(x - LAB_X) < 62 || Math.abs(x - FX) < 40) continue; n++; DAISY.push({ x, t: r() < 0.3 ? 'star' : 'shell', a: (r() - 0.5) * 1.2, s: 0.7 + r() * 0.6, col: [[255, 214, 200], [250, 240, 226], [255, 176, 150], [236, 196, 255]][(r() * 4) | 0] }); } }
  for (let i = 0; i < 16; i++) FLIES.push({ x: r() * W, y: 6 + r() * 40, s: r() * 10, f: 0.3 + r() * 0.5 });
}
// Herbe peinte : bande répétée, découpée en tranches étroites qui épousent le relief.
const GTW = 150;
function grassArt(c, T, xl, xr) {
  const e = art('herbe'), cv = e && scaled('herbe', GTW * getK()); if (!cv) return false;
  const gh = (GTW * e.h) / e.w, st = GTW / 24, sw = cv.width / 24;
  for (let x = Math.floor(xl / st) * st; x < xr; x += st) {
    const i = ((Math.round(x / st) % 24) + 24) % 24, y = surfAt(x + st / 2) + 7 - gh;
    c.drawImage(cv, i * sw, 0, sw, cv.height, x, y, st + 0.35, gh);
  }
  return true;
}
function grass(c, groups, T, front) {
  if (NEON && art('herbe')) { if (front) { groups = groups.slice(0, 2); } else return; }
  c.lineCap = 'round'; c.lineWidth = front ? 0.8 : 1.05;
  const holes = G.worms.map((w) => w.hx);
  for (const g of groups) {
    c.strokeStyle = g.col; c.beginPath();
    for (const b of g.b) {
      if (holes.some((h) => Math.abs(b.x - h) < 6)) continue;
      const by = surfAt(b.x) + 1, sw = Math.sin(T * 1.3 + b.x * 0.04) * 1.4 + Math.sin(T * 2.7 + b.x * 0.13) * 0.5;
      c.moveTo(b.x, by); c.quadraticCurveTo(b.x + b.ln * 0.4, by - b.h * 0.6, b.x + b.ln + sw, by - b.h);
    }
    c.stroke();
  }
  if (!front) return;
  if (BEACH) { for (const d of DAISY) shellAt(c, d); return; }
  if (NEON && art('herbe')) return;
  for (const d of DAISY) {
    const by = surfAt(d.x), sw = Math.sin(T * 1.3 + d.x * 0.04) * 1.2, tx = d.x + sw, ty = by - d.h;
    c.strokeStyle = NEON ? '#1f4a44' : '#5d8a3e'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(d.x, by); c.quadraticCurveTo(d.x, by - d.h * 0.5, tx, ty); c.stroke();
    c.fillStyle = d.col; for (let k = 0; k < 7; k++) { const a = (k / 7) * TAU; c.beginPath(); c.ellipse(tx + Math.cos(a) * 1.4 * d.s, ty + Math.sin(a) * 1.4 * d.s, 1 * d.s, 0.5 * d.s, a, 0, TAU); c.fill(); }
    c.fillStyle = NEON ? '#fff2c0' : '#f2c33a'; c.beginPath(); c.arc(tx, ty, 0.75 * d.s, 0, TAU); c.fill();
  }
  // Fleurs lumineuses : halo chaud qui respire.
  if (NEON) { c.globalCompositeOperation = 'lighter'; for (const d of DAISY) { const by = surfAt(d.x), tx = d.x + Math.sin(T * 1.3 + d.x * 0.04) * 1.2, p = 0.75 + 0.25 * Math.sin(T * 1.7 + d.x); blitGlow(c, [255, 150, 60], tx, by - d.h, 9 * d.s, 0.42 * p); } c.globalCompositeOperation = 'source-over'; }
}
// Coquillage en éventail ou étoile de mer, à moitié enfoncé dans le sable.
function shellAt(c, d) {
  const y = surfAt(d.x) + 0.4; c.save(); c.translate(d.x, y); c.rotate(d.a * 0.3); c.scale(d.s, d.s);
  if (d.t === 'star') {
    c.fillStyle = '#e8743a'; c.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k / 10) * TAU + d.a, r = k % 2 ? 0.9 : 2.4; c.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.55 - 0.6); } c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,220,170,.8)'; for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + (k / 5) * TAU + d.a; c.beginPath(); c.arc(Math.cos(a) * 1.3, Math.sin(a) * 0.7 - 0.6, 0.22, 0, TAU); c.fill(); }
  } else {
    c.fillStyle = rgba(d.col, 1); c.beginPath(); c.moveTo(0, 0.2); c.arc(0, 0.2, 2.2, Math.PI * 1.05, Math.PI * 1.95); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(150,90,70,.55)'; c.lineWidth = 0.22; c.beginPath(); for (let k = 1; k < 6; k++) { const a = Math.PI * (1.05 + k * 0.15); c.moveTo(0, 0.2); c.lineTo(Math.cos(a) * 2.1, 0.2 + Math.sin(a) * 2.1); } c.stroke();
    c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.ellipse(-0.6, -1.1, 0.7, 0.25, -0.3, 0, TAU); c.fill();
  }
  c.restore();
}
// Palmier en silhouette (dunes du fond) : stipe arqué, palmes qui ondulent au vent.
function palm(c, x, y, h, T, col) {
  const bend = h * 0.22, tx = x + bend, ty = y - h, sw = Math.sin(T * 0.9 + x) * 0.6;
  c.strokeStyle = col; c.lineCap = 'round'; c.lineWidth = h * 0.06; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x - bend * 0.2, y - h * 0.55, tx, ty); c.stroke();
  c.fillStyle = col;
  for (let k = 0; k < 7; k++) {
    const a = -Math.PI / 2 + (k - 3) * 0.55 + sw * 0.08, L = h * (0.42 + 0.08 * Math.cos(k * 1.7)), ex = tx + Math.cos(a) * L, ey = ty + Math.sin(a) * L * 0.55 + L * 0.35 * Math.abs(Math.cos(a));
    const nx = -Math.sin(a), ny = Math.cos(a), mx = (tx + ex) / 2 + nx * h * 0.05 - Math.cos(a) * 0.4, my = (ty + ey) / 2 - h * 0.08;
    c.beginPath(); c.moveTo(tx, ty); c.quadraticCurveTo(mx + nx * h * 0.06, my + ny * h * 0.06, ex, ey); c.quadraticCurveTo(mx - nx * h * 0.04, my - ny * h * 0.02, tx, ty); c.fill();
  }
  c.beginPath(); c.arc(tx, ty + h * 0.02, h * 0.05, 0, TAU); c.fill();
}
// Mouette en vol plané.
function gull(c, i, T) {
  const u = (T * (0.018 + i * 0.006) + i * 0.37) % 1, x = -20 + u * (W + 40), y = SURF - 70 - i * 18 + Math.sin(T * 0.6 + i * 2) * 8, f = Math.sin(T * (4 + i)) * 0.5 + 0.5, s = 2.4 - i * 0.4;
  c.strokeStyle = 'rgba(250,250,255,.9)'; c.lineWidth = 0.6; c.lineCap = 'round'; c.beginPath();
  c.moveTo(x - s * 2, y - s * (0.2 + f * 0.8)); c.quadraticCurveTo(x - s, y - s * 0.6 * f - 0.6, x, y); c.quadraticCurveTo(x + s, y - s * 0.6 * f - 0.6, x + s * 2, y - s * (0.2 + f * 0.8)); c.stroke();
}
// Couleur selon l'heure : jour, coucher, nuit.
const mixc = (S, d, s, n) => { const k = d.map((v, i) => v + (s[i] - v) * S.set * 0.8); return k.map((v, i) => v + (n[i] - v) * S.night); };
const css = (k, a = 1) => rgba(k, a);
function ridge(c, y0, amp, f, ph, xl, xr, col, trees) {
  c.fillStyle = col; c.beginPath(); c.moveTo(xl, y0 + 120);
  const pts = [];
  for (let x = xl; x <= xr + 6; x += 5) { const y = y0 - amp * (0.55 + 0.45 * Math.sin(x * f + ph)) - amp * 0.35 * Math.sin(x * f * 2.7 + ph * 2) - amp * 0.12 * Math.sin(x * f * 7.1); c.lineTo(x, y); pts.push([x, y]); }
  c.lineTo(xr, y0 + 120); c.fill();
  if (trees) for (let i = 0; i < pts.length; i += 3) { if (hash(i, 7) < 0.45) continue; const [x, y] = pts[i], s = 2.2 + hash(i, 3) * 2.4; c.beginPath(); c.ellipse(x, y - s * 0.9, s * 0.75, s * 1.1, 0, 0, TAU); c.fill(); c.fillRect(x - 0.3, y - s * 0.3, 0.6, s * 0.5); }
}
// Nuit cosmique : trois chaînes de montagnes aux crêtes vives, liseré de lumière violette, brume dans les vallées.
const RANGES = [
  { a: 200, f: 0.016, ph: 0.6, col: [40, 54, 126], rim: [215, 180, 255], ra: 0.6, k: 0, dy: 34 },
  { a: 130, f: 0.024, ph: 2.9, col: [22, 32, 88], rim: [240, 170, 240], ra: 0.45, k: 0.1, dy: 40 },
  { a: 46, f: 0.04, ph: 5.1, col: [10, 14, 40], rim: [130, 160, 255], ra: 0.3, k: 0.18, dy: 0 },
];
// Chaque chaîne est cuite une fois dans sa propre image (crêtes, liseré, versants éclairés) : par image, trois drawImage.
const MB = [], MX0 = -140, MX1 = W + 140, MK = 2.5;
function bakeRange(R, i) {
  const top = R.a + 14, h = top + 70, cv = makeCanvas((MX1 - MX0) * MK, h * MK), g = cv.getContext('2d'), pts = [];
  g.setTransform(MK, 0, 0, MK, -MX0 * MK, top * MK); // y = 0 : base de la chaîne
  for (let x = MX0; x <= MX1; x += 3) {
    const v = Math.abs((x / W) - 0.66), dip = 0.5 + Math.min(1, v * 2.2) * 0.5;
    const hh = (1 - Math.abs(Math.sin(x * R.f + R.ph))) * 0.62 + (1 - Math.abs(Math.sin(x * R.f * 2.3 + R.ph * 2))) * 0.3 + (vn(x * 0.09, i * 7) - 0.5) * 0.18;
    pts.push([x, -R.a * dip * hh]);
  }
  g.fillStyle = lin(g, 0, -R.a, 0, 40, [[0, rgba(lite(R.col, 0.14), 1)], [1, rgba(R.col.map((v) => v * 0.5), 1)]]);
  g.beginPath(); g.moveTo(MX0, 70); for (const [x, y] of pts) g.lineTo(x, y); g.lineTo(MX1, 70); g.fill();
  // Versants éclairés : traînées claires qui descendent des sommets vers la gauche, ombre à droite.
  g.save(); g.beginPath(); g.moveTo(MX0, 70); for (const [x, y] of pts) g.lineTo(x, y); g.lineTo(MX1, 70); g.clip();
  for (let j = 1; j < pts.length - 1; j++) {
    const [x, y] = pts[j]; if (!(y < pts[j - 1][1] && y <= pts[j + 1][1])) continue;
    const near = Math.max(0, 1 - Math.abs(x / W - 0.66) * 1.4);
    for (let q = 0; q < 4; q++) { const L = 10 + hash(j, q) * 34, a2 = 2.1 + hash(q, j) * 0.5; g.strokeStyle = rgba(R.rim, (0.05 + near * 0.1) * (1 - q * 0.18)); g.lineWidth = 0.6 + hash(j, q + 9) * 1.4; g.beginPath(); g.moveTo(x - q * 1.5, y + q); g.lineTo(x + Math.cos(a2) * L, y + Math.sin(a2) * L); g.stroke(); }
    g.fillStyle = 'rgba(6,4,20,.25)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 26, y + 40); g.lineTo(x + 6, y + 44); g.closePath(); g.fill();
  }
  g.restore();
  g.lineJoin = 'round'; g.lineWidth = i === 0 ? 0.9 : 0.7;
  for (let j = 1; j < pts.length; j++) { const near = Math.max(0, 1 - Math.abs(pts[j][0] / W - 0.62) * 1.6); g.strokeStyle = rgba(R.rim, R.ra * (0.35 + near * 0.65)); g.beginPath(); g.moveTo(pts[j - 1][0], pts[j - 1][1]); g.lineTo(pts[j][0], pts[j][1]); g.stroke(); }
  return { cv, top, h };
}
function mountains(c, T, k, xl, xr, horW) {
  c.globalCompositeOperation = 'lighter';
  const gx = W * (art('montagnes') ? 0.8 : 0.66);
  blitGlow(c, [170, 110, 255], gx, horW + 20, 190, 0.3); blitGlow(c, [255, 190, 220], gx, horW + 26, 60, 0.4);
  c.globalCompositeOperation = 'source-over';
  skyFx(c, T, k);
  const ma = art('montagnes');
  if (ma) {
    const mw = MX1 - MX0, mh = (mw * ma.h) / ma.w, cv = scaled('montagnes', mw * getK());
    c.drawImage(cv, MX0, SURF + 6 + k * 0.22 - mh, mw, mh);
    c.globalCompositeOperation = 'lighter';
    c.fillStyle = lin(c, 0, SURF - 40, 0, SURF + 4, [[0, 'rgba(150,110,255,0)'], [0.7, 'rgba(170,120,255,.16)'], [1, 'rgba(150,110,255,0)']]);
    c.fillRect(xl, SURF - 40, xr - xl, 44); c.globalCompositeOperation = 'source-over';
  } else RANGES.forEach((R, i) => {
    const y0 = i === 2 ? SURF - 4 + k * R.k : horW + R.dy + k * R.k, B = MB[i] || (MB[i] = bakeRange(R, i));
    c.drawImage(B.cv, MX0, y0 - B.top, MX1 - MX0, B.h);
    // Brume de vallée.
    const my = i === 2 ? y0 - 6 : y0 - 4;
    c.globalCompositeOperation = 'lighter';
    c.fillStyle = lin(c, 0, my - 26, 0, my + 10, [[0, 'rgba(150,110,255,0)'], [0.6, `rgba(170,120,255,${0.1 + i * 0.03})`], [1, 'rgba(150,110,255,0)']]);
    c.fillRect(xl, my - 26, xr - xl, 36); c.globalCompositeOperation = 'source-over';
  });
  // Lumières de la vallée : points bleus et ambrés qui scintillent au pied des montagnes.
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 22; i++) { const x = W * (0.42 + hash(i, 31) * 0.5), y = horW + 36 + hash(i, 32) * 16 + k * 0.12, tw = 0.5 + 0.5 * Math.sin(T * (1 + hash(i, 33) * 2) + i * 3); const col = hash(i, 34) < 0.7 ? [110, 190, 255] : [255, 190, 110]; blitGlow(c, col, x, y, 2.6, 0.5 * tw); c.fillStyle = rgba(lite(col, 0.5), 0.9 * tw); c.fillRect(x - 0.3, y - 0.3, 0.6, 0.6); }
  // Balise holographique en vol : anneaux superposés et faisceau de particules.
  { const bx = W * 0.4, by = SURF - 150 + k * 0.05 + Math.sin(T * 0.9) * 2;
    blitGlow(c, [80, 200, 255], bx, by, 26, 0.35);
    for (let j = 0; j < 3; j++) { const rw = 12 - j * 2.5, ry = by + j * 3; c.strokeStyle = `rgba(120,230,255,${0.85 - j * 0.2})`; c.lineWidth = 0.9; c.beginPath(); c.ellipse(bx, ry, rw, rw * 0.22, 0, 0, TAU); c.stroke(); }
    c.fillStyle = lin(c, 0, by + 6, 0, by + 46, [[0, 'rgba(90,210,255,.35)'], [1, 'rgba(90,210,255,0)']]); c.beginPath(); c.moveTo(bx - 3, by + 6); c.lineTo(bx + 3, by + 6); c.lineTo(bx + 8, by + 46); c.lineTo(bx - 8, by + 46); c.fill();
    for (let j = 0; j < 10; j++) { const u = (T * 0.4 + j / 10) % 1, px = bx + Math.sin(j * 2.3 + T) * (2 + u * 6), py = by + 8 + u * 40; c.fillStyle = `rgba(170,240,255,${(1 - u) * 0.9})`; c.fillRect(px - 0.4, py - 0.4, 0.8, 0.8); }
  }
  c.globalCompositeOperation = 'source-over';
  // Lisière lumineuse du sol : herbe éclairée par en dessous.
  c.globalCompositeOperation = 'lighter'; c.lineWidth = 1.4; c.strokeStyle = 'rgba(60,200,230,.22)'; c.beginPath();
  for (let x = Math.max(xl, -20); x <= Math.min(xr, W + 20); x += 4) { const y = surfAt(x) + 0.5; x <= Math.max(xl, -20) ? c.moveTo(x, y) : c.lineTo(x, y); } c.stroke();
  c.globalCompositeOperation = 'source-over';
}
export function pill(c, x, y, txt, hot, sz = 7.5, holo) {
  c.font = `600 ${sz}px "Exo 2",ui-sans-serif,sans-serif`; const w = c.measureText(txt).width + sz * 1.4, h = sz + 6;
  x = clamp(x, w / 2 + 3, W - w / 2 - 3);
  rrect(c, x - w / 2, y - h / 2, w, h, h / 2);
  if (hot) { c.fillStyle = lin(c, 0, y - h / 2, 0, y + h / 2, [[0, 'rgba(70,215,250,.96)'], [1, 'rgba(20,150,200,.96)']]); c.fill(); c.strokeStyle = 'rgba(210,248,255,.9)'; c.lineWidth = 0.6; c.stroke(); c.fillStyle = '#fff'; }
  else { c.fillStyle = 'rgba(6,18,30,.78)'; c.fill(); c.strokeStyle = holo ? 'rgba(100,225,255,.8)' : 'rgba(100,225,255,.4)'; c.lineWidth = 0.6; c.stroke(); c.fillStyle = holo ? '#bff3ff' : '#e8f7ff'; }
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, x, y + 0.4);
  return x;
}
// Étiquette de bâtiment (style plaque holographique).
function tag(c, x, y, t, T) {
  c.font = '600 5.4px "Exo 2",ui-sans-serif,sans-serif'; if ('letterSpacing' in c) c.letterSpacing = '0.6px';
  const w = c.measureText(t).width + 12, h = 9.5;
  rrect(c, x - w / 2, y - h / 2, w, h, 2.4); c.fillStyle = 'rgba(5,16,26,.86)'; c.fill();
  c.strokeStyle = `rgba(100,225,255,${0.55 + 0.2 * Math.sin(T * 2)})`; c.lineWidth = 0.55; c.stroke();
  c.fillStyle = 'rgba(100,225,255,.9)'; c.fillRect(x - w / 2 + 2.5, y + h / 2 - 1.2, w - 5, 0.4);
  c.fillStyle = '#dff8ff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, x + 0.3, y + 0.3);
  if ('letterSpacing' in c) c.letterSpacing = '0px';
}
// Traînées bioluminescentes le long des galeries. Les points proches (galeries qui se croisent ou se superposent)
// fusionnent en un seul point plus gros. Leur lueur de fond est cuite dans l'image du sous-sol (world.overlay) :
// à chaque image, seules les impulsions qui remontent vers la surface sont dessinées.
const TB = [], TBH = 40, TCOL = [70, 210, 255]; let tKey = '', tSig = [];
const TR_M = 7, TR_C = 8; // distance de fusion, taille d'une case de la grille
function buildTrails() {
  TB.length = 0; const grid = new Map(), cl = [];
  const add = (x, y, s) => {
    const gx = Math.floor(x / TR_C), gy = Math.floor(y / TR_C);
    let best = null, bd = TR_M * TR_M;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const L = grid.get((gx + i) * 4096 + gy + j); if (!L) continue;
      for (const q of L) { const dx = q.x - x, dy = q.y - y, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = q; } }
    }
    if (best) { const n = best.n + 1; best.x += (x - best.x) / n; best.y += (y - best.y) / n; best.n = n; return; }
    const q = { x, y, s, n: 1 }; cl.push(q); const k = gx * 4096 + gy; const L = grid.get(k); if (L) L.push(q); else grid.set(k, [q]);
  };
  for (const w of diggers()) for (const t of w.tun) {
    const n = t.s.length ? t.s[t.s.length - 1] : 0; for (let d = 0; d <= n; d += 8) { const q = pat(t, d); add(q[0], q[1], d); }
  }
  for (const q of cl) { const b = Math.floor((q.y - SURF) / TBH); (TB[b] = TB[b] || []).push(q.x, q.y, q.s, Math.min(2.2, 1 + 0.4 * (Math.sqrt(q.n) - 1))); }
  // Recuit seulement des bandes qui ont changé.
  const sig = []; for (let b = 0; b < TB.length; b++) { const L = TB[b]; let h = 0; if (L) for (let i = 0; i < L.length; i++) h = (h * 31 + Math.round(L[i] * 8)) | 0; sig[b] = L ? L.length + ':' + h : ''; }
  for (let b = 0; b < Math.max(sig.length, tSig.length); b++) if ((sig[b] || '') !== (tSig[b] || '')) recompose(0, SURF + b * TBH - 12, W, TBH + 24);
  tSig = sig;
}
// Lueur fixe des points (dessinée dans l'image du sous-sol, zone x0..x0+w, y0..y0+h).
world.overlay = (g, x0, y0, w, h) => {
  g.globalCompositeOperation = 'lighter';
  const b0 = Math.max(0, Math.floor((y0 - 12 - SURF) / TBH)), b1 = Math.floor((y0 + h + 12 - SURF) / TBH);
  for (let b = b0; b <= b1; b++) {
    const L = TB[b]; if (!L) continue;
    for (let i = 0; i < L.length; i += 4) {
      const x = L[i], y = L[i + 1], m = L[i + 3], r = 5 * m; if (x + r < x0 || x - r > x0 + w || y + r < y0 || y - r > y0 + h) continue;
      blitGlow(g, TCOL, x, y, r, 0.088 * (0.85 + 0.15 * m));
      const cr = 0.45 * m; g.fillStyle = 'rgba(190,245,255,.35)'; g.fillRect(x - cr, y - cr, 2 * cr, 2 * cr);
    }
  }
  g.globalCompositeOperation = 'source-over';
};
function trails(c, T, camY, viewH) {
  const key = diggers().map((w) => w.tun.length + '.' + (w.tun.length ? w.tun[w.tun.length - 1].x.length : 0)).join();
  if (key !== tKey) { tKey = key; buildTrails(); }
  c.globalCompositeOperation = 'lighter';
  const b0 = Math.max(0, Math.floor((camY - SURF) / TBH)), b1 = Math.floor((camY + viewH - SURF) / TBH), ph0 = T * 2.4;
  for (let b = b0; b <= b1; b++) {
    const L = TB[b]; if (!L) continue;
    for (let i = 0; i < L.length; i += 4) {
      // Impulsion : cos^12 de la phase, nulle les trois quarts du temps.
      let p = Math.cos(L[i + 2] * 0.045 + ph0); if (p < 0.78) continue; p *= p; p *= p * p; p *= p; // ^12
      const x = L[i], y = L[i + 1], m = L[i + 3], f = 0.85 + 0.15 * m;
      blitGlow(c, TCOL, x, y, (5 + p * 4) * m, Math.min(1, p * 0.385 * f));
      const r = 0.45 * m; c.fillStyle = `rgba(190,245,255,${(p * 0.6).toFixed(2)})`; c.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
  }
  // Galerie en cours de creusage : lueur près de la tête, simples points derrière.
  for (const w of diggers()) {
    if (w.st !== 'down' && w.st !== 'up') continue;
    const p = w.path, n = p.x.length, hs = w.s;
    for (let k = 15, next = Math.max(0, w.pe - 2); k < n; k++) {
      if (p.s[k] < next) continue; next = p.s[k] + 8; const y = p.y[k]; if (p.s[k] > hs) break; if (y < camY - 10 || y > camY + viewH + 10) continue;
      const a = 0.3 + 0.4 * Math.max(0, Math.sin(p.s[k] * 0.05 - T * 4));
      if (hs - p.s[k] < 70) blitGlow(c, TCOL, p.x[k], y, 6, a * 0.5);
      c.fillStyle = `rgba(200,248,255,${a.toFixed(2)})`; c.fillRect(p.x[k] - 0.45, y - 0.45, 0.9, 0.9);
    }
  }
  c.globalCompositeOperation = 'source-over';
}
// Événements souterrains : cavité, poche d'eau, bloc rare, fossile. Un anneau indique le temps restant.
const BLK = Array.from({ length: 11 }, (_, i) => 0.78 + hash(i, 41) * 0.3);
function events(c, T, camY, viewH) {
  for (const e of G.ev) {
    if (e.y < camY - 60 || e.y > camY + viewH + 60) continue;
    const E = EVENTS[e.k], age = T - e.t0, inA = Math.min(1, age / 0.6), out = e.done ? clamp(e.t / 1.2, 0, 1) : 1, A = inA * out, col = e.k === 'bloc' ? e.o.c : E.c, pu = 0.75 + 0.25 * Math.sin(T * 3);
    c.globalCompositeOperation = 'lighter';
    blitGlow(c, col, e.x, e.y, e.r * 4.2, 0.4 * A * pu);
    c.globalCompositeOperation = 'source-over';
    c.save(); c.translate(e.x + (e.sh > 0 ? (Math.random() - 0.5) * 2.4 : 0), e.y); c.globalAlpha = A;
    if (e.k === 'eau' && !e.done) {
      const w = e.r * 1.5, h = e.r * 0.9;
      c.fillStyle = 'rgba(8,18,28,.75)'; c.beginPath(); c.moveTo(-w - 1.5, -1); c.quadraticCurveTo(0, h * 2 + 2, w + 1.5, -1); c.closePath(); c.fill();
      c.fillStyle = lin(c, 0, 0, 0, h, [[0, 'rgba(90,190,245,.95)'], [1, 'rgba(16,54,96,.95)']]); c.beginPath(); c.moveTo(-w, 0); c.quadraticCurveTo(0, h * 2, w, 0); c.closePath(); c.fill();
      const sx = Math.sin(T * 1.3) * w * 0.5; c.strokeStyle = 'rgba(220,250,255,.9)'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(-w + 1, 0); c.lineTo(w - 1, 0); c.stroke();
      c.fillStyle = 'rgba(255,255,255,.7)'; c.fillRect(sx - 2.5, 0.8, 5, 0.5);
      for (let k = 0; k < 3; k++) { const p = (T * 0.6 + k / 3) % 1; c.fillStyle = `rgba(200,240,255,${0.7 * (1 - p)})`; c.beginPath(); c.arc(-w * 0.5 + k * w * 0.5, h * (0.4 + p * 0.5), 0.5 + p * 0.5, 0, TAU); c.fill(); }
    } else if (e.k === 'bloc' && !e.done) {
      const r = e.r, dmg = 1 - e.hp / e.hp0;
      c.beginPath(); for (let i = 0; i < BLK.length; i++) { const a = (i / BLK.length) * TAU, q = r * BLK[i]; i ? c.lineTo(Math.cos(a) * q, Math.sin(a) * q * 0.85) : c.moveTo(Math.cos(a) * q, Math.sin(a) * q * 0.85); } c.closePath();
      c.fillStyle = grad(c, -r * 0.3, -r * 0.4, 0, 0, 0, r * 1.2, [[0, rgba(lite(col, 0.5), 1)], [0.55, rgba(col, 1)], [1, rgba(col.map((v) => v * 0.35), 1)]]); c.fill();
      c.strokeStyle = 'rgba(20,10,4,.6)'; c.lineWidth = 0.8; c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 0.4; c.beginPath(); for (let i = 0; i < 4; i++) { const a = i * 1.7 + 0.4; c.moveTo(Math.cos(a) * r * 0.2, Math.sin(a) * r * 0.2); c.lineTo(Math.cos(a + 0.3) * r * 0.7, Math.sin(a + 0.3) * r * 0.6); } c.stroke();
      // Fissures : plus nombreuses à mesure que le bloc s'use.
      const nc = Math.floor(dmg * 8); c.strokeStyle = 'rgba(16,6,2,.85)'; c.lineWidth = 0.6; c.beginPath();
      for (let i = 0; i < nc; i++) { let a = hash(i, 51) * TAU, x = Math.cos(a) * r * 0.9, y = Math.sin(a) * r * 0.75; c.moveTo(x, y); for (let k = 0; k < 3; k++) { a += (hash(i, k + 52) - 0.5) * 1.4; x -= Math.cos(a) * r * 0.25; y -= Math.sin(a) * r * 0.25; c.lineTo(x, y); } }
      c.stroke();
      // Jauge de solidité.
      c.lineCap = 'round'; c.lineWidth = 1.6; c.strokeStyle = 'rgba(0,0,0,.5)'; c.beginPath(); c.arc(0, 0, r + 5, -Math.PI * 0.75, -Math.PI * 0.25); c.stroke();
      c.strokeStyle = rgba(lite(col, 0.4), 0.95); c.beginPath(); c.arc(0, 0, r + 5, -Math.PI * 0.75, -Math.PI * 0.75 + (e.hp / e.hp0) * Math.PI * 0.5); c.stroke(); c.lineCap = 'butt';
    } else if (e.k === 'fossile' && !e.done) {
      const r = e.r;
      c.fillStyle = 'rgba(60,46,34,.95)'; c.beginPath(); c.ellipse(0, 0, r + 2.2, r + 1.2, 0.2, 0, TAU); c.fill();
      c.fillStyle = 'rgba(236,220,188,.95)'; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
      c.strokeStyle = 'rgba(120,90,60,.9)'; c.lineWidth = 0.55; c.beginPath();
      for (let th = 0; th < 4.6 * Math.PI; th += 0.15) { const q = (0.4 + th * 0.42) * (r / 6.6); th ? c.lineTo(Math.cos(th) * q, Math.sin(th) * q) : c.moveTo(Math.cos(th) * q, Math.sin(th) * q); }
      c.stroke(); c.beginPath(); for (let th = Math.PI * 2; th < 4.6 * Math.PI; th += 0.45) { const q = (0.4 + th * 0.42) * (r / 6.6); c.moveTo(Math.cos(th) * q * 0.72, Math.sin(th) * q * 0.72); c.lineTo(Math.cos(th) * q, Math.sin(th) * q); } c.stroke();
    } else if (e.k === 'geode') {
      // Gisement de cristaux peint au cœur de la cavité.
      const gk = 'gisement_' + ['cyan', 'violet', 'or'][Math.floor(hash(Math.round(e.x), Math.round(e.y)) * 3)], ge = art(gk);
      if (ge) { const gw = 18, gh = (gw * ge.h) / ge.w; c.drawImage(scaled(gk, gw * getK() * 1.5), -gw / 2, 7 - gh, gw, gh); }
      c.strokeStyle = rgba(lite(col, 0.3), 0.6 * pu); c.lineWidth = 0.8; c.setLineDash([3, 3]); c.lineDashOffset = -T * 6; c.beginPath(); c.ellipse(0, 0, 30, 23, 0, 0, TAU); c.stroke(); c.setLineDash([]);
    }
    // Temps restant.
    if (!e.done) { c.strokeStyle = rgba(lite(col, 0.3), 0.5); c.lineWidth = 0.8; c.beginPath(); c.arc(0, 0, e.k === 'geode' ? 34 : e.r + 9, -Math.PI / 2, -Math.PI / 2 + (e.t / E.dur) * TAU); c.stroke(); }
    c.restore();
  }
  c.globalAlpha = 1;
}
// Particules d'ambiance, propres au biome : poussière (terreau, argile), scintillements (cristal),
// gouttes qui tombent (nappe), braises qui montent (magma). Nombre fixe, aucun objet créé par image.
const MOTE = [[255, 214, 160], [255, 222, 186], [206, 168, 255], [140, 214, 255], [255, 150, 60]];
function motes(c, T, camY, viewH) {
  c.globalCompositeOperation = 'lighter';
  const span = viewH + 40;
  for (let i = 0; i < 52; i++) {
    const h1 = hash(i, 1), h2 = hash(i, 2), h6 = hash(i, 6);
    const ry = camY - 20 + (((h2 * span - camY * 0.25) % span) + span) % span, b = biomeAt(ry - SURF);
    const vy = b === 3 ? 16 + h6 * 14 : b === 4 ? -(7 + h6 * 9) : -(1.5 + h6 * 3);
    const x = ((h1 * W + (b === 3 ? 0 : T * (2 + hash(i, 5) * 4)) + Math.sin(T * (b === 4 ? 1.6 : 0.4) + i) * (b === 4 ? 3 : 6)) % W + W) % W;
    const y = camY - 20 + (((h2 * span + T * vy - camY * 0.25) % span) + span) % span;
    if (y < SURF + 12 || biomeAt(y - SURF) !== b) continue;
    const col = MOTE[b];
    if (b === 3) { // goutte : traînée verticale
      const a = 0.35 + 0.2 * hash(i, 3); c.fillStyle = `rgba(170,230,255,${a})`; c.fillRect(x - 0.25, y - 2.4, 0.5, 2.4); c.fillRect(x - 0.4, y - 0.4, 0.8, 0.8);
      continue;
    }
    let a = (0.25 + 0.25 * Math.sin(T * 1.7 + i * 3)) * (hash(i, 3) < 0.3 ? 1 : 0.6);
    if (b === 4) a = (0.45 + 0.4 * Math.sin(T * 7 + i * 5)) * (1 - ((T * 0.3 + h2) % 1) * 0.5);
    if (b === 2) { a = Math.max(0, Math.sin(T * 1.9 + i * 2.3)); a = a * a * a; if (a < 0.03) continue; }
    blitGlow(c, col, x, y, (b === 4 ? 4 : 3) + hash(i, 7) * 3, a * 0.5);
    c.fillStyle = rgba(lite(col, 0.5), a); c.fillRect(x - 0.35, y - 0.35, 0.7, 0.7);
    if (b === 2 && a > 0.4) { c.fillStyle = rgba(lite(col, 0.6), a * 0.7); c.fillRect(x - 2.2 * a, y - 0.15, 4.4 * a, 0.3); c.fillRect(x - 0.15, y - 2.2 * a, 0.3, 4.4 * a); }
  }
  c.globalCompositeOperation = 'source-over';
}
function butterfly(c, i, T) {
  const x = 150 + i * 130 + Math.sin(T * 0.37 + i * 2) * 70 + Math.sin(T * 1.3 + i) * 8, y = SURF - 34 - i * 14 + Math.sin(T * 0.9 + i * 3) * 12 + Math.sin(T * 5 + i) * 2;
  const f = Math.abs(Math.sin(T * 13 + i)), col = i ? '#fff6d8' : '#ffe08a';
  c.save(); c.translate(x, y); c.scale(Math.cos(T * 0.37 + i * 2) > 0 ? 1 : -1, 1);
  c.fillStyle = col; c.strokeStyle = 'rgba(80,60,30,.5)'; c.lineWidth = 0.3;
  for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 0.2, -1.6 * f, 2.2, 1.6 * f + 0.25, s * 0.5, 0, TAU); c.fill(); c.stroke(); }
  c.fillStyle = '#3a2a1a'; c.fillRect(-0.4, -0.6, 2.6, 0.9);
  c.restore();
}

// Récolte : impulsion au gisement, traînée lumineuse qui remonte le chemin du creuseur, halo sur le cœur de la raffinerie.
function hvAt(h, d) {
  const L = h.L; let i = 1; while (i < L.length - 1 && L[i] < d) i++;
  const f = clamp((d - L[i - 1]) / (L[i] - L[i - 1] || 1), 0, 1), a = h.pts[i - 1], b = h.pts[i];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
}
function harvest(c, T) {
  c.globalCompositeOperation = 'lighter';
  for (const h of G.harv) {
    const e = T - h.t0;
    if (e < HV.pulse) { const k = e / HV.pulse, r = 3 + ease(Math.min(1, k / 0.9)) * 14; c.strokeStyle = `rgba(198,120,255,${0.9 * (1 - k)})`; c.lineWidth = 1.2 * (1 - k) + 0.3; c.beginPath(); c.arc(h.x, h.y, r, 0, TAU); c.stroke(); blitGlow(c, [198, 120, 255], h.x, h.y, 10 + r, 0.4 * (1 - k)); }
    const u = (e - HV.delay) / HV.go, Lt = h.L[h.L.length - 1];
    if (u > 0 && u < 1) {
      for (let j = 0; j < 6; j++) {
        const q = ease(clamp(u - j * 0.025, 0, 1)); if (q <= 0) continue;
        const [x, y] = hvAt(h, q * Lt), a = 1 - j / 6;
        if (j === 0) { blitGlow(c, [36, 190, 255], x, y, 9, 0.75); c.fillStyle = 'rgba(210,250,255,.95)'; c.beginPath(); c.arc(x, y, 1.1, 0, TAU); c.fill(); }
        else { const col = j % 2 ? [70, 186, 255] : [180, 134, 255]; blitGlow(c, col, x + Math.sin(T * 9 + j) * 1.2, y + Math.cos(T * 7 + j) * 1.2, 3.5 * a + 1, 0.55 * a); }
      }
    } else if (u >= 1) {
      const k = clamp((e - HV.delay - HV.go) / (HV.end - HV.delay - HV.go), 0, 1), [x, y] = h.pts[h.pts.length - 1];
      blitGlow(c, [60, 200, 255], x, y, 10 + k * 26, 0.75 * (1 - k)); blitGlow(c, [220, 250, 255], x, y, 6, 0.6 * (1 - k));
    }
  }
  c.globalCompositeOperation = 'source-over';
}

export function render() {
  // Percée du noyau : la caméra tremble quelques instants.
  const qk = G.coreFx != null && G.T - G.coreFx < 1.6 ? (1 - (G.T - G.coreFx) / 1.6) * 3.2 : 0;
  const { c, dpr, sc, offX, cssW, cssH } = V, camY = V.camY + (qk ? Math.sin(G.T * 63) * qk : 0), viewH = V.viewH, T = G.T, K = getK(), S = V.sun;
  c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, cssW, cssH);
  const sy = (SURF - camY) * sc, xl = -offX / sc - 2, xr = (cssW - offX) / sc + 2;
  c.fillStyle = '#22150d'; c.fillRect(0, Math.max(0, sy + 4 * sc), cssW, cssH);
  c.setTransform(dpr * sc, 0, 0, dpr * sc, dpr * offX, -dpr * sc * camY);
  const k = camY - V.cam0, horW = SURF - 40 + k * 0.5, surfVis = camY < SURF + 30;
  if (surfVis) {
    // Montagnes lointaines, mer, collines boisées.
    if (NEON) mountains(c, T, k, xl, xr, horW);
    else {
    if (!BEACH) {
      ridge(c, horW + 1, 46, 0.011, 1.2, xl, xr, css(mixc(S, [150, 178, 204], [176, 136, 160], [26, 34, 62])));
      ridge(c, horW + 1, 24, 0.017, 4.1, xl, xr, css(mixc(S, [128, 160, 186], [150, 112, 136], [22, 30, 54])));
    } else ridge(c, horW + 1, 7, 0.04, 2.2, W * 0.62, W * 0.86, css(mixc(S, [120, 160, 170], [170, 120, 130], [20, 28, 52]))); // îlot au large
    const sea0 = BEACH ? mixc(S, [110, 200, 220], [230, 150, 120], [14, 26, 50]) : mixc(S, [96, 150, 196], [214, 140, 120], [14, 22, 46]), sea1 = BEACH ? mixc(S, [30, 150, 176], [110, 90, 120], [6, 16, 36]) : mixc(S, [58, 110, 160], [120, 80, 110], [8, 14, 32]);
    c.fillStyle = lin(c, 0, horW, 0, SURF, [[0, css(sea0)], [1, css(sea1)]]); c.fillRect(xl, horW, xr - xl, SURF - horW + 2);
    if (S.e > -0.1) {
      const sx = (S.sx - offX) / sc, a = clamp((S.e + 0.1) * 3, 0, 1) * (0.5 + S.set * 0.6);
      c.globalCompositeOperation = 'lighter'; c.lineWidth = 0.5;
      for (let i = 0; i < 46; i++) { const yy = horW + 1 + Math.pow(hash(i, 1), 1.6) * (SURF - horW - 6), w = (1 + hash(i, 2) * 5) * (0.4 + (yy - horW) / 40), fl = 0.5 + 0.5 * Math.sin(T * (2 + hash(i, 3) * 4) + i), xx = sx + (hash(i, 4) - 0.5) * (6 + (yy - horW) * 1.6); c.strokeStyle = `rgba(255,236,200,${a * fl * 0.6})`; c.beginPath(); c.moveTo(xx - w, yy); c.lineTo(xx + w, yy); c.stroke(); }
      c.globalCompositeOperation = 'source-over';
    }
    c.fillStyle = css(mixc(S, [255, 255, 255], [255, 220, 200], [120, 140, 190]), 0.35); c.fillRect(xl, horW, xr - xl, 0.6);
    if (BEACH) {
      // Vagues qui roulent vers le rivage : lignes d'écume qui avancent puis se retirent.
      c.lineCap = 'round';
      for (let i = 0; i < 5; i++) {
        const u = ((T * 0.11 + i / 5) % 1), yy = horW + 4 + u * (SURF - horW - 12), a = Math.sin(u * Math.PI) * 0.55 * (0.4 + S.day * 0.6);
        c.strokeStyle = `rgba(240,255,255,${a})`; c.lineWidth = 0.5 + u * 1.1; c.beginPath();
        for (let x = xl; x <= xr; x += 6) { const y = yy + Math.sin(x * 0.05 + i * 2 + T * 0.7) * (0.6 + u * 1.4); x === xl ? c.moveTo(x, y) : c.lineTo(x, y); } c.stroke();
      }
      const sw = Math.sin(T * 0.7) * 2.2;
      c.fillStyle = css(mixc(S, [236, 250, 248], [255, 220, 200], [80, 100, 130]), 0.55); c.beginPath(); c.moveTo(xl, SURF - 9 + sw);
      for (let x = xl; x <= xr + 6; x += 6) c.lineTo(x, SURF - 9 + sw + Math.sin(x * 0.08 + T * 1.3) * 0.8); c.lineTo(xr, SURF); c.lineTo(xl, SURF); c.fill();
      // Dunes, palmiers en silhouette, sable de la plage.
      ridge(c, SURF - 4 + k * 0.2, 12, 0.021, 2.3, xl, xr, css(mixc(S, [226, 196, 140], [214, 150, 120], [40, 42, 60])));
      const pc = css(mixc(S, [54, 92, 66], [80, 60, 70], [10, 16, 24]));
      for (const [px, ph2] of [[188, 26], [262, 21], [328, 30], [-6, 24]]) palm(c, px, SURF - 10 + k * 0.2, ph2, T, pc);
      ridge(c, SURF + 1 + k * 0.08, 5, 0.03, 0.7, xl, xr, css(mixc(S, [240, 214, 160], [230, 170, 130], [46, 48, 64])));
      if (S.day > 0.2) { gull(c, 0, T); gull(c, 1, T); gull(c, 2, T); }
    } else {
      ridge(c, SURF - 8 + k * 0.2, 20, 0.019, 2.3, xl, xr, css(mixc(S, [104, 146, 100], [120, 100, 90], [18, 30, 32])), true);
      ridge(c, SURF + 1 + k * 0.08, 8, 0.027, 0.7, xl, xr, css(mixc(S, [126, 172, 108], [140, 130, 96], [22, 38, 34])));
      if (S.day > 0.2) { butterfly(c, 0, T); butterfly(c, 1, T); }
    }
    }
  }
  // Sous-sol (une seule image pré-composée).
  const y0 = Math.max(Y0, camY - 2), y1 = Math.min(H, camY + viewH + 2), R = world.R;
  ensureComp(y0, y1);
  if (y1 > y0) {
    const sy0 = (y0 - Y0) * R, sh = (y1 - y0) * R;
    c.drawImage(world.comp, 0, sy0, world.comp.width, sh, 0, y0, W, y1 - y0);
    // Écran plus large que le terrain (paysage, tablette) : sol prolongé en miroir, assombri.
    if (xl < 0 || xr > W) {
      // Seule la bande visible au-delà du bord est dessinée (le reste tomberait hors de l'écran).
      for (const sd of [-1, 1]) {
        const ws = Math.min(W, sd < 0 ? -xl : xr - W); if (ws <= 0.5) continue;
        c.save(); c.translate(sd < 0 ? 0 : 2 * W, 0); c.scale(-1, 1);
        c.drawImage(world.comp, sd < 0 ? 0 : (W - ws) * R, sy0, ws * R, sh, sd < 0 ? 0 : W - ws, y0, ws, y1 - y0); c.restore();
      }
      c.fillStyle = 'rgba(4,8,14,.4)'; if (xl < 0) c.fillRect(xl, y0, -xl, y1 - y0); if (xr > W) c.fillRect(W, y0, xr - W, y1 - y0);
    }
  }
  // Noyau terrestre, sous la dernière couche.
  if (camY + viewH > H - 150) {
    const st = coreState(); drawCore(c, T, camY, viewH, xl, xr, st, G.coreFx); coreWave(c, T, CORE_X, H + CORE_GAP + 8);
    const ly = H + CORE_GAP + 44;
    if (camY + viewH > ly - 10) {
      pill(c, CORE_X, ly, 'NOYAU TERRESTRE', false, 7.5, true);
      const sub = st.done ? (NEXT_ZONE ? `Percé · vortex vers la zone ${NEXT_ZONE.lvl} : ${NEXT_ZONE.n}` : 'Percé · zone suivante bientôt') : st.ok ? 'Touchez pour percer le noyau' : st.depOk ? `Sonde thermique : ${fmt(st.cost)}` : `Un creuseur doit atteindre ${fm(st.need)}`;
      pill(c, CORE_X, ly + 15, sub, st.ok || (st.done && !!NEXT_ZONE), 6);
    }
  }
  if (camY + viewH > SURF) {
    c.globalCompositeOperation = 'lighter';
    for (const d of world.deco) {
      if (d.y < camY - 40 || d.y > camY + viewH + 40) continue;
      if (d.t === 'lave') { const p = 0.72 + 0.18 * Math.sin(T * 2.3 + d.ph) + 0.1 * Math.sin(T * 6.1 + d.ph * 3); blitGlow(c, d.col, d.x, d.y, 20 * d.s, 0.3 * p); blitGlow(c, [255, 210, 120], d.x, d.y, 6 * d.s, 0.22 * p); }
      else if (d.t === 'eau') { const p = 0.6 + 0.4 * Math.sin(T * 0.8 + d.ph); blitGlow(c, d.col, d.x, d.y, 22 * d.s, 0.14 * p); }
      else if (d.t === 'big') { const p = 0.7 + 0.3 * Math.sin(T * 1.1 + d.ph); c.globalCompositeOperation = 'source-over'; c.drawImage(d.img, d.x - d.iw / 2, d.y - d.oy, d.iw, d.ih); c.globalCompositeOperation = 'lighter'; blitGlow(c, d.col, d.x, d.y - 6 * d.s, 30 * d.s, 0.26 * p); blitGlow(c, lite(d.col, 0.4), d.x, d.y - 6 * d.s, 10 * d.s, 0.42 * p); const sp = (T * 0.35 + d.ph) % 3; if (sp < 0.5) { const e = Math.sin(sp / 0.5 * Math.PI), gx = d.x + Math.sin(d.ph) * 4 * d.s, gy = d.y - 9 * d.s, q = 5 * d.s * e; c.strokeStyle = `rgba(255,255,255,${e * 0.9})`; c.lineWidth = 0.6; c.beginPath(); c.moveTo(gx - q, gy); c.lineTo(gx + q, gy); c.moveTo(gx, gy - q); c.lineTo(gx, gy + q); c.stroke(); } }
      else { const p = 0.6 + 0.4 * Math.sin(T * 1.3 + d.ph); blitGlow(c, d.col, d.x, d.y - 4 * d.s, 18 * d.s, 0.22 * p); blitGlow(c, d.col, d.x, d.y - 5 * d.s, 6 * d.s, 0.3 * p); }
    }
    c.globalCompositeOperation = 'source-over';
    trails(c, T, camY, viewH);
  }
  drawGallery(c, T, camY, viewH);
  // Minerais découverts.
  const b0 = Math.max(0, Math.floor((camY - 20 - SURF) / 20)), b1 = Math.floor((camY + viewH + 20 - SURF) / 20);
  c.globalCompositeOperation = 'lighter';
  for (let b = b0; b <= b1; b++) { const L = world.bands[b]; if (L) for (const i of L) { const o = world.ores[i]; if (o.rv && !o.tk) { const pu = o.o.m ? 1 : 0.75 + 0.25 * Math.sin(T * 2 + o.sd); blitGlow(c, o.o.c, o.x, o.y, o.r * (NEON ? 5 : 3.6), (0.26 + (NEON ? 0.14 : 0) + clamp((o.y - SURF) / 900, 0, 1) * 0.36) * pu); if (!o.o.m) blitGlow(c, lite(o.o.c, 0.4), o.x, o.y, o.r * 1.6, 0.35 * pu); } } }
  c.globalCompositeOperation = 'source-over';
  for (let b = b0; b <= b1; b++) {
    const L = world.bands[b]; if (!L) continue;
    for (const i of L) {
      const o = world.ores[i]; if (!o.rv || o.tk) continue;
      blitOre(c, 'raw', o.o, o.x, o.y, o.r, o.v);
      const ph = (T * 0.5 + o.sd) % 2.6;
      if (ph < 0.4) { const e = Math.sin((ph / 0.4) * Math.PI), gx = o.x + o.r * 0.35, gy = o.y - o.r * 0.45, s = o.r * 0.9 * e; c.strokeStyle = `rgba(255,255,255,${e})`; c.lineWidth = 0.6; c.beginPath(); c.moveTo(gx - s, gy); c.lineTo(gx + s, gy); c.moveTo(gx, gy - s); c.lineTo(gx, gy + s); c.stroke(); }
      const e = T - o.rt; if (e < 1.2) { c.strokeStyle = rgba(lite(o.o.c, 0.4), 0.8 * (1 - e / 1.2)); c.lineWidth = 1.2; c.beginPath(); c.arc(o.x, o.y, o.r + 2 + e * 20, 0, TAU); c.stroke(); }
    }
  }
  if (G.ev.length) events(c, T, camY, viewH);
  // Labo (dôme + sous-sol), raffinerie, terriers, tas.
  if (!(NEON && grassArt(c, T, xl, xr))) grass(c, BACK, T, false);
  const lo = surfAt(LAB_X) + 1, ro = surfAt(FX) + 1;
  drawLab(c, LAB_X, lo, T, camY, viewH, V.labHot);
  if (surfVis) drawRefinery(c, FX, ro, T, G.forge);
  for (const w of G.worms) {
    const x = w.hx, b = surfAt(x);
    c.fillStyle = '#150b05'; c.beginPath(); c.ellipse(x, b + 0.6, 4.8, 2.1, 0, 0, TAU); c.fill();
    const p = G.piles[w.i];
    for (let k2 = 0; k2 < p.length; k2++) { const [px, py] = pilePos(w.i, k2); blitOre(c, 'raw', p[k2].o, px, py, 3.4, p[k2].v); }
  }
  if (G.hill) drawNest(c, T);
  // Vers.
  const wauto = G.wormLvl >= AUTO_LVL;
  for (const w of G.larvae) {
    const Q = wormPts(w);
    if (w.st === 'rest') { const b = Math.sin(T * 1.6 + w.k) * 0.8; for (let i = 0; i < 3; i++) Q[i][1] += b * (1 - i / 3); }
    if (w.boost > 0) { c.globalCompositeOperation = 'lighter'; blitGlow(c, [190, 255, 160], Q[0][0], Q[0][1], 18, 0.5 * Math.min(1, w.boost)); c.globalCompositeOperation = 'source-over'; }
    drawLarva(c, Q, w.ph, T, clamp((Q[0][1] - SURF) / 1500, 0, 1) * 0.3, 4.6, 1);
    if (w.bag.length) { const q = pat(w.path, w.s + 4); c.globalCompositeOperation = 'lighter'; blitGlow(c, w.bag[w.bag.length - 1].o.c, q[0], q[1], 12, 0.5); c.globalCompositeOperation = 'source-over'; w.bag.forEach((o, j) => blitOre(c, 'raw', o.o, q[0] + j * 2.5, q[1] - j * 2, (o.r || 4) * 0.7, o.v)); }
  }
  for (const w of G.moles) {
    const Q = wormPts(w), hd = Q[0], tl = Q[Q.length - 1], a = Math.atan2(hd[1] - tl[1], hd[0] - tl[0]), mx = (hd[0] + tl[0]) / 2, my = (hd[1] + tl[1]) / 2;
    if (w.boost > 0) { c.globalCompositeOperation = 'lighter'; blitGlow(c, [255, 190, 190], mx, my, 22, 0.5 * Math.min(1, w.boost)); c.globalCompositeOperation = 'source-over'; }
    drawMole(c, mx, my, a, w.ph * (w.st === 'rest' ? 0.3 : 1), T, 1.6, clamp((my - SURF) / 1500, 0, 1) * 0.3, w.st === 'rest' ? 0.2 : 1);
    if (w.bag.length) { const q = pat(w.path, w.s + 3); w.bag.forEach((o, j) => blitOre(c, 'raw', o.o, q[0] + Math.cos(a) * (8 + j * 3), q[1] + Math.sin(a) * (8 + j * 3) - 2, (o.r || 4) * 0.7, o.v)); }
  }
  // Serpents : ils dorment enroulés dans leur nid et ondulent en filant dans leurs galeries étroites.
  for (const w of G.snakes) {
    const Q = wormPts(w), hd = Q[0];
    if (w.boost > 0) { c.globalCompositeOperation = 'lighter'; blitGlow(c, lite(SKINS[w.rb[0]].a, 0.4), hd[0], hd[1], 24, 0.5 * Math.min(1, w.boost)); c.globalCompositeOperation = 'source-over'; }
    // Le butin avalé brille sous les écailles, en arrière de la tête.
    if (w.bag.length) { c.globalCompositeOperation = 'lighter'; w.bag.forEach((o, j) => { const q = Q[Math.min(Q.length - 1, 4 + j * 2)]; blitGlow(c, o.o.c, q[0], q[1], 9, 0.45); }); c.globalCompositeOperation = 'source-over'; }
    drawSnake(c, Q, T, w.rb, 2.7, clamp((hd[1] - SURF) / 1500, 0, 1) * 0.3, w.st === 'rest' ? 0.12 : w.st === 'deliver' ? 0.3 : 1, w.k * 1.7);
  }
  for (const w of G.worms) {
    const Q = wormPts(w);
    if (w.st === 'rest') { const sw = Math.sin(T * 2.2 + w.i) * 1.6, lift = 1.5 + Math.sin(T * 1.1 + w.i) * 0.6; for (let i = 0; i < 4; i++) { const f = 1 - i / 4; Q[i][0] += sw * f * 0.4; Q[i][1] -= lift * f * f * 2.2; } }
    if (w.boost > 0) { c.globalCompositeOperation = 'lighter'; blitGlow(c, [90, 225, 255], Q[0][0], Q[0][1], 18, 0.5 * Math.min(1, w.boost)); c.globalCompositeOperation = 'source-over'; }
    const ug = clamp((Q[0][1] - SURF - 4) / 30, 0, 1);
    drawWorm(c, Q, w.ph, T, clamp((Q[0][1] - SURF) / 1500, 0, 1) * 0.3, undefined, ug);
    if (w.carry) { const q = pat(w.path, w.s + 4.5); c.globalCompositeOperation = 'lighter'; blitGlow(c, w.carry.o.c, q[0], q[1], 12, 0.5); c.globalCompositeOperation = 'source-over'; blitOre(c, 'raw', w.carry.o, q[0], q[1], w.carry.r * 0.8, w.carry.v); }
  }
  grass(c, FRONT, T, true);
  if (G.slime.length > 1) {
    c.lineCap = 'round'; c.lineWidth = 1.1;
    for (let i = 1; i < G.slime.length; i++) { const a = G.slime[i - 1], b2 = G.slime[i]; if (Math.abs(a.x - b2.x) > 4) continue; const al = Math.max(0, 1 - (T - b2.t) / 9) * 0.5; c.strokeStyle = `rgba(235,245,255,${al})`; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b2.x, b2.y); c.stroke(); }
  }
  if (G.hill) {
    // La fourmilière grossit avec la terre que les terrassières remontent du nid.
    const hs = 1 + Math.min(0.5, G.col.dirt * 0.004), hy = surfAt(ANT_X) + 0.8;
    c.save(); c.translate(ANT_X, hy); c.scale(hs, hs); drawHill(c, 0, 0, T, G.ants.some((a) => a.boost > 0) ? 1 : 0); c.restore();
    // Réserve : le minerai remonté par les mineuses attend les porteuses à côté de la fourmilière.
    const sx = colStockPos();
    for (let k = 0; k < Math.min(12, G.col.stock.length); k++) { const it = G.col.stock[k], x = sx + (k % 4) * 2.6 - 3 + (Math.floor(k / 4) % 2) * 1.3; blitOre(c, 'raw', it.o, x, surfAt(x) - 1.6 - Math.floor(k / 4) * 2, 1.9, it.v); }
    for (const a of G.ants) {
      if (a.ug) continue;
      const y = surfAt(a.x) + 0.4;
      drawAnt(c, a.x, y, a.dir, a.ph, 2);
      if (a.it && a.st !== 'take') blitOre(c, 'raw', a.it.o, a.x + a.dir * 5, y - 6.6, 2.3, a.it.v);
      if (a.c) blitOre(c, 'raw', a.c.o, a.x + a.dir * 5, y - 6.6, 2.3, a.c.v);
      if (a.dirt) { c.fillStyle = '#7a5434'; c.beginPath(); c.arc(a.x + a.dir * 5, y - 6, 1.5, 0, TAU); c.fill(); }
      antMark(c, a, a.x, y - 9.5, T);
    }
  }
  for (const s of G.snails) {
    if (s.boost > 0) { c.globalCompositeOperation = 'lighter'; blitGlow(c, [90, 225, 255], s.x, surfAt(s.x) - 10, 24, 0.45 * Math.min(1, s.boost)); c.globalCompositeOperation = 'source-over'; }
    c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.ellipse(s.x, surfAt(s.x) + 0.8, 13, 2, 0, 0, TAU); c.fill();
    drawSnail(c, s.x, surfAt(s.x) + 0.6, s.dir, s.ph, T + s.i * 1.7, s.load, K, 1);
  }
  for (const p of G.puffs) { const e = p.l / p.ml; blitSoft(c, p.x, p.y, p.r + e * 9, p.a * Math.sin(Math.min(1, e * 4) * Math.PI / 2) * (1 - e)); }
  // Lumière du moment : nuit bleutée, coucher chaud (n'agit que sur ce qui est déjà peint, pas sur le ciel).
  if (surfVis && (S.night > 0.01 || S.set > 0.05)) {
    const top = camY - 5, bot = SURF + 7;
    c.globalCompositeOperation = 'source-atop';
    if (S.set > 0.05 && !NEON) { c.fillStyle = `rgba(255,120,60,${S.set * 0.13})`; c.fillRect(xl, top, xr - xl, bot - top); }
    if (S.night > 0.01) { c.fillStyle = NEON ? 'rgba(16,10,48,.32)' : `rgba(8,14,38,${S.night * 0.58})`; c.fillRect(xl, top, xr - xl, bot - top); }
    c.globalCompositeOperation = 'source-over';
  }
  // Lumières émissives et rayons.
  if (surfVis) {
    drawLabLights(c, LAB_X, lo, T, S.night, V.labHot);
    drawRefineryLights(c, FX, ro, T, G.forge, S.night);
    tag(c, LAB_X, lo - 7, 'LABORATOIRE', T); tag(c, FX + 2, ro - 3.6, 'RAFFINERIE', T);
    c.globalCompositeOperation = 'lighter';
    if (S.e > -0.05 && S.day + S.set > 0.2) {
      const sx = (S.sx - offX) / sc, syW = S.sy / sc + camY;
      c.save(); c.beginPath(); c.rect(xl, camY - 10, xr - xl, SURF + 3 - camY + 10); c.clip();
      for (let i = 0; i < 4; i++) { const ang = Math.PI / 2 + (sx > W / 2 ? 0.35 : -0.35) + (i - 1.5) * 0.16 + Math.sin(T * 0.1 + i) * 0.03, L = 520, w0 = 6, w1 = 46 + i * 8; const dx = Math.cos(ang), dy = Math.sin(ang), px = -dy, py = dx; c.fillStyle = lin(c, sx, syW, sx + dx * L, syW + dy * L, [[0, `rgba(255,240,200,${0.05 * (S.day + S.set)})`], [1, 'rgba(255,240,200,0)']]); c.beginPath(); c.moveTo(sx + px * w0, syW + py * w0); c.lineTo(sx + dx * L + px * w1, syW + dy * L + py * w1); c.lineTo(sx + dx * L - px * w1, syW + dy * L - py * w1); c.lineTo(sx - px * w0, syW - py * w0); c.fill(); }
      c.restore();
    }
    if (S.night > 0.2) for (const f of FLIES) { const x = (f.x + Math.sin(T * f.f + f.s) * 18 + W) % W, y = SURF - f.y + Math.sin(T * f.f * 1.7 + f.s * 2) * 6, a = S.night * (0.5 + 0.5 * Math.sin(T * 3 + f.s * 5)); if (NEON && firefly(c, x, y, (f.s * 7) | 0, a)) continue; blitGlow(c, NEON ? (f.s > 5 ? [255, 170, 80] : [110, 220, 255]) : [200, 255, 140], x, y, 5, a); c.fillStyle = `rgba(240,255,200,${a})`; c.fillRect(x - 0.4, y - 0.4, 0.8, 0.8); }
    c.globalCompositeOperation = 'source-over';
  }
  // Objets en vol, particules.
  for (const f of G.fly) { if (G.T < f.t0) continue; const e = ease(clamp((G.T - f.t0) / f.d, 0, 1)), x = f.x0 + (f.x1 - f.x0) * e, y = f.y0 + (f.y1 - f.y0) * e - Math.sin(e * Math.PI) * f.h; blitOre(c, f.kind, f.it.o, x, y, f.r * (1 + 0.2 * Math.sin(e * Math.PI)), f.it.v); }
  for (const p of G.parts) {
    const a = p.l / p.ml;
    if (p.sp) { c.globalCompositeOperation = 'lighter'; c.fillStyle = rgba(p.col, a); c.beginPath(); c.arc(p.x, p.y, p.s * a + 0.2, 0, TAU); c.fill(); c.globalCompositeOperation = 'source-over'; }
    else { c.fillStyle = rgba(p.col, Math.min(1, a * 1.6)); c.fillRect(p.x, p.y, p.s, p.s); }
  }
  drawFx(c, T, camY, viewH);
  // Ondes de récolte.
  if (G.rings.length) {
    c.globalCompositeOperation = 'lighter';
    for (const r of G.rings) { const e = (T - r.t0) / r.d, k = ease(Math.min(1, e)); c.strokeStyle = rgba(r.col, 0.85 * (1 - e)); c.lineWidth = 1.4 * (1 - e) + 0.3; c.beginPath(); c.arc(r.x, r.y, 2 + k * r.r, 0, TAU); c.stroke(); blitGlow(c, r.col, r.x, r.y, r.r * 0.9, 0.4 * (1 - e)); }
    c.globalCompositeOperation = 'source-over';
  }
  if (G.harv.length) harvest(c, T);
  // Découvertes : éclair, rayons et double onde, d'autant plus amples que le minerai est rare.
  if (G.flash.length) {
    c.globalCompositeOperation = 'lighter';
    for (const f of G.flash) {
      const D = 1.1 + f.tier * 0.45, e = (T - f.t0) / D; if (e < 0 || e > 1) continue;
      const k = ease(Math.min(1, e * 1.6)), fa = 1 - e, R = 26 + f.tier * 18;
      blitGlow(c, f.col, f.x, f.y, R * (0.5 + 0.8 * k), 0.75 * fa);
      if (e < 0.18) blitGlow(c, [255, 255, 255], f.x, f.y, R * 0.5, 0.9 * (1 - e / 0.18));
      const n = 6 + f.tier * 4, rot = f.t0 * 3 + e * 0.6;
      c.strokeStyle = rgba(lite(f.col, 0.5), 0.6 * fa); c.lineWidth = 0.8 + f.tier * 0.3; c.beginPath();
      for (let j = 0; j < n; j++) { const a = rot + (j / n) * TAU, r0 = 4 + k * 6, r1 = r0 + R * (j % 2 ? 0.55 : 1) * k; c.moveTo(f.x + Math.cos(a) * r0, f.y + Math.sin(a) * r0); c.lineTo(f.x + Math.cos(a) * r1, f.y + Math.sin(a) * r1); }
      c.stroke();
      for (const [dl, rr] of [[0, 1], [0.22, 1.5]]) { const q = (e - dl) / (1 - dl); if (q <= 0) continue; c.strokeStyle = rgba(lite(f.col, 0.35), 0.8 * (1 - q)); c.lineWidth = 1.6 * (1 - q) + 0.3; c.beginPath(); c.arc(f.x, f.y, 3 + ease(q) * R * rr, 0, TAU); c.stroke(); }
    }
    c.globalCompositeOperation = 'source-over';
  }
  if (camY + viewH > SURF) motes(c, T, camY, viewH);
  // Repères dans le monde.
  for (const w of G.worms) {
    const b = surfAt(w.hx);
    if (w.blk) pill(c, w.hx + 16, b - 22 + Math.sin(T * 3), 'Tas plein', true);
    else if (w.st === 'rest' && !wauto) { const p = (T * 0.9 + w.i * 0.3) % 1; c.strokeStyle = `rgba(110,230,255,${0.8 * (1 - p)})`; c.lineWidth = 1; c.beginPath(); c.ellipse(w.hx, b - 2, 6 + p * 7, 3 + p * 3, 0, 0, TAU); c.stroke(); if (G.st.trips === 0 && w.i === 0) pill(c, w.hx, b - 22 + Math.sin(T * 2.4) * 1.5, 'Touchez le ver pour creuser', true, 8); }
  }
  for (const e of G.ev) if (!e.done && e.y > camY - 30 && e.y < camY + viewH + 30) pill(c, e.x, e.y - (e.k === 'geode' ? 30 : e.r + 15) + Math.sin(T * 2.2) * 1.2, e.k === 'bloc' ? `Bloc ${/^[AEIOUÉ]/.test(e.o.n) ? 'd\'' : 'de '}${e.o.n.toLowerCase()} · touchez pour aider` : EVENTS[e.k].n, true, 7.5);
  if (surfVis) {
    const sv = stockValue(), auto = FORGE(G.forgeLvl).auto;
    if (G.forge.stock.length) pill(c, FX + 2, ro + (REFG.top - 12) * RF + Math.sin(T * 2.6) * (auto ? 0 : 1.2), auto ? fmt(sv) : 'Toucher pour vendre · ' + fmt(sv), false, 8, true);
    else if (G.forge.cur || G.forge.queue.length) pill(c, FX + 2, ro + (REFG.top - 12) * RF, 'Raffinage · ' + (G.forge.queue.length + (G.forge.cur ? 1 : 0)) + ' brut', false, 7, true);
    if (V.labHot) pill(c, LAB_X, lo - 112 + Math.sin(T * 2.4) * 1.5, 'Entrez dans le labo', true, 8);
  }
  for (const p of G.pops) { const e = (T - p.t0) / (p.d || 1.4); c.globalAlpha = Math.max(0, 1 - e * e); c.font = `700 ${p.big === 2 ? 14 : p.big ? 12 : 9}px "Exo 2",ui-sans-serif,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 2.6; c.strokeStyle = 'rgba(4,14,24,.75)'; const y = p.y - ease(Math.min(1, e * 1.5)) * 16; c.strokeText(p.txt, p.x, y); c.fillStyle = p.col || '#bff3ff'; c.fillText(p.txt, p.x, y); c.globalAlpha = 1; }
  // Écran : bandes latérales, règle, marqueurs, effleurements, pièces.
  // La règle reste en marge des salles du labo (elles descendent jusque vers 1,8 m).
  const LABD = 190;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (offX > 1) {
    const ys = Math.max(0, sy + 4 * sc); 
    for (const [x, d] of [[offX, 1], [offX + W * sc, -1]]) { const g = c.createLinearGradient(x, 0, x + d * 24, 0); g.addColorStop(0, 'rgba(0,0,0,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(Math.min(x, x + d * 24), ys, 24, cssH); }
  }
  if (V.ui) {
    c.font = '500 10.5px "Exo 2",ui-sans-serif,sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle';
    c.strokeStyle = 'rgba(120,220,255,.38)'; c.lineWidth = 1; c.beginPath();
    for (let d = 25; d <= 1650; d += 25) { const y = (SURF + d - camY) * sc; if (y < 0 || y > cssH || (d < LABD && offX + 160 * sc > 40)) continue; const L = d % 100 === 0 ? 10 : d % 50 === 0 ? 6 : 3; c.moveTo(offX, y); c.lineTo(offX + L, y); }
    c.stroke();
    for (let d = 150; d <= 1650; d += 50) { const y = (SURF + d - camY) * sc; if (y < 0 || y > cssH || (d < LABD && offX + 160 * sc > 40)) continue; const t = String(d / 100).replace('.', ',') + ' m'; c.lineWidth = 2.4; c.strokeStyle = 'rgba(0,0,0,.35)'; c.strokeText(t, offX + 13, y); c.fillStyle = 'rgba(190,236,255,.72)'; c.fillText(t, offX + 13, y); }
    // Entrée de chaque biome : trait de couleur et nom.
    c.font = '600 9.5px "Exo 2",ui-sans-serif,sans-serif'; c.lineWidth = 2;
    for (let i = 1; i < BIOMES.length; i++) {
      const b = BIOMES[i], y = (SURF + b.d - camY) * sc; if (y < -10 || y > cssH + 10) continue;
      // Le nom se place à droite des graduations, centré sur la frontière, pour ne pas chevaucher les profondeurs.
      const t = b.n.toUpperCase(), tx = offX + 66, tw = c.measureText(t).width;
      c.strokeStyle = rgba(b.c, 0.85); c.beginPath(); c.moveTo(offX, y); c.lineTo(offX + 10, y); c.moveTo(tx - 8, y); c.lineTo(tx - 3, y); c.moveTo(tx + tw + 3, y); c.lineTo(tx + tw + 30, y); c.stroke();
      c.lineWidth = 2.4; c.strokeStyle = 'rgba(0,0,0,.5)'; c.strokeText(t, tx, y); c.fillStyle = rgba(lite(b.c, 0.2), 0.92); c.fillText(t, tx, y); c.lineWidth = 2;
    }
    V.marks = []; c.font = '600 12px "Exo 2",ui-sans-serif,sans-serif'; c.textAlign = 'center';
    // Organismes hors de l'écran : une pastille par organisme, rangées sans chevauchement ;
    // trop nombreuses pour la largeur, elles se regroupent en une seule (le toucher mène au plus proche).
    const yT = (V.insT || 120) + 22, yB = cssH - (V.insB || 0) - 24, side = [[], []];
    for (const e of G.ev) {
      if (e.done) continue; const ys = (e.y - camY) * sc, d = e.y - surfAt(e.x);
      if (ys < yT) side[0].push({ w: e, x: offX + e.x * sc, d, gap: yT - ys }); else if (ys > yB) side[1].push({ w: e, x: offX + e.x * sc, d, gap: ys - yB });
    }
    for (const w of diggers()) {
      if (w.st === 'rest') continue;
      const hd = pat(w.path, w.s), ys = (hd[1] - camY) * sc, d = Math.max(0, hd[1] - surfAt(hd[0]));
      if (ys < yT && hd[1] > SURF + 2) side[0].push({ w, x: offX + hd[0] * sc, d, gap: yT - ys }); else if (ys > yB) side[1].push({ w, x: offX + hd[0] * sc, d, gap: ys - yB });
    }
    const pill = (t, x, y, top, w2) => {
      const ww = c.measureText(t).width + 30; x = clamp(x, ww / 2 + 6, cssW - ww / 2 - 6);
      rrect(c, x - ww / 2, y - 14, ww, 28, 14); c.fillStyle = 'rgba(6,18,30,.82)'; c.fill(); c.strokeStyle = 'rgba(100,225,255,.5)'; c.lineWidth = 1; c.stroke();
      c.fillStyle = '#6fe0ff'; c.beginPath(); const ax = x - ww / 2 + 12; if (top) { c.moveTo(ax - 4, y + 2); c.lineTo(ax + 4, y + 2); c.lineTo(ax, y - 4); } else { c.moveTo(ax - 4, y - 2); c.lineTo(ax + 4, y - 2); c.lineTo(ax, y + 4); } c.fill();
      c.fillStyle = '#e8f8ff'; c.textBaseline = 'middle'; c.fillText(t, x + 6, y + 0.5); V.marks.push({ x: x - ww / 2, y: y - 14, w: ww, h: 28, w2 });
    };
    const name = (w) => (w.ev ? EVENTS[w.k].n : w.sp === 'larve' ? 'Larve ' + (w.k + 1) : w.sp === 'taupe' ? 'Taupe ' + (w.k + 1) : w.sp === 'serpent' ? 'Serpent ' + (w.k + 1) : 'Ver ' + (w.i + 1));
    for (let k = 0; k < 2; k++) {
      const L = side[k], top = k === 0, y = top ? yT : yB; if (!L.length) continue;
      for (const m of L) { m.t = name(m.w) + ' · ' + fm(m.d); m.ww = c.measureText(m.t).width + 30; }
      L.sort((a, b) => a.x - b.x);
      let fit = L.reduce((s, m) => s + m.ww + 6, 6) <= cssW;
      if (fit) {
        // Rangement de gauche à droite, puis recalage depuis la droite si la dernière déborde.
        let r = 6; for (const m of L) { m.px = Math.max(m.x, r + m.ww / 2); r = m.px + m.ww / 2 + 6; }
        let l = cssW - 6; for (let i = L.length - 1; i >= 0; i--) { const m = L[i]; m.px = Math.min(m.px, l - m.ww / 2); l = m.px - m.ww / 2 - 6; }
        fit = l >= 0;
        if (fit) for (const m of L) pill(m.t, m.px, y, top, m.w);
      }
      if (!fit) { const n = L.reduce((a, b) => (b.gap < a.gap ? b : a)); pill(`${L.length} organismes · ${fm(Math.max(...L.map((m) => m.d)))}`, cssW / 2, y, top, n.w); }
    }
  }
  for (const t of G.taps) { const e = (T - t.t0) / 0.5; c.strokeStyle = `rgba(140,235,255,${0.7 * (1 - e)})`; c.lineWidth = 1.5; c.beginPath(); c.arc(t.x, t.y, 8 + e * 22, 0, TAU); c.stroke(); }
  for (const kk of G.coins) {
    const e = (T - kk.t0) / kk.d; if (e < 0) continue;
    const sx0 = offX + kk.x * sc, sy0 = (kk.y - camY) * sc, mx = sx0 + kk.sx, my = sy0 + kk.sy, te = ease(e), u = 1 - te;
    const x = u * u * sx0 + 2 * u * te * mx + te * te * V.hud.x, y = u * u * sy0 + 2 * u * te * my + te * te * V.hud.y;
    blitCoin(c, x, y, 9 * (1 - e * 0.35), dpr);
  }
}
