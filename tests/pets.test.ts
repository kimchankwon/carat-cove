import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync } from 'node:fs';
import { Clock, HOUR } from '../src/clock.ts';
import { MINITEEN } from '../src/characters.ts';
import { BUILDINGS, ITEMS, PUBLIC, shapeOf } from '../src/items.ts';
import { readSave } from '../src/keep.ts';
import { BREEDS, CHECK_UP, FLOOR, NEEDS, canPlay, cuddle, feed, mealOf, moodOf, newPet, settle, tidyName } from '../src/pets.ts';
import { layIsland } from '../src/island.ts';
import { PUBLIC_ROOMS } from '../src/rooms.ts';
import { TILL, Village, doorOf, footprint, type Save } from '../src/village.ts';

const fresh = (player = 'tamtam') => Village.create(player, new Clock());
const old = (change: (save: Save) => void = () => undefined) => {
  const save = JSON.parse(JSON.stringify(fresh().save)) as Save;
  const { placed, paths } = layIsland(save.residents, {}, false);
  save.places.island = placed;
  save.paths = paths;
  for (const key of ['pets', 'out', 'best'] as const) delete (save as Partial<Save>)[key];
  change(save);
  return JSON.stringify(save);
};

test('all 19 pets have art, a price and a favourite they can eat', () => {
  assert.equal(BREEDS.length, 19);
  for (const breed of BREEDS) {
    assert.ok(existsSync(new URL(`../public/pets/${breed.id}.webp`, import.meta.url)), breed.id);
    assert.ok(ITEMS[breed.loves] && mealOf(breed.loves), breed.id);
    assert.ok(!MINITEEN.some((m) => m.id === breed.id));
  }
});

test('needs fade slowly, stop at the floor and never end in illness', () => {
  const pet = newPet(1, BREEDS[0], 0);
  settle(pet, 2 * HOUR);
  assert.equal(Math.round(pet.food), 58);
  settle(pet, 400 * HOUR);
  for (const need of NEEDS) assert.ok(pet[need] >= FLOOR, need);
  assert.equal(moodOf(pet), 'sleepy');
  assert.equal(moodOf({ ...pet, energy: 60 }), 'hungry');
  assert.equal(moodOf({ ...pet, energy: 60, food: 60 }), 'sulky');
  settle(pet, 0);
  assert.equal(pet.seen, 0);
});

test('a nap refills energy, then the pet wakes', () => {
  const pet = { ...newPet(1, BREEDS[0], 0), energy: 20, asleep: true };
  assert.equal(moodOf(pet), 'asleep');
  assert.equal(canPlay(pet, 1), false);
  settle(pet, 10000);
  assert.equal(pet.energy, 26);
  settle(pet, 150000);
  assert.equal(pet.asleep, false);
  assert.equal(pet.energy, 100);
});

test('favourites please most, full pets refuse, and shells are not food', () => {
  const plain = { ...newPet(1, BREEDS[0], 0), food: 40, joy: 40 };
  const treat = { ...plain };
  assert.equal(feed(plain, 'trout'), 'eaten');
  assert.equal(feed(treat, BREEDS[0].loves), 'loved');
  assert.ok(treat.joy > plain.joy);
  assert.equal(feed({ ...plain, food: 100 }, 'trout'), 'full');
  assert.equal(feed(plain, 'scallop'), 'inedible');
  assert.equal(feed({ ...plain, asleep: true }, 'trout'), 'asleep');
});

test('cuddles count once in a while', () => {
  const pet = { ...newPet(1, BREEDS[0], 0), joy: 40 };
  assert.equal(cuddle(pet, 100000), true);
  assert.equal(cuddle(pet, 101000), false);
  assert.equal(pet.joy, 50);
  assert.equal(cuddle(pet, 130000), true);
});

test('adopting costs gems once per kind and the first pet comes along', () => {
  const village = fresh();
  assert.equal(village.adopt('gemling-blue'), null);
  village.save.gems = 5000;
  const first = village.adopt('gemling-blue')!;
  assert.equal(village.save.out, first.id);
  assert.equal(village.adopt('gemling-blue'), null);
  const second = village.adopt('kirby', '  Star   puff ')!;
  assert.deepEqual([first.name, second.name], ['Bluey', 'Star puff']);
  assert.equal(village.save.out, first.id);
  assert.equal(village.save.gems, 5000 - 700 - 2600);
  village.gain('petbiscuit');
  assert.equal(village.feedPet(second.id, 'petbiscuit'), 'eaten');
  assert.equal(village.count('petbiscuit'), 0);
  assert.equal(village.feedPet(second.id, 'petbiscuit'), null);
  second.food = 20;
  assert.equal(village.checkPet(second.id), true);
  assert.equal(second.food, 100);
  assert.equal(village.save.gems, 1700 - CHECK_UP);
});

test('a tired pet cannot play, and arcade gems stop at the daily limit', () => {
  const village = fresh();
  village.save.gems = 700;
  const pet = village.adopt('gemling-pink')!;
  pet.energy = 20;
  assert.equal(village.petPlays(pet.id, 8, 5), false);
  pet.energy = 60;
  assert.equal(village.petPlays(pet.id, 8, 5), true);
  assert.equal(Math.round(pet.energy), 52);
  assert.equal(village.earn('cabinets', 200), 200);
  assert.equal(village.earn('cabinets', 200), TILL.cabinets - 200);
  assert.equal(village.earn('cabinets', 200), 0);
  assert.equal(village.earn('hushfall', 50), 50);
  assert.equal(village.save.gems, TILL.cabinets + 50);
  assert.equal(village.record('toss', 4), true);
  assert.equal(village.record('toss', 3), false);
});

test('pets survive a save, and nonsense pets are dropped', () => {
  const village = fresh();
  village.save.gems = 9000;
  village.adopt('mametchi');
  const back = readSave(JSON.stringify(village.save));
  assert.deepEqual(back.pets, village.save.pets);
  assert.equal(back.out, village.save.out);
  const odd = JSON.parse(JSON.stringify(village.save));
  odd.pets.push({ id: 5, breed: 'bongbongee' }, { id: 'x', breed: 'kirby' }, { ...odd.pets[0] }, { id: 77, breed: 'kirby', name: '  ', food: 900, joy: -4 }, null);
  odd.out = 5;
  const read = readSave(JSON.stringify(odd));
  assert.deepEqual(read.pets.map((pet) => pet.breed), ['mametchi', 'kirby']);
  assert.equal(read.pets[1].name, 'Poyo');
  assert.equal(read.pets[1].food, 100);
  assert.equal(read.pets[1].joy, 60);
  assert.equal(read.out, null);
  assert.ok(read.nextId > 77);
});

test('names are tidied', () => {
  assert.equal(tidyName('  Big\n Bean  ', 'Mochi'), 'Big Bean');
  assert.equal(tidyName('   ', 'Mochi'), 'Mochi');
  assert.ok(tidyName('a'.repeat(40), 'Mochi').length <= 14);
});

test('a new island has a pet shop and an arcade with open doors and nothing on top of them', () => {
  const village = fresh();
  const island = village.placed('island');
  for (const kind of Object.keys(PUBLIC)) {
    const hall = island.find((item) => item.kind === kind)!;
    const door = doorOf(hall);
    assert.ok(village.connected('island', 63, 60, door.x, door.z), kind);
    const [w, d] = footprint(kind, 0);
    assert.deepEqual(island.filter((item) => item !== hall && item.x + footprint(item.kind, item.turn)[0] > hall.x && item.x < hall.x + w && item.z + footprint(item.kind, item.turn)[1] > hall.z && item.z < hall.z + d), []);
    assert.equal(Object.keys(village.save.paths).some((key) => { const [x, z] = key.split(',').map(Number); return x >= hall.x && x < hall.x + w && z >= hall.z && z < hall.z + d; }), false, `${kind} stands on a path`);
  }
});

test('an old island gets both buildings and keeps everything the player put down', () => {
  const text = old((save) => {
    for (let x = 36; x < 48; x += 2) save.places.island.push({ id: save.nextId++, kind: 'bench', x, z: 55, turn: 0 });
    save.places.island.push({ id: save.nextId++, kind: 'radish-seed', x: 78, z: 59, turn: 0, planted: 5 });
  });
  const kept = (save: Save) => save.places.island.filter((item) => !BUILDINGS.includes(item.kind) && (ITEMS[item.kind]?.kind === 'furniture' || ITEMS[item.kind]?.kind === 'seed')).length;
  const before = readSave(text);
  const count = kept(before);
  const village = new Village(before, new Clock());
  for (const kind of Object.keys(PUBLIC)) assert.equal(village.placed('island').filter((item) => item.kind === kind).length, 1);
  assert.equal(kept(village.save), count);
  village.catchUp();
  assert.equal(village.news.filter((line) => line.includes('has opened')).length, 2);
  const again = new Village(readSave(JSON.stringify(village.save)), new Clock());
  assert.equal(again.placed('island').length, village.placed('island').length);
  again.catchUp();
  assert.equal(again.news.some((line) => line.includes('opened')), false);
});

for (const [how, moves] of [['moved', true], ['placed', false]] as const) test(`plants the player ${how} stay where they are`, () => {
  const [sx, sz] = PUBLIC.petshop.spot;
  const arranged: number[] = [];
  const text = old((save) => {
    const wild = save.places.island.filter((item) => ['tree', 'pine'].includes(item.kind));
    for (let z = sz - 4; z < sz + 8; z += 2) for (let x = sx - 4; x < sx + 10; x += 2) {
      if (moves) Object.assign(wild[arranged.length], { x, z });
      else save.places.island.push({ id: save.nextId++, kind: 'tulip', x, z, turn: 0 });
      arranged.push(moves ? wild[arranged.length].id : save.nextId - 1);
    }
  });
  const save = readSave(text);
  const before = new Map(save.places.island.map((item) => [item.id, `${item.kind} ${item.x} ${item.z}`]));
  const village = new Village(save, new Clock());
  const after = new Map(village.placed('island').map((item) => [item.id, `${item.kind} ${item.x} ${item.z}`]));
  assert.ok(arranged.length > 20);
  arranged.forEach((id) => assert.equal(after.get(id), before.get(id)));
  for (const kind of Object.keys(PUBLIC)) assert.equal(village.placed('island').filter((item) => item.kind === kind).length, 1);
});

test('earnings over the daily limit load as a used up limit', () => {
  const save = JSON.parse(JSON.stringify(fresh().save)) as Save;
  save.today.earned = { cabinets: TILL.cabinets + 60, hushfall: 20 };
  const village = new Village(readSave(JSON.stringify(save)), new Clock());
  const { gems } = village.save;
  assert.equal(village.left('cabinets'), 0);
  assert.equal(village.earn('cabinets', 40), 0);
  assert.equal(village.left('hushfall'), TILL.hushfall - 20);
  assert.equal(village.save.gems, gems);
});

test('a crowded island waits for room instead of removing anything', () => {
  const text = old((save) => {
    save.places.island = save.places.island.filter((item) => ['house', 'shop', 'home', 'bridge'].includes(item.kind));
    for (let z = 2; z < 110; z += 3) for (let x = 2; x < 142; x += 3) save.places.island.push({ id: save.nextId++, kind: 'fence', x, z, turn: 0 });
  });
  const save = readSave(text);
  const pieces = save.places.island.length;
  const village = new Village(save, new Clock());
  assert.equal(village.placed('island').length, pieces);
  village.catchUp();
  assert.ok(village.news.some((line) => line.includes('needs a clear patch')));
});

test('public rooms fit, leave the way in clear and are never saved', () => {
  const village = fresh();
  for (const [place, list] of Object.entries(PUBLIC_ROOMS)) {
    assert.equal(new Set(list.map((item) => item.id)).size, list.length);
    const taken = new Set<string>();
    for (const item of list) {
      const [w, d] = footprint(item.kind, item.turn);
      assert.ok(item.x + w <= 12 && item.z + d <= 10, item.kind);
      if (shapeOf(item.kind).flat) continue;
      for (let z = item.z; z < item.z + d; z++) for (let x = item.x; x < item.x + w; x++) {
        assert.ok(!taken.has(`${x},${z}`), `${place} ${item.kind} overlaps`);
        taken.add(`${x},${z}`);
      }
    }
    for (const item of list.filter((one) => /cabinet|counter|table|shelf/.test(one.kind) && one.kind !== 'prizecounter')) assert.ok(village.connected(place, 6, 9.5, item.x + 0.5, item.z + footprint(item.kind, item.turn)[1] + 0.5), `${place} ${item.kind}`);
    village.placed(place);
    assert.equal(Object.hasOwn(village.save.places, place), false);
  }
});
