import { clamp } from './math.ts';
import type { Level } from './toss.ts';

export const BUMP: Record<Level, { cost: number; joy: number; win: number; lose: number; taps: number }> = {
  easy: { cost: 5, joy: 5, win: 30, lose: 8, taps: 3 },
  medium: { cost: 8, joy: 9, win: 50, lose: 12, taps: 4.6 },
  hard: { cost: 12, joy: 14, win: 80, lose: 20, taps: 6 },
};

const SHOVE = 0.045;
const MASH = 0.02;
const GAIN = 0.3;
const DRAIN = 0.9;
const EARLY = 0.12;
export const NEED_WINS = 2;

export type Phase = 'ready' | 'wait' | 'push' | 'fallen' | 'over';

export class BumpGame {
  readonly level: Level;
  readonly rules: (typeof BUMP)[Level];
  phase: Phase = 'ready';
  tug = 0;
  mash = 0;
  wins = 0;
  losses = 0;
  won = false;
  early = 0;
  private clock = 0;
  private hold = 1.4;
  private surge = 0;
  private random: () => number;

  constructor(level: Level, random: () => number = Math.random) {
    this.level = level;
    this.rules = BUMP[level];
    this.random = random;
  }

  press() {
    if (this.phase === 'wait') {
      this.early++;
      this.tug = clamp(this.tug - EARLY, -0.6, 1);
      return 'early';
    }
    if (this.phase !== 'push') return null;
    this.tug += SHOVE + MASH * this.mash;
    this.mash = Math.min(1, this.mash + GAIN);
    return 'shove';
  }

  update(dt: number): Phase | null {
    this.clock += dt;
    if (this.phase === 'ready' && this.clock >= this.hold) return this.enter('wait', 0.9 + this.random() * 1.7);
    if (this.phase === 'wait' && this.clock >= this.hold) {
      this.surge = this.random() * Math.PI * 2;
      return this.enter('push', 0);
    }
    if (this.phase === 'push') {
      this.mash = Math.max(0, this.mash - DRAIN * dt);
      const swell = 1 + Math.sin(this.clock * 2.3 + this.surge) * 0.3;
      this.tug -= this.rules.taps * (SHOVE + MASH) * swell * Math.min(1, 0.35 + this.clock * 0.5) * dt;
      if (Math.abs(this.tug) < 1) return null;
      this.won = this.tug > 0;
      this.tug = this.won ? 1 : -1;
      if (this.won) this.wins++; else this.losses++;
      return this.enter('fallen', 2);
    }
    if (this.phase === 'fallen' && this.clock >= this.hold) {
      if (this.wins >= NEED_WINS || this.losses >= NEED_WINS) return this.enter('over', 0);
      this.tug = this.mash = this.early = 0;
      return this.enter('ready', 1.1);
    }
    return null;
  }

  private enter(phase: Phase, hold: number) {
    this.phase = phase;
    this.clock = 0;
    this.hold = hold;
    return phase;
  }
}
