import * as THREE from 'three';
import { clamp, easeOut, easeOutBack } from './math';
import type { MonsterBody, MonsterBuilder, MonsterId, MonsterPose } from './monsterTypes';
import { forms, Sculpt } from './sculpt';
import { ActorMaterial } from './shading';

const ROSE = 0xf7cac9;
const SERENITY = 0x92a8d1;
const INK = 0x1c2140;
const TAPE_GREEN = 0x1f8f55;
const GOLD = 0xf3bd4a;

type Vec3 = [number, number, number];
const geometryCache = new Map<string, THREE.BufferGeometry>();

function cached(key: string, make: (sculpt: Sculpt) => void) {
  let geometry = geometryCache.get(key);
  if (!geometry) {
    const sculpt = new Sculpt();
    make(sculpt);
    geometry = sculpt.build();
    geometryCache.set(key, geometry);
  }
  return geometry;
}

function face(sculpt: Sculpt, y: number, z: number, gap: number, size: number, options: { iris?: number; brow?: number; mouth?: number } = {}) {
  const { iris = INK, brow = INK, mouth = INK } = options;
  for (const side of [-1, 1]) {
    sculpt.add(forms.ball, { color: 0xffffff, at: [gap * side, y, z], scale: [size, size * 1.12, size * 0.5], glow: 0.75 });
    sculpt.add(forms.ball, { color: iris, at: [gap * side * 0.86, y - size * 0.08, z + size * 0.34], scale: [size * 0.52, size * 0.66, size * 0.3], glow: iris === INK ? 0 : 1 });
    sculpt.add(forms.ball, { color: 0xffffff, at: [gap * side * 0.86 + size * 0.18, y + size * 0.2, z + size * 0.6], scale: size * 0.16, glow: 1 });
    sculpt.add(forms.cube, { color: brow, at: [gap * side, y + size * 1.08, z + size * 0.32], scale: [size * 2, size * 0.42, size * 0.4], turn: [0, 0, side * 0.42] });
  }
  sculpt.add(forms.ball, { color: mouth, at: [0, y - size * 1.5, z + size * 0.1], scale: [size * 0.6, size * 0.28, size * 0.25] });
}

function puffs(sculpt: Sculpt, list: [number, number, number, number][], color: number, topColor: number, glow = 0) {
  for (const [x, y, z, r] of list) sculpt.add(forms.ball, { color, topColor, at: [x, y, z], scale: r, glow });
}

function feet(sculpt: Sculpt, gap: number, size: number, color: number, z = 0.05) {
  for (const side of [-1, 1]) sculpt.add(forms.ball, { color, at: [gap * side, size * 0.6, z], scale: [size, size * 0.65, size * 1.25] });
}

class Rig implements MonsterBody {
  readonly root = new THREE.Group();
  readonly rig = new THREE.Group();
  readonly materials: ActorMaterial[] = [];

  constructor(readonly height: number, private motion: (rig: Rig, pose: MonsterPose) => void) {
    this.root.add(this.rig);
  }

  part(geometry: THREE.BufferGeometry, wobble = 0, at?: Vec3) {
    const material = new ActorMaterial();
    material.own.uWobble.value = wobble;
    const mesh = new THREE.Mesh(geometry, material);
    if (at) mesh.position.set(...at);
    this.rig.add(mesh);
    this.materials.push(material);
    return mesh;
  }

  shine(amount: number) {
    for (const material of this.materials) material.own.uGlowBoost.value = amount;
  }

  animate(pose: MonsterPose) {
    const { rig } = this;
    rig.position.set(0, 0, 0);
    rig.rotation.set(0, 0, 0);
    rig.scale.set(1, 1, 1);
    this.motion(this, pose);
    const { phase, progress } = pose;
    if (phase === 'spawn') {
      rig.scale.multiplyScalar(Math.max(0.01, easeOutBack(progress)));
      rig.position.y -= (1 - easeOut(progress)) * this.height * 0.7;
    }
    const dissolve = phase === 'death' ? clamp((progress - 0.35) / 0.65, 0, 1) : 0;
    for (const material of this.materials) material.own.uDissolve.value = dissolve;
  }
}

const squash = (node: THREE.Object3D, height: number) => {
  const wide = 1 / Math.sqrt(Math.max(0.2, height));
  node.scale.set(wide, height, wide);
};

const builders: Record<MonsterId, MonsterBuilder> = {
  hushling: () => {
    const rig = new Rig(1.15, ({ rig: node }, { phase, progress, time }) => {
      const bounce = Math.abs(Math.sin(time * 7));
      if (phase === 'windup') { squash(node, 1 - progress * 0.36); node.rotation.x = -progress * 0.25; }
      else if (phase === 'strike') { squash(node, 0.86); node.rotation.x = 0.4; node.position.y = Math.sin(progress * Math.PI) * 0.5; }
      else if (phase === 'recover') squash(node, 1 + Math.sin(progress * 18) * 0.14 * (1 - progress));
      else if (phase === 'death') node.rotation.y = progress * 5;
      else { squash(node, 0.9 + bounce * 0.2); node.position.y = bounce * 0.22; }
    });
    rig.part(cached('cloudling', (s) => {
      puffs(s, [[0, 0.5, 0, 0.44], [-0.4, 0.4, 0, 0.3], [0.42, 0.42, -0.02, 0.32], [-0.2, 0.78, -0.08, 0.3], [0.2, 0.84, -0.06, 0.34], [0, 0.42, -0.34, 0.3]], 0x5f78b8, 0xc4d3f4);
      for (const side of [-1, 1]) s.add(forms.ball, { color: 0xff9fae, at: [side * 0.34, 0.46, 0.33], scale: [0.09, 0.06, 0.05], glow: 0.5 });
      face(s, 0.62, 0.4, 0.17, 0.13);
      feet(s, 0.2, 0.13, 0x46599a);
    }), 0.012);
    return rig;
  },

  echo: () => {
    let reels: THREE.Mesh[] = [];
    let ribbon: THREE.Mesh;
    const rig = new Rig(1.45, ({ rig: node }, { phase, progress, time }) => {
      const spin = phase === 'windup' ? -time * 26 : phase === 'strike' ? time * 30 : time * 4;
      reels.forEach((reel) => { reel.rotation.z = spin; });
      ribbon.scale.y = phase === 'windup' ? 1 + progress * 0.8 : 1;
      if (phase === 'windup') { node.rotation.x = -progress * 0.45; node.position.z = -progress * 0.25; }
      else if (phase === 'strike') { node.rotation.x = 0.7 * Math.sin(progress * Math.PI); node.position.y = 0.2; }
      else if (phase === 'death') node.rotation.set(0, progress * 9, progress * 0.6);
      else { node.rotation.z = Math.sin(time * 8) * 0.13; node.position.y = Math.abs(Math.sin(time * 8)) * 0.12; }
    });
    rig.part(cached('tape', (s) => {
      s.add(forms.cube, { color: 0x23262e, topColor: 0x3a3f4c, at: [0, 0.82, 0], scale: [1.62, 0.96, 0.36] });
      s.add(forms.cube, { color: TAPE_GREEN, topColor: 0x2fb870, at: [0, 0.3, 0], scale: [1.72, 0.2, 0.44] });
      s.add(forms.cube, { color: TAPE_GREEN, topColor: 0x35c47a, at: [0, 1.34, 0], scale: [1.72, 0.14, 0.44] });
      for (const side of [-1, 1]) s.add(forms.cube, { color: GOLD, at: [side * 0.84, 0.82, 0], scale: [0.07, 1.02, 0.42] });
      s.add(forms.cube, { color: 0xfffaf0, at: [0, 0.86, 0.19], scale: [0.52, 0.62, 0.04], glow: 0.3 });
      s.add(forms.cube, { color: ROSE, at: [0, 0.68, 0.215], scale: [0.52, 0.09, 0.03], glow: 0.4 });
      s.add(forms.cube, { color: SERENITY, at: [0, 0.59, 0.215], scale: [0.52, 0.09, 0.03], glow: 0.4 });
      for (const side of [-1, 1]) s.add(forms.cube, { color: INK, at: [side * 0.12, 1.08, 0.24], scale: [0.2, 0.06, 0.05], turn: [0, 0, side * 0.45] });
      s.add(forms.ball, { color: INK, at: [0, 0.88, 0.22], scale: [0.09, 0.05, 0.03] });
      feet(s, 0.42, 0.16, 0x1a6b42);
    }));
    const reel = cached('tape-reel', (s) => {
      s.add(forms.tube, { color: 0xffffff, scale: [0.23, 0.05, 0.23], turn: [Math.PI / 2, 0, 0], glow: 0.55 });
      s.add(forms.tube, { color: 0x16382a, at: [0, 0, 0.03], scale: [0.12, 0.05, 0.12], turn: [Math.PI / 2, 0, 0] });
      for (let i = 0; i < 3; i++) s.add(forms.cube, { color: 0x3cdb8c, at: [Math.cos(i * 2.09) * 0.14, Math.sin(i * 2.09) * 0.14, 0.05], scale: [0.09, 0.05, 0.03], turn: [0, 0, i * 2.09], glow: 1 });
    });
    reels = [-1, 1].map((side) => rig.part(reel, 0, [side * 0.52, 0.88, 0.2]));
    ribbon = rig.part(cached('tape-ribbon', (s) => {
      for (let i = 0; i < 5; i++) s.add(forms.cube, { color: 0x4a3630, topColor: 0x7a5a4c, at: [Math.sin(i * 1.2) * 0.1, 0.1 + i * 0.13, 0], scale: [0.13, 0.15, 0.03], turn: [0, i * 0.5, Math.cos(i * 1.2) * 0.5], sway: 0.06 });
    }), 0, [0.5, 1.36, 0]);
    return rig;
  },

  static: () => {
    let cones: THREE.Mesh[] = [];
    const rig = new Rig(1.35, ({ rig: node, ...self }, { phase, progress, time }) => {
      const thump = Math.max(0, Math.sin(time * 9));
      const loud = phase === 'windup' ? 1 + progress * 0.5 : phase === 'strike' ? 1.5 - progress * 0.5 : 1 + thump * 0.12;
      cones.forEach((cone) => cone.scale.setScalar(loud));
      self.materials[0].own.uGlowBoost.value = phase === 'windup' ? progress : 0;
      if (phase === 'windup') node.rotation.z = Math.sin(time * 50) * 0.05;
      else if (phase === 'strike') node.rotation.x = -0.35 * Math.sin(progress * Math.PI);
      else if (phase === 'death') node.rotation.set(progress * 2, progress * 4, 0);
      else { node.position.y = thump * 0.14; node.rotation.z = Math.sin(time * 4.5) * 0.09; }
    });
    rig.part(cached('radio', (s) => {
      s.add(forms.cube, { color: 0x8f98b4, topColor: 0xd9deec, at: [0, 0.68, 0], scale: [1.56, 0.86, 0.5] });
      s.add(forms.cube, { color: SERENITY, topColor: 0xb8c8ec, at: [0, 1.06, 0], scale: [1.6, 0.16, 0.54] });
      s.add(forms.cube, { color: ROSE, at: [0, 0.3, 0], scale: [1.6, 0.1, 0.54] });
      for (const side of [-1, 1]) s.add(forms.cube, { color: 0x444c6c, at: [side * 0.62, 1.27, 0], scale: [0.09, 0.32, 0.12] });
      s.add(forms.cube, { color: 0x444c6c, at: [0, 1.44, 0], scale: [1.34, 0.1, 0.14] });
      s.add(forms.tube, { color: 0xc8cede, at: [0.68, 1.62, -0.16], scale: [0.02, 0.8, 0.02], turn: [0, 0, -0.35] });
      s.add(forms.ball, { color: 0xff8fa0, at: [0.82, 2, -0.16], scale: 0.06, glow: 1 });
      s.add(forms.cube, { color: 0x2b3050, at: [0, 0.62, 0.26], scale: [0.34, 0.24, 0.03] });
      for (let i = 0; i < 3; i++) s.add(forms.cube, { color: [ROSE, GOLD, SERENITY][i], at: [-0.1 + i * 0.1, 0.6 + (i % 2) * 0.04, 0.285], scale: [0.06, 0.1 + (i % 2) * 0.08, 0.02], glow: 1 });
      for (const side of [-1, 1]) s.add(forms.cube, { color: INK, at: [side * 0.42, 1.03, 0.3], scale: [0.46, 0.08, 0.08], turn: [0, 0, side * 0.32] });
      feet(s, 0.46, 0.15, 0x444c6c);
    }));
    const cone = cached('radio-cone', (s) => {
      s.add(forms.tube, { color: 0x272c48, scale: [0.27, 0.05, 0.27], turn: [Math.PI / 2, 0, 0] });
      s.add(forms.ring, { color: 0xffffff, at: [0, 0, 0.03], scale: [0.25, 0.25, 0.2], glow: 0.5 });
      s.add(forms.ball, { color: 0xffffff, at: [0, 0, 0.02], scale: [0.16, 0.16, 0.07], glow: 0.8 });
      s.add(forms.ball, { color: INK, at: [0, -0.01, 0.08], scale: [0.08, 0.09, 0.04] });
    });
    cones = [-1, 1].map((side) => rig.part(cone, 0, [side * 0.46, 0.68, 0.27]));
    return rig;
  },

  feedback: () => {
    const rig = new Rig(1.5, ({ rig: node }, { phase, progress, time }) => {
      if (phase === 'windup') { node.rotation.x = -progress * 0.55 + Math.sin(time * 55) * 0.04; squash(node, 1 - progress * 0.18); node.position.z = -progress * 0.3; }
      else if (phase === 'strike') { node.rotation.x = 1.15; node.rotation.z = Math.sin(time * 40) * 0.08; node.position.y = 0.32; }
      else if (phase === 'recover') node.rotation.z = Math.sin(progress * 15) * 0.4 * (1 - progress);
      else if (phase === 'death') node.rotation.set(0, progress * 10, progress);
      else { node.position.y = Math.abs(Math.sin(time * 9)) * 0.18; node.rotation.z = Math.sin(time * 9) * 0.14; }
    });
    rig.part(cached('cone', (s) => {
      s.add(forms.cube, { color: 0xd9531e, topColor: 0xff7a35, at: [0, 0.2, 0], scale: [1.1, 0.16, 1.1] });
      const rings: [number, number, number, number][] = [[0.46, 0.38, 0.32, 0xff7430], [0.38, 0.28, 0.3, 0xffffff], [0.28, 0.2, 0.28, 0xff7a35], [0.2, 0.13, 0.24, 0xffffff], [0.13, 0.06, 0.24, 0xff8440]];
      let y = 0.28;
      for (const [low, high, tall, color] of rings) {
        s.add(new THREE.CylinderGeometry(high, low, tall, 18), { color, at: [0, y + tall / 2, 0], glow: color === 0xffffff ? 0.35 : 0 });
        y += tall;
      }
      face(s, 0.76, 0.36, 0.15, 0.12);
      feet(s, 0.28, 0.15, 0xb8420f);
    }));
    return rig;
  },

  moth: () => {
    let rays: THREE.Mesh;
    const rig = new Rig(2, ({ rig: node, ...self }, { phase, progress, time }) => {
      node.position.y = 0.35 + Math.sin(time * 3) * 0.16;
      rays.rotation.z = time * (phase === 'windup' ? 9 : 1.4);
      const flare = phase === 'windup' ? 1 - progress * 0.3 : phase === 'strike' ? 1 + Math.sin(progress * Math.PI) * 0.55 : 1 + Math.sin(time * 5) * 0.06;
      rays.scale.set(flare, flare, 1);
      node.rotation.x = -0.35;
      if (phase === 'death') node.rotation.z = progress * 7;
      for (const material of self.materials) material.own.uGlowBoost.value = phase === 'windup' ? progress * 0.35 : 0;
    });
    rig.part(cached('sun', (s) => {
      s.add(forms.ball, { color: 0xf09a2a, topColor: 0xffd45c, at: [0, 1.1, 0], scale: [0.5, 0.5, 0.34] });
      for (const side of [-1, 1]) s.add(forms.ball, { color: 0xff7f50, at: [side * 0.3, 0.98, 0.27], scale: [0.09, 0.06, 0.05] });
      face(s, 1.16, 0.3, 0.17, 0.12, { brow: 0x8a3c10 });
      puffs(s, [[-0.28, 0.6, 0.1, 0.17], [0, 0.55, 0.14, 0.21], [0.28, 0.6, 0.1, 0.17]], SERENITY, 0xffffff);
    }));
    rays = rig.part(cached('sun-rays', (s) => {
      for (let i = 0; i < 10; i++) {
        const angle = (i / 10) * Math.PI * 2;
        const long = i % 2 ? 0.24 : 0.17;
        s.add(forms.ball, { color: i % 2 ? 0xff7a2a : 0xffa63c, at: [-Math.sin(angle) * 0.78, Math.cos(angle) * 0.78, -0.05], scale: [0.1, long, 0.07], turn: [0, 0, angle], glow: 0.4 });
      }
    }), 0, [0, 1.1, 0]);
    return rig;
  },

  muffler: () => {
    let woofer: THREE.Mesh;
    let fists: THREE.Mesh[] = [];
    const rig = new Rig(2.7, ({ rig: node }, { phase, progress, time }) => {
      const thump = Math.max(0, Math.sin(time * 5));
      woofer.scale.setScalar(phase === 'windup' ? 1 + progress * 0.35 : 1 + thump * 0.09);
      fists.forEach((fist, i) => {
        const side = i ? 1 : -1;
        const lift = phase === 'windup' ? progress * 1.7 : phase === 'strike' ? 1.7 * Math.max(0, 1 - progress * 5) : Math.sin(time * 4 + i * Math.PI) * 0.12;
        fist.position.set(side * (1.18 - (phase === 'windup' ? progress * 0.35 : 0)), 0.95 + lift, 0.3 + (phase === 'strike' ? 0.9 : 0));
      });
      if (phase === 'windup') node.rotation.x = -progress * 0.2;
      else if (phase === 'strike') node.rotation.x = 0.32 * Math.sin(progress * Math.PI);
      else if (phase === 'death') { node.rotation.x = -progress * 1.2; node.rotation.z = Math.sin(time * 30) * 0.06; }
      else { node.rotation.z = Math.sin(time * 4) * 0.06; node.position.y = Math.abs(Math.sin(time * 4)) * 0.1; }
    });
    rig.part(cached('speaker', (s) => {
      s.add(forms.cube, { color: 0x7a3f24, topColor: 0xc9743a, at: [0, 1.4, 0], scale: [1.6, 2.2, 1.1] });
      s.add(forms.cube, { color: 0x2a2233, at: [0, 1.4, 0.53], scale: [1.4, 2, 0.08] });
      s.add(forms.cube, { color: GOLD, at: [0, 2.53, 0], scale: [1.66, 0.08, 1.16] });
      face(s, 2.05, 0.6, 0.3, 0.19, { brow: 0x5a2a14 });
      for (const side of [-1, 1]) s.add(forms.ball, { color: GOLD, at: [side * 0.58, 0.52, 0.58], scale: 0.05, glow: 0.8 });
      feet(s, 0.48, 0.3, 0x4a2818, 0.12);
    }));
    woofer = rig.part(cached('speaker-woofer', (s) => {
      s.add(forms.tube, { color: 0x151020, scale: [0.56, 0.08, 0.56], turn: [Math.PI / 2, 0, 0] });
      s.add(forms.ring, { color: ROSE, at: [0, 0, 0.05], scale: [0.5, 0.5, 0.4], glow: 0.7 });
      s.add(forms.ring, { color: SERENITY, at: [0, 0, 0.06], scale: [0.34, 0.34, 0.4], glow: 0.7 });
      s.add(forms.ball, { color: 0x4a3f5c, topColor: 0x8a7fa0, at: [0, 0, 0.05], scale: [0.18, 0.18, 0.12] });
    }), 0, [0, 1.12, 0.6]);
    const fist = cached('speaker-fist', (s) => {
      s.add(forms.ball, { color: 0x7a3f24, topColor: 0xd9854a, scale: [0.36, 0.36, 0.38] });
      s.add(forms.ring, { color: GOLD, at: [0, 0.16, 0], scale: [0.3, 0.3, 0.5], turn: [Math.PI / 2, 0, 0] });
    });
    fists = [-1, 1].map(() => rig.part(fist));
    return rig;
  },

  lantern: () => {
    let lid: THREE.Mesh;
    const rig = new Rig(1.9, ({ rig: node }, { phase, progress, time }) => {
      node.position.y = 0.28 + Math.sin(time * 2.2) * 0.12;
      node.rotation.z = Math.sin(time * 1.7) * 0.09;
      lid.position.y = 1.32 + (phase === 'windup' ? progress * 0.25 : 0);
      if (phase === 'windup') node.rotation.x = -0.4 * progress;
      else if (phase === 'strike') node.rotation.x = 1.1 * Math.sin(progress * Math.PI);
      else if (phase === 'death') node.rotation.set(progress * 2.4, progress * 3, 0);
    });
    rig.part(cached('bucket', (s) => {
      s.add(new THREE.CylinderGeometry(0.58, 0.46, 1.05, 20), { color: 0x8f9ab8, topColor: 0xe8edf8, at: [0, 0.78, 0] });
      s.add(new THREE.CylinderGeometry(0.575, 0.505, 0.52, 20), { color: SERENITY, topColor: 0xa9bce6, at: [0, 0.8, 0] });
      s.add(forms.ring, { color: 0xf4f7ff, at: [0, 1.3, 0], scale: [0.58, 0.58, 0.6], turn: [Math.PI / 2, 0, 0] });
      s.add(new THREE.TorusGeometry(0.6, 0.03, 6, 24, Math.PI), { color: 0x6a7290, at: [0, 1.25, -0.05], turn: [-0.5, 0, 0] });
      for (const [x, drop] of [[-0.42, 0.34], [-0.2, 0.2], [0.24, 0.28], [0.45, 0.42]]) s.add(forms.ball, { color: 0xff8fae, at: [x, 1.22 - drop * 0.5, Math.sqrt(0.36 - x * x)], scale: [0.09, drop * 0.7, 0.07], glow: 0.5 });
      face(s, 0.86, 0.55, 0.17, 0.12);
    }));
    lid = rig.part(cached('bucket-paint', (s) => {
      s.add(forms.tube, { color: 0xff8fae, scale: [0.53, 0.06, 0.53], glow: 0.55 });
      s.add(forms.tube, { color: 0xb8794a, at: [0.18, 0.34, -0.1], scale: [0.05, 0.7, 0.05], turn: [0.2, 0, -0.4] });
      s.add(forms.cube, { color: 0xc8cede, at: [0.33, 0.68, -0.03], scale: [0.18, 0.14, 0.08], turn: [0.2, 0, -0.4] });
      s.add(forms.cube, { color: ROSE, topColor: 0xff8fae, at: [0.4, 0.84, 0], scale: [0.17, 0.24, 0.07], turn: [0.2, 0, -0.4], glow: 0.4 });
    }), 0, [0, 1.32, 0]);
    return rig;
  },

  warden: () => {
    let fists: THREE.Mesh[] = [];
    let crown: THREE.Mesh;
    const rig = new Rig(4, (self, { phase, progress, time }) => {
      const { rig: node } = self;
      node.position.y = 0.35 + Math.sin(time * 2.2) * 0.14;
      crown.position.y = 3.5 + Math.sin(time * 2.2 + 0.8) * 0.12;
      crown.rotation.y = time * 0.6;
      fists.forEach((fist, i) => {
        const side = i ? 1 : -1;
        const lift = phase === 'windup' ? easeOut(progress) * 2 : phase === 'strike' ? 2 * Math.max(0, 1 - progress * 5) : Math.sin(time * 2.6 + i * 2) * 0.22;
        fist.position.set(side * (2.05 - (phase === 'windup' ? progress * 0.5 : 0)), 1.3 + lift, 0.7 + (phase === 'strike' ? 1.1 : 0));
      });
      self.shine(phase === 'windup' ? progress * 0.8 : 0);
      if (phase === 'windup') squash(node, 1 + progress * 0.12);
      else if (phase === 'strike') squash(node, 0.88 + progress * 0.12);
      else if (phase === 'death') node.rotation.z = Math.sin(time * 40) * 0.07;
    });
    rig.part(cached('storm', (s) => {
      puffs(s, [[0, 1.7, 0, 1.4], [-1.15, 1.4, -0.1, 0.95], [1.15, 1.45, -0.1, 1], [-0.62, 2.55, -0.2, 0.9], [0.68, 2.65, -0.25, 0.98], [0, 1.4, -1, 1], [-0.65, 0.75, 0.3, 0.68], [0.65, 0.75, 0.3, 0.7]], 0x3f4f92, 0xb4c4ee);
      puffs(s, [[-0.95, 0.62, 0.65, 0.34], [-0.35, 0.5, 0.85, 0.38], [0.35, 0.5, 0.85, 0.38], [0.95, 0.62, 0.65, 0.34]], 0xd99aa8, ROSE);
      face(s, 2.1, 1.28, 0.5, 0.32, { iris: 0xffd84d, brow: 0x2a3568 });
      for (const [x, z, tilt] of [[-1.3, 0.75, 0.3], [1.35, 0.7, -0.3]]) {
        s.add(forms.gem, { color: 0xffe14d, at: [x, 0.62, z], scale: [0.17, 0.42, 0.1], turn: [0, 0, tilt], glow: 1 });
        s.add(forms.gem, { color: 0xffe14d, at: [x + 0.13, 0.2, z], scale: [0.12, 0.36, 0.08], turn: [0, 0, tilt], glow: 1 });
      }
    }), 0.02);
    crown = rig.part(cached('storm-crown', (s) => {
      for (let i = 0; i < 6; i++) s.add(forms.crystal, { color: i % 2 ? SERENITY : 0xf09aa8, topColor: 0xffffff, at: [Math.cos(i * 1.047) * 0.62, 0, Math.sin(i * 1.047) * 0.62], scale: [0.2, 0.3, 0.2], glow: 0.45 });
      s.add(forms.ring, { color: GOLD, at: [0, 0.05, 0], scale: [0.66, 0.66, 0.8], turn: [Math.PI / 2, 0, 0], glow: 0.3 });
    }));
    const fist = cached('storm-fist', (s) => puffs(s, [[0, 0, 0, 0.56], [0.28, 0.22, 0.1, 0.34], [-0.28, 0.2, 0.1, 0.34], [0, -0.12, 0.34, 0.34]], 0x3f4f92, 0xb4c4ee));
    fists = [-1, 1].map(() => rig.part(fist));
    return rig;
  },

  metronome: () => {
    let antennae: THREE.Mesh;
    let screen: THREE.Mesh;
    let cassette: THREE.Mesh;
    const rig = new Rig(4.6, (self, { phase, progress, time }) => {
      const { rig: node } = self;
      const beat = Math.sin(time * 3.6);
      antennae.rotation.z = phase === 'windup' ? Math.sin(time * 40) * 0.2 : beat * 0.16;
      screen.scale.setScalar(phase === 'windup' ? 1 + Math.sin(time * 30) * 0.02 + progress * 0.05 : 1);
      cassette.position.z = 0.95 + (phase === 'strike' ? Math.sin(progress * Math.PI) * 0.8 : phase === 'windup' ? progress * 0.3 : 0);
      self.shine(phase === 'windup' ? progress * 0.7 : phase === 'strike' ? 0.35 : 0);
      if (phase === 'move' || phase === 'idle') { node.position.y = Math.abs(beat) * 0.26; node.rotation.z = beat * 0.07; }
      else if (phase === 'windup') node.rotation.x = -progress * 0.14;
      else if (phase === 'strike') node.rotation.x = 0.1;
      else if (phase === 'death') { node.rotation.y = Math.sin(time * 24) * 0.25; node.rotation.z = progress * 0.4; }
    });
    rig.part(cached('tv', (s) => {
      s.add(forms.cube, { color: 0x14603a, topColor: 0x2fa866, at: [0, 2.35, 0], scale: [3.5, 2.7, 1.8] });
      s.add(forms.cube, { color: GOLD, at: [0, 2.35, 0.86], scale: [3.3, 2.5, 0.12] });
      s.add(forms.cube, { color: 0x1f2130, at: [0, 1.32, 0.93], scale: [1.9, 0.42, 0.1] });
      for (let i = 0; i < 3; i++) s.add(forms.tube, { color: [ROSE, 0xffffff, SERENITY][i], at: [1.42, 3 - i * 0.42, 0.96], scale: [0.14, 0.12, 0.14], turn: [Math.PI / 2, 0, 0], glow: 0.5 });
      for (let i = 0; i < 4; i++) s.add(forms.cube, { color: 0x14603a, at: [1.42, 1.72 - i * 0.12, 0.95], scale: [0.36, 0.05, 0.06] });
      for (const side of [-1, 1]) s.add(forms.taper, { color: 0x6a4326, topColor: 0xa06a3a, at: [side * 1.25, 0.5, 0.1], scale: [0.2, 1, 0.2], turn: [0, 0, side * 0.18] });
      for (const side of [-1, 1]) s.add(forms.ball, { color: 0x14603a, topColor: 0x35c47a, at: [side * 2, 1.9, 0.35], scale: 0.42 });
    }));
    screen = rig.part(cached('tv-screen', (s) => {
      s.add(forms.cube, { color: 0x232a52, scale: [2.5, 1.55, 0.08] });
      const bars = [0xf7cac9, 0xffe3a0, 0xbfe8d8, 0x92a8d1, 0xc7b2e0, 0xf5a3b4];
      bars.forEach((color, i) => s.add(forms.cube, { color, at: [-1 + i * 0.4, 0, 0.03], scale: [0.4, 1.4, 0.05], glow: 0.55 }));
      face(s, 0.16, 0.12, 0.45, 0.32);
    }), 0, [-0.25, 2.6, 0.92]);
    cassette = rig.part(cached('tv-cassette', (s) => {
      s.add(forms.cube, { color: 0x2a2d38, scale: [1.5, 0.26, 0.6] });
      s.add(forms.cube, { color: 0xfffaf0, at: [0, 0, 0.31], scale: [1.1, 0.16, 0.02], glow: 0.5 });
    }), 0, [0, 1.32, 0.95]);
    antennae = rig.part(cached('tv-antennae', (s) => {
      for (const side of [-1, 1]) {
        s.add(forms.tube, { color: 0xd8deee, at: [side * 0.42, 0.55, 0], scale: [0.045, 1.25, 0.045], turn: [0, 0, -side * 0.62] });
        s.add(forms.gem, { color: side < 0 ? 0xf5a3b4 : SERENITY, topColor: 0xffffff, at: [side * 0.82, 1.1, 0], scale: [0.2, 0.27, 0.2], glow: 0.8 });
      }
      s.add(forms.dome, { color: 0x2a2d38, scale: [0.4, 0.24, 0.3] });
    }), 0, [0, 3.7, 0]);
    return rig;
  },

  hollow: () => {
    let gem: THREE.Mesh;
    let dome: THREE.Mesh;
    let shards: THREE.Mesh[] = [];
    const rig = new Rig(5.2, (self, { phase, progress, time }) => {
      const { rig: node } = self;
      const charge = phase === 'windup' ? progress : 0;
      const strike = phase === 'strike' ? Math.sin(progress * Math.PI) : 0;
      node.position.y = 0.3 + Math.sin(time * 1.5) * 0.2 + charge * 0.4;
      node.rotation.z = Math.sin(time * 1.1) * 0.07;
      node.rotation.x = -charge * 0.18 + strike * 0.12;
      gem.rotation.y = time * (0.9 + charge * 8);
      gem.scale.setScalar(1 + charge * 0.14 + (phase === 'death' ? progress * 0.7 : 0));
      dome.rotation.y = -time * 0.4;
      self.materials[1].own.uGlowBoost.value = charge * 0.6 + strike * 0.4;
      shards.forEach((shard, i) => {
        const angle = time * 1.1 + (i / shards.length) * Math.PI * 2;
        const reach = 2.5 - charge * 0.7 + strike * 1.3 + (phase === 'death' ? progress * 6 : 0);
        shard.position.set(Math.cos(angle) * reach, 2.4 + Math.sin(angle * 2 + i) * 0.55, Math.sin(angle) * reach);
        shard.rotation.set(angle, angle * 1.4, 0);
      });
      if (phase === 'death') node.scale.setScalar(1 + Math.sin(time * 50) * 0.04);
    });
    rig.part(cached('unlit', (s) => {
      s.add(new THREE.CylinderGeometry(0.62, 0.44, 2.2, 14), { color: 0x10121f, topColor: 0x3a3f5e, at: [0, 1.1, 0] });
      for (let i = 0; i < 5; i++) s.add(forms.ring, { color: 0x4d5478, at: [0, 0.35 + i * 0.36, 0], scale: [0.48 + i * 0.035, 0.48 + i * 0.035, 0.35], turn: [Math.PI / 2, 0, 0] });
      s.add(new THREE.CylinderGeometry(1.2, 0.7, 0.42, 20), { color: 0x181b2e, topColor: 0x484f76, at: [0, 2.4, 0] });
      s.add(new THREE.CylinderGeometry(1.42, 1.42, 0.5, 24), { color: 0x181b2e, topColor: 0x343a5c, at: [0, 2.82, 0] });
      s.add(forms.ring, { color: ROSE, at: [0, 3.08, 0], scale: [1.42, 1.42, 0.6], turn: [Math.PI / 2, 0, 0], glow: 0.7 });
      s.add(forms.ring, { color: SERENITY, at: [0, 2.58, 0], scale: [1.42, 1.42, 0.6], turn: [Math.PI / 2, 0, 0], glow: 0.7 });
      face(s, 2.62, 1.38, 0.42, 0.3, { iris: 0xff5f8a, brow: 0x4d5478, mouth: ROSE });
    }));
    gem = rig.part(cached('unlit-gem', (s) => {
      s.add(new THREE.CylinderGeometry(0.62, 0.98, 0.42, 8), { color: 0xc6d4f6, topColor: 0xffffff, at: [0, 0.36, 0], glow: 0.35 });
      s.add(new THREE.CylinderGeometry(0.98, 0.04, 0.95, 8), { color: 0xef9aa8, topColor: SERENITY, at: [0, -0.32, 0], glow: 0.35 });
    }), 0, [0, 4.15, 0]);
    dome = rig.part(cached('unlit-dome', (s) => {
      for (let i = 0; i < 4; i++) s.add(new THREE.TorusGeometry(1.4, 0.035, 6, 32, Math.PI), { color: 0xdfe7ff, turn: [0, (i / 4) * Math.PI, 0], glow: 0.6 });
      s.add(new THREE.TorusGeometry(1.12, 0.03, 6, 32), { color: 0xdfe7ff, at: [0, 0.84, 0], turn: [Math.PI / 2, 0, 0], glow: 0.6 });
    }), 0, [0, 3.08, 0]);
    const shard = cached('unlit-shard', (s) => s.add(forms.gem, { color: 0x6f86c4, topColor: ROSE, scale: [0.24, 0.52, 0.24], glow: 0.5 }));
    shards = Array.from({ length: 6 }, () => rig.part(shard));
    return rig;
  },
};

export const monsterArt = builders;
