import { VOICES, type SpeechKind } from './voices.ts';

export type { SpeechKind };
export type Personality = 'leader' | 'calm' | 'cheeky' | 'quiet' | 'lively' | 'dreamy';
export type Hobby = 'exercise' | 'games' | 'music' | 'dance' | 'reading' | 'cooking' | 'garden' | 'tea' | 'fishing' | 'puzzles';
export type Spot = 'home' | 'inside' | 'plaza' | 'beach' | 'wood' | 'river' | 'garden' | 'shop' | 'cafe';

export interface Miniteen {
  id: string;
  name: string;
  member: string;
  color: number;
  accent: number;
  personality: Personality;
  hobby: Hobby;
  wakes: number;
  sleeps: number;
  spots: [Spot, Spot, Spot];
  loves: string[];
  voice: number;
  lines: string[];
}

const miniteen = (id: string, name: string, member: string, color: number, accent: number, personality: Personality, hobby: Hobby, wakes: number, sleeps: number, spots: [Spot, Spot, Spot], loves: string[], voice: number, lines: string[]): Miniteen => ({
  id, name, member, color, accent, personality, hobby, wakes, sleeps, spots, loves, voice, lines,
});

export const MINITEEN: Miniteen[] = [
  miniteen('choitcherry', 'CHOITCHERRY', 'S.Coups', 0xff4d6d, 0xffc2cc, 'leader', 'exercise', 6.5, 23, ['beach', 'plaza', 'wood'], ['cherry', 'weights', 'crucian'], 150, ['I counted everyone this morning. Then I counted again, just in case.', 'Race you to the shore and back with me. Loser carries the cherries.', 'If anything breaks, tell me first. If I broke it, tell nobody.']),
  miniteen('jjongtoram', 'JJONGTORAM', 'Jeonghan', 0xff8fc0, 0xffe08a, 'cheeky', 'games', 9, 24.5, ['plaza', 'cafe', 'beach'], ['arcade', 'peach', 'ladybird'], 235, ["Rock, paper, scissors. I already know what you'll pick.", "I didn't cheat. I improved the rules.", 'Lying down is a hobby if you commit to it.']),
  miniteen('shuasumi', 'SHUASUMI', 'Joshua', 0x7fd8ff, 0xffd9b0, 'calm', 'music', 7, 22.5, ['river', 'cafe', 'garden'], ['guitar', 'cosmos', 'scallop'], 190, ['The river is in tune today. Listen.', 'I tidied the path outside your place. It was on my way. Mostly.', 'A warm bath fixes nearly everything. The rest needs two baths.']),
  miniteen('ocl', 'O.C.L', 'Jun', 0xb9a8ff, 0xff9fc4, 'dreamy', 'puzzles', 8.5, 24, ['plaza', 'wood', 'river'], ['bookshelf', 'mushroom', 'moth'], 210, ["There are three of us in here and we voted. You're nice.", 'I locked something so well that I forgot what it was.', "The top one is hungry. The middle one is asleep. I'm fine."]),
  miniteen('tamtam', 'TAMTAM', 'Hoshi', 0xffc93c, 0xff7a3c, 'lively', 'dance', 7.5, 23.5, ['plaza', 'beach', 'plaza'], ['speaker', 'tulip', 'tiger-beetle'], 260, ['Did you see that spin? Watch again. Watch closer.', "I'm a tiger. I'd like that written down somewhere.", "The plaza floor is perfect. Not too grippy. I've tested all of it."]),
  miniteen('foxdungee', 'FOXDUNGEE', 'Wonwoo', 0xa97bff, 0x7fe8ff, 'quiet', 'reading', 10, 26.5, ['home', 'wood', 'cafe'], ['bookshelf', 'firefly', 'lavender'], 125, ['One more chapter. I said that four chapters ago.', "It's quieter after midnight. Come by if you're awake.", 'I found my glasses. They were on my face.']),
  miniteen('ppyopuli', 'PPYOPULI', 'Woozi', 0xfff0c8, 0xff6b5c, 'quiet', 'music', 10.5, 27, ['inside', 'cafe', 'plaza'], ['piano', 'rice', 'cricket'], 220, ["I've got eight bars. They're good bars.", 'Rice first. Then we can talk about anything.', 'That gate squeaks in B flat. I might leave it.']),
  miniteen('doa', 'DOA', 'DK', 0xffb84d, 0xfff0a0, 'lively', 'music', 7, 23, ['plaza', 'garden', 'beach'], ['microphone', 'sunflower', 'butterfly'], 250, ['Good to see you! I said that to the tree as well, but I meant it more now.', 'I sang from the bridge and the fish came up to look.', "Are you eating properly? I'm asking as a friend and as a dog."]),
  miniteen('kimja', 'KIMJA', 'Mingyu', 0xe0a040, 0xfff0b0, 'leader', 'cooking', 7, 23.5, ['cafe', 'garden', 'home'], ['stove', 'potato', 'salmon'], 140, ['I fixed the shelf. Then I had to fix the wall.', 'Stay for food. I made enough for thirteen.', "I'm tall for a potato. People do mention it."]),
  miniteen('thepalee', 'THEPALEE', 'The8', 0x7be08a, 0xc8f7ff, 'calm', 'tea', 6, 22, ['river', 'garden', 'wood'], ['teaset', 'lavender', 'dragonfly'], 175, ['Sit. The tea needs three minutes and so do you.', 'I painted the pond. Then I sat in it. Both were good.', 'Slow is also a speed.']),
  miniteen('bboogyuli', 'BBOOGYULI', 'Seungkwan', 0xff8c2e, 0x8be05a, 'cheeky', 'garden', 7.5, 23.5, ['garden', 'plaza', 'cafe'], ['tangerine', 'potplant', 'ladybird'], 270, ["I've got news. It isn't my news, but I've got it.", 'Those tangerines are from Jeju stock. Treat them with respect.', "I'm not dramatic. I'm simply correct at a high volume."]),
  miniteen('nonver', 'NONVER', 'Vernon', 0x8fd0ff, 0xffffff, 'dreamy', 'fishing', 9.5, 25.5, ['beach', 'river', 'wood'], ['recordplayer', 'conch', 'koi'], 135, ["I've been looking at that cloud since ten. It hasn't blinked.", "The fish and I have an understanding.", 'Do you ever think about how doors are just polite walls?']),
  miniteen('chandalee', 'CHANDALEE', 'Dino', 0xffcf5a, 0xd4886a, 'lively', 'dance', 6.5, 23, ['plaza', 'river', 'beach'], ['discoball', 'pumpkin', 'crab'], 245, ['I practised all morning. Ask me how many times. Forty.', "The crown is casual. I've got a formal one.", "Being the youngest is hard work and I'm excellent at it."]),
  miniteen('bongbongee', 'BONGBONGEE', 'SEVENTEEN', 0x86aef0, 0xffa9c6, 'lively', 'dance', 7, 24, ['shop', 'plaza', 'cafe'], ['lightstick', 'cosmos', 'starfish'], 290, ["Pom-poms up! You don't need a reason!", 'I cheered for a snail today. It got there in the end.', 'I glow a little at night. You get used to it.']),
];

export const byId = new Map(MINITEEN.map((character) => [character.id, character]));
export const STARTERS = ['tamtam', 'bboogyuli', 'foxdungee', 'shuasumi'];

export const speech = (character: Miniteen, kind: SpeechKind) => VOICES[character.id][kind];

export interface Stop {
  spot: Spot;
  doing: 'sleep' | 'hobby' | 'stroll' | 'rest' | 'party';
}

export function routineAt(character: Miniteen, hour: number): Stop {
  const awake = (hour - character.wakes + 24) % 24;
  const length = character.sleeps - character.wakes;
  if (awake >= length) return { spot: 'inside', doing: 'sleep' };
  if (awake < 1) return { spot: 'home', doing: 'rest' };
  const [first, second, third] = character.spots;
  const part = (awake - 1) / (length - 1);
  if (part < 0.22) return { spot: first, doing: 'hobby' };
  if (part < 0.36) return { spot: 'plaza', doing: 'stroll' };
  if (part < 0.58) return { spot: second, doing: 'hobby' };
  if (part < 0.66) return { spot: 'shop', doing: 'stroll' };
  if (part < 0.88) return { spot: third, doing: 'hobby' };
  return { spot: 'home', doing: 'rest' };
}
