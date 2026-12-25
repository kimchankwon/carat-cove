import * as THREE from 'three';
import { forms, Sculpt } from './sculpt';

const ROSE = 0xf7cac9;
const SERENITY = 0x92a8d1;
const GOLD = 0xf3bd4a;
const INK = 0x2a2c3e;
type Draw = (s: Sculpt) => void;
type Spot = [number, number, number];

const puff = (s: Sculpt, r = 0.95, color = ROSE) => {
  for (let i = 0; i < 7; i++) {
    const angle = (i / 7) * Math.PI * 2;
    s.add(forms.ball, { color, topColor: 0xffffff, at: [Math.cos(angle) * r * 0.66, 0.2, Math.sin(angle) * r * 0.66], scale: [r * 0.42, r * 0.36, r * 0.42] });
  }
};
const box = (s: Sculpt, color: number, at: Spot, scale: Spot, turn: Spot = [0, 0, 0], topColor = color, glow = 0) => s.add(forms.cube, { color, topColor, at, scale, turn, glow });
const ball = (s: Sculpt, color: number, at: Spot, scale: number | Spot, topColor = 0xffffff, glow = 0) => s.add(forms.ball, { color, topColor, at, scale, glow });
const disc = (s: Sculpt, color: number, at: Spot, radius: number, thick: number, turn: Spot = [Math.PI / 2, 0, 0], glow = 0) => s.add(forms.tube, { color, at, scale: [radius, thick, radius], turn, glow });
const heart = (s: Sculpt, color: number, at: Spot, size: number) => {
  for (const side of [-1, 1]) ball(s, color, [at[0] + side * size * 0.4, at[1] + size * 0.3, at[2]], [size * 0.55, size * 0.55, size * 0.36], 0xffffff, 0.2);
  s.add(forms.gem, { color, at: [at[0], at[1] - size * 0.15, at[2]], scale: [size * 0.9, size * 0.85, size * 0.36], glow: 0.2 });
};
const tape = (s: Sculpt, y: number, turn: number, shell: number) => {
  box(s, INK, [0, y, 0], [1.75, 0.34, 1.05], [0, turn, 0], 0x4a4e66);
  box(s, shell, [0, y - 0.1, 0], [1.82, 0.16, 1.12], [0, turn, 0]);
  box(s, 0xfffaf0, [Math.sin(turn) * 0.53, y + 0.04, Math.cos(turn) * 0.53], [1.2, 0.18, 0.05], [0, turn, 0], 0xffffff, 0.2);
  box(s, 0xfffaf0, [0, y + 0.18, 0], [0.62, 0.03, 0.66], [0, turn, 0], 0xffffff, 0.2);
};

const OBSTACLES: Draw[] = [
  (s) => {
    puff(s);
    s.add(new THREE.CylinderGeometry(0.5, 0.8, 0.36, 8), { color: 0xc6d4f6, topColor: 0xffffff, at: [0, 1.78, 0], glow: 0.25 });
    s.add(new THREE.CylinderGeometry(0.8, 0.04, 1.2, 8), { color: 0xf09aa8, topColor: SERENITY, at: [0, 1, 0], glow: 0.25 });
  },
  (s) => {
    puff(s, 0.9, SERENITY);
    s.add(new THREE.CylinderGeometry(0.2, 0.78, 1.4, 16), { color: 0xffd05c, topColor: 0xfff2c0, at: [0.05, 1.35, 0.1], turn: [0.5, 0, 1.1] });
    disc(s, 0xf08c9c, [-0.6, 1.72, 0.45], 0.62, 0.08, [0.5, 0, 1.1], 0.2);
    box(s, 0xf08c9c, [0.4, 0.75, 0.1], [0.16, 0.7, 0.2], [0, 0, 0.3]);
  },
  (s) => {
    s.add(forms.tube, { color: 0xffffff, at: [0, 0.55, 0], scale: [0.13, 1.1, 0.13] });
    box(s, 0xef6078, [0, 1.45, 0], [1, 0.8, 1.3], [0, 0, 0], 0xff94a4);
    s.add(forms.tube, { color: 0xef6078, topColor: 0xff94a4, at: [0, 1.85, 0], scale: [0.5, 1.3, 0.5], turn: [Math.PI / 2, 0, 0] });
    box(s, 0xfff6ec, [0, 1.5, 0.67], [0.7, 0.44, 0.06], [0, 0, 0.1], 0xffffff);
    heart(s, 0xf0788c, [0, 1.48, 0.72], 0.16);
    box(s, GOLD, [0.58, 1.9, 0], [0.08, 0.6, 0.12]);
    puff(s, 0.7);
  },
  (s) => { tape(s, 0.24, 0.1, 0x1f8f55); tape(s, 0.66, -0.28, 0xf0b23c); tape(s, 1.08, 0.3, 0x1f8f55); },
  (s) => {
    ball(s, 0x3f7cc4, [0, 0.42, 0], [0.95, 0.5, 0.85], 0x9fd0f4);
    s.add(forms.cone, { color: 0x6fb0ec, topColor: 0xf4fbff, at: [0, 1.7, 0], scale: [0.42, 1.1, 0.42], glow: 0.3 });
    ball(s, 0x5a9ce4, [0, 1.05, 0], [0.5, 0.5, 0.5], 0xd8f0ff, 0.3);
    for (const [x, z] of [[-0.7, 0.4], [0.65, 0.5]]) ball(s, 0xf7cac9, [x, 0.14, z], [0.22, 0.14, 0.22]);
  },
  (s) => {
    s.add(forms.tube, { color: 0x4f6ad8, topColor: 0x8fa4f4, at: [0, 0.62, 0], scale: [0.85, 1, 0.85] });
    for (const y of [0.16, 1.1]) s.add(forms.tube, { color: GOLD, at: [0, y, 0], scale: [0.9, 0.12, 0.9], glow: 0.15 });
    s.add(forms.tube, { color: 0xfff6ec, at: [0, 1.18, 0], scale: [0.8, 0.06, 0.8], glow: 0.2 });
    for (const side of [-1, 1]) { s.add(forms.tube, { color: 0xe8b478, at: [side * 0.2, 1.35, 0.1], scale: [0.05, 1.3, 0.05], turn: [0.3, 0, side * 1.1] }); ball(s, 0xfff2dc, [side * 0.78, 1.65, 0.3], 0.12); }
  },
  (s) => {
    ball(s, 0xffffff, [0, 0.95, 0], 0.92);
    for (let i = 0; i < 3; i++) s.add(new THREE.SphereGeometry(0.945, 10, 14, i * 2.094, 1.047), { color: [0xff5f7c, 0x2fa8d0, 0xffc23c][i], topColor: [0xff8fa0, 0x6cc8ec, 0xffd873][i], at: [0, 0.95, 0], turn: [0.3, 0, 0.35] });
  },
  (s) => {
    box(s, 0xe8a684, [0, 0.75, 0], [1.35, 1.3, 1.15], [0, 0, 0], 0xffd6bc);
    s.add(new THREE.CylinderGeometry(0.05, 1.18, 0.8, 4), { color: 0x8478c0, topColor: 0xb8aee4, at: [0, 1.75, 0], turn: [0, Math.PI / 4, 0] });
    box(s, 0xffe08a, [-0.28, 0.85, 0.59], [0.4, 0.42, 0.05], [0, 0, 0], 0xfff4c8, 1);
    box(s, 0x9a5c44, [0.32, 0.55, 0.59], [0.38, 0.85, 0.05]);
    box(s, 0xc87c64, [0.4, 2, -0.1], [0.22, 0.5, 0.22]);
    puff(s, 0.95, 0xf0c0c8);
  },
  (s) => {
    s.add(forms.tube, { color: 0x5a3a5c, topColor: 0x8a5c84, at: [0, 0.14, 0], scale: [0.85, 0.28, 0.85] });
    s.add(forms.tube, { color: 0x3d7a58, at: [0, 0.75, 0], scale: [0.05, 1, 0.05] });
    for (let i = 0; i < 7; i++) ball(s, 0xb02c50, [Math.cos(i * 2.4) * (0.08 + i * 0.035), 1.35 - i * 0.02, Math.sin(i * 2.4) * (0.08 + i * 0.035)], [0.22, 0.28, 0.22], 0xf06c8c);
    for (let i = 0; i < 8; i++) s.add(new THREE.TorusGeometry(0.72, 0.025, 5, 14, Math.PI), { color: 0xd8c0e8, at: [0, 1, 0], turn: [0, (i / 8) * Math.PI, 0], glow: 0.4 });
    s.add(forms.ring, { color: 0xd8b46c, at: [0, 0.34, 0], scale: [0.74, 0.74, 0.8], turn: [Math.PI / 2, 0, 0] });
  },
  (s) => {
    box(s, 0xe8843c, [0, 0.5, 0], [1.5, 0.95, 0.85], [0, 0.1, 0], 0xffb468);
    box(s, 0x36a8b8, [0.05, 1.3, 0], [1.15, 0.65, 0.7], [0, -0.2, 0], 0x7ce0dc);
    for (const x of [-0.4, 0.4]) box(s, 0xfff0d0, [x, 0.5, 0], [0.12, 0.98, 0.9], [0, 0.1, 0]);
    s.add(new THREE.TorusGeometry(0.2, 0.05, 6, 14, Math.PI), { color: 0x4a3428, at: [0.05, 1.62, 0], turn: [0, -0.2, 0] });
  },
  (s) => {
    box(s, 0xb06c3c, [0, 0.42, 0], [1.6, 0.8, 1.1], [0, 0.15, 0], 0xe0a068);
    for (const y of [0.2, 0.62]) box(s, 0x8a4e28, [0, y, 0], [1.66, 0.09, 1.16], [0, 0.15, 0]);
    for (const [x, z] of [[-0.42, 0.12], [0.42, 0.05], [0, -0.22], [0.02, 0.28]]) { ball(s, 0xffffff, [x, 0.95, z], 0.29); s.add(new THREE.TorusGeometry(0.29, 0.024, 5, 16, Math.PI * 1.2), { color: 0xe03c44, at: [x, 0.95, z], turn: [0.9, x, 0.6] }); }
    for (const side of [-1, 1]) s.add(new THREE.CylinderGeometry(0.17, 0.06, 1.9, 12), { color: 0xd08a48, topColor: 0xffd49a, at: [side * 0.28, 1.45, -0.45], turn: [-0.12, 0, side * -0.4] });
  },
  (s) => {
    puff(s, 0.9, 0xf4b8dc);
    for (const [x, y, color, size] of [[-0.45, 1.7, 0xff6f98, 0.5], [0.42, 1.95, 0xc8a0ff, 0.44], [0.05, 1.35, 0xffffff, 0.36]]) { heart(s, color, [x, y, 0], size); s.add(forms.tube, { color: 0xffffff, at: [x * 0.5, y * 0.5, 0], scale: [0.02, y, 0.02], turn: [0, 0, -x * 0.5] }); }
  },
  (s) => {
    box(s, 0x2c2444, [0, 0.8, 0], [1.6, 1.5, 0.85], [0, 0, 0], 0x4c3c6c);
    box(s, 0xc83e5c, [0, 0.68, 0.44], [1.4, 1.05, 0.05], [0, 0, 0], 0xf0708c);
    for (const x of [-0.36, 0.36]) { disc(s, 0x241c38, [x, 0.68, 0.48], 0.31, 0.05); disc(s, 0xffb45c, [x, 0.68, 0.52], 0.1, 0.05, [Math.PI / 2, 0, 0], 0.4); }
    for (let i = 0; i < 4; i++) ball(s, GOLD, [-0.5 + i * 0.33, 1.38, 0.44], 0.07, 0xffffff, 0.5);
  },
  (s) => {
    s.add(forms.tube, { color: 0x7a3c30, topColor: 0xc06c48, at: [0, 0.28, 0], scale: [0.85, 0.56, 0.85] });
    s.add(forms.ring, { color: GOLD, at: [0, 0.56, 0], scale: [0.85, 0.85, 1.1], turn: [Math.PI / 2, 0, 0], glow: 0.3 });
    for (const [x, z, size, color] of [[0, 0, 1.5, 0xff7a2a], [-0.35, 0.15, 1, 0xff9c34], [0.36, 0.1, 1.1, 0xffa83c], [0.05, 0.3, 0.75, 0xffe07a]]) s.add(forms.cone, { color, topColor: 0xffe88a, at: [x, 0.55 + size / 2, z], scale: [size * 0.32, size, size * 0.32], glow: 0.7, sway: 0.03 });
  },
  (s) => {
    puff(s, 1, GOLD);
    ball(s, GOLD, [0, 0.55, 0], [0.7, 0.45, 0.6]);
    s.add(forms.tube, { color: 0xd03c48, at: [0, 1.4, 0], scale: [0.11, 2.4, 0.11], turn: [0, 0, 0.12] });
    for (const y of [0.45, 2.5]) s.add(forms.tube, { color: GOLD, topColor: 0xfff0b0, at: [-(y - 1.4) * 0.12, y, 0], scale: [0.15, 0.36, 0.15], turn: [0, 0, 0.12], glow: 0.3 });
  },
  (s) => {
    box(s, 0xf4d8f4, [0, 0.4, 0], [1.7, 0.7, 1.4], [0, 0, 0], 0xffffff);
    s.add(forms.tube, { color: 0x2c3054, topColor: 0x4c5488, at: [-0.1, 0.8, 0], scale: [0.6, 0.08, 0.6] });
    s.add(forms.tube, { color: 0xff8fc0, at: [-0.1, 0.86, 0], scale: [0.22, 0.05, 0.22], glow: 0.4 });
    box(s, GOLD, [0.62, 0.92, 0.1], [0.08, 0.08, 0.8], [0, 0.4, 0]);
    ball(s, 0xb8c8f8, [-0.1, 1.75, 0], 0.46, 0xffffff, 0.3);
    s.add(forms.tube, { color: 0xffffff, at: [-0.1, 1.15, 0], scale: [0.03, 0.6, 0.03] });
  },
  (s) => {
    puff(s, 0.95);
    box(s, 0xf4a8ac, [-0.42, 1.25, 0], [0.36, 1.7, 0.4], [0, 0, 0], 0xffe4e4, 0.2);
    box(s, SERENITY, [0.36, 1.92, 0], [0.86, 0.34, 0.4], [0, 0, 0], 0xe4ecff, 0.2);
    box(s, SERENITY, [0.42, 1.2, 0], [0.34, 1.5, 0.4], [0, 0, -0.3], 0xe4ecff, 0.2);
  },
];

const FAIR: Draw[] = [
  (s) => {
    box(s, 0xc8ced8, [0, 0.95, 0], [2.6, 1.5, 0.7], [0, 0, 0], 0xf0f3f8);
    for (const x of [-0.78, 0.78]) { disc(s, INK, [x, 0.85, 0.37], 0.5, 0.06); disc(s, 0x8a92a6, [x, 0.85, 0.42], 0.22, 0.06); }
    box(s, INK, [0, 1.05, 0.37], [0.5, 0.4, 0.06]);
    box(s, ROSE, [0, 1.5, 0.37], [2.2, 0.16, 0.05]);
    s.add(new THREE.TorusGeometry(0.9, 0.07, 6, 16, Math.PI), { color: INK, at: [0, 1.66, 0] });
  },
  (s) => {
    for (const [x, z, tilt] of [[-0.5, 0, 0], [0.7, 0.3, 0.2]]) {
      box(s, 0xe86430, [x, 0.08, z], [1, 0.14, 1], [0, tilt, 0]);
      s.add(new THREE.ConeGeometry(0.4, 1.3, 14), { color: 0xf0702c, topColor: 0xff9c54, at: [x, 0.78, z] });
      s.add(new THREE.CylinderGeometry(0.2, 0.29, 0.28, 14), { color: 0xffffff, at: [x, 0.84, z], glow: 0.2 });
    }
  },
  (s) => {
    for (const [x, z, paint] of [[-0.55, 0, 0xf08c9c], [0.6, 0.2, SERENITY]]) {
      s.add(forms.tube, { color: 0xd4dae4, topColor: 0xffffff, at: [x, 0.5, z], scale: [0.48, 1, 0.48] });
      s.add(forms.tube, { color: paint, at: [x, 1, z], scale: [0.44, 0.05, 0.44], glow: 0.2 });
      ball(s, paint, [x + 0.2, 0.72, z + 0.42], [0.12, 0.34, 0.09], paint);
    }
    ball(s, 0xf08c9c, [0, 0.04, 0.9], [0.7, 0.04, 0.36], 0xf08c9c);
  },
  (s) => {
    box(s, 0xb87440, [0, 1.3, 0], [1.4, 2.6, 1], [0, 0, 0], 0xe8a868);
    disc(s, INK, [0, 0.85, 0.51], 0.5, 0.06); disc(s, 0x6a7088, [0, 0.85, 0.55], 0.2, 0.06);
    disc(s, INK, [0, 1.95, 0.51], 0.32, 0.06); disc(s, 0x6a7088, [0, 1.95, 0.55], 0.12, 0.06);
  },
  (s) => {
    ball(s, 0xffa034, [0, 1.7, 0], [0.85, 0.85, 0.5], 0xffd873, 0.3);
    for (let i = 0; i < 11; i++) { const a = (i / 11) * Math.PI * 2; ball(s, 0xff7c30, [Math.cos(a) * 1.32, 1.7 + Math.sin(a) * 1.32, 0], [0.13 + Math.abs(Math.cos(a)) * 0.16, 0.13 + Math.abs(Math.sin(a)) * 0.16, 0.12], 0xffa050, 0.3); }
    puff(s, 1.2, 0xe8eeff);
  },
];

const cache = new Map<string, THREE.BufferGeometry>();
function made(key: string, draw: Draw) {
  let geometry = cache.get(key);
  if (!geometry) {
    const sculpt = new Sculpt();
    draw(sculpt);
    cache.set(key, (geometry = sculpt.build()));
  }
  return geometry;
}

export const obstacle = (stage: number) => made(`o${stage}`, OBSTACLES[(stage - 1) % OBSTACLES.length]);
export const fairground = (index: number) => made(`f${index % FAIR.length}`, FAIR[index % FAIR.length]);
export const FAIR_COUNT = FAIR.length;

export function warmStage(stage: number) {
  obstacle(stage);
  for (let i = 0; i < FAIR_COUNT; i++) fairground(i);
}
