import { setupGoogle } from '@convex-dev/auth/methods/google/server';
import { setupConvexAuth } from '@convex-dev/auth/server';
import { components, internal } from './_generated/api.js';
import { env } from './_generated/server.js';
import { SESSION } from './rules.ts';

const auth = setupConvexAuth({ component: components.auth, ...SESSION });
export const { signOut, refreshSession, isAuthenticated } = auth;

export const { startSignInWithGoogle, completeSignInWithGoogle } = setupGoogle(auth, {
  component: components.authGoogle,
  allowedRedirectOrigins: [new URL(env.SITE_URL).origin, new URL(env.CONVEX_SITE_URL).origin],
}).attachUserCallbacks({ createUser: internal.people.arrive });
