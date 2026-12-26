import { api } from '../convex/_generated/api.js';
import type { FunctionReturnType } from 'convex/server';
import type { Cloud, Member } from './cloud.ts';
import { zoneNow } from './clock.ts';
import type { Act } from './figures.ts';
import type { Game } from './game.ts';
import { ITEMS } from './items.ts';
import { keepTaken, taken } from './link.ts';
import { one as single } from './nouns.ts';
import { Party, type Person } from './party.ts';
import { Recorder } from './playback.ts';
import { SITE, inApp } from './place.ts';
import { applyEdit, differ, readView, shotOf, viewOf, type Shot } from './share.ts';
import type { VisitState } from './visitpanels.ts';

interface Session {
  hosting: boolean;
  member: Member;
  code: string;
  host: string;
  people: Person[];
  stops: (() => void)[];
  shot: Shot | null;
  applied: number;
  since: number;
  sent: Promise<unknown>;
  helps: number;
  gave: boolean;
  log: string[];
  crowd: string;
}

const PULSE = 20;
const REDRAW = 40;
const ANSWERED: (Act | null)[] = ['wave', 'hop', 'hold', 'sad', 'dance'];
const seconds = () => performance.now() / 1000;

export class Visits {
  session: Session | null = null;
  private party = new Party();
  private recorder = new Recorder();
  private crowdAt = 0;
  private tickAt = 0;
  private pulsedAt = 0;
  private acts = new Map<string, Act | null>();
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly game: Game, private readonly cloud: Cloud) {
    game.stage.scene.add(this.party.group);
    window.setInterval(() => this.beat(), 1000);
    window.addEventListener('pagehide', () => { if (this.session) cloud.leaveBehind(this.session.member); });
  }

  get company() {
    return (this.session?.people.length ?? 0) > 1;
  }

  get state(): VisitState | null {
    const { session } = this;
    if (!session) return null;
    const people = session.people.map(({ id, nickname, player, host }) => ({ id, nickname, player, host, me: id === session.member }));
    return session.hosting ? { stage: 'host', code: session.code, people, log: session.log } : { stage: 'guest', host: session.host, people, helps: session.helps, gave: session.gave };
  }

  private get look() {
    const { mine } = this.game;
    return { player: mine.save.player, pet: mine.pet(mine.save.out)?.breed ?? null };
  }

  async open() {
    const { village } = this.game;
    const shot = shotOf(village);
    const { member, code } = await this.cloud.client.mutation(api.visits.open, { view: viewOf(village), ...this.look });
    this.begin({ hosting: true, member, code, shot, host: '', applied: 0, helps: 0, gave: false });
    this.watch(api.visits.helps, (helps) => { if (helps.length) this.queue = this.queue.then(() => this.takeHelps(helps)); });
    this.watch(api.visits.gifts, (gifts) => { if (gifts.length) void this.collect(); }, {});
  }

  async join(code: string) {
    const joined = await this.cloud.client.mutation(api.visits.join, { code, zone: zoneNow(), ...this.look });
    if (joined.refused !== null) return joined.refused;
    try {
      await this.game.travel(readView(joined.view));
    } catch (error) {
      void this.cloud.client.mutation(api.visits.leave, { member: joined.member });
      throw error;
    }
    this.begin({ hosting: false, member: joined.member, code: joined.code, host: joined.host, applied: joined.upTo, helps: joined.helps, gave: joined.gave, shot: null });
    this.follow();
    return null;
  }

  private begin(session: Omit<Session, 'people' | 'stops' | 'log' | 'crowd' | 'sent' | 'since'>) {
    this.session = { ...session, people: [], stops: [], log: [], crowd: '', sent: Promise.resolve(), since: 0 };
    this.recorder = new Recorder();
    this.acts.clear();
    this.pulsedAt = seconds();
    this.watch(api.visits.room, (people) => this.meet(people));
    this.watch(api.visits.steps, (rows) => {
      const { session, game } = this;
      if (!session) return;
      for (const { id, crowd, ...step } of rows) {
        this.party.hear(id, seconds(), step);
        const key = crowd.join();
        if (session.hosting || !crowd.length || key === session.crowd) continue;
        session.crowd = key;
        game.neighbours.hear(crowd);
      }
    });
  }

  private watch<Q extends typeof api.visits.room | typeof api.visits.steps | typeof api.visits.helps | typeof api.visits.gifts>(query: Q, heard: (value: Q['_returnType']) => void, args: object = { member: this.session!.member }) {
    const { session } = this;
    session!.stops.push(this.cloud.client.onUpdate(query, args as never, (value) => { if (this.session === session) heard(value as Q['_returnType']); }, () => undefined));
  }

  private follow() {
    const { session, game } = this;
    if (!session) return;
    const after = session.applied;
    let stop: () => void = () => undefined;
    stop = this.cloud.client.onUpdate(api.visits.edits, { member: session.member, after }, (rows) => {
      if (this.session !== session || session.applied < after) return;
      const fresh = rows.filter(({ n }) => n > session.applied);
      if (!fresh.length) return;
      if (fresh[0].n > session.applied + 1) { stop(); void this.catchUp(); return; }
      for (const { n, body } of fresh) {
        game.afterEdit(applyEdit(game.village.save, body));
        session.applied = n;
      }
      if (session.applied - after < 10) return;
      stop();
      this.follow();
    }, () => undefined);
    session.stops.push(() => stop());
  }

  private async catchUp() {
    const { session, game } = this;
    const latest = session && await this.cloud.client.query(api.visits.view, { member: session.member });
    if (!latest || this.session !== session) return;
    session!.applied = latest.upTo;
    Object.assign(game.village.save, readView(latest.view).save);
    game.afterEdit({ changed: Object.keys(game.village.save.places), paths: true, rest: true });
    this.follow();
  }

  private meet(people: Person[] | null) {
    const { session, game } = this;
    if (!session) return;
    if (!people) {
      this.drop();
      if (session.hosting) game.ui.toast('Your island closed because the connection dropped.');
      else void game.travel(null).then(() => game.ui.toast(`You're back home. ${session.host}'s island has closed.`));
      return;
    }
    const before = new Map(session.people.map((one) => [one.id, one]));
    const others = people.filter(({ id }) => id !== session.member);
    if (session.people.length) {
      others.filter(({ id }) => !before.has(id)).forEach(({ nickname }) => { game.ui.toast(`${nickname} is here`); game.audio.play('door'); });
      session.people.filter(({ id }) => !people.some((one) => one.id === id)).forEach(({ nickname }) => game.ui.toast(`${nickname} went home`));
    }
    session.people = people;
    this.party.gather(others);
    if (others.length) this.recorder.again();
    document.body.dataset.company = String(this.company);
    if (game.ui.panel === 'visit') game.ui.draw();
  }

  private drop() {
    this.session?.stops.forEach((stop) => stop());
    this.session = null;
    this.party.clear();
    document.body.dataset.company = 'false';
    if (this.game.ui.panel === 'visit') this.game.ui.close();
  }

  leave() {
    const { session } = this;
    if (!session) return null;
    this.drop();
    void this.cloud.client.mutation(api.visits.leave, { member: session.member }).catch(() => undefined);
    return session;
  }

  async end() {
    const session = this.leave();
    if (session && !session.hosting) await this.game.travel(null);
  }

  sendHome(id: string) {
    if (this.session?.hosting) void this.cloud.client.mutation(api.visits.sendHome, { member: this.session.member, guest: id as Member });
  }

  dress() {
    if (this.session) void this.cloud.client.mutation(api.visits.dress, { member: this.session.member, ...this.look });
  }

  say(phrase: string) {
    if (this.company) this.recorder.say(phrase);
  }

  link() {
    return `${inApp() ? SITE : location.origin + location.pathname}?visit=${this.session?.code ?? ''}`;
  }

  seated(x: number, z: number, place: string) {
    return this.party.paces().some(({ pace }) => pace.place === place && Math.hypot(pace.x - x, pace.z - z) < 0.4);
  }

  update(dt: number, floor: (x: number, z: number) => boolean) {
    const { session, game } = this;
    if (!session) return;
    const now = seconds();
    const pace = game.pace();
    this.party.update(dt, now, pace.place, game.stage, floor);
    if (session.hosting) this.answer();
    if (this.company) this.stream(now);
  }

  private stream(now: number) {
    const { session, game, recorder } = this;
    recorder.record(now, game.pace());
    let crowd: number[] | undefined;
    if (session!.hosting && now - this.crowdAt > 1) {
      this.crowdAt = now;
      const told = game.neighbours.tell();
      const key = told.join();
      if (key !== session!.crowd) { session!.crowd = key; crowd = told; recorder.again(); }
    }
    this.pendingCrowd = crowd ?? this.pendingCrowd;
    const step = recorder.take(now);
    if (!step) return;
    void this.cloud.client.mutation(api.visits.step, { member: session!.member, ...step, ...(this.pendingCrowd ? { crowd: this.pendingCrowd } : {}) }).catch(() => undefined);
    this.pendingCrowd = undefined;
  }

  private pendingCrowd: number[] | undefined;

  private answer() {
    for (const { person, pace } of this.party.paces()) {
      if (this.acts.get(person.id) === pace.act) continue;
      this.acts.set(person.id, pace.act);
      if (pace.place === 'island' && ANSWERED.includes(pace.act)) this.game.answerVisitor(pace, pace.act!);
    }
  }

  private beat() {
    const { session, game } = this;
    if (!session) return;
    const now = seconds();
    if (now - this.pulsedAt >= PULSE) {
      this.pulsedAt = now;
      void this.cloud.client.mutation(api.visits.pulse, { member: session.member }).catch(() => undefined);
    }
    if (game.away && this.company) this.stream(now);
    if (session.hosting && now - this.tickAt > 0.9) { this.tickAt = now; this.share(session); }
  }

  private share(session: Session) {
    const { village } = this.game;
    const { client } = this.cloud;
    const next = shotOf(village);
    const edit = differ(session.shot!, next);
    if (!edit) return;
    session.shot = next;
    session.since++;
    const { member } = session;
    const body = JSON.stringify(edit);
    let view = '';
    if (session.since >= REDRAW) { view = viewOf(village); session.since = 0; }
    session.sent = session.sent.then(async () => {
      const upTo = await client.mutation(api.visits.edit, { member, body });
      if (view && upTo !== null) await client.mutation(api.visits.redraw, { member, view, upTo });
    }).catch(() => { if (this.session === session) { this.game.ui.toast('Your island closed because a change could not be sent.'); void this.end(); } });
  }

  async help(kind: 'water' | 'weed', target: number) {
    const { session, game } = this;
    if (!session || session.hosting) return;
    const { gems, left } = await this.cloud.client.mutation(api.visits.help, { member: session.member, kind, target, zone: zoneNow() });
    session.helps = left;
    if (!gems) return;
    game.mine.save.gems += gems;
    game.audio.play('coin');
    game.ui.toast(`${gems} gems for helping out`, undefined, true);
    game.save();
  }

  private async takeHelps(helps: FunctionReturnType<typeof api.visits.helps>) {
    const { session, game } = this;
    if (!session) return;
    const known = new Set(taken());
    for (const { id, nickname, kind, target } of helps) {
      if (known.has(id)) continue;
      const what = game.helped(kind, target);
      if (!what) continue;
      const line = kind === 'water' ? `${nickname} watered your ${what}` : `${nickname} pulled some clover for you`;
      session.log = [line, ...session.log.filter((old) => old !== line)].slice(0, 6);
      game.ui.toast(line);
    }
    const ids = helps.map(({ id }) => id);
    if (game.save()) {
      keepTaken(ids.filter((id) => !known.has(id)));
      await this.cloud.client.mutation(api.visits.tookHelps, { member: session.member, ids }).catch(() => undefined);
    }
    if (game.ui.panel === 'visit') game.ui.draw();
  }

  async give(item: string) {
    const { session, game } = this;
    const { mine } = game;
    if (!session || session.hosting || !mine.count(item)) return;
    const given = await this.cloud.client.mutation(api.visits.give, { member: session.member, item, zone: zoneNow() });
    session.gave = true;
    if (!given) { game.ui.toast('You\'ve already left a gift today.'); return; }
    mine.spend(item);
    game.save();
    game.audio.play('pick');
    const host = this.party.paces().find(({ person, pace }) => person.host && pace.place === game.place)?.pace;
    if (host) game.actions.toss(item, { x: game.player.x, y: 0.95, z: game.player.z + 0.2 }, host, 0, 1.5);
    game.ui.toast(`You gave ${session.host} ${single(item)}`, item);
  }

  collect() {
    return this.queue = this.queue.then(() => this.takeGifts());
  }

  private async takeGifts() {
    const { game } = this;
    if (game.visiting || game.mode === 'title') return;
    const gifts = await this.cloud.client.query(api.visits.gifts, {}).catch(() => []);
    if (!gifts.length) return;
    const old = new Set(taken());
    const fresh = gifts.filter(({ id, item }) => !old.has(id) && Object.hasOwn(ITEMS, item));
    for (const { nickname, item } of fresh) {
      game.mine.gain(item);
      const line = `${nickname} gave you ${single(item)}`;
      if (this.session) this.session.log = [line, ...this.session.log].slice(0, 6);
      game.ui.toast(line, item);
    }
    if (game.save()) {
      keepTaken(fresh.map(({ id }) => id));
      await this.cloud.client.mutation(api.visits.tookGifts, { ids: gifts.map(({ id }) => id) }).catch(() => undefined);
    } else {
      for (const { item } of fresh) game.mine.spend(item);
      return;
    }
    if (!fresh.length) return;
    game.audio.play('star');
    if (game.ui.panel === 'visit') game.ui.draw();
  }
}
