import { ITEMS } from './items.ts';

const LOOSE = new Set(['wood', 'weed', 'rice', 'lavender', 'balloons', 'cosmos']);
const SAME = new Set(['crucian', 'trout', 'koi', 'salmon', 'horsemackerel', 'seabream', 'clownfish', 'squid', 'tuna', 'starfish']);

export const lower = (id: string) => ITEMS[id].name.toLowerCase();

export function one(id: string) {
  const name = lower(id);
  if (LOOSE.has(id) || ITEMS[id].kind === 'seed') return `some ${name}`;
  return `${/^[aeiou]/.test(name) ? 'an' : 'a'} ${name}`;
}

export function several(id: string, count: number) {
  if (count === 1) return one(id);
  const name = lower(id);
  if (LOOSE.has(id) || SAME.has(id) || ITEMS[id].kind === 'seed') return `${count} ${name}`;
  if (/[^aeiou]y$/.test(name)) return `${count} ${name.slice(0, -1)}ies`;
  return `${count} ${name}${/(ch|sh|s|x|potato)$/.test(name) ? 'es' : 's'}`;
}

export const fill = (line: string, slots: Record<string, string>) => line.replace(/\{(\w+)\}/g, (whole, key: string) => slots[key] ?? whole);
