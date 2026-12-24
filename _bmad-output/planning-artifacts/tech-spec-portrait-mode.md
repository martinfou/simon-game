# Tech-spec — Simon's Sketchbook: mode portrait, plein écran, accueil lisible (Quick Flow)

**Date:** 2026-12-24
**Signalé par Martin:** « The welcome page is awkward. Buttons and images are too small and there is still the big url bar » puis « I prefered the vertical mode to play ».

## 1. Cause mesurée

- Le correctif précédent (`611f1b0`) mettait la conception 1280x720 à l'échelle : sur un téléphone, tout était multiplié par 0,54 (texte 8 px, cartes 132 px, bouton 114x29). Et en portrait, une porte « Tourne ton téléphone » empêchait de jouer verticalement.
- La barre d'URL de Chrome mange ~50 px de hauteur ; aucun moyen de la retirer sans Fullscreen API.

## 2. Contrat

1. **Portrait supporté** (`cssH > cssW`, non-desktop) : la scène reste dessinée dans une colonne de **480 unités de large** (`renderScale = cssW / 480`), la hauteur suit l'écran (`viewH = cssH / renderScale`). Retour au monde à l'échelle ≈ 0,81 : sprites et HUD lisibles. La porte de rotation est supprimée.
2. **Paysage** inchangé (conception 1280x720 ajustée), desktop inchangé (1:1).
3. **Accueil en portrait** : typographie et cartes agrandies (titre 50 puis ajusté pour tenir, lettre 22, cartes 380, PLAY 340x96, pied 19) ; titre, badge et pied de page **ajustés par `fitFontSize()`** pour ne jamais déborder ; textes longs remplacés par une version courte sur mobile.
4. **HUD de jeu en portrait** : deux barres de 190 unités sur la ligne du haut (P1 à gauche, boss/duel à droite), titre + chrono sur une deuxième ligne ; aides clavier déjà masquées sur tactile.
5. **Boutons tactiles** : 54 px en portrait (50 en paysage court), flèches en triangles CSS.
6. **Plein écran** : bouton `#fs-btn` (« Plein écran ») affiché sur tactile hors jeu ; il appelle `requestFullscreen({navigationUI:'hide'})` puis tente `screen.orientation.lock('landscape')`. En jeu, le bouton est masqué (les boutons du HUD sont là) et réapparaît au retour au menu (`updateChrome()` appelé à chaque frame, écriture DOM seulement au changement).
7. **Menu principal en portrait** : colonne d'icônes 54 px décalée à 16 px du bord, titre 78 de haut, EVENT sous la pastille musique, textes d'aide raccourcis.

## 3. Fichiers

`src/game/engine.ts` (resize 3 modes, `portrait`, `phoneLayout`, `fitFontSize`, `updateChrome`, `enterFullscreen`, HUD portrait, accueil et menu portrait, `camY` portrait), `src/style.css` (bouton plein écran, media query `orientation: portrait`), `index.html` (`#fs-btn`), spec précédente à lire pour le cadre général.

## 4. Critères d'acceptation

1. 390x844 : accueil lisible (titre entier, lettre ~15 px, cartes ~240 px, PLAY ~276x78), aucun chevauchement ; plein écran accessible ; menu et sélection de niveau utilisables ; jeu en portrait avec HUD sans collision et 6 boutons de 54 px sans superposition.
2. 844x390 et 667x375 : accueil, menu et jeu toujours propres (cartes et légendes visibles, PLAY non recouvert).
3. 1280x720 desktop : aucun changement.
4. `npm run build` vert.
