import * as THREE from 'three';
import { clamp, easeOut, easeOutBack } from './math';
import { forms, Sculpt } from './sculpt';
import { ActorMaterial } from './shading';
import type { MonsterBody, MonsterBuilder, MonsterId, MonsterPose } from './monsterTypes';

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

function eyes(sculpt: Sculpt, y: number, z: number, gap: number, size: number, color: number) {
  for (const side of [-1, 1]) {
    sculpt.add(forms.ball, { color, at: [gap * side, y, z], scale: [size, size * 1.35, size * 0.5], glow: 1 });
    sculpt.add(forms.ball, { color: 0xffffff, at: [gap * side + size * 0.3, y + size * 0.5, z + size * 0.4], scale: size * 0.32, glow: 1 });
  }
}

class Rig implements MonsterBody {
  readonly root = new THREE.Group();
  readonly rig = new THREE.Group();
  readonly materials: ActorMaterial[] = [];
  constructor(readonly height: number, private motion: (rig: Rig, pose: MonsterPose) => void) {
    this.root.add(this.rig);
  }
  part(geometry: THREE.BufferGeometry, wobble = 0, parent: THREE.Object3D = this.rig) {
    const material = new ActorMaterial();
    material.own.uWobble.value = wobble;
    const mesh = new THREE.Mesh(geometry, material);
    parent.add(mesh);
    this.materials.push(material);
    return mesh;
  }
  animate(pose: MonsterPose) {
    const { rig } = this;
    rig.position.set(0, 0, 0);
    rig.rotation.set(0, 0, 0);
    rig.scale.set(1, 1, 1);
    this.motion(this, pose);
    const { phase, progress } = pose;
    if (phase === 'spawn') {
      const rise = easeOutBack(progress);
      rig.scale.multiplyScalar(Math.max(0.01, rise));
      rig.position.y -= (1 - easeOut(progress)) * this.height * 0.7;
    }
    const dissolve = phase === 'death' ? clamp((progress - 0.35) / 0.65, 0, 1) : 0;
    for (const material of this.materials) material.own.uDissolve.value = dissolve;
  }
}

export const houseBuilders: Partial<Record<MonsterId, MonsterBuilder>> = {
  feedback: () => {
    const rig = new Rig(1.2, (self, { phase, progress, time }) => {
      const { rig: node } = self;
      if (phase === 'strike') { node.rotation.x = time * 24; node.position.y = 0.1; }
      else if (phase === 'windup') { node.rotation.x = -progress * 0.9 + Math.sin(time * 60) * 0.05; node.scale.setScalar(1 - progress * 0.16); node.position.z = -progress * 0.4; }
      else if (phase === 'recover') node.rotation.z = Math.sin(progress * 16) * 0.35 * (1 - progress);
      else if (phase === 'death') { node.scale.setScalar(1 + easeOut(progress) * 0.7); node.rotation.y = progress * 9; }
      else { node.position.y = Math.abs(Math.sin(time * 9)) * 0.1; node.rotation.z = Math.sin(time * 9) * 0.1; }
    });
    rig.part(cached('feedback', (s) => {
      s.add(forms.ball, { color: 0x4a1640, topColor: 0xa03468, at: [0, 0.62, 0], scale: 0.52 });
      const up = new THREE.Vector3(0, 1, 0);
      const turn = new THREE.Euler();
      for (let i = 0; i < 22; i++) {
        const y = 1 - (i / 21) * 2;
        const r = Math.sqrt(1 - y * y);
        const direction = new THREE.Vector3(Math.cos(i * 2.4) * r, y, Math.sin(i * 2.4) * r);
        if (direction.z > 0.72) continue;
        turn.setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(up, direction));
        s.add(forms.spike, { color: 0xa03468, topColor: 0xffb05c, at: [direction.x * 0.62, 0.62 + direction.y * 0.62, direction.z * 0.62], scale: [0.13, 0.44, 0.13], turn: [turn.x, turn.y, turn.z], glow: 0.25 });
      }
      eyes(s, 0.68, 0.48, 0.17, 0.11, 0xffc76b);
    }));
    return rig;
  },
  lantern: () => {
    const rig = new Rig(1.9, (self, { phase, progress, time }) => {
      const { rig: node } = self;
      node.position.y = 0.3 + Math.sin(time * 2) * 0.13;
      node.rotation.z = Math.sin(time * 1.6) * 0.06;
      if (phase === 'windup') { node.rotation.x = -0.25 * progress; node.position.y += progress * 0.4; }
      if (phase === 'strike') node.rotation.x = 0.35 * Math.sin(progress * Math.PI);
      if (phase === 'death') { const s = progress < 0.4 ? 1 + progress * 0.6 : 1.24 * (1 - (progress - 0.4) / 0.6) + 0.05; node.scale.set(s * 0.7, s * 1.3, s * 0.7); }
      for (const material of self.materials) material.own.uGlowBoost.value = phase === 'windup' ? progress * 1.4 : 0;
    });
    rig.part(cached('lantern', (s) => {
      s.add(forms.cone, { color: 0x14285a, topColor: 0x4a78c8, at: [0, 0.8, 0], scale: [0.66, 1.6, 0.62], sway: 0.05 });
      s.add(forms.ball, { color: 0x2c4c94, topColor: 0x5e92e0, at: [0, 1.36, 0], scale: [0.48, 0.46, 0.46] });
      s.add(forms.ball, { color: 0x080d26, at: [0, 1.32, 0.18], scale: [0.36, 0.33, 0.34] });
      eyes(s, 1.35, 0.5, 0.14, 0.08, 0xffd27a);
      s.add(forms.tube, { color: 0xb8894a, at: [0.66, 1.2, 0.3], scale: [0.04, 1.1, 0.04], turn: [0, 0, -0.5] });
      s.add(forms.gem, { color: 0xffd27a, at: [0.9, 0.86, 0.36], scale: [0.2, 0.3, 0.2], glow: 1 });
      s.add(forms.ring, { color: 0xb8894a, at: [0.9, 0.86, 0.36], scale: 0.3 });
    }));
    return rig;
  },
  metronome: () => {
    let arm: THREE.Mesh;
    const rig = new Rig(4.8, (self, { phase, progress, time }) => {
      const swing = phase === 'windup' ? 0.95 : phase === 'strike' ? 0.95 - progress * 1.9 : Math.sin(time * 3.6) * 0.6;
      arm.rotation.z = swing;
      self.rig.rotation.z = -swing * 0.06;
      if (phase === 'move') self.rig.position.y = Math.abs(Math.sin(time * 3.6)) * 0.2;
      if (phase === 'death') { arm.rotation.z = Math.sin(time * 40) * 1.2 * (1 - progress); self.rig.rotation.y = progress * 3; self.rig.position.y = -progress * progress * 2.6; }
    });
    rig.part(cached('metronome', (s) => {
      const pyramid = new THREE.CylinderGeometry(0.5, 1.55, 3.5, 4, 1);
      s.add(pyramid, { color: 0x162c64, topColor: 0x4c7fd0, at: [0, 2, 0], turn: [0, Math.PI / 4, 0] });
      s.add(forms.cube, { color: 0xd8b26a, topColor: 0xffe7b0, at: [0, 0.22, 0], scale: [2.7, 0.44, 2.5] });
      s.add(forms.cube, { color: 0xd8b26a, topColor: 0xffe7b0, at: [0, 3.82, 0], scale: [0.98, 0.22, 0.98] });
      s.add(forms.crystal, { color: 0x8fd8ff, topColor: 0xffffff, at: [0, 3.9, 0], scale: [0.3, 0.42, 0.3], glow: 0.9 });
      for (let i = 0; i < 6; i++) s.add(forms.cube, { color: 0x8fd8ff, at: [0, 0.9 + i * 0.34, 1.2 - i * 0.1], scale: [0.62 - (i % 2) * 0.24, 0.06, 0.08], glow: 0.8 });
      eyes(s, 3.12, 0.74, 0.26, 0.17, 0xffe36e);
    }));
    arm = rig.part(cached('metronome-arm', (s) => {
      s.add(forms.tube, { color: 0xffe7b0, at: [0, 1.5, 0], scale: [0.08, 3.2, 0.08] });
      s.add(forms.gem, { color: 0xff8fb8, topColor: 0xffffff, at: [0, 2.7, 0], scale: [0.5, 0.62, 0.34], glow: 0.9 });
    }));
    arm.position.set(0, 0.6, 1.36);
    return rig;
  },
  hollow: () => {
    const rings: THREE.Mesh[] = [];
    const shards: THREE.Mesh[] = [];
    const rig = new Rig(5, (self, { phase, progress, time }) => {
      const charge = phase === 'windup' ? progress : 0;
      self.rig.position.y = 0.4 + Math.sin(time * 1.4) * 0.22 + charge * 0.5;
      rings.forEach((ring, i) => {
        ring.position.y = 2.5;
        ring.rotation.set(time * (0.5 + i * 0.3) + charge * 3, time * (0.7 - i * 0.4), i);
        ring.scale.setScalar(1 + charge * 0.22 + (phase === 'death' ? easeOut(progress) * 1.6 : 0));
      });
      shards.forEach((shard, i) => {
        const a = time * 1.1 + (i / shards.length) * Math.PI * 2;
        const reach = 2.7 - charge * 0.9 + (phase === 'strike' ? Math.sin(progress * Math.PI) * 1.4 : 0) + (phase === 'death' ? progress * 6 : 0);
        shard.position.set(Math.cos(a) * reach, 2.5 + Math.sin(a * 2 + i) * 0.5, Math.sin(a) * reach);
        shard.rotation.set(a, a * 1.4, 0);
      });
      if (phase === 'death') self.rig.scale.setScalar(1 + Math.sin(time * 50) * 0.04);
    });
    rig.part(cached('hollow', (s) => {
      s.add(forms.ball, { color: 0x0d0826, topColor: 0x3c2478, at: [0, 2.5, 0], scale: 1.42 });
      s.add(forms.ball, { color: 0xfff3ff, at: [0, 2.6, 1.02], scale: [0.8, 0.72, 0.5], glow: 0.7 });
      s.add(forms.ball, { color: 0xff5fa8, at: [0, 2.6, 1.32], scale: [0.44, 0.46, 0.28], glow: 1 });
      s.add(forms.ball, { color: 0x1a0630, at: [0, 2.6, 1.5], scale: [0.18, 0.3, 0.14] });
      s.add(forms.ball, { color: 0xffffff, at: [0.2, 2.82, 1.52], scale: 0.09, glow: 1 });
    }), 0.03);
    const ring = cached('hollow-ring', (s) => {
      s.add(new THREE.TorusGeometry(2, 0.07, 8, 56), { color: 0xff8fcf, glow: 0.8 });
      for (let i = 0; i < 8; i++) s.add(forms.gem, { color: 0xc8b8ff, at: [Math.cos(i * 0.785) * 2, Math.sin(i * 0.785) * 2, 0], scale: 0.17, glow: 0.7 });
    });
    for (let i = 0; i < 3; i++) rings.push(rig.part(ring));
    const shard = cached('hollow-shard', (s) => s.add(forms.gem, { color: 0x6a4fd8, topColor: 0xf0e0ff, scale: [0.24, 0.56, 0.24], glow: 0.5 }));
    for (let i = 0; i < 6; i++) shards.push(rig.part(shard));
    return rig;
  },
};
