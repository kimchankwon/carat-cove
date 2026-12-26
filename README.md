# Carat Cove

A cosy island village for the browser. Play as one of the 14 MINITEEN, and the others become your neighbours.

Play it at https://kimchankwon.github.io/carat-cove/

- Real clock and seasons, with nothing closed at night and nothing lost while you are away
- Neighbours with their own routines, hobbies, friendships and silly squabbles
- Fishing, bug catching, foraging, growing crops and crafting
- Move anything on the island, paint furniture and paths, and choose where each neighbour lives
- Daily plans, photo cards from close friends, and emotes your neighbours join in with
- Buried finds, balloon presents, bottle messages and shooting stars to wish on
- Adopt any of 19 pets, name them, feed them, and take one along on your walks
- An arcade with Paper Toss and Bump for your pet, and the whole of Hushfall for you
- Hide and seek, a copy-my-moves game, and neighbours' dreams you can walk into
- Cove News every day, with a Friday party, a Saturday fishing derby, a Sunday hunt, fireworks nights and all 14 birthdays
- Start with three neighbours, bring in the other ten, then put on a concert with all 14
- Open your island to up to three friends, live, with a code or a link
- Save to the cloud with Google login, only when you press the button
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
| Emotes | Q | Top bar | Left trigger |
| Pets | P | Top bar | Press the left stick |
| Visit | V | Top bar | Press the right stick |
| Choose in menus, move furniture | Arrows, then E | Tap | D-pad, then A |

## Pets

The pet shop and vet sells 19 pets, food and toys. A pet has food, energy and happiness. They fade slowly while you are away, stop at a low point and never go lower, and a pet never gets ill or leaves. Any crop, fruit or fish you find works as food, and every pet has a favourite. One pet walks with you and the rest stay in your house.

## Arcade

Your pet plays Paper Toss and Bump on three levels each. A tired pet has to nap first. You play Hushfall yourself, as the character you are on the island: a run through 17 stages, with four difficulties. Hushfall only downloads when you open it. All three pay gems, up to a daily limit.

Hushfall keeps its own progress on the device, apart from your island. An exported island does not include it.

[hushfall/README.md](hushfall/README.md) covers that game, which can also be opened alone at https://kimchankwon.github.io/carat-cove/hushfall/index.html

## Visiting

Open the Visit panel to open your island, then send a friend the code or link. Up to three friends can visit at once, for as long as you keep playing. Visitors can walk around, go indoors, sit, emote, say set phrases, water sprouts, pull clover and leave one gift a day. Nothing else on your island can be changed by a visitor. Everyone picks a nickname; the game never uses or shows Google names and email addresses. The login library holds Google's details in an encrypted ticket for the few seconds a login takes. A login that is abandoned halfway can leave its expired ticket behind until a later clean-up.

## Saving

The game saves on the device as you play, with or without a connection. **Save to cloud** in Settings is the only thing that copies your island to the cloud, and the game contacts the server only when you use a cloud or Visit button. If the cloud holds a different island, the game asks which one to keep.

## Songs

Put audio files, and optional `.lrc` lyric files, in `public/songs`. See [the notes there](public/songs/README.md). Players can also add songs from their own device in the jukebox. Those stay on the device.

## Run it

```bash
npm install
```

```bash
npm run dev
```

## Run the cloud part

Saving to the cloud and visiting use [Convex](https://convex.dev). Without a `VITE_CONVEX_URL`, the game builds and plays without them. To run a backend on this machine, with no account:

```bash
CONVEX_AGENT_MODE=anonymous npx convex dev
```

Google login needs `SITE_URL`, `AUTH_GOOGLE_CLIENT_ID` and `AUTH_GOOGLE_CLIENT_SECRET` set on the backend with `npx convex env set`. With the backend and `npm run dev` both running, this plays through visits and cloud saves with four players:

```bash
npm run visits
```

[docs/cloud.md](docs/cloud.md) covers the live backend.

## iPhone app

`ios` holds a landscape iPhone app with the whole game inside, so it opens offline. `npm run ios` builds the game into it (needs Node 24). [docs/ios.md](docs/ios.md) has the steps for TestFlight.

## Checks

| Command | What it does |
| --- | --- |
| `npm test` | Tests the village rules |
| `npm run playtest` | A bot plays every feature against the dev server |
| `npm run speed` | Times every frame with all 14 characters. 99% must finish within 8.33 ms. Run it before a release |
| `npm run speed -- --headed=1` | Counts missed screen refreshes in a visible window |
| `npm run profile` | Lists what each frame spends its time and memory on |
| `npm run hushfall` | A bot plays Hushfall and prints its frame times |
| `npm run budget` | Checks draw calls, triangles and download size. Runs on every push |

`playtest`, `speed` and `profile` need Google Chrome and `npm run dev` running.

## Character art

The MINITEEN are drawn in `hushfall/art/vector`. `npm run hushfall:sprites` renders them for Hushfall, then `npm run characters` makes the island's versions with their resting and talking faces.

The pets in `public/pets` come from the Pet Village game. `node tools/sync_pets.mjs <path to pet-village>` rounds and shades its sprites and writes them here. The seven Tamagotchi pets use pixel sprites instead: `python3 tools/pack_sprites.py <folder>`. Cinnamoroll is cut from one picture with `python3 tools/cut_sheet.py <picture>`.

The terms used in the code are in [CONTEXT.md](CONTEXT.md), and the main decisions are in [docs/adr](docs/adr).

## Saves

The island is saved in the browser. The game keeps the last good copy as a backup, and only one tab can save at a time. Settings can save the island to a file or load one.

## Rights

The MINITEEN characters belong to their owners and are used here under licence. They are not covered by any licence to reuse this code.
