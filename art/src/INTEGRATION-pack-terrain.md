# ZEYNZER LABS · Écran Terrain

Intègre ces fichiers dans la scène Terrain existante. Réutilise le dôme, les personnages, la monnaie et les icônes de minerais déjà livrés. Les nouveaux gisements représentent les dépôts visibles dans la roche.

| Fichier | Emplacement |
| --- | --- |
| `vallee-nocturne.png` | Fond de surface, cadré sur le creux de la vallée. |
| `terrain-souterrain.png` | Coupe du sol. Superpose son bord supérieur à la surface pour couvrir la bande sombre du PNG. Place la végétation existante sur la jonction. Le PNG couvre un premier tronçon. Pour défiler davantage, raccorde un autre tronçon à partir de la partie rocheuse. |
| `raffinerie.png` | À droite du dôme. Aligne le socle sur la surface. Le cœur cyan est à environ 63 % de la largeur et 81 % de la hauteur de l’image. |
| `salle-generateur.png`, `salle-controle.png`, `salle-evolution.png` | Empile-les sous le dôme à gauche dans cet ordre. Ajoute les libellés dans l’interface. |
| `gisement-cyan.png`, `gisement-violet.png`, `gisement-or.png` | Place-les le long du tunnel avec leur base rocheuse dans la paroi. |
| `tunnel.svg` | Galerie transparente. Le tracé part du haut, serpente à droite des salles puis descend vers le centre. Coordonnées locales sur 900 × 1200. |
| `animation-recolte.svg` | Démo autonome en boucle. Elle contient la galerie et trois effets séparés. Ouvre-la sur fond sombre pour voir le mouvement. |

## Animation en jeu

Branche l’effet sur l’événement de récolte existant. Utilise les coordonnées du gisement et du cœur de la raffinerie en jeu. Les points du SVG donnent un exemple de trajectoire. Les éléments du SVG peuvent aussi être reproduits dans le moteur avec des sprites de particules et des halos.

1. À la récolte, joue une impulsion au gisement pendant environ 600 ms.
2. Après 360 ms, fais remonter les particules sur le tunnel pendant environ 1,7 s. Si possible, utilise le chemin parcouru par la créature, inversé vers la surface.
3. À l’arrivée, ajoute un halo cyan bref centré sur le cœur de la raffinerie. L’effet est visuel et se termine automatiquement.

Pour afficher la galerie statique en production, utilise `tunnel.svg`. La démo inclut déjà la galerie. Ajuste ensemble le cadrage du tunnel, de la roche et des effets. Sur mobile, vérifie la lisibilité des chiffres et l’alignement des bâtiments au sol à la taille réelle. En mouvement réduit, garde une impulsion discrète au départ et à l’arrivée.
