import * as THREE from 'three';
import { building, CREAM, DARK, GOLD, LAMP, legs, PALE, ROSE, SKY, start, STONE, WOOD } from './kit.ts';
import { forms as f, type Sculpt } from './sculpt.ts';

const MINT = 0x8fd3b8;
const LILAC = 0xb9a8ff;
const INDIGO = 0x4b4678;
const INDIGO_TOP = 0x6f68a8;
const GLASS = 0xd9f0ff;
const PEACH = 0xffb896;

const roundedSlab = (w: number, h: number, d: number, r: number, segs = 3) => {
  const hw = w / 2;
  const hd = d / 2;
  const rr = Math.min(r, hw * 0.9, hd * 0.9);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + rr, -hd);
  shape.lineTo(hw - rr, -hd);
  shape.absarc(hw - rr, -hd + rr, rr, -Math.PI / 2, 0, false);
  shape.lineTo(hw, hd - rr);
  shape.absarc(hw - rr, hd - rr, rr, 0, Math.PI / 2, false);
  shape.lineTo(-hw + rr, hd);
  shape.absarc(-hw + rr, hd - rr, rr, Math.PI / 2, Math.PI, false);
  shape.lineTo(-hw, -hd + rr);
  shape.absarc(-hw + rr, -hd + rr, rr, Math.PI, Math.PI * 1.5, false);
  const g = new THREE.ExtrudeGeometry(shape, { depth: h, curveSegments: segs, bevelEnabled: false });
  g.rotateX(Math.PI / 2);
  return g;
};

const lowDome = new THREE.SphereGeometry(1, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2);
const lowCap = new THREE.SphereGeometry(1, 7, 2, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
const skirtGeo = new THREE.CylinderGeometry(1, 1.08, 1, 20);
const deckGeo = new THREE.CylinderGeometry(1, 1, 1, 20);
const rippleGeo = new THREE.CylinderGeometry(1, 1, 1, 10);

const paw = (s: Sculpt, x: number, y: number, z: number, k: number, color = ROSE, flat = false) => {
  if (flat) {
    s.add(f.tube, { color, at: [x, y, z + 0.08 * k], scale: [0.22 * k, 0.005, 0.18 * k] });
    for (const [ox, oz] of [[-0.24, -0.14], [-0.09, -0.24], [0.09, -0.24], [0.24, -0.14]]) {
      s.add(f.tube, { color, at: [x + ox * k, y, z + oz * k], scale: [0.085 * k, 0.005, 0.105 * k] });
    }
    return s;
  }
  s.add(f.blob, { color, at: [x, y - 0.07 * k, z], scale: [0.22 * k, 0.18 * k, 0.07 * k] });
  for (const [ox, oy] of [[-0.24, 0.12], [-0.09, 0.22], [0.09, 0.22], [0.24, 0.12]]) {
    s.add(f.pebble, { color, at: [x + ox * k, y + oy * k, z], scale: [0.09 * k, 0.11 * k, 0.06 * k] });
  }
  return s;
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
    s.add(f.box, { color: CREAM, top: 0xffffff, at: [-0.46, 1.01, 0.02], scale: [0.44, 0.065, 0.34] })
      .add(f.box, { color: SKY, top: 0xc8dcf7, at: [-0.46, 1.065, 0.02], scale: [0.42, 0.055, 0.32] })
      .add(f.tube, { color: CREAM, top: 0xffffff, at: [-0.66, 1.04, 0.02], scale: [0.05, 0.32, 0.05], turn: [Math.PI / 2, 0, 0] });
    s.add(f.tube, { color: ROSE, top: 0xffcdd6, at: [0.48, 1.06, -0.05], scale: [0.16, 0.24, 0.16] })
      .add(f.tube, { color: ROSE, top: 0xffcdd6, at: [0.68, 1.06, -0.05], scale: [0.16, 0.24, 0.16] })
      .add(f.box, { color: ROSE, top: 0xffcdd6, at: [0.58, 1.06, 0.05], scale: [0.27, 0.24, 0.27], turn: [0, Math.PI / 4, 0] })
      .add(f.slab, { color: 0xffffff, at: [0.58, 1.19, 0.02], scale: [0.2, 0.03, 0.065] })
      .add(f.slab, { color: 0xffffff, at: [0.58, 1.19, 0.02], scale: [0.065, 0.03, 0.2] });
    return s.build();
  },

  foodshelf: () => {
    const s = start()
      .add(f.slab, { color: WOOD, at: [0, 1.1, -0.28], scale: [1.78, 2.16, 0.08] })
      .add(f.slab, { color: WOOD, top: PALE, at: [-0.86, 1.08, 0], scale: [0.12, 2.16, 0.68] })
      .add(f.slab, { color: WOOD, top: PALE, at: [0.86, 1.08, 0], scale: [0.12, 2.16, 0.68] })
      .add(f.box, { color: PALE, top: CREAM, at: [0, 2.16, 0], scale: [1.86, 0.12, 0.72] });
    for (const y of [0.12, 0.82, 1.48]) {
      s.add(f.slab, { color: PALE, at: [0, y, 0.02], scale: [1.66, 0.09, 0.64] });
    }
    for (const [x, c] of [[-0.42, SKY], [0.42, PEACH]] as [number, number][]) {
      s.add(f.slab, { color: c, at: [x, 0.44, 0.06], scale: [0.52, 0.56, 0.3] })
        .add(f.slab, { color: CREAM, at: [x, 0.46, 0.22], scale: [0.32, 0.24, 0.03] })
        .add(f.slab, { color: c, at: [x, 0.74, 0.06], scale: [0.54, 0.06, 0.12] });
    }
    for (const [x, y, c] of [[-0.5, 1.04, ROSE], [0, 1.04, GOLD], [0.5, 1.04, MINT], [0, 1.32, SKY]] as [number, number, number][]) {
      s.add(f.tube, { color: c, top: CREAM, at: [x, y, 0.08], scale: [0.18, 0.3, 0.18] })
        .add(f.slab, { color: CREAM, at: [x, y, 0.24], scale: [0.16, 0.12, 0.03] });
    }
    for (const [x, lid, fill] of [[-0.4, ROSE, WOOD], [0.4, GOLD, PALE]] as [number, number, number][]) {
      s.add(f.tube, { color: GLASS, top: 0xffffff, at: [x, 1.74, 0.08], scale: [0.22, 0.4, 0.22] })
        .add(f.stick, { color: fill, at: [x, 1.68, 0.08], scale: [0.17, 0.22, 0.17] })
        .add(f.tube, { color: lid, at: [x, 1.97, 0.08], scale: [0.24, 0.08, 0.24] });
    }
    return s.build();
  },

  petcushion: () => {
    const s = start()
      .add(f.tube, { color: 0xdadada, top: 0xf4f4f4, paint: true, at: [0, 0.08, 0], scale: [0.44, 0.16, 0.44] })
      .add(f.ball, { color: 0xf0d6bc, top: CREAM, at: [0, 0.13, 0.02], scale: [0.36, 0.11, 0.36] })
      .add(f.ring, { color: 0xe6e6e6, top: 0xffffff, paint: true, at: [0, 0.2, -0.01], scale: [0.39, 0.39, 0.92], turn: [Math.PI / 2 + 0.16, 0, 0] });
    bow(s, 0, 0.15, 0.45, 0.46, CREAM, GOLD);
    return s.build();
  },

  pettree: () => start()
    .add(f.box, { color: PALE, top: CREAM, at: [0, 0.07, 0], scale: [0.84, 0.14, 0.84] })
    .add(f.tube, { color: 0xd4a46e, top: PALE, at: [0, 0.9, 0], scale: [0.11, 1.56, 0.11] })
    .add(f.tube, { color: WOOD, at: [0, 0.5, 0], scale: [0.125, 0.06, 0.125] })
    .add(f.tube, { color: WOOD, at: [0, 1.28, 0], scale: [0.125, 0.06, 0.125] })
    .add(f.tube, { color: WOOD, top: PALE, at: [-0.14, 0.9, 0.08], scale: [0.36, 0.08, 0.36] })
    .add(f.dome, { color: SKY, top: 0xc8dcf8, at: [-0.14, 0.94, 0.08], scale: [0.32, 0.09, 0.32] })
    .add(f.ring, { color: 0x7a96c6, top: SKY, at: [-0.14, 0.97, 0.08], scale: [0.33, 0.33, 0.36], turn: [Math.PI / 2, 0, 0] })
    .add(f.tube, { color: WOOD, top: PALE, at: [0.04, 1.68, -0.02], scale: [0.41, 0.08, 0.41] })
    .add(f.dome, { color: PEACH, top: 0xffe4d4, at: [0.04, 1.72, -0.02], scale: [0.35, 0.1, 0.35] })
    .add(f.ring, { color: ROSE, top: 0xffccd6, at: [0.04, 1.79, -0.02], scale: [0.37, 0.37, 0.62], turn: [Math.PI / 2, 0, 0] })
    .add(f.stick, { color: CREAM, at: [0.34, 1.44, 0.16], scale: [0.018, 0.44, 0.018] })
    .add(f.blob, { color: GOLD, top: 0xfff2a8, at: [0.34, 1.17, 0.16], scale: 0.11 })
    .add(f.pebble, { color: ROSE, at: [0.34, 1.27, 0.16], scale: [0.05, 0.03, 0.05] })
    .build(),

  petbowl: () => {
    const s = start()
      .add(f.taper, { color: SKY, top: 0xc2d8f7, at: [0, 0.12, 0], scale: [0.35, 0.24, 0.35] })
      .add(f.ring, { color: 0xb6ccf0, top: 0xe6f0ff, at: [0, 0.24, 0], scale: [0.235, 0.235, 0.25], turn: [Math.PI / 2, 0, 0] })
      .add(f.blob, { color: 0x8f5d3a, top: WOOD, at: [0, 0.23, 0], scale: [0.22, 0.09, 0.22] });
    for (const [x, z, y] of [[-0.09, 0.05, 0.28], [0.09, 0.04, 0.29], [0, -0.08, 0.28], [0.02, 0.09, 0.27], [-0.05, -0.03, 0.31], [0.04, -0.02, 0.31]]) {
      s.add(f.pebble, { color: WOOD, top: PALE, at: [x, y, z], scale: [0.06, 0.045, 0.06] });
    }
    s.add(f.tube, { color: CREAM, top: 0xffffff, at: [0, 0.11, 0.305], scale: [0.028, 0.14, 0.022], turn: [-0.48, 0, Math.PI / 2] })
      .add(f.pebble, { color: CREAM, top: 0xffffff, at: [-0.075, 0.13, 0.295], scale: 0.032 })
      .add(f.pebble, { color: CREAM, top: 0xffffff, at: [-0.075, 0.088, 0.318], scale: 0.032 })
      .add(f.pebble, { color: CREAM, top: 0xffffff, at: [0.075, 0.13, 0.295], scale: 0.032 })
      .add(f.pebble, { color: CREAM, top: 0xffffff, at: [0.075, 0.088, 0.318], scale: 0.032 });
    return s.build();
  },

  petball: () => {
    const tilt = 1.05;
    const s = start()
      .add(f.dome, { color: 0xf0f0f0, top: 0xffffff, paint: true, at: [0, 0.25, 0], scale: 0.25, turn: [0, 0, tilt] })
      .add(f.dome, { color: 0xfff2da, top: 0xfffef8, at: [0, 0.25, 0], scale: 0.25, turn: [0, 0, tilt - Math.PI] })
      .add(f.ring, { color: 0xf4f6ff, top: 0xffffff, at: [0, 0.25, 0], scale: [0.245, 0.245, 0.19], turn: [Math.PI / 2, tilt, 0] });
    const sx = -0.14;
    const sy = 0.36;
    const sz = 0.18;
    s.add(f.pebble, { color: GOLD, top: 0xfff5b8, at: [sx, sy, sz], scale: [0.044, 0.044, 0.022], turn: [-0.45, -0.55, 0] });
    for (let i = 0; i < 5; i++) {
      const a = i * 1.2566;
      s.add(f.pebble, {
        color: GOLD,
        top: 0xfff5b8,
        at: [sx + Math.sin(a) * 0.044, sy + Math.cos(a) * 0.042, sz - Math.cos(a) * 0.022 + Math.sin(a) * 0.022],
        scale: [0.028, 0.028, 0.018],
      });
    }
    return s.build();
  },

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
      .add(f.tube, { color: CREAM, top: 0xffffff, at: [0, 0.8, 0], scale: [0.31, 0.1, 0.31] })
      .add(f.ball, { color: 0xdaf0ff, top: 0xf6fbff, at: [0, 1.12, 0], scale: [0.33, 0.31, 0.33] });
    const caps: [number, number, number, number, number][] = [
      [-0.17, 0.99, 0.21, SKY, 0xd8eaff],
      [0.16, 0.98, 0.22, GOLD, 0xfff5c0],
      [0.0, 0.96, 0.26, SKY, 0xd8eaff],
      [-0.25, 1.05, 0.05, GOLD, 0xfff5c0],
      [0.25, 1.06, 0.04, SKY, 0xd8eaff],
      [-0.08, 1.13, 0.23, GOLD, 0xfff5c0],
    ];
    for (const [x, y, z, color, top] of caps) {
      s.add(f.blob, { color, top, at: [x, y, z], scale: 0.11 });
    }
    return s
      .add(f.dome, { color: ROSE, top: 0xffd2da, at: [0, 1.35, 0], scale: [0.25, 0.14, 0.25] })
      .add(f.blob, { color: GOLD, top: 0xfff5be, at: [0, 1.5, 0], scale: 0.06 })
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
    .add(f.pebble, { color: 0xebe3d5, top: 0xfffbf4, at: [0, 0, 0], scale: [0.18, 0.17, 0.18], turn: [0.2, 0.4, 0.1] })
    .add(f.pebble, { color: 0xf4ece0, top: 0xffffff, at: [0.015, 0.015, 0.01], scale: [0.17, 0.16, 0.16], turn: [1.1, 0.8, 0.5] })
    .add(f.pebble, { color: 0xe4dac9, top: CREAM, at: [-0.015, -0.01, -0.01], scale: [0.16, 0.17, 0.16], turn: [2.1, 0.3, 1.4] })
    .add(f.pebble, { color: 0xf0e7d8, top: 0xffffff, at: [0.01, -0.01, 0.015], scale: [0.15, 0.15, 0.17], turn: [0.7, 1.7, 0.9] })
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
      .add(f.box, { color: CREAM, top: 0xfffaf2, at: [0, 0.032, 0], scale: [1.8, 0.064, 1.2] })
      .add(f.box, { color: SKY, top: 0xbdd2f2, at: [0, 0.038, 0], scale: [1.56, 0.064, 0.96] });
    paw(s, 0, 0.073, 0.2, 0.84, CREAM, true);
    return s.build();
  },

  bumpring: () => {
    const s = start()
      .add(skirtGeo, { color: 0xa290e4, top: 0xcbc0fa, at: [0, 0.165, 0], scale: [2.32, 0.33, 1.52] })
      .add(deckGeo, { color: 0xdceaff, top: 0xf4f8ff, at: [0, 0.325, 0], scale: [2.16, 0.05, 1.4] })
      .add(f.slab, { color: 0xffffff, at: [0, 0.351, 0], scale: [0.14, 0.006, 2.66] })
      .add(f.gem, { color: ROSE, top: 0xffd2da, at: [0, 0.352, 0], scale: [0.28, 0.006, 0.34] });
    const count = 12;
    const rx = 2.2;
    const rz = 1.43;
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
        at: [x, 0.34, z],
        scale: [0.56, 0.13, 0.21],
        turn: [0, turnY, 0],
      });
    }
    const dCount = 14;
    const drx = 2.43;
    const drz = 1.6;
    for (let i = 0; i < dCount; i++) {
      const a = ((i + 0.5) / dCount) * Math.PI * 2;
      const x = Math.cos(a) * drx;
      const z = Math.sin(a) * drz;
      const tx = -drx * Math.sin(a);
      const tz = drz * Math.cos(a);
      const turnY = Math.atan2(-tz, tx);
      s.add(f.gem, {
        color: CREAM,
        top: 0xffffff,
        at: [x, 0.15, z],
        scale: [0.13, 0.125, 0.05],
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
      s.add(f.stick, { color: CREAM, at: [(x0 + x1) / 2, (y0 + y1) / 2, 0], scale: [0.024, len + 0.03, 0.024], turn: [0, 0, Math.atan2(dy, dx) - Math.PI / 2] });
    }
    const palette: [number, number][] = [
      [0xffb8c8, 0xffe4ec],
      [0xb6d4ff, 0xe4f0ff],
      [0xffe48c, 0xfff6c8],
      [0xa6ebd0, 0xdcf9ec],
      [0xd2c2ff, 0xeee6ff],
      [0xfff2de, 0xffffff],
    ];
    for (let i = 0; i < 11; i++) {
      const x = -2.5 + i * 0.5;
      const y = sag(x);
      const [color, top] = palette[i % palette.length];
      s.add(f.roof, { color, top, sway: 0.05, at: [x, y, 0], scale: [0.36, 0.46, 0.04], turn: [Math.PI, 0, 0] });
    }
    return s.build();
  },

  petbiscuit: () => start()
    .add(f.tube, { color: 0xd89c5e, top: 0xf9daa4, at: [0, 0.14, 0], scale: [0.072, 0.54, 0.09], turn: [0.16, 0, Math.PI / 2] })
    .add(f.blob, { color: 0xd89c5e, top: 0xf9daa4, at: [-0.26, 0.13, -0.07], scale: [0.1, 0.085, 0.1] })
    .add(f.blob, { color: 0xd89c5e, top: 0xf9daa4, at: [-0.26, 0.15, 0.07], scale: [0.1, 0.085, 0.1] })
    .add(f.blob, { color: 0xd89c5e, top: 0xf9daa4, at: [0.26, 0.13, -0.07], scale: [0.1, 0.085, 0.1] })
    .add(f.blob, { color: 0xd89c5e, top: 0xf9daa4, at: [0.26, 0.15, 0.07], scale: [0.1, 0.085, 0.1] })
    .build(),

  petsupper: () => start()
    .add(f.tube, { color: 0xd27466, at: [0, 0.03, 0], scale: [0.18, 0.06, 0.18] })
    .add(f.dome, { color: 0xe68a7c, top: 0xffc6bc, at: [0, 0.34, 0], scale: [0.36, 0.32, 0.36], turn: [Math.PI, 0, 0] })
    .add(f.ring, { color: 0xffcfc6, top: 0xfff0ec, at: [0, 0.34, 0], scale: [0.355, 0.355, 0.3], turn: [Math.PI / 2, 0, 0] })
    .add(f.tube, { color: 0xc97b42, top: 0xe6a15c, at: [0, 0.32, 0], scale: [0.33, 0.05, 0.33] })
    .add(f.pebble, { color: 0xff9442, at: [-0.1, 0.37, 0.06], scale: [0.08, 0.05, 0.07] })
    .add(f.pebble, { color: 0x74c26b, at: [0.11, 0.37, 0.05], scale: [0.07, 0.05, 0.07] })
    .add(f.pebble, { color: CREAM, at: [0.02, 0.38, -0.09], scale: [0.09, 0.06, 0.07] })
    .add(f.pebble, { color: 0xff9442, at: [-0.08, 0.36, -0.08], scale: [0.06, 0.04, 0.06] })
    .build(),

  petstar: () => {
    const s = start().add(f.ball, { color: GOLD, top: 0xfff5be, glow: 0.22, at: [0, 0.34, 0], scale: [0.24, 0.24, 0.16] });
    for (let i = 0; i < 5; i++) {
      const a = i * 1.2566;
      s.add(f.blob, { color: GOLD, top: 0xfff7c8, glow: 0.22, at: [Math.sin(a) * 0.2, 0.34 + Math.cos(a) * 0.2, 0], scale: [0.135, 0.165, 0.125], turn: [0, 0, -a] });
    }
    return s
      .add(f.pebble, { color: DARK, at: [-0.085, 0.36, 0.155], scale: [0.032, 0.038, 0.024] })
      .add(f.pebble, { color: DARK, at: [0.085, 0.36, 0.155], scale: [0.032, 0.038, 0.024] })
      .add(f.pebble, { color: ROSE, at: [-0.145, 0.31, 0.145], scale: [0.046, 0.03, 0.022] })
      .add(f.pebble, { color: ROSE, at: [0.145, 0.31, 0.145], scale: [0.046, 0.03, 0.022] })
      .build();
  },

  tossflag: () => start()
    .add(f.tube, { color: CREAM, top: 0xffffff, at: [0, 0.04, 0], scale: [0.22, 0.08, 0.22] })
    .add(f.tube, { color: ROSE, top: 0xffd0da, at: [0, 0.09, 0], scale: [0.1, 0.04, 0.1] })
    .add(f.stick, { color: CREAM, top: 0xffffff, at: [0, 0.6, 0], scale: [0.032, 1.12, 0.032] })
    .add(f.blob, { color: GOLD, top: 0xfff3b0, at: [0, 1.18, 0], scale: 0.065 })
    .add(f.roof, { color: ROSE, top: 0xffd2dc, sway: 0.04, at: [0.02, 0.96, 0], scale: [0.34, 0.56, 0.038], turn: [0, 0, -Math.PI / 2] })
    .build(),

  cloudpuff: () => start()
    .add(f.ball, { color: 0xf4e8dc, top: 0xfffdf8, at: [0, 0.38, 0], scale: [0.42, 0.32, 0.3] })
    .add(f.blob, { color: 0xf2e4d6, top: 0xfffcf6, at: [-0.5, 0.25, 0.02], scale: [0.3, 0.24, 0.24] })
    .add(f.blob, { color: 0xf2e4d6, top: 0xfffcf6, at: [0.5, 0.24, -0.02], scale: [0.3, 0.24, 0.24] })
    .add(f.blob, { color: 0xf5eadf, top: 0xfffdf8, at: [-0.24, 0.38, 0.04], scale: [0.28, 0.26, 0.24] })
    .add(f.blob, { color: 0xf5eadf, top: 0xfffdf8, at: [0.26, 0.34, 0.03], scale: [0.26, 0.23, 0.23] })
    .build(),

  skyline: () => {
    const s = start();
    const b: [number, number, number, number, number, number, number][] = [
      [-3.7, 1.75, 1.62, 0.72, -0.04, 0x8d88c4, 0xbcb6e8],
      [-1.9, 2.55, 1.74, 0.78, 0.02, 0xb886a8, 0xe6b6d4],
      [0, 1.62, 1.72, 0.72, -0.04, 0x7f96c8, 0xb2c8f0],
      [1.9, 2.38, 1.74, 0.78, 0.02, 0x7cb0ac, 0xadd8d2],
      [3.7, 1.88, 1.62, 0.72, -0.04, 0x9a84be, 0xcab8e6],
    ];
    for (const [x, h, w, d, z, color, top] of b) {
      s.add(f.slab, { color, top, at: [x, h / 2, z], scale: [w, h, d] });
    }
    s.add(f.roof, { color: 0x6c65a6, top: 0x9e97d6, at: [-3.7, 1.75, -0.04], scale: [1.78, 0.7, 0.84] })
      .add(f.slab, { color: 0x7a73b4, at: [-3.18, 2.26, -0.04], scale: [0.22, 0.36, 0.22] })
      .add(f.slab, { color: CREAM, at: [-3.7, 1.12, 0.42], scale: [0.92, 0.08, 0.24] })
      .add(f.slab, { color: 0xe6dcf5, at: [-3.7, 1.22, 0.51], scale: [0.9, 0.14, 0.05] });
    s.add(f.slab, { color: 0xd9a8c8, top: 0xf2cce4, at: [-1.9, 2.6, 0.02], scale: [1.84, 0.12, 0.86] })
      .add(f.slab, { color: WOOD, at: [-2.18, 2.82, 0.02], scale: [0.09, 0.36, 0.09] })
      .add(f.slab, { color: WOOD, at: [-1.68, 2.82, 0.02], scale: [0.09, 0.36, 0.09] })
      .add(f.tube, { color: PALE, top: CREAM, at: [-1.93, 3.16, 0.02], scale: [0.35, 0.44, 0.35] })
      .add(f.cone, { color: WOOD, top: PALE, at: [-1.93, 3.5, 0.02], scale: [0.4, 0.28, 0.4] })
      .add(f.slab, { color: CREAM, at: [-1.9, 1.36, 0.52], scale: [1.14, 0.08, 0.24] })
      .add(f.slab, { color: 0xf7e4ee, at: [-1.9, 1.46, 0.61], scale: [1.12, 0.14, 0.05] });
    s.add(f.slab, { color: 0xa6bee8, top: 0xd4e4ff, at: [0, 1.66, -0.04], scale: [1.82, 0.12, 0.82] })
      .add(lowDome, { color: 0x9ab4e6, top: 0xdceaff, at: [0, 1.72, -0.04], scale: [0.72, 0.72, 0.44] })
      .add(f.cone, { color: GOLD, top: 0xfff3b0, at: [0, 2.58, -0.04], scale: [0.09, 0.3, 0.09] });
    s.add(f.slab, { color: 0x96c8c2, top: 0xc2e6e0, at: [1.9, 2.44, 0.02], scale: [1.84, 0.12, 0.86] })
      .add(f.slab, { color: 0x6ea09c, top: 0x9cc8c2, at: [1.9, 2.66, 0.02], scale: [0.84, 0.34, 0.56] })
      .add(f.stick, { color: CREAM, at: [2.05, 3.24, 0.02], scale: [0.038, 0.9, 0.038] })
      .add(f.slab, { color: CREAM, at: [2.05, 3.38, 0.02], scale: [0.42, 0.045, 0.045] })
      .add(f.pebble, { color: ROSE, top: 0xffd6de, glow: 0.95, at: [2.05, 3.72, 0.02], scale: 0.085 })
      .add(f.slab, { color: CREAM, at: [1.9, 1.28, 0.52], scale: [1.08, 0.08, 0.24] })
      .add(f.slab, { color: 0xdcf4ef, at: [1.9, 1.38, 0.61], scale: [1.06, 0.14, 0.05] });
    s.add(f.roof, { color: 0x7b63a6, top: 0xac94d6, at: [3.7, 1.88, -0.04], scale: [1.74, 0.6, 0.84] });
    const rows: [number, number, number[], number[], number][] = [
      [-3.7, 0.34, [-0.36, 0.36], [1.4, 0.72], 0],
      [-1.9, 0.43, [-0.46, 0, 0.46], [2.18, 1.66, 0.86], 4],
      [0, 0.34, [-0.44, 0, 0.44], [1.26, 0.72], 2],
      [1.9, 0.43, [-0.46, 0, 0.46], [2.04, 1.56, 0.78], 5],
      [3.7, 0.34, [-0.36, 0.36], [1.48, 0.98, 0.52], 3],
    ];
    let idx = 0;
    for (const [bx, wz, xs, ys, darkMod] of rows) {
      for (const wy of ys) {
        for (const ox of xs) {
          const lit = (idx + darkMod) % 6 !== 0;
          s.add(f.slab, {
            color: lit ? LAMP : 0x524c7e,
            top: lit ? 0xfff6cf : 0x6a639c,
            glow: lit ? 0.92 : 0,
            at: [bx + ox, wy, wz],
            scale: [0.25, 0.26, 0.03],
          });
          idx++;
        }
      }
    }
    return s.build();
  },

  sandhill: () => {
    const s = start()
      .add(lowDome, { color: 0xdfb882, top: 0xfae4bc, at: [0, 0, 0], scale: [1.06, 0.35, 0.64] })
      .add(f.box, { color: 0xe3ba84, top: 0xf7deb2, at: [0, 0.43, 0], scale: [0.96, 0.58, 0.46] })
      .add(f.slab, { color: 0x9b6e44, at: [0, 0.32, 0.23], scale: [0.24, 0.28, 0.05] })
      .add(f.tube, { color: 0x9b6e44, at: [0, 0.46, 0.23], scale: [0.12, 0.05, 0.12], turn: [Math.PI / 2, 0, 0] });
    for (const bx of [-0.28, 0, 0.28]) {
      s.add(f.slab, { color: 0xebd09e, top: 0xfae6be, at: [bx, 0.76, 0.15], scale: [0.17, 0.14, 0.14] });
    }
    s.add(f.taper, { color: 0xe0b67e, top: 0xf8e0b6, at: [-0.54, 0.54, 0.02], scale: [0.35, 0.88, 0.35] })
      .add(f.tube, { color: 0xebd09e, top: 0xfae6be, at: [-0.54, 0.96, 0.02], scale: [0.25, 0.09, 0.25] })
      .add(f.cone, { color: 0xdca86e, top: 0xf4d49e, at: [-0.54, 1.16, 0.02], scale: [0.29, 0.34, 0.29] })
      .add(f.slab, { color: 0x9b6e44, at: [-0.54, 0.68, 0.28], scale: [0.1, 0.15, 0.04] })
      .add(f.stick, { color: CREAM, at: [-0.54, 1.35, 0.02], scale: [0.022, 0.26, 0.022] })
      .add(f.roof, { color: ROSE, top: 0xffd2dc, sway: 0.04, at: [-0.53, 1.4, 0.02], scale: [0.16, 0.3, 0.03], turn: [0, 0, -Math.PI / 2] });
    s.add(f.taper, { color: 0xe0b67e, top: 0xf8e0b6, at: [0.54, 0.45, 0.04], scale: [0.33, 0.7, 0.33] })
      .add(f.tube, { color: 0xebd09e, top: 0xfae6be, at: [0.54, 0.8, 0.04], scale: [0.24, 0.08, 0.24] })
      .add(f.cone, { color: 0xdca86e, top: 0xf4d49e, at: [0.54, 0.99, 0.04], scale: [0.27, 0.32, 0.27] })
      .add(f.slab, { color: 0x9b6e44, at: [0.54, 0.56, 0.29], scale: [0.1, 0.14, 0.04] });
    for (let i = -1; i <= 1; i++) {
      s.add(f.pebble, { color: ROSE, top: 0xffd6de, at: [0.6 + i * 0.075, 0.24 - Math.abs(i) * 0.015, 0.39], scale: [0.068, 0.055, 0.13], turn: [0.42, -i * 0.38, 0] });
    }
    s.add(f.pebble, { color: CREAM, at: [0.6, 0.18, 0.48], scale: [0.085, 0.048, 0.058] });
    return s.build();
  },

  lawnfloor: () => {
    const s = start()
      .add(roundedSlab(12.76, 0.84, 6.16, 1.12, 3), { color: 0xb57f54, top: 0xdca678, at: [0, -0.06, 0] })
      .add(roundedSlab(13.0, 0.14, 6.4, 1.2, 3), { color: 0x67b85c, top: 0x8ad26e, at: [0, -0.008, 0] });
    for (const sx of [-3.5, 0, 3.5]) {
      s.add(f.slab, { color: 0x9fdd7a, top: 0xade688, at: [sx, -0.004, 0], scale: [1.85, 0.008, 5.85] });
    }
    const scallops: [number, number, number, number, number][] = [
      [-5.55, 2.94, 0.68, 0.28, 0.3],
      [-4.25, 3.16, 0.82, 0.32, 0.02],
      [-2.85, 3.18, 0.8, 0.36, 0],
      [-1.42, 3.18, 0.84, 0.31, 0],
      [0, 3.18, 0.86, 0.36, 0],
      [1.42, 3.18, 0.84, 0.31, 0],
      [2.85, 3.18, 0.8, 0.35, 0],
      [4.25, 3.16, 0.82, 0.32, -0.02],
      [5.55, 2.94, 0.68, 0.28, -0.3],
    ];
    for (const [x, z, rx, ry, rot] of scallops) {
      s.add(lowCap, { color: 0x5eaf54, top: 0x8ad26e, at: [x, -0.03, z], scale: [rx, ry, 0.28], turn: [0, rot, 0] });
    }
    const pebbles: [number, number, number, number, number][] = [
      [-4.4, -0.58, 3.09, 0.26, 0xc7c2cc],
      [-2.5, -0.48, 3.09, 0.2, 0xe0d1bc],
      [-0.8, -0.66, 3.09, 0.28, 0xb4bac8],
      [1.2, -0.52, 3.09, 0.22, 0xd9cbb8],
      [2.9, -0.64, 3.09, 0.26, 0xc5c0ca],
      [4.6, -0.52, 3.09, 0.21, 0xe3d6c4],
    ];
    for (const [x, y, z, r, c] of pebbles) {
      s.add(f.pebble, { color: c, top: 0xf4eee4, at: [x, y, z], scale: [r, r * 0.64, 0.09] });
    }
    const tufts: [number, number][] = [
      [-5.95, 1.3], [-5.8, -1.55],
      [5.95, 1.2], [5.8, -1.6],
      [-2.6, -2.85], [2.8, -2.85],
    ];
    for (const [tx, tz] of tufts) {
      for (const [ox, oz, tzRot] of [[-0.1, 0, 0.36], [0, 0.03, 0], [0.1, -0.02, -0.36]]) {
        s.add(f.gem, { color: 0x52a44c, top: 0x9ce276, at: [tx + ox, 0.11, tz + oz], scale: [0.07, 0.19, 0.05], turn: [0, 0, tzRot] });
      }
    }
    const blooms: [number, number, number][] = [
      [-5.7, 0.2, ROSE], [-5.4, -2.4, CREAM], [-0.4, -2.85, GOLD],
      [5.7, 0.1, SKY], [5.45, -2.4, ROSE],
    ];
    for (const [fx, fz, fc] of blooms) {
      s.add(f.gem, { color: GOLD, top: 0xfff3b0, at: [fx, 0.09, fz], scale: [0.085, 0.05, 0.085] });
      for (let i = 0; i < 4; i++) {
        const a = i * (Math.PI / 2) + 0.4;
        s.add(f.gem, { color: fc, top: 0xffffff, at: [fx + Math.cos(a) * 0.12, 0.075, fz + Math.sin(a) * 0.12], scale: [0.08, 0.045, 0.08] });
      }
    }
    return s.build();
  },

  sandfloor: () => {
    const s = start()
      .add(roundedSlab(12.8, 0.84, 6.2, 1.15, 3), { color: 0xc99c66, top: 0xe3ba84, at: [0, -0.06, 0] })
      .add(roundedSlab(13.0, 0.12, 6.4, 1.2, 3), { color: 0xc99e6a, top: 0xdcb480, at: [0, -0.012, 0] })
      .add(roundedSlab(12.15, 0.04, 5.42, 0.98, 3), { color: 0xf2d9a8, top: 0xfae6bd, at: [0, -0.006, -0.2] });
    const ripples: [number, number, number, number, number][] = [
      [-3.6, -1.65, 1.45, 0.24, 0.06],
      [0.3, -1.9, 1.65, 0.26, -0.05],
      [3.7, -1.35, 1.35, 0.24, 0.07],
      [-2.9, 0.25, 1.5, 0.25, -0.06],
      [1.4, 0.1, 1.6, 0.26, 0.05],
      [-0.6, 1.55, 1.55, 0.24, -0.04],
    ];
    for (const [rx, rz, rw, rd, rot] of ripples) {
      s.add(rippleGeo, { color: 0xfcf0d0, top: 0xfff5dc, at: [rx, -0.003, rz], scale: [rw, 0.006, rd], turn: [0, rot, 0] });
    }
    s.add(roundedSlab(13.12, 0.48, 6.52, 1.22, 3), { color: 0x62badc, top: 0xa0eaf6, at: [0, -0.42, 0.08] });
    const foam: [number, number, number, number, number][] = [
      [-5.65, -0.36, 3.04, 0.56, 0.34],
      [-4.45, -0.3, 3.31, 0.72, 0.04],
      [-3.15, -0.36, 3.33, 0.68, 0],
      [-1.8, -0.29, 3.33, 0.74, 0],
      [-0.45, -0.35, 3.33, 0.7, 0],
      [0.9, -0.28, 3.33, 0.74, 0],
      [2.25, -0.35, 3.33, 0.7, 0],
      [3.6, -0.29, 3.33, 0.72, 0],
      [4.85, -0.34, 3.26, 0.66, -0.08],
      [5.85, -0.38, 2.86, 0.52, -0.42],
    ];
    for (const [fx, fy, fz, fr, rot] of foam) {
      s.add(f.pebble, { color: 0xe8f9ff, top: 0xffffff, at: [fx, fy, fz], scale: [fr, 0.13, 0.2], turn: [0, rot, 0] });
    }
    const shells: [number, number, number, number][] = [
      [-5.75, 1.0, ROSE, 0.3],
      [-5.5, -1.9, PEACH, -0.4],
      [5.75, 0.85, CREAM, -0.2],
      [5.5, -1.85, ROSE, 0.5],
      [0.2, -2.8, SKY, 0.15],
    ];
    for (const [sx, sz, sc, rot] of shells) {
      for (let i = -1; i <= 1; i++) {
        s.add(f.gem, { color: sc, top: 0xfff8f2, at: [sx + i * 0.08, 0.06, sz], scale: [0.08, 0.055, 0.15], turn: [0, rot - i * 0.35, 0] });
      }
    }
    return s.build();
  },

  roofdeck: () => {
    const s = start()
      .add(roundedSlab(12.82, 0.84, 6.22, 1.08, 3), { color: 0xbcb5d8, top: 0xdfdaf2, at: [0, -0.06, 0] })
      .add(roundedSlab(13.0, 0.15, 6.4, 1.16, 3), { color: 0xf2f0fc, top: 0xffffff, at: [0, -0.008, 0] })
      .add(roundedSlab(12.92, 0.07, 6.32, 1.12, 3), { color: GOLD, top: 0xfff2a8, at: [0, -0.21, 0] })
      .add(roundedSlab(11.8, 0.014, 5.2, 0.78, 3), { color: 0xf6ebd6, top: CREAM, at: [0, -0.006, 0] });
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 8; col++) {
        if ((row + col) % 2 !== 0) continue;
        const tx = -4.76 + col * 1.36;
        const tz = -1.78 + row * 1.19;
        s.add(f.slab, { color: 0xc2b2f5, top: 0xdcd2ff, at: [tx, -0.003, tz], scale: [1.3, 0.006, 1.13] });
      }
    }
    const sag = (x: number) => -0.42 - 0.14 * (1 - Math.cos(((x + 5.2) / 10.4) * Math.PI * 4));
    const segs = 12;
    for (let i = 0; i < segs; i++) {
      const x0 = -5.2 + (i / segs) * 10.4;
      const x1 = -5.2 + ((i + 1) / segs) * 10.4;
      const y0 = sag(x0);
      const y1 = sag(x1);
      const dx = x1 - x0;
      const dy = y1 - y0;
      s.add(f.slab, { color: DARK, at: [(x0 + x1) / 2, (y0 + y1) / 2, 3.16], scale: [Math.hypot(dx, dy) + 0.03, 0.04, 0.04], turn: [0, 0, Math.atan2(dy, dx)] });
    }
    for (let i = 0; i < 9; i++) {
      const bx = -4.8 + i * 1.2;
      const by = sag(bx);
      s.add(f.gem, { color: DARK, at: [bx, by - 0.03, 3.17], scale: [0.05, 0.05, 0.05] })
        .add(f.pebble, { color: 0xffd978, top: 0xfff8d8, glow: 0.95, at: [bx, by - 0.13, 3.19], scale: [0.125, 0.145, 0.125] });
    }
    return s.build();
  },

  crowdstand: () => {
    const s = start()
      .add(f.slab, { color: 0xebd9c8, top: CREAM, at: [0, 0.11, 0.35], scale: [6.96, 0.22, 0.68] })
      .add(f.slab, { color: 0xebd9c8, top: CREAM, at: [0, 0.26, -0.35], scale: [6.96, 0.52, 0.68] })
      .add(f.slab, { color: CREAM, top: 0xffffff, at: [0, 0.2, 0.69], scale: [7.0, 0.06, 0.04] })
      .add(f.slab, { color: CREAM, top: 0xffffff, at: [0, 0.5, 0.0], scale: [7.0, 0.06, 0.04] });
    for (const x of [-2.3, 0, 2.3]) {
      s.add(f.box, { color: ROSE, top: 0xffd0da, at: [x, 0.255, 0.35], scale: [2.26, 0.1, 0.64] })
        .add(f.box, { color: LILAC, top: 0xdcd2ff, at: [x, 0.555, -0.35], scale: [2.26, 0.1, 0.64] });
    }
    for (const side of [-3.46, 3.46]) {
      s.add(f.slab, { color: CREAM, top: 0xffffff, at: [side, 0.16, 0.35], scale: [0.09, 0.32, 0.7] })
        .add(f.slab, { color: CREAM, top: 0xffffff, at: [side, 0.31, -0.35], scale: [0.09, 0.62, 0.7] });
    }
    return s.build();
  },

  petplay: () => {
    const s = start()
      .add(f.box, { color: CREAM, top: 0xfffaf2, at: [0, 0.015, 0], scale: [2.0, 0.03, 2.0] })
      .add(f.box, { color: LILAC, top: 0xd8ceff, at: [0, 0.02, 0], scale: [1.74, 0.03, 1.74] })
      .add(f.blob, { color: ROSE, top: 0xffd2da, at: [0, 0.034, 0.18], scale: [0.42, 0.01, 0.34] });
    for (const [ox, oz] of [[-0.45, -0.22], [-0.17, -0.42], [0.17, -0.42], [0.45, -0.22]]) {
      s.add(f.pebble, { color: ROSE, top: 0xffd2da, at: [ox, 0.034, oz], scale: [0.17, 0.01, 0.21] });
    }
    return s.build();
  },
};
