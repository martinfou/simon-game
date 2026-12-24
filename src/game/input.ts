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
    this.touchContainer.classList.toggle('visible', visible && this.isTouchDevice);
  }

  private setupTouchControls(): void {
    if (!this.touchContainer) return;
    this.touchContainer.innerHTML = `
      <div class="touch-pad left">
        <button class="touch-btn touch-arrow" data-act="left" aria-label="Move left"><span class="touch-tri tri-left"></span></button>
        <button class="touch-btn touch-arrow" data-act="right" aria-label="Move right"><span class="touch-tri tri-right"></span></button>
      </div>
      <div class="touch-pad right">
        <button class="touch-btn" data-act="dash">DASH</button>
        <button class="touch-btn" data-act="special">SPEC</button>
        <button class="touch-btn" data-act="attack">ATK</button>
        <button class="touch-btn" data-act="jump">JUMP</button>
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
