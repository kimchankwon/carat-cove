type Wave = OscillatorType;
export type Comp = 'brass' | 'keys' | 'guitar' | 'pluck' | 'synth' | 'rock' | 'strings' | 'piano' | 'clav';

export interface Song {
  name: string; tempo: number; swing: number; level: number; roots: number[]; chords: number[][]; lead: Wave; comp: Comp; pad: number;
  bass: number[]; stab: number[]; kick: number[]; snare: number[]; hat: number[]; melody: (number | null)[][];
}

const KEYS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const CHORDS: Record<string, number[]> = {
  M: [0, 4, 7, 11], m: [0, 3, 7, 10], d: [0, 4, 7, 10], a: [0, 4, 7, 14], t: [0, 4, 7, 12], n: [0, 3, 7, 12], p: [0, 7, 12, 19], s: [0, 5, 7, 12], h: [0, 3, 6, 9],
};
const MAJOR = [0, 2, 4, 7, 9];
const MINOR = [0, 3, 5, 7, 10];

const LEVELS: Record<string, number> = {
  'Adore U': 1.02, 'Shining Diamond': 1.22, Mansae: 0.94, Rock: 0.99, 'Very Nice': 0.89, Healing: 1.0, 'Boom Boom': 1.05, Highlight: 1.15,
  'Don\'t Wanna Cry': 1.16, 'Swimming Fool': 0.9, Clap: 0.8, 'Change Up': 1.14, 'Oh My!': 1.11, Holiday: 0.98, Home: 1.22, 'Good to Me': 1.2,
  Fear: 1.24, Hit: 0.85, 'Left & Right': 1.05, 'My My': 1.01, 'Home;Run': 1.08, 'Hey Buddy': 0.94, 'Ready to Love': 0.95, Anyone: 0.98,
  'Rock with You': 0.72, Crush: 0.98, Hot: 0.99, 'Don Quixote': 1.32, Super: 0.79, Fire: 1.24, 'God of Music': 0.86, SOS: 1.23,
  Maestro: 0.88, Lalali: 0.92,
};

const steps = (pattern: string) => [...pattern].map((c) => (c === '.' ? 0 : c === 'x' ? 1 : 2));
const tune = (pattern: string) => pattern.split('|').map((bar) => [...bar].map((c) => (c === '.' ? null : Number(c))));
const apart = (a: number, b: number) => (((a - b) % 12) + 12) % 12;
const settle = (pitch: number, root: number, chord: number[]) => {
  const fits = (at: number) => chord.some((tone) => apart(at, root + tone) === 0);
  const rubs = chord.some((tone) => [1, 11].includes(apart(pitch, root + tone)));
  return fits(pitch) || !rubs ? pitch : [pitch - 1, pitch + 1, pitch - 2, pitch + 2].find(fits) ?? pitch;
};
const fold = (pitch: number) => (pitch > 52 ? pitch - 12 : pitch < 41 ? pitch + 12 : pitch);

function song(name: string, tempo: number, key: string, sound: [Comp, Wave, number, number?], progression: string, groove: { bass: string; stab: string; kick: string; snare: string; hat: string }, melody: string): Song {
  const minor = key.endsWith('m');
  const pitch = KEYS.indexOf(minor ? key.slice(0, -1) : key);
  const tonic = pitch < 7 ? 48 + pitch : 36 + pitch;
  const changes = progression.split(' ').map((change) => ({ offset: parseInt(change, 10), quality: change.slice(-1) }));
  const scale = minor ? MINOR : MAJOR;
  const roots = changes.map(({ offset }) => fold(tonic + offset));
  const chords = changes.map(({ quality }) => CHORDS[quality]);
  return {
    name, tempo, comp: sound[0], lead: sound[1], pad: sound[2], swing: sound[3] ?? 0, level: LEVELS[name] ?? 1, roots, chords,
    bass: steps(groove.bass), stab: steps(groove.stab), kick: steps(groove.kick), snare: steps(groove.snare), hat: steps(groove.hat), melody: tune(melody).map((bar, i) => bar.map((degree) => (degree === null ? null : settle(tonic + 24 + scale[degree % 5] + (degree > 4 ? 12 : 0), roots[i], chords[i])))),
  };
}

const REST = '................';
const FOUR = 'x...x...x...x...';
const BACK = '....x.......x...';
const HALF = '........x.......';

export const TITLE = song('Title', 92, 'F', ['keys', 'sine', 1.4], '0M 9m 5M 7a', { bass: 'x.....x.O.......', stab: REST, kick: REST, snare: REST, hat: REST }, '4..3..2...4.....|5..4..2.3...0...|2..3..4...7.....|5...4...3...2...');

export const SIDES: [Song, Song][] = [
  [
    song('Adore U', 102, 'G', ['guitar', 'triangle', 0.7, 0.14], '0M 4m 9m 5M', { bass: 'x..x..O.x.x..O.x', stab: '..x...x...x..x..', kick: 'x..x....x.x.....', snare: BACK, hat: 'x.xOx.xOx.xOx.xO' }, '4.3.4..2.3..0...|2.23..4..5.4.2..|4.3.4..7.5..4...|3.32..0..2...0..'),
    song('Shining Diamond', 108, 'F#', ['synth', 'square', 0.9], '9m 5M 0a 7t', { bass: 'x.....x.x.....O.', stab: 'x..x..x.........', kick: 'x.....x...x.....', snare: BACK, hat: 'x.x.x.xxx.x.x.xO' }, '4...4.3.2.......|3...3.2.0...2...|4...4.5.7.......|5.4.3.2.3.......'),
  ],
  [
    song('Mansae', 112, 'G', ['guitar', 'square', 0.5], '0t 5t 9m 7d', { bass: 'x.x.x.xOx.x.x.xO', stab: 'x...x..x..x.x...', kick: 'x.....x.x.....x.', snare: BACK, hat: 'x.x.x.x.x.x.x.O.' }, '0.2.4...4.2.4...|5.4.2...2.3.4...|0.2.4...7.5.4...|3.3.2.2.3.......'),
    song('Rock', 97, 'Ab', ['rock', 'sawtooth', 0.3, 0.1], '0p 3p 5p 0p', { bass: 'x..xx...x..xx.O.', stab: 'x..xx.....x.x...', kick: 'x..x....x.xx....', snare: BACK, hat: 'x.x.x.x.x.x.x.xO' }, '0...2.0...4.2...|0...2.3.2.0.....|4...5.4...3.2...|0.0.2...0.......'),
  ],
  [
    song('Very Nice', 122, 'F#', ['brass', 'square', 0.3], '0t 9m 5t 7d', { bass: 'x.xOx.x.x.xOx.O.', stab: 'x..x..x.....x.x.', kick: FOUR, snare: 'x...x...x...x.x.', hat: 'x.Ox..Oxx.Ox..Ox' }, '2.2.3.2.0...3...|4.4.5.4.2.......|2.2.3.4.7...5...|4.3.2.0.2.......'),
    song('Healing', 117, 'D', ['pluck', 'triangle', 1.1, 0.06], '5M 7t 4m 9m', { bass: 'x..x..x.x..x..x.', stab: '..x..x....x..x..', kick: FOUR, snare: BACK, hat: '..x...x...x...x.' }, '7..5..4..5......|4..3..2..4......|2..3..4..5..4...|3.....2.........'),
  ],
  [
    song('Boom Boom', 108, 'Ab', ['brass', 'sawtooth', 0.3], '9m 9m 5t 4d', { bass: 'x..x..x.O..x..x.', stab: 'x.....x.........', kick: 'x..x..x....x..x.', snare: BACK, hat: 'xxxxx.xxxxxxxOxO' }, '4..4..5.4...2...|0..2..3...2.....|4..4..5.7...5...|4.4...3.3.......'),
    song('Highlight', 145, 'Am', ['synth', 'sawtooth', 1], '0m 8M 3M 10t', { bass: 'x.x.x.x.x.x.x.x.', stab: '..x...x...x...x.', kick: 'x.........x.....', snare: HALF, hat: 'x.x.x.xxx.x.xxxx' }, '4.......5...4...|3.......2...0...|2.......4...7...|5...4...3.......'),
  ],
  [
    song('Don\'t Wanna Cry', 100, 'F', ['pluck', 'sine', 1.7], '5M 7t 9m 0a', { bass: 'x.....x...x.....', stab: '..x..x..x..x..x.', kick: 'x.....x...x.....', snare: '....x.......x..x', hat: '..x...x...x...x.' }, '5..4....2..4....|3..2....0.......|5..4....7..5....|4.....3.2.......'),
    song('Swimming Fool', 124, 'D', ['guitar', 'triangle', 1], '0a 5M 9m 7s', { bass: 'x..x..x.x..xO.x.', stab: 'x.x..x..x.x..x..', kick: FOUR, snare: BACK, hat: 'x.O.x.O.x.O.x.O.' }, '2.4.5...4...2...|3.4.3...0.......|2.4.5...7...5...|4.3.2...3.......'),
  ],
  [
    song('Clap', 100, 'Ab', ['rock', 'square', 0.3], '0d 3t 5t 0d', { bass: 'x.x.x.O.x.x.x.OO', stab: 'x..x..x...x.x...', kick: 'x.x...x.x.x...x.', snare: 'x...x...x...xxx.', hat: 'x.x.x.x.x.x.x.x.' }, '4.4.5.4.2...0...|3.3.2.3.0.......|4.4.5.4.7...5...|4...2...0.......'),
    song('Change Up', 146, 'F#m', ['synth', 'square', 0.2], '0m 0m 5m 7d', { bass: 'x.....x...O.x...', stab: 'x.......x..x....', kick: 'x.....x...x.....', snare: HALF, hat: 'x.x.xxx.x.x.xxxx' }, '0...0.3.0.......|4...3.2.0.......|0...0.3.4...5...|4.3.2.3.0.......'),
  ],
  [
    song('Oh My!', 92, 'Ab', ['pluck', 'triangle', 1, 0.1], '5M 4m 9m 0a', { bass: 'x..x..x.x..x..O.', stab: '..x..x....x..x..', kick: 'x..x....x..x....', snare: BACK, hat: '..x...x...x...xO' }, '4.5.4..2..4.2...|3.4.3..0..2.....|4.5.4..7..5.4...|2.3.2.....0.....'),
    song('Holiday', 115, 'C', ['clav', 'triangle', 0.8, 0.08], '0M 9m 2m 7d', { bass: 'x.xOx..Ox.xOx..O', stab: '..x..x.x..x..x..', kick: FOUR, snare: BACK, hat: '..O...O...O...O.' }, '2.3.4.4...5.4...|2...3.2.0.......|2.3.4.4...7.5...|4.4.3.2.3.......'),
  ],
  [
    song('Home', 88, 'A', ['keys', 'sine', 1.8], '5M 7t 4m 9m', { bass: 'x.......x.....x.', stab: 'x.....x...x.....', kick: 'x......x..x.....', snare: BACK, hat: 'x.x.x.xOx.x.x.xO' }, '2...4...3..2....|4...5...4.3.2...|2...4...7..5....|4...3...2.......'),
    song('Good to Me', 140, 'Bm', ['synth', 'sawtooth', 0.5], '0m 8M 10t 7m', { bass: 'x.....x.....x...', stab: 'x.....x.....x...', kick: 'x.....x...x.....', snare: HALF, hat: 'x.x.x.x.x.xxx.xx' }, '4...4.5...4.....|3...3.4...2.....|4...4.5...7.....|5...4.3...0.....'),
  ],
  [
    song('Fear', 146, 'Gm', ['strings', 'triangle', 1.2], '0m 8M 5m 7d', { bass: 'x.......x.....O.', stab: 'x.....x.....x...', kick: 'x.........x.....', snare: HALF, hat: 'x...x...x.x.x.xx' }, '4.......3...2...|0.......2.......|4.......5...4...|3...2...0.......'),
    song('Hit', 130, 'Am', ['synth', 'sawtooth', 0.2], '0n 0n 1t 0n', { bass: 'xxx.xxx.xxx.xOxO', stab: 'x..x..x..x..x.x.', kick: FOUR, snare: '....x.......x.xx', hat: '..O...O...O...O.' }, '0.0.0.3.0.0.2...|0.0.0.3.4.3.2...|0.0.0.3.0.0.5...|4.4.3.3.2.2.0...'),
  ],
  [
    song('Left & Right', 150, 'F#m', ['piano', 'square', 0.3], '0m 5m 8M 7d', { bass: 'x.....x.O...x...', stab: 'x...x.....x.x...', kick: 'x.....x...x.....', snare: HALF, hat: 'x.x.x.x.x.x.x.xO' }, '4.4...2...4.4...|2...3.2.0.......|4.4...5...4.4...|3...2.3.0.......'),
    song('My My', 100, 'C', ['keys', 'triangle', 1.1, 0.16], '0a 5M 2m 7s', { bass: 'x..x..O.x..x..O.', stab: '..x...x...x...x.', kick: 'x..x....x..x....', snare: BACK, hat: 'x.xOx.xOx.xOx.xO' }, '4..5..4.2...3...|4..3..2.0.......|4..5..7.5...4...|3..2..3.2.......'),
  ],
  [
    song('Home;Run', 192, 'D', ['brass', 'triangle', 0.3, 0.24], '0t 9d 2m 7d', { bass: 'x...O...x...O...', stab: '..x...x...x..x..', kick: 'x.......x.......', snare: BACK, hat: 'x..Ox..Ox..Ox..O' }, '0.2.4.5.4...2...|3...2...0...2...|4.5.7.5.4...3...|2...3...0.......'),
    song('Hey Buddy', 116, 'Em', ['clav', 'square', 0.4], '0m 5d 0m 10t', { bass: 'x..xO.x..xO.x.Ox', stab: '..xx..x...xx..x.', kick: FOUR, snare: BACK, hat: 'x.Ox..Oxx.Ox..Ox' }, '0..3..4...3.0...|2.3.2.0.........|0..3..4...5.4...|3.3.2...0.......'),
  ],
  [
    song('Ready to Love', 130, 'Am', ['synth', 'square', 1], '8M 10t 0m 3a', { bass: 'x.x.x.x.x.x.x.x.', stab: 'x..x..x...x..x..', kick: FOUR, snare: BACK, hat: '..x...x...x...x.' }, '4...3.4.5.......|4...3.2.0.......|4...3.4.7.......|5...4.3.4.......'),
    song('Anyone', 110, 'Dbm', ['rock', 'sawtooth', 0.6], '0n 8t 3t 10t', { bass: 'x.x.x.xxx.x.x.xx', stab: 'x.....x.x.......', kick: 'x..x..x...x.....', snare: BACK, hat: 'x.x.x.x.x.x.x.xO' }, '3...4...3.2.....|0...2...3.......|5...4...3.2.....|3...2...0.......'),
  ],
  [
    song('Rock with You', 164, 'B', ['rock', 'sawtooth', 0.8], '5p 7p 9p 0p', { bass: 'xxxxxxxxxxxxxxxx', stab: 'x.x.x.x.x.x.x.x.', kick: 'x.....x.x.....x.', snare: BACK, hat: 'x.x.x.x.x.x.x.x.' }, '4...5...4.3.2...|3...4...2.......|4...5...7.5.4...|3...2...3.......'),
    song('Crush', 110, 'C', ['clav', 'triangle', 0.7, 0.08], '5M 4m 2m 0M', { bass: 'x..x.O..x..x.O.x', stab: 'x..x..x..x..x...', kick: 'x..x..x...x.....', snare: BACK, hat: 'xxxxxxxxxxxxxxxO' }, '4.4.3.4.....2...|3.3.2.3.....0...|4.4.3.4.....7...|5.4.3.2.........'),
  ],
  [
    song('Hot', 112, 'Fm', ['guitar', 'sawtooth', 0.3], '0n 0n 3t 10t', { bass: 'x..x....x..x.OO.', stab: 'x.........x.....', kick: 'x..x..x.x..x....', snare: '....x.......x.x.', hat: 'x.xxx.xxx.xxx.xx' }, '0..0..0.3.2.0...|4..3..2.........|0..0..0.3.4.5...|4..3..0.........'),
    song('Don Quixote', 154, 'Dbm', ['strings', 'triangle', 0.8], '0m 10t 8M 7d', { bass: 'x.....x.x.......', stab: '......x.......x.', kick: 'x.....x.........', snare: HALF, hat: 'x.x.x.x.x.x.x.xx' }, '4...5...7...5...|4...3...2.......|3...4...5...4...|3...2...0.......'),
  ],
  [
    song('Super', 137, 'Fm', ['brass', 'square', 0.2], '0n 0n 1t 0n', { bass: 'x..x..x..x..x.O.', stab: 'x.....x.....x.x.', kick: 'x..x..x..x..x.x.', snare: '....x..x....x..x', hat: 'xxxxxxxxxxxxxxxx' }, '0.0.3.0.4.3.2.0.|0.0.3.0.2.......|0.0.3.0.4.5.4.3.|2.2.3.2.0.......'),
    song('Fire', 120, 'Dbm', ['synth', 'sawtooth', 0.2], '0n 0n 3t 1t', { bass: 'x.....xxO.....x.', stab: 'x...............', kick: 'x.....x..x......', snare: '....x.......x...', hat: 'x.x.xxxxx.x.x.xx' }, '0.....3.2.......|0.....3.4.......|0.....3.2.....4.|3.2.0...........'),
  ],
  [
    song('God of Music', 120, 'D', ['brass', 'triangle', 0.7, 0.1], '5M 4m 2m 0M', { bass: 'x.xOx.xOx.xOx.xO', stab: 'x..x..x...x...x.', kick: FOUR, snare: BACK, hat: 'x.Oxx.Oxx.Oxx.Ox' }, '4.5.4.2.4...5...|4.2.3.4.2.......|4.5.4.2.7...5...|4.3.2.3.0.......'),
    song('SOS', 152, 'Bm', ['synth', 'square', 1.1], '8M 3a 10t 0m', { bass: 'x.....x.....x...', stab: 'x..x..x..x..x.x.', kick: 'x.........x.....', snare: HALF, hat: 'x.x.x.x.x.x.xxxx' }, '4..4..5..4..2...|3..3..4..3......|4..4..5..7..5...|4..3..2..3......'),
  ],
  [
    song('Maestro', 152, 'Em', ['strings', 'sawtooth', 0.8], '0n 8t 5n 7d', { bass: 'x.....x.O.....O.', stab: 'x..x..x.x..x..x.', kick: 'x.....x...x...x.', snare: '........x.....xx', hat: 'x.x.x.x.x.x.x.x.' }, '0.3.4...5.4.3...|4.3.2.3.0.......|0.3.4...7.5.4...|5.4.3.2.0.......'),
    song('Lalali', 120, 'Dbm', ['brass', 'square', 0.1], '0n 0n 0n 1t', { bass: 'x..x..O.x..x..O.', stab: 'x.......x.x.....', kick: 'x..x..x.x..x....', snare: BACK, hat: 'x.xxx.xxx.xxx.xx' }, '3.3.0...3.3.0...|2.2.3.2.0.......|3.3.0...4.4.3...|2.3.2.0.........'),
  ],
];
