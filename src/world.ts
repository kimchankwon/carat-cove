import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { obstacleArt, sceneryArt } from './art';
import { REWARDS, type RewardId } from './data';
import { clamp, damp, pick, rand, rgb, TAU } from './math';
import type { Biome } from './propsNeon';
import { ActorMaterial, lightingChunk, RIPPLE_COUNT, shared } from './shading';
import { forms, Sculpt } from './sculpt';
import type { Fx } from './fx';
import { Shape } from './fx';
import { eraOf } from './eras';
import { cloudBank, landmark } from './landmarks';
import { LightStick } from './lightstick';

interface Look { base: number; line: number; edge: number; ground: number; fog: number; sky: number; shade: number; lit: number; rim: number; crowd: number[]; motes: number[]; style: number }

export const LOOKS: Record<Biome, Look> = {
  garden: { base: 0xe2a4ae, line: 0xfde8e4, edge: 0xf7cac9, ground: 0x8399cc, fog: 0x9fb2de, sky: 0xffd9e4, shade: 0x8087bf, lit: 0xfffaf4, rim: 0xffe0ee, crowd: [0xf7b4bc, 0x92a8f0, 0xffe4e4], motes: [0xf7cac9, 0xffffff, 0xb8c8ec], style: 0 },
  night: { base: 0x3a549c, line: 0x9fc6ff, edge: 0x8fe0ff, ground: 0x364a88, fog: 0x3f5598, sky: 0x6f8fe0, shade: 0x5a62b0, lit: 0xe6eeff, rim: 0xa0d0ff, crowd: [0xf7b4bc, 0x9ab4ff, 0xe4ecff], motes: [0x9fe8ff, 0xd8f0ff], style: 1 },
  stage: { base: 0x5c4f98, line: 0xff9fd0, edge: 0xffb8e0, ground: 0x20264e, fog: 0x2b3364, sky: 0x6a4fb0, shade: 0x6a5aa8, lit: 0xfff0fa, rim: 0xffd0f0, crowd: [0xffb0bc, 0x9ab4ff, 0xffffff], motes: [0xffd0f0, 0xd0d8ff], style: 2 },
};

const floorFragment = `
${lightingChunk}
uniform vec3 uBase; uniform vec3 uLine; uniform vec3 uEdge; uniform vec3 uGround; uniform vec2 uHalf; uniform float uStyle;
uniform vec4 uRipple[${RIPPLE_COUNT}]; uniform vec3 uRippleCol[${RIPPLE_COUNT}];
varying vec3 vWorld; varying float vDepth;
float roundBox(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
void main(){
  vec2 p = vWorld.xz;
  float edge = roundBox(p, uHalf, 3.0);
  vec3 color; float tileEdge = 0.0;
  if (edge < 0.0) {
    if (uStyle < 0.5) {
      vec2 g = p / 2.0; vec2 cell = floor(g); vec2 f = fract(g) - 0.5;
      float diamond = abs(f.x) + abs(f.y);
      float shade = hash21(cell);
      color = uBase * (0.93 + shade * 0.1);
      color = mix(color, uLine, smoothstep(0.03, 0.0, abs(diamond - 0.5)) * 0.65);
      tileEdge = smoothstep(0.05, 0.0, abs(diamond - 0.5));
      float flower = length(f) - 0.15 - 0.05 * cos(atan(f.y, f.x) * 5.0);
      if (shade > 0.72) color = mix(color, uLine, smoothstep(0.02, 0.0, flower) * 0.7);
      color *= 0.95 + 0.07 * noise2(p * 1.3);
    } else if (uStyle < 1.5) {
      float w1 = noise2(p * 0.55 + uTime * 0.13); float w2 = noise2(p * 0.9 - uTime * 0.17 + 7.0);
      float caustic = pow(1.0 - abs(w1 - w2), 14.0);
      color = mix(uBase * 0.82, uBase * 1.12, w1) + uLine * caustic * 0.2;
      vec2 h = p * vec2(0.5, 0.577); vec2 a = mod(h, vec2(1.0, 1.732)) - vec2(0.5, 0.866);
      vec2 b = mod(h - vec2(0.5, 0.866), vec2(1.0, 1.732)) - vec2(0.5, 0.866);
      vec2 hex = dot(a, a) < dot(b, b) ? a : b; hex = abs(hex);
      float rim = max(hex.x, dot(hex, vec2(0.5, 0.866)));
      tileEdge = smoothstep(0.46, 0.5, rim);
      color += uLine * tileEdge * 0.24;
    } else {
      vec2 g = p / 1.5; vec2 cell = floor(g); vec2 f = abs(fract(g) - 0.5);
      float seam = smoothstep(0.46, 0.49, max(f.x, f.y));
      tileEdge = seam;
      float wave = sin(length(cell) * 0.9 - uTime * 3.2) * 0.5 + 0.5;
      float flick = step(0.8, hash21(cell + floor(uTime * 1.6)));
      vec3 led = mix(uLine, vec3(0.5, 0.62, 1.0), hash21(cell * 1.7));
      color = uBase * (0.85 + 0.12 * hash21(cell)) + led * (wave * 0.1 + flick * 0.16) * (0.5 + uBeat);
      color = mix(color, uBase * 0.55, seam);
    }
    color += uEdge * smoothstep(-0.32, 0.0, edge) * (0.28 + 0.25 * uBeat);
    color *= 0.86 + 0.14 * smoothstep(0.0, -2.4, edge);
  } else {
    color = uGround * (0.82 + 0.26 * noise2(p * 0.8)) * mix(1.0, 0.7, smoothstep(0.0, 9.0, edge));
    color += uEdge * smoothstep(0.22, 0.0, edge) * 0.55;
  }
  color += (color * 0.5 + 0.14) * pointLights(vec3(vWorld.x, 0.4, vWorld.z));
  for (int i = 0; i < ${RIPPLE_COUNT}; i++) {
    float age = uRipple[i].z; if (age <= 0.0) continue;
    float d = distance(p, uRipple[i].xy); float front = age * 13.0;
    float band = smoothstep(1.7, 0.0, abs(d - front)) * exp(-age * 2.8) * uRipple[i].w;
    color += uRippleCol[i] * band * (0.35 + 0.75 * tileEdge);
  }
  gl_FragColor = vec4(applyFog(color, vDepth), 1.0);
}`;

const crowdVertex = `
attribute vec4 aSeat; attribute vec3 aHue; attribute float aPart;
uniform float uTime; uniform float uBeat; uniform float uCheer; varying vec3 vHue; varying float vPart; varying float vDepth; varying float vLit; varying float vHeight;
void main(){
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
varying vec3 vHue; varying float vPart; varying float vDepth; varying float vLit; varying float vHeight;
void main(){
  vec3 stone = mix(vHue, uCheerColor, uCheer > 0.99 ? 0.45 : 0.0);
  vec3 lamp = mix(uFog * 1.12 + 0.05, mix(stone, vec3(1.0), smoothstep(0.78, 1.02, vHeight) * 0.5) * (0.95 + uBeat * 0.35), vLit);
  vec3 c = mix(mix(uFog * 0.8, vec3(0.86, 0.88, 1.0), 0.12 + vLit * 0.3 + vHeight * 0.25), lamp, vPart);
  gl_FragColor = vec4(mix(c, uFog, smoothstep(uFogRange.x + 6.0, uFogRange.y + 16.0, vDepth)), 1.0);
}`;

export interface Rock { x: number; z: number; r: number }

export interface Portal { x: number; z: number; reward: RewardId; root: THREE.Group; age: number }

type Biome3 = Record<Biome, THREE.BufferGeometry[]>;
const modelCache: { obstacles: Partial<Biome3>; scenery: Partial<Biome3> } = { obstacles: {}, scenery: {} };

export function warmBiome(biome: Biome) {
  modelCache.obstacles[biome] ??= obstacleArt[biome].map((make) => make());
  modelCache.scenery[biome] ??= sceneryArt[biome].map((make) => make());
}

export class World {
  halfX = 13;
  halfZ = 9;
  biome: Biome = 'garden';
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
      uniforms: { ...shared, uBase: { value: new THREE.Vector3() }, uLine: { value: new THREE.Vector3() }, uEdge: { value: new THREE.Vector3() }, uGround: { value: new THREE.Vector3() }, uHalf: { value: new THREE.Vector2(13, 9) }, uStyle: { value: 0 } },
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

  setLook(biome: Biome, stage: number) {
    this.biome = biome;
    const look = LOOKS[biome];
    const era = eraOf(stage);
    const uniforms = this.floor.material.uniforms;
    uniforms.uBase.value.set(...rgb(era.base));
    uniforms.uLine.value.set(...rgb(era.tile));
    uniforms.uEdge.value.set(...rgb(era.edge));
    uniforms.uGround.value.set(...rgb(look.ground));
    uniforms.uStyle.value = look.style;
    shared.uFog.value.set(...rgb(look.fog));
    shared.uShade.value.set(...rgb(look.shade));
    shared.uLit.value.set(...rgb(look.lit)).multiplyScalar(1.06);
    shared.uRim.value.set(...rgb(look.rim));
    this.scene.background = new THREE.Color(look.fog);
  }

  build(biome: Biome, boss: boolean, stage = 1, lights = 0, open = false) {
    this.setLook(biome, stage);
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
    warmBiome(biome);
    const obstacles = modelCache.obstacles[biome]!;
    const scenery = modelCache.scenery[biome]!;
    const wanted = open ? 0 : boss ? 0 : 2 + ((Math.random() * 4) | 0);
    for (let tries = 0; this.rocks.length < wanted && tries < 80; tries++) {
      const x = rand(-this.halfX + 3, this.halfX - 3);
      const z = rand(-this.halfZ + 2.6, this.halfZ - 2.6);
      const scale = rand(0.85, 1.2);
      if (Math.hypot(x, z - this.halfZ * 0.55) < 3.4 || this.rocks.some((rock) => Math.hypot(rock.x - x, rock.z - z) < 4.6)) continue;
      this.rocks.push({ x, z, r: scale });
      place(pick(obstacles), x, z, scale, rand(0, TAU));
    }
    for (let tries = 0; this.sticks.length < lights && tries < 200; tries++) {
      const side = lights > 1 ? (this.sticks.length ? 1 : -1) : pick([-1, 1]);
      const x = side * rand(3.6, this.halfX - 2.6);
      const z = rand(-this.halfZ + 4.8, this.halfZ - 3);
      if (this.rocks.some((rock) => Math.hypot(rock.x - x, rock.z - z) < rock.r + 2)) continue;
      const stick = new LightStick(x, z, biome);
      this.sticks.push(stick);
      this.scene.add(stick.root);
      this.rocks.push({ x, z, r: 0.42 });
    }
    for (const side of [-1, 1]) place(landmark(stage), side * this.halfX * 0.6, -this.halfZ - 2.3, 0.95, -side * 0.25);
    const around = 26;
    for (let i = 0; i < around; i++) {
      const angle = (i / around) * TAU + rand(-0.07, 0.07);
      const front = Math.sin(angle) > 0.25;
      const x = Math.cos(angle) * (this.halfX + rand(4, 7.5));
      const z = Math.sin(angle) * (this.halfZ + rand(4, 7));
      if (front && Math.abs(x) < this.halfX - 1) continue;
      if (!front && Math.abs(Math.abs(x) - this.halfX * 0.6) < 3.6 && z < 0) continue;
      if (i % 2) { place(cloudBank(), x, z, rand(0.9, 1.6), rand(-0.4, 0.4)); continue; }
      place(pick(scenery), x, z, rand(0.85, 1.25), front ? rand(-0.4, 0.4) : rand(-0.5, 0.5));
    }
    this.set?.geometry.dispose();
    this.set?.removeFromParent();
    this.set = new THREE.Mesh(mergeGeometries(parts)!, this.material);
    this.set.frustumCulled = false;
    this.scene.add(this.set);
    parts.forEach((part) => part.dispose());
    this.buildCrowd(LOOKS[biome].crowd, biome === 'stage' ? 1300 : 800);
  }

  private buildCrowd(colors: number[], count: number) {
    if (this.crowd) {
      this.crowd.geometry.dispose();
      this.crowd.material.dispose();
      this.crowd.removeFromParent();
    }
    const stem = new THREE.CylinderGeometry(0.06, 0.05, 0.56, 5, 1, true).translate(0, 0.28, 0).toNonIndexed();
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

  update(dt: number, time: number) {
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
      const look = LOOKS[this.biome];
      this.fx.burst({
        x: rand(-this.halfX - 4, this.halfX + 4), y: this.biome === 'garden' ? rand(4, 7) : rand(0.2, 2), z: rand(-this.halfZ - 4, this.halfZ + 3), count: 1, color: pick(look.motes),
        speed: 0.7, up: this.biome === 'garden' ? -0.8 : 0.5, size: this.biome === 'garden' ? 0.24 : 0.16, life: 5, drag: 0, shape: this.biome === 'garden' ? Shape.petal : this.biome === 'night' ? Shape.soft : Shape.star, alpha: 0.75,
      });
    }
    this.shadowMesh.count = this.shadowCount;
    this.shadowMesh.instanceMatrix.needsUpdate = true;
    this.shadowCount = 0;
    if (this.biome === 'stage') {
      for (let i = 0; i < 2; i++) {
        const angle = time * (0.5 + i * 0.16) + i * 3;
        this.fx.holdLight(Math.cos(angle) * this.halfX * 0.7, 0.5, Math.sin(angle * 1.4) * this.halfZ * 0.7, 4.5, i ? 0x9fc0ff : 0xff9fd0, 0.32 + shared.uBeat.value * 0.25);
      }
    }
  }
}
