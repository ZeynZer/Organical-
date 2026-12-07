// Objectifs en chaîne : de petites marches régulières qui guident toute la partie et récompensent chaque cap.
// Chaque objectif a un identifiant stable (id) : la sauvegarde retient celui en cours, pas sa place dans la liste.
import { CARRIER } from './config.js';
import { NEST, ROYAL, NURSERY, dug, roleCount, curStep } from './colony.js';
// Chaque objectif renvoie [valeur actuelle, cible].
const has = (G, k) => (G.disc.has(k) ? 1 : 0);
const bestMut = (G) => Math.max(-1, ...G.larvae.concat(G.moles, G.snakes).map((w) => (w.mu ? w.mu.r : -1)), G.hillMu ? G.hillMu.r : -1);
const room = (k) => NEST.findIndex((n) => n.room && n.room.k === k);
const hill = (G, f) => (G.hill ? f() : 0);
const dep = (G) => Math.floor(G.st.maxDepth);
const earned = (G) => Math.floor(G.st.earned);
export const GOALS = [
  // Premiers pas
  { id: 'trip1', t: 'Faire creuser un ver', d: 'Touchez un ver au repos pour l\'envoyer sous terre.', v: (G) => [G.st.trips, 1], r: 5 },
  { id: 'sale1', t: 'Vendre un premier lot', d: 'Touchez la raffinerie quand des lingots attendent sur le plateau.', v: (G) => [G.st.sales, 1], r: 10 },
  { id: 'wl2', t: 'Améliorer le ver au niveau 2', d: 'Ouvrez sa fiche dans le labo et améliorez une caractéristique.', v: (G) => [G.wormLvl, 2], r: 20 },
  { id: 'trip5', t: 'Remonter 5 minerais', d: `Les ${CARRIER.pl} portent le brut jusqu'à la raffinerie.`, v: (G) => [G.st.trips, 5], r: 20 },
  { id: 'boost1', t: 'Stimuler un organisme en le touchant', d: `Touchez un ver qui creuse ou ${CARRIER.un} en route.`, v: (G) => [G.st.boosts, 1], r: 20 },
  { id: 'dep80', t: 'Creuser à 0,80 m de profondeur', d: 'Le cuivre apparaît sous 0,40 m, il vaut bien plus que le fer.', v: (G) => [dep(G), 80], r: 30 },
  { id: 'trip10', t: 'Remonter 10 minerais', d: 'Chaque minerai raffiné se vend.', v: (G) => [G.st.trips, 10], r: 30 },
  { id: 'wl3', t: 'Améliorer le ver au niveau 3', d: 'Vitesse, profondeur ou flair : chaque niveau compte.', v: (G) => [G.wormLvl, 3], r: 40 },
  { id: 'e300', t: 'Gagner 300 € au total', d: 'Vendez régulièrement à la raffinerie.', v: (G) => [earned(G), 300], r: 50 },
  { id: 'cmp1', t: 'Installer le composteur', d: 'Touchez la galerie sous la raffinerie : l\'engrais de vos vers se vend tout seul.', v: (G) => [G.cmp.l, 1], r: 60 },
  { id: 'dep150', t: 'Creuser à 1,50 m de profondeur', d: 'Le ver descend plus bas à chaque niveau.', v: (G) => [dep(G), 150], r: 60 },
  { id: 'worm2', t: 'Engager un deuxième ver', d: 'Ajoutez un individu depuis l\'onglet Organismes.', v: (G) => [G.worms.length, 2], r: 80 },
  { id: 'argent', t: 'Découvrir l\'argent', d: 'L\'argent se cache sous 1,40 m.', v: (G) => [has(G, 'argent'), 1], r: 100 },
  { id: 'gal2', t: 'Filon de cuivre dans la galerie', d: 'Touchez la galerie sous la raffinerie : ses niches repoussent sans fin.', v: (G) => [G.gal.l, 2], r: 120 },
  { id: 'sl3', t: `${CARRIER.n} au niveau 3`, d: 'Améliorez vitesse ou charge depuis sa fiche.', v: (G) => [G.snailLvl, 3], r: 120 },
  { id: 'fl3', t: 'Raffinerie au niveau 3', d: 'Elle raffine plus vite : le brut n\'attend plus.', v: (G) => [G.forgeLvl, 3], r: 150 },
  { id: 'e1k', t: 'Gagner 1 000 € au total', d: 'Chaque vente compte.', v: (G) => [earned(G), 1000], r: 200 },
  { id: 'cmp3', t: 'Composteur au niveau 3', d: 'Chaque niveau de digestion vaut 50 % de plus.', v: (G) => [G.cmp.l, 3], r: 250 },
  { id: 'worm3', t: 'Faire travailler trois vers', d: 'Chaque terrier accueille son ver.', v: (G) => [G.worms.length, 3], r: 300 },
  { id: 'wl5', t: 'Rendre le ver autonome (niveau 5)', d: 'Au niveau 5 (somme des améliorations), le ver creuse seul.', v: (G) => [G.wormLvl, 5], r: 400 },
  { id: 'dep250', t: 'Creuser à 2,50 m de profondeur', d: 'Le quartz commence sous 2,40 m.', v: (G) => [dep(G), 250], r: 450 },
  { id: 'quartz', t: 'Découvrir le quartz', d: 'Le quartz apparaît sous 2,40 m.', v: (G) => [has(G, 'quartz'), 1], r: 500 },
  { id: 'gal3', t: 'Filon d\'argent dans la galerie', d: 'Vos creuseurs ne reviennent jamais bredouilles.', v: (G) => [G.gal.l, 3], r: 700 },
  { id: 'fl5', t: 'Automatiser la vente (raffinerie niveau 5)', d: 'Au niveau 5, la raffinerie vend toute seule.', v: (G) => [G.forgeLvl, 5], r: 600 },
  { id: 'snail2', t: `Un deuxième ${CARRIER.n.toLowerCase()}`, d: 'Deux porteurs : le brut ne s\'entasse plus aux terriers.', v: (G) => [G.snails.length, 2], r: 600 },
  { id: 'e5k', t: 'Gagner 5 000 € au total', d: 'Votre exploitation prend de l\'ampleur.', v: (G) => [earned(G), 5000], r: 900 },
  { id: 'worm4', t: 'Faire travailler quatre vers', d: 'Plus de terriers, plus de minerai.', v: (G) => [G.worms.length, 4], r: 1200 },
  // Labo génétique
  { id: 'larve1', t: 'Créer une larve par fusion', d: 'Labo génétique : combinez deux vers pour obtenir une larve.', v: (G) => [G.larvae.length, 1], r: 1500 },
  { id: 'cmp6', t: 'Composteur au niveau 6', d: 'Une larve compte double dans le composteur.', v: (G) => [G.cmp.l, 6], r: 1500 },
  { id: 'trip200', t: 'Remonter 200 minerais', d: 'La larve ramène plusieurs minerais par sortie.', v: (G) => [G.st.trips, 200], r: 1500 },
  { id: 'hill', t: 'Fonder une fourmilière', d: `Labo génétique : fusionnez une larve et ${CARRIER.un}.`, v: (G) => [G.hill, 1], r: 3000 },
  { id: 'gal4', t: 'Filon de quartz dans la galerie', d: 'Le quartz se vend 55 € la pièce raffinée.', v: (G) => [G.gal.l, 4], r: 3000 },
  // Colonie de fourmis
  { id: 'ter1', t: 'Nommer une terrassière', d: 'Touchez une fourmi et donnez-lui le rôle Terrassière : elle creuse le nid.', v: (G) => [hill(G, () => roleCount('ter')), 1], r: 1500 },
  { id: 'room1', t: 'Creuser la salle des ouvrières', d: 'Les terrassières agrandissent le nid sous la fourmilière.', v: (G) => [hill(G, () => (dug(room('ouv')) ? 1 : 0)), 1], r: 2500 },
  { id: 'min1', t: 'Nommer une mineuse', d: 'Elle perce ses propres galeries depuis le nid et remonte le minerai.', v: (G) => [hill(G, () => roleCount('min')), 1], r: 2500 },
  { id: 'col10', t: 'Les mineuses remontent 10 minerais', d: 'Plus le nid est profond, plus elles trouvent de filons.', v: (G) => [G.col.mined, 10], r: 4000 },
  { id: 'nur', t: 'Creuser la pouponnière', d: 'C\'est là que grandira le couvain de la reine.', v: (G) => [hill(G, () => (dug(NURSERY) ? 1 : 0)), 1], r: 5000 },
  { id: 'cha', t: 'Creuser la champignonnière', d: 'Les jardinières y cultivent des champignons, vendus tout seuls.', v: (G) => [hill(G, () => (dug(room('cha')) ? 1 : 0)), 1], r: 5000 },
  { id: 'jar2', t: 'Nommer deux jardinières', d: 'Touchez une fourmi et donnez-lui le rôle Jardinière.', v: (G) => [hill(G, () => roleCount('jar')), 2], r: 4000 },
  { id: 'worm5', t: 'Faire travailler cinq vers', d: 'Plus de terriers, plus de minerai.', v: (G) => [G.worms.length, 5], r: 3000 },
  { id: 'or', t: 'Découvrir l\'or', d: 'L\'or dort sous 4 m.', v: (G) => [has(G, 'or'), 1], r: 4000 },
  { id: 'roy', t: 'Creuser la chambre royale', d: 'Tout au fond du nid, à près de 5 m.', v: (G) => [hill(G, () => (dug(ROYAL) ? 1 : 0)), 1], r: 8000 },
  { id: 'queen', t: 'Installer une reine', d: 'Panneau Colonie : la reine pond, chaque œuf devient une ouvrière.', v: (G) => [G.col.q ? 1 : 0, 1], r: 6000 },
  { id: 'nou1', t: 'Nommer deux nourrices', d: 'Sans nourrices, le couvain se développe très lentement.', v: (G) => [hill(G, () => roleCount('nou')), 2], r: 5000 },
  { id: 'born5', t: 'Faire naître 5 fourmis', d: 'Elles naissent dans la pouponnière avec le rôle de votre choix.', v: (G) => [G.col.born, 5], r: 10000 },
  { id: 'e50k', t: 'Gagner 50 000 € au total', d: 'Votre exploitation tourne à plein régime.', v: (G) => [earned(G), 50000], r: 8000 },
  { id: 'gal5', t: 'Filon d\'or dans la galerie', d: 'L\'or repousse dans chaque niche.', v: (G) => [G.gal.l, 5], r: 10000 },
  { id: 'taupe1', t: 'Créer une taupe', d: 'Labo génétique : fusionnez un ver et une larve.', v: (G) => [G.moles.length, 1], r: 12000 },
  { id: 'q3', t: 'Reine au niveau 3 de fécondité', d: 'Elle pond plus souvent.', v: (G) => [G.col.q || 0, 3], r: 15000 },
  { id: 'amethyste', t: 'Découvrir l\'améthyste', d: 'L\'améthyste brille sous 6,50 m.', v: (G) => [has(G, 'amethyste'), 1], r: 15000 },
  { id: 'ev1', t: 'Réussir un événement souterrain', d: 'Cavité, poche d\'eau, bloc rare ou fossile : vos creuseurs s\'y rendent seuls.', v: (G) => [G.st.evok || 0, 1], r: 15000 },
  { id: 'col100', t: 'Les mineuses remontent 100 minerais', d: 'Une colonie bien organisée nourrit la raffinerie à elle seule.', v: (G) => [G.col.mined, 100], r: 25000 },
  { id: 'born20', t: 'Faire naître 20 fourmis', d: 'Creusez de nouvelles salles pour loger la colonie.', v: (G) => [G.col.born, 20], r: 30000 },
  { id: 'worm7', t: 'Faire travailler sept vers', d: 'Les terriers se remplissent.', v: (G) => [G.worms.length, 7], r: 30000 },
  { id: 'e250k', t: 'Gagner 250 000 € au total', d: 'Une vraie entreprise souterraine.', v: (G) => [earned(G), 250000], r: 40000 },
  { id: 'gal6', t: 'Filon d\'améthyste dans la galerie', d: 'Plus de 400 € la pièce, sans fin.', v: (G) => [G.gal.l, 6], r: 40000 },
  { id: 'cmp12', t: 'Composteur au niveau 12', d: 'Taupes et serpents comptent triple et sextuple.', v: (G) => [G.cmp.l, 12], r: 40000 },
  { id: 'nest', t: 'Achever le nid jusqu\'au grand dortoir', d: 'Neuf mètres de galeries et sept salles.', v: (G) => [hill(G, () => (curStep() < 0 ? 1 : 0)), 1], r: 60000 },
  { id: 'epic', t: 'Obtenir une mutation épique', d: 'Chaque fusion tire une mutation ; le re-séquençage en tire une nouvelle.', v: (G) => [bestMut(G) >= 2 ? 1 : 0, 1], r: 40000 },
  { id: 'worm10', t: 'Une colonie de dix vers', d: 'Tous les terriers sont occupés.', v: (G) => [G.worms.length, 10], r: 60000 },
  { id: 'opale', t: 'Découvrir l\'opale', d: 'Le minerai le plus rare, sous 9,50 m.', v: (G) => [has(G, 'opale'), 1], r: 60000 },
  { id: 'gal7', t: 'Filon d\'opale dans la galerie', d: 'Le minerai le plus rare, à volonté.', v: (G) => [G.gal.l, 7], r: 150000 },
  { id: 'prest', t: 'Lancer une nouvelle souche', d: 'Labo : repartez de zéro contre de l\'ADN rare et des bonus permanents.', v: (G) => [G.pr.n, 1], r: 5000 },
  { id: 'ev10', t: 'Réussir dix événements souterrains', d: 'Les blocs rares cèdent plus vite à plusieurs.', v: (G) => [G.st.evok || 0, 10], r: 80000 },
  { id: 'gen3', t: 'Améliorer trois fois le génome', d: 'L\'ADN rare se dépense dans l\'écran Nouvelle souche.', v: (G) => [Object.values(G.pr.u).reduce((a, b) => a + b, 0), 3], r: 30000 },
  { id: 'serpent', t: 'Créer un serpent', d: 'Labo génétique : fusionnez une taupe et une larve. Il plonge jusqu\'aux roches volcaniques.', v: (G) => [G.snakes.length, 1], r: 150000 },
];
// Anciennes sauvegardes (index dans l'ancienne liste) : identifiant de l'objectif en cours.
const OLD = ['trip1', 'sale1', 'wl2', 'trip10', 'boost1', 'dep150', 'worm2', 'argent', 'sl3', 'e1k', 'wl5', 'quartz', 'fl5', 'worm3', 'larve1', 'hill', 'worm5', 'or', 'e50k', 'amethyste', 'taupe1', 'worm10', 'opale', 'ev1', 'epic', 'prest', 'ev10', 'gen3', 'serpent'];
export const goalIdx = (id, old) => { if (id == null && old != null) id = old >= OLD.length ? null : OLD[old]; if (id == null) return old != null && old >= OLD.length ? GOALS.length : 0; const i = GOALS.findIndex((g) => g.id === id); return i < 0 ? 0 : i; };
export const goalId = (i) => (GOALS[i] ? GOALS[i].id : null);
export function goalState(G) {
  const g = GOALS[G.goal]; if (!g) return null;
  const [a, b] = g.v(G); return { t: g.t, d: g.d, r: g.r, a: Math.min(a, b), b, done: a >= b };
}
