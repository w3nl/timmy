# Timmy

A platform game in the browser. You help **Timmy**, an explorer with an orange beanie, a green coat and a yellow backpack. You look for **keys**, open **locks** of the same colour and go through **doors** to other rooms. There are no codes to remember.

The game itself is in English and Dutch; this README and the other notes in the repository are in English (en-GB).

**The story:** a strange storm full of ash has put out the lighthouse in Sunny Bay. Timmy sets out to light it again and to find out where the ash storm came from. The trail leads by the lens from the toy factory, a star map, the sugar bell and the sea monster to a volcano far in the south, where a lava giant has woken up. A new game starts with a short **intro**: the storm, the lighthouse going out and Timmy setting off (you can always skip it; at Timmy's home on the world map you can watch it again). Whoever beats the lava giant gets an **end scene**: the volcano falls quiet, the sea monster carries Timmy home and the lighthouse shines again, followed by how much of everything you found. See [`docs/story.md`](docs/story.md) for the whole storyline and [`docs/statistics.md`](docs/statistics.md) for the game in numbers (24 levels, 110 rooms, 4000 gems, 72 secret places; update it with `npm run stats`).

▶ [Watch the promo video on YouTube](https://www.youtube.com/watch?v=A3Ps9a6_drY).

- **A world map:** Timmy walks past his home, the oak, the castle, the mine and the mountain hut. The old bridge opens once all four levels of the Old Lands have a flag. Beyond it lie the windy highlands with the windmill, the sunny bay and the toy factory. After those three levels the sea crossing opens to the **Amber Lands**: choose your own route to the misty forest, the ruins, the observatory or the reedwater marsh. Once those four are done, the candy-cane gate over the chocolate river opens to the **Sweet Lands**: the candy woods, the funfair, the dollhouse and the toy train. With the diving gear from the reedwater marsh, the diving dock by the lighthouse opens: across a wide open sea in the south of the map lies the **Underwater Realm**. Past the sea monster's lair lie the **Volcano Isles**: four levels round the island, and behind the fire gate the heart of the volcano. Follow the paths in the four directions and start a level with Enter or jump. Finish a level and a flag goes up, and the panel shows your best score.
- **Big levels with height:** the camera follows you sideways and up and down. Rooms can be as wide and tall as you like (a tower of 50 rows, a forest of more than 200 columns). Every level is long, with one more big space at the end: the treetops, the battlements, the crystal halls, the ridge, the cloud bridge or the long pier.
- **Doors to other rooms:** two doors with the same digit belong together. Stand in front of a door and press ↑. That gives a level extra rooms: inside a tree, a cave under the forest, a cellar under the castle.
- **Keys and locks:** the keys are red, green, blue and yellow. A lock is a wall of blocks in that colour. Walk into it with the right key and it disappears. You keep your keys for the whole level, so you can never get yourself stuck.
- Gems to collect, and spikes, ladders and planks (stand still and press ↓ to drop through).
- **Sliding:** walk and press ↓, and Timmy slides forward on his belly, chin up and looking ahead, and knocks beetles and bats over.
- **Creatures come for you:** beetles and bats that see you come your way (jump on them or slide into them).
- **The dark:** in the dark mine (level 3) you only see what is lit. With the **flashlight** you shine ahead (↑ ↓ to aim): in its light hidden gems and a hidden door appear, and bats fly off. Light switches turn on the lamps in a room, and a lever opens a gate in another room. In the deep shaft you climb up by ropes and a lift cage; the lever there opens a hatch for a quick way back.
- **Snow and ice:** in the frosty peaks (level 4) it snows. Blue **ice** is slippery: Timmy slides on a little when you let go, and turning round is slow. And just as in TripScouts, **icicles** can fall: stand under one and it shakes for a moment, then falls (a heart less if you stay put). If an icicle falls on a beetle or bat, that creature is beaten. With a mountain hut, an ice cave, a frozen waterfall and a long ridge to the summit. In the valley and on the ridge you fall into **glacier crevasses** and climb out by ice ledges.
- **Clouds and wind:** in the cloud isles (level 5) you jump from isle to isle at sunset. **Sleepy clouds** carry you, but stand on one too long and it wobbles and puffs away (it comes back later). In **rising air** your umbrella carries you up, also in the whirlwind, a tower of air currents. Inside the windmill the big wooden cogs stand still: find the **lever**, pull it and the cogs mesh, the mill turns again and the sack hoist takes you up to the red key.
- **Sea and beach:** in the sunny bay (level 6) you walk along a sunny beach with palm trees, shells and sandcastles, through a shipwreck with portholes (high in the ship you see the horizon with a little sailboat, low down the waves slap against the glass) and a captain's cabin, a sea cave and along a long pier to the lighthouse, high on the rocks. **Rafts** sail to and fro over the water (sometimes even under a high jetty; jetties stand on piles in the water) and **lifts** go up and down: step on and you ride along. But do not stand under a lift that is coming down: you get squashed (a heart less, back to the last door). Fall into **deep water** and Timmy swims for a while: paddle to the bank, a plank or a raft and jump out. Lie still too long and he runs out of breath and sinks (a heart less), and you start again at the last door.
- **The toy factory:** in level 7 **conveyor belts** carry you the way their yellow arrows point: walk with one and you go faster, walk against it and you go slower. Sometimes they carry you towards spikes, so jump in time. A **jack-in-the-box** throws you up high. Inside you see steel cogs, pipes and shelves full of teddy bears, blocks, balls and toy cars. At the end you climb five floors up the assembly tower, with belts, jack-in-the-boxes, a lift and a rope.
- **The Amber Lands:** each level turns on one idea. In the misty autumn forest you see the path close to Timmy, but further off the view is hazy; with the umbrella you let the wind lift you into the branches and you climb inside a hollow oak. In the forgotten ruins you swing with the grappling hook from ring to ring over ditches and between pillars, and only the hook gets you back up out of a sunken vault. At the observatory the flashlight finds hidden gems and a hidden door in the dark dome, under the great telescope. In the reedwater marsh, with tall reeds, bulrushes and water lilies, you sail on rafts, little frogs hop at you, and a big bog toad lives in its own pool: it crouches and leaps at you so the ground shakes, and shoots its tongue out at you, slanting upwards. Jump on its back three times. Behind the path each theme is clear to see: tall autumn trees in the mist, broken columns, arches and an old aqueduct, domes with telescopes and radio dishes, and weeping willows by the pond with reeds and water lilies. The toad leaps with its legs spread wide, blinks, croaks with a puffed-out throat and unrolls its sticky tongue from its mouth. Each level has three well-hidden secret places. A trail of star signs links the four places.
- **The Sweet Lands:** behind the candy-cane gate lies a land of sweets and toys. In the **candy woods** (level 12) giant lollipops and candy canes stand tall, a chocolate river flows and you float with the umbrella over fields of candy spikes and on the wind up to the candy-floss heights; inside you bake along in the gingerbread bakery full of sweet jars. At the **funfair** (level 13) you swing in the evening with the grappling hook along crossbeams over ditches, between the Ferris wheel, the carousel and the big top, through a funhouse with moving floors and past a wooden roller coaster, under the fireworks. In the **dollhouse** (level 14) you climb from floor to floor, with the flashlight through a dark attic and a dark cellar where a door is hidden, to a tower of toy blocks in the nursery. On the **toy train** (level 15) you ride little trains over canyons full of candy spikes and over a high wafer viaduct above the chocolate, to the last stop. Each level has three secret places; once all four are done, the sugar bell rings.
- **The Underwater Realm:** in the reedwater marsh, by the big toad, lies the **diving gear**. With it Timmy dives in deep water and swims in every direction without running out of breath (not in chocolate). Under water he opens doors and pulls levers. At the **coral reef** (level 16) you swim among corals, crabs and pufferfish; in the **sunken city** (level 17) through streets, a temple and a tower; in the **deep trench** (level 18) through dark caves to a diving bell; and in the **sea monster's lair** (level 19) the great sea monster waits. Dodge its charge until it crashes into the rocks, then bop it on the head while it is dizzy. That takes three bops: after each one it swims off and charges again. Jellyfish always sting, so swim round them.
- **The Volcano Isles:** on the **jungle shore** (level 20) you swing with the grappling hook through the canopy and past an overgrown shrine; over the **lava rivers** (level 21) you float with the umbrella on the hot air; in the **crystal caverns** (level 22) your flashlight shines in the dark and **geysers** throw you up high (they rumble for a moment first); and in the **fire temple** (level 23) you ride stone slabs over the flowing **lava**, under **lavafalls** that pour down now and then. Lava is hot: touch it and you go back to the last door. In the **heart of the volcano** (level 24) the last boss waits: the great **lava giant**. It slams its fists on the ground, so a wave of fire rolls along the floor (jump over it), and throws glowing rocks. When its fists are stuck in the ground, jump on its head. Three times, and it cools to stone: then the volcano sleeps and a rainbow stands over the island.
- **Secret places:** each level has at most three places behind a fake wall, with extra gems or a heart. Look out for a tiny crack! The world map shows your best score for each level, such as `🚩 Done · 💎 29/36 · ✨ 1/3`.
- **Doing nothing for a while:** stand still and after a few seconds Timmy sits down, and then takes out his phone, in a level and on the world map. Leave the title screen alone for half a minute and the game plays itself in a short **demo**; a key or a tap brings you back.
- **Notes from the maker:** just like the makers of old platform games, Pieter Wigboldus left something of himself here and there, in seven secret places: a carving in the old oak, a brass plate, a sign, a star in the star catalogue, a box of old games, a lost coffee mug and a thank-you. Stand by it for a moment and you read what it says. And whoever types `pieter` on the title screen (or taps the title five times) finds one more secret.
- **The lighthouse keeper's journal:** a few secret places hold optional pages. Read the pages you found with **📜 Journal** on the title screen or in the pause menu; they travel with your save game.
- **Doors:** outdoors a door sits in a little round hill growing out of the ground, with stones round the door and a lit round window: a grassy hill in the forest and the sky, a mossy rock by the castle, a snowdrift in the snow, a dune by the sea. The hill stands behind the path, with a stone doorstep in front of it, and no flowers or mushrooms grow under or against it. Indoors and against a wall a door has a stone arch. Under every column of rising air stands a fan that blows the air up.
- **Friends:** spring mushrooms and bouncy jellies that throw you up high, caterpillars that show little hearts, birds that fly off chirping, and little robots that watch you, roll up to you and give you a tip (in a speech bubble with sharp text).
- **Depth:** you see the top of the ground and the planks and the side of blocks, a little from above, with a sandy path through the grass. A background with cottages and castles that also have a side and a roof.
- **Tools:** in the levels you find tools that Timmy keeps from then on. The **umbrella** (hold jump in the air to float; in the updraft in the treetops it carries you up) and the **grappling hook** (aim at a ring, a ring on a high ceiling or the iron eye under a wooden plank and press C: Timmy is pulled up and hangs from it, and one jump puts you on the plank; on the ground it also catches a creature, which wanders off dizzy). With the **tool wheel** (Tab or Q, LB on a controller, or hold 🧰) you choose what Timmy holds.
- **Playing together:** with **👥 Play together** two friends play a level at the same time, each on their own device (on the website and in the Android app; it needs an internet connection). Type your name, make a room and share the link or the code. You share the keys, gems, locks and tools, see each other walk (an arrow points the way when you are apart), and finish the level together: it counts for both. The plans for more are in [`docs/together.md`](docs/together.md).
- **Settings:** sound (effects, music, ambience and voices, each on or off with its own volume; the intro and the end scene have their own music, and with the voices on a storyteller reads them out), language, picture (zoom and FPS) and installing as an app.
- English and Dutch, keyboard, touch buttons and controller. Your progress is kept in `localStorage['timmy']`; with **💾 Save games** you can copy or download it and import it on another device. On Android you use the code.
- Plain HTML, CSS and JavaScript with canvas. No build, no dependencies but the library that connects two players (`vendor/`, MIT), everything drawn in code: into a small buffer about 360 pixels high that is scaled up by a whole number, for crisp, chunky pixels.

## Playing

```bash
npm start
```

Then open http://127.0.0.1:4190/. The game also works as a plain file (open `index.html`).

To reload automatically after changes to `index.html`, `js/` or `css/`:

```bash
npm run watch
```

Then open http://127.0.0.1:4190/.

**Online:** after every push to `main` the workflow *Publish the game* puts the game on GitHub Pages (`npm run build` makes the site in `_site/`). For that, set *Settings → Pages → Source* to *GitHub Actions* once.

**Controls** (in the game under *🎮 Controls*, on the title screen and in the pause menu): ← → walk (keep walking for a run-up: Timmy goes faster and jumps further; Shift, or tap twice and hold: run at once), Space/Z jump (hold longer = higher), ↑ use a door or climb a ladder or rope, ↓ slide while walking, drop through a plank while standing still, or climb down a ladder or rope, C use the tool, Tab tool wheel, Esc pause. Jump between ropes and hold ↑ to grab the next one. Also with a controller (A and LT jump, RT and Y use the tool, LB tool wheel, RB next tool) and with touch buttons.

## Apps

As with TripScouts, there are apps with the whole game inside, so it also works offline. GitHub Actions builds them on every change to the game:

- **Web app:** choose **📲 Play as an app** on the title screen or in the settings. Chrome and Edge can install the website on computers and Android; on iPhone/iPad use Share → Add to Home Screen. Firefox on Android offers a home screen option, Firefox on Windows a taskbar app; on Linux you can play in Firefox in the browser. After one visit online the game also works offline.
- **Android** (phone, tablet, Chromebook): install Timmy from [Google Play](https://play.google.com/store/apps/details?id=nl.w3nl.timmy). The workflow *Build the Android app* also makes `timmy.apk` and, with a fixed key, an `.aab`. See [docs/android.md](docs/android.md).
- **Chrome extension** (for Chrome on a computer or Chromebook): in the [Chrome Web Store](https://chromewebstore.google.com/detail/geiodhfefnpakphpbbllpiiplmffkfpp), also playable offline. `npm run build:chrome` makes `dist/timmy-chrome.zip`. See [docs/chrome-web-store.md](docs/chrome-web-store.md).
- **Edge extension:** the same zip as for Chrome, in Microsoft Edge Add-ons (in preparation). See [docs/edge-add-ons.md](docs/edge-add-ons.md).
- **Firefox extension:** in Firefox Add-ons (in preparation), also playable offline. `npm run build:firefox` makes `dist/timmy-firefox.zip`. See [docs/firefox-add-ons.md](docs/firefox-add-ons.md).
- **Linux:** install Timmy from the [Snap Store](https://snapcraft.io/timmy-game) or with `sudo snap install timmy-game`. The workflow *Build the Linux app* packages AMD64 as `timmy.snap` and ARM64 as `timmy-arm64.snap`. See [docs/linux.md](docs/linux.md).
- **Samsung TV** (2024 and newer, Tizen): a TV app, best with a controller (PS4, PS5, Xbox, Stadia), the remote works too. `npm run build:tizen` makes `dist/timmy-tizen.zip`. See [docs/samsung-tv.md](docs/samsung-tv.md).
- **Google TV / Android TV:** the Android app also runs on a TV, with a controller or the remote. See [docs/android.md](docs/android.md#google-tv).
- **Windows:** the web app in the Microsoft Store, packaged with PWABuilder (in preparation). See [docs/microsoft-store.md](docs/microsoft-store.md).
- **itch.io and CrazyGames:** play in the browser on [itch.io](https://w3news.itch.io/timmy) or on CrazyGames (in preparation). `npm run build:itch` and `npm run build:crazygames` make the zip; `npm run itch` and `npm run crazygames` make the covers and preview videos. See [docs/store-listings.md](docs/store-listings.md).

Progress can be separate per browser or app; move it across with **💾 Save games** when you need to. Ready-made save codes with all levels of a land done are in [`docs/saves/`](docs/saves/).

The game's design foundations and the agreements for pull requests are in the [blueprint](docs/blueprint.md).
Copy-ready store texts, categories and uploadable images are in [docs/store-listings.md](docs/store-listings.md).
The privacy policy for the website and apps is at [w3nl.github.io/timmy/privacy.html](https://w3nl.github.io/timmy/privacy.html).

## Making a level

Levels are in `js/levels.js`. Every level is made of rooms and every room is a drawing in characters:

| Character | Meaning |
|---|---|
| `#` | ground/wall (the theme decides how it looks) |
| `T` | tree trunk (solid wood) |
| `=` | plank: you only stand on it from above, ↓ drops through |
| `\|` | ladder (its top is a plank too) |
| `q` | climbing rope: climb up and down, jump to another rope |
| `^` | spikes: a heart at once, then one every half-second you stay on them; at no hearts back to the last door |
| `o` | gem |
| `r g b y` | key (red, green, blue, yellow) |
| `R G B Y` | lock in that colour |
| `1`–`9` | door. Exactly two per digit per level, and those two are linked |
| `X` | exit (↑) |
| `@` | start (one per level, in the room of `start`) |
| `w` / `v` | beetle (walks to and fro) / bat (flutters to and fro) |
| `f` / `m` | little frog (hops at you) / big bog toad (jump on it three times; shoots its tongue out when you come close) |
| `u` / `h` | the umbrella / the grappling hook (tools, Timmy keeps them) |
| `+` | a ring for the grappling hook |
| `*` / `j` | a spring mushroom / a bouncy jelly (throws you up high) |
| `l` | the flashlight (a tool) |
| `%` | a hidden gem: invisible until the flashlight has shone on it once, then it stays visible and you can pick it up |
| `i` / `I` / `s` | a lamp (off / always on) / a light switch |
| `k` / `Z` / `D` | a lever / a gate / a hatch the lever opens (also in another room); in a room with `power: true` (the windmill) the lever also starts the cogs and lifts |
| `?` / `_` / `H` | a secret place (a fake wall you walk into, never a fake floor) / the hollow behind it / a heart |
| `c` / `n` | a caterpillar / a little robot with a tip (the room's `talk`) |
| `~` | ice: solid, but slippery (you slide on and turn slowly) |
| `!` | a falling icicle: hangs under the block above it, shakes when you come under it and then falls |
| `-` | a sleepy cloud: you stand on it like a plank, but it puffs away and comes back later |
| `W` | rising air (at the bottom of the column): with the umbrella you go up |
| `:` | deep water: fall in and Timmy swims for a while; paddle to the bank and jump out, or he runs out of breath, sinks and you start at the last door (a heart less) |
| `>` | a raft or lift (a run of `>` is one raft) |
| `,` | a raft's track, left or right of it in the same row (`>` and `,` over `:` become water) |
| `;` | a lift's shaft, above or below the left column of the `>` |
| `{` / `}` | a conveyor belt running left / right (you can stand on it; it carries you along) |
| `L` | lava: touch it and you go back to the last door (a heart less); a raft in the lava is a stone slab |
| `e` | a geyser: it rumbles and then throws you about six tiles up |
| `V` | a lavafall: hangs under the rock and pours down now and then |
| `K` | the lava giant, the last boss: jump on its head three times while its fists are stuck |

Themes: `forest`, `castle`, `snow`, `sky`, `autumn`, `ruins`, `candy` and `fair` (outdoors, with a sky and landscape), `wood`, `cave`, `tower`, `dungeon`, `hall`, `ice`, `mill`, `factory`, `observatory`, `sweets` and `toys` (indoors, with a back wall; in `factory` a `*` is a jack-in-the-box), and by the sea `beach` and `hull`, and under water `reef` (outdoors, a lagoon) and `sunken` and `deep` (indoors). With `train: true` the rafts in a room run as toy trains on rails. Decorations are added by themselves, always in the same place.

**Always check a level** with:

```bash
npm run check
```

It searches with the real jumps (3 tiles up; 4 across, fewer on a high jump) and with the tools Timmy has by then whether you can reach every key and the exit from the start, through doors and locks. It also checks that every door has a partner, and reports gems you can never pick up.

**Automatic tests** play the game in Chromium with Playwright, as in TripScouts: walking, jumping, sliding, keys and locks, doors, tools, clouds, icicles, rafts, lifts and deep water, secret places, every room of every level, the world map with its gates, saving and save codes, the menus in both languages, playing offline and a phone with touch buttons. They run on every pull request (*Play the game*). To run them yourself:

```bash
npm install
npx playwright install chromium
npm test
```

**Floorplans** of all rooms per level are in [`docs/level-maps/`](docs/level-maps/). They are scalable SVG images; secret places and hidden content are shown on purpose. Secret places have a dashed pink frame with a number, and labels point out tools (umbrella, grappling hook, flashlight, diving gear), levers, gates and hatches, keys, doors (with the room behind them), start, exit and bosses; below each map, per level, it says where the tools lie, what a lever opens and where the secret places are. **Printing?** Open the print version `level-N-print.html` from your own computer in the browser (download the file or clone the repository; through the links below GitHub only shows the HTML source) and press Ctrl+P: landscape A4, an overview first, then every room in pieces at the same readable scale on white paper, with nothing cut off. Make them again after changing the levels with `npm run maps`.

- [Level 1](docs/level-maps/level-1.svg) · [print version](docs/level-maps/level-1-print.html)
- [Level 2](docs/level-maps/level-2.svg) · [print version](docs/level-maps/level-2-print.html)
- [Level 3](docs/level-maps/level-3.svg) · [print version](docs/level-maps/level-3-print.html)
- [Level 4](docs/level-maps/level-4.svg) · [print version](docs/level-maps/level-4-print.html)
- [Level 5](docs/level-maps/level-5.svg) · [print version](docs/level-maps/level-5-print.html)
- [Level 6](docs/level-maps/level-6.svg) · [print version](docs/level-maps/level-6-print.html)
- [Level 7](docs/level-maps/level-7.svg) · [print version](docs/level-maps/level-7-print.html)
- [Level 8](docs/level-maps/level-8.svg) · [print version](docs/level-maps/level-8-print.html)
- [Level 9](docs/level-maps/level-9.svg) · [print version](docs/level-maps/level-9-print.html)
- [Level 10](docs/level-maps/level-10.svg) · [print version](docs/level-maps/level-10-print.html)
- [Level 11](docs/level-maps/level-11.svg) · [print version](docs/level-maps/level-11-print.html)
- [Level 12](docs/level-maps/level-12.svg) · [print version](docs/level-maps/level-12-print.html)
- [Level 13](docs/level-maps/level-13.svg) · [print version](docs/level-maps/level-13-print.html)
- [Level 14](docs/level-maps/level-14.svg) · [print version](docs/level-maps/level-14-print.html)
- [Level 15](docs/level-maps/level-15.svg) · [print version](docs/level-maps/level-15-print.html)
- [Level 16](docs/level-maps/level-16.svg) · [print version](docs/level-maps/level-16-print.html)
- [Level 17](docs/level-maps/level-17.svg) · [print version](docs/level-maps/level-17-print.html)
- [Level 18](docs/level-maps/level-18.svg) · [print version](docs/level-maps/level-18-print.html)
- [Level 19](docs/level-maps/level-19.svg) · [print version](docs/level-maps/level-19-print.html)
- [Level 20](docs/level-maps/level-20.svg) · [print version](docs/level-maps/level-20-print.html)
- [Level 21](docs/level-maps/level-21.svg) · [print version](docs/level-maps/level-21-print.html)
- [Level 22](docs/level-maps/level-22.svg) · [print version](docs/level-maps/level-22-print.html)
- [Level 23](docs/level-maps/level-23.svg) · [print version](docs/level-maps/level-23-print.html)
- [Level 24](docs/level-maps/level-24.svg) · [print version](docs/level-maps/level-24-print.html)

```bash
npm run maps
```

## The music as MP3

The background music is not in files: the game plays every tune itself. `npm run music` records them all with the game's own code (33 tunes: one per kind of room, and those of the intro and the end scene), each about a minute long, and turns them into MP3s (with ffmpeg; without ffmpeg WAV). They go in `dist/music/en/` and `dist/music/nl/` (with the names in English and in Dutch) and in `dist/timmy-music-en.zip` and `dist/timmy-music-nl.zip`. A new tune comes along by itself; give it a name in `tools/music.js`.

```bash
npm run music
LANGS=nl SECS=90 npm run music   # Dutch names only, longer tracks
```

## Lessons from TripScouts

Timmy started as a side track of [TripScouts](https://github.com/w3nl/tripscouts). It shares no code, but it does share these lessons:

- The same jump feel: gravity 0.55 (1.1 when you let go of jump), jump −11.6, coyote time and a jump buffer.
- A fixed time step of 1/60 s, drawn with interpolation.
- One-shot presses (`edges`) kept apart from held keys (`held`).
- A room's tiles are drawn once into a cache canvas and copied from then on, so even a big room stays fast.
- Reachability is checked by a script, not by eye.
- Every `localStorage` access is in a try/catch, every text is in `T("English", "Nederlands")`, and `[hidden]` gets `display: none !important`.

## Ideas for later

- Moving platforms and lifts in tall rooms.
- Switches that open a door far away.
- A map of the level that shows which rooms you have visited.
- More creatures: a jumper, or a creature hanging from the ceiling.
- A slide.

## Licence

Copyright © 2026 Pieter Wigboldus.

GPL-3.0, see [LICENSE](LICENSE). The licence gives everyone the right to play, copy, change and share the game under the same terms; the copyright stays with the maker. Every script carries the licence tags of [GNU LibreJS](https://www.gnu.org/software/librejs/free-your-javascript.html), so people who use LibreJS can simply play the game.

### The name

The licence covers the game, not its name. "Timmy" as the name of this game, and its title screen and icon as a sign of where the game comes from, belong to Pieter Wigboldus. Forks and changed versions are welcome under the GPL, but please give them a name of their own, so nobody mistakes them for this game. Sharing this game unchanged under its own name is always fine.
