import * as THREE from 'three';
import { forms, Sculpt } from './sculpt';
import { ActorMaterial } from './shading';

type Version = 'garden' | 'night' | 'stage';
const versionOf = (stage: number): Version => (stage <= 6 ? 'garden' : stage <= 12 ? 'night' : 'stage');

interface Finish { handle: number; handleTop: number; collar: number; plate: number; stone: number; stoneTop: number }

const FINISHES: Record<Version, Finish> = {
  garden: { handle: 0xe8e2ee, handleTop: 0xffffff, collar: 0xffffff, plate: 0x92a8d1, stone: 0xf08c9c, stoneTop: 0xffd8d8 },
  night: { handle: 0xb4c2e4, handleTop: 0xeef2ff, collar: 0xd8e0f4, plate: 0xf7cac9, stone: 0x7f9ce0, stoneTop: 0xdce6ff },
  stage: { handle: 0x181b2e, handleTop: 0x3a4060, collar: 0x23273f, plate: 0x4a5072, stone: 0xf2b4bc, stoneTop: 0xffffff },
};

const cache = new Map<Version, { handle: THREE.BufferGeometry; lamp: THREE.BufferGeometry }>();

function parts(biome: Version) {
  const known = cache.get(biome);
  if (known) return known;
  const look = FINISHES[biome];
  const handle = new Sculpt()
    .add(new THREE.CylinderGeometry(0.34, 0.24, 1.3, 14), { color: look.handle, topColor: look.handleTop, at: [0, 0.75, 0] })
    .add(new THREE.CylinderGeometry(0.72, 0.34, 0.4, 18), { color: look.handle, topColor: look.collar, at: [0, 1.58, 0] })
    .add(new THREE.CylinderGeometry(0.74, 0.74, 0.16, 20), { color: look.collar, at: [0, 1.84, 0] })
    .add(forms.tube, { color: look.plate, at: [0, 1.94, 0], scale: [0.66, 0.05, 0.66] })
    .add(new THREE.CylinderGeometry(0.62, 0.8, 0.16, 10), { color: 0xf2b8bc, topColor: 0xffffff, at: [0, 0.08, 0] })
    .build();
  const lamp = new Sculpt()
    .add(new THREE.CylinderGeometry(0.28, 0.46, 0.2, 8), { color: look.stone, topColor: look.stoneTop, at: [0, 2.56, 0], glow: 1 })
    .add(new THREE.CylinderGeometry(0.46, 0.03, 0.46, 8), { color: look.stone, topColor: look.stoneTop, at: [0, 2.23, 0], glow: 1 });
  for (let i = 0; i < 3; i++) lamp.add(new THREE.TorusGeometry(0.72, 0.022, 5, 24, Math.PI), { color: 0xffffff, at: [0, 1.94, 0], turn: [0, (i / 3) * Math.PI, 0], glow: 1 });
  const made = { handle, lamp: lamp.build() };
  cache.set(biome, made);
  return made;
}

export const LIGHT_REACH = 4.8;
export const LIGHT_SPAN = 10;
const RECHARGE = 14;

export class LightStick {
  readonly root = new THREE.Group();
  lit = 0;
  charge = 1;
  private lampMaterial = new ActorMaterial();
  private handleMaterial = new ActorMaterial();
  private lamp: THREE.Mesh;

  constructor(readonly x: number, readonly z: number, stage: number) {
    const { handle, lamp } = parts(versionOf(stage));
    this.lamp = new THREE.Mesh(lamp, this.lampMaterial);
    this.root.add(new THREE.Mesh(handle, this.handleMaterial), this.lamp);
    this.root.position.set(x, 0, z);
    this.dim();
  }

  get ready() { return this.lit <= 0 && this.charge >= 1; }

  light() {
    this.lit = LIGHT_SPAN;
    this.charge = 0;
  }

  reaches(x: number, z: number) {
    return this.lit > 0 && Math.hypot(x - this.x, z - this.z) < LIGHT_REACH;
  }

  private dim() {
    this.lampMaterial.own.uGlowBoost.value = this.lit > 0 ? 0.35 : -0.72 + this.charge * 0.34;
  }

  update(dt: number, time: number) {
    if (this.lit > 0) this.lit = Math.max(0, this.lit - dt);
    else this.charge = Math.min(1, this.charge + dt / RECHARGE);
    this.dim();
    const sway = this.lit > 0 ? 0.13 : this.charge >= 1 ? 0.045 : 0;
    this.root.rotation.z = Math.sin(time * 5 + this.x) * sway;
    this.lamp.scale.setScalar(this.lit > 0 ? 1 + Math.sin(time * 10) * 0.03 : 1);
  }

  dispose() {
    this.root.removeFromParent();
    this.lampMaterial.dispose();
    this.handleMaterial.dispose();
  }
}
