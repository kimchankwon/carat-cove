import assert from 'node:assert/strict';
import { test } from 'node:test';
import { birthdaysOn, happeningsOn } from '../src/calendar.ts';
import { MINITEEN } from '../src/characters.ts';
import { Clock, HOUR } from '../src/clock.ts';
import { itemsOf } from '../src/items.ts';
import { readSave } from '../src/keep.ts';
import { DREAMS, HEADLINES, LETTERS } from '../src/tales.ts';
import { STAR_STEPS, Village } from '../src/village.ts';

const on = (year: number, month: number, day: number) => {
  const clock = new Clock();
  clock.offset = new Date(year, month - 1, day, 12).getTime() - Date.now();
  const village = Village.create('tamtam', clock);
  village.save.days = 9;
  return village;
};

test('every MINITEEN has one birthday and one dream', () => {
  const found = Array.from({ length: 365 }, (_, i) => birthdaysOn(new Date(2027, 0, 1 + i, 12))).flat();
  assert.deepEqual(found.sort(), MINITEEN.map((m) => m.id).sort());
  MINITEEN.forEach((m) => assert.equal(DREAMS[m.id].lines.length, 3, m.id));
});

test('the week has its happenings and new islands wait for them', () => {
  const days = Array.from({ length: 7 }, (_, i) => happeningsOn(new Date(2027, 2, 1 + i, 12), 'autumn', true, []));
  assert.deepEqual(days.flat(), ['party', 'derby', 'bugs']);
  assert.deepEqual(happeningsOn(new Date(2027, 2, 6, 12), 'autumn', false, []), []);
  assert.deepEqual(happeningsOn(new Date(2026, 11, 31, 23), 'summer', false, []), ['fireworks']);
});

test('a derby pays each prize once', () => {
  const village = on(2027, 3, 6);
  assert.equal(village.contest()?.deed, 'fish');
  const before = village.save.gems;
  const prizes = Array.from({ length: 14 }, () => village.did('fish')).flat().filter(({ text }) => /prize/i.test(text));
  assert.deepEqual(prizes.map(({ gems }) => gems), [80, 150, 300]);
  assert.ok(village.save.gems >= before + 530);
  assert.equal(village.count('stardrop'), 3);
});

test('dreams, games and wishes have daily limits', () => {
  const village = on(2027, 3, 3);
  const [id] = village.save.residents;
  assert.ok(village.canDream(id) && village.canPlay(id));
  village.dreamt(id);
  village.played(id, true);
  assert.ok(!village.canDream(id) && !village.canPlay(id));
  assert.equal(Array.from({ length: 9 }, () => village.wish()).filter(Boolean).length, 6);
  village.save.days = 0;
  assert.ok(!village.canDream(village.save.residents[1]));
});

test('digging turns up every relic in the end', () => {
  const village = on(2027, 3, 3);
  for (let i = 0; i < 400; i++) village.dig(village.put('island', 'spark', 60, 62, 0));
  itemsOf('relic').forEach(({ id }) => assert.ok(village.save.collection[id], id));
});

test('headlines and letters are filled in', () => {
  const village = on(2027, 3, 3);
  for (let day = 0; day < 200; day++) {
    village.save.today.day = day;
    village.headlines().forEach((line) => assert.doesNotMatch(line, /[{}]|undefined/));
  }
  assert.ok(HEADLINES.length > 30 && LETTERS.length > 20);
});

test('an island saved before these things keeps going', () => {
  const save = JSON.parse(JSON.stringify(on(2027, 3, 3).save));
  for (const key of ['days', 'dreams', 'letters']) delete save[key];
  save.residents.push('doa', 'kimja', 'ocl');
  const village = new Village(readSave(JSON.stringify(save)), new Clock());
  assert.ok(village.save.days >= 1);
  assert.deepEqual([village.save.dreams, village.save.letters], [[], 0]);
  assert.equal(village.nextStar(), STAR_STEPS[village.save.residents.length]);
  assert.equal(new Date(village.today()).getTime() <= Date.now() - 4 * HOUR, true);
});

test('only birthdays of people on the island are news', () => {
  const date = new Date(2027, 1, 18, 12);
  assert.deepEqual(happeningsOn(date, 'summer', false, ['tamtam', 'kimja']), []);
  assert.deepEqual(happeningsOn(date, 'summer', false, ['tamtam', 'doa']), ['birthday']);
});

test('something new can land on a buried find', () => {
  const village = on(2027, 3, 3);
  for (const item of [...village.placed('island')]) if (item.x > 55 && item.x < 68 && item.z > 60 && item.z < 70) village.remove('island', item);
  village.put('island', 'spark', 61, 65, 0);
  assert.equal(village.canPlace('island', 'bench', 60, 65, 0), null);
  village.put('island', 'bench', 60, 65, 0);
  assert.ok(!village.placed('island').some(({ kind, x, z }) => kind === 'spark' && x === 61 && z === 65));
});
