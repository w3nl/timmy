// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Timmy: game state, rooms, physics and entities.
// One fixed time step of 1/60 s (step()), drawn by draw.js, driven by main.js.

const TS = 32;
const KEY_COLOUR = { r: "#ff5a5a", g: "#57d36b", b: "#4fa3ff", y: "#ffd23f" };
const KEY_NAME = {
  r: T("Red key!", "Rode sleutel!"), g: T("Green key!", "Groene sleutel!"),
  b: T("Blue key!", "Blauwe sleutel!"), y: T("Yellow key!", "Gele sleutel!")
};
const LOCK_NEED = {
  r: T("Locked. Find the red key.", "Op slot. Zoek de rode sleutel."),
  g: T("Locked. Find the green key.", "Op slot. Zoek de groene sleutel."),
  b: T("Locked. Find the blue key.", "Op slot. Zoek de blauwe sleutel."),
  y: T("Locked. Find the yellow key.", "Op slot. Zoek de gele sleutel.")
};

// Physics (the TripScouts feel): you jump just over 3 tiles up and about 4 across.
// Walking is a bit slower than in TripScouts: the view shows fewer, bigger tiles, so the same speed looks hasty.
// A belly slide (walking + ↓) shoots you ahead for a moment and knocks creatures over.
const PLAYER_H = 40, CRAWL_H = 24, LOOK_DISTANCE = 4 * TS;
const PHYS = { grav: 0.55, gravCut: 1.1, jump: -11.6, walk: 3.3, crawl: 1.4, run: 4.8, slide: 5.4, glide: 1.5, updraft: -2.8, maxFall: 12, coyote: 7, buffer: 8 };

// Input, filled by main.js: held keys and one-shot presses (edges) for the next step.
const held = { left: false, right: false, up: false, down: false, jump: false, run: false, act: false };
const edges = { jump: false, up: false, down: false, act: false };

// ---------- tools ----------
// Timmy finds tools in the levels (map letters u and h) and keeps them for good (save.tools in main.js).
// One tool is in his hand at a time (`tool`), chosen with the tool wheel; the tool button (C/E, Y, 🧰) uses it.
//  - umbrella: hold jump (or the tool button) while falling to float down; in rising air currents, it lifts Timmy.
//  - hook: aim at a ring (+ in the map) within HOOK_RANGE tiles, the rope flies there, Timmy is pulled up and
//    hangs from it; jump to let go with a full jump, ↓ or the tool button to drop.
const TOOLS = {
  hands: { icon: "✋", name: T("Hands", "Handen") },
  umbrella: { icon: "☂️", letter: "u", name: T("Umbrella", "Paraplu"),
    found: T("An umbrella! Hold jump in the air to float down.", "Een paraplu! Houd springen vast in de lucht om te zweven.") },
  hook: { icon: "🪝", letter: "h", name: T("Grappling hook", "Grijphaak"),
    found: T("A grappling hook! Aim at a ring and press the tool button.", "Een grijphaak! Richt op een ring en druk op de gereedschapsknop.") },
  lamp: { icon: "🔦", letter: "l", name: T("Flashlight", "Zaklamp"),
    found: T("A flashlight! Shine it into the dark. Hold ↑ or ↓ to aim it.", "Een zaklamp! Schijn ermee in het donker. Houd ↑ of ↓ vast om te richten.") },
  // diving gear (d in the map): a mask, flippers and a little air tank. Timmy always wears it once he has it (it is not
  // in the tool wheel): in deep water he dives and swims anywhere, ← → ↑ ↓, and never runs out of air.
  dive: { icon: "🤿", letter: "d", passive: true, name: T("Diving gear", "Duikspullen"),
    found: T("Diving gear! Now Timmy can swim under water. Hold ↓ to dive, ↑ or jump to swim up.", "Duikspullen! Nu kan Timmy onder water zwemmen. Houd ↓ om te duiken, ↑ of springen om omhoog te zwemmen.") }
};
const TOOL_ORDER = ["hands", "umbrella", "hook", "lamp"];

// ---------- the dark, the flashlight, switches, levers and secrets ----------
// A room with dark: true is pitch dark: you see a little glow around Timmy, lit lamps, torches and candles, and what
// the flashlight shines on (a beam ahead, aimed up or down with ↑ / ↓). In the beam a bat flies off scared, and hidden
// gems (%) and hidden doors (the room's hiddenDoors) show up for good. A light switch (s) turns on every lamp (i) in
// its room; a lever (k) opens every gate (Z) in the level, also in other rooms. A secret (?) looks like solid ground
// but you can go through it; inside it shows itself, with extras (gems, a heart H).
const BEAM = { len: 7 * TS, half: 0.36 };
function beam() {
  if (tool !== "lamp" || !P || P.hook || P.climb) return null;
  return { x: P.x + P.w / 2 + P.face * 8, y: P.y + 17, ang: (P.face > 0 ? 0 : Math.PI) + P.face * (P.tilt || 0) };
}
function inBeam(b, x, y) {
  if (!b) return false;
  const dx = x - b.x, dy = y - b.y, d = Math.hypot(dx, dy);
  if (d > BEAM.len || d < 4) return d < 4;
  let a = Math.atan2(dy, dx) - b.ang;
  a = Math.atan2(Math.sin(a), Math.cos(a));
  return Math.abs(a) < BEAM.half && clearLine(b.x, b.y, x, y);
}
const HOOK_RANGE = 7;
let owned = new Set();  // tools Timmy has found (filled from the save by main.js)
let tool = "hands";     // the tool in his hand

let G = null;      // the level being played
let R = null;      // the room you are in
let P = null;      // the player
let mode = "title"; // title | play | fade | death | card | pause
let fade = null;
let death = null;
const cam = { x: 0, y: 0, px: 0, py: 0 };
const pops = [];   // floating texts
const parts = [];  // particles
const fxs = [];    // short feedback effects in the room: a gem's pop, a stomp's star, the blocks of an opened lock
let coopHook = null; // playing together (coop.js fills it in, where that is possible)
let hitStop = 0;   // steps the game holds still for a moment (a key found, a creature stomped)
// fewer moving and flashing effects (the picture settings): no shaking screen, no flashes
// not chosen yet (or storage unavailable): follow the system's "reduce motion"
let calmFx = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
try { const c = localStorage.getItem("timmy-calm"); if (c !== null) calmFx = c === "1"; } catch (e) {}

// ---------- rooms ----------
function buildRoom(id, def) {
  const w = Math.max(...def.map.map((r) => r.length));
  const grid = def.map.map((r) => r.padEnd(w, " ").split(""));
  const room = {
    id, name: def.name, theme: def.theme, w, h: grid.length, grid,
    gems: [], items: [], tools: [], rings: [], springs: [], friends: [], birds: [], fish: [], doors: [], exits: [], enemies: [], start: null, cache: null, dirty: true,
    dark: !!def.dark, power: !!def.power, mist: !!def.mist, reeds: !!def.reeds, observatory: def.observatory, scene: def.scene, landmarks: def.landmarks, train: !!def.train, flow: def.flow, sea: SEA_THEMES.includes(def.theme),
    lamps: [], switches: [], hearts: [], secrets: [], journal: [], notes: [], icicles: [], updrafts: [], clouds: [], movers: [], belts: [],
    geysers: [], lavafalls: [], shots: []
  };
  // rafts and lifts (> in the map, one per run in a row) and their tracks: , to the left and right of a raft, ; above or
  // below a lift (under its left end). They move along the track, wait a moment at each end, and carry you.
  // Over deep water the track itself is water too: without the raft you fall in.
  const wet = [];
  grid.forEach((row, y) => row.forEach((c, x) => {
    if (c !== ">" || row[x - 1] === ">") return;
    let x1 = x; while (row[x1 + 1] === ">") x1++;
    const m = { x: x * TS, y: y * TS, w: (x1 - x + 1) * TS, dx: 0, dy: 0, px: x * TS, py: y * TS, wait: MOVER.wait, dir: 1, lift: false };
    let a = x, b = x1; while (row[a - 1] === ",") a--; while (row[b + 1] === ",") b++;
    if (a < x || b > x1) { m.min = a * TS; m.max = (b - (x1 - x)) * TS; m.dir = b > x1 ? 1 : -1; }
    else {
      let t = y, u = y; while (t > 0 && grid[t - 1][x] === ";") t--; while (u + 1 < grid.length && grid[u + 1][x] === ";") u++;
      m.lift = true; m.min = t * TS; m.max = u * TS; m.dir = t < y ? -1 : 1;
    }
    room.movers.push(m);
    if (!m.lift) for (let i = a; i <= b; i++) if ((grid[y + 1] || [])[i] === ":") wet.push([i, y]); // a raft floats in the water
    if (!m.lift && (grid[y + 1] || [])[x] === "L") { m.lava = true; for (let i = a; i <= b; i++) if (grid[y + 1][i] === "L") wet.push([i, y, "L"]); } // a slab of cool rock drifts on the lava
  }));
  for (const [x, y, c] of wet) grid[y][x] = c || ":";
  const soaked = typeof soakCells === "function" ? soakCells(grid) : []; // (a cached levels.js one version older has none) // a gem, a key or a creature in the water: its cell is water too (soakCells() in levels.js)
  grid.forEach((row, y) => row.forEach((c, x) => {
    let keep = false;
    if (c === "o") room.gems.push({ x, y, taken: false });
    else if (c === "%") room.gems.push({ x, y, taken: false, hidden: true, seen: false });
    else if (c === "i" || c === "I") room.lamps.push({ x, y, on: c === "I", always: c === "I" });
    else if (c === "s" || c === "k") room.switches.push({ kind: c, x, y, on: false });
    else if (c === "H") room.hearts.push({ x, y, taken: false });
    else if (c === "!") { // it hangs right against what is above it: the underside of a block, or of a (thinner) plank
      const top = grid[y - 1] && grid[y - 1][x] === "=" ? (y - 1) * TS + 9 : y * TS - 1;
      room.icicles.push({ x: (x + 0.5) * TS, y: top, top, len: 22 + ((x * 7 + y * 3) % 9), state: "hang", t: 0, vy: 0 });
    }
    else if (c === "W") {
      let top = y;
      while (top > 0 && !isSolid(grid[top - 1][x])) top--;
      room.updrafts.push({ x, y, top });
    }
    else if (c === "?" || c === "_" || c === "Z" || c === "D" || c === ":" || c === "L") keep = true;
    else if (c === "e") { // a geyser: its vent on the ground, its column of steam up to the rock above (at most GEYSER.rows rows more)
      let top = y; while (top > y - GEYSER.rows && top > 0 && !isSolid(grid[top - 1][x])) top--;
      room.geysers.push({ x, y, top, t: (x * 53 + y * 17) % GEYSER.cycle, h: 0 });
    }
    else if (c === "V") { // a lava spout in the rock above: it pours now and then, down to the ground (or the lava) below
      let bottom = y; while (bottom + 1 < grid.length && !isSolid(grid[bottom + 1][x]) && grid[bottom + 1][x] !== "L" && grid[bottom + 1][x] !== "=") bottom++;
      room.lavafalls.push({ x, y, bottom, t: (x * 31 + y * 7) % LAVAFALL.cycle, len: 0 });
    }
    else if (c === "{" || c === "}") { // a conveyor belt: one per run of the same direction in a row (for drawing)
      keep = true;
      if (row[x - 1] !== c) { let x1 = x; while (row[x1 + 1] === c) x1++; room.belts.push({ x0: x, x1, y, dir: c === "}" ? 1 : -1 }); }
    }
    else if (c === ">" || c === "," || c === ";") {} // rafts and lifts (above): not in the grid
    else if (c === "-") { // a puffy cloud: one per run of - in a row
      keep = true;
      if (row[x - 1] !== "-") { let x1 = x; while (row[x1 + 1] === "-") x1++; room.clouds.push({ x0: x, x1, y, state: "on", t: 0 }); }
    }
    else if ("rgby".includes(c)) room.items.push({ k: c, x, y, taken: false });
    else if (/[1-9]/.test(c)) room.doors.push({ n: c, x, y, room: id });
    else if (c === "X") room.exits.push({ x, y });
    else if (c === "u" || c === "h" || c === "l" || c === "d") { const t = { u: "umbrella", h: "hook", l: "lamp", d: "dive" }[c]; room.tools.push({ t, x, y, taken: owned.has(t) }); }
    else if (c === "+") { room.rings.push({ x, y, cx: (x + 0.5) * TS, cy: (y + 0.5) * TS }); keep = true; }
    else if (c === "*") { room.springs.push({ x, y, squash: 0 }); keep = true; }
    else if (c === "j") room.friends.push({ kind: "j", x: x * TS + 2, w: 28, h: 26, base: (y + 1) * TS, y: (y + 1) * TS - 26, vy: 0, t: (x * 37) % FRIENDS.hop, squash: 0 });
    else if (c === "n") { const tip = (def.talk || [])[room.friends.filter((f) => f.kind === "n").length];
      room.friends.push({ kind: "n", x: x * TS + 6, w: 20, h: 30, y: (y + 1) * TS - 30, vx: 0, t: x * 5, face: 1, tip, say: robotTip(tip) }); }
    else if (c === "c" && SEA_THEMES.includes(def.theme) && soaked.some(([sx, sy]) => sx === x && sy === y) && (grid[y + 1] || [])[x] === ":" &&
      typeof drawTurtle === "function") // in the sea a caterpillar would drown: there it is a sea turtle (a cached draw.js one version older cannot draw one)
      room.friends.push({ kind: "t", x: x * TS, w: 30, h: 16, y: y * TS + 10, y0: y * TS + 10, vx: x % 2 ? 0.45 : -0.45, face: x % 2 ? 1 : -1, t: x * 13, heart: 60 });
    else if (c === "c") room.friends.push({ kind: "c", x: x * TS + 4, w: 26, h: 11, y: (y + 1) * TS - 11, vx: x % 2 ? 0.35 : -0.35, t: x * 13, col: (x * 7 + y) % 3, heart: 60 });
    else if (c === "@") room.start = { x, y };
    else if (c === "a") room.enemies.push({ kind: "a", x: x * TS + 4, y: y * TS, top: y * TS, bottom: (y + 3) * TS, w: 16, h: 16, dir: 1, speed: 1.1, wait: 24, dead: 0 });
    else if (c === "w") room.enemies.push({ kind: "w", x: x * TS + 3, y: (y + 1) * TS - 22, w: 26, h: 22, vx: -0.9, vy: 0, dead: 0 });
    else if (c === "v") room.enemies.push({ kind: "v", x: x * TS + 4, y: y * TS + 8, y0: y * TS + 8, w: 24, h: 16, vx: 1.3, t: x * 0.7, dead: 0 });
    else if (c === "m") room.enemies.push({ kind: "m", x: x * TS + (TS - TOAD.w) / 2, y: (y + 1) * TS - TOAD.h, w: TOAD.w, h: TOAD.h, vx: 0, dir: -1, vy: 0, dead: 0, hp: TOAD.hp, flinch: 0, cool: 60, tongue: null });
    else if (c === "J") room.enemies.push({ kind: "J", x: x * TS + 6, y: y * TS + 4, y0: y * TS + 4, w: 20, h: 24, t: x * 1.3 + y, dead: 0 });
    else if (c === "M") room.enemies.push({ kind: "M", x: x * TS + (TS - SEA_MONSTER.w) / 2, y: (y + 1) * TS - SEA_MONSTER.h, y0: (y + 1) * TS - SEA_MONSTER.h, w: SEA_MONSTER.w, h: SEA_MONSTER.h,
      dir: -1, vx: 0, dead: 0, hp: SEA_MONSTER.hp, flinch: 0, state: "swim", t: 0, cool: 60, run: 0 });
    else if (c === "K") room.enemies.push({ kind: "K", x: x * TS + (TS - GIANT.w) / 2, y: (y + 1) * TS - GIANT.h, w: GIANT.w, h: GIANT.h,
      dir: -1, vx: 0, dead: 0, hp: GIANT.hp, flinch: 0, state: "walk", t: 0, wait: 0, cool: 90, kneel: 0 });
    else if (c === "f") room.enemies.push({ kind: "f", x: x * TS + 5, y: (y + 1) * TS - 16, w: 22, h: 16, vx: 0, vy: 0, dead: 0, wait: 30 + (x * 7) % 40, dir: x % 2 ? 1 : -1, ground: true });
    else keep = true;
    if (!keep) row[x] = " ";
  }));
  for (const [x, y] of soaked) grid[y][x] = ":";
  // iron eyes under the wooden planks: the hook catches those too (plankAnchors() in levels.js)
  // a room with power (the windmill) gets no automatic eyes or rings: there the sack hoist is the way up, not the hook
  if (!def.power) for (const [x, y] of ceilingAnchors(def.map, def.theme)) room.rings.push({ x, y, cx: (x + 0.5) * TS, cy: (y + 0.5) * TS, ceiling: true }); // and rings under the ceiling
  if (!def.power) for (const [x, y] of plankAnchors(def.map)) room.rings.push({ x, y, cx: (x + 0.5) * TS, cy: (y + 0.5) * TS, plank: true });
  // doors you only see (and can use) once the flashlight has found them
  for (const d of room.doors) if ((def.hiddenDoors || []).includes(d.n)) { d.hidden = true; d.seen = false; }
  // secrets: a fake wall or floor (?) with the hollow behind it (_), cells next to each other. Until it is found,
  // the hollow is drawn as solid ground and what lies in it (gems, a heart) is hidden too.
  // (a cell where a gem or heart lay, next to the hollow, belongs to it too: the hollow is closed all round)
  const done = new Set(), nextToHollow = (x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => (grid[y + b] || [])[x + a] === "_");
  const inSecret = (x, y) => { const c = (grid[y] || [])[x]; return c === "?" || c === "_" || (c === " " && nextToHollow(x, y)); };
  grid.forEach((row, y) => row.forEach((c, x) => {
    if ((c !== "?" && c !== "_") || done.has(`${x},${y}`)) return;
    const cells = [], todo = [[x, y]];
    while (todo.length) {
      const [cx, cy] = todo.pop(), k = `${cx},${cy}`;
      if (done.has(k) || !inSecret(cx, cy)) continue;
      done.add(k); cells.push([cx, cy]);
      todo.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
    }
    room.secrets.push({ cells, found: false });
  }));
  const secretOf = (x, y) => room.secrets.find((sc) => sc.cells.some(([a, b]) => a === x && b === y));
  for (const thing of [...room.gems, ...room.hearts]) { const sc = secretOf(thing.x, thing.y); if (sc) thing.secret = sc; }
  if (def.journal && onJournalFound) {
    const { id: pageId, x, y } = def.journal;
    room.journal.push({ id: pageId, x, y, secret: secretOf(x, y), taken: Array.isArray(save.journal) && save.journal.includes(pageId) });
  }
  // the maker's notes (room notes): a scribble, a plate or a lost thing in a secret hollow, readable once it is found
  for (const n of def.notes || []) { const sc = secretOf(n.x, n.y); if (sc) room.notes.push({ ...n, secret: sc, near: false, read: false, show: 0 }); }
  // little birds sit on the grass in the forest, here and there
  if (def.theme === "forest") {
    grid.forEach((row, y) => row.forEach((c, x) => {
      if (c === "#" && y > 0 && grid[y - 1][x] === " " && grid[y - 1][x - 1] === " " && grid[y - 1][x + 1] === " " &&
          ((x * 92821 + y * 68917) % 97) < 5 && !room.doors.some((d) => Math.abs(d.x - x) < 3 && d.y === y - 1))
        room.birds.push({ hx: x * TS + 16, hy: y * TS, x: x * TS + 16, y: y * TS, vx: 0, vy: 0, fly: 0, gone: 0, t: x * 11, col: (x + y) % 3, face: x % 2 ? 1 : -1 });
    }));
  }
  // little schools of fish in the open water of the sea rooms; they dart away from Timmy and come back
  if (SEA_THEMES.includes(def.theme)) {
    const wet = (x, y) => (grid[y] || [])[x] === ":";
    grid.forEach((row, y) => row.forEach((c, x) => {
      if (wet(x, y) && wet(x - 1, y) && wet(x + 1, y) && wet(x, y - 1) && wet(x, y + 1) && hash(x, y, 91) < 0.035 &&
          !room.fish.some((f) => Math.abs(f.hx - x * TS) < 6 * TS && Math.abs(f.hy - y * TS) < 3 * TS))
        room.fish.push({ hx: (x + 0.5) * TS, hy: (y + 0.5) * TS, x: (x + 0.5) * TS, y: (y + 0.5) * TS, vx: 0, vy: 0, n: 4 + Math.floor(hash(x, y, 92) * 4), col: Math.floor(hash(x, y, 93) * 3), t: x * 17 + y, face: 1, flee: 0 });
    }));
  }
  return room;
}

function cell(x, y) {
  if (x < 0 || x >= R.w || y < 0) return "#";
  if (y >= R.h) return " ";
  return R.grid[y][x];
}
const isSolid = (c) => c === "#" || c === "T" || c === "~" || c === "{" || c === "}" || c === "R" || c === "G" || c === "B" || c === "Y" || c === "*" || c === "Z" || c === "D";

// ---------- friends: cute, harmless, and some of them bouncy ----------
// *  a spring mushroom: land on it and you bounce up high (higher still if you hold jump)
// j  a bouncy jelly: it hops up and down; land on it and it throws you up high, more when it is rising
// c  a caterpillar: inches along; when you come close it looks up at you and hearts pop up
// n  a little robot: always looks at you; when you come near it rolls up to you, waves and gives a tip (room.talk)
// birds peck on the grass in the forest (no letter: they find their own places) and fly off when you come near
const FRIENDS = { bounce: -12.5, bounceHeld: -15.5, hop: 110, hopHigh: 3 * TS };
const isLadder = (x, y) => cell(x, y) === "|";
const isClimbable = (x, y) => isLadder(x, y) || cell(x, y) === "q";
// you can stand on a plank and on the top of a ladder
const isLedge = (x, y) => cell(x, y) === "=" || cell(x, y) === "-" || (isLadder(x, y) && !isLadder(x, y - 1));

// A robot's tip (room.talk): a text, or { say, then, key | tool | gates } that says `then` once that is done,
// so it never sends Timmy back for a key he holds, a tool he owns or a lever already pulled
function robotTip(tip) {
  if (!tip) return T("Hello, Timmy!", "Hoi Timmy!");
  if (typeof tip === "string") return tip;
  const done = tip.key ? G.keys.has(tip.key) : tip.tool ? owned.has(tip.tool) : tip.gates ? !!G.gatesOpen : false;
  return done && tip.then ? tip.then : tip.say;
}

// ---------- levels ----------
function startLevel(li) {
  const lv = LEVELS[li];
  G = { li, lv, rooms: {}, keys: new Set(), gems: 0, total: 0, time: 0, check: null, lockMsg: 0, secrets: 0, secretsTotal: 0, powered: false, powerT: 0, stillMsg: -999, gatesOpen: false, spoken: new Set() };
  for (const [id, def] of Object.entries(lv.rooms)) {
    const room = buildRoom(id, def);
    G.rooms[id] = room;
    G.total += room.gems.length;
    G.secretsTotal += room.secrets.length;
  }
  P = { x: 0, y: 0, px: 0, py: 0, w: 22, h: PLAYER_H, vx: 0, vy: 0, onGround: false, face: 1, coyote: 0, buffer: 0,
    inv: 0, hearts: 3, spikeTime: 0, climb: false, drop: 0, walk: 0, slide: 0, crawl: false, idle: 0, look: 0,
    dash: false, lastAx: 0, relDir: 0, relTime: -99, runup: 0, ropeRelease: 0 };
  const sr = G.rooms[lv.start];
  enterRoom(lv.start, sr.start.x, sr.start.y);
  pops.length = parts.length = fxs.length = 0; hitStop = 0;
  death = null;
  mode = "play";
  onHud();
}

function enterRoom(id, cx, cy) {
  R = G.rooms[id];
  if (R.shots) R.shots.length = 0; // the lava giant's rocks and waves are gone, and it gives you a moment
  for (const e of R.enemies) if (e.kind === "K" && e.state !== "cool") { e.state = "walk"; e.cool = 150; }
  P.h = PLAYER_H;
  P.x = cx * TS + (TS - P.w) / 2;
  P.y = (cy + 1) * TS - P.h;
  P.vx = P.vy = 0; P.climb = false; P.drop = 0; P.slide = 0; P.crawl = false; P.idle = 0; P.look = 0;
  P.hook = null; P.glide = false; P.runup = 0; P.spikeTime = 0; P.onGround = true; P.ride = null; P.ropeRelease = 0; P.swim = null; P.swimAir = null; P.climbOut = 0;
  P.airTop = null; P.squash = null;
  fxs.length = 0;
  P.px = P.x; P.py = P.y;
  G.check = { room: id, x: cx, y: cy };
  snapCam();
  onHud();
  if (typeof soundFollow === "function") soundFollow();
}

function partner(d) {
  for (const room of Object.values(G.rooms)) for (const o of room.doors) if (o.n === d.n && o !== d) return o;
  return null;
}

// ---------- camera ----------
function camTarget() {
  const { vw, vh } = view();
  let tx = P.x + P.w / 2 - vw / 2 + P.face * vw * 0.08;
  let ty = P.y + P.h / 2 - vh * 0.55 + (P.look || 0);
  const rw = R.w * TS, rh = R.h * TS;
  tx = rw <= vw ? (rw - vw) / 2 : Math.max(0, Math.min(rw - vw, tx));
  ty = rh <= vh ? (rh - vh) / 2 : Math.max(0, Math.min(rh - vh, ty));
  return [tx, ty];
}
function snapCam() { [cam.x, cam.y] = camTarget(); cam.px = cam.x; cam.py = cam.y; }

// ---------- messages and particles ----------
function pop(text, x, y, col = "#fff", say = false) {
  pops.push({ text, x, y, t: 70, col });
  if (say && typeof speak === "function") speak(text);
}
function burst(x, y, col, n = 10) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = 1 + Math.random() * 3;
    parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1.5, t: 30 + Math.random() * 20, col });
  }
}

// ---------- feedback on what Timmy does (game feel) ----------
// Short (a quarter of a second or less) and the same every time: the spread of a puff comes from the step, not from
// Math.random(), so screenshots and the promo video stay reproducible.
const FEEL = { landMin: 2, landBig: 6, squash: 6, squashBig: 10, stretch: 8, keyStop: 6, stompStop: 3, gemRun: 60 };
const GEM_STEPS = [0, 2, 4, 5, 7, 9, 11, 12]; // a gem run climbs the major scale

// what the ground under his feet puffs up: snow on snow, sand on sand, sugar on icing, dust elsewhere
function dustColour() {
  const th = typeof themeOf === "function" ? themeOf(R) : null, c = cell(centreCol(), feetRow() + 1);
  if (c === "~") return "#e8f8ff";
  if (!th) return "#cfc8d8";
  if (c === "=" && th.plank) return th.plank[1];
  if (th.cap === "snow" || th.cap === "icing") return th.capC[2];
  if (th.cap === "sand" || th.cap === "ash") return th.capC[1];
  return th.light || "#cfc8d8";
}
function puff(n, spread, up) {
  const x = P.x + P.w / 2, y = P.y + P.h - 2, col = dustColour();
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? 1 : -1, k = (i >> 1) / Math.max(1, (n >> 1));
    parts.push({ x: x + side * (4 + k * 8), y, vx: side * (0.6 + k * spread), vy: -0.4 - (1 - k) * up, t: 14 + (i % 3) * 3, col });
  }
}
// landing after a fall of a few tiles: a puff of dust (bigger after a long fall) and a squash, wider and lower
function landed(tiles) {
  const big = tiles >= FEEL.landBig, len = big ? FEEL.squashBig : FEEL.squash;
  P.squash = { t: len, len, k: -1, a: big ? 1 : 0.6 };
  puff(big ? 10 : 6, big ? 2.2 : 1.4, big ? 1.6 : 1);
  if (big) SFX.land?.();
}
// tracks the highest point of a fall, and how far he came down when his feet touch the ground again
function trackFall() {
  if (P.squash && --P.squash.t <= 0) P.squash = null;
  if (P.climb || P.swim || P.hook) { P.airTop = null; return; }
  if (!P.onGround) { P.airTop = P.airTop == null ? P.y : Math.min(P.airTop, P.y); return; }
  if (P.airTop != null && (P.y - P.airTop) / TS >= FEEL.landMin) landed((P.y - P.airTop) / TS);
  P.airTop = null;
}
// a star where his feet hit, and the game holds still for a moment
function stompFx(x, y, big = false) {
  fxs.push({ k: "star", x, y, t: 12, len: 12, big });
  hitStop = Math.max(hitStop, FEEL.stompStop);
}
function stepFx() {
  for (const f of fxs) {
    if (f.k === "block" && f.delay > 0) { if (--f.delay === 0 && f.click) SFX.chip?.(); continue; }
    f.t--;
  }
  for (let i = fxs.length - 1; i >= 0; i--) if (fxs[i].t <= 0) fxs.splice(i, 1);
}

// ---------- the player ----------
const overlap = (a, b, m = 0) => a.x + m < b.x + b.w && a.x + a.w - m > b.x && a.y + m < b.y + b.h && a.y + a.h - m > b.y;
const centreCol = () => Math.floor((P.x + P.w / 2) / TS);
const feetRow = () => Math.floor((P.y + P.h - 1) / TS);

function standingOnPlank() {
  const l = Math.floor((P.x + 1) / TS), r = Math.floor((P.x + P.w - 1) / TS), row = feetRow() + 1;
  return [l, r].every((x) => !isSolid(cell(x, row))) && [l, r].some((x) => cell(x, row) === "=" || cell(x, row) === "-");
}

function standPlayer() {
  if (P.h >= PLAYER_H) { P.crawl = false; return true; }
  const y = P.y - (PLAYER_H - P.h), top = Math.floor(y / TS), bottom = Math.floor((P.y - 1) / TS);
  const l = Math.floor((P.x + 1) / TS), r = Math.floor((P.x + P.w - 1) / TS);
  for (let x = l; x <= r; x++) for (let row = top; row <= bottom; row++) if (isSolid(cell(x, row))) return false;
  const feet = P.y + P.h;
  if (R.movers.some((m) => P.x + P.w - 2 > m.x && P.x + 2 < m.x + m.w && m.y + MOVER.thick > y && m.y + MOVER.thick < feet)) return false;
  P.y = y; P.h = PLAYER_H; P.crawl = false;
  return true;
}

function ladderAtBody() {
  const cx = centreCol();
  if (Math.abs(P.x + P.w / 2 - (cx + 0.5) * TS) > 12) return false;
  for (let y = Math.floor(P.y / TS); y <= feetRow(); y++) if (isLadder(cx, y) || (!P.ropeRelease && cell(cx, y) === "q")) return true;
  return false;
}

function doorHere() {
  const diving = P.swim && P.swim.dive; // a diver swims up to a door under water: anywhere in front of it will do
  if (!P.onGround && !diving) return null;
  const mx = P.x + P.w / 2, feet = P.y + P.h;
  const near = diving
    ? (d) => Math.abs(mx - (d.x + 0.5) * TS) < 16 && P.y < (d.y + 1) * TS && feet > d.y * TS - 4
    : (d) => Math.abs(mx - (d.x + 0.5) * TS) < 14 && Math.abs(feet - (d.y + 1) * TS) < 3;
  return R.doors.find((d) => near(d) && (!d.hidden || d.seen)) || (R.exits.find(near) ? "exit" : null);
}

// a little robot close enough to talk to (its speech bubble shows)
function robotHere() { return R.friends.find((f) => f.kind === "n" && f.near) || null; }
// the robot says its tip aloud (again), with its bubble for a while even when Timmy stands further off
function robotAsk(f) {
  G.spoken.add(f.say); f.ask = 150;
  if (typeof speak === "function") speak(f.say);
  SFX.coo();
}
// a click or tap on the picture: on a robot it asks for its tip again (x, y in the room's pixels)
function robotAt(x, y) {
  return R.friends.find((f) => f.kind === "n" && x > f.x - 10 && x < f.x + f.w + 10 && y > f.y - 16 && y < f.y + f.h + 6) || null;
}

// a light switch or a lever in front of you
function switchHere() {
  const mx = P.x + P.w / 2, feet = P.y + P.h, diving = P.swim && P.swim.dive; // a diver can pull a lever under water
  return R.switches.find((s) => Math.abs(mx - (s.x + 0.5) * TS) < 18 && (diving ? P.y < (s.y + 1) * TS && feet > s.y * TS - 4 : Math.abs(feet - (s.y + 1) * TS) < 6));
}

function useSwitch(sw) {
  if (sw.kind === "s") {
    sw.on = !sw.on;
    for (const l of R.lamps) l.on = sw.on || l.always;
    SFX.click();
    pop(sw.on ? T("Lights on!", "Licht aan!") : T("Lights off.", "Licht uit."), (sw.x + 0.5) * TS, sw.y * TS - 10, "#ffe08a");
  } else if (!sw.on) {
    sw.on = true; SFX.lever();
    const { opened, hatches } = openGates();
    // in a level with a mill (a room with power) the lever engages the cogs: the mill turns and its lifts work
    if (Object.values(G.rooms).some((r) => r.power)) {
      G.powered = true;
      if (!opened) setTimeout(() => SFX.gate(), 300);
      pop(T("Clunk! The cogs mesh: the mill is turning!", "Klonk! De tandwielen grijpen in: de molen draait!"), (sw.x + 0.5) * TS, sw.y * TS - 10, "#ffe08a", true);
    } else pop(hatches
      ? T("Clunk! A hatch or gate opens somewhere.", "Klonk! Er gaat ergens een luik of hek open.")
      : T("Clunk! Somewhere a gate opens.", "Klonk! Ergens gaat een hek open."), (sw.x + 0.5) * TS, sw.y * TS - 10, "#ffe08a", true);
  }
}

// a lever (or the sea monster, once it gives up) opens every gate (Z) and hatch (D) in the whole level
// a lever opens every gate (Z) and hatch (D) in the level; a hatch over a ladder opens onto the ladder
function openGates() {
  let opened = 0, hatches = 0;
  G.gatesOpen = true;
  for (const room of Object.values(G.rooms)) {
    const cells = [];
    room.grid.forEach((row, y) => row.forEach((c, x) => { if (c === "Z" || c === "D") { row[x] = c === "D" && (room.grid[y + 1] || [])[x] === "|" ? "|" : " "; room.dirty = true; opened++; cells.push([x, y]); if (c === "D") hatches++; } }));
    floodOpened(room, cells);
  }
  if (opened) setTimeout(() => SFX.gate(), 300);
  return { opened, hatches };
}

// under water, the sea flows into the place where a lock or gate stood (from the side or from above), so no bubble of air is left
function floodOpened(room, cells) {
  const at = (x, y) => (room.grid[y] || [])[x];
  for (let more = true; more;) {
    more = false;
    for (const [x, y] of cells) if (at(x, y) === " " && (at(x - 1, y) === ":" || at(x + 1, y) === ":" || at(x, y - 1) === ":")) { room.grid[y][x] = ":"; more = true; }
  }
}

function touchLock(x, y) {
  const c = cell(x, y);
  if (!"RGBY".includes(c) || c === " ") return;
  const k = c.toLowerCase();
  if (G.keys.has(k)) openLock(x, y, c);
  else if (G.time - G.lockMsg > 90) {
    G.lockMsg = G.time;
    pop(LOCK_NEED[k], (x + 0.5) * TS, y * TS - 8, KEY_COLOUR[k], true);
    SFX.locked();
  }
}

function openLock(x, y, c) {
  // breadth first, so each block knows how far it is from where Timmy touched the lock: they fall apart in that order
  const todo = [[x, y, 0]], opened = [], blocks = [];
  for (let i = 0; i < todo.length; i++) {
    const [cx, cy, d] = todo[i];
    if (cell(cx, cy) !== c) continue;
    R.grid[cy][cx] = cell(cx, cy - 1) === "|" && cell(cx, cy + 1) === "|" ? "|" : " "; // a lock in a ladder leaves the ladder whole
    opened.push([cx, cy]);
    blocks.push({ x: cx, y: cy, d });
    burst((cx + 0.5) * TS, (cy + 0.5) * TS, KEY_COLOUR[c.toLowerCase()], 6);
    todo.push([cx + 1, cy, d + 1], [cx - 1, cy, d + 1], [cx, cy + 1, d + 1], [cx, cy - 1, d + 1]);
  }
  // the opening itself is at once (nothing waits for the picture); the blocks only seem to fall apart, within 14 steps
  const far = Math.max(0, ...blocks.map((b) => b.d)), per = far ? Math.min(3, 14 / far) : 0, rung = new Set();
  for (const b of blocks) {
    const delay = 1 + Math.round(b.d * per);
    fxs.push({ k: "block", x: b.x, y: b.y, col: KEY_COLOUR[c.toLowerCase()], delay, t: 14, len: 14, click: !rung.has(delay) });
    rung.add(delay);
  }
  floodOpened(R, opened);
  R.dirty = true;
  SFX.unlock();
}

function moveX(dx) {
  P.x += dx;
  const top = Math.floor(P.y / TS), bot = feetRow();
  if (dx > 0) {
    const col = Math.floor((P.x + P.w - 0.01) / TS);
    for (let y = top; y <= bot; y++) if (isSolid(cell(col, y))) { touchLock(col, y); P.x = col * TS - P.w; P.vx = 0; return; }
  } else if (dx < 0) {
    const col = Math.floor(P.x / TS);
    for (let y = top; y <= bot; y++) if (isSolid(cell(col, y))) { touchLock(col, y); P.x = (col + 1) * TS; P.vx = 0; return; }
  }
}

function moveY(dy) {
  const prevFeet = P.y + P.h;
  P.y += dy;
  const l = Math.floor((P.x + 1) / TS), r = Math.floor((P.x + P.w - 1) / TS);
  if (dy > 0) {
    const row = Math.floor((P.y + P.h) / TS);
    for (let x = l; x <= r; x++) {
      const c = cell(x, row);
      const ledge = isLedge(x, row) && prevFeet <= row * TS + 0.01 && P.drop <= 0;
      if (isSolid(c) || ledge) {
        if (isSolid(c)) touchLock(x, row);
        P.y = row * TS - P.h; P.vy = 0; P.onGround = true;
        if (c === "*" && !P.hook) bounce(R.springs.find((sp) => sp.x === x && sp.y === row), 0);
        return;
      }
    }
    // a raft or a lift: land on it from above (it may have moved up to meet you), like a plank
    if (P.drop <= 0) for (const m of R.movers) {
      const head = Math.floor((m.y - P.h) / TS), headroom = [...Array(r - l + 1)].every((_, i) => !isSolid(cell(l + i, head)));
      if (headroom && P.x + P.w - 2 > m.x && P.x + 2 < m.x + m.w && P.vy >= 0 && prevFeet <= Math.max(m.y, m.y - m.dy) + 6 && P.y + P.h >= m.y) {
        P.y = m.y - P.h; P.vy = 0; P.onGround = true; P.ride = m;
        return;
      }
    }
  } else if (dy < 0) {
    const row = Math.floor(P.y / TS);
    for (let x = l; x <= r; x++) if (isSolid(cell(x, row))) { touchLock(x, row); P.y = (row + 1) * TS; P.vy = 0; return; }
    // the underside of a raft or a lift is a ceiling too
    for (const m of R.movers) {
      const under = m.y + MOVER.thick;
      if (m !== P.ride && P.x + P.w - 2 > m.x && P.x + 2 < m.x + m.w && P.y - dy >= under - 0.01 && P.y < under) { P.y = under; P.vy = Math.max(0, m.dy); return; }
    }
  }
}

function hurt(fromX) {
  if (P.inv > 0) return;
  P.hearts--;
  SFX.hurt();
  if (P.hearts <= 0) { respawn(T("Ouch! Try again.", "Au! Probeer het nog eens.")); return; }
  P.inv = 90;
  P.vy = -6;
  P.vx = (P.x + P.w / 2 < fromX ? -1 : 1) * 4;
  P.climb = false; P.slide = 0; P.hook = null;
  onHud();
}

// back to the last door you came through (or the start); keys and gems stay
function respawn(msg, water = false) {
  if (death) return;
  death = { t: 0, msg, water }; // sinking in water: a calm blue fade, no shake
  mode = "death";
  P.vx = P.vy = 0;
  P.inv = Math.max(P.inv, 90);
  P.climb = false; P.slide = 0; P.hook = null;
  Object.keys(held).forEach((k) => (held[k] = false));
  clearEdges();
  onHud();
  onDeath();
}

function respawnNow(msg) {
  const c = G.check;
  if (R.id !== c.room) R = G.rooms[c.room];
  if (P.hearts <= 0) P.hearts = 3;
  enterRoom(c.room, c.x, c.y);
  P.inv = 90;
  if (msg) pop(msg, P.x + P.w / 2, P.y - 10, "#ffd0d0", true);
  onRespawn();
}

function step() {
  if (coopHook) coopHook.tick(); // the shared level goes on, also in a menu or while you are back at the checkpoint
  if (mode === "death") return stepDeath();
  if (mode === "fade") return stepFade();
  if (mode === "map") return stepMap();
  if (mode === "intro") { if (typeof stepIntro === "function") stepIntro(); return; }
  if (mode !== "play") return;
  if (hitStop > 0) { // a moment of stillness; presses wait in edges until the game moves again
    hitStop--;
    P.px = P.x; P.py = P.y; cam.px = cam.x; cam.py = cam.y;
    return;
  }
  G.time++;
  P.px = P.x; P.py = P.y; cam.px = cam.x; cam.py = cam.y;
  if (P.inv > 0) P.inv--;
  if (P.drop > 0) P.drop--;
  if (P.ropeRelease > 0) P.ropeRelease--;
  stepMovers();
  if (mode === "death") return;
  const belt = beltUnder();
  // a conveyor belt carries him along (a wall still stops him), also while a missed rope or a caught creature flies back;
  // a bump from the belt keeps his own speed, so he can still walk away from the wall it pushed him against
  if (belt && (!P.hook || P.hook.phase === "miss" || P.hook.phase === "catch")) { const vx = P.vx; moveX(belt * BELT.speed); P.vx = vx; }
  const ax = (held.right ? 1 : 0) - (held.left ? 1 : 0);
  // tap a direction twice and hold it to run (works on every device, also without a run button)
  if (ax !== P.lastAx) {
    P.dash = !!ax && ax === P.relDir && G.time - P.relTime <= 15;
    if (!ax && P.lastAx) { P.relDir = P.lastAx; P.relTime = G.time; }
    P.lastAx = ax;
  }
  if (edges.jump) P.buffer = PHYS.buffer; else if (P.buffer > 0) P.buffer--;

  // doors and the exit (↑)
  if (edges.up) {
    const d = doorHere();
    if (d === "exit") { clearEdges(); if (!(coopHook && coopHook.on() && coopHook.exit())) finishLevel(); return; }
    if (d) { clearEdges(); return useDoor(d); }
    const sw = switchHere();
    if (sw && (P.onGround || (P.swim && P.swim.dive))) { edges.up = false; useSwitch(sw); }
    else { const bot = robotHere(); if (bot) { edges.up = false; robotAsk(bot); } } // ↑ at a robot: say it again
  }
  // aim the flashlight: ↑ / ↓ tilt it up or down (slowly back to straight ahead when you let go)
  const tiltTo = tool === "lamp" ? (held.up ? -0.6 : held.down ? 0.55 : 0) : 0;
  P.tilt = (P.tilt || 0) + (tiltTo - (P.tilt || 0)) * 0.15;

  // the tool in your hand
  if (edges.act && tool === "hook" && !P.hook && !P.swim) fireHook();
  if (P.hook && P.hook.phase !== "miss" && P.hook.phase !== "catch") {
    stepHook(ax);
    P.airTop = null; P.squash = null;
    stepWorld();
    if (mode === "death") return;
    clearEdges();
    updateViewPose(ax);
    const [hx, hy] = camTarget();
    cam.x += (hx - cam.x) * 0.12; cam.y += (hy - cam.y) * 0.14;
    return;
  }
  if (P.hook) stepHook(ax); // a rope that catches a creature or misses flies back while you walk on

  // ladders and ropes
  if (!P.climb) {
    if (held.up && ladderAtBody() && P.buffer === 0) P.climb = true;
    else if (held.down && P.onGround && isClimbable(centreCol(), feetRow() + 1)) { P.climb = true; P.y += 4; }
    else if (held.down && P.onGround && cell(centreCol(), feetRow() + 1) === "=" && cell(centreCol(), feetRow() + 2) === "q") {
      P.climb = true; P.y += TS + 4; // a rope hanging under a plank: climb down past the plank onto it
    }
    if (P.climb) { P.vx = 0; P.vy = 0; P.onGround = false; P.slide = 0; P.runup = 0; P.swim = null; }
  }

  const startingSlide = edges.down && P.onGround && Math.abs(P.vx) > 1.5;
  if (held.down && P.onGround && !P.climb && !P.hook && !P.slide && !startingSlide && !standingOnPlank() && !P.ride) {
    if (P.h > CRAWL_H) { P.y += P.h - CRAWL_H; P.h = CRAWL_H; }
    P.crawl = true;
  } else if (P.h < PLAYER_H && !(P.swim && P.swim.dive)) standPlayer(); // a diver stays stretched out (stepDive())

  if (P.swim) stepSwim(ax);
  else if (P.climb) stepClimb(ax);
  else stepWalk(ax);
  if (P.onGround || P.climb) P.swimAir = null; // firm ground: his breath comes back
  trackFall();

  stepWorld();
  if (mode === "death") return;
  clearEdges();
  updateViewPose(ax);

  // the camera follows smoothly
  const [tx, ty] = camTarget();
  cam.x += (tx - cam.x) * 0.12;
  cam.y += (ty - cam.y) * 0.14;
}

function clearEdges() { edges.jump = edges.up = edges.down = edges.act = false; }

// Doing nothing for a while (P.idle counts the steps, 60 a second): Timmy sits down, takes out his phone, then every
// minute takes a photo of you (a flash), every five minutes waves instead, and after half an hour lies down to sleep.
const IDLE = { sit: 300, phone: 480, photo: 3600, wave: 18000, sleep: 108000, photoLen: 48, flashAt: 24, flashLen: 10, waveLen: 180 };
function idlePose(n) {
  if (n >= IDLE.sleep) return "sleep";
  if (n >= IDLE.photo) {
    if (n % IDLE.wave < IDLE.waveLen) return "wave";
    if (n % IDLE.photo < IDLE.photoLen) return "photo";
  }
  return n >= IDLE.phone ? "phone" : n >= IDLE.sit ? "sit" : "stand";
}
// the click of the camera, at the moment of the flash
function idleSound(n) { if (SFX.shutter && idlePose(n) === "photo" && n % IDLE.photo === IDLE.flashAt) SFX.shutter(); } // an older cached audio.js has no shutter

function updateViewPose(ax) {
  const canLook = !P.climb && !P.hook && !P.slide && tool !== "lamp" && !doorHere() && !switchHere() && !robotHere();
  const lookTo = canLook ? held.up ? -LOOK_DISTANCE : held.down ? LOOK_DISTANCE : 0 : 0;
  P.look += (lookTo - P.look) * 0.18;
  if (Math.abs(lookTo - P.look) < 0.5) P.look = lookTo;
  const still = P.onGround && !ax && !held.up && !held.down && Math.abs(P.vx) < 0.1 && !P.climb && !P.slide && !P.crawl && !P.hook;
  P.idle = still ? P.idle + 1 : 0;
  idleSound(P.idle);
}

function stepDeath() {
  death.t++;
  Object.keys(held).forEach((k) => (held[k] = false));
  clearEdges();
  stepEffects();
  if (death.t >= 42) {
    const msg = death.msg;
    death = null;
    mode = "play";
    respawnNow(msg);
  }
}

function stepClimb(ax) {
  P.ride = null; // climbing leaves a raft or lift behind
  const cx = centreCol();
  P.x += ((cx + 0.5) * TS - P.w / 2 - P.x) * 0.3;
  if (P.buffer > 0) { // jump off the ladder or rope
    for (let y = Math.floor(P.y / TS); y <= feetRow(); y++) if (cell(cx, y) === "q") P.ropeRelease = 8;
    P.climb = false; P.buffer = 0; P.vy = -8.5; P.vx = ax * 3; SFX.jump(); return;
  }
  if (ax && !held.up && !held.down) { P.climb = false; P.vx = ax * 2; return; }
  const vy = held.up ? -2.8 : held.down ? 2.8 : 0;
  if (!vy) return;
  P.walk += Math.abs(vy);
  P.y += vy;
  if (vy < 0 && isSolid(cell(cx, Math.floor(P.y / TS)))) { // bumped his head: a lock over the ladder opens with its key
    const row = Math.floor(P.y / TS);
    touchLock(cx, row);
    if (isSolid(cell(cx, row))) P.y = (row + 1) * TS;
  }
  const fr = feetRow();
  if (!isClimbable(cx, fr)) {
    if (vy < 0 && isClimbable(cx, fr + 1)) {
      P.y = (fr + 1) * TS - P.h; P.vy = 0;
      if (isLadder(cx, fr + 1)) { P.climb = false; P.onGround = true; }
    } else if (vy > 0) { // reached the bottom
      if (isSolid(cell(cx, fr)) || isLedge(cx, fr)) P.y = fr * TS - P.h;
      P.climb = false;
      P.onGround = isSolid(cell(cx, fr)) || isLedge(cx, fr);
    }
  }
}

// A run-up: keep walking the same way on the ground and Timmy speeds up by himself, from walking to running in about
// a second (RUNUP), on every device and without a run button. A jump keeps that speed, so it carries further.
// Turning round, stopping, bumping into something, sliding, climbing or the hook start the run-up again.
const RUNUP = { start: 25, full: 70 };
function runFactor() { return Math.max(0, Math.min(1, (P.runup - RUNUP.start) / (RUNUP.full - RUNUP.start))); }

// Ice (~ in the map): slippery. On it Timmy speeds up and slows down slowly, so he slides on a bit after you let go,
// and turning round takes a moment. Jumps are the same as anywhere.
const ICE = { acc: 0.14, turn: 0.24, slow: 0.96 };
function onIce() {
  if (!P.onGround) return false;
  const row = feetRow() + 1, l = Math.floor((P.x + 1) / TS), r = Math.floor((P.x + P.w - 1) / TS);
  return cell(l, row) === "~" || cell(r, row) === "~";
}

// Conveyor belts ({ to the left, } to the right): solid blocks whose top runs. Standing on one carries Timmy along at
// BELT.speed, also while he walks (with it he goes faster, against it slower). In the air nothing pushes him.
const BELT = { speed: 1.3 };
function beltUnder() {
  if (!P.onGround || P.climb) return 0;
  const row = feetRow() + 1, c = cell(centreCol(), row);
  const under = c === "{" || c === "}" ? c : [cell(Math.floor((P.x + 1) / TS), row), cell(Math.floor((P.x + P.w - 1) / TS), row)].find((k) => k === "{" || k === "}");
  return under === "}" ? 1 : under === "{" ? -1 : 0;
}

function updraftAtPlayer() {
  const x = Math.floor((P.x + P.w / 2) / TS), y = Math.floor((P.y + P.h / 2) / TS);
  return R.updrafts.some((updraft) => x === updraft.x && y >= updraft.top && y <= updraft.y);
}

function stepWalk(ax) {
  const ice = onIce();
  if (P.onGround && !P.crawl) {
    if (ax && ax === Math.sign(P.vx) && !P.slide) P.runup++;
    else if (!ax || ax !== Math.sign(P.vx || ax)) P.runup = 0;
  } else if (P.crawl) P.runup = 0;
  const top = P.crawl ? PHYS.crawl : held.run || P.dash ? PHYS.run : PHYS.walk + (PHYS.run - PHYS.walk) * runFactor();
  if (P.slide) { // sliding on your belly: ← → do nothing, you slow down by yourself
    P.vx *= P.onGround ? 0.984 : 0.99;
    if (--P.slide <= 0 || Math.abs(P.vx) < 0.9) P.slide = 0;
    if (P.onGround && G.time % 3 === 0) parts.push({ x: P.x + P.w / 2 - P.face * 14, y: P.y + P.h - 2, vx: -P.face * (0.5 + Math.random()), vy: -0.6 - Math.random() * 1.4, t: 18, col: R.theme === "forest" ? "#c09060" : R.theme === "snow" || R.theme === "ice" ? "#f4fbff" : "#cfc8d8" });
  } else if (ax) {
    P.face = ax;
    const acc = P.crawl ? (Math.sign(P.vx) === -ax ? 0.4 : 0.3) : ice ? (Math.sign(P.vx) === -ax ? ICE.turn : ICE.acc) : P.onGround ? (Math.sign(P.vx) === -ax ? 0.9 : 0.55) : 0.38;
    // speed up to the top speed, never past it; above it (after running) ease back down to it
    const nv = P.vx + ax * acc;
    P.vx = Math.abs(nv) <= top ? nv : Math.sign(nv) * Math.max(top, Math.min(Math.abs(nv), Math.abs(P.vx) - 0.25));
  } else {
    P.vx *= ice ? ICE.slow : P.onGround ? 0.72 : 0.95;
    if (Math.abs(P.vx) < 0.1) P.vx = 0;
    if (ice && Math.abs(P.vx) > 1.2 && G.time % 6 === 0) parts.push({ x: P.x + P.w / 2, y: P.y + P.h - 2, vx: -Math.sign(P.vx) * 0.5, vy: -0.4 - Math.random() * 0.6, t: 12, col: "#e8f8ff" });
  }
  if (P.climbOut > 0) P.climbOut--;
  P.vy += P.vy < 0 && !held.jump && !P.climbOut ? PHYS.gravCut : PHYS.grav; // climbing out of the water is a full hop, even on a tap
  if (P.vy > PHYS.maxFall) P.vy = PHYS.maxFall;
  // The umbrella floats down normally, but an open umbrella catches a marked rising-air current.
  const glide = tool === "umbrella" && !P.onGround && P.vy > 0 && (held.jump || held.act) && !P.slide;
  if (glide) { P.vy = Math.min(P.vy, PHYS.glide); if (!P.glide) SFX.umbrella(); }
  const updraft = tool === "umbrella" && (held.jump || held.act) && !P.slide && updraftAtPlayer();
  if (updraft) { P.vy = Math.min(P.vy, PHYS.updraft); if (!P.glide) SFX.umbrella(); }
  P.glide = glide || updraft;
  P.coyote = P.onGround ? PHYS.coyote : P.coyote - 1;
  // ↓ while walking: a belly slide; ↓ standing still on a plank: drop through it
  if (edges.down && P.onGround && !P.slide) {
    if (Math.abs(P.vx) > 1.5) {
      P.face = Math.sign(P.vx); P.vx = P.face * Math.max(PHYS.slide, Math.abs(P.vx) + 0.8); P.slide = 50; SFX.slide();
    } else if (standingOnPlank() || P.ride) { P.drop = 14; P.onGround = false; P.coyote = 0; P.ride = null; }
  }
  if (P.buffer > 0 && P.crawl) standPlayer();
  if (P.buffer > 0 && P.coyote > 0 && !P.crawl) {
    // jumping ends a slide, at your normal speed, so a slide never makes a jump longer
    if (P.slide) { P.slide = 0; P.vx = Math.sign(P.vx) * Math.min(Math.abs(P.vx), top); }
    P.vy = PHYS.jump; P.buffer = 0; P.coyote = 0; P.onGround = false; SFX.jump();
    P.squash = { t: FEEL.stretch, len: FEEL.stretch, k: 1, a: 1 }; // a short stretch as he leaves the ground
    puff(4, 0.8, 0.5);
  }
  moveX(P.vx);
  if (P.vx === 0) P.runup = 0;
  if (P.slide && P.vx === 0) P.slide = 0; // bumped into a wall
  // dust from Timmy's heels at full speed
  if (P.onGround && !P.slide && Math.abs(P.vx) > PHYS.walk + 0.6 && G.time % 5 === 0)
    parts.push({ x: P.x + P.w / 2 - P.face * 8, y: P.y + P.h - 2, vx: -P.face * (0.4 + Math.random() * 0.6), vy: -0.5 - Math.random(), t: 14, col: R.theme === "forest" ? "#d0a878" : R.theme === "snow" || R.theme === "ice" ? "#f4fbff" : "#cfc8d8" });
  P.onGround = false; P.ride = null;
  moveY(P.vy);
  if (P.onGround && !P.slide) P.walk += Math.abs(P.vx);
}

// a bounce off a spring mushroom or a jelly: up high, higher when you hold jump
function bounce(thing, extra) {
  P.vy = (held.jump ? FRIENDS.bounceHeld : FRIENDS.bounce) + extra;
  P.onGround = false; P.coyote = 0; P.slide = 0; P.runup = Math.max(P.runup, 0);
  if (thing) thing.squash = 12;
  SFX.boing();
}

function stepFriends(box) {
  for (const sp of R.springs) if (sp.squash > 0) sp.squash--;
  for (const f of R.friends) {
    f.t++;
    if (f.kind === "j") {
      // hop: a moment squashed on the ground, then up and down in an arc
      const prev = f.y, p = (f.t % FRIENDS.hop) / FRIENDS.hop;
      f.y = f.base - f.h - (p < 0.15 ? 0 : FRIENDS.hopHigh * 4 * ((p - 0.15) / 0.85) * (1 - (p - 0.15) / 0.85));
      f.vy = f.y - prev;
      if (f.squash > 0) f.squash--;
      if (p < 0.03 && f.t > 5) f.squash = Math.max(f.squash, 6);
      if (!P.hook && overlap(box, f, 0)) {
        if (P.vy >= f.vy && P.py + P.h <= prev + 8) { P.y = f.y - P.h; bounce(f, Math.min(0, f.vy) * 0.9); }
        else { const left = P.x + P.w / 2 < f.x + f.w / 2; P.x = left ? f.x - P.w : f.x + f.w; P.vx = 0; } // a gentle push, never a hurt
      }
    } else if (f.kind === "n") {
      const dx = P.x + P.w / 2 - (f.x + f.w / 2), dy = P.y + P.h - (f.y + f.h);
      const seen = Math.abs(dx) < 7 * TS && Math.abs(dy) < 2.5 * TS;
      f.face = Math.sign(dx) || f.face;
      f.near = Math.abs(dx) < 3 * TS && Math.abs(dy) < 2 * TS;
      f.vx = seen && Math.abs(dx) > 1.6 * TS ? Math.sign(dx) * 0.8 : 0; // walks up to you, then stops to talk
      if (f.vx) {
        f.x += f.vx;
        const front = f.vx > 0 ? Math.floor((f.x + f.w) / TS) : Math.floor(f.x / TS), row = Math.floor((f.y + f.h - 1) / TS);
        if (blocksCreature(cell(front, row)) || cell(front, row) === "^" || cell(front, row) === ":" || cell(front, row) === "L" || !(isSolid(cell(front, row + 1)) || isLedge(front, row + 1))) { f.x -= f.vx; f.vx = 0; } // waits at an edge or the water
        f.walk = (f.walk || 0) + Math.abs(f.vx);
      }
      const say = robotTip(f.tip);
      f.say = say; // the tip moves on with what Timmy has done
      if (f.ask > 0) f.ask--;
      // each tip is said aloud once a level (also after a fall back to the checkpoint); after that the bubble shows it
      // without a word, until Timmy asks again: ↑ at the robot, or a click or tap on it (robotAsk())
      if (f.near && !G.spoken.has(say)) robotAsk(f);
    } else if (f.kind === "c") {
      const dx = P.x + P.w / 2 - (f.x + f.w / 2), dy = P.y + P.h - (f.y + f.h);
      f.happy = Math.abs(dx) < 2.5 * TS && Math.abs(dy) < 1.5 * TS;
      if (f.happy) {
        f.face = Math.sign(dx) || 1;
        if (--f.heart <= 0) { f.heart = 100; pops.push({ text: "❤", x: f.x + f.w / 2, y: f.y - 6, t: 50, col: "#ff6a8a" }); SFX.coo(); }
      } else {
        // inch along: it only moves while it stretches out
        const step = f.vx * Math.max(0, Math.sin(f.t * 0.09)) * 2.2;
        f.x += step; f.face = Math.sign(f.vx);
        const front = f.vx > 0 ? Math.floor((f.x + f.w) / TS) : Math.floor(f.x / TS), row = Math.floor((f.y + f.h - 1) / TS);
        if (blocksCreature(cell(front, row)) || cell(front, row) === "^" || cell(front, row) === ":" || cell(front, row) === "L" || !(isSolid(cell(front, row + 1)) || isLedge(front, row + 1))) { f.x -= step; f.vx = -f.vx; } // turns at the water too
      }
    } else if (f.kind === "t") { // a sea turtle: it paddles slowly to and fro under the water, and comes to say hello
      f.t++;
      if (!f.settled) { // one that starts in the top row of the water sinks a little first
        f.settled = true;
        for (let i = 0; i < 2 * TS && !underWater(f.x + f.w / 2, f.y0 - 8) && underWater(f.x + f.w / 2, f.y0 + f.h + 8); i++) f.y = ++f.y0;
      }
      const dx = P.x + P.w / 2 - (f.x + f.w / 2), dy = P.y + P.h / 2 - (f.y + f.h / 2);
      f.happy = Math.abs(dx) < 2.5 * TS && Math.abs(dy) < 2 * TS;
      if (f.happy) {
        f.face = Math.sign(dx) || f.face;
        if (--f.heart <= 0) { f.heart = 100; pops.push({ text: "❤", x: f.x + f.w / 2, y: f.y - 6, t: 50, col: "#ff6a8a" }); SFX.coo(); }
      } else {
        const nx = f.x + f.vx, front = f.vx > 0 ? nx + f.w + 4 : nx - 4;
        if (underWater(front, f.y0 - 4) && underWater(front, f.y0 + f.h + 4)) f.x = nx; else f.vx = -f.vx;
        f.face = Math.sign(f.vx);
      }
      const ny = f.y0 + Math.sin(f.t / 40) * 4;
      if (underWater(f.x + f.w / 2, ny - 4) && underWater(f.x + f.w / 2, ny + f.h + 2)) f.y = ny;
    }
  }
  stepFish();
  for (const b of R.birds) {
    b.t++;
    if (b.gone > 0) { // away for a while; back home when you are not near
      if (--b.gone <= 0) { if (Math.abs(P.x - b.hx) < 9 * TS) b.gone = 120; else { b.x = b.hx; b.y = b.hy; b.fly = 0; } }
      continue;
    }
    if (b.fly) {
      b.fly++; b.x += b.vx; b.y += b.vy; b.vy -= 0.03;
      if (b.fly > 240) { b.gone = 600; b.fly = 0; }
    } else if (Math.abs(P.x + P.w / 2 - b.x) < 3.5 * TS && Math.abs(P.y + P.h - b.y) < 3 * TS) {
      b.fly = 1; b.face = P.x + P.w / 2 < b.x ? 1 : -1; b.vx = b.face * (1.6 + Math.random()); b.vy = -2.2 - Math.random();
      if (G.time - (G.chirp ?? -99) > 30) { G.chirp = G.time; SFX.chirp(); }
    }
  }
}

function stepWorld() {
  const box = { x: P.x, y: P.y, w: P.w, h: P.h };
  // Spikes take one heart every half-second of continuous contact.
  const l = Math.floor((P.x + 2) / TS), r = Math.floor((P.x + P.w - 2) / TS), fr = Math.floor((P.y + P.h - 2) / TS);
  let onSpikes = false;
  for (let x = l; x <= r; x++) if (cell(x, fr) === "^" && P.y + P.h > fr * TS + 12) {
    onSpikes = true;
    break;
  }
  if (onSpikes) {
    if (P.spikeTime > 0) P.spikeTime--;
    if (P.spikeTime === 0) {
      P.spikeTime = 30;
      P.hearts--;
      SFX.hurt();
      if (P.hearts <= 0) return respawn(T("Ouch! Try again.", "Au! Probeer het nog eens."));
      onHud();
      pop(T("Ouch, spikes!", "Au, stekels!"), P.x + P.w / 2, P.y - 10, "#ffd0d0");
    }
  } else {
    P.spikeTime = 0;
  }
  if (P.y > R.h * TS + 40) { P.hearts--; SFX.hurt(); return respawn(T("Whoops!", "Oeps!")); }
  if (inLava()) { // lava: far too hot to swim in, straight back to the checkpoint
    P.hearts--; SFX.sizzle?.(); burst(P.x + P.w / 2, P.y + P.h, "#ffb040", 16);
    return respawn(T("Hot, hot, hot!", "Heet, heet, heet!"));
  }
  // deep water (:): a big splash, and Timmy swims (stepSwim)
  if (!P.swim && !P.climb && P.vy >= 0 && inWater()) startSwim(); // not on the way up, jumping out

  // the flashlight finds hidden gems and doors, and scares bats away
  const b = beam();
  if (b) {
    for (const gm of R.gems) if (gm.hidden && !gm.seen && !gm.taken && inBeam(b, (gm.x + 0.5) * TS, (gm.y + 0.5) * TS)) {
      gm.seen = true; SFX.reveal(); burst((gm.x + 0.5) * TS, (gm.y + 0.5) * TS, "#ffffff", 8);
    }
    for (const d of R.doors) if (d.hidden && !d.seen && inBeam(b, (d.x + 0.5) * TS, d.y * TS)) {
      d.seen = true; SFX.reveal(); burst((d.x + 0.5) * TS, d.y * TS, "#ffe08a", 16);
      pop(T("A hidden door!", "Een verborgen deur!"), (d.x + 0.5) * TS, (d.y - 2) * TS, "#ffe08a", true);
    }
    for (const e of R.enemies) if (e.kind === "v" && !e.dead && inBeam(b, e.x + e.w / 2, e.y + e.h / 2)) {
      if (!e.scared) SFX.spot("v", 0.8);
      e.scared = 150;
    }
  }
  // secrets show themselves when you step into them
  for (const sc of R.secrets) if (!sc.found && sc.cells.some(([x, y]) => overlap(box, { x: x * TS, y: y * TS, w: TS, h: TS }, 2))) {
    sc.found = true; R.dirty = true; G.secrets++; SFX.secret();
    pop(T("A secret place! ✨", "Een geheime plek! ✨"), P.x + P.w / 2, P.y - 12, "#ffe08a", true);
  }
  for (const page of R.journal) if (!page.taken && page.secret && page.secret.found && overlap(box, { x: page.x * TS + 6, y: page.y * TS + 6, w: 20, h: 20 })) {
    page.taken = true; onJournalFound(page.id); SFX.secret();
    burst((page.x + 0.5) * TS, (page.y + 0.5) * TS, "#ffe08a", 12);
    pops.push({ text: T("A journal page! 📜", "Een dagboekpagina! 📜"), x: P.x + P.w / 2, y: P.y - 20, t: 180, col: "#ffe08a" });
  }
  // a maker's note: being by it (in a found secret) shows its text for a while (NOTE_SHOW steps, so a note in a
  // hollow over a fake ceiling, which you jump into and fall out of, can still be read), and the first time Timmy reads
  // it aloud. Not at once: first the secret's own "A secret place!" floats away (NOTE_WAIT steps).
  for (const n of R.notes || []) {
    if (!n.secret.found) continue;
    if (n.wait === undefined) n.wait = NOTE_WAIT;
    if (n.wait > 0) n.wait--;
    const close = Math.abs(P.x + P.w / 2 - (n.x + 0.5) * TS) < TS * 1.6 && P.y < (n.y + 2) * TS && P.y + P.h > n.y * TS;
    if (close) n.visited = true;
    if (n.wait === 0 && (close || (n.visited && !n.read))) {
      n.show = NOTE_SHOW;
      if (!n.read) { n.read = true; SFX.secret(); if (typeof speak === "function") speak(n.text); }
    } else if (n.show > 0) n.show--;
    n.near = n.show > 0;
  }
  for (const h of R.hearts) if (!h.taken && (!h.secret || h.secret.found) && overlap(box, { x: h.x * TS + 6, y: h.y * TS + 6, w: 20, h: 20 })) {
    h.taken = true; P.hearts = Math.min(3, P.hearts + 1); SFX.key(); burst((h.x + 0.5) * TS, (h.y + 0.5) * TS, "#ff6a8a", 14);
    pop("❤", (h.x + 0.5) * TS, h.y * TS - 6, "#ff6a8a"); onHud();
  }

  for (const gm of R.gems) if (!gm.taken && (!gm.hidden || gm.seen) && (!gm.secret || gm.secret.found) && overlap(box, { x: gm.x * TS + 8, y: gm.y * TS + 6, w: 16, h: 20 })) {
    gm.taken = true; G.gems++; burst((gm.x + 0.5) * TS, (gm.y + 0.5) * TS, "#9ff3ff", 6); onHud();
    // several in a row: each a step higher on the scale, within about a second of the last
    G.gemRun = G.time - (G.gemAt ?? -999) <= FEEL.gemRun ? Math.min(GEM_STEPS.length - 1, (G.gemRun || 0) + 1) : 0;
    G.gemAt = G.time;
    SFX.gem(GEM_STEPS[G.gemRun]);
    fxs.push({ k: "gem", gm, t: 8, len: 8 }); // it grows for a moment before it vanishes
  }
  for (const it of R.items) if (!it.taken && overlap(box, { x: it.x * TS + 4, y: it.y * TS + 4, w: 24, h: 24 })) {
    it.taken = true; G.keys.add(it.k); (SFX.jingle || SFX.key)();
    burst((it.x + 0.5) * TS, (it.y + 0.5) * TS, KEY_COLOUR[it.k], 18);
    pop(KEY_NAME[it.k], (it.x + 0.5) * TS, it.y * TS - 6, KEY_COLOUR[it.k], true);
    hitStop = Math.max(hitStop, FEEL.keyStop);
    onKeyFound(it.k, (it.x + 0.5) * TS, (it.y + 0.5) * TS); // it flies to its slot in the top bar (main.js)
    onHud();
  }

  for (const t of R.tools) if (!t.taken && overlap(box, { x: t.x * TS + 2, y: t.y * TS + 2, w: 28, h: 28 })) {
    t.taken = true; owned.add(t.t); if (!TOOLS[t.t].passive) tool = t.t; // gear you wear (diving gear) leaves the tool in your hand
    SFX.key(); burst((t.x + 0.5) * TS, (t.y + 0.5) * TS, "#ffe08a", 24);
    pops.push({ text: TOOLS[t.t].found, x: (t.x + 0.5) * TS, y: t.y * TS - 10, t: 200, col: "#ffe08a" });
    if (typeof speak === "function") speak(TOOLS[t.t].found);
    onToolFound(t.t);
  }

  for (const e of R.enemies) {
    if (e.dead) { e.dead++; continue; }
    if (e.flinch > 0) e.flinch--;
    const me = coopHook ? coopHook.aim(e) : null; // together: it goes for the nearest of you two (P is the other one for a moment)
    try { stepEnemy(e); } finally { if (me) P = me; }
    if (e.dead) continue;
    if (e.kind === "m" && e.tongue && !P.inv && tongueTouches(e, box)) { hurt(e.x + e.w / 2); continue; }
    if (e.kind !== "K" && !overlap(box, e, 3)) continue;
    const stomp = P.vy > 0 && P.py + P.h <= e.y + 10;
    if (e.kind === "J") { // a jellyfish stings: it cannot be beaten, only avoided
      if (P.inv <= 0) { SFX.sting(); pop(T("Ouch, a jellyfish!", "Au, een kwal!"), P.x + P.w / 2, P.y - 12, "#ffb8e8"); }
      hurt(e.x + e.w / 2); continue;
    }
    if (e.kind === "K") { // the lava giant: only a jump on its head while it kneels, its fists stuck in the ground
      if (e.state === "cool") continue;
      const hb = giantBox(e);
      if (!overlap(box, hb, 3)) continue;
      if (e.state === "stuck") { if (!e.flinch && P.vy > 0 && P.py + P.h <= hb.y + 14) giantBop(e); } // kneeling, it cannot hit you: only its head counts
      else if (!e.flinch) hurt(e.x + e.w / 2);
      continue;
    }
    if (e.kind === "M") { // the sea monster: only a bop on its head while it is dizzy counts, three times
      if (e.state === "stun" && !e.flinch) { if (P.y + P.h / 2 < e.y + e.h * 0.55) monsterBop(e); }
      else if (e.state !== "stun" && !e.flinch) hurt(e.x + e.w / 2);
      continue;
    }
    if (e.kind === "m") { // the big bog toad: only a jump on its back counts, three times
      if (stomp) toadStomp(e);
      else if (!e.flinch) hurt(e.x + e.w / 2);
      continue;
    }
    if (stomp || P.slide) { // jump on it, or slide into it
      e.dead = 1; SFX.stomp();
      if (stomp) { P.vy = held.jump ? -11 : -7; stompFx(P.x + P.w / 2, P.y + P.h, held.jump); if (held.jump) SFX.boing(); }
      burst(e.x + e.w / 2, e.y + e.h / 2, e.kind === "w" ? "#c79cff" : e.kind === "a" ? "#775064" : e.kind === "f" ? "#7fcf5a" : "#a58ad8", 10);
    } else hurt(e.x + e.w / 2);
  }
  R.enemies = R.enemies.filter((e) => e.dead < 40);
  stepIcicles(box);
  stepGeysers(box);
  stepLavafalls(box);
  stepShots(box);
  stepClouds(box);
  stepFriends(box);

  stepEffects();
}

function stepEnemy(e) {
  if (e.kind === "w") stepWalker(e);
  else if (e.kind === "m") stepToad(e);
  else if (e.kind === "f") stepFrog(e);
  else if (e.kind === "v") stepBat(e);
  else if (e.kind === "J") stepJelly(e);
  else if (e.kind === "M") stepMonster(e);
  else if (e.kind === "K") stepGiant(e);
  else stepSpider(e);
}

function stepEffects() {
  if (rumble > 0) rumble--;
  stepFx();
  for (const p of parts) { p.x += p.vx; p.y += p.vy; p.vy += p.bubble ? 0 : 0.15; p.t--; } // bubbles rise steadily
  for (let i = parts.length - 1; i >= 0; i--) if (parts[i].t <= 0) parts.splice(i, 1);
  for (const p of pops) { p.t--; p.y -= 0.5; }
  for (let i = pops.length - 1; i >= 0; i--) if (pops[i].t <= 0) pops.splice(i, 1);
}
// Creatures come for you: close by (about 6 tiles) and at about the same height, a creature turns towards you and
// goes 1.4× its own pace, with a sound when it spots you. At a wall, an edge or spikes it waits instead of turning
// (it never jumps after you). Further away, or while you blink after a hit, it wanders again.
function chase(e, rangeX, rangeY) {
  if (e.spd === undefined) e.spd = Math.abs(e.vx) || 1;
  const dx = P.x + P.w / 2 - (e.x + e.w / 2), dy = P.y + P.h / 2 - (e.y + e.h / 2);
  const near = P.inv <= 0 && Math.abs(dx) < rangeX && Math.abs(dy) < rangeY;
  if (near) {
    if (!e.chase && G.time - (e.spotted ?? -999) > 300 && G.time - (G.spotSound ?? -999) > 60) {
      e.spotted = G.spotSound = G.time; SFX.spot(e.kind, 1 - Math.abs(dx) / rangeX * 0.5);
    }
    e.chase = true;
    e.vx = Math.abs(dx) < 4 ? 0 : Math.sign(dx) * e.spd * 1.4;
  } else if (e.chase) { e.chase = false; e.vx = (Math.sign(e.vx) || (Math.random() < 0.5 ? -1 : 1)) * e.spd; }
  return near ? dy : null;
}

// Falling icicles (! in the map, like in TripScouts): an icicle hangs under the rock. Walk underneath it and it
// shakes for a moment (ICICLE.warn steps, with a crack), then falls. It costs a heart when it hits you (and pushes
// you away, like a creature) and shatters on the ground, a plank or you. A creature it lands on is knocked out, as when
// you jump on it. Gone is gone: it does not grow back.
const ICICLE = { warn: 22, grav: 0.5, maxFall: 11, reach: 12 };
// Puffy clouds (- in the map): you stand on them like a plank, but not for long. Stand on one and it wobbles for
// CLOUD.warn steps, then puffs away (the whole cloud, every - of its run); CLOUD.back steps later it comes back,
// once nobody is in its way. Keep moving and they carry you across.
const CLOUD = { warn: 40, back: 170 };
const NOTE_WAIT = 80, NOTE_SHOW = 150; // steps after a secret is found before a maker's note in it shows its text; how long the text stays
// Rafts and lifts (> in the map, with a track of , or ;): they glide along their track at MOVER.speed and wait
// MOVER.wait steps at each end. Stand on one and it carries you (P.ride); ↓ standing still drops you through, as on a plank.
// Stay out from under a lift that comes down: on the ground it squashes you (a heart, and back to the last door).
const MOVER = { speed: 1.1, wait: 45, thick: 12 }; // thick: how far the underside of a raft or lift lies below its top
function stepMovers() {
  // in a room with power the lifts only move once the lever has set the cogs going (G.powered)
  const still = R.power && !G.powered;
  if (G.powered) G.powerT++;
  const shared = !!coopHook && coopHook.on(); // together: they go by the shared clock (moverAt() in coop.js)
  if (still && P.ride && P.onGround && G.time - G.stillMsg > 240) {
    G.stillMsg = G.time;
    pop(T("The hoist won't move: the cogs are standing still.", "De lift beweegt niet: de tandwielen staan stil."), P.x + P.w / 2, P.y - 12, "#ffe08a", true);
  }
  for (const m of R.movers) {
    m.px = m.x; m.py = m.y;
    if (still) { m.dx = m.dy = 0; continue; }
    if (shared) continue;
    const k = m.lift ? "y" : "x";
    if (m.wait > 0) m.wait--;
    else {
      m[k] += m.dir * MOVER.speed;
      if (m[k] >= m.max) { m[k] = m.max; m.dir = -1; m.wait = MOVER.wait; }
      else if (m[k] <= m.min) { m[k] = m.min; m.dir = 1; m.wait = MOVER.wait; }
    }
    m.dx = m.x - m.px; m.dy = m.y - m.py;
  }
  if (shared) {
    if (!still) coopHook.movers();
    for (const m of R.movers) { m.dx = m.x - m.px; m.dy = m.y - m.py; }
  }
  // carried along: sideways as far as walls allow, and up or down with it
  const m = P.ride;
  if (m && P.onGround && !P.climb && !P.hook) {
    if (m.dx) moveX(m.dx);
    const dy = m.y - P.h - P.y;
    if (dy < 0) moveY(dy); else P.y += dy; // going up, a ceiling over his head stops him
    if (P.y + P.h > m.y + 0.5) P.ride = null; // the lift went on without him: he drops off
    else if (P.x + P.w - 2 <= m.x || P.x + 2 >= m.x + m.w) P.ride = null; // pushed off by a wall
  }
  // a lift coming down on top of Timmy: in the air it pushes him down; on the ground he is squashed, like a fall
  for (const l of R.movers) {
    if (!l.lift || l.dy <= 0 || l === P.ride) continue;
    const over = P.x + P.w - 2 > l.x && P.x + 2 < l.x + l.w, under = l.y < P.y + P.h - 2 && l.y + MOVER.thick > P.y + 2;
    if (!over || !under) continue;
    if (P.onGround || P.climb) {
      for (let i = 0; i < 14; i++) parts.push({ x: P.x + P.w / 2 + (Math.random() - 0.5) * 24, y: P.y + P.h - 4, vx: (Math.random() - 0.5) * 5, vy: -1 - Math.random() * 3, t: 26, col: i % 2 ? "#ffe066" : "#ffffff" });
      P.hearts--; SFX.hurt();
      return respawn(T("Squashed!", "Platgedrukt!"));
    }
    if (P.swim) { P.swim.sink = Math.max(P.swim.sink, 1); continue; } // pushed under the water by a lift
    P.y = l.y + MOVER.thick; P.vy = Math.max(P.vy, l.dy);
  }
}
// Swimming: in deep water Timmy paddles at the surface, head and shoulders out, for a few seconds (SWIM.air steps,
// twice as fast when he lies still). He can paddle to a bank, a plank or a raft and jump out (only where there is one
// within reach, so he cannot hop across a lake). Out of breath, he sinks with a trail of bubbles: a heart, and back
// to the checkpoint. His breath only comes back once he stands on firm ground again.
const SWIM = { air: 160, speed: 1.1, jump: -9, sink: 0.7, under: 56, reach: 26 };
function waterSurface() { // the top of the water under him (a raft's track over the water is water too)
  const l = Math.floor((P.x + 3) / TS), r = Math.floor((P.x + P.w - 3) / TS), feet = Math.floor((P.y + P.h - 10) / TS);
  let best = null;
  for (let x = l; x <= r; x++) {
    let row = feet;
    if (cell(x, row) !== ":") continue;
    while (row > 0 && cell(x, row - 1) === ":") row--;
    if (best === null || row < best) best = row;
  }
  return best === null ? null : best * TS + 8;
}
function startSwim() {
  const surf = waterSurface();
  P.swim = { surf, air: P.swimAir ?? SWIM.air, sink: 0, t: 0, dive: owned.has("dive") && !CHOC_THEMES.includes(R.theme) }; // chocolate is too thick to dive in
  P.vy = Math.min(P.vy, 2); P.vx *= 0.3;
  P.onGround = false; P.ride = null; P.glide = false; P.hook = null; P.slide = 0; P.runup = 0; P.dash = false;
  if (P.h < PLAYER_H) standPlayer();
  const sx = P.x + P.w / 2;
  for (let i = 0; i < 18; i++) parts.push({ x: sx + (Math.random() - 0.5) * 20, y: surf, vx: (Math.random() - 0.5) * 4, vy: -2 - Math.random() * 4, t: 30, col: i % 3 ? "#8fd8f8" : "#ffffff" });
  SFX.splash();
  pop(T("Splash!", "Plons!"), sx, P.y - 10, "#cfeeff");
}
function canClimbOut() { // a bank, a plank or a raft within reach to pull himself up onto
  const row = Math.floor(P.swim.surf / TS), x0 = Math.floor((P.x - SWIM.reach) / TS), x1 = Math.floor((P.x + P.w + SWIM.reach) / TS);
  for (let x = x0; x <= x1; x++) for (const y of [row - 1, row]) {
    const c = cell(x, y);
    if (c !== ":" && (isSolid(c) || isLedge(x, y)) && !isSolid(cell(x, y - 1))) return true;
  }
  return R.movers.some((m) => m.x < P.x + P.w + SWIM.reach && m.x + m.w > P.x - SWIM.reach && m.y > P.swim.surf - 2.2 * TS && m.y < P.swim.surf + TS);
}
function stepSwim(ax) {
  if (P.swim.dive) return stepDive(ax);
  const s = P.swim;
  s.t++;
  P.onGround = false; P.climb = false; P.ride = null;
  if (s.sink > 0) { // out of breath: he slowly goes under, bubbles rising
    s.sink++;
    P.vx *= 0.9; P.y += SWIM.sink;
    if (s.sink % 7 === 0) parts.push({ x: P.x + P.w / 2 + (Math.random() - 0.5) * 10, y: P.y + 8, vx: (Math.random() - 0.5) * 0.6, vy: -1.2, t: 26, col: "#dff6ff", bubble: true });
    if (s.sink >= SWIM.under) { P.hearts--; SFX.hurt(); respawn(T("Glug glug!", "Blub blub!"), true); }
    return;
  }
  if (ax) P.face = ax;
  P.vx += (ax * SWIM.speed - P.vx) * 0.15;
  moveX(P.vx);
  const surf = waterSurface();
  if (surf === null) { P.swim = null; return; } // paddled out of the water (into a shallow bit or onto a step)
  s.surf += (surf - s.surf) * 0.3;
  const target = s.surf - P.h * 0.6 + Math.sin(s.t / 9) * 1.5; // head and shoulders above the water, bobbing
  P.vy = 0; P.y += (target - P.y) * 0.2;
  if (ax && s.t % 9 === 0) parts.push({ x: P.x + P.w / 2 + P.face * 12, y: s.surf - 2, vx: P.face * 0.8, vy: -1.5 - Math.random(), t: 16, col: "#e8f8ff" });
  s.air -= ax ? 1 : 2; // lying still in the water, he tires twice as fast
  P.swimAir = s.air;
  if (s.air <= 0) { s.sink = 1; SFX.splash(); return; }
  if (P.buffer > 0 && canClimbOut()) { // a jump out onto the bank, plank or raft
    P.buffer = 0; P.swim = null; P.vy = SWIM.jump; P.vx = ax * 2.4; P.climbOut = 16; SFX.jump();
    parts.push({ x: P.x + P.w / 2, y: P.y + P.h, vx: 0, vy: -1, t: 14, col: "#ffffff" });
  }
}
// Diving (with the diving gear): Timmy swims anywhere in the water, ← → ↑ ↓ (jump swims up too), stretched out like a
// fish, so his body is as low as when he crawls and he fits through a tunnel one tile high. He never runs out of air.
// At the top of open water he floats with his head out, and a jump takes him out onto a bank, a plank or a raft in reach,
// as when he swims without the gear. Where the water reaches the rock above (a flooded tunnel) there is no surface.
const DIVE = { speed: 2.4, acc: 0.12, head: 14 };
function diveTop() { // the surface of the water he is in: the top of the water column, or null under a ceiling of rock
  const cx = centreCol();
  let row = Math.floor((P.y + P.h / 2) / TS);
  if (cell(cx, row) !== ":") row = Math.floor((P.y + P.h - 4) / TS);
  if (cell(cx, row) !== ":") return undefined;
  while (row > 0 && cell(cx, row - 1) === ":") row--;
  return isSolid(cell(cx, row - 1)) ? null : row * TS + 8;
}
function stepDive(ax) {
  const s = P.swim;
  s.t++; s.air = SWIM.air; P.swimAir = null;
  P.onGround = false; P.climb = false; P.ride = null; P.crawl = false;
  if (P.h > CRAWL_H) { P.y += P.h - CRAWL_H; P.h = CRAWL_H; }
  const ay = (held.down ? 1 : 0) - (held.up || held.jump ? 1 : 0);
  if (ax) P.face = ax;
  P.vx += (ax * DIVE.speed - P.vx) * DIVE.acc;
  P.vy += (ay * DIVE.speed - P.vy) * DIVE.acc;
  moveX(P.vx);
  moveY(P.vy);
  P.onGround = false;
  const surf = diveTop();
  if (surf === undefined) { // out of the water: into an air pocket from the side, or onto a step
    P.swim = null; standPlayer(); return;
  }
  s.under = surf === null || P.y > surf - DIVE.head + 6;
  if (surf !== null) {
    s.surf = surf;
    const top = surf - DIVE.head + Math.sin(s.t / 9) * 1.5; // head out, bobbing
    if (P.y < top) { P.y = top; P.vy = Math.max(P.vy, 0); }
  }
  s.moving = Math.abs(P.vx) > 0.4 || Math.abs(P.vy) > 0.4;
  if (s.under && s.t % 24 === 0) parts.push({ x: P.x + P.w / 2 + P.face * 10, y: P.y + 4, vx: (Math.random() - 0.5) * 0.5, vy: -1.1, t: 40, col: "#dff6ff", bubble: true });
  if (!s.under && ax && s.t % 9 === 0) parts.push({ x: P.x + P.w / 2 + P.face * 12, y: s.surf - 2, vx: P.face * 0.8, vy: -1.5 - Math.random(), t: 16, col: "#e8f8ff" });
  if (!s.under && P.buffer > 0 && canClimbOut() && standPlayer()) { // a jump out onto the bank, plank or raft
    P.buffer = 0; P.swim = null; P.vy = SWIM.jump; P.vx = ax * 2.4; P.climbOut = 16; SFX.jump();
    parts.push({ x: P.x + P.w / 2, y: P.y + P.h, vx: 0, vy: -1, t: 14, col: "#ffffff" });
  }
}
// deep water: the feet more than a third of a tile into a : cell
function inWater() {
  const l = Math.floor((P.x + 3) / TS), r = Math.floor((P.x + P.w - 3) / TS), row = Math.floor((P.y + P.h - 10) / TS);
  for (let x = l; x <= r; x++) if (cell(x, row) === ":") return true;
  return false;
}

function stepClouds(box) {
  for (const c of R.clouds) {
    if (c.state === "on") {
      const feet = P.y + P.h, onIt = P.onGround && Math.abs(feet - c.y * TS) < 2 && P.x + P.w - 2 > c.x0 * TS && P.x + 2 < (c.x1 + 1) * TS;
      if (onIt) { c.state = "shake"; c.t = CLOUD.warn; SFX.puff(0); }
    } else if (c.state === "shake") {
      if (--c.t <= 0) {
        c.state = "gone"; c.t = CLOUD.back;
        for (let x = c.x0; x <= c.x1; x++) { R.grid[c.y][x] = " "; burst((x + 0.5) * TS, (c.y + 0.4) * TS, "#ffffff", 5); }
        SFX.puff(1);
      }
    } else if (c.state === "gone" && --c.t <= 0) {
      if (overlap(box, { x: c.x0 * TS, y: c.y * TS - 4, w: (c.x1 - c.x0 + 1) * TS, h: TS })) { c.t = 10; continue; } // wait until you are out of the way
      c.state = "on"; c.t = 0;
      for (let x = c.x0; x <= c.x1; x++) R.grid[c.y][x] = "-";
    }
  }
}

function stepIcicles(box) {
  for (const ic of R.icicles) {
    if (ic.state === "hang") {
      const under = box.x < ic.x + ICICLE.reach && box.x + box.w > ic.x - ICICLE.reach && box.y + box.h > ic.top &&
        clearLine(ic.x, ic.top + ic.len, box.x + box.w / 2, box.y + 6);
      if (under) { ic.state = "shake"; ic.t = ICICLE.warn; SFX.crack(); }
    } else if (ic.state === "shake") {
      if (--ic.t <= 0) { ic.state = "fall"; ic.vy = 1; }
    } else if (ic.state === "fall") {
      ic.y += ic.vy;
      ic.vy = Math.min(ICICLE.maxFall, ic.vy + ICICLE.grav);
      const tipX = Math.floor(ic.x / TS), tipY = Math.floor((ic.y + ic.len) / TS);
      const spike = { x: ic.x - 6, y: ic.y + 4, w: 12, h: ic.len - 4 };
      const hit = R.enemies.find((e) => !e.dead && !e.caught && overlap(e, spike));
      if (hit && (hit.kind === "J" || hit.kind === "M" || hit.kind === "K")) shatter(ic); // too soft or too big
      else if (hit && hit.kind === "m") { // the bog toad shrugs it off: one less to go, like a stomp
        if (!hit.flinch) { hit.hp--; hit.flinch = TOAD.flinch; SFX.stomp(); if (hit.hp <= 0) hit.dead = 1; }
        shatter(ic);
      } else if (hit) { // it lands on a creature: knocked out, just like when you jump on it
        hit.dead = 1; SFX.stomp(); burst(hit.x + hit.w / 2, hit.y + hit.h / 2, hit.kind === "w" ? "#c79cff" : hit.kind === "a" ? "#775064" : "#a58ad8", 10);
        shatter(ic);
      } else if (overlap(box, spike)) {
        shatter(ic);
        if (P.inv <= 0) pop(T("Ouch, an icicle!", "Au, een ijspegel!"), P.x + P.w / 2, P.y - 12, "#bfe6ff");
        hurt(ic.x);
      } else if (isSolid(cell(tipX, tipY)) || isLedge(tipX, tipY) || ic.y > R.h * TS) shatter(ic);
    }
  }
  if (R.icicles.some((ic) => ic.state === "gone")) R.icicles = R.icicles.filter((ic) => ic.state !== "gone");
}
function shatter(ic) {
  ic.state = "gone"; SFX.shatter();
  const by = Math.min(ic.y + ic.len, Math.floor((ic.y + ic.len) / TS) * TS);
  for (let i = 0; i < 9; i++) parts.push({ x: ic.x + (Math.random() - 0.5) * 10, y: by - 2, vx: (Math.random() - 0.5) * 4, vy: -1.5 - Math.random() * 2.5, t: 22, col: i % 3 ? "#d4f0ff" : "#ffffff" });
}

// ---------- the Volcano Isles ----------
const VOLCANO_THEMES = ["jungle", "volcano", "crystal", "temple"];
// Lava (L): a river or a pool of molten rock, flowing and glowing. Step in it and Timmy goes back to the checkpoint
// with a heart less (like a pit). Creatures turn at it. A raft (>) on lava is a slab of cool rock that drifts along.
function inLava() {
  const l = Math.floor((P.x + 3) / TS), r = Math.floor((P.x + P.w - 3) / TS), row = Math.floor((P.y + P.h - 8) / TS);
  for (let x = l; x <= r; x++) if (cell(x, row) === "L") return true;
  return false;
}
// Geysers (e, on the ground): a vent that bubbles for a while (GEYSER.rest), rumbles and puffs (GEYSER.warn), then
// blows a column of steam up to GEYSER.rows rows high (GEYSER.blow steps). Anyone in the column is lifted up fast
// (GEYSER.lift px per step) and thrown out at the top: about 6 rows above the vent, then on with a jump sideways.
// Stand on the vent and wait. They never hurt. The level check treats a vent as a bouncer that throws you GEYSER_UP rows.
const GEYSER = { rest: 140, warn: 50, blow: 80, rows: 5, lift: 8.5 };
GEYSER.cycle = GEYSER.rest + GEYSER.warn + GEYSER.blow;
function geyserPhase(gy) { const t = gy.t % GEYSER.cycle; return t < GEYSER.rest ? "rest" : t < GEYSER.rest + GEYSER.warn ? "warn" : "blow"; }
function stepGeysers(box) {
  for (const gy of R.geysers) {
    gy.t++;
    const ph = geyserPhase(gy), full = (gy.y - gy.top + 1) * TS;
    gy.h = ph === "blow" ? Math.min(full, gy.h + full / 8) : Math.max(0, gy.h - full / 10); // the column shoots up, and sinks back
    const near = Math.abs((gy.x + 0.5) * TS - (P.x + P.w / 2)) < 10 * TS && Math.abs(gy.y * TS - P.y) < 8 * TS;
    if (near && gy.t % GEYSER.cycle === GEYSER.rest) SFX.geyser?.(0);
    if (near && gy.t % GEYSER.cycle === GEYSER.rest + GEYSER.warn) SFX.geyser?.(1);
    if (ph === "warn" && gy.t % 6 === 0) parts.push({ x: (gy.x + 0.5) * TS + (Math.random() - 0.5) * 12, y: (gy.y + 1) * TS - 4, vx: (Math.random() - 0.5) * 0.6, vy: -1 - Math.random() * 1.5, t: 20, col: "#f4f8ff" });
    const col = { x: gy.x * TS + 5, y: (gy.y + 1) * TS - gy.h, w: TS - 10, h: gy.h };
    if (gy.h > TS && !P.climb && !P.swim && !(P.hook && P.hook.phase === "hang") && overlap(box, col, 0)) {
      P.vy = Math.min(P.vy, -GEYSER.lift); P.onGround = false; P.coyote = 0; P.ride = null; P.slide = 0;
      if (P.hook) P.hook = null;
    }
  }
}
// Lavafalls (V, under the rock): a spout that drips (LAVAFALL.warn), then pours a stream of lava straight down to
// the ground for LAVAFALL.on steps, then stops for LAVAFALL.off steps. Walk under it while it is dry; caught in the
// stream costs a heart and pushes Timmy away (like an icicle), it never sends him back. The level check treats it as air.
const LAVAFALL = { off: 120, warn: 45, on: 95 };
LAVAFALL.cycle = LAVAFALL.off + LAVAFALL.warn + LAVAFALL.on;
function lavafallPhase(f) { const t = f.t % LAVAFALL.cycle; return t < LAVAFALL.off ? "off" : t < LAVAFALL.off + LAVAFALL.warn ? "warn" : "on"; }
function stepLavafalls(box) {
  for (const f of R.lavafalls) {
    f.t++;
    const ph = lavafallPhase(f), full = (f.bottom - f.y + 1) * TS;
    f.len = ph === "on" ? Math.min(full, f.len + 9) : 0;
    if (ph === "on" && f.len >= full && f.t % 30 === 0 && Math.abs((f.x + 0.5) * TS - (P.x + P.w / 2)) < 9 * TS) SFX.pour?.();
    if (ph === "warn" && f.t % 14 === 0) parts.push({ x: (f.x + 0.5) * TS, y: f.y * TS + 6, vx: 0, vy: 1.5, t: Math.min(40, (f.bottom - f.y + 1) * 10), col: "#ff9a30" });
    if (ph === "on" && f.len >= full && f.t % 5 === 0) parts.push({ x: (f.x + 0.5) * TS + (Math.random() - 0.5) * 16, y: (f.bottom + 1) * TS - 4, vx: (Math.random() - 0.5) * 2, vy: -1.5 - Math.random() * 2, t: 16, col: Math.random() < 0.5 ? "#ffd040" : "#ff7020" });
    if (ph === "on" && overlap(box, { x: f.x * TS + 8, y: f.y * TS, w: TS - 16, h: f.len }, 0) && P.inv <= 0) {
      pop(T("Ouch, hot!", "Au, heet!"), P.x + P.w / 2, P.y - 12, "#ffb040"); SFX.sizzle?.();
      hurt((f.x + 0.5) * TS);
    }
  }
}

// The lava giant (K in the map, in the heart of the volcano): the great boss at the very end, a giant of black rock
// with lava glowing through its cracks, four tiles wide and more than four tall. It stomps towards Timmy. Close by it
// raises both fists (GIANT.warn steps, the warning: it roars and its cracks glow white) and slams them into the
// ground: a shock wave of fire runs along the floor both ways (jump over it). Its fists are stuck then and it kneels
// for GIANT.stuck steps: only now its head is low enough to jump on. Further away it throws glowing rocks in an arc
// at the spot where Timmy stands (step aside). Each bop makes it angrier: faster, rocks more often and more of them.
// After GIANT.hp bops it cools down to stone and, like a lever, opens every gate in the level.
const GIANT = { w: 112, h: 136, hp: 3, speed: 0.8, sight: 16 * TS, reach: 5 * TS, warn: 55, slam: 14, stuck: 170, cool: 110, wind: 34, kneel: 62, flinch: 60, wave: 4.2, waveLife: 90, rockT: 52, grav: 0.25 };
const giantAnger = (e) => 1 + (GIANT.hp - e.hp) * 0.4; // 1, 1.4, 1.8
function giantBox(e) { const k = e.kneel * GIANT.kneel; return { x: e.x + 14, y: e.y + k + 6, w: e.w - 28, h: e.h - k - 6 }; }
function giantGround(e, nx) { // ground under both feet, no lava, no wall in the way
  const fy = Math.floor((e.y + e.h + 2) / TS);
  for (const fx of [nx + 16, nx + e.w - 16]) { const c = cell(Math.floor(fx / TS), fy); if (!(isSolid(c) || isLedge(Math.floor(fx / TS), fy)) || c === "L") return false; }
  for (let y = Math.floor((e.y + 8) / TS); y <= Math.floor((e.y + e.h - 4) / TS); y++) for (const fx of [nx + 10, nx + e.w - 10]) if (isSolid(cell(Math.floor(fx / TS), y))) return false;
  return true;
}
function stepGiant(e) {
  e.t++;
  const ang = giantAnger(e), mx = e.x + e.w / 2, dx = P.x + P.w / 2 - mx, dy = P.y + P.h - (e.y + e.h);
  const sees = mode === "play" && Math.abs(dx) < GIANT.sight && Math.abs(dy) < 7 * TS;
  if (e.cool > 0) e.cool -= ang;
  if (e.state === "cool") { // turning to stone, then it crumbles
    e.kneel = Math.min(1, e.kneel + 0.02);
    if (++e.wait > 150) { e.dead = 1; burst(mx, e.y + e.h * 0.6, "#6a6068", 30); rumble = 20; }
    return;
  }
  if (e.state === "walk") {
    e.kneel = Math.max(0, e.kneel - 0.05);
    if (sees && Math.abs(dx) > 20) e.dir = Math.sign(dx);
    const sp = GIANT.speed * ang * (sees ? 1 : 0.5), nx = e.x + e.dir * sp;
    if (Math.abs(dx) > e.w / 2 + 34 || !sees) { if (giantGround(e, nx)) e.x = nx; else if (!sees) e.dir = -e.dir; } // it stops a little way off, to slam
    if (e.t % 48 === 0 && sees) { rumble = Math.max(rumble, 4); SFX.stamp?.(); }
    if (sees && e.cool <= 0 && P.inv <= 0) {
      if (Math.abs(dx) < GIANT.reach && dy > -3 * TS) { e.state = "raise"; e.wait = Math.round(GIANT.warn / Math.sqrt(ang)); SFX.roar?.(); }
      else { e.state = "throw"; e.wait = GIANT.wind; e.rocks = Math.round(ang * 1.4); }
    }
  } else if (e.state === "raise") { // both fists up, its cracks glowing white: the warning
    if (--e.wait <= 0) { e.state = "slam"; e.wait = GIANT.slam; }
  } else if (e.state === "slam") {
    e.kneel = Math.min(1, e.kneel + 1 / GIANT.slam);
    if (--e.wait <= 0) { // the fists hit the ground: a shock wave of fire runs both ways along the floor
      e.state = "stuck"; e.wait = GIANT.stuck; e.kneel = 1; rumble = 22; SFX.stamp?.(); SFX.crash();
      const fy = e.y + e.h;
      for (const dir of [-1, 1]) R.shots.push({ k: "wave", x: mx + dir * (e.w / 2 + 4), y: fy, dir, t: 0 });
      burst(mx, fy - 4, "#ff8a2a", 24);
      if (P.onGround && Math.abs(dx) < 10 * TS) { P.vy = -4; P.onGround = false; } // the floor shakes
    }
  } else if (e.state === "stuck") { // kneeling, tugging at its fists: now its head is in reach
    if (--e.wait <= 0) { e.state = "walk"; e.cool = GIANT.cool / ang; }
  } else if (e.state === "throw") {
    if (--e.wait <= 0) { // a glowing rock in an arc, to the spot where Timmy stands (more of them when it is angry)
      const sx = mx + e.dir * 30, sy = e.y + 20, T0 = GIANT.rockT;
      const tx = P.x + P.w / 2 + [0, -56, 56][(e.thrown = (e.thrown || 0) + 1) % 3], ty = P.y + P.h / 2;
      R.shots.push({ k: "rock", x: sx, y: sy, vx: (tx - sx) / T0, vy: (ty - sy - 0.5 * GIANT.grav * T0 * T0) / T0, t: 0 });
      SFX.geyser?.(0); e.throwT = 12;
      if (--e.rocks > 0) e.wait = 16; else { e.state = "walk"; e.cool = GIANT.cool / ang; }
    }
  }
  if (e.throwT > 0) e.throwT--;
}
function giantBop(e) {
  e.hp--; e.flinch = GIANT.flinch; SFX.stomp(); SFX.roar?.();
  P.vy = held.jump ? -12 : -9; stompFx(P.x + P.w / 2, P.y + P.h, true);
  const hb = giantBox(e);
  burst(e.x + e.w / 2, hb.y + 6, "#ffb040", 18);
  e.state = "walk"; e.cool = GIANT.cool * 0.7; e.dir = Math.sign(e.x + e.w / 2 - (P.x + P.w / 2)) || 1; // it backs off a little
  if (e.hp <= 0) {
    e.state = "cool"; e.wait = 0; rumble = 30;
    R.shots.length = 0;
    const { opened } = openGates();
    pop(T("The lava giant cools down to stone!", "De lavareus koelt af tot steen!"), e.x + e.w / 2, e.y - 10, "#ffd84a", true);
    if (typeof speak === "function") speak(T("I did it!", "Het is gelukt!"));
    if (opened) setTimeout(() => pop(T("Clunk! Somewhere a gate opens.", "Klonk! Ergens gaat een hek open."), P.x + P.w / 2, P.y - 30, "#ffe08a", true), 700);
  } else pop(e.hp === 1 ? T("One more!", "Nog één keer!") : T("Again!", "Nog een keer!"), e.x + e.w / 2, e.y - 10, "#ffe08a");
}
// what the lava giant sends: shock waves of fire along the floor and glowing rocks in an arc
function stepShots(box) {
  if (!R.shots || !R.shots.length) return;
  for (const s of R.shots) {
    s.t++;
    if (s.k === "wave") {
      const nx = s.x + s.dir * GIANT.wave, col = Math.floor(nx / TS), row = Math.floor(s.y / TS);
      if (s.t > GIANT.waveLife || isSolid(cell(col, row - 1)) || !(isSolid(cell(col, row)) || isLedge(col, row))) { s.gone = true; continue; }
      s.x = nx;
      if (s.t % 4 === 0) parts.push({ x: s.x, y: s.y - 4, vx: -s.dir * 0.4, vy: -1 - Math.random() * 1.5, t: 18, col: Math.random() < 0.5 ? "#ffd040" : "#ff6a20" });
      if (overlap(box, { x: s.x - 10, y: s.y - 20, w: 20, h: 20 }, 0)) hurt(s.x - s.dir * 20);
    } else {
      s.x += s.vx; s.y += s.vy; s.vy += GIANT.grav;
      if (s.t % 3 === 0) parts.push({ x: s.x, y: s.y, vx: 0, vy: -0.3, t: 14, col: "#ff9a30" });
      const c = cell(Math.floor(s.x / TS), Math.floor((s.y + 6) / TS));
      if (s.t > 8 && (isSolid(c) || c === "L" || s.t > 200)) { s.gone = true; burst(s.x, s.y, "#ff8a2a", 10); SFX.sizzle?.(); continue; }
      if (overlap(box, { x: s.x - 7, y: s.y - 7, w: 14, h: 14 }, 0)) { s.gone = true; burst(s.x, s.y, "#ff8a2a", 10); hurt(s.x); }
    }
  }
  R.shots = R.shots.filter((s) => !s.gone);
}

// a fake wall (?) is a wall to creatures too, so they never walk or fly into a secret and give it away
const blocksCreature = (c) => isSolid(c) || c === "?";

// ---------- the Underwater Realm ----------
const SEA_THEMES = ["reef", "sunken", "deep"];
// is this point well under the water: in a water cell, and in the top row of open water below the ripples on top
// (SEA_SURFACE px down, in the world, as stepping sees it)? Fish, pufferfish, jellyfish and turtles keep to such points, so they never swim in the air.
const SEA_SURFACE = 20; // the ripples reach about 12 px down, and creatures are drawn 6 px higher than they stand
function underWater(px, py) {
  const x = Math.floor(px / TS), y = Math.floor(py / TS);
  const up = cell(x, y - 1); // under rock there is no surface (as room.water in draw.js): right up to the rock is fine
  return cell(x, y) === ":" && (up === ":" || isSolid(up) || py - y * TS >= SEA_SURFACE);
}
const CHOC_THEMES = ["candy", "sweets"]; // their rivers are chocolate: you swim at the top, never dive (and so never stay stuck in one)
// Jellyfish (J in the map): they drift slowly up and down in the water (JELLY.range tiles), glowing a little, and sting
// when you touch them. They cannot be beaten: wait until one has drifted past, or swim round it.
const JELLY = { range: 2, speed: 0.012 };
function stepJelly(e) {
  if (e.top === undefined) { // how far it can drift: up to JELLY.range tiles up and down, in the water
    const col = Math.floor((e.x + e.w / 2) / TS), row = Math.floor(e.y0 / TS);
    let up = 0, down = 0;
    while (up < JELLY.range && cell(col, row - up - 1) === ":") up++;
    while (down < JELLY.range && cell(col, row + down + 1) === ":") down++;
    e.top = e.y0 - up * TS; e.bottom = e.y0 + down * TS;
    const cx = e.x + e.w / 2; // never up into the ripples at the top: all of its bell stays under the water
    while (e.top < e.bottom && !underWater(cx, e.top - 4)) e.top++;
    if (!underWater(cx, e.y0 - 4)) e.y0 = e.y = e.top;
  }
  e.t += JELLY.speed * TS / Math.max(TS, e.bottom - e.top) * 2;
  e.py = e.y;
  e.y = e.top + (e.bottom - e.top) * (0.5 - Math.cos(e.t) / 2);
}

// The sea monster (M in the map, in the monster's lair): a great sea beast with a glowing lure on its head. It patrols
// its cave; when it sees Timmy at about its height it stops, its lure flashes and its mouth opens (the warning, for
// SEA_MONSTER.warn steps), then it charges straight at him. Swim out of the way: it rams the rock and sits there dizzy
// (SEA_MONSTER.stun steps). Then bop it on the head (swim down onto it): it shakes itself awake and swims off. After
// SEA_MONSTER.hp bops it has had enough, swims away for good and, like a lever, opens every gate in the level.
const SEA_MONSTER = { w: 104, h: 58, hp: 3, sight: 11 * TS, rangeY: 2.5 * TS, warn: 55, charge: 5.2, far: 40 * TS, stun: 210, cool: 80, patrol: 0.8, flinch: 50 };
function monsterFits(e, nx, ny) {
  for (let y = Math.floor((ny + 6) / TS); y <= Math.floor((ny + e.h - 7) / TS); y++)
    for (let x = Math.floor((nx + 6) / TS); x <= Math.floor((nx + e.w - 7) / TS); x++) if (cell(x, y) !== ":") return false;
  return true;
}
function stepMonster(e) {
  e.t++;
  if (e.cool > 0) e.cool--;
  const mx = e.x + e.w / 2, my = e.y + e.h / 2, dx = P.x + P.w / 2 - mx, dy = P.y + P.h / 2 - my;
  const toward = (target, sp) => { // drift up or down to a height, staying in the water
    const ny = e.y + Math.max(-sp, Math.min(sp, target - e.y));
    if (monsterFits(e, e.x, ny)) e.y = ny;
  };
  if (e.state === "swim") {
    e.vx = e.dir * SEA_MONSTER.patrol;
    if (monsterFits(e, e.x + e.vx, e.y)) e.x += e.vx; else e.dir = -e.dir;
    toward(e.y0 + Math.sin(e.t / 50) * 10, 0.4);
    if (!e.cool && P.inv <= 0 && Math.abs(dx) < SEA_MONSTER.sight && Math.abs(dy) < SEA_MONSTER.rangeY && clearLine(mx, my, mx + dx, my + dy)) {
      e.state = "warn"; e.wait = SEA_MONSTER.warn; e.dir = Math.sign(dx) || e.dir; SFX.spot("M");
    }
  } else if (e.state === "warn") {
    e.dir = Math.sign(dx) || e.dir;
    toward(P.y + P.h / 2 - e.h / 2, 0.9);
    if (--e.wait <= 0) { e.state = "charge"; e.run = 0; }
  } else if (e.state === "charge") {
    const nx = e.x + e.dir * SEA_MONSTER.charge;
    if (monsterFits(e, nx, e.y)) { e.x = nx; e.run += SEA_MONSTER.charge; if (e.run > SEA_MONSTER.far) { e.state = "swim"; e.cool = SEA_MONSTER.cool; } }
    else { // bonk: it rams the rock and sits there, dizzy
      e.state = "stun"; e.wait = SEA_MONSTER.stun; rumble = 16; SFX.crash();
      burst(e.dir > 0 ? e.x + e.w : e.x, my, "#cfe8ff", 14);
    }
  } else if (e.state === "stun") {
    toward(e.y + Math.sin(e.t / 12) * 2, 0.3);
    if (--e.wait <= 0) { e.state = "swim"; e.dir = -e.dir; e.cool = SEA_MONSTER.cool; }
  }
}
function monsterBop(e) {
  e.hp--; e.flinch = SEA_MONSTER.flinch; SFX.stomp(); stompFx(P.x + P.w / 2, P.y + P.h, true);
  P.vy = -7; if (P.swim) P.swim.vy = -3;
  burst(e.x + e.w / 2, e.y + 8, "#9af0e0", 14);
  e.state = "swim"; e.cool = SEA_MONSTER.cool + 40; e.dir = Math.sign(e.x + e.w / 2 - (P.x + P.w / 2)) || 1; // it swims off, away from you
  if (e.hp <= 0) {
    e.dead = 1;
    const { opened } = openGates();
    pop(T("The sea monster swims away for good!", "Het zeemonster zwemt voorgoed weg!"), e.x + e.w / 2, e.y - 10, "#9af0e0", true);
    if (opened) setTimeout(() => pop(T("Clunk! Somewhere a gate opens.", "Klonk! Ergens gaat een hek open."), P.x + P.w / 2, P.y - 30, "#ffe08a", true), 700);
  } else pop(e.hp === 1 ? T("One more!", "Nog één keer!") : T("Again!", "Nog een keer!"), e.x + e.w / 2, e.y - 10, "#ffe08a");
}

// little schools of fish: they turn round their home, dart away from Timmy when he comes close and swim back later
const fishRoom = (x, y) => underWater(x, y - 8) && underWater(x, y + 8) && underWater(x - 8, y) && underWater(x + 8, y); // room for a school
function stepFish() {
  for (const f of R.fish) {
    f.t++;
    const dx = f.x - (P.x + P.w / 2), dy = f.y - (P.y + P.h / 2), d = Math.hypot(dx, dy);
    if (d < 3 * TS) { f.flee = 90; f.vx += (dx / (d || 1)) * 0.5; f.vy += (dy / (d || 1)) * 0.4; }
    else if (f.flee > 0) f.flee--;
    else { f.vx += (f.hx + Math.sin(f.t / 90) * 2 * TS - f.x) * 0.002; f.vy += (f.hy + Math.sin(f.t / 70) * 0.6 * TS - f.y) * 0.002; }
    const sp = Math.hypot(f.vx, f.vy), max = f.flee ? 3.2 : 1.1;
    if (sp > max) { f.vx *= max / sp; f.vy *= max / sp; }
    f.vx *= 0.97; f.vy *= 0.97;
    const nx = f.x + f.vx, ny = f.y + f.vy;
    if (fishRoom(nx, f.y)) f.x = nx; else f.vx = -f.vx;
    if (fishRoom(f.x, ny)) f.y = ny; else f.vy = -f.vy;
    if (Math.abs(f.vx) > 0.15) f.face = Math.sign(f.vx);
  }
}

// The big bog toad (m in the map): twice Timmy's width, it never walks: it sits, and hops. While it wanders it takes
// little hops; once it notices you (from further away than a beetle, TOAD.sight) it crouches (TOAD.crouch steps: a
// warning) and leaps at you, aiming to land where you stand (up to TOAD.leapMax tiles away), with a thud that shakes
// the ground: if you stand on the ground close by, it bounces you up a little (no heart lost). Landing on you hurts.
// Sliding into it, the hook and icicles do not stop it; jump on its back TOAD.hp times. Each stomp squashes it for a
// moment (it cannot hurt you then), then it hops away from you and gets angrier: it leaps and licks sooner.
// Come close in front of it, at about its height or up to TOAD.upReach above it on a ledge, and it stops, opens its
// mouth (TOAD.wind steps: time to jump or step away) and shoots out its long tongue, straight or slanting up, up to
// TOAD.reach px; the tongue hurts, then it pulls it back and waits TOAD.cool steps.
const TOAD = { w: 60, h: 44, hp: 3, flinch: 50, wind: 26, reach: 4.5 * TS, out: 12, back: 12, hold: 6, cool: 110,
  hop: -8.5, leap: -10.5, leapMax: 5.5 * TS, hopSpeed: 2.6, chaseWait: 50, crouch: 14, angry: 12,
  wanderHop: -6, wanderSpeed: 1.4, hopWait: 110, sight: 11, upReach: 3.5 * TS, maxAng: 0.95 };
let rumble = 0; // the ground shakes a little where the toad lands (only drawn: render() reads it, step() counts it down)
// would a hop of about dist px land on ground, without spikes or water under it or on the way?
function toadSafe(e, dir, dist) {
  const fr = Math.floor((e.y + e.h - 1) / TS);
  for (let k = TS / 2; k <= dist + e.w / 2; k += TS / 2) {
    const cx = Math.floor((e.x + e.w / 2 + dir * k) / TS);
    if (cell(cx, fr + 1) === "^" || cell(cx, fr + 1) === ":" || cell(cx, fr + 1) === "L" || cell(cx, fr) === "^") return false;
  }
  const lx0 = Math.floor((e.x + dir * dist) / TS), lx1 = Math.floor((e.x + e.w - 1 + dir * dist) / TS);
  for (let x = lx0; x <= lx1; x++) if (!(isSolid(cell(x, fr + 1)) || isLedge(x, fr + 1))) return false;
  for (let x = lx0; x <= lx1; x++) for (let y = Math.floor((e.y + 2) / TS); y <= fr; y++) if (blocksCreature(cell(x, y))) return false; // no wall where it lands
  return true;
}
// a hop: up and across, stopped by walls and ceilings, and a thud with a cloud of mud where it lands
function toadHop(e) {
  e.vy = Math.min(e.vy + PHYS.grav, PHYS.maxFall);
  if (e.vy < 0 && [e.x + 6, e.x + e.w / 2, e.x + e.w - 6].some((x) => blocksCreature(cell(Math.floor(x / TS), Math.floor((e.y + e.vy) / TS))))) e.vy = 0;
  e.y += e.vy;
  e.x += e.vx;
  const front = e.vx > 0 ? Math.floor((e.x + e.w) / TS) : Math.floor(e.x / TS);
  for (let y = Math.floor(e.y / TS); y <= Math.floor((e.y + e.h - 1) / TS); y++) if (blocksCreature(cell(front, y))) { e.x -= e.vx; e.vx = 0; break; }
  if (e.vy <= 0) return;
  const row = Math.floor((e.y + e.h) / TS);
  for (let x = Math.floor(e.x / TS); x <= Math.floor((e.x + e.w - 1) / TS); x++) if (isSolid(cell(x, row)) || isLedge(x, row)) {
    e.y = row * TS - e.h; e.vy = 0; e.air = false;
    if (e.vx) e.dir = Math.sign(e.vx);
    e.vx = 0; // it sits still between hops
    SFX.stomp();
    const big = e.leaping; e.leaping = false;
    e.land = big ? 14 : 8; // it lands with its legs splayed (drawToad)
    for (let i = 0; i < (big ? 20 : 12); i++) parts.push({ x: e.x + e.w / 2 + (Math.random() - 0.5) * e.w * (big ? 1.6 : 1), y: e.y + e.h - 2, vx: (Math.random() - 0.5) * (big ? 6 : 4), vy: -1 - Math.random() * (big ? 3 : 2), t: 24, col: i % 2 ? "#6b5434" : "#8a7048" });
    if (big) { // a big leap shakes the ground: standing close by, Timmy is bounced up a little
      rumble = 14; SFX.spot("m", 0.6);
      const near = Math.abs(P.x + P.w / 2 - (e.x + e.w / 2)) < 3 * TS && Math.abs(P.y + P.h - (e.y + e.h)) < 6;
      if (near && P.onGround && !P.climb && mode === "play") { P.vy = -4.5; P.onGround = false; P.ride = null; }
    }
    return;
  }
}
const toadMouth = (e, dir) => ({ x: e.x + e.w / 2 + dir * 26, y: e.y + e.h - 15 });
// the tongue as a line from the mouth: straight ahead, or slanting up (ang) at Timmy on a ledge
function tongueEnds(e) {
  const tg = e.tongue, m = toadMouth(e, tg.dir), a = tg.ang || 0;
  return { x0: m.x, y0: m.y, x1: m.x + tg.dir * Math.cos(a) * tg.len, y1: m.y - Math.sin(a) * tg.len };
}
function tongueBox(e) { // the box round the whole tongue (for a quick test)
  const tg = e.tongue;
  if (!tg || tg.len < 4) return { x: -999, y: -999, w: 0, h: 0 };
  const t = tongueEnds(e);
  return { x: Math.min(t.x0, t.x1), y: Math.min(t.y0, t.y1) - 4, w: Math.abs(t.x1 - t.x0), h: Math.abs(t.y1 - t.y0) + 8 };
}
function tongueTouches(e, box) { // along the tongue, a few points: is one of them in Timmy's box?
  if (!e.tongue || e.tongue.len < 4 || !overlap(box, tongueBox(e))) return false;
  const t = tongueEnds(e), n = Math.ceil(e.tongue.len / 6);
  for (let i = 1; i <= n; i++) {
    const x = t.x0 + ((t.x1 - t.x0) * i) / n, y = t.y0 + ((t.y1 - t.y0) * i) / n;
    if (overlap(box, { x: x - 4, y: y - 4, w: 8, h: 8 })) return true;
  }
  return false;
}
function stepToad(e) {
  if (e.cool > 0) e.cool--;
  if (e.land > 0) e.land--;
  const tg = e.tongue, lost = TOAD.hp - e.hp;
  if (tg) { // standing still while the tongue is out
    tg.t++;
    if (tg.phase === "wind" && tg.t >= TOAD.wind) { tg.phase = "out"; tg.t = 0; SFX.tongue(); }
    else if (tg.phase === "out") {
      tg.len += TOAD.out;
      const t = tongueEnds(e);
      if (tg.len >= TOAD.reach || isSolid(cell(Math.floor(t.x1 / TS), Math.floor(t.y1 / TS)))) { tg.len = Math.min(tg.len, TOAD.reach); tg.phase = "hold"; tg.t = 0; }
    } else if (tg.phase === "hold" && tg.t >= TOAD.hold) { tg.phase = "in"; tg.t = 0; }
    else if (tg.phase === "in" && (tg.len -= TOAD.back) <= 0) { e.tongue = null; e.cool = TOAD.cool - lost * 25; }
    return;
  }
  if (e.flinch) { if (e.air) toadHop(e); e.crouch = 0; return; } // squashed: it stays put for a moment (or drops, mid-hop)
  if (e.air) return toadHop(e);
  // it never walks: it sits, and hops. It notices Timmy from further away than the little creatures (TOAD.sight)
  e.vy = Math.min(e.vy + PHYS.grav, PHYS.maxFall);
  const row = Math.floor((e.y + e.h + e.vy) / TS);
  let ground = false;
  for (let x = Math.floor(e.x / TS); x <= Math.floor((e.x + e.w - 1) / TS); x++) if (isSolid(cell(x, row)) || isLedge(x, row)) ground = true;
  if (!ground) { e.air = true; return toadHop(e); } // nothing under it: it drops
  e.y = row * TS - e.h; e.vy = 0;
  const dx = P.x + P.w / 2 - (e.x + e.w / 2), dyP = P.y + P.h / 2 - (e.y + e.h / 2);
  const near = P.inv <= 0 && Math.abs(dx) < TOAD.sight * TS && dyP < 3 * TS && dyP > -TOAD.upReach - TS;
  if (near && !e.chase && G.time - (e.spotted ?? -999) > 300) { e.spotted = G.time; SFX.spot("m"); e.hopT = Math.min(e.hopT ?? 99, 40); }
  e.chase = near;
  if (e.hopT === undefined) e.hopT = TOAD.hopWait;
  if (e.crouch > 0) { // crouched, about to leap: it springs when the crouch is done
    if (--e.crouch > 0) return;
    const L = e.plan; e.plan = null;
    e.air = true; e.leaping = L.big; e.vy = L.vy; e.vx = L.vx; e.dir = Math.sign(L.vx) || e.dir;
    e.hopT = (L.big ? TOAD.chaseWait - lost * TOAD.angry : TOAD.hopWait) + Math.floor(gameNoise(e.x, 7) * 30);
    if (L.big) SFX.spot("m", 0.5);
    return;
  }
  if (e.retreat && !near) e.retreat = false;
  if (near) e.dir = e.retreat ? -Math.sign(dx) || -e.dir : Math.sign(dx) || e.dir;
  if (--e.hopT <= 0 && !(near && !e.retreat && Math.abs(dx) < e.w / 2)) {
    // where to: at Timmy (as far as he is, up to leapMax), away from him after a stomp, or a little hop while wandering
    let vy = TOAD.wanderHop, dist = TOAD.wanderSpeed * 22, big = false;
    if (near) {
      big = true;
      dist = e.retreat ? 3.5 * TS : Math.max(1.5 * TS, Math.min(TOAD.leapMax, Math.abs(dx)));
      vy = dist > 3 * TS ? TOAD.leap : TOAD.hop;
    }
    if (big && !toadSafe(e, e.dir, dist)) for (const f of [0.75, 0.5]) if (toadSafe(e, e.dir, dist * f)) { dist *= f; break; }
    if (!toadSafe(e, e.dir, dist)) { if (!near || e.retreat) { e.dir = -e.dir; e.retreat = false; } e.hopT = 30; }
    else {
      const air = (2 * -vy) / PHYS.grav; // steps in the air, up and down again
      e.plan = { vy, vx: (e.dir * dist) / air, big };
      e.crouch = big ? TOAD.crouch : 6;
      e.retreat = false;
      return;
    }
  }
  // the tongue: at Timmy in front of it, at its height, or slanting up at him on a ledge (with nothing in between)
  const m = toadMouth(e, Math.sign(dx) || e.dir), tx = Math.abs(P.x + P.w / 2 - m.x), up = m.y - (P.y + P.h / 2);
  const level = P.y + P.h > e.y + 12 && P.y < e.y + e.h; // about its height: in line with its mouth
  const above = !level && up > 0 && up < TOAD.upReach && Math.hypot(tx, up) < TOAD.reach - 4 && clearLine(m.x, m.y, P.x + P.w / 2, P.y + P.h / 2);
  if (!e.cool && P.inv <= 0 && mode === "play" && (level || above) && Math.abs(dx) > e.w / 2 && Math.abs(dx) < TOAD.reach + e.w / 2 - 8) {
    e.tongue = { phase: "wind", t: 0, len: 0, dir: Math.sign(dx), ang: above ? Math.min(TOAD.maxAng, Math.atan2(up, Math.max(tx, 1))) : 0 };
    e.dir = Math.sign(dx);
    SFX.spot("m");
  }
}

// Little frogs (f in the map): they sit, then hop, towards you when you are near (about 7 tiles), else back and forth.
// They turn at walls and never hop into spikes or off an edge. Jump on one, slide into it or catch it, like a beetle.
// a repeatable "random" number from a position and the level clock, so creatures behave the same every run
const gameNoise = (x, s) => { const n = Math.sin(Math.round(x) * 12.9898 + G.time * 78.233 + s * 37.719) * 43758.5453; return n - Math.floor(n); };
const FROG = { hop: -7.5, speed: 1.9, wait: 55 };
function stepFrog(e) {
  e.vy = Math.min(e.vy + PHYS.grav, PHYS.maxFall);
  if (e.vy < 0 && blocksCreature(cell(Math.floor((e.x + e.w / 2) / TS), Math.floor((e.y + e.vy) / TS)))) e.vy = 0; // a ceiling
  e.y += e.vy;
  e.ground = false;
  const row = Math.floor((e.y + e.h) / TS);
  const l = Math.floor(e.x / TS), r = Math.floor((e.x + e.w - 1) / TS);
  if (e.vy >= 0) for (let x = l; x <= r; x++) if (isSolid(cell(x, row)) || isLedge(x, row)) { e.y = row * TS - e.h; e.vy = 0; e.ground = true; break; }
  if (!e.ground) {
    e.x += e.vx;
    const front = e.vx > 0 ? Math.floor((e.x + e.w) / TS) : Math.floor(e.x / TS);
    for (let y = Math.floor(e.y / TS); y <= Math.floor((e.y + e.h - 1) / TS); y++) if (blocksCreature(cell(front, y))) { e.x -= e.vx; e.vx = -e.vx; e.dir = -e.dir; break; }
    return;
  }
  e.vx = 0;
  if (--e.wait > 0) return;
  const dx = P.x + P.w / 2 - (e.x + e.w / 2), dy = P.y + P.h / 2 - (e.y + e.h / 2);
  if (P.inv <= 0 && Math.abs(dx) < 7 * TS && Math.abs(dy) < 3 * TS) e.dir = Math.sign(dx) || e.dir;
  // look where it would land, one to two tiles on: no spikes, no water, no edge
  const safe = (dir) => {
    const fr = Math.floor((e.y + e.h - 1) / TS);
    for (const k of [1, 2]) {
      const lx = Math.floor((e.x + e.w / 2 + dir * k * TS) / TS);
      if (blocksCreature(cell(lx, fr))) return k > 1; // a wall right in front: no hop that way
      for (let y = fr; y <= fr + 1; y++) if (cell(lx, y) === "^" || cell(lx, y) === ":" || cell(lx, y) === "L") return false;
      if (!(isSolid(cell(lx, fr + 1)) || isLedge(lx, fr + 1))) return false;
    }
    return true;
  };
  if (!safe(e.dir)) e.dir = -e.dir;
  if (safe(e.dir)) { e.vy = FROG.hop; e.vx = e.dir * FROG.speed; e.ground = false; }
  e.wait = FROG.wait + Math.floor(gameNoise(e.x, 5) * 30);
}
function toadStomp(e) {
  e.tongue = null; e.cool = Math.max(e.cool, 40); e.crouch = 0; e.plan = null; e.retreat = true; e.hopT = 0; // when it gets up, it hops away first
  if (e.flinch) { P.vy = -8; return; } // still squashed: a bounce, not another hit
  e.hp--; e.flinch = TOAD.flinch; SFX.stomp();
  P.vy = held.jump ? -12 : -9; stompFx(P.x + P.w / 2, P.y + P.h, true);
  burst(e.x + e.w / 2, e.y + 8, "#7fb04a", 12);
  if (e.hp <= 0) {
    e.dead = 1;
    pop(T("The bog toad sinks into the mud!", "De moeraspad zakt weg in de modder!"), e.x + e.w / 2, e.y - 10, "#c9f08a", true);
  } else {
    pop(e.hp === 1 ? T("One more!", "Nog één keer!") : T("Again!", "Nog een keer!"), e.x + e.w / 2, e.y - 10, "#ffe08a");
  }
}

// walkers turn at walls, edges and spikes (or wait there while they chase you)
function stepWalker(e) {
  chase(e, 6 * TS, 1.6 * TS);
  e.vy = Math.min(e.vy + PHYS.grav, PHYS.maxFall);
  e.y += e.vy;
  const row = Math.floor((e.y + e.h) / TS);
  const l = Math.floor(e.x / TS), r = Math.floor((e.x + e.w - 1) / TS);
  for (let x = l; x <= r; x++) if (isSolid(cell(x, row)) || isLedge(x, row)) { e.y = row * TS - e.h; e.vy = 0; break; }
  e.x += e.vx;
  const front = e.vx > 0 ? Math.floor((e.x + e.w) / TS) : Math.floor(e.x / TS);
  const fr = Math.floor((e.y + e.h - 1) / TS);
  const ground = isSolid(cell(front, fr + 1)) || isLedge(front, fr + 1);
  const wetFront = !R.sea && cell(front, fr) === ":"; // a beetle never walks into the water (a crab on the sea floor may)
  if (blocksCreature(cell(front, fr)) || cell(front, fr) === "^" || cell(front, fr) === "L" || wetFront || (e.vy === 0 && !ground)) { e.x -= e.vx; if (!e.chase) e.vx = -e.vx; }
}

function stepSpider(e) {
  if (e.wait > 0) { e.wait--; return; }
  const nextY = e.y + e.dir * e.speed;
  const col = Math.floor((e.x + e.w / 2) / TS);
  if (e.dir > 0) {
    const row = Math.floor((nextY + e.h) / TS);
    if (nextY >= e.bottom || isSolid(cell(col, row)) || isLedge(col, row)) {
      e.y = nextY >= e.bottom ? e.bottom : row * TS - e.h;
      e.dir = -1; e.wait = 32; return;
    }
  } else {
    const row = Math.floor(nextY / TS);
    if (nextY <= e.top || isSolid(cell(col, row))) {
      e.y = nextY <= e.top ? e.top : (row + 1) * TS;
      e.dir = 1; e.wait = 32; return;
    }
  }
  e.y = nextY;
}

const PUFF_TOP = 24; // a pufferfish's bob (14 px) and its puffed-up spikes over the top of its box
// bats flutter to and fro; close by they fly at you, and sink or rise slowly to your height
function stepBat(e) {
  // a pufferfish keeps all of itself under the water, even at the top of its bob (PUFF_TOP px over y0) and puffed up
  const cx = e.x + e.w / 2, wet = (x, y0) => underWater(x, y0 - PUFF_TOP) && underWater(x, y0 + e.h + 14);
  if (R.sea && !e.settled) { // one that starts in the top row of the water sinks a little first
    e.settled = true;
    for (let i = 0; i < 2 * TS && !underWater(cx, e.y0 - PUFF_TOP) && underWater(cx, e.y0 + e.h + 15); i++) e.y0++;
  }
  if (e.scared > 0) { // caught in the light: it flutters away from Timmy, up and off (a pufferfish down, deeper into the water), and calms down after a while
    e.scared--; e.chase = false; e.t += 0.08;
    const away = Math.sign(cx - (P.x + P.w / 2)) || 1;
    e.vx = away * 2.4;
    const col = Math.floor(cx / TS);
    if (R.sea) { const ny = e.y0 + 0.6; if (wet(cx, ny)) e.y0 = ny; } // it never leaves the water
    else { const ny = e.y0 - 0.8; if (!blocksCreature(cell(col, Math.floor((ny - 14) / TS)))) e.y0 = ny; }
    e.x += e.vx;
    const front = e.vx > 0 ? Math.floor((e.x + e.w) / TS) : Math.floor(e.x / TS);
    const frontX = e.vx > 0 ? e.x + e.w + 6 : e.x - 6;
    if (blocksCreature(cell(front, Math.floor((e.y + e.h / 2) / TS))) || (R.sea && !wet(frontX, e.y0))) e.x -= e.vx;
    e.y = e.y0 + Math.sin(e.t) * (R.sea ? 14 : 6);
    if (!e.scared) e.vx = Math.sign(e.vx) * (e.spd || 1.3);
    return;
  }
  const dy = chase(e, 6 * TS, 5 * TS);
  e.t += 0.05;
  if (dy !== null && Math.abs(dy) > 4) {
    const ny = e.y0 + Math.sign(dy) * 0.6, col = Math.floor(cx / TS);
    const edgeY = dy > 0 ? ny + e.h + 14 : ny - 14;
    if (R.sea ? wet(cx, ny) : !blocksCreature(cell(col, Math.floor(edgeY / TS)))) e.y0 = ny; // a pufferfish never leaves the water
  }
  e.x += e.vx;
  const front = e.vx > 0 ? Math.floor((e.x + e.w) / TS) : Math.floor(e.x / TS);
  const frontX = e.vx > 0 ? e.x + e.w + 6 : e.x - 6;
  if (blocksCreature(cell(front, Math.floor((e.y + e.h / 2) / TS))) || (R.sea && !wet(frontX, e.y0))) { e.x -= e.vx; if (!e.chase) e.vx = -e.vx; }
  e.y = e.y0 + Math.sin(e.t) * 14;
}

// ---------- the grappling hook ----------
// is the line from (x1, y1) to (x2, y2) free of walls? (planks and ladders don't stop a rope)
function clearLine(x1, y1, x2, y2) {
  const d = Math.hypot(x2 - x1, y2 - y1), n = Math.ceil(d / 6);
  for (let i = 1; i < n - 1; i++) {
    const x = x1 + ((x2 - x1) * i) / n, y = y1 + ((y2 - y1) * i) / n;
    if (isSolid(cell(Math.floor(x / TS), Math.floor(y / TS)))) return false;
  }
  return true;
}

// the ring the hook would go to now: in range, not below your hand, not behind you, nothing in between
function hookTarget() {
  if (!P || !R) return null;
  const hx = P.x + P.w / 2, hy = P.y + 12;
  let best = null, bs = Infinity;
  for (const r of R.rings) {
    const dx = r.cx - hx, dy = r.cy - hy, d = Math.hypot(dx, dy);
    if (d > HOOK_RANGE * TS || dy > 8 || dx * P.face < -TS || d < 8) continue;
    const score = d - (dx * P.face > 0 ? TS : 0);
    if (score < bs && clearLine(hx, hy, r.cx, r.cy)) { bs = score; best = r; }
  }
  return best;
}

// a creature the hook can catch: in front of you, within 5 tiles, about your height, nothing in between
function catchTarget() {
  if (!P || !R) return null;
  const hx = P.x + P.w / 2, hy = P.y + 12;
  let best = null, bd = Infinity;
  for (const e of R.enemies) {
    if (e.dead || e.kind === "m" || e.kind === "M" || e.kind === "K" || e.kind === "J") continue; // the bog toad, the sea monster and the lava giant are too big to lasso, a jellyfish too soft
    const ex = e.x + e.w / 2, ey = e.y + e.h / 2, dx = ex - hx, dy = ey - hy, d = Math.hypot(dx, dy);
    if (d > 5 * TS || dx * P.face <= 0 || Math.abs(dy) > 3 * TS) continue;
    if (d < bd && clearLine(hx, hy, ex, ey)) { bd = d; best = e; }
  }
  return best;
}

// what the hook goes for: in the air or hanging always a ring if there is one (you need it to climb on);
// on the ground the nearer of a creature in front of you (catch it) and a ring
function hookAim() {
  const r = hookTarget(), e = catchTarget();
  if (r && (!P.onGround || P.hook)) return { r };
  if (e && (!r || Math.hypot(e.x - P.x, e.y - P.y) < Math.hypot(r.cx - P.x, r.cy - P.y))) return { e };
  return r ? { r } : null;
}

function fireHook() {
  const aim = hookAim(), r = aim && aim.r;
  P.climb = false; P.slide = 0;
  if (aim && aim.e) { // lasso a creature: it gets dizzy and wanders off (never hurt)
    P.hook = { phase: "catch", e: aim.e, len: 0, t: 0 };
    SFX.hook();
    return;
  }
  if (!r) { P.hook = { phase: "miss", dx: P.face * 0.72, dy: -0.7, len: 0, t: 0 }; SFX.hookMiss(); return; }
  P.hook = { phase: "fly", ring: r, len: 0, t: 0, stuck: 0 };
  P.runup = 0;
  SFX.hook();
}

function stepHook(ax) {
  const h = P.hook, hx = P.x + P.w / 2, hy = P.y + 12;
  h.t++;
  if (h.phase === "miss") { // the rope flies out, finds nothing and comes back
    h.len += h.t <= 9 ? 18 : -22;
    if (h.len <= 0) P.hook = null;
    return;
  }
  if (h.phase === "catch") { // the rope flies to the creature, loops round it and comes back
    const e = h.e, ex = e.x + e.w / 2, ey = e.y + e.h / 2, d = Math.hypot(ex - hx, ey - hy) || 1;
    h.len += 20;
    if (e.dead) { P.hook = null; return; }
    if (h.len >= d) {
      e.dead = 1; e.caught = true; SFX.caught();
      burst(ex, ey, "#ffe08a", 12);
      P.hook = { phase: "miss", dx: (ex - hx) / d, dy: (ey - hy) / d, len: d, t: 10 };
    }
    return;
  }
  P.onGround = false; P.vx = 0; P.vy = 0;
  if (ax) P.face = ax;
  const r = h.ring;
  if (h.phase === "fly") {
    h.len += 20;
    if (h.len >= Math.hypot(r.cx - hx, r.cy - hy)) { h.phase = "pull"; SFX.clink(); }
    return;
  }
  if (h.phase === "pull") { // reel in: Timmy is pulled up until his hands are at the ring
    const tx = r.cx - P.w / 2, ty = r.cy + 2, dx = tx - P.x, dy = ty - P.y, d = Math.hypot(dx, dy);
    if (d <= 8) { P.x = tx; P.y = ty; h.phase = "hang"; return; }
    const ox = P.x, oy = P.y;
    moveX((dx / d) * 8); moveY((dy / d) * 8);
    P.onGround = false;
    if (Math.hypot(P.x - ox, P.y - oy) < 0.5 && ++h.stuck > 6) P.hook = null; // something is in the way: let go
    return;
  }
  // hanging: jump lets go with a full jump, ↓ or the tool button drops you
  P.walk = 0;
  if (P.buffer > 0) {
    P.hook = null; P.buffer = 0; P.vy = PHYS.jump; P.vx = ax * PHYS.walk; SFX.jump();
  } else if (edges.down || edges.act) {
    P.hook = null; P.vy = 1;
  }
}

// ---------- doors ----------
function useDoor(d) {
  const to = partner(d);
  if (!to) return;
  if (coopHook) coopHook.door(d);
  SFX.creak?.(); SFX.door();
  mode = "fade";
  fade = { t: 0, to, from: d }; // the door swings open a little as the picture fades (drawDoor())
}

function stepFade() {
  fade.t++;
  if (fade.t === 14) {
    const hearts = P.hearts;
    enterRoom(fade.to.room, fade.to.x, fade.to.y);
    P.hearts = hearts;
  }
  // hidden during the fade (settings.js): pause when it is done, so the game never carries on by itself
  if (fade.t >= 28) { const p = fade.pause; mode = "play"; fade = null; if (p) pause(); }
}

// hooks filled in by main.js
let onHud = () => {};
let onToolFound = () => {};
let onKeyFound = () => {};
let onJournalFound = null;
let onDeath = () => {};
let onRespawn = () => {};
let finishLevel = () => {};
// @license-end
