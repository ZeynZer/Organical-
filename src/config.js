// Monde, positions et équilibrage. Toutes les longueurs sont en unités monde (1 unité = 1 cm).
export const W = 440, SURF = 230, DEPTH = 1650, H = SURF + DEPTH, Y0 = SURF - 14;
// Noyau terrestre, sous la dernière couche : on le voit en bas de la carte et le percer débloque la zone suivante.
export const CORE_GAP = 22, CORE_VIS = 230; // espace entre le sol et la croûte du noyau, hauteur visible sous le sol

/* ---------- Zones ---------- */
// Chaque zone est une partie à part (sa propre sauvegarde). La suivante se débloque en perçant le noyau de la précédente.
// val : multiplicateur de la valeur des minerais ; spd : vitesse du transporteur de surface.
export const ZONES = [
  { k: 'prairie', n: 'Prairie', lvl: 1, col: [126, 214, 140], val: 1, spd: 1, d: 'Humus, argile fossile, grottes de cristal et roche volcanique.',
    carrier: { k: 'escargot', n: 'Escargot', pl: 'escargots', un: 'un escargot', lat: 'Cornu aspersum' }, core: 25e6 },
  { k: 'plage', n: 'Plage', lvl: 2, col: [255, 206, 120], val: 2, spd: 1.35, d: 'Sable doré, grès coquillier, récif fossile et grottes marines. Minerais deux fois plus précieux.',
    carrier: { k: 'crabe', n: 'Crabe', pl: 'crabes', un: 'un crabe', lat: 'Carcinus maenas' }, core: 120e6 },
];
const ADMIN0 = typeof location !== 'undefined' && /[?&]admin\b/.test(location.search);
export const ZMETA = ADMIN0 ? 'zl-zones-admin' : 'zl-zones';
// État partagé entre les zones : zones débloquées, noyaux percés, zone en cours. Le mode admin a toutes les zones.
export function zoneMeta() {
  let m = null; try { m = JSON.parse(localStorage.getItem(ZMETA) || 'null'); } catch (e) { m = null; }
  if (!m || !Array.isArray(m.u)) m = { u: ['prairie'], done: [], cur: 'prairie' };
  if (!Array.isArray(m.done)) m.done = [];
  if (ADMIN0) for (const z of ZONES) if (!m.u.includes(z.k)) m.u.push(z.k);
  return m;
}
export function saveMeta(m) { try { localStorage.setItem(ZMETA, JSON.stringify(m)); } catch (e) { /* stockage indisponible */ } }
const ZM = zoneMeta();
export const ZONE = ZONES.find((z) => z.k === ZM.cur && ZM.u.includes(z.k)) || ZONES[0];
export const NEXT_ZONE = ZONES[ZONES.indexOf(ZONE) + 1] || null;
export const CARRIER = ZONE.carrier;
export const BEACH = ZONE.k === 'plage';
// Direction artistique « nuit cosmique » (Prairie) : nébuleuse, montagnes, sol sombre, galeries bioluminescentes.
export const NEON = !BEACH;
// Échelle d'affichage du dôme et de la raffinerie (plus imposants en nuit cosmique).
export const DS = NEON ? 1.52 : 1, RF = NEON ? 1.16 : 1;
// Repères de la raffinerie (unités locales, avant l'échelle RF) : portail, entrée du brut, sortie du raffiné, fumée.
// Mis à jour quand l'illustration peinte remplace le dessin en code.
export const REFG = { cx: 4, cy: -50, r: 13, ix: -27, iy: -36, ox: 21, oy: -18.4, top: -104, smx: -4, smy: -99 };
// Percée du noyau : profondeur à atteindre (un creuseur doit y être allé) et prix de la sonde thermique.
export const CORE = { dep: DEPTH - 80, cost: ZONE.core };
export const LAB_X = 60;                 // centre du dôme
// Complexe souterrain (x monde, profondeur) : trois étages. LAB_GEN garde l'ancienne emprise (deux étages)
// pour la génération des minerais : leur ordre, donc les sauvegardes, ne change pas.
export const LAB_UG = { x0: 2, x1: 154, d: 184 }, LAB_GEN = { x1: 154, d: 124 };
// Terriers des vers (jusqu'à 10). Les trois premiers gardent leur place historique (sauvegardes).
export const HOLES = [180, 262, 344, 221, 303, 201, 241, 283, 323, 160];
export const MAX_SNAILS = 6, MAX_LARVAE = 2, MAX_MOLES = 2, MAX_SNAKES = 3;
export const ANT_X = 136;                // fourmilière, entre le dôme et le premier terrier
export const FX = 406;                   // centre de la raffinerie
export const HOPPER_X = 380;             // entrée du convoyeur
export const PILE_MAX = 10;
export const DAY_LEN = 420;              // durée d'un cycle jour / nuit, en secondes

// m: 1 = métal (lingot), 0 = gemme (taille brillant). v = valeur une fois raffiné.
export const ORES = [
  { k: 'fer', n: 'Fer', v: 3, d: 0, w: 10, c: [172, 178, 190], m: 1 },
  { k: 'cuivre', n: 'Cuivre', v: 8, d: 40, w: 6, c: [236, 132, 78], m: 1 },
  { k: 'argent', n: 'Argent', v: 22, d: 140, w: 4, c: [226, 232, 242], m: 1 },
  { k: 'quartz', n: 'Quartz', v: 55, d: 240, w: 2.6, c: [206, 232, 255], m: 0 },
  { k: 'or', n: 'Or', v: 150, d: 400, w: 1.8, c: [255, 200, 70], m: 1 },
  { k: 'amethyste', n: 'Améthyste', v: 420, d: 650, w: 1.2, c: [186, 116, 255], m: 0 },
  { k: 'opale', n: 'Opale', v: 1300, d: 950, w: 0.8, c: [150, 236, 226], m: 0 },
];

if (ZONE.val !== 1) for (const o of ORES) o.v = Math.round(o.v * ZONE.val);

// Biomes de profondeur (d : début, en cm sous la surface) : chacun a son décor, son ambiance et ses particules.
export const BIOMES = [
  { k: 'terreau', n: 'Terreau et racines', d: 0, c: [226, 184, 120], t: 'Humus vivant, racines et réseaux de mycélium.' },
  { k: 'argile', n: 'Argile fossile', d: 300, c: [240, 186, 130], t: 'Coquillages et squelettes pris dans l\'argile depuis des millions d\'années.' },
  { k: 'cristal', n: 'Grottes de cristal', d: 680, c: [196, 150, 255], t: 'Géodes et grappes de cristaux luminescents.' },
  { k: 'nappe', n: 'Nappe phréatique', d: 950, c: [110, 205, 255], t: 'Poches d\'eau souterraine et roche ruisselante.' },
  { k: 'magma', n: 'Roche volcanique', d: 1200, c: [255, 136, 64], t: 'Basalte, obsidienne et veines de magma.' },
];
// Plage : mêmes profondeurs, autres décors.
if (BEACH) [['Sable doré', 'Sable chaud, coquillages et racines d\'oyats.', [255, 214, 140]], ['Grès coquillier', 'Grès tendre pétri de coquilles et d\'oursins fossiles.', [240, 190, 130]], ['Récif fossile', 'Coraux pétrifiés et grappes de cristaux marins.', [120, 230, 220]], ['Grotte marine', 'L\'océan s\'infiltre : poches d\'eau salée et roche ruisselante.', [90, 190, 255]]].forEach(([n, t, c], i) => Object.assign(BIOMES[i], { n, t, c }));
export const biomeAt = (d) => { let i = 0; while (i < BIOMES.length - 1 && d >= BIOMES[i + 1].d) i++; return i; };
// Rareté d'un minerai (0 commun, 1 rare, 2 précieux) : règle l'ampleur de l'effet de découverte.
export const tierOf = (o) => { const i = ORES.indexOf(o); return i >= 5 ? 2 : i >= 3 ? 1 : 0; };
// Caractéristiques : chacune a son niveau (t = { dig, dep, len, sense } ...). Le niveau global = 1 + somme des améliorations.
export const WORM = (t, L = 1) => ({ dig: 20 * (1 + 0.15 * (t.dig - 1)), run: 60 * (1 + 0.12 * (t.dig - 1)), dep: 120 + 50 * (t.dep - 1), len: 230 + 80 * (t.len - 1), sense: 28 + 5 * (t.sense - 1), auto: L >= 5 });
export const SNAIL = (t) => ({ spd: 10 * ZONE.spd * (1 + 0.2 * (t.spd - 1)), cap: 2 + (t.cap - 1) });
export const LARVA = (t) => ({ dig: 13 * (1 + 0.15 * (t.dig - 1)), run: 42 * (1 + 0.12 * (t.dig - 1)), dep: 300 + 70 * (t.dep - 1), len: 440 + 90 * (t.dig - 1), sense: 42, cap: 2 + (t.cap - 1), auto: true });
// Taupe : creuse vite, très profond, et récolte tout le filon autour du minerai trouvé.
export const TAUPE = (t) => ({ dig: 30 * (1 + 0.15 * (t.dig - 1)), run: 80 * (1 + 0.12 * (t.dig - 1)), dep: 460 + 80 * (t.dep - 1), len: 560 + 100 * (t.dig - 1), sense: 64, vein: 14 + 4 * (t.vein - 1), cap: 3 + (t.vein - 1), auto: true });
// Serpent : le creuseur ultime. Galeries étroites, il file très vite, descend jusqu'aux roches volcaniques,
// ne remonte que la gueule pleine et engloutit tout le filon autour de chaque minerai.
export const SERPENT = (t) => ({ dig: 44 * (1 + 0.15 * (t.dig - 1)), run: 130 * (1 + 0.12 * (t.dig - 1)), dep: Math.min(DEPTH - 24, 920 + 110 * (t.dep - 1)), len: 1200 + 160 * (t.dig - 1), sense: 96, vein: 22 + 5 * (t.vein - 1), cap: 6 + 2 * (t.vein - 1), auto: true });
// Fourmis : une file d'ouvrières, chacune porte un minerai brut des terriers à la raffinerie.
export const ANT = (t) => ({ spd: 15 * (1 + 0.18 * (t.spd - 1)), n: Math.min(40, 4 + 2 * (t.cnt - 1)) });
// Fiches : caractéristiques améliorables, prix de base et croissance.
export const TRAITS = {
  worm: [
    { k: 'dig', n: 'Creusage', d: 'Vitesse de creusage et de déplacement', ic: 'i-bolt', b: 10, g: 1.42 },
    { k: 'dep', n: 'Profondeur', d: 'Profondeur maximale atteinte', ic: 'i-depth', b: 12, g: 1.44 },
    { k: 'len', n: 'Endurance', d: 'Longueur de galerie par sortie', ic: 'i-org', b: 10, g: 1.42 },
    { k: 'sense', n: 'Flair', d: 'Distance de détection des minerais', ic: 'i-gem', b: 8, g: 1.4 },
  ],
  snail: [
    { k: 'spd', n: 'Vitesse', d: 'Allure sur le terrain', ic: 'i-bolt', b: 16, g: 1.45 },
    { k: 'cap', n: 'Charge', d: 'Brut porté par voyage', ic: 'i-shop', b: 24, g: 1.6 },
  ],
  larve: [
    { k: 'dig', n: 'Mandibules', d: 'Vitesse de creusage et longueur de galerie', ic: 'i-bolt', b: 300, g: 1.5 },
    { k: 'dep', n: 'Profondeur', d: 'Profondeur maximale atteinte', ic: 'i-depth', b: 350, g: 1.5 },
    { k: 'cap', n: 'Charge', d: 'Minerais ramenés par sortie', ic: 'i-gem', b: 500, g: 1.65 },
  ],
  taupe: [
    { k: 'dig', n: 'Griffes', d: 'Vitesse de creusage et longueur de galerie', ic: 'i-bolt', b: 2500, g: 1.6 },
    { k: 'dep', n: 'Profondeur', d: 'Profondeur maximale atteinte', ic: 'i-depth', b: 3000, g: 1.6 },
    { k: 'vein', n: 'Flair des filons', d: 'Rayon de récolte autour d\'un minerai et charge par sortie', ic: 'i-gem', b: 4000, g: 1.75 },
  ],
  serpent: [
    { k: 'dig', n: 'Écailles', d: 'Vitesse de glisse, de creusage et longueur de galerie', ic: 'i-bolt', b: 180000, g: 1.6 },
    { k: 'dep', n: 'Profondeur', d: 'Profondeur maximale atteinte', ic: 'i-depth', b: 220000, g: 1.65 },
    { k: 'vein', n: 'Mâchoires', d: 'Rayon du filon englouti et minerais par sortie', ic: 'i-gem', b: 300000, g: 1.75 },
  ],
  fourmi: [
    { k: 'spd', n: 'Pattes', d: 'Vitesse des ouvrières', ic: 'i-bolt', b: 1200, g: 1.55 },
    { k: 'cnt', n: 'Ouvrières', d: 'Deux fourmis de plus dans la file', ic: 'i-org', b: 1500, g: 1.6 },
  ],
};
// Fusion génétique : deux parents donnent une nouvelle espèce. Les parents restent dans la colonie (on prélève leur ADN).
export const FUSIONS = [
  { id: 'larve', a: 'worm', b: 'worm', n: 'Larve de hanneton', lat: 'Melolontha melolontha', cost: [400, 6000], need: 2, max: 2, d: 'Creuse plus lentement mais bien plus profond, et ramène plusieurs minerais par sortie. Toujours autonome.' },
  { id: 'fourmi', a: 'larve', b: 'snail', n: 'Fourmis', lat: 'Lasius niger', cost: [8000], max: 1, d: 'Une fourmilière : une file d\'ouvrières porte le brut des terriers à la raffinerie, un minerai chacune.' },
  { id: 'taupe', a: 'worm', b: 'larve', n: 'Taupe', lat: 'Talpa europaea', cost: [30000, 250000], max: 2, d: 'Creuse vite et très profond, et récolte tout le filon autour de chaque minerai trouvé. Livre par le labo.' },
  { id: 'serpent', a: 'taupe', b: 'larve', n: 'Serpent', lat: 'Zamenis longissimus', cost: [500000, 3500000, 18000000], max: 3, d: 'Le creuseur ultime : il glisse jusqu\'aux roches volcaniques, ne remonte que la gueule pleine et engloutit des filons entiers. Robe personnalisable.' },
];
// Robes du serpent : teinte du dos (a), du ventre (b), des motifs (p) ; ir : reflets irisés.
export const SKINS = [
  { k: 'emeraude', n: 'Émeraude', a: [36, 158, 96], b: [214, 236, 150], p: [10, 58, 40] },
  { k: 'corail', n: 'Corail', a: [214, 58, 46], b: [252, 222, 140], p: [24, 18, 22] },
  { k: 'azur', n: 'Azur', a: [44, 120, 226], b: [196, 232, 255], p: [12, 32, 86] },
  { k: 'or', n: 'Or blanc', a: [238, 204, 112], b: [255, 246, 214], p: [196, 116, 44] },
  { k: 'amethyste', n: 'Améthyste', a: [136, 74, 206], b: [232, 206, 255], p: [52, 22, 96] },
  { k: 'jade', n: 'Jade', a: [96, 196, 176], b: [228, 250, 238], p: [22, 92, 92] },
  { k: 'sable', n: 'Sable', a: [190, 146, 96], b: [244, 226, 196], p: [92, 58, 34] },
  { k: 'obsidienne', n: 'Obsidienne', a: [34, 32, 44], b: [96, 94, 116], p: [8, 8, 12], ir: 1 },
];
export const PATTERNS = [
  { k: 'losanges', n: 'Losanges' }, { k: 'anneaux', n: 'Anneaux' }, { k: 'taches', n: 'Taches' }, { k: 'uni', n: 'Uni' },
];
// Motte d'humus : ce que ramène un ver qui n'a trouvé aucun minerai (le jeu ne se bloque jamais).
export const HUMUS = { k: 'humus', n: 'Humus', v: 1, d: 0, w: 0, c: [118, 84, 58], m: 1 };
export const FORGE = (L) => ({ t: 3.2 * Math.pow(0.86, L - 1), auto: L >= 5 });
export const COST = {
  worm: (L) => Math.round(12 * Math.pow(1.55, L - 1)),
  snail: (L) => Math.round(20 * Math.pow(1.6, L - 1)),
  forge: (L) => Math.round(30 * Math.pow(1.65, L - 1)),
  wormPop: (n) => Math.round(150 * Math.pow(2.8, n - 1)),   // n = nombre de vers déjà présents
  snailPop: (n) => Math.round(120 * Math.pow(2.6, n - 1)),
  trait: (sp, k, L) => { const t = TRAITS[sp].find((x) => x.k === k); return Math.round(t.b * Math.pow(t.g, L - 1)); },
};
export const AUTO_LVL = 5;
export const BOOST = { t: 4, worm: 2.2, snail: 2.6 };

// Mutations : chaque fusion tire une mutation et sa rareté. b : bonus selon la rareté (fraction, ou unités pour « ajout »).
export const RARITY = [
  { n: 'Commune', p: 0.6, c: [196, 214, 224] },
  { n: 'Rare', p: 0.28, c: [110, 205, 255] },
  { n: 'Épique', p: 0.1, c: [200, 146, 255] },
  { n: 'Légendaire', p: 0.02, c: [255, 204, 84] },
];
export const MUTS = {
  vif: { n: 'Métabolisme vif', u: 'de vitesse', b: [0.1, 0.2, 0.35, 0.6], sp: ['larve', 'taupe', 'serpent', 'fourmi'] },
  abyssal: { n: 'Abyssal', u: 'de profondeur', b: [0.1, 0.2, 0.35, 0.6], sp: ['larve', 'taupe', 'serpent'] },
  flair: { n: 'Flair aiguisé', u: 'de détection', b: [0.15, 0.3, 0.5, 0.8], sp: ['larve', 'taupe', 'serpent'] },
  endurant: { n: 'Endurant', u: 'de galerie', b: [0.15, 0.3, 0.5, 0.8], sp: ['larve', 'taupe', 'serpent'] },
  glouton: { n: 'Glouton', u: 'minerai', add: 1, b: [1, 1, 2, 3], sp: ['larve', 'taupe', 'serpent'] },
  colonie: { n: 'Colonie prolifique', u: 'ouvrière', add: 1, b: [2, 4, 6, 10], sp: ['fourmi'] },
};
export const RESEQ = 1; // coût d'un re-séquençage, en ADN rare

// Nouvelle souche (prestige) : la colonie repart de zéro contre de l'ADN rare.
// Chaque fragment gagné ajoute pour toujours un bonus sur les ventes ; on le dépense en plus dans le génome.
export const PRESTIGE = { min: 25000, gain: (e) => Math.floor(Math.sqrt(Math.max(0, e) / 25000)), val: 0.03 };
export const GENOME = [
  { k: 'vit', n: 'Métabolisme', d: 'Vitesse de tous les organismes', ic: 'i-bolt', b: 1, g: 1.6, f: (L) => `+${L * 8} %` },
  { k: 'val', n: 'Raffinage d\'élite', d: 'Valeur des ventes', ic: 'i-gem', b: 1, g: 1.6, f: (L) => `+${L * 10} %` },
  { k: 'mut', n: 'Mutagène', d: 'Chances de mutations rares, épiques et légendaires', ic: 'i-dna', b: 2, g: 1.8, max: 8, f: (L) => `×${(1 + L * 0.25).toFixed(2).replace('.', ',')}` },
  { k: 'cap', n: 'Capital de départ', d: 'Crédits offerts à chaque nouvelle souche', ic: 'i-coin', b: 1, g: 1.5, f: (L) => `${(1000 * L * L).toLocaleString('fr-FR')} €` },
];
export const geneCost = (g, L) => Math.round(g.b * Math.pow(g.g, L));

// Événements souterrains : apparaissent à portée des creuseurs, durent un temps limité.
export const EVENTS = {
  geode: { n: 'Cavité de cristaux', d: 'Une poche de gemmes vient de s\'ouvrir.', c: [200, 150, 255], dur: 150, ic: 'i-gem', w: 3 },
  eau: { n: 'Poche d\'eau', d: 'Percez-la : toute la colonie est revigorée.', c: [110, 205, 255], dur: 120, ic: 'i-leaf', w: 2 },
  bloc: { n: 'Bloc rare', d: 'Attaquez-le à plusieurs, ou touchez-le pour aider.', c: [255, 200, 90], dur: 160, ic: 'i-hex', w: 3 },
  fossile: { n: 'Fossile', d: 'Un fossile affleure : un creuseur peut le dégager.', c: [240, 222, 186], dur: 150, ic: 'i-star', w: 2 },
};
export const FOSSILS = ['Ammonite', 'Trilobite', 'Nautile', 'Dent de mégalodon', 'Oursin fossile', 'Crinoïde'];
