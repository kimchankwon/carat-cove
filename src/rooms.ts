import type { Placed } from './village.ts';

const piece = (kind: string, x: number, z: number, extra: Partial<Placed> = {}): Omit<Placed, 'id'> => ({ kind, x, z, turn: 0, ...extra });
const room = (from: number, list: Omit<Placed, 'id'>[]): Placed[] => list.map((one, i) => ({ ...one, id: from - i }));

export const PUBLIC_ROOMS: Record<string, Placed[]> = {
  petshop: room(-100, [
    piece('foodshelf', 1, 0), piece('foodshelf', 9, 0), piece('floorlamp', 3, 0), piece('floorlamp', 8, 0),
    piece('petcounter', 4, 2), piece('vettable', 9, 4), piece('pettree', 0, 3), piece('potplant', 11, 2),
    piece('petcushion', 1, 5, { color: 0xf7a8b4 }), piece('petcushion', 3, 6, { color: 0x92a8d1 }), piece('petcushion', 1, 8, { color: 0xffe08a }),
    piece('petbowl', 0, 7), piece('petball', 9, 7, { color: 0xf7a8b4 }), piece('rug', 5, 5, { color: 0xa8dcc4 }), piece('planter', 10, 9),
  ]),
  arcade: room(-200, [
    piece('tosscabinet', 1, 0), piece('hushfallcabinet', 5, 0), piece('bumpcabinet', 9, 0),
    piece('gachapon', 3, 0), piece('gachapon', 8, 0), piece('floorlamp', 0, 0), piece('speaker', 11, 2),
    piece('arcade', 0, 3), piece('arcade', 0, 5), piece('jukebox', 11, 4), piece('discoball', 11, 6),
    piece('prizecounter', 8, 9), piece('rug', 5, 5, { color: 0xb9a8ff }), piece('neon17', 0, 7),
  ]),
};

export const SHOP_PETS: [number, number][] = [[1.5, 5.5], [3.5, 6.5], [1.5, 8.5]];
