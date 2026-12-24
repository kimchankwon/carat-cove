# Hushfall

A room-by-room action roguelike for the browser. You play as one of the 13 MINITEEN and clear the Hush, monsters made of silence, out of Caratland.

- 13 MINITEEN, each with their own skill and ultimate, in three fighting styles by unit
- 17 stages across three areas, with bosses at stages 6, 12 and 17
- Cards in four elements, with a bonus when you hold three of the same one
- Keyboard and mouse, gamepad, or touch

## Controls

| | Keyboard and mouse | Touch |
| --- | --- | --- |
| Move | WASD | Left thumb |
| Attack | Hold click, or J | Big button |
| Dash | Space or Shift | Arrows |
| Skill | E or right click | Star |
| Ultimate | R or F | Diamond |
| Pause | Escape | Pause button |

## Run it

```bash
npm install
```

```bash
npm run dev
```

`npm run build` writes the site to `dist`. `npm run playtest` runs a bot against the dev server and prints frame times (it needs Google Chrome installed).

## How it is built

Vite, TypeScript and three.js. There is no game engine.

- `src/plush.ts` gives each supplied character picture a cushioned plush shape, with an outline that follows the camera
- `src/fx.ts` holds the instanced particles, shards, decals and damage numbers
- `src/stage.ts` is the renderer, bloom, camera and automatic quality control
- `src/kits.ts` has the 13 skills and 13 ultimates
- `src/audio.ts` synthesises every sound and the music in the browser
- `tools/clean_sprites.py` makes the character pictures match in scale, outline and colour (`npm run sprites`)

The frame rate follows the display, so 120 Hz screens run at 120 fps when the device can keep up. Quality drops by itself on slower devices, and can be fixed in Settings.

## Rights

The MINITEEN characters belong to their owners and are used here under licence. They are not covered by any licence to reuse this code. The monsters, levels, music and sound effects were made for this game.
