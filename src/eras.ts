export interface Era {
  album: string; song: string; line: string; cue: string;
  base: number; tile: number; accent: number; edge: number;
  sky: number; haze: number; cloud: number; blush: number;
  crowd: number[]; motes: number[]; mote: 'petal' | 'gem' | 'note' | 'heart' | 'star' | 'snow' | 'soft'; falls: boolean;
}

const era = (album: string, song: string, line: string, cue: string, floor: [number, number, number, number], air: [number, number, number, number], crowd: number[], mote: Era['mote'], motes: number[], falls = true): Era => ({
  album, song, line, cue, base: floor[0], tile: floor[1], accent: floor[2], edge: floor[3], sky: air[0], haze: air[1], cloud: air[2], blush: air[3], crowd, mote, motes, falls,
});

export const ERAS: Era[] = [
  era('17 Carat', 'Adore U', 'Where the first diamond was cut.', 'Diamonds drop on the monsters and leave crystals behind.', [0xf3b9bd, 0xffe9e6, 0x9db4e2, 0xff9fb0], [0x7fb0ea, 0xbfdcf8, 0xffffff, 0xf9c4cc], [0xf7a8b4, 0x92a8f0, 0xffffff], 'gem', [0xffffff, 0xf7cac9, 0xb8c8ec]),
  era('Boys Be', 'Mansae', 'Both arms up, as loud as you can.', 'The big shout throws every monster back.', [0x8fb4ee, 0xffdf7a, 0xf79aa8, 0xffd05c], [0x5fa4f0, 0xb4dcfc, 0xffffff, 0xd8e6ff], [0xffd05c, 0x92a8f0, 0xffffff], 'star', [0xffe9a0, 0xffffff]),
  era('Love & Letter', 'Very Nice', 'Unopened mail all over the floor.', 'Confetti cannons go off under the monsters.', [0xf6a3b0, 0xfff3e8, 0x6f94dc, 0xff7f98], [0x8cbcf2, 0xd2e6fb, 0xffffff, 0xffc4d0], [0xff8fa6, 0xffffff, 0xffd873], 'heart', [0xff8fa6, 0xffffff]),
  era('Going Seventeen', 'Boom Boom', 'The tape is rolling. Nobody read the rules.', 'Every ring booms twice, bigger the second time.', [0x2f9d68, 0xf6e7b8, 0xf0b23c, 0xf6c04e], [0x3f92f2, 0xa9d6f8, 0xffffff, 0xfff0c4], [0x46c98a, 0xffd05c, 0xffffff], 'star', [0xffd873, 0xffffff]),
  era('Al1', 'Don\'t Wanna Cry', 'A blue shore and thirteen sets of footprints.', 'The tide rolls through, shoves everyone and chills monsters.', [0xf2d8b4, 0x59a6e0, 0xffffff, 0x9fd6ff], [0x4a94d8, 0x9fcdf0, 0xf4fbff, 0xb8d8f4], [0x7fc0ff, 0xffffff, 0xf7cac9], 'soft', [0xd8f0ff, 0xffffff], false),
  era('Teen, Age', 'Clap', 'Clap on the beat or be swept off it.', 'Two walls of sound clap together. Stay off the red lane.', [0xf08a5c, 0xffe2a0, 0x5f7be0, 0xffd050], [0x7a8cf0, 0xffc6b4, 0xfff0e4, 0xffb09c], [0xffd050, 0xff8f6c, 0xffffff], 'star', [0xffe27a, 0xff9f7c, 0x9fb4ff]),
  era('You Make My Day', 'Oh My!', 'Midsummer air and nothing on the schedule.', 'Beach balls roll in and bowl over anything in the way.', [0x86dcd8, 0xffffff, 0xff9fae, 0xffb0b8], [0x3fb4ee, 0xaee8fa, 0xffffff, 0xcdf2fa], [0xff9fae, 0x7fe0e8, 0xffffff], 'soft', [0xffffff, 0xc8f6ff], false),
  era('You Made My Dawn', 'Home', 'Somebody left a porch light on for you.', 'A porch light comes on. Stand in it to heal.', [0xc98f74, 0xf6cfa8, 0xffe08a, 0xffc08a], [0x8f8ee0, 0xffc9b8, 0xffe4d8, 0xf0a8b8], [0xffd08a, 0xf7b4bc, 0xffffff], 'snow', [0xffffff, 0xffe8d8]),
  era('An Ode', 'Fear', 'Dark petals, slow steps, no way back.', 'A ring of thorns closes in. Slip out through the gap.', [0x4a2848, 0x8f3f62, 0xe0587c, 0xc8587c], [0x34285c, 0x6c4478, 0xb48ab4, 0x7c4870], [0xe0587c, 0xb8a0e0, 0xffe0ec], 'petal', [0xc83e64, 0x8f3f62]),
  era('Heng:garæ', 'Left & Right', 'Pack light. Left, then right, then left.', 'Run the way it calls. The other half gets hit.', [0x4f5f86, 0xffd45c, 0xffffff, 0xffb84c], [0x36b4c8, 0xa8ecdc, 0xffffff, 0xfff0b0], [0xffd45c, 0x58d8d0, 0xffffff], 'star', [0xffe08a, 0xffffff]),
  era('Semicolon', 'Home;Run', 'A pause, not an ending. Then run for home.', 'Line drives cross the park. Mind the lanes.', [0x5cb06c, 0xf4e6c8, 0xd98a50, 0xffe0a0], [0x5a9ce8, 0xffe0b0, 0xffffff, 0xffd8a8], [0xffd873, 0xff8f7c, 0xffffff], 'star', [0xffe8b0, 0xffffff]),
  era('Your Choice', 'Ready to Love', 'Say it first. Say it properly.', 'Hearts land. Grab one to heal.', [0xe894c4, 0xffe0f0, 0xff6f98, 0xff9cc8], [0xa48cf0, 0xffc8ec, 0xfff0fc, 0xe8b4f0], [0xff8fc0, 0xc8a8ff, 0xffffff], 'heart', [0xff8fb8, 0xffffff]),
  era('Attacca', 'Rock with You', 'No break between movements.', 'Someone strums the floor, one string at a time.', [0x5a2a58, 0xff5f74, 0xffc05c, 0xff6f80], [0x583a9c, 0xe0688c, 0xf4b4d0, 0xb45490], [0xff6f80, 0xffc05c, 0xc8a0ff], 'star', [0xff9f70, 0xffe08a]),
  era('Face the Sun', 'Hot', 'Hot ground. Keep your feet moving.', 'The floor is burning. Fire chases your footsteps.', [0xb8583a, 0xffc85c, 0xff7a30, 0xffb040], [0xf08a48, 0xffd890, 0xfff0d0, 0xffb878], [0xffc04c, 0xff7a40, 0xffffff], 'soft', [0xffd873, 0xff8a40], false),
  era('FML', 'Super', 'Bad day. Super entrance.', 'A giant staff comes down. Get off the line.', [0x5478a8, 0xffd05c, 0xe04c50, 0xffc84c], [0x5890d0, 0xd8e4ec, 0xfff4d8, 0xf0cc84], [0xffd05c, 0xe86c64, 0xffffff], 'soft', [0xffe8a8, 0xffffff], false),
  era('Seventeenth Heaven', 'God of Music', 'Turn it up until the clouds shake.', 'Rings of music spread from the middle and hit every monster.', [0xb49cec, 0xfff4b8, 0x7ee0c8, 0xffeaa0], [0x86a4f8, 0xf0d8fc, 0xffffff, 0xfcd0ec], [0xfff0a0, 0xff9fd0, 0x9fe8d8], 'note', [0xffffff, 0xffe08a, 0xff9fd0], false),
  era('17 Is Right Here', 'Maestro', 'One light stick never came on. Fix that.', 'The baton calls back songs from the whole run.', [0x6f7cc8, 0xf7cac9, 0x92a8d1, 0xf7cac9], [0x3c4ca0, 0xa894d0, 0xf7dce4, 0x9fb0e8], [0xf7cac9, 0x92a8f0, 0xffffff], 'gem', [0xf7cac9, 0xb8c8ff, 0xffffff]),
];
export const eraOf = (stage: number) => ERAS[Math.max(0, Math.min(ERAS.length, stage) - 1)];
