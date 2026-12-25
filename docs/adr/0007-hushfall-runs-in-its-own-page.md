# Hushfall runs in its own page

Hushfall was a finished game with its own renderer, controls, sound and save before it became an Arcade Cabinet. It stays a separate page in the same build, opened in a full-screen frame, instead of being merged into the island's scene. The island stops drawing while it is open. `hushfall/src/cabinet.ts` and `src/hushfall.ts` are the only two files that know about each other: the island says who is playing, and Hushfall says how far the run got.

Nothing of it downloads until the Player opens the Cabinet, so the island's download budget does not count it. It has a limit of its own.
