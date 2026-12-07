# ZEYNZER LABS · Fourmilière

- `reine.png` est le sprite au repos, de profil vers la droite. Utilise-le à la place du dessin de secours.
- `reine-ponte.png` est la planche d’animation à quatre poses. Lis la ligne du haut puis celle du bas, de gauche à droite. Les PNG individuels sont fournis dans `ponte/`.
- Lance la séquence à la ponte, en gardant la même ancre au sol et la même échelle. Durées suggérées par pose : 120, 140, 180 et 140 ms. Reviens à la pose de repos après la dernière image. Fais apparaître l’œuf du jeu à la troisième pose. La logique de ponte existante décide de la création de l’œuf.
- `couvain.png` présente l’œuf, la larve et le cocon de gauche à droite. Les trois PNG individuels sont fournis dans `couvain/`.
- `chambres-fourmiliere.png` est le décor optionnel opaque. Place la reine et le couvain sur le sol de terre. Teste le cadrage avec les sprites à leur taille réelle dans le jeu.

La planche de ponte mesure 1536 × 1024 px, en 2 × 2 cases de 768 × 512 px. Le point d’ancrage proposé est au centre horizontal, à 89 % de la hauteur de chaque case. Les PNG du couvain sont déjà découpés.
