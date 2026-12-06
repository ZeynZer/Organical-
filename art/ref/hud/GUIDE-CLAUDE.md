# ZEYNZER LABS · HUD Terrain

Ouvre `APERÇU.html` dans un navigateur. C’est une démo autonome avec données fictives. Touche les chiffres, la mission épinglée, le filon violet et l’onglet Labo pour voir les interactions. `index.html`, `hud.css`, `hud.js` et `icons.svg` fournissent les sources. Ce ZIP est le complément HUD à intégrer au projet existant. Réutilise les visuels Terrain déjà reçus et le dôme du jeu. Le décor schématique de la démo sert à montrer le cadrage et les points d’ancrage des effets.

## Mise en page

- Regroupe le logo, Monde et Stats sur la première ligne. Loge les trois valeurs prioritaires sur la deuxième. La maquette prévoit 44 px par rangée et une marge pour la zone système.
- Mets le total récolté et le nombre de minerais découverts dans les fiches accessibles depuis les chiffres.
- Montre la pastille Mission seulement si une mission est épinglée. Lie l’affichage du bonus à son expiration réelle. Lance la scène sous la barre dès que possible.
- Aligne le bandeau des cinq onglets sur le bas et ajoute la zone système sous ses 54 px. Conserve une cible tactile d’au moins 44 px et les libellés existants.
- Réutilise les couleurs de `hud.css`. Le blanc porte les chiffres, le cyan l’action, l’or les gains. Vérifie le contraste sur la zone claire de la vallée et avec texte agrandi.
- Place la règle en marge des salles. Donne quelques pixels d’air au dôme et à la raffinerie sur les côtés. Aligne les socles sur la lèvre du terrain. Les positions des sprites de la maquette sont indicatives.

## Animations

| Événement | Rendu |
| --- | --- |
| Ouverture d’une fiche | Transition de 190 ms, légère remontée et fondu. Rends le focus au bouton qui l’a ouverte quand elle se ferme. |
| Récolte validée | Anneau sur le filon de 0 à 520 ms. À 240 ms, envoie quelques particules sur le trajet remontant pendant 1,35 s. Impulsion au cœur de la raffinerie à l’arrivée. |
| Mission terminée | Accent bref sur l’onglet Missions. Laisse la récompense et la validation dans la fiche. |
| Mouvement réduit | Fiches instantanées et confirmation textuelle de la récolte. |

Pour la récolte, lie les coordonnées au terrain et à la caméra. Échantillonne le tracé réel du filon vers l’entrée de galerie puis rejoins le cœur de la raffinerie. L’animation de la maquette utilise un trajet de démonstration et des valeurs locales en pixels SVG. En production, un résultat de récolte déclenche uniquement le visuel correspondant. Le HUD affiche les valeurs du jeu.

## Fermeture et annulation

- Une fiche se ferme par la croix, le fond ou un geste vers le bas. Sur navigateur, Échap ferme aussi le dialogue.
- Pour une fusion ou un achat irréversible, affiche les ressources consommées et le résultat prévu. Valide une seule fois après confirmation explicite. Annuler laisse les ressources intactes.
- Pour épingler ou désépingler, offre une annulation de cinq secondes qui restaure l’état précédent. Gère deux changements successifs avec le dernier état pertinent.

## Vérification dans le jeu

Passe par l’entrée Terrain sur un iPhone ou une fenêtre de 320 à 430 px de large. Vérifie les éléments du HUD avec des nombres longs, les zones système, l’expiration du bonus, l’annulation de mission et la confirmation de fusion. Vérifie ensuite qu’une récolte déclenche les trois effets au bon endroit, y compris quand le terrain défile.
