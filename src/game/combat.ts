import type { SoundEngine } from './audio';
import type { EffectsManager } from './effects';
import { getWavyRailY, type LevelData } from './level';
import {
  HERO_DEFS,
  type ControlState,
  type Difficulty,
  type Fighter,
  type HeroId,
  type Minion,
  type Platform,
  type Projectile,
} from './types';

let nextProjId = 1;

export function createFighter(
  slot: Fighter['slot'],
  hero: HeroId,
  x: number,
  y: number,
  facing: 1 | -1,
  opts: { maxHp?: number; isShadowMirror?: boolean } = {}
): Fighter {
  const def = HERO_DEFS[hero];
  const maxHp = opts.maxHp ?? def.maxHp;
  return {
    slot,
    hero,
    x,
    y,
    w: 34,
    h: 56,
    vx: 0,
    vy: 0,
    facing,
    hp: maxHp,
    maxHp,
    onGround: false,
    coyoteTimer: 0,
    jumpBuffer: 0,
    jumpsLeft: hero === 'angel' ? 3 : 2,
    gliding: false,
    grindingRail: false,
    dashTimer: 0,
    dashCooldown: 0,
    attackTimer: 0,
    attackCooldown: 0,
    specialCooldown: 0,
    invulnTimer: 0,
    hitFlash: 0,
    crownDroppedTimer: 0,
    isShadowMirror: opts.isShadowMirror,
    bossPhase: 1,
    aiTimer: 0.7,
    aiState: 'chase',
    animTime: 0,
  };
}

export function updateFighterPhysics(
  f: Fighter,
  ctrl: ControlState,
  platforms: Platform[],
  level: LevelData | null,
  dt: number,
  time: number,
  sound: SoundEngine,
  effects: EffectsManager,
  onStepReached?: (stepIdx: number) => void,
  gravityMult = 1
): void {
  const def = HERO_DEFS[f.hero];
  f.animTime += dt;
  f.dashCooldown = Math.max(0, f.dashCooldown - dt);
  f.attackTimer = Math.max(0, f.attackTimer - dt);
  f.attackCooldown = Math.max(0, f.attackCooldown - dt);
  f.specialCooldown = Math.max(0, f.specialCooldown - dt);
  f.invulnTimer = Math.max(0, f.invulnTimer - dt);
  f.hitFlash = Math.max(0, f.hitFlash - dt);
  f.crownDroppedTimer = Math.max(0, f.crownDroppedTimer - dt);

  if (ctrl.jumpPressed) {
    f.jumpBuffer = 0.12;
  } else {
    f.jumpBuffer = Math.max(0, f.jumpBuffer - dt);
  }

  // Dash initiation
  if (ctrl.dashPressed && f.dashCooldown <= 0) {
    f.dashTimer = 0.16;
    f.dashCooldown = f.hero === 'flame' ? 0.55 : 0.75;
    f.invulnTimer = Math.max(f.invulnTimer, 0.22);
    const dir = ctrl.right ? 1 : ctrl.left ? -1 : f.facing;
    f.facing = dir;
    f.vx = dir * (f.hero === 'flame' ? 820 : 720);
    f.vy = 0;
    sound.playDash();
    effects.burst(f.x + f.w / 2, f.y + f.h / 2, def.accent, 10, 180, 'square');
  }

  // Horizontal velocity
  if (f.dashTimer > 0) {
    f.dashTimer = Math.max(0, f.dashTimer - dt);
    if (f.hero === 'flame' && Math.random() < 0.65) {
      effects.burst(f.x + f.w / 2, f.y + f.h / 2, '#ff5a1f', 2, 60, 'square');
    }
  } else {
    const move = (ctrl.right ? 1 : 0) - (ctrl.left ? 1 : 0);
    if (move !== 0) {
      f.facing = move > 0 ? 1 : -1;
    }
    const targetVx = move * def.speed;
    const accel = f.onGround ? 18 : 11;
    f.vx += (targetVx - f.vx) * Math.min(1, accel * dt);
  }

  // Coyote time
  if (f.onGround || f.grindingRail) {
    f.coyoteTimer = 0.11;
    f.jumpsLeft = f.hero === 'angel' ? 3 : 2;
  } else {
    f.coyoteTimer = Math.max(0, f.coyoteTimer - dt);
  }

  // Jump execution
  if (f.jumpBuffer > 0 && (f.coyoteTimer > 0 || f.jumpsLeft > 0)) {
    const isAirJump = f.coyoteTimer <= 0;
    f.vy = -def.jumpForce * (isAirJump ? 0.92 : 1);
    f.onGround = false;
    f.grindingRail = false;
    f.coyoteTimer = 0;
    f.jumpBuffer = 0;
    f.jumpsLeft = Math.max(0, f.jumpsLeft - 1);
    sound.playJump();
    effects.burst(f.x + f.w / 2, f.y + f.h, '#e2e8f0', 6, 120, 'circle');
  }

  // Variable jump height (short hop when releasing jump early)
  if (!ctrl.jump && f.vy < -220) {
    f.vy *= 0.88;
  }

  // Angel wing glide
  f.gliding = f.hero === 'angel' && !f.onGround && ctrl.jump && f.vy > 30;
  const gravity = (f.dashTimer > 0 ? 0 : f.gliding ? 320 : 1480) * gravityMult;
  f.vy = Math.min(f.gliding ? 165 : 920, f.vy + gravity * dt);

  // Move X & resolve solid wall collisions
  const prevY = f.y;
  f.x += f.vx * dt;
  if (level) {
    f.x = Math.max(8, Math.min(level.worldWidth - f.w - 8, f.x));
  }

  // Move Y & resolve platforms (one-way landing on upper/stairs, solid top on cliffs)
  f.y += f.vy * dt;
  f.onGround = false;
  f.grindingRail = false;

  for (const p of platforms) {
    const horizOverlap = f.x + f.w - 4 > p.x && f.x + 4 < p.x + p.w;
    if (!horizOverlap) continue;

    const wasAbove = prevY + f.h <= p.y + 18;
    if (f.vy >= 0 && wasAbove && f.y + f.h >= p.y) {
      if (p.kind === 'bounce') {
        f.y = p.y - f.h;
        f.vy = -880;
        f.onGround = false;
        f.jumpsLeft = f.hero === 'angel' ? 3 : 2;
        sound.playJump();
        sound.playStepNote(8);
        effects.burst(f.x + f.w / 2, p.y, '#4ade80', 14, 240, 'square');
        effects.spawnPopup(f.x + f.w / 2, p.y - 16, 'BOING!', '#4ade80', 1.1);
        continue;
      }
      f.y = p.y - f.h;
      f.vy = 0;
      f.onGround = true;
      if (p.kind === 'moving') {
        f.x += p.dx ?? 0;
        f.y += p.dy ?? 0;
      }
      if (p.kind === 'stair' && p.stepIndex !== undefined && onStepReached) {
        onStepReached(p.stepIndex);
      }
    }
  }

  // Wavy Rail grinding (supports single or twin sky-rails!)
  if (level && !f.onGround && f.vy >= -40) {
    const cx = f.x + f.w / 2;
    for (const rail of level.wavyRails) {
      if (cx >= rail.startX && cx <= rail.endX) {
        const railY = getWavyRailY(rail, cx, time);
        if (Math.abs(f.y + f.h - railY) < 22) {
          f.y = railY - f.h;
          f.vy = 0;
          f.grindingRail = true;
          f.vx = Math.max(f.vx, 440);
          if (Math.random() < 0.5) {
            effects.burst(cx, railY, '#38bdf8', 2, 110, 'square');
          }
          break;
        }
      }
    }
  }
}

export function triggerHeroAttacks(
  f: Fighter,
  ctrl: ControlState,
  target: Fighter | null,
  projectiles: Projectile[],
  sound: SoundEngine,
  effects: EffectsManager,
  damageMult = 1
): void {
  const def = HERO_DEFS[f.hero];
  const cx = f.x + f.w / 2;
  const cy = f.y + f.h / 2;

  // Primary Attack (hold or tap for rapid auto-fire!)
  if ((ctrl.attack || ctrl.attackPressed) && f.attackCooldown <= 0) {
    f.attackTimer = 0.14;
    f.attackCooldown = f.hero === 'flame' ? 0.11 : f.hero === 'angel' ? 0.15 : 0.18;
    sound.playSlash(f.hero);

    // Melee strike check
    if (target && target.hp > 0 && target.invulnTimer <= 0) {
      const reach = f.hero === 'reaper' ? 78 : f.hero === 'angel' ? 68 : 56;
      const dx = target.x + target.w / 2 - cx;
      const dy = Math.abs(target.y + target.h / 2 - cy);
      if (Math.sign(dx || f.facing) === f.facing && Math.abs(dx) <= reach && dy <= 52) {
        const dmg = Math.round((f.hero === 'reaper' ? 22 : f.hero === 'angel' ? 16 : 13) * damageMult);
        applyDamage(target, dmg, f.facing, sound, effects, f.hero === 'reaper' ? 'SLASH!' : f.hero === 'angel' ? 'ZAP!' : 'BURN!');
      }
    }

    // Primary ranged component
    if (f.hero === 'reaper') {
      projectiles.push({
        id: nextProjId++,
        owner: f.slot,
        hero: f.hero,
        x: cx + f.facing * 26,
        y: cy - 2,
        vx: f.facing * 520,
        vy: 0,
        radius: 18,
        damage: Math.round(14 * damageMult),
        life: 0.42,
        maxLife: 0.42,
        kind: 'scythe_wave',
        color: def.accent,
      });
    } else if (f.hero === 'angel') {
      projectiles.push({
        id: nextProjId++,
        owner: f.slot,
        hero: f.hero,
        x: cx + f.facing * 28,
        y: cy - 6,
        vx: f.facing * 720,
        vy: 0,
        radius: 14,
        damage: Math.round(13 * damageMult),
        life: 0.55,
        maxLife: 0.55,
        kind: 'spear_beam',
        color: '#38bdf8',
      });
    } else {
      projectiles.push({
        id: nextProjId++,
        owner: f.slot,
        hero: f.hero,
        x: cx + f.facing * 22,
        y: cy + (Math.random() - 0.5) * 14,
        vx: f.facing * 600,
        vy: (Math.random() - 0.5) * 60,
        radius: 9,
        damage: Math.round(9 * damageMult),
        life: 0.48,
        maxLife: 0.48,
        kind: 'ember_square',
        color: '#ff5a1f',
      });
    }
  }

  // Special Ability (hold or tap when off cooldown)
  if ((ctrl.special || ctrl.specialPressed) && f.specialCooldown <= 0) {
    f.specialCooldown = f.hero === 'reaper' ? 1.15 : f.hero === 'angel' ? 1.25 : 1.05;
    sound.playSpecial();

    if (f.hero === 'reaper') {
      // Scythe Grapple Lunge + heavy shockwave
      f.vx = f.facing * 680;
      f.vy = -210;
      f.attackTimer = 0.25;
      effects.burst(cx, cy, '#e0aaff', 14, 240, 'square');
      projectiles.push({
        id: nextProjId++,
        owner: f.slot,
        hero: f.hero,
        x: cx + f.facing * 28,
        y: cy,
        vx: f.facing * 600,
        vy: 0,
        radius: 26,
        damage: Math.round(24 * damageMult),
        life: 0.55,
        maxLife: 0.55,
        kind: 'scythe_wave',
        color: '#c084fc',
      });
    } else if (f.hero === 'angel') {
      // Split-Halo Boomerang
      projectiles.push({
        id: nextProjId++,
        owner: f.slot,
        hero: f.hero,
        x: cx + f.facing * 26,
        y: cy - 10,
        vx: f.facing * 560,
        vy: 0,
        radius: 17,
        damage: Math.round(20 * damageMult),
        life: 1.25,
        maxLife: 1.25,
        kind: 'halo_boomerang',
        returning: false,
        color: '#fde047',
      });
    } else {
      // Homing Pixel-Square Burst (4 squares from Simon's drawing!)
      for (let i = 0; i < 4; i++) {
        const angle = (i - 1.5) * 0.28 + (f.facing === 1 ? 0 : Math.PI);
        projectiles.push({
          id: nextProjId++,
          owner: f.slot,
          hero: f.hero,
          x: cx + f.facing * 16,
          y: cy - 8 + (i - 1.5) * 10,
          vx: Math.cos(angle) * 460,
          vy: Math.sin(angle) * 460,
          radius: 9,
          damage: Math.round(9 * damageMult),
          life: 1.1,
          maxLife: 1.1,
          kind: 'ember_square',
          color: '#ffd166',
        });
      }
    }
  }
}

export function applyDamage(
  target: Fighter,
  damage: number,
  knockDir: number,
  sound: SoundEngine,
  effects: EffectsManager,
  word = 'HIT!'
): void {
  target.hp = Math.max(0, target.hp - damage);
  target.hitFlash = 0.14;
  target.invulnTimer = Math.max(target.invulnTimer, target.slot === 'boss' ? 0.1 : 0.42);
  target.vx = knockDir * (target.slot === 'boss' ? 180 : 280);
  target.vy = -220;

  if (target.hero === 'reaper' && damage >= 14) {
    target.crownDroppedTimer = 1.6;
  }

  const heavy = damage >= 18;
  sound.playHit(heavy);
  effects.hitstop(heavy ? 0.055 : 0.025);
  effects.shake(heavy ? 9 : 4.5, heavy ? 0.2 : 0.12);
  effects.burst(
    target.x + target.w / 2,
    target.y + target.h / 2,
    heavy ? '#fde047' : '#ff4d8d',
    heavy ? 16 : 9,
    heavy ? 280 : 180,
    'square'
  );
  effects.spawnPopup(
    target.x + target.w / 2,
    target.y - 10,
    `${word} -${damage}`,
    heavy ? '#fde047' : '#f8fafc',
    heavy ? 1.15 : 0.9
  );
}

export function updateProjectiles(
  projectiles: Projectile[],
  fighters: Fighter[],
  dt: number,
  sound: SoundEngine,
  effects: EffectsManager,
  minions: Minion[] = [],
  coop = false
): void {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.life -= dt;
    if (p.life <= 0) {
      projectiles.splice(i, 1);
      continue;
    }

    // Boomerang return logic
    if (p.kind === 'halo_boomerang' && p.life < p.maxLife * 0.55) {
      const owner = fighters.find((f) => f.slot === p.owner);
      if (owner) {
        const dx = owner.x + owner.w / 2 - p.x;
        const dy = owner.y + owner.h / 2 - p.y;
        const dist = Math.hypot(dx, dy) || 1;
        p.vx += (dx / dist) * 1800 * dt;
        p.vy += (dy / dist) * 1800 * dt;
        if (dist < 26) {
          projectiles.splice(i, 1);
          continue;
        }
      }
    }

    // Gentle homing for Flame Glitch pixel squares
    if (p.kind === 'ember_square') {
      const enemy = fighters.find((f) => {
        if (f.slot === p.owner || f.hp <= 0) return false;
        if (coop && p.owner !== 'boss' && f.slot !== 'boss') return false;
        return true;
      });
      if (enemy) {
        const dx = enemy.x + enemy.w / 2 - p.x;
        const dy = enemy.y + enemy.h / 2 - p.y;
        const dist = Math.hypot(dx, dy) || 1;
        p.vx += (dx / dist) * 620 * dt;
        p.vy += (dy / dist) * 620 * dt;
      }
    }

    p.x += p.vx * dt;
    p.y += p.vy * dt;

    // Hit checks against fighters
    let consumed = false;
    for (const f of fighters) {
      if (f.slot === p.owner || f.hp <= 0 || f.invulnTimer > 0) continue;
      if (coop && p.owner !== 'boss' && f.slot !== 'boss') continue;
      const cx = f.x + f.w / 2;
      const cy = f.y + f.h / 2;
      if (Math.abs(cx - p.x) < f.w * 0.55 + p.radius && Math.abs(cy - p.y) < f.h * 0.55 + p.radius) {
        const word =
          p.kind === 'halo_boomerang'
            ? 'HALO!'
            : p.kind === 'scythe_wave'
              ? 'REAP!'
              : p.kind === 'spear_beam'
                ? 'BEAM!'
                : 'ZAP!';
        applyDamage(f, p.damage, Math.sign(p.vx) || 1, sound, effects, word);
        if (p.kind !== 'halo_boomerang') {
          projectiles.splice(i, 1);
          consumed = true;
        }
        break;
      }
    }
    if (consumed) continue;

    // Hit checks against patrolling Doodle Minions (player projectiles only)
    if (p.owner !== 'boss') {
      for (let mIdx = minions.length - 1; mIdx >= 0; mIdx--) {
        const m = minions[mIdx];
        if (m.hp <= 0) continue;
        const mcx = m.x + m.w / 2;
        const mcy = m.y + m.h / 2;
        if (Math.abs(mcx - p.x) < m.w * 0.6 + p.radius && Math.abs(mcy - p.y) < m.h * 0.6 + p.radius) {
          m.hp -= p.damage;
          m.hitFlash = 0.12;
          sound.playHit(m.hp <= 0);
          effects.burst(mcx, mcy, m.color, m.hp <= 0 ? 14 : 6, m.hp <= 0 ? 220 : 120, 'square');
          if (m.hp <= 0) {
            effects.spawnPopup(mcx, m.y - 8, 'POP!', '#fde047', 1.0);
            minions.splice(mIdx, 1);
          }
          if (p.kind !== 'halo_boomerang') {
            projectiles.splice(i, 1);
          }
          break;
        }
      }
    }
  }
}

export function updateMinions(
  minions: Minion[],
  player: Fighter,
  dt: number,
  sound: SoundEngine,
  effects: EffectsManager
): void {
  for (const m of minions) {
    if (m.hp <= 0) continue;
    m.hitFlash = Math.max(0, m.hitFlash - dt);
    m.x += m.vx * dt;
    if (m.x < m.minX) {
      m.x = m.minX;
      m.vx = Math.abs(m.vx);
    } else if (m.x + m.w > m.maxX) {
      m.x = m.maxX - m.w;
      m.vx = -Math.abs(m.vx);
    }

    // Contact bump damage against player
    if (player.invulnTimer <= 0 && player.dashTimer <= 0) {
      const overlapX = Math.abs(player.x + player.w / 2 - (m.x + m.w / 2)) < (player.w + m.w) * 0.42;
      const overlapY = Math.abs(player.y + player.h / 2 - (m.y + m.h / 2)) < (player.h + m.h) * 0.42;
      if (overlapX && overlapY) {
        applyDamage(player, 10, Math.sign(player.x - m.x) || 1, sound, effects, 'BUMP!');
      }
    }
  }
}

export function computeBossAI(
  boss: Fighter,
  player: Fighter,
  dt: number,
  difficulty: Difficulty,
  christmas: boolean
): ControlState {
  const ctrl: ControlState = {
    left: false,
    right: false,
    jump: false,
    jumpPressed: false,
    attack: false,
    attackPressed: false,
    special: false,
    specialPressed: false,
    dash: false,
    dashPressed: false,
  };

  const speedBoost = (difficulty === 'nightmare' ? 1.3 : 1) * (christmas ? 1.25 : 1) * (boss.bossPhase === 2 ? 1.2 : 1);
  const dx = player.x - boss.x;
  const dist = Math.abs(dx);
  boss.facing = dx >= 0 ? 1 : -1;
  boss.aiTimer = (boss.aiTimer ?? 0.6) - dt * speedBoost;

  // Keep boss safely on the summit arena
  if (boss.x < 1920) {
    ctrl.right = true;
    if (boss.onGround) ctrl.jumpPressed = true;
    return ctrl;
  }
  if (boss.x > 2600) {
    ctrl.left = true;
    return ctrl;
  }

  if (boss.aiState === 'windup') {
    if ((boss.aiTimer ?? 0) <= 0) {
      boss.aiState = 'attack';
      boss.aiTimer = 0.25;
      if (dist > 150) {
        ctrl.specialPressed = true;
      } else {
        ctrl.attackPressed = true;
      }
    }
    return ctrl;
  }

  if (boss.aiState === 'attack') {
    if ((boss.aiTimer ?? 0) <= 0) {
      boss.aiState = 'recover';
      boss.aiTimer = difficulty === 'nightmare' ? 0.35 : 0.6;
    }
    return ctrl;
  }

  if (boss.aiState === 'recover') {
    if ((boss.aiTimer ?? 0) <= 0) {
      boss.aiState = 'chase';
      boss.aiTimer = 0.7;
    }
    return ctrl;
  }

  // Chase state
  if (dist > 95) {
    ctrl.left = dx < 0;
    ctrl.right = dx > 0;
  }
  if (player.y + 40 < boss.y && boss.onGround && Math.random() < 0.05) {
    ctrl.jumpPressed = true;
  }
  if (dist > 260 && boss.dashCooldown <= 0 && Math.random() < 0.03 * speedBoost) {
    ctrl.dashPressed = true;
  }

  if ((boss.aiTimer ?? 0) <= 0) {
    boss.aiState = 'windup';
    boss.aiTimer = difficulty === 'nightmare' ? 0.24 : 0.38;
    boss.aiTelegraph = dist > 150 ? '!' : '⚡';
  }

  return ctrl;
}
