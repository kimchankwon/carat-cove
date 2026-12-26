import { api } from '../convex/_generated/api.js';
import { Cloud, Offline, type Me } from './cloud.ts';
import type { Game } from './game.ts';
import { readSave } from './keep.ts';
import { linked, relink, remember, type Next } from './link.ts';
import type { VisitState } from './visitpanels.ts';
import { summary } from './visitpanels.ts';
import { Village, type Save } from './village.ts';
import { Visits } from './visits.ts';

const LARGEST = 900_000;
const REFUSED = { closed: 'That island isn\'t open right now. Check the code with your friend.', full: 'That island is full. Four people fit at once.', own: 'That\'s your own island.' };
const reasonOf = (error: unknown) => (typeof (error as { data?: unknown })?.data === 'string' ? (error as { data: string }).data : null);

export class Online {
  readonly cloud: Cloud;
  readonly visits: Visits;
  private naming: Next | 'rename' | null = null;
  private busy = '';
  private compared = 0;

  constructor(private readonly game: Game, address: string) {
    this.cloud = new Cloud(address);
    this.visits = new Visits(game, this.cloud);
  }

  get state(): VisitState | null {
    if (this.busy) return { stage: 'busy', words: this.busy };
    if (this.naming) return { stage: 'name', nickname: this.cloud.me?.nickname ?? '' };
    return this.visits.state;
  }

  private refresh() {
    const { ui } = this.game;
    if (ui.panel === 'visit' || ui.panel === 'settings') ui.draw();
  }

  private async during(words: string, work: () => Promise<unknown>) {
    if (this.busy) return;
    const { ui } = this.game;
    this.busy = words;
    if (ui.panel === 'visit') ui.draw(); else ui.toast(words);
    try {
      await work();
    } catch (error) {
      ui.toast(error instanceof Offline ? 'You\'re offline. Your island is safe on this device.' : reasonOf(error) ?? 'That didn\'t work. Check your connection and try again.');
    } finally {
      this.busy = '';
      this.refresh();
    }
  }

  private async signedIn(next: Next): Promise<Me | null> {
    const me = await this.cloud.check();
    if (me) return me;
    this.game.save();
    remember(next);
    const found = await this.cloud.logIn(location.origin + location.pathname);
    if (found) remember(null);
    return found;
  }

  finishLogin(query: string) {
    return this.cloud.finish(query);
  }

  async cloudAct(value: string) {
    if (value === 'save') await this.during('Saving to the cloud...', async () => { const me = await this.signedIn({ do: 'save' }); if (me) await this.save(me, null); });
    else if (value === 'replace') await this.during('Saving to the cloud...', async () => { const me = await this.signedIn({ do: 'save' }); this.game.ui.close(); if (me) await this.save(me, this.compared); });
    else if (value === 'load') await this.during('Checking the cloud...', async () => { const me = await this.signedIn({ do: 'load' }); if (me) await this.load(me); });
    else if (value === 'take') await this.during('Loading your island...', async () => { const me = await this.signedIn({ do: 'load' }); this.game.ui.close(); if (me) await this.take(me, this.compared); });
    else if (value === 'logout') await this.during('Logging out...', () => this.logOut());
    else if (value === 'forget') await this.forget();
  }

  private compare(me: Me) {
    const { ui, mine } = this.game;
    this.compared = me.save?.edition ?? 0;
    ui.compare = { device: this.game.mode === 'title' ? null : { ...summary(mine.save, mine.stars()), savedAt: Date.now() }, cloud: me.save };
    ui.open('cloud');
  }

  private async save(me: Me, agreed: number | null) {
    const { ui, mine } = this.game;
    const link = linked();
    const known = agreed ?? (link?.user === me.id ? link.edition : 0);
    if (me.save && me.save.edition !== known) { this.compare(me); return; }
    this.game.save();
    const save = JSON.stringify(mine.save);
    if (save.length > LARGEST) { ui.toast('This island is too big for the cloud. Save it to a file instead.'); return; }
    const { player, days, neighbours, stars } = summary(mine.save, mine.stars());
    const { kept, edition } = await this.cloud.client.mutation(api.saves.push, { save, edition: me.save?.edition ?? 0, player, days, neighbours, stars });
    if (!kept) { this.compare((await this.cloud.check())!); return; }
    relink({ user: me.id, edition, at: Date.now() });
    this.game.audio.play('star');
    ui.toast('Saved to the cloud', undefined, true);
    void this.visits.collect();
  }

  private async load(me: Me) {
    if (!me.save) { this.game.ui.toast('There\'s no island in your cloud yet.'); return; }
    if (this.game.mode === 'title') await this.take(me, me.save.edition);
    else this.compare(me);
  }

  private async take(me: Me, agreed: number) {
    const { game } = this;
    const { mode, mine } = game;
    const found = await this.cloud.client.query(api.saves.pull, {});
    if (!found) { game.ui.toast('There\'s no island in your cloud yet.'); return; }
    if (found.edition !== agreed) {
      this.compare(await this.cloud.check() ?? me);
      game.ui.toast('Your cloud island has changed. Choose again.');
      return;
    }
    const save: Save = readSave(found.save);
    if (game.mode !== mode || game.mine !== mine) { this.compare(me); return; }
    await this.visits.end();
    const village = new Village(save, game.clock);
    village.catchUp();
    await game.begin(village);
    if (!game.save()) {
      game.ui.toast('Your cloud island is open, but this device couldn\'t save it.');
      return;
    }
    relink({ user: me.id, edition: found.edition, at: me.save?.savedAt ?? Date.now() });
    game.ui.toast('Loaded your island from the cloud', undefined, true);
    void this.visits.collect();
  }

  private async logOut() {
    await this.visits.end();
    await this.cloud.logOut();
    relink(null);
    this.game.ui.toast('Logged out. Your island is still on this device.');
  }

  private async forget() {
    const { ui, mine } = this.game;
    ui.close();
    let ready = false;
    await this.during('Checking the cloud...', async () => { ready = Boolean(await this.signedIn({ do: 'forget' })); });
    if (!ready) return;
    const sure = await ui.say(mine.player, 'Delete your cloud save, your nickname and any gifts waiting for you? The island on this device stays.', ['Keep them', 'Delete them'], 'sad');
    ui.hush();
    if (sure !== 1) return;
    await this.during('Deleting...', async () => {
      await this.visits.end();
      await this.cloud.client.mutation(api.people.forget, {});
      await this.cloud.logOut();
      relink(null);
      ui.toast('Your cloud save is gone.');
    });
  }

  async visitAct(value: string, typed: string) {
    const { game, visits } = this;
    if (value === 'open') await this.start({ do: 'open' });
    else if (value === 'join') {
      if (typed.trim()) await this.start({ do: 'join', code: typed });
      else game.ui.toast('Type your friend\'s code first.');
    } else if (value === 'name') await this.name(typed);
    else if (value === 'rename') { this.naming = 'rename'; this.refresh(); }
    else if (value === 'copy') await this.copy();
    else if (value === 'gift') { const item = await game.chooseGift(); if (item) await this.during('Leaving your gift...', () => visits.give(item)); }
    else if (value === 'close' || value === 'home') await visits.end();
    else if (value.startsWith('out:')) visits.sendHome(value.slice(4));
  }

  update(dt: number) {
    const { village, place } = this.game;
    this.visits.update(dt, (x, z) => !village.blocked(place, x, z));
  }

  help(kind: 'water' | 'weed', target: number) {
    return this.visits.help(kind, target).catch(() => undefined);
  }

  async start(next: Next) {
    await this.during(next.do === 'open' ? 'Opening your island...' : 'Finding the island...', async () => {
      const me = await this.signedIn(next);
      if (!me) return;
      if (!me.nickname) { this.naming = next; this.game.ui.open('visit'); return; }
      await this.go(next);
    });
  }

  private async go(next: Next) {
    const { ui, village } = this.game;
    await this.visits.end();
    if (next.do === 'open') {
      if (village.missed()) village.catchUp();
      await this.visits.open();
      ui.open('visit');
    } else if (next.do === 'join') {
      const refused = await this.visits.join(next.code);
      if (refused) ui.toast(REFUSED[refused]);
    }
  }

  private async name(nickname: string) {
    const { naming } = this;
    await this.during('One moment...', async () => {
      await this.cloud.client.mutation(api.people.rename, { nickname });
      if (this.cloud.me) this.cloud.me.nickname = nickname;
      this.naming = null;
      if (naming && naming !== 'rename') await this.go(naming);
    });
  }

  stopNaming() {
    this.naming = null;
  }

  private async copy() {
    const link = this.visits.link();
    try {
      await navigator.clipboard.writeText(link);
      this.game.ui.toast('Link copied. Send it to a friend.');
    } catch {
      this.game.ui.toast(link);
    }
  }
}
