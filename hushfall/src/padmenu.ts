type Way = [number, number];

const WAYS: [number, Way][] = [[12, [0, -1]], [13, [0, 1]], [14, [-1, 0]], [15, [1, 0]]];
const CHOICES = 'button:not([disabled]), input, select';
const FIRST = ['.card:not([disabled])', '.main', 'button:not([disabled])'];
const BACK = '[data-back], [data-stay], [data-resume], [data-leave]';

export class PadMenu {
  private held: boolean[] | null = null;
  private way = '';
  private repeatAt = 0;

  constructor(private open: () => HTMLElement | null, private onAny: () => void, private onChoose: () => void) {}

  update(now: number) {
    const pad = navigator.getGamepads?.().find((one) => one?.connected);
    if (!pad) return;
    const before = this.held ?? pad.buttons.map(() => true);
    this.held = pad.buttons.map((button) => button.pressed);
    const menu = this.open();
    if (!menu) return;
    const fresh = (index: number) => this.held![index] && !before[index];
    const [x = 0, y = 0] = pad.axes;
    const tilt: Way | null = Math.hypot(x, y) < 0.55 ? null : Math.abs(x) > Math.abs(y) ? [Math.sign(x), 0] : [0, Math.sign(y)];
    const way = WAYS.find(([index]) => this.held![index])?.[1] ?? tilt;
    const name = way ? way.join() : '';
    if (way && (name !== this.way || now > this.repeatAt)) {
      this.repeatAt = now + (name === this.way ? 140 : 380);
      this.move(menu, way);
    }
    this.way = name;
    if (fresh(0)) this.press(menu);
    else if (fresh(1)) menu.querySelector<HTMLElement>(BACK)?.click();
    else if (fresh(9)) menu.querySelector<HTMLElement>('[data-resume], [data-stay]')?.click();
    if (way || fresh(0) || fresh(1) || fresh(9)) { document.body.classList.add('pad'); this.onAny(); }
  }

  private focused(menu: HTMLElement) {
    const element = document.activeElement as HTMLElement | null;
    return element && menu.contains(element) && element.matches(CHOICES) ? element : null;
  }

  private first(menu: HTMLElement) {
    return FIRST.map((choice) => menu.querySelector<HTMLElement>(choice)).find(Boolean);
  }

  private press(menu: HTMLElement) {
    const focused = this.focused(menu);
    const target = focused ?? this.first(menu);
    if (!focused && target?.matches('.card')) { target.focus(); return; }
    if (target instanceof HTMLSelectElement) this.cycle(target, 1);
    else if (target) {
      target.click();
      if (target.isConnected) target.focus();
      this.onChoose();
    }
  }

  private cycle(list: HTMLSelectElement, step: number) {
    list.selectedIndex = (list.selectedIndex + step + list.length) % list.length;
    list.dispatchEvent(new Event('input', { bubbles: true }));
  }

  private move(menu: HTMLElement, [dx, dy]: Way) {
    const from = this.focused(menu);
    if (!from) { this.first(menu)?.focus(); return; }
    if (dx && from instanceof HTMLSelectElement) { this.cycle(from, dx); return; }
    if (dx && from instanceof HTMLInputElement && from.type === 'range') {
      from.value = String(Number(from.value) + dx * Number(from.step));
      from.dispatchEvent(new Event('input', { bubbles: true }));
      return;
    }
    const middle = (element: HTMLElement) => { const box = element.getBoundingClientRect(); return { x: box.left + box.width / 2, y: box.top + box.height / 2 }; };
    const start = middle(from);
    let next: HTMLElement | null = null;
    let least = Infinity;
    for (const element of menu.querySelectorAll<HTMLElement>(CHOICES)) {
      if (element === from || !element.offsetParent) continue;
      const { x, y } = middle(element);
      const ahead = (x - start.x) * dx + (y - start.y) * dy;
      const aside = Math.abs((x - start.x) * dy) + Math.abs((y - start.y) * dx);
      if (ahead < 4 || ahead + aside * 2 >= least) continue;
      least = ahead + aside * 2;
      next = element;
    }
    next?.focus();
  }
}
