import type { Act } from './figures.ts';

export const SAMPLE = 0.1;
export const BATCH = 0.5;
export const DELAY = 0.6;
const KEPT = 1.6;
export const ACTS: string[] = ['idle', 'walk1', 'walk2', 'jump', 'happy', 'sad', 'rest', 'talk', 'dance', 'hop', 'wave', 'sit', 'sleep', 'hold'] satisfies Act[];

export interface Said { n: number; phrase: string }
export interface Step { trail: number[]; place: string; act: string; lift: number; yaw: number; said: Said | null }
export interface Pace { x: number; z: number; place: string; act: Act | null; lift: number; yaw: number }

export const actOf = (name: string) => (ACTS.includes(name) ? name as Act : null);

export class Recorder {
  private trail: { t: number; x: number; z: number }[] = [];
  private last = { place: '', act: '', lift: 0, yaw: 0 };
  private sampledAt = -Infinity;
  private sentAt = -Infinity;
  private fresh = false;
  said: Said | null = null;

  say(phrase: string) {
    this.said = { n: (this.said?.n ?? 0) + 1, phrase };
    this.fresh = true;
  }

  again() {
    this.fresh = true;
  }

  record(now: number, { x, z, place, act, lift, yaw }: Pace) {
    const state = { place, act: act ?? '', lift: Math.round(lift * 100) / 100, yaw: Math.round(yaw * 100) / 100 };
    const turned = state.place !== this.last.place || state.act !== this.last.act || state.lift !== this.last.lift || state.yaw !== this.last.yaw;
    if (!turned && now - this.sampledAt < SAMPLE) return;
    const before = this.trail.at(-1);
    const at = { t: Math.round(now * 1000), x: Math.round(x * 100), z: Math.round(z * 100) };
    const moved = !before || before.x !== at.x || before.z !== at.z;
    if (turned) {
      this.trail = [];
      this.last = state;
    } else if (!moved) return;
    else if (before && at.t - before.t > SAMPLE * 2500) this.trail.push({ ...before, t: at.t - SAMPLE * 1000 });
    this.trail.push(at);
    this.sampledAt = now;
    this.fresh = true;
  }

  take(now: number): Step | null {
    if (!this.fresh || now - this.sentAt < BATCH || !this.trail.length) return null;
    this.fresh = false;
    this.sentAt = now;
    const from = this.trail.at(-1)!.t - KEPT * 1000;
    this.trail = this.trail.filter(({ t }) => t >= from);
    return { trail: this.trail.flatMap(({ t, x, z }) => [t, x, z]), ...this.last, said: this.said };
  }
}

interface Mark extends Pace { t: number }

export class Playback {
  private marks: Mark[] = [];
  private lag = Infinity;
  private newest = -Infinity;
  private heard: number | null = null;
  phrase: { id: string; until: number } | null = null;

  hear(now: number, { trail, place, act, lift, yaw, said }: Step) {
    if (said && this.heard !== null && said.n > this.heard) this.phrase = { id: said.phrase, until: now + 5 };
    this.heard = said?.n ?? 0;
    const newest = this.newest;
    for (let i = 0; i + 2 < trail.length; i += 3) {
      const [t, x, z] = [trail[i] / 1000, trail[i + 1] / 100, trail[i + 2] / 100];
      if (t > newest && [t, x, z].every(Number.isFinite)) this.marks.push({ t, x, z, place, act: actOf(act), lift, yaw });
    }
    this.newest = this.marks.at(-1)?.t ?? newest;
    if (this.newest === newest) return;
    if (this.marks.length > 400) this.marks.splice(0, this.marks.length - 400);
    const late = now - this.newest;
    this.lag = late < this.lag || late > this.lag + 5 ? late : this.lag + (late - this.lag) * 0.04;
  }

  at(now: number): Pace | null {
    const time = now - this.lag - DELAY;
    while (this.marks.length > 1 && this.marks[1].t <= time) this.marks.shift();
    const [from, to] = this.marks;
    if (!from) return null;
    if (!to || time <= from.t || to.place !== from.place) return from;
    const part = (time - from.t) / (to.t - from.t);
    return { ...from, x: from.x + (to.x - from.x) * part, z: from.z + (to.z - from.z) * part };
  }
}
