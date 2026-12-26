import { createFunctionHandle } from 'convex/server';
import { v } from 'convex/values';
import { components, internal } from './_generated/api.js';
import { env, internalMutation } from './_generated/server.js';
import { SESSION, onThisMachine } from './rules.ts';

export const logIn = internalMutation({
  args: {},
  returns: v.any(),
  handler: async (ctx): Promise<unknown> => {
    if (!onThisMachine(env.CONVEX_CLOUD_URL)) throw new Error('Only a backend on this machine can do this');
    const core = components.auth.public as unknown as Record<string, Parameters<typeof ctx.runMutation>[0]>;
    return await ctx.runMutation(core._internal_dangerous_signUp, {
      claims: { method: 'google', profile: {} },
      componentPath: 'authGoogle',
      createUserHandle: await createFunctionHandle(internal.people.arrive),
      ...SESSION,
      refreshInactivityTimeoutSeconds: SESSION.sessionMaxLifetimeSeconds,
    } as never);
  },
});
