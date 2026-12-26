import { AuthClient, defaultStorage } from '@convex-dev/auth/browser';
import { ConvexClient, ConvexHttpClient } from 'convex/browser';
import type { FunctionReturnType } from 'convex/server';
import { api } from '../convex/_generated/api.js';
import type { Id } from '../convex/_generated/dataModel.js';
import { askApp, inApp } from './place.ts';

export type Me = NonNullable<FunctionReturnType<typeof api.people.me>>;
export type Member = Id<'members'>;

const STATE_KEY = 'carat-cove-login';
const PATIENCE = 9000;

const actionsOf = (address: string) => address.replace(/\.convex\.cloud$/, '.convex.site').replace(/:3210$/, ':3211');

export class Offline extends Error {}

const within = <T>(work: Promise<T>) => new Promise<T>((resolve, reject) => {
  const timer = window.setTimeout(() => reject(new Offline()), PATIENCE);
  work.then(resolve, reject).finally(() => window.clearTimeout(timer));
});

export class Cloud {
  me: Me | null = null;
  private readonly http: ConvexHttpClient;
  private readonly auth: AuthClient;
  private live: ConvexClient | null = null;
  private ready: Promise<void> | null = null;

  constructor(private readonly address: string) {
    this.http = new ConvexHttpClient(address);
    this.auth = new AuthClient({
      mode: 'spa',
      storage: defaultStorage(),
      storageNamespace: address,
      authApi: {
        refreshSession: (refreshToken) => this.http.mutation(api.auth.refreshSession, { refreshToken }),
        signOut: async (refreshToken) => { await this.http.mutation(api.auth.signOut, { refreshToken }); },
      },
    });
  }

  get client() {
    if (!this.live) {
      this.live = new ConvexClient(this.address);
      this.live.setAuth(({ forceRefreshToken }) => this.auth.fetchAccessToken({ forceRefreshToken }));
    }
    return this.live;
  }

  private async token() {
    await (this.ready ??= Promise.resolve(this.auth.init()));
    const token = await this.auth.fetchAccessToken({ forceRefreshToken: false });
    if (!token) return null;
    const { exp } = JSON.parse(atob(token.split('.')[1].replaceAll('-', '+').replaceAll('_', '/'))) as { exp: number };
    return exp * 1000 > Date.now() + 30_000 ? token : this.auth.fetchAccessToken({ forceRefreshToken: true });
  }

  async check(): Promise<Me | null> {
    if (navigator.onLine === false) throw new Offline();
    return within((async () => {
      const token = await this.token();
      if (token) this.http.setAuth(token);
      else this.http.clearAuth();
      this.me = await this.http.query(api.people.me, {});
      return this.me;
    })());
  }

  async logIn(home: string) {
    const { redirect, state } = await within(this.http.mutation(api.auth.startSignInWithGoogle, { redirectTo: inApp() ? `${actionsOf(this.address)}/app-login` : home }));
    localStorage.setItem(STATE_KEY, state);
    if (!inApp()) {
      location.assign(redirect);
      return null;
    }
    const answer = await askApp('logIn', redirect);
    return answer ? this.finish(answer) : null;
  }

  async finish(query: string) {
    const code = new URLSearchParams(query).get('convexAuthCode');
    const state = localStorage.getItem(STATE_KEY);
    localStorage.removeItem(STATE_KEY);
    if (!code || !state) return null;
    const result = await within(this.http.mutation(api.auth.completeSignInWithGoogle, { code, state }));
    if (result.status !== 'complete') return null;
    await (this.ready ??= Promise.resolve(this.auth.init()));
    await this.auth.setSession(result.tokens);
    return this.check();
  }

  async logOut() {
    await this.auth.signOut();
    this.me = null;
    await this.live?.close();
    this.live = null;
  }

  leaveBehind(member: Member) {
    const { token } = this.auth.getSnapshot();
    if (token) void fetch(`${this.address}/api/mutation`, { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ path: 'visits:leave', args: { member }, format: 'json' }) }).catch(() => undefined);
  }
}
