# Carat Cove

A cosy island village for the browser. Play as one of the 14 MINITEEN, and the others become your neighbours.

Play it at https://kimchankwon.github.io/carat-cove/

- Real clock and seasons, with nothing closed at night and nothing lost while you are away
- Neighbours with their own routines, hobbies, friendships and silly squabbles
- Fishing, bug catching, foraging, growing crops and crafting
- Move anything on the island, paint paths and choose where each neighbour lives
- Start with three neighbours, bring in the other ten, then put on a concert with all 14
- Keyboard and mouse, touch or gamepad

## Controls

| | Keyboard and mouse | Touch | Gamepad |
| --- | --- | --- | --- |
| Walk | WASD, arrows or click | Left thumb or tap | Left stick |
| Run | Shift | Push the stick fully | Right trigger |
| Interact | E, Space or click | Button, bottom right | A |
| Pockets, Journal | I, J | Top bar | X, Y |
| Decorate, turn | B, R | Top bar | Back, LB |
| Craft at a workbench | C | Tap the workbench | RB |

## Songs

Put audio files, and optional `.lrc` lyric files, in `public/songs`. See [the notes there](public/songs/README.md). Players can also add songs from their own device in the jukebox. Those stay on the device.

## Run it

```bash
npm install
```

```bash
npm run dev
```

## Checks

| Command | What it does |
| --- | --- |
| `npm test` | Tests the village rules |
| `npm run playtest` | A bot plays every feature against the dev server |
| `npm run speed` | Times every frame with all 14 characters. 99% must finish within 8.33 ms. Run it before a release |
| `npm run speed -- --headed=1` | Counts missed screen refreshes in a visible window |
| `npm run budget` | Checks draw calls, triangles and download size. Runs on every push |

`playtest` and `speed` need Google Chrome and `npm run dev` running.

## Character art

The art comes from [Hushfall](https://github.com/kimchankwon/caratland-rogue). `npm run characters` copies the last committed version from `../caratland-rogue`.

The terms used in the code are in [CONTEXT.md](CONTEXT.md), and the main decisions are in [docs/adr](docs/adr).

## Rights

The MINITEEN characters belong to their owners and are used here under licence. They are not covered by any licence to reuse this code.
