import * as THREE from 'three';
import { rgb } from './math.ts';
import { geometryOf } from './models.ts';
import { outlineMaterial, propMaterial } from './shading.ts';
import type { Lamp } from './stage.ts';

const ROSE = 0xffa9c6;
const SERENITY = 0xa9c0ff;
const matrix = new THREE.Matrix4();
const place = new THREE.Vector3();
const spin = new THREE.Quaternion();
const lean = new THREE.Euler();
const size = new THREE.Vector3(1, 1, 1);
const tint = new THREE.Color();

export const SHOW_LENGTH = 64;
export const BOW = 5;

export class Crowd {
  readonly group = new THREE.Group();
  private body: THREE.InstancedMesh;
  private line: THREE.InstancedMesh;
  private spots: { x: number; z: number; phase: number }[] = [];

  constructor(middle: number, front: number, open: (x: number, z: number) => boolean) {
    for (let row = 0; row < 5; row++) for (let i = 0; i < 18; i++) {
      const x = middle + (i - 8.5) * 0.82 + (row % 2) * 0.4;
      const z = front + 1.6 + row * 0.95 + Math.abs(i - 8.5) * -0.08;
      if (open(x, z)) this.spots.push({ x, z, phase: (i * 0.32 + row * 0.5) });
    }
    const count = Math.max(1, this.spots.length);
    const geometry = geometryOf('glowstick');
    this.body = new THREE.InstancedMesh(geometry, propMaterial, count);
    this.line = new THREE.InstancedMesh(geometry, outlineMaterial, count);
    this.line.instanceMatrix = this.body.instanceMatrix;
    this.body.frustumCulled = this.line.frustumCulled = false;
    this.spots.forEach((_, i) => this.body.setColorAt(i, tint.setRGB(...rgb(i % 2 ? ROSE : SERENITY))));
    this.group.add(this.body, this.line);
    this.body.count = this.line.count = this.spots.length;
  }

  update(time: number) {
    this.spots.forEach((spot, i) => {
      const wave = Math.sin(time * 3.1 + spot.phase);
      spin.setFromEuler(lean.set(0, 0, wave * 0.42));
      place.set(spot.x + wave * 0.1, 0.5 + Math.abs(Math.cos(time * 3.1 + spot.phase)) * 0.16, spot.z);
      this.body.setMatrixAt(i, matrix.compose(place, spin, size));
    });
    this.body.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.group.removeFromParent();
    this.body.dispose();
    this.line.dispose();
  }
}

export function formation(index: number, time: number): { x: number; z: number } {
  const part = Math.floor(time / 8) % 4;
  if (part === 1) {
    const arm = index - 6.5;
    return { x: arm * 0.62, z: 4.1 - Math.abs(arm) * 0.44 };
  }
  if (part === 2) {
    const angle = (index / 14) * Math.PI * 2 + time * 0.5;
    return { x: Math.cos(angle) * 3.8, z: 2.45 + Math.sin(angle) * 1.7 };
  }
  const back = index % 2;
  const column = Math.floor(index / 2);
  const slide = part === 3 ? Math.sin(time * 1.6) * 0.5 * (back ? 1 : -1) : 0;
  return { x: (column - 3) * 1.14 + (back ? 0.3 : -0.3) + slide, z: back ? 1.1 : 3.7 };
}

export function stageLights(middle: number, back: number, time: number): Lamp[] {
  return Array.from({ length: 8 }, (_, i) => ({
    glow: 0.3,
    x: middle + Math.sin(time * 0.9 + i * 0.8) * 4.4,
    y: 2.2,
    z: back + (i < 5 ? 2.4 : 6.5),
    reach: 6.2,
    color: [ROSE, SERENITY, 0xffe0a0][(i + Math.floor(time / 2)) % 3],
  }));
}
