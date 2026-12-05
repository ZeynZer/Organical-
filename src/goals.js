// Objectifs en chaîne : ils guident les premières heures et récompensent chaque cap.
// Chaque objectif renvoie [valeur actuelle, cible].
const has = (G, k) => (G.disc.has(k) ? 1 : 0);
export const GOALS = [
  { t: 'Faire creuser un ver', v: (G) => [G.st.trips, 1], r: 5 },
  { t: 'Vendre un premier lot', v: (G) => [G.st.sales, 1], r: 10 },
  { t: 'Faire évoluer le ver au niveau 2', v: (G) => [G.wormLvl, 2], r: 20 },
  { t: 'Remonter 10 minerais', v: (G) => [G.st.trips, 10], r: 30 },
  { t: 'Stimuler un organisme en le touchant', v: (G) => [G.st.boosts, 1], r: 25 },
  { t: 'Creuser à 1,50 m de profondeur', v: (G) => [Math.floor(G.st.maxDepth), 150], r: 40 },
  { t: 'Engager un deuxième ver', v: (G) => [G.worms.length, 2], r: 80 },
  { t: 'Découvrir l\'argent', v: (G) => [has(G, 'argent'), 1], r: 100 },
  { t: 'Faire évoluer l\'escargot au niveau 3', v: (G) => [G.snailLvl, 3], r: 120 },
  { t: 'Gagner 1 000 € au total', v: (G) => [Math.floor(G.st.earned), 1000], r: 200 },
  { t: 'Rendre le ver autonome (niveau 5)', v: (G) => [G.wormLvl, 5], r: 400 },
  { t: 'Découvrir le quartz', v: (G) => [has(G, 'quartz'), 1], r: 500 },
  { t: 'Automatiser la vente (raffinerie niveau 5)', v: (G) => [G.forgeLvl, 5], r: 800 },
  { t: 'Faire travailler trois vers', v: (G) => [G.worms.length, 3], r: 1500 },
  { t: 'Découvrir l\'or', v: (G) => [has(G, 'or'), 1], r: 2500 },
  { t: 'Gagner 50 000 € au total', v: (G) => [Math.floor(G.st.earned), 50000], r: 6000 },
  { t: 'Découvrir l\'améthyste', v: (G) => [has(G, 'amethyste'), 1], r: 15000 },
  { t: 'Découvrir l\'opale', v: (G) => [has(G, 'opale'), 1], r: 50000 },
];
export function goalState(G) {
  const g = GOALS[G.goal]; if (!g) return null;
  const [a, b] = g.v(G); return { t: g.t, r: g.r, a: Math.min(a, b), b, done: a >= b };
}
