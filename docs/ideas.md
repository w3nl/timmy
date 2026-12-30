# Ideas for Timmy

These are possible future improvements, not promises or requirements. Keep the story optional to follow, preserve the freedom to play levels in any order, and avoid turning exploration into lots of dialogue.

## Story hints in levels — first step

- Add a small number of short, bilingual clues at existing moments, such as a robot's tip or a secret discovery.
- Prefer reusing existing robot conversations; do not add frequent pop-ups, forced conversations or long cutscenes.
- Current hints: one short clue per level (`LEVELS[].story`), following the story outline in `docs/story.md`: from the ash storm and the lighthouse to the lava giant in the volcano.

## Ideas for later

- **Playing together:** two players in one level, helping each other. The whole idea and its steps are in [`together.md`](together.md); the first step is built.
- An optional level map showing visited rooms and their connections without revealing undiscovered rooms or secrets.
- More life in the world: butterflies, falling leaves and small reactions from animals when Timmy comes near.
- Optional routes with gems that reward combining tools such as the grappling hook and umbrella, without making those tools mandatory in a level where they cannot be found.

## Feedback on what Timmy does (game feel)

A lesson from the CrazyGames review (December 2026): Timmy keeps its 1990s charm, its slow start and its long levels on purpose, but every action could answer the player a little more clearly, as the classic platformers did in their own way. Small touches, drawn in code like everything else, in the pixel buffer, and never in the way of seeing the path. Already there: a burst of sparks for a gem (`burst()`), dust at the heels while running, the screen shaking when the toad or the giant lands (`rumble`), squashing springs and jellies.

- **Landing:** a small puff of dust at Timmy's feet after a fall of a few tiles, bigger after a long one, and a squash of a frame or two (wider and lower) before he stands up again. On snow a puff of snow, on sand of sand, in water a splash (already there).
- **Jumping:** a short stretch (narrower and taller) as he leaves the ground, and a little dust from where he jumped.
- **Gems:** a small "pop" (the gem grows for a moment before it vanishes) and a rising note when several are taken in a row, the pitch going up a step with each one within about a second.
- **Keys:** a short pause of a few frames, the key flying to its slot in the top bar, the slot flashing in its colour, and a clearer, happier jingle than for a gem.
- **Locks and gates:** the blocks of a lock fall apart one by one from where Timmy touched it (now the whole block vanishes at once), with a click per block.
- **Stomping a creature:** a frame of freeze ("hit stop"), a little star where his feet hit and a bounce that feels stronger when jump is held.
- **Getting hurt:** a brief red flash of the heart that is lost in the top bar, and the heart shaking before it empties.
- **Doors:** a creak and the door swinging open a little before the fade.
- **A setting for less shaking and flashing** (in the picture settings), for players who are sensitive to it: the effects on by default, and switched off the screen keeps still.

Keep every effect short (a quarter of a second or less), cheap to draw, the same each time (from the step, not random per frame, so screenshots and the promo video stay reproducible), and add a test that nothing of the game's state changes because of it (`render()` must not change state).

Built in version 72 (see *Feedback on what Timmy does* in `AGENTS.md`). Still open: gates opened by a lever could slide or fall apart the same way; they now open at once, often in another room.

## Future lands

Each would be a land of four levels behind a new gate on the world map, open in any order, like the Amber Lands and the Sweet Lands.

- **The Cloud Castle:** a castle in the clouds, an ice palace, an airship yard and a star bridge: height, wind and ice.

Done: **the Underwater Realm** (levels 16–19, behind the diving dock in the open sea south of the lighthouse) and **the Volcano Isles** (levels 20–24, past the monster's lair: a jungle shore, lava rivers, crystal caves with geysers, a fire temple and the lava giant, the last boss, in the heart of the volcano).

## The keeper's journal

- Three optional pages are hidden in existing secret places. Found pages can be reread from the title or pause menu and travel with save codes; they are never needed to finish a level.

## World-map progress

- The mine lantern lights up, the windmill sails turn and the factory cog starts when their levels are finished. The lighthouse shines again after the original seven levels are complete.
- Crossing into the highlands or Amber Lands briefly introduces the region in the map panel; walking on dismisses the text.

## The end scene (built: `js/ending.js`)

A short animation after the lava giant, like the intro: drawn in code, with captions in both languages, skippable, and replayable from Timmy's home once the volcano sleeps (*🎬 The end*). About 40 seconds:

1. **The crater.** The giant has turned to stone. Its cracks stop glowing, steam rises, and the lava sinks back. It is quiet.
2. **The volcano from outside.** The plume of smoke thins to a small white cloud, the grey sky clears, and a rainbow appears over the isles.
3. **The way home.** The sea monster, cheerful again in the cool water, lets Timmy ride on its back across the sea, past the reef, where the turtles and the fish come to look.
4. **The lands at peace**, one picture each: the star map twinkling over the observatory, the sugar bell ringing while the lost toys come home, the mill turning.
5. **Evening in Sunny Bay.** The lighthouse shines, the keeper waves from the gallery, and fireworks go up from the funfair.
6. **Home.** Timmy sits on the bench in front of his house (his sitting pose) and watches the beam sweep over the sea, until he falls asleep. "The End".
7. **The score.** What he found of everything there is (gems, secret places, journal pages, flags; see `docs/statistics.md`), and two buttons: *Keep playing* (to find the rest) and *Watch again*.

Keep it gentle and short, without new dialogue: the captions only say what happened.


## The maker's notes (built) and lessons from the classic keycard platformers

Old platformers hid little winks to their makers: a name worked into the scenery, a joke room behind a wall. Timmy has its own, in its own style, never copied:

- **The maker's notes** (built: room `notes` in `js/levels.js`, `drawNote()` in `js/draw.js`): seven secret hollows hold something of Pieter Wigboldus's: “P.W. was here” carved in the oak (level 1), a brass plate on machine no. 1 (3), a sign in the secret tunnel under the belts (7), Pieter's Star in the star catalogue (10), a box of his old games in the attic (14), his lost coffee mug at the bottom of the trench (18), and a thank-you in the giant's arena (24). Stand by one and its text appears; Timmy reads it aloud with the voices on.
- **A secret card on the title screen** (built): type `pieter`, or tap the title five times.
- **A credit in the end film** (built): “A game by Pieter Wigboldus” under “The End”.

Lessons from a review of those games, to try in our own way later (short, and only where they make the game more fun):

- **A demo that plays itself** (built: "the demo" in `js/main.js`): after 30 seconds of quiet on the title screen, four short scenes play by themselves, a different few each time; any key, tap or button ends it, and it never saves.
- **A hint friend** who appears once per land, like the robots but rarer, with a tip about the land's tool or a secret. Keep the dialogue as brief as the robots'.
- **A recurring joke creature**: one harmless, silly animal that shows up in an unlikely place in every land (a goldfish in a bowl in the castle, in the snow, in the toy factory…), a running joke for players who look closely. Our own creature, not a borrowed one.
- **Platforms that flicker into view**: blocks that only show for a moment now and then, or only in the flashlight's beam, for a secret way up. Never the only way.
- **A second ending**: something optional found across the lands (all journal pages, or all of Pieter's notes) adds a last scene to the end film.
- **A puzzle secret**: arrange friends or switches in a pattern to open a hidden room, a reward for the curious, never needed to finish.
- **A lighthouse alphabet**: signs in the levels in a simple code of light flashes (short and long), with the key in the keeper's journal, so the curious can read hidden messages.
- **A choice of difficulty**: an easy mode with more hearts and slower creatures for young players. The level check must still pass with the normal jumps.

### What a second review taught us: difficulty that feels fair

A review of the later keycard platformers praised their look and secrets but found them frustrating, mostly because of mistakes the player could not see coming. Its wish list was short: a few hits instead of one, a moment of safety after a hit, and not having to replay a whole level after one slip. Checked against Timmy as it is now:

- **Already in Timmy:** three hearts and a blink of safety after a hit (`P.inv`, 90 steps); keys, gems and open locks stay after a fall, with no game over; `npm run check` forbids traps and dead ends, also in secret places (a secret that only kills you is no fun); ordinary creatures (beetles, bats) only come for you within about 6 tiles while the view shows about 10 to each side, and ↑/↓ looks around; the bosses see further (the toad 11 tiles, the sea monster 11, the lava giant 16), but each warns before it strikes (a crouch, a flashing lure, raised fists) and has a blink of safety after a hit; the title screen has music.
- **Where Timmy falls short: checkpoints in long rooms.** After a fall Timmy goes back to the last door. In 51 of the 110 rooms more than 80 tiles lie between two doors, and in the longest rooms (the foot of the volcano and the ash plains, levels 20–21, the temple roof and the crater, levels 23–24) almost 300 tiles. A slip by the exit can mean walking back nearly the whole room.
  - **Idea: lanterns along the way.** A little lantern post (a new letter in `levels.js`) that lights up as Timmy passes and becomes the checkpoint (`G.check`) instead of the door behind him: about every 40–60 tiles, on safe, solid ground, never right before a hazard. `npm run check` could warn when a room has a longer stretch without a door or lantern, and treat a lantern like a door in its trap search (every lantern needs a way on).
- **A creature with a weakness you can learn:** a big, simple sea creature with a one-track mind that gobbles up the little fish swimming around it and then stops for a moment, the moment to slip past. Our own creature, with its own look and its own trick.
- **A secret in the instructions:** the controls screen (`js/help.js`) could carry a small riddle or hint, for example towards the maker's card on the title screen, for players who read everything.
- **Teach the hidden techniques:** the run-up (longer jumps), the 4-tile climb pressed against a wall and hooking a ring mid-jump are easy to miss. A line in the controls screen or a robot's tip near a place that rewards them makes them a skill to learn, not a secret by accident.
- **Keep collisions honest:** every platform must hold Timmy along its whole visible top (clouds, rafts, slabs, belts); a test that walks along each kind of platform guards against falling through an edge that looks solid.
