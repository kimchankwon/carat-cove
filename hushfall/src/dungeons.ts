import * as THREE from 'three';
import type { MonsterId } from './monsterTypes';
import { forms, Sculpt } from './sculpt';

export const DUNGEON_IDS = ['manor', 'mine', 'rink', 'camp', 'circuit', 'greenhouse', 'bunker', 'escape', 'market', 'encore', 'units', 'mafia', 'insomnia', 'sync', 'debate'] as const;
export type DungeonId = (typeof DUNGEON_IDS)[number];
export type GateId = DungeonId | 'boss';

export interface Dungeon {
  name: string; rule: string; prize: string; color: number; remix?: string;
  base: number; tile: number; accent: number; edge: number; sky: number; haze: number; cloud: number; blush: number;
  gloom: number; room: [number, number]; from: number; rocks: number; crowd: number; elite: boolean;
  crew: Partial<Record<MonsterId, number>>;
}

type Look = [number, number, number, number, number, number, number, number];
const dungeon = (name: string, rule: string, prize: string, color: number, look: Look, room: [number, number], extra: Partial<Dungeon> = {}): Dungeon => ({
  name, rule, prize, color, base: look[0], tile: look[1], accent: look[2], edge: look[3], sky: look[4], haze: look[5], cloud: look[6], blush: look[7],
  room, gloom: 0, from: 2, rocks: 3, crowd: 1, elite: false, crew: {}, ...extra,
});

export const DUNGEONS: Record<DungeonId, Dungeon> = {
  manor: dungeon('The Tag: Lights Out', 'Pitch black in here. Grab a gold key to turn the lights on.', 'A rare card', 0xb48cff,
    [0x4a3a6c, 0x6f4f94, 0xd8a24c, 0xb48cff, 0x1c1638, 0x2c2450, 0x54467c, 0x3a2e60], [12.5, 8.5], { gloom: 1, rocks: 4, elite: true, crew: { hushling: 2.4, lantern: 1.6, moth: 0.2 }, remix: 'Lights out, and a second big monster is hiding.' }),
  mine: dungeon('17 Carat Mine', 'Smash the crystals. Stay off the rails when the cart comes.', 'A pile of crystals', 0x6fd8ff,
    [0x7a5c6c, 0x9c7a84, 0x7fdcff, 0xc89a6a, 0x3a2c44, 0x5c4660, 0x8a7084, 0x64506a], [14.5, 9], { gloom: 0.22, rocks: 2, crew: { muffler: 2, feedback: 1.5 }, remix: 'The cart comes back the other way. Smash crystals between runs.' }),
  rink: dungeon('Frozen Rink', 'Everyone slides. Knock monsters into the walls.', 'Four cards to pick from', 0x8fe4ff,
    [0x5c9cd8, 0x9cd0f0, 0x2f62b8, 0xf2fbff, 0x4a80cc, 0xa8d4f4, 0xffffff, 0xb8d4f4], [14.5, 9.5], { rocks: 3, crew: { hushling: 1.8, echo: 1.6, static: 1.3 }, remix: 'Everyone slides, and the arrows fling you across the ice.' }),
  camp: dungeon('TTT Camp', 'Stand by the fire to heal. Clear monsters to feed it.', 'Heal a quarter of your health', 0xffa050,
    [0x3f6a54, 0x5c8a5e, 0xffb45c, 0xc8925c, 0x223a5c, 0x34566c, 0x5c8088, 0x40647c], [13, 9], { gloom: 0.5, rocks: 3, crew: { moth: 2.6, hushling: 1.4 }, remix: 'Rain keeps dousing the fire. Clear monsters to save it.' }),
  circuit: dungeon('EGO Lab', 'Step off glowing floor panels before they shock everyone.', 'A full ultimate', 0xffe14d,
    [0x1f4e54, 0x32726f, 0xffe14d, 0xf2c53c, 0x173c48, 0x34666c, 0x70a8a4, 0x4c8084], [13.5, 9], { rocks: 2, crew: { static: 2.6, feedback: 1.6 }, remix: 'The shock rolls across the room, one row at a time.' }),
  greenhouse: dungeon('Greenhouse Bets', 'Pop two seed pods within two seconds to win the bet.', '+10 maximum health', 0x7ce87c,
    [0x5a9a5c, 0x9ccc78, 0xff9fc8, 0xf4ffe0, 0x5fb48c, 0xbce8c0, 0xf4fff0, 0xb4e0b4], [13.5, 9.5], { rocks: 3, crowd: 1.3, crew: { moth: 1.8, echo: 1.6 }, remix: 'One seed pod sets off the next. Start a chain.' }),
  bunker: dungeon('Soundcheck', 'Speakers knock everyone back. Hit one to blast the monsters instead.', '+5% damage for this run', 0xff7a9c,
    [0x553650, 0x7a5074, 0xf7a8b4, 0x92a8f0, 0x3a2040, 0x64406a, 0xb084ac, 0x8a6088], [13, 9.5], { rocks: 0, from: 3, crew: { muffler: 2.4, static: 1.6 }, remix: 'Hit one speaker and another one answers.' }),
  escape: dungeon('The Escape Room', 'Clear the room before the clock runs out.', 'Two cards if you make it', 0xff5a5a,
    [0x8c4a48, 0xe8c890, 0xf3bd4a, 0xf0c868, 0x4a2c3c, 0x7c4c50, 0xc08c80, 0x945c60], [11.5, 8.5], { rocks: 3, from: 3, crew: { hushling: 1.6, feedback: 1.6, muffler: 0.5 }, remix: 'A short clock. Every monster you clear adds a second.' }),
  market: dungeon('Carat Zone', 'No monsters. Spend your crystals.', 'Cards and healing for sale', 0xffb45a,
    [0x8c5c70, 0xc88c84, 0xffc860, 0xffb45a, 0x3c2c5c, 0x6c4c74, 0xb07c98, 0x845c84], [11.5, 7.5], { gloom: 0.25, rocks: 4 }),
  encore: dungeon('Endless Encore', 'Stand on the star for an encore, or leave while you can.', 'One more card per encore', 0xffd447,
    [0x5e3488, 0x8a4aa8, 0xffd447, 0xff9fbc, 0x4c2c80, 0x8a5cb4, 0xffe0f0, 0xe0a0cc], [14, 9.5], { rocks: 2, crowd: 0.8, from: 4, crew: { echo: 1.8, moth: 1.6, feedback: 1.4 } }),
  units: dungeon('Unit Reverse', 'Fight in the lit circle to borrow that unit\'s strength.', 'One of your cards gets stronger', 0x8fb4ff,
    [0x6f88c4, 0x9ab2e4, 0xf7cac9, 0x91a8d0, 0x5e90d8, 0xa8ccf4, 0xffffff, 0xe4c4dc], [14, 9.5], { rocks: 0, from: 3, crew: { muffler: 1.6, static: 1.6, echo: 1.5 }, remix: 'The lit circle moves twice as often. Keep up.' }),
  mafia: dungeon('Don\'t Lie', 'One monster keeps flashing gold. Clear it and the rest give up.', 'Double crystals for two rooms', 0x5cd8a4,
    [0x26463e, 0x3a6a5c, 0xf2c14e, 0xe8b04c, 0x1c2b38, 0x34545c, 0x7494a0, 0x4c6878], [13, 9], { gloom: 0.4, rocks: 4, from: 3, crew: { lantern: 1.8, hushling: 1.8, feedback: 1.4 }, remix: 'Two monsters are in on it. Find both.' }),
  insomnia: dungeon('Insomnia-Zero', 'Attack in short bursts. While you stay calm, monsters doze and you hit harder.', 'Block the first hit of every stage', 0x8fc8ff,
    [0x343c6c, 0x505c94, 0x8fd0ff, 0xf7cac9, 0x20244c, 0x404884, 0xa0ace0, 0x7470b4], [12.5, 8.5], { gloom: 0.3, rocks: 3, from: 3, crew: { hushling: 2, lantern: 1.6, moth: 1.4 } }),
  sync: dungeon('Concert Sync', 'Hit all six light sticks to light them. Monsters put them out.', 'Ultimate fills 15% faster', 0xffa8c4,
    [0x2a3458, 0x42527e, 0xf7cac9, 0x91a8f0, 0x2e4680, 0x6480c0, 0xf2e6f2, 0xc8b0d4], [14.5, 9.5], { gloom: 0.3, rocks: 0, crew: { static: 1.8, feedback: 1.8, lantern: 1.3 } }),
  debate: dungeon('Debate Night', 'Stand on a side to pass its rule. The other side gets the gavel.', '8% faster on your feet', 0xffa04c,
    [0x6a4438, 0x94685a, 0xffb74d, 0xf0c890, 0x3d3354, 0x6c5478, 0xd8c0d0, 0xa884a0], [13.5, 9], { rocks: 0, crew: { muffler: 1.6, echo: 1.6, static: 1.5 } }),
};
export const FIGHTING = DUNGEON_IDS.filter((id) => id !== 'market');
export const gateColor = (gate: GateId) => (gate === 'boss' ? 0xff3b6b : DUNGEONS[gate].color);

type Draw = (s: Sculpt) => void;
type Spot = [number, number, number];
const TURN = Math.PI * 2;
const box = (s: Sculpt, color: number, at: Spot, scale: Spot, turn: Spot = [0, 0, 0], topColor = color, glow = 0) => s.add(forms.cube, { color, topColor, at, scale, turn, glow });
const ball = (s: Sculpt, color: number, at: Spot, scale: number | Spot, topColor = color, glow = 0) => s.add(forms.ball, { color, topColor, at, scale, glow });
const pole = (s: Sculpt, color: number, at: Spot, radius: number, tall: number, turn: Spot = [0, 0, 0], topColor = color, glow = 0) => s.add(forms.tube, { color, topColor, at, scale: [radius, tall, radius], turn, glow });
const cone = (s: Sculpt, color: number, at: Spot, radius: number, tall: number, topColor = color, turn: Spot = [0, 0, 0], glow = 0) => s.add(forms.cone, { color, topColor, at, scale: [radius, tall, radius], turn, glow });
const crystal = (s: Sculpt, color: number, at: Spot, size: number, turn: Spot = [0, 0, 0]) => s.add(forms.crystal, { color, topColor: 0xffffff, at, scale: size, turn, glow: 0.45 });
const speaker = (s: Sculpt, at: Spot, size: number, color = 0xff6f94) => {
  const [x, y, z] = at;
  box(s, 0x2c2440, [x, y, z], [size, size * 1.12, size * 0.8], [0, 0, 0], 0x54446c);
  s.add(forms.tube, { color, at: [x, y - size * 0.12, z + size * 0.41], scale: [size * 0.36, 0.05, size * 0.36], turn: [Math.PI / 2, 0, 0], glow: 0.35 });
  s.add(forms.tube, { color: 0x1c1630, at: [x, y - size * 0.12, z + size * 0.44], scale: [size * 0.27, 0.05, size * 0.27], turn: [Math.PI / 2, 0, 0] });
  s.add(forms.tube, { color: 0xffc4d4, at: [x, y - size * 0.12, z + size * 0.47], scale: [size * 0.1, 0.05, size * 0.1], turn: [Math.PI / 2, 0, 0], glow: 0.5 });
  s.add(forms.tube, { color: 0x1c1630, at: [x, y + size * 0.36, z + size * 0.41], scale: [size * 0.13, 0.05, size * 0.13], turn: [Math.PI / 2, 0, 0] });
};
const blossom = (s: Sculpt, at: Spot, size: number, color: number) => {
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; ball(s, color, [at[0] + Math.cos(a) * size * 0.6, at[1] + Math.sin(a) * size * 0.6, at[2]], [size * 0.42, size * 0.42, size * 0.18], 0xffffff); }
  ball(s, 0xffd45c, [at[0], at[1], at[2] + size * 0.1], size * 0.34, 0xfff0b0, 0.4);
};
const pine = (s: Sculpt, x: number, z: number, size: number) => {
  pole(s, 0x6a4430, [x, size * 0.35, z], size * 0.14, size * 0.7);
  for (let i = 0; i < 3; i++) cone(s, 0x24564c, [x, size * (0.95 + i * 0.62), z], size * (0.86 - i * 0.2), size * 1.05, 0x5c9c78);
};
const lampion = (s: Sculpt, at: Spot, size: number, color: number) => {
  ball(s, color, at, [size, size * 0.86, size], 0xffe8a8, 0.85);
  for (const side of [-1, 1]) pole(s, 0x4a2c3c, [at[0], at[1] + side * size * 0.82, at[2]], size * 0.36, size * 0.16);
};
const dial = (s: Sculpt, at: Spot, size: number) => {
  s.add(forms.tube, { color: 0xc89038, topColor: 0xffe08a, at, scale: [size, 0.24, size], turn: [Math.PI / 2, 0, 0] });
  s.add(forms.tube, { color: 0xfffaf0, at: [at[0], at[1], at[2] + 0.06], scale: [size * 0.84, 0.24, size * 0.84], turn: [Math.PI / 2, 0, 0], glow: 0.3 });
  box(s, 0x2a2233, [at[0], at[1] + size * 0.26, at[2] + 0.2], [size * 0.1, size * 0.56, 0.05]);
  box(s, 0xe03c44, [at[0] + size * 0.2, at[1], at[2] + 0.21], [size * 0.46, size * 0.09, 0.05]);
};

const lamp = (s: Sculpt, at: Spot, size: number, color: number, tilt = 0) => {
  s.add(new THREE.CylinderGeometry(0.34, 0.6, 1, 12), { color: 0x2c3150, topColor: 0x6c78a8, at, scale: size, turn: [0.5, 0, tilt] });
  ball(s, color, [at[0] + Math.sin(tilt) * size * 0.5, at[1] - size * 0.44, at[2] + size * 0.12], [size * 0.5, size * 0.2, size * 0.5], 0xffffff, 0.95);
};
const bong = (s: Sculpt, x: number, z: number, size: number, dome: number, lit: number, body = 0xf8f4fb) => {
  pole(s, body, [x, size * 0.75, z], size * 0.2, size * 1.5, [0, 0, 0], 0xffffff);
  pole(s, 0xf7a8b4, [x, size * 0.5, z], size * 0.215, size * 0.14);
  s.add(new THREE.CylinderGeometry(0.44, 0.2, 0.34, 14), { color: 0xe4e0f0, topColor: 0xffffff, at: [x, size * 1.66, z], scale: size });
  s.add(new THREE.IcosahedronGeometry(0.62, 1), { color: dome, topColor: lit ? 0xffffff : 0xc8cce0, at: [x, size * 2.2, z], scale: size, glow: lit });
  s.add(forms.gem, { color: 0xffffff, topColor: dome, at: [x, size * 2.98, z], scale: [size * 0.16, size * 0.22, size * 0.16], glow: lit });
};
const pillow = (s: Sculpt, at: Spot, size: number, color: number, tilt = 0) => {
  s.add(forms.ball, { color, topColor: 0xffffff, at, scale: [size, size * 0.42, size * 0.7], turn: [0, 0, tilt] });
  for (const x of [-1, 1]) for (const z of [-1, 1]) ball(s, color, [at[0] + x * size * 0.72 * Math.cos(tilt), at[1] + x * size * 0.72 * Math.sin(tilt), at[2] + z * size * 0.44], size * 0.24, 0xffffff);
};
const playingCard = (s: Sculpt, at: Spot, size: number, tilt: number, suit: number) => {
  box(s, 0xfffaf0, at, [size, size * 1.5, 0.12], [0, 0, tilt], 0xffffff);
  s.add(forms.gem, { color: suit, at: [at[0], at[1], at[2] + 0.08], scale: [size * 0.24, size * 0.36, 0.08], turn: [0, 0, tilt], glow: 0.35 });
};
const gavel = (s: Sculpt, at: Spot, size: number, tilt: number) => {
  pole(s, 0xb87840, at, size * 0.09, size * 1.7, [0, 0, tilt], 0xf0b878);
  const x = at[0] - Math.sin(tilt) * size * 0.85;
  const y = at[1] + Math.cos(tilt) * size * 0.85;
  pole(s, 0x8a4c2c, [x, y, at[2]], size * 0.3, size * 0.95, [0, 0, tilt + Math.PI / 2], 0xd08850);
  for (const side of [-1, 1]) pole(s, 0xf3bd4a, [x + Math.cos(tilt) * side * size * 0.36, y + Math.sin(tilt) * side * size * 0.36, at[2]], size * 0.33, size * 0.13, [0, 0, tilt + Math.PI / 2], 0xfff0b0);
};
const curtain = (s: Sculpt, x: number, tall: number, wide: number, z = 0) => {
  const folds = Math.round(wide / 0.32);
  for (let i = 0; i < folds; i++) pole(s, i % 2 ? 0xb02c50 : 0xd84468, [x + (i - (folds - 1) / 2) * 0.32, tall / 2, z + (i % 2) * 0.08], 0.2, tall, [0, 0, 0], i % 2 ? 0xe0587c : 0xff8fa8);
};

const GATES: Record<GateId, Draw> = {
  manor: (s) => {
    for (const side of [-1, 1]) {
      box(s, 0x44346c, [side * 1.62, 1.6, -0.1], [0.86, 3.2, 0.9], [0, 0, side * -0.03], 0x7860a8);
      cone(s, 0x2c2048, [side * 1.66, 4, -0.1], 0.82, 1.7, 0x9c7cd8, [0, 0, side * -0.06]);
      box(s, 0xffc85c, [side * 1.62, 2.35, 0.37], [0.34, 0.6, 0.05], [0, 0, 0], 0xfff0b0, 1);
      box(s, 0x2c2048, [side * 1.62, 2.35, 0.41], [0.05, 0.62, 0.04]);
    }
    box(s, 0x3a2c5c, [0, 3.1, -0.1], [2.7, 0.62, 0.8], [0, 0, 0], 0x6c549c);
    s.add(new THREE.CylinderGeometry(0.04, 1.75, 1.3, 4), { color: 0x2c2048, topColor: 0x8c6cc8, at: [0, 4, -0.1], turn: [0, Math.PI / 4, 0], scale: [1, 1, 0.55] });
    ball(s, 0xf4eeff, [0, 3.75, 0.66], [0.32, 0.38, 0.2], 0xffffff, 0.6);
    for (const side of [-1, 1]) ball(s, 0x2c2048, [side * 0.12, 3.78, 0.85], [0.05, 0.08, 0.04]);
  },
  mine: (s) => {
    for (const [x, y, r] of [[-1.9, 0.8, 1], [1.95, 0.9, 1.05], [-1.5, 2.6, 0.85], [1.45, 2.7, 0.9], [0, 3.5, 1.05]]) s.add(forms.pebble, { color: 0x5c4454, topColor: 0xa88494, at: [x, y, -0.6], scale: r });
    for (const side of [-1, 1]) { box(s, 0x8a5830, [side * 1.32, 1.45, 0.1], [0.36, 2.9, 0.4], [0, 0, side * 0.05], 0xd89c60); crystal(s, 0x5cc8ff, [side * 1.9, 0, 0.5], 0.5, [0.1, 0, side * -0.3]); crystal(s, 0xff9cc8, [side * 2.3, 0.1, 0.2], 0.36, [0, 0, side * -0.55]); }
    box(s, 0x8a5830, [0, 2.95, 0.12], [3.3, 0.4, 0.46], [0, 0, 0.02], 0xd89c60);
    s.add(new THREE.CylinderGeometry(0.44, 0.7, 0.24, 8), { color: 0xc6e8ff, topColor: 0xffffff, at: [0, 3.95, 0.45], glow: 0.5 });
    s.add(new THREE.CylinderGeometry(0.7, 0.03, 0.72, 8), { color: 0x4cb8f4, topColor: 0xa8e4ff, at: [0, 3.47, 0.45], glow: 0.5 });
  },
  rink: (s) => {
    for (const side of [-1, 1]) for (let i = 0; i < 4; i++) box(s, 0x6cb4ec, [side * (1.5 + (i % 2) * 0.08), 0.4 + i * 0.76, 0], [0.82, 0.72, 0.84], [0, side * i * 0.05, 0], 0xe4f8ff, 0.12);
    s.add(new THREE.TorusGeometry(1.5, 0.42, 6, 14, Math.PI), { color: 0x6cb4ec, topColor: 0xf0fbff, at: [0, 2.9, 0], glow: 0.12 });
    for (let i = 0; i < 7; i++) { const a = 0.35 + (i / 6) * (Math.PI - 0.7); cone(s, 0xa8dcff, [Math.cos(a) * 1.05, 2.9 + Math.sin(a) * 1.05 - 0.2, 0.2], 0.12, 0.6 + (i % 3) * 0.16, 0xffffff, [Math.PI, 0, 0], 0.4); }
    for (const [x, y, r] of [[-1.5, 3.4, 0.5], [-0.8, 4.2, 0.56], [0.1, 4.55, 0.6], [0.95, 4.15, 0.55], [1.6, 3.35, 0.48]]) ball(s, 0xe0f0ff, [x, y, 0], [r, r * 0.55, r], 0xffffff);
  },
  camp: (s) => {
    for (const side of [-1, 1]) { box(s, 0xe0743c, [side * 1.18, 1.75, -0.1], [0.16, 4, 1.8], [0, 0, side * 0.56], 0xffc07c); pole(s, 0x6a4430, [side * 1.15, 1.78, 0.86], 0.07, 4.2, [0, 0, side * 0.56], 0xb07c50); pine(s, side * 2.75, -0.3, 1.15); }
    for (let i = 0; i < 7; i++) { const x = (i - 3) * 0.62; ball(s, [0xffe08a, 0xff9fae, 0x9fd8ff][i % 3], [x, 3.4 + x * x * 0.12, 1], 0.12, 0xffffff, 1); }
    ball(s, 0xffd45c, [0, 3.62, 0.86], 0.2, 0xffffff, 1);
  },
  circuit: (s) => {
    for (const side of [-1, 1]) {
      box(s, 0x3c4660, [side * 1.62, 1.1, 0], [0.8, 2.2, 0.8], [0, 0, 0], 0x7484a8);
      for (let i = 0; i < 4; i++) box(s, i % 2 ? 0x1c2030 : 0xffd23c, [side * 1.62, 0.3 + i * 0.3, 0.41], [0.82, 0.16, 0.04], [0, 0, 0.35]);
      for (let i = 0; i < 4; i++) s.add(forms.ring, { color: 0xc87840, topColor: 0xffc084, at: [side * 1.62, 2.4 + i * 0.26, 0], scale: [0.4 - i * 0.05, 0.4 - i * 0.05, 0.9], turn: [Math.PI / 2, 0, 0] });
      ball(s, 0xffe14d, [side * 1.62, 3.6, 0], 0.32, 0xffffff, 0.9);
    }
    box(s, 0x3c4660, [0, 3.05, 0], [2.5, 0.42, 0.6], [0, 0, 0], 0x7484a8);
    for (const [x, y, tilt] of [[0.14, 4.35, -0.5], [-0.14, 3.75, -0.5]]) box(s, 0xffe14d, [x, y, 0.1], [0.3, 0.9, 0.16], [0, 0, tilt], 0xfff8c0, 0.9);
    box(s, 0xffe14d, [0, 4.04, 0.1], [0.66, 0.17, 0.16], [0, 0, 0.2], 0xfff8c0, 0.9);
  },
  greenhouse: (s) => {
    for (const side of [-1, 1]) { pole(s, 0xf4ffe8, [side * 1.45, 1.4, 0], 0.13, 2.8); for (let i = 0; i < 5; i++) ball(s, 0x3c8c54, [side * (1.45 + Math.sin(i * 2) * 0.2), 0.3 + i * 0.6, 0.2], [0.34, 0.2, 0.2], 0x94dc80); blossom(s, [side * 1.7, 2.2 - side * 0.5, 0.36], 0.42, side > 0 ? 0xff7fb4 : 0xffa860); }
    s.add(new THREE.TorusGeometry(1.45, 0.13, 6, 18, Math.PI), { color: 0xf4ffe8, at: [0, 2.8, 0] });
    for (let i = 1; i < 5; i++) { const a = (i / 5) * Math.PI; pole(s, 0xf4ffe8, [Math.cos(a) * 0.72, 2.8 + Math.sin(a) * 0.72, -0.05], 0.05, 1.45, [0, 0, a - Math.PI / 2]); }
    for (let i = 0; i < 7; i++) { const a = (i / 6) * Math.PI; ball(s, 0x3c8c54, [Math.cos(a) * 1.55, 2.85 + Math.sin(a) * 1.55, 0.12], [0.38, 0.26, 0.24], 0x94dc80); }
    blossom(s, [0, 4.4, 0.3], 0.62, 0xff8fc4);
  },
  bunker: (s) => {
    for (const side of [-1, 1]) { speaker(s, [side * 1.78, 0.72, 0], 1.25); speaker(s, [side * 1.74, 2.06, 0], 1.12, 0xffb45c); speaker(s, [side * 1.7, 3.2, 0], 0.92, 0x7fd0ff); }
    box(s, 0x2c2440, [0, 3.1, 0], [2.6, 0.52, 0.7], [0, 0, 0], 0x54446c);
    for (let i = 0; i < 6; i++) box(s, i % 2 ? 0x1c1630 : 0xffd23c, [-1.1 + i * 0.44, 3.1, 0.36], [0.4, 0.46, 0.04], [0, 0, -0.3], undefined, i % 2 ? 0 : 0.3);
    for (let i = 0; i < 9; i++) { const tall = 0.3 + Math.abs(Math.sin(i * 1.3)) * 0.9; box(s, 0xff6f94, [-1 + i * 0.25, 3.45 + tall / 2, 0], [0.17, tall, 0.2], [0, 0, 0], 0xffd45c, 0.8); }
  },
  escape: (s) => {
    s.add(new THREE.TorusGeometry(1.72, 0.32, 8, 28), { color: 0xa86838, topColor: 0xffd88c, at: [0, 1.7, 0] });
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; if (Math.sin(a) < -0.75) continue; box(s, 0xc08444, [Math.cos(a) * 2.12, 1.7 + Math.sin(a) * 2.12, 0], [0.36, 0.42, 0.42], [0, 0, a], 0xffd88c); }
    for (const side of [-1, 1]) box(s, 0x5c3440, [side * 1.9, 0.35, 0], [1, 0.7, 0.8], [0, 0, 0], 0x945c60);
    dial(s, [0, 4.2, 0.1], 0.72);
    box(s, 0xe03c44, [1.95, 0.95, 0.42], [0.42, 0.5, 0.1], [0, 0, 0], 0xff8f84, 0.5);
  },
  market: (s) => {
    for (const side of [-1, 1]) { pole(s, 0x8a5038, [side * 1.6, 1.5, 0.2], 0.12, 3); lampion(s, [side * 1.6, 2.35, 0.65], 0.34, side > 0 ? 0xff6f6f : 0xffa850); box(s, 0xa86848, [side * 1.95, 0.4, 0.3], [0.9, 0.8, 0.8], [0, side * 0.12, 0], 0xe0a47c); }
    for (let i = 0; i < 8; i++) box(s, i % 2 ? 0xfff4e4 : 0xe85c70, [-1.75 + i * 0.5, 3.15, 0.45], [0.5, 0.1, 1.5], [0.42, 0, 0], i % 2 ? 0xffffff : 0xff8f9c, 0.12);
    for (let i = 0; i < 8; i++) ball(s, i % 2 ? 0xfff4e4 : 0xe85c70, [-1.75 + i * 0.5, 2.82, 1.14], [0.25, 0.2, 0.06], undefined, 0.12);
    lampion(s, [0, 4.05, 0.3], 0.46, 0xffb050);
  },
  encore: (s) => {
    for (const side of [-1, 1]) curtain(s, side * 1.8, 3.4, 1.1);
    box(s, 0x54428c, [0, 3.5, 0.1], [5, 0.7, 0.7], [0, 0, 0], 0x8c74d0);
    for (let i = 0; i < 9; i++) ball(s, 0xffe08a, [(i - 4) * 0.56, 3.5, 0.5], 0.14, 0xffffff, 1);
    for (let i = 0; i < 5; i++) s.add(forms.gem, { color: 0xffd447, topColor: 0xfff4c0, at: [Math.sin((i / 5) * TURN) * 0.36, 4.5 + Math.cos((i / 5) * TURN) * 0.36, 0.2], scale: [0.2, 0.44, 0.16], turn: [0, 0, -(i / 5) * TURN], glow: 0.7 });
    for (const side of [-1, 1]) cone(s, 0xffd447, [side * 2.1, 4.2, 0.1], 0.3, 0.8, 0xfff0b0, [0, 0, side * -0.5], 0.3);
  },
  units: (s) => {
    for (const [side, color] of [[-1, 0xffc94a], [1, 0xff8fae]]) { pole(s, 0x3c4a72, [side * 1.65, 1.75, 0], 0.3, 3.5, [0, 0, 0], 0x7c90c4); for (let i = 0; i < 3; i++) pole(s, color, [side * 1.65, 0.6 + i * 1.1, 0], 0.36, 0.26, [0, 0, 0], 0xffffff, 0.4); }
    box(s, 0x3c4a72, [0, 3.45, 0], [4.2, 0.4, 0.6], [0, 0, 0], 0x7c90c4);
    lamp(s, [-1.65, 4.25, 0], 1, 0xffc94a, 0.35); lamp(s, [0, 4.45, 0], 1.15, 0x7fb0ff); lamp(s, [1.65, 4.25, 0], 1, 0xff8fae, -0.35);
  },
  mafia: (s) => {
    for (const side of [-1, 1]) { box(s, 0x245c48, [side * 1.65, 1.1, 0], [0.95, 2.2, 0.8], [0, 0, 0], 0x4cb088); box(s, 0xf2c14e, [side * 1.65, 1.1, 0.42], [0.98, 0.16, 0.06], [0, 0, 0], 0xfff0b0, 0.3); box(s, 0xf2c14e, [side * 1.65, 1.35, 0.44], [0.24, 0.3, 0.08], [0, 0, 0], 0xfff0b0, 0.3); playingCard(s, [side * 1.55, 3, 0.1], 0.92, side * -0.32, side > 0 ? 0xe05263 : 0x2c3a52); }
    pole(s, 0x1c2430, [0, 3.72, 0.1], 1.02, 0.12, [0.16, 0, 0], 0x4c5c74);
    pole(s, 0x1c2430, [0, 4.1, 0.05], 0.62, 0.72, [0.1, 0, 0], 0x4c5c74);
    pole(s, 0xf2c14e, [0, 3.88, 0.08], 0.65, 0.16, [0.1, 0, 0], 0xfff0b0, 0.3);
  },
  insomnia: (s) => {
    for (const side of [-1, 1]) for (let i = 0; i < 6; i++) pillow(s, [side * (1.7 + (i % 2) * 0.12), 0.32 + i * 0.55, 0], 0.82, [0x8fb4f0, 0xf7a8c0, 0xb4a4f0][i % 3], side * (i % 2 ? 0.08 : -0.08));
    s.add(new THREE.TorusGeometry(1, 0.3, 8, 20, Math.PI * 1.25), { color: 0xffd873, topColor: 0xfff6c8, at: [0, 4.1, 0], turn: [0, 0, 2.1], scale: [1, 1, 0.8], glow: 0.65 });
    for (const [x, y, size] of [[0.3, 4.3, 0.2], [0.8, 4.75, 0.14], [-0.2, 3.75, 0.13]]) ball(s, 0xffffff, [x, y, 0.2], size, 0xdcecff, 0.9);
  },
  sync: (s) => {
    bong(s, -1.75, 0, 1.35, 0xff8fb0, 0.85); bong(s, 1.75, 0, 1.35, 0x7fa4ff, 0.85, 0x2a2c40);
    for (let i = 0; i < 9; i++) { const a = 0.32 + (i / 8) * (Math.PI - 0.64); ball(s, i < 4 ? 0x9fbcff : i > 4 ? 0xffb0c8 : 0xffffff, [Math.cos(a) * 1.5, 3.1 + Math.sin(a) * 1.5, 0.1], 0.17, 0xffffff, 0.95); }
  },
  debate: (s) => {
    for (const [side, color, top] of [[-1, 0xf0705c, 0xffb4a0], [1, 0x35b0a8, 0x94e8dc]]) { box(s, 0x7c4830, [side * 1.65, 0.7, 0], [1, 1.4, 0.8], [0, 0, 0], 0xc08058); box(s, color, [side * 1.65, 2.2, 0], [0.7, 1.8, 0.6], [0, 0, 0], top); ball(s, color, [side * 1.65, 3.55, 0], 0.48, 0xffffff, 0.6); }
    box(s, 0x7c4830, [0, 3.1, 0], [2.8, 0.5, 0.7], [0, 0, 0], 0xc08058);
    gavel(s, [0.24, 4.05, 0.3], 1.05, 0.7); gavel(s, [-0.24, 4.05, 0.12], 1.05, -0.7);
  },
  boss: (s) => {
    for (const side of [-1, 1]) { box(s, 0x2a1830, [side * 1.75, 1.8, 0], [1, 3.6, 1], [0, 0, 0], 0x6c2c54); for (let i = 0; i < 3; i++) s.add(forms.gem, { color: 0xff3b6b, topColor: 0xffb0c4, at: [side * 1.75, 0.9 + i * 0.95, 0.52], scale: [0.2, 0.32, 0.14], glow: 0.9 }); s.add(forms.spike, { color: 0x4a2040, topColor: 0xff7a9c, at: [side * 1.75, 4.25, 0], scale: [0.55, 1.4, 0.55] }); }
    box(s, 0x2a1830, [0, 3.35, 0], [2.7, 0.7, 0.9], [0, 0, 0], 0x6c2c54);
    box(s, 0xe0a030, [0, 4, 0.1], [1.5, 0.4, 0.5], [0, 0, 0], 0xffe08a, 0.4);
    for (let i = 0; i < 5; i++) s.add(forms.spike, { color: 0xe0a030, topColor: 0xfff0a8, at: [-0.62 + i * 0.31, 4.5 + (i % 2 ? 0 : 0.14), 0.1], scale: [0.2, 0.8, 0.2], glow: 0.4 });
  },
};

const PROPS: Record<DungeonId, Draw> = {
  manor: (s) => {
    box(s, 0x8c80b4, [0, 0.55, 0], [1.6, 1, 1.2], [0, 0.1, 0], 0xb4a8d8);
    box(s, 0x8c80b4, [0, 1.25, -0.42], [1.5, 1.2, 0.36], [-0.1, 0.1, 0], 0xb4a8d8);
    for (const side of [-1, 1]) { ball(s, 0xd8ccf0, [side * 0.7, 0.95, 0.1], [0.28, 0.24, 0.6], 0xb4a8d8); ball(s, 0x2c2048, [side * 0.26, 1.5, -0.2], [0.11, 0.16, 0.06]); }
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; ball(s, 0xb4a4d8, [Math.cos(a) * 0.86, 0.12, Math.sin(a) * 0.68], [0.24, 0.16, 0.24], 0xe4dcf8); }
  },
  mine: (s) => {
    for (const [x, y, z, r] of [[0, 0.6, 0, 1], [-0.7, 0.4, 0.3, 0.6], [0.7, 0.45, 0.2, 0.62]]) s.add(forms.pebble, { color: 0x5c4454, topColor: 0xb4909c, at: [x, y, z], scale: r });
    box(s, 0xa06c3c, [0.2, 1.7, 0.1], [0.12, 1.3, 0.12], [0, 0, 0.5]);
    s.add(new THREE.TorusGeometry(0.6, 0.09, 5, 12, Math.PI * 0.7), { color: 0xa8b4c8, topColor: 0xffffff, at: [-0.1, 1.8, 0.1], turn: [0, 0, 1] });
  },
  rink: (s) => {
    ball(s, 0xdcecff, [0, 0.62, 0], 0.78, 0xffffff); ball(s, 0xdcecff, [0, 1.62, 0], 0.55, 0xffffff);
    s.add(forms.ring, { color: 0xff7f98, topColor: 0xffb4c4, at: [0, 1.2, 0], scale: [0.46, 0.46, 1.3], turn: [Math.PI / 2, 0, 0] });
    for (const side of [-1, 1]) { ball(s, 0x2a2c3e, [side * 0.18, 1.74, 0.5], 0.07); pole(s, 0x8a5c40, [side * 0.92, 1, 0.1], 0.05, 0.9, [0, 0, side * -1]); }
    cone(s, 0xff8c3c, [0, 1.6, 0.72], 0.09, 0.5, 0xffb468, [Math.PI / 2, 0, 0]);
    pole(s, 0x5f7be0, [0, 2.18, 0], 0.46, 0.1); pole(s, 0x5f7be0, [0, 2.4, 0], 0.32, 0.42, [0, 0, 0], 0x9fb4ff);
  },
  camp: (s) => {
    box(s, 0x3f7cc0, [0, 0.42, 0], [1.4, 0.8, 0.9], [0, 0.15, 0], 0x8cc4f4); box(s, 0xf4f0ff, [0, 0.88, 0], [1.48, 0.18, 0.98], [0, 0.15, 0], 0xffffff);
    pole(s, 0xd8a03c, [-0.28, 1.14, 0.05], 0.36, 0.36, [0, 0, 0], 0xffe08a); ball(s, 0xff7a3c, [-0.28, 1.32, 0.05], [0.3, 0.08, 0.3], 0xffc06c, 0.3);
    lampion(s, [0.46, 1.26, 0], 0.24, 0xffc860);
  },
  circuit: (s) => {
    box(s, 0x46527a, [0, 0.75, 0], [1.5, 1.5, 1.1], [0, 0, 0], 0x8494bc);
    for (let i = 0; i < 3; i++) box(s, 0x232a42, [-0.3, 0.45 + i * 0.3, 0.56], [0.72, 0.13, 0.04]);
    for (const [y, color] of [[1.05, 0xff5a6e], [0.72, 0x5ce89c]]) ball(s, color, [0.46, y, 0.57], 0.12, 0xffffff, 0.9);
    for (const side of [-1, 1]) { pole(s, 0xd8e0f0, [side * 0.4, 1.75, 0], 0.13, 0.5, [0, 0, 0], 0xffffff); ball(s, 0xffe14d, [side * 0.4, 2.08, 0], 0.18, 0xffffff, 0.8); }
  },
  greenhouse: (s) => {
    s.add(new THREE.CylinderGeometry(0.9, 0.62, 0.95, 14), { color: 0xc8704c, topColor: 0xf4a880, at: [0, 0.48, 0] });
    s.add(forms.tube, { color: 0xd8845c, topColor: 0xffc09c, at: [0, 0.98, 0], scale: [0.98, 0.16, 0.98] });
    for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; ball(s, 0x3c9058, [Math.cos(a) * 0.62, 1.45, Math.sin(a) * 0.62], [0.2, 0.62, 0.3], 0xa4e88c); }
    blossom(s, [0, 2, 0.3], 0.5, 0xffa0cc);
  },
  bunker: (s) => { speaker(s, [0, 0.8, 0], 1.4); },
  escape: (s) => {
    box(s, 0x54607c, [0, 0.85, 0], [1.6, 1.6, 1.2], [0, 0, 0], 0x98a8c8);
    box(s, 0x6c7c9c, [0, 0.85, 0.61], [1.32, 1.32, 0.06], [0, 0, 0], 0xb4c4e0);
    s.add(forms.ring, { color: 0xf3bd4a, topColor: 0xfff0b0, at: [0.1, 0.85, 0.7], scale: 0.32, glow: 0.2 });
    for (let i = 0; i < 3; i++) box(s, 0xf3bd4a, [0.1, 0.85, 0.7], [0.72, 0.07, 0.07], [0, 0, (i / 3) * Math.PI], 0xfff0b0, 0.2);
    box(s, 0xf3bd4a, [-0.3, 1.78, 0], [0.62, 0.2, 0.3], [0, 0.3, 0], 0xfff0b0, 0.3); box(s, 0xf3bd4a, [0.36, 1.78, 0.1], [0.62, 0.2, 0.3], [0, -0.2, 0], 0xfff0b0, 0.3);
  },
  market: (s) => {
    box(s, 0xa86848, [0, 0.5, 0], [1.7, 0.95, 1], [0, 0, 0], 0xe0a47c);
    for (let i = 0; i < 9; i++) ball(s, [0xff8c3c, 0xff5c6c, 0xffd45c][i % 3], [-0.6 + (i % 5) * 0.3, 1.05 + (i > 4 ? 0.16 : 0), -0.2 + (i % 3) * 0.2], 0.2, 0xfff0c0);
    pole(s, 0x8a5038, [0.75, 1.3, -0.3], 0.06, 2.6); lampion(s, [0.75, 2.5, -0.1], 0.3, 0xffa850);
  },
  encore: (s) => {
    box(s, 0x54428c, [0, 0.5, 0], [1.5, 1, 1.1], [0, 0.2, 0], 0x8c74d0); box(s, 0xffd447, [0, 1.02, 0], [1.56, 0.1, 1.16], [0, 0.2, 0], 0xfff0b0, 0.2);
    s.add(forms.gem, { color: 0xffd447, at: [0.1, 0.5, 0.6], scale: [0.26, 0.36, 0.08], turn: [0, 0.2, 0], glow: 0.5 });
    for (let i = 0; i < 7; i++) ball(s, [0xff8fae, 0x8fb4ff, 0xffe08a][i % 3], [Math.sin(i * 2.1) * 0.5, 1.12 + (i % 2) * 0.12, Math.cos(i * 1.7) * 0.34], 0.17, 0xffffff);
  },
  units: (s) => { box(s, 0x3c4a72, [0, 0.4, 0], [1.4, 0.8, 1], [0, 0, 0], 0x7c90c4); lamp(s, [0, 1.35, 0], 1.1, 0xfff0b0); },
  mafia: (s) => {
    pole(s, 0x1c3a30, [0, 0.4, 0], 0.3, 0.8, [0, 0, 0], 0x3c6c5c);
    pole(s, 0x8a5838, [0, 0.86, 0], 1.02, 0.18, [0, 0, 0], 0xd09868); pole(s, 0x2c7c5c, [0, 0.96, 0], 0.88, 0.06, [0, 0, 0], 0x4cb088);
    for (const [x, z, a] of [[-0.35, 0.2, 0.4], [0.3, 0.3, -0.5], [0.05, -0.35, 1.2]]) box(s, 0xfffaf0, [x, 1.01, z], [0.34, 0.03, 0.48], [0, a, 0], 0xffffff, 0.2);
    pole(s, 0xf2c14e, [-0.2, 1.05, -0.05], 0.16, 0.14, [0, 0, 0], 0xfff0b0, 0.4);
  },
  insomnia: (s) => { pillow(s, [0, 0.36, 0], 1.05, 0x8fb4f0); pillow(s, [0.1, 0.98, 0], 0.9, 0xf7a8c0, 0.1); pillow(s, [-0.05, 1.54, 0], 0.76, 0xb4a4f0, -0.12); },
  sync: (s) => { bong(s, 0, 0, 1, 0x9fb4e8, 0.3); },
  debate: (s) => { box(s, 0x7c4830, [0, 0.65, 0], [1.2, 1.3, 0.8], [0, 0, 0], 0xc08058); box(s, 0xf3bd4a, [0, 0.8, 0.42], [0.5, 0.5, 0.05], [0, 0, 0.785], 0xfff0b0, 0.3); pole(s, 0x3c4258, [0, 1.6, 0], 0.05, 0.7); ball(s, 0x3c4258, [0, 2, 0.08], 0.17, 0x8c94ac); },
};

const WALLS: Record<DungeonId, Draw> = {
  manor: (s) => { for (let i = 0; i < 5; i++) { pole(s, 0x2c2048, [(i - 2) * 0.56, 0.9, 0], 0.06, 1.8, [0, 0, 0], 0x8c6cc8); cone(s, 0x8c6cc8, [(i - 2) * 0.56, 1.95, 0], 0.13, 0.36, 0xd8c4ff); } for (const y of [0.5, 1.4]) box(s, 0x3a2c5c, [0, y, 0], [2.7, 0.09, 0.09]); lampion(s, [0, 2.4, 0], 0.24, 0xffb050); },
  mine: (s) => { for (const [x, y, r] of [[-0.8, 0.6, 1], [0.7, 0.8, 1.2], [0, 1.7, 0.8]]) s.add(forms.pebble, { color: 0x54404c, topColor: 0x9c7c88, at: [x, y, 0], scale: r }); crystal(s, 0x5cc8ff, [0.1, 0.5, 0.9], 0.6, [0.3, 0, 0.2]); crystal(s, 0xff9cc8, [-0.7, 0.4, 0.8], 0.42, [0.3, 0, 0.6]); },
  rink: (s) => { for (const [x, tall, w] of [[-0.8, 2, 0.8], [0, 2.8, 0.9], [0.85, 1.7, 0.75]]) s.add(forms.taper, { color: 0x7cc0f0, topColor: 0xf4fcff, at: [x, tall / 2, 0], scale: [w * 0.6, tall, w * 0.6], glow: 0.15 }); ball(s, 0xe0f0ff, [0, 0.2, 0.5], [1.5, 0.4, 0.7], 0xffffff); },
  camp: (s) => { pine(s, -0.7, 0, 1.3); pine(s, 0.8, -0.5, 1.65); },
  circuit: (s) => { for (const side of [-1, 1]) pole(s, 0x7484a8, [side * 0.5, 1.6, 0], 0.08, 3.3, [0, 0, side * 0.14], 0xc4d0e8); for (const y of [1.2, 2.2, 2.9]) box(s, 0x7484a8, [0, y, 0], [2.4 - y * 0.35, 0.1, 0.1], [0, 0, 0], 0xc4d0e8); for (const side of [-1, 1]) ball(s, 0xffe14d, [side * 0.8, 2.75, 0], 0.16, 0xffffff, 0.9); },
  greenhouse: (s) => { for (let i = 0; i < 5; i++) ball(s, 0x3c8c54, [(i - 2) * 0.5, 1 + (i % 2) * 0.5, 0], [0.36, 1.1, 0.2], 0xa4e88c); blossom(s, [-0.5, 2.3, 0.2], 0.55, 0xff8fc4); blossom(s, [0.7, 1.7, 0.3], 0.42, 0xffb868); },
  bunker: (s) => { speaker(s, [-0.65, 0.75, 0], 1.25); speaker(s, [0.7, 0.75, 0], 1.25, 0x7fd0ff); speaker(s, [0, 2.1, 0], 1.2, 0xffb45c); },
  escape: (s) => { for (let i = 0; i < 4; i++) { box(s, 0x6c4450, [-0.96 + i * 0.64, 1.15, 0], [0.6, 2.3, 0.7], [0, 0, 0], 0xb47c78); box(s, 0xf3bd4a, [-0.78 + i * 0.64, 1.25, 0.37], [0.07, 0.24, 0.05], [0, 0, 0], 0xfff0b0, 0.3); } dial(s, [0, 2.75, 0.1], 0.46); },
  market: (s) => { for (const side of [-1, 1]) pole(s, 0x8a5038, [side * 1.4, 1.4, 0], 0.08, 2.8); for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.62; lampion(s, [x, 2.2 + x * x * 0.24, 0], 0.24, [0xff6f6f, 0xffa850, 0xffd45c][i % 3]); } },
  encore: (s) => { curtain(s, 0, 2.7, 2.8); box(s, 0xffd447, [0, 2.75, 0.1], [3, 0.24, 0.5], [0, 0, 0], 0xfff0b0, 0.3); for (let i = 0; i < 5; i++) ball(s, 0xffe08a, [(i - 2) * 0.6, 2.75, 0.4], 0.12, 0xffffff, 1); },
  units: (s) => { for (const side of [-1, 1]) pole(s, 0x7c90c4, [side * 1.3, 1.5, 0], 0.1, 3, [0, 0, 0], 0xc4d0f0); for (const y of [0.9, 2.9]) pole(s, 0x7c90c4, [0, y, 0], 0.09, 2.7, [0, 0, Math.PI / 2], 0xc4d0f0); [0xffc94a, 0x7fb0ff, 0xff8fae].forEach((color, i) => lamp(s, [(i - 1) * 0.86, 2.5, 0.2], 0.62, color)); [0xffc94a, 0x7fb0ff, 0xff8fae].forEach((color, i) => box(s, color, [(i - 1) * 0.8, 0.85, 0], [0.6, 1, 0.3], [0, 0, 0], 0xffffff)); },
  mafia: (s) => { box(s, 0x245c48, [0, 1.25, 0], [2.6, 2.5, 0.3], [0, 0, 0], 0x3c8c70); for (let i = 0; i < 6; i++) box(s, 0x1c3a30, [0, 0.45 + i * 0.36, 0.17], [2.3, 0.08, 0.06], [0.4, 0, 0], 0x6cc0a0); playingCard(s, [-0.5, 1.4, 0.3], 0.62, 0.2, 0xe05263); playingCard(s, [0.45, 1.3, 0.3], 0.62, -0.24, 0x2c3a52); },
  insomnia: (s) => { box(s, 0x7c5a70, [0, 0.55, 0], [2.6, 0.5, 1.3], [0, 0, 0], 0xb48ca4); box(s, 0x7c5a70, [-1.25, 1, 0], [0.2, 1.7, 1.3], [0, 0, 0], 0xb48ca4); s.add(forms.ball, { color: 0x5c78c8, topColor: 0xb4ccff, at: [0.25, 0.95, 0], scale: [1.15, 0.4, 0.66] }); pillow(s, [-0.8, 1.05, 0], 0.55, 0xf7cac9); pole(s, 0xe4d8f0, [1.6, 1, 0], 0.06, 2); cone(s, 0xffd48a, [1.6, 2.1, 0], 0.5, 0.6, 0xfff4d0, [0, 0, 0], 0.7); },
  sync: (s) => { for (let row = 0; row < 3; row++) { box(s, 0x42527e, [0, 0.3 + row * 0.55, -row * 0.5], [3, 0.6, 0.6], [0, 0, 0], 0x7c90c4); for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.58 + (row % 2) * 0.2; pole(s, 0xffffff, [x, 0.85 + row * 0.55, -row * 0.5], 0.05, 0.5); ball(s, (i + row) % 2 ? 0xff9fbc : 0x8fb0ff, [x, 1.2 + row * 0.55, -row * 0.5], 0.19, 0xffffff, 0.9); } } },
  debate: (s) => { box(s, 0x7c4830, [0, 0.8, 0], [2.8, 1.6, 0.5], [0, 0, 0], 0xc08058); for (const side of [-1, 1]) { box(s, side < 0 ? 0xf0705c : 0x35b0a8, [side * 0.7, 0.9, 0.27], [1.1, 1, 0.06], [0, 0, 0], side < 0 ? 0xffb4a0 : 0x94e8dc); pole(s, 0x3c4258, [side * 0.7, 1.9, 0], 0.05, 0.6); ball(s, 0x3c4258, [side * 0.7, 2.25, 0.08], 0.15, 0x8c94ac); } box(s, 0xf3bd4a, [0, 1.65, 0], [3, 0.14, 0.64], [0, 0, 0], 0xfff0b0, 0.2); },
};

export type LiveKind = 'lump' | 'pod' | 'amp' | 'cart' | 'fire' | 'key' | 'dark' | 'rose' | 'blue' | 'mallet';
const LIVE: Record<LiveKind, Draw> = {
  lump: (s) => { crystal(s, 0x4cb8f4, [0, 0, 0], 0.72); crystal(s, 0x7fd8ff, [-0.42, 0, 0.16], 0.5, [0, 0, 0.45]); crystal(s, 0xff9cc8, [0.44, 0, 0.12], 0.46, [0.1, 0, -0.5]); crystal(s, 0xbfe8ff, [0.05, 0, 0.42], 0.36, [0.5, 0, 0]); },
  pod: (s) => {
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; ball(s, 0x2f8048, [Math.cos(a) * 0.5, 0.12, Math.sin(a) * 0.5], [0.34, 0.09, 0.2], 0x8cdc78); }
    ball(s, 0xe0408c, [0, 0.66, 0], [0.52, 0.6, 0.52], 0xffb4d8, 0.3);
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; ball(s, 0xfff0a0, [Math.cos(a) * 0.4, 0.8, Math.sin(a) * 0.4], 0.1, 0xffffff, 0.8); }
    ball(s, 0x3c9058, [0, 1.24, 0], [0.24, 0.12, 0.24], 0xa4e88c);
  },
  amp: (s) => { speaker(s, [0, 0.95, 0], 1.6); for (const side of [-1, 1]) box(s, 0xffd23c, [side * 0.8, 1.86, 0.3], [0.12, 0.12, 0.7], [0, 0, 0], 0xfff0b0, 0.5); },
  cart: (s) => {
    s.add(new THREE.CylinderGeometry(1.12, 0.78, 0.9, 4), { color: 0xf08cac, topColor: 0xffd8e4, at: [0, 0.95, 0], turn: [0, Math.PI / 4, 0], scale: [1.2, 1, 0.85] });
    for (let i = 0; i < 6; i++) ball(s, 0xffffff, [-0.85 + i * 0.34, 0.6, 0.62], 0.2, 0xffffff);
    for (const x of [-0.6, 0.6]) for (const z of [-0.52, 0.52]) pole(s, 0x5c78c8, [x, 0.32, z], 0.32, 0.14, [Math.PI / 2, 0, 0], 0xb4ccff);
    for (const [x, z, size, color] of [[-0.35, 0, 0.5, 0x5cc8ff], [0.3, 0.1, 0.56, 0xff9cc8], [0, -0.2, 0.62, 0xbfe8ff]]) crystal(s, color, [x, 1.1, z], size, [z, 0, -x * 0.6]);
  },
  key: (s) => {
    s.add(forms.ring, { color: 0xf3bd4a, topColor: 0xfff4c0, at: [0, 1.45, 0], scale: [0.34, 0.34, 0.8], glow: 0.75 });
    box(s, 0xf3bd4a, [0, 0.75, 0], [0.15, 0.95, 0.15], [0, 0, 0], 0xfff4c0, 0.75);
    for (const y of [0.35, 0.6]) box(s, 0xf3bd4a, [0.19, y, 0], [0.26, 0.12, 0.13], [0, 0, 0], 0xfff4c0, 0.75);
  },
  dark: (s) => { bong(s, 0, 0, 0.95, 0x6c7498, 0, 0x9ca4c0); },
  rose: (s) => { bong(s, 0, 0, 0.95, 0xff8fb0, 0.95); },
  blue: (s) => { bong(s, 0, 0, 0.95, 0x7fa4ff, 0.95); },
  mallet: (s) => { gavel(s, [0, 0, 0], 3.4, Math.PI / 2); },
  fire: (s) => {
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; s.add(forms.pebble, { color: 0x7c7484, topColor: 0xc4bccc, at: [Math.cos(a) * 1.05, 0.16, Math.sin(a) * 1.05], scale: 0.27 }); }
    for (let i = 0; i < 4; i++) pole(s, 0x7a4a30, [0, 0.36, 0], 0.15, 1.7, [1.35, (i / 4) * Math.PI, 0], 0xb87c50);
  },
};

const cache = new Map<string, THREE.BufferGeometry>();
function made(key: string, draw: Draw) {
  let geometry = cache.get(key);
  if (!geometry) {
    const sculpt = new Sculpt();
    draw(sculpt);
    cache.set(key, (geometry = sculpt.build()));
  }
  return geometry;
}
export const gateShape = (gate: GateId) => made(`gate-${gate}`, GATES[gate]);
export const propShape = (id: DungeonId) => made(`prop-${id}`, PROPS[id]);
export const wallShape = (id: DungeonId) => made(`wall-${id}`, WALLS[id]);
export const liveShape = (kind: LiveKind) => made(`live-${kind}`, LIVE[kind]);

export function warmDungeons() {
  gateShape('boss');
  for (const id of DUNGEON_IDS) { gateShape(id); propShape(id); wallShape(id); }
  for (const kind of Object.keys(LIVE) as LiveKind[]) liveShape(kind);
}

export const RAILS = [-0.42, 0.34];
export const PANEL = 3.6;
export const panelSide = (x: number, z: number) => (((Math.floor(x / PANEL + 0.5) + Math.floor(z / PANEL + 0.5)) % 2) + 2) % 2;

const ring = (count: number, x: number, z: number) => Array.from({ length: count }, (_, i) => { const a = (i / count) * TURN - Math.PI / 2; return { x: Math.cos(a) * x, z: Math.sin(a) * z }; });
export const UNIT_SPOTS = ring(3, 5.2, 3.4);
export const UNIT_REACH = 3;
export const SYNC_SPOTS = ring(6, 8.4, 4.6);
export const PODIUMS = [{ x: -4.7, z: 0 }, { x: 4.7, z: 0 }];
export const PODIUM_REACH = 2.8;
export const PAD_REACH = 2.1;
export const FLINGS = [{ x: -6.6, z: -3.6, way: 1 }, { x: -6.6, z: 3.2, way: 1 }, { x: 6.6, z: -3.6, way: -1 }, { x: 6.6, z: 3.2, way: -1 }];
