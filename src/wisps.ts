import * as THREE from 'three';
import { shared } from './shading.ts';

export interface Source { x: number; y: number; z: number; kind: 'spray' | 'smoke' }
const COUNT = { spray: 54, smoke: 7 };
const ROOM = 720;

export class Wisps {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;

  constructor(calm: boolean) {
    const geometry = new THREE.InstancedBufferGeometry();
    const quad = new THREE.PlaneGeometry(1, 1);
    geometry.index = quad.index;
    geometry.setAttribute('position', quad.attributes.position);
    geometry.setAttribute('from', new THREE.InstancedBufferAttribute(new Float32Array(ROOM * 4), 4));
    geometry.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(ROOM * 2), 2));
    geometry.instanceCount = 0;
    this.mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uTime: shared.uTime, uFocus: shared.uFocus, uRoll: shared.uRoll, uLit: shared.uLit, uNight: shared.uNight, uPace: { value: calm ? 0.35 : 1 } },
      vertexShader: `
attribute vec4 from; attribute vec2 seed;
uniform float uTime; uniform vec3 uFocus; uniform float uRoll; uniform vec3 uLit; uniform float uPace;
varying vec2 vAt; varying vec4 vColor;
void main() {
  vec3 p = from.xyz;
  float size;
  float time = uTime * uPace;
  vAt = position.xy * 2.0;
  if (from.w < 0.5) {
    float t = fract(time * 0.95 + seed.x);
    float angle = seed.y * 6.2832;
    float tier = step(0.45, fract(seed.y * 7.3));
    float out2 = mix(0.62, 0.95, fract(seed.y * 13.7));
    float reach = tier > 0.5 ? 0.62 + t * 0.62 * out2 : t * 0.52 * out2;
    p.x += cos(angle) * reach;
    p.z += sin(angle) * reach;
    p.y += tier > 0.5 ? 1.42 - t * t * 0.86 : 2.42 + 1.5 * t - 2.6 * t * t;
    size = mix(0.1, 0.055, t);
    vColor = vec4(vec3(0.86, 0.97, 1.0) * mix(uLit, vec3(1.0), 0.35), 0.85 * smoothstep(0.0, 0.08, t));
  } else {
    float t = fract(time * 0.11 + seed.x);
    p.y += t * 2.6;
    p.x += t * t * 1.5 + sin(time * 0.7 + seed.y * 9.0) * 0.12 * t;
    size = 0.32 + t * 0.85;
    vColor = vec4(vec3(1.0, 0.99, 0.98) * mix(uLit, vec3(1.0), 0.2), 0.55 * smoothstep(0.0, 0.1, t) * (1.0 - t));
  }
  float away = p.z - uFocus.z;
  p.y -= away * away * uRoll;
  vec4 view = viewMatrix * vec4(p, 1.0);
  view.xy += position.xy * size;
  gl_Position = projectionMatrix * view;
}`,
      fragmentShader: `
varying vec2 vAt; varying vec4 vColor;
void main() {
  float d = length(vAt);
  if (d > 1.0) discard;
  gl_FragColor = vec4(vColor.rgb, vColor.a * smoothstep(1.0, 0.72, d));
}`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    this.mesh.visible = false;
  }

  load(sources: Source[]) {
    const { geometry } = this.mesh;
    const { from, seed } = geometry.attributes;
    let count = 0;
    for (const { x, y, z, kind } of sources) for (let i = 0; i < COUNT[kind] && count < ROOM; i++) {
      from.setXYZW(count, x, y, z, kind === 'spray' ? 0 : 1);
      seed.setXY(count, i / COUNT[kind], (i * 0.618034 + x * 0.37) % 1);
      count++;
    }
    from.needsUpdate = seed.needsUpdate = true;
    geometry.instanceCount = count;
    this.mesh.visible = count > 0;
  }
}
