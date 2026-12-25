import type * as THREE from 'three';
import { building, CREAM, DARK, GOLD, LAMP, legs, PALE, ROSE, SKY, start, STONE, WOOD } from './kit.ts';
import { forms as f, type Sculpt } from './sculpt.ts';

const MINT = 0x8fd3b8;
const LILAC = 0xb9a8ff;
const INDIGO = 0x4b4678;
const INDIGO_TOP = 0x6f68a8;
const GLASS = 0xd9f0ff;
const PEACH = 0xffb896;

const paw = (s: Sculpt, x: number, y: number, z: number, k: number, color = ROSE, flat = false) => {
  if (flat) {
    s.add(f.blob, { color, at: [x, y, z + 0.08 * k], scale: [0.22 * k, 0.03, 0.18 * k] });
    for (const [ox, oz] of [[-0.24, -0.14], [-0.09, -0.24], [0.09, -0.24], [0.24, -0.14]]) {
      s.add(f.pebble, { color, at: [x + ox * k, y, z + oz * k], scale: [0.09 * k, 0.03, 0.11 * k] });
    }
    return s;
  }
  s.add(f.blob, { color, at: [x, y - 0.07 * k, z], scale: [0.22 * k, 0.18 * k, 0.07 * k] });
  for (const [ox, oy] of [[-0.24, 0.12], [-0.09, 0.22], [0.09, 0.22], [0.24, 0.12]]) {
    s.add(f.pebble, { color, at: [x + ox * k, y + oy * k, z], scale: [0.09 * k, 0.11 * k, 0.06 * k] });
  }
  return s;
};

const heart = (s: Sculpt, x: number, y: number, z: number, k: number, color = ROSE, flat = false) => {
  if (flat) {
    return s
      .add(f.pebble, { color, at: [x - 0.09 * k, y, z - 0.05 * k], scale: [0.12 * k, 0.03, 0.12 * k] })
      .add(f.pebble, { color, at: [x + 0.09 * k, y, z - 0.05 * k], scale: [0.12 * k, 0.03, 0.12 * k] })
      .add(f.cone, { color, at: [x, y, z + 0.08 * k], scale: [0.2 * k, 0.22 * k, 0.03], turn: [Math.PI / 2, 0, 0] });
  }
  return s
    .add(f.pebble, { color, at: [x - 0.1 * k, y + 0.06 * k, z], scale: [0.13 * k, 0.13 * k, 0.07 * k] })
    .add(f.pebble, { color, at: [x + 0.1 * k, y + 0.06 * k, z], scale: [0.13 * k, 0.13 * k, 0.07 * k] })
    .add(f.cone, { color, at: [x, y - 0.09 * k, z], scale: [0.21 * k, 0.25 * k, 0.07 * k], turn: [Math.PI, 0, 0] });
};

const bow = (s: Sculpt, x: number, y: number, z: number, k: number, color = ROSE, knot = GOLD) => s
  .add(f.cone, { color, at: [x - 0.16 * k, y, z], scale: [0.14 * k, 0.26 * k, 0.09 * k], turn: [0, 0, -Math.PI / 2] })
  .add(f.cone, { color, at: [x + 0.16 * k, y, z], scale: [0.14 * k, 0.26 * k, 0.09 * k], turn: [0, 0, Math.PI / 2] })
  .add(f.pebble, { color: knot, at: [x, y, z + 0.02 * k], scale: 0.08 * k });

const cabinet = (
  body: number,
  bodyTop: number,
  deck: number,
  screen: number,
  screenTop: number,
  marquee: number,
  marqueeGlow: number,
  joyA: number,
  joyB: number,
  extra: (s: Sculpt) => void,
) => {
  const s = start()
    .add(f.box, { color: body, top: bodyTop, at: [0, 1.12, -0.08], scale: [1.82, 2.24, 0.72] })
    .add(f.box, { color: body, top: bodyTop, at: [0, 2.18, 0.06], scale: [1.86, 0.44, 0.84] })
    .add(f.slab, { color: marquee, glow: marqueeGlow, at: [0, 2.18, 0.49], scale: [1.62, 0.34, 0.05] })
    .add(f.slab, { color: DARK, at: [0, 1.48, 0.26], scale: [1.54, 0.76, 0.08], turn: [-0.14, 0, 0] })
    .add(f.box, { color: screen, top: screenTop, glow: 0.9, at: [0, 1.48, 0.29], scale: [1.4, 0.64, 0.06], turn: [-0.14, 0, 0] })
    .add(f.box, { color: deck, at: [0, 0.96, 0.34], scale: [1.74, 0.14, 0.38] })
    .add(f.slab, { color: DARK, at: [0, 0.44, 0.28], scale: [0.68, 0.46, 0.06] })
    .add(f.slab, { color: GOLD, at: [-0.14, 0.46, 0.31], scale: [0.1, 0.16, 0.03] })
    .add(f.slab, { color: GOLD, at: [0.14, 0.46, 0.31], scale: [0.1, 0.16, 0.03] });
  for (const [jx, jc, bx1, bx2] of [[-0.54, joyA, -0.28, -0.12], [0.22, joyB, 0.48, 0.64]] as [number, number, number, number][]) {
    s.add(f.stick, { color: DARK, at: [jx, 1.1, 0.38], scale: [0.032, 0.22, 0.032] })
      .add(f.blob, { color: jc, at: [jx, 1.22, 0.38], scale: 0.075 })
      .add(f.pebble, { color: GOLD, at: [bx1, 1.04, 0.42], scale: [0.055, 0.035, 0.055] })
      .add(f.pebble, { color: jc, at: [bx2, 1.04, 0.36], scale: [0.055, 0.035, 0.055] });
  }
  extra(s);
  return s.build();
};

export const FITTINGS: Record<string, () => THREE.BufferGeometry> = {
  petshop: () => building(6, 4, 3, 0xeaf7ef, (s) => {
    for (let i = 0; i < 6; i++) {
      const x = -2.25 + i * 0.9;
      const color = i % 2 ? 0xffffff : ROSE;
      s.add(f.box, { color, at: [x, 2.58, 2.02], scale: [0.9, 0.12, 1.05], turn: [0.42, 0, 0] })
        .add(f.tube, { color, at: [x, 2.34, 2.48], scale: [0.45, 0.1, 0.2], turn: [Math.PI / 2, 0, 0] });
    }
    s.add(f.tube, { color: WOOD, top: PALE, at: [0, 3.82, 2.02], scale: [0.74, 0.14, 0.74], turn: [Math.PI / 2, 0, 0] })
      .add(f.tube, { color: CREAM, top: 0xffffff, glow: 0.75, at: [0, 3.82, 2.07], scale: [0.62, 0.12, 0.62], turn: [Math.PI / 2, 0, 0] });
    paw(s, 0, 3.8, 2.15, 1.15, ROSE);
    for (const side of [-1, 1]) {
      s.add(f.cone, { color: 0xe4e4e4, top: 0xffffff, paint: true, at: [side * 1.3, 5.34, 0.04], scale: [0.5, 0.85, 0.36], turn: [0.06, 0, -side * 0.18] })
        .add(f.blob, { color: 0xe4e4e4, top: 0xffffff, paint: true, at: [side * 1.36, 5.66, 0.06], scale: [0.18, 0.16, 0.14] })
        .add(f.cone, { color: ROSE, at: [side * 1.29, 5.28, 0.22], scale: [0.28, 0.5, 0.12], turn: [0.08, 0, -side * 0.18] });
    }
    s.add(f.box, { color: PALE, top: CREAM, at: [2.35, 0.38, 1.88], scale: [0.84, 0.72, 0.78] })
      .add(f.roof, { color: ROSE, top: 0xffd0d9, at: [2.35, 0.7, 1.88], scale: [0.98, 0.44, 0.88] })
      .add(f.box, { color: DARK, at: [2.35, 0.28, 2.26], scale: [0.36, 0.46, 0.08] })
      .add(f.taper, { color: SKY, at: [-1.2, 0.12, 1.94], scale: [0.24, 0.2, 0.24], turn: [Math.PI, 0, 0] })
      .add(f.blob, { color: WOOD, at: [-1.2, 0.21, 1.94], scale: [0.17, 0.08, 0.17] });
  }),

  arcadehall: () => building(7, 4, 3.2, 0xeee8ff, (s) => {
    s.add(f.box, { color: INDIGO, top: INDIGO_TOP, at: [0, 3.92, 2.08], scale: [3.6, 1.06, 0.22] })
      .add(f.box, { color: 0xf4ecff, top: 0xffffff, glow: 0.85, at: [0, 3.92, 2.16], scale: [3.22, 0.72, 0.12] })
      .add(f.gem, { color: SKY, top: 0xffffff, glow: 0.8, at: [0, 3.92, 2.25], scale: [0.26, 0.3, 0.1] })
      .add(f.gem, { color: GOLD, top: 0xfff5c0, glow: 0.8, at: [-0.82, 3.92, 2.25], scale: [0.16, 0.18, 0.08] })
      .add(f.gem, { color: ROSE, top: 0xffdfe5, glow: 0.8, at: [0.82, 3.92, 2.25], scale: [0.16, 0.18, 0.08] });
    const bulbColors = [ROSE, GOLD, SKY];
    for (let i = 0; i < 7; i++) {
      const bx = -1.56 + i * 0.52;
      s.add(f.pebble, { color: bulbColors[i % 3], glow: 0.9, at: [bx, 4.46, 2.2], scale: 0.1 })
        .add(f.pebble, { color: bulbColors[(i + 1) % 3], glow: 0.9, at: [bx, 3.38, 2.2], scale: 0.1 });
    }
    s.add(f.box, { color: DARK, at: [0, 5.26, 0.1], scale: [1.56, 0.34, 0.94] })
      .add(f.stick, { color: 0xd9e0ef, at: [-0.26, 5.82, 0.1], scale: [0.09, 0.82, 0.09], turn: [0.12, 0, -0.14] })
      .add(f.blob, { color: ROSE, top: 0xffd2da, at: [-0.32, 6.26, 0.16], scale: 0.32 })
      .add(f.tube, { color: GOLD, at: [0.28, 5.46, 0.24], scale: [0.18, 0.1, 0.18] })
      .add(f.tube, { color: SKY, at: [0.56, 5.46, -0.02], scale: [0.18, 0.1, 0.18] });
    s.add(f.box, { color: ROSE, top: 0xffc6d0, at: [2.88, 0.36, 1.9], scale: [0.76, 0.72, 0.66] })
      .add(f.slab, { color: GLASS, top: 0xffffff, at: [2.88, 0.98, 1.72], scale: [0.66, 0.58, 0.16] })
      .add(f.box, { color: LILAC, top: 0xded5ff, at: [2.88, 1.32, 1.9], scale: [0.8, 0.16, 0.7] })
      .add(f.stick, { color: 0xffffff, at: [2.56, 0.98, 2.18], scale: [0.035, 0.56, 0.035] })
      .add(f.stick, { color: 0xffffff, at: [3.2, 0.98, 2.18], scale: [0.035, 0.56, 0.035] })
      .add(f.pebble, { color: SKY, at: [2.72, 0.82, 1.96], scale: 0.13 })
      .add(f.pebble, { color: GOLD, at: [3.02, 0.82, 1.98], scale: 0.13 })
      .add(f.pebble, { color: MINT, at: [2.86, 0.96, 1.94], scale: 0.12 })
      .add(f.stick, { color: GOLD, at: [2.88, 1.18, 1.96], scale: [0.03, 0.18, 0.03] });
  }),

  petcounter: () => {
    const s = start()
      .add(f.box, { color: PALE, top: CREAM, at: [0, 0.48, 0], scale: [3.66, 0.94, 0.82] })
      .add(f.slab, { color: WOOD, at: [0, 0.08, 0.02], scale: [3.7, 0.16, 0.84] })
      .add(f.box, { color: CREAM, top: 0xffffff, at: [0, 1.0, 0.02], scale: [3.82, 0.12, 0.92] });
    paw(s, 0, 0.54, 0.43, 0.95, ROSE);
    s.add(f.box, { color: MINT, top: 0xc2eedc, at: [-1.1, 1.24, -0.02], scale: [0.68, 0.36, 0.52] })
      .add(f.slab, { color: DARK, at: [-1.1, 1.26, 0.24], scale: [0.46, 0.18, 0.08], turn: [-0.45, 0, 0] })
      .add(f.box, { color: LAMP, glow: 0.7, at: [-1.1, 1.5, -0.14], scale: [0.44, 0.2, 0.12] })
      .add(f.slab, { color: GOLD, at: [-1.1, 1.12, 0.25], scale: [0.22, 0.05, 0.05] });
    s.add(f.tube, { color: DARK, at: [0.22, 1.08, 0.1], scale: [0.16, 0.04, 0.16] })
      .add(f.dome, { color: GOLD, top: 0xfff0a6, at: [0.22, 1.09, 0.1], scale: [0.14, 0.12, 0.14] })
      .add(f.pebble, { color: GOLD, at: [0.22, 1.23, 0.1], scale: 0.035 });
    s.add(f.tube, { color: GLASS, top: 0xffffff, at: [1.14, 1.26, 0], scale: [0.2, 0.38, 0.2] })
      .add(f.tube, { color: ROSE, at: [1.14, 1.46, 0], scale: [0.22, 0.06, 0.22] })
      .add(f.pebble, { color: WOOD, at: [1.06, 1.38, 0.1], scale: [0.08, 0.06, 0.06] })
      .add(f.pebble, { color: PALE, at: [1.22, 1.4, 0.08], scale: [0.08, 0.06, 0.06] })
      .add(f.pebble, { color: WOOD, at: [1.14, 1.52, 0], scale: [0.06, 0.06, 0.06] });
    return s.build();
  },

  vettable: () => {
    const s = legs(
      start()
        .add(f.box, { color: 0xf4f7fc, top: 0xffffff, at: [0, 0.84, 0], scale: [1.82, 0.14, 0.88] })
        .add(f.box, { color: CREAM, at: [0, 0.28, 0], scale: [1.56, 0.08, 0.66] })
        .add(f.box, { color: MINT, top: 0xcff4e4, at: [-0.24, 0.94, 0], scale: [1.12, 0.08, 0.68] }),
      0.78,
      0.34,
      0.8,
      PALE,
    );
    s.add(f.stick, { color: DARK, at: [-0.54, 1.0, -0.06], scale: [0.025, 0.28, 0.025], turn: [1.57, 0, 0.5] })
      .add(f.stick, { color: DARK, at: [-0.36, 1.0, -0.14], scale: [0.025, 0.26, 0.025], turn: [1.57, 0, 1.35] })
      .add(f.stick, { color: SKY, at: [-0.22, 1.0, 0.04], scale: [0.028, 0.34, 0.028], turn: [1.57, 0, -0.35] })
      .add(f.pebble, { color: DARK, at: [-0.62, 1.01, 0.08], scale: 0.04 })
      .add(f.pebble, { color: DARK, at: [-0.46, 1.01, -0.22], scale: 0.04 });
    heart(s, -0.12, 1.01, 0.2, 0.72, ROSE, true);
    s.add(f.pebble, { color: GOLD, at: [-0.12, 1.03, 0.2], scale: [0.04, 0.02, 0.04] });
    s.add(f.box, { color: 0xffffff, at: [0.58, 1.07, 0], scale: [0.46, 0.32, 0.34] })
      .add(f.slab, { color: ROSE, at: [0.58, 1.26, 0], scale: [0.22, 0.05, 0.06] });
    heart(s, 0.58, 1.07, 0.18, 0.45, ROSE);
    return s.build();
  },

  foodshelf: () => {
    const s = start()
      .add(f.slab, { color: WOOD, at: [0, 1.1, -0.28], scale: [1.78, 2.16, 0.08] })
      .add(f.box, { color: WOOD, top: PALE, at: [-0.86, 1.1, 0], scale: [0.12, 2.2, 0.68] })
      .add(f.box, { color: WOOD, top: PALE, at: [0.86, 1.1, 0], scale: [0.12, 2.2, 0.68] })
      .add(f.box, { color: PALE, top: CREAM, at: [0, 2.16, 0], scale: [1.86, 0.12, 0.72] });
    for (const y of [0.14, 0.82, 1.48]) {
      s.add(f.slab, { color: PALE, at: [0, y, 0.02], scale: [1.66, 0.09, 0.64] });
    }
    for (const [x, c] of [[-0.44, SKY], [0.1, MINT], [0.54, PEACH]] as [number, number][]) {
      s.add(f.slab, { color: c, at: [x, 0.44, 0.06], scale: [0.36, 0.52, 0.28] })
        .add(f.slab, { color: CREAM, at: [x, 0.46, 0.21], scale: [0.22, 0.2, 0.03] })
        .add(f.slab, { color: c, at: [x, 0.72, 0.06], scale: [0.38, 0.06, 0.1] });
    }
    const tinColors = [ROSE, GOLD, SKY, MINT, LILAC];
    for (let i = 0; i < 5; i++) {
      const x = -0.6 + i * 0.3;
      s.add(f.tube, { color: tinColors[i], at: [x, 1.0, 0.08], scale: [0.12, 0.26, 0.12] })
        .add(f.tube, { color: STONE, at: [x, 1.14, 0.08], scale: [0.11, 0.03, 0.11] });
      if (i === 1 || i === 3) {
        s.add(f.tube, { color: tinColors[(i + 2) % 5], at: [x, 1.28, 0.08], scale: [0.11, 0.24, 0.11] });
      }
    }
    for (const [x, lid, fill] of [[-0.5, ROSE, WOOD], [0, GOLD, PALE], [0.5, SKY, PEACH]] as [number, number, number][]) {
      s.add(f.tube, { color: GLASS, top: 0xffffff, at: [x, 1.72, 0.08], scale: [0.16, 0.38, 0.16] })
        .add(f.tube, { color: fill, at: [x, 1.66, 0.08], scale: [0.12, 0.2, 0.12] })
        .add(f.tube, { color: lid, at: [x, 1.94, 0.08], scale: [0.18, 0.07, 0.18] });
    }
    return s.build();
  },

  petcushion: () => start()
    .add(f.ring, { color: 0xeaeaea, top: 0xffffff, paint: true, at: [0, 0.14, 0], scale: [0.39, 0.39, 0.62], turn: [Math.PI / 2, 0, 0] })
    .add(f.tube, { color: CREAM, top: 0xffffff, at: [0, 0.08, 0], scale: [0.36, 0.09, 0.36] })
    .add(f.pebble, { color: ROSE, at: [0, 0.16, 0.44], scale: [0.08, 0.06, 0.04] })
    .build(),

  pettree: () => start()
    .add(f.box, { color: PALE, top: CREAM, at: [0, 0.07, 0], scale: [0.84, 0.14, 0.84] })
    .add(f.tube, { color: 0xd4a46e, top: PALE, at: [0, 0.9, 0], scale: [0.11, 1.56, 0.11] })
    .add(f.tube, { color: WOOD, at: [0, 0.5, 0], scale: [0.125, 0.06, 0.125] })
    .add(f.tube, { color: WOOD, at: [0, 1.28, 0], scale: [0.125, 0.06, 0.125] })
    .add(f.tube, { color: CREAM, top: 0xffffff, at: [-0.14, 0.92, 0.08], scale: [0.34, 0.1, 0.34] })
    .add(f.tube, { color: ROSE, top: 0xffd2da, at: [-0.14, 0.98, 0.08], scale: [0.27, 0.04, 0.27] })
    .add(f.tube, { color: CREAM, top: 0xffffff, at: [0.04, 1.7, -0.02], scale: [0.39, 0.1, 0.39] })
    .add(f.ring, { color: ROSE, top: 0xffccd6, at: [0.04, 1.79, -0.02], scale: [0.35, 0.35, 0.48], turn: [Math.PI / 2, 0, 0] })
    .add(f.stick, { color: CREAM, at: [0.3, 1.44, 0.18], scale: [0.018, 0.44, 0.018] })
    .add(f.blob, { color: GOLD, top: 0xfff2a8, at: [0.3, 1.18, 0.18], scale: 0.11 })
    .build(),

  petbowl: () => {
    const s = start()
      .add(f.taper, { color: ROSE, top: 0xffcdd6, at: [0, 0.14, 0], scale: [0.35, 0.28, 0.35], turn: [Math.PI, 0, 0] })
      .add(f.tube, { color: DARK, at: [0, 0.25, 0], scale: [0.28, 0.05, 0.28] })
      .add(f.blob, { color: WOOD, top: PALE, at: [0, 0.26, 0], scale: [0.24, 0.09, 0.24] });
    for (const [x, z, y] of [[-0.1, 0.06, 0.31], [0.1, 0.04, 0.32], [0, -0.09, 0.31], [0.02, 0.1, 0.3], [-0.07, -0.04, 0.33]]) {
      s.add(f.pebble, { color: PALE, top: 0xf4cfa0, at: [x, y, z], scale: [0.07, 0.05, 0.07] });
    }
    return s.add(f.pebble, { color: CREAM, at: [0, 0.14, 0.33], scale: [0.08, 0.05, 0.04] }).build();
  },

  petball: () => start()
    .add(f.dome, { color: ROSE, top: 0xffd0da, at: [0, 0.25, 0], scale: 0.25, turn: [0, 0, 0.45] })
    .add(f.dome, { color: SKY, top: 0xc2d6f5, at: [0, 0.25, 0], scale: 0.25, turn: [Math.PI, 0, 0.45] })
    .add(f.gem, { color: GOLD, top: 0xfff3b0, at: [-0.08, 0.35, 0.22], scale: [0.06, 0.06, 0.03] })
    .add(f.gem, { color: CREAM, at: [0.1, 0.17, 0.22], scale: [0.05, 0.05, 0.03] })
    .build(),

  tosscabinet: () => cabinet(0x7d9ed4, 0xb2cbf2, CREAM, 0x9feaff, 0xe8fbff, 0xebf6ff, 0.8, ROSE, GOLD, (s) => {
    s.add(f.pebble, { color: CREAM, top: 0xffffff, at: [-0.46, 2.24, 0.54], scale: 0.09 })
      .add(f.pebble, { color: GOLD, glow: 0.8, at: [-0.22, 2.3, 0.53], scale: 0.035 })
      .add(f.pebble, { color: GOLD, glow: 0.8, at: [0.02, 2.31, 0.53], scale: 0.035 })
      .add(f.pebble, { color: GOLD, glow: 0.8, at: [0.24, 2.25, 0.53], scale: 0.035 })
      .add(f.taper, { color: ROSE, top: 0xffccd6, at: [0.46, 2.15, 0.54], scale: [0.11, 0.2, 0.07], turn: [Math.PI, 0, 0] })
      .add(f.slab, { color: DARK, at: [0.46, 2.25, 0.55], scale: [0.18, 0.04, 0.05] })
      .add(f.taper, { color: ROSE, at: [0.32, 1.38, 0.34], scale: [0.11, 0.18, 0.04], turn: [Math.PI - 0.14, 0, 0] })
      .add(f.pebble, { color: 0xffffff, at: [-0.28, 1.56, 0.34], scale: [0.08, 0.08, 0.03] })
      .add(f.pebble, { color: GOLD, at: [0.02, 1.62, 0.34], scale: [0.04, 0.04, 0.02] });
  }),

  bumpcabinet: () => cabinet(0xe68fa0, 0xffc0cc, SKY, 0xffdbe3, 0xfff4f7, 0xfff0f4, 0.8, GOLD, SKY, (s) => {
    s.add(f.blob, { color: SKY, top: 0xc8daf7, at: [-0.3, 2.17, 0.55], scale: [0.15, 0.14, 0.08] })
      .add(f.pebble, { color: SKY, at: [-0.39, 2.29, 0.55], scale: [0.05, 0.06, 0.05] })
      .add(f.pebble, { color: SKY, at: [-0.22, 2.29, 0.55], scale: [0.05, 0.06, 0.05] })
      .add(f.blob, { color: PEACH, top: 0xffe2cc, at: [0.3, 2.17, 0.55], scale: [0.15, 0.14, 0.08] })
      .add(f.pebble, { color: PEACH, at: [0.22, 2.29, 0.55], scale: [0.05, 0.06, 0.05] })
      .add(f.pebble, { color: PEACH, at: [0.39, 2.29, 0.55], scale: [0.05, 0.06, 0.05] })
      .add(f.gem, { color: GOLD, top: 0xfff6b8, glow: 0.85, at: [0, 2.19, 0.57], scale: [0.12, 0.15, 0.06] })
      .add(f.gem, { color: GOLD, top: 0xfff6b8, glow: 0.85, at: [0, 2.19, 0.57], scale: [0.15, 0.07, 0.06] })
      .add(f.tube, { color: SKY, at: [0, 1.44, 0.33], scale: [0.36, 0.03, 0.22], turn: [1.43, 0, 0] })
      .add(f.pebble, { color: ROSE, at: [-0.16, 1.5, 0.35], scale: [0.1, 0.1, 0.04] })
      .add(f.pebble, { color: PEACH, at: [0.16, 1.5, 0.35], scale: [0.1, 0.1, 0.04] })
      .add(f.gem, { color: GOLD, at: [0, 1.54, 0.36], scale: [0.06, 0.08, 0.03] });
  }),

  hushfallcabinet: () => cabinet(INDIGO, INDIGO_TOP, LILAC, 0xc3a8ff, 0xeadfff, 0x352f59, 0.45, GOLD, SKY, (s) => {
    for (let i = 0; i < 4; i++) {
      const a = Math.PI * (0.65 + i * 0.24);
      s.add(f.pebble, { color: GOLD, top: 0xfff3b0, glow: 0.9, at: [-0.46 + Math.cos(a) * 0.14, 2.18 + Math.sin(a) * 0.14, 0.54], scale: [0.065, 0.065, 0.04] });
    }
    s.add(f.gem, { color: SKY, top: 0xffffff, glow: 0.9, at: [0.12, 2.18, 0.55], scale: [0.13, 0.16, 0.07] })
      .add(f.gem, { color: GOLD, top: 0xfff6c8, glow: 0.9, at: [0.5, 2.26, 0.54], scale: [0.07, 0.08, 0.04] })
      .add(f.gem, { color: ROSE, top: 0xffe4ec, glow: 0.9, at: [0.64, 2.1, 0.54], scale: [0.06, 0.07, 0.04] })
      .add(f.gem, { color: GOLD, top: 0xfff6c8, glow: 0.9, at: [-0.14, 2.28, 0.54], scale: [0.055, 0.065, 0.04] })
      .add(f.gem, { color: 0xffffff, glow: 0.9, at: [0, 1.48, 0.34], scale: [0.13, 0.16, 0.04] })
      .add(f.gem, { color: GOLD, glow: 0.9, at: [-0.34, 1.6, 0.34], scale: [0.06, 0.08, 0.03] })
      .add(f.gem, { color: GOLD, glow: 0.9, at: [0.34, 1.4, 0.34], scale: [0.06, 0.08, 0.03] });
  }),

  prizecounter: () => {
    const s = start()
      .add(f.box, { color: ROSE, top: 0xffc6d0, at: [0, 0.26, 0], scale: [2.76, 0.52, 0.84] })
      .add(f.slab, { color: CREAM, at: [0, 0.52, 0], scale: [2.82, 0.08, 0.88] })
      .add(f.slab, { color: 0xe6f4ff, at: [0, 0.57, 0], scale: [2.66, 0.04, 0.74] })
      .add(f.slab, { color: 0xdff0ff, top: 0xf6fbff, at: [0, 0.84, -0.36], scale: [2.7, 0.54, 0.06] });
    for (const x of [-1.34, 1.34]) {
      for (const z of [-0.36, 0.38]) {
        s.add(f.stick, { color: 0xffffff, at: [x, 0.82, z], scale: [0.035, 0.54, 0.035] });
      }
    }
    s.add(f.slab, { color: 0xffffff, at: [0, 1.09, 0.38], scale: [2.74, 0.05, 0.06] })
      .add(f.slab, { color: 0xffffff, at: [0, 1.09, -0.36], scale: [2.74, 0.05, 0.06] })
      .add(f.slab, { color: 0xffffff, at: [-1.34, 1.09, 0.01], scale: [0.06, 0.05, 0.78] })
      .add(f.slab, { color: 0xffffff, at: [1.34, 1.09, 0.01], scale: [0.06, 0.05, 0.78] });
    s.add(f.blob, { color: ROSE, top: 0xffd2da, at: [-0.88, 0.72, 0.02], scale: [0.16, 0.14, 0.14] })
      .add(f.blob, { color: ROSE, top: 0xffd2da, at: [-0.88, 0.9, 0.04], scale: 0.13 })
      .add(f.pebble, { color: ROSE, at: [-0.98, 1.0, 0.04], scale: 0.05 })
      .add(f.pebble, { color: ROSE, at: [-0.78, 1.0, 0.04], scale: 0.05 })
      .add(f.pebble, { color: DARK, at: [-0.92, 0.91, 0.16], scale: 0.022 })
      .add(f.pebble, { color: DARK, at: [-0.84, 0.91, 0.16], scale: 0.022 });
    s.add(f.blob, { color: SKY, top: 0xd0e2ff, at: [-0.28, 0.74, 0.02], scale: [0.16, 0.16, 0.14] })
      .add(f.pebble, { color: SKY, at: [-0.35, 0.96, 0.02], scale: [0.05, 0.12, 0.04] })
      .add(f.pebble, { color: SKY, at: [-0.21, 0.96, 0.02], scale: [0.05, 0.12, 0.04] });
    s.add(f.slab, { color: CREAM, at: [0.3, 0.64, 0.02], scale: [0.46, 0.12, 0.34] })
      .add(f.gem, { color: SKY, top: 0xffffff, glow: 0.45, at: [0.22, 0.85, 0.02], scale: [0.13, 0.18, 0.13] })
      .add(f.gem, { color: GOLD, top: 0xfff5c0, glow: 0.45, at: [0.42, 0.79, 0.08], scale: [0.09, 0.13, 0.09] });
    s.add(f.slab, { color: LILAC, at: [0.92, 0.74, 0.02], scale: [0.34, 0.3, 0.34] })
      .add(f.slab, { color: ROSE, at: [0.92, 0.74, 0.02], scale: [0.36, 0.08, 0.36] })
      .add(f.slab, { color: GOLD, at: [0.92, 0.74, 0.02], scale: [0.08, 0.32, 0.36] })
      .add(f.slab, { color: GOLD, at: [0.92, 0.74, 0.02], scale: [0.36, 0.32, 0.08] });
    bow(s, 0.92, 0.94, 0.04, 0.55, GOLD, ROSE);
    return s.build();
  },

  gachapon: () => {
    const s = start()
      .add(f.box, { color: ROSE, top: 0xffc4cf, at: [0, 0.38, 0], scale: [0.68, 0.76, 0.64] })
      .add(f.slab, { color: CREAM, at: [0, 0.42, 0.31], scale: [0.48, 0.56, 0.06] })
      .add(f.tube, { color: GOLD, at: [0, 0.54, 0.35], scale: [0.11, 0.06, 0.11], turn: [Math.PI / 2, 0, 0] })
      .add(f.slab, { color: 0xffffff, at: [0, 0.54, 0.38], scale: [0.18, 0.045, 0.04] })
      .add(f.slab, { color: DARK, at: [0, 0.24, 0.33], scale: [0.24, 0.18, 0.06] })
      .add(f.tube, { color: GLASS, top: 0xffffff, at: [0, 0.79, 0], scale: [0.34, 0.08, 0.34] })
      .add(f.blob, { color: 0xdff4ff, top: 0xffffff, at: [0, 1.08, 0], scale: [0.28, 0.27, 0.28] });
    const colors = [ROSE, SKY, GOLD, MINT, LILAC, PEACH];
    for (let i = 0; i < 8; i++) {
      const a = i * (Math.PI / 4);
      s.add(f.pebble, { color: colors[i % 6], top: 0xffffff, at: [Math.cos(a) * 0.23, 0.94, Math.sin(a) * 0.23], scale: 0.1 });
    }
    for (let i = 0; i < 6; i++) {
      const a = i * (Math.PI / 3) + 0.3;
      s.add(f.pebble, { color: colors[(i + 2) % 6], top: 0xffffff, at: [Math.cos(a) * 0.2, 1.13, Math.sin(a) * 0.2], scale: 0.1 });
    }
    for (let i = 0; i < 3; i++) {
      const a = i * 2.094;
      s.add(f.pebble, { color: colors[(i + 4) % 6], top: 0xffffff, at: [Math.cos(a) * 0.1, 1.27, Math.sin(a) * 0.1], scale: 0.095 });
    }
    return s
      .add(f.ring, { color: 0xeaf7ff, top: 0xffffff, at: [0, 1.08, 0], scale: [0.33, 0.33, 0.18] })
      .add(f.dome, { color: ROSE, top: 0xffd2da, at: [0, 1.34, 0], scale: [0.24, 0.14, 0.24] })
      .add(f.pebble, { color: GOLD, at: [0, 1.49, 0], scale: 0.06 })
      .build();
  },

  tossbin: () => {
    const s = start()
      .add(f.taper, { color: SKY, top: 0xc2d6f5, at: [0, 0.48, 0], scale: [0.44, 0.94, 0.44], turn: [Math.PI, 0, 0] })
      .add(f.ring, { color: CREAM, top: 0xffffff, at: [0, 0.95, 0], scale: [0.42, 0.42, 0.44], turn: [Math.PI / 2, 0, 0] })
      .add(f.tube, { color: 0x352d42, top: DARK, at: [0, 0.9, 0], scale: [0.37, 0.08, 0.37] });
    bow(s, 0, 0.62, 0.4, 0.85, ROSE, GOLD);
    return s.build();
  },

  paperball: () => start()
    .add(f.pebble, { color: 0xe8dfd0, top: 0xfffaf2, at: [0, 0, 0], scale: [0.18, 0.17, 0.18], turn: [0.2, 0.4, 0.1] })
    .add(f.pebble, { color: 0xf4ece0, top: 0xffffff, at: [0.02, 0.02, 0.01], scale: [0.17, 0.16, 0.15], turn: [1.1, 0.8, 0.5] })
    .add(f.pebble, { color: 0xdfd4c2, top: CREAM, at: [-0.02, -0.01, -0.01], scale: [0.16, 0.17, 0.15], turn: [2.1, 0.3, 1.4] })
    .add(f.pebble, { color: 0xd6cab6, at: [0.04, 0.04, 0.09], scale: [0.08, 0.03, 0.07], turn: [0.5, 0.2, 0.7] })
    .add(f.pebble, { color: 0xd6cab6, at: [-0.06, -0.03, 0.08], scale: [0.07, 0.03, 0.06], turn: [-0.4, 0.6, -0.5] })
    .build(),

  deskfan: () => {
    const s = start()
      .add(f.tube, { color: ROSE, top: 0xffcdd6, at: [0, 0.06, 0], scale: [0.34, 0.12, 0.34] })
      .add(f.pebble, { color: CREAM, at: [0.14, 0.13, 0.1], scale: [0.04, 0.025, 0.04] })
      .add(f.pebble, { color: GOLD, at: [0.14, 0.13, -0.02], scale: [0.04, 0.025, 0.04] })
      .add(f.taper, { color: CREAM, top: 0xffffff, at: [-0.06, 0.42, 0], scale: [0.09, 0.64, 0.09] })
      .add(f.blob, { color: ROSE, top: 0xffd0da, at: [-0.14, 0.86, 0], scale: [0.22, 0.18, 0.18] })
      .add(f.ring, { color: ROSE, top: 0xffcdd6, at: [0.08, 0.86, 0], scale: [0.4, 0.4, 0.42], turn: [0, Math.PI / 2, 0] })
      .add(f.tube, { color: CREAM, at: [0.14, 0.86, 0], scale: [0.1, 0.08, 0.1], turn: [0, 0, Math.PI / 2] });
    for (let i = 0; i < 4; i++) {
      const a = i * (Math.PI / 2) + 0.4;
      s.add(f.pebble, { color: SKY, top: 0xd4e4ff, at: [0.08, 0.86 + Math.cos(a) * 0.21, Math.sin(a) * 0.21], scale: [0.04, 0.16, 0.11], turn: [a, 0.25, 0] })
        .add(f.stick, { color: ROSE, at: [0.17, 0.86, 0], scale: [0.018, 0.78, 0.018], turn: [i * (Math.PI / 4), 0, 0] });
    }
    return s.build();
  },

  windsock: () => {
    const s = start()
      .add(f.tube, { color: STONE, top: 0xd6dce8, at: [-0.42, 0.06, 0], scale: [0.2, 0.12, 0.2] })
      .add(f.stick, { color: 0xffffff, at: [-0.42, 0.9, 0], scale: [0.045, 1.8, 0.045] })
      .add(f.blob, { color: GOLD, top: 0xfff3b0, at: [-0.42, 1.82, 0], scale: 0.09 })
      .add(f.stick, { color: CREAM, at: [-0.33, 1.72, 0.06], scale: [0.015, 0.24, 0.015], turn: [0.2, 0, -1.05] })
      .add(f.stick, { color: CREAM, at: [-0.33, 1.54, -0.06], scale: [0.015, 0.24, 0.015], turn: [-0.2, 0, -1.8] });
    for (let i = 0; i < 5; i++) {
      const r = 0.18 - i * 0.022;
      s.add(f.taper, {
        color: i % 2 ? 0xffffff : ROSE,
        top: i % 2 ? 0xffffff : 0xffcfd8,
        sway: 0.04,
        at: [-0.18 + i * 0.18, 1.62 - i * 0.045, 0],
        scale: [r, 0.21, r],
        turn: [0, 0, -Math.PI / 2 - 0.14],
      });
    }
    return s
      .add(f.slab, { color: ROSE, sway: 0.06, at: [0.68, 1.4, 0.04], scale: [0.22, 0.05, 0.03], turn: [0, 0, -0.18] })
      .add(f.slab, { color: 0xffffff, sway: 0.06, at: [0.66, 1.34, -0.04], scale: [0.2, 0.05, 0.03], turn: [0, 0, -0.26] })
      .build();
  },

  bookblock: () => {
    const s = start();
    const books: [number, number, number, number, number, number][] = [
      [0.14, 1.38, 0.27, 0.68, 0, SKY],
      [0.415, 1.32, 0.27, 0.65, 0.06, ROSE],
      [0.69, 1.28, 0.27, 0.64, -0.07, MINT],
      [0.965, 1.22, 0.27, 0.62, 0.04, LILAC],
    ];
    for (const [y, w, h, d, ry, color] of books) {
      s.add(f.slab, { color, at: [0, y + h * 0.41, 0], scale: [w, h * 0.18, d], turn: [0, ry, 0] })
        .add(f.slab, { color, at: [0, y - h * 0.41, 0], scale: [w, h * 0.18, d], turn: [0, ry, 0] })
        .add(f.slab, { color: CREAM, at: [0, y, 0.03], scale: [w - 0.08, h * 0.66, d - 0.08], turn: [0, ry, 0] })
        .add(f.box, { color, at: [0, y, -d * 0.44], scale: [w, h, 0.12], turn: [0, ry, 0] })
        .add(f.slab, { color: GOLD, at: [0, y, d * 0.44], scale: [w * 0.14, h * 0.24, 0.04], turn: [0, ry, 0] });
    }
    return s.add(f.gem, { color: GOLD, top: 0xfff5c0, at: [0.34, 1.12, 0.1], scale: [0.12, 0.04, 0.14] }).build();
  },

  tossmat: () => {
    const s = start()
      .add(f.box, { color: CREAM, top: 0xfffaf2, at: [0, 0.04, 0], scale: [1.8, 0.08, 1.2] })
      .add(f.box, { color: SKY, top: 0xbdd2f2, at: [0, 0.046, 0], scale: [1.56, 0.08, 0.96] });
    paw(s, 0, 0.088, 0.04, 1.35, CREAM, true);
    return s.build();
  },

  bumpring: () => {
    const s = start()
      .add(f.tube, { color: STONE, top: CREAM, at: [0, 0.14, 0], scale: [2.24, 0.28, 1.46] })
      .add(f.tube, { color: SKY, top: 0xb8cef0, at: [0, 0.31, 0], scale: [2.16, 0.08, 1.42] })
      .add(f.gem, { color: 0xffffff, top: 0xf4f8ff, at: [0, 0.355, 0], scale: [0.56, 0.02, 0.66] })
      .add(f.gem, { color: ROSE, top: 0xffd2da, at: [0, 0.362, 0], scale: [0.32, 0.02, 0.38] });
    const count = 16;
    const rx = 2.24;
    const rz = 1.46;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const x = Math.cos(a) * rx;
      const z = Math.sin(a) * rz;
      const tx = -rx * Math.sin(a);
      const tz = rz * Math.cos(a);
      const turnY = Math.atan2(-tz, tx);
      const isRose = i % 2 === 0;
      s.add(f.blob, {
        color: isRose ? ROSE : CREAM,
        top: isRose ? 0xffcfd8 : 0xffffff,
        at: [x, 0.19, z],
        scale: [0.46, 0.17, 0.25],
        turn: [0, turnY, 0],
      });
    }
    return s.build();
  },

  bumppost: () => start()
    .add(f.tube, { color: DARK, at: [0, 0.05, 0], scale: [0.24, 0.1, 0.24] })
    .add(f.tube, { color: ROSE, top: 0xffccd6, at: [0, 0.56, 0], scale: [0.16, 0.94, 0.16] })
    .add(f.tube, { color: CREAM, top: 0xffffff, at: [0, 0.22, 0], scale: [0.19, 0.11, 0.19] })
    .add(f.tube, { color: CREAM, top: 0xffffff, at: [0, 0.88, 0], scale: [0.19, 0.11, 0.19] })
    .add(f.blob, { color: GOLD, top: 0xfff3b0, at: [0, 1.13, 0], scale: 0.15 })
    .build(),

  bumpgong: () => start()
    .add(f.box, { color: WOOD, at: [-0.68, 0.08, 0], scale: [0.22, 0.16, 0.58] })
    .add(f.box, { color: WOOD, at: [0.68, 0.08, 0], scale: [0.22, 0.16, 0.58] })
    .add(f.tube, { color: WOOD, top: PALE, at: [-0.68, 0.82, 0], scale: [0.085, 1.44, 0.085] })
    .add(f.tube, { color: WOOD, top: PALE, at: [0.68, 0.82, 0], scale: [0.085, 1.44, 0.085] })
    .add(f.box, { color: WOOD, top: PALE, at: [0, 1.56, 0], scale: [1.74, 0.16, 0.18] })
    .add(f.blob, { color: ROSE, top: 0xffcfd8, at: [-0.88, 1.62, 0], scale: [0.13, 0.11, 0.11] })
    .add(f.blob, { color: ROSE, top: 0xffcfd8, at: [0.88, 1.62, 0], scale: [0.13, 0.11, 0.11] })
    .add(f.stick, { color: ROSE, at: [-0.24, 1.38, 0], scale: [0.024, 0.34, 0.024] })
    .add(f.stick, { color: ROSE, at: [0.24, 1.38, 0], scale: [0.024, 0.34, 0.024] })
    .add(f.tube, { color: GOLD, top: 0xfff0a6, at: [0, 0.86, 0], scale: [0.47, 0.07, 0.47], turn: [Math.PI / 2, 0, 0] })
    .add(f.ring, { color: 0xe3a832, top: GOLD, at: [0, 0.86, 0], scale: [0.46, 0.46, 0.34] })
    .add(f.blob, { color: 0xffe484, top: 0xfff8d4, at: [0, 0.86, 0.04], scale: [0.15, 0.15, 0.08] })
    .build(),

  pennants: () => {
    const s = start();
    const sag = (x: number) => -0.36 * (1 - (x / 3) * (x / 3));
    const segs = 8;
    for (let i = 0; i < segs; i++) {
      const x0 = -3 + (i / segs) * 6;
      const x1 = -3 + ((i + 1) / segs) * 6;
      const y0 = sag(x0);
      const y1 = sag(x1);
      const dx = x1 - x0;
      const dy = y1 - y0;
      const len = Math.hypot(dx, dy);
      s.add(f.stick, { color: CREAM, at: [(x0 + x1) / 2, (y0 + y1) / 2, 0], scale: [0.022, len + 0.03, 0.022], turn: [0, 0, Math.atan2(dy, dx) - Math.PI / 2] });
    }
    const palette = [ROSE, SKY, GOLD, MINT, LILAC, CREAM];
    for (let i = 0; i < 11; i++) {
      const x = -2.5 + i * 0.5;
      const y = sag(x);
      s.add(f.cone, { color: palette[i % palette.length], sway: 0.05, at: [x, y - 0.17, 0], scale: [0.21, 0.34, 0.04], turn: [Math.PI, 0, 0] });
    }
    return s.build();
  },

  petbiscuit: () => start()
    .add(f.tube, { color: 0xdca56c, top: 0xf7d8a8, at: [0, 0.34, 0], scale: [0.12, 0.44, 0.1], turn: [0, 0, -0.58] })
    .add(f.blob, { color: 0xdca56c, top: 0xf7d8a8, at: [-0.21, 0.24, 0], scale: [0.13, 0.13, 0.11] })
    .add(f.blob, { color: 0xdca56c, top: 0xf7d8a8, at: [-0.06, 0.11, 0], scale: [0.13, 0.13, 0.11] })
    .add(f.blob, { color: 0xdca56c, top: 0xf7d8a8, at: [0.06, 0.56, 0], scale: [0.13, 0.13, 0.11] })
    .add(f.blob, { color: 0xdca56c, top: 0xf7d8a8, at: [0.21, 0.43, 0], scale: [0.13, 0.13, 0.11] })
    .add(f.gem, { color: CREAM, at: [0, 0.34, 0.09], scale: [0.06, 0.06, 0.025] })
    .build(),

  petsupper: () => start()
    .add(f.dome, { color: 0xe68a7c, top: 0xffc6bc, at: [0, 0.35, 0], scale: [0.36, 0.35, 0.36], turn: [Math.PI, 0, 0] })
    .add(f.tube, { color: 0xc97b42, top: 0xe6a15c, at: [0, 0.34, 0], scale: [0.32, 0.05, 0.32] })
    .add(f.pebble, { color: 0xff9442, at: [-0.1, 0.39, 0.06], scale: [0.08, 0.05, 0.07] })
    .add(f.pebble, { color: 0x74c26b, at: [0.11, 0.39, 0.05], scale: [0.07, 0.05, 0.07] })
    .add(f.pebble, { color: CREAM, at: [0.02, 0.4, -0.09], scale: [0.09, 0.06, 0.07] })
    .add(f.pebble, { color: 0xff9442, at: [-0.08, 0.38, -0.08], scale: [0.06, 0.04, 0.06] })
    .add(f.pebble, { color: 0xffffff, at: [-0.05, 0.54, 0], scale: [0.06, 0.08, 0.05] })
    .add(f.pebble, { color: 0xffffff, at: [0.06, 0.65, 0.02], scale: [0.05, 0.07, 0.04] })
    .build(),

  petstar: () => {
    const s = start().add(f.blob, { color: GOLD, top: 0xfff5be, glow: 0.28, at: [0, 0.36, 0], scale: [0.2, 0.2, 0.13] });
    for (let i = 0; i < 5; i++) {
      const a = i * 1.2566;
      s.add(f.cone, { color: GOLD, top: 0xfff7c8, glow: 0.28, at: [Math.sin(a) * 0.22, 0.36 + Math.cos(a) * 0.22, 0], scale: [0.14, 0.28, 0.1], turn: [0, 0, -a] });
    }
    return s
      .add(f.pebble, { color: 0xffffff, glow: 0.45, at: [-0.07, 0.44, 0.11], scale: [0.055, 0.035, 0.025], turn: [0, 0, 0.5] })
      .add(f.pebble, { color: ROSE, at: [0.02, 0.34, 0.12], scale: [0.045, 0.045, 0.025] })
      .build();
  },
};
