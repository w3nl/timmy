// Tiny Chicken: the level, Candyfloss Farm. Built with little helpers so each part of the farm reads as a sentence.
//
// Legend of the map:
//   #  ground (grass on top)      H  hay bale (solid)          =  fence plank (stand on it, ↓ drops through)
//   Y  tree branch (as a plank)   L  chicken ladder (↑ ↓)      ^  thistles (prickly!)       ~  pond water
//   w  worm   G  golden worm   C  lost chick   n  nest (checkpoint)   @  start   X  the coop (the end)
//   p  pig (bounce!)   s  sheep (bounce!)   c  cow (ride on her back)   d  duck (stand on her)
//   g  grumpy goose (jump on her head)   b  little bird   k  sleepy cat
//
// Rules: Tiny jumps a little over 3 tiles up (about 5 with a flap in the air) and 4 across (much further when she
// flutters). A pig or a sheep throws her about 6 tiles up when jump is held. tests/chicken.spec.js plays the hard parts.
const LEVEL = (() => {
  const W = 180, H = 24;
  const g = Array.from({ length: H }, () => Array(W).fill(" "));
  const box = (x0, y0, x1, y1, c) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y][x] = c; };
  const row = (x0, x1, y, c) => box(x0, y, x1, y, c);
  const at = (x, y, c) => { g[y][x] = c; };
  const worms = (y, ...xs) => xs.forEach((x) => at(x, y, "w"));

  // ---- 1. The meadow by the farmhouse ----
  box(0, 18, 15, 23, "#");
  box(16, 19, 20, 23, "#");          // the muddy dip where the pig wallows
  box(21, 18, 36, 23, "#");
  box(23, 12, 26, 17, "H");          // the big haystack: only a bounce off the pig gets you up there
  at(3, 17, "@");
  worms(17, 7, 10, 12, 22, 28, 35);
  at(18, 18, "p");
  at(25, 11, "C");                   // chick 1, playing on the haystack
  worms(11, 23, 24, 26);
  row(30, 33, 15, "=");
  worms(14, 31, 32);
  at(13, 17, "b"); at(33, 17, "b");

  // ---- 2. The duck pond ----
  box(37, 21, 58, 23, "#");
  box(37, 19, 58, 20, "~");
  box(46, 18, 49, 23, "#");          // a little island with a nest
  at(40, 19, "d"); at(43, 19, "d"); at(52, 19, "d"); at(55, 19, "d");
  at(47, 17, "n");
  worms(17, 46, 49);

  // ---- 3. The sheep meadow ----
  box(59, 18, 136, 23, "#");
  row(64, 65, 17, "^");
  row(62, 65, 15, "=");
  worms(14, 63, 64);
  row(67, 70, 12, "=");
  worms(11, 68, 69);
  at(76, 17, "s");
  row(75, 79, 11, "=");
  worms(10, 76, 77, 78);
  at(88, 17, "g");
  at(60, 17, "b"); at(84, 17, "b");
  worms(17, 72, 80, 92);

  // ---- 4. The pink barn ----
  box(99, 16, 100, 17, "H");
  box(102, 14, 103, 17, "H");
  at(103, 13, "k");                  // a cat asleep on the hay
  worms(15, 99, 100);
  box(105, 8, 105, 17, "L");         // the chicken ladder up to the hayloft
  row(106, 121, 8, "=");
  at(112, 7, "H");
  worms(7, 108, 110, 115, 117);
  at(120, 7, "C");                   // chick 2, hiding in the hayloft
  at(113, 17, "c");
  box(124, 14, 126, 17, "H");           // jump and flap to get up here (or ride the cow)
  worms(13, 124, 125, 126);
  worms(17, 108, 118);

  // ---- 5. The blossom orchard ----
  box(137, 16, 140, 23, "#");
  box(141, 14, 144, 23, "#");
  at(142, 13, "n");
  box(145, 17, 149, 23, "#");
  row(145, 149, 16, "^");            // a ditch full of thistles: flutter over it
  box(150, 14, 160, 23, "#");
  row(151, 154, 11, "Y");
  row(155, 158, 8, "Y");
  row(150, 152, 5, "Y");
  at(157, 7, "C");                   // chick 3, up in the blossom tree
  at(151, 4, "G");                   // the golden worm, right at the top
  worms(10, 152, 153);
  worms(7, 155);
  at(153, 13, "g");
  worms(15, 138);
  worms(13, 143);

  // ---- 6. Home: the coop ----
  box(161, 16, 167, 23, "#");
  box(168, 18, 179, 23, "#");
  worms(15, 163, 166);
  worms(17, 170);
  at(165, 15, "b");
  at(174, 17, "X");

  return {
    name: ["Candyfloss Farm", "Suikerspinboerderij"],
    map: g.map((r) => r.join("")),
    // signposts with a tip: shown in a speech bubble when Tiny stands near
    signs: [
      { x: 6, y: 17, text: ["Help! My 3 chicks ran off. Find them and bring them home to the coop!", "Help! Mijn 3 kuikentjes zijn weggelopen. Zoek ze en breng ze naar het kippenhok!"] },
      { x: 14, y: 17, text: ["Bounce on the pig! Hold jump to go really high.", "Spring op het varken! Hou springen ingedrukt, dan ga je heel hoog."] },
      { x: 35, y: 17, text: ["Chickens can't swim! Hold jump to flutter across.", "Kippen kunnen niet zwemmen! Hou springen ingedrukt om te fladderen."] },
      { x: 81, y: 17, text: ["Grumpy goose ahead! Jump on her head to make her dizzy.", "Pas op, chagrijnige gans! Spring op haar kop, dan wordt ze duizelig."] },
      { x: 97, y: 17, text: ["Press jump again in the air to flap your wings!", "Druk in de lucht nóg een keer op springen om te flapperen!"] },
      { x: 169, y: 17, text: ["The coop! Is everyone with you?", "Het kippenhok! Is iedereen er?"] }
    ]
  };
})();

if (typeof module !== "undefined") module.exports = { LEVEL };
