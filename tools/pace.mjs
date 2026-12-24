import { Clock, HOUR } from '../src/clock.ts';
import { COLLECTIBLE, ITEMS, available, itemsOf } from '../src/items.ts';
import { Village } from '../src/village.ts';

const STYLES = {
  'does everything': { favours: 1, chats: 1, gifts: 1, fish: 8, bugs: 5, decor: 4 },
  'plays most of a day': { favours: 0.6, chats: 0.8, gifts: 0.5, fish: 4, bugs: 3, decor: 2 },
  'short daily visit': { favours: 0.3, chats: 0.5, gifts: 0.2, fish: 2, bugs: 1, decor: 1 },
};
const PACE = { dig: 1, dream: 0.8, game: 1.6, bottle: 0.5, wish: 0.4,  favour: 2.2, chat: 0.5, gift: 0.4, fish: 0.5, bug: 0.7, decor: 0.7, home: 1.5, upkeep: 4 };

export function live(style, limit = 400) {
  const clock = new Clock();
  clock.offset = new Date(2026, 11, 26, 12).getTime() - Date.now();
  const village = Village.create('tamtam', clock);
  const start = clock.now();
  let minutes = 0;
  let concert = null;
  for (let day = 1; day <= limit; day++) {
    clock.offset += day === 1 ? 0 : 24 * HOUR;
    village.startDay();
    minutes += PACE.upkeep;
    for (const id of [...village.save.residents]) {
      if (Math.random() < style.chats) { village.talk(id); minutes += PACE.chat; }
      if (Math.random() < style.gifts) { village.gain('tangerine'); village.give(id, 'tangerine'); minutes += PACE.gift; }
      if (Math.random() < style.favours) {
        const wanted = village.requestFrom(id);
        if (wanted) { if (wanted.kind === 'bring') village.gain(wanted.item, wanted.count); village.finishRequest(id); minutes += PACE.favour; }
      }
      village.earnCard(id);
    }
    for (let i = 0; i < style.fish; i++) { village.gain(village.hook(i % 2 ? 'sea' : 'river').id); minutes += PACE.fish; }
    for (let i = 0; i < style.bugs; i++) { const bug = village.bugNow(); if (bug) village.gain(bug.id); minutes += PACE.bug; }
    for (const placed of [...village.placed('island')]) if (['forage', 'flower'].includes(ITEMS[placed.kind]?.kind) && Math.random() < 0.15 * style.chats) village.gather(placed);
    for (const kind of ['cherry', 'peach', 'tangerine']) village.gain(kind);
    if (day % 2 === 0) for (const crop of itemsOf('crop').slice(0, Math.ceil(day / 2))) village.gain(crop.id);
    for (const placed of [...village.placed('island')]) if (placed.kind === 'spark' && Math.random() < style.chats) { village.dig(placed); minutes += PACE.dig; }
    for (const placed of [...village.placed('island')]) if (placed.kind === 'bottle' && Math.random() < style.chats) { village.openBottle(placed); minutes += PACE.bottle; }
    for (const id of village.save.residents) {
      if (village.canDream(id) && Math.random() < style.favours * 0.35) { village.dreamt(id); minutes += PACE.dream; }
      if (village.canPlay(id) && Math.random() < style.favours * 0.6) { village.played(id, Math.random() < 0.7); minutes += PACE.game; }
    }
    if (village.opened('star')) for (let i = 0; i < style.fish / 2; i++) if (village.wish()) minutes += PACE.wish;
    for (let i = 0; i < style.decor; i++) {
      const kind = Object.keys(village.save.pockets).find((id) => ITEMS[id].kind === 'furniture' && id !== 'workbench');
      if (!kind) break;
      search: for (let z = 40; z < 80; z++) for (let x = 40; x < 84; x++) if (!village.canPlace('island', kind, x, z, 0)) { village.spend(kind); village.put('island', kind, x, z, 0); break search; }
      minutes += PACE.decor;
    }
    const kits = Math.max(0, village.kitsOwed());
    village.gain('homekit', kits);
    for (let i = 0; i < kits; i++) {
      const next = village.waiting()[0];
      place: for (let z = 20; z < 92; z += 2) for (let x = 14; x < 118; x += 2) if (!village.canPlace('island', 'homekit', x, z, 0)) { village.moveIn(next.id, x, z); break place; }
      minutes += PACE.home;
    }
    if (!concert && village.concertReady()) concert = { day, hours: +(minutes / 60).toFixed(1) };
    if (concert && village.save.cards.length === 13) return { concert, cards: { day, hours: +(minutes / 60).toFixed(1) }, found: `${Object.keys(village.save.collection).length}/${COLLECTIBLE.length}` };
  }
  return { concert, minutes, start };
}

for (const [name, style] of Object.entries(STYLES)) console.log(name, JSON.stringify(live(style)));
