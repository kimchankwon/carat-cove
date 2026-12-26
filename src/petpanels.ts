import { CABINETS, LEVEL_NAMES, type CabinetName } from './booths.ts';
import { ICONS } from './icons.ts';
import { ITEMS, itemsOf, type Item } from './items.ts';
import { BREEDS, CHECK_UP, FLOOR, NAME_LENGTH, NEEDS, NEED_NAMES, breedOf, canPlay, mealOf, moodOf, type Breed, type Need, type Pet, type PetMood } from './pets.ts';
import type { Pose } from './figures.ts';
import { LEVELS, type Level } from './toss.ts';
import { TILL, type Village } from './village.ts';

export interface PetView { pet: number | null; choosing: string | null; words: string; cabinet: CabinetName; level: Level; result: { won: boolean; score: number; gems: number; best: boolean } | null }
export interface Kit { tab: string; gem: string; safe: (text: string) => string; tabs: (list: [string, string][]) => string; slot: (item: Item, act: string, badge: string, extra?: string, disabled?: boolean) => string }
interface Panel { title: string; body: string }

const TOYS = ['petcushion', 'petbowl', 'petball', 'pettree'];
const NEED_ICONS: Record<Need, string> = { food: 'food', energy: 'bolt', joy: 'cuddle' };
const POSES: Record<PetMood, Pose> = { asleep: 'rest', sleepy: 'rest', hungry: 'sad', sulky: 'sad', delighted: 'happy', content: 'idle' };
export const poseOf = (pet: Pet) => POSES[moodOf(pet)];

const face = (pet: Pet, size = 200) => `<canvas width="${size}" height="${size}" data-face="pets/${pet.breed}" data-pose="${poseOf(pet)}"></canvas>`;
const bars = (pet: Pet, shown = NEEDS) => `<div class="needs" data-needs="${pet.id}">${shown.map((need) => `<div class="need ${pet[need] <= 30 ? 'low' : ''}" data-need="${need}">${ICONS[NEED_ICONS[need]] ?? ''}<span>${NEED_NAMES[need]}</span><i role="meter" aria-label="${NEED_NAMES[need]}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(pet[need])}"><b style="width:${Math.round(pet[need])}%"></b></i></div>`).join('')}</div>`;

export function refreshNeeds(box: HTMLElement, village: Village) {
  box.querySelectorAll<HTMLElement>('[data-needs]').forEach((list) => {
    const pet = village.pet(Number(list.dataset.needs));
    if (pet) list.querySelectorAll<HTMLElement>('[data-need]').forEach((row) => {
      const value = Math.round(pet[row.dataset.need as Need]);
      row.classList.toggle('low', value <= 30);
      row.querySelector('i')!.setAttribute('aria-valuenow', String(value));
      row.querySelector('b')!.style.width = `${value}%`;
    });
  });
}

export function feeling(pet: Pet, favourite = ITEMS[breedOf.get(pet.breed)!.loves].name) {
  return {
    asleep: 'Fast asleep. Energy fills up while they nap.',
    sleepy: 'Worn out. A nap would help.',
    hungry: `Hungry. ${favourite} would go down well.`,
    sulky: 'A bit sulky. Try a cuddle or a game.',
    delighted: 'Could not be happier.',
    content: 'Doing fine.',
  }[moodOf(pet)];
}

function nameNew(breed: Breed, kit: Kit): Panel {
  return {
    title: `Name your ${breed.label}`,
    body: `<div class="naming"><canvas width="320" height="320" data-face="pets/${breed.id}" data-pose="happy"></canvas><form class="codeform"><input id="newpet" maxlength="${NAME_LENGTH}" placeholder="${breed.name}" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done" aria-label="Pet name"><button type="button" class="main" data-act="adopt" data-value="${breed.id}">Bring home ${kit.gem}${breed.price.toLocaleString()}</button></form><button data-act="choose" data-value="">Pick another</button></div>`,
  };
}

export function petShop(village: Village, view: PetView, kit: Kit): Panel {
  const { save } = village;
  const { gem, safe } = kit;
  const chosen = kit.tab === 'pets' && view.choosing ? breedOf.get(view.choosing) : null;
  if (chosen) return nameNew(chosen, kit);
  let body = kit.tabs([['pets', 'Pets'], ['food', 'Food and toys'], ['vet', 'Vet']]);
  if (kit.tab === 'pets') {
    body += `<p class="count">Pets never get ill and never run away. They like food, naps and company.</p><div class="breeds">${BREEDS.map((breed) => {
      const mine = save.pets.find((pet) => pet.breed === breed.id);
      return `<article class="${mine ? 'mine' : ''}"><canvas width="200" height="200" data-face="pets/${breed.id}" data-pose="${mine ? 'happy' : 'idle'}"></canvas><h3>${breed.label}</h3><p>${breed.about}</p>${mine ? `<span class="home">${safe(mine.name)} lives with you</span>` : `<button data-act="choose" data-value="${breed.id}" ${save.gems < breed.price ? 'disabled' : ''} aria-label="Bring ${breed.label} home for ${breed.price} gems">${gem}${breed.price.toLocaleString()}</button>`}</article>`;
    }).join('')}</div>`;
  } else if (kit.tab === 'food') {
    const list = [...itemsOf('petfood'), ...TOYS.map((id) => ITEMS[id])];
    body += `<div class="grid">${list.map((item) => kit.slot(item, 'buy', village.count(item.id) ? String(village.count(item.id)) : '', `<i class="price">${gem}${item.buy}</i>`, save.gems < item.buy!)).join('')}</div><p class="count">Pets also eat fruit, crops, mushrooms and fish from your Pockets.</p>`;
  } else {
    body += save.pets.length ? `<p class="count">A check-up fills food, energy and happiness right up.</p><div class="patients">${save.pets.map((pet) => {
      const well = NEEDS.every((need) => pet[need] >= 99);
      return `<article>${face(pet, 160)}<div><h3>${safe(pet.name)}</h3>${bars(pet)}</div><button data-act="checkup" data-value="${pet.id}" ${well || save.gems < CHECK_UP ? 'disabled' : ''}>${well ? 'All well' : `Check-up ${gem}${CHECK_UP}`}</button></article>`;
    }).join('')}</div>` : '<p class="empty">The vet looks after your pets here. Bring one home first.</p>';
  }
  return { title: 'Pet shop and vet', body };
}

export function petCare(village: Village, view: PetView, kit: Kit): Panel {
  const { save } = village;
  const pet = village.pet(view.pet) ?? village.pet(save.out) ?? save.pets[0];
  if (!pet) return { title: 'Pets', body: '<p class="empty">You have no pets yet. The pet shop is on your map.</p>' };
  view.pet = pet.id;
  const breed = breedOf.get(pet.breed)!;
  const meals = Object.keys(save.pockets).map((id) => ITEMS[id]).filter((item) => item && mealOf(item.id)).sort((a, b) => Number(b.id === breed.loves) - Number(a.id === breed.loves));
  const others = save.pets.length > 1 ? `<nav class="litter" aria-label="Your pets">${save.pets.map((one) => `<button data-act="pet" data-value="${one.id}" aria-pressed="${one.id === pet.id}">${face(one, 96)}<span data-pet-name="${one.id}">${kit.safe(one.name)}</span></button>`).join('')}</nav>` : '';
  const out = save.out === pet.id;
  const action = (act: string, icon: string, name: string, disabled = false) => `<button data-act="${act}" data-value="${pet.id}" ${disabled ? 'disabled' : ''}>${ICONS[icon] ?? ''}${name}</button>`;
  const favourite = ITEMS[breed.loves].name;
  return {
    title: 'Pets',
    body: `${others}<div class="care"><figure>${face(pet, 320)}</figure><div><label class="petname"><input type="text" maxlength="${NAME_LENGTH}" value="${kit.safe(pet.name)}" data-set="petname" aria-label="Pet name" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done"></label><p class="breed">${breed.label}. Favourite food: ${favourite.toLowerCase()}.</p>${bars(pet)}<p class="feeling" role="status">${kit.safe(view.words || feeling(pet, favourite))}</p><div class="doings">${action('cuddle', 'cuddle', 'Cuddle', pet.asleep)}${pet.asleep ? action('nap', 'nap', 'Wake up') : action('nap', 'nap', 'Nap', pet.energy >= 99)}${out ? action('follow', 'home', 'Stay home') : action('follow', 'pets', 'Walk with me')}</div></div></div><h3 class="head">Feed <span data-pet-name="${pet.id}">${kit.safe(pet.name)}</span></h3>${meals.length ? `<div class="grid">${meals.map((item) => kit.slot(item, 'feed', String(village.count(item.id)), item.id === breed.loves ? '<i>Favourite</i>' : '', pet.asleep)).join('')}</div>` : '<p class="empty">Nothing to eat in your Pockets. The pet shop sells food, and pets eat fruit, crops and fish too.</p>'}`,
  };
}

const COSTS = Object.values(CABINETS).flatMap(({ rules }) => LEVELS.map((level) => rules[level].cost));
export const outlook = (pet: Pet) => [moodOf(pet), pet.asleep, ...NEEDS.map((need) => pet[need] >= 99), ...COSTS.map((cost) => canPlay(pet, cost))].join();

export function whyNot(pet: Pet, cost: number) {
  if (pet.asleep) return 'Asleep';
  return canPlay(pet, cost) ? '' : 'Too tired';
}

export function cabinetPanel(village: Village, view: PetView, kit: Kit): Panel {
  const { save } = village;
  const game = CABINETS[view.cabinet];
  if (!save.pets.length) return { title: game.title, body: '<p class="empty">This machine is for pets. The pet shop is on your map, and any pet can learn to play.</p>' };
  const pet = village.pet(view.pet) ?? village.pet(save.out) ?? save.pets[0];
  view.pet = pet.id;
  const rules = game.rules[view.level];
  const problem = whyNot(pet, rules.cost);
  const best = save.best[`${view.cabinet}-${view.level}`] ?? 0;
  return {
    title: game.title,
    body: `<p class="count">${game.about}</p><h3 class="head">Who plays?</h3><nav class="litter">${save.pets.map((one) => `<button data-act="pet" data-value="${one.id}" aria-pressed="${one.id === pet.id}">${face(one, 96)}${kit.safe(one.name)}<small>${whyNot(one, rules.cost) || `${Math.round(one.energy)} energy`}</small></button>`).join('')}</nav><h3 class="head">How hard?</h3><div class="levels">${LEVELS.map((level) => `<button data-act="level" data-value="${level}" aria-pressed="${level === view.level}"><b>${LEVEL_NAMES[level]}</b><span>${kit.gem}${game.rules[level].win}</span><small>${ICONS.bolt ?? ''}${game.rules[level].cost} energy</small></button>`).join('')}</div>${problem ? `<p class="feeling">${kit.safe(pet.name)} ${pet.asleep ? `is asleep. Playing here takes ${rules.cost + FLOOR} energy.` : `needs ${rules.cost + FLOOR} energy for this. A nap fills it back up.`}</p>${bars(pet, ['energy'])}` : ''}<footer><button class="main" data-act="playcabinet" ${problem ? 'disabled' : ''}>Play</button>${problem ? `<button data-act="nap" data-value="${pet.id}">${pet.asleep ? 'Wake up' : 'Take a nap'}</button>` : ''}<p class="till">${village.left('cabinets')} of ${TILL.cabinets} gems left to win today${best ? `. Best: ${view.cabinet === 'toss' ? `${best} in the bin` : `${best} rounds`}` : ''}</p></footer>`,
  };
}

export function resultPanel(village: Village, view: PetView, kit: Kit): Panel {
  const pet = village.pet(view.pet)!;
  const { won, gems, score, best } = view.result!;
  const rules = CABINETS[view.cabinet].rules[view.level];
  const problem = whyNot(pet, rules.cost);
  const tally = view.cabinet === 'toss' ? `${score} in the bin` : `${score} round${score === 1 ? '' : 's'} won`;
  return {
    title: won ? 'You won!' : 'Good try',
    body: `<div class="care result"><figure><canvas width="320" height="320" data-face="pets/${pet.breed}" data-pose="${won ? 'happy' : 'idle'}"></canvas></figure><div><h3>${kit.safe(pet.name)}: ${tally}</h3>${best ? '<p class="feeling">A new best on this level.</p>' : ''}<p class="paid">${kit.gem}${gems}${gems < (won ? rules.win : rules.lose) ? ' <small>That is all the gems for today. Playing is still good for them.</small>' : ''}</p>${bars(pet)}</div></div><footer><button data-act="close">Back to the arcade</button><button data-act="cabinet" data-value="${view.cabinet}">Change level</button><button class="main" data-act="playcabinet" ${problem ? 'disabled' : ''}>${problem || 'Play again'}</button></footer>`,
  };
}

export function scoresPanel(village: Village, kit: Kit): Panel {
  const { best } = village.save;
  const row = (title: string, score: string, icon: string) => `<article class="${score ? 'done' : ''}"><span class="tick">${ICONS[icon] ?? ''}</span><b>${title}</b><i class="price">${score || 'Not yet'}</i></article>`;
  const rows = (['toss', 'bump'] as const).flatMap((game) => LEVELS.map((level) => {
    const score = best[`${game}-${level}`] ?? 0;
    return row(`${CABINETS[game].title}, ${LEVEL_NAMES[level].toLowerCase()}`, score ? (game === 'toss' ? `${score} in the bin` : `${score} rounds`) : '', game);
  }));
  return {
    title: 'Best scores',
    body: `<p class="count">Gems left to win today: ${village.left('cabinets')} on the pet machines, ${village.left('hushfall')} in Hushfall.</p><div class="plans">${rows.join('')}${row('Hushfall', best.hushfall ? `Stage ${best.hushfall}` : '', 'hushfall')}</div>`,
  };
}
