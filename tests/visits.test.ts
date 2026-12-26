import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { ConvexHttpClient } from 'convex/browser';
import { execFileSync } from 'node:child_process';
import { api } from '../convex/_generated/api.js';

const url = process.env.COVE_BACKEND;
const skip = url ? false : 'set COVE_BACKEND to a local backend to run these';
const look = { player: 'tamtam', pet: null };
const step = { trail: [0, 1000, 1000], place: 'island', act: '', lift: 0, yaw: 1, said: null };

interface Friend { client: ConvexHttpClient }
const friends: Friend[] = [];

async function logIn(nickname: string): Promise<Friend> {
  const out = execFileSync('npx', ['convex', 'run', 'testing:logIn'], { encoding: 'utf8', env: { ...process.env, CONVEX_AGENT_MODE: 'anonymous' } });
  const { accessToken, token } = JSON.parse(out.slice(out.indexOf('{')));
  const client = new ConvexHttpClient(url!);
  client.setAuth(accessToken ?? token);
  await client.mutation(api.people.rename, { nickname });
  return { client };
}

before(async () => { if (url) for (const name of ['Host', 'Ann', 'Ben', 'Cat', 'Dee']) friends.push(await logIn(name)); });
after(async () => { for (const { client } of friends) await client.mutation(api.people.forget, {}); });

const open = () => friends[0].client.mutation(api.visits.open, { view: '{}', ...look });
const join = async (friend: Friend, code: string) => {
  const joined = await friend.client.mutation(api.visits.join, { code, zone: 600, ...look });
  assert.equal(joined.refused, null);
  return joined as Extract<typeof joined, { refused: null }>;
};

test('nobody gets in without logging in', { skip }, async () => {
  const stranger = new ConvexHttpClient(url!);
  await assert.rejects(stranger.mutation(api.visits.open, { view: '{}', ...look }), /Log in first/);
  await assert.rejects(stranger.query(api.saves.pull, {}), /Log in first/);
});

test('four people fit, a fifth is turned away, and closing sends everyone home', { skip }, async () => {
  const [host, ann, ben, cat, dee] = friends;
  const { code, member } = await open();
  const inside = [await join(ann, code), await join(ben, code.toLowerCase()), await join(cat, code)];
  assert.equal((await dee.client.mutation(api.visits.join, { code, zone: 0, ...look })).refused, 'full');
  assert.equal((await host.client.mutation(api.visits.join, { code, zone: 0, ...look })).refused, 'own');
  assert.equal((await ann.client.query(api.visits.room, { member: inside[0].member }))?.length, 4);
  await host.client.mutation(api.visits.leave, { member });
  assert.equal(await ann.client.query(api.visits.room, { member: inside[0].member }), null);
  assert.equal((await dee.client.mutation(api.visits.join, { code, zone: 0, ...look })).refused, 'closed');
});

test('a guest cannot act as the owner or as another guest', { skip }, async () => {
  const [host, ann, ben] = friends;
  const { code, member } = await open();
  const [a, b] = [await join(ann, code), await join(ben, code)];
  assert.equal(await ann.client.mutation(api.visits.edit, { member: a.member, body: '{}' }), null);
  assert.equal(await ann.client.mutation(api.visits.edit, { member, body: '{}' }), null);
  await ann.client.mutation(api.visits.sendHome, { member: a.member, guest: b.member });
  await ann.client.mutation(api.visits.leave, { member: b.member });
  await ann.client.mutation(api.visits.step, { member: b.member, ...step });
  assert.equal((await host.client.query(api.visits.room, { member }))?.length, 3);
  assert.deepEqual(await host.client.query(api.visits.steps, { member }), []);
  await host.client.mutation(api.visits.sendHome, { member, guest: b.member });
  assert.equal(await ben.client.query(api.visits.room, { member: b.member }), null);
});

test('helping pays ten times a day, once a sprout', { skip }, async () => {
  const [host, ann] = friends;
  const { code, member } = await open();
  const { member: guest } = await join(ann, code);
  const help = (target: number) => ann.client.mutation(api.visits.help, { member: guest, kind: 'water', target, zone: 600 });
  assert.deepEqual(await help(1), { gems: 5, left: 9 });
  assert.deepEqual(await help(1), { gems: 0, left: 9 });
  for (let target = 2; target <= 10; target++) assert.equal((await help(target)).gems, 5);
  assert.deepEqual(await help(11), { gems: 0, left: 0 });
  const waiting = await host.client.query(api.visits.helps, { member });
  assert.equal(waiting.length, 11);
  await ann.client.mutation(api.visits.tookHelps, { member: guest, ids: waiting.map(({ id }) => id) });
  assert.equal((await host.client.query(api.visits.helps, { member })).length, 11);
  await host.client.mutation(api.visits.tookHelps, { member, ids: waiting.map(({ id }) => id) });
  assert.deepEqual(await host.client.query(api.visits.helps, { member }), []);
  assert.deepEqual(await help(1), { gems: 0, left: 0 });
  const again = await ann.client.mutation(api.visits.help, { member: guest, kind: 'water', target: 12, zone: -840 });
  assert.equal(again.gems, 0);
});

test('one guest cannot fill the queue for everyone else', { skip }, async () => {
  const [host, ann, ben] = friends;
  const { code, member } = await open();
  const [a, b] = [await join(ann, code), await join(ben, code)];
  const help = (friend: Friend, guest: typeof a, target: number) => friend.client.mutation(api.visits.help, { member: guest.member, kind: 'water', target, zone: 600 });
  const waiting = () => host.client.query(api.visits.helps, { member });
  for (let target = 1; target <= 152; target++) await help(ann, a, target);
  assert.equal((await waiting()).length, 150);
  await help(ben, b, 1000);
  assert.equal((await waiting()).length, 151);
  await host.client.mutation(api.visits.tookHelps, { member, ids: (await waiting()).map(({ id }) => id) });
  await help(ann, a, 1001);
  assert.deepEqual(await waiting(), []);
  await help(ben, b, 1002);
  assert.equal((await waiting()).length, 1);
});

test('one gift a day, and it waits for the owner', { skip }, async () => {
  const [host, ann] = friends;
  const { code, member } = await open();
  const { member: guest } = await join(ann, code);
  const give = (item: string) => ann.client.mutation(api.visits.give, { member: guest, item, zone: 600 });
  await assert.rejects(give('constructor'), /given away/);
  assert.equal(await give('sofa'), true);
  assert.equal(await give('sofa'), false);
  await host.client.mutation(api.visits.leave, { member });
  const gifts = await host.client.query(api.visits.gifts, {});
  assert.deepEqual(gifts.map(({ nickname, item }) => [nickname, item]), [['Ann', 'sofa']]);
  await ann.client.mutation(api.visits.tookGifts, { ids: gifts.map(({ id }) => id) });
  assert.equal((await host.client.query(api.visits.gifts, {})).length, 1);
  await host.client.mutation(api.visits.tookGifts, { ids: gifts.map(({ id }) => id) });
  assert.deepEqual(await host.client.query(api.visits.gifts, {}), []);
});

test('an old cloud save never replaces a newer one', { skip }, async () => {
  const [{ client }] = friends;
  const about = { player: 'tamtam', days: 1, neighbours: 2, stars: 3 };
  const push = (save: string, edition: number) => client.mutation(api.saves.push, { save, edition, ...about });
  const one = await push('one', 0);
  assert.equal(one.kept, true);
  assert.deepEqual(await push('stale', 0), { kept: false, edition: one.edition });
  const two = await push('two', one.edition);
  assert.ok(two.kept && two.edition > one.edition);
  assert.deepEqual(await client.query(api.saves.pull, {}), { save: 'two', edition: two.edition });
  assert.equal(await friends[1].client.query(api.saves.pull, {}), null);
});

test('a cloud save made after deleting one never reuses its edition', { skip }, async () => {
  const [, , , , { client }] = friends;
  const push = (edition: number) => client.mutation(api.saves.push, { save: 'x', edition, player: 'tamtam', days: 1, neighbours: 1, stars: 1 });
  const first = await push(0);
  await client.mutation(api.people.forget, {});
  await new Promise((resolve) => { setTimeout(resolve, 5); });
  const second = await push(0);
  assert.ok(second.edition > first.edition);
  assert.equal((await push(first.edition)).kept, false);
});

test('the app login page goes straight back to the app', { skip }, async () => {
  const answer = await fetch(`${url!.replace(/:3210$/, ':3211')}/app-login?convexAuthCode=a%2Bb`, { redirect: 'manual' });
  assert.equal(answer.status, 302);
  assert.equal(answer.headers.get('location'), 'caratcove://login?convexAuthCode=a%2Bb');
});

test('edits arrive in order and a fresh view keeps the last few', { skip }, async () => {
  const [host, ann] = friends;
  const { code, member } = await open();
  const { member: guest, upTo } = await join(ann, code);
  assert.equal(upTo, 0);
  for (let n = 1; n <= 8; n++) assert.equal(await host.client.mutation(api.visits.edit, { member, body: `${n}` }), n);
  await host.client.mutation(api.visits.redraw, { member, view: 'new', upTo: 8 });
  assert.deepEqual((await ann.client.query(api.visits.edits, { member: guest, after: 0 })).map(({ n }) => n), [4, 5, 6, 7, 8]);
  assert.deepEqual(await ann.client.query(api.visits.view, { member: guest }), { view: 'new', upTo: 8 });
  assert.equal(await host.client.mutation(api.visits.edit, { member, body: '9' }), 9);
});
