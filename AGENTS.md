# AGENTS.md: working on Timmy

Notes for AI agents and new helpers. The README (in Dutch) says what the game is; this file says what you cannot see straight from the code.

## What this is

A platform game in the browser: help **Timmy** find coloured keys, open locks of the same colour and go through numbered doors to other rooms. No code locks, nothing to remember. Big levels that scroll both ways, with lots of height.

- **Plain HTML, CSS and JavaScript with canvas.** No build, no framework, no runtime dependencies. Everything is drawn in code; there are no images.
- **English (en-GB) and Dutch (nl-NL).** Every text the player sees is `T("English", "Nederlands")` (`js/i18n.js`). Dutch browsers start in Dutch; `?lang=en|nl` or the buttons on the title screen choose and remember.
- **Original work.** The game has the feel of 1990s keycard platformers, but it never copies another game's name, characters, art, music or levels.
- `package.json` only holds scripts (`npm start`, `npm run check`, `npm run build`); there are no dependencies.
- **Licence: GPL-3.0** (`LICENSE`). The title screen links to the source code and the licence (`#srcLink`, `#licLink`), and a comment at the top of `index.html` says the same.
- Published as a static site on **GitHub Pages** (`.github/workflows/pages.yml`).

## Map

| Path | What |
|---|---|
| `index.html` | The canvas, the HUD (`#hud`: hearts, gems, four key slots, room name, pause), touch buttons (`#touch`), the title screen (`#title`) and the card (`#card`, for pause and level complete). Loads the scripts in this order: `i18n`, `levels`, `audio`, `game`, `draw`, `main` (one shared scope: every top-level name must be unique) |
| `css/game.css` | All styles, tokens on `:root`. `[hidden] { display: none !important; }` must stay |
| `js/levels.js` | `LEVELS`: each level has `name`, `start` (the room with `@`) and `rooms`, each room `name`, `theme` and `map` (rows of characters, see the legend at the top). Also exported for node (`tools/check.js`) |
| `js/audio.js` | `tone()` and `SFX` (Web Audio, no files), `muted` (`localStorage['timmy-mute']`) |
| `js/game.js` | State (`G` the level, `R` the room, `P` Timmy, `mode`, `cam`), `buildRoom()`, `cell()`, `isSolid()`, `startLevel()`, `enterRoom()`, physics (`step()`, `stepWalk()`, `stepClimb()`, `moveX()`/`moveY()`), locks (`touchLock()`, `openLock()`), enemies, doors (`useDoor()`, the fade) |
| `js/draw.js` | All drawing: `resize()`, `THEMES`, `roomCache()` (back wall, wall decorations, tree crowns, tiles, ground decorations, once per room), skies and parallax layers, animated things (`room.anim`: torches, candles, lanterns, glints, glows), doors, the exit portal, gems, keys, enemies, Timmy (`drawPlayer()`), `render()` and `present()` |
| `js/main.js` | Input (keyboard, touch, controller), menus, the HUD (`onHud`), saving (`localStorage['timmy']`: `{ unlocked, best }`), `finishLevel`, the loop |
| `tools/check.js` | Checks every level with the real jumps (see below). Run it after every level change |
| `tools/serve.js` | A tiny static server for `npm start` |
| `tools/build-site.js` | Copies the game (`index.html`, `LICENSE`, `css/`, `js/`) into `_site/` for GitHub Pages. A new top-level file or folder the game needs goes in its `FILES` and in the `paths` of `.github/workflows/pages.yml` |
| `.github/workflows/` | `pages.yml` (*Publish the game*: checks the levels, builds and deploys to GitHub Pages on a push to `main`) and `check.yml` (*Check the levels* on every pull request) |

## How it fits together

- **Pixels:** the game is drawn 1:1 into a small buffer (`buf`, about 360 px high, `view()` gives its size) and scaled up by a whole number with nearest-neighbour (`present()`), so every frame has crisp, chunky pixels. Round positions to whole pixels before drawing sprites. Text in the canvas is drawn in the buffer too.
- **A fixed time step** of 1/60 s (`step()`), drawn with interpolation for Timmy and the camera. `render()` must not change game state (the title screen's camera tour is the one exception: it runs only while `mode === "title"`).
- **Input:** held keys in `held`, one-shot presses in `edges` (cleared every step).
- **Physics** (the same feel as TripScouts): gravity 0.55 (1.1 when jump is released while rising), jump −11.6, walk 4.4, run 6.2, coyote time 7 steps, jump buffer 8. You jump just over **3 tiles up** and about **4 across**. ↑ at a door goes through; ↑/↓ at a ladder climbs; the top of a ladder is a plank; ↓ on a plank drops through it (`P.drop`).
- **Doors:** two doors with the same digit in a level are linked, also across rooms. Going through one fades out, moves Timmy to the other, and makes it the checkpoint (`G.check`). Spikes, a pit or losing all three hearts send Timmy back to the checkpoint; keys and gems stay.
- **Keys and locks:** keys are never used up, so a level can never get stuck. Touching a lock with its key opens the whole connected block of that colour (`openLock()`), then the room cache is redrawn (`R.dirty`).
- **Room state stays** when you leave a room: gems, keys, open locks and defeated enemies.
- **The room cache:** a room's tiles and decorations are drawn once into a canvas the size of the room. Decorations come from `hash(x, y)`, so they are always in the same place and never on a door, the exit or their neighbours. Anything that moves goes in `room.anim` and is drawn per frame.
- **Themes:** outdoors `forest` (day) and `castle` (night) with a sky and three parallax layers; indoors `wood`, `cave`, `tower`, `dungeon` and `hall` with a back wall. A new theme needs an entry in `THEMES` with a `kind` (`earth`, `rock`, `plank`, `brick`), a `cap`, colours, a `spike` look and a `sky` or a `back`.

## Making levels

- Draw the room in `js/levels.js`. Rules: jump at most 3 tiles up and 4 across; every door digit exactly twice per level; one `@` in the start room; at least one `X`.
- **Always run `npm run check`.** It searches from the start, through doors and locks (collecting keys as it goes), and fails if a key or the exit cannot be reached or a door has no partner. It warns about gems you can never reach or touch mid-jump.
- Put a lock where you cannot jump over it (a ceiling above it) and a key where you have to explore to find it.

## Before every pull request

- `npm run check` passes.
- Play what you changed in the browser (`npm start`), on a computer size and a phone size (740×360), in English and Dutch, with no errors in the console.
- New texts in English and Dutch.
- This file updated when you change how the game works.

## Workflow

Never push directly to `main` after the first commit: every change goes through a branch and a pull request, and the owner reviews and merges.
