import type { HeroId, Language } from './types';

export interface Strings {
  archiveBadge: string;
  archiveHeadline: string;
  archiveSub: string;
  archiveSkip: string;
  menuSubtitle: string;
  menuHint: string;
  editTitlePrompt: string;
  charSelectTitle: string;
  eventHubTitle: string;
  settingsTitle: string;
  galleryTitle: string;
  galleryDesc: string;
  close: string;
  save: string;
  playNow: string;
  startChristmas: string;
  startDuel: string;
  christmasBadge: string;
  christmasTitle: string;
  christmasDesc: string;
  duelBadge: string;
  duelTitle: string;
  duelDesc: string;
  duelControls: string;
  difficultyLabel: string;
  difficultySub: string;
  normal: string;
  nightmare: string;
  languageLabel: string;
  languageSub: string;
  audioLabel: string;
  audioSub: string;
  soundOn: string;
  soundOff: string;
  graphiteLabel: string;
  graphiteSub: string;
  originGalleryBtn: string;
  replayRevealBtn: string;
  hudAct1: string;
  hudAct2: string;
  hudAct3: string;
  hudXray: string;
  hudRestart: string;
  hudMenu: string;
  bossIncoming: string;
  phase2Alert: string;
  victoryTitle: string;
  christmasVictoryTitle: string;
  duelVictoryTitle: string;
  victoryNote: string;
  downloadCard: string;
  playAgain: string;
  backToMenu: string;
  defeatTitle: string;
  defeatSub: string;
  heroes: Record<
    HeroId,
    {
      name: string;
      tagline: string;
      desc: string;
      moves: [string, string, string];
    }
  >;
}

export const I18N: Record<Language, Strings> = {
  en: {
    archiveBadge: 'CHRISTMAS SURPRISE · FROM YOUR OLD SKETCHBOOK',
    archiveHeadline: 'Merry Christmas, Simon!',
    archiveSub:
      'Do you remember these drawings you made when you were young? I kept your menu, your level, and your three heroes because I always thought they deserved to become a real game. Click any drawing to zoom in and explore… then hit PLAY and see if you can beat your own bosses (and me in 1v1!). — Love, Dad',
    archiveSkip: 'Hover to preview · Click any drawing to zoom & pan full-screen · Click PLAY or press SPACE to start',
    menuSubtitle: 'Main menu',
    menuHint: 'Move on the grass with WASD / Arrows · Click the title pill to rename · TAB = Sketch X-Ray',
    editTitlePrompt: 'Name your masterpiece:',
    charSelectTitle: 'Character Locker — Original Heroes',
    eventHubTitle: 'EVENT HUB — SPECIAL MODES',
    settingsTitle: 'Settings & Extras',
    galleryTitle: 'Origin Gallery',
    galleryDesc: 'Your original hand-drawn sketches from when you were young — every button, platform, and hero in this game came straight from these pages.',
    close: 'Close',
    save: 'Save',
    playNow: 'Play With This Hero',
    startChristmas: 'Launch Christmas Event',
    startDuel: 'Start 1v1 Couch Duel',
    christmasBadge: 'LIMITED CHRISTMAS EVENT',
    christmasTitle: 'Christmas Winter Raid',
    christmasDesc: 'Falling snow, Santa hats on all 3 blocky heroes, candy-cane scythe, and a 2x-speed festive Boss Rush remix!',
    duelBadge: '2-PLAYER LOCAL · SAME KEYBOARD OR GAMEPADS',
    duelTitle: 'Dad vs. Simon — 1v1 Cliff Duel',
    duelDesc: 'Battle on the chasm-split summit arena! First to 3 KOs wins bragging rights for the holidays.',
    duelControls: 'P1: WASD + F (Attack) / G (Special) / Shift (Dash)  |  P2: Arrows + K (Attack) / L (Special) / Right-Shift (Dash)',
    difficultyLabel: 'Difficulty',
    difficultySub: 'Nightmare cranks boss speed & damage for a real 16-year-old challenge',
    normal: 'Normal',
    nightmare: 'Nightmare',
    languageLabel: 'Language / Langue',
    languageSub: 'Switch UI & Christmas messages between English and Français',
    audioLabel: 'Synth Audio & Pencil SFX',
    audioSub: 'Procedural Web Audio soundtrack and combat sound effects',
    soundOn: 'Sound On',
    soundOff: 'Muted',
    graphiteLabel: 'Original Pencil Graphite Skin',
    graphiteSub: 'Toggle raw hand-drawn graphite hero style (unlocked automatically or on win)',
    originGalleryBtn: 'Open Origin Gallery',
    replayRevealBtn: 'Replay Christmas Reveal',
    hudAct1: 'ACT 1 · THE 10 STAIRS',
    hudAct2: 'ACT 2 · CHASM & WAVY RAIL',
    hudAct3: 'ACT 3 · SUMMIT BOSS RUSH',
    hudXray: 'TAB: X-Ray Sketch',
    hudRestart: 'R: Instant Restart',
    hudMenu: 'ESC: Menu',
    bossIncoming: 'BOSS CHALLENGER',
    phase2Alert: 'PHASE 2 · THE SKETCHBOOK AWAKENS!',
    victoryTitle: 'SKETCHBOOK CONQUERED!',
    christmasVictoryTitle: 'CHRISTMAS EVENT CLEARED!',
    duelVictoryTitle: 'DUEL CHAMPION!',
    victoryNote: 'Original Art Director: Simon (when you were young) · Built by Dad',
    downloadCard: 'Download Victory Card PNG',
    playAgain: 'Run Again',
    backToMenu: 'Main Menu',
    defeatTitle: 'SKETCH ERASED!',
    defeatSub: 'Press R for instant retry — you’ve got this.',
    heroes: {
      reaper: {
        name: 'Crowned Reaper',
        tagline: 'Keeper of the Blank Menu',
        desc: 'Heavy hooded monarch with a floating crown and curved scythe. Hits like a truck and lunges across gaps.',
        moves: [
          'Z / F / Click: Heavy Scythe Cleave + Crescent Wave',
          'X / G / Right-Click: Scythe Grapple Lunge',
          'Shift: Shadow Soul Dash (invulnerable)',
        ],
      },
      angel: {
        name: 'Solaris Angel',
        tagline: 'Warden of the Split Halo',
        desc: 'Winged guardian with triple air control, feather glide, and a boomerang split-halo.',
        moves: [
          'Z / F / Click: Radiant Spear Thrust & Beam',
          'X / G / Right-Click: Split-Halo Boomerang',
          'Hold Space / Shift: Angel Wing Glide + Air Dash',
        ],
      },
      flame: {
        name: 'Pyro-Glitch',
        tagline: 'Born from Notebook Static',
        desc: 'Blazing pixel-particle speedster that shreds bosses with rapid combos and homing ember squares.',
        moves: [
          'Z / F / Click: Rapid Flame Slash Combo',
          'X / G / Right-Click: Homing Pixel-Square Burst',
          'Shift: Glitch Phase-Dash (leaves fire sparks)',
        ],
      },
    },
  },
  fr: {
    archiveBadge: 'POUR TOI · DE TON PAPA',
    archiveHeadline: 'Joyeux Noël, Simon !',
    archiveSub:
      'Est-ce que tu te souviens de ces dessins que tu m’avais montrés quand tu étais plus jeune ? Je les ai précieusement gardés toutes ces années parce que ton imagination m’a toujours impressionné. Aujourd’hui tu as 16 ans, mais j’avais envie qu’on retrouve cette magie ensemble — alors j’ai donné vie à ton cahier pour toi. Clique sur tes dessins pour les revoir de près… puis clique PLAY et viens voir si tu peux battre tes propres boss (et ton père en 1v1 !). Je suis fier de toi. — Papa',
    archiveSkip: 'Survole pour agrandir · Clique un dessin pour zoomer en plein écran · Clique PLAY ou ESPACE',
    menuSubtitle: 'Main menu',
    menuHint: 'Bouge sur l’herbe avec WASD / Flèches · Clique le titre pour le renommer · TAB = Mode Rayon-X',
    editTitlePrompt: 'Nomme ton chef-d’œuvre :',
    charSelectTitle: 'Vestiaire — Héros Originaux',
    eventHubTitle: 'HUB EVENT — MODES SPÉCIAUX',
    settingsTitle: 'Paramètres & Extras',
    galleryTitle: 'Galerie Origine',
    galleryDesc: 'Tes dessins originaux faits quand tu étais jeune — chaque bouton, plateforme et héros du jeu vient directement de ces pages.',
    close: 'Fermer',
    save: 'Enregistrer',
    playNow: 'Jouer avec ce héros',
    startChristmas: 'Lancer l’Event de Noël',
    startDuel: 'Lancer le Duel 1v1',
    christmasBadge: 'EVENT LIMITÉ DE NOËL',
    christmasTitle: 'Raid d’Hiver de Noël',
    christmasDesc: 'Neige qui tombe, tuques de Père Noël sur tes 3 héros, faux en canne de bonbon et Boss Rush 2x plus rapide!',
    duelBadge: '2 JOUEURS LOCAL · MÊME CLAVIER OU MANETTES',
    duelTitle: 'Papa vs Simon — Duel 1v1',
    duelDesc: 'Affrontement sur la falaise du sommet! Le premier à 3 KOs remporte le titre des Fêtes.',
    duelControls: 'J1: WASD + F (Attaque) / G (Spécial) / Shift (Dash)  |  J2: Flèches + K (Attaque) / L (Spécial) / Shift-Droit (Dash)',
    difficultyLabel: 'Difficulté',
    difficultySub: 'Cauchemar accélère les boss pour un vrai défi d’ado de 16 ans',
    normal: 'Normal',
    nightmare: 'Cauchemar',
    languageLabel: 'Langue / Language',
    languageSub: 'Basculer l’interface entre Français et English',
    audioLabel: 'Musique Synth & Effets Crayon',
    audioSub: 'Trame sonore et effets générés en direct par Web Audio',
    soundOn: 'Son activé',
    soundOff: 'Muet',
    graphiteLabel: 'Style Crayon Graphite Original',
    graphiteSub: 'Activer le rendu crayon brut sur les héros',
    originGalleryBtn: 'Ouvrir la Galerie Origine',
    replayRevealBtn: 'Revoir la surprise de Noël',
    hudAct1: 'ACTE 1 · LES 10 MARCHES',
    hudAct2: 'ACTE 2 · LE GOUFFRE & RAIL',
    hudAct3: 'ACTE 3 · BOSS RUSH AU SOMMET',
    hudXray: 'TAB: Rayon-X Dessin',
    hudRestart: 'R: Recommencer',
    hudMenu: 'ESC: Menu',
    bossIncoming: 'BOSS EN APPROCHE',
    phase2Alert: 'PHASE 2 · LE CAHIER S’ÉVEILLE!',
    victoryTitle: 'CAHIER CONQUIS!',
    christmasVictoryTitle: 'EVENT NOËL RÉUSSI!',
    duelVictoryTitle: 'CHAMPION DU DUEL!',
    victoryNote: 'Directeur Artistique : Simon (quand tu étais jeune) · Codé par Papa',
    downloadCard: 'Télécharger la Carte Victoire PNG',
    playAgain: 'Rejouer',
    backToMenu: 'Menu Principal',
    defeatTitle: 'DESSIN EFFACÉ!',
    defeatSub: 'Appuie sur R pour recommencer instantanément.',
    heroes: {
      reaper: {
        name: 'Roi Faucheur',
        tagline: 'Gardien du Menu Vide',
        desc: 'Monarque encapuchonné à couronne flottante et faux géante. Frappe fort et traverse les gouffres.',
        moves: [
          'Z / F / Clic : Coup de Faux + Onde Sombre',
          'X / G / Clic-Droit : Ruée Grappin de Faux',
          'Shift : Dash Spectral (invulnérable)',
        ],
      },
      angel: {
        name: 'Ange Solaris',
        tagline: 'Gardien de l’Auréole Brisée',
        desc: 'Héros ailé avec contrôle aérien, vol plané et auréole boomerang.',
        moves: [
          'Z / F / Clic : Lance Radiante & Rayon',
          'X / G / Clic-Droit : Auréole Boomerang',
          'Maintenir Espace / Shift : Vol Plané + Dash',
        ],
      },
      flame: {
        name: 'Pyro-Glitch',
        tagline: 'Né de la Statique du Cahier',
        desc: 'Bolide de feu entouré de pixels flottants qui enchaîne les combos et rafales de braises.',
        moves: [
          'Z / F / Clic : Combo Rapide de Flammes',
          'X / G / Clic-Droit : Salve de Pixels Chercheurs',
          'Shift : Dash Glitch (laisse des étincelles)',
        ],
      },
    },
  },
};
