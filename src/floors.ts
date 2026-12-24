import { lightingChunk, RIPPLE_COUNT } from './shading';

const helpers = `
float line(float d, float w){ return smoothstep(w, w * 0.45, abs(d)); }
float fill(float d){ return smoothstep(0.03, -0.03, d); }
float heartShape(vec2 p){ p.y = -p.y; p.x = abs(p.x); p.y += 0.5; return p.y + p.x > 1.0 ? length(p - vec2(0.25, 0.75)) - 0.3535 : sqrt(min(dot(p - vec2(0.0, 1.0), p - vec2(0.0, 1.0)), dot(p - 0.5 * max(p.x + p.y, 0.0), p - 0.5 * max(p.x + p.y, 0.0)))) * sign(p.x - p.y); }
float boxShape(vec2 p, vec2 b){ vec2 q = abs(p) - b; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0); }
float arrowShape(vec2 p){ float head = max(abs(p.y) + p.x - 1.5, -p.x + 0.3); return min(head, boxShape(p + vec2(0.55, 0.0), vec2(0.95, 0.42))); }
vec2 spin(vec2 p, float a){ float c = cos(a), s = sin(a); return mat2(c, s, -s, c) * p; }
float starShape(vec2 p, float r){ float a = atan(p.x, -p.y); return length(p) - r * (0.72 + 0.28 * cos(a * 5.0)); }
`;

const MOTIFS = [
  `vec2 g = p / 3.2; vec2 cell = floor(g); vec2 f = fract(g) - 0.5; float d = abs(f.x) + abs(f.y);
   float facet = step(0.0, f.x) * 0.5 + step(0.0, f.y) * 0.25; vec3 gem = mix(uTile, uAccent, facet);
   color = mix(uBase, gem, fill(d - 0.4) * 0.55); mark = line(d - 0.4, 0.022) + line(d - 0.22, 0.014) * step(d, 0.4) + (line(f.x, 0.01) + line(f.y, 0.01)) * step(0.22, d) * step(d, 0.4);
   color = mix(color, vec3(1.0), mark * 0.55);`,
  `float a = atan(p.y - 2.0, p.x); float ray = step(0.5, fract(a / 6.2832 * 18.0 + uTime * 0.012)); color = mix(uBase, uTile, ray * 0.42);
   float r = length(p - vec2(0.0, 2.0)); color = mix(color, uAccent, fill(r - 3.0) * 0.6); mark = line(r - 3.0, 0.12) + line(r - 3.5, 0.06); color = mix(color, vec3(1.0), mark * 0.8);`,
  `vec2 g = p / vec2(4.0, 3.0); float row = floor(g.y); g.x += mod(row, 2.0) * 0.5; vec2 cell = floor(g); vec2 f = (fract(g) - 0.5) * vec2(4.0, 3.0); f = spin(f, (hash21(cell) - 0.5) * 0.5);
   float card = boxShape(f, vec2(1.35, 0.92)); float inside = fill(card); color = mix(uBase, uTile, inside * 0.82);
   float flap = f.y + 0.92 - (1.35 - abs(f.x)) * 0.72; mark = line(flap, 0.05) * inside; color = mix(color, uBase * 0.82, mark);
   color = mix(color, uEdge, fill(heartShape((f - vec2(0.0, 0.18)) / 0.62)) * inside);
   float stripe = step(0.5, fract((f.x + f.y) * 1.4)); color = mix(color, mix(uAccent, uEdge, stripe), line(card + 0.1, 0.09) * 0.7);`,
  `vec2 g = floor(p / 1.6); float check = mod(g.x + g.y, 2.0); color = mix(uBase, uBase * 1.17, check);
   float bandY = abs(p.y + 0.4); float strip = fill(bandY - 2.0); color = mix(color, vec3(0.15, 0.16, 0.2), strip * 0.8);
   vec2 hole = vec2(fract(p.x / 1.3 + uTime * 0.12) - 0.5, (bandY - 1.62) / 1.3); color = mix(color, uTile, fill(boxShape(hole, vec2(0.17, 0.11)) * 1.3));
   float frameX = fract(p.x / 5.2 + uTime * 0.03); vec3 bars = frameX < 0.2 ? uTile : frameX < 0.4 ? uAccent : frameX < 0.6 ? vec3(0.27, 0.72, 0.5) : frameX < 0.8 ? vec3(0.93, 0.46, 0.52) : vec3(0.4, 0.62, 0.95);
   color = mix(color, bars, fill(bandY - 1.12) * 0.68); mark = line(bandY - 2.0, 0.08); color = mix(color, uTile, mark);`,
  `float shore = p.y + 1.2 + sin(p.x * 0.42) * 0.9 + sin(p.x * 0.9 + uTime * 0.6) * 0.28 + sin(uTime * 0.7) * 0.7; float w = noise2(p * vec2(0.7, 1.4) + uTime * 0.22);
   color = uBase * (0.95 + 0.08 * noise2(p * 5.0)); color = mix(color, uBase * 0.82, fill(shore - 0.9)); float sea = fill(shore); vec3 water = mix(uTile * 0.88, uTile * 1.16, w); water = mix(water, vec3(1.0), smoothstep(0.71, 0.74, w) * 0.45); color = mix(color, water, sea);
   mark = line(shore, 0.17) + line(shore + 0.75 + w * 0.3, 0.07) * 0.6; color = mix(color, uAccent, clamp(mark, 0.0, 1.0));`,
  `float r = length(p * vec2(1.0, 1.15)); float ringIndex = floor(r / 1.5); float on = mod(ringIndex, 2.0); color = mix(uBase, uTile, on * 0.5); float pulse = line(r - mod(uTime * 5.2, 18.0), 0.9); color += uTile * pulse * 0.2;
   vec2 f = fract(p / 1.9) - 0.5; float tint = hash21(floor(p / 1.9)); vec2 q = spin(f, tint * 6.28); float bit = boxShape(q - vec2(0.15, 0.1), vec2(0.1, 0.045)); color = mix(color, tint > 0.5 ? uAccent : vec3(1.0), fill(bit * 2.0) * step(0.45, tint)); mark = line(fract(r / 1.5) - 0.02, 0.05);`,
  `float a = atan(p.y, p.x); float r = length(p); float wedge = step(0.5, fract(a / 6.2832 * 8.0)); color = mix(uBase, uTile, wedge * 0.62); float shade = noise2(p * 0.5 + uTime * 0.1); color *= 0.96 + shade * 0.08;
   color = mix(color, uAccent, fill(r - 1.6)); mark = line(r - 1.6, 0.12) + line(r - 6.6, 0.18); color = mix(color, vec3(1.0), clamp(mark, 0.0, 1.0));`,
  `float row = floor(p.y / 1.15); float x = p.x + hash21(vec2(row, 2.0)) * 7.0; float plank = floor(x / 4.6); vec2 f = vec2(fract(x / 4.6), fract(p.y / 1.15)); color = uBase * (0.9 + 0.2 * hash21(vec2(plank, row))) * (0.96 + 0.07 * noise2(vec2(x * 0.7, p.y * 9.0)));
   mark = max(smoothstep(0.05, 0.02, f.y), smoothstep(0.012, 0.004, f.x)); color *= 1.0 - mark * 0.32; float rug = length(p * vec2(0.72, 1.0)); color = mix(color, uTile, fill(rug - 4.6) * 0.75); color = mix(color, uEdge * 0.95, line(rug - 4.1, 0.13) + line(rug - 2.6, 0.08));
   vec2 pane = abs(spin(p - vec2(-6.0, -2.0), 0.3)); float glass = fill(boxShape(pane - vec2(0.95, 1.1), vec2(0.8, 0.95))); color = mix(color, uAccent, glass * 0.42);`,
  `float vein = abs(noise2(p * 0.45 + noise2(p * 0.9) * 1.6) - 0.5); color = uBase * (0.88 + 0.26 * noise2(p * 0.7)); mark = smoothstep(0.03, 0.0, vein); color = mix(color, uTile, mark * 0.65);
   for (int k = 0; k < 2; k++) { vec2 g = p / 2.7 + float(k) * 3.7; vec2 cell = floor(g); vec2 f = fract(g) - 0.5 - (vec2(hash21(cell), hash21(cell + 9.0)) - 0.5) * 0.5; f = spin(f, hash21(cell + 4.0) * 6.28); float petal = length(f * vec2(1.0, 1.7) + vec2(0.0, f.x * f.x * 3.0)) - 0.13; color = mix(color, uAccent * (0.72 + 0.3 * hash21(cell + 2.0)), fill(petal * 3.0) * step(0.3, hash21(cell + 1.0))); }`,
  `color = uBase * (0.95 + 0.08 * noise2(p * 3.0)); float mid = abs(p.x); color = mix(color, uAccent, fill(mid - 0.13) * step(0.45, fract(p.y / 2.2))); float lane = step(0.0, p.x); vec2 q = vec2(abs(p.x) - 6.0, p.y); q.y = mod(q.y + 2.6, 5.2) - 2.6;
   float arrow = arrowShape(q / 1.45); float beat = 0.55 + 0.45 * step(0.5, fract(uTime * 0.9 + lane * 0.5)); mark = fill(arrow) * beat; color = mix(color, uTile, mark * 0.8); float curb = fill(uHalf.y - 0.9 - abs(p.y)); color = mix(color, mod(floor(p.x / 1.3), 2.0) > 0.5 ? uTile : uAccent, curb * 0.7);`,
  `color = uBase * (step(0.5, fract((p.x + p.y) / 4.4)) * 0.11 + 0.95); vec2 q = p - vec2(0.0, 0.2); float d = abs(q.x) * 0.72 + abs(q.y); float dirt = fill(abs(d - 4.9) - 0.85); color = mix(color, uAccent * 0.98, dirt); mark = line(d - 4.9, 0.09); color = mix(color, vec3(1.0), mark);
   vec2 b = vec2(abs(q.x) - 6.8, q.y); vec2 c = vec2(q.x, abs(q.y) - 4.9); float plate = min(abs(b.x) * 0.72 + abs(b.y), abs(c.x) * 0.72 + abs(c.y)) - 0.62; color = mix(color, uTile, fill(plate)); float mound = length(q) - 1.35; color = mix(color, uAccent, fill(mound)); color = mix(color, vec3(1.0), fill(boxShape(q, vec2(0.5, 0.12))));`,
  `vec2 g = p / 2.5; float row = floor(g.y); g.x += mod(row, 2.0) * 0.5; vec2 cell = floor(g); vec2 f = fract(g) - 0.5; float tone = hash21(cell); color = mix(uBase, uTile, 0.18 + 0.12 * step(0.5, fract(g.x * 0.5 + row * 0.25))); float size = 0.6 + 0.08 * uBeat; float h = heartShape(f / size); color = mix(color, tone > 0.6 ? uAccent : tone > 0.3 ? uTile : vec3(1.0), fill(h) * 0.72); mark = line(h, 0.05); color = mix(color, vec3(1.0), mark * 0.7);`,
  `vec2 q = spin(p, 0.42); float band = step(0.5, fract(q.x / 5.2)); color = mix(uBase, uBase * 1.32, band); for (int k = 0; k < 6; k++) { float at = float(k) * 1.7 - 4.25; float shake = sin(q.x * 2.6 + uTime * (15.0 + float(k) * 2.0)) * 0.09 * (0.25 + uBeat); float s = line(q.y - at - shake, 0.05 + float(k) * 0.009); mark = max(mark, s); } color = mix(color, uAccent, mark * 0.85);
   float bolt = boxShape(vec2(mod(q.x + 2.6, 5.2) - 2.6, q.y - 6.1), vec2(1.6, 0.35)); color = mix(color, uTile, (fill(bolt) + fill(boxShape(vec2(mod(q.x, 5.2) - 2.6, q.y + 6.1), vec2(1.6, 0.35)))) * 0.75);`,
  `float r = length(p); float a = atan(p.y, p.x); float crack = abs(noise2(p * 0.85 + noise2(p * 1.8)) - 0.5); color = uBase * (0.88 + 0.22 * noise2(p * 1.2)); float heat = 0.75 + 0.25 * sin(uTime * 2.4 + r); float ray = fill((abs(fract(a / 6.2832 * 14.0) - 0.5) - 0.24) * r * 0.45) * step(3.1, r) * smoothstep(6.5, 3.1, r); color = mix(color, uTile, ray * 0.72);
   color = mix(color, uTile, fill(r - 2.6) * 0.92); mark = smoothstep(0.035, 0.0, crack) * step(2.7, r); color = mix(color, uAccent * 1.25, mark * heat); color = mix(color, uAccent, line(r - 2.6, 0.12));`,
  `vec2 g = spin(p, 0.6) / 0.72; vec2 f = fract(g) - 0.5; float fade = smoothstep(-9.0, 9.0, p.x + p.y); color = mix(uBase, uBase * 1.2, noise2(p * 0.4)); color = mix(color, uTile, fill((length(f) - 0.46 * fade) * 0.72) * 0.55); vec2 q = spin(p, -0.5); float staff = abs(q.y); color = mix(color, uBase * 0.8, fill(staff - 0.42) * step(abs(q.x), 7.4)); color = mix(color, uTile, fill(staff - 0.55) * step(6.2, abs(q.x)) * step(abs(q.x), 8.2) * 0.45); mark = line(staff - 0.42, 0.07) * step(abs(q.x), 7.4); color = mix(color, uTile, mark * 0.35);`,
  `float r = length(p * vec2(0.82, 1.0)); float a = atan(p.y, p.x) + uTime * 0.5; float groove = 0.5 + 0.5 * sin(r * 14.0); color = mix(uBase, uBase * 0.88, groove); float shine = pow(abs(cos(a * 1.0)), 18.0); color += vec3(0.16, 0.14, 0.2) * shine; color = mix(color, uAccent, fill(r - 2.7)); color = mix(color, uTile, fill(r - 1.7)); color = mix(color, uBase * 0.7, fill(r - 0.35));
   float bars = floor(a / 6.2832 * 40.0); float level = 5.6 + 1.3 * hash21(vec2(bars, floor(uTime * 5.0))); color = mix(color, uTile, step(5.6, r) * step(r, level) * step(0.22, fract(a / 6.2832 * 40.0)) * 0.72); mark = line(r - 2.7, 0.09) + line(r - 5.5, 0.06); color = mix(color, vec3(1.0), clamp(mark, 0.0, 1.0) * 0.8);`,
  `float grade = smoothstep(-uHalf.x, uHalf.x, p.x + sin(p.y * 0.6 + uTime * 0.2)); color = mix(uTile * 0.86, uAccent * 0.92, grade); float r = length(p); float a = atan(p.y, p.x); float seat = 6.2832 / 13.0; float at = (floor(a / seat) + 0.5) * seat; vec2 q = spin(p, at) - vec2(7.2, 0.0); float gem = abs(q.x) + abs(q.y) * 1.3 - 0.62; color = mix(color, vec3(1.0), fill(gem) * (0.55 + 0.45 * uBeat)); mark = line(r - 5.4, 0.07) + line(r - 9.0, 0.07);
   float one = min(boxShape(p - vec2(-1.9, 0.0), vec2(0.48, 2.3)), boxShape(spin(p - vec2(-2.4, -1.8), 0.7), vec2(0.8, 0.36))); float seven = min(boxShape(p - vec2(1.3, -1.92), vec2(1.6, 0.42)), boxShape(spin(p - vec2(1.62, 0.32), -0.36), vec2(0.45, 2.15))); float digits = min(one, seven); color = mix(color, vec3(1.0), fill(digits) * 0.4); color = mix(color, vec3(1.0), clamp(mark, 0.0, 1.0) * 0.75);`,
];

export const floorFragment = `
${lightingChunk}
uniform vec3 uBase; uniform vec3 uTile; uniform vec3 uAccent; uniform vec3 uEdge; uniform vec3 uSky; uniform vec3 uCloud; uniform vec3 uBlush; uniform vec2 uHalf; uniform int uMotif;
uniform vec4 uRipple[${RIPPLE_COUNT}]; uniform vec3 uRippleCol[${RIPPLE_COUNT}];
varying vec3 vWorld; varying float vDepth;
${helpers}
float roundBox(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
float puffs(vec2 p){ float n = noise2(p * 0.17) * 0.62 + noise2(p * 0.42 + 4.0) * 0.28; vec2 c = fract(p * 0.5) - 0.5; return n + (0.25 - dot(c, c)) * 0.26; }
void main(){
  vec2 p = vWorld.xz;
  float edge = roundBox(p, uHalf, 3.0);
  vec3 color = uBase; float mark = 0.0;
  if (edge < 0.0) {
${MOTIFS.map((code, i) => `    ${i ? 'else ' : ''}if (uMotif == ${i}) { ${code} }`).join('\n')}
    color *= 0.9 + 0.1 * smoothstep(0.0, -2.0, edge);
    color = mix(color, uEdge, smoothstep(-0.2, -0.12, edge) * 0.85);
  } else {
    vec2 q = abs(p) - uHalf + 3.0;
    float along = q.x > 0.0 && q.y > 0.0 ? atan(q.y, q.x) * 3.4 : (q.x > q.y ? p.y : p.x);
    float lip = 0.7 + 0.55 * sqrt(abs(sin(along * 1.32)));
    float drift = puffs(p + vec2(uTime * 0.22, 0.0));
    float thin = max(fwidth(drift), 0.0015);
    float cloud = smoothstep(0.56 - thin, 0.56 + thin, drift);
    vec3 ink = uSky * 0.42;
    color = mix(uSky, uSky * 1.14, noise2(p * 0.2));
    color = mix(color, mix(uBlush, uCloud, smoothstep(0.57, 0.72, drift)), cloud);
    color = mix(color, ink, smoothstep(thin * 3.0, thin * 1.4, abs(drift - 0.56)) * 0.7);
    color = mix(color, uSky * 0.72, smoothstep(lip + 0.9, lip, edge) * 0.55);
    color = mix(color, mix(uBlush, uCloud, smoothstep(0.1, lip, edge)), smoothstep(lip + 0.05, lip, edge));
    color = mix(color, ink, smoothstep(0.1, 0.05, abs(edge - lip)) * 0.8);
  }
  color += (color * 0.5 + 0.1) * pointLights(vec3(vWorld.x, 0.4, vWorld.z));
  for (int i = 0; i < ${RIPPLE_COUNT}; i++) {
    float age = uRipple[i].z; if (age <= 0.0) continue;
    float d = distance(p, uRipple[i].xy); float front = age * 13.0;
    float band = smoothstep(1.7, 0.0, abs(d - front)) * exp(-age * 2.8) * uRipple[i].w;
    color += uRippleCol[i] * band * (0.35 + 0.6 * clamp(mark, 0.0, 1.0));
  }
  gl_FragColor = vec4(applyFog(color, vDepth), 1.0);
}`;
