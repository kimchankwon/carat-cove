import * as THREE from 'three';
import { FigureMaterial, shadowMaterial } from './shading.ts';

export const POSES = ['idle', 'walk1', 'walk2', 'jump', 'happy', 'sad', 'rest', 'talk'] as const;
export type Pose = (typeof POSES)[number];
type Shape3d = Pose | 'sit' | 'sitrest' | 'sleep';
export type Act = Pose | 'dance' | 'hop' | 'wave' | 'sit' | 'sleep' | 'hold';
const COLUMNS = 3;
const ROWS = 3;
const GRID = 40;
const HIP = 0.36;
const SHEET = 1152;
export const TALL = 2.05;

export interface Art {
  image: HTMLImageElement;
  cell: number;
  texture: THREE.Texture;
  geometries: Record<Shape3d, THREE.BufferGeometry>;
}

function inflate(data: Uint8ClampedArray, stride: number, cell: number, column: number, row: number) {
  const size = GRID + 1;
  const solid = new Uint8Array(size * size);
  let lowest = 0;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const px = Math.min(cell - 1, Math.round((x / GRID) * cell)) + column * cell;
    const py = Math.min(cell - 1, Math.round((y / GRID) * cell)) + row * cell;
    if (data[(py * stride + px) * 4 + 3] > 127) { solid[y * size + x] = 1; lowest = y; }
  }
  const field = new Float32Array(size * size).map((_, i) => (solid[i] ? 99 : 0));
  for (let pass = 0; pass < 12; pass++) for (let y = 1; y < size - 1; y++) for (let x = 1; x < size - 1; x++) {
    const i = y * size + x;
    if (solid[i]) field[i] = Math.min(field[i], Math.min(field[i - 1], field[i + 1], field[i - size], field[i + size]) + 1);
  }
  let depth = field.map((value) => Math.sqrt(1 - (1 - Math.min(value, 9) / 9) ** 2) * 0.2);
  for (let pass = 0; pass < 3; pass++) depth = depth.map((value, i) => (solid[i] ? (value * 4 + (depth[i - 1] ?? 0) + (depth[i + 1] ?? 0) + (depth[i - size] ?? 0) + (depth[i + size] ?? 0)) / 8 : 0));
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const foot = lowest / GRID;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    positions.push((x / GRID - 0.5) * TALL, (foot - y / GRID) * TALL, depth[y * size + x]);
    uvs.push((column + x / GRID) / COLUMNS, 1 - (row + y / GRID) / ROWS);
  }
  const near = (x: number, y: number) => {
    for (let dy = -1; dy <= 2; dy++) for (let dx = -1; dx <= 2; dx++) if (solid[Math.min(GRID, Math.max(0, y + dy)) * size + Math.min(GRID, Math.max(0, x + dx))]) return true;
    return false;
  };
  for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) {
    if (!near(x, y)) continue;
    const v = y * size + x;
    indices.push(v, v + size, v + 1, v + 1, v + size, v + size + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function seated(standing: THREE.BufferGeometry) {
  const geometry = standing.clone();
  const { position } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const below = HIP - position.getY(i);
    if (below <= 0) continue;
    position.setXYZ(i, position.getX(i) * (1 + below * 0.25), HIP - below * 0.2, position.getZ(i) + below * 1.05);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function tucked(standing: THREE.BufferGeometry) {
  const geometry = standing.clone();
  const { position } = geometry.attributes;
  const index = standing.index!;
  const kept: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const corners = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    if (corners.every((corner) => position.getY(corner) > 0.66)) kept.push(...corners);
  }
  geometry.setIndex(kept);
  return geometry;
}

const cache = new Map<string, Promise<Art>>();

async function build(id: string): Promise<Art> {
  const image = new Image();
  image.src = `${import.meta.env.BASE_URL}chars/${id}.webp`;
  await image.decode();
  const cell = image.width / COLUMNS;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SHEET;
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, SHEET, SHEET);
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  const geometries = {} as Record<Shape3d, THREE.BufferGeometry>;
  POSES.forEach((pose, i) => { geometries[pose] = inflate(data, SHEET, SHEET / COLUMNS, i % COLUMNS, Math.floor(i / COLUMNS)); });
  geometries.sit = seated(geometries.idle);
  geometries.sitrest = seated(geometries.rest);
  geometries.sleep = tucked(geometries.rest);
  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.premultiplyAlpha = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return { image, cell, texture, geometries };
}

export function loadArt(id: string) {
  let pending = cache.get(id);
  if (!pending) {
    pending = build(id);
    pending.catch(() => cache.delete(id));
    cache.set(id, pending);
  }
  return pending;
}

export function drawPortrait(canvas: HTMLCanvasElement, art: Art, pose: Pose = 'idle') {
  const i = POSES.indexOf(pose);
  const context = canvas.getContext('2d')!;
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.imageSmoothingQuality = 'high';
  context.drawImage(art.image, (i % COLUMNS) * art.cell, Math.floor(i / COLUMNS) * art.cell, art.cell, art.cell, 0, 0, canvas.width, canvas.height);
}

const disc = new THREE.CircleGeometry(0.52, 20);
disc.rotateX(-Math.PI / 2);
const plain = new Float32Array(disc.attributes.position.count * 3);
disc.setAttribute('tint', new THREE.BufferAttribute(plain, 3));
disc.setAttribute('trait', new THREE.BufferAttribute(plain, 3));
const spot = new THREE.Matrix4();

export class Figure {
  readonly root = new THREE.Group();
  private body: THREE.Mesh<THREE.BufferGeometry, FigureMaterial>;
  private shade = new THREE.InstancedMesh(disc, shadowMaterial, 1);
  private pose: Shape3d = 'idle';
  private beat = Math.random() * 9;
  private facing = 1;
  private squash = 0;
  yaw = 0;
  readonly flex = { roll: 0, squat: 0, shift: 0, rise: 0 };
  private blink = 1 + Math.random() * 4;

  constructor(readonly art: Art) {
    this.body = new THREE.Mesh(art.geometries.idle, new FigureMaterial(art.texture));
    this.body.rotation.x = -0.32;
    this.body.frustumCulled = this.shade.frustumCulled = false;
    this.root.add(this.body);
  }

  addTo(parent: THREE.Object3D) {
    parent.add(this.root, this.shade);
    return this;
  }

  show(visible: boolean) {
    this.root.visible = this.shade.visible = visible;
  }

  bump() {
    this.squash = 1;
  }

  update(dt: number, x: number, z: number, speed: number, sideways: number, act: Act | null, lift = 0) {
    this.beat += dt * (speed > 0.2 ? 0.9 + speed * 0.6 : 1.6);
    this.blink -= dt;
    if (this.blink < -0.13) this.blink = 1.6 + Math.random() * 4;
    if (Math.abs(sideways) > 0.2) this.facing = Math.sign(sideways);
    let pose: Shape3d = 'idle';
    let hop = 0;
    let sway = 0;
    let lean = -0.32;
    if (speed > 0.2) {
      pose = Math.floor(this.beat) % 2 ? 'walk1' : 'walk2';
      hop = Math.abs(Math.sin(this.beat * Math.PI)) * 0.1;
      sway = Math.sin(this.beat * Math.PI) * 0.05;
    } else if (act === 'dance') {
      pose = (['happy', 'walk1', 'jump', 'walk2'] as const)[Math.floor(this.beat) % 4];
      hop = Math.abs(Math.sin(this.beat * Math.PI)) * 0.26;
      sway = Math.sin(this.beat * Math.PI) * 0.13;
    } else if (act === 'hop') {
      const cycle = this.beat % 3;
      pose = cycle < 1 ? 'jump' : 'idle';
      hop = cycle < 1 ? Math.sin(cycle * Math.PI) * 0.6 : 0;
    } else if (act === 'wave') {
      pose = Math.floor(this.beat * 1.6) % 2 ? 'happy' : 'idle';
      sway = Math.sin(this.beat * 4) * 0.05;
    } else if (act === 'hold') pose = 'jump';
    else if (act === 'sleep') { pose = 'sleep'; lean = -1.22; }
    else if (act) pose = act;
    if (this.blink < 0 && pose === 'idle') pose = 'rest';
    if (this.blink < 0 && pose === 'sit') pose = 'sitrest';
    if (this.pose !== pose) {
      this.pose = pose;
      this.body.geometry = this.art.geometries[pose];
    }
    this.squash = Math.max(0, this.squash - dt * 4);
    const slow = act === 'sleep' ? 0.5 : 1;
    const breathe = Math.sin(this.beat * 1.3 * slow) * (act === 'sleep' ? 0.02 : 0.012) - Math.sin(this.squash * Math.PI) * 0.13;
    const { roll, squat, shift, rise } = this.flex;
    this.root.position.set(x + shift, lift + hop + rise + 0.04, z);
    this.root.rotation.y = act === 'sleep' ? this.yaw : 0;
    this.body.rotation.x = lean;
    this.body.rotation.z = roll;
    const size = act === 'sleep' ? 0.85 : 0.95;
    this.body.scale.set((1 - breathe + squat * 0.5) * this.facing * size, (1 + breathe - squat) * size, size);
    this.body.material.uniforms.uBend.value = sway * this.facing;
    const flat = act === 'sleep' ? 0.001 : 1 - Math.min(0.5, (hop + rise) * 0.4);
    this.shade.setMatrixAt(0, spot.makeScale(flat, 1, flat).setPosition(x, 0, z));
    this.shade.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.root.removeFromParent();
    this.shade.removeFromParent();
    this.shade.dispose();
    this.body.material.dispose();
  }
}
