import { pick } from './math.ts';

export type Deed = 'talk' | 'gather' | 'fish' | 'bug' | 'shell' | 'plant' | 'water' | 'harvest' | 'craft' | 'decorate' | 'gift' | 'request' | 'sell' | 'sit' | 'home' | 'dance';

export const FIRST_STEPS: Deed[] = ['talk', 'gather', 'craft', 'decorate', 'fish', 'sell', 'plant', 'request', 'gift', 'bug', 'sit', 'home'];
export const STEP_REWARD = 40;

export interface Plan {
  deed: Deed;
  count: number;
  gems: number;
  text: string;
}

const PLANS: Plan[] = [
  { deed: 'talk', count: 3, gems: 60, text: 'Chat with 3 neighbours' },
  { deed: 'fish', count: 3, gems: 80, text: 'Catch 3 fish' },
  { deed: 'bug', count: 2, gems: 80, text: 'Catch 2 bugs' },
  { deed: 'shell', count: 5, gems: 60, text: 'Pick up 5 shells or beach finds' },
  { deed: 'gather', count: 5, gems: 60, text: 'Shake 5 trees or tap 5 rocks' },
  { deed: 'plant', count: 3, gems: 60, text: 'Plant 3 seeds' },
  { deed: 'water', count: 3, gems: 60, text: 'Water 3 sprouts' },
  { deed: 'gift', count: 2, gems: 70, text: 'Give 2 gifts' },
  { deed: 'request', count: 1, gems: 90, text: 'Do a favour for a neighbour' },
  { deed: 'craft', count: 2, gems: 70, text: 'Make 2 things at a workbench' },
  { deed: 'decorate', count: 3, gems: 60, text: 'Place 3 things around the island' },
  { deed: 'sit', count: 1, gems: 50, text: 'Take a seat and do nothing' },
  { deed: 'dance', count: 1, gems: 50, text: 'Dance near a neighbour' },
];

export function plansFor(random: () => number, wet: boolean) {
  const pool = PLANS.filter((plan) => !wet || plan.deed !== 'bug');
  return [0, 1, 2].map(() => pool.splice(pool.indexOf(pick(pool, random)), 1)[0]);
}
