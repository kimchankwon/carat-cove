import * as THREE from 'three';
import type { MonsterBody } from './monsterTypes';
import { shared, type ActorMaterial } from './shading';

export const OUTLINES = { red: [1, 0.1, 0.2] as [number, number, number], purple: [0.72, 0.2, 1] as [number, number, number] };
export type OutlineColor = keyof typeof OUTLINES;

const outlineColor = { value: new THREE.Vector3(...OUTLINES.red) };
const outlineReach = { value: new THREE.Vector2(0.005, 0.008) };
let nextStencil = 0;

export function setOutlineColor(name: OutlineColor) {
  outlineColor.value.set(...OUTLINES[name]);
}

export function sizeOutline(width: number, height: number) {
  const pixels = Math.max(2.4, height * 0.0036);
  outlineReach.value.set((pixels * 2) / width, (pixels * 2) / height);
}

const vertexShader = `
attribute vec3 hull;
attribute float sway;
uniform float uTime; uniform float uSeed; uniform float uWobble; uniform vec2 uReach;
void main() {
  vec3 p = position;
  p += normal * sin(uTime * 7.0 + uSeed + p.y * 5.0 + p.x * 3.0) * uWobble;
  p.y += sin(uTime * 11.0 + uSeed + abs(p.x) * 1.6) * sway;
  p.x += cos(uTime * 2.3 + uSeed + p.y * 1.1) * sway * 0.35;
  vec4 clip = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  vec2 outward = (mat3(modelViewMatrix) * hull).xy;
  float size = length(outward);
  if (size > 0.0001) clip.xy += (outward / size) * uReach * clip.w;
  gl_Position = clip;
}`;

const fragmentShader = `
uniform vec3 uOutline;
void main() { gl_FragColor = vec4(uOutline, 1.0); }`;

function addHull(geometry: THREE.BufferGeometry) {
  if (geometry.attributes.hull) return;
  const { position, normal } = geometry.attributes;
  const sums = new Map<string, [number, number, number]>();
  const keys: string[] = [];
  for (let i = 0; i < position.count; i++) {
    const key = `${Math.round(position.getX(i) * 500)},${Math.round(position.getY(i) * 500)},${Math.round(position.getZ(i) * 500)}`;
    keys.push(key);
    const sum = sums.get(key) ?? [0, 0, 0];
    sum[0] += normal.getX(i);
    sum[1] += normal.getY(i);
    sum[2] += normal.getZ(i);
    sums.set(key, sum);
  }
  const hull = new Float32Array(position.count * 3);
  keys.forEach((key, i) => hull.set(sums.get(key)!, i * 3));
  geometry.setAttribute('hull', new THREE.BufferAttribute(hull, 3));
}

export class Outline {
  private hulls: THREE.Mesh[] = [];

  constructor(body: MonsterBody) {
    const stencil = (nextStencil = (nextStencil % 255) + 1);
    const meshes: THREE.Mesh<THREE.BufferGeometry, ActorMaterial>[] = [];
    body.root.traverse((node) => { if (node instanceof THREE.Mesh) meshes.push(node); });
    for (const mesh of meshes) {
      const { material, geometry } = mesh;
      material.stencilWrite = true;
      material.stencilRef = stencil;
      material.stencilZPass = THREE.ReplaceStencilOp;
      addHull(geometry);
      const hull = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
        uniforms: { uTime: shared.uTime, uSeed: material.own.uSeed, uWobble: material.own.uWobble, uReach: outlineReach, uOutline: outlineColor },
        vertexShader, fragmentShader, side: THREE.DoubleSide,
        stencilWrite: true, stencilWriteMask: 0, stencilRef: stencil, stencilFunc: THREE.NotEqualStencilFunc,
      }));
      hull.renderOrder = 1;
      mesh.add(hull);
      this.hulls.push(hull);
    }
  }

  set visible(visible: boolean) {
    for (const hull of this.hulls) hull.visible = visible;
  }

  dispose() {
    for (const hull of this.hulls) (hull.material as THREE.Material).dispose();
  }
}
