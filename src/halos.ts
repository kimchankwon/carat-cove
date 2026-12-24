import * as THREE from 'three';
import { rgb } from './math.ts';
import { shared } from './shading.ts';

export interface Halo { x: number; y: number; z: number; size: number; color: number }

export class Halos {
  readonly points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private room = 64;

  constructor() {
    this.points = new THREE.Points(this.space(this.room), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uFocus: shared.uFocus, uRoll: shared.uRoll, uNight: shared.uNight, uTime: shared.uTime, uSize: { value: 1 } },
      vertexShader: `
attribute vec3 tint; attribute float size;
uniform vec3 uFocus; uniform float uRoll; uniform float uNight; uniform float uTime; uniform float uSize;
varying vec3 vTint;
void main() {
  vec3 p = position;
  float away = p.z - uFocus.z;
  p.y -= away * away * uRoll;
  vec4 view = viewMatrix * vec4(p, 1.0);
  view.xyz *= 1.0 - 0.9 / max(-view.z, 1.0);
  vTint = tint * smoothstep(0.15, 0.9, uNight) * (0.94 + 0.06 * sin(uTime * 1.7 + position.x * 3.0 + position.z));
  gl_Position = uNight < 0.16 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * view;
  gl_PointSize = min(uSize * size * projectionMatrix[1][1] / -view.z, 420.0);
}`,
      fragmentShader: `
varying vec3 vTint;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  if (d > 1.0) discard;
  float soft = 1.0 - d;
  gl_FragColor = vec4(vTint * (soft * soft * 0.34 + pow(soft, 6.0) * 0.3), 1.0);
}`,
    }));
    this.points.frustumCulled = false;
    this.points.renderOrder = 6;
    this.points.visible = false;
  }

  private space(room: number) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(room * 3), 3));
    geometry.setAttribute('tint', new THREE.BufferAttribute(new Float32Array(room * 3), 3));
    geometry.setAttribute('size', new THREE.BufferAttribute(new Float32Array(room), 1));
    return geometry;
  }

  load(halos: Halo[]) {
    if (halos.length > this.room) {
      this.room = halos.length * 2;
      this.points.geometry.dispose();
      this.points.geometry = this.space(this.room);
    }
    const { position, tint, size } = this.points.geometry.attributes;
    halos.forEach((halo, i) => {
      position.setXYZ(i, halo.x, halo.y, halo.z);
      tint.setXYZ(i, ...rgb(halo.color));
      size.setX(i, halo.size);
    });
    position.needsUpdate = tint.needsUpdate = size.needsUpdate = true;
    this.points.geometry.setDrawRange(0, halos.length);
    this.points.visible = halos.length > 0;
  }

  scale(pixels: number) {
    this.points.material.uniforms.uSize.value = pixels / 2;
  }
}
