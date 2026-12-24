import type * as THREE from 'three';
import { Prop } from './field.ts';

const FIRST = 40;
const LATER = 150;

export class Drifters {
  balloon: { prop: Prop; x: number; z: number; from: number; popped: number } | null = null;
  star: { prop: Prop; from: number; x: number; z: number; wished: boolean } | null = null;
  onStar: () => void = () => undefined;
  onBalloon: () => void = () => undefined;
  onLand: () => void = () => undefined;
  private balloonIn = FIRST;
  private starIn = 20;

  constructor(private parent: THREE.Object3D) {}

  update(dt: number, now: number, player: { x: number; z: number }, starry: () => boolean) {
    this.balloonIn -= dt;
    if (!this.balloon && this.balloonIn <= 0) this.sendBalloon(now, player);
    const { balloon } = this;
    if (balloon) {
      if (balloon.popped) {
        const fall = now - balloon.popped;
        balloon.prop.set(balloon.x, Math.max(0, 1.1 - fall * fall * 5), balloon.z, 0, 1 - Math.min(0.35, fall * 0.5));
        if (fall > 0.55) { this.dropBalloon(); this.onLand(); }
      } else {
        balloon.x += dt * 1.05;
        balloon.prop.set(balloon.x, 1.1 + Math.sin(now * 1.3) * 0.18, balloon.z, Math.sin(now * 0.7) * 0.3, 1, Math.sin(now * 1.1) * 0.08);
        if (Math.abs(balloon.x - player.x) > 32 || Math.abs(balloon.z - player.z) > 26) this.dropBalloon();
      }
    }
    this.starIn -= dt;
    if (!this.star && this.starIn <= 0 && !starry()) this.starIn = 2;
    if (!this.star && this.starIn <= 0) {
      this.star = { prop: new Prop('stardrop', 0xffe08a), from: now, x: player.x, z: player.z, wished: false };
      this.parent.add(this.star.prop.group);
      this.onStar();
    }
    if (this.star) {
      const t = (now - this.star.from) / 4.5;
      if (t >= 1) this.dropStar();
      else this.star.prop.set(this.star.x - 13 + t * 24, 4.5 - t * 2.4, this.star.z - 3.6, now * 2, 1.5 * Math.min(1, t * 8, (1 - t) * 6) + 0.001, now * 3);
    }
  }

  sendBalloon(now: number, player: { x: number; z: number }) {
    this.balloon = { prop: new Prop('balloons'), x: player.x - 15, z: player.z + (Math.random() - 0.5) * 5, from: now, popped: 0 };
    this.parent.add(this.balloon.prop.group);
    this.onBalloon();
  }

  soon(what: 'star' | 'balloon') {
    if (what === 'star') this.starIn = 0;
    else this.balloonIn = 0;
  }

  pop(now: number) {
    if (this.balloon) this.balloon.popped = now;
  }

  private dropBalloon() {
    this.balloon?.prop.dispose();
    this.balloon = null;
    this.balloonIn = 200 + Math.random() * 160;
  }

  private dropStar() {
    this.star?.prop.dispose();
    this.star = null;
    this.starIn = 45 + Math.random() * 60;
  }

  clear(settled = false) {
    this.dropBalloon();
    this.dropStar();
    this.balloonIn = settled ? LATER : FIRST;
    this.starIn = 20;
  }
}
