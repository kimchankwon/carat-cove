import { Shape, type ShapeId } from './fx';
import type { Foe } from './foe';
import type { Game, StrikeOptions } from './game';
import { clamp, pick, rand, TAU } from './math';
import type { Player } from './player';

type Move = (game: Game, player: Player) => void;

const skillHit = (player: Player, extra: Partial<StrikeOptions> = {}): StrikeOptions => ({ source: 'skill', color: player.hero.color, force: 8, heavy: 1, ...extra });
const ultHit = (player: Player, extra: Partial<StrikeOptions> = {}): StrikeOptions => ({ source: 'ultimate', color: player.hero.color, force: 9, heavy: 1.2, ...extra });

function clampToRoom(game: Game, x: number, z: number) {
  const point = { x, z };
  game.world.confine(point, 0.6);
  return point;
}

function aimPoint(game: Game, player: Player, reach: number) {
  let distance = reach * 0.7;
  if (game.input.device === 'mouse') {
    const point = game.pointerOnGround();
    distance = Math.min(reach, Math.hypot(point.x - player.x, point.z - player.z));
  } else {
    const foe = game.nearestFoe(player.x, player.z, reach + 2);
    if (foe) distance = Math.min(reach, Math.hypot(foe.x - player.x, foe.z - player.z));
  }
  return clampToRoom(game, player.x + Math.cos(player.aim) * distance, player.z + Math.sin(player.aim) * distance);
}

function leap(game: Game, player: Player, target: { x: number; z: number }, span: number, height: number, land: () => void) {
  const from = { x: player.x, z: player.z };
  player.airborne = span;
  player.invulnerable = Math.max(player.invulnerable, span + 0.12);
  player.bounce(8);
  let stamp = 0;
  game.process(span, (t, dt) => {
    player.x = from.x + (target.x - from.x) * t;
    player.z = from.z + (target.z - from.z) * t;
    player.y = Math.sin(t * Math.PI) * height;
    player.airborne = 1;
    stamp -= dt;
    if (stamp <= 0) {
      stamp = 0.03;
      player.ghosts.stamp(player.figure, [1, 0.7, 0.8], 0.25);
      game.fx.burst({ x: player.x, y: player.y + 0.6, z: player.z, count: 2, color: [player.hero.color, player.hero.accent], speed: 1.4, size: 0.3, life: 0.5, shape: Shape.star });
    }
  }, () => {
    player.y = 0;
    player.airborne = 0;
    player.vx = player.vz = 0;
    player.bounce(-9);
    land();
  });
}

function crater(game: Game, player: Player, radius: number, damage: number, options: StrikeOptions) {
  const { x, z, hero } = player;
  game.fx.shockwave(x, z, radius * 1.15, hero.color, 0.5);
  game.fx.shockwave(x, z, radius * 0.7, 0xffffff, 0.35);
  game.fx.ripple(x, z, 1, hero.color);
  game.fx.shatter(x, 0.4, z, [hero.color, hero.accent], 16, 9);
  game.fx.burst({ x, y: 0.3, z, count: 16, color: 0xffffff, speed: 8, size: 0.8, life: 0.5, shape: Shape.smoke, alpha: 0.6 });
  game.fx.light(x, 1, z, radius * 2, hero.color, 1.4, 0.3);
  game.stage.shake(0.4);
  game.audio.boom(0.8);
  game.strikeArea(x, z, radius, damage, options);
}

function foxfire(game: Game, player: Player, count: number, damage: number, stagger: number, source: 'skill' | 'ultimate') {
  for (let i = 0; i < count; i++) game.after(i * stagger, () => {
    const angle = player.aim + Math.PI + ((i % 6) - 2.5) * 0.42 + rand(-0.1, 0.1) + (count > 6 ? i * 0.5 : 0);
    game.shoot({ x: player.x + Math.cos(angle) * 0.7, z: player.z + Math.sin(angle) * 0.7, angle, speed: 13, damage, radius: 0.42, life: 2, pierce: 0, homing: 7.5, color: i % 2 ? player.hero.accent : player.hero.color, glow: player.hero.color, shape: Shape.soft, source, force: 6, trail: Shape.star });
    if (i % 3 === 0) game.audio.element('bloom');
  });
}

function dropFruit(game: Game, player: Player, x: number, z: number, radius: number, damage: number, delay: number, size: number, source: 'skill' | 'ultimate', shape: ShapeId, lucky = false) {
  game.fx.seal(x, z, radius, delay + 0.1, player.hero.color);
  game.process(delay, (t) => {
    const y = (1 - t * t) * 11 + 0.4;
    game.fx.glow(x, y, z, size, player.hero.color, 1, shape, t * 9);
    game.fx.glow(x, y, z, size * 1.9, player.hero.accent, 0.45);
    if (Math.random() < 0.7) game.fx.burst({ x, y: y + 0.6, z, count: 1, color: player.hero.accent, speed: 0.6, up: 1, size: size * 0.5, life: 0.4 });
  }, () => {
    const roll = lucky ? pick([1, 1, 2, 2, 3, 4]) : 1;
    game.fx.shockwave(x, z, radius * 1.1, roll > 2 ? 0xffe14d : player.hero.color, 0.4);
    game.fx.shatter(x, 0.4, z, [player.hero.color, player.hero.accent], 6 + roll * 3, 7);
    game.fx.burst({ x, y: 0.5, z, count: 12, color: [player.hero.color, player.hero.accent], speed: 9, size: 0.3, life: 0.45, shape: Shape.spark });
    game.stage.shake(0.12 + roll * 0.04);
    game.audio.boom(0.3 + roll * 0.15);
    game.strikeArea(x, z, radius, damage * roll, { source, color: roll > 2 ? 0xffe14d : player.hero.color, force: 7, heavy: 0.6 + roll * 0.25 });
  });
}

function dashThrough(game: Game, player: Player, targets: Foe[], gap: number, damage: number, options: StrikeOptions, onHit?: (foe: Foe) => void, done?: () => void) {
  const span = targets.length * gap + 0.12;
  player.airborne = 1;
  player.busy = span;
  player.invulnerable = Math.max(player.invulnerable, span + 0.25);
  targets.forEach((foe, index) => game.after(index * gap + 0.04, () => {
    if (!foe.alive) return;
    const angle = Math.atan2(foe.z - player.z, foe.x - player.x);
    player.ghosts.stamp(player.figure, [0.9, 0.7, 1], 0.4);
    const point = clampToRoom(game, foe.x + Math.cos(angle) * (foe.radius + 0.8), foe.z + Math.sin(angle) * (foe.radius + 0.8));
    const length = Math.hypot(point.x - player.x, point.z - player.z);
    game.fx.beam(player.x, player.z, angle, length, 0.42, 0.26, player.hero.color);
    player.x = point.x;
    player.z = point.z;
    player.aim = angle;
    player.bounce(5);
    game.fx.slash(foe.x, foe.z, angle + rand(-0.6, 0.6), 2.3, index % 2 ? 3 : -3, player.hero.accent, 0.24, rand(-0.4, 0.4), 0.5, 1);
    game.audio.swing('swift', index % 4);
    game.damageFoe(foe, damage, { ...options, angle });
    onHit?.(foe);
  }));
  game.after(span, () => {
    player.airborne = 0;
    done?.();
  });
}

const nearby = (game: Game, player: Player, range: number, count: number) =>
  game.foes.filter((foe) => foe.alive && Math.hypot(foe.x - player.x, foe.z - player.z) < range)
    .sort((a, b) => Math.hypot(a.x - player.x, a.z - player.z) - Math.hypot(b.x - player.x, b.z - player.z)).slice(0, count);

const SKILLS: Record<string, Move> = {
  choitcherry: (game, player) => leap(game, player, aimPoint(game, player, 7), 0.42, 3, () => {
    crater(game, player, 3.3, 34, skillHit(player, { force: 14, heavy: 1.5 }));
    const { x, z } = player;
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * TAU;
      game.after(0.14 + i * 0.05, () => dropFruit(game, player, x + Math.cos(angle) * 3, z + Math.sin(angle) * 3, 1.6, 13, 0.28, 0.75, 'skill', Shape.soft));
    }
  }),
  jjongtoram: (game, player) => {
    for (const offset of [-0.2, 0, 0.2]) {
      const roll = pick([1, 1, 2, 2, 3, 4]);
      game.shoot({ x: player.x, z: player.z, angle: player.aim + offset, speed: 17, damage: 15 * roll, radius: 0.35 + roll * 0.09, life: 0.8, pierce: roll > 2 ? 3 : 0, homing: 3, color: roll === 4 ? 0xffe14d : roll === 3 ? 0xffa040 : player.hero.color, glow: player.hero.color, shape: Shape.gem, source: 'skill', force: 5 + roll * 2, heavy: 0.5 + roll * 0.3, trail: roll > 2 ? Shape.star : Shape.soft });
      if (roll > 1) game.fx.label(`x${roll}`, player.x + Math.cos(player.aim + offset * 3) * 1.6, 2.4, player.z + Math.sin(player.aim + offset * 3) * 1.6, roll === 4 ? 0xffe14d : 0xffffff, 0.4 + roll * 0.1);
    }
  },
  shuasumi: (game, player) => {
    player.heal(player.maxHp * 0.06);
    const { x, z, aim } = player;
    const seen = `wave${game.serial()}`;
    game.process(0.62, (t) => {
      const cx = x + Math.cos(aim) * t * 11;
      const cz = z + Math.sin(aim) * t * 11;
      for (let i = -4; i <= 4; i++) {
        const px = cx - Math.sin(aim) * i * 0.62;
        const pz = cz + Math.cos(aim) * i * 0.62;
        const lift = 0.7 + Math.cos(i * 0.35) * 0.9;
        game.fx.glow(px, lift * 0.6, pz, 1.5, player.hero.color, 0.6);
        if (Math.random() < 0.4) game.fx.burst({ x: px, y: lift, z: pz, count: 1, color: [0xffffff, player.hero.color], speed: 3, up: 3, gravity: 12, size: 0.26, life: 0.5, angle: aim, spread: 1 });
      }
      game.strikeLine(cx + Math.sin(aim) * 2.8, cz - Math.cos(aim) * 2.8, aim + Math.PI / 2, 5.6, 0.9, 30, skillHit(player, { force: 22, once: seen, angle: aim }));
    });
  },
  ocl: (game, player) => {
    const targets = nearby(game, player, 11, 3);
    if (!targets.length) { player.skillTimer = 0.4; return; }
    dashThrough(game, player, targets, 0.13, 27, skillHit(player), (foe) => {
      foe.stun = Math.max(foe.stun, 1.8);
      game.fx.seal(foe.x, foe.z, foe.radius * 2, 1.8, player.hero.color, foe);
    });
  },
  tamtam: (game, player) => {
    const { aim } = player;
    const seen = `pounce${game.serial()}`;
    player.invulnerable = Math.max(player.invulnerable, 0.45);
    player.airborne = 1;
    let stamp = 0;
    game.audio.dash();
    game.process(0.3, (_, dt) => {
      player.x += Math.cos(aim) * 27 * dt;
      player.z += Math.sin(aim) * 27 * dt;
      game.world.confine(player, 0.5);
      stamp -= dt;
      if (stamp <= 0) {
        stamp = 0.045;
        player.ghosts.stamp(player.figure, [1, 0.7, 0.2], 0.3);
        for (const offset of [-0.35, 0, 0.35]) game.fx.slash(player.x, player.z, aim + offset, 2.5, offset < 0 ? 2 : -2, player.hero.color, 0.26, offset, 0.62, 0.9 + offset * 0.4);
      }
      game.strikeArea(player.x, player.z, 2.1, 38, skillHit(player, { once: seen, heavy: 1.3, force: 10 }));
    }, () => { player.airborne = 0; player.bounce(-6); game.stage.shake(0.2); });
  },
  foxdungee: (game, player) => foxfire(game, player, 6, 15, 0.05, 'skill'),
  ppyopuli: (game, player) => {
    game.process(0.75, (_, dt) => {
      for (let i = 0; i < 2; i++) game.fx.burst({ x: player.x + Math.cos(player.aim), y: 1, z: player.z + Math.sin(player.aim), count: 2, color: [0xffffff, player.hero.color, player.hero.accent], speed: 16, size: 1, life: 0.42, shape: Shape.smoke, angle: player.aim, spread: 0.95, drag: 1.6, alpha: 0.55 });
      game.fx.burst({ x: player.x, y: 0.9, z: player.z, count: 1, color: player.hero.accent, speed: 15, size: 0.2, life: 0.4, shape: Shape.spark, angle: player.aim, spread: 0.8, drag: 1.5 });
      if (game.every('steam', 0.15, dt)) game.strikeArc(player.x, player.z, player.aim, 6 * player.stats.area, 0.6, 10, skillHit(player, { force: 3, heavy: 0.4, thorn: 5 }));
    });
  },
  doa: (game, player) => {
    for (let i = 0; i < 3; i++) game.after(i * 0.1, () => game.fx.shockwave(player.x, player.z, 5.2 * player.stats.area, i % 2 ? 0xffffff : player.hero.color, 0.5));
    game.fx.burst({ x: player.x, y: 1, z: player.z, count: 24, color: [player.hero.color, player.hero.accent], speed: 12, size: 0.4, life: 0.6, shape: Shape.note });
    game.fx.ripple(player.x, player.z, 1, player.hero.color);
    game.stage.shake(0.35);
    game.stage.distort(player.x, 1, player.z, 0.028);
    game.audio.boom(0.6);
    game.strikeArea(player.x, player.z, 4.8, 34, skillHit(player, { stun: 1.5, force: 12, heavy: 1.2 }));
  },
  kimja: (game, player) => {
    const { x, z, aim } = player;
    player.busy = 0.25;
    game.stage.shake(0.35);
    const seen = `ridge${game.serial()}`;
    for (let i = 1; i <= 8; i++) game.after(i * 0.045, () => {
      const px = x + Math.cos(aim) * i * 1.3;
      const pz = z + Math.sin(aim) * i * 1.3;
      if (game.world.blocked(px, pz)) return;
      game.fx.shatter(px, 0.2, pz, [0x9a6a3a, player.hero.color, 0xf0d8a0], 7, 5, 0.26);
      game.fx.shockwave(px, pz, 1.9, player.hero.color, 0.35);
      game.fx.burst({ x: px, y: 0.3, z: pz, count: 5, color: 0xf0e0c0, speed: 3, up: 4, size: 0.9, life: 0.5, shape: Shape.smoke, alpha: 0.6 });
      game.audio.boom(0.4);
      game.strikeArea(px, pz, 1.9, 42, skillHit(player, { once: seen, force: 13, heavy: 1.5 }));
    });
  },
  thepalee: (game, player) => {
    const target = aimPoint(game, player, 7);
    game.fx.seal(target.x, target.z, 3.8, 2.5, player.hero.color);
    game.process(2.4, (t, dt) => {
      const angle = t * 30;
      for (let i = 0; i < 3; i++) {
        const a = angle + i * 2.1;
        const r = 3.6 * (1 - ((t * 3 + i * 0.33) % 1));
        game.fx.glow(target.x + Math.cos(a) * r, 0.4 + (3.6 - r) * 0.25, target.z + Math.sin(a) * r, 0.7, i ? player.hero.color : player.hero.accent, 0.8);
        game.fx.burst({ x: target.x + Math.cos(a) * r, y: 0.4, z: target.z + Math.sin(a) * r, count: 1, color: [player.hero.color, player.hero.accent], speed: 1, size: 0.24, life: 0.5 });
      }
      for (const foe of game.foes) {
        const dx = target.x - foe.x;
        const dz = target.z - foe.z;
        const distance = Math.hypot(dx, dz);
        if (foe.alive && distance < 4.6 && distance > 0.6) foe.shove(Math.atan2(dz, dx), 40 * dt);
      }
      if (game.every('tea', 0.3, dt)) game.strikeArea(target.x, target.z, 3.8, 10, skillHit(player, { force: 0, heavy: 0.3 }));
    });
  },
  bboogyuli: (game, player) => {
    const target = aimPoint(game, player, 8);
    const from = { x: player.x, z: player.z };
    game.process(0.42, (t) => {
      const x = from.x + (target.x - from.x) * t;
      const z = from.z + (target.z - from.z) * t;
      const y = 1 + Math.sin(t * Math.PI) * 3;
      game.fx.glow(x, y, z, 1.1, player.hero.color, 1);
      game.fx.glow(x, y, z, 1.9, player.hero.color, 0.5, Shape.star, t * 8);
      game.fx.burst({ x, y, z, count: 1, color: player.hero.accent, speed: 0.6, size: 0.3, life: 0.4, shape: Shape.petal });
    }, () => {
      game.fx.shockwave(target.x, target.z, 3, player.hero.color);
      game.fx.shatter(target.x, 0.6, target.z, [player.hero.color, 0xffd9a0, player.hero.accent], 16, 9);
      game.stage.shake(0.25);
      game.audio.boom(0.6);
      game.strikeArea(target.x, target.z, 2.6, 26, skillHit(player, { force: 10 }));
      for (let i = 0; i < 10; i++) game.shoot({ x: target.x, z: target.z, angle: (i / 10) * TAU, speed: 13, damage: 13, radius: 0.36, life: 0.65, pierce: 1, homing: 1.5, color: player.hero.color, glow: 0xffd070, shape: Shape.petal, source: 'skill', force: 4 });
    });
  },
  nonver: (game, player) => {
    const target = aimPoint(game, player, 7);
    game.fx.seal(target.x, target.z, 3.7, 4, player.hero.color);
    game.fx.shockwave(target.x, target.z, 4, 0xffffff);
    game.process(3.9, (_, dt) => {
      const a = rand(0, TAU);
      const r = Math.sqrt(Math.random()) * 3.5;
      game.fx.burst({ x: target.x + Math.cos(a) * r, y: 0.2, z: target.z + Math.sin(a) * r, count: 1, color: [0xffffff, player.hero.color], speed: 0.6, up: 2, size: 0.36, life: 0.7, shape: Shape.snow });
      if (game.every('polar', 0.45, dt)) {
        game.strikeArea(target.x, target.z, 3.7, 14, skillHit(player, { force: 1, chill: 1, heavy: 0.4 }));
        game.fx.shatter(target.x + rand(-2, 2), 0.2, target.z + rand(-2, 2), [0xdff6ff, player.hero.color], 3, 3, 0.2);
      }
    });
  },
  chandalee: (game, player) => {
    player.spin = 1.25;
    player.busy = 1.15;
    game.process(1.25, (_, dt) => {
      if (game.every('spin', 0.13, dt)) {
        game.fx.slash(player.x, player.z, rand(0, TAU), 3.1 * player.stats.area, 5.5, pick([player.hero.color, player.hero.accent, 0xffffff]), 0.24, rand(-0.15, 0.15), 0.45, rand(0.5, 1.4));
        game.fx.burst({ x: player.x, y: 0.6, z: player.z, count: 5, color: [0x8fe0ff, 0xffffff, player.hero.color], speed: 9, up: 2, gravity: 9, size: 0.26, life: 0.5 });
        game.audio.swing('swift', 2);
        game.strikeArea(player.x, player.z, 2.9, 9.5, skillHit(player, { force: 4, heavy: 0.5 }));
      }
    });
  },
  bongbongee: (game, player) => {
    const from = { x: player.x, z: player.z };
    const { aim } = player;
    const throwId = game.serial();
    player.bounce(6);
    game.audio.swing('heavy', 1);
    game.process(0.95, (t, dt) => {
      const out = Math.sin(t * Math.PI);
      const home = t * t;
      for (const side of [-1, 1]) {
        const angle = aim + side * (1 - t) * 0.85;
        const x = from.x + (player.x - from.x) * home + Math.cos(angle) * out * 7;
        const z = from.z + (player.z - from.z) * home + Math.sin(angle) * out * 7;
        const color = side < 0 ? player.hero.color : player.hero.accent;
        for (let i = 0; i < 8; i++) {
          const fringe = t * 22 * side + (i / 8) * TAU;
          game.fx.glow(x + Math.cos(fringe) * 0.46, 0.95 + Math.sin(fringe) * 0.36, z, 0.8, color, 0.9, Shape.petal, fringe);
        }
        game.fx.glow(x, 0.95, z, 1.7, 0xffffff, 0.22, Shape.ring);
        game.fx.glow(x, 0.95, z, 0.7, 0xffffff, 0.85, Shape.star, -t * 14);
        game.world.shadow(x, z, 0.75, 1);
        if (Math.random() < dt * 50) game.fx.burst({ x, y: 0.9, z, count: 1, color: [color, 0xffffff], speed: 2, up: 1.5, size: 0.26, life: 0.5, shape: Shape.petal });
        game.strikeArea(x, z, 1.35 * player.stats.area, 24, skillHit(player, { once: `pom${throwId}${side}${t < 0.5 ? 'out' : 'back'}`, color, force: 7, heavy: 0.9 }));
      }
    }, () => { player.bounce(-6); game.fx.shockwave(player.x, player.z, 1.8, player.hero.accent, 0.3); });
  },
};

const ULTIMATES: Record<string, Move> = {
  choitcherry: (game, player) => {
    player.busy = 2.6;
    const hop = (left: number) => {
      const target = pick(game.foes.filter((foe) => foe.alive)) ?? { x: player.x + rand(-4, 4), z: player.z + rand(-3, 3) };
      leap(game, player, clampToRoom(game, target.x, target.z), 0.28, 2.6, () => {
        crater(game, player, 3.2, 44, ultHit(player, { force: 7 }));
        if (left > 1 && player.alive) hop(left - 1);
        else player.busy = 0;
      });
    };
    hop(7);
  },
  jjongtoram: (game, player) => {
    for (let i = 0; i < 40; i++) game.after(i * 0.07, () => {
      const foe = Math.random() < 0.65 ? pick(game.foes.filter((candidate) => candidate.alive)) : undefined;
      const x = foe ? foe.x + rand(-0.7, 0.7) : rand(-game.world.halfX + 1, game.world.halfX - 1);
      const z = foe ? foe.z + rand(-0.7, 0.7) : rand(-game.world.halfZ + 1, game.world.halfZ - 1);
      dropFruit(game, player, x, z, 1.6, 15, 0.34, 0.7, 'ultimate', Shape.gem, true);
    });
  },
  shuasumi: (game, player) => {
    const { x, z } = player;
    game.fx.seal(x, z, 6, 5.2, player.hero.color);
    game.process(5, (t, dt) => {
      const a = rand(0, TAU);
      const r = Math.sqrt(Math.random()) * 5.8;
      game.fx.burst({ x: x + Math.cos(a) * r, y: 0.2, z: z + Math.sin(a) * r, count: 2, color: [0xffffff, player.hero.color, player.hero.accent], speed: 0.6, up: 3, size: 0.7, life: 0.9, shape: Shape.smoke, alpha: 0.4 });
      game.fx.holdLight(x, 1, z, 8, player.hero.color, 0.7);
      if (game.every('spring', 0.4, dt)) {
        game.fx.shockwave(x, z, 6, player.hero.color, 0.8);
        game.strikeArea(x, z, 6, 27, ultHit(player, { force: 2, heavy: 0.5 }));
        if (Math.hypot(player.x - x, player.z - z) < 6) player.heal(player.maxHp * 0.028, t > 0.1 && Math.random() < 0.6);
      }
    });
  },
  ocl: (game, player) => {
    game.fx.shockwave(player.x, player.z, 18, 0xbff0ff, 0.9);
    for (const foe of game.foes) if (foe.alive) { foe.stun = 2; foe.frozen = foe.boss ? 1 : 1.7; game.fx.seal(foe.x, foe.z, foe.radius * 2.2, 1.6, player.hero.color, foe); }
    for (let i = 0; i < 3; i++) game.after(0.5 + i * 0.42, () => {
      game.stage.shake(0.35);
      game.audio.element('frost');
      for (const foe of [...game.foes]) if (foe.alive) {
        game.fx.slash(foe.x, foe.z, i * 1.1, 2.6, i % 2 ? 3.2 : -3.2, i === 2 ? 0xffffff : player.hero.color, 0.3, 0.4 - i * 0.4, 0.4, 1);
        game.fx.shatter(foe.x, 1, foe.z, [0xdff6ff, player.hero.color], 6);
        game.damageFoe(foe, i === 2 ? 95 : 45, ultHit(player, { heavy: i === 2 ? 1.8 : 0.8 }));
      }
    });
  },
  tamtam: (game, player) => {
    player.invulnerable = Math.max(player.invulnerable, 1.6);
    for (let i = 0; i < 10; i++) game.after(i * 0.13, () => {
      const angle = player.aim + (i % 2 ? 0.5 : -0.5) + (i - 5) * 0.2;
      for (let claw = -1; claw <= 1; claw++) game.fx.slash(player.x, player.z, angle, 5.6 + claw * 0.8, i % 2 ? 3.6 : -3.6, claw ? player.hero.color : 0xfff0b0, 0.3, 0.1 * claw, 0.76, 0.9 + claw * 0.3);
      game.fx.burst({ x: player.x, y: 1, z: player.z, count: 8, color: [player.hero.color, player.hero.accent], speed: 18, size: 0.24, life: 0.4, shape: Shape.spark, angle, spread: 2 });
      game.audio.swing('heavy', i % 3);
      game.stage.shake(0.2);
      player.bounce(4);
      game.strikeArea(player.x, player.z, 6, 25, ultHit(player, { heavy: 0.9, force: 5 }));
    });
  },
  foxdungee: (game, player) => foxfire(game, player, 30, 19, 0.055, 'ultimate'),
  ppyopuli: (game, player) => {
    const beams = 8;
    player.invulnerable = Math.max(player.invulnerable, 0.6);
    game.process(3.2, (t, dt) => {
      const turn = t * 4.4;
      if (game.every('serving-look', 0.05, dt)) for (let i = 0; i < beams; i++) game.fx.beam(player.x, player.z, turn + (i / beams) * TAU, 15, 0.42, 0.07, i % 2 ? player.hero.color : player.hero.accent);
      if (game.every('serving', 0.16, dt)) {
        game.stage.shake(0.09);
        game.audio.element('bass');
        const seen = `serving${game.serial()}`;
        for (let i = 0; i < beams; i++) game.strikeLine(player.x, player.z, turn + (i / beams) * TAU, 15, 0.75, 17, ultHit(player, { force: 3, heavy: 0.4, once: seen }));
      }
    });
  },
  doa: (game, player) => {
    player.frenzy = 7;
    player.heal(player.maxHp * 0.35);
    game.fx.seal(player.x, player.z, 2.4, 7, player.hero.color, player);
    game.process(7, (_, dt) => {
      game.fx.glow(player.x, 1.1, player.z, 3.6, player.hero.color, 0.3, Shape.star, game.time * 2);
      if (game.every('dinner', 0.5, dt)) {
        game.fx.shockwave(player.x, player.z, 3.2, player.hero.color, 0.4);
        game.strikeArea(player.x, player.z, 3, 13, ultHit(player, { force: 5, heavy: 0.4 }));
      }
      if (Math.random() < 0.25) game.fx.burst({ x: player.x, y: 0.4, z: player.z, count: 1, color: [player.hero.color, player.hero.accent], speed: 2, up: 4, size: 0.34, life: 0.7, shape: Shape.star });
    });
  },
  kimja: (game, player) => {
    player.giant = 7;
    player.invulnerable = Math.max(player.invulnerable, 1);
    game.fx.shockwave(player.x, player.z, 7, player.hero.color, 0.7);
    game.strikeArea(player.x, player.z, 5, 60, ultHit(player, { force: 18, heavy: 1.6 }));
  },
  thepalee: (game, player) => {
    game.process(6, (_, dt) => {
      const { halfX, halfZ } = game.world;
      for (let i = 0; i < 3; i++) game.fx.burst({ x: rand(-halfX, halfX), y: 9, z: rand(-halfZ, halfZ), count: 1, color: [player.hero.accent, player.hero.color], speed: 0.1, up: -24, drag: 0, size: 0.16, life: 0.38, shape: Shape.spark, stretch: 2.4 });
      if (game.every('rain', 0.3, dt)) for (const foe of [...game.foes]) if (foe.alive) {
        game.fx.beam(foe.x - 0.01, foe.z, 0, 0.02, 0.02, 0.05, player.hero.color);
        game.fx.shockwave(foe.x, foe.z, 1.4, player.hero.accent, 0.35);
        game.fx.burst({ x: foe.x, y: 1, z: foe.z, count: 5, color: [player.hero.accent, 0xffffff], speed: 4, up: 3, gravity: 14, size: 0.2, life: 0.35 });
        game.damageFoe(foe, 15, ultHit(player, { force: 0, heavy: 0.3, chill: 1 }));
      }
    });
  },
  bboogyuli: (game, player) => {
    for (let i = 0; i < 11; i++) game.after(i * 0.21, () => {
      const foe = pick(game.foes.filter((candidate) => candidate.alive));
      const x = foe ? foe.x : rand(-game.world.halfX + 2, game.world.halfX - 2);
      const z = foe ? foe.z : rand(-game.world.halfZ + 2, game.world.halfZ - 2);
      dropFruit(game, player, x, z, 3.1, 55, 0.5, 2, 'ultimate', Shape.soft);
    });
  },
  nonver: (game, player) => {
    player.busy = 1.9;
    player.invulnerable = Math.max(player.invulnerable, 2);
    game.after(0.3, () => game.process(1.6, (_, dt) => {
      const { x, z, aim } = player;
      if (game.every('whiteout-look', 0.045, dt)) {
        game.fx.beam(x, z, aim, 24, 2, 0.08, player.hero.color);
        game.fx.beam(x, z, aim, 24, 0.9, 0.08, 0xffffff, 1.1);
      }
      game.fx.burst({ x: x + Math.cos(aim), y: 1, z: z + Math.sin(aim), count: 4, color: [0xffffff, player.hero.color], speed: 28, size: 0.42, life: 0.5, shape: Shape.snow, angle: aim, spread: 0.4, drag: 0.6 });
      game.stage.shake(0.07);
      player.vx = -Math.cos(aim) * 1.2;
      player.vz = -Math.sin(aim) * 1.2;
      if (game.every('whiteout', 0.12, dt)) {
        game.audio.element('frost');
        game.strikeLine(x, z, aim, 24, 2.1, 25, ultHit(player, { force: 5, heavy: 0.6, chill: 1 }));
      }
    }));
  },
  chandalee: (game, player) => {
    const targets = nearby(game, player, 40, 16);
    const rounds = targets.length ? Array.from({ length: Math.max(10, targets.length) }, (_, i) => targets[i % targets.length]) : [];
    for (const foe of targets) game.fx.seal(foe.x, foe.z, foe.radius * 1.8, 1.6, player.hero.color, foe);
    dashThrough(game, player, rounds, 0.09, 42, ultHit(player, { heavy: 1 }), undefined, () => {
      crater(game, player, clamp(5 * player.stats.area, 5, 8), 75, ultHit(player, { heavy: 1.8, force: 15 }));
    });
  },
  bongbongee: (game, player) => {
    player.invulnerable = Math.max(player.invulnerable, 1.2);
    player.celebrate(1.1);
    const lights = 13;
    const launch = (i: number) => 0.9 + i * 0.13;
    const colorOf = (i: number) => [player.hero.accent, player.hero.color, 0xffffff][i % 3];
    game.fx.shockwave(player.x, player.z, 6, player.hero.accent, 0.6);
    game.strikeArea(player.x, player.z, 5, 40, ultHit(player, { force: 16 }));
    const total = launch(lights - 1);
    game.process(total, (t) => {
      const now = t * total;
      for (let i = 0; i < lights; i++) {
        if (now > launch(i)) continue;
        const angle = now * 3.2 + (i / lights) * TAU;
        const radius = 2.6 * Math.min(1, now * 3);
        game.fx.glow(player.x + Math.cos(angle) * radius, 1.3 + Math.sin(now * 6 + i) * 0.2, player.z + Math.sin(angle) * radius, 0.9, colorOf(i), 1, Shape.gem, angle);
        game.fx.glow(player.x + Math.cos(angle) * radius, 1.3 + Math.sin(now * 6 + i) * 0.2, player.z + Math.sin(angle) * radius, 1.4, 0xffffff, 0.8, Shape.star, angle);
        game.fx.glow(player.x + Math.cos(angle) * radius, 1.3, player.z + Math.sin(angle) * radius, 1.9, colorOf(i), 0.5);
      }
    });
    for (let i = 0; i < lights; i++) game.after(launch(i), () => {
      if (!player.alive) return;
      const angle = launch(i) * 3.2 + (i / lights) * TAU;
      const x = player.x + Math.cos(angle) * 2.6;
      const z = player.z + Math.sin(angle) * 2.6;
      const foe = pick(game.foes.filter((candidate) => candidate.alive));
      const point = foe ? { x: foe.x, z: foe.z } : clampToRoom(game, x + rand(-4, 4), z + rand(-4, 4));
      const toward = Math.atan2(point.z - z, point.x - x);
      game.fx.beam(x, z, toward, Math.hypot(point.x - x, point.z - z), 0.34, 0.24, colorOf(i), 1.25);
      game.fx.shockwave(point.x, point.z, 2.5, colorOf(i), 0.38);
      game.fx.burst({ x: point.x, y: 0.7, z: point.z, count: 9, color: [colorOf(i), 0xffffff], speed: 8, size: 0.32, life: 0.5, shape: i % 2 ? Shape.star : Shape.heart });
      game.stage.shake(0.12);
      game.audio.element('spark');
      game.strikeArea(point.x, point.z, 2.3, 44, ultHit(player, { color: colorOf(i), force: 5, heavy: 0.8 }));
    });
  },
};

export const runSkill = (game: Game, player: Player) => SKILLS[player.hero.id](game, player);
export const runUltimate = (game: Game, player: Player) => ULTIMATES[player.hero.id](game, player);
