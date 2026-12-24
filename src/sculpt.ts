import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rgb } from './math';

export interface PartOptions {
  color: number;
  at?: [number, number, number];
  scale?: number | [number, number, number];
  turn?: [number, number, number];
  glow?: number;
  sway?: number;
  topColor?: number;
}

const scratch = new THREE.Object3D();

export class Sculpt {
  private parts: THREE.BufferGeometry[] = [];

  add(source: THREE.BufferGeometry, options: PartOptions) {
    const geometry = source.index ? source.toNonIndexed() : source.clone();
    const [sx, sy, sz] = Array.isArray(options.scale) ? options.scale : [options.scale ?? 1, options.scale ?? 1, options.scale ?? 1];
    scratch.position.set(...(options.at ?? [0, 0, 0]));
    scratch.rotation.set(...(options.turn ?? [0, 0, 0]));
    scratch.scale.set(sx, sy, sz);
    scratch.updateMatrix();
    geometry.computeBoundingBox();
    const box = geometry.boundingBox!;
    const base = rgb(options.color);
    const top = rgb(options.topColor ?? options.color);
    const count = geometry.attributes.position.count;
    const tint = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const height = (geometry.attributes.position.getY(i) - box.min.y) / Math.max(0.001, box.max.y - box.min.y);
      for (let c = 0; c < 3; c++) tint[i * 3 + c] = base[c] + (top[c] - base[c]) * height;
    }
    geometry.applyMatrix4(scratch.matrix);
    geometry.setAttribute('tint', new THREE.BufferAttribute(tint, 3));
    geometry.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(count).fill(options.glow ?? 0), 1));
    geometry.setAttribute('sway', new THREE.BufferAttribute(new Float32Array(count).fill(options.sway ?? 0), 1));
    geometry.deleteAttribute('uv');
    this.parts.push(geometry);
    return this;
  }

  build() {
    const merged = mergeGeometries(this.parts)!;
    this.parts.forEach((part) => part.dispose());
    this.parts = [];
    return merged;
  }
}

export const forms = {
  ball: new THREE.IcosahedronGeometry(1, 3),
  pebble: new THREE.IcosahedronGeometry(1, 1),
  gem: new THREE.OctahedronGeometry(1, 0),
  shard: new THREE.TetrahedronGeometry(1, 0),
  cube: new THREE.BoxGeometry(1, 1, 1),
  tube: new THREE.CylinderGeometry(1, 1, 1, 16),
  taper: new THREE.CylinderGeometry(0.72, 1, 1, 8),
  cone: new THREE.ConeGeometry(1, 1, 10),
  spike: new THREE.ConeGeometry(1, 1, 5),
  ring: new THREE.TorusGeometry(1, 0.12, 8, 32),
  dome: new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2),
  crystal: (() => {
    const column = new THREE.CylinderGeometry(0.75, 0.55, 1.4, 6);
    column.translate(0, 0.7, 0);
    const tip = new THREE.ConeGeometry(0.75, 0.8, 6);
    tip.translate(0, 1.8, 0);
    return mergeGeometries([column.toNonIndexed(), tip.toNonIndexed()])!;
  })(),
};
