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
  miniteen('choitcherry', 'CHOITCHERRY', 'S.Coups', 0xff4d6d, 0xffc2cc, 'leader', 'exercise', 6.5, 23, ['beach', 'plaza', 'wood'], ['cherry', 'weights', 'crucian'], 150, ['I counted everyone this morning. Then I counted again, just in case.', 'Hop to the pier and back with me. Loser carries the cherries.', 'If anything breaks, tell me first. If I broke it, tell nobody.']),
  miniteen('jjongtoram', 'JJONGTORAM', 'Jeonghan', 0xff8fc0, 0xffe08a, 'cheeky', 'games', 9, 24.5, ['plaza', 'cafe', 'beach'], ['arcade', 'peach', 'ladybird'], 235, ['Rock, paper, scissors. I already know what you will pick.', 'I did not cheat. I improved the rules.', 'Lying down is a hobby if you commit to it.']),
  miniteen('shuasumi', 'SHUASUMI', 'Joshua', 0x7fd8ff, 0xffd9b0, 'calm', 'music', 7, 22.5, ['river', 'cafe', 'garden'], ['guitar', 'cosmos', 'scallop'], 190, ['The river is in tune today. Listen.', 'I tidied the path outside your place. It was on my way. Mostly.', 'A warm bath fixes nearly everything. The rest needs two baths.']),
  miniteen('ocl', 'O.C.L', 'Jun', 0xb9a8ff, 0xff9fc4, 'dreamy', 'puzzles', 8.5, 24, ['plaza', 'wood', 'river'], ['bookshelf', 'mushroom', 'moth'], 210, ['There are three of us in here and we voted. You are nice.', 'I locked something so well that I forgot what it was.', 'The top one is hungry. The middle one is asleep. I am fine.']),
  miniteen('tamtam', 'TAMTAM', 'Hoshi', 0xffc93c, 0xff7a3c, 'lively', 'dance', 7.5, 23.5, ['plaza', 'beach', 'plaza'], ['speaker', 'tulip', 'tiger-beetle'], 260, ['Did you see that spin? Watch again. Watch closer.', 'I am a tiger. I would like that written down somewhere.', 'The plaza floor is perfect. Not too grippy. I have tested all of it.']),
  miniteen('foxdungee', 'FOXDUNGEE', 'Wonwoo', 0xa97bff, 0x7fe8ff, 'quiet', 'reading', 10, 26.5, ['home', 'wood', 'cafe'], ['bookshelf', 'firefly', 'lavender'], 125, ['One more chapter. I said that four chapters ago.', 'It is quieter after midnight. Come by if you are awake.', 'I found my glasses. They were on my face.']),
  miniteen('ppyopuli', 'PPYOPULI', 'Woozi', 0xfff0c8, 0xff6b5c, 'quiet', 'music', 10.5, 27, ['inside', 'cafe', 'plaza'], ['piano', 'rice', 'cricket'], 220, ['I have eight bars. They are good bars.', 'Rice first. Then we can talk about anything.', 'That gate squeaks in B flat. I might leave it.']),
  miniteen('doa', 'DOA', 'DK', 0xffb84d, 0xfff0a0, 'lively', 'music', 7, 23, ['plaza', 'garden', 'beach'], ['microphone', 'sunflower', 'butterfly'], 250, ['Good to see you! I said that to the tree as well, but I meant it more now.', 'I sang from the bridge and the fish came up to look.', 'Are you eating properly? I am asking as a friend and as a dog.']),
  miniteen('kimja', 'KIMJA', 'Mingyu', 0xe0a040, 0xfff0b0, 'leader', 'cooking', 7, 23.5, ['cafe', 'garden', 'home'], ['stove', 'potato', 'salmon'], 140, ['I fixed the shelf. Then I had to fix the wall.', 'Stay for food. I made enough for thirteen.', 'I am tall for a potato. People do mention it.']),
  miniteen('thepalee', 'THEPALEE', 'The8', 0x7be08a, 0xc8f7ff, 'calm', 'tea', 6, 22, ['river', 'garden', 'wood'], ['teaset', 'lavender', 'dragonfly'], 175, ['Sit. The tea needs three minutes and so do you.', 'I painted the pond. Then I sat in it. Both were good.', 'Slow is also a speed.']),
  miniteen('bboogyuli', 'BBOOGYULI', 'Seungkwan', 0xff8c2e, 0x8be05a, 'cheeky', 'garden', 7.5, 23.5, ['garden', 'plaza', 'cafe'], ['tangerine', 'potplant', 'ladybird'], 270, ['I have news. It is not my news, but I have it.', 'Those tangerines are from Jeju stock. Treat them with respect.', 'I am not dramatic. I am simply correct at a high volume.']),
  miniteen('nonver', 'NONVER', 'Vernon', 0x8fd0ff, 0xffffff, 'dreamy', 'fishing', 9.5, 25.5, ['beach', 'river', 'wood'], ['recordplayer', 'conch', 'koi'], 135, ['I have been looking at that cloud since ten. It has not blinked.', 'The fish and I have an understanding.', 'Do you ever think about how doors are just polite walls?']),
  miniteen('chandalee', 'CHANDALEE', 'Dino', 0xffcf5a, 0xd4886a, 'lively', 'dance', 6.5, 23, ['plaza', 'river', 'beach'], ['discoball', 'pumpkin', 'crab'], 245, ['I practised all morning. Ask me how many times. Forty.', 'The crown is casual. I have a formal one.', 'Being the youngest is hard work and I am excellent at it.']),
  miniteen('bongbongee', 'BONGBONGEE', 'SEVENTEEN', 0x86aef0, 0xffa9c6, 'lively', 'dance', 7, 24, ['shop', 'plaza', 'cafe'], ['lightstick', 'cosmos', 'starfish'], 290, ['Pom-poms up! You do not need a reason!', 'I cheered for a snail today. It got there in the end.', 'I glow a little at night. You get used to it.']),
];

export const byId = new Map(MINITEEN.map((character) => [character.id, character]));
export const STARTERS = ['tamtam', 'bboogyuli', 'foxdungee', 'shuasumi'];

const SPEECH: Record<Personality, Record<'morning' | 'day' | 'night' | 'wet' | 'close' | 'gift' | 'loved' | 'sad' | 'ask' | 'thanks', string[]>> = {
  leader: {
    morning: ['Morning. Everyone accounted for, so it is a good day.', 'You are up early. I approve.'],
    day: ['Need a hand with anything? I have two.', 'The island is looking good. That is partly you.'],
    night: ['Get home safe, all right?', 'I do one last lap before bed. Old habit.'],
    wet: ['Stay dry. I mean it.', 'Rain is good for the garden and bad for my hair.'],
    close: ['I tell the others to ask you when I am not around.', 'You make this place easier to look after.'],
    gift: ['You did not have to do that. Thank you.'],
    loved: ['This is exactly what I wanted. How did you know?'],
    sad: ['I will sort it out. I just need a minute.'],
    ask: ['I would normally do this myself, but could you help?'],
    thanks: ['Reliable. That is what I like about you.'],
  },
  calm: {
    morning: ['The light is lovely at this hour.', 'Good morning. Breathe in. There you go.'],
    day: ['No rush today.', 'I was hoping you would walk past.'],
    night: ['Listen to how quiet it is.', 'The stars came out. So did we.'],
    wet: ['I like the sound of rain on leaves.', 'The river will be happy with this.'],
    close: ['I feel calmer when you are around. That is saying something.', 'You are good company, even when we say nothing.'],
    gift: ['How thoughtful. I will take care of it.'],
    loved: ['Oh, this is beautiful. Truly.'],
    sad: ['I am a little out of tune today.'],
    ask: ['There is a small thing, if you have time.'],
    thanks: ['Thank you. That was kind and quick.'],
  },
  cheeky: {
    morning: ['Oh good, a witness. I was awake before noon.', 'You look like someone about to do me a favour.'],
    day: ['I saw what you did earlier. I am saying nothing. Yet.', 'I bet you ten gems you smile first.'],
    night: ['Everything is funnier after dark.', 'You are out late. Tell me why, with details.'],
    wet: ['I ordered sun. Who changed it?', 'If you jump in that puddle I will too.'],
    close: ['You are my favourite. Do not tell the other twelve.', 'I would lose on purpose for you. Once.'],
    gift: ['A gift? What did you break?'],
    loved: ['Stop. No. Give it here. I love it.'],
    sad: ['I am not sulking. This is my face.'],
    ask: ['I have a job for someone clever. You will do.'],
    thanks: ['See? I pick my friends well.'],
  },
  quiet: {
    morning: ['Mm. Morning.', 'It is early. You are brave.'],
    day: ['Oh. Hi. I was thinking.', 'You can stay. I do not mind.'],
    night: ['This is my best hour.', 'Still up? Me too.'],
    wet: ['Good weather for staying in.', 'Rain is a nice excuse.'],
    close: ['I saved you the good seat.', 'I do not talk this much with other people.'],
    gift: ['Thanks. I will use it.'],
    loved: ['...I really like this. Thank you.'],
    sad: ['I would rather not talk about it. You can sit here, though.'],
    ask: ['Could you help me with something? Only if you want.'],
    thanks: ['You were fast. Thank you.'],
  },
  lively: {
    morning: ['Good morning! I have been awake for hours!', 'Today is going to be a big one!'],
    day: ['There you are! I was about to come and find you!', 'Quick, tell me something good!'],
    night: ['I am not tired! Are you tired? I am not!', 'Night is just day with better lighting!'],
    wet: ['Rain! Puddles! Come on!', 'I am going to be so wet and so happy!'],
    close: ['You are the best part of this island and I will fight the island about it!', 'I told everyone we are best friends. Hope that is fine!'],
    gift: ['For me? For ME?'],
    loved: ['I am going to scream! This is perfect!'],
    sad: ['I have used up all my loud today.'],
    ask: ['You! Perfect! I need your help!'],
    thanks: ['You did it! I knew it! I told everyone!'],
  },
  dreamy: {
    morning: ['I had a dream about soup. Good morning.', 'Is it today already?'],
    day: ['I was going somewhere. This might be it.', 'That leaf looks like you. In a good way.'],
    night: ['The moon is doing its thing again.', 'I think the sea is asleep.'],
    wet: ['The sky is just sharing.', 'Every puddle is a small sky.'],
    close: ['I think we would be friends on any island.', 'You make sense to me. Not many things do.'],
    gift: ['Oh. I will put this near the window.'],
    loved: ['I have been thinking about one of these for weeks. Weird. Thank you.'],
    sad: ['My head is a bit cloudy today.'],
    ask: ['I need a thing, but I keep wandering off. Could you?'],
    thanks: ['You remembered. I had forgotten. Thank you.'],
  },
};

export type SpeechKind = keyof (typeof SPEECH)['leader'];
export const speech = (character: Miniteen, kind: SpeechKind) => SPEECH[character.personality][kind];

export interface Stop {
  spot: Spot;
  doing: 'sleep' | 'hobby' | 'stroll' | 'rest';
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
