export type Button = 'use' | 'back' | 'pockets' | 'decorate' | 'journal' | 'craft' | 'turn' | 'songs';
const KEYS: Record<string, Button> = { KeyE: 'use', Space: 'use', Enter: 'use', Escape: 'back', KeyI: 'pockets', KeyB: 'decorate', KeyJ: 'journal', KeyC: 'craft', KeyR: 'turn', KeyM: 'songs' };
const PAD: [number, Button][] = [[0, 'use'], [1, 'back'], [2, 'pockets'], [3, 'journal'], [4, 'turn'], [9, 'back'], [8, 'decorate'], [5, 'craft']];

export class Input {
  x = 0;
  z = 0;
  run = false;
  touch = matchMedia('(pointer: coarse)').matches;
  onButton: (button: Button) => void = () => undefined;
  onTap: (x: number, y: number) => void = () => undefined;
  onHover: (x: number, y: number) => void = () => undefined;
  pilot: ((input: Input) => void) | null = null;
  private keys = new Set<string>();
  private stick = { id: -1, x: 0, z: 0, ox: 0, oy: 0 };
  private padBefore: boolean[] = [];
  private down: { id: number; x: number; y: number; at: number } | null = null;

  constructor(canvas: HTMLElement, private knob: HTMLElement) {
    window.addEventListener('keydown', (event) => {
      if ((event.target as HTMLElement).closest?.('input, select')) return;
      const focused = (event.target as HTMLElement).closest?.('button');
      const button = KEYS[event.code];
      if (focused && (event.code === 'Enter' || event.code === 'Space')) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault();
      this.keys.add(event.code);
      if (button && !event.repeat) this.onButton(button);
    });
    window.addEventListener('keyup', (event) => this.keys.delete(event.code));
    window.addEventListener('blur', () => this.keys.clear());
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
    canvas.addEventListener('pointerdown', (event) => {
      this.touch = event.pointerType === 'touch';
      (document.activeElement as HTMLElement | null)?.blur?.();
      if (this.touch && event.clientX < window.innerWidth * 0.5 && event.clientY > window.innerHeight * 0.45 && this.stick.id < 0) {
        this.stick = { id: event.pointerId, x: 0, z: 0, ox: event.clientX, oy: event.clientY };
      }
      this.down = { id: event.pointerId, x: event.clientX, y: event.clientY, at: performance.now() };
    });
    window.addEventListener('pointermove', (event) => {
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
      } else if (event.pointerType === 'mouse') this.onHover(event.clientX, event.clientY);
    });
    const release = (event: PointerEvent) => {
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

  update() {
    const on = (...codes: string[]) => codes.some((code) => this.keys.has(code));
    this.x = Number(on('KeyD', 'ArrowRight')) - Number(on('KeyA', 'ArrowLeft')) + this.stick.x;
    this.z = Number(on('KeyS', 'ArrowDown')) - Number(on('KeyW', 'ArrowUp')) + this.stick.z;
    this.run = on('ShiftLeft', 'ShiftRight') || Math.hypot(this.stick.x, this.stick.z) > 0.97;
    for (const pad of navigator.getGamepads?.() ?? []) {
      if (!pad?.connected) continue;
      const [ax, az] = pad.axes;
      if (Math.hypot(ax, az) > 0.22) { this.x += ax; this.z += az; }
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
