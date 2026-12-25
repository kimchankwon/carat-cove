import * as THREE from 'three';
import { FLINGS, liveShape, PAD_REACH, PANEL, panelSide, PODIUM_REACH, PODIUMS, RAILS, SYNC_SPOTS, UNIT_REACH, UNIT_SPOTS, type DungeonId, type LiveKind } from './dungeons';
import type { Foe } from './foe';
import { Shape } from './fx';
import type { Game } from './game';
import { clamp, damp, pick, rand, TAU } from './math';
import { ActorMaterial, shared } from './shading';
import type { Rock } from './world';

export interface Struck { x: number; z: number; radius: number }
export interface Sign { x: number; y: number; z: number; text: string; color: number }

interface Live extends Struck {
  kind: LiveKind; hp: number; rest: number; punch: number; grown: number; mesh: THREE.Mesh<THREE.BufferGeometry, ActorMaterial>; rock: Rock | null; hitAt: number; lit: boolean;
}

const SHOCK_WARN = 1.25;
const SHOCK_REST = 1.35;
const SHOCK_LIVE = 0.4;
const FIRE_REACH = 3.9;
const POD_REACH = 3.1;
const CART_HALF = 1.05;
const MAX_ENCORES = 2;
const LAW_SPAN = 9;
const UNITS = [
  { sign: 'Hip-Hop: hit harder', color: 0xffc94a },
  { sign: 'Vocal: homing notes', color: 0x7fb0ff },
  { sign: 'Performance: free dashes', color: 0xff8fae },
];
interface Law { text: string; might?: number; heft?: number; feet?: number; pace?: number; mercy?: number; size?: number }
const LAWS: Law[] = [
  { text: 'You hit harder', might: 1.7 },
  { text: 'Huge shoves', heft: 3.2, might: 1.15 },
  { text: 'Quick feet', feet: 1.35, might: 1.15 },
  { text: 'Slow monsters', pace: 0.55 },
  { text: 'Tiny monsters', size: 0.6, mercy: 0.5 },
];

export class Delve {
  clock = 0;
  span = 1;
  late = false;
  fuel = 1;
  remix = false;
  encores = 0;
  signs: Sign[] = [];
  might = 1;
  heft = 1;
  feet = 1;
  pace = 1;
  mercy = 1;
  size = 1;
  private suspects = new Set<Foe>();
  private culprits: number[] = [];
  private tell = 0;
  private pulseRate = 75;
  private alarm = 0;
  private restless = 0;
  private active = 0;
  private coming = -1;
  private charge = 0;
  private armed = false;
  private shares = [0, 0];
  private bills: Law[] = [];
  private lawLeft = 0;
  private wave = 0;
  private winner = 0;
  private lights = 0;
  private bet = -9;
  private flung = new Map<object, number>();
  private id: DungeonId | null = null;
  private lives: Live[] = [];
  private timer = 0;
  private side = 0;
  private ticking = 0;
  private cart: { x: number; z: number; way: number; mesh: THREE.Mesh<THREE.BufferGeometry, ActorMaterial>; mark: string } | null = null;

  constructor(private game: Game) {}

  get readout(): { text: string; hurry: boolean } | null {
    if (this.game.phase !== 'fight') return null;
    if (this.id === 'escape') return { text: this.late ? 'Locked in' : String(Math.ceil(this.clock)), hurry: this.clock <= 10 };
    if (this.id === 'insomnia') return { text: `♥ ${Math.round(this.pulseRate)}`, hurry: this.alarm > 0 };
    if (this.id === 'sync') return { text: `${this.lives.filter((live) => live.lit).length} / 6`, hurry: false };
    return null;
  }

  private growth() { return 1 + this.game.stageNumber * 0.09; }
  private sting(base: number) { return base * (1 + this.game.stageNumber * 0.03) * this.game.rules.hurt; }
  private strike(x: number, z: number, radius: number, damage: number, color: number, extra = {}) {
    this.game.strikeArea(x, z, radius, damage * this.growth(), { source: 'proc', color, force: 9, heavy: 1, ...extra });
  }

  private add(kind: LiveKind, x: number, z: number, radius: number, hp: number, solid: number) {
    const material = new ActorMaterial();
    const mesh = new THREE.Mesh(liveShape(kind), material);
    mesh.position.set(x, 0, z);
    mesh.rotation.y = kind === 'amp' ? Math.atan2(-x, -z) * 0.5 : kind === 'fire' ? 0 : rand(-0.6, 0.6);
    this.game.stage.scene.add(mesh);
    const rock = solid ? { x, z, r: solid } : null;
    if (rock) this.game.world.rocks.push(rock);
    this.lives.push({ kind, x, z, radius, hp, rest: 0, punch: 0, grown: 1, mesh, rock, hitAt: -9, lit: false });
  }

  private scatter(kind: LiveKind, count: number, radius: number, hp: number, solid: number, gap: number) {
    const { world } = this.game;
    for (let tries = 0, placed = 0; placed < count && tries < 240; tries++) {
      const x = rand(-world.halfX + 2, world.halfX - 2);
      const z = rand(-world.halfZ + 1.8, world.halfZ - 1.8);
      if (Math.hypot(x, z - (world.halfZ - 2.2)) < 3 || !world.free(x, z, radius + 0.7) || this.lives.some((live) => Math.hypot(live.x - x, live.z - z) < gap)) continue;
      this.add(kind, x, z, radius, hp, solid);
      placed++;
    }
  }

  private calm() {
    this.signs = [];
    this.might = this.heft = this.feet = this.pace = this.mercy = this.size = 1;
  }

  enter(id: DungeonId | null, remix = false) {
    this.leave();
    this.id = id;
    this.remix = remix;
    this.encores = this.wave = this.alarm = this.restless = this.charge = this.lawLeft = this.lights = this.ticking = 0;
    this.pulseRate = 75;
    this.shares = [0, 0];
    this.bills = [];
    this.active = (Math.random() * 3) | 0;
    this.coming = -1;
    this.armed = false;
    this.bet = -9;
    const { game } = this;
    const { world } = game;
    this.timer = 3;
    this.side = 0;
    this.fuel = 1;
    this.late = false;
    this.clock = 0;
    world.pulse(0, 0, 0, 0);
    if (id === 'mine') { world.pulse(RAILS[0] * world.halfZ, RAILS[1] * world.halfZ); this.scatter('lump', 7, 0.95, 3, 0.7, 3); }
    else if (id === 'greenhouse') this.scatter('pod', remix ? 10 : 8, 0.75, 1, 0, 3.2);
    else if (id === 'manor') this.scatter('key', 3, 0.7, 1, 0, 6);
    else if (id === 'sync') for (const spot of SYNC_SPOTS) this.add('dark', spot.x, spot.z, 0.75, 1, 0.42);
    else if (id === 'units') this.timer = remix ? 5.5 : 9;
    else if (id === 'rink') world.pulse(remix ? 1 : 0);
    else if (id === 'camp') this.add('fire', 0, -0.6, 1.2, 1, 1.15);
    else if (id === 'bunker') for (const x of [-0.52, 0.52]) for (const z of [-0.5, 0.32]) this.add('amp', x * world.halfX, z * world.halfZ, 1.1, 1, 0.95);
    else if (id === 'escape') { this.span = this.clock = Math.round((22 + game.stageNumber * 0.6) * Math.sqrt(game.rules.crowd / game.rules.dealt) * (remix ? 0.68 : 1)); world.pulse(1); }
  }

  leave() {
    for (const live of this.lives) { live.mesh.removeFromParent(); live.mesh.material.dispose(); }
    this.lives = [];
    this.dropCart();
    this.gavel?.();
    this.gavel = null;
    this.suspects.clear();
    this.flung.clear();
    this.calm();
    this.id = null;
  }

  private dropCart() {
    this.cart?.mesh.removeFromParent();
    this.cart?.mesh.material.dispose();
    this.cart = null;
  }

  touch(test: (spot: Struck) => boolean, angle: number) {
    const { time } = this.game;
    let any = false;
    for (const live of [...this.lives]) {
      if (live.kind === 'fire' || live.kind === 'key' || live.lit || live.rest > 0 || time - live.hitAt < 0.14 || !test(live)) continue;
      live.hitAt = time;
      any = true;
      this.hit(live, angle);
    }
    return any;
  }

  private hit(live: Live, angle: number) {
    const { game } = this;
    const { fx, audio } = game;
    const { x, z } = live;
    live.punch = 1;
    if (live.kind === 'dark') this.kindle(live);
    else if (live.kind === 'lump') {
      live.hp--;
      audio.hit('glass', 0.8);
      fx.shatter(x, 1, z, [0x9fe4ff, 0xffffff, 0xff9cc8], live.hp ? 6 : 22, 8, 0.2, angle, 2.6);
      fx.light(x, 1, z, 4, 0x7fd8ff, 1, 0.2);
      game.stage.shake(0.1);
      game.dropCrystal(x, z);
      if (live.hp) return;
      audio.death('glass', false);
      fx.shockwave(x, z, 2.6, 0x9fe4ff, 0.4);
      for (let i = 0; i < 3; i++) game.dropCrystal(x, z);
      this.remove(live);
    } else if (live.kind === 'pod') {
      live.rest = 9;
      live.grown = 0;
      audio.element('bloom');
      audio.boom(0.35);
      fx.shockwave(x, z, POD_REACH, 0xff8fc4, 0.4);
      fx.ripple(x, z, 0.8, 0xff8fc4);
      fx.burst({ x, y: 0.8, z, count: 34, color: [0xff7fb4, 0xffd45c, 0xb4f08c, 0xffffff], speed: 11, up: 5, gravity: 9, size: 0.42, life: 0.9, shape: Shape.petal });
      fx.light(x, 1, z, 5, 0xff9fcc, 1.4, 0.3);
      game.stage.shake(0.18);
      this.strike(x, z, POD_REACH, 30, 0xff8fc4, { force: 14, heavy: 1.2, thorn: 6 });
      if (game.time - this.bet < 2.4) {
        this.bet = -9;
        game.announce('Bet won!');
        game.audio.ui('pick');
        for (let i = 0; i < 4; i++) game.dropCrystal(x, z);
      } else this.bet = game.time;
      if (this.remix) for (const other of this.lives) if (other !== live && other.rest <= 0 && Math.hypot(other.x - x, other.z - z) < 6.6) game.after(0.26, () => { if (this.id === 'greenhouse' && other.rest <= 0) this.hit(other, angle); });
    } else if (live.kind === 'amp') {
      live.rest = 3.2;
      this.blast(live, angle);
      const answer = this.remix && this.lives.filter((other) => other.rest <= 0).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
      if (answer) game.after(0.42, () => {
        if (this.id !== 'bunker' || answer.rest > 0) return;
        const foe = game.nearestFoe(answer.x, answer.z, 20);
        answer.rest = 3.2;
        answer.punch = 1;
        this.blast(answer, foe ? Math.atan2(foe.z - answer.z, foe.x - answer.x) : angle);
      });
    }
  }

  makeWay() {
    const { portals, halfZ } = this.game.world;
    for (const live of [...this.lives]) {
      if (live.kind === 'fire' || live.z > -halfZ + 6.6 || portals.every((portal) => Math.abs(portal.x - live.x) > 2.7)) continue;
      this.game.fx.burst({ x: live.x, y: 0.7, z: live.z, count: 16, color: [0xffffff, 0xf7cac9], speed: 5, size: 0.8, life: 0.6, shape: Shape.smoke, alpha: 0.7 });
      this.remove(live);
    }
  }

  private remove(live: Live) {
    live.mesh.removeFromParent();
    live.mesh.material.dispose();
    this.lives = this.lives.filter((other) => other !== live);
    const { world } = this.game;
    world.rocks = world.rocks.filter((rock) => rock !== live.rock);
  }

  private blast(live: Live, angle: number) {
    const { game } = this;
    const { x, z } = live;
    game.audio.boom(0.7);
    game.stage.shake(0.28);
    game.stage.distort(x, 1, z, 0.02);
    for (let i = 0; i < 3; i++) game.after(i * 0.07, () => game.fx.slash(x, z, angle, 3 + i * 1.8, 1.7, i % 2 ? 0xffd45c : 0xff7a9c, 0.3, 0, 0.7, 0.9));
    for (let i = 0; i < 12; i++) game.fx.burst({ x, y: 1, z, count: 1, color: [0xff7a9c, 0xffd45c, 0xffffff], speed: 17, angle: angle + rand(-0.7, 0.7), spread: 0, size: 0.55, life: 0.55, shape: Shape.note });
    game.strikeArc(x, z, angle, 7.5, 0.85, 34 * this.growth(), { source: 'proc', color: 0xff7a9c, force: 22, heavy: 1.4, stun: 0.8 });
  }

  dashed(x: number, z: number, angle: number) {
    this.touch((spot) => Math.hypot(spot.x - x, spot.z - z) < spot.radius + 0.5, angle);
  }

  feed(foe: Foe) {
    this.fuel = Math.min(1, this.fuel + 0.22);
    if (this.id === 'escape' && this.remix && !this.late) this.clock = Math.min(this.span, this.clock + 1);
    if (this.suspects.delete(foe)) this.caught(foe);
  }

  stirred(amount: number) {
    if (this.id !== 'insomnia' || this.game.phase !== 'fight') return;
    this.restless = 0.45;
    if (this.alarm <= 0) this.pulseRate = Math.min(140, this.pulseRate + amount);
  }

  joined(foe: Foe, index: number, total: number) {
    if (this.id !== 'mafia') return;
    if (!index) {
      const first = (Math.random() * total) | 0;
      this.culprits = this.suspects.size ? [] : this.remix && total > 2 ? [first, (first + 1 + ((Math.random() * (total - 1)) | 0)) % total] : [first];
    }
    if (!this.culprits.includes(index)) return;
    foe.maxHp *= 1.3;
    foe.hp = foe.maxHp;
    this.suspects.add(foe);
  }

  power(foe: Foe) { return this.might * (this.suspects.size && !this.suspects.has(foe) ? 0.6 : 1); }

  private triumph() {
    const { player } = this.game;
    player.celebrate(0.7);
    player.bounce(8);
    this.game.freeze(0.07);
  }

  private caught(culprit: Foe) {
    const { game } = this;
    if (this.suspects.size) { game.announce('One down. Who else?'); return; }
    game.announce('Caught you!');
    this.triumph();
    game.audio.chant();
    game.fx.shockwave(culprit.x, culprit.z, 12, 0xf2c14e, 0.7);
    game.fx.ripple(culprit.x, culprit.z, 1.2, 0xf2c14e);
    game.after(0.16, () => {
      for (const foe of [...game.foes]) if (foe.alive && !foe.boss) {
        game.fx.burst({ x: foe.x, y: foe.height, z: foe.z, count: 8, color: [0xf2c14e, 0xffffff], speed: 5, up: 3, size: 0.4, life: 0.6, shape: Shape.gem });
        game.damageFoe(foe, foe.maxHp * 4 / Math.max(0.2, game.player.power * game.rules.dealt), { source: 'proc', color: 0xf2c14e, force: 8, heavy: 1.1, stun: 1.8, angle: Math.atan2(foe.z - culprit.z, foe.x - culprit.x) });
      }
    });
  }

  private kindle(live: Live) {
    const { game } = this;
    live.lit = true;
    live.rest = 5.5;
    live.mesh.geometry = liveShape(live.x < 0 ? 'rose' : 'blue');
    const color = live.x < 0 ? 0xff9fbc : 0x8fb0ff;
    game.audio.ui('light');
    game.fx.burst({ x: live.x, y: 2.2, z: live.z, count: 20, color: [color, 0xffffff], speed: 6, up: 3, size: 0.32, life: 0.7, shape: Shape.gem });
    game.fx.shockwave(live.x, live.z, 2.4, color, 0.4);
    if (this.lives.every((other) => other.lit)) game.after(0.3, () => this.concert());
  }

  private douse(live: Live) {
    live.lit = false;
    live.rest = 0.4;
    live.punch = 1;
    live.mesh.geometry = liveShape('dark');
    this.game.fx.burst({ x: live.x, y: 2, z: live.z, count: 10, color: 0x9ca4c0, speed: 2, up: 2, size: 0.8, life: 0.6, shape: Shape.smoke, alpha: 0.7 });
  }

  private concert() {
    const { game } = this;
    if (this.id !== 'sync' || game.phase !== 'fight') return;
    this.wave = 1;
    game.announce('In sync!');
    this.triumph();
    game.audio.cheer(1);
    game.audio.chant();
    game.stage.shake(0.35);
    for (let i = 0; i < 3; i++) game.after(i * 0.12, () => game.fx.shockwave(0, 0, [9, 6, 13][i], [0xf7a8b4, 0xffffff, 0x92a8f0][i], i ? 0.36 : 0.5));
    game.fx.ripple(0, 0, 1.3, 0xf7cac9);
    this.strike(0, 0, 24, 62, 0xf7cac9, { stun: 1, force: 12 });
    game.player.addGauge(20);
    this.lives.forEach((live, i) => game.after(0.8 + i * 0.08, () => { if (this.id === 'sync') this.douse(live); }));
  }

  slam(foe: Foe, speed: number) {
    const { game } = this;
    if (!game.gate(foe, 'wall', 0.7)) return;
    const angle = Math.atan2(foe.vz, foe.vx);
    foe.vx *= -0.45;
    foe.vz *= -0.45;
    game.fx.shatter(foe.x, 0.8, foe.z, [0xffffff, 0xbfe8ff, 0x7fc8ff], 14, 8, 0.2, angle + Math.PI, 2.4);
    game.fx.shockwave(foe.x, foe.z, 2.2, 0xffffff, 0.35);
    game.audio.boom(0.35);
    game.audio.element('frost');
    game.damageFoe(foe, clamp(speed * 2.1, 12, 34) * this.growth(), { source: 'proc', color: 0xbfe8ff, force: 0, heavy: 1.3, angle, stun: 0.7 });
  }

  update(dt: number) {
    const { game } = this;
    const fighting = game.phase === 'fight';
    for (const live of this.lives) {
      live.punch = damp(live.punch, 0, 9, dt);
      if (live.rest > 0) live.rest = Math.max(0, live.rest - dt);
      if (live.kind === 'pod') live.grown = live.rest > 0 ? clamp(1 - live.rest / 9, 0, 1) ** 3 * 0.8 : damp(live.grown, 1, 8, dt);
      const breathe = live.kind === 'pod' && live.rest <= 0 ? Math.sin(game.time * 4 + live.x) * 0.05 : live.kind === 'amp' ? game.audio.beat * 0.05 : 0;
      live.mesh.scale.set((1 + live.punch * 0.2 - breathe) * Math.max(0.12, live.grown), (1 - live.punch * 0.24 + breathe) * Math.max(0.12, live.grown), (1 + live.punch * 0.2 - breathe) * Math.max(0.12, live.grown));
      live.mesh.material.own.uFlash.value = live.punch * 0.6;
      live.mesh.material.own.uGlowBoost.value = live.kind === 'amp' && live.rest > 0 ? -0.6 : 0;
      game.world.shadow(live.x, live.z, live.radius * 1.35 * Math.max(0.3, live.grown));
      if (live.kind === 'lump') game.fx.glow(live.x, 0.9, live.z, 2.4, 0x5cc8ff, 0.24);
    }
    this.wave = Math.max(0, this.wave - dt * 1.4);
    if (this.id === 'encore') this.encore(dt);
    else if (this.id === 'units') this.reverse(dt, fighting);
    else if (this.id === 'mafia') this.watch(dt, fighting);
    else if (this.id === 'insomnia') this.rest(dt, fighting);
    else if (this.id === 'sync') this.pulseLights(dt, fighting);
    else if (this.id === 'debate') this.argue(dt, fighting);
    else if (this.id === 'manor') this.switchOn(dt, fighting);
    else if (this.id === 'rink' && this.remix) this.fling();
    else if (this.id === 'camp') this.tend(dt);
    else if (this.id === 'mine') { this.rail(dt, fighting); this.shimmer(); }
    else if (this.id === 'circuit') this.shock(dt, fighting);
    else if (this.id === 'bunker' && fighting) this.pump(dt);
    else if (this.id === 'escape' && fighting) this.countdown(dt);
  }

  private tend(dt: number) {
    const { game } = this;
    const { fx, player } = game;
    const fire = this.lives[0];
    if (!fire) return;
    if (game.phase === 'fight') this.fuel = Math.max(0.25, this.fuel - dt / (this.remix ? 11 : 26));
    const reach = FIRE_REACH * (0.55 + this.fuel * 0.45);
    game.world.pulse(reach);
    if (this.remix && game.phase === 'fight') for (let n = dt * 220; Math.random() < n; n--) fx.burst({ x: rand(-game.world.halfX, game.world.halfX), y: rand(5, 8), z: rand(-game.world.halfZ, game.world.halfZ), count: 1, color: 0x9fd0ff, speed: 0.1, up: -15, size: 0.13, life: 0.5, drag: 0, shape: Shape.spark, stretch: 1 });
    const { x, z } = fire;
    for (let i = 0; i < 5; i++) {
      const sway = Math.sin(game.time * (7 + i) + i * 2) * 0.16;
      const tall = (1.5 - i * 0.22) * (0.5 + this.fuel * 0.7);
      fx.glow(x + sway + (i - 2) * 0.2, 0.5 + i * 0.34 * (0.5 + this.fuel), z + 0.1, tall * 1.7, [0xff5a20, 0xff7a2a, 0xffa03c, 0xffd05c, 0xfff0a0][i], 0.85);
    }
    fx.holdLight(x, 1.6, z, reach + 6, 0xffa050, 0.95 + Math.sin(game.time * 13) * 0.06);
    if (Math.random() < dt * 26) fx.burst({ x: x + rand(-0.6, 0.6), y: 0.7, z: z + rand(-0.4, 0.4), count: 1, color: [0xffd05c, 0xff7a2a], speed: 0.8, up: 5, size: 0.24, life: 1.1 });
    this.ticking -= dt;
    if (this.ticking <= 0) {
      this.ticking = 0.45;
      fx.shockwave(x, z, reach, 0xffa050, 0.42);
      if (game.phase === 'fight') game.strikeArea(x, z, 1.9, 9 * this.growth(), { source: 'proc', color: 0xff8a3c, force: 1, heavy: 0.4 });
    }
    if (game.phase === 'fight' && Math.hypot(player.x - x, player.z - z) < reach) {
      player.heal(2.6 * game.rules.heal * dt, true);
      if (player.hp < player.maxHp && Math.random() < dt * 7) fx.burst({ x: player.x, y: 0.5, z: player.z, count: 1, color: 0xffb468, speed: 0.6, up: 3, size: 0.3, life: 0.8, shape: Shape.heart });
    }
  }

  private shimmer() {
    const { player, fx, time } = this.game;
    const far = (live: Live) => Math.hypot(live.x - player.x, live.z - player.z);
    this.lives.filter((live) => live.rest <= 0).sort((a, b) => far(a) - far(b)).slice(0, 3).forEach((live) => fx.holdLight(live.x, 0.9, live.z, 3.4, 0x7fdcff, 0.5 + Math.sin(time * 2 + live.x) * 0.08));
  }

  private rail(dt: number, fighting: boolean) {
    const { game } = this;
    const { world, fx, player } = game;
    const { cart } = this;
    if (cart) {
      cart.x += cart.way * 17 * dt;
      cart.mesh.position.set(cart.x, Math.abs(Math.sin(cart.x * 2.4)) * 0.07, cart.z);
      cart.mesh.rotation.z = Math.sin(cart.x * 2.1) * 0.05;
      world.shadow(cart.x, cart.z, 1.6);
      fx.holdLight(cart.x + cart.way * 1.6, 1, cart.z, 4.5, 0xffe0a0, 0.8);
      fx.burst({ x: cart.x - cart.way, y: 0.15, z: cart.z + rand(-0.5, 0.5), count: 1, color: [0xffd05c, 0xffffff], speed: 5, up: 3, gravity: 12, size: 0.2, life: 0.4, shape: Shape.spark });
      if (fighting) {
        game.strikeArea(cart.x, cart.z, CART_HALF, 46 * this.growth(), { source: 'proc', color: 0xffc878, force: 24, heavy: 1.6, once: cart.mark, angle: cart.way > 0 ? 0 : Math.PI });
        if (Math.abs(player.x - cart.x) < 1.5 && Math.abs(player.z - cart.z) < CART_HALF) player.hurt(this.sting(15), player.z > cart.z ? Math.PI / 2 : -Math.PI / 2);
      }
      if (Math.abs(cart.x) > world.halfX + 5) {
        const back = this.remix && fighting && !cart.mark.endsWith('back');
        const { z, way } = cart;
        this.dropCart();
        if (back) this.send(z, -way, 'back');
      }
      return;
    }
    if (!fighting || (this.timer -= dt) > 0) return;
    this.timer = this.remix ? 7.5 : 5.5;
    const z = RAILS[(this.side = 1 - this.side)] * world.halfZ;
    this.send(z, Math.random() < 0.5 ? -1 : 1);
  }

  private send(z: number, way: number, tag = '') {
    const { game } = this;
    const { world, fx, audio } = game;
    const delay = 1.25 * game.rules.windup;
    fx.warnLine(-way * world.halfX, z, way > 0 ? 0 : Math.PI, world.halfX * 2, CART_HALF, delay);
    audio.warn();
    game.after(delay - 0.15, () => {
      if (this.id !== 'mine' || game.phase !== 'fight') return;
      const mesh = new THREE.Mesh(liveShape('cart'), new ActorMaterial());
      mesh.rotation.y = way > 0 ? 0 : Math.PI;
      mesh.position.set(-way * (world.halfX + 4), 0, z);
      game.stage.scene.add(mesh);
      this.cart = { x: -way * (world.halfX + 4), z, way, mesh, mark: `cart${game.serial()}${tag}` };
      audio.boom(0.4);
    });
  }

  private shock(dt: number, fighting: boolean) {
    const { game } = this;
    const { world, fx, player, audio } = game;
    const rows = this.remix ? 1 : 0;
    if (!fighting) { world.pulse(this.side, 0, 0, rows); return; }
    const before = this.ticking;
    this.ticking += dt;
    const warn = SHOCK_WARN * game.rules.windup;
    const at = this.ticking - SHOCK_REST * (this.remix ? 0.45 : 1);
    if (at < 0) { world.pulse(this.side, 0, 0, rows); return; }
    if (before < SHOCK_REST * (this.remix ? 0.45 : 1)) audio.warn();
    if (at < warn) { world.pulse(this.side, at / warn, 0, rows); return; }
    const flare = 1 - (at - warn) / SHOCK_LIVE;
    if (before - SHOCK_REST * (this.remix ? 0.45 : 1) < warn) {
      audio.element('spark');
      audio.crack();
      game.stage.shake(0.2);
      const { side } = this;
      const caught = (x: number, z: number) => (this.remix ? ((Math.floor(z / PANEL + 0.5) % 3) + 3) % 3 : panelSide(x, z)) === side;
      if (caught(player.x, player.z)) player.hurt(this.sting(11), rand(0, TAU));
      for (const foe of [...game.foes]) if (foe.alive && foe.phase !== 'spawn' && caught(foe.x, foe.z)) {
        fx.burst({ x: foe.x, y: 1, z: foe.z, count: 6, color: [0xffe14d, 0xffffff], speed: 6, size: 0.5, life: 0.3, shape: Shape.bolt });
        game.damageFoe(foe, 26 * this.growth(), { source: 'proc', color: 0xffe14d, force: 2, heavy: 1, stun: 0.8 });
      }
      for (let i = 0; i < 26; i++) {
        const x = rand(-world.halfX, world.halfX);
        const z = rand(-world.halfZ, world.halfZ);
        if (caught(x, z)) fx.burst({ x, y: 0.4, z, count: 1, color: [0xffe14d, 0xbfe4ff], speed: 1, up: 4, size: 0.8, life: 0.3, shape: Shape.bolt });
      }
    }
    if (flare <= 0) { this.ticking = 0; this.side = this.remix ? (this.side + 1) % 3 : 1 - this.side; world.pulse(this.side, 0, 0, rows); return; }
    world.pulse(this.side, 1, flare, rows);
  }

  private pump(dt: number) {
    if ((this.timer -= dt) > 0) return;
    const { game } = this;
    const ready = this.lives.filter((live) => live.rest <= 0);
    const beat = game.audio.bar / 4;
    this.timer = Math.max(3, game.audio.bar * 2);
    const live = ready[this.side++ % Math.max(1, ready.length)];
    if (!live) return;
    const { x, z } = live;
    const delay = Math.max(0.9, beat * 2) * game.rules.windup;
    let warning: ReturnType<typeof game.fx.warnCircle> | null = game.fx.warnCircle(x, z, 4, delay);
    const answered = () => live.rest > 0;
    game.audio.warn();
    game.process(delay, (t) => { if (answered()) { game.fx.cancel(warning); warning = null; return; } live.punch = Math.max(live.punch, t * 0.4 * Math.abs(Math.sin(t * 20))); });
    game.after(delay, () => {
      if (this.id !== 'bunker' || game.phase !== 'fight' || answered()) return;
      live.punch = 1;
      game.audio.boom(0.8);
      game.stage.shake(0.3);
      game.fx.shockwave(x, z, 5, 0xff7a9c, 0.45);
      game.fx.shockwave(x, z, 3.4, 0xffd45c, 0.35);
      game.fx.ripple(x, z, 1.1, 0xff7a9c);
      this.strike(x, z, 4, 20, 0xff7a9c, { force: 20 });
      const { player } = game;
      if (Math.hypot(player.x - x, player.z - z) < 4.2 && player.dashing <= 0 && player.airborne <= 0) {
        const angle = Math.atan2(player.z - z, player.x - x);
        player.hurt(this.sting(8), angle);
        player.vx += Math.cos(angle) * 15;
        player.vz += Math.sin(angle) * 15;
      }
    });
  }

  private countdown(dt: number) {
    const { game } = this;
    if (this.late) return;
    const before = Math.ceil(this.clock);
    this.clock = Math.max(0, this.clock - dt);
    game.world.pulse(this.clock / this.span, this.clock < 10 ? 1 : 0);
    if (this.clock < 10 && Math.ceil(this.clock) !== before) game.audio.ui('move');
    if (this.clock > 0) return;
    this.late = true;
    game.audio.roar();
    game.stage.shake(0.6);
    game.announce('Locked in! Something big wants out too.', true);
    game.reinforce();
  }

  private encore(dt: number) {
    const { game } = this;
    const { player, fx, world } = game;
    const open = game.phase === 'portals' && this.encores < MAX_ENCORES;
    const inside = Math.hypot(player.x, player.z) < PAD_REACH;
    if (!open) this.armed = false;
    else if (!inside) this.armed = true;
    this.charge = open && this.armed && inside ? this.charge + dt / 1.1 : damp(this.charge, 0, 8, dt);
    world.pulse(clamp(this.charge, 0, 1), open ? 0.65 + Math.sin(game.time * 5) * 0.35 : 0);
    this.signs = open ? [{ x: 0, y: 2.9, z: 0, text: this.encores ? 'One last encore?' : 'Encore?', color: 0xffd447 }] : [];
    if (!open) return;
    fx.holdLight(0, 1, 0, 5, 0xffe08a, 0.8);
    if (Math.random() < dt * 22) fx.burst({ x: rand(-1.6, 1.6), y: 0.2, z: rand(-1.6, 1.6), count: 1, color: [0xffe08a, 0xffffff], speed: 0.4, up: 4, size: 0.24, life: 0.9, shape: Shape.star });
    if (this.charge < 1) return;
    this.charge = 0;
    this.encores++;
    this.signs = [];
    fx.shockwave(0, 0, 10, 0xffd447, 0.7);
    fx.burst({ x: 0, y: 1, z: 0, count: 70, color: [0xffd447, 0xff8fae, 0x8fb4ff, 0xffffff], speed: 9, up: 13, gravity: 12, drag: 1.2, size: 0.3, life: 1.8, shape: Shape.petal });
    game.encore(this.encores);
    this.triumph();
    game.stage.shake(0.3);
  }

  private reverse(dt: number, fighting: boolean) {
    const { game } = this;
    const { player, fx, world } = game;
    this.calm();
    if (!fighting) { world.pulse(-1, -1); return; }
    this.timer -= dt;
    if (this.timer < 1.6 && this.coming < 0) { this.coming = (this.active + (Math.random() < 0.5 ? 1 : 2)) % 3; game.audio.warn(); }
    if (this.timer <= 0) {
      this.active = this.coming;
      this.coming = -1;
      this.timer = this.remix ? 5.5 : 9;
      const spot = UNIT_SPOTS[this.active];
      fx.shockwave(spot.x, spot.z, UNIT_REACH + 1, UNITS[this.active].color, 0.5);
      game.audio.ui('light');
    }
    world.pulse(this.active, this.coming);
    const spot = UNIT_SPOTS[this.active];
    const { sign, color } = UNITS[this.active];
    this.signs = [{ x: spot.x, y: 0.2, z: spot.z + UNIT_REACH + 0.3, text: sign, color }];
    fx.holdLight(spot.x, 1, spot.z, UNIT_REACH + 2.4, color, 0.8);
    if (Math.hypot(player.x - spot.x, player.z - spot.z) > UNIT_REACH) return;
    if (Math.random() < dt * 18) fx.burst({ x: player.x + rand(-0.7, 0.7), y: 0.2, z: player.z, count: 1, color, speed: 0.4, up: 4, size: 0.26, life: 0.6, shape: Shape.star });
    this.might = 1.25;
    if (this.active === 0) { this.might = 1.8; this.heft = 1.5; return; }
    if (this.active === 2) {
      this.feet = 1.3;
      if (player.dashing <= 0) player.dashes = player.maxDashes;
      return;
    }
    if ((this.ticking -= dt) > 0) return;
    this.ticking = 0.42;
    const foe = game.nearestFoe(player.x, player.z, 12);
    if (foe) game.shoot({ x: player.x, z: player.z, angle: Math.atan2(foe.z - player.z, foe.x - player.x) + rand(-0.7, 0.7), speed: 13, damage: 11 * this.growth(), radius: 0.36, life: 1.2, pierce: 0, homing: 7, color, glow: 0xffffff, shape: Shape.note, source: 'proc', force: 3 });
  }

  private watch(dt: number, fighting: boolean) {
    const { game } = this;
    if (!fighting) return;
    this.tell = (this.tell + dt) % 2.4;
    const show = this.tell < 0.6 ? Math.sin((this.tell / 0.6) * Math.PI) : 0;
    for (const foe of this.suspects) {
      if (!foe.alive) { this.suspects.delete(foe); continue; }
      if (show <= 0) continue;
      const y = foe.height + 0.55;
      game.fx.glow(foe.x, foe.height * 0.5, foe.z, 3.4 * show, 0xffc83c, 0.6);
      game.fx.glow(foe.x, y, foe.z, 1.1 * show, 0xffc83c, 1, Shape.gem);
      game.fx.glow(foe.x, y, foe.z, 2.2 * show, 0xfff0b0, 0.9, Shape.star, this.tell * 3);
      game.fx.holdLight(foe.x, 1, foe.z, 3.4, 0xffc83c, show);
    }
  }

  private rest(dt: number, fighting: boolean) {
    const { game } = this;
    const { player, fx, world } = game;
    this.calm();
    this.restless -= dt;
    if (this.alarm > 0) {
      this.alarm -= dt;
      this.pulseRate = damp(this.pulseRate, 128, 6, dt);
      if (this.alarm <= 0) this.pulseRate = 96;
      this.pace = 1.35;
    } else if (this.restless <= 0) this.pulseRate = Math.max(60, this.pulseRate - 22 * dt);
    world.pulse((this.pulseRate - 60) / 80);
    if (!fighting) return;
    if (this.pulseRate >= 120 && this.alarm <= 0) {
      this.alarm = 4;
      game.audio.roar();
      game.announce('You woke them up!');
      fx.shockwave(player.x, player.z, 10, 0xff4a68, 0.6);
      game.foes.forEach((foe, i) => game.after(0.12 + i * 0.05, () => { if (foe.alive) foe.startle(); }));
    }
    if (this.pulseRate > 86) return;
    this.pace = 0.5;
    this.might = 1.45;
    for (const foe of game.foes) if (foe.alive && Math.random() < dt * 2.6) fx.burst({ x: foe.x + 0.4, y: foe.height, z: foe.z, count: 1, color: [0xbfe0ff, 0xffffff], speed: 0.5, up: 1.7, size: 0.34, life: 1.2, shape: Shape.ring });
  }

  private pulseLights(dt: number, fighting: boolean) {
    const { game } = this;
    for (const live of this.lives) {
      if (!live.lit) continue;
      const color = live.x < 0 ? 0xff9fbc : 0x8fb0ff;
      game.fx.holdLight(live.x, 1.6, live.z, 4, color, 0.7);
      game.fx.glow(live.x, 2.1, live.z, 2.6, color, 0.45);
      if (fighting && live.rest <= 0 && this.lights <= 0 && game.foes.some((foe) => foe.alive && foe.phase !== 'spawn' && Math.hypot(foe.x - live.x, foe.z - live.z) < foe.radius + 0.95)) {
        this.douse(live);
        this.lights = 1.2;
      }
    }
    this.lights -= dt;
    game.world.pulse(this.lives.filter((live) => live.lit).length / 6, this.wave);
  }

  private argue(dt: number, fighting: boolean) {
    const { game } = this;
    const { player, fx, world } = game;
    this.lawLeft -= dt;
    if (!fighting) { this.calm(); world.pulse(0); return; }
    if (this.lawLeft > 0) { world.pulse(this.winner ? 0 : this.lawLeft / LAW_SPAN, this.winner ? this.lawLeft / LAW_SPAN : 0, 1 - this.winner, this.wave); return; }
    if (!this.bills.length) {
      this.calm();
      const first = pick(LAWS);
      this.bills = [first, pick(LAWS.filter((law) => law !== first))];
      this.shares = [0, 0];
    }
    this.signs = PODIUMS.map((spot, i) => ({ x: spot.x, y: 0.2, z: spot.z - PODIUM_REACH - 0.5, text: this.bills[i].text, color: i ? 0x5cd0c4 : 0xff9480 }));
    PODIUMS.forEach((spot, i) => {
      const held = Math.hypot(player.x - spot.x, player.z - spot.z) < PODIUM_REACH;
      const heckled = game.foes.some((foe) => foe.alive && Math.hypot(foe.x - spot.x, foe.z - spot.z) < PODIUM_REACH);
      this.shares[i] = clamp(this.shares[i] + (held ? dt / (heckled ? 3.6 : 2.2) : -dt * 0.3), 0, 1);
      if (held && Math.random() < dt * 14) fx.burst({ x: player.x, y: 0.4, z: player.z, count: 1, color: i ? 0x5cd0c4 : 0xff9480, speed: 0.6, up: 3, size: 0.26, life: 0.7, shape: Shape.star });
    });
    world.pulse(this.shares[0], this.shares[1], 0, 0);
    const side = this.shares.findIndex((share) => share >= 1);
    if (side >= 0) this.pass(side);
  }

  private pass(side: number) {
    const { game } = this;
    const { world, fx, audio, stage } = game;
    const law = this.bills[side];
    this.bills = [];
    this.winner = side;
    this.lawLeft = LAW_SPAN;
    this.might = law.might ?? 1;
    this.heft = law.heft ?? 1;
    this.feet = law.feet ?? 1;
    this.pace = law.pace ?? 1;
    this.mercy = law.mercy ?? 1;
    this.size = law.size ?? 1;
    this.signs = [{ x: 0, y: 0.2, z: -world.halfZ + 1.2, text: `New rule: ${law.text.toLowerCase()}`, color: 0xffb74d }];
    audio.chant();
    const x = side ? -world.halfX / 2 : world.halfX / 2;
    const mesh = new THREE.Mesh(liveShape('mallet'), new ActorMaterial());
    stage.scene.add(mesh);
    const done = () => { mesh.removeFromParent(); mesh.material.dispose(); };
    mesh.position.set(x + 2.9, 12, 0);
    fx.seal(x, 0, 4.4, 0.8, 0xffb74d);
    game.glance(x, 1.25);
    game.process(0.68, (age) => {
      const t = clamp((age - 0.3) / 0.7, 0, 1);
      mesh.position.y = 12 + Math.sin(Math.min(1, age / 0.3) * Math.PI) * 0.8 - 10.8 * t * t * t;
      mesh.rotation.z = (1 - t) * (side ? 0.7 : -0.7);
    }, () => {
      this.wave = 1;
      this.triumph();
      audio.boom(1);
      stage.shake(0.55);
      stage.distort(x, 0, 0, 0.03);
      fx.shockwave(x, 0, 8, 0xffb74d, 0.5);
      fx.ripple(x, 0, 1.2, 0xffb74d);
      fx.burst({ x, y: 0.3, z: 0, count: 30, color: [0xffffff, 0xffe0b0], speed: 12, size: 1.2, life: 0.6, shape: Shape.smoke, alpha: 0.7 });
      for (const foe of [...game.foes]) if (foe.alive && foe.phase !== 'spawn' && Math.sign(foe.x) === Math.sign(x)) game.damageFoe(foe, 48 * this.growth(), { source: 'proc', color: 0xffb74d, force: 10, heavy: 1.5, stun: 1, angle: Math.atan2(foe.z, foe.x - x) });
      game.process(0.5, (t) => { mesh.position.y = 1.2 + Math.sin(t * Math.PI) * 0.3; mesh.scale.setScalar(1 - Math.max(0, t - 0.5) * 1.9); }, done);
    });
    this.gavel = done;
  }

  private gavel: (() => void) | null = null;

  private switchOn(dt: number, fighting: boolean) {
    const { game } = this;
    const { player, fx } = game;
    this.lights = Math.max(0, this.lights - dt);
    shared.uGloom.value = damp(shared.uGloom.value, this.lights > 0 || !fighting ? 0.12 : 1, this.lights > 0 ? 12 : 3, dt);
    for (const live of [...this.lives]) {
      live.mesh.position.y = 0.35 + Math.sin(game.time * 3 + live.x) * 0.16;
      live.mesh.rotation.y += dt * 2.2;
      fx.holdLight(live.x, 1, live.z, 2.6, 0xffd05c, 0.75);
      fx.glow(live.x, 1.3, live.z, 2.2, 0xffd05c, 0.35);
      if (!fighting || Math.hypot(player.x - live.x, player.z - live.z) > 1.25) continue;
      this.remove(live);
      this.lights = 5;
      game.announce('Lights on!');
      game.audio.ui('light');
      game.audio.crack();
      game.stage.shake(0.2);
      fx.shockwave(live.x, live.z, 8, 0xfff0c0, 0.4);
      player.celebrate(0.5);
      player.bounce(8);
      fx.burst({ x: live.x, y: 1, z: live.z, count: 26, color: [0xffd05c, 0xffffff], speed: 8, up: 4, size: 0.34, life: 0.8, shape: Shape.star });
      this.strike(live.x, live.z, 26, 8, 0xffe08a, { stun: 1.6, force: 3 });
    }
  }

  private fling() {
    const { game } = this;
    const throwOff = (body: { x: number; z: number; vx: number; vz: number }) => {
      const pad = FLINGS.find((spot) => Math.abs(body.x - spot.x) < 1.6 && Math.abs(body.z - spot.z) < 1.1);
      if (!pad || game.time - (this.flung.get(body) ?? -9) < 0.8) return;
      this.flung.set(body, game.time);
      body.vx = pad.way * 21;
      body.vz *= 0.3;
      game.audio.dash();
      game.fx.shockwave(body.x, body.z, 2, 0xffdc5a, 0.3);
    };
    throwOff(game.player);
    for (const foe of game.foes) if (foe.alive && foe.phase !== 'spawn') throwOff(foe);
  }
}
