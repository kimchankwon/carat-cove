import * as THREE from 'three';
import { shared } from './shading.ts';

const BURSTS = 6;
const SPARKS = 90;

export class Fireworks {
  readonly points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;

  constructor() {
    const seeds = new Float32Array(BURSTS * SPARKS * 3);
    for (let i = 0; i < BURSTS * SPARKS; i++) seeds.set([Math.floor(i / SPARKS), Math.random(), Math.random()], i * 3);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(seeds, 3));
    this.points = new THREE.Points(geometry, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: shared.uTime, uFocus: shared.uFocus, uSize: { value: 1 }, uPace: { value: 2.9 } },
      vertexShader: `
uniform float uTime; uniform vec3 uFocus; uniform float uSize; uniform float uPace; varying vec3 vColor; varying float vFade;
float hash(float n) { return fract(sin(n * 91.7) * 4375.5); }
void main() {
  float clock = uTime / uPace + position.x * 0.37;
  float round = floor(clock) * 7.0 + position.x;
  float t = fract(clock);
  float rise = min(t / 0.24, 1.0);
  float bloom = max(0.0, (t - 0.24) / 0.76);
  float angle = position.y * 6.2832;
  float up = position.z * 2.0 - 1.0;
  vec3 way = vec3(cos(angle) * sqrt(1.0 - up * up), up, sin(angle) * 0.4);
  vec3 p = vec3((hash(round) - 0.5) * 19.0, mix(0.0, 3.4 + hash(round + 3.0) * 2.2, 1.0 - (1.0 - rise) * (1.0 - rise)), -5.5 + hash(round + 5.0) * 3.0);
  p += way * (1.0 - exp(-bloom * 4.0)) * (2.0 + hash(round + 9.0) * 1.1);
  p.y -= bloom * bloom * 1.8;
  p.x += uFocus.x; p.z += uFocus.z;
  float hue = hash(round + 11.0);
  vColor = hue < 0.34 ? vec3(1.0, 0.36, 0.56) : hue < 0.67 ? vec3(0.38, 0.58, 1.0) : vec3(1.0, 0.7, 0.24);
  vColor = mix(vColor, vec3(1.0), 0.12 * position.y) * 1.25;
  vFade = t < 0.24 ? 0.5 * step(position.y, 0.05) : 1.0 - bloom * bloom;
  vec4 view = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * view;
  gl_PointSize = uSize * (bloom > 0.0 ? 19.0 - bloom * 9.0 : 13.0) * 24.0 / -view.z;
}`,
      fragmentShader: `
varying vec3 vColor; varying float vFade;
void main() {
  float d = length(gl_PointCoord - 0.5);
  if (d > 0.5) discard;
  gl_FragColor = vec4(vColor * smoothstep(0.5, 0.05, d) * vFade, 1.0);
}`,
    }));
    this.points.frustumCulled = false;
    this.points.visible = false;
  }

  set(on: boolean, pixelRatio: number, calm: boolean) {
    this.points.material.uniforms.uPace.value = calm ? 9 : 2.9;
    this.points.visible = on;
    this.points.material.uniforms.uSize.value = pixelRatio;
  }
}
