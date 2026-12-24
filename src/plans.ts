import { pick } from './math.ts';

export type Deed = 'talk' | 'gather' | 'fish' | 'bug' | 'shell' | 'plant' | 'water' | 'harvest' | 'craft' | 'decorate' | 'gift' | 'request' | 'sell' | 'sit' | 'home' | 'dance' | 'dig' | 'play' | 'dream';

export const FIRST_STEPS: Deed[] = ['talk', 'gather', 'craft', 'decorate', 'fish', 'sell', 'plant', 'request', 'gift', 'bug', 'sit', 'home'];
export const STEP_REWARD = 40;

export interface Plan {
  deed: Deed;
  count: number;
  gems: number;
  text: string;
  from?: Opening;
}

export type Opening = keyof typeof OPENS;
export const OPENS = { balloon: 1, dig: 1, bottle: 2, copy: 2, dream: 3, star: 4, seek: 5, events: 6 };

const PLANS: Plan[] = [
  { deed: 'talk', count: 3, gems: 60, text: 'Chat with 3 neighbours' },
  { deed: 'fish', count: 3, gems: 80, text: 'Catch 3 fish' },
  { deed: 'bug', count: 2, gems: 80, text: 'Catch 2 bugs' },
  { deed: 'shell', count: 5, gems: 60, text: 'Pick up 5 shells, starfish or crabs' },
  { deed: 'gather', count: 5, gems: 60, text: 'Shake trees or tap rocks 5 times' },
  { deed: 'plant', count: 3, gems: 60, text: 'Plant 3 seeds' },
  { deed: 'water', count: 3, gems: 60, text: 'Water 3 sprouts' },
  { deed: 'gift', count: 2, gems: 70, text: 'Give 2 gifts' },
  { deed: 'request', count: 1, gems: 90, text: 'Do a favour for a neighbour' },
  { deed: 'craft', count: 2, gems: 70, text: 'Make 2 things at a workbench' },
  { deed: 'decorate', count: 3, gems: 60, text: 'Place 3 things around the island' },
  { deed: 'sit', count: 1, gems: 50, text: 'Take a seat and do nothing' },
  { deed: 'dance', count: 1, gems: 50, text: 'Dance near a neighbour' },
  { deed: 'dig', count: 2, gems: 70, text: 'Dig up 2 sparkling spots', from: 'dig' },
  { deed: 'play', count: 1, gems: 70, text: 'Play a game with a neighbour', from: 'copy' },
  { deed: 'dream', count: 1, gems: 70, text: 'Peek at a dream', from: 'dream' },
];

export function plansFor(random: () => number, wet: boolean, days: number) {
  const pool = PLANS.filter((plan) => (!wet || plan.deed !== 'bug') && (!plan.from || days >= OPENS[plan.from]));
  return [0, 1, 2].map(() => pool.splice(pool.indexOf(pick(pool, random)), 1)[0]);
}
