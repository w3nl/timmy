# Timmy: blueprint and pull-request agreements

## What Timmy stands for

Timmy is an original 2D platform game about exploring and finding routes. The player collects coloured keys, opens locks, explores linked rooms and uses the tools they find to get further. Doors have no visible numbers: the player finds out which rooms belong together.

The foundations:

- Exploring and trying things out are more fun than remembering codes.
- Challenges are fair: a tool you need lies earlier in the same level; secret places are optional.
- The controls and rules are clear on a computer, on a phone and with a controller.
- Timmy, the music, the sounds and the levels are our own work. Use no names, characters, images, music or levels from other games.

## The game's basics

- The world map lets you choose which level to play; the levels of a land are open from the start.
- The map tells one continuous, bilingual quest for the lighthouse lens and names the Old Lands and the windy highlands. The story hints per level make sense on their own, so the levels within a region stay playable in any order.
- The world map also shows progress without text: for finished levels the mine lamp burns and the mill and the factory machine turn; after all the levels the lighthouse shines again.
- Story hints in levels are short and sparse: use the existing robot tips where you can, and avoid compulsory conversations or long dialogues.
- Three optional journal pages lie in secret places; pages you found can be read again later and travel with save games.
- Every level is made of linked rooms. You can jump, climb, slide or crawl, fall, dodge or beat creatures and collect gems. In open places Timmy turns his head and eyes to look up or down; the camera then moves at most four tiles and stays inside the room. After standing still for a while Timmy sits down.
- Keys stay with you during the level. Door links stay numbered in the level data, but no digits show on the doors.
- Timmy has three hearts. Creatures and falling icicles cost a heart. Spikes cost one at once and one more every half-second of unbroken contact. A fall into a pit costs a heart; after a short shake and a message you go back to the checkpoint. After losing all your hearts you go back too; keys and gems are kept.
- The umbrella, the grappling hook and the flashlight open different routes. Every level can be played with only the tools you can find in it.
- Secret places and hidden content are extras. A level has at most three secret places.
- Progress is kept locally. Save games can be copied, downloaded and imported on their own.

## Level design: snug, with height you use

- Every level has its own layout and charm. Do not repeat a fixed pattern between levels, such as three locks in a row at the end; spread locks, keys and levers over different routes.
- Height is welcome, but only when you can use it: plateaus, stairs of ledges, ladders, ropes, lifts and corridors above each other, sometimes almost a maze. Avoid tall, bare, empty indoor spaces.
- Indoor spaces are snug, like the corridors in classic platform games: the ceiling lies a few tiles above the highest point you can reach. If a room is lower than the screen, the wall of rock or wood fills the rest of it; the camera stays inside the room.
- Fill unreachable air only downwards from the ceiling: that way no new floor ever appears that lets you skip a challenge. `npm run check` must find as many reachable cells afterwards as before.
- Outdoors the sky may stay open, but there too differences in height belong to the route: hills, trees, isles and plateaus.

## Technical basics

- The website is plain HTML, CSS and JavaScript with canvas; there are no runtime dependencies or external images. The pixel world is drawn in code.
- The simulation uses a fixed step of 60 times a second. Rendering uses interpolation; `render()` does not change the game state.
- `js/levels.js` is the source for levels. The SVG floorplans in `docs/level-maps/` are generated: run `npm run maps` after changing levels.
- Player texts are bilingual, English and Dutch, and go through `T("English", "Nederlands")` in `js/i18n.js`. The repository's own notes (this file, the README, `AGENTS.md` and the other docs) are in English (en-GB); only texts meant for Dutch players, such as the Dutch store listings and privacy policy, are in Dutch too.
- The website works offline (only *Play together* needs a connection). Android, Chrome and Linux package the same game files; platform code stays as small as possible.
- The working agreements and the file map are in [`AGENTS.md`](../AGENTS.md); the level characters and checks are in [`README.md`](../README.md).
- Store copy, categories and artwork for Android, Chrome and Linux are in [`store-listings.md`](store-listings.md).

## What belongs in a pull request

A PR describes what changes, why, how it was checked and what known limits there are. Keep changes focused and commit no secrets, local builds or unrelated files.

### Tests and checking by hand

- Level changes: `npm run check`; when you change level routes, run `ORDERED=1 npm run check` too.
- Check the right build for the parts you changed, for example `npm run build` or `npm run build:chrome`. The Android, Chrome and Linux workflows check their own package.
- Play visible or interactive changes in the browser. Check at least a desktop size and 740×360; check an upright phone screen too when the layout is affected.
- Check English and Dutch when text, the language choice or text layout changes. The browser console should show no errors.
- When the game files change, raise `CACHE` in `sw.js` and `GAME_VERSION` in `js/settings.js` together. Keep the copy lists and workflow paths up to date too when new game files are needed.

### Screenshots

- For a PR with a visible or gameplay change, add at least one screenshot of the result to `docs/screenshots/` and link it in the PR description.
- For changes to an existing screen layout: show the relevant desktop and phone views. For changed translated text: show the relevant languages when that is needed to judge the layout.
- Screenshots must show the real game, with enough context to understand the change. For animations or timing, add a short explanation or recording as well; a screenshot alone proves nothing about time passing.
- Documentation or infrastructure changes without a visible result in the game need no screenshots.

### PR description

Use for example this layout:

```text
## What changes?
## Checks
## Screenshots
```

All changes go through a branch and a PR; do not push straight to `main`. Let the owner review and merge the PR.

### Review comments (Tessl and other AI reviews too)

- Treat every automated or human review comment as a hypothesis, not as an order to accept or reject blindly.
- Trace the claim back to the current code and reproduce the behaviour or risk where that is practical.
- Fix valid, in-scope findings with the smallest reliable change and a check that shows the problem.
- If a finding is wrong or does not apply, reply with the concrete code path or test evidence; do not ignore the comment silently and make no speculative changes.
- Keep review fixes to the problem and the behaviour the PR changes.

This follows the critical review approach of the [TripScouts blueprint](https://github.com/w3nl/tripscouts/blob/main/docs/blueprint.md), adapted to Timmy's own way of working.
