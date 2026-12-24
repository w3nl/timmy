// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Timmy: drawing. Everything is drawn in code.
//
// The game is drawn 1:1 into a small buffer (about 360 pixels high) and scaled up
// by a whole number with nearest-neighbour, which gives crisp, chunky pixels.
// A room's tiles, back wall and decorations are drawn once into a cache canvas;
// only animated things (torches, crystals, the exit, sprites) are drawn per frame.

const cv = document.getElementById("cv");
const out = cv.getContext("2d", { alpha: false });
const buf = document.createElement("canvas");
let g = buf.getContext("2d", { alpha: false });
let scale = 1;
const ZOOM_ROWS = { near: 9, normal: 11, far: 14 };
let viewZoom = "normal";
try { const z = localStorage.getItem("timmy-zoom"); if (z in ZOOM_ROWS) viewZoom = z; } catch (e) {}
let tick = 0; // frames drawn, for animation outside the game (the title screen)
const OL = "#170f24"; // outline colour

function view() { return { vw: buf.width, vh: buf.height }; }

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.round(innerWidth * dpr);
  cv.height = Math.round(innerHeight * dpr);
  // how many rows you see: the zoom in the settings (close 9, normal 11, far 14). A whole-number scale keeps every
  // pixel the same size, so it is used when it is close enough to the zoom; otherwise the exact scale.
  const rows = ZOOM_ROWS[viewZoom] || 11;
  let s = cv.height / (rows * TS);
  const whole = Math.max(1, Math.round(s));
  if (Math.abs(whole - s) / s < 0.18) s = whole;
  s = Math.max(0.5, Math.min(s, cv.width / (16 * TS))); // at least 16 columns wide
  scale = s;
  buf.width = Math.ceil(cv.width / s);
  buf.height = Math.ceil(cv.height / s);
  if (G && R) snapCam();
}

function hash(x, y, s = 0) {
  let h = (x * 374761393 + y * 668265263 + s * 2246822519) ^ 0x5bd1e995;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// ---------- themes ----------
const THEMES = {
  forest:  { kind: "earth", base: "#9a5a32", dark: "#6e3c1e", light: "#c07a48", cap: "grass", capC: ["#2a7a22", "#4fb236", "#9be86a"], plank: ["#6e4420", "#b07a40", "#dca868"], spike: "thorn", sky: "day", deco: "forest" },
  wood:    { kind: "plank", base: "#94603a", dark: "#6a4022", light: "#c08a52", cap: "wood", capC: ["#5a3418", "#a87038", "#e4b474"], plank: ["#5a3418", "#b07a40", "#e4b474"], spike: "thorn", back: "rings", deco: "wood" },
  cave:    { kind: "rock", base: "#5d5682", dark: "#3f395e", light: "#857eb0", cap: "moss", capC: ["#185a48", "#33a07a", "#8ff0c0"], plank: ["#4a3420", "#8a6a4a", "#c09a70"], spike: "crystal", back: "rock", deco: "cave" },
  castle:  { kind: "brick", base: "#8a8ca6", dark: "#5c5e78", light: "#b8bbd0", cap: "slab", capC: ["#4a4c66", "#a9acc2", "#dcdeea"], plank: ["#4a2e18", "#9a6b3e", "#d0a070"], spike: "iron", sky: "night", deco: "court" },
  tower:   { kind: "brick", base: "#8d7f9c", dark: "#625673", light: "#b6aac4", cap: "slab", capC: ["#4c405c", "#a79cb3", "#ddd4e6"], plank: ["#4a2e18", "#9a6b3e", "#d0a070"], spike: "iron", back: "bricks", deco: "tower" },
  dungeon: { kind: "brick", base: "#5f6b6e", dark: "#3e484b", light: "#86959a", cap: "slime", capC: ["#2c5a2a", "#5aa040", "#a8e070"], plank: ["#3e2814", "#7a5530", "#b08050"], spike: "iron", back: "darkbricks", deco: "dungeon" },
  hall:    { kind: "brick", base: "#a8927a", dark: "#7a6450", light: "#d0bca2", cap: "slab", capC: ["#6a5440", "#c8b498", "#f0e2cc"], plank: ["#4a2e18", "#9a6b3e", "#d0a070"], spike: "iron", back: "tapestry", deco: "hall" },
  snow:    { kind: "rock", base: "#7d88a6", dark: "#565f7c", light: "#a8b3cc", cap: "snow", capC: ["#9fb8d8", "#e6f0fc", "#ffffff"], plank: ["#5a3a22", "#9a6b3e", "#d0a070"], spike: "icicle", sky: "snow", deco: "snow" },
  sky:     { kind: "earth", base: "#b8865e", dark: "#8a5c3e", light: "#dcac80", cap: "grass", capC: ["#3c8a3c", "#72cc52", "#bdf28e"], plank: ["#6e4420", "#b07a40", "#dca868"], spike: "thorn", sky: "sunset", deco: "sky" },
  mill:    { kind: "plank", base: "#a8784a", dark: "#7a522e", light: "#d4a46c", cap: "wood", capC: ["#6a4220", "#b88450", "#ecc890"], plank: ["#5a3418", "#b07a40", "#e4b474"], spike: "thorn", back: "boards", deco: "mill" },
  beach:   { kind: "earth", base: "#c8925e", dark: "#9a6a40", light: "#e8bc86", cap: "sand", capC: ["#c8a464", "#f2da9e", "#fff4d0"], plank: ["#6e5038", "#ac8a64", "#d8be96"], spike: "urchin", sky: "sea", deco: "beach" },
  hull:    { kind: "plank", base: "#7a5636", dark: "#523620", light: "#a47a50", cap: "wood", capC: ["#4a2e18", "#946640", "#c8986a"], plank: ["#4a2e18", "#946640", "#c8986a"], spike: "urchin", back: "hull", deco: "hull" },
  factory: { kind: "metal", base: "#5f86a6", dark: "#3e5c78", light: "#8fb4d2", cap: "metal", capC: ["#4a5a6a", "#9aa8b8", "#d4dce6"], plank: ["#7a2e22", "#d8603a", "#f8a070"], spike: "iron", back: "factory", deco: "factory" },
  autumn:  { kind: "earth", base: "#95603d", dark: "#633c28", light: "#bd8050", cap: "grass", capC: ["#87402b", "#c76d32", "#edaa48"], plank: ["#5d3b24", "#9e6841", "#d4a36a"], spike: "thorn", sky: "autumn", deco: "autumn" },
  ruins:   { kind: "brick", base: "#8c806a", dark: "#625b4b", light: "#b8aa8e", cap: "slab", capC: ["#59623d", "#8d9b63", "#c1c79a"], plank: ["#5d3b24", "#9e6841", "#d4a36a"], spike: "iron", sky: "ruins", deco: "court" },
  observatory: { kind: "brick", base: "#747490", dark: "#505069", light: "#a5a7bc", cap: "slab", capC: ["#4b4c66", "#969ab2", "#d0d5e5"], plank: ["#4a3450", "#826786", "#c1a8c2"], spike: "iron", back: "bricks", deco: "tower" },
  candy:   { kind: "cake", base: "#ecb878", dark: "#c08a50", light: "#f8d6a4", cap: "icing", capC: ["#d8508e", "#ff8cc0", "#ffd4e8"], plank: ["#7a4420", "#c88a4a", "#f0c888"], spike: "candy", sky: "candy", deco: "candy", water: "choc" },
  fair:    { kind: "earth", base: "#7a4e34", dark: "#54321e", light: "#a8724a", cap: "grass", capC: ["#235a34", "#3f8a44", "#7cc062"], plank: ["#7a1e2e", "#d0485a", "#ffb0b4"], spike: "iron", sky: "fair", deco: "fair", canopy: false },
  sweets:  { kind: "ginger", base: "#b8703a", dark: "#84461e", light: "#dc9a5c", cap: "icing", capC: ["#d8c8e0", "#fff8fc", "#ffffff"], plank: ["#a8607a", "#f0a8c0", "#ffe0ea"], spike: "candy", back: "wafer", deco: "sweets", water: "choc" },
  toys:    { kind: "blocks", base: "#e0c08a", dark: "#8a6a44", light: "#f4e0b0", cap: "wood", capC: ["#7a4a28", "#c89060", "#f0c890"], plank: ["#24609e", "#4a8ad8", "#9ac8ff"], spike: "tack", back: "wallpaper", deco: "toys" },
  // the Underwater Realm: a coral reef under a sunny lagoon, a sunken city of old green stone, and the deep trench
  reef:    { kind: "rock", base: "#c98a6a", dark: "#9a5e48", light: "#ecb898", cap: "sand", capC: ["#c8a464", "#f2da9e", "#fff4d0"], plank: ["#6e5038", "#ac8a64", "#d8be96"], spike: "urchin", sky: "reef", deco: "reef", water: "sea" },
  sunken:  { kind: "brick", base: "#5f8a86", dark: "#3e605e", light: "#8ab8b0", cap: "slab", capC: ["#3e605e", "#7aa8a0", "#b8dcd2"], plank: ["#4a3a2a", "#7a6448", "#a8906a"], spike: "urchin", back: "sunken", deco: "sunken", water: "sea" },
  deep:    { kind: "rock", base: "#3a4a6a", dark: "#252f48", light: "#5a6e94", cap: "moss", capC: ["#1a4a5a", "#2a9a9a", "#7fe8d8"], plank: ["#3a3a4a", "#6a6a7a", "#9a9aaa"], spike: "urchin", back: "deep", deco: "deep", water: "sea" },
  // the Volcano Isles: the jungle at the foot of the volcano, the black lava fields, the crystal caves and the fire temple
  jungle:  { kind: "earth", base: "#8a5a3a", dark: "#5e3a22", light: "#b07a50", cap: "grass", capC: ["#1e7a2e", "#3aaa3a", "#8ae05a"], plank: ["#5a3a1e", "#9a6a3a", "#d0a468"], spike: "thorn", sky: "jungle", deco: "jungle" },
  volcano: { kind: "rock", base: "#4a3e46", dark: "#2e262c", light: "#6e6068", cap: "ash", capC: ["#4a4448", "#8a8288", "#b8b0b4"], plank: ["#3a2a22", "#6a4a3a", "#9a7a60"], spike: "obsidian", sky: "volcano", deco: "volcano" },
  crystal: { kind: "rock", base: "#4a3e78", dark: "#2e2650", light: "#7468b0", cap: "moss", capC: ["#3a3a8a", "#6a7ae0", "#b8d8ff"], plank: ["#3a3048", "#6a5a7a", "#a090b0"], spike: "crystal", back: "crystal", deco: "crystal" },
  temple:  { kind: "brick", base: "#9a5238", dark: "#6a3222", light: "#c87a52", cap: "slab", capC: ["#6a3222", "#c88a5a", "#f0c08a"], plank: ["#4a2a1a", "#8a5a34", "#c8945a"], spike: "obsidian", back: "temple", deco: "temple" },
  ice:     { kind: "rock", base: "#4c6f9e", dark: "#344e78", light: "#86b6e0", cap: "snow", capC: ["#8fb0d8", "#dcecfa", "#ffffff"], plank: ["#4a3420", "#8a6a4a", "#c09a70"], spike: "icicle", back: "ice", deco: "ice" }
};
const themeOf = (room) => THEMES[room.theme] || THEMES.forest;

// ---------- the room, drawn once ----------
function roomCache(room) {
  if (room.cache && !room.dirty) return room.cache;
  const c = room.cache || document.createElement("canvas");
  c.width = room.w * TS; c.height = room.h * TS;
  const x = c.getContext("2d");
  x.clearRect(0, 0, c.width, c.height);
  const th = themeOf(room);
  const at = (cx, cy) => (cx < 0 || cx >= room.w || cy < 0 ? "#" : cy >= room.h ? " " : room.grid[cy][cx]);
  // a secret (?) looks like solid ground until it is found
  const secretAt = new Map();
  for (const sc of room.secrets || []) for (const [sx, sy] of sc.cells) secretAt.set(`${sx},${sy}`, sc);
  const fake = (cx, cy) => { const sc = secretAt.get(`${cx},${cy}`); return !!sc && !sc.found; }; // every cell of a secret not yet found
  const hard = (cx, cy) => { const t = at(cx, cy); return t === "#" || t === "T" || fake(cx, cy); };
  const solid = (cx, cy) => fake(cx, cy) || (at(cx, cy) !== "*" && at(cx, cy) !== "Z" && isSolid(at(cx, cy))); // spring mushrooms and gates are drawn per tile
  const busy = new Set(); // cells with a door, exit, key or start: no decoration there
  for (const d of room.doors) for (let i = th.sky ? -2 : 0; i <= (th.sky ? 2 : 0); i++) { busy.add(`${d.x + i},${d.y}`); busy.add(`${d.x + i},${d.y - 1}`); } // outdoors the door sits in a little hill: no flowers or mushrooms under it
  for (const e of room.exits) for (let i = -1; i <= 1; i++) { busy.add(`${e.x + i},${e.y}`); busy.add(`${e.x + i},${e.y - 1}`); }
  room.busy = busy; // for the tests
  room.ringMounts = [];
  room.anim = [];
  room.gearBelts = [];

  // 0. scenery far behind the path (outdoors in the Amber Lands)
  scenery(x, room, at, hard);
  // 1. the back wall behind everything (indoor themes)
  if (th.back) for (let cy = 0; cy < room.h; cy++) for (let cx = 0; cx < room.w; cx++) if (!hard(cx, cy)) backWall(x, th.back, cx * TS, cy * TS, cx, cy);
  // 2. things on the back wall: windows, torches, banners, chains
  if (th.back) wallDecor(x, room, th, at, hard, busy);
  if (room.power) gearTrains(room);
  // 3. leafy crowns behind tree trunks
  for (let cy = 0; cy < room.h; cy++) for (let cx = 0; cx < room.w; cx++)
    if (at(cx, cy) === "T" && at(cx, cy - 1) !== "T" && at(cx - 1, cy) === "T" && at(cx - 2, cy) !== "T") crown(x, cx, cy, at, th);
  // 4a. depth: the top of every surface you can stand on and the right side of every block, seen a little from
  // above (an oblique view, like the classic platformers). Drawn before the tiles, so a tile always covers a face.
  const lock = (c) => "RGBY".includes(c) && c !== " ";
  const blocky = (c, cx, cy) => c === "#" || c === "T" || c === "~" || c === "{" || c === "}" || c === "D" || lock(c) || fake(cx, cy);
  for (let cy = 0; cy < room.h; cy++) for (let cx = 0; cx < room.w; cx++) {
    const t = at(cx, cy), px = cx * TS, py = cy * TS;
    if (blocky(t, cx, cy)) {
      const t2 = fake(cx, cy) ? "#" : t;
      const upOpen = !blocky(at(cx, cy - 1), cx, cy - 1); // also under a spring mushroom: it stands on the top face
      if (!blocky(at(cx + 1, cy), cx + 1, cy) && at(cx + 1, cy) !== "*") sideFace(x, th, t2, px, py, upOpen, !blocky(at(cx, cy + 1), cx, cy + 1));
      if (upOpen && cy > 0) topFace(x, th, t2, px, py, cx, cy, !blocky(at(cx - 1, cy), cx - 1, cy), !blocky(at(cx + 1, cy), cx + 1, cy));
    } else if (t === "=") plankFace(x, th, px, py, at(cx + 1, cy) !== "=");
  }

  // 4. tiles
  for (let cy = 0; cy < room.h; cy++) for (let cx = 0; cx < room.w; cx++) {
    const t = at(cx, cy), px = cx * TS, py = cy * TS;
    const sc = secretAt.get(`${cx},${cy}`);
    if (sc && t !== "?") { // the hollow behind a secret (also where a gem lies): solid ground until found, then a dark little cave
      if (!sc.found) solidTile(x, th, px, py, cx, cy, !solid(cx, cy - 1), !solid(cx - 1, cy), !solid(cx + 1, cy), !solid(cx, cy + 1));
      else { x.fillStyle = th.dark; x.fillRect(px, py, TS, TS); x.fillStyle = "rgba(0,0,0,.35)"; x.fillRect(px, py, TS, TS); }
    }
    else if (t === "#") solidTile(x, th, px, py, cx, cy, !solid(cx, cy - 1), !solid(cx - 1, cy), !solid(cx + 1, cy), !solid(cx, cy + 1));
    else if (t === "?") {
      if (fake(cx, cy)) { // looks just like the ground around it, with only a tiny crack as a hint
        solidTile(x, th, px, py, cx, cy, !solid(cx, cy - 1), !solid(cx - 1, cy), !solid(cx + 1, cy), !solid(cx, cy + 1));
        x.strokeStyle = "rgba(0,0,0,.35)"; x.lineWidth = 1; x.beginPath(); x.moveTo(px + 10, py + 9); x.lineTo(px + 14, py + 15); x.lineTo(px + 12, py + 20); x.stroke();
      } else { // found: a ghost of the wall, so you see the secret place
        x.globalAlpha = 0.28; solidTile(x, th, px, py, cx, cy, false, false, false, false); x.globalAlpha = 1;
        x.strokeStyle = "rgba(255,224,138,.5)"; x.setLineDash([3, 3]); x.strokeRect(px + 0.5, py + 0.5, TS - 1, TS - 1); x.setLineDash([]);
      }
    }
    else if (t === "{" || t === "}") beltTile(x, px, py, cx, at(cx - 1, cy) !== t, at(cx + 1, cy) !== t, t === "}" ? 1 : -1);
    else if (t === "~") iceTile(x, px, py, cx, cy, !solid(cx, cy - 1), !solid(cx - 1, cy), !solid(cx + 1, cy), !solid(cx, cy + 1));
    else if (t === "Z") gateTile(x, px, py, at(cx, cy - 1) !== "Z", at(cx, cy + 1) !== "Z");
    else if (t === "D") hatchTile(x, px, py);
    else if (t === "T") trunk(x, px, py, cx, cy, at(cx, cy - 1) !== "T", at(cx - 1, cy) !== "T", at(cx + 1, cy) !== "T", th);
    else if (t === "=") plank(x, th, px, py, at(cx - 1, cy) !== "=", at(cx + 1, cy) !== "=", pileDown(at, cx, cy, room));
    else if (t === "|") ladder(x, px, py, at(cx, cy - 1) !== "|");
    else if (t === "q") climbingRope(x, px, py, at(cx, cy - 1) !== "q");
    else if (t === "^") spikes(x, th, px, py, cx);
    else if (t === "L") lavaTile(x, px, py, cx, cy, at(cx, cy - 1) !== "L", lavaFallCell(at, cx, cy));
    else if (t === ":") { if (th.water === "sea") seaWaterTile(x, room, px, py, cx, cy, at); else waterTile(x, px, py, cx, cy, at(cx, cy - 1) !== ":", th.water === "choc"); }
    else if (t === "+") { // a ring hangs from the rock above it, on a plate in the back wall indoors, or from an iron post outdoors
      const how = hard(cx, cy - 1) || at(cx, cy - 1) === "=" ? "hang" : th.back ? "wall" : ringPost(x, at, hard, cx, cy);
      room.ringMounts.push({ x: cx, y: cy, how }); // for the tests: no ring floats
      ringTile(x, px, py, how === "wall" ? "wall" : true);
    }
    else if ("RGBY".includes(t)) lockTile(x, px, py, KEY_COLOUR[t.toLowerCase()], at(cx, cy - 1) !== t, at(cx, cy + 1) !== t, at(cx - 1, cy) !== t, at(cx + 1, cy) !== t);
  }
  // the rails of a toy train (a raft in a room with train: true), on little trestles down to the ground
  if (room.train) for (const m of room.movers) if (!m.lift) toyRails(x, m, at, hard);
  // iron eyes under the wooden planks and rings under the ceiling, for the grappling hook
  for (const r of room.rings) if (r.plank) plankEye(x, r.x * TS, r.y * TS); else if (r.ceiling) ringTile(x, r.x * TS, r.y * TS, true);
  // 5. decorations on top of the ground and hanging below it
  for (let cy = 0; cy < room.h; cy++) for (let cx = 0; cx < room.w; cx++) {
    if (!hard(cx, cy)) continue;
    const up = at(cx, cy - 1);
    const sea = th.water === "sea"; // under the sea, things grow on the bottom and hang from the rock in the water too
    if ((up === " " || (sea && up === ":")) && !busy.has(`${cx},${cy - 1}`) && !secretAt.has(`${cx},${cy - 1}`)) topDecor(x, room, th, cx, cy, at); // nothing grows in a secret hollow
    if ((at(cx, cy + 1) === " " || (sea && at(cx, cy + 1) === ":")) && cy + 1 < room.h && !secretAt.has(`${cx},${cy + 1}`)) hangDecor(x, th, cx, cy);
  }
  // the surface of deep water ripples: drawn every frame (drawWater)
  room.water = [];
  for (let cy = 0; cy < room.h; cy++) for (let cx = 0; cx < room.w; cx++) if (at(cx, cy) === ":" && at(cx, cy - 1) !== ":" && !hard(cx, cy - 1) && !isSolid(at(cx, cy - 1))) room.water.push([cx, cy]); // under rock there is no surface
  // lava glows and flows: drawn every frame too (drawLava)
  room.lava = [];
  for (let cy = 0; cy < room.h; cy++) for (let cx = 0; cx < room.w; cx++) if (at(cx, cy) === "L") room.lava.push([cx, cy, at(cx, cy - 1) !== "L" && !hard(cx, cy - 1), lavaFallCell(at, cx, cy)]);
  room.cache = c; room.dirty = false;
  return c;
}

// deep water (: in the map): see-through blue, darker further down, with a little light dancing in it
function waterTile(x, px, py, cx, cy, top, choc = false) { // choc: a river of chocolate in the Sweet Lands
  x.fillStyle = choc ? (top ? "rgba(132,72,38,.94)" : "rgba(98,50,26,.96)") : top ? "rgba(70,170,230,.82)" : "rgba(40,120,200,.9)"; x.fillRect(px, py + (top ? 8 : 0), TS, TS - (top ? 8 : 0));
  x.fillStyle = choc ? "rgba(214,150,100,.35)" : "rgba(150,220,255,.35)";
  for (let i = 0; i < 2; i++) x.fillRect(px + Math.floor(hash(cx, cy, i) * 26), py + 12 + Math.floor(hash(cx, cy, i + 4) * 16), 5, 1);
  if (!top && hash(cx, cy, 9) < 0.12) { x.fillStyle = "rgba(255,255,255,.4)"; x.beginPath(); x.arc(px + 16, py + 14, 2, 0, Math.PI * 2); x.fill(); }
}
// the top of the water, rippling (in room coordinates, before the 6 px lift of things standing on surfaces)
function drawWater(room, t) {
  if (room.reeds) drawWaterPlants(room, t, false);
  const choc = themeOf(room).water === "choc";
  for (const [cx, cy] of room.water) {
    const px = cx * TS, py = cy * TS + 8;
    g.fillStyle = choc ? "rgba(150,86,46,.95)" : "rgba(90,190,240,.85)";
    for (let i = 0; i < TS; i += 4) { const h = Math.round(Math.sin((px + i) / 9 + t / 14) * 2 + Math.sin((px + i) / 4 - t / 9)); g.fillRect(px + i, py - 3 + h, 4, 4 - h); }
    g.fillStyle = choc ? "#e0b088" : "#e8f8ff";
    for (let i = 0; i < TS; i += 4) { const h = Math.round(Math.sin((px + i) / 9 + t / 14) * 2 + Math.sin((px + i) / 4 - t / 9)); if ((px + i + Math.floor(t / 6) * 4) % 24 < 8) g.fillRect(px + i, py - 3 + h, 4, 1); }
  }
  if (room.reeds) drawWaterPlants(room, t, true);
}

// In a reed room: reeds standing in the water by the banks and swaying (behind the ripples), and water lilies and
// little water plants floating on top (in front of them), bobbing with the waves
function drawWaterPlants(room, t, floating) {
  const at = (x, y) => (room.grid[y] || [])[x];
  for (const [cx, cy] of room.water) {
    const px = cx * TS, py = cy * TS + 8, h = hash(cx, cy, 41), bob = Math.round(Math.sin(t / 22 + cx) * 1.5);
    if (!floating) {
      const bank = at(cx - 1, cy) === "#" || at(cx + 1, cy) === "#" || at(cx - 2, cy) === "#" || at(cx + 2, cy) === "#";
      if (!bank) continue;
      for (let i = 0; i < 4; i++) {
        const bx = px + 5 + i * 7, top = py - 24 - Math.round(hash(cx, cy, 120 + i) * 28), sway = Math.sin(t / 40 + cx + i) * 2.5;
        g.strokeStyle = i % 2 ? "#6f9a3a" : "#5a8530"; g.lineWidth = 2;
        g.beginPath(); g.moveTo(bx, py + 6); g.quadraticCurveTo(bx, (py + top) / 2, bx + sway, top); g.stroke();
        if (hash(cx, cy, 130 + i) < 0.4) {
          const tx = Math.round(bx + sway);
          g.fillStyle = OL; g.fillRect(tx - 3, top + 3, 6, 12);
          g.fillStyle = "#6e3f20"; g.fillRect(tx - 2, top + 4, 4, 10);
        }
      }
      continue;
    }
    if (h < 0.2) { // a water lily pad, sometimes with a flower
      const lx = px + 6 + Math.round(hash(cx, cy, 42) * 20), ly = py + bob;
      g.fillStyle = OL; g.beginPath(); g.ellipse(lx, ly, 8, 3, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#3f9b4f"; g.beginPath(); g.ellipse(lx, ly, 7, 2.2, 0, 0.35, Math.PI * 2); g.lineTo(lx, ly); g.closePath(); g.fill();
      g.fillStyle = "#62c06a"; g.fillRect(lx - 4, ly - 1, 3, 1);
      if (h < 0.08) { g.fillStyle = "#ff9cc8"; g.fillRect(lx - 1, ly - 4, 4, 3); g.fillStyle = "#fff0f6"; g.fillRect(lx, ly - 5, 2, 2); g.fillStyle = "#ffd23f"; g.fillRect(lx, ly - 3, 2, 1); }
    } else if (h < 0.32) { // a little floating water plant
      const lx = px + 8 + Math.round(hash(cx, cy, 43) * 16), ly = py + bob;
      g.fillStyle = "#4f9e3e"; g.fillRect(lx - 3, ly - 1, 7, 2);
      g.fillStyle = "#79c25a"; g.fillRect(lx - 1, ly - 4, 2, 3); g.fillRect(lx + 2, ly - 3, 2, 2);
    }
  }
}

// a raft (logs tied together) or a lift (a wooden platform on ropes): > in the map, moving along its track
// Gear trains in a room with power (the windmill): cogs that mesh, from the pulley of every lift up to the ceiling,
// and over every lever. They stand still until the lever is pulled (G.powered), then all turn together: next to each
// other in opposite directions, a small cog faster than a big one (COG_SPIN / teeth), so the teeth stay in mesh.
const COG_SPIN = 0.09;
function gearTrains(room) {
  const chain = (x, y, sizes, angles) => {
    let prev = { x, y, r: sizes[0], n: sizes[0] / 4, dir: 1, ph: 0 };
    const root = { k: "cog", power: true, ...prev };
    room.anim.push(root);
    for (let i = 1; i < sizes.length; i++) {
      const r = sizes[i], n = r / 4, th = angles[i - 1], d = prev.r + r - 5;
      const c = { x: prev.x + Math.cos(th) * d, y: prev.y + Math.sin(th) * d, r, n, dir: -prev.dir };
      // where they touch, a tooth of the one cog sits in a gap of the other, and as they turn the two stay in step
      const f = ((th - prev.ph - 0.5 * Math.PI / prev.n) / (2 * Math.PI / prev.n)) % 1;
      c.ph = th + Math.PI - 1.5 * Math.PI / n + f * 2 * Math.PI / n;
      room.anim.push({ k: "cog", power: true, ...c });
      prev = c;
    }
    return root;
  };
  const lifts = room.movers.filter((m) => m.lift).map((m) => chain(m.x + m.w / 2, m.min - 4, [16, 24, 32], [-Math.PI / 4, -Math.PI * 0.6]));
  const levers = room.switches.filter((s) => s.kind === "k").map((s) => chain((s.x + 0.5) * TS, s.y * TS - 20, [20, 28], [Math.PI * 1.15]));
  if (levers.length) for (const lift of lifts) room.gearBelts.push({ a: levers[0], b: lift, power: true });
}

// Two pulleys on the cog axles share a belt. Their radii follow the tooth counts, so the rims move at the same speed.
function drawGearBelt(b, t) {
  const a = b.a, c = b.b, ra = a.n * 2, rb = c.n * 2;
  const dx = c.x - a.x, dy = c.y - a.y, d = Math.hypot(dx, dy), ux = dx / d, uy = dy / d;
  const k = (ra - rb) / d, side = Math.sqrt(1 - k * k);
  const n1 = { x: ux * k - uy * side, y: uy * k + ux * side };
  const n2 = { x: ux * k + uy * side, y: uy * k - ux * side };
  const angle = (n) => Math.atan2(n.y, n.x);
  const time = b.power ? (G && G.powered ? G.powerT : 0) : t;
  g.save();
  for (const [cog, r] of [[a, ra], [c, rb]]) {
    g.beginPath(); g.arc(cog.x, cog.y, r, 0, Math.PI * 2);
    g.fillStyle = b.metal ? "#47566a" : "#6a3e20"; g.fill();
    g.strokeStyle = OL; g.lineWidth = 2; g.stroke();
  }
  g.beginPath();
  g.moveTo(a.x + n1.x * ra, a.y + n1.y * ra);
  g.lineTo(c.x + n1.x * rb, c.y + n1.y * rb);
  g.arc(c.x, c.y, rb, angle(n1), angle(n2), true);
  g.lineTo(a.x + n2.x * ra, a.y + n2.y * ra);
  g.arc(a.x, a.y, ra, angle(n2), angle(n1), true);
  g.closePath();
  g.strokeStyle = OL; g.lineWidth = b.metal ? 5 : 6; g.stroke();
  g.strokeStyle = b.metal ? "#9ba9b6" : "#bb8250"; g.lineWidth = b.metal ? 3 : 4; g.stroke();
  g.strokeStyle = b.metal ? "#e1e5e8" : "#e4b47c"; g.lineWidth = 1;
  g.setLineDash(b.metal ? [2, 4] : [4, 8]);
  g.lineDashOffset = time * COG_SPIN * 2 * a.dir;
  g.stroke();
  g.setLineDash([]);
  for (const cog of [a, c]) {
    g.fillStyle = OL; g.beginPath(); g.arc(cog.x, cog.y, 3, 0, Math.PI * 2); g.fill();
    g.fillStyle = b.metal ? "#d9e2ec" : "#e4b47c"; g.fillRect(cog.x - 1, cog.y - 1, 2, 2);
  }
  g.restore();
}

function wallGearDrive(room, cx, cy, metal) {
  const dir = hash(cx, cy, 6) < 0.5 ? 1 : -1;
  const a = { k: "cog", metal, x: cx * TS + 16, y: cy * TS + 16, r: 24, n: 6, dir };
  const b = { ...a, x: a.x + 3 * TS };
  room.anim.push(a, b);
  room.gearBelts.push({ a, b, metal });
}

function drawMover(m, ix, t) {
  const mx = Math.round(m.px + (m.x - m.px) * ix), my = Math.round(m.py + (m.y - m.py) * ix), n = Math.round(m.w / TS);
  if (R.train && !m.lift) return drawToyTrain(m, mx, my, t);
  if (m.lava) return lavaSlab(m, mx, my, t);
  if (m.lift) { // two ropes up to the top of the track, with a pulley
    const top = m.min - 10;
    for (const rx of [mx + 6, mx + m.w - 7]) { g.fillStyle = OL; g.fillRect(rx - 1, top, 3, my - top); g.fillStyle = "#d8c49a"; g.fillRect(rx, top, 1, my - top); }
    g.fillStyle = OL; g.beginPath(); g.arc(mx + m.w / 2, top, 7, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#8a8ca0"; g.beginPath(); g.arc(mx + m.w / 2, top, 5, 0, Math.PI * 2); g.fill();
    g.fillStyle = OL; g.fillRect(mx + 6, top - 1, m.w - 12, 2);
  }
  // the top, seen a little from above, like a plank
  quad(g, mx, my, mx + m.w, my, mx + m.w + DX, my - DY, mx + DX, my - DY);
  g.fillStyle = m.lift ? "#c8a070" : "#b88a58"; g.fill();
  g.fillStyle = OL; g.fillRect(mx + DX, my - DY - 1, m.w, 1);
  quad(g, mx + m.w, my, mx + m.w + DX, my - DY, mx + m.w + DX, my - DY + 11, mx + m.w, my + 11); g.fillStyle = "#6a4a2a"; g.fill();
  if (m.lift) {
    g.fillStyle = OL; g.fillRect(mx, my - 1, m.w, 13);
    g.fillStyle = "#a8784a"; g.fillRect(mx + 1, my, m.w - 2, 11);
    g.fillStyle = "#d4a46c"; g.fillRect(mx + 1, my, m.w - 2, 2);
    g.fillStyle = "#6a4426"; for (let i = 1; i < n; i++) g.fillRect(mx + i * TS, my, 1, 11);
    g.fillStyle = "#3a2a2a"; g.fillRect(mx + 4, my + 5, 2, 2); g.fillRect(mx + m.w - 6, my + 5, 2, 2);
  } else { // round logs, tied with rope, bobbing a little on the water
    for (let i = 0; i < n * 2; i++) {
      const lx = mx + i * 16;
      rr(g, lx + 1, my - 1, 15, 13, 6); outlined(g, i % 2 ? "#9a6a3e" : "#a8784a", 2);
      g.fillStyle = "#c89a64"; g.fillRect(lx + 4, my + 1, 9, 2);
      g.fillStyle = "#6a4426"; g.fillRect(lx + 4, my + 8, 9, 1);
    }
    g.fillStyle = "#e8d8a8"; for (const rx of [mx + 10, mx + m.w - 12]) { g.fillRect(rx, my - 1, 3, 13); }
    if (!m.dx && !m.dy) return;
    g.fillStyle = "rgba(255,255,255,.8)"; const w = m.dx > 0 ? mx - 6 : mx + m.w + 2; g.fillRect(w + (t % 8 < 4 ? 0 : 2), my + 10, 4, 2);
  }
}

// In a room with a toy train, a raft is a little toy wagon on rails: a flat painted car you stand on, with wheels
// that turn as it rolls, buffers at both ends and a little funnel puffing at the front
function toyRails(x, m, at, hard) {
  const y = m.y + 17, x0 = m.min - 6, x1 = m.max + m.w + 6, bx = Math.round(DX * 0.8), by = Math.round(DY * 0.8);
  for (let rx = Math.ceil(x0 / TS) * TS; rx < x1; rx += 2 * TS) { // trestles down to the ground below: a front and a back leg with a cross brace
    const cx = Math.floor(rx / TS);
    let gy = Math.floor(y / TS) + 1;
    while (gy < m.y / TS + 10 && !hard(cx, gy)) gy++;
    if (gy >= m.y / TS + 10 || at(cx, gy - 1) === ":") continue;
    const foot = gy * TS, top = y + 7;
    x.fillStyle = OL; x.fillRect(rx + 13 + bx, top - by, 6, foot - top + by - 6); // the back leg, in the shade
    x.fillStyle = "#8a5a3a"; x.fillRect(rx + 14 + bx, top - by, 4, foot - top + by - 6);
    x.strokeStyle = OL; x.lineWidth = 4; x.beginPath(); x.moveTo(rx + 8, foot - 2); x.lineTo(rx + 16, top + 4); x.lineTo(rx + 24, foot - 2); x.stroke();
    x.strokeStyle = "#b07a50"; x.lineWidth = 2; x.stroke();
    x.fillStyle = OL; x.fillRect(rx + 12, top, 8, foot - top);
    x.fillStyle = "#d8a274"; x.fillRect(rx + 13, top, 6, foot - top);
    x.fillStyle = "#f0c090"; x.fillRect(rx + 13, top, 2, foot - top);
    x.fillStyle = "#a8724a"; for (let yy = top + 8; yy < foot - 4; yy += 14) x.fillRect(rx + 13, yy, 6, 2);
    x.fillStyle = OL; x.fillRect(rx + 10, foot - 3, 12, 3);
  }
  // the bed: sleepers seen from above, between a far rail and a near rail
  quad(x, x0, y + 1, x1, y + 1, x1 + bx, y + 1 - by, x0 + bx, y + 1 - by); x.fillStyle = "rgba(60,30,40,.25)"; x.fill();
  for (let rx = x0 + 2; rx < x1 - 6; rx += 10) {
    quad(x, rx, y + 2, rx + 6, y + 2, rx + 6 + bx, y + 2 - by, rx + bx, y + 2 - by); x.fillStyle = OL; x.fill();
    quad(x, rx + 1, y + 1, rx + 5, y + 1, rx + 5 + bx, y + 1 - by, rx + 1 + bx, y + 1 - by); x.fillStyle = "#a86a44"; x.fill();
    x.fillStyle = "#c88a5a"; x.fillRect(rx + 1 + bx, y + 1 - by, 4, 1);
  }
  const rail = (yy, dx) => { // a steel rail: a dark foot, a bright head
    x.fillStyle = OL; x.fillRect(x0 + dx, yy - 2, x1 - x0, 4);
    x.fillStyle = "#9aa0b4"; x.fillRect(x0 + dx, yy - 1, x1 - x0, 2);
    x.fillStyle = "#ffffff"; x.fillRect(x0 + dx, yy - 1, x1 - x0, 1);
  };
  rail(y - by + 3, bx - 2);
  rail(y, 0);
  // the near beam under the track, with bolts, and its end
  x.fillStyle = OL; x.fillRect(x0, y + 2, x1 - x0, 7);
  x.fillStyle = "#e8344a"; x.fillRect(x0, y + 3, x1 - x0, 5);
  x.fillStyle = "#ff7a88"; x.fillRect(x0, y + 3, x1 - x0, 1);
  x.fillStyle = "#ffd23f"; for (let rx = x0 + 6; rx < x1 - 2; rx += 16) x.fillRect(rx, y + 5, 2, 2);
  quad(x, x1, y + 9, x1, y + 2, x1 + bx, y + 2 - by, x1 + bx, y + 9 - by); x.fillStyle = "#a01e30"; x.fill();
}
function drawToyTrain(m, mx, my, t) {
  const dir = m.dx > 0 ? 1 : m.dx < 0 ? -1 : (m.dir || 1), front = dir > 0 ? mx + m.w : mx;
  const roll = (m.x - (m.min || 0)) / 5; // the wheels turn as it rolls
  const moving = !!(m.dx || m.dy), jig = moving && t % 10 < 5 ? 1 : 0; // a toy rattles a little as it rolls
  my -= jig;
  // the deck you stand on, seen a little from above: planks with a painted rim
  quad(g, mx, my, mx + m.w, my, mx + m.w + DX, my - DY, mx + DX, my - DY); g.fillStyle = "#f0c890"; g.fill();
  g.fillStyle = "#d8a870"; for (let i = 1; i < 4; i++) { const k = i / 4; g.fillRect(mx + Math.round(DX * k), my - Math.round(DY * k), m.w, 1); }
  g.fillStyle = "#ffe0b0"; g.fillRect(mx + 1, my - 1, m.w - 1, 1);
  g.fillStyle = OL; g.fillRect(mx + DX, my - DY - 1, m.w, 1);
  quad(g, mx + DX, my - DY, mx + DX + m.w, my - DY, mx + DX + m.w, my - DY + 2, mx + DX, my - DY + 2); g.fillStyle = "#ffd23f"; g.fill(); // the far rim
  quad(g, mx + m.w, my, mx + m.w + DX, my - DY, mx + m.w + DX, my - DY + 13, mx + m.w, my + 13); g.fillStyle = "#a01e30"; g.fill();
  g.fillStyle = "#c8283c"; g.fillRect(mx + m.w + 1, my + 2, 2, 9);
  // the chassis under it, dark, with the wheels and a coupling rod
  g.fillStyle = OL; g.fillRect(mx + 3, my + 11, m.w - 6, 4);
  // the painted body: red with a yellow stripe, panels with rivets and a star
  g.fillStyle = OL; g.fillRect(mx, my - 1, m.w, 13);
  g.fillStyle = "#e8344a"; g.fillRect(mx + 1, my, m.w - 2, 11);
  g.fillStyle = "#ff7a88"; g.fillRect(mx + 1, my, m.w - 2, 1);
  g.fillStyle = "#b8203a"; g.fillRect(mx + 1, my + 9, m.w - 2, 2);
  g.fillStyle = "#ffd23f"; g.fillRect(mx + 1, my + 4, m.w - 2, 2);
  g.fillStyle = "#ffe68a"; g.fillRect(mx + 1, my + 4, m.w - 2, 1);
  g.fillStyle = "#ffffff"; for (let rx = mx + 4; rx < mx + m.w - 3; rx += 8) { g.fillRect(rx, my + 2, 1, 1); g.fillRect(rx, my + 7, 1, 1); }
  g.beginPath(); g.arc(mx + m.w / 2, my + 5, 6, 0, Math.PI * 2); outlined(g, "#3a8ad8", 1.5);
  star(mx + m.w / 2, my + 5, 4, "#ffffff");
  // the wheels in front of the body's lower edge, on the rails, and the coupling rod
  const n = Math.max(2, Math.round(m.w / 24)), wxs = [];
  for (let i = 0; i < n; i++) wxs.push(mx + 10 + i * ((m.w - 20) / Math.max(1, n - 1)));
  const wy = my + 11 + jig;
  for (const wx of wxs) {
    g.fillStyle = OL; g.beginPath(); g.arc(wx, wy, 6.5, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#3a8ad8"; g.beginPath(); g.arc(wx, wy, 5, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#7ac0ff"; g.beginPath(); g.arc(wx - 1, wy - 1, 2.5, Math.PI, Math.PI * 1.6); g.lineTo(wx - 1, wy - 1); g.fill();
    g.strokeStyle = "#1e5aa0"; g.lineWidth = 1; g.beginPath();
    for (let k = 0; k < 3; k++) { const a = roll + (k * Math.PI) / 3; g.moveTo(wx - Math.cos(a) * 4, wy - Math.sin(a) * 4); g.lineTo(wx + Math.cos(a) * 4, wy + Math.sin(a) * 4); }
    g.stroke();
    g.fillStyle = "#ffd23f"; g.fillRect(Math.round(wx) - 1, Math.round(wy) - 1, 2, 2);
  }
  const cr = 2.5; // the rod joins the wheels' crank pins and goes round with them
  const rx0 = wxs[0] + Math.cos(roll) * cr, rx1 = wxs[wxs.length - 1] + Math.cos(roll) * cr, ry = wy + Math.sin(roll) * cr;
  g.fillStyle = OL; g.fillRect(Math.round(rx0) - 1, Math.round(ry) - 1, Math.round(rx1 - rx0) + 3, 3);
  g.fillStyle = "#d8dce8"; g.fillRect(Math.round(rx0), Math.round(ry), Math.round(rx1 - rx0) + 1, 1);
  // buffers at both ends, a cowcatcher and a lamp at the front
  for (const bx of [mx - 4, mx + m.w]) { g.fillStyle = OL; g.fillRect(bx, my + 2, 4, 6); g.fillStyle = "#3a3f5a"; g.fillRect(bx + 1, my + 3, 2, 4); g.fillStyle = "#d8dce8"; g.fillRect(bx + (bx < mx ? 0 : 3), my + 3, 1, 4); }
  const fe = dir > 0 ? mx + m.w + 4 : mx - 4;
  g.beginPath(); g.moveTo(fe, my + 9); g.lineTo(fe + dir * 7, my + 16); g.lineTo(fe, my + 16); g.closePath(); outlined(g, "#ffd23f", 1.5);
  g.fillStyle = "#c8a020"; for (let i = 1; i < 3; i++) g.fillRect(Math.round(fe + dir * i * 2) - (dir < 0 ? 1 : 0), my + 10 + i * 2, 1, 5 - i);
  const lx = front - dir * 2 - (dir > 0 ? 4 : 0);
  g.fillStyle = OL; g.fillRect(lx - 1, my - 6, 6, 6); g.fillStyle = "#fff2a0"; g.fillRect(lx, my - 5, 4, 4);
  g.fillStyle = "rgba(255,240,160,.35)"; g.beginPath(); g.moveTo(lx + (dir > 0 ? 4 : 0), my - 4); g.lineTo(lx + (dir > 0 ? 4 : 0) + dir * 22, my - 10); g.lineTo(lx + (dir > 0 ? 4 : 0) + dir * 22, my + 2); g.fill();
  // a little funnel near the front, with a cap and a band, puffing while it rolls
  const fx = front - dir * 12 - 3;
  g.fillStyle = OL; g.fillRect(fx - 1, my - 13, 8, 13); g.fillStyle = "#3a3f5a"; g.fillRect(fx, my - 12, 6, 12); g.fillStyle = "#5a6080"; g.fillRect(fx, my - 12, 2, 12);
  g.fillStyle = "#ffd23f"; g.fillRect(fx, my - 6, 6, 2);
  g.fillStyle = OL; g.fillRect(fx - 3, my - 16, 12, 4); g.fillStyle = "#e8344a"; g.fillRect(fx - 2, my - 15, 10, 2);
  if (moving) { for (let i = 0; i < 4; i++) { const k = (t * 0.5 + i * 7) % 28; g.fillStyle = `rgba(255,255,255,${0.85 - k / 40})`; g.beginPath(); g.arc(fx + 3 - dir * k * 0.7, my - 18 - k * 0.6, 2 + k * 0.12, 0, Math.PI * 2); g.fill(); } }
}

// a path with a dark outline: stroke wide, then fill on top
function outlined(x, fill, lw = 2) { x.lineJoin = "round"; x.strokeStyle = OL; x.lineWidth = lw; x.stroke(); x.fillStyle = fill; x.fill(); }
function rr(x, px, py, w, h, r) {
  x.beginPath(); x.moveTo(px + r, py); x.arcTo(px + w, py, px + w, py + h, r); x.arcTo(px + w, py + h, px, py + h, r);
  x.arcTo(px, py + h, px, py, r); x.arcTo(px, py, px + w, py, r); x.closePath();
}

function solidTile(x, th, px, py, cx, cy, top, left, right, bottom) {
  if (th.kind === "earth" && cy === 0 && th.canopy !== false) return canopy(x, px, py, cx, bottom);
  x.fillStyle = th.base; x.fillRect(px, py, TS, TS);
  if (th.kind === "cake") cakeTile(x, th, px, py, cx, cy);
  else if (th.kind === "ginger") gingerTile(x, th, px, py, cx, cy);
  else if (th.kind === "blocks") blockTile(x, th, px, py, cx, cy);
  else if (th.kind === "earth") {
    // pebbles and roots in the dirt
    for (let i = 0; i < 3; i++) {
      const sx = px + 4 + Math.floor(hash(cx, cy, i) * 22), sy = py + 6 + Math.floor(hash(cx, cy, i + 9) * 20), r = 2 + Math.floor(hash(cx, cy, i + 3) * 3);
      x.fillStyle = th.dark; x.beginPath(); x.ellipse(sx, sy + 1, r + 1, r, 0, 0, Math.PI * 2); x.fill();
      x.fillStyle = "#c9a27a"; x.beginPath(); x.ellipse(sx, sy, r, r - 1, 0, 0, Math.PI * 2); x.fill();
      x.fillStyle = "#e8cba4"; x.fillRect(sx - 1, sy - r + 1, 2, 1);
    }
    x.fillStyle = th.light;
    for (let i = 0; i < 4; i++) x.fillRect(px + Math.floor(hash(cx, cy, i + 20) * 30), py + Math.floor(hash(cx, cy, i + 30) * 30), 2, 1);
    if (hash(cx, cy, 40) < 0.25) { x.strokeStyle = th.dark; x.lineWidth = 1; x.beginPath(); x.moveTo(px + 6, py + 8); x.quadraticCurveTo(px + 16, py + 20, px + 26, py + 14); x.stroke(); }
  } else if (th.kind === "rock") {
    // faceted rock
    x.fillStyle = th.dark;
    x.beginPath(); x.moveTo(px, py + 20 + hash(cx, cy) * 8); x.lineTo(px + 14 + hash(cx, cy, 2) * 8, py + TS); x.lineTo(px, py + TS); x.fill();
    x.beginPath(); x.moveTo(px + TS, py + 6 + hash(cx, cy, 3) * 10); x.lineTo(px + 18, py + 16); x.lineTo(px + TS, py + 24); x.fill();
    x.fillStyle = th.light;
    x.fillRect(px + 4 + Math.floor(hash(cx, cy, 5) * 10), py + 4 + Math.floor(hash(cx, cy, 6) * 10), 6, 2);
    x.fillRect(px + 16 + Math.floor(hash(cx, cy, 7) * 8), py + 22, 4, 2);
    if (hash(cx, cy, 8) < 0.15) { x.fillStyle = "#9ff3ff"; x.fillRect(px + 12, py + 14, 2, 2); x.fillRect(px + 14, py + 12, 1, 1); }
  } else if (th.kind === "metal") { // riveted steel plates, painted, with a bevel and now and then a tread pattern
    x.fillStyle = th.light; x.fillRect(px, py, TS, 2); x.fillRect(px, py, 2, TS);
    x.fillStyle = th.dark; x.fillRect(px, py + TS - 2, TS, 2); x.fillRect(px + TS - 2, py, 2, TS);
    x.fillStyle = th.dark; for (const [rx, ry] of [[5, 5], [TS - 7, 5], [5, TS - 7], [TS - 7, TS - 7]]) x.fillRect(px + rx, py + ry, 2, 2);
    x.fillStyle = th.light; for (const [rx, ry] of [[5, 5], [TS - 7, 5], [5, TS - 7], [TS - 7, TS - 7]]) x.fillRect(px + rx, py + ry, 1, 1);
    if (hash(cx, cy, 11) < 0.3) { x.fillStyle = "rgba(0,0,0,.12)"; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) x.fillRect(px + 9 + i * 6 + (j % 2) * 3, py + 10 + j * 5, 3, 1); }
    if (hash(cx, cy, 12) < 0.08) { x.fillStyle = "rgba(120,70,40,.35)"; x.fillRect(px + 20, py + 12, 2, 10); } // a little rust streak
  } else if (th.kind === "plank") {
    for (let i = 0; i < 4; i++) {
      const ly = py + i * 8, off = Math.floor(hash(cx, cy + i) * 24);
      x.fillStyle = i % 2 ? th.base : "#8a5832"; x.fillRect(px, ly, TS, 8);
      x.fillStyle = th.dark; x.fillRect(px, ly + 7, TS, 1); x.fillRect(px + off, ly, 1, 7);
      x.fillStyle = th.light; x.fillRect(px, ly, TS, 1);
      x.fillStyle = "#3a2010"; if (hash(cx, cy, i) < 0.3) x.fillRect(px + off + 3, ly + 3, 2, 2);
    }
  } else { // bricks with a bevel
    const rows = 2, bh = TS / rows;
    for (let i = 0; i < rows; i++) {
      const ly = py + i * bh, shift = (cy * rows + i) % 2 ? TS / 2 : 0;
      for (let j = -1; j < 2; j++) {
        const bx = px + j * TS + shift, bw = TS;
        const l = Math.max(px, bx), r = Math.min(px + TS, bx + bw);
        if (r <= l) continue;
        const shade = hash(cx * 3 + j, cy * 2 + i) * 0.12;
        x.fillStyle = th.base; x.globalAlpha = 1; x.fillRect(l, ly, r - l, bh);
        x.fillStyle = `rgba(0,0,0,${shade})`; x.fillRect(l, ly, r - l, bh);
        x.fillStyle = th.light; x.fillRect(l, ly, r - l, 2); if (bx >= px) x.fillRect(bx, ly, 2, bh);
        x.fillStyle = th.dark; x.fillRect(l, ly + bh - 2, r - l, 2); if (bx + bw <= px + TS) x.fillRect(bx + bw - 2, ly, 2, bh);
      }
    }
    if (th.cap === "slime" && hash(cx, cy, 2) < 0.3) { x.fillStyle = "#4a7a3a"; x.fillRect(px + 6, py + 10, 5, 3); x.fillRect(px + 8, py + 13, 2, 2); }
  }
  // dark outline and a bevel where the tile meets air
  x.fillStyle = OL;
  if (left) x.fillRect(px, py, 2, TS);
  if (right) x.fillRect(px + TS - 2, py, 2, TS);
  if (bottom) x.fillRect(px, py + TS - 2, TS, 2);
  x.fillStyle = "rgba(255,255,255,.18)"; if (left) x.fillRect(px + 2, py, 2, TS);
  x.fillStyle = "rgba(0,0,0,.25)"; if (right) x.fillRect(px + TS - 4, py, 2, TS); if (bottom) x.fillRect(px, py + TS - 4, TS, 2);
  if (top) cap(x, th, px, py, cx, cy, left, right);
}

// the top edge of an outdoor room: a roof of leaves instead of earth
function canopy(x, px, py, cx, bottom) {
  x.fillStyle = "#1f5a1c"; x.fillRect(px, py, TS, TS);
  for (let i = 0; i < 3; i++) {
    const bx = px + 5 + i * 11, by = py + TS - 2 + hash(cx, i) * 8, r = 8 + hash(i, cx) * 5;
    x.fillStyle = OL; x.beginPath(); x.arc(bx, by, r + 2, 0, Math.PI * 2); x.fill();
  }
  for (let i = 0; i < 3; i++) {
    const bx = px + 5 + i * 11, by = py + TS - 2 + hash(cx, i) * 8, r = 8 + hash(i, cx) * 5;
    x.fillStyle = "#2a7a22"; x.beginPath(); x.arc(bx, by, r, 0, Math.PI * 2); x.fill();
    x.fillStyle = "#4fb236"; x.beginPath(); x.arc(bx - 2, by - 2, r * 0.55, 0, Math.PI * 2); x.fill();
  }
  x.fillStyle = "#86dc5a"; x.fillRect(px + 8, py + 10, 3, 2); x.fillRect(px + 20, py + 6, 2, 2);
}

// the top of the ground: grass, moss, slime, a wooden or a stone edge
function cap(x, th, px, py, cx, cy, left, right) {
  const [d, m, l] = th.capC;
  if (th.cap === "icing") return icingCap(x, th, px, py, cx, cy, left, right);
  if (th.cap === "ash") return ashCap(x, th, px, py, cx, cy, left, right);
  if (th.cap === "grass" || th.cap === "moss" || th.cap === "slime") {
    // a band with drips hanging over the side
    x.fillStyle = OL; x.fillRect(px, py - 1, TS, 2);
    x.fillStyle = d;
    x.beginPath(); x.moveTo(px, py);
    for (let i = 0; i <= 8; i++) x.lineTo(px + i * 4, py + 9 + (i % 2 ? 4 : 0) + Math.floor(hash(cx * 9 + i, cy) * 3));
    x.lineTo(px + TS, py); x.closePath(); x.fill();
    x.fillStyle = m; x.fillRect(px, py + 1, TS, 6);
    x.fillStyle = l; x.fillRect(px, py + 1, TS, 2);
    for (let i = 0; i < 4; i++) x.fillRect(px + 3 + Math.floor(hash(cx, cy, i + 50) * 26), py + 4, 3, 1);
    if (left) { x.fillStyle = OL; x.fillRect(px, py - 1, 2, 12); }
    if (right) { x.fillStyle = OL; x.fillRect(px + TS - 2, py - 1, 2, 12); }
    if (th.cap === "grass") { // blades sticking up
      for (let i = 0; i < 5; i++) {
        const bx = px + 2 + i * 6 + Math.floor(hash(cx, cy, i + 60) * 3), bh = 2 + Math.floor(hash(cx, cy, i + 70) * 4);
        x.fillStyle = OL; x.fillRect(bx - 1, py - bh - 1, 4, bh + 1);
        x.fillStyle = i % 2 ? m : l; x.fillRect(bx, py - bh, 2, bh + 1);
      }
    }
  } else if (th.cap === "snow") {
    // a thick layer of snow with soft lumps hanging over the edge
    x.fillStyle = OL; x.fillRect(px, py - 1, TS, 2);
    x.fillStyle = d;
    x.beginPath(); x.moveTo(px, py);
    for (let i = 0; i <= 4; i++) x.lineTo(px + i * 8, py + 8 + Math.floor(hash(cx * 5 + i, cy, 3) * 5));
    x.lineTo(px + TS, py); x.closePath(); x.fill();
    x.fillStyle = m; x.fillRect(px, py + 1, TS, 6);
    x.fillStyle = l; x.fillRect(px, py + 1, TS, 3);
    x.fillStyle = "#c4d8f0"; for (let i = 0; i < 3; i++) x.fillRect(px + 3 + Math.floor(hash(cx, cy, i + 50) * 26), py + 5, 2, 1);
    if (left) { x.fillStyle = OL; x.fillRect(px, py - 1, 2, 10); }
    if (right) { x.fillStyle = OL; x.fillRect(px + TS - 2, py - 1, 2, 10); }
  } else if (th.cap === "sand") { // soft sand with a wavy edge and little shells
    x.fillStyle = OL; x.fillRect(px, py - 1, TS, 2);
    x.fillStyle = d;
    x.beginPath(); x.moveTo(px, py);
    for (let i = 0; i <= 4; i++) x.lineTo(px + i * 8, py + 7 + Math.floor(hash(cx * 5 + i, cy, 4) * 4));
    x.lineTo(px + TS, py); x.closePath(); x.fill();
    x.fillStyle = m; x.fillRect(px, py + 1, TS, 5);
    x.fillStyle = l; x.fillRect(px, py + 1, TS, 2);
    x.fillStyle = "#d8b878"; for (let i = 0; i < 3; i++) x.fillRect(px + 3 + Math.floor(hash(cx, cy, i + 50) * 26), py + 4, 1, 1);
    if (hash(cx, cy, 57) < 0.2) { x.fillStyle = "#ffb8a8"; x.fillRect(px + 10 + Math.floor(hash(cx, cy, 58) * 12), py + 3, 3, 2); }
    if (left) { x.fillStyle = OL; x.fillRect(px, py - 1, 2, 9); }
    if (right) { x.fillStyle = OL; x.fillRect(px + TS - 2, py - 1, 2, 9); }
  } else if (th.cap === "wood") {
    x.fillStyle = OL; x.fillRect(px, py - 1, TS, 2);
    x.fillStyle = m; x.fillRect(px, py + 1, TS, 5);
    x.fillStyle = l; x.fillRect(px, py + 1, TS, 2);
    x.fillStyle = d; x.fillRect(px, py + 6, TS, 2);
  } else { // a stone slab
    x.fillStyle = OL; x.fillRect(px, py - 1, TS, 2);
    x.fillStyle = m; x.fillRect(px, py + 1, TS, 6);
    x.fillStyle = l; x.fillRect(px, py + 1, TS, 2);
    x.fillStyle = d; x.fillRect(px, py + 7, TS, 2);
    x.fillStyle = OL; x.fillRect(px + TS - 1, py + 1, 1, 6);
  }
}

function trunk(x, px, py, cx, cy, top, left, right, th) {
  if (th.deco === "candy") { candyTrunk(x, px, py, cx, cy, left, right); if (top) cap(x, th, px, py, cx, cy, left, right); return; }
  x.fillStyle = "#7a4a28"; x.fillRect(px, py, TS, TS);
  x.fillStyle = "#5e3518";
  for (let i = 0; i < 3; i++) { const gx = px + 4 + i * 10 + Math.floor(hash(cx, cy, i) * 4); x.fillRect(gx, py, 3, TS); }
  x.fillStyle = "#9a6438";
  for (let i = 0; i < 3; i++) { const gx = px + 8 + i * 10 + Math.floor(hash(cx, cy, i + 5) * 3); x.fillRect(gx, py + Math.floor(hash(cx, cy, i + 8) * 20), 2, 8); }
  if (hash(cx, cy, 11) < 0.12) { // a knot
    x.fillStyle = OL; x.beginPath(); x.ellipse(px + 16, py + 16, 6, 8, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = "#4a2810"; x.beginPath(); x.ellipse(px + 16, py + 16, 4, 6, 0, 0, Math.PI * 2); x.fill();
  }
  if (hash(cx, cy, 12) < 0.2) { x.fillStyle = "#4fb236"; x.fillRect(px + 2, py + 12, 6, 4); x.fillStyle = "#9be86a"; x.fillRect(px + 3, py + 12, 3, 1); }
  x.fillStyle = OL;
  if (left) x.fillRect(px, py, 3, TS);
  if (right) x.fillRect(px + TS - 3, py, 3, TS);
  x.fillStyle = "rgba(0,0,0,.25)"; if (right) x.fillRect(px + TS - 9, py, 6, TS);
  x.fillStyle = "rgba(255,255,255,.12)"; if (left) x.fillRect(px + 3, py, 4, TS);
  if (top) cap(x, th.deco === "autumn" ? th : THEMES.forest, px, py, cx, cy, left, right);
}

// leaves above a tree trunk (drawn behind the trunk)
function crown(x, cx, cy, at, th) {
  let w = 0;
  while (at(cx - 1 + w, cy) === "T") w++;
  const mx = (cx - 1 + w / 2) * TS, my = cy * TS - 10;
  const blobs = [];
  for (let i = 0; i < 9; i++) blobs.push([mx + (hash(cx, i) - 0.5) * w * TS * 1.5, my - 20 - hash(i, cy) * 50, 26 + hash(cx + i, cy) * 22]);
  blobs.push([mx - w * TS * 0.7, my - 6, 30], [mx + w * TS * 0.7, my - 6, 30]);
  for (const [bx, by, r] of blobs) { x.fillStyle = OL; x.beginPath(); x.arc(bx, by, r + 2, 0, Math.PI * 2); x.fill(); }
  const autumn = th.deco === "autumn", candy = th.deco === "candy"; // a candy tree has a crown of candy floss
  const [c1, c2, c3] = candy ? ["#e870b0", "#ff9cd0", "#ffd8ee"] : autumn ? ["#87402b", "#c76d32", "#edaa48"] : ["#2a7a22", "#4fb236", "#86dc5a"];
  for (const [bx, by, r] of blobs) { x.fillStyle = c1; x.beginPath(); x.arc(bx, by, r, 0, Math.PI * 2); x.fill(); }
  for (const [bx, by, r] of blobs) { x.fillStyle = c2; x.beginPath(); x.arc(bx - r * 0.2, by - r * 0.25, r * 0.7, 0, Math.PI * 2); x.fill(); }
  for (const [bx, by, r] of blobs) { x.fillStyle = c3; x.beginPath(); x.arc(bx - r * 0.35, by - r * 0.4, r * 0.3, 0, Math.PI * 2); x.fill(); }
  if (candy) { // gumdrops and sprinkles in the candy floss
    for (let i = 0; i < 10; i++) { const ax = mx + (hash(i, cx, 3) - 0.5) * w * TS * 1.6, ay = my - 10 - hash(cx, i, 4) * 60; x.fillStyle = SPRINKLES[i % 5]; x.beginPath(); x.arc(ax, ay, i % 3 ? 2 : 4, 0, Math.PI * 2); x.fill(); }
    return;
  }
  for (let i = 0; i < 6; i++) { // apples
    const ax = mx + (hash(i, cx, 3) - 0.5) * w * TS * 1.6, ay = my - 10 - hash(cx, i, 4) * 60;
    x.fillStyle = OL; x.beginPath(); x.arc(ax, ay, 4, 0, Math.PI * 2); x.fill();
    x.fillStyle = "#e8453c"; x.beginPath(); x.arc(ax, ay, 3, 0, Math.PI * 2); x.fill();
    x.fillStyle = "#ffb0a0"; x.fillRect(ax - 1, ay - 2, 1, 1);
  }
}

// ---------- depth: top faces and side faces ----------
const DX = 9, DY = 14; // how far the back of a surface lies: right and up
function quad(x, x1, y1, x2, y2, x3, y3, x4, y4) { x.beginPath(); x.moveTo(x1, y1); x.lineTo(x2, y2); x.lineTo(x3, y3); x.lineTo(x4, y4); x.closePath(); }

function topFace(x, th, t, px, py, cx, cy, leftEnd, rightEnd) {
  const lockCol = "RGBY".includes(t) ? KEY_COLOUR[t.toLowerCase()] : null;
  if (t === "{" || t === "}") { // the top of a conveyor belt: dark rubber (its ribs run past every frame, drawBelt())
    quad(x, px, py, px + TS, py, px + TS + DX, py - DY, px + DX, py - DY); x.fillStyle = "#34353f"; x.fill();
    x.fillStyle = "#4a4c58"; x.fillRect(px + DX, py - DY, TS, 2);
    x.fillStyle = OL; x.fillRect(px + DX, py - DY - 1, TS, 1);
    if (leftEnd) { x.strokeStyle = OL; x.lineWidth = 1.5; x.beginPath(); x.moveTo(px, py); x.lineTo(px + DX, py - DY); x.stroke(); }
    return;
  }
  if (t === "~") { // the top of an ice block: shiny, with a glint
    quad(x, px, py, px + TS, py, px + TS + DX, py - DY, px + DX, py - DY); x.fillStyle = "#c8ecff"; x.fill();
    x.fillStyle = "#ffffff"; x.fillRect(px + 6 + Math.floor(hash(cx, cy, 61) * 14), py - 8, 6, 1); x.fillRect(px + 12 + Math.floor(hash(cx, cy, 62) * 10), py - 4, 3, 1);
    x.fillStyle = "#e8f8ff"; x.fillRect(px + DX, py - DY, TS, 2);
    x.fillStyle = OL; x.fillRect(px + DX, py - DY - 1, TS, 1);
    if (leftEnd) { x.strokeStyle = OL; x.lineWidth = 1.5; x.beginPath(); x.moveTo(px, py); x.lineTo(px + DX, py - DY); x.stroke(); }
    return;
  }
  const grass = t === "T" || th.cap === "grass";
  const [d, m, l] = t === "T" && th.deco !== "autumn" && th.deco !== "candy" ? THEMES.forest.capC : th.capC;
  // the surface
  quad(x, px, py, px + TS, py, px + TS + DX, py - DY, px + DX, py - DY);
  x.fillStyle = lockCol || (th.cap === "slab" ? l : th.cap === "wood" ? m : m); x.fill();
  if (lockCol) { x.fillStyle = "rgba(255,255,255,.35)"; x.fill(); }
  else if (grass && th.deco === "forest") {
    // a sandy path along the middle of the grass
    const a = 0.3, b = 0.75, inL = leftEnd ? 7 : 0, inR = rightEnd ? 7 : 0;
    quad(x, px + inL + DX * (1 - b), py - DY * (1 - b), px + TS - inR + DX * (1 - b), py - DY * (1 - b), px + TS - inR + DX * (1 - a), py - DY * (1 - a), px + inL + DX * (1 - a), py - DY * (1 - a));
    x.fillStyle = "#d8b07a"; x.fill();
    x.fillStyle = "#b88c58"; if (hash(cx, cy, 31) < 0.6) x.fillRect(px + 8 + Math.floor(hash(cx, cy, 32) * 18), py - 7, 3, 2);
    x.fillStyle = "#f0d0a0"; x.fillRect(px + 6 + Math.floor(hash(cx, cy, 33) * 20), py - 9, 2, 1);
    x.fillStyle = "#c9a06a"; x.fillRect(px + 10 + Math.floor(hash(cx, cy, 34) * 14), py - 5, 4, 1);
  } else if (th.cap === "slab") { // stone slabs: joints running back
    x.fillStyle = d; x.globalAlpha = 0.5;
    for (const j of [0, 16]) { x.beginPath(); x.moveTo(px + j, py); x.lineTo(px + j + DX, py - DY); x.lineWidth = 1; x.strokeStyle = d; x.stroke(); }
    x.globalAlpha = 1;
  } else if (th.cap === "metal") { // a steel floor plate with a diamond tread
    x.fillStyle = d; x.globalAlpha = 0.45;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const u = 4 + i * 8 + j * 4, v = 4 + j * 5; x.fillRect(px + u + DX * v / DY, py - v, 3, 1); }
    x.globalAlpha = 1;
  } else if (th.cap === "snow") { // fresh snow: white, with a few blue sparkles
    x.fillStyle = l; x.fill();
    x.fillStyle = "#b8d0ec"; for (let i = 0; i < 3; i++) x.fillRect(px + 4 + Math.floor(hash(cx, cy, 40 + i) * 26), py - 3 - Math.floor(hash(cx, cy, 50 + i) * 8), 1, 1);
  } else if (th.cap === "icing") icingTop(x, th, px, py, cx, cy);
  else if (th.cap === "ash") { // grey ash with a glowing crack now and then
    x.fillStyle = d; for (let i = 0; i < 4; i++) x.fillRect(px + 3 + Math.floor(hash(cx, cy, 40 + i) * 26), py - 2 - Math.floor(hash(cx, cy, 50 + i) * 10), 3, 1);
    if (hash(cx, cy, 63) < 0.25) { x.fillStyle = "#ff8a2a"; x.fillRect(px + 8 + Math.floor(hash(cx, cy, 64) * 14), py - 6, 4, 1); }
  }
  else if (th.cap === "moss" || th.cap === "slime") {
    x.fillStyle = l; for (let i = 0; i < 3; i++) x.fillRect(px + 3 + Math.floor(hash(cx, cy, 40 + i) * 26), py - 2 - Math.floor(hash(cx, cy, 50 + i) * 5), 2, 1);
  }
  // the back edge, lighter, with an outline
  x.fillStyle = lockCol ? "rgba(255,255,255,.5)" : l; x.fillRect(px + DX, py - DY, TS, 2);
  x.fillStyle = OL; x.fillRect(px + DX, py - DY - 1, TS, 1);
  if (leftEnd) { x.strokeStyle = OL; x.lineWidth = 1.5; x.beginPath(); x.moveTo(px, py); x.lineTo(px + DX, py - DY); x.stroke(); }
  // grass blades along the back
  if (grass) for (let i = 0; i < 3; i++) {
    const bx = px + DX + 3 + i * 10 + Math.floor(hash(cx, cy, i + 80) * 4), bh = 2 + Math.floor(hash(cx, cy, i + 90) * 3);
    x.fillStyle = OL; x.fillRect(bx - 1, py - DY - bh - 1, 3, bh + 1); x.fillStyle = l; x.fillRect(bx, py - DY - bh, 1, bh);
  }
}

function sideFace(x, th, t, px, py, top, bottom) {
  const lockCol = "RGBY".includes(t) ? KEY_COLOUR[t.toLowerCase()] : null;
  const rx = px + TS;
  quad(x, rx, py, rx + DX, py - DY, rx + DX, py + TS - DY, rx, py + TS);
  x.fillStyle = lockCol || (t === "T" ? (th.deco === "candy" ? "#d8c4c8" : "#4a2c14") : t === "~" ? "#5a9ad0" : t === "{" || t === "}" ? "#4a4f5e" : th.kind === "blocks" ? blockColour(Math.round(px / TS), Math.round(py / TS))[1] : th.dark); x.fill();
  x.fillStyle = "rgba(0,0,0,.28)"; x.fill();
  if (!lockCol && t !== "T" && t !== "~") { x.fillStyle = "rgba(255,255,255,.08)"; x.fillRect(rx + 1, py + 6, 2, 3); x.fillRect(rx + 3, py + 18, 2, 4); }
  x.fillStyle = OL; x.fillRect(rx + DX, py - DY, 1, TS);
  if (bottom) { x.strokeStyle = OL; x.lineWidth = 1.5; x.beginPath(); x.moveTo(rx, py + TS); x.lineTo(rx + DX, py + TS - DY); x.stroke(); }
  if (top) { // the top corner, in the colour of the top face
    const [, m] = t === "T" ? THEMES.forest.capC : th.capC;
    quad(x, rx, py, rx + DX, py - DY, rx + DX, py - DY + 3, rx, py + 3); x.fillStyle = lockCol || (t === "~" ? "#c8ecff" : t === "{" || t === "}" ? "#34353f" : m); x.fill();
  }
}

function plankFace(x, th, px, py, rightEnd) {
  const [d, m, l] = th.plank;
  quad(x, px, py, px + TS, py, px + TS + DX, py - DY, px + DX, py - DY);
  x.fillStyle = l; x.fill();
  x.fillStyle = m; x.fillRect(px + DX * 0.5, py - DY * 0.5, TS, 1);
  x.fillStyle = OL; x.fillRect(px + DX, py - DY - 1, TS, 1);
  if (rightEnd) {
    quad(x, px + TS, py, px + TS + DX, py - DY, px + TS + DX, py - DY + 10, px + TS, py + 10);
    x.fillStyle = d; x.fill();
    x.fillStyle = OL; x.fillRect(px + TS + DX, py - DY, 1, 10);
  }
}

// a jetty over the water stands on piles: how far down from this plank a pile reaches into the water
// (0: not over water, or a raft sails underneath, so no pile there). Piles stand at both ends and every 4 tiles.
function pileDown(at, cx, cy, room) {
  const end = at(cx - 1, cy) !== "=" || at(cx + 1, cy) !== "=";
  if (!end && cx % 4) return 0;
  for (let y = cy + 1; y < cy + 8; y++) {
    const c = at(cx, y);
    if (c === ":") return (room.movers || []).some((m) => !m.lift && m.y === y * TS && cx * TS + TS > m.min && cx * TS < m.max + m.w) ? 0 : (y - cy) * TS + 10; // a raft sails here
    if (c !== " ") return 0;
  }
  return 0;
}

function plank(x, th, px, py, left, right, pile = 0) {
  const [d, m, l] = th.plank;
  if (pile) { // a pile down into the water
    const sx = left ? px + 3 : right ? px + TS - 10 : px + 12;
    x.fillStyle = OL; x.fillRect(sx, py + 8, 7, pile - 8); x.fillStyle = d; x.fillRect(sx + 1, py + 8, 5, pile - 8);
    x.fillStyle = "rgba(0,0,0,.18)"; x.fillRect(sx + 4, py + 10, 2, pile - 10);
    x.fillStyle = OL; for (let y = py + 22; y < py + pile - 10; y += 18) x.fillRect(sx + 1, y, 5, 1);
  }
  if (left && !pile) { x.fillStyle = OL; x.fillRect(px + 3, py + 8, 7, 12); x.fillStyle = d; x.fillRect(px + 4, py + 8, 5, 10); }
  if (right && !pile) { x.fillStyle = OL; x.fillRect(px + TS - 10, py + 8, 7, 12); x.fillStyle = d; x.fillRect(px + TS - 9, py + 8, 5, 10); }
  x.fillStyle = OL; x.fillRect(px, py - 1, TS, 12);
  x.fillStyle = m; x.fillRect(px + (left ? 1 : 0), py, TS - (left ? 1 : 0) - (right ? 1 : 0), 10);
  x.fillStyle = l; x.fillRect(px + (left ? 1 : 0), py, TS - (left ? 1 : 0) - (right ? 1 : 0), 2);
  x.fillStyle = d; x.fillRect(px, py + 8, TS, 2); x.fillRect(px + TS - 1, py + 2, 1, 6);
  x.fillRect(px + 8, py + 4, 10, 1);
  x.fillStyle = "#3a2a2a"; x.fillRect(px + 4, py + 4, 2, 2); x.fillRect(px + TS - 6, py + 4, 2, 2);
}

// a block of slippery blue ice (~): see-through blue, with white streaks and a shiny top edge
// A conveyor belt ({ left, } right): a steel housing with the rubber band running over it, a roller at each end,
// yellow arrows painted on the front to show which way it runs, and a hazard stripe along the bottom.
// The moving parts (the ribs on the band and the turning rollers) are drawn every frame by drawBelt().
function beltTile(x, px, py, cx, leftEnd, rightEnd, dir) {
  x.fillStyle = OL; x.fillRect(px, py, TS, TS);
  x.fillStyle = "#6a7184"; x.fillRect(px + (leftEnd ? 1 : 0), py + 1, TS - (leftEnd ? 1 : 0) - (rightEnd ? 1 : 0), TS - 2);
  x.fillStyle = "#8a92a8"; x.fillRect(px + (leftEnd ? 1 : 0), py + 8, TS - (leftEnd ? 1 : 0) - (rightEnd ? 1 : 0), 2);
  x.fillStyle = "#2e2f38"; x.fillRect(px, py, TS, 7); // the band's front edge
  x.fillStyle = OL; x.fillRect(px, py + 7, TS, 1);
  // a yellow arrow, every tile, pointing the way it runs
  const ax = px + 16, ay = py + 17;
  x.fillStyle = OL; x.beginPath(); x.moveTo(ax - 7 * dir, ay - 6); x.lineTo(ax + 6 * dir, ay); x.lineTo(ax - 7 * dir, ay + 6); x.lineTo(ax - 3 * dir, ay); x.closePath(); x.fill();
  x.fillStyle = "#ffd23a"; x.beginPath(); x.moveTo(ax - 5 * dir, ay - 4); x.lineTo(ax + 4 * dir, ay); x.lineTo(ax - 5 * dir, ay + 4); x.lineTo(ax - 2 * dir, ay); x.closePath(); x.fill();
  // the hazard stripe
  for (let i = 0; i < TS; i += 8) { x.fillStyle = (Math.floor((px + i) / 8) % 2) ? "#ffd23a" : "#2e2f38"; x.fillRect(px + i, py + TS - 6, 8, 5); }
  x.fillStyle = OL; x.fillRect(px, py + TS - 7, TS, 1);
  x.fillStyle = "#b8c0d4"; x.fillRect(px + 3, py + 11, 2, 2); x.fillRect(px + TS - 5, py + 11, 2, 2); // bolts
  if (leftEnd) { x.fillStyle = OL; x.fillRect(px, py, 1, TS); }
  if (rightEnd) { x.fillStyle = OL; x.fillRect(px + TS - 1, py, 1, TS); }
}
// the moving parts of a run of conveyor belt: ribs running over the top and along the front, rollers turning at the ends
function drawBelt(b, t) {
  const off = ((t * BELT.speed * b.dir) % 8 + 8) % 8, py = b.y * TS, x0 = b.x0 * TS, x1 = (b.x1 + 1) * TS;
  g.save(); g.beginPath(); g.rect(x0, py - DY - 1, x1 - x0 + DX + 1, DY + 8); g.clip();
  for (let u = x0 - 8 + off; u < x1; u += 8) {
    if (u < x0 - 1) continue;
    g.fillStyle = "#565866"; g.beginPath(); g.moveTo(u, py); g.lineTo(u + DX, py - DY); g.lineTo(u + DX + 2, py - DY); g.lineTo(u + 2, py); g.closePath(); g.fill();
    g.fillStyle = "#4a4c58"; g.fillRect(u, py + 1, 2, 5);
  }
  g.restore();
  for (const ex of [x0 + 6, x1 - 6]) { // the rollers, turning with the band
    const a = t * BELT.speed * b.dir / 6;
    g.fillStyle = OL; g.beginPath(); g.arc(ex, py + 4, 5, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#a8b0c4"; g.beginPath(); g.arc(ex, py + 4, 4, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "#4a4f5e"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(ex - Math.cos(a) * 3.5, py + 4 - Math.sin(a) * 3.5); g.lineTo(ex + Math.cos(a) * 3.5, py + 4 + Math.sin(a) * 3.5); g.stroke();
  }
}

function iceTile(x, px, py, cx, cy, top, left, right, bottom) {
  x.fillStyle = "#8ccff2"; x.fillRect(px, py, TS, TS);
  x.fillStyle = "#6cb4e4"; x.fillRect(px, py + TS - 10, TS, 10);
  x.fillStyle = "#b4e4fa";
  x.beginPath(); x.moveTo(px + 4 + hash(cx, cy, 1) * 8, py + TS); x.lineTo(px + 14 + hash(cx, cy, 2) * 8, py); x.lineTo(px + 19 + hash(cx, cy, 2) * 8, py); x.lineTo(px + 9 + hash(cx, cy, 1) * 8, py + TS); x.fill();
  x.fillStyle = "rgba(255,255,255,.75)"; x.fillRect(px + 5, py + 5, 2, 7); x.fillRect(px + 7, py + 4, 4, 2);
  if (hash(cx, cy, 3) < 0.5) { x.fillStyle = "#4a90c8"; x.fillRect(px + 20, py + 18, 5, 1); x.fillRect(px + 23, py + 15, 1, 4); } // a little crack
  x.fillStyle = OL;
  if (left) x.fillRect(px, py, 2, TS);
  if (right) x.fillRect(px + TS - 2, py, 2, TS);
  if (bottom) x.fillRect(px, py + TS - 2, TS, 2);
  if (top) { x.fillRect(px, py - 1, TS, 2); x.fillStyle = "#ffffff"; x.fillRect(px + (left ? 2 : 0), py + 1, TS - (left ? 2 : 0) - (right ? 2 : 0), 2); }
}

function ladder(x, px, py, top) {
  const y0 = top ? py - 6 : py;
  x.fillStyle = OL; x.fillRect(px + 4, y0, 6, TS + py - y0); x.fillRect(px + TS - 10, y0, 6, TS + py - y0);
  x.fillStyle = "#b07a40"; x.fillRect(px + 5, y0, 4, TS + py - y0); x.fillRect(px + TS - 9, y0, 4, TS + py - y0);
  x.fillStyle = "#dca868"; x.fillRect(px + 5, y0, 1, TS + py - y0); x.fillRect(px + TS - 9, y0, 1, TS + py - y0);
  for (let i = 5; i < TS; i += 10) {
    x.fillStyle = OL; x.fillRect(px + 9, py + i - 1, TS - 18, 5);
    x.fillStyle = "#c08a50"; x.fillRect(px + 9, py + i, TS - 18, 3);
    x.fillStyle = "#e4b474"; x.fillRect(px + 9, py + i, TS - 18, 1);
  }
}

function climbingRope(x, px, py, top) {
  x.fillStyle = OL; x.fillRect(px + 12, py, 8, TS);
  x.fillStyle = "#b88752"; x.fillRect(px + 13, py, 6, TS);
  x.fillStyle = "#ead09a";
  for (let y = 2; y < TS; y += 7) { x.fillRect(px + 14, py + y, 4, 2); x.fillRect(px + 13, py + y + 2, 2, 1); }
  if (top) { x.fillStyle = "#6b4c32"; x.fillRect(px + 10, py, 12, 4); }
}

function hatchTile(x, px, py) {
  x.fillStyle = OL; x.fillRect(px, py, TS, TS);
  x.fillStyle = "#79563a"; x.fillRect(px + 2, py + 2, TS - 4, TS - 4);
  x.fillStyle = "#b68a5b"; x.fillRect(px + 3, py + 3, TS - 6, 4);
  x.fillStyle = "#5b4534"; x.fillRect(px + 3, py + 14, TS - 6, 3); x.fillRect(px + 3, py + 25, TS - 6, 3);
  x.fillStyle = "#c8bd9e"; x.fillRect(px + 5, py + 4, 4, 4); x.fillRect(px + TS - 9, py + 4, 4, 4);
}

function spikes(x, th, px, py, cx) {
  if (th.spike === "candy") return candySpikes(x, px, py, cx);
  if (th.spike === "tack") return tackSpikes(x, px, py, cx);
  if (th.spike === "obsidian") return obsidianSpikes(x, px, py, cx);
  if (th.spike === "thorn") { // a thorny bramble
    x.fillStyle = OL; x.beginPath(); x.ellipse(px + 16, py + 27, 17, 8, 0, Math.PI, 0); x.fill();
    x.fillStyle = "#3e6a24"; x.beginPath(); x.ellipse(px + 16, py + 27, 15, 6, 0, Math.PI, 0); x.fill();
    for (let i = 0; i < 5; i++) {
      const sx = px + 2 + i * 7, h = 10 + ((i + cx) % 3) * 4;
      x.fillStyle = OL; x.beginPath(); x.moveTo(sx - 1, py + TS); x.lineTo(sx + 3, py + TS - h - 2); x.lineTo(sx + 7, py + TS); x.fill();
      x.fillStyle = "#d8c49a"; x.beginPath(); x.moveTo(sx + 1, py + TS - 2); x.lineTo(sx + 3, py + TS - h); x.lineTo(sx + 5, py + TS - 2); x.fill();
    }
    x.fillStyle = "#e04a4a"; x.fillRect(px + 8, py + 22, 3, 3); x.fillRect(px + 22, py + 21, 3, 3);
  } else if (th.spike === "icicle") { // sharp spikes of ice in a snowdrift
    for (let i = 0; i < 4; i++) {
      const sx = px + i * 8, h = 13 + ((i * 5 + cx) % 3) * 4;
      x.fillStyle = OL; x.beginPath(); x.moveTo(sx - 1, py + TS); x.lineTo(sx + 4, py + TS - h - 2); x.lineTo(sx + 9, py + TS); x.fill();
      x.fillStyle = "#bfe6ff"; x.beginPath(); x.moveTo(sx + 1, py + TS); x.lineTo(sx + 4, py + TS - h); x.lineTo(sx + 7, py + TS); x.fill();
      x.fillStyle = "#ffffff"; x.fillRect(sx + 3, py + TS - h + 4, 1, h - 6);
    }
    x.fillStyle = OL; x.beginPath(); x.ellipse(px + 16, py + TS, 17, 5, 0, Math.PI, 0); x.fill();
    x.fillStyle = "#f4f9ff"; x.beginPath(); x.ellipse(px + 16, py + TS, 15, 4, 0, Math.PI, 0); x.fill();
  } else if (th.spike === "urchin") { // sea urchins: round and purple, full of sharp spines
    for (const [ux, r] of [[px + 9, 7], [px + 23, 8]]) {
      const uy = py + TS - r;
      x.strokeStyle = OL; x.lineWidth = 3; x.beginPath();
      for (let i = 0; i < 9; i++) { const a = Math.PI + (i / 8) * Math.PI; x.moveTo(ux, uy); x.lineTo(ux + Math.cos(a) * (r + 7), uy + Math.sin(a) * (r + 7)); }
      x.stroke();
      x.strokeStyle = "#e0c8ff"; x.lineWidth = 1; x.stroke();
      x.beginPath(); x.arc(ux, uy + 1, r, Math.PI, 0); x.lineTo(ux + r, py + TS); x.lineTo(ux - r, py + TS); x.closePath(); outlined(x, "#6a3a9a", 2);
      x.fillStyle = "#9a6ac8"; x.fillRect(ux - 3, uy - r + 3, 3, 2);
    }
  } else if (th.spike === "crystal") {
    const cols = ["#ff7ad0", "#c67aff", "#7ad6ff"];
    for (let i = 0; i < 4; i++) {
      const sx = px + 1 + i * 8, h = 12 + ((i * 7 + cx) % 4) * 3, c = cols[(i + cx) % 3];
      x.fillStyle = OL; x.beginPath(); x.moveTo(sx - 1, py + TS); x.lineTo(sx + 4, py + TS - h - 2); x.lineTo(sx + 9, py + TS); x.fill();
      x.fillStyle = c; x.beginPath(); x.moveTo(sx + 1, py + TS); x.lineTo(sx + 4, py + TS - h); x.lineTo(sx + 7, py + TS); x.fill();
      x.fillStyle = "#ffffffaa"; x.fillRect(sx + 3, py + TS - h + 4, 1, h - 6);
    }
  } else { // iron spikes on a bar
    x.fillStyle = OL; x.fillRect(px, py + TS - 6, TS, 6);
    x.fillStyle = "#6a6e80"; x.fillRect(px, py + TS - 5, TS, 4);
    for (let i = 0; i < 4; i++) {
      const sx = px + i * 8;
      x.fillStyle = OL; x.beginPath(); x.moveTo(sx, py + TS - 4); x.lineTo(sx + 4, py + 8); x.lineTo(sx + 8, py + TS - 4); x.fill();
      x.fillStyle = "#c8ccd8"; x.beginPath(); x.moveTo(sx + 1.5, py + TS - 5); x.lineTo(sx + 4, py + 11); x.lineTo(sx + 6.5, py + TS - 5); x.fill();
      x.fillStyle = "#ffffff"; x.fillRect(sx + 3, py + 13, 1, 8);
    }
  }
}

// a gate of iron bars (opened by a lever somewhere)
function gateTile(x, px, py, top, bottom) {
  x.fillStyle = "rgba(20,16,30,.55)"; x.fillRect(px, py, TS, TS);
  for (const bx of [4, 13, 22]) {
    x.fillStyle = OL; x.fillRect(px + bx - 1, py, 6, TS);
    x.fillStyle = "#7a7e92"; x.fillRect(px + bx, py, 4, TS);
    x.fillStyle = "#b8bccb"; x.fillRect(px + bx, py, 1, TS);
  }
  x.fillStyle = OL; x.fillRect(px, py + 12, TS, 6);
  x.fillStyle = "#6a6e80"; x.fillRect(px, py + 13, TS, 4);
  if (top) { x.fillStyle = OL; x.fillRect(px, py, TS, 4); x.fillStyle = "#8a8ea0"; x.fillRect(px, py + 1, TS, 2); }
  if (bottom) for (const bx of [4, 13, 22]) { x.fillStyle = OL; x.beginPath(); x.moveTo(px + bx - 1, py + TS - 4); x.lineTo(px + bx + 2, py + TS + 2); x.lineTo(px + bx + 5, py + TS - 4); x.fill(); }
}

// a ring for the grappling hook: on a bracket in the ceiling or on a plate on the wall
function ringTile(x, px, py, mount) {
  const mx = px + 16, my = py + 18;
  if (mount === "wall") { // an iron plate bolted to the back wall, with a staple the ring hangs from
    x.fillStyle = "rgba(0,0,0,.25)"; x.fillRect(mx - 7, py + 1, 16, 15);
    rr(x, mx - 8, py - 1, 16, 14, 2); outlined(x, "#6a6e80");
    x.fillStyle = "#9a9eb0"; x.fillRect(mx - 6, py + 1, 12, 2);
    x.fillStyle = OL; for (const [bx, by] of [[-5, 2], [3, 2], [-5, 8], [3, 8]]) x.fillRect(mx + bx, py + by, 2, 2);
    x.fillRect(mx - 3, py + 8, 6, 4); x.fillStyle = "#8a8ca0"; x.fillRect(mx - 2, py + 8, 4, 2);
  } else { x.fillStyle = OL; x.fillRect(mx - 3, py - 1, 6, 10); x.fillStyle = "#8a8ca0"; x.fillRect(mx - 2, py, 4, 8); } // a staple in the rock, plank or post chain above
  x.strokeStyle = OL; x.lineWidth = 5; x.beginPath(); x.arc(mx, my, 7, 0, Math.PI * 2); x.stroke();
  x.strokeStyle = "#e0b040"; x.lineWidth = 3; x.stroke();
  x.strokeStyle = "#fff0b0"; x.lineWidth = 1; x.beginPath(); x.arc(mx, my, 7, Math.PI * 1.1, Math.PI * 1.6); x.stroke();
}

// outdoors a free ring (+) hangs on a short chain from the arm of an iron post that stands on the nearest ground beside
// it; the arm is 2 rows up, so it is on screen while Timmy hangs (it is scenery behind him, a jump passes it). With no ground
// near, the chain hangs from the rock above.
function ringPost(x, at, hard, cx, cy) {
  const air = (gx, gy) => !hard(gx, gy) && at(gx, gy) !== "=";
  const armY = cy - 2;
  let best = null;
  for (let dx = 1; dx <= 7 && !best; dx++) for (const side of [-1, 1]) {
    const gx = cx + side * dx;
    let gy = cy + 1;
    while (gy <= cy + 8 && air(gx, gy)) gy++;
    if (gy > cy + 8 || !hard(gx, gy)) continue;
    let clear = true;
    for (let y = armY; y < gy && clear; y++) if (!air(gx, y)) clear = false;
    for (let i = 1; i < dx && clear; i++) if (!air(cx + side * i, armY)) clear = false;
    if (clear && armY >= 0) { best = { gx, gy, side }; break; }
  }
  const mx = cx * TS + 16;
  const chain = (y0, y1) => {
    x.fillStyle = OL; x.fillRect(mx - 2, y0, 4, y1 - y0);
    for (let y = y0; y < y1 - 2; y += 6) { x.fillStyle = "#8a8ca0"; x.fillRect(mx - 1, y, 2, 4); }
  };
  if (!best) { // up to the rock above
    let top = cy - 1;
    while (top >= 0 && !hard(cx, top)) top--;
    chain((top + 1) * TS, cy * TS + 4);
    return top >= 0 ? "chain" : "float";
  }
  const px = best.gx * TS + 16, foot = best.gy * TS - 7, ay = armY * TS + 14, iron = "#4a4e60", hi = "#7a7e94";
  const ends = [Math.min(px, mx) - 3, Math.max(px, mx) + 3];
  // the post, standing in the middle of the top face, with a foot plate
  x.fillStyle = OL; x.fillRect(px - 3, ay - 3, 6, foot - ay + 3); x.fillRect(px - 6, foot - 3, 12, 5);
  x.fillStyle = iron; x.fillRect(px - 2, ay - 2, 4, foot - ay + 1); x.fillRect(px - 5, foot - 2, 10, 3);
  x.fillStyle = hi; x.fillRect(px - 2, ay - 2, 1, foot - ay);
  // the arm out over the ring, with a brace and a knob on the post
  x.fillStyle = OL; x.fillRect(ends[0], ay - 3, ends[1] - ends[0], 6);
  x.fillStyle = iron; x.fillRect(ends[0] + 1, ay - 2, ends[1] - ends[0] - 2, 4);
  x.fillStyle = hi; x.fillRect(ends[0] + 1, ay - 2, ends[1] - ends[0] - 2, 1);
  x.strokeStyle = OL; x.lineWidth = 4; x.beginPath(); x.moveTo(px, ay + 26); x.lineTo(px - best.side * 26, ay); x.stroke();
  x.strokeStyle = iron; x.lineWidth = 2; x.stroke();
  x.fillStyle = OL; x.fillRect(px - 4, ay - 8, 8, 6); x.fillStyle = hi; x.fillRect(px - 3, ay - 7, 6, 4);
  chain(ay + 3, cy * TS + 4);
  return "post";
}

// an iron eye screwed into the underside of a wooden plank: the grappling hook catches it like a ring
function plankEye(x, px, py) {
  const mx = px + 16, my = py + 17;
  x.fillStyle = OL; x.fillRect(mx - 4, py + 9, 8, 3); x.fillStyle = "#6a6e80"; x.fillRect(mx - 3, py + 9, 6, 2);
  x.strokeStyle = OL; x.lineWidth = 4; x.beginPath(); x.arc(mx, my, 5, 0, Math.PI * 2); x.stroke();
  x.strokeStyle = "#9a9eb0"; x.lineWidth = 2; x.stroke();
  x.strokeStyle = "#d8dae6"; x.lineWidth = 1; x.beginPath(); x.arc(mx, my, 5, Math.PI * 1.1, Math.PI * 1.6); x.stroke();
}

function lockTile(x, px, py, col, top, bottom, left, right) {
  x.fillStyle = "#2a2838"; x.fillRect(px, py, TS, TS);
  x.fillStyle = "#4a4860"; x.fillRect(px + 2, py + 2, TS - 4, TS - 4);
  // coloured glass
  x.fillStyle = col; x.fillRect(px + 4, py + 4, TS - 8, TS - 8);
  x.fillStyle = "rgba(255,255,255,.35)"; x.fillRect(px + 4, py + 4, TS - 8, 3); x.fillRect(px + 4, py + 4, 3, TS - 8);
  x.fillStyle = "rgba(0,0,0,.25)"; x.fillRect(px + 4, py + TS - 7, TS - 8, 3); x.fillRect(px + TS - 7, py + 4, 3, TS - 8);
  x.fillStyle = "rgba(255,255,255,.5)"; x.fillRect(px + 9, py + 8, 2, 6);
  // keyhole with a gold ring
  x.fillStyle = "#ffd23f"; x.beginPath(); x.arc(px + 16, py + 14, 6, 0, Math.PI * 2); x.fill();
  x.fillStyle = OL; x.beginPath(); x.arc(px + 16, py + 14, 3.5, 0, Math.PI * 2); x.fill();
  x.beginPath(); x.moveTo(px + 14, py + 15); x.lineTo(px + 13, py + 24); x.lineTo(px + 19, py + 24); x.lineTo(px + 18, py + 15); x.fill();
  // rivets
  x.fillStyle = "#9a98b0";
  for (const [rx, ry] of [[3, 3], [TS - 5, 3], [3, TS - 5], [TS - 5, TS - 5]]) x.fillRect(px + rx, py + ry, 2, 2);
  x.fillStyle = OL;
  if (top) x.fillRect(px, py, TS, 2);
  if (bottom) x.fillRect(px, py + TS - 2, TS, 2);
  if (left) x.fillRect(px, py, 2, TS);
  if (right) x.fillRect(px + TS - 2, py, 2, TS);
}

// ---------- back walls ----------
function backWall(x, kind, px, py, cx, cy) {
  if (kind === "wafer" || kind === "wallpaper") return sweetWall(x, kind, px, py, cx, cy);
  if (kind === "sunken" || kind === "deep") return seaWall(x, kind, px, py, cx, cy);
  if (kind === "crystal" || kind === "temple") return volcanoWall(x, kind, px, py, cx, cy);
  if (kind === "rings") {
    x.fillStyle = "#4a2c16"; x.fillRect(px, py, TS, TS);
    x.fillStyle = "#3e2412";
    for (let i = 0; i < 3; i++) x.fillRect(px + 3 + i * 11 + Math.floor(hash(cx, i) * 4), py, 2, TS);
    x.fillStyle = "#56341c"; x.fillRect(px + 8 + Math.floor(hash(cx, 7) * 10), py + Math.floor(hash(cx, cy) * 24), 1, 8);
  } else if (kind === "rock") {
    x.fillStyle = "#231d38"; x.fillRect(px, py, TS, TS);
    x.fillStyle = "#2c2546";
    for (let i = 0; i < 3; i++) { x.beginPath(); x.ellipse(px + hash(cx, cy, i) * TS, py + hash(cx, cy, i + 3) * TS, 6 + hash(cy, cx, i) * 6, 4 + hash(cx, i, cy) * 4, 0, 0, Math.PI * 2); x.fill(); }
    x.fillStyle = "#1a152a"; x.fillRect(px + Math.floor(hash(cx, cy, 9) * 28), py + Math.floor(hash(cx, cy, 8) * 28), 3, 2);
  } else if (kind === "bricks" || kind === "darkbricks") {
    const [b, m, l] = kind === "bricks" ? ["#3c3252", "#2c243e", "#4a4064"] : ["#283034", "#1c2326", "#323c40"];
    x.fillStyle = m; x.fillRect(px, py, TS, TS);
    for (let i = 0; i < 4; i++) {
      const ly = py + i * 8, shift = (cy * 4 + i) % 2 ? 8 : 0;
      for (let j = -1; j < 2; j++) {
        const bx = px + j * 16 + shift, l0 = Math.max(px, bx), r0 = Math.min(px + TS, bx + 15);
        if (r0 <= l0) continue;
        x.fillStyle = b; x.fillRect(l0, ly, r0 - l0, 7);
        x.fillStyle = l; x.fillRect(l0, ly, r0 - l0, 1);
      }
    }
    if (kind === "darkbricks" && hash(cx, cy, 4) < 0.15) { x.fillStyle = "#2f4a2a"; x.fillRect(px + 4, py + 2, 6, 3); }
  } else if (kind === "ice") { // deep blue ice with frozen facets
    x.fillStyle = "#1c2c4e"; x.fillRect(px, py, TS, TS);
    x.fillStyle = "#24385e";
    x.beginPath(); x.moveTo(px + hash(cx, cy, 1) * 16, py); x.lineTo(px + TS, py + hash(cx, cy, 2) * 20); x.lineTo(px + 10 + hash(cx, cy, 3) * 16, py + TS); x.lineTo(px, py + 12 + hash(cx, cy, 4) * 16); x.closePath(); x.fill();
    x.fillStyle = "#30487a"; x.fillRect(px + Math.floor(hash(cx, cy, 5) * 26), py + Math.floor(hash(cx, cy, 6) * 26), 4, 1);
    if (hash(cx, cy, 7) < 0.12) { x.fillStyle = "#9fd8ff"; x.fillRect(px + 14, py + 10, 1, 1); }
  } else if (kind === "factory") { // the factory wall: big pale painted panels with seams and rivets, a coloured band low down
    x.fillStyle = "#c8d0da"; x.fillRect(px, py, TS, TS);
    x.fillStyle = "#b4bec8"; if (cx % 3 === 0) x.fillRect(px, py, 1, TS); if (cy % 3 === 0) x.fillRect(px, py, TS, 1);
    x.fillStyle = "#d8e0e8"; if (cx % 3 === 0) x.fillRect(px + 1, py, 1, TS);
    if (cx % 3 === 0 && cy % 3 === 0) { x.fillStyle = "#9aa6b4"; x.fillRect(px + 3, py + 3, 2, 2); }
    if (hash(cx, cy, 4) < 0.06) { x.fillStyle = "#bcc6d0"; x.fillRect(px + 8, py + 6 + Math.floor(hash(cx, cy, 5) * 18), 10, 1); }
  } else if (kind === "boards") { // the whitewashed planks inside a windmill, with a beam now and then
    x.fillStyle = "#d8c4a0"; x.fillRect(px, py, TS, TS);
    x.fillStyle = "#c4ae88"; for (let i = 0; i < 4; i++) x.fillRect(px + i * 8 + 7, py, 1, TS);
    x.fillStyle = "#e6d6b6"; x.fillRect(px + Math.floor(hash(cx, 3) * 4) * 8 + 1, py + Math.floor(hash(cx, cy, 4) * 20), 4, 1);
    if (cy % 6 === 0) { x.fillStyle = "#8a5c34"; x.fillRect(px, py + 10, TS, 8); x.fillStyle = "#a8784a"; x.fillRect(px, py + 10, TS, 2); x.fillStyle = "#6a4426"; x.fillRect(px, py + 17, TS, 1); }
  } else if (kind === "hull") { // the inside of an old ship: dark curved boards, a rib now and then, a nail or two
    x.fillStyle = "#3e2a1a"; x.fillRect(px, py, TS, TS);
    x.fillStyle = "#4a3220"; for (let i = 0; i < 4; i++) x.fillRect(px, py + i * 8, TS, 7);
    x.fillStyle = "#2e1e12"; for (let i = 0; i < 4; i++) x.fillRect(px + Math.floor(hash(cx, cy + i) * 30), py + i * 8, 1, 7);
    x.fillStyle = "#56402a"; x.fillRect(px, py, TS, 1);
    if (cx % 7 === 0) { x.fillStyle = "#5e4028"; x.fillRect(px + 10, py, 12, TS); x.fillStyle = "#7a5636"; x.fillRect(px + 10, py, 2, TS); x.fillStyle = "#2e1e12"; x.fillRect(px + 21, py, 1, TS); }
    if (hash(cx, cy, 6) < 0.1) { x.fillStyle = "#8a8ca0"; x.fillRect(px + 5, py + 4, 2, 2); }
  } else if (kind === "tapestry") {
    x.fillStyle = "#4e1e2a"; x.fillRect(px, py, TS, TS);
    x.fillStyle = "#5e2a36";
    x.beginPath(); x.moveTo(px + 16, py + 2); x.lineTo(px + 30, py + 16); x.lineTo(px + 16, py + 30); x.lineTo(px + 2, py + 16); x.closePath(); x.fill();
    x.fillStyle = "#8a5a3a"; x.fillRect(px + 15, py + 15, 2, 2);
  }
}

function wallDecor(x, room, th, at, hard, busy) {
  if (th.back === "sunken" || th.back === "deep") return seaWallDecor(x, room, th, at, hard, busy);
  if (th.back === "crystal" || th.back === "temple") return volcanoWallDecor(x, room, th, at, hard, busy);
  const air = (cx, cy) => at(cx, cy) === " " && !busy.has(`${cx},${cy}`);
  const used = new Set();
  const free = (cx, cy, w, h) => {
    for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) if (!air(cx + i, cy + j) || used.has(`${cx + i},${cy + j}`)) return false;
    return true;
  };
  const take = (cx, cy, w, h) => { for (let i = -1; i <= w; i++) for (let j = 0; j < h; j++) used.add(`${cx + i},${cy + j}`); };
  if (room.observatory) {
    const { x: cx, y: cy } = room.observatory;
    grandObservatory(x, cx * TS, cy * TS);
    take(cx, cy - 8, 17, 8);
  }
  const windows = []; // drawn after the loop: there is only one moon (or sun) in the sky, so only one window shows it
  for (let cy = 1; cy < room.h - 1; cy++) for (let cx = 1; cx < room.w - 1; cx++) {
    const h = hash(cx, cy, 77);
    if (room.theme === "observatory") {
      if (h > 0.985 && free(cx, cy, 2, 2)) {
        starChart(x, cx * TS, cy * TS); take(cx, cy, 2, 2); continue;
      }
      if (h > 0.8 && h < 0.88 && free(cx, cy, 2, 2) && hard(cx, cy + 2) && hard(cx + 1, cy + 2)) {
        telescope(x, cx * TS, (cy + 2) * TS - 7); take(cx, cy, 2, 2); continue;
      }
    }
    // windows with a view of the night sky
    if ((th.back === "bricks" || th.back === "tapestry") && h < 0.03 && free(cx, cy, 2, 3) && free(cx - 1, cy, 4, 3)) {
      windows.push([cx, cy]); take(cx, cy, 2, 3); continue;
    }
    // inside the windmill: round windows with the evening sky, big wooden cogs turning, sacks of flour
    if (th.back === "boards") {
      if (h < 0.035 && free(cx, cy, 2, 2) && free(cx - 1, cy - 1, 4, 4)) { windows.push([cx, cy]); take(cx, cy, 2, 2); continue; }
      if (!room.power && h > 0.96 && free(cx - 1, cy - 1, 6, 3)) { wallGearDrive(room, cx, cy, false); take(cx - 1, cy - 1, 6, 3); continue; }
      if (h > 0.86 && h < 0.92 && free(cx, cy, 1, 1) && hard(cx, cy + 1)) { sack(x, cx * TS + 16, (cy + 1) * TS - 7); take(cx, cy, 1, 1); continue; }
    }
    // inside the toy factory: big windows with the sky, steel cogs turning, pipes, lamps and shelves full of toys
    if (th.back === "factory") {
      if (h < 0.03 && free(cx, cy, 2, 2) && free(cx - 1, cy - 1, 4, 4)) { windows.push([cx, cy]); take(cx, cy, 2, 2); continue; }
      if (h > 0.96 && free(cx - 1, cy - 1, 6, 3)) { wallGearDrive(room, cx, cy, true); take(cx - 1, cy - 1, 6, 3); continue; }
      if (h > 0.9 && h < 0.93 && free(cx, cy, 4, 1) && !used.has(`${cx - 1},${cy}`)) { pipe(x, cx * TS, cy * TS + 12, 4 * TS, hash(cx, cy, 8) < 0.5); take(cx, cy, 4, 1); continue; }
      if (h > 0.6 && h < 0.625 && free(cx, cy, 2, 2) && !used.has(`${cx - 2},${cy}`)) { toyShelf(x, cx * TS, cy * TS + 20, cx, cy); take(cx, cy, 2, 2); continue; }
      if (h > 0.4 && h < 0.48 && hard(cx, cy - 1) && free(cx, cy, 1, 3) && !used.has(`${cx - 2},${cy}`)) { factoryLamp(x, cx * TS + 16, cy * TS); room.anim.push({ k: "glow", x: cx * TS + 16, y: cy * TS + 20, warm: true }); take(cx - 1, cy, 3, 2); }
      continue;
    }
    // inside the shipwreck: round portholes with the sea outside, and lanterns hanging from the beams
    if (th.back === "hull") {
      if (h < 0.04 && free(cx, cy, 2, 2) && free(cx - 1, cy - 1, 4, 4)) { windows.push([cx, cy]); take(cx, cy, 2, 2); continue; }
      if (h > 0.8 && free(cx, cy, 1, 3) && hard(cx, cy - 1) && !used.has(`${cx - 2},${cy}`)) { room.anim.push({ k: "lantern", x: cx * TS + 16, y: cy * TS + 10 }); take(cx - 1, cy, 3, 2); }
      continue;
    }
    // the sweet shop: round windows, shelves with jars of sweets, garlands of sweets and lanterns under the ceiling
    if (th.back === "wafer") {
      if (h < 0.035 && free(cx, cy, 2, 2) && free(cx - 1, cy - 1, 4, 4)) { windows.push([cx, cy]); take(cx, cy, 2, 2); continue; }
      if (h > 0.6 && h < 0.66 && free(cx, cy, 2, 2) && !used.has(`${cx - 2},${cy}`)) { candyShelf(x, cx * TS, cy * TS + 20, cx, cy); take(cx, cy, 2, 2); continue; }
      if (h > 0.9 && hard(cx, cy - 1) && hard(cx + 4, cy - 1) && free(cx, cy, 5, 1)) { sweetGarland(x, cx * TS + 4, (cx + 4) * TS + 28, cy * TS + 2); take(cx, cy, 5, 1); continue; }
      if (!room.dark && h > 0.4 && h < 0.44 && hard(cx, cy - 1) && free(cx, cy, 1, 3) && !used.has(`${cx - 2},${cy}`)) { room.anim.push({ k: "lantern", x: cx * TS + 16, y: cy * TS + 10 }); take(cx - 1, cy, 3, 2); }
      continue;
    }
    // the dollhouse: windows with curtains, shelves of toys, pictures, a clock and lamps hanging from the ceiling
    if (th.back === "wallpaper") {
      if (h < 0.03 && free(cx - 1, cy - 1, 4, 4)) { windows.push([cx, cy]); take(cx - 1, cy - 1, 4, 4); continue; }
      if (h > 0.6 && h < 0.635 && free(cx, cy, 2, 2) && !used.has(`${cx - 2},${cy}`)) { toyShelf(x, cx * TS, cy * TS + 20, cx, cy); take(cx, cy, 2, 2); continue; }
      if (h > 0.7 && h < 0.73 && free(cx - 1, cy - 1, 3, 3)) { pictureFrame(x, cx * TS + 2, cy * TS + 4, hash(cx, cy, 5)); take(cx, cy - 1, 1, 3); continue; }
      if (h > 0.985 && free(cx - 1, cy - 1, 3, 4)) { wallClock(x, cx * TS + 16, cy * TS + 6); take(cx, cy - 1, 1, 4); continue; }
      if (!room.dark && h > 0.4 && h < 0.43 && hard(cx, cy - 1) && free(cx, cy, 1, 2) && !used.has(`${cx - 2},${cy}`)) { factoryLamp(x, cx * TS + 16, cy * TS); room.anim.push({ k: "glow", x: cx * TS + 16, y: cy * TS + 20, warm: true }); take(cx - 1, cy, 3, 2); }
      continue;
    }
    // torches above the floor
    if (th.back !== "rock" && th.back !== "rings" && th.back !== "ice" && th.back !== "factory" && h > 0.78 && free(cx, cy, 1, 3) && hard(cx, cy + 3) && !used.has(`${cx - 2},${cy}`)) {
      torchBracket(x, cx * TS + 16, cy * TS + 14); room.anim.push({ k: "torch", x: cx * TS + 16, y: cy * TS + 6 }); take(cx - 1, cy, 3, 3); continue;
    }
    // lanterns inside the tree
    if (th.back === "rings" && h > 0.8 && free(cx, cy, 1, 3) && hard(cx, cy - 1)) {
      room.anim.push({ k: "lantern", x: cx * TS + 16, y: cy * TS }); take(cx, cy, 1, 2); continue;
    }
    // banners and chains hanging from the ceiling
    if (hard(cx, cy - 1) && free(cx, cy, 1, 3) && h < 0.25) {
      if (th.back === "tapestry" || th.back === "bricks") { banner(x, cx * TS, cy * TS, hash(cx, cy) < 0.5 ? "#b8323e" : "#3a5ab8"); take(cx, cy, 1, 2); }
      else if (th.back === "darkbricks") { chain(x, cx * TS + 16, cy * TS, 2 + Math.floor(hash(cx, cy) * 2)); take(cx, cy, 1, 3); }
    }
  }
  // the moon (or the sun) is in the window nearest the top middle of the room; the other windows show only sky
  let best = -1, bestD = Infinity;
  windows.forEach(([cx, cy], i) => { const d = Math.abs(cx - room.w / 2) + cy * 3; if (d < bestD) { bestD = d; best = i; } });
  // the waterline outside a ship: a few rows above its first row of deep water, or well below the room
  let wl = room.h + 6;
  for (let cy = 0; cy < room.h; cy++) if (room.grid[cy].includes(":")) { wl = cy - 3; break; }
  // the ground outside lies at the room's lowest open floor: a window shows the view from its own height above it
  let floor = room.h - 1;
  while (floor > 0 && !Array.from(room.grid[floor - 1]).some((c, cx) => !hard(cx, floor - 1))) floor--;
  const above = (cy) => Math.max(0, floor - (cy + 2));
  windows.forEach(([cx, cy], i) => {
    if (th.back === "hull") porthole(x, cx * TS, cy * TS, i === best, cy + 1 - wl);
    else if (th.back === "boards" || th.back === "wafer") roundWindow(x, cx * TS, cy * TS, i === best, above(cy), th.back === "wafer" ? "candy" : "fields");
    else if (th.back === "factory") factoryWindow(x, cx * TS, cy * TS, i === best, above(cy));
    else if (th.back === "wallpaper") dollWindow(x, cx * TS, cy * TS, i === best, above(cy));
    else windowArch(x, cx * TS, cy * TS, i === best);
  });
  room.windows = windows.map(([cx, cy], i) => ({ x: cx, y: cy, moon: i === best, d: cy + 1 - wl, up: above(cy) })); // for the tests: one moon (or sun) at most, the height of a porthole and of a window above the ground
}

// The instruments are painted on the back wall; the platforms and everything Timmy can collect stay in front.
function grandObservatory(x, px, base) {
  x.save(); x.translate(px, base);
  x.fillStyle = "#1c2943";
  x.beginPath(); x.arc(176, -170, 102, Math.PI, 0); x.lineTo(278, -56); x.lineTo(74, -56); x.closePath(); x.fill();
  x.strokeStyle = "#bb9a64"; x.lineWidth = 5; x.stroke();
  x.fillStyle = "#f4dfa5";
  for (const [sx, sy] of [[100, -190], [134, -226], [190, -239], [227, -204], [249, -156], [109, -135]]) x.fillRect(sx, sy, 3, 3);
  x.strokeStyle = "#9c7850"; x.lineWidth = 5; x.beginPath(); x.arc(176, -127, 66, 0, Math.PI * 2); x.stroke();
  x.strokeStyle = "#e3c88a"; x.lineWidth = 2; x.beginPath(); x.arc(176, -127, 57, 0, Math.PI * 2); x.stroke();
  // The telescope is mounted on a heavy pivot, aimed at the stars.
  x.strokeStyle = "#302b36"; x.lineWidth = 28; x.beginPath(); x.moveTo(132, -94); x.lineTo(238, -195); x.stroke();
  x.strokeStyle = "#b58b51"; x.lineWidth = 21; x.stroke();
  x.strokeStyle = "#f6d79a"; x.lineWidth = 3; x.beginPath(); x.moveTo(128, -100); x.lineTo(234, -201); x.stroke();
  x.fillStyle = "#353440"; x.beginPath(); x.arc(239, -195, 15, 0, Math.PI * 2); x.fill();
  x.fillStyle = "#8fc6d7"; x.beginPath(); x.arc(239, -195, 9, 0, Math.PI * 2); x.fill();
  x.strokeStyle = "#a58b62"; x.lineWidth = 8; x.beginPath(); x.moveTo(176, -127); x.lineTo(151, -23); x.moveTo(176, -127); x.lineTo(202, -23); x.stroke();
  x.fillStyle = "#e4c57c"; x.beginPath(); x.arc(176, -127, 10, 0, Math.PI * 2); x.fill();
  // A listening dish and banks of instruments on either side of the great telescope.
  x.strokeStyle = "#c3ae83"; x.lineWidth = 5; x.beginPath(); x.moveTo(41, -105); x.quadraticCurveTo(52, -47, 105, -80); x.stroke();
  x.beginPath(); x.moveTo(72, -79); x.lineTo(70, -28); x.moveTo(70, -60); x.lineTo(97, -106); x.stroke();
  x.fillStyle = "#f4d493"; x.beginPath(); x.arc(98, -108, 5, 0, Math.PI * 2); x.fill();
  for (const sx of [0, 286, 366, 446]) {
    x.fillStyle = "#363645"; x.fillRect(sx, -61, 68, 42);
    x.fillStyle = "#8d775c"; x.fillRect(sx + 3, -58, 62, 35);
    x.fillStyle = "#25394a"; x.fillRect(sx + 8, -54, 51, 22);
    x.strokeStyle = "#83cbc5"; x.lineWidth = 2; x.beginPath();
    x.moveTo(sx + 12, -43); x.lineTo(sx + 22, -43); x.lineTo(sx + 27, -50); x.lineTo(sx + 34, -37); x.lineTo(sx + 41, -46); x.lineTo(sx + 55, -46); x.stroke();
    x.fillStyle = "#f3ca6d"; for (let i = 0; i < 5; i++) x.fillRect(sx + 10 + i * 10, -29, 4, 3);
  }
  x.restore();
}

function starChart(x, px, py) {
  x.fillStyle = OL; x.fillRect(px + 2, py + 4, 56, 42);
  x.fillStyle = "#b58e50"; x.fillRect(px + 4, py + 6, 52, 38);
  x.fillStyle = "#293655"; x.fillRect(px + 7, py + 9, 46, 32);
  const stars = [[12, 31], [20, 17], [30, 25], [39, 13], [47, 21]];
  x.strokeStyle = "#8999b4"; x.lineWidth = 1; x.beginPath();
  stars.forEach(([a, b], i) => i ? x.lineTo(px + a, py + b) : x.moveTo(px + a, py + b)); x.stroke();
  x.fillStyle = "#ffe4a0"; for (const [a, b] of stars) x.fillRect(px + a - 1, py + b - 1, 3, 3);
}

function telescope(x, px, gy) {
  x.strokeStyle = OL; x.lineWidth = 4; x.beginPath();
  x.moveTo(px + 31, gy - 19); x.lineTo(px + 20, gy); x.moveTo(px + 31, gy - 19); x.lineTo(px + 43, gy); x.stroke();
  x.strokeStyle = "#c69a55"; x.lineWidth = 7; x.beginPath(); x.moveTo(px + 18, gy - 17); x.lineTo(px + 46, gy - 39); x.stroke();
  x.strokeStyle = "#f4d18c"; x.lineWidth = 2; x.stroke();
  x.fillStyle = OL; x.fillRect(px + 43, gy - 43, 7, 9); x.fillStyle = "#aecdf0"; x.fillRect(px + 46, gy - 42, 3, 7);
}

// a big window in the toy factory: a steel frame with little panes, a blue day sky with a cloud, the sun in only one
function factoryWindow(x, px, py, sun, up = 4) {
  const w = 2 * TS - 8, h = 2 * TS - 10, wx = px + 4, wy = py + 4;
  x.fillStyle = OL; x.fillRect(wx - 3, wy - 3, w + 6, h + 6);
  x.fillStyle = "#6a7184"; x.fillRect(wx - 2, wy - 2, w + 4, h + 4);
  x.save(); x.beginPath(); x.rect(wx, wy, w, h); x.clip();
  windowView(x, wx, wy, w, h, up, hash(px, py), sun, "town");
  x.restore();
  x.fillStyle = "#6a7184"; for (let i = 1; i < 3; i++) x.fillRect(wx + Math.round(i * w / 3) - 1, wy, 2, h); x.fillRect(wx, wy + Math.round(h / 2) - 1, w, 2);
  x.fillStyle = "rgba(255,255,255,.5)"; x.fillRect(wx + 3, wy + 3, 5, 1); x.fillRect(wx + 3, wy + 3, 1, 5);
  x.fillStyle = "#8a92a8"; x.fillRect(wx - 3, wy + h + 3, w + 6, 3); // the sill
}
// What a window shows from `up` tiles above the ground outside. Low down the ground fills the bottom of the glass, close by,
// with grass, flowers and a fence; higher up the horizon sinks with hills and houses far away; high up there is only sky,
// clouds and the treetops below. `kind` chooses the land: a garden, a town, candy hills or fields. Each window has its own
// little extra from `seed` (a tree, a house, a balloon, a bird), and the sun is in only one of them.
const VIEW_LANDS = {
  garden: { sky: ["#6ab4f4", "#d8f0ff"], far: "#9ac8a8", near: "#7ac85a", ground: "#5aa84a", dark: "#3a8a3a", extra: ["#ff6a8a", "#ffd24a", "#ffffff"] },
  town:   { sky: ["#5aa8e8", "#d4ecfa"], far: "#a8b8c8", near: "#8ab878", ground: "#7a8a6a", dark: "#5a6a50", extra: ["#d8603a", "#ffd24a", "#ffffff"] },
  candy:  { sky: ["#7a90e0", "#ffc8dc"], far: "#e8b0e0", near: "#a8e8c0", ground: "#ff9cc8", dark: "#e070a8", extra: ["#ffd84a", "#5ad0ff", "#ffffff"] },
  fields: { sky: ["#6aa8e0", "#e0f0f8"], far: "#a8c0a0", near: "#a8c860", ground: "#8ab050", dark: "#6a9040", extra: ["#e83a4a", "#ffd24a", "#ffffff"] }
};
function windowView(x, wx, wy, w, h, up, seed, sun, kind) {
  const L = VIEW_LANDS[kind] || VIEW_LANDS.garden, hz = wy + h * Math.min(1.25, 0.32 + up * 0.04); // the horizon sinks as you go up
  const sky = x.createLinearGradient(0, wy - h * 0.3, 0, hz); sky.addColorStop(0, L.sky[0]); sky.addColorStop(1, L.sky[1]);
  x.fillStyle = sky; x.fillRect(wx, wy, w, h);
  if (sun) { x.fillStyle = "rgba(255,244,190,.55)"; x.beginPath(); x.arc(wx + w - 12, wy + 11, 9, 0, Math.PI * 2); x.fill(); x.fillStyle = "#fff4c0"; x.beginPath(); x.arc(wx + w - 12, wy + 11, 5, 0, Math.PI * 2); x.fill(); }
  // clouds: higher up there are more, and very high some float below you
  const o = Math.floor(seed * 24) - 6, puff = (cx, cy, s) => { x.fillStyle = kind === "candy" ? "#fff0f6" : "#ffffff"; for (const [dx, dy, r] of [[-6, 1, 5], [0, -2, 7], [7, 1, 5]]) { x.beginPath(); x.arc(cx + dx * s, cy + dy * s, r * s, 0, Math.PI * 2); x.fill(); } };
  puff(wx + 14 + o, wy + 10 + (seed * 8) % 6, 0.8);
  if (up > 5) puff(wx + w - 16 - o / 2, wy + h * 0.45, 0.9);
  if (up > 14) puff(wx + 10 + o, Math.min(hz, wy + h) - 6, 1.1);
  if (seed > 0.55 && up > 2) { x.strokeStyle = OL; x.lineWidth = 1; const bx = wx + 10 + seed * (w - 20), by = wy + 8 + seed * 10; x.beginPath(); x.moveTo(bx - 3, by - 2); x.lineTo(bx, by); x.lineTo(bx + 3, by - 2); x.stroke(); } // a bird
  if (hz >= wy + h) return; // so high that only the sky shows
  // far hills on the horizon, and on them little houses or lollipops
  x.fillStyle = L.far; x.beginPath(); x.moveTo(wx, hz);
  for (let i = 0; i <= w; i += 4) x.lineTo(wx + i, hz - 3 - Math.abs(Math.sin((i + seed * 50) / 11)) * 4);
  x.lineTo(wx + w, wy + h); x.lineTo(wx, wy + h); x.fill();
  if (up >= 3) for (let i = 0; i < 3; i++) {
    const hx = wx + 6 + ((seed * 37 + i * 17) % (w - 12)), hy = hz - 2;
    if (kind === "candy") { x.fillStyle = "#ffffff"; x.fillRect(hx, hy - 6, 1, 6); x.fillStyle = L.extra[i % 3]; x.beginPath(); x.arc(hx + 0.5, hy - 7, 2, 0, Math.PI * 2); x.fill(); }
    else if (kind === "town") { x.fillStyle = "#c8b8a8"; x.fillRect(hx - 2, hy - 5, 4, 5); x.fillStyle = "#a84a3a"; x.fillRect(hx - 3, hy - 6, 6, 2); }
    else { x.fillStyle = "#4a8a4a"; x.beginPath(); x.arc(hx, hy - 3, 2.5, 0, Math.PI * 2); x.fill(); }
  }
  // nearer ground: from high up a band far below; low down close, with grass, flowers and a fence
  const gy = hz + Math.max(3, 10 - up);
  if (gy < wy + h) {
    x.fillStyle = L.near; x.fillRect(wx, gy, w, wy + h - gy);
    if (kind === "fields") { x.fillStyle = L.dark; for (let i = 0; i < w; i += 6) x.fillRect(wx + i, gy + 2, 3, wy + h - gy); }
  }
  if (up < 3) { // close by: a fence, tall grass and flowers right outside
    const fy = gy + 2;
    x.fillStyle = kind === "candy" ? "#ffffff" : "#f0e8d8";
    for (let i = 2; i < w; i += 7) x.fillRect(wx + i, fy - 6, 2, 8);
    x.fillRect(wx, fy - 4, w, 1);
    x.fillStyle = L.ground; x.fillRect(wx, fy + 2, w, wy + h - fy);
    x.fillStyle = L.dark; for (let i = 0; i < w; i += 3) x.fillRect(wx + i, fy + 1 - (i % 2), 1, 3);
    for (let i = 0; i < 4; i++) { x.fillStyle = L.extra[i % 3]; x.fillRect(wx + 4 + ((seed * 29 + i * 11) % (w - 8)), fy + 3 + (i % 2) * 2, 2, 2); }
  } else if (up < 7 && seed < 0.5) { // a tree a little way off
    const tx = wx + 8 + seed * (w - 16);
    x.fillStyle = "#7a5030"; x.fillRect(tx - 1, gy - 6, 2, 7);
    x.fillStyle = kind === "candy" ? "#ff9cc8" : "#4aa84a"; x.beginPath(); x.arc(tx, gy - 8, 5, 0, Math.PI * 2); x.fill();
  } else if (up >= 7 && up < 22 && seed > 0.4) { // treetops far below the window
    x.fillStyle = kind === "candy" ? "#f0a8d0" : "#3a8a3a";
    for (let i = 0; i < 3; i++) { x.beginPath(); x.arc(wx + 6 + i * 9 + seed * 10, wy + h + 1, 5, Math.PI, 0); x.fill(); }
  }
  if (kind === "garden" && seed > 0.75 && up > 1) { const bx = wx + w * 0.3, by = wy + h * 0.3; x.fillStyle = "#ff5a7a"; x.beginPath(); x.arc(bx, by, 3, 0, Math.PI * 2); x.fill(); x.fillStyle = OL; x.fillRect(Math.round(bx), Math.round(by) + 3, 1, 5); } // a balloon drifting by
}
// a pipe along the factory wall, with flanges and now and then a red valve wheel
function pipe(x, px, py, len, valve) {
  x.fillStyle = OL; x.fillRect(px, py - 1, len, 10);
  x.fillStyle = "#8a9cb0"; x.fillRect(px, py, len, 8);
  x.fillStyle = "#b8c8d8"; x.fillRect(px, py + 1, len, 2);
  x.fillStyle = "#5c6c80"; x.fillRect(px, py + 6, len, 2);
  for (let i = 8; i < len; i += 40) { x.fillStyle = OL; x.fillRect(px + i - 1, py - 3, 6, 14); x.fillStyle = "#9aaabd"; x.fillRect(px + i, py - 2, 4, 12); }
  if (valve) {
    const vx = px + Math.floor(len / 2), vy = py - 6;
    x.fillStyle = OL; x.fillRect(vx - 1, vy, 3, 6);
    x.strokeStyle = OL; x.lineWidth = 4; x.beginPath(); x.arc(vx, vy, 6, 0, Math.PI * 2); x.stroke();
    x.strokeStyle = "#e0463c"; x.lineWidth = 2; x.beginPath(); x.arc(vx, vy, 6, 0, Math.PI * 2); x.stroke();
    x.fillStyle = "#e0463c"; x.fillRect(vx - 6, vy - 1, 12, 2); x.fillRect(vx - 1, vy - 6, 2, 12);
  }
}
// a shelf on the factory wall with finished toys on it: a teddy bear, building blocks, a ball, a little toy car
function toyShelf(x, px, gy, cx, cy) {
  x.fillStyle = OL; x.fillRect(px + 2, gy, 2 * TS - 4, 5); x.fillRect(px + 8, gy + 4, 3, 7); x.fillRect(px + 2 * TS - 11, gy + 4, 3, 7);
  x.fillStyle = "#b07a40"; x.fillRect(px + 3, gy + 1, 2 * TS - 6, 3);
  x.fillStyle = "#e4b474"; x.fillRect(px + 3, gy + 1, 2 * TS - 6, 1);
  const pick = Math.floor(hash(cx, cy, 21) * 4);
  const toys = [[teddy, blocks], [ball, toyCar], [blocks, ball], [toyCar, teddy]][pick];
  toys[0](x, px + 16, gy); toys[1](x, px + 44, gy);
}
function teddy(x, mx, gy) {
  const c = "#b0743c", l = "#d8a068";
  for (const [ex, ey, r] of [[-5, -19, 3], [5, -19, 3]]) { x.fillStyle = OL; x.beginPath(); x.arc(mx + ex, gy + ey, r + 1, 0, Math.PI * 2); x.fill(); x.fillStyle = c; x.beginPath(); x.arc(mx + ex, gy + ey, r, 0, Math.PI * 2); x.fill(); }
  x.fillStyle = OL; x.beginPath(); x.ellipse(mx, gy - 6, 8, 7, 0, 0, Math.PI * 2); x.fill(); x.beginPath(); x.arc(mx, gy - 15, 7, 0, Math.PI * 2); x.fill();
  x.fillStyle = c; x.beginPath(); x.ellipse(mx, gy - 6, 7, 6, 0, 0, Math.PI * 2); x.fill(); x.beginPath(); x.arc(mx, gy - 15, 6, 0, Math.PI * 2); x.fill();
  x.fillStyle = l; x.beginPath(); x.ellipse(mx, gy - 5, 4, 3, 0, 0, Math.PI * 2); x.fill(); x.beginPath(); x.ellipse(mx, gy - 13, 3, 2, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = OL; x.fillRect(mx - 3, gy - 17, 2, 2); x.fillRect(mx + 2, gy - 17, 2, 2); x.fillRect(mx - 1, gy - 14, 2, 1);
  x.fillStyle = "#e0463c"; x.fillRect(mx - 4, gy - 10, 8, 2); // a red bow
}
function blocks(x, mx, gy) {
  const b = (bx, by, col, s) => { x.fillStyle = OL; x.fillRect(bx - 1, by - 1, s + 2, s + 2); x.fillStyle = col; x.fillRect(bx, by, s, s); x.fillStyle = "rgba(255,255,255,.45)"; x.fillRect(bx, by, s, 1); x.fillStyle = "#fff"; x.fillRect(bx + 3, by + 3, s - 6, s - 6); x.fillStyle = col; x.fillRect(bx + 4, by + 4, s - 8, s - 8); };
  b(mx - 11, gy - 10, "#3a8ad8", 10); b(mx + 1, gy - 10, "#e0463c", 10); b(mx - 5, gy - 21, "#ffd23a", 10);
}
function ball(x, mx, gy) {
  x.fillStyle = OL; x.beginPath(); x.arc(mx, gy - 8, 8, 0, Math.PI * 2); x.fill();
  x.fillStyle = "#e0463c"; x.beginPath(); x.arc(mx, gy - 8, 7, 0, Math.PI * 2); x.fill();
  x.fillStyle = "#ffffff"; x.fillRect(mx - 7, gy - 9, 14, 3);
  x.fillStyle = "#3a8ad8"; x.beginPath(); x.arc(mx, gy - 8, 2, 0, Math.PI * 2); x.fill();
  x.fillStyle = "rgba(255,255,255,.7)"; x.fillRect(mx - 4, gy - 13, 2, 2);
}
function toyCar(x, mx, gy) {
  x.fillStyle = OL; x.fillRect(mx - 11, gy - 11, 22, 8); x.fillRect(mx - 6, gy - 16, 12, 6);
  x.fillStyle = "#3aa85a"; x.fillRect(mx - 10, gy - 10, 20, 6); x.fillRect(mx - 5, gy - 15, 10, 5);
  x.fillStyle = "#bfe4fa"; x.fillRect(mx - 3, gy - 14, 6, 3);
  for (const wx of [mx - 6, mx + 6]) { x.fillStyle = OL; x.beginPath(); x.arc(wx, gy - 3, 3.5, 0, Math.PI * 2); x.fill(); x.fillStyle = "#8a92a8"; x.fillRect(wx - 1, gy - 4, 2, 2); }
}
// a factory lamp hanging from the ceiling on its cord: a steel shade with a warm bulb
function factoryLamp(x, mx, py) {
  x.fillStyle = OL; x.fillRect(mx - 1, py, 2, 12);
  x.fillStyle = OL; x.beginPath(); x.moveTo(mx - 11, py + 22); x.lineTo(mx - 5, py + 11); x.lineTo(mx + 5, py + 11); x.lineTo(mx + 11, py + 22); x.closePath(); x.fill();
  x.fillStyle = "#3a8a6a"; x.beginPath(); x.moveTo(mx - 9, py + 21); x.lineTo(mx - 4, py + 12); x.lineTo(mx + 4, py + 12); x.lineTo(mx + 9, py + 21); x.closePath(); x.fill();
  x.fillStyle = "#5ab08a"; x.fillRect(mx - 3, py + 13, 2, 6);
  x.fillStyle = "#fff4c0"; x.beginPath(); x.arc(mx, py + 22, 4, 0, Math.PI); x.fill();
}

// a round window in the windmill: the evening sky with a cloud, and the sun in only one of them
function roundWindow(x, px, py, sun, up = 4, kind = "fields") {
  const mx = px + TS, my = py + TS, r = 22;
  x.fillStyle = OL; x.beginPath(); x.arc(mx, my, r + 3, 0, Math.PI * 2); x.fill();
  x.fillStyle = "#8a5c34"; x.beginPath(); x.arc(mx, my, r + 1, 0, Math.PI * 2); x.fill();
  x.save(); x.beginPath(); x.arc(mx, my, r - 4, 0, Math.PI * 2); x.clip();
  windowView(x, mx - r, my - r, r * 2, r * 2, up, hash(px, py), sun, kind);
  x.restore();
  x.fillStyle = OL; x.fillRect(mx - 1, my - r + 3, 2, 2 * r - 6); x.fillRect(mx - r + 3, my - 1, 2 * r - 6, 2);
}

// a porthole in the shipwreck: brass ring and rivets, and outside what you would see from that height.
// `d` is how many tiles the porthole lies below the waterline (negative: above it). High up the horizon
// sits low and there is a lot of sky; near the waterline the waves slosh against the glass; below it you
// look into the sea. Each one also shows something of its own (a sailboat, a gull, an island, a fish,
// seaweed), and the sun is in only one of them.
function porthole(x, px, py, sun, d = -6) {
  const mx = px + TS, my = py + TS, r = 20, hh = hash(px, py), h2 = hash(py, px, 3);
  x.fillStyle = OL; x.beginPath(); x.arc(mx, my, r + 4, 0, Math.PI * 2); x.fill();
  x.fillStyle = "#c8a040"; x.beginPath(); x.arc(mx, my, r + 2, 0, Math.PI * 2); x.fill();
  x.fillStyle = "#ffe08a"; x.beginPath(); x.arc(mx - 2, my - 2, r + 1, Math.PI * 1.1, Math.PI * 1.6); x.lineTo(mx, my); x.fill();
  x.save(); x.beginPath(); x.arc(mx, my, r - 3, 0, Math.PI * 2); x.clip();
  // where the surface of the sea is in this porthole
  const hy = Math.round(my + (d >= 0 ? -d * 22 : Math.min(15, -d * 2.5)));
  if (hy <= my - r) {
    // under water: deeper is darker, with rays of light, bubbles, and a fish or seaweed
    const deep = Math.min(1, d / 4);
    const gr = x.createLinearGradient(0, my - r, 0, my + r);
    gr.addColorStop(0, deep > 0.6 ? "#2a7ab0" : "#3a9ad0"); gr.addColorStop(1, deep > 0.6 ? "#123e6a" : "#1c5a8e");
    x.fillStyle = gr; x.fillRect(mx - r, my - r, r * 2, r * 2);
    x.fillStyle = "rgba(190,240,255,.16)";
    for (const o of [-10, 2, 12]) { x.beginPath(); x.moveTo(mx + o + hh * 6, my - r); x.lineTo(mx + o + hh * 6 + 4, my - r); x.lineTo(mx + o + hh * 6 - 4, my + r); x.lineTo(mx + o + hh * 6 - 9, my + r); x.fill(); }
    x.fillStyle = "#3e9a5a";
    if (h2 < 0.5) { for (const [sx, hgt] of [[-9, 16], [-5, 11], [8, 14]]) for (let k = 0; k < hgt; k += 2) x.fillRect(mx + sx + (k % 4 ? 1 : 0), my + r - 3 - k, 2, 2); }
    else { const fx = mx - 6 + Math.round(hh * 10), fy = my + 2 - Math.round(h2 * 8); x.fillStyle = "#ff9a3a"; x.fillRect(fx, fy, 7, 4); x.fillRect(fx + 7, fy - 1, 3, 6); x.fillStyle = OL; x.fillRect(fx + 1, fy + 1, 1, 1); }
    x.fillStyle = "rgba(220,250,255,.7)";
    for (const [bx, by] of [[4, 6], [6, 0], [3, -6]]) x.fillRect(mx + bx + Math.round(hh * 4), my + by, 2, 2);
  } else {
    // sky, and the sea below the horizon
    x.fillStyle = "#7fd0ff"; x.fillRect(mx - r, my - r, r * 2, r * 2);
    x.fillStyle = "#a8e0ff"; x.fillRect(mx - r, hy - 6, r * 2, 6);
    if (sun && hy > my - 8) { x.fillStyle = "rgba(255,246,200,.6)"; x.beginPath(); x.arc(mx + 6, Math.min(my - 7, hy - 9), 8, 0, Math.PI * 2); x.fill(); x.fillStyle = "#fff2a8"; x.beginPath(); x.arc(mx + 6, Math.min(my - 7, hy - 9), 5, 0, Math.PI * 2); x.fill(); }
    else if (hy > my - 6) { x.fillStyle = "#ffffff"; const o = hh * 12 - 6, cy2 = Math.min(my - 7, hy - 10); x.beginPath(); x.arc(mx - 4 + o, cy2 + 1, 4, 0, Math.PI * 2); x.arc(mx + 2 + o, cy2, 5, 0, Math.PI * 2); x.fill(); }
    // something of its own on the horizon, when the porthole is high enough to see it
    if (d < -2 && hy > my - 4) {
      const ox = mx - 12 + Math.round(h2 * 16);
      if (hh < 0.33) { x.fillStyle = "#ffffff"; x.beginPath(); x.moveTo(ox, hy - 1); x.lineTo(ox + 4, hy - 9); x.lineTo(ox + 4, hy - 1); x.fill(); x.fillStyle = "#b8323e"; x.fillRect(ox - 1, hy - 1, 7, 2); }
      else if (hh < 0.66) { x.fillStyle = "#6fb070"; x.beginPath(); x.ellipse(ox + 3, hy, 7, 3, 0, Math.PI, 0); x.fill(); x.fillStyle = "#4a8a50"; x.fillRect(ox + 2, hy - 5, 1, 3); }
      else { x.fillStyle = "#ffffff"; const gy = hy - 12 - Math.round(h2 * 4); x.fillRect(ox, gy, 3, 1); x.fillRect(ox + 3, gy + 1, 1, 1); x.fillRect(ox + 4, gy, 3, 1); }
    }
    const sea = Math.max(-r, hy);
    if (d <= -2.5) { x.fillStyle = "#2e86c8"; x.fillRect(mx - r, sea, r * 2, my + r - sea); }
    if (d > -2.5) {
      // the waterline is close: waves splash up against the glass, and below them you see into the sea
      const wave = (i) => hy + Math.sin((i + hh * 20) / 3.2) * 2.5;
      const gr = x.createLinearGradient(0, hy, 0, my + r);
      gr.addColorStop(0, "#3a9ad0"); gr.addColorStop(1, "#1c5a8e");
      x.fillStyle = gr; x.beginPath(); x.moveTo(mx - r, my + r);
      for (let i = -r; i <= r; i += 2) x.lineTo(mx + i, wave(i));
      x.lineTo(mx + r, my + r); x.fill();
      x.fillStyle = "#e8f8ff"; for (let i = -r; i <= r; i += 2) if (Math.sin((i + hh * 20) / 3.2) < -0.6) x.fillRect(mx + i, Math.round(wave(i)) - 1, 2, 1);
      x.fillStyle = "rgba(220,250,255,.6)"; x.fillRect(mx - 6 + Math.round(hh * 8), hy + 9, 2, 2); x.fillRect(mx - 3 + Math.round(hh * 8), hy + 14, 2, 2);
    } else {
      x.fillStyle = "#8ad0f4"; x.fillRect(mx - 12, hy + 4, 8, 1); x.fillRect(mx + 3, hy + 8, 9, 1);
    }
  }
  x.fillStyle = "rgba(255,255,255,.35)"; x.fillRect(mx - 10, my - 12, 3, 8);
  x.restore();
  x.fillStyle = OL; for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; x.fillRect(Math.round(mx + Math.cos(a) * (r - 0.5)) - 1, Math.round(my + Math.sin(a) * (r - 0.5)) - 1, 2, 2); }
}

// a sack of flour leaning against the wall
function sack(x, sx, gy) {
  x.beginPath(); x.moveTo(sx - 9, gy); x.quadraticCurveTo(sx - 12, gy - 14, sx - 4, gy - 18); x.lineTo(sx + 4, gy - 18); x.quadraticCurveTo(sx + 12, gy - 14, sx + 9, gy); x.closePath();
  outlined(x, "#efe2c4", 1.5);
  x.fillStyle = "#c8b48a"; x.fillRect(sx - 5, gy - 18, 10, 2);
  x.fillStyle = "#d4c49e"; x.fillRect(sx + 2, gy - 12, 4, 10);
  x.fillStyle = "#b8865e"; x.fillRect(sx - 3, gy - 11, 6, 1); x.fillRect(sx - 1, gy - 13, 2, 5);
}

function windowArch(x, px, py, moon) {
  const w = 2 * TS, h = 3 * TS - 12;
  x.fillStyle = OL; rr(x, px + 4, py + 6, w - 8, h, 26); x.fill();
  x.fillStyle = "#7a7090"; rr(x, px + 6, py + 8, w - 12, h - 4, 24); x.fill();
  const gr = x.createLinearGradient(0, py, 0, py + h);
  gr.addColorStop(0, "#14193a"); gr.addColorStop(1, "#3a3a78");
  x.fillStyle = gr; rr(x, px + 12, py + 14, w - 24, h - 14, 18); x.fill();
  x.fillStyle = "#fff";
  for (let i = 0; i < 6; i++) x.fillRect(px + 14 + hash(px, i) * (w - 30), py + 18 + hash(i, py) * (h - 30), 1, 1);
  if (moon) {
    x.fillStyle = "#fff6c8"; x.beginPath(); x.arc(px + w - 24, py + 30, 5, 0, Math.PI * 2); x.fill();
    x.fillStyle = "#1e2348"; x.beginPath(); x.arc(px + w - 22, py + 28, 4, 0, Math.PI * 2); x.fill();
  }
  x.fillStyle = OL; x.fillRect(px + w / 2 - 1, py + 14, 2, h - 14); x.fillRect(px + 12, py + h / 2 + 6, w - 24, 2);
  x.fillStyle = "#9a90b0"; x.fillRect(px + 4, py + h + 2, w - 8, 4);
}

function torchBracket(x, mx, my) {
  x.fillStyle = OL; x.fillRect(mx - 3, my - 2, 6, 14); x.fillRect(mx - 6, my + 8, 12, 4);
  x.fillStyle = "#6a5030"; x.fillRect(mx - 2, my - 1, 4, 12);
  x.fillStyle = "#8a8ca0"; x.fillRect(mx - 5, my + 9, 10, 2);
}

function banner(x, px, py, col) {
  const mx = px + 16;
  x.fillStyle = OL; x.fillRect(px + 2, py, TS - 4, 4);
  x.beginPath(); x.moveTo(mx - 11, py + 2); x.lineTo(mx + 11, py + 2); x.lineTo(mx + 11, py + 54); x.lineTo(mx, py + 46); x.lineTo(mx - 11, py + 54); x.closePath();
  outlined(x, col);
  x.fillStyle = "#ffd23f"; x.fillRect(mx - 9, py + 6, 18, 2);
  x.beginPath(); x.moveTo(mx, py + 16); x.lineTo(mx + 6, py + 24); x.lineTo(mx, py + 32); x.lineTo(mx - 6, py + 24); x.closePath(); x.fill();
  x.fillStyle = "#c89a3a"; x.fillRect(px + 3, py, TS - 6, 2);
}

function chain(x, mx, py, n) {
  for (let i = 0; i < n * 4; i++) {
    const cy = py + i * 8;
    x.strokeStyle = OL; x.lineWidth = 3; x.beginPath(); x.ellipse(mx, cy + 4, i % 2 ? 2 : 3, 4, 0, 0, Math.PI * 2); x.stroke();
    x.strokeStyle = "#8a8ca0"; x.lineWidth = 1.5; x.stroke();
  }
}

// ---------- scenery behind the path (room.scene, room.landmarks) ----------
// Big things standing behind the play area, drawn into the room cache before everything else and softened towards
// the sky (haze()), so they never look like ground you could stand on: tall trees in the misty forest, broken
// columns, arches and walls in the ruins, and the landmarks a room lists by cell (observatory domes, radio dishes,
// a great telescope, weeping willows).
const hexRGB = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
function haze(c, k, to) { const a = hexRGB(c), b = hexRGB(to); return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(",")})`; }
const MIST_TO = "#dccbbd", NIGHT_TO = "#2c2e60";

function scenery(x, room, at, hard) {
  const s = room.scene;
  const nearDoor = (cx, cy, r) => room.doors.some((d) => Math.abs(d.x - cx) <= r && Math.abs(d.y - cy) <= 3) ||
    room.exits.some((e) => Math.abs(e.x - cx) <= r && Math.abs(e.y - cy) <= 3);
  // the surfaces in a column with open ground on both sides and at least `need` rows of air (not water) above them
  const spots = (cx, need) => {
    const out = [];
    for (let cy = 1; cy < room.h; cy++) {
      if (!hard(cx, cy) || hard(cx, cy - 1) || at(cx, cy - 1) === ":" || !hard(cx - 1, cy) || !hard(cx + 1, cy) || hard(cx - 1, cy - 1) || hard(cx + 1, cy - 1)) continue;
      let up = 0;
      while (up < 14 && !hard(cx, cy - 1 - up)) up++;
      if (up >= need && !nearDoor(cx, cy, 2)) out.push([cy, up]);
    }
    return out;
  };
  if (s === "forest") for (const far of [true, false]) { // a far row of pale trees, then a nearer row
    let last = -9;
    for (let cx = 1; cx < room.w - 1; cx++) {
      const h = hash(cx, far ? 11 : 12, 404);
      if (h > (far ? 0.6 : 0.4) || cx - last < (far ? 2 : 4)) continue;
      for (const [cy, up] of spots(cx, far ? 4 : 5)) { bgTree(x, cx * TS + 16, cy * TS - (far ? 13 : 10), Math.min(up * TS - 30, (far ? 130 : 170) + h * 70), h, far); last = cx; }
    }
  }
  if (s === "ruins") {
    let last = -20;
    for (let cx = 2; cx < room.w - 2; cx++) {
      if (hash(cx, 21, 505) > 0.35 || cx - last < 6) continue;
      for (const [cy, up] of spots(cx, 4)) { ruinPiece(x, cx * TS + 16, cy * TS - 12, up * TS, hash(cx, cy, 9)); last = cx; }
    }
  }
  if (s === "candy") for (const far of [true, false]) { // giant lollipops and candy canes in two rows
    let last = -9;
    for (let cx = 1; cx < room.w - 1; cx++) {
      const h = hash(cx, far ? 31 : 32, 606);
      if (h > (far ? 0.5 : 0.35) || cx - last < (far ? 3 : 5)) continue;
      for (const [cy, up] of spots(cx, far ? 4 : 5)) { (h < (far ? 0.3 : 0.2) ? bigLolly : bigCane)(x, cx * TS + 16, cy * TS - (far ? 13 : 10), Math.min(up * TS - 30, (far ? 110 : 150) + h * 80), h * 3 % 1, far); last = cx; }
    }
  }
  for (const l of room.landmarks || []) {
    const gx = l.x * TS + 16, gy = (l.y + 1) * TS - 12;
    if (l.k === "ferris") ferrisWheel(x, room, gx, gy, l.s || 1);
    else if (l.k === "carousel") carousel(x, room, gx, gy, l.s || 1);
    else if (l.k === "bigtop") bigTop(x, room, gx, gy, l.s || 1);
    if (l.k === "dome") obsDome(x, gx, gy, l.s || 1);
    else if (l.k === "dish") { const top = radioDish(x, gx, gy, l.s || 1, l.dir || 1); room.anim.push({ k: "beacon", x: top[0], y: top[1] }); }
    else if (l.k === "scope") bigScope(x, gx, gy, l.dir || 1);
    else if (l.k === "willow") willow(x, gx, gy, l.s || 1);
  }
}

// a tall tree far behind the path, in its autumn colours, paler the further away
function bgTree(x, mx, gy, H, h, far) {
  const k = far ? 0.55 : 0.28, c = (col) => haze(col, k, MIST_TO), w = Math.round(far ? 8 + h * 6 : 12 + h * 8);
  x.fillStyle = c("#5e3d2a");
  x.fillRect(Math.round(mx - w / 2), Math.round(gy - H), w, Math.round(H));
  x.beginPath(); x.moveTo(mx - w / 2 - 7, gy); x.quadraticCurveTo(mx - w / 2, gy - 3, mx - w / 2, gy - 16);
  x.lineTo(mx + w / 2, gy - 16); x.quadraticCurveTo(mx + w / 2, gy - 3, mx + w / 2 + 7, gy); x.closePath(); x.fill(); // roots
  x.fillStyle = c("#8a5b3a"); x.fillRect(Math.round(mx - w / 2 + 2), Math.round(gy - H + 12), 3, Math.round(H - 18));
  x.fillStyle = c("#46291b"); for (let y = gy - H + 24; y < gy - 14; y += 19) x.fillRect(Math.round(mx + ((y * 7) % 5) - 2), Math.round(y), 2, 6);
  x.strokeStyle = c("#5e3d2a"); x.lineWidth = far ? 3 : 4;
  for (const [side, f] of [[-1, 0.5], [1, 0.66], [-1, 0.8]]) {
    const by = gy - H * f;
    x.beginPath(); x.moveTo(mx, by); x.quadraticCurveTo(mx + side * 14, by - 6, mx + side * (22 + h * 12), by - 20); x.stroke();
  }
  const pal = h < 0.2 ? ["#88412d", "#bf6332", "#e6a14c"] : h < 0.45 ? ["#8b512e", "#c58535", "#e6b45a"] : ["#7d5a2c", "#ae8a3a", "#dcc062"];
  const top = gy - H, r = far ? 24 : 32;
  const blobs = [[0, -6, r], [-r * 0.95, 10, r * 0.72], [r * 0.95, 8, r * 0.78], [-r * 0.45, 24, r * 0.66], [r * 0.5, 26, r * 0.62], [0, 16, r * 0.8]];
  blobs.forEach(([dx, dy, rad]) => { x.fillStyle = c(pal[0]); x.beginPath(); x.arc(mx + dx, top + dy, rad, 0, Math.PI * 2); x.fill(); });
  blobs.forEach(([dx, dy, rad]) => { x.fillStyle = c(pal[1]); x.beginPath(); x.arc(mx + dx - rad * 0.18, top + dy - rad * 0.22, rad * 0.72, 0, Math.PI * 2); x.fill(); });
  blobs.slice(0, 3).forEach(([dx, dy, rad]) => { x.fillStyle = c(pal[2]); x.beginPath(); x.arc(mx + dx - rad * 0.35, top + dy - rad * 0.4, rad * 0.3, 0, Math.PI * 2); x.fill(); });
}

// old stone far behind the path: a tall broken column, an arch on two pillars, or a wall with an arched window
function ruinPiece(x, mx, gy, room, v) {
  const c = (col) => haze(col, 0.3, MIST_TO);
  const stone = c("#b3a88f"), shade = c("#857b66"), lit = c("#d6ccb0"), ivy = c("#6f8a48");
  const column = (cx, H, broken) => {
    x.fillStyle = shade; x.fillRect(cx - 17, gy - 10, 34, 10);                                 // the plinth
    x.fillStyle = stone; x.fillRect(cx - 11, gy - H, 22, H - 10);
    x.fillStyle = lit; x.fillRect(cx - 9, gy - H, 4, H - 10);
    x.fillStyle = shade; for (const fx of [-2, 4]) x.fillRect(cx + fx, gy - H, 2, H - 10);   // flutes
    x.fillStyle = shade; for (let y = gy - 36; y > gy - H; y -= 28) x.fillRect(cx - 11, y, 22, 2); // drums
    if (broken) { // a jagged top
      x.fillStyle = c(SKYBACK); x.beginPath(); x.moveTo(cx - 12, gy - H - 1); x.lineTo(cx - 4, gy - H + 8); x.lineTo(cx + 3, gy - H + 2); x.lineTo(cx + 12, gy - H + 12); x.lineTo(cx + 12, gy - H - 1); x.closePath(); x.fill();
    } else { x.fillStyle = stone; x.fillRect(cx - 17, gy - H - 10, 34, 10); x.fillStyle = shade; x.fillRect(cx - 17, gy - H - 2, 34, 2); x.fillStyle = lit; x.fillRect(cx - 17, gy - H - 10, 34, 2); }
    x.fillStyle = ivy; x.fillRect(cx + 6, gy - H * 0.6, 4, H * 0.5); x.fillRect(cx + 3, gy - H * 0.4, 5, 3); x.fillRect(cx + 8, gy - H * 0.25, 5, 3);
  };
  if (v < 0.4) {
    const H = Math.min(room - 30, 110 + v * 160);
    column(mx, H, v < 0.25);
    x.fillStyle = stone; x.beginPath(); x.ellipse(mx + 30, gy - 8, 14, 8, 0, 0, Math.PI * 2); x.fill(); // a fallen drum
    x.fillStyle = shade; x.beginPath(); x.ellipse(mx + 38, gy - 8, 6, 8, 0, 0, Math.PI * 2); x.fill();
  } else if (v < 0.72) {
    const H = Math.min(room - 60, 120), half = 44;
    column(mx - half, H, false); column(mx + half, H, false);
    x.fillStyle = stone; x.beginPath(); x.arc(mx, gy - H - 10, half + 17, Math.PI, 0); x.lineTo(mx + half - 17, gy - H - 10);
    x.arc(mx, gy - H - 10, half - 17, 0, Math.PI, true); x.closePath(); x.fill();
    x.strokeStyle = shade; x.lineWidth = 2;
    for (let a = 0; a <= 8; a++) { const t = Math.PI + (a / 8) * Math.PI; x.beginPath(); x.moveTo(mx + Math.cos(t) * (half - 17), gy - H - 10 + Math.sin(t) * (half - 17)); x.lineTo(mx + Math.cos(t) * (half + 17), gy - H - 10 + Math.sin(t) * (half + 17)); x.stroke(); }
    x.fillStyle = lit; x.beginPath(); x.arc(mx, gy - H - 10, half + 17, Math.PI * 1.05, Math.PI * 1.5); x.lineTo(mx, gy - H - 10 - half - 13); x.arc(mx, gy - H - 10, half + 13, Math.PI * 1.5, Math.PI * 1.05, true); x.closePath(); x.fill();
    if (v > 0.56) { x.fillStyle = c(SKYBACK); x.beginPath(); x.moveTo(mx + 10, gy - H - 80); x.lineTo(mx + 70, gy - H - 80); x.lineTo(mx + 70, gy - H - 4); x.lineTo(mx + 34, gy - H - 26); x.lineTo(mx + 22, gy - H - 50); x.closePath(); x.fill(); } // a broken half
  } else {
    const H = Math.min(room - 30, 96 + v * 40), w = 112, l = mx - w / 2;
    x.fillStyle = stone; x.beginPath(); x.moveTo(l, gy);
    for (let i = 0; i <= 8; i++) x.lineTo(l + i * w / 8, gy - H + (i % 2 ? 0 : 10) + Math.round(hash(i, Math.round(mx), 3) * 18));
    x.lineTo(l + w, gy); x.closePath(); x.fill();
    x.fillStyle = shade; for (let y = gy - 12; y > gy - H + 16; y -= 14) for (let i = 0; i < w - 8; i += 26) x.fillRect(l + i + ((y / 14) % 2) * 13, y, 12, 2);
    x.fillStyle = c("#3d3a35"); x.beginPath(); x.moveTo(mx - 15, gy - 10); x.lineTo(mx - 15, gy - H * 0.5); x.arc(mx, gy - H * 0.5, 15, Math.PI, 0); x.lineTo(mx + 15, gy - 10); x.closePath(); x.fill(); // an arched window
    x.fillStyle = c(SKYBACK); x.beginPath(); x.moveTo(mx - 11, gy - 14); x.lineTo(mx - 11, gy - H * 0.5); x.arc(mx, gy - H * 0.5, 11, Math.PI, 0); x.lineTo(mx + 11, gy - 14); x.closePath(); x.fill();
    x.fillStyle = ivy; for (let i = 0; i < 6; i++) x.fillRect(l + 8 + i * 4, gy - H + 22 + i * 7, 6, 10);
  }
}
const SKYBACK = "#d9c2b2"; // the misty sky colour seen through gaps in the ruins

// an observatory building with a dome: its slit open and a telescope looking out
function obsDome(x, mx, gy, s) {
  const c = (col) => haze(col, 0.18, NIGHT_TO), w = 150 * s, H = 74 * s, l = mx - w / 2, r = w / 2 - 4;
  x.fillStyle = c("#5a5c86"); x.fillRect(l, gy - H, w, H);
  x.fillStyle = c("#6e71a0"); x.fillRect(l, gy - H, w * 0.3, H);
  x.fillStyle = c("#43456c"); x.fillRect(l + w * 0.8, gy - H, w * 0.2, H);
  x.fillStyle = c("#3a3b5e"); x.fillRect(l - 4, gy - H - 6, w + 8, 8);                            // a ledge with a railing
  x.fillStyle = c("#9a9cc4"); for (let i = 0; i <= w; i += 10) x.fillRect(l + i - 1, gy - H - 16, 2, 10); x.fillRect(l - 4, gy - H - 17, w + 8, 2);
  x.fillStyle = "#ffcf6a"; for (const f of [0.18, 0.5, 0.82]) { x.fillRect(l + w * f - 5, gy - H * 0.62, 10, 14); }
  x.fillStyle = c("#2c2d4a"); x.fillRect(mx - 9, gy - 26, 18, 26);
  const cy = gy - H - 6;
  x.fillStyle = c("#aab0cc"); x.beginPath(); x.arc(mx, cy, r, Math.PI, 0); x.closePath(); x.fill();         // the dome
  x.fillStyle = c("#cfd4e8"); x.beginPath(); x.arc(mx, cy, r, Math.PI, Math.PI * 1.45); x.lineTo(mx, cy); x.closePath(); x.fill();
  x.strokeStyle = c("#7e84a6"); x.lineWidth = 2;
  for (const f of [0.2, 0.4, 0.6, 0.8]) { x.beginPath(); x.ellipse(mx, cy, r * Math.abs(Math.cos(f * Math.PI)), r, 0, Math.PI, 0, false); x.stroke(); }
  x.save(); x.beginPath(); x.arc(mx, cy, r, Math.PI, 0); x.closePath(); x.clip();
  x.translate(mx, cy); x.rotate(0.35); x.fillStyle = "#121430"; x.fillRect(-11 * s, -r - 4, 22 * s, r + 4); x.restore(); // the open slit
  x.save(); x.translate(mx + 6 * s, cy - r * 0.45); x.rotate(-1.05);                                                 // the telescope poking out
  x.fillStyle = c("#e2e4f0"); x.fillRect(0, -7 * s, 62 * s, 14 * s); x.fillStyle = c("#8c90b0"); x.fillRect(0, 3 * s, 62 * s, 4 * s);
  x.fillStyle = c("#3a3b5e"); x.fillRect(52 * s, -9 * s, 12 * s, 18 * s); x.fillRect(16 * s, -9 * s, 5 * s, 18 * s);
  x.restore();
}

// a radio dish on a lattice mount, tipped up to the sky; returns where its light blinks
function radioDish(x, mx, gy, s, dir) {
  const c = (col) => haze(col, 0.15, NIGHT_TO), H = 86 * s, py = gy - H;
  x.strokeStyle = c("#8a8eb2"); x.lineWidth = 3;
  x.beginPath(); x.moveTo(mx - 30 * s, gy); x.lineTo(mx, py); x.lineTo(mx + 30 * s, gy); x.stroke();          // the legs
  x.lineWidth = 1.5; x.beginPath();
  for (let i = 1; i < 5; i++) { const y = gy - (H * i) / 5, hw = 30 * s * (1 - i / 5); x.moveTo(mx - hw, y); x.lineTo(mx + hw * 0.6, y - H / 5); x.moveTo(mx + hw, y); x.lineTo(mx - hw * 0.6, y - H / 5); }
  x.stroke();
  x.fillStyle = c("#5a5c86"); x.fillRect(mx - 36 * s, gy - 6, 72 * s, 6);
  x.save(); x.translate(mx, py); x.rotate(-0.55 * dir);
  x.fillStyle = c("#c6cbe2"); x.beginPath(); x.ellipse(0, -6 * s, 62 * s, 20 * s, 0, 0, Math.PI); x.closePath(); x.fill(); // the bowl
  x.fillStyle = c("#eef0fa"); x.beginPath(); x.ellipse(0, -6 * s, 62 * s, 12 * s, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = c("#a6abc8"); x.beginPath(); x.ellipse(0, -6 * s, 48 * s, 8 * s, 0, 0, Math.PI * 2); x.fill();
  x.strokeStyle = c("#7e84a6"); x.lineWidth = 2; x.beginPath();
  for (const ex of [-44, 0, 44]) { x.moveTo(ex * s, -8 * s); x.lineTo(0, -52 * s); }
  x.stroke();
  x.fillStyle = c("#5a5c86"); x.fillRect(-4 * s, -58 * s, 8 * s, 8 * s);
  x.restore();
  const a = -0.55 * dir;
  return [Math.round(mx - Math.sin(a) * -56 * s), Math.round(py - Math.cos(a) * 56 * s)];
}

// a great refractor telescope on a stone pier, pointing at the stars
function bigScope(x, mx, gy, dir) {
  const c = (col) => haze(col, 0.12, NIGHT_TO);
  x.fillStyle = c("#6a6c92"); x.fillRect(mx - 14, gy - 58, 28, 58); x.fillStyle = c("#8285ad"); x.fillRect(mx - 14, gy - 58, 7, 58);
  x.fillStyle = c("#4a4c72"); x.fillRect(mx - 20, gy - 8, 40, 8); x.fillRect(mx - 18, gy - 64, 36, 8);
  x.fillStyle = c("#3a3b5e"); x.fillRect(mx - 6, gy - 84, 12, 22);                                           // the fork
  x.save(); x.translate(mx, gy - 84); x.scale(dir, 1); x.rotate(-0.62);
  x.fillStyle = c("#2c2d4a"); x.fillRect(-58, -6, 26, 12); x.beginPath(); x.arc(-62, 0, 11, 0, Math.PI * 2); x.fill(); // eyepiece end and counterweight
  x.fillStyle = c("#d6a85a"); x.fillRect(-34, -10, 150, 20);                                                 // the brass tube
  x.fillStyle = c("#f0cf86"); x.fillRect(-34, -10, 150, 5);
  x.fillStyle = c("#9a7034"); x.fillRect(-34, 6, 150, 4); for (const b of [-6, 40, 86]) x.fillRect(b, -11, 5, 22);
  x.fillStyle = c("#2c2d4a"); x.fillRect(112, -13, 18, 26);                                                   // the dew cap
  x.fillStyle = c("#d6a85a"); x.fillRect(10, -22, 44, 7); x.fillStyle = c("#2c2d4a"); x.fillRect(50, -24, 6, 11); // the finder
  x.restore();
  x.fillStyle = c("#2c2d4a"); x.beginPath(); x.arc(mx, gy - 84, 7, 0, Math.PI * 2); x.fill();
}

// a weeping willow by the water: a gnarled trunk and long curtains of leaves
function willow(x, mx, gy, s) {
  const c = (col) => haze(col, 0.25, MIST_TO), H = 120 * s;
  x.fillStyle = c("#5c4a34"); x.beginPath(); x.moveTo(mx - 16 * s, gy); x.quadraticCurveTo(mx - 6 * s, gy - H * 0.5, mx - 12 * s, gy - H);
  x.lineTo(mx + 10 * s, gy - H); x.quadraticCurveTo(mx + 4 * s, gy - H * 0.5, mx + 18 * s, gy); x.closePath(); x.fill();
  x.fillStyle = c("#7a6448"); x.fillRect(mx - 8 * s, gy - H * 0.8, 3, H * 0.7);
  const cr = 62 * s;
  x.fillStyle = c("#6e7f3a"); x.beginPath(); x.ellipse(mx, gy - H, cr, cr * 0.55, 0, 0, Math.PI * 2); x.fill();
  for (let i = 0; i < 34; i++) { // the hanging strands
    const sx = mx - cr + (i / 33) * cr * 2, top = gy - H + Math.abs(Math.sin(i)) * 10, len = H * (0.55 + 0.35 * hash(i, Math.round(mx), 41)) * (1 - Math.abs(sx - mx) / cr * 0.35);
    x.strokeStyle = c(i % 3 ? "#7e943e" : "#a4b452"); x.lineWidth = 3;
    x.beginPath(); x.moveTo(sx, top); x.quadraticCurveTo(sx + (sx - mx) * 0.12, top + len * 0.5, sx + (sx - mx) * 0.08, top + len); x.stroke();
  }
  x.fillStyle = c("#a4b452"); x.beginPath(); x.ellipse(mx - cr * 0.25, gy - H - cr * 0.18, cr * 0.5, cr * 0.25, 0, 0, Math.PI * 2); x.fill();
}

// ---------- decorations on the ground and under it ----------
function topDecor(x, room, th, cx, cy, at) {
  const h = hash(cx, cy, 99), px = cx * TS + 4, py = cy * TS - 7; // in the middle of the top face
  if (th.water === "sea") return seaFloorDecor(x, room, th, cx, cy, at, h, px + 16, py);
  if (VOLCANO_DECO.includes(th.deco)) return volcanoTopDecor(x, room, th, cx, cy, at, h, px + 16, py);
  if (th.deco === "autumn") {
    // by the water in a reed room: tall reeds, some with cattails, growing on the banks
    const wet = room.reeds && [-3, -2, -1, 0, 1, 2, 3].some((dx) => [0, 1, 2].some((dy) => at(cx + dx, cy + dy) === ":"));
    if (wet ? h < 0.75 : room.reeds && h < (room.scene === "marsh" ? 0.26 : 0.12)) { reedClump(x, px + 16, py, cx, cy); return; }
    const treeSpace = room.mist && h < 0.4 && at(cx - 1, cy) === "#" && at(cx + 1, cy) === "#" &&
      [1, 2, 3, 4].every((dy) => [-1, 0, 1].every((dx) => at(cx + dx, cy - dy) === " ")) &&
      !room.doors.some((d) => Math.abs(d.x - cx) < 4 && Math.abs(d.y - cy) < 3) &&
      !room.exits.some((e) => Math.abs(e.x - cx) < 4 && Math.abs(e.y - cy) < 3);
    if (treeSpace) autumnPathTree(x, px + 16, py, h);
    else if (h < 0.05) { rock(x, px + 16, py); starMark(x, px + 16, py - 7); }
    else if (h < 0.1) mushroom(x, px + 16, py, "#ca6538", "#fff1bd");
    else if (h < 0.19) {
      rock(x, px + 16, py);
      if (room.mist) { x.fillStyle = "#76934b"; x.fillRect(px + 11, py - 8, 10, 3); x.fillRect(px + 14, py - 10, 5, 2); }
    }
    else if (h < 0.32) {
      x.fillStyle = h < 0.25 ? "#d87532" : "#edb24d";
      x.fillRect(px + 4, py - 2, 5, 2); x.fillRect(px + 15, py - 3, 6, 3); x.fillRect(px + 25, py - 2, 4, 2);
    }
  } else if (th.deco === "forest") {
    if (h < 0.1) flower(x, px + 8 + hash(cx, cy, 1) * 14, py, ["#ff5a7a", "#ffd23f", "#ffffff", "#c67aff"][Math.floor(hash(cx, cy, 2) * 4)]);
    else if (h < 0.17) mushroom(x, px + 16, py, "#e8453c", "#fff");
    else if (h < 0.22) rock(x, px + 16, py);
    else if (h < 0.3 && at(cx + 1, cy - 1) === " " && at(cx + 1, cy) === "#") bush(x, px + 32, py);
    else if (h < 0.34) flower(x, px + 10, py, "#ffd23f"), flower(x, px + 20, py, "#ffffff");
  } else if (th.deco === "cave") {
    if (h < 0.1) { crystal(x, px + 16, py); room.anim.push({ k: "glint", x: px + 16, y: py - 12 }); }
    else if (h < 0.2) { mushroom(x, px + 12, py, "#33c0a0", "#c0fff0"); room.anim.push({ k: "glow", x: px + 12, y: py - 8, c: "#6fe3a1" }); }
    else if (h < 0.26) rock(x, px + 16, py);
  } else if (th.deco === "snow") {
    if (h < 0.1) pine(x, px + 14, py, 0.8 + hash(cx, cy, 3) * 0.5);
    else if (h < 0.14) snowman(x, px + 14, py);
    else if (h < 0.2) snowRock(x, px + 16, py);
    else if (h < 0.25) { iceCrystal(x, px + 16, py); room.anim.push({ k: "glint", x: px + 16, y: py - 12 }); }
  } else if (th.deco === "ice") {
    if (h < 0.14) { iceCrystal(x, px + 16, py); room.anim.push({ k: "glint", x: px + 16, y: py - 12 }); }
    else if (h < 0.22) snowRock(x, px + 16, py);
  } else if (th.deco === "wood") {
    if (h < 0.12) mushroom(x, px + 14, py, "#d88a3a", "#fff3d6");
    else if (h < 0.18) acornPile(x, px + 16, py);
  } else if (th.deco === "court") {
    if (room.theme === "ruins" && h < 0.05) { rock(x, px + 16, py); starMark(x, px + 16, py - 7); }
    else if (h < 0.1) flower(x, px + 12, py, "#ffd23f");
    else if (h < 0.16) barrel(x, px + 16, py);
    else if (h < 0.22) tufts(x, px, py);
  } else if (th.deco === "dungeon") {
    if (h < 0.08) barrel(x, px + 16, py);
    else if (h < 0.14) { candle(x, px + 16, py); room.anim.push({ k: "candle", x: px + 16, y: py - 12 }); }
    else if (h < 0.22) rock(x, px + 16, py);
  } else if (th.deco === "sky") {
    if (h < 0.09) flower(x, px + 8 + hash(cx, cy, 1) * 14, py, ["#ff8ab0", "#ffd23f", "#ffffff"][Math.floor(hash(cx, cy, 2) * 3)]);
    else if (h < 0.13) pinwheel(x, px + 16, py, hash(cx, cy, 3));
    else if (h < 0.19) tufts(x, px, py);
    else if (h < 0.23) rock(x, px + 16, py);
    else if (h < 0.27) flower(x, px + 10, py, "#ffffff"), flower(x, px + 20, py, "#ff8ab0");
  } else if (th.deco === "beach") {
    if (h < 0.06 && at(cx, cy - 1) === " " && at(cx, cy - 2) === " " && at(cx, cy - 3) === " ") palm(x, px + 14, py, hash(cx, cy, 3));
    else if (h < 0.12) shell(x, px + 8 + hash(cx, cy, 1) * 14, py, hash(cx, cy, 2));
    else if (h < 0.16) starfish(x, px + 16, py);
    else if (h < 0.19) sandcastle(x, px + 16, py);
    else if (h < 0.25) tufts(x, px, py);
    else if (h < 0.28) rock(x, px + 16, py);
  } else if (th.deco === "hull") {
    if (h < 0.08) barrel(x, px + 16, py);
    else if (h < 0.14) crate(x, px + 16, py);
    else if (h < 0.18) ropeCoil(x, px + 16, py);
    else if (h < 0.2) shell(x, px + 16, py, 0.3);
  } else if (th.deco === "mill") {
    if (h < 0.1) sack(x, px + 14, py);
    else if (h < 0.15) barrel(x, px + 16, py);
    else if (h < 0.2) acornPile(x, px + 16, py);
  } else if (th.deco === "candy" || th.deco === "fair" || th.deco === "sweets" || th.deco === "toys") {
    const open = (n) => [1, 2, 3].slice(0, n).every((dy) => at(cx, cy - dy) === " "), k = hash(cx, cy, 3);
    if (th.deco === "candy") {
      if (h < 0.08 && open(3)) lollipop(x, px + 16, py, k);
      else if (h < 0.14 && open(2)) candyCane(x, px + 14, py, k);
      else if (h < 0.21) gumdrops(x, px + 16, py, k);
      else if (h < 0.26) swirlShroom(x, px + 16, py);
      else if (h < 0.29) cupcake(x, px + 16, py, k);
    } else if (th.deco === "fair") {
      if (h < 0.05 && open(3)) lampPost(x, room, px + 16, py);
      else if (h < 0.1 && open(3)) balloons(x, px + 16, py, k);
      else if (h < 0.14) popcorn(x, px + 16, py);
      else if (h < 0.2) flower(x, px + 10, py, k < 0.5 ? "#ff8ab0" : "#ffd23f");
      else if (h < 0.26) tufts(x, px, py);
    } else if (th.deco === "sweets") {
      if (h < 0.07) sweetJar(x, px + 16, py, k);
      else if (h < 0.13) cupcake(x, px + 16, py, k);
      else if (h < 0.18) gumdrops(x, px + 16, py, k);
      else if (h < 0.21 && open(2)) lollipop(x, px + 16, py, k, 0.7);
    } else {
      if (h < 0.06) blocks(x, px + 16, py);
      else if (h < 0.1) ball(x, px + 16, py);
      else if (h < 0.14 && open(2)) toySoldier(x, px + 16, py);
      else if (h < 0.17) spinTop(x, px + 16, py, k);
      else if (h < 0.2) teddy(x, px + 16, py);
      else if (h < 0.22 && open(2) && at(cx + 1, cy) === "#" && at(cx + 1, cy - 1) === " ") rockingHorse(x, px + 24, py);
      else if (h < 0.24) toyCar(x, px + 16, py);
    }
  } else if (th.deco === "tower" || th.deco === "hall") {
    if (h < 0.08) vase(x, px + 16, py);
    else if (h < 0.15) { candle(x, px + 16, py); room.anim.push({ k: "candle", x: px + 16, y: py - 12 }); }
    else if (h < 0.19 && th.deco === "hall") barrel(x, px + 16, py);
  }
}

// A clump of tall reeds on a bank: green and straw-coloured stalks with long leaves, some with a brown cattail on top
function reedClump(x, mx, ground, cx, cy) {
  const n = 4 + Math.floor(hash(cx, cy, 51) * 4);
  for (let i = 0; i < n; i++) {
    const r = hash(cx, cy, 60 + i), bx = mx - 13 + Math.round(r * 26), top = ground - 34 - Math.round(hash(cx, cy, 70 + i) * 34);
    const lean = (hash(cx, cy, 80 + i) - 0.5) * 8;
    x.strokeStyle = i % 3 === 2 ? "#b9a35c" : i % 2 ? "#7e9a3e" : "#5f8a34"; x.lineWidth = 2;
    x.beginPath(); x.moveTo(bx, ground); x.quadraticCurveTo(bx + lean * 0.3, (ground + top) / 2, bx + lean, top); x.stroke();
    if (i % 2 === 0) { // a long leaf curving away
      x.strokeStyle = "#6f9a3a"; x.lineWidth = 1.5;
      const s = r < 0.5 ? -1 : 1;
      x.beginPath(); x.moveTo(bx, ground - 6); x.quadraticCurveTo(bx + s * 6, ground - 24, bx + s * 12, ground - 30); x.stroke();
    }
    if (hash(cx, cy, 90 + i) < 0.45) { // a cattail: a brown velvet spike with a thin tip
      const tx = Math.round(bx + lean), ty = top + 4;
      x.fillStyle = OL; x.fillRect(tx - 3, ty - 1, 6, 13);
      x.fillStyle = "#6e3f20"; x.fillRect(tx - 2, ty, 4, 11);
      x.fillStyle = "#8f5a30"; x.fillRect(tx - 2, ty + 1, 1, 8);
      x.strokeStyle = "#7e9a3e"; x.lineWidth = 1; x.beginPath(); x.moveTo(tx, ty); x.lineTo(tx, ty - 7); x.stroke();
    }
  }
}

function autumnPathTree(x, mx, ground, h) {
  x.fillStyle = "#67442e"; x.fillRect(mx - 7, ground - 82, 14, 82);
  x.fillStyle = "#9f6840"; x.fillRect(mx - 4, ground - 78, 4, 72);
  x.fillStyle = "#67442e"; x.fillRect(mx - 20, ground - 75, 15, 6); x.fillRect(mx + 4, ground - 70, 18, 6);
  const shades = h < 0.1 ? ["#88412d", "#bf6332", "#e6a14c"] : ["#8b512e", "#c58535", "#e6b45a"];
  for (const [dx, dy, r] of [[-18, -87, 21], [4, -99, 27], [24, -82, 20], [-1, -78, 26]]) {
    x.fillStyle = shades[0]; x.beginPath(); x.arc(mx + dx, ground + dy, r, 0, Math.PI * 2); x.fill();
    x.fillStyle = shades[1]; x.beginPath(); x.arc(mx + dx - 3, ground + dy - 4, r * 0.75, 0, Math.PI * 2); x.fill();
    x.fillStyle = shades[2]; x.beginPath(); x.arc(mx + dx - 6, ground + dy - 7, r * 0.3, 0, Math.PI * 2); x.fill();
  }
}

function starMark(x, px, py) {
  x.fillStyle = "#f4d18c";
  x.fillRect(px - 1, py - 4, 2, 8); x.fillRect(px - 4, py - 1, 8, 2);
}

function drawForestMist(cx, cy, t, vw, vh, px, py) {
  g.save();
  for (let row = Math.floor(cy / 90) - 1; row <= Math.ceil((cy + vh) / 90); row++) {
    const y = row * 90 - cy + Math.sin(t / 180 + row) * 8;
    const fog = g.createLinearGradient(0, y - 40, 0, y + 40);
    fog.addColorStop(0, "rgba(239, 242, 229, 0)");
    fog.addColorStop(0.5, "rgba(239, 242, 229, .12)");
    fog.addColorStop(1, "rgba(239, 242, 229, 0)");
    g.fillStyle = fog; g.fillRect(0, y - 40, vw, 80);
  }
  const radius = 175 + 18 * Math.sin(t / 210);
  const fog = g.createRadialGradient(px - cx, py - cy - 6, 0, px - cx, py - cy - 6, radius);
  fog.addColorStop(0, "rgba(218, 227, 216, .04)");
  fog.addColorStop(0.4, "rgba(218, 227, 216, .08)");
  fog.addColorStop(0.7, "rgba(218, 227, 216, .55)");
  fog.addColorStop(1, "rgba(218, 227, 216, .95)");
  g.fillStyle = fog; g.fillRect(0, 0, vw, vh);
  g.restore();
}

function hangDecor(x, th, cx, cy) {
  const h = hash(cx, cy, 55), px = cx * TS, py = (cy + 1) * TS;
  if (th.water === "sea") return seaHang(x, th, cx, cy, h, px, py);
  if (VOLCANO_DECO.includes(th.deco)) return volcanoHang(x, th, cx, cy, h, px, py);
  if (th.kind === "earth" && h < 0.35) { // roots and vines
    const len = 8 + hash(cx, cy, 1) * 22, vx = px + 6 + hash(cx, cy, 2) * 20;
    x.strokeStyle = OL; x.lineWidth = 4; x.beginPath(); x.moveTo(vx, py - 2); x.quadraticCurveTo(vx + 4, py + len / 2, vx, py + len); x.stroke();
    x.strokeStyle = h < 0.2 ? "#4fb236" : "#7a4a28"; x.lineWidth = 2; x.stroke();
    if (h < 0.2) { x.fillStyle = "#86dc5a"; x.fillRect(vx - 3, py + len * 0.5, 3, 2); x.fillRect(vx + 2, py + len * 0.75, 3, 2); }
  } else if (th.kind === "rock" && h < 0.3) { // little stalactites
    const sx = px + 6 + hash(cx, cy, 3) * 18, len = 6 + hash(cx, cy, 4) * 12;
    x.fillStyle = OL; x.beginPath(); x.moveTo(sx - 5, py - 2); x.lineTo(sx, py + len + 2); x.lineTo(sx + 5, py - 2); x.fill();
    x.fillStyle = th.cap === "snow" ? "#d4eeff" : th.light; x.beginPath(); x.moveTo(sx - 3, py - 2); x.lineTo(sx, py + len); x.lineTo(sx + 3, py - 2); x.fill();
  } else if (th.cap === "slime" && h < 0.25) {
    x.fillStyle = "#5aa040"; x.fillRect(px + 10, py - 2, 3, 6 + hash(cx, cy) * 6);
  } else if ((th.kind === "cake" || th.kind === "ginger") && h < 0.35) { // drips of icing or chocolate under a ledge
    const dx = px + 5 + Math.floor(hash(cx, cy, 3) * 20), len = 4 + Math.floor(hash(cx, cy, 4) * 9);
    x.fillStyle = OL; x.fillRect(dx - 3, py - 2, 8, len + 2);
    x.fillStyle = th.kind === "cake" ? "#7a4426" : "#fff8f0"; x.fillRect(dx - 2, py - 2, 6, len); x.beginPath(); x.arc(dx + 1, py - 2 + len, 3, 0, Math.PI * 2); x.fill();
  }
}

// a palm tree leaning a little, with coconuts
function palm(x, tx, gy, k) {
  const lean = (k - 0.5) * 24, top = gy - 84;
  x.lineCap = "round";
  x.strokeStyle = OL; x.lineWidth = 9; x.beginPath(); x.moveTo(tx, gy); x.quadraticCurveTo(tx + lean * 0.2, gy - 40, tx + lean, top); x.stroke();
  x.strokeStyle = "#a87a4a"; x.lineWidth = 6; x.stroke();
  x.strokeStyle = "#7a5432"; x.lineWidth = 1;
  for (let i = 1; i < 9; i++) { const f = i / 9, sx = tx + lean * (0.2 * 2 * f * (1 - f) + f * f), sy = gy - 84 * f; x.beginPath(); x.moveTo(sx - 3, sy); x.lineTo(sx + 3, sy - 2); x.stroke(); }
  const cx = tx + lean, cy = top;
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 2 + (i - 2.5) * 0.62, ex = cx + Math.cos(a) * 30, ey = cy + Math.sin(a) * 14 + 16;
    x.strokeStyle = OL; x.lineWidth = 7; x.beginPath(); x.moveTo(cx, cy); x.quadraticCurveTo(cx + Math.cos(a) * 20, cy + Math.sin(a) * 18 - 6, ex, ey); x.stroke();
    x.strokeStyle = i % 2 ? "#3a9a3a" : "#5ac04a"; x.lineWidth = 4; x.stroke();
  }
  x.lineCap = "butt";
  x.fillStyle = OL; x.beginPath(); x.arc(cx - 4, cy + 5, 5, 0, Math.PI * 2); x.arc(cx + 4, cy + 6, 5, 0, Math.PI * 2); x.fill();
  x.fillStyle = "#6a4426"; x.beginPath(); x.arc(cx - 4, cy + 5, 3.5, 0, Math.PI * 2); x.arc(cx + 4, cy + 6, 3.5, 0, Math.PI * 2); x.fill();
}
function shell(x, sx, gy, k) {
  x.beginPath(); x.moveTo(sx - 6, gy); x.quadraticCurveTo(sx, gy - 12, sx + 6, gy); x.closePath();
  outlined(x, k < 0.5 ? "#ffd0c0" : "#fff0d8", 1.5);
  x.strokeStyle = "#d89a88"; x.lineWidth = 1; x.beginPath();
  for (const d of [-3, 0, 3]) { x.moveTo(sx, gy - 1); x.lineTo(sx + d, gy - 8); }
  x.stroke();
}
function starfish(x, sx, gy) {
  x.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 3 : 8; x.lineTo(sx + Math.cos(a) * r, gy - 6 + Math.sin(a) * r * 0.7); }
  x.closePath(); outlined(x, "#ff8a5a", 1.5);
  x.fillStyle = "#ffd0a8"; x.fillRect(sx - 1, gy - 7, 2, 2);
}
function sandcastle(x, sx, gy) {
  x.fillStyle = OL; x.fillRect(sx - 12, gy - 12, 24, 12); x.fillRect(sx - 6, gy - 20, 12, 9);
  x.fillStyle = "#f0d896"; x.fillRect(sx - 11, gy - 11, 22, 11); x.fillRect(sx - 5, gy - 19, 10, 9);
  x.fillStyle = "#d8b878"; x.fillRect(sx - 11, gy - 3, 22, 3); x.fillRect(sx - 2, gy - 8, 4, 8);
  x.fillStyle = OL; x.fillRect(sx, gy - 29, 1, 10); x.fillStyle = "#ff5a5a"; x.fillRect(sx + 1, gy - 29, 5, 3);
}
function crate(x, sx, gy) {
  x.fillStyle = OL; x.fillRect(sx - 11, gy - 20, 22, 20);
  x.fillStyle = "#b88a58"; x.fillRect(sx - 10, gy - 19, 20, 18);
  x.fillStyle = "#8a5c34"; x.fillRect(sx - 10, gy - 19, 20, 2); x.fillRect(sx - 10, gy - 3, 20, 2);
  x.strokeStyle = "#8a5c34"; x.lineWidth = 2; x.beginPath(); x.moveTo(sx - 9, gy - 17); x.lineTo(sx + 9, gy - 3); x.stroke();
}
function ropeCoil(x, sx, gy) {
  x.beginPath(); x.ellipse(sx, gy - 4, 11, 5, 0, 0, Math.PI * 2); outlined(x, "#d8c49a", 1.5);
  x.strokeStyle = "#a8946a"; x.lineWidth = 1; x.beginPath(); x.ellipse(sx, gy - 5, 7, 3, 0, 0, Math.PI * 2); x.stroke();
  x.beginPath(); x.ellipse(sx, gy - 5, 3, 1.5, 0, 0, Math.PI * 2); x.stroke();
}

// a little toy windmill on a stick, stuck in the grass of the cloud isles
function pinwheel(x, wx, gy, k) {
  x.fillStyle = OL; x.fillRect(wx - 1, gy - 22, 3, 22);
  x.fillStyle = "#c8a070"; x.fillRect(wx, gy - 21, 1, 21);
  const cols = k < 0.5 ? ["#ff6a8a", "#ffd23f"] : ["#5ab0ff", "#ffffff"];
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + k * 3;
    x.beginPath(); x.moveTo(wx + 1, gy - 22); x.lineTo(wx + 1 + Math.cos(a) * 9, gy - 22 + Math.sin(a) * 9); x.lineTo(wx + 1 + Math.cos(a + 0.7) * 7, gy - 22 + Math.sin(a + 0.7) * 7); x.closePath();
    outlined(x, cols[i % 2], 1);
  }
  x.fillStyle = "#ffd23f"; x.fillRect(wx, gy - 23, 2, 2);
}

function flower(x, fx, gy, col) {
  x.fillStyle = OL; x.fillRect(fx - 1, gy - 10, 3, 10);
  x.fillStyle = "#2a7a22"; x.fillRect(fx, gy - 9, 1, 9); x.fillRect(fx + 1, gy - 5, 3, 2);
  for (const [dx, dy] of [[-3, 0], [3, 0], [0, -3], [0, 3]]) { x.fillStyle = OL; x.beginPath(); x.arc(fx + 0.5 + dx, gy - 12 + dy, 3, 0, Math.PI * 2); x.fill(); }
  for (const [dx, dy] of [[-3, 0], [3, 0], [0, -3], [0, 3]]) { x.fillStyle = col; x.beginPath(); x.arc(fx + 0.5 + dx, gy - 12 + dy, 2, 0, Math.PI * 2); x.fill(); }
  x.fillStyle = "#ffb02e"; x.fillRect(fx - 1, gy - 13, 3, 3);
}

function mushroom(x, mx, gy, cap, dots) {
  x.fillStyle = OL; x.fillRect(mx - 4, gy - 10, 8, 10);
  x.fillStyle = "#f3e6cc"; x.fillRect(mx - 3, gy - 9, 6, 9);
  x.beginPath(); x.ellipse(mx, gy - 10, 10, 8, 0, Math.PI, 0); x.closePath(); outlined(x, cap);
  x.fillStyle = dots; x.fillRect(mx - 6, gy - 14, 3, 3); x.fillRect(mx + 2, gy - 16, 3, 2); x.fillRect(mx + 4, gy - 12, 2, 2);
  x.fillStyle = "rgba(255,255,255,.4)"; x.fillRect(mx - 4, gy - 17, 4, 1);
}

function rock(x, rx, gy) {
  x.beginPath(); x.ellipse(rx, gy - 4, 9, 6, 0, Math.PI, 0); x.lineTo(rx + 9, gy); x.lineTo(rx - 9, gy); x.closePath(); outlined(x, "#9a94a8");
  x.fillStyle = "#c4bfd0"; x.fillRect(rx - 5, gy - 8, 5, 2);
  x.fillStyle = "#6a6478"; x.fillRect(rx + 2, gy - 3, 5, 2);
}

function bush(x, bx, gy) {
  x.beginPath(); x.arc(bx - 10, gy - 8, 9, Math.PI, 0); x.arc(bx, gy - 13, 11, Math.PI, 0); x.arc(bx + 11, gy - 8, 9, Math.PI, 0); x.lineTo(bx + 20, gy); x.lineTo(bx - 19, gy); x.closePath();
  outlined(x, "#2f8a28");
  x.fillStyle = "#5cc23c"; x.beginPath(); x.arc(bx - 3, gy - 16, 6, 0, Math.PI * 2); x.fill(); x.beginPath(); x.arc(bx - 13, gy - 10, 4, 0, Math.PI * 2); x.fill();
  x.fillStyle = "#e8453c"; x.fillRect(bx + 6, gy - 12, 3, 3); x.fillRect(bx - 8, gy - 6, 3, 3);
}

function crystal(x, cx, gy) {
  const cols = ["#7ad6ff", "#ff7ad0", "#a0ff9a"], c = cols[Math.floor(hash(cx, gy) * 3)];
  for (const [dx, h, w] of [[-6, 12, 4], [0, 20, 5], [6, 14, 4]]) {
    x.beginPath(); x.moveTo(cx + dx - w, gy); x.lineTo(cx + dx - w, gy - h + 5); x.lineTo(cx + dx, gy - h); x.lineTo(cx + dx + w, gy - h + 5); x.lineTo(cx + dx + w, gy); x.closePath();
    outlined(x, c);
    x.fillStyle = "rgba(255,255,255,.6)"; x.fillRect(cx + dx - 1, gy - h + 4, 1, h - 6);
  }
}

// a little pine with snow on its branches
function pine(x, tx, gy, s) {
  x.fillStyle = OL; x.fillRect(tx - 3, gy - 7, 6, 7); x.fillStyle = "#6a4426"; x.fillRect(tx - 2, gy - 6, 4, 6);
  for (let i = 0; i < 3; i++) {
    const w = (12 - i * 3) * s, y0 = gy - 5 - i * 8 * s, y1 = y0 - 12 * s;
    x.beginPath(); x.moveTo(tx - w, y0); x.lineTo(tx, y1); x.lineTo(tx + w, y0); x.closePath(); outlined(x, "#2f6a4e");
    x.fillStyle = "#ffffff"; x.beginPath(); x.moveTo(tx - w * 0.5, y1 + 6 * s); x.lineTo(tx, y1 + 1); x.lineTo(tx + w * 0.5, y1 + 6 * s); x.lineTo(tx, y1 + 4 * s); x.closePath(); x.fill();
  }
}

function snowman(x, sx, gy) {
  x.beginPath(); x.arc(sx, gy - 8, 8, 0, Math.PI * 2); outlined(x, "#f4f9ff");
  x.beginPath(); x.arc(sx, gy - 20, 6, 0, Math.PI * 2); outlined(x, "#f4f9ff");
  x.fillStyle = "#c4d8f0"; x.fillRect(sx + 2, gy - 6, 4, 2);
  x.fillStyle = OL; x.fillRect(sx - 3, gy - 22, 2, 2); x.fillRect(sx + 1, gy - 22, 2, 2); x.fillRect(sx, gy - 10, 1, 1); x.fillRect(sx, gy - 6, 1, 1);
  x.fillStyle = "#ff8a2a"; x.fillRect(sx, gy - 20, 5, 2);                // a carrot nose
  x.fillStyle = "#d8323e"; x.fillRect(sx - 6, gy - 15, 12, 3); x.fillRect(sx + 3, gy - 14, 3, 6); // a scarf
  x.fillStyle = "#6a4426"; x.fillRect(sx - 11, gy - 13, 5, 1); x.fillRect(sx + 7, gy - 14, 5, 1); // stick arms
}

function snowRock(x, rx, gy) {
  rock(x, rx, gy);
  x.fillStyle = "#ffffff"; x.beginPath(); x.ellipse(rx, gy - 9, 7, 3, 0, Math.PI, 0); x.fill();
}

function iceCrystal(x, cx, gy) {
  for (const [dx, h, w] of [[-6, 11, 3], [0, 18, 4], [6, 13, 3]]) {
    x.beginPath(); x.moveTo(cx + dx - w, gy); x.lineTo(cx + dx - w, gy - h + 4); x.lineTo(cx + dx, gy - h); x.lineTo(cx + dx + w, gy - h + 4); x.lineTo(cx + dx + w, gy); x.closePath();
    outlined(x, "#a8e0ff");
    x.fillStyle = "rgba(255,255,255,.75)"; x.fillRect(cx + dx - 1, gy - h + 4, 1, h - 6);
  }
}

function acornPile(x, ax, gy) {
  for (const [dx, dy] of [[-6, 0], [5, 0], [0, -6]]) {
    x.beginPath(); x.ellipse(ax + dx, gy - 5 + dy, 4, 5, 0, 0, Math.PI * 2); outlined(x, "#b07a40");
    x.beginPath(); x.ellipse(ax + dx, gy - 9 + dy, 5, 2.5, 0, 0, Math.PI * 2); outlined(x, "#6a4022", 1.5);
  }
}

function barrel(x, bx, gy) {
  rr(x, bx - 9, gy - 22, 18, 22, 5); outlined(x, "#9a6235");
  x.fillStyle = "#6a4022"; x.fillRect(bx - 4, gy - 21, 1, 20); x.fillRect(bx + 3, gy - 21, 1, 20);
  x.fillStyle = OL; x.fillRect(bx - 9, gy - 17, 18, 2); x.fillRect(bx - 9, gy - 6, 18, 2);
  x.fillStyle = "#c08a52"; x.fillRect(bx - 7, gy - 21, 3, 1);
}

function vase(x, vx, gy) {
  x.beginPath(); x.moveTo(vx - 4, gy - 18); x.lineTo(vx + 4, gy - 18); x.quadraticCurveTo(vx + 12, gy - 10, vx + 5, gy); x.lineTo(vx - 5, gy); x.quadraticCurveTo(vx - 12, gy - 10, vx - 4, gy - 18); x.closePath();
  outlined(x, "#3a7ab8");
  x.fillStyle = "#ffd23f"; x.fillRect(vx - 7, gy - 10, 14, 2);
  x.fillStyle = "rgba(255,255,255,.45)"; x.fillRect(vx - 5, gy - 14, 2, 5);
}

function candle(x, cx, gy) {
  x.fillStyle = OL; x.fillRect(cx - 7, gy - 3, 14, 3); x.fillRect(cx - 3, gy - 13, 6, 11);
  x.fillStyle = "#c8a040"; x.fillRect(cx - 6, gy - 2, 12, 1);
  x.fillStyle = "#f3ead8"; x.fillRect(cx - 2, gy - 12, 4, 10);
}

function tufts(x, px, gy) {
  for (let i = 0; i < 3; i++) { x.fillStyle = OL; x.fillRect(px + 6 + i * 8, gy - 6, 3, 6); x.fillStyle = "#5cc23c"; x.fillRect(px + 7 + i * 8, gy - 5, 1, 5); }
}

// ---------- the Sweet Lands: candy, the funfair, the sweet shop and the dollhouse ----------
// Their own tiles (a layered cake, gingerbread, toy blocks), icing on top, candy and drawing-pin spikes, wafer and
// wallpaper walls, and everything that stands on the ground or hangs on the wall there. Drawn into the room cache.
const SPRINKLES = ["#ff5a7a", "#ffd23f", "#5ac8ff", "#8ae06a", "#c67aff", "#ffffff"];
const BLOCK_COLOURS = [["#e0463c", "#a82c26", "#ff8a7a"], ["#3a8ad8", "#24609e", "#8ac4ff"], ["#ffc83a", "#c8901c", "#ffe68a"], ["#4cb84a", "#2e8030", "#96e48a"]];
const blockColour = (cx, cy) => BLOCK_COLOURS[Math.floor(hash(cx, cy, 13) * 4)];

// a layered cake: sponge, a stripe of cream with jam under it, and a chocolate layer now and then
function cakeTile(x, th, px, py, cx, cy) {
  const choc = cy % 3 === 2;
  x.fillStyle = choc ? "#7a4426" : th.base; x.fillRect(px, py, TS, TS);
  x.fillStyle = choc ? "#5a2e18" : th.dark;
  for (let i = 0; i < 5; i++) x.fillRect(px + Math.floor(hash(cx, cy, i) * 28), py + 3 + Math.floor(hash(cx, cy, i + 7) * 9), 2, 2); // little holes in the sponge
  x.fillStyle = "#fff4e6"; x.fillRect(px, py + 15, TS, 4);
  x.fillStyle = "#ffffff"; x.fillRect(px, py + 15, TS, 1);
  x.fillStyle = "#d83a62"; x.fillRect(px, py + 19, TS, 2);
  x.fillStyle = choc ? "#5a2e18" : th.dark;
  for (let i = 0; i < 4; i++) x.fillRect(px + Math.floor(hash(cx, cy, i + 20) * 28), py + 23 + Math.floor(hash(cx, cy, i + 27) * 7), 2, 2);
  if (hash(cx, cy, 31) < 0.15) { x.fillStyle = "#e8344a"; x.beginPath(); x.arc(px + 9 + hash(cx, cy, 32) * 14, py + 26, 3, 0, Math.PI * 2); x.fill(); } // a cherry in the cake
}
// gingerbread with white icing piped round its edge and a few dots or a gumdrop pressed into it
function gingerTile(x, th, px, py, cx, cy) {
  x.fillStyle = th.base; x.fillRect(px, py, TS, TS);
  x.fillStyle = th.dark; for (let i = 0; i < 4; i++) x.fillRect(px + 3 + Math.floor(hash(cx, cy, i) * 26), py + 3 + Math.floor(hash(cx, cy, i + 5) * 26), 1, 1);
  x.fillStyle = th.light; x.fillRect(px + 2, py + 2, TS - 4, 1);
  x.strokeStyle = "#fff8f0"; x.lineWidth = 2; x.beginPath();
  for (let i = 0; i <= 8; i++) { const sx = px + 4 + i * 3; x.lineTo(sx, py + 5 + (i % 2) * 2); }
  x.stroke();
  x.beginPath(); for (let i = 0; i <= 8; i++) { const sx = px + 4 + i * 3; x.lineTo(sx, py + TS - 6 - (i % 2) * 2); } x.stroke();
  const h = hash(cx, cy, 17);
  if (h < 0.22) { x.beginPath(); x.ellipse(px + 16, py + 16, 5, 4, 0, Math.PI, 0); x.lineTo(px + 21, py + 18); x.lineTo(px + 11, py + 18); x.closePath(); outlined(x, SPRINKLES[Math.floor(hash(cx, cy, 18) * 5)], 1.5); x.fillStyle = "rgba(255,255,255,.6)"; x.fillRect(px + 13, py + 13, 2, 1); }
  else if (h < 0.5) { x.fillStyle = "#fff8f0"; for (const [dx, dy] of [[10, 13], [22, 13], [16, 19]]) x.fillRect(px + dx - 1, py + dy - 1, 3, 3); }
}
// a wooden toy block, painted, with a raised shape on its face
function blockTile(x, th, px, py, cx, cy) {
  const [m, d, l] = blockColour(cx, cy);
  x.fillStyle = m; x.fillRect(px, py, TS, TS);
  x.fillStyle = l; x.fillRect(px, py, TS, 3); x.fillRect(px, py, 3, TS);
  x.fillStyle = d; x.fillRect(px, py + TS - 3, TS, 3); x.fillRect(px + TS - 3, py, 3, TS);
  x.fillStyle = "rgba(255,255,255,.85)"; x.fillRect(px + 6, py + 6, TS - 12, TS - 12);
  x.fillStyle = m; x.fillRect(px + 8, py + 8, TS - 16, TS - 16);
  x.fillStyle = "#ffffff";
  const k = Math.floor(hash(cx, cy, 14) * 4);
  if (k === 0) { x.beginPath(); x.arc(px + 16, py + 16, 5, 0, Math.PI * 2); x.fill(); }
  else if (k === 1) { x.beginPath(); x.moveTo(px + 16, py + 10); x.lineTo(px + 22, py + 21); x.lineTo(px + 10, py + 21); x.closePath(); x.fill(); }
  else if (k === 2) { x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 2.7 : 6; x.lineTo(px + 16 + Math.cos(a) * r, py + 16 + Math.sin(a) * r); } x.closePath(); x.fill(); }
  else { x.fillRect(px + 14, py + 10, 4, 12); x.fillRect(px + 10, py + 14, 12, 4); }
}

// thick icing on top of the ground, dripping over the edge, with sprinkles
function icingCap(x, th, px, py, cx, cy, left, right) {
  const [d, m, l] = th.capC;
  x.fillStyle = OL; x.fillRect(px, py - 1, TS, 2);
  x.fillStyle = d;
  x.beginPath(); x.moveTo(px, py);
  for (let i = 0; i <= 4; i++) {
    const dx = px + i * 8, drip = hash(cx * 5 + i, cy, 6) < 0.3 ? 9 : 0;
    x.lineTo(dx, py + 6); x.quadraticCurveTo(dx + 2, py + 8 + drip, dx + 4, py + 6 + drip * 0.6);
  }
  x.lineTo(px + TS, py); x.closePath(); x.fill();
  x.fillStyle = m; x.fillRect(px, py + 1, TS, 5);
  x.fillStyle = l; x.fillRect(px, py + 1, TS, 2);
  for (let i = 0; i < 3; i++) { x.fillStyle = SPRINKLES[Math.floor(hash(cx, cy, i + 70) * 6)]; x.fillRect(px + 3 + Math.floor(hash(cx, cy, i + 50) * 26), py + 3, 3, 1); }
  if (left) { x.fillStyle = OL; x.fillRect(px, py - 1, 2, 9); }
  if (right) { x.fillStyle = OL; x.fillRect(px + TS - 2, py - 1, 2, 9); }
}
// the top face of iced ground: smooth icing with sprinkles scattered over it
function icingTop(x, th, px, py, cx, cy) {
  for (let i = 0; i < 5; i++) {
    const u = 3 + Math.floor(hash(cx, cy, 40 + i) * 26), v = 2 + Math.floor(hash(cx, cy, 50 + i) * 10);
    x.fillStyle = SPRINKLES[Math.floor(hash(cx, cy, 60 + i) * 6)];
    x.fillRect(px + u + Math.round(DX * v / DY), py - v, i % 2 ? 1 : 3, i % 2 ? 3 : 1);
  }
}

// sharp sugar spikes in candy-cane stripes, standing in a little heap of sugar
function candySpikes(x, px, py, cx) {
  for (let i = 0; i < 4; i++) {
    const sx = px + i * 8, h = 13 + ((i * 5 + cx) % 3) * 4;
    x.fillStyle = OL; x.beginPath(); x.moveTo(sx - 1, py + TS); x.lineTo(sx + 4, py + TS - h - 2); x.lineTo(sx + 9, py + TS); x.fill();
    x.save(); x.beginPath(); x.moveTo(sx + 1, py + TS); x.lineTo(sx + 4, py + TS - h); x.lineTo(sx + 7, py + TS); x.closePath(); x.clip();
    x.fillStyle = "#fff8f4"; x.fillRect(sx, py + TS - h, 8, h);
    x.fillStyle = (i + cx) % 2 ? "#e8344a" : "#3aa860";
    for (let k = -2; k < h; k += 5) { x.beginPath(); x.moveTo(sx, py + TS - k); x.lineTo(sx + 8, py + TS - k - 4); x.lineTo(sx + 8, py + TS - k - 2); x.lineTo(sx, py + TS - k + 2); x.fill(); }
    x.restore();
  }
  x.fillStyle = OL; x.beginPath(); x.ellipse(px + 16, py + TS, 17, 5, 0, Math.PI, 0); x.fill();
  x.fillStyle = "#fff4fa"; x.beginPath(); x.ellipse(px + 16, py + TS, 15, 4, 0, Math.PI, 0); x.fill();
  x.fillStyle = "#ffc0dc"; x.fillRect(px + 6, py + TS - 3, 2, 1); x.fillRect(px + 22, py + TS - 2, 2, 1);
}
// drawing pins lying point up on the floor: a round coloured head and a sharp silver pin
function tackSpikes(x, px, py, cx) {
  for (let i = 0; i < 3; i++) {
    const tx = px + 6 + i * 10, col = ["#e0463c", "#3a8ad8", "#ffc83a", "#4cb84a"][(i + cx) % 4];
    x.fillStyle = OL; x.fillRect(tx - 2, py + TS - 18, 4, 14);
    x.fillStyle = "#d8dce8"; x.fillRect(tx - 1, py + TS - 17, 2, 12);
    x.fillStyle = "#ffffff"; x.fillRect(tx - 1, py + TS - 17, 1, 8);
    x.beginPath(); x.ellipse(tx, py + TS - 4, 6, 3.5, 0, 0, Math.PI * 2); outlined(x, col, 1.5);
    x.fillStyle = "rgba(255,255,255,.6)"; x.fillRect(tx - 3, py + TS - 6, 3, 1);
  }
}

// the trunk of a candy tree: a peppermint stick with red stripes
function candyTrunk(x, px, py, cx, cy, left, right) {
  x.fillStyle = "#fff6f0"; x.fillRect(px, py, TS, TS);
  x.fillStyle = "#e8344a";
  for (let k = -TS; k < TS * 2; k += 12) { x.beginPath(); x.moveTo(px, py + k); x.lineTo(px + TS, py + k - 10); x.lineTo(px + TS, py + k - 5); x.lineTo(px, py + k + 5); x.closePath(); x.fill(); }
  x.fillStyle = OL;
  if (left) x.fillRect(px, py, 3, TS);
  if (right) x.fillRect(px + TS - 3, py, 3, TS);
  x.fillStyle = "rgba(0,0,0,.18)"; if (right) x.fillRect(px + TS - 9, py, 6, TS);
  x.fillStyle = "rgba(255,255,255,.4)"; if (left) x.fillRect(px + 4, py, 3, TS);
}

// ---------- back walls ----------
function sweetWall(x, kind, px, py, cx, cy) {
  if (kind === "wafer") { // a pink wafer wall: a grid of little squares, and a band of cream every few rows
    x.fillStyle = "#e89ab4"; x.fillRect(px, py, TS, TS);
    x.fillStyle = "#d4829e"; for (let i = 0; i < 4; i++) { x.fillRect(px + i * 8, py, 1, TS); x.fillRect(px, py + i * 8, TS, 1); }
    x.fillStyle = "#f4b4c8"; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) x.fillRect(px + i * 8 + 2, py + j * 8 + 2, 2, 2);
    if (cy % 5 === 0) { x.fillStyle = "#fff0e0"; x.fillRect(px, py + 12, TS, 7); x.fillStyle = "#f4dcc4"; x.fillRect(px, py + 18, TS, 1); }
  } else { // a dollhouse wallpaper: soft stripes with little flowers, and a wooden rail every few rows
    const stripe = cx % 2 === 0;
    x.fillStyle = stripe ? "#f4e2d0" : "#ecd2c4"; x.fillRect(px, py, TS, TS);
    x.fillStyle = "rgba(200,140,150,.25)"; x.fillRect(px + 15, py, 2, TS);
    if ((cx + cy) % 2 === 0) { // a little flower
      const fx = px + 8 + (cy % 2) * 16, fy = py + 10;
      x.fillStyle = "#e8a0b4"; for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) x.fillRect(fx + dx - 1, fy + dy - 1, 2, 2);
      x.fillStyle = "#ffd23f"; x.fillRect(fx - 1, fy - 1, 2, 2);
      x.fillStyle = "#8ab870"; x.fillRect(fx + 2, fy + 3, 3, 1);
    }
    if (cy % 6 === 5) { x.fillStyle = "#a8724a"; x.fillRect(px, py + 22, TS, 5); x.fillStyle = "#c8946a"; x.fillRect(px, py + 22, TS, 1); x.fillStyle = "#6e4628"; x.fillRect(px, py + 27, TS, 1); }
  }
}

// a window in the dollhouse: a white frame with curtains, and the sky (the sun in only one of them)
function dollWindow(x, px, py, sun, up = 4) {
  const w = 2 * TS, h = 2 * TS;
  x.fillStyle = OL; x.fillRect(px - 2, py - 2, w + 4, h + 4);
  x.fillStyle = "#fff8f0"; x.fillRect(px, py, w, h);
  x.save(); x.beginPath(); x.rect(px + 4, py + 4, w - 8, h - 8); x.clip();
  windowView(x, px + 4, py + 4, w - 8, h - 8, up, hash(px, py), sun, "garden");
  x.restore();
  x.fillStyle = "#fff8f0"; x.fillRect(px + w / 2 - 1, py, 3, h); x.fillRect(px, py + h / 2 - 1, w, 3);
  for (const [cx2, dir] of [[px - 4, 1], [px + w + 4, -1]]) { // the curtains, tied back
    x.beginPath(); x.moveTo(cx2, py - 6); x.lineTo(cx2 + dir * 14, py - 6); x.quadraticCurveTo(cx2 + dir * 4, py + h * 0.45, cx2 + dir * 10, py + h + 4); x.lineTo(cx2, py + h + 4); x.closePath();
    outlined(x, "#e86a8a", 1.5);
    x.fillStyle = "#ff9cb4"; x.fillRect(cx2 + (dir > 0 ? 2 : -5), py - 4, 3, h);
  }
  x.fillStyle = OL; x.fillRect(px - 8, py - 9, w + 16, 4); x.fillStyle = "#c8946a"; x.fillRect(px - 7, py - 8, w + 14, 2);
}
// a picture in a gold frame: a little landscape, a heart or a portrait of a cat
function pictureFrame(x, px, py, k) {
  x.fillStyle = OL; x.fillRect(px - 1, py - 1, 30, 24);
  x.fillStyle = "#d8a83a"; x.fillRect(px, py, 28, 22);
  x.fillStyle = "#f4d470"; x.fillRect(px, py, 28, 2);
  x.fillStyle = "#fff8e8"; x.fillRect(px + 4, py + 4, 20, 14);
  if (k < 0.35) { x.fillStyle = "#9ad0ff"; x.fillRect(px + 4, py + 4, 20, 9); x.fillStyle = "#6ab05a"; x.beginPath(); x.ellipse(px + 14, py + 18, 12, 6, 0, Math.PI, 0); x.fill(); x.fillStyle = "#ffe066"; x.fillRect(px + 18, py + 6, 3, 3); }
  else if (k < 0.7) { x.fillStyle = "#e8344a"; x.beginPath(); x.arc(px + 11, py + 9, 3.5, 0, Math.PI * 2); x.arc(px + 17, py + 9, 3.5, 0, Math.PI * 2); x.fill(); x.beginPath(); x.moveTo(px + 7.5, py + 10); x.lineTo(px + 14, py + 16); x.lineTo(px + 20.5, py + 10); x.fill(); }
  else { x.fillStyle = "#f0a04a"; x.beginPath(); x.arc(px + 14, py + 12, 5, 0, Math.PI * 2); x.fill(); x.beginPath(); x.moveTo(px + 9, py + 10); x.lineTo(px + 10, py + 5); x.lineTo(px + 13, py + 8); x.moveTo(px + 19, py + 10); x.lineTo(px + 18, py + 5); x.lineTo(px + 15, py + 8); x.fill(); x.fillStyle = OL; x.fillRect(px + 11, py + 11, 1, 1); x.fillRect(px + 16, py + 11, 1, 1); }
  x.fillStyle = OL; x.fillRect(px + 13, py - 6, 2, 5);
}
// a round wall clock with a pendulum (the hands are still: the dollhouse is asleep)
function wallClock(x, mx, py) {
  rr(x, mx - 9, py + 14, 18, 26, 4); outlined(x, "#a8724a", 1.5);
  x.fillStyle = "#e4b474"; x.beginPath(); x.arc(mx, py + 34, 4, 0, Math.PI * 2); x.fill();
  x.fillStyle = OL; x.fillRect(mx, py + 18, 1, 14);
  x.beginPath(); x.arc(mx, py + 10, 11, 0, Math.PI * 2); outlined(x, "#fff8ee", 2);
  x.fillStyle = OL; x.fillRect(mx, py + 4, 1, 6); x.fillRect(mx, py + 10, 5, 1);
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; x.fillRect(Math.round(mx + Math.cos(a) * 8), Math.round(py + 10 + Math.sin(a) * 8), 1, 1); }
}
// a shelf in the sweet shop with glass jars full of sweets
function candyShelf(x, px, gy, cx, cy) {
  x.fillStyle = OL; x.fillRect(px + 2, gy, 2 * TS - 4, 5); x.fillRect(px + 8, gy + 4, 3, 7); x.fillRect(px + 2 * TS - 11, gy + 4, 3, 7);
  x.fillStyle = "#f0a8c0"; x.fillRect(px + 3, gy + 1, 2 * TS - 6, 3);
  x.fillStyle = "#ffe0ea"; x.fillRect(px + 3, gy + 1, 2 * TS - 6, 1);
  for (const [jx, k] of [[px + 16, 0], [px + 44, 1]]) sweetJar(x, jx, gy, hash(cx + k, cy, 23));
}
function sweetJar(x, mx, gy, k) {
  rr(x, mx - 8, gy - 20, 16, 20, 4); x.fillStyle = "rgba(220,240,255,.45)"; x.fill(); x.strokeStyle = OL; x.lineWidth = 1.5; x.stroke();
  for (let i = 0; i < 10; i++) { x.fillStyle = SPRINKLES[Math.floor(hash(mx, i, Math.round(k * 99)) * 5)]; x.beginPath(); x.arc(mx - 5 + (i % 4) * 3.4, gy - 3 - Math.floor(i / 4) * 4, 2, 0, Math.PI * 2); x.fill(); }
  x.fillStyle = OL; x.fillRect(mx - 7, gy - 24, 14, 5);
  x.fillStyle = k < 0.5 ? "#e8344a" : "#3a8ad8"; x.fillRect(mx - 6, gy - 23, 12, 3);
  x.fillStyle = "rgba(255,255,255,.7)"; x.fillRect(mx - 6, gy - 17, 2, 8);
}
// a garland of wrapped sweets hanging between two points under the ceiling
function sweetGarland(x, x0, x1, py) {
  x.strokeStyle = OL; x.lineWidth = 1.5; x.beginPath(); x.moveTo(x0, py); x.quadraticCurveTo((x0 + x1) / 2, py + 22, x1, py); x.stroke();
  for (let i = 1; i < 6; i++) {
    const t = i / 6, sx = x0 + (x1 - x0) * t, sy = py + 4 * 22 * t * (1 - t) * 0.5 + 6;
    const col = SPRINKLES[i % 5];
    x.beginPath(); x.moveTo(sx - 8, sy - 3); x.lineTo(sx - 4, sy); x.lineTo(sx - 8, sy + 3); x.closePath(); outlined(x, col, 1);
    x.beginPath(); x.moveTo(sx + 8, sy - 3); x.lineTo(sx + 4, sy); x.lineTo(sx + 8, sy + 3); x.closePath(); outlined(x, col, 1);
    x.beginPath(); x.ellipse(sx, sy, 4.5, 3.5, 0, 0, Math.PI * 2); outlined(x, col, 1.5);
    x.fillStyle = "rgba(255,255,255,.6)"; x.fillRect(sx - 2, sy - 2, 2, 1);
  }
}
// a string of little coloured lights between two points (the bulbs glow: room.anim "bulb")
function lightString(x, room, x0, x1, py, sag) {
  x.strokeStyle = OL; x.lineWidth = 1.5; x.beginPath(); x.moveTo(x0, py); x.quadraticCurveTo((x0 + x1) / 2, py + sag * 2, x1, py); x.stroke();
  const n = Math.max(3, Math.round((x1 - x0) / 18));
  for (let i = 1; i < n; i++) {
    const t = i / n, bx = x0 + (x1 - x0) * t, by = py + 4 * sag * t * (1 - t) + 3;
    room.anim.push({ k: "bulb", x: Math.round(bx), y: Math.round(by) + 6, c: ["#ff5a7a", "#ffd23f", "#5ac8ff", "#8ae06a"][i % 4], i });
  }
}

// ---------- on the ground ----------
function lollipop(x, lx, gy, k, s = 1) {
  const top = gy - Math.round((34 + k * 18) * s), r = Math.round((9 + k * 5) * s);
  x.fillStyle = OL; x.fillRect(lx - 2, top, 4, gy - top);
  x.fillStyle = "#fff8f0"; x.fillRect(lx - 1, top, 2, gy - top);
  x.beginPath(); x.arc(lx, top - r + 2, r, 0, Math.PI * 2); outlined(x, "#fff4fa", 2);
  const col = ["#ff5a8a", "#5ac8ff", "#ffc83a", "#8ae06a", "#c67aff"][Math.floor(k * 5) % 5];
  x.strokeStyle = col; x.lineWidth = Math.max(2, r / 3); x.beginPath();
  for (let a = 0; a < Math.PI * 5; a += 0.2) { const rr2 = (a / (Math.PI * 5)) * (r - 2); x.lineTo(lx + Math.cos(a) * rr2, top - r + 2 + Math.sin(a) * rr2); }
  x.stroke();
  x.fillStyle = "rgba(255,255,255,.7)"; x.fillRect(lx - r * 0.5, top - r * 1.4 + 2, 3, 2);
}
function candyCane(x, cx2, gy, k) {
  const h = 22 + Math.round(k * 10), dir = k < 0.5 ? 1 : -1;
  x.lineCap = "round";
  const path = () => { x.beginPath(); x.moveTo(cx2, gy); x.lineTo(cx2, gy - h); x.arc(cx2 + dir * 5, gy - h, 5, Math.PI, dir > 0 ? 0 : Math.PI * 2, dir < 0); };
  path(); x.strokeStyle = OL; x.lineWidth = 7; x.stroke();
  path(); x.strokeStyle = "#fff8f4"; x.lineWidth = 4; x.stroke();
  x.setLineDash([3, 4]); path(); x.strokeStyle = "#e8344a"; x.lineWidth = 4; x.stroke(); x.setLineDash([]);
  x.lineCap = "butt";
}
function gumdrops(x, gx, gy, k) {
  for (const [dx, r, i] of [[-7, 6, 0], [5, 7, 1], [-1, 5, 2]]) {
    const col = ["#ff5a7a", "#8ae06a", "#ffd23f", "#c67aff", "#5ac8ff"][(Math.floor(k * 5) + i) % 5], by = gy - (i === 2 ? 6 : 0);
    x.beginPath(); x.ellipse(gx + dx, by, r, r + 2, 0, Math.PI, 0); x.closePath(); outlined(x, col, 1.5);
    x.fillStyle = "rgba(255,255,255,.75)"; for (let j = 0; j < 3; j++) x.fillRect(gx + dx - 3 + j * 2, by - r + 1 + (j % 2) * 3, 1, 1);
  }
}
function cupcake(x, mx, gy, k) {
  x.beginPath(); x.moveTo(mx - 8, gy - 11); x.lineTo(mx + 8, gy - 11); x.lineTo(mx + 6, gy); x.lineTo(mx - 6, gy); x.closePath(); outlined(x, k < 0.5 ? "#5ac8ff" : "#ffc83a", 1.5);
  x.fillStyle = "rgba(0,0,0,.18)"; for (let i = -5; i <= 5; i += 3) x.fillRect(mx + i, gy - 10, 1, 9);
  for (const [dx, dy, r] of [[-5, -13, 5], [5, -13, 5], [0, -17, 6]]) { x.beginPath(); x.arc(mx + dx, gy + dy, r, 0, Math.PI * 2); outlined(x, k < 0.5 ? "#ffd0e4" : "#fff4fa", 1.5); }
  x.fillStyle = "#e8344a"; x.beginPath(); x.arc(mx, gy - 24, 3, 0, Math.PI * 2); x.fill();
  for (let i = 0; i < 5; i++) { x.fillStyle = SPRINKLES[i]; x.fillRect(mx - 6 + i * 3, gy - 14 - (i % 2) * 4, 2, 1); }
}
function swirlShroom(x, mx, gy) { // a candy mushroom with a peppermint swirl cap
  x.fillStyle = OL; x.fillRect(mx - 4, gy - 10, 8, 10); x.fillStyle = "#fff4e6"; x.fillRect(mx - 3, gy - 9, 6, 9);
  x.beginPath(); x.ellipse(mx, gy - 10, 11, 9, 0, Math.PI, 0); x.closePath(); outlined(x, "#ffffff");
  x.save(); x.beginPath(); x.ellipse(mx, gy - 10, 10, 8, 0, Math.PI, 0); x.clip();
  x.fillStyle = "#e8344a"; for (let a = 0; a < 6; a++) { x.beginPath(); x.moveTo(mx, gy - 10); x.arc(mx, gy - 10, 12, Math.PI + a * Math.PI / 3, Math.PI + a * Math.PI / 3 + 0.4); x.fill(); }
  x.restore();
}
function lampPost(x, room, mx, gy) { // a lamp post at the fair, its lamp lit
  x.fillStyle = OL; x.fillRect(mx - 2, gy - 52, 5, 52); x.fillRect(mx - 6, gy - 4, 13, 4);
  x.fillStyle = "#3a3f5a"; x.fillRect(mx - 1, gy - 51, 3, 50);
  x.fillStyle = OL; x.beginPath(); x.moveTo(mx - 7, gy - 52); x.lineTo(mx + 8, gy - 52); x.lineTo(mx + 5, gy - 64); x.lineTo(mx - 4, gy - 64); x.closePath(); x.fill();
  x.fillStyle = "#ffe6a0"; x.fillRect(mx - 4, gy - 62, 9, 9);
  x.fillStyle = OL; x.fillRect(mx - 6, gy - 67, 13, 3);
  room.anim.push({ k: "glow", x: mx + 0.5, y: gy - 58, warm: true });
}
function balloons(x, bx, gy, k) {
  const tie = [bx, gy - 14];
  x.fillStyle = OL; x.fillRect(bx - 3, gy - 14, 6, 14); x.fillStyle = "#c8946a"; x.fillRect(bx - 2, gy - 13, 4, 12); // a little post
  for (const [dx, dy, col] of [[-9, -44, "#e8344a"], [0, -52, "#5ac8ff"], [9, -44, "#ffc83a"]].slice(0, 2 + Math.floor(k * 2))) {
    x.strokeStyle = OL; x.lineWidth = 1; x.beginPath(); x.moveTo(tie[0], tie[1]); x.quadraticCurveTo(bx + dx * 0.5, gy - 28, bx + dx, gy + dy + 9); x.stroke();
    x.beginPath(); x.ellipse(bx + dx, gy + dy, 7, 9, 0, 0, Math.PI * 2); outlined(x, col, 1.5);
    x.fillStyle = "rgba(255,255,255,.6)"; x.fillRect(bx + dx - 4, gy + dy - 5, 2, 3);
  }
}
function popcorn(x, mx, gy) {
  x.beginPath(); x.moveTo(mx - 7, gy - 16); x.lineTo(mx + 7, gy - 16); x.lineTo(mx + 5, gy); x.lineTo(mx - 5, gy); x.closePath(); outlined(x, "#ffffff", 1.5);
  x.fillStyle = "#e8344a"; x.fillRect(mx - 5, gy - 15, 3, 15); x.fillRect(mx + 2, gy - 15, 3, 15);
  for (const [dx, dy] of [[-5, -18], [0, -20], [5, -18], [-2, -22], [3, -23]]) { x.beginPath(); x.arc(mx + dx, gy + dy, 3, 0, Math.PI * 2); outlined(x, "#fff4c8", 1); }
}
function toySoldier(x, mx, gy) {
  x.fillStyle = OL; x.fillRect(mx - 5, gy - 26, 10, 26);
  x.fillStyle = "#2a2a3a"; x.fillRect(mx - 4, gy - 7, 8, 7); // boots and trousers
  x.fillStyle = "#3a5ab8"; x.fillRect(mx - 4, gy - 10, 8, 4);
  x.fillStyle = "#e0463c"; x.fillRect(mx - 4, gy - 17, 8, 7);
  x.fillStyle = "#ffd23f"; x.fillRect(mx - 1, gy - 17, 2, 7);
  x.fillStyle = "#f4c8a0"; x.fillRect(mx - 3, gy - 21, 6, 4);
  x.fillStyle = "#1a1a2a"; x.fillRect(mx - 4, gy - 30, 8, 9); x.fillStyle = OL; x.fillRect(mx - 5, gy - 31, 10, 1);
  x.fillStyle = OL; x.fillRect(mx + 5, gy - 24, 2, 14);
}
function spinTop(x, mx, gy, k) {
  x.beginPath(); x.moveTo(mx, gy); x.lineTo(mx - 10, gy - 9); x.quadraticCurveTo(mx, gy - 18, mx + 10, gy - 9); x.closePath(); outlined(x, k < 0.5 ? "#c67aff" : "#4cb84a", 1.5);
  x.fillStyle = "#ffffff"; x.fillRect(mx - 9, gy - 10, 18, 2);
  x.fillStyle = OL; x.fillRect(mx - 1, gy - 19, 2, 5);
}
function rockingHorse(x, mx, gy) {
  x.strokeStyle = OL; x.lineWidth = 4; x.beginPath(); x.arc(mx, gy - 30, 30, Math.PI * 0.3, Math.PI * 0.7); x.stroke();
  x.strokeStyle = "#c8443a"; x.lineWidth = 2; x.stroke();
  x.fillStyle = OL; x.fillRect(mx - 9, gy - 16, 3, 11); x.fillRect(mx + 6, gy - 16, 3, 11);
  rr(x, mx - 12, gy - 24, 24, 10, 4); outlined(x, "#f4f0e8", 1.5);
  x.beginPath(); x.moveTo(mx + 8, gy - 22); x.lineTo(mx + 12, gy - 34); x.lineTo(mx + 19, gy - 31); x.lineTo(mx + 16, gy - 24); x.closePath(); outlined(x, "#f4f0e8", 1.5);
  x.fillStyle = "#3a8ad8"; x.fillRect(mx - 4, gy - 25, 8, 4); x.fillStyle = "#a8724a"; x.fillRect(mx + 9, gy - 36, 3, 8); x.fillRect(mx - 14, gy - 22, 3, 6);
  x.fillStyle = OL; x.fillRect(mx + 15, gy - 31, 1, 1);
}

// ---------- big things behind the path ----------
// The candy woods: giant lollipops and candy canes standing in rows behind the path, paler the further away
function bigLolly(x, mx, gy, H, k, far) {
  const to = far ? "#f4d8ec" : "#f8e4f0", f = far ? 0.55 : 0.3, c = (col) => haze(col, f, to);
  const r = Math.round(H * 0.22);
  x.fillStyle = c("#f4ece4"); x.fillRect(Math.round(mx - 3), Math.round(gy - H + r), 6, Math.round(H - r));
  x.fillStyle = c("#fff8f4"); x.beginPath(); x.arc(mx, gy - H, r, 0, Math.PI * 2); x.fill();
  x.strokeStyle = c(["#ff5a8a", "#5ac8ff", "#ffc83a", "#8ae06a", "#c67aff"][Math.floor(k * 5) % 5]); x.lineWidth = Math.max(3, r / 3); x.beginPath();
  for (let a = 0; a < Math.PI * 5; a += 0.15) { const rr2 = (a / (Math.PI * 5)) * (r - 2); x.lineTo(mx + Math.cos(a) * rr2, gy - H + Math.sin(a) * rr2); }
  x.stroke();
}
function bigCane(x, mx, gy, H, k, far) {
  const to = far ? "#f4d8ec" : "#f8e4f0", f = far ? 0.55 : 0.3, dir = k < 0.5 ? 1 : -1, r = 12;
  const path = () => { x.beginPath(); x.moveTo(mx, gy); x.lineTo(mx, gy - H); x.arc(mx + dir * r, gy - H, r, Math.PI, dir > 0 ? 0 : Math.PI * 2, dir < 0); };
  path(); x.strokeStyle = haze("#fff8f4", f, to); x.lineWidth = 9; x.stroke();
  x.setLineDash([6, 7]); path(); x.strokeStyle = haze("#e8344a", f, to); x.stroke(); x.setLineDash([]);
}
// The funfair: a big wheel with little cabins, a merry-go-round under a striped roof and the big top
function ferrisWheel(x, room, mx, gy, s) {
  const R2 = Math.round(120 * s), hub = [mx, gy - R2 - 26 * s], c = (col) => haze(col, 0.22, "#6a4a8a");
  x.strokeStyle = c("#3a3f6a"); x.lineWidth = 6;
  x.beginPath(); x.moveTo(mx - R2 * 0.55, gy); x.lineTo(hub[0], hub[1]); x.lineTo(mx + R2 * 0.55, gy); x.stroke();
  x.strokeStyle = c("#dcd4f0"); x.lineWidth = 3; x.beginPath(); x.arc(hub[0], hub[1], R2, 0, Math.PI * 2); x.stroke();
  x.lineWidth = 1.5; x.beginPath(); x.arc(hub[0], hub[1], R2 - 10, 0, Math.PI * 2); x.stroke();
  x.beginPath(); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; x.moveTo(hub[0], hub[1]); x.lineTo(hub[0] + Math.cos(a) * R2, hub[1] + Math.sin(a) * R2); } x.stroke();
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4 + 0.2, gx = hub[0] + Math.cos(a) * R2, gyy = hub[1] + Math.sin(a) * R2;
    x.strokeStyle = c("#3a3f6a"); x.lineWidth = 1.5; x.beginPath(); x.moveTo(gx, gyy); x.lineTo(gx, gyy + 6); x.stroke();
    rr(x, gx - 9, gyy + 6, 18, 13, 4); x.fillStyle = c(["#e8344a", "#ffc83a", "#5ac8ff", "#8ae06a"][i % 4]); x.fill();
    x.fillStyle = c("#ffe6a0"); x.fillRect(gx - 6, gyy + 9, 12, 4);
  }
  x.fillStyle = c("#ffd23f"); x.beginPath(); x.arc(hub[0], hub[1], 7, 0, Math.PI * 2); x.fill();
  for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12; room.anim.push({ k: "bulb", x: Math.round(hub[0] + Math.cos(a) * R2), y: Math.round(hub[1] + Math.sin(a) * R2) + 6, c: i % 2 ? "#ffe066" : "#ff8ab0", i }); }
}
function carousel(x, room, mx, gy, s) {
  const w = Math.round(90 * s), c = (col) => haze(col, 0.18, "#6a4a8a");
  x.fillStyle = c("#c8b4e0"); x.fillRect(mx - w, gy - 8, w * 2, 8);
  for (let i = -3; i <= 3; i++) { // poles, with horses on some of them
    const px = mx + i * w / 3.5;
    x.fillStyle = c("#ffd23f"); x.fillRect(px - 1.5, gy - 70 * s, 3, 62 * s);
    if (i % 2 === 0) { x.fillStyle = c("#ffffff"); rr(x, px - 11, gy - 40 * s, 22, 10, 4); x.fill(); x.fillRect(px + 6, gy - 48 * s, 6, 10); x.fillStyle = c("#e8344a"); x.fillRect(px - 3, gy - 41 * s, 6, 3); }
  }
  x.fillStyle = c("#e8344a"); x.beginPath(); x.moveTo(mx - w - 8, gy - 70 * s); x.lineTo(mx, gy - 104 * s); x.lineTo(mx + w + 8, gy - 70 * s); x.closePath(); x.fill();
  x.save(); x.beginPath(); x.moveTo(mx - w - 8, gy - 70 * s); x.lineTo(mx, gy - 104 * s); x.lineTo(mx + w + 8, gy - 70 * s); x.closePath(); x.clip();
  x.fillStyle = c("#fff4e6"); for (let i = -6; i < 6; i += 2) { x.beginPath(); x.moveTo(mx, gy - 104 * s); x.lineTo(mx + i * (w + 8) / 6, gy - 70 * s); x.lineTo(mx + (i + 1) * (w + 8) / 6, gy - 70 * s); x.closePath(); x.fill(); }
  x.restore();
  x.fillStyle = c("#ffd23f"); x.fillRect(mx - w - 8, gy - 72 * s, (w + 8) * 2, 6);
  for (let i = 0; i < 12; i++) { const k = (i + 0.5) / 12; room.anim.push({ k: "bulb", x: Math.round(mx - w - 8 + k * (w + 8) * 2), y: Math.round(gy - 69 * s) + 6, c: i % 2 ? "#ffe066" : "#ffffff", i }); }
  x.fillStyle = c("#ffd23f"); x.beginPath(); x.arc(mx, gy - 106 * s, 4, 0, Math.PI * 2); x.fill();
}
function bigTop(x, room, mx, gy, s) {
  const w = Math.round(110 * s), h = Math.round(120 * s), c = (col) => haze(col, 0.2, "#6a4a8a");
  const shape = () => { x.beginPath(); x.moveTo(mx - w, gy); x.lineTo(mx - w, gy - h * 0.45); x.quadraticCurveTo(mx - w * 0.4, gy - h * 0.6, mx, gy - h); x.quadraticCurveTo(mx + w * 0.4, gy - h * 0.6, mx + w, gy - h * 0.45); x.lineTo(mx + w, gy); x.closePath(); };
  shape(); x.fillStyle = c("#fff4e6"); x.fill();
  x.save(); shape(); x.clip();
  x.fillStyle = c("#e8344a"); for (let i = -5; i <= 5; i += 2) { x.beginPath(); x.moveTo(mx, gy - h); x.lineTo(mx + i * w / 5, gy); x.lineTo(mx + (i + 1) * w / 5, gy); x.closePath(); x.fill(); }
  x.fillStyle = c("#3a2a4a"); x.beginPath(); x.moveTo(mx - 14 * s, gy); x.lineTo(mx, gy - 34 * s); x.lineTo(mx + 14 * s, gy); x.closePath(); x.fill();
  x.restore();
  x.fillStyle = c("#3a3f6a"); x.fillRect(mx - 1, gy - h - 18, 2, 18);
  x.fillStyle = c("#ffd23f"); x.beginPath(); x.moveTo(mx + 1, gy - h - 18); x.lineTo(mx + 16, gy - h - 13); x.lineTo(mx + 1, gy - h - 8); x.closePath(); x.fill();
}

// ---------- the sky and the far landscape ----------
// The far landscape of an Amber Lands room with a scene: a misty forest of tall trees, the ruins of an old city
// with its aqueduct, the observatory's domes and dishes on a hill at night, and the marsh lake with its reed beds.
// Returns the colour that fills the view below the near layer.
function sceneLayer(x, scene, which, W, H, wave) {
  const blob = (bx, by, r, col) => { x.fillStyle = col; x.beginPath(); x.arc(bx, by, r, 0, Math.PI * 2); x.fill(); };
  const hill = (base, amp, col, a = 70) => { x.fillStyle = col; x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= W; i += 8) x.lineTo(i, base + wave(i, a, amp, 31)); x.lineTo(W, H); x.closePath(); x.fill(); };
  const mist = (y, h, a) => { const gr = x.createLinearGradient(0, y - h, 0, y + h); gr.addColorStop(0, "rgba(236,224,210,0)"); gr.addColorStop(0.5, `rgba(236,224,210,${a})`); gr.addColorStop(1, "rgba(236,224,210,0)"); x.fillStyle = gr; x.fillRect(0, y - h, W, h * 2); };
  if (scene === "forest") {
    if (which === 0) {
      hill(150, 18, "#a8969c");
      for (let i = 0; i < 46; i++) { const tx = (i * 17 + 5) % W, ty = 150 + wave(tx, 70, 18, 31); x.fillStyle = "#a08890"; x.fillRect(tx - 1, ty - 34, 3, 36); blob(tx, ty - 40, 10 + i % 4, i % 2 ? "#b39aa0" : "#a98e92"); }
      mist(170, 30, 0.6);
    } else if (which === 1) {
      hill(175, 14, "#b0704e");
      for (let i = 0; i < 38; i++) {
        const tx = (i * 41 + 13) % W, ty = 182 + wave(tx, 70, 14, 31), th = 50 + (i * 13) % 44;
        x.fillStyle = "#6e4a38"; x.fillRect(tx - 3, ty - th, 6, th + 4);
        const col = ["#c0703f", "#d89a52", "#a85a38", "#cfa048"][i % 4];
        blob(tx, ty - th - 6, 15 + i % 5, col); blob(tx - 11, ty - th + 4, 11, col); blob(tx + 11, ty - th + 3, 12, col);
      }
      mist(190, 26, 0.55);
    } else {
      for (let i = 0; i < 11; i++) { // tall trunks close by, their crowns high above
        const tx = (i * 71 + 30) % W, w = 16 + (i * 7) % 12, top = 30 + (i * 37) % 60;
        x.fillStyle = "#5b3a2a"; x.fillRect(tx - w / 2, top, w, H - top);
        x.fillStyle = "#74503a"; x.fillRect(tx - w / 2 + 3, top + 10, 3, H - top - 10);
        const col = ["#8a4a2c", "#a3622f", "#8f5a2a"][i % 3];
        blob(tx, top, 30, col); blob(tx - 24, top + 12, 22, col); blob(tx + 24, top + 10, 24, col);
        blob(tx - 4, top - 6, 16, ["#b5723a", "#c98b3e", "#b67a38"][i % 3]);
      }
      hill(232, 6, "#6d4532", 40);
      mist(228, 30, 0.6);
      return "#6d4532";
    }
  } else if (scene === "ruins") {
    if (which === 0) {
      hill(160, 18, "#a8969c");
      for (const rx of [120, 410, 640]) { // a far ruined citadel
        const ry = 160 + wave(rx, 70, 18, 31);
        x.fillStyle = "#9c8c92"; x.fillRect(rx - 40, ry - 40, 80, 42); x.fillRect(rx - 52, ry - 66, 18, 68); x.fillRect(rx + 28, ry - 54, 16, 56);
        x.fillStyle = "#a8969c"; x.fillRect(rx - 10, ry - 44, 16, 12); x.fillRect(rx + 32, ry - 58, 6, 8);
      }
      mist(176, 28, 0.5);
    } else if (which === 1) {
      hill(185, 16, "#b86746");
      const deck = 122;
      x.fillStyle = "#a39380";
      for (let i = 0; i < 16; i++) { // the old aqueduct, broken in two places
        const ax = i * 48;
        if (i === 5 || i === 6 || i === 12) continue;
        x.fillRect(ax, deck + 12, 12, H - deck);
        if (i !== 4 && i !== 11) { x.fillRect(ax, deck, 48, 14); x.beginPath(); x.moveTo(ax + 12, deck + 14); x.arc(ax + 30, deck + 32, 18, Math.PI, 0, true); x.lineTo(ax + 48, deck + 14); x.closePath(); x.fill(); }
      }
      x.fillStyle = "#bfae96"; for (let i = 0; i < 16; i++) if (![4, 5, 6, 11, 12].includes(i)) x.fillRect(i * 48, deck, 48, 3);
      x.fillStyle = "#b86746"; x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= W; i += 8) x.lineTo(i, 205 + wave(i, 60, 10, 23)); x.lineTo(W, H); x.fill();
      mist(205, 22, 0.45);
    } else {
      hill(228, 8, "#734834", 45);
      for (const [rx, h, broken] of [[60, 150, 1], [230, 120, 0], [300, 120, 0], [520, 170, 1], [690, 110, 1]]) {
        const top = 232 - h;
        x.fillStyle = "#8a7c6c"; x.fillRect(rx - 13, top, 26, h); x.fillRect(rx - 20, 222, 40, 12);
        x.fillStyle = "#a39380"; x.fillRect(rx - 10, top, 5, h);
        x.fillStyle = "#6f6355"; x.fillRect(rx + 2, top, 2, h); for (let y = top + 26; y < 222; y += 30) x.fillRect(rx - 13, y, 26, 2);
        if (!broken) { x.fillStyle = "#8a7c6c"; x.fillRect(rx - 20, top - 10, 40, 10); }
        else { x.fillStyle = "#c9b1a4"; x.beginPath(); x.moveTo(rx - 14, top - 1); x.lineTo(rx - 4, top + 10); x.lineTo(rx + 4, top + 3); x.lineTo(rx + 14, top + 14); x.lineTo(rx + 14, top - 1); x.fill(); }
      }
      x.fillStyle = "#8a7c6c"; x.beginPath(); x.moveTo(214, 102); x.lineTo(265, 70); x.lineTo(316, 102); x.closePath(); x.fill(); // a temple's gable on two columns
      x.fillRect(210, 100, 110, 12); x.fillStyle = "#6f6355"; x.fillRect(210, 110, 110, 2);
      x.fillStyle = "#8a7c6c"; for (let i = 0; i < 6; i++) x.fillRect(560 + i * 34, 230 - (i % 3) * 8 - 10, 30, 10 + (i % 3) * 8); // a tumbled wall
      return "#734834";
    }
  } else if (scene === "observatory") {
    if (which === 0) {
      x.fillStyle = "#232655"; x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= W; i += 40) x.lineTo(i, 120 + Math.abs(wave(i, 60, 40, 19))); x.lineTo(W, H); x.fill();
    } else if (which === 1) {
      x.fillStyle = "#1a1c44"; x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= W; i += 8) x.lineTo(i, 170 + wave(i, 90, 16, 37)); x.lineTo(W, H); x.fill();
      for (const [dx, r] of [[150, 40], [270, 26], [560, 34]]) { // domes on the hill, their slits glowing
        const gy = 170 + wave(dx, 90, 16, 37);
        x.fillStyle = "#2a2d5c"; x.fillRect(dx - r, gy - r * 0.9, r * 2, r * 0.9 + 4);
        x.fillStyle = "#4a4e86"; x.beginPath(); x.arc(dx, gy - r * 0.9, r, Math.PI, 0); x.fill();
        x.fillStyle = "#ffcf6a"; x.save(); x.beginPath(); x.arc(dx, gy - r * 0.9, r, Math.PI, 0); x.clip(); x.translate(dx, gy - r * 0.9); x.rotate(0.3); x.fillRect(-4, -r, 8, r); x.restore();
        x.fillStyle = "#ffcf6a"; x.fillRect(dx - r * 0.6, gy - r * 0.5, 4, 6); x.fillRect(dx + r * 0.5, gy - r * 0.5, 4, 6);
      }
      for (const dx of [380, 440, 690]) { // a row of radio dishes
        const gy = 170 + wave(dx, 90, 16, 37);
        x.strokeStyle = "#3e4276"; x.lineWidth = 2; x.beginPath(); x.moveTo(dx - 9, gy); x.lineTo(dx, gy - 26); x.lineTo(dx + 9, gy); x.stroke();
        x.save(); x.translate(dx, gy - 26); x.rotate(-0.5); x.fillStyle = "#6a70a8"; x.beginPath(); x.ellipse(0, -3, 20, 7, 0, 0, Math.PI); x.fill();
        x.fillStyle = "#8a90c4"; x.beginPath(); x.ellipse(0, -3, 20, 4, 0, 0, Math.PI * 2); x.fill(); x.restore();
        x.fillStyle = "#ff5a4a"; x.fillRect(dx + 9, gy - 50, 2, 2);
      }
    } else {
      x.fillStyle = "#121430"; x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= W; i += 8) x.lineTo(i, 222 + wave(i, 50, 8, 17)); x.lineTo(W, H); x.fill();
      for (let i = 0; i < 9; i++) { const tx = (i * 89 + 40) % W, ty = 226 + wave(tx, 50, 8, 17); x.fillStyle = "#16193a"; x.beginPath(); x.ellipse(tx, ty - 26, 9, 30, 0, 0, Math.PI * 2); x.fill(); } // cypresses
      x.save(); x.translate(330, 200); x.rotate(-0.6); x.fillStyle = "#1e2150"; x.beginPath(); x.ellipse(0, -4, 40, 14, 0, 0, Math.PI); x.fill(); x.fillStyle = "#2a2e66"; x.beginPath(); x.ellipse(0, -4, 40, 8, 0, 0, Math.PI * 2); x.fill(); x.restore();
      x.fillStyle = "#1e2150"; x.beginPath(); x.moveTo(316, 236); x.lineTo(330, 200); x.lineTo(344, 236); x.fill();
      return "#121430";
    }
  } else if (scene === "marsh") {
    if (which === 0) {
      hill(150, 14, "#a8969c");
      for (const wx of [90, 330, 600]) { const wy = 150 + wave(wx, 70, 14, 31); blob(wx, wy - 18, 22, "#9c9a8c"); x.fillStyle = "#9c9a8c"; for (let k = -20; k <= 20; k += 5) x.fillRect(wx + k, wy - 18, 2, 18 + Math.abs(k) * 0.2); }
      mist(160, 24, 0.5);
    } else if (which === 1) { // the wide lake, with reed islands and lily pads
      x.fillStyle = "#9eb0b0"; x.fillRect(0, 178, W, H - 178);
      x.fillStyle = "#b9c8c4"; for (let i = 0; i < 40; i++) x.fillRect((i * 97 + 13) % W, 184 + (i * 31) % 100, 16 + (i % 3) * 8, 1);
      for (const [ix, iw] of [[70, 110], [300, 70], [500, 150], [720, 60]]) {
        x.fillStyle = "#7a7a50"; x.beginPath(); x.ellipse(ix, 180, iw / 2, 6, 0, 0, Math.PI * 2); x.fill();
        x.strokeStyle = "#8a8a52"; x.lineWidth = 2; x.beginPath();
        for (let k = -iw / 2 + 4; k < iw / 2 - 4; k += 4) { x.moveTo(ix + k, 180); x.lineTo(ix + k + 2, 180 - 12 - ((k * 7) % 11)); }
        x.stroke();
        x.fillStyle = "rgba(122,122,80,.35)"; x.fillRect(ix - iw / 2 + 6, 186, iw - 12, 8);
      }
      for (let i = 0; i < 22; i++) { const lx = (i * 67 + 31) % W, ly = 200 + (i * 41) % 80; x.fillStyle = i % 3 ? "#6f9a48" : "#8ab258"; x.beginPath(); x.ellipse(lx, ly, 8 + i % 3, 3, 0, 0.3, Math.PI * 2); x.lineTo(lx, ly); x.fill(); if (i % 5 === 0) blob(lx + 3, ly - 2, 2, "#f2c4d8"); }
      mist(182, 20, 0.5);
    } else {
      x.fillStyle = "#71888a"; x.fillRect(0, 232, W, H - 232);
      for (let i = 0; i < 120; i++) { // a near reed bed
        const rx = (i * 6.4 + (i % 7) * 3) % W, top = 160 + ((i * 37) % 60), lean = ((i * 13) % 9) - 4;
        x.strokeStyle = i % 4 === 0 ? "#8a7a46" : i % 2 ? "#5e6e34" : "#6a7c3a"; x.lineWidth = 2;
        x.beginPath(); x.moveTo(rx, 240); x.quadraticCurveTo(rx + lean * 0.3, (240 + top) / 2, rx + lean, top); x.stroke();
        if (i % 6 === 0) { x.fillStyle = "#5a3820"; x.fillRect(rx + lean - 2, top + 2, 4, 10); }
      }
      x.fillStyle = "#5e7476"; x.fillRect(0, 240, W, H - 240);
      return "#4f6466";
    }
  }
}

// The candy woods far away: mountains of ice cream, hills of mint with lollipop trees and gingerbread houses, and
// near hills of pink frosting with gumdrops
function sweetLayer(x, which, W, H, wave) {
  const blob = (bx, by, r, col) => { x.fillStyle = col; x.beginPath(); x.arc(bx, by, r, 0, Math.PI * 2); x.fill(); };
  if (which === 0) {
    for (let i = 0; i < 7; i++) { // scoops of ice cream as mountains, with drips running down
      const mx = (i * 131 + 40) % W, my = 150 + (i % 3) * 14, r = 56 + (i % 3) * 16, col = ["#f4c4dc", "#cfeedd", "#fff0b8", "#e4d0f4"][i % 4];
      for (const off of [-W, 0, W]) {
        blob(mx + off, my, r, col);
        x.fillStyle = col; for (let k = -3; k <= 3; k++) { x.fillRect(mx + off + k * r / 4 - 4, my, 8, 18 + ((i + k) * 7) % 16); x.beginPath(); x.arc(mx + off + k * r / 4, my + 18 + ((i + k) * 7) % 16, 4, 0, Math.PI * 2); x.fill(); }
        blob(mx + off - r * 0.3, my - r * 0.35, r * 0.25, "rgba(255,255,255,.35)");
      }
    }
    x.fillStyle = "#e8c8e8"; x.fillRect(0, 196, W, H - 196);
  } else if (which === 1) {
    x.fillStyle = "#a8e4c0"; x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= W; i += 8) x.lineTo(i, 182 + wave(i, 80, 16, 29)); x.lineTo(W, H); x.fill();
    for (let i = 0; i < 22; i++) { // lollipop trees
      const tx = (i * 37 + 11) % W, ty = 186 + wave(tx, 80, 16, 29);
      x.fillStyle = "#fff4ee"; x.fillRect(tx - 1, ty - 26, 3, 28);
      blob(tx, ty - 30, 8 + i % 3, ["#ff7aa8", "#ffd23f", "#7ac8ff", "#b08aff"][i % 4]);
      blob(tx - 2, ty - 32, 3, "rgba(255,255,255,.5)");
    }
    for (const hx of [150, 470]) { // gingerbread houses with icing on their roofs
      const hy = 188 + wave(hx, 80, 16, 29);
      x.fillStyle = "#c8844a"; x.fillRect(hx - 16, hy - 22, 32, 24);
      x.fillStyle = "#fff8fc"; x.beginPath(); x.moveTo(hx - 21, hy - 20); x.lineTo(hx, hy - 38); x.lineTo(hx + 21, hy - 20); x.closePath(); x.fill();
      x.fillStyle = "#e8344a"; x.beginPath(); x.moveTo(hx - 17, hy - 21); x.lineTo(hx, hy - 34); x.lineTo(hx + 17, hy - 21); x.closePath(); x.fill();
      x.fillStyle = "#ffe08a"; x.fillRect(hx - 10, hy - 14, 6, 6); x.fillStyle = "#7a4426"; x.fillRect(hx + 3, hy - 12, 7, 14);
    }
  } else {
    x.fillStyle = "#f6b4d0"; x.beginPath(); x.moveTo(0, H);
    for (let i = 0; i <= W; i += 6) x.lineTo(i, 224 + Math.sin(i / 23) * 8 + Math.sin(i / 57) * 10);
    x.lineTo(W, H); x.fill();
    x.fillStyle = "#ffd8e8"; for (let i = 0; i <= W; i += 6) x.fillRect(i, 224 + Math.sin(i / 23) * 8 + Math.sin(i / 57) * 10, 6, 3);
    for (let i = 0; i < 30; i++) { const gx = (i * 53 + 17) % W, gy = 232 + Math.sin(gx / 23) * 8 + Math.sin(gx / 57) * 10; x.fillStyle = ["#ff5a7a", "#8ae06a", "#ffd23f", "#c67aff", "#5ac8ff"][i % 5]; x.beginPath(); x.ellipse(gx, gy, 6, 7, 0, Math.PI, 0); x.fill(); }
    x.fillStyle = "#f4a8c8"; x.fillRect(0, 246, W, H - 246);
    return "#f4a8c8";
  }
}
// The funfair at dusk far away: a roller coaster and a big wheel on the hills, tents with lights, and a near hedge
function fairLayer(x, which, W, H, wave) {
  if (which === 0) {
    x.fillStyle = "#3a2a62"; x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= W; i += 8) x.lineTo(i, 170 + wave(i, 90, 14, 37)); x.lineTo(W, H); x.fill();
    x.strokeStyle = "#4e3a7e"; x.lineWidth = 3; x.beginPath(); // the roller coaster
    for (let i = 0; i <= 360; i += 6) x.lineTo(60 + i, 120 + Math.sin(i / 40) * 36 + Math.sin(i / 17) * 8);
    x.stroke(); x.lineWidth = 1.5; x.beginPath();
    for (let i = 0; i <= 360; i += 24) { const y0 = 120 + Math.sin(i / 40) * 36 + Math.sin(i / 17) * 8; x.moveTo(60 + i, y0); x.lineTo(60 + i, 175); }
    x.stroke();
    const wx = 560, wy = 108, r = 56; // the far big wheel, its lights twinkling (drawn once: a few lit)
    x.strokeStyle = "#5a4690"; x.lineWidth = 2; x.beginPath(); x.arc(wx, wy, r, 0, Math.PI * 2); x.stroke();
    x.beginPath(); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; x.moveTo(wx, wy); x.lineTo(wx + Math.cos(a) * r, wy + Math.sin(a) * r); } x.moveTo(wx - 28, 172); x.lineTo(wx, wy); x.lineTo(wx + 28, 172); x.stroke();
    for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12; x.fillStyle = i % 3 ? "#ffe08a" : "#ff8ab0"; x.fillRect(Math.round(wx + Math.cos(a) * r) - 1, Math.round(wy + Math.sin(a) * r) - 1, 2, 2); }
  } else if (which === 1) {
    x.fillStyle = "#2a1e4a"; x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= W; i += 8) x.lineTo(i, 200 + wave(i, 70, 8, 23)); x.lineTo(W, H); x.fill();
    for (let i = 0; i < 6; i++) { // striped tents
      const tx = (i * 131 + 50) % W, ty = 204 + wave(tx, 70, 8, 23), w = 30 + (i % 3) * 8, h = 36 + (i % 2) * 12;
      x.fillStyle = "#6a3a7a"; x.beginPath(); x.moveTo(tx - w, ty); x.lineTo(tx - w, ty - h * 0.4); x.lineTo(tx, ty - h); x.lineTo(tx + w, ty - h * 0.4); x.lineTo(tx + w, ty); x.closePath(); x.fill();
      x.fillStyle = "#8a4a8a"; for (let k = -3; k < 3; k += 2) { x.beginPath(); x.moveTo(tx, ty - h); x.lineTo(tx + k * w / 3, ty); x.lineTo(tx + (k + 1) * w / 3, ty); x.closePath(); x.fill(); }
      x.fillStyle = "#ffd23f"; x.fillRect(tx - 1, ty - h - 8, 2, 8);
    }
    for (let i = 0; i < W; i += 14) { const y0 = 176 + Math.abs(Math.sin(i / 70)) * 14; x.fillStyle = ["#ff8ab0", "#ffe08a", "#8ad8ff"][(i / 14) % 3]; x.fillRect(i, y0, 2, 2); } // a string of lights
  } else {
    x.fillStyle = "#1c1834"; x.beginPath(); x.moveTo(0, H);
    for (let i = 0; i <= W; i += 6) x.lineTo(i, 236 + Math.sin(i / 11) * 4 + Math.sin(i / 37) * 6);
    x.lineTo(W, H); x.fill();
    for (let i = 20; i < W; i += 96) { // lamp posts along the hedge
      x.fillStyle = "#2a2444"; x.fillRect(i - 1, 196, 3, 44); x.fillStyle = "#ffe6a0"; x.fillRect(i - 3, 190, 7, 7);
      x.fillStyle = "rgba(255,230,160,.18)"; x.beginPath(); x.arc(i, 193, 12, 0, Math.PI * 2); x.fill();
    }
    return "#1c1834";
  }
}

const SCENES = ["forest", "ruins", "observatory", "marsh"];
const BG_CACHE = {};
function bgLayer(sky, which, scene) {
  const k = sky + which + (scene || "");
  if (BG_CACHE[k]) return BG_CACHE[k];
  const c = document.createElement("canvas");
  c.width = 768; c.height = 300;
  const x = c.getContext("2d"), H = c.height, W = c.width;
  const wave = (i, a, b, c2) => Math.sin(i / a) * b + Math.sin(i / c2) * b * 0.4;
  if (SCENES.includes(scene)) c.fill = sceneLayer(x, scene, which, W, H, wave);
  else if (sky === "candy") c.fill = sweetLayer(x, which, W, H, wave);
  else if (sky === "fair") c.fill = fairLayer(x, which, W, H, wave);
  else if (sky === "reef") c.fill = reefLayer(x, which, W, H, wave);
  else if (sky === "jungle" || sky === "volcano") c.fill = volcanoLayer(x, sky, which, W, H, wave);
  else if (sky === "autumn" || sky === "ruins") {
    const colors = ["#9a8791", "#b86746", "#734834"];
    x.fillStyle = colors[which]; x.beginPath(); x.moveTo(0, H);
    for (let i = 0; i <= W; i += 8) x.lineTo(i, 155 + which * 35 + wave(i, 70 + which * 15, 20, 31));
    x.lineTo(W, H); x.closePath(); x.fill();
    if (which > 0) for (let i = 0; i < 24; i++) {
      const tx = (i * 43 + 17) % W, ty = 165 + which * 35 + wave(tx, 70 + which * 15, 20, 31);
      x.fillStyle = "#604434"; x.fillRect(tx - 2, ty - 20, 4, 24);
      x.fillStyle = which === 1 ? (i % 2 ? "#cb7545" : "#d99b56") : (i % 2 ? "#9a5034" : "#b96532");
      x.beginPath(); x.arc(tx, ty - 27, 12 + i % 5, 0, Math.PI * 2);
      x.arc(tx - 9, ty - 24, 9 + i % 3, 0, Math.PI * 2);
      x.arc(tx + 9, ty - 24, 10 + i % 4, 0, Math.PI * 2); x.fill();
    }
    if (sky === "ruins" && which === 1) for (const rx of [95, 365, 625]) {
      const ry = 200 + wave(rx, 85, 20, 31);
      x.fillStyle = "#77746b"; x.fillRect(rx - 25, ry - 55, 10, 55); x.fillRect(rx + 18, ry - 45, 10, 45);
      x.fillRect(rx - 29, ry - 60, 27, 8); x.fillRect(rx + 9, ry - 50, 23, 8);
      x.fillStyle = "#aaa18c"; x.fillRect(rx - 25, ry - 54, 2, 50); x.fillRect(rx + 18, ry - 44, 2, 40);
    }
    x.fillStyle = "rgba(231,213,194,.35)"; x.fillRect(0, 205, W, 18);
  } else if (sky === "day") {
    if (which === 0) { // blue mountains with snow
      x.beginPath(); x.moveTo(0, H);
      const pts = [];
      for (let i = 0; i <= W; i += 48) pts.push([i, 90 + Math.abs(wave(i, 70, 60, 23))]);
      pts.forEach(([px, py], i) => (i % 2 ? x.lineTo(px, py) : x.lineTo(px, py + 50)));
      x.lineTo(W, H); x.closePath(); x.fillStyle = "#6f8fd0"; x.fill();
      x.fillStyle = "#eef4ff";
      pts.forEach(([px, py], i) => { if (i % 2) { x.beginPath(); x.moveTo(px, py); x.lineTo(px - 14, py + 15); x.lineTo(px - 4, py + 12); x.lineTo(px + 4, py + 17); x.lineTo(px + 14, py + 15); x.closePath(); x.fill(); } });
    } else if (which === 1) { // green hills with round trees
      x.fillStyle = "#4e9a54"; x.beginPath(); x.moveTo(0, H);
      for (let i = 0; i <= W; i += 8) x.lineTo(i, 170 + wave(i, 80, 22, 31));
      x.lineTo(W, H); x.fill();
      for (let i = 0; i < 22; i++) {
        const tx = (i * 37 + 11) % W, ty = 170 + wave(tx, 80, 22, 31) + 6;
        x.fillStyle = "#2f6e3a"; x.fillRect(tx - 1, ty - 10, 3, 12);
        x.fillStyle = i % 3 ? "#3f8a48" : "#5aa860"; x.beginPath(); x.arc(tx, ty - 16, 9 + (i % 3) * 2, 0, Math.PI * 2); x.fill();
      }
      x.fillStyle = "#5aa860"; for (let i = 0; i <= W; i += 8) x.fillRect(i, 172 + wave(i, 80, 22, 31), 8, 2);
      // little cottages on the hills, seen a little from the side
      for (const [cxp, pal] of [[150, 0], [430, 1], [640, 2]]) cottage(x, cxp, 172 + wave(cxp, 80, 22, 31) + 4, 0.9, pal);
    } else { // the near forest edge
      x.fillStyle = "#24572e"; x.beginPath(); x.moveTo(0, H);
      for (let i = 0; i <= W; i += 6) x.lineTo(i, 200 + Math.sin(i / 11) * 8 + Math.sin(i / 37) * 14 - Math.abs(Math.sin(i / 23)) * 10);
      x.lineTo(W, H); x.fill();
      for (let i = 0; i < 10; i++) { const tx = (i * 83 + 30) % W; x.fillStyle = "#3a2a1a"; x.fillRect(tx, 215, 8, H - 215); x.fillStyle = "#2f1f12"; x.fillRect(tx + 6, 215, 2, H - 215); }
      x.fillStyle = "#1a4220"; x.fillRect(0, 250, W, H - 250);
    }
  } else if (sky === "sea") {
    if (which === 0) { // the far sea, with an island and its lighthouse on the horizon
      x.fillStyle = "#3a9ad8"; x.fillRect(0, 150, W, H - 150);
      x.fillStyle = "#5ab4e8"; x.fillRect(0, 150, W, 3);
      x.fillStyle = "#8ad0f4"; for (let i = 0; i < 40; i++) x.fillRect((i * 97) % W, 160 + (i * 37) % 120, 10 + (i % 3) * 6, 1);
      x.fillStyle = "#6a9a7a"; x.beginPath(); x.ellipse(560, 152, 70, 14, 0, Math.PI, 0); x.fill();
      x.fillStyle = "#f4f0e8"; x.fillRect(566, 112, 9, 30); x.fillStyle = "#d84a4a"; x.fillRect(566, 120, 9, 5); x.fillRect(566, 132, 9, 5);
      x.fillStyle = "#3a3a4a"; x.fillRect(564, 106, 13, 6); x.fillStyle = "#ffe066"; x.fillRect(567, 107, 7, 4);
      // little sailing boats far out, on the horizon itself, so they always float on the sea and never under the bay's own water
      for (const [bx, sc, col] of [[110, 0.55, "#ffffff"], [330, 0.45, "#ffd23f"], [720, 0.6, "#ff7a6a"]]) {
        const by = 152;
        x.fillStyle = "#7a4a28"; x.beginPath(); x.moveTo(bx - 16 * sc, by - 6 * sc); x.lineTo(bx + 16 * sc, by - 6 * sc); x.lineTo(bx + 11 * sc, by); x.lineTo(bx - 11 * sc, by); x.closePath(); x.fill();
        x.fillStyle = "#5a3418"; x.fillRect(Math.round(bx - 1), Math.round(by - 34 * sc), 1, Math.round(28 * sc));
        x.fillStyle = col; x.beginPath(); x.moveTo(bx + 1, by - 33 * sc); x.lineTo(bx + 15 * sc, by - 9 * sc); x.lineTo(bx + 1, by - 9 * sc); x.closePath(); x.fill();
        x.beginPath(); x.moveTo(bx - 2, by - 28 * sc); x.lineTo(bx - 12 * sc, by - 9 * sc); x.lineTo(bx - 2, by - 9 * sc); x.closePath(); x.fill();
      }
    } else if (which === 1) { // the near bay: waves glinting in the sun
      x.fillStyle = "#2e86c8"; x.fillRect(0, 190, W, H - 190);
      x.fillStyle = "#6ac0ee"; for (let i = 0; i < 30; i++) x.fillRect((i * 71 + 20) % W, 198 + (i * 29) % 90, 14, 1);
    } else { // the dunes along the beach, with tufts of marram grass
      x.fillStyle = "#e8cf96"; x.beginPath(); x.moveTo(0, H);
      for (let i = 0; i <= W; i += 6) x.lineTo(i, 222 + Math.sin(i / 47) * 12 + Math.sin(i / 19) * 4);
      x.lineTo(W, H); x.fill();
      x.fillStyle = "#f4e0b0"; for (let i = 0; i <= W; i += 6) x.fillRect(i, 222 + Math.sin(i / 47) * 12 + Math.sin(i / 19) * 4, 6, 2);
      for (let i = 0; i < 24; i++) {
        const tx = (i * 53 + 9) % W, ty = 224 + Math.sin(tx / 47) * 12 + Math.sin(tx / 19) * 4;
        x.strokeStyle = i % 2 ? "#7a9a4a" : "#9ab85a"; x.lineWidth = 1.5; x.beginPath();
        for (let k = -2; k <= 2; k++) { x.moveTo(tx, ty); x.quadraticCurveTo(tx + k * 3, ty - 8, tx + k * 5, ty - 14 - (k % 2) * 3); }
        x.stroke();
      }
    }
  } else if (sky === "sunset") {
    if (which === 0) { // far cloud banks, lit pink from below
      for (let i = 0; i < 16; i++) {
        const bx = (i * 53) % W, by = 140 + Math.sin(i * 1.7) * 26, r = 26 + (i % 4) * 10;
        x.fillStyle = "#f2c4d8"; x.beginPath(); x.arc(bx, by, r, 0, Math.PI * 2); x.arc(bx + W, by, r, 0, Math.PI * 2); x.arc(bx - W, by, r, 0, Math.PI * 2); x.fill();
      }
      x.fillStyle = "#f2c4d8"; x.fillRect(0, 150, W, H - 150);
      x.fillStyle = "#fbd8e2"; for (let i = 0; i < 16; i++) { const bx = (i * 53) % W, by = 140 + Math.sin(i * 1.7) * 26, r = 26 + (i % 4) * 10; x.beginPath(); x.arc(bx - r * 0.25, by - r * 0.3, r * 0.5, 0, Math.PI * 2); x.fill(); }
    } else if (which === 1) { // floating islands far away, with little windmills turning on them
      for (const [ix, iy, iw] of [[90, 120, 110], [330, 90, 80], [520, 140, 140], [700, 100, 70]]) {
        x.fillStyle = "#9a7aa8"; x.beginPath(); x.moveTo(ix - iw / 2, iy); x.lineTo(ix + iw / 2, iy); x.lineTo(ix + iw * 0.15, iy + iw * 0.45); x.lineTo(ix - iw * 0.2, iy + iw * 0.35); x.closePath(); x.fill();
        x.fillStyle = "#7aa06a"; x.beginPath(); x.ellipse(ix, iy, iw / 2 + 2, 7, 0, 0, Math.PI * 2); x.fill();
        if (iw > 90) { // a windmill
          x.fillStyle = "#e8d8c0"; x.beginPath(); x.moveTo(ix - 9, iy - 2); x.lineTo(ix - 5, iy - 34); x.lineTo(ix + 5, iy - 34); x.lineTo(ix + 9, iy - 2); x.closePath(); x.fill();
          x.fillStyle = "#b85a4a"; x.beginPath(); x.moveTo(ix - 7, iy - 33); x.lineTo(ix, iy - 42); x.lineTo(ix + 7, iy - 33); x.closePath(); x.fill();
          x.strokeStyle = "#6a4a3a"; x.lineWidth = 2; x.beginPath();
          for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + ix; x.moveTo(ix, iy - 34); x.lineTo(ix + Math.cos(a) * 20, iy - 34 + Math.sin(a) * 20); }
          x.stroke();
        } else { x.fillStyle = "#5a8a4a"; x.beginPath(); x.arc(ix - 8, iy - 8, 8, 0, Math.PI * 2); x.arc(ix + 6, iy - 6, 6, 0, Math.PI * 2); x.fill(); }
      }
    } else { // the sea of clouds below you
      x.fillStyle = "#fbe6ee";
      for (let i = 0; i <= W; i += 22) { x.beginPath(); x.arc(i, 236 + Math.sin(i / 37) * 8, 24 + Math.sin(i / 13) * 6, 0, Math.PI * 2); x.fill(); }
      x.fillRect(0, 240, W, H - 240);
      x.fillStyle = "#ffffff";
      for (let i = 0; i <= W; i += 22) { x.beginPath(); x.arc(i - 6, 228 + Math.sin(i / 37) * 8, 10 + Math.sin(i / 13) * 3, 0, Math.PI * 2); x.fill(); }
    }
  } else if (sky === "snow") {
    if (which === 0) { // high white peaks
      const pts = [];
      for (let i = 0; i <= W; i += 64) pts.push([i, 60 + Math.abs(wave(i, 90, 50, 29))]);
      x.beginPath(); x.moveTo(0, H);
      pts.forEach(([px, py], i) => (i % 2 ? x.lineTo(px, py) : x.lineTo(px, py + 60)));
      x.lineTo(W, H); x.closePath(); x.fillStyle = "#8ea4cc"; x.fill();
      x.fillStyle = "#f4f8ff";
      pts.forEach(([px, py], i) => { if (i % 2) { x.beginPath(); x.moveTo(px, py); x.lineTo(px - 26, py + 30); x.lineTo(px - 10, py + 24); x.lineTo(px, py + 32); x.lineTo(px + 12, py + 25); x.lineTo(px + 26, py + 30); x.closePath(); x.fill(); } });
      x.fillStyle = "#c8d6ee"; pts.forEach(([px, py], i) => { if (i % 2) { x.beginPath(); x.moveTo(px, py); x.lineTo(px + 26, py + 30); x.lineTo(px + 12, py + 25); x.closePath(); x.fill(); } });
    } else if (which === 1) { // snowy hills with dark pines and a cabin
      x.fillStyle = "#e2ecf8"; x.beginPath(); x.moveTo(0, H);
      for (let i = 0; i <= W; i += 8) x.lineTo(i, 165 + wave(i, 90, 20, 33));
      x.lineTo(W, H); x.fill();
      for (let i = 0; i < 26; i++) {
        const tx = (i * 31 + 7) % W, ty = 165 + wave(tx, 90, 20, 33) + 8, s2 = 0.7 + (i % 3) * 0.2;
        x.fillStyle = "#3e6a68"; x.beginPath(); x.moveTo(tx - 8 * s2, ty); x.lineTo(tx, ty - 26 * s2); x.lineTo(tx + 8 * s2, ty); x.closePath(); x.fill();
        x.fillStyle = "#f4f8ff"; x.beginPath(); x.moveTo(tx - 3 * s2, ty - 17 * s2); x.lineTo(tx, ty - 26 * s2); x.lineTo(tx + 3 * s2, ty - 17 * s2); x.closePath(); x.fill();
      }
      for (const [cxp, pal] of [[260, 0], [590, 2]]) cottage(x, cxp, 165 + wave(cxp, 90, 20, 33) + 6, 0.9, pal);
    } else { // the near snowdrifts and a row of pines
      for (let i = 0; i < 14; i++) {
        const tx = (i * 59 + 20) % W, ty = 214 + Math.sin(tx / 13) * 6;
        x.fillStyle = "#2c4e54"; x.beginPath(); x.moveTo(tx - 16, ty); x.lineTo(tx, ty - 52); x.lineTo(tx + 16, ty); x.closePath(); x.fill();
        x.fillStyle = "#eef4fc"; x.beginPath(); x.moveTo(tx - 7, ty - 30); x.lineTo(tx, ty - 52); x.lineTo(tx + 7, ty - 30); x.lineTo(tx, ty - 36); x.closePath(); x.fill();
      }
      x.fillStyle = "#cfdcee"; x.beginPath(); x.moveTo(0, H);
      for (let i = 0; i <= W; i += 6) x.lineTo(i, 208 + Math.sin(i / 17) * 7 + Math.sin(i / 41) * 10);
      x.lineTo(W, H); x.fill();
      x.fillStyle = "#f4f8ff"; for (let i = 0; i <= W; i += 6) x.fillRect(i, 208 + Math.sin(i / 17) * 7 + Math.sin(i / 41) * 10, 6, 2);
    }
  } else { // night
    if (which === 0) {
      x.fillStyle = "#232655"; x.beginPath(); x.moveTo(0, H);
      for (let i = 0; i <= W; i += 40) x.lineTo(i, 110 + Math.abs(wave(i, 60, 50, 19)));
      x.lineTo(W, H); x.fill();
    } else if (which === 1) { // castles with lit windows, as blocks with a side and a top
      for (let i = 0; i < W; i += 190) {
        const bx = i + 30, w = 70, top = 120 + (i % 3) * 14;
        nightBlock(x, bx - 20, top + 30, 22, H, true);            // the left tower, with a cone roof
        nightBlock(x, bx, top, w, H, false);                      // the keep
        nightBlock(x, bx + w - 2, top + 20, 24, H, false);        // the right tower
        x.fillStyle = "#ffcf6a";
        for (let j = 0; j < 4; j++) x.fillRect(bx + 10 + ((j * 23) % 50), top + 20 + j * 24, 5, 8);
      }
    } else {
      x.fillStyle = "#121430"; x.beginPath(); x.moveTo(0, H);
      for (let i = 0; i <= W; i += 8) x.lineTo(i, 215 + wave(i, 50, 14, 17));
      x.lineTo(W, H); x.fill();
    }
  }
  return (BG_CACHE[k] = c);
}

// a cottage seen a little from the side: a front with a gable, a darker side wall, a roof running back, a chimney
const COTTAGE = [["#f3dcb8", "#c9a27a", "#c8503a", "#8a3424"], ["#dfe8f3", "#a9b8cc", "#4a6ab8", "#2e4680"], ["#f3e6a8", "#c9b46a", "#7a5a3a", "#523a24"]];
function cottage(x, cx, gy, s, pal) {
  const [wall, side, roof, roofSide] = COTTAGE[pal], w = 34 * s, h = 22 * s, dx = 14 * s, dy = 9 * s, l = cx - w / 2, top = gy - h, peak = top - 14 * s;
  x.lineJoin = "round"; x.lineWidth = 1.5; x.strokeStyle = "#1e3a22";
  // side wall and side roof (behind the front)
  quad(x, l + w, gy, l + w + dx, gy - dy, l + w + dx, top - dy, l + w, top); x.fillStyle = side; x.fill(); x.stroke();
  quad(x, cx, peak, cx + dx, peak - dy, l + w + dx + 3, top - dy + 2, l + w + 3, top + 2); x.fillStyle = roofSide; x.fill(); x.stroke();
  // chimney with a wisp of smoke
  x.fillStyle = "#8a6a5a"; x.fillRect(cx + w * 0.3, peak + 2, 5 * s, 10 * s); x.strokeRect(cx + w * 0.3, peak + 2, 5 * s, 10 * s);
  x.fillStyle = "rgba(255,255,255,.55)"; for (let k = 0; k < 3; k++) { x.beginPath(); x.arc(cx + w * 0.3 + 3 + k * 4, peak - 3 - k * 6, 3 + k, 0, Math.PI * 2); x.fill(); }
  // the front with its gable
  x.beginPath(); x.moveTo(l, gy); x.lineTo(l, top); x.lineTo(cx, peak); x.lineTo(l + w, top); x.lineTo(l + w, gy); x.closePath();
  x.fillStyle = wall; x.fill(); x.stroke();
  x.beginPath(); x.moveTo(l - 3, top + 2); x.lineTo(cx, peak - 2); x.lineTo(l + w + 3, top + 2); x.lineWidth = 3; x.strokeStyle = roof; x.stroke();
  x.lineWidth = 1.5; x.strokeStyle = "#1e3a22";
  // a door and two lit windows
  x.fillStyle = "#7a4a28"; x.fillRect(cx - 3 * s, gy - 11 * s, 7 * s, 11 * s);
  x.fillStyle = "#ffe08a"; x.fillRect(l + 4 * s, top + 5 * s, 6 * s, 6 * s); x.fillRect(l + w - 10 * s, top + 5 * s, 6 * s, 6 * s);
  x.fillStyle = "#ffe08a88"; x.beginPath(); x.moveTo(l + w + 3 * s, top + 6 * s); x.lineTo(l + w + 8 * s, top + 3 * s); x.lineTo(l + w + 8 * s, top + 9 * s); x.lineTo(l + w + 3 * s, top + 12 * s); x.fill();
}

// a castle block at night: a front, a narrow side going back to the right, battlements or a cone roof on top
function nightBlock(x, bx, top, w, H, cone) {
  const dx = 8, dy = 6;
  quad(x, bx + w, H, bx + w + dx, H - dy, bx + w + dx, top - dy, bx + w, top); x.fillStyle = "#14163a"; x.fill();
  quad(x, bx, top, bx + w, top, bx + w + dx, top - dy, bx + dx, top - dy); x.fillStyle = "#2a2d5c"; x.fill();
  x.fillStyle = "#1c1e44"; x.fillRect(bx, top, w, H - top);
  if (cone) {
    x.beginPath(); x.moveTo(bx - 3, top); x.lineTo(bx + w / 2 + dx / 2, top - 30); x.lineTo(bx + w + 3, top); x.closePath(); x.fillStyle = "#24274f"; x.fill();
    x.beginPath(); x.moveTo(bx + w + 3, top); x.lineTo(bx + w / 2 + dx / 2, top - 30); x.lineTo(bx + w + dx + 2, top - dy); x.closePath(); x.fillStyle = "#16183a"; x.fill();
  } else {
    x.fillStyle = "#1c1e44"; for (let j = 0; j < w - 4; j += 12) x.fillRect(bx + j, top - 9, 8, 9);
    x.fillStyle = "#2a2d5c"; for (let j = 0; j < w - 4; j += 12) x.fillRect(bx + j + 2, top - 11, 8, 2);
  }
}

const CLOUDS = Array.from({ length: 7 }, (_, i) => ({ x: hash(i, 1) * 900, y: 20 + hash(i, 2) * 80, s: 0.7 + hash(i, 3) * 0.6 }));
function cloud(x, y, s, col = "#ffffff", under = "#dcecff") {
  g.fillStyle = col;
  for (const [dx, dy, r] of [[0, 0, 14], [14, -6, 16], [30, 0, 13], [44, 2, 10]]) { g.beginPath(); g.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = under; g.fillRect(x - 12 * s, y + 6 * s, 66 * s, 6 * s);
}

function drawSky(room, cx, cy, t) {
  const { vw, vh } = view(), th = themeOf(room);
  if (!th.sky) { g.fillStyle = "#120e1e"; g.fillRect(0, 0, vw, vh); return; }
  if (th.sky === "reef") return drawReefSky(room, cx, cy, t, vw, vh);
  if (th.sky === "jungle" || th.sky === "volcano") return drawVolcanoSky(room, th, cx, cy, t, vw, vh);
  const sea = th.sky === "sea" || th.sky === "reef", autumn = th.sky === "autumn" || th.sky === "ruins", day = th.sky === "day" || sea, snow = th.sky === "snow", sunset = th.sky === "sunset";
  const gr = g.createLinearGradient(0, 0, 0, vh);
  if (autumn) { gr.addColorStop(0, "#8c9fb4"); gr.addColorStop(0.65, "#d5b9aa"); gr.addColorStop(1, "#f3d9bd"); }
  else if (sunset) { gr.addColorStop(0, "#4f6cc8"); gr.addColorStop(0.45, "#b48ad0"); gr.addColorStop(0.75, "#f6a6a8"); gr.addColorStop(1, "#ffd49a"); }
  else if (snow) { gr.addColorStop(0, "#6f96d0"); gr.addColorStop(0.7, "#b8d2f0"); gr.addColorStop(1, "#e4eefa"); }
  else if (sea) { gr.addColorStop(0, "#1f8ae8"); gr.addColorStop(0.6, "#7fd4ff"); gr.addColorStop(1, "#d8f6ff"); }
  else if (day) { gr.addColorStop(0, "#2f7fe0"); gr.addColorStop(0.7, "#8fd0ff"); gr.addColorStop(1, "#c8f0ff"); }
  else if (th.sky === "candy") { gr.addColorStop(0, "#8ec8ff"); gr.addColorStop(0.55, "#d4c0ff"); gr.addColorStop(1, "#ffd6ec"); }
  else if (th.sky === "fair") { gr.addColorStop(0, "#161a48"); gr.addColorStop(0.5, "#4c2c78"); gr.addColorStop(0.85, "#b8507a"); gr.addColorStop(1, "#f08a6a"); }
  else { gr.addColorStop(0, "#0b0f2a"); gr.addColorStop(1, "#38357a"); }
  g.fillStyle = gr; g.fillRect(0, 0, vw, vh);
  if (sunset) { // one big low evening sun, with rosy clouds drifting past
    const sx = vw * 0.66, sy = vh * 0.5;
    const gl = g.createRadialGradient(sx, sy, 10, sx, sy, 110);
    gl.addColorStop(0, "rgba(255,236,170,.55)"); gl.addColorStop(1, "rgba(255,200,150,0)");
    g.fillStyle = gl; g.fillRect(sx - 110, sy - 110, 220, 220);
    g.fillStyle = "#ffe6a0"; g.beginPath(); g.arc(sx, sy, 34, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#fff4cc"; g.beginPath(); g.arc(sx - 6, sy - 6, 22, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 0.85;
    for (const c of CLOUDS) {
      const x = ((c.x - cx * 0.08 + t * 0.08 * c.s) % (vw + 160) + vw + 160) % (vw + 160) - 80;
      cloud(Math.round(x), Math.round(c.y), c.s, "#ffe4ec", "#f0b8cc");
    }
    g.globalAlpha = 1;
  } else if (autumn) {
    g.fillStyle = "rgba(255,235,202,.55)"; g.beginPath(); g.arc(vw * 0.72, 55, 22, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 0.55;
    for (const c of CLOUDS) {
      const x = ((c.x - cx * 0.08 + t * 0.03 * c.s) % (vw + 160) + vw + 160) % (vw + 160) - 80;
      cloud(Math.round(x), Math.round(c.y), c.s, "#f6e8df", "#d9c8c0");
    }
    g.globalAlpha = 1;
  } else if (snow) { // a pale winter sun behind thin clouds
    const sx = vw * 0.7, sy = 54;
    g.fillStyle = "rgba(255,255,240,.3)"; g.beginPath(); g.arc(sx, sy, 30, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#fffbe8"; g.beginPath(); g.arc(sx, sy, 18, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 0.75;
    for (const c of CLOUDS) {
      const x = ((c.x - cx * 0.08 + t * 0.04 * c.s) % (vw + 160) + vw + 160) % (vw + 160) - 80;
      cloud(Math.round(x), Math.round(c.y), c.s);
    }
    g.globalAlpha = 1;
  } else if (th.sky === "candy") { // a soft sun and clouds of candy floss
    const sx = vw * 0.74, sy = 50;
    g.fillStyle = "rgba(255,250,220,.35)"; g.beginPath(); g.arc(sx, sy, 34, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#fff6c8"; g.beginPath(); g.arc(sx, sy, 20, 0, Math.PI * 2); g.fill();
    for (const c of CLOUDS) {
      const x = ((c.x - cx * 0.08 + t * 0.05 * c.s) % (vw + 160) + vw + 160) % (vw + 160) - 80;
      cloud(Math.round(x), Math.round(c.y), c.s, c.s > 1 ? "#ffe0f0" : "#fff4fa", "#f4b8d8");
    }
  } else if (th.sky === "fair") { // stars over the fair at dusk, a thin moon and now and then a firework
    for (let i = 0; i < 50; i++) {
      const sx = ((hash(i, 5) * 900 - cx * 0.03) % vw + vw) % vw, sy = hash(i, 6) * vh * 0.45;
      g.fillStyle = Math.sin(t / 20 + i) > 0.6 ? "#ffffff" : "#b8b0ff"; g.fillRect(Math.round(sx), Math.round(sy), 1, 1);
    }
    g.fillStyle = "#fff2c8"; g.beginPath(); g.arc(vw * 0.18, 48, 14, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#161a48"; g.beginPath(); g.arc(vw * 0.18 + 6, 44, 12, 0, Math.PI * 2); g.fill();
    for (let f = 0; f < 2; f++) { // fireworks: a rising spark, then a ring of sparks that fades
      const cyc = 170 + f * 60, k = (t + f * 97) % cyc, n = Math.floor((t + f * 97) / cyc);
      const fx = vw * (0.25 + hash(n, f, 71) * 0.55), fy = 40 + hash(n, f, 72) * vh * 0.22, col = ["#ff6a8a", "#ffd23f", "#6ad0ff", "#9aff8a"][Math.floor(hash(n, f, 73) * 4)];
      if (k < 30) { g.fillStyle = "#ffe6b0"; g.fillRect(Math.round(fx), Math.round(fy + (30 - k) * 4), 1, 3); }
      else if (k < 90) {
        const r = (k - 30) * 0.9, a = 1 - (k - 30) / 60;
        g.globalAlpha = a; g.fillStyle = col;
        for (let i = 0; i < 16; i++) { const ang = i * Math.PI / 8; g.fillRect(Math.round(fx + Math.cos(ang) * r), Math.round(fy + Math.sin(ang) * r + (k - 30) * 0.15), 2, 2); }
        g.globalAlpha = 1;
      }
    }
  } else if (day) {
    const sx = vw * 0.78, sy = 46;
    g.fillStyle = "rgba(255,246,200,.25)"; g.beginPath(); g.arc(sx, sy, 34, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#fff2a8"; g.beginPath(); g.arc(sx, sy, 22, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#fffbe0"; g.beginPath(); g.arc(sx - 5, sy - 5, 10, 0, Math.PI * 2); g.fill();
    for (const c of CLOUDS) {
      const x = ((c.x - cx * 0.08 + t * 0.06 * c.s) % (vw + 160) + vw + 160) % (vw + 160) - 80;
      cloud(Math.round(x), Math.round(c.y), c.s);
    }
  } else {
    for (let i = 0; i < 70; i++) {
      const sx = ((hash(i, 5) * 900 - cx * 0.03) % vw + vw) % vw, sy = hash(i, 6) * vh * 0.6;
      const tw = Math.sin(t / 20 + i) > 0.6;
      g.fillStyle = tw ? "#ffffff" : "#aab0ff"; g.fillRect(Math.round(sx), Math.round(sy), tw && i % 4 === 0 ? 2 : 1, tw && i % 4 === 0 ? 2 : 1);
    }
    g.fillStyle = "#fff6d0"; g.beginPath(); g.arc(vw * 0.2, 50, 18, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#e6dcb0"; g.beginPath(); g.arc(vw * 0.2 - 6, 46, 4, 0, Math.PI * 2); g.arc(vw * 0.2 + 5, 56, 3, 0, Math.PI * 2); g.fill();
  }
  const maxY = Math.max(0, room.h * TS - vh);
  [[0, 0.1], [1, 0.25], [2, 0.45]].forEach(([which, f]) => {
    const img = bgLayer(th.sky, which, room.scene);
    const ox = -(((cx * f) % img.width) + img.width) % img.width;
    const oy = Math.round(vh - img.height + Math.min(120, (maxY - cy) * f * 0.6));
    for (let x = ox; x < vw; x += img.width) g.drawImage(img, Math.round(x), oy);
    if (oy + img.height < vh) { g.fillStyle = which === 2 ? img.fill || (th.sky === "candy" ? "#f4a8c8" : th.sky === "fair" ? "#1c1834" : autumn ? "#734834" : sunset ? "#fbe6ee" : snow ? "#cfdcee" : th.sky === "reef" ? "#1d5e8a" : sea ? "#e8cf96" : day ? "#1a4220" : "#121430") : "rgba(0,0,0,0)"; g.fillRect(0, oy + img.height, vw, vh); }
  });
}

// a puffy cloud you can stand on (- in the map): it wobbles when you stand on it, then puffs away and comes back
function drawCloudPlat(c, t) {
  const w = (c.x1 - c.x0 + 1) * TS, x0 = c.x0 * TS, y0 = c.y * TS;
  let a = 1, dx = 0, s = 1;
  if (c.state === "shake") { dx = Math.sin(t * 1.7) * 1.5; s = 0.92 + 0.08 * (c.t / CLOUD.warn); }
  else if (c.state === "gone") { if (c.t > 40) return; a = (1 - c.t / 40) * 0.5; } // it comes back slowly, see-through
  g.save(); g.globalAlpha = a;
  const n = Math.max(2, Math.round(w / 18)), puffs = [];
  for (let i = 0; i < n; i++) puffs.push([x0 + 6 + (w - 12) * (i / (n - 1)), y0 + 11 + (i % 2) * 2, (10 + (i % 2 ? 2 : 4)) * s]);
  const bob = Math.round(Math.sin(t / 30 + c.x0) * 1);
  g.fillStyle = OL;
  for (const [px, py, r] of puffs) { g.beginPath(); g.arc(Math.round(px + dx), py + bob, r + 2, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = c.state === "shake" ? "#e4e4f0" : "#f4f2ff";
  for (const [px, py, r] of puffs) { g.beginPath(); g.arc(Math.round(px + dx), py + bob, r, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = c.state === "shake" ? "#c8c8dc" : "#d8d4f4"; g.fillRect(Math.round(x0 + 2 + dx), y0 + 16 + bob, w - 4, 5);
  g.fillStyle = "#ffffff";
  for (const [px, py, r] of puffs) { g.beginPath(); g.arc(Math.round(px + dx - r * 0.3), py + bob - r * 0.35, r * 0.4, 0, Math.PI * 2); g.fill(); }
  if (c.state === "on" || c.state === "shake") { // a sleepy little face in the middle
    const fx = Math.round(x0 + w / 2 + dx), fy = y0 + 13 + bob;
    g.fillStyle = OL;
    if (c.state === "shake") { g.fillRect(fx - 6, fy - 2, 3, 3); g.fillRect(fx + 3, fy - 2, 3, 3); g.fillRect(fx - 2, fy + 3, 4, 3); }
    else { g.fillRect(fx - 6, fy, 3, 1); g.fillRect(fx + 3, fy, 3, 1); g.fillRect(fx - 1, fy + 3, 2, 1); }
    g.fillStyle = "#ffb0c8"; g.fillRect(fx - 9, fy + 2, 3, 2); g.fillRect(fx + 6, fy + 2, 3, 2);
  }
  g.restore();
}

// a falling icicle (! in the map): a long sharp spike of ice; it shakes with a crack before it falls
function drawIcicle(ic, t) {
  const x = Math.round(ic.x + (ic.state === "shake" ? Math.sin(t * 1.9) * 1.5 : 0)), y = Math.round(ic.y), len = ic.len, w = 6;
  g.beginPath(); g.moveTo(x - w, y); g.lineTo(x + w, y); g.lineTo(x + 2, y + len * 0.6); g.lineTo(x, y + len); g.lineTo(x - 2, y + len * 0.6); g.closePath();
  g.lineJoin = "round"; g.strokeStyle = OL; g.lineWidth = 2; g.stroke();
  g.fillStyle = "#9fd6f4"; g.fill();
  g.fillStyle = "#e6f7ff"; g.beginPath(); g.moveTo(x - w + 2, y + 1); g.lineTo(x - 1, y + 1); g.lineTo(x - 1, y + len * 0.75); g.closePath(); g.fill();
  g.fillStyle = "#ffffff"; g.fillRect(x - 3, y + 3, 1, Math.round(len * 0.35));
  if (ic.state !== "fall") { // a frozen foot that grows out of the rock or the plank, so it clearly hangs from it
    g.beginPath(); g.moveTo(x - w - 4, y - 2); g.lineTo(x + w + 4, y - 2); g.quadraticCurveTo(x + w, y, x + w - 1, y + 5); g.lineTo(x - w + 1, y + 5); g.quadraticCurveTo(x - w, y, x - w - 4, y - 2); g.closePath();
    g.fillStyle = "#9fd6f4"; g.fill();
    g.strokeStyle = OL; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x - w - 4, y - 1); g.quadraticCurveTo(x - w, y, x - w + 1, y + 5); g.moveTo(x + w + 4, y - 1); g.quadraticCurveTo(x + w, y, x + w - 1, y + 5); g.stroke();
    g.fillStyle = "#e6f7ff"; g.fillRect(x - w - 1, y - 2, w + 2, 2);
  }
  if (ic.state === "shake") { g.strokeStyle = "#ffffff"; g.lineWidth = 1; g.beginPath(); g.moveTo(x - 4, y + 4); g.lineTo(x - 1, y + 7); g.lineTo(x - 3, y + 10); g.stroke(); }
}

function drawUpdraft(updraft, t) {
  const x = updraft.x * TS, top = updraft.top * TS, bottom = (updraft.y + 1) * TS;
  const height = bottom - top, cx = x + TS / 2;
  g.save();
  drawFan(cx, bottom, t);
  g.globalAlpha = 0.24;
  g.fillStyle = "#83e6d3";
  g.fillRect(x + 8, top, TS - 16, height);
  g.globalAlpha = 0.8;
  g.strokeStyle = "#d5fff3";
  g.lineWidth = 2;
  g.beginPath();
  for (let i = 0; i < Math.ceil(height / (TS * 2)); i++) {
    const y = bottom - ((t * 1.2 + i * TS * 2) % (height + TS));
    if (y < top + 8 || y > bottom - 5) continue;
    const sway = Math.sin(t / 10 + i) * 4;
    g.moveTo(cx + sway - 4, y + 4);
    g.lineTo(cx + sway, y);
    g.lineTo(cx + sway + 4, y + 4);
  }
  g.stroke();
  g.restore();
}

// the fan that blows the rising air up: a little metal box on the ground, its blades spinning in the round grate on top
function drawFan(cx, y, t) {
  const top = y - 11;
  // the box, with its side going back like every block
  g.beginPath(); g.moveTo(cx + 14, top); g.lineTo(cx + 14 + 4, top - 5); g.lineTo(cx + 18, y - 5); g.lineTo(cx + 14, y); g.closePath(); outlined(g, "#4c5262", 1.5);
  g.beginPath(); g.rect(cx - 14, top, 28, 11); outlined(g, "#8a93a6", 1.5);
  g.fillStyle = "#b8c0d0"; g.fillRect(cx - 13, top + 1, 26, 2);
  g.fillStyle = "#e0a030"; g.fillRect(cx - 11, y - 5, 4, 2); g.fillRect(cx - 5, y - 5, 4, 2); g.fillRect(cx + 1, y - 5, 4, 2); g.fillRect(cx + 7, y - 5, 4, 2);
  // the round grate on top and the blades
  g.beginPath(); g.ellipse(cx + 2, top - 2, 14, 5.5, 0, 0, Math.PI * 2); outlined(g, "#6a7286", 1.5);
  g.fillStyle = "#1e222c"; g.beginPath(); g.ellipse(cx + 2, top - 2, 11.5, 4, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#e6ecf4";
  for (let k = 0; k < 3; k++) {
    const a = t * 0.45 + k * Math.PI * 2 / 3;
    g.beginPath(); g.moveTo(cx + 2, top - 2);
    g.lineTo(cx + 2 + Math.cos(a - 0.45) * 11, top - 2 + Math.sin(a - 0.45) * 3.8);
    g.lineTo(cx + 2 + Math.cos(a + 0.45) * 11, top - 2 + Math.sin(a + 0.45) * 3.8);
    g.closePath(); g.fill();
  }
  g.fillStyle = "#ffd23f"; g.beginPath(); g.ellipse(cx + 2, top - 2, 2.5, 1.2, 0, 0, Math.PI * 2); g.fill();
  // puffs of air going up from it
  g.strokeStyle = "rgba(230,255,248,.8)"; g.lineWidth = 1.5;
  for (let k = 0; k < 3; k++) {
    const p = (t * 0.8 + k * 9) % 27, sx = cx + 2 + (k - 1) * 7;
    g.beginPath(); g.moveTo(sx, top - 6 - p); g.lineTo(sx, top - 11 - p); g.stroke();
  }
}

// ---------- animated things in the room ----------
function drawAnim(a, t) {
  if (a.k === "smoke") return drawSmoke(a, t);
  if (a.k === "torch" || a.k === "candle" || a.k === "lantern") {
    const big = a.k === "torch" ? 1 : a.k === "lantern" ? 0.8 : 0.55;
    const fl = Math.sin(t / 4 + a.x) * 1.5 + Math.sin(t / 7 + a.y) * 1;
    g.globalCompositeOperation = "lighter";
    const gr = g.createRadialGradient(a.x, a.y, 2, a.x, a.y, 48 * big + fl * 2);
    gr.addColorStop(0, "rgba(255,190,90,.45)"); gr.addColorStop(1, "rgba(255,120,40,0)");
    g.fillStyle = gr; g.fillRect(a.x - 60, a.y - 60, 120, 120);
    g.globalCompositeOperation = "source-over";
    if (a.k === "lantern") {
      g.fillStyle = OL; g.fillRect(a.x - 1, a.y - 14, 2, 8);
      rr(g, a.x - 6, a.y - 7, 12, 14, 3); outlined(g, "#ffd77a");
      g.fillStyle = "#c08a3a"; g.fillRect(a.x - 7, a.y - 8, 14, 2); g.fillRect(a.x - 7, a.y + 6, 14, 2);
      return;
    }
    g.fillStyle = "#ff7a2a"; g.beginPath(); g.ellipse(a.x, a.y + 1, 5 * big + 1, 8 * big + fl * 0.6, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#ffd75a"; g.beginPath(); g.ellipse(a.x, a.y + 2, 3 * big + 0.5, 5 * big + fl * 0.4, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#fff6d0"; g.fillRect(a.x - 1, a.y + 2, 2, 3);
  } else if (a.k === "cog") { // a big wooden cog inside the windmill, turning slowly (in a room with power only once the lever is pulled)
    const r = a.r, n = Math.round(r / 4), time = a.power ? (G && G.powered ? G.powerT : 0) : t, ang = (a.ph || 0) + time * (a.n ? COG_SPIN / a.n : 0.012) * a.dir;
    g.save(); g.translate(a.x, a.y); g.rotate(ang);
    g.beginPath();
    for (let i = 0; i < n * 2; i++) { const rr2 = i % 2 ? r - 5 : r; const a0 = (i / (n * 2)) * Math.PI * 2, a1 = ((i + 1) / (n * 2)) * Math.PI * 2; g.lineTo(Math.cos(a0) * rr2, Math.sin(a0) * rr2); g.lineTo(Math.cos(a1) * rr2, Math.sin(a1) * rr2); }
    g.closePath(); outlined(g, a.metal ? "#7a8498" : "#9a6a3e", 2);
    g.fillStyle = a.metal ? "#9aa4b8" : "#b8864e"; g.beginPath(); g.arc(0, 0, r - 9, 0, Math.PI * 2); g.fill();
    g.fillStyle = a.metal ? "#5c6478" : "#7a522e"; for (let i = 0; i < 4; i++) { g.save(); g.rotate(i * Math.PI / 2); g.fillRect(-2, 4, 4, r - 12); g.restore(); }
    g.fillStyle = OL; g.beginPath(); g.arc(0, 0, 5, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#d4a46c"; g.beginPath(); g.arc(-1, -1, 3, 0, Math.PI * 2); g.fill();
    g.restore();
  } else if (a.k === "glint") {
    const p = (t + a.x) % 120;
    if (p < 12) star(a.x + 4, a.y, 2 + (6 - Math.abs(p - 6)) * 0.6, "#ffffff");
  } else if (a.k === "glow") {
    g.globalCompositeOperation = "lighter";
    const r = 14 + Math.sin(t / 20 + a.x) * 3;
    const gr = g.createRadialGradient(a.x, a.y, 1, a.x, a.y, r);
    const c = a.warm ? "255,236,170" : "111,227,161"; // a factory lamp glows warm, a glowing mushroom green
    gr.addColorStop(0, `rgba(${c},.35)`); gr.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = gr; g.fillRect(a.x - r, a.y - r, r * 2, r * 2);
    g.globalCompositeOperation = "source-over";
  } else if (a.k === "bulb") { // a little coloured light bulb at the fair, twinkling in turn with its neighbours
    const on = Math.sin(t / 14 - a.i * 0.9) > -0.35;
    if (on) { g.fillStyle = "rgba(255,240,200,.28)"; g.beginPath(); g.arc(a.x, a.y, 5, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = OL; g.fillRect(a.x - 2, a.y - 2, 4, 4);
    g.fillStyle = on ? a.c : "#4a4058"; g.fillRect(a.x - 1, a.y - 1, 3, 3);
  } else if (a.k === "weed" || a.k === "glowc") { drawSeaAnim(a, t);
  } else if (a.k === "beacon") { // the red light on top of a radio dish, blinking slowly
    const on = (t + a.x) % 90 < 45;
    g.fillStyle = on ? "#ff5a4a" : "#7a2a30"; g.fillRect(a.x - 2, a.y - 2, 4, 4);
    if (on) { g.fillStyle = "rgba(255,90,74,.3)"; g.beginPath(); g.arc(a.x, a.y, 6, 0, Math.PI * 2); g.fill(); }
  }
}

// fireflies in the forest and the cave, dust in the rooms
function drawAmbient(room, cx, cy, t) {
  const { vw, vh } = view(), th = themeOf(room);
  if (th.water === "sea") drawSeaAmbient(room, cx, cy, t, vw, vh);
  if (VOLCANO_DECO.includes(th.deco)) drawVolcanoAmbient(room, th, cx, cy, t, vw, vh);
  const fire = th.deco === "forest" || th.deco === "cave" || th.deco === "wood";
  if (th.deco === "snow") { // snow falling, drifting a little in the wind; near flakes are bigger and move faster
    for (let i = 0; i < 60; i++) {
      const near = i % 4 === 0, f = near ? 1.3 : 0.7;
      const x = ((hash(i, 21) * 1200 + Math.sin(t / 60 + i) * 18 + t * 0.25 * f - cx * f) % (vw + 20) + vw + 20) % (vw + 20) - 10;
      const y = ((hash(i, 22) * 900 + t * (0.5 + hash(i, 23) * 0.5) * f - cy * f) % (vh + 20) + vh + 20) % (vh + 20) - 10;
      g.fillStyle = near ? "#ffffff" : "rgba(255,255,255,.75)"; g.fillRect(Math.round(x), Math.round(y), near ? 2 : 1, near ? 2 : 1);
    }
    return;
  }
  if (th.deco === "sky") { // dandelion seeds drifting by on the wind
    for (let i = 0; i < 14; i++) {
      const x = ((hash(i, 41) * 1300 + t * (0.5 + hash(i, 42) * 0.6) - cx * 0.9) % (vw + 40) + vw + 40) % (vw + 40) - 20;
      const y = ((hash(i, 43) * 800 + Math.sin(t / 40 + i) * 14 - t * 0.12 - cy * 0.9) % (vh + 40) + vh + 40) % (vh + 40) - 20;
      g.fillStyle = "rgba(255,255,255,.9)"; g.fillRect(Math.round(x), Math.round(y), 1, 1);
      g.fillStyle = "rgba(255,255,255,.5)"; g.fillRect(Math.round(x) - 2, Math.round(y) - 2, 5, 1); g.fillRect(Math.round(x), Math.round(y) - 3, 1, 3);
    }
    return;
  }
  if (th.deco === "beach") { // seagulls gliding high over the bay
    for (let i = 0; i < 4; i++) {
      const x = ((hash(i, 51) * 1400 + t * (0.35 + hash(i, 52) * 0.3) - cx * 0.3) % (vw + 60) + vw + 60) % (vw + 60) - 30;
      const y = 30 + hash(i, 53) * 70 + Math.sin(t / 50 + i) * 8 - Math.min(40, cy * 0.05), f = Math.sin(t / 8 + i * 2) * 3;
      g.strokeStyle = "#ffffff"; g.lineWidth = 2; g.beginPath();
      g.moveTo(Math.round(x) - 7, Math.round(y) - f); g.quadraticCurveTo(Math.round(x) - 3, Math.round(y) - 4, Math.round(x), Math.round(y));
      g.quadraticCurveTo(Math.round(x) + 3, Math.round(y) - 4, Math.round(x) + 7, Math.round(y) - f); g.stroke();
    }
    return;
  }
  if (th.deco === "candy") { // sugar sparkles drifting down
    for (let i = 0; i < 20; i++) {
      const x = ((hash(i, 61) * 1100 + Math.sin(t / 50 + i) * 16 - cx * 0.9) % (vw + 40) + vw + 40) % (vw + 40) - 20;
      const y = ((hash(i, 62) * 800 + t * (0.2 + hash(i, 63) * 0.3) - cy * 0.9) % (vh + 40) + vh + 40) % (vh + 40) - 20;
      g.fillStyle = SPRINKLES[i % 6]; g.fillRect(Math.round(x), Math.round(y), i % 3 ? 1 : 2, i % 3 ? 2 : 1);
    }
    return;
  }
  if (th.deco === "ice") { // tiny glints of frost in the air
    for (let i = 0; i < 18; i++) {
      if (Math.sin(t / 18 + i * 2.3) < 0.7) continue;
      const x = ((hash(i, 31) * 1000 - cx * 0.9) % (vw + 40) + vw + 40) % (vw + 40) - 20, y = ((hash(i, 32) * 700 + Math.sin(t / 80 + i) * 10 - cy * 0.9) % (vh + 40) + vh + 40) % (vh + 40) - 20;
      g.fillStyle = "#cfeeff"; g.fillRect(Math.round(x), Math.round(y) - 1, 1, 3); g.fillRect(Math.round(x) - 1, Math.round(y), 3, 1);
    }
    return;
  }
  for (let i = 0; i < 16; i++) {
    const x = ((hash(i, 11) * 1000 + Math.sin(t / 90 + i) * 30 - cx * 0.9) % (vw + 40) + vw + 40) % (vw + 40) - 20;
    const y = ((hash(i, 12) * 700 + Math.cos(t / 70 + i * 2) * 20 - cy * 0.9) % (vh + 40) + vh + 40) % (vh + 40) - 20;
    if (fire) {
      const on = Math.sin(t / 25 + i * 3) > 0;
      if (!on) continue;
      g.fillStyle = "rgba(220,255,120,.25)"; g.fillRect(Math.round(x) - 2, Math.round(y) - 2, 5, 5);
      g.fillStyle = "#f4ffb0"; g.fillRect(Math.round(x), Math.round(y), 2, 2);
    } else if (!th.sky) {
      g.fillStyle = "rgba(255,240,210,.25)"; g.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
  }
}

// ---------- doors, the exit and pick-ups ----------
// Outdoors a door sits in a little round hill (a mound) that grows out of the ground, so it never stands alone in the
// landscape: when the room has a sky, there is open air beside and above it, ground under the whole mound and no other
// door right next to it. Each theme has its own: a grassy hill in the forest and the sky, a mossy rock by the castle,
// a snowdrift in the snow, a dune by the sea. Elsewhere (against a wall, in a corridor, indoors) it keeps its stone arch.
const HOUSES = {
  forest: { fill: "#6cc04a", light: "#8ed85e", dark: "#3e8a34", stone: "#b0b0b8", tuft: "#4aa83a", chimney: true },
  autumn: { fill: "#b9743b", light: "#e5aa5a", dark: "#82472f", stone: "#b4a58c", tuft: "#d9903c", chimney: true },
  ruins: { fill: "#858270", light: "#aaa890", dark: "#5d6354", stone: "#c2b9a2", moss: "#82905c", chimney: false },
  castle: { fill: "#6c6e88", light: "#8a8ca6", dark: "#4a4c66", stone: "#a9acc2", moss: "#4a7a4a", chimney: false },
  snow: { fill: "#eef4fc", light: "#ffffff", dark: "#b4c4dc", stone: "#8a8ca6", chimney: true, sparkle: true },
  sky: { fill: "#7ac85a", light: "#9ade70", dark: "#4a9a40", stone: "#c8c0d8", tuft: "#5ab048", chimney: false },
  beach: { fill: "#ecd49a", light: "#f8e6b8", dark: "#c8a868", stone: "#d8d0c0", tuft: "#9ab85a", chimney: false, dots: true },
  candy: { fill: "#c8783e", light: "#e8a464", dark: "#8a4a24", stone: "#fff0f6", chimney: true, icing: "#fff8fc", plain: true },
  jungle: { fill: "#4aa83a", light: "#72c852", dark: "#2a7a2e", stone: "#b8a888", tuft: "#3a9a34", chimney: false },
  volcano: { fill: "#5a5058", light: "#7a7078", dark: "#3a3238", stone: "#8a7a70", chimney: true },
  fair: { fill: "#e8344a", light: "#ff7a88", dark: "#a01e30", stone: "#ffd23f", chimney: false, stripes: "#fff4e6", flag: true, plain: true }
};
const HOUSE_BACK = { x: 2, y: -4 }; // from the middle of the top face a little way back, with ground still all round its foot
function doorHouse(d) {
  if (d.house !== undefined) return d.house;
  const theme = themeOf(R), ground = (x, y) => isSolid(cell(x, y)) || isLedge(x, y);
  let ok = !!theme.sky && !!HOUSES[R.theme] && !R.doors.some((o) => o !== d && o.y === d.y && Math.abs(o.x - d.x) < 4);
  const room = (dx, rows) => { // air beside the door and ground under it in this column
    for (let y = d.y - rows; y <= d.y; y++) if (!(dx === 0 && y >= d.y - 1) && (isSolid(cell(d.x + dx, y)) || isLedge(d.x + dx, y))) return false;
    return ground(d.x + dx, d.y + 1);
  };
  for (let dx = -1; ok && dx <= 1; dx++) if (!room(dx, 3)) ok = false;
  d.wide = ok && room(-2, 1) && room(2, 1); // room for a wide, low hill; else a narrower one
  return (d.house = ok ? HOUSES[R.theme] : null);
}
function drawHouse(x, y, h, t, wide = true) {
  const mid = x + TS / 2, bot = y + TS * 2, rx = wide ? 62 : 46, ry = TS * 2 + (wide ? 16 : 22);
  const dome = (ox, oy) => { g.beginPath(); g.ellipse(mid + ox, bot + oy, rx, ry, 0, Math.PI, 0); g.closePath(); };
  // a little chimney pipe with a curl of smoke
  if (h.chimney) {
    g.beginPath(); g.rect(mid + 22, bot - ry + 6, 8, 18); outlined(g, "#7a5a40");
    g.fillStyle = "rgba(235,235,245,.55)";
    for (let i = 0; i < 3; i++) { const k = (t * 0.4 + i * 14) % 42; g.beginPath(); g.arc(mid + 26 + Math.sin((t + i * 30) / 20) * 3 + k * 0.2, bot - ry + 2 - k, 2.5 + k * 0.08, 0, Math.PI * 2); g.fill(); }
  }
  // the hill itself: one round shape, lit from the top left and darker towards the right and the ground, so it looks
  // round without a second outline behind it
  const sh = g.createRadialGradient(mid - rx * 0.3, bot - ry * 0.72, 4, mid - rx * 0.1, bot - ry * 0.4, rx * 1.25);
  sh.addColorStop(0, h.light); sh.addColorStop(0.35, h.fill); sh.addColorStop(0.8, h.fill); sh.addColorStop(1, h.dark);
  dome(0, 0); outlined(g, sh);
  g.save(); dome(0, 0); g.clip();
  if (h.stripes) { g.fillStyle = h.stripes; for (let k = -6; k < 6; k += 2) { g.beginPath(); g.moveTo(mid, bot - ry - 10); g.lineTo(mid + k * rx / 5, bot); g.lineTo(mid + (k + 1) * rx / 5, bot); g.closePath(); g.fill(); } }
  g.fillStyle = "rgba(0,0,0,.10)"; g.beginPath(); g.ellipse(mid + rx * 0.9, bot, rx * 0.45, ry * 1.05, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = "rgba(0,0,0,.08)"; g.fillRect(mid - rx, bot - 6, rx * 2, 6);
  if (h.moss) { g.fillStyle = h.moss; g.beginPath(); g.ellipse(mid - 4, bot - ry + 6, 34, 12, 0, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = h.dark;
  for (let i = 0; i < 14; i++) { // little texture: tufts, stones, specks of sand or snow
    const k = hash(x + i, y, 7), px = Math.round(mid - rx + 8 + k * (rx * 2 - 16)), py = Math.round(bot - 6 - hash(x, y + i, 8) * (ry - 20));
    if (h.plain) continue;
    if (h.dots) g.fillRect(px, py, 2, 1);
    else if (h.sparkle) { g.fillStyle = "#ffffff"; g.fillRect(px, py, 1, 1); g.fillStyle = h.dark; }
    else if (h.moss !== undefined) g.fillRect(px, py, 5, 1);
    else { g.fillRect(px, py, 1, 3); g.fillRect(px + 2, py + 1, 1, 2); }
  }
  g.restore();
  if (h.icing) { // icing poured over the top of the gingerbread house, dripping down, with gumdrops on it
    g.save(); dome(0, 0); g.clip();
    g.beginPath(); g.ellipse(mid, bot, rx + 2, ry + 2, 0, Math.PI, 0);
    for (let k = 0; k <= 12; k++) { const a = -k / 12 * Math.PI, ex = mid + Math.cos(a) * rx, ey = bot + Math.sin(a) * ry; g.lineTo(ex, ey + 10 + (k % 3 === 1 ? 9 : k % 2 ? 4 : 0)); }
    g.closePath(); g.fillStyle = h.icing; g.fill();
    g.restore();
    for (let k = 1; k < 6; k++) { const a = -Math.PI * (0.15 + k * 0.14), ex = mid + Math.cos(a) * (rx - 10), ey = bot + Math.sin(a) * (ry - 8); g.beginPath(); g.arc(ex, ey, 3.5, 0, Math.PI * 2); outlined(g, SPRINKLES[k % 5], 1.5); }
  }
  if (h.flag) { // a pennant on top of the tent
    g.fillStyle = OL; g.fillRect(mid - 1, bot - ry - 22, 3, 22);
    g.beginPath(); g.moveTo(mid + 2, bot - ry - 22); g.lineTo(mid + 18, bot - ry - 17 + Math.sin(t / 9) * 2); g.lineTo(mid + 2, bot - ry - 12); g.closePath(); outlined(g, "#ffd23f", 1.5);
  }
  // grass or marram on top
  if (h.tuft) { g.strokeStyle = h.tuft; g.lineWidth = 1.5; g.beginPath(); for (const [tx, k] of [[-14, -1], [-10, 1], [8, -1], [12, 1], [16, 0]]) { const ty = bot - Math.sqrt(Math.max(0, 1 - (tx / rx) ** 2)) * ry + 1; g.moveTo(mid + tx, ty); g.lineTo(mid + tx + k * 3, ty - 6); } g.stroke(); }
  // a round window beside the door, lit from inside
  const wx = x + TS + 15, wy = y + 16;
  g.beginPath(); g.arc(wx, wy, 7, 0, Math.PI * 2); outlined(g, h.stone, 1.5);
  g.beginPath(); g.arc(wx, wy, 5, 0, Math.PI * 2); g.fillStyle = "#ffe08a"; g.fill();
  g.fillStyle = "#7a5a40"; g.fillRect(wx - 1, wy - 5, 2, 10); g.fillRect(wx - 5, wy - 1, 10, 2);
  // a frame of stones round the door
  rr(g, x - 5, y - 8, TS + 10, TS * 2 + 8, 19); outlined(g, h.stone);
  g.fillStyle = "rgba(0,0,0,.25)";
  for (const [jx, jy] of [[-4, 10], [-4, 30], [-4, 50], [TS + 1, 18], [TS + 1, 40], [6, -6], [TS - 8, -6]]) g.fillRect(x + jx, y + jy, 3, 1);
}
function drawDoor(d, t, near) {
  const house = doorHouse(d);
  // the hill stands a little way back on the top face (HOUSE_BACK), with a stone doorstep down to the path
  const x = d.x * TS + (house ? HOUSE_BACK.x : 0), y = (d.y - 1) * TS + (house ? HOUSE_BACK.y : 0), hue = (parseInt(d.n, 10) * 67) % 360;
  if (house) { g.fillStyle = "rgba(0,0,0,.18)"; g.beginPath(); g.ellipse(x + TS / 2 + DX / 2, y + TS * 2 + 1, d.wide ? 68 : 52, 5, 0, 0, Math.PI * 2); g.fill(); drawHouse(x, y, house, t, d.wide); } // a soft shadow round its foot
  else {
  // stone arch
  x0(g, x - 6, y - 10, TS + 12, TS * 2 + 10, 18, "#8a8ca6");
  g.fillStyle = "#b8bbd0"; g.fillRect(x - 4, y + 8, 3, TS * 2 - 10);
  g.fillStyle = "#5c5e78"; g.fillRect(x + TS + 1, y + 8, 3, TS * 2 - 10);
  for (let i = 0; i < 4; i++) { g.fillStyle = "#5c5e78"; g.fillRect(x - 6, y + 14 + i * 13, 6, 1); g.fillRect(x + TS, y + 20 + i * 13, 6, 1); }
  // keystone
  g.beginPath(); g.moveTo(x + 10, y - 12); g.lineTo(x + 22, y - 12); g.lineTo(x + 20, y - 2); g.lineTo(x + 12, y - 2); g.closePath(); outlined(g, "#a9acc2");
  }
  // going through: the door swings open a little as the picture fades, showing the dark behind it
  const open = fade && fade.from === d ? Math.min(1, fade.t / 8) : 0;
  if (open) { rr(g, x + 1, y - 2, TS - 2, TS * 2 + 2, 13); g.fillStyle = "#140e1c"; g.fill(); g.save(); g.translate(x + 1, 0); g.scale(1 - 0.55 * open, 1); g.translate(-(x + 1), 0); }
  // wooden door
  rr(g, x + 1, y - 2, TS - 2, TS * 2 + 2, 13); outlined(g, `hsl(${hue} 42% 38%)`);
  g.fillStyle = `hsl(${hue} 42% 30%)`; g.fillRect(x + 10, y, 1, TS * 2); g.fillRect(x + 21, y, 1, TS * 2);
  g.fillStyle = `hsl(${hue} 50% 52%)`; g.fillRect(x + 3, y + 6, 2, TS * 2 - 8);
  g.fillStyle = OL; g.fillRect(x + 1, y + 22, TS - 2, 4); g.fillRect(x + 1, y + 48, TS - 2, 4);
  g.fillStyle = "#8a8ca0"; g.fillRect(x + 2, y + 23, TS - 4, 2); g.fillRect(x + 2, y + 49, TS - 4, 2);
  g.strokeStyle = "#ffd23f"; g.lineWidth = 1.5; g.beginPath(); g.arc(x + 24, y + 37, 3, 0, Math.PI * 2); g.stroke();
  if (open) g.restore();
  if (house) { // the doorstep: a flat stone on the top face, from the door to the path
    const b = y + TS * 2, f = b - HOUSE_BACK.y; // the hill's foot and the middle of the top face
    quad(g, x + 2, b, x + TS - 2, b, x + TS - 2 - HOUSE_BACK.x, f + 1, x + 2 - HOUSE_BACK.x, f + 1); outlined(g, "#c8c0ae", 1);
    g.fillStyle = "#a8a08e"; g.fillRect(x + 4 - HOUSE_BACK.x, f, TS - 6, 2);
  }
  if (house) { // a ladder beside the hill stands in front of it: draw its rungs again on top (6 px down, like the room cache)
    for (let cy = d.y - 4; cy <= d.y; cy++) for (let cx = d.x - 3; cx <= d.x + 3; cx++) if (cell(cx, cy) === "|") ladder(g, cx * TS, cy * TS + 6, cell(cx, cy - 1) !== "|");
  }
  if (near) hint(x + 16, y - 24, t);
}
function x0(c, x, y, w, h, r, fill) { rr(c, x, y, w, h, r); outlined(c, fill); }

function drawExit(e, t, near) {
  const x = e.x * TS - 16, y = (e.y - 1) * TS - 18, w = TS + 32, h = TS * 2 + 18;
  // light
  g.globalCompositeOperation = "lighter";
  const gl = g.createRadialGradient(x + w / 2, y + h / 2, 4, x + w / 2, y + h / 2, 70);
  gl.addColorStop(0, "rgba(255,220,120,.35)"); gl.addColorStop(1, "rgba(255,180,80,0)");
  g.fillStyle = gl; g.fillRect(x - 40, y - 40, w + 80, h + 80);
  g.globalCompositeOperation = "source-over";
  // the frame
  x0(g, x, y, w, h, 30, "#8a7a9a");
  g.fillStyle = "#b6a8c8"; g.fillRect(x + 4, y + 26, 3, h - 30);
  // the swirling portal
  g.save(); rr(g, x + 8, y + 8, w - 16, h - 8, 24); g.clip();
  const pg = g.createRadialGradient(x + w / 2, y + h / 2, 2, x + w / 2, y + h / 2, 50);
  pg.addColorStop(0, "#fff8d0"); pg.addColorStop(0.5, "#ffc94a"); pg.addColorStop(1, "#ff7a3a");
  g.fillStyle = pg; g.fillRect(x, y, w, h);
  g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = 2;
  for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(x + w / 2, y + h / 2 + 4, 6 + ((t / 2 + i * 12) % 36), 10 + ((t / 2 + i * 12) % 36) * 1.4, 0, 0, Math.PI * 2); g.stroke(); }
  g.restore();
  g.strokeStyle = OL; g.lineWidth = 2; rr(g, x + 8, y + 8, w - 16, h - 8, 24); g.stroke();
  // the sign
  rr(g, x + 4, y - 16, w - 8, 16, 3); outlined(g, "#7a4a28");
  g.fillStyle = "#ffd23f"; g.font = "bold 10px system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText(T("EXIT", "UIT"), x + w / 2, y - 7.5);
  star(x + 8, y + 2, 4, "#ffd23f"); star(x + w - 8, y + 2, 4, "#ffd23f");
  if (near) hint(x + w / 2, y - 30, t);
}

function hint(x, y, t) {
  const yy = Math.round(y + Math.sin(t / 6) * 3);
  g.beginPath(); g.moveTo(x, yy - 8); g.lineTo(x + 8, yy); g.lineTo(x + 3, yy); g.lineTo(x + 3, yy + 7); g.lineTo(x - 3, yy + 7); g.lineTo(x - 3, yy); g.lineTo(x - 8, yy); g.closePath();
  outlined(g, "#ffffff");
}

function star(x, y, r, col) {
  g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr2 = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2); }
  g.closePath(); g.fillStyle = col; g.fill();
}

const GEM_COL = [["#2fb8e0", "#9ff0ff", "#1a6a9a"], ["#e03fa8", "#ffaae0", "#8a1a64"], ["#3fc85a", "#b0ffb8", "#1a7a30"]];
function drawGem(gm, t) {
  const [m, l, d] = GEM_COL[(gm.x * 7 + gm.y) % 3];
  const x = Math.round((gm.x + 0.5) * TS), y = Math.round((gm.y + 0.5) * TS + Math.sin(t / 15 + gm.x) * 3);
  g.beginPath(); g.moveTo(x - 5, y - 9); g.lineTo(x + 5, y - 9); g.lineTo(x + 9, y - 3); g.lineTo(x, y + 9); g.lineTo(x - 9, y - 3); g.closePath();
  outlined(g, m);
  g.fillStyle = l; g.beginPath(); g.moveTo(x - 5, y - 8); g.lineTo(x + 1, y - 8); g.lineTo(x - 2, y - 3); g.lineTo(x - 8, y - 3); g.closePath(); g.fill();
  g.fillStyle = d; g.beginPath(); g.moveTo(x + 8, y - 3); g.lineTo(x, y + 8); g.lineTo(x + 2, y - 3); g.closePath(); g.fill();
  g.fillStyle = "#fff"; g.fillRect(x - 4, y - 7, 2, 1);
  if ((t + gm.x * 13) % 100 < 10) star(x + 6, y - 9, 3 + ((t + gm.x * 13) % 100) * 0.2, "#ffffff");
}

function drawJournalPage(page, t) {
  const x = Math.round((page.x + 0.5) * TS), y = Math.round((page.y + 0.5) * TS + Math.sin(t / 18) * 2);
  g.save(); g.translate(x, y); g.rotate(-0.12);
  rr(g, -7, -9, 14, 18, 2); outlined(g, "#fff1c8", 1.5);
  g.fillStyle = "#b38c5a"; g.fillRect(-4, -5, 8, 1); g.fillRect(-4, -1, 8, 1); g.fillRect(-4, 3, 5, 1);
  g.restore();
}

// The maker's notes in secret hollows (room.notes): letters carved in wood, a brass plate, a sign, a paper, a box or a
// lost mug. A little sparkle until Timmy has read it; standing by it shows its text in a speech bubble.
function drawNote(n, t) {
  const x = Math.round((n.x + 0.5) * TS), y = Math.round((n.y + 0.5) * TS);
  g.save(); g.translate(x, y);
  if (n.kind === "carve") { // P.W. and a heart scratched in the wood
    g.fillStyle = "rgba(0,0,0,.35)"; g.fillRect(-9, -6, 1, 9); g.fillRect(-8, -6, 4, 1); g.fillRect(-5, -5, 1, 3); g.fillRect(-8, -2, 3, 1);
    g.fillRect(-1, -6, 1, 9); g.fillRect(0, 2, 2, 1); g.fillRect(2, -2, 1, 4); g.fillRect(3, 2, 2, 1); g.fillRect(5, -6, 1, 9);
    g.fillStyle = "#e06a7a"; g.fillRect(-3, 6, 2, 2); g.fillRect(0, 6, 2, 2); g.fillRect(-3, 7, 5, 2); g.fillRect(-2, 9, 3, 1); g.fillRect(-1, 10, 1, 1);
  } else if (n.kind === "plate" || n.kind === "sign") {
    const brass = n.kind === "plate";
    if (!brass) { g.fillStyle = "#6b4a2a"; g.fillRect(-1, 5, 2, 10); }
    rr(g, -11, -7, 22, 13, 2); outlined(g, brass ? "#d9a441" : "#f2d48a", 1.5);
    g.fillStyle = brass ? "#8a5a1a" : "#6b4a2a"; g.fillRect(-7, -3, 14, 1); g.fillRect(-7, 0, 10, 1); g.fillRect(-7, 3, 12, 1);
    if (brass) { g.fillStyle = "#fff3c0"; g.fillRect(-9, -5, 1, 1); g.fillRect(8, -5, 1, 1); g.fillRect(-9, 3, 1, 1); g.fillRect(8, 3, 1, 1); }
  } else if (n.kind === "paper") {
    g.rotate(0.1); rr(g, -8, -10, 16, 20, 1); outlined(g, "#f6f0dc", 1.5);
    g.fillStyle = "#ffd75e"; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 2 : 5; g.lineTo(Math.cos(a) * r, -3 + Math.sin(a) * r); } g.fill();
    g.fillStyle = "#9a8a6a"; g.fillRect(-5, 5, 10, 1); g.fillRect(-5, 7, 7, 1);
  } else if (n.kind === "box" || n.kind === "mug") { // on a little shelf on the back wall (the floor may hold gems)
    g.fillStyle = OL; g.fillRect(-14, 9, 28, 4); g.fillStyle = "#9a6a3a"; g.fillRect(-13, 10, 26, 2);
    g.fillStyle = "#6b4a2a"; g.fillRect(-11, 13, 2, 4); g.fillRect(9, 13, 2, 4);
    g.translate(0, 9);
  }
  if (n.kind === "box") { // a cardboard box with "P." on it
    rr(g, -12, -14, 24, 14, 1); outlined(g, "#c9925a", 1.5);
    g.fillStyle = "#a87240"; g.fillRect(-12, -14, 24, 3); g.fillStyle = "#e8d8b0"; g.fillRect(-5, -9, 10, 6);
    g.fillStyle = "#5a3a20"; g.fillRect(-3, -8, 1, 4); g.fillRect(-2, -8, 2, 1); g.fillRect(0, -7, 1, 1); g.fillRect(-2, -6, 2, 1); g.fillRect(2, -5, 1, 1);
  } else if (n.kind === "mug") { // a coffee mug, a bubble rising from it now and then
    rr(g, -6, -11, 11, 11, 2); outlined(g, "#f4f4f4", 1.5);
    g.beginPath(); g.arc(6, -6, 3, -Math.PI / 2, Math.PI / 2); g.strokeStyle = OL; g.lineWidth = 3; g.stroke(); g.strokeStyle = "#f4f4f4"; g.lineWidth = 1.5; g.stroke();
    g.fillStyle = "#e05a4a"; g.fillRect(-4, -7, 7, 3);
    const b = (t % 90) / 90; g.fillStyle = "rgba(210,240,255,.7)"; g.beginPath(); g.arc(Math.sin(t / 9) * 2, -14 - b * 22, 1.5 + b, 0, Math.PI * 2); g.fill();
  }
  g.restore();
  if (!n.read) { // a twinkle so the note is noticed
    const a = 0.5 + 0.5 * Math.sin(t / 8), sx = x + 10, sy = y - 10;
    g.fillStyle = `rgba(255,240,170,${a})`; g.fillRect(sx - 3, sy, 7, 1); g.fillRect(sx, sy - 3, 1, 7);
  }
}

function drawKey(k, x, y, s = 1) {
  g.save(); g.translate(Math.round(x), Math.round(y)); g.scale(s, s);
  g.beginPath(); g.arc(-7, 0, 7, 0, Math.PI * 2); outlined(g, KEY_COLOUR[k]);
  g.beginPath(); g.rect(-1, -2.5, 16, 5); g.rect(10, 1, 3, 6); g.rect(5, 1, 3, 4); outlined(g, KEY_COLOUR[k]);
  g.fillStyle = KEY_COLOUR[k]; g.fillRect(-2, -1.5, 4, 3);
  g.fillStyle = "#fff"; g.beginPath(); g.arc(-7, 0, 3, 0, Math.PI * 2); g.fill();
  g.fillStyle = "rgba(255,255,255,.6)"; g.fillRect(-11, -4, 3, 2); g.fillRect(1, -2, 10, 1);
  g.restore();
}

// ---------- tools ----------
function drawUmbrellaItem(x, y, s = 1) { // closed, leaning
  g.save(); g.translate(Math.round(x), Math.round(y)); g.scale(s, s); g.rotate(-0.5);
  g.beginPath(); g.moveTo(0, -14); g.lineTo(5, 6); g.lineTo(-5, 6); g.closePath(); outlined(g, "#e8453c");
  g.fillStyle = "#fff"; g.beginPath(); g.moveTo(0, -12); g.lineTo(2, 5); g.lineTo(-1, 5); g.closePath(); g.fill();
  limb(0, 6, 0, 13, 2, "#7a4a28");
  g.strokeStyle = OL; g.lineWidth = 4; g.beginPath(); g.arc(-3, 13, 3, 0, Math.PI); g.stroke();
  g.strokeStyle = "#7a4a28"; g.lineWidth = 2; g.stroke();
  g.restore();
}
function drawHookHead(x, y, ang, s = 1) { // three prongs on a shaft, pointing along ang
  g.save(); g.translate(Math.round(x), Math.round(y)); g.rotate(ang); g.scale(s, s);
  for (const a of [-0.9, 0, 0.9]) {
    g.save(); g.rotate(a);
    g.beginPath(); g.moveTo(0, -1.5); g.lineTo(8, -1.5); g.quadraticCurveTo(11, 0, 8, 3); g.lineTo(6, 2); g.quadraticCurveTo(8, 0, 6, 1.5); g.lineTo(0, 1.5); g.closePath();
    outlined(g, "#b8bccb", 1.5);
    g.restore();
  }
  g.beginPath(); g.rect(-7, -2, 8, 4); outlined(g, "#8a8ca0", 1.5);
  g.restore();
}
function drawHookItem(x, y, s = 1) { // a coil of rope with the hook on top
  g.save(); g.translate(Math.round(x), Math.round(y)); g.scale(s, s);
  for (let i = 0; i < 3; i++) { g.strokeStyle = OL; g.lineWidth = 5; g.beginPath(); g.ellipse(0, 6 - i * 3, 9, 4, 0, 0, Math.PI * 2); g.stroke(); g.strokeStyle = "#d8b070"; g.lineWidth = 3; g.stroke(); }
  drawHookHead(2, -7, -Math.PI / 2, 1);
  g.restore();
}
function drawToolItem(t, time) {
  const x = (t.x + 0.5) * TS, y = (t.y + 0.5) * TS + Math.sin(time / 12) * 3;
  g.globalCompositeOperation = "lighter";
  const gl = g.createRadialGradient(x, y, 2, x, y, 30);
  gl.addColorStop(0, "rgba(255,224,138,.6)"); gl.addColorStop(1, "rgba(255,224,138,0)");
  g.fillStyle = gl; g.fillRect(x - 30, y - 30, 60, 60);
  g.globalCompositeOperation = "source-over";
  if (t.t === "umbrella") drawUmbrellaItem(x, y, 1.3); else if (t.t === "hook") drawHookItem(x, y, 1.2); else if (t.t === "dive") drawDivingGearItem(x, y); else drawFlashlight(x, y, -0.3, 1.4, false);
  if (time % 50 < 10) star(x + 12, y - 12, 3, "#fff");
}

// the diving gear lying in the level: a pair of yellow flippers behind a mask with its snorkel
function drawDivingGearItem(x, y) {
  for (const [dx, rot] of [[-7, -0.5], [6, 0.4]]) { // the flippers
    g.save(); g.translate(x + dx, y + 6); g.rotate(rot);
    g.beginPath(); g.moveTo(-3, -8); g.lineTo(3, -8); g.lineTo(7, 8); g.quadraticCurveTo(0, 11, -7, 8); g.closePath(); outlined(g, "#f2c230", 1.5);
    g.fillStyle = "#c89a20"; g.fillRect(-1, -2, 2, 8);
    g.restore();
  }
  limb(x + 9, y - 2, x + 10, y - 16, 3, "#2f8fd8"); // the snorkel
  rr(g, x + 7, y - 19, 6, 4, 2); outlined(g, "#e8453c", 1.2);
  rr(g, x - 11, y - 9, 22, 11, 5); outlined(g, "#2a5fa8"); // the mask: a blue rim round the glass
  g.fillStyle = "#bfe8ff"; rr(g, x - 9, y - 7, 18, 7, 3); g.fill();
  g.fillStyle = "#ffffff"; g.fillRect(x - 7, y - 6, 4, 2);
}

// Timmy diving (with the diving gear): stretched out like a fish, flippers kicking behind, arms sweeping, a mask on
// his face, a snorkel by his beanie, a black wetsuit with green stripes and orange cuffs, and a yellow air tank on
// his back; a trail of bubbles when he swims under water
function drawDiver(px, py, t) {
  if (P.inv > 0 && Math.floor(P.inv / 4) % 2) return;
  const s = P.swim, fx = Math.round(px + P.w / 2), fy = Math.round(py + P.h / 2 + 2), skin = "#f4c9a0";
  const kick = Math.sin(t / (s.moving ? 4 : 10)) * (s.moving ? 1 : 0.5), sweep = Math.sin(t / (s.moving ? 6 : 14));
  const tilt = s.under ? Math.max(-0.5, Math.min(0.5, P.vy * 0.16)) * P.face : 0;
  g.save(); g.translate(fx, fy); g.scale(P.face, 1); g.rotate(tilt * P.face);
  // legs out behind in the black wetsuit, kicking, with flippers
  for (const [ly, k, col] of [[-2, kick, "#1c1e26"], [2, -kick, "#2c2f3a"]]) {
    limb(-6, ly, -18, ly + k * 3, 5, col);
    g.fillStyle = "#e8862e"; g.fillRect(-19, ly + k * 3 - 2, 2, 4); // an orange cuff at the ankle
    g.save(); g.translate(-19, ly + k * 3); g.rotate(k * 0.4);
    g.beginPath(); g.moveTo(0, -2.5); g.lineTo(-11, -5); g.lineTo(-11, 5); g.lineTo(0, 2.5); g.closePath(); outlined(g, "#f2c230", 1.2);
    g.restore();
  }
  // the back arm sweeping
  limb(4, 2, 4 + sweep * 9, 7 + Math.abs(sweep) * 2, 4, "#1c1e26");
  // the body in the black wetsuit, with a green stripe down its side, and the yellow air tank on his back
  rr(g, -10, -6, 20, 12, 5); outlined(g, "#2c2f3a");
  g.fillStyle = dye("#3fa05a"); g.fillRect(-8, -1, 16, 2);
  g.fillStyle = "#4a4e5c"; g.fillRect(-7, -4, 12, 1); // the sheen of the rubber
  rr(g, -9, -12, 15, 7, 3.5); outlined(g, "#f2c230");
  g.fillStyle = "#fff0a0"; g.fillRect(-7, -11, 9, 1);
  g.fillStyle = "#9aa8b8"; g.fillRect(6, -11, 3, 5);
  // the front arm sweeping, the hand
  const ax = 8 + sweep * 10, ay = 4 - Math.abs(sweep) * 3;
  limb(5, 0, ax, ay, 4, "#2c2f3a");
  g.fillStyle = "#e8862e"; g.fillRect(Math.round(ax) - 2, Math.round(ay) - 2, 2, 4); // an orange cuff at the wrist
  g.beginPath(); g.arc(ax + 1, ay, 2.5, 0, Math.PI * 2); outlined(g, skin, 1.5);
  // the head, looking ahead, with the mask, the snorkel and the beanie
  g.save(); g.translate(15, -3);
  g.beginPath(); g.arc(0, 0, 9.5, 0, Math.PI * 2); outlined(g, skin);
  g.fillStyle = "#8a4a20"; g.fillRect(-9, -1, 4, 5);
  rr(g, -1, -5, 11, 8, 3.5); outlined(g, "#2a5fa8", 1.5); // the mask
  g.fillStyle = "#bfe8ff"; rr(g, 1, -3.5, 7.5, 5, 2); g.fill();
  g.fillStyle = OL; g.fillRect(5, -2, 2, 3); // his eye behind the glass
  g.fillStyle = "#ffffff"; g.fillRect(2, -3, 2, 1);
  g.fillStyle = "#2a5fa8"; g.fillRect(-9, -3, 8, 2); // the strap
  g.fillStyle = OL; g.beginPath(); g.arc(5, 5.5, 2, 0.1, Math.PI - 0.1); g.fill(); // a little smile
  limb(-3, -6, -2, -17, 2.5, "#2f8fd8"); // the snorkel
  g.fillStyle = "#e8453c"; g.fillRect(-4, -19, 4, 3);
  g.beginPath(); g.arc(0, -1, 10, Math.PI, 0); g.closePath(); outlined(g, dye("#e8862e"));
  rr(g, -10.5, -3, 21, 5, 2); outlined(g, dye("#c4641e"), 1.5);
  g.beginPath(); g.arc(-12, -7 + Math.sin(t / 8), 3.5, 0, Math.PI * 2); outlined(g, "#fff3d6", 1.5); // the pompom floats
  g.restore();
  g.restore();
  if (!s.under) for (let i = 0; i < 2; i++) { // rings spreading on the water at the surface
    const k = ((t + i * 20) % 40) / 40, wl = Math.round(s.surf + 3);
    g.strokeStyle = `rgba(255,255,255,${0.6 * (1 - k)})`; g.lineWidth = 1;
    g.beginPath(); g.ellipse(fx, wl + 1, 14 + k * 18, 2 + k * 2, 0, 0, Math.PI * 2); g.stroke();
  }
}

// the open umbrella above Timmy's head, red and white
function drawOpenUmbrella(cx, top, t) {
  const sway = Math.sin(t / 10) * 1.5, ux = cx + sway, uy = top - 16;
  limb(cx + P.face * 3, top + 18, ux, uy + 2, 2, "#7a4a28");
  g.beginPath(); g.moveTo(ux - 22, uy + 4);
  g.quadraticCurveTo(ux, uy - 22, ux + 22, uy + 4);
  for (let i = 4; i >= 0; i--) g.quadraticCurveTo(ux - 22 + i * 8.8 + 4.4, uy - 1, ux - 22 + i * 8.8, uy + 4);
  g.closePath(); outlined(g, "#e8453c");
  g.save(); g.clip();
  g.fillStyle = "#fff"; for (const dx of [-13, 4]) { g.beginPath(); g.moveTo(ux, uy - 16); g.lineTo(ux + dx, uy + 6); g.lineTo(ux + dx + 9, uy + 6); g.closePath(); g.fill(); }
  g.restore();
  g.fillStyle = OL; g.fillRect(ux - 1, uy - 18, 2, 4);
}

// the rope from Timmy's hand to the hook (flying, pulling or hanging)
function drawRope() {
  const h = P.hook; if (!h) return;
  const hx = Math.round(P.x + P.w / 2 + P.face * 3), hy = Math.round(P.y + (h.phase === "hang" || h.phase === "pull" ? 2 : 14));
  let ex, ey;
  if (h.phase === "miss") { ex = hx + h.dx * h.len; ey = hy + h.dy * h.len; }
  else if (h.phase === "catch") { const tx = h.e.x + h.e.w / 2, ty = h.e.y + h.e.h / 2, d = Math.hypot(tx - hx, ty - hy) || 1, l = Math.min(h.len, d); ex = hx + ((tx - hx) / d) * l; ey = hy + ((ty - hy) / d) * l; }
  else if (h.phase === "fly") { const d = Math.hypot(h.ring.cx - hx, h.ring.cy - hy) || 1, l = Math.min(h.len, d); ex = hx + ((h.ring.cx - hx) / d) * l; ey = hy + ((h.ring.cy - hy) / d) * l; }
  else { ex = h.ring.cx; ey = h.ring.cy; }
  g.strokeStyle = OL; g.lineWidth = 3.5; g.beginPath(); g.moveTo(hx, hy); g.lineTo(ex, ey); g.stroke();
  g.strokeStyle = "#d8b070"; g.lineWidth = 1.8; g.stroke();
  if (h.phase === "miss" || h.phase === "fly" || h.phase === "catch") drawHookHead(ex, ey, Math.atan2(ey - hy, ex - hx), 0.8);
}

// where the hook would go: a soft pulsing circle around that ring
function drawHookAim(t) {
  if (tool !== "hook" || P.hook || mode !== "play") return;
  const a = hookAim(); if (!a) return;
  const x = a.r ? a.r.cx : a.e.x + a.e.w / 2, y = a.r ? a.r.cy : a.e.y + a.e.h / 2;
  const rad = (a.r ? 13 : 17) + Math.sin(t / 6) * 2;
  g.strokeStyle = a.r ? "rgba(255,255,255,.75)" : "rgba(255,224,138,.85)"; g.lineWidth = 1.5; g.setLineDash([4, 3]);
  g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
}

// ---------- friends ----------
// a spring mushroom: a fat, bouncy cap with spots and a sleepy smile on the stem; it squashes when you bounce
// in the toy factory a spring is a jack-in-the-box: a painted box with a smiling head on a coil that peeks out of its lid,
// and when Timmy bounces off it the head springs up out of the box
function drawJackBox(sp, t) {
  const pop = sp.squash > 0 ? Math.sin((sp.squash / 12) * Math.PI) : 0;
  const mx = sp.x * TS + 16, gy = (sp.y + 1) * TS, by = gy - 26; // the box fills the tile: you land on its lid
  const rattle = Math.sin(t / 11 + sp.x * 3) > 0.93 ? 0.2 : 0; // now and then the lid rattles: something is inside
  const headY = by + 8 - pop * 30;
  if (pop > 0.05) { // the coil, from the bottom of the box up to the head
    for (const [c, w] of [[OL, 3], ["#c8ccd8", 1.5]]) {
      g.strokeStyle = c; g.lineWidth = w; g.beginPath();
      for (let y = by + 18, i = 0; y > headY + 4; y -= 3, i++) g.lineTo(mx + (i % 2 ? 4 : -4), y);
      g.stroke();
    }
    // the head: round and cheerful, with a little pointed hat
    g.beginPath(); g.arc(mx, headY, 7, 0, Math.PI * 2); outlined(g, "#ffd8b0");
    g.beginPath(); g.moveTo(mx - 6, headY - 4); g.lineTo(mx, headY - 15); g.lineTo(mx + 6, headY - 4); g.closePath(); outlined(g, "#8a5ad8");
    g.fillStyle = "#ffd23a"; g.beginPath(); g.arc(mx, headY - 15, 2, 0, Math.PI * 2); g.fill();
    g.fillStyle = OL; g.fillRect(mx - 3, headY - 1, 2, 2); g.fillRect(mx + 2, headY - 1, 2, 2);
    g.beginPath(); g.arc(mx, headY + 2, 3, 0.1, Math.PI - 0.1); g.strokeStyle = OL; g.lineWidth = 1.2; g.stroke();
    g.fillStyle = "#ff8aa8"; g.fillRect(mx - 6, headY + 1, 2, 1); g.fillRect(mx + 5, headY + 1, 2, 1);
  }
  // the box, painted with stars, with a crank on its side
  rr(g, mx - 14, by, 28, 26, 2); outlined(g, "#e0463c");
  g.fillStyle = "#ffd23a"; for (const [dx, dy] of [[-7, 8], [6, 15], [-3, 19]]) { g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 1.5 : 3.5, a = -Math.PI / 2 + i * Math.PI / 5; g.lineTo(mx + dx + Math.cos(a) * r, by + dy + Math.sin(a) * r); } g.closePath(); g.fill(); }
  g.fillStyle = "rgba(255,255,255,.35)"; g.fillRect(mx - 12, by + 2, 24, 2);
  g.fillStyle = OL; g.fillRect(mx + 13, by + 11, 5, 3); g.fillRect(mx + 16, by + 7, 3, 9);
  g.fillStyle = "#ffd23a"; g.fillRect(mx + 17, by + 8, 1, 7);
  // the lid, hinged at the back right: shut, rattling now and then, flung open when it springs
  const lid = pop > 0.05 ? 0.4 + pop * 1.4 : rattle;
  g.save(); g.translate(mx + 15, by + 1); g.rotate(lid); rr(g, -30, -5, 30, 6, 1); outlined(g, "#3a8ad8"); g.restore();
  if (sp.squash > 6) for (let i = 0; i < 2; i++) star(mx + (i ? 20 : -20), headY - 6, 3, "#fff");
}

function drawSpring(sp, t) {
  if (R.theme === "factory") return drawJackBox(sp, t);
  const sq = sp.squash > 0 ? Math.sin((sp.squash / 12) * Math.PI) : 0;
  const mx = sp.x * TS + 16, gy = (sp.y + 1) * TS, capY = gy - 22 + sq * 7, wob = sq * 4;
  // stem with a face
  rr(g, mx - 7, capY + 2, 14, gy - capY - 2, 4); outlined(g, "#f3e6cc");
  g.fillStyle = OL; g.fillRect(mx - 4, capY + 9, 2, 2); g.fillRect(mx + 2, capY + 9, 2, 2);
  g.beginPath(); g.arc(mx, capY + 13, 2.5, 0.1, Math.PI - 0.1); g.strokeStyle = OL; g.lineWidth = 1.2; g.stroke();
  g.fillStyle = "#ff9ab0"; g.fillRect(mx - 6, capY + 12, 2, 1); g.fillRect(mx + 4, capY + 12, 2, 1);
  // the cap
  g.beginPath(); g.ellipse(mx, capY + 3, 16 + wob, 12 - sq * 3, 0, Math.PI, 0); g.closePath(); outlined(g, "#5a8cff");
  g.fillStyle = "#3a62d0"; g.fillRect(mx - 15 - wob, capY + 1, 30 + wob * 2, 2);
  g.fillStyle = "#fff"; for (const [dx, dy, r] of [[-8, -4, 3], [3, -7, 2.5], [9, -2, 2], [-1, -1, 1.5]]) { g.beginPath(); g.arc(mx + dx, capY + dy, r, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = "rgba(255,255,255,.45)"; g.fillRect(mx - 10, capY - 7, 5, 2);
  if (sp.squash > 6) for (let i = 0; i < 2; i++) star(mx + (i ? 18 : -18), capY - 6, 3, "#fff");
}

// the bouncy jelly: round, see-through, big eyes; stretches going up, squashes on the ground
function drawJelly(f, t) {
  const sq = f.squash > 0 ? f.squash / 10 : 0, stretch = Math.min(0.25, Math.abs(f.vy) / 20);
  const w = f.w * (1 + sq * 0.35 - stretch * 0.4), h = f.h * (1 - sq * 0.35 + stretch);
  const cx = Math.round(f.x + f.w / 2), by = Math.round(f.y + f.h);
  // a soft shadow on the ground when it is up in the air
  const lift = (f.base - (f.y + f.h)) / FRIENDS.hopHigh;
  g.fillStyle = `rgba(0,0,0,${0.25 * (1 - lift)})`; g.beginPath(); g.ellipse(cx, f.base - 1, 12 * (1 - lift * 0.5), 3, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.moveTo(cx - w / 2, by); g.quadraticCurveTo(cx - w / 2 - 2, by - h, cx, by - h); g.quadraticCurveTo(cx + w / 2 + 2, by - h, cx + w / 2, by); g.closePath();
  g.globalAlpha = 0.88; outlined(g, "#5ee0a0"); g.globalAlpha = 1;
  g.fillStyle = "rgba(255,255,255,.6)"; g.beginPath(); g.ellipse(cx - w / 4, by - h * 0.7, 3, 5, -0.5, 0, Math.PI * 2); g.fill();
  const ey = by - h * 0.55;
  for (const dx of [-5, 5]) { g.fillStyle = "#fff"; g.beginPath(); g.ellipse(cx + dx, ey, 3.5, 4.5, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = OL; g.beginPath(); g.arc(cx + dx + (P.x > f.x ? 1 : -1), ey + 1, 2, 0, Math.PI * 2); g.fill(); g.fillStyle = "#fff"; g.fillRect(cx + dx - 1, ey - 2, 1, 1); }
  g.fillStyle = "#ff8aa8"; g.fillRect(cx - 10, ey + 4, 3, 2); g.fillRect(cx + 7, ey + 4, 3, 2);
  g.strokeStyle = OL; g.lineWidth = 1.3; g.beginPath(); g.arc(cx, ey + 4, f.vy < -1 ? 3 : 2, 0.2, Math.PI - 0.2); g.stroke();
}

// a caterpillar: round segments that arch up while it inches along
const CAT_COL = [["#7ad04a", "#ffe066"], ["#ffb84a", "#ff7a5a"], ["#c07aff", "#7ad6ff"]];
function drawCaterpillar(f, t) {
  const [body, dots] = CAT_COL[f.col], face = f.face || 1;
  const arch = f.happy ? 0 : Math.max(0, -Math.sin(f.t * 0.09)) * 7;
  const n = 5, seg = 5, len = (n - 1) * seg * (1 - arch / 20);
  const tail = Math.round(f.x + f.w / 2 - (face * len) / 2), gy = Math.round(f.y + f.h);
  for (let i = 0; i < n; i++) {
    const k = i / (n - 1), x = tail + face * len * k, y = gy - 5 - Math.sin(k * Math.PI) * arch;
    g.beginPath(); g.arc(x, y, i === n - 1 ? 6 : 5, 0, Math.PI * 2); outlined(g, body, 1.5);
    if (i < n - 1) { g.fillStyle = dots; g.fillRect(x - 1, y - 3, 2, 2); }
  }
  // head: eyes, antennae, a smile; looking up when happy
  const hx = tail + face * len, hy = gy - 5 - (f.happy ? 3 : 0);
  limb(hx + face * 1, hy - 5, hx + face * 4, hy - 11, 1, OL); limb(hx - face * 2, hy - 5, hx - face * 3, hy - 11, 1, OL);
  g.fillStyle = dots; g.beginPath(); g.arc(hx + face * 4, hy - 11, 1.6, 0, Math.PI * 2); g.arc(hx - face * 3, hy - 11, 1.6, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#fff"; g.beginPath(); g.arc(hx + face * 2, hy - 2, 2.2, 0, Math.PI * 2); g.fill();
  g.fillStyle = OL; g.fillRect(hx + face * 2.5 - 0.5, hy - (f.happy ? 3 : 2), 1.5, 1.5);
  g.strokeStyle = OL; g.lineWidth = 1; g.beginPath(); g.arc(hx + face * 2, hy + 1, 1.8, 0.2, Math.PI - 0.2); g.stroke();
  if (f.happy) { g.fillStyle = "#ff9ab0"; g.fillRect(hx + face * 4, hy, 2, 1); }
}

// a little robot: a round head with a screen face whose eyes follow Timmy, an antenna with a blinking light,
// a body with little lights, and wheels that roll; it waves with its claw when you are close
function drawRobot(f, t) {
  const x = Math.round(f.x + f.w / 2), gy = Math.round(f.y + f.h), face = f.face || 1;
  const roll = (f.walk || 0) / 5, bob = f.vx ? Math.round(Math.sin(roll * 2)) : 0;
  // wheels with turning spokes
  for (const wx of [-5, 5]) {
    g.beginPath(); g.arc(x + wx, gy - 4, 4, 0, Math.PI * 2); outlined(g, "#3a3f55", 1.5);
    g.strokeStyle = "#8a90a8"; g.lineWidth = 1; g.beginPath();
    g.moveTo(x + wx + Math.cos(roll) * 3, gy - 4 + Math.sin(roll) * 3); g.lineTo(x + wx - Math.cos(roll) * 3, gy - 4 - Math.sin(roll) * 3); g.stroke();
  }
  // body with a little panel of lights
  rr(g, x - 8, gy - 17 + bob, 16, 11, 4); outlined(g, "#7fd0e0");
  g.fillStyle = "#4fa8c0"; g.fillRect(x - 8, gy - 10 + bob, 16, 2);
  const blink = Math.floor(t / 15) % 3;
  ["#ff5a5a", "#ffd23f", "#57d36b"].forEach((c, i) => { g.fillStyle = i === blink ? c : "#2a4a58"; g.fillRect(x - 5 + i * 4, gy - 15 + bob, 2, 2); });
  // arms: one waves with its claw when Timmy is near
  const wave = f.near ? Math.sin(t / 5) * 5 : 0;
  limb(x - face * 8, gy - 14 + bob, x - face * 10, gy - 8 + bob, 2, "#8a90a8");
  const hx = x + face * (f.near ? 11 : 10), hy = gy + bob - (f.near ? 26 + wave : 8);
  limb(x + face * 8, gy - 14 + bob, hx, hy, 2, "#8a90a8");
  g.beginPath(); g.arc(hx, hy, 2.4, Math.PI * 0.25, Math.PI * 1.75); g.strokeStyle = OL; g.lineWidth = 3; g.stroke(); g.strokeStyle = "#c8ccd8"; g.lineWidth = 1.5; g.stroke();
  // neck and head with a screen face
  g.fillStyle = OL; g.fillRect(x - 2, gy - 20 + bob, 4, 4);
  rr(g, x - 10, gy - 34 + bob, 20, 15, 6); outlined(g, "#a8e4f0");
  rr(g, x - 7, gy - 31 + bob, 14, 9, 3); outlined(g, "#1a2a3a", 1.2);
  const lx = P ? Math.max(-1.5, Math.min(1.5, (P.x + P.w / 2 - x) / 40)) : 0, ly = P ? Math.max(-1, Math.min(1, (P.y + 10 - (gy - 27)) / 60)) : 0;
  g.fillStyle = "#6ff0ff";
  if (f.near) { // happy eyes: two little arcs, and a smile
    g.strokeStyle = "#6ff0ff"; g.lineWidth = 1.5;
    for (const ex of [-3, 3]) { g.beginPath(); g.arc(x + ex, gy - 26 + bob, 1.8, Math.PI, 0); g.stroke(); }
    g.beginPath(); g.arc(x, gy - 26 + bob, 2.5, 0.3, Math.PI - 0.3); g.stroke();
  } else for (const ex of [-3, 3]) g.fillRect(x + ex - 1 + lx, gy - 28 + bob + ly, 2, 3);
  g.fillStyle = "#ff9ab0"; g.fillRect(x - 9, gy - 25 + bob, 2, 1); g.fillRect(x + 7, gy - 25 + bob, 2, 1);
  // the antenna with a blinking light
  g.fillStyle = OL; g.fillRect(x - 0.5, gy - 39 + bob, 1.5, 5);
  g.beginPath(); g.arc(x, gy - 40 + bob, 2.2, 0, Math.PI * 2); outlined(g, t % 40 < 20 ? "#ff5a5a" : "#ffb0a0", 1.2);
  if (f.near || f.ask > 0) speechBubble(x, gy - 46 + bob, f.say);
}

// a speech bubble above someone's head: queued and drawn after the picture is scaled up (drawOverlay()), so the
// text is sharp at the screen's own resolution instead of in the small pixel buffer
const OVERLAY = [];
function speechBubble(x, bottom, text) { OVERLAY.push({ kind: "bubble", x, y: bottom, text }); }

function drawOverlay(cx, cy, alpha) {
  if (!OVERLAY.length) return;
  const c = out, { vw } = view();
  c.save();
  c.globalAlpha = alpha;
  c.scale(scale, scale);
  c.translate(-cx, -cy);
  c.lineJoin = "round";
  for (const o of OVERLAY) {
    if (o.kind === "death") {
      c.font = "800 18px system-ui, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
      c.globalAlpha = alpha * o.a;
      c.lineWidth = 6; c.strokeStyle = OL; c.strokeText(o.text, o.x, o.y);
      c.fillStyle = "#fff0ed"; c.fillText(o.text, o.x, o.y);
      c.globalAlpha = alpha;
      continue;
    }
    if (o.kind === "pop") {
      c.font = "800 12px system-ui, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
      c.globalAlpha = alpha * o.a;
      const half = c.measureText(o.text).width / 2 + 4, px = Math.max(cx + half, Math.min(cx + vw - half, o.x)); // keep it on screen
      c.strokeStyle = OL; c.lineWidth = 3.5; c.strokeText(o.text, px, o.y);
      c.fillStyle = o.col; c.fillText(o.text, px, o.y);
      c.globalAlpha = alpha;
      continue;
    }
    c.font = "700 10px system-ui, sans-serif";
    const words = String(o.text).split(" "), lines = [], maxW = 150;
    let line = "";
    for (const w of words) { const tryL = line ? line + " " + w : w; if (c.measureText(tryL).width > maxW && line) { lines.push(line); line = w; } else line = tryL; }
    if (line) lines.push(line);
    const w = Math.min(maxW, Math.max(...lines.map((l) => c.measureText(l).width))) + 14, h = lines.length * 12.5 + 9;
    // on screen: not off the sides, nor up under the top bar (then without its tail, which would point at nothing)
    const left = Math.max(cx + 4, Math.min(cx + vw - w - 4, o.x - w / 2)), top = Math.max(cy + 30, o.y - h), tail = top === o.y - h;
    rr(c, left, top, w, h, 6); c.strokeStyle = OL; c.lineWidth = 2; c.stroke(); c.fillStyle = "#fffbea"; c.fill();
    if (tail) {
      c.beginPath(); c.moveTo(o.x - 5, o.y - 1); c.lineTo(o.x + 5, o.y - 1); c.lineTo(o.x, o.y + 6); c.closePath(); c.fill();
      c.strokeStyle = OL; c.lineWidth = 1.5; c.beginPath(); c.moveTo(o.x - 5, o.y); c.lineTo(o.x, o.y + 6); c.lineTo(o.x + 5, o.y); c.stroke();
    }
    c.fillStyle = "#2a2040"; c.textAlign = "left"; c.textBaseline = "top";
    lines.forEach((l, i) => c.fillText(l, left + 7, top + 5 + i * 12.5));
  }
  c.restore();
}

// a little bird: pecks on the grass, flies off flapping when you come close
const BIRD_COL = ["#4fa3ff", "#ff7a3a", "#ffd23f"];
function drawBird(b, t) {
  if (b.gone > 0) return;
  const x = Math.round(b.x), y = Math.round(b.y), f = b.face, flap = b.fly ? Math.sin(t / 2) * 5 : 0;
  const peck = !b.fly && (t + b.t) % 120 < 14 ? 2 : 0;
  if (!b.fly) { g.fillStyle = OL; g.fillRect(x - 2, y - 3, 1, 3); g.fillRect(x + 1, y - 3, 1, 3); }
  g.beginPath(); g.ellipse(x, y - 7, 6, 5, 0, 0, Math.PI * 2); outlined(g, BIRD_COL[b.col], 1.5);
  g.beginPath(); g.moveTo(x - f * 5, y - 8); g.lineTo(x - f * 10, y - 11); g.lineTo(x - f * 9, y - 6); g.closePath(); outlined(g, BIRD_COL[b.col], 1.2);
  g.fillStyle = "#fff4d8"; g.beginPath(); g.ellipse(x + f * 1, y - 5, 3.5, 2.5, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(x - f * 1, y - 8 - flap, 4, 2.5, f * (b.fly ? -0.6 : 0.3), 0, Math.PI * 2); outlined(g, BIRD_COL[b.col], 1.2);
  g.fillStyle = "#ffb02e"; g.beginPath(); g.moveTo(x + f * 5, y - 9 + peck); g.lineTo(x + f * 9, y - 8 + peck); g.lineTo(x + f * 5, y - 7 + peck); g.closePath(); g.fill();
  g.fillStyle = OL; g.fillRect(x + f * 3 - 0.5, y - 10 + peck / 2, 1.5, 1.5);
}

// ---------- the dark: lamps, switches, hearts, the flashlight and the darkness itself ----------
function drawFlashlight(x, y, ang, s, on) {
  g.save(); g.translate(Math.round(x), Math.round(y)); g.rotate(ang); g.scale(s, s);
  rr(g, -8, -3, 11, 6, 2); outlined(g, "#e0453a", 1.5);
  g.beginPath(); g.moveTo(3, -4); g.lineTo(8, -5); g.lineTo(8, 5); g.lineTo(3, 4); g.closePath(); outlined(g, "#c8ccd8", 1.5);
  g.fillStyle = on ? "#fff6c0" : "#8a90a8"; g.fillRect(7, -4, 1.5, 8);
  g.fillStyle = "#ffd23f"; g.fillRect(-4, -4, 2, 2);
  g.restore();
}

function drawLamp(l, t) { // a wall lamp: a little cage with a bulb
  const x = (l.x + 0.5) * TS, y = l.y * TS + 10;
  g.fillStyle = OL; g.fillRect(x - 1, y - 10, 2, 6);
  g.beginPath(); g.arc(x, y + 2, 7, 0, Math.PI * 2); outlined(g, l.on ? "#fff2a8" : "#4a4660", 1.5);
  if (l.on) { g.fillStyle = "#fffbe0"; g.beginPath(); g.arc(x - 2, y, 2.5, 0, Math.PI * 2); g.fill(); }
  g.strokeStyle = OL; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x - 7, y + 2); g.lineTo(x + 7, y + 2); g.moveTo(x, y - 5); g.lineTo(x, y + 9); g.stroke();
  rr(g, x - 4, y - 6, 8, 3, 1); outlined(g, "#8a8ca0", 1.2);
}

function drawSwitch(sw, t, near) {
  const x = (sw.x + 0.5) * TS, gy = (sw.y + 1) * TS;
  if (sw.kind === "s") { // a light switch on a little post
    g.fillStyle = OL; g.fillRect(x - 2, gy - 18, 4, 18);
    rr(g, x - 7, gy - 32, 14, 16, 3); outlined(g, "#e8e4d8");
    rr(g, x - 3, gy - 29, 6, 10, 2); outlined(g, "#c8c4b8", 1.2);
    g.fillStyle = sw.on ? "#57d36b" : "#ff5a5a"; g.fillRect(x - 2, sw.on ? gy - 28 : gy - 23, 4, 4);
    g.fillStyle = "#ffd23f"; g.font = "bold 7px system-ui"; g.textAlign = "center"; g.fillText("💡", x, gy - 35);
  } else { // a big lever on a block, with a red knob
    rr(g, x - 9, gy - 10, 18, 10, 2); outlined(g, "#6a6e80");
    const a = sw.on ? 0.7 : -0.7;
    limb(x, gy - 8, x + Math.sin(a) * 16, gy - 8 - Math.cos(a) * 16, 3, "#8a8ca0");
    g.beginPath(); g.arc(x + Math.sin(a) * 16, gy - 8 - Math.cos(a) * 16, 4, 0, Math.PI * 2); outlined(g, "#e8453c", 1.5);
  }
  if (near) hint(x, gy - 46, t);
}

function drawHeart(h, t) {
  const x = (h.x + 0.5) * TS, y = (h.y + 0.5) * TS + Math.sin(t / 10) * 3, s = 1 + Math.sin(t / 8) * 0.06;
  g.save(); g.translate(x, y); g.scale(s, s);
  g.beginPath(); g.moveTo(0, 8); g.bezierCurveTo(-14, -2, -8, -12, 0, -5); g.bezierCurveTo(8, -12, 14, -2, 0, 8); g.closePath();
  outlined(g, "#ff5a7a");
  g.fillStyle = "rgba(255,255,255,.6)"; g.fillRect(-6, -5, 3, 2);
  g.restore();
}

// The darkness: a dark layer over the room with holes where there is light. Lights are added with a soft edge
// ("destination-out"), then the layer is put over the world; the beam also gets a faint warm glow on top.
const DARK_CV = document.createElement("canvas");
// the outline of the beam: rays that stop at the first wall, so the light never shows behind a wall or a gate
// (the same rule as inBeam(), which finds hidden things and scares bats)
function beamPath(c, b) {
  c.beginPath(); c.moveTo(b.x, b.y);
  for (let i = 0; i <= 24; i++) {
    const a = b.ang - BEAM.half + (2 * BEAM.half * i) / 24, dx = Math.cos(a), dy = Math.sin(a);
    let r = 6;
    while (r < BEAM.len && !isSolid(cell(Math.floor((b.x + dx * r) / TS), Math.floor((b.y + dy * r) / TS)))) r += 4;
    c.lineTo(b.x + dx * (r + 6), b.y + dy * (r + 6)); // a little into the wall, so its face is lit
  }
  c.closePath();
}
function drawDarkness(cx, cy, t) {
  const { vw, vh } = view();
  if (DARK_CV.width !== vw || DARK_CV.height !== vh) { DARK_CV.width = vw; DARK_CV.height = vh; }
  const d = DARK_CV.getContext("2d");
  d.setTransform(1, 0, 0, 1, 0, 0);
  d.globalCompositeOperation = "source-over";
  d.fillStyle = "rgba(6,4,14,.96)"; d.fillRect(0, 0, vw, vh);
  d.setTransform(1, 0, 0, 1, -cx, -cy - 6);
  d.globalCompositeOperation = "destination-out";
  const light = (x, y, r, a = 1) => {
    const gr = d.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(0.55, `rgba(0,0,0,${a * 0.8})`); gr.addColorStop(1, "rgba(0,0,0,0)");
    d.fillStyle = gr; d.fillRect(x - r, y - r, r * 2, r * 2);
  };
  if (mode !== "title") light(P.x + P.w / 2, P.y + P.h / 2, 46, 0.85); // a little glow around Timmy, always
  for (const l of R.lamps) if (l.on) light((l.x + 0.5) * TS, l.y * TS + 12, 120 + Math.sin(t / 20 + l.x) * 3);
  for (const [lx, ly, top] of R.lava || []) if (top && lx % 2 === 0) light((lx + 1) * TS, ly * TS + 10, 70, 0.85); // lava glows
  for (const f of R.lavafalls || []) if (f.len) light((f.x + 0.5) * TS, f.y * TS + f.len / 2, 40 + f.len / 2, 0.8);
  for (const a of R.anim) if (a.k !== "weed" && a.k !== "smoke") light(a.x, a.y, a.k === "torch" ? 80 : a.k === "glow" ? 26 : a.k === "glint" ? 18 : a.k === "glowc" ? 42 : 55, a.k === "glint" ? 0.5 : 1);
  for (const e of R.exits) light((e.x + 0.5) * TS, e.y * TS, 64, 0.9);
  for (const it of R.items) if (!it.taken) light((it.x + 0.5) * TS, (it.y + 0.5) * TS, 22, 0.7);
  for (const tl of R.tools) if (!tl.taken) light((tl.x + 0.5) * TS, (tl.y + 0.5) * TS, 30, 0.8);
  for (const sw of R.switches) light((sw.x + 0.5) * TS, sw.y * TS + 6, 18, 0.6);
  // the flashlight beams: your own, and the other player's when you play together
  const beams = mode === "title" ? [] : [beam()];
  if (beams.length && typeof coopHook !== "undefined" && coopHook) coopHook.asMate(() => { light(P.x + P.w / 2, P.y + P.h / 2, 46, 0.85); beams.push(beam()); });
  for (const b of beams) if (b) {
    d.save();
    beamPath(d, b); d.clip();
    const gr = d.createRadialGradient(b.x, b.y, 4, b.x, b.y, BEAM.len);
    gr.addColorStop(0, "rgba(0,0,0,1)"); gr.addColorStop(0.7, "rgba(0,0,0,.92)"); gr.addColorStop(1, "rgba(0,0,0,0)");
    d.fillStyle = gr; d.fillRect(b.x - BEAM.len, b.y - BEAM.len, BEAM.len * 2, BEAM.len * 2);
    d.restore();
  }
  g.drawImage(DARK_CV, 0, 0);
  for (const b of beams) if (b) { // a faint warm glow in the beam
    g.save(); g.translate(-cx, -cy - 6); g.globalCompositeOperation = "lighter";
    beamPath(g, b);
    const gr = g.createRadialGradient(b.x, b.y, 4, b.x, b.y, BEAM.len);
    gr.addColorStop(0, "rgba(255,230,160,.22)"); gr.addColorStop(1, "rgba(255,230,160,0)");
    g.fillStyle = gr; g.fill(); g.restore();
  }
}

// ---------- creatures ----------
function limb(x1, y1, x2, y2, w, col) {
  g.lineCap = "round";
  g.strokeStyle = OL; g.lineWidth = w + 2; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
  g.strokeStyle = col; g.lineWidth = w; g.stroke();
}

function drawEnemy(e, t) {
  if (e.caught) { // lassoed: dizzy, a loop of rope round it, stars, and it fades away
    const d = e.dead; e.dead = 0; e.caught = false;
    g.save(); g.globalAlpha = Math.max(0, 1 - d / 40);
    const cx = e.x + e.w / 2, cy = e.y + e.h / 2;
    g.translate(cx, cy); g.rotate(Math.sin(d / 3) * 0.25); g.translate(-cx, -cy);
    drawEnemy(e, t);
    g.strokeStyle = OL; g.lineWidth = 3.5; g.beginPath(); g.ellipse(cx, cy + 2, e.w / 2 + 2, 4, 0, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = "#d8b070"; g.lineWidth = 1.8; g.stroke();
    for (let i = 0; i < 3; i++) star(cx + Math.cos(t / 5 + i * 2.1) * 12, e.y - 6 + Math.sin(t / 5 + i * 2.1) * 3, 3, "#ffd23f");
    g.restore();
    e.dead = d; e.caught = true;
    return;
  }
  const ex = Math.round(e.x), ey = Math.round(e.y);
  if (e.kind === "m") return drawToad(e, ex, ey, t);
  if (e.kind === "M") return drawSeaMonster(e, ex, ey, t);
  if (e.kind === "K") return drawGiant(e, ex, ey, t);
  if (e.kind === "J") return drawJellyfish(e, ex, ey, t);
  if (R.sea && e.kind === "w") return drawCrab(e, ex, ey, t);
  if (R.sea && e.kind === "v") return drawPuffer(e, ex, ey, t);
  if (e.kind === "f") return drawFrog(e, ex, ey, t);
  if (e.kind === "a") {
    const cx = ex + e.w / 2, cy = ey + e.h / 2;
    g.strokeStyle = "#eee5dc"; g.lineWidth = 1; g.beginPath(); g.moveTo(cx, e.top); g.lineTo(cx, cy - 3); g.stroke();
    g.save();
    if (e.dead) {
      g.globalAlpha = Math.max(0, 1 - e.dead / 24);
      g.translate(cx, cy); g.rotate(Math.sin(e.dead / 3) * 0.35); g.translate(-cx, -cy);
    }
    g.strokeStyle = "#382b3b"; g.lineWidth = 1.5; g.lineCap = "round"; g.lineJoin = "round";
    for (const s of [-1, 1]) for (const [x0, y0, x1, y1, x2, y2] of [
      [3, -3, 8, -8, 11, -6], [4, -1, 10, -4, 12, 0],
      [4, 1, 10, 3, 12, 7], [3, 3, 7, 7, 9, 10]
    ]) {
      g.beginPath(); g.moveTo(cx + s * x0, cy + y0);
      g.lineTo(cx + s * x1, cy + y1); g.lineTo(cx + s * x2, cy + y2); g.stroke();
    }
    g.beginPath(); g.ellipse(cx, cy + 2, 5, 6, 0, 0, Math.PI * 2); outlined(g, "#3d2c40");
    g.beginPath(); g.arc(cx, cy - 4, 4, 0, Math.PI * 2); outlined(g, "#51405a");
    g.fillStyle = e.dead ? "#392b3b" : "#ff697c";
    g.fillRect(cx - 2, cy - 5, 1, 2); g.fillRect(cx + 1, cy - 5, 1, 2);
    g.restore();
    return;
  }
  if (e.kind === "w") { // a grumpy moss-beetle
    if (e.dead) {
      g.beginPath(); g.ellipse(ex + e.w / 2, ey + e.h - 4, 14, 4, 0, 0, Math.PI * 2); outlined(g, "#8a5fd0");
      for (let i = 0; i < 3; i++) star(ex + e.w / 2 + Math.cos(t / 6 + i * 2.1) * 12, ey + e.h - 14 + Math.sin(t / 6 + i * 2.1) * 3, 3, "#ffd23f");
      return;
    }
    const d = e.vx > 0 ? 1 : -1, cx = ex + e.w / 2, step = Math.sin(e.x / 3);
    for (let i = -1; i <= 1; i++) limb(cx + i * 7, ey + e.h - 6, cx + i * 7 + step * 2 * (i % 2 ? -1 : 1), ey + e.h - 1, 2, "#3b2a55");
    // shell
    g.beginPath(); g.ellipse(cx - d * 2, ey + 14, 12, 12, 0, Math.PI, 0); g.lineTo(cx - d * 2 + 12, ey + e.h - 4); g.lineTo(cx - d * 2 - 12, ey + e.h - 4); g.closePath();
    outlined(g, "#8a5fd0");
    g.fillStyle = "#6a40b0"; g.fillRect(cx - d * 2 - 12, ey + e.h - 8, 24, 4);
    g.fillStyle = OL; g.fillRect(cx - d * 2 - 1, ey + 3, 2, e.h - 7);
    g.fillStyle = "#57d36b"; g.fillRect(cx - d * 2 - 8, ey + 6, 5, 3); g.fillRect(cx - d * 2 + 4, ey + 9, 4, 3);
    g.fillStyle = "rgba(255,255,255,.55)"; g.fillRect(cx - d * 2 - 7, ey + 4, 4, 2);
    // head
    const hx = cx + d * 10, hy = ey + 13;
    limb(hx, hy - 6, hx + d * 4, hy - 13, 1.5, "#3b2a55");
    g.beginPath(); g.arc(hx, hy, 7, 0, Math.PI * 2); outlined(g, "#5a3a8a");
    g.fillStyle = "#fff"; g.fillRect(hx + d * 1 - 2, hy - 3, 4, 5);
    g.fillStyle = OL; g.fillRect(hx + d * 2 - 1, hy - 1, 2, 3);
    g.fillRect(hx - 3, hy - 5, 6, 1); g.fillRect(hx + (d > 0 ? 2 : -4), hy - 6, 2, 1);
  } else { // a bat
    const x = ex + e.w / 2, y = ey + e.h / 2, flap = Math.sin(t / 3 + e.t * 10);
    g.globalAlpha = e.dead ? Math.max(0, 1 - e.dead / 20) : 1;
    for (const s of [-1, 1]) {
      g.beginPath(); g.moveTo(x + s * 4, y - 2); g.lineTo(x + s * 18, y - 6 + flap * 7); g.lineTo(x + s * 15, y + 2 + flap * 3); g.lineTo(x + s * 11, y + 0 + flap * 2); g.lineTo(x + s * 8, y + 5); g.closePath();
      outlined(g, "#4a3070");
      g.strokeStyle = "#6a4a98"; g.lineWidth = 1; g.beginPath(); g.moveTo(x + s * 5, y); g.lineTo(x + s * 15, y - 4 + flap * 6); g.stroke();
    }
    g.beginPath(); g.moveTo(x - 6, y - 4); g.lineTo(x - 5, y - 12); g.lineTo(x - 1, y - 6); g.lineTo(x + 1, y - 6); g.lineTo(x + 5, y - 12); g.lineTo(x + 6, y - 4); g.arc(x, y, 7, 0, Math.PI); g.closePath();
    outlined(g, "#6b4f90");
    g.fillStyle = "#ffd23f"; g.fillRect(x - 4, y - 3, 3, 3); g.fillRect(x + 1, y - 3, 3, 3);
    g.fillStyle = OL; g.fillRect(x - 3, y - 2, 1, 2); g.fillRect(x + 2, y - 2, 1, 2);
    g.fillStyle = "#fff"; g.fillRect(x - 2, y + 3, 1, 2); g.fillRect(x + 1, y + 3, 1, 2);
    g.globalAlpha = 1;
  }
}

// The big bog toad: a mossy marsh toad with reeds and a water lily on its back, eyes that follow Timmy (and blink),
// a throat that puffs out when it croaks, and a frown while it comes for you. Its legs show what it does: folded
// while it sits, bunched in a crouch, stretched out behind as it takes off, reaching forward as it comes down, and
// splayed wide when it lands. The tongue unrolls from between its lips, sags a little and has a sticky tip. A stomp
// squashes it flat for a moment, with stars; the last one sinks it into the mud.
function drawToad(e, ex, ey, t) {
  const cx = ex + e.w / 2, foot = ey + e.h, tg = e.tongue;
  const d = tg ? tg.dir : e.vx > 0 ? 1 : e.vx < 0 ? -1 : e.dir || -1;
  const open = tg ? (tg.phase === "wind" ? Math.min(1, tg.t / 8) : tg.phase === "in" ? Math.min(1, tg.len / 24) : 1) : 0;
  const sink = e.dead ? e.dead * 0.7 : 0, land = !e.air && e.land > 0 ? e.land / 14 : 0;
  g.save();
  if (e.dead) g.globalAlpha = Math.max(0, 1 - e.dead / 36);
  g.fillStyle = "rgba(40,30,20,.3)"; g.beginPath(); g.ellipse(cx, foot - 1, e.air ? 22 : 30 + land * 8, 4, 0, 0, Math.PI * 2); g.fill();
  if (e.dead) { // a ring of mud where it sinks
    g.fillStyle = "#5a4630"; g.beginPath(); g.ellipse(cx, foot - 2, 26 + e.dead * 0.3, 5, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.rect(ex - 20, ey - 40, e.w + 40, e.h + 38); g.clip();
  }
  const crouching = e.crouch > 0 && !e.air, rising = e.air && e.vy < 0;
  const squash = e.flinch ? 0.68 : e.air ? (rising ? 1.14 : 1.06) : land ? 1 - land * 0.16 : crouching ? (e.plan && e.plan.big ? 0.8 : 0.9) : 1 + Math.sin(t / 25) * 0.025; // breathing; a crouch before a hop
  const tremble = crouching && e.plan && e.plan.big ? Math.round(Math.sin(t * 2.5)) : 0; // it trembles, ready to leap
  g.translate(cx + tremble, foot + sink); g.scale(d, squash);
  const webbedFoot = (x, y, ang) => { // a long webbed back foot
    g.save(); g.translate(x, y); g.rotate(ang);
    g.beginPath(); g.moveTo(0, -2); g.lineTo(-14, -4); g.lineTo(-12, -1); g.lineTo(-16, 0); g.lineTo(-12, 2); g.lineTo(-14, 4); g.lineTo(0, 3); g.closePath();
    outlined(g, "#6f9d3f", 1.5);
    g.fillStyle = "#86b84e"; g.fillRect(-11, -1, 8, 1);
    g.restore();
  };
  const hand = (x, y, spread) => { // a front foot with three round-tipped toes
    for (let k = -1; k <= 1; k++) {
      const tx = x + 3 + k * (2 + spread * 2), ty = y + 1 + Math.abs(k) * (1 - spread);
      limb(x, y - 1, tx, ty, 2, "#6f9d3f");
      g.fillStyle = "#86b84e"; g.fillRect(Math.round(tx) - 1, Math.round(ty) - 1, 2, 2);
    }
  };
  const thigh = (x, y, a, rx = 14, ry = 11) => {
    g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, Math.PI * 2); outlined(g, "#5a8f35");
    g.fillStyle = "#79ad47"; g.beginPath(); g.ellipse(x - 3, y - 5, rx * 0.5, ry * 0.36, a, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#4b7a2c"; g.beginPath(); g.arc(x + 5, y + 3, 2.5, 0, Math.PI * 2); g.fill();
  };
  // the far legs first (behind the body), a little darker
  if (rising) { limb(-26, -8, -42, 8, 7, "#4f7c2e"); webbedFoot(-44, 10, 0.9); limb(10, -10, 2, -2, 4, "#5f8d36"); }
  else if (e.air) { limb(-18, -6, -8, 4, 7, "#4f7c2e"); webbedFoot(-6, 6, -0.15); limb(14, -10, 30, 2, 4, "#5f8d36"); hand(30, 3, 1); }
  else if (land) { limb(-14, -4, -38 - land * 4, -1, 6, "#4f7c2e"); webbedFoot(-40 - land * 4, 0, 0.1); limb(14, -10, 32 + land * 4, -1, 4, "#5f8d36"); hand(33 + land * 4, 0, 1); }
  else { limb(-14, -4, crouching ? -34 : -30, -2, 6, "#4f7c2e"); webbedFoot(crouching ? -32 : -28, -1, 0); }
  // body, belly and warty spots
  g.beginPath(); g.ellipse(0, -19, 28, 19, 0, 0, Math.PI * 2); outlined(g, "#669a3c");
  g.fillStyle = "#86b84e"; g.beginPath(); g.ellipse(-6, -27, 16, 8, -0.2, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#dccf8a"; g.beginPath(); g.ellipse(8, -9, 17, 8, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#4b7a2c";
  for (const [x, y, r] of [[-14, -22, 4], [-4, -31, 3], [-20, -12, 3], [4, -24, 2.5], [-22, -26, 2]]) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = "#a8d06a"; for (const [x, y] of [[-15, -24], [-5, -33], [3, -26]]) g.fillRect(x, y, 2, 1);
  // the near legs: the big thigh of a jumping leg and a front leg
  if (rising) { thigh(-20, -12, 0.55, 14, 9); limb(-28, -8, -40, 4, 6, "#5a8a34"); webbedFoot(-42, 6, 0.8); limb(12, -8, 6, -1, 5, "#6f9d3f"); }
  else if (e.air) { thigh(-14, -13, -0.2); limb(-20, -6, -6, 2, 6, "#5a8a34"); webbedFoot(-4, 4, -0.2); limb(16, -8, 28, 4, 5, "#6f9d3f"); hand(28, 5, 1); }
  else {
    thigh(crouching ? -16 : -15, crouching ? -11 : -13, -0.4, crouching ? 15 : 14, crouching ? 10 : 11);
    const reach = land ? 30 + land * 4 : crouching ? 22 : 20;
    limb(-12, -4, crouching ? -32 : -30, -1, 6, "#5a8a34"); webbedFoot(crouching ? -30 : -28, 0, 0);
    limb(14, -10, reach, -1, 5, "#6f9d3f"); hand(reach + 1, 0, land ? 1 : crouching ? 0.6 : 0.3);
  }
  // reeds and a water lily on its back
  for (const [x, h, sway] of [[-14, 15, 0], [-9, 20, 1.3], [-4, 13, 2.1]]) {
    const tip = Math.sin(t / 30 + sway) * 2 - (e.air ? (rising ? 4 : -3) : 0);
    g.strokeStyle = "#3d6a26"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, -34); g.lineTo(x + tip, -34 - h); g.stroke();
    g.fillStyle = "#7a4a26"; g.fillRect(Math.round(x + tip) - 1, -34 - h, 3, 6);
  }
  g.beginPath(); g.ellipse(5, -37, 8, 2.5, 0, 0, Math.PI * 2); outlined(g, "#3f9b4f", 1.5);
  g.fillStyle = "#ff9cc8"; g.fillRect(4, -41, 3, 3); g.fillStyle = "#fff4f8"; g.fillRect(5, -42, 1, 1);
  // its throat puffs out when it croaks now and then, and before the tongue shoots out (a warning: jump!)
  const croakP = (t + Math.round(e.x)) % 220, croak = !tg && !e.air && !crouching && !e.flinch && !land && croakP < 36 ? Math.sin((croakP / 36) * Math.PI) : 0;
  const sac = tg && tg.phase === "wind" ? open : croak;
  if (sac > 0.05) {
    g.beginPath(); g.ellipse(15, -4 - sac * 2, 8 + sac * 6, 4 + sac * 5, 0, 0, Math.PI * 2); outlined(g, "#efe3a4", 1.5);
    g.fillStyle = "#fff8d8"; g.beginPath(); g.ellipse(12, -7 - sac * 3, 3 + sac * 2, 1.5 + sac, 0, 0, Math.PI * 2); g.fill();
  }
  // a wide mouth: the lower jaw drops, and the tongue comes out from inside it
  const lip = () => { g.beginPath(); g.moveTo(4, -14); g.quadraticCurveTo(17, -9, 29, -17); };
  if (open) {
    const j = open * 8;
    g.beginPath(); g.moveTo(4, -14); g.quadraticCurveTo(17, -9, 29, -17); g.lineTo(29, -16 + j * 0.25); g.quadraticCurveTo(17, -5 + j, 4, -13); g.closePath();
    outlined(g, "#5a1a2a", 1.5);
    g.fillStyle = "#7a2b3a"; g.beginPath(); g.ellipse(15, -9 + j * 0.5, 8, 1.5 + j * 0.2, 0.1, 0, Math.PI * 2); g.fill();
    if (tg && tg.phase === "wind") { g.beginPath(); g.ellipse(14, -10 + j * 0.55, 7, 2 + open * 2, 0.1, 0, Math.PI * 2); outlined(g, "#ff7d9a", 1); } // the tongue, rolled up inside
  }
  if (tg && tg.len > 0 && !e.dead && typeof tongueEnds === "function") { // (an older cached game.js has no tongueEnds)
    const te = tongueEnds(e), ox = ex - e.x, oy = ey - e.y; // its tip where the game has it, in the toad's own drawing space
    const lx = (te.x1 + ox - cx - tremble) * d, ly = (te.y1 + oy - foot - sink) / squash;
    const bx = 13, by = -10 + open * 3, mx = 28, my = -15;
    const sag = Math.min(10, tg.len * 0.06) * (tg.phase === "hold" ? 1 : 0.5) + Math.sin(t / 4) * (tg.phase === "hold" ? 0.8 : 0);
    const qx = (mx + lx) / 2, qy = (my + ly) / 2 + sag;
    const path = () => { g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(mx - 2, my + 2, mx, my); g.quadraticCurveTo(qx, qy, lx, ly); };
    g.lineCap = "round"; g.lineJoin = "round";
    path(); g.strokeStyle = OL; g.lineWidth = 7.5; g.stroke();
    path(); g.strokeStyle = "#ff7d9a"; g.lineWidth = 5; g.stroke();
    g.beginPath(); g.moveTo(mx + 2, my - 1); g.quadraticCurveTo(qx, qy - 1.5, lx - 3, ly - 1.5); g.strokeStyle = "#ffb3c4"; g.lineWidth = 1.2; g.stroke();
    g.beginPath(); g.moveTo(mx + 4, my + 1); g.quadraticCurveTo(qx, qy + 1, lx - 6, ly + 1); g.strokeStyle = "#e85a7c"; g.lineWidth = 1; g.stroke();
    g.lineCap = "butt";
    const ang = Math.atan2(ly - qy, lx - qx); // the sticky tip: a round blob, wet and shiny, with a drip while it waits
    g.save(); g.translate(lx, ly); g.rotate(ang);
    g.beginPath(); g.ellipse(1, 0, 7, 6, 0, 0, Math.PI * 2); outlined(g, "#ff5f84", 1.5);
    g.fillStyle = "#ffd0dc"; g.fillRect(-1, -4, 4, 2);
    g.restore();
    if (tg.phase === "hold") { const dl = 3 + (tg.t % 20) * 0.3; g.fillStyle = "#ffc6d4"; g.fillRect(Math.round(lx) - 1, Math.round(ly + 5), 2, Math.round(dl)); g.fillRect(Math.round(lx) - 2, Math.round(ly + 5 + dl), 3, 3); }
  }
  lip(); g.strokeStyle = OL; g.lineWidth = 2; g.stroke(); // the upper lip, over the root of the tongue
  g.beginPath(); g.moveTo(6, -16); g.quadraticCurveTo(17, -12, 27, -19); g.strokeStyle = "#86b84e"; g.lineWidth = 1; g.stroke();
  // two bulging eyes on top that follow Timmy (or spin, squashed), and blink now and then
  const lx = P ? Math.max(-1.5, Math.min(1.5, (P.x + P.w / 2 - cx) * d / 40)) : 0;
  const ly = P ? Math.max(-1.5, Math.min(1.5, (P.y + P.h / 2 - (foot - 30)) / 40)) : 0;
  const blink = !e.flinch && !e.chase && (t + Math.round(e.x) * 3) % 260 < 8;
  for (const [x, y] of [[10, -34], [22, -30]]) {
    g.beginPath(); g.arc(x, y, 6, 0, Math.PI * 2); outlined(g, "#7fb04a");
    if (blink) { g.strokeStyle = OL; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y - 1, 3.5, 0.15, Math.PI - 0.15); g.stroke(); continue; }
    g.fillStyle = "#fffbe8"; g.beginPath(); g.arc(x, y - 1, 4, 0, Math.PI * 2); g.fill();
    if (e.flinch) { g.strokeStyle = OL; g.lineWidth = 1.3; g.beginPath(); g.moveTo(x - 2, y - 3); g.lineTo(x + 2, y + 1); g.moveTo(x + 2, y - 3); g.lineTo(x - 2, y + 1); g.stroke(); }
    else { g.fillStyle = OL; g.fillRect(Math.round(x + lx) - 1, Math.round(y - 1 + ly) - 1, 3, 3); }
    g.fillStyle = "#7fb04a"; g.fillRect(x - 5, y - 6, 10, crouching || e.chase ? 3 : 1); // a heavy upper lid, lower when it means business
  }
  if (e.chase && !e.flinch) { // a frown while it comes for you
    g.strokeStyle = OL; g.lineWidth = 2; g.beginPath(); g.moveTo(5, -41); g.lineTo(13, -38); g.moveTo(18, -37); g.lineTo(26, -35); g.stroke();
  }
  g.restore();
  if (e.hp < TOAD.hp && !e.dead) for (let i = 0; i < TOAD.hp; i++) { // how many stomps are left: little lily pads over its head
    const px = Math.round(cx - 12 + i * 12), py = Math.round(foot - 62);
    g.beginPath(); g.ellipse(px, py, 4.5, 2.5, 0, 0, Math.PI * 2); outlined(g, i < e.hp ? "#5fbf5a" : "#5a5a5a", 1.2);
    if (i < e.hp) { g.fillStyle = "#ff9cc8"; g.fillRect(px - 1, py - 3, 2, 2); }
  }
  if (e.flinch && !e.dead) for (let i = 0; i < 3; i++) star(cx + Math.cos(t / 5 + i * 2.1) * 18, foot - 36 + Math.sin(t / 5 + i * 2.1) * 4, 3, "#ffd23f");
}

// A little frog: sits with its legs folded, stretches out while it hops; flat and fading when knocked out
function drawFrog(e, ex, ey, t) {
  const cx = ex + e.w / 2, foot = ey + e.h, d = e.dir > 0 ? 1 : -1, air = !e.ground;
  g.save();
  if (e.dead) { g.globalAlpha = Math.max(0, 1 - e.dead / 24); g.translate(cx, foot); g.scale(1, 0.4); g.translate(-cx, -foot); }
  g.translate(cx, foot); g.scale(d, 1);
  const crouch = !air && e.wait < 10 ? 2 : 0; // a little crouch just before it hops
  if (air) { // legs stretched out behind
    limb(-6, -6, -13, 0, 2.5, "#3f8a34"); limb(-3, -6, -9, 2, 2.5, "#3f8a34");
  } else {
    g.beginPath(); g.ellipse(-7, -3, 5, 3, 0, 0, Math.PI * 2); outlined(g, "#4a9a3c", 1.5);
  }
  g.beginPath(); g.ellipse(0, -7 + crouch, 10, 7 - crouch / 2, air ? -0.25 : 0, 0, Math.PI * 2); outlined(g, "#5cbf48");
  g.fillStyle = "#e7f0a0"; g.beginPath(); g.ellipse(3, -4 + crouch, 6, 3, 0, 0, Math.PI * 2); g.fill();
  for (const x of [1, 7]) {
    g.beginPath(); g.arc(x, -13 + crouch, 3.5, 0, Math.PI * 2); outlined(g, "#5cbf48", 1.5);
    g.fillStyle = OL; g.fillRect(x, -14 + crouch, 2, 2);
  }
  g.strokeStyle = OL; g.lineWidth = 1; g.beginPath(); g.moveTo(4, -6 + crouch); g.quadraticCurveTo(7, -4 + crouch, 10, -7 + crouch); g.stroke();
  limb(6, -3, 9, 0, 2, "#3f8a34");
  g.restore();
}

// Timmy: an explorer with an orange beanie, a green jacket and a yellow backpack
// Playing together, one of the two wears other colours (FRIEND_OUTFIT in coop.js): the beanie and the jacket
let OUTFIT = null;
const dye = (c) => (OUTFIT && OUTFIT[c]) || c;
function playerLook() {
  return typeof LOOK_DISTANCE === "undefined" ? 0 : Math.max(-1, Math.min(1, (P.look || 0) / LOOK_DISTANCE));
}

function drawCrawlingPlayer(px, py) {
  const fx = Math.round(px + P.w / 2), fy = Math.round(py + P.h), skin = "#f4c9a0";
  const stride = Math.sin(P.walk / 4) * 3, lift = Math.abs(Math.sin(P.walk / 4)) * 0.8;
  const look = playerLook();
  g.save(); g.translate(fx, fy); g.scale(P.face, 1);
  limb(-6, -5, -15 + stride, -3 - lift, 4, "#2f4f98");
  g.beginPath(); g.ellipse(-16 + stride, -3 - lift, 4, 2.5, 0, 0, Math.PI * 2); outlined(g, "#e0453a", 1.5);
  limb(-6, -5, -15 - stride, -2, 4, "#3a5fb0");
  g.beginPath(); g.ellipse(-16 - stride, -2, 4, 2.5, 0, 0, Math.PI * 2); outlined(g, "#b8342a", 1.5);
  limb(2, -10, 11 - stride, -7, 3.5, dye("#2f8048"));
  rr(g, -12, -13, 20, 9, 4); outlined(g, dye("#3fa05a"));
  rr(g, -13, -15, 8, 8, 2); outlined(g, "#f2c230");
  limb(4, -9, 15 + stride, -6 - lift, 4, dye("#3fa05a"));
  g.beginPath(); g.arc(16 + stride, -6 - lift, 2.2, 0, Math.PI * 2); outlined(g, skin, 1.3);
  g.save(); g.translate(8, -18); g.rotate(look * 0.22); g.translate(-8, 18);
  g.beginPath(); g.arc(8, -18, 7.5, 0, Math.PI * 2); outlined(g, skin);
  g.fillStyle = "#fff"; g.beginPath(); g.ellipse(11, -19 + look * 2, 2, 2.8, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = OL; g.fillRect(12, -20 + look * 2, 1.5, 2.5);
  g.beginPath(); g.arc(8, -19, 8, Math.PI, 0); g.closePath(); outlined(g, dye("#e8862e"));
  rr(g, 0, -22, 16, 4, 2); outlined(g, dye("#c4641e"), 1.2);
  g.beginPath(); g.arc(-1, -24, 2.7, 0, Math.PI * 2); outlined(g, "#fff3d6", 1.2);
  g.restore();
  g.restore();
}

function drawSittingPlayer(px, py, t) {
  const pose = typeof idlePose === "function" ? idlePose(P.idle) : P.idle >= 480 ? "phone" : "sit"; // an older cached game.js has no idlePose()
  if (pose === "sleep") { drawSleepingPlayer(px, py, t); return; }
  const cx = Math.round(px + P.w / 2), ground = Math.round(py + P.h), skin = "#f4c9a0", bob = Math.sin(t / 18), phone = pose === "phone";
  g.save(); g.translate(cx, ground);
  limb(-3, -8, -13, -5, 6, "#2f4f98");
  limb(-13, -5, 5, -2, 6, "#2f4f98");
  g.beginPath(); g.ellipse(6, -2, 4, 2.5, 0, 0, Math.PI * 2); outlined(g, "#b8342a", 1.5);
  limb(3, -8, 13, -5, 6, "#3a5fb0");
  limb(13, -5, -4, -2, 6, "#3a5fb0");
  g.beginPath(); g.ellipse(-5, -2, 4, 2.5, 0, 0, Math.PI * 2); outlined(g, "#e0453a", 1.5);
  g.fillStyle = "#fff"; g.fillRect(-6, -2, 3, 1);
  rr(g, -10, -22, 20, 14, 5); outlined(g, dye("#3fa05a"));
  rr(g, -14, -20, 8, 10, 2); outlined(g, "#f2c230");
  if (phone) {
    limb(-5, -18, -5, -12, 4, dye("#3fa05a"));
    limb(5, -18, 5, -12, 4, dye("#3fa05a"));
    rr(g, -4, -19, 8, 11, 1.5); outlined(g, "#3c4658", 1.2);
    g.fillStyle = "#9caec0"; g.fillRect(-2, -17, 2, 2);
    g.fillStyle = skin;
    for (const x of [-5, 5]) { g.beginPath(); g.arc(x, -11, 2, 0, Math.PI * 2); g.fill(); }
  } else if (pose === "photo" || pose === "wave") { // one hand on his knee, the other up: holding the phone out to take your photo, or waving
    limb(-5, -18, -12, -9, 4, dye("#3fa05a"));
    g.fillStyle = skin; g.beginPath(); g.arc(-12, -8, 2.5, 0, Math.PI * 2); g.fill();
    if (pose === "wave") {
      const hx = Math.round(15 + Math.sin(t / 5) * 4);
      limb(5, -18, 13, -25, 4, dye("#3fa05a"));
      limb(13, -25, hx, -36, 4, skin);
      g.beginPath(); g.arc(hx, -37, 3, 0, Math.PI * 2); outlined(g, skin, 1.2);
    } else {
      const k = P.idle % IDLE.photo, up = Math.min(1, k / 10), hy = Math.round(-10 - up * 22);
      limb(5, -18, 15, hy + 4, 4, dye("#3fa05a"));
      rr(g, 12, hy - 7, 9, 12, 1.5); outlined(g, "#3c4658", 1.2); // the back of the phone, its camera towards you
      g.fillStyle = "#1c2230"; g.beginPath(); g.arc(15, hy - 4, 1.6, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#ffe9a8"; g.fillRect(18, hy - 5, 2, 2);
      g.fillStyle = skin; g.beginPath(); g.arc(15, hy + 5, 2.5, 0, Math.PI * 2); g.fill();
      const f = k - IDLE.flashAt;
      if (f >= 0 && f < IDLE.flashLen) drawIdleFlash(19, hy - 4, 1 - f / IDLE.flashLen);
    }
  } else {
    limb(-5, -18, -12, -9, 4, dye("#3fa05a"));
    limb(5, -18, 12, -9, 4, dye("#3fa05a"));
    g.fillStyle = skin;
    for (const x of [-12, 12]) { g.beginPath(); g.arc(x, -8, 2.5, 0, Math.PI * 2); g.fill(); }
  }
  g.beginPath(); g.arc(0, -30 + bob, 9, 0, Math.PI * 2); outlined(g, skin);
  if (t % 240 < 7) {
    g.fillStyle = OL; g.fillRect(-6, -31 + bob, 4, 1); g.fillRect(2, -31 + bob, 4, 1);
  }
  else {
    g.fillStyle = "#fff";
    for (const x of [-4, 4]) { g.beginPath(); g.ellipse(x, -31 + bob, 2.2, 3, 0, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = OL; g.fillRect(-4.5, -32 + bob + (phone ? 2 : 0), 1.5, 3); g.fillRect(3.5, -32 + bob + (phone ? 2 : 0), 1.5, 3);
  }
  g.fillStyle = "#f08a7a"; g.fillRect(-7, -27 + bob, 3, 2); g.fillRect(4, -27 + bob, 3, 2);
  g.strokeStyle = OL; g.lineWidth = 1; g.beginPath(); g.arc(0, -27 + bob, 3, 0.2, Math.PI - 0.2); g.stroke();
  if (pose === "wave") { g.fillStyle = "#b8342a"; g.beginPath(); g.arc(0, -27 + bob, 2.6, 0, Math.PI); g.fill(); } // a big open smile
  g.beginPath(); g.arc(0, -31 + bob, 9.5, Math.PI, 0); g.closePath(); outlined(g, dye("#e8862e"));
  rr(g, -10, -35 + bob, 20, 5, 2); outlined(g, dye("#c4641e"), 1.5);
  g.beginPath(); g.arc(0, -41 + bob, 3.2, 0, Math.PI * 2); outlined(g, "#fff3d6", 1.3);
  g.restore();
}

// the camera's flash: a burst of light at the phone (x, y in the frame it is drawn in) and a short white glow over the whole picture
function drawIdleFlash(x, y, a) {
  g.save();
  const glow = g.createRadialGradient(x, y, 0, x, y, 26);
  glow.addColorStop(0, `rgba(255,255,255,${a})`); glow.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = glow; g.beginPath(); g.arc(x, y, 26, 0, Math.PI * 2); g.fill();
  g.strokeStyle = `rgba(255,255,240,${a})`; g.lineWidth = 1.5;
  for (let i = 0; i < 8; i++) {
    const r = (i / 8) * Math.PI * 2, l = i % 2 ? 9 : 15;
    g.beginPath(); g.moveTo(x + Math.cos(r) * 4, y + Math.sin(r) * 4); g.lineTo(Math.round(x + Math.cos(r) * l), Math.round(y + Math.sin(r) * l)); g.stroke();
  }
  if (typeof calmFx === "undefined" || !calmFx) { // the glow over the whole picture is a flash: not with fewer effects
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = `rgba(255,255,255,${0.35 * a})`; g.fillRect(0, 0, g.canvas.width, g.canvas.height);
  }
  g.restore();
}

// after half an hour of doing nothing Timmy lies down on the ground and sleeps, breathing slowly, with z's rising
function drawSleepingPlayer(px, py, t) {
  const cx = Math.round(px + P.w / 2), ground = Math.round(py + P.h), skin = "#f4c9a0", breath = Math.sin(t / 40);
  g.save(); g.translate(cx + 15, ground - 9); g.rotate(-Math.PI / 2); // drawn standing, then laid down: his head to the left
  limb(-3, -12, -3, -2, 6, "#2f4f98");
  limb(3, -12, 3, -2, 6, "#3a5fb0");
  g.beginPath(); g.ellipse(-4, -1, 4, 2.5, 0, 0, Math.PI * 2); outlined(g, "#b8342a", 1.5);
  g.beginPath(); g.ellipse(4, -1, 4, 2.5, 0, 0, Math.PI * 2); outlined(g, "#e0453a", 1.5);
  rr(g, -9 - breath * 0.6, -24, 18 + breath * 1.2, 14, 5); outlined(g, dye("#3fa05a"));
  limb(-6, -21, -8, -12, 4, dye("#3fa05a"));
  limb(6, -21, 1, -15, 4, dye("#3fa05a")); // a hand on his tummy
  g.fillStyle = skin;
  g.beginPath(); g.arc(-8, -11, 2.5, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(1, -14, 2.5, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(0, -32, 9, 0, Math.PI * 2); outlined(g, skin);
  g.strokeStyle = OL; g.lineWidth = 1.2; // eyes shut
  for (const x of [-4, 4]) { g.beginPath(); g.arc(x, -32, 2.2, 0.15, Math.PI - 0.15); g.stroke(); }
  g.fillStyle = "#f08a7a"; g.fillRect(-7, -28, 3, 2); g.fillRect(4, -28, 3, 2);
  g.fillStyle = "#7a3a2a"; g.beginPath(); g.ellipse(0, -26.5, 1.6, 1.2 + breath * 0.5, 0, 0, Math.PI * 2); g.fill(); // a little snoring mouth
  g.beginPath(); g.arc(0, -33, 9.5, Math.PI, 0); g.closePath(); outlined(g, dye("#e8862e"));
  rr(g, -10, -37, 20, 5, 2); outlined(g, dye("#c4641e"), 1.5);
  g.beginPath(); g.arc(0, -43, 3.2, 0, Math.PI * 2); outlined(g, "#fff3d6", 1.3);
  g.restore();
  g.save(); // z z z, rising from his head and fading
  g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
  for (let i = 0; i < 3; i++) {
    const k = (t / 120 + i / 3) % 1, a = k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85;
    const x = Math.round(cx - 12 + k * 18 + Math.sin(k * 7) * 2), y = Math.round(ground - 26 - k * 32);
    g.globalAlpha = a; g.font = `bold ${Math.round(9 + k * 7)}px sans-serif`;
    g.strokeStyle = OL; g.lineWidth = 2.5; g.strokeText("z", x, y);
    g.fillStyle = "#ffffff"; g.fillText("z", x, y);
  }
  g.restore();
}

// Swimming: Timmy above the water as usual, the part under it faint and blue, his hands paddling at the surface,
// rings round him, and his breath as bubbles over his head (the last one blinks). Sinking, he goes under.
function drawSwimmer(px, py, t) {
  const s = P.swim, wl = Math.round(s.surf + 3), cxp = Math.round(px + P.w / 2), sinking = s.sink > 0;
  drawSwimmer.inner = true;
  g.save(); g.beginPath(); g.rect(px - 40, py - 60, P.w + 80, Math.max(0, wl - (py - 60))); g.clip(); drawPlayer(px, py, t); g.restore();
  g.save(); g.beginPath(); g.rect(px - 40, wl, P.w + 80, 140); g.clip(); g.globalAlpha = sinking ? Math.max(0, 0.4 - s.sink / 140) : 0.4; drawPlayer(px, py, t);
  g.restore();
  drawSwimmer.inner = false;
  for (let i = 0; i < 2; i++) { // rings spreading on the water
    const k = ((t + i * 20) % 40) / 40;
    g.strokeStyle = `rgba(255,255,255,${0.6 * (1 - k)})`; g.lineWidth = 1;
    g.beginPath(); g.ellipse(cxp, wl + 1, 12 + k * 18, 2 + k * 2, 0, 0, Math.PI * 2); g.stroke();
  }
  if (!sinking) {
    for (const side of [-1, 1]) { // the hands paddling, one after the other
      const a = t / 5 + (side > 0 ? Math.PI : 0), hx = cxp + side * 11 + Math.cos(a) * 3, hy = wl - 1 + Math.sin(a) * 3;
      if (Math.sin(a) < 0.3) { g.beginPath(); g.arc(Math.round(hx), Math.round(hy), 3, 0, Math.PI * 2); outlined(g, "#f4c9a0", 1.5); }
      else { g.fillStyle = "#e8f8ff"; g.fillRect(Math.round(hx) - 2, wl - 3, 4, 2); }
    }
    const n = Math.ceil((s.air / SWIM.air) * 3), low = s.air < SWIM.air / 3;
    for (let i = 0; i < n; i++) { // his breath: three bubbles, fewer as he tires
      if (low && i === n - 1 && Math.floor(t / 6) % 2) continue;
      const bx = cxp - 8 + i * 8, by = Math.round(py - 14 + Math.sin(t / 10 + i) * 1.5);
      g.beginPath(); g.arc(bx, by, 3, 0, Math.PI * 2); outlined(g, "rgba(200,238,255,.9)", 1.2);
      g.fillStyle = "#ffffff"; g.fillRect(bx - 1, by - 2, 1, 1);
    }
  }
}

function drawPlayer(px, py, t) {
  if (P.swim && P.swim.dive) return drawDiver(px, py, t);
  if (P.swim && !drawSwimmer.inner) return drawSwimmer(px, py, t);
  if (P.inv > 0 && Math.floor(P.inv / 4) % 2) return;
  if (P.crawl) { drawCrawlingPlayer(px, py); return; }
  if (P.idle >= 300 && P.onGround && !P.slide && !P.climb && !P.hook) { drawSittingPlayer(px, py, t); return; }
  if (P.slide) { // on his belly, like a penguin: flat on the ground, head up and looking ahead, arms out in front
    const fx = Math.round(px + P.w / 2), fy = Math.round(py + P.h), skin = "#f4c9a0", k = Math.sin(t / 3);
    g.save(); g.translate(fx, fy); g.scale(P.face, 1); // drawn facing right, mirrored when he slides left
    g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = 1; // speed lines behind him
    for (let i = 0; i < 3; i++) { const lx = -30 - i * 5 - ((t * 2 + i * 7) % 8); g.beginPath(); g.moveTo(lx, -4 - i * 4); g.lineTo(lx - 8, -4 - i * 4); g.stroke(); }
    // legs out behind, shoes up
    limb(-6, -6, -22, -5 + k * 0.5, 5, "#2f4f98"); limb(-6, -4, -21, -2, 5, "#3a5fb0");
    g.beginPath(); g.ellipse(-24, -7 + k * 0.5, 2.5, 4.5, 0, 0, Math.PI * 2); outlined(g, "#b8342a", 1.5);
    g.beginPath(); g.ellipse(-23, -3, 2.5, 4.5, 0, 0, Math.PI * 2); outlined(g, "#e0453a", 1.5);
    // the body flat on the ground, the backpack on top
    rr(g, -10, -13, 20, 12, 5); outlined(g, dye("#3fa05a"));
    g.fillStyle = dye("#7ad08a"); g.fillRect(-6, -12, 8, 1);
    rr(g, -9, -20, 12, 8, 3); outlined(g, "#f2c230");
    g.fillStyle = "#c89a20"; g.fillRect(-7, -16, 8, 1);
    // the arms stretched out in front, hands just above the ground
    limb(6, -6, 27, -3, 4, dye("#2f8048")); limb(6, -9, 28, -6, 4, dye("#3fa05a"));
    g.beginPath(); g.arc(29, -3, 2.5, 0, Math.PI * 2); outlined(g, skin, 1.5);
    g.beginPath(); g.arc(30, -6, 2.5, 0, Math.PI * 2); outlined(g, skin, 1.5);
    // the head, lifted, looking ahead with a big grin
    const hx = 0, hy = 0;
    g.save(); g.translate(16, -21); g.rotate(-0.22); // chin up, so he looks where he is going
    g.beginPath(); g.arc(hx, hy, 9.5, 0, Math.PI * 2); outlined(g, skin);
    g.fillStyle = "#8a4a20"; g.fillRect(hx - 9, hy - 1, 4, 5);
    g.fillStyle = "#fff"; g.beginPath(); g.ellipse(hx + 4, hy + 1, 2.5, 3.5, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = OL; g.fillRect(hx + 5, hy, 2, 3);
    g.fillStyle = "#f08a7a"; g.fillRect(hx, hy + 4, 3, 2);
    g.fillStyle = OL; g.beginPath(); g.arc(hx + 5, hy + 5, 2.5, 0.1, Math.PI - 0.1); g.fill(); // an open, happy mouth
    // the beanie, its pompom flying back in the wind
    g.beginPath(); g.arc(hx, hy - 1, 10, Math.PI, 0); g.closePath(); outlined(g, dye("#e8862e"));
    g.fillStyle = dye("#ffb05a"); g.fillRect(hx - 6, hy - 9, 5, 2);
    rr(g, hx - 10.5, hy - 3, 21, 5, 2); outlined(g, dye("#c4641e"), 1.5);
    g.beginPath(); g.arc(hx - 11, hy - 9 + k, 3.5, 0, Math.PI * 2); outlined(g, "#fff3d6", 1.5);
    g.restore();
    g.restore();
    return;
  }
  const x = Math.round(px), y = Math.round(py), f = P.face, cx = x + P.w / 2;
  const moving = P.onGround && Math.abs(P.vx) > 0.3, ph = P.walk / 8;
  const sw = moving ? Math.sin(ph) * 6 : 0, bob = moving ? Math.abs(Math.cos(ph)) * -1 : 0;
  const air = !P.onGround && !P.climb, skin = "#f4c9a0", jacket = dye("#3fa05a"), jeans = "#3a5fb0", shoe = "#e0453a";
  if (P.climb) {
    const c = Math.sin(P.walk / 8) * 4;
    limb(cx - 4, y + 29, cx - 5, y + 37 + c, 5, jeans); limb(cx + 4, y + 29, cx + 5, y + 37 - c, 5, jeans);
    limb(cx - 6, y + 18, cx - 10, y + 6 - c, 4, jacket); limb(cx + 6, y + 18, cx + 10, y + 6 + c, 4, jacket);
    g.beginPath(); g.arc(cx - 10, y + 5 - c, 2.5, 0, Math.PI * 2); outlined(g, skin, 1.5);
    g.beginPath(); g.arc(cx + 10, y + 5 + c, 2.5, 0, Math.PI * 2); outlined(g, skin, 1.5);
    rr(g, cx - 8, y + 15, 16, 16, 4); outlined(g, jacket);
    rr(g, cx - 7, y + 16, 14, 13, 4); outlined(g, "#f2c230");
    g.fillStyle = "#c89a20"; g.fillRect(cx - 5, y + 21, 10, 2);
    g.beginPath(); g.arc(cx, y + 9, 9, 0, Math.PI * 2); outlined(g, dye("#e08a3a"));
    g.fillStyle = dye("#c46a22"); g.fillRect(cx - 9, y + 10, 18, 3);
    g.beginPath(); g.arc(cx, y - 1, 3.5, 0, Math.PI * 2); outlined(g, "#fff3d6", 1.5);
    return;
  }
  const yy = y + bob;
  // leaning into it at speed
  const lean = P.onGround && !P.climb ? Math.max(0, Math.min(1, (Math.abs(P.vx) - PHYS.walk) / (PHYS.run - PHYS.walk))) : 0;
  g.save();
  if (lean > 0) { g.translate(cx, yy + 38); g.rotate(f * 0.14 * lean); g.translate(-cx, -(yy + 38)); }
  if (P.glide) drawOpenUmbrella(cx, yy, t);
  else if (tool === "lamp" && !P.hook && !P.climb) drawFlashlight(cx + f * 10, yy + 18 + (P.tilt || 0) * 8, f > 0 ? (P.tilt || 0) : Math.PI - (P.tilt || 0), 1, true);
  else if (tool === "umbrella" && !P.hook) { // the closed umbrella sticks out of the backpack
    g.save(); g.translate(cx - f * 10, yy + 14); g.rotate(-f * 0.35); limb(0, 0, 0, -14, 3, "#e8453c"); g.fillStyle = OL; g.fillRect(-1, -18, 2, 4); g.restore();
  }
  // back leg and back arm
  const l1 = air ? -4 : sw, l2 = air ? 5 : -sw;
  limb(cx - f * 2, yy + 28, cx - f * 2 + l1, yy + 36, 5, "#2f4f98");
  g.beginPath(); g.ellipse(cx - f * 2 + l1 + f * 2, yy + 37.5, 5, 2.5, 0, 0, Math.PI * 2); outlined(g, "#b8342a", 1.5);
  limb(cx - f * 3, yy + 18, cx - f * 3 - f * (air ? -2 : sw * 0.6), yy + (air ? 10 : 27), 4, dye("#2f8048"));
  // backpack
  rr(g, cx - f * 9 - 5, yy + 15, 10, 13, 3); outlined(g, "#f2c230");
  g.fillStyle = "#c89a20"; g.fillRect(cx - f * 9 - 4, yy + 20, 8, 1);
  // body
  rr(g, cx - 7, yy + 15, 14, 15, 4); outlined(g, jacket);
  g.fillStyle = dye("#7ad08a"); g.fillRect(cx - 5, yy + 16, 3, 1);
  g.fillStyle = dye("#2f8048"); g.fillRect(cx + f * 2, yy + 16, 1, 13);
  // front leg
  limb(cx + f * 2, yy + 28, cx + f * 2 + l2, yy + 36, 5, jeans);
  g.beginPath(); g.ellipse(cx + f * 2 + l2 + f * 2, yy + 37.5, 5, 2.5, 0, 0, Math.PI * 2); outlined(g, shoe, 1.5);
  g.fillStyle = "#fff"; g.fillRect(cx + f * 2 + l2 - 2, yy + 38, 4, 1);
  // head
  const hx = cx + f * 1, hy = yy + 8, look = playerLook();
  g.save(); g.translate(hx, hy); g.rotate(f * look * 0.22); g.translate(-hx, -hy);
  g.beginPath(); g.arc(hx, hy, 9.5, 0, Math.PI * 2); outlined(g, skin);
  g.fillStyle = "#8a4a20"; g.fillRect(hx - f * 9, hy - 1, 4, 5);
  const blink = t % 200 < 6;
  if (blink) { g.fillStyle = OL; g.fillRect(hx + f * 4 - 2, hy + 1, 4, 1); }
  else {
    g.fillStyle = "#fff"; g.beginPath(); g.ellipse(hx + f * 4, hy + 1 + look * 2, 2.5, 3.5, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = OL; g.fillRect(hx + f * 5 - 1, hy + look * 2, 2, 3);
  }
  g.fillStyle = "#f08a7a"; g.fillRect(hx + f * 1 - 1, hy + 4, 3, 2);
  g.fillStyle = OL; g.fillRect(hx + f * 6 - (f > 0 ? 2 : 0), hy + 6, 2, 1);
  // beanie with a pompom
  g.beginPath(); g.arc(hx, hy - 1, 10, Math.PI, 0); g.closePath(); outlined(g, dye("#e8862e"));
  g.fillStyle = dye("#ffb05a"); g.fillRect(hx - 6, hy - 9, 5, 2);
  rr(g, hx - 10.5, hy - 3, 21, 5, 2); outlined(g, dye("#c4641e"), 1.5);
  g.beginPath(); g.arc(hx - f * 3, hy - 12, 3.5, 0, Math.PI * 2); outlined(g, "#fff3d6", 1.5);
  g.restore();
  // front arm (up to the handle or the rope while floating or hanging)
  const up = P.glide || (P.hook && (P.hook.phase === "hang" || P.hook.phase === "pull"));
  const ax2 = up ? f * 2 : air ? f * 6 : f * (4 + sw * 0.6), ay2 = up ? -14 : air ? -8 : 10;
  limb(cx + f * 3, yy + 18, cx + ax2 + f * 2, yy + 18 + ay2, 4, jacket);
  g.beginPath(); g.arc(cx + ax2 + f * 2, yy + 18 + ay2 + (air ? -1 : 2), 2.5, 0, Math.PI * 2); outlined(g, skin, 1.5);
  g.restore();
}

// ---------- feedback on what Timmy does (game feel; fxs and P.squash in game.js) ----------
// [x, y] scale of Timmy: wider and lower for a moment after a landing, narrower and taller as he jumps
function playerSquash() {
  const s = P.squash;
  if (!s || P.swim || P.climb || P.hook || P.slide || P.crawl) return [1, 1];
  const a = (s.t / s.len) * s.a;
  return s.k < 0 ? [1 + 0.22 * a, 1 - 0.2 * a] : [1 - 0.12 * a, 1 + 0.14 * a];
}
// a gem taken: it grows for a moment and fades
function drawGemPop(f, t) {
  const k = 1 - f.t / f.len, x = (f.gm.x + 0.5) * TS, y = (f.gm.y + 0.5) * TS, s = 1 + k * 0.7;
  g.save(); g.globalAlpha = f.t / f.len;
  g.translate(x, y); g.scale(s, s); g.translate(-x, -y); drawGem(f.gm, t);
  g.restore();
}
// a little star where his feet hit a creature
function drawStompStar(f) {
  const k = 1 - f.t / f.len, r = (f.big ? 7 : 5) + k * 4;
  g.globalAlpha = Math.min(1, (f.t / f.len) * 2);
  star(Math.round(f.x), Math.round(f.y), r, "#fff6c0");
  star(Math.round(f.x), Math.round(f.y), r * 0.5, "#ffffff");
  g.globalAlpha = 1;
}
// a block of an opened lock: it stays a moment (its turn comes from where Timmy touched the lock), then drops and fades
function drawLockBlock(f) {
  const k = f.delay > 0 ? 0 : 1 - f.t / f.len, px = f.x * TS, py = f.y * TS + k * k * 18;
  g.save(); g.globalAlpha = 1 - k;
  g.translate(px + TS / 2, py + TS / 2); g.rotate(k * ((f.x + f.y) % 2 ? 0.4 : -0.4)); g.scale(1 - k * 0.3, 1 - k * 0.3); g.translate(-TS / 2, -TS / 2);
  lockTile(g, 0, 0, f.col, true, true, true, true);
  g.restore();
}

// ---------- one frame ----------
function render(alpha) {
  tick++;
  if (mode === "map" && MAPP) return drawMap(alpha);
  if (mode === "intro" && typeof drawIntro === "function") return drawIntro(alpha);
  const { vw, vh } = view();
  if (!G || !R) { g.fillStyle = "#120e1e"; g.fillRect(0, 0, vw, vh); present(); return; }
  const t = mode === "title" ? tick : G.time;
  if (mode === "title") { // a slow tour of the first room behind the menu
    const span = Math.max(0, R.w * TS - vw);
    cam.x = cam.px = (Math.sin(tick / 900) * 0.5 + 0.5) * span;
    cam.y = cam.py = Math.max(0, R.h * TS - vh);
  }
  const ix = mode === "play" ? alpha : 1;
  const calm = typeof calmFx !== "undefined" && calmFx; // fewer moving and flashing effects: the screen keeps still
  const shake = mode === "death" && !death.water && !calm ? Math.sin(death.t * 1.8) * Math.max(0, 3 - death.t / 18) : 0;
  const quake = typeof rumble !== "undefined" && rumble > 0 && !calm ? Math.round(Math.sin(rumble * 2.1) * rumble / 5) : 0; // the bog toad's thud
  const cx = Math.round(cam.px + (cam.x - cam.px) * ix + shake), cy = Math.round(cam.py + (cam.y - cam.py) * ix) + quake;
  viewAt.x = cx; viewAt.y = cy + 6; // where this frame looks, for a click on the picture (the world is drawn 6 px higher)
  drawSky(R, cx, cy, t);

  // the room, copied 1:1
  const cache = roomCache(R);
  const sx = Math.max(0, cx), sy = Math.max(0, cy);
  const sw = Math.min(cache.width - sx, vw - (sx - cx)), sh = Math.min(cache.height - sy, vh - (sy - cy));
  if (sw > 0 && sh > 0) g.drawImage(cache, sx, sy, sw, sh, sx - cx, sy - cy, sw, sh);
  { // machinery on the back wall, behind the lifts
    g.save(); g.translate(-cx, -cy - 6);
    for (const a of R.anim) if (a.k === "cog" && a.x > cx - 80 && a.x < cx + vw + 80 && a.y > cy - 80 && a.y < cy + vh + 80) drawAnim(a, t);
    if (R.gearBelts.length) {
      // The room cache includes both the back wall and the tiles; keep belts behind solid blocks and planks.
      g.beginPath(); g.rect(cx - 80, cy - 80, vw + 160, vh + 160);
      for (let y = Math.max(0, Math.floor((cy - 40) / TS)); y < Math.min(R.h, Math.ceil((cy + vh + 40) / TS)); y++)
        for (let x = Math.max(0, Math.floor((cx - 40) / TS)); x < Math.min(R.w, Math.ceil((cx + vw + 40) / TS)); x++) {
          const c = R.grid[y][x];
          if (isSolid(c) || c === "?") g.rect(x * TS, y * TS + 6, TS, TS);
          else if (c === "=") g.rect(x * TS, y * TS + 5, TS, 12);
        }
      g.clip("evenodd");
      for (const b of R.gearBelts) {
        if (Math.max(b.a.x, b.b.x) + 32 > cx && Math.min(b.a.x, b.b.x) - 32 < cx + vw &&
            Math.max(b.a.y, b.b.y) + 32 > cy && Math.min(b.a.y, b.b.y) - 32 < cy + vh) drawGearBelt(b, t);
      }
    }
    g.restore();
  }
  if (R.belts.length) { // the conveyor belts: their bands run and their rollers turn (like the tiles: not lifted 6 px)
    g.save(); g.translate(-cx, -cy);
    for (const b of R.belts) if ((b.x1 + 1) * TS > cx - 40 && b.x0 * TS < cx + vw + 40 && b.y * TS > cy - 40 && b.y * TS < cy + vh + 40) drawBelt(b, t);
    g.restore();
  }
  if (R.water.length || R.movers.length || (R.lava && R.lava.length) || (R.lavafalls && R.lavafalls.length)) { // the rippling sea, the lava, and the rafts and lifts on them (like the tiles: not lifted 6 px)
    g.save(); g.translate(-cx, -cy);
    drawWater(R, t);
    drawLava(R, t, cx, cy, vw, vh);
    for (const f of R.lavafalls || []) if ((f.x + 0.5) * TS > cx - 80 && (f.x + 0.5) * TS < cx + vw + 80 && f.y * TS < cy + vh + 80 && (f.bottom + 1) * TS > cy - 80) drawLavafall(f, t);
    for (const m of R.movers) if (m.x + m.w > cx - 60 && m.x < cx + vw + 60 && m.y > cy - 60 && (m.lift ? m.min - 20 : m.y) < cy + vh + 60) drawMover(m, ix, t); // a lift's ropes reach up to its pulley
    g.restore();
  }
  if (typeof fxs !== "undefined" && fxs.some((f) => f.k === "block")) { // an opened lock falling apart, block by block (like the tiles: not lifted 6 px)
    g.save(); g.translate(-cx, -cy);
    for (const f of fxs) if (f.k === "block") drawLockBlock(f);
    g.restore();
  }
  g.save();
  g.translate(-cx, -cy - 6); // things stand in the middle of a surface, not on its front edge
  const inView = (x, y, m = 80) => x > cx - m && x < cx + vw + m && y > cy - m && y < cy + vh + m;
  for (const a of R.anim) if (a.k !== "cog" && inView(a.x, a.y)) drawAnim(a, t);
  for (const updraft of R.updrafts || []) if ((updraft.x + 0.5) * TS > cx - 80 && (updraft.x + 0.5) * TS < cx + vw + 80 &&
      updraft.y * TS > cy - 80 && updraft.top * TS < cy + vh + 80) drawUpdraft(updraft, t);
  for (const ic of R.icicles) if (inView(ic.x, ic.y)) drawIcicle(ic, t);
  for (const gy of R.geysers || []) if (inView((gy.x + 0.5) * TS, gy.y * TS, 80 + (gy.y - gy.top) * TS)) drawGeyser(gy, t);
  for (const c of R.clouds) if (inView(c.x0 * TS, c.y * TS, 80 + (c.x1 - c.x0) * TS)) drawCloudPlat(c, t);
  const near = mode === "play" ? doorHere() : null;
  for (const d of R.doors) if (!d.hidden || d.seen) drawDoor(d, t, near === d);
  for (const l of R.lamps) if (inView(l.x * TS, l.y * TS)) drawLamp(l, t);
  const nearSw = mode === "play" && P.onGround ? switchHere() : null;
  for (const sw of R.switches) if (inView(sw.x * TS, sw.y * TS)) drawSwitch(sw, t, nearSw === sw);
  for (const h of R.hearts) if (!h.taken && (!h.secret || h.secret.found)) drawHeart(h, t);
  for (const e of R.exits) drawExit(e, t, near === "exit");
  for (const gm of R.gems) if (!gm.taken && (!gm.hidden || gm.seen) && (!gm.secret || gm.secret.found) && inView(gm.x * TS, gm.y * TS)) drawGem(gm, t);
  for (const page of R.journal || []) if (!page.taken && page.secret && page.secret.found && inView(page.x * TS, page.y * TS)) drawJournalPage(page, t);
  for (const n of R.notes || []) if (n.secret.found && inView(n.x * TS, n.y * TS)) { drawNote(n, t); if (n.near && mode === "play") speechBubble((n.x + 0.5) * TS, n.y * TS - 2, n.text); }
  for (const it of R.items) if (!it.taken) {
    const kx = (it.x + 0.5) * TS, ky = (it.y + 0.5) * TS;
    g.globalCompositeOperation = "lighter";
    const gl = g.createRadialGradient(kx, ky, 2, kx, ky, 26);
    gl.addColorStop(0, KEY_COLOUR[it.k] + "88"); gl.addColorStop(1, KEY_COLOUR[it.k] + "00");
    g.fillStyle = gl; g.fillRect(kx - 26, ky - 26, 52, 52);
    g.globalCompositeOperation = "source-over";
    drawKey(it.k, kx, ky + Math.sin(t / 12) * 3, 1.15);
    if (t % 60 < 10) star(kx + 10, ky - 10, 3, "#fff");
  }
  for (const tl of R.tools) if (!tl.taken) drawToolItem(tl, t);
  for (const sp of R.springs) if (inView(sp.x * TS, sp.y * TS)) drawSpring(sp, t);
  for (const b of R.birds) if (inView(b.x, b.y)) drawBird(b, t);
  for (const f of R.fish || []) if (inView(f.x, f.y)) drawFishSchool(f, t);
  for (const f of R.friends) if (inView(f.x, f.y, 120)) ({ j: drawJelly, c: drawCaterpillar, n: drawRobot, t: drawTurtle })[f.kind](f, t);
  for (const e of R.enemies) if (inView(e.x, e.y) || inView(e.x + e.w, e.y + e.h)) drawEnemy(e, t);
  for (const sh of R.shots || []) if (inView(sh.x, sh.y)) drawShot(sh, t);
  if (R.mist) {
    g.restore();
    drawForestMist(cx, cy, t, vw, vh, P.px + (P.x - P.px) * ix + P.w / 2, P.py + (P.y - P.py) * ix + P.h / 2);
    g.save(); g.translate(-cx, -cy - 6);
  }
  const together = typeof coopHook !== "undefined" && coopHook && mode !== "title" ? coopHook : null; // the other player, or the way to them
  if (together) { together.draw(ix, t, cx, cy, vw, vh); OUTFIT = together.outfit(); }
  if (mode !== "title") { drawHookAim(t); drawRope(); }
  if (mode !== "title") {
    const px = P.px + (P.x - P.px) * ix, py = P.py + (P.y - P.py) * ix, [sqx, sqy] = playerSquash();
    if (sqx !== 1 || sqy !== 1) { // squashed after a landing, stretched as he jumps: scaled from his feet
      const fx = px + P.w / 2, fy = py + P.h;
      g.save(); g.translate(fx, fy); g.scale(sqx, sqy); g.translate(-fx, -fy); drawPlayer(px, py, t); g.restore();
    } else drawPlayer(px, py, t);
  }
  OUTFIT = null;
  if (typeof fxs !== "undefined") for (const f of fxs) if (f.k === "gem") drawGemPop(f, t); else if (f.k === "star") drawStompStar(f);
  for (const p of parts) {
    g.globalAlpha = Math.min(1, p.t / 20);
    if (p.bubble) { g.strokeStyle = p.col; g.lineWidth = 1; g.beginPath(); g.arc(Math.round(p.x), Math.round(p.y), 2.5, 0, Math.PI * 2); g.stroke(); continue; }
    g.fillStyle = p.col; g.fillRect(Math.round(p.x) - 2, Math.round(p.y) - 2, 4, 4);
  }
  g.globalAlpha = 1;
  // floating texts go to the sharp overlay too
  for (const p of pops) OVERLAY.push({ kind: "pop", text: p.text, x: p.x, y: p.y, col: p.col, a: Math.min(1, p.t / 20) });
  g.restore();
  if (R.dark) drawDarkness(cx, cy, t);
  drawAmbient(R, cx, cy, t);

  if (mode === "death") {
    if (death.water) { g.fillStyle = `rgba(20, 70, 140, ${Math.min(0.45, death.t / 60)})`; g.fillRect(0, 0, vw, vh); } // he sank: the view goes deep blue
    else { const a = calm ? 0.18 : 0.1 + Math.sin(death.t / 4) ** 2 * 0.18; g.fillStyle = `rgba(120, 12, 28, ${a})`; g.fillRect(0, 0, vw, vh); }
    OVERLAY.push({ kind: "death", text: death.msg, x: cx + vw / 2, y: cy + vh / 2, a: Math.min(1, death.t / 8) });
  }
  let dim = 0;
  if (fade) {
    dim = fade.t < 14 ? fade.t / 14 : 1 - (fade.t - 14) / 14;
    g.fillStyle = `rgba(10, 8, 20, ${dim})`; g.fillRect(0, 0, vw, vh);
  }
  present();
  drawOverlay(cx, cy + 6, 1 - dim); // the world was drawn 6 px higher (see above)
  OVERLAY.length = 0;
}

// the room's pixel under a point on the screen (client px), from the last frame drawn
const viewAt = { x: 0, y: 0 };
function screenToRoom(clientX, clientY) {
  const dpr = cv.width / (cv.clientWidth || innerWidth);
  return [clientX * dpr / scale + viewAt.x, clientY * dpr / scale + viewAt.y];
}

function present() {
  out.imageSmoothingEnabled = false;
  out.drawImage(buf, 0, 0, buf.width * scale, buf.height * scale);
}

// ---------- the Underwater Realm ----------
// Three themes with water: "sea": the reef (outdoors: the bay's sky above a lagoon), the sunken city and the deep
// trench (indoors, with a back wall). The water is a see-through blue over what is behind it, deeper is darker; on the
// bottom grow corals, seaweed (swaying, room.anim "weed") and, in the deep, glowing anemones and tube worms (room.anim
// "glowc", which also light up a dark room). Specks drift and bubbles rise in the water (drawSeaAmbient()).

// the water: lighter near the surface, darker further down; in a flooded tunnel under rock just as deep as around it
function seaWaterTile(x, room, px, py, cx, cy, at) {
  let d = 0; while (d < 12 && at(cx, cy - d - 1) === ":") d++;
  const top = d === 0 && !isSolid(at(cx, cy - 1)) && at(cx, cy - 1) !== "#";
  const deep = room.theme === "deep";
  const a = Math.min(deep ? 0.7 : 0.62, (deep ? 0.46 : 0.32) + d * 0.03);
  x.fillStyle = deep ? `rgba(8,36,84,${a})` : room.theme === "sunken" ? `rgba(20,96,140,${a})` : `rgba(24,120,196,${a})`;
  x.fillRect(px, py + (top ? 8 : 0), TS, TS - (top ? 8 : 0));
  if (top) { x.fillStyle = "rgba(120,210,250,.35)"; x.fillRect(px, py + 8, TS, 3); }
  x.fillStyle = "rgba(170,230,255,.16)";
  if (hash(cx, cy, 31) < 0.35) x.fillRect(px + Math.floor(hash(cx, cy, 32) * 26), py + 4 + Math.floor(hash(cx, cy, 33) * 24), 4, 1);
}

// the walls behind: old green stone blocks with barnacles in the sunken city, dark basalt in the deep
function seaWall(x, kind, px, py, cx, cy) {
  if (kind === "sunken") {
    x.fillStyle = "#26403f"; x.fillRect(px, py, TS, TS);
    for (let i = 0; i < 2; i++) {
      const ly = py + i * 16, shift = (cy * 2 + i) % 2 ? 16 : 0;
      for (let j = -1; j < 2; j++) {
        const bx = px + j * 32 + shift, l0 = Math.max(px, bx + 1), r0 = Math.min(px + TS, bx + 31);
        if (r0 <= l0) continue;
        x.fillStyle = "#33524f"; x.fillRect(l0, ly + 1, r0 - l0, 14);
        x.fillStyle = "#3e625c"; x.fillRect(l0, ly + 1, r0 - l0, 2);
      }
    }
    if (hash(cx, cy, 3) < 0.25) { x.fillStyle = "#c8d4c0"; x.fillRect(px + 4 + Math.floor(hash(cx, cy, 4) * 22), py + 6 + Math.floor(hash(cx, cy, 5) * 20), 2, 2); } // a barnacle
    if (hash(cx, cy, 6) < 0.18) { x.fillStyle = "#2f6a48"; x.fillRect(px + Math.floor(hash(cx, cy, 7) * 26), py, 2, 6 + Math.floor(hash(cx, cy, 8) * 10)); } // a strand of weed
  } else {
    x.fillStyle = "#0e1526"; x.fillRect(px, py, TS, TS);
    x.fillStyle = "#141d33";
    x.beginPath(); x.moveTo(px + 4, py); x.lineTo(px + 14, py); x.lineTo(px + 18, py + TS); x.lineTo(px + 6, py + TS); x.closePath(); x.fill(); // basalt columns
    x.fillRect(px + 22, py, 7, TS);
    if (hash(cx, cy, 9) < 0.08) { x.fillStyle = "#2a6a8a"; x.fillRect(px + Math.floor(hash(cx, cy, 10) * 28), py + Math.floor(hash(cx, cy, 11) * 28), 2, 2); }
  }
}

// on the back wall: arched windows onto the deep sea and broken columns in the sunken city; glowing crystals in the deep
function seaWallDecor(x, room, th, at, hard, busy) {
  const air = (cx, cy) => (at(cx, cy) === " " || at(cx, cy) === ":") && !busy.has(`${cx},${cy}`);
  const used = new Set();
  const free = (cx, cy, w, h) => { for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) if (!air(cx + i, cy + j) || used.has(`${cx + i},${cy + j}`)) return false; return true; };
  const take = (cx, cy, w, h) => { for (let i = -1; i <= w; i++) for (let j = -1; j <= h; j++) used.add(`${cx + i},${cy + j}`); };
  for (let cy = 1; cy < room.h - 1; cy++) for (let cx = 1; cx < room.w - 1; cx++) {
    const h = hash(cx, cy, 78);
    if (th.back === "sunken") {
      if (h < 0.025 && free(cx - 1, cy - 1, 4, 5)) { seaArchWindow(x, cx * TS, cy * TS, cx); take(cx, cy, 2, 3); continue; }
      if (h > 0.93 && free(cx, cy, 1, 4) && hard(cx, cy + 4) && !used.has(`${cx - 1},${cy}`)) { sunkenColumn(x, cx * TS + 16, (cy + 4) * TS, 4 * TS - 10 - Math.floor(hash(cx, cy, 2) * 40)); take(cx, cy, 1, 4); continue; }
    } else if (h > 0.975 && free(cx, cy, 1, 1)) { // the deep: a cluster of glowing crystals on the rock
      const col = hash(cx, cy, 3) < 0.5 ? "#7fe8ff" : "#d89aff";
      for (let i = 0; i < 3; i++) { const ox = cx * TS + 10 + i * 6, oy = cy * TS + 24 - i % 2 * 6; x.fillStyle = OL; x.beginPath(); x.moveTo(ox - 3, oy); x.lineTo(ox, oy - 12); x.lineTo(ox + 3, oy); x.fill(); x.fillStyle = col; x.beginPath(); x.moveTo(ox - 2, oy - 1); x.lineTo(ox, oy - 10); x.lineTo(ox + 2, oy - 1); x.fill(); }
      room.anim.push({ k: "glowc", x: cx * TS + 16, y: cy * TS + 18, col, s: 0.6 });
      take(cx, cy, 1, 1);
    }
  }
  room.windows = [];
}
// an arched window in the sunken city, looking out into the deep blue: rays of light and a fish swimming by
function seaArchWindow(x, px, py, cx) {
  x.save();
  x.beginPath(); x.moveTo(px + 2, py + 3 * TS); x.lineTo(px + 2, py + 20); x.arc(px + 32, py + 20, 30, Math.PI, 0); x.lineTo(px + 62, py + 3 * TS); x.closePath();
  x.fillStyle = OL; x.fill();
  x.beginPath(); x.moveTo(px + 6, py + 3 * TS - 4); x.lineTo(px + 6, py + 22); x.arc(px + 32, py + 22, 26, Math.PI, 0); x.lineTo(px + 58, py + 3 * TS - 4); x.closePath(); x.clip();
  const gr = x.createLinearGradient(0, py - 6, 0, py + 3 * TS); gr.addColorStop(0, "#3a9ad8"); gr.addColorStop(1, "#0a2a5a");
  x.fillStyle = gr; x.fillRect(px, py - 10, 64, 3 * TS + 10);
  x.fillStyle = "rgba(200,240,255,.18)"; for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(px + 8 + i * 18, py - 6); x.lineTo(px + 16 + i * 18, py - 6); x.lineTo(px + 4 + i * 18, py + 3 * TS); x.lineTo(px - 4 + i * 18, py + 3 * TS); x.closePath(); x.fill(); }
  x.fillStyle = "#0a1e40"; // a far fish and the top of a far tower
  const fy = py + 40 + Math.floor(hash(cx, 5) * 20); x.beginPath(); x.ellipse(px + 30, fy, 7, 3, 0, 0, Math.PI * 2); x.fill(); x.beginPath(); x.moveTo(px + 23, fy); x.lineTo(px + 17, fy - 4); x.lineTo(px + 17, fy + 4); x.fill();
  x.fillRect(px + 44, py + 60, 10, 40); x.beginPath(); x.moveTo(px + 42, py + 60); x.lineTo(px + 49, py + 50); x.lineTo(px + 56, py + 60); x.fill();
  x.restore();
  x.strokeStyle = "#7aa8a0"; x.lineWidth = 2; x.beginPath(); x.moveTo(px + 5, py + 3 * TS - 3); x.lineTo(px + 5, py + 22); x.arc(px + 32, py + 22, 27, Math.PI, 0); x.lineTo(px + 59, py + 3 * TS - 3); x.stroke();
}
// a broken column standing in the sunken city
function sunkenColumn(x, cx, gy, hgt) {
  x.fillStyle = OL; x.fillRect(cx - 11, gy - hgt - 2, 22, hgt + 2);
  x.fillStyle = "#5f8a86"; x.fillRect(cx - 9, gy - hgt, 18, hgt);
  x.fillStyle = "#7aa8a0"; for (let i = -6; i < 9; i += 5) x.fillRect(cx + i, gy - hgt, 2, hgt);
  x.fillStyle = "#3e605e"; x.fillRect(cx - 12, gy - 8, 24, 8); x.fillRect(cx - 9, gy - hgt, 18, 3);
  x.fillStyle = OL; x.beginPath(); x.moveTo(cx - 10, gy - hgt); x.lineTo(cx - 3, gy - hgt - 7); x.lineTo(cx + 2, gy - hgt - 2); x.lineTo(cx + 9, gy - hgt - 8); x.lineTo(cx + 10, gy - hgt); x.fill(); // the broken top
  x.fillStyle = "#2f6a48"; x.fillRect(cx - 2, gy - hgt + 4, 2, Math.min(30, hgt - 10)); // weed growing up it
}

// what grows on the bottom: corals, sea anemones, seaweed, shells and starfish on the reef; jars, statues and treasure
// in the sunken city; tube worms, glowing anemones and giant clams in the deep
function seaFloorDecor(x, room, th, cx, cy, at, h, sx, gy) {
  const open = (n) => [1, 2, 3, 4].slice(0, n).every((dy) => at(cx, cy - dy) === " " || at(cx, cy - dy) === ":");
  const k = hash(cx, cy, 3);
  const weed = (n, col) => room.anim.push({ k: "weed", x: sx, y: gy + 2, n, col, len: 18 + Math.floor(hash(cx, cy, 5) * 28) });
  if (th.deco === "reef") {
    if (h < 0.1 && open(2)) branchCoral(x, sx, gy, k);
    else if (h < 0.18 && open(3)) weed(3, "#3aa04a");
    else if (h < 0.24) brainCoral(x, sx, gy, k);
    else if (h < 0.29) { anemone(x, sx, gy, k < 0.5 ? "#ff7aa8" : "#ffb04a"); }
    else if (h < 0.33) shell(x, sx - 8 + k * 14, gy, k);
    else if (h < 0.36) starfish(x, sx, gy);
  } else if (th.deco === "sunken") {
    if (h < 0.06 && open(2)) amphora(x, sx, gy, k);
    else if (h < 0.13 && open(3)) weed(2, "#2f7a48");
    else if (h < 0.16 && open(2)) statueHead(x, sx, gy);
    else if (h < 0.2) branchCoral(x, sx, gy, k * 0.4);
    else if (h < 0.23) shell(x, sx - 6, gy, k);
    else if (h < 0.245) treasureChest(x, sx, gy);
  } else {
    if (h < 0.08 && open(2)) { tubeWorms(x, sx, gy, k); room.anim.push({ k: "glowc", x: sx, y: gy - 14, col: "#ff6a5a", s: 0.5 }); }
    else if (h < 0.15 && open(2)) { anemone(x, sx, gy, "#7fe8d8"); room.anim.push({ k: "glowc", x: sx, y: gy - 8, col: "#7fe8d8", s: 0.7 }); }
    else if (h < 0.2) giantClam(x, room, sx, gy);
    else if (h < 0.26 && open(3)) weed(2, "#1f5a5a");
  }
}
function seaHang(x, th, cx, cy, h, px, py) {
  if (th.deco === "deep" && h < 0.2) { // little glowing drips of slime
    const dx = px + 6 + Math.floor(hash(cx, cy, 3) * 20), len = 3 + Math.floor(hash(cx, cy, 4) * 8);
    x.fillStyle = "#1a4a5a"; x.fillRect(dx - 1, py - 2, 3, len); x.fillStyle = "#7fe8d8"; x.fillRect(dx, py + len - 3, 2, 2);
  } else if (h < 0.3) { // weed and barnacles hanging under the rock
    const vx = px + 6 + hash(cx, cy, 2) * 20, len = 6 + hash(cx, cy, 1) * 14;
    x.strokeStyle = th.deco === "reef" ? "#3aa04a" : "#2f6a48"; x.lineWidth = 2; x.beginPath(); x.moveTo(vx, py - 2); x.quadraticCurveTo(vx + 4, py + len / 2, vx, py + len); x.stroke();
    if (h < 0.12) { x.fillStyle = "#c8d4c0"; x.fillRect(px + 4 + Math.floor(hash(cx, cy, 6) * 22), py - 2, 3, 2); }
  }
}
function branchCoral(x, sx, gy, k) {
  const col = k < 0.33 ? "#ff7a8a" : k < 0.66 ? "#ff9a4a" : "#c87aff";
  x.lineCap = "round";
  const branch = (x0, y0, ang, len, w, n) => {
    const x1 = x0 + Math.cos(ang) * len, y1 = y0 + Math.sin(ang) * len;
    x.strokeStyle = OL; x.lineWidth = w + 2; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke();
    x.strokeStyle = col; x.lineWidth = w; x.stroke();
    if (n > 0) { branch(x1, y1, ang - 0.5, len * 0.7, Math.max(2, w - 1), n - 1); branch(x1, y1, ang + 0.45, len * 0.75, Math.max(2, w - 1), n - 1); }
  };
  branch(sx, gy, -Math.PI / 2 + (k - 0.5) * 0.3, 10, 4, 2);
  x.lineCap = "butt";
}
function brainCoral(x, sx, gy, k) {
  x.beginPath(); x.ellipse(sx, gy - 6, 11, 8, 0, Math.PI, 0); x.closePath(); outlined(x, k < 0.5 ? "#e8c06a" : "#9ad06a");
  x.strokeStyle = k < 0.5 ? "#b8903a" : "#6aa040"; x.lineWidth = 1;
  for (let i = 0; i < 3; i++) { x.beginPath(); x.ellipse(sx, gy - 3, 3 + i * 3, 2 + i * 2, 0, Math.PI, 0); x.stroke(); }
}
function anemone(x, sx, gy, col) {
  x.fillStyle = OL; x.fillRect(sx - 5, gy - 6, 10, 6);
  x.fillStyle = "#a85a7a"; x.fillRect(sx - 4, gy - 5, 8, 5);
  for (let i = -2; i <= 2; i++) { x.fillStyle = OL; x.fillRect(sx + i * 3 - 1, gy - 13 + Math.abs(i), 3, 8); x.fillStyle = col; x.fillRect(sx + i * 3, gy - 12 + Math.abs(i), 1, 7); }
}
function amphora(x, sx, gy, k) {
  x.save(); x.translate(sx, gy); if (k < 0.3) x.rotate(1.2); // some lie on their side
  x.beginPath(); x.moveTo(-3, -22); x.lineTo(3, -22); x.lineTo(4, -17); x.quadraticCurveTo(10, -12, 6, -2); x.lineTo(-6, -2); x.quadraticCurveTo(-10, -12, -4, -17); x.closePath(); outlined(x, "#b8704a");
  x.fillStyle = "#8a4a2a"; x.fillRect(-6, -11, 12, 2);
  x.strokeStyle = OL; x.lineWidth = 2; x.beginPath(); x.arc(-6, -17, 3, Math.PI / 2, Math.PI * 1.5); x.stroke(); x.beginPath(); x.arc(6, -17, 3, -Math.PI / 2, Math.PI / 2); x.stroke();
  x.restore();
}
function statueHead(x, sx, gy) {
  x.beginPath(); x.arc(sx, gy - 11, 10, 0, Math.PI * 2); outlined(x, "#8ab8b0");
  x.fillStyle = "#5f8a86"; x.fillRect(sx - 6, gy - 14, 3, 2); x.fillRect(sx + 3, gy - 14, 3, 2); x.fillRect(sx - 1, gy - 11, 2, 4); x.fillRect(sx - 4, gy - 5, 8, 1);
  x.fillStyle = "#2f6a48"; x.fillRect(sx - 9, gy - 18, 6, 2); // moss on its head
}
function treasureChest(x, sx, gy) {
  rr(x, sx - 10, gy - 14, 20, 14, 2); outlined(x, "#8a5a2a");
  x.beginPath(); x.moveTo(sx - 10, gy - 12); x.quadraticCurveTo(sx, gy - 22, sx + 10, gy - 12); x.closePath(); outlined(x, "#a86a32");
  x.fillStyle = "#ffd23f"; x.fillRect(sx - 10, gy - 11, 20, 2); x.fillRect(sx - 2, gy - 12, 4, 5);
  x.fillStyle = "#ffe08a"; x.fillRect(sx + 4, gy - 16, 2, 2);
}
function tubeWorms(x, sx, gy, k) {
  for (let i = 0; i < 4; i++) {
    const tx = sx - 9 + i * 6, top = gy - 12 - Math.floor(hash(i, k * 99) * 12);
    x.fillStyle = OL; x.fillRect(tx - 2, top, 5, gy - top); x.fillStyle = "#e8e0d0"; x.fillRect(tx - 1, top + 1, 3, gy - top - 1);
    x.fillStyle = "#ff5a4a"; x.fillRect(tx - 2, top - 3, 5, 4);
  }
}
function giantClam(x, room, sx, gy) {
  x.beginPath(); x.ellipse(sx, gy - 5, 13, 6, 0, Math.PI, 0); x.closePath(); outlined(x, "#8a7ab8");
  x.beginPath(); x.ellipse(sx, gy - 4, 13, 5, 0, 0, Math.PI); outlined(x, "#6a5a98");
  x.fillStyle = "#4a3a78"; for (let i = -9; i <= 9; i += 6) x.fillRect(sx + i, gy - 10, 1, 6);
  x.beginPath(); x.arc(sx, gy - 4, 3, 0, Math.PI * 2); outlined(x, "#fff4e8", 1); // a pearl
  room.anim.push({ k: "glowc", x: sx, y: gy - 4, col: "#fff4e8", s: 0.4 });
}
// swaying seaweed and soft glowing things on the bottom (per frame)
function drawSeaAnim(a, t) {
  if (a.k === "weed") {
    g.lineCap = "round";
    for (let i = 0; i < a.n; i++) {
      const bx = a.x - (a.n - 1) * 4 + i * 8, len = a.len - i * 5 + (i % 2) * 8, sway = Math.sin(t / 30 + a.x / 40 + i) * 6;
      g.strokeStyle = OL; g.lineWidth = 5; g.beginPath(); g.moveTo(bx, a.y); g.quadraticCurveTo(bx - sway, a.y - len / 2, bx + sway, a.y - len); g.stroke();
      g.strokeStyle = a.col; g.lineWidth = 3; g.stroke();
    }
    g.lineCap = "butt";
    return;
  }
  g.globalCompositeOperation = "lighter";
  const r = 18 * (a.s || 1) + Math.sin(t / 25 + a.x) * 4;
  const gr = g.createRadialGradient(a.x, a.y, 1, a.x, a.y, r);
  const [cr, cg, cb] = hexRGB(a.col);
  gr.addColorStop(0, `rgba(${cr},${cg},${cb},.45)`); gr.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
  g.fillStyle = gr; g.fillRect(a.x - r, a.y - r, r * 2, r * 2);
  g.globalCompositeOperation = "source-over";
}
// in the water: specks drifting, bubbles rising from the bottom, and near the surface of the reef rays of sunlight
function drawSeaAmbient(room, cx, cy, t, vw, vh) {
  const wet = (px, py) => { const c = (room.grid[Math.floor(py / TS)] || [])[Math.floor(px / TS)]; return c === ":"; };
  g.fillStyle = room.theme === "deep" ? "rgba(140,230,255,.5)" : "rgba(230,250,255,.55)";
  for (let i = 0; i < 70; i++) { // specks, drifting slowly (more in view the bigger the screen)
    const x = ((hash(i, 61) * 2000 + Math.sin(t / 90 + i) * 10 + t * 0.12) % (vw + 40) + vw + 40) % (vw + 40) - 20;
    const y = ((hash(i, 62) * 1600 - t * 0.08 * (1 + hash(i, 63))) % (vh + 40) + vh + 40) % (vh + 40) - 20;
    if (wet(x + cx, y + cy)) g.fillRect(Math.round(x), Math.round(y), 1, 1);
  }
  for (let i = 0; i < 10; i++) { // a stream of bubbles from a spot on the bottom
    const col = Math.floor(hash(i, 64) * room.w), k = (t * 0.6 + hash(i, 65) * 400) % 400;
    let row = room.h - 1; while (row > 0 && room.grid[row][col] !== ":") row--;
    if (row <= 0) continue;
    const bx = col * TS + 16 + Math.sin(k / 12 + i) * 3 - cx, by = (row + 1) * TS - k - cy;
    if (bx < -10 || bx > vw + 10 || by < -10 || by > vh + 10 || !wet(bx + cx, by + cy)) continue;
    g.strokeStyle = "rgba(220,245,255,.7)"; g.lineWidth = 1;
    g.beginPath(); g.arc(Math.round(bx), Math.round(by), 2 + (i % 2), 0, Math.PI * 2); g.stroke();
  }
  if (room.theme === "reef") { // rays of sunlight slanting down from the surface
    g.globalCompositeOperation = "lighter";
    for (let i = 0; i < 5; i++) {
      const rx = ((i * 260 + Math.sin(t / 200 + i) * 30 - cx * 0.5) % (vw + 300) + vw + 300) % (vw + 300) - 150;
      const gr = g.createLinearGradient(0, -cy, 0, -cy + 18 * TS);
      gr.addColorStop(0, "rgba(200,240,255,.13)"); gr.addColorStop(1, "rgba(200,240,255,0)");
      g.fillStyle = gr;
      g.beginPath(); g.moveTo(rx, -cy); g.lineTo(rx + 40, -cy); g.lineTo(rx - 60, -cy + 18 * TS); g.lineTo(rx - 120, -cy + 18 * TS); g.closePath(); g.fill();
    }
    g.globalCompositeOperation = "source-over";
  }
}

// the sea level of a room: the row where most open water meets the air (its ripples lie 8 px down), kept on the room;
// a room with no open water meeting the air lies wholly under the sea
function seaLevel(room) {
  if (room.seaY === undefined) {
    const count = {};
    room.grid.forEach((row, y) => row.forEach((c, x) => { if (c === ":" && y > 0 && room.grid[y - 1][x] === " ") count[y] = (count[y] || 0) + 1; }));
    const best = Object.entries(count).sort((a, b) => b[1] - a[1])[0];
    room.seaY = best ? +best[0] * TS + 8 : 0; // no open water: the sea starts at the top of the room
  }
  return room.seaY;
}

// The reef's background follows the real sea level: above it the sunny lagoon sky with the far islands sitting right on
// the horizon, below it only the sea, lighter just under the surface and darker the deeper you look, with far coral
// reefs fading into the blue near the bottom. So diving deep, Timmy never sees an island or the sun behind him.
function drawReefSky(room, cx, cy, t, vw, vh) {
  const sea = seaLevel(room), sl = Math.round(sea - cy); // the sea level on screen
  if (sl > 0) { // the sky over the lagoon
    g.save(); g.beginPath(); g.rect(0, 0, vw, sl); g.clip();
    const gr = g.createLinearGradient(0, sl - vh, 0, sl);
    gr.addColorStop(0, "#1f8ae8"); gr.addColorStop(0.6, "#7fd4ff"); gr.addColorStop(1, "#d8f6ff");
    g.fillStyle = gr; g.fillRect(0, 0, vw, sl);
    const sx = vw * 0.78, sy = sl - vh + 46; // the sun and the clouds keep their height over the horizon
    g.fillStyle = "rgba(255,246,200,.25)"; g.beginPath(); g.arc(sx, sy, 34, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#fff2a8"; g.beginPath(); g.arc(sx, sy, 22, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#fffbe0"; g.beginPath(); g.arc(sx - 5, sy - 5, 10, 0, Math.PI * 2); g.fill();
    for (const c of CLOUDS) {
      const x = ((c.x - cx * 0.08 + t * 0.06 * c.s) % (vw + 160) + vw + 160) % (vw + 160) - 80;
      cloud(Math.round(x), Math.round(c.y + sl - vh), c.s);
    }
    const img = bgLayer("reef", 0, room.scene), ox = -(((cx * 0.1) % img.width) + img.width) % img.width;
    for (let x = ox; x < vw; x += img.width) g.drawImage(img, Math.round(x), sl - 150); // its water line on the sea level
    g.restore();
  }
  if (sl >= vh) return;
  const top = Math.max(0, sl);
  g.save(); g.beginPath(); g.rect(0, top, vw, vh - top); g.clip();
  const deep = g.createLinearGradient(0, sl, 0, sl + 24 * TS); // under the water: deeper is darker
  deep.addColorStop(0, "#3aa0d8"); deep.addColorStop(0.35, "#2479b4"); deep.addColorStop(1, "#0d3866");
  g.fillStyle = deep; g.fillRect(0, top, vw, vh - top);
  const maxY = Math.max(0, room.h * TS - vh);
  g.globalAlpha = 0.55; // far reefs on the sea floor, softened by the water between
  [[1, 0.25], [2, 0.45]].forEach(([which, f]) => {
    const img = bgLayer("reef", which, room.scene), ox = -(((cx * f) % img.width) + img.width) % img.width;
    const oy = Math.round(vh - img.height + (maxY - cy) * f);
    for (let x = ox; x < vw; x += img.width) g.drawImage(img, Math.round(x), oy);
    if (oy + img.height < vh) { g.fillStyle = img.fill; g.fillRect(0, oy + img.height, vw, vh); }
  });
  g.restore();
}

// the reef's far layers: an open lagoon with a little island of palms on the horizon, then, under the water line,
// far blue rocks and coral heads fading into the deep (no dunes, no lighthouse: the lagoon is far from the bay)
function reefLayer(x, which, W, H, wave) {
  if (which === 0) {
    x.fillStyle = "#3aa4dc"; x.fillRect(0, 150, W, H - 150);
    x.fillStyle = "#6cc4ee"; x.fillRect(0, 150, W, 3);
    x.fillStyle = "#9adcf8"; for (let i = 0; i < 40; i++) x.fillRect((i * 97) % W, 160 + (i * 37) % 120, 10 + (i % 3) * 6, 1);
    for (const [ix, iw] of [[200, 46], [610, 30]]) {
      x.fillStyle = "#e8d49a"; x.beginPath(); x.ellipse(ix, 152, iw, 9, 0, Math.PI, 0); x.fill();
      x.fillStyle = "#5aa060"; x.beginPath(); x.ellipse(ix + 4, 150, iw * 0.6, 7, 0, Math.PI, 0); x.fill();
      for (let p = -1; p <= 1; p += 2) { // two little palms
        const px = ix + p * iw * 0.3, top = 120 + (p > 0 ? 4 : 0);
        x.strokeStyle = "#7a5a3a"; x.lineWidth = 2; x.beginPath(); x.moveTo(px, 148); x.quadraticCurveTo(px + p * 4, 135, px + p * 2, top); x.stroke();
        x.fillStyle = "#3f8a48";
        for (let f = 0; f < 5; f++) { const a = Math.PI + f * Math.PI / 4; x.beginPath(); x.ellipse(px + p * 2 + Math.cos(a) * 7, top + Math.sin(a) * 3 + 3, 8, 2, a, 0, Math.PI * 2); x.fill(); }
      }
    }
    return "#2f8cc4";
  }
  const base = which === 1 ? 190 : 225, col = which === 1 ? "#2f7fae" : "#246a96", hi = which === 1 ? "#4496c4" : "#3584b0";
  x.fillStyle = col; x.beginPath(); x.moveTo(0, H);
  for (let i = 0; i <= W; i += 6) x.lineTo(i, base + wave(i, 60 + which * 20, 18, 23) - Math.abs(Math.sin(i / 17)) * 8);
  x.lineTo(W, H); x.closePath(); x.fill();
  for (let i = 0; i < 14 + which * 4; i++) { // coral heads and fans in silhouette
    const tx = (i * 59 + which * 31) % W, ty = base + wave(tx, 60 + which * 20, 18, 23) + 2, s = 8 + (i % 4) * 3;
    x.fillStyle = i % 2 ? col : hi;
    if (i % 3 === 0) { x.beginPath(); x.arc(tx, ty - s * 0.6, s, Math.PI, 0); x.fill(); }
    else { x.strokeStyle = x.fillStyle; x.lineWidth = 2; x.beginPath();
      for (let b = -2; b <= 2; b++) { x.moveTo(tx, ty); x.lineTo(tx + b * s * 0.35, ty - s * 1.3 + Math.abs(b) * 3); } x.stroke(); }
  }
  return which === 1 ? col : "#1d5e8a";
}

// ---------- creatures of the sea ----------
// a jellyfish: a see-through pink bell that pulses as it drifts, with frilly arms and trailing tentacles, glowing a little
function drawJellyfish(e, ex, ey, t) {
  const cx = ex + e.w / 2, top = ey + 2, pulse = Math.sin(t / 9 + e.t * 3);
  const bw = 11 + pulse * 1.5, bh = 10 - pulse;
  g.save();
  g.fillStyle = "rgba(255,170,230,.18)"; g.beginPath(); g.arc(cx, top + 8, 18, 0, Math.PI * 2); g.fill(); // its glow
  g.strokeStyle = "rgba(255,190,235,.8)"; g.lineWidth = 1.5;
  for (let i = -2; i <= 2; i++) { // tentacles, waving
    const x0 = cx + i * 4; g.beginPath(); g.moveTo(x0, top + bh);
    for (let k = 1; k <= 4; k++) g.lineTo(x0 + Math.sin(t / 10 + i + k) * 2.5, top + bh + k * 4);
    g.stroke();
  }
  g.fillStyle = "#e890d0"; for (let i = -1; i <= 1; i += 2) g.fillRect(Math.round(cx + i * 3 - 1), top + bh, 3, 8 + Math.round(Math.sin(t / 8 + i)));
  g.globalAlpha = 0.88;
  g.beginPath(); g.ellipse(cx, top + bh, bw, bh, 0, Math.PI, 0); g.lineTo(cx + bw, top + bh + 2); g.lineTo(cx - bw, top + bh + 2); g.closePath();
  outlined(g, "#ff9ad8", 1.5);
  g.fillStyle = "#ffc8ec"; g.beginPath(); g.ellipse(cx - 3, top + bh - 4, 4, 3, -0.4, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#ffffff"; g.fillRect(Math.round(cx - 5), top + Math.round(bh / 2) - 1, 2, 2);
  g.fillStyle = "#c860a8"; for (let i = -1; i <= 1; i++) g.fillRect(Math.round(cx + i * 4 - 1), top + bh, 2, 2); // a frilly rim
  g.fillStyle = OL; g.fillRect(Math.round(cx - 4), top + bh - 3, 2, 2); g.fillRect(Math.round(cx + 2), top + bh - 3, 2, 2); // sleepy little eyes
  g.restore();
}

// a crab instead of a beetle under the sea: a red shell, eyes on stalks and two big claws, scuttling sideways
function drawCrab(e, ex, ey, t) {
  const cx = ex + e.w / 2, by = ey + e.h;
  if (e.dead) {
    g.beginPath(); g.ellipse(cx, by - 4, 13, 5, 0, 0, Math.PI * 2); outlined(g, "#e05a3a");
    for (let i = 0; i < 3; i++) star(cx + Math.cos(t / 6 + i * 2.1) * 12, by - 14 + Math.sin(t / 6 + i * 2.1) * 3, 3, "#ffd23f");
    return;
  }
  const step = Math.sin(e.x / 2.5);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) limb(cx + s * (5 + i * 3), by - 8, cx + s * (10 + i * 3), by - 1 + (i % 2 ? step : -step), 1.6, "#a83a24");
  for (const s of [-1, 1]) { // claws, snapping now and then
    const snap = Math.sin(t / 7 + s) > 0.6 ? 2 : 0, kx = cx + s * 15, ky = by - 15;
    limb(cx + s * 8, by - 10, kx, ky + 3, 2, "#a83a24");
    g.beginPath(); g.arc(kx, ky, 5, 0, Math.PI * 2); outlined(g, "#f06a44", 1.5);
    g.fillStyle = OL; g.fillRect(kx + s * 1 - 1, ky - 1 - snap, 4, 1 + snap);
  }
  g.beginPath(); g.ellipse(cx, by - 9, 12, 8, 0, Math.PI, 0); g.lineTo(cx + 12, by - 6); g.lineTo(cx - 12, by - 6); g.closePath(); outlined(g, "#f06a44");
  g.fillStyle = "#ff9a6a"; g.fillRect(cx - 7, by - 15, 5, 2); g.fillStyle = "#c84a30"; g.fillRect(cx - 11, by - 8, 22, 2);
  for (const s of [-1, 1]) { // eyes on stalks
    g.fillStyle = "#a83a24"; g.fillRect(cx + s * 4 - 1, by - 21, 2, 5);
    g.fillStyle = "#fff"; g.fillRect(cx + s * 4 - 2, by - 24, 4, 4); g.fillStyle = OL; g.fillRect(cx + s * 4 + (e.vx > 0 ? 0 : -1), by - 23, 2, 2);
  }
}

// a sea turtle (a caterpillar's place in the sea): a domed green shell with a pattern of plates, a friendly head, and
// four flippers that row slowly; it smiles and looks at Timmy when he swims up to it
function drawTurtle(f, t) {
  const d = f.face || 1, cx = Math.round(f.x + f.w / 2), cy = Math.round(f.y + f.h / 2), row = Math.sin(t / 14 + f.t / 9);
  g.save(); g.translate(cx, cy); g.scale(d, 1);
  for (const [fx, fy, s] of [[7, 3, 1], [-8, 3, -1]]) { // the flippers, the near ones rowing
    g.save(); g.translate(fx, fy); g.rotate((s > 0 ? 0.5 : -0.4) + row * 0.45 * s);
    g.beginPath(); g.ellipse(s * 5, 2, 7, 3, 0, 0, Math.PI * 2); outlined(g, "#7ac070", 1.5); g.restore();
  }
  g.beginPath(); g.ellipse(17, -1, 6, 5, 0, 0, Math.PI * 2); outlined(g, "#8ad080", 1.5); // the head
  g.fillStyle = "#fff"; g.fillRect(18, -4, 3, 3); g.fillStyle = OL; g.fillRect(19 + (f.happy ? 0 : 1), -3, 2, 2);
  if (f.happy) { g.fillStyle = OL; g.fillRect(18, 1, 4, 1); g.fillRect(21, 0, 1, 1); } // a smile
  g.beginPath(); g.ellipse(0, 0, 13, 8, 0, Math.PI, 0); g.lineTo(13, 3); g.lineTo(-13, 3); g.closePath(); outlined(g, "#3f8a52"); // the shell
  g.fillStyle = "#5aa868"; for (const [px, py] of [[-6, -3], [0, -5], [6, -3]]) g.fillRect(px - 2, py - 1, 4, 3); // its plates
  g.fillStyle = "#c8b070"; g.fillRect(-12, 2, 24, 2); // its pale belly rim
  g.restore();
}

// a pufferfish instead of a bat: round and spiky, puffed up when it comes for you, with little fins that whirr
function drawPuffer(e, ex, ey, t) {
  const cx = ex + e.w / 2, cy = ey + e.h / 2, d = e.vx >= 0 ? 1 : -1, r = e.chase ? 11 : 8;
  g.save();
  if (e.dead) g.globalAlpha = Math.max(0, 1 - e.dead / 20);
  g.fillStyle = "#e8c040";
  const fin = Math.sin(t / 2) * 3;
  g.beginPath(); g.moveTo(cx - d * r, cy); g.lineTo(cx - d * (r + 7), cy - 5 + fin * 0.5); g.lineTo(cx - d * (r + 7), cy + 5 - fin * 0.5); g.closePath(); outlined(g, "#e8c040", 1.5); // tail
  g.strokeStyle = OL; g.lineWidth = 1.5;
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.beginPath(); g.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); g.lineTo(cx + Math.cos(a) * (r + 3), cy + Math.sin(a) * (r + 3)); g.stroke(); }
  g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); outlined(g, "#f4d860");
  g.fillStyle = "#fff4c0"; g.beginPath(); g.ellipse(cx, cy + r * 0.45, r * 0.7, r * 0.4, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#c89a20"; g.fillRect(cx - 3, cy - r + 3, 2, 2); g.fillRect(cx + 2, cy - r + 5, 2, 2); g.fillRect(cx - 6, cy - 2, 2, 2);
  g.fillStyle = "#fff"; g.fillRect(cx + d * 3 - 2, cy - 4, 5, 5); g.fillStyle = OL; g.fillRect(cx + d * 4 - 1, cy - 3, 2, 3);
  g.fillStyle = "#ff7a8a"; g.fillRect(cx + d * (r - 2) - 1, cy + 1, 3, 2); // pouting lips
  g.fillStyle = "#e8c040"; g.fillRect(cx - 2, cy + 2 + Math.round(fin / 2), 4, 3);
  g.restore();
}

// a little school of fish: each fish a small bright body with a tail, flicking along, all turned the same way
function drawFishSchool(f, t) {
  const cols = [["#ffb030", "#fff2c0"], ["#40c8f0", "#d8f6ff"], ["#ff7aa8", "#ffe0ec"]][f.col];
  for (let i = 0; i < f.n; i++) {
    const ox = Math.cos(i * 2.4 + f.t / 40) * (6 + (i % 3) * 6), oy = Math.sin(i * 1.7 + f.t / 33) * 7 + (i - f.n / 2) * 3;
    const x = Math.round(f.x + ox), y = Math.round(f.y + oy), d = f.face, wig = Math.sin(t / 3 + i) > 0 ? 1 : 0;
    if (typeof underWater === "function" && (!underWater(x - 7, y - 3) || !underWater(x + 7, y - 3) || !underWater(x, y + 3))) continue; // a fish never shows above the water or in the rock (an older cached game.js has no underWater)
    g.fillStyle = OL; g.fillRect(x - 5, y - 2, 10, 5); g.fillRect(x - d * 7 - 1, y - 2 - wig, 3, 5 + wig);
    g.fillStyle = cols[0]; g.fillRect(x - 4, y - 1, 8, 3); g.fillRect(x - d * 6 - (d > 0 ? 0 : 1), y - 1 - wig, 2, 3 + wig);
    g.fillStyle = cols[1]; g.fillRect(x - 3, y + 1, 5, 1);
    g.fillStyle = OL; g.fillRect(x + d * 2 - (d > 0 ? 0 : 1), y - 1, 1, 1);
  }
}

// The sea monster: a great round sea beast of teal and green, with a frilly crest, a glowing lure on a stalk over its
// head, big eyes and a wide mouth with little blunt teeth. Its state shows: the lure flashes and its mouth opens before
// it charges (the warning), it streaks forward with bubbles behind while it charges, after a bump it sits dizzy with
// spiral eyes and stars, a bop squashes it for a moment, and beaten it swims away up and out of sight.
function drawSeaMonster(e, ex, ey, t) {
  const W = e.w, H = e.h, d = e.dir || 1;
  const warn = e.state === "warn", charge = e.state === "charge", stun = e.state === "stun", flinch = e.flinch > 0;
  g.save();
  let cx = ex + W / 2, cy = ey + H / 2;
  if (e.dead) { g.globalAlpha = Math.max(0, 1 - e.dead / 40); cy -= e.dead * 1.5; }
  if (warn) cx += Math.sin(t * 1.3) * 1.5;
  g.translate(Math.round(cx), Math.round(cy)); g.scale(d, 1);
  const sq = flinch ? 0.82 : 1; g.scale(2 - sq, sq);
  const swish = Math.sin(t / (charge ? 3 : 9)) * (charge ? 7 : 4);
  if (charge) { // speed bubbles and streaks behind it
    g.strokeStyle = "rgba(220,245,255,.7)"; g.lineWidth = 2;
    for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(-W / 2 - 30, i * 12); g.lineTo(-W / 2 - 12, i * 12); g.stroke(); }
  }
  // tail fin
  g.beginPath(); g.moveTo(-W / 2 + 8, 0); g.lineTo(-W / 2 - 14, -16 + swish); g.quadraticCurveTo(-W / 2 - 6, 0, -W / 2 - 14, 16 + swish); g.closePath(); outlined(g, "#2f8a7a");
  g.strokeStyle = "#1f6a5c"; g.lineWidth = 1; g.beginPath(); g.moveTo(-W / 2 + 2, 0); g.lineTo(-W / 2 - 10, -10 + swish); g.moveTo(-W / 2 + 2, 0); g.lineTo(-W / 2 - 10, 10 + swish); g.stroke();
  // frilly crest along its back
  for (let i = 0; i < 5; i++) {
    const fx = -W / 2 + 16 + i * 13, fy = -H / 2 + 2 + Math.abs(i - 2) * 3, wv = Math.sin(t / 8 + i) * 3;
    g.beginPath(); g.moveTo(fx - 8, fy + 6); g.quadraticCurveTo(fx - 2 + wv, fy - 20, fx + 8, fy + 6); g.closePath(); outlined(g, "#e85a8a", 1.5);
    g.strokeStyle = "#b83a6a"; g.lineWidth = 1; g.beginPath(); g.moveTo(fx, fy + 4); g.lineTo(fx - 1 + wv / 2, fy - 10); g.stroke();
  }
  // the lure: a stalk curling up and forward from its brow, with a glowing bulb that flashes when it is about to charge
  const lx = W / 2 - 4, ly = -H / 2 - 18 + Math.sin(t / 14) * 2;
  g.strokeStyle = OL; g.lineWidth = 3.5; g.beginPath(); g.moveTo(W / 2 - 22, -H / 2 + 6); g.quadraticCurveTo(W / 2 - 18, ly - 8, lx, ly); g.stroke();
  g.strokeStyle = "#2f8a7a"; g.lineWidth = 2; g.stroke();
  const flash = warn ? (Math.floor(t / 4) % 2 ? 1 : 0.35) : stun ? 0.25 : 0.7;
  const gl = g.createRadialGradient(lx, ly, 1, lx, ly, 18);
  gl.addColorStop(0, `rgba(255,250,170,${flash})`); gl.addColorStop(1, "rgba(255,250,170,0)");
  g.fillStyle = gl; g.fillRect(lx - 18, ly - 18, 36, 36);
  g.beginPath(); g.arc(lx, ly, 5, 0, Math.PI * 2); outlined(g, flash > 0.6 ? "#fffbb0" : "#d8d080", 1.5);
  // the body: a big rounded shape, darker towards its back
  g.beginPath(); g.ellipse(0, 0, W / 2 - 4, H / 2, 0, 0, Math.PI * 2); outlined(g, "#3aa08a");
  g.fillStyle = "#2f8a7a"; g.beginPath(); g.ellipse(-6, -H / 4 + 2, W / 2 - 14, H / 4, 0, Math.PI, 0); g.fill();
  g.fillStyle = "#b8ecc8"; g.beginPath(); g.ellipse(4, H / 4, W / 2 - 16, H / 4 - 2, 0, 0, Math.PI); g.fill(); // its pale belly
  g.fillStyle = "#62c0a8"; for (const [sx, sy, r] of [[-24, -10, 3], [-12, -14, 2], [-30, 2, 2], [-4, -8, 2]]) { g.beginPath(); g.arc(sx, sy, r, 0, Math.PI * 2); g.fill(); }
  // two stubby horns over its eye, and long whiskers swaying under its chin
  for (const [hx, hl] of [[W / 2 - 34, 12], [W / 2 - 20, 9]]) { g.beginPath(); g.moveTo(hx - 5, -H / 2 + 8); g.lineTo(hx + 3, -H / 2 - hl + 6); g.lineTo(hx + 5, -H / 2 + 9); g.closePath(); outlined(g, "#f2e2b0", 1.5); }
  g.strokeStyle = OL; g.lineWidth = 3;
  for (const k of [0, 1]) { g.beginPath(); g.moveTo(W / 2 - 18 - k * 8, H / 2 - 10); g.quadraticCurveTo(W / 2 - 14 - k * 10 + Math.sin(t / 11 + k) * 5, H / 2 + 6, W / 2 - 24 - k * 10 + Math.sin(t / 9 + k) * 6, H / 2 + 14); g.stroke(); }
  g.strokeStyle = "#3aa08a"; g.lineWidth = 1.5;
  for (const k of [0, 1]) { g.beginPath(); g.moveTo(W / 2 - 18 - k * 8, H / 2 - 10); g.quadraticCurveTo(W / 2 - 14 - k * 10 + Math.sin(t / 11 + k) * 5, H / 2 + 6, W / 2 - 24 - k * 10 + Math.sin(t / 9 + k) * 6, H / 2 + 14); g.stroke(); }
  // a side fin that paddles
  g.beginPath(); g.moveTo(-6, 6); g.quadraticCurveTo(-18, 18 + swish * 0.6, -4, 20 + swish * 0.4); g.closePath(); outlined(g, "#2f8a7a", 1.5);
  // the mouth: shut with a grumpy line, wide open with blunt teeth when it warns or charges
  const mouthX = W / 2 - 22, open = warn || charge ? (charge ? 11 : 4 + Math.min(7, (SEA_MONSTER.warn - e.wait) / 5)) : 0;
  if (open > 0) {
    g.beginPath(); g.moveTo(mouthX - 6, 6); g.quadraticCurveTo(mouthX + 8, 6 - open * 0.3, W / 2 - 4, 4); g.quadraticCurveTo(mouthX + 8, 6 + open * 1.4, mouthX - 6, 6); g.closePath();
    outlined(g, "#5a1a3a", 1.5);
    g.fillStyle = "#ff8aa8"; g.beginPath(); g.ellipse(mouthX + 5, 8 + open * 0.6, 6, 2, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#fffaf0"; for (let i = 0; i < 4; i++) { g.fillRect(mouthX - 2 + i * 5, 5, 3, 3); g.fillRect(mouthX + i * 5, 4 + open * 1.05, 3, 3); }
  } else {
    g.strokeStyle = OL; g.lineWidth = 2; g.beginPath(); g.moveTo(mouthX - 6, 7); g.quadraticCurveTo(mouthX + 6, stun ? 12 : 4, W / 2 - 6, 6); g.stroke();
    if (stun) { g.fillStyle = "#ff8aa8"; g.fillRect(mouthX + 2, 9, 5, 4); } // its tongue lolls out, dizzy
    g.fillStyle = "#fffaf0"; g.fillRect(mouthX - 1, 7, 3, 3); g.fillRect(mouthX + 8, 6, 3, 3);
  }
  // the eye: big, following Timmy, a frown while it hunts; spirals when it is dizzy
  const exx = W / 2 - 24, eyy = -10;
  g.beginPath(); g.arc(exx, eyy, 9, 0, Math.PI * 2); outlined(g, "#ffffff", 2);
  if (stun) {
    g.strokeStyle = OL; g.lineWidth = 1.5; g.beginPath();
    for (let a = 0; a < Math.PI * 5; a += 0.3) { const r = a * 1.1; g.lineTo(exx + Math.cos(a + t / 5) * r * 0.5, eyy + Math.sin(a + t / 5) * r * 0.5); }
    g.stroke();
  } else {
    const lookY = Math.max(-3, Math.min(3, (P.y + P.h / 2 - (e.y + e.h / 2)) / 20));
    g.fillStyle = OL; g.beginPath(); g.arc(exx + 3, eyy + lookY, flinch ? 2 : 4, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#fff"; g.fillRect(exx + 3, eyy + lookY - 3, 2, 2);
    g.strokeStyle = OL; g.lineWidth = 3; g.beginPath(); // its brow
    if (warn || charge) { g.moveTo(exx - 10, eyy - 14); g.lineTo(exx + 9, eyy - 8); } else { g.moveTo(exx - 9, eyy - 11); g.lineTo(exx + 9, eyy - 12); }
    g.stroke();
  }
  // its hearts: little pearls over its head, one for each bop left
  g.restore();
  if (!e.dead) for (let i = 0; i < SEA_MONSTER.hp; i++) {
    const px = Math.round(ex + W / 2 + (i - 1) * 10), py = Math.round(ey - 30);
    g.beginPath(); g.arc(px, py, 3.5, 0, Math.PI * 2); outlined(g, i < e.hp ? "#f4f0ff" : "rgba(80,90,120,.5)", 1.5);
    if (i < e.hp) { g.fillStyle = "#ffffff"; g.fillRect(px - 2, py - 2, 2, 2); }
  }
  if (stun) for (let i = 0; i < 3; i++) star(ex + W / 2 + Math.cos(t / 6 + i * 2.1) * 26, ey - 6 + Math.sin(t / 6 + i * 2.1) * 5, 4, "#ffd23f");
}

const VOLCANO_DECO = typeof VOLCANO_THEMES !== "undefined" ? VOLCANO_THEMES : ["jungle", "volcano", "crystal", "temple"];

// ---------- the Volcano Isles ----------
// Four themes: "jungle" (outdoors, the jungle at the foot of the volcano), "volcano" (outdoors, black rock, ash and
// rivers of lava under a red sky), "crystal" (indoors, caves of glowing crystals with geysers) and "temple" (indoors,
// the old fire temple of carved red stone, with torches and fire bowls). Lava (L) flows and glows in all of them.
const LAVA_COL = { deep: "#a82a10", mid: "#e0521a", hot: "#ff9a2a", glow: "#ffd84a", crust: "#5a1a10" };

// a cell of lava, drawn once in the room cache: molten red, darker crust here and there; the moving glow and the
// rippling surface come every frame (drawLava)
function lavaTile(x, px, py, cx, cy, top, fall) {
  if (fall) { // a lavafall in the map: a stream pouring down between the rock
    x.fillStyle = LAVA_COL.deep; x.fillRect(px + 5, py, TS - 10, TS);
    x.fillStyle = LAVA_COL.mid; x.fillRect(px + 8, py, TS - 16, TS);
    return;
  }
  x.fillStyle = top ? LAVA_COL.mid : LAVA_COL.deep; x.fillRect(px, py + (top ? 8 : 0), TS, TS - (top ? 8 : 0));
  x.fillStyle = top ? "#c43c14" : "#8a200c";
  for (let i = 0; i < 3; i++) { x.beginPath(); x.ellipse(px + hash(cx, cy, i) * TS, py + 12 + hash(cx, cy, i + 3) * 18, 5 + hash(cy, cx, i) * 5, 2 + hash(cx, i, cy) * 2, 0, 0, Math.PI * 2); x.fill(); }
  x.fillStyle = LAVA_COL.hot; x.fillRect(px + Math.floor(hash(cx, cy, 7) * 24), py + 14 + Math.floor(hash(cx, cy, 8) * 14), 6, 1);
}
// a lava cell that pours down: lava above it and no lava beside it
const lavaFallCell = (at, cx, cy) => at(cx, cy) === "L" && at(cx, cy - 1) === "L" && at(cx - 1, cy) !== "L" && at(cx + 1, cy) !== "L";

// the lava every frame: the surface ripples and glows, bright streaks drift with the flow (room.flow, -1 or 1; a
// lavafall in the map runs down), crusts drift on top, sparks jump up now and then
function drawLava(room, t, cx, cy, vw, vh) {
  if (!room.lava || !room.lava.length) return;
  const dir = room.flow || 1;
  for (const [lx, ly, top, fall] of room.lava) {
    const px = lx * TS, py = ly * TS;
    if (px + TS < cx - 20 || px > cx + vw + 20 || py + TS < cy - 30 || py > cy + vh + 20) continue;
    if (fall) {
      for (let i = 0; i < 3; i++) {
        const sy = py + ((t * 1.6 + i * 11 + hash(lx, ly, i) * 32) % TS);
        g.fillStyle = i % 2 ? LAVA_COL.hot : LAVA_COL.glow; g.fillRect(px + 10 + i * 4, Math.round(sy), 2, 6);
      }
      continue;
    }
    // bright streaks in the flow
    for (let i = 0; i < 2; i++) {
      const sx = ((hash(lx, ly, i + 20) * TS + t * 0.45 * dir) % TS + TS) % TS;
      g.fillStyle = i ? LAVA_COL.hot : "#ff7a26";
      g.fillRect(px + Math.round(sx) - 4, py + (top ? 14 : 4) + i * 9 + Math.round(hash(lx, ly, i + 30) * 6), 9, 2);
    }
    if (!top) continue;
    // the rippling, glowing surface
    for (let i = 0; i < TS; i += 4) {
      const h = Math.round(Math.sin((px + i) / 10 + t / 18 * dir) * 1.5 + Math.sin((px + i) / 5 - t / 11) * 0.8);
      g.fillStyle = LAVA_COL.hot; g.fillRect(px + i, py + 6 + h, 4, 4 - h);
      g.fillStyle = (px + i + Math.floor(t / 5) * 4 * dir) % 28 < 10 ? LAVA_COL.glow : "#ffb83a"; g.fillRect(px + i, py + 6 + h, 4, 1);
    }
    // a crust drifting along
    const kx = ((hash(lx, ly, 41) * 64 + t * 0.3 * dir) % 64 + 64) % 64 - 16;
    if (kx > -8 && kx < TS) { g.fillStyle = LAVA_COL.crust; g.fillRect(px + Math.round(kx), py + 8, 10, 2); g.fillStyle = "#7a2a14"; g.fillRect(px + Math.round(kx) + 2, py + 7, 6, 1); }
    // a bubble that swells and pops, and sparks that jump up
    const bp = (t + hash(lx, ly, 43) * 240) % 240;
    if (bp < 30) { g.fillStyle = LAVA_COL.glow; g.beginPath(); g.arc(px + 8 + hash(lx, ly, 44) * 16, py + 8, 1 + bp / 10, Math.PI, 0); g.fill(); }
    else if (bp < 60) for (let i = 0; i < 3; i++) {
      const k = (bp - 30) / 30, sx = px + 8 + hash(lx, ly, 44) * 16 + (i - 1) * 6 * k, sy = py + 6 - Math.sin(k * Math.PI) * (10 + i * 4);
      g.fillStyle = i % 2 ? LAVA_COL.glow : LAVA_COL.hot; g.fillRect(Math.round(sx), Math.round(sy), 2, 2);
    }
  }
  // the warm glow above the surface
  g.globalCompositeOperation = "lighter";
  for (const [lx, ly, top] of room.lava) {
    if (!top || lx % 2) continue;
    const px = lx * TS, py = ly * TS;
    if (px + TS < cx - 40 || px > cx + vw + 40 || py < cy - 60 || py > cy + vh + 40) continue;
    const gr = g.createLinearGradient(0, py + 8, 0, py - 40);
    gr.addColorStop(0, `rgba(255,120,40,${0.22 + Math.sin(t / 30 + lx) * 0.04})`); gr.addColorStop(1, "rgba(255,80,20,0)");
    g.fillStyle = gr; g.fillRect(px - 16, py - 40, TS * 2, 48);
  }
  g.globalCompositeOperation = "source-over";
}

// a slab of cool black rock drifting on the lava (a raft over lava), with glowing cracks
function lavaSlab(m, mx, my, t) {
  quad(g, mx, my, mx + m.w, my, mx + m.w + DX, my - DY, mx + DX, my - DY);
  g.fillStyle = "#4a4048"; g.fill();
  g.fillStyle = "#6a5e66"; g.fillRect(mx + DX, my - DY, m.w, 2);
  g.fillStyle = OL; g.fillRect(mx + DX, my - DY - 1, m.w, 1);
  quad(g, mx + m.w, my, mx + m.w + DX, my - DY, mx + m.w + DX, my - DY + 11, mx + m.w, my + 11); g.fillStyle = "#2a2228"; g.fill();
  g.fillStyle = OL; g.fillRect(mx, my - 1, m.w, 13);
  g.fillStyle = "#3a3038"; g.fillRect(mx + 1, my, m.w - 2, 11);
  g.fillStyle = "#56484e"; g.fillRect(mx + 1, my, m.w - 2, 2);
  const glow = 0.6 + Math.sin(t / 12 + mx / 40) * 0.3;
  g.fillStyle = `rgba(255,140,40,${glow})`;
  for (let i = 0; i < m.w / 16; i++) { const cx0 = mx + 6 + i * 16 + (i % 2) * 3; g.fillRect(cx0, my + 4, 1, 4); g.fillRect(cx0, my + 7, 4, 1); }
  g.fillStyle = "rgba(255,180,60,.7)"; g.fillRect(mx + 2, my + 11, m.w - 4, 1); // where it touches the lava
}

// a geyser: a little mound of mineral crust round a vent; it bubbles, puffs and then blows a column of steam
function drawGeyser(gy, t) {
  const vx = (gy.x + 0.5) * TS, vy = (gy.y + 1) * TS, ph = typeof geyserPhase === "function" ? geyserPhase(gy) : "rest";
  const crystalCave = R.theme === "crystal";
  const rim = crystalCave ? ["#9ab8d8", "#d8ecff"] : ["#c8b088", "#f0e0b8"];
  g.fillStyle = OL; g.beginPath(); g.ellipse(vx, vy, 15, 6, 0, Math.PI, 0); g.fill();
  g.fillStyle = rim[0]; g.beginPath(); g.ellipse(vx, vy, 13, 5, 0, Math.PI, 0); g.fill();
  g.fillStyle = rim[1]; g.fillRect(vx - 9, vy - 5, 6, 1); g.fillRect(vx + 3, vy - 4, 5, 1);
  g.fillStyle = "#2a2a3a"; g.beginPath(); g.ellipse(vx, vy - 3, 5, 2, 0, 0, Math.PI * 2); g.fill();
  if (ph === "rest" && (t + gy.x * 7) % 50 < 18) { g.fillStyle = "rgba(240,248,255,.8)"; g.beginPath(); g.arc(vx + Math.sin(t / 5) * 2, vy - 5 - ((t + gy.x * 7) % 50) / 3, 1.5, 0, Math.PI * 2); g.fill(); }
  if (ph === "warn") { // it rumbles: puffs of steam and a wobbling dome of water in the vent
    const w = Math.sin(t / 2) * 1.5;
    g.fillStyle = "rgba(200,230,255,.85)"; g.beginPath(); g.ellipse(vx, vy - 4, 5 + w, 3 + Math.abs(w), 0, Math.PI, 0); g.fill();
  }
  if (gy.h <= 0) return;
  // the column: wide steam round a core of white water, swaying a little, spray at the top
  const top = vy - gy.h;
  g.globalAlpha = 0.55;
  for (let y = vy - 4; y > top; y -= 6) {
    const k = (vy - y) / Math.max(1, gy.h), w = 8 + k * 8 + Math.sin(y / 9 + t / 3) * 2;
    g.fillStyle = "#e4f2ff"; g.fillRect(Math.round(vx - w), Math.round(y - 6), Math.round(w * 2), 7);
  }
  g.globalAlpha = 0.9;
  for (let y = vy - 4; y > top; y -= 5) {
    const w = 4 + Math.sin(y / 7 - t / 2) * 1.5;
    g.fillStyle = (Math.floor((y + t * 3) / 5) % 3) ? "#ffffff" : "#bfe2ff"; g.fillRect(Math.round(vx - w), Math.round(y - 5), Math.round(w * 2), 6);
  }
  g.globalAlpha = 1;
  for (let i = 0; i < 8; i++) { // spray
    const a = (i / 8) * Math.PI + Math.sin(t / 6 + i) * 0.3, r = 8 + ((t * 2 + i * 7) % 14);
    g.fillStyle = i % 2 ? "#ffffff" : "#cfe8ff"; g.fillRect(Math.round(vx + Math.cos(a) * r * 1.3), Math.round(top + 4 - Math.sin(a) * r * 0.6), 2, 2);
  }
}

// a lava spout in the rock: a glowing lip; it drips, then pours a stream down to the ground, where it splashes
function drawLavafall(f, t) {
  const mx = (f.x + 0.5) * TS, y0 = f.y * TS, ph = typeof lavafallPhase === "function" ? lavafallPhase(f) : "off";
  g.fillStyle = OL; g.beginPath(); g.ellipse(mx, y0 + 2, 11, 6, 0, 0, Math.PI); g.fill();
  g.fillStyle = "#3a2a2a"; g.beginPath(); g.ellipse(mx, y0 + 1, 9, 4, 0, 0, Math.PI); g.fill();
  g.fillStyle = ph === "off" ? "#7a2a14" : LAVA_COL.hot; g.beginPath(); g.ellipse(mx, y0 + 2, 5, 2, 0, 0, Math.PI * 2); g.fill();
  if (ph === "warn") { // drops of lava, ever faster
    const k = (f.t % LAVAFALL.cycle - LAVAFALL.off) / LAVAFALL.warn, dy = (t * (2 + k * 4)) % ((f.bottom - f.y + 1) * TS);
    g.fillStyle = LAVA_COL.glow; g.fillRect(Math.round(mx) - 1, Math.round(y0 + 4 + dy), 3, 4);
    g.fillStyle = LAVA_COL.hot; g.beginPath(); g.arc(mx, y0 + 5, 2 + k * 2, 0, Math.PI * 2); g.fill();
  }
  if (!f.len) return;
  const len = f.len;
  g.fillStyle = OL; g.fillRect(Math.round(mx) - 8, y0 + 2, 16, len - 2);
  g.fillStyle = LAVA_COL.deep; g.fillRect(Math.round(mx) - 7, y0 + 2, 14, len - 2);
  g.fillStyle = LAVA_COL.mid; g.fillRect(Math.round(mx) - 5, y0 + 2, 10, len - 2);
  g.fillStyle = LAVA_COL.hot; g.fillRect(Math.round(mx) - 2, y0 + 2, 4, len - 2);
  for (let y = (t * 3) % 12; y < len - 6; y += 12) { g.fillStyle = LAVA_COL.glow; g.fillRect(Math.round(mx) - 3, y0 + 2 + y, 2, 5); g.fillRect(Math.round(mx) + 2, y0 + 8 + y, 1, 4); }
  if (len >= (f.bottom - f.y + 1) * TS) { // a splash at the bottom
    const by = (f.bottom + 1) * TS;
    g.fillStyle = LAVA_COL.mid; g.beginPath(); g.ellipse(mx, by - 2, 12 + Math.sin(t / 3) * 2, 4, 0, Math.PI, 0); g.fill();
    g.fillStyle = LAVA_COL.glow; g.fillRect(Math.round(mx) - 6, by - 5, 12, 1);
  }
  g.globalCompositeOperation = "lighter";
  const gr = g.createRadialGradient(mx, y0 + len / 2, 4, mx, y0 + len / 2, Math.max(30, len / 2 + 20));
  gr.addColorStop(0, "rgba(255,130,40,.25)"); gr.addColorStop(1, "rgba(255,90,20,0)");
  g.fillStyle = gr; g.fillRect(mx - 50, y0 - 20, 100, len + 40);
  g.globalCompositeOperation = "source-over";
}

// the ground of the volcano: a crust of grey ash with glowing cracks here and there
function ashCap(x, th, px, py, cx, cy, left, right) {
  const [d, m, l] = th.capC;
  x.fillStyle = OL; x.fillRect(px, py - 1, TS, 2);
  x.fillStyle = d;
  x.beginPath(); x.moveTo(px, py);
  for (let i = 0; i <= 4; i++) x.lineTo(px + i * 8, py + 6 + Math.floor(hash(cx * 5 + i, cy, 6) * 4));
  x.lineTo(px + TS, py); x.closePath(); x.fill();
  x.fillStyle = m; x.fillRect(px, py + 1, TS, 4);
  x.fillStyle = l; x.fillRect(px, py + 1, TS, 1);
  if (hash(cx, cy, 61) < 0.35) { x.fillStyle = "#ff8a2a"; const gx = px + 4 + Math.floor(hash(cx, cy, 62) * 22); x.fillRect(gx, py + 3, 5, 1); x.fillRect(gx + 4, py + 4, 1, 2); }
  if (left) { x.fillStyle = OL; x.fillRect(px, py - 1, 2, 8); }
  if (right) { x.fillStyle = OL; x.fillRect(px + TS - 2, py - 1, 2, 8); }
}
// sharp black shards of volcanic glass
function obsidianSpikes(x, px, py, cx) {
  for (let i = 0; i < 4; i++) {
    const sx = px + i * 8, h = 12 + ((i * 7 + cx) % 3) * 5, lean = ((i + cx) % 3 - 1) * 2;
    x.fillStyle = OL; x.beginPath(); x.moveTo(sx - 1, py + TS); x.lineTo(sx + 4 + lean, py + TS - h - 2); x.lineTo(sx + 9, py + TS); x.fill();
    x.fillStyle = "#2a2038"; x.beginPath(); x.moveTo(sx + 1, py + TS); x.lineTo(sx + 4 + lean, py + TS - h); x.lineTo(sx + 7, py + TS); x.fill();
    x.fillStyle = "#8a7ab8"; x.fillRect(sx + 3 + Math.round(lean / 2), py + TS - h + 4, 1, h - 7);
  }
  x.fillStyle = OL; x.beginPath(); x.ellipse(px + 16, py + TS, 17, 5, 0, Math.PI, 0); x.fill();
  x.fillStyle = "#3a3038"; x.beginPath(); x.ellipse(px + 16, py + TS, 15, 4, 0, Math.PI, 0); x.fill();
  x.fillStyle = "#ff8a2a"; x.fillRect(px + 8 + (cx % 3) * 5, py + TS - 2, 3, 1);
}

// back walls inside: the crystal caves (dark violet rock with veins of crystal) and the fire temple (big carved blocks
// of red stone, with a band of glyphs now and then)
function volcanoWall(x, kind, px, py, cx, cy) {
  if (kind === "crystal") {
    x.fillStyle = "#1c1636"; x.fillRect(px, py, TS, TS);
    x.fillStyle = "#241c46";
    x.beginPath(); x.moveTo(px + hash(cx, cy, 1) * 16, py); x.lineTo(px + TS, py + hash(cx, cy, 2) * 20); x.lineTo(px + 10 + hash(cx, cy, 3) * 16, py + TS); x.lineTo(px, py + 12 + hash(cx, cy, 4) * 16); x.closePath(); x.fill();
    if (hash(cx, cy, 5) < 0.18) { // a little crystal in the wall
      const sx = px + 6 + hash(cx, cy, 6) * 20, sy = py + 6 + hash(cx, cy, 7) * 20, c = ["#5ac8ff", "#d06aff", "#6affc8"][Math.floor(hash(cx, cy, 8) * 3)];
      x.fillStyle = c; x.beginPath(); x.moveTo(sx, sy - 4); x.lineTo(sx + 2, sy); x.lineTo(sx, sy + 4); x.lineTo(sx - 2, sy); x.closePath(); x.fill();
      x.fillStyle = "rgba(255,255,255,.7)"; x.fillRect(sx, sy - 2, 1, 2);
    }
    return;
  }
  // temple: blocks of 2 by 1 tiles, carved; a frieze of glyphs every 6 rows
  x.fillStyle = "#4a2420"; x.fillRect(px, py, TS, TS);
  x.fillStyle = "#5a2e26"; x.fillRect(px + 1, py + 1, TS - 2, TS - 2);
  x.fillStyle = "#3a1a18"; if ((cx + (cy % 2)) % 2 === 0) x.fillRect(px, py, 1, TS); x.fillRect(px, py, TS, 1);
  x.fillStyle = "#6a3a2e"; x.fillRect(px + 1, py + 1, TS - 2, 1);
  if (cy % 6 === 3) { // the frieze: little suns, waves and spirals
    x.fillStyle = "#3a1a18"; x.fillRect(px, py + 6, TS, 20);
    x.fillStyle = "#c8783a";
    const k = cx % 3;
    if (k === 0) { x.beginPath(); x.arc(px + 16, py + 16, 5, 0, Math.PI * 2); x.fill(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; x.fillRect(px + 15 + Math.cos(a) * 8, py + 15 + Math.sin(a) * 8, 2, 2); } }
    else if (k === 1) { for (let i = 0; i < 4; i++) x.fillRect(px + 2 + i * 8, py + 14 + (i % 2 ? 3 : -3), 6, 2); }
    else { x.strokeStyle = "#c8783a"; x.lineWidth = 2; x.beginPath(); x.arc(px + 16, py + 16, 6, 0, Math.PI * 1.6); x.stroke(); x.beginPath(); x.arc(px + 16, py + 16, 2, 0, Math.PI * 2); x.stroke(); }
    x.fillStyle = "#e8a050"; x.fillRect(px, py + 6, TS, 1); x.fillRect(px, py + 25, TS, 1);
  } else if (hash(cx, cy, 9) < 0.06) { x.fillStyle = "#3a1a18"; x.fillRect(px + 6, py + 8 + Math.floor(hash(cx, cy, 3) * 12), 12, 1); }
}

// things on the back walls inside: glowing crystal clusters in the caves; torches, carved stone faces and banners in the temple
function volcanoWallDecor(x, room, th, at, hard, busy) {
  const air = (cx, cy) => at(cx, cy) === " " && !busy.has(`${cx},${cy}`);
  const used = new Set();
  const free = (cx, cy, w, h) => { for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) if (!air(cx + i, cy + j) || used.has(`${cx + i},${cy + j}`)) return false; return true; };
  const take = (cx, cy, w, h) => { for (let i = -1; i <= w; i++) for (let j = -1; j <= h; j++) used.add(`${cx + i},${cy + j}`); };
  for (let cy = 1; cy < room.h - 1; cy++) for (let cx = 1; cx < room.w - 1; cx++) {
    const h = hash(cx, cy, 177);
    if (th.back === "crystal") {
      if (h < 0.025 && free(cx, cy, 2, 2)) { // a cluster of big crystals growing out of the wall, glowing
        const c = ["#5ac8ff", "#d06aff", "#6affc8"][Math.floor(hash(cx, cy, 3) * 3)];
        wallCrystals(x, cx * TS + 32, cy * TS + 32, c, hash(cx, cy, 4));
        room.anim.push({ k: "glow", x: cx * TS + 32, y: cy * TS + 30, c }); take(cx, cy, 2, 2);
      }
    } else if (th.back === "temple") {
      if (h < 0.03 && hard(cx, cy + 3) && free(cx, cy, 1, 3) && !used.has(`${cx - 3},${cy}`)) { // a torch
        torchBracket(x, cx * TS + 16, cy * TS + 14); room.anim.push({ k: "torch", x: cx * TS + 16, y: cy * TS + 6 }); take(cx - 1, cy, 3, 3);
      } else if (h > 0.97 && free(cx, cy, 2, 2)) { // a carved stone face
        stoneFace(x, cx * TS + 32, cy * TS + 32); take(cx, cy, 2, 2);
      } else if (h > 0.93 && h < 0.95 && hard(cx, cy - 1) && free(cx, cy, 1, 3)) { // a red banner with a golden sun
        x.fillStyle = OL; x.fillRect(cx * TS + 5, cy * TS, 22, 70);
        x.fillStyle = "#a82a1e"; x.fillRect(cx * TS + 7, cy * TS, 18, 64);
        x.beginPath(); x.moveTo(cx * TS + 7, cy * TS + 64); x.lineTo(cx * TS + 16, cy * TS + 70); x.lineTo(cx * TS + 25, cy * TS + 64); x.fill();
        x.fillStyle = "#ffc84a"; x.beginPath(); x.arc(cx * TS + 16, cy * TS + 26, 5, 0, Math.PI * 2); x.fill();
        for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; x.fillRect(cx * TS + 15 + Math.cos(a) * 8, cy * TS + 25 + Math.sin(a) * 8, 2, 2); }
        take(cx, cy, 1, 3);
      }
    }
  }
}
function wallCrystals(x, mx, my, c, k) {
  for (const [dx, dy, len, ang] of [[-10, 8, 18, -0.6], [0, 6, 26, -0.1], [10, 8, 20, 0.5], [-4, 12, 12, -1.1]]) {
    x.save(); x.translate(mx + dx, my + dy); x.rotate(ang + (k - 0.5) * 0.3);
    x.beginPath(); x.moveTo(-4, 0); x.lineTo(-4, -len + 5); x.lineTo(0, -len); x.lineTo(4, -len + 5); x.lineTo(4, 0); x.closePath();
    outlined(x, c); x.fillStyle = "rgba(255,255,255,.55)"; x.fillRect(-1, -len + 4, 1, len - 6);
    x.restore();
  }
}
function stoneFace(x, mx, my) {
  rr(x, mx - 20, my - 22, 40, 40, 6); outlined(x, "#8a4a34");
  x.fillStyle = "#6a3424"; x.fillRect(mx - 14, my - 10, 10, 5); x.fillRect(mx + 4, my - 10, 10, 5); // brows
  x.fillStyle = OL; x.fillRect(mx - 12, my - 4, 7, 4); x.fillRect(mx + 5, my - 4, 7, 4); // eyes
  x.fillStyle = "#ffb84a"; x.fillRect(mx - 10, my - 3, 3, 2); x.fillRect(mx + 7, my - 3, 3, 2);
  x.fillStyle = "#6a3424"; x.fillRect(mx - 3, my - 2, 6, 10); // nose
  x.fillStyle = OL; rr(x, mx - 10, my + 10, 20, 5, 2); x.fill(); // mouth
  x.fillStyle = "#c87a4a"; x.fillRect(mx - 18, my - 20, 36, 2);
}

// decorations standing on the ground in the volcano themes
function volcanoTopDecor(x, room, th, cx, cy, at, h, px, py) {
  if (th.deco === "jungle") {
    if (h < 0.1) bigLeaf(x, px, py, h);
    else if (h < 0.17) fern(x, px, py, h);
    else if (h < 0.22) { jungleFlower(x, px - 6, py, "#ff4a7a"); jungleFlower(x, px + 6, py, "#ffb43a"); }
    else if (h < 0.25 && at(cx, cy - 1) === " " && at(cx, cy - 2) === " " && at(cx, cy - 3) === " ") palm(x, px, py, hash(cx, cy, 5));
    else if (h < 0.3) rock(x, px, py);
  } else if (th.deco === "volcano") {
    if (h < 0.08) basaltRocks(x, px, py, h);
    else if (h < 0.14) { // a little vent that smokes (the smoke is drawn every frame)
      x.fillStyle = OL; x.beginPath(); x.ellipse(px, py, 8, 4, 0, Math.PI, 0); x.fill();
      x.fillStyle = "#4a4048"; x.beginPath(); x.ellipse(px, py, 6, 3, 0, Math.PI, 0); x.fill();
      x.fillStyle = "#ff8a2a"; x.fillRect(px - 2, py - 2, 4, 1);
      room.anim.push({ k: "smoke", x: px, y: py - 3 });
    } else if (h < 0.18) deadTree(x, px, py, h);
    else if (h < 0.22) { x.fillStyle = "#6a5a50"; x.fillRect(px - 8, py - 2, 5, 2); x.fillRect(px + 3, py - 3, 6, 3); }
  } else if (th.deco === "crystal") {
    if (h < 0.12) { crystal(x, px, py); room.anim.push({ k: "glint", x: px, y: py - 12 }); }
    else if (h < 0.2) { mushroom(x, px - 2, py, "#8a5aff", "#e0c8ff"); room.anim.push({ k: "glow", x: px - 2, y: py - 8, c: "#b08aff" }); }
    else if (h < 0.26) { x.fillStyle = "#4a3a6a"; x.fillRect(px - 7, py - 3, 5, 3); x.fillRect(px + 2, py - 2, 4, 2); }
  } else if (th.deco === "temple") {
    if (h < 0.06 && at(cx, cy - 1) === " " && at(cx, cy - 2) === " ") { fireBowl(x, px, py); room.anim.push({ k: "torch", x: px, y: py - 20 }); }
    else if (h < 0.1) { x.fillStyle = OL; rr(x, px - 7, py - 8, 14, 8, 2); x.fill(); x.fillStyle = "#c8783a"; x.fillRect(px - 5, py - 7, 10, 5); x.fillStyle = "#ffd84a"; x.fillRect(px - 2, py - 6, 4, 3); } // a little golden idol box
    else if (h < 0.16) { x.fillStyle = "#6a3a2e"; x.fillRect(px - 8, py - 3, 6, 3); x.fillRect(px + 3, py - 2, 5, 2); }
  }
}
function volcanoHang(x, th, cx, cy, h, px, py) {
  if (th.deco === "jungle" && h < 0.45) { // long vines with leaves
    const len = 14 + hash(cx, cy, 1) * 30, vx = px + 6 + hash(cx, cy, 2) * 20;
    x.strokeStyle = OL; x.lineWidth = 4; x.beginPath(); x.moveTo(vx, py - 2); x.quadraticCurveTo(vx + 5, py + len / 2, vx, py + len); x.stroke();
    x.strokeStyle = "#3a9a34"; x.lineWidth = 2; x.stroke();
    x.fillStyle = "#6ad04a"; for (let i = 1; i < 4; i++) x.fillRect(vx + (i % 2 ? -4 : 1), py + len * i / 4, 4, 2);
    if (h < 0.08) { x.fillStyle = "#ff4a7a"; x.fillRect(vx - 2, py + len - 1, 4, 3); }
  } else if ((th.deco === "volcano" || th.deco === "temple") && h < 0.2) { // drips of cooled rock, one still glowing
    const sx = px + 6 + hash(cx, cy, 3) * 18, len = 5 + hash(cx, cy, 4) * 9;
    x.fillStyle = OL; x.beginPath(); x.moveTo(sx - 4, py - 2); x.lineTo(sx, py + len + 2); x.lineTo(sx + 4, py - 2); x.fill();
    x.fillStyle = th.deco === "temple" ? "#7a4234" : "#4a4048"; x.beginPath(); x.moveTo(sx - 2, py - 2); x.lineTo(sx, py + len); x.lineTo(sx + 2, py - 2); x.fill();
    if (h < 0.06) { x.fillStyle = "#ff8a2a"; x.fillRect(sx - 1, py + len - 2, 2, 2); }
  } else if (th.deco === "crystal" && h < 0.3) { // crystals hanging from the roof
    const sx = px + 6 + hash(cx, cy, 3) * 18, len = 6 + hash(cx, cy, 4) * 12, c = ["#5ac8ff", "#d06aff", "#6affc8"][Math.floor(hash(cx, cy, 8) * 3)];
    x.beginPath(); x.moveTo(sx - 4, py - 2); x.lineTo(sx - 4, py + len - 4); x.lineTo(sx, py + len); x.lineTo(sx + 4, py + len - 4); x.lineTo(sx + 4, py - 2); x.closePath();
    outlined(x, c); x.fillStyle = "rgba(255,255,255,.6)"; x.fillRect(sx - 1, py, 1, len - 4);
  }
}
function bigLeaf(x, mx, gy, k) {
  for (const [ang, len] of [[-2.2, 22], [-1.6, 26], [-0.9, 20]]) {
    const a = ang + (k - 0.05) * 2, ex = mx + Math.cos(a) * len, ey = gy + Math.sin(a) * len;
    x.beginPath(); x.moveTo(mx, gy); x.quadraticCurveTo((mx + ex) / 2 + Math.sin(a) * 7, (gy + ey) / 2 - Math.cos(a) * 7, ex, ey); x.quadraticCurveTo((mx + ex) / 2 - Math.sin(a) * 5, (gy + ey) / 2 + Math.cos(a) * 5, mx, gy);
    outlined(x, "#2f9a3a");
    x.strokeStyle = "#7ad85a"; x.lineWidth = 1; x.beginPath(); x.moveTo(mx, gy); x.lineTo(ex, ey); x.stroke();
  }
}
function fern(x, mx, gy, k) {
  for (let i = -2; i <= 2; i++) {
    const ex = mx + i * 7, ey = gy - 12 - (2 - Math.abs(i)) * 4;
    x.strokeStyle = OL; x.lineWidth = 4; x.beginPath(); x.moveTo(mx, gy); x.quadraticCurveTo(mx + i * 3, ey, ex, ey + 3); x.stroke();
    x.strokeStyle = i % 2 ? "#4ab83a" : "#3a9a34"; x.lineWidth = 2; x.stroke();
  }
}
function jungleFlower(x, mx, gy, c) {
  x.fillStyle = "#2f8a34"; x.fillRect(mx - 1, gy - 8, 2, 8);
  x.fillStyle = OL; x.beginPath(); x.arc(mx, gy - 10, 5, 0, Math.PI * 2); x.fill();
  x.fillStyle = c; for (let i = 0; i < 5; i++) { const a = i * Math.PI * 0.4; x.beginPath(); x.arc(mx + Math.cos(a) * 2.5, gy - 10 + Math.sin(a) * 2.5, 2.2, 0, Math.PI * 2); x.fill(); }
  x.fillStyle = "#ffe06a"; x.fillRect(mx - 1, gy - 11, 2, 2);
}
function basaltRocks(x, mx, gy, k) {
  for (const [dx, w, hh] of [[-7, 6, 12], [0, 7, 18], [7, 6, 9]]) {
    x.beginPath(); x.moveTo(mx + dx - w / 2, gy); x.lineTo(mx + dx - w / 2, gy - hh + 2); x.lineTo(mx + dx, gy - hh); x.lineTo(mx + dx + w / 2, gy - hh + 2); x.lineTo(mx + dx + w / 2, gy); x.closePath();
    outlined(x, "#3a3238");
    x.fillStyle = "#5a5058"; x.fillRect(mx + dx - w / 2 + 1, gy - hh + 2, 2, hh - 3);
  }
}
function deadTree(x, mx, gy, k) {
  x.strokeStyle = OL; x.lineWidth = 5; x.beginPath(); x.moveTo(mx, gy); x.lineTo(mx + 1, gy - 26); x.moveTo(mx + 1, gy - 18); x.lineTo(mx + 9, gy - 28); x.moveTo(mx, gy - 12); x.lineTo(mx - 8, gy - 20); x.stroke();
  x.strokeStyle = "#3a2a26"; x.lineWidth = 3; x.stroke();
}
function fireBowl(x, mx, gy) {
  x.fillStyle = OL; x.fillRect(mx - 3, gy - 12, 6, 12); x.fillRect(mx - 7, gy - 3, 14, 3);
  x.fillStyle = "#8a5a2a"; x.fillRect(mx - 2, gy - 11, 4, 10);
  x.beginPath(); x.moveTo(mx - 11, gy - 20); x.lineTo(mx + 11, gy - 20); x.lineTo(mx + 6, gy - 11); x.lineTo(mx - 6, gy - 11); x.closePath(); outlined(x, "#c8883a");
  x.fillStyle = "#ffd84a"; x.fillRect(mx - 9, gy - 20, 18, 2);
}

// the sky over the jungle and over the volcano
function drawVolcanoSky(room, th, cx, cy, t, vw, vh) {
  const jungle = th.sky === "jungle";
  const gr = g.createLinearGradient(0, 0, 0, vh);
  if (jungle) { gr.addColorStop(0, "#3a9ad8"); gr.addColorStop(0.55, "#8fd8d0"); gr.addColorStop(1, "#ffe2a8"); }
  else { gr.addColorStop(0, "#1e0c1c"); gr.addColorStop(0.5, "#5a1c1e"); gr.addColorStop(0.85, "#b8401e"); gr.addColorStop(1, "#f07a2a"); }
  g.fillStyle = gr; g.fillRect(0, 0, vw, vh);
  if (jungle) {
    const sx = vw * 0.8, sy = 48;
    g.fillStyle = "rgba(255,240,190,.3)"; g.beginPath(); g.arc(sx, sy, 36, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#fff0b0"; g.beginPath(); g.arc(sx, sy, 20, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 0.8;
    for (const c of CLOUDS) { const x = ((c.x - cx * 0.08 + t * 0.04 * c.s) % (vw + 160) + vw + 160) % (vw + 160) - 80; cloud(Math.round(x), Math.round(c.y), c.s, "#fffaf0", "#e8d8c8"); }
    g.globalAlpha = 1;
  } else { // ash clouds drifting low and a red glow
    g.globalAlpha = 0.55;
    for (const c of CLOUDS) { const x = ((c.x - cx * 0.08 + t * 0.03 * c.s) % (vw + 160) + vw + 160) % (vw + 160) - 80; cloud(Math.round(x), Math.round(c.y * 0.8), c.s * 1.3, "#5a3a3e", "#3a2228"); }
    g.globalAlpha = 1;
  }
  const maxY = Math.max(0, room.h * TS - vh);
  [[0, 0.1], [1, 0.25], [2, 0.45]].forEach(([which, f]) => {
    const img = bgLayer(th.sky, which, room.scene);
    const ox = -(((cx * f) % img.width) + img.width) % img.width;
    const oy = Math.round(vh - img.height + Math.min(120, (maxY - cy) * f * 0.6));
    for (let x = ox; x < vw; x += img.width) g.drawImage(img, Math.round(x), oy);
    if (which === 0) { // the volcano smokes (and, over the lava fields, glows and spits)
      const peak = (x0) => [Math.round(x0 + 384), oy + 92];
      for (let x = ox; x < vw + img.width; x += img.width) {
        const [px, py] = peak(x);
        if (px < -120 || px > vw + 120) continue;
        for (let i = 0; i < 7; i++) {
          const k = ((t * 0.25 + i * 30) % 210) / 210;
          g.globalAlpha = (1 - k) * (jungle ? 0.5 : 0.65);
          g.fillStyle = jungle ? "#e8e4e0" : "#4a3438";
          g.beginPath(); g.arc(px + k * 70 + Math.sin(k * 6 + i) * 6, py - 6 - k * 110, 8 + k * 26, 0, Math.PI * 2); g.fill();
        }
        g.globalAlpha = 1;
        if (!jungle) {
          g.globalCompositeOperation = "lighter";
          const gl = g.createRadialGradient(px, py, 2, px, py, 40);
          gl.addColorStop(0, "rgba(255,150,50,.6)"); gl.addColorStop(1, "rgba(255,80,20,0)");
          g.fillStyle = gl; g.fillRect(px - 40, py - 40, 80, 80);
          g.globalCompositeOperation = "source-over";
          for (let i = 0; i < 5; i++) { // glowing rocks thrown up
            const k = ((t + i * 37) % 90) / 90, bx = px + (i - 2) * 14 * k, by = py - Math.sin(k * Math.PI) * (30 + i * 6);
            g.fillStyle = i % 2 ? "#ffd84a" : "#ff7a26"; g.fillRect(Math.round(bx), Math.round(by), 2, 2);
          }
        }
      }
    }
    if (oy + img.height < vh) { g.fillStyle = which === 2 ? img.fill : "rgba(0,0,0,0)"; g.fillRect(0, oy + img.height, vw, vh); }
  });
}
// the three layers: far off the volcano (with the sea or the lava plain at its foot), then hills, then near things
function volcanoLayer(x, sky, which, W, H, wave) {
  const jungle = sky === "jungle";
  if (which === 0) {
    if (jungle) { x.fillStyle = "#7ab8c8"; x.fillRect(0, 238, W, H - 238); } // the sea far off
    // the volcano: a broad cone with a notched crater, lava streaks down its side over the lava fields
    x.fillStyle = jungle ? "#6a7a8a" : "#2a1a22";
    x.beginPath(); x.moveTo(140, H); x.lineTo(330, 100); x.lineTo(360, 92); x.lineTo(384, 98); x.lineTo(408, 90); x.lineTo(440, 100); x.lineTo(628, H); x.closePath(); x.fill();
    x.fillStyle = jungle ? "#7e8e9c" : "#3a2430";
    x.beginPath(); x.moveTo(330, 100); x.lineTo(360, 92); x.lineTo(384, 98); x.lineTo(260, H); x.lineTo(160, H); x.closePath(); x.fill();
    if (jungle) { x.fillStyle = "#4a8a5a"; x.beginPath(); x.moveTo(140, H); x.lineTo(230, 210); x.quadraticCurveTo(384, 170, 540, 210); x.lineTo(628, H); x.fill(); } // green slopes
    else { x.strokeStyle = "#ff7a26"; x.lineWidth = 2; x.beginPath(); x.moveTo(376, 98); x.quadraticCurveTo(360, 160, 330, 240); x.moveTo(396, 96); x.quadraticCurveTo(420, 170, 470, 260); x.stroke(); }
    for (let i = 0; i < 3; i++) { // smaller far isles or peaks
      const px = 40 + i * 270 + (i === 1 ? 420 : 0), w = 60 + i * 12;
      x.fillStyle = jungle ? "#5a8a8a" : "#221418"; x.beginPath(); x.moveTo((px - w) % W, H); x.lineTo(px % W, 200 - i * 10); x.lineTo((px + w) % W, H); x.fill();
    }
    return;
  }
  if (which === 1) {
    x.fillStyle = jungle ? "#2f7a44" : "#2a1416";
    x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= W; i += 8) x.lineTo(i, 178 + wave(i, 60, 18, 23)); x.lineTo(W, H); x.fill();
    if (jungle) for (let i = 0; i < 26; i++) { // the jungle roof: round crowns of trees
      const tx = (i * 31 + 9) % W, ty = 176 + wave(tx, 60, 18, 23);
      x.fillStyle = i % 3 ? "#3a8a4a" : "#2a6a3a"; x.beginPath(); x.arc(tx, ty, 14 + i % 4 * 2, 0, Math.PI * 2); x.fill();
    } else for (let i = 0; i < 8; i++) { // glowing rivers of lava down the dark hills
      const tx = (i * 101 + 30) % W;
      x.strokeStyle = "#e0521a"; x.lineWidth = 2; x.beginPath(); x.moveTo(tx, 180 + wave(tx, 60, 18, 23)); x.quadraticCurveTo(tx + 10, 240, tx - 6, H); x.stroke();
    }
    return;
  }
  // near: palms and big leaves in the jungle; black jagged rock with a glowing lava lake on the volcano
  x.fillStyle = jungle ? "#1e5a2e" : "#1c0e12";
  x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= W; i += 6) x.lineTo(i, 236 + (jungle ? wave(i, 40, 8, 17) : Math.abs(Math.sin(i / 13)) * -14 + wave(i, 50, 6, 11))); x.lineTo(W, H); x.fill();
  if (jungle) for (let i = 0; i < 9; i++) { // palms
    const tx = (i * 89 + 40) % W, ty = 236 + wave(tx, 40, 8, 17);
    x.strokeStyle = "#3a2a1a"; x.lineWidth = 4; x.beginPath(); x.moveTo(tx, ty); x.quadraticCurveTo(tx + 8, ty - 30, tx + 4, ty - 56); x.stroke();
    x.fillStyle = "#1e6a2e";
    for (let j = 0; j < 5; j++) { const a = -Math.PI / 2 + (j - 2) * 0.6; x.beginPath(); x.ellipse(tx + 4 + Math.cos(a) * 14, ty - 56 + Math.sin(a) * 6 + 6, 16, 4, a, 0, Math.PI * 2); x.fill(); }
  } else { x.fillStyle = "#ff6a1e"; for (let i = 0; i < 6; i++) { const tx = (i * 131 + 50) % W; x.fillRect(tx, 262 + (i % 3) * 8, 24 + (i % 2) * 18, 2); } }
  return jungle ? "#1e5a2e" : "#1c0e12";
}

// drifting things in the air: embers and ash over the volcano and in the temple, sparkles in the crystal caves,
// butterflies and fireflies in the jungle
function drawVolcanoAmbient(room, th, cx, cy, t, vw, vh) {
  if (th.deco === "volcano" || th.deco === "temple") {
    for (let i = 0; i < (th.deco === "volcano" ? 30 : 14); i++) {
      const x = ((hash(i, 81) * 1300 + Math.sin(t / 40 + i) * 14 - cx * 0.9) % (vw + 40) + vw + 40) % (vw + 40) - 20;
      const y = ((hash(i, 82) * 900 - t * (0.3 + hash(i, 83) * 0.5) - cy * 0.9) % (vh + 40) + vh + 40) % (vh + 40) - 20;
      g.fillStyle = i % 3 ? "#ff8a2a" : "#ffd84a"; g.globalAlpha = 0.5 + 0.5 * Math.sin(t / 9 + i); g.fillRect(Math.round(x), Math.round(y), i % 4 ? 1 : 2, i % 4 ? 1 : 2);
    }
    g.globalAlpha = 1;
    if (th.deco === "volcano") for (let i = 0; i < 16; i++) { // grey flakes of ash, falling
      const x = ((hash(i, 84) * 1100 + Math.sin(t / 60 + i) * 20 + t * 0.2 - cx * 0.9) % (vw + 40) + vw + 40) % (vw + 40) - 20;
      const y = ((hash(i, 85) * 800 + t * (0.3 + hash(i, 86) * 0.3) - cy * 0.9) % (vh + 40) + vh + 40) % (vh + 40) - 20;
      g.fillStyle = "rgba(180,170,175,.6)"; g.fillRect(Math.round(x), Math.round(y), 2, 1);
    }
  } else if (th.deco === "crystal") {
    for (let i = 0; i < 18; i++) {
      const x = ((hash(i, 91) * 1100 + Math.sin(t / 70 + i) * 20 - cx * 0.9) % (vw + 40) + vw + 40) % (vw + 40) - 20;
      const y = ((hash(i, 92) * 800 + Math.cos(t / 90 + i) * 14 - cy * 0.9) % (vh + 40) + vh + 40) % (vh + 40) - 20;
      g.fillStyle = ["#9ae0ff", "#e0a8ff", "#a8ffe0"][i % 3]; g.globalAlpha = 0.3 + 0.7 * Math.max(0, Math.sin(t / 15 + i * 2)); g.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
    g.globalAlpha = 1;
  } else if (th.deco === "jungle") {
    for (let i = 0; i < 5; i++) { // butterflies
      const x = ((hash(i, 95) * 1400 + t * 0.4 + Math.sin(t / 30 + i) * 30 - cx * 0.9) % (vw + 60) + vw + 60) % (vw + 60) - 30;
      const y = ((hash(i, 96) * 600 + Math.sin(t / 22 + i * 3) * 18 - cy * 0.9) % (vh + 40) + vh + 40) % (vh + 40) - 20;
      const f = Math.abs(Math.sin(t / 4 + i)) * 3 + 1;
      g.fillStyle = ["#ffb43a", "#4ad8ff", "#ff6aa8"][i % 3];
      g.fillRect(Math.round(x - f), Math.round(y), Math.round(f), 3); g.fillRect(Math.round(x + 1), Math.round(y), Math.round(f), 3);
      g.fillStyle = OL; g.fillRect(Math.round(x), Math.round(y), 1, 4);
    }
  }
}
// smoke curling up from a little vent in the volcano's ground
function drawSmoke(a, t) {
  for (let i = 0; i < 4; i++) {
    const k = ((t * 0.6 + i * 25 + a.x) % 100) / 100;
    g.globalAlpha = (1 - k) * 0.45; g.fillStyle = "#8a7a80";
    g.beginPath(); g.arc(a.x + Math.sin(k * 5 + i) * 4 + k * 6, a.y - k * 40, 2 + k * 7, 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 1;
}

// the lava giant: a hulking giant of black rock, lava glowing through its cracks, a crown of obsidian shards, glowing
// eyes and two great fists. Its pose shows what it does: arms swinging as it stomps along, both fists high above its
// head (the warning, its cracks glowing white), fists in the ground and kneeling (now jump on its head), one arm
// back with a glowing rock to throw. Once beaten it turns grey and still.
function drawGiant(e, ex, ey, t) {
  const stone = e.state === "cool", k = e.kneel * GIANT.kneel, d = e.dir, mid = ex + e.w / 2, feet = ey + e.h;
  const angry = giantAnger(e), fade = stone ? Math.max(0, 1 - e.wait / 60) : 1;
  const hot = e.state === "raise" ? (Math.sin(t / 2) > 0 ? "#ffffff" : "#ffe08a") : e.flinch > 0 && t % 6 < 3 ? "#ffffff" : "#ffb030";
  const rock = stone ? "#6a6468" : "#2e262c", rockL = stone ? "#8a8488" : "#4a3e46", rockD = stone ? "#4a4448" : "#1c161a";
  const crack = (x1, y1, x2, y2, w = 2) => { if (fade <= 0) return; g.globalAlpha = fade; g.strokeStyle = hot; g.lineWidth = w; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.globalAlpha = 1; };
  const limb = (x1, y1, x2, y2, w) => {
    g.lineCap = "round"; g.strokeStyle = OL; g.lineWidth = w + 4; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    g.strokeStyle = rock; g.lineWidth = w; g.stroke();
    g.strokeStyle = rockL; g.lineWidth = w / 3; g.beginPath(); g.moveTo(x1 - w / 4, y1 - 2); g.lineTo(x2 - w / 4, y2 - 2); g.stroke();
    g.lineCap = "butt";
  };
  const fist = (fx, fy, r = 13) => {
    g.fillStyle = OL; g.beginPath(); g.arc(fx, fy, r + 2, 0, Math.PI * 2); g.fill();
    g.fillStyle = rock; g.beginPath(); g.arc(fx, fy, r, 0, Math.PI * 2); g.fill();
    g.fillStyle = rockL; g.beginPath(); g.arc(fx - 3, fy - 4, r * 0.5, 0, Math.PI * 2); g.fill();
    crack(fx - 6, fy + 2, fx + 1, fy - 3); crack(fx + 1, fy - 3, fx + 7, fy + 4);
  };
  // a glow round it
  if (!stone) {
    g.globalCompositeOperation = "lighter";
    const gl = g.createRadialGradient(mid, ey + k + 60, 10, mid, ey + k + 60, 110);
    gl.addColorStop(0, `rgba(255,110,30,${0.16 + angry * 0.06})`); gl.addColorStop(1, "rgba(255,60,10,0)");
    g.fillStyle = gl; g.fillRect(mid - 120, ey - 60, 240, e.h + 100);
    g.globalCompositeOperation = "source-over";
  }
  // legs: pillars of rock; kneeling folds them
  const hipY = feet - 44 + k * 0.6, step = e.state === "walk" && !stone ? Math.sin(e.t / 8) * 5 : 0;
  for (const s of [-1, 1]) {
    const hx = mid + s * 22, fx = mid + s * 26 + (s === d ? step : -step);
    if (k > 20) limb(hx, hipY, hx + s * 6 + d * 18, feet - 8, 20); // kneeling: the shins flat on the ground
    else limb(hx, hipY, fx, feet - 10, 22);
    g.fillStyle = OL; rr(g, (k > 20 ? hx + s * 6 + d * 18 : fx) - 16, feet - 12, 32, 12, 4); g.fill(); // a foot
    g.fillStyle = rockD; rr(g, (k > 20 ? hx + s * 6 + d * 18 : fx) - 14, feet - 10, 28, 9, 3); g.fill();
  }
  // the body: a great boulder, wider at the shoulders
  const top = ey + 30 + k, bot = hipY + 8;
  g.beginPath(); g.moveTo(mid - 50, top + 10); g.quadraticCurveTo(mid, top - 14, mid + 50, top + 10); g.lineTo(mid + 36, bot); g.quadraticCurveTo(mid, bot + 10, mid - 36, bot); g.closePath();
  outlined(g, rock, 3);
  g.fillStyle = rockL; g.beginPath(); g.moveTo(mid - 44, top + 12); g.quadraticCurveTo(mid - 10, top - 4, mid + 8, top + 4); g.lineTo(mid - 30, top + 26); g.closePath(); g.fill();
  crack(mid - 20, top + 14, mid - 6, top + 32, 3); crack(mid - 6, top + 32, mid - 14, bot - 6, 3); crack(mid + 10, top + 8, mid + 24, top + 30, 2); crack(mid + 24, top + 30, mid + 16, top + 44, 2);
  if (!stone) { // the heart of lava in its chest, beating
    const r = 6 + Math.sin(t / (8 / angry)) * 1.5;
    g.fillStyle = hot; g.beginPath(); g.arc(mid + d * 4, top + 26, r, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#fff4c0"; g.beginPath(); g.arc(mid + d * 4, top + 26, r * 0.4, 0, Math.PI * 2); g.fill();
  }
  // the head, with a crown of black shards
  const hy = ey + k + (e.state === "walk" ? Math.abs(Math.sin(e.t / 8)) * 2 : 0), hx = mid + d * 4;
  for (let i = -2; i <= 2; i++) {
    const sx = hx + i * 9, sh = 14 - Math.abs(i) * 3;
    g.fillStyle = OL; g.beginPath(); g.moveTo(sx - 6, hy + 8); g.lineTo(sx + i, hy - sh - 2); g.lineTo(sx + 6, hy + 8); g.fill();
    g.fillStyle = stone ? "#5a5458" : "#3a2a4a"; g.beginPath(); g.moveTo(sx - 4, hy + 8); g.lineTo(sx + i, hy - sh); g.lineTo(sx + 4, hy + 8); g.fill();
    if (!stone) { g.fillStyle = "#8a7ab8"; g.fillRect(sx + i - 1, hy - sh + 4, 1, sh - 4); }
  }
  rr(g, hx - 24, hy + 2, 48, 36, 10); outlined(g, rock, 3);
  g.fillStyle = rockL; g.fillRect(hx - 18, hy + 6, 22, 3);
  // eyes and mouth
  if (e.flinch > 0 && !stone) { // dazed: x eyes
    g.strokeStyle = hot; g.lineWidth = 2;
    for (const s of [-1, 1]) { const cx0 = hx + s * 10 + d * 3; g.beginPath(); g.moveTo(cx0 - 4, hy + 14); g.lineTo(cx0 + 4, hy + 22); g.moveTo(cx0 + 4, hy + 14); g.lineTo(cx0 - 4, hy + 22); g.stroke(); }
  } else {
    g.fillStyle = stone ? "#3a3438" : hot;
    for (const s of [-1, 1]) { const cx0 = hx + s * 10 + d * 3; g.fillRect(cx0 - 5, hy + 16, 10, 5); g.fillStyle = stone ? "#3a3438" : "#fff4c0"; g.fillRect(cx0 - 2 + d * 2, hy + 17, 3, 3); g.fillStyle = stone ? "#3a3438" : hot; }
    g.fillStyle = OL; g.fillRect(hx - 14 + d * 3, hy + 12, 10, 2); g.fillRect(hx + 4 + d * 3, hy + 12, 10, 2); // heavy brows
  }
  const open = e.state === "raise" || e.flinch > 0 ? 7 : 3;
  g.fillStyle = OL; g.fillRect(hx - 10 + d * 3, hy + 27, 20, open + 2);
  if (!stone) { g.fillStyle = hot; g.fillRect(hx - 8 + d * 3, hy + 28, 16, open); }
  // arms
  const sy = top + 8, swing = e.state === "walk" && !stone ? Math.sin(e.t / 8) * 10 : 0;
  for (const s of [-1, 1]) {
    const shx = mid + s * 46;
    let fx, fy;
    if (e.state === "raise") { fx = mid + s * 22; fy = hy - 26 + Math.sin(t / 3) * 2; }
    else if (e.state === "slam" || e.state === "stuck" || stone) { fx = mid + s * 56; fy = feet - 14; }
    else if (e.state === "throw" && s === -d) { fx = shx - d * 18; fy = sy - 30; }
    else if (e.throwT > 0 && s === -d) { fx = shx + d * 30; fy = sy + 6; }
    else { fx = shx + s * 6 + (s === d ? swing : -swing); fy = sy + 44; }
    limb(shx, sy, fx, fy, 18); fist(fx, fy);
    if (e.state === "throw" && s === -d) { // the rock it is about to throw
      g.fillStyle = OL; g.beginPath(); g.arc(fx, fy - 14, 10, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#ff7a26"; g.beginPath(); g.arc(fx, fy - 14, 8, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#ffd84a"; g.beginPath(); g.arc(fx - 2, fy - 16, 3, 0, Math.PI * 2); g.fill();
    }
    if (e.state === "stuck" && !stone) { // cracks in the ground round its fists, glowing
      g.strokeStyle = "#ff8a2a"; g.lineWidth = 2; g.beginPath(); g.moveTo(fx - 18, feet); g.lineTo(fx - 6, feet - 3); g.lineTo(fx + 4, feet); g.lineTo(fx + 18, feet - 2); g.stroke();
    }
  }
  // hit points: three glowing embers over its head
  if (!stone) for (let i = 0; i < GIANT.hp; i++) {
    const px = mid - 16 + i * 16, py = hy - 30;
    g.fillStyle = OL; g.beginPath(); g.arc(px, py, 5, 0, Math.PI * 2); g.fill();
    g.fillStyle = i < e.hp ? "#ff8a2a" : "#3a3038"; g.beginPath(); g.arc(px, py, 4, 0, Math.PI * 2); g.fill();
    if (i < e.hp) { g.fillStyle = "#ffe08a"; g.fillRect(px - 1, py - 2, 2, 2); }
  }
}
// a shock wave of fire running along the floor, and a glowing rock flying
function drawShot(s, t) {
  if (s.k === "wave") {
    const h = 16 + Math.sin(s.t / 2) * 3, fade = Math.max(0, 1 - s.t / GIANT.waveLife);
    g.globalAlpha = 0.6 + fade * 0.4;
    for (let i = 0; i < 5; i++) {
      const fx = s.x - s.dir * i * 5, fh = h * (1 - i * 0.18);
      g.fillStyle = i % 2 ? "#ffd84a" : "#ff6a1e";
      g.beginPath(); g.moveTo(fx - 6, s.y); g.quadraticCurveTo(fx - 3, s.y - fh * 0.6, fx + Math.sin(t / 3 + i) * 2, s.y - fh); g.quadraticCurveTo(fx + 3, s.y - fh * 0.6, fx + 6, s.y); g.fill();
    }
    g.fillStyle = "#ff8a2a"; g.fillRect(Math.round(s.x - s.dir * 40), Math.round(s.y - 2), 40, 2);
    g.globalAlpha = 1;
    return;
  }
  g.fillStyle = OL; g.beginPath(); g.arc(s.x, s.y, 9, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#3a2a2a"; g.beginPath(); g.arc(s.x, s.y, 7, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#ff7a26"; g.beginPath(); g.arc(s.x, s.y, 5, s.t / 4, s.t / 4 + 4); g.fill();
  g.fillStyle = "#ffd84a"; g.fillRect(Math.round(s.x) - 1, Math.round(s.y) - 2, 3, 2);
}
// @license-end
