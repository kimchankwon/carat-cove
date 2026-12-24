import * as THREE from 'three';
import { liveShape, panelSide, RAILS, type DungeonId, type LiveKind } from './dungeons';
import type { Foe } from './foe';
import { Shape } from './fx';
import type { Game } from './game';
import { clamp, damp, rand, TAU } from './math';
import { ActorMaterial } from './shading';
import type { Rock } from './world';

export interface Struck { x: number; z: number; radius: number }

interface Live extends Struck {
  kind: LiveKind; hp: number; rest: number; punch: number; grown: number; mesh: THREE.Mesh<THREE.BufferGeometry, ActorMaterial>; rock: Rock | null; hitAt: number;
}

const SHOCK_WARN = 1.25;
const SHOCK_REST = 1.35;
const SHOCK_LIVE = 0.4;
const FIRE_REACH = 3.9;
const POD_REACH = 3.1;
const CART_HALF = 1.05;

export class Delve {
  clock = 0;
  span = 1;
  late = false;
  fuel = 1;
  private id: DungeonId | null = null;
  private lives: Live[] = [];
  private timer = 0;
  private side = 0;
  private ticking = 0;
  private cart: { x: number; z: number; way: number; mesh: THREE.Mesh<THREE.BufferGeometry, ActorMaterial>; mark: string } | null = null;

  constructor(private game: Game) {}

  get timed() { return this.id === 'escape' && this.game.phase === 'fight'; }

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
    this.lives.push({ kind, x, z, radius, hp, rest: 0, punch: 0, grown: 1, mesh, rock, hitAt: -9 });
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

  enter(id: DungeonId | null) {
    this.leave();
    this.id = id;
    const { game } = this;
    const { world } = game;
    this.timer = 3;
    this.side = 0;
    this.fuel = 1;
    this.late = false;
    this.clock = 0;
    world.pulse(0, 0, 0, 0);
    if (id === 'mine') { world.pulse(RAILS[0] * world.halfZ, RAILS[1] * world.halfZ); this.scatter('lump', 7, 0.95, 3, 0.7, 3); }
    else if (id === 'greenhouse') this.scatter('pod', 8, 0.75, 1, 0, 3.4);
    else if (id === 'camp') this.add('fire', 0, -0.6, 1.2, 1, 1.15);
    else if (id === 'bunker') for (const x of [-0.52, 0.52]) for (const z of [-0.5, 0.32]) this.add('amp', x * world.halfX, z * world.halfZ, 1.1, 1, 0.95);
    else if (id === 'escape') { this.span = this.clock = Math.round((22 + game.stageNumber * 0.6) * Math.sqrt(game.rules.crowd / game.rules.dealt)); world.pulse(1); }
  }

  leave() {
    for (const live of this.lives) { live.mesh.removeFromParent(); live.mesh.material.dispose(); }
    this.lives = [];
    this.dropCart();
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
      if (live.kind === 'fire' || live.rest > 0 || time - live.hitAt < 0.14 || !test(live)) continue;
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
    if (live.kind === 'lump') {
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
    } else if (live.kind === 'amp') {
      live.rest = 3.2;
      this.blast(live, angle);
    }
  }

  makeWay() {
    const { portals, halfZ } = this.game.world;
    for (const live of [...this.lives]) {
      if (live.kind === 'fire' || live.z > -halfZ + 5.4 || portals.every((portal) => Math.abs(portal.x - live.x) > 2.7)) continue;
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

  feed() { this.fuel = Math.min(1, this.fuel + 0.22); }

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
    if (this.id === 'camp') this.tend(dt);
    else if (this.id === 'mine') this.rail(dt, fighting);
    else if (this.id === 'circuit') this.shock(dt, fighting);
    else if (this.id === 'bunker' && fighting) this.pump(dt);
    else if (this.id === 'escape' && fighting) this.countdown(dt);
  }

  private tend(dt: number) {
    const { game } = this;
    const { fx, player } = game;
    const fire = this.lives[0];
    if (!fire) return;
    if (game.phase === 'fight') this.fuel = Math.max(0.25, this.fuel - dt / 26);
    const reach = FIRE_REACH * (0.55 + this.fuel * 0.45);
    const { x, z } = fire;
    for (let i = 0; i < 5; i++) {
      const sway = Math.sin(game.time * (7 + i) + i * 2) * 0.16;
      const tall = (1.5 - i * 0.22) * (0.5 + this.fuel * 0.7);
      fx.glow(x + sway + (i - 2) * 0.2, 0.5 + i * 0.34 * (0.5 + this.fuel), z + 0.1, tall * 1.7, [0xff5a20, 0xff7a2a, 0xffa03c, 0xffd05c, 0xfff0a0][i], 0.85);
    }
    fx.holdLight(x, 1.6, z, reach + 3.5, 0xffa050, 0.95 + Math.sin(game.time * 13) * 0.06);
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

  private rail(dt: number, fighting: boolean) {
    const { game } = this;
    const { world, fx, player, audio } = game;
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
      if (Math.abs(cart.x) > world.halfX + 5) this.dropCart();
      return;
    }
    if (!fighting || (this.timer -= dt) > 0) return;
    this.timer = 5.5;
    const z = RAILS[(this.side = 1 - this.side)] * world.halfZ;
    const way = Math.random() < 0.5 ? -1 : 1;
    const delay = 1.25 * game.rules.windup;
    fx.warnLine(-way * world.halfX, z, way > 0 ? 0 : Math.PI, world.halfX * 2, CART_HALF, delay);
    audio.warn();
    game.after(delay - 0.15, () => {
      if (this.id !== 'mine' || game.phase !== 'fight') return;
      const mesh = new THREE.Mesh(liveShape('cart'), new ActorMaterial());
      mesh.rotation.y = way > 0 ? 0 : Math.PI;
      mesh.position.set(-way * (world.halfX + 4), 0, z);
      game.stage.scene.add(mesh);
      this.cart = { x: -way * (world.halfX + 4), z, way, mesh, mark: `cart${game.serial()}` };
      audio.boom(0.4);
    });
  }

  private shock(dt: number, fighting: boolean) {
    const { game } = this;
    const { world, fx, player, audio } = game;
    if (!fighting) { world.pulse(this.side, 0, 0); return; }
    const before = this.ticking;
    this.ticking += dt;
    const warn = SHOCK_WARN * game.rules.windup;
    const at = this.ticking - SHOCK_REST;
    if (at < 0) { world.pulse(this.side, 0, 0); return; }
    if (before < SHOCK_REST) audio.warn();
    if (at < warn) { world.pulse(this.side, at / warn, 0); return; }
    const flare = 1 - (at - warn) / SHOCK_LIVE;
    if (before - SHOCK_REST < warn) {
      audio.element('spark');
      audio.crack();
      game.stage.shake(0.2);
      const { side } = this;
      if (panelSide(player.x, player.z) === side) player.hurt(this.sting(11), rand(0, TAU));
      for (const foe of [...game.foes]) if (foe.alive && foe.phase !== 'spawn' && panelSide(foe.x, foe.z) === side) {
        fx.burst({ x: foe.x, y: 1, z: foe.z, count: 6, color: [0xffe14d, 0xffffff], speed: 6, size: 0.5, life: 0.3, shape: Shape.bolt });
        game.damageFoe(foe, 26 * this.growth(), { source: 'proc', color: 0xffe14d, force: 2, heavy: 1, stun: 0.8 });
      }
      for (let i = 0; i < 26; i++) {
        const x = rand(-world.halfX, world.halfX);
        const z = rand(-world.halfZ, world.halfZ);
        if (panelSide(x, z) === side) fx.burst({ x, y: 0.4, z, count: 1, color: [0xffe14d, 0xbfe4ff], speed: 1, up: 4, size: 0.8, life: 0.3, shape: Shape.bolt });
      }
    }
    if (flare <= 0) { this.ticking = 0; this.side = 1 - this.side; world.pulse(this.side, 0, 0); return; }
    world.pulse(this.side, 1, flare);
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
    game.fx.warnCircle(x, z, 4, delay);
    game.audio.warn();
    game.process(delay, (t) => { live.punch = Math.max(live.punch, t * 0.4 * Math.abs(Math.sin(t * 20))); });
    game.after(delay, () => {
      if (this.id !== 'bunker' || game.phase !== 'fight') return;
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
}
