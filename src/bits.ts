import * as THREE from 'three';
import { rgb } from './math.ts';
import { geometryOf } from './models.ts';
import { heldMaterial, shared } from './shading.ts';

const MOST = 90;
const RINGS = 6;
const RING_LIFE = 0.95;
const COLORS = {
  leaf: [] as number[],
  chip: [0xcfd6e4, 0x98a2b8, 0xb4bccd],
  dirt: [0x9a7350, 0x7d563f, 0xb48a62],
  drop: [0xa9e4f5, 0xd8f5ff, 0x7cc4ea],
  party: [0xf7a8b4, 0x92a8d1, 0xffcf5a, 0xffffff],
  shine: [0xffe07a, 0xfff6d0, 0xffcf5a],
  dust: [0xfff4e6, 0xf0e2cf],
};
export type BitKind = keyof typeof COLORS;

interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; life: number; size: number; pull: number; spin: number; leaf: boolean }

const matrix = new THREE.Matrix4();
const spot = new THREE.Vector3();
const spin = new THREE.Quaternion();
const tipped = new THREE.Euler();
const size = new THREE.Vector3();
const color = new THREE.Color();

export class Bits {
  readonly group = new THREE.Group();
  private balls = new THREE.InstancedMesh(geometryOf('bit'), heldMaterial, MOST);
  private rings = new THREE.InstancedMesh(geometryOf('ripple'), heldMaterial, RINGS);
  private bits: Bit[] = [];
  private ripples: { x: number; z: number; age: number; size: number }[] = [];

  constructor(private calm: boolean) {
    for (let i = 0; i < MOST; i++) this.balls.setColorAt(i, color.setRGB(1, 1, 1));
    for (let i = 0; i < RINGS; i++) this.rings.setColorAt(i, color.setRGB(1, 1, 1));
    for (const mesh of [this.balls, this.rings]) { mesh.frustumCulled = false; mesh.count = 0; mesh.visible = false; this.group.add(mesh); }
  }

  burst(kind: BitKind, x: number, y: number, z: number, count: number, reach = 1, spread = 0) {
    if (this.calm) return;
    for (let i = 0; i < count && this.bits.length < MOST; i++) {
      const angle = Math.random() * Math.PI * 2;
      const push = (0.4 + Math.random() * 0.9) * reach;
      const leaf = kind === 'leaf';
      if (leaf) color.setRGB(shared.uLeaf.value.x, shared.uLeaf.value.y, shared.uLeaf.value.z).lerp(new THREE.Color(shared.uLeafTop.value.x, shared.uLeafTop.value.y, shared.uLeafTop.value.z), Math.random());
      else color.setRGB(...rgb(COLORS[kind][Math.floor(Math.random() * COLORS[kind].length)]));
      this.balls.setColorAt(this.bits.length, color);
      this.bits.push({
        x: x + (Math.random() - 0.5) * spread, y: y + (Math.random() - 0.5) * spread * 0.4, z: z + (Math.random() - 0.5) * spread * 0.6,
        vx: Math.cos(angle) * push, vy: leaf ? Math.random() * 0.4 : (1.3 + Math.random() * 1.5) * Math.sqrt(reach), vz: Math.sin(angle) * push * 0.7,
        age: 0, life: leaf ? 1.5 + Math.random() * 0.7 : 0.5 + Math.random() * 0.35, size: (leaf ? 0.12 : 0.075) * (0.7 + Math.random() * 0.7), pull: leaf ? 1.5 : 8, spin: Math.random() * 6, leaf,
      });
    }
    if (this.balls.instanceColor) this.balls.instanceColor.needsUpdate = true;
  }

  ripple(x: number, z: number, reach = 1) {
    if (!this.calm && this.ripples.length < RINGS) this.ripples.push({ x, z, age: 0, size: reach });
  }

  update(dt: number) {
    if (!this.bits.length && !this.ripples.length) {
      this.balls.visible = this.rings.visible = false;
      return;
    }
    const colors = this.balls.instanceColor!;
    for (let i = this.bits.length - 1; i >= 0; i--) {
      const bit = this.bits[i];
      bit.age += dt;
      if (bit.age >= bit.life) {
        const last = this.bits.length - 1;
        this.bits[i] = this.bits[last];
        colors.setXYZ(i, colors.getX(last), colors.getY(last), colors.getZ(last));
        colors.needsUpdate = true;
        this.bits.pop();
      }
    }
    this.bits.forEach((bit, i) => {
      bit.vy -= bit.pull * dt;
      if (bit.leaf) bit.vy = Math.max(bit.vy, -1.5);
      bit.x += (bit.vx * (bit.leaf ? 0.5 : 1) + (bit.leaf ? Math.sin(bit.age * 5 + bit.spin) * 0.7 : 0)) * dt;
      bit.y = Math.max(bit.leaf ? 0.05 : -0.3, bit.y + bit.vy * dt);
      bit.z += bit.vz * dt;
      const scale = bit.size * Math.min(1, (bit.life - bit.age) * 5);
      spot.set(bit.x, bit.y, bit.z);
      spin.setFromEuler(tipped.set(bit.spin + bit.age * 2, bit.age * 3, Math.sin(bit.age * 5 + bit.spin)));
      if (bit.leaf) size.set(scale * 1.3, scale * 0.35, scale * 0.8);
      else size.setScalar(scale);
      this.balls.setMatrixAt(i, matrix.compose(spot, spin, size));
    });
    this.balls.count = this.bits.length;
    this.balls.visible = this.bits.length > 0;
    this.balls.instanceMatrix.needsUpdate = true;
    this.ripples = this.ripples.filter((ring) => (ring.age += dt) < RING_LIFE);
    this.ripples.forEach((ring, i) => {
      const t = ring.age / RING_LIFE;
      spot.set(ring.x, -0.14 - t * 0.12, ring.z);
      const wide = (0.15 + (1 - (1 - t) ** 2) * 0.75) * ring.size;
      this.rings.setMatrixAt(i, matrix.compose(spot, spin.identity(), size.set(wide, 0.5 * (1 - t) + 0.01, wide)));
    });
    this.rings.count = this.ripples.length;
    this.rings.visible = this.ripples.length > 0;
    this.rings.instanceMatrix.needsUpdate = true;
  }

  clear() {
    this.bits = [];
    this.ripples = [];
  }
}
