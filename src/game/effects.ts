export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  shape: 'square' | 'circle' | 'spark' | 'snow';
  gravity: number;
}

export interface ComicPopup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export class EffectsManager {
  particles: Particle[] = [];
  popups: ComicPopup[] = [];
  shakeTime = 0;
  shakeStrength = 0;
  hitstopTimer = 0;
  flashAlpha = 0;
  flashColor = '#ffffff';
  slowMoTimer = 0;

  reset(): void {
    this.particles = [];
    this.popups = [];
    this.shakeTime = 0;
    this.shakeStrength = 0;
    this.hitstopTimer = 0;
    this.flashAlpha = 0;
    this.slowMoTimer = 0;
  }

  shake(strength: number, duration = 0.18): void {
    this.shakeStrength = Math.max(this.shakeStrength, strength);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  hitstop(duration = 0.055): void {
    this.hitstopTimer = Math.max(this.hitstopTimer, duration);
  }

  flash(color = '#ffffff', alpha = 0.4): void {
    this.flashColor = color;
    this.flashAlpha = Math.max(this.flashAlpha, alpha);
  }

  slowMo(duration = 0.35): void {
    this.slowMoTimer = Math.max(this.slowMoTimer, duration);
  }

  burst(
    x: number,
    y: number,
    color: string,
    count = 14,
    speed = 240,
    shape: Particle['shape'] = 'square'
  ): void {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const spd = speed * (0.4 + Math.random() * 0.8);
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 45,
        size: 4 + Math.random() * 6,
        color,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
        shape,
        gravity: 480,
      });
    }
  }

  spawnPopup(x: number, y: number, text: string, color = '#fde047', scale = 1): void {
    this.popups.push({
      x,
      y,
      text,
      color,
      life: 0.75,
      maxLife: 0.75,
      scale,
    });
  }

  spawnSnow(viewLeft: number, viewWidth: number, viewTop: number): void {
    if (this.particles.length > 260) return;
    if (Math.random() > 0.45) return;
    this.particles.push({
      x: viewLeft + Math.random() * viewWidth,
      y: viewTop - 10,
      vx: -30 + Math.random() * 60,
      vy: 65 + Math.random() * 75,
      size: 2.5 + Math.random() * 4,
      color: '#f8fafc',
      life: 5.5,
      maxLife: 5.5,
      shape: 'snow',
      gravity: 0,
    });
  }

  update(dt: number): void {
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      if (this.shakeTime === 0) this.shakeStrength = 0;
    }
    if (this.flashAlpha > 0) {
      this.flashAlpha = Math.max(0, this.flashAlpha - dt * 2.4);
    }
    if (this.slowMoTimer > 0) {
      this.slowMoTimer = Math.max(0, this.slowMoTimer - dt);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.life -= dt;
      pop.y -= 52 * dt;
      if (pop.life <= 0) {
        this.popups.splice(i, 1);
      }
    }
  }

  getShakeOffset(): { x: number; y: number } {
    if (this.shakeTime <= 0) return { x: 0, y: 0 };
    return {
      x: (Math.random() * 2 - 1) * this.shakeStrength,
      y: (Math.random() * 2 - 1) * this.shakeStrength,
    };
  }

  renderWorld(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      if (p.shape === 'circle' || p.shape === 'snow') {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.6, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
      }
      ctx.restore();
    }

    for (const pop of this.popups) {
      const alpha = Math.max(0, Math.min(1, pop.life / pop.maxLife));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `900 ${Math.round(22 * pop.scale)}px "Comic Sans MS", "Chalkboard SE", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#0f172a';
      ctx.strokeText(pop.text, pop.x, pop.y);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }
  }

  renderScreenFlash(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    if (this.flashAlpha <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = this.flashAlpha;
    ctx.fillStyle = this.flashColor;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
}
