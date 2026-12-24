import { ITEMS } from './items.ts';
import { footprint, type Placed } from './village.ts';

export interface Seat {
  key: string;
  item: Placed;
  x: number;
  z: number;
  height: number;
  nap: boolean;
  away: boolean;
  exit: { x: number; z: number };
}

const AXES = [[1, 0], [0, 1], [-1, 0], [0, -1]];

export function seatsOf(item: Placed): Seat[] {
  const seat = ITEMS[item.kind]?.seat;
  if (!seat) return [];
  const [w, d] = footprint(item.kind, item.turn);
  const [ax, az] = AXES[item.turn % 4];
  const x = item.x + w / 2;
  const z = item.z + d / 2;
  const [fx, fz] = [-az, ax];
  const front = (seat.nap ? 0 : ITEMS[item.kind].size![1] / 2) + 0.55;
  return seat.at.map((offset, i) => {
    const sx = x + ax * offset;
    const sz = z + az * offset;
    const exit = seat.nap ? { x: item.x + w + 0.5, z } : { x: sx + fx * front, z: sz + fz * front };
    return { key: `${item.id}:${i}`, item, x: sx + fx * 0.06, z: sz + fz * 0.06, height: seat.height, nap: Boolean(seat.nap), away: item.turn % 4 === 2, exit };
  });
}
