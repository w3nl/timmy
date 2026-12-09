# Ideas for Timmy

These are possible future improvements, not promises or requirements. Keep the story optional to follow, preserve the freedom to play levels in any order, and avoid turning exploration into lots of dialogue.

## Story hints in levels — first step

- Add a small number of short, bilingual clues at existing moments, such as a robot's tip or a secret discovery.
- Prefer reusing existing robot conversations; do not add frequent pop-ups, forced conversations or long cutscenes.
- Current hints: one short clue per level (`LEVELS[].story`), following the story outline in `docs/story.md`: from the ash storm and the lighthouse to the lava giant in the volcano.

## Ideas for later

- An optional level map showing visited rooms and their connections without revealing undiscovered rooms or secrets.
- More life in the world: butterflies, falling leaves and small reactions from animals when Timmy comes near.
- Optional routes with gems that reward combining tools such as the grappling hook and umbrella, without making those tools mandatory in a level where they cannot be found.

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

