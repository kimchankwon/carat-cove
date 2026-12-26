import { ConvexError } from 'convex/values';
import type { Doc, Id } from './_generated/dataModel.js';
import type { MutationCtx, QueryCtx } from './_generated/server.js';
import { STALE } from './rules.ts';

const BY_ISLAND = ['views', 'members', 'pulses', 'steps', 'edits', 'helps'] as const;

export async function closeIsland(ctx: MutationCtx, island: Id<'islands'>) {
  for (const table of BY_ISLAND) for (const row of await ctx.db.query(table).withIndex('by_island', (q) => q.eq('island', island)).collect()) await ctx.db.delete(row._id);
  if (await ctx.db.get(island)) await ctx.db.delete(island);
}

export async function removeMember(ctx: MutationCtx, member: Doc<'members'>) {
  if (member.host) { await closeIsland(ctx, member.island); return; }
  for (const table of ['pulses', 'steps'] as const) for (const row of await ctx.db.query(table).withIndex('by_member', (q) => q.eq('member', member._id)).collect()) await ctx.db.delete(row._id);
  await ctx.db.delete(member._id);
}

export async function leaveAll(ctx: MutationCtx, userId: Id<'users'>) {
  for (const member of await ctx.db.query('members').withIndex('by_user', (q) => q.eq('userId', userId)).collect()) if (await ctx.db.get(member._id)) await removeMember(ctx, member);
}

export async function sweep(ctx: MutationCtx, island: Id<'islands'>) {
  const old = Date.now() - STALE;
  for (const pulse of await ctx.db.query('pulses').withIndex('by_island', (q) => q.eq('island', island)).collect()) {
    if (pulse.at >= old) continue;
    const member = await ctx.db.get(pulse.member);
    if (member) await removeMember(ctx, member);
    if (pulse.host) return false;
  }
  return true;
}

export async function mine(ctx: QueryCtx | MutationCtx, id: Id<'members'>) {
  const identity = await ctx.auth.getUserIdentity();
  const member = identity && await ctx.db.get(id);
  return member && member.session === identity.subject ? member : null;
}

export async function asGuest(ctx: MutationCtx, id: Id<'members'>) {
  const member = await mine(ctx, id);
  if (!member || member.host) throw new ConvexError('You aren\'t visiting an island');
  return member;
}

export async function asHost(ctx: MutationCtx, id: Id<'members'>) {
  const member = await mine(ctx, id);
  return member?.host ? member : null;
}
