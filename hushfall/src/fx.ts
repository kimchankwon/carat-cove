import * as THREE from 'three';
import { clamp, rand, rgb, TAU } from './math';
import { LIGHT_COUNT, RIPPLE_COUNT, lightingChunk, shared } from './shading';
import type { Stage } from './stage';

export const Shape = { soft: 0, spark: 1, star: 2, ring: 3, gem: 4, note: 5, petal: 6, smoke: 7, snow: 8, bolt: 9, heart: 10 } as const;
export type ShapeId = (typeof Shape)[keyof typeof Shape];
type Color = [number, number, number];

const MAX_SPRITES = 5200;
const MAX_PARTICLES = 3600;
const MAX_SHARDS = 420;
const MAX_GLYPHS = 260;

const spriteVertex = `
attribute vec4 aPlace; attribute vec4 aColor; attribute vec4 aShape;
varying vec2 vUv; varying vec4 vColor; varying float vShape;
void main(){
  vUv = position.xy * 2.0; vColor = aColor; vShape = aShape.x;
  vec4 view = viewMatrix * vec4(aPlace.xyz, 1.0);
  float c = cos(aShape.y), s = sin(aShape.y);
  vec2 q = position.xy * vec2(aPlace.w * aShape.z, aPlace.w);
  view.xy += vec2(q.x * c - q.y * s, q.x * s + q.y * c);
  gl_Position = projectionMatrix * view;
}`;

const spriteFragment = `
varying vec2 vUv; varying vec4 vColor; varying float vShape;
float box(vec2 p, vec2 b){ vec2 d = abs(p) - b; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
void main(){
  float r = length(vUv); float a = 0.0; float core = 0.0; int kind = int(vShape + 0.5);
  if (kind == 0) { a = pow(max(0.0, 1.0 - r), 2.0); core = a * a; }
  else if (kind == 1) { a = pow(max(0.0, 1.0 - abs(vUv.x)), 1.5) * smoothstep(1.0, 0.0, abs(vUv.y)); a *= a; core = a; }
  else if (kind == 2) { float cross = max(0.0, 1.0 - r) * (0.06 / (abs(vUv.x * vUv.y) * 6.0 + 0.05)); a = clamp(cross, 0.0, 1.4); core = a * 0.8; }
  else if (kind == 3) { a = smoothstep(0.22, 0.0, abs(r - 0.76)); core = a * 0.3; }
  else if (kind == 4) { float d = abs(vUv.x) * 1.25 + abs(vUv.y); a = smoothstep(0.95, 0.88, d); core = smoothstep(0.1, 0.0, abs(vUv.x + vUv.y * 0.2)) * 0.7 + step(vUv.x, 0.0) * 0.25; }
  else if (kind == 5) {
    vec2 h = (vUv - vec2(-0.25, -0.55)) * vec2(1.0, 1.35);
    float d = min(length(h) - 0.32, box(vUv - vec2(0.02, 0.1), vec2(0.07, 0.68)));
    d = min(d, box(vUv - vec2(0.26, 0.62 - vUv.x * 0.5), vec2(0.28, 0.12)));
    a = smoothstep(0.06, 0.0, d); core = smoothstep(0.0, -0.12, d) * 0.6;
  }
  else if (kind == 6) { vec2 p = vUv * vec2(1.55 + vUv.y * 0.6, 1.06); a = smoothstep(1.0, 0.86, length(p)); core = max(0.0, vUv.y) * 0.3; }
  else if (kind == 7) { a = smoothstep(1.0, 0.1, r) * 0.55; }
  else if (kind == 8) { float ang = atan(vUv.y, vUv.x); float arm = abs(sin(ang * 3.0)); a = smoothstep(0.2, 0.0, arm * r) * smoothstep(1.0, 0.8, r); core = a * 0.6; }
  else if (kind == 10) { vec2 p = vec2(abs(vUv.x), vUv.y) * 1.15; float lobe = length(p - vec2(0.42, 0.3)) - 0.44; float body = max(p.x * 0.72 + (-p.y - 0.94) * 0.7, p.y - 0.36); body = max(body, p.x - 0.8); a = smoothstep(0.05, 0.0, min(lobe, body)); core = smoothstep(0.3, 0.0, length(vUv - vec2(-0.4, 0.36))) * 0.8; }
  else { float zig = abs(vUv.y - (abs(fract(vUv.x * 1.5) - 0.5) * 0.9 - 0.22)); a = smoothstep(0.24, 0.0, zig) * smoothstep(1.0, 0.7, abs(vUv.x)); core = a; }
  a *= vColor.a;
  if (a < 0.003) discard;
  vec3 color = vColor.rgb * 1.1 + vec3(core) * 0.7;
  gl_FragColor = vec4(color * a, kind == 7 ? a : (kind == 6 || kind == 4 || kind == 5 || kind == 10) ? a * 0.9 : a * 0.62);
}`;

const glyphFragment = `
uniform sampler2D uAtlas; varying vec2 vUv; varying vec4 vColor; varying float vShape;
void main(){
  vec2 cell = vec2(vUv.x * 0.5 + 0.5, vUv.y * 0.5 + 0.5);
  vec4 t = texture2D(uAtlas, vec2((vShape + cell.x) / 16.0, cell.y));
  float a = t.a * vColor.a;
  if (a < 0.02) discard;
  gl_FragColor = vec4(mix(vec3(0.1, 0.06, 0.18), vColor.rgb, t.r) * a, a);
}`;

const GLYPHS = '0123456789!+-xKO';

const decalVertex = `
varying vec2 vUv; varying vec3 vWorld;
void main(){ vUv = uv * 2.0 - 1.0; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;

const decalFragment = `
${lightingChunk}
uniform vec3 uColor; uniform float uAge; uniform float uMode; uniform float uSweep; uniform float uAlpha; uniform float uInner;
varying vec2 vUv; varying vec3 vWorld;
void main(){
  float r = length(vUv); float a = 0.0; vec3 color = uColor;
  if (uMode < 0.5) {
    float front = 1.0 - pow(1.0 - uAge, 3.0);
    float width = 0.28 * (1.0 - uAge) + 0.02;
    a = smoothstep(width, 0.0, abs(r - front * 0.92)) * (1.0 - uAge);
    a += smoothstep(front, front * 0.2, r) * 0.0 + max(0.0, front - r) * step(r, front) * (1.0 - uAge) * 0.35;
    color += vec3(0.6) * smoothstep(width * 0.3, 0.0, abs(r - front * 0.92));
  } else if (uMode < 1.5) {
    if (r > 1.0) discard;
    float ang = atan(vUv.y, vUv.x);
    float sweep = abs(uSweep); float dir = sign(uSweep);
    float along = (ang * dir + sweep * 0.5) / sweep;
    float head = min(1.0, uAge * 2.6);
    float tail = smoothstep(head - 0.95, head, along) * smoothstep(head + 0.02, head - 0.04, along) * step(0.0, along);
    float taper = sin(clamp(along / max(0.001, head), 0.0, 1.0) * 3.14159);
    float inner = mix(0.93, uInner, pow(taper, 0.6) * min(1.0, head * 1.4));
    float blade = smoothstep(inner, 0.94, r) * smoothstep(1.0, 0.96, r) * smoothstep(0.0, 0.3, taper);
    float streak = noise2(vec2(r * 22.0, ang * 1.4 + uTime * 2.0));
    a = tail * blade * (0.6 + streak * 0.7) * pow(1.0 - uAge, 1.3) * 1.9;
    color += vec3(0.9) * smoothstep(0.84, 0.95, r) * tail;
  } else if (uMode < 2.5) {
    if (r > 1.0) discard;
    float fill = step(r, uAge);
    float pulse = 0.55 + 0.45 * sin(uTime * 26.0) * uAge;
    a = smoothstep(0.08, 0.0, abs(r - 0.95)) * 1.1 + fill * (0.28 + 0.28 * r) * pulse + smoothstep(0.05, 0.0, abs(r - uAge)) * 0.5;
    color = mix(color, vec3(1.0), smoothstep(0.035, 0.0, abs(r - 0.95)) * 0.7);
  } else if (uMode < 3.5) {
    vec2 q = abs(vUv);
    float edge = smoothstep(0.88, 1.0, q.y);
    float fill = step(vUv.x * 0.5 + 0.5, uAge);
    float chevron = step(0.55, fract(vWorld.x * 0.0 + vUv.x * 6.0 - uTime * 2.5 - q.y * 0.6));
    a = edge * 0.9 + fill * 0.36 + chevron * 0.16;
    color = mix(color, vec3(1.0), smoothstep(0.95, 1.0, q.y) * 0.6);
  } else if (uMode < 4.5) {
    if (r > 1.0) discard;
    float ang = atan(vUv.y, vUv.x);
    float petals = 0.5 + 0.5 * sin(ang * 6.0 + uTime * 1.2);
    float inner = 0.5 + 0.5 * sin(ang * 12.0 - uTime * 2.0);
    a = smoothstep(0.03, 0.0, abs(r - 0.95)) + smoothstep(0.02, 0.0, abs(r - 0.8 - petals * 0.08)) * 0.7;
    a += smoothstep(0.02, 0.0, abs(r - 0.42 - inner * 0.05)) * 0.6 + (1.0 - r) * 0.18;
    a *= smoothstep(0.0, 0.12, uAge) * smoothstep(1.0, 0.8, uAge);
  } else {
    float across = abs(vUv.y);
    float flow = noise2(vec2(vUv.x * 9.0 - uTime * 16.0, vUv.y * 3.0));
    a = smoothstep(1.0, 0.2, across) * (0.65 + flow * 0.8) * smoothstep(1.0, 0.7, uAge) * smoothstep(1.0, 0.84, abs(vUv.x));
    color += vec3(1.1) * smoothstep(0.4, 0.0, across);
  }
  a *= uAlpha;
  if (a < 0.004) discard;
  a = min(a, 1.35);
  if (uMode > 1.5 && uMode < 3.5) {
    float pixel = fwidth(vUv.y);
    float border = uMode < 2.5 ? smoothstep(0.075, 0.03, abs(r - 0.93)) : smoothstep(1.0 - pixel * 6.0, 1.0 - pixel * 4.0, abs(vUv.y));
    vec3 body = mix(vec3(0.82, 0.0, 0.2), color, 0.25);
    float cover = min(0.86, a * 1.35 + 0.16);
    gl_FragColor = vec4(mix(body * cover, vec3(1.0, 0.95, 0.92), border * 0.92), mix(cover, 1.0, border * 0.92));
    return;
  }
  gl_FragColor = vec4(color * a, min(1.0, a * 0.72));
}`;

const WARNINGS = [2, 3];

interface Decal {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  life: number;
  span: number;
  follow: { x: number; z: number } | null;
}

export interface Burst {
  x: number; y: number; z: number;
  count: number;
  color: number | number[];
  speed?: number;
  size?: number;
  life?: number;
  shape?: ShapeId;
  gravity?: number;
  drag?: number;
  up?: number;
  angle?: number;
  spread?: number;
  stretch?: number;
  jitter?: number;
  alpha?: number;
}

const palette = new Map<number, Color>();
const tone = (hex: number) => {
  let color = palette.get(hex);
  if (!color) palette.set(hex, (color = rgb(hex)));
  return color;
};

export class Fx {
  density = 1;
  private place = new Float32Array(MAX_SPRITES * 4);
  private color = new Float32Array(MAX_SPRITES * 4);
  private shape = new Float32Array(MAX_SPRITES * 4);
  private spriteCount = 0;
  private labelLane = 0;
  private spriteGeometry: THREE.InstancedBufferGeometry;
  private particle = new Float32Array(MAX_PARTICLES * 18);
  private particleCount = 0;
  private shards: THREE.InstancedMesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private shardState = Array.from({ length: MAX_SHARDS }, () => ({ life: 0, span: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, spin: 0, size: 0 }));
  private shardCursor = 0;
  private glyphPlace = new Float32Array(MAX_GLYPHS * 4);
  private glyphColor = new Float32Array(MAX_GLYPHS * 4);
  private glyphShape = new Float32Array(MAX_GLYPHS * 4);
  private glyphGeometry: THREE.InstancedBufferGeometry;
  private labels: { text: string; x: number; y: number; z: number; vy: number; vx: number; life: number; span: number; size: number; color: Color }[] = [];
  private decals: Decal[] = [];
  private lights: { x: number; y: number; z: number; radius: number; color: Color; life: number; span: number }[] = [];
  private frameLights: { x: number; y: number; z: number; radius: number; color: Color; power: number }[] = [];
  private rippleCursor = 0;
  private dummy = new THREE.Object3D();
  private paint = new THREE.Color();
  private flat = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);

  constructor(private stage: Stage) {
    const quad = new THREE.PlaneGeometry(1, 1);
    this.spriteGeometry = this.instanced(quad, this.place, this.color, this.shape);
    const spriteMaterial = new THREE.ShaderMaterial({
      vertexShader: spriteVertex, fragmentShader: spriteFragment, transparent: true, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    const sprites = new THREE.Mesh(this.spriteGeometry, spriteMaterial);
    sprites.frustumCulled = false;
    sprites.renderOrder = 10;
    stage.scene.add(sprites);

    this.glyphGeometry = this.instanced(quad, this.glyphPlace, this.glyphColor, this.glyphShape);
    const glyphs = new THREE.Mesh(this.glyphGeometry, new THREE.ShaderMaterial({
      vertexShader: spriteVertex, fragmentShader: glyphFragment, uniforms: { uAtlas: { value: this.glyphAtlas() } },
      transparent: true, depthWrite: false, depthTest: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    }));
    glyphs.frustumCulled = false;
    glyphs.renderOrder = 20;
    stage.scene.add(glyphs);

    const shardMaterial = new THREE.ShaderMaterial({
      uniforms: shared,
      vertexShader: `varying vec3 vN; varying vec3 vC; void main(){ vN = normalize(mat3(instanceMatrix) * normal); vC = instanceColor; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.0); }`,
      fragmentShader: `varying vec3 vN; varying vec3 vC; void main(){ float d = dot(normalize(vN), normalize(vec3(-0.35, 0.85, 0.45))) * 0.5 + 0.5; gl_FragColor = vec4(vC * (0.45 + d * 0.85) + pow(d, 14.0) * 0.9, 1.0); }`,
    });
    this.shards = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), shardMaterial, MAX_SHARDS);
    this.shards.setColorAt(0, this.paint.set(0xffffff));
    this.shards.frustumCulled = false;
    this.shards.count = 0;
    stage.scene.add(this.shards);

    for (let i = 0; i < 56; i++) {
      const material = new THREE.ShaderMaterial({
        vertexShader: decalVertex, fragmentShader: decalFragment, transparent: true, depthWrite: false, side: THREE.DoubleSide,
        blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
        uniforms: { ...shared, uColor: { value: new THREE.Vector3() }, uAge: { value: 0 }, uMode: { value: 0 }, uSweep: { value: 0 }, uAlpha: { value: 1 }, uInner: { value: 0.4 } },
      });
      const mesh = new THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>(this.flat, material);
      mesh.visible = false;
      mesh.renderOrder = 5;
      stage.scene.add(mesh);
      this.decals.push({ mesh, life: 0, span: 1, follow: null });
    }
  }

  private instanced(base: THREE.BufferGeometry, place: Float32Array, color: Float32Array, shape: Float32Array) {
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.index = base.index;
    geometry.setAttribute('position', base.attributes.position);
    for (const [name, data] of [['aPlace', place], ['aColor', color], ['aShape', shape]] as const) {
      geometry.setAttribute(name, new THREE.InstancedBufferAttribute(data, 4).setUsage(THREE.DynamicDrawUsage));
    }
    geometry.instanceCount = 0;
    return geometry;
  }

  private glyphAtlas() {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 64;
    const context = canvas.getContext('2d')!;
    const texture = new THREE.CanvasTexture(canvas);
    const draw = () => {
      context.clearRect(0, 0, 1024, 64);
      context.font = '46px Jua, sans-serif';
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.lineJoin = 'round';
      [...GLYPHS].forEach((glyph, index) => {
        context.strokeStyle = '#000';
        context.lineWidth = 12;
        context.strokeText(glyph, index * 64 + 32, 34);
        context.fillStyle = '#fff';
        context.fillText(glyph, index * 64 + 32, 34);
      });
      texture.needsUpdate = true;
    };
    draw();
    document.fonts.load('46px Jua').then(draw, () => undefined);
    return texture;
  }

  sprite(x: number, y: number, z: number, size: number, color: Color, alpha: number, shape: ShapeId = 0, rotation = 0, stretch = 1) {
    if (this.spriteCount >= MAX_SPRITES) return;
    const i = this.spriteCount++ * 4;
    this.place[i] = x; this.place[i + 1] = y; this.place[i + 2] = z; this.place[i + 3] = size;
    this.color[i] = color[0]; this.color[i + 1] = color[1]; this.color[i + 2] = color[2]; this.color[i + 3] = alpha;
    this.shape[i] = shape; this.shape[i + 1] = rotation; this.shape[i + 2] = stretch;
  }

  glow(x: number, y: number, z: number, size: number, hex: number, alpha = 1, shape: ShapeId = 0, rotation = 0, stretch = 1) {
    this.sprite(x, y, z, size, tone(hex), alpha, shape, rotation, stretch);
  }

  burst(options: Burst) {
    const { x, y, z, speed = 6, size = 0.3, life = 0.5, shape = Shape.soft, gravity = 0, drag = 3, up = 0, angle = 0, spread = TAU, stretch = 1, jitter = 0.1, alpha = 1 } = options;
    const colors = Array.isArray(options.color) ? options.color : [options.color];
    const count = Math.max(1, Math.round(options.count * this.density));
    for (let n = 0; n < count; n++) {
      if (this.particleCount >= MAX_PARTICLES) return;
      const base = this.particleCount++ * 18;
      const p = this.particle;
      const heading = angle + rand(-spread / 2, spread / 2);
      const velocity = speed * rand(0.35, 1);
      const [r, g, b] = tone(colors[(Math.random() * colors.length) | 0]);
      const duration = life * rand(0.6, 1.15);
      p[base] = x + rand(-jitter, jitter); p[base + 1] = y + rand(-jitter, jitter); p[base + 2] = z + rand(-jitter, jitter);
      p[base + 3] = Math.cos(heading) * velocity; p[base + 4] = up * rand(0.5, 1.2) + rand(-0.15, 0.4) * speed * 0.3; p[base + 5] = Math.sin(heading) * velocity;
      p[base + 6] = duration; p[base + 7] = duration; p[base + 8] = size * rand(0.6, 1.25); p[base + 9] = shape;
      p[base + 10] = rand(0, TAU); p[base + 11] = rand(-5, 5); p[base + 12] = r; p[base + 13] = g; p[base + 14] = b;
      p[base + 15] = gravity; p[base + 16] = drag; p[base + 17] = shape === Shape.spark ? -stretch : alpha;
    }
  }

  shatter(x: number, y: number, z: number, color: number | number[], count: number, speed = 7, size = 0.14, angle = 0, spread = TAU) {
    const colors = Array.isArray(color) ? color : [color];
    const total = Math.round(count * this.density);
    for (let n = 0; n < total; n++) {
      const index = this.shardCursor++ % MAX_SHARDS;
      const shard = this.shardState[index];
      const heading = angle + rand(-spread / 2, spread / 2);
      const velocity = speed * rand(0.3, 1);
      shard.x = x + rand(-0.25, 0.25); shard.y = y + rand(-0.25, 0.25); shard.z = z + rand(-0.25, 0.25);
      shard.vx = Math.cos(heading) * velocity; shard.vz = Math.sin(heading) * velocity; shard.vy = rand(2, 8);
      shard.rx = rand(0, TAU); shard.ry = rand(0, TAU); shard.spin = rand(-16, 16);
      shard.size = size * rand(0.5, 1.5);
      shard.life = shard.span = rand(0.7, 1.4);
      this.shards.setColorAt(index, this.paint.setHex(colors[(Math.random() * colors.length) | 0]));
    }
    this.shards.instanceColor!.needsUpdate = true;
  }

  private decal(mode: number, x: number, y: number, z: number, width: number, depth: number, angle: number, span: number, color: number, follow: Decal['follow'] = null) {
    let decal = this.decals.find((item) => item.life <= 0);
    if (!decal) decal = this.decals.reduce((a, b) => (a.life < b.life ? a : b));
    decal.life = decal.span = span;
    decal.follow = follow;
    const { mesh } = decal;
    mesh.visible = true;
    mesh.position.set(x, y, z);
    mesh.rotation.set(0, -angle, 0);
    mesh.scale.set(width, 1, depth);
    const uniforms = mesh.material.uniforms;
    uniforms.uMode.value = mode;
    uniforms.uAge.value = 0;
    uniforms.uAlpha.value = 1;
    uniforms.uColor.value.set(...tone(color));
    return decal;
  }

  shockwave(x: number, z: number, radius: number, color: number, span = 0.45, y = 0.12) {
    this.decal(0, x, y, z, radius, radius, 0, span, color);
  }

  slash(x: number, z: number, angle: number, radius: number, sweep: number, color: number, span = 0.22, tilt = 0, inner = 0.4, y = 0.95) {
    const decal = this.decal(1, x, y, z, radius, radius, angle, span, color);
    decal.mesh.rotation.set(tilt, -angle, 0, 'YXZ');
    decal.mesh.material.uniforms.uSweep.value = -sweep;
    decal.mesh.material.uniforms.uInner.value = inner;
  }

  warnCircle(x: number, z: number, radius: number, span: number, color = 0xff3b6b, follow: Decal['follow'] = null) {
    return this.decal(2, x, 0.07, z, radius, radius, 0, span, color, follow);
  }

  warnLine(x: number, z: number, angle: number, length: number, halfWidth: number, span: number, color = 0xff3b6b) {
    return this.decal(3, x + Math.cos(angle) * length / 2, 0.07, z + Math.sin(angle) * length / 2, length / 2, halfWidth, angle, span, color);
  }

  seal(x: number, z: number, radius: number, span: number, color: number, follow: Decal['follow'] = null) {
    return this.decal(4, x, 0.09, z, radius, radius, 0, span, color, follow);
  }

  beam(x: number, z: number, angle: number, length: number, halfWidth: number, span: number, color: number, y = 0.9) {
    return this.decal(5, x + Math.cos(angle) * length / 2, y, z + Math.sin(angle) * length / 2, length / 2, halfWidth, angle, span, color);
  }

  pace(decal: Decal, age: number) {
    decal.life = Math.max(0.001, decal.span - age);
  }

  cancel(decal: Decal | null) {
    if (decal) decal.life = 0;
  }

  zap(x1: number, z1: number, x2: number, z2: number, color: number) {
    const steps = Math.max(2, Math.ceil(Math.hypot(x2 - x1, z2 - z1) / 0.5));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      this.burst({ x: x1 + (x2 - x1) * t, y: 0.9, z: z1 + (z2 - z1) * t, count: 2, color: [color, 0xffffff], speed: 0.8, size: 0.42, life: 0.2, shape: Shape.star, jitter: 0.16 });
    }
  }

  light(x: number, y: number, z: number, radius: number, color: number, power: number, span: number) {
    const base = tone(color);
    this.lights.push({ x, y, z, radius, color: [base[0] * power, base[1] * power, base[2] * power], life: span, span });
    if (this.lights.length > 24) this.lights.shift();
  }

  holdLight(x: number, y: number, z: number, radius: number, color: number, power: number) {
    this.frameLights.push({ x, y, z, radius, color: tone(color), power });
  }

  ripple(x: number, z: number, strength: number, color: number) {
    const index = this.rippleCursor++ % RIPPLE_COUNT;
    shared.uRipple.value[index].set(x, z, 0.0001, strength);
    shared.uRippleCol.value[index].set(...tone(color));
  }

  label(text: string, x: number, y: number, z: number, color: number, size = 0.5) {
    if (this.labels.length > 60) this.labels.shift();
    const big = size > 0.7;
    const lane = big ? 0 : (this.labelLane = (this.labelLane + 1) % 5) - 2;
    this.labels.push({ text, x: x + lane * 0.6, y: y + (big ? 1.8 : (lane + 2) * 0.28), z, vy: 4.2, vx: lane * 1.2, life: big ? 0.8 : 0.55, span: big ? 0.8 : 0.55, size, color: tone(color) });
  }

  update(dt: number, simulated = dt) {
    const p = this.particle;
    for (let i = 0; i < this.particleCount; i++) {
      const b = i * 18;
      p[b + 6] -= dt;
      if (p[b + 6] <= 0) {
        const last = --this.particleCount * 18;
        if (last !== b) p.copyWithin(b, last, last + 18);
        i--;
        continue;
      }
      const slow = Math.exp(-p[b + 16] * dt);
      p[b + 3] *= slow; p[b + 5] *= slow;
      p[b + 4] = p[b + 4] * slow - p[b + 15] * dt;
      p[b] += p[b + 3] * dt; p[b + 1] += p[b + 4] * dt; p[b + 2] += p[b + 5] * dt;
      if (p[b + 1] < 0.06 && p[b + 15] > 0) { p[b + 1] = 0.06; p[b + 4] *= -0.4; }
      p[b + 10] += p[b + 11] * dt;
      if (this.spriteCount >= MAX_SPRITES) continue;
      const t = p[b + 6] / p[b + 7];
      const s = this.spriteCount++ * 4;
      const spark = p[b + 17] < 0;
      this.place[s] = p[b]; this.place[s + 1] = p[b + 1]; this.place[s + 2] = p[b + 2];
      this.color[s] = p[b + 12]; this.color[s + 1] = p[b + 13]; this.color[s + 2] = p[b + 14];
      this.shape[s] = p[b + 9];
      if (spark) {
        const speed = Math.hypot(p[b + 3], p[b + 4], p[b + 5]);
        this.place[s + 3] = p[b + 8] * (0.3 + t * 0.7);
        this.shape[s + 1] = Math.atan2(p[b + 4] * 0.6 - p[b + 5] * 0.8, p[b + 3]);
        this.shape[s + 2] = -p[b + 17] * (1.5 + speed * 0.35);
        this.color[s + 3] = t;
      } else {
        const smoke = p[b + 9] === Shape.smoke;
        this.place[s + 3] = p[b + 8] * (smoke ? 1.6 - t * 0.8 : Math.min(1, t * 2.2));
        this.shape[s + 1] = p[b + 10];
        this.shape[s + 2] = 1;
        if (smoke) this.place[s + 1] = Math.max(p[b + 1], this.place[s + 3] * 0.42);
        this.color[s + 3] = Math.min(1, t * 2) * p[b + 17];
      }
    }

    let highest = 0;
    for (let i = 0; i < MAX_SHARDS; i++) {
      const shard = this.shardState[i];
      if (shard.life <= 0) {
        if (shard.size > 0) {
          shard.size = 0;
          this.dummy.scale.setScalar(0);
          this.dummy.updateMatrix();
          this.shards.setMatrixAt(i, this.dummy.matrix);
        }
        continue;
      }
      highest = i + 1;
      shard.life -= dt;
      shard.vy -= 22 * dt;
      shard.x += shard.vx * dt; shard.y += shard.vy * dt; shard.z += shard.vz * dt;
      if (shard.y < 0.1) {
        shard.y = 0.1; shard.vy = Math.abs(shard.vy) * 0.42; shard.vx *= 0.65; shard.vz *= 0.65; shard.spin *= 0.6;
      }
      shard.rx += shard.spin * dt; shard.ry += shard.spin * 0.7 * dt;
      this.dummy.position.set(shard.x, shard.y, shard.z);
      this.dummy.rotation.set(shard.rx, shard.ry, 0);
      const scale = shard.size * Math.min(1, (shard.life / shard.span) * 3);
      this.dummy.scale.set(scale * 0.7, scale * 1.3, scale * 0.7);
      this.dummy.updateMatrix();
      this.shards.setMatrixAt(i, this.dummy.matrix);
    }
    this.shards.count = highest;
    this.shards.instanceMatrix.needsUpdate = highest > 0;

    for (const decal of this.decals) {
      if (!decal.mesh.visible) continue;
      decal.life -= WARNINGS.includes(decal.mesh.material.uniforms.uMode.value) ? simulated : dt;
      if (decal.life <= 0) {
        decal.mesh.visible = false;
        continue;
      }
      decal.mesh.material.uniforms.uAge.value = 1 - decal.life / decal.span;
      if (decal.follow) {
        decal.mesh.position.x = decal.follow.x;
        decal.mesh.position.z = decal.follow.z;
      }
    }

    let glyphs = 0;
    for (let i = this.labels.length - 1; i >= 0; i--) {
      const label = this.labels[i];
      label.life -= dt;
      if (label.life <= 0) {
        this.labels.splice(i, 1);
        continue;
      }
      label.vy -= 7 * dt;
      label.y += label.vy * dt;
      label.x += label.vx * dt;
      const age = 1 - label.life / label.span;
      const pop = age < 0.14 ? 0.5 + (age / 0.14) * 0.9 : 1.4 - Math.min(0.4, (age - 0.14) * 2.4);
      const size = label.size * pop;
      for (let n = 0; n < label.text.length && glyphs < MAX_GLYPHS; n++) {
        const g = glyphs++ * 4;
        this.glyphPlace[g] = label.x + (n - (label.text.length - 1) / 2) * size * 0.58;
        this.glyphPlace[g + 1] = label.y; this.glyphPlace[g + 2] = label.z; this.glyphPlace[g + 3] = size;
        this.glyphColor[g] = label.color[0]; this.glyphColor[g + 1] = label.color[1]; this.glyphColor[g + 2] = label.color[2];
        this.glyphColor[g + 3] = clamp(label.life * 4, 0, 1);
        this.glyphShape[g] = Math.max(0, GLYPHS.indexOf(label.text[n]));
        this.glyphShape[g + 1] = 0; this.glyphShape[g + 2] = 1;
      }
    }
    this.commit(this.glyphGeometry, glyphs);

    for (const ripple of shared.uRipple.value) if (ripple.z > 0) ripple.z = ripple.z > 1.6 ? 0 : ripple.z + dt;
    let slot = 0;
    const place = (x: number, y: number, z: number, radius: number, color: Color, power: number) => {
      if (slot >= LIGHT_COUNT) return;
      shared.uLightPos.value[slot].set(x, y, z, radius);
      shared.uLightCol.value[slot].set(color[0] * power, color[1] * power, color[2] * power);
      slot++;
    };
    for (let i = this.lights.length - 1; i >= 0; i--) {
      const light = this.lights[i];
      light.life -= dt;
      if (light.life <= 0) this.lights.splice(i, 1);
      else place(light.x, light.y, light.z, light.radius, light.color, light.life / light.span);
    }
    for (const light of this.frameLights) place(light.x, light.y, light.z, light.radius, light.color, light.power);
    this.frameLights.length = 0;
    while (slot < LIGHT_COUNT) shared.uLightPos.value[slot++].w = 0;
  }

  restart() {
    this.spriteCount = 0;
    this.frameLights.length = 0;
  }

  flush() {
    this.commit(this.spriteGeometry, this.spriteCount);
    this.spriteCount = 0;
  }

  private commit(geometry: THREE.InstancedBufferGeometry, count: number) {
    geometry.instanceCount = count;
    for (const name of ['aPlace', 'aColor', 'aShape']) {
      const attribute = geometry.attributes[name] as THREE.InstancedBufferAttribute;
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, count * 4);
      attribute.needsUpdate = count > 0;
    }
  }

  revealAll(visible: boolean) {
    for (const decal of this.decals) { decal.mesh.visible = visible; decal.life = visible ? 1 : 0; }
    if (visible) this.shatter(0, 1, 0, 0xffffff, 8);
  }

  clear() {
    this.particleCount = 0;
    this.labels.length = 0;
    this.lights.length = 0;
    for (const decal of this.decals) { decal.life = 0; decal.mesh.visible = false; decal.follow = null; }
  }

  get liveParticles() {
    return this.particleCount;
  }

  impact(x: number, y: number, z: number, angle: number, color: number, power: number) {
    this.burst({ x, y, z, count: 5 + power * 7, color: [color, 0xffffff], speed: 9 + power * 7, size: 0.13 + power * 0.05, life: 0.28, shape: Shape.spark, angle, spread: 1.7, drag: 5, stretch: 1.6 });
    this.burst({ x, y, z, count: 1, color, speed: 0, size: 1.3 + power * 0.9, life: 0.14, shape: Shape.star, jitter: 0 });
    this.burst({ x, y, z, count: 1, color, speed: 0, size: 0.9 + power * 0.8, life: 0.18, shape: Shape.ring, jitter: 0 });
    this.light(x, y, z, 3 + power * 2, color, Math.min(1.2, 0.9 + power * 0.6), 0.16);
    if (power > 1.2) this.stage.distort(x, y, z, 0.012 * power);
  }
}
