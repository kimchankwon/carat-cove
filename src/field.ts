import * as THREE from 'three';
import { shapeOf } from './items.ts';
import { rgb } from './math.ts';
import { geometryOf } from './models.ts';
import { heldMaterial, heldOutline, outlineMaterial, propMaterial, shadowMaterial } from './shading.ts';
import { footprint, type Placed } from './village.ts';

interface Batch {
  model: string;
  capacity: number;
  count: number;
  body: THREE.InstancedMesh;
  line: THREE.InstancedMesh;
  shade: THREE.InstancedMesh | null;
}

const turned = [0, -Math.PI / 2, Math.PI, Math.PI / 2];
const matrix = new THREE.Matrix4();
const spot = new THREE.Vector3();
const spin = new THREE.Quaternion();
const size = new THREE.Vector3();
const up = new THREE.Vector3(0, 1, 0);
const ahead = new THREE.Vector3(0, 0, 1);
const leaning = new THREE.Quaternion();
const tipped = new THREE.Euler();
const color = new THREE.Color();

export interface Look { model: string; scale: number; color: number }

export class Field {
  readonly group = new THREE.Group();
  hidden: Placed | null = null;
  private batches = new Map<string, Batch>();
  private seenX = Infinity;
  private seenZ = Infinity;
  private list: Placed[] = [];
  private drawn = new Map<Placed, { model: string; index: number }>();

  constructor(private look: (placed: Placed) => Look, private shadows = true) {}

  load(list: Placed[]) {
    this.list = list;
    this.seenX = Infinity;
  }

  refresh(x: number, z: number, halfWidth: number, back = 36, front = 13) {
    if (Math.abs(x - this.seenX) < 2 && Math.abs(z - this.seenZ) < 2) return;
    this.seenX = x;
    this.seenZ = z;
    for (const batch of this.batches.values()) batch.count = 0;
    this.drawn.clear();
    for (const placed of this.list) {
      if (placed === this.hidden) continue;
      const dx = placed.x - x;
      const dz = placed.z - z;
      if (dx < -halfWidth - 11 || dx > halfWidth + 3 || dz < -back || dz > front) continue;
      this.write(placed);
    }
    for (const batch of this.batches.values()) this.finish(batch);
  }

  private write(placed: Placed) {
    const { model, scale, color: paint } = this.look(placed);
    let batch = this.batches.get(model);
    if (!batch || batch.count >= batch.capacity) batch = this.grow(model, batch);
    this.pose(placed, scale, 0, 1);
    this.drawn.set(placed, { model, index: batch.count });
    batch.body.setMatrixAt(batch.count, matrix);
    batch.body.setColorAt(batch.count, color.setRGB(...rgb(paint)));
    batch.count++;
  }

  private pose(placed: Placed, scale: number, tilt: number, tall: number) {
    const [w, d] = footprint(placed.kind, placed.turn);
    const natural = !shapeOf(placed.kind).fixed && scale !== 1;
    spot.set(placed.x + w / 2, 0, placed.z + d / 2);
    spin.setFromAxisAngle(up, natural ? placed.id * 2.4 : turned[placed.turn % 4]);
    if (tilt) spin.premultiply(leaning.setFromAxisAngle(ahead, tilt));
    const wide = scale * (1 + (1 - tall) * 0.6);
    matrix.compose(spot, spin, size.set(wide, scale * tall, wide));
  }

  nudge(placed: Placed, tilt: number, tall: number) {
    const drawn = this.drawn.get(placed);
    const batch = drawn && this.batches.get(drawn.model);
    if (!batch || drawn.index >= batch.count) return;
    this.pose(placed, this.look(placed).scale, tilt, tall);
    batch.body.setMatrixAt(drawn.index, matrix);
    batch.body.instanceMatrix.needsUpdate = true;
  }

  private grow(model: string, old?: Batch) {
    const capacity = old ? old.capacity * 2 : 16;
    const geometry = geometryOf(model);
    const body = new THREE.InstancedMesh(geometry, propMaterial, capacity);
    body.setColorAt(0, color.setRGB(1, 1, 1));
    const line = new THREE.InstancedMesh(geometry, outlineMaterial, capacity);
    line.instanceMatrix = body.instanceMatrix;
    const shade = this.shadows && !['rug'].includes(model) ? new THREE.InstancedMesh(geometry, shadowMaterial, capacity) : null;
    if (shade) shade.instanceMatrix = body.instanceMatrix;
    if (old) {
      body.instanceMatrix.array.set(old.body.instanceMatrix.array);
      body.instanceColor!.array.set(old.body.instanceColor!.array);
      this.group.remove(old.body, old.line);
      if (old.shade) this.group.remove(old.shade);
      old.body.dispose();
    }
    for (const mesh of [body, line, shade]) if (mesh) { mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; this.group.add(mesh); }
    const batch = { model, capacity, count: old?.count ?? 0, body, line, shade };
    this.batches.set(model, batch);
    return batch;
  }

  private finish(batch: Batch) {
    for (const mesh of [batch.body, batch.line, batch.shade]) if (mesh) { mesh.count = batch.count; mesh.visible = batch.count > 0; }
    batch.body.instanceMatrix.needsUpdate = true;
    batch.body.instanceColor!.needsUpdate = true;
  }
}

export class Prop {
  readonly group = new THREE.Group();
  private body: THREE.InstancedMesh;
  private line: THREE.InstancedMesh;

  constructor(model: string, paint = 0xffffff) {
    this.body = new THREE.InstancedMesh(geometryOf(model), heldMaterial, 1);
    this.line = new THREE.InstancedMesh(geometryOf(model), heldOutline, 1);
    this.line.instanceMatrix = this.body.instanceMatrix;
    this.body.setColorAt(0, color.setRGB(...rgb(paint)));
    this.body.frustumCulled = this.line.frustumCulled = false;
    this.group.add(this.body, this.line);
    this.set(0, 0, 0);
  }

  set(x: number, y: number, z: number, turn = 0, scale: number | [number, number, number] = 1, tilt = 0) {
    spot.set(x, y, z);
    spin.setFromEuler(tipped.set(0, turn, tilt));
    if (Array.isArray(scale)) size.set(...scale);
    else size.setScalar(scale);
    this.body.setMatrixAt(0, matrix.compose(spot, spin, size));
    this.body.instanceMatrix.needsUpdate = true;
  }

  paint(hex: number) {
    this.body.setColorAt(0, color.setRGB(...rgb(hex)));
    this.body.instanceColor!.needsUpdate = true;
  }

  dispose() {
    this.group.removeFromParent();
    this.body.dispose();
    this.line.dispose();
  }
}

const THREAD_STEPS = 10;
const threadMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
export class Thread {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;

  constructor() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array((THREAD_STEPS + 1) * 6), 3));
    const index: number[] = [];
    for (let i = 0; i < THREAD_STEPS; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    geometry.setIndex(index);
    this.mesh = new THREE.Mesh(geometry, threadMaterial);
    this.mesh.frustumCulled = false;
  }

  stretch(ax: number, ay: number, az: number, bx: number, by: number, bz: number, sag: number, roll: (z: number) => number) {
    const points = this.mesh.geometry.attributes.position;
    const flat = Math.abs(bx - ax) > Math.abs(bz - az);
    for (let i = 0; i <= THREAD_STEPS; i++) {
      const t = i / THREAD_STEPS;
      const x = ax + (bx - ax) * t;
      const z = az + (bz - az) * t;
      const y = ay + (by - ay) * t - Math.sin(t * Math.PI) * sag - roll(z);
      points.setXYZ(i * 2, x - (flat ? 0 : 0.014), y + (flat ? 0.014 : 0), z);
      points.setXYZ(i * 2 + 1, x + (flat ? 0 : 0.014), y - (flat ? 0.014 : 0), z);
    }
    points.needsUpdate = true;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
  }
}
