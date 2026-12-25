export interface Finish { cleared: number; victory: boolean }
interface Cabinet { hero: string; finish: (result: Finish) => string; leave: () => void }

const PAY = 12;
const PRIZE = 96;
export const hushfallPay = ({ cleared, victory }: Finish) => cleared * PAY + (victory ? PRIZE : 0);

export class HushfallScreen {
  private cover = document.createElement('div');
  private frame = document.createElement('iframe');
  private watch = 0;

  constructor(cabinet: Cabinet) {
    (window as Window & { hushfallCabinet?: Cabinet }).hushfallCabinet = cabinet;
    this.cover.id = 'hushfall';
    this.cover.innerHTML = '<p role="status">Starting Hushfall...</p><button class="go quiet">Back to the arcade</button>';
    this.cover.querySelector('button')!.addEventListener('click', () => cabinet.leave());
    this.frame.title = 'MINITEEN in Carat Land: Hushfall';
    this.frame.allow = 'autoplay; gamepad; fullscreen';
    this.frame.src = 'hushfall/index.html';
    this.cover.append(this.frame);
    document.body.append(this.cover);
    this.cover.querySelector('button')!.focus({ preventScroll: true });
    const began = performance.now();
    this.watch = window.setInterval(() => {
      if (this.frame.contentDocument?.querySelector('[data-leave]')) {
        window.clearInterval(this.watch);
        this.cover.classList.add('on');
        this.frame.contentWindow!.focus();
      } else if (performance.now() - began > 25000) this.cover.querySelector('p')!.textContent = 'Hushfall is taking a long time to start. Check your connection, or try again later.';
    }, 120);
  }

  dispose() {
    window.clearInterval(this.watch);
    this.frame.src = 'about:blank';
    this.cover.remove();
    delete (window as Window & { hushfallCabinet?: Cabinet }).hushfallCabinet;
  }
}
