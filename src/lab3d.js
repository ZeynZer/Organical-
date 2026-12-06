// Labo en 3D : l'intérieur du dôme, en perspective. Six postes disposés en cercle autour du visiteur :
// cuves des organismes, labo génétique, séquenceur d'ADN, raffinerie, vitrine des minerais, comptoir.
// On tourne d'un poste à l'autre en glissant, on touche un objet pour l'ouvrir ; le panneau devient une
// feuille à trois hauteurs et la caméra cadre toujours ce qu'il montre. Chargé seulement à l'entrée du labo.
import * as T from '../vendor/three.lab.js';
import { G, SHOP, stockValue } from './game.js';
import { ORES, FORGE, FUSIONS, CARRIER } from './config.js';
import { hooks, labState, labGo, focusOre, specimen, specimenAt, labNodes, tankInfo, labRefresh } from './lab.js';
import { fmt } from './util.js';
import { sunState } from './sky.js';
import { sfx } from './audio.js';
import { LABART } from './artlist.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const vib = (p) => { try { if (localStorage.getItem('zl-vib') !== '0' && navigator.vibrate) navigator.vibrate(p); } catch (e) { /* non pris en charge */ } };
const RM = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

// Postes, dans l'ordre du cercle (sens des aiguilles d'une montre vu de dessus).
const titles = [];
export const ST = [
  { id: 'org', n: 'Cuves des organismes', tab: 'org', w: 4.1, h: 1.9, y: 0.95 },
  { id: 'fusion', n: 'Labo génétique', tab: 'org', w: 3.0, h: 1.9, y: 1.0 },
  { id: 'souche', n: 'Séquenceur d\'ADN', tab: 'org', w: 2.4, h: 2.4, y: 1.2 },
  { id: 'ins', n: 'Raffinerie', tab: 'ins', w: 2.6, h: 2.4, y: 1.15 },
  { id: 'col', n: 'Vitrine des minerais', tab: 'col', w: 3.7, h: 1.6, y: 1.0 },
  { id: 'shop', n: 'Comptoir', tab: 'shop', w: 2.6, h: 1.9, y: 1.0 },
];
const NS = ST.length, STEP = TAU / NS, RS = 5.2, EYE = 1.5, ROOM = 8.4;
const SPECIES = [['worm', [110, 230, 255]], ['snail', [130, 200, 255]], ['larve', [190, 240, 150]], ['fourmi', [230, 170, 120]], ['taupe', [255, 180, 190]], ['serpent', [150, 245, 190]]];
const TANK_DX = 0.68, TANK_C = (SPECIES.length - 1) / 2; // écart et centre de la rangée de cuves
const TK = { y: 0.85, h: 1.45 }; // cadrage d'une cuve (fiche ouverte)

let R = null, scene, cam, cv, ray, env, ok = false, active = false, alpha = 0, onNav = () => {};
const S = { yaw: 0, yawT: 0, st: 0, tank: -1, drag: null, intro: 0, pr: 1, slow: 0, sheet: 'mid', t: 0 };
const camP = new T.Vector3(0, EYE, 0), camL = new T.Vector3(0, 1, -5), wantP = new T.Vector3(), wantL = new T.Vector3();
const groups = [], tankObjs = [];
const picks = []; // objets touchables : { o: Object3D, go: () => void }
const tickers = []; // fonctions appelées à chaque image (station visible seulement)

/* ---------- Illustrations peintes ---------- */
// Machines, panorama, sol et plafond peints (img/lab_*). Chargés à l'entrée du labo ; tant qu'ils ne sont pas
// prêts, la salle en volumes simples reste affichée. Chaque poste enregistre ici sa mise en peinture.
const NOART = typeof location !== 'undefined' && /[?&]noart\b/.test(location.search);
const PAINT = []; let P = false;
function loadPaint() {
  const ks = Object.keys(LABART); if (NOART || !ks.length) return;
  const tx = {}; let n = 0;
  for (const k of ks) {
    const im = new Image(); im.decoding = 'async';
    im.onload = () => {
      const t = new T.CanvasTexture(im); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; tx[k.slice(4)] = t;
      if (++n === ks.length) { P = true; for (const f of PAINT) f(tx); try { R.compile(scene, cam); } catch (e) { /* à la volée */ } }
    };
    im.src = LABART[k].f;
  }
}
// Illustration debout face au visiteur : largeur w, sa ligne de sol (fraction de la hauteur) posée en y0, un peu en retrait.
function plate(g, t, w, ground, z = -0.3, y0 = 0) {
  const h = (w * t.image.height) / t.image.width;
  const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: t, transparent: true, alphaTest: 0.03, toneMapped: false }));
  m.position.set(0, y0 + h / 2 - (1 - ground) * h, z); g.add(m);
  return { m, h, Y: (f) => y0 + (ground - f) * h, X: (f) => (f - 0.5) * w };
}
// Zone touchable invisible (les illustrations ne sont pas des volumes).
function hitArea(g, w, h, x, y, z, go) { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); m.position.set(x, y, z); g.add(m); pick(m, go); return m; }
// Masque tout ce que le groupe contient, sauf la liste donnée.
const hideBut = (g, keep) => { for (const c of g.children) if (!keep.includes(c)) c.visible = false; };
const frame3 = (i, y, h, w) => Object.assign(ST[i], { y, h, w });

/* ---------- Textures procédurales ---------- */
function canvasTex(w, h, draw, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
  return t;
}
const GLOW = () => canvasTex(128, 128, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
let glowTex = null;
function glow(col, s, op = 0.6) {
  const m = new T.SpriteMaterial({ map: glowTex, color: new T.Color(...col.map((v) => v / 255)), blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: op });
  const sp = new T.Sprite(m); sp.scale.set(s, s, 1); return sp;
}
// Étiquette nette (texte dessiné au double de la résolution).
function label(txt, { size = 44, col = '#e8f8ff', sub = '', subCol = '#8fd9f0', h = 0.22, fit = '' } = {}) {
  size *= 2; // texture en double résolution : texte net sur les écrans haute densité
  const c = document.createElement('canvas'), g = c.getContext('2d'), font = `700 ${size}px "Exo 2",ui-sans-serif,sans-serif`, sf = `600 ${Math.round(size * 0.62)}px "Exo 2",ui-sans-serif,sans-serif`;
  g.font = font; let w = Math.max(g.measureText(txt).width, g.measureText(fit).width); if (sub) { g.font = sf; w = Math.max(w, g.measureText(sub).width, g.measureText(fit).width * 0.8); }
  c.width = Math.ceil(w + size * 1.2); c.height = Math.ceil(size * (sub ? 2.2 : 1.5));
  const draw = (t2, s2) => {
    g.clearRect(0, 0, c.width, c.height); g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = 'rgba(80,220,255,.8)'; g.shadowBlur = size * 0.35; g.fillStyle = col; g.fillText(t2, c.width / 2, size * 0.72);
    if (s2) { g.font = sf; g.shadowBlur = size * 0.2; g.fillStyle = subCol; g.fillText(s2, c.width / 2, size * 1.62); }
  };
  draw(txt, sub);
  const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
  const sp = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sp.scale.set((h * c.width) / c.height, h, 1);
  sp.userData.set = (t2, s2) => { draw(t2, s2); tex.needsUpdate = true; };
  return sp;
}

/* ---------- Matériaux ---------- */
let M = {};
function mats() {
  const std = (o) => new T.MeshStandardMaterial(o);
  M = {
    metal: std({ color: 0x9fb2bd, metalness: 0.9, roughness: 0.28 }),
    dark: std({ color: 0x18242c, metalness: 0.7, roughness: 0.45 }),
    chrome: std({ color: 0xe8f0f4, metalness: 1, roughness: 0.12 }),
    // Verre : effet Fresnel (bords lumineux, centre limpide) et reflet vertical. Un seul passage, très léger.
    glass: new T.ShaderMaterial({
      transparent: true, depthWrite: false,
      vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec3 n = normalize(vN); float f = pow(1.0 - abs(dot(n, normalize(vV))), 2.2); float s = smoothstep(0.08, 0.0, abs(n.x + 0.55)) * 0.55 + smoothstep(0.05, 0.0, abs(n.x - 0.7)) * 0.25; float a = clamp(0.05 + f * 0.55 + s, 0.0, 0.9); gl_FragColor = vec4(mix(vec3(0.72, 0.9, 1.0), vec3(1.0), s), a); }',
    }),
    cyan: new T.MeshBasicMaterial({ color: 0x5fe3ff }),
    gold: new T.MeshBasicMaterial({ color: 0xffcf6a }),
    green: new T.MeshBasicMaterial({ color: 0xa8ff8a }),
  };
}

/* ---------- La salle ---------- */
function buildRoom() {
  // Sol : plaques sombres et lignes lumineuses en hexagones.
  const fl = canvasTex(1024, 1024, (g, w) => {
    g.fillStyle = '#0a141b'; g.fillRect(0, 0, w, w);
    const s = 64, hh = s * Math.sqrt(3) / 2;
    g.strokeStyle = 'rgba(95,227,255,.22)'; g.lineWidth = 3;
    for (let r = -1; r < w / hh + 1; r++) for (let q = -1; q < w / (s * 1.5) + 1; q++) {
      const cx = q * s * 1.5, cy = r * hh * 2 + (q % 2 ? hh : 0); g.beginPath();
      for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; const x = cx + Math.cos(a) * s, y = cy + Math.sin(a) * s; k ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.closePath(); g.stroke();
    }
  }, [5, 5]);
  const floor = new T.Mesh(new T.CircleGeometry(ROOM, 72), new T.MeshLambertMaterial({ color: 0x55687a, map: fl, emissive: 0x5fe3ff, emissiveMap: fl, emissiveIntensity: 0.4 }));
  floor.rotation.x = -Math.PI / 2; scene.add(floor);
  // Anneaux lumineux au sol (centre et pied des postes).
  for (const [r, w, op] of [[1.1, 0.03, 0.8], [RS - 0.9, 0.05, 0.55], [ROOM - 0.25, 0.08, 0.9]]) {
    const m = new T.Mesh(new T.RingGeometry(r - w, r + w, 128), new T.MeshBasicMaterial({ color: 0x5fe3ff, transparent: true, opacity: op, blending: T.AdditiveBlending, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = 0.005; scene.add(m);
  }
  // Paroi : panneaux verticaux, joints et voyants.
  const wt = canvasTex(2048, 512, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0e1e28'); gr.addColorStop(0.6, '#13242e'); gr.addColorStop(1, '#0a141a'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 128) {
      g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(x, 0, 4, h); g.fillStyle = 'rgba(160,220,240,.08)'; g.fillRect(x + 4, 0, 2, h);
      g.fillStyle = 'rgba(95,227,255,.55)'; g.fillRect(x + 20, h * 0.82, 88, 3);
      for (let k = 0; k < 3; k++) { g.fillStyle = k === 1 ? 'rgba(168,255,138,.8)' : 'rgba(95,227,255,.6)'; g.fillRect(x + 22 + k * 14, h * 0.14, 6, 6); }
    }
    g.fillStyle = 'rgba(95,227,255,.3)'; g.fillRect(0, h * 0.97, w, 4);
  }, [3, 1]);
  const wall = new T.Mesh(new T.CylinderGeometry(ROOM, ROOM, 3.6, 96, 1, true), new T.MeshBasicMaterial({ map: wt, side: T.BackSide }));
  wall.position.y = 1.8; scene.add(wall);
  PAINT.push((t) => {
    // Paroi : panorama du dôme, trois fois sur le tour (proportions de l'image gardées).
    const HW = (TAU * ROOM) / 3 / 4; t.panorama.wrapS = T.RepeatWrapping; t.panorama.repeat.set(-3, 1);
    wall.geometry.dispose(); wall.geometry = new T.CylinderGeometry(ROOM, ROOM, HW, 96, 1, true); wall.position.y = HW / 2;
    wall.material = new T.MeshBasicMaterial({ map: t.panorama, side: T.BackSide, toneMapped: false, color: 0xd8d8e0 });
    t.sol.wrapS = t.sol.wrapT = T.RepeatWrapping; t.sol.repeat.set(7, 7);
    floor.material = new T.MeshLambertMaterial({ color: 0xb4c0d0, map: t.sol, emissive: 0xffffff, emissiveMap: t.sol, emissiveIntensity: 0.28 });
    t.plafond.wrapS = t.plafond.wrapT = T.RepeatWrapping; t.plafond.repeat.set(12, 3);
    const dome = new T.Mesh(new T.SphereGeometry(ROOM, 64, 12, 0, TAU, 0, Math.PI / 2), new T.MeshBasicMaterial({ map: t.plafond, side: T.BackSide, toneMapped: false, color: 0xb8b8c8 }));
    dome.scale.y = 0.6; dome.position.y = HW; scene.add(dome);
    ribs.visible = sky.visible = stars.visible = false;
  });
  // Dôme géodésique : nervures et verre, ciel derrière.
  const ico = new T.IcosahedronGeometry(ROOM, 3), pos = ico.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, Math.max(0, pos.getY(i)) * 0.72);
  const ribs = new T.LineSegments(new T.EdgesGeometry(ico, 1), new T.LineBasicMaterial({ color: 0xa8e8ff, transparent: true, opacity: 0.32 }));
  ribs.position.y = 3.6; scene.add(ribs);
  // Ciel (dégradé selon l'heure du jeu) et étoiles la nuit.
  const sky = new T.Mesh(new T.SphereGeometry(60, 32, 16), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false,
    uniforms: { top: { value: new T.Color() }, bot: { value: new T.Color() } },
    vertexShader: 'varying float vy; void main(){ vy = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bot; varying float vy; void main(){ gl_FragColor = vec4(mix(bot, top, smoothstep(-0.05, 0.7, vy)), 1.0); }',
  }));
  scene.add(sky);
  const sp = new Float32Array(600 * 3); for (let i = 0; i < 600; i++) { const a = Math.random() * TAU, e = 0.15 + Math.random() * 1.3, r = 55; sp[i * 3] = Math.cos(a) * Math.cos(e) * r; sp[i * 3 + 1] = Math.sin(e) * r; sp[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r; }
  const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(sp, 3));
  const stars = new T.Points(sg, new T.PointsMaterial({ color: 0xffffff, size: 0.18, transparent: true, opacity: 0, depthWrite: false })); scene.add(stars);
  const DAY = [new T.Color(0x2f86d0), new T.Color(0xbfe6ff)], SET = [new T.Color(0x3a3c7a), new T.Color(0xff9a5a)], NIGHT = [new T.Color(0x02060f), new T.Color(0x0d1b33)];
  tickers.push(() => {
    const s = sunState(G.T), mix = (k) => DAY[k].clone().lerp(SET[k], s.set * 0.9).lerp(NIGHT[k], s.night);
    sky.material.uniforms.top.value.copy(mix(0)); sky.material.uniforms.bot.value.copy(mix(1)); stars.material.opacity = s.night * 0.9;
  });
  // Poussière en suspension dans la lumière.
  const n = 160, dp = new Float32Array(n * 3), ds = []; for (let i = 0; i < n; i++) { const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * (ROOM - 0.6); dp[i * 3] = Math.cos(a) * r; dp[i * 3 + 1] = Math.random() * 3.4; dp[i * 3 + 2] = Math.sin(a) * r; ds.push(Math.random() * 9); }
  const dg = new T.BufferGeometry(); dg.setAttribute('position', new T.BufferAttribute(dp, 3));
  const dust = new T.Points(dg, new T.PointsMaterial({ map: glowTex, color: 0x9fe8ff, size: 0.06, transparent: true, opacity: 0.55, blending: T.AdditiveBlending, depthWrite: false })); scene.add(dust);
  tickers.push((dt) => { const a = dg.attributes.position.array; for (let i = 0; i < n; i++) { a[i * 3 + 1] += dt * 0.05; a[i * 3] += Math.sin(S.t * 0.3 + ds[i]) * dt * 0.03; if (a[i * 3 + 1] > 3.4) a[i * 3 + 1] = 0; } dg.attributes.position.needsUpdate = true; });
  // Lumières : ciel et sol, plafonnier, et une lampe qui suit le poste regardé.
  scene.add(new T.HemisphereLight(0xbfe8ff, 0x0a1218, 0.7));
  const key = new T.DirectionalLight(0xffffff, 2.2); scene.add(key, key.target);
  tickers.push(() => { key.position.copy(camP); key.position.y = 4.5; key.target.position.copy(camL); });
}

/* ---------- Postes ---------- */
// Groupe placé sur le cercle, face au centre : x local = droite à l'écran, z local = vers le visiteur.
function station(i) {
  const a = i * STEP, g = new T.Group(); station.k = i;
  g.position.set(Math.sin(a) * RS, 0, -Math.cos(a) * RS); g.rotation.y = -a; scene.add(g); groups[i] = g;
  // Socle commun : estrade et bandeau lumineux.
  const base = new T.Mesh(new T.CylinderGeometry(ST[i].w * 0.62, ST[i].w * 0.66, 0.12, 6), M.dark); base.position.y = 0.06; base.scale.z = 0.5; g.add(base);
  const rim = new T.Mesh(new T.TorusGeometry(ST[i].w * 0.63, 0.012, 6, 6), M.cyan); rim.rotation.x = Math.PI / 2; rim.rotation.z = Math.PI / 6; rim.scale.y = 0.5; rim.position.y = 0.125; g.add(rim);
  PAINT.push(() => { base.visible = rim.visible = false; }); // chaque illustration a son propre socle
  return g;
}
const pick = (o, go) => { o.traverse((m) => { if (m.isMesh || m.isSprite) picks.push({ o: m, go }); }); };
const visible = (i) => Math.abs(angDiff(S.yaw, i * STEP)) < STEP * 1.25;
function angDiff(a, b) { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; }

// Cuve : socle, cylindre de verre, liquide coloré, couvercle, organisme vivant (texture animée), bulles.
function tank(g, x, col, h = 1.15, r = 0.26) {
  const t = new T.Group(); t.position.x = x; g.add(t);
  const c3 = new T.Color(...col.map((v) => v / 255));
  const b = new T.Mesh(new T.CylinderGeometry(r + 0.04, r + 0.07, 0.16, 32), M.metal); b.position.y = 0.2; t.add(b);
  const cap = new T.Mesh(new T.CylinderGeometry(r + 0.05, r + 0.03, 0.1, 32), M.metal); cap.position.y = 0.28 + h + 0.05; t.add(cap);
  const ring = new T.Mesh(new T.TorusGeometry(r + 0.045, 0.012, 8, 40), new T.MeshBasicMaterial({ color: c3 })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.29; t.add(ring);
  const liq = new T.Mesh(new T.CylinderGeometry(r - 0.015, r - 0.015, h * 0.94, 32, 1, true), new T.MeshBasicMaterial({ color: c3, transparent: true, opacity: 0.3, depthWrite: false }));
  liq.position.y = 0.28 + h * 0.47; t.add(liq);
  const gl = new T.Mesh(new T.CylinderGeometry(r, r, h, 40, 1, true), M.glass); gl.position.y = 0.28 + h / 2; t.add(gl);
  const halo = glow(col, r * 3, 0.35); halo.position.set(0, 0.28 + h * 0.4, 0); t.add(halo);
  return { t, liq, h, r, c3 };
}
// Organisme dessiné en 2D, affiché sur un plan qui fait toujours face au visiteur.
const CRS = [], org = []; let crTurn = 0, crFocus = null;
function creature(parent, w, h, y, draw) {
  const c = document.createElement('canvas'); c.width = 256; c.height = Math.round(256 * h / w);
  const g = c.getContext('2d'), tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
  const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: T.DoubleSide }));
  m.position.y = y; parent.add(m);
  const o = { m, due: true, paint: () => { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); const k = c.width / 80; g.setTransform(k, 0, 0, k, 0, 0); draw(g, 80, c.height / k); tex.needsUpdate = true; } };
  // redraw() marque la texture à repeindre ; flushCreatures() en repeint au plus deux par image.
  o.redraw = () => { o.due = true; }; CRS.push(o);
  return o;
}
function flushCreatures() {
  let n = 0;
  if (crFocus && crFocus.due) { crFocus.paint(); crFocus.due = false; n++; }
  for (let k = 0; k < CRS.length && n < 2; k++) { const o = CRS[(crTurn + k) % CRS.length]; if (o.due && o !== crFocus) { o.paint(); o.due = false; n++; crTurn = (crTurn + k + 1) % CRS.length; } }
  for (const o of CRS) o.due = false;
}
const _p = new T.Vector3(), _q = new T.Quaternion(), _q2 = new T.Quaternion(), _up = new T.Vector3(0, 1, 0);
// Le plan tourne autour de la verticale pour toujours faire face au visiteur.
const faceCam = (m) => { m.getWorldPosition(_p); _q2.setFromAxisAngle(_up, Math.atan2(camP.x - _p.x, camP.z - _p.z)); m.parent.getWorldQuaternion(_q); m.quaternion.copy(_q.invert().multiply(_q2)); };

function buildOrg() {
  const g = station(0), tanks = [];
  SPECIES.forEach(([id, col], k) => {
    const x = (k - TANK_C) * TANK_DX, tk = tank(g, x, col);
    const cr = creature(tk.t, 0.44, 0.88, 0.28 + tk.h * 0.48, (c, w, h) => specimen(c, id, w, h, S.t, 6, h - 12));
    // Bulles qui montent.
    const n = 12, bp = new Float32Array(n * 3), bs = []; for (let i = 0; i < n; i++) { bs.push(Math.random()); bp[i * 3] = (Math.random() - 0.5) * 0.3; bp[i * 3 + 2] = (Math.random() - 0.5) * 0.3; }
    const bg = new T.BufferGeometry(); bg.setAttribute('position', new T.BufferAttribute(bp, 3));
    const bub = new T.Points(bg, new T.PointsMaterial({ map: glowTex, color: 0xffffff, size: 0.035, transparent: true, opacity: 0.8, blending: T.AdditiveBlending, depthWrite: false })); tk.t.add(bub);
    const tn = { id, tk, cr, bg, bs, n, by: 0.32, bh: tk.h * 0.9, sh: null }; tanks.push(tn); org.push(cr); tankObjs.push(tk.t);
    pick(tk.t, () => labGo('tank', id));
    PAINT.push(() => {
      hideBut(tk.t, [cr.m, bub]); cr.m.position.y = 1.11; tn.by = 0.62; tn.bh = 0.98;
      // Cuve vide (espèce pas encore créée) : verre assombri.
      tn.sh = new T.Mesh(new T.PlaneGeometry(0.5, 1.08), new T.MeshBasicMaterial({ color: 0x020812, transparent: true, opacity: 0, depthWrite: false })); tn.sh.position.set(0, 1.11, 0.04); tk.t.add(tn.sh);
      hitArea(tk.t, 0.58, 1.5, 0, 1.0, 0.06, () => labGo('tank', id));
    });
  });
  const title = label('CUVES DES ORGANISMES', { size: 46, h: 0.16 }); title.position.set(0, 1.92, 0); g.add(title); titles[station.k] = title;
  // Peinture : les six cuves peintes tombent exactement sur les cuves du jeu (écart 0,68).
  PAINT.push((t) => { plate(g, t.cuves, TANK_DX / 0.1467, 0.919); title.position.y = 2.12; frame3(0, 1.0, 2.3, 4.5); TK.y = 1.08; TK.h = 1.75; });
  tickers.push((dt) => {
    if (!visible(0)) return;
    for (const tn of tanks) {
      const own = tn.id === 'worm' || tn.id === 'snail' || (tn.id === 'larve' ? G.larvae.length : tn.id === 'taupe' ? G.moles.length : tn.id === 'serpent' ? G.snakes.length : G.hill);
      tn.tk.liq.material.opacity = own ? 0.26 + 0.05 * Math.sin(S.t * 2) : 0.07; if (tn.sh) tn.sh.material.opacity = own ? 0 : 0.5;
      if (S.tank < 0 || SPECIES[S.tank][0] === tn.id) tn.cr.redraw(); faceCam(tn.cr.m);
      const a = tn.bg.attributes.position.array; for (let i = 0; i < tn.n; i++) { tn.bs[i] = (tn.bs[i] + dt * (0.15 + (i % 4) * 0.05)) % 1; a[i * 3 + 1] = tn.by + tn.bs[i] * tn.bh; } tn.bg.attributes.position.needsUpdate = true;
    }
  });
}

function buildFusion() {
  const g = station(1);
  // Deux capsules (parents) et la chambre de fusion au centre, entourée d'anneaux.
  const caps = [-1, 1].map((sd) => { const tk = tank(g, sd * 1.05, sd < 0 ? [120, 235, 255] : [200, 255, 160], 0.9, 0.22); const cr = creature(tk.t, 0.38, 0.62, 0.28 + 0.45, (c, w, h) => { const st = labState().fu, f = FUS_OF(st && st.id); if (f) specimenAt(c, sd < 0 ? f.a : f.b, w / 2, h / 2, 1.05 * (1 - (st ? st.ch : 0) * 0.85), S.t, sd); }); return { tk, cr }; });
  const core = new T.Mesh(new T.SphereGeometry(0.34, 40, 24), M.glass); core.position.y = 1.0; g.add(core);
  const inner = new T.Mesh(new T.SphereGeometry(0.16, 32, 16), new T.MeshBasicMaterial({ color: 0x9ff4ff })); inner.position.y = 1.0; g.add(inner);
  const halo = glow([140, 240, 255], 1.6, 0.5); halo.position.y = 1.0; g.add(halo);
  const rings = [0.5, 0.6, 0.7].map((r, k) => { const m = new T.Mesh(new T.TorusGeometry(r, 0.014, 8, 80), k === 1 ? M.green : M.cyan); m.position.y = 1.0; m.rotation.x = Math.PI / 2 + k * 0.5; g.add(m); return m; });
  const ped = new T.Mesh(new T.CylinderGeometry(0.28, 0.4, 0.45, 32), M.metal); ped.position.y = 0.33; g.add(ped);
  // Résultat : l'espèce créée apparaît au cœur de la chambre.
  const res = creature(g, 0.6, 0.6, 1.0, (c, w, h) => { const st = labState().fu; if (st && st.ph === 'done') specimenAt(c, st.id, w / 2, h / 2, 0.2 + 1.0 * clamp((G.T - st.t0) / 0.9, 0, 1), S.t, 2); });
  // Brins d'ADN aspirés des capsules vers le centre.
  const n = 70, pp = new Float32Array(n * 3), ps = Array.from({ length: n }, () => Math.random()), pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(pp, 3));
  const parts = new T.Points(pg, new T.PointsMaterial({ map: glowTex, color: 0xb8fff0, size: 0.07, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false })); g.add(parts);
  const title = label('LABO GÉNÉTIQUE', { size: 46, h: 0.16 }); title.position.set(0, 1.92, 0); g.add(title); titles[station.k] = title;
  pick(g, () => labGo('fusion'));
  let FY = [0.75, 0.25]; // hauteur des brins aspirés : départ, montée
  PAINT.push((t) => {
    // Capsules peintes à ±1,05 (écart 0,758 de la largeur) ; chambre centrale au milieu.
    const pl = plate(g, t.fusion, 2.1 / 0.758, 0.755), cy = pl.Y(0.5);
    for (const cp of caps) { hideBut(cp.tk.t, [cp.cr.m]); cp.cr.m.position.y = pl.Y(0.48); cp.cr.m.scale.set(0.62, 0.62, 1); }
    hideBut(g, [pl.m, halo, res.m, parts, title, ...caps.map((c) => c.tk.t)]);
    halo.position.y = cy; res.m.position.set(0, cy, 0.05); res.m.scale.setScalar(0.85); FY = [pl.Y(0.48), cy - pl.Y(0.48)];
    title.position.y = pl.Y(0.213) + 0.16; frame3(1, 0.56, 1.3, 2.9);
    hitArea(g, 2.7, 1.1, 0, cy, 0.1, () => labGo('fusion'));
  });
  let burst = 0, lastPh = 'idle';
  tickers.push((dt) => {
    if (!visible(1)) return;
    const st = labState().fu || { ch: 0, ph: 'idle' }, ch = st.ch, done = st.ph === 'done';
    if (done && lastPh !== 'done') burst = 1; lastPh = st.ph; burst = Math.max(0, burst - dt * 0.8);
    rings.forEach((r, k) => { r.rotation.z += dt * (0.4 + ch * 6 + burst * 4) * (k % 2 ? -1 : 1); r.scale.setScalar(1 + burst * 0.6 * (k + 1) * 0.3); });
    const e = done ? 1 : ch; inner.scale.setScalar(0.7 + e * 0.9 + Math.sin(S.t * 6) * 0.04 * e); halo.material.opacity = 0.35 + e * 0.5 + burst; halo.scale.setScalar(1.6 + e * 1.2 + burst * 3);
    inner.visible = !done && !P;
    for (const cp of caps) { cp.cr.redraw(dt); faceCam(cp.cr.m); }
    res.m.visible = done; if (done) { res.redraw(dt); faceCam(res.m); }
    parts.material.opacity = ch > 0.02 && !done ? 0.9 : 0;
    const a = pg.attributes.position.array;
    for (let i = 0; i < n; i++) { ps[i] = (ps[i] + dt * (0.4 + ch * 1.6)) % 1; const sd = i % 2 ? 1 : -1, u = ps[i]; a[i * 3] = sd * 1.05 * (1 - u); a[i * 3 + 1] = FY[0] + u * FY[1] + Math.sin(u * 12 + i) * 0.1 * (1 - u); a[i * 3 + 2] = Math.cos(u * 12 + i) * 0.1 * (1 - u); }
    pg.attributes.position.needsUpdate = true;
  });
}
const FUS_OF = (id) => FUSIONS.find((f) => f.id === id);

function buildSouche() {
  const g = station(2);
  // Double hélice d'ADN : deux brins de perles et des barreaux, en rotation lente.
  const n = 44, H0 = 0.35, HH = 2.0, geo = new T.SphereGeometry(0.045, 12, 8);
  const strandA = new T.InstancedMesh(geo, new T.MeshBasicMaterial({ color: 0xa8ff8a }), n), strandB = new T.InstancedMesh(geo, new T.MeshBasicMaterial({ color: 0xffcf6a }), n);
  const rungs = new T.InstancedMesh(new T.CylinderGeometry(0.008, 0.008, 1, 6), new T.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.6 }), n / 2);
  const hx = new T.Group(); hx.add(strandA, strandB, rungs); g.add(hx);
  const col = new T.Mesh(new T.CylinderGeometry(0.42, 0.42, HH + 0.2, 40, 1, true), M.glass); col.position.y = H0 + HH / 2; g.add(col);
  const b = new T.Mesh(new T.CylinderGeometry(0.5, 0.58, 0.3, 40), M.metal); b.position.y = 0.2; g.add(b);
  const tp = new T.Mesh(new T.CylinderGeometry(0.5, 0.46, 0.14, 40), M.metal); tp.position.y = H0 + HH + 0.12; g.add(tp);
  const halo = glow([200, 255, 160], 2.4, 0.3); halo.position.y = 1.3; g.add(halo);
  const holo = label('0 ADN', { size: 56, h: 0.2, col: '#d8ffc8', sub: 'rare disponible', subCol: '#a8ff8a', fit: 'rare disponible · ventes +000 %' }); holo.position.set(0.95, 1.5, 0.1); g.add(holo);
  const title = label('SÉQUENCEUR D\'ADN', { size: 46, h: 0.16 }); title.position.set(0, 2.62, 0); g.add(title); titles[station.k] = title;
  pick(g, () => labGo('souche'));
  PAINT.push((t) => {
    const pl = plate(g, t.sequenceur, 2.7, 0.98);
    col.visible = b.visible = tp.visible = false; holo.position.x = 1.08; title.position.y = pl.Y(0.014) + 0.14;
    frame3(2, 1.38, 2.85, 3.0); hitArea(g, 1.4, 2.6, 0, 1.3, 0.1, () => labGo('souche'));
  });
  const O = new T.Object3D(); let lastA = -1, spin = 0;
  tickers.push((dt) => {
    if (!visible(2)) return;
    const so = labState().so || { ch: 0 }; spin += dt * (0.5 + so.ch * 5);
    hx.visible = !P || so.ch > 0.02; // peint : l'hélice peinte suffit au repos, la 3D tourne pendant le séquençage
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1), y = H0 + 0.05 + u * (HH - 0.1), a = u * TAU * 2.2 + spin;
      O.position.set(Math.cos(a) * 0.26, y, Math.sin(a) * 0.26); O.scale.setScalar(1); O.rotation.set(0, 0, 0); O.updateMatrix(); strandA.setMatrixAt(i, O.matrix);
      O.position.set(Math.cos(a + Math.PI) * 0.26, y, Math.sin(a + Math.PI) * 0.26); O.updateMatrix(); strandB.setMatrixAt(i, O.matrix);
      if (i % 2 === 0) { O.position.set(0, y, 0); O.rotation.set(0, -a, Math.PI / 2); O.scale.set(1, 0.52, 1); O.updateMatrix(); rungs.setMatrixAt(i / 2, O.matrix); }
    }
    strandA.instanceMatrix.needsUpdate = strandB.instanceMatrix.needsUpdate = rungs.instanceMatrix.needsUpdate = true;
    halo.material.opacity = 0.3 + so.ch * 0.6; halo.scale.setScalar(2.4 + so.ch * 2);
    if (G.pr.a !== lastA) { lastA = G.pr.a; holo.userData.set(`${G.pr.a} ADN`, G.pr.t ? `rare disponible · ventes +${Math.round(G.pr.t * 3)} %` : 'rare disponible'); }
    holo.position.y = 1.5 + Math.sin(S.t * 1.4) * 0.03;
  });
}

function buildIns() {
  const g = station(3);
  // Fonderie : four à arche incandescente, creuset sur brûleur qui se remplit du minerai en cours,
  // bascule et coule dans la lingotière ; le lingot frais refroidit puis rejoint la pile de stock.
  const hot = (c, k) => new T.Color(...c.map((v) => v / 255)).lerp(new T.Color(1, 0.62, 0.22), k);
  // Four : corps, cerclages, arche du foyer, braises et cheminée.
  const fx = -0.62, fz = -0.12;
  const body = new T.Mesh(new T.CylinderGeometry(0.5, 0.58, 1.6, 40), M.dark); body.position.set(fx, 0.92, fz); g.add(body);
  for (const y of [0.25, 0.95, 1.62]) { const r = new T.Mesh(new T.TorusGeometry(0.565 - y * 0.04, 0.03, 10, 48), M.chrome); r.rotation.x = Math.PI / 2; r.position.set(fx, y, fz); g.add(r); }
  const mouthM = new T.MeshBasicMaterial({ color: 0xff7a2a, transparent: true, opacity: 0.9 });
  const mouth = new T.Mesh(new T.CircleGeometry(0.26, 32, 0, Math.PI), mouthM); mouth.position.set(fx, 0.62, fz + 0.585); g.add(mouth);
  const mouthB = new T.Mesh(new T.PlaneGeometry(0.52, 0.2), mouthM); mouthB.position.set(fx, 0.52, fz + 0.585); g.add(mouthB);
  const arch = new T.Mesh(new T.TorusGeometry(0.27, 0.025, 8, 32, Math.PI), M.chrome); arch.position.set(fx, 0.62, fz + 0.595); g.add(arch);
  const coreGlow = glow([255, 140, 50], 1.6, 0.55); coreGlow.position.set(fx, 0.62, fz + 0.62); g.add(coreGlow);
  const embN = 10, emb = new T.InstancedMesh(new T.SphereGeometry(0.035, 8, 6), new T.MeshBasicMaterial({ color: 0xffb060 }), embN), O = new T.Object3D();
  for (let i = 0; i < embN; i++) { O.position.set(fx - 0.2 + (i % 5) * 0.1, 0.47 + Math.floor(i / 5) * 0.04, fz + 0.6 + (i % 2) * 0.02); O.updateMatrix(); emb.setMatrixAt(i, O.matrix); }
  g.add(emb);
  const hood = new T.Mesh(new T.ConeGeometry(0.5, 0.38, 40), M.metal); hood.position.set(fx, 1.91, fz); g.add(hood);
  const stack = new T.Mesh(new T.CylinderGeometry(0.08, 0.1, 0.7, 16), M.metal); stack.position.set(fx, 2.35, fz); g.add(stack);
  const heat = glow([255, 120, 40], 0.9, 0.25); heat.position.set(fx, 2.78, fz); g.add(heat);
  const pipe = new T.CatmullRomCurve3([new T.Vector3(fx + 0.45, 1.4, fz), new T.Vector3(0.0, 1.55, -0.2), new T.Vector3(0.12, 1.3, -0.25), new T.Vector3(0.12, 0.62, -0.25)]);
  g.add(new T.Mesh(new T.TubeGeometry(pipe, 40, 0.045, 10), M.chrome));
  // Brûleur : socle et couronne de flammes.
  const bx = 0.12, by = 0.42;
  const burner = new T.Mesh(new T.CylinderGeometry(0.2, 0.24, 0.3, 32), M.dark); burner.position.set(bx, by - 0.12, 0); g.add(burner);
  const bRing = new T.Mesh(new T.TorusGeometry(0.18, 0.018, 8, 40), M.chrome); bRing.rotation.x = Math.PI / 2; bRing.position.set(bx, by + 0.03, 0); g.add(bRing);
  const flameM = new T.MeshBasicMaterial({ color: 0x5fb8ff, transparent: true, opacity: 0.55, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
  const flame = new T.Mesh(new T.ConeGeometry(0.16, 0.26, 24, 1, true), flameM); flame.position.set(bx, by + 0.15, 0); g.add(flame);
  const flame2M = flameM.clone(); flame2M.color.setHex(0xff9a3a);
  const flame2 = new T.Mesh(new T.ConeGeometry(0.1, 0.2, 20, 1, true), flame2M); flame2.position.set(bx, by + 0.12, 0); g.add(flame2);
  // Potence et creuset (pivot sur l'axe de la potence).
  const post = new T.Mesh(new T.CylinderGeometry(0.025, 0.025, 0.72, 10), M.chrome); post.position.set(bx, 0.62, -0.26); g.add(post);
  const piv = new T.Group(); piv.position.set(bx, 0.82, 0); g.add(piv);
  const axle = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 0.56, 10), M.chrome); axle.rotation.x = Math.PI / 2; axle.position.z = -0.02; piv.add(axle);
  const cup = new T.Mesh(new T.CylinderGeometry(0.19, 0.13, 0.3, 32, 1, true), M.metal); piv.add(cup);
  const cupB = new T.Mesh(new T.CircleGeometry(0.13, 32), M.dark); cupB.rotation.x = Math.PI / 2; cupB.position.y = -0.15; piv.add(cupB);
  const lipR = new T.Mesh(new T.TorusGeometry(0.19, 0.018, 8, 40), M.chrome); lipR.rotation.x = Math.PI / 2; lipR.position.y = 0.15; piv.add(lipR);
  const spout = new T.Mesh(new T.ConeGeometry(0.05, 0.1, 12, 1, true), M.chrome); spout.rotation.z = -Math.PI / 2; spout.position.set(0.21, 0.14, 0); piv.add(spout);
  const meltM = new T.MeshBasicMaterial({ color: 0xff8a3a }), melt = new T.Mesh(new T.CircleGeometry(0.175, 32), meltM); melt.rotation.x = -Math.PI / 2; melt.position.y = 0.1; piv.add(melt);
  const meltG = glow([255, 160, 70], 0.9, 0); meltG.position.y = 0.2; piv.add(meltG);
  // Jauge de fonte : arc de points autour du brûleur.
  const RN = 20, ringDots = new T.InstancedMesh(new T.SphereGeometry(0.018, 8, 6), new T.MeshBasicMaterial({ color: 0xffffff }), RN);
  const ON = new T.Color(0xffb35a), OFF = new T.Color(0x24404c);
  for (let i = 0; i < RN; i++) { const a = Math.PI * (1.15 - (i / (RN - 1)) * 1.3); O.position.set(bx + Math.cos(a) * 0.3, by - 0.16, Math.sin(a) * 0.3 * 0.9 + 0.04); O.updateMatrix(); ringDots.setMatrixAt(i, O.matrix); ringDots.setColorAt(i, OFF); }
  g.add(ringDots);
  // Coulée : filet de métal entre le bec et la lingotière.
  const streamM = new T.MeshBasicMaterial({ color: 0xffd08a, transparent: true, opacity: 0.95 });
  const stream = new T.Mesh(new T.CylinderGeometry(0.018, 0.026, 1, 10), streamM); stream.visible = false; g.add(stream);
  // Lingotière et lingot frais.
  let mx = 0.5, my = 0.3, mz = 0;
  const mold = new T.Mesh(new T.BoxGeometry(0.34, 0.12, 0.22), M.dark); mold.position.set(mx, my, 0); g.add(mold);
  const moldR = new T.Mesh(new T.BoxGeometry(0.36, 0.02, 0.24), M.chrome); moldR.position.set(mx, my + 0.065, 0); g.add(moldR);
  const freshM = new T.MeshStandardMaterial({ color: 0x888888, metalness: 0.8, roughness: 0.3, emissive: 0xff7a2a, emissiveIntensity: 0 });
  const fresh = new T.Mesh(new T.BoxGeometry(0.2, 0.05, 0.1), freshM); fresh.position.set(mx, my + 0.07, 0); fresh.visible = false; g.add(fresh);
  const freshG = glow([255, 150, 60], 0.6, 0); freshG.position.set(mx, my + 0.14, 0.05); g.add(freshG);
  // Palette de lingots (stock à vendre), couleur de chaque minerai.
  const PN = 24, pile = new T.InstancedMesh(new T.BoxGeometry(0.16, 0.05, 0.08), new T.MeshStandardMaterial({ color: 0xffffff, metalness: 0.6, roughness: 0.35 }), PN);
  const PL = { x: 0.98, y: 0.15, z: 0.05 };
  const pal = new T.Mesh(new T.BoxGeometry(0.56, 0.06, 0.34), M.metal); pal.position.set(PL.x, PL.y, PL.z); g.add(pal);
  const slot = (i) => { const L = Math.floor(i / 6), j = i % 6, rot = L % 2; const u = (j % 3) - 1, v = Math.floor(j / 3) - 0.5; return rot ? [PL.x + v * 0.18, PL.y + 0.055 + L * 0.052, PL.z + u * 0.09, Math.PI / 2] : [PL.x + u * 0.17, PL.y + 0.055 + L * 0.052, PL.z + v * 0.11, 0]; };
  for (let i = 0; i < PN; i++) { const [x, y, z, r] = slot(i); O.position.set(x, y, z); O.rotation.set(0, r, 0); O.updateMatrix(); pile.setMatrixAt(i, O.matrix); pile.setColorAt(i, OFF); }
  pile.count = 0; g.add(pile);
  // Étincelles.
  const SN = 90, sp = new Float32Array(SN * 3), sv = new Float32Array(SN * 3), sl = new Float32Array(SN);
  const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(sp, 3));
  const sparks = new T.Points(sg, new T.PointsMaterial({ map: glowTex, color: 0xffc070, size: 0.05, transparent: true, blending: T.AdditiveBlending, depthWrite: false })); g.add(sparks);
  for (let i = 0; i < SN; i++) sp[i * 3 + 1] = -9;
  let si = 0;
  const spark = (x, y, z, n, v) => { for (let k = 0; k < n; k++) { const i = si++ % SN, a = Math.random() * TAU; sp[i * 3] = x; sp[i * 3 + 1] = y; sp[i * 3 + 2] = z; sv[i * 3] = Math.cos(a) * v * Math.random(); sv[i * 3 + 1] = v * (0.6 + Math.random()); sv[i * 3 + 2] = Math.sin(a) * v * Math.random(); sl[i] = 0.5 + Math.random() * 0.6; } };
  // Voyants de niveau et étiquettes.
  const dots = Array.from({ length: 5 }, (_, k) => { const m = new T.Mesh(new T.SphereGeometry(0.04, 12, 8), new T.MeshBasicMaterial({ color: 0x24404c })); m.position.set(fx - 0.24 + k * 0.12, 1.22, fz + 0.5); g.add(m); return m; });
  const lv = label('NIV. 1', { size: 50, h: 0.16, sub: 'Vente manuelle', fit: 'Vente automatique' }); lv.position.set(fx, 1.45, fz + 0.62); g.add(lv);
  const info = label('En attente', { size: 40, h: 0.17, sub: '0 lingot', subCol: '#ffd27a', fit: 'Fonte : Platine 100 %' }); info.position.set(0.55, 1.12, 0.1); g.add(info);
  const title = label('RAFFINERIE', { size: 46, h: 0.16 }); title.position.set(0, 3.05, 0); g.add(title); titles[station.k] = title;
  pick(g, () => labGo('ins'));
  // Peinture : la fonderie peinte (creuset en fusion au centre) remplace four, brûleur et creuset ; le bain prend
  // la couleur du minerai, la coulée tombe du bord du creuset dans la lingotière posée devant, la palette à droite.
  let SP = [bx, 1.0, 0], LIP = null;
  const pool = glow([255, 160, 70], 1.3, 0);
  PAINT.push((t) => {
    const pl = plate(g, t.raffinerie, 2.6, 0.947, -0.4), py = pl.Y(0.53);
    pool.position.set(0, py, -0.25); g.add(pool);
    SP = [0, py + 0.05, -0.1]; LIP = [0.02, pl.Y(0.585), 0.4];
    mx = 0.02; my = 0.07; mz = 0.42; mold.position.set(mx, my, mz); moldR.position.set(mx, my + 0.065, mz); fresh.position.set(mx, my + 0.07, mz); freshG.position.set(mx, my + 0.14, mz + 0.05);
    Object.assign(PL, { x: 0.92, y: 0.03, z: 0.42 }); pal.position.set(PL.x, PL.y, PL.z);
    mold.material = pal.material = new T.MeshStandardMaterial({ color: 0x1c2a36, metalness: 0.35, roughness: 0.65 }); moldR.material = M.cyan;
    for (let i = 0; i < PN; i++) { const [x, y, z, r] = slot(i); O.position.set(x, y, z); O.rotation.set(0, r, 0); O.updateMatrix(); pile.setMatrixAt(i, O.matrix); }
    pile.instanceMatrix.needsUpdate = true;
    // Jauge de fonte : arc de points sous le creuset.
    for (let i = 0; i < RN; i++) { const a = Math.PI * (1.15 - (i / (RN - 1)) * 1.3); O.position.set(Math.cos(a) * 0.5, py - 0.05 - Math.sin(a) * 0.12, 0.2); O.rotation.set(0, 0, 0); O.updateMatrix(); ringDots.setMatrixAt(i, O.matrix); }
    ringDots.instanceMatrix.needsUpdate = true;
    dots.forEach((d, k) => d.position.set(-0.24 + k * 0.12, pl.Y(0.92), 0.2));
    lv.position.set(-0.78, pl.Y(0.1), 0.15); info.position.set(0.78, pl.Y(0.1), 0.15); title.position.y = pl.Y(0.032) + 0.16;
    hideBut(g, [pl.m, pool, ringDots, stream, mold, moldR, fresh, freshG, pal, pile, sparks, lv, info, title, ...dots]);
    frame3(3, 1.25, 2.75, 2.8); hitArea(g, 2.5, 2.4, 0, 1.2, 0.05, () => labGo('ins'));
  });
  let key = '', ik = '', prev = null, pour = 0, cool = 1, tilt = 0, pcol = [255, 160, 80], nStock = -1;
  tickers.push((dt) => {
    if (!visible(3)) return;
    const f = G.forge, L = G.forgeLvl, cur = f.cur, busy = cur ? 1 : 0, t = S.t;
    // Début de fonte : petite gerbe ; fin : le creuset bascule et coule.
    if (cur && cur !== prev && !RM) spark(SP[0], SP[1], SP[2], 8, 0.6);
    if (prev && !cur) { pour = 1; pcol = prev.o.c; cool = 0; }
    prev = cur;
    const fl = 0.8 + 0.2 * Math.sin(t * 23) * Math.sin(t * 7.3);
    mouthM.opacity = 0.6 + 0.35 * fl * (busy ? 1 : 0.7); coreGlow.material.opacity = (busy ? 0.7 : 0.35) * fl; heat.material.opacity = (busy ? 0.35 : 0.15) * fl;
    emb.material.color.setRGB(1, 0.55 + 0.2 * fl, 0.25);
    flame.scale.set(1, (busy ? 1.25 : 0.6) * (0.9 + 0.15 * Math.sin(t * 31)), 1); flameM.opacity = busy ? 0.65 : 0.3; flame2.scale.y = (busy ? 1.2 : 0.5) * (0.9 + 0.2 * Math.sin(t * 27 + 1));
    // Bain de métal : couleur du minerai, chauffé au blanc à mesure que la fonte avance.
    const pr = cur ? clamp(f.prog, 0, 1) : 0;
    if (cur) meltM.color.copy(hot(cur.o.c, 0.65 - pr * 0.35)).offsetHSL(0, 0, pr * 0.15);
    else if (pour > 0) meltM.color.copy(hot(pcol, 0.4));
    melt.visible = !!cur || pour > 0.25; melt.position.y = 0.02 + (cur ? 0.03 + pr * 0.08 : pour * 0.1);
    meltG.material.opacity = melt.visible ? 0.25 + pr * 0.45 : 0;
    if (P) { pool.material.color.copy(cur || pour > 0 ? meltM.color : new T.Color(1, 0.6, 0.25)); pool.material.opacity = (cur ? 0.35 + pr * 0.45 : pour > 0 ? 0.5 : 0.18) * fl; pool.scale.setScalar(1.1 + pr * 0.5); }
    for (let i = 0; i < RN; i++) ringDots.setColorAt(i, i < pr * RN ? ON : OFF);
    ringDots.instanceColor.needsUpdate = true;
    // Bascule du creuset et filet de coulée.
    if (pour > 0) pour = Math.max(0, pour - dt / 1.1);
    const want = pour > 0.15 ? -1.05 : 0; tilt += (want - tilt) * Math.min(1, dt * (want ? 9 : 4)); piv.rotation.z = tilt;
    const ca = Math.cos(tilt), sa = Math.sin(tilt), lx = LIP ? LIP[0] : bx + 0.26 * ca - 0.14 * sa, ly = LIP ? LIP[1] : 0.82 + 0.26 * sa + 0.14 * ca, sz = LIP ? LIP[2] : 0;
    stream.visible = tilt < -0.75 && pour > 0.15;
    if (stream.visible) {
      const tx = mx - 0.04, ty = my + 0.08, h = ly - ty; stream.position.set((lx + tx) / 2, (ly + ty) / 2, (sz + mz) / 2); stream.scale.set(0.8 + 0.3 * Math.sin(t * 40), h, 0.8 + 0.3 * Math.sin(t * 40));
      stream.rotation.z = Math.atan2(tx - lx, h) * -1; streamM.color.copy(hot(pcol, 0.55)).offsetHSL(0, 0, 0.2);
      if (!RM && Math.random() < dt * 40) spark(tx, ty, mz, 2, 0.5);
    }
    // Lingot frais : il rougeoie puis prend la couleur de son métal.
    if (cool < 1) {
      if (pour < 0.6) cool = Math.min(1, cool + dt / 1.6);
      fresh.visible = pour < 0.85; fresh.scale.y = clamp((0.85 - pour) * 2.5, 0.05, 1);
      freshM.color.setRGB(...pcol.map((v) => v / 255)); freshM.emissiveIntensity = (1 - cool) * 1.6; freshG.material.opacity = (1 - cool) * 0.7;
    } else { fresh.visible = false; freshG.material.opacity = 0; }
    // Pile de stock.
    const n = Math.min(PN, f.stock.length);
    if (n !== nStock) {
      if (n === 0 && nStock > 0 && !RM) spark(PL.x, PL.y + 0.25, PL.z, 24, 0.9);
      nStock = n; pile.count = n;
      for (let i = 0; i < n; i++) pile.setColorAt(i, new T.Color(...f.stock[i].o.c.map((v) => v / 255)));
      if (pile.instanceColor) pile.instanceColor.needsUpdate = true;
    }
    // Étincelles : gravité, durée de vie.
    for (let i = 0; i < SN; i++) {
      if (sl[i] <= 0) continue; sl[i] -= dt; sv[i * 3 + 1] -= 3.2 * dt;
      sp[i * 3] += sv[i * 3] * dt; sp[i * 3 + 1] += sv[i * 3 + 1] * dt; sp[i * 3 + 2] += sv[i * 3 + 2] * dt;
      if (sl[i] <= 0 || sp[i * 3 + 1] < 0.12) { sl[i] = 0; sp[i * 3 + 1] = -9; }
    }
    sg.attributes.position.needsUpdate = true;
    if (busy && !RM && Math.random() < dt * 6) spark(SP[0] + (Math.random() - 0.5) * 0.2, SP[1], SP[2], 1, 0.4);
    // Voyants et étiquettes.
    dots.forEach((d, k) => d.material.color.setHex(k < Math.min(L, 5) ? 0x5fe3ff : 0x24404c));
    const k2 = L + '' + FORGE(L).auto; if (k2 !== key) { key = k2; lv.userData.set(`NIV. ${L}`, FORGE(L).auto ? 'Vente automatique' : 'Vente manuelle'); }
    const q = f.queue.length, i2 = (cur ? cur.o.n + Math.round(pr * 10) : '-') + '|' + f.stock.length + '|' + q;
    if (i2 !== ik) { ik = i2; info.userData.set(cur ? `Fonte : ${cur.o.n} ${Math.round(pr * 100)} %` : q ? `${q} en file` : 'En attente', `${f.stock.length} lingot${f.stock.length > 1 ? 's' : ''}${f.stock.length ? ' · ' + fmt(stockValue()) : ''}`); }
  });
}

function buildCol() {
  const g = station(4), items = [];
  // Vitrine : un socle par minerai, cône de lumière, minerai 3D qui tourne. Inconnu : silhouette fantôme.
  ORES.forEach((o, k) => {
    const x = (k - 3) * 0.52, c3 = new T.Color(...o.c.map((v) => v / 255)), it = new T.Group(); it.position.x = x; g.add(it);
    const ped = new T.Mesh(new T.CylinderGeometry(0.15, 0.18, 0.7, 6), M.dark); ped.position.y = 0.35; it.add(ped);
    const pr = new T.Mesh(new T.CylinderGeometry(0.155, 0.155, 0.02, 6), M.cyan); pr.position.y = 0.71; it.add(pr);
    const cone = new T.Mesh(new T.ConeGeometry(0.2, 0.9, 24, 1, true), new T.MeshBasicMaterial({ color: c3, transparent: true, opacity: 0.08, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })); cone.position.y = 1.2; it.add(cone);
    const geo = o.m ? new T.BoxGeometry(0.2, 0.08, 0.11) : k % 2 ? new T.OctahedronGeometry(0.11) : new T.IcosahedronGeometry(0.11);
    const real = new T.Mesh(geo, new T.MeshStandardMaterial({ color: c3, metalness: o.m ? 1 : 0.15, roughness: o.m ? 0.25 : 0.05, emissive: c3, emissiveIntensity: o.m ? 0.08 : 0.25, flatShading: !o.m }));
    const ghost = new T.LineSegments(new T.EdgesGeometry(geo), new T.LineBasicMaterial({ color: 0x5fe3ff, transparent: true, opacity: 0.35 }));
    real.position.y = ghost.position.y = 0.9; it.add(real, ghost);
    const halo = glow(o.c, 0.55, 0.4); halo.position.y = 0.9; it.add(halo);
    const nm = label('???', { size: 40, h: 0.17, sub: ' ', fit: 'Améthyste' }); nm.position.set(0, 0.42, 0.24); it.add(nm);
    items.push({ o, it, real, ghost, halo, nm, cone, has: null });
    pick(it, () => { labGo('col'); setTimeout(() => focusOre(o.k), 60); });
  });
  const title = label('VITRINE DES MINERAIS', { size: 46, h: 0.16 }); title.position.set(0, 1.92, 0); g.add(title); titles[station.k] = title;
  // Peinture : vitrine murale posée sur un socle ; chaque minerai flotte dans son alcôve (écart 0,1267 de la largeur).
  let OY = 0.92;
  PAINT.push((t) => {
    const y0 = 0.36, pl = plate(g, t.vitrine, 0.52 / 0.1267, 0.796, -0.3, y0);
    const plinth = new T.Mesh(new T.BoxGeometry(3.9, y0, 0.34), M.dark); plinth.position.set(0, y0 / 2, -0.3); g.add(plinth);
    OY = pl.Y(0.52);
    for (const it of items) {
      hideBut(it.it, [it.real, it.ghost, it.halo, it.nm]);
      it.real.position.z = it.ghost.position.z = it.halo.position.z = -0.18; it.halo.position.y = OY;
      it.nm.position.set(0, y0 - 0.12, 0.05); it.real.scale.setScalar(1.45); it.ghost.scale.setScalar(1.45); it.halo.scale.setScalar(0.75);
      hitArea(it.it, 0.48, 0.75, 0, OY, -0.1, () => { labGo('col'); setTimeout(() => focusOre(it.o.k), 60); });
    }
    title.position.y = pl.Y(0.199) + 0.16; frame3(4, 0.9, 1.75, 4.3);
  });
  tickers.push(() => {
    if (!visible(4)) return;
    for (const it of items) {
      const has = G.disc.has(it.o.k);
      if (has !== it.has) { it.has = has; it.real.visible = it.halo.visible = has; it.ghost.visible = !has; it.cone.material.opacity = has ? 0.1 : 0.03; it.nm.userData.set(has ? it.o.n : '???', has ? fmt(it.o.v) + ' / unité' : 'non découvert'); }
      const r = S.t * 0.6 + it.o.v * 0.01; it.real.rotation.set(0.3, r, 0.1); it.ghost.rotation.copy(it.real.rotation);
      it.real.position.y = it.ghost.position.y = OY + Math.sin(S.t * 1.5 + it.o.v) * 0.025;
    }
  });
}

function buildShop() {
  const g = station(5);
  // Comptoir et deux grandes fioles dont le niveau suit la durée restante de chaque accélérateur.
  const desk = new T.Mesh(new T.BoxGeometry(2.3, 0.75, 0.6), M.dark); desk.position.y = 0.38; g.add(desk);
  const edge = new T.Mesh(new T.BoxGeometry(2.32, 0.03, 0.62), M.cyan); edge.position.y = 0.76; g.add(edge);
  const vials = [['bio', [140, 255, 120], -0.55], ['cat', [90, 210, 255], 0.55]].map(([id, col, x]) => {
    const t = new T.Group(); t.position.set(x, 0.78, 0); g.add(t);
    const gl = new T.Mesh(new T.CylinderGeometry(0.2, 0.24, 0.9, 32, 1, true), M.glass); gl.position.y = 0.45; t.add(gl);
    for (const yy of [0.02, 0.9]) { const rim = new T.Mesh(new T.TorusGeometry(yy ? 0.2 : 0.24, 0.012, 8, 40), M.cyan); rim.rotation.x = Math.PI / 2; rim.position.y = yy; t.add(rim); }
    const neck = new T.Mesh(new T.CylinderGeometry(0.08, 0.2, 0.18, 32, 1, true), M.glass); neck.position.y = 0.99; t.add(neck);
    const cork = new T.Mesh(new T.CylinderGeometry(0.07, 0.07, 0.1, 16), M.metal); cork.position.y = 1.12; t.add(cork);
    const c3 = new T.Color(...col.map((v) => v / 255));
    const liq = new T.Mesh(new T.CylinderGeometry(0.185, 0.225, 1, 32), new T.MeshStandardMaterial({ color: c3, emissive: c3, emissiveIntensity: 0.6, transparent: true, opacity: 0.7, roughness: 0.15 })); t.add(liq);
    const halo = glow(col, 1.1, 0.4); halo.position.y = 0.4; t.add(halo);
    const nm = label(id === 'bio' ? 'Engrais bioactif' : 'Catalyseur plasma', { size: 36, h: 0.09, sub: '' }); nm.position.set(0, -0.2, 0.34); t.add(nm);
    pick(t, () => labGo('shop'));
    return { id, liq, halo, t, gl, neck, cork };
  });
  const title = label('COMPTOIR', { size: 46, h: 0.16 }); title.position.set(0, 2.25, 0); g.add(title); titles[station.k] = title;
  pick(desk, () => labGo('shop'));
  // Peinture : comptoir peint, les deux fioles posées sur ses présentoirs.
  PAINT.push((t) => {
    const pl = plate(g, t.comptoir, 2.6, 0.899);
    desk.visible = edge.visible = false;
    vials.forEach((v, k) => { v.t.position.set(pl.X(k ? 0.829 : 0.171), pl.Y(0.512), 0); v.t.scale.setScalar(0.72); });
    title.position.y = pl.Y(0.097) + 0.16; frame3(5, 0.82, 1.75, 2.85); hitArea(g, 2.5, 1.5, 0, 0.75, 0.1, () => labGo('shop'));
  });
  tickers.push(() => {
    if (!visible(5)) return;
    for (const v of vials) { const f = clamp(G.buf[v.id] / (SHOP[v.id].t * 3), 0.12, 1); v.liq.scale.y = 0.86 * f; v.liq.position.y = 0.02 + 0.43 * f; v.halo.material.opacity = 0.15 + 0.4 * (G.buf[v.id] > 0 ? 1 : 0) * (0.8 + 0.2 * Math.sin(S.t * 3)); }
  });
}

/* ---------- Caméra ---------- */
// Cadrage : la machine tient dans un rectangle de l'écran (F), le reste est laissé à ses commandes.
let vis = { w: 1, h: 1 };
const F = { l: 0, t: 0, r: 1, b: 1 }, FT = { l: 0, t: 0, r: 1, b: 1 };
const FOV = 46;
// Part de la hauteur laissée à la machine ; dessous, ses commandes (1 : pas de bloc dessous).
const FR = [1, 0.5, 0.4, 0.5, 1, 0.5];
const FICHE_W = 0.38; // fiche ouverte : la cuve à gauche, les commandes à droite
function fitDist(w, h) {
  const tv = Math.tan((FOV * Math.PI) / 360), asp = vis.w / Math.max(1, vis.h), th = tv * asp;
  return Math.max((w / 2) / th, (h / 2) / tv) * 1.06;
}
function aim() {
  const st = ST[S.st], a = S.yaw, dir = new T.Vector3(Math.sin(a), 0, -Math.cos(a)), right = new T.Vector3(Math.cos(a), 0, Math.sin(a));
  let x = 0, y = st.y, w = st.w, h = st.h;
  if (S.st === 0 && S.tank >= 0 && !S.drag) { x = (S.tank - TANK_C) * TANK_DX; y = TK.y; w = 0.95; h = TK.h; }
  const D = clamp(fitDist(w, h), 1.2, RS + 2.2);
  wantL.copy(dir).multiplyScalar(RS).addScaledVector(right, x); wantL.y = y;
  wantP.copy(wantL).addScaledVector(dir, -D); wantP.y = clamp(y + 0.25 + D * 0.06, 0.9, 2.4);
  // On reste dans la salle.
  const r = Math.hypot(wantP.x, wantP.z); if (r > ROOM - 0.8) wantP.multiplyScalar((ROOM - 0.8) / r);
}
const bounds = () => {
  const cs = getComputedStyle(document.documentElement);
  return { t: (parseFloat(cs.getPropertyValue('--labT')) || 150) + 2, b: innerHeight - (parseFloat(cs.getPropertyValue('--labB')) || 96) };
};
// Rectangle visé pour la machine selon le poste et la fiche ouverte.
function target() {
  const W = innerWidth, { t, b } = bounds(), av = b - t;
  if (S.st === 0 && S.tank >= 0) { FT.l = 0; FT.r = Math.round(W * FICHE_W); FT.t = t + 10; FT.b = b - 10; return; }
  FT.l = 0; FT.r = W; FT.t = t + (FR[S.st] < 1 ? 26 : 30); FT.b = FR[S.st] < 1 ? t + av * FR[S.st] : b - 64;
}
// Projection recentrée sur F : le poste regardé tombe au milieu de son rectangle.
function layout() {
  const W = innerWidth, H = innerHeight, xc = (F.l + F.r) / 2, yc = (F.t + F.b) / 2, vw = Math.max(80, F.r - F.l), vh = Math.max(80, F.b - F.t);
  vis.w = vw; vis.h = vh;
  const Hf = 2 * Math.max(yc, H - yc), Wf = 2 * Math.max(xc, W - xc);
  cam.fov = (2 * Math.atan(Math.tan((FOV * Math.PI) / 360) * Hf / vh) * 180) / Math.PI; cam.aspect = Wf / Hf;
  cam.setViewOffset(Wf, Hf, Wf / 2 - xc, Hf / 2 - yc, W, H); cam.updateProjectionMatrix();
}

/* ---------- Commandes posées contre les machines ---------- */
// Des blocs HTML (texte net, vrais boutons) accrochés à un point 3D : ils suivent la machine quand la salle tourne.
let HL = null, hint = null;
const cons = [], tags = [];
const _v = new T.Vector3();
const NAMES = { worm: 'Ver', snail: CARRIER.n, larve: 'Larve', fourmi: 'Fourmis', taupe: 'Taupe', serpent: 'Serpent' };
function project(v) { _v.copy(v).project(cam); return [(_v.x + 1) / 2 * innerWidth, (1 - _v.y) / 2 * innerHeight, _v.z]; }
const stAnchor = (i) => { const a = i * STEP; return new T.Vector3(Math.sin(a) * RS, ST[i].y, -Math.cos(a) * RS); };
function buildHolo() {
  HL = document.createElement('div'); HL.id = 'holo'; document.body.appendChild(HL);
  const N = labNodes();
  const mk = (st, node, mode, cls) => { const el = document.createElement('div'); el.className = 'hc ' + cls; el.appendChild(node); HL.appendChild(el); const c = { el, st, mode, ck: '' }; cons.push(c); return c; };
  mk(1, N.fusion, 'below', 'hfus'); mk(2, N.souche, 'below', 'hsou'); mk(3, N.forge, 'below', 'hins'); mk(5, N.shop, 'below', 'hshop');
  const fi = mk(0, N.fiche, 'right', 'hfi');
  // Glisser sur la fiche : espèce suivante ou précédente.
  let fx = 0, fy = 0, fo = false;
  fi.el.addEventListener('pointerdown', (e) => { fx = e.clientX; fy = e.clientY; fo = true; });
  fi.el.addEventListener('pointerup', (e) => { if (!fo) return; fo = false; const dx = e.clientX - fx, dy = e.clientY - fy; if (Math.abs(dx) > 60 && Math.abs(dy) < Math.abs(dx) * 0.6) step(dx < 0 ? 1 : -1); });
  fi.el.addEventListener('pointercancel', () => { fo = false; });
  // Étiquettes au pied des cuves : nom, niveau, pastille quand une amélioration est possible. Les toucher ouvre la fiche.
  SPECIES.forEach(([id], k) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'htag'; b.dataset.id = id;
    b.addEventListener('click', () => { sfx.tap(); vib(8); labGo('tank', id); });
    HL.appendChild(b); tags.push({ b, el: b, id, k, h: '', ck: '' });
  });
  // Bouton de fermeture de la fiche (revient à la vue des cuves).
  const x = document.createElement('button'); x.type = 'button'; x.className = 'hclose'; x.setAttribute('aria-label', 'Fermer la fiche'); x.innerHTML = '<svg class="i"><use href="#i-x"/></svg>';
  x.addEventListener('click', () => { sfx.tap(); labGo('org'); }); N.fiche.prepend(x);
  // Première visite : on montre qu'il suffit de glisser.
  let seen = false; try { seen = localStorage.getItem('zl-swipe') === '1'; } catch (e) { /* ignore */ }
  if (!seen) { hint = document.createElement('div'); hint.className = 'hhint'; hint.innerHTML = '<i></i><span>Glissez pour passer d\'une machine à l\'autre</span>'; HL.appendChild(hint); }
  labRefresh();
}
function swiped() { if (!hint) return; hint.classList.add('off'); const h = hint; hint = null; setTimeout(() => h.remove(), 500); try { localStorage.setItem('zl-swipe', '1'); } catch (e) { /* ignore */ } }
let fz = 0, tagT = 0;
const css = (c, x, y, w, mh, o) => {
  const k = `${x | 0},${y | 0},${w | 0},${mh | 0},${o.toFixed(2)}`; if (k === c.ck) return; c.ck = k;
  const st = c.el.style; st.transform = `translate3d(${x | 0}px,${y | 0}px,0)`; st.opacity = o.toFixed(2);
  if (w) st.width = (w | 0) + 'px'; if (mh) st.maxHeight = (mh | 0) + 'px';
  st.visibility = o < 0.02 ? 'hidden' : 'visible'; st.pointerEvents = o > 0.6 ? 'auto' : 'none';
};
function holo(dt) {
  const W = innerWidth, { b } = bounds();
  fz += ((S.st === 0 && S.tank >= 0 ? 1 : 0) - fz) * Math.min(1, dt * 10);
  const near = (i) => clamp(1 - Math.abs(angDiff(S.yaw, i * STEP)) / (STEP * 0.5), 0, 1);
  const xc = (F.l + F.r) / 2;
  for (const c of cons) {
    let o = near(c.st); if (c.mode === 'right') o *= fz;
    if (o <= 0.01) { css(c, -9999, 0, 0, 0, 0); continue; }
    if (c.mode === 'right') {
      // Fiche : à droite de la cuve, elle la suit.
      if (S.tank >= 0) S.lt = S.tank; const [px] = project(tankObjs[S.lt || 0].getWorldPosition(_p)), w = W - F.r - 8;
      css(c, F.r + 2 + (px - xc), F.t, w, F.b - F.t, o);
    } else {
      const [px] = project(stAnchor(c.st)), w = Math.min(W - 16, 460), top = F.b + 6;
      css(c, (W - w) / 2 + (px - xc), top, w, b - 8 - top, o);
    }
  }
  // Étiquettes des cuves (vue d'ensemble seulement).
  const ot = near(0) * (1 - fz);
  if ((tagT -= dt) <= 0) { tagT = 0.3; for (const t of tags) { const i = tankInfo(t.id), h = `<b>${NAMES[t.id]}</b><span>${i.own ? 'Niv. ' + i.lvl : 'À créer'}</span>${i.can ? '<i></i>' : ''}`; if (h !== t.h) { t.h = h; t.b.innerHTML = h; t.b.classList.toggle('egg', !i.own); } } }
  for (const t of tags) {
    if (ot <= 0.01) { css(t, -9999, 0, 0, 0, 0); continue; }
    _p.set(0, 0.06, 0.36); tankObjs[t.k].localToWorld(_p); const [x, y] = project(_p);
    css(t, x, y, 0, 0, ot);
  }
  if (hint) hint.style.opacity = (near(S.st) * (1 - fz) * (S.drag ? 0.3 : 1)).toFixed(2);
}

/* ---------- Navigation ---------- */
function nearestYaw(i) { return S.yaw + angDiff(S.yaw, i * STEP); }
function step(d) {
  // Fiche ouverte : on passe d'une espèce à l'autre avant de changer de poste.
  if (S.st === 0 && S.tank >= 0) { const k = S.tank + d; if (k >= 0 && k < SPECIES.length) { S.tank = k; sfx.tap(); vib(8); labGo('tank', SPECIES[k][0]); return; } }
  const i = (((S.st + d) % NS) + NS) % NS; S.st = i; S.tank = -1; S.yawT = nearestYaw(i); sfx.whoosh(true); vib(10);
  labGo(ST[i].id); onNav(ST[i].tab);
}
// Le labo a changé de vue (fiche ouverte, navigation, mission) : la caméra suit.
function onView(tab, view, cur) {
  let i = ST.findIndex((s) => s.tab === tab && s.id === tab); let tk = -1;
  if (tab === 'org') { i = view === 'fusion' ? 1 : view === 'souche' ? 2 : 0; if (view === 'fiche') tk = SPECIES.findIndex((s) => s[0] === cur); }
  if (i < 0) return;
  if (i !== S.st || tk !== S.tank) { S.st = i; S.tank = tk; S.yawT = nearestYaw(i); }
}

/* ---------- Gestes sur la scène ---------- */
function gestures() {
  let px = 0, sx = 0, sy = 0, t0 = 0, mode = '', vx = 0, lt = 0, yaw0 = 0;
  cv.addEventListener('pointerdown', (e) => { if (!active) return; S.drag = { id: e.pointerId }; mode = ''; sx = px = e.clientX; sy = e.clientY; t0 = lt = performance.now(); vx = 0; yaw0 = S.yaw; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', (e) => {
    if (!S.drag) return; const now = performance.now(), dx = e.clientX - sx, dy = e.clientY - sy;
    if (!mode && Math.hypot(dx, dy) > 9) mode = Math.abs(dx) > Math.abs(dy) * 0.8 ? (S.st === 0 && S.tank >= 0 ? 'tank' : 'rot') : 'v';
    if (mode === 'rot') { const k = (STEP * 1.15) / Math.max(260, innerWidth); S.yawT = S.yaw = yaw0 - dx * k; vx = (e.clientX - px) / Math.max(1, now - lt); }
    px = e.clientX; lt = now;
  });
  const end = (e) => {
    if (!S.drag) return; const dx = e.clientX - sx; S.drag = null;
    if (mode === 'tank') { if (Math.abs(dx) > 40) step(dx < 0 ? 1 : -1); return; }
    if (mode === 'rot') {
      swiped();
      // Lancer : la vitesse du doigt emporte vers le poste voisin.
      const proj = S.yaw - vx * STEP * 0.55, i = Math.round(proj / STEP), k = ((i % NS) + NS) % NS;
      S.yawT = i * STEP; const ch = k !== S.st; S.st = k; S.tank = -1;
      if (ch) { sfx.whoosh(true); vib(10); } labGo(ST[k].id); onNav(ST[k].tab); return;
    }
    if (!mode && performance.now() - t0 < 500) tap(e.clientX, e.clientY);
  };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
}
function tap(x, y) {
  const nd = new T.Vector2((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
  ray.setFromCamera(nd, cam);
  const hits = ray.intersectObjects(picks.map((p) => p.o), false);
  if (hits.length) { const p = picks.find((q) => q.o === hits[0].object); if (p) { sfx.tap(); vib(10); p.go(); return; } }
  // Toucher le vide dans une fiche : on recule vers les cuves.
  if (S.st === 0 && S.tank >= 0) { sfx.tap(); labGo('org'); }
}

/* ---------- Cycle de vie ---------- */
export function init(opts = {}) {
  if (ok) return true;
  try {
    cv = document.createElement('canvas'); cv.id = 'lab3d'; document.body.appendChild(cv);
    R = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: false, powerPreference: 'high-performance' });
  } catch (e) { if (cv) cv.remove(); return false; }
  onNav = opts.onNav || onNav;
  R.outputColorSpace = T.SRGBColorSpace; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
  S.pr = S.prMax = Math.min(devicePixelRatio || 1, 2); R.setPixelRatio(S.pr); R.setSize(innerWidth, innerHeight, false);
  scene = new T.Scene(); scene.fog = new T.Fog(0x0a141b, 9, 40);
  cam = new T.PerspectiveCamera(FOV, 1, 0.05, 120); ray = new T.Raycaster();
  const pm = new T.PMREMGenerator(R); env = pm.fromScene(new T.RoomEnvironment(), 0.04).texture; scene.environment = env; pm.dispose();
  glowTex = GLOW(); mats();
  buildRoom(); buildOrg(); buildFusion(); buildSouche(); buildIns(); buildCol(); buildShop();
  loadPaint();
  hooks.m3 = true; hooks.view = onView; hooks.close = hide;
  buildHolo(); gestures();
  target(); Object.assign(F, FT); layout();
  aim(); cam.position.copy(wantP); cam.lookAt(wantL); try { R.compile(scene, cam); } catch (e) { /* compilation à la volée */ }
  addEventListener('resize', () => { if (!ok) return; R.setSize(innerWidth, innerHeight, false); target(); Object.assign(F, FT); layout(); });
  document.body.classList.add('lab3d');
  ok = true;
  const st = labState(); if (st) onView(st.tab, st.view, st.cur);
  S.yaw = S.yawT;
  return true;
}
export const ready = () => ok;
// Écran d'une étiquette de cuve (pour le tutoriel).
export const tagEl = (id) => { const t = tags.find((q) => q.id === id); return t && t.b; };
// Entrée : la caméra plonge depuis le haut du dôme jusqu'au poste.
export function show() {
  if (!ok) return; active = true; document.body.classList.add('in3d'); labRefresh();
  const st = labState(); if (st) onView(st.tab, st.view, st.cur); S.yaw = S.yawT;
  target(); Object.assign(F, FT); layout();
  aim(); S.intro = RM ? 0 : 1; camL.copy(wantL);
  camP.set(wantP.x * 0.3, 7.5, wantP.z * 0.3); if (RM) camP.copy(wantP);
}
export function hide() { active = false; document.body.classList.remove('in3d'); }
export function frame(dt) {
  if (!ok) return;
  alpha = clamp(alpha + (active ? dt / 0.35 : -dt / 0.25), 0, 1);
  cv.style.opacity = alpha.toFixed(3); if (alpha <= 0) return;
  S.t += dt;
  // Rotation : suit le doigt, sinon glisse vers le poste visé.
  if (!S.drag) S.yaw += angDiff(S.yaw, S.yawT) * Math.min(1, dt * (RM ? 20 : 7));
  if (!S.drag && Math.abs(angDiff(S.yaw, S.yawT)) < 1e-4) S.yaw = S.yawT;
  // Cadrage : le rectangle de la machine glisse vers sa cible (fiche ouverte, poste avec commandes…).
  target(); let mv = false; const kf = Math.min(1, dt * (RM ? 30 : 8));
  for (const q of ['l', 't', 'r', 'b']) { const d = FT[q] - F[q]; if (Math.abs(d) > 0.3) { F[q] += d * kf; mv = true; } else F[q] = FT[q]; }
  if (mv) layout();
  aim();
  const k = 1 - Math.exp(-dt * (S.drag ? 18 : RM ? 30 : S.intro > 0 ? 2.6 : 6));
  camP.lerp(wantP, k); camL.lerp(wantL, k); S.intro = Math.max(0, S.intro - dt);
  cam.position.copy(camP); cam.lookAt(camL); cam.updateMatrixWorld();
  crFocus = S.st === 0 && S.tank >= 0 ? org[S.tank] : null;
  for (const f of tickers) f(dt);
  flushCreatures();
  holo(dt);
  // Les noms des postes s'effacent derrière une fiche ouverte.
  titles.forEach((t, i) => { const o = i === 0 && fz > 0.05 ? 0 : 1; t.material.opacity += (o - t.material.opacity) * Math.min(1, dt * 10); });
  // Qualité adaptative, plancher à 1,5 (en dessous l'image devient floue) ; on remonte dès que tout va bien.
  S.slow = S.slow * 0.95 + (dt > 1 / 50 ? 1 : dt < 1 / 58 ? -1 : 0) * 0.05;
  if (S.slow > 0.6 && S.pr > 1.5) { S.pr = Math.max(1.5, S.pr - 0.25); R.setPixelRatio(S.pr); R.setSize(innerWidth, innerHeight, false); S.slow = 0; }
  else if (S.slow < -0.9 && S.pr < S.prMax) { S.pr = Math.min(S.prMax, S.pr + 0.25); R.setPixelRatio(S.pr); R.setSize(innerWidth, innerHeight, false); S.slow = 0; }
  R.render(scene, cam);
}
