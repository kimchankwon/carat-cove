import * as THREE from 'three';

export const LIGHTS = 8;
export const shared = {
  uTime: { value: 0 },
  uFocus: { value: new THREE.Vector3() },
  uPlayer: { value: new THREE.Vector3() },
  uRoll: { value: 0.0042 },
  uSun: { value: new THREE.Vector3(-0.4, 0.8, 0.4) },
  uLit: { value: new THREE.Vector3(1, 1, 1) },
  uShade: { value: new THREE.Vector3(0.6, 0.6, 0.8) },
  uFog: { value: new THREE.Vector3(0.7, 0.85, 1) },
  uFogRange: { value: new THREE.Vector2(34, 62) },
  uLeaf: { value: new THREE.Vector3(0.4, 0.75, 0.4) },
  uLeafTop: { value: new THREE.Vector3(0.6, 0.9, 0.5) },
  uSnow: { value: 0 },
  uNight: { value: 0 },
  uShadowPower: { value: 0.24 },
  uVeil: { value: 0 },
  uGrain: { value: 0 },
  uReach: { value: new THREE.Vector2(0.002, 0.004) },
  uLightPos: { value: Array.from({ length: LIGHTS }, () => new THREE.Vector4()) },
  uLightCol: { value: Array.from({ length: LIGHTS }, () => new THREE.Vector3()) },
};

const rollChunk = `
uniform vec3 uFocus;
uniform float uRoll;
vec4 roll(vec4 world) {
  float away = world.z - uFocus.z;
  world.y -= away * away * uRoll;
  return world;
}`;

const lightChunk = `
uniform vec3 uLit;
uniform vec3 uShade;
uniform vec3 uFog;
uniform vec2 uFogRange;
uniform vec3 uSun;
uniform float uNight;
uniform vec4 uLightPos[${LIGHTS}];
uniform vec3 uLightCol[${LIGHTS}];
vec3 lamps(vec3 world) {
  vec3 sum = vec3(0.0);
  for (int i = 0; i < ${LIGHTS}; i++) {
    float reach = max(uLightPos[i].w, 0.001);
    float fall = clamp(1.0 - distance(world, uLightPos[i].xyz) / reach, 0.0, 1.0);
    sum += uLightCol[i] * fall * fall;
  }
  return sum * uNight;
}
vec3 haze(vec3 color, float depth) { return mix(color, uFog, smoothstep(uFogRange.x, uFogRange.y, depth)); }
float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise2(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + 1.0), f.x), f.y);
}`;

const veilPlaceChunk = `
uniform vec3 uPlayer;
uniform float uVeil;
varying vec3 vScreen;
varying vec3 vVeil;
void veilFrom(vec4 clip) {
  vec4 view = viewMatrix * roll(vec4(uPlayer + vec3(0.0, 1.0, 0.0), 1.0));
  vec4 origin = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  vScreen = vec3(clip.xy / vec2(projectionMatrix[0][0], projectionMatrix[1][1]), clip.w);
  vVeil = vec3(view.xy, uVeil * smoothstep(0.0, 0.5, origin.z - uPlayer.z + (trait.y > 0.001 && trait.y < 0.02 ? 2.0 : 0.0)));
  vScreen.xy *= -view.z;
}`;

const veilChunk = `
uniform float uGrain;
varying vec3 vScreen;
varying vec3 vVeil;
float veil(float height) {
  float near = 1.0 - smoothstep(0.8, 2.1, distance(vScreen.xy / vScreen.z, vVeil.xy));
  float seen = 1.0 - 0.55 * near * vVeil.z * smoothstep(0.3, 0.8, height);
  if (seen > 0.995) return 1.0;
  vec2 cell = mod(floor(gl_FragCoord.xy), 4.0);
  vec2 block = floor(cell * 0.5);
  vec2 low = mod(cell, 2.0);
  float bayer = (4.0 * mod(low.x * 2.0 + low.y * 3.0, 4.0) + mod(block.x * 2.0 + block.y * 3.0, 4.0) + 0.5) / 16.0;
  if (uGrain > 0.5) { if (seen < bayer) discard; return 1.0; }
  return clamp(seen + (bayer - 0.5) * 0.25, 0.0, 1.0);
}`;

const placeChunk = `
attribute vec3 tint;
attribute vec3 trait;
uniform float uTime;
vec3 placed(vec3 p) {
  vec4 world = modelMatrix * instanceMatrix * vec4(p, 1.0);
  world.x += sin(uTime * 1.4 + world.x * 0.7 + world.z * 0.5) * trait.y * max(p.y, 0.0);
  return world.xyz;
}`;

export const propMaterial = new THREE.ShaderMaterial({
  alphaToCoverage: true,
  uniforms: shared,
  vertexShader: `
${rollChunk}
${placeChunk}
${veilPlaceChunk}
varying vec3 vNormal2; varying vec3 vWorld; varying vec3 vTint; varying vec3 vPaint; varying vec3 vTrait; varying float vDepth; varying float vRise;
void main() {
  vec3 world = placed(position);
  vec4 view = viewMatrix * roll(vec4(world, 1.0));
  vWorld = world;
  vNormal2 = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
  vTint = tint;
  vTrait = trait;
  vRise = position.y;
  #ifdef USE_INSTANCING_COLOR
  vPaint = instanceColor;
  #else
  vPaint = vec3(1.0);
  #endif
  vDepth = -view.z;
  gl_Position = projectionMatrix * view;
  veilFrom(gl_Position);
}`,
  fragmentShader: `
${lightChunk}
${veilChunk}
uniform vec3 uLeaf; uniform vec3 uLeafTop; uniform float uSnow;
varying vec3 vNormal2; varying vec3 vWorld; varying vec3 vTint; varying vec3 vPaint; varying vec3 vTrait; varying float vDepth; varying float vRise;
void main() {
  float seen = veil(vWorld.y);
  vec3 n = normalize(vNormal2);
  vec3 tint = vTint;
  if (vTrait.x > 1.5) tint *= vPaint;
  else if (vTrait.x > 0.5) tint = mix(uLeaf, uLeafTop, vTint.g) * (0.9 + vPaint.g * 0.12);
  float lambert = dot(n, uSun);
  float band = smoothstep(-0.12, 0.02, lambert) * 0.62 + smoothstep(0.42, 0.52, lambert) * 0.38;
  tint = mix(tint, vec3(0.96, 0.98, 1.0), uSnow * smoothstep(0.35, 0.55, n.y) * step(vTrait.z, 0.05));
  vec3 color = tint * mix(uShade, uLit, band);
  color += tint * lamps(vWorld);
  color = mix(color, vTint * (vTrait.x > 1.5 ? vPaint : vec3(1.0)) * 1.12, vTrait.z * mix(0.35, 1.0, uNight));
  gl_FragColor = vec4(haze(color, vDepth), seen);
}`,
});

export const outlineMaterial = new THREE.ShaderMaterial({
  alphaToCoverage: true,
  uniforms: shared,
  side: THREE.BackSide,
  vertexShader: `
${rollChunk}
${placeChunk}
${veilPlaceChunk}
attribute vec3 hull;
uniform vec2 uReach;
varying float vDepth; varying vec3 vWorld;
void main() {
  vWorld = placed(position);
  vec4 view = viewMatrix * roll(vec4(vWorld, 1.0));
  vec4 clip = projectionMatrix * view;
  vec2 outward = (mat3(viewMatrix) * mat3(instanceMatrix) * hull).xy;
  float size = length(outward);
  if (size > 0.0001) clip.xy += outward / size * uReach * clip.w;
  clip.z += 0.0004 * clip.w;
  vDepth = -view.z;
  gl_Position = clip;
  veilFrom(clip);
}`,
  fragmentShader: `
${lightChunk}
${veilChunk}
varying float vDepth; varying vec3 vWorld;
void main() { float seen = veil(vWorld.y); gl_FragColor = vec4(haze(vec3(0.2, 0.13, 0.24) * mix(1.0, 0.6, uNight), vDepth), seen); }`,
});

const nearby = { ...shared, uVeil: { value: 0 } };
export const heldMaterial = new THREE.ShaderMaterial({ alphaToCoverage: true, uniforms: nearby, vertexShader: propMaterial.vertexShader, fragmentShader: propMaterial.fragmentShader });
export const heldOutline = new THREE.ShaderMaterial({ alphaToCoverage: true, uniforms: nearby, side: THREE.BackSide, vertexShader: outlineMaterial.vertexShader, fragmentShader: outlineMaterial.fragmentShader });

export const shadowMaterial = new THREE.ShaderMaterial({
  uniforms: shared,
  transparent: true,
  depthWrite: false,
  stencilWrite: true,
  stencilRef: 1,
  stencilFunc: THREE.NotEqualStencilFunc,
  stencilZPass: THREE.ReplaceStencilOp,
  side: THREE.DoubleSide,
  vertexShader: `
${rollChunk}
${placeChunk}
uniform vec3 uSun;
void main() {
  vec3 world = placed(position);
  world.xz -= uSun.xz / max(uSun.y, 0.3) * max(world.y, 0.0);
  world.y = 0.035;
  gl_Position = projectionMatrix * viewMatrix * roll(vec4(world, 1.0));
}`,
  fragmentShader: `uniform float uShadowPower; void main() { gl_FragColor = vec4(0.13, 0.12, 0.32, uShadowPower); }`,
});

export const groundMaterial = (map: THREE.Texture) => new THREE.ShaderMaterial({
  uniforms: { ...shared, uMap: { value: map }, uGrid: { value: 0 }, uGrassLow: { value: new THREE.Vector3() }, uGrassTop: { value: new THREE.Vector3() }, uWide: { value: new THREE.Vector2(144, 112) } },
  vertexShader: `
${rollChunk}
varying vec3 vWorld; varying float vDepth;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vec4 view = viewMatrix * roll(world);
  vDepth = -view.z;
  gl_Position = projectionMatrix * view;
}`,
  fragmentShader: `
${lightChunk}
uniform sampler2D uMap; uniform vec3 uGrassLow; uniform vec3 uGrassTop; uniform float uGrid; uniform float uSnow; uniform vec2 uWide;
varying vec3 vWorld; varying float vDepth;
void main() {
  vec2 at = vWorld.xz;
  vec4 map = texture2D(uMap, at / uWide);
  float grain = noise2(at * 2.3);
  vec2 cell = at * 1.15;
  vec2 tri = fract(cell) - 0.5;
  float odd = step(0.5, hash21(floor(cell)));
  float tuft = smoothstep(0.03, 0.0, abs(tri.x) * 1.7 + tri.y * 0.9 - 0.05) * smoothstep(-0.19, -0.16, tri.y) * odd;
  float patchy = smoothstep(0.35, 0.65, noise2(at * 0.16));
  vec3 grass = mix(uGrassLow, uGrassTop, patchy * 0.6 + 0.2);
  grass = mix(grass, uGrassTop * 1.06, tuft * 0.55);
  grass = mix(grass, vec3(0.93, 0.96, 1.0) - tuft * 0.05, uSnow);
  vec3 sand = mix(vec3(0.98, 0.9, 0.72), vec3(1.0, 0.95, 0.82), patchy) - smoothstep(0.86, 0.9, noise2(at * 7.0)) * 0.06;
  float sandEdge = smoothstep(0.46, 0.54, map.b + (grain - 0.5) * 0.18);
  vec3 color = mix(grass, sand, sandEdge);
  color = mix(color, grass * 0.86, smoothstep(0.36, 0.46, map.b + (grain - 0.5) * 0.18) * (1.0 - sandEdge));
  float path = map.g + (grain - 0.5) * 0.22;
  float on = smoothstep(0.46, 0.52, path);
  float kind = floor(map.a * 3.0 + 0.5);
  vec2 brick = vec2(at.x * 1.0 + step(0.5, fract(at.y * 0.5)) * 0.5, at.y);
  vec2 joint = abs(fract(brick) - 0.5);
  float mortar = smoothstep(0.43, 0.47, max(joint.x, joint.y));
  vec3 dirt = vec3(0.87, 0.71, 0.52) + (grain - 0.5) * 0.07;
  vec3 bricks = mix(mix(vec3(0.97, 0.79, 0.79), vec3(0.93, 0.7, 0.72), hash21(floor(brick))), vec3(0.99, 0.92, 0.9), mortar);
  vec3 cloud = mix(vec3(0.66, 0.74, 0.9), vec3(0.76, 0.82, 0.95), hash21(floor(brick) + 3.0)) + mortar * 0.12;
  vec3 paved = kind < 1.5 ? dirt : kind < 2.5 ? bricks : cloud;
  color = mix(color, color * 0.84, smoothstep(0.34, 0.44, path) * (1.0 - on));
  color = mix(color, paved, on);
  float wet = 1.0 - smoothstep(0.5, 0.545, map.r);
  color = mix(color, color * vec3(0.82, 0.8, 0.84), wet);
  color = color * uLit + color * lamps(vWorld);
  vec2 line = abs(fract(at) - 0.5);
  color = mix(color, vec3(1.0), uGrid * smoothstep(0.46, 0.49, max(line.x, line.y)) * 0.4);
  gl_FragColor = vec4(haze(color, vDepth), 1.0);
}`,
});

export const waterMaterial = (map: THREE.Texture) => new THREE.ShaderMaterial({
  uniforms: { ...shared, uMap: { value: map }, uWide: { value: new THREE.Vector2(144, 112) } },
  vertexShader: `
${rollChunk}
varying vec3 vWorld; varying float vDepth;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vec4 view = viewMatrix * roll(world);
  vDepth = -view.z;
  gl_Position = projectionMatrix * view;
}`,
  fragmentShader: `
${lightChunk}
uniform sampler2D uMap; uniform float uTime; uniform vec2 uWide;
varying vec3 vWorld; varying float vDepth;
void main() {
  vec2 at = vWorld.xz;
  vec2 uv = at / uWide;
  float shore = 0.5 - texture2D(uMap, clamp(uv, 0.002, 0.998)).r;
  vec2 out2 = max(max(-at, at - uWide), 0.0);
  shore += length(out2) * 0.06;
  float swell = noise2(at * 0.5 + vec2(uTime * 0.25, uTime * 0.12));
  vec3 color = mix(vec3(0.5, 0.86, 0.9), vec3(0.3, 0.62, 0.86), smoothstep(0.02, 0.42, shore + (swell - 0.5) * 0.08));
  float beat = shore * 26.0 - uTime * 0.55 + swell * 1.2;
  float foam = smoothstep(0.82, 0.92, fract(beat)) * smoothstep(0.15, 0.03, shore);
  foam = max(foam, smoothstep(0.034, 0.024, shore + (swell - 0.5) * 0.02));
  float glint = smoothstep(0.77, 0.8, noise2(at * vec2(1.1, 2.6) + vec2(uTime * 0.35, -uTime * 0.2))) * 0.35;
  color = mix(color, vec3(1.0), foam * 0.85 + glint * (1.0 - foam));
  color = color * mix(uLit, vec3(1.0), 0.12) + color * lamps(vWorld) * 0.8;
  gl_FragColor = vec4(haze(color, vDepth), 1.0);
}`,
});

export class FigureMaterial extends THREE.ShaderMaterial {
  constructor(map: THREE.Texture) {
    super({
      alphaToCoverage: true,
      uniforms: { ...shared, uArt: { value: map }, uBend: { value: 0 }, uIndoors: { value: 0 } },
      vertexShader: `
${rollChunk}
uniform float uBend; uniform float uTime;
varying vec2 vUv; varying vec3 vNormal2; varying vec3 vWorld; varying float vDepth;
void main() {
  vUv = uv;
  vec3 p = position;
  p.x += uBend * p.y * p.y * 0.2;
  vec4 world = modelMatrix * vec4(p, 1.0);
  vWorld = world.xyz;
  vNormal2 = normalize(mat3(modelMatrix) * normal);
  vec3 foot = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  float away = foot.z - uFocus.z;
  world.y -= away * away * uRoll;
  vec4 view = viewMatrix * world;
  vDepth = -view.z;
  gl_Position = projectionMatrix * view;
}`,
      fragmentShader: `
${lightChunk}
uniform sampler2D uArt;
varying vec2 vUv; varying vec3 vNormal2; varying vec3 vWorld; varying float vDepth;
void main() {
  vec4 art = texture2D(uArt, vUv);
  float alpha = clamp((art.a - 0.5) / max(fwidth(art.a), 0.0001) + 0.5, 0.0, 1.0);
  if (alpha < 0.05) discard;
  float lambert = dot(normalize(vNormal2), normalize(vec3(uSun.x, 0.7, 0.7)));
  vec3 color = art.rgb / max(art.a, 0.4) * mix(mix(uShade, uLit, 0.72), mix(uLit, vec3(1.0), 0.25), smoothstep(0.1, 0.75, lambert));
  color += art.rgb * lamps(vWorld) * 0.7;
  gl_FragColor = vec4(haze(color, vDepth), alpha);
}`,
    });
  }
}
