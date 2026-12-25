import type { Game } from './game';
import { Shape } from './fx';
import { cloudBank } from './landmarks';
import { pick, rand, TAU } from './math';
import { loadPlush, PlushFigure } from './plush';
import { ActorMaterial } from './shading';
import * as THREE from 'three';

interface Mission { text: string; span: number; goal: number; fail?: 'dash' | 'hurt'; count?: 'kill' | 'dash' | 'skill' }
const MISSIONS: Mission[] = [
  { text: 'No dashing for 12 seconds', span: 12, goal: 0, fail: 'dash' },
  { text: 'Don\'t get hit for 12 seconds', span: 12, goal: 0, fail: 'hurt' },
  { text: 'Clear 4 monsters in 12 seconds', span: 12, goal: 4, count: 'kill' },
  { text: 'Dash 6 times in 12 seconds', span: 12, goal: 6, count: 'dash' },
  { text: 'Use your skill twice', span: 16, goal: 2, count: 'skill' },
];

export class Guests {
  mission: { text: string; left: number; note: string } | null = null;
  private task: Mission | null = null;
  private done = 0;
  private clock = 0;
  private plan: 'visit' | 'mission' | null = null;
  private at = 0;
  private friend: PlushFigure | null = null;
  private cloud = new THREE.Mesh(cloudBank(), new ActorMaterial());
  private ride: { age: number; way: number; thrown: number; hop: number } | null = null;

  constructor(private game: Game) {
    void loadPlush('bongbongee').then((art) => { this.friend = new PlushFigure(art); this.friend.root.scale.setScalar(1.1); });
  }

  reset(quiet: boolean) {
    this.stop();
    this.clock = 0;
    this.at = rand(5, 9);
    const roll = Math.random();
    this.plan = quiet ? null : roll < 0.18 ? 'visit' : roll < 0.4 ? 'mission' : null;
  }

  stop() {
    this.mission = this.task = this.ride = this.plan = null;
    this.friend?.root.removeFromParent();
    this.cloud.removeFromParent();
  }

  saw(kind: 'kill' | 'dash' | 'skill' | 'hurt') {
    const { task, game } = this;
    if (!task || !this.mission) return;
    if (task.fail === kind) { this.finish(false); return; }
    if (task.count !== kind) return;
    this.done++;
    this.mission.note = `${this.done} / ${task.goal}`;
    if (this.done >= task.goal) this.finish(true);
    else game.audio.ui('move');
  }

  private finish(won: boolean) {
    const { game } = this;
    const { player, fx } = game;
    this.mission = this.task = null;
    game.announce(won ? 'Mission complete!' : 'Mission failed');
    if (!won) { game.audio.ui('deny'); return; }
    game.audio.chant();
    game.audio.cheer(1);
    fx.shockwave(player.x, player.z, 4, 0xffe14d, 0.5);
    fx.burst({ x: player.x, y: 1.4, z: player.z, count: 36, color: [0xffe14d, 0xff8fae, 0x8fb4ff], speed: 6, up: 9, gravity: 12, drag: 1.2, size: 0.28, life: 1.3, shape: Shape.petal });
    for (let i = 0; i < 10; i++) game.dropCrystal(player.x + rand(-1, 1), player.z + rand(-1, 1));
    game.heartDrop(player.x + 1, player.z);
  }

  begin(plan: 'visit' | 'mission') {
    const { game } = this;
    this.plan = null;
    if (plan === 'mission') {
      this.task = pick(MISSIONS);
      this.done = 0;
      this.mission = { text: this.task.text, left: this.task.span, note: this.task.goal ? `0 / ${this.task.goal}` : '' };
      game.audio.ui('light');
      return;
    }
    if (!this.friend || game.hero.id === 'bongbongee') return;
    this.ride = { age: 0, way: pick([-1, 1]), thrown: 0, hop: 0 };
    game.stage.scene.add(this.friend.root, this.cloud);
    this.friend.setPose('happy');
    game.announce('BONGBONGEE brought snacks!');
    game.audio.cheer(0.7);
  }

  update(dt: number) {
    const { game } = this;
    if (this.ride) this.float(dt);
    if (game.phase !== 'fight') { this.mission = this.task = null; return; }
    this.clock += dt;
    if (this.plan && this.clock > this.at) this.begin(this.plan);
    if (!this.mission || !this.task) return;
    this.mission.left -= dt;
    if (this.mission.left <= 0) this.finish(!!this.task.fail);
  }

  private float(dt: number) {
    const { game, ride, friend } = this;
    if (!ride || !friend) return;
    const { halfX, halfZ } = game.world;
    ride.age += dt;
    const t = ride.age / 5.5;
    ride.hop = Math.max(0, ride.hop - dt * 2.6);
    const x = ride.way * (-1 + (t + Math.sin(t * TAU) * 0.135) * 2) * (halfX + 4);
    const z = -halfZ * 0.45;
    const y = 2.2 + Math.sin(game.time * 3) * 0.25;
    this.cloud.position.set(x, y - 0.75, z);
    this.cloud.scale.setScalar(0.62);
    friend.root.position.set(x, y + Math.sin(ride.hop * Math.PI) * 0.6, z + 0.25);
    friend.root.scale.x = 1.1 * (ride.thrown % 2 ? -1 : 1);
    friend.root.rotation.set(-0.35, 0, Math.sin(game.time * 6) * 0.1);
    game.world.shadow(x, z, 1.6, 1);
    if (Math.random() < dt * 20) game.fx.burst({ x, y: y - 0.6, z, count: 1, color: [0xf7cac9, 0x92a8f0, 0xffffff], speed: 0.8, up: 0.6, size: 0.3, life: 0.9, shape: Shape.heart });
    if (ride.thrown < 3 && t > 0.3 + ride.thrown * 0.2) {
      ride.thrown++;
      ride.hop = 1;
      game.audio.ui('pick');
      game.toss(x, y, z);
    }
    if (t >= 1) { this.ride = null; friend.root.removeFromParent(); this.cloud.removeFromParent(); }
  }
}
