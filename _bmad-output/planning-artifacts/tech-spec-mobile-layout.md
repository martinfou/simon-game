# Tech-spec — Simon's Sketchbook: mobile layout (Quick Flow)

**Date:** 2026-12-23
**Signalé par Martin:** « in simon game the mobile layout is messed up » (capture d'un téléphone en portrait, Page 1, boss 120/120).

## 1. Cause mesurée

Le jeu est dessiné en pixels CSS bruts : `viewW = window.innerWidth`, `viewH = window.innerHeight` (engine `resize()`), et toutes les scènes (introduction, menu, HUD, modales dessinées au canvas) placent leurs éléments en coordonnées absolues prévues pour un écran 1280x720.
Sur un téléphone :

- portrait 390x844 : le HUD de jeu se chevauche (barre de vie 18..248 recouvre la barre de boss `w - 268` = 122..372, le titre centré et le chrono passent dessus), la barre d'aide clavier (TAB, ÉCH, Espace) est coupée aux deux bords, la pastille de contrôles en bas déborde, les 5 boutons tactiles de 60 px ne tiennent pas dans 390 px (le pad gauche et DASH se superposent) ;
- paysage 844x390 : l'introduction est illisible (les cartes recouvrent la lettre et le bouton PLAY), et le HUD garde des textes clavier destinés au desktop ;
- les glyphes ◀ ▶ peuvent manquer (carrés vides) selon la police de l'appareil.

## 2. Contrat

1. **Design fixe 1280x720 mis à l'échelle** pour tout viewport non-desktop (`! (cssW >= 1000 && cssW/cssH >= 1.35)`) : `scale = min(cssW/1280, cssH/720)`, viewport logique 1280x720, letterbox centré. Le canvas reçoit `ctx.setTransform(dpr*scale, ..., dpr*offsetX, dpr*offsetY)`. Les fenêtres desktop gardent le comportement 1:1 actuel (aucune régression).
2. **Curseur** : les coordonnées pointeur passent par `toDesign()` (soustraction de l'offset, division par le scale) pour `mousemove` et `click`. Les hitboxes existantes restent en coordonnées design.
3. **Portrait téléphone** : porte plein écran `#rotate-gate` (« Tourne ton téléphone » / « Turn your phone ») quand `pointer: coarse` + portrait + largeur < 900 px. Elle se masque dès que l'appareil tourne (resize).
4. **Tactile** (`input.touchActive`) : on masque la ligne d'aide clavier du haut et la pastille de contrôles clavier du bas ; le libellé du bouton d'aide perd « (H) ».
5. **Boutons tactiles** : flèches dessinées en CSS (triangles), plus de dépendance aux glyphes. En paysage court (`max-height: 520px`) : boutons 54 px, pads à 10-12 px des bords, boutons HUD flottants compacts, modales resserrées (padding, aperçu 118 px).
6. **Boutons HUD flottants** (♪ musique, ? aide) regroupés dans `.hud-top-btns` (flex) pour que leur position ne dépende plus d'un `right` codé en dur.

## 3. Fichiers

- `src/game/engine.ts` : `resize()` + `renderScale/offsetX/offsetY`, `toDesign()`, `updateRotateGate()`, HUD tactile, `.hud-top-btns`.
- `src/game/input.ts` : `touchActive`, flèches en CSS.
- `src/style.css` : porte de rotation, triangles, media query `max-height: 520px`, `100dvh`.
- `index.html` : bloc `#rotate-gate`.
- `src/main.ts` : poignée de debug `window.__sketchbook` (lecture seule, pour tests et captures).

## 4. Critères d'acceptation

1. 390x844 portrait tactile : porte « Tourne ton téléphone » plein écran, rien d'autre à l'écran.
2. 844x390 paysage : introduction, menu, sélection de niveau et jeu sans chevauchement ; HUD lisible ; 5 boutons tactiles sans superposition ; les touches répondent (vérifié via `Input.dispatchTouchEvent` : `touchState.jump` et `touchState.left` passent à true).
3. 1280x720 et 1440x900 desktop : aucun changement visible (échelle 1, pas de letterbox).
4. `npm run build` vert.
