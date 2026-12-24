import type { ControlState } from './types';

function emptyState(): ControlState {
  return {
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
}

export class InputManager {
  private keys = new Set<string>();
  private justPressed = new Set<string>();
  private mouseLeftDown = false;
  private mouseLeftPressed = false;
  private mouseRightDown = false;
  private mouseRightPressed = false;
  private touchState = emptyState();
  private touchPrev = emptyState();
  private prevGamepadButtons: Map<number, boolean[]> = new Map();
  private touchContainer: HTMLElement | null = null;
  private isTouchDevice = false;
  private joyTouchId: number | null = null;
  private resetJoyKnob?: () => void;

  // Global hotkeys
  tabHeld = false;
  restartPressed = false;
  escapePressed = false;
  spacePressed = false;
  helpPressed = false;
  musicNextPressed = false;

  constructor(touchContainer: HTMLElement | null) {
    this.touchContainer = touchContainer;
    this.isTouchDevice =
      'ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth < 820;

    window.addEventListener('keydown', (e) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (e.code === 'Tab') {
        e.preventDefault();
        this.tabHeld = true;
      }
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      if (!this.keys.has(e.code)) {
        this.justPressed.add(e.code);
      }
      this.keys.add(e.code);
    });

    window.addEventListener('keyup', (e) => {
      if (e.code === 'Tab') {
        this.tabHeld = false;
      }
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.tabHeld = false;
      this.mouseLeftDown = false;
      this.mouseRightDown = false;
    });

    this.setupTouchControls();
  }

  bindCanvasMouse(canvas: HTMLCanvasElement, isPlaying: () => boolean): void {
    canvas.addEventListener('mousedown', (e) => {
      if (!isPlaying()) return;
      if (e.button === 0) {
        this.mouseLeftDown = true;
        this.mouseLeftPressed = true;
      }
      if (e.button === 2) {
        this.mouseRightDown = true;
        this.mouseRightPressed = true;
      }
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouseLeftDown = false;
      if (e.button === 2) this.mouseRightDown = false;
    });
    canvas.addEventListener('contextmenu', (e) => {
      if (isPlaying()) e.preventDefault();
    });
  }

  /** True when the player is on a touch layout (real touch device or narrow window). */
  get touchActive(): boolean {
    return this.isTouchDevice;
  }

  setTouchVisible(visible: boolean): void {
    if (!this.touchContainer) return;
    const show = visible && this.isTouchDevice;
    this.touchContainer.classList.toggle('visible', show);
    if (!show) {
      // Never leave a stick or a button stuck down while the pads are hidden.
      this.touchState = emptyState();
      this.touchPrev = emptyState();
      this.joyTouchId = null;
      this.touchContainer.querySelectorAll('.touch-btn.active').forEach((b) => b.classList.remove('active'));
      this.touchContainer.querySelector('.joy-base')?.classList.remove('active');
      this.resetJoyKnob?.();
    }
  }

  private setupTouchControls(): void {
    if (!this.touchContainer) return;
    const icon = (path: string) =>
      `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;

    this.touchContainer.innerHTML = `
      <div class="touch-joy-zone" aria-hidden="true">
        <div class="joy-base">
          <div class="joy-knob"></div>
        </div>
      </div>
      <div class="touch-actions">
        <button class="touch-btn tbtn-dash" data-act="dash" aria-label="Dash">${icon('<path d="M5 5l7 7-7 7"/><path d="M12 5l7 7-7 7"/>')}</button>
        <button class="touch-btn tbtn-special" data-act="special" aria-label="Attaque spéciale">${icon('<path d="M12 3l2.3 5.2 5.7.6-4.3 3.8 1.3 5.6L12 15.4 7 18.2l1.3-5.6L4 8.8l5.7-.6z" fill="currentColor" stroke="none"/>')}</button>
        <button class="touch-btn tbtn-attack" data-act="attack" aria-label="Tirer (maintenir)">${icon('<circle cx="12" cy="12" r="6.5"/><path d="M12 1.5v4M12 18.5v4M1.5 12h4M18.5 12h4"/>')}</button>
        <button class="touch-btn tbtn-jump" data-act="jump" aria-label="Sauter">${icon('<path d="M5 13l7-7 7 7"/><path d="M5 19h14"/>')}</button>
      </div>
    `;

    const buttons = this.touchContainer.querySelectorAll<HTMLButtonElement>('.touch-btn');
    buttons.forEach((btn) => {
      const act = btn.dataset.act as keyof Pick<
        ControlState,
        'left' | 'right' | 'jump' | 'attack' | 'special' | 'dash'
      >;
      const onDown = (e: Event) => {
        e.preventDefault();
        this.touchState[act] = true;
        btn.classList.add('active');
      };
      const onUp = (e: Event) => {
        e.preventDefault();
        this.touchState[act] = false;
        btn.classList.remove('active');
      };
      btn.addEventListener('touchstart', onDown, { passive: false });
      btn.addEventListener('touchend', onUp, { passive: false });
      btn.addEventListener('touchcancel', onUp, { passive: false });
      btn.addEventListener('mousedown', onDown);
      btn.addEventListener('mouseup', onUp);
      btn.addEventListener('mouseleave', onUp);
    });

    this.setupJoystick();
  }

  /** Floating left-thumb joystick: spawns where the thumb lands, glides without lifting. */
  private setupJoystick(): void {
    if (!this.touchContainer) return;
    const zone = this.touchContainer.querySelector<HTMLElement>('.touch-joy-zone');
    const base = this.touchContainer.querySelector<HTMLElement>('.joy-base');
    const knob = this.touchContainer.querySelector<HTMLElement>('.joy-knob');
    if (!zone || !base || !knob) return;

    let originX = 0;
    let originY = 0;
    let radius = 42;

    const resetKnob = () => {
      knob.style.transform = 'translate(-50%, -50%)';
    };
    this.resetJoyKnob = resetKnob;

    const start = (clientX: number, clientY: number, id: number | null) => {
      this.joyTouchId = id;
      const zr = zone.getBoundingClientRect();
      const br = base.getBoundingClientRect();
      radius = Math.max(36, br.width * 0.34);
      originX = clientX;
      originY = clientY;
      base.style.left = `${clientX - zr.left}px`;
      base.style.top = `${clientY - zr.top}px`;
      base.style.bottom = 'auto';
      base.classList.add('active');
      knob.style.transform = 'translate(-50%, -50%)';
      this.setAxis(0);
    };

    const move = (clientX: number, clientY: number) => {
      let dx = clientX - originX;
      let dy = clientY - originY;
      const dist = Math.hypot(dx, dy);
      if (dist > radius) {
        dx = (dx / dist) * radius;
        dy = (dy / dist) * radius;
      }
      knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
      this.setAxis(dx / radius);
    };

    const end = () => {
      this.joyTouchId = null;
      this.setAxis(0);
      base.classList.remove('active');
      base.style.left = '';
      base.style.top = '';
      base.style.bottom = '';
      resetKnob();
    };

    zone.addEventListener(
      'touchstart',
      (e) => {
        e.preventDefault();
        if (this.joyTouchId !== null) return;
        const t = e.changedTouches[0];
        if (t) start(t.clientX, t.clientY, t.identifier);
      },
      { passive: false }
    );
    zone.addEventListener(
      'touchmove',
      (e) => {
        e.preventDefault();
        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          if (t.identifier === this.joyTouchId) {
            move(t.clientX, t.clientY);
            break;
          }
        }
      },
      { passive: false }
    );
    const onTouchEnd = (e: TouchEvent) => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === this.joyTouchId) {
          end();
          break;
        }
      }
    };
    zone.addEventListener('touchend', onTouchEnd, { passive: false });
    zone.addEventListener('touchcancel', onTouchEnd, { passive: false });

    // Mouse fallback so the pad can be tested on a desktop browser.
    let mouseDown = false;
    zone.addEventListener('mousedown', (e) => {
      mouseDown = true;
      start(e.clientX, e.clientY, -1);
    });
    window.addEventListener('mousemove', (e) => {
      if (mouseDown) move(e.clientX, e.clientY);
    });
    window.addEventListener('mouseup', () => {
      if (mouseDown) {
        mouseDown = false;
        end();
      }
    });
  }

  /** Turns the stick's horizontal deflection into left/right with a dead zone. */
  private setAxis(axis: number) {
    this.touchState.left = axis < -0.3;
    this.touchState.right = axis > 0.3;
  }

  private pollGamepad(index: number): ControlState {
    const state = emptyState();
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const gp = pads[index];
    if (!gp) return state;

    const prev = this.prevGamepadButtons.get(index) || [];
    const curr = gp.buttons.map((b) => b.pressed);
    const pressed = (idx: number) => Boolean(curr[idx] && !prev[idx]);

    const axisX = gp.axes[0] ?? 0;
    state.left = axisX < -0.35 || Boolean(curr[14]);
    state.right = axisX > 0.35 || Boolean(curr[15]);
    state.jump = Boolean(curr[0]);
    state.jumpPressed = pressed(0);
    state.attack = Boolean(curr[2]);
    state.attackPressed = pressed(2);
    state.special = Boolean(curr[3] || curr[1]);
    state.specialPressed = pressed(3) || pressed(1);
    state.dash = Boolean(curr[5] || curr[7]);
    state.dashPressed = pressed(5) || pressed(7);

    this.prevGamepadButtons.set(index, curr);
    return state;
  }

  sample(isDuel: boolean): { p1: ControlState; p2: ControlState } {
    this.restartPressed = this.justPressed.has('KeyR');
    this.escapePressed = this.justPressed.has('Escape');
    this.spacePressed = this.justPressed.has('Space');
    this.helpPressed = this.justPressed.has('KeyH') || this.justPressed.has('F1');
    this.musicNextPressed = !isDuel && this.justPressed.has('KeyM');

    const gp0 = this.pollGamepad(0);
    const gp1 = this.pollGamepad(1);

    const p1 = emptyState();
    const p2 = emptyState();

    // P1 Keyboard
    p1.left = this.keys.has('KeyA') || (!isDuel && this.keys.has('ArrowLeft')) || gp0.left || this.touchState.left;
    p1.right = this.keys.has('KeyD') || (!isDuel && this.keys.has('ArrowRight')) || gp0.right || this.touchState.right;
    p1.jump =
      this.keys.has('KeyW') ||
      this.keys.has('Space') ||
      (!isDuel && this.keys.has('ArrowUp')) ||
      gp0.jump ||
      this.touchState.jump;
    p1.jumpPressed =
      this.justPressed.has('KeyW') ||
      this.justPressed.has('Space') ||
      (!isDuel && this.justPressed.has('ArrowUp')) ||
      gp0.jumpPressed ||
      (this.touchState.jump && !this.touchPrev.jump);

    p1.attack =
      this.keys.has('KeyF') ||
      (!isDuel && (this.keys.has('KeyZ') || this.keys.has('KeyJ') || this.mouseLeftDown)) ||
      gp0.attack ||
      this.touchState.attack;
    p1.attackPressed =
      this.justPressed.has('KeyF') ||
      (!isDuel && (this.justPressed.has('KeyZ') || this.justPressed.has('KeyJ') || this.mouseLeftPressed)) ||
      gp0.attackPressed ||
      (this.touchState.attack && !this.touchPrev.attack);

    p1.special =
      this.keys.has('KeyG') ||
      (!isDuel && (this.keys.has('KeyX') || this.keys.has('KeyK') || this.mouseRightDown)) ||
      gp0.special ||
      this.touchState.special;
    p1.specialPressed =
      this.justPressed.has('KeyG') ||
      (!isDuel && (this.justPressed.has('KeyX') || this.justPressed.has('KeyK') || this.mouseRightPressed)) ||
      gp0.specialPressed ||
      (this.touchState.special && !this.touchPrev.special);

    p1.dash = this.keys.has('ShiftLeft') || (!isDuel && this.keys.has('ShiftRight')) || gp0.dash || this.touchState.dash;
    p1.dashPressed =
      this.justPressed.has('ShiftLeft') ||
      (!isDuel && this.justPressed.has('ShiftRight')) ||
      gp0.dashPressed ||
      (this.touchState.dash && !this.touchPrev.dash);

    // P2 Keyboard + Gamepad 1 (for 1v1 Couch Duel)
    if (isDuel) {
      p2.left = this.keys.has('ArrowLeft') || gp1.left;
      p2.right = this.keys.has('ArrowRight') || gp1.right;
      p2.jump = this.keys.has('ArrowUp') || gp1.jump;
      p2.jumpPressed = this.justPressed.has('ArrowUp') || gp1.jumpPressed;
      p2.attack =
        this.keys.has('KeyK') ||
        this.keys.has('Enter') ||
        this.keys.has('Comma') ||
        this.keys.has('KeyM') ||
        this.keys.has('Numpad1') ||
        gp1.attack;
      p2.attackPressed =
        this.justPressed.has('KeyK') ||
        this.justPressed.has('Enter') ||
        this.justPressed.has('Comma') ||
        this.justPressed.has('KeyM') ||
        this.justPressed.has('Numpad1') ||
        gp1.attackPressed;
      p2.special =
        this.keys.has('KeyL') ||
        this.keys.has('Period') ||
        this.keys.has('Numpad2') ||
        gp1.special;
      p2.specialPressed =
        this.justPressed.has('KeyL') ||
        this.justPressed.has('Period') ||
        this.justPressed.has('Numpad2') ||
        gp1.specialPressed;
      p2.dash =
        this.keys.has('ShiftRight') ||
        this.keys.has('Slash') ||
        this.keys.has('Numpad0') ||
        gp1.dash;
      p2.dashPressed =
        this.justPressed.has('ShiftRight') ||
        this.justPressed.has('Slash') ||
        this.justPressed.has('Numpad0') ||
        gp1.dashPressed;
    }

    this.touchPrev = { ...this.touchState };
    this.justPressed.clear();
    this.mouseLeftPressed = false;
    this.mouseRightPressed = false;

    return { p1, p2 };
  }
}
