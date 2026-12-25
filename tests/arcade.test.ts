import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BUMP, BumpGame, NEED_WINS } from '../src/bump.ts';
import { hushfallPay } from '../src/hushfall.ts';
import { seeded } from '../src/math.ts';
import { ANGLE, LEVELS, NEED, TOSS, THROWS, TossGame, aimFrom, fly, launch, layCourse, type Course, type Level } from '../src/toss.ts';
import { TILL } from '../src/village.ts';

const lands = (course: Course, angle: number, power: number, time: number) => {
  const shot = launch(angle, power);
  for (let i = 0; i < 500; i++) {
    const event = fly(shot, course, time + i / 60, 1 / 60);
    if (event === 'in') return true;
    if (event === 'miss') return false;
  }
  return false;
};

test('every course has a throw that lands, with room for error', () => {
  for (const level of LEVELS) for (let seed = 0; seed < 40; seed++) for (const round of [0, 1]) {
    const course = layCourse(level, round, seeded(seed + 1));
    let good = 0;
    for (let a = ANGLE.least; a <= ANGLE.most; a += 0.05) for (let p = 0; p <= 1; p += 0.025) if (lands(course, a, p, 0)) good++;
    assert.ok(good >= 12, `${level} round ${round} seed ${seed}: ${good}`);
  }
});

test('flight does not depend on the frame rate', () => {
  const course = layCourse('hard', 1, seeded(3));
  const run = (rate: number) => { const shot = launch(1, 0.6); for (let i = 0; i < rate / 2; i++) fly(shot, course, i / rate, 1 / rate); return shot; };
  const slow = run(30);
  const fast = run(120);
  assert.ok(Math.hypot(slow.x - fast.x, slow.y - fast.y) < 0.12);
});

test('pulling back and down aims up and forward', () => {
  const aim = aimFrom(-100, 100, 200);
  assert.ok(Math.abs(aim.angle - Math.PI / 4) < 0.01);
  assert.ok(Math.abs(aim.power - 0.707) < 0.01);
});

const playToss = (level: Level, land: boolean) => {
  const game = new TossGame(level, seeded(9));
  let thrown = 0;
  let time = 0;
  while (!game.over) {
    let shot: [number, number] = [ANGLE.most, 0];
    if (land) search: for (let a = 0.6; a < 1.4; a += 0.02) for (let p = 0.2; p < 1; p += 0.01) if (lands(game.course, a, p, time)) { shot = [a, p]; break search; }
    assert.ok(game.throw(...shot));
    assert.equal(game.throw(...shot), false);
    thrown++;
    while (game.shot) { game.update(time, 1 / 60); time += 1 / 60; }
    game.next();
    assert.ok(thrown < 20);
  }
  return { ...game.over, thrown };
};

test('two rounds of three win Paper Toss, and it ends early once it cannot be won', () => {
  for (const level of LEVELS) {
    assert.deepEqual(playToss(level, true), { won: true, total: NEED * 2, thrown: NEED * 2 });
    assert.deepEqual(playToss(level, false), { won: false, total: 0, thrown: THROWS - NEED + 1 });
  }
});

const playBump = (level: Level, rate: number, seed: number) => {
  const game = new BumpGame(level, seeded(seed));
  let since = 0;
  for (let i = 0; i < 60 * 240 && game.phase !== 'over'; i++) {
    game.update(1 / 60);
    since += 1 / 60;
    if (game.phase === 'push' && since >= 1 / rate) { game.press(); since = 0; }
  }
  assert.equal(game.phase, 'over');
  return game.wins === NEED_WINS;
};

test('tapping faster than the level wins Bump and tapping slowly loses', () => {
  for (const level of LEVELS) for (let seed = 1; seed < 12; seed++) {
    assert.equal(playBump(level, BUMP[level].taps + 1.4, seed), true, `${level} ${seed}`);
    assert.equal(playBump(level, Math.max(0.5, BUMP[level].taps - 2), seed), false, `${level} ${seed}`);
  }
});

test('pushing before the gong costs ground', () => {
  const game = new BumpGame('easy', seeded(2));
  assert.equal(game.press(), null);
  while (game.phase !== 'wait') game.update(1 / 60);
  assert.equal(game.press(), 'early');
  assert.ok(game.tug < 0);
});

test('harder levels cost and pay more', () => {
  for (const table of [TOSS, BUMP]) for (const key of ['cost', 'joy', 'win', 'lose'] as const) assert.ok(table.easy[key] < table.medium[key] && table.medium[key] < table.hard[key]);
});

test('Hushfall pays for stages cleared, and one full run is worth the whole day', () => {
  assert.equal(hushfallPay({ cleared: 0, victory: false }), 0);
  assert.equal(hushfallPay({ cleared: 3, victory: false }), 36);
  assert.equal(hushfallPay({ cleared: 17, victory: true }), TILL.hushfall);
});
