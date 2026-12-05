// Monde, positions et équilibrage. Toutes les longueurs sont en unités monde (1 unité = 1 cm).
export const W = 440, SURF = 230, DEPTH = 1650, H = SURF + DEPTH, Y0 = SURF - 14;
export const LAB_X = 60;                 // centre du dôme
export const LAB_UG = { x0: 2, x1: 154, d: 124 }; // complexe souterrain (x monde, profondeur)
export const HOLES = [180, 262, 344];    // terriers des vers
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

export const WORM = (L) => ({ dig: 20 * (1 + 0.12 * (L - 1)), run: 60 * (1 + 0.1 * (L - 1)), dep: 120 + 40 * (L - 1), len: 230 + 65 * (L - 1), sense: 28 + 4 * (L - 1), auto: L >= 5 });
export const SNAIL = (L) => ({ spd: 10 * (1 + 0.16 * (L - 1)), cap: 2 + Math.floor((L - 1) * 0.75) });
export const FORGE = (L) => ({ t: 3.2 * Math.pow(0.86, L - 1), auto: L >= 5 });
export const COST = {
  worm: (L) => Math.round(12 * Math.pow(1.55, L - 1)),
  snail: (L) => Math.round(20 * Math.pow(1.6, L - 1)),
  forge: (L) => Math.round(30 * Math.pow(1.65, L - 1)),
  wormPop: [0, 150, 900],
  snailPop: [0, 120, 800],
};
export const AUTO_LVL = 5;
export const BOOST = { t: 4, worm: 2.2, snail: 2.6 };
