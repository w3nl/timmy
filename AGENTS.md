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
| `index.html` | The canvas, the HUD (`#hud`: hearts, gems, four key slots, room name, pause), touch buttons (`#touch`), the title screen (`#title`) and the card (`#card`, for pause and level complete). the settings (`#settings`), the FPS counter (`#fps`), the card (`#card`, for pause and level complete). Loads the scripts in this order: `i18n`, `levels`, `audio`, `music`, `ambience`, `voice`, `game`, `draw`, `settings`, `help`, `main` (one shared scope: every top-level name must be unique; code that runs while loading may only use earlier files) |
| `css/game.css` | All styles, tokens on `:root`. `[hidden] { display: none !important; }` must stay |
| `js/levels.js` | `LEVELS`: each level has `name`, `start` (the room with `@`) and `rooms`, each room `name`, `theme` and `map` (rows of characters, see the legend at the top). Also exported for node (`tools/check.js`) |
| `js/audio.js` | The sound channels: `SOUND` (`effects`, `music`, `ambience`, `voices`, each `{ on, vol }`, saved in `localStorage['timmy-sound']`; effects on, the rest off by default), `BUS` (a gain node per channel, so a volume change is heard at once), `setSound()`, `unlockAudio()` (the AudioContext starts after the first key or tap), `tone()`, `hiss()` (filtered noise) and `SFX` |
| `js/music.js` | Background music: an original looping tune per theme (`MUSIC_THEMES`: scale steps per eighth note and a bass note per bar, some with an echo), scheduled a little ahead (`musicTick()`). `musicFollow()` follows the room on screen, also behind the title menu |
| `js/ambience.js` | Background sounds per theme (`AMB`): a bed of filtered noise and events now and then (birds, a woodpecker, owls, crickets, drips, creaks, crackling torches, chains, a far bell). `ambFollow()` |
| `js/voice.js` | Voices with the browser's own speech (`speak()`, `stopSpeaking()`): Timmy says the keys he finds, a locked door, ouch, the level name and when he is done, in the game's language, a little higher like a kid. `CAN_SPEAK` hides the voices row where the browser cannot speak |
| `js/settings.js` | `GAME_VERSION`, the settings screen (`openSettings(from)`, `closeSettings()`, `buildSettings()`): sound (a switch and a slider per channel), language, picture (zoom: `viewZoom`, `localStorage['timmy-zoom']`; FPS: `localStorage['timmy-fps']`), installing (`beforeinstallprompt`, iPhone/iPad hint, the service worker), `soundFollow()` (music, ambience and voices follow the screen), `countFps()` |
| `js/game.js` | State (`G` the level, `R` the room, `P` Timmy, `mode`, `cam`), `buildRoom()`, `cell()`, `isSolid()`, `startLevel()`, `enterRoom()`, physics (`step()`, `stepWalk()`, `stepClimb()`, `moveX()`/`moveY()`), locks (`touchLock()`, `openLock()`), enemies, doors (`useDoor()`, the fade) |
| `js/draw.js` | All drawing: `resize()`, `THEMES`, `roomCache()` (back wall, wall decorations, tree crowns, tiles, ground decorations, once per room), skies and parallax layers, animated things (`room.anim`: torches, candles, lanterns, glints, glows), doors, the exit portal, gems, keys, enemies, Timmy (`drawPlayer()`), `render()` and `present()` |
| `js/main.js` | Input (keyboard, touch, controller), menus, the HUD (`onHud`), saving (`localStorage['timmy']`: `{ unlocked, best }`; also `timmy-lang`, `timmy-sound`, `timmy-zoom`, `timmy-fps`, every access in try/catch), `finishLevel`, the loop |
| `tools/check.js` | Checks every level with the real jumps (see below). Run it after every level change |
| `tools/serve.js` | A tiny static server for `npm start` |
| `sw.js`, `manifest.webmanifest`, `icons/` | The web app: installable and playable offline. The service worker is network first with the cache as a fallback (`CACHE`, `CORE`). The icons are made by `tools/icons.js` (needs Playwright) from the game's own drawing of Timmy |
| `tools/build-site.js` | Copies the game (`index.html`, `LICENSE`, `manifest.webmanifest`, `sw.js`, `css/`, `js/`, `icons/`) into `_site/` for GitHub Pages. A new top-level file or folder the game needs goes in its `FILES` and in the `paths` of `.github/workflows/pages.yml` |
| `.github/workflows/` | `pages.yml` (*Publish the game*: checks the levels, builds and deploys to GitHub Pages on a push to `main`) and `check.yml` (*Check the levels* on every pull request) |

## How it fits together

- **Pixels:** the game is drawn 1:1 into a small buffer (`buf`, about 360 px high, `view()` gives its size) and scaled up by a whole number with nearest-neighbour (`present()`), so every frame has crisp, chunky pixels. Round positions to whole pixels before drawing sprites. Text in the canvas is drawn in the buffer too.
- **A fixed time step** of 1/60 s (`step()`), drawn with interpolation for Timmy and the camera. `render()` must not change game state (the title screen's camera tour is the one exception: it runs only while `mode === "title"`).
- **Input:** held keys in `held`, one-shot presses in `edges` (cleared every step). A menu (the wheel, pause, settings) clears `held`; back in the game `syncHeld()` sets it again from what is still down (`keysDown` on the keyboard, `padPrev` on the controller, pressed touch buttons), so a button held through a menu keeps working, without repeating one-shot presses. Keys that open or close a menu (Tab, Q, Escape, P, and the confirm keys in the wheel) ignore the browser's key repeat (`e.repeat`), so holding one never flips a menu open and shut.
- **Physics** (`PHYS`, the feel of TripScouts): gravity 0.55 (1.1 when jump is released while rising), jump −11.6, coyote time 7 steps, jump buffer 8. **Walk 3.3, run 4.8** (slower than TripScouts: the view shows fewer, bigger tiles, so the same speed looked hasty). **A run-up:** keep walking the same way on the ground and Timmy speeds up by himself from walking to running in about a second (`P.runup`, `RUNUP`, `runFactor()`), leaning forward with dust at his heels; a jump keeps that speed, so it carries further (about 4.5 tiles from walking, 6.5 with a run-up on flat ground). Turning, stopping, bumping into something, sliding, climbing or the hook start it again. Run at once with Shift or X (B or X on a controller), or tap a direction twice and hold it (`P.dash`). Speed never goes past the top speed (above it, after running, it eases back). You jump just over **3 tiles up**; across about 4 tiles on a flat jump, 3 when you also climb 2, 2 when you climb 3. ↑ at a door goes through; ↑/↓ at a ladder climbs; the top of a ladder is a plank.
- **↓ (or ▼):** while walking a **belly slide** (`P.slide`, 50 steps, `PHYS.slide` 5.4, slows down by itself; ← → do nothing): it knocks creatures over without hurting you, but spikes and pits still count; a wall or a jump ends it, and a jump from a slide is no longer than a normal jump. Standing still on a plank, ↓ drops you through it (`P.drop`).
- **Creatures come for you** (`chase()` in `game.js`): within about 6 tiles and at about the same height (bats: 5 tiles up or down) a creature turns towards you and goes 1.4× its own pace, with a sound when it spots you (`SFX.spot`: a grumble or a squeak, never two at once). At a wall, an edge or spikes a beetle waits instead of turning; it never jumps after you. A bat also sinks or rises slowly to your height, never into a wall. Further away, or while you blink after a hit, they wander again.
- **Doors:** two doors with the same digit in a level are linked, also across rooms. Going through one fades out, moves Timmy to the other, and makes it the checkpoint (`G.check`). Spikes, a pit or losing all three hearts send Timmy back to the checkpoint; keys and gems stay.
- **Tools** (`TOOLS`, `TOOL_ORDER`, `owned`, `tool` in `game.js`): Timmy finds them in the levels (`u` the umbrella, `h` the grappling hook in the map) and keeps them for good (`save.tools`, `save.tool`; a tool already owned is not shown again in a level). One is in his hand at a time; the tool wheel (`openWheel()` in `main.js`, mode `"wheel"`: the game waits) chooses it: Tab or Q, LB on a controller, hold 🧰 on a touch screen, or click the tool in the top bar; 1–3 choose directly and RB takes the next one. The tool button is C, E or F, Y on a controller, 🧰 on a touch screen.
  - **Umbrella:** hold jump (or the tool button) while falling and Timmy floats down at `PHYS.glide` (1.5 px per step), so he gets about twice as far across, and further still from high up (`P.glide`, drawn open above his head).
  - **Grappling hook:** `hookTarget()` picks the nearest ring (`+`, `R.rings`) within `HOOK_RANGE` (7) tiles, not below his hand, not behind him, with nothing solid in between; a dashed circle shows it. The tool button fires the rope (`fireHook()`, `P.hook`: `fly`, `pull`, `hang`; without a ring `miss`, it flies out and back). He is pulled up and hangs with his hands at the ring; jump lets go with a full jump (so you can hook the next ring in the air), ↓ or the tool button drops him. **On the ground the hook can also catch a creature** in front of him within 5 tiles (`catchTarget()`; `hookAim()` takes the nearer of a creature and a ring, but always a ring in the air or while hanging): the rope loops round it (`P.hook.phase` `"catch"`, `e.caught`), it gets dizzy and fades away, never hurt.
  - A new tool needs a letter, a `TOOLS` entry, an icon, its drawing, and its moves in `tools/check.js`.
- **Friends** (`FRIENDS`, `stepFriends()` in `game.js`; `drawSpring()`, `drawJelly()`, `drawCaterpillar()`, `drawRobot()`, `drawBird()` in `draw.js`): cute and harmless, in the spirit of the classic platformers but our own.
  - `*` **spring mushroom** (solid; `R.springs`): land on it and `bounce()` throws you up (`FRIENDS.bounce` −12.5, or −15.5 when you hold jump: about 6.8 tiles); it squashes and has a sleepy smile.
  - `j` **bouncy jelly** (`R.friends`, kind `j`): hops up and down in place (`FRIENDS.hop` steps, `hopHigh` 3 tiles). Land on it and it throws you up, more while it rises; from the side it gently pushes you away, it never hurts.
  - `c` **caterpillar**: inches along (it only moves while it stretches), turns at edges and spikes; within 2.5 tiles it looks up at you and a heart pops up now and then (`SFX.coo`).
  - `n` **little robot**: its eyes on its screen face follow Timmy; within 7 tiles it rolls up to you (waits at an edge), within 3 it waves its claw, its eyes smile, and it shows a speech bubble (`speechBubble()`) with the room's tip (`talk` in the room, one per `n` in order), and says it once with the voices on.
  - **Sharp text:** speech bubbles and floating texts are not drawn in the small pixel buffer but queued (`OVERLAY`) and drawn after the picture is scaled up (`drawOverlay()` after `present()`), on the full-size canvas at the screen's own resolution.
  - **Birds** have no letter: `buildRoom()` puts a few on the forest grass (`R.birds`). They peck, fly off chirping when you come within 3.5 tiles, and come back after a while when you are gone.
  - The level check treats `*` and `j` as a bouncer you can stand on that throws you `BOUNCE_UP` (6) tiles up.
- **Depth** (`topFace()`, `sideFace()`, `plankFace()`, `DX`/`DY` in `draw.js`): every surface you can stand on shows its top (`DY` 14 px back, `DX` 9 px right, an oblique view like the classic platformers) and every block its right side. In the forest a sandy path runs along the grass; stone has joints; locks show coloured tops and sides. The faces are drawn into the air before the tiles, so a tile always covers them. Everything that stands on a surface is drawn 6 px higher (`render()`) and decorations 7 px higher (`topDecor()`), so it stands in the middle of the top face, not on its front edge. The background has cottages with a side wall, a roof and smoke (`cottage()`), and the night castles are blocks with a side and a top (`nightBlock()`).
- **Keys and locks:** keys are never used up, so a level can never get stuck. Touching a lock with its key opens the whole connected block of that colour (`openLock()`), then the room cache is redrawn (`R.dirty`).
- **Sound:** four channels with their own switch and volume (see `js/audio.js`). Music and ambience follow the room on screen (`soundFollow()` from `setScreen()` and `enterRoom()`) and stop when the page is hidden. A new theme needs a tune in `MUSIC_THEMES` and sounds in `AMB`.
- **Controls screen** (`js/help.js`, `#help`, mode `"help"`): every button for the keyboard, a controller and a touch screen, the tools and the creatures, opened with *🎮 Controls* on the title screen and in the pause card. The section of the device you last used comes first (`lastDevice`). ↑ ↓ scroll it, Escape/B goes back. A new button or tool goes in it too.
- **Settings:** a button or a slider for everything, so it works with only a keyboard or a controller: ↑ ↓ move between them, ← → change a focused slider (else move), Enter/A presses, Escape/B goes back (to the title or the pause card, where it came from). Check it at 960×540, 740×360 (two columns there) and an upright phone, in Dutch too.
- **Room state stays** when you leave a room: gems, keys, open locks and defeated enemies.
- **The room cache:** a room's tiles and decorations are drawn once into a canvas the size of the room. Decorations come from `hash(x, y)`, so they are always in the same place and never on a door, the exit or their neighbours. Anything that moves goes in `room.anim` and is drawn per frame.
- **Themes:** outdoors `forest` (day) and `castle` (night) with a sky and three parallax layers; indoors `wood`, `cave`, `tower`, `dungeon` and `hall` with a back wall. A new theme needs an entry in `THEMES` with a `kind` (`earth`, `rock`, `plank`, `brick`), a `cap`, colours, a `spike` look and a `sky` or a `back`.

## Making levels

- Draw the room in `js/levels.js`. Rules: jump at most 3 tiles up and 4 across; every door digit exactly twice per level; one `@` in the start room; at least one `X`.
- **Always run `npm run check`.** It searches from the start with the real jumps (`UP`, `ACROSS` per height), with the tools Timmy has (from earlier levels, or found in this one: floating with the umbrella, hooking rings within 6.5 tiles), through doors and locks (collecting keys and tools as it goes), and fails if a key or the exit cannot be reached or a door has no partner. It warns about gems you can never reach or touch mid-jump.
- It also says which tools a level **needs**: without that tool the exit cannot be reached, even with a skilled player's longest running jumps (the `generous` search). A tool gap must be clearly too far without it: for the umbrella a gap at the same height of about 8 tiles (a running jump gets 6), for the hook a ring where no plank is in reach.
- Level 1 needs the umbrella (found in the oak; the red key lies on a ledge across the cave that you can only float to). Level 2 needs the grappling hook (found on the battlements of the courtyard; the climb to the exit in the great hall goes by three rings).
- Friends make a room come alive: a little robot with a tip near the start of a room, caterpillars on quiet ground, a spring mushroom or a jelly to reach a stash of gems up high.
- Put a lock where you cannot jump over it (a ceiling above it) and a key where you have to explore to find it.

## Before every pull request

- `npm run check` passes.
- `CACHE` in `sw.js` and `GAME_VERSION` in `js/settings.js` raised together; new files in `index.html`, `CORE` in `sw.js` and `FILES` in `tools/build-site.js`.
- Play what you changed in the browser (`npm start`), on a computer size and a phone size (740×360), in English and Dutch, with no errors in the console.
- New texts in English and Dutch.
- This file updated when you change how the game works.

## Workflow

Never push directly to `main` after the first commit: every change goes through a branch and a pull request, and the owner reviews and merges.
