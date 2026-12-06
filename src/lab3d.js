// Labo en 3D : l'intérieur du dôme, en perspective. Six postes disposés en cercle autour du visiteur :
// cuves des organismes, labo génétique, séquenceur d'ADN, raffinerie, vitrine des minerais, comptoir.
// On tourne d'un poste à l'autre en glissant, on touche un objet pour l'ouvrir ; le panneau devient une
// feuille à trois hauteurs et la caméra cadre toujours ce qu'il montre. Chargé seulement à l'entrée du labo.
import * as T from '../vendor/three.lab.js';
import { G, SHOP } from './game.js';
import { ORES, FORGE, FUSIONS } from './config.js';
import { hooks, labState, labGo, focusOre, specimen, specimenAt } from './lab.js';
import { sunState } from './sky.js';
import { sfx } from './audio.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const vib = (p) => { try { if (localStorage.getItem('zl-vib') !== '0' && navigator.vibrate) navigator.vibrate(p); } catch (e) { /* non pris en charge */ } };
const RM = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

// Postes, dans l'ordre du cercle (sens des aiguilles d'une montre vu de dessus).
const titles = [];
export const ST = [
  { id: 'org', n: 'Cuves des organismes', tab: 'org', w: 3.6, h: 1.9, y: 0.95 },
  { id: 'fusion', n: 'Labo génétique', tab: 'org', w: 3.0, h: 1.9, y: 1.0 },
  { id: 'souche', n: 'Séquenceur d\'ADN', tab: 'org', w: 2.4, h: 2.4, y: 1.2 },
  { id: 'ins', n: 'Raffinerie', tab: 'ins', w: 2.6, h: 2.4, y: 1.15 },
  { id: 'col', n: 'Vitrine des minerais', tab: 'col', w: 3.7, h: 1.6, y: 1.0 },
  { id: 'shop', n: 'Comptoir', tab: 'shop', w: 2.6, h: 1.9, y: 1.0 },
];
const NS = ST.length, STEP = TAU / NS, RS = 5.2, EYE = 1.5, ROOM = 8.4;
const SPECIES = [['worm', [110, 230, 255]], ['snail', [130, 200, 255]], ['larve', [190, 240, 150]], ['fourmi', [230, 170, 120]], ['taupe', [255, 180, 190]]];
const TANK_DX = 0.7;

let R = null, scene, cam, cv, ray, env, ok = false, active = false, alpha = 0, onNav = () => {};
const S = { yaw: 0, yawT: 0, st: 0, tank: -1, drag: null, intro: 0, pr: 1, slow: 0, sheet: 'mid', t: 0 };
const camP = new T.Vector3(0, EYE, 0), camL = new T.Vector3(0, 1, -5), wantP = new T.Vector3(), wantL = new T.Vector3();
const picks = []; // objets touchables : { o: Object3D, go: () => void }
const tickers = []; // fonctions appelées à chaque image (station visible seulement)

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
  g.position.set(Math.sin(a) * RS, 0, -Math.cos(a) * RS); g.rotation.y = -a; scene.add(g);
  // Socle commun : estrade et bandeau lumineux.
  const base = new T.Mesh(new T.CylinderGeometry(ST[i].w * 0.62, ST[i].w * 0.66, 0.12, 6), M.dark); base.position.y = 0.06; base.scale.z = 0.5; g.add(base);
  const rim = new T.Mesh(new T.TorusGeometry(ST[i].w * 0.63, 0.012, 6, 6), M.cyan); rim.rotation.x = Math.PI / 2; rim.rotation.z = Math.PI / 6; rim.scale.y = 0.5; rim.position.y = 0.125; g.add(rim);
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
    const x = (k - 2) * TANK_DX, tk = tank(g, x, col);
    const cr = creature(tk.t, 0.44, 0.88, 0.28 + tk.h * 0.48, (c, w, h) => specimen(c, id, w, h, S.t, 6, h - 12));
    const nm = label({ worm: 'Ver', snail: 'Escargot', larve: 'Larve', fourmi: 'Fourmis', taupe: 'Taupe' }[id], { size: 40, h: 0.11 }); nm.position.set(0, 0.07, 0.34); tk.t.add(nm);
    // Bulles qui montent.
    const n = 12, bp = new Float32Array(n * 3), bs = []; for (let i = 0; i < n; i++) { bs.push(Math.random()); bp[i * 3] = (Math.random() - 0.5) * 0.3; bp[i * 3 + 2] = (Math.random() - 0.5) * 0.3; }
    const bg = new T.BufferGeometry(); bg.setAttribute('position', new T.BufferAttribute(bp, 3));
    const bub = new T.Points(bg, new T.PointsMaterial({ map: glowTex, color: 0xffffff, size: 0.035, transparent: true, opacity: 0.8, blending: T.AdditiveBlending, depthWrite: false })); tk.t.add(bub);
    tanks.push({ id, tk, cr, bg, bs, n }); org.push(cr);
    pick(tk.t, () => labGo('tank', id));
  });
  const title = label('CUVES DES ORGANISMES', { size: 46, h: 0.16 }); title.position.set(0, 1.92, 0); g.add(title); titles[station.k] = title;
  tickers.push((dt) => {
    if (!visible(0)) return;
    for (const tn of tanks) {
      const own = tn.id === 'worm' || tn.id === 'snail' || (tn.id === 'larve' ? G.larvae.length : tn.id === 'taupe' ? G.moles.length : G.hill);
      tn.tk.liq.material.opacity = own ? 0.26 + 0.05 * Math.sin(S.t * 2) : 0.07;
      if (S.tank < 0 || SPECIES[S.tank][0] === tn.id) tn.cr.redraw(); faceCam(tn.cr.m);
      const a = tn.bg.attributes.position.array; for (let i = 0; i < tn.n; i++) { tn.bs[i] = (tn.bs[i] + dt * (0.15 + (i % 4) * 0.05)) % 1; a[i * 3 + 1] = 0.32 + tn.bs[i] * tn.tk.h * 0.9; } tn.bg.attributes.position.needsUpdate = true;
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
  let burst = 0, lastPh = 'idle';
  tickers.push((dt) => {
    if (!visible(1)) return;
    const st = labState().fu || { ch: 0, ph: 'idle' }, ch = st.ch, done = st.ph === 'done';
    if (done && lastPh !== 'done') burst = 1; lastPh = st.ph; burst = Math.max(0, burst - dt * 0.8);
    rings.forEach((r, k) => { r.rotation.z += dt * (0.4 + ch * 6 + burst * 4) * (k % 2 ? -1 : 1); r.scale.setScalar(1 + burst * 0.6 * (k + 1) * 0.3); });
    const e = done ? 1 : ch; inner.scale.setScalar(0.7 + e * 0.9 + Math.sin(S.t * 6) * 0.04 * e); halo.material.opacity = 0.35 + e * 0.5 + burst; halo.scale.setScalar(1.6 + e * 1.2 + burst * 3);
    inner.visible = !done;
    for (const cp of caps) { cp.cr.redraw(dt); faceCam(cp.cr.m); }
    res.m.visible = done; if (done) { res.redraw(dt); faceCam(res.m); }
    parts.material.opacity = ch > 0.02 && !done ? 0.9 : 0;
    const a = pg.attributes.position.array;
    for (let i = 0; i < n; i++) { ps[i] = (ps[i] + dt * (0.4 + ch * 1.6)) % 1; const sd = i % 2 ? 1 : -1, u = ps[i]; a[i * 3] = sd * 1.05 * (1 - u); a[i * 3 + 1] = 0.75 + u * 0.25 + Math.sin(u * 12 + i) * 0.1 * (1 - u); a[i * 3 + 2] = Math.cos(u * 12 + i) * 0.1 * (1 - u); }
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
  const O = new T.Object3D(); let lastA = -1, spin = 0;
  tickers.push((dt) => {
    if (!visible(2)) return;
    const so = labState().so || { ch: 0 }; spin += dt * (0.5 + so.ch * 5);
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
  // Raffinerie : corps de chambre à plasma, hublot lumineux, tuyaux, voyants de niveau.
  const body = new T.Mesh(new T.CylinderGeometry(0.62, 0.7, 1.9, 40), M.dark); body.position.y = 1.08; g.add(body);
  for (const y of [0.3, 1.0, 1.75]) { const r = new T.Mesh(new T.TorusGeometry(0.69, 0.035, 10, 48), M.chrome); r.rotation.x = Math.PI / 2; r.position.y = y + 0.08; g.add(r); }
  const win = new T.Mesh(new T.CylinderGeometry(0.635, 0.635, 0.5, 40, 1, true, -0.9, 1.8), new T.MeshBasicMaterial({ color: 0xff8a3a, transparent: true, opacity: 0.85, side: T.DoubleSide })); win.position.y = 1.05; g.add(win);
  const plasma = glow([255, 150, 60], 2.2, 0.6); plasma.position.set(0, 1.05, 0.7); g.add(plasma);
  const top = new T.Mesh(new T.ConeGeometry(0.62, 0.45, 40), M.metal); top.position.y = 2.25; g.add(top);
  const stack = new T.Mesh(new T.CylinderGeometry(0.1, 0.12, 0.6, 16), M.metal); stack.position.y = 2.6; g.add(stack);
  for (const sd of [-1, 1]) {
    const cu = new T.CatmullRomCurve3([new T.Vector3(sd * 0.6, 1.6, 0), new T.Vector3(sd * 1.0, 1.7, -0.1), new T.Vector3(sd * 1.15, 0.9, -0.3), new T.Vector3(sd * 1.15, 0.12, -0.3)]);
    g.add(new T.Mesh(new T.TubeGeometry(cu, 40, 0.06, 10), M.chrome));
  }
  const dots = Array.from({ length: 5 }, (_, k) => { const m = new T.Mesh(new T.SphereGeometry(0.045, 12, 8), new T.MeshBasicMaterial({ color: 0x24404c })); m.position.set(-0.34 + k * 0.17, 0.42, 0.64); g.add(m); return m; });
  const lv = label('NIV. 1', { size: 50, h: 0.16, sub: 'Vente manuelle', fit: 'Vente automatique' }); lv.position.set(0, 1.62, 0.75); g.add(lv);
  const title = label('RAFFINERIE', { size: 46, h: 0.16 }); title.position.set(0, 3.05, 0); g.add(title); titles[station.k] = title;
  pick(g, () => labGo('ins'));
  let key = '';
  tickers.push(() => {
    if (!visible(3)) return;
    const L = G.forgeLvl, busy = G.forge.cur ? 1 : 0, p = 0.75 + 0.25 * Math.sin(S.t * (busy ? 9 : 2));
    win.material.opacity = 0.55 + 0.4 * p * (busy ? 1 : 0.6); plasma.material.opacity = (busy ? 0.75 : 0.35) * p;
    dots.forEach((d, k) => d.material.color.setHex(k < Math.min(L, 5) ? 0x5fe3ff : 0x24404c));
    const k2 = L + '' + FORGE(L).auto; if (k2 !== key) { key = k2; lv.userData.set(`NIV. ${L}`, FORGE(L).auto ? 'Vente automatique' : 'Vente manuelle'); }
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
    const nm = label('???', { size: 40, h: 0.12, fit: 'Améthyste' }); nm.position.set(0, 0.42, 0.24); it.add(nm);
    items.push({ o, it, real, ghost, halo, nm, cone, has: null });
    pick(it, () => { labGo('col'); setTimeout(() => focusOre(o.k), 60); });
  });
  const title = label('VITRINE DES MINERAIS', { size: 46, h: 0.16 }); title.position.set(0, 1.92, 0); g.add(title); titles[station.k] = title;
  tickers.push(() => {
    if (!visible(4)) return;
    for (const it of items) {
      const has = G.disc.has(it.o.k);
      if (has !== it.has) { it.has = has; it.real.visible = it.halo.visible = has; it.ghost.visible = !has; it.cone.material.opacity = has ? 0.1 : 0.03; it.nm.userData.set(has ? it.o.n : '???'); }
      const r = S.t * 0.6 + it.o.v * 0.01; it.real.rotation.set(0.3, r, 0.1); it.ghost.rotation.copy(it.real.rotation);
      it.real.position.y = it.ghost.position.y = 0.92 + Math.sin(S.t * 1.5 + it.o.v) * 0.025;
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
    return { id, liq, halo };
  });
  const title = label('COMPTOIR', { size: 46, h: 0.16 }); title.position.set(0, 2.25, 0); g.add(title); titles[station.k] = title;
  pick(desk, () => labGo('shop'));
  tickers.push(() => {
    if (!visible(5)) return;
    for (const v of vials) { const f = clamp(G.buf[v.id] / (SHOP[v.id].t * 3), 0.12, 1); v.liq.scale.y = 0.86 * f; v.liq.position.y = 0.02 + 0.43 * f; v.halo.material.opacity = 0.15 + 0.4 * (G.buf[v.id] > 0 ? 1 : 0) * (0.8 + 0.2 * Math.sin(S.t * 3)); }
  });
}

/* ---------- Caméra ---------- */
// Cadrage : distance pour que la largeur w et la hauteur h tiennent dans la zone visible (au-dessus de la feuille).
let vis = { top: 0, bot: 0, h: 1, w: 1 };
const FOV = 46;
function fitDist(w, h) {
  const tv = Math.tan((FOV * Math.PI) / 360), asp = vis.w / Math.max(1, vis.h), th = tv * asp;
  return Math.max((w / 2) / th, (h / 2) / tv) * 1.06;
}
function aim() {
  const st = ST[S.st], a = S.yaw, dir = new T.Vector3(Math.sin(a), 0, -Math.cos(a)), right = new T.Vector3(Math.cos(a), 0, Math.sin(a));
  let x = 0, y = st.y, w = st.w, h = st.h;
  if (S.st === 0 && S.tank >= 0 && !S.drag) { x = (S.tank - 2) * TANK_DX; y = 0.85; w = 0.95; h = 1.45; }
  const D = clamp(fitDist(w, h), 1.2, RS + 2.2);
  wantL.copy(dir).multiplyScalar(RS).addScaledVector(right, x); wantL.y = y;
  wantP.copy(wantL).addScaledVector(dir, -D); wantP.y = clamp(y + 0.25 + D * 0.06, 0.9, 2.4);
  // On reste dans la salle.
  const r = Math.hypot(wantP.x, wantP.z); if (r > ROOM - 0.8) wantP.multiplyScalar((ROOM - 0.8) / r);
}
// Zone visible : du bas des compteurs du haut au bord de la feuille. Le centre optique y est recalé.
function layout() {
  const W = innerWidth, H = innerHeight, cs = getComputedStyle(document.documentElement);
  const labT = parseFloat(cs.getPropertyValue('--labT')) || 150, labB = parseFloat(cs.getPropertyValue('--labB')) || 96;
  vis.top = labT + 58; vis.bot = H - labB - sheetH(); vis.h = Math.max(80, vis.bot - vis.top); vis.w = W;
  const yc = (vis.top + vis.bot) / 2, Hf = 2 * Math.max(yc, H - yc);
  cam.fov = (2 * Math.atan(Math.tan((FOV * Math.PI) / 360) * Hf / vis.h) * 180) / Math.PI; cam.aspect = W / Hf;
  cam.setViewOffset(W, Hf, 0, Hf / 2 - yc, W, H); cam.updateProjectionMatrix();
  bar.style.top = Math.round(labT - 2) + 'px';
}

/* ---------- Feuille (panneau) à trois hauteurs ---------- */
const panel = () => document.querySelector('#lab .panel');
function sheetH() {
  const cs = getComputedStyle(document.documentElement), labT = parseFloat(cs.getPropertyValue('--labT')) || 150, labB = parseFloat(cs.getPropertyValue('--labB')) || 96;
  const avail = innerHeight - labT - labB, st = G.tut !== -1 ? 'full' : S.sheet;
  return Math.round(st === 'full' ? avail : st === 'mini' ? Math.min(118, avail) : clamp(avail * 0.56, 260, avail));
}
function setSheet(st, snd = true) {
  if (st === S.sheet) return; S.sheet = st; try { localStorage.setItem('zl-sheet', st); } catch (e) { /* ignore */ }
  document.documentElement.style.setProperty('--sh', sheetH() + 'px'); document.body.dataset.sheet = st;
  layout(); if (snd) { sfx.tap(); vib(8); }
}
function sheetDrag() {
  const p = panel(), grip = document.createElement('div'); grip.className = 'grip'; grip.innerHTML = '<i></i>'; p.prepend(grip);
  let y0 = 0, h0 = 0, on = false, moved = 0;
  const start = (e) => { on = true; moved = 0; y0 = e.clientY; h0 = sheetH(); p.parentElement.classList.add('drag'); e.target.setPointerCapture && e.target.setPointerCapture(e.pointerId); };
  const move = (e) => { if (!on) return; const d = y0 - e.clientY; moved = Math.max(moved, Math.abs(d)); document.documentElement.style.setProperty('--sh', clamp(h0 + d, 90, innerHeight) + 'px'); };
  const end = (e) => {
    if (!on) return; on = false; p.parentElement.classList.remove('drag');
    const d = y0 - e.clientY, order = ['mini', 'mid', 'full'], i = order.indexOf(S.sheet);
    let k = i; if (moved < 6) k = (i + 1) % 3; else if (d > 40) k = Math.min(2, i + 1 + (d > 260 ? 1 : 0)); else if (d < -40) k = Math.max(0, i - 1 - (d < -260 ? 1 : 0));
    S.sheet = ''; setSheet(order[k]);
  };
  for (const n of [grip, p.querySelector('.lh')]) { n.addEventListener('pointerdown', start); n.addEventListener('pointermove', move); n.addEventListener('pointerup', end); n.addEventListener('pointercancel', end); }
}

/* ---------- Barre des postes ---------- */
let bar = null;
function buildBar() {
  bar = document.createElement('div'); bar.id = 'st3d';
  bar.innerHTML = `<button class="ar" data-d="-1" type="button" aria-label="Poste précédent"><svg class="i"><use href="#i-next"/></svg></button><div class="nm"><b></b><span>${ST.map(() => '<i></i>').join('')}</span></div><button class="ar" data-d="1" type="button" aria-label="Poste suivant"><svg class="i"><use href="#i-next"/></svg></button>`;
  document.body.appendChild(bar);
  bar.querySelectorAll('.ar').forEach((b) => b.addEventListener('click', () => step(+b.dataset.d)));
  bar.querySelectorAll('.nm i').forEach((d, k) => d.addEventListener('click', () => goStation(k, true)));
}
function refreshBar() { bar.querySelector('b').textContent = ST[S.st].n; bar.querySelectorAll('.nm i').forEach((d, k) => d.classList.toggle('on', k === S.st)); }

/* ---------- Navigation ---------- */
function nearestYaw(i) { return S.yaw + angDiff(S.yaw, i * STEP); }
// Va au poste i. user : demandé par le joueur (on prévient alors le panneau).
function goStation(i, user) {
  i = ((i % NS) + NS) % NS; const ch = i !== S.st; S.st = i; S.yawT = nearestYaw(i); if (user) S.tank = -1;
  refreshBar(); if (ch && user) { sfx.whoosh(true); vib(10); }
  if (user) { labGo(ST[i].id); onNav(ST[i].tab); }
}
function step(d) {
  // Dans les cuves avec une fiche ouverte : on passe d'une espèce à l'autre avant de changer de poste.
  if (S.st === 0 && S.tank >= 0) { const k = S.tank + d; if (k >= 0 && k < SPECIES.length) { S.tank = k; sfx.tap(); vib(8); labGo('tank', SPECIES[k][0]); return; } }
  goStation(S.st + d, true);
}
// Le panneau a changé de vue : la caméra suit.
function onView(tab, view, cur) {
  let i = ST.findIndex((s) => s.tab === tab && s.id === tab); let tk = -1;
  if (tab === 'org') { i = view === 'fusion' ? 1 : view === 'souche' ? 2 : 0; if (view === 'fiche') tk = SPECIES.findIndex((s) => s[0] === cur); }
  if (i < 0) return;
  if (i !== S.st || tk !== S.tank) { S.st = i; S.tank = tk; S.yawT = nearestYaw(i); refreshBar(); }
}

/* ---------- Gestes sur la scène ---------- */
function gestures() {
  let px = 0, py = 0, sx = 0, sy = 0, t0 = 0, mode = '', vx = 0, lt = 0, yaw0 = 0, h0 = 0;
  cv.addEventListener('pointerdown', (e) => { if (!active) return; S.drag = { id: e.pointerId }; mode = ''; sx = px = e.clientX; sy = py = e.clientY; t0 = lt = performance.now(); vx = 0; yaw0 = S.yaw; h0 = sheetH(); cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', (e) => {
    if (!S.drag) return; const now = performance.now(), dx = e.clientX - sx, dy = e.clientY - sy;
    if (!mode && Math.hypot(dx, dy) > 9) mode = Math.abs(dx) > Math.abs(dy) ? 'rot' : 'sheet';
    if (mode === 'rot') { const k = (STEP * 1.15) / Math.max(260, innerWidth); S.yawT = S.yaw = yaw0 - dx * k; vx = (e.clientX - px) / Math.max(1, now - lt); }
    if (mode === 'sheet') document.documentElement.style.setProperty('--sh', clamp(h0 - dy, 90, innerHeight) + 'px');
    px = e.clientX; py = e.clientY; lt = now;
  });
  const end = (e) => {
    if (!S.drag) return; const dx = e.clientX - sx, dy = e.clientY - sy; S.drag = null;
    if (mode === 'rot') {
      // Lancer : la vitesse du doigt emporte vers le poste voisin.
      const proj = S.yaw - vx * STEP * 0.55, i = Math.round(proj / STEP), k = ((i % NS) + NS) % NS;
      if (S.st === 0 && S.tank >= 0 && k === 0 && Math.abs(dx) > 30) { step(dx < 0 ? 1 : -1); S.yawT = nearestYaw(0); return; }
      S.yawT = i * STEP; S.yaw = S.yaw; const ch = k !== S.st; S.st = k; S.tank = -1; refreshBar();
      if (ch) { sfx.whoosh(true); vib(10); } labGo(ST[k].id); onNav(ST[k].tab); return;
    }
    if (mode === 'sheet') { const order = ['mini', 'mid', 'full'], i = order.indexOf(S.sheet); const k = dy < -40 ? Math.min(2, i + 1) : dy > 40 ? Math.max(0, i - 1) : i; S.sheet = ''; setSheet(order[k]); return; }
    if (performance.now() - t0 < 500) tap(e.clientX, e.clientY);
  };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
}
function tap(x, y) {
  const nd = new T.Vector2((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
  ray.setFromCamera(nd, cam);
  const hits = ray.intersectObjects(picks.map((p) => p.o), false);
  if (hits.length) { const p = picks.find((q) => q.o === hits[0].object); if (p) { sfx.tap(); vib(10); p.go(); if (S.sheet === 'mini') setSheet('mid', false); return; } }
  // Toucher le vide : la feuille se range pour profiter de la vue, ou revient.
  setSheet(S.sheet === 'mini' ? 'mid' : 'mini');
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
  buildBar(); sheetDrag(); gestures();
  aim(); cam.position.copy(wantP); cam.lookAt(wantL); try { R.compile(scene, cam); } catch (e) { /* compilation à la volée */ }
  try { S.sheet = localStorage.getItem('zl-sheet') || 'mid'; } catch (e) { S.sheet = 'mid'; }
  if (!['mini', 'mid', 'full'].includes(S.sheet)) S.sheet = 'mid';
  document.body.dataset.sheet = S.sheet;
  hooks.view = onView; hooks.close = hide;
  addEventListener('resize', () => { if (!ok) return; R.setSize(innerWidth, innerHeight, false); document.documentElement.style.setProperty('--sh', sheetH() + 'px'); layout(); });
  document.body.classList.add('lab3d');
  ok = true;
  const st = labState(); if (st) onView(st.tab, st.view, st.cur);
  S.yaw = S.yawT; refreshBar();
  return true;
}
export const ready = () => ok;
// Entrée : la caméra plonge depuis le haut du dôme jusqu'au poste.
export function show() {
  if (!ok) return; active = true; document.body.classList.add('in3d');
  document.documentElement.style.setProperty('--sh', sheetH() + 'px'); layout();
  const st = labState(); if (st) onView(st.tab, st.view, st.cur); S.yaw = S.yawT;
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
  aim();
  const k = 1 - Math.exp(-dt * (S.drag ? 18 : RM ? 30 : S.intro > 0 ? 2.6 : 6));
  camP.lerp(wantP, k); camL.lerp(wantL, k); S.intro = Math.max(0, S.intro - dt);
  cam.position.copy(camP); cam.lookAt(camL);
  crFocus = S.st === 0 && S.tank >= 0 ? org[S.tank] : null;
  for (const f of tickers) f(dt);
  flushCreatures();
  // Le nom du poste courant est déjà dans la barre : on n'affiche que les voisins.
  titles.forEach((t, i) => { const o = i === S.st && !S.drag ? 0 : 0.9; t.material.opacity += (o - t.material.opacity) * Math.min(1, dt * 8); });
  // Qualité adaptative : si les images tardent, on baisse la résolution (et on la remonte si tout va bien).
  // Plancher à 1,5 : en dessous l'image devient floue. On remonte dès que tout va bien.
  S.slow = S.slow * 0.95 + (dt > 1 / 50 ? 1 : dt < 1 / 58 ? -1 : 0) * 0.05;
  if (S.slow > 0.6 && S.pr > 1.5) { S.pr = Math.max(1.5, S.pr - 0.25); R.setPixelRatio(S.pr); R.setSize(innerWidth, innerHeight, false); S.slow = 0; }
  else if (S.slow < -0.9 && S.pr < S.prMax) { S.pr = Math.min(S.prMax, S.pr + 0.25); R.setPixelRatio(S.pr); R.setSize(innerWidth, innerHeight, false); S.slow = 0; }
  // Seule la bande au-dessus de la feuille est dessinée : le reste est caché par le panneau.
  const band = Math.min(innerHeight, Math.round(vis.bot + 28));
  R.setScissorTest(false); R.clear(); // effacement complet : quasi gratuit, évite les restes sous la feuille
  R.setScissorTest(true); R.setScissor(0, innerHeight - band, innerWidth, band);
  R.render(scene, cam);
}
