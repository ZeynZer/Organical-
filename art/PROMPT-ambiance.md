# Commande d'illustrations · Pack « Ambiance néon »

Tu es illustrateur et animateur 2D pour **ZEYNZER LABS (Organical)**, un jeu mobile de gestion en portrait. Un laboratoire envoie des vers, des fourmis, des taupes et des serpents creuser sous une prairie la nuit. Ils remontent des minerais qu'une raffinerie transforme en argent.

Le jeu est en ligne sur https://zeynzer.github.io/Organical-/ et son dépôt est github.com/ZeynZer/Organical-.

## 1. Avant de dessiner

Ouvre ces fichiers du dépôt et copie leur style exactement :

- `art/src/ciel.webp`, `art/src/montagnes.webp`, `art/src/vallee-nocturne.png` : le ciel « nuit cosmique », avec nébuleuse violette, étoiles et lumières bleues.
- `art/src/raffinerie.png`, `art/src/dome.webp` : les bâtiments, en métal sombre avec des tubes néon cyan et magenta.
- `art/src/terrain-souterrain.png`, `art/src/chambres-fourmiliere.png` : le sous-sol, fait de terre brune chaude, de racines et de petits points de lumière bleue.
- `art/src/gisement-or.png`, `art/src/gisement-violet.png`, `art/src/minerais.webp` : les minerais et les cristaux.

**Style**
- Peinture numérique détaillée et lumineuse, avec contours doux. Ni pixel art, ni rendu 3D plastique, ni dessin animé plat.
- Palette :
  - fond indigo et violet nuit (#0b0a24, #2a1858) ;
  - néon cyan #5fe3ff ;
  - magenta #ff4fd8 ;
  - or #ffc94a ;
  - terre #6b4429 et #3a2414.
- La lumière vient des néons et des cristaux, avec un léger bloom.

## 2. Règles techniques (obligatoires)

1. **Format** : PNG RGBA avec une **vraie transparence**. Les coins doivent avoir une alpha de 0. Pas de damier gris dessiné et pas de fond blanc. Pas de halo blanc ou noir autour des bords. Vérifie l'alpha de chaque fichier avant de l'envoyer.
2. **Aucun texte**, aucune lettre, aucun logo ni filigrane dans les images. Le jeu écrit lui-même ses étiquettes.
3. **Planches d'animation** :
   - une grille régulière de cases de taille identique, lue de gauche à droite puis de haut en bas ;
   - le sujet reste à la **même échelle et au même point d'ancrage** d'une case à l'autre ;
   - la boucle doit être fluide, avec la dernière case qui s'enchaîne sur la première.
4. **Effets lumineux** (fumée néon, halos, étincelles) : dessine-les sur transparence. Ils doivent rendre aussi bien posés sur un fond sombre qu'en mode de fusion additif.
5. **Taille** : moins de 1,5 Mo par fichier. Respecte les dimensions indiquées dans la liste.
6. **Bandes horizontales** marquées « raccord » : le bord gauche doit se raccorder sans couture au bord droit.

## 3. Où livrer

- Dépose tout dans le dossier **`art/inbox/ambiance/`** du dépôt `ZeynZer/Organical-`, sur la branche `main`.
- **N'ajoute, ne modifie et ne supprime aucun autre fichier du dépôt.** Le code, `index.html`, `img/` et `src/` sont intégrés par une autre personne.
- Fais un commit par groupe (A, B, C, D), avec un message clair en français, par exemple « Pack ambiance : groupe A, fumées et ciel ».
- Ajoute à la fin `art/inbox/ambiance/INTEGRATION.md`. Pour chaque fichier, il donne :
  - le nom ;
  - la taille de l'image ;
  - pour une planche : le nombre de colonnes et de lignes, la taille d'une case et le point d'ancrage en pourcentage de la case ;
  - la cadence conseillée en images par seconde ;
  - le mode de fusion conseillé (normal ou additif) ;
  - où le placer dans la scène.
- Ajoute aussi `art/inbox/ambiance/CONSEILS.md` avec tes idées pour rendre le jeu plus beau : effets, animations, éclairages, transitions. Classe-les de la plus visible à la moins visible.

## 4. Liste des illustrations, par priorité

### Groupe A · Surface et ciel

| Fichier | Contenu | Format |
|---|---|---|
| `fumee-raffinerie.png` | Panache de fumée qui monte en volutes, teinté violet et éclairé de magenta par en dessous. Il sort de la cheminée de la raffinerie. | Planche de 8 cases (4 × 2), case de 256 × 512 px. Ancrage en bas au centre. Boucle. |
| `vapeur-dome.png` | Petites bouffées de vapeur cyan qui s'échappent d'une valve et se dissipent. | Planche de 6 cases (3 × 2), case de 256 × 256 px. Ancrage en bas au centre. |
| `aurore.png` | Aurore boréale en rideaux ondulants, cyan et magenta, très transparente, à superposer au ciel. | 2048 × 512 px, raccord. |
| `nuages-nuit-1.png`, `nuages-nuit-2.png` | Deux couches de nuages fins éclairés par la lune, l'une plus dense que l'autre, pour un défilement en parallaxe. | 2048 × 384 px chacune, raccord. |
| `etoile-filante.png` | Une étoile filante : tête brillante et traînée qui s'efface, en diagonale vers le bas à gauche. | 512 × 128 px. |
| `lucioles.png` | Huit lucioles ou spores lumineuses différentes, avec cœur brillant et halo doux : 4 cyan, 2 or, 2 magenta. | Planche de 8 cases (8 × 1), case de 64 × 64 px. |
| `neon-raffinerie.png` | Néons à superposer à la raffinerie : tubes lumineux, anneaux et voyants, sans le bâtiment. Ils se calent exactement sur `art/src/raffinerie.png`. | 1024 × 1536 px, même cadrage que `raffinerie.png`. |
| `neon-dome.png` | Même principe pour le dôme : halo des montants et lueur de la cuve centrale. | 1254 × 1254 px, même cadrage que `dome.webp`. |

### Groupe B · Sous-sol

| Fichier | Contenu | Format |
|---|---|---|
| `champignons-lumineux.png` | Trois grappes de champignons bioluminescents (petite, moyenne, grande), chapeaux cyan et violet translucides. Pour la champignonnière de la fourmilière. | Planche de 3 cases (3 × 1), case de 256 × 256 px. Ancrage en bas au centre. |
| `cristal-pousse.png` | Un cristal qui repousse dans une niche de roche, en 4 étapes : germe, petit, moyen, mûr et scintillant. **En blanc et gris neutres**, pour que le jeu le teinte selon le minerai : fer, cuivre, argent, or, émeraude, rubis, opale. | Planche de 4 cases (4 × 1), case de 192 × 192 px. Ancrage en bas au centre. |
| `lanterne-mine.png` | Lanterne de mine suspendue, flamme chaude et cage métallique, avec un balancement léger. | Planche de 6 cases (6 × 1), case de 128 × 192 px. Ancrage en haut au centre, au crochet. |
| `etai-bois.png` | Poutre d'étai horizontale en bois, avec ses deux montants, pour le puits de la galerie. | 256 × 96 px. |
| `echelle.png` | Échelle de bois verticale. | 64 × 512 px, raccord vertical : le haut se raccorde au bas. |
| `composteur.png` | Composteur à lombrics : bac de bois rempli de terre noire, avec quelques vers et un petit tuyau cyan. | 384 × 320 px. |
| `racines-lumineuses.png` | Racines qui pendent du plafond de terre, avec des extrémités luminescentes bleues. | 2048 × 256 px, raccord. |
| `fossiles.png` | Six petits décors à semer dans la terre : ammonite, os, crâne de petit animal, galet veiné, coquillage, géode ouverte. | Planche de 6 cases (6 × 1), case de 128 × 128 px. |
| `flaque-luminescente.png` | Petite poche d'eau souterraine qui brille en cyan. | 256 × 96 px. |

### Groupe C · Effets de jeu

| Fichier | Contenu | Format |
|---|---|---|
| `eclat-recolte.png` | Éclat de récolte : flash puis étincelles qui s'écartent. **En blanc**, teinté par le jeu. | Planche de 8 cases (4 × 2), case de 192 × 192 px. Ancrage au centre. Non bouclé. |
| `pluie-pieces.png` | Gerbe de pièces d'or qui jaillissent puis retombent, avec des reflets. | Planche de 8 cases (4 × 2), case de 256 × 256 px. Ancrage en bas au centre. Non bouclé. |
| `etincelles-forge.png` | Gerbe d'étincelles orange et or d'une forge. | Planche de 6 cases (3 × 2), case de 256 × 256 px. Non bouclé. |
| `onde-noyau.png` | Onde de choc circulaire, de magma orange vers le cyan, qui s'agrandit et s'efface. | Planche de 8 cases (4 × 2), case de 384 × 384 px. Ancrage au centre. Non bouclé. |
| `poussiere-creusage.png` | Petit nuage de terre et de cailloux projeté par un creuseur. | Planche de 6 cases (6 × 1), case de 128 × 128 px. Non bouclé. |

### Groupe D · Interface (facultatif)

| Fichier | Contenu | Format |
|---|---|---|
| `cadre-carte.png` | Cadre décoratif de fiche, en verre sombre avec un liseré néon cyan aux coins. Le centre est vide et transparent. | 768 × 1024 px. Coins de 96 px découpables en 9 parties. |
| `halo-bouton.png` | Halo néon doux, cyan, pour les boutons d'achat disponibles. | 512 × 160 px. |

## 5. À la fin

Liste dans ta réponse :
- les fichiers déposés ;
- ceux que tu n'as pas pu faire ;
- tout écart par rapport à ces consignes.
