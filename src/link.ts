import type { CloudLink } from './visitpanels.ts';

const LINK_KEY = 'carat-cove-cloud';
const NEXT_KEY = 'carat-cove-next';
const TAKEN_KEY = 'carat-cove-taken';

export type Next = { do: 'save' | 'load' | 'open' | 'forget' } | { do: 'join'; code: string };

const read = <T>(store: () => Storage, key: string): T | null => {
  try { return JSON.parse(store().getItem(key) ?? 'null') as T | null; } catch { return null; }
};
const write = (store: () => Storage, key: string, value: unknown) => {
  try { if (value) store().setItem(key, JSON.stringify(value)); else store().removeItem(key); } catch { return; }
};

export const linked = () => {
  const link = read<CloudLink>(() => localStorage, LINK_KEY);
  return link && typeof link.at === 'number' && typeof link.edition === 'number' ? link : null;
};
export const relink = (link: CloudLink | null) => write(() => localStorage, LINK_KEY, link);
export const taken = () => {
  const ids = read<string[]>(() => localStorage, TAKEN_KEY);
  return Array.isArray(ids) ? ids : [];
};
export const keepTaken = (ids: string[]) => write(() => localStorage, TAKEN_KEY, [...taken(), ...ids].slice(-400));
export const remember = (next: Next | null) => write(() => sessionStorage, NEXT_KEY, next);
export const recall = () => {
  const next = read<Next>(() => sessionStorage, NEXT_KEY);
  remember(null);
  return next;
};
