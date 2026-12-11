// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Timmy: the world map (mode "map"). Timmy walks along a path between the level entrances and chooses which level
// to play, in any order within a land (every level only needs the tools found in it). A finished level gets a flag.
// Lands are split by a gate (a node with `gate`: the levels to finish first), like in the classic platformers:
// the old bridge over the gorge opens to the windy highlands once every level on this side has its flag.
// The landscape is drawn once into a cache (MAP_CV); progress, flags, water glints and Timmy are drawn every frame.
// Loaded after help.js and before main.js; it only uses things from main.js when it runs, not while loading.

const HAS_AUTUMN_LAND = LEVELS.length >= 10;
const HAS_AMBER_MARSH = LEVELS.length >= 11;
const HAS_SWEET_LAND = LEVELS.length >= 15;
const HAS_SEA_REALM = LEVELS.length >= 19;
const HAS_VOLCANO_ISLES = LEVELS.length >= 24;
const MW = HAS_SWEET_LAND ? 4240 : HAS_AUTUMN_LAND ? 3140 : 2040, MH = HAS_VOLCANO_ISLES ? 1440 : HAS_SEA_REALM ? 1040 : 640; // the size of the map in pixels
const LAND_H = 640; // the lands lie in the top 640 px; below them, with the Underwater Realm, the open sea
function lighthouseRestored() { return [0, 1, 2, 3, 4, 5, 6].every((i) => save.best[i]); }
function sugarBellRings() { return HAS_SWEET_LAND && [11, 12, 13, 14].every((i) => save.best[i]); }
function seaMonsterGone() { return HAS_SEA_REALM && [15, 16, 17, 18].every((i) => save.best[i]); }
function starMapDone() { return HAS_AUTUMN_LAND && [7, 8, 9, 10].every((i) => save.best[i]); } // the amber star marks form a map
function homeStory() { // what Timmy wants, told at his home: it follows the whole journey
  return volcanoAsleep() ? T("The volcano sleeps and the ash storms are over. The lighthouse shines over every land, and Timmy is home again.", "De vulkaan slaapt en de asstormen zijn voorbij. De vuurtoren schijnt over elk land, en Timmy is weer thuis.")
    : lighthouseRestored() ? T("The lighthouse shines again! But where did the ash storm come from? Far over the sea, its beam lights up star marks.", "De vuurtoren schijnt weer! Maar waar kwam die asstorm vandaan? Ver over de zee verlicht de lichtbundel stertekens.")
    : T("A strange storm, grey with ash, has put out the Sunny Bay lighthouse. Timmy sets out to light it again, and to find out where the storm came from.", "Een vreemde storm, grijs van de as, heeft de vuurtoren in de Zonnige Baai gedoofd. Timmy gaat op pad om hem weer aan te steken, en om uit te zoeken waar die storm vandaan kwam.");
}
function volcanoAsleep() { return HAS_VOLCANO_ISLES && !!save.best[23]; } // the lava giant is beaten: the volcano sleeps
const hasDivingGear = () => Array.isArray(save.tools) && save.tools.includes("dive");
// the places on the path: Timmy's home, then one entrance per level (lv: index in LEVELS)
const MAP_NODES = [
  { x: 150, y: 452, lv: null },
  { x: 392, y: 338, lv: 0 },
  { x: 712, y: 432, lv: 1 },
  { x: 1040, y: 316, lv: 2 },
  { x: 1196, y: 236, lv: 3 },
  { x: 1262, y: 330, lv: null, gate: [0, 1, 2, 3] }, // the old bridge over the gorge: open when levels 1-4 are done
  { x: 1520, y: 404, lv: 4 },
  { x: 1800, y: 470, lv: 5 },
  { x: 1730, y: 206, lv: 6 },
  ...(HAS_AUTUMN_LAND ? [
    { x: 2110, y: 270, lv: null, gate: [4, 5, 6], from: 1, to: 2 },
    { x: 2460, y: 500, lv: 7 },
    { x: 2790, y: 310, lv: 8 },
    { x: 2470, y: 160, lv: 9 },
    { x: 2310, y: 320, lv: null, junction: true }
  ] : []),
  ...(HAS_AMBER_MARSH ? [{ x: 2990, y: 500, lv: 10 }] : []),
  ...(HAS_SWEET_LAND ? [
    { x: 3150, y: 420, lv: null, gate: [7, 8, 9, 10], from: 2, to: 3 }, // the candy-cane gate over the chocolate river
    { x: 3390, y: 480, lv: 11 },
    { x: 3570, y: 240, lv: 12 },
    { x: 3810, y: 460, lv: 13 },
    { x: 4050, y: 270, lv: 14 }
  ] : []),
  ...(HAS_SEA_REALM ? [ // the Underwater Realm, under the sea by the lighthouse: a diving dock that opens with the diving gear
    { x: 1764, y: 662, lv: null, gate: [], tool: "dive", from: 1, to: 4 },
    { x: 1930, y: 790, lv: 15 },
    { x: 2200, y: 900, lv: 16 },
    { x: 2500, y: 830, lv: 17 },
    { x: 2790, y: 940, lv: 18 }
  ] : []),
  ...(HAS_VOLCANO_ISLES ? [ // the Volcano Isles, out at sea past the monster's lair: Timmy comes up on a black beach
    { x: 2896, y: 1104, lv: null, gate: [15, 16, 17, 18], from: 4, to: 5 },
    { x: 2760, y: 1236, lv: 19 },
    { x: 2470, y: 1318, lv: 20 },
    { x: 2130, y: 1330, lv: 21 },
    { x: 1830, y: 1244, lv: 22 },
    { x: 1950, y: 1146, lv: null, gate: [19, 20, 21, 22], from: 5, to: 5, fire: true }, // the fire gate at the foot of the volcano
    { x: 2196, y: 1150, lv: 23 }
  ] : [])
];
// the path between node i and node i + 1: control points, smoothed into a dense line
const MAP_LEGS = [
  [[150, 452], [222, 462], [292, 398], [392, 338]],
  [[392, 338], [478, 336], [548, 408], [632, 450], [712, 432]],
  [[712, 432], [800, 414], [878, 336], [960, 308], [1040, 316]],
  [[1040, 316], [1102, 322], [1150, 296], [1170, 262], [1196, 236]],
  [[1196, 236], [1222, 262], [1236, 300], [1262, 330]],
  [[1262, 330], [1300, 336], [1340, 334], [1400, 356], [1460, 404], [1520, 404]],
  [[1520, 404], [1590, 418], [1660, 462], [1730, 486], [1800, 470]],
  [[1800, 470], [1812, 420], [1790, 350], [1750, 280], [1730, 206]],
  ...(HAS_AUTUMN_LAND ? [
    [[1730, 206], [1810, 220], [1900, 250], [2020, 270], [2110, 270]],
    [[2110, 270], [2180, 280], [2240, 310], [2310, 320]],
    [[2310, 320], [2330, 370], [2360, 460], [2460, 500]],
    [[2310, 320], [2410, 350], [2540, 360], [2660, 330], [2790, 310]],
    [[2310, 320], [2330, 255], [2380, 190], [2470, 160]]
  ] : []),
  ...(HAS_AMBER_MARSH ? [[[2790, 310], [2830, 355], [2900, 430], [2990, 500]]] : []),
  ...(HAS_SWEET_LAND ? [
    [[2990, 500], [3050, 500], [3100, 450], [3150, 420]],
    [[3150, 420], [3220, 410], [3290, 450], [3390, 480]],
    [[3390, 480], [3470, 470], [3500, 360], [3530, 280], [3570, 240]],
    [[3570, 240], [3650, 250], [3700, 360], [3740, 440], [3810, 460]],
    [[3810, 460], [3890, 470], [3950, 380], [3990, 300], [4050, 270]]
  ] : []),
  ...(HAS_SEA_REALM ? [
    [[1800, 470], [1784, 530], [1770, 600], [1764, 662]],
    [[1764, 662], [1790, 730], [1860, 776], [1930, 790]],
    [[1930, 790], [2010, 810], [2100, 890], [2200, 900]],
    [[2200, 900], [2300, 910], [2400, 820], [2500, 830]],
    [[2500, 830], [2600, 840], [2680, 930], [2790, 940]]
  ] : []),
  ...(HAS_VOLCANO_ISLES ? [
    [[2790, 940], [2860, 960], [2910, 1030], [2896, 1104]],
    [[2896, 1104], [2880, 1160], [2830, 1210], [2760, 1236]],
    [[2760, 1236], [2680, 1266], [2600, 1320], [2470, 1318]],
    [[2470, 1318], [2380, 1316], [2260, 1350], [2130, 1330]],
    [[2130, 1330], [2030, 1316], [1920, 1290], [1830, 1244]],
    [[1830, 1244], [1850, 1196], [1900, 1158], [1950, 1146]],
    [[1950, 1146], [2030, 1140], [2120, 1160], [2196, 1150]]
  ] : [])
];
const SEA_LEG0 = 20; // the legs from here on (past the beach path down to the dock) run under the sea: drawn as a trail of bubbles, not a sandy path
const ISLE_LEG0 = 25; // ... up to here: from the black beach of the Volcano Isles on, the legs are paths on land again
const MAP_EDGES = MAP_LEGS.map((_, i) => i < 9 ? [i, i + 1] : [[9, 13], [13, 10], [13, 11], [13, 12], [11, 14], [14, 15], [15, 16], [16, 17], [17, 18], [18, 19], [7, 20], [20, 21], [21, 22], [22, 23], [23, 24], [24, 25], [25, 26], [26, 27], [27, 28], [28, 29], [29, 30], [30, 31]][i - 9]);
const MAP_BRANCHES = {
  9: { left: 8, right: 13 },
  13: { left: 9, down: 10, right: 11, up: 12 },
  10: { up: 13 },
  11: { left: 13, ...(HAS_AMBER_MARSH ? { right: 14 } : {}) },
  12: { down: 13 },
  ...(HAS_AMBER_MARSH ? { 14: { left: 11, ...(HAS_SWEET_LAND ? { right: 15 } : {}) } } : {}),
  ...(HAS_SWEET_LAND ? { 15: { left: 14, right: 16 }, 16: { left: 15, right: 17 }, 17: { left: 16, right: 18 }, 18: { left: 17, right: 19 }, 19: { left: 18 } } : {}),
  // at the lighthouse a path turns south to the diving dock; under the sea the stops follow one another
  ...(HAS_SEA_REALM ? { 7: { left: 6, right: 8, up: 8, down: 20 }, 20: { up: 7, left: 7, right: 21, down: 21 }, 21: { left: 20, up: 20, right: 22 }, 22: { left: 21, right: 23 }, 23: { left: 22, right: 24 }, 24: { left: 23, ...(HAS_VOLCANO_ISLES ? { right: 25, down: 25 } : {}) } } : {}),
  // the Volcano Isles: round the island from the black beach, then through the fire gate up the volcano
  ...(HAS_VOLCANO_ISLES ? { 25: { up: 24, left: 26, down: 26 }, 26: { up: 25, right: 25, left: 27, down: 27 }, 27: { right: 26, up: 26, left: 28 }, 28: { right: 27, left: 29, up: 29 }, 29: { right: 28, down: 28, up: 30 }, 30: { left: 29, down: 29, right: 31 }, 31: { left: 30, down: 30 } } : {})
};
const MAP_GORGE = [[1302, -10], [1288, 150], [1306, 300], [1294, 470], [1304, 660]];
const MAP_RIVER = [[566, -10], [596, 120], [548, 260], [590, 420], [552, 560], [584, 660]];
const MAP_LAKE = { x: 150, y: 150, rx: 120, ry: 70 };

// a Catmull-Rom curve through the points, sampled about every 2 px
function smoothLine(pts) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    const n = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 2));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}
const LEG_PTS = MAP_LEGS.map(smoothLine);
const RIVER_PTS = smoothLine(MAP_RIVER);
const GORGE_PTS = smoothLine(MAP_GORGE);
const HIGHLANDS = 1310; // east of the gorge: the windy highlands
const COAST = 1880; // the sea on the east side of the highlands, past the sunny bay
const AUTUMN_LAND = 2150;
const SWEET_LAND = 3230; // east of the chocolate river: the sweet lands
const CHOC_RIVER = [[3215, -10], [3236, 140], [3200, 300], [3222, 420], [3196, 540], [3214, 660], ...(MH > 660 ? [[3230, 800], [3204, 940], [3220, MH + 20]] : [])];
const CHOC_PTS = smoothLine(CHOC_RIVER);
const MAP_REGIONS = [
  { name: T("The Old Lands", "De Oude Landen"), first: 0, last: 3, x: 700, y: 170, color: "#78d46a" },
  { name: T("Windy Highlands", "Winderige Hooglanden"), first: 4, last: 6, x: 1580, y: 170, color: "#f0d36a" },
  ...(HAS_AUTUMN_LAND ? [{ name: T("The Amber Lands", "De Amberlanden"), first: 7, last: HAS_AMBER_MARSH ? 10 : 9, x: 2580, y: 125, color: "#ffc46b" }] : []),
  ...(HAS_SWEET_LAND ? [{ name: T("The Sweet Lands", "De Zoete Landen"), first: 11, last: 14, x: 3720, y: 110, color: "#ff9ac8" }] : []),
  ...(HAS_SEA_REALM ? [{ name: T("The Underwater Realm", "Het Onderwaterrijk"), first: 15, last: 18, x: 2350, y: 730, color: "#7fe0ff" }] : []),
  ...(HAS_VOLCANO_ISLES ? [{ name: T("The Volcano Isles", "De Vulkaaneilanden"), first: 19, last: 23, x: 2860, y: 1412, color: "#ff8a4a" }] : [])
];
function mapRegionForLevel(li) { return MAP_REGIONS.find((r) => li >= r.first && li <= r.last); }
function mapRegionTransition(n) { return n.to != null && n.from === n.to ? MAP_REGIONS[n.to].name : `${MAP_REGIONS[n.from || 0].name} → ${MAP_REGIONS[n.to || 1].name}`; }

// what is where on the map, so trees never grow on the path, the water or a landmark
function nearLine(pts, x, y, d) { return pts.some(([a, b]) => Math.abs(a - x) < d && Math.abs(b - y) < d && Math.hypot(a - x, b - y) < d); }
function mapFree(x, y) {
  if (LEG_PTS.some((pts) => nearLine(pts, x, y, 34))) return false;
  if (nearLine(RIVER_PTS, x, y, 34)) return false;
  if (nearLine(GORGE_PTS, x, y, 40)) return false;
  if (MAP_NODES.some((n) => Math.hypot(n.x - x, n.y - 40 - y) < 96)) return false;
  if (((x - MAP_LAKE.x) / (MAP_LAKE.rx + 26)) ** 2 + ((y - MAP_LAKE.y) / (MAP_LAKE.ry + 26)) ** 2 < 1) return false;
  if (x > 880 && x < 1290 && y < 250) return false; // the mountains
  if (Math.hypot(x - 1560, y - 230) < 120) return false; // the cloud isle above the highlands
  if (x > COAST - 70 && x < AUTUMN_LAND + 25) return false; // the beach and the sea
  if (HAS_SWEET_LAND && nearLine(CHOC_PTS, x, y, 36)) return false; // the chocolate river
  if (HAS_SEA_REALM && y > seaCoast(x) - 40) return false; // the open sea in the south
  return true;
}

// ---------- the landscape, drawn once ----------
let MAP_CV = null;
function mapCache() {
  if (MAP_CV) return MAP_CV;
  const c = document.createElement("canvas");
  c.width = MW; c.height = MH;
  const x = c.getContext("2d");
  // grass with lighter and darker patches
  x.fillStyle = "#5cb848"; x.fillRect(0, 0, MW, MH);
  for (let i = 0; i < 260 * MH / LAND_H; i++) {
    const px = hash(i, 1, 7) * MW, py = hash(i, 2, 7) * LAND_H + Math.floor(i / 260) * LAND_H, r = 12 + hash(i, 3, 7) * 40;
    x.fillStyle = hash(i, 4, 7) < 0.5 ? "#53ab40" : "#68c452"; x.beginPath(); x.ellipse(px, py, r, r * 0.6, 0, 0, Math.PI * 2); x.fill();
  }
  for (let i = 0; i < 900 * MH / LAND_H; i++) { // tufts
    const px = Math.round(hash(i, 5, 7) * MW), py = Math.round(hash(i, 6, 7) * LAND_H + Math.floor(i / 900) * LAND_H);
    x.fillStyle = "#3f8f32"; x.fillRect(px, py, 1, 3); x.fillRect(px + 2, py + 1, 1, 2);
  }
  // the mountains behind the mine
  for (const [mx, my, w, h] of [[900, 250, 200, 190], [1010, 240, 230, 230], [1140, 255, 210, 200], [1240, 245, 180, 170], [960, 140, 160, 120]]) {
    x.beginPath(); x.moveTo(mx - w / 2, my); x.lineTo(mx, my - h); x.lineTo(mx + w / 2, my); x.closePath();
    x.fillStyle = "#8a8f9e"; x.fill(); x.lineWidth = 2; x.strokeStyle = OL; x.stroke();
    x.beginPath(); x.moveTo(mx, my - h); x.lineTo(mx + w / 2, my); x.lineTo(mx + w * 0.12, my); x.closePath(); x.fillStyle = "#6b6f80"; x.fill();
    x.beginPath(); x.moveTo(mx - w * 0.16, my - h * 0.68); x.lineTo(mx, my - h); x.lineTo(mx + w * 0.16, my - h * 0.68);
    x.lineTo(mx + w * 0.06, my - h * 0.62); x.lineTo(mx - w * 0.04, my - h * 0.72); x.closePath(); x.fillStyle = "#f4f7ff"; x.fill();
  }
  x.fillStyle = "#5cb848"; x.fillRect(840, 250, 440, 16); // the foot of the mountains in the grass
  // the windy highlands east of the gorge: golden fields in stripes
  x.fillStyle = "#a8c858"; x.fillRect(HIGHLANDS, 0, MW - HIGHLANDS, MH);
  for (let i = 0; i < 9; i++) {
    x.fillStyle = i % 2 ? "#d8c060" : "#c2cf62";
    x.beginPath(); x.moveTo(HIGHLANDS + 40 + i * 52, MH); x.lineTo(HIGHLANDS + 120 + i * 52, 470); x.lineTo(HIGHLANDS + 150 + i * 52, 470); x.lineTo(HIGHLANDS + 70 + i * 52, MH); x.closePath(); x.fill();
  }
  for (let i = 0; i < 400; i++) { const px = HIGHLANDS + hash(i, 5, 9) * (MW - HIGHLANDS), py = hash(i, 6, 9) * MH; x.fillStyle = "#8aa848"; x.fillRect(Math.round(px), Math.round(py), 1, 3); }
  mapSea(x);
  if (HAS_AUTUMN_LAND) {
    x.fillStyle = "#b87542"; x.fillRect(AUTUMN_LAND, 0, MW - AUTUMN_LAND, MH);
    for (let i = 0; i < 180; i++) {
      const px = AUTUMN_LAND + hash(i, 71) * (MW - AUTUMN_LAND), py = hash(i, 72) * MH;
      x.fillStyle = i % 2 ? "#c88449" : "#a8693e";
      x.beginPath(); x.ellipse(px, py, 12 + hash(i, 73) * 35, 10, 0, 0, Math.PI * 2); x.fill();
    }
  }
  if (HAS_SWEET_LAND) { // pink sugar fields with sprinkles, east of a chocolate river
    x.fillStyle = "#f4b6cf"; x.fillRect(SWEET_LAND - 30, 0, MW - SWEET_LAND + 30, MH);
    for (let i = 0; i < 160; i++) {
      const px = SWEET_LAND + hash(i, 81) * (MW - SWEET_LAND), py = hash(i, 82) * MH;
      x.fillStyle = ["#f8c8dc", "#eaa4c2", "#fbd6e6"][i % 3];
      x.beginPath(); x.ellipse(px, py, 14 + hash(i, 83) * 36, 11, 0, 0, Math.PI * 2); x.fill();
    }
    for (let i = 0; i < 500; i++) {
      x.fillStyle = ["#ffffff", "#7fd0ff", "#ffe066", "#9be38a", "#c79bff"][i % 5];
      x.fillRect(Math.round(SWEET_LAND + hash(i, 84) * (MW - SWEET_LAND)), Math.round(hash(i, 85) * MH), 3, 1);
    }
    const cline = (w, col) => { x.beginPath(); CHOC_PTS.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.lineWidth = w; x.strokeStyle = col; x.lineCap = "round"; x.lineJoin = "round"; x.stroke(); };
    cline(46, "#c99668"); cline(36, "#6b3a22"); cline(18, "#8a5232");
  }
  if (HAS_SEA_REALM) mapOcean(x);
  if (HAS_VOLCANO_ISLES) mapVolcanoIsles(x);
  // the gorge: a deep crack with rocky sides
  const gline = (w, col) => { x.beginPath(); GORGE_PTS.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.lineWidth = w; x.strokeStyle = col; x.lineCap = "round"; x.lineJoin = "round"; x.stroke(); };
  gline(48, "#7a6a5a"); gline(40, "#5a4a42"); gline(28, "#2a2030"); gline(10, "#140f1c");
  for (let i = 0; i < 40; i++) { x.fillStyle = "#53ab40"; x.beginPath(); x.arc(850 + i * 11, 252 + hash(i, 9) * 6, 9, 0, Math.PI * 2); x.fill(); }
  // the lake, with a sandy shore
  const L = MAP_LAKE;
  x.fillStyle = "#e7d39a"; x.beginPath(); x.ellipse(L.x, L.y, L.rx + 10, L.ry + 9, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = "#3b8fd0"; x.beginPath(); x.ellipse(L.x, L.y, L.rx, L.ry, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = "#57aee6"; x.beginPath(); x.ellipse(L.x - 10, L.y - 8, L.rx - 18, L.ry - 16, 0, 0, Math.PI * 2); x.fill();
  // the river
  x.lineCap = "round"; x.lineJoin = "round";
  const line = (pts, w, col) => { x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.lineWidth = w; x.strokeStyle = col; x.stroke(); };
  line(RIVER_PTS, 34, "#e7d39a"); line(RIVER_PTS, 26, "#3b8fd0"); line(RIVER_PTS, 14, "#57aee6");
  // the path: an outline, sand, then little pebbles
  const land = LEG_PTS.filter((_, i) => !HAS_SEA_REALM || i < SEA_LEG0 || i >= ISLE_LEG0);
  if (HAS_SEA_REALM) mapSeaRealm(x, line);
  for (const pts of land) line(pts, 22, "#9a7444");
  for (const pts of land) line(pts, 18, "#e4c68c");
  for (const pts of land) for (let i = 4; i < pts.length; i += 9) { const [a, b] = pts[i]; x.fillStyle = "#c9a468"; x.fillRect(Math.round(a + (hash(i, 1) - 0.5) * 10), Math.round(b + (hash(i, 2) - 0.5) * 8), 2, 2); }
  if (HAS_SEA_REALM) mapSeaDock(x);
  if (HAS_VOLCANO_ISLES) mapLavaBridge(x);
  if (HAS_AUTUMN_LAND) {
    const crossing = LEG_PTS[8].concat(LEG_PTS[9]).filter(([a]) => a >= 1880 && a <= AUTUMN_LAND + 5);
    line(crossing, 26, "#593b2e"); line(crossing, 19, "#a87548");
    for (let i = 0; i < crossing.length; i += 4) {
      const [a, b] = crossing[i];
      x.strokeStyle = "#d4a36a"; x.lineWidth = 2; x.beginPath(); x.moveTo(a, b - 8); x.lineTo(a, b + 8); x.stroke();
    }
    for (const dy of [-12, 12]) line(crossing.map(([a, b]) => [a, b + dy]), 3, "#563927");
  }
  if (HAS_SWEET_LAND) { // a wafer bridge where the path from the gate to the first sweet stop crosses the chocolate river
    const p = LEG_PTS[15].reduce((best, q) => { const d = Math.min(...CHOC_PTS.map(([a, b]) => Math.hypot(a - q[0], b - q[1]))); return d < best.d ? { d, q } : best; }, { d: 1e9, q: null }).q;
    x.save(); x.translate(p[0], p[1]); x.rotate(0.12);
    x.fillStyle = OL; x.fillRect(-32, -15, 64, 30);
    x.fillStyle = "#e8b878"; x.fillRect(-30, -13, 60, 26);
    x.fillStyle = "#c89050"; for (let k = -30; k < 30; k += 8) x.fillRect(k, -13, 2, 26); for (let k = -13; k < 13; k += 8) x.fillRect(-30, k, 60, 2);
    x.fillStyle = "#f07aa8"; x.fillRect(-32, -18, 64, 4); x.fillRect(-32, 14, 64, 4);
    x.restore();
  }
  // a wooden bridge where the path crosses the river
  const cross = LEG_PTS[1].reduce((best, p) => { const d = Math.min(...RIVER_PTS.map(([a, b]) => Math.hypot(a - p[0], b - p[1]))); return d < best.d ? { d, p } : best; }, { d: 1e9, p: null }).p;
  x.save(); x.translate(cross[0], cross[1]); x.rotate(0.45);
  x.fillStyle = "#7a4a28"; x.fillRect(-26, -13, 52, 26); x.strokeStyle = OL; x.lineWidth = 2; x.strokeRect(-26, -13, 52, 26);
  x.fillStyle = "#b07a44"; for (let k = -24; k < 24; k += 6) x.fillRect(k, -11, 4, 22);
  x.fillStyle = "#5a361c"; x.fillRect(-26, -15, 52, 3); x.fillRect(-26, 12, 52, 3);
  x.restore();
  // trees and flowers wherever there is room
  const trees = [];
  for (let i = 0; i < 520 * MH / LAND_H; i++) {
    const px = 20 + hash(i, 11) * (MW - 40), py = 30 + hash(i, 12) * (LAND_H - 50) + Math.floor(i / 520) * LAND_H;
    if (py > MH - 20) continue;
    if (mapFree(px, py) && !trees.some(([a, b]) => Math.hypot(a - px, b - py) < 26)) trees.push([px, py, hash(i, 13)]);
  }
  trees.sort((a, b) => a[1] - b[1]).forEach(([px, py, k]) => (HAS_SWEET_LAND && px >= SWEET_LAND ? mapLolly : mapTree)(x, px, py, k, px >= AUTUMN_LAND));
  for (let i = 0; i < 160 * MH / LAND_H; i++) {
    const px = hash(i, 21) * MW, py = hash(i, 22) * LAND_H + Math.floor(i / 160) * LAND_H;
    if (!mapFree(px, py)) continue;
    x.fillStyle = ["#ffe066", "#ffffff", "#ff8ab0", "#b79cff"][i % 4]; x.fillRect(Math.round(px), Math.round(py), 3, 3);
    x.fillStyle = "#f2a33a"; x.fillRect(Math.round(px) + 1, Math.round(py) + 1, 1, 1);
  }
  // the landmarks, and a stone pad at every stop on the path
  for (const n of MAP_NODES) {
    x.fillStyle = OL; x.beginPath(); x.ellipse(n.x, n.y + 4, 21, 9, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = "#b9b4a6"; x.beginPath(); x.ellipse(n.x, n.y + 3, 19, 8, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = "#d8d3c4"; x.beginPath(); x.ellipse(n.x - 2, n.y + 1, 13, 5, 0, 0, Math.PI * 2); x.fill();
  }
  mapHome(x, MAP_NODES[0]);
  mapOak(x, MAP_NODES[1]);
  mapCastle(x, MAP_NODES[2]);
  mapMine(x, MAP_NODES[3]);
  mapPeak(x, MAP_NODES[4]);
  mapBridge(x, MAP_NODES[5]);
  mapMill(x, MAP_NODES[6]);
  mapBay(x, MAP_NODES[7]);
  mapFactory(x, MAP_NODES[8]);
  if (HAS_AUTUMN_LAND) {
    mapAmberForest(x, MAP_NODES[10]);
    mapAmberRuins(x, MAP_NODES[11]);
    mapObservatory(x, MAP_NODES[12]);
    if (HAS_AMBER_MARSH) mapAmberMarsh(x, MAP_NODES[14]);
  }
  if (HAS_SWEET_LAND) {
    mapCandyWoods(x, MAP_NODES[16]);
    mapFunfair(x, MAP_NODES[17]);
    mapDollhouse(x, MAP_NODES[18]);
    mapToyTrain(x, MAP_NODES[19]);
  }
  if (HAS_VOLCANO_ISLES) {
    mapJungleShore(x, MAP_NODES[26]);
    mapLavaRivers(x, MAP_NODES[27]);
    mapCrystalCaves(x, MAP_NODES[28]);
    mapFireTemple(x, MAP_NODES[29]);
  }
  for (const region of MAP_REGIONS) mapRegionSign(x, region);
  return (MAP_CV = c);
}

function mapRegionSign(x, region) {
  const title = region.name;
  x.save();
  x.font = "bold 14px sans-serif";
  const w = Math.ceil(x.measureText(title).width) + 22, h = 25;
  x.fillStyle = "rgba(25, 22, 38, .88)";
  x.fillRect(region.x - w / 2, region.y - h / 2, w, h);
  x.strokeStyle = OL; x.lineWidth = 2;
  x.strokeRect(region.x - w / 2, region.y - h / 2, w, h);
  x.fillStyle = region.color;
  x.fillRect(region.x - w / 2 + 3, region.y + h / 2 - 5, w - 6, 2);
  x.fillStyle = "#fff7e6"; x.textAlign = "center"; x.textBaseline = "middle";
  x.fillText(title, region.x, region.y - 1);
  x.restore();
}

function mapTree(x, px, py, k, autumn = false) {
  x.fillStyle = "rgba(0,0,0,.18)"; x.beginPath(); x.ellipse(px + 4, py + 4, 13, 5, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = "#6a4426"; x.fillRect(px - 2, py - 8, 5, 11);
  if (autumn) {
    for (const [dx, dy, r, color] of [[0, -18, 14, "#873a2b"], [-4, -21, 10, "#d46a35"], [3, -18, 8, "#eaa445"]]) {
      x.fillStyle = color; x.beginPath(); x.arc(px + dx, py + dy, r, 0, Math.PI * 2); x.fill();
    }
  } else if (k < 0.3) { // a pine
    x.beginPath(); x.moveTo(px - 11, py - 6); x.lineTo(px, py - 34); x.lineTo(px + 11, py - 6); x.closePath();
    x.fillStyle = "#2f7a3a"; x.fill(); x.lineWidth = 1.5; x.strokeStyle = OL; x.stroke();
    x.beginPath(); x.moveTo(px, py - 34); x.lineTo(px + 11, py - 6); x.lineTo(px + 3, py - 6); x.closePath(); x.fillStyle = "#24603a"; x.fill();
  } else { // a round tree
    x.fillStyle = OL; x.beginPath(); x.arc(px, py - 16, 13, 0, Math.PI * 2); x.fill();
    x.fillStyle = "#2a7a22"; x.beginPath(); x.arc(px, py - 16, 11.5, 0, Math.PI * 2); x.fill();
    x.fillStyle = "#4fb236"; x.beginPath(); x.arc(px - 2, py - 18, 8, 0, Math.PI * 2); x.fill();
    x.fillStyle = "#86dc5a"; x.beginPath(); x.arc(px - 4, py - 21, 3.5, 0, Math.PI * 2); x.fill();
    if (k > 0.8) { x.fillStyle = "#e8453c"; x.fillRect(px + 4, py - 20, 3, 3); x.fillRect(px - 6, py - 12, 3, 3); }
  }
}

// Timmy's home: the start of the path
function mapHome(x, n) {
  cottage(x, n.x - 4, n.y - 16, 1.6, 0);
  x.fillStyle = "#8a5a2a"; for (let i = 0; i < 5; i++) x.fillRect(n.x - 58 + i * 7, n.y - 26, 3, 12); // a little fence
  x.fillRect(n.x - 58, n.y - 22, 32, 2);
}
// level 1: the big old oak with a door in its trunk
function mapOak(x, n) {
  const bx = n.x, by = n.y - 18;
  x.fillStyle = "rgba(0,0,0,.2)"; x.beginPath(); x.ellipse(bx + 8, by + 4, 46, 12, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = OL; x.fillRect(bx - 15, by - 54, 30, 58);
  x.fillStyle = "#7a4a28"; x.fillRect(bx - 13, by - 54, 26, 56);
  x.fillStyle = "#5a361c"; x.fillRect(bx + 5, by - 54, 8, 56);
  x.fillStyle = "#3a2210"; x.beginPath(); x.moveTo(bx - 7, by + 2); x.lineTo(bx - 7, by - 16); x.arc(bx, by - 16, 7, Math.PI, 0); x.lineTo(bx + 7, by + 2); x.fill();
  x.fillStyle = "#ffd24a"; x.fillRect(bx + 3, by - 8, 2, 2);
  const blobs = [[0, -78, 36], [-32, -66, 26], [32, -66, 26], [-18, -96, 24], [20, -98, 24], [0, -112, 20]];
  for (const [dx, dy, r] of blobs) { x.fillStyle = OL; x.beginPath(); x.arc(bx + dx, by + dy, r + 2, 0, Math.PI * 2); x.fill(); }
  for (const [dx, dy, r] of blobs) { x.fillStyle = "#2a7a22"; x.beginPath(); x.arc(bx + dx, by + dy, r, 0, Math.PI * 2); x.fill(); }
  for (const [dx, dy, r] of blobs) { x.fillStyle = "#4fb236"; x.beginPath(); x.arc(bx + dx - r * 0.2, by + dy - r * 0.25, r * 0.7, 0, Math.PI * 2); x.fill(); }
  for (const [dx, dy, r] of blobs) { x.fillStyle = "#86dc5a"; x.beginPath(); x.arc(bx + dx - r * 0.35, by + dy - r * 0.4, r * 0.28, 0, Math.PI * 2); x.fill(); }
  for (let i = 0; i < 8; i++) { x.fillStyle = "#e8453c"; x.fillRect(bx - 40 + hash(i, 31) * 80, by - 120 + hash(i, 32) * 70, 4, 4); }
}
// level 2: the castle with its bell tower
function mapCastle(x, n) {
  const bx = n.x, by = n.y - 16;
  const stone = "#c9c3d6", side = "#9b94ad", dark = "#6e6884";
  const block = (l, top, w, bottom) => {
    x.fillStyle = side; quad(x, l + w, bottom, l + w + 8, bottom - 6, l + w + 8, top - 6, l + w, top); x.fill();
    x.fillStyle = stone; x.fillRect(l, top, w, bottom - top); x.strokeStyle = OL; x.lineWidth = 1.5; x.strokeRect(l, top, w, bottom - top);
    x.fillStyle = stone; for (let j = 0; j < w - 3; j += 8) { x.fillRect(l + j, top - 6, 5, 6); x.strokeRect(l + j, top - 6, 5, 6); }
    x.fillStyle = dark; for (let j = 6; j < bottom - top - 4; j += 9) x.fillRect(l + 3 + ((j / 9) % 2) * 6, top + j, 6, 1);
  };
  block(bx - 62, by - 40, 124, by);         // the wall
  block(bx - 70, by - 64, 26, by);          // two towers
  block(bx + 44, by - 64, 26, by);
  block(bx - 14, by - 104, 28, by - 38);    // the bell tower
  x.beginPath(); x.moveTo(bx - 18, by - 110); x.lineTo(bx + 4, by - 140); x.lineTo(bx + 24, by - 110); x.closePath();
  x.fillStyle = "#4a6ab8"; x.fill(); x.strokeStyle = OL; x.stroke();
  x.fillStyle = "#3a2a1a"; x.fillRect(bx - 6, by - 96, 12, 14);
  x.fillStyle = "#f2c230"; x.beginPath(); x.arc(bx, by - 86, 5, Math.PI, 0); x.fill(); x.fillRect(bx - 5, by - 86, 10, 3); // the bell
  x.fillStyle = "#3a2210"; x.beginPath(); x.moveTo(bx - 11, by); x.lineTo(bx - 11, by - 18); x.arc(bx, by - 18, 11, Math.PI, 0); x.lineTo(bx + 11, by); x.fill(); // the gate
  x.fillStyle = "#ffe08a"; for (const [wx, wy] of [[-60, -48], [52, -48], [-30, -26], [24, -26]]) x.fillRect(bx + wx, by + wy, 5, 7);
}
// level 3: the mine entrance in the rock, with rails coming out
function mapMine(x, n) {
  const bx = n.x, by = n.y - 14;
  x.beginPath(); x.moveTo(bx - 70, by + 4); x.quadraticCurveTo(bx - 50, by - 90, bx + 6, by - 96); x.quadraticCurveTo(bx + 70, by - 80, bx + 76, by + 4); x.closePath();
  x.fillStyle = "#7c7a86"; x.fill(); x.strokeStyle = OL; x.lineWidth = 2; x.stroke();
  x.fillStyle = "#5e5c6a"; x.beginPath(); x.moveTo(bx + 10, by - 95); x.quadraticCurveTo(bx + 70, by - 80, bx + 76, by + 4); x.lineTo(bx + 30, by + 4); x.closePath(); x.fill();
  x.fillStyle = "#14101e"; x.beginPath(); x.moveTo(bx - 18, by + 2); x.lineTo(bx - 18, by - 30); x.arc(bx, by - 30, 18, Math.PI, 0); x.lineTo(bx + 18, by + 2); x.fill();
  x.fillStyle = "#8a5a2a"; x.fillRect(bx - 24, by - 36, 6, 38); x.fillRect(bx + 18, by - 36, 6, 38); x.fillRect(bx - 26, by - 42, 52, 7);
  x.strokeStyle = OL; x.lineWidth = 1.5; x.strokeRect(bx - 26, by - 42, 52, 7);
  x.fillStyle = "#6fe3c8"; for (const [cx, cy] of [[-46, -30], [40, -50], [-30, -62], [52, -16]]) { x.beginPath(); x.moveTo(bx + cx, by + cy - 7); x.lineTo(bx + cx + 4, by + cy); x.lineTo(bx + cx, by + cy + 3); x.lineTo(bx + cx - 4, by + cy); x.closePath(); x.fill(); }
  x.fillStyle = "#6a4426"; for (let k = 0; k < 5; k++) x.fillRect(bx - 10, by + 2 + k * 5, 20, 2); // the rails
  x.fillStyle = "#9aa0b0"; x.fillRect(bx - 8, by + 2, 2, 24); x.fillRect(bx + 6, by + 2, 2, 24);
}

// level 4: up in the snowy mountains, a little hut in the snow with pines around it
function mapPeak(x, n) {
  const bx = n.x, by = n.y - 14;
  x.fillStyle = "#f4f8ff"; x.beginPath(); x.ellipse(bx, by + 8, 62, 24, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = "#d4e2f4"; x.beginPath(); x.ellipse(bx + 12, by + 14, 46, 12, 0, 0, Math.PI * 2); x.fill();
  for (const [dx, dy, s] of [[-46, 4, 1], [42, 0, 0.9], [-30, -10, 0.8], [50, 16, 0.75]]) {
    const tx = bx + dx, ty = by + dy;
    x.fillStyle = "#6a4426"; x.fillRect(tx - 2, ty - 6, 4, 7);
    x.beginPath(); x.moveTo(tx - 11 * s, ty - 4); x.lineTo(tx, ty - 34 * s); x.lineTo(tx + 11 * s, ty - 4); x.closePath();
    x.fillStyle = "#2f6a4e"; x.fill(); x.lineWidth = 1.5; x.strokeStyle = OL; x.stroke();
    x.fillStyle = "#ffffff"; x.beginPath(); x.moveTo(tx - 5 * s, ty - 22 * s); x.lineTo(tx, ty - 34 * s); x.lineTo(tx + 5 * s, ty - 22 * s); x.closePath(); x.fill();
  }
  cottage(x, bx + 2, by + 2, 1.3, 1);
  x.fillStyle = "#ffffff"; x.beginPath(); x.moveTo(bx - 26, by - 26); x.lineTo(bx + 2, by - 46); x.lineTo(bx + 30, by - 26); x.lineTo(bx + 2, by - 38); x.closePath(); x.fill(); // snow on the roof
}

// the old stone bridge over the gorge (its gate is drawn every frame: it opens)
function mapBridge(x, n) {
  x.save(); x.translate(1300, 334);
  x.fillStyle = OL; x.fillRect(-36, -15, 72, 30);
  x.fillStyle = "#a89c8a"; x.fillRect(-34, -13, 68, 26);
  x.fillStyle = "#8a7e6e"; for (let k = -30; k < 34; k += 10) x.fillRect(k, -13, 1, 26);
  x.fillStyle = "#c8bca8"; x.fillRect(-34, -15, 68, 4); x.fillRect(-34, 11, 68, 4);
  x.restore();
}
// level 5: a windmill on a hill, with a floating cloud isle above the fields
function mapMill(x, n) {
  const bx = n.x, by = n.y - 14;
  x.fillStyle = "#98bc50"; x.beginPath(); x.ellipse(bx, by + 8, 58, 20, 0, 0, Math.PI * 2); x.fill();
  // the tower
  x.beginPath(); x.moveTo(bx - 18, by + 4); x.lineTo(bx - 11, by - 56); x.lineTo(bx + 11, by - 56); x.lineTo(bx + 18, by + 4); x.closePath();
  x.fillStyle = "#efe2c8"; x.fill(); x.lineWidth = 2; x.strokeStyle = OL; x.stroke();
  x.beginPath(); x.moveTo(bx + 4, by - 56); x.lineTo(bx + 11, by - 56); x.lineTo(bx + 18, by + 4); x.lineTo(bx + 8, by + 4); x.closePath(); x.fillStyle = "#d4c4a4"; x.fill();
  x.beginPath(); x.moveTo(bx - 15, by - 54); x.lineTo(bx, by - 74); x.lineTo(bx + 15, by - 54); x.closePath(); x.fillStyle = "#c0503e"; x.fill(); x.stroke();
  x.fillStyle = "#3a2210"; x.beginPath(); x.moveTo(bx - 6, by + 4); x.lineTo(bx - 6, by - 8); x.arc(bx, by - 8, 6, Math.PI, 0); x.lineTo(bx + 6, by + 4); x.fill();
  x.fillStyle = "#ffe08a"; x.fillRect(bx - 3, by - 34, 6, 7);
  // a floating isle with a cloud under it, and a little island tree
  const ix = 1560, iy = 222;
  x.fillStyle = "rgba(0,0,0,.12)"; x.beginPath(); x.ellipse(ix + 6, iy + 150, 46, 10, 0, 0, Math.PI * 2); x.fill();
  x.beginPath(); x.moveTo(ix - 44, iy); x.lineTo(ix + 44, iy); x.lineTo(ix + 12, iy + 40); x.lineTo(ix - 14, iy + 30); x.closePath();
  x.fillStyle = "#b8865e"; x.fill(); x.lineWidth = 2; x.strokeStyle = OL; x.stroke();
  x.fillStyle = "#72cc52"; x.beginPath(); x.ellipse(ix, iy, 46, 9, 0, 0, Math.PI * 2); x.fill(); x.stroke();
  x.fillStyle = "#ffffff"; for (const [dx, dy, r] of [[-40, 32, 14], [-22, 40, 16], [0, 44, 15], [22, 38, 14], [40, 30, 11]]) { x.beginPath(); x.arc(ix + dx, iy + dy, r, 0, Math.PI * 2); x.fill(); }
  x.fillStyle = "#6a4426"; x.fillRect(ix + 14, iy - 22, 4, 20);
  x.fillStyle = "#3c8a3c"; x.beginPath(); x.arc(ix + 16, iy - 26, 12, 0, Math.PI * 2); x.fill();
  x.fillStyle = "#72cc52"; x.beginPath(); x.arc(ix + 13, iy - 29, 6, 0, Math.PI * 2); x.fill();
}

// level 7: the toy factory in the north of the highlands: a red brick hall with a saw-tooth roof, a tall chimney
// puffing little clouds, a big cog on the front and a balloon tied beside it
function mapFactory(x, n) {
  const bx = n.x - 26, by = n.y - 22;
  x.fillStyle = "#98bc50"; x.beginPath(); x.ellipse(bx, by + 8, 64, 18, 0, 0, Math.PI * 2); x.fill();
  // the chimney, behind the hall
  x.fillStyle = "#a84a3a"; x.fillRect(bx + 22, by - 78, 12, 60); x.lineWidth = 2; x.strokeStyle = OL; x.strokeRect(bx + 22, by - 78, 12, 60);
  x.fillStyle = "#e8e0d0"; x.fillRect(bx + 22, by - 70, 12, 4);
  x.fillStyle = "#ffffff"; for (const [dx, dy, r] of [[30, -86, 6], [38, -94, 8], [48, -100, 7]]) { x.beginPath(); x.arc(bx + dx, by + dy, r, 0, Math.PI * 2); x.fill(); }
  // the hall, with a saw-tooth roof of three teeth
  x.fillStyle = "#c8604a"; x.fillRect(bx - 40, by - 30, 72, 34); x.strokeRect(bx - 40, by - 30, 72, 34);
  x.fillStyle = "#a84a3a"; for (let r = 0; r < 4; r++) for (let k = 0; k < 9; k++) x.fillRect(bx - 38 + k * 8 + (r % 2) * 4, by - 26 + r * 8, 5, 1);
  for (let k = 0; k < 3; k++) {
    const rx = bx - 40 + k * 24;
    x.beginPath(); x.moveTo(rx, by - 30); x.lineTo(rx + 24, by - 46); x.lineTo(rx + 24, by - 30); x.closePath();
    x.fillStyle = "#6a7184"; x.fill(); x.stroke();
    x.fillStyle = "#bfe4fa"; x.beginPath(); x.moveTo(rx + 18, by - 34); x.lineTo(rx + 22, by - 37); x.lineTo(rx + 22, by - 32); x.closePath(); x.fill();
  }
  // a big gate with yellow and black stripes, and a cog on the front
  x.fillStyle = "#3a3a4a"; x.fillRect(bx - 10, by - 16, 18, 20);
  for (let k = 0; k < 3; k++) { x.fillStyle = "#ffd23a"; x.fillRect(bx - 10, by - 14 + k * 6, 18, 3); }
  x.strokeRect(bx - 10, by - 16, 18, 20);
  x.fillStyle = "#ffe08a"; x.fillRect(bx + 16, by - 22, 8, 8); x.strokeRect(bx + 16, by - 22, 8, 8);
  // a red balloon on a string by the gate
  x.strokeStyle = OL; x.lineWidth = 1; x.beginPath(); x.moveTo(bx - 46, by + 2); x.quadraticCurveTo(bx - 52, by - 16, bx - 48, by - 30); x.stroke();
  x.fillStyle = "#e0463c"; x.beginPath(); x.ellipse(bx - 48, by - 38, 7, 9, 0, 0, Math.PI * 2); x.fill(); x.lineWidth = 2; x.stroke();
  x.fillStyle = "rgba(255,255,255,.6)"; x.fillRect(bx - 52, by - 43, 2, 3);
}

function mapAmberForest(x, n) {
  const bx = n.x, by = n.y - 12;
  x.fillStyle = "#704429"; x.fillRect(bx - 12, by - 65, 24, 65);
  for (const [dx, dy, r, color] of [[-25, -60, 25, "#9d3f2a"], [25, -60, 25, "#a84a29"], [0, -80, 31, "#d46d32"], [-12, -84, 16, "#eda744"]]) {
    x.fillStyle = color; x.beginPath(); x.arc(bx + dx, by + dy, r, 0, Math.PI * 2); x.fill();
  }
  x.fillStyle = "#35241d"; x.beginPath(); x.arc(bx, by - 12, 10, Math.PI, 0); x.fillRect(bx - 10, by - 12, 20, 12); x.fill();
}

function mapAmberRuins(x, n) {
  const bx = n.x, by = n.y - 12;
  x.fillStyle = "#837d6f";
  x.fillRect(bx - 42, by - 45, 16, 45); x.fillRect(bx + 25, by - 52, 16, 52);
  x.fillRect(bx - 42, by - 48, 34, 8); x.fillRect(bx + 6, by - 55, 35, 8);
  x.fillStyle = "#b5aa8b";
  for (let i = 0; i < 5; i++) { x.fillRect(bx - 40, by - 8 - i * 8, 12, 2); x.fillRect(bx + 27, by - 8 - i * 8, 12, 2); }
  x.fillStyle = "#79914e"; x.fillRect(bx - 44, by - 49, 18, 3); x.fillRect(bx + 24, by - 56, 20, 3);
}

function mapAmberMarsh(x, n) {
  const bx = n.x, by = n.y - 20;
  x.fillStyle = "#477b83"; x.beginPath(); x.ellipse(bx, by - 12, 57, 22, 0, 0, Math.PI * 2); x.fill();
  x.strokeStyle = "#315b60"; x.lineWidth = 2; x.stroke();
  x.fillStyle = "#87b69c"; x.fillRect(bx - 30, by - 17, 15, 2); x.fillRect(bx + 12, by - 6, 18, 2);
  x.fillStyle = "#785338"; x.fillRect(bx - 34, by - 27, 45, 7);
  x.fillStyle = "#4d3827"; x.fillRect(bx - 30, by - 20, 4, 17); x.fillRect(bx + 4, by - 20, 4, 17);
  x.strokeStyle = "#6b7040"; x.lineWidth = 2;
  for (const dx of [-46, -40, 35, 42, 48]) {
    x.beginPath(); x.moveTo(bx + dx, by - 2); x.lineTo(bx + dx + 2, by - 28); x.stroke();
    x.fillStyle = "#75533a"; x.fillRect(bx + dx, by - 31, 5, 9);
  }
}

// the sweet lands: a lollipop for a tree, and a landmark per level
function mapLolly(x, px, py, k) {
  px = Math.round(px); py = Math.round(py);
  const col = ["#ff7aa8", "#7fd0ff", "#ffd24a", "#9be38a", "#c79bff"][Math.floor(k * 5)];
  if (k * 7 % 1 > 0.55) { // a gumdrop instead: a little sugared dome
    x.fillStyle = "rgba(0,0,0,.18)"; x.beginPath(); x.ellipse(px, py + 1, 10, 3, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = OL; x.beginPath(); x.ellipse(px, py - 6, 11, 10, 0, Math.PI, 0); x.lineTo(px + 11, py + 1); x.lineTo(px - 11, py + 1); x.fill();
    x.fillStyle = col; x.beginPath(); x.ellipse(px, py - 6, 9.5, 8.5, 0, Math.PI, 0); x.lineTo(px + 9.5, py); x.lineTo(px - 9.5, py); x.fill();
    x.fillStyle = "rgba(255,255,255,.7)"; for (const [dx, dy] of [[-4, -8], [2, -11], [5, -4], [-6, -2]]) x.fillRect(px + dx, py + dy, 1, 1);
    return;
  }
  x.fillStyle = "rgba(0,0,0,.18)"; x.beginPath(); x.ellipse(px, py + 1, 8, 3, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = OL; x.fillRect(px - 2, py - 22, 4, 23); x.fillStyle = "#fff6ea"; x.fillRect(px - 1, py - 21, 2, 21);
  x.fillStyle = OL; x.beginPath(); x.arc(px, py - 30, 11, 0, Math.PI * 2); x.fill();
  x.fillStyle = col; x.beginPath(); x.arc(px, py - 30, 9.5, 0, Math.PI * 2); x.fill();
  x.strokeStyle = "rgba(255,255,255,.75)"; x.lineWidth = 2; x.beginPath(); x.arc(px, py - 30, 5, 0.4, Math.PI * 1.7); x.stroke();
}
function mapCandyWoods(x, n) {
  const bx = n.x, by = n.y - 12;
  for (const [dx, k] of [[-44, 0.1], [40, 0.5], [-24, 0.7]]) mapLolly(x, bx + dx, by - (dx === -24 ? 6 : 0), k);
  // a gingerbread cottage with icing on its roof
  x.fillStyle = OL; x.fillRect(bx - 19, by - 30, 38, 31);
  x.fillStyle = "#b8763c"; x.fillRect(bx - 17, by - 28, 34, 28);
  x.fillStyle = OL; x.beginPath(); x.moveTo(bx - 25, by - 27); x.lineTo(bx, by - 50); x.lineTo(bx + 25, by - 27); x.closePath(); x.fill();
  x.fillStyle = "#fff2f6"; x.beginPath(); x.moveTo(bx - 21, by - 29); x.lineTo(bx, by - 47); x.lineTo(bx + 21, by - 29); x.closePath(); x.fill();
  x.fillStyle = "#ff7aa8"; for (const dx of [-12, 0, 12]) { x.beginPath(); x.arc(bx + dx, by - 31, 3, 0, Math.PI * 2); x.fill(); }
  x.fillStyle = "#5a3018"; x.fillRect(bx - 5, by - 14, 10, 14);
  x.fillStyle = "#ffe6a0"; x.fillRect(bx - 14, by - 22, 6, 6); x.fillRect(bx + 8, by - 22, 6, 6);
}
function mapFunfair(x, n) {
  const bx = n.x, by = n.y - 22;
  // a little Ferris wheel
  const wx = bx - 30, wy = by - 46;
  x.strokeStyle = OL; x.lineWidth = 3; x.beginPath(); x.moveTo(wx - 16, by); x.lineTo(wx, wy); x.lineTo(wx + 16, by); x.stroke();
  x.strokeStyle = "#e8e2f4"; x.lineWidth = 2; x.beginPath(); x.arc(wx, wy, 26, 0, Math.PI * 2); x.stroke();
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    x.beginPath(); x.moveTo(wx, wy); x.lineTo(wx + Math.cos(a) * 26, wy + Math.sin(a) * 26); x.stroke();
    x.fillStyle = ["#ff7aa8", "#7fd0ff", "#ffd24a", "#9be38a"][i % 4]; x.fillRect(Math.round(wx + Math.cos(a) * 26) - 3, Math.round(wy + Math.sin(a) * 26), 6, 5);
  }
  // a striped tent
  x.fillStyle = OL; x.beginPath(); x.moveTo(bx + 6, by + 1); x.lineTo(bx + 26, by - 40); x.lineTo(bx + 46, by + 1); x.closePath(); x.fill();
  for (let i = 0; i < 4; i++) {
    x.fillStyle = i % 2 ? "#fff6ea" : "#e0463c";
    x.beginPath(); x.moveTo(bx + 26, by - 37); x.lineTo(bx + 9 + i * 8.5, by - 1); x.lineTo(bx + 17.5 + i * 8.5, by - 1); x.closePath(); x.fill();
  }
  x.fillStyle = OL; x.fillRect(bx + 25, by - 50, 2, 12); x.fillStyle = "#ffd24a"; x.fillRect(bx + 27, by - 50, 8, 5);
}
function mapDollhouse(x, n) {
  const bx = n.x, by = n.y - 12;
  x.fillStyle = OL; x.fillRect(bx - 27, by - 46, 54, 47);
  x.fillStyle = "#f7d0e0"; x.fillRect(bx - 25, by - 44, 50, 44);
  x.fillStyle = OL; x.beginPath(); x.moveTo(bx - 33, by - 43); x.lineTo(bx, by - 72); x.lineTo(bx + 33, by - 43); x.closePath(); x.fill();
  x.fillStyle = "#4a8ad8"; x.beginPath(); x.moveTo(bx - 29, by - 45); x.lineTo(bx, by - 69); x.lineTo(bx + 29, by - 45); x.closePath(); x.fill();
  x.fillStyle = OL; x.fillRect(bx - 4, by - 64, 8, 9); x.fillStyle = "#ffe6a0"; x.fillRect(bx - 3, by - 63, 6, 7); // the tower window
  x.fillStyle = "#7a4a28"; x.fillRect(bx - 6, by - 16, 12, 16);
  for (const [dx, dy] of [[-19, -38], [9, -38], [-19, -24], [9, -24]]) { x.fillStyle = OL; x.fillRect(bx + dx - 1, by + dy - 1, 12, 11); x.fillStyle = "#bfe6ff"; x.fillRect(bx + dx, by + dy, 10, 9); x.fillStyle = "#ff9ac8"; x.fillRect(bx + dx, by + dy, 2, 9); x.fillRect(bx + dx + 8, by + dy, 2, 9); }
}
function mapToyTrain(x, n) {
  const bx = n.x + 6, by = n.y - 40;
  // rails, and a little train standing at the buffer stop
  x.fillStyle = "#7a4a28"; for (let k = -56; k <= 56; k += 8) x.fillRect(bx + k, by - 2, 4, 6);
  x.fillStyle = "#6a6f80"; x.fillRect(bx - 58, by - 2, 118, 2); x.fillRect(bx - 58, by + 3, 118, 2);
  x.fillStyle = OL; x.fillRect(bx + 56, by - 12, 6, 14); x.fillStyle = "#e0463c"; x.fillRect(bx + 57, by - 11, 4, 8);
  const car = (cx, col, w) => {
    x.fillStyle = OL; x.fillRect(cx - 1, by - 21, w + 2, 18); x.fillStyle = col; x.fillRect(cx, by - 20, w, 16);
    x.fillStyle = OL; for (const wx of [cx + 4, cx + w - 4]) { x.beginPath(); x.arc(wx, by - 3, 4, 0, Math.PI * 2); x.fill(); }
    x.fillStyle = "#4a8ad8"; for (const wx of [cx + 4, cx + w - 4]) { x.beginPath(); x.arc(wx, by - 3, 2.5, 0, Math.PI * 2); x.fill(); }
  };
  car(bx - 46, "#ffd24a", 22); car(bx - 20, "#9be38a", 22);
  car(bx + 6, "#e0463c", 30);
  x.fillStyle = OL; x.fillRect(bx + 22, by - 36, 10, 16); x.fillStyle = "#3a3f6a"; x.fillRect(bx + 23, by - 35, 8, 15); // the cab
  x.fillStyle = OL; x.fillRect(bx + 8, by - 32, 7, 12); x.fillStyle = "#3a3f6a"; x.fillRect(bx + 9, by - 31, 5, 11); // the funnel
  x.fillStyle = "#ffe6a0"; x.fillRect(bx + 25, by - 32, 4, 4);
}

function mapObservatory(x, n) {
  const bx = n.x, by = n.y - 12;
  x.fillStyle = "#c8baa1"; x.fillRect(bx - 30, by - 40, 60, 40);
  x.strokeStyle = OL; x.lineWidth = 2; x.strokeRect(bx - 30, by - 40, 60, 40);
  x.fillStyle = "#5f6888"; x.beginPath(); x.arc(bx, by - 40, 32, Math.PI, 0); x.closePath(); x.fill(); x.stroke();
  x.fillStyle = "#e5ca76"; x.fillRect(bx - 3, by - 73, 6, 33);
  x.fillStyle = "#34354a"; x.fillRect(bx - 7, by - 17, 14, 17);
  x.fillStyle = "#ffe6a0"; x.fillRect(bx - 23, by - 28, 8, 8); x.fillRect(bx + 15, by - 28, 8, 8);
}

// the sea along the east edge, with a sandy beach and a wavy shore
function mapSea(x) {
  const shore = (y) => COAST + Math.sin(y / 60) * 18 + Math.sin(y / 23) * 6;
  const band = (off, col) => {
    x.beginPath(); x.moveTo(AUTUMN_LAND, 0);
    for (let y = 0; y <= MH; y += 8) x.lineTo(shore(y) + off, y);
    x.lineTo(AUTUMN_LAND, MH); x.closePath(); x.fillStyle = col; x.fill();
  };
  band(-46, "#e7d39a"); band(-30, "#f2e2b0"); band(0, "#3b8fd0"); if (!HAS_SEA_REALM) band(22, "#2f7fc0"); // with the open sea the strait keeps one colour, so it flows into it
  x.strokeStyle = "#ffffff"; x.lineWidth = 2;
  x.beginPath(); for (let y = 0; y <= MH; y += 8) (y ? x.lineTo : x.moveTo).call(x, shore(y) + 3, y); x.stroke();
  for (let i = 0; i < 60; i++) { // little waves
    const py = Math.round(hash(i, 31) * MH), px = Math.round(shore(py) + 20 + hash(i, 32) * (AUTUMN_LAND - COAST - 40));
    x.fillStyle = "#8fc8f0"; x.fillRect(px, py, 8, 2); x.fillRect(px + 2, py - 1, 4, 1);
  }
}
// the open sea in the south of the map, from the highlands to the chocolate river: the strait by the lighthouse opens
// into it. seaCoast(x) is the y of its shore (Infinity where there is only land)
const SEA_WEST = [[1330, MH + 20], [1370, 900], [1430, 790], [1520, 720], [1640, 672], [1730, 642], [1800, 628], [1846, 600]];
const SEA_EAST = [[2150, 598], [2240, 628], [2380, 642], [2520, 624], [2660, 650], [2800, 642], [2930, 668], [3040, 704], [3110, 772], [3140, 880], [3152, MH + 20]];
function seaCoast(x) {
  if (!HAS_SEA_REALM || x < SEA_WEST[0][0] || x > SEA_EAST[SEA_EAST.length - 1][0]) return Infinity;
  if (x > SEA_WEST[SEA_WEST.length - 1][0] && x < SEA_EAST[0][0]) return 560; // the strait
  const pts = x <= SEA_WEST[SEA_WEST.length - 1][0] ? SEA_WEST : SEA_EAST;
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = pts[i - 1], [c, d] = pts[i];
    if (x <= c) return b + (d - b) * (x - a) / (c - a || 1);
  }
  return Infinity;
}
function mapOcean(x) {
  const west = smoothLine(SEA_WEST), east = smoothLine(SEA_EAST);
  const shape = () => { x.beginPath(); west.concat(east).forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); };
  const shore = (pts, w, col) => { x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.lineWidth = w; x.strokeStyle = col; x.lineCap = "round"; x.lineJoin = "round"; x.stroke(); };
  for (const pts of [west, east]) { shore(pts, 52, "#e7d39a"); shore(pts, 34, "#f2e2b0"); }
  // the water gets deeper and darker further from the shore
  const deep = x.createLinearGradient(0, 600, 0, MH);
  deep.addColorStop(0, "#3b8fd0"); deep.addColorStop(0.35, "#2a70b4"); deep.addColorStop(1, "#163a72");
  shape(); x.fillStyle = deep; x.fill();
  x.save(); shape(); x.clip();
  for (const pts of [west, east]) { shore(pts, 70, "rgba(87,174,230,.55)"); shore(pts, 30, "rgba(120,200,240,.6)"); } // shallows along the beach
  for (let i = 0; i < 18; i++) { // dark patches where the sea is deepest
    const px = 1500 + hash(i, 41) * 1600, py = 760 + hash(i, 42) * (MH - 760);
    x.fillStyle = "rgba(14,40,90,.28)"; x.beginPath(); x.ellipse(px, py, 50 + hash(i, 43) * 80, 18 + hash(i, 44) * 20, 0, 0, Math.PI * 2); x.fill();
  }
  for (let i = 0; i < 220; i++) { // little waves, paler near the shore
    const px = Math.round(1340 + hash(i, 45) * 1820), py = Math.round(600 + hash(i, 46) * (MH - 600));
    if (py < seaCoast(px) + 14) continue;
    x.fillStyle = py < 760 ? "#8fc8f0" : "rgba(143,200,240,.6)"; x.fillRect(px, py, 8, 2); x.fillRect(px + 2, py - 1, 4, 1);
  }
  x.restore();
  for (const pts of [west, east]) { x.save(); x.translate(0, 4); shore(pts, 2, "#ffffff"); x.restore(); } // the surf
  // rocky islets with a palm, out at sea
  for (const [ix, iy, r] of [[1560, 930, 26], [2900, 790, 30], [3060, 980, 22]]) {
    x.fillStyle = "#f2e2b0"; x.beginPath(); x.ellipse(ix, iy, r + 8, (r + 8) * 0.5, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = "#8a8f9e"; x.beginPath(); x.ellipse(ix - 4, iy - 4, r * 0.6, r * 0.42, 0, 0, Math.PI * 2); x.fill();
    x.strokeStyle = "#ffffff"; x.lineWidth = 2; x.beginPath(); x.ellipse(ix, iy + 2, r + 11, (r + 8) * 0.55, 0, 0.2, Math.PI - 0.2); x.stroke();
    x.strokeStyle = "#8a5a30"; x.lineWidth = 3; x.beginPath(); x.moveTo(ix + 6, iy - 2); x.quadraticCurveTo(ix + 2, iy - 18, ix + 9, iy - 30); x.stroke();
    x.fillStyle = "#3c9a3c";
    for (const a of [-2.7, -2.1, -1.2, -0.5, 0.2]) { x.beginPath(); x.ellipse(ix + 9 + Math.cos(a) * 9, iy - 30 + Math.sin(a) * 5, 10, 3, a, 0, Math.PI * 2); x.fill(); }
  }
}
// the diving dock: a wooden jetty from the beach out over the water, drawn over the path that leads down to it
function mapSeaDock(x) {
  const dock = MAP_NODES[20];
  x.save(); x.translate(dock.x, dock.y);
  x.fillStyle = "#5a361c"; for (const k of [-38, -20, -2]) { x.fillRect(-16, k, 4, 12); x.fillRect(12, k, 4, 12); } // piles
  x.fillStyle = OL; x.fillRect(-16, -46, 32, 46);
  x.fillStyle = "#b07a44"; x.fillRect(-14, -44, 28, 42);
  x.fillStyle = "#7a4a28"; for (let k = -44; k < -2; k += 7) x.fillRect(-14, k, 28, 2);
  x.fillStyle = "#e7d0a0"; x.fillRect(-14, -44, 2, 42);
  x.fillStyle = "#d8403a"; x.beginPath(); x.arc(24, -14, 7, 0, Math.PI * 2); x.fill(); // a life ring on a post
  x.fillStyle = "#ffffff"; for (const a of [0.4, 2, 3.6, 5.2]) x.fillRect(Math.round(24 + Math.cos(a) * 6) - 1, Math.round(-14 + Math.sin(a) * 6) - 1, 3, 3);
  x.fillStyle = "#2a70b4"; x.beginPath(); x.arc(24, -14, 3, 0, Math.PI * 2); x.fill();
  x.restore();
}
// the Underwater Realm, under the open sea south of the lighthouse: a trail of bubbles from stop to stop, corals by the reef, broken columns by the sunken city, a diving bell over the trench and a
// dark cave for the sea monster's lair
function mapSeaRealm(x, line) {
  const [reef, city, trench, lair] = [21, 22, 23, 24].map((i) => MAP_NODES[i]);
  // the trench: a dark crack in the sea floor under its stop
  x.fillStyle = "rgba(8,20,50,.55)"; x.beginPath(); x.ellipse(trench.x - 10, trench.y + 34, 120, 22, -0.08, 0, Math.PI * 2); x.fill();
  x.fillStyle = "rgba(4,10,30,.6)"; x.beginPath(); x.ellipse(trench.x - 10, trench.y + 36, 84, 10, -0.08, 0, Math.PI * 2); x.fill();
  for (const n of [reef, city, trench, lair]) for (let i = 0; i < 10; i++) { // light flickering through the water
    const a = hash(i, n.x, 61) * Math.PI * 2, r = 30 + hash(i, n.y, 62) * 70;
    x.fillStyle = "rgba(160,220,255,.35)"; x.fillRect(Math.round(n.x + Math.cos(a) * r), Math.round(n.y + Math.sin(a) * r * 0.6), 6, 1);
  }
  // the trail: a pale line of bubbles from stop to stop
  for (let k = SEA_LEG0; k < Math.min(LEG_PTS.length, ISLE_LEG0); k++) {
    line(LEG_PTS[k], 10, "rgba(170,225,255,.35)");
    LEG_PTS[k].forEach(([a, b], i) => { if (i % 7) return; x.fillStyle = "#e4f6ff"; x.beginPath(); x.arc(a, b, 2 + (i % 3), 0, Math.PI * 2); x.fill(); x.fillStyle = "#7fc4ee"; x.fillRect(Math.round(a) - 1, Math.round(b) + 1, 2, 1); });
  }
  // corals on the reef
  for (const [dx, dy, col] of [[-46, -20, "#ff7a8a"], [-34, 18, "#ffb050"], [40, -14, "#c06aff"], [34, 22, "#ff8ac8"], [-52, 4, "#ffd060"]]) {
    const cx = reef.x + dx, cy = reef.y + dy;
    x.strokeStyle = OL; x.lineWidth = 4; x.lineCap = "round";
    for (const a of [-0.6, 0, 0.6]) { x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.sin(a) * 10, cy - Math.cos(a) * 12); x.stroke(); }
    x.strokeStyle = col; x.lineWidth = 2;
    for (const a of [-0.6, 0, 0.6]) { x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.sin(a) * 10, cy - Math.cos(a) * 12); x.stroke(); }
  }
  // broken columns of the sunken city
  for (const [dx, h] of [[-48, 30], [-34, 18], [38, 26], [52, 12]]) {
    const cx = city.x + dx, cy = city.y + 2;
    x.fillStyle = OL; x.fillRect(cx - 6, cy - h - 2, 12, h + 4);
    x.fillStyle = "#8ab8a0"; x.fillRect(cx - 4, cy - h, 8, h);
    x.fillStyle = "#b8dcc8"; x.fillRect(cx - 4, cy - h, 2, h);
    x.fillStyle = "#6a9a84"; x.fillRect(cx - 6, cy - 4, 12, 4);
  }
  // a diving bell over the trench, hanging from its chain
  const bx = trench.x + 46, by = trench.y - 30;
  x.strokeStyle = "#9aa4b0"; x.lineWidth = 2; x.beginPath(); x.moveTo(bx, by - 40); x.lineTo(bx, by - 14); x.stroke();
  x.fillStyle = OL; x.beginPath(); x.arc(bx, by, 16, Math.PI, 0); x.lineTo(bx + 16, by + 12); x.lineTo(bx - 16, by + 12); x.closePath(); x.fill();
  x.fillStyle = "#c8a048"; x.beginPath(); x.arc(bx, by, 14, Math.PI, 0); x.lineTo(bx + 14, by + 10); x.lineTo(bx - 14, by + 10); x.closePath(); x.fill();
  x.fillStyle = "#9ad8ff"; x.beginPath(); x.arc(bx, by - 1, 5, 0, Math.PI * 2); x.fill();
  // the dark mouth of the monster's lair
  x.fillStyle = "#4a5866"; x.beginPath(); x.ellipse(lair.x + 86, lair.y - 6, 30, 22, 0, Math.PI, 0); x.lineTo(lair.x + 116, lair.y + 6); x.lineTo(lair.x + 56, lair.y + 6); x.closePath(); x.fill();
  x.fillStyle = "#10141e"; x.beginPath(); x.ellipse(lair.x + 86, lair.y, 16, 13, 0, Math.PI, 0); x.closePath(); x.fill();
}
// ---------- the Volcano Isles, out at sea south of the monster's lair ----------
// one big island with a black-sand beach, jungle round its shore and the volcano in the middle, and two small isles beside it
const ISLE_SHORE = [[1690, 1190], [1740, 1110], [1880, 1074], [2040, 1050], [2240, 1018], [2440, 1036], [2640, 1062], [2830, 1060], [2950, 1100], [2986, 1196], [2920, 1300], [2720, 1372], [2420, 1392], [2120, 1394], [1860, 1356], [1710, 1290], [1690, 1190]];
const VOLCANO = { x: 2330, y: 1190, w: 200, h: 176 };
const ISLE_RIVER = smoothLine([[2400, 1196], [2450, 1240], [2420, 1282], [2380, 1340], [2410, 1404]]); // the lava river, down to the sea // the foot of the cone (its middle), half its width and its height
function mapVolcanoIsles(x) {
  const shore = smoothLine(ISLE_SHORE);
  const shape = (pts, grow = 0) => { x.beginPath(); pts.forEach(([a, b], i) => { const dx = a - 2330, dy = b - 1220, d = Math.hypot(dx, dy) || 1; (i ? x.lineTo : x.moveTo).call(x, a + dx / d * grow, b + dy / d * grow); }); x.closePath(); };
  for (const [ix, iy, r] of [[1620, 1330, 34], [3060, 1310, 26]]) { // two little isles, each with a palm
    x.fillStyle = "#4a4250"; x.beginPath(); x.ellipse(ix, iy, r + 10, (r + 10) * 0.5, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = "#3f8f3a"; x.beginPath(); x.ellipse(ix - 3, iy - 3, r * 0.7, r * 0.4, 0, 0, Math.PI * 2); x.fill();
    x.strokeStyle = "#ffffff"; x.lineWidth = 2; x.beginPath(); x.ellipse(ix, iy + 2, r + 13, (r + 10) * 0.56, 0, 0.2, Math.PI - 0.2); x.stroke();
    mapPalm(x, ix + 8, iy - 4, 1);
  }
  // the shallows, the black beach and the surf, then the jungle inside
  shape(shore, 24); x.fillStyle = "rgba(120,200,240,.45)"; x.fill();
  shape(shore, 10); x.fillStyle = "#3e3644"; x.fill();
  shape(shore, 0); x.fillStyle = "#5a5060"; x.fill();
  x.save(); x.translate(0, 4); shape(shore, 10); x.strokeStyle = "#ffffff"; x.lineWidth = 2; x.stroke(); x.restore();
  shape(shore, -16); x.fillStyle = "#3f9a3c"; x.fill();
  x.save(); shape(shore, -16); x.clip();
  for (let i = 0; i < 70; i++) {
    const px = 1700 + hash(i, 91) * 1280, py = 1030 + hash(i, 92) * 370;
    x.fillStyle = i % 2 ? "#368a34" : "#4aab42"; x.beginPath(); x.ellipse(px, py, 16 + hash(i, 93) * 34, 10, 0, 0, Math.PI * 2); x.fill();
  }
  // ash round the foot of the volcano
  x.fillStyle = "#6e6260"; x.beginPath(); x.ellipse(VOLCANO.x, VOLCANO.y + 4, VOLCANO.w + 40, 44, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = "#7d706c"; x.beginPath(); x.ellipse(VOLCANO.x - 20, VOLCANO.y, VOLCANO.w + 8, 30, 0, 0, Math.PI * 2); x.fill();
  // the lava river, from the foot of the volcano down to the sea by the lava fields
  const river = ISLE_RIVER;
  const rl = (w, col) => { x.beginPath(); river.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.lineWidth = w; x.strokeStyle = col; x.lineCap = "round"; x.lineJoin = "round"; x.stroke(); };
  rl(24, "#2a2024"); rl(16, "#e0461e"); rl(8, "#ffa02a"); rl(2, "#fff07a");
  x.restore();
  // steam where the lava meets the sea
  for (let i = 0; i < 5; i++) { x.fillStyle = "rgba(255,255,255,.55)"; x.beginPath(); x.arc(2412 + (i - 2) * 9, 1406 - (i % 2) * 6, 7, 0, Math.PI * 2); x.fill(); }
  // the volcano: a big cone lit from the left, with a crater, lava streaks and ridges
  const V = VOLCANO, top = V.y - V.h, cw = 34;
  x.beginPath(); x.moveTo(V.x - V.w, V.y); x.quadraticCurveTo(V.x - V.w * 0.45, V.y - V.h * 0.3, V.x - cw, top); x.lineTo(V.x + cw, top); x.quadraticCurveTo(V.x + V.w * 0.45, V.y - V.h * 0.3, V.x + V.w, V.y); x.closePath();
  x.fillStyle = "#6a4a40"; x.fill(); x.lineWidth = 2; x.strokeStyle = OL; x.stroke();
  x.save(); x.clip();
  x.fillStyle = "#4e3632"; x.beginPath(); x.moveTo(V.x + 6, top); x.lineTo(V.x + cw, top); x.quadraticCurveTo(V.x + V.w * 0.45, V.y - V.h * 0.3, V.x + V.w, V.y); x.lineTo(V.x + 40, V.y); x.closePath(); x.fill();
  x.strokeStyle = "#7e5a4c"; x.lineWidth = 2;
  for (const k of [-0.7, -0.4, 0.3, 0.6]) { x.beginPath(); x.moveTo(V.x + k * cw, top + 4); x.quadraticCurveTo(V.x + k * V.w * 0.5, V.y - V.h * 0.4, V.x + k * V.w * 0.92, V.y); x.stroke(); }
  for (const [k, len] of [[-0.15, 0.62], [0.2, 0.8], [-0.5, 0.4]]) { // lava streaks down its sides
    x.strokeStyle = "#e0461e"; x.lineWidth = 4; x.beginPath(); x.moveTo(V.x + k * cw * 1.6, top + 2); x.quadraticCurveTo(V.x + k * V.w * 0.4, top + V.h * len * 0.6, V.x + k * V.w * 0.7, top + V.h * len); x.stroke();
    x.strokeStyle = "#ffb03a"; x.lineWidth = 1.5; x.stroke();
  }
  x.restore();
  x.fillStyle = OL; x.beginPath(); x.ellipse(V.x, top, cw + 2, 9, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = "#3a2624"; x.beginPath(); x.ellipse(V.x, top, cw, 7, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = "#c83a1a"; x.beginPath(); x.ellipse(V.x, top + 1, cw - 8, 4, 0, 0, Math.PI * 2); x.fill();
  // palms and jungle trees round the shore, never on the path, a stop or the ash
  const trees = [];
  for (let i = 0; i < 420; i++) {
    const px = 1700 + hash(i, 94) * 1290, py = 1040 + hash(i, 95) * 360;
    if (!mapIsleFree(shore, px, py)) continue;
    if (!trees.some(([a, b]) => Math.hypot(a - px, b - py) < 24)) trees.push([px, py, hash(i, 96)]);
  }
  trees.sort((a, b) => a[1] - b[1]).forEach(([px, py, k]) => (k < 0.5 ? mapPalm(x, px, py, k) : mapJungleTree(x, px, py, k)));
  // a glowing cave mouth in the side of the volcano, by its stop: the way into its heart
  const cave = MAP_NODES[31], kx = cave.x + 52, ky = cave.y - 8;
  x.fillStyle = OL; x.beginPath(); x.ellipse(kx, ky, 17, 16, 0, Math.PI, 0); x.lineTo(kx + 17, ky + 2); x.lineTo(kx - 17, ky + 2); x.closePath(); x.fill();
  x.fillStyle = "#c83a1a"; x.beginPath(); x.ellipse(kx, ky, 13, 12, 0, Math.PI, 0); x.closePath(); x.fill();
  x.fillStyle = "#ffa02a"; x.beginPath(); x.ellipse(kx, ky, 8, 6, 0, Math.PI, 0); x.closePath(); x.fill();
  x.fillStyle = "#3a3038"; for (const d of [-15, -8, 8, 15]) x.fillRect(kx + d - 2, ky - 1, 4, 3); // stones round its foot
}
// where the path crosses the lava river: a bridge of stone slabs, drawn over the path (from mapCache)
function mapLavaBridge(x) {
  const leg = LEG_PTS[ISLE_LEG0 + 2];
  const i = leg.reduce((best, q, k) => { const d = Math.min(...ISLE_RIVER.map(([a, b]) => Math.hypot(a - q[0], b - q[1]))); return d < best.d ? { d, k } : best; }, { d: 1e9, k: 0 }).k;
  const p = leg[i], q = leg[Math.min(leg.length - 1, i + 4)], o = leg[Math.max(0, i - 4)];
  x.save(); x.translate(p[0], p[1]); x.rotate(Math.atan2(q[1] - o[1], q[0] - o[0])); // along the path
  x.fillStyle = OL; x.fillRect(-26, -15, 52, 30);
  x.fillStyle = "#6e6260"; x.fillRect(-24, -13, 48, 26);
  x.fillStyle = "#8a7c78"; for (let k = -24; k < 24; k += 12) x.fillRect(k + 1, -12, 10, 24);
  x.fillStyle = "#4e4446"; x.fillRect(-26, -17, 52, 4); x.fillRect(-26, 13, 52, 4);
  x.restore();
}
function mapIsleFree(shore, px, py) {
  const inside = (() => { let c = false; for (let i = 0, j = shore.length - 1; i < shore.length; j = i++) { const [a, b] = shore[i], [cc, d] = shore[j]; if ((b > py) !== (d > py) && px < ((cc - a) * (py - b)) / (d - b) + a) c = !c; } return c; })();
  if (!inside || nearLine(shore, px, py, 34)) return false;
  if (((px - VOLCANO.x) / (VOLCANO.w + 50)) ** 2 + ((py - VOLCANO.y + 20) / 70) ** 2 < 1) return false;
  if (py < VOLCANO.y && Math.abs(px - VOLCANO.x) < VOLCANO.w) return false;
  if (LEG_PTS.slice(ISLE_LEG0 - 1).some((pts) => nearLine(pts, px, py, 30))) return false;
  if (MAP_NODES.some((n) => Math.hypot(n.x - px, n.y - 40 - py) < 80)) return false;
  if (nearLine(ISLE_RIVER, px, py, 40) || Math.hypot(px - 2470, py - 1300) < 70) return false; // the lava river and its rocks
  return true;
}
function mapPalm(x, px, py, k) {
  const lean = k < 0.25 ? -1 : 1;
  x.fillStyle = "rgba(0,0,0,.18)"; x.beginPath(); x.ellipse(px + 4, py + 2, 12, 4, 0, 0, Math.PI * 2); x.fill();
  x.strokeStyle = OL; x.lineWidth = 5; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px - 3 * lean, py - 16, px + 5 * lean, py - 30); x.stroke();
  x.strokeStyle = "#9a6a3a"; x.lineWidth = 3; x.stroke();
  x.fillStyle = "#2e7f30";
  for (const a of [-2.8, -2.2, -1.5, -0.9, -0.3, 0.3]) { x.beginPath(); x.ellipse(px + 5 * lean + Math.cos(a) * 10, py - 30 + Math.sin(a) * 5 + 2, 11, 3, a, 0, Math.PI * 2); x.fill(); }
  x.fillStyle = "#5a3a1a"; x.fillRect(Math.round(px + 5 * lean) - 2, py - 28, 4, 3);
}
function mapJungleTree(x, px, py, k) {
  x.fillStyle = "rgba(0,0,0,.18)"; x.beginPath(); x.ellipse(px + 3, py + 2, 14, 5, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = OL; x.fillRect(px - 3, py - 14, 6, 15); x.fillStyle = "#6a4426"; x.fillRect(px - 2, py - 14, 4, 14);
  const r = 11 + k * 6;
  x.fillStyle = OL; x.beginPath(); x.arc(px, py - 18 - r * 0.4, r + 2, 0, Math.PI * 2); x.fill();
  x.fillStyle = "#1f7a3a"; x.beginPath(); x.arc(px, py - 18 - r * 0.4, r, 0, Math.PI * 2); x.fill();
  x.fillStyle = "#2f9a48"; x.beginPath(); x.arc(px - 3, py - 21 - r * 0.4, r * 0.6, 0, Math.PI * 2); x.fill();
  if (k > 0.85) { x.fillStyle = "#ff5a7a"; x.fillRect(px + 4, py - 22, 3, 3); x.fillRect(px - 7, py - 14 - r * 0.4, 3, 3); } // jungle flowers
}
// level 20, the jungle shore: a stilt hut with a palm-leaf roof by the beach, and a rope bridge of vines
function mapJungleShore(x, n) {
  const hx = n.x + 58, hy = n.y - 6;
  x.fillStyle = "#5a361c"; for (const k of [-14, 0, 14]) x.fillRect(hx + k - 2, hy - 18, 4, 20);
  x.fillStyle = OL; x.fillRect(hx - 20, hy - 34, 40, 18); x.fillStyle = "#b07a44"; x.fillRect(hx - 18, hy - 32, 36, 14);
  x.fillStyle = "#7a4a28"; for (let k = -18; k < 18; k += 6) x.fillRect(hx + k, hy - 32, 2, 14);
  x.fillStyle = "#3a2210"; x.fillRect(hx - 4, hy - 28, 8, 10);
  x.beginPath(); x.moveTo(hx - 28, hy - 32); x.lineTo(hx, hy - 54); x.lineTo(hx + 28, hy - 32); x.closePath(); x.fillStyle = "#c8a24a"; x.fill(); x.lineWidth = 2; x.strokeStyle = OL; x.stroke();
  x.strokeStyle = "#9a7a2a"; x.lineWidth = 1; for (let k = -20; k <= 20; k += 5) { x.beginPath(); x.moveTo(hx, hy - 52); x.lineTo(hx + k, hy - 33); x.stroke(); }
  mapPalm(x, n.x - 44, n.y - 6, 0.1);
  mapPalm(x, n.x - 58, n.y + 14, 0.4);
}
// level 21, the lava rivers: black rocks with glowing cracks beside the river, and a stone slab on the lava
function mapLavaRivers(x, n) {
  for (const [dx, dy, r] of [[44, -22, 14], [60, 2, 10], [-30, -26, 11]]) {
    x.fillStyle = OL; x.beginPath(); x.ellipse(n.x + dx, n.y + dy, r + 2, r * 0.7 + 2, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = "#3a3038"; x.beginPath(); x.ellipse(n.x + dx, n.y + dy, r, r * 0.7, 0, 0, Math.PI * 2); x.fill();
    x.strokeStyle = "#ff7a2a"; x.lineWidth = 1.5; x.beginPath(); x.moveTo(n.x + dx - r * 0.6, n.y + dy - 1); x.lineTo(n.x + dx, n.y + dy + 2); x.lineTo(n.x + dx + r * 0.5, n.y + dy - 3); x.stroke();
  }
}
// level 22, the crystal caverns: a cave mouth in a rock, with big crystals growing round it
function mapCrystalCaves(x, n) {
  const cx = n.x - 62, cy = n.y - 6;
  x.fillStyle = OL; x.beginPath(); x.ellipse(cx, cy, 34, 30, 0, Math.PI, 0); x.lineTo(cx + 34, cy + 4); x.lineTo(cx - 34, cy + 4); x.closePath(); x.fill();
  x.fillStyle = "#6a6478"; x.beginPath(); x.ellipse(cx, cy, 32, 28, 0, Math.PI, 0); x.lineTo(cx + 32, cy + 2); x.lineTo(cx - 32, cy + 2); x.closePath(); x.fill();
  x.fillStyle = "#4e4860"; x.beginPath(); x.ellipse(cx + 12, cy, 20, 24, 0, Math.PI * 1.5, 0); x.lineTo(cx + 12, cy + 2); x.closePath(); x.fill();
  x.fillStyle = "#140f1c"; x.beginPath(); x.ellipse(cx, cy + 2, 13, 15, 0, Math.PI, 0); x.closePath(); x.fill();
  for (const [dx, h, col] of [[-30, 22, "#7ae8ff"], [-22, 14, "#c08aff"], [26, 26, "#c08aff"], [34, 16, "#7ae8ff"], [n.x - cx + 44, 18, "#7ae8ff"]]) {
    const px = cx + dx, py = cy + 2;
    x.beginPath(); x.moveTo(px - 5, py); x.lineTo(px - 4, py - h * 0.7); x.lineTo(px, py - h); x.lineTo(px + 4, py - h * 0.7); x.lineTo(px + 5, py); x.closePath();
    x.fillStyle = col; x.fill(); x.lineWidth = 1.5; x.strokeStyle = OL; x.stroke();
    x.fillStyle = "rgba(255,255,255,.7)"; x.fillRect(px - 2, py - h * 0.7, 1, h * 0.5);
  }
}
// level 23, the fire temple: a stepped temple of red stone with a fire bowl on top
function mapFireTemple(x, n) {
  const tx = n.x - 66, ty = n.y - 2;
  for (let k = 0; k < 4; k++) {
    const w = 52 - k * 11, y = ty - k * 10;
    x.fillStyle = OL; x.fillRect(tx - w / 2 - 1, y - 11, w + 2, 12);
    x.fillStyle = k % 2 ? "#b05038" : "#c8604a"; x.fillRect(tx - w / 2, y - 10, w, 10);
    x.fillStyle = "#8a3a2a"; x.fillRect(tx + w / 2 - 8, y - 10, 8, 10);
    x.fillStyle = "#e08a6a"; x.fillRect(tx - w / 2, y - 10, w, 2);
  }
  x.fillStyle = "#3a1a14"; x.fillRect(tx - 5, ty - 10, 10, 10); // the door
  x.fillStyle = "#d8b040"; x.fillRect(tx - 7, ty - 12, 14, 2);
  x.fillStyle = OL; x.fillRect(tx - 6, ty - 46, 12, 6); x.fillStyle = "#6a5a4a"; x.fillRect(tx - 5, ty - 45, 10, 4); // the fire bowl (its fire flickers per frame)
}
// over the volcano: smoke, a glow in the crater and sparks, until the lava giant is beaten; then a little white steam and a rainbow
function drawVolcanoIsles(t) {
  const V = VOLCANO, top = V.y - V.h;
  if (!volcanoAsleep()) {
    const glow = 0.35 + Math.sin(t / 14) * 0.12;
    g.fillStyle = `rgba(255,120,40,${glow})`; g.beginPath(); g.ellipse(V.x, top - 4, 46, 16, 0, 0, Math.PI * 2); g.fill();
    for (let i = 0; i < 7; i++) { // dark smoke rising from the crater
      const k = ((t * 0.35 + i * 30) % 210) / 210;
      g.fillStyle = `rgba(70,60,66,${0.6 * (1 - k)})`; g.beginPath(); g.arc(V.x + Math.sin(i * 2 + t / 50) * 10 + k * 50, top - 10 - k * 120, 10 + k * 26, 0, Math.PI * 2); g.fill();
    }
    for (let i = 0; i < 4; i++) { // sparks
      const k = ((t + i * 23) % 60) / 60;
      g.fillStyle = k < 0.5 ? "#ffe07a" : "#ff7a2a"; g.fillRect(Math.round(V.x + (i - 1.5) * 12 * k * 2), Math.round(top - 6 - Math.sin(k * Math.PI) * 30), 2, 2);
    }
  } else {
    for (let i = 0; i < 4; i++) { // a wisp of white steam
      const k = ((t * 0.25 + i * 50) % 200) / 200;
      g.fillStyle = `rgba(255,255,255,${0.5 * (1 - k)})`; g.beginPath(); g.arc(V.x + k * 30, top - 8 - k * 70, 6 + k * 14, 0, Math.PI * 2); g.fill();
    }
    g.save(); g.globalAlpha = 0.45; g.lineWidth = 5; // a rainbow over the island
    ["#ff5a5a", "#ffb03a", "#ffe066", "#5ad06a", "#5aa8ff", "#a87aff"].forEach((c, i) => { g.strokeStyle = c; g.beginPath(); g.arc(V.x, V.y + 10, 300 - i * 5, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); });
    g.restore();
  }
  // the fire bowl on the temple and the lava river's glints
  const tp = MAP_NODES[29], fx = tp.x - 66, fy = tp.y - 48;
  g.fillStyle = "#ff7a2a"; g.beginPath(); g.moveTo(fx - 5, fy); g.quadraticCurveTo(fx - 4 + Math.sin(t / 5) * 2, fy - 10, fx, fy - 14 - Math.sin(t / 7) * 2); g.quadraticCurveTo(fx + 4, fy - 8, fx + 5, fy); g.closePath(); g.fill();
  g.fillStyle = "#ffe07a"; g.beginPath(); g.moveTo(fx - 2, fy); g.quadraticCurveTo(fx, fy - 8 - Math.sin(t / 6), fx + 2, fy); g.closePath(); g.fill();
  if (t % 50 < 25) { const c = MAP_NODES[28]; star(c.x - 92, c.y - 24, 2.5, "#e8fbff"); } // a crystal twinkles
}
// level 6: a red-and-white lighthouse on the beach, with a palm and a little shipwreck in the water
function mapBay(x, n) {
  const bx = n.x + 64, by = n.y - 10;
  x.fillStyle = "rgba(0,0,0,.18)"; x.beginPath(); x.ellipse(bx + 6, by + 4, 22, 6, 0, 0, Math.PI * 2); x.fill();
  // the tower, in red and white bands
  x.save(); x.beginPath(); x.moveTo(bx - 12, by); x.lineTo(bx - 8, by - 66); x.lineTo(bx + 8, by - 66); x.lineTo(bx + 12, by); x.closePath(); x.clip();
  for (let k = 0; k < 6; k++) { x.fillStyle = k % 2 ? "#ffffff" : "#d8403a"; x.fillRect(bx - 14, by - 66 + k * 11, 28, 11); }
  x.fillStyle = "rgba(0,0,0,.14)"; x.fillRect(bx + 3, by - 70, 12, 72);
  x.restore();
  x.beginPath(); x.moveTo(bx - 12, by); x.lineTo(bx - 8, by - 66); x.lineTo(bx + 8, by - 66); x.lineTo(bx + 12, by); x.closePath(); x.lineWidth = 2; x.strokeStyle = OL; x.stroke();
  // the lamp room and its roof
  x.fillStyle = "#3a3a4a"; x.fillRect(bx - 11, by - 70, 22, 4);
  x.fillStyle = "#626477"; x.fillRect(bx - 6, by - 80, 12, 10); x.strokeRect(bx - 6, by - 80, 12, 10);
  x.beginPath(); x.moveTo(bx - 9, by - 80); x.lineTo(bx, by - 90); x.lineTo(bx + 9, by - 80); x.closePath(); x.fillStyle = "#d8403a"; x.fill(); x.stroke();
  x.fillStyle = "#3a2210"; x.fillRect(bx - 3, by - 10, 6, 10);
  // a palm on the dune
  const px = n.x - 40, py = n.y - 8;
  x.strokeStyle = "#8a5a30"; x.lineWidth = 4; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px - 4, py - 22, px + 4, py - 40); x.stroke();
  x.fillStyle = "#3c9a3c";
  for (const a of [-2.7, -2.1, -1.2, -0.5, 0.2]) { x.beginPath(); x.ellipse(px + 4 + Math.cos(a) * 12, py - 40 + Math.sin(a) * 6, 13, 4, a, 0, Math.PI * 2); x.fill(); }
  // an old wreck in the sea
  const wx = COAST + 90, wy = 560;
  x.beginPath(); x.moveTo(wx - 30, wy - 10); x.lineTo(wx + 30, wy - 16); x.lineTo(wx + 20, wy + 4); x.lineTo(wx - 22, wy + 6); x.closePath();
  x.fillStyle = "#7a4a28"; x.fill(); x.lineWidth = 2; x.strokeStyle = OL; x.stroke();
  x.fillStyle = "#5a361c"; x.fillRect(wx - 2, wy - 44, 4, 32);
  x.fillStyle = "#efe2c8"; x.beginPath(); x.moveTo(wx + 2, wy - 42); x.lineTo(wx + 20, wy - 22); x.lineTo(wx + 2, wy - 20); x.closePath(); x.fill();
}

// ---------- walking on the map ----------
let MAPP = null; // Timmy on the map: the stop he is at, or the leg he walks on
let mapFlagNew = -1, mapFlagT = 0; // the level whose flag goes up now
function mapNodeOf(li) { return MAP_NODES.findIndex((n) => n.lv === li); }
const mapGateOpen = (n) => !n.gate || (n.gate.every((li) => save.best[li]) && (!n.tool || hasDivingGear())); // the diving dock opens with the diving gear
let mapNews = ""; // a line for the panel, e.g. that a gate just opened
let mapIntro = "";

function openMap(at) {
  mapIntro = "";
  if (at != null) save.at = at;
  if (!(save.at >= 0 && save.at < MAP_NODES.length)) save.at = 0;
  persist();
  if (!G || G.li !== 0) startLevel(0); // the forest's music and sounds play on the map
  const n = MAP_NODES[save.at];
  MAPP = { node: save.at, leg: -1, dir: 0, i: 0, x: n.x, y: n.y, px: n.x, py: n.y, face: 1, walk: 0, cx: 0, cy: 0, pcx: 0, pcy: 0 };
  const c = mapCam(); MAPP.cx = MAPP.pcx = c[0]; MAPP.cy = MAPP.pcy = c[1];
  setScreen("map");
  buildMapPanel();
  document.activeElement?.blur?.();
}

function mapCam() {
  const { vw, vh } = view();
  return [Math.max(0, Math.min(MW - vw, MAPP.x - vw / 2)), Math.max(0, Math.min(MH - vh, MAPP.y - vh * 0.55))];
}

// The old road still uses left/right; the new land has a four-way junction.
// Where no route is set, an arrow follows the path that really sets off that way (↑ up the coast, ↓ down to the dock).
const MAP_DIRS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
function mapHeading(node, other) { // which way the path from node to other sets off, as a unit vector
  const leg = MAP_EDGES.findIndex(([a, b]) => (a === node && b === other) || (b === node && a === other));
  if (leg < 0) return null;
  const pts = LEG_PTS[leg], fwd = MAP_EDGES[leg][0] === node, start = fwd ? pts[0] : pts[pts.length - 1];
  let far = start;
  for (let i = 0; i < pts.length; i++) { const q = pts[fwd ? i : pts.length - 1 - i]; far = q; if (Math.hypot(q[0] - start[0], q[1] - start[1]) > 60) break; }
  const dx = far[0] - start[0], dy = far[1] - start[1], d = Math.hypot(dx, dy) || 1;
  return [dx / d, dy / d];
}
function mapDestination(node, direction) {
  const routes = MAP_BRANCHES[node];
  let to = routes ? routes[direction] : direction === "left" ? node - 1 : direction === "right" ? node + 1 : undefined;
  if (to == null && MAP_DIRS[direction]) {
    const [ux, uy] = MAP_DIRS[direction];
    let best = -1, bestDot = 0.6; // within about 50° of the arrow
    for (const [a, b] of MAP_EDGES) {
      const other = a === node ? b : b === node ? a : -1;
      const h = other >= 0 ? mapHeading(node, other) : null;
      if (h && h[0] * ux + h[1] * uy > bestDot) { bestDot = h[0] * ux + h[1] * uy; best = other; }
    }
    if (best >= 0) to = best;
  }
  return to != null && to >= 0 && to < MAP_NODES.length ? to : undefined;
}
function mapGo(d) {
  if (MAPP.leg >= 0) return;
  const direction = d === 1 ? "right" : d === -1 ? "left" : d;
  const to = mapDestination(MAPP.node, direction);
  if (to == null) return;
  const here = MAP_NODES[MAPP.node];
  if (to > MAPP.node && !mapGateOpen(here)) { // the gate is shut: a rattle, and the panel says why
    if (!MAPP.bump) { SFX.locked(); MAPP.bump = 30; }
    return;
  }
  mapNews = "";
  mapIntro = "";
  const leg = MAP_EDGES.findIndex(([a, b]) => (a === MAPP.node && b === to) || (b === MAPP.node && a === to));
  if (leg < 0) return;
  const dir = MAP_EDGES[leg][0] === MAPP.node ? 1 : -1;
  Object.assign(MAPP, { leg, dir, i: dir > 0 ? 0 : LEG_PTS[leg].length - 1, from: MAPP.node, node: -1, target: to });
  SFX.tool();
  buildMapPanel();
}

function stepMap() {
  const m = MAPP;
  m.px = m.x; m.py = m.y; m.pcx = m.cx; m.pcy = m.cy;
  if (mapFlagT > 0) mapFlagT--;
  if (m.bump > 0) m.bump--;
  // standing still at a stop, Timmy sits down after a while, takes out his phone, takes photos, waves and falls asleep, as in the game (P.idle, idlePose())
  m.idle = m.leg < 0 && !Object.values(held).some(Boolean) ? (m.idle || 0) + 1 : 0;
  if (typeof idleSound === "function") idleSound(m.idle); // an older cached game.js has none
  if (m.leg < 0) {
    if (edges.up) mapGo("up");
    else if (edges.down) mapGo("down");
    else if (held.right) mapGo(1);
    else if (held.left) mapGo(-1);
    else if (edges.jump || edges.act) mapEnter();
  }
  if (m.leg >= 0) {
    const pts = LEG_PTS[m.leg];
    let left = 3; // pixels per step
    while (left > 0 && m.leg >= 0) {
      const j = m.i + m.dir;
      if (j < 0 || j >= pts.length) { // arrived
        m.node = m.target; m.leg = -1; save.at = m.node; persist();
        const n = MAP_NODES[m.node]; m.x = n.x; m.y = n.y;
        const from = MAP_NODES[m.from];
        if (from?.gate && mapGateOpen(from)) {
          if (from.to === 5 && n.lv === 19) mapIntro = T("🌋 Warm sand, parrots in the palms, and a smell of smoke. Up on the island, the volcano rumbles.", "🌋 Warm zand, papegaaien in de palmen en een geur van rook. Boven op het eiland rommelt de vulkaan.");
          else if (from.to === 5 && n.lv === 23) mapIntro = T("🔥 The ground trembles. Somewhere in the heart of the volcano, something huge is waking up.", "🔥 De grond trilt. Ergens in het hart van de vulkaan wordt iets enorms wakker.");
          else if (from.to === 4 && n.lv === 15) mapIntro = T("🫧 Bubbles rise all around, and the water grows warmer the deeper you go. Somewhere down there something big is grumbling.", "🫧 Overal stijgen belletjes op, en hoe dieper, hoe warmer het water. Ergens daar beneden bromt iets groots.");
          else if (from.to === 3 && n.lv === 11) mapIntro = T("🍭 The air smells of sugar, but the ground trembles here too. Somewhere far off, a cracked bell tinkles.", "🍭 De lucht ruikt naar suiker, maar ook hier trilt de grond. Ergens in de verte tinkelt een gebarsten klokje.");
          else if (from.to === 2 && n.junction) mapIntro = T("🍂 Star marks emerge through the mist, lit by the lighthouse beam. Paths lead into the Amber Lands.", "🍂 Stertekens verschijnen in de mist, verlicht door de vuurtoren. Paden leiden de Amberlanden in.");
          else if (!from.to && n.lv === 4) mapIntro = T("🌬️ Windmills turn above the hills. Somewhere beyond them stands the lighthouse.", "🌬️ Windmolens draaien boven de heuvels. Ergens daarachter staat de vuurtoren.");
        }
        buildMapPanel();
        break;
      }
      const [a, b] = pts[j], dd = Math.hypot(a - m.x, b - m.y);
      if (dd <= left) { left -= dd; m.x = a; m.y = b; m.i = j; }
      else { m.x += ((a - m.x) / dd) * left; m.y += ((b - m.y) / dd) * left; left = 0; }
      if (Math.abs(a - m.px) > 0.2) m.face = a > m.px ? 1 : -1;
    }
    m.walk++;
  }
  const [tx, ty] = mapCam();
  m.cx += (tx - m.cx) * 0.12; m.cy += (ty - m.cy) * 0.12;
  for (const p of parts) { p.x += p.vx; p.y += p.vy; p.vy += 0.15; p.t--; }
  for (let i = parts.length - 1; i >= 0; i--) if (parts[i].t <= 0) parts.splice(i, 1);
  for (const k in edges) edges[k] = false;
}

function mapEnter() {
  const n = MAP_NODES[MAPP.node];
  if (!n || n.lv == null) return;
  unlockAudio();
  play(n.lv);
}

// ---------- drawing ----------
function drawMap(alpha) {
  const { vw, vh } = view(), m = MAPP, t = tick;
  const cx = Math.round(m.pcx + (m.cx - m.pcx) * alpha), cy = Math.round(m.pcy + (m.cy - m.pcy) * alpha);
  g.fillStyle = "#5cb848"; g.fillRect(0, 0, vw, vh);
  g.drawImage(mapCache(), -cx, -cy);
  g.save(); g.translate(-cx, -cy);
  // glints on the water
  for (let i = 0; i < 18; i++) {
    const p = i < 10 ? RIVER_PTS[(i * 37 + Math.floor(t / 40) * 3) % RIVER_PTS.length] : [MAP_LAKE.x + (hash(i, 41) - 0.5) * MAP_LAKE.rx * 1.4, MAP_LAKE.y + (hash(i, 42) - 0.5) * MAP_LAKE.ry * 1.2];
    if ((t + i * 13) % 90 < 45) { g.fillStyle = "#d8f2ff"; g.fillRect(Math.round(p[0]) - 2, Math.round(p[1]), 5, 1); }
  }
  drawMapLandmarks(t);
  // a flag at every finished level; the newest goes up with a sparkle
  MAP_NODES.forEach((n, ni) => {
    if (n.lv == null) return;
    if (save.best[n.lv]) drawMapFlag(n.x + 24, n.y + 2, t, n.lv === mapFlagNew ? 1 - mapFlagT / 60 : 1);
    else mapSign(n.x + 24, n.y, n.lv + 1);
  });
  for (const n of MAP_NODES) if (n.gate) drawMapGate(n, t, m.node >= 0 && MAP_NODES[m.node] === n ? m.bump : 0);
  // Timmy, drawn with the game's own drawing of him
  const tx = m.px + (m.x - m.px) * alpha, ty = m.py + (m.y - m.py) * alpha;
  g.fillStyle = "rgba(0,0,0,.25)"; g.beginPath(); g.ellipse(tx, ty + 2, 12, 4, 0, 0, Math.PI * 2); g.fill();
  const keep = P;
  P = { x: tx - 11, y: ty - 40, px: tx - 11, py: ty - 40, w: 22, h: 40, vx: m.leg >= 0 ? m.face * 2 : 0, vy: 0, onGround: true, face: m.face, walk: m.walk * 1.6, idle: m.leg >= 0 ? 0 : m.idle || 0, inv: 0, slide: 0, climb: false, glide: false, hook: null, tilt: 0 };
  drawPlayer(P.x, P.y, t);
  P = keep;
  // a bouncing arrow over a level you can enter
  const here = MAP_NODES[m.node];
  if (m.leg < 0 && here && here.lv != null) {
    const ay = here.y - 58 + Math.sin(t / 8) * 3;
    g.fillStyle = OL; g.beginPath(); g.moveTo(here.x - 8, ay); g.lineTo(here.x + 8, ay); g.lineTo(here.x, ay + 9); g.closePath(); g.fill();
    g.fillStyle = "#ffd24a"; g.beginPath(); g.moveTo(here.x - 6, ay + 1); g.lineTo(here.x + 6, ay + 1); g.lineTo(here.x, ay + 7); g.closePath(); g.fill();
  }
  for (const p of parts) { g.globalAlpha = Math.min(1, p.t / 20); g.fillStyle = p.col; g.fillRect(Math.round(p.x) - 2, Math.round(p.y) - 2, 4, 4); }
  g.globalAlpha = 1;
  g.restore();
  present();
}

function drawMapLandmarks(t) {
  if (starMapDone()) { // the amber star marks form a map: a little constellation twinkles over the observatory
    const o = MAP_NODES[mapNodeOf(9)], pts = [[-122, -30], [-104, -52], [-80, -42], [-62, -64], [-44, -40]];
    g.strokeStyle = "rgba(255,236,170,.7)"; g.lineWidth = 1.5; g.beginPath();
    pts.forEach(([dx, dy], i) => i ? g.lineTo(o.x + dx, o.y + dy) : g.moveTo(o.x + dx, o.y + dy)); g.stroke();
    pts.forEach(([dx, dy], i) => star(o.x + dx, o.y + dy, (t + i * 23) % 90 < 45 ? 4 : 3, "#ffe7a0"));
  }
  if (HAS_SEA_REALM) { // the sea monster peeks out of its lair, bobbing, until the Underwater Realm is done
    const lair = MAP_NODES[24], mx = lair.x + 86, my = lair.y - 4 + Math.sin(t / 20) * 2;
    if (!seaMonsterGone()) {
      g.fillStyle = OL; g.beginPath(); g.ellipse(mx, my, 14, 10, 0, Math.PI, 0); g.fill();
      g.fillStyle = "#3aa08a"; g.beginPath(); g.ellipse(mx, my, 12, 8, 0, Math.PI, 0); g.fill();
      g.fillStyle = "#fff"; g.fillRect(Math.round(mx - 6), Math.round(my - 6), 4, 4); g.fillRect(Math.round(mx + 2), Math.round(my - 6), 4, 4);
      g.fillStyle = OL; g.fillRect(Math.round(mx - 4), Math.round(my - 5), 2, 2); g.fillRect(Math.round(mx + 4), Math.round(my - 5), 2, 2);
      g.fillStyle = "#fffbb0"; g.beginPath(); g.arc(mx + 10, my - 16 + Math.sin(t / 9), 2.5, 0, Math.PI * 2); g.fill(); // its lure
      g.strokeStyle = "#3aa08a"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(mx + 4, my - 7); g.quadraticCurveTo(mx + 8, my - 18, mx + 10, my - 16); g.stroke();
    } else if (t % 120 < 60) star(mx, my - 8, 3, "#9af0e0");
    for (let i = 0; i < 4; i++) { // bubbles rising over the realm
      const k = (t * 0.4 + i * 37) % 60;
      g.fillStyle = "rgba(228,246,255,.8)"; g.beginPath(); g.arc(2280 + i * 90 + Math.sin((t + i * 20) / 15) * 3, 1000 - (i % 2) * 90 - k, 1.5, 0, Math.PI * 2); g.fill();
    }
  }
  const mine = MAP_NODES[3], mill = MAP_NODES[6], factory = MAP_NODES[8], bay = MAP_NODES[7];
  // A lantern outside the mine.
  const lx = mine.x - 29, ly = mine.y - 62;
  g.fillStyle = OL; g.fillRect(lx - 5, ly - 7, 10, 14);
  g.fillStyle = save.best[2] ? "#ffe078" : "#59606a"; g.fillRect(lx - 3, ly - 5, 6, 9);
  if (save.best[2]) { g.fillStyle = "rgba(255,224,120,.25)"; g.beginPath(); g.arc(lx, ly, 11, 0, Math.PI * 2); g.fill(); }

  // The sails stand still until the cloud isles are completed.
  g.save(); g.translate(mill.x, mill.y - 54); g.rotate(save.best[4] ? t / 90 : 0);
  for (let i = 0; i < 4; i++) {
    g.rotate(Math.PI / 2);
    g.fillStyle = OL; g.fillRect(-2, -38, 4, 38);
    g.fillStyle = "#eee1c6"; g.fillRect(2, -36, 10, 22);
    g.strokeStyle = "#805a3b"; g.lineWidth = 1; g.strokeRect(2, -36, 10, 22);
    for (let y = -31; y < -14; y += 6) { g.beginPath(); g.moveTo(2, y); g.lineTo(12, y); g.stroke(); }
  }
  g.fillStyle = "#805a3b"; g.beginPath(); g.arc(0, 0, 4, 0, Math.PI * 2); g.fill();
  g.restore();

  // The factory cog starts turning when its level is finished.
  g.save(); g.translate(factory.x - 54, factory.y - 36); g.rotate(save.best[6] ? t / 60 : 0);
  g.fillStyle = "#9aa4b8"; g.strokeStyle = OL; g.lineWidth = 2; g.beginPath();
  for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, r = i % 2 ? 7 : 9; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  g.closePath(); g.fill(); g.stroke();
  g.fillStyle = OL; g.beginPath(); g.arc(0, 0, 2.5, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#e8e2d0"; g.fillRect(3, -1, 3, 2);
  g.restore();

  // The lighthouse story is complete after the original seven levels.
  if (lighthouseRestored()) {
    const bx = bay.x + 64, by = bay.y - 85;
    g.save(); g.translate(bx, by); g.rotate(Math.sin(t / 70) * 0.25);
    g.fillStyle = "rgba(255,235,150,.32)"; g.beginPath(); g.moveTo(0, 0); g.lineTo(-110, -22); g.lineTo(-110, 22); g.closePath(); g.fill();
    g.restore();
    g.fillStyle = "#ffe066"; g.fillRect(bx - 5, by - 4, 10, 8);
    g.fillStyle = "#fff8c4"; g.fillRect(bx - 2, by - 3, 4, 6);
  }
  if (sugarBellRings()) drawSugarBell(t);
  if (HAS_VOLCANO_ISLES) drawVolcanoIsles(t);
}

// the sugar bell: once all four sweet levels are done, it swings over the last stop and chimes in light
function drawSugarBell(t) {
  const n = MAP_NODES[19], bx = n.x - 4, by = n.y - 104;
  g.save(); g.translate(bx, by); g.rotate(Math.sin(t / 22) * 0.3);
  g.fillStyle = OL; g.fillRect(-1, -10, 2, 10);
  g.beginPath(); g.moveTo(-12, 14); g.quadraticCurveTo(-12, -2, 0, -3); g.quadraticCurveTo(12, -2, 12, 14); g.closePath(); g.fill();
  g.fillStyle = "#ffd24a"; g.beginPath(); g.moveTo(-10, 12); g.quadraticCurveTo(-10, 0, 0, -1); g.quadraticCurveTo(10, 0, 10, 12); g.closePath(); g.fill();
  g.fillStyle = "#fff2b0"; g.fillRect(-6, 2, 2, 7);
  g.fillStyle = OL; g.beginPath(); g.arc(0, 15, 3, 0, Math.PI * 2); g.fill();
  g.restore();
  if (t % 60 < 12) { star(bx - 18, by - 4, 3, "#fff"); star(bx + 18, by + 2, 3, "#fff"); }
}
function drawMapFlag(x, y, t, up) {
  const top = y - 44;
  g.fillStyle = OL; g.fillRect(x - 1, top - 1, 4, 46);
  g.fillStyle = "#e8e2d0"; g.fillRect(x, top, 2, 44);
  g.fillStyle = "#ffd24a"; g.beginPath(); g.arc(x + 1, top - 2, 3, 0, Math.PI * 2); g.fill();
  const fy = top + 2 + Math.round((1 - up) * 30);
  g.beginPath(); g.moveTo(x + 2, fy);
  for (let k = 0; k <= 20; k += 2) g.lineTo(x + 2 + k, fy + Math.sin(t / 7 + k / 4) * 2);
  for (let k = 20; k >= 0; k -= 2) g.lineTo(x + 2 + k, fy + 12 + Math.sin(t / 7 + k / 4) * 2);
  g.closePath(); g.fillStyle = "#3fbf5a"; g.fill(); g.lineWidth = 1.5; g.strokeStyle = OL; g.stroke();
  g.fillStyle = "#ffffff"; g.font = "bold 9px sans-serif"; g.fillText("✓", x + 8, fy + 10 + Math.sin(t / 7 + 1.5) * 2);
}
// the gate at the bridge: shut, with a lamp per level to finish (lit when its flag is up), or swung open
function drawMapGate(n, t, bump) {
  const gx = n.x + 22, gy = n.y + 6, open = mapGateOpen(n), sh = bump ? Math.round(Math.sin(bump) * 2) : 0;
  // a stone post
  g.fillStyle = OL; g.fillRect(gx - 4, gy - 46, 10, 48); g.fillRect(gx - 4, gy - 4 - 2, 10, 4);
  g.fillStyle = "#b8b0a0"; g.fillRect(gx - 3, gy - 45, 8, 46); g.fillStyle = "#d8d0c0"; g.fillRect(gx - 3, gy - 45, 8, 3);
  const lamps = n.gate.length;
  n.gate.forEach((li, i) => { // a little lamp per level on this side: lit when it is done
    const lx = gx + 1, ly = gy - 40 + i * 9, on = !!save.best[li];
    g.fillStyle = OL; g.beginPath(); g.arc(lx, ly, 3.5, 0, Math.PI * 2); g.fill();
    g.fillStyle = on ? (Math.sin(t / 10 + i) > 0 ? "#ffe066" : "#ffd23f") : "#5a5466"; g.beginPath(); g.arc(lx, ly, 2.5, 0, Math.PI * 2); g.fill();
  });
  if (open) { // the gate stands open against the bridge rail
    g.fillStyle = OL; g.fillRect(gx + 6, gy - 30, 22, 4); g.fillRect(gx + 6, gy - 12, 22, 4);
    g.fillStyle = "#8a5a2a"; g.fillRect(gx + 7, gy - 29, 20, 2); g.fillRect(gx + 7, gy - 11, 20, 2);
    if (lamps && t % 80 < 10) star(gx + 1, gy - 50, 3, "#fff");
  } else { // shut across the path, with a padlock
    const x0 = gx + 6 + sh;
    g.fillStyle = OL; g.fillRect(x0, gy - 34, 5, 36); g.fillRect(x0 + 1, gy - 32, 30, 32); g.fillRect(x0 + 28, gy - 34, 5, 36);
    g.fillStyle = "#9a6a3a"; for (let k = 0; k < 4; k++) g.fillRect(x0 + 3 + k * 7, gy - 30, 5, 28);
    g.fillStyle = "#6a4426"; g.fillRect(x0 + 2, gy - 24, 28, 3); g.fillRect(x0 + 2, gy - 10, 28, 3);
    g.fillStyle = OL; g.fillRect(x0 + 11, gy - 22, 10, 9); g.fillStyle = "#e8c040"; g.fillRect(x0 + 12, gy - 21, 8, 7);
    g.strokeStyle = OL; g.lineWidth = 2; g.beginPath(); g.arc(x0 + 16, gy - 22, 3, Math.PI, 0); g.stroke();
  }
}

// a wooden sign with the level number, at a level not finished yet
function mapSign(x, y, num) {
  g.fillStyle = "#6a4426"; g.fillRect(x, y - 22, 3, 22);
  rr(g, x - 8, y - 34, 19, 14, 3); outlined(g, "#c8924e", 1.5);
  g.fillStyle = OL; g.font = "bold 10px sans-serif"; g.textAlign = "center"; g.fillText(String(num), x + 1.5, y - 23); g.textAlign = "left";
}

// ---------- the panel at the bottom: where you are, your best score, and buttons ----------
function mapGateName(n) {
  if (n.to === 5) return n.fire ? T("The fire gate", "De vuurpoort") : T("The black beach", "Het zwarte strand");
  return n.to === 4 ? T("The diving dock", "De duiksteiger") : n.to === 3 ? T("The candy-cane gate", "De zuurstokpoort") : n.to === 2 ? T("The sea crossing", "De zeeoversteek") : T("The old bridge", "De oude brug");
}
function buildMapPanel() {
  const m = MAPP, n = MAP_NODES[m.node];
  let name, info, regionText, storyText;
  if (m.leg >= 0) {
    const to = MAP_NODES[m.target];
    name = to.gate ? mapGateName(to) : to.junction ? T("The amber crossroads", "Het amberkruispunt") : to.lv == null ? T("Timmy's home", "Het huis van Timmy") : `${to.lv + 1} · ${LEVELS[to.lv].name}`;
    info = T("On the way…", "Onderweg…");
    regionText = to.lv == null ? to.gate ? mapRegionTransition(to) : to.junction ? MAP_REGIONS[2].name : MAP_REGIONS[0].name : mapRegionForLevel(to.lv).name;
    storyText = to.lv == null && to.gate
      ? to.to === 5 ? to.fire ? T("The fire gate leads up the volcano, to its glowing heart.", "De vuurpoort leidt de vulkaan op, naar zijn gloeiende hart.") : T("Past the monster's lair, the sea grows warm: the Volcano Isles lie ahead.", "Voorbij het hol van het monster wordt de zee warm: daar liggen de Vulkaaneilanden.")
      : to.to === 4 ? T("From the dock by the lighthouse you dive into the Underwater Realm.", "Vanaf de steiger bij de vuurtoren duik je het Onderwaterrijk in.") : to.to === 3 ? T("Beyond the chocolate river lie the sweet lands.", "Voorbij de chocoladerivier liggen de zoete landen.") : to.to === 2 ? T("Beyond the sea crossing lie the amber lands.", "Voorbij de zeeoversteek liggen de amberlanden.") : T("The old bridge is the way east to the windy highlands.", "De oude brug is de weg naar het oosten, naar de winderige hooglanden.")
      : to.junction ? T("Paths lead into the amber lands.", "Paden leiden de amberlanden in.")
      : to.lv == null
        ? homeStory()
        : LEVELS[to.lv].story;
  } else if (n.gate) {
    const done = n.gate.filter((li) => save.best[li]).length;
    name = mapGateName(n);
    regionText = mapRegionTransition(n);
    storyText = n.to === 5 ? n.fire ? T("Deep inside the volcano the lava giant has woken, and its rumbling sends ash storms over the sea. Finish the four isles to open the fire gate.", "Diep in de vulkaan is de lavareus wakker geworden, en zijn gerommel stuurt asstormen over de zee. Haal de vier eilandlevels om de vuurpoort te openen.")
      : T("Out of the warm sea rise the Volcano Isles, where the star map ends. In their middle the volcano rumbles: this is where the ash storms come from.", "Uit de warme zee rijzen de Vulkaaneilanden op, waar de sterrenkaart eindigt. In het midden rommelt de vulkaan: hier komen de asstormen vandaan.")
      : n.tool ? T("The star map's trail goes on under the sea. Below the lighthouse lies the Underwater Realm: a coral reef, a sunken city, a deep trench and the lair of a grumpy sea monster.", "Het spoor van de sterrenkaart gaat verder onder zee. Onder de vuurtoren ligt het Onderwaterrijk: een koraalrif, een verzonken stad, een diepe trog en het hol van een chagrijnig zeemonster.")
      : T("Raise every flag on this side to open the road east.", "Haal alle levels aan deze kant om de weg naar het oosten te openen.");
    info = n.tool ? mapGateOpen(n)
      ? T("🤿 Diving gear on: dive in! Walk on to the Underwater Realm.", "🤿 Duikspullen aan: duik erin! Loop verder naar het Onderwaterrijk.")
      : T("🤿 You need diving gear to go under the sea. Look for it in the Reedwater Marsh, near the big bog toad.", "🤿 Je hebt duikspullen nodig om onder zee te gaan. Zoek ze in het Rietwatermoeras, bij de grote moeraspad.")
      : mapGateOpen(n)
      ? n.to === 5 ? n.fire ? T("The fire gate is open! Climb the volcano and face the lava giant.", "De vuurpoort is open! Beklim de vulkaan en versla de lavareus.") : T("The way is open! Walk on to the Volcano Isles.", "De weg is open! Loop verder naar de Vulkaaneilanden.")
      : n.to === 3 ? T("The gate is open! Over the chocolate river lie the sweet lands.", "De poort is open! Over de chocoladerivier liggen de zoete landen.") : n.to === 2 ? T("The gate is open! Across the sea lie the amber lands.", "De poort is open! Over zee liggen de amberlanden.") : T("The gate is open! Over the bridge lie the windy highlands.", "De poort is open! Over de brug liggen de winderige hooglanden.")
      : T(`The gate opens when every level on this side has its flag: 🚩 ${done}/${n.gate.length}`, `De poort gaat open als elk level aan deze kant een vlag heeft: 🚩 ${done}/${n.gate.length}`);
  } else if (n.junction) {
    name = T("The amber crossroads", "Het amberkruispunt");
    regionText = MAP_REGIONS[2].name;
    storyText = HAS_AMBER_MARSH
      ? T("Paths lead to the forest, the observatory and the ruins; beyond the ruins lie the marshes.", "Paden leiden naar het bos, de sterrenwacht en de ruïnes; voorbij de ruïnes ligt het moeras.")
      : T("Three paths lead to the forest, the ruins and the observatory.", "Drie paden leiden naar het bos, de ruïnes en de sterrenwacht.");
    info = T("Choose a path with the arrow keys.", "Kies een pad met de pijltjestoetsen.");
  } else if (n.lv == null) {
    name = T("Timmy's home", "Het huis van Timmy");
    regionText = MAP_REGIONS[0].name;
    storyText = homeStory();
    info = T("Walk along the path (← →) to a level. You can play them in any order; the gate at the bridge opens when all of them are done.", "Loop over het pad (← →) naar een level. Je mag ze in elke volgorde spelen; de poort bij de brug gaat open als ze allemaal gehaald zijn.");
    if (typeof scoreLine === "function") info = `${scoreLine()} · ${info}`; // the total of everything found so far (ending.js)
  } else {
    const li = n.lv, best = save.best[li], tot = levelTotals(li), tl = mapLevelTool(li);
    name = `${li + 1} · ${LEVELS[li].name}`;
    regionText = mapRegionForLevel(li).name;
    storyText = LEVELS[li].story;
    info = best ? `🚩 ${T("Done", "Gehaald")} · 💎 ${Math.min(best.gems, tot.gems)}/${tot.gems}` + (tot.secrets ? ` · ✨ ${Math.min(best.secrets || 0, tot.secrets)}/${tot.secrets}` : "")
      : `${T("Not played yet", "Nog niet gespeeld")} · 💎 ${tot.gems}` + (tot.secrets ? ` · ✨ ${tot.secrets}` : "");
    if (tl && !(tl === "dive" && hasDivingGear())) info += ` · ${T("to find:", "te vinden:")} ${TOOLS[tl]?.icon || "🧰"}`; // a cached game.js one version older may not know the tool
  }
  const place = m.leg >= 0 ? MAP_NODES[m.target] : n;
  if (lighthouseRestored()) {
    if (place.lv === 4) storyText = T("The windmill turns, and the lighthouse shines again to the east.", "De windmolen draait en de vuurtoren schijnt weer in het oosten.");
    else if (place.lv === 5) storyText = T("With its new lens, the lighthouse shines over the land again.", "Met zijn nieuwe lens schijnt de vuurtoren weer over het land.");
    else if (place.lv === 6) storyText = T("The toy makers' spare lens lights the lighthouse once more.", "De reservelens van de speelgoedmakers laat de vuurtoren weer schijnen.");
  }
  if (volcanoAsleep() && place.lv != null && place.lv >= 19) storyText = T("The lava giant sleeps again and the ash storms are over. A rainbow hangs over the isles, and the lighthouse shines over every land.", "De lavareus slaapt weer en de asstormen zijn voorbij. Een regenboog hangt over de eilanden, en de vuurtoren schijnt over elk land.");
  else if (seaMonsterGone() && place.lv != null && place.lv >= 15 && place.lv <= 18) storyText = T("The sea monster has swum off to the cool far ocean, and the way south to the Volcano Isles is open.", "Het zeemonster is naar de koele verre oceaan gezwommen, en de weg naar het zuiden, naar de Vulkaaneilanden, is open.");
  else if (sugarBellRings() && place.lv != null && place.lv >= 11 && place.lv <= 14) storyText = T("The sugar bell rings over the sweet lands, and every lost toy finds its way home. Its chime carries far out over the sea.", "De suikerklok luidt over de zoete landen, en elk verdwaald speeltje vindt de weg naar huis. Zijn klank draagt ver over de zee.");
  else if (starMapDone() && place.lv != null && place.lv >= 7 && place.lv <= 10) storyText = T("The star map is complete: its trail leads over the chocolate river, under the sea, to a smoking volcano far in the south.", "De sterrenkaart is compleet: het spoor gaat over de chocoladerivier, onder de zee door, naar een rokende vulkaan ver in het zuiden.");
  if (mapNews && m.leg < 0) info = `${mapNews} ${info}`;
  if (mapIntro && m.leg < 0) info = `${mapIntro} ${info}`;
  $("mapName").textContent = name;
  $("mapInfo").textContent = info;
  const region = $("mapRegion"), story = $("mapStory");
  if (region) region.textContent = regionText;
  if (story) story.textContent = storyText;
  const pb = $("mapPlay");
  const home = m.leg < 0 && n && n.lv == null && !n.gate && !n.junction && typeof openIntro === "function";
  pb.textContent = home ? T("🎬 Intro", "🎬 Intro") : T("▶ Play", "▶ Spelen");
  pb.disabled = !(m.leg < 0 && n && (n.lv != null || home));
  pb.onclick = () => { if (home) { unlockAudio(); openIntro(() => openMap(MAPP.node)); } else mapEnter(); }; // at home: watch the intro again
  const eb = $("mapEnd"); // at home, once the volcano sleeps: watch the end scene again
  if (eb) {
    eb.hidden = !(home && volcanoAsleep() && typeof openEnding === "function");
    eb.textContent = T("🎬 The end", "🎬 Einde");
    eb.onclick = () => { unlockAudio(); const at = MAPP.node; openEnding(() => showEndScore(() => openMap(at))); };
  }
  $("mapPrev").setAttribute("aria-label", T("Walk back", "Terug lopen"));
  $("mapNext").setAttribute("aria-label", T("Walk on", "Verder lopen"));
  $("mapPrev").disabled = m.leg >= 0 || mapDestination(m.node, "left") == null;
  $("mapNext").disabled = m.leg >= 0 || mapDestination(m.node, "right") == null;
  $("mapPrev").onclick = () => mapGo(-1);
  $("mapNext").onclick = () => mapGo(1);
  for (const [id, direction, label] of [["mapUp", "up", T("Walk north", "Naar boven lopen")], ["mapDown", "down", T("Walk south", "Naar beneden lopen")]]) {
    const button = $(id);
    if (button) {
      button.hidden = !(m.leg < 0 && mapDestination(m.node, direction) != null);
      button.setAttribute("aria-label", label);
      button.onclick = () => mapGo(direction);
    }
  }
  $("mapMenu").textContent = T("☰ Menu", "☰ Menu");
  $("mapMenu").onclick = toTitle;
  $("mapHint").textContent = T("← ↑ ↓ → walk · Enter / jump: play · Esc: menu", "← ↑ ↓ → lopen · Enter / springen: spelen · Esc: menu");
}
// the tool found in a level (u, h or l in one of its maps)
function mapLevelTool(li) {
  const letters = { u: "umbrella", h: "hook", l: "lamp", d: "dive" };
  for (const room of Object.values(LEVELS[li].rooms)) for (const row of room.map) for (const c of row) if (letters[c]) return letters[c];
  return null;
}

// a finished level: back on the map at its entrance, and its flag goes up the first time
function mapAfterLevel(li, first) {
  const gate = MAP_NODES.find((n) => n.gate && n.gate.includes(li));
  mapNews = first && gate && mapGateOpen(gate) ? gate.to === 5
    ? gate.fire ? T("🔓 Rumble! The fire gate at the foot of the volcano is open.", "🔓 Gerommel! De vuurpoort aan de voet van de vulkaan is open.") : T("🌋 The sea monster has gone: the way to the Volcano Isles is open!", "🌋 Het zeemonster is weg: de weg naar de Vulkaaneilanden is open!")
    : gate.to === 3
    ? T("🔓 Clunk! The candy-cane gate is open.", "🔓 Klonk! De zuurstokpoort is open.")
    : gate.to === 2
    ? T("🔓 Clunk! The gate at the sea crossing is open.", "🔓 Klonk! De poort bij de zeeoversteek is open.")
    : T("🔓 Clunk! The gate at the old bridge is open.", "🔓 Klonk! De poort bij de oude brug is open.") : "";
  if (!mapNews && HAS_SEA_REALM && first && li === 10 && hasDivingGear()) mapNews = T("🤿 With the diving gear, the dock by the lighthouse is open: dive into the Underwater Realm!", "🤿 Met de duikspullen is de steiger bij de vuurtoren open: duik het Onderwaterrijk in!");
  openMap(mapNodeOf(li));
  if (mapNews) setTimeout(() => { if (mode === "map") { burst(gate.x + 38, gate.y - 20, "#ffe066", 22); SFX.unlock(); } }, 1700);
  if (first) {
    mapFlagNew = li; mapFlagT = 60;
    const n = MAP_NODES[mapNodeOf(li)];
    setTimeout(() => { if (mode === "map") { burst(n.x + 34, n.y - 40, "#ffd24a", 16); SFX.secret(); } }, 900);
  }
}
// @license-end
