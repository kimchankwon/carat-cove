import * as THREE from 'three';
import { upload } from './gpu';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { DUNGEON_IDS, DUNGEONS, FLINGS, gateColor, gateShape, PAD_REACH, PODIUM_REACH, PODIUMS, propShape, RAILS, SYNC_SPOTS, UNIT_REACH, UNIT_SPOTS, wallShape, type DungeonId, type GateId } from './dungeons';
import { clamp, damp, pick, rand, rgb, TAU } from './math';
import { floorFragment } from './floors';
import { FAIR_COUNT, fairground, obstacle, warmStage } from './props';
import { ActorMaterial, lightingChunk, shared } from './shading';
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
  c *= mix(vec3(1.0), vec3(0.3, 0.28, 0.5) + vPart * vLit * 0.6, uGloom);
  gl_FragColor = vec4(mix(c, uFog, smoothstep(uFogRange.x + 6.0, uFogRange.y + 16.0, vDepth)), 1.0);
}`;

export interface Rock { x: number; z: number; r: number }

export interface Portal { x: number; z: number; gate: GateId; root: THREE.Group; age: number; remix: boolean }

export const GATE_GAP = 5.8;
const portalVertex = `varying vec2 vUv; void main(){ vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const portalFragment = `
uniform float uTime; uniform vec3 uGlow; uniform vec3 uDeep; uniform float uPeak; varying vec2 vUv;
void main(){
  if (uPeak > 0.5 && abs(vUv.x) > (1.0 - vUv.y) * 0.5) discard;
  vec2 p = vUv * vec2(0.82, 1.0); float r = length(p); float a = atan(p.y, p.x);
  float depth = 0.55 / (r + 0.12); float ring = 0.5 + 0.5 * sin(depth * 7.0 + uTime * 4.2 + sin(a * 3.0 + depth) * 0.9);
  float ray = 0.5 + 0.5 * sin(a * 8.0 + depth * 2.0 - uTime * 0.8);
  vec3 c = mix(uDeep * 0.5, uGlow, ring * 0.5 * smoothstep(0.0, 0.7, r) + ray * 0.16);
  c += uGlow * exp(-r * 4.5) * 1.3 + vec3(0.5) * exp(-r * 9.0);
  gl_FragColor = vec4(c, 1.0);
}`;

const PAINTS = ['base', 'tile', 'accent', 'edge', 'sky', 'haze', 'cloud', 'blush'] as const;
type Paint = Record<(typeof PAINTS)[number], number>;
const blend = (from: Paint, to: Paint) => Object.fromEntries(PAINTS.map((name) => {
  const a = rgb(from[name]);
  const b = rgb(to[name]);
  const [red, green, blue] = a.map((value, i) => Math.round((value * 0.22 + b[i] * 0.78) * 255));
  return [name, (red << 16) | (green << 8) | blue];
})) as Paint;

export class World {
  halfX = 13;
  halfZ = 9;
  icy = false;
  dungeon: DungeonId | null = null;
  era: Era = eraOf(1);
  stage = 1;
  private sky: THREE.CanvasTexture | null = null;
  rocks: Rock[] = [];
  portals: Portal[] = [];
  private leaving: Portal[] = [];
  sticks: LightStick[] = [];
  private cheerUniforms = { uCheer: { value: 1 }, uCheerColor: { value: new THREE.Vector3(1, 1, 1) } };
  private crowdPaint = new THREE.ShaderMaterial({ uniforms: { ...shared, ...this.cheerUniforms }, vertexShader: crowdVertex, fragmentShader: crowdFragment });
  private floor: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private set: THREE.Mesh | null = null;
  private crowd: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial> | null = null;
  private material = new ActorMaterial();
  private veil = new THREE.PlaneGeometry(2.5, 2.95).translate(0, 1.5, -0.12);
  private flap = new THREE.PlaneGeometry(3.9, 3.3).translate(0, 1.65, -0.12);
  private shadowMesh: THREE.InstancedMesh;
  private shadowCount = 0;
  private dummy = new THREE.Object3D();
  private moteTimer = 0;

  constructor(private scene: THREE.Scene, private fx: Fx) {
    const plane = new THREE.PlaneGeometry(150, 150).rotateX(-Math.PI / 2);
    this.floor = new THREE.Mesh(plane, new THREE.ShaderMaterial({
      uniforms: { ...shared, uBase: { value: new THREE.Vector3() }, uTile: { value: new THREE.Vector3() }, uAccent: { value: new THREE.Vector3() }, uEdge: { value: new THREE.Vector3() }, uSky: { value: new THREE.Vector3() }, uCloud: { value: new THREE.Vector3() }, uBlush: { value: new THREE.Vector3() }, uHalf: { value: new THREE.Vector2(13, 9) }, uMotif: { value: 0 }, uDungeon: { value: -1 }, uPulse: { value: new THREE.Vector4() } },
      vertexShader: `varying vec3 vWorld; varying float vDepth; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vec4 v = viewMatrix * w; vDepth = -v.z; gl_Position = projectionMatrix * v; }`,
      fragmentShader: floorFragment,
    }));
    scene.add(this.floor);
    this.shadowMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.0); }`,
      fragmentShader: `varying vec2 vUv; void main(){ float a = smoothstep(1.0, 0.4, length(vUv)) * 0.46; if (a < 0.01) discard; gl_FragColor = vec4(0.1, 0.05, 0.24, a); }`,
    }), 220);
    this.shadowMesh.frustumCulled = false;
    this.shadowMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.shadowMesh.renderOrder = 1;
    scene.add(this.shadowMesh);
  }

  restart() { this.shadowCount = 0; }

  shadow(x: number, z: number, radius: number, lift = 0) {
    if (this.shadowCount >= 220) return;
    const size = radius * Math.max(0.35, 1 - lift * 0.14);
    this.dummy.position.set(x + size * 0.12, 0.03, z);
    this.dummy.scale.set(size, 1, size * 0.8);
    this.dummy.updateMatrix();
    this.shadowMesh.setMatrixAt(this.shadowCount++, this.dummy.matrix);
  }

  private setLook(stage: number) {
    this.stage = stage;
    const album = eraOf(stage);
    const place = this.dungeon && DUNGEONS[this.dungeon];
    const era = (this.era = place ? { ...album, ...blend(album, place) } : album);
    const uniforms = this.floor.material.uniforms;
    for (const [name, color] of [['uBase', era.base], ['uTile', era.tile], ['uAccent', era.accent], ['uEdge', era.edge], ['uSky', era.sky], ['uCloud', era.cloud], ['uBlush', era.blush]] as const) uniforms[name].value.set(...rgb(color));
    uniforms.uMotif.value = stage - 1;
    uniforms.uDungeon.value = this.dungeon ? DUNGEON_IDS.indexOf(this.dungeon) : -1;
    shared.uGloom.value = place ? place.gloom : 0;
    const [r, g, b] = rgb(era.haze);
    const [sr, sg, sb] = rgb(era.sky);
    shared.uFog.value.set(r, g, b);
    shared.uTone.value.set(sr, sg, sb);
    shared.uShade.value.set(0.5 + sr * 0.14, 0.48 + sg * 0.14, 0.62 + sb * 0.16);
    shared.uLit.value.set(1.03, 1.01, 1.02);
    shared.uRim.value.set(...rgb(era.edge)).multiplyScalar(0.8);
    this.sky = paintSky(era, this.sky);
    this.scene.background = this.sky;
  }

  pulse(x: number, y = 0, z = 0, w = 0) { this.floor.material.uniforms.uPulse.value.set(x, y, z, w); }

  free(x: number, z: number, radius: number) {
    if (this.dungeon === 'mine' && RAILS.some((rail) => Math.abs(z - rail * this.halfZ) < 1.1 + radius)) return false;
    if (this.dungeon === 'camp' && Math.hypot(x, z + 0.6) < 3 + radius) return false;
    if (this.dungeon === 'bunker' && Math.abs(Math.abs(x) - this.halfX * 0.52) < 1.4 + radius && [-0.5, 0.32].some((row) => Math.abs(z - row * this.halfZ) < 1.4 + radius)) return false;
    const near = (spots: { x: number; z: number }[], reach: number) => spots.some((spot) => Math.hypot(spot.x - x, spot.z - z) < reach + radius);
    if (this.dungeon === 'units' && near(UNIT_SPOTS, UNIT_REACH - 0.6)) return false;
    if (this.dungeon === 'sync' && near(SYNC_SPOTS, 1.2)) return false;
    if (this.dungeon === 'debate' && near(PODIUMS, PODIUM_REACH)) return false;
    if (this.dungeon === 'encore' && near([{ x: 0, z: 0 }], PAD_REACH)) return false;
    if (this.dungeon === 'rink' && near(FLINGS, 1.2)) return false;
    return this.rocks.every((rock) => Math.hypot(rock.x - x, rock.z - z) >= rock.r + radius);
  }

  build(boss: boolean, stage = 1, lights = 0, open = false, dungeon: DungeonId | null = null) {
    this.dungeon = dungeon;
    this.icy = dungeon === 'rink';
    this.setLook(stage);
    this.closePortals();
    this.sticks.forEach((stick) => stick.dispose());
    this.sticks = [];
    this.halfX = boss ? 15 : pick([11.5, 13, 14.5]);
    this.halfZ = boss ? 10.5 : pick([8, 9, 10]);
    if (dungeon) [this.halfX, this.halfZ] = DUNGEONS[dungeon].room;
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
    const wanted = open || boss ? 0 : dungeon ? DUNGEONS[dungeon].rocks : 2 + ((Math.random() * 4) | 0);
    for (let tries = 0; this.rocks.length < wanted && tries < 80; tries++) {
      const x = rand(-this.halfX + 3, this.halfX - 3);
      const z = rand(-this.halfZ + 4.8, this.halfZ - 2.4);
      const scale = rand(0.85, 1.2);
      if (Math.hypot(x, z - this.halfZ * 0.55) < 3.4 || !this.free(x, z, scale) || this.rocks.some((rock) => Math.hypot(rock.x - x, rock.z - z) < 4.6)) continue;
      this.rocks.push({ x, z, r: scale });
      place(dungeon ? propShape(dungeon) : obstacle(stage), x, z, scale, rand(-0.4, 0.4));
    }
    for (let tries = 0; this.sticks.length < lights && tries < 200; tries++) {
      const side = lights > 1 ? (this.sticks.length ? 1 : -1) : pick([-1, 1]);
      const x = side * rand(3.6, this.halfX - 2.6);
      const z = rand(-this.halfZ + 4.8, this.halfZ - 3);
      if (!this.free(x, z, dungeon === 'mine' || dungeon === 'units' || dungeon === 'debate' ? 0.6 : 2)) continue;
      const stick = new LightStick(x, z, stage);
      this.sticks.push(stick);
      this.scene.add(stick.root);
      this.rocks.push({ x, z, r: 0.42 });
    }
    for (const side of [-1, 1]) {
      place(landmark(stage), side * this.halfX * 0.58, -this.halfZ - 2.7, 1.05, -side * 0.2);
      place(dungeon ? wallShape(dungeon) : landmark(stage), side * (this.halfX + (dungeon ? 2.6 : 3.4)), 1.2, dungeon ? 1.2 : 0.95, -side * 0.45);
      if (!dungeon) continue;
      place(wallShape(dungeon), side * (this.halfX + 2.2), -this.halfZ * 0.55, 1.1, -side * 0.6);
      place(wallShape(dungeon), side * this.halfX * 0.2, -this.halfZ - 2.2, 1.15, 0);
      place(wallShape(dungeon), side * (this.halfX * 0.92), -this.halfZ - 1.7, 1.15, -side * 0.35);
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
      place(dungeon ? (i % 2 ? wallShape(dungeon) : propShape(dungeon)) : fairground(prop++ % FAIR_COUNT), x, z, rand(1, 1.25), rand(-0.4, 0.4));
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
    this.crowd = new THREE.Mesh(geometry, this.crowdPaint);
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

  makeGate(gate: GateId) {
    const root = new THREE.Group();
    const color = rgb(gateColor(gate));
    const deep = rgb(gate === 'boss' ? 0x3a1030 : DUNGEONS[gate].sky);
    root.add(new THREE.Mesh(gateShape(gate), new ActorMaterial()), new THREE.Mesh(gate === 'camp' ? this.flap : this.veil, new THREE.ShaderMaterial({
      uniforms: { uTime: shared.uTime, uGlow: { value: new THREE.Vector3(...color) }, uDeep: { value: new THREE.Vector3(...deep) }, uPeak: { value: gate === 'camp' ? 1 : 0 } }, vertexShader: portalVertex, fragmentShader: portalFragment,
    })));
    return root;
  }

  openPortals(gates: GateId[], remixes = new Set<GateId>()) {
    gates.forEach((gate, index) => {
      const root = this.makeGate(gate);
      const x = (index - (gates.length - 1) / 2) * GATE_GAP;
      const z = -this.halfZ + 3.4;
      root.position.set(x, 0, z);
      root.rotation.y = -x * 0.045;
      root.scale.setScalar(0.01);
      this.scene.add(root);
      this.portals.push({ x, z, gate, root, age: -index * 0.16, remix: remixes.has(gate) });
    });
    this.rocks = this.rocks.filter((rock) => rock.z > -this.halfZ + 6.7 || this.portals.every((portal) => Math.abs(rock.x - portal.x) > 2.4));
  }

  shutPortals() {
    this.leaving.push(...this.portals.map((portal) => { portal.age = 0; return portal; }));
    this.portals = [];
  }

  closePortals() {
    this.portals.forEach((portal) => this.scrap(portal));
    this.leaving.forEach((portal) => this.scrap(portal));
    this.portals = [];
    this.leaving = [];
  }

  private scrap(portal: Portal) {
    portal.root.removeFromParent();
    for (const mesh of portal.root.children as THREE.Mesh[]) (mesh.material as THREE.Material).dispose();
  }

  private coverSky() {
    if (!this.sky) return;
    const ratio = window.innerWidth / window.innerHeight / (16 / 9);
    this.sky.repeat.set(Math.min(1, ratio), Math.min(1, 1 / ratio));
    this.sky.offset.set((1 - this.sky.repeat.x) / 2, 1 - this.sky.repeat.y);
  }

  update(dt: number, time: number) {
    this.coverSky();
    for (const portal of this.leaving) {
      portal.age += dt;
      portal.root.scale.setScalar(Math.max(0.01, 1 - (portal.age / 0.24) ** 2));
      if (portal.age >= 0.24) this.scrap(portal);
    }
    if (this.leaving.length) this.leaving = this.leaving.filter((portal) => portal.age < 0.24);
    for (const portal of this.portals) {
      const before = portal.age;
      portal.age += dt;
      if (portal.age <= 0) continue;
      const color = gateColor(portal.gate);
      if (before <= 0) {
        this.fx.shockwave(portal.x, portal.z, 4, color, 0.6);
        this.fx.ripple(portal.x, portal.z, 0.9, color);
        this.fx.burst({ x: portal.x, y: 0.4, z: portal.z, count: 26, color: [color, 0xffffff], speed: 8, up: 4, size: 0.7, life: 0.7, shape: Shape.smoke, alpha: 0.6 });
      }
      const grow = Math.min(1, portal.age * 2.6);
      const settle = Math.sin(portal.age * 14) * 0.16 * Math.exp(-portal.age * 5);
      portal.root.scale.set(grow * (1 - settle), grow * (1 + settle), grow);
      this.fx.glow(portal.x, 1.5, portal.z + 0.4, 4.4 * grow, color, 0.3 + Math.sin(time * 3 + portal.x) * 0.05);
      this.fx.holdLight(portal.x, 1, portal.z + 1.6, 5, color, 0.6 * grow);
      if (Math.random() < dt * 16) this.fx.burst({ x: portal.x, y: 0.4, z: portal.z + 0.4, count: 1, color, speed: 0.6, up: 2, size: 0.2, life: 1.1, shape: Shape.gem, jitter: 1 });
    }
    this.moteTimer -= dt;
    if (this.moteTimer <= 0) {
      this.moteTimer = 0.09;
      const { motes, mote, falls } = this.era;
      this.fx.burst({ x: rand(-this.halfX - 4, this.halfX + 4), y: falls ? rand(4, 7) : rand(0.2, 2), z: rand(-this.halfZ - 4, this.halfZ + 3), count: 1, color: pick(motes), speed: 0.7, up: falls ? -0.8 : 0.5, size: 0.24, life: 5, drag: 0, shape: Shape[mote], alpha: 0.8 });
    }
    for (const rock of this.rocks) this.shadow(rock.x, rock.z + 0.15, rock.r * 1.75);
    upload(this.shadowMesh, this.shadowCount);
    this.shadowCount = 0;
  }
}
