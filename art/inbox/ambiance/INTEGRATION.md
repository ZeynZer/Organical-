# Pack ambiance néon

Les planches se lisent de gauche à droite puis de haut en bas. Les pivots sont donnés en pourcentage de la case depuis son coin supérieur gauche. Pour les effets ponctuels, masque le sprite en fin de séquence. Les variantes se choisissent par index.

## Groupe A

| PNG | Dimensions (px) | Grille | Case (px) | Pivot | Cadence (i/s) | Fusion | Placement |
|---|---:|---|---|---|---|---|---|
| `fumee-raffinerie.png` | 1024 × 1024 | 4 × 2 | 256 × 512 | 50 %, 100 % | 10, boucle | Normal | Sortie de cheminée, derrière les éléments au premier plan |
| `vapeur-dome.png` | 768 × 512 | 3 × 2 | 256 × 256 | 50 %, 100 % | 12, ponctuel | Additif | Valve du dôme lors d’une petite décharge |
| `aurore.png` | 2048 × 512 | 1 × 1 | 2048 × 512 | — | — | Additif | Devant le fond étoilé, derrière les montagnes |
| `nuages-nuit-1.png` | 2048 × 384 | 1 × 1 | 2048 × 384 | — | — | Normal | Couche distante, au-dessus des crêtes |
| `nuages-nuit-2.png` | 2048 × 384 | 1 × 1 | 2048 × 384 | — | — | Normal | Couche proche, parallaxe plus rapide |
| `etoile-filante.png` | 512 × 128 | 1 × 1 | 512 × 128 | — | — | Additif | Traversée occasionnelle du ciel vers le bas gauche |
| `lucioles.png` | 512 × 64 | 8 × 1 | 64 × 64 | 50 %, 50 % | Variantes | Additif | Prairie et entrée de galerie. Cases 1–4 cyan, 5–6 or, 7–8 magenta |
| `neon-raffinerie.png` | 1024 × 1536 | 1 × 1 | 1024 × 1536 | — | — | Additif | Par-dessus le sprite de la raffinerie, mêmes rectangle et pivot |
| `neon-dome.png` | 1254 × 1254 | 1 × 1 | 1254 × 1254 | — | — | Additif | Par-dessus le dôme, mêmes rectangle et pivot |

## Groupe B

| PNG | Dimensions (px) | Grille | Case (px) | Pivot | Cadence (i/s) | Fusion | Placement |
|---|---:|---|---|---|---|---|---|
| `champignons-lumineux.png` | 768 × 256 | 3 × 1 | 256 × 256 | 50 %, 100 % | Variantes | Normal | Champignonnière, de la plus petite à la plus grande grappe |
| `cristal-pousse.png` | 768 × 192 | 4 × 1 | 192 × 192 | 50 %, 100 % | 4, ponctuel | Normal | Niche minière, progression suivant l’état du minerai, teinte du jeu |
| `lanterne-mine.png` | 768 × 192 | 6 × 1 | 128 × 192 | 50 %, 6 % | 8, boucle | Normal | Crochet fixé sous la voûte |
| `etai-bois.png` | 256 × 96 | 1 × 1 | 256 × 96 | — | — | Normal | En travers de la galerie |
| `echelle.png` | 64 × 512 | 1 × 1 | 64 × 512 | — | — | Normal | Le long du puits, répétition verticale |
| `composteur.png` | 384 × 320 | 1 × 1 | 384 × 320 | — | — | Normal | Sur le sol dans la salle des lombrics |
| `racines-lumineuses.png` | 2048 × 256 | 1 × 1 | 2048 × 256 | — | — | Normal | Sous la voûte, répétition horizontale |
| `fossiles.png` | 768 × 128 | 6 × 1 | 128 × 128 | 50 %, 50 % | Variantes | Normal | Enfouis dans la paroi. Ammonite, os, crâne, galet, coquille, géode |
| `flaque-luminescente.png` | 256 × 96 | 1 × 1 | 256 × 96 | — | — | Normal | Dans un creux de la galerie |

## Groupe C

| PNG | Dimensions (px) | Grille | Case (px) | Pivot | Cadence (i/s) | Fusion | Placement |
|---|---:|---|---|---|---|---|---|
| `eclat-recolte.png` | 768 × 384 | 4 × 2 | 192 × 192 | 50 %, 50 % | 20, ponctuel | Additif | Au point de récolte, à teinter |
| `pluie-pieces.png` | 1024 × 512 | 4 × 2 | 256 × 256 | 50 %, 100 % | 14, ponctuel | Normal | À la sortie de la raffinerie |
| `etincelles-forge.png` | 768 × 512 | 3 × 2 | 256 × 256 | 50 %, 100 % | 16, ponctuel | Additif | Sur le foyer actif de la forge |
| `onde-noyau.png` | 1536 × 768 | 4 × 2 | 384 × 384 | 50 %, 50 % | 16, ponctuel | Additif | Centrée sur le noyau lors d’une décharge |
| `poussiere-creusage.png` | 768 × 128 | 6 × 1 | 128 × 128 | 50 %, 100 % | 14, ponctuel | Normal | Au point de contact entre le creuseur et la terre |

## Groupe D

| PNG | Dimensions (px) | Grille | Case (px) | Pivot | Cadence (i/s) | Fusion | Placement |
|---|---:|---|---|---|---|---|---|
| `cadre-carte.png` | 768 × 1024 | 1 × 1 | 768 × 1024 | — | — | Normal | Autour des fiches, découpe en neuf parties avec marges de 96 px |
| `halo-bouton.png` | 512 × 160 | 1 × 1 | 512 × 160 | — | — | Additif | Sous le bouton d’achat quand il est disponible |

## Raccords

Répète l’aurore, les deux nuages et les racines sur l’axe horizontal. Répète l’échelle sur l’axe vertical. Les bords opposés des PNG coïncident sur ces axes.
