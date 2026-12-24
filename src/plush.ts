import * as THREE from 'three';
import { CrystalMaterial, GhostMaterial, OutlineMaterial, PlushMaterial } from './shading';

export const POSES = ['idle', 'walk1', 'walk2', 'jump', 'happy', 'sad'] as const;
export type Pose = (typeof POSES)[number];

const CELL = 256;
const GRID = 56;
export const PLUSH_HEIGHT = 2.1;

export type Look = 'plush' | 'front' | 'stand' | 'orb';
const LOOKS: Look[] = ['plush', 'front', 'stand', 'orb'];
const asked = new URLSearchParams(location.search).get('look') as Look;
export const look: Look = LOOKS.includes(asked) ? asked : 'plush';
export const turnAmount = look === 'front' ? 0 : 1;

export interface PlushArt {
  image: HTMLImageElement;
  texture: THREE.Texture;
  geometries: Record<Pose, THREE.BufferGeometry>;
}

const cache = new Map<string, Promise<PlushArt>>();

function distanceToEdge(solid: Uint8Array, size: number) {
  const field = new Float32Array(size * size);
  for (let i = 0; i < field.length; i++) field[i] = solid[i] ? 1e6 : 0;
  const relax = (index: number, other: number, cost: number) => {
    if (field[other] + cost < field[index]) field[index] = field[other] + cost;
  };
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      if (x === 0 || y === 0 || x === size - 1 || y === size - 1) {
        field[i] = Math.min(field[i], 1);
        continue;
      }
      relax(i, i - 1, 1);
      relax(i, i - size, 1);
      relax(i, i - size - 1, 1.414);
      relax(i, i - size + 1, 1.414);
    }
  for (let y = size - 2; y > 0; y--)
    for (let x = size - 2; x > 0; x--) {
      const i = y * size + x;
      relax(i, i + 1, 1);
      relax(i, i + size, 1);
      relax(i, i + size + 1, 1.414);
      relax(i, i + size - 1, 1.414);
    }
  return field;
}

function inflate(data: Uint8ClampedArray, stride: number, offsetX: number, offsetY: number) {
  const size = GRID + 1;
  const solid = new Uint8Array(size * size);
  for (let gy = 0; gy < size; gy++)
    for (let gx = 0; gx < size; gx++) {
      const px = Math.min(CELL - 1, Math.round((gx / GRID) * CELL)) + offsetX;
      const py = Math.min(CELL - 1, Math.round((gy / GRID) * CELL)) + offsetY;
      solid[gy * size + gx] = data[(py * stride + px) * 4 + 3] > 127 ? 1 : 0;
    }
  const field = distanceToEdge(solid, size);
  let depth: Float32Array = new Float32Array(field.length);
  for (let i = 0; i < field.length; i++) {
    const t = Math.min(field[i], 13) / 13;
    depth[i] = Math.sqrt(1 - (1 - t) ** 2) * 0.4;
  }
  for (let pass = 0; pass < 3; pass++) {
    const next = new Float32Array(depth.length);
    for (let y = 1; y < size - 1; y++)
      for (let x = 1; x < size - 1; x++) {
        const i = y * size + x;
        if (solid[i]) next[i] = (depth[i] * 4 + depth[i - 1] + depth[i + 1] + depth[i - size] + depth[i + size]) / 8;
      }
    depth = next;
  }
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const atlasW = CELL * 3;
  const atlasH = CELL * 2;
  for (const side of [1, -1]) {
    const start = positions.length / 3;
    for (let gy = 0; gy < size; gy++)
      for (let gx = 0; gx < size; gx++) {
        positions.push(
          (gx / GRID - 0.5) * PLUSH_HEIGHT,
          (1 - gy / GRID) * PLUSH_HEIGHT - 0.03,
          depth[gy * size + gx] * side,
        );
        uvs.push((offsetX + (gx / GRID) * CELL) / atlasW, 1 - (offsetY + (gy / GRID) * CELL) / atlasH);
      }
    for (let gy = 0; gy < GRID; gy++)
      for (let gx = 0; gx < GRID; gx++) {
        const a = gy * size + gx;
        if (!(solid[a] || solid[a + 1] || solid[a + size] || solid[a + size + 1])) continue;
        const v = start + a;
        if (side === 1) indices.push(v, v + size, v + 1, v + 1, v + size, v + size + 1);
        else indices.push(v, v + 1, v + size, v + 1, v + size + 1, v + size);
      }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

async function loadImage(name: string) {
  const image = new Image();
  image.src = `${import.meta.env.BASE_URL}chars/${name}.webp`;
  await image.decode();
  return image;
}

async function build(id: string): Promise<PlushArt> {
  const [image, skin] = await Promise.all([loadImage(id), loadImage(`${id}-skin`)]);
  const canvas = document.createElement('canvas');
  canvas.width = CELL * 3;
  canvas.height = CELL * 2;
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.drawImage(image, 0, 0);
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  const geometries = {} as Record<Pose, THREE.BufferGeometry>;
  POSES.forEach((pose, index) => {
    geometries[pose] = inflate(data, canvas.width, (index % 3) * CELL, Math.floor(index / 3) * CELL);
  });
  const texture = new THREE.Texture(skin);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return { image, texture, geometries };
}

export function loadPlush(id: string) {
  let pending = cache.get(id);
  if (!pending) {
    pending = build(id);
    pending.catch(() => cache.delete(id));
    cache.set(id, pending);
  }
  return pending;
}

export function drawPortrait(canvas: HTMLCanvasElement, art: PlushArt, pose: Pose = 'idle') {
  const index = POSES.indexOf(pose);
  const context = canvas.getContext('2d')!;
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.imageSmoothingQuality = 'high';
  context.drawImage(art.image, (index % 3) * CELL, Math.floor(index / 3) * CELL, CELL, CELL, 0, 0, canvas.width, canvas.height);
}

const X_AXIS = new THREE.Vector3(1, 0, 0);
const Z_AXIS = new THREE.Vector3(0, 0, 1);

export class PlushFigure {
  readonly root = new THREE.Group();
  readonly body: THREE.Mesh<THREE.BufferGeometry, PlushMaterial>;
  readonly material: PlushMaterial;
  private readonly props: THREE.Mesh<THREE.BufferGeometry, CrystalMaterial>[] = [];
  private readonly orb?: THREE.Mesh;
  private readonly outline: THREE.Mesh<THREE.BufferGeometry, OutlineMaterial>;
  pose: Pose = 'idle';

  constructor(readonly art: PlushArt) {
    this.material = new PlushMaterial(art.texture);
    this.body = new THREE.Mesh(art.geometries.idle, this.material);
    const stand = look === 'stand';
    this.outline = new THREE.Mesh(art.geometries.idle, stand ? new OutlineMaterial(this.material, 0.13, [0.93, 0.95, 1]) : new OutlineMaterial(this.material));
    this.root.add(this.body, this.outline);
    if (stand) {
      this.material.own.uSheen.value = 0.15;
      for (const mesh of [this.body, this.outline]) { mesh.scale.z = 0.14; mesh.position.y = 0.12; }
      this.addProp(new THREE.CylinderGeometry(0.72, 0.8, 0.13, 40), 0.065, 1.5);
    }
    if (look === 'orb') {
      for (const mesh of [this.body, this.outline]) { mesh.scale.set(0.84, 0.84, 0.5); mesh.position.y = 0.36; }
      this.orb = this.addProp(new THREE.SphereGeometry(1.24, 48, 32), 1.24, 1);
    }
  }

  private addProp(geometry: THREE.BufferGeometry, height: number, strength: number) {
    const mesh = new THREE.Mesh(geometry, new CrystalMaterial(this.material, strength));
    mesh.position.y = height;
    mesh.renderOrder = 2;
    this.props.push(mesh);
    this.root.add(mesh);
    return mesh;
  }

  roll(forward: number, sideways: number) {
    this.orb?.rotateOnWorldAxis(X_AXIS, forward);
    this.orb?.rotateOnWorldAxis(Z_AXIS, sideways);
  }

  setPose(pose: Pose) {
    if (this.pose === pose) return;
    this.pose = pose;
    this.body.geometry = this.outline.geometry = this.art.geometries[pose];
  }

  dispose() {
    this.root.removeFromParent();
    this.material.dispose();
    this.outline.material.dispose();
    for (const prop of this.props) { prop.geometry.dispose(); prop.material.dispose(); }
  }
}

export class GhostTrail {
  private ghosts: { mesh: THREE.Mesh<THREE.BufferGeometry, GhostMaterial>; life: number; span: number }[] = [];
  private cursor = 0;

  constructor(scene: THREE.Scene, art: PlushArt, count = 8) {
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(art.geometries.idle, new GhostMaterial(art.texture));
      mesh.visible = false;
      mesh.matrixAutoUpdate = false;
      scene.add(mesh);
      this.ghosts.push({ mesh, life: 0, span: 1 });
    }
  }

  stamp(figure: PlushFigure, color: [number, number, number], span = 0.3) {
    const ghost = this.ghosts[this.cursor++ % this.ghosts.length];
    figure.root.updateWorldMatrix(true, true);
    ghost.mesh.geometry = figure.body.geometry;
    ghost.mesh.matrix.copy(figure.body.matrixWorld);
    ghost.mesh.matrixWorldNeedsUpdate = true;
    ghost.mesh.material.own.uColor.value.set(...color);
    ghost.mesh.material.own.uBend.value = figure.material.own.uBend.value;
    ghost.life = ghost.span = span;
    ghost.mesh.visible = true;
  }

  update(dt: number) {
    for (const ghost of this.ghosts) {
      if (!ghost.mesh.visible) continue;
      ghost.life -= dt;
      ghost.mesh.material.own.uAlpha.value = Math.max(0, ghost.life / ghost.span) * 0.7;
      if (ghost.life <= 0) ghost.mesh.visible = false;
    }
  }

  dispose() {
    for (const ghost of this.ghosts) {
      ghost.mesh.removeFromParent();
      ghost.mesh.material.dispose();
    }
  }
}
