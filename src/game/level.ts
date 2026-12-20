import type { HeroId, Minion, Platform, WavyRail } from './types';

export interface LevelMeta {
  id: number;
  enName: string;
  frName: string;
  enSub: string;
  frSub: string;
  bossHero: HeroId;
  bossIsShadow: boolean;
  bgTop: string;
  bgBottom: string;
  accent: string;
  goldMs: number;
  silverMs: number;
  hasLava: boolean;
  lavaBaseY: number;
  upsideDown?: boolean;
}

export interface LevelData {
  meta: LevelMeta;
  platforms: Platform[];
  wavyRails: WavyRail[];
  minions: Minion[];
  spawnP1: { x: number; y: number };
  summitTriggerX: number;
  bossSpawn: { x: number; y: number };
  duelSpawnP1: { x: number; y: number };
  duelSpawnP2: { x: number; y: number };
  killY: number;
  worldWidth: number;
  worldHeight: number;
}

export const LEVEL_METAS: LevelMeta[] = [
  {
    id: 0,
    enName: 'Page 1 · The 10 Stairs',
    frName: 'Page 1 · Les 10 Marches',
    enSub: 'Your original sketch — musical stairs, arched cliff & wavy rail',
    frSub: 'Ton dessin original — 10 marches musicales, falaise & rail ondulé',
    bossHero: 'flame',
    bossIsShadow: false,
    bgTop: '#0a0d19',
    bgBottom: '#1f1230',
    accent: '#ff5a1f',
    goldMs: 32000,
    silverMs: 52000,
    hasLava: false,
    lavaBaseY: 900,
  },
  {
    id: 1,
    enName: 'Page 2 · Sky-Rift Isles',
    frName: 'Page 2 · Îles de la Faille',
    enSub: 'Bounce pads, twin lightning rails & high-altitude sky combat',
    frSub: 'Tremplins rebondissants, doubles rails & combat aérien',
    bossHero: 'angel',
    bossIsShadow: false,
    bgTop: '#06182c',
    bgBottom: '#172554',
    accent: '#38bdf8',
    goldMs: 35000,
    silverMs: 56000,
    hasLava: false,
    lavaBaseY: 900,
  },
  {
    id: 2,
    enName: 'Page 3 · Lava Underworld',
    frName: 'Page 3 · Gouffre de Lave',
    enSub: 'Moving platforms, rising pixel lava & the Crowned Reaper',
    frSub: 'Plateformes mobiles, lave montante & le Roi Faucheur',
    bossHero: 'reaper',
    bossIsShadow: false,
    bgTop: '#1a080d',
    bgBottom: '#3b0c18',
    accent: '#a855f7',
    goldMs: 38000,
    silverMs: 60000,
    hasLava: true,
    lavaBaseY: 675,
  },
  {
    id: 3,
    enName: 'Page 4 · Torn-Paper Finale',
    frName: 'Page 4 · Finale du Cahier',
    enSub: 'All mechanics combined — face your own Shadow Mirror!',
    frSub: 'Tous les défis réunis — affronte ton propre Miroir d’Ombre !',
    bossHero: 'reaper',
    bossIsShadow: true,
    bgTop: '#0c051a',
    bgBottom: '#2d0a3d',
    accent: '#ff006e',
    goldMs: 42000,
    silverMs: 66000,
    hasLava: true,
    lavaBaseY: 690,
  },
  {
    id: 4,
    enName: 'Page 5 · Upside-Down Sketch',
    frName: 'Page 5 · Le Dessin à l’Envers',
    enSub: 'Your original level drawing flipped 180° upside down — Stranger Sketch!',
    frSub: 'Ton dessin original retourné à 180° la tête en bas — Monde à l’Envers !',
    bossHero: 'reaper',
    bossIsShadow: true,
    bgTop: '#06151c',
    bgBottom: '#2b0924',
    accent: '#2dd4bf',
    goldMs: 40000,
    silverMs: 62000,
    hasLava: false,
    lavaBaseY: 900,
    upsideDown: true,
  },
];

let nextMinionId = 1;

function makeMinion(
  x: number,
  y: number,
  minX: number,
  maxX: number,
  kind: Minion['kind'],
  color: string,
  hp = 26
): Minion {
  return {
    id: nextMinionId++,
    x,
    y,
    w: 28,
    h: 32,
    vx: kind === 'hopper' ? 115 : 85,
    vy: 0,
    minX,
    maxX,
    hp,
    maxHp: hp,
    hitFlash: 0,
    kind,
    color,
  };
}

export function buildLevel(levelIndex: number, playerHero: HeroId = 'reaper'): LevelData {
  const idx = Math.max(0, Math.min(LEVEL_METAS.length - 1, levelIndex));
  const meta: LevelMeta = {
    ...LEVEL_METAS[idx],
    // On Page 4, the Shadow Mirror mirrors whichever hero Simon picked!
    bossHero: idx === 3 ? playerHero : LEVEL_METAS[idx].bossHero,
  };

  if (idx === 0) return buildPage1(meta);
  if (idx === 1) return buildPage2(meta);
  if (idx === 2) return buildPage3(meta);
  if (idx === 3) return buildPage4(meta);
  return buildPage5(meta);
}

/** Page 1: Faithful translation of Simon's original level sketch */
function buildPage1(meta: LevelMeta): LevelData {
  const platforms: Platform[] = [
    { x: 20, y: 590, w: 170, h: 180, kind: 'cliff' },
  ];

  const startX = 225;
  const startY = 565;
  for (let i = 0; i < 10; i++) {
    const stepW = 54 + i * 3;
    const stepX = startX + i * 82;
    const stepY = startY - i * 26;
    platforms.push({
      x: stepX,
      y: stepY,
      w: stepW,
      h: 740 - stepY,
      kind: 'stair',
      stepIndex: i,
    });
  }

  platforms.push(
    { x: 1070, y: 325, w: 560, h: 360, kind: 'cliff' },
    { x: 1085, y: 165, w: 360, h: 28, kind: 'upper' },
    { x: 1735, y: 365, w: 74, h: 22, kind: 'upper' },
    { x: 1890, y: 315, w: 760, h: 410, kind: 'summit' },
    { x: 2030, y: 190, w: 160, h: 22, kind: 'upper' },
    { x: 2350, y: 190, w: 160, h: 22, kind: 'upper' }
  );

  const minions: Minion[] = [
    makeMinion(1220, 293, 1090, 1580, 'walker', '#ff5a1f', 26),
    makeMinion(1430, 293, 1140, 1600, 'hopper', '#fb923c', 26),
    makeMinion(1180, 133, 1100, 1410, 'walker', '#facc15', 22),
  ];

  return {
    meta,
    platforms,
    wavyRails: [{ startX: 1520, endX: 2140, baseY: 185, amplitude: 34, frequency: 0.015 }],
    minions,
    spawnP1: { x: 85, y: 520 },
    summitTriggerX: 1910,
    bossSpawn: { x: 2470, y: 245 },
    duelSpawnP1: { x: 2020, y: 245 },
    duelSpawnP2: { x: 2510, y: 245 },
    killY: 820,
    worldWidth: 2760,
    worldHeight: 820,
  };
}

/** Page 2: Sky-Rift Isles — Bounce Pads + Twin Wavy Lightning Rails */
function buildPage2(meta: LevelMeta): LevelData {
  const platforms: Platform[] = [
    { x: 20, y: 560, w: 200, h: 180, kind: 'cliff' },
    // First bounce pad launches up to high sky island
    { x: 260, y: 530, w: 86, h: 24, kind: 'bounce' },
    { x: 400, y: 360, w: 240, h: 32, kind: 'upper' },
    // Moving sky island
    { x: 700, y: 320, w: 150, h: 26, kind: 'moving', baseX: 700, baseY: 320, moveX: 0, moveY: 85, moveSpeed: 2.1, movePhase: 0 },
    // Mid-air cliff + bounce pad to upper rail
    { x: 920, y: 390, w: 300, h: 300, kind: 'cliff' },
    { x: 1120, y: 364, w: 84, h: 26, kind: 'bounce' },
    // Twin rail gap with safety cloud
    { x: 1470, y: 350, w: 190, h: 28, kind: 'upper' },
    { x: 1530, y: 324, w: 84, h: 26, kind: 'bounce' },
    // Summit Sky Arena
    { x: 1900, y: 310, w: 760, h: 420, kind: 'summit' },
    { x: 2020, y: 180, w: 150, h: 22, kind: 'upper' },
    { x: 2370, y: 180, w: 150, h: 22, kind: 'upper' },
    { x: 2225, y: 286, w: 84, h: 24, kind: 'bounce' },
  ];

  const minions: Minion[] = [
    makeMinion(460, 328, 410, 610, 'hopper', '#38bdf8', 28),
    makeMinion(980, 358, 935, 1180, 'walker', '#7dd3fc', 30),
    makeMinion(1500, 318, 1480, 1630, 'hopper', '#fde047', 28),
  ];

  return {
    meta,
    platforms,
    wavyRails: [
      { startX: 1190, endX: 1540, baseY: 190, amplitude: 28, frequency: 0.018 },
      { startX: 1610, endX: 2060, baseY: 165, amplitude: 32, frequency: 0.016 },
    ],
    minions,
    spawnP1: { x: 80, y: 490 },
    summitTriggerX: 1920,
    bossSpawn: { x: 2480, y: 235 },
    duelSpawnP1: { x: 2020, y: 235 },
    duelSpawnP2: { x: 2510, y: 235 },
    killY: 820,
    worldWidth: 2760,
    worldHeight: 820,
  };
}

/** Page 3: Lava Underworld — Moving Platforms + Rising Pixel Lava */
function buildPage3(meta: LevelMeta): LevelData {
  const platforms: Platform[] = [
    { x: 20, y: 540, w: 180, h: 200, kind: 'cliff' },
    // Ascending horizontal moving bridges over lava
    { x: 260, y: 480, w: 145, h: 26, kind: 'moving', baseX: 260, baseY: 480, moveX: 70, moveY: 0, moveSpeed: 2.0, movePhase: 0 },
    { x: 520, y: 415, w: 145, h: 26, kind: 'moving', baseX: 520, baseY: 415, moveX: 0, moveY: 65, moveSpeed: 2.2, movePhase: 1.5 },
    { x: 740, y: 375, w: 260, h: 320, kind: 'cliff' },
    { x: 1060, y: 350, w: 140, h: 26, kind: 'moving', baseX: 1060, baseY: 350, moveX: 85, moveY: 0, moveSpeed: 2.4, movePhase: 0.8 },
    { x: 1320, y: 325, w: 230, h: 360, kind: 'cliff' },
    { x: 1455, y: 300, w: 82, h: 25, kind: 'bounce' },
    { x: 1660, y: 340, w: 135, h: 26, kind: 'moving', baseX: 1660, baseY: 340, moveX: 0, moveY: 55, moveSpeed: 2.5, movePhase: 2.2 },
    // Summit Reaper Arena
    { x: 1890, y: 305, w: 760, h: 420, kind: 'summit' },
    { x: 2040, y: 180, w: 155, h: 22, kind: 'upper' },
    { x: 2350, y: 180, w: 155, h: 22, kind: 'upper' },
  ];

  const minions: Minion[] = [
    makeMinion(810, 343, 755, 970, 'walker', '#f43f5e', 34),
    makeMinion(1370, 293, 1335, 1510, 'hopper', '#c084fc', 34),
  ];

  return {
    meta,
    platforms,
    wavyRails: [{ startX: 1500, endX: 2040, baseY: 165, amplitude: 30, frequency: 0.017 }],
    minions,
    spawnP1: { x: 80, y: 470 },
    summitTriggerX: 1910,
    bossSpawn: { x: 2480, y: 235 },
    duelSpawnP1: { x: 2020, y: 235 },
    duelSpawnP2: { x: 2510, y: 235 },
    killY: 820,
    worldWidth: 2760,
    worldHeight: 820,
  };
}

/** Page 4: Torn-Paper Finale — Stairs + Moving + Bounce + Twin Rails + Lava + Shadow Mirror */
function buildPage4(meta: LevelMeta): LevelData {
  const platforms: Platform[] = [
    { x: 20, y: 570, w: 165, h: 180, kind: 'cliff' },
  ];

  // 5 rapid musical stairs
  for (let i = 0; i < 5; i++) {
    platforms.push({
      x: 220 + i * 86,
      y: 530 - i * 34,
      w: 58,
      h: 740 - (530 - i * 34),
      kind: 'stair',
      stepIndex: i,
    });
  }

  platforms.push(
    { x: 660, y: 365, w: 230, h: 330, kind: 'cliff' },
    { x: 800, y: 340, w: 80, h: 25, kind: 'bounce' },
    { x: 960, y: 270, w: 150, h: 26, kind: 'moving', baseX: 960, baseY: 270, moveX: 80, moveY: 0, moveSpeed: 2.5, movePhase: 0 },
    { x: 1220, y: 320, w: 280, h: 360, kind: 'cliff' },
    { x: 1410, y: 295, w: 82, h: 25, kind: 'bounce' },
    { x: 1640, y: 320, w: 140, h: 26, kind: 'moving', baseX: 1640, baseY: 320, moveX: 0, moveY: 70, moveSpeed: 2.6, movePhase: 1.2 },
    // Grand Finale Summit Arena
    { x: 1890, y: 300, w: 780, h: 430, kind: 'summit' },
    { x: 2010, y: 175, w: 155, h: 22, kind: 'upper' },
    { x: 2380, y: 175, w: 155, h: 22, kind: 'upper' },
    { x: 2225, y: 276, w: 84, h: 24, kind: 'bounce' }
  );

  const minions: Minion[] = [
    makeMinion(710, 333, 675, 860, 'hopper', '#ff006e', 38),
    makeMinion(1260, 288, 1235, 1465, 'walker', '#c084fc', 38),
    makeMinion(1360, 288, 1235, 1465, 'hopper', '#fde047', 36),
  ];

  return {
    meta,
    platforms,
    wavyRails: [
      { startX: 860, endX: 1280, baseY: 160, amplitude: 26, frequency: 0.018 },
      { startX: 1500, endX: 2060, baseY: 155, amplitude: 34, frequency: 0.016 },
    ],
    minions,
    spawnP1: { x: 80, y: 500 },
    summitTriggerX: 1910,
    bossSpawn: { x: 2490, y: 230 },
    duelSpawnP1: { x: 2020, y: 230 },
    duelSpawnP2: { x: 2510, y: 230 },
    killY: 820,
    worldWidth: 2780,
    worldHeight: 820,
  };
}

/** Page 5: Simon's original level drawing flipped 180° upside down! */
function buildPage5(meta: LevelMeta): LevelData {
  const platforms: Platform[] = [
    // Right-to-left flipped geometry: start on the inverted high ramp, descend/bounce under inverted stairs!
    { x: 20, y: 330, w: 220, h: 420, kind: 'cliff' },
    { x: 290, y: 420, w: 86, h: 24, kind: 'bounce' },
    // Inverted wavy canyon plateau
    { x: 430, y: 310, w: 460, h: 34, kind: 'upper' },
    { x: 520, y: 520, w: 320, h: 220, kind: 'cliff' },
    // 10 inverted descending/ascending mirrored steps!
  ];

  for (let i = 0; i < 10; i++) {
    const stepX = 920 + i * 82;
    const stepY = 300 + i * 24;
    platforms.push({
      x: stepX,
      y: stepY,
      w: 58,
      h: 26,
      kind: 'stair',
      stepIndex: 9 - i,
    });
  }

  platforms.push(
    // Bounce pad at the bottom of the inverted staircase launches up to the upside-down summit!
    { x: 1755, y: 530, w: 92, h: 26, kind: 'bounce' },
    { x: 1890, y: 315, w: 770, h: 410, kind: 'summit' },
    { x: 2030, y: 185, w: 165, h: 22, kind: 'upper' },
    { x: 2360, y: 185, w: 165, h: 22, kind: 'upper' }
  );

  const minions: Minion[] = [
    makeMinion(560, 488, 535, 810, 'walker', '#2dd4bf', 34),
    makeMinion(490, 278, 445, 850, 'hopper', '#f472b6', 34),
    makeMinion(1200, 340, 1120, 1420, 'hopper', '#2dd4bf', 34),
  ];

  return {
    meta,
    platforms,
    wavyRails: [
      { startX: 220, endX: 900, baseY: 210, amplitude: -32, frequency: 0.016 },
      { startX: 1620, endX: 2080, baseY: 220, amplitude: -28, frequency: 0.017 },
    ],
    minions,
    spawnP1: { x: 80, y: 260 },
    summitTriggerX: 1910,
    bossSpawn: { x: 2480, y: 240 },
    duelSpawnP1: { x: 2020, y: 240 },
    duelSpawnP2: { x: 2510, y: 240 },
    killY: 820,
    worldWidth: 2760,
    worldHeight: 820,
  };
}

export function updateMovingPlatforms(platforms: Platform[], time: number): void {
  for (const p of platforms) {
    if (p.kind !== 'moving' || p.baseX === undefined || p.baseY === undefined) continue;
    const prevX = p.x;
    const prevY = p.y;
    const phase = time * (p.moveSpeed ?? 2) + (p.movePhase ?? 0);
    p.x = p.baseX + Math.sin(phase) * (p.moveX ?? 0);
    p.y = p.baseY + Math.cos(phase) * (p.moveY ?? 0);
    p.dx = p.x - prevX;
    p.dy = p.y - prevY;
  }
}

export function getWavyRailY(rail: WavyRail, x: number, time = 0): number {
  const t = x - rail.startX;
  return rail.baseY + Math.sin(t * rail.frequency + time * 2.4) * rail.amplitude;
}

export function getLavaY(level: LevelData, time: number): number {
  if (!level.meta.hasLava) return 9999;
  // Gently rises & pulses like a dramatic hazard tide without making it unfair
  const rise = Math.min(115, time * 2.6);
  return level.meta.lavaBaseY - rise + Math.sin(time * 2.8) * 14;
}
