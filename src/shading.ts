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
  uCloud: { value: 0 },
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

const cloudChunk = `
uniform float uCloud;
varying float vCloud;
float puff(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  vec4 n = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1.0, 0.0), vec2(127.1, 311.7)), dot(i + vec2(0.0, 1.0), vec2(127.1, 311.7)), dot(i + 1.0, vec2(127.1, 311.7)))) * 43758.5453);
  return mix(mix(n.x, n.y, f.x), mix(n.z, n.w, f.x), f.y);
}
float cloudAt(vec2 at, float time) {
  vec2 p = at * 0.062 + vec2(time * 0.021, time * 0.008);
  return uCloud * smoothstep(0.5, 0.72, puff(p) * 0.72 + puff(p * 2.3 + 7.0) * 0.28);
}`;

const lightChunk = `
varying float vCloud;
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
  return (1.0 - exp(-sum * 1.25)) * uNight * 0.92;
}
vec3 kindled(vec3 light, vec3 glow) { return light * (1.0 - 0.72 * max(glow.r, max(glow.g, glow.b))) + glow; }
vec3 haze(vec3 color, float depth) { return mix(color, uFog, smoothstep(uFogRange.x, uFogRange.y, depth)); }
vec3 sunned() { return mix(uLit, uLit * vec3(0.74, 0.79, 0.9), vCloud); }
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
  float gust = 0.55 + 1.1 * smoothstep(0.1, 0.95, 0.5 + 0.5 * sin(world.x * 0.11 + world.z * 0.06 - uTime * 0.55));
  world.x += (sin(uTime * 1.4 + world.x * 0.7 + world.z * 0.5) + gust * 0.5) * gust * trait.y * max(p.y, 0.0);
  return world.xyz;
}`;

export const propMaterial = new THREE.ShaderMaterial({
  alphaToCoverage: true,
  uniforms: shared,
  vertexShader: `
${rollChunk}
${placeChunk}
${veilPlaceChunk}
${cloudChunk}
varying vec3 vNormal2; varying vec3 vWorld; varying vec3 vTint; varying vec3 vPaint; varying vec3 vTrait; varying float vDepth; varying float vRise;
void main() {
  vec3 world = placed(position);
  vec4 view = viewMatrix * roll(vec4(world, 1.0));
  vWorld = world;
  vCloud = cloudAt(world.xz, uTime);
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
  band *= 1.0 - vCloud * 0.55;
  vec3 fill = uShade * mix(vec3(0.97, 0.98, 0.86), vec3(1.05, 1.05, 1.08), n.y * 0.5 + 0.5);
  vec3 color = tint * kindled(mix(fill, uLit, band), lamps(vWorld));
  color *= 1.0 - 0.26 * (1.0 - smoothstep(0.0, 0.85, vWorld.y)) * (1.0 - max(n.y, 0.0));
  float edge = 1.0 - max(dot(n, normalize(cameraPosition - vWorld)), 0.0);
  color += tint * uLit * smoothstep(0.62, 0.9, edge) * smoothstep(-0.1, 0.5, lambert) * 0.2 * (1.0 - vCloud);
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
${cloudChunk}
attribute vec3 hull;
uniform vec2 uReach;
varying float vDepth; varying vec3 vWorld;
void main() {
  vWorld = placed(position);
  vCloud = 0.0;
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
uniform float uTime;
${cloudChunk}
varying vec3 vWorld; varying float vDepth;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vCloud = cloudAt(world.xz, uTime);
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
  float chance = hash21(floor(cell) + 11.0);
  tri.x += (chance - 0.5) * 0.4;
  float low = tri.y - 0.1;
  float blades = min(min(abs(tri.x + low * 0.05), abs(tri.x - 0.075 - low * 0.55 * -1.0)), abs(tri.x + 0.075 - low * 0.55));
  float tuft = smoothstep(0.034, 0.016, blades + (0.1 - tri.y) * 0.06) * smoothstep(-0.13, -0.09, tri.y) * smoothstep(0.11, 0.08, tri.y) * odd;
  float speck = smoothstep(0.052, 0.034, length(tri - vec2(0.12, -0.02))) * step(0.93, chance);
  float patchy = smoothstep(0.35, 0.65, noise2(at * 0.16));
  vec3 grass = mix(uGrassLow, uGrassTop, patchy * 0.6 + 0.2);
  grass = mix(grass, uGrassLow * 0.86, tuft * 0.5);
  grass = mix(grass, vec3(1.0, 0.98, 0.93), speck * 0.8 * (1.0 - uSnow));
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
  color *= kindled(sunned(), lamps(vWorld));
  vec2 line = abs(fract(at) - 0.5);
  color = mix(color, vec3(1.0), uGrid * smoothstep(0.46, 0.49, max(line.x, line.y)) * 0.4);
  gl_FragColor = vec4(haze(color, vDepth), 1.0);
}`,
});

export const waterMaterial = (map: THREE.Texture) => new THREE.ShaderMaterial({
  uniforms: { ...shared, uMap: { value: map }, uWide: { value: new THREE.Vector2(144, 112) } },
  vertexShader: `
${rollChunk}
uniform float uTime;
${cloudChunk}
varying vec3 vWorld; varying float vDepth;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vCloud = cloudAt(world.xz, uTime);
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
  vec2 speck = at * 3.1 + vec2(swell * 1.6, uTime * 0.1);
  float star = hash21(floor(speck));
  float twinkle = smoothstep(0.3, 0.05, length(fract(speck) - 0.5)) * step(0.955, star) * pow(0.5 + 0.5 * sin(uTime * 2.2 + star * 900.0), 4.0) * smoothstep(0.03, 0.12, shore);
  color = mix(color, vec3(1.0), foam * 0.85 + glint * (1.0 - foam));
  color *= kindled(mix(sunned(), vec3(1.0), 0.12), lamps(vWorld) * 0.8);
  color += uLit * twinkle * (0.55 + 0.35 * uNight) * (1.0 - vCloud);
  gl_FragColor = vec4(haze(color, vDepth), 1.0);
}`,
});

export const roomLight = { uBeam: { value: new THREE.Vector4(0, 0, 0, 0) }, uSpan: { value: new THREE.Vector2(12, 9) } };

export const roomMaterial = (color: number, floor?: THREE.Texture) => new THREE.ShaderMaterial({
  uniforms: { ...shared, ...roomLight, uPaint: { value: new THREE.Color(color) }, uBoards: { value: floor ?? null }, uFloor: { value: floor ? 1 : 0 } },
  vertexShader: `
varying vec3 vWorld; varying vec3 vNormal2; varying float vCloud;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vNormal2 = normal;
  vCloud = 0.0;
  gl_Position = projectionMatrix * viewMatrix * world;
}`,
  fragmentShader: `
${lightChunk}
uniform vec3 uPaint; uniform sampler2D uBoards; uniform float uFloor; uniform vec4 uBeam; uniform vec2 uSpan;
varying vec3 vWorld; varying vec3 vNormal2;
float pane(float x, vec2 at) {
  float u = at.x - x - uBeam.w * at.y;
  float across = smoothstep(0.88, 0.74, abs(u)) * smoothstep(0.03, 0.08, abs(u));
  return across * smoothstep(1.2, 1.35, at.y) * smoothstep(3.95, 3.7, at.y) * smoothstep(0.03, 0.08, abs(at.y - 2.55));
}
void main() {
  vec3 color = uPaint;
  if (uFloor > 0.5) color *= texture2D(uBoards, vWorld.xz / 4.0).rgb;
  float up = max(vNormal2.y, 0.0);
  float corner = min(min(vWorld.x, uSpan.x - vWorld.x), vWorld.z);
  float hush = up > 0.5 ? smoothstep(-0.3, 1.5, corner) : min(smoothstep(-0.5, 1.6, vWorld.y), abs(vNormal2.x) > 0.5 ? smoothstep(-0.3, 1.8, vWorld.z) : smoothstep(-0.4, 1.8, corner));
  color *= mix(0.8, 1.0, hush);
  vec3 light = uLit;
  if (up > 0.5) light += uBeam.rgb * (pane(uSpan.x * 0.32, vWorld.xz) + pane(uSpan.x * 0.72, vWorld.xz));
  gl_FragColor = vec4(color * kindled(light, lamps(vWorld)), 1.0);
}`,
});

export class FigureMaterial extends THREE.ShaderMaterial {
  constructor(map: THREE.Texture) {
    super({
      alphaToCoverage: true,
      uniforms: { ...shared, uArt: { value: map }, uBend: { value: 0 }, uUpright: { value: 1 }, uIndoors: { value: 0 } },
      vertexShader: `
${rollChunk}
uniform float uBend; uniform float uUpright; uniform float uTime;
${cloudChunk}
varying vec2 vUv; varying vec3 vNormal2; varying vec3 vWorld; varying float vDepth;
void main() {
  vUv = uv;
  vec3 p = position;
  p.x += uBend * p.y * p.y * 0.2;
  vec4 world = modelMatrix * vec4(p, 1.0);
  vWorld = world.xyz;
  vNormal2 = normalize(mat3(modelMatrix) * normal);
  vCloud = cloudAt(modelMatrix[3].xz, uTime);
  vec3 foot = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  float away = foot.z - uFocus.z;
  world.y -= away * away * uRoll;
  vec4 view = viewMatrix * world;
  vDepth = -view.z;
  gl_Position = projectionMatrix * view;
  float closer = min((foot.z - cameraPosition.z) / (world.z - cameraPosition.z), 1.0);
  vec4 upright = projectionMatrix * viewMatrix * vec4(mix(cameraPosition, world.xyz, closer), 1.0);
  gl_Position.z = mix(gl_Position.z, upright.z / upright.w * gl_Position.w, uUpright);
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
  vec3 light = mix(mix(uShade, uLit, 0.72), mix(uLit, vec3(1.0), 0.25), smoothstep(0.1, 0.75, lambert) * (1.0 - vCloud * 0.5));
  light = mix(light, vec3(1.0, 0.97, 0.98), 0.2 * uNight);
  vec3 color = art.rgb / max(art.a, 0.4) * kindled(light, lamps(vWorld) * 0.95);
  gl_FragColor = vec4(haze(color, vDepth), alpha);
}`,
    });
  }
}
