import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { REWARDS, type RewardId } from './data';
import { clamp, damp, pick, rand, rgb, TAU } from './math';
import { floorFragment } from './floors';
import { FAIR_COUNT, fairground, obstacle, warmStage } from './props';
import { ActorMaterial, lightingChunk, shared } from './shading';
import { forms, Sculpt } from './sculpt';
import { paintSky } from './sky';
import type { Fx } from './fx';
import { Shape } from './fx';
import { eraOf, type Era } from './eras';
import { cloudBank, landmark } from './landmarks';
import { LightStick } from './lightstick';

const crowdVertex = `
attribute vec4 aSeat; attribute vec3 aHue; attribute float aPart;
uniform float uTime; uniform float uBeat; uniform float uCheer; varying vec3 vHue; varying float vPart; varying float vDepth; varying float vLit; varying float vHeight; varying float vAcross;
void main(){
  vAcross = aSeat.x;
  vLit = smoothstep(0.0, 0.04, uCheer - fract(aSeat.w * 1.61));
  float wave = uTime * (uCheer > 0.99 ? 5.2 : 2.6);
  float lean = sin(wave + aSeat.x * 0.35) * mix(0.1, 0.42, vLit);
  vec3 p = position; float h = p.y;
  p.x += lean * h; p.y += abs(sin(wave + aSeat.w)) * 0.18 * vLit;
  vec4 view = viewMatrix * vec4(p + aSeat.xyz, 1.0);
  vHue = aHue; vPart = aPart; vHeight = h; vDepth = -view.z;
  gl_Position = projectionMatrix * view;
}`;
const crowdFragment = `
${lightingChunk}
uniform float uCheer; uniform vec3 uCheerColor;
varying vec3 vHue; varying float vPart; varying float vDepth; varying float vLit; varying float vHeight; varying float vAcross;
void main(){
  vec3 wave = mix(vec3(1.0, 0.72, 0.74), vec3(0.55, 0.68, 1.0), smoothstep(-0.35, 0.35, sin(vAcross * 0.24 - uTime * 3.4)));
  vec3 stone = mix(vHue, mix(wave, uCheerColor, 0.12), uCheer > 0.99 ? 0.9 : 0.0);
  vec3 lamp = mix(uFog * 1.12 + 0.05, mix(stone, vec3(1.0), smoothstep(0.78, 1.02, vHeight) * 0.5) * (0.95 + uBeat * 0.35), vLit);
  vec3 c = mix(mix(uFog * 0.8, vec3(0.86, 0.88, 1.0), 0.12 + vLit * 0.3 + vHeight * 0.25), lamp, vPart);
  gl_FragColor = vec4(mix(c, uFog, smoothstep(uFogRange.x + 6.0, uFogRange.y + 16.0, vDepth)), 1.0);
}`;

export interface Rock { x: number; z: number; r: number }

export interface Portal { x: number; z: number; reward: RewardId; root: THREE.Group; age: number }

export class World {
  halfX = 13;
  halfZ = 9;
  era: Era = eraOf(1);
  stage = 1;
  private sky: THREE.CanvasTexture | null = null;
  rocks: Rock[] = [];
  portals: Portal[] = [];
  sticks: LightStick[] = [];
  private cheerUniforms = { uCheer: { value: 1 }, uCheerColor: { value: new THREE.Vector3(1, 1, 1) } };
  private floor: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private set: THREE.Mesh | null = null;
  private crowd: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial> | null = null;
  private material = new ActorMaterial();
  private portalGeometry: THREE.BufferGeometry;
  private shadowMesh: THREE.InstancedMesh;
  private shadowCount = 0;
  private dummy = new THREE.Object3D();
  private moteTimer = 0;

  constructor(private scene: THREE.Scene, private fx: Fx) {
    const plane = new THREE.PlaneGeometry(150, 150).rotateX(-Math.PI / 2);
    this.floor = new THREE.Mesh(plane, new THREE.ShaderMaterial({
      uniforms: { ...shared, uBase: { value: new THREE.Vector3() }, uTile: { value: new THREE.Vector3() }, uAccent: { value: new THREE.Vector3() }, uEdge: { value: new THREE.Vector3() }, uSky: { value: new THREE.Vector3() }, uCloud: { value: new THREE.Vector3() }, uBlush: { value: new THREE.Vector3() }, uHalf: { value: new THREE.Vector2(13, 9) }, uMotif: { value: 0 } },
      vertexShader: `varying vec3 vWorld; varying float vDepth; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vec4 v = viewMatrix * w; vDepth = -v.z; gl_Position = projectionMatrix * v; }`,
      fragmentShader: floorFragment,
    }));
    scene.add(this.floor);
    this.portalGeometry = new Sculpt()
      .add(new THREE.TorusGeometry(1.15, 0.16, 10, 40), { color: 0xffffff, at: [0, 1.35, 0], glow: 0.55 })
      .add(forms.gem, { color: 0xffffff, at: [0, 2.72, 0], scale: [0.24, 0.36, 0.24], glow: 1 })
      .add(forms.crystal, { color: 0xe0d0ff, topColor: 0xffffff, at: [-1.2, 0, 0], scale: 0.34, turn: [0, 0, 0.2] })
      .add(forms.crystal, { color: 0xe0d0ff, topColor: 0xffffff, at: [1.2, 0, 0], scale: 0.34, turn: [0, 0, -0.2] })
      .add(forms.taper, { color: 0xb8a8e0, topColor: 0xffffff, at: [0, 0.08, 0], scale: [1.4, 0.16, 0.7] })
      .build();
    this.shadowMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.0); }`,
      fragmentShader: `varying vec2 vUv; void main(){ float a = smoothstep(1.0, 0.3, length(vUv)) * 0.36; if (a < 0.01) discard; gl_FragColor = vec4(0.1, 0.05, 0.24, a); }`,
    }), 220);
    this.shadowMesh.frustumCulled = false;
    this.shadowMesh.renderOrder = 1;
    scene.add(this.shadowMesh);
  }

  shadow(x: number, z: number, radius: number, lift = 0) {
    if (this.shadowCount >= 220) return;
    const size = radius * Math.max(0.35, 1 - lift * 0.14);
    this.dummy.position.set(x, 0.03, z);
    this.dummy.scale.set(size, 1, size * 0.8);
    this.dummy.updateMatrix();
    this.shadowMesh.setMatrixAt(this.shadowCount++, this.dummy.matrix);
  }

  private setLook(stage: number) {
    this.stage = stage;
    const era = (this.era = eraOf(stage));
    const uniforms = this.floor.material.uniforms;
    for (const [name, color] of [['uBase', era.base], ['uTile', era.tile], ['uAccent', era.accent], ['uEdge', era.edge], ['uSky', era.sky], ['uCloud', era.cloud], ['uBlush', era.blush]] as const) uniforms[name].value.set(...rgb(color));
    uniforms.uMotif.value = stage - 1;
    const [r, g, b] = rgb(era.haze);
    const [sr, sg, sb] = rgb(era.sky);
    shared.uFog.value.set(r, g, b);
    shared.uShade.value.set(0.5 + sr * 0.14, 0.48 + sg * 0.14, 0.62 + sb * 0.16);
    shared.uLit.value.set(1.03, 1.01, 1.02);
    shared.uRim.value.set(...rgb(era.edge)).multiplyScalar(0.8);
    this.sky = paintSky(era, this.sky);
    this.scene.background = this.sky;
  }

  build(boss: boolean, stage = 1, lights = 0, open = false) {
    this.setLook(stage);
    this.closePortals();
    this.sticks.forEach((stick) => stick.dispose());
    this.sticks = [];
    this.halfX = boss ? 15 : pick([11.5, 13, 14.5]);
    this.halfZ = boss ? 10.5 : pick([8, 9, 10]);
    if (open) { this.halfX = 13; this.halfZ = 5.5; }
    this.floor.material.uniforms.uHalf.value.set(this.halfX, this.halfZ);
    this.rocks = [];
    const parts: THREE.BufferGeometry[] = [];
    const place = (geometry: THREE.BufferGeometry, x: number, z: number, scale: number, turn: number) => {
      const copy = geometry.clone();
      this.dummy.position.set(x, 0, z);
      this.dummy.rotation.set(0, turn, 0);
      this.dummy.scale.setScalar(scale);
      this.dummy.updateMatrix();
      copy.applyMatrix4(this.dummy.matrix);
      parts.push(copy);
    };
    warmStage(stage);
    const wanted = open ? 0 : boss ? 0 : 2 + ((Math.random() * 4) | 0);
    for (let tries = 0; this.rocks.length < wanted && tries < 80; tries++) {
      const x = rand(-this.halfX + 3, this.halfX - 3);
      const z = rand(-this.halfZ + 2.6, this.halfZ - 2.6);
      const scale = rand(0.85, 1.2);
      if (Math.hypot(x, z - this.halfZ * 0.55) < 3.4 || this.rocks.some((rock) => Math.hypot(rock.x - x, rock.z - z) < 4.6)) continue;
      this.rocks.push({ x, z, r: scale });
      place(obstacle(stage), x, z, scale, rand(-0.4, 0.4));
    }
    for (let tries = 0; this.sticks.length < lights && tries < 200; tries++) {
      const side = lights > 1 ? (this.sticks.length ? 1 : -1) : pick([-1, 1]);
      const x = side * rand(3.6, this.halfX - 2.6);
      const z = rand(-this.halfZ + 4.8, this.halfZ - 3);
      if (this.rocks.some((rock) => Math.hypot(rock.x - x, rock.z - z) < rock.r + 2)) continue;
      const stick = new LightStick(x, z, stage);
      this.sticks.push(stick);
      this.scene.add(stick.root);
      this.rocks.push({ x, z, r: 0.42 });
    }
    for (const side of [-1, 1]) {
      place(landmark(stage), side * this.halfX * 0.58, -this.halfZ - 2.7, 1.05, -side * 0.2);
      place(landmark(stage), side * (this.halfX + 3.4), 1.2, 0.95, -side * 0.45);
    }
    const around = 30;
    let prop = (Math.random() * FAIR_COUNT) | 0;
    for (let i = 0; i < around; i++) {
      const angle = (i / around) * TAU + rand(-0.07, 0.07);
      const front = Math.sin(angle) > 0.25;
      const x = Math.cos(angle) * (this.halfX + rand(4, 7.5));
      const z = Math.sin(angle) * (this.halfZ + rand(4, 7));
      if (front && Math.abs(x) < this.halfX - 1) continue;
      if (Math.abs(Math.abs(x) - this.halfX * 0.58) < 3.4 && z < 0 || Math.abs(z - 1.2) < 3 && Math.abs(x) < this.halfX + 6.4) continue;
      if (i % 3) { place(cloudBank(), x, z, rand(0.9, 1.6), rand(-0.4, 0.4)); continue; }
      place(fairground(prop++ % FAIR_COUNT), x, z, rand(1, 1.25), rand(-0.4, 0.4));
    }
    this.set?.geometry.dispose();
    this.set?.removeFromParent();
    this.set = new THREE.Mesh(mergeGeometries(parts)!, this.material);
    this.set.frustumCulled = false;
    this.scene.add(this.set);
    parts.forEach((part) => part.dispose());
    this.buildCrowd(this.era.crowd, 900);
  }

  private buildCrowd(colors: number[], count: number) {
    if (this.crowd) {
      this.crowd.geometry.dispose();
      this.crowd.material.dispose();
      this.crowd.removeFromParent();
    }
    const stem = new THREE.CylinderGeometry(0.1, 0.07, 0.3, 6, 1, true).translate(0, 0.4, 0).toNonIndexed();
    const cup = new THREE.CylinderGeometry(0.17, 0.06, 0.12, 6, 1, true).translate(0, 0.62, 0).toNonIndexed();
    const lamp = new THREE.IcosahedronGeometry(0.19, 0).translate(0, 0.82, 0);
    const model = mergeGeometries([stem, cup, lamp])!;
    const lampFrom = stem.attributes.position.count + cup.attributes.position.count;
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setAttribute('position', model.attributes.position);
    geometry.setAttribute('aPart', new THREE.BufferAttribute(Float32Array.from({ length: model.attributes.position.count }, (_, i) => (i < lampFrom ? 0 : 1)), 1));
    const seats = new Float32Array(count * 4);
    const hues = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      let x = 0;
      let z = 0;
      do {
        x = rand(-this.halfX - 13, this.halfX + 13);
        z = rand(-this.halfZ - 13, this.halfZ + 6);
      } while (Math.abs(x) < this.halfX + 1.3 && Math.abs(z) < this.halfZ + 1.3);
      seats.set([x, 0, z, rand(0, TAU)], i * 4);
      hues.set(rgb(pick(colors)), i * 3);
    }
    geometry.setAttribute('aSeat', new THREE.InstancedBufferAttribute(seats, 4));
    geometry.setAttribute('aHue', new THREE.InstancedBufferAttribute(hues, 3));
    geometry.instanceCount = count;
    this.crowd = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ uniforms: { ...shared, ...this.cheerUniforms }, vertexShader: crowdVertex, fragmentShader: crowdFragment }));
    this.crowd.frustumCulled = false;
    this.scene.add(this.crowd);
  }

  cheer(amount: number, color: number, dt: number) {
    const { uCheer, uCheerColor } = this.cheerUniforms;
    uCheer.value = amount >= 1 ? 1 : damp(uCheer.value, amount * 0.96, 6, dt);
    uCheerColor.value.set(...rgb(color));
  }

  confine(body: { x: number; z: number }, radius: number) {
    const limitX = this.halfX - radius - 0.15;
    const limitZ = this.halfZ - radius - 0.15;
    let hit = false;
    if (Math.abs(body.x) > limitX) { body.x = clamp(body.x, -limitX, limitX); hit = true; }
    if (Math.abs(body.z) > limitZ) { body.z = clamp(body.z, -limitZ, limitZ); hit = true; }
    const cornerX = Math.abs(body.x) - (this.halfX - 3);
    const cornerZ = Math.abs(body.z) - (this.halfZ - 3);
    if (cornerX > 0 && cornerZ > 0) {
      const reach = Math.hypot(cornerX, cornerZ);
      const limit = 3 - radius - 0.15;
      if (reach > limit) {
        body.x = Math.sign(body.x) * (this.halfX - 3 + (cornerX / reach) * limit);
        body.z = Math.sign(body.z) * (this.halfZ - 3 + (cornerZ / reach) * limit);
        hit = true;
      }
    }
    for (const rock of this.rocks) {
      const dx = body.x - rock.x;
      const dz = body.z - rock.z;
      const distance = Math.hypot(dx, dz) || 0.001;
      const gap = rock.r + radius;
      if (distance < gap) {
        body.x = rock.x + (dx / distance) * gap;
        body.z = rock.z + (dz / distance) * gap;
        hit = true;
      }
    }
    return hit;
  }

  blocked(x: number, z: number) {
    if (Math.abs(x) > this.halfX || Math.abs(z) > this.halfZ) return true;
    return this.rocks.some((rock) => Math.hypot(rock.x - x, rock.z - z) < rock.r * 0.85);
  }

  openPortals(rewards: RewardId[]) {
    rewards.forEach((reward, index) => {
      const material = new ActorMaterial();
      const root = new THREE.Group();
      const mesh = new THREE.Mesh(this.portalGeometry, material);
      root.add(mesh);
      const x = (index - (rewards.length - 1) / 2) * 5.2;
      const z = -this.halfZ + 2.8;
      root.position.set(x, 0, z);
      root.scale.setScalar(0.01);
      this.scene.add(root);
      material.own.uStatus.value.set(...rgb(REWARDS[reward].color)).multiplyScalar(0.55);
      this.portals.push({ x, z, reward, root, age: 0 });
      this.fx.shockwave(x, z, 3, REWARDS[reward].color, 0.6);
    });
    this.rocks = this.rocks.filter((rock) => rock.z > -this.halfZ + 5.5 || rewards.every((_, i) => Math.abs(rock.x - (i - (rewards.length - 1) / 2) * 5.2) > 2.4));
  }

  closePortals() {
    for (const portal of this.portals) {
      portal.root.removeFromParent();
      ((portal.root.children[0] as THREE.Mesh).material as THREE.Material).dispose();
    }
    this.portals = [];
  }

  private coverSky() {
    if (!this.sky) return;
    const ratio = window.innerWidth / window.innerHeight / (16 / 9);
    this.sky.repeat.set(Math.min(1, ratio), Math.min(1, 1 / ratio));
    this.sky.offset.set((1 - this.sky.repeat.x) / 2, 1 - this.sky.repeat.y);
  }

  update(dt: number, time: number) {
    this.coverSky();
    for (const portal of this.portals) {
      portal.age += dt;
      const grow = Math.min(1, portal.age * 2.6);
      portal.root.scale.setScalar(grow * (1 + Math.sin(portal.age * 14) * 0.12 * Math.exp(-portal.age * 5)));
      const { color } = REWARDS[portal.reward];
      this.fx.glow(portal.x, 1.35, portal.z, 2.7 * grow, color, 0.62, Shape.soft);
      this.fx.glow(portal.x, 1.35, portal.z + 0.1, 1.9 * grow, color, 0.5, Shape.ring, 0, 1);
      this.fx.glow(portal.x, 1.35, portal.z + 0.1, 1.5 * grow, 0xffffff, 0.35, Shape.star, time * 0.8);
      this.fx.holdLight(portal.x, 1, portal.z + 0.8, 4.2, color, 0.55 * grow);
      if (Math.random() < dt * 16) this.fx.burst({ x: portal.x, y: 0.3, z: portal.z, count: 1, color, speed: 0.6, up: 2, size: 0.18, life: 1.1, shape: Shape.gem, jitter: 1 });
    }
    this.moteTimer -= dt;
    if (this.moteTimer <= 0) {
      this.moteTimer = 0.09;
      const { motes, mote, falls } = this.era;
      this.fx.burst({ x: rand(-this.halfX - 4, this.halfX + 4), y: falls ? rand(4, 7) : rand(0.2, 2), z: rand(-this.halfZ - 4, this.halfZ + 3), count: 1, color: pick(motes), speed: 0.7, up: falls ? -0.8 : 0.5, size: 0.24, life: 5, drag: 0, shape: Shape[mote], alpha: 0.8 });
    }
    this.shadowMesh.count = this.shadowCount;
    this.shadowMesh.instanceMatrix.needsUpdate = true;
    this.shadowCount = 0;
  }
}
