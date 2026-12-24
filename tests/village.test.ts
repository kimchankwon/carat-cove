import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MINITEEN, routineAt } from '../src/characters.ts';
import { Clock, HOUR, seasonOf } from '../src/clock.ts';
import { ITEMS, RECIPES } from '../src/items.ts';
import { Village, doorOf } from '../src/village.ts';

const fresh = (player = 'tamtam') => Village.create(player, new Clock());

test('every loved item, crop and ingredient exists', () => {
  MINITEEN.forEach((m) => m.loves.forEach((id) => assert.ok(ITEMS[id], `${m.id} loves ${id}`)));
  RECIPES.forEach((item) => Object.keys(item.recipe!).forEach((id) => assert.ok(ITEMS[id], id)));
});

test('every character has somewhere to be at every hour and sleeps indoors', () => {
  for (const m of MINITEEN) {
    const doing = Array.from({ length: 96 }, (_, i) => routineAt(m, i / 4));
    assert.ok(doing.some((stop) => stop.doing === 'sleep'));
    assert.ok(doing.filter((stop) => stop.doing === 'hobby').length > 20);
  }
});

test('someone is awake at any hour of the evening', () => {
  for (const hour of [20, 22, 23.5, 0.5, 2]) assert.ok(MINITEEN.some((m) => routineAt(m, hour).doing !== 'sleep'), `${hour}`);
});

test('seasons are opposite in each hemisphere', () => {
  assert.equal(seasonOf(11, 'south'), 'summer');
  assert.equal(seasonOf(11, 'north'), 'winter');
});

test('all 14 can start, with three other neighbours whose doors are reachable', () => {
  for (const m of MINITEEN) {
    const village = fresh(m.id);
    assert.equal(village.save.residents.length, 3);
    assert.ok(!village.save.residents.includes(m.id));
    for (const home of village.placed('island').filter((item) => item.kind === 'home')) assert.equal(village.blocked('island', doorOf(home).x, doorOf(home).z), false);
    const spot = [...Array(144).keys()].find((x) => village.canPlace('island', 'fence', x, 58, 0) === null);
    assert.ok(spot !== undefined);
  }
});

test('a placement cannot seal a door', () => {
  const village = fresh();
  const home = village.placed('island').find((item) => item.kind === 'home')!;
  const door = doorOf(home);
  village.save.places.island = village.placed('island').filter((item) => !['weed', 'tulip', 'cosmos', 'sunflower', 'lavender'].includes(item.kind));
  village.changed('island');
  assert.equal(village.canPlace('island', 'fence', Math.floor(door.x), Math.floor(door.z), 0), 'That would block the way to a door.');
});

test('time away never takes anything and brings good news', () => {
  const clock = new Clock();
  const village = Village.create('doa', clock);
  const before = JSON.stringify(village.save.friendship);
  const gems = village.save.gems;
  const crop = village.plant('radish-seed', ...openTile(village));
  assert.ok(crop);
  clock.offset += 14 * 24 * HOUR;
  village.catchUp();
  assert.equal(village.save.gems, gems);
  assert.ok(village.news.length > 0);
  assert.equal(village.growth(crop!), 1);
  for (const [pair, value] of Object.entries(JSON.parse(before))) assert.ok(village.save.friendship[pair] >= (value as number));
});

test('requests pay out once and raise the star count', () => {
  const village = fresh();
  const id = village.save.residents[0];
  const request = village.requestFrom(id)!;
  request.accepted = true;
  assert.equal(request.kind === 'bring' ? village.finishRequest(id) : null, null);
  village.gain(request.item, request.count);
  const stars = village.stars();
  const gems = village.save.gems;
  assert.ok(village.finishRequest(id));
  assert.equal(village.save.gems, gems + request.gems);
  assert.ok(village.stars() > stars);
  assert.equal(village.finishRequest(id), null);
  assert.equal(village.requestFrom(id), null);
});

test('switching player keeps friendships and turns the old player into a neighbour', () => {
  const village = fresh('tamtam');
  const other = village.save.residents[0];
  village.befriend('tamtam', other, 40);
  village.switchPlayer(other);
  assert.equal(village.save.player, other);
  assert.ok(village.save.residents.includes('tamtam'));
  assert.equal(village.friendship('tamtam', other), 40);
});

test('crafting uses the ingredients and saves round-trip', () => {
  const village = fresh();
  village.gain('wood', 10);
  const wood = village.count('wood');
  assert.ok(village.craft('bench'));
  assert.equal(village.count('wood'), wood - 6);
  assert.equal(village.craft('stage'), false);
  assert.deepEqual(Village.parse(JSON.stringify(village.save)), JSON.parse(JSON.stringify(village.save)));
  assert.throws(() => Village.parse('{"version":2}'));
});

test('stars unlock home kits until all 13 neighbours live here', () => {
  const village = fresh();
  assert.equal(village.kitsOwed(), 0);
  village.save.requestsDone = 200;
  assert.equal(village.kitsOwed(), 10);
  village.gain('homekit', 10);
  for (const m of village.waiting()) assert.ok(village.moveIn(m.id, 1, 1));
  assert.ok(village.concertReady());
  assert.equal(village.kitsOwed(), 0);
});

function openTile(village: Village): [number, number] {
  for (let z = 50; z < 70; z++) for (let x = 30; x < 80; x++) if (village.canPlace('island', 'fence', x, z, 0) === null && !village.itemAt('island', x, z) && !village.save.paths[`${x},${z}`]) return [x, z];
  throw new Error('No open tile');
}
