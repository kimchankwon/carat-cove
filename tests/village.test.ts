import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MINITEEN, routineAt } from '../src/characters.ts';
import { Clock, HOUR, homeHemisphere, seasonOf } from '../src/clock.ts';
import { ITEMS, RECIPES, available, itemsOf } from '../src/items.ts';
import { Keeper, readSave } from '../src/keep.ts';
import { one, several } from '../src/nouns.ts';
import { SAVE_KEY, Village, doorOf } from '../src/village.ts';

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
  assert.deepEqual(readSave(JSON.stringify(village.save)), JSON.parse(JSON.stringify(village.save)));
  assert.throws(() => readSave('{"version":2}'));
});

test('stars unlock home kits until all 13 neighbours live here', () => {
  const village = fresh();
  assert.equal(village.kitsOwed(), 0);
  village.save.requestsDone = 200;
  assert.equal(village.kitsOwed(), 10);
  village.gain('homekit', 10);
  assert.equal(village.moveIn(village.waiting()[0].id, 1, 1), false);
  for (const m of village.waiting()) assert.ok(village.moveIn(m.id, ...homeSite(village)));
  assert.ok(village.concertReady());
  assert.equal(village.kitsOwed(), 0);
});

function openTile(village: Village): [number, number] {
  for (let z = 50; z < 70; z++) for (let x = 30; x < 80; x++) if (village.canPlace('island', 'fence', x, z, 0) === null && !village.itemAt('island', x, z) && !village.save.paths[`${x},${z}`]) return [x, z];
  throw new Error('No open tile');
}

test('first steps pay once and daily plans pay once each', () => {
  const village = fresh();
  const before = village.save.gems;
  assert.equal(village.did('talk').some((done) => done.gems === 40), true);
  assert.equal(village.save.steps.includes('talk'), true);
  assert.ok(village.save.gems >= before + 40);
  const plans = village.plans();
  assert.equal(new Set(plans.map((plan) => plan.deed)).size, 3);
  for (const plan of plans) village.did(plan.deed, plan.count);
  const settled = village.save.gems;
  for (const plan of plans) village.did(plan.deed, plan.count);
  assert.equal(village.save.gems, settled);
});

test('a neighbour hands over their photo card once at five hearts', () => {
  const village = fresh();
  const [friend] = village.save.residents;
  assert.equal(village.earnCard(friend), false);
  village.befriend(village.save.player, friend, 50);
  assert.equal(village.earnCard(friend), true);
  assert.equal(village.earnCard(friend), false);
});

function homeSite(village: Village): [number, number] {
  for (let z = 20; z < 92; z++) for (let x = 14; x < 118; x++) if (!village.canPlace('island', 'homekit', x, z, 0)) return [x, z];
  throw new Error('No room for a home');
}

const memory = (start: Record<string, string> = {}) => {
  const held = new Map(Object.entries(start));
  return { getItem: (key: string) => held.get(key) ?? null, setItem: (key: string, value: string) => void held.set(key, value), removeItem: (key: string) => void held.delete(key) } as unknown as Storage;
};

test('a damaged save is repaired or refused, never half loaded', () => {
  const good = fresh().save;
  const text = JSON.stringify(good);
  const changed = (change: (save: Record<string, any>) => void) => { const save = JSON.parse(text); change(save); return JSON.stringify(save); };
  for (const change of [(s: any) => { s.places.island = []; }, (s: any) => { delete s.places; }, (s: any) => { s.player = 'nobody'; }, (s: any) => { s.places.island = s.places.island.filter((i: any) => i.kind !== 'house'); }]) assert.throws(() => readSave(changed(change)));
  assert.throws(() => readSave('null'));
  const mended = readSave(changed((s) => { delete s.gems; delete s.today; delete s.friendship; s.pockets = { wood: 3, nonsense: 4, stone: -2 }; s.places.island.push({ id: 5, kind: 'constructor', x: 1, z: 1 }); s.residents.push('ghost'); }));
  assert.equal(mended.gems, 0);
  assert.deepEqual(mended.pockets, { wood: 3 });
  assert.deepEqual(mended.residents, good.residents);
  assert.equal(mended.places.island.length, good.places.island.length);
  const village = new Village(mended, new Clock());
  village.catchUp();
  assert.ok(village.stars() >= 0);
});

test('a broken save falls back to the last good one and is never overwritten silently', () => {
  const text = JSON.stringify(fresh().save);
  const store = memory({ [SAVE_KEY]: text });
  assert.equal((new Keeper(store).load() as { rescued: boolean }).rescued, false);
  store.setItem(SAVE_KEY, '{"version":1');
  assert.equal((new Keeper(store).load() as { rescued: boolean }).rescued, true);
  assert.deepEqual(new Keeper(memory({ [SAVE_KEY]: 'junk' })).load(), { broken: 'junk' });
  assert.equal(new Keeper(memory()).load(), null);
});

test('a full disk never costs a good save, and old saves skip the tutorial', () => {
  const save = fresh().save;
  save.gems = 777;
  const store = memory({ [SAVE_KEY]: JSON.stringify(save) });
  store.setItem = () => { throw new Error('full'); };
  assert.equal((new Keeper(store).load() as { save: typeof save }).save.gems, 777);
  const old = JSON.parse(JSON.stringify(save));
  for (const key of ['steps', 'cards', 'played', 'trophy']) delete old[key];
  assert.deepEqual(readSave(JSON.stringify(old)).steps, []);
  old.requestsDone = 5;
  assert.equal(new Village(readSave(JSON.stringify(old)), new Clock()).nextStep(), null);
  old.squabble = { pair: save.residents.slice(0, 2), over: '<img src=x onerror=alert(1)>' };
  old.moods = { doa: { feel: '"><b>', until: 9e15 } };
  const cleaned = readSave(JSON.stringify(old));
  assert.equal(cleaned.squabble, null);
  assert.deepEqual(cleaned.moods, {});
});

test('only the newest tab may save', () => {
  const store = memory();
  const { save } = fresh();
  const first = new Keeper(store);
  const second = new Keeper(store);
  let taken = 0;
  first.onTaken = () => taken++;
  first.claim();
  assert.equal(first.write(save), 'saved');
  second.claim();
  assert.equal(first.write({ ...save, gems: 1 }), 'taken');
  assert.equal(taken, 1);
  assert.equal(second.write({ ...save, gems: 9 }), 'saved');
  assert.equal(readSave(store.getItem(SAVE_KEY)!).gems, 9);
});

test('an unanswered favour is forgotten overnight and an accepted one can be dropped', () => {
  const clock = new Clock();
  const village = Village.create('tamtam', clock);
  const [a, b] = village.save.residents;
  village.requestFrom(a);
  village.requestFrom(b)!.accepted = true;
  clock.offset += 26 * HOUR;
  village.startDay();
  assert.equal(village.save.requests[a], undefined);
  assert.ok(village.save.requests[b]);
  village.decline(b);
  assert.equal(village.save.requests[b], undefined);
});

test('becoming the person a parcel is for clears that parcel', () => {
  const village = fresh();
  const [from, to] = village.save.residents;
  village.save.requests[from] = { kind: 'deliver', item: 'tulip', count: 1, to, gems: 50, reward: 'rug', accepted: true };
  village.switchPlayer(to);
  assert.equal(village.save.requests[from], undefined);
});

test('stars survive a character swap and cannot be farmed with fences', () => {
  const village = fresh();
  const [friend, other] = village.save.residents;
  village.befriend('tamtam', friend, 60);
  const stars = village.stars();
  assert.ok(stars >= 6);
  village.switchPlayer(other);
  assert.equal(village.stars(), stars);
  for (let i = 0; i < 400; i++) village.save.places.island.push({ id: 500000 + i, kind: 'fence', x: 0, z: 0, turn: 0 });
  assert.ok(village.stars() <= stars + 21);
});

test('the workbench can never be lost', () => {
  const village = fresh();
  village.gain('workbench');
  assert.equal(village.sell('workbench', 1), 0);
  assert.equal(village.give(village.save.residents[0], 'workbench'), null);
  assert.equal(village.count('workbench'), 1);
});

test('somebody is up at every hour and wild plants stay in bounds', () => {
  const clock = new Clock();
  const village = Village.create('doa', clock);
  for (let hour = 0; hour < 24; hour++) {
    clock.setHour(hour);
    assert.ok(village.save.residents.some((id) => village.stop(id).doing !== 'sleep'), `${hour}`);
  }
  for (let day = 0; day < 90; day++) { clock.offset += 24 * HOUR; village.startDay(); }
  assert.ok(village.placed('island').filter((item) => ['weed', 'tulip', 'cosmos', 'sunflower', 'lavender'].includes(item.kind)).length <= 240);
});

test('item names read as English', () => {
  assert.equal(one('eel'), 'a midnight eel');
  assert.equal(one('cricket'), 'an evening cricket');
  assert.equal(one('weed'), 'some clover');
  assert.equal(several('cherry', 3), '3 cherries');
  assert.equal(several('peach', 2), '2 peaches');
  assert.equal(several('trout', 2), '2 rainbow trout');
  assert.equal(several('wood', 4), '4 wood');
});

test('the season starts from where the device lives', () => {
  assert.equal(homeHemisphere('Australia/Sydney'), 'south');
  assert.equal(homeHemisphere('Pacific/Auckland'), 'south');
  assert.equal(homeHemisphere('Asia/Seoul'), 'north');
  assert.equal(homeHemisphere('America/New_York'), 'north');
});

test('neighbours fall out at most once a day', () => {
  const village = fresh();
  const [a, b] = village.save.residents;
  village.befriend(a, b, 60);
  const fallOuts = () => {
    let count = 0;
    for (let i = 0; i < 2000; i++) if (village.meet(a, b)) { count++; village.patchUp(); }
    return count;
  };
  assert.equal(fallOuts(), 1);
  village.save.today = readSave(JSON.stringify(village.save)).today;
  assert.equal(fallOuts(), 0);
  village.save.today.day = 'yesterday';
  village.startDay();
  assert.equal(fallOuts(), 1);
});

test('every daylight hour of every season has a common bug', () => {
  for (const season of ['spring', 'summer', 'autumn', 'winter'] as const) for (let hour = 0; hour < 24; hour++) {
    assert.ok(itemsOf('bug').some((item) => item.rarity! >= 5 && available(item, hour, season)), `${season} at ${hour}`);
  }
});

test('a save from before the trophy flag does not earn a second trophy', () => {
  const { trophy, ...old } = fresh().save;
  assert.equal(trophy, false);
  assert.equal(readSave(JSON.stringify({ ...old, concerts: 2 })).trophy, true);
  assert.equal(readSave(JSON.stringify(old)).trophy, false);
});

test('furniture goes over wild finds, which land in Pockets, but not over crops', () => {
  const village = fresh();
  const [x, z] = homeSite(village);
  const before = village.count('weed');
  village.placed('island').filter((item) => item.x >= x && item.x < x + 2 && item.z === z).forEach((item) => village.remove('island', item));
  village.put('island', 'weed', x, z, 0);
  assert.equal(village.canPlace('island', 'bench', x, z, 0), null);
  const loose = village.underneath('island', 'bench', x, z, 0);
  assert.equal(loose.length, 1);
  village.pocketAll('island', loose);
  assert.equal(village.count('weed'), before + 1);
  assert.equal(village.itemAt('island', x, z), null);
  village.put('island', 'radish-seed', x, z, 0);
  assert.equal(village.canPlace('island', 'bench', x, z, 0), 'Something is already there.');
});

test('nothing tall grows in front of a door on a new island', () => {
  for (const { id } of MINITEEN) {
    const village = fresh(id);
    const island = village.placed('island');
    for (const building of island.filter((item) => ['house', 'shop', 'home'].includes(item.kind))) {
      const door = doorOf(building);
      const inTheWay = island.filter((item) => (item.kind.startsWith('tree') || item.kind === 'pine') && Math.abs(item.x + 0.5 - door.x) < 4 && item.z > door.z && item.z < door.z + 6);
      assert.deepEqual(inTheWay, [], `${building.kind} for ${id}`);
    }
  }
});

test('a gift is received once, and the island save remembers it', () => {
  const village = fresh();
  assert.equal(village.receive('one'), true);
  assert.equal(village.receive('one'), false);
  const again = new Village(readSave(JSON.stringify(village.save)), new Clock());
  assert.equal(again.receive('one'), false);
  for (let n = 0; n < 450; n++) again.receive(`more-${n}`);
  assert.equal(again.save.received!.length, 400);
  assert.equal(again.receive('more-449'), false);
  assert.equal(readSave(JSON.stringify({ ...village.save, received: [1, 'two', null] })).received!.join(), 'two');
  assert.equal(readSave(JSON.stringify(fresh().save)).received, undefined);
});
