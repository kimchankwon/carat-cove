import type { Season } from './clock.ts';
import type { Hobby } from './characters.ts';

export type ItemKind = 'fish' | 'bug' | 'forage' | 'flower' | 'crop' | 'seed' | 'material' | 'furniture' | 'home' | 'relic' | 'petfood';
export type Where = 'sea' | 'river';

export interface Item {
  id: string;
  name: string;
  kind: ItemKind;
  sell: number;
  model: string;
  color?: number;
  seasons?: Season[];
  hours?: [number, number];
  where?: Where;
  rarity?: number;
  grows?: { crop: string; hours: number; yield: number };
  buy?: number;
  recipe?: Record<string, number>;
  size?: [number, number];
  solid?: boolean;
  flat?: boolean;
  indoors?: boolean;
  light?: number;
  hobby?: Hobby;
  seat?: { height: number; at: number[]; nap?: boolean };
  use?: 'craft' | 'jukebox' | 'mirror' | 'bed' | 'stage';
}

const all: Item[] = [];
const add = (item: Item) => all.push(item);

const fish = (id: string, name: string, sell: number, color: number, where: Where, rarity: number, hours?: [number, number], seasons?: Season[]) => add({ id, name, kind: 'fish', sell, model: 'fish', color, where, rarity, hours, seasons });
fish('crucian', 'Crucian carp', 14, 0xa8a070, 'river', 10);
fish('minnow', 'Pale minnow', 10, 0xb9d3e0, 'river', 10, [5, 17]);
fish('trout', 'Rainbow trout', 38, 0x7fc4b0, 'river', 5, undefined, ['spring', 'autumn']);
fish('koi', 'Rose koi', 90, 0xff8a76, 'river', 2, [16, 9]);
fish('salmon', 'Autumn salmon', 70, 0xf08a78, 'river', 4, undefined, ['autumn', 'winter']);
fish('eel', 'Midnight eel', 80, 0x4b5072, 'river', 3, [18, 5], ['spring', 'summer', 'autumn']);
fish('horsemackerel', 'Horse mackerel', 12, 0x86a5c8, 'sea', 10);
fish('seabream', 'Red sea bream', 60, 0xff7f8f, 'sea', 4);
fish('clownfish', 'Clownfish', 42, 0xff9a3d, 'sea', 5, undefined, ['spring', 'summer']);
fish('squid', 'Glow squid', 58, 0xe5c5ff, 'sea', 4, [18, 6]);
fish('tuna', 'Winter tuna', 160, 0x4d6ca6, 'sea', 1.5, undefined, ['winter', 'autumn']);
fish('diamondray', 'Diamond ray', 280, 0x92a8d1, 'sea', 0.7);

const bug = (id: string, name: string, sell: number, color: number, rarity: number, hours?: [number, number], seasons?: Season[]) => add({ id, name, kind: 'bug', sell, model: 'bug', color, rarity, hours, seasons });
bug('butterfly', 'White butterfly', 14, 0xffffff, 10, [6, 19], ['spring', 'summer', 'autumn']);
bug('serenity', 'Serenity butterfly', 95, 0x92a8d1, 2, [6, 19], ['spring', 'summer']);
bug('ladybird', 'Ladybird', 18, 0xff4d4d, 7, [7, 18], ['spring', 'summer', 'autumn']);
bug('lacewing', 'Winter lacewing', 16, 0xbfe3c8, 9, [7, 18], ['winter']);
bug('dragonfly', 'Red dragonfly', 26, 0xe2583e, 6, [8, 19], ['summer', 'autumn']);
bug('tiger-beetle', 'Tiger beetle', 75, 0xf2a93b, 2);
bug('moth', 'Lamp moth', 16, 0xcab8a0, 9, [19, 6]);
bug('firefly', 'Firefly', 34, 0xd8ff7a, 7, [19, 4], ['summer', 'spring']);
bug('cricket', 'Evening cricket', 22, 0x7a5a3c, 7, [17, 8], ['autumn', 'winter']);

const forage = (id: string, name: string, sell: number, model: string, color: number, seasons?: Season[]) => add({ id, name, kind: 'forage', sell, model, color, seasons });
forage('scallop', 'Pink scallop', 12, 'shell', 0xffb3c1);
forage('conch', 'Conch', 30, 'conch', 0xffe3c4);
forage('starfish', 'Starfish', 22, 'starfish', 0xffa14f);
forage('crab', 'Shore crab', 34, 'crab', 0xff6f59);
forage('mushroom', 'Wood mushroom', 24, 'mushroom', 0xd9645a, ['autumn', 'winter', 'spring']);
forage('cherry', 'Cherry', 15, 'fruit', 0xe0314d);
forage('peach', 'Peach', 15, 'fruit', 0xffab91);
forage('tangerine', 'Tangerine', 15, 'fruit', 0xff9a2e);

const flower = (id: string, name: string, color: number) => add({ id, name, kind: 'flower', sell: 8, model: 'flower', color, size: [1, 1], solid: false });
flower('tulip', 'Tulip', 0xff6b81);
flower('cosmos', 'Cosmos', 0xffb7d5);
flower('sunflower', 'Sunflower', 0xffc93c);
flower('lavender', 'Lavender', 0xa78bfa);

const crop = (id: string, name: string, sell: number, color: number, hours: number, seedPrice: number) => {
  add({ id, name, kind: 'crop', sell, model: 'crop', color });
  add({ id: `${id}-seed`, name: `${name} seeds`, kind: 'seed', sell: Math.floor(seedPrice / 3), buy: seedPrice, model: 'seeds', color, grows: { crop: id, hours, yield: 3 } });
};
crop('radish', 'Radish', 9, 0xff8fab, 1, 8);
crop('strawberry', 'Strawberry', 16, 0xff4d5e, 4, 18);
crop('potato', 'Potato', 22, 0xd2a45c, 8, 24);
crop('rice', 'Rice', 34, 0xfff4d2, 16, 36);
crop('pumpkin', 'Pumpkin', 60, 0xff9238, 24, 60);

const relic = (id: string, name: string, sell: number, color: number, rarity: number) => add({ id, name, kind: 'relic', sell, model: id, color, rarity });
relic('teacup', 'Boat teacup', 45, 0xffffff, 10);
relic('marble', 'Storm marble', 50, 0x92a8d1, 10);
relic('whistle', 'Tin whistle', 50, 0xc9d2e4, 9);
relic('oldkey', 'Key to nowhere', 60, 0x8a7a6a, 8);
relic('compass', 'Shop compass', 70, 0xffcf5a, 7);
relic('locket', 'Turnip locket', 80, 0xf7a8b4, 6);
relic('musicbox', 'Tiny music box', 95, 0xb9825a, 5);
relic('clockhand', 'Big clock hand', 110, 0x4a4058, 4);
relic('idol', 'Serious frog', 140, 0x7fae92, 3);
relic('crownbit', 'Crown point', 180, 0xffcf5a, 2);

add({ id: 'stardrop', name: 'Star piece', kind: 'material', sell: 25, model: 'stardrop', color: 0xffe08a });
add({ id: 'wood', name: 'Wood', kind: 'material', sell: 4, model: 'log', color: 0xa9764a });
add({ id: 'stone', name: 'Stone', kind: 'material', sell: 5, model: 'stone', color: 0xaab2c4 });
add({ id: 'crystal', name: 'Carat crystal', kind: 'material', sell: 40, model: 'crystal', color: 0x92a8d1 });
add({ id: 'weed', name: 'Clover', kind: 'material', sell: 2, model: 'clover', color: 0x6fbf62 });

const furniture = (id: string, name: string, price: number, size: [number, number], extra: Partial<Item> = {}) => add({ id, name, kind: 'furniture', sell: Math.round(price / 4), buy: price, model: id, size, solid: true, ...extra });
const crafted = (id: string, name: string, value: number, size: [number, number], recipe: Record<string, number>, extra: Partial<Item> = {}) => add({ id, name, kind: 'furniture', sell: Math.round(value / 3), model: id, size, solid: true, recipe, ...extra });
crafted('fence', 'Picket fence', 12, [1, 1], { wood: 2 }, { color: 0xffffff });
crafted('bench', 'Log bench', 45, [2, 1], { wood: 6 }, { seat: { height: 0.59, at: [-0.46, 0.46] }, color: 0xe2b98a });
crafted('campfire', 'Campfire', 50, [1, 1], { wood: 4, stone: 3 }, { light: 0xffa14f });
crafted('lantern', 'Stone lantern', 60, [1, 1], { stone: 6 }, { light: 0xffc56e });
crafted('potplant', 'Pot plant', 36, [1, 1], { weed: 5, stone: 2 }, { hobby: 'garden' });
crafted('planter', 'Flower planter', 48, [2, 1], { wood: 4, tulip: 2 }, { hobby: 'garden' });
crafted('table', 'Wooden table', 60, [2, 2], { wood: 8 }, { hobby: 'cooking', color: 0xe2b98a });
crafted('chair', 'Wooden chair', 30, [1, 1], { wood: 4 }, { seat: { height: 0.56, at: [0] }, color: 0xe2b98a });
crafted('workbench', 'Workbench', 60, [2, 1], { wood: 8, stone: 2 }, { use: 'craft', sell: 0 });
crafted('shelltable', 'Scallop table', 90, [2, 2], { scallop: 4, stone: 4 }, { color: 0xffb3c1 });
crafted('swing', 'Garden swing', 140, [3, 2], { wood: 14, stone: 4 }, { seat: { height: 0.73, at: [-0.42, 0.42] } });
crafted('crystallamp', 'Carat crystal lamp', 180, [1, 1], { crystal: 2, stone: 4 }, { light: 0x9fbcff });
crafted('teaset', 'Tea set', 120, [2, 1], { stone: 6, wood: 6, lavender: 2 }, { hobby: 'tea' });
crafted('fountain', 'Plaza fountain', 400, [3, 3], { stone: 24, crystal: 3 });
crafted('stage', 'Concert stage', 900, [9, 5], { wood: 40, stone: 30, crystal: 6 }, { light: 0xffa9c6, use: 'stage' });

furniture('bed', 'Cloud bed', 220, [2, 3], { use: 'bed', color: 0xf7cac9, seat: { height: 0.72, at: [0], nap: true } });
furniture('sofa', 'Soft sofa', 260, [3, 1], { color: 0x92a8d1, seat: { height: 0.67, at: [-0.8, 0, 0.8] } });
furniture('rug', 'Round rug', 120, [3, 3], { solid: false, flat: true, color: 0xf7cac9 });
furniture('bookshelf', 'Bookshelf', 180, [2, 1], { hobby: 'reading', color: 0xb9825a });
furniture('floorlamp', 'Floor lamp', 110, [1, 1], { light: 0xffcf86 });
furniture('stove', 'Little stove', 320, [2, 1], { hobby: 'cooking', color: 0xbfe0e8 });
furniture('jukebox', 'Jukebox', 380, [1, 1], { use: 'jukebox', light: 0xff9fd0, hobby: 'music' });
furniture('mirror', 'Dressing mirror', 160, [1, 1], { use: 'mirror' });
furniture('piano', 'Upright piano', 680, [2, 1], { hobby: 'music', color: 0x6d4a3c });
furniture('guitar', 'Acoustic guitar', 240, [1, 1], { hobby: 'music' });
furniture('microphone', 'Stage microphone', 150, [1, 1], { hobby: 'music' });
furniture('speaker', 'Tall speaker', 280, [1, 1], { hobby: 'dance' });
furniture('discoball', 'Mirror ball', 420, [1, 1], { hobby: 'dance', light: 0xd8c4ff });
furniture('arcade', 'Arcade cabinet', 520, [1, 1], { hobby: 'games', light: 0x7fe8ff });
furniture('recordplayer', 'Record player', 300, [1, 1], { hobby: 'fishing' });
furniture('weights', 'Weight rack', 200, [2, 1], { hobby: 'exercise' });
furniture('puzzlebox', 'Puzzle cube', 170, [1, 1], { hobby: 'puzzles' });
furniture('lightstick', 'Giant light stick', 360, [1, 1], { light: 0xffa9c6, hobby: 'dance' });
furniture('streetlamp', 'Street lamp', 140, [1, 1], { light: 0xffcf86 });
furniture('parasol', 'Beach parasol', 190, [2, 2], { color: 0xffa9c6 });
furniture('banner', 'Carat banner', 130, [2, 1]);
furniture('neon17', 'Neon 17 sign', 340, [2, 1], { light: 0xffa9c6, hobby: 'dance' });
furniture('pompoms', 'Pom-pom box', 110, [1, 1], { hobby: 'dance' });
furniture('photowall', 'Photo card wall', 240, [2, 1], { hobby: 'reading' });
furniture('cloudsofa', 'Little cloud sofa', 420, [3, 1], { seat: { height: 0.76, at: [-0.7, 0.1, 0.8] } });
furniture('boombox', 'Boombox', 260, [2, 1], { hobby: 'music', color: 0x92a8d1 });
furniture('balloons', 'Fan balloons', 90, [1, 1]);
crafted('arch', 'Diamond arch', 260, [3, 1], { crystal: 2, tulip: 4, lavender: 4, wood: 6 }, { solid: false });
crafted('crystalfence', 'Crystal fence', 60, [1, 1], { stone: 2, scallop: 1 });
crafted('starlamp', 'Star lamp', 150, [1, 1], { stardrop: 3, stone: 2 }, { light: 0xffe08a });
crafted('moonseat', 'Moon seat', 260, [3, 1], { stardrop: 6, wood: 6 }, { seat: { height: 0.62, at: [-0.4, 0.4] }, light: 0xffe08a });
crafted('telescope', 'Telescope', 220, [1, 1], { stardrop: 4, stone: 4, wood: 4 }, { hobby: 'puzzles' });
crafted('startree', 'Star tree', 420, [2, 2], { stardrop: 10, wood: 10, crystal: 1 }, { light: 0xffe08a });
add({ id: 'cake', name: 'Birthday cake', kind: 'furniture', sell: 40, model: 'cake', size: [1, 1], solid: true, hobby: 'cooking' });
add({ id: 'trophy', name: 'Concert trophy', kind: 'furniture', sell: 0, model: 'trophy', size: [1, 1], solid: true });

const petfood = (id: string, name: string, price: number) => add({ id, name, kind: 'petfood', sell: Math.floor(price / 4), buy: price, model: id });
petfood('petbiscuit', 'Bone biscuit', 8);
petfood('petsupper', 'Warm pet supper', 22);
petfood('petstar', 'Star treat', 18);
furniture('petcushion', 'Pet cushion', 90, [1, 1], { solid: false, color: 0xf7a8b4 });
furniture('petbowl', 'Pet bowl', 45, [1, 1], { solid: false, color: 0x92a8d1 });
furniture('petball', 'Bouncy ball', 40, [1, 1], { solid: false, color: 0xf7a8b4 });
furniture('pettree', 'Climbing post', 260, [1, 1]);
furniture('gachapon', 'Capsule machine', 380, [1, 1], { hobby: 'games', light: 0xffa9c6 });

add({ id: 'homekit', name: 'Home kit', kind: 'home', sell: 0, model: 'home', size: [5, 4], solid: true, color: 0xf7cac9 });

export const ITEMS: Record<string, Item> = Object.fromEntries(all.map((item) => [item.id, item]));
export const itemsOf = (kind: ItemKind) => all.filter((item) => item.kind === kind);
export const RECIPES = all.filter((item) => item.recipe);
export const SHOP_POOL = all.filter((item) => item.kind === 'furniture' && item.buy);
export const COLLECTIBLE = all.filter((item) => ['fish', 'bug', 'forage', 'flower', 'crop', 'relic'].includes(item.kind));

export function available(item: Item, hour: number, season: Season) {
  if (item.seasons && !item.seasons.includes(season)) return false;
  if (!item.hours) return true;
  const [from, to] = item.hours;
  return from < to ? hour >= from && hour < to : hour >= from || hour < to;
}

export function draw(list: Item[], random: () => number = Math.random) {
  const total = list.reduce((sum, item) => sum + (item.rarity ?? 1), 0);
  let roll = random() * total;
  for (const item of list) {
    roll -= item.rarity ?? 1;
    if (roll <= 0) return item;
  }
  return list[list.length - 1];
}

export interface Shape {
  size: [number, number];
  solid: boolean;
  model: string;
  fixed?: boolean;
  color?: number;
  light?: number;
  flat?: boolean;
}

const NATURE: Record<string, Shape> = {
  tree: { size: [1, 1], solid: true, model: 'tree' },
  pine: { size: [1, 1], solid: true, model: 'pine' },
  'tree-cherry': { size: [1, 1], solid: true, model: 'fruittree', color: 0xe0314d },
  'tree-peach': { size: [1, 1], solid: true, model: 'fruittree', color: 0xffab91 },
  'tree-tangerine': { size: [1, 1], solid: true, model: 'fruittree', color: 0xff9a2e },
  rock: { size: [2, 1], solid: true, model: 'rock' },
  bush: { size: [1, 1], solid: true, model: 'bush' },
  weed: { size: [1, 1], solid: false, model: 'clover', color: 0x6fbf62 },
  spark: { size: [1, 1], solid: false, model: 'spark', fixed: true },
  bottle: { size: [1, 1], solid: false, model: 'bottle', fixed: true },
  bridge: { size: [9, 3], solid: false, model: 'bridge', fixed: true },
  shop: { size: [7, 4], solid: true, model: 'shop', light: 0xffcf86 },
  house: { size: [6, 4], solid: true, model: 'house', light: 0xffcf86 },
  home: { size: [5, 4], solid: true, model: 'home', light: 0xffcf86 },
  petshop: { size: [6, 4], solid: true, model: 'petshop', light: 0xffcf86 },
  arcadehall: { size: [7, 4], solid: true, model: 'arcadehall', light: 0xe0b8ff },
  petcounter: { size: [4, 1], solid: true, model: 'petcounter' },
  vettable: { size: [2, 1], solid: true, model: 'vettable' },
  foodshelf: { size: [2, 1], solid: true, model: 'foodshelf' },
  tosscabinet: { size: [2, 2], solid: true, model: 'tosscabinet', light: 0x46667c },
  bumpcabinet: { size: [2, 2], solid: true, model: 'bumpcabinet', light: 0x7c4c60 },
  hushfallcabinet: { size: [2, 2], solid: true, model: 'hushfallcabinet', light: 0x5a5280 },
  prizecounter: { size: [3, 1], solid: true, model: 'prizecounter' },
};

export const BUILDINGS = ['house', 'shop', 'petshop', 'arcadehall', 'home'];
export const PUBLIC: Record<string, { room: string; name: string; color: number; spot: [number, number] }> = {
  petshop: { room: 'petshop', name: 'the pet shop', color: 0x8fd3b8, spot: [38, 54] },
  arcadehall: { room: 'arcade', name: 'the arcade', color: 0xb9a8ff, spot: [76, 57] },
};
export const COUNTERS: Record<string, number> = { petcounter: 1.3, foodshelf: 2.2, vettable: 1.2, tosscabinet: 2.2, bumpcabinet: 2.2, hushfallcabinet: 2.2, prizecounter: 1.2 };
export const isShape = (kind: string) => Object.hasOwn(NATURE, kind) || Object.hasOwn(ITEMS, kind);
export const keepsake = (item: Item) => item.id === 'workbench' || item.kind === 'home';

const shapes = new Map<string, Shape>();
export function shapeOf(kind: string): Shape {
  let shape = shapes.get(kind);
  if (!shape) {
    const item = ITEMS[kind];
    shape = NATURE[kind] ?? { size: item?.size ?? [1, 1], solid: item?.solid ?? false, model: item?.model ?? 'stone', color: item?.color, light: item?.light, flat: item?.flat };
    shapes.set(kind, shape);
  }
  return shape;
}
