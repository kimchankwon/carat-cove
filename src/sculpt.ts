import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rgb } from './math.ts';

type Triple = [number, number, number];
export interface Part {
  color?: number;
  top?: number;
  at?: Triple;
  scale?: number | Triple;
  turn?: Triple;
  leaf?: boolean;
  paint?: boolean;
  sway?: number;
  glow?: number;
}

export interface Glow { x: number; y: number; z: number; size: number }

const holder = new THREE.Object3D();

export class Sculpt {
  private parts: THREE.BufferGeometry[] = [];
  private glows: Glow[] = [];

  add(source: THREE.BufferGeometry, part: Part) {
    const geometry = source.index ? source.toNonIndexed() : source.clone();
    for (const name of Object.keys(geometry.attributes)) if (name !== 'position' && name !== 'normal') geometry.deleteAttribute(name);
    geometry.computeBoundingBox();
    const box = geometry.boundingBox!;
    const low = part.leaf ? [0, 0.1, 0] : rgb(part.color ?? 0xffffff);
    const high = part.leaf ? [1, 1, 1] : rgb(part.top ?? part.color ?? 0xffffff);
    const { position } = geometry.attributes;
    const tint = new Float32Array(position.count * 3);
    const trait = new Float32Array(position.count * 3);
    for (let i = 0; i < position.count; i++) {
      const rise = (position.getY(i) - box.min.y) / Math.max(0.001, box.max.y - box.min.y);
      for (let c = 0; c < 3; c++) tint[i * 3 + c] = low[c] + (high[c] - low[c]) * rise;
      trait[i * 3] = part.leaf ? 1 : part.paint ? 2 : 0;
      trait[i * 3 + 1] = part.sway ?? 0;
      trait[i * 3 + 2] = part.glow ?? 0;
    }
    holder.position.set(...(part.at ?? [0, 0, 0]));
    holder.rotation.set(...(part.turn ?? [0, 0, 0]));
    if (Array.isArray(part.scale)) holder.scale.set(...part.scale);
    else holder.scale.setScalar(part.scale ?? 1);
    holder.updateMatrix();
    geometry.applyMatrix4(holder.matrix);
    if ((part.glow ?? 0) >= 0.7) {
      geometry.computeBoundingBox();
      const middle = geometry.boundingBox!.getCenter(new THREE.Vector3());
      const extent = geometry.boundingBox!.getSize(new THREE.Vector3());
      this.glows.push({ x: middle.x, y: middle.y, z: middle.z, size: Math.max(extent.x, extent.y) });
    }
    const hull = new Float32Array(position.count * 3);
    const sums = new Map<string, Triple>();
    const { normal } = geometry.attributes;
    const key = (i: number) => `${Math.round(geometry.attributes.position.getX(i) * 400)},${Math.round(geometry.attributes.position.getY(i) * 400)},${Math.round(geometry.attributes.position.getZ(i) * 400)}`;
    for (let i = 0; i < position.count; i++) {
      const sum = sums.get(key(i)) ?? [0, 0, 0];
      sums.set(key(i), [sum[0] + normal.getX(i), sum[1] + normal.getY(i), sum[2] + normal.getZ(i)]);
    }
    for (let i = 0; i < position.count; i++) hull.set(sums.get(key(i))!, i * 3);
    geometry.setAttribute('tint', new THREE.BufferAttribute(tint, 3));
    geometry.setAttribute('trait', new THREE.BufferAttribute(trait, 3));
    geometry.setAttribute('hull', new THREE.BufferAttribute(hull, 3));
    this.parts.push(geometry);
    return this;
  }

  build() {
    const merged = mergeVertices(mergeGeometries(this.parts)!);
    this.parts.forEach((part) => part.dispose());
    merged.computeBoundingBox();
    merged.userData.glows = this.glows;
    return merged;
  }
}

export const forms = {
  ball: new THREE.IcosahedronGeometry(1, 2),
  blob: new THREE.IcosahedronGeometry(1, 1),
  pebble: new THREE.IcosahedronGeometry(1, 0),
  box: new RoundedBoxGeometry(1, 1, 1, 1, 0.09),
  slab: new THREE.BoxGeometry(1, 1, 1),
  tube: new THREE.CylinderGeometry(1, 1, 1, 12),
  stick: new THREE.CylinderGeometry(1, 1, 1, 6),
  taper: new THREE.CylinderGeometry(0.62, 1, 1, 10),
  cone: new THREE.ConeGeometry(1, 1, 10),
  gem: new THREE.OctahedronGeometry(1, 0),
  ring: new THREE.TorusGeometry(1, 0.16, 6, 18),
  hoop: new THREE.TorusGeometry(1, 0.05, 5, 28),
  wedge: new THREE.ConeGeometry(1, 1, 1, 1, true, -Math.PI / 10, Math.PI / 5),
  dome: new THREE.SphereGeometry(1, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2),
  roof: (() => {
    const shape = new THREE.Shape([new THREE.Vector2(-0.5, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(0.06, 1), new THREE.Vector2(-0.06, 1)]);
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false });
    geometry.translate(0, 0, -0.5);
    return geometry;
  })(),
};
