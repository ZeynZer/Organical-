// Monde, positions et équilibrage. Toutes les longueurs sont en unités monde (1 unité = 1 cm).
export const W = 440, SURF = 230, DEPTH = 1650, H = SURF + DEPTH, Y0 = SURF - 14;
export const LAB_X = 60;                 // centre du dôme
export const LAB_UG = { x0: 2, x1: 154, d: 124 }; // complexe souterrain (x monde, profondeur)
// Terriers des vers (jusqu'à 10). Les trois premiers gardent leur place historique (sauvegardes).
export const HOLES = [180, 262, 344, 221, 303, 201, 241, 283, 323, 160];
export const MAX_SNAILS = 6, MAX_LARVAE = 2;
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

// Caractéristiques : chacune a son niveau (t = { dig, dep, len, sense } ...). Le niveau global = 1 + somme des améliorations.
export const WORM = (t, L = 1) => ({ dig: 20 * (1 + 0.15 * (t.dig - 1)), run: 60 * (1 + 0.12 * (t.dig - 1)), dep: 120 + 50 * (t.dep - 1), len: 230 + 80 * (t.len - 1), sense: 28 + 5 * (t.sense - 1), auto: L >= 5 });
export const SNAIL = (t) => ({ spd: 10 * (1 + 0.2 * (t.spd - 1)), cap: 2 + (t.cap - 1) });
export const LARVA = (t) => ({ dig: 13 * (1 + 0.15 * (t.dig - 1)), run: 42 * (1 + 0.12 * (t.dig - 1)), dep: 300 + 70 * (t.dep - 1), len: 440 + 90 * (t.dig - 1), sense: 42, cap: 2 + (t.cap - 1), auto: true });
// Fiches : caractéristiques améliorables, prix de base et croissance.
export const TRAITS = {
  worm: [
    { k: 'dig', n: 'Creusage', d: 'Vitesse de creusage et de déplacement', ic: 'i-bolt', b: 10, g: 1.5 },
    { k: 'dep', n: 'Profondeur', d: 'Profondeur maximale atteinte', ic: 'i-depth', b: 12, g: 1.55 },
    { k: 'len', n: 'Endurance', d: 'Longueur de galerie par sortie', ic: 'i-org', b: 10, g: 1.5 },
    { k: 'sense', n: 'Flair', d: 'Distance de détection des minerais', ic: 'i-gem', b: 8, g: 1.45 },
  ],
  snail: [
    { k: 'spd', n: 'Vitesse', d: 'Allure sur le terrain', ic: 'i-bolt', b: 16, g: 1.55 },
    { k: 'cap', n: 'Charge', d: 'Brut porté par voyage', ic: 'i-shop', b: 24, g: 1.75 },
  ],
  larve: [
    { k: 'dig', n: 'Mandibules', d: 'Vitesse de creusage et longueur de galerie', ic: 'i-bolt', b: 300, g: 1.6 },
    { k: 'dep', n: 'Profondeur', d: 'Profondeur maximale atteinte', ic: 'i-depth', b: 350, g: 1.6 },
    { k: 'cap', n: 'Charge', d: 'Minerais ramenés par sortie', ic: 'i-gem', b: 500, g: 1.8 },
  ],
};
// Fusion génétique : deux parents donnent une nouvelle espèce. Les parents restent dans la colonie (on prélève leur ADN).
export const FUSIONS = [
  { id: 'larve', a: 'worm', b: 'worm', n: 'Larve de hanneton', lat: 'Melolontha melolontha', cost: [400, 6000], need: 2, d: 'Creuse plus lentement mais bien plus profond, et ramène plusieurs minerais par sortie. Toujours autonome.' },
  { id: 'fourmi', a: 'larve', b: 'snail', n: 'Fourmis', lat: 'Lasius niger', soon: true, d: 'Colonie de transport en file continue.' },
  { id: 'taupe', a: 'worm', b: 'larve', n: 'Taupe', lat: 'Talpa europaea', soon: true, d: 'Creuse large et profond, flaire les filons.' },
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
