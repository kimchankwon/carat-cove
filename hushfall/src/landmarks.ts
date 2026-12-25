import * as THREE from 'three';
import { forms, Sculpt } from './sculpt';

const ROSE = 0xf7cac9;
const SERENITY = 0x92a8d1;
const GOLD = 0xf3bd4a;
type Draw = (s: Sculpt) => void;

function heart(s: Sculpt, y: number, size: number, color: number, z = 0) {
  for (const side of [-1, 1]) s.add(forms.ball, { color, topColor: 0xffffff, at: [side * size * 0.42, y + size * 0.32, z], scale: [size * 0.56, size * 0.56, size * 0.34], glow: 0.25 });
  s.add(forms.gem, { color, at: [0, y - size * 0.16, z], scale: [size * 0.92, size * 0.86, size * 0.34], glow: 0.25 });
}

function clouds(s: Sculpt, list: [number, number, number, number][], color = ROSE) {
  for (const [x, y, z, r] of list) s.add(forms.ball, { color, topColor: 0xffffff, at: [x, y, z], scale: [r, r * 0.8, r] });
}

function diamond(s: Sculpt, y: number, size: number) {
  s.add(new THREE.CylinderGeometry(0.62, 1, 0.42, 8), { color: 0xc6d4f6, topColor: 0xffffff, at: [0, y + size * 0.21, 0], scale: size, glow: 0.3 });
  s.add(new THREE.CylinderGeometry(1, 0.03, 1, 8), { color: 0xef9aa8, topColor: SERENITY, at: [0, y - size * 0.5, 0], scale: size, glow: 0.3 });
}

function hand(s: Sculpt, x: number, turn: number) {
  s.add(forms.ball, { color: 0xffe0d4, topColor: 0xffffff, at: [x, 2, 0], scale: [0.4, 0.75, 0.62], turn: [0, 0, turn] });
  for (let i = 0; i < 4; i++) s.add(forms.ball, { color: 0xffe0d4, topColor: 0xffffff, at: [x - Math.sin(turn) * 0.7, 2.75, -0.42 + i * 0.28], scale: [0.18, 0.5, 0.15], turn: [0, 0, turn] });
  s.add(forms.taper, { color: SERENITY, at: [x + Math.sin(turn) * 0.7, 1.05, 0], scale: [0.36, 0.7, 0.36], turn: [0, 0, turn] });
}

function numeral(s: Sculpt, bars: [number, number, number, number, number][], color: number) {
  for (const [x, y, wide, tall, tilt] of bars) s.add(forms.cube, { color, topColor: 0xffffff, at: [x, y, 0], scale: [wide, tall, 0.5], turn: [0, 0, tilt], glow: 0.3 });
}

const DRAWINGS: Draw[] = [
  (s) => { diamond(s, 2.6, 1.5); clouds(s, [[0, 0.5, 0, 0.8], [-0.9, 0.4, 0.1, 0.6], [0.9, 0.4, 0.1, 0.6]]); },
  (s) => {
    s.add(new THREE.CylinderGeometry(0.22, 1, 1.9, 16), { color: SERENITY, topColor: 0xffffff, at: [0.2, 2.2, 0.2], turn: [0, 0, 1.2] });
    s.add(forms.ring, { color: ROSE, at: [-0.7, 1.86, 0.2], scale: [1, 1, 1.4], turn: [0, 1.57, 0], glow: 0.5 });
    s.add(forms.tube, { color: GOLD, at: [0.8, 1.5, 0.2], scale: [0.14, 1, 0.14] });
    clouds(s, [[0, 0.5, 0, 0.8], [1, 0.4, 0, 0.6]]);
  },
  (s) => {
    s.add(forms.cube, { color: 0xffeae0, topColor: 0xffffff, at: [0, 1.7, 0], scale: [3, 2, 0.24] });
    for (const side of [-1, 1]) s.add(forms.cube, { color: ROSE, at: [side * 0.72, 2.18, 0.14], scale: [1.74, 0.1, 0.06], turn: [0, 0, side * 0.56] });
    heart(s, 1.65, 0.5, 0xf0788c, 0.2);
    clouds(s, [[-1.2, 0.5, 0.2, 0.7], [1.2, 0.5, 0.2, 0.7], [0, 0.4, 0.3, 0.6]], SERENITY);
  },
  (s) => {
    s.add(forms.cube, { color: 0x23262e, topColor: 0x3a3f4c, at: [0, 1.8, 0], scale: [3.3, 1.9, 0.6], turn: [-0.2, 0, 0.14] });
    s.add(forms.cube, { color: 0x1f8f55, topColor: 0x35c47a, at: [0.13, 0.86, 0.1], scale: [3.4, 0.36, 0.7], turn: [-0.2, 0, 0.14] });
    s.add(forms.cube, { color: 0xfffaf0, at: [0, 1.86, 0.33], scale: [1.1, 1.1, 0.06], turn: [-0.2, 0, 0.14], glow: 0.3 });
    for (const side of [-1, 1]) s.add(forms.tube, { color: 0x3cdb8c, at: [side * 1.04, 1.86 + side * 0.15, 0.32], scale: [0.4, 0.08, 0.4], turn: [Math.PI / 2 - 0.2, 0, 0], glow: 0.4 });
  },
  (s) => {
    s.add(forms.ball, { color: 0x5a8ad8, topColor: 0xd8ecff, at: [0, 2, 0], scale: [0.95, 1, 0.8], glow: 0.35 });
    s.add(forms.cone, { color: 0x9fc4f4, topColor: 0xffffff, at: [0, 3.2, 0], scale: [0.72, 1.4, 0.62], glow: 0.35 });
    for (let i = 0; i < 3; i++) s.add(forms.ring, { color: 0xbfe0ff, at: [0, 0.12 + i * 0.05, 0], scale: [0.8 + i * 0.55, 0.8 + i * 0.55, 0.6], turn: [Math.PI / 2, 0, 0], glow: 0.4 });
  },
  (s) => { hand(s, -0.62, -0.3); hand(s, 0.62, 0.3); for (let i = 0; i < 5; i++) s.add(forms.gem, { color: 0xffd873, at: [Math.sin((i - 2) * 0.5) * 1.6, 3.4 + Math.cos((i - 2) * 0.5) * 0.7, 0], scale: [0.1, 0.32, 0.1], turn: [0, 0, -(i - 2) * 0.5], glow: 1 }); },
  (s) => {
    s.add(forms.tube, { color: 0xffffff, at: [0, 1.6, 0], scale: [0.08, 3.2, 0.08] });
    for (let i = 0; i < 8; i++) s.add(forms.cube, { color: i % 2 ? ROSE : 0x8fd0f0, topColor: 0xffffff, at: [Math.cos(i * 0.785) * 0.8, 3.1, Math.sin(i * 0.785) * 0.8], scale: [1.05, 0.08, 0.66], turn: [0, -i * 0.785, -0.36] });
    s.add(forms.ball, { color: GOLD, at: [0, 3.4, 0], scale: 0.16 });
    s.add(forms.ball, { color: 0xf5a3b4, topColor: 0xffffff, at: [1.1, 0.5, 0.5], scale: 0.5 });
  },
  (s) => {
    s.add(forms.cube, { color: 0xf2dcd8, topColor: 0xffffff, at: [0, 1.1, 0], scale: [2.3, 2, 1.7] });
    s.add(new THREE.CylinderGeometry(0.05, 1.9, 1.3, 4), { color: 0x7488c8, topColor: 0xbccaf0, at: [0, 2.7, 0], turn: [0, Math.PI / 4, 0] });
    s.add(forms.cube, { color: 0xb0704a, at: [0.4, 0.72, 0.87], scale: [0.6, 1.3, 0.06] });
    s.add(forms.cube, { color: 0xffe08a, at: [-0.55, 1.2, 0.87], scale: [0.66, 0.66, 0.06], glow: 1 });
    s.add(forms.ball, { color: 0xffd873, at: [0.95, 1.7, 0.95], scale: 0.14, glow: 1 });
  },
  (s) => {
    s.add(forms.tube, { color: 0x3d6a54, at: [0, 1.4, 0], scale: [0.09, 2.8, 0.09] });
    for (let i = 0; i < 9; i++) { const r = 0.2 + i * 0.055; s.add(forms.ball, { color: 0x702848, topColor: 0xc8587c, at: [Math.cos(i * 2.4) * r, 3.1 - i * 0.03, Math.sin(i * 2.4) * r], scale: [0.4, 0.5, 0.2], turn: [0, -i * 2.4 + Math.PI / 2, 0] }); }
    for (const side of [-1, 1]) s.add(forms.ball, { color: 0x3d6a54, topColor: 0x78b090, at: [side * 0.45, 1.3 + side * 0.3, 0], scale: [0.5, 0.13, 0.22], turn: [0, 0, side * 0.5] });
    for (let i = 0; i < 5; i++) s.add(forms.ball, { color: 0xa04868, at: [Math.cos(i * 1.7) * 1.2, 0.08, Math.sin(i * 1.7) * 0.9], scale: [0.26, 0.05, 0.18], turn: [0, i, 0] });
  },
  (s) => {
    s.add(forms.tube, { color: 0xa06a3a, at: [0, 1.7, 0], scale: [0.11, 3.4, 0.11] });
    for (const [side, y, color] of [[-1, 2.9, 0xf5a3b4], [1, 2.1, 0x8fb4e8]]) {
      s.add(forms.cube, { color, topColor: 0xffffff, at: [side * 0.6, y, 0.12], scale: [1.7, 0.55, 0.12] });
      s.add(new THREE.CylinderGeometry(0.42, 0.42, 0.12, 3), { color, topColor: 0xffffff, at: [side * 1.62, y, 0.12], turn: [Math.PI / 2, side * Math.PI / 2, 0] });
    }
    s.add(forms.cube, { color: 0xd98a4a, topColor: 0xf6b878, at: [1.2, 0.45, 0.6], scale: [1.1, 0.8, 0.4] });
    s.add(forms.cube, { color: 0x6a4326, at: [1.2, 0.93, 0.6], scale: [0.4, 0.14, 0.1] });
  },
  (s) => {
    s.add(forms.ball, { color: ROSE, topColor: 0xffffff, at: [0, 3.1, 0], scale: 0.52, glow: 0.4 });
    s.add(forms.ball, { color: SERENITY, topColor: 0xffffff, at: [0, 1.5, 0], scale: 0.52, glow: 0.4 });
    s.add(forms.cone, { color: SERENITY, topColor: 0xc4d3f4, at: [-0.2, 0.85, 0], scale: [0.36, 1.2, 0.36], turn: [0, 0, 2.7], glow: 0.4 });
    s.add(forms.taper, { color: 0xb87a48, topColor: 0xe8b478, at: [1.4, 1.2, 0.2], scale: [0.2, 2.4, 0.2], turn: [0, 0, -0.35] });
    s.add(forms.ball, { color: 0xffffff, at: [1, 0.3, 0.7], scale: 0.3 });
  },
  (s) => { heart(s, 2.4, 1.5, 0xf58ca4); clouds(s, [[-0.9, 0.5, 0, 0.7], [0, 0.4, 0.2, 0.7], [0.9, 0.5, 0, 0.7]], SERENITY); },
  (s) => {
    for (const [x, y, r] of [[0, 1.1, 0.95], [0.1, 2, 0.7]]) s.add(forms.ball, { color: 0xc83e5c, topColor: 0xff94a0, at: [x, y, 0], scale: [r, r * 0.8, 0.2] });
    s.add(forms.cube, { color: 0x5c3a2a, at: [0.12, 3.3, 0.06], scale: [0.22, 2.3, 0.14] });
    s.add(forms.cube, { color: 0xffe6c8, at: [0.12, 4.55, 0.06], scale: [0.42, 0.55, 0.14] });
    for (const y of [1.1, 1.5]) s.add(forms.cube, { color: 0xf4f6ff, at: [0.04, y, 0.2], scale: [0.62, 0.14, 0.06], glow: 0.4 });
  },
  (s) => {
    s.add(forms.ball, { color: 0xff9c34, topColor: 0xffe07a, at: [0, 2.5, 0], scale: [1.05, 1.05, 0.7], glow: 0.55 });
    for (let i = 0; i < 12; i++) s.add(forms.ball, { color: 0xff7a2a, at: [Math.cos(i * 0.5236) * 1.65, 2.5 + Math.sin(i * 0.5236) * 1.65, 0], scale: [0.15, i % 2 ? 0.44 : 0.3, 0.12], turn: [0, 0, i * 0.5236 - Math.PI / 2], glow: 0.6 });
    clouds(s, [[-0.9, 0.55, 0.3, 0.7], [0.1, 0.45, 0.4, 0.8], [1, 0.55, 0.3, 0.65]]);
  },
  (s) => {
    s.add(forms.tube, { color: 0xc83e4c, at: [0.2, 2.4, 0], scale: [0.14, 4.2, 0.14], turn: [0, 0, 0.35] });
    for (const side of [-1, 1]) s.add(forms.tube, { color: GOLD, at: [0.2 - side * 0.66, 2.4 + side * 1.82, 0], scale: [0.18, 0.55, 0.18], turn: [0, 0, 0.35], glow: 0.4 });
    clouds(s, [[-0.9, 0.7, 0.2, 0.7], [0, 0.6, 0.3, 0.85], [0.95, 0.7, 0.2, 0.65], [1.6, 0.9, 0, 0.4]], GOLD);
  },
  (s) => {
    s.add(forms.tube, { color: 0x232848, topColor: 0x4a5488, at: [0, 2.3, 0], scale: [1.4, 0.14, 1.4], turn: [1.2, 0, 0] });
    s.add(forms.tube, { color: ROSE, at: [0, 2.34, 0.08], scale: [0.5, 0.16, 0.5], turn: [1.2, 0, 0], glow: 0.4 });
    s.add(forms.ring, { color: 0xffe9a8, at: [0, 4.1, 0], scale: [0.95, 0.95, 0.8], turn: [1.3, 0, 0], glow: 1 });
    clouds(s, [[-1.3, 0.8, 0, 0.8], [-0.4, 0.6, 0.4, 0.9], [0.5, 0.6, 0.4, 0.9], [1.3, 0.8, 0, 0.8]], 0xe8e4ff);
  },
  (s) => {
    numeral(s, [[-1.05, 2, 0.6, 3.2, 0], [-1.42, 3.2, 0.7, 0.42, 0.7]], ROSE);
    numeral(s, [[0.85, 3.32, 1.9, 0.58, 0], [0.98, 1.8, 0.6, 3.1, -0.36]], SERENITY);
    clouds(s, [[-1.2, 0.35, 0.3, 0.6], [0, 0.3, 0.4, 0.6], [1.1, 0.35, 0.3, 0.6]]);
  },
];

const cache = new Map<number, THREE.BufferGeometry>();

export function landmark(stage: number) {
  let geometry = cache.get(stage);
  if (!geometry) {
    const sculpt = new Sculpt();
    DRAWINGS[(stage - 1) % DRAWINGS.length](sculpt);
    cache.set(stage, (geometry = sculpt.build()));
  }
  return geometry;
}

let bank: THREE.BufferGeometry | null = null;

export function cloudBank() {
  if (bank) return bank;
  const sculpt = new Sculpt();
  const list: [number, number, number, number][] = [[0, 0.5, 0, 1.2], [-1.3, 0.35, 0.2, 0.9], [1.35, 0.4, 0.1, 1], [0.6, 1.1, -0.3, 0.8], [-0.6, 0.95, -0.2, 0.75]];
  for (const [x, y, z, r] of list) sculpt.add(forms.ball, { color: 0xf2b8bc, topColor: 0xffffff, at: [x, y, z], scale: [r, r * 0.8, r * 0.8] });
  return (bank = sculpt.build());
}
