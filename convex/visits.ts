import { ConvexError, v } from 'convex/values';
import type { Id } from './_generated/dataModel.js';
import { internalMutation, mutation, query, type MutationCtx } from './_generated/server.js';
import { who } from './people.ts';
import { asGuest, asHost, leaveAll, mine, removeMember, closeIsland, sweep } from './rooms.ts';
import { CROWD, HELPS, HELP_GEMS, MOST_HELPS, MOST_HELPS_EACH, STALE, dayNumber, newCode, sized, tidyCode } from './rules.ts';
import { ITEMS, keepsake } from '../src/items.ts';

const look = { player: v.string(), pet: v.union(v.string(), v.null()) };
const member = { member: v.id('members') };

async function tallyOf(ctx: MutationCtx, userId: Id<'users'>, zone: number) {
  const row = await ctx.db.query('tallies').withIndex('by_user', (q) => q.eq('userId', userId)).unique();
  const home = row?.zone ?? zone;
  const day = dayNumber(Date.now(), home);
  if (row && row.day >= day) return row;
  const fresh = { userId, zone: home, day, helped: 0, gave: false };
  if (row) await ctx.db.replace(row._id, fresh);
  const id = row?._id ?? await ctx.db.insert('tallies', fresh);
  return (await ctx.db.get(id))!;
}

async function enter(ctx: MutationCtx, island: Id<'islands'>, userId: Id<'users'>, host: boolean, { player, pet }: { player: string; pet: string | null }) {
  sized('name', player);
  sized('name', pet ?? '');
  const person = await ctx.db.query('people').withIndex('by_user', (q) => q.eq('userId', userId)).unique();
  if (!person) throw new ConvexError('Pick a nickname first');
  const session = (await ctx.auth.getUserIdentity())!.subject;
  const id = await ctx.db.insert('members', { island, userId, session, nickname: person.nickname, player, pet, host });
  await ctx.db.insert('pulses', { island, member: id, host, at: Date.now() });
  return id;
}

export const open = mutation({
  args: { view: v.string(), ...look },
  handler: async (ctx, { view, ...as }) => {
    const userId = await who(ctx);
    sized('view', view);
    await leaveAll(ctx, userId);
    let code = newCode(Math.random);
    while (await ctx.db.query('islands').withIndex('by_code', (q) => q.eq('code', code)).unique()) code = newCode(Math.random);
    const island = await ctx.db.insert('islands', { host: userId, code });
    await ctx.db.insert('views', { island, view, upTo: 0 });
    return { island, code, member: await enter(ctx, island, userId, true, as) };
  },
});

export const join = mutation({
  args: { code: v.string(), zone: v.number(), ...look },
  handler: async (ctx, { code, zone, ...as }) => {
    const userId = await who(ctx);
    const island = await ctx.db.query('islands').withIndex('by_code', (q) => q.eq('code', tidyCode(code))).unique();
    if (!island || !await sweep(ctx, island._id)) return { refused: 'closed' as const };
    if (island.host === userId) return { refused: 'own' as const };
    await leaveAll(ctx, userId);
    const here = await ctx.db.query('members').withIndex('by_island', (q) => q.eq('island', island._id)).collect();
    if (here.length >= CROWD) return { refused: 'full' as const };
    const tally = await tallyOf(ctx, userId, zone);
    const view = (await ctx.db.query('views').withIndex('by_island', (q) => q.eq('island', island._id)).unique())!;
    return {
      refused: null,
      island: island._id,
      code: island.code,
      member: await enter(ctx, island._id, userId, false, as),
      host: here.find((one) => one.host)!.nickname,
      view: view.view,
      upTo: view.upTo,
      helps: Math.max(0, HELPS - tally.helped),
      gave: tally.gave,
    };
  },
});

export const leave = mutation({
  args: member,
  handler: async (ctx, args) => {
    const found = await mine(ctx, args.member);
    if (found) await removeMember(ctx, found);
    return null;
  },
});

export const sendHome = mutation({
  args: { ...member, guest: v.id('members') },
  handler: async (ctx, args) => {
    const host = await asHost(ctx, args.member);
    const guest = await ctx.db.get(args.guest);
    if (host && guest && !guest.host && guest.island === host.island) await removeMember(ctx, guest);
    return null;
  },
});

export const dress = mutation({
  args: { ...member, ...look },
  handler: async (ctx, { member: id, player, pet }) => {
    sized('name', player);
    sized('name', pet ?? '');
    const found = await mine(ctx, id);
    if (found) await ctx.db.patch(found._id, { player, pet });
    return null;
  },
});

export const pulse = mutation({
  args: member,
  handler: async (ctx, args) => {
    const found = await mine(ctx, args.member);
    if (!found) return false;
    const row = await ctx.db.query('pulses').withIndex('by_member', (q) => q.eq('member', found._id)).unique();
    if (row) await ctx.db.patch(row._id, { at: Date.now() });
    return await sweep(ctx, found.island);
  },
});

export const room = query({
  args: member,
  handler: async (ctx, args) => {
    const found = await mine(ctx, args.member);
    if (!found) return null;
    const here = await ctx.db.query('members').withIndex('by_island', (q) => q.eq('island', found.island)).collect();
    return here.map(({ _id, nickname, player, pet, host }) => ({ id: _id, nickname, player, pet, host }));
  },
});

export const step = mutation({
  args: { ...member, trail: v.array(v.number()), place: v.string(), act: v.string(), lift: v.number(), yaw: v.number(), said: v.union(v.object({ n: v.number(), phrase: v.string() }), v.null()), crowd: v.optional(v.array(v.number())) },
  handler: async (ctx, { member: id, crowd, ...step }) => {
    const found = await mine(ctx, id);
    if (!found) return null;
    sized('trail', step.trail);
    sized('crowd', crowd ?? []);
    for (const text of [step.place, step.act, step.said?.phrase ?? '']) sized('name', text);
    const row = await ctx.db.query('steps').withIndex('by_member', (q) => q.eq('member', id)).unique();
    if (row) await ctx.db.patch(row._id, { ...step, ...(crowd && found.host ? { crowd } : {}) });
    else await ctx.db.insert('steps', { island: found.island, member: id, ...step, crowd: found.host ? crowd ?? [] : [] });
    return null;
  },
});

export const steps = query({
  args: member,
  handler: async (ctx, args) => {
    const found = await mine(ctx, args.member);
    if (!found) return [];
    const rows = await ctx.db.query('steps').withIndex('by_island', (q) => q.eq('island', found.island)).collect();
    return rows.filter((row) => row.member !== found._id).map(({ member: id, trail, place, act, lift, yaw, said, crowd }) => ({ id, trail, place, act, lift, yaw, said, crowd }));
  },
});

export const edit = mutation({
  args: { ...member, body: v.string() },
  handler: async (ctx, { member: id, body }) => {
    const host = await asHost(ctx, id);
    if (!host) return null;
    sized('edit', body);
    const last = await ctx.db.query('edits').withIndex('by_island', (q) => q.eq('island', host.island)).order('desc').first();
    const view = await ctx.db.query('views').withIndex('by_island', (q) => q.eq('island', host.island)).unique();
    const n = Math.max(last?.n ?? 0, view?.upTo ?? 0) + 1;
    await ctx.db.insert('edits', { island: host.island, n, body });
    return n;
  },
});

export const redraw = mutation({
  args: { ...member, view: v.string(), upTo: v.number() },
  handler: async (ctx, { member: id, view, upTo }) => {
    const host = await asHost(ctx, id);
    if (!host) return null;
    sized('view', view);
    const row = await ctx.db.query('views').withIndex('by_island', (q) => q.eq('island', host.island)).unique();
    if (row) await ctx.db.patch(row._id, { view, upTo });
    for (const old of await ctx.db.query('edits').withIndex('by_island', (q) => q.eq('island', host.island).lte('n', upTo - 5)).collect()) await ctx.db.delete(old._id);
    return null;
  },
});

export const edits = query({
  args: { ...member, after: v.number() },
  handler: async (ctx, { member: id, after }) => {
    const found = await mine(ctx, id);
    if (!found) return [];
    const rows = await ctx.db.query('edits').withIndex('by_island', (q) => q.eq('island', found.island).gt('n', after)).collect();
    return rows.map(({ n, body }) => ({ n, body }));
  },
});

export const view = query({
  args: member,
  handler: async (ctx, args) => {
    const found = await mine(ctx, args.member);
    const row = found && await ctx.db.query('views').withIndex('by_island', (q) => q.eq('island', found.island)).unique();
    return row ? { view: row.view, upTo: row.upTo } : null;
  },
});

export const help = mutation({
  args: { ...member, kind: v.union(v.literal('water'), v.literal('weed')), target: v.number(), zone: v.number() },
  handler: async (ctx, { member: id, kind, target, zone }) => {
    const guest = await asGuest(ctx, id);
    const tally = await tallyOf(ctx, guest.userId, zone);
    const left = Math.max(0, HELPS - tally.helped);
    const before = await ctx.db.query('helps').withIndex('by_island', (q) => q.eq('island', guest.island)).collect();
    const waiting = before.filter(({ taken }) => !taken).length;
    const own = before.filter(({ by }) => by === guest.userId).length;
    if (waiting >= MOST_HELPS || own >= MOST_HELPS_EACH || before.some((one) => one.target === target)) return { gems: 0, left };
    await ctx.db.insert('helps', { island: guest.island, by: guest.userId, nickname: guest.nickname, kind, target, taken: false });
    if (!left) return { gems: 0, left };
    await ctx.db.patch(tally._id, { helped: tally.helped + 1 });
    return { gems: HELP_GEMS, left: left - 1 };
  },
});

export const helps = query({
  args: member,
  handler: async (ctx, args) => {
    const found = await mine(ctx, args.member);
    if (!found?.host) return [];
    const rows = await ctx.db.query('helps').withIndex('by_island', (q) => q.eq('island', found.island)).collect();
    return rows.filter(({ taken }) => !taken).map(({ _id: id, nickname, kind, target }) => ({ id, nickname, kind, target }));
  },
});

export const tookHelps = mutation({
  args: { ...member, ids: v.array(v.id('helps')) },
  handler: async (ctx, { member: id, ids }) => {
    const host = await asHost(ctx, id);
    if (!host) return null;
    for (const help of ids.slice(0, MOST_HELPS)) if ((await ctx.db.get(help))?.island === host.island) await ctx.db.patch(help, { taken: true });
    return null;
  },
});

export const give = mutation({
  args: { ...member, item: v.string(), zone: v.number() },
  handler: async (ctx, { member: id, item, zone }) => {
    const guest = await asGuest(ctx, id);
    const known = Object.hasOwn(ITEMS, item) ? ITEMS[item] : null;
    if (!known || keepsake(known)) throw new ConvexError('That can\'t be given away');
    const tally = await tallyOf(ctx, guest.userId, zone);
    if (tally.gave) return false;
    const island = (await ctx.db.get(guest.island))!;
    await ctx.db.insert('gifts', { to: island.host, nickname: guest.nickname, item });
    await ctx.db.patch(tally._id, { gave: true });
    return true;
  },
});

export const gifts = query({
  args: {},
  handler: async (ctx) => {
    const userId = await who(ctx);
    const rows = await ctx.db.query('gifts').withIndex('by_to', (q) => q.eq('to', userId)).take(50);
    return rows.map(({ _id: id, nickname, item }) => ({ id, nickname, item }));
  },
});

export const tookGifts = mutation({
  args: { ids: v.array(v.id('gifts')) },
  handler: async (ctx, { ids }) => {
    const userId = await who(ctx);
    for (const id of ids.slice(0, 50)) if ((await ctx.db.get(id))?.to === userId) await ctx.db.delete(id);
    return null;
  },
});

export const closeStale = internalMutation({
  args: {},
  handler: async (ctx) => {
    const old = Date.now() - STALE;
    for (const pulse of await ctx.db.query('pulses').withIndex('by_host', (q) => q.eq('host', true).lt('at', old)).take(100)) await closeIsland(ctx, pulse.island);
    return null;
  },
});
