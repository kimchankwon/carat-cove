import * as THREE from 'three';
import type { Season } from './clock.ts';
import { DEPTH, WIDTH, sandAmount, shoreDistance } from './island.ts';
import { clamp, rgb } from './math.ts';
import { groundMaterial, roomLight, roomMaterial, waterMaterial } from './shading.ts';
import { GRASS } from './stage.ts';

const W = WIDTH * 2;
const D = DEPTH * 2;
const SOFT = [6, 4, 1];

export class Terrain {
  readonly group = new THREE.Group();
  readonly ground: THREE.ShaderMaterial;
  private pixels = new Uint8Array(W * D * 4);
  private hard = new Uint8Array(W * D);
  private map = new THREE.DataTexture(this.pixels, W, D, THREE.RGBAFormat);

  constructor() {
    for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) {
      const x = (i + 0.5) / 2;
      const z = (j + 0.5) / 2;
      this.pixels[(j * W + i) * 4] = clamp(0.5 + shoreDistance(x, z) * 0.035, 0, 1) * 255;
      this.pixels[(j * W + i) * 4 + 2] = sandAmount(x, z) * 255;
    }
    this.map.magFilter = this.map.minFilter = THREE.LinearFilter;
    const plane = new THREE.PlaneGeometry(WIDTH, DEPTH, WIDTH, DEPTH);
    plane.rotateX(-Math.PI / 2);
    plane.translate(WIDTH / 2, 0, DEPTH / 2);
    const { position } = plane.attributes;
    for (let i = 0; i < position.count; i++) {
      const shore = shoreDistance(position.getX(i), position.getZ(i));
      position.setY(i, shore > 0.7 ? 0 : clamp((shore - 0.7) * 0.42, -1.4, 0));
    }
    this.ground = groundMaterial(this.map);
    const ground = new THREE.Mesh(plane, this.ground);
    const sea = new THREE.PlaneGeometry(WIDTH + 120, DEPTH + 120, 96, 90);
    sea.rotateX(-Math.PI / 2);
    sea.translate(WIDTH / 2, -0.3, DEPTH / 2);
    const water = new THREE.Mesh(sea, waterMaterial(this.map));
    ground.frustumCulled = water.frustumCulled = false;
    ground.renderOrder = 1;
    water.renderOrder = 2;
    this.group.add(ground, water);
  }

  setSeason(season: Season) {
    this.ground.uniforms.uGrassLow.value.set(...rgb(GRASS[season][0]));
    this.ground.uniforms.uGrassTop.value.set(...rgb(GRASS[season][1]));
  }

  drawPaths(paths: Record<string, number>, around: { x: number; z: number } | null = null) {
    const left = around ? Math.max(0, around.x - 1) : 0;
    const right = around ? Math.min(WIDTH - 1, around.x + 1) : WIDTH - 1;
    const top = around ? Math.max(0, around.z - 1) : 0;
    const bottom = around ? Math.min(DEPTH - 1, around.z + 1) : DEPTH - 1;
    for (let z = top; z <= bottom; z++) for (let x = left; x <= right; x++) {
      const kind = paths[`${x},${z}`] ?? 0;
      let nearby = kind;
      if (!kind) nearby = paths[`${x - 1},${z}`] ?? paths[`${x + 1},${z}`] ?? paths[`${x},${z - 1}`] ?? paths[`${x},${z + 1}`] ?? paths[`${x - 1},${z - 1}`] ?? paths[`${x + 1},${z + 1}`] ?? paths[`${x + 1},${z - 1}`] ?? paths[`${x - 1},${z + 1}`] ?? 1;
      for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
        const at = ((z * 2 + j) * W + x * 2 + i) * 4;
        this.hard[at / 4] = kind ? 1 : 0;
        this.pixels[at + 3] = nearby * 85;
      }
    }
    this.round(left, right, top, bottom);
    this.map.needsUpdate = true;
  }

  private round(left: number, right: number, top: number, bottom: number) {
    const reach = 2;
    const x0 = Math.max(0, left * 2 - reach);
    const x1 = Math.min(W - 1, right * 2 + 1 + reach);
    const z0 = Math.max(0, top * 2 - reach);
    const z1 = Math.min(D - 1, bottom * 2 + 1 + reach);
    for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) {
      let sum = 0;
      let weight = 0;
      for (let dj = -reach; dj <= reach; dj++) for (let di = -reach; di <= reach; di++) {
        const share = SOFT[Math.abs(dj)] * SOFT[Math.abs(di)];
        sum += (this.hard[clamp(j + dj, 0, D - 1) * W + clamp(i + di, 0, W - 1)] ?? 0) * share;
        weight += share;
      }
      const level = sum / weight;
      this.pixels[(j * W + i) * 4 + 1] = (this.hard[j * W + i] && level < 0.42 ? 0.6 : level) * 255;
    }
  }
}

export class Room {
  readonly group = new THREE.Group();
  private wall = roomMaterial(0xffe9e4);
  private trim = roomMaterial(0xffffff);
  private side = roomMaterial(0xffffff);
  private glass = new THREE.MeshBasicMaterial({ color: 0xbfe0f7 });

  constructor(width: number, depth: number) {
    roomLight.uSpan.value.set(width, depth);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const context = canvas.getContext('2d')!;
    for (let row = 0; row < 4; row++) {
      for (let i = -1; i < 2; i++) {
        context.fillStyle = ['#e6b98d', '#ebc299'][(row + i + 2) % 2];
        context.fillRect(i * 128 + (row % 2) * 64, row * 64, 128, 64);
      }
      if (row % 2 === 0) context.fillRect(128, row * 64, 128, 64);
      context.fillStyle = '#c99468';
      context.fillRect(0, row * 64, 256, 3);
      for (let i = 0; i < 3; i++) context.fillRect(i * 128 + (row % 2) * 64, row * 64, 3, 64);
    }
    const boards = new THREE.CanvasTexture(canvas);
    boards.wrapS = boards.wrapT = THREE.RepeatWrapping;
    boards.anisotropy = 8;
    const floor = roomMaterial(0xffffff, boards);
    const add = (w: number, h: number, d: number, x: number, y: number, z: number, material: THREE.Material) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
      mesh.position.set(x, y, z);
      this.group.add(mesh);
    };
    add(width, 0.02, depth, width / 2, -0.01, depth / 2, floor);
    add(width + 0.4, 0.4, depth + 0.1, width / 2, -0.23, depth / 2 + 0.05, roomMaterial(0x9a6b4a));
    add(width + 0.6, 5, 0.3, width / 2, 2.1, -0.15, this.wall);
    add(width, 0.35, 0.12, width / 2, 0.17, 0.06, this.trim);
    add(0.2, 4.7, depth, -0.1, 2.1, depth / 2, this.side);
    add(0.2, 4.7, depth, width + 0.1, 2.1, depth / 2, this.side);
    add(2, 0.06, 1, width / 2, 0.01, depth - 0.45, roomMaterial(0xf7a8b4));
    for (const x of [width * 0.32, width * 0.72]) {
      add(1.9, 1.7, 0.1, x, 2.9, 0.03, this.trim);
      add(1.6, 1.4, 0.12, x, 2.9, 0.04, this.glass);
      add(0.09, 1.4, 0.14, x, 2.9, 0.05, this.trim);
    }
    this.group.visible = false;
  }

  daylight(hour: number, dull: boolean) {
    const day = clamp(Math.min(hour - 5, 20 - hour) / 2, 0, 1);
    const dusk = clamp(1 - Math.min(Math.abs(hour - 6), Math.abs(hour - 19)) / 1.5, 0, 1) * 0.6;
    this.glass.color.setRGB(...rgb(0x39406f)).lerp(new THREE.Color(...rgb(0xbfe0f7)), day).lerp(new THREE.Color(...rgb(0xffb59a)), dusk);
    const [r, g, b] = [0xfff0c8, 0xffb27a].map(rgb).reduce((noon, low) => [noon[0] + (low[0] - noon[0]) * dusk, noon[1] + (low[1] - noon[1]) * dusk, noon[2] + (low[2] - noon[2]) * dusk]);
    const strength = day * (dull ? 0.07 : 0.24);
    roomLight.uBeam.value.set(r * strength, g * strength, b * strength, clamp((12.5 - hour) * 0.1, -0.7, 0.7));
  }

  paint(color: number) {
    this.wall.uniforms.uPaint.value.setRGB(...rgb(color)).lerp(new THREE.Color(1, 0.97, 0.94), 0.72);
    this.side.uniforms.uPaint.value.copy(this.wall.uniforms.uPaint.value).multiplyScalar(0.9);
  }
}
