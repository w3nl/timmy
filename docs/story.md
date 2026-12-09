# Timmy's story

The story is told in short, bilingual lines, never in long dialogue. You can follow it, but you don't have to: every land's levels can be played in any order. This file is the outline. The texts themselves are in the game: each level's `story` in `js/levels.js`, the world map's panel and the introductions when you enter a land (`js/map.js`), the level-complete card (`finishLevel` in `js/main.js`), the robots' tips and the keeper's journal pages.

## The intro

A new game starts with a short animation (`js/intro.js`, skippable, and replayable from Timmy's home on the world map): night in Sunny Bay and the lighthouse; the ash storm blowing in from the south and the light going out; the morning, when Timmy steps out of his house and sees the dark lighthouse and the ash; and Timmy setting off, with a mountain smoking far away in the sea. Then the world map begins.

## The end

When the lava giant is beaten for the first time, an end scene plays (`js/ending.js`, about 42 seconds, skippable, and replayable from Timmy's home once the volcano sleeps): the giant cools to stone in the crater; the smoke thins to a little white cloud and a rainbow rises over the isles; the sea monster, happy in the cool water, carries Timmy home; the lands at peace (the star map over the observatory, the sugar bell with the toys coming home, the mill turning); evening in Sunny Bay, with the lighthouse shining, the keeper waving and fireworks; and Timmy on the bench in front of his house, falling asleep. "The End", then a card with what he found of everything there is.

## What Timmy wants

One night a strange storm, grey with ash, puts out the lighthouse in Sunny Bay. **Timmy sets out to light it again, and to find out where the storm came from.** The answer lies far to the south: a volcano in the sea, where a lava giant has woken up. Its rumbling sends ash storms over the sea, warms the water and makes the ground tremble in every land. Each land Timmy crosses has its own trouble because of it. Putting that right shows him the way on, until he reaches the volcano and sends the giant back to sleep.

Timmy's home on the world map tells where he stands: at the start the ash storm, after the lighthouse the question where the ash came from, and at the end that the storms are over and he is home again (`homeStory()` in `js/map.js`).

## Why he goes everywhere

| Land | Levels | The trouble | What Timmy gains | The way on |
|---|---|---|---|---|
| The Old Lands | 1–4 | The ash storm put out the lighthouse | The keeper's map and its trail of signals | The old bridge |
| Windy Highlands | 5–7 | The lens is cracked | The toy makers' spare lens: the lighthouse shines again | Its beam lights up star marks across the sea |
| The Amber Lands | 8–11 | Where does the ash come from? | The star map: the observatory's telescope shows a smoking mountain far in the south; the diving gear in the marsh | Over the chocolate river, and under the sea |
| The Sweet Lands | 12–15 | The tremors cracked the sugar bell, and lost toys can't find their way home | The bell rings again, and its chime carries far over the sea | The sea creatures hear it |
| The Underwater Realm | 16–19 | Hot water from the volcano drove the sea monster out of its cool trench; now it is grumpy and blocks the way south | Three bops, and it swims off to the cool far ocean | The way south is open |
| The Volcano Isles | 20–24 | The lava giant is awake: ash storms, lava and quakes | Three bops while it kneels, and it turns to stone and sleeps | The storms are over: the lighthouse shines over every land, a rainbow rises, and Timmy goes home |

The gates on the world map open when every level of a land is done, so the story and the map agree: a land has to be put right before you can go on.

## Land by land

**The Old Lands (1–4).** In the old oak Timmy finds the keeper's map, which marks a trail of signals. The castle bell rang through the ash storm, and its records mention a flash in the mine. There, a crystal flashes in time with the lost beacon. From the frosty summit Timmy sees the old bridge and the windmills.

**Windy Highlands (5–7).** Once the windmill turns, its signal mirror points to the dark lighthouse. In the bay the keeper explains that the storm cracked the lens; its maker's mark points to the toy factory, where the toy makers kept a spare. With every flag on this side, Timmy relights the lighthouse. Its beam reaches far over the sea, where star marks glow on a distant shore. *Where did that ash come from?*

**The Amber Lands (8–11).** Lit by the lighthouse, star marks glow on the trees of the misty forest and lead to an old observatory. In the ruins a carving shows a mountain in the sea with smoke rising from its top. Through the observatory's telescope Timmy sees it: far to the south a mountain smokes in the sea. That is where the ash comes from. The last star marker, by the toad's pool in the marsh, points south, under the sea; the diving gear lies right there. With all four done, the star marks form a map, and a constellation twinkles over the observatory on the world map.

**The Sweet Lands (12–15).** The ground trembles here too. The baker sighs: the tremors cracked the sugar bell, and lost toys can't find their way home. An old poster at the funfair says its chime carries over land and sea; the dolls whisper that it was mended in the tower; the toy train's last stop has a little golden bell. With all four done, the sugar bell rings: every lost toy finds its way home, and far out at sea something big hears it too.

**The Underwater Realm (16–19).** Under the lagoon the water is oddly warm. A mosaic in the sunken temple shows the sea monster at home in the deepest trench, where the water was always cool. A captain's log in an old diving bell tells the rest: since the volcano woke, hot water seeps into the trench and the monster fled its home. It is not wicked, just hot and grumpy, and it blocks the only way south. Three bops, and it swims off to the cool far ocean.

**The Volcano Isles (20–24).** Ash drifts over the jungle shore and the ground trembles: somewhere on this island is the reason for the storms. Lava rivers cut it in two. Old paintings in the crystal caves show a giant of stone sleeping in the volcano's heart, and the fire temple's walls tell what happens when it wakes: ash storms sweep the sea. Behind the fire gate, in the heart of the volcano, Timmy faces the lava giant. It cools to stone, the volcano falls asleep, the storms are over, and the lighthouse shines over every land.

## Keeping it this way

- A new level's `story` line is one or two short sentences that move this outline on; tips about tools belong in the robots' `talk`.
- A new land needs its own small trouble that the volcano (or whatever comes after it) explains, a reward that shows the way on, and a change on the world map when it is done.
- Keep both languages in step, and keep `docs/statistics.md` up to date with `npm run stats`.
