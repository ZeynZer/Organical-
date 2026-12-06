// Objectifs en chaîne : ils guident les premières heures et récompensent chaque cap.
import { CARRIER } from './config.js';
// Chaque objectif renvoie [valeur actuelle, cible].
const has = (G, k) => (G.disc.has(k) ? 1 : 0);
const bestMut = (G) => Math.max(-1, ...G.larvae.concat(G.moles, G.snakes).map((w) => (w.mu ? w.mu.r : -1)), G.hillMu ? G.hillMu.r : -1);
export const GOALS = [
  { t: 'Faire creuser un ver', d: 'Touchez un ver au repos pour l\'envoyer sous terre.', v: (G) => [G.st.trips, 1], r: 5 },
  { t: 'Vendre un premier lot', d: 'Touchez la raffinerie quand des lingots attendent sur le plateau.', v: (G) => [G.st.sales, 1], r: 10 },
  { t: 'Améliorer le ver au niveau 2', d: 'Ouvrez sa fiche dans le labo et améliorez une caractéristique.', v: (G) => [G.wormLvl, 2], r: 20 },
  { t: 'Remonter 10 minerais', d: `Les ${CARRIER.pl} portent le brut jusqu'à la raffinerie.`, v: (G) => [G.st.trips, 10], r: 30 },
  { t: 'Stimuler un organisme en le touchant', d: `Touchez un ver qui creuse ou ${CARRIER.un} en route.`, v: (G) => [G.st.boosts, 1], r: 25 },
  { t: 'Creuser à 1,50 m de profondeur', d: 'Le ver descend plus bas à chaque niveau.', v: (G) => [Math.floor(G.st.maxDepth), 150], r: 40 },
  { t: 'Engager un deuxième ver', d: 'Ajoutez un individu depuis l\'onglet Organismes.', v: (G) => [G.worms.length, 2], r: 80 },
  { t: 'Découvrir l\'argent', d: 'L\'argent se cache sous 1,40 m.', v: (G) => [has(G, 'argent'), 1], r: 100 },
  { t: `${CARRIER.n} au niveau 3`, d: 'Améliorez vitesse ou charge depuis sa fiche.', v: (G) => [G.snailLvl, 3], r: 120 },
  { t: 'Gagner 1 000 € au total', d: 'Chaque vente compte.', v: (G) => [Math.floor(G.st.earned), 1000], r: 200 },
  { t: 'Rendre le ver autonome (niveau 5)', d: 'Au niveau 5 (somme des améliorations), le ver creuse seul.', v: (G) => [G.wormLvl, 5], r: 400 },
  { t: 'Découvrir le quartz', d: 'Le quartz apparaît sous 2,40 m.', v: (G) => [has(G, 'quartz'), 1], r: 500 },
  { t: 'Automatiser la vente (raffinerie niveau 5)', d: 'Au niveau 5, la raffinerie vend toute seule.', v: (G) => [G.forgeLvl, 5], r: 800 },
  { t: 'Faire travailler trois vers', d: 'Chaque terrier accueille son ver.', v: (G) => [G.worms.length, 3], r: 1500 },
  { t: 'Créer une larve par fusion', d: 'Labo génétique : combinez deux vers pour obtenir une larve.', v: (G) => [G.larvae.length, 1], r: 2000 },
  { t: 'Fonder une fourmilière', d: `Labo génétique : fusionnez une larve et ${CARRIER.un}.`, v: (G) => [G.hill, 1], r: 6000 },
  { t: 'Faire travailler cinq vers', d: 'Plus de terriers, plus de minerai.', v: (G) => [G.worms.length, 5], r: 3000 },
  { t: 'Découvrir l\'or', d: 'L\'or dort sous 4 m.', v: (G) => [has(G, 'or'), 1], r: 2500 },
  { t: 'Gagner 50 000 € au total', d: 'Votre exploitation tourne à plein régime.', v: (G) => [Math.floor(G.st.earned), 50000], r: 6000 },
  { t: 'Découvrir l\'améthyste', d: 'L\'améthyste brille sous 6,50 m.', v: (G) => [has(G, 'amethyste'), 1], r: 15000 },
  { t: 'Créer une taupe', d: 'Labo génétique : fusionnez un ver et une larve.', v: (G) => [G.moles.length, 1], r: 12000 },
  { t: 'Une colonie de dix vers', d: 'Tous les terriers sont occupés.', v: (G) => [G.worms.length, 10], r: 30000 },
  { t: 'Découvrir l\'opale', d: 'Le minerai le plus rare, sous 9,50 m.', v: (G) => [has(G, 'opale'), 1], r: 50000 },
  { t: 'Réussir un événement souterrain', d: 'Cavité, poche d\'eau, bloc rare ou fossile : vos creuseurs s\'y rendent seuls.', v: (G) => [G.st.evok || 0, 1], r: 20000 },
  { t: 'Obtenir une mutation épique', d: 'Chaque fusion tire une mutation ; le re-séquençage en tire une nouvelle.', v: (G) => [bestMut(G) >= 2 ? 1 : 0, 1], r: 40000 },
  { t: 'Lancer une nouvelle souche', d: 'Labo : repartez de zéro contre de l\'ADN rare et des bonus permanents.', v: (G) => [G.pr.n, 1], r: 5000 },
  { t: 'Réussir dix événements souterrains', d: 'Les blocs rares cèdent plus vite à plusieurs.', v: (G) => [G.st.evok || 0, 10], r: 80000 },
  { t: 'Améliorer trois fois le génome', d: 'L\'ADN rare se dépense dans l\'écran Nouvelle souche.', v: (G) => [Object.values(G.pr.u).reduce((a, b) => a + b, 0), 3], r: 30000 },
  { t: 'Créer un serpent', d: 'Labo génétique : fusionnez une taupe et une larve. Il plonge jusqu\'aux roches volcaniques.', v: (G) => [G.snakes.length, 1], r: 150000 },
];
export function goalState(G) {
  const g = GOALS[G.goal]; if (!g) return null;
  const [a, b] = g.v(G); return { t: g.t, d: g.d, r: g.r, a: Math.min(a, b), b, done: a >= b };
}
