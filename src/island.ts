import { clamp, noise, seeded, smooth } from './math.ts';
import { BUILDINGS, PUBLIC, shapeOf } from './items.ts';
import type { Placed } from './village.ts';

export const WIDTH = 144;
export const DEPTH = 112;
export const PLAZA = { x: 62, z: 56, radius: 8 };
export const PATHS = ['', 'dirt', 'brick', 'cloud'] as const;

const RIVER: [number, number][] = [[100, -6], [96, 20], [86, 36], [90, 54], [104, 68], [108, 118]];
const POND = { x: 34, z: 34, radius: 5.5 };
export const BRIDGES = [{ x: 83, z: 44 }, { x: 101, z: 80 }];

export function oceanDistance(x: number, z: number) {
  const angleBumps = (noise(x * 0.07 + 9, z * 0.07 + 4) - 0.5) * 11 + (noise(x * 0.21, z * 0.21) - 0.5) * 2.5;
  return (1 - Math.hypot((x - WIDTH / 2) / 66, (z - DEPTH / 2) / 50)) * 50 + angleBumps;
}

export function riverDistance(x: number, z: number) {
  let nearest = Infinity;
  for (let i = 1; i < RIVER.length; i++) {
    const [ax, az] = RIVER[i - 1];
    const [bx, bz] = RIVER[i];
    const t = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2), 0, 1);
    nearest = Math.min(nearest, Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t));
  }
  const pond = Math.hypot((x - POND.x) * 0.8, z - POND.z) - POND.radius;
  return Math.min(nearest - 2.4 + (noise(x * 0.3, z * 0.3) - 0.5) * 0.9, pond + (noise(x * 0.4, z * 0.4) - 0.5));
}

export const shoreDistance = (x: number, z: number) => Math.min(oceanDistance(x, z), riverDistance(x, z));

export function sandAmount(x: number, z: number) {
  const width = 3 + 4.5 * smooth(DEPTH * 0.35, DEPTH * 0.8, z);
  return 1 - smooth(width - 0.6, width + 0.6, oceanDistance(x, z));
}

export const waterAt = (x: number, z: number): 'sea' | 'river' | null => {
  if (shoreDistance(x, z) > 0.2) return null;
  return oceanDistance(x, z) < riverDistance(x, z) ? 'sea' : 'river';
};

const onBridge = (x: number, z: number) => BRIDGES.some((bridge) => x >= bridge.x && x < bridge.x + 9 && z >= bridge.z && z < bridge.z + 3);

export const groundOpen = (() => {
  const open = new Uint8Array(WIDTH * DEPTH);
  for (let z = 0; z < DEPTH; z++) for (let x = 0; x < WIDTH; x++) {
    open[z * WIDTH + x] = onBridge(x, z) || shoreDistance(x + 0.5, z + 0.5) > 0.35 ? 1 : 0;
  }
  return open;
})();

export const buildable = (x: number, z: number) => x >= 0 && z >= 0 && x < WIDTH && z < DEPTH && groundOpen[z * WIDTH + x] === 1 && !onBridge(x, z);

export interface Layout {
  placed: Placed[];
  paths: Record<string, number>;
}

export const FIRST_HOMES: [number, number][] = [[33, 62], [68, 36], [55, 74], [74, 68]];

export function layIsland(residents: string[], colors: Record<string, number>, withHalls = true): Layout {
  const random = seeded(17);
  const placed: Placed[] = [];
  const paths: Record<string, number> = {};
  const taken = new Set<string>();
  let id = 1;
  const put = (kind: string, x: number, z: number, extra: Partial<Placed> = {}, size: [number, number] = [1, 1], margin = 0) => {
    for (let dz = -margin; dz < size[1] + margin; dz++) for (let dx = -margin; dx < size[0] + margin; dx++) taken.add(`${x + dx},${z + dz}`);
    placed.push({ id: id++, kind, x, z, turn: 0, ...extra });
  };
  const free = (x: number, z: number, w = 1) => {
    for (let dx = 0; dx < w; dx++) if (taken.has(`${x + dx},${z}`) || paths[`${x + dx},${z}`] || !buildable(x + dx, z)) return false;
    return true;
  };
  const trail = (points: [number, number][], kind = 1, half = 1) => {
    for (let i = 1; i < points.length; i++) {
      const [ax, az] = points[i - 1];
      const [bx, bz] = points[i];
      const steps = Math.ceil(Math.hypot(bx - ax, bz - az) * 2);
      for (let s = 0; s <= steps; s++) {
        const bend = Math.sin((s / steps) * Math.PI) * (noise(ax + s * 0.05, bz) - 0.5) * 4;
        const x = Math.round(ax + ((bx - ax) * s) / steps + bend);
        const z = Math.round(az + ((bz - az) * s) / steps + bend * 0.5);
        for (let dz = 0; dz <= half; dz++) for (let dx = 0; dx <= half; dx++) if (buildable(x + dx, z + dz)) paths[`${x + dx},${z + dz}`] = kind;
      }
    }
  };

  BRIDGES.forEach((bridge) => put('bridge', bridge.x, bridge.z, {}, [9, 3], 1));
  put('house', 43, 44, { color: 0xf7a8b4 }, [6, 4], 2);
  put('shop', 58, 42, { color: 0x92a8d1 }, [7, 4], 2);
  if (withHalls) for (const [kind, { spot, color }] of Object.entries(PUBLIC)) put(kind, ...spot, { color }, shapeOf(kind).size, 2);
  residents.forEach((owner, i) => put('home', ...FIRST_HOMES[i], { owner, color: colors[owner] }, [5, 4], 2));

  const { x: px, z: pz } = PLAZA;
  trail([[46, 48], [48, 55], [px, pz]]);
  trail([[61, 46], [px, pz]]);
  residents.forEach((_, i) => trail([[FIRST_HOMES[i][0] + 2, FIRST_HOMES[i][1] + 4], [px, pz]]));
  if (withHalls) {
    trail([[41, 58], [48, 59], [px, pz]]);
    trail([[79, 61], [72, 61], [px, pz]]);
  }
  trail([[px, pz], [82, 45]]);
  trail([[92, 45], [112, 48], [116, 66]]);
  trail([[px, pz], [84, 78], [100, 81]]);
  trail([[110, 81], [116, 66]]);
  trail([[px, pz], [64, 88], [62, 98]]);
  trail([[46, 48], [34, 44], [24, 48]]);
  for (let z = -9; z <= 9; z++) for (let x = -9; x <= 9; x++) if (Math.hypot(x, z) < PLAZA.radius) paths[`${px + x},${pz + z}`] = Math.hypot(x, z) < 3.2 ? 3 : 2;

  put('fountain', px - 1, pz - 1, {}, [3, 3], 1);
  ([[-6, -4], [5, -4], [-6, 4], [5, 4]] as const).forEach(([dx, dz]) => put('streetlamp', px + dx, pz + dz));
  put('bench', px - 5, pz - 6); put('bench', px + 3, pz - 6);
  put('workbench', 67, 47); put('jukebox', 56, 47);
  put('table', px + 9, pz - 2, {}, [2, 2], 1); put('parasol', px + 9, pz + 2, {}, [2, 2]);
  put('chair', px + 8, pz - 2, { turn: 1 }); put('chair', px + 11, pz - 1, { turn: 3 });
  put('parasol', 58, 98, {}, [2, 2]); put('parasol', 67, 99, {}, [2, 2]);
  put('campfire', 63, 96); put('lantern', 43, 49); put('lantern', 49, 49);

  const scatter = (kind: string, tries: number, test: (x: number, z: number) => boolean, spacing: number, width = 1, extra: () => Partial<Placed> = () => ({})) => {
    for (let i = 0; i < tries; i++) {
      const x = Math.floor(random() * WIDTH);
      const z = Math.floor(random() * DEPTH);
      if (free(x, z, width) && test(x, z)) put(kind, x, z, extra(), [width, 1], spacing);
    }
  };
  const grass = (x: number, z: number) => sandAmount(x, z) < 0.05 && Math.hypot(x - px, z - pz) > 11;
  const yards = placed.filter(({ kind }) => BUILDINGS.includes(kind)).map(({ kind, x, z }) => ({ x: x - 2, z: z + 4, w: shapeOf(kind).size[0] + 4 }));
  const open = (x: number, z: number) => grass(x, z) && !yards.some((yard) => x >= yard.x && x < yard.x + yard.w && z >= yard.z && z < yard.z + 8);
  const wood = (x: number, z: number) => noise(x * 0.055 + 3, z * 0.055 + 1) + smooth(46, 12, z) * 0.35 + smooth(100, 124, x) * 0.2;
  scatter('rock', 260, (x, z) => open(x, z) && noise(x * 0.2, z * 0.2) > 0.72, 2, 2);
  (['tree-cherry', 'tree-peach', 'tree-tangerine'] as const).forEach((kind, i) => scatter(kind, 420, (x, z) => open(x, z) && noise(x * 0.08 + i * 20, z * 0.08) > 0.7 && wood(x, z) < 0.7, 1));
  scatter('pine', 2600, (x, z) => open(x, z) && wood(x, z) > 0.78, 1);
  scatter('tree', 2600, (x, z) => open(x, z) && wood(x, z) > 0.6 && wood(x, z) < 0.86, 1);
  scatter('bush', 700, (x, z) => open(x, z) && noise(x * 0.12 + 50, z * 0.12) > 0.68, 0);
  const flowers = ['tulip', 'cosmos', 'sunflower', 'lavender'];
  flowers.forEach((kind, i) => scatter(kind, 1000, (x, z) => grass(x, z) && noise(x * 0.14 + i * 31, z * 0.14 + 7) > 0.76, 0));
  scatter('weed', 500, (x, z) => grass(x, z), 0);
  return { placed, paths };
}
