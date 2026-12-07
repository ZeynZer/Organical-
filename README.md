# Zeynzer Labs (Organical)

Tycoon minier mobile : des organismes creusent, transportent et font prospérer votre exploitation, pilotée depuis un laboratoire futuriste.

## La boucle

1. **Ver de terre** : touchez-le pour qu'il creuse. Il descend, flaire les minerais, en remonte un et le pose en surface. S'il ne trouve rien, il rapporte au moins de l'humus (1 €), et de nouveaux filons se reforment peu à peu à portée des vers : la partie ne peut jamais se bloquer. Au niveau 5 (somme de ses améliorations), il creuse tout seul. Jusqu'à 10 vers, chacun dans son terrier.
2. **Escargot** : il ramasse les tas de brut devant les terriers et les apporte au convoyeur de la raffinerie.
3. **Raffinerie** : sa chambre à plasma transforme le brut en lingots ou en gemmes taillées. Touchez-la pour vendre. Au niveau 5, elle vend toute seule.
4. **Labo** : touchez le dôme, ou un onglet de la navigation, pour y entrer par un zoom de caméra. Toutes les évolutions s'y font.
5. **Fiches d'organismes** : chaque organisme a sa fiche, avec un terrarium animé et ses caractéristiques à améliorer une par une (ver : Creusage, Profondeur, Endurance, Flair ; escargot : Vitesse, Charge ; larve : Mandibules, Profondeur, Charge).
6. **Labo génétique** : maintenez le bouton pour fusionner l'ADN de deux organismes :
   - **Larve de hanneton** (ver + ver, 2 maximum) : creuse plus profond, ramène plusieurs minerais par sortie et les livre elle-même au labo.
   - **Fourmis** (larve + escargot) : une fourmilière près du dôme ; une file d'ouvrières porte le brut des terriers à la raffinerie, un minerai chacune. Touchez la fourmilière pour accélérer toute la file, ou une fourmi pour lui donner un rôle (voir Colonie de fourmis).
   - **Taupe** (ver + larve, 2 maximum) : terrier sous le complexe, creuse vite et très profond, et récolte tout le filon autour de chaque minerai trouvé. Dessin détaillé : velours à reflets, groin rose qui renifle, pattes-pelles à cinq griffes qui creusent en brasse, mottes de terre repoussées.
   - **Serpent** (taupe + larve, 3 maximum, 500 k€ puis 3,5 M€ et 18 M€) : le creuseur ultime. Il dort enroulé dans un nid sous le champ des vers, file à 130 cm/s dans des galeries étroites, descend jusqu'aux roches volcaniques (9,20 m au départ, jusqu'à 16 m), ne remonte que la gueule pleine (6 minerais, +2 par niveau de Mâchoires) et engloutit tout le filon autour de chaque minerai. Le butin avalé brille sous ses écailles. Robe personnalisable gratuitement dans sa fiche : 8 couleurs (dont Obsidienne irisée) et 4 motifs (losanges, anneaux, taches, uni), sauvegardés par serpent.

## Interface

- **En haut**, en version compacte (maquette dans `art/ref/hud/`) : une ligne pour la marque, Zones et Statistiques ; une ligne pour les trois chiffres (crédits et revenus par seconde, minerais remontés par minute, profondeur record). Chaque chiffre ouvre sa fiche : statistiques détaillées, ou chaîne de production pour la récupération. Le bandeau défile avec le terrain quand on descend.
- **Pastilles** sous les chiffres : la mission en cours avec sa progression (un toucher ouvre la liste des missions ; une fois terminée, la pastille passe en or et un toucher récupère la prime) et les bonus actifs avec leur compte à rebours.
- **Navigation**, bandeau posé sur le bas de l'écran (54 px plus la zone système) : Labo (le terrain), Organismes, Cartes (collection des minerais), Améliorations (raffinerie), Boutique (accélérateurs temporaires payés en crédits). Les pastilles comptent les achats possibles et les nouvelles cartes.

À côté de la boucle :

- **Tutoriel** : à la première partie, un projecteur montre tour à tour le labo, le ver, l'escargot, la raffinerie, la mission, la fiche du ver et ses caractéristiques, et attend chaque action. Il peut être passé.
- **Loupe** : restez appuyé sur une zone pour zoomer dessus. Le zoom reste après le relâchement : on s'y déplace en glissant, on y touche normalement, et un nouvel appui long dézoome.
- **Stimuler** : touchez un ver qui creuse ou un escargot en route pour l'accélérer quelques secondes.
- **Objectifs** : une suite d'objectifs guide la progression ; chacun rapporte une prime à récupérer d'un toucher.
- **Découvertes** : chaque nouveau minerai est annoncé et rejoint la collection du labo.
- **Boutique** : Engrais bioactif (organismes deux fois plus rapides) et Catalyseur plasma (raffinage 2,5 fois plus rapide), 2 min chacun, cumulables.
- **Jour et nuit** : un cycle de 7 minutes ; la nuit, le labo et la raffinerie s'illuminent et les lucioles sortent.
- **Hors ligne** : une fois les vers et la vente autonomes, l'exploitation continue de produire (40 % du rythme, 2 h maximum).

Les galeries creusées restent : les vers les réutilisent pour aller plus vite avant de creuser une nouvelle branche.

## Chaîne de production

Touchez le compteur **Récupération** : le panneau montre le débit réel de chaque étape sur la dernière minute (extraction, transport, raffinage, vente), ce qui attend entre elles, et l'étape qui bloque, en rouge, avec un bouton vers la bonne amélioration. Une pastille orange apparaît sur le compteur quand le goulet n'est plus l'extraction.

Dans les fiches, le sélecteur **×1 / ×10 / Max** achète plusieurs niveaux d'un coup (le choix est mémorisé).

## Biomes

Le sous-sol traverse cinq biomes, chacun avec sa couleur de roche, son décor et ses particules d'ambiance. Le nom de chaque biome est affiché sur la règle, à sa profondeur d'entrée. La première fois qu'un creuseur atteint un biome, une notification l'annonce avec les minerais qui y apparaissent.

| Biome | Dès | Décor | Ambiance |
| --- | --- | --- | --- |
| Terreau et racines | 0 m | racines, réseaux de mycélium | poussière |
| Argile fossile | 3 m | coquillages, squelettes de poissons, ammonites | poussière |
| Grottes de cristal | 6,8 m | géodes ouvertes, grappes et filons de quartz | scintillements |
| Nappe phréatique | 9,5 m | poches d'eau, roche ruisselante | gouttes qui tombent |
| Roche volcanique | 12 m | basalte, obsidienne, veines et poches de magma | braises qui montent |

Le décor est dessiné une seule fois dans la texture du sol ; seules les lueurs et un nombre fixe de particules sont animés à chaque image.

La première découverte d'un minerai est mise en scène selon sa rareté. Il y a trois paliers : commun (fer, cuivre, argent), rare (quartz, or) et précieux (améthyste, opale). Chaque découverte déclenche un éclair, des rayons, une double onde, une gerbe d'étincelles, une étiquette avec la valeur, et un accord plus ample selon la rareté. Les minerais rares déjà connus affichent aussi leur nom quand on les trouve.

## Galerie de la raffinerie et revenus de fond

- **Galerie** : un puits étayé longe le bord droit du monde, du pied de la raffinerie jusqu'au fond, avec une niche tous les 0,38 m. Chaque niche porte un minerai qui repousse 32 s après la récolte. Quand un creuseur ne flaire aucun minerai autour de lui, il file vers la niche libre la plus proche qu'il peut atteindre : il ne revient jamais bredouille. Le niveau de la galerie fixe le minerai (fer, cuivre, argent, quartz, or, améthyste, opale), puis accélère la repousse (12 niveaux). Toucher le puits ouvre le panneau Galerie et revenus.
- **Repousse des filons** : les poches vidées se reforment sans limite, plus vite quand la colonie compte beaucoup de creuseurs.
- **Lombricompost** : une fois le composteur installé, chaque creuseur produit un engrais vendu tout seul toutes les 6 s (ver 1, larve 2, taupe 3, serpent 6 bouches), même au repos. 30 niveaux de digestion, +50 % chacun.
- **Champignonnière** : salle du nid où les jardinières cultivent des champignons vendus tout seuls.
- Ces revenus comptent dans le rythme €/s affiché.
- Mesure (partie automatique accélérée qui vend, envoie les vers et achète) : 1 000 € gagnés vers 10 min, 100 000 € vers 1 h, 1 M€ vers 2 h ; une amélioration de profondeur coûte environ 1 à 2 minutes de revenus tout au long de la partie.

## Colonie de fourmis

Sous la fourmilière, les ouvrières creusent un nid : galeries et salles le long du labo, jusqu'à 9 m. Toucher une fourmi (en surface ou dans le nid) ouvre le panneau Colonie, aussi accessible depuis la fiche Fourmis du labo.

| Rôle | Travail |
|---|---|
| Porteuse | Porte le brut des terriers et de la réserve de la fourmilière jusqu'à la raffinerie (rôle par défaut). |
| Mineuse | Descend dans le nid, perce sa propre galerie vers le minerai le plus proche et le remonte dans la réserve. Portée : 0,64 m depuis le nid, plus avec le niveau des fourmis. |
| Terrassière | Agrandit le nid en suivant le plan et remonte la terre sur la fourmilière, qui grossit. |
| Nourrice | Soigne le couvain dans la pouponnière : les œufs éclosent jusqu'à cinq fois plus vite. |
| Jardinière | Cultive les champignons de la champignonnière (revenu de fond). |

Le panneau permet de choisir le rôle de la fourmi touchée, de répartir les rôles (−/+), de suivre l'avancée du nid et de choisir le rôle des nouvelles-nées.

- **Salles** : salle des ouvrières (I, II, III), pouponnière, champignonnière, grenier (réserve de 12 à 36 minerais), chambre royale, grand dortoir. Chaque salle donne des places pour les fourmis nées dans la colonie.
- **Reine** : une fois la chambre royale creusée (vers 5 m), elle s'installe pour 20 000 € et pond dans la pouponnière ; chaque œuf devient larve, cocon, puis ouvrière. Dix niveaux de fécondité.
- Le nid, les galeries des mineuses, les rôles, le couvain et la reine sont sauvegardés.

## Missions

66 missions en petites marches régulières, des premiers minerais au serpent : treize pour la colonie (terrassière, première salle, mineuse, pouponnière, champignonnière, jardinières, chambre royale, reine, nourrices, naissances, nid achevé) et dix pour la galerie et le composteur. La sauvegarde retient l'identifiant de la mission en cours : les anciennes parties reprennent à la bonne mission.

## Mutations

Chaque fusion tire une mutation pour le nouvel individu (larve, taupe, serpent) ou pour la fourmilière. Il y a quatre raretés : commune (60 %), rare (28 %), épique (10 %) et légendaire (2 %).

| Mutation | Espèces | Effet (commune → légendaire) |
| --- | --- | --- |
| Métabolisme vif | larve, taupe, serpent, fourmis | +10 à +60 % de vitesse |
| Abyssal | larve, taupe, serpent | +10 à +60 % de profondeur |
| Flair aiguisé | larve, taupe, serpent | +15 à +80 % de détection (et de rayon de filon) |
| Endurant | larve, taupe, serpent | +15 à +80 % de longueur de galerie |
| Glouton | larve, taupe, serpent | +1 à +3 minerais par sortie |
| Colonie prolifique | fourmis | +2 à +10 ouvrières |

La fiche de l'espèce affiche la mutation de chaque individu. **Re-séquencer** coûte 1 ADN rare et tire une nouvelle mutation, qui peut être moins bonne.

## Nouvelle souche (prestige)

Dans Organismes, l'écran **Nouvelle souche** remet la colonie à zéro contre de l'ADN rare :

- **Gain** : partie entière de √(crédits gagnés dans la souche / 25 000), donc 1 fragment dès 25 000 €.
- **Bonus permanent** : chaque fragment gagné ajoute +3 % sur toutes les ventes, même une fois dépensé.
- **Conservé** : ADN rare et génome, cartes de minerais, missions, records.
- **Remis à zéro** : crédits, organismes, caractéristiques, raffinerie, sous-sol.

L'ADN se dépense dans le **génome** :

| Gène | Effet par niveau |
| --- | --- |
| Métabolisme | +8 % de vitesse pour tous les organismes |
| Raffinage d'élite | +10 % sur la valeur des ventes |
| Mutagène | chances de mutations rare, épique et légendaire ×(1 + 0,25 par niveau), 8 niveaux |
| Capital de départ | 1 000 × niveau² € offerts à chaque nouvelle souche |

## Événements souterrains

Une fois le tutoriel terminé et 10 minerais remontés, un événement apparaît de temps en temps, à une profondeur que la colonie peut atteindre. Tous les creuseurs capables de l'atteindre s'y dirigent ; il passe avant les minerais, sauf un tout proche. Une pastille le signale quand il est hors de l'écran, et un anneau montre le temps restant.

| Événement | Durée | Résolution |
| --- | --- | --- |
| Cavité de cristaux | 150 s | 5 à 7 gemmes riches pour la profondeur, déjà révélées |
| Poche d'eau | 120 s | percée par un creuseur : vitesse ×2 pour tous pendant 30 s |
| Bloc rare | 160 s | il s'use sous les creuseurs et sous vos doigts, puis libère 5 minerais précieux |
| Fossile | 150 s | dégagé par un creuseur : environ 2,5 minutes de revenus |

## Direction artistique « nuit cosmique »

La Prairie se joue sous un ciel de nuit cosmique :

- **Ciel** (shader) : nébuleuse en volutes violettes et bleues, étoiles à aigrettes, lueur rose au ras de l'horizon.
- **Paysage** : trois chaînes de montagnes aux crêtes éclairées et versants striés (cuites une fois en image), brume de vallée, herbe sombre, fleurs et lucioles lumineuses.
- **Sous-sol** : la terre d'origine est conservée ; les galeries restent de la terre, parsemées de petits points de lumière bleue.
- **Bâtiments** : dôme agrandi avec double hélice lumineuse, raffinerie à portail bleu et emblème de cristal violet, complexe souterrain sur trois étages (Générateur d'organismes, Centre de contrôle, Évolution).
- **Interface** : verre bleu nuit, liserés néon cyan vers violet, halos.

Tout est procédural et pré-rendu là où c'est possible (montagnes, sous-sol) : le coût par image reste celui de quelques images et halos. La Plage garde son ciel de jour.

### Illustrations peintes

Le décor et les organismes sont des illustrations peintes, animées par le code :

- **Ciel** : l'image est passée en texture au shader. Le couchant est calé sur l'horizon et la nébuleuse sur le haut de l'écran, avec un fondu entre les deux. Le shader ajoute le scintillement des étoiles.
- **Décor** : montagnes, herbe fleurie (découpée en tranches qui suivent le relief), dôme (ADN et bulles animés dans le tube), raffinerie (le plasma tourne dans le portail et le brut gravite autour).
- **Organismes** :
  - escargot : corps qui s'étire, coquille qui tangue ;
  - ver et serpent : tête, anneaux et queue posés le long de leur trajet en tranches fines, donc ils se plient dans les galeries ;
  - taupe et fourmis : quatre poses.
  - fourmilière : reine (repos et quatre poses de ponte, l'œuf apparaît à la troisième), œuf, larve et cocon, décor peint des chambres du nid (découpé à la forme de chaque salle).
- **Serpent** : 8 robes, l'émeraude d'origine et 7 recolorations calculées une fois.
- **Objets** : minerais bruts et pièces.
- **Labo souterrain** : trois salles peintes empilées sous le dôme, chacune avec son libellé et ses animations :
  - Générateur d'organismes : portail qui tourne, bulles dans les cuves ;
  - Centre de contrôle : double hélice, balayage des écrans ;
  - Évolution : cuves qui pulsent.
- **Raffinerie** : son cœur cyan est le point d'arrivée du brut, du raffiné et des pièces.
- **Cavités de cristaux** : un gisement peint (cyan, violet ou or) au centre de la cavité.
- **Récolte** : quand un creuseur prend un minerai, le gisement émet une impulsion violette. Une lumière cyan remonte ensuite la galerie par le chemin du creuseur, rejoint la raffinerie et s'éteint en un halo sur son cœur. L'effet dure 2,5 secondes, avec au plus 6 animations à la fois.

Le pack « terrain » livre aussi un fond de vallée, une coupe du sol et un tracé de galerie. Ils sont rangés dans `art/src` mais pas utilisés, car le sol et les galeries d'origine sont conservés.

**Pack « Ambiance néon »** (`art/src/ambiance`, commandé avec `art/PROMPT-ambiance.md`) :
- néons peints calés sur le dôme et la raffinerie, en lumière additive : ils respirent, s'avivent pendant le raffinage et quand le labo est accessible ;
- ciel : aurore qui ondule, nuages fins qui dérivent (la lune peinte est retirée, le ciel a la sienne), étoile filante toutes les 12 s environ, lucioles peintes la nuit ;
- terre : racines lumineuses sous l'herbe, fossiles et flaques luminescentes peints dans la terre elle-même, seulement là où elle est pleine (un creuseur qui passe les emporte) ;
- galerie de la raffinerie : échelle, étais de bois, lanternes qui se balancent, cristal qui repousse en quatre étapes teinté du minerai ;
- champignonnière : trois grappes de champignons lumineux ;
- effets (`src/ambiance.js`, `fx()` dans `game.js`, 40 au plus) : éclat de récolte teinté, poussière de creusage, étincelles du raffinage, pluie de pièces à la vente, onde de choc du noyau.
La fumée, la vapeur, le cadre de fiche, le halo de bouton et le composteur du pack ne sont pas utilisés.

Les originaux sont dans `art/src`. `python3 tools/art.py` les détoure, les recadre, découpe les planches, les ramène à la bonne taille dans `img/` (WebP, environ 1 Mo en tout) et écrit `src/artlist.js` (chemins versionnés et repères). Lancez ensuite `node tools/stamp.mjs`.

Les images se chargent en arrière-plan. Tant qu'une image manque, son ancien dessin en code reste affiché. L'adresse `?noart` force les dessins en code, pour comparer.

## Noyau terrestre et zones

Tout au fond de la carte, sous la dernière couche, une cavité s'ouvre sur le **noyau terrestre** : plasma qui circule, couronne qui pulse, protubérances et braises qui montent. On y descend en faisant défiler le terrain jusqu'en bas.

Pour **percer le noyau** et ouvrir la zone suivante, il faut avoir creusé jusqu'à sa profondeur et réunir le prix de la sonde thermique (25 M € dans la Prairie). Le panneau **Zones** (bouton globe en haut, carte de profondeur, ou toucher le noyau) montre les deux conditions avec leurs jauges, un bouton pour aller voir le noyau et un bouton à maintenir. Une fois la charge pleine : secousse, éclair, ondes de choc, puis un vortex aux couleurs de la nouvelle zone tourne au sommet du noyau.

Chaque zone a **sa propre partie** ; on passe de l'une à l'autre depuis le carrousel du panneau (aperçus animés de chaque zone), avec un rideau de transition.

| Zone | Niveau | Surface | Porteurs | Minerais | Percée |
|---|---|---|---|---|---|
| Prairie | 1 | herbe, fleurs | escargots | valeur ×1 | 25 M € |
| Plage | 2 | sable, palmiers, mer turquoise, mouettes | crabes (+35 % de vitesse, pinces levées quand ils portent) | valeur ×2 | 120 M € |

Dans la Plage, les couches deviennent Sable doré, Grès coquillier, Récif fossile et Grotte marine. Une nouvelle partie de zone 2 démarre sans tutoriel, avec un petit capital.

## Labo en 3D

En entrant dans le labo, on arrive dans une vraie salle circulaire en 3D, sous un dôme géodésique dont le ciel suit l'heure du jeu. Six postes sont disposés en cercle :

| Poste | Contenu | Commandes à côté |
|---|---|---|
| Cuves des organismes | une cuve animée par espèce | étiquettes de niveau, fiche ouverte à côté de la cuve touchée |
| Labo génétique | les deux parents de la fusion sélectionnée, noyau et anneaux qui s'emballent pendant la fusion | recettes, maintien pour fusionner |
| Séquenceur d'ADN | double hélice et hologramme de l'ADN rare disponible | ADN rare, maintien pour lancer la souche, génome |
| Raffinerie | fonderie animée : four à foyer incandescent, creuset sur brûleur qui prend la couleur du minerai en cours, jauge de fonte, coulée dans la lingotière, lingot qui refroidit, pile de lingots du stock (une couleur par minerai), étincelles | niveau, vitesse, évolution |
| Vitrine des minerais | chaque minerai sur son socle (silhouette tant qu'il n'est pas découvert) | nom et prix sous chaque minerai |
| Comptoir | une fiole par accélérateur, remplie selon le temps restant | activer ou prolonger chaque accélérateur |

**Version peinte** : les six machines, la paroi panoramique du dôme, le sol et le plafond sont des illustrations (`art/src/poste-*.png`, `salle-*.png`, repères dans `REPERES-labo-interieur.md`), préparées par `tools/art.py` en `img/lab_*.webp` et chargées seulement à l'entrée du labo. Chaque machine est posée face au visiteur ; ce qui vit reste en 3D par-dessus : organismes et bulles dans les cuves peintes (cuve assombrie tant que l'espèce n'est pas créée), parents et résultat de la fusion, hélice qui tourne pendant le séquençage, bain du creuset coloré par le minerai en cours, coulée, lingotière et pile de lingots, minerais dans les alcôves de la vitrine, fioles sur les présentoirs du comptoir. Tant que les images ne sont pas chargées (ou avec `?noart`), la salle en volumes simples s'affiche.

Ergonomie :

- on glisse le doigt pour tourner d'une machine à l'autre (avec élan) ; toucher une machine voisine y va aussi ;
- pas de panneau qui recouvre la scène : les commandes de chaque machine sont posées contre elle et la suivent quand la salle tourne (fusion et maintien sous le labo génétique, génome sous le séquenceur, évolution sous la raffinerie, accélérateurs sous leurs fioles) ;
- au pied de chaque cuve, une étiquette donne le niveau de l'espèce et s'allume quand une amélioration est possible ; la toucher (ou toucher la cuve) rapproche la caméra et ouvre la fiche à côté de la cuve ;
- dans une fiche, glisser passe d'une espèce à l'autre, toucher le vide ou la croix revient aux cuves.

La barre du bas ne sert plus à se déplacer dans le labo : Terrain, Labo, Missions, Boutique (qui mène au comptoir) et Réglages.

La barre est en verre liquide : capsule translucide qui floute et sature le jeu derrière elle (sous Chrome, ses bords réfractent vraiment le décor). La sélection est une loupe de verre : on appuie, elle grossit sous le doigt ; on la fait glisser d'un onglet à l'autre (elle s'étire avec la vitesse et grossit les icônes qu'elle survole) ; on relâche et elle se pose avec un léger rebond sur l'onglet choisi.

Tout bouton d'achat qu'on ne peut pas payer est grisé, avec son prix en rouge et une jauge qui montre la part déjà réunie.

La 3D se charge après le démarrage, sans retarder le jeu. La résolution baisse d'elle-même si les images tardent, et les mouvements sont réduits si le système le demande. Sans WebGL, ou avec `?no3d` dans l'adresse, on garde le panneau 2D et l'ancienne barre (Organismes, Cartes, Améliorations).

three.js est embarqué dans `vendor/three.lab.js`, une version allégée qui ne garde que ce qu'utilise le labo. `vendor/README.md` explique comment la régénérer.

## Lancer le jeu

Le jeu est en JavaScript sans dépendance ni étape de build. Les modules ES demandent un serveur local :

```sh
python3 -m http.server 8000
# puis ouvrir http://localhost:8000
```

- `#fps` à la fin de l'adresse affiche un compteur d'images par seconde.
- `#reset` efface la sauvegarde locale.

**Mise en ligne** : avant chaque commit qui modifie `src/` ou `vendor/`, lancer `node tools/stamp.mjs`. Il ajoute à chaque module l'empreinte de son contenu dans la carte d'import d'`index.html`. GitHub Pages met chaque fichier en cache dix minutes, indépendamment des autres : sans empreinte, un navigateur peut mélanger d'anciens et de nouveaux modules après une mise à jour, et le jeu reste bloqué sur l'écran de chargement. Si le démarrage échoue malgré tout, un garde-fou apparaît au bout de 7 s avec l'erreur, un bouton Recharger et un bouton Réparer la sauvegarde (la partie est copiée de côté avant d'être relancée).

**Appli installée (écran d'accueil)** : un service worker (`sw.js`) charge toujours la dernière version de la page quand le réseau répond (la copie gardée ne sert que hors ligne) ; les modules versionnés sont gardés en cache et les anciennes versions retirées. Un voyage entre zones interrompu ne laisse jamais le rideau de transition cacher le garde-fou, et une sauvegarde admin illisible n'est relancée qu'une fois par session (pas de rechargement en boucle).

En ligne (GitHub Pages) : https://zeynzer.github.io/Organical-/

### Démarrage bloqué

Si le jeu ne démarre pas, un message apparaît (dès 2,5 s en cas d'erreur, sinon au bout de 6 s) avec trois choix : Recharger (vide aussi le cache de l'appli), Réparer la sauvegarde (copie de secours puis partie propre), Tout effacer et recommencer. Les adresses `?purge` (vide le cache de l'appli) et `?purge=all` (efface aussi toutes les sauvegardes) font la même chose sans attendre. Le cache de l'appli ne garde un fichier que si son contenu correspond à l'empreinte de son adresse : un déploiement en cours ne peut plus y glisser un module d'une autre version. Si le stockage est plein, les copies de secours sont supprimées pour laisser passer la sauvegarde.

### Mode admin

Ajoutez `?admin` à l'adresse (par exemple https://zeynzer.github.io/Organical-/?admin). Un badge ADMIN et un bouton clé apparaissent en haut. Le mode admin joue sur une **sauvegarde séparée** : la vraie partie n'est jamais modifiée. Il permet de :

- tout acquérir d'un coup (caractéristiques au niveau 12, donc vers et vente autonomes ; 10 vers ; 6 escargots ; 2 larves ; 2 taupes ; 3 serpents ; la fourmilière ; tous les minerais ; 1 M €) ;
- ajouter des crédits ou 5 ADN rare, valider la mission en cours ;
- déclencher un événement souterrain (la caméra s'y place) ;
- accélérer le temps (×1, ×2, ×5, ×10) ;
- préparer la percée du noyau (profondeur et crédits réunis) et ouvrir le panneau Zones ; en admin, toutes les zones sont débloquées dès le départ, la Plage comprise ;
- rejouer le tutoriel ou repartir de zéro.

## Structure

| Fichier | Rôle |
|---|---|
| `src/config.js` | Monde, positions, minerais et équilibrage |
| `src/world.js` | Génération du sous-sol, minerais enfouis, creusage |
| `src/game.js` | État, vers, escargots, raffinerie, vente, stimulation, objectifs, sauvegarde |
| `src/goals.js` | Objectifs en chaîne |
| `src/sky.js` | Ciel en shader WebGL (soleil, nuages, étoiles, lune ; ciel peint en texture) |
| `src/ambiance.js` | Pack ambiance : ciel vivant, décor peint dans la terre, effets animés |
| `src/art.js`, `src/artlist.js` | Chargement des illustrations peintes, réductions nettes mises en cache, recoloration |
| `src/chain.js` | Corps peints articulés (ver, serpent) posés le long de leur trajet |
| `src/audio.js` | Sons synthétisés (Web Audio) |
| `src/render.js` | Rendu de la scène (paysage, sous-sol, lumières du jour et de la nuit) |
| `src/worm.js`, `src/snail.js`, `src/fauna.js` | Rendu procédural des organismes (ver, larve, escargot, taupe, serpent, fourmis, fourmilière) |
| `src/buildings.js` | Labo (dôme et complexe souterrain) et raffinerie |
| `src/sprites.js` | Sprites mis en cache (minerais, halos, fumée, nuages, pièces) |
| `src/lab.js` | Intérieur du labo : organismes, fiches animées, labo génétique (fusion), améliorations, cartes, boutique |
| `src/core.js` | Noyau terrestre (plasma, couronne, vortex, onde de choc de la percée) |
| `src/zones.js` | Panneau Zones : objectif, maintien pour percer, carrousel des zones, voyage |
| `src/lab3d.js` | Labo en 3D : salle, six postes, caméra, gestes, feuille à trois hauteurs |
| `src/tuto.js` | Tutoriel guidé (projecteur, bulles, suivi caméra) |
| `src/eco.js` | Galerie de la raffinerie (niches qui repoussent) et lombricompost |
| `src/colony.js` | Colonie de fourmis : plan du nid, rôles, trajets souterrains, reine et couvain |
| `src/hud.js` | Compteurs, mission, navigation, statistiques, missions, réglages, notifications |
| `src/main.js` | Démarrage, caméra verticale, zoom d'entrée dans le labo, loupe, mode admin, boucle |

## Performances

Le ciel est un shader WebGL rendu à basse résolution derrière la scène ; tout le reste est dessiné en Canvas 2D. Ce qui ne bouge pas est pré-rendu à la résolution de l'écran (bâtiments, coquille, minerais, nuages). Le sous-sol est une seule image recomposée uniquement là où l'on creuse.
