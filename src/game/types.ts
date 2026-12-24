export type HeroId = 'reaper' | 'angel' | 'flame';

export type Difficulty = 'normal' | 'nightmare';

export type Language = 'en' | 'fr';

export type MusicTrackId =
  | 'auto'
  | 'sketchbook'
  | 'arcade'
  | 'boss'
  | 'christmas'
  | 'chillwave'
  | 'cyberpunk'
  | 'pirate'
  | 'dungeon'
  | 'funk'
  | 'heroic';

export type GameMode = 'campaign' | 'christmas' | 'duel' | 'boss_rush' | 'coop';

export type SceneId = 'archive_reveal' | 'main_menu' | 'playing';

export type ModalId =
  | null
  | 'character_select'
  | 'level_select'
  | 'event_hub'
  | 'settings'
  | 'gallery'
  | 'title_edit'
  | 'help'
  | 'pause'
  | 'defeat'
  | 'victory';

export interface HeroDef {
  id: HeroId;
  color: string;
  accent: string;
  glow: string;
  maxHp: number;
  speed: number;
  jumpForce: number;
}

export interface Platform {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'stair' | 'cliff' | 'upper' | 'summit' | 'menu_ground' | 'moving' | 'bounce';
  stepIndex?: number;
  // Moving platform motion
  baseX?: number;
  baseY?: number;
  moveX?: number;
  moveY?: number;
  moveSpeed?: number;
  movePhase?: number;
  dx?: number;
  dy?: number;
}

export interface Minion {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  minX: number;
  maxX: number;
  hp: number;
  maxHp: number;
  hitFlash: number;
  kind: 'walker' | 'hopper';
  vy: number;
  color: string;
}

export interface WavyRail {
  startX: number;
  endX: number;
  baseY: number;
  amplitude: number;
  frequency: number;
}

export interface Projectile {
  id: number;
  owner: 'p1' | 'p2' | 'boss';
  hero: HeroId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  life: number;
  maxLife: number;
  kind: 'scythe_wave' | 'halo_boomerang' | 'spear_beam' | 'ember_square';
  returning?: boolean;
  color: string;
}

export interface Fighter {
  slot: 'p1' | 'p2' | 'boss';
  hero: HeroId;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  onGround: boolean;
  coyoteTimer: number;
  jumpBuffer: number;
  jumpsLeft: number;
  gliding: boolean;
  grindingRail: boolean;
  dashTimer: number;
  dashCooldown: number;
  attackTimer: number;
  attackCooldown: number;
  specialCooldown: number;
  invulnTimer: number;
  hitFlash: number;
  crownDroppedTimer: number;
  isShadowMirror?: boolean;
  bossPhase?: 1 | 2;
  aiTimer?: number;
  aiState?: 'chase' | 'windup' | 'attack' | 'recover' | 'leap';
  aiTelegraph?: string;
  animTime: number;
}

export interface ControlState {
  left: boolean;
  right: boolean;
  jump: boolean;
  jumpPressed: boolean;
  attack: boolean;
  attackPressed: boolean;
  special: boolean;
  specialPressed: boolean;
  dash: boolean;
  dashPressed: boolean;
}

export interface SavedData {
  customTitle: string;
  selectedHero: HeroId;
  p2Hero: HeroId;
  difficulty: Difficulty;
  language: Language;
  muted: boolean;
  musicTrack: MusicTrackId;
  bestTimeMs: number | null;
  bestChristmasTimeMs: number | null;
  levelBestTimes: Record<number, number>;
  levelMedals: Record<number, 'bronze' | 'silver' | 'gold'>;
  wins: number;
  christmasWins: number;
  dadWins: number;
  simonWins: number;
  unlockedGraphiteSkin: boolean;
  useGraphiteSkin: boolean;
}

export const HERO_DEFS: Record<HeroId, HeroDef> = {
  reaper: {
    id: 'reaper',
    color: '#9d4edd',
    accent: '#e0aaff',
    glow: 'rgba(157, 78, 221, 0.75)',
    maxHp: 120,
    speed: 335,
    jumpForce: 590,
  },
  angel: {
    id: 'angel',
    color: '#38bdf8',
    accent: '#fde047',
    glow: 'rgba(56, 189, 248, 0.75)',
    maxHp: 105,
    speed: 350,
    jumpForce: 620,
  },
  flame: {
    id: 'flame',
    color: '#ff5a1f',
    accent: '#ffd166',
    glow: 'rgba(255, 90, 31, 0.8)',
    maxHp: 95,
    speed: 405,
    jumpForce: 605,
  },
};
