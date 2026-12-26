export type Button = 'use' | 'back' | 'pockets' | 'decorate' | 'journal' | 'craft' | 'turn' | 'songs' | 'emotes' | 'pets' | 'visit' | 'up' | 'down' | 'left' | 'right';
export const STEPS: Partial<Record<Button, [number, number]>> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const ARROWS: Record<string, Button> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
const PADS: [number, Button][] = [[12, 'up'], [13, 'down'], [14, 'left'], [15, 'right']];
const KEYS: Record<string, Button> = { KeyE: 'use', Space: 'use', Enter: 'use', Escape: 'back', KeyI: 'pockets', KeyB: 'decorate', KeyJ: 'journal', KeyC: 'craft', KeyR: 'turn', KeyM: 'songs', KeyQ: 'emotes', KeyP: 'pets', KeyV: 'visit' };
const PAD: [number, Button][] = [[0, 'use'], [1, 'back'], [2, 'pockets'], [3, 'journal'], [4, 'turn'], [9, 'back'], [8, 'decorate'], [5, 'craft'], [6, 'emotes'], [10, 'pets'], [11, 'visit']];

export class Input {
  x = 0;
  z = 0;
  run = false;
  menu = false;
  choosing = false;
  touch = matchMedia('(pointer: coarse)').matches;
  device: 'keys' | 'touch' | 'pad' = this.touch ? 'touch' : 'keys';
  onButton: (button: Button) => void = () => undefined;
  onTap: (x: number, y: number) => void = () => undefined;
  onHover: (x: number, y: number, held: boolean) => void = () => undefined;
  grab: ((phase: 'down' | 'move' | 'up' | 'tap' | 'cancel', x: number, y: number) => void) | null = null;
  private grabbed = -1;
  pilot: ((input: Input) => void) | null = null;
  private keys = new Set<string>();
  private stick = { id: -1, x: 0, z: 0, ox: 0, oy: 0 };
  private padBefore: boolean[] = [];
  private leaning: Button | null = null;
  private repeatAt = 0;
  private down: { id: number; x: number; y: number; at: number } | null = null;

  constructor(canvas: HTMLElement, private knob: HTMLElement) {
    window.addEventListener('keydown', (event) => {
      if (event.code !== 'Escape' && (event.target as HTMLElement).closest?.('input, select')) return;
      this.device = 'keys';
      const focused = (event.target as HTMLElement).closest?.('button');
      const button = KEYS[event.code];
      if (focused && (event.code === 'Enter' || event.code === 'Space')) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault();
      if (this.menu && ARROWS[event.code]) { this.onButton(ARROWS[event.code]); return; }
      this.keys.add(event.code);
      if (button && !event.repeat) this.onButton(button);
    });
    window.addEventListener('keyup', (event) => { if (event.key === 'Meta') this.keys.clear(); else this.keys.delete(event.code); });
    window.addEventListener('blur', () => { this.keys.clear(); if (this.grabbed >= 0) this.grab?.('cancel', 0, 0); this.grabbed = -1; });
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
    canvas.addEventListener('pointerdown', (event) => {
      this.touch = event.pointerType === 'touch';
      this.device = this.touch ? 'touch' : 'keys';
      (document.activeElement as HTMLElement | null)?.blur?.();
      if (this.grab) {
        const first = this.grabbed < 0;
        if (first) this.grabbed = event.pointerId;
        this.grab(first ? 'down' : 'tap', event.clientX, event.clientY);
        return;
      }
      if (this.touch && event.clientX < window.innerWidth * 0.5 && event.clientY > window.innerHeight * 0.45 && this.stick.id < 0) {
        this.stick = { id: event.pointerId, x: 0, z: 0, ox: event.clientX, oy: event.clientY };
      }
      this.down = { id: event.pointerId, x: event.clientX, y: event.clientY, at: performance.now() };
    });
    window.addEventListener('pointermove', (event) => {
      if (event.pointerId === this.grabbed) { this.grab?.('move', event.clientX, event.clientY); return; }
      if (event.pointerId === this.stick.id) {
        const dx = (event.clientX - this.stick.ox) / 52;
        const dy = (event.clientY - this.stick.oy) / 52;
        const length = Math.hypot(dx, dy);
        const scale = length > 1 ? 1 / length : 1;
        this.stick.x = length < 0.18 ? 0 : dx * scale;
        this.stick.z = length < 0.18 ? 0 : dy * scale;
        this.knob.hidden = length < 0.18;
        this.knob.style.transform = `translate(${this.stick.ox}px, ${this.stick.oy}px)`;
        (this.knob.firstElementChild as HTMLElement).style.transform = `translate(${dx * scale * 34}px, ${dy * scale * 34}px)`;
      } else if ((event.pointerType === 'mouse' && event.target === canvas) || this.down?.id === event.pointerId) this.onHover(event.clientX, event.clientY, this.down?.id === event.pointerId);
    });
    const release = (event: PointerEvent) => {
      if (event.pointerId === this.grabbed) {
        this.grabbed = -1;
        this.grab?.(event.type === 'pointercancel' ? 'cancel' : 'up', event.clientX, event.clientY);
        return;
      }
      const { down } = this;
      const dragged = down && Math.hypot(event.clientX - down.x, event.clientY - down.y) > 14;
      if (event.pointerId === this.stick.id) {
        this.stick = { id: -1, x: 0, z: 0, ox: 0, oy: 0 };
        this.knob.hidden = true;
      }
      if (event.type === 'pointerup' && down && down.id === event.pointerId && !dragged && performance.now() - down.at < 500) this.onTap(event.clientX, event.clientY);
      if (down?.id === event.pointerId) this.down = null;
    };
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
  }

  hold(grab: Input['grab']) {
    this.grab = grab;
    this.grabbed = -1;
    this.down = null;
  }

  ignoreHeldButtons() {
    this.keys.clear();
    this.padBefore = navigator.getGamepads?.().find((pad) => pad?.connected)?.buttons.map((button) => button.pressed) ?? [];
  }

  private repeat(way: Button) {
    const now = performance.now();
    if (this.leaning === way && now < this.repeatAt) return;
    this.repeatAt = now + (this.leaning === way ? 130 : 380);
    this.leaning = way;
    this.onButton(way);
  }

  buzz(length: number, strength = 0.5) {
    if (this.device === 'touch') navigator.vibrate?.(length);
    if (this.device !== 'pad') return;
    const pad = navigator.getGamepads?.().find((one) => one?.connected);
    void pad?.vibrationActuator?.playEffect('dual-rumble', { duration: length * 3, weakMagnitude: strength, strongMagnitude: strength * 0.6 }).catch(() => undefined);
  }

  update() {
    const on = (...codes: string[]) => codes.some((code) => this.keys.has(code));
    if (this.menu) for (const code of Object.keys(ARROWS)) this.keys.delete(code);
    this.x = Number(on('KeyD', 'ArrowRight')) - Number(on('KeyA', 'ArrowLeft')) + this.stick.x;
    this.z = Number(on('KeyS', 'ArrowDown')) - Number(on('KeyW', 'ArrowUp')) + this.stick.z;
    this.run = on('ShiftLeft', 'ShiftRight') || Math.hypot(this.stick.x, this.stick.z) > 0.97;
    for (const pad of navigator.getGamepads?.() ?? []) {
      if (!pad?.connected) continue;
      const [ax, az] = pad.axes;
      const tilted = Math.hypot(ax, az) > 0.22;
      let way = PADS.find(([index]) => pad.buttons[index]?.pressed)?.[1] ?? null;
      if (this.choosing && !way && Math.hypot(ax, az) > 0.55) way = Math.abs(ax) > Math.abs(az) ? (ax > 0 ? 'right' : 'left') : az > 0 ? 'down' : 'up';
      if (way && this.menu) this.repeat(way);
      else this.leaning = null;
      if (tilted && !this.choosing) { this.x += ax; this.z += az; }
      if (way && !this.menu) { this.x += STEPS[way]![0]; this.z += STEPS[way]![1]; }
      if (tilted || pad.buttons.some((button) => button.pressed)) this.device = 'pad';
      this.run ||= Boolean(pad.buttons[7]?.pressed);
      PAD.forEach(([index, button]) => { if (pad.buttons[index]?.pressed && !this.padBefore[index]) this.onButton(button); });
      this.padBefore = pad.buttons.map((button) => button.pressed);
      break;
    }
    this.pilot?.(this);
    const length = Math.hypot(this.x, this.z);
    if (length > 1) { this.x /= length; this.z /= length; }
  }
}
