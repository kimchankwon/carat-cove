import * as THREE from 'three';
import { Sculpt, forms as f, type Part } from './sculpt.ts';

const WOOD = 0xb9825a;
const PALE = 0xe2b98a;
const STONE = 0xb4bccd;
const DARK = 0x4a4058;
const CREAM = 0xfff4e6;
const ROSE = 0xf7a8b4;
const SKY = 0x92a8d1;
const GOLD = 0xffcf5a;
const LAMP = 0xffe6a6;

const start = () => new Sculpt();
const legs = (sculpt: Sculpt, w: number, d: number, h: number, color = WOOD) => {
  for (const x of [-w, w]) for (const z of [-d, d]) sculpt.add(f.stick, { color, at: [x, h / 2, z], scale: [0.07, h, 0.07] });
  return sculpt;
};

function building(w: number, d: number, tall: number, wall: number, extra: (sculpt: Sculpt) => void) {
  const front = d / 2 - 0.35;
  const sculpt = start()
    .add(f.box, { color: STONE, at: [0, 0.15, 0], scale: [w - 0.2, 0.5, d - 0.3] })
    .add(f.box, { color: wall, top: CREAM, at: [0, tall / 2 + 0.2, 0], scale: [w - 0.6, tall, d - 0.7] })
    .add(f.roof, { color: 0xe4e4e4, top: 0xffffff, paint: true, at: [0, tall + 0.05, 0], scale: [d + 0.5, 1.9, w + 0.1], turn: [0, Math.PI / 2, 0] })
    .add(f.box, { color: 0xd2ccd8, top: 0xffffff, paint: true, at: [0, tall + 1.92, 0], scale: [w + 0.2, 0.2, 0.42] })
    .add(f.box, { color: 0xffffff, at: [0, tall + 0.12, d / 2 + 0.16], scale: [w + 0.14, 0.2, 0.16] })
    .add(f.box, { color: WOOD, top: PALE, at: [0, 1.2, front], scale: [1.35, 2.1, 0.16] })
    .add(f.box, { color: 0xffffff, paint: true, at: [0, 1.15, front + 0.05], scale: [1.08, 1.85, 0.14] })
    .add(f.blob, { color: GOLD, at: [0.36, 1.1, front + 0.17], scale: 0.09 })
    .add(f.box, { color: STONE, at: [0, 0.1, d / 2 + 0.05], scale: [1.7, 0.2, 0.7] });
  const run = (d + 0.5) * 0.44;
  const slope = Math.atan2(1.9, run);
  for (let i = 1; i < 4; i++) {
    const along = i / 4;
    sculpt.add(f.box, { color: 0xc9c3d0, top: 0xf0edf4, paint: true, at: [0, tall + 0.05 + along * 1.9 + 0.03, (d + 0.5) / 2 - along * run + 0.03], scale: [w - 0.05, 0.05, 0.2], turn: [slope, 0, 0] });
  }
  for (const x of [-w * 0.3, w * 0.3]) {
    sculpt.add(f.box, { color: 0xffffff, at: [x, 1.6, front], scale: [1.12, 1.12, 0.14] })
      .add(f.box, { color: LAMP, glow: 1, at: [x, 1.6, front + 0.04], scale: [0.9, 0.9, 0.12] })
      .add(f.slab, { color: 0xffffff, at: [x, 1.6, front + 0.1], scale: [0.07, 0.9, 0.05] })
      .add(f.box, { color: WOOD, at: [x, 0.92, front + 0.2], scale: [1.2, 0.26, 0.34] })
      .add(f.blob, { leaf: true, at: [x - 0.3, 1.1, front + 0.22], scale: 0.2 })
      .add(f.blob, { color: ROSE, at: [x, 1.14, front + 0.24], scale: 0.19 })
      .add(f.blob, { leaf: true, at: [x + 0.3, 1.1, front + 0.22], scale: 0.2 });
  }
  extra(sculpt);
  return sculpt.build();
}

const roundTree = (fruit: boolean) => {
  const sculpt = start()
    .add(f.taper, { color: 0x8c6248, top: 0xa87a58, at: [0, 0.8, 0], scale: [0.26, 1.7, 0.26] })
    .add(f.ball, { leaf: true, sway: 0.012, at: [0, 2.35, 0], scale: [1.12, 0.95, 1.05] })
    .add(f.blob, { leaf: true, sway: 0.012, at: [-0.6, 2, 0.25], scale: 0.62 })
    .add(f.blob, { leaf: true, sway: 0.012, at: [0.62, 2.05, 0.2], scale: 0.64 })
    .add(f.blob, { leaf: true, sway: 0.012, at: [0.1, 3.05, 0], scale: 0.62 });
  if (fruit) for (const at of [[-0.55, 2.1, 0.82], [0.5, 2.6, 0.86], [0.12, 1.85, 1.02]] as [number, number, number][]) {
    sculpt.add(f.blob, { color: 0xffffff, paint: true, sway: 0.012, at, scale: 0.2 }).add(f.blob, { leaf: true, sway: 0.012, at: [at[0] + 0.06, at[1] + 0.19, at[2]], scale: [0.12, 0.05, 0.08] });
  }
  return sculpt.build();
};

const flower = () => {
  const sculpt = start();
  for (const [x, z, h] of [[-0.2, 0.08, 0.5], [0.18, 0.16, 0.42], [0.02, -0.18, 0.62]]) {
    sculpt.add(f.stick, { color: 0x5da05a, sway: 0.06, at: [x, h / 2, z], scale: [0.03, h, 0.03] });
    for (let i = 0; i < 5; i++) sculpt.add(f.pebble, { color: 0xffffff, paint: true, sway: 0.06, at: [x + Math.cos(i * 1.257) * 0.11, h + Math.sin(i * 1.257) * 0.075, z + 0.02 + Math.sin(i * 1.257) * -0.05], scale: [0.085, 0.075, 0.06] });
    sculpt.add(f.pebble, { color: 0xffe07a, sway: 0.06, at: [x, h + 0.02, z + 0.07], scale: 0.065 });
  }
  return sculpt.build();
};

const sprout = (stage: number) => {
  const sculpt = start().add(f.dome, { color: 0x8f6448, top: 0xa87858, at: [0, 0, 0], scale: [0.44, 0.13, 0.4] });
  const tall = [0.16, 0.34, 0.5][stage];
  for (let i = 0; i < 3 + stage * 2; i++) {
    const angle = i * 2.4;
    sculpt.add(f.pebble, { color: 0x55a04f, top: 0x9ad672, sway: 0.05, at: [Math.cos(angle) * 0.13, 0.1 + tall * 0.6, Math.sin(angle) * 0.13], scale: [0.09 + stage * 0.03, tall, 0.06], turn: [Math.sin(angle) * 0.4, 0, -Math.cos(angle) * 0.4] });
  }
  if (stage === 2) for (const at of [[-0.22, 0.22, 0.18], [0.22, 0.24, 0.16], [0, 0.42, 0.22]] as [number, number, number][]) sculpt.add(f.blob, { color: 0xffffff, paint: true, at, scale: 0.15 });
  return sculpt.build();
};

const table = (cloth: Part) => legs(start().add(f.box, { at: [0, 0.82, 0], scale: [1.8, 0.16, 1.6], ...cloth }), 0.72, 0.62, 0.8).build();

const lampPost = (height: number) => start()
  .add(f.taper, { color: DARK, at: [0, 0.16, 0], scale: [0.26, 0.32, 0.26] })
  .add(f.stick, { color: DARK, at: [0, height / 2, 0], scale: [0.07, height, 0.07] })
  .add(f.ball, { color: LAMP, glow: 1, at: [0, height + 0.16, 0], scale: 0.27 })
  .add(f.cone, { color: DARK, at: [0, height + 0.45, 0], scale: [0.32, 0.22, 0.32] }).build();

export const MODELS: Record<string, () => THREE.BufferGeometry> = {
  tree: () => roundTree(false),
  fruittree: () => roundTree(true),
  pine: () => {
    const sculpt = start().add(f.taper, { color: 0x7d563f, at: [0, 0.5, 0], scale: [0.24, 1, 0.24] });
    [[1.05, 1.5, 1.35], [0.84, 1.35, 2.2], [0.58, 1.2, 3]].forEach(([r, h, y]) => sculpt.add(f.cone, { color: 0x3f8f6a, top: 0x8fd08a, sway: 0.008, at: [0, y, 0], scale: [r, h, r] }));
    return sculpt.build();
  },
  bush: () => start().add(f.blob, { leaf: true, at: [-0.2, 0.32, 0], scale: [0.42, 0.4, 0.4] }).add(f.blob, { leaf: true, at: [0.24, 0.28, 0.08], scale: [0.36, 0.34, 0.36] }).add(f.pebble, { color: ROSE, at: [-0.12, 0.6, 0.27], scale: 0.09 }).add(f.pebble, { color: ROSE, at: [0.3, 0.46, 0.36], scale: 0.08 }).build(),
  rock: () => start().add(f.blob, { color: 0x98a2b8, top: 0xcfd6e4, at: [-0.15, 0.4, 0], scale: [0.72, 0.62, 0.52], turn: [0.2, 0.4, 0.1] }).add(f.blob, { color: 0x98a2b8, top: 0xcfd6e4, at: [0.55, 0.24, 0.12], scale: [0.4, 0.36, 0.36] }).build(),
  clover: () => { const s = start(); [[-0.18, 0], [0.14, 0.12], [0.04, -0.16], [0.24, -0.08]].forEach(([x, z], i) => s.add(f.pebble, { leaf: true, sway: 0.05, at: [x, 0.15 + (i % 2) * 0.07, z], scale: [0.12, 0.2, 0.08], turn: [0, i, x * 2] })); return s.build(); },
  flower,
  sprout0: () => sprout(0), sprout1: () => sprout(1), sprout2: () => sprout(2),
  shell: () => { const s = start(); for (let i = -2; i <= 2; i++) s.add(f.blob, { color: 0xffffff, paint: true, at: [i * 0.1, 0.12, -Math.abs(i) * 0.03], scale: [0.08, 0.1, 0.26], turn: [0, -i * 0.32, 0] }); return s.add(f.blob, { color: 0xfff4ee, at: [0, 0.1, 0.24], scale: [0.14, 0.08, 0.08] }).build(); },
  conch: () => start().add(f.cone, { color: 0xffffff, paint: true, at: [0, 0.17, 0], scale: [0.2, 0.62, 0.18], turn: [0, 0.4, 1.4] }).add(f.blob, { color: ROSE, at: [0.2, 0.16, 0.1], scale: [0.2, 0.17, 0.17] }).build(),
  starfish: () => { const s = start().add(f.blob, { color: 0xffffff, paint: true, at: [0, 0.1, 0], scale: [0.17, 0.1, 0.17] }); for (let i = 0; i < 5; i++) s.add(f.blob, { color: 0xffffff, paint: true, at: [Math.sin(i * 1.257) * 0.22, 0.08, Math.cos(i * 1.257) * 0.22], scale: [0.09, 0.07, 0.19], turn: [0, i * 1.257, 0] }); return s.build(); },
  crab: () => { const s = start().add(f.ball, { color: 0xffffff, paint: true, at: [0, 0.24, 0], scale: [0.32, 0.2, 0.24] }); for (const x of [-1, 1]) s.add(f.blob, { color: 0xffffff, paint: true, at: [x * 0.38, 0.3, 0.16], scale: [0.14, 0.12, 0.12] }).add(f.pebble, { color: DARK, at: [x * 0.11, 0.42, 0.16], scale: 0.055 }).add(f.stick, { color: 0xffffff, paint: true, at: [x * 0.3, 0.1, -0.05], scale: [0.03, 0.26, 0.03], turn: [0, 0, x * 0.7] }); return s.build(); },
  mushroom: () => start().add(f.taper, { color: CREAM, at: [0, 0.16, 0], scale: [0.15, 0.34, 0.15] }).add(f.dome, { color: 0xffffff, paint: true, at: [0, 0.27, 0], scale: [0.34, 0.3, 0.34] }).add(f.pebble, { color: 0xffffff, at: [0.1, 0.46, 0.2], scale: 0.07 }).add(f.pebble, { color: 0xffffff, at: [-0.15, 0.44, 0.17], scale: 0.055 }).build(),
  fruit: () => start().add(f.ball, { color: 0xe8e8e8, top: 0xffffff, paint: true, at: [0, 0.3, 0], scale: 0.3 }).add(f.stick, { color: WOOD, at: [0, 0.65, 0], scale: [0.03, 0.18, 0.03] }).add(f.blob, { color: 0x62b05c, at: [0.12, 0.68, 0], scale: [0.14, 0.05, 0.09] }).build(),
  fish: () => start().add(f.ball, { color: 0xffffff, paint: true, at: [0, 0.3, 0], scale: [0.46, 0.25, 0.16] }).add(f.cone, { color: 0xdddddd, paint: true, at: [-0.52, 0.3, 0], scale: [0.24, 0.3, 0.07], turn: [0, 0, -1.57] }).add(f.cone, { color: 0xdddddd, paint: true, at: [0, 0.55, 0], scale: [0.18, 0.18, 0.05] }).add(f.blob, { color: 0xffffff, at: [0.28, 0.35, 0.11], scale: 0.075 }).add(f.pebble, { color: 0x2b2333, at: [0.3, 0.35, 0.17], scale: 0.04 }).build(),
  bug: () => { const s = start().add(f.blob, { color: DARK, at: [0, 0.3, 0], scale: [0.06, 0.2, 0.06] }); for (const x of [-1, 1]) s.add(f.blob, { color: 0xffffff, paint: true, at: [x * 0.2, 0.4, 0], scale: [0.2, 0.17, 0.04], turn: [0, 0, x * 0.4] }).add(f.blob, { color: 0xe6e6e6, paint: true, at: [x * 0.15, 0.2, 0], scale: [0.14, 0.12, 0.04] }); return s.build(); },
  crop: () => start().add(f.ball, { color: 0xe6e6e6, top: 0xffffff, paint: true, at: [0, 0.28, 0], scale: [0.32, 0.28, 0.3] }).add(f.cone, { color: 0x55a04f, at: [-0.08, 0.64, 0], scale: [0.08, 0.3, 0.06], turn: [0, 0, 0.4] }).add(f.cone, { color: 0x6fbf62, at: [0.08, 0.64, 0], scale: [0.08, 0.3, 0.06], turn: [0, 0, -0.4] }).build(),
  seeds: () => start().add(f.box, { color: CREAM, at: [0, 0.38, 0], scale: [0.56, 0.74, 0.14] }).add(f.blob, { color: 0xffffff, paint: true, at: [0, 0.34, 0.08], scale: [0.17, 0.17, 0.06] }).add(f.slab, { color: 0x6fbf62, at: [0, 0.66, 0.03], scale: [0.5, 0.12, 0.12] }).build(),
  log: () => { const s = start(); [[-0.16, 0.15], [0.16, 0.15], [0, 0.4]].forEach(([x, y]) => s.add(f.tube, { color: WOOD, at: [x, y, 0], scale: [0.15, 0.75, 0.15], turn: [1.57, 0, 0] }).add(f.tube, { color: PALE, at: [x, y, 0.37], scale: [0.11, 0.03, 0.11], turn: [1.57, 0, 0] })); return s.build(); },
  stone: () => start().add(f.blob, { color: 0x98a2b8, top: 0xcfd6e4, at: [0, 0.24, 0], scale: [0.36, 0.26, 0.3], turn: [0, 0.5, 0.2] }).build(),
  crystal: () => start().add(f.gem, { color: SKY, top: 0xe8efff, glow: 0.4, at: [0, 0.42, 0], scale: [0.24, 0.44, 0.24] }).add(f.gem, { color: ROSE, top: 0xffe8ee, glow: 0.4, at: [0.24, 0.26, 0.08], scale: [0.14, 0.27, 0.14], turn: [0, 0, -0.4] }).build(),
  bridge: () => {
    const s = start();
    for (let i = 0; i < 12; i++) s.add(f.box, { color: i % 2 ? 0xd9a273 : 0xcd9566, at: [-4.12 + i * 0.75, 0.02, 0], scale: [0.72, 0.16, 2.7] });
    for (const z of [-1.4, 1.4]) { s.add(f.box, { color: 0xffffff, at: [0, 0.95, z], scale: [9, 0.16, 0.16] }); for (let i = 0; i < 7; i++) s.add(f.box, { color: 0xffffff, at: [-4.35 + i * 1.45, 0.45, z], scale: [0.18, 1.1, 0.18] }); }
    return s.build();
  },
  house: () => building(6, 4, 3, 0xffe3e0, (s) => s.add(f.box, { color: 0xd98a86, at: [1.8, 4.6, -0.5], scale: [0.6, 1.4, 0.6] }).add(f.blob, { color: ROSE, at: [-0.26, 4.05, 1.75], scale: [0.28, 0.28, 0.12] }).add(f.blob, { color: ROSE, at: [0.26, 4.05, 1.75], scale: [0.28, 0.28, 0.12] }).add(f.cone, { color: ROSE, at: [0, 3.75, 1.78], scale: [0.5, 0.56, 0.11], turn: [Math.PI, 0, 0] })),
  home: () => building(5, 4, 2.7, 0xfff0d8, (s) => s.add(f.box, { color: STONE, at: [-1.4, 4.1, -0.5], scale: [0.5, 1.2, 0.5] }).add(f.ball, { color: 0xffffff, paint: true, at: [0, 3.62, 1.72], scale: [0.4, 0.4, 0.12] })),
  shop: () => building(7, 4, 3.1, 0xe6edff, (s) => {
    for (let i = 0; i < 8; i++) s.add(f.box, { color: i % 2 ? 0xffffff : ROSE, at: [-2.8 + i * 0.8, 2.62, 2.05], scale: [0.8, 0.12, 1.1], turn: [0.45, 0, 0] });
    s.add(f.box, { color: CREAM, at: [0, 3.75, 2.1], scale: [2.6, 0.8, 0.16] }).add(f.gem, { color: SKY, top: 0xffffff, glow: 0.7, at: [0, 3.75, 2.25], scale: [0.3, 0.34, 0.12] }).add(f.box, { color: PALE, at: [2.6, 0.45, 2.1], scale: [0.9, 0.7, 0.6] }).add(f.blob, { color: 0xff9a2e, at: [2.4, 0.86, 2.15], scale: 0.18 }).add(f.blob, { color: 0xff9a2e, at: [2.75, 0.86, 2.15], scale: 0.18 });
  }),
  tile: () => start().add(f.slab, { color: 0xffffff, paint: true, at: [0, 0.05, 0], scale: [0.94, 0.05, 0.94] }).build(),
  fence: () => start().add(f.box, { color: 0xffffff, paint: true, at: [0, 0.5, 0], scale: [1.02, 0.12, 0.09] }).add(f.box, { color: 0xffffff, paint: true, at: [-0.25, 0.42, 0.04], scale: [0.2, 0.86, 0.1] }).add(f.box, { color: 0xffffff, paint: true, at: [0.25, 0.42, 0.04], scale: [0.2, 0.86, 0.1] }).build(),
  bench: () => legs(start().add(f.box, { color: 0xffffff, paint: true, at: [0, 0.52, 0.04], scale: [1.85, 0.14, 0.62] }).add(f.box, { color: 0xffffff, paint: true, at: [0, 0.98, -0.3], scale: [1.85, 0.4, 0.12] }).add(f.box, { color: WOOD, at: [-0.75, 0.75, -0.32], scale: [0.12, 0.7, 0.12] }).add(f.box, { color: WOOD, at: [0.75, 0.75, -0.32], scale: [0.12, 0.7, 0.12] }), 0.75, 0.22, 0.5).build(),
  campfire: () => { const s = start(); for (let i = 0; i < 6; i++) s.add(f.pebble, { color: STONE, at: [Math.cos(i * 1.05) * 0.38, 0.1, Math.sin(i * 1.05) * 0.38], scale: 0.14 }); return s.add(f.stick, { color: WOOD, at: [0, 0.16, 0], scale: [0.07, 0.6, 0.07], turn: [1.57, 0, 0.6] }).add(f.stick, { color: WOOD, at: [0, 0.18, 0], scale: [0.07, 0.6, 0.07], turn: [1.57, 0, -0.6] }).add(f.cone, { color: 0xff7a35, top: 0xffd45c, glow: 1, sway: 0.12, at: [0, 0.52, 0], scale: [0.22, 0.7, 0.22] }).add(f.cone, { color: 0xffd45c, top: 0xfff2b0, glow: 1, sway: 0.15, at: [0.04, 0.42, 0.1], scale: [0.12, 0.4, 0.12] }).build(); },
  lantern: () => start().add(f.box, { color: STONE, at: [0, 0.12, 0], scale: [0.62, 0.24, 0.62] }).add(f.tube, { color: STONE, at: [0, 0.5, 0], scale: [0.15, 0.6, 0.15] }).add(f.box, { color: LAMP, glow: 1, at: [0, 0.98, 0], scale: [0.4, 0.38, 0.4] }).add(f.cone, { color: STONE, at: [0, 1.34, 0], scale: [0.5, 0.36, 0.5] }).build(),
  potplant: () => start().add(f.taper, { color: ROSE, at: [0, 0.24, 0], scale: [0.3, 0.46, 0.3], turn: [Math.PI, 0, 0] }).add(f.blob, { leaf: true, sway: 0.03, at: [0, 0.8, 0], scale: [0.34, 0.42, 0.34] }).add(f.blob, { leaf: true, sway: 0.03, at: [0.22, 0.62, 0.1], scale: 0.2 }).build(),
  planter: () => { const s = start().add(f.box, { color: PALE, at: [0, 0.26, 0], scale: [1.8, 0.5, 0.7] }); [-0.6, -0.2, 0.2, 0.6].forEach((x, i) => s.add(f.blob, { leaf: true, at: [x, 0.58, 0], scale: 0.24 }).add(f.pebble, { color: [ROSE, GOLD, SKY, ROSE][i], at: [x, 0.84, 0.08], scale: 0.13 })); return s.build(); },
  table: () => table({ color: 0xffffff, paint: true }),
  shelltable: () => { const s = start().add(f.taper, { color: CREAM, at: [0, 0.4, 0], scale: [0.4, 0.8, 0.4] }); for (let i = -3; i <= 3; i++) s.add(f.blob, { color: 0xffffff, paint: true, at: [Math.sin(i * 0.36) * 0.5, 0.84, -Math.cos(i * 0.36) * 0.35 + 0.3], scale: [0.2, 0.09, 0.66], turn: [0, -i * 0.36, 0] }); return s.build(); },
  chair: () => legs(start().add(f.box, { color: 0xffffff, paint: true, at: [0, 0.5, 0], scale: [0.76, 0.13, 0.72] }).add(f.box, { color: 0xffffff, paint: true, at: [0, 0.98, -0.31], scale: [0.72, 0.6, 0.1] }), 0.29, 0.26, 0.5).build(),
  workbench: () => legs(start().add(f.box, { color: PALE, at: [0, 0.8, 0], scale: [1.85, 0.18, 0.86] }).add(f.box, { color: 0xe2583e, at: [0.55, 1, 0], scale: [0.42, 0.24, 0.3] }).add(f.stick, { color: WOOD, at: [-0.35, 0.95, 0.05], scale: [0.045, 0.6, 0.045], turn: [0, 0, 1.45] }).add(f.box, { color: STONE, at: [-0.68, 0.97, 0.05], scale: [0.16, 0.18, 0.36] }), 0.78, 0.3, 0.78).build(),
  swing: () => { const s = start(); for (const x of [-1.2, 1.2]) for (const z of [-0.5, 0.5]) s.add(f.stick, { color: 0xffffff, at: [x, 1.1, z * 0.6], scale: [0.09, 2.3, 0.09], turn: [z * -0.5, 0, 0] }); return s.add(f.box, { color: 0xffffff, at: [0, 2.2, 0], scale: [2.7, 0.16, 0.16] }).add(f.box, { color: ROSE, at: [0, 0.65, 0.05], scale: [1.7, 0.16, 0.6] }).add(f.box, { color: ROSE, at: [0, 1, -0.22], scale: [1.7, 0.55, 0.12] }).add(f.stick, { color: WOOD, at: [-0.8, 1.4, 0], scale: [0.03, 1.5, 0.03] }).add(f.stick, { color: WOOD, at: [0.8, 1.4, 0], scale: [0.03, 1.5, 0.03] }).build(); },
  crystallamp: () => start().add(f.tube, { color: STONE, at: [0, 0.12, 0], scale: [0.34, 0.24, 0.34] }).add(f.gem, { color: SKY, top: 0xf0f4ff, glow: 0.9, at: [0, 0.85, 0], scale: [0.32, 0.64, 0.32] }).add(f.gem, { color: ROSE, top: 0xffeef2, glow: 0.9, at: [0.26, 0.5, 0.1], scale: [0.16, 0.34, 0.16], turn: [0, 0, -0.4] }).build(),
  teaset: () => legs(start().add(f.box, { color: PALE, at: [0, 0.6, 0], scale: [1.8, 0.14, 0.86] }).add(f.ball, { color: 0xbfe8d0, at: [-0.2, 0.88, 0], scale: [0.27, 0.23, 0.25] }).add(f.cone, { color: 0xbfe8d0, at: [0.12, 0.92, 0], scale: [0.06, 0.26, 0.06], turn: [0, 0, -1] }).add(f.blob, { color: WOOD, at: [-0.2, 1.13, 0], scale: 0.06 }).add(f.taper, { color: CREAM, at: [0.5, 0.77, 0.12], scale: [0.13, 0.17, 0.13], turn: [Math.PI, 0, 0] }).add(f.taper, { color: CREAM, at: [-0.66, 0.77, 0.16], scale: [0.13, 0.17, 0.13], turn: [Math.PI, 0, 0] }), 0.76, 0.3, 0.55).build(),
  fountain: () => start().add(f.tube, { color: STONE, top: 0xdde3ef, at: [0, 0.28, 0], scale: [1.5, 0.56, 1.5] }).add(f.tube, { color: 0x8fdcec, at: [0, 0.55, 0], scale: [1.28, 0.06, 1.28] }).add(f.taper, { color: STONE, at: [0, 0.85, 0], scale: [0.26, 0.9, 0.26] }).add(f.tube, { color: STONE, at: [0, 1.3, 0], scale: [0.7, 0.16, 0.7] }).add(f.tube, { color: 0x8fdcec, at: [0, 1.38, 0], scale: [0.58, 0.06, 0.58] }).add(f.gem, { color: SKY, top: 0xf0f4ff, glow: 0.5, at: [0, 2, 0], scale: [0.34, 0.52, 0.34] }).build(),
  stage: () => {
    const s = start().add(f.box, { color: DARK, at: [0, 0.4, 0], scale: [8.8, 0.8, 4.6] }).add(f.box, { color: 0xf7cac9, at: [0, 0.82, 0], scale: [8.6, 0.12, 4.4] }).add(f.box, { color: 0xc9d5f2, at: [0, 2.6, -2.1], scale: [8.4, 3.4, 0.2] }).add(f.box, { color: 0xffffff, at: [0, 4.4, -1.9], scale: [8.8, 0.24, 0.4] });
    for (const x of [-4.2, 4.2]) s.add(f.box, { color: DARK, at: [x * 0.93, 1.6, 1.5], scale: [0.8, 1.5, 0.7] }).add(f.box, { color: 0xffffff, at: [x, 2.6, -2], scale: [0.24, 3.8, 0.4] });
    for (let i = 0; i < 9; i++) s.add(f.blob, { color: i % 2 ? ROSE : SKY, glow: 1, at: [-4 + i, 4.62, -1.8], scale: 0.17 }).add(f.blob, { color: i % 2 ? GOLD : ROSE, glow: 1, at: [-4 + i, 0.55, 2.3], scale: 0.13 });
    return s.add(f.gem, { color: SKY, top: 0xffffff, glow: 0.8, at: [0, 2.9, -1.9], scale: [0.95, 1.05, 0.16] }).build();
  },
  bed: () => start().add(f.box, { color: PALE, at: [0, 0.3, 0], scale: [1.9, 0.4, 2.8] }).add(f.box, { color: 0xffffff, at: [0, 0.56, 0], scale: [1.76, 0.34, 2.66] }).add(f.box, { color: 0xffffff, paint: true, at: [0, 0.68, 0.42], scale: [1.86, 0.28, 1.9] }).add(f.box, { color: 0xffffff, at: [0, 0.74, -0.3], scale: [1.88, 0.38, 0.4] }).add(f.box, { color: CREAM, at: [0, 0.74, -0.92], scale: [1.3, 0.22, 0.6] }).add(f.box, { color: PALE, at: [0, 0.8, -1.36], scale: [1.9, 1.2, 0.18] }).build(),
  sofa: () => start().add(f.box, { color: 0xffffff, paint: true, at: [0, 0.42, 0.06], scale: [2.8, 0.5, 0.82] }).add(f.box, { color: 0xeeeeee, paint: true, at: [0, 0.88, -0.28], scale: [2.8, 0.9, 0.32] }).add(f.box, { color: 0xeeeeee, paint: true, at: [-1.3, 0.62, 0.06], scale: [0.3, 0.7, 0.84] }).add(f.box, { color: 0xeeeeee, paint: true, at: [1.3, 0.62, 0.06], scale: [0.3, 0.7, 0.84] }).add(f.box, { color: ROSE, at: [-0.7, 0.86, 0.04], scale: [0.5, 0.46, 0.2], turn: [-0.3, 0, 0.2] }).build(),
  rug: () => start().add(f.tube, { color: 0xffffff, paint: true, at: [0, 0.02, 0], scale: [1.45, 0.03, 1.45] }).add(f.tube, { color: CREAM, at: [0, 0.03, 0], scale: [1.1, 0.035, 1.1] }).add(f.tube, { color: 0xffffff, paint: true, at: [0, 0.04, 0], scale: [0.7, 0.04, 0.7] }).build(),
  bookshelf: () => { const s = start().add(f.box, { color: 0xffffff, paint: true, at: [0, 1.15, -0.1], scale: [1.86, 2.3, 0.6] }); for (let row = 0; row < 3; row++) for (let i = 0; i < 6; i++) s.add(f.slab, { color: [ROSE, SKY, GOLD, 0x8ed0a0, CREAM, 0xb9a8ff][(i + row * 2) % 6], at: [-0.66 + i * 0.26, 0.52 + row * 0.68, 0.16], scale: [0.2, 0.44 + ((i * 7 + row) % 3) * 0.05, 0.24] }); return s.build(); },
  floorlamp: () => start().add(f.tube, { color: WOOD, at: [0, 0.05, 0], scale: [0.28, 0.1, 0.28] }).add(f.stick, { color: WOOD, at: [0, 0.8, 0], scale: [0.045, 1.5, 0.045] }).add(f.taper, { color: LAMP, top: 0xfff6dc, glow: 0.8, at: [0, 1.72, 0], scale: [0.4, 0.5, 0.4] }).build(),
  stove: () => start().add(f.box, { color: 0xffffff, paint: true, at: [0, 0.55, 0], scale: [1.84, 1.1, 0.86] }).add(f.box, { color: CREAM, at: [0, 1.12, 0], scale: [1.9, 0.1, 0.9] }).add(f.box, { color: DARK, at: [-0.4, 0.55, 0.4], scale: [0.8, 0.6, 0.1] }).add(f.tube, { color: 0xff7f8f, at: [-0.42, 1.32, 0], scale: [0.3, 0.32, 0.3] }).add(f.tube, { color: DARK, at: [0.45, 1.2, 0], scale: [0.28, 0.06, 0.28] }).add(f.blob, { color: GOLD, at: [0.35, 0.86, 0.42], scale: 0.07 }).add(f.blob, { color: GOLD, at: [0.62, 0.86, 0.42], scale: 0.07 }).build(),
  jukebox: () => start().add(f.box, { color: 0xd96a86, at: [0, 0.6, 0], scale: [0.92, 1.2, 0.66] }).add(f.tube, { color: 0xffb8cc, glow: 0.7, at: [0, 1.2, 0], scale: [0.46, 0.6, 0.46], turn: [1.57, 0, 0] }).add(f.tube, { color: SKY, glow: 0.8, at: [0, 1.2, 0.29], scale: [0.3, 0.06, 0.3], turn: [1.57, 0, 0] }).add(f.box, { color: CREAM, at: [0, 0.5, 0.32], scale: [0.6, 0.5, 0.08] }).add(f.blob, { color: GOLD, glow: 0.6, at: [0, 0.88, 0.36], scale: [0.26, 0.05, 0.05] }).build(),
  mirror: () => start().add(f.tube, { color: GOLD, at: [0, 1.15, 0], scale: [0.46, 0.12, 0.8], turn: [1.57, 0, 0] }).add(f.tube, { color: 0xdff2ff, at: [0, 1.15, 0.05], scale: [0.36, 0.08, 0.68], turn: [1.57, 0, 0] }).add(f.box, { color: GOLD, at: [0, 0.14, 0], scale: [0.66, 0.24, 0.42] }).build(),
  piano: () => start().add(f.box, { color: 0xffffff, paint: true, at: [0, 0.8, -0.14], scale: [1.86, 1.6, 0.5] }).add(f.box, { color: 0xffffff, paint: true, at: [0, 0.74, 0.2], scale: [1.86, 0.18, 0.52] }).add(f.slab, { color: 0xffffff, at: [0, 0.85, 0.24], scale: [1.64, 0.05, 0.32] }).add(f.slab, { color: DARK, at: [0, 0.89, 0.16], scale: [1.5, 0.05, 0.14] }).add(f.box, { color: CREAM, at: [0, 1.25, 0.13], scale: [0.6, 0.4, 0.05] }).build(),
  guitar: () => start().add(f.ball, { color: 0xe0a060, at: [0, 0.42, 0], scale: [0.36, 0.34, 0.13] }).add(f.ball, { color: 0xe0a060, at: [0, 0.78, 0], scale: [0.27, 0.25, 0.12] }).add(f.tube, { color: DARK, at: [0, 0.6, 0.1], scale: [0.1, 0.05, 0.1], turn: [1.57, 0, 0] }).add(f.box, { color: 0x6d4a3c, at: [0, 1.3, 0], scale: [0.11, 0.85, 0.09] }).add(f.box, { color: 0x6d4a3c, at: [0, 1.76, 0], scale: [0.2, 0.22, 0.09] }).add(f.box, { color: DARK, at: [0, 0.07, 0], scale: [0.5, 0.14, 0.4] }).build(),
  microphone: () => start().add(f.tube, { color: DARK, at: [0, 0.05, 0], scale: [0.3, 0.1, 0.3] }).add(f.stick, { color: 0xc9d2e4, at: [0, 0.75, 0], scale: [0.04, 1.4, 0.04] }).add(f.tube, { color: ROSE, at: [0, 1.48, 0.06], scale: [0.09, 0.3, 0.09], turn: [0.5, 0, 0] }).add(f.ball, { color: 0xc9d2e4, at: [0, 1.64, 0.15], scale: 0.15 }).build(),
  speaker: () => start().add(f.box, { color: DARK, at: [0, 0.85, 0], scale: [0.84, 1.7, 0.7] }).add(f.tube, { color: 0x8d83a6, at: [0, 0.5, 0.35], scale: [0.3, 0.06, 0.3], turn: [1.57, 0, 0] }).add(f.tube, { color: ROSE, at: [0, 0.5, 0.38], scale: [0.14, 0.06, 0.14], turn: [1.57, 0, 0] }).add(f.tube, { color: 0x8d83a6, at: [0, 1.25, 0.35], scale: [0.2, 0.06, 0.2], turn: [1.57, 0, 0] }).build(),
  discoball: () => start().add(f.stick, { color: DARK, at: [0, 0.6, 0], scale: [0.05, 1.2, 0.05] }).add(f.tube, { color: DARK, at: [0, 0.05, 0], scale: [0.3, 0.1, 0.3] }).add(f.blob, { color: 0xb9c6ff, top: 0xffe8f4, glow: 0.7, at: [0, 1.5, 0], scale: 0.46 }).build(),
  arcade: () => start().add(f.box, { color: 0x6b7fd6, at: [0, 0.95, -0.08], scale: [0.88, 1.9, 0.66] }).add(f.box, { color: 0x8ff0ff, glow: 0.9, at: [0, 1.3, 0.25], scale: [0.64, 0.5, 0.08], turn: [-0.15, 0, 0] }).add(f.box, { color: GOLD, glow: 0.5, at: [0, 1.76, 0.24], scale: [0.74, 0.22, 0.12] }).add(f.box, { color: ROSE, at: [0, 0.88, 0.32], scale: [0.8, 0.12, 0.34] }).add(f.stick, { color: DARK, at: [-0.18, 1.02, 0.34], scale: [0.03, 0.22, 0.03] }).add(f.blob, { color: 0xff4d5e, at: [-0.18, 1.14, 0.34], scale: 0.07 }).build(),
  recordplayer: () => legs(start().add(f.box, { color: WOOD, at: [0, 0.72, 0], scale: [0.86, 0.3, 0.76] }).add(f.tube, { color: DARK, at: [0, 0.89, 0], scale: [0.32, 0.04, 0.32] }).add(f.tube, { color: ROSE, at: [0, 0.92, 0], scale: [0.11, 0.03, 0.11] }).add(f.stick, { color: GOLD, at: [0.3, 0.95, 0], scale: [0.02, 0.4, 0.02], turn: [1.4, 0, 0.3] }), 0.32, 0.26, 0.6).build(),
  weights: () => { const s = start().add(f.box, { color: DARK, at: [0, 0.35, 0], scale: [1.8, 0.12, 0.6] }).add(f.box, { color: DARK, at: [0, 0.85, -0.12], scale: [1.8, 0.12, 0.4] }); [-0.55, 0.05, 0.6].forEach((x, i) => s.add(f.tube, { color: [ROSE, SKY, GOLD][i], at: [x - 0.12, 0.56, 0], scale: [0.17, 0.14, 0.17], turn: [0, 0, 1.57] }).add(f.tube, { color: [ROSE, SKY, GOLD][i], at: [x + 0.12, 0.56, 0], scale: [0.17, 0.14, 0.17], turn: [0, 0, 1.57] }).add(f.tube, { color: [SKY, GOLD, ROSE][i], at: [x, 1.05, -0.1], scale: [0.15, 0.32, 0.15], turn: [0, 0, 1.57] })); return legs(s, 0.82, 0.2, 0.9, DARK).build(); },
  puzzlebox: () => { const s = start().add(f.box, { color: DARK, at: [0, 0.45, 0], scale: 0.84 }); [ROSE, SKY, GOLD, 0x8ed0a0].forEach((color, i) => s.add(f.box, { color, at: [i % 2 ? 0.19 : -0.19, i > 1 ? 0.64 : 0.27, 0.4], scale: [0.33, 0.33, 0.08] }).add(f.box, { color, at: [i % 2 ? 0.19 : -0.19, 0.86, i > 1 ? 0.19 : -0.19], scale: [0.33, 0.06, 0.33] })); return s.build(); },
  lightstick: () => start().add(f.tube, { color: 0xffffff, at: [0, 0.55, 0], scale: [0.16, 1.1, 0.16] }).add(f.tube, { color: ROSE, at: [0, 0.6, 0], scale: [0.18, 0.18, 0.18] }).add(f.ball, { color: 0xffc4d4, top: 0xcfdcff, glow: 0.9, at: [0, 1.55, 0], scale: 0.5 }).add(f.gem, { color: 0xffffff, glow: 1, at: [0, 1.55, 0.42], scale: [0.2, 0.22, 0.12] }).build(),
  streetlamp: () => lampPost(2.5),
  parasol: () => { const s = start().add(f.stick, { color: 0xffffff, at: [0, 1.15, 0], scale: [0.06, 2.3, 0.06] }).add(f.cone, { color: 0xf4eef2, at: [0, 2.33, 0], scale: [1.27, 0.6, 1.27] }); for (let i = 0; i < 10; i++) s.add(f.wedge, { color: 0xffffff, paint: i % 2 === 0, at: [0, 2.36, 0], scale: [1.32, 0.64, 1.32], turn: [0, i * Math.PI / 5, 0] }); return s.add(f.blob, { color: 0xffffff, at: [0, 2.7, 0], scale: 0.1 }).add(f.box, { color: SKY, at: [0.1, 0.05, 0.45], scale: [1.5, 0.06, 0.8] }).build(); },
  rod: () => start().add(f.stick, { color: 0x8c6248, top: PALE, at: [0, 0.8, 0], scale: [0.045, 1.7, 0.045] }).add(f.tube, { color: 0xffffff, at: [0, 0.12, 0], scale: [0.07, 0.34, 0.07] }).add(f.tube, { color: ROSE, at: [0.08, 0.36, 0], scale: [0.09, 0.07, 0.09], turn: [1.57, 0, 0] }).build(),
  fishshade: () => start().add(f.ball, { color: 0x3f6f96, at: [0, 0, 0], scale: [0.42, 0.02, 0.17] }).add(f.ball, { color: 0x3f6f96, at: [-0.46, 0, 0], scale: [0.14, 0.02, 0.2] }).build(),
  glowstick: () => start().add(f.tube, { color: 0xffffff, at: [0, 0.2, 0], scale: [0.06, 0.4, 0.06] }).add(f.ball, { color: 0xffffff, paint: true, glow: 1, at: [0, 0.56, 0], scale: 0.2 }).build(),
  banner: () => { const s = start(); for (const x of [-0.85, 0.85]) s.add(f.stick, { color: 0xffffff, at: [x, 1.1, 0], scale: [0.06, 2.2, 0.06] }).add(f.blob, { color: GOLD, at: [x, 2.26, 0], scale: 0.1 }); return s.add(f.box, { color: ROSE, top: 0xffd9e0, at: [0, 1.5, 0], scale: [1.66, 0.94, 0.06] }).add(f.gem, { color: SKY, top: 0xffffff, glow: 0.3, at: [0, 1.5, 0.05], scale: [0.27, 0.3, 0.07] }).add(f.pebble, { color: GOLD, at: [-0.52, 1.5, 0.05], scale: 0.08 }).add(f.pebble, { color: GOLD, at: [0.52, 1.5, 0.05], scale: 0.08 }).build(); },
  arch: () => { const s = start(); for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI; s.add(f.blob, { color: [ROSE, 0xffffff, SKY][i % 3], at: [Math.cos(a) * 1.25, 0.3 + Math.sin(a) * 2.25, 0], scale: i % 3 === 1 ? 0.24 : 0.31 }); } return s.add(f.gem, { color: SKY, top: 0xffffff, glow: 0.6, at: [0, 2.72, 0.2], scale: [0.3, 0.36, 0.16] }).build(); },
  neon17: () => {
    const s = start().add(f.box, { color: DARK, at: [0, 1.05, -0.06], scale: [1.86, 1.5, 0.16] }).add(f.box, { color: DARK, at: [0, 0.14, 0], scale: [1.3, 0.28, 0.5] });
    const bar = (x: number, y: number, w: number, h: number, color: number, turn = 0) => s.add(f.box, { color, glow: 1, at: [x, y, 0.07], scale: [w, h, 0.09], turn: [0, 0, turn] });
    bar(-0.42, 1.05, 0.14, 0.98, 0xffa9c6); bar(-0.55, 1.42, 0.3, 0.13, 0xffa9c6, 0.7);
    bar(0.3, 1.48, 0.66, 0.14, 0xa9c0ff); bar(0.36, 1, 0.14, 0.98, 0xa9c0ff, -0.36);
    return s.build();
  },
  pompoms: () => { const s = start().add(f.box, { color: PALE, at: [0, 0.3, 0], scale: [0.84, 0.6, 0.6] }); for (const [x, y, color] of [[-0.22, 0.82, SKY], [0.24, 0.86, ROSE], [0.02, 1.16, 0xb9c9ee]]) { s.add(f.blob, { color, top: 0xffffff, at: [x, y, 0], scale: 0.25 }); for (let i = 0; i < 6; i++) s.add(f.pebble, { color, at: [x + Math.cos(i * 1.05) * 0.2, y + Math.sin(i * 1.05) * 0.2, 0.1], scale: 0.11 }); } return s.build(); },
  photowall: () => { const s = start().add(f.box, { color: CREAM, at: [0, 1.1, -0.1], scale: [1.84, 1.7, 0.14] }); for (const x of [-0.7, 0.7]) s.add(f.box, { color: WOOD, at: [x, 0.2, -0.08], scale: [0.12, 0.5, 0.34] }); [ROSE, SKY, GOLD, 0x8ed0a0, 0xb9a8ff, 0xffb27a, 0x9fdbe8, ROSE].forEach((color, i) => { const x = -0.63 + (i % 4) * 0.42; const y = 1.48 - Math.floor(i / 4) * 0.72; s.add(f.slab, { color: 0xffffff, at: [x, y, 0], scale: [0.34, 0.54, 0.05], turn: [0, 0, (i % 3 - 1) * 0.06] }).add(f.slab, { color, at: [x, y + 0.05, 0.02], scale: [0.27, 0.36, 0.05], turn: [0, 0, (i % 3 - 1) * 0.06] }).add(f.pebble, { color: 0xffffff, at: [x, y + 0.03, 0.05], scale: [0.08, 0.09, 0.03] }); }); return s.build(); },
  trophy: () => start().add(f.box, { color: 0x6d4a3c, at: [0, 0.3, 0], scale: [0.62, 0.6, 0.62] }).add(f.box, { color: GOLD, at: [0, 0.32, 0.31], scale: [0.36, 0.2, 0.04] }).add(f.taper, { color: GOLD, at: [0, 0.76, 0], scale: [0.18, 0.36, 0.18] }).add(f.taper, { color: GOLD, top: 0xffeeb0, at: [0, 1.16, 0], scale: [0.44, 0.56, 0.44], turn: [Math.PI, 0, 0] }).add(f.ring, { color: GOLD, at: [-0.4, 1.2, 0], scale: [0.16, 0.2, 0.2] }).add(f.ring, { color: GOLD, at: [0.4, 1.2, 0], scale: [0.16, 0.2, 0.2] }).add(f.gem, { color: SKY, top: 0xffffff, glow: 0.5, at: [0, 1.62, 0], scale: [0.2, 0.27, 0.2] }).build(),
  cloudsofa: () => { const s = start(); [[-0.95, 0.42], [-0.35, 0.48], [0.3, 0.48], [0.95, 0.42]].forEach(([x, y]) => s.add(f.ball, { color: 0xe4ebfb, top: 0xffffff, at: [x, y, 0.06], scale: [0.48, 0.36, 0.46] })); [[-0.85, 0.95], [-0.2, 1.12], [0.45, 1.08], [0.98, 0.88]].forEach(([x, y]) => s.add(f.ball, { color: 0xe4ebfb, top: 0xffffff, at: [x, y, -0.26], scale: [0.44, 0.4, 0.28] })); return s.add(f.gem, { color: ROSE, top: 0xffffff, at: [0.72, 0.92, 0.16], scale: [0.18, 0.2, 0.1], turn: [0, 0, 0.2] }).build(); },
  boombox: () => start().add(f.box, { color: 0xe4e4e4, top: 0xffffff, paint: true, at: [0, 0.52, 0], scale: [1.7, 0.86, 0.5] }).add(f.tube, { color: DARK, at: [-0.52, 0.48, 0.25], scale: [0.29, 0.08, 0.29], turn: [1.57, 0, 0] }).add(f.tube, { color: ROSE, at: [-0.52, 0.48, 0.28], scale: [0.14, 0.08, 0.14], turn: [1.57, 0, 0] }).add(f.tube, { color: DARK, at: [0.52, 0.48, 0.25], scale: [0.29, 0.08, 0.29], turn: [1.57, 0, 0] }).add(f.tube, { color: ROSE, at: [0.52, 0.48, 0.28], scale: [0.14, 0.08, 0.14], turn: [1.57, 0, 0] }).add(f.box, { color: CREAM, at: [0, 0.4, 0.25], scale: [0.36, 0.3, 0.06] }).add(f.box, { color: GOLD, glow: 0.6, at: [0, 0.74, 0.25], scale: [0.4, 0.12, 0.06] }).add(f.box, { color: DARK, at: [0, 1.12, 0], scale: [1.1, 0.08, 0.1] }).add(f.box, { color: DARK, at: [-0.52, 1.02, 0], scale: [0.08, 0.24, 0.1] }).add(f.box, { color: DARK, at: [0.52, 1.02, 0], scale: [0.08, 0.24, 0.1] }).build(),
  crystalfence: () => start().add(f.box, { color: 0xffffff, at: [0, 0.34, 0], scale: [1.02, 0.1, 0.1] }).add(f.gem, { color: SKY, top: 0xf0f4ff, glow: 0.4, at: [-0.27, 0.46, 0], scale: [0.16, 0.46, 0.14] }).add(f.gem, { color: ROSE, top: 0xffeef2, glow: 0.4, at: [0.25, 0.4, 0], scale: [0.14, 0.38, 0.12] }).build(),
  balloons: () => { const s = start().add(f.box, { color: ROSE, at: [0, 0.14, 0], scale: [0.36, 0.28, 0.36] }); [[-0.3, 1.7, ROSE], [0.3, 1.8, SKY], [0, 2.2, 0xffffff], [0.05, 1.5, GOLD]].forEach(([x, y, color]) => s.add(f.stick, { color: 0xffffff, sway: 0.03, at: [x / 2, y / 2, 0], scale: [0.012, y - 0.2, 0.012], turn: [0, 0, -x / y] }).add(f.ball, { color, top: 0xffffff, sway: 0.03, at: [x, y, 0], scale: [0.28, 0.34, 0.28] })); return s.build(); },
  spark: () => { const s = start().add(f.pebble, { color: 0x9a7350, at: [0, 0.03, 0], scale: [0.36, 0.09, 0.3] }); [[0, 0.62, 0.2], [-0.27, 0.34, 0.11], [0.26, 0.4, 0.13]].forEach(([x, y, r]) => s.add(f.gem, { color: GOLD, top: 0xfff6d0, glow: 1, sway: 0.05, at: [x, y, 0.06], scale: [r * 0.62, r, r * 0.4] })); return s.build(); },
  bottle: () => start().add(f.tube, { color: 0x8fd3c0, top: 0xc9f0e4, at: [0, 0.2, 0], scale: [0.19, 0.6, 0.19], turn: [0, 0.5, 1.45] }).add(f.tube, { color: 0xa9e2d2, at: [0.4, 0.24, -0.2], scale: [0.08, 0.26, 0.08], turn: [0, 0.5, 1.45] }).add(f.tube, { color: 0xb9825a, at: [0.52, 0.26, -0.27], scale: [0.09, 0.1, 0.09], turn: [0, 0.5, 1.45] }).add(f.box, { color: CREAM, at: [-0.02, 0.24, 0.17], scale: [0.34, 0.2, 0.05], turn: [0, 0.5, 0.05] }).build(),
  stardrop: () => { const s = start().add(f.ball, { color: 0xffffff, paint: true, glow: 0.8, at: [0, 0.46, 0], scale: [0.2, 0.2, 0.13] }); for (let i = 0; i < 5; i++) { const a = i * 1.2566; s.add(f.cone, { color: 0xffffff, paint: true, glow: 0.8, at: [Math.sin(a) * 0.27, 0.46 + Math.cos(a) * 0.27, 0], scale: [0.15, 0.32, 0.1], turn: [0, 0, -a] }); } return s.build(); },
  starlamp: () => { const s = start().add(f.tube, { color: STONE, at: [0, 0.08, 0], scale: [0.3, 0.16, 0.3] }).add(f.stick, { color: 0xffffff, at: [0, 0.62, 0], scale: [0.05, 1, 0.05] }).add(f.ball, { color: 0xffe08a, glow: 1, at: [0, 1.42, 0], scale: [0.26, 0.26, 0.16] }); for (let i = 0; i < 5; i++) { const a = i * 1.2566; s.add(f.cone, { color: 0xffe08a, top: 0xfff6d0, glow: 1, at: [Math.sin(a) * 0.34, 1.42 + Math.cos(a) * 0.34, 0], scale: [0.19, 0.4, 0.12], turn: [0, 0, -a] }); } return s.build(); },
  moonseat: () => { const s = start(); for (let i = 0; i <= 12; i++) { const a = Math.PI * (0.98 + i * 0.087); const r = 0.13 + Math.sin((i / 12) * Math.PI) * 0.27; s.add(f.ball, { color: 0xffe08a, top: 0xfff3c0, glow: 0.35, at: [Math.cos(a) * 1.15, 1.42 + Math.sin(a) * 1.12, 0], scale: [r, r, r * 0.95] }); } return s.add(f.box, { color: 0xc3aef0, at: [0, 0.6, 0.02], scale: [1.3, 0.14, 0.62] }).build(); },
  telescope: () => { const s = start(); for (let i = 0; i < 3; i++) { const a = i * 2.094; s.add(f.stick, { color: WOOD, at: [Math.sin(a) * 0.2, 0.45, Math.cos(a) * 0.2], scale: [0.05, 0.95, 0.05], turn: [-Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4] }); } return s.add(f.tube, { color: SKY, top: 0xdfe8ff, at: [0, 1.12, 0], scale: [0.17, 0.95, 0.17], turn: [0.9, 0, -0.5] }).add(f.tube, { color: GOLD, at: [0.17, 1.4, 0.32], scale: [0.21, 0.14, 0.21], turn: [0.9, 0, -0.5] }).add(f.tube, { color: GOLD, at: [-0.17, 0.84, -0.32], scale: [0.11, 0.2, 0.11], turn: [0.9, 0, -0.5] }).build(); },
  startree: () => { const s = start().add(f.taper, { color: 0xe7e0f4, at: [0, 0.7, 0], scale: [0.2, 1.4, 0.2] }); [[0, 2.5, 0.95], [-0.62, 1.95, 0.6], [0.62, 2, 0.62]].forEach(([x, y, r]) => s.add(f.ball, { color: 0x8f86c9, top: 0xcdbdf5, sway: 0.012, at: [x, y, 0], scale: [r, r * 0.86, r * 0.9] })); for (let i = 0; i < 9; i++) s.add(f.gem, { color: 0xffe08a, top: 0xfff6d0, glow: 1, sway: 0.012, at: [Math.sin(i * 2.4) * 0.86, 1.65 + (i % 5) * 0.34, 0.62 + Math.cos(i * 1.7) * 0.2], scale: [0.09, 0.15, 0.07] }); return s.build(); },
  cake: () => { const s = start().add(f.tube, { color: 0xffffff, at: [0, 0.34, 0], scale: [0.44, 0.06, 0.44] }).add(f.tube, { color: 0xffffff, at: [0, 0.16, 0], scale: [0.14, 0.32, 0.14] }).add(f.tube, { color: ROSE, top: 0xffdbe0, at: [0, 0.52, 0], scale: [0.36, 0.32, 0.36] }).add(f.tube, { color: CREAM, at: [0, 0.78, 0], scale: [0.25, 0.22, 0.25] }); for (let i = 0; i < 3; i++) s.add(f.stick, { color: SKY, at: [(i - 1) * 0.12, 1, 0], scale: [0.025, 0.22, 0.025] }).add(f.gem, { color: GOLD, glow: 1, at: [(i - 1) * 0.12, 1.17, 0], scale: [0.04, 0.08, 0.04] }); return s.build(); },
  cloudfloor: () => { const s = start().add(f.tube, { color: 0xe9e4fb, top: 0xffffff, at: [0, -0.3, 0], scale: [7, 0.6, 5] }); for (let i = 0; i < 18; i++) { const a = i * 0.349; s.add(f.ball, { color: 0xd9d2f5, top: 0xffffff, at: [Math.cos(a) * 6.8, -0.4, Math.sin(a) * 4.8], scale: [1.25 + (i % 3) * 0.2, 0.7, 1.1] }); } return s.build(); },
  bowl: () => start().add(f.dome, { color: SKY, at: [0, 0.34, 0], scale: [0.4, 0.34, 0.4], turn: [Math.PI, 0, 0] }).add(f.dome, { color: 0xffffff, at: [0, 0.32, 0], scale: [0.35, 0.24, 0.35] }).build(),
  crown: () => { const s = start().add(f.tube, { color: GOLD, at: [0, 0.2, 0], scale: [0.36, 0.26, 0.36] }); for (let i = 0; i < 6; i++) s.add(f.cone, { color: GOLD, top: 0xfff0b0, at: [Math.cos(i * 1.047) * 0.3, 0.46, Math.sin(i * 1.047) * 0.3], scale: [0.11, 0.34, 0.11] }).add(f.blob, { color: ROSE, glow: 0.3, at: [Math.cos(i * 1.047) * 0.3, 0.66, Math.sin(i * 1.047) * 0.3], scale: 0.06 }); return s.build(); },
  snail: () => start().add(f.ball, { color: 0xe8c79a, at: [0.08, 0.14, 0], scale: [0.5, 0.14, 0.2] }).add(f.ball, { color: 0xffffff, paint: true, at: [-0.08, 0.42, 0], scale: [0.32, 0.32, 0.2] }).add(f.ball, { color: 0xffffff, at: [-0.08, 0.42, 0.1], scale: [0.17, 0.17, 0.14] }).add(f.stick, { color: 0xe8c79a, at: [0.48, 0.36, 0.06], scale: [0.03, 0.3, 0.03], turn: [0, 0, -0.2] }).add(f.stick, { color: 0xe8c79a, at: [0.4, 0.36, -0.06], scale: [0.03, 0.3, 0.03], turn: [0, 0, 0.1] }).build(),
  teacup: () => start().add(f.tube, { color: 0xffffff, at: [0, 0.07, 0], scale: [0.4, 0.05, 0.4] }).add(f.taper, { color: 0xffffff, at: [0, 0.3, 0], scale: [0.3, 0.42, 0.3], turn: [Math.PI, 0, 0] }).add(f.ring, { color: 0xffffff, at: [0.34, 0.32, 0], scale: [0.13, 0.13, 0.13] }).add(f.box, { color: SKY, at: [0, 0.28, 0.22], scale: [0.26, 0.07, 0.08] }).add(f.cone, { color: ROSE, at: [0, 0.4, 0.24], scale: [0.09, 0.16, 0.04] }).build(),
  marble: () => start().add(f.ball, { color: 0xffffff, paint: true, at: [0, 0.34, 0], scale: 0.32 }).add(f.ball, { color: 0xffffff, at: [-0.1, 0.46, 0.24], scale: [0.09, 0.06, 0.05] }).add(f.ring, { color: 0xffffff, at: [0, 0.34, 0], scale: [0.31, 0.31, 0.31], turn: [1.1, 0.5, 0] }).build(),
  whistle: () => start().add(f.tube, { color: 0xffffff, paint: true, at: [-0.08, 0.32, 0], scale: [0.24, 0.24, 0.24], turn: [1.57, 0, 0] }).add(f.box, { color: 0xffffff, paint: true, at: [0.24, 0.44, 0], scale: [0.44, 0.15, 0.2] }).add(f.ring, { color: ROSE, at: [-0.34, 0.42, 0], scale: [0.1, 0.1, 0.1] }).build(),
  oldkey: () => start().add(f.ring, { color: 0xffffff, paint: true, at: [0, 0.72, 0], scale: [0.19, 0.19, 0.24] }).add(f.stick, { color: 0xffffff, paint: true, at: [0, 0.3, 0], scale: [0.055, 0.56, 0.055] }).add(f.box, { color: 0xffffff, paint: true, at: [0.12, 0.1, 0], scale: [0.2, 0.09, 0.08] }).add(f.box, { color: 0xffffff, paint: true, at: [0.1, 0.24, 0], scale: [0.15, 0.08, 0.08] }).build(),
  compass: () => start().add(f.tube, { color: 0xffffff, paint: true, at: [0, 0.38, 0], scale: [0.36, 0.13, 0.36], turn: [1.3, 0, 0] }).add(f.tube, { color: CREAM, at: [0, 0.4, 0.05], scale: [0.29, 0.1, 0.29], turn: [1.3, 0, 0] }).add(f.gem, { color: 0xe2583e, at: [0.05, 0.46, 0.12], scale: [0.05, 0.22, 0.03], turn: [0, 0, -0.5] }).build(),
  locket: () => start().add(f.ring, { color: GOLD, at: [0, 0.76, 0], scale: [0.2, 0.2, 0.12] }).add(f.ball, { color: 0xffffff, paint: true, at: [-0.11, 0.42, 0], scale: [0.18, 0.2, 0.1] }).add(f.ball, { color: 0xffffff, paint: true, at: [0.11, 0.42, 0], scale: [0.18, 0.2, 0.1] }).add(f.cone, { color: 0xffffff, paint: true, at: [0, 0.2, 0], scale: [0.27, 0.34, 0.1], turn: [Math.PI, 0, 0] }).build(),
  musicbox: () => start().add(f.box, { color: 0xffffff, paint: true, at: [0, 0.2, 0], scale: [0.62, 0.38, 0.46] }).add(f.box, { color: 0xffffff, paint: true, at: [0, 0.54, -0.24], scale: [0.62, 0.42, 0.07], turn: [-0.25, 0, 0] }).add(f.tube, { color: GOLD, at: [0, 0.42, 0.02], scale: [0.13, 0.06, 0.13] }).add(f.ball, { color: ROSE, at: [0, 0.58, 0.02], scale: [0.08, 0.13, 0.08] }).add(f.blob, { color: GOLD, at: [0, 0.22, 0.24], scale: 0.05 }).build(),
  clockhand: () => start().add(f.box, { color: 0xffffff, paint: true, at: [0, 0.42, 0], scale: [0.09, 0.78, 0.06], turn: [0, 0, -0.5] }).add(f.cone, { color: 0xffffff, paint: true, at: [0.25, 0.84, 0], scale: [0.14, 0.26, 0.05], turn: [0, 0, -0.5] }).add(f.ring, { color: 0xffffff, paint: true, at: [-0.23, 0.05, 0], scale: [0.11, 0.11, 0.14] }).build(),
  idol: () => start().add(f.box, { color: STONE, at: [0, 0.08, 0], scale: [0.62, 0.16, 0.44] }).add(f.ball, { color: 0xffffff, paint: true, at: [0, 0.34, 0], scale: [0.3, 0.24, 0.24] }).add(f.ball, { color: 0xffffff, paint: true, at: [-0.15, 0.58, 0.04], scale: 0.11 }).add(f.ball, { color: 0xffffff, paint: true, at: [0.15, 0.58, 0.04], scale: 0.11 }).add(f.blob, { color: DARK, at: [-0.15, 0.58, 0.14], scale: 0.05 }).add(f.blob, { color: DARK, at: [0.15, 0.58, 0.14], scale: 0.05 }).add(f.box, { color: DARK, at: [0, 0.36, 0.23], scale: [0.24, 0.035, 0.04] }).build(),
  crownbit: () => start().add(f.cone, { color: 0xffffff, paint: true, at: [0, 0.4, 0], scale: [0.22, 0.62, 0.08] }).add(f.ball, { color: ROSE, glow: 0.4, at: [0, 0.74, 0], scale: 0.1 }).add(f.box, { color: 0xffffff, paint: true, at: [0, 0.1, 0], scale: [0.46, 0.13, 0.12], turn: [0, 0, 0.12] }).build(),
  bit: () => start().add(f.pebble, { color: 0xffffff, paint: true, glow: 0.4, at: [0, 0, 0], scale: 1 }).build(),
  ripple: () => start().add(f.hoop, { color: 0xffffff, glow: 0.5, at: [0, 0, 0], scale: 1, turn: [Math.PI / 2, 0, 0] }).build(),
  bang: () => start().add(f.taper, { color: 0xc4456a, top: 0xff6f91, glow: 0.6, at: [0, 0.42, 0], scale: [0.11, 0.5, 0.11], turn: [Math.PI, 0, 0] }).add(f.ball, { color: 0xe0557c, glow: 0.6, at: [0, 0.05, 0], scale: 0.1 }).build(),
  pickaxe: () => start().add(f.stick, { color: 0x8c6248, top: PALE, at: [0, 0.42, 0], scale: [0.055, 1, 0.055] }).add(f.cone, { color: 0x98a2b8, top: 0xdfe6f2, at: [0.24, 0.86, 0], scale: [0.1, 0.5, 0.1], turn: [0, 0, -1.85] }).add(f.cone, { color: 0x98a2b8, top: 0xdfe6f2, at: [-0.24, 0.86, 0], scale: [0.1, 0.5, 0.1], turn: [0, 0, 1.85] }).add(f.box, { color: 0x7f8aa3, at: [0, 0.9, 0], scale: [0.18, 0.18, 0.16] }).build(),
  shovel: () => start().add(f.stick, { color: 0x8c6248, top: PALE, at: [0, 0.75, 0], scale: [0.05, 0.95, 0.05] }).add(f.tube, { color: ROSE, at: [0, 1.24, 0], scale: [0.06, 0.32, 0.06], turn: [0, 0, 1.57] }).add(f.box, { color: 0x98a2b8, top: 0xdfe6f2, at: [0, 0.24, 0], scale: [0.32, 0.34, 0.07] }).add(f.cone, { color: 0x98a2b8, at: [0, 0.03, 0], scale: [0.16, 0.18, 0.05], turn: [Math.PI, 0, 0] }).build(),
  watercan: () => start().add(f.tube, { color: 0x7fc4e0, top: 0xbfe8f5, at: [0, 0.05, 0], scale: [0.2, 0.34, 0.2] }).add(f.stick, { color: 0x7fc4e0, top: 0xbfe8f5, at: [0.32, 0.08, 0], scale: [0.045, 0.42, 0.045], turn: [0, 0, -0.95] }).add(f.taper, { color: 0xffffff, at: [0.5, 0.21, 0], scale: [0.1, 0.09, 0.1], turn: [0, 0, 2.2] }).add(f.ring, { color: 0xffffff, at: [-0.2, 0.12, 0], scale: [0.15, 0.15, 0.2] }).build(),
  bugnet: () => start().add(f.stick, { color: 0x8c6248, top: PALE, at: [0, 0.45, 0], scale: [0.045, 1.1, 0.045] }).add(f.hoop, { color: ROSE, at: [0, 1.25, 0], scale: [0.32, 0.32, 0.8] }).add(f.cone, { color: 0xffffff, top: 0xdff2ff, at: [-0.05, 1.25, -0.16], scale: [0.26, 0.4, 0.26], turn: [-1.57, 0, 0] }).build(),
  hammer: () => start().add(f.stick, { color: 0x8c6248, top: PALE, at: [0, 0.32, 0], scale: [0.05, 0.72, 0.05] }).add(f.box, { color: 0xe0557c, top: ROSE, at: [0, 0.7, 0], scale: [0.42, 0.22, 0.22] }).build(),
  openbook: () => start().add(f.box, { color: 0x6f8fd0, at: [-0.17, 0, 0], scale: [0.36, 0.05, 0.44], turn: [0.9, 0, 0.2] }).add(f.box, { color: 0x6f8fd0, at: [0.17, 0, 0], scale: [0.36, 0.05, 0.44], turn: [0.9, 0, -0.2] }).add(f.box, { color: CREAM, at: [-0.16, 0.04, 0.02], scale: [0.3, 0.05, 0.38], turn: [0.9, 0, 0.2] }).add(f.box, { color: CREAM, at: [0.16, 0.04, 0.02], scale: [0.3, 0.05, 0.38], turn: [0.9, 0, -0.2] }).build(),
  barbell: () => { const s = start().add(f.stick, { color: 0xcfd6e4, at: [0, 0, 0], scale: [0.05, 1.7, 0.05], turn: [0, 0, 1.57] }); for (const x of [-0.72, 0.72]) s.add(f.tube, { color: ROSE, at: [x, 0, 0], scale: [0.3, 0.14, 0.3], turn: [0, 0, 1.57] }).add(f.tube, { color: SKY, at: [x * 1.2, 0, 0], scale: [0.21, 0.12, 0.21], turn: [0, 0, 1.57] }); return s.build(); },
  pan: () => start().add(f.tube, { color: DARK, at: [0, 0, 0], scale: [0.27, 0.09, 0.27] }).add(f.tube, { color: 0xfff4e6, at: [0, 0.05, 0], scale: [0.19, 0.03, 0.19] }).add(f.ball, { color: GOLD, at: [0.02, 0.07, 0.02], scale: [0.08, 0.05, 0.08] }).add(f.stick, { color: 0x8c6248, at: [-0.44, 0.02, 0], scale: [0.045, 0.4, 0.045], turn: [0, 0, 1.57] }).build(),
  bobber: () => start().add(f.ball, { color: 0xffffff, top: 0xff4d5e, at: [0, 0.05, 0], scale: 0.18 }).build(),
};

const built = new Map<string, THREE.BufferGeometry>();
export function geometryOf(model: string) {
  let geometry = built.get(model);
  if (!geometry) {
    geometry = (MODELS[model] ?? MODELS.stone)();
    built.set(model, geometry);
  }
  return geometry;
}
