import type * as THREE from 'three';
import { monsterArt } from './art';
import { PETAL, FOES, type Foe as FoeSpec } from './data';
import type { Game } from './game';
import { Outline } from './outline';
import { angleDelta, clamp, damp, pick, rand, rgb, TAU } from './math';
import type { MonsterBody, MonsterId, MonsterPhase } from './monsterTypes';
import { Shape, type Fx } from './fx';

type Attack = 'lunge' | 'shots' | 'charge' | 'ring' | 'slam' | 'curse' | 'rings' | 'summon' | 'sweep' | 'grid' | 'spiral' | 'cross' | 'pull' | 'leap';

const RECOVER: Partial<Record<Attack, number>> = { lunge: 0.55, shots: 1.1, charge: 0.85, ring: 1, slam: 0.95, curse: 1.4, rings: 0.8, summon: 0.8, sweep: 0.7, grid: 0.6, spiral: 0.9, cross: 0.8, pull: 0.9, leap: 0.8 };

export class Foe {
  x: number;
  z: number;
  vx = 0;
  vz = 0;
  hp: number;
  maxHp: number;
  radius: number;
  damage: number;
  readonly spec: FoeSpec;
  readonly body: MonsterBody;
  private outline: Outline;
  phase: MonsterPhase = 'spawn';
  phaseTime = 0;
  phaseSpan = 0.75;
  facing = Math.PI / 2;
  alive = true;
  gone = false;
  flash = 0;
  chill = 0;
  chillStacks = 0;
  frozen = 0;
  stun = 0;
  thorn = 0;
  thornPower = 0;
  mark = 0;
  scale = 1;
  hitPunch = 0;
  private jolt = 0;
  private girth = 1;
  private punchAngle = 0;
  private clock = rand(0, 10);
  private cooldown = rand(0.4, 1.2);
  private attack: Attack = 'lunge';
  private lastAttack: Attack | null = null;
  private attackAngle = 0;
  private struck = false;
  private strafe = pick([-1, 1]);
  private emit = 0;
  private targetX = 0;
  private targetZ = 0;
  private thornTick = 0;
  private leap = 0;
  private warning: ReturnType<Fx['warnCircle']> | null = null;
  enraged = false;

  constructor(private game: Game, readonly id: MonsterId, x: number, z: number, readonly elite = false, readonly small = false) {
    this.spec = FOES[id];
    this.x = x;
    this.z = z;
    const growth = this.spec.boss ? 1 : 1 + (game.stageNumber - 1) * 0.17;
    this.hp = this.maxHp = this.spec.hp * (this.spec.boss ? game.rules.bossHp : 1) * growth * (elite ? 2.7 : 1) * (small ? 0.45 : 1);
    this.damage = this.spec.damage * (1.15 + (game.stageNumber - 1) * 0.055) * (elite ? 1.2 : 1) * game.rules.hurt;
    this.scale = (elite ? 1.32 : 1) * (small ? 0.74 : 1);
    this.radius = this.spec.radius * this.scale;
    this.body = monsterArt[id]();
    this.outline = new Outline(this.body);
    this.body.root.scale.setScalar(this.scale);
    this.phaseSpan = this.spec.boss ? 1.8 : small ? 0.3 : 0.75;
    for (const material of this.body.materials) material.own.uDissolveColor.value.set(...rgb(this.spec.colors[1]));
    game.stage.scene.add(this.body.root);
    this.place();
    game.fx.seal(x, z, this.radius * 2.1, this.phaseSpan + 0.25, this.spec.colors[1]);
    game.fx.burst({ x, y: 0.2, z, count: this.spec.boss ? 60 : 12, color: this.spec.colors, speed: 3, up: 5, size: 0.3, life: 0.8, shape: Shape.soft, gravity: 3 });
  }

  get boss() { return !!this.spec.boss; }
  get height() { return this.body.height * this.scale; }

  private enter(phase: MonsterPhase, span: number) {
    if (this.warning && phase !== 'strike') this.game.fx.cancel(this.warning);
    this.warning = null;
    this.leap = 0;
    this.phase = phase;
    this.phaseTime = 0;
    this.phaseSpan = span;
    this.struck = false;
    this.emit = 0;
  }

  shove(angle: number, force: number) {
    const push = force / this.spec.weight;
    this.vx += Math.cos(angle) * push;
    this.vz += Math.sin(angle) * push;
  }

  startle() {
    this.jolt = 1;
    this.flash = 0.8;
    this.game.fx.label('!', this.x, this.height + 0.9, this.z, 0xff6b84, 1.1);
  }

  punch(angle: number, power: number) {
    this.flash = 1;
    this.hitPunch = Math.min(1, 0.5 + power * 0.3);
    this.punchAngle = angle;
    if (!this.boss && !this.elite && this.spec.weight < 3 && power > 0.9 && this.phase === 'windup') this.enter('recover', 0.3);
  }

  die() {
    this.alive = false;
    this.outline.visible = false;
    this.enter('death', this.boss ? 2.2 : 0.46);
  }

  update(dt: number) {
    const { game } = this;
    this.flash = Math.max(0, this.flash - dt * 9);
    this.jolt = Math.max(0, this.jolt - dt * 3.2);
    this.hitPunch = damp(this.hitPunch, 0, 11, dt);
    this.chill = Math.max(0, this.chill - dt);
    if (this.chill === 0) this.chillStacks = 0;
    this.stun = Math.max(0, this.stun - dt);
    if (this.frozen > 0) {
      this.frozen -= dt;
      if (this.frozen <= 0 && this.alive) {
        game.fx.shatter(this.x, 1, this.z, [0xbff0ff, 0xffffff], 14);
        game.audio.element('frost');
      }
    }
    if (this.thorn > 0 && this.alive) {
      this.thorn -= dt;
      this.thornTick -= dt;
      if (this.thornTick <= 0) {
        this.thornTick = 0.5;
        game.fx.burst({ x: this.x, y: this.height * 0.5, z: this.z, count: 3, color: PETAL.color, speed: 2, size: 0.22, life: 0.5, shape: Shape.petal });
        game.damageFoe(this, this.thornPower, { angle: 0, force: 0, source: 'tick' });
      }
    }
    const held = this.frozen > 0 || (this.stun > 0 && !this.boss);
    const pace = held && this.alive ? 0 : this.alive ? 1 - (this.chill > 0 ? (this.boss ? 0.15 : 0.4) : 0) : 1;
    const step = dt * pace * (this.alive ? game.delve.pace : 1);
    this.clock += step;
    this.phaseTime += step;
    if (this.alive && !held) this.think(step);
    if (this.warning && this.alive && this.phase === 'windup') this.game.fx.pace(this.warning, this.phaseTime);
    else if (this.phaseTime >= this.phaseSpan) this.gone = true;
    const drag = Math.exp(-(this.phase === 'strike' && !held && (this.attack === 'charge' || this.attack === 'lunge') ? 0.4 : this.alive ? (game.world.icy ? 1.5 : 7) : 14) * dt);
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    this.vx *= drag;
    this.vz *= drag;
    const pushed = Math.hypot(this.vx, this.vz);
    const walled = game.world.confine(this, this.radius);
    if (walled && game.world.icy && this.alive && pushed > 6.4 && this.phase !== 'spawn') game.delve.slam(this, pushed);
    if (walled && this.phase === 'strike' && this.attack === 'charge' && this.alive) {
      game.stage.shake(0.22);
      game.audio.boom(0.4);
      game.fx.shockwave(this.x, this.z, 2, this.spec.colors[1]);
      this.vx = this.vz = 0;
      this.enter('recover', 1.2);
    }
    this.place(dt);
  }

  private place(dt = 0.016) {
    const { root } = this.body;
    if (!this.boss) this.girth = damp(this.girth, this.game.delve.size, 8, dt);
    const shake = this.frozen > 0 && this.frozen < 0.4 ? Math.sin(this.clock * 90) * 0.06 : 0;
    const push = this.hitPunch * 0.32;
    root.position.set(this.x + Math.cos(this.punchAngle) * push + shake, Math.sin(this.jolt * Math.PI) * 0.6 + this.leap, this.z + Math.sin(this.punchAngle) * push);
    root.rotation.set(Math.sin(this.punchAngle) * this.hitPunch * 0.35, Math.PI / 2 - this.facing, -Math.cos(this.punchAngle) * this.hitPunch * 0.35, 'XZY');
    const fade = this.alive || this.boss ? 0 : this.phaseTime / this.phaseSpan;
    const s = this.scale * this.girth * (fade < 0.35 ? 1 + 0.38 * Math.sin((fade / 0.35) * Math.PI) : 1 - ((fade - 0.35) / 0.65) * 0.7);
    root.scale.set(s * (1 + this.hitPunch * 0.18), s * (1 - this.hitPunch * 0.2), s * (1 + this.hitPunch * 0.18));
    this.body.animate({ phase: this.phase, progress: clamp(this.phaseTime / this.phaseSpan, 0, 1), time: this.clock, speed: Math.hypot(this.vx, this.vz) }, dt);
    const ready = this.alive && this.phase === 'windup' ? clamp(this.phaseTime / this.phaseSpan, 0, 1) : 0;
    if (ready) this.game.fx.glow(this.x, this.height * 0.7, this.z, (1.4 + ready) * this.scale, this.spec.colors[1], 0.3 + 0.7 * ready, Shape.star, this.clock * 3);
    const pop = ready && this.phaseSpan - this.phaseTime < 0.08 ? 0.6 : 0;
    const frost = this.frozen > 0 ? 1 : this.chill > 0 ? 0.4 : 0;
    for (const { own } of this.body.materials) {
      own.uFlash.value = Math.max(this.flash * 0.85, pop, fade > 0 ? Math.max(0.5, 1 - fade * 0.6) : 0);
      own.uStatus.value.set(0.1 + 0.1 * frost + (this.elite ? 0.4 : 0) + (this.enraged ? 0.35 : 0), 0.05 + 0.55 * frost + (this.elite ? 0.05 : 0), 0.16 + 0.95 * frost + (this.elite ? 0.2 : 0) + (this.enraged ? 0.1 : 0));
    }
    if (this.alive || this.phaseTime < 0.3) this.game.world.shadow(this.x, this.z, this.radius * 1.5, this.id === 'moth' ? 1.5 : 0);
  }

  private think(dt: number) {
    const { game } = this;
    const { player } = game;
    const dx = player.x - this.x;
    const dz = player.z - this.z;
    const distance = Math.hypot(dx, dz) || 0.001;
    const toward = Math.atan2(dz, dx);
    if (this.boss && !this.enraged && this.hp < this.maxHp * game.rules.rage && this.phase !== 'spawn') {
      this.enraged = true;
      game.flipTape();
      game.audio.roar();
      game.stage.shake(0.6);
      game.stage.distort(this.x, 2, this.z, 0.03);
      game.fx.shockwave(this.x, this.z, 9, this.spec.colors[1], 0.8);
      game.clearEnemyShots();
      this.enter('recover', 1);
      return;
    }
    if (this.phase === 'spawn') {
      if (this.phaseTime < this.phaseSpan) return;
      if (this.boss) { game.audio.roar(); game.stage.shake(0.7); game.fx.shockwave(this.x, this.z, 8, this.spec.colors[1], 0.7); }
      this.enter('move', 1);
    }
    if (this.phase === 'move' || this.phase === 'idle') {
      this.cooldown -= dt;
      this.facing += angleDelta(this.facing, toward) * Math.min(1, dt * 9);
      this.steer(dt, toward, distance);
      if (this.cooldown <= 0 && player.alive && game.foeMayAttack(this)) this.choose(distance, toward);
    } else if (this.phase === 'windup') {
      if (this.attack === 'lunge' || this.attack === 'shots') {
        this.attackAngle = this.attack === 'shots' ? this.leadAngle(toward, distance) : toward;
        this.facing += angleDelta(this.facing, toward) * Math.min(1, dt * 10);
      }
      if (this.phaseTime >= this.phaseSpan) this.enter('strike', this.strikeSpan());
    } else if (this.phase === 'strike') {
      this.strike(dt, distance);
      if (this.phase === 'strike' && this.phaseTime >= this.phaseSpan) {
        if (this.attack === 'charge' || this.attack === 'lunge') { this.vx *= 0.2; this.vz *= 0.2; }
        this.enter('recover', (RECOVER[this.attack] ?? 0.8) * (this.enraged ? 0.65 : 1) * (this.boss ? game.rules.bossRest : game.rules.rest));
      }
    } else if (this.phaseTime >= this.phaseSpan) {
      this.enter('move', 1);
      this.cooldown = this.boss ? rand(0.3, 0.8) * (this.enraged ? 0.6 : 1) * game.rules.bossRest : rand(0.35, 1.05) * (this.elite ? 0.6 : 1) * game.rules.rest;
    }
  }

  private leadAngle(toward: number, distance: number) {
    const { player, rules } = this.game;
    const ahead = Math.min(0.9, distance / (7.5 * rules.shotSpeed)) * rules.lead;
    return ahead > 0 ? Math.atan2(player.z + player.vz * ahead - this.z, player.x + player.vx * ahead - this.x) : toward;
  }

  private count(base: number) { return Math.round(base * this.game.rules.density); }

  private steer(dt: number, toward: number, distance: number) {
    const { id } = this;
    let heading = toward;
    let throttle = 1;
    const keep = id === 'static' ? 7 : id === 'lantern' ? 7.5 : id === 'moth' ? 5.5 : id === 'feedback' ? 6 : id === 'hollow' ? 5.5 : 0;
    if (keep) {
      if (distance < keep - 1) heading = toward + Math.PI;
      else if (distance < keep + 1.4) { heading = toward + this.strafe * Math.PI / 2; throttle = 0.7; }
      if (Math.random() < dt * 0.4) this.strafe *= -1;
    } else if (distance < this.radius + 0.9) throttle = 0;
    const speed = this.spec.speed * this.game.rules.speed * (this.elite ? 1.12 : 1) * (this.enraged ? 1.2 : 1) * throttle;
    const pulse = id === 'hushling' || id === 'echo' ? 0.5 + Math.abs(Math.sin(this.clock * 7)) : 1;
    this.vx = damp(this.vx, Math.cos(heading) * speed * pulse, this.game.world.icy ? 2.6 : 8, dt);
    this.vz = damp(this.vz, Math.sin(heading) * speed * pulse, this.game.world.icy ? 2.6 : 8, dt);
  }

  private choose(distance: number, toward: number) {
    const ranges: Partial<Record<MonsterId, [Attack, number]>> = {
      hushling: ['lunge', 3], echo: ['lunge', 3.4], static: ['shots', 12], feedback: ['charge', 9.5], moth: ['ring', 9], muffler: ['slam', 3.9], lantern: ['curse', 13],
    };
    const simple = ranges[this.id];
    if (simple) {
      if (distance < simple[1]) this.begin(simple[0], toward);
      return;
    }
    const pools: Partial<Record<MonsterId, Attack[]>> = {
      warden: distance < 5 ? ['slam', 'slam', 'rings', 'leap'] : ['leap', 'charge', 'rings', 'summon'],
      metronome: ['sweep', 'grid', 'ring', 'sweep', 'leap'],
      hollow: ['spiral', 'cross', 'pull', 'grid', 'summon', 'curse'],
    };
    const options = pools[this.id]!.filter((attack) => attack !== this.lastAttack && (attack !== 'summon' || this.game.foes.length < 4));
    this.begin(pick(options), toward);
  }

  private begin(attack: Attack, toward: number) {
    const { game } = this;
    this.attack = this.lastAttack = attack;
    this.attackAngle = this.facing = toward;
    const quick = (this.enraged ? 0.78 : 1) * game.rules.windup;
    const windups: Record<Attack, number> = { lunge: 0.42, shots: 0.55, charge: this.boss ? 0.8 : 0.72, ring: 0.6, slam: this.boss ? 0.8 : 0.85, curse: 0.5, rings: 0.8, summon: 0.7, sweep: 0.9, grid: 0.6, spiral: 0.8, cross: 0.6, pull: 0.8, leap: 0.55 };
    const span = windups[attack] * quick;
    this.enter('windup', span);
    this.vx *= 0.2;
    this.vz *= 0.2;
    if (attack === 'lunge') game.audio.ui('move');
    else game.audio.warn();
    if (attack === 'charge') this.warning = game.fx.warnLine(this.x, this.z, toward, 13, this.radius, span);
    if (attack === 'slam') {
      const reach = this.boss ? 2.6 : 1.7;
      this.targetX = this.x + Math.cos(toward) * reach;
      this.targetZ = this.z + Math.sin(toward) * reach;
      this.warning = game.fx.warnCircle(this.targetX, this.targetZ, this.slamRadius, span);
    }
    if (attack === 'leap') {
      this.targetX = game.player.x + game.player.vx * 0.3;
      this.targetZ = game.player.z + game.player.vz * 0.3;
      this.warning = game.fx.warnCircle(this.targetX, this.targetZ, 3.7, span + 0.45);
    }
    if (attack === 'pull') game.fx.seal(this.x, this.z, 8, 3.2, this.spec.colors[1]);
  }

  private get slamRadius() { return (this.boss ? 3.9 : 2.6) * (this.elite ? 1.2 : 1); }

  private strikeSpan() {
    const spans: Record<Attack, number> = { lunge: 0.28, shots: 0.3, charge: this.boss ? 0.85 : 0.72, ring: this.boss ? 1.3 : 0.4, slam: 0.4, curse: 0.6, rings: 1.3, summon: 0.5, sweep: 2.1, grid: 1.6, spiral: 2.6, cross: 2.2, pull: 2.4, leap: 0.45 };
    return spans[this.attack];
  }

  private once() {
    if (this.struck) return false;
    this.struck = true;
    return true;
  }

  private strike(dt: number, distance: number) {
    const { game } = this;
    const { player } = game;
    const color = this.spec.colors[1];
    const touching = distance < this.radius + 0.75;
    this.emit -= dt;
    const every = (gap: number) => { if (this.emit > 0) return false; this.emit += gap; if (this.emit < 0) this.emit = gap; return true; };
    switch (this.attack) {
      case 'lunge':
        if (this.once()) { const pace = 10.5 * game.rules.speed; this.vx = Math.cos(this.attackAngle) * pace; this.vz = Math.sin(this.attackAngle) * pace; }
        if (touching) player.hurt(this.damage, this.attackAngle);
        break;
      case 'shots':
        if (this.once()) for (const offset of this.elite ? [-0.4, -0.2, 0, 0.2, 0.4] : [-0.22, 0, 0.22]) game.enemyShot(this.x, this.z, this.attackAngle + offset, 7.5, this.damage);
        break;
      case 'charge':
        if (this.once()) { this.vx = Math.cos(this.attackAngle) * 17; this.vz = Math.sin(this.attackAngle) * 17; game.audio.dash(); }
        for (let n = dt * 220; Math.random() < n; n--) game.fx.burst({ x: this.x, y: 0.3, z: this.z, count: 1, color: this.spec.colors, speed: 2.5, up: 1.5, size: 0.4, life: 0.4, shape: Shape.smoke });
        if (touching) player.hurt(this.damage, this.attackAngle);
        break;
      case 'ring': {
        if (!this.boss) {
          if (this.once()) { const total = this.count(this.elite ? 14 : 9); for (let i = 0; i < total; i++) game.enemyShot(this.x, this.z, this.attackAngle + (i / total) * TAU, 6, this.damage); }
        } else if (every(0.42)) {
          const turn = rand(0, 1);
          const total = this.count(16);
          for (let i = 0; i < total; i++) game.enemyShot(this.x, this.z, turn + (i / total) * TAU, 6.5, this.damage);
          game.stage.shake(0.14);
        }
        break;
      }
      case 'slam':
        if (this.phaseTime > 0.13 && this.once()) {
          game.quake(this.targetX, this.targetZ, this.slamRadius, this.damage, color);
          const total = this.boss ? this.count(this.enraged ? 14 : 9) : 0;
          for (let i = 0; i < total; i++) game.enemyShot(this.targetX, this.targetZ, (i / total) * TAU, 6.5, this.damage * 0.7);
        }
        break;
      case 'leap': {
        const progress = clamp(this.phaseTime / this.phaseSpan, 0, 1);
        this.x += (this.targetX - this.x) * Math.min(1, dt * 11);
        this.z += (this.targetZ - this.z) * Math.min(1, dt * 11);
        this.leap = Math.sin(progress * Math.PI) * 4;
        if (progress > 0.9 && this.once()) {
          game.quake(this.targetX, this.targetZ, 3.7, this.damage * 1.15, color);
          if (this.enraged) for (let i = 0; i < 12; i++) game.enemyShot(this.x, this.z, (i / 12) * TAU, 7, this.damage * 0.7);
        }
        break;
      }
      case 'curse':
        if (every(0.24) && player.alive) {
          const lead = rand(0, 0.9);
          game.danger(player.x + player.vx * lead + rand(-1.4, 1.4), player.z + player.vz * lead + rand(-1.4, 1.4), 1.8, 0.95, this.damage, color, this);
        }
        break;
      case 'rings':
        if (every(0.44)) {
          game.stage.shake(0.25);
          game.audio.boom(0.7);
          game.fx.shockwave(this.x, this.z, 5, color, 0.5);
          const gap = rand(0, TAU);
          for (let i = 0; i < 22; i++) {
            const angle = (i / 22) * TAU;
            if (Math.abs(angleDelta(angle, gap)) > 0.55) game.enemyShot(this.x, this.z, angle, 6.8, this.damage * 0.8);
          }
        }
        break;
      case 'summon':
        if (this.once()) {
          const helper: MonsterId = this.id === 'warden' ? 'hushling' : 'static';
          for (let i = 0; i < this.count(3); i++) game.spawnFoe(helper, this.x + Math.cos(i * 2.1) * 4, this.z + Math.sin(i * 2.1) * 4);
        }
        break;
      case 'sweep':
        if (every((this.enraged ? 0.36 : 0.5) * game.rules.windup)) {
          const angle = Math.atan2(player.z - this.z, player.x - this.x) + rand(-0.25, 0.25);
          this.facing = angle;
          game.dangerLine(this.x, this.z, angle, 24, 1.05, 0.7, this.damage, color, this);
          if (this.enraged) game.dangerLine(this.x, this.z, angle + Math.PI / 2, 24, 0.9, 0.8, this.damage, color, this);
        }
        break;
      case 'grid':
        if (every(0.4 * game.rules.windup)) {
          const horizontal = Math.random() < 0.5;
          const { halfX, halfZ } = game.world;
          const lane = horizontal ? clamp(player.z + rand(-3, 3), -halfZ + 1, halfZ - 1) : clamp(player.x + rand(-3, 3), -halfX + 1, halfX - 1);
          if (horizontal) game.dangerLine(-halfX, lane, 0, halfX * 2, 1.1, 0.85, this.damage, color, this);
          else game.dangerLine(lane, -halfZ, Math.PI / 2, halfZ * 2, 1.1, 0.85, this.damage, color, this);
        }
        break;
      case 'spiral':
        if (every((this.enraged ? 0.07 : 0.095) / Math.sqrt(game.rules.density))) {
          const arms = this.enraged ? 4 : 3;
          for (let i = 0; i < arms; i++) game.enemyShot(this.x, this.z, this.phaseTime * 2.3 + (i / arms) * TAU, 5.8, this.damage * 0.75);
        }
        break;
      case 'cross':
        if (every(0.72 * game.rules.windup)) {
          const base = rand(0, Math.PI);
          const arms = this.enraged ? 4 : 3;
          for (let i = 0; i < arms; i++) {
            const angle = base + (i / arms) * Math.PI;
            game.dangerLine(this.x - Math.cos(angle) * 16, this.z - Math.sin(angle) * 16, angle, 32, 0.95, 0.85, this.damage, color, this);
          }
        }
        break;
      case 'pull': {
        const force = 4.6 * dt;
        const angle = Math.atan2(this.z - player.z, this.x - player.x);
        if (distance > 2 && player.alive && player.dashing <= 0) { player.x += Math.cos(angle) * force; player.z += Math.sin(angle) * force; }
        const orbit = rand(0, TAU);
        game.fx.burst({ x: this.x + Math.cos(orbit) * 8, y: 0.6, z: this.z + Math.sin(orbit) * 8, count: 1, color, speed: 12, size: 0.3, life: 0.6, drag: 0.3, shape: Shape.spark, angle: orbit + Math.PI, spread: 0.1, stretch: 2 });
        if (every(0.32)) game.enemyShot(this.x, this.z, rand(0, TAU), 5, this.damage * 0.7);
        if (this.phaseTime > this.phaseSpan - 0.1 && this.once()) game.quake(this.x, this.z, 4.6, this.damage * 1.2, color);
        break;
      }
    }
  }

  dispose() {
    this.outline.dispose();
    this.body.root.removeFromParent();
    this.body.materials.forEach((material: THREE.Material) => material.dispose());
  }
}
