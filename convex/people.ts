import { getAuthUserId } from '@convex-dev/auth/server';
import { ConvexError, v } from 'convex/values';
import type { Id } from './_generated/dataModel.js';
import { internalMutation, mutation, query, type MutationCtx, type QueryCtx } from './_generated/server.js';
import { tidyNickname } from './rules.ts';
import { leaveAll } from './rooms.ts';

export async function who(ctx: QueryCtx | MutationCtx): Promise<Id<'users'>> {
  const userId = await getAuthUserId(ctx);
  if (!userId) throw new ConvexError('Log in first');
  return userId;
}

export const arrive = internalMutation({
  args: { method: v.any() },
  returns: v.id('users'),
  handler: async (ctx) => await ctx.db.insert('users', {}),
});

export const me = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;
    const person = await ctx.db.query('people').withIndex('by_user', (q) => q.eq('userId', userId)).unique();
    const save = await ctx.db.query('saves').withIndex('by_user', (q) => q.eq('userId', userId)).unique();
    if (!save) return { id: userId, nickname: person?.nickname ?? '', save: null };
    const { edition, savedAt, player, days, neighbours, stars } = save;
    return { id: userId, nickname: person?.nickname ?? '', save: { edition, savedAt, player, days, neighbours, stars } };
  },
});

export const rename = mutation({
  args: { nickname: v.string() },
  handler: async (ctx, args) => {
    const userId = await who(ctx);
    const nickname = tidyNickname(args.nickname);
    if (!nickname) throw new ConvexError('Type a nickname first');
    const person = await ctx.db.query('people').withIndex('by_user', (q) => q.eq('userId', userId)).unique();
    if (person) await ctx.db.patch(person._id, { nickname });
    else await ctx.db.insert('people', { userId, nickname });
    return nickname;
  },
});

export const forget = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await who(ctx);
    await leaveAll(ctx, userId);
    const save = await ctx.db.query('saves').withIndex('by_user', (q) => q.eq('userId', userId)).unique();
    if (save) {
      await ctx.db.delete(save.body);
      await ctx.db.delete(save._id);
    }
    for (const table of ['people', 'tallies'] as const) for (const row of await ctx.db.query(table).withIndex('by_user', (q) => q.eq('userId', userId)).collect()) await ctx.db.delete(row._id);
    for (const gift of await ctx.db.query('gifts').withIndex('by_to', (q) => q.eq('to', userId)).collect()) await ctx.db.delete(gift._id);
    return null;
  },
});
