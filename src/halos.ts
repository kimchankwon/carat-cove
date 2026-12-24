import * as THREE from 'three';
import { rgb } from './math.ts';
import { shared } from './shading.ts';

export interface Halo { x: number; y: number; z: number; size: number; color: number }

export class Halos {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private room = 64;

  constructor() {
    this.mesh = new THREE.Mesh(this.space(this.room), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uFocus: shared.uFocus, uRoll: shared.uRoll, uNight: shared.uNight, uTime: shared.uTime },
      vertexShader: `
attribute vec4 place; attribute vec3 tint;
uniform vec3 uFocus; uniform float uRoll; uniform float uNight; uniform float uTime;
varying vec3 vTint; varying vec2 vAt;
void main() {
  vec3 p = place.xyz;
  float away = p.z - uFocus.z;
  p.y -= away * away * uRoll;
  vec4 view = viewMatrix * vec4(p, 1.0);
  view.xyz *= 1.0 - 0.9 / max(-view.z, 1.0);
  view.xy += position.xy * place.w;
  vAt = position.xy * 2.0;
  vTint = tint * smoothstep(0.15, 0.9, uNight) * (0.94 + 0.06 * sin(uTime * 1.7 + place.x * 3.0 + place.z));
  gl_Position = uNight < 0.16 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * view;
}`,
      fragmentShader: `
varying vec3 vTint; varying vec2 vAt;
void main() {
  float soft = max(0.0, 1.0 - length(vAt));
  gl_FragColor = vec4(vTint * (soft * soft * 0.5 + pow(soft, 6.0) * 0.25), 1.0);
}`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    this.mesh.visible = false;
  }

  private space(room: number) {
    const geometry = new THREE.InstancedBufferGeometry();
    const quad = new THREE.PlaneGeometry(1, 1);
    geometry.index = quad.index;
    geometry.setAttribute('position', quad.attributes.position);
    geometry.setAttribute('place', new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4));
    geometry.setAttribute('tint', new THREE.InstancedBufferAttribute(new Float32Array(room * 3), 3));
    return geometry;
  }

  load(halos: Halo[]) {
    if (halos.length > this.room) {
      this.room = halos.length * 2;
      this.mesh.geometry.dispose();
      this.mesh.geometry = this.space(this.room);
    }
    const { geometry } = this.mesh;
    const { place, tint } = geometry.attributes;
    halos.forEach((halo, i) => {
      place.setXYZW(i, halo.x, halo.y, halo.z, halo.size);
      tint.setXYZ(i, ...rgb(halo.color));
    });
    place.needsUpdate = tint.needsUpdate = true;
    geometry.instanceCount = halos.length;
    this.mesh.visible = halos.length > 0;
  }
}
