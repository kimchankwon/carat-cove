import { v } from 'convex/values';
import { mutation, query } from './_generated/server.js';
import { who } from './people.ts';
import { sized } from './rules.ts';

export const pull = query({
  args: {},
  handler: async (ctx) => {
    const userId = await who(ctx);
    const row = await ctx.db.query('saves').withIndex('by_user', (q) => q.eq('userId', userId)).unique();
    const body = row && await ctx.db.get(row.body);
    return body ? { save: body.save, edition: row.edition } : null;
  },
});

export const push = mutation({
  args: { save: v.string(), edition: v.number(), player: v.string(), days: v.number(), neighbours: v.number(), stars: v.number() },
  handler: async (ctx, { save, edition, ...about }) => {
    const userId = await who(ctx);
    sized('save', save);
    sized('name', about.player);
    const row = await ctx.db.query('saves').withIndex('by_user', (q) => q.eq('userId', userId)).unique();
    if ((row?.edition ?? 0) !== edition) return { kept: false as const, edition: row?.edition ?? 0 };
    const savedAt = Date.now();
    const next = { ...about, edition: Math.max(edition + 1, savedAt), savedAt };
    if (row) {
      await ctx.db.replace(row.body, { save });
      await ctx.db.patch(row._id, next);
    } else await ctx.db.insert('saves', { userId, body: await ctx.db.insert('bodies', { save }), ...next });
    return { kept: true as const, edition: next.edition };
  },
});
