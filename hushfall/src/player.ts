import * as THREE from 'three';
import { GhostTrail, PlushFigure, type PlushArt } from './plush';
import { PETAL, type Hero, type Stats } from './data';
import { Shape } from './fx';
import type { Foe } from './foe';
import type { Game } from './game';
import { clamp, damp, easeOut, rgb, TAU } from './math';
import { runSkill, runUltimate } from './kits';

const DASH_TIME = 0.19;
const DASH_SPEED = 21;
const DASH_COOLDOWN = 1.15;
const footing = new THREE.RingGeometry(0.86, 0.94, 40).rotateX(-Math.PI / 2);
const footingEdge = new THREE.RingGeometry(0.8, 1, 40).rotateX(-Math.PI / 2);
const edgePaint = new THREE.MeshBasicMaterial({ color: 0x1c1438, transparent: true, opacity: 0.34, depthWrite: false });

export class Player {
  x = 0;
  z = 4;
  y = 0;
  vx = 0;
  vz = 0;
  aim = -Math.PI / 2;
  hp: number;
  alive = true;
  invulnerable = 0;
  dashing = 0;
  dashes: number;
  dashTimer = 0;
  skillTimer = 0;
  gauge = 0;
  combo = 0;
  frenzy = 0;
  giant = 0;
  spin = 0;
  sinking = 0;
  private target: Foe | null = null;
  airborne = 0;
  shieldReady: number;
  shieldTimer = 0;
  busy = 0;
  readonly figure: PlushFigure;
  readonly ghosts: GhostTrail;
  private paint = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, depthWrite: false });
  private ring = new THREE.Mesh(footing, this.paint);
  private dashAngle = 0;
  private attackTimer = 0;
  private attackSpan = 0.3;
  private comboTimer = 0;
  private swingSide = 1;
  private walk = 0;
  private lean = 0;
  private bend = 0;
  private stretch = 0;
  private stretchVelocity = 0;
  private side = 1;
  private hurtFlash = 0;
  private ghostTimer = 0;
  private stepIndex = 0;
  private cheer = 0;
  private sorrow = 0;
  private petalAngle = 0;
  private attackCount = 0;
  private stepTimer = 0;

  constructor(private game: Game, readonly hero: Hero, art: PlushArt, readonly stats: Stats) {
    this.hp = this.maxHp;
    this.dashes = this.maxDashes;
    this.shieldReady = stats.shield;
    this.figure = new PlushFigure(art);
    this.figure.root.scale.setScalar(1.05);
    game.stage.scene.add(this.figure.root);
    this.paint.color.set(hero.color).lerp(new THREE.Color(0xffffff), 0.45);
    this.ring.renderOrder = 4;
    const edge = new THREE.Mesh(footingEdge, edgePaint);
    edge.renderOrder = 3;
    this.ring.add(edge);
    game.stage.scene.add(this.ring);
    this.ghosts = new GhostTrail(game.stage.scene, art, 10);
  }

  get maxHp() { return Math.max(30, this.hero.hp + this.stats.maxHp); }
  get maxDashes() { return 2 + this.stats.dashes; }
  get skillCooldown() { return this.hero.skill.cooldown * this.stats.cooldown; }
  get power() { return this.stats.damage * this.hero.power; }

  heal(amount: number, quiet = false) {
    if (!this.alive || amount <= 0) return;
    const before = this.hp;
    this.hp = Math.min(this.maxHp, this.hp + amount);
    const gained = Math.round(this.hp - before);
    if (quiet || gained <= 0) return;
    this.game.fx.label(`+${gained}`, this.x, 2.6, this.z, 0x8cf0a4, 0.55);
    this.game.fx.burst({ x: this.x, y: 0.5, z: this.z, count: 8, color: [0x8cf0a4, 0xffffff], speed: 1.4, up: 3, size: 0.28, life: 0.8, shape: Shape.star });
  }

  bounce(amount: number) {
    this.stretchVelocity += amount;
  }

  hurt(amount: number, angle: number) {
    const { game } = this;
    if (this.alive && this.dashing > 0 && game.phase === 'fight') game.remark('dodge');
    if (!this.alive || this.invulnerable > 0 || this.dashing > 0 || this.airborne > 0 || game.phase !== 'fight') return;
    if (this.shieldReady > 0) {
      this.shieldReady--;
      this.shieldTimer = 11;
      this.invulnerable = 0.7;
      game.fx.shatter(this.x, 1.2, this.z, [0xbff0ff, 0xffffff], 20);
      game.fx.shockwave(this.x, this.z, 3, 0x9fe8ff);
      game.audio.element('frost');
      return;
    }
    const taken = Math.max(1, Math.round(amount * game.delve.mercy * (1 - Math.min(0.6, this.stats.armor)) * (this.giant > 0 ? 0.5 : 1)));
    this.hp -= taken;
    game.delve.stirred(16);
    game.guests.saw('hurt');
    game.runLog.taken += taken;
    this.invulnerable = 0.75 * game.rules.mercy;
    this.hurtFlash = 1;
    this.sorrow = 0.35;
    this.stretchVelocity -= 7;
    this.vx += Math.cos(angle) * 9;
    this.vz += Math.sin(angle) * 9;
    game.stage.hurt = 1;
    game.stage.split = 0.022;
    game.stage.shake(0.5);
    game.stage.push(Math.cos(angle) * 0.6, Math.sin(angle) * 0.6);
    game.freeze(0.075);
    game.audio.hurt();
    game.rumble(0.6, 160);
    game.fx.label(`-${taken}`, this.x, 1.6, this.z, 0xff8fa3, 0.8);
    game.fx.burst({ x: this.x, y: 1.1, z: this.z, count: 16, color: [0xb01840, 0xffffff], speed: 9, size: 0.32, life: 0.4, shape: Shape.spark, angle, spread: 2.2 });
    game.fx.shockwave(this.x, this.z, 2.4, 0xffffff, 0.3);
    if (this.hp > 0 && this.hp < this.maxHp * 0.3) game.remark('low');
    if (this.hp > 0) return;
    if (this.stats.revive > 0) {
      this.stats.revive--;
      this.hp = Math.round(this.maxHp / 2);
      this.invulnerable = 2.4;
      game.audio.ultimate();
      game.fx.shockwave(this.x, this.z, 9, 0xffe6a0, 0.9);
      game.strikeArea(this.x, this.z, 7, 60, { source: 'proc', force: 20, color: 0xffe6a0 });
      return;
    }
    this.hp = 0;
    this.alive = false;
    game.playerFell();
  }

  addGauge(amount: number) {
    if (this.frenzy > 0 || this.giant > 0) amount *= 0.3;
    const before = this.gauge;
    this.gauge = clamp(this.gauge + amount * this.stats.ultGain * this.game.rules.gauge * (this.game.cheered ? 2 : 1), 0, 100);
    if (before < 100 && this.gauge >= 100) {
      this.game.audio.chant();
      this.game.fx.shockwave(this.x, this.z, 2.5, this.hero.color);
    }
  }

  celebrate(span: number) {
    this.cheer = span;
  }

  update(dt: number) {
    const { game, stats } = this;
    const { input } = game;
    for (const key of ['invulnerable', 'frenzy', 'giant', 'spin', 'busy', 'attackTimer', 'comboTimer', 'skillTimer', 'cheer', 'sorrow'] as const) this[key] = Math.max(0, this[key] - dt);
    if (this.dashes < this.maxDashes) {
      this.dashTimer -= dt;
      if (this.dashTimer <= 0) { this.dashes++; this.dashTimer = DASH_COOLDOWN; }
    }
    if (this.shieldReady < stats.shield) {
      this.shieldTimer -= dt;
      if (this.shieldTimer <= 0) { this.shieldReady++; this.shieldTimer = 11; }
    }
    const regen = stats.regen + (game.resonant('bloom') ? 0.9 : 0);
    if (regen && game.phase === 'fight') this.heal(regen * dt, true);

    if (this.alive && game.controllable) {
      this.takeAim();
      if (this.dashes > 0 && this.dashing <= 0 && this.airborne <= 0 && input.take('dash')) this.dash();
      if (this.dashing <= 0 && this.busy <= 0) {
        if (this.skillTimer <= 0 && input.take('skill')) {
          this.skillTimer = this.skillCooldown;
          this.stretchVelocity += 6;
          game.audio.skill(game.heroIndex);
          game.guests.saw('skill');
          runSkill(game, this);
        } else if (this.gauge >= 100 && input.take('ultimate')) {
          this.gauge = 0;
          game.castUltimate();
          runUltimate(game, this);
        } else if (this.attackTimer <= 0 && (input.held.attack || input.take('attack'))) this.attack();
      }
    }

    const speed = 6.6 * this.hero.speed * stats.speed * game.delve.feet * (this.giant > 0 ? 0.9 : 1) * (this.attackTimer > 0 && this.hero.style === 'heavy' ? 0.62 : this.attackTimer > 0 ? 0.8 : 1);
    if (this.dashing > 0) {
      this.dashing -= dt;
      const pace = DASH_SPEED * (0.55 + 0.45 * clamp(this.dashing / DASH_TIME, 0, 1));
      this.vx = Math.cos(this.dashAngle) * pace;
      this.vz = Math.sin(this.dashAngle) * pace;
      this.ghostTimer -= dt;
      for (let n = dt * 220; Math.random() < n; n--) game.fx.burst({ x: this.x, y: 0.8, z: this.z, count: 1, color: [this.hero.color, this.hero.accent], speed: 2, size: 0.3, life: 0.45, shape: Shape.gem, jitter: 0.4 });
      if (stats.dashShock) game.strikeArea(this.x, this.z, 1.7, 14 * stats.dashShock, { source: 'proc', color: 0xffe14d, once: `dash${game.dashSerial}`, force: 4 });
      game.delve.dashed(this.x, this.z, this.dashAngle);
      if (this.dashing <= 0) this.endDash();
    } else {
      const active = this.alive && game.controllable && this.airborne <= 0;
      const goalX = active ? input.moveX * speed : 0;
      const goalZ = active ? input.moveZ * speed : 0;
      const grip = game.world.icy ? (goalX || goalZ ? 3.4 : 1.2) : goalX || goalZ ? 17 : 13;
      this.vx = damp(this.vx, goalX, grip, dt);
      this.vz = damp(this.vz, goalZ, grip, dt);
    }
    if (this.airborne <= 0) {
      this.x += this.vx * dt;
      this.z += this.vz * dt;
      game.world.confine(this, 0.5);
    }
    this.orbitPetals(dt);
    this.pose(dt);
    if (this.dashing > 0 && this.ghostTimer <= 0) {
      this.ghostTimer = 0.036;
      this.figure.root.updateMatrixWorld(true);
      this.ghosts.stamp(this.figure, rgb(this.hero.color), 0.2);
    }
    this.ghosts.update(dt);
  }

  private takeAim() {
    const { game } = this;
    const { input } = game;
    if (input.aimX || input.aimZ) { this.aim = Math.atan2(input.aimZ, input.aimX); return; }
    if (input.device === 'mouse') {
      const point = game.pointerOnGround();
      this.aim = Math.atan2(point.z - this.z, point.x - this.x);
      return;
    }
    const nearest = game.nearestFoe(this.x, this.z, 12);
    const gap = (other: Foe) => Math.hypot(other.x - this.x, other.z - this.z) - other.radius;
    if (!nearest || !this.target?.alive || !game.foes.includes(this.target) || gap(this.target) > 12 || gap(nearest) < gap(this.target) - 0.6) this.target = nearest;
    const foe = this.target;
    if (foe) this.aim = Math.atan2(foe.z - this.z, foe.x - this.x);
    else if (input.moveX || input.moveZ) this.aim = Math.atan2(input.moveZ, input.moveX);
  }

  private dash() {
    const { game } = this;
    const { input } = game;
    if (this.dashes === this.maxDashes) this.dashTimer = DASH_COOLDOWN;
    this.dashes--;
    this.dashAngle = input.moveX || input.moveZ ? Math.atan2(input.moveZ, input.moveX) : this.aim;
    this.dashing = DASH_TIME;
    this.ghostTimer = 0;
    this.attackTimer = 0;
    this.stretchVelocity -= 5;
    game.dashSerial++;
    game.delve.stirred(8);
    game.guests.saw('dash');
    game.audio.dash();
    game.stage.push(Math.cos(this.dashAngle) * 0.18, Math.sin(this.dashAngle) * 0.18);
    game.fx.shockwave(this.x, this.z, 1.7, this.hero.color, 0.32);
    game.fx.burst({ x: this.x, y: 0.2, z: this.z, count: 9, color: 0xffffff, speed: 5, size: 0.55, life: 0.4, shape: Shape.smoke, angle: this.dashAngle + Math.PI, spread: 1.4, alpha: 0.6 });
  }

  private endDash() {
    const { game, stats } = this;
    this.stretchVelocity += 7;
    this.invulnerable = Math.max(this.invulnerable, 0.08);
    if (stats.dashNova) {
      game.strikeArea(this.x, this.z, 2.7, 16 * stats.dashNova, { source: 'proc', color: 0x7fdcff, chill: 1, force: 5 });
      game.fx.shockwave(this.x, this.z, 2.8, 0x7fdcff, 0.4);
      game.fx.burst({ x: this.x, y: 0.5, z: this.z, count: 14, color: [0x7fdcff, 0xffffff], speed: 7, size: 0.32, life: 0.5, shape: Shape.snow });
      game.audio.element('frost');
    }
  }

  private attack() {
    const { game, stats, hero } = this;
    const { fx, audio } = game;
    if (this.comboTimer <= 0) this.combo = 0;
    const rate = stats.haste * (this.frenzy > 0 ? 2 : 1);
    const { combo, aim } = this;
    const last = combo === (hero.style === 'swift' ? 3 : 2);
    const reachScale = Math.sqrt(stats.area) * (this.giant > 0 ? 1.6 : 1);
    this.swingSide *= -1;
    this.attackCount++;
    audio.swing(hero.style, combo);
    if (hero.style === 'heavy') {
      this.attackSpan = (last ? 0.5 : 0.35) / rate;
      const reach = (last ? 3.6 : 3) * reachScale;
      this.lunge(last ? 7 : 4.5);
      fx.slash(this.x, this.z, aim, reach, last ? 3.9 : 2.7, last ? hero.accent : hero.color, last ? 0.32 : 0.24, 0, 0.3, 0.75);
      fx.slash(this.x, this.z, aim, reach * 0.8, 2.3 * this.swingSide, hero.accent, 0.2, 0.12 * this.swingSide, 0.35, 1.05);
      game.strikeArc(this.x, this.z, aim, reach, last ? 1.7 : 1.25, last ? 29 : 16, { source: 'basic', color: hero.color, force: last ? 15 : 7, heavy: last ? 1.5 : 0.8 });
      if (last) {
        const cx = this.x + Math.cos(aim) * 1.5;
        const cz = this.z + Math.sin(aim) * 1.5;
        fx.shockwave(cx, cz, 3.2, hero.color, 0.4);
        fx.ripple(cx, cz, 0.7, hero.color);
        fx.shatter(cx, 0.4, cz, [hero.color, hero.accent], 7, 6, 0.12, aim, 2.4);
        game.stage.shake(0.2);
      }
    } else if (hero.style === 'swift') {
      this.attackSpan = (last ? 0.34 : 0.19) / rate;
      const reach = (last ? 3.1 : 2.7) * reachScale;
      this.lunge(last ? 5 : 6);
      if (last) {
        this.spin = 0.3;
        fx.slash(this.x, this.z, aim, reach, 6.2, hero.color, 0.3, 0, 0.42, 0.7);
        fx.slash(this.x, this.z, aim + Math.PI, reach * 0.85, 6.2, hero.accent, 0.34, 0, 0.5, 1.1);
        game.strikeArea(this.x, this.z, reach, 19, { source: 'basic', color: hero.color, force: 9, heavy: 1.2 });
      } else {
        fx.slash(this.x, this.z, aim, reach, 2.3 * this.swingSide, hero.color, 0.17, 0.28 * this.swingSide, 0.5, 0.95);
        fx.slash(this.x, this.z, aim, reach * 0.86, 2 * this.swingSide, 0xffffff, 0.12, 0.28 * this.swingSide, 0.72, 0.98);
        game.strikeArc(this.x, this.z, aim, reach, 1.05, 9.5, { source: 'basic', color: hero.color, force: 4, heavy: 0.5 });
      }
    } else {
      this.attackSpan = (last ? 0.42 : 0.27) / rate;
      this.stretchVelocity += 3;
      const muzzleX = this.x + Math.cos(aim) * 0.9;
      const muzzleZ = this.z + Math.sin(aim) * 0.9;
      game.shoot({ x: muzzleX, z: muzzleZ, angle: aim, speed: last ? 17 : 19, damage: last ? 24 : 12.5, radius: last ? 0.6 : 0.34, life: 0.75, pierce: last ? 4 : 0, homing: last ? 1 : 3.4, color: last ? hero.accent : hero.color, glow: hero.color, shape: Shape.note, source: 'basic', force: last ? 9 : 4, heavy: last ? 1.1 : 0.5 });
      if (stats.quake && last) for (const offset of [-0.25, 0.25]) game.shoot({ x: muzzleX, z: muzzleZ, angle: aim + offset, speed: 17, damage: 12 * stats.quake, radius: 0.4, life: 0.7, pierce: 1, homing: 2, color: hero.color, glow: hero.color, shape: Shape.note, source: 'proc', force: 4 });
      fx.burst({ x: muzzleX, y: 1, z: muzzleZ, count: 6, color: [hero.color, 0xffffff], speed: 6, size: 0.24, life: 0.25, shape: Shape.star, angle: aim, spread: 1 });
      this.vx -= Math.cos(aim) * (last ? 3 : 1.2);
      this.vz -= Math.sin(aim) * (last ? 3 : 1.2);
    }
    if (last && stats.quake && hero.style !== 'voice') game.wave(this.x, this.z, aim, 15 * stats.quake, hero.color);
    if (stats.echo) game.after(0.13, () => {
      const color = 0xffe6a0;
      if (hero.style === 'voice') game.shoot({ x: this.x, z: this.z, angle: this.aim + 0.09, speed: 17, damage: 6 * stats.echo, radius: 0.32, life: 0.75, pierce: 0, homing: 4, color, glow: color, shape: Shape.note, source: 'proc', force: 2 });
      else {
        fx.slash(this.x, this.z, this.aim, 3 * reachScale, -2.4 * this.swingSide, color, 0.2, 0, 0.55, 1.2);
        game.strikeArc(this.x, this.z, this.aim, 3 * reachScale, 1.2, (hero.style === 'heavy' ? 8 : 5) * stats.echo, { source: 'proc', color, force: 3 });
      }
    });
    if (game.resonant('bass') && this.attackCount % 4 === 0) {
      fx.shockwave(this.x, this.z, 4, 0xa98bff, 0.45);
      game.strikeArea(this.x, this.z, 3.8, 22, { source: 'proc', color: 0xa98bff, force: 12 });
      audio.element('bass');
    }
    this.attackTimer = this.attackSpan;
    game.delve.stirred(26 * this.attackSpan);
    this.comboTimer = this.attackSpan + 0.5;
    this.combo = last ? 0 : combo + 1;
  }

  private lunge(force: number) {
    const foe = this.game.nearestFoe(this.x, this.z, 1.7);
    const scale = foe ? 0.25 : 1;
    this.vx += Math.cos(this.aim) * force * scale;
    this.vz += Math.sin(this.aim) * force * scale;
    this.stretchVelocity += 4;
  }

  private orbitPetals(dt: number) {
    const { game, stats } = this;
    if (!stats.petals || !this.alive) return;
    this.petalAngle += dt * 3.4;
    for (let i = 0; i < stats.petals; i++) {
      const angle = this.petalAngle + (i / stats.petals) * TAU;
      const px = this.x + Math.cos(angle) * 2.3;
      const pz = this.z + Math.sin(angle) * 2.3;
      game.fx.glow(px, 0.9, pz, 0.72, PETAL.color, 0.95, Shape.petal, -angle);
      game.fx.glow(px, 0.9, pz, 0.9, PETAL.color, 0.35);
      for (const foe of game.foes) if (foe.alive && Math.hypot(foe.x - px, foe.z - pz) < foe.radius + 0.4 && game.gate(foe, `petal${i}`, 0.45)) game.damageFoe(foe, 8, { source: 'proc', color: PETAL.color, angle, force: 3 });
    }
  }

  private pose(dt: number) {
    const { figure, game, hero } = this;
    const pace = Math.hypot(this.vx, this.vz);
    const moving = pace > 0.8 && this.dashing <= 0;
    this.stepTimer += dt;
    this.walk += dt * pace * 1.75;
    const stride = Math.floor(this.walk / Math.PI);
    if (moving && stride !== this.stepIndex) {
      this.stepIndex = stride;
      this.stretchVelocity -= 2.4;
      game.audio.step2(stride % 2 === 0);
      game.fx.burst({ x: this.x, y: 0.1, z: this.z + 0.1, count: 3, color: 0xffffff, speed: 1.4, up: 0.9, size: 0.42, life: 0.4, shape: Shape.smoke, alpha: 0.6 });
      if (this.giant > 0) {
        game.stage.shake(0.24);
        game.audio.boom(0.5);
        game.fx.shockwave(this.x, this.z, 4, hero.color, 0.4);
        game.strikeArea(this.x, this.z, 3.9, 24 * this.stats.skillPower, { source: 'ultimate', color: hero.color, force: 9 });
      }
    }
    const lookX = this.attackTimer > 0 || !moving ? Math.cos(this.aim) : this.vx;
    if (Math.abs(lookX) > 0.12) this.side = Math.sign(lookX);
    this.stretchVelocity += (-this.stretch * 260 - this.stretchVelocity * 15) * dt;
    this.stretch = clamp(this.stretch + this.stretchVelocity * dt, -0.4, 0.4);
    this.lean = damp(this.lean, clamp(-this.vx * 0.026, -0.3, 0.3), 13, dt);
    const swing = this.attackTimer > 0 ? Math.sin(easeOut(1 - this.attackTimer / this.attackSpan) * Math.PI) : 0;
    this.bend = damp(this.bend, clamp(-this.vx * 0.012, -0.25, 0.25) + swing * this.swingSide * 0.24, 16, dt);
    const hop = moving ? Math.abs(Math.sin(this.walk)) * 0.32 : Math.sin(this.stepTimer * 3.2) * 0.025 + 0.025;
    const waddle = moving ? Math.sin(this.walk) * 0.1 : 0;
    const cheerHop = this.cheer > 0 ? Math.abs(Math.sin(this.cheer * 8)) * 0.75 : 0;
    const size = 1.05 * (1 - this.sinking * this.sinking) * (this.giant > 0 ? 1 + Math.min(1, this.giant * 2, (7 - this.giant) * 4) * 0.95 : 1);
    if (!this.alive) figure.setPose('sad');
    else if (this.dashing > 0 || this.airborne > 0 || this.sinking > 0 || swing > 0.55) figure.setPose('jump');
    else if (this.cheer > 0) figure.setPose('happy');
    else if (this.sorrow > 0) figure.setPose('sad');
    else if (moving) figure.setPose(stride % 2 ? 'walk1' : 'walk2');
    else figure.setPose('idle');
    const dashStretch = this.dashing > 0 ? 0.2 : 0;
    figure.root.position.set(this.x + Math.cos(this.aim) * swing * 0.28, this.y + hop + cheerHop, this.z + Math.sin(this.aim) * swing * 0.28);
    const whirl = this.spin > 0 ? Math.cos((1 - this.spin / 0.3) * TAU) : 1;
    const facing = (whirl < 0 ? -1 : 1) * Math.max(0.62, Math.abs(whirl));
    figure.root.rotation.set(-0.5 + clamp(this.vz * 0.02, -0.2, 0.2), 0, this.lean + waddle - (this.dashing > 0 ? Math.cos(this.dashAngle) * 0.42 : 0) - swing * this.side * 0.16 + this.hurtFlash * 0.35 * this.side);
    figure.root.scale.set(size * this.side * facing * (1 - this.stretch * 0.6 + dashStretch * 0.6), size * (1 + this.stretch - dashStretch * 0.6), size);
    this.hurtFlash = Math.max(0, this.hurtFlash - dt * 10);
    const blink = this.invulnerable > 0.1 && this.alive && this.hurtFlash <= 0 && this.airborne <= 0 ? (Math.sin(this.stepTimer * 30) > 0.2 ? 0.25 : 0) : 0;
    const { own } = figure.material;
    own.uFlash.value = Math.max(this.hurtFlash * 0.55, blink);
    if (this.hurtFlash > 0) own.uFlashColor.value.set(1.5, 0.35, 0.45);
    else own.uFlashColor.value.set(1.2, 1.2, 1.25);
    own.uBend.value = this.bend * this.side;
    const full = this.gauge >= 100 || this.frenzy > 0 ? 0.75 + Math.sin(this.stepTimer * 8) * 0.25 : 0.12;
    const [r, g, b] = rgb(hero.color);
    own.uAura.value.set(r * full * 1.3, g * full * 1.3, b * full * 1.3);
    if (this.gauge >= 100 && Math.random() < dt * 26) game.fx.burst({ x: this.x, y: 0.3, z: this.z, count: 1, color: [hero.color, hero.accent], speed: 1, up: 3.2, size: 0.25, life: 0.8, shape: Shape.star, jitter: 0.6 });
    if (this.shieldReady > 0) game.fx.glow(this.x, 1.1, this.z, 3.1, 0x9fe8ff, 0.42 + Math.sin(this.stepTimer * 4) * 0.08, Shape.ring);
    if (this.alive) {
      const ax = this.x + Math.cos(this.aim) * 1.35;
      const az = this.z + Math.sin(this.aim) * 1.35;
      if (game.controllable) game.fx.glow(ax, 0.12, az, 0.42, hero.color, 0.8, Shape.gem, -this.aim - Math.PI / 2);
      game.fx.holdLight(this.x, 1, this.z, 5, hero.color, 0.34);
    }
    this.ring.visible = this.alive;
    this.ring.position.set(this.x, 0.05, this.z);
    this.ring.scale.setScalar(size * (1 + this.stretch * 0.5));
    game.world.shadow(this.x, this.z, 0.95 * size, this.y + cheerHop);
  }

  dispose() {
    this.figure.dispose();
    this.ring.removeFromParent();
    this.paint.dispose();
    this.ghosts.dispose();
  }
}
