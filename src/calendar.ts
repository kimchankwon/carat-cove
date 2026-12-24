import { MINITEEN, byId } from './characters.ts';
import type { Season } from './clock.ts';
import type { Deed } from './plans.ts';
import { fill } from './nouns.ts';
import { HAPPENINGS } from './tales.ts';

export type Happening = keyof typeof HAPPENINGS;

const BIRTHDAYS: Record<string, [number, number]> = {
  choitcherry: [8, 8], jjongtoram: [10, 4], shuasumi: [12, 30], ocl: [6, 10], tamtam: [6, 15], foxdungee: [7, 17], ppyopuli: [11, 22],
  doa: [2, 18], kimja: [4, 6], thepalee: [11, 7], bboogyuli: [1, 16], nonver: [2, 18], chandalee: [2, 11], bongbongee: [5, 26],
};
const FIREWORKS = ['12-31', '1-1', '2-14', '5-26'];

export interface Contest {
  deed: Deed;
  goals: [number, number, number];
}
export const CONTESTS: Partial<Record<Happening, Contest>> = {
  derby: { deed: 'fish', goals: [3, 6, 10] },
  bugs: { deed: 'bug', goals: [2, 4, 7] },
  shells: { deed: 'shell', goals: [5, 10, 16] },
};
export const PRIZES = [80, 150, 300];

export function birthdaysOn(date: Date) {
  return MINITEEN.filter(({ id }) => BIRTHDAYS[id][0] === date.getMonth() + 1 && BIRTHDAYS[id][1] === date.getDate()).map(({ id }) => id);
}

export function happeningsOn(date: Date, season: Season, weekly: boolean, here: string[]): Happening[] {
  const found: Happening[] = [];
  if (birthdaysOn(date).some((id) => here.includes(id))) found.push('birthday');
  if (FIREWORKS.includes(`${date.getMonth() + 1}-${date.getDate()}`)) found.push('fireworks');
  const day = date.getDay();
  if (weekly && day === 5) found.push('party');
  if (weekly && day === 6) found.push('derby');
  if (weekly && day === 0) found.push(season === 'winter' ? 'shells' : 'bugs');
  return found;
}

export function describe(happening: Happening, date: Date, player: string, residents: string[]) {
  const { title, line } = HAPPENINGS[happening];
  const born = birthdaysOn(date);
  if (happening === 'birthday' && born.includes(player)) return { title: 'Your birthday', line: 'It is your birthday today. Say hello to someone, because there is cake.' };
  const names = born.filter((id) => residents.includes(id)).map((id) => byId.get(id)!.name).join(' and ');
  return { title, line: fill(line, { name: names }) };
}
