import { clamp } from './math.ts';

export type Level = 'easy' | 'medium' | 'hard';
export const LEVELS: Level[] = ['easy', 'medium', 'hard'];
export interface Block { x: number; wide: number; tall: number }
export interface Course { bin: number; slide: number; pace: number; wind: number; blocks: Block[] }
export interface Shot { x: number; y: number; vx: number; vy: number; spin: number; age: number; rested: boolean; bounces: number }

export const GRAVITY = 9.8;
export const HAND = { x: -3.1, y: 0.95 };
export const BIN = { tall: 0.95, mouth: 0.4 };
export const BALL = 0.16;
export const THROWS = 5;
export const NEED = 3;
export const ROUNDS = 2;
export const POWER = { least: 3.4, most: 10.4 };
export const ANGLE = { least: 0.25, most: 1.42 };
const EDGE = 5.4;

export const TOSS: Record<Level, { cost: number; joy: number; win: number; lose: number; wind: number; slide: number; blocks: number; far: [number, number] }> = {
  easy: { cost: 8, joy: 5, win: 40, lose: 10, wind: 0, slide: 0, blocks: 0, far: [1.4, 2.6] },
  medium: { cost: 11, joy: 9, win: 70, lose: 15, wind: 1.6, slide: 0, blocks: 1, far: [1.8, 3.1] },
  hard: { cost: 14, joy: 14, win: 110, lose: 25, wind: 2.8, slide: 0.65, blocks: 1, far: [1.9, 2.7] },
};

export function layCourse(level: Level, round: number, random: () => number): Course {
  const rules = TOSS[level];
  const bin = rules.far[0] + random() * (rules.far[1] - rules.far[0]);
  const wind = Math.round((rules.wind ? (random() < 0.5 ? -1 : 1) * (0.45 + random() * 0.55) * rules.wind : 0) * 10) / 10;
  const blocks = rules.blocks ? [{ x: -0.9 + random() * 0.7, wide: 1.3, tall: round ? 1.7 : 1.1 }] : [];
  return { bin, slide: rules.slide * (round ? 1 : 0.7), pace: 1.1, wind, blocks };
}

export const binAt = (course: Course, time: number) => course.bin + Math.sin(time * course.pace) * course.slide;

export const launch = (angle: number, power: number): Shot => {
  const speed = POWER.least + clamp(power, 0, 1) * (POWER.most - POWER.least);
  return { x: HAND.x, y: HAND.y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, spin: 0, age: 0, rested: false, bounces: 0 };
};

const STEP = 1 / 240;

export function fly(shot: Shot, course: Course, time: number, dt: number): 'in' | 'miss' | 'knock' | null {
  let event: 'knock' | null = null;
  for (let left = dt; left > 1e-6 && !shot.rested; left -= STEP) {
    const step = Math.min(STEP, left);
    const before = shot.y;
    shot.age += step;
    shot.vx += course.wind * step * (shot.bounces ? 0.2 : 1);
    shot.vy -= GRAVITY * step;
    shot.x += shot.vx * step;
    shot.y += shot.vy * step;
    shot.spin += shot.vx * step * 2;
    const bin = binAt(course, time + dt - left);
    const off = shot.x - bin;
    if (shot.vy < 0 && before >= BIN.tall && shot.y < BIN.tall && Math.abs(off) < BIN.mouth) return 'in';
    if (shot.y < BIN.tall && Math.abs(off) < BIN.mouth + 0.12 + BALL * 0.5 && Math.abs(off) >= BIN.mouth - 0.02) {
      shot.vx = Math.sign(off) * Math.max(0.6, Math.abs(shot.vx) * 0.4);
      shot.x = bin + Math.sign(off) * (BIN.mouth + 0.13 + BALL * 0.5);
      shot.bounces++;
      event = 'knock';
    }
    for (const block of course.blocks) {
      const side = shot.x - block.x;
      if (Math.abs(side) > block.wide / 2 + BALL * 0.6 || shot.y > block.tall + BALL * 0.6) continue;
      if (before >= block.tall) { shot.y = block.tall + BALL * 0.6; shot.vy = Math.abs(shot.vy) * 0.35; shot.vx *= 0.6; if (Math.abs(shot.vy) < 0.5) shot.rested = true; }
      else { shot.x = block.x + Math.sign(side) * (block.wide / 2 + BALL * 0.62); shot.vx *= -0.35; }
      shot.bounces++;
      event = 'knock';
    }
    if (shot.y < BALL) {
      shot.y = BALL;
      if (shot.vy < -1.2) event = 'knock';
      shot.vy = Math.abs(shot.vy) * 0.35;
      shot.vx *= 0.55;
      shot.bounces++;
      if (Math.abs(shot.vy) < 0.6) shot.rested = true;
    }
    if (shot.x < -EDGE || shot.x > EDGE || shot.age > 6) shot.rested = true;
  }
  return shot.rested ? 'miss' : event;
}

export function preview(course: Course, angle: number, power: number, points: number) {
  const shot = launch(angle, power);
  return Array.from({ length: points }, () => {
    for (let i = 0; i < 4; i++) {
      shot.vx += course.wind / 60;
      shot.vy -= GRAVITY / 60;
      shot.x += shot.vx / 60;
      shot.y += shot.vy / 60;
    }
    return { x: shot.x, y: shot.y };
  });
}

export function aimFrom(dx: number, dy: number, reach: number) {
  const length = Math.hypot(dx, dy);
  return { angle: clamp(Math.atan2(dy, Math.max(0.001, -dx)), ANGLE.least, ANGLE.most), power: clamp(length / reach, 0, 1) };
}

export class TossGame {
  readonly level: Level;
  readonly rules: (typeof TOSS)[Level];
  round = 0;
  thrown = 0;
  landed = 0;
  total = 0;
  marks: boolean[] = [];
  course: Course;
  shot: Shot | null = null;
  over: { won: boolean; total: number } | null = null;
  private random: () => number;

  constructor(level: Level, random: () => number = Math.random) {
    this.level = level;
    this.rules = TOSS[level];
    this.random = random;
    this.course = layCourse(level, 0, random);
  }

  throw(angle: number, power: number) {
    if (this.shot || this.over || this.settled) return false;
    this.shot = launch(angle, power);
    return true;
  }

  get settled() {
    return this.landed >= NEED || this.thrown >= THROWS || this.landed + THROWS - this.thrown < NEED;
  }

  update(time: number, dt: number) {
    if (!this.shot) return null;
    const event = fly(this.shot, this.course, time, dt);
    if (event === 'in' || event === 'miss') {
      this.shot = null;
      this.thrown++;
      this.marks.push(event === 'in');
      if (event === 'in') { this.landed++; this.total++; }
    }
    return event;
  }

  next() {
    if (this.shot || this.over) return;
    if (!this.settled) {
      const { bin, blocks } = this.course;
      this.course = { ...layCourse(this.level, this.round, this.random), bin, blocks };
      return;
    }
    const passed = this.landed >= NEED;
    if (!passed || this.round === ROUNDS - 1) { this.over = { won: passed, total: this.total }; return; }
    this.round++;
    this.thrown = this.landed = 0;
    this.marks = [];
    this.course = layCourse(this.level, this.round, this.random);
  }
}
