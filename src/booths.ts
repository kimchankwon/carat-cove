import * as THREE from 'three';
import type { Effect } from './audio.ts';
import type { BitKind } from './bits.ts';
import { BUMP, BumpGame, NEED_WINS } from './bump.ts';
import { DREAM_SPOT } from './dreams.ts';
import { Prop } from './field.ts';
import { Figure, PET_SIZE, type Act, type Art } from './figures.ts';
import { clamp, damp } from './math.ts';
import { ANGLE, BIN, HAND, NEED, ROUNDS, THROWS, TOSS, TossGame, aimFrom, binAt, preview, type Level } from './toss.ts';

export type CabinetName = 'toss' | 'bump';
export const CABINETS: Record<CabinetName, { title: string; about: string; rules: typeof TOSS | typeof BUMP }> = {
  toss: { title: 'Paper Toss', about: `Get ${NEED} of ${THROWS} paper balls in the bin, twice. Watch the wind.`, rules: TOSS },
  bump: { title: 'Bump', about: `Shove a neighbour off the ring before they shove you. First to ${NEED_WINS} rounds.`, rules: BUMP },
};
export const LEVEL_NAMES: Record<Level, string> = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };

export interface BoothTools {
  play: (effect: Effect) => void;
  burst: (kind: BitKind, x: number, y: number, z: number, count: number, reach?: number, spread?: number) => void;
  buzz: (length: number, strength?: number) => void;
  calm: boolean;
}
export interface Player { name: string; art: Art }
export interface Rival { name: string; art: Art }
export interface Board { title: string; marks: ('won' | 'lost' | 'open')[]; wind: number | null; tug: number | null; shout: string; hint: string; action: string }
export interface Outcome { won: boolean; score: number }
export type Drag = 'down' | 'move' | 'up' | 'tap' | 'cancel';

const LANE = DREAM_SPOT.z + 0.5;
const at = (x: number) => DREAM_SPOT.x + x;

type Piece = [model: string, x: number, z: number, color?: number, turn?: number, scale?: number, y?: number];
interface Scenery { floor: string; sky: number; pieces: Piece[] }

const COURSES: Record<Level, Scenery> = {
  easy: {
    floor: 'lawnfloor', sky: 0xbfe3f7,
    pieces: [
      ['fence', -5, -2.6], ['fence', -3.9, -2.6], ['fence', -2.8, -2.6], ['fence', 2.8, -2.6], ['fence', 3.9, -2.6], ['fence', 5, -2.6],
      ['tree', -5.4, -3.8], ['fruittree', 5.3, -3.9, 0xff8a9c], ['bush', -1.3, -3], ['bush', 1.5, -3.1], ['planter', 0.1, -2.7], ['pennants', 0, -2.9, 0xffffff, 0, 1, 2.6],
      ['cloudpuff', -4.2, -6, 0xffffff, 0, 1.5, 4.2], ['cloudpuff', 3.4, -6.4, 0xffffff, 0, 1.9, 4.9],
    ],
  },
  medium: {
    floor: 'sandfloor', sky: 0xa9e2ee,
    pieces: [
      ['parasol', -4.6, -2.2, 0xf7a8b4], ['parasol', 4.8, -2.5, 0x92a8d1], ['sandhill', 0.2, -2.6], ['shell', -2.7, -2, 0xffd9c8], ['starfish', 2.5, -1.9, 0xff9d8a], ['conch', 3.4, -2.2, 0xffe3c2],
      ['balloons', -2.2, -3.4], ['cloudpuff', 2.8, -6, 0xffffff, 0, 1.6, 4.4], ['cloudpuff', -4.6, -6.6, 0xffffff, 0, 2, 5],
    ],
  },
  hard: {
    floor: 'roofdeck', sky: 0x5a5fa8,
    pieces: [
      ['skyline', 0, -5.4], ['streetlamp', -5, -2.4], ['streetlamp', 5, -2.4], ['crystallamp', -2.6, -2.7], ['planter', 2.4, -2.8], ['starlamp', 0, -2.9], ['pennants', 0, -3, 0xffffff, 0, 1, 2.8],
    ],
  },
};
const STAND = -3.1;
const BENCHES = [{ z: 0.4, height: 0.3 }, { z: -0.3, height: 0.6 }];
const RING: Piece[] = [['bumpring', 0, 0], ['crowdstand', 0, STAND], ['bumppost', -3.1, -1.6], ['bumppost', 3.1, -1.6], ['pennants', 0, -1.7, 0xffffff, 0, 1, 2.9], ['balloons', 4.5, -1.6]];
const RING_FLOORS: Record<Level, Pick<Scenery, 'floor' | 'sky'>> = { easy: { floor: 'lawnfloor', sky: 0xf7d6df }, medium: { floor: 'sandfloor', sky: 0xbfd6f5 }, hard: { floor: 'roofdeck', sky: 0x6a63b0 } };

export abstract class Booth {
  readonly group = new THREE.Group();
  readonly view = { pitch: 0.24, distance: 14.6, half: 4.7, lift: 2.35 };
  readonly level: Level;
  readonly sky: number;
  outcome: Outcome | null = null;
  protected readonly tools: BoothTools;
  protected readonly player: Player;
  protected readonly figure: Figure;
  protected time = 0;
  protected device: 'keys' | 'touch' | 'pad' = 'keys';
  private props: Prop[] = [];
  private figures: Figure[] = [];

  constructor(level: Level, player: Player, scenery: Scenery, tools: BoothTools) {
    this.level = level;
    this.sky = scenery.sky;
    this.player = player;
    this.tools = tools;
    this.prop(scenery.floor).set(at(0), 0, DREAM_SPOT.z - 0.6);
    for (const [model, x, z, color, turn = 0, scale = 1, y = 0] of scenery.pieces) this.prop(model, color).set(at(x), y, LANE + z, turn, scale);
    this.figure = this.cast(player.art, PET_SIZE, true);
  }

  protected prop(model: string, color?: number) {
    const prop = new Prop(model, color);
    this.props.push(prop);
    this.group.add(prop.group);
    return prop;
  }

  protected cast(art: Art, size: number, pet = false) {
    const figure = new Figure(art, size, pet).addTo(this.group);
    this.figures.push(figure);
    return figure;
  }

  update(dt: number, device: 'keys' | 'touch' | 'pad') {
    this.time += dt;
    this.device = device;
    this.run(dt);
  }

  protected abstract run(dt: number): void;
  abstract board(): Board;
  abstract press(): void;
  abstract steer(x: number, z: number, dt: number): void;
  abstract drag(phase: Drag, x: number, y: number): void;
  abstract get decided(): Outcome | null;

  dispose() {
    this.group.removeFromParent();
    this.props.forEach((prop) => prop.dispose());
    this.figures.forEach((figure) => figure.dispose());
  }
}

const DOTS: Record<Level, number> = { easy: 10, medium: 7, hard: 5 };
const HIDDEN = 0.001;

export class TossBooth extends Booth {
  private game: TossGame;
  private ball = this.prop('paperball');
  private bin = this.prop('tossbin', 0x92a8d1);
  private flag = this.prop('tossflag', 0xf7a8b4);
  private fan = this.prop('deskfan');
  private sock = this.prop('windsock');
  private blocks = [this.prop('bookblock')];
  private dots: Prop[];
  private aim = { angle: 0.95, power: 0.55 };
  private from: { x: number; y: number } | null = null;
  private wait = 0;
  private mood: { act: Act; until: number } | null = null;
  private shout = { text: 'Round 1', until: 1.4 };
  private sunk = -9;
  private wiggle = 0;

  constructor(level: Level, player: Player, tools: BoothTools) {
    super(level, player, COURSES[level], tools);
    this.game = new TossGame(level);
    this.dots = Array.from({ length: DOTS[level] }, () => this.prop('paperball', 0xffffff));
    this.prop('tossmat', 0xf7a8b4).set(at(HAND.x - 0.35), 0.01, LANE);
  }

  private get ready() {
    return !this.game.shot && !this.game.over && !this.game.settled && this.wait <= 0;
  }

  press() {
    if (this.ready) this.throw();
  }

  private throw() {
    if (!this.game.throw(this.aim.angle, this.aim.power)) return;
    this.mood = { act: 'jump', until: this.time + 0.45 };
    this.figure.bump();
    this.tools.play('lift');
    this.tools.buzz(12, 0.3);
  }

  steer(x: number, z: number, dt: number) {
    if (!this.ready || this.from || (!x && !z)) return;
    this.aim.power = clamp(this.aim.power + x * dt * 0.55, 0.02, 1);
    this.aim.angle = clamp(this.aim.angle - z * dt * 0.8, ANGLE.least, ANGLE.most);
  }

  get decided() {
    const { settled, landed, round, total } = this.game;
    return settled && (landed < NEED || round === ROUNDS - 1) ? { won: landed >= NEED, score: total } : null;
  }

  drag(phase: Drag, x: number, y: number) {
    if (phase === 'tap') return;
    if (phase === 'cancel') { this.from = null; return; }
    if (phase === 'down') { this.from = this.ready ? { x, y } : null; return; }
    if (!this.from) return;
    const pull = aimFrom(x - this.from.x, y - this.from.y, Math.min(window.innerWidth, window.innerHeight) * 0.42);
    if (pull.power > 0.06) this.aim = pull;
    if (phase === 'move') return;
    this.from = null;
    if (pull.power > 0.06 && this.ready) this.throw();
  }

  protected run(dt: number) {
    const { game, tools } = this;
    const { course } = game;
    if (game.shot) {
      const { x, y } = game.shot;
      const event = game.update(this.time - dt, dt);
      if (event === 'knock') { tools.play('knock'); if (Math.abs(x - binAt(course, this.time)) < 0.8) this.wiggle = 1; }
      if (event === 'in') {
        this.sunk = this.time;
        this.wiggle = 1;
        tools.play(game.landed >= NEED ? 'catch' : 'star');
        tools.burst('party', at(binAt(course, this.time)), BIN.tall + 0.2, LANE, 18, 1.2, 0.3);
        tools.buzz(25);
        this.mood = { act: 'hop', until: this.time + 1.3 };
        this.say(game.landed >= NEED ? 'Round won!' : 'In!', 1);
      } else if (event === 'miss') {
        tools.play('miss');
        this.mood = { act: 'sad', until: this.time + 1 };
        this.say(game.settled ? 'Out of throws' : Math.abs(x - binAt(course, this.time)) < 0.9 && y < 0.6 ? 'So close' : 'Missed', 1);
      }
      if (event === 'in' || event === 'miss') this.wait = game.settled ? 1.5 : 0.75;
    } else if (this.wait > 0) {
      this.wait -= dt;
      if (this.wait <= 0) {
        const round = game.round;
        game.next();
        if (game.over) this.outcome = { won: game.over.won, score: game.over.total };
        else if (game.round !== round) { this.say(`Round ${game.round + 1}`, 1.4); tools.play('bite'); }
      }
    }
    this.draw(dt);
  }

  private say(text: string, seconds: number) {
    this.shout = { text, until: this.time + seconds };
  }

  private draw(dt: number) {
    const { game, aim, time } = this;
    const { course, shot } = game;
    const calm = this.tools.calm;
    const pull = this.from && this.ready ? aim.power : 0;
    if (this.mood && this.mood.until < time) this.mood = null;
    this.figure.flex.roll = damp(this.figure.flex.roll, pull * 0.3 - (this.mood?.act === 'jump' ? 0.22 : 0), 16, dt);
    this.figure.flex.squat = damp(this.figure.flex.squat, pull * 0.12, 16, dt);
    this.figure.update(dt, at(HAND.x - 0.42), LANE, 0, 1, this.mood?.act ?? null, 0.15);
    const falling = time - this.sunk;
    if (shot) this.ball.set(at(shot.x), shot.y, LANE + 0.02, shot.spin * 0.3, 1, -shot.spin);
    else if (falling < 0.25) this.ball.set(at(binAt(course, time)), BIN.tall - falling * 2.6, LANE, time * 4, 1, time * 5);
    else if (this.ready) this.ball.set(at(HAND.x - Math.cos(aim.angle) * pull * 0.45), HAND.y - Math.sin(aim.angle) * pull * 0.45 + (calm ? 0 : Math.sin(time * 3) * 0.02), LANE + 0.05, 0.4, 1, pull);
    else this.ball.set(0, -20, 0, 0, HIDDEN);
    const path = this.ready ? preview(course, aim.angle, aim.power, this.dots.length) : [];
    this.dots.forEach((dot, i) => { if (path[i] && path[i].y > 0.1) dot.set(at(path[i].x), path[i].y, LANE - 0.05, i, 0.5 - i * 0.025); else dot.set(0, -20, 0, 0, HIDDEN); });
    this.wiggle = Math.max(0, this.wiggle - dt * 2.2);
    this.bin.set(at(binAt(course, time)), 0, LANE, 0, 1, calm ? 0 : Math.sin(time * 34) * 0.09 * this.wiggle);
    this.flag.set(at(binAt(course, time)), 0, LANE - 0.95);
    this.blocks.forEach((prop, i) => { const block = course.blocks[i]; if (block) prop.set(at(block.x), 0, LANE, 0, [block.wide / 1.4, block.tall / 1.1, 1]); else prop.set(0, -20, 0, 0, HIDDEN); });
    const blow = course.wind;
    const flutter = calm ? 0 : Math.sin(time * (3 + Math.abs(blow) * 2)) * 0.05;
    if (blow) {
      this.sock.set(at(4.3), 0, LANE - 1.3, blow > 0 ? 0 : Math.PI, 1, flutter);
      this.fan.set(at(blow > 0 ? -4.5 : 4.6), 0, LANE - 0.5, blow > 0 ? 0 : Math.PI, 1, flutter * 0.4);
    } else for (const prop of [this.sock, this.fan]) prop.set(0, -20, 0, 0, HIDDEN);
  }

  board(): Board {
    const { game } = this;
    const hint = this.device === 'touch' ? 'Drag back, then let go to throw' : this.device === 'pad' ? 'Stick to aim, A to throw' : 'Drag back and let go, or aim with the arrows and press E';
    return {
      title: `Paper Toss, round ${game.round + 1} of 2`,
      marks: Array.from({ length: THROWS }, (_, i) => (game.marks[i] === undefined ? 'open' : game.marks[i] ? 'won' : 'lost')),
      wind: game.rules.wind ? game.course.wind : null,
      tug: null,
      shout: this.time < this.shout.until ? this.shout.text : '',
      hint: this.ready && !game.thrown && !game.round ? `${hint}. ${NEED} in the bin wins.` : '',
      action: '',
    };
  }
}

const RING_TOP = 0.36;
const REACH = 1.75;

export class BumpBooth extends Booth {
  private game: BumpGame;
  private foe: Figure;
  private crowd: { figure: Figure; x: number }[];
  private gong = this.prop('bumpgong');
  private push = 0;
  private lunge = 0;
  private struck = -9;
  private shownAt = 0;
  private note = { text: 'Round 1', until: 1.3 };
  private rounds: boolean[] = [];

  constructor(level: Level, player: Player, private rival: Rival, crowd: { art: Art; pet: boolean }[], tools: BoothTools) {
    super(level, player, { ...RING_FLOORS[level], pieces: RING }, tools);
    this.view.half = 4.9;
    this.view.distance = 13.6;
    this.view.lift = 1.75;
    this.game = new BumpGame(level);
    this.foe = this.cast(rival.art, 0.74);
    this.crowd = crowd.slice(0, 6).map(({ art, pet }, i, all) => ({ figure: this.cast(art, pet ? 0.46 : 0.62, pet), x: (i - (all.length - 1) / 2) * 1.15 }));
  }

  steer() {
    return undefined;
  }

  get decided() {
    const { wins, losses } = this.game;
    return Math.max(wins, losses) >= NEED_WINS ? { won: wins > losses, score: wins } : null;
  }

  drag(phase: Drag) {
    if (phase === 'down' || phase === 'tap') this.press();
  }

  press() {
    const { tools } = this;
    const result = this.game.press();
    if (result === 'early') {
      tools.play('miss');
      this.note = { text: 'Too early', until: this.time + 0.7 };
      this.lunge = 0.6;
    } else if (result === 'shove') {
      this.lunge = 1;
      this.figure.bump();
      tools.play('wood');
      tools.buzz(10, 0.4);
      if (Math.random() < 0.5) tools.burst('dust', at(this.push - 0.2), RING_TOP + 0.1, LANE + 0.2, 2, 0.5, 0.3);
    }
  }

  protected run(dt: number) {
    const { game, tools } = this;
    const entered = game.update(dt);
    this.shownAt = entered ? 0 : this.shownAt + dt;
    if (entered === 'push') {
      this.struck = this.time;
      this.note = { text: 'Push!', until: this.time + 0.8 };
      tools.play('gong');
      tools.buzz(40, 0.8);
      tools.burst('shine', at(-4.7), 1.2, LANE - 1, 12, 1, 0.3);
    } else if (entered === 'fallen') {
      this.rounds.push(game.won);
      this.note = { text: game.won ? 'You win the round!' : `${this.rival.name} wins the round`, until: this.time + 1.7 };
      tools.play(game.won ? 'catch' : 'miss');
      tools.burst(game.won ? 'party' : 'dust', at(game.won ? REACH : -REACH), 0.8, LANE, 20, 1.4, 0.5);
    } else if (entered === 'ready') {
      this.note = { text: `Round ${this.rounds.length + 1}`, until: this.time + 1 };
      tools.play('bite');
    } else if (entered === 'over') this.outcome = { won: game.wins > game.losses, score: game.wins };
    this.push = damp(this.push, game.phase === 'ready' ? 0 : clamp(game.tug, -1, 1) * REACH, 14, dt);
    this.lunge = Math.max(0, this.lunge - dt * 7);
    this.draw(dt);
  }

  private draw(dt: number) {
    const { game, time, figure, foe } = this;
    const calm = this.tools.calm;
    const shoving = game.phase === 'push';
    const apart = game.phase === 'ready' ? 0.75 : game.phase === 'wait' ? 0.12 : 0;
    const shake = shoving && !calm ? Math.sin(time * 31) * 0.02 : 0;
    const ended = game.phase === 'fallen' || game.phase === 'over';
    const flight = clamp(this.shownAt / 0.55, 0, 1);
    const tumble = (side: number, figure: Figure) => {
      figure.flex.roll = calm ? 0 : -side * Math.sin(Math.min(1, flight) * Math.PI) * 0.7;
      figure.update(dt, at(side * (REACH + 0.75 + flight * 1.15)), LANE + 0.2 + flight * 0.8, 0, -side, flight < 1 ? 'jump' : 'sad', RING_TOP * (1 - flight) + Math.sin(flight * Math.PI) * 0.9);
    };
    const hold = shoving ? 1 : game.phase === 'wait' ? 0.6 : 0;
    if (ended && !game.won) tumble(-1, figure);
    else {
      figure.flex.roll = damp(figure.flex.roll, -(hold * 0.16 + this.lunge * 0.2), 20, dt);
      figure.flex.squat = damp(figure.flex.squat, hold * 0.06, 12, dt);
      figure.update(dt, at(this.push - 0.5 - apart + shake + this.lunge * 0.08), LANE, 0, 1, ended ? 'hop' : shoving ? 'happy' : null, RING_TOP);
    }
    if (ended && game.won) tumble(1, foe);
    else {
      foe.flex.roll = damp(foe.flex.roll, hold * 0.14 + (shoving && !calm ? Math.max(0, Math.sin(time * this.game.rules.taps * 3)) * 0.1 : 0), 20, dt);
      foe.flex.squat = damp(foe.flex.squat, hold * 0.05, 12, dt);
      foe.update(dt, at(this.push + 0.6 + apart - shake), LANE, 0, -1, ended ? 'hop' : shoving ? 'sad' : null, RING_TOP);
    }
    const ring = time - this.struck;
    this.gong.set(at(-4.7), 0, LANE - 1.2, calm || ring > 1.6 ? 0 : Math.sin(ring * 22) * 0.22 * (1 - ring / 1.6));
    this.crowd.forEach(({ figure: fan, x }, i) => fan.update(dt, at(x), LANE + STAND + BENCHES[i % 2].z, 0, i % 2 ? 1 : -1, shoving ? (['hop', 'dance', 'wave'] as const)[i % 3] : ended ? 'hop' : null, BENCHES[i % 2].height));
  }

  board(): Board {
    const { game } = this;
    const key = this.device === 'pad' ? 'A' : 'E or Space';
    const hints: Partial<Record<typeof game.phase, string>> = { ready: `${this.player.name} against ${this.rival.name}`, wait: 'Wait for the gong...', push: this.device === 'touch' ? 'Tap as fast as you can' : `Press ${key} as fast as you can` };
    return {
      title: `Bump, round ${Math.min(this.rounds.length + (game.phase === 'fallen' || game.phase === 'over' ? 0 : 1), NEED_WINS * 2 - 1)}`,
      marks: Array.from({ length: NEED_WINS * 2 - 1 }, (_, i) => (this.rounds[i] === undefined ? 'open' : this.rounds[i] ? 'won' : 'lost')),
      wind: null,
      tug: game.tug,
      shout: this.time < this.note.until ? this.note.text : '',
      hint: hints[game.phase] ?? '',
      action: game.phase === 'wait' || game.phase === 'push' ? 'Bump!' : '',
    };
  }
}
