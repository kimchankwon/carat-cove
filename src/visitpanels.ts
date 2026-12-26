import { byId } from './characters.ts';
import type { Save } from './village.ts';

export interface Island { player: string; days: number; neighbours: number; stars: number; savedAt: number }
export interface Guestlist { id: string; nickname: string; player: string; host: boolean; me: boolean }
export type VisitState =
  | { stage: 'start'; code: string }
  | { stage: 'busy'; words: string }
  | { stage: 'name'; nickname: string }
  | { stage: 'host'; code: string; people: Guestlist[]; log: string[] }
  | { stage: 'guest'; host: string; people: Guestlist[]; helps: number; gave: boolean };
export interface CloudState { device: Island | null; cloud: Island | null }
export interface CloudLink { user: string; edition: number; at: number }

const when = (time: number) => new Date(time).toLocaleString([], { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const face = (id: string) => `<canvas width="160" height="160" data-face="${byId.has(id) ? id : 'tamtam'}" data-pose="idle"></canvas>`;

export const summary = (save: Save, stars: number): Island => ({ player: save.player, days: save.days, neighbours: save.residents.length, stars, savedAt: save.lastSeen });

export function visitPanel(state: VisitState, safe: (text: string) => string) {
  if (state.stage === 'busy') return { title: 'Visit', body: `<p class="empty">${safe(state.words)}</p>` };
  if (state.stage === 'name') return { title: 'Your nickname', body: `<p class="count">Friends see this above your character.</p><form class="codeform" data-form="nickname"><input id="nickname" maxlength="12" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done" aria-label="Nickname" value="${safe(state.nickname)}"><button type="button" class="main" data-act="visit" data-value="name">Done</button></form>` };
  const people = (list: Guestlist[], sendable: boolean) => `<div class="party">${list.map((one) => `<article>${face(one.player)}<b>${safe(one.nickname)}${one.me ? '<small>You</small>' : one.host ? '<small>Lives here</small>' : ''}</b>${sendable && !one.me ? `<button data-act="visit" data-value="out:${safe(one.id)}">Send home</button>` : ''}</article>`).join('')}</div>`;
  if (state.stage === 'host') return {
    title: 'Your island is open',
    body: `<div class="code"><b>${safe(state.code)}</b><button class="main" data-act="visit" data-value="copy">Copy the link</button></div><h3 class="head">Here now, ${state.people.length} of 4</h3>${people(state.people, true)}${state.log.length ? `<h3 class="head">Thanks to your visitors</h3><ul class="away">${state.log.map((line) => `<li>${safe(line)}</li>`).join('')}</ul>` : ''}<footer><button class="danger" data-act="visit" data-value="close">Close my island</button><button data-act="visit" data-value="rename">Change my nickname</button></footer>`,
  };
  if (state.stage === 'guest') return {
    title: `${state.host}'s island`,
    body: `${people(state.people, false)}<p class="count">${state.helps ? `Water sprouts or pull clover to help out. ${state.helps} more ${state.helps === 1 ? 'job pays' : 'jobs pay'} gems today.` : 'You\'ve helped plenty today.'}</p><footer><button class="main" data-act="visit" data-value="gift" ${state.gave ? 'disabled' : ''}>${state.gave ? 'Gift left for today' : 'Leave a gift'}</button><button data-act="visit" data-value="home">Go home</button></footer>`,
  };
  return {
    title: 'Visit',
    body: `<div class="ways"><article><h3>Have friends over</h3><p>Up to 3 friends can visit while you play.</p><button class="main" data-act="visit" data-value="open">Open my island</button></article><article><h3>Visit a friend</h3><p>Ask them for their island's code.</p><form class="codeform" data-form="code"><input id="visitcode" maxlength="7" autocomplete="off" autocorrect="off" enterkeyhint="go" autocapitalize="characters" spellcheck="false" placeholder="ABC234" aria-label="Island code" value="${safe(state.code)}"><button type="button" class="main" data-act="visit" data-value="join">Visit</button></form></article></div>`,
  };
}

export function cloudPanel({ device, cloud }: CloudState) {
  const card = (island: Island, name: string, button: string) => `<article>${face(island.player)}<h3>${name}</h3><p>Day ${Math.max(1, island.days)}, ${island.neighbours} neighbours<br>${island.stars} village stars<br>${when(island.savedAt)}</p>${button}</article>`;
  return {
    title: 'Which island do you want to keep?',
    body: `<p class="count">The other one is replaced for good.</p><div class="ways">${device ? card(device, 'On this device', '<button class="main" data-act="cloud" data-value="replace">Keep this one</button>') : ''}${cloud ? card(cloud, 'In the cloud', '<button class="main" data-act="cloud" data-value="take">Keep this one</button>') : ''}</div><footer><button data-act="export">Save this device's island to a file first</button><button data-act="close">Not now</button></footer>`,
  };
}

export function cloudSettings(link: CloudLink | null) {
  return `<h3 class="head">Cloud</h3><p class="count">${link ? `Saved to the cloud ${when(link.at)}` : 'Your island saves on this device. Save it to the cloud to play it on another one.'}</p><div class="doings"><button data-act="cloud" data-value="save">Save to cloud</button><button data-act="cloud" data-value="load">Load from cloud</button>${link ? '<button data-act="cloud" data-value="logout">Log out</button><button class="danger" data-act="cloud" data-value="forget">Delete cloud save</button>' : ''}</div>`;
}
