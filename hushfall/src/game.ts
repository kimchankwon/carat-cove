import * as THREE from 'three';
import type { Audio } from './audio';
import { PETAL, baseStats, BOSS_STAGES, CARDS, ELEMENTS, FOES, HEROES, LAST_STAGE, type Card, type ElementId, type Stats } from './data';
import { Delve, type Struck } from './delve';
import { DUNGEONS, FIGHTING, warmDungeons, type DungeonId } from './dungeons';
import { Foe } from './foe';
import { Fx, Shape, type ShapeId } from './fx';
import type { Input } from './input';
import { angleDelta, clamp, damp, pick, rand, TAU, weightedPick } from './math';
import { MONSTER_IDS, type MonsterId } from './monsterTypes';
import { Player } from './player';
import { loadPlush } from './plush';
import type { Save } from './save';
import { GhostMaterial, shared } from './shading';
import type { Stage } from './stage';
import { warmStage } from './props';
import copy from './copy.json';
import { Guests } from './guests';
import { SetPieces } from './setpieces';
import { World, type Portal } from './world';
import { upload } from './gpu';
import { monsterArt } from './art';
import { Outline } from './outline';
import { DIFFICULTIES, recordKey, type Difficulty, type Rules } from './rules';
import { LIGHT_REACH, LIGHT_SPAN } from './lightstick';

export interface StrikeOptions {
  source: 'basic' | 'skill' | 'ultimate' | 'proc' | 'tick';
  color?: number; force?: number; heavy?: number; angle?: number; once?: string; remote?: boolean; chill?: number; stun?: number; thorn?: number;
}

interface Shot {
  x: number; z: number; vx: number; vz: number; angle: number; speed: number; damage: number; radius: number; life: number; pierce: number; homing: number;
  color: number; glow: number; shape: ShapeId; source: StrikeOptions['source']; force: number; heavy: number; hostile: boolean; trail: ShapeId; seen: Set<Foe>; age: number;
}

export interface ShotOptions {
  x: number; z: number; angle: number; speed: number; damage: number; radius: number; life: number; pierce: number; homing: number;
  color: number; glow: number; shape: ShapeId; source: StrikeOptions['source']; force: number; heavy?: number; trail?: ShapeId;
}

interface Pickup { x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; heart: boolean }
interface Process { span: number; age: number; update: (t: number, dt: number) => void; done?: () => void }
interface Hazard { age: number; span: number; owner: Foe | null; decal: ReturnType<Fx['warnCircle']>; fire: () => void }

export type Phase = 'title' | 'fight' | 'cleared' | 'choice' | 'portals' | 'travel' | 'over' | 'victory';

export interface Hooks {
  stageStart(game: Game): void;
  cleared(game: Game): void;
  chooseCard(cards: Card[], title: string): Promise<Card | null>;
  shop(game: Game): Promise<void>;
  ended(game: Game, victory: boolean): void;
  curtain(closed: boolean): Promise<void>;
  bossIntro(id: MonsterId): void;
  ultimate(game: Game): void;
  caption(text: string, big: boolean): void;
}

export class Game {
  readonly world: World;
  readonly fx: Fx;
  player!: Player;
  foes: Foe[] = [];
  phase: Phase = 'title';
  stageNumber = 1;
  dungeon: DungeonId | null = null;
  visited: DungeonId[] = [];
  private rich = 0;
  readonly delve = new Delve(this);
  readonly guests = new Guests(this);
  heroIndex = 0;
  rules: Rules = DIFFICULTIES.easy;
  difficulty: Difficulty = 'easy';
  cheered = false;
  crystals = 0;
  cards = new Map<string, number>();
  stats: Stats = baseStats();
  time = 0;
  dashSerial = 0;
  boss: Foe | null = null;
  cleared = 0;
  runLog = { kills: 0, dealt: 0, taken: 0, seconds: 0, bestHit: 0 };
  paused = false;
  resonances = new Set<ElementId>();
  private shots: Shot[] = [];
  private pickups: Pickup[] = [];
  private processes: Process[] = [];
  private timers: { at: number; run: () => void }[] = [];
  private hazards: Hazard[] = [];
  private onceSeen = new Map<string, Set<Foe>>();
  private gates = new WeakMap<Foe, Map<string, number>>();
  private beats = new Map<string, number>();
  private serialNumber = 0;
  private frozen = 0;
  private slow = 0;
  private slowPower = 1;
  private waves: MonsterId[][] = [];
  private waveTimer = 0;
  private flipAt = 0;
  private arrivals = 0;
  private hitCount = 0;
  private chainPickup = 0;
  private chainTimer = 0;
  private ray = new THREE.Raycaster();
  private ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private pointer = new THREE.Vector3();
  private pointerNdc = new THREE.Vector2();
  private gems: THREE.InstancedMesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private dummy = new THREE.Object3D();
  private runToken = 0;
  private pieces = new SetPieces(this);
  private quick = { kills: 0, until: 0 };
  private gaze = { x: 0, left: 0 };

  constructor(readonly stage: Stage, readonly audio: Audio, readonly input: Input, readonly save: Save, private hooks: Hooks) {
    this.fx = new Fx(stage);
    this.world = new World(stage.scene, this.fx);
    this.gems = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.2, 0), new THREE.ShaderMaterial({
      vertexShader: `varying vec3 vN; void main(){ vN = normalize(mat3(instanceMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.0); }`,
      fragmentShader: `varying vec3 vN; void main(){ float d = dot(normalize(vN), normalize(vec3(-0.35, 0.85, 0.45))) * 0.5 + 0.5; gl_FragColor = vec4(mix(vec3(0.45, 0.62, 1.0), vec3(1.0, 0.84, 0.95), d) * (0.75 + pow(d, 5.0) * 0.9), 1.0); }`,
    }), 160);
    this.gems.frustumCulled = false;
    this.gems.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.gems.count = 0;
    stage.scene.add(this.gems);
  }

  async prewarm(progress: (ratio: number) => void) {
    const pause = () => new Promise<void>((resolve) => { setTimeout(resolve, 0); });
    const art = await loadPlush(HEROES[0].id);
    const holder = new THREE.Group();
    const total = MONSTER_IDS.length + LAST_STAGE + 1;
    let done = 0;
    for (let stage = 1; stage <= LAST_STAGE; stage++) { warmStage(stage); progress(++done / total); await pause(); }
    warmDungeons();
    holder.add(this.world.makeGate('boss'));
    for (const id of MONSTER_IDS) { const body = monsterArt[id](); new Outline(body); holder.add(body.root); progress(++done / total); await pause(); }
    const ghost = new THREE.Mesh(art.geometries.idle, new GhostMaterial(art.texture));
    holder.add(ghost);
    holder.position.set(0, 0, -3);
    this.stage.scene.add(holder);
    this.fx.revealAll(true);
    this.fx.update(0.001);
    this.stage.render();
    this.fx.revealAll(false);
    this.fx.clear();
    holder.traverse((node) => { node.frustumCulled = false; });
    holder.visible = false;
    progress(1);
  }

  get controllable() { return this.phase === 'fight' || this.phase === 'cleared' || this.phase === 'portals'; }
  get hero() { return HEROES[this.heroIndex]; }

  serial() { return ++this.serialNumber; }

  freeze(seconds: number) {
    this.frozen = Math.max(this.frozen, seconds);
  }

  glance(x: number, seconds: number) {
    this.gaze = { x, left: seconds };
  }

  slowMotion(seconds: number, power: number) {
    this.slow = Math.max(this.slow, seconds);
    this.slowPower = power;
  }

  rumble(power: number, milliseconds: number) {
    if (!this.save.rumble) return;
    if (this.input.device === 'touch') navigator.vibrate?.(Math.min(60, milliseconds * power));
    else if (this.input.device === 'pad') void navigator.getGamepads?.().find((pad) => pad?.connected)?.vibrationActuator?.playEffect('dual-rumble', { duration: milliseconds, strongMagnitude: power, weakMagnitude: power * 0.7 }).catch(() => undefined);
  }

  after(delay: number, run: () => void) {
    this.timers.push({ at: this.time + delay, run });
  }

  process(span: number, update: Process['update'], done?: () => void) {
    this.processes.push({ span, age: 0, update, done });
  }

  every(name: string, gap: number, dt: number) {
    const left = (this.beats.get(name) ?? 0) - dt;
    this.beats.set(name, left <= 0 ? Math.max(left + gap, 0) : left);
    return left <= 0;
  }

  gate(foe: Foe, name: string, gap: number) {
    let times = this.gates.get(foe);
    if (!times) this.gates.set(foe, (times = new Map()));
    if (this.time - (times.get(name) ?? -9) < gap) return false;
    times.set(name, this.time);
    return true;
  }

  resonant(element: ElementId) { return this.resonances.has(element); }

  pointerOnGround() {
    this.pointerNdc.set((this.input.pointerX / window.innerWidth) * 2 - 1, 1 - (this.input.pointerY / window.innerHeight) * 2);
    this.ray.setFromCamera(this.pointerNdc, this.stage.steady);
    this.ray.ray.intersectPlane(this.ground, this.pointer);
    return this.pointer;
  }

  nearestFoe(x: number, z: number, range: number, skip?: Set<Foe>) {
    let best: Foe | null = null;
    let bestDistance = range;
    for (const foe of this.foes) {
      if (!foe.alive || foe.phase === 'spawn' || skip?.has(foe)) continue;
      const distance = Math.hypot(foe.x - x, foe.z - z) - foe.radius;
      if (distance < bestDistance) { best = foe; bestDistance = distance; }
    }
    return best;
  }

  foeMayAttack(foe: Foe) {
    if (foe.boss) return true;
    const active = this.foes.reduce((sum, other) => sum + (other.alive && (other.phase === 'windup' || other.phase === 'strike') ? 1 : 0), 0);
    return active < 3 + Math.floor(this.stageNumber / 3) + this.rules.pack;
  }

  async startRunWith(heroIndex: number, ready: () => void) {
    const token = ++this.runToken;
    this.lastRemark = -20;
    this.heroIndex = heroIndex;
    const art = await loadPlush(HEROES[heroIndex].id);
    await this.hooks.curtain(true);
    if (token !== this.runToken) return;
    this.dropRun();
    this.difficulty = this.save.difficulty;
    this.rules = DIFFICULTIES[this.difficulty];
    this.stats = baseStats();
    this.cards.clear();
    this.resonances.clear();
    this.crystals = 0;
    this.cleared = 0;
    this.runLog = { kills: 0, dealt: 0, taken: 0, seconds: 0, bestHit: 0 };
    this.player = new Player(this, HEROES[heroIndex], art, this.stats);
    this.save.runs++;
    ready();
    this.visited = [];
    this.rich = 0;
    this.enterStage(1, null);
    await this.hooks.curtain(false);
  }

  stopRun() {
    this.runToken++;
  }

  dropRun() {
    this.paused = false;
    this.wipe();
    this.guests.stop();
    this.delve.leave();
    this.player?.dispose();
    this.stage.drain = 0;
  }

  leaveRun() {
    this.runToken++;
    this.dropRun();
    this.phase = 'title';
  }

  private wipe() {
    this.foes.forEach((foe) => foe.dispose());
    this.foes = [];
    this.shots = [];
    this.pickups = [];
    this.processes = [];
    this.timers = [];
    this.hazards = [];
    this.onceSeen.clear();
    this.waves = [];
    this.arrivals = 0;
    this.boss = null;
    this.gems.count = 0;
    this.fx.clear();
  }

  enterStage(stage: number, dungeon: DungeonId | null, remix = false) {
    this.wipe();
    this.stageNumber = stage;
    const bossId = BOSS_STAGES[stage];
    if (bossId) dungeon = null;
    this.dungeon = dungeon;
    if (dungeon) this.visited.push(dungeon);
    this.world.build(!!bossId, stage, bossId ? 2 : dungeon === 'market' || dungeon === 'sync' ? 0 : 1, false, dungeon);
    this.delve.enter(dungeon, remix);
    if (stage > 1 && dungeon !== 'market') this.rich = Math.max(0, this.rich - 1);
    this.cheered = false;
    this.pieces.reset(!!bossId, !!dungeon);
    this.guests.reset(!!bossId || stage === 1 || dungeon === 'market' || dungeon === 'insomnia');
    const { player } = this;
    player.x = 0;
    player.z = this.world.halfZ - 2.2;
    player.y = 0;
    player.vx = player.vz = 0;
    player.airborne = player.busy = player.giant = player.frenzy = player.spin = player.sinking = 0;
    this.gaze.left = 0;
    player.dashes = player.maxDashes;
    if (this.stats.nap) player.shieldReady = this.stats.shield + this.stats.nap;
    player.aim = -Math.PI / 2;
    this.stage.focus.set(0, 0.8, player.z);
    this.phase = 'fight';
    if (stage > 1) this.dropIn();
    this.input.release();
    if (bossId) {
      this.audio.play(stage, 2);
      this.arrive(0.9, () => { this.boss = this.spawnFoe(bossId, 0, -2.5); this.hooks.bossIntro(bossId); });
      this.waves = [];
      this.waveTimer = 3;
    } else if (dungeon === 'market') {
      this.audio.play(stage, 0, 1);
      this.phase = 'cleared';
      this.after(0.9, () => void this.runShop());
    } else {
      this.audio.play(stage, stage % 6 > 2 ? 2 : 1);
      this.planWaves(stage, dungeon);
      this.waveTimer = 0.7;
    }
    this.hooks.stageStart(this);
  }

  private dropIn() {
    const { player, fx } = this;
    player.y = 9;
    player.airborne = 1;
    player.busy = 0.5;
    this.process(0.52, (t) => { player.y = 9 * (1 - clamp((t - 0.35) / 0.65, 0, 1) ** 2); }, () => {
      player.y = player.airborne = 0;
      player.bounce(-9);
      this.audio.boom(0.25);
      this.stage.shake(0.15);
      fx.shockwave(player.x, player.z, 2.6, player.hero.color, 0.35);
      fx.burst({ x: player.x, y: 0.2, z: player.z, count: 12, color: 0xffffff, speed: 5, size: 0.7, life: 0.45, shape: Shape.smoke, alpha: 0.6 });
    });
  }

  private planWaves(stage: number, dungeon: DungeonId | null, scale = 1) {
    const place = dungeon && DUNGEONS[dungeon];
    const elite = !!place?.elite && stage > 2;
    const choices = MONSTER_IDS.filter((id) => !FOES[id].boss && FOES[id].from <= stage);
    const count = scale < 1 ? 2 : stage < 3 ? 2 : stage < 9 ? 3 : 4;
    const budget = (6.5 + stage * 1.95) * (elite ? 0.72 : 1) * (place?.crowd ?? 1) * this.rules.crowd * scale;
    this.flipAt = Math.ceil(count / 2) - 1;
    this.waves = Array.from({ length: count }, (_, index) => {
      let left = (budget / count) * (0.85 + index * 0.2) + 1.2;
      const wave: MonsterId[] = [];
      while (left > 0.6 && wave.length < 10 + this.rules.pack) {
        const id = weightedPick(choices, (candidate) => (place?.crew[candidate] ?? 1) * (FOES[candidate].cost > left + 0.8 ? 0.02 : FOES[candidate].from === stage ? 3 : 1.4 / Math.sqrt(FOES[candidate].cost)));
        wave.push(id);
        left -= FOES[id].cost;
      }
      return wave;
    });
    if (elite) this.after(1.2, () => this.remark('elite'));
    for (let i = 0; elite && i < (this.delve.remix ? 2 : 1); i++) this.arrive(0.8 + i * 4, () => this.spawnFoe(pick(choices.filter((id) => FOES[id].cost >= (stage > 5 ? 2 : 1))), 0, -this.world.halfZ * 0.4, true));
  }

  private arrive(delay: number, spawn: () => void) {
    this.arrivals++;
    this.after(delay, () => { this.arrivals--; spawn(); });
  }

  spawnFoe(id: MonsterId, x: number, z: number, elite = false, small = false) {
    const spot = { x, z };
    this.world.confine(spot, FOES[id].radius + 0.3);
    const foe = new Foe(this, id, spot.x, spot.z, elite, small);
    this.foes.push(foe);
    return foe;
  }

  flipTape() {
    this.audio.flip();
  }

  private nextWave() {
    const wave = this.waves.shift()!;
    if (this.waves.length === this.flipAt) this.flipTape();
    wave.forEach((id, index) => this.arrive(index * 0.13, () => {
      let x = 0;
      let z = 0;
      for (let tries = 0; tries < 12; tries++) {
        x = rand(-this.world.halfX + 1.5, this.world.halfX - 1.5);
        z = rand(-this.world.halfZ + 1.5, this.world.halfZ - 1.5);
        if (Math.hypot(x - this.player.x, z - this.player.z) > 5 && !this.world.blocked(x, z)) break;
      }
      this.delve.joined(this.spawnFoe(id, x, z), index, wave.length);
    }));
    this.waveTimer = 1.6 + wave.length * 0.13;
  }

  strikeArea(x: number, z: number, radius: number, damage: number, options: StrikeOptions) {
    const reach = options.source === 'skill' || options.source === 'ultimate' ? radius * Math.sqrt(this.stats.area) : radius;
    this.strikeWhere(damage, options, x, z, (foe) => Math.hypot(foe.x - x, foe.z - z) < reach + foe.radius);
    for (const shot of this.shots) if (shot.hostile && options.source !== 'proc' && Math.hypot(shot.x - x, shot.z - z) < reach * 0.8) shot.life = 0;
  }

  strikeArc(x: number, z: number, angle: number, radius: number, half: number, damage: number, options: StrikeOptions) {
    this.strikeWhere(damage, options, x, z, (foe) => {
      const distance = Math.hypot(foe.x - x, foe.z - z);
      if (distance > radius + foe.radius) return false;
      if (distance < foe.radius + 0.6) return true;
      return Math.abs(angleDelta(angle, Math.atan2(foe.z - z, foe.x - x))) < half + Math.asin(Math.min(1, foe.radius / distance));
    });
    for (const shot of this.shots) if (shot.hostile && Math.hypot(shot.x - x, shot.z - z) < radius && Math.abs(angleDelta(angle, Math.atan2(shot.z - z, shot.x - x))) < half) {
      shot.life = 0;
      this.fx.burst({ x: shot.x, y: 0.9, z: shot.z, count: 4, color: [0xffffff, options.color ?? 0xffffff], speed: 5, size: 0.24, life: 0.25, shape: Shape.star });
    }
  }

  strikeLine(x: number, z: number, angle: number, length: number, half: number, damage: number, options: StrikeOptions) {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    this.strikeWhere(damage, { angle, ...options }, x, z, (foe) => {
      const along = (foe.x - x) * cos + (foe.z - z) * sin;
      const across = Math.abs(-(foe.x - x) * sin + (foe.z - z) * cos);
      return along > -foe.radius && along < length + foe.radius && across < half + foe.radius;
    });
  }

  private strikeWhere(damage: number, options: StrikeOptions, x: number, z: number, test: (spot: Struck) => boolean) {
    if (options.source === 'basic' || options.source === 'skill' || options.source === 'ultimate') this.delve.touch(test, options.angle ?? this.player.aim);
    let seen: Set<Foe> | undefined;
    if (options.once) {
      seen = this.onceSeen.get(options.once);
      if (!seen) this.onceSeen.set(options.once, (seen = new Set()));
    }
    for (const foe of [...this.foes]) {
      if (!foe.alive || seen?.has(foe) || !test(foe)) continue;
      seen?.add(foe);
      this.damageFoe(foe, damage, { ...options, angle: options.angle ?? Math.atan2(foe.z - z, foe.x - x) });
    }
  }

  damageFoe(foe: Foe, base: number, options: StrikeOptions) {
    if (!foe.alive || foe.phase === 'spawn' && foe.boss) return;
    const { stats, player } = this;
    const { source, color = 0xffffff, force = 5, heavy = 0.6, angle = 0 } = options;
    const direct = source === 'basic' || source === 'skill' || source === 'ultimate';
    const critical = source !== 'tick' && Math.random() < stats.crit;
    let amount = base * player.power * this.rules.dealt * (this.cheered ? 1.25 : 1) * this.delve.power(foe) * (source === 'skill' || source === 'ultimate' ? stats.skillPower : 1);
    if (critical) amount *= stats.critPower;
    if (foe.chill > 0 || foe.frozen > 0) amount *= 1 + stats.brittle;
    if (foe.boss || foe.elite) amount *= stats.bossDamage;
    amount = Math.max(1, Math.round(amount * rand(0.92, 1.08)));
    foe.hp -= amount;
    this.runLog.dealt += amount;
    this.runLog.bestHit = Math.max(this.runLog.bestHit, amount);
    const y = Math.min(foe.height * 0.55, 1.9);
    const power = clamp(heavy + (critical ? 0.5 : 0), 0.2, 2);
    if (source !== 'tick') {
      foe.punch(angle, power);
      foe.shove(angle, force * this.delve.heft);
      const hx = foe.x - Math.cos(angle) * foe.radius * 0.6;
      const hz = foe.z - Math.sin(angle) * foe.radius * 0.6;
      this.fx.impact(hx, y, hz, angle, color, power);
      if (heavy > 0.7) this.fx.shatter(foe.x, y, foe.z, foe.spec.colors, 3 + power * 3, 6, 0.12, angle, 1.8);
      this.audio.hit(foe.spec.voice, power, critical);
      if (direct) {
        this.freeze(clamp(0.012 + power * 0.03, 0, 0.085) * (source === 'basic' ? 1 : 0.6) * (options.remote ? 0.35 : 1));
        this.stage.shake(0.06 + power * 0.09);
        this.stage.push(Math.cos(angle) * power * 0.07, Math.sin(angle) * power * 0.07);
        if (power > 1.3) this.rumble(0.35, 60);
      }
    }
    this.fx.label(critical ? `${amount}!` : `${amount}`, foe.x, y + 1, foe.z, critical ? 0xffe14d : source === 'tick' ? 0xffa0d0 : 0xffffff, critical ? 0.78 : source === 'tick' || source === 'proc' ? 0.4 : 0.52);
    if (direct) {
      player.addGauge(source === 'ultimate' ? 0.15 : source === 'skill' ? 1.2 : player.hero.style === 'swift' ? 1.7 : 2.3);
      if (stats.thorns || options.thorn) { foe.thorn = 3; foe.thornPower = (stats.thorns * 4 + (options.thorn ?? 0)) * (this.resonant('bloom') ? 2 : 1); }
      if (Math.random() < stats.chill) this.chill(foe);
      if (stats.chain && Math.random() < stats.chain) this.chain(foe, 9);
      if (critical && this.resonant('spark')) this.bolt(foe, 20);
      if (stats.thunder && ++this.hitCount % 8 === 0) this.bolt(foe, 34 * stats.thunder);
    }
    if (options.chill) this.chill(foe);
    if (options.stun) foe.stun = Math.max(foe.stun, options.stun);
    if (foe.hp > 0) return;
    if (direct && !options.remote) this.freeze(0.03);
    this.killFoe(foe, angle, power);
  }

  private chill(foe: Foe) {
    foe.chill = 2.6;
    foe.chillStacks++;
    this.fx.burst({ x: foe.x, y: 1, z: foe.z, count: 3, color: [0x7fdcff, 0xffffff], speed: 2, size: 0.3, life: 0.5, shape: Shape.snow });
    if (this.resonant('frost') && foe.chillStacks >= 3 && foe.frozen <= 0) {
      foe.chillStacks = foe.boss ? -6 : 0;
      foe.frozen = foe.boss ? 0.6 : 1.4;
      this.audio.element('frost');
      this.fx.shockwave(foe.x, foe.z, 2, 0xbff0ff, 0.35);
    }
  }

  private chain(from: Foe, damage: number) {
    this.audio.element('spark');
    const seen = new Set<Foe>([from]);
    let origin = from;
    for (let jump = 0; jump < 2; jump++) {
      const next = this.nearestFoe(origin.x, origin.z, 6, seen);
      if (!next) break;
      seen.add(next);
      this.fx.zap(origin.x, origin.z, next.x, next.z, 0xffe14d);
      this.damageFoe(next, damage, { source: 'proc', color: 0xffe14d, force: 2, heavy: 0.4, angle: Math.atan2(next.z - origin.z, next.x - origin.x) });
      origin = next;
    }
  }

  private bolt(foe: Foe, damage: number) {
    const { x, z } = foe;
    this.after(0.08, () => {
      this.audio.element('spark');
      for (let y = 0.4; y < 9; y += 0.7) this.fx.burst({ x: x + rand(-0.3, 0.3), y, z, count: 2, color: [0xffe14d, 0xffffff], speed: 1, size: 0.75, life: 0.18, shape: Shape.star, jitter: 0.15 });
      this.fx.shockwave(x, z, 2.1, 0xffe14d, 0.3);
      this.fx.light(x, 2, z, 6, 0xffe88a, 1.6, 0.18);
      this.strikeArea(x, z, 1.6, damage, { source: 'proc', color: 0xffe14d, force: 5, heavy: 0.9 });
    });
  }

  wave(x: number, z: number, angle: number, damage: number, color: number) {
    const seen = `quake${this.serial()}`;
    this.audio.element('bass');
    this.process(0.42, (t) => {
      const cx = x + Math.cos(angle) * (1.5 + t * 9);
      const cz = z + Math.sin(angle) * (1.5 + t * 9);
      this.fx.slash(cx - Math.cos(angle), cz - Math.sin(angle), angle, 2.4, 2.2, color, 0.14, 0, 0.6, 0.6);
      this.strikeArea(cx, cz, 1.6, damage, { source: 'proc', color, force: 9, heavy: 0.8, once: seen, angle });
    });
  }

  private killFoe(foe: Foe, angle: number, power: number) {
    foe.die();
    this.runLog.kills++;
    this.delve.feed(foe);
    this.guests.saw('kill');
    this.quick.kills = this.time < this.quick.until ? this.quick.kills + 1 : 1;
    this.quick.until = this.time + 0.9;
    if (this.quick.kills === 4 && this.phase === 'fight') this.remark('spree');
    const { x, z, spec } = foe;
    const large = foe.boss || foe.elite || spec.weight > 3;
    const y = foe.height * 0.45;
    this.audio.death(spec.voice, large);
    foe.shove(angle, foe.boss ? 0 : 9 + power * 5);
    this.hazards = this.hazards.filter((hazard) => {
      if (hazard.owner === foe) this.fx.cancel(hazard.decal);
      return hazard.owner !== foe;
    });
    this.deathShow(foe, angle, large);
    this.fx.light(x, 1, z, large ? 10 : 5, spec.colors[1], 1.4, 0.35);
    this.fx.ripple(x, z, large ? 1.1 : 0.55, spec.colors[1]);
    this.stage.shake(large ? 0.4 : 0.13);
    if (large) this.freeze(0.1);
    this.player.addGauge(2);
    if (this.stats.killHeal) this.player.heal(this.stats.killHeal * this.rules.heal);
    const crystals = Math.round(spec.crystals * this.stats.fortune * (foe.elite ? 4 : 1) * (this.rich ? 2 : 1));
    for (let i = 0; i < crystals; i++) this.dropPickup(x, y, z, false);
    if (Math.random() < (large ? 0.35 : 0.045)) this.dropPickup(x, y, z, true);
    if (this.stats.overgrowth) for (let i = 0; i < 6 * this.stats.overgrowth; i++) this.shoot({ x, z, angle: (i / (6 * this.stats.overgrowth)) * TAU, speed: 10, damage: 9, radius: 0.35, life: 1.3, pierce: 0, homing: 6, color: PETAL.color, glow: PETAL.glow, shape: Shape.petal, source: 'proc', force: 2 });
    if (this.stats.aftershock) this.after(0.1, () => {
      this.fx.shockwave(x, z, 3, 0xa98bff, 0.4);
      this.audio.element('bass');
      this.strikeArea(x, z, 2.7, 20 * this.stats.aftershock, { source: 'proc', color: 0xa98bff, force: 8, heavy: 0.8 });
    });
    if (foe.id === 'echo' && !foe.small) for (const side of [-1, 1]) this.arrive(0.2, () => this.spawnFoe('echo', x + side * 0.9, z, false, true));
    if (foe.boss) {
      this.clearEnemyShots();
      for (const other of this.foes) if (other.alive) this.after(rand(0.2, 0.8), () => { if (other.alive) this.killFoe(other, 0, 0.5); });
      this.slowMotion(1.6, 0.28);
      this.stage.shake(1);
      this.stage.distort(x, 2, z, 0.05);
      for (let i = 0; i < 9; i++) this.after(i * 0.2, () => {
        const px = x + rand(-1.6, 1.6);
        const pz = z + rand(-1.2, 1.2);
        this.audio.boom(0.7);
        this.fx.impact(px, rand(0.8, foe.height * 0.8), pz, rand(0, TAU), spec.colors[i % spec.colors.length], 2);
        this.fx.shatter(px, 2, pz, spec.colors, 14, 11, 0.24);
        this.stage.shake(0.3);
      });
      this.after(1.9, () => {
        this.audio.ultimate();
        this.fx.shockwave(x, z, 16, 0xffffff, 1);
        this.fx.burst({ x, y: 2, z, count: 110, color: [...spec.colors, 0xffffff], speed: 20, up: 6, size: 0.42, life: 1.4, shape: Shape.star });
      });
    }
  }

  private deathShow(foe: Foe, angle: number, large: boolean) {
    const { fx } = this;
    const { x, z, spec, radius } = foe;
    const y = foe.height * 0.45;
    const scale = large ? 2 : 1;
    fx.shockwave(x, z, 2 + radius * 1.6, spec.colors[1], 0.42);
    fx.burst({ x, y, z, count: 1, color: 0xffffff, speed: 0, size: 2.4 * scale, life: 0.16, shape: Shape.star, jitter: 0 });
    if (spec.voice === 'bucket') {
      fx.burst({ x, y, z, count: 20 * scale, color: spec.colors, speed: 8, up: 6, gravity: 20, drag: 1, size: 0.42, life: 0.7, angle, spread: 3.4 });
      fx.burst({ x, y: 0.1, z, count: 8, color: spec.colors[0], speed: 4, size: 0.9, life: 0.6, shape: Shape.smoke });
    } else if (spec.voice === 'cloud' || spec.voice === 'storm') {
      fx.burst({ x, y, z, count: 16 * scale, color: [0xffffff, 0xf7cac9, 0xa9bce6], speed: 5.5, up: 2, size: 1.1, life: 0.6, shape: Shape.smoke, alpha: 0.75 });
      if (large) fx.burst({ x, y, z, count: 26, color: 0xffe14d, speed: 13, size: 0.6, life: 0.4, shape: Shape.bolt });
    } else if (spec.voice === 'radio') {
      fx.burst({ x, y, z, count: 14 * scale, color: [0xf5a3b4, 0x92a8d1, 0xf3bd4a], speed: 7, up: 5, gravity: 7, size: 0.5, life: 0.9, shape: Shape.note });
      fx.shatter(x, y, z, spec.colors, 16, 9, 0.18);
    } else if (spec.voice === 'tape') {
      fx.burst({ x, y, z, count: 22 * scale, color: [0x7a5a4c, 0x4a3630, 0xf3bd4a], speed: 9, up: 6, gravity: 9, size: 0.24, life: 0.9, shape: Shape.spark, stretch: 3 });
      fx.shatter(x, y, z, spec.colors, 16, 9, 0.16);
    } else if (spec.voice === 'speaker') {
      fx.burst({ x, y, z, count: 26 * scale, color: [0xffd070, 0xffffff, spec.colors[0]], speed: 16, up: 5, gravity: 18, drag: 1, size: 0.2, life: 0.7, shape: Shape.spark, stretch: 1.8 });
      fx.shatter(x, y, z, spec.colors, 18 * scale, 12, 0.18);
    } else if (spec.voice === 'sun') {
      fx.burst({ x, y: y + 0.6, z, count: 24, color: [0xff7a2a, 0xffd45c], speed: 8, up: 2, gravity: 4, size: 0.4, life: 0.9, shape: Shape.petal });
    } else if (spec.voice === 'glass') {
      fx.shatter(x, y, z, [...spec.colors, 0xffffff], 26 * scale, 10, 0.2);
      fx.burst({ x, y, z, count: 16, color: [spec.colors[1], 0xffffff], speed: 6, size: 0.45, life: 0.6, shape: Shape.star });
    } else {
      fx.shatter(x, y, z, spec.colors, 26 * scale, 11, 0.3);
      fx.burst({ x, y: 0.4, z, count: 18, color: [0xffffff, spec.colors[0]], speed: 8, size: 1.2, life: 0.7, shape: Shape.smoke, alpha: 0.6 });
    }
    this.after(0.28, () => fx.burst({ x, y, z, count: 10 * scale, color: [0xffffff, 0xffd8ec, 0xcfe0ff], speed: 1.6, up: 5, size: 0.34, life: 1, shape: Shape.gem }));
  }

  private dropPickup(x: number, y: number, z: number, heart: boolean) {
    const angle = rand(0, TAU);
    this.pickups.push({ x, y, z, vx: Math.cos(angle) * rand(2, 6), vy: rand(4, 8), vz: Math.sin(angle) * rand(2, 6), age: 0, heart });
  }

  shoot(options: ShotOptions) {
    if (this.shots.length > 420) return;
    const { angle, speed } = options;
    this.shots.push({ heavy: 0.5, trail: Shape.soft, ...options, vx: Math.cos(angle) * speed, vz: Math.sin(angle) * speed, hostile: false, seen: new Set(), age: 0 });
  }

  enemyShot(x: number, z: number, angle: number, speed: number, damage: number) {
    if (this.shots.length > 420) return;
    this.audio.enemyShot();
    speed *= this.rules.shotSpeed;
    this.shots.push({ x: x + Math.cos(angle) * 0.6, z: z + Math.sin(angle) * 0.6, vx: Math.cos(angle) * speed, vz: Math.sin(angle) * speed, angle, speed, damage, radius: 0.27, life: 5, pierce: 0, homing: 0, color: 0xff3d73, glow: 0xff3d73, shape: Shape.soft, source: 'basic', force: 0, heavy: 0, hostile: true, trail: Shape.soft, seen: new Set(), age: 0 });
  }

  clearEnemyShots() {
    for (const shot of this.shots) if (shot.hostile) {
      shot.life = 0;
      this.fx.burst({ x: shot.x, y: 0.9, z: shot.z, count: 2, color: [0xffffff, 0xff9fc0], speed: 2, up: 2, size: 0.3, life: 0.5, shape: Shape.star });
    }
    for (const hazard of this.hazards) this.fx.cancel(hazard.decal);
    this.hazards = [];
  }

  danger(x: number, z: number, radius: number, delay: number, damage: number, color: number, owner: Foe | null) {
    delay *= this.rules.windup;
    const decal = this.fx.warnCircle(x, z, radius, delay);
    this.hazards.push({ age: 0, span: delay, owner, decal, fire: () => this.quake(x, z, radius, damage, color, 0.4) });
  }

  dangerLine(x: number, z: number, angle: number, length: number, half: number, delay: number, damage: number, color: number, owner: Foe | null) {
    delay *= this.rules.windup;
    const decal = this.fx.warnLine(x, z, angle, length, half, delay);
    this.hazards.push({ age: 0, span: delay, owner, decal, fire: () => {
      this.fx.beam(x, z, angle, length, half * 1.25, 0.3, color);
      this.stage.shake(0.16);
      this.audio.boom(0.3);
      const { player } = this;
      const dx = player.x - x;
      const dz = player.z - z;
      const along = dx * Math.cos(angle) + dz * Math.sin(angle);
      const across = -dx * Math.sin(angle) + dz * Math.cos(angle);
      if (along > 0 && along < length && Math.abs(across) < half + 0.25) player.hurt(damage, angle + (across > 0 ? Math.PI / 2 : -Math.PI / 2));
    } });
  }

  quake(x: number, z: number, radius: number, damage: number, color: number, force = 1) {
    this.fx.shockwave(x, z, radius * 1.25, color, 0.45);
    this.fx.ripple(x, z, force, color);
    this.fx.shatter(x, 0.2, z, [color, 0xffffff, 0x7d73a8], 8 + force * 10, 7, 0.17);
    this.fx.burst({ x, y: 0.3, z, count: 6 + force * 12, color: [0xffffff, color], speed: 8, size: 0.7, life: 0.45, shape: Shape.smoke, alpha: 0.6 });
    this.fx.light(x, 1, z, radius * 2, color, 1.2, 0.25);
    this.stage.shake(0.14 + force * 0.28);
    this.audio.boom(0.2 + force * 0.7);
    const { player } = this;
    if (Math.hypot(player.x - x, player.z - z) < radius + 0.25) player.hurt(damage, Math.atan2(player.z - z, player.x - x));
  }

  castUltimate() {
    const { player, fx, stage } = this;
    this.audio.ultimate();
    this.hooks.ultimate(this);
    this.slowMotion(0.42, 0.16);
    player.invulnerable = Math.max(player.invulnerable, 1.1);
    stage.shake(0.5);
    stage.split = 0.025;
    stage.distort(player.x, 1, player.z, 0.05);
    fx.shockwave(player.x, player.z, 11, player.hero.color, 0.8);
    fx.ripple(player.x, player.z, 1.4, player.hero.color);
    fx.burst({ x: player.x, y: 1, z: player.z, count: 60, color: [player.hero.color, player.hero.accent, 0xffffff], speed: 17, up: 4, size: 0.36, life: 1, shape: Shape.star });
    this.clearEnemyShots();
  }

  addCard(card: Card) {
    card.apply(this.stats);
    this.cards.set(card.id, (this.cards.get(card.id) ?? 0) + 1);
    if (card.id === 'sap') this.player.heal(22);
    if (card.id === 'globe') this.player.shieldReady = this.stats.shield;
    this.player.hp = Math.min(this.player.hp, this.player.maxHp);
    if (card.element && !this.resonances.has(card.element) && this.elementCount(card.element) >= 3) this.resonances.add(card.element);
  }

  elementCount(element: ElementId) {
    let count = 0;
    for (const card of CARDS) if (card.element === element) count += this.cards.get(card.id) ?? 0;
    return count;
  }

  drawCards(count: number, rare: boolean): Card[] {
    const drawn: Card[] = [];
    const held = (Object.keys(ELEMENTS) as ElementId[]).filter((element) => this.elementCount(element) > 0);
    const favoured = held.length && Math.random() < 0.7 ? weightedPick(held, (element) => this.elementCount(element) ** 2) : null;
    const luck = (this.stats.fortune - 1) * 0.6 + this.stageNumber * 0.02;
    while (drawn.length < count) {
      let pool = CARDS.filter((card) => (this.cards.get(card.id) ?? 0) < card.max && !drawn.includes(card));
      const matching = pool.filter((card) => card.element === favoured);
      if (favoured && !drawn.length && matching.length) pool = matching;
      if (rare && pool.some((card) => card.rarity > 0)) pool = pool.filter((card) => card.rarity > 0);
      if (!pool.length) break;
      drawn.push(weightedPick(pool, (card) => [1, 0.55 + luck, 0.16 + luck * 0.7][card.rarity] * (card.element && this.elementCount(card.element) ? 1.35 : 1)));
    }
    return drawn;
  }

  private recordBest(stage: number) {
    const key = recordKey(this.hero.id, this.difficulty);
    this.save.best[key] = Math.max(this.save.best[key] ?? 0, stage);
  }

  private async clearStage() {
    this.phase = 'cleared';
    const token = this.runToken;
    const bossCleared = !!BOSS_STAGES[this.stageNumber];
    this.clearEnemyShots();
    if (!bossCleared) this.slowMotion(0.5, 0.3);
    this.audio.ui('clear');
    this.audio.cheer(1);
    this.audio.intensity = 0;
    this.player.celebrate(1.5);
    this.hooks.cleared(this);
    this.cleared = this.stageNumber;
    this.recordBest(this.stageNumber);
    await this.wait(bossCleared ? 3.4 : 1.35);
    if (token !== this.runToken || !this.player.alive) return;
    if (this.stageNumber >= LAST_STAGE) {
      this.phase = 'victory';
      const key = recordKey(this.hero.id, this.difficulty);
      this.save.wins[key] = (this.save.wins[key] ?? 0) + 1;
      this.audio.ui('win');
      this.audio.play('title', 1);
      this.player.celebrate(600);
      this.hooks.ended(this, true);
      return;
    }
    if (bossCleared) {
      this.player.heal(this.player.maxHp * 0.4 * this.rules.heal);
      await this.offer(this.drawCards(3, true), 'Boss cleared. Take a rare card.');
    } else {
      this.claimPrize();
      const { dungeon } = this;
      await this.offer(this.drawCards(dungeon === 'rink' ? 4 : 3, dungeon === 'manor'), dungeon === 'manor' ? 'Rare find. Pick one.' : 'Pick a card.');
      if (token === this.runToken && dungeon === 'escape' && !this.delve.late) await this.offer(this.drawCards(3, false), 'You beat the clock. Pick another.');
    }
    if (token === this.runToken) this.openPortals();
  }

  private claimPrize() {
    const { player, dungeon, stats } = this;
    if (dungeon === 'camp') player.heal(player.maxHp * 0.25);
    else if (dungeon === 'mine') for (let i = 0; i < Math.round(18 * stats.fortune); i++) this.dropPickup(player.x + rand(-2, 2), 4, player.z - 2, false);
    else if (dungeon === 'circuit') { player.gauge = 100; this.audio.chant(); this.fx.shockwave(player.x, player.z, 3, 0xffe14d); }
    else if (dungeon === 'greenhouse') { stats.maxHp += 10; player.heal(10); }
    else if (dungeon === 'bunker') { stats.damage += 0.05; this.fx.shockwave(player.x, player.z, 3, 0xff7a9c); }
    else if (dungeon === 'mafia') this.rich = 3;
    else if (dungeon === 'insomnia') stats.nap++;
    else if (dungeon === 'sync') stats.ultGain += 0.15;
    else if (dungeon === 'debate') stats.speed += 0.08;
    else if (dungeon === 'units') {
      const ready = CARDS.filter((card) => card.upgrade && (this.cards.get(card.id) ?? 0) > 0 && this.cards.get(card.id)! < card.max);
      if (ready.length) { const card = pick(ready); this.addCard(card); this.announce(`${card.name} got stronger`); return; }
      for (let i = 0; i < 15; i++) this.dropPickup(player.x + rand(-2, 2), 4, player.z - 2, false);
      this.announce('No cards to upgrade. Have 15 crystals.');
      return;
    } else return;
    this.announce(DUNGEONS[dungeon].prize);
  }

  private async offer(cards: Card[], title: string) {
    if (!cards.length) return;
    this.phase = 'choice';
    const token = this.runToken;
    const card = await this.hooks.chooseCard(cards, title);
    if (token !== this.runToken) return;
    if (card) {
      this.addCard(card);
      this.audio.ui('pick');
      this.fx.shockwave(this.player.x, this.player.z, 4, card.element ? ELEMENTS[card.element].color : 0xffffff, 0.6);
    }
    this.phase = 'cleared';
  }

  private async runShop() {
    const token = this.runToken;
    this.phase = 'choice';
    await this.hooks.shop(this);
    if (token !== this.runToken) return;
    this.phase = 'cleared';
    this.openPortals();
  }

  private openPortals() {
    this.phase = 'portals';
    const next = this.stageNumber + 1;
    if (BOSS_STAGES[next]) { this.world.openPortals(['boss']); this.delve.makeWay(); return; }
    const last = this.visited[this.visited.length - 1];
    const hurt = this.player.hp < this.player.maxHp * 0.5;
    const appeal = (id: DungeonId) => (id === last || DUNGEONS[id].from > next ? 0 : 1 / (1 + this.visited.filter((other) => other === id).length * 2.5) * (id === 'camp' && hurt ? 3 : 1));
    const options: DungeonId[] = [];
    while (options.length < 3) options.push(weightedPick(FIGHTING.filter((id) => !options.includes(id) && appeal(id) > 0), appeal));
    if (last !== 'market' && Math.random() < (this.crystals > 35 ? 0.5 : 0.06)) options[2] = 'market';
    this.world.openPortals(options, new Set(options.filter((id) => DUNGEONS[id].remix && (this.visited.includes(id) || (next > 7 && Math.random() < 0.4)))));
    this.delve.makeWay();
    this.audio.boom(0.5);
    this.stage.shake(0.25);
  }

  reinforce() {
    const { stageNumber: stage } = this;
    const strong = MONSTER_IDS.filter((id) => !FOES[id].boss && FOES[id].from <= stage && FOES[id].cost >= (stage > 5 ? 2 : 1));
    this.arrive(0.8, () => this.spawnFoe(pick(strong), 0, -this.world.halfZ * 0.4, true));
  }

  encore(count: number) {
    this.world.shutPortals();
    this.phase = 'fight';
    this.input.release();
    this.audio.chant();
    this.audio.cheer(1);
    this.audio.intensity = 2;
    this.announce(count > 1 ? 'One last time!' : 'Encore!', true);
    this.planWaves(this.stageNumber, 'encore', 0.45 + count * 0.2);
    this.waveTimer = 1;
  }

  private async travel({ gate, remix, x, z }: Portal) {
    this.phase = 'travel';
    const token = this.runToken;
    this.audio.dash();
    this.audio.ui('pick');
    const { player } = this;
    player.vx = player.vz = 0;
    this.process(0.26, (t, dt) => {
      player.x = damp(player.x, x, 12, dt);
      player.z = damp(player.z, z, 12, dt);
      player.sinking = t;
    });
    await this.wait(0.2);
    if (token !== this.runToken) return;
    this.fx.shockwave(x, z, 3, player.hero.color, 0.4);
    await this.hooks.curtain(true);
    if (token !== this.runToken) return;
    this.enterStage(this.stageNumber + 1, gate === 'boss' ? null : gate, remix);
    await this.hooks.curtain(false);
  }

  private wait(seconds: number) {
    return new Promise<void>((resolve) => this.after(seconds, resolve));
  }

  playerFell() {
    this.phase = 'over';
    const { player } = this;
    this.audio.ui('over');
    this.audio.setMuffled(true);
    this.slowMotion(1.6, 0.22);
    this.stage.shake(0.9);
    this.stage.distort(player.x, 1, player.z, 0.05);
    this.fx.burst({ x: player.x, y: 1, z: player.z, count: 50, color: [player.hero.color, 0xffffff], speed: 9, up: 4, size: 0.34, life: 1.4, shape: Shape.star });
    this.fx.shatter(player.x, 1, player.z, [player.hero.color, player.hero.accent], 22, 8);
    this.recordBest(this.stageNumber - 1);
    this.after(1.1, () => this.hooks.ended(this, false));
  }

  update(realDt: number) {
    if (this.paused || this.phase === 'title') { this.audioBeat(); return; }
    this.input.poll(realDt);
    const halted = this.phase === 'choice';
    let scale = 1;
    if (this.frozen > 0) { this.frozen -= realDt; scale = 0.03; }
    else if (this.slow > 0) { this.slow -= realDt; scale = this.slowPower; }
    this.stage.drain = damp(this.stage.drain, this.phase === 'over' ? 0.8 : 0, 3, realDt);
    let left = Math.min(realDt, 0.05) * scale;
    const simulated = left;
    const steps = Math.max(1, Math.ceil(left * 60 - 0.05));
    left /= steps;
    for (let i = 0; i < steps && !halted; i++) {
      if (i) { this.fx.restart(); this.world.restart(); }
      this.step(left);
    }
    this.world.update(simulated, this.time);
    this.fx.update(Math.max(simulated, Math.min(realDt, 0.05) * 0.12), simulated);
    this.audioBeat();
    this.follow(realDt);
  }

  private audioBeat() {
    shared.uBeat.value = this.audio.beat;
  }

  private step(dt: number) {
    this.time += dt;
    if (this.phase === 'fight') this.runLog.seconds += dt;
    if (this.timers.length) {
      const due = this.timers.filter((timer) => timer.at <= this.time);
      if (due.length) {
        this.timers = this.timers.filter((timer) => timer.at > this.time);
        due.sort((a, b) => a.at - b.at).forEach((timer) => timer.run());
      }
    }
    for (const process of [...this.processes]) {
      process.age += dt;
      process.update(Math.min(1, process.age / process.span), dt);
    }
    const finished = this.processes.filter((process) => process.age >= process.span);
    if (finished.length) {
      this.processes = this.processes.filter((process) => process.age < process.span);
      finished.forEach((process) => process.done?.());
    }
    this.updateLights(dt);
    this.delve.update(dt);
    this.guests.update(dt);
    shared.uLantern.value.set(this.player.x, this.player.z, this.dungeon === 'manor' ? 5.2 : 6.6);
    this.player.update(dt);
    for (const foe of [...this.foes]) foe.update(dt);
    this.separate(dt);
    for (let i = this.foes.length - 1; i >= 0; i--) if (this.foes[i].gone) { this.foes[i].dispose(); this.foes.splice(i, 1); }
    if (this.hazards.length) {
      const ready = this.hazards.filter((hazard) => (hazard.age += dt) >= hazard.span);
      if (ready.length) {
        this.hazards = this.hazards.filter((hazard) => hazard.age < hazard.span);
        ready.forEach((hazard) => hazard.fire());
      }
    }
    this.moveShots(dt);
    this.movePickups(dt);
    if (this.phase === 'fight') {
      this.pieces.update(dt);
      this.waveTimer -= dt;
      const standing = this.foes.filter((foe) => foe.alive).length + this.arrivals;
      if (this.waveTimer <= 0) {
        if (this.waves.length && standing <= 1 + Math.floor(this.stageNumber / 5) + Math.floor(this.rules.pack / 2)) this.nextWave();
        else if (!this.waves.length && standing === 0) void this.clearStage();
      }
    } else if (this.phase === 'portals') {
      const portal = this.world.portals.find((candidate) => candidate.age > 0.6 && Math.hypot(candidate.x - this.player.x, candidate.z - this.player.z) < 1.25);
      if (portal) void this.travel(portal);
    }
  }

  private lastRemark = -20;

  remark(kind: 'spree' | 'dodge' | 'low' | 'elite' | 'light' | 'cleared') {
    if (this.time - this.lastRemark < (kind === 'low' ? 3 : 7)) return;
    this.lastRemark = this.time;
    this.announce(pick(copy.captions[kind]));
  }

  announce(text: string, big = false) { this.hooks.caption(text, big); }

  dropCrystal(x: number, z: number) { this.dropPickup(x, 0.8, z, false); }

  toss(x: number, y: number, z: number) {
    for (let i = 0; i < 3; i++) this.pickups.push({ x, y, z, vx: rand(-4, 4), vy: rand(3, 6), vz: rand(5, 9), age: 0, heart: i === 0 });
  }

  heartDrop(x: number, z: number) { this.dropPickup(x, 5, z, true); }

  private updateLights(dt: number) {
    const { player, fx, world } = this;
    this.cheered = false;
    for (const stick of world.sticks) {
      const before = stick.lit;
      stick.update(dt, this.time);
      if (stick.ready && this.phase === 'fight' && player.alive && Math.hypot(player.x - stick.x, player.z - stick.z) < 1.9) {
        stick.light();
        this.remark('light');
        this.audio.ui('light');
        this.audio.cheer(0.5);
        fx.seal(stick.x, stick.z, LIGHT_REACH, LIGHT_SPAN, 0xf7a8b4);
        fx.shockwave(stick.x, stick.z, LIGHT_REACH, 0xffffff, 0.5);
        fx.burst({ x: stick.x, y: 2.3, z: stick.z, count: 26, color: [0xf7cac9, 0x92a8d1, 0xffffff], speed: 7, up: 3, size: 0.32, life: 0.8, shape: Shape.gem });
      }
      if (stick.lit > 0) {
        const glow = Math.min(1, stick.lit);
        fx.glow(stick.x, 2.35, stick.z, 3.2, 0xf7a8b4, 0.5 * glow);
        fx.holdLight(stick.x, 1.2, stick.z, LIGHT_REACH, 0xf7b4bc, 0.75 * glow);
        if (Math.random() < dt * 14) fx.burst({ x: stick.x + rand(-3, 3), y: 0.2, z: stick.z + rand(-3, 3), count: 1, color: [0xf7cac9, 0x92a8d1], speed: 0.3, up: 2.4, size: 0.2, life: 1, shape: Shape.gem });
      } else if (before > 0) fx.shockwave(stick.x, stick.z, 2, 0x92a8d1, 0.4);
      else if (stick.ready && this.phase === 'fight') fx.glow(stick.x, 2.35, stick.z, 1.5 + Math.sin(this.time * 4) * 0.2, 0xffffff, 0.28);
      if (stick.reaches(player.x, player.z)) this.cheered = true;
    }
    world.cheer(this.phase === 'fight' ? player.gauge / 100 : 1, this.hero.color, dt);
  }

  private separate(dt: number) {
    const { foes, player } = this;
    const firm = 1 - Math.exp(-30 * dt);
    const soft = 1 - Math.exp(-42 * dt);
    for (let i = 0; i < foes.length; i++) {
      const a = foes[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < foes.length; j++) {
        const b = foes[j];
        if (!b.alive) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const gap = a.radius + b.radius;
        const distance = Math.hypot(dx, dz) || 0.01;
        if (distance >= gap) continue;
        const push = (gap - distance) * firm;
        const share = b.spec.weight / (a.spec.weight + b.spec.weight);
        a.x -= (dx / distance) * push * share; a.z -= (dz / distance) * push * share;
        b.x += (dx / distance) * push * (1 - share); b.z += (dz / distance) * push * (1 - share);
      }
      if (player.airborne > 0 || player.dashing > 0 || a.phase === 'spawn') continue;
      const dx = player.x - a.x;
      const dz = player.z - a.z;
      const distance = Math.hypot(dx, dz) || 0.01;
      const gap = a.radius + 0.4;
      if (distance < gap) { player.x += (dx / distance) * (gap - distance) * soft; player.z += (dz / distance) * (gap - distance) * soft; }
    }
  }

  private moveShots(dt: number) {
    const { player, fx } = this;
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const shot = this.shots[i];
      shot.life -= dt;
      shot.age += dt;
      if (shot.homing) {
        const foe = this.nearestFoe(shot.x, shot.z, 9, shot.seen);
        if (foe) {
          shot.angle += clamp(angleDelta(shot.angle, Math.atan2(foe.z - shot.z, foe.x - shot.x)), -shot.homing * dt, shot.homing * dt);
          shot.vx = Math.cos(shot.angle) * shot.speed;
          shot.vz = Math.sin(shot.angle) * shot.speed;
        }
      }
      shot.x += shot.vx * dt;
      shot.z += shot.vz * dt;
      if (shot.life > 0 && !shot.hostile && shot.source !== 'proc' && this.delve.touch((spot) => Math.hypot(spot.x - shot.x, spot.z - shot.z) < spot.radius + shot.radius, shot.angle) && shot.pierce-- <= 0) shot.life = 0;
      if (shot.life > 0 && this.world.blocked(shot.x, shot.z)) {
        shot.life = 0;
        fx.burst({ x: shot.x, y: 0.9, z: shot.z, count: 5, color: [shot.color, 0xffffff], speed: 4, size: 0.22, life: 0.3, shape: Shape.star });
      }
      if (shot.life <= 0) {
        this.shots[i] = this.shots[this.shots.length - 1];
        this.shots.pop();
        continue;
      }
      if (shot.hostile) {
        const pulse = 1 + Math.sin(shot.age * 20) * 0.1;
        fx.glow(shot.x, 0.9, shot.z, 1.75 * pulse, 0x2a0f2c, 0.7);
        fx.glow(shot.x, 0.9, shot.z, 1.25 * pulse, 0xff3d73, 0.95);
        fx.glow(shot.x, 0.9, shot.z, 0.62 * pulse, 0xffd8e4, 1);
        fx.glow(shot.x, 0.9, shot.z, 0.86 * pulse, 0xff3d73, 0.9, Shape.ring);
        this.world.shadow(shot.x, shot.z, 0.34);
        if (Math.hypot(shot.x - player.x, shot.z - player.z) < shot.radius + 0.36 && player.dashing <= 0 && player.airborne <= 0) {
          player.hurt(shot.damage, shot.angle);
          shot.life = 0;
        }
        continue;
      }
      const size = shot.radius * 2.5;
      const upright = shot.shape === Shape.note ? Math.sin(shot.age * 16) * 0.3 : -shot.angle;
      fx.glow(shot.x, 0.95, shot.z, size * 1.8, shot.glow, 0.55);
      fx.glow(shot.x, 0.95, shot.z, size * 1.25, shot.color, 1, shot.shape, upright);
      if (Math.random() < dt * 75) fx.burst({ x: shot.x, y: 0.95, z: shot.z, count: 1, color: [shot.color, shot.glow], speed: 0.7, size: size * 0.5, life: 0.34, shape: shot.trail });
      for (const foe of this.foes) {
        if (!foe.alive || shot.seen.has(foe) || Math.hypot(foe.x - shot.x, foe.z - shot.z) > foe.radius + shot.radius) continue;
        shot.seen.add(foe);
        this.damageFoe(foe, shot.damage, { source: shot.source, color: shot.color, force: shot.force, heavy: shot.heavy, angle: shot.angle, remote: true });
        if (shot.pierce-- <= 0) { shot.life = 0; break; }
      }
    }
  }

  private movePickups(dt: number) {
    const { player, fx } = this;
    this.chainTimer -= dt;
    if (this.chainTimer <= 0) this.chainPickup = 0;
    let drawn = 0;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const item = this.pickups[i];
      item.age += dt;
      const dx = player.x - item.x;
      const dz = player.z - item.z;
      const distance = Math.hypot(dx, dz) || 0.01;
      const wanted = !item.heart || player.hp < player.maxHp;
      const magnet = item.age > 0.55 && player.alive && wanted && (this.phase !== 'fight' || distance < 4.4);
      if (magnet) {
        const pull = 14 + item.age * 9;
        item.vx = damp(item.vx, (dx / distance) * pull, 9, dt);
        item.vz = damp(item.vz, (dz / distance) * pull, 9, dt);
        item.y = damp(item.y, 0.9, 8, dt);
      } else {
        item.vy -= 22 * dt;
        item.y += item.vy * dt;
        if (item.y < 0.35) { item.y = 0.35; item.vy *= -0.45; item.vx *= 0.7; item.vz *= 0.7; }
      }
      item.x += item.vx * dt;
      item.z += item.vz * dt;
      this.world.confine(item, 0.2);
      if (magnet && distance < 0.85) {
        this.pickups.splice(i, 1);
        if (item.heart) player.heal(player.maxHp * 0.12 * this.rules.heal);
        else { this.crystals++; player.addGauge(0.25); }
        this.chainTimer = 0.6;
        this.audio.pickup(this.chainPickup++);
        fx.burst({ x: item.x, y: 1, z: item.z, count: 3, color: item.heart ? 0xff7fa0 : [0xc8dcff, 0xffd8ec], speed: 3, size: 0.28, life: 0.3, shape: Shape.star });
        continue;
      }
      this.world.shadow(item.x, item.z, 0.28);
      const bob = Math.sin(item.age * 4 + i) * 0.07;
      if (item.heart) {
        fx.glow(item.x, item.y + bob + 0.1, item.z, 0.8, 0xff4f7e, 1, Shape.heart, Math.sin(item.age * 2) * 0.2);
        fx.glow(item.x, item.y + bob + 0.1, item.z, 1.4, 0xff5f88, 0.6);
      } else if (drawn < 160) {
        this.dummy.position.set(item.x, item.y + bob, item.z);
        this.dummy.rotation.set(0, item.age * 3 + i, 0);
        this.dummy.scale.set(1, 1.35, 1);
        this.dummy.updateMatrix();
        this.gems.setMatrixAt(drawn++, this.dummy.matrix);
        fx.glow(item.x, item.y + bob, item.z, 0.72, 0xbfd4ff, 0.32);
      }
    }
    upload(this.gems, drawn);
  }

  private follow(dt: number) {
    const { stage, player, world } = this;
    let x = player.x;
    let z = player.z;
    if (this.boss?.alive) { x = x * 0.68 + this.boss.x * 0.32; z = z * 0.6 + (this.boss.z - 2.4) * 0.4; }
    else if (this.input.device === 'mouse' && this.controllable) { x += Math.cos(player.aim) * 0.9; z += Math.sin(player.aim) * 0.7; }
    this.gaze.left -= dt;
    if (this.gaze.left > 0) x = x * 0.55 + this.gaze.x * 0.45;
    const lead = world.portals.length ? 3.6 : 0;
    const nearest = world.portals.length || this.boss?.alive ? 3 : 5;
    const roomX = Math.max(0, world.halfX - 7 * stage.camera.aspect * 0.8);
    stage.focus.x = damp(stage.focus.x, clamp(x, -roomX, roomX), 6, dt);
    stage.focus.z = damp(stage.focus.z, clamp(z - lead, -world.halfZ + nearest, world.halfZ - 3.4), 6, dt);
    stage.focus.y = damp(stage.focus.y, 0.8, 6, dt);
    const zoom = this.phase === 'over' ? 0.62 : this.phase === 'victory' ? 0.6 : this.boss?.alive ? 1.2 + clamp((Math.hypot(player.x - this.boss.x, player.z - this.boss.z) - 8) / 8, 0, 1) * 0.28 : player.giant > 0 ? 1.12 : world.portals.length ? 1.08 : this.phase === 'cleared' ? 0.9 : this.phase === 'travel' ? 0.86 : 1;
    stage.zoom = damp(stage.zoom, zoom, 2.6, dt);
    stage.pitch = damp(stage.pitch, this.phase === 'victory' ? 0.42 : 0.86, 3, dt);
    stage.distance = damp(stage.distance, 21, 3, dt);
  }
}
