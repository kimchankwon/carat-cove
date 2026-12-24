const cost = new Map<number, number>();
const from = new Map<number, number>();

export function findPath(grid: Uint8Array, w: number, d: number, sx: number, sz: number, gx: number, gz: number, limit = 9000): { x: number; z: number }[] | null {
  const start = Math.floor(sz) * w + Math.floor(sx);
  const goal = Math.floor(gz) * w + Math.floor(gx);
  if (grid[goal]) return null;
  if (start === goal) return [{ x: gx, z: gz }];
  cost.clear();
  from.clear();
  const heap: [number, number][] = [[0, start]];
  cost.set(start, 0);
  const push = (entry: [number, number]) => {
    heap.push(entry);
    let i = heap.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (heap[parent][0] <= heap[i][0]) break;
      [heap[parent], heap[i]] = [heap[i], heap[parent]];
      i = parent;
    }
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      for (let i = 0; ;) {
        const left = i * 2 + 1;
        let least = i;
        if (left < heap.length && heap[left][0] < heap[least][0]) least = left;
        if (left + 1 < heap.length && heap[left + 1][0] < heap[least][0]) least = left + 1;
        if (least === i) break;
        [heap[least], heap[i]] = [heap[i], heap[least]];
        i = least;
      }
    }
    return top;
  };
  const tx = goal % w;
  const tz = Math.floor(goal / w);
  for (let visits = 0; heap.length && visits < limit; visits++) {
    const [, at] = pop();
    if (at === goal) {
      const path = [{ x: gx, z: gz }];
      for (let step = from.get(goal)!; step !== start && step !== undefined; step = from.get(step)!) path.push({ x: (step % w) + 0.5, z: Math.floor(step / w) + 0.5 });
      return path.reverse();
    }
    const x = at % w;
    const z = Math.floor(at / w);
    const base = cost.get(at)!;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dz) continue;
      const nx = x + dx;
      const nz = z + dz;
      if (nx < 0 || nz < 0 || nx >= w || nz >= d) continue;
      const next = nz * w + nx;
      if (grid[next] || (dx && dz && (grid[z * w + nx] || grid[nz * w + x]))) continue;
      const total = base + (dx && dz ? 1.414 : 1);
      if (total >= (cost.get(next) ?? Infinity)) continue;
      cost.set(next, total);
      from.set(next, at);
      const ax = Math.abs(nx - tx);
      const az = Math.abs(nz - tz);
      push([total + Math.max(ax, az) + 0.414 * Math.min(ax, az), next]);
    }
  }
  return null;
}
