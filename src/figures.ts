import * as THREE from 'three';
import { FigureMaterial, shadowMaterial, shared } from './shading.ts';

export const POSES = ['idle', 'walk1', 'walk2', 'jump', 'happy', 'sad', 'rest', 'talk'] as const;
export type Pose = (typeof POSES)[number];
type Shape3d = Pose | 'sit' | 'sittalk' | 'sitrest' | 'sleep';
export type Act = Pose | 'dance' | 'hop' | 'wave' | 'sit' | 'sleep' | 'hold';
const COLUMNS = 3;
const ROWS = 3;
const GRID = 40;
const HIP = 0.36;
const SHEET = 1152;
const PET_SHEET = 768;
export const PET_SIZE = 0.6;
export const TALL = 2.05;

export interface Art {
  image: HTMLImageElement | HTMLCanvasElement;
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

const FIDGET = 1.1;
let calm = false;
export const keepCalm = (value: boolean) => { calm = value; };
const cache = new Map<string, Promise<Art>>();

const TRIES = 3;
const PATIENCE = 15000;

const isPet = (id: string) => id.startsWith('pets/');
export const petArt = (breed: string) => loadArt(`pets/${breed}`);

async function fetchImage(id: string) {
  const image = new Image();
  image.src = `${import.meta.env.BASE_URL}${isPet(id) ? id : `chars/${id}`}.webp`;
  let timer = 0;
  const late = new Promise<never>((_, reject) => { timer = window.setTimeout(() => reject(new Error(`${id} took too long`)), PATIENCE); });
  await Promise.race([image.decode(), late]).finally(() => clearTimeout(timer));
  return image;
}

/** A plain cushion in every pose, for a character whose picture won't load. */
function standIn() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SHEET;
  const context = canvas.getContext('2d')!;
  const cell = SHEET / COLUMNS;
  POSES.forEach((pose, i) => {
    const x = (i % COLUMNS + 0.5) * cell;
    const y = (Math.floor(i / COLUMNS) + 0.5) * cell;
    const mouth = pose === 'sad' ? 1 : 0;
    context.fillStyle = '#fffaf6';
    context.strokeStyle = '#4a3a5a';
    context.lineWidth = 9;
    context.beginPath();
    context.ellipse(x, y + 30, 112, 128, 0, 0, Math.PI * 2);
    context.fill();
    context.stroke();
    context.fillStyle = '#4a3a5a';
    for (const side of [-1, 1]) { context.beginPath(); context.arc(x + side * 39, y, 10, 0, Math.PI * 2); context.fill(); }
    context.beginPath();
    context.arc(x, y + 22 + mouth * 24, 16, Math.PI * (mouth + 0.15), Math.PI * (mouth + 0.85));
    context.stroke();
  });
  return canvas;
}

/** One missing picture must never stop the island from opening, so this always gives something to draw. */
async function loadImage(id: string): Promise<Art['image']> {
  for (let attempt = 1; attempt <= TRIES; attempt++) {
    try {
      return await fetchImage(id);
    } catch (error) {
      console.warn(`Could not load ${id}, try ${attempt} of ${TRIES}`, error);
      if (attempt < TRIES) await new Promise((resolve) => { setTimeout(resolve, 400 * attempt); });
    }
  }
  return standIn();
}

async function build(id: string): Promise<Art> {
  const image = await loadImage(id);
  const cell = image.width / COLUMNS;
  const sheet = isPet(id) ? PET_SHEET : SHEET;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = sheet;
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, sheet, sheet);
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  const geometries = {} as Record<Shape3d, THREE.BufferGeometry>;
  POSES.forEach((pose, i) => { geometries[pose] = inflate(data, sheet, sheet / COLUMNS, i % COLUMNS, Math.floor(i / COLUMNS)); });
  if (isPet(id)) Object.assign(geometries, { sit: geometries.idle, sittalk: geometries.talk, sitrest: geometries.idle, sleep: geometries.rest });
  else Object.assign(geometries, { sit: seated(geometries.idle), sittalk: seated(geometries.talk), sitrest: seated(geometries.rest), sleep: tucked(geometries.rest) });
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
  private turned = 1;
  private squash = 0;
  private bend = 0;
  private bendRate = 0;
  private stretch = 0;
  private stretchRate = 0;
  private wasX = 0;
  private wasZ = 0;
  private paceX = 0;
  private paceZ = 0;
  private known = false;
  private still = 0;
  private fidget: { kind: number; age: number } | null = null;
  private fidgetIn = 3 + Math.random() * 7;
  private wasAct: Act | null = null;
  private wasMoving = false;
  private mayspin = false;
  private tilt = 0;
  chatter = 0;
  yaw = 0;
  readonly shown = { x: 0, z: 0, act: null as Act | null, lift: 0, side: 1 };
  readonly flex = { roll: 0, squat: 0, shift: 0, rise: 0 };
  private blink = 1 + Math.random() * 4;

  constructor(readonly art: Art, private readonly size = 1, private readonly pet = false) {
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

  private follow(dt: number, x: number, z: number) {
    const step = Math.min(dt, 0.04);
    const dx = x - this.wasX;
    const dz = z - this.wasZ;
    const carried = !this.known || Math.abs(dx) + Math.abs(dz) > 1 || dt <= 0;
    const ease = 1 - Math.exp(-step * 14);
    this.paceX += ((carried ? 0 : dx / dt) - this.paceX) * ease;
    this.paceZ += ((carried ? 0 : dz / dt) - this.paceZ) * ease;
    this.wasX = x;
    this.wasZ = z;
    this.known = true;
    if (calm) { this.bend = this.stretch = 0; return; }
    const lag = Math.max(-6, Math.min(6, this.paceX)) * 0.015;
    this.bendRate += ((lag - this.bend) * 150 - this.bendRate * 11) * step;
    this.bend += this.bendRate * step;
    this.stretchRate += (-this.stretch * 260 - this.stretchRate * 17) * step;
    this.stretch += this.stretchRate * step;
  }

  private restless(dt: number, resting: boolean) {
    if (!resting || calm) {
      this.fidget = null;
      this.still = 0;
      return null;
    }
    this.still += dt;
    if (!this.fidget) {
      this.fidgetIn -= dt;
      if (this.fidgetIn > 0 || this.still < 2.5) return null;
      this.fidget = { kind: Math.floor(Math.random() * 4), age: 0 };
      this.fidgetIn = 5 + Math.random() * 8;
    }
    this.fidget.age += dt;
    if (this.fidget.age > FIDGET) this.fidget = null;
    return this.fidget;
  }

  update(dt: number, x: number, z: number, speed: number, sideways: number, act: Act | null, lift = 0) {
    this.beat += dt * (speed > 0.2 ? 0.9 + speed * 0.6 : 1.6);
    this.blink -= dt;
    this.chatter = Math.max(0, this.chatter - dt);
    if (this.blink < -0.13) this.blink = 1.6 + Math.random() * 4;
    if (Math.abs(sideways) > 0.2) this.facing = Math.sign(sideways);
    Object.assign(this.shown, { x, z, act: speed > 0.2 ? null : act, lift, side: this.facing });
    this.follow(dt, x, z);
    let pose: Shape3d = 'idle';
    let hop = 0;
    let sway = 0;
    let roll = 0;
    let shift = 0;
    let land = 0;
    let lean = -0.32;
    const step = Math.sin(this.beat * Math.PI);
    if (speed > 0.2) {
      pose = Math.floor(this.beat) % 2 ? 'walk1' : 'walk2';
      hop = Math.abs(step) * 0.1;
      land = (1 - Math.abs(step)) ** 3 * 0.05;
      sway = -step * 0.04;
      roll = calm ? 0 : step * 0.045;
      lean -= Math.max(-0.07, Math.min(0.07, this.paceZ * -0.014));
    } else if (act === 'dance') {
      const count = Math.floor(this.beat);
      pose = (['happy', 'walk1', 'jump', 'walk2'] as const)[count % 4];
      hop = Math.abs(step) * 0.24;
      land = (1 - Math.abs(step)) ** 3 * 0.09;
      sway = step * 0.13;
      if (!calm) {
        roll = Math.sin(this.beat * Math.PI * 0.5) * 0.11;
        shift = Math.sin(this.beat * Math.PI * 0.5) * 0.13;
        if (count % 8 !== 7) this.mayspin = true;
        else if (this.mayspin) this.turned = Math.cos(Math.min(1, (this.beat % 1) * 1.15) * Math.PI * 2) * this.facing;
      }
    } else if (act === 'hop') {
      const cycle = this.beat % 3;
      pose = cycle < 1 ? 'jump' : 'idle';
      hop = cycle < 1 ? Math.sin(cycle * Math.PI) * 0.6 : 0;
      land = cycle > 2.7 ? Math.sin(((cycle - 2.7) / 0.3) * Math.PI) * 0.1 : cycle > 1 && cycle < 1.4 ? Math.sin(((cycle - 1) / 0.4) * Math.PI) * 0.12 : 0;
    } else if (act === 'wave') {
      pose = Math.floor(this.beat * 1.6) % 2 ? 'happy' : 'idle';
      sway = Math.sin(this.beat * 4) * 0.05;
      roll = calm ? 0 : Math.sin(this.beat * 2.5) * 0.05;
    } else if (act === 'hold') pose = 'jump';
    else if (act === 'sleep') { pose = 'sleep'; lean = -1.22; }
    else if (act) pose = act;
    const fidget = this.restless(dt, speed <= 0.2 && !act);
    if (fidget) {
      const swell = Math.sin((fidget.age / FIDGET) * Math.PI);
      if (fidget.kind === 0) roll += swell * 0.075;
      else if (fidget.kind === 1) roll -= swell * 0.075;
      else if (fidget.kind === 2) { land -= swell * 0.05; if (swell > 0.45) pose = this.pet ? 'talk' : 'rest'; }
      else { hop += Math.abs(Math.sin((fidget.age / FIDGET) * Math.PI * 2)) * 0.09; land += (1 - Math.abs(Math.sin((fidget.age / FIDGET) * Math.PI * 2))) ** 3 * swell * 0.05; }
    }
    if (this.chatter > 0 && (pose === 'idle' || pose === 'happy' || pose === 'sit')) {
      const seated = pose === 'sit';
      pose = Math.floor(this.beat * 5) % 2 ? (seated ? 'sittalk' : 'talk') : seated ? 'sit' : 'idle';
      roll += calm ? 0 : Math.sin(this.beat * 3.1) * 0.035;
    }
    if (this.blink < 0 && pose === 'idle' && !this.pet) pose = 'rest';
    if (this.blink < 0 && pose === 'sit') pose = 'sitrest';
    if (this.pose !== pose) {
      this.pose = pose;
      this.body.geometry = this.art.geometries[pose];
    }
    if (this.wasAct !== act) {
      const gentle = [act, this.wasAct].some((one) => one === 'sleep' || one === 'rest');
      if (act !== 'dance') this.mayspin = false;
      if (!gentle) this.stretchRate += act === 'sad' || act === 'sit' ? -1.7 : 1.5;
      this.wasAct = act;
    }
    const moving = speed > 0.2;
    if (this.wasMoving && !moving) this.stretchRate -= 1.2;
    this.wasMoving = moving;
    this.tilt += (roll - this.tilt) * (calm ? 1 : 1 - Math.exp(-dt * 18));
    this.squash = Math.max(0, this.squash - dt * 4);
    if (calm || Math.abs(this.facing - this.turned) < 0.01) this.turned = this.facing;
    else if (act !== 'dance' || !this.mayspin || Math.floor(this.beat) % 8 !== 7) this.turned += (this.facing - this.turned) * (1 - Math.exp(-dt * 15));
    land += (1 - Math.abs(this.turned)) * 0.06;
    const slow = act === 'sleep' ? 0.5 : 1;
    const breathe = Math.sin(this.beat * 1.3 * slow) * (act === 'sleep' ? 0.02 : 0.012) - Math.sin(this.squash * Math.PI) * 0.13 + (act === 'sleep' ? 0 : this.stretch) - land;
    const { flex } = this;
    this.root.position.set(x + flex.shift + shift * this.size, lift + (hop + flex.rise) * this.size + 0.04, z);
    this.root.rotation.y = act === 'sleep' ? this.yaw : 0;
    this.body.rotation.x = lean;
    this.body.rotation.z = flex.roll + this.tilt;
    const size = (act === 'sleep' ? 0.85 : 0.95) * this.size;
    const side = this.turned < 0 ? -1 : 1;
    const wide = Math.max(0.3, Math.abs(this.turned)) * side;
    this.body.scale.set((1 - breathe + flex.squat * 0.5) * wide * size, (1 + breathe - flex.squat) * size, size);
    this.body.material.uniforms.uUpright.value = act === 'sleep' ? 0 : 1;
    this.body.material.uniforms.uBend.value = sway * side + (act === 'sleep' ? 0 : this.bend * side);
    const flat = act === 'sleep' ? 0.001 : (1 - Math.min(0.5, (hop + flex.rise) * 0.4)) * (this.pet ? this.size * 1.15 : this.size);
    const sun = shared.uSun.value;
    const sunX = -sun.x / Math.max(sun.y, 0.3);
    const sunZ = -sun.z / Math.max(sun.y, 0.3);
    const cast = act === 'sleep' ? 0 : Math.hypot(sunX, sunZ);
    const [towardX, towardZ] = cast ? [sunX / cast, sunZ / cast] : [1, 0];
    const long = flat * (1 + cast * 0.62);
    spot.set(towardX * long, 0, -towardZ * flat, x + shift + sunX * (0.32 * flat + hop), 0, 1, 0, 0, towardZ * long, 0, towardX * flat, z + sunZ * (0.32 * flat + hop), 0, 0, 0, 1);
    this.shade.setMatrixAt(0, spot);
    this.shade.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.root.removeFromParent();
    this.shade.removeFromParent();
    this.shade.dispose();
    this.body.material.dispose();
  }
}
