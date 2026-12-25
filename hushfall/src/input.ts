export type Device = 'mouse' | 'keys' | 'pad' | 'touch';
export type Action = 'attack' | 'dash' | 'skill' | 'ultimate';
const ACTIONS: Action[] = ['attack', 'dash', 'skill', 'ultimate'];

const KEYS: Record<string, Action> = {
  KeyJ: 'attack', Space: 'dash', ShiftLeft: 'dash', KeyK: 'dash', KeyQ: 'skill', KeyE: 'skill', KeyL: 'skill', KeyR: 'ultimate', KeyF: 'ultimate',
};

export class Input {
  device: Device = 'mouse';
  moveX = 0;
  moveZ = 0;
  aimX = 0;
  aimZ = 0;
  pointerX = 0;
  pointerY = 0;
  held: Record<Action, boolean> = { attack: false, dash: false, skill: false, ultimate: false };
  private buffered: Record<Action, number> = { attack: 0, dash: 0, skill: 0, ultimate: 0 };
  private keys = new Set<string>();
  private touchHeld: Record<Action, boolean> = { attack: false, dash: false, skill: false, ultimate: false };
  private mouseHeld: Partial<Record<Action, boolean>> = {};
  private stick = { id: -1, x: 0, y: 0, ox: 0, oy: 0 };
  private padPrevious: boolean[] = [];
  onPause: () => void = () => undefined;
  onAny: () => void = () => undefined;
  enabled = false;
  pilot: ((input: Input) => void) | null = null;

  constructor(canvas: HTMLElement, private touchLayer: HTMLElement) {
    window.addEventListener('keydown', (event) => {
      if (event.repeat) return;
      this.onAny();
      if (event.code === 'Escape' || event.code === 'KeyP') this.onPause();
      if (!this.enabled) return;
      if (event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault();
      this.keys.add(event.code);
      const action = KEYS[event.code];
      if (action) this.press(action);
      if (event.code === 'KeyJ') this.device = 'keys';
    });
    window.addEventListener('keyup', (event) => this.keys.delete(event.code));
    window.addEventListener('blur', () => this.release());
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
    window.addEventListener('pointermove', (event) => {
      if (event.pointerType === 'touch') return;
      this.pointerX = event.clientX;
      this.pointerY = event.clientY;
      if (Math.abs(event.movementX) + Math.abs(event.movementY) > 1) this.device = 'mouse';
    });
    canvas.addEventListener('pointerdown', (event) => {
      this.onAny();
      if (event.pointerType === 'touch' || !this.enabled) return;
      this.device = 'mouse';
      this.pointerX = event.clientX;
      this.pointerY = event.clientY;
      const action: Action = event.button === 2 ? 'skill' : 'attack';
      this.mouseHeld[action] = true;
      this.press(action);
    });
    window.addEventListener('pointerup', (event) => {
      if (event.pointerType === 'touch') return;
      this.mouseHeld[event.button === 2 ? 'skill' : 'attack'] = false;
    });
    this.bindTouch();
  }

  private bindTouch() {
    const zone = this.touchLayer.querySelector<HTMLElement>('.stick-zone')!;
    const base = this.touchLayer.querySelector<HTMLElement>('.stick')!;
    const knob = this.touchLayer.querySelector<HTMLElement>('.knob')!;
    zone.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      this.onAny();
      this.device = 'touch';
      zone.setPointerCapture(event.pointerId);
      this.stick = { id: event.pointerId, x: 0, y: 0, ox: event.clientX, oy: event.clientY };
      base.style.transform = `translate(${event.clientX}px, ${event.clientY}px)`;
      base.classList.add('on');
    });
    zone.addEventListener('pointermove', (event) => {
      if (event.pointerId !== this.stick.id) return;
      const dx = event.clientX - this.stick.ox;
      const dy = event.clientY - this.stick.oy;
      const reach = Math.hypot(dx, dy) || 1;
      const limited = Math.min(reach, 52);
      this.stick.x = (dx / reach) * (limited / 52);
      this.stick.y = (dy / reach) * (limited / 52);
      knob.style.transform = `translate(${this.stick.x * 52}px, ${this.stick.y * 52}px)`;
    });
    const end = (event: PointerEvent) => {
      if (event.pointerId !== this.stick.id) return;
      this.stick = { id: -1, x: 0, y: 0, ox: 0, oy: 0 };
      base.classList.remove('on');
      knob.style.transform = '';
    };
    zone.addEventListener('pointerup', end);
    zone.addEventListener('pointercancel', end);
    this.touchLayer.querySelectorAll<HTMLElement>('[data-action]').forEach((button) => {
      const action = button.dataset.action as Action;
      button.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        this.device = 'touch';
        button.setPointerCapture(event.pointerId);
        this.touchHeld[action] = true;
        this.press(action);
      });
      const lift = () => { this.touchHeld[action] = false; };
      button.addEventListener('pointerup', lift);
      button.addEventListener('pointercancel', lift);
    });
  }

  press(action: Action) {
    this.buffered[action] = 0.18;
  }

  take(action: Action) {
    if (this.buffered[action] <= 0) return false;
    this.buffered[action] = 0;
    return true;
  }

  release() {
    this.padPrevious = navigator.getGamepads?.().find((pad) => pad?.connected)?.buttons.map((button) => button.pressed) ?? [];
    this.keys.clear();
    this.mouseHeld = {};
    for (const action of ACTIONS) {
      this.held[action] = this.touchHeld[action] = false;
      this.buffered[action] = 0;
    }
  }

  poll(dt: number) {
    for (const action of ACTIONS) this.buffered[action] -= dt;
    const down = (...codes: string[]) => codes.some((code) => this.keys.has(code));
    let x = (down('KeyD', 'ArrowRight') ? 1 : 0) - (down('KeyA', 'ArrowLeft') ? 1 : 0);
    let z = (down('KeyS', 'ArrowDown') ? 1 : 0) - (down('KeyW', 'ArrowUp') ? 1 : 0);
    if (this.stick.id !== -1) { x = this.stick.x; z = this.stick.y; }
    this.aimX = 0;
    this.aimZ = 0;
    const pad = navigator.getGamepads?.().find((candidate) => candidate?.connected);
    const padHeld: Partial<Record<Action, boolean>> = {};
    if (pad) {
      const dead = (value: number) => (Math.abs(value) < 0.22 ? 0 : value);
      const px = dead(pad.axes[0] ?? 0);
      const pz = dead(pad.axes[1] ?? 0);
      if (px || pz) { x = px; z = pz; this.device = 'pad'; }
      this.aimX = dead(pad.axes[2] ?? 0);
      this.aimZ = dead(pad.axes[3] ?? 0);
      const map: [number, Action][] = [[0, 'dash'], [5, 'dash'], [2, 'attack'], [7, 'attack'], [1, 'skill'], [6, 'skill'], [3, 'ultimate']];
      for (const [index, action] of map) {
        const pressed = pad.buttons[index]?.pressed ?? false;
        if (pressed) padHeld[action] = true;
        if (pressed && !this.padPrevious[index]) { this.device = 'pad'; this.onAny(); if (this.enabled) this.press(action); }
        this.padPrevious[index] = pressed;
      }
      const start = pad.buttons[9]?.pressed ?? false;
      if (start && !this.padPrevious[9]) this.onPause();
      this.padPrevious[9] = start;
    }
    const length = Math.hypot(x, z);
    if (length > 1) { x /= length; z /= length; }
    this.moveX = x;
    this.moveZ = z;
    const keyFor: Record<Action, string[]> = { attack: ['KeyJ'], dash: ['Space', 'ShiftLeft', 'KeyK'], skill: ['KeyQ', 'KeyE', 'KeyL'], ultimate: ['KeyR', 'KeyF'] };
    for (const action of ACTIONS) this.held[action] = down(...keyFor[action]) || !!this.mouseHeld[action] || this.touchHeld[action] || !!padHeld[action];
    this.pilot?.(this);
  }
}
