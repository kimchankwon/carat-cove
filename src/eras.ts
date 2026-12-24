export interface Era { album: string; line: string; base: number; tile: number; edge: number; key: number }

export const ERAS: Era[] = [
  { album: '17 Carat', line: 'Where the first diamond was cut.', base: 0xe2a4ae, tile: 0xfde8e4, edge: 0xf7cac9, key: 0 },
  { album: 'Boys Be', line: 'Both arms up, as loud as you can.', base: 0x8ea6d6, tile: 0xe2eafc, edge: 0xf7cac9, key: 2 },
  { album: 'Love & Letter', line: 'Unopened mail all over the floor.', base: 0xe496a4, tile: 0xffeae6, edge: 0xffb4c0, key: -2 },
  { album: 'Going Seventeen', line: 'The tape is rolling. Nobody read the rules.', base: 0x86a0d2, tile: 0xf4e2b0, edge: 0x3fae74, key: 3 },
  { album: 'Al1', line: 'A blue shore and thirteen sets of footprints.', base: 0x6a90cc, tile: 0xcfe6ff, edge: 0x92a8d1, key: -3 },
  { album: 'Teen, Age', line: 'Clap on the beat or be swept off it.', base: 0xc48cb8, tile: 0xffe4f0, edge: 0xffd873, key: 0 },
  { album: 'You Make My Day', line: 'Midsummer air and nothing on the schedule.', base: 0x5a92c4, tile: 0xd6f6ff, edge: 0xf7cac9, key: 2 },
  { album: 'You Made My Dawn', line: 'Somebody left a porch light on for you.', base: 0x6c74b8, tile: 0xffd6c4, edge: 0xffbf9c, key: -2 },
  { album: 'An Ode', line: 'Dark petals, slow steps, no way back.', base: 0x474c86, tile: 0xcaa4c4, edge: 0xc79ab8, key: -4 },
  { album: 'Heng:garæ', line: 'Pack light. Left, then right, then left.', base: 0x4e86b6, tile: 0xffe6b4, edge: 0xffcc80, key: 3 },
  { album: 'Semicolon', line: 'A pause, not an ending. Then run for home.', base: 0x5a6aa8, tile: 0xf7cac9, edge: 0xffd873, key: 1 },
  { album: 'Your Choice', line: 'Say it first. Say it properly.', base: 0x7c64ac, tile: 0xffcfe0, edge: 0xf7cac9, key: 0 },
  { album: 'Attacca', line: 'No break between movements.', base: 0x5c5088, tile: 0xffa99c, edge: 0xf7a8c0, key: 0 },
  { album: 'Face the Sun', line: 'Hot ground. Keep your feet moving.', base: 0x7e586c, tile: 0xffbe70, edge: 0xffc86c, key: 2 },
  { album: 'FML', line: 'Bad day. Super entrance.', base: 0x4e648e, tile: 0xa8e4d6, edge: 0x92a8d1, key: -2 },
  { album: 'Seventeenth Heaven', line: 'Turn it up until the clouds shake.', base: 0x8c84c2, tile: 0xfff2cc, edge: 0xfff2d4, key: 3 },
  { album: '17 Is Right Here', line: 'One light stick never came on. Fix that.', base: 0x565e98, tile: 0xf7cac9, edge: 0x92a8d1, key: 0 },
];
export const eraOf = (stage: number) => ERAS[Math.max(0, Math.min(ERAS.length, stage) - 1)];
