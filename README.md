# Organical

Tycoon minier mobile : des organismes creusent, transportent et font prospérer votre exploitation.

## La boucle

1. **Ver de terre** : touchez-le pour qu'il creuse. Il descend, flaire les minerais, en remonte un et le pose en surface. Au niveau 5, il creuse tout seul.
2. **Escargot** : il ramasse les tas de brut devant les terriers et les apporte à la trémie de la fonderie.
3. **Fonderie** : elle transforme le brut en lingots ou en gemmes taillées. Touchez-la pour vendre. Au niveau 5, elle vend toute seule.
4. **Labo** : toutes les évolutions passent par le labo (le dôme de verre) : niveaux, population, installations.

Les galeries creusées restent : les vers les réutilisent pour aller plus vite avant de creuser une nouvelle branche.

## Lancer le jeu

Le jeu est en JavaScript sans dépendance ni étape de build. Les modules ES demandent un serveur local :

```sh
python3 -m http.server 8000
# puis ouvrir http://localhost:8000
```

- `#fps` à la fin de l'adresse affiche un compteur d'images par seconde.
- `#reset` efface la sauvegarde locale.

## Structure

| Fichier | Rôle |
|---|---|
| `src/config.js` | Monde, positions, minerais et équilibrage |
| `src/world.js` | Génération du sous-sol, minerais enfouis, creusage |
| `src/game.js` | État, vers, escargots, fonderie, vente, améliorations, sauvegarde |
| `src/render.js` | Rendu de la scène |
| `src/worm.js`, `src/snail.js` | Rendu procédural des organismes |
| `src/buildings.js` | Labo et fonderie |
| `src/sprites.js` | Sprites mis en cache (minerais, halos, fumée, nuages, pièces) |
| `src/lab.js` | Interface du labo |
| `src/main.js` | Démarrage, caméra verticale, entrées, boucle |

## Performances

Tout est dessiné en Canvas 2D. Ce qui ne bouge pas est pré-rendu à la résolution de l'écran (bâtiments, coquille, minerais, nuages). Le sous-sol est une seule image recomposée uniquement là où l'on creuse.
