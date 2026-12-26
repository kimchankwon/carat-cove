import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dayNumber, newCode, tidyCode, tidyNickname } from '../convex/rules.ts';
import { Clock } from '../src/clock.ts';
import { pieces } from '../src/keep.ts';
import { DELAY, Playback, Recorder, type Pace } from '../src/playback.ts';
import { applyEdit, differ, readView, shiftFor, shotOf, viewOf } from '../src/share.ts';
import { Village } from '../src/village.ts';

const fresh = () => Village.create('tamtam', new Clock());
const pace = (change: Partial<Pace> = {}): Pace => ({ x: 10, z: 10, place: 'island', act: null, lift: 0, yaw: 1, ...change });

test('a view holds the island but not the owner\'s belongings', () => {
  const village = fresh();
  village.save.gems = 4321;
  village.gain('petsupper', 7);
  const text = viewOf(village);
  const raw = JSON.parse(text).save;
  assert.deepEqual(Object.keys(raw).filter((key) => ['gems', 'pockets', 'bag', 'letters', 'friendship'].includes(key)), []);
  const { save } = readView(text);
  assert.deepEqual(save.places.island, village.save.places.island);
  assert.deepEqual(save.paths, village.save.paths);
  assert.notEqual(save.gems, 4321);
});

test('a guest sees the owner\'s time of day', () => {
  const village = fresh();
  village.clock.offset = 3 * 3_600_000;
  assert.equal(shiftFor(readView(viewOf(village))), 3 * 3_600_000);
});

test('a view with silly numbers falls back to the guest\'s own time', () => {
  const raw = JSON.parse(viewOf(fresh()));
  assert.equal(shiftFor(readView(JSON.stringify({ ...raw, zone: 9e9, offset: 'soon' }))), 0);
});

test('an edit carries every change across', () => {
  const host = fresh();
  const { save } = readView(viewOf(host));
  const before = shotOf(host);
  assert.equal(differ(before, shotOf(host)), null);
  const [first, second] = host.save.places.island;
  host.save.places.island = host.save.places.island.filter((one) => one !== first);
  second.x += 1;
  host.save.paths['50,50'] = 2;
  host.save.days = 9;
  const edit = differ(before, shotOf(host))!;
  assert.deepEqual(edit.gone, { island: [first.id] });
  assert.equal(edit.put!.island.length, 1);
  const { changed, paths, rest } = applyEdit(save, JSON.stringify(edit));
  assert.deepEqual([changed, paths, rest], [['island'], true, true]);
  const byId = (list: { id: number }[]) => [...list].sort((a, b) => a.id - b.id);
  assert.deepEqual(byId(save.places.island), byId(host.save.places.island));
  assert.equal(save.paths['50,50'], 2);
  assert.equal(save.days, 9);
});

test('an edit cannot smuggle in unknown places, kinds or fields', () => {
  const { save } = readView(viewOf(fresh()));
  const count = save.places.island.length;
  applyEdit(save, JSON.stringify({ put: { __proto__x: [{ id: 1, kind: 'house', x: 1, z: 1, turn: 0 }], island: [{ id: 99999, kind: '<img>', x: 1, z: 1, turn: 0 }] }, paths: { 'a,b': 1, '4,4': 77 } }));
  assert.equal(save.places.island.length, count);
  assert.equal(Object.hasOwn(save.places, '__proto__x'), false);
  assert.equal(save.paths['a,b'], undefined);
  assert.equal(save.paths['4,4'], undefined);
  const [piece] = pieces([{ id: 5, kind: 'house', x: 1, z: 1, turn: 0, script: '<b>' }]);
  assert.equal(piece && 'script' in piece, false);
});

test('playback follows the walk a little behind', () => {
  const recorder = new Recorder();
  const tape = new Playback();
  for (let i = 0; i <= 200; i++) {
    const now = i / 60;
    recorder.record(now, pace({ x: 10 + now * 3 }));
    const step = recorder.take(now);
    if (step) tape.hear(now, step);
    const seen = tape.at(now);
    if (now > 1.5 && seen) assert.ok(Math.abs(seen.x - (10 + (now - DELAY) * 3)) < 0.5, `${now}: ${seen.x}`);
  }
});

test('playback snaps between places and never slides through a door', () => {
  const recorder = new Recorder();
  const tape = new Playback();
  for (let i = 0; i <= 240; i++) {
    const now = i / 60;
    recorder.record(now, now < 2 ? pace() : pace({ x: 6, z: 7, place: 'house' }));
    const step = recorder.take(now);
    if (step) tape.hear(now, step);
    const seen = tape.at(now);
    if (seen) assert.deepEqual([seen.x, seen.z], seen.place === 'island' ? [10, 10] : [6, 7]);
  }
  assert.equal(tape.at(4)?.place, 'house');
});

test('standing still sends nothing', () => {
  const recorder = new Recorder();
  let sent = 0;
  for (let i = 0; i < 1200; i++) {
    recorder.record(i / 60, pace());
    if (recorder.take(i / 60)) sent++;
  }
  assert.equal(sent, 1);
});

test('a phrase shows once, and not to someone who arrives later', () => {
  const recorder = new Recorder();
  const [early, late] = [new Playback(), new Playback()];
  recorder.record(0, pace());
  early.hear(0, recorder.take(0)!);
  recorder.say('hello');
  const step = recorder.take(1)!;
  early.hear(1, step);
  late.hear(1, step);
  assert.equal(early.phrase?.id, 'hello');
  assert.equal(late.phrase, null);
});

test('nicknames and codes are tidied', () => {
  assert.equal(tidyNickname('  Bo\u202e\n   na  '), 'Bo na');
  assert.equal([...tidyNickname('😀'.repeat(40))].length, 12);
  assert.equal(tidyNickname(' \u200b '), '');
  assert.equal(tidyCode(' abc-234 '), 'ABC234');
  assert.match(newCode(Math.random), /^[A-HJ-NP-Z2-9]{6}$/);
});

test('the day turns at five in the morning where the player is', () => {
  const at = (hour: number) => Date.UTC(2026, 11, 26, hour);
  assert.equal(dayNumber(at(4), 0), dayNumber(at(0), 0));
  assert.equal(dayNumber(at(5), 0), dayNumber(at(4), 0) + 1);
  assert.equal(dayNumber(at(18), 600) + 1, dayNumber(at(19), 600));
});
