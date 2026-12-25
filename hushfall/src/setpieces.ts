import { eraOf } from './eras';
import { Shape } from './fx';
import type { Game } from './game';
import { pick, rand, TAU } from './math';

type Piece = (g: Game, beat: number) => void;

const hit = (g: Game, x: number, z: number, radius: number, damage: number, color: number, force = 9, extra = {}) =>
  g.strikeArea(x, z, radius, damage * (1 + g.stageNumber * 0.06), { source: 'proc', color, force, heavy: 1, ...extra });
const sting = (g: Game, base: number) => base * (1 + g.stageNumber * 0.03) * g.rules.hurt;
const spot = (g: Game, inset = 2.4): [number, number] => [rand(-g.world.halfX + inset, g.world.halfX - inset), rand(-g.world.halfZ + inset, g.world.halfZ - inset)];
const nearFoe = (g: Game): [number, number] => {
  const foes = g.foes.filter((foe) => foe.alive);
  return foes.length ? (({ x, z }) => [x + rand(-0.6, 0.6), z + rand(-0.6, 0.6)] as [number, number])(pick(foes)) : spot(g);
};

const both = (g: Game, x: number, z: number, radius: number, delay: number, color: number, damage = 10, foeDamage = 22) => {
  g.danger(x, z, radius, delay, sting(g, damage), color, null);
  g.after(delay * g.rules.windup, () => hit(g, x, z, radius, foeDamage, color));
};
const lane = (g: Game, x: number, z: number, angle: number, length: number, half: number, delay: number, color: number, damage = 10, foeDamage = 24) => {
  g.dangerLine(x, z, angle, length, half, delay, sting(g, damage), color, null);
  g.after(delay * g.rules.windup, () => g.strikeLine(x, z, angle, length, half, foeDamage * (1 + g.stageNumber * 0.06), { source: 'proc', color, force: 11, heavy: 1 }));
};

const diamonds: Piece = (g, beat) => {
  for (let i = 0; i < 5; i++) g.after(i * beat * 0.5, () => {
    const [x, z] = nearFoe(g);
    g.fx.seal(x, z, 1.7, 0.7, 0x92a8d1);
    g.process(0.7, (t) => { g.fx.glow(x, 9 * (1 - t) + 0.6, z, 1.5, 0xdce6ff, 0.95, Shape.gem, t * 3); });
    g.after(0.7, () => { hit(g, x, z, 1.8, 20, 0xb8c8ff); g.fx.shatter(x, 0.5, z, [0xffffff, 0xf7cac9, 0x92a8d1], 16, 8, 0.2); g.fx.shockwave(x, z, 2.4, 0xf7cac9); g.dropCrystal(x, z); });
  });
};

const shout: Piece = (g, beat) => {
  g.fx.seal(0, 0, 3, beat * 3, 0xffd05c);
  for (let i = 0; i < 3; i++) g.after(beat * (i + 1), () => {
    g.audio.chant();
    g.fx.shockwave(0, 0, 9 + i * 4, i === 1 ? 0xf79aa8 : 0xffd05c, 0.6);
    g.fx.ripple(0, 0, 1.1, 0xffe08a);
    for (let k = 0; k < 26; k++) g.fx.burst({ x: Math.cos((k / 26) * TAU) * 2, y: 0.8, z: Math.sin((k / 26) * TAU) * 2, count: 1, color: [0xffe08a, 0xffffff], speed: 17, angle: (k / 26) * TAU, spread: 0.1, size: 0.6, life: 0.7, shape: Shape.note });
    hit(g, 0, 0, 24, 9, 0xffd05c, 15, { stun: i === 2 ? 1.2 : 0 });
  });
};

const confetti: Piece = (g, beat) => {
  for (let i = 0; i < 4; i++) {
    const [x, z] = nearFoe(g);
    g.after(i * beat * 0.5, () => {
      both(g, x, z, 2.1, beat * 2, 0xff7f98, 9, 30);
      g.after(beat * 2 * g.rules.windup, () => g.fx.burst({ x, y: 0.4, z, count: 42, color: [0xff8fa6, 0xffd873, 0x7fb0f4, 0xffffff], speed: 7, up: 13, gravity: 14, drag: 1.4, size: 0.3, life: 1.6, shape: Shape.petal }));
    });
  }
};

const twice: Piece = (g, beat) => {
  for (let i = 0; i < 3; i++) {
    const [x, z] = i ? spot(g) : [g.player.x, g.player.z];
    both(g, x, z, 2.7, beat * 2, 0xf0b23c, 10, 20);
    g.after(beat * 2, () => { if (g.phase === 'fight') both(g, x, z, 3.5, beat, 0x46c98a, 10, 26); });
  }
};

const tide: Piece = (g, beat) => {
  const { halfX, halfZ } = g.world;
  const mark = `tide${g.serial()}`;
  g.fx.warnLine(-halfX, -halfZ + 1, 0, halfX * 2, 1, beat * 2, 0x59b6f0);
  g.after(beat * 2, () => g.process(2.1, (t, dt) => {
    const z = -halfZ + t * halfZ * 2;
    for (let i = 0; i < 5; i++) { const x = rand(-halfX, halfX); g.fx.glow(x, 0.7, z, 1.8, i % 2 ? 0xffffff : 0x7fc8ff, 0.5); }
    for (let x = -halfX + 0.6; x < halfX; x += 1.3) g.fx.glow(x, 0.45 + Math.sin(x * 1.7 + t * 20) * 0.2, z, 1.9, 0x8fd4ff, 0.6);
    if (Math.random() < 0.6) g.fx.burst({ x: rand(-halfX, halfX), y: 0.6, z, count: 2, color: [0xffffff, 0x9fd8ff], speed: 4, up: 4, gravity: 10, size: 0.3, life: 0.5 });
    if (Math.abs(g.player.z - z) < 1.1 && g.player.dashing <= 0) g.player.vz += 46 * dt;
    g.strikeLine(-halfX, z, 0, halfX * 2, 0.9, 14, { source: 'proc', color: 0x9fd8ff, force: 13, angle: Math.PI / 2, once: mark, chill: 2.5 });
  }));
};

const clap: Piece = (g, beat) => {
  const { halfX, halfZ } = g.world;
  for (let i = 0; i < 3; i++) g.after(i * beat * 2, () => {
    const x = rand(-halfX * 0.55, halfX * 0.55);
    lane(g, x, -halfZ, Math.PI / 2, halfZ * 2, 1.25, beat * 2, 0xffd050, 10, 26);
    g.process(beat * 2 * g.rules.windup, (t) => { for (const side of [-1, 1]) for (let k = 0; k < 4; k++) g.fx.glow(x + side * (1 - t * t) * 7, 1, -halfZ + ((k + 0.5) / 4) * halfZ * 2, 1.5, 0xffe2a0, 0.6 * t, Shape.star); });
    g.after(beat * 2 * g.rules.windup, () => g.audio.clapNow());
  });
};

const beachballs: Piece = (g, beat) => {
  const { halfX, halfZ } = g.world;
  for (let i = 0; i < 3; i++) g.after(i * beat, () => {
    const side = pick([-1, 1]);
    const z = rand(-halfZ + 2, halfZ - 2);
    g.fx.warnLine(side * -halfX, z, side > 0 ? 0 : Math.PI, halfX * 2, 0.9, beat * 2, 0xff9fae);
    const mark = `ball${g.serial()}`;
    g.after(beat * 2, () => g.process(1.7, (t, dt) => {
      const x = side * (-halfX + t * halfX * 2);
      const y = 0.9 + Math.abs(Math.sin(t * 14)) * 0.8;
      [0xff5f7c, 0xffd45c, 0x2fa8d0].forEach((color, k) => g.fx.glow(x + Math.cos(t * 16 + k * 2.1) * 0.42, y + Math.sin(t * 16 + k * 2.1) * 0.42, z, 1.5, color, 0.95));
      g.fx.glow(x, 0.15, z, 2.2, 0xff9fae, 0.3);
      g.strikeLine(x - side * 0.4, z, side > 0 ? 0 : Math.PI, 0.8, 0.95, 30, { source: 'proc', color: 0xff9fae, force: 18, heavy: 1.2, once: mark });
      if (Math.hypot(g.player.x - x, g.player.z - z) < 1.15) { g.player.vx += side * 60 * dt; g.player.hurt(sting(g, 7), side > 0 ? 0 : Math.PI); }
    }));
  });
};

const porch: Piece = (g, beat) => {
  const [x, z] = spot(g, 4);
  const span = beat * 14;
  g.fx.seal(x, z, 2.8, span, 0xffd08a);
  g.audio.ui('light');
  g.process(span, (_, dt) => {
    g.fx.holdLight(x, 1.4, z, 5, 0xffc878, 0.8);
    g.fx.glow(x, 0.3, z, 4.8, 0xffd08a, 0.22);
    if (Math.hypot(g.player.x - x, g.player.z - z) < 2.8) { g.player.heal(3.2 * g.rules.heal * dt, true); if (Math.random() < dt * 8) g.fx.burst({ x: g.player.x, y: 0.4, z: g.player.z, count: 1, color: 0xffd08a, speed: 0.6, up: 3, size: 0.3, life: 0.8, shape: Shape.heart }); }
  });
};

const thorns: Piece = (g, beat) => {
  const { x, z } = g.player;
  const gap = rand(0, TAU);
  for (let wave = 0; wave < 2; wave++) for (let i = 0; i < 9; i++) {
    const angle = gap + 0.75 + (i / 8) * (TAU - 1.5);
    const reach = 4.6 - wave * 2;
    const px = x + Math.cos(angle) * reach;
    const pz = z + Math.sin(angle) * reach;
    if (wave && i % 2) continue;
    if (!g.world.blocked(px, pz)) g.after(wave * beat * 1.5, () => both(g, px, pz, 1.35, beat * 2, 0xc83e64, 9, 24));
  }
};

const leftRight: Piece = (g, beat) => {
  const { halfX, halfZ } = g.world;
  const order = Math.random() < 0.5 ? [-1, 1, -1] : [1, -1, 1];
  order.forEach((side, i) => g.after(i * beat * 4, () => {
    if (g.phase !== 'fight') return;
    g.announce(side < 0 ? 'Go right →' : '← Go left');
    lane(g, side * halfX * 0.5, -halfZ, Math.PI / 2, halfZ * 2, halfX * 0.48, beat * 3, 0xffd45c, 10, 26);
    g.process(beat * 3, (t) => { for (let k = 0; k < 5; k++) g.fx.glow(-side * (2 + k * 2 + (t * 6) % 2), 0.4, 0, 1.4, 0xffffff, 0.6, Shape.star, t * 4); });
  }));
};

const lineDrive: Piece = (g, beat) => {
  const { halfX, halfZ } = g.world;
  for (let i = 0; i < 5; i++) g.after(i * beat, () => {
    const side = i % 2 ? 1 : -1;
    const z = i === 2 ? g.player.z : rand(-halfZ + 1.5, halfZ - 1.5);
    const facing = side < 0 ? 0 : Math.PI;
    lane(g, side * halfX, z, facing, halfX * 2, 0.62, beat * 3, 0xffffff, 10, 34);
    g.after(beat * 3 * g.rules.windup, () => { g.audio.crack(); g.process(0.22, (t) => { g.fx.glow(side * halfX * (1 - t * 2), 1, z, 1.1, 0xffffff, 1); g.fx.glow(side * halfX * (1 - t * 2), 1, z, 1.8, 0xff8f7c, 0.6); }); });
  });
};

const hearts: Piece = (g, beat) => {
  for (let i = 0; i < 3; i++) { const [x, z] = spot(g); g.after(i * beat, () => { g.fx.seal(x, z, 1, 1.1, 0xff8fb8); g.heartDrop(x, z); }); }
  g.after(beat * 2, () => { const [x, z] = nearFoe(g); g.fx.shockwave(x, z, 4, 0xff8fb8, 0.6); hit(g, x, z, 3.6, 18, 0xff8fb8, 7, { stun: 1.5 }); });
};

const strings: Piece = (g, beat) => {
  const { halfX, halfZ } = g.world;
  const flip = pick([-1, 1]);
  for (let i = 0; i < 6; i++) g.after(i * beat * 0.5, () => lane(g, -halfX, -halfZ + ((i + 0.5) / 6) * halfZ * 2 - flip * 1.6, flip * 0.12, halfX * 2.05, 0.55, beat * 2.5, i % 2 ? 0xffc05c : 0xff6f80, 9, 26));
  g.after(beat * 2.5, () => g.audio.strum());
};

const footsteps: Piece = (g, beat) => {
  for (let i = 0; i < 9; i++) g.after(i * beat * 0.5, () => {
    if (g.phase !== 'fight') return;
    const { x, z } = g.player;
    both(g, x, z, 1.35, beat * 1.6, 0xff7a30, 8, 24);
    g.after(beat * 1.6 * g.rules.windup, () => g.fx.burst({ x, y: 0.3, z, count: 16, color: [0xffe07a, 0xff7a2a, 0xff4a20], speed: 3, up: 10, size: 0.7, life: 0.55 }));
  });
};

const staff: Piece = (g, beat) => {
  const aim = nearFoe(g);
  const angle = rand(-0.5, 0.5);
  [0, Math.PI / 2].forEach((turn, i) => g.after(i * beat * 2, () => {
    const a = angle + turn;
    const x = aim[0] - Math.cos(a) * 15;
    const z = aim[1] - Math.sin(a) * 15;
    lane(g, x, z, a, 30, 1.15, beat * 3, 0xffd05c, 14, 44);
    g.after(beat * 3 * g.rules.windup, () => { g.fx.beam(x, z, a, 30, 0.7, 0.5, 0xe04c50, 1.2); g.stage.shake(0.6); g.audio.boom(1); g.fx.burst({ x: aim[0], y: 0.5, z: aim[1], count: 26, color: [0xffffff, 0xffe8b0], speed: 11, up: 2, size: 1.4, life: 0.7, shape: Shape.smoke, alpha: 0.8 }); });
  }));
};

const rings: Piece = (g, beat) => {
  for (let i = 0; i < 4; i++) g.after(i * beat, () => {
    g.fx.shockwave(0, 0, 16, [0xffeaa0, 0x7ee0c8, 0xff9fd0, 0xffffff][i], 0.9);
    g.fx.ripple(0, 0, 1.2, 0xffeaa0);
    g.audio.cheer(0.4);
    for (let k = 0; k < 16; k++) g.fx.burst({ x: 0, y: 0.8, z: 0, count: 1, color: [0xffeaa0, 0xff9fd0, 0x9fe8d8], speed: 15, angle: ((k + i * 0.5) / 16) * TAU, spread: 0.05, drag: 1, size: 0.65, life: 1, shape: Shape.note });
    hit(g, 0, 0, 20, 10, 0xffeaa0, 6);
    g.player.addGauge(5);
  });
};

const SOLO: Piece[] = [diamonds, shout, confetti, twice, tide, clap, beachballs, porch, thorns, leftRight, lineDrive, hearts, strings, footsteps, staff, rings];
const maestro: Piece = (g, beat) => pick([clap, twice, leftRight, lineDrive, strings, staff, hearts, diamonds])(g, beat);

export class SetPieces {
  private timer = 6;

  constructor(private game: Game) {}

  private gap = 13;

  private cues = 0;

  reset(boss: boolean, dungeon: boolean) {
    this.timer = dungeon ? 12 : boss ? 9 : 5.5;
    this.gap = dungeon ? 22 : 13;
    this.cues = 0;
  }

  update(dt: number) {
    const { game } = this;
    if ((this.timer -= dt) > 0 || !game.foes.some((foe) => foe.alive)) return;
    const pulse = game.audio.bar / 4;
    const beat = pulse < 0.42 ? pulse * 1.5 : pulse;
    this.timer = this.gap + rand(0, 3);
    if (this.cues++ < 2) game.announce(eraOf(game.stageNumber).cue, true);
    (SOLO[game.stageNumber - 1] ?? maestro)(game, beat);
  }
}
