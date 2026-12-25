import { HOUR } from './clock.ts';
import { ITEMS } from './items.ts';
import { clamp } from './math.ts';

export interface Breed {
  id: string;
  label: string;
  name: string;
  about: string;
  price: number;
  loves: string;
}

const breed = (id: string, label: string, name: string, about: string, price: number, loves: string): Breed => ({ id, label, name, about, price, loves });
const gemling = (color: string, stone: string, name: string, about: string, loves: string) => breed(`gemling-${color}`, `${stone} Gemling`, name, about, 700, loves);

export const BREEDS: Breed[] = [
  gemling('blue', 'Sapphire', 'Bluey', 'Loyal, and always ready to play.', 'minnow'),
  gemling('pink', 'Rose', 'Pinkie', 'Cheerful, and dances to anything.', 'strawberry'),
  gemling('green', 'Emerald', 'Gogo', 'Zany, with a trick for every hour.', 'radish'),
  gemling('black', 'Onyx', 'Shadow', 'Grumpy, but secretly soft.', 'potato'),
  gemling('purple', 'Amethyst', 'Violet', 'Dramatic, and fond of an audience.', 'cherry'),
  gemling('red', 'Ruby', 'Rusty', 'Sporty, and rolls everywhere.', 'petsupper'),
  gemling('yellow', 'Topaz', 'Sunny', 'Silly, and laughs at every joke.', 'tangerine'),
  gemling('white', 'Pearl', 'Snowy', 'Shy, and loves a quiet corner.', 'rice'),
  gemling('orange', 'Amber', 'Ozzie', 'Goofy, and sleeps in leaf piles.', 'pumpkin'),
  gemling('brown', 'Quartz', 'Bruno', 'Inventive, and collects pebbles.', 'petbiscuit'),
  breed('mametchi', 'Mametchi', 'Mochi', 'A curious inventor who loves gadgets.', 1400, 'pumpkin'),
  breed('kuchipatchi', 'Kuchipatchi', 'Patchi', 'An easygoing daydreamer who loves a snack.', 1400, 'tangerine'),
  breed('mimitchi', 'Mimitchi', 'Mimi', 'Cheerful, caring and very tidy.', 1400, 'strawberry'),
  breed('flowetchi', 'Flowetchi', 'Petal', 'A gentle gardener who talks to flowers.', 1400, 'peach'),
  breed('gozarutchi', 'Gozarutchi', 'Goza', 'A ninja in training. Hard to surprise.', 1400, 'rice'),
  breed('memetchi', 'Memetchi', 'Meme', 'Loves fashion, curly bangs and freckles.', 1400, 'cherry'),
  breed('mamekitty', 'Mame Kitty', 'Kitty', 'A curious kitten who collects bows.', 1400, 'horsemackerel'),
  breed('cinnamoroll', 'Cinnamoroll', 'Cinna', 'A cloud-soft pup with very long ears.', 2600, 'petstar'),
  breed('kirby', 'Kirby', 'Poyo', 'Round, pink and never quite full.', 2600, 'petsupper'),
];
export const breedOf = new Map(BREEDS.map((one) => [one.id, one]));

export type Need = 'food' | 'energy' | 'joy';
export const NEEDS: Need[] = ['food', 'energy', 'joy'];
export const NEED_NAMES: Record<Need, string> = { food: 'Food', energy: 'Energy', joy: 'Happiness' };

export interface Pet {
  id: number;
  breed: string;
  name: string;
  food: number;
  energy: number;
  joy: number;
  seen: number;
  asleep: boolean;
  cuddled: number;
}

export type PetMood = 'asleep' | 'sleepy' | 'hungry' | 'sulky' | 'delighted' | 'content';

export const FLOOR = 15;
export const LOW = 30;
export const CHECK_UP = 60;
export const NAME_LENGTH = 14;
const LONGEST = 48 * HOUR;
const FADE: Record<Need, number> = { food: 6, energy: 3, joy: 4 };
const NAP = 0.6;
const CUDDLE_REST = 20000;

export function newPet(id: number, kind: Breed, now: number): Pet {
  return { id, breed: kind.id, name: kind.name, food: 70, energy: 90, joy: 80, seen: now, asleep: false, cuddled: 0 };
}

export function settle(pet: Pet, now: number) {
  const passed = clamp(now - pet.seen, 0, LONGEST);
  pet.seen = now;
  if (!passed) return;
  const hours = passed / HOUR;
  for (const need of NEEDS) if (need !== 'energy' || !pet.asleep) pet[need] = Math.max(Math.min(FLOOR, pet[need]), pet[need] - FADE[need] * hours);
  if (pet.asleep) {
    pet.energy = Math.min(100, pet.energy + (passed / 1000) * NAP);
    if (pet.energy >= 100) pet.asleep = false;
  }
}

export function moodOf(pet: Pet): PetMood {
  if (pet.asleep) return 'asleep';
  if (pet.energy <= LOW) return 'sleepy';
  if (pet.food <= LOW) return 'hungry';
  if (pet.joy <= LOW) return 'sulky';
  return NEEDS.every((need) => pet[need] >= 70) ? 'delighted' : 'content';
}

const FRUIT = ['cherry', 'peach', 'tangerine', 'mushroom'];
const SPECIAL: Record<string, { food: number; joy: number }> = { petbiscuit: { food: 28, joy: 4 }, petsupper: { food: 65, joy: 8 }, petstar: { food: 20, joy: 24 } };

export function mealOf(item: string) {
  if (SPECIAL[item]) return SPECIAL[item];
  const kind = ITEMS[item]?.kind;
  if (kind === 'fish') return { food: 32, joy: 5 };
  if (kind === 'crop') return { food: 24, joy: 3 };
  return FRUIT.includes(item) ? { food: 18, joy: 4 } : null;
}

export function feed(pet: Pet, item: string): 'loved' | 'eaten' | 'full' | 'asleep' | 'inedible' {
  const meal = mealOf(item);
  if (!meal) return 'inedible';
  if (pet.asleep) return 'asleep';
  if (pet.food >= 97) return 'full';
  const loved = breedOf.get(pet.breed)!.loves === item;
  pet.food = Math.min(100, pet.food + meal.food);
  pet.joy = Math.min(100, pet.joy + meal.joy + (loved ? 16 : 0));
  return loved ? 'loved' : 'eaten';
}

export function cuddle(pet: Pet, now: number) {
  if (pet.asleep) return false;
  const rested = now - pet.cuddled >= CUDDLE_REST || now < pet.cuddled;
  if (rested) {
    pet.cuddled = now;
    pet.joy = Math.min(100, pet.joy + 10);
  }
  return rested;
}

export const outlook = (pet: Pet) => [moodOf(pet), pet.asleep, ...NEEDS.map((need) => pet[need] >= 99), Math.floor(pet.energy / 5)].join();
export const canPlay = (pet: Pet, cost: number) => !pet.asleep && pet.energy >= cost + FLOOR;

export function played(pet: Pet, cost: number, joy: number) {
  pet.energy = Math.max(FLOOR, pet.energy - cost);
  pet.joy = Math.min(100, pet.joy + joy);
}

export function checkUp(pet: Pet) {
  for (const need of NEEDS) pet[need] = 100;
  pet.asleep = false;
}

export const tidyName = (text: string, fallback: string) => text.replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, NAME_LENGTH).trim() || fallback;
