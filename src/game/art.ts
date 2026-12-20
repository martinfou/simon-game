import { getLavaY, getWavyRailY, type LevelData } from './level';
import { HERO_DEFS, type Fighter, type Minion, type Projectile } from './types';

function wobble(seed: number, boilFrame: number, amount = 1.6): number {
  const s = Math.sin(seed * 12.9898 + boilFrame * 78.233) * 43758.5453;
  return ((s - Math.floor(s)) * 2 - 1) * amount;
}

export function drawWobblyRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  boil: number,
  seed: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + wobble(seed + 1, boil), y + wobble(seed + 2, boil));
  ctx.lineTo(x + w + wobble(seed + 3, boil), y + wobble(seed + 4, boil));
  ctx.lineTo(x + w + wobble(seed + 5, boil), y + h + wobble(seed + 6, boil));
  ctx.lineTo(x + wobble(seed + 7, boil), y + h + wobble(seed + 8, boil));
  ctx.closePath();
}

export function drawHero(
  ctx: CanvasRenderingContext2D,
  f: Fighter,
  time: number,
  opts: {
    christmas?: boolean;
    graphite?: boolean;
    label?: string;
    bigHead?: boolean;
    rainbow?: boolean;
  } = {}
): void {
  const boil = Math.floor(time * 6);
  const def = HERO_DEFS[f.hero];
  const isGraphite = Boolean(opts.graphite);
  const isShadow = Boolean(f.isShadowMirror);
  const isChristmas = Boolean(opts.christmas);
  const rainbowColor = `hsl(${Math.floor((time * 220) % 360)}, 92%, 62%)`;

  const primary = opts.rainbow ? rainbowColor : isGraphite ? '#27272a' : isShadow ? '#181028' : def.color;
  const accent = opts.rainbow ? '#ffffff' : isGraphite ? '#52525b' : isShadow ? '#ff006e' : def.accent;
  const stroke = isGraphite ? '#18181b' : f.hitFlash > 0 ? '#ffffff' : isShadow ? '#ff4d8d' : '#f8fafc';

  ctx.save();
  ctx.translate(f.x + f.w / 2, f.y + f.h / 2);

  // Dash trail / ghost alpha
  if (f.dashTimer > 0) {
    ctx.globalAlpha = 0.72;
  } else if (f.invulnTimer > 0 && Math.floor(time * 20) % 2 === 0) {
    ctx.globalAlpha = 0.55;
  }

  ctx.scale(f.facing, 1);

  // Subtle squash & stretch
  const runBob = f.onGround && Math.abs(f.vx) > 25 ? Math.sin(time * 16) * 2.5 : 0;
  ctx.translate(0, runBob);

  // Neon aura glow
  if (!isGraphite) {
    ctx.shadowColor = isShadow ? '#ff006e' : def.color;
    ctx.shadowBlur = f.attackTimer > 0 ? 22 : 12;
  }

  ctx.lineWidth = 2.4;
  ctx.strokeStyle = stroke;
  ctx.fillStyle = f.hitFlash > 0 ? '#ffffff' : primary;

  // === ANGEL WINGS (behind body) ===
  if (f.hero === 'angel') {
    const flap = f.gliding ? Math.sin(time * 22) * 14 : Math.sin(time * 5) * 4;
    ctx.save();
    ctx.fillStyle = isGraphite ? '#e4e4e7' : isShadow ? '#3b0764' : '#e0f2fe';
    ctx.strokeStyle = stroke;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.beginPath();
      ctx.moveTo(8, -8);
      ctx.quadraticCurveTo(32, -30 + flap, 36, -6 + flap);
      ctx.quadraticCurveTo(32, 8 + flap * 0.5, 22, 12);
      ctx.quadraticCurveTo(16, 6, 8, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  // === BLOCKY LEGS (Roblox R6 silhouette from Simon's drawing) ===
  const legSwing = f.onGround && Math.abs(f.vx) > 25 ? Math.sin(time * 16) * 6 : 0;
  for (const [idx, lx] of [-10, 2].entries()) {
    const offY = idx === 0 ? legSwing : -legSwing;
    drawWobblyRect(ctx, lx, 10 + offY * 0.25, 9, 19, boil, idx * 10 + 1);
    ctx.fill();
    ctx.stroke();
    // Criss-cross leg wraps (Reaper & Angel)
    if (f.hero !== 'flame') {
      ctx.beginPath();
      ctx.moveTo(lx, 12);
      ctx.lineTo(lx + 9, 27);
      ctx.moveTo(lx + 9, 12);
      ctx.lineTo(lx, 27);
      ctx.stroke();
    }
  }

  // === BLOCKY TORSO ===
  drawWobblyRect(ctx, -13, -12, 26, 23, boil, 30);
  ctx.fill();
  ctx.stroke();

  // Torso details from Simon's sketch
  if (f.hero === 'reaper') {
    // Diamond chest emblem
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(6, 0);
    ctx.lineTo(0, 8);
    ctx.lineTo(-6, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (f.hero === 'angel') {
    // Ribbed/crossed armor lines
    ctx.strokeStyle = accent;
    ctx.beginPath();
    ctx.moveTo(-11, -7);
    ctx.lineTo(11, 7);
    ctx.moveTo(11, -7);
    ctx.lineTo(-11, 7);
    ctx.stroke();
    ctx.strokeStyle = stroke;
  } else if (f.hero === 'flame') {
    // Jagged fire chest pattern
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(-11, 10);
    ctx.lineTo(-6, -4);
    ctx.lineTo(0, 4);
    ctx.lineTo(6, -7);
    ctx.lineTo(11, 10);
    ctx.closePath();
    ctx.fill();
  }

  // === ARMS ===
  const swingAngle = f.attackTimer > 0 ? -1.1 + (0.22 - f.attackTimer) * 9.5 : 0;
  // Back arm
  drawWobblyRect(ctx, -19, -10, 6, 18, boil, 45);
  ctx.fillStyle = f.hitFlash > 0 ? '#ffffff' : primary;
  ctx.fill();
  ctx.stroke();

  // Front arm + Weapon
  ctx.save();
  ctx.translate(12, -6);
  ctx.rotate(swingAngle);
  drawWobblyRect(ctx, -2, -3, 7, 18, boil, 52);
  ctx.fillStyle = f.hitFlash > 0 ? '#ffffff' : primary;
  ctx.fill();
  ctx.stroke();

  // === WEAPONS ===
  if (f.hero === 'reaper') {
    // Giant curved scythe (candy-cane in Christmas mode!)
    ctx.strokeStyle = isChristmas ? '#ef4444' : '#cbd5e1';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(2, 16);
    ctx.lineTo(2, -32);
    ctx.stroke();
    if (isChristmas) {
      ctx.strokeStyle = '#ffffff';
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(2, 16);
      ctx.lineTo(2, -32);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // Curved blade
    ctx.fillStyle = isChristmas ? '#fef2f2' : accent;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(2, -31);
    ctx.quadraticCurveTo(26, -34, 28, -12);
    ctx.quadraticCurveTo(18, -22, 2, -22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (f.hero === 'angel') {
    // Long staff with glowing triangular sparking spear tip
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(3, 18);
    ctx.lineTo(3, -28);
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(3, -42);
    ctx.lineTo(-5, -26);
    ctx.lineTo(11, -26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Little spark pixels around spear tip (from Simon's drawing!)
    ctx.fillStyle = '#fde047';
    for (let s = 0; s < 3; s++) {
      const sx = 3 + Math.cos(time * 9 + s * 2.1) * 10;
      const sy = -36 + Math.sin(time * 9 + s * 2.1) * 8;
      ctx.fillRect(sx - 2, sy - 2, 4, 4);
    }
  }
  ctx.restore();

  // === HEAD / HOOD ===
  ctx.save();
  if (opts.bigHead) {
    ctx.translate(0, -14);
    ctx.scale(1.65, 1.65);
    ctx.translate(0, 14);
  }
  ctx.fillStyle = f.hitFlash > 0 ? '#ffffff' : primary;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2.4;

  if (f.hero === 'flame') {
    // Flame head + spiky fire crown + floating pixel squares
    drawWobblyRect(ctx, -10, -29, 20, 17, boil, 70);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(-11, -28);
    ctx.lineTo(-7, -40 - Math.sin(time * 18) * 3);
    ctx.lineTo(-2, -31);
    ctx.lineTo(3, -43 + Math.cos(time * 16) * 3);
    ctx.lineTo(7, -31);
    ctx.lineTo(11, -38);
    ctx.lineTo(11, -28);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Floating pixel squares orbiting body (signature detail from Simon's drawing!)
    ctx.fillStyle = isGraphite ? '#3f3f46' : '#ffd166';
    for (let i = 0; i < 6; i++) {
      const ang = time * 3.2 + (i * Math.PI * 2) / 6;
      const px = Math.cos(ang) * 24;
      const py = -4 + Math.sin(ang * 1.4) * 22;
      ctx.fillRect(px - 3, py - 3, 6, 6);
    }
  } else {
    // Hooded arch (Reaper & Angel)
    ctx.beginPath();
    ctx.moveTo(-12, -12);
    ctx.lineTo(-12, -24);
    ctx.quadraticCurveTo(0, -37, 12, -24);
    ctx.lineTo(12, -12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // === EYES ===
  ctx.fillStyle = isGraphite ? '#18181b' : '#ffffff';
  if (f.hero === 'reaper') {
    // Narrow intense eyes
    ctx.fillRect(-6, -23, 5, 3);
    ctx.fillRect(2, -23, 5, 3);
  } else {
    // Triangular eyes (from Simon's drawing!)
    for (const ex of [-5, 4]) {
      ctx.beginPath();
      ctx.moveTo(ex, -25);
      ctx.lineTo(ex - 3, -19);
      ctx.lineTo(ex + 3, -19);
      ctx.closePath();
      ctx.fill();
    }
  }

  // === HEADGEAR (Horns + Floating Crown / Split Halo / Santa Hat) ===
  if (f.hero === 'reaper') {
    // Little devil horns
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(-9, -30);
    ctx.lineTo(-13, -37);
    ctx.lineTo(-5, -33);
    ctx.moveTo(9, -30);
    ctx.lineTo(13, -37);
    ctx.lineTo(5, -33);
    ctx.fill();
    ctx.stroke();

    // Floating crown (hides briefly if dropped on hit!)
    if (f.crownDroppedTimer <= 0) {
      const cy = -41 + Math.sin(time * 6) * 2.5;
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = stroke;
      ctx.beginPath();
      ctx.moveTo(-9, cy + 5);
      ctx.lineTo(-9, cy - 3);
      ctx.lineTo(-4, cy + 1);
      ctx.lineTo(0, cy - 5);
      ctx.lineTo(4, cy + 1);
      ctx.lineTo(9, cy - 3);
      ctx.lineTo(9, cy + 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (f.hero === 'angel') {
    // Split floating halo (from Simon's drawing!)
    const hy = -39 + Math.sin(time * 5) * 2;
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(-5, hy, 7, Math.PI * 0.85, Math.PI * 1.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(5, hy, 7, Math.PI * 1.1, Math.PI * 2.15);
    ctx.stroke();
  }

  // Christmas Santa Hat!
  if (isChristmas) {
    ctx.save();
    ctx.translate(0, -33);
    ctx.fillStyle = '#dc2626';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-12, 0);
    ctx.quadraticCurveTo(0, -22, 16, -8);
    ctx.lineTo(12, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // White brim & pom-pom
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-13, -2, 26, 5);
    ctx.beginPath();
    ctx.arc(16, -8, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore(); // close bigHead transform

  ctx.restore();

  // Optional overhead label (e.g. P1 / P2 / BOSS)
  if (opts.label) {
    ctx.save();
    ctx.font = '800 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3.5;
    ctx.strokeText(opts.label, f.x + f.w / 2, f.y - 24);
    ctx.fillText(opts.label, f.x + f.w / 2, f.y - 24);
    ctx.restore();
  }
}

export function drawProjectile(ctx: CanvasRenderingContext2D, p: Projectile, time: number): void {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.shadowColor = p.color;
  ctx.shadowBlur = 16;

  if (p.kind === 'scythe_wave') {
    const dir = p.vx >= 0 ? 1 : -1;
    ctx.scale(dir, 1);
    ctx.strokeStyle = p.color;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.stroke();
  } else if (p.kind === 'halo_boomerang') {
    ctx.rotate(time * 16);
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius, 0.3, Math.PI * 1.7);
    ctx.stroke();
  } else if (p.kind === 'spear_beam') {
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.radius * 1.4, -4, p.radius * 2.8, 8);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-p.radius * 1.1, -2, p.radius * 2.2, 4);
  } else {
    // Ember square
    ctx.rotate(time * 10);
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.radius * 0.7, -p.radius * 0.7, p.radius * 1.4, p.radius * 1.4);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-p.radius * 0.7, -p.radius * 0.7, p.radius * 1.4, p.radius * 1.4);
  }

  ctx.restore();
}

export function drawLevelWorld(
  ctx: CanvasRenderingContext2D,
  level: LevelData,
  time: number,
  opts: {
    christmas: boolean;
    xray: boolean;
    levelScanImg: HTMLImageElement | null;
    highestStep: number;
  }
): void {
  const boil = Math.floor(time * 5);

  // Sky Rift (inspired by the paper tear at the top of Simon's 2023 character scan!)
  ctx.save();
  ctx.translate(2250, 95);
  ctx.rotate(-0.22);
  ctx.fillStyle = opts.christmas ? '#1e3a5f' : '#120826';
  ctx.strokeStyle = opts.christmas ? '#ffd166' : '#ff4d8d';
  ctx.lineWidth = 3;
  ctx.shadowColor = opts.christmas ? '#ffd166' : '#ff4d8d';
  ctx.shadowBlur = 24;
  ctx.beginPath();
  ctx.moveTo(-75, 0);
  ctx.lineTo(10, -24);
  ctx.lineTo(80, 10);
  ctx.lineTo(-10, 18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // X-Ray Sketch Mode (TAB) — OR persistent 180° upside-down drawing on Page 5!
  if ((opts.xray || level.meta.upsideDown) && opts.levelScanImg && opts.levelScanImg.complete) {
    ctx.save();
    ctx.globalAlpha = opts.xray ? 0.48 : 0.24;
    if (level.meta.upsideDown) {
      ctx.translate(120 + 2550 / 2, 40 + 740 / 2);
      ctx.rotate(Math.PI);
      ctx.drawImage(opts.levelScanImg, -2550 / 2, -740 / 2, 2550, 740);
    } else {
      ctx.drawImage(opts.levelScanImg, 120, 40, 2550, 740);
    }
    ctx.restore();
  }

  // Draw platforms
  for (const plat of level.platforms) {
    ctx.save();
    if (plat.kind === 'stair') {
      const lit = (plat.stepIndex ?? 0) <= opts.highestStep;
      const topColor = opts.christmas
        ? lit ? '#ffd166' : '#22c55e'
        : lit ? '#38bdf8' : '#7c5cff';
      const bodyGrad = ctx.createLinearGradient(plat.x, plat.y, plat.x, plat.y + plat.h);
      bodyGrad.addColorStop(0, opts.christmas ? '#1e3a3a' : '#1e2238');
      bodyGrad.addColorStop(1, '#090b12');

      drawWobblyRect(ctx, plat.x, plat.y, plat.w, plat.h, boil, (plat.stepIndex ?? 0) * 7 + 3);
      ctx.fillStyle = bodyGrad;
      ctx.fill();
      ctx.strokeStyle = topColor;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Glowing step cap
      ctx.fillStyle = topColor;
      ctx.shadowColor = topColor;
      ctx.shadowBlur = lit ? 16 : 6;
      ctx.fillRect(plat.x, plat.y, plat.w, 6);
    } else if (plat.kind === 'cliff') {
      // Arched bridge / cliff matching Simon's drawing
      ctx.fillStyle = opts.christmas ? '#1b2e3c' : '#1b1f34';
      ctx.strokeStyle = opts.christmas ? '#93c5fd' : '#a78bfa';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(plat.x, plat.y);
      ctx.lineTo(plat.x + plat.w, plat.y);
      ctx.lineTo(plat.x + plat.w, plat.y + plat.h);
      if (plat.w > 300) {
        // Big iconic arch cutout from level-2023.png!
        ctx.lineTo(plat.x + plat.w - 75, plat.y + plat.h);
        ctx.quadraticCurveTo(
          plat.x + plat.w * 0.5,
          plat.y + 45,
          plat.x + 75,
          plat.y + plat.h
        );
      }
      ctx.lineTo(plat.x, plat.y + plat.h);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Snow or neon top edge
      ctx.fillStyle = opts.christmas ? '#f8fafc' : '#c4b5fd';
      ctx.fillRect(plat.x, plat.y, plat.w, 7);
    } else if (plat.kind === 'summit') {
      ctx.fillStyle = opts.christmas ? '#1a2f2e' : '#1f1635';
      ctx.strokeStyle = opts.christmas ? '#ffd166' : '#ff4d8d';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(plat.x, plat.y);
      ctx.lineTo(plat.x + plat.w, plat.y);
      ctx.lineTo(plat.x + plat.w, plat.y + plat.h);
      ctx.lineTo(plat.x, plat.y + plat.h);
      ctx.quadraticCurveTo(plat.x + 55, plat.y + 110, plat.x, plat.y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = opts.christmas ? '#fef08a' : '#ff4d8d';
      ctx.shadowColor = opts.christmas ? '#ffd166' : '#ff4d8d';
      ctx.shadowBlur = 14;
      ctx.fillRect(plat.x, plat.y, plat.w, 7);
    } else if (plat.kind === 'moving') {
      // Glowing Moving Platform
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#38bdf8';
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 12;
      ctx.lineWidth = 2.5;
      drawWobblyRect(ctx, plat.x, plat.y, plat.w, plat.h, boil, plat.baseX ?? 12);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#fde047';
      ctx.fillRect(plat.x + 8, plat.y + 4, plat.w - 16, 4);
    } else if (plat.kind === 'bounce') {
      // Springy Neon Bounce Pad
      const pulse = 1 + Math.sin(time * 8) * 0.1;
      ctx.fillStyle = '#14532d';
      ctx.strokeStyle = '#4ade80';
      ctx.shadowColor = '#4ade80';
      ctx.shadowBlur = 16;
      ctx.lineWidth = 2.8;
      drawWobblyRect(ctx, plat.x, plat.y, plat.w, plat.h, boil, plat.x);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#86efac';
      ctx.font = `900 ${Math.round(14 * pulse)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('▲ ▲ ▲', plat.x + plat.w / 2, plat.y + 17);
    } else {
      // Floating upper ledge
      ctx.fillStyle = opts.christmas ? '#1e3a5f' : '#262946';
      ctx.strokeStyle = opts.christmas ? '#e2e8f0' : '#38bdf8';
      ctx.lineWidth = 2.5;
      drawWobblyRect(ctx, plat.x, plat.y, plat.w, plat.h, boil, plat.x * 0.01);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // Rideable Wavy Lightning/Wind Rails
  for (const rail of level.wavyRails) {
    ctx.save();
    ctx.strokeStyle = opts.christmas ? '#ffd166' : '#38bdf8';
    ctx.shadowColor = opts.christmas ? '#ffd166' : '#38bdf8';
    ctx.shadowBlur = 18;
    ctx.lineWidth = 5;
    ctx.beginPath();
    for (let x = rail.startX; x <= rail.endX; x += 14) {
      const y = getWavyRailY(rail, x, time);
      if (x === rail.startX) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  // Rising Pixel Lava (Pages 3 & 4!)
  if (level.meta.hasLava) {
    const lavaY = getLavaY(level, time);
    ctx.save();
    const lavaGrad = ctx.createLinearGradient(0, lavaY, 0, level.worldHeight + 60);
    lavaGrad.addColorStop(0, '#ff5a1f');
    lavaGrad.addColorStop(0.35, '#dc2626');
    lavaGrad.addColorStop(1, '#450a0a');
    ctx.fillStyle = lavaGrad;
    ctx.beginPath();
    ctx.moveTo(-100, level.worldHeight + 100);
    for (let x = -100; x <= level.worldWidth + 100; x += 36) {
      const wy = lavaY + Math.sin(x * 0.025 + time * 4) * 6;
      ctx.lineTo(x, wy);
    }
    ctx.lineTo(level.worldWidth + 100, level.worldHeight + 100);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }
}

export function drawMinion(ctx: CanvasRenderingContext2D, m: Minion, time: number): void {
  const boil = Math.floor(time * 6);
  const hop = m.kind === 'hopper' ? Math.abs(Math.sin(time * 7 + m.id)) * 12 : Math.sin(time * 10 + m.id) * 2;
  ctx.save();
  ctx.translate(m.x + m.w / 2, m.y + m.h / 2 - hop);
  ctx.fillStyle = m.hitFlash > 0 ? '#ffffff' : m.color;
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 2.2;
  ctx.shadowColor = m.color;
  ctx.shadowBlur = 10;
  drawWobblyRect(ctx, -m.w / 2, -m.h / 2, m.w, m.h, boil, m.id * 9);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Mischievous doodle eyes
  ctx.fillStyle = '#0f172a';
  const dir = m.vx >= 0 ? 2 : -2;
  ctx.fillRect(-7 + dir, -6, 5, 6);
  ctx.fillRect(2 + dir, -6, 5, 6);
  // Little zigzag grin
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-7, 6);
  ctx.lineTo(-3, 9);
  ctx.lineTo(0, 6);
  ctx.lineTo(4, 9);
  ctx.lineTo(7, 6);
  ctx.stroke();

  // Mini HP bar when damaged
  if (m.hp < m.maxHp) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-14, -24, 28, 5);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(-13, -23, 26 * Math.max(0, m.hp / m.maxHp), 3);
  }
  ctx.restore();
}

export function drawBackgroundGrid(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  camX: number,
  christmas: boolean,
  sketchBlend = 0,
  customColors?: { top: string; bottom: string }
): void {
  // Base sky gradient
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  if (sketchBlend > 0.5) {
    grad.addColorStop(0, '#f5f1e6');
    grad.addColorStop(1, '#e8e2d0');
  } else if (christmas) {
    grad.addColorStop(0, '#0b192c');
    grad.addColorStop(0.55, '#132a44');
    grad.addColorStop(1, '#1c1932');
  } else if (customColors) {
    grad.addColorStop(0, customColors.top);
    grad.addColorStop(1, customColors.bottom);
  } else {
    grad.addColorStop(0, '#0a0d19');
    grad.addColorStop(0.6, '#14132b');
    grad.addColorStop(1, '#1f1230');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle parallax notebook grid lines
  const spacing = 44;
  const offX = -(camX * 0.25) % spacing;
  ctx.save();
  ctx.strokeStyle =
    sketchBlend > 0.5
      ? 'rgba(59, 130, 246, 0.14)'
      : christmas
        ? 'rgba(147, 197, 253, 0.07)'
        : 'rgba(167, 139, 250, 0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = offX; x < w; x += spacing) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
  }
  for (let y = 0; y < h; y += spacing) {
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
  }
  ctx.stroke();
  ctx.restore();
}
