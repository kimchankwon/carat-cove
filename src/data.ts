import type { HitVoice } from './audio';
import type { MonsterId } from './monsterTypes';

export type Unit = 'Hip-Hop' | 'Performance' | 'Vocal' | 'Every';
export type Style = 'heavy' | 'swift' | 'voice';
export type ElementId = 'spark' | 'frost' | 'bloom' | 'bass';

export interface Hero {
  id: string;
  name: string;
  member: string;
  unit: Unit;
  style: Style;
  color: number;
  accent: number;
  hp: number;
  speed: number;
  power: number;
  skill: { name: string; text: string; cooldown: number };
  ultimate: { name: string; text: string };
}

export const UNIT_STYLE: Record<Unit, { style: Style; text: string }> = {
  'Hip-Hop': { style: 'heavy', text: 'Wide, slow swings. The third one shakes the floor.' },
  Performance: { style: 'swift', text: 'Quick steps and cuts. The fourth one spins.' },
  Vocal: { style: 'voice', text: 'Ranged notes. The third one pierces.' },
  Every: { style: 'swift', text: 'Fast pom-pom jabs. The fourth one spins.' },
};

const hero = (id: string, name: string, member: string, unit: Unit, color: number, accent: number, hp: number, speed: number, power: number, skill: [string, string, number], ultimate: [string, string]): Hero => ({
  id, name, member, unit, style: UNIT_STYLE[unit].style, color, accent, hp, speed, power,
  skill: { name: skill[0], text: skill[1], cooldown: skill[2] },
  ultimate: { name: ultimate[0], text: ultimate[1] },
});

export const HEROES: Hero[] = [
  hero('choitcherry', 'CHOITCHERRY', 'S.Coups', 'Hip-Hop', 0xff4d6d, 0xffc2cc, 125, 1, 1.05, ['Cherry Drop', 'Leap to your aim and land hard. Six cherries pop around you.', 5.5], ['Hundred Hops', 'Hop onto seven foes in a row, slamming each landing.']),
  hero('jjongtoram', 'JJONGTORAM', 'Jeonghan', 'Vocal', 0xff8fc0, 0xffe08a, 95, 1.05, 1, ['Double or Nothing', 'Throw three acorns. Each rolls for one to four times the damage.', 4.5], ['House Always Wins', 'Forty acorns rain on the room and every one can hit big.']),
  hero('shuasumi', 'SHUASUMI', 'Joshua', 'Vocal', 0x7fd8ff, 0xffd9b0, 105, 1, 0.98, ['Clean Rinse', 'A rolling wave shoves foes back and heals you a little.', 6], ['Third Bath Today', 'A warm spring that heals you and scalds everything in it.']),
  hero('ocl', 'O.C.L', 'Jun', 'Performance', 0xb9a8ff, 0xff9fc4, 95, 1.08, 1, ['Open, Close, Lock', 'Blink through three foes and hold them in place.', 5.5], ['All Three Keys', 'Freeze the whole room, then crack it open.']),
  hero('tamtam', 'TAMTAM', 'Hoshi', 'Performance', 0xffc93c, 0xff7a3c, 105, 1.1, 1.05, ['Tiger Pounce', 'Pounce through a line of foes, clawing all the way.', 4.2], ['Ten Claws', 'Ten giant swipes tear outward from you.']),
  hero('foxdungee', 'FOXDUNGEE', 'Wonwoo', 'Hip-Hop', 0xa97bff, 0x7fe8ff, 105, 1, 1, ['Six Tails', 'Release six foxfires that hunt on their own.', 5], ['Moonlit Den', 'Thirty foxfires spiral out and chase.']),
  hero('ppyopuli', 'PPYOPULI', 'Woozi', 'Vocal', 0xfff0c8, 0xff6b5c, 90, 1, 1.12, ['Fresh Steam', 'A hot cone of steam that burns for a while.', 4.8], ['Full Serving', 'Eight rotating beams of sound sweep the room.']),
  hero('doa', 'DOA', 'DK', 'Vocal', 0xffb84d, 0xfff0a0, 110, 1.03, 1, ['Sunny Bark', 'A bark so loud it stuns everything close.', 5.5], ['Dinner Time', 'Heal, then attack twice as fast for seven seconds.']),
  hero('kimja', 'KIMJA', 'Mingyu', 'Hip-Hop', 0xe0a040, 0xfff0b0, 145, 0.92, 1.1, ['Spud Quake', 'Punch the floor and send a ridge of earth forward.', 5], ['Bigger Than Expected', 'Grow huge for seven seconds. Your steps do the work.']),
  hero('thepalee', 'THEPALEE', 'The8', 'Performance', 0x7be08a, 0xc8f7ff, 100, 1.08, 1, ['Tea Ripple', 'A quiet whirlpool draws foes in and cuts them.', 5.5], ['Steady Rain', 'Rain falls on every foe for six seconds and slows them.']),
  hero('bboogyuli', 'BBOOGYULI', 'Seungkwan', 'Vocal', 0xff8c2e, 0x8be05a, 100, 1.03, 1.02, ['Peel Away', 'Lob a tangerine that bursts into ten slices.', 4.5], ['Harvest Season', 'Giant tangerines drop on the crowd.']),
  hero('nonver', 'NONVER', 'Vernon', 'Hip-Hop', 0x8fd0ff, 0xffffff, 115, 1, 1.02, ['Polar Patch', 'Lay down ice that chills and keeps cutting.', 6], ['Whiteout', 'One enormous beam of cold, straight ahead.']),
  hero('chandalee', 'CHANDALEE', 'Dino', 'Performance', 0xffcf5a, 0xd4886a, 105, 1.08, 1.04, ['River Spin', 'Spin for over a second. You can move the whole time.', 5], ['Sweep the Floor', 'Mark the whole room and step through every foe.']),
  hero('bongbongee', 'BONGBONGEE', 'SEVENTEEN', 'Every', 0x86aef0, 0xffa9c6, 110, 1.06, 1, ['Pom-Pom Toss', 'Throw both pom-poms. They swing wide, then fly back to you.', 4.6], ['Thirteen Lights', 'Thirteen lights circle you, then dive at foes one by one.']),
];

export interface Foe {
  hp: number; speed: number; radius: number; damage: number; voice: HitVoice; colors: number[]; weight: number; crystals: number; cost: number; from: number; boss?: boolean;
}

export const FOES: Record<MonsterId, Foe> = {
  hushling: { hp: 34, speed: 3.7, radius: 0.55, damage: 9, voice: 'cloud', colors: [0x92a8d1, 0xf7cac9, 0xffffff], weight: 1, crystals: 1, cost: 1, from: 1 },
  echo: { hp: 62, speed: 3, radius: 0.75, damage: 11, voice: 'tape', colors: [0x1f8f55, 0xf3bd4a, 0x3a3f4c], weight: 1.4, crystals: 2, cost: 2, from: 3 },
  static: { hp: 40, speed: 2.7, radius: 0.6, damage: 9, voice: 'radio', colors: [0xb4c2e4, 0xf5a3b4, 0xf3bd4a], weight: 1, crystals: 2, cost: 1.6, from: 2 },
  feedback: { hp: 56, speed: 3.1, radius: 0.65, damage: 14, voice: 'cone', colors: [0xff7a35, 0xffb27a, 0xffffff], weight: 1.5, crystals: 2, cost: 2.2, from: 4 },
  moth: { hp: 46, speed: 4.4, radius: 0.6, damage: 9, voice: 'sun', colors: [0xffa63c, 0xffd45c, 0xffffff], weight: 0.7, crystals: 2, cost: 2, from: 5 },
  muffler: { hp: 150, speed: 2, radius: 1.05, damage: 20, voice: 'speaker', colors: [0xa85a30, 0xf3bd4a, 0x2a2233], weight: 4, crystals: 4, cost: 4.2, from: 5 },
  lantern: { hp: 66, speed: 2.6, radius: 0.6, damage: 15, voice: 'bucket', colors: [0xff8fae, 0x92a8d1, 0xf3bd4a, 0xffffff], weight: 1, crystals: 3, cost: 3, from: 8 },
  warden: { hp: 1900, speed: 2.5, radius: 1.75, damage: 20, voice: 'storm', colors: [0x5f78b8, 0xffe14d, 0xf7cac9], weight: 30, crystals: 24, cost: 0, from: 6, boss: true },
  metronome: { hp: 4300, speed: 2, radius: 1.6, damage: 18, voice: 'tape', colors: [0x2fa866, 0xf3bd4a, 0xf7cac9, 0x92a8d1], weight: 40, crystals: 30, cost: 0, from: 12, boss: true },
  hollow: { hp: 8200, speed: 2.4, radius: 1.75, damage: 20, voice: 'glass', colors: [0x92a8d1, 0xf7a8b4, 0xffffff], weight: 40, crystals: 40, cost: 0, from: 17, boss: true },
};

export interface Stats {
  damage: number; haste: number; speed: number; crit: number; critPower: number; maxHp: number; armor: number; dashes: number;
  cooldown: number; ultGain: number; area: number; echo: number; killHeal: number; regen: number; fortune: number; bossDamage: number;
  chain: number; dashShock: number; thunder: number; chill: number; brittle: number; dashNova: number; shield: number;
  thorns: number; petals: number; overgrowth: number; quake: number; aftershock: number; skillPower: number; revive: number;
}

export const baseStats = (): Stats => ({
  damage: 1, haste: 1, speed: 1, crit: 0.08, critPower: 1.8, maxHp: 0, armor: 0, dashes: 0, cooldown: 1, ultGain: 1, area: 1, echo: 0,
  killHeal: 0, regen: 0, fortune: 1, bossDamage: 1, chain: 0, dashShock: 0, thunder: 0, chill: 0, brittle: 0, dashNova: 0, shield: 0,
  thorns: 0, petals: 0, overgrowth: 0, quake: 0, aftershock: 0, skillPower: 1, revive: 0,
});

export interface Card {
  id: string; name: string; text: string; element: ElementId | null; rarity: 0 | 1 | 2; max: number; apply(stats: Stats): void; upgrade?(owned: number): string;
}

const harder = (owned: number) => `${Math.round(100 / owned)}% more damage`;
const raised = (step: number, owned: number) => `${step * (owned + 1)}%, up from ${step * owned}%`;
const sooner = (cards: number) => Math.round((1 - 0.86 ** cards) * 100);

export const cardText = (card: Card, owned: number) => (owned && card.upgrade ? card.upgrade(owned) : card.text);

export const ELEMENTS: Record<ElementId, { name: string; color: number; resonance: string }> = {
  spark: { name: 'Spark', color: 0xffe14d, resonance: 'Every critical hit calls down lightning.' },
  frost: { name: 'Frost', color: 0x7fdcff, resonance: 'Chilled foes freeze solid after three chills.' },
  bloom: { name: 'Bloom', color: 0xff8fc4, resonance: 'Regrow health all the time. Thorns hurt twice as much.' },
  bass: { name: 'Bass', color: 0xa98bff, resonance: 'Every fourth attack lands with a quake.' },
};

export const PETAL = { color: 0x35e07c, glow: 0xd8ffc2 };

export const CARDS: Card[] = [
  { id: 'tempo', name: 'Left & Right', text: 'Attack 14% faster.', element: 'spark', rarity: 0, max: 4, apply: (s) => { s.haste += 0.14; }, upgrade: (n) => `Attack speed bonus rises to ${raised(14, n)}.` },
  { id: 'overload', name: 'Hit', text: '+10% critical chance.', element: 'spark', rarity: 0, max: 4, apply: (s) => { s.crit += 0.1; }, upgrade: (n) => `Critical chance bonus rises to ${raised(10, n)}.` },
  { id: 'livewire', name: 'Thunder', text: 'Hits have a 22% chance to arc to two more foes.', element: 'spark', rarity: 1, max: 3, apply: (s) => { s.chain += 0.22; }, upgrade: (n) => `Chance to arc rises to ${raised(22, n)}.` },
  { id: 'staticstep', name: 'Rock with You', text: 'Dashing shocks everything you pass.', element: 'spark', rarity: 1, max: 3, apply: (s) => { s.dashShock += 1; }, upgrade: (n) => `Dash shocks deal ${harder(n)}.` },
  { id: 'thunder', name: 'Clap', text: 'Every eighth hit drops a lightning bolt.', element: 'spark', rarity: 2, max: 2, apply: (s) => { s.thunder += 1; }, upgrade: (n) => `Your eighth-hit bolts deal ${harder(n)}.` },
  { id: 'coldopen', name: 'Don\'t Wanna Cry', text: 'Hits have a 25% chance to chill, slowing foes.', element: 'frost', rarity: 0, max: 3, apply: (s) => { s.chill += 0.25; }, upgrade: (n) => `This card's chill chance rises to ${raised(25, n)}.` },
  { id: 'blackice', name: 'Snap Shoot', text: 'Move 9% faster.', element: 'frost', rarity: 0, max: 3, apply: (s) => { s.speed += 0.09; }, upgrade: (n) => `Move speed bonus rises to ${raised(9, n)}.` },
  { id: 'icebreaker', name: 'Fear', text: '+30% damage to chilled foes. Adds a little chill.', element: 'frost', rarity: 1, max: 3, apply: (s) => { s.brittle += 0.3; s.chill += 0.08; }, upgrade: (n) => `Bonus damage to chilled foes rises to ${raised(30, n)}. Adds a little more chill.` },
  { id: 'nova', name: 'Rocket', text: 'Every dash ends in a ring of frost.', element: 'frost', rarity: 1, max: 3, apply: (s) => { s.dashNova += 1; }, upgrade: (n) => `Your frost rings deal ${harder(n)}.` },
  { id: 'globe', name: 'Shining Diamond', text: 'Block one hit. Refills after 11 seconds.', element: 'frost', rarity: 2, max: 2, apply: (s) => { s.shield += 1; }, upgrade: (n) => `Block ${n + 1} hits, up from ${n}. One refills every 11 seconds.` },
  { id: 'sap', name: 'Healing', text: '+22 maximum health, and heal that much.', element: 'bloom', rarity: 0, max: 5, apply: (s) => { s.maxHp += 22; }, upgrade: (n) => `+22 more maximum health, ${22 * (n + 1)} in total. Heals 22 too.` },
  { id: 'thornpetals', name: 'Flower', text: 'Hits leave thorns that keep hurting.', element: 'bloom', rarity: 0, max: 4, apply: (s) => { s.thorns += 1; }, upgrade: (n) => `Your thorns deal ${harder(n)}.` },
  { id: 'secondwind', name: 'Second Life', text: 'Heal 2 for each foe you clear.', element: 'bloom', rarity: 1, max: 3, apply: (s) => { s.killHeal += 2; }, upgrade: (n) => `Heal ${2 * (n + 1)} for each foe you clear, up from ${2 * n}.` },
  { id: 'gardenring', name: 'Circles', text: 'Two petals circle you and cut.', element: 'bloom', rarity: 1, max: 3, apply: (s) => { s.petals += 2; }, upgrade: (n) => `${2 * (n + 1)} petals circle you, up from ${2 * n}.` },
  { id: 'overgrowth', name: 'Fallin\' Flower', text: 'Cleared foes burst into six seeking petals.', element: 'bloom', rarity: 2, max: 2, apply: (s) => { s.overgrowth += 1; }, upgrade: (n) => `Cleared foes burst into ${6 * (n + 1)} petals, up from ${6 * n}. That is ${harder(n)}.` },
  { id: 'lowend', name: 'Super', text: '+15% damage.', element: 'bass', rarity: 0, max: 5, apply: (s) => { s.damage += 0.15; }, upgrade: (n) => `This card's damage bonus rises to ${raised(15, n)}.` },
  { id: 'thickline', name: 'Campfire', text: 'Take 9% less damage.', element: 'bass', rarity: 0, max: 4, apply: (s) => { s.armor += 0.09; }, upgrade: (n) => `Damage blocked rises to ${raised(9, n)}.` },
  { id: 'shockwave', name: 'Boom Boom', text: 'Your last combo hit sends out a shockwave.', element: 'bass', rarity: 1, max: 3, apply: (s) => { s.quake += 1; }, upgrade: (n) => `Your last-hit shockwave deals ${harder(n)}.` },
  { id: 'heavydrop', name: 'Maestro', text: 'Skills hit 25% harder and 12% wider.', element: 'bass', rarity: 1, max: 3, apply: (s) => { s.skillPower += 0.25; s.area += 0.12; }, upgrade: (n) => `Skill damage bonus rises to ${raised(25, n)}. Skills also hit 12% wider.` },
  { id: 'aftershock', name: 'Getting Closer', text: 'Cleared foes explode.', element: 'bass', rarity: 2, max: 2, apply: (s) => { s.aftershock += 1; }, upgrade: (n) => `Your cleared-foe explosions deal ${harder(n)}.` },
  { id: 'fasthands', name: 'Fast Pace', text: 'Skill returns 14% sooner.', element: null, rarity: 0, max: 3, apply: (s) => { s.cooldown *= 0.86; }, upgrade: (n) => `Skill returns ${sooner(n + 1)}% sooner, up from ${sooner(n)}%.` },
  { id: 'crowd', name: 'Very Nice', text: 'Ultimate fills 25% faster.', element: null, rarity: 0, max: 3, apply: (s) => { s.ultGain += 0.25; }, upgrade: (n) => `Ultimate fill bonus rises to ${raised(25, n)}.` },
  { id: 'charm', name: 'Love, Money, Fame', text: '40% more crystals and better cards.', element: null, rarity: 0, max: 2, apply: (s) => { s.fortune += 0.4; }, upgrade: (n) => `Crystal bonus rises to ${raised(40, n)}. Even better cards.` },
  { id: 'extrastep', name: 'Run to You', text: '+1 dash.', element: null, rarity: 1, max: 2, apply: (s) => { s.dashes += 1; }, upgrade: (n) => `Hold ${n + 3} dashes, up from ${n + 2}.` },
  { id: 'giant', name: 'God of Music', text: '+25% damage to bosses and elites.', element: null, rarity: 1, max: 2, apply: (s) => { s.bossDamage += 0.25; }, upgrade: (n) => `Bonus damage to bosses and elites rises to ${raised(25, n)}.` },
  { id: 'risky', name: 'Hot', text: '+35% damage, but 20 less maximum health.', element: null, rarity: 1, max: 2, apply: (s) => { s.damage += 0.35; s.maxHp -= 20; }, upgrade: (n) => `This card's damage bonus rises to ${raised(35, n)}. Costs 20 more maximum health.` },
  { id: 'harmony', name: 'Together', text: 'Every attack is doubled by a softer copy.', element: null, rarity: 2, max: 2, apply: (s) => { s.echo += 1; }, upgrade: (n) => `The softer copy of each attack deals ${harder(n)}.` },
  { id: 'encore', name: 'To You', text: 'Come back once with half your health.', element: null, rarity: 2, max: 1, apply: (s) => { s.revive += 1; } },
];

export type RewardId = 'card' | ElementId | 'elite' | 'heal' | 'crystals' | 'shop' | 'boss';
export const REWARDS: Record<RewardId, { name: string; color: number }> = {
  card: { name: 'Card', color: 0xffc2dc },
  spark: { name: 'Spark card', color: 0xffe14d },
  frost: { name: 'Frost card', color: 0x7fdcff },
  bloom: { name: 'Bloom card', color: 0xff8fc4 },
  bass: { name: 'Bass card', color: 0xa98bff },
  elite: { name: 'Elite card', color: 0xff5a6e },
  heal: { name: 'Rest', color: 0x8cf0a4 },
  crystals: { name: 'Crystals', color: 0x9fe8ff },
  shop: { name: 'Shop', color: 0xffb45a },
  boss: { name: 'Boss', color: 0xff3b6b },
};

export const LAST_STAGE = 17;
export const BOSS_STAGES: Record<number, MonsterId> = { 6: 'warden', 12: 'metronome', 17: 'hollow' };
export const biomeOf = (stage: number) => (stage <= 6 ? 'garden' : stage <= 12 ? 'night' : 'stage') as 'garden' | 'night' | 'stage';
