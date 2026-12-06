# Zeynzer Labs · Intérieur du laboratoire

Les coordonnées se rapportent aux PNG livrés, marge transparente comprise. L’origine est en haut à gauche. Le centre `(x, y)` et la largeur utile sont des fractions de la largeur ou de la hauteur totale de l’image, selon l’axe. Les valeurs sont relevées visuellement et arrondies. Les emplacements sont numérotés de gauche à droite.

| Fichier | Emplacement | x | y | Largeur utile |
|---|---|---:|---:|---:|
| poste-cuves.png | Cuve 1 | 0.136 | 0.440 | 0.115 |
| poste-cuves.png | Cuve 2 | 0.283 | 0.440 | 0.115 |
| poste-cuves.png | Cuve 3 | 0.429 | 0.440 | 0.115 |
| poste-cuves.png | Cuve 4 | 0.576 | 0.440 | 0.115 |
| poste-cuves.png | Cuve 5 | 0.723 | 0.440 | 0.115 |
| poste-cuves.png | Cuve 6 | 0.869 | 0.440 | 0.115 |
| poste-fusion.png | Capsule gauche | 0.121 | 0.480 | 0.088 |
| poste-fusion.png | Chambre centrale | 0.500 | 0.501 | 0.345 |
| poste-fusion.png | Capsule droite | 0.879 | 0.480 | 0.088 |
| poste-vitrine.png | Alcôve 1 | 0.122 | 0.500 | 0.108 |
| poste-vitrine.png | Alcôve 2 | 0.249 | 0.500 | 0.108 |
| poste-vitrine.png | Alcôve 3 | 0.376 | 0.500 | 0.108 |
| poste-vitrine.png | Alcôve 4 | 0.500 | 0.500 | 0.108 |
| poste-vitrine.png | Alcôve 5 | 0.625 | 0.500 | 0.108 |
| poste-vitrine.png | Alcôve 6 | 0.751 | 0.500 | 0.108 |
| poste-vitrine.png | Alcôve 7 | 0.877 | 0.500 | 0.108 |
| poste-comptoir.png | Présentoir gauche | 0.171 | 0.512 | 0.162 |
| poste-comptoir.png | Présentoir droit | 0.829 | 0.512 | 0.162 |

Les centres correspondent à la zone vitrée pour les cuves et la fusion, à l’ouverture pour les alcôves et à la surface du plateau pour les présentoirs. Pour les présentoirs, aligne la base de l’objet sur le repère. Pour les alcôves, la surface du socle lumineux est vers y = 0.64. La double hélice de la chambre de fusion fait partie du sprite.

## Lignes de sol

| Fichier | Bas du socle, y |
|---|---:|
| poste-cuves.png | 0.919 |
| poste-fusion.png | 0.755 |
| poste-sequenceur.png | 0.980 |
| poste-raffinerie.png | 0.947 |
| poste-vitrine.png | 0.794 |
| poste-comptoir.png | 0.899 |

Pour ancrer une machine au sol, place le sprite à `solÉcranY − ySol × hauteurAffichée`. Choisis la taille affichée selon le gabarit de chaque poste. Les PNG ont des proportions et des marges différentes. Utilise la ligne de sol du comptoir seulement s’il est posé au sol et celle de la vitrine pour aligner le bord bas sur son mur.

## Décor

- `salle-panorama.png` fait 4096 × 1024 px. Utilise-le comme bande horizontale cyclique autour du joueur. Les colonnes de bord sont identiques.
- `salle-sol.png` et `salle-plafond.png` font 1024 × 1024 px. Ils se répètent sur les deux axes. Les bords opposés sont identiques.
- Les machines font 2048 px de large et utilisent l’alpha PNG. Garde le ratio de chaque fichier à l’affichage.
