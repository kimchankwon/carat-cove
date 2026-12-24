import * as THREE from 'three';
import type { Season, Weather } from './clock.ts';
import { shared } from './shading.ts';

export type AirKind = 'none' | 'rain' | 'snow' | 'petals' | 'leaves' | 'fireflies';
const KINDS: AirKind[] = ['none', 'rain', 'snow', 'petals', 'leaves', 'fireflies'];
const COUNT = 360;

export const airFor = (season: Season, weather: Weather, night: boolean): AirKind => {
  if (weather !== 'clear') return weather;
  if (night) return season === 'summer' || season === 'spring' ? 'fireflies' : 'none';
  return season === 'spring' ? 'petals' : season === 'autumn' ? 'leaves' : 'none';
};

export class Air {
  readonly points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;

  constructor() {
    const seeds = new Float32Array(COUNT * 3).map(() => Math.random());
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(seeds, 3));
    this.points = new THREE.Points(geometry, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uTime: shared.uTime, uFocus: shared.uFocus, uKind: { value: 0 }, uSize: { value: 1 } },
      vertexShader: `
uniform float uTime; uniform vec3 uFocus; uniform float uKind; uniform float uSize; varying float vSeed; varying float vGlow;
void main() {
  vSeed = position.x;
  float fall = uKind < 1.5 ? 15.0 : uKind < 2.5 ? 1.5 : uKind < 4.5 ? 1.0 : 0.0;
  vec3 span = vec3(44.0, 13.0, 34.0);
  vec3 p = position * span;
  p.y = mod(p.y - uTime * fall * (0.8 + vSeed * 0.4), span.y);
  if (uKind > 1.5) p.x += sin(uTime * (0.6 + vSeed) + vSeed * 40.0) * 1.2 + (uKind < 4.5 ? uTime * 0.7 : 0.0);
  if (uKind > 4.5) p.y = 0.5 + position.y * 2.4 + sin(uTime * 0.8 + vSeed * 30.0) * 0.3;
  p.x = mod(p.x - uFocus.x, span.x) - span.x * 0.5 + uFocus.x;
  p.z = mod(p.z - uFocus.z, span.z) - span.z * 0.72 + uFocus.z;
  vGlow = 0.5 + 0.5 * sin(uTime * 2.0 + vSeed * 90.0);
  vec4 view = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * view;
  gl_PointSize = uSize * (uKind < 1.5 ? 15.0 : 7.0) * (0.7 + position.z * 0.6) * 24.0 / -view.z;
  if (uKind > 4.5 && vSeed > 0.2) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`,
      fragmentShader: `
uniform float uKind; varying float vSeed; varying float vGlow;
void main() {
  vec2 p = gl_PointCoord - 0.5;
  if (uKind < 1.5) { if (abs(p.x) > 0.035) discard; gl_FragColor = vec4(0.85, 0.93, 1.0, 0.5 * (0.5 - abs(p.y))); return; }
  if (uKind > 4.5) { float d = length(p); if (d > 0.5) discard; gl_FragColor = vec4(0.93, 1.0, 0.5, (smoothstep(0.5, 0.0, d) * 0.6 + smoothstep(0.16, 0.1, d)) * vGlow); return; }
  if (uKind > 2.5) p = mat2(0.8, 0.6, -0.6, 0.8) * p * vec2(1.0, 1.9);
  if (length(p) > 0.42) discard;
  vec3 color = uKind < 2.5 ? vec3(1.0) : uKind < 3.5 ? mix(vec3(1.0, 0.72, 0.8), vec3(1.0, 0.88, 0.92), vSeed) : mix(vec3(0.92, 0.48, 0.24), vec3(1.0, 0.8, 0.35), vSeed);
  gl_FragColor = vec4(color, 0.9);
}`,
    }));
    this.points.frustumCulled = false;
    this.points.visible = false;
  }

  set(kind: AirKind, pixelRatio: number) {
    this.points.visible = kind !== 'none';
    this.points.material.uniforms.uKind.value = KINDS.indexOf(kind);
    this.points.material.uniforms.uSize.value = pixelRatio;
  }
}
