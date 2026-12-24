import {
  drawBackgroundGrid,
  drawHero,
  drawLevelWorld,
  drawMinion,
  drawProjectile,
  drawWobblyRect,
} from './art';
import { MUSIC_TRACKS, SoundEngine } from './audio';
import {
  computeBossAI,
  createFighter,
  triggerHeroAttacks,
  updateFighterPhysics,
  updateMinions,
  updateProjectiles,
} from './combat';
import { EffectsManager } from './effects';
import { I18N, type Strings } from './i18n';
import { InputManager } from './input';
import {
  buildLevel,
  getLavaY,
  LEVEL_METAS,
  updateMovingPlatforms,
  type LevelData,
} from './level';
import { formatTime, loadSavedData, saveData } from './storage';
import {
  HERO_DEFS,
  type Fighter,
  type GameMode,
  type HeroId,
  type ModalId,
  type MusicTrackId,
  type Platform,
  type Projectile,
  type SavedData,
  type SceneId,
} from './types';

interface MenuHitbox {
  id: 'play' | 'event' | 'title' | 'character' | 'settings' | 'help' | 'music';
  x: number;
  y: number;
  w: number;
  h: number;
}

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private uiLayer: HTMLElement;
  private input: InputManager;
  private sound: SoundEngine;
  private effects: EffectsManager;
  private saved: SavedData;
  private level: LevelData;
  private currentLevelIdx = 0;
  private levelElapsedSec = 0;

  private scene: SceneId = 'archive_reveal';
  private mode: GameMode = 'campaign';
  private activeModal: ModalId = null;

  private viewW = 1280;
  private viewH = 720;
  private renderScale = 1;
  private offsetX = 0;
  private offsetY = 0;
  private fsShown = false;
  private portrait = false;
  /** Safe-area insets in CSS px (notch / home indicator), read from env(). */
  private safe = { t: 0, r: 0, b: 0, l: 0 };
  private time = 0;
  private revealAwakened = false;
  private revealHoveredCard = -1;
  private revealCardZoom: [number, number, number] = [0, 0, 0];
  private revealPlayBox = { x: 0, y: 0, w: 220, h: 56 };
  private revealPlayHover = false;
  private revealCardBoxes: { x: number; y: number; w: number; h: number }[] = [];

  // Main menu live sandbox
  private menuHero: Fighter;
  private menuProjectiles: Projectile[] = [];
  private menuHitboxes: MenuHitbox[] = [];
  private hoverId: MenuHitbox['id'] | null = null;
  private charPreviewCanvases: { hero: HeroId; canvas: HTMLCanvasElement }[] = [];
  private levelPreviewCanvas: HTMLCanvasElement | null = null;
  private levelPreviewIdx = 0;
  private levelPreviewData: LevelData | null = null;

  // Playing state
  private p1!: Fighter;
  private p2: Fighter | null = null;
  private boss: Fighter | null = null;
  private projectiles: Projectile[] = [];
  private camX = 0;
  private camY = 0;
  private runTimeMs = 0;
  private highestStep = -1;
  private bossQueue: { hero: HeroId; isShadow: boolean }[] = [];
  private bossIndex = 0;
  private summitStarted = false;
  private bannerText = '';
  private bannerTimer = 0;
  private defeated = false;
  private victoryWinner = '';
  private duelScores = { p1: 0, p2: 0 };
  private coopRevive = { p1: 0, p2: 0 };

  // Secret Easter Eggs!
  private eggs = {
    rainbow: false,
    bigHead: false,
    moonGravity: false,
    snowEverywhere: false,
    godMode: false,
    found: new Set<string>(),
  };
  private secretBuffer = '';
  private konamiHistory: string[] = [];
  private menuJumpCount = 0;
  private revealSecretToast = 0;
  private revealHeaderHover = false;

  // Scanned 2023 PDF PNGs
  private scans: {
    menu: HTMLImageElement;
    level: HTMLImageElement;
    characters: HTMLImageElement;
  };

  constructor(
    canvas: HTMLCanvasElement,
    uiLayer: HTMLElement,
    touchContainer: HTMLElement | null
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    this.ctx = ctx;
    this.uiLayer = uiLayer;
    this.saved = loadSavedData();
    this.sound = new SoundEngine();
    this.sound.setMuted(this.saved.muted);
    this.sound.setTrack(this.saved.musicTrack);
    this.effects = new EffectsManager();
    this.input = new InputManager(touchContainer);
    this.level = buildLevel(0, this.saved.selectedHero);

    this.menuHero = createFighter('p1', this.saved.selectedHero, 240, 500, 1);

    this.scans = {
      menu: this.loadImg('./assets/scans/menu-2023.png'),
      level: this.loadImg('./assets/scans/level-2023.png'),
      characters: this.loadImg('./assets/scans/characters-2023.png'),
    };

    this.input.bindCanvasMouse(canvas, () => this.scene === 'playing' && !this.activeModal);
    this.bindPointerEvents();
    this.bindEasterEggListener();
    document.getElementById('fs-btn')?.addEventListener('click', () => void this.enterFullscreen());
    document.addEventListener('fullscreenchange', () => {
      this.updateChrome();
    });
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  private loadImg(src: string): HTMLImageElement {
    const img = new Image();
    img.src = src;
    return img;
  }

  private get t(): Strings {
    return I18N[this.saved.language];
  }

  private resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = window.innerWidth;
    const cssH = window.innerHeight;
    this.canvas.width = Math.floor(cssW * dpr);
    this.canvas.height = Math.floor(cssH * dpr);

    // Desktop windows keep the raw 1:1 layout. Phones and tablets render the
    // fixed design scaled: landscape fits the 1280x720 design, portrait keeps a
    // 560-unit wide column (so the sprites and buttons stay big) and lets the
    // height follow the screen.
    const desktop = cssW >= 1000 && cssW / cssH >= 1.35;
    if (desktop) {
      this.renderScale = 1;
      this.offsetX = 0;
      this.offsetY = 0;
      this.viewW = cssW;
      this.viewH = cssH;
    } else if (cssH > cssW) {
      const s = cssW / 480;
      this.renderScale = s;
      this.viewW = 480;
      this.viewH = cssH / s;
      this.offsetX = 0;
      this.offsetY = 0;
    } else {
      const s = Math.min(cssW / 1280, cssH / 720);
      this.renderScale = s;
      this.viewW = 1280;
      this.viewH = 720;
      this.offsetX = (cssW - 1280 * s) / 2;
      this.offsetY = (cssH - 720 * s) / 2;
    }
    this.ctx.setTransform(
      dpr * this.renderScale,
      0,
      0,
      dpr * this.renderScale,
      dpr * this.offsetX,
      dpr * this.offsetY
    );
    this.portrait = this.viewH > this.viewW * 1.15;
    this.measureSafeArea();
    this.updateChrome();
  }

  /** Reads the display-cutout insets (notch / rounded corners) once per resize. */
  private measureSafeArea(): void {
    const probe = document.createElement('div');
    probe.style.cssText =
      'position:fixed;top:0;left:0;width:0;height:0;visibility:hidden;pointer-events:none;' +
      'padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px);';
    document.body.appendChild(probe);
    const cs = getComputedStyle(probe);
    this.safe = {
      t: parseFloat(cs.paddingTop) || 0,
      r: parseFloat(cs.paddingRight) || 0,
      b: parseFloat(cs.paddingBottom) || 0,
      l: parseFloat(cs.paddingLeft) || 0,
    };
    probe.remove();
  }

  /** CSS-pixel pointer coordinates -> design-space coordinates. */
  private toDesign(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left - this.offsetX) / this.renderScale,
      y: (clientY - rect.top - this.offsetY) / this.renderScale,
    };
  }

  private bindEasterEggListener(): void {
    const KONAMI = [
      'ArrowUp',
      'ArrowUp',
      'ArrowDown',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
      'ArrowLeft',
      'ArrowRight',
      'KeyB',
      'KeyA',
    ];

    window.addEventListener('keydown', (e) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      // Track Konami code
      this.konamiHistory.push(e.code);
      if (this.konamiHistory.length > KONAMI.length) {
        this.konamiHistory.shift();
      }
      if (
        this.konamiHistory.length === KONAMI.length &&
        KONAMI.every((code, i) => this.konamiHistory[i] === code)
      ) {
        this.konamiHistory = [];
        this.eggs.godMode = !this.eggs.godMode;
        this.eggs.rainbow = true;
        this.eggs.found.add('konami');
        if (this.scene === 'playing' && this.p1) {
          this.p1.maxHp = this.eggs.godMode ? 999 : HERO_DEFS[this.p1.hero].maxHp;
          this.p1.hp = this.p1.maxHp;
        }
        this.celebrateEasterEgg(
          this.eggs.godMode ? '🎮 KONAMI CODE! 999 HP GOD MODE!' : 'GOD MODE OFF',
          '#fde047'
        );
      }

      // Track typed secret words (SIMON, PAPA, DAD, MOON, NOEL, XMAS)
      if (e.key.length === 1 && /[a-zA-Z]/.test(e.key)) {
        this.secretBuffer = (this.secretBuffer + e.key.toUpperCase()).slice(-10);
        if (this.secretBuffer.endsWith('SIMON')) {
          this.eggs.rainbow = !this.eggs.rainbow;
          this.eggs.found.add('simon');
          this.celebrateEasterEgg(
            this.eggs.rainbow ? '🌈 SIMON OVERDRIVE! RAINBOW MODE!' : 'SIMON OVERDRIVE OFF',
            '#ff4d8d'
          );
        } else if (this.secretBuffer.endsWith('PAPA') || this.secretBuffer.endsWith('DAD')) {
          this.eggs.bigHead = !this.eggs.bigHead;
          this.eggs.found.add('dad');
          this.celebrateEasterEgg(
            this.eggs.bigHead ? '👑 DAD MODE! BIG HEAD ACTIVATED!' : 'BIG HEAD OFF',
            '#38bdf8'
          );
        } else if (this.secretBuffer.endsWith('MOON')) {
          this.eggs.moonGravity = !this.eggs.moonGravity;
          this.eggs.found.add('moon');
          this.celebrateEasterEgg(
            this.eggs.moonGravity ? '🌙 MOON GRAVITY ON!' : 'NORMAL GRAVITY',
            '#a78bfa'
          );
        } else if (this.secretBuffer.endsWith('NOEL') || this.secretBuffer.endsWith('XMAS')) {
          this.eggs.snowEverywhere = !this.eggs.snowEverywhere;
          this.eggs.found.add('noel');
          this.celebrateEasterEgg(
            this.eggs.snowEverywhere ? '❄️ SECRET SNOW & SANTA HATS ON!' : 'SNOW OFF',
            '#f8fafc'
          );
        }
      }
    });
  }

  private celebrateEasterEgg(banner: string, color: string): void {
    this.sound.unlock();
    this.sound.playVictory(false);
    this.effects.flash(color, 0.45);
    this.effects.shake(10, 0.25);
    const cx = this.scene === 'playing' && this.p1 ? this.p1.x + 17 : this.viewW / 2;
    const cy = this.scene === 'playing' && this.p1 ? this.p1.y : this.viewH / 2;
    this.effects.burst(cx, cy, color, 28, 340, 'square');
    this.effects.burst(cx, cy, '#fde047', 20, 280, 'circle');
    this.showBanner(banner, 2.6);
  }

  private bindPointerEvents(): void {
    this.canvas.addEventListener('mousemove', (e) => {
      const { x: mx, y: my } = this.toDesign(e.clientX, e.clientY);

      if (this.scene === 'archive_reveal') {
        if (this.activeModal) return;
        const pb = this.revealPlayBox;
        this.revealPlayHover = mx >= pb.x && mx <= pb.x + pb.w && my >= pb.y && my <= pb.y + pb.h;
        const wasHeaderHover = this.revealHeaderHover;
        this.revealHeaderHover =
          my >= 12 && my <= Math.max(210, this.viewH * 0.32) && Math.abs(mx - this.viewW / 2) <= Math.min(390, this.viewW * 0.45);
        if (this.revealHeaderHover && !wasHeaderHover) {
          this.revealSecretToast = 0.5;
          this.eggs.found.add('reveal_hint');
        }
        let found = -1;
        if (!this.revealPlayHover) {
          // Check currently zoomed card first so hover stays stable while zoomed
          const order = [0, 1, 2].sort((a, b) => this.revealCardZoom[b] - this.revealCardZoom[a]);
          for (const idx of order) {
            const b = this.revealCardBoxes[idx];
            if (b && mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) {
              found = idx;
              break;
            }
          }
        }
        this.revealHoveredCard = found;
        this.canvas.style.cursor = this.revealPlayHover ? 'pointer' : found >= 0 ? 'zoom-in' : 'default';
        return;
      }

      if (this.scene !== 'main_menu' || this.activeModal) {
        this.hoverId = null;
        this.canvas.style.cursor = 'default';
        return;
      }
      const hit = this.menuHitboxes.find(
        (b) => mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h
      );
      this.hoverId = hit ? hit.id : null;
      this.canvas.style.cursor = hit ? 'pointer' : 'default';
    });

    this.canvas.addEventListener('click', (e) => {
      this.sound.unlock();
      const { x: mx, y: my } = this.toDesign(e.clientX, e.clientY);

      if (this.scene === 'archive_reveal') {
        if (this.activeModal) return;
        const pb = this.revealPlayBox;
        if (mx >= pb.x && mx <= pb.x + pb.w && my >= pb.y && my <= pb.y + pb.h) {
          this.triggerRevealTransition();
          return;
        }
        // Secret click on the top badge reveals a cheeky Dad Easter-egg hint for 0.5 seconds!
        if (my < Math.max(55, this.viewH * 0.1) && Math.abs(mx - this.viewW / 2) < 180) {
          this.revealSecretToast = 0.5;
          this.eggs.found.add('reveal_hint');
          this.sound.playPencilClick();
          return;
        }
        // Left-clicking a drawing opens the full-screen Pan & Zoom Lightbox!
        if (this.revealHoveredCard >= 0) {
          this.sound.playPencilClick();
          this.openLightbox(this.revealHoveredCard);
        }
        return;
      }
      if (this.scene !== 'main_menu' || this.activeModal) return;

      const hit = this.menuHitboxes.find(
        (b) => mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h
      );
      if (!hit) return;

      this.sound.playPencilClick();
      if (hit.id === 'play') {
        this.openModal('level_select');
      } else if (hit.id === 'event') {
        this.openModal('event_hub');
      } else if (hit.id === 'character') {
        this.openModal('character_select');
      } else if (hit.id === 'settings') {
        this.openModal('settings');
      } else if (hit.id === 'help') {
        this.openModal('help');
      } else if (hit.id === 'music') {
        this.cycleMusicTrack();
      } else if (hit.id === 'title') {
        this.openModal('title_edit');
      }
    });
  }

  private triggerRevealTransition(): void {
    if (this.revealAwakened) return;
    this.revealAwakened = true;
    this.sound.playRevealTear();
    this.effects.flash('#ffffff', 0.85);
    this.effects.shake(14, 0.35);
    this.effects.burst(this.viewW / 2, this.viewH / 2, '#ff4d8d', 28, 420, 'square');
    this.effects.burst(this.viewW / 2, this.viewH / 2, '#38bdf8', 24, 360, 'square');
    this.effects.burst(this.viewW / 2, this.viewH / 2, '#fde047', 20, 320, 'circle');
    this.scene = 'main_menu';
    this.menuHero = createFighter('p1', this.saved.selectedHero, this.viewW * 0.25, this.viewH - 150, 1);
    this.sound.startMusic('menu');
  }

  private startRun(mode: GameMode, levelIdx = this.currentLevelIdx): void {
    this.closeModal();
    this.mode = mode;
    this.currentLevelIdx = levelIdx;
    this.level = buildLevel(mode === 'boss_rush' || mode === 'duel' ? 0 : levelIdx, this.saved.selectedHero);
    this.scene = 'playing';
    this.effects.reset();
    this.projectiles = [];
    this.runTimeMs = 0;
    this.levelElapsedSec = 0;
    this.highestStep = -1;
    this.summitStarted = false;
    this.boss = null;
    this.p2 = null;
    this.defeated = false;
    this.victoryWinner = '';
    this.coopRevive = { p1: 0, p2: 0 };
    this.bannerTimer = 0;
    this.input.setTouchVisible(true);

    if (mode === 'duel') {
      this.duelScores = { p1: 0, p2: 0 };
      this.spawnDuelRound();
      this.sound.startMusic('action');
      this.showBanner('DAD vs SIMON · FIGHT!', 2.2);
    } else if (mode === 'boss_rush') {
      // Instant Summit Boss Rush (all 3 heroes + Shadow Mirror!)
      this.p1 = createFighter('p1', this.saved.selectedHero, 1980, 220, 1);
      const others = (['reaper', 'angel', 'flame'] as HeroId[]).filter(
        (h) => h !== this.saved.selectedHero
      );
      this.bossQueue = [
        { hero: others[0], isShadow: false },
        { hero: others[1], isShadow: false },
        { hero: this.saved.selectedHero, isShadow: true },
      ];
      this.bossIndex = 0;
      this.summitStarted = true;
      this.camX = 1860;
      this.sound.startMusic('action');
      this.spawnNextBoss();
    } else {
      this.p1 = createFighter('p1', this.saved.selectedHero, this.level.spawnP1.x, this.level.spawnP1.y, 1);
      if (mode === 'coop') {
        const p2Hero: HeroId =
          this.saved.p2Hero !== this.saved.selectedHero
            ? this.saved.p2Hero
            : this.saved.selectedHero === 'flame'
              ? 'angel'
              : 'flame';
        this.p2 = createFighter('p2', p2Hero, this.level.spawnP1.x - 42, this.level.spawnP1.y, 1);
      }
      this.bossQueue = [
        { hero: this.level.meta.bossHero, isShadow: this.level.meta.bossIsShadow },
      ];
      this.bossIndex = 0;
      this.camX = 0;
      this.sound.startMusic(mode === 'christmas' ? 'christmas' : 'action');
      const pageName =
        this.saved.language === 'fr' ? this.level.meta.frName : this.level.meta.enName;
      this.showBanner(
        mode === 'christmas'
          ? this.t.christmasTitle.toUpperCase()
          : mode === 'coop'
            ? `CO-OP · ${pageName.toUpperCase()}`
            : pageName.toUpperCase(),
        2.2
      );
    }
    this.renderHudHelpButton();
  }

  private spawnDuelRound(): void {
    this.projectiles = [];
    this.p1 = createFighter('p1', this.saved.selectedHero, this.level.duelSpawnP1.x, this.level.duelSpawnP1.y, 1, { maxHp: 110 });
    this.p2 = createFighter('p2', this.saved.p2Hero, this.level.duelSpawnP2.x, this.level.duelSpawnP2.y, -1, { maxHp: 110 });
    this.camX = 1860;
  }

  private spawnNextBoss(): void {
    const entry = this.bossQueue[this.bossIndex];
    if (!entry) {
      this.handleVictory();
      return;
    }
    const baseHp = this.saved.difficulty === 'nightmare' ? 160 : 115;
    const coopMult = this.mode === 'coop' ? 1.55 : 1;
    const hp = Math.round((entry.isShadow ? baseHp * 1.25 : baseHp) * coopMult);
    this.boss = createFighter(
      'boss',
      entry.hero,
      this.level.bossSpawn.x,
      this.level.bossSpawn.y,
      -1,
      { maxHp: hp, isShadowMirror: entry.isShadow }
    );
    this.sound.playBossAlert();
    this.effects.shake(8, 0.25);
    const label = entry.isShadow
      ? `SHADOW ${this.t.heroes[entry.hero].name.toUpperCase()}`
      : this.t.heroes[entry.hero].name.toUpperCase();
    this.showBanner(`${this.t.bossIncoming} ${this.bossIndex + 1}/3: ${label}`, 2.4);
  }

  private handleVictory(): void {
    this.sound.playVictory(this.mode === 'christmas');
    this.effects.flash('#fde047', 0.6);
    this.effects.burst(this.p1.x, this.p1.y, '#fde047', 35, 360, 'square');
    this.input.setTouchVisible(false);

    if (this.mode === 'campaign') {
      this.saved.wins += 1;
      this.saved.unlockedGraphiteSkin = true;
      const lid = this.currentLevelIdx;
      const prevBest = this.saved.levelBestTimes[lid];
      if (prevBest === undefined || this.runTimeMs < prevBest) {
        this.saved.levelBestTimes[lid] = Math.round(this.runTimeMs);
      }
      const medal: 'bronze' | 'silver' | 'gold' =
        this.runTimeMs <= this.level.meta.goldMs
          ? 'gold'
          : this.runTimeMs <= this.level.meta.silverMs
            ? 'silver'
            : 'bronze';
      const rankOrder = { bronze: 1, silver: 2, gold: 3 };
      const prevMedal = this.saved.levelMedals[lid];
      if (!prevMedal || rankOrder[medal] > rankOrder[prevMedal]) {
        this.saved.levelMedals[lid] = medal;
      }
      if (this.saved.bestTimeMs === null || this.runTimeMs < this.saved.bestTimeMs) {
        this.saved.bestTimeMs = Math.round(this.runTimeMs);
      }
    } else if (this.mode === 'christmas') {
      this.saved.christmasWins += 1;
      if (this.saved.bestChristmasTimeMs === null || this.runTimeMs < this.saved.bestChristmasTimeMs) {
        this.saved.bestChristmasTimeMs = Math.round(this.runTimeMs);
      }
    }
    saveData(this.saved);
    this.openModal('victory');
  }

  private showBanner(text: string, duration = 2.0): void {
    this.bannerText = text;
    this.bannerTimer = duration;
  }

  // ==================== LOOP ====================

  start(): void {
    let last = performance.now();
    const tick = (now: number) => {
      const rawDt = Math.min(0.05, (now - last) / 1000);
      last = now;
      this.update(rawDt);
      this.render();
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  private update(rawDt: number): void {
    this.time += rawDt;

    if (this.effects.hitstopTimer > 0) {
      this.effects.hitstopTimer = Math.max(0, this.effects.hitstopTimer - rawDt);
      this.effects.update(rawDt * 0.25);
      return;
    }

    const dt = this.effects.slowMoTimer > 0 ? rawDt * 0.4 : rawDt;
    this.effects.update(dt);
    if (this.bannerTimer > 0) this.bannerTimer = Math.max(0, this.bannerTimer - rawDt);

    const hasP2 = (this.mode === 'duel' || this.mode === 'coop') && this.scene === 'playing';
    const { p1: c1, p2: c2 } = this.input.sample(hasP2);

    if (this.scene === 'archive_reveal') {
      if (this.revealSecretToast > 0) this.revealSecretToast = Math.max(0, this.revealSecretToast - rawDt);
      if (this.activeModal) {
        if (this.input.escapePressed) {
          this.closeModal();
        }
        return;
      }
      for (let i = 0; i < 3; i++) {
        const target = this.revealHoveredCard === i ? 1 : 0;
        this.revealCardZoom[i] += (target - this.revealCardZoom[i]) * Math.min(1, rawDt * 12);
      }
      if (this.input.spacePressed) {
        this.triggerRevealTransition();
      }
      return;
    }

    if (this.activeModal) {
      // The defeat card needs an explicit choice (it replaced the old "press R").
      if (this.activeModal === 'defeat') return;
      if (this.activeModal === 'character_select') {
        this.renderCharPreviewCanvases();
      } else if (this.activeModal === 'level_select') {
        this.renderLevelPreviewCanvas();
      }
      if (this.input.escapePressed || (this.activeModal === 'help' && this.input.helpPressed)) {
        this.closeModal();
      }
      return;
    }

    if (this.input.helpPressed) {
      this.openModal('help');
      return;
    }
    if (this.input.musicNextPressed) {
      this.cycleMusicTrack();
    }

    if (this.scene === 'main_menu') {
      const groundY = this.viewH - 72;
      const menuGround: Platform[] = [
        { x: -100, y: groundY, w: this.viewW + 200, h: 120, kind: 'menu_ground' },
      ];
      if (c1.jumpPressed) {
        this.menuJumpCount += 1;
        if (this.menuJumpCount === 5 && !this.eggs.found.has('menu_jump')) {
          this.eggs.found.add('menu_jump');
          this.celebrateEasterEgg(
            this.saved.language === 'fr'
              ? '✨ SECRET DU MENU TROUVÉ !'
              : '✨ MENU GRASS SECRET FOUND!',
            '#4ade80'
          );
        }
      }
      if (this.eggs.snowEverywhere) {
        this.effects.spawnSnow(0, this.viewW, 0);
      }
      updateFighterPhysics(
        this.menuHero,
        c1,
        menuGround,
        null,
        dt,
        this.time,
        this.sound,
        this.effects,
        undefined,
        this.eggs.moonGravity ? 0.48 : 1
      );
      this.menuHero.x = Math.max(16, Math.min(this.viewW - this.menuHero.w - 16, this.menuHero.x));
      triggerHeroAttacks(this.menuHero, c1, null, this.menuProjectiles, this.sound, this.effects);
      updateProjectiles(this.menuProjectiles, [], dt, this.sound, this.effects);
      return;
    }

    // === PLAYING SCENE ===
    if (this.input.escapePressed) {
      // Pause instead of dumping the player straight back to the title screen.
      this.openModal('pause');
      return;
    }
    if (this.input.restartPressed) {
      this.startRun(this.mode);
      return;
    }

    if (this.defeated) return;

    this.runTimeMs += rawDt * 1000;
    this.levelElapsedSec += dt;
    updateMovingPlatforms(this.level.platforms, this.levelElapsedSec);
    const isChristmas = this.mode === 'christmas' || this.eggs.snowEverywhere;
    if (isChristmas) {
      this.effects.spawnSnow(this.camX - 100, this.viewW + 200, this.camY);
    }
    const gravMult = this.eggs.moonGravity ? 0.48 : 1;

    if (this.mode === 'duel' && this.p2) {
      updateFighterPhysics(this.p1, c1, this.level.platforms, this.level, dt, this.time, this.sound, this.effects);
      updateFighterPhysics(this.p2, c2, this.level.platforms, this.level, dt, this.time, this.sound, this.effects);
      triggerHeroAttacks(this.p1, c1, this.p2, this.projectiles, this.sound, this.effects);
      triggerHeroAttacks(this.p2, c2, this.p1, this.projectiles, this.sound, this.effects);
      updateProjectiles(this.projectiles, [this.p1, this.p2], dt, this.sound, this.effects);

      // Keep camera centered on summit arena
      const targetCamX = 1860 + (this.p1.x + this.p2.x - 4500) * 0.12;
      this.camX += (targetCamX - this.camX) * Math.min(1, 6 * dt);

      // Check KO / Ring-out
      const p1Dead = this.p1.hp <= 0 || this.p1.y > this.level.killY;
      const p2Dead = this.p2.hp <= 0 || this.p2.y > this.level.killY;
      if (p1Dead || p2Dead) {
        if (p2Dead) this.duelScores.p1 += 1;
        else this.duelScores.p2 += 1;
        this.effects.shake(12, 0.3);
        this.effects.flash('#ff4d8d', 0.45);
        this.effects.spawnPopup(
          (this.p1.x + this.p2.x) / 2,
          220,
          p2Dead ? 'P1 KO!' : 'P2 KO!',
          '#fde047',
          1.6
        );
        if (this.duelScores.p1 >= 3 || this.duelScores.p2 >= 3) {
          this.victoryWinner = this.duelScores.p1 >= 3 ? 'PLAYER 1 (SIMON)' : 'PLAYER 2 (DAD)';
          if (this.duelScores.p1 >= 3) this.saved.simonWins += 1;
          else this.saved.dadWins += 1;
          this.handleVictory();
        } else {
          this.spawnDuelRound();
        }
      }
      return;
    }

    // === CAMPAIGN / CHRISTMAS / CO-OP RUN ===
    const isCoop = this.mode === 'coop' && this.p2 !== null;
    const onStep = (stepIdx: number, px: number, py: number) => {
      if (stepIdx > this.highestStep) {
        this.highestStep = stepIdx;
        this.sound.playStepNote(stepIdx);
        this.effects.spawnPopup(px + 16, py - 12, `${stepIdx + 1}/10`, '#38bdf8', 0.85);
      }
    };

    if (this.p1.hp > 0) {
      updateFighterPhysics(
        this.p1,
        c1,
        this.level.platforms,
        this.level,
        dt,
        this.time,
        this.sound,
        this.effects,
        (s) => onStep(s, this.p1.x, this.p1.y),
        gravMult
      );
    }

    if (isCoop && this.p2 && this.p2.hp > 0) {
      updateFighterPhysics(
        this.p2,
        c2,
        this.level.platforms,
        this.level,
        dt,
        this.time,
        this.sound,
        this.effects,
        (s) => onStep(s, this.p2!.x, this.p2!.y),
        gravMult
      );
    }

    // Chasm slow-mo style moment when airborne over the gap
    if (
      !this.p1.onGround &&
      this.p1.x > 1640 &&
      this.p1.x < 1880 &&
      c1.attackPressed &&
      this.effects.slowMoTimer <= 0
    ) {
      this.effects.slowMo(0.28);
    }

    // Fall into chasm OR touch Rising Pixel Lava
    const lavaY = getLavaY(this.level, this.levelElapsedSec);
    const checkHazard = (f: Fighter) => {
      if (f.hp <= 0) return;
      if (f.y > this.level.killY || (this.level.meta.hasLava && f.y + f.h > lavaY + 8)) {
        f.hp = Math.max(0, f.hp - 25);
        if (f.hp <= 0) return;
        f.x = this.summitStarted ? 1960 : this.highestStep >= 5 ? 1120 : this.level.spawnP1.x;
        f.y = this.summitStarted ? 220 : this.highestStep >= 5 ? 250 : this.level.spawnP1.y;
        f.vx = 0;
        f.vy = 0;
        f.invulnTimer = 1.0;
        this.effects.shake(8, 0.2);
        if (this.level.meta.hasLava) {
          this.effects.spawnPopup(f.x + 16, f.y, 'LAVA!', '#ff5a1f', 1.2);
        }
      }
    };
    checkHazard(this.p1);
    if (isCoop && this.p2) checkHazard(this.p2);

    // Co-Op teammate auto-revive (if one is still standing!) & offscreen catch-up
    if (isCoop && this.p2) {
      if (this.p1.hp <= 0 && this.p2.hp > 0) {
        this.coopRevive.p1 += dt;
        if (this.coopRevive.p1 >= 2.5) {
          this.coopRevive.p1 = 0;
          this.p1.hp = Math.round(this.p1.maxHp * 0.65);
          this.p1.x = this.p2.x - 24;
          this.p1.y = this.p2.y - 30;
          this.p1.vx = 0;
          this.p1.vy = 0;
          this.p1.invulnTimer = 1.4;
          this.effects.spawnPopup(this.p1.x + 16, this.p1.y - 12, 'REVIVED!', '#4ade80', 1.2);
        }
      } else if (this.p2.hp <= 0 && this.p1.hp > 0) {
        this.coopRevive.p2 += dt;
        if (this.coopRevive.p2 >= 2.5) {
          this.coopRevive.p2 = 0;
          this.p2.hp = Math.round(this.p2.maxHp * 0.65);
          this.p2.x = this.p1.x - 24;
          this.p2.y = this.p1.y - 30;
          this.p2.vx = 0;
          this.p2.vy = 0;
          this.p2.invulnTimer = 1.4;
          this.effects.spawnPopup(this.p2.x + 16, this.p2.y - 12, 'REVIVED!', '#4ade80', 1.2);
        }
      }
      // Gentle catch-up warp if a teammate falls way behind off-screen
      if (this.p1.hp > 0 && this.p2.hp > 0 && Math.abs(this.p1.x - this.p2.x) > Math.max(900, this.viewW * 0.85)) {
        const leader = this.p1.x > this.p2.x ? this.p1 : this.p2;
        const trailer = leader === this.p1 ? this.p2 : this.p1;
        trailer.x = leader.x - 36;
        trailer.y = leader.y - 24;
        trailer.vx = 0;
        trailer.vy = 0;
      }
    }

    // Update patrolling Doodle Minions
    if (this.level.minions.length > 0) {
      if (this.p1.hp > 0) updateMinions(this.level.minions, this.p1, dt, this.sound, this.effects);
      if (isCoop && this.p2 && this.p2.hp > 0) {
        updateMinions(this.level.minions, this.p2, dt, this.sound, this.effects);
      }
    }

    // Trigger Summit Boss Rush (either teammate reaching the summit triggers it!)
    const maxPlayerX = isCoop && this.p2 ? Math.max(this.p1.x, this.p2.x) : this.p1.x;
    if (!this.summitStarted && maxPlayerX >= this.level.summitTriggerX) {
      this.summitStarted = true;
      this.spawnNextBoss();
    }

    // Player attacks
    if (this.p1.hp > 0) {
      triggerHeroAttacks(this.p1, c1, this.boss, this.projectiles, this.sound, this.effects);
    }
    if (isCoop && this.p2 && this.p2.hp > 0) {
      triggerHeroAttacks(this.p2, c2, this.boss, this.projectiles, this.sound, this.effects);
    }

    // Boss AI & attacks (targets closest living player in Co-Op!)
    const fighters: Fighter[] = [];
    if (this.p1.hp > 0) fighters.push(this.p1);
    if (isCoop && this.p2 && this.p2.hp > 0) fighters.push(this.p2);

    if (this.boss && this.boss.hp > 0) {
      fighters.push(this.boss);
      let bossTarget = this.p1;
      if (isCoop && this.p2) {
        if (this.p1.hp <= 0) bossTarget = this.p2;
        else if (
          this.p2.hp > 0 &&
          Math.abs(this.p2.x - this.boss.x) < Math.abs(this.p1.x - this.boss.x)
        ) {
          bossTarget = this.p2;
        }
      }
      const bossCtrl = computeBossAI(
        this.boss,
        bossTarget,
        dt,
        this.saved.difficulty,
        isChristmas
      );
      updateFighterPhysics(
        this.boss,
        bossCtrl,
        this.level.platforms,
        this.level,
        dt,
        this.time,
        this.sound,
        this.effects
      );
      const bossDmgMult = this.saved.difficulty === 'nightmare' ? 1.15 : 0.72;
      triggerHeroAttacks(this.boss, bossCtrl, bossTarget, this.projectiles, this.sound, this.effects, bossDmgMult);

      // Phase 2 surge on final Shadow Mirror boss!
      if (
        this.boss.isShadowMirror &&
        this.boss.bossPhase === 1 &&
        this.boss.hp <= this.boss.maxHp * 0.5
      ) {
        this.boss.bossPhase = 2;
        this.sound.playBossAlert();
        this.effects.flash('#ff006e', 0.55);
        this.effects.shake(14, 0.35);
        this.showBanner(this.t.phase2Alert, 2.5);
      }
    } else if (this.boss && this.boss.hp <= 0) {
      this.effects.burst(this.boss.x + 17, this.boss.y + 28, '#fde047', 26, 320, 'square');
      this.effects.shake(11, 0.28);
      this.p1.hp = Math.min(this.p1.maxHp, this.p1.hp + 35);
      if (isCoop && this.p2) {
        this.p2.hp = Math.min(this.p2.maxHp, Math.max(35, this.p2.hp + 35));
      }
      this.bossIndex += 1;
      this.boss = null;
      this.spawnNextBoss();
    }

    updateProjectiles(this.projectiles, fighters, dt, this.sound, this.effects, this.level.minions, isCoop);

    const teamDown = isCoop && this.p2 ? this.p1.hp <= 0 && this.p2.hp <= 0 : this.p1.hp <= 0;
    if (teamDown && !this.defeated) {
      this.defeated = true;
      this.sound.playHit(true);
      // No R key on a phone: give touch players a real retry button.
      if (this.input.touchActive) this.openModal('defeat');
    }

    // Smooth camera follow
    const focusX =
      isCoop && this.p2 && this.p2.hp > 0 && this.p1.hp > 0
        ? (this.p1.x + this.p2.x) * 0.5
        : isCoop && this.p2 && this.p1.hp <= 0
          ? this.p2.x
          : this.p1.x;
    const desiredCamX = this.summitStarted
      ? Math.max(1820, Math.min(this.level.worldWidth - this.viewW, focusX - this.viewW * 0.38))
      : Math.max(0, Math.min(this.level.worldWidth - this.viewW, focusX - this.viewW * 0.35));
    this.camX += (desiredCamX - this.camX) * Math.min(1, 7.5 * dt);
    if (this.portrait) {
      // Keep the whole level in the tall column, with room for the pads below.
      this.camY = Math.min(0, -(this.viewH - this.level.worldHeight) * 0.22);
    } else {
      this.camY = Math.max(-80, Math.min(60, (this.p1.y - 340) * 0.18));
    }
  }

  private returnToMenu(): void {
    this.closeModal();
    this.scene = 'main_menu';
    this.input.setTouchVisible(false);
    this.menuHero = createFighter('p1', this.saved.selectedHero, this.viewW * 0.25, this.viewH - 150, 1);
    this.sound.startMusic('menu');
  }

  // ==================== RENDERING ====================

  private render(): void {
    const ctx = this.ctx;
    const w = this.viewW;
    const h = this.viewH;
    const shake = this.effects.getShakeOffset();

    ctx.save();
    ctx.translate(shake.x, shake.y);

    if (this.scene === 'archive_reveal') {
      this.renderArchiveReveal(ctx, w, h);
    } else if (this.scene === 'main_menu') {
      this.renderMainMenu(ctx, w, h);
    } else {
      this.renderGameplay(ctx, w, h);
    }

    this.effects.renderScreenFlash(ctx, w, h);
    ctx.restore();
    this.updateChrome();
  }

  /** True when the fixed 1280x720 design is being shown small (phone / tablet). */
  private get phoneLayout(): boolean {
    return this.input.touchActive && (this.renderScale < 0.85 || this.portrait);
  }

  /** Largest font size (<= start) that fits `text` inside maxW on the current ctx. */
  private fitFontSize(
    ctx: CanvasRenderingContext2D,
    text: string,
    weight: string,
    start: number,
    maxW: number,
    family = 'system-ui, sans-serif'
  ): number {
    let size = start;
    ctx.font = `${weight} ${size}px ${family}`;
    while (size > 11 && ctx.measureText(text).width > maxW) {
      size -= 1;
      ctx.font = `${weight} ${size}px ${family}`;
    }
    return size;
  }

  /**
   * DOM chrome that depends on the scene: the fullscreen pill hides the
   * browser URL bar on phones, and it gives way to the in-game HUD buttons.
   */
  private updateChrome(): void {
    const show = this.input.touchActive && !document.fullscreenElement && this.scene !== 'playing';
    if (this.fsShown === show) return;
    const btn = document.getElementById('fs-btn');
    if (btn) btn.classList.toggle('visible', show);
    this.fsShown = show;
  }

  private async enterFullscreen(): Promise<void> {
    try {
      const el = document.documentElement as HTMLElement & { requestFullscreen?: (o?: FullscreenOptions) => Promise<void> };
      await el.requestFullscreen?.({ navigationUI: 'hide' });
    } catch {
      /* browser refused the gesture: the game still plays windowed */
    }
    try {
      const orientation = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
      await orientation?.lock?.('landscape');
    } catch {
      /* orientation lock is Android-only; iPhone keeps its own rotation */
    }
    this.updateChrome();
  }

  private renderArchiveReveal(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    // Warm nostalgic paper backdrop
    const grad = ctx.createRadialGradient(w / 2, h / 2, 60, w / 2, h / 2, Math.max(w, h) * 0.7);
    grad.addColorStop(0, '#fdfbf4');
    grad.addColorStop(1, '#e2dac7');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle notebook lines
    ctx.strokeStyle = 'rgba(59, 130, 246, 0.14)';
    ctx.lineWidth = 1;
    for (let y = 40; y < h; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    const isFr = this.saved.language === 'fr';
    const ph = this.phoneLayout;
    const pt = this.portrait;

    // Copy header + wrapped heartfelt letter from Dad (measured first so the
    // photo fan below can be sized from the free space left on the page)
    ctx.textAlign = 'center';
    ctx.fillStyle = this.revealHeaderHover ? '#7c5cff' : '#dc2626';
    const badgeText = this.revealHeaderHover ? `✦ ${this.t.archiveBadge} ✦` : this.t.archiveBadge;
    const badgeSize = pt ? this.fitFontSize(ctx, badgeText, '800', 17, w - 40) : ph ? 16 : 12;
    ctx.font = `800 ${badgeSize}px system-ui, sans-serif`;
    ctx.fillText(badgeText, w / 2, pt ? 68 : ph ? 42 : Math.max(32, h * 0.065));

    ctx.fillStyle = '#0f172a';
    const headSize = pt
      ? this.fitFontSize(ctx, this.t.archiveHeadline, '900', 50, w - 36)
      : ph
        ? this.fitFontSize(ctx, this.t.archiveHeadline, '900', 54, w - 36)
        : Math.min(40, Math.max(26, w * 0.036));
    ctx.font = `900 ${headSize}px system-ui, sans-serif`;
    ctx.fillText(this.t.archiveHeadline, w / 2, pt ? 120 : ph ? 96 : Math.max(70, h * 0.125));

    // PLAY button first: the letter typography and the photo fan are laid out
    // in the space left above it so neither can ever cover it on phones.
    const pbW = pt ? 340 : ph ? 320 : 210;
    const pbH = pt ? 96 : ph ? 80 : 54;
    this.revealPlayBox = { x: w / 2 - pbW / 2, y: pt ? h - 152 : ph ? h - 124 : h - 104, w: pbW, h: pbH };
    const pb = this.revealPlayBox;

    const subMaxW = pt ? Math.min(516, w - 40) : ph ? Math.min(1150, w - 60) : Math.min(760, w - 56);
    const subStartY = pt ? 152 : ph ? 130 : Math.max(98, h * 0.165);
    let subFont = pt ? 22 : ph ? 22 : 15;
    let subLine = pt ? 32 : ph ? 31 : 21;
    if (pt) {
      // Shrink the letter a notch on short phones so the fan keeps a playable
      // size instead of collapsing to postage stamps.
      for (const [fs, lh] of [[22, 32], [21, 30], [20, 28], [19, 27], [18, 26], [17, 25]]) {
        ctx.font = `italic 600 ${fs}px Georgia, "Times New Roman", serif`;
        const lines = this.wrapLines(ctx, this.t.archiveSub, subMaxW);
        const endY = subStartY + Math.max(0, lines.length - 1) * lh;
        const avail = Math.max(130, pb.y - 12 - (endY + 16));
        subFont = fs;
        subLine = lh;
        if ((avail - 86) / 0.88 >= 225) break;
      }
    }
    ctx.fillStyle = '#1e293b';
    ctx.font = `italic 600 ${subFont}px Georgia, "Times New Roman", serif`;
    const subEndY = this.drawWrappedText(ctx, this.t.archiveSub, w / 2, subStartY, subMaxW, subLine);

    // Fanned scans with smooth hover-to-zoom!
    const cardCyFixed = ph ? h * 0.585 : h * 0.6;
    const capW = pt ? Math.min(380, w * 0.62) : ph ? Math.min(320, w * 0.3) : Math.min(245, w * 0.27);
    // On phones the fan lives between the last letter line and the PLAY pill:
    // size it from that gap (card frame + caption + lean need ~86 units).
    let baseW = capW;
    let cardCy = cardCyFixed;
    if (pt || ph) {
      const zoneTop = subEndY + (pt ? 16 : 8);
      const zoneBottom = pb.y - (pt ? 12 : 8);
      const avail = Math.max(130, zoneBottom - zoneTop);
      baseW = Math.max(110, Math.min(capW, (avail - 86) / 0.88));
      cardCy = zoneTop + avail / 2;
    }
    const cardDx = pt ? Math.round(Math.max(40, baseW * 0.22)) : ph ? 320 : Math.min(250, w * 0.25);
    const items = [
      {
        img: this.scans.menu,
        rot: -0.1,
        dx: -cardDx,
        dy: 10,
        label: isFr ? 'Menu Principal' : 'Main Menu Sketch',
      },
      {
        img: this.scans.level,
        rot: 0.015,
        dx: 0,
        dy: -8,
        label: isFr ? 'Design du Niveau' : 'Level Design Sketch',
      },
      {
        img: this.scans.characters,
        rot: 0.11,
        dx: cardDx,
        dy: 12,
        label: isFr ? 'Tes 3 Héros' : 'Your 3 Heroes Sketch',
      },
    ];
    const baseH = baseW * 0.88;
    const floatY = Math.sin(this.time * 2.2) * 4;

    // Update hitboxes for hover detection
    this.revealCardBoxes = items.map((item, idx) => {
      const z = this.revealCardZoom[idx];
      const scale = 1 + z * 0.9;
      const cw = (baseW + 16) * scale;
      const ch = (baseH + 34) * scale;
      const cx = w / 2 + item.dx * (1 - z * 0.72);
      const cy = cardCy + item.dy * (1 - z) + floatY * (1 - z);
      return { x: cx - cw / 2, y: cy - ch / 2, w: cw, h: ch };
    });

    // (Header, letter and PLAY are drawn earlier: their measured height drives
    // the photo fan layout above.)
    if (this.revealSecretToast > 0) {
      ctx.save();
      const toastW = Math.min(580, w - 32);
      const toastY = Math.max(206, h * 0.305);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(w / 2 - toastW / 2, toastY, toastW, 34, 999);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.font = ph ? '700 16px system-ui, sans-serif' : '700 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        isFr
          ? '🥚 Astuce secrète : tape SIMON, PAPA, MOON, NOEL ou le Konami Code dans le jeu 😉'
          : '🥚 Secret hint: try typing SIMON, DAD, MOON, XMAS or the Konami Code in-game 😉',
        w / 2,
        toastY + 17
      );
      ctx.restore();
    }
    ctx.save();
    const gradBtn = ctx.createLinearGradient(pb.x, pb.y, pb.x + pb.w, pb.y + pb.h);
    gradBtn.addColorStop(0, this.revealPlayHover ? '#9333ea' : '#7c5cff');
    gradBtn.addColorStop(1, this.revealPlayHover ? '#e11d48' : '#ff4d8d');
    ctx.fillStyle = gradBtn;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.shadowColor = 'rgba(124, 92, 255, 0.5)';
    ctx.shadowBlur = this.revealPlayHover ? 26 : 14;
    ctx.beginPath();
    ctx.roundRect(pb.x, pb.y, pb.w, pb.h, pb.h / 2);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.font = pt ? '900 38px system-ui, sans-serif' : ph ? '900 32px system-ui, sans-serif' : '900 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PLAY', pb.x + pb.w / 2, pb.y + pb.h / 2 + 1);
    ctx.restore();

    ctx.save();
    ctx.fillStyle = '#475569';
    const skipText = pt || ph
      ? this.saved.language === 'fr'
        ? 'Tape un dessin pour le voir en grand'
        : 'Tap a drawing to open it full screen'
      : this.t.archiveSkip;
    const skipSize = pt
      ? this.fitFontSize(ctx, skipText, '700', 19, w - 26)
      : ph
        ? this.fitFontSize(ctx, this.t.archiveSkip, '700', 16, w - 26)
        : 13;
    ctx.font = `700 ${skipSize}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(skipText, w / 2, pt ? h - 28 : ph ? h - 18 : h - 26);
    ctx.restore();

    // Draw cards sorted so the hovered/zooming card renders cleanly on top!
    const drawOrder = [0, 1, 2].sort((a, b) => this.revealCardZoom[a] - this.revealCardZoom[b]);
    for (const idx of drawOrder) {
      const item = items[idx];
      const z = this.revealCardZoom[idx];
      const scale = 1 + z * 0.95;
      const cx = w / 2 + item.dx * (1 - z * 0.72);
      const cy = cardCy + item.dy * (1 - z) + floatY * (1 - z);
      const rot = item.rot * (1 - z);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      ctx.scale(scale, scale);

      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = z > 0.2 ? 'rgba(15, 23, 42, 0.42)' : 'rgba(15, 23, 42, 0.22)';
      ctx.shadowBlur = 22 + z * 20;
      ctx.fillRect(-baseW / 2 - 10, -baseH / 2 - 10, baseW + 20, baseH + 38);
      ctx.shadowBlur = 0;

      if (item.img.complete && item.img.naturalWidth > 0) {
        // Fit image nicely preserving aspect ratio
        const ratio = Math.min(baseW / item.img.naturalWidth, baseH / item.img.naturalHeight);
        const iw = item.img.naturalWidth * ratio;
        const ih = item.img.naturalHeight * ratio;
        ctx.drawImage(item.img, -iw / 2, -ih / 2, iw, ih);
      }

      ctx.fillStyle = '#334155';
      ctx.font = pt ? '700 19px system-ui, sans-serif' : ph ? '700 17px system-ui, sans-serif' : '700 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(item.label, 0, baseH / 2 + (pt ? 20 : 16));
      ctx.restore();
    }
  }

  /** Greedy word-wrap that measures only; used to pick the letter typography. */
  private wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
    const words = text.split(' ');
    const lines: string[] = [];
    let line = '';
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line);
        line = word;
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
    return lines;
  }

  private drawWrappedText(
    ctx: CanvasRenderingContext2D,
    text: string,
    centerX: number,
    startY: number,
    maxWidth: number,
    lineHeight: number
  ): number {
    const lines = this.wrapLines(ctx, text, maxWidth);
    lines.forEach((line, i) => ctx.fillText(line, centerX, startY + i * lineHeight));
    return startY + Math.max(0, lines.length - 1) * lineHeight;
  }

  private renderMainMenu(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const boil = Math.floor(this.time * 6);
    drawBackgroundGrid(ctx, w, h, this.time * 18, false, 0);

    // Hold TAB on Main Menu for X-Ray overlay of Simon's actual menu-2023.png!
    if (this.input.tabHeld && this.scans.menu.complete) {
      ctx.save();
      ctx.globalAlpha = 0.45;
      ctx.drawImage(this.scans.menu, 0, 0, w, h);
      ctx.restore();
    }

    // Build exact hitboxes matching Simon's menu-2023.png layout!
    const port = this.portrait;
    const eventW = Math.min(210, w * 0.34);
    const eventH = port ? 56 : 62;
    const eventY = port ? 68 : 18;
    const titleW = port ? Math.min(520, w * 0.7) : Math.min(520, w * 0.72);
    const titleH = port ? 78 : 88;
    const titleY = port ? h * 0.34 : h * 0.31;
    const playW = Math.min(310, w * 0.52);
    const playH = port ? 84 : 74;
    const iconSize = port ? 54 : 62;
    const iconX = w - iconSize - (port ? 16 : 26);
    const iconY = port ? h * 0.33 : h * 0.30;

    this.menuHitboxes = [
      { id: 'event', x: w / 2 - eventW / 2, y: eventY, w: eventW, h: eventH },
      { id: 'title', x: w / 2 - titleW / 2, y: titleY, w: titleW, h: titleH },
      { id: 'play', x: w / 2 - playW / 2, y: titleY + titleH + (port ? 32 : 28), w: playW, h: playH },
      { id: 'character', x: iconX, y: iconY, w: iconSize, h: iconSize },
      { id: 'settings', x: iconX, y: iconY + iconSize + 14, w: iconSize, h: iconSize },
      { id: 'help', x: iconX, y: iconY + (iconSize + 14) * 2, w: iconSize, h: iconSize },
      { id: 'music', x: port ? 14 : 18, y: port ? 14 : 18, w: port ? 236 : 220, h: port ? 40 : 38 },
    ];

    // 1. Top EVENT box (matching Simon's drawing!)
    const ev = this.menuHitboxes[0];
    ctx.save();
    const evHover = this.hoverId === 'event';
    ctx.fillStyle = evHover ? 'rgba(217, 38, 56, 0.38)' : 'rgba(217, 38, 56, 0.22)';
    ctx.strokeStyle = evHover ? '#fde047' : '#ff4d8d';
    ctx.shadowColor = '#ff4d8d';
    ctx.shadowBlur = evHover ? 24 : 12;
    ctx.lineWidth = 3;
    drawWobblyRect(ctx, ev.x, ev.y, ev.w, ev.h, boil, 11);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 28px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('EVENT', ev.x + ev.w / 2, ev.y + ev.h / 2);
    // Tiny festive badge dot
    ctx.fillStyle = '#fde047';
    ctx.font = port ? '800 13px system-ui, sans-serif' : '800 10px system-ui, sans-serif';
    ctx.fillText('★ CHRISTMAS + 1v1', ev.x + ev.w / 2, ev.y + ev.h + (port ? 16 : 14));
    ctx.restore();

    // 2. "Main menu" handwritten label + Editable Blank Title Pill
    const ti = this.menuHitboxes[1];
    ctx.save();
    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'italic 700 20px "Comic Sans MS", "Chalkboard SE", cursive, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(this.t.menuSubtitle, ti.x + 28, ti.y - 12);

    const tiHover = this.hoverId === 'title';
    ctx.fillStyle = tiHover ? 'rgba(124, 92, 255, 0.26)' : 'rgba(15, 23, 42, 0.65)';
    ctx.strokeStyle = tiHover ? '#fde047' : '#a78bfa';
    ctx.shadowColor = '#7c5cff';
    ctx.shadowBlur = 18;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(ti.x, ti.y, ti.w, ti.h, ti.h / 2);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.fillStyle = '#f8fafc';
    ctx.font = `900 ${Math.min(34, Math.max(20, ti.w * 0.065))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.saved.customTitle, ti.x + ti.w / 2, ti.y + ti.h / 2);
    ctx.restore();

    // 3. Big PLAY Pill Button
    const pl = this.menuHitboxes[2];
    ctx.save();
    const plHover = this.hoverId === 'play';
    const plGrad = ctx.createLinearGradient(pl.x, pl.y, pl.x + pl.w, pl.y + pl.h);
    plGrad.addColorStop(0, plHover ? '#9333ea' : '#7c5cff');
    plGrad.addColorStop(1, plHover ? '#f43f5e' : '#ff4d8d');
    ctx.fillStyle = plGrad;
    ctx.strokeStyle = '#ffffff';
    ctx.shadowColor = '#ff4d8d';
    ctx.shadowBlur = plHover ? 28 : 16;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(pl.x, pl.y, pl.w, pl.h, pl.h / 2);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PLAY', pl.x + pl.w / 2, pl.y + pl.h / 2 + 1);
    ctx.restore();

    // 4. Right-Side Character Square Icon (Blocky Roblox figure!)
    const ch = this.menuHitboxes[3];
    ctx.save();
    const chHover = this.hoverId === 'character';
    ctx.fillStyle = chHover ? 'rgba(56, 189, 248, 0.28)' : 'rgba(15, 23, 42, 0.72)';
    ctx.strokeStyle = chHover ? '#38bdf8' : '#e2e8f0';
    ctx.lineWidth = 2.8;
    drawWobblyRect(ctx, ch.x, ch.y, ch.w, ch.h, boil, 21);
    ctx.fill();
    ctx.stroke();
    // Mini blocky avatar icon inside
    const acx = ch.x + ch.w / 2;
    const acy = ch.y + ch.h / 2;
    ctx.strokeStyle = HERO_DEFS[this.saved.selectedHero].accent;
    ctx.lineWidth = 2.4;
    ctx.strokeRect(acx - 6, acy - 19, 12, 10); // head
    ctx.strokeRect(acx - 9, acy - 8, 18, 15); // torso
    ctx.strokeRect(acx - 15, acy - 8, 5, 13); // left arm
    ctx.strokeRect(acx + 10, acy - 8, 5, 13); // right arm
    ctx.strokeRect(acx - 8, acy + 8, 6, 12); // left leg
    ctx.strokeRect(acx + 2, acy + 8, 6, 12); // right leg
    ctx.restore();

    // 5. Right-Side Settings Gear Square Icon
    const st = this.menuHitboxes[4];
    ctx.save();
    const stHover = this.hoverId === 'settings';
    ctx.fillStyle = stHover ? 'rgba(253, 224, 71, 0.25)' : 'rgba(15, 23, 42, 0.72)';
    ctx.strokeStyle = stHover ? '#fde047' : '#e2e8f0';
    ctx.lineWidth = 2.8;
    drawWobblyRect(ctx, st.x, st.y, st.w, st.h, boil, 33);
    ctx.fill();
    ctx.stroke();
    // Draw hand-drawn gear
    ctx.translate(st.x + st.w / 2, st.y + st.h / 2);
    ctx.rotate(this.time * (stHover ? 1.8 : 0.35));
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 11, Math.sin(a) * 11);
      ctx.lineTo(Math.cos(a) * 18, Math.sin(a) * 18);
      ctx.stroke();
    }
    ctx.restore();

    // 5b. Right-Side Help (?) Square Icon
    const hp = this.menuHitboxes[5];
    ctx.save();
    const hpHover = this.hoverId === 'help';
    ctx.fillStyle = hpHover ? 'rgba(56, 189, 248, 0.3)' : 'rgba(15, 23, 42, 0.72)';
    ctx.strokeStyle = hpHover ? '#38bdf8' : '#fde047';
    ctx.lineWidth = 2.8;
    drawWobblyRect(ctx, hp.x, hp.y, hp.w, hp.h, boil, 41);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.font = '900 32px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', hp.x + hp.w / 2, hp.y + hp.h / 2 + 1);
    ctx.restore();

    // 5c. Top-Left Music Track Switcher Pill
    const mu = this.menuHitboxes[6];
    ctx.save();
    const muHover = this.hoverId === 'music';
    ctx.fillStyle = muHover ? 'rgba(56, 189, 248, 0.28)' : 'rgba(15, 23, 42, 0.78)';
    ctx.strokeStyle = muHover ? '#fde047' : '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(mu.x, mu.y, mu.w, mu.h, 999);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e0f2fe';
    ctx.font = port ? '800 12px system-ui, sans-serif' : '800 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`♪ ${this.getTrackLabel(this.saved.musicTrack)}`, mu.x + mu.w / 2, mu.y + mu.h / 2);
    ctx.restore();

    // 6. Bottom Wavy Dotted Grass Strip (Playable!)
    const groundY = h - 72;
    ctx.save();
    ctx.fillStyle = '#14192b';
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    for (let x = 0; x <= w; x += 28) {
      ctx.lineTo(x, groundY + Math.sin(x * 0.025) * 4);
    }
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Little pencil pebbles/dots along the bottom (straight from menu-2023.png!)
    ctx.fillStyle = '#94a3b8';
    for (let x = 26; x < w; x += 58) {
      const py = groundY + 24 + ((x * 17) % 26);
      ctx.beginPath();
      ctx.arc(x, py, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Live playable hero on the menu grass!
    drawHero(ctx, this.menuHero, this.time, {
      christmas: this.eggs.snowEverywhere,
      graphite: this.saved.useGraphiteSkin,
      bigHead: this.eggs.bigHead,
      rainbow: this.eggs.rainbow,
      label: this.t.heroes[this.saved.selectedHero].name,
    });
    for (const p of this.menuProjectiles) drawProjectile(ctx, p, this.time);
    this.effects.renderWorld(ctx);

    if (this.bannerTimer > 0) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.font = '900 28px system-ui, sans-serif';
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#090b12';
      ctx.strokeText(this.bannerText, w / 2, 130);
      ctx.fillStyle = '#fde047';
      ctx.fillText(this.bannerText, w / 2, 130);
      ctx.restore();
    }

    if (this.eggs.found.size > 0) {
      ctx.save();
      ctx.fillStyle = '#fde047';
      ctx.font = '800 13px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(`🥚 SECRETS: ${this.eggs.found.size}/7`, w - 20, 34);
      ctx.restore();
    }

    // Best time & subtle bottom hint
    ctx.save();
    ctx.fillStyle = '#94a3b8';
    ctx.font = port ? '600 15px system-ui, sans-serif' : '600 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const hintText = this.input.touchActive
      ? this.saved.language === 'fr'
        ? 'Tape le titre pour le renommer'
        : 'Tap the title to rename it'
      : this.t.menuHint;
    ctx.fillText(hintText, w / 2, h - 18);
    if (this.saved.bestTimeMs !== null) {
      ctx.fillStyle = '#fde047';
      ctx.textAlign = 'left';
      ctx.fillText(`★ BEST: ${formatTime(this.saved.bestTimeMs)}`, 22, 74);
    }
    ctx.restore();
  }

  private renderGameplay(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const isChristmas = this.mode === 'christmas' || this.eggs.snowEverywhere;
    drawBackgroundGrid(ctx, w, h, this.camX, isChristmas, 0, {
      top: this.level.meta.bgTop,
      bottom: this.level.meta.bgBottom,
    });

    // World space
    ctx.save();
    ctx.translate(-this.camX, -this.camY);

    drawLevelWorld(ctx, this.level, this.levelElapsedSec, {
      christmas: isChristmas,
      xray: this.input.tabHeld,
      levelScanImg: this.scans.level,
      highestStep: this.highestStep,
    });

    for (const m of this.level.minions) {
      drawMinion(ctx, m, this.time);
    }

    if (this.p1.hp > 0) {
      drawHero(ctx, this.p1, this.time, {
        christmas: isChristmas,
        graphite: this.saved.useGraphiteSkin,
        bigHead: this.eggs.bigHead,
        rainbow: this.eggs.rainbow,
        label: this.mode === 'duel' || this.mode === 'coop' ? 'P1 · SIMON' : undefined,
      });
    }

    if (this.p2 && this.p2.hp > 0) {
      drawHero(ctx, this.p2, this.time, {
        christmas: isChristmas,
        bigHead: this.eggs.bigHead,
        rainbow: this.eggs.rainbow,
        label: this.saved.language === 'fr' ? 'P2 · PAPA' : 'P2 · DAD',
      });
    }

    if (this.boss && this.boss.hp > 0) {
      drawHero(ctx, this.boss, this.time, {
        christmas: isChristmas,
        bigHead: this.eggs.bigHead,
        label: this.boss.aiState === 'windup' ? `${this.boss.aiTelegraph ?? '!'} ATTACK` : undefined,
      });
    }

    for (const p of this.projectiles) drawProjectile(ctx, p, this.time);
    this.effects.renderWorld(ctx);
    ctx.restore();

    // === HUD ===
    this.renderHud(ctx, w, h);

    // Defeat overlay
    if (this.defeated) {
      ctx.save();
      ctx.fillStyle = 'rgba(10, 12, 22, 0.72)';
      ctx.fillRect(0, 0, w, h);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ff4d8d';
      ctx.font = '900 44px system-ui, sans-serif';
      ctx.fillText(this.t.defeatTitle, w / 2, h / 2 - 14);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '700 18px system-ui, sans-serif';
      const touchSub =
        this.saved.language === 'fr'
          ? 'Touche REJOUER pour recommencer.'
          : 'Tap PLAY AGAIN to retry.';
      ctx.fillText(this.input.touchActive ? touchSub : this.t.defeatSub, w / 2, h / 2 + 28);
      ctx.restore();
    }
  }

  private renderHud(ctx: CanvasRenderingContext2D, w: number, _h: number): void {
    // P1 HP Bar
    const drawBar = (x: number, y: number, bw: number, hp: number, maxHp: number, color: string, label: string) => {
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(x, y, bw, 22, 8);
      ctx.fill();
      ctx.stroke();

      const ratio = Math.max(0, Math.min(1, hp / maxHp));
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(x + 2, y + 2, (bw - 4) * ratio, 18, 6);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.font = '800 12px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`${label}  ${Math.ceil(hp)}/${maxHp}`, x + 10, y + 15);
      ctx.restore();
    };

    // Portrait phones: narrower bars on the top row, title and timer on a
    // second row so nothing collides in the 560-unit wide column.
    const port = this.portrait;
    const barW = port ? 190 : 230;
    const barY = port ? 12 : 18;
    const coop = this.mode === 'coop' && !!this.p2;
    // Keep the HUD clear of the camera cutout when the page runs edge-to-edge.
    const insetL = this.safe.l / this.renderScale;
    const insetR = this.safe.r / this.renderScale;

    drawBar(
      (port ? 14 : 18) + insetL,
      barY,
      barW,
      this.p1.hp,
      this.p1.maxHp,
      HERO_DEFS[this.p1.hero].color,
      this.mode === 'duel' || this.mode === 'coop' ? 'P1 SIMON' : this.t.heroes[this.p1.hero].name.toUpperCase()
    );

    if (this.mode === 'coop' && this.p2) {
      drawBar(
        (port ? 14 : 18) + insetL,
        barY + (port ? 26 : 28),
        barW,
        this.p2.hp,
        this.p2.maxHp,
        HERO_DEFS[this.p2.hero].color,
        this.saved.language === 'fr' ? 'P2 PAPA' : 'P2 DAD'
      );
    }

    if (this.mode === 'duel' && this.p2) {
      drawBar(w - (port ? 204 : 248) - insetR, barY, barW, this.p2.hp, this.p2.maxHp, HERO_DEFS[this.p2.hero].color, 'P2 DAD');
      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fde047';
      ctx.font = port ? '900 22px system-ui, sans-serif' : '900 24px system-ui, sans-serif';
      ctx.fillText(`SIMON ${this.duelScores.p1}  —  ${this.duelScores.p2} DAD`, w / 2, port ? 64 : 36);
      ctx.restore();
    } else {
      // Page Name & Speedrun Timer
      const pageLabel =
        this.mode === 'boss_rush'
          ? 'BOSS RUSH (3/3)'
          : this.saved.language === 'fr'
            ? this.level.meta.frName.toUpperCase()
            : this.level.meta.enName.toUpperCase();
      const labelY = port ? (coop ? 68 : 46) : 24;
      const timeY = port ? (coop ? 92 : 70) : 48;
      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '800 13px system-ui, sans-serif';
      ctx.fillText(pageLabel, w / 2, labelY);
      ctx.fillStyle = '#fde047';
      ctx.font = '900 22px monospace';
      ctx.fillText(formatTime(this.runTimeMs), w / 2, timeY);
      ctx.restore();

      if (this.boss && this.boss.hp > 0) {
        const bName = this.boss.isShadowMirror
          ? `SHADOW ${this.t.heroes[this.boss.hero].name.toUpperCase()}`
          : this.t.heroes[this.boss.hero].name.toUpperCase();
        drawBar(w - (port ? 204 : 268) - insetR, barY, port ? 190 : 250, this.boss.hp, this.boss.maxHp, '#ff4d8d', `BOSS: ${bName}`);
      }
    }

    // Top-left micro controls reminder + Help (H): keyboard only, hidden on touch
    // (the two HUD buttons above the canvas carry Help and Music on phones).
    if (!this.input.touchActive) {
      ctx.save();
      ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
      ctx.font = '700 12px system-ui, sans-serif';
      ctx.textAlign = 'left';
      const helpHint = this.saved.language === 'fr' ? 'H: Aide & Contrôles' : 'H: Help & Controls';
      ctx.fillText(
        `${this.t.hudXray}  ·  ${this.t.hudRestart}  ·  ${helpHint}  ·  ${this.t.hudMenu}`,
        18 + insetL,
        this.mode === 'coop' ? 84 : 58
      );
      ctx.restore();
    }

    // Clear bottom-center combat controls bar (obvious how to shoot, special & dash!)
    if (!this.input.touchActive) {
      ctx.save();
      const isFr = this.saved.language === 'fr';
    const specReady = this.p1.specialCooldown <= 0;
    const barText =
      this.mode === 'duel' || this.mode === 'coop'
        ? isFr
          ? 'J1 (Simon): WASD + F Tirer · G Spécial · Shift Dash   |   J2 (Papa): Flèches + Enter/K Tirer · ./L Spécial · Shift-D Dash'
          : 'P1 (Simon): WASD + F Shoot · G Special · Shift Dash   |   P2 (Dad): Arrows + Enter/K Shoot · ./L Special · R-Shift Dash'
        : isFr
          ? `[A/D] Bouger   [Espace/W] Sauter   [Clic / F / Z] Tirer (Maintenir!)   [Clic-D / G / X] Spécial ${specReady ? '✓' : '…'}   [Shift] Dash`
          : `[A/D] Move   [Space/W] Jump   [Click / F / Z] Shoot (Hold!)   [Right-Click / G / X] Special ${specReady ? '✓' : '…'}   [Shift] Dash`;

    ctx.font = '700 13px system-ui, sans-serif';
    const textW = ctx.measureText(barText).width;
    const pillW = Math.min(w - 28, textW + 32);
    const pillX = (w - pillW) / 2;
    const pillY = _h - 44;

    ctx.fillStyle = 'rgba(10, 14, 28, 0.78)';
    ctx.strokeStyle = specReady ? 'rgba(56, 189, 248, 0.55)' : 'rgba(255, 255, 255, 0.2)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(pillX, pillY, pillW, 30, 999);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(barText, w / 2, pillY + 15);
    ctx.restore();
    }

    // Center dramatic banner
    if (this.bannerTimer > 0) {
      // Portrait keeps the top strip for the HUD buttons; drop the banner below it.
      const bannerY = this.portrait ? 200 : 118;
      ctx.save();
      ctx.globalAlpha = Math.min(1, this.bannerTimer * 1.5);
      ctx.textAlign = 'center';
      ctx.font = '900 32px system-ui, sans-serif';
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#090b12';
      ctx.strokeText(this.bannerText, w / 2, bannerY);
      ctx.fillStyle = '#fde047';
      ctx.fillText(this.bannerText, w / 2, bannerY);
      ctx.restore();
    }
  }

  // ==================== MODALS ====================

  private closeModal(): void {
    this.activeModal = null;
    this.charPreviewCanvases = [];
    this.levelPreviewCanvas = null;
    this.levelPreviewData = null;
    this.uiLayer.innerHTML = '';
    if (this.scene === 'playing') {
      this.input.setTouchVisible(true);
      this.renderHudHelpButton();
    }
  }

  private getTrackLabel(id: MusicTrackId): string {
    const meta = MUSIC_TRACKS.find((t) => t.id === id) ?? MUSIC_TRACKS[0];
    const base = this.saved.language === 'fr' ? meta.fr : meta.en;
    if (id === 'auto') {
      const resolved = this.sound.getResolvedTrack();
      const resMeta = MUSIC_TRACKS.find((t) => t.id === resolved);
      if (resMeta) {
        return `${base} (${this.saved.language === 'fr' ? resMeta.fr : resMeta.en})`;
      }
    }
    return base;
  }

  private cycleMusicTrack(): void {
    const idx = MUSIC_TRACKS.findIndex((t) => t.id === this.saved.musicTrack);
    const next = MUSIC_TRACKS[(idx + 1) % MUSIC_TRACKS.length].id;
    this.saved.musicTrack = next;
    saveData(this.saved);
    this.sound.unlock();
    this.sound.setTrack(next);
    if (this.scene === 'playing') {
      this.renderHudHelpButton();
      this.showBanner(`♪ ${this.getTrackLabel(next)}`, 1.4);
    }
  }

  private renderHudHelpButton(): void {
    if (this.activeModal || this.scene !== 'playing') return;
    const fr = this.saved.language === 'fr';
    const label = this.input.touchActive ? (fr ? '? Aide' : '? Help') : fr ? '? Aide (H)' : '? Help (H)';
    const trackLabel = `♪ ${this.getTrackLabel(this.saved.musicTrack)}`;
    this.uiLayer.innerHTML = `
      <div class="hud-top-btns">
        <button class="hud-pause-btn" id="hud-pause-trigger" aria-label="${fr ? 'Pause et menu' : 'Pause and menu'}"><span class="pause-icon"><i></i><i></i></span></button>
        <button class="hud-music-btn" id="hud-music-trigger" title="Switch song (M)">${trackLabel}</button>
        <button class="hud-help-btn" id="hud-help-trigger">${label}</button>
      </div>
    `;
    this.uiLayer.querySelector('#hud-pause-trigger')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.openModal('pause');
    });
    this.uiLayer.querySelector('#hud-music-trigger')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.cycleMusicTrack();
    });
    this.uiLayer.querySelector('#hud-help-trigger')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.openModal('help');
    });
  }

  private openModal(id: ModalId): void {
    this.activeModal = id;
    if (!id) {
      this.closeModal();
      return;
    }

    if (id === 'character_select') this.renderCharSelectModal();
    else if (id === 'level_select') this.renderLevelSelectModal();
    else if (id === 'event_hub') this.renderEventHubModal();
    else if (id === 'settings') this.renderSettingsModal();
    else if (id === 'gallery') this.renderGalleryModal();
    else if (id === 'title_edit') this.renderTitleEditModal();
    else if (id === 'help') this.renderHelpModal();
    else if (id === 'pause') this.renderPauseModal();
    else if (id === 'defeat') this.renderDefeatModal();
    else if (id === 'victory') this.renderVictoryModal();
  }

  private renderCharSelectModal(): void {
    const heroes: HeroId[] = ['reaper', 'angel', 'flame'];
    this.uiLayer.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal-card">
          <div class="modal-header">
            <div class="modal-title">${this.t.charSelectTitle}</div>
            <button class="btn" id="m-close">${this.t.close}</button>
          </div>
          <div class="hero-grid">
            ${heroes
              .map((hid) => {
                const h = this.t.heroes[hid];
                const def = HERO_DEFS[hid];
                const sel = this.saved.selectedHero === hid ? 'selected' : '';
                const sketchLabel = this.saved.language === 'fr' ? 'Dessin Original' : 'Original Sketch';
                return `
                  <div class="hero-card ${sel}" data-hero="${hid}" style="--accent:${def.color}">
                    <div class="hero-preview-wrap">
                      <canvas class="hero-preview-canvas" data-preview-hero="${hid}" width="360" height="288"></canvas>
                      <div class="hero-sketch-overlay">
                        <img src="./assets/scans/${hid}-sketch.png" alt="${h.name} original drawing" />
                        <span class="hero-sketch-pill">✏️ ${sketchLabel}</span>
                      </div>
                    </div>
                    <div class="hero-tag" style="color:${def.accent}">${h.tagline}</div>
                    <div class="hero-name">${h.name}</div>
                    <div class="hero-desc">${h.desc}</div>
                    <ul class="move-list">
                      ${h.moves.map((m) => `<li>• ${m}</li>`).join('')}
                    </ul>
                  </div>
                `;
              })
              .join('')}
          </div>
          <div style="display:flex;justify-content:flex-end;gap:10px;">
            <button class="btn btn-primary" id="m-play">${this.t.playNow}</button>
          </div>
        </div>
      </div>
    `;

    this.charPreviewCanvases = [];
    this.uiLayer.querySelectorAll<HTMLCanvasElement>('.hero-preview-canvas').forEach((canvas) => {
      const hero = canvas.dataset.previewHero as HeroId;
      this.charPreviewCanvases.push({ hero, canvas });
    });
    this.renderCharPreviewCanvases();

    const cards = this.uiLayer.querySelectorAll<HTMLElement>('.hero-card');
    cards.forEach((card) => {
      card.addEventListener('click', () => {
        const hid = card.dataset.hero as HeroId;
        if (this.saved.selectedHero === hid) return;
        this.saved.selectedHero = hid;
        saveData(this.saved);
        this.menuHero = createFighter('p1', hid, this.menuHero.x, this.menuHero.y, this.menuHero.facing);
        this.sound.playPencilClick();
        cards.forEach((c) => c.classList.toggle('selected', c.dataset.hero === hid));
      });
    });
    this.uiLayer.querySelector('#m-close')?.addEventListener('click', () => this.closeModal());
    this.uiLayer.querySelector('#m-play')?.addEventListener('click', () => this.openModal('level_select'));
  }

  private renderLevelSelectModal(): void {
    const isFr = this.saved.language === 'fr';
    const title = isFr ? '📖 Pages du Cahier — Choisis un Niveau' : '📖 Sketchbook Pages — Select a Level';
    const medalIcon = (m?: 'bronze' | 'silver' | 'gold') =>
      m === 'gold' ? '🥇 OR' : m === 'silver' ? '🥈 ARGENT' : m === 'bronze' ? '🥉 BRONZE' : '';

    this.levelPreviewIdx = this.currentLevelIdx;
    this.levelPreviewData = buildLevel(this.levelPreviewIdx, this.saved.selectedHero);

    this.uiLayer.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal-card">
          <div class="modal-header">
            <div class="modal-title">${title}</div>
            <button class="btn" id="m-close">${this.t.close}</button>
          </div>
          <div class="level-preview-stage">
            <canvas class="level-preview-canvas" id="level-hover-canvas" width="960" height="260"></canvas>
            <div class="level-preview-caption" id="level-hover-caption">
              ${isFr ? this.levelPreviewData.meta.frName : this.levelPreviewData.meta.enName}
            </div>
          </div>
          <div class="level-grid">
            ${LEVEL_METAS.map((meta) => {
              const name = isFr ? meta.frName : meta.enName;
              const sub = isFr ? meta.frSub : meta.enSub;
              const bossName = meta.bossIsShadow
                ? isFr
                  ? 'Miroir d’Ombre'
                  : 'Shadow Mirror'
                : this.t.heroes[meta.bossHero].name;
              const best = this.saved.levelBestTimes[meta.id];
              const medal = this.saved.levelMedals[meta.id];
              return `
                <div class="level-card" data-lvl="${meta.id}" style="--accent:${meta.accent}">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                    <span class="hero-tag" style="color:${meta.accent}">BOSS: ${bossName}</span>
                    ${medal ? `<span class="medal-badge">${medalIcon(medal)}</span>` : ''}
                  </div>
                  <div class="hero-name">${name}</div>
                  <div class="hero-desc">${sub}</div>
                  <div class="settings-sub" style="margin-top:auto;">
                    ${best !== undefined ? `⏱️ ${isFr ? 'Record' : 'Best'}: ${formatTime(best)}` : `🥇 ${isFr ? 'Or' : 'Gold'} ≤ ${Math.round(meta.goldMs / 1000)}s`}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-top:16px;padding-top:14px;border-top:1px solid rgba(255,255,255,0.1);">
            <button class="btn btn-coop" id="m-quick-coop">🤝 ${isFr ? 'Co-Op : Papa + Simon (Même Équipe)' : 'Co-Op: Dad + Simon (Same Team)'}</button>
            <button class="btn btn-primary" id="m-quick-duel">⚔️ ${this.t.duelTitle}</button>
            <button class="btn btn-christmas" id="m-quick-xmas">🎄 ${this.t.christmasTitle}</button>
          </div>
        </div>
      </div>
    `;

    this.uiLayer.querySelector('#m-close')?.addEventListener('click', () => this.closeModal());
    this.uiLayer.querySelector('#m-quick-coop')?.addEventListener('click', () => {
      this.sound.playPencilClick();
      this.startRun('coop', 0);
    });
    this.uiLayer.querySelector('#m-quick-duel')?.addEventListener('click', () => {
      this.sound.playPencilClick();
      this.startRun('duel', 0);
    });
    this.uiLayer.querySelector('#m-quick-xmas')?.addEventListener('click', () => {
      this.sound.playPencilClick();
      this.startRun('christmas', 0);
    });
    this.levelPreviewCanvas = this.uiLayer.querySelector<HTMLCanvasElement>('#level-hover-canvas');
    const captionEl = this.uiLayer.querySelector<HTMLElement>('#level-hover-caption');
    this.renderLevelPreviewCanvas();

    this.uiLayer.querySelectorAll<HTMLElement>('[data-lvl]').forEach((card) => {
      card.addEventListener('mouseenter', () => {
        const idx = Number(card.dataset.lvl);
        if (idx !== this.levelPreviewIdx) {
          this.levelPreviewIdx = idx;
          this.levelPreviewData = buildLevel(idx, this.saved.selectedHero);
          if (captionEl && this.levelPreviewData) {
            captionEl.textContent = isFr
              ? this.levelPreviewData.meta.frName
              : this.levelPreviewData.meta.enName;
          }
          this.renderLevelPreviewCanvas();
        }
      });
      card.addEventListener('click', () => {
        this.sound.playPencilClick();
        this.startRun('campaign', Number(card.dataset.lvl));
      });
    });
  }

  private renderLevelPreviewCanvas(): void {
    const canvas = this.levelPreviewCanvas;
    const lvl = this.levelPreviewData;
    if (!canvas || !lvl) return;
    const g = canvas.getContext('2d');
    if (!g) return;

    const w = canvas.width;
    const h = canvas.height;
    updateMovingPlatforms(lvl.platforms, this.time);

    drawBackgroundGrid(g, w, h, this.time * 24, false, 0, {
      top: lvl.meta.bgTop,
      bottom: lvl.meta.bgBottom,
    });

    // Fit entire 2780x820 level cleanly into the 960x260 preview banner
    const scaleX = w / lvl.worldWidth;
    const scaleY = h / 740;
    const scale = Math.min(scaleX, scaleY);
    const offX = (w - lvl.worldWidth * scale) / 2;
    const offY = (h - 740 * scale) / 2 + 8;

    g.save();
    g.translate(offX, offY);
    g.scale(scale, scale);

    drawLevelWorld(g, lvl, this.time, {
      christmas: false,
      xray: lvl.meta.id === 0,
      levelScanImg: this.scans.level,
      highestStep: 9,
    });

    for (const m of lvl.minions) {
      drawMinion(g, m, this.time);
    }

    // Draw player at start and boss at summit
    const heroPreview = createFighter('p1', this.saved.selectedHero, lvl.spawnP1.x, lvl.spawnP1.y, 1);
    drawHero(g, heroPreview, this.time, { graphite: this.saved.useGraphiteSkin });

    const bossPreview = createFighter(
      'boss',
      lvl.meta.bossHero,
      lvl.bossSpawn.x,
      lvl.bossSpawn.y,
      -1,
      { isShadowMirror: lvl.meta.bossIsShadow }
    );
    drawHero(g, bossPreview, this.time, { label: 'BOSS' });

    g.restore();
  }

  private renderCharPreviewCanvases(): void {
    for (const { hero, canvas } of this.charPreviewCanvases) {
      const g = canvas.getContext('2d');
      if (!g) continue;
      const w = canvas.width;
      const h = canvas.height;
      g.clearRect(0, 0, w, h);

      // Subtle glowing pedestal platform
      const def = HERO_DEFS[hero];
      g.save();
      g.fillStyle = def.glow;
      g.globalAlpha = 0.25;
      g.beginPath();
      g.ellipse(w / 2, h - 38, 76, 16, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();

      const preview = createFighter('p1', hero, 0, 0, 1);
      preview.onGround = true;
      // Gently animate attack pose on the currently selected hero
      if (this.saved.selectedHero === hero && Math.sin(this.time * 2.2) > 0.78) {
        preview.attackTimer = 0.14;
      }

      g.save();
      g.translate(w / 2, h / 2 + 22);
      g.scale(2.55, 2.55);
      g.translate(-preview.w / 2, -preview.h / 2);
      drawHero(g, preview, this.time, {
        graphite: this.saved.useGraphiteSkin,
      });
      g.restore();
    }
  }

  private renderEventHubModal(): void {
    this.uiLayer.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal-card">
          <div class="modal-header">
            <div class="modal-title">${this.t.eventHubTitle}</div>
            <button class="btn" id="m-close">${this.t.close}</button>
          </div>
          <div class="event-grid">
            <div class="event-card christmas">
              <span class="badge">${this.t.christmasBadge}</span>
              <div class="hero-name">🎄 ${this.t.christmasTitle}</div>
              <div class="hero-desc">${this.t.christmasDesc}</div>
              <button class="btn btn-christmas" id="m-xmas">${this.t.startChristmas}</button>
            </div>
            <div class="event-card duel">
              <span class="badge">${this.t.duelBadge}</span>
              <div class="hero-name">⚔️ ${this.t.duelTitle}</div>
              <div class="hero-desc">${this.t.duelDesc}</div>
              <div class="settings-sub">${this.t.duelControls}</div>
              <button class="btn btn-primary" id="m-duel">${this.t.startDuel}</button>
            </div>
            <div class="event-card coop">
              <span class="badge">${this.saved.language === 'fr' ? '2 JOUEURS · MÊME ÉQUIPE' : '2-PLAYER · SAME TEAM'}</span>
              <div class="hero-name">🤝 ${this.saved.language === 'fr' ? 'Co-Op : Papa + Simon' : 'Co-Op: Dad + Simon'}</div>
              <div class="hero-desc">${
                this.saved.language === 'fr'
                  ? 'Faites équipe ensemble à travers les 4 pages ! Réanimation auto si un coéquipier tombe.'
                  : 'Team up together across all 4 pages! Auto-revive if a teammate goes down.'
              }</div>
              <button class="btn btn-coop" id="m-coop">${this.saved.language === 'fr' ? 'Jouer en Co-Op' : 'Start Co-Op Team'}</button>
            </div>
            <div class="event-card bossrush">
              <span class="badge">${this.saved.language === 'fr' ? 'DÉFI SPEEDRUN · 3 BOSS D’AFFILÉE' : 'SPEEDRUN CHALLENGE · 3 BOSSES IN A ROW'}</span>
              <div class="hero-name">🔥 ${this.saved.language === 'fr' ? 'Boss Rush du Sommet' : 'Summit Boss Rush'}</div>
              <div class="hero-desc">${
                this.saved.language === 'fr'
                  ? 'Affronte les 3 héros dessinés d’affilée sur l’arène du sommet sans escale !'
                  : 'Face all 3 drawn heroes back-to-back on the summit arena with zero detours!'
              }</div>
              <button class="btn btn-gold" id="m-bossrush">${this.saved.language === 'fr' ? 'Lancer le Boss Rush' : 'Launch Boss Rush'}</button>
            </div>
          </div>
        </div>
      </div>
    `;

    this.uiLayer.querySelector('#m-close')?.addEventListener('click', () => this.closeModal());
    this.uiLayer.querySelector('#m-xmas')?.addEventListener('click', () => this.startRun('christmas', 0));
    this.uiLayer.querySelector('#m-duel')?.addEventListener('click', () => this.startRun('duel', 0));
    this.uiLayer.querySelector('#m-coop')?.addEventListener('click', () => this.startRun('coop', 0));
    this.uiLayer.querySelector('#m-bossrush')?.addEventListener('click', () => this.startRun('boss_rush', 0));
  }

  private renderSettingsModal(): void {
    this.uiLayer.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal-card">
          <div class="modal-header">
            <div class="modal-title">${this.t.settingsTitle}</div>
            <button class="btn" id="m-close">${this.t.close}</button>
          </div>

          <div class="settings-row">
            <div>
              <div class="settings-label">${this.t.difficultyLabel}</div>
              <div class="settings-sub">${this.t.difficultySub}</div>
            </div>
            <div class="pill-group">
              <button class="pill ${this.saved.difficulty === 'normal' ? 'active' : ''}" data-diff="normal">${this.t.normal}</button>
              <button class="pill ${this.saved.difficulty === 'nightmare' ? 'active' : ''}" data-diff="nightmare">${this.t.nightmare}</button>
            </div>
          </div>

          <div class="settings-row">
            <div>
              <div class="settings-label">${this.t.languageLabel}</div>
              <div class="settings-sub">${this.t.languageSub}</div>
            </div>
            <div class="pill-group">
              <button class="pill ${this.saved.language === 'en' ? 'active' : ''}" data-lang="en">English</button>
              <button class="pill ${this.saved.language === 'fr' ? 'active' : ''}" data-lang="fr">Français</button>
            </div>
          </div>

          <div class="settings-row">
            <div>
              <div class="settings-label">${this.t.audioLabel}</div>
              <div class="settings-sub">${this.t.audioSub}</div>
            </div>
            <button class="pill ${!this.saved.muted ? 'active' : ''}" id="m-mute">
              ${this.saved.muted ? this.t.soundOff : this.t.soundOn}
            </button>
          </div>

          <div class="settings-row" style="flex-direction:column;align-items:flex-start;">
            <div>
              <div class="settings-label">♪ ${this.saved.language === 'fr' ? 'Musique du jeu' : 'Game Soundtrack'}</div>
              <div class="settings-sub">${this.saved.language === 'fr' ? 'Choisis ta chanson (ou appuie sur M en jeu)' : 'Pick your song (or press M anytime to cycle)'}</div>
            </div>
            <div class="pill-group" style="margin-top:6px;">
              ${MUSIC_TRACKS.map(
                (tr) =>
                  `<button class="pill ${this.saved.musicTrack === tr.id ? 'active' : ''}" data-track="${tr.id}">${
                    this.saved.language === 'fr' ? tr.fr : tr.en
                  }</button>`
              ).join('')}
            </div>
          </div>

          <div class="settings-row">
            <div>
              <div class="settings-label">${this.t.graphiteLabel}</div>
              <div class="settings-sub">${this.t.graphiteSub}</div>
            </div>
            <button class="pill ${this.saved.useGraphiteSkin ? 'active' : ''}" id="m-graphite">
              ${this.saved.useGraphiteSkin ? 'ON' : 'OFF'}
            </button>
          </div>

          <div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:18px;">
            <button class="btn btn-gold" id="m-gallery">🖼️ ${this.t.originGalleryBtn}</button>
            <button class="btn" id="m-reveal">🎁 ${this.t.replayRevealBtn}</button>
          </div>
        </div>
      </div>
    `;

    this.uiLayer.querySelector('#m-close')?.addEventListener('click', () => this.closeModal());
    this.uiLayer.querySelectorAll<HTMLButtonElement>('[data-diff]').forEach((b) => {
      b.addEventListener('click', () => {
        this.saved.difficulty = b.dataset.diff as SavedData['difficulty'];
        saveData(this.saved);
        this.renderSettingsModal();
      });
    });
    this.uiLayer.querySelectorAll<HTMLButtonElement>('[data-lang]').forEach((b) => {
      b.addEventListener('click', () => {
        this.saved.language = b.dataset.lang as SavedData['language'];
        saveData(this.saved);
        this.renderSettingsModal();
      });
    });
    this.uiLayer.querySelector('#m-mute')?.addEventListener('click', () => {
      this.saved.muted = !this.saved.muted;
      this.sound.setMuted(this.saved.muted);
      if (!this.saved.muted) this.sound.startMusic('menu');
      saveData(this.saved);
      this.renderSettingsModal();
    });
    this.uiLayer.querySelectorAll<HTMLButtonElement>('[data-track]').forEach((b) => {
      b.addEventListener('click', () => {
        const track = b.dataset.track as MusicTrackId;
        this.saved.musicTrack = track;
        saveData(this.saved);
        this.sound.unlock();
        this.sound.setTrack(track);
        this.renderSettingsModal();
      });
    });
    this.uiLayer.querySelector('#m-graphite')?.addEventListener('click', () => {
      this.saved.useGraphiteSkin = !this.saved.useGraphiteSkin;
      saveData(this.saved);
      this.renderSettingsModal();
    });
    this.uiLayer.querySelector('#m-gallery')?.addEventListener('click', () => this.openModal('gallery'));
    this.uiLayer.querySelector('#m-reveal')?.addEventListener('click', () => {
      this.closeModal();
      this.scene = 'archive_reveal';
      this.revealAwakened = false;
      this.revealHoveredCard = -1;
      this.revealCardZoom = [0, 0, 0];
    });
  }

  private openLightbox(startIndex: number): void {
    this.activeModal = 'gallery';
    const isFr = this.saved.language === 'fr';
    const slides = [
      {
        src: './assets/scans/menu-2023.png',
        title: isFr ? 'Dessin 1/3 — Menu Principal' : 'Drawing 1/3 — Main Menu Sketch',
      },
      {
        src: './assets/scans/level-2023.png',
        title: isFr ? 'Dessin 2/3 — Design du Niveau' : 'Drawing 2/3 — Level Design Sketch',
      },
      {
        src: './assets/scans/characters-2023.png',
        title: isFr ? 'Dessin 3/3 — Tes 3 Héros' : 'Drawing 3/3 — Your 3 Heroes Sketch',
      },
    ];

    let idx = ((startIndex % slides.length) + slides.length) % slides.length;
    let zoom = 1.15;
    let panX = 0;
    let panY = 0;
    let dragging = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let panStartX = 0;
    let panStartY = 0;

    const renderView = () => {
      const slide = slides[idx];
      this.uiLayer.innerHTML = `
        <div class="lightbox-backdrop">
          <div class="lightbox-toolbar">
            <div class="lightbox-title">🔍 ${slide.title}</div>
            <div class="lightbox-controls">
              <button class="btn" id="lb-prev">◀</button>
              <button class="btn" id="lb-next">▶</button>
              <button class="btn" id="lb-out">−</button>
              <button class="btn" id="lb-reset">${Math.round(zoom * 100)}%</button>
              <button class="btn" id="lb-in">+</button>
              <button class="btn btn-primary" id="lb-close">${this.t.close}</button>
            </div>
          </div>
          <div class="lightbox-stage" id="lb-stage">
            <img class="lightbox-img" id="lb-img" src="${slide.src}" alt="${slide.title}" />
          </div>
          <div class="lightbox-hint">
            ${
              isFr
                ? 'Molette ou +/- pour zoomer · Cliquer-glisser pour naviguer dans le dessin · ◀ ▶ pour changer de dessin · ESC pour fermer'
                : 'Scroll wheel or +/- to zoom · Click & drag to pan inside the drawing · ◀ ▶ to switch drawings · ESC to close'
            }
          </div>
        </div>
      `;

      const stage = this.uiLayer.querySelector<HTMLElement>('#lb-stage');
      const img = this.uiLayer.querySelector<HTMLImageElement>('#lb-img');
      const resetBtn = this.uiLayer.querySelector<HTMLButtonElement>('#lb-reset');

      const applyTransform = () => {
        if (img) {
          img.style.transform = `translate(${panX}px, ${panY}px) scale(${zoom})`;
        }
        if (resetBtn) {
          resetBtn.textContent = `${Math.round(zoom * 100)}%`;
        }
      };
      applyTransform();

      const setZoom = (next: number) => {
        zoom = Math.max(0.6, Math.min(4.5, next));
        if (zoom <= 1) {
          panX = 0;
          panY = 0;
        }
        applyTransform();
      };

      stage?.addEventListener(
        'wheel',
        (e) => {
          e.preventDefault();
          const factor = e.deltaY < 0 ? 1.16 : 0.86;
          setZoom(zoom * factor);
        },
        { passive: false }
      );

      stage?.addEventListener('pointerdown', (e) => {
        dragging = true;
        dragStartX = e.clientX;
        dragStartY = e.clientY;
        panStartX = panX;
        panStartY = panY;
        stage.classList.add('dragging');
        stage.setPointerCapture(e.pointerId);
      });

      stage?.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        panX = panStartX + (e.clientX - dragStartX);
        panY = panStartY + (e.clientY - dragStartY);
        applyTransform();
      });

      const endDrag = () => {
        dragging = false;
        stage?.classList.remove('dragging');
      };
      stage?.addEventListener('pointerup', endDrag);
      stage?.addEventListener('pointercancel', endDrag);

      this.uiLayer.querySelector('#lb-in')?.addEventListener('click', () => setZoom(zoom * 1.25));
      this.uiLayer.querySelector('#lb-out')?.addEventListener('click', () => setZoom(zoom * 0.8));
      this.uiLayer.querySelector('#lb-reset')?.addEventListener('click', () => {
        zoom = 1;
        panX = 0;
        panY = 0;
        applyTransform();
      });
      this.uiLayer.querySelector('#lb-prev')?.addEventListener('click', () => {
        idx = (idx + slides.length - 1) % slides.length;
        zoom = 1.15;
        panX = 0;
        panY = 0;
        renderView();
      });
      this.uiLayer.querySelector('#lb-next')?.addEventListener('click', () => {
        idx = (idx + 1) % slides.length;
        zoom = 1.15;
        panX = 0;
        panY = 0;
        renderView();
      });
      this.uiLayer.querySelector('#lb-close')?.addEventListener('click', () => this.closeModal());
    };

    renderView();
  }

  private renderGalleryModal(): void {
    this.uiLayer.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal-card">
          <div class="modal-header">
            <div class="modal-title">🖼️ ${this.t.galleryTitle}</div>
            <button class="btn" id="m-close">${this.t.close}</button>
          </div>
          <p class="hero-desc" style="margin-bottom:14px;">${this.t.galleryDesc}</p>
          <div class="gallery-grid">
            <div class="gallery-item" data-lb="0" style="cursor:zoom-in;">
              <img src="./assets/scans/menu-2023.png" alt="Original Main Menu Sketch" />
              <strong>Original Main Menu Sketch</strong>
              <span class="settings-sub">PLAY, EVENT, Gear, Avatar & Dotted Grass</span>
            </div>
            <div class="gallery-item" data-lb="1" style="cursor:zoom-in;">
              <img src="./assets/scans/level-2023.png" alt="Original Level Design Sketch" />
              <strong>Original Level Design Sketch</strong>
              <span class="settings-sub">10 Stairs, Arched Cliff, Chasm & Wavy Rail</span>
            </div>
            <div class="gallery-item" data-lb="2" style="cursor:zoom-in;">
              <img src="./assets/scans/characters-2023.png" alt="Original Heroes Sketch" />
              <strong>Original Hero Trio Sketch</strong>
              <span class="settings-sub">Crowned Reaper, Solaris Angel & Pyro-Glitch</span>
            </div>
          </div>
        </div>
      </div>
    `;
    this.uiLayer.querySelectorAll<HTMLElement>('[data-lb]').forEach((el) => {
      el.addEventListener('click', () => this.openLightbox(Number(el.dataset.lb)));
    });
    this.uiLayer.querySelector('#m-close')?.addEventListener('click', () => this.closeModal());
  }

  private renderTitleEditModal(): void {
    this.uiLayer.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal-card" style="width:min(460px,92vw);">
          <div class="modal-header">
            <div class="modal-title">${this.t.editTitlePrompt}</div>
            <button class="btn" id="m-close">${this.t.close}</button>
          </div>
          <input class="title-input" id="m-title-input" maxlength="28" value="${this.saved.customTitle.replace(/"/g, '&quot;')}" />
          <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:16px;">
            <button class="btn btn-primary" id="m-save">${this.t.save}</button>
          </div>
        </div>
      </div>
    `;
    const input = this.uiLayer.querySelector<HTMLInputElement>('#m-title-input');
    input?.focus();
    input?.select();
    const commit = () => {
      const val = input?.value.trim();
      if (val) {
        this.saved.customTitle = val.toUpperCase();
        saveData(this.saved);
      }
      this.closeModal();
    };
    this.uiLayer.querySelector('#m-save')?.addEventListener('click', commit);
    this.uiLayer.querySelector('#m-close')?.addEventListener('click', () => this.closeModal());
    input?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') commit();
    });
  }

  private renderDefeatModal(): void {
    const isFr = this.saved.language === 'fr';
    this.uiLayer.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal-card" style="text-align:center;width:min(420px,92vw);">
          <div class="modal-title" style="color:#ff4d8d;margin-bottom:6px;">${this.t.defeatTitle}</div>
          <p class="hero-desc" style="margin-bottom:16px;">${
            isFr ? 'Pas grave, on recommence ?' : 'No worries, go again?'
          }</p>
          <div style="display:flex;flex-direction:column;gap:10px;">
            <button class="btn btn-primary" id="m-retry">${isFr ? 'Rejouer' : 'Play again'}</button>
            <button class="btn" id="m-defeat-menu">⌂ ${isFr ? 'Menu principal' : 'Main menu'}</button>
          </div>
        </div>
      </div>
    `;
    this.input.setTouchVisible(false);
    this.uiLayer.querySelector('#m-retry')?.addEventListener('click', () => this.startRun(this.mode));
    this.uiLayer.querySelector('#m-defeat-menu')?.addEventListener('click', () => this.returnToMenu());
  }

  private renderPauseModal(): void {
    const isFr = this.saved.language === 'fr';
    this.uiLayer.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal-card" style="text-align:center;width:min(420px,92vw);">
          <div class="modal-title" style="margin-bottom:6px;">PAUSE</div>
          <p class="hero-desc" style="margin-bottom:16px;">${
            isFr ? 'Le jeu est en pause.' : 'The game is paused.'
          }</p>
          <div style="display:flex;flex-direction:column;gap:10px;">
            <button class="btn btn-primary" id="m-resume">${isFr ? 'Reprendre' : 'Resume'}</button>
            <button class="btn" id="m-restart">${isFr ? 'Recommencer la page' : 'Restart this page'}</button>
            <button class="btn" id="m-pause-help">? ${isFr ? 'Aide & contrôles' : 'Help & controls'}</button>
            <button class="btn" id="m-pause-menu">⌂ ${isFr ? 'Menu principal' : 'Main menu'}</button>
          </div>
        </div>
      </div>
    `;
    this.uiLayer.querySelector('#m-resume')?.addEventListener('click', () => this.closeModal());
    this.uiLayer.querySelector('#m-restart')?.addEventListener('click', () => this.startRun(this.mode));
    this.uiLayer.querySelector('#m-pause-help')?.addEventListener('click', () => this.openModal('help'));
    this.uiLayer.querySelector('#m-pause-menu')?.addEventListener('click', () => this.returnToMenu());
  }

  private renderHelpModal(): void {
    const isFr = this.saved.language === 'fr';
    const title = isFr ? '❓ Aide & Contrôles' : '❓ Help & Controls';
    this.uiLayer.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal-card">
          <div class="modal-header">
            <div class="modal-title">${title}</div>
            <button class="btn btn-primary" id="m-close">${isFr ? 'Retour au jeu' : 'Back to Game'}</button>
          </div>

          <div class="help-grid">
            <div class="help-panel">
              <h3>${isFr ? '🎮 Solo & Event Noël' : '🎮 Solo & Christmas Event'}</h3>
              <div class="ctrl-row"><span>${isFr ? 'Bouger' : 'Move'}</span><span><span class="kbd">A</span> <span class="kbd">D</span> / <span class="kbd">◀</span> <span class="kbd">▶</span></span></div>
              <div class="ctrl-row"><span>${isFr ? 'Sauter / Voler (Ange)' : 'Jump / Glide (Angel)'}</span><span><span class="kbd">Space</span> / <span class="kbd">W</span> / <span class="kbd">▲</span></span></div>
              <div class="ctrl-row"><span>${isFr ? 'Tirer rapide (Maintenir!)' : 'Rapid Shoot (Hold!)'}</span><span><span class="kbd">Click</span> / <span class="kbd">F</span> / <span class="kbd">Z</span></span></div>
              <div class="ctrl-row"><span>${isFr ? 'Attaque Spéciale' : 'Special Attack'}</span><span><span class="kbd">Right-Click</span> / <span class="kbd">G</span> / <span class="kbd">X</span></span></div>
              <div class="ctrl-row"><span>${isFr ? 'Dash (Invulnérable)' : 'Dash (Invulnerable)'}</span><span><span class="kbd">Shift</span></span></div>
              <div class="ctrl-row"><span>${isFr ? 'Rayon-X Dessins' : 'Sketch X-Ray Overlay'}</span><span><span class="kbd">TAB</span></span></div>
              <div class="ctrl-row"><span>${isFr ? 'Recommencer / Menu' : 'Instant Restart / Menu'}</span><span><span class="kbd">R</span> / <span class="kbd">ESC</span></span></div>
              ${
                this.input.touchActive
                  ? `<div class="ctrl-row"><span>${isFr ? 'Tactile' : 'Touch'}</span><span>${isFr ? 'joystick à gauche · boutons à droite · Pause en haut' : 'left stick · right buttons · Pause up top'}</span></div>`
                  : ''
              }
            </div>

            <div class="help-panel">
              <h3>${isFr ? '⚔️ Duel 1v1 (Simon vs Papa)' : '⚔️ 1v1 Couch Duel (Simon vs Dad)'}</h3>
              <div class="ctrl-row"><strong>P1 (Simon) — ${isFr ? 'Bouger / Sauter' : 'Move / Jump'}</strong><span><span class="kbd">W</span> <span class="kbd">A</span> <span class="kbd">D</span></span></div>
              <div class="ctrl-row"><span>P1 — ${isFr ? 'Tirer (Maintenir!)' : 'Shoot (Hold!)'}</span><span><span class="kbd">F</span></span></div>
              <div class="ctrl-row"><span>P1 — ${isFr ? 'Spécial / Dash' : 'Special / Dash'}</span><span><span class="kbd">G</span> / <span class="kbd">L-Shift</span></span></div>
              <div class="ctrl-row" style="margin-top:8px;"><strong>P2 (${isFr ? 'Papa' : 'Dad'}) — ${isFr ? 'Bouger / Sauter' : 'Move / Jump'}</strong><span><span class="kbd">◀</span> <span class="kbd">▲</span> <span class="kbd">▶</span></span></div>
              <div class="ctrl-row"><span>P2 — ${isFr ? 'Tirer (Maintenir!)' : 'Shoot (Hold!)'}</span><span><span class="kbd">Enter</span> / <span class="kbd">K</span> / <span class="kbd">,</span></span></div>
              <div class="ctrl-row"><span>P2 — ${isFr ? 'Spécial / Dash' : 'Special / Dash'}</span><span><span class="kbd">.</span> / <span class="kbd">L</span> &nbsp;·&nbsp; <span class="kbd">R-Shift</span></span></div>
            </div>
          </div>

          <div class="help-panel">
            <h3>${isFr ? '💡 Comment Jouer & Astuces' : '💡 How to Play & Tips'}</h3>
            <p class="hero-desc">
              ${
                isFr
                  ? '• <b>Grimpe les 10 marches</b> musicales, saute sur le <b>rail ondulé lumineux</b> pour traverser le gouffre à toute vitesse, puis bats les <b>3 Boss du Sommet</b>!<br/>• <b>Maintiens</b> le bouton de tir pour tirer en rafale. Tu récupères +35 PV entre chaque boss.<br/>• <b>Manettes Xbox / PS5</b> supportées automatiquement (Manette 1 = Simon, Manette 2 = Papa)!'
                  : '• <b>Climb the 10 musical stairs</b>, jump onto the <b>glowing wavy rail</b> to grind across the chasm at high speed, then defeat all <b>3 Summit Bosses</b>!<br/>• <b>Hold</b> your Shoot button for rapid auto-fire. You heal +35 HP after each boss.<br/>• <b>Xbox / PS5 Gamepads</b> work plug-and-play (Gamepad 1 = Simon, Gamepad 2 = Dad)!'
              }
            </p>
          </div>
        </div>
      </div>
    `;
    this.uiLayer.querySelector('#m-close')?.addEventListener('click', () => this.closeModal());
  }

  private renderVictoryModal(): void {
    const title =
      this.mode === 'duel'
        ? `${this.t.duelVictoryTitle} — ${this.victoryWinner}`
        : this.mode === 'christmas'
          ? this.t.christmasVictoryTitle
          : this.t.victoryTitle;

    const rank =
      this.runTimeMs < 38000 ? 'SSS' : this.runTimeMs < 55000 ? 'S' : this.runTimeMs < 80000 ? 'A' : 'B';

    const hasNextPage =
      (this.mode === 'campaign' || this.mode === 'coop') &&
      this.currentLevelIdx < LEVEL_METAS.length - 1;
    const isFr = this.saved.language === 'fr';
    const nextLabel = isFr
      ? `Page Suivante (${this.currentLevelIdx + 2}/${LEVEL_METAS.length}) ▶`
      : `Next Page (${this.currentLevelIdx + 2}/${LEVEL_METAS.length}) ▶`;

    this.uiLayer.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal-card" style="text-align:center;width:min(540px,94vw);">
          <div class="modal-title" style="color:#fde047;margin-bottom:8px;">🏆 ${title}</div>
          <p class="hero-desc" style="margin-bottom:14px;">${this.t.victoryNote}</p>
          ${
            this.mode !== 'duel'
              ? `<div style="font-size:2rem;font-weight:900;margin:10px 0;color:#38bdf8;">${formatTime(this.runTimeMs)} · RANK ${rank}</div>`
              : `<div style="font-size:1.6rem;font-weight:900;margin:10px 0;color:#fde047;">SIMON ${this.duelScores.p1} — ${this.duelScores.p2} DAD</div>`
          }
          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:18px;">
            ${hasNextPage ? `<button class="btn btn-primary" id="m-next">${nextLabel}</button>` : ''}
            <button class="btn btn-gold" id="m-card">📸 ${this.t.downloadCard}</button>
            <button class="btn" id="m-again">${this.t.playAgain}</button>
            <button class="btn" id="m-menu">${this.t.backToMenu}</button>
          </div>
        </div>
      </div>
    `;

    this.uiLayer.querySelector('#m-next')?.addEventListener('click', () => this.startRun(this.mode, this.currentLevelIdx + 1));
    this.uiLayer.querySelector('#m-card')?.addEventListener('click', () => this.downloadVictoryCard(rank));
    this.uiLayer.querySelector('#m-again')?.addEventListener('click', () => this.startRun(this.mode, this.currentLevelIdx));
    this.uiLayer.querySelector('#m-menu')?.addEventListener('click', () => this.returnToMenu());
  }

  private downloadVictoryCard(rank: string): void {
    const c = document.createElement('canvas');
    c.width = 900;
    c.height = 520;
    const g = c.getContext('2d');
    if (!g) return;

    const bg = g.createLinearGradient(0, 0, 900, 520);
    bg.addColorStop(0, '#0f1224');
    bg.addColorStop(1, this.mode === 'christmas' ? '#1a362f' : '#26143d');
    g.fillStyle = bg;
    g.fillRect(0, 0, 900, 520);

    g.strokeStyle = '#fde047';
    g.lineWidth = 8;
    g.strokeRect(18, 18, 864, 484);

    g.fillStyle = '#fde047';
    g.font = '900 22px system-ui, sans-serif';
    g.fillText('CHRISTMAS EDITION · VICTORY TRADING CARD', 46, 68);

    g.fillStyle = '#ffffff';
    g.font = '900 44px system-ui, sans-serif';
    g.fillText(this.saved.customTitle, 46, 126);

    g.fillStyle = '#38bdf8';
    g.font = '800 30px monospace';
    g.fillText(
      this.mode === 'duel'
        ? `DUEL WINNER: ${this.victoryWinner}`
        : `TIME: ${formatTime(this.runTimeMs)}  ·  RANK ${rank}`,
      46,
      188
    );

    g.fillStyle = '#cbd5e1';
    g.font = '700 20px system-ui, sans-serif';
    g.fillText(`HERO: ${this.t.heroes[this.saved.selectedHero].name.toUpperCase()}`, 46, 236);
    g.fillText('Original Art Director: Simon (when you were young)', 46, 420);
    g.fillText('Lead Engineer: Dad', 46, 456);

    // Draw hero portrait onto the card
    const portrait = createFighter('p1', this.saved.selectedHero, 680, 210, -1);
    g.save();
    g.translate(700, 260);
    g.scale(2.8, 2.8);
    g.translate(-portrait.x - portrait.w / 2, -portrait.y - portrait.h / 2);
    drawHero(g, portrait, 0, { christmas: this.mode === 'christmas' });
    g.restore();

    const a = document.createElement('a');
    a.download = `simon-sketchbook-victory.png`;
    a.href = c.toDataURL('image/png');
    a.click();
  }
}
