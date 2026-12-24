import { lightingChunk, RIPPLE_COUNT } from './shading';

const helpers = `
float line(float d, float w){ return smoothstep(w, w * 0.45, abs(d)); }
float fill(float d){ return smoothstep(0.03, -0.03, d); }
float heartShape(vec2 p){ p.y = -p.y; p.x = abs(p.x); p.y += 0.5; return p.y + p.x > 1.0 ? length(p - vec2(0.25, 0.75)) - 0.3535 : sqrt(min(dot(p - vec2(0.0, 1.0), p - vec2(0.0, 1.0)), dot(p - 0.5 * max(p.x + p.y, 0.0), p - 0.5 * max(p.x + p.y, 0.0)))) * sign(p.x - p.y); }
float boxShape(vec2 p, vec2 b){ vec2 q = abs(p) - b; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0); }
float arrowShape(vec2 p){ float head = max(abs(p.y) + p.x - 1.5, -p.x + 0.3); return min(head, boxShape(p + vec2(0.55, 0.0), vec2(0.95, 0.42))); }
vec2 spin(vec2 p, float a){ float c = cos(a), s = sin(a); return mat2(c, s, -s, c) * p; }
float starShape(vec2 p, float r){ p.y = -p.y; vec2 k = vec2(0.809017, -0.587785); p.x = abs(p.x); p -= 2.0 * max(dot(k, p), 0.0) * k; p -= 2.0 * max(dot(vec2(-k.x, k.y), p), 0.0) * vec2(-k.x, k.y); p.x = abs(p.x); p.y -= r * 0.94; vec2 e = 0.5 * vec2(-k.y, k.x) - vec2(0.0, 1.0); float h = clamp(dot(p, e) / dot(e, e), 0.0, r * 0.94); return length(p - e * h) * sign(p.y * e.x - p.x * e.y) - r * 0.06; }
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
  `vec2 g = p / 2.5; float row = floor(g.y); g.x += mod(row, 2.0) * 0.5; vec2 cell = floor(g); vec2 f = fract(g) - 0.5; float tone = hash21(cell); color = mix(uBase, uTile, 0.18 + 0.12 * step(0.5, fract(g.x * 0.5 + row * 0.25))); float size = 0.6 + 0.08 * uBeat; float h = heartShape(f / size); color = mix(color, tone > 0.6 ? mix(uAccent, uTile, 0.45) : tone > 0.3 ? uTile : vec3(1.0), fill(h) * 0.36); mark = line(h, 0.05); color = mix(color, vec3(1.0), mark * 0.4);`,
  `vec2 q = spin(p, 0.42); float band = step(0.5, fract(q.x / 5.2)); color = mix(uBase, uBase * 1.32, band); for (int k = 0; k < 6; k++) { float at = float(k) * 1.7 - 4.25; float shake = sin(q.x * 2.6 + uTime * (15.0 + float(k) * 2.0)) * 0.09 * (0.25 + uBeat); float s = line(q.y - at - shake, 0.05 + float(k) * 0.009); mark = max(mark, s); } color = mix(color, uAccent, mark * 0.85);
   float bolt = boxShape(vec2(mod(q.x + 2.6, 5.2) - 2.6, q.y - 6.1), vec2(1.6, 0.35)); color = mix(color, uTile, (fill(bolt) + fill(boxShape(vec2(mod(q.x, 5.2) - 2.6, q.y + 6.1), vec2(1.6, 0.35)))) * 0.75);`,
  `float r = length(p); float a = atan(p.y, p.x); float crack = abs(noise2(p * 0.85 + noise2(p * 1.8)) - 0.5); color = uBase * (0.88 + 0.22 * noise2(p * 1.2)); float heat = 0.75 + 0.25 * sin(uTime * 2.4 + r); float ray = fill((abs(fract(a / 6.2832 * 14.0) - 0.5) - 0.24) * r * 0.45) * step(3.1, r) * smoothstep(6.5, 3.1, r); color = mix(color, uTile, ray * 0.72);
   color = mix(color, uTile, fill(r - 2.6) * 0.92); mark = smoothstep(0.035, 0.0, crack) * step(2.7, r); color = mix(color, uAccent * 1.25, mark * heat); color = mix(color, uAccent, line(r - 2.6, 0.12));`,
  `vec2 g = spin(p, 0.6) / 0.72; vec2 f = fract(g) - 0.5; float fade = smoothstep(-9.0, 9.0, p.x + p.y); color = mix(uBase, uBase * 1.2, noise2(p * 0.4)); color = mix(color, uTile, fill((length(f) - 0.46 * fade) * 0.72) * 0.26); vec2 q = spin(p, -0.5); float staff = abs(q.y); color = mix(color, uBase * 0.8, fill(staff - 0.42) * step(abs(q.x), 7.4)); color = mix(color, uTile, fill(staff - 0.55) * step(6.2, abs(q.x)) * step(abs(q.x), 8.2) * 0.45); mark = line(staff - 0.42, 0.07) * step(abs(q.x), 7.4); color = mix(color, uTile, mark * 0.35);`,
  `float r = length(p * vec2(0.82, 1.0)); float a = atan(p.y, p.x) + uTime * 0.5; float groove = 0.5 + 0.5 * sin(r * 14.0); color = mix(uBase, uBase * 0.88, groove); float shine = pow(abs(cos(a * 1.0)), 18.0); color += vec3(0.16, 0.14, 0.2) * shine; color = mix(color, uAccent, fill(r - 2.7)); color = mix(color, uTile, fill(r - 1.7)); color = mix(color, uBase * 0.7, fill(r - 0.35));
   float bars = floor(a / 6.2832 * 40.0); float level = 5.6 + 1.3 * hash21(vec2(bars, floor(uTime * 5.0))); color = mix(color, uTile, step(5.6, r) * step(r, level) * step(0.22, fract(a / 6.2832 * 40.0)) * 0.72); mark = line(r - 2.7, 0.09) + line(r - 5.5, 0.06); color = mix(color, vec3(1.0), clamp(mark, 0.0, 1.0) * 0.8);`,
  `float grade = smoothstep(-uHalf.x, uHalf.x, p.x + sin(p.y * 0.6 + uTime * 0.2)); color = mix(uTile * 0.86, uAccent * 0.92, grade); float r = length(p); float a = atan(p.y, p.x); float seat = 6.2832 / 13.0; float at = (floor(a / seat) + 0.5) * seat; vec2 q = spin(p, at) - vec2(7.2, 0.0); float gem = abs(q.x) + abs(q.y) * 1.3 - 0.62; color = mix(color, vec3(1.0), fill(gem) * (0.55 + 0.45 * uBeat)); mark = line(r - 5.4, 0.07) + line(r - 9.0, 0.07);
   float one = min(boxShape(p - vec2(-1.9, 0.0), vec2(0.48, 2.3)), boxShape(spin(p - vec2(-2.4, -1.8), 0.7), vec2(0.8, 0.36))); float seven = min(boxShape(p - vec2(1.3, -1.92), vec2(1.6, 0.42)), boxShape(spin(p - vec2(1.62, 0.32), -0.36), vec2(0.45, 2.15))); float digits = min(one, seven); color = mix(color, vec3(1.0), fill(digits) * 0.4); color = mix(color, vec3(1.0), clamp(mark, 0.0, 1.0) * 0.75);`,
];

const LAYERS = [
  `vec2 g = floor(p / 1.7); float check = mod(g.x + g.y, 2.0); color = mix(color, color * 0.62, check * 0.75); float rug = abs(p.x) - 1.7; color = mix(color, vec3(0.55, 0.14, 0.3), fill(rug) * 0.85); color = mix(color, uAccent, line(rug + 0.22, 0.08)); vec2 d = vec2(p.x, mod(p.y, 2.4) - 1.2); color = mix(color, uAccent, line(abs(d.x) + abs(d.y) - 0.55, 0.06) * 0.8);`,
  `color *= 0.86 + 0.26 * noise2(p * 1.3); vec2 s = floor(p * 1.1); vec2 f = fract(p * 1.1) - 0.5; float spark = step(0.93, hash21(s)); color = mix(color, uAccent, fill((abs(f.x) + abs(f.y) - 0.16) * 2.0) * spark * (0.6 + 0.4 * sin(uTime * 3.0 + s.x * 5.0)));
   for (int k = 0; k < 2; k++) { float y = p.y - (k == 0 ? uPulse.x : uPulse.y); float bed = fill(abs(y) - 1.05); color = mix(color, color * 0.62, bed); color = mix(color, vec3(0.52, 0.33, 0.2), fill(boxShape(vec2(mod(p.x + 0.6, 1.2) - 0.6, y), vec2(0.2, 0.86)))); color = mix(color, vec3(0.8, 0.85, 0.95), line(abs(y) - 0.52, 0.09)); }`,
  `float sheen = noise2(p * vec2(0.35, 1.1) + uTime * 0.05); color = mix(color, vec3(0.7, 0.88, 1.0), 0.2 + sheen * 0.24); float cut = 0.0; for (int k = 0; k < 4; k++) { float a = float(k) * 1.7; vec2 c = vec2(cos(a) * 7.0, sin(a) * 6.0); cut += line(length(p - c) - 3.4 - float(k) * 0.9, 0.035); } color = mix(color, vec3(1.0), clamp(cut, 0.0, 1.0) * 0.8);
   float r = length(p); color = mix(color, vec3(0.25, 0.45, 0.9), (line(r - 2.6, 0.08) + line(p.x, 0.1) + line(abs(p.x) - 7.4, 0.12)) * 0.55); float streak = smoothstep(0.985, 1.0, sin((p.x + p.y) * 0.5 - uTime * 0.7)); color += streak * 0.14; if (uPulse.x > 0.5) for (int k = 0; k < 4; k++) { vec2 c = vec2(k < 2 ? -6.6 : 6.6, mod(float(k), 2.0) < 0.5 ? -3.6 : 3.2); vec2 q = p - c; float way = k < 2 ? 1.0 : -1.0; color = mix(color, vec3(0.14, 0.3, 0.7), fill(boxShape(q, vec2(1.5, 1.0)) - 0.2) * 0.8); float chev = fract(q.x * way * 0.7 + abs(q.y) * 0.7 - uTime * 1.6); color = mix(color, vec3(1.0, 0.86, 0.35), step(0.5, chev) * fill(boxShape(q, vec2(1.35, 0.85)))); }`,
  `float grass = noise2(p * 2.4) * 0.6 + noise2(p * 6.0) * 0.4; color = mix(color, mix(uBase * 0.82, uTile, smoothstep(0.25, 0.8, grass)), 0.45); float r = length((p - vec2(0.0, -0.6)) * vec2(0.9, 1.0)); float warm = length(p - vec2(0.0, -0.6)); color = mix(color, vec3(1.0, 0.74, 0.4), smoothstep(uPulse.x, 0.0, warm) * 0.22 + line(warm - uPulse.x, 0.09) * step(0.35, fract(atan(p.y + 0.6, p.x) * 3.82 + uTime * 0.1))); color = mix(color, vec3(0.5, 0.36, 0.26) * (0.9 + 0.2 * noise2(p * 4.0)), fill(r - 2.7 - noise2(p * 1.6) * 0.8) * 0.85); vec2 c = floor(p / 1.4); vec2 f = fract(p / 1.4) - 0.5; float bloom = step(0.86, hash21(c)); color = mix(color, vec3(1.0, 0.92, 0.7), fill((length(f) - 0.09) * 2.0) * bloom);`,
  `vec2 g = p / 3.6 + 0.5; vec2 cell = floor(g); vec2 f = (fract(g) - 0.5) * 3.6; float parity = mod(cell.x + cell.y, 2.0); float plate = boxShape(f, vec2(1.66)); color = mix(uBase * 0.72, mix(color, mix(uBase, uTile, parity * 0.6), 0.7), fill(plate)); color = mix(color, uTile * 1.3, fill(length(abs(f) - 1.42) - 0.09));
   if (uPulse.w > 0.5) parity = mod(cell.y, 3.0); float on = 1.0 - step(0.5, abs(parity - uPulse.x)); float hatch = step(0.5, fract((f.x + f.y) * 0.9 - uTime * 0.8)); color = mix(color, uAccent, on * uPulse.y * fill(plate + 0.12) * (0.24 + 0.34 * hatch * uPulse.y)); color = mix(color, uAccent, on * line(plate + 0.16, 0.14) * smoothstep(0.0, 0.12, uPulse.y)); float arc = smoothstep(0.1, 0.0, abs(noise2(f * 1.6 + floor(uTime * 24.0) * 3.1) - 0.5)); color = mix(color, vec3(1.0, 0.97, 0.75), on * uPulse.z * fill(plate) * (0.35 + 0.65 * arc));`,
  `color = mix(color, uBase * (0.86 + 0.3 * noise2(p * 1.8)), 0.5); vec2 g = p / 2.2; for (int k = 0; k < 2; k++) { vec2 q = g + float(k) * 4.3; vec2 c = floor(q); vec2 f = spin(fract(q) - 0.5, hash21(c) * 6.28); float leaf = length(vec2(f.x * 2.6, f.y * (1.0 + f.x))) - 0.36; float on = step(0.36, hash21(c + 3.0)); color = mix(color, mix(uTile, vec3(0.2, 0.5, 0.32), hash21(c + 7.0)), fill(leaf) * on * 0.75); color = mix(color, uTile * 1.2, line(f.x, 0.02) * fill(leaf) * on); } float vine = p.y - sin(p.x * 0.7) * 1.6; color = mix(color, vec3(0.2, 0.46, 0.3), line(abs(vine) - 3.2, 0.14));`,
  `vec2 g = p / vec2(3.4, 2.6); vec2 f = (fract(g) - 0.5) * vec2(3.4, 2.6); float plate = boxShape(f, vec2(1.62, 1.22)); color = mix(uBase * 0.6, mix(color, uBase * (0.92 + 0.2 * hash21(floor(g))), 0.6), fill(plate)); color = mix(color, uTile * 1.35, fill(length(abs(f) - vec2(1.4, 1.0)) - 0.09)); float stripe = step(0.5, fract((p.x + p.y) * 0.5)); color = mix(color, mix(vec3(0.12, 0.1, 0.18), vec3(1.0, 0.82, 0.24), stripe), step(-1.0, edge) * 0.85);
   for (int k = 0; k < 4; k++) { vec2 c = uHalf * vec2(k < 2 ? -0.52 : 0.52, mod(float(k), 2.0) < 0.5 ? -0.5 : 0.32); float r = length(p - c); color = mix(color, uAccent, line(fract(r / 1.5 - uTime * 0.6) - 0.5, 0.08) * smoothstep(4.6, 1.2, r) * (0.35 + uBeat * 0.6)); }`,
  `float r = length(p); float a = atan(p.x, -p.y) / 6.2832; a = a < 0.0 ? a + 1.0 : a; float face = fill(r - 5.9); vec3 dial = mix(uTile, vec3(1.0, 0.97, 0.88), 0.5); color = mix(color, dial, face * 0.82); color = mix(color, mix(vec3(0.95, 0.66, 0.3), vec3(1.0, 0.26, 0.28), uPulse.y * (0.6 + 0.4 * sin(uTime * 12.0))), face * step(a, uPulse.x) * step(r, 5.2) * 0.55); float tick = fract(a * 12.0 + 0.5) - 0.5; color = mix(color, vec3(0.24, 0.14, 0.2), fill(boxShape(vec2(tick * r * 0.52, r - 5.0), vec2(0.09, 0.42)))); color = mix(color, uAccent, line(r - 5.9, 0.22)); vec2 h = spin(p, uPulse.x * 6.2832); color = mix(color, vec3(0.24, 0.14, 0.2), fill(boxShape(h + vec2(0.0, 2.2), vec2(0.12, 2.3)))); color = mix(color, uAccent, fill(r - 0.42));`,
  `vec2 g = p / 1.3; g.x += mod(floor(g.y), 2.0) * 0.5; vec2 f = fract(g) - 0.5; float stone = boxShape(f, vec2(0.36)) - 0.08; color = mix(color * 0.66, mix(color, uTile * (0.82 + 0.3 * hash21(floor(g))), 0.6), fill(stone * 1.3)); color += vec3(0.22, 0.12, 0.02) * smoothstep(0.55, 1.0, noise2(p * 0.4));`,
  `float plank = floor(p.x / 1.5); color = mix(color, uBase * (0.92 + 0.18 * hash21(vec2(plank, 3.0))), 0.8); color *= 1.0 - 0.22 * line(fract(p.x / 1.5) - 0.02, 0.03); float run = abs(p.x) - 2.6; color = mix(color, uTile * (1.05 + 0.08 * noise2(p * 1.5)), fill(run)); vec2 bulb = vec2(run, mod(p.y, 1.2) - 0.6); float chase = 0.45 + 0.55 * step(0.5, fract(floor(p.y / 1.2) * 0.5 + uTime * 1.4)); color = mix(color, uAccent * 1.1, fill(length(bulb) - 0.13) * chase);
   vec2 c = floor(p / 0.9); vec2 f = spin(fract(p / 0.9) - 0.5, hash21(c) * 6.28); float bit = hash21(c + 5.0); color = mix(color, bit > 0.93 ? uEdge : vec3(0.56, 0.7, 1.0), fill(boxShape(f, vec2(0.13, 0.06))) * step(0.88, bit) * 0.8);
   float r = length(p); color = mix(color, uBase * 0.8, fill(r - 2.2)); color = mix(color, uAccent, fill(starShape(p, 1.45 + 0.08 * uBeat)) * (0.35 + 0.6 * uPulse.y)); color = mix(color, mix(uAccent, vec3(1.0), 0.3), line(r - 2.2, 0.12)); float a = atan(p.x, -p.y) / 6.2832; a = a < 0.0 ? a + 1.0 : a; color = mix(color, vec3(1.0), fill(abs(r - 1.92) - 0.15) * step(a, uPulse.x));`,
  `vec2 g = fract(p / 2.2) - 0.5; color = mix(color, uBase * (0.94 + 0.1 * hash21(floor(p / 2.2))), 0.85); color = mix(color, uBase * 1.25, line(g.x, 0.02) + line(g.y, 0.02)); float r = length(p * vec2(0.654, 1.0)); float a = atan(p.y, p.x * 0.654); color = mix(color, uTile * 1.35, line(r - 3.4, 0.09) * step(0.4, fract(a * 4.0 - uTime * 0.5)));
   for (int k = 0; k < 3; k++) { float at = float(k) * 2.0944 - 1.5708; vec2 q = p - vec2(cos(at) * 5.2, sin(at) * 3.4); float d = length(q); vec3 hue = k == 0 ? vec3(1.0, 0.78, 0.28) : k == 1 ? vec3(0.45, 0.66, 1.0) : vec3(1.0, 0.56, 0.7); float on = 1.0 - step(0.5, abs(float(k) - uPulse.x)); float soon = (1.0 - step(0.5, abs(float(k) - uPulse.y))) * (0.5 + 0.5 * sin(uTime * 16.0)); color = mix(color, uBase * 0.72, fill(d - 3.0) * 0.7); color = mix(color, hue, fill(d - 3.0) * (0.12 + on * 0.5 + soon * 0.3)); color = mix(color, mix(hue, vec3(1.0), 0.45), line(d - 3.0, 0.12) * (0.4 + on * 0.6)); color = mix(color, vec3(1.0), line(d - 2.5 + 0.1 * uBeat, 0.05) * on); }`,
  `vec2 g = p / vec2(1.8, 0.9); float row = floor(g.y); g.x += mod(row, 2.0) * 0.5; float tone = hash21(floor(g)); color = mix(color, mix(uBase, uTile, 0.2 + 0.4 * tone), 0.9); vec2 f = fract(g); color *= 1.0 - 0.3 * max(smoothstep(0.03, 0.01, f.x), smoothstep(0.07, 0.03, f.y)); float r = length(p * vec2(0.8, 1.0)); color = mix(color, vec3(0.42, 0.13, 0.2) * (0.9 + 0.2 * noise2(p * 5.0)), fill(r - 5.0) * 0.72); color = mix(color, uAccent, line(r - 4.7, 0.08) + line(r - 4.35, 0.04));
   float a = atan(p.y, p.x * 0.8) / 6.2832 * 8.0; float at = (floor(a) + 0.5) / 8.0 * 6.2832; vec2 q = spin(p * vec2(0.8, 1.0), at) - vec2(3.6, 0.0); float gem = abs(q.x) + abs(q.y) * 1.5 - 0.42; color = mix(color, mod(floor(a), 2.0) > 0.5 ? uAccent : vec3(0.93, 0.36, 0.42), fill(gem) * 0.85); vec2 eye = vec2(abs(p.x * 0.8), p.y); color = mix(color, uAccent, line(length(p) - 1.3, 0.12) * 0.8);`,
  `vec2 g = p / 2.0; vec2 c = floor(g); vec2 f = fract(g) - 0.5; float tone = hash21(c); vec3 patch0 = tone > 0.72 ? mix(uEdge, uBase, 0.55) : tone > 0.4 ? uTile : uBase * 1.1; color = mix(color, patch0, 0.9); float puff = 1.0 - dot(f, f) * 0.9; color *= 0.86 + 0.2 * puff; float seam = 0.5 - max(abs(f.x), abs(f.y)); color = mix(color, uBase * 0.7, smoothstep(0.05, 0.02, seam)); float stitch = step(0.5, fract((abs(f.x) > abs(f.y) ? f.y : f.x) * 7.0)); color = mix(color, vec3(0.8, 0.86, 1.0), line(seam - 0.1, 0.02) * stitch * 0.7);
   color = mix(color, vec3(1.0, 0.93, 0.7), fill(starShape(f * 2.0, 0.42)) * step(0.88, tone) * 0.8); float pace = 0.5 + uPulse.x * 1.6; float t = fract(p.x / 6.0 - uTime * pace * 0.5); float spike = exp(-pow((t - 0.5) * 26.0, 2.0)) * 1.5 - exp(-pow((t - 0.55) * 30.0, 2.0)) * 0.8 + exp(-pow((t - 0.7) * 16.0, 2.0)) * 0.25; float ecg = line((p.y + 0.2 + spike * (0.5 + uPulse.x)) * 0.7, 0.075); vec3 pulseHue = mix(vec3(0.5, 0.86, 1.0), vec3(1.0, 0.3, 0.42), smoothstep(0.35, 0.8, uPulse.x)); color = mix(color, pulseHue, ecg * 0.9);`,
  `float r = length(p * vec2(0.66, 1.0)); float a = atan(p.y, p.x * 0.66); color = mix(color, uBase * (0.95 + 0.1 * step(0.5, fract(r / 1.6))), 0.85); color = mix(color, uTile * 1.2, line(fract(r / 0.8) - 0.5, 0.04) * 0.6); float side = smoothstep(-2.0, 2.0, p.x); vec3 hue = mix(vec3(1.0, 0.62, 0.72), vec3(0.52, 0.66, 1.0), side); color = mix(color, hue, smoothstep(-1.7, -0.3, edge) * (0.25 + 0.55 * uPulse.x)); float turn = fract(a / 6.2832 + 0.25); color = mix(color, hue, line(r - 4.0, 0.16) * (0.25 + 0.75 * step(turn, uPulse.x))); color = mix(color, vec3(1.0), line(r - 4.0 - 0.2 * sin(a * 6.0 + uTime * 3.0), 0.05) * 0.6 * uPulse.x);
   float gem = abs(p.x) + abs(p.y) - 1.7; color = mix(color, uTile * 1.4, fill(gem) * 0.5); color = mix(color, mix(uAccent, vec3(1.0), 0.4), line(gem, 0.09) + (line(p.x, 0.04) + line(p.y - 0.5, 0.04)) * step(gem, 0.0)); color += hue * uPulse.y * exp(-abs(r - (1.0 - uPulse.y) * 12.0) * 0.8);`,
  `float side = step(0.0, p.x); vec3 half0 = side < 0.5 ? vec3(0.84, 0.42, 0.36) : vec3(0.2, 0.56, 0.55); color = mix(color, half0 * (0.9 + 0.14 * noise2(p * 4.0)), 0.88); float weave = step(0.5, fract((p.x + p.y * (side * 2.0 - 1.0)) * 0.45)); color *= 0.95 + 0.07 * weave; float mid = abs(p.x); color = mix(color, vec3(0.3, 0.2, 0.22), fill(mid - 0.75) * 0.8); color = mix(color, uAccent, line(mid - 0.75, 0.09)); vec2 d = vec2(p.x, mod(p.y, 2.0) - 1.0); color = mix(color, uAccent, fill((abs(d.x) + abs(d.y) - 0.3)));
   for (int k = 0; k < 2; k++) { vec2 q = p - vec2(k == 0 ? -4.7 : 4.7, 0.0); float r = length(q); float a = atan(q.x, -q.y) / 6.2832; a = a < 0.0 ? a + 1.0 : a; float share = k == 0 ? uPulse.x : uPulse.y; color = mix(color, half0 * 0.66, fill(r - 2.8) * 0.75); color = mix(color, vec3(1.0, 0.95, 0.84), fill(abs(r - 2.45) - 0.24) * step(a, share)); color = mix(color, uAccent, line(r - 2.8, 0.11)); } color = mix(color, vec3(1.0), uPulse.w * (1.0 - step(0.5, abs(side - uPulse.z))) * 0.6);`,
];

export const floorFragment = `
${lightingChunk}
uniform vec3 uBase; uniform vec3 uTile; uniform vec3 uAccent; uniform vec3 uEdge; uniform vec3 uSky; uniform vec3 uCloud; uniform vec3 uBlush; uniform vec2 uHalf; uniform int uMotif; uniform int uDungeon; uniform vec4 uPulse;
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
    if (uDungeon >= 0) color = mix(color, uBase * (0.93 + 0.14 * noise2(p * 0.6)), 0.82);
${LAYERS.map((code, i) => `    ${i ? 'else ' : ''}if (uDungeon == ${i}) { ${code} }`).join('\n')}
    color *= (0.82 + 0.18 * smoothstep(0.0, -4.5, edge)) * (1.0 + 0.08 * smoothstep(9.0, 0.0, length(p)));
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
  vec3 lights = pointLights(vec3(vWorld.x, 0.4, vWorld.z));
  color += (color * 0.85 + 0.15) * lights;
  vec3 lit = color;
  color = gloom(color, vWorld, lights);
  if (uDungeon == 4 && edge < 0.0) color = max(color, lit * uPulse.y);
  for (int i = 0; i < ${RIPPLE_COUNT}; i++) {
    float age = uRipple[i].z; if (age <= 0.0) continue;
    float d = distance(p, uRipple[i].xy); float front = age * 13.0;
    float band = smoothstep(1.7, 0.0, abs(d - front)) * exp(-age * 2.8) * uRipple[i].w;
    color += uRippleCol[i] * band * (0.35 + 0.6 * clamp(mark, 0.0, 1.0));
  }
  gl_FragColor = vec4(applyFog(color, vDepth), 1.0);
}`;
