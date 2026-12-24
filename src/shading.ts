import * as THREE from 'three';

export const LIGHT_COUNT = 8;
export const RIPPLE_COUNT = 8;

const vectors = (count: number) => Array.from({ length: count }, () => new THREE.Vector4(0, 0, 0, 0));
const colors = (count: number) => Array.from({ length: count }, () => new THREE.Vector3(0, 0, 0));

export const shared = {
  uTime: { value: 0 },
  uBeat: { value: 0 },
  uShade: { value: new THREE.Vector3(0.5, 0.45, 0.72) },
  uLit: { value: new THREE.Vector3(1.05, 1, 0.98) },
  uRim: { value: new THREE.Vector3(1, 0.8, 0.9) },
  uFog: { value: new THREE.Vector3(0.5, 0.5, 0.8) },
  uFogRange: { value: new THREE.Vector2(24, 60) },
  uLightPos: { value: vectors(LIGHT_COUNT) },
  uLightCol: { value: colors(LIGHT_COUNT) },
  uRipple: { value: vectors(RIPPLE_COUNT) },
  uRippleCol: { value: colors(RIPPLE_COUNT) },
};

export const lightingChunk = `
uniform float uTime;
uniform float uBeat;
uniform vec3 uShade;
uniform vec3 uLit;
uniform vec3 uRim;
uniform vec3 uFog;
uniform vec2 uFogRange;
uniform vec4 uLightPos[${LIGHT_COUNT}];
uniform vec3 uLightCol[${LIGHT_COUNT}];
vec3 pointLights(vec3 world) {
  vec3 sum = vec3(0.0);
  for (int i = 0; i < ${LIGHT_COUNT}; i++) {
    float radius = uLightPos[i].w;
    if (radius <= 0.0) continue;
    float falloff = clamp(1.0 - distance(world, uLightPos[i].xyz) / radius, 0.0, 1.0);
    sum += uLightCol[i] * falloff * falloff;
  }
  return sum;
}
vec3 applyFog(vec3 color, float depth) {
  return mix(color, uFog, smoothstep(uFogRange.x, uFogRange.y, depth));
}
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + 1.0), f.x), f.y);
}
`;

const actorVertex = `
attribute vec3 tint;
attribute float glow;
attribute float sway;
uniform float uTime;
uniform float uSeed;
uniform float uWobble;
varying vec3 vNormal2;
varying vec3 vWorld;
varying vec3 vLocal;
varying vec3 vTint;
varying float vGlow;
varying float vDepth;
void main() {
  vec3 p = position;
  p += normal * sin(uTime * 7.0 + uSeed + p.y * 5.0 + p.x * 3.0) * uWobble;
  p.y += sin(uTime * 11.0 + uSeed + abs(p.x) * 1.6) * sway;
  p.x += cos(uTime * 2.3 + uSeed + p.y * 1.1) * sway * 0.35;
  vec4 world = modelMatrix * vec4(p, 1.0);
  vec4 view = viewMatrix * world;
  vWorld = world.xyz;
  vLocal = position;
  vNormal2 = normalize(mat3(modelMatrix) * normal);
  vTint = tint;
  vGlow = glow;
  vDepth = -view.z;
  gl_Position = projectionMatrix * view;
}`;

const actorFragment = `
${lightingChunk}
uniform vec3 uFlashColor;
uniform float uFlash;
uniform float uDissolve;
uniform vec3 uDissolveColor;
uniform vec3 uStatus;
uniform float uGlowBoost;
uniform float uGlitch;
varying vec3 vNormal2;
varying vec3 vWorld;
varying vec3 vLocal;
varying vec3 vTint;
varying float vGlow;
varying float vDepth;
void main() {
  vec3 n = normalize(vNormal2);
  if (!gl_FrontFacing) n = -n;
  vec3 viewDir = normalize(cameraPosition - vWorld);
  float grain = noise2(vLocal.xy * 6.0 + vLocal.z * 4.0);
  if (uDissolve > 0.0 && grain < uDissolve * 1.1) discard;
  if (uGlitch > 0.0 && hash21(vec2(floor(vLocal.y * 9.0), floor(uTime * 24.0))) < uGlitch * 0.6) discard;
  float lambert = dot(n, normalize(vec3(-0.35, 0.85, 0.45))) * 0.5 + 0.5;
  float band = smoothstep(0.32, 0.4, lambert) * 0.55 + smoothstep(0.66, 0.78, lambert) * 0.45;
  vec3 color = vTint * mix(uShade, uLit, band);
  color += vTint * pointLights(vWorld);
  float rim = pow(1.0 - max(dot(n, viewDir), 0.0), 3.0);
  color += uRim * rim * 0.85;
  color = mix(color, vTint * (1.12 + uGlowBoost), vGlow);
  color += uStatus * (0.35 + rim);
  color = mix(color, uFlashColor, uFlash);
  if (uDissolve > 0.0) color += uDissolveColor * smoothstep(0.16, 0.0, grain - uDissolve * 1.1) * 2.4;
  gl_FragColor = vec4(applyFog(color, vDepth), 1.0);
}`;

export type ActorUniforms = ReturnType<typeof actorUniforms>;

function actorUniforms() {
  return {
    uSeed: { value: Math.random() * 20 },
    uWobble: { value: 0 },
    uFlashColor: { value: new THREE.Vector3(1.5, 1.4, 1.5) },
    uFlash: { value: 0 },
    uDissolve: { value: 0 },
    uDissolveColor: { value: new THREE.Vector3(1, 0.6, 0.8) },
    uStatus: { value: new THREE.Vector3() },
    uGlowBoost: { value: 0 },
    uGlitch: { value: 0 },
  };
}

export class ActorMaterial extends THREE.ShaderMaterial {
  readonly own: ActorUniforms;
  constructor(doubleSided = false) {
    const own = actorUniforms();
    super({
      uniforms: { ...shared, ...own },
      vertexShader: actorVertex,
      fragmentShader: actorFragment,
      side: doubleSided ? THREE.DoubleSide : THREE.FrontSide,
    });
    this.own = own;
  }
}

const plushVertex = `
varying vec2 vUv;
varying vec3 vNormal2;
varying vec3 vWorld;
varying float vDepth;
uniform float uTime;
uniform float uBend;
void main() {
  vUv = uv;
  vec3 p = position;
  p.x += uBend * p.y * p.y * 0.22;
  p.z += sin(uTime * 3.0 + p.y * 2.0) * 0.012;
  vec4 world = modelMatrix * vec4(p, 1.0);
  vec4 view = viewMatrix * world;
  vWorld = world.xyz;
  vNormal2 = normalize(mat3(modelMatrix) * normal);
  vDepth = -view.z;
  gl_Position = projectionMatrix * view;
}`;

const plushFragment = `
${lightingChunk}
uniform sampler2D uMap;
uniform vec3 uFlashColor;
uniform float uFlash;
uniform float uDissolve;
uniform vec3 uAura;
uniform float uSheen;
varying vec2 vUv;
varying vec3 vNormal2;
varying vec3 vWorld;
varying float vDepth;
void main() {
  vec4 art = texture2D(uMap, vUv);
  if (art.a < 0.5) discard;
  float grain = noise2(vUv * 60.0);
  if (uDissolve > 0.0 && grain < uDissolve * 1.1) discard;
  vec3 n = normalize(vNormal2);
  vec3 viewDir = normalize(cameraPosition - vWorld);
  if (dot(n, viewDir) < 0.0) n = -n;
  float lambert = dot(n, normalize(vec3(-0.45, 0.65, 0.6))) * 0.5 + 0.5;
  float band = smoothstep(0.25, 0.85, lambert);
  vec3 shade = mix(uShade, vec3(1.0), 0.45);
  vec3 color = art.rgb * mix(shade, uLit * 1.06, band);
  color += art.rgb * pointLights(vWorld) * 0.22;
  float rim = pow(1.0 - max(dot(n, viewDir), 0.0), 2.6);
  color += (uRim * 0.3 + uAura * 0.8) * rim * uSheen;
  color = mix(color, uFlashColor, uFlash);
  if (uDissolve > 0.0) color += vec3(1.0, 0.7, 0.9) * smoothstep(0.16, 0.0, grain - uDissolve * 1.1) * 2.0;
  gl_FragColor = vec4(applyFog(color, vDepth), 1.0);
}`;

const ghostFragment = `
uniform sampler2D uMap;
uniform vec3 uColor;
uniform float uAlpha;
varying vec2 vUv;
varying vec3 vWorld;
void main() {
  if (texture2D(uMap, vUv).a < 0.5) discard;
  float scan = 0.75 + 0.25 * sin(vWorld.y * 26.0);
  gl_FragColor = vec4(uColor * scan * uAlpha, 1.0);
}`;

export class PlushMaterial extends THREE.ShaderMaterial {
  readonly own;
  constructor(map: THREE.Texture) {
    const own = {
      uMap: { value: map },
      uBend: { value: 0 },
      uFlashColor: { value: new THREE.Vector3(1.4, 0.4, 0.5) },
      uFlash: { value: 0 },
      uDissolve: { value: 0 },
      uAura: { value: new THREE.Vector3() },
      uSheen: { value: 1 },
    };
    super({ uniforms: { ...shared, ...own }, vertexShader: plushVertex, fragmentShader: plushFragment, side: THREE.DoubleSide });
    this.own = own;
  }
}

const outlineVertex = `
uniform float uWidth;
varying vec2 vUv;
uniform float uTime;
uniform float uBend;
void main() {
  vUv = uv;
  vec3 p = position;
  p.x += uBend * p.y * p.y * 0.22;
  p.z += sin(uTime * 3.0 + p.y * 2.0) * 0.012;
  vec3 world = (modelMatrix * vec4(p, 1.0)).xyz;
  vec3 outward = normalize(mat3(modelMatrix) * normal);
  vec3 toCamera = normalize(cameraPosition - world);
  float facing = clamp(dot(outward, toCamera), -1.0, 1.0);
  world += outward * mix(1.0, 0.5, abs(facing)) * uWidth;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}`;

const outlineFragment = `
uniform vec3 uInk;
uniform float uDissolve;
uniform float uFlash;
uniform vec3 uFlashColor;
varying vec2 vUv;
void main() {
  if (uDissolve > 0.02) discard;
  gl_FragColor = vec4(mix(uInk, uFlashColor, uFlash * 0.5), 1.0);
}`;

export class OutlineMaterial extends THREE.ShaderMaterial {
  constructor(body: PlushMaterial, width = 0.05, ink: [number, number, number] = [0.11, 0.07, 0.17]) {
    super({ uniforms: { ...shared, ...body.own, uWidth: { value: width }, uInk: { value: new THREE.Vector3(...ink) } }, vertexShader: outlineVertex, fragmentShader: outlineFragment, side: THREE.BackSide });
  }
}

export class GhostMaterial extends THREE.ShaderMaterial {
  readonly own;
  constructor(map: THREE.Texture) {
    const own = {
      uMap: { value: map },
      uBend: { value: 0 },
      uColor: { value: new THREE.Vector3(1, 1, 1) },
      uAlpha: { value: 0 },
    };
    super({
      uniforms: { ...shared, ...own },
      vertexShader: plushVertex,
      fragmentShader: ghostFragment,
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.own = own;
  }
}

export class CrystalMaterial extends THREE.ShaderMaterial {
  constructor(body: PlushMaterial, strength = 1) {
    super({
      uniforms: { ...shared, uAura: body.own.uAura, uDissolve: body.own.uDissolve, uStrength: { value: strength } },
      transparent: true,
      depthWrite: false,
      vertexShader: `
varying vec3 vNormal2;
varying vec3 vWorld;
varying vec3 vLocal;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vLocal = position;
  vNormal2 = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * world;
}`,
      fragmentShader: `
uniform vec3 uAura;
uniform float uDissolve;
uniform float uStrength;
varying vec3 vNormal2;
varying vec3 vWorld;
varying vec3 vLocal;
void main() {
  vec3 n = normalize(vNormal2);
  vec3 viewDir = normalize(cameraPosition - vWorld);
  float rim = pow(1.0 - abs(dot(n, viewDir)), 2.4);
  float shine = pow(max(dot(n, normalize(vec3(-0.45, 0.8, 0.55))), 0.0), 60.0);
  float band = smoothstep(0.045, 0.02, abs(vLocal.y)) * 0.35;
  vec3 color = mix(vec3(0.72, 0.84, 1.0), vec3(1.0, 0.78, 0.92), n.y * 0.5 + 0.5) + uAura * 0.4 + shine;
  gl_FragColor = vec4(color, clamp(0.07 + rim * 0.85 + shine + band, 0.0, 1.0) * uStrength * (1.0 - uDissolve));
}`,
    });
  }
}
