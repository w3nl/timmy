// Tiny Chicken: all drawing, in code (no images). Like Timmy, the game is drawn 1:1 into a small buffer (`buf`) and
// scaled up by a whole number with nearest-neighbour (present()), so every pixel is crisp and chunky. Texts and speech
// bubbles are drawn after that on the full-size canvas, so they stay sharp (drawOverlay()).
const cv = document.getElementById("game");
const out = cv.getContext("2d");
const buf = document.createElement("canvas");
const b = buf.getContext("2d");
const VIEW_ROWS = 13;
let scale = 3;

function view() { return { vw: buf.width, vh: buf.height }; }

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.round(innerWidth * dpr);
  cv.height = Math.round(innerHeight * dpr);
  let s = cv.height / (VIEW_ROWS * TS);
  const whole = Math.max(1, Math.round(s));
  if (Math.abs(whole - s) / s < 0.18) s = whole;
  s = Math.max(0.5, Math.min(s, cv.width / (18 * TS))); // at least 18 columns wide
  scale = s;
  buf.width = Math.ceil(cv.width / s);
  buf.height = Math.ceil(cv.height / s);
  skyCache = null;
  if (P) snapCam();
}

function hash(x, y, s = 0) {
  let h = (x * 374761393 + y * 668265263 + s * 2246822519) ^ 0x5bd1e995;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// ---------- pixel helpers: R() fills a rectangle; outlined() draws a sprite with a 1-pixel ink line round it ----------
let ctx = b, INK = null;
function R(x, y, w, h, c) { ctx.fillStyle = INK || c; ctx.fillRect(x, y, w, h); }
function outlined(fn, ink = "#7a3558") {
  INK = ink;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { ctx.save(); ctx.translate(dx, dy); fn(); ctx.restore(); }
  INK = null;
  fn();
}
function sprite(x, y, face, fn, ink, sx = 1, sy = 1) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(face * sx, sy);
  outlined(fn, ink);
  ctx.restore();
}
function heartPx(x, y, c, s = 1) {
  ctx.fillStyle = c;
  const rows = ["01010", "11111", "11111", "01110", "00100"];
  rows.forEach((r, j) => { for (let i = 0; i < 5; i++) if (r[i] === "1") ctx.fillRect(x + i * s, y + j * s, s, s); });
}

// ---------- colours ----------
const C = {
  skyTop: "#ff9fd0", skyMid: "#ffc6e4", skyLow: "#fff0f7",
  grass: "#7fe0a6", grassL: "#b9f7cd", grassD: "#4fc183",
  dirt: "#eaa7a7", dirtD: "#d68b93", dirtL: "#f6c7c2",
  hay: "#ffd86b", hayD: "#f0b43c", hayL: "#fff0a8", ribbon: "#ff5fa8",
  plank: "#ffc2dd", plankD: "#e489b4", plankL: "#fff2f8",
  wood: "#c98a62", woodD: "#9a5f40", woodL: "#e9b98f",
  water: "#86d4ff", waterD: "#5ab6ec", waterL: "#d8f4ff",
  thistle: "#b066d6", thistleL: "#e3a3ff", stem: "#3fa86a",
  ink: "#7a3558"
};

// ---------- the sky and the far hills (cached per screen size) ----------
let skyCache = null;
function buildSky() {
  const { vw, vh } = view();
  const c = document.createElement("canvas");
  c.width = vw; c.height = vh;
  const x = c.getContext("2d");
  for (let y = 0; y < vh; y++) {
    const t = y / vh;
    const a = t < 0.55 ? mix(C.skyTop, C.skyMid, t / 0.55) : mix(C.skyMid, C.skyLow, (t - 0.55) / 0.45);
    x.fillStyle = a; x.fillRect(0, y, vw, 1);
  }
  // a pastel rainbow, drawn pixel by pixel so its edges stay crisp
  const bands = ["#ff8fb1", "#ffc48a", "#fff08a", "#a8f0b5", "#9fd8ff", "#c9a8ff"];
  const cx = Math.round(vw * 0.62), cy = Math.round(vh * 0.78), r0 = Math.round(Math.min(vw * 0.32, vh * 0.62));
  x.globalAlpha = 0.55;
  bands.forEach((col, i) => {
    const r = r0 - i * 4;
    x.fillStyle = col;
    for (let dx = -r; dx <= r; dx++) {
      const y = Math.round(Math.sqrt(r * r - dx * dx));
      x.fillRect(cx + dx, cy - y, 1, 4);
    }
  });
  x.globalAlpha = 1;
  skyCache = c;
}
function mix(a, b2, t) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b2.slice(1), 16);
  const ch = (s) => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t);
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}

// three layers of hills that scroll slower than the farm (parallax); each a canvas that repeats sideways
const HILLS = [];
function buildHills() {
  const specs = [
    { col: "#e9b8f2", top: "#f3d3f8", amp: 26, base: 70, f: 0.012, deco: "windmill" },
    { col: "#ffb3d6", top: "#ffd0e6", amp: 16, base: 52, f: 0.02, deco: "tree" },
    { col: "#a9ebc4", top: "#c9f5d9", amp: 10, base: 34, f: 0.03, deco: "flower" }
  ];
  for (const s of specs) {
    const w = 640, h = 110;
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    ctx = c.getContext("2d");
    const yAt = (x) => Math.round(h - s.base - Math.sin(x * 2 * Math.PI / w * 3) * s.amp - Math.sin(x * 2 * Math.PI / w * 5 + 1) * s.amp * 0.3);
    for (let x = 0; x < w; x++) {
      const y = yAt(x);
      R(x, y, 1, h - y, s.col);
      R(x, y, 1, 2, s.top);
    }
    for (let i = 0; i < 12; i++) {
      const x = Math.floor(hash(i, 3, s.amp) * w), y = yAt(x);
      if (s.deco === "tree") { R(x, y - 6, 1, 6, "#c58aa6"); R(x - 3, y - 12, 7, 6, "#ff94c2"); R(x - 2, y - 13, 5, 1, "#ff94c2"); R(x - 1, y - 11, 2, 2, "#ffd0e6"); }
      if (s.deco === "flower") { R(x, y - 1, 1, 1, ["#ff5fa8", "#fff", "#ffd45c"][i % 3]); R(x + 3, y + 3, 1, 1, "#fff"); }
      if (s.deco === "windmill" && i < 2) {
        R(x - 2, y - 18, 5, 18, "#fbe7ff"); R(x - 3, y - 20, 7, 3, "#d38fd8");
        s.mill = s.mill || []; s.mill.push({ x, y: y - 19 });
      }
      if (s.deco === "windmill" && i >= 2 && i < 6) { R(x - 4, y - 7, 9, 7, "#fbe7ff"); R(x - 5, y - 10, 11, 3, "#d38fd8"); R(x - 1, y - 4, 2, 4, "#c58aa6"); }
    }
    HILLS.push({ c, w, h, ...s });
  }
  ctx = b;
}

function drawSky() {
  const { vw, vh } = view();
  if (!skyCache) buildSky();
  b.drawImage(skyCache, 0, 0);
  // the smiling sun
  const sx = Math.round(vw * 0.18 - cam.x * 0.02), sy = Math.round(26 + Math.sin(TICK * 0.01) * 2 - cam.y * 0.02);
  b.fillStyle = "rgba(255,240,150,0.35)";
  b.beginPath(); b.arc(sx, sy, 22 + Math.sin(TICK * 0.04) * 2, 0, Math.PI * 2); b.fill();
  for (let a = 0; a < 8; a++) {
    const an = a * Math.PI / 4 + TICK * 0.005;
    R(Math.round(sx + Math.cos(an) * 20) - 1, Math.round(sy + Math.sin(an) * 20) - 1, 3, 3, "#ffe680");
  }
  b.fillStyle = "#ffe066"; b.beginPath(); b.arc(sx, sy, 14, 0, Math.PI * 2); b.fill();
  R(sx - 5, sy - 3, 2, 3, C.ink); R(sx + 4, sy - 3, 2, 3, C.ink);
  R(sx - 4, sy + 4, 9, 1, C.ink); R(sx - 5, sy + 3, 1, 1, C.ink); R(sx + 5, sy + 3, 1, 1, C.ink);
  R(sx - 9, sy + 1, 3, 2, "#ff9cc6"); R(sx + 7, sy + 1, 3, 2, "#ff9cc6");
  // candyfloss clouds drifting by
  for (let i = 0; i < 7; i++) {
    const w = 640;
    const x = ((hash(i, 1) * w + TICK * (0.08 + i * 0.01) - cam.x * 0.08) % w + w) % w - 60;
    const y = Math.round(10 + hash(i, 2) * vh * 0.35 - cam.y * 0.05);
    cloud(Math.round(x * vw / 520), y, 0.7 + hash(i, 3) * 0.6, i % 2 ? "#fff6fb" : "#ffe1f0");
  }
  // hills
  const ground = 18 * TS - cam.y;
  HILLS.forEach((hl, i) => {
    const pf = [0.15, 0.3, 0.5][i];
    const yb = Math.round(vh * 0.92 + (ground - vh * 0.92) * pf * 1.4);
    const top = yb - hl.h;
    let x0 = -Math.round(((cam.x * pf) % hl.w + hl.w) % hl.w);
    for (let x = x0; x < vw; x += hl.w) b.drawImage(hl.c, x, top);
    R(0, yb, vw, Math.max(0, vh - yb), hl.col);
    if (hl.mill) for (const m of hl.mill) for (let x = x0; x < vw; x += hl.w) windmillSails(x + m.x, top + m.y);
  });
}

function windmillSails(x, y) {
  const a = TICK * 0.03;
  for (let k = 0; k < 4; k++) {
    const an = a + k * Math.PI / 2;
    for (let r = 2; r < 11; r++) R(Math.round(x + Math.cos(an) * r), Math.round(y + Math.sin(an) * r), 2, 2, "#fff");
  }
  R(x - 1, y - 1, 3, 3, "#d38fd8");
}

function cloud(x, y, s, c) {
  b.fillStyle = c;
  const blobs = [[0, 6, 10], [12, 2, 12], [26, 6, 10], [8, 10, 16], [20, 10, 12]];
  for (const [bx, by, r] of blobs) { b.beginPath(); b.arc(x + bx * s, y + by * s, r * s, 0, Math.PI * 2); b.fill(); }
}

// ---------- the farm: drawn once into a cache the size of the level ----------
let farmBack = null, farmTiles = null;
function buildFarm() {
  const w = LW * TS, h = LH * TS;
  farmBack = document.createElement("canvas"); farmBack.width = w; farmBack.height = h;
  farmTiles = document.createElement("canvas"); farmTiles.width = w; farmTiles.height = h;
  ctx = farmBack.getContext("2d");
  drawFarmhouse(1 * TS, 18 * TS);
  drawBarn(96 * TS, 127 * TS, 18 * TS);
  drawBlossomTree(154 * TS + 8, 14 * TS);
  drawCoop(coop.x, coop.y);
  ctx = farmTiles.getContext("2d");
  for (let y = 0; y < LH; y++) for (let x = 0; x < LW; x++) drawTile(x, y);
  ctx = b;
  cacheDirty = false;
}

function drawTile(x, y) {
  const c = grid[y][x], px = x * TS, py = y * TS;
  if (c === "#") {
    R(px, py, TS, TS, C.dirt);
    // speckles and pebbles
    for (let i = 0; i < 3; i++) {
      const hx = Math.floor(hash(x, y, i) * 14), hy = Math.floor(hash(x, y, i + 5) * 14);
      R(px + hx, py + hy, 2, 1, i ? C.dirtD : C.dirtL);
    }
    if (hash(x, y, 9) < 0.12) { R(px + 5, py + 8, 4, 3, "#f3d0cf"); R(px + 5, py + 10, 4, 1, C.dirtD); }
    if (hash(x, y, 11) < 0.05 && y > 19) heartPx(px + 5, py + 5, "#f5b8c2"); // a little fossil heart, for fun
    if (!isSolid(x, y - 1)) {
      R(px, py, TS, 5, C.grass);
      R(px, py, TS, 1, C.grassL);
      R(px, py + 5, TS, 1, C.grassD);
      for (let i = 0; i < 4; i++) { const gx = Math.floor(hash(x, y, i + 20) * 15); R(px + gx, py - 2, 1, 2, C.grassD); R(px + gx + 1, py - 1, 1, 1, C.grass); }
      for (let i = 0; i < 3; i++) { const gx = Math.floor(hash(x, y, i + 30) * 14); R(px + gx, py + 6, 2, 1 + (i % 2), C.grass); }
      if (cell(x, y - 1) === " ") groundDecor(x, y - 1);
    }
    if (!isSolid(x - 1, y) && x > 0) R(px, py + 5, 1, TS - 5, C.dirtD);
    if (!isSolid(x + 1, y) && x < LW - 1) R(px + TS - 1, py + 5, 1, TS - 5, C.dirtD);
  } else if (c === "H") {
    R(px, py, TS, TS, C.hay);
    for (let i = 0; i < 5; i++) R(px + 1 + i * 3, py + 2 + (i % 2) * 2, 1, 10, C.hayD);
    R(px, py + TS - 2, TS, 2, C.hayD);
    R(px, py, TS, 1, C.hayL);
    if (cell(x, y - 1) !== "H") { for (let i = 0; i < 5; i++) R(px + Math.floor(hash(x, y, i) * 14), py - 1, 1, 2, C.hayL); }
    // a pink ribbon round every bale
    R(px + 6, py, 3, TS, C.ribbon); R(px + 6, py, 1, TS, "#ff8cc4");
    if (cell(x, y - 1) !== "H") { R(px + 4, py - 2, 3, 2, C.ribbon); R(px + 8, py - 2, 3, 2, C.ribbon); R(px + 7, py - 1, 1, 1, "#d93b86"); }
  } else if (c === "=") {
    R(px, py, TS, 5, C.plank); R(px, py, TS, 1, C.plankL); R(px, py + 4, TS, 1, C.plankD);
    R(px + 3, py + 2, 1, 1, C.plankD); R(px + 12, py + 2, 1, 1, C.plankD);
    if (cell(x - 1, y) !== "=") R(px, py, 1, 5, C.plankD);
    if (cell(x + 1, y) !== "=") R(px + TS - 1, py, 1, 5, C.plankD);
    if ((x % 4 === 0) || cell(x + 1, y) !== "=" || cell(x - 1, y) !== "=") { R(px + 6, py + 5, 4, 6, C.woodL); R(px + 9, py + 5, 1, 6, C.wood); R(px + 6, py + 10, 4, 1, C.wood); }
  } else if (c === "Y") {
    R(px, py + 1, TS, 4, "#b77a5c"); R(px, py + 1, TS, 1, "#d79c7c"); R(px, py + 4, TS, 1, "#8d5640");
    for (let i = 0; i < 3; i++) { const lx = Math.floor(hash(x, y, i) * 13); R(px + lx, py - 1, 3, 2, i % 2 ? "#ff9cc9" : "#8fe3a6"); }
  } else if (c === "L") {
    R(px + 3, py, 2, TS, C.woodL); R(px + 11, py, 2, TS, C.woodL);
    R(px + 4, py, 1, TS, C.wood); R(px + 12, py, 1, TS, C.wood);
    for (let i = 2; i < TS; i += 5) { R(px + 3, py + i, 10, 2, C.woodL); R(px + 3, py + i + 1, 10, 1, C.wood); }
  } else if (c === "^") {
    for (let i = 0; i < 2; i++) {
      const sx = px + 3 + i * 8 + Math.floor(hash(x, y, i) * 2), top = py + 4 + Math.floor(hash(x, y, i + 3) * 3);
      R(sx + 1, top + 4, 1, py + TS - top - 4, C.stem);
      R(sx - 2, top + 8, 3, 1, C.stem); R(sx + 2, top + 9, 3, 1, C.stem);
      R(sx - 1, top + 2, 5, 3, "#2f8a55");
      R(sx - 1, top - 1, 5, 3, C.thistle); R(sx, top - 2, 3, 1, C.thistleL);
      R(sx - 2, top, 1, 1, C.thistleL); R(sx + 4, top, 1, 1, C.thistleL);
      R(sx - 2, top + 3, 1, 1, "#e9fff0"); R(sx + 4, top + 3, 1, 1, "#e9fff0");
    }
  }
}

function groundDecor(x, y) {
  const h = hash(x, y, 77), px = x * TS, py = (y + 1) * TS;
  if (near(x, y)) return;
  if (h < 0.22) { // flowers
    const col = ["#ff5fa8", "#ffffff", "#ffd45c", "#c99bff"][Math.floor(hash(x, y, 78) * 4)];
    const fx = px + 3 + Math.floor(hash(x, y, 79) * 9);
    R(fx, py - 6, 1, 6, C.grassD);
    R(fx - 1, py - 8, 3, 1, col); R(fx, py - 9, 1, 3, col); R(fx, py - 8, 1, 1, "#ffe066");
    R(fx + 1, py - 4, 2, 1, C.grass);
  } else if (h < 0.3) { // a tulip
    const fx = px + 6;
    R(fx, py - 7, 1, 7, C.grassD); R(fx - 1, py - 10, 3, 3, "#ff6fa7"); R(fx - 1, py - 11, 1, 1, "#ff6fa7"); R(fx + 1, py - 11, 1, 1, "#ff6fa7");
  } else if (h < 0.34) { // a spotty pink mushroom
    const fx = px + 5;
    R(fx + 2, py - 4, 2, 4, "#fff2f8"); R(fx, py - 7, 6, 3, "#ff5fa8"); R(fx + 1, py - 8, 4, 1, "#ff5fa8"); R(fx + 1, py - 6, 1, 1, "#fff"); R(fx + 4, py - 7, 1, 1, "#fff");
  } else if (h < 0.46) { // grass
    const fx = px + Math.floor(hash(x, y, 80) * 10);
    R(fx, py - 3, 1, 3, C.grassD); R(fx + 2, py - 4, 1, 4, C.grass); R(fx + 4, py - 2, 1, 2, C.grassD);
  }
}
// no decorations on a sign, a nest, a worm hole or the coop
function near(x, y) {
  for (const s of LEVEL.signs) if (Math.abs(s.x - x) <= 0 && s.y === y) return true;
  for (const n of nests) if (Math.abs(n.x / TS - 0.5 - x) < 1 && Math.abs(n.y / TS - 1 - y) < 1) return true;
  if (coop && Math.abs(coop.x / TS - x) < 4 && Math.abs(coop.y / TS - 1 - y) < 1) return true;
  return false;
}

// ---------- big things behind the farm ----------
function drawFarmhouse(x, gy) {
  const w = 120, h = 74;
  R(x, gy - h, w, h, "#fff4ea");
  for (let i = 8; i < h; i += 8) R(x, gy - h + i, w, 1, "#f5dccd");
  // roof
  for (let i = 0; i < 30; i++) R(x - 8 + i, gy - h - i, w + 16 - i * 2, 1, i % 4 === 0 ? "#e0457f" : "#ff6fa7");
  R(x + 84, gy - h - 34, 12, 22, "#e9a0a0"); R(x + 82, gy - h - 36, 16, 3, "#d6868c");
  // door and windows
  R(x + 50, gy - 36, 22, 36, "#ff8fb8"); R(x + 52, gy - 34, 18, 34, "#ffa6c7"); R(x + 66, gy - 18, 2, 2, "#ffe066");
  heartPx(x + 57, gy - 30, "#fff", 2);
  for (const wx of [x + 12, x + 86]) {
    R(wx, gy - 54, 22, 20, "#fff"); R(wx + 2, gy - 52, 18, 16, "#bfe8ff"); R(wx + 10, gy - 52, 2, 16, "#fff"); R(wx + 2, gy - 45, 18, 2, "#fff");
    R(wx - 2, gy - 34, 26, 5, C.wood); for (let i = 0; i < 6; i++) R(wx + i * 4, gy - 37, 3, 3, ["#ff5fa8", "#ffd45c", "#c99bff"][i % 3]);
  }
  heartPx(x + 54, gy - h - 22, "#fff", 3);
}

function drawBarn(x0, x1, gy) {
  const w = x1 - x0, top = gy - 12 * TS;
  R(x0, top, w, gy - top, "#ff8fb8");
  for (let x = x0 + 6; x < x1; x += 8) R(x, top, 1, gy - top, "#f37aa7");
  R(x0, top, 4, gy - top, "#fff"); R(x1 - 4, top, 4, gy - top, "#fff");
  // gambrel roof
  const mid = (x0 + x1) / 2;
  for (let i = 0; i < 4 * TS; i++) {
    const half = i < 2 * TS ? w / 2 + 8 - i * 0.5 : w / 2 + 8 - TS - (i - 2 * TS) * 2.2;
    if (half <= 0) break;
    R(Math.round(mid - half), top - i, Math.round(half * 2), 1, i % 5 === 0 ? "#d9567f" : "#ec6f97");
  }
  R(x0 - 8, top, w + 16, 3, "#fff");
  // the loft window, round with hay in it
  ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(mid, top - 22, 13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffd86b"; ctx.beginPath(); ctx.arc(mid, top - 22, 10, 0, Math.PI * 2); ctx.fill();
  heartPx(Math.round(mid) - 5, top - 27, "#ff5fa8", 2);
  // big doors on the back wall, with a white X
  for (const dx of [x0 + 60, x1 - 110]) {
    R(dx, gy - 64, 50, 64, "#f06a9a"); R(dx, gy - 64, 50, 3, "#fff"); R(dx, gy - 3, 50, 3, "#fff"); R(dx, gy - 64, 3, 64, "#fff"); R(dx + 47, gy - 64, 3, 64, "#fff");
    for (let i = 0; i < 58; i++) { R(dx + 3 + Math.round(i * 44 / 58), gy - 61 + i, 3, 1, "#fff"); R(dx + 44 - Math.round(i * 44 / 58), gy - 61 + i, 3, 1, "#fff"); }
  }
  // a horseshoe for luck and some hanging lanterns
  R(x0 + 240, top + 40, 6, 2, "#c7c7d6"); R(x0 + 240, top + 34, 2, 6, "#c7c7d6"); R(x0 + 244, top + 34, 2, 6, "#c7c7d6");
  for (const lx of [x0 + 150, x0 + 330, x0 + 430]) { R(lx, top, 1, 30, "#9a5f40"); R(lx - 3, top + 30, 7, 8, "#ffe680"); R(lx - 4, top + 29, 9, 2, "#9a5f40"); }
}

function drawBlossomTree(x, gy) {
  // trunk
  R(x - 6, gy - 10 * TS, 12, 10 * TS, "#b77a5c");
  R(x - 6, gy - 10 * TS, 3, 10 * TS, "#d79c7c"); R(x + 3, gy - 10 * TS, 3, 10 * TS, "#8d5640");
  R(x - 12, gy - 4, 24, 4, "#b77a5c");
  // a hole with a little owl? no: a heart carved in the bark
  heartPx(x - 2, gy - 50, "#8d5640");
  // crown of pink blossom
  const blobs = [[0, -12, 40], [-38, -8, 30], [36, -9, 32], [-20, -24, 28], [22, -26, 30], [0, -30, 26], [-50, -3, 20], [52, -4, 20]];
  for (const [bx, by, r] of blobs) { ctx.fillStyle = "#ff9cc9"; ctx.beginPath(); ctx.arc(x + bx, gy + by * TS / 4 - 6 * TS, r, 0, Math.PI * 2); ctx.fill(); }
  for (const [bx, by, r] of blobs) { ctx.fillStyle = "#ffc2de"; ctx.beginPath(); ctx.arc(x + bx - 4, gy + by * TS / 4 - 6 * TS - 5, r * 0.65, 0, Math.PI * 2); ctx.fill(); }
  for (let i = 0; i < 70; i++) R(x - 70 + Math.floor(hash(i, 1, 5) * 140), gy - 10 * TS - 30 + Math.floor(hash(i, 2, 5) * 110), 2, 2, i % 3 ? "#fff0f7" : "#ff6fa7");
}

function drawCoop(x, gy) {
  const w = 72, h = 48, x0 = x - w / 2;
  // legs and the ramp
  R(x0 + 4, gy - 10, 4, 10, C.woodD); R(x0 + w - 8, gy - 10, 4, 10, C.woodD);
  R(x0, gy - h - 10, w, h, "#fff0f6");
  for (let i = 6; i < h; i += 6) R(x0, gy - h - 10 + i, w, 1, "#f7c5da");
  R(x0, gy - 12, w, 2, "#f7c5da");
  // roof
  for (let i = 0; i < 24; i++) R(x0 - 6 + i, gy - h - 10 - i, w + 12 - i * 2, 1, i % 4 === 0 ? "#d93b86" : "#ff5fa8");
  heartPx(x - 5, gy - h - 26, "#fff", 2);
  // door (Tiny walks in here) and a round window
  R(x - 9, gy - 30, 18, 20, "#6b3553"); R(x - 7, gy - 32, 14, 2, "#6b3553");
  R(x - 9, gy - 30, 18, 2, "#4f2440");
  for (let i = 0; i < 7; i++) R(x - 10 + i * 3, gy - 11 + Math.floor(i / 3), 2, 1, "#ffe08a");
  ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(x0 + 14, gy - 42, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#bfe8ff"; ctx.beginPath(); ctx.arc(x0 + 14, gy - 42, 4, 0, Math.PI * 2); ctx.fill();
  // the ramp up to the door
  for (let i = 0; i < 14; i++) R(x - 6 + i, gy - 10 + Math.floor(i * 10 / 14), 1, 2, C.woodL);
  // flower boxes
  for (let i = 0; i < 5; i++) R(x0 + 46 + i * 4, gy - 46, 3, 3, ["#ff5fa8", "#ffd45c", "#c99bff"][i % 3]);
  R(x0 + 44, gy - 43, 22, 4, C.wood);
}

// ---------- water, drawn every frame ----------
function drawWater(x0, x1, y0, y1) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (cell(x, y) !== "~") continue;
    const px = x * TS, py = y * TS;
    const surface = cell(x, y - 1) !== "~";
    R(px, py, TS, TS, surface ? C.water : C.waterD);
    if (surface) {
      for (let i = 0; i < TS; i++) {
        const wy = Math.round(Math.sin((px + i) * 0.35 + TICK * 0.08) * 1.2);
        R(px + i, py + wy - 1, 1, 2, C.waterL);
      }
      if ((x + Math.floor(TICK / 30)) % 5 === 0) R(px + 6, py + 6, 3, 1, "#fff");
      if (hash(x, y, 3) < 0.3) { // a lily pad with a pink flower
        const lx = px + 3 + Math.round(Math.sin(TICK * 0.02 + x) * 1);
        R(lx, py + 1, 9, 2, "#66c98a"); R(lx + 1, py + 3, 7, 1, "#4fae72");
        if (hash(x, y, 4) < 0.5) { R(lx + 3, py - 1, 3, 2, "#ff8fc6"); R(lx + 4, py - 2, 1, 1, "#ffc2de"); }
      }
    } else if ((x * 3 + y + Math.floor(TICK / 20)) % 7 === 0) R(px + 4, py + 8, 2, 2, C.water);
  }
}

// ---------- the creatures ----------
function drawChicken(p) {
  const air = !p.ground && !p.climb;
  const walk = p.ground && Math.abs(p.vx) > 0.3;
  const ph = Math.floor(p.walkT / 5) % 2;
  const o = {
    sit: p.sleep || (p.idle > 260 && p.idle < 320),
    legA: walk && ph ? 1 : 0, legB: walk && !ph ? 1 : 0,
    bob: walk ? ph : 0,
    wing: p.flutter ? (Math.floor(TICK / 3) % 2 ? "up" : "mid") : p.flapT > 0 ? (p.flapT > 8 ? "up" : "mid") : p.climb ? (Math.floor(p.walkT / 6) % 2 ? "mid" : "down") : air ? "mid" : "down",
    peck: p.peck > 0 && p.peck > 4,
    blink: p.sleep || TICK % 200 < 6,
    mouth: p.happy > 0 || p.knock > 0 || (p.idle > 290 && p.idle < 320),
    happy: p.happy > 0,
    sleep: p.sleep
  };
  if (p.inv > 0 && !p.dead && Math.floor(p.inv / 4) % 2) return;
  const hop = p.happy > 0 && p.ground ? -Math.abs(Math.round(Math.sin(p.happy * 0.3) * 3)) : 0;
  sprite(p.x, p.y + hop, p.face, () => chickenShape(o));
  if (p.sleep) {
    const z = Math.floor(TICK / 40) % 3;
    for (let i = 0; i <= z; i++) zz(p.x + p.face * 6 + i * 4, p.y - 22 - i * 6);
  }
}
function zz(x, y) { R(x, y, 4, 1, "#fff"); R(x + 2, y + 1, 1, 1, "#fff"); R(x + 1, y + 2, 1, 1, "#fff"); R(x, y + 3, 4, 1, "#fff"); }

const CK = { w: "#fffafc", s: "#f6cfe0", wing: "#ffe1ee", wingS: "#f3b4cf", comb: "#ff3f78", beak: "#ffab2e", beakD: "#e07a12", leg: "#ff9a2e", eye: "#3b1f3a", cheek: "#ff9cc6", bow: "#ff5fa8", bowD: "#d93b86" };
function chickenShape(o) {
  const by = (o.sit ? 3 : 0) + (o.bob || 0);
  // legs
  if (!o.sit) {
    for (const [lx, lift] of [[-2, o.legA], [1, o.legB]]) { R(lx, -4 - lift, 1, 3, CK.leg); R(lx - 1, -1 - lift, 3, 1, CK.leg); }
  }
  // tail
  R(-9, -15 + by, 2, 5, CK.w); R(-10, -17 + by, 2, 3, CK.w); R(-8, -12 + by, 2, 3, CK.w);
  R(-10, -18 + by, 2, 1, CK.bow);
  // body
  R(-6, -13 + by, 10, 10, CK.w); R(-7, -12 + by, 1, 8, CK.w); R(4, -12 + by, 2, 8, CK.w);
  R(-5, -14 + by, 8, 1, CK.w); R(-5, -3 + by, 9, 1, CK.s); R(-7, -5 + by, 2, 1, CK.s);
  // wing
  if (o.wing === "up") { R(-6, -19 + by, 7, 6, CK.wing); R(-6, -19 + by, 7, 1, CK.wingS); R(-5, -20 + by, 3, 1, CK.wing); }
  else if (o.wing === "mid") { R(-7, -11 + by, 8, 3, CK.wing); R(-8, -10 + by, 1, 2, CK.wing); R(-7, -9 + by, 8, 1, CK.wingS); }
  else { R(-5, -10 + by, 7, 5, CK.wing); R(-4, -6 + by, 6, 1, CK.wingS); R(-5, -10 + by, 1, 3, CK.wingS); }
  // head
  const hx = o.peck ? 4 : 1, hy = (o.peck ? -14 : -20) + by;
  R(hx, hy, 6, 6, CK.w); R(hx + 1, hy - 1, 4, 1, CK.w); R(hx - 1, hy + 1, 1, 4, CK.w); R(hx + 6, hy + 1, 1, 4, CK.w);
  R(hx - 1, hy + 5, 2, 3, CK.w); // neck
  // comb
  R(hx + 1, hy - 2, 2, 2, CK.comb); R(hx + 3, hy - 3, 2, 3, CK.comb); R(hx + 5, hy - 2, 1, 2, CK.comb);
  // beak, open when she is happy or surprised
  R(hx + 7, hy + 2, 2, 1, CK.beak);
  if (o.mouth) { R(hx + 7, hy + 4, 2, 1, CK.beakD); R(hx + 7, hy + 3, 1, 1, "#7a2d3a"); } else R(hx + 7, hy + 3, 1, 1, CK.beakD);
  R(hx + 6, hy + 4, 1, 2, CK.comb); // wattle
  // eye
  if (o.blink) R(hx + 3, hy + 2, 2, 1, CK.eye);
  else if (o.happy) { R(hx + 3, hy + 2, 1, 1, CK.eye); R(hx + 4, hy + 1, 1, 1, CK.eye); R(hx + 5, hy + 2, 1, 1, CK.eye); }
  else { R(hx + 4, hy + 1, 1, 2, CK.eye); R(hx + 3, hy + 1, 1, 1, "#fff"); }
  R(hx + 2, hy + 4, 2, 1, CK.cheek);
  // her pink bow
  R(hx - 3, hy - 2, 2, 3, CK.bow); R(hx - 3, hy + 2, 2, 3, CK.bow); R(hx - 1, hy, 1, 3, CK.bowD);
}

function drawChick(c) {
  const hop = c.hop > 0 ? -Math.round(Math.sin(c.hop / 10 * Math.PI) * 3) : 0;
  sprite(c.x, c.y + hop, c.face, () => {
    R(-3, -7, 7, 6, "#ffe14d"); R(-2, -8, 5, 1, "#ffe14d"); R(-4, -6, 1, 4, "#ffe14d"); R(4, -6, 1, 3, "#ffe14d");
    R(-3, -2, 6, 1, "#f5c518");
    R(-3, -5, 3, 2, "#ffd02a");
    R(-1, -10, 1, 2, "#ffe14d"); // a little tuft
    R(5, -5, 2, 1, CK.beak);
    R(2, -6, 1, 1, CK.eye);
    R(1, -4, 1, 1, "#ffab9c");
    R(-2, -1, 1, 1, CK.leg); R(1, -1, 1, 1, CK.leg);
  }, "#9a6a12");
}

function drawWorm(w) {
  const x = Math.round(w.x), y = w.y;
  // the hole
  R(x - 5, y - 1, 10, 2, "#9b5d68"); R(x - 4, y - 2, 8, 1, "#b8727f");
  const up = 4 + Math.round((Math.sin(TICK * 0.06 + w.ph) + 1) * 2);
  const c1 = w.gold ? "#ffd84a" : "#ff8fb1", c2 = w.gold ? "#ffc21a" : "#ff6f9f";
  for (let i = 0; i < up; i++) {
    const sx = Math.round(Math.sin(TICK * 0.15 + i * 0.7 + w.ph) * 1.4);
    R(x - 1 + sx, y - 2 - i * 2, 3, 2, i % 2 ? c1 : c2);
  }
  const hx = x - 1 + Math.round(Math.sin(TICK * 0.15 + (up - 1) * 0.7 + w.ph) * 1.4), hy = y - 2 - (up - 1) * 2;
  R(hx, hy - 1, 3, 2, c1);
  R(hx + 2, hy - 1, 1, 1, CK.eye);
  if (w.gold) {
    R(hx - 1, hy - 4, 5, 1, "#ffe680"); // a tiny crown
    R(hx - 1, hy - 5, 1, 1, "#ffe680"); R(hx + 1, hy - 5, 1, 1, "#ffe680"); R(hx + 3, hy - 5, 1, 1, "#ffe680");
    if (TICK % 20 < 10) R(hx + 5, hy - 6, 1, 1, "#fff");
  }
}

function drawPig(a) {
  const sq = a.squash > 0 ? Math.sin(a.squash / 12 * Math.PI) : 0;
  // mud
  R(Math.round(a.x) - 16, a.y - 1, 32, 2, "#b77f7a"); R(Math.round(a.x) - 12, a.y - 2, 24, 1, "#c99089");
  sprite(a.x, a.y, 1, () => {
    const P1 = "#ffb6d2", P2 = "#ff94bd";
    for (const lx of [-8, -4, 2, 6]) { R(lx, -4, 3, 4, P2); R(lx, -1, 3, 1, "#c96f93"); }
    R(-10, -13, 19, 10, P1); R(-11, -11, 1, 6, P1); R(-9, -14, 16, 1, P1);
    R(-8, -5, 14, 1, P2);
    for (let i = 0; i < 3; i++) R(-7 + i * 5, -9 + (i % 2) * 2, 2, 2, "#c99089"); // muddy spots
    // head
    R(6, -15, 8, 9, P1); R(13, -12, 3, 4, "#ff8fbb"); R(13, -11, 1, 1, "#c94d7e"); R(15, -11, 1, 1, "#c94d7e");
    R(7, -17, 2, 2, P2); R(11, -17, 2, 2, P2);
    if (a.squash > 0) { R(9, -13, 2, 1, CK.eye); R(11, -9, 2, 1, "#c94d7e"); } else R(10, -13, 1, 2, CK.eye);
    R(8, -10, 2, 1, "#ff6fa7");
    // curly tail
    R(-13, -12, 2, 1, P2); R(-14, -11, 1, 2, P2); R(-13, -9, 2, 1, P2); R(-12, -10, 1, 1, P2);
  }, C.ink, 1 + sq * 0.15, 1 - sq * 0.25);
}

function drawSheep(a) {
  const sq = a.squash > 0 ? Math.sin(a.squash / 12 * Math.PI) : 0;
  const walk = a.dx !== 0 && Math.floor(a.t / 8) % 2;
  sprite(a.x, a.y, a.dir, () => {
    const W = "#ffffff", S = "#ece2f3", F = "#4a3346";
    for (const [lx, l] of [[-7, walk], [-3, 0], [3, walk], [6, 0]]) R(lx, -5 + l, 2, 5 - l, F);
    R(-10, -15, 19, 11, W); R(-11, -13, 21, 7, W);
    for (let i = 0; i < 5; i++) R(-9 + i * 4, -17 + (i % 2), 4, 2, W);
    R(-10, -5, 19, 1, S); R(-11, -8, 1, 2, S);
    R(-13, -12, 2, 2, CK.bow); // a pink bow on her tail
    // face
    R(8, -15, 6, 7, F); R(7, -14, 1, 2, F); R(14, -13, 1, 4, F);
    R(8, -18, 5, 3, W);
    R(11, -13, 1, 1, "#fff"); R(12, -10, 2, 1, "#ff9cc6");
    R(6, -14, 2, 1, F);
  }, C.ink, 1 + sq * 0.12, 1 - sq * 0.25);
}

function drawCow(a) {
  const walk = a.dx !== 0 && Math.floor(a.t / 10) % 2;
  const chew = Math.floor(a.t / 12) % 2;
  sprite(a.x, a.y, a.dir, () => {
    const W = "#fffaf5", S = "#efe2dc";
    for (const [lx, l] of [[-11, walk], [-6, 0], [4, walk], [8, 0]]) { R(lx, -9 + l, 3, 9 - l, W); R(lx, -2, 3, 2, "#6b4a55"); }
    R(-13, -21, 24, 12, W); R(-14, -20, 1, 10, W); R(11, -20, 1, 9, W);
    R(-12, -10, 22, 1, S);
    // pink and plum spots
    R(-10, -19, 6, 4, "#ff9ccc"); R(-9, -15, 4, 2, "#ff9ccc"); R(0, -20, 5, 3, "#5b3a4b"); R(3, -16, 4, 4, "#ff9ccc"); R(-4, -13, 3, 2, "#5b3a4b");
    R(-2, -10, 5, 2, "#ffb3d6"); // udder
    R(-15, -20, 1, 9, "#d6c8c0"); R(-16, -12, 2, 3, "#5b3a4b"); // tail
    // head
    R(10, -25, 8, 10, W); R(13, -19 + chew, 6, 5, "#ffb3d6"); R(15, -17 + chew, 1, 1, "#c94d7e"); R(17, -17 + chew, 1, 1, "#c94d7e");
    R(10, -27, 1, 2, "#fff1c4"); R(16, -27, 1, 2, "#fff1c4");
    R(8, -24, 2, 2, "#ff9ccc");
    R(14, -22, 1, 2, CK.eye);
    R(11, -15, 4, 3, "#ffd84a"); R(12, -13, 2, 1, "#d99a00"); // the bell
  }, C.ink);
}

function drawGoose(a) {
  const walk = (a.dx !== 0) && Math.floor(a.t / (a.chase ? 4 : 8)) % 2;
  const dz = a.dizzy > 0;
  sprite(a.x, a.y, a.dir, () => {
    const W = "#ffffff", S = "#e4e0ec", O = "#ff9a2e";
    R(-2, -5 + walk, 1, 5 - walk, O); R(1, -5, 1, 5, O); R(-3, -1, 3, 1, O); R(1, -1, 3, 1, O);
    R(-7, -13, 12, 8, W); R(-9, -13, 3, 4, W); R(-10, -14, 2, 2, W); R(-6, -6, 10, 1, S);
    R(-5, -11, 6, 3, S);
    // long neck, stretched forward when she chases
    const nx = a.chase ? 3 : 2, ny = a.chase ? -2 : 0;
    R(nx, -22 - ny, 3, 11 + ny, W);
    const hx = nx + (a.chase ? 1 : 0), hy = -26 - ny;
    R(hx, hy, 6, 5, W);
    R(hx + 6, hy + 1, 4, 2, O);
    if (a.open) R(hx + 6, hy + 3, 4, 1, "#e07a12");
    if (dz) { R(hx + 3, hy + 1, 1, 1, CK.eye); R(hx + 5, hy + 1, 1, 1, CK.eye); R(hx + 4, hy + 2, 1, 1, CK.eye); R(hx + 3, hy + 3, 1, 1, CK.eye); R(hx + 5, hy + 3, 1, 1, CK.eye); }
    else { R(hx + 4, hy + 1, 1, 2, CK.eye); R(hx + 2, hy, 3, 1, "#3b1f3a"); } // a grumpy eyebrow
  }, C.ink);
  if (dz) for (let i = 0; i < 3; i++) {
    const an = TICK * 0.12 + i * 2.1;
    star(Math.round(a.x + Math.cos(an) * 8), Math.round(a.y - 31 + Math.sin(an) * 2), "#ffd45c");
  }
}
function star(x, y, c) { R(x, y - 1, 1, 3, c); R(x - 1, y, 3, 1, c); }

function drawDuck(a) {
  sprite(a.x, a.y, a.face, () => {
    const Y = "#ffe36b", D = "#f5c518";
    R(-7, -6, 13, 5, Y); R(-8, -5, 1, 3, Y); R(-9, -7, 2, 2, Y); R(6, -5, 1, 3, Y);
    R(-4, -5, 6, 2, D);
    R(2, -12, 6, 6, Y); R(3, -13, 4, 1, Y);
    R(8, -10, 3, 2, "#ff9a2e");
    R(5, -11, 1, 1, CK.eye);
    R(4, -9, 2, 1, "#ffab9c");
    R(1, -13, 2, 1, CK.bow); // a tiny bow
  }, "#8a6a12");
  R(Math.round(a.x) - 9, a.y - 1, 18, 1, C.waterL);
}

function drawBird(a) {
  const flying = a.fly > 0 || a.back;
  const wing = flying && Math.floor(TICK / 4) % 2;
  const peck = !flying && Math.floor((a.t + a.hx) / 40) % 3 === 0;
  sprite(a.x, a.y, a.face || 1, () => {
    R(-3, -5, 6, 4, "#7ec8ff"); R(-4, -4, 1, 2, "#7ec8ff"); R(-5, -5, 2, 1, "#5aa8e8");
    const hy = peck ? -4 : -7;
    R(1, hy, 4, 3, "#7ec8ff"); R(5, hy + 1, 2, 1, "#ffab2e"); R(3, hy + 1, 1, 1, CK.eye);
    R(-2, -3, 3, 1, "#fff");
    if (flying) R(-2, wing ? -9 : -3, 4, 3, "#5aa8e8"); else { R(-1, -1, 1, 1, CK.leg); R(1, -1, 1, 1, CK.leg); }
  }, "#2d5a8a");
}

function drawCat(a) {
  const awake = a.wake > 160;
  sprite(a.x, a.y, -1, () => {
    const G = "#d2bdf0", D = "#a98fd6";
    R(-7, -6, 13, 6, G); R(-6, -7, 11, 1, G); R(-8, -4, 1, 3, G);
    R(-4, -5, 2, 4, D); R(0, -6, 2, 5, D); // stripes
    R(3, -9, 6, 6, G); R(3, -11, 2, 2, G); R(7, -11, 2, 2, G); R(4, -10, 1, 1, "#ff9cc6"); R(7, -10, 1, 1, "#ff9cc6");
    if (awake) { R(4, -7, 1, 2, "#3b8a4a"); R(7, -7, 1, 2, "#3b8a4a"); } else { R(4, -7, 2, 1, CK.eye); R(7, -7, 2, 1, CK.eye); }
    R(6, -5, 1, 1, "#ff6fa7");
    R(-9, -2, 8, 2, D); // tail wrapped round
  }, "#5a4a7a");
  if (!awake) { const z = Math.floor(TICK / 40) % 3; for (let i = 0; i <= z; i++) zz(a.x - 4 + i * 4, a.y - 16 - i * 6); }
}

function drawNest(n) {
  const x = Math.round(n.x), y = n.y;
  if (n.on) { R(x + 6, y - 22, 1, 18, C.woodD); R(x + 7, y - 22, 8, 6, "#ff5fa8"); heartPx(x + 8, y - 21, "#fff"); }
  sprite(x, y, 1, () => {
    R(-8, -5, 16, 5, "#b07a4a"); R(-7, -6, 14, 1, "#c99a62"); R(-9, -4, 1, 3, "#b07a4a"); R(8, -4, 1, 3, "#b07a4a");
    for (let i = 0; i < 6; i++) R(-7 + i * 3, -4 + (i % 2), 3, 1, "#8d5a34");
    R(-5, -6, 10, 1, "#ffe08a");
  }, "#6b3d24");
}

function drawSign(s) {
  const x = Math.round(s.px), y = s.py;
  sprite(x, y, 1, () => {
    R(-1, -10, 2, 10, C.wood);
    R(-7, -17, 14, 9, "#ffe7d1"); R(-7, -9, 14, 1, C.wood);
  }, "#7a4a32");
  heartPx(x - 2, y - 15, "#ff5fa8");
}

function drawEgg(e) {
  const x = Math.round(e.x), y = e.y;
  const wob = e.t < 30 ? Math.round(Math.sin(e.t * 0.6) * 1) : 0;
  sprite(x + wob, y, 1, () => {
    R(-2, -6, 5, 6, e.c); R(-1, -7, 3, 1, e.c); R(-3, -4, 1, 3, e.c); R(3, -4, 1, 3, e.c);
    R(-1, -4, 1, 1, "#fff"); R(1, -2, 1, 1, "#ff8fc6"); R(-2, -2, 1, 1, "#b78cff");
  }, "#a0708a");
}

function drawFly(f) {
  const open = Math.floor(TICK / 5) % 2;
  const x = Math.round(f.x), y = Math.round(f.y);
  R(x, y, 1, 3, "#5a3a5a");
  if (open) { R(x - 3, y - 1, 3, 3, f.c); R(x + 1, y - 1, 3, 3, f.c); } else { R(x - 1, y - 1, 1, 3, f.c); R(x + 1, y - 1, 1, 3, f.c); }
}

function drawParts() {
  for (const q of parts) {
    const x = Math.round(q.x), y = Math.round(q.y);
    if (q.kind === "heart") heartPx(x - 2, y - 2, q.c);
    else if (q.kind === "spark") { if (q.life % 6 < 4) star(x, y, q.c); }
    else if (q.kind === "star") star(x, y, "#ffd45c");
    else if (q.kind === "feather") { R(x, y, 3, 1, "#fff"); R(x + 1, y - 1, 1, 1, "#ffc2de"); }
    else if (q.kind === "drop") R(x, y, 2, 2, C.waterL);
    else if (q.kind === "dust") R(x, y, 2, 2, "#f6dede");
    else if (q.kind === "petal") R(x + Math.round(Math.sin(q.life * 0.05) * 3), y, 2, 1, q.c);
    else if (q.kind === "confetti") R(x, y, 2, 2, q.c);
  }
}

// ---------- the frame ----------
function render() {
  const { vw, vh } = view();
  ctx = b;
  b.imageSmoothingEnabled = false;
  if (!LW) { b.fillStyle = C.skyMid; b.fillRect(0, 0, vw, vh); present(); return; }
  if (!HILLS.length) buildHills();
  if (cacheDirty || !farmTiles) buildFarm();
  drawSky();
  const cx = Math.round(cam.x), cy = Math.round(cam.y);
  b.save();
  b.translate(-cx, -cy);
  const sx = Math.max(0, cx), sy = Math.max(0, cy), sw = Math.min(vw, LW * TS - sx), sh = Math.min(vh, LH * TS - sy);
  b.drawImage(farmBack, sx, sy, sw, sh, sx, sy, sw, sh);
  const on = (x, m = 40) => x > cx - m && x < cx + vw + m;
  for (const n of nests) if (on(n.x)) drawNest(n);
  for (const s of signs) if (on(s.px)) drawSign(s);
  b.drawImage(farmTiles, sx, sy, sw, sh, sx, sy, sw, sh);
  drawWater(Math.floor(cx / TS), Math.floor((cx + vw) / TS), Math.floor(cy / TS), Math.floor((cy + vh) / TS));
  for (const e of eggs) if (on(e.x)) drawEgg(e);
  for (const w of worms) if (!w.got && on(w.x)) drawWorm(w);
  for (const a of animals) {
    if (!on(a.x, 60)) continue;
    if (a.k === "p") drawPig(a); else if (a.k === "s") drawSheep(a); else if (a.k === "c") drawCow(a);
    else if (a.k === "g") drawGoose(a); else if (a.k === "d") drawDuck(a); else if (a.k === "b") drawBird(a); else if (a.k === "k") drawCat(a);
  }
  for (const c of chicks) if (!c.home && on(c.x)) drawChick(c);
  if (!(mode === "win" && winT > 100)) drawChicken(P); // at the end she goes into the coop after her chicks
  for (const f of flies) if (on(f.x)) drawFly(f);
  drawParts();
  b.restore();
  present();
  drawOverlay();
}

function present() {
  out.imageSmoothingEnabled = false;
  out.drawImage(buf, 0, 0, buf.width * scale, buf.height * scale);
}

// ---------- sharp texts on the full-size canvas ----------
function toScreen(x, y) { return { x: (x - Math.round(cam.x)) * scale, y: (y - Math.round(cam.y)) * scale }; }
function drawOverlay() {
  const fs = Math.max(13, Math.round(scale * 6.2));
  out.textAlign = "center"; out.textBaseline = "middle";
  out.font = `800 ${fs}px "Baloo 2", ui-rounded, "Nunito", "Arial Rounded MT Bold", "Comic Sans MS", system-ui, sans-serif`;
  out.lineJoin = "round";
  for (const f of floats) {
    const s = toScreen(f.x, f.y);
    out.globalAlpha = Math.min(1, f.life / 25);
    out.lineWidth = Math.max(3, fs / 4);
    out.strokeStyle = "#fff";
    out.strokeText(f.text, s.x, s.y);
    out.fillStyle = f.c;
    out.fillText(f.text, s.x, s.y);
  }
  out.globalAlpha = 1;
  if (mode !== "play" || !P) return;
  for (const s of signs) {
    if (Math.abs(s.px - P.x) < 2.2 * TS && Math.abs(s.py - P.y) < 2 * TS) bubble(s.px, s.py - 22, TT(s.text), fs * 0.85);
  }
}

function bubble(wx, wy, text, fs) {
  const s = toScreen(wx, wy);
  out.font = `700 ${Math.round(fs)}px "Baloo 2", ui-rounded, "Nunito", "Arial Rounded MT Bold", "Comic Sans MS", system-ui, sans-serif`;
  const maxW = Math.min(cv.width * 0.6, fs * 16);
  const words = text.split(" "), lines = [];
  let line = "";
  for (const w of words) { const t = line ? line + " " + w : w; if (out.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; }
  lines.push(line);
  const lh = fs * 1.25, pad = fs * 0.6;
  const w = Math.max(...lines.map((l) => out.measureText(l).width)) + pad * 2, h = lines.length * lh + pad * 1.4;
  let x = Math.max(8, Math.min(cv.width - w - 8, s.x - w / 2));
  const y = Math.max(8, s.y - h - fs * 0.6);
  out.fillStyle = "#fff"; out.strokeStyle = "#ff8fc6"; out.lineWidth = Math.max(2, fs / 6);
  out.beginPath(); out.roundRect(x, y, w, h, fs * 0.7); out.fill(); out.stroke();
  out.beginPath(); out.moveTo(s.x - fs * 0.4, y + h - 1); out.lineTo(s.x, y + h + fs * 0.6); out.lineTo(s.x + fs * 0.4, y + h - 1); out.fill();
  out.fillStyle = "#7a2d5b"; out.textAlign = "center";
  lines.forEach((l, i) => out.fillText(l, x + w / 2, y + pad * 0.7 + lh * (i + 0.5)));
}
