// Tiny Chicken: the state of the game and its physics, one fixed step of 1/60 s at a time (step()).
// Like Timmy: held keys in `held`, one-shot presses in `edges` (cleared every step); render() never changes state.
const TS = 16;
// Timmy's feel at half the tile size: the same timing, half the distances. Plus a flap in the air and a flutter.
const PHYS = {
  grav: 0.275, gravCut: 0.55, jump: -5.8, flap: -3.6, walk: 1.65, accGround: 0.3, accAir: 0.18,
  maxFall: 6, flutter: 0.7, coyote: 7, buffer: 8, climb: 1.1
};
const BOUNCE = { p: [-8.2, -5], s: [-7.7, -4.8], g: [-5.6, -4.2] }; // [jump held, not held]
const PLAT = { p: { top: 13, half: 10 }, s: { top: 15, half: 10 }, c: { top: 21, half: 13 }, d: { top: 7, half: 7 }, g: { top: 19, half: 7 } };
const CHICK_GAP = 11; // steps of Tiny's trail between two following chicks
const EGG_COLOURS = ["#ffd1e8", "#d9c8ff", "#c8f3ff", "#fff3b0", "#c9f7d4", "#ffd9c2"];

const held = { left: false, right: false, up: false, down: false, jump: false };
const edges = { jump: false, up: false, down: false };

let mode = "title"; // title, play, pause, win
let TICK = 0;          // steps since the page opened (for animations)
let grid = [], LW = 0, LH = 0;
let P = null;
let cam = { x: 0, y: 0 };
let worms = [], chicks = [], animals = [], eggs = [], nests = [], signs = [], parts = [], floats = [], flies = [];
let coop = null, trail = [], stats = null, check = null, winT = 0;
let cacheDirty = true;

// ---------- the map ----------
function cell(x, y) {
  if (x < 0 || x >= LW) return "#";
  if (y < 0) return " ";
  if (y >= LH) return "#";
  return grid[y][x];
}
function isSolid(x, y) { const c = cell(x, y); return c === "#" || c === "H"; }
function isLedge(x, y) { const c = cell(x, y); return c === "=" || c === "Y" || (c === "L" && cell(x, y - 1) !== "L"); }
function isLadder(x, y) { return cell(x, y) === "L"; }

// how far an animal can walk from its cell: along the floor, not into a wall, off an edge, into thistles or water
function walkRange(cx, cy, maxTiles, half) {
  const ok = (x) => !isSolid(x, cy) && cell(x, cy) !== "^" && cell(x, cy) !== "~" && (isSolid(x, cy + 1) || isLedge(x, cy + 1));
  let l = cx, r = cx;
  while (l - 1 >= cx - maxTiles && ok(l - 1)) l--;
  while (r + 1 <= cx + maxTiles && ok(r + 1)) r++;
  return { min: l * TS + half, max: (r + 1) * TS - half };
}

function loadLevel() {
  grid = LEVEL.map.map((r) => r.split(""));
  LH = grid.length; LW = grid[0].length;
  worms = []; chicks = []; animals = []; eggs = []; nests = []; parts = []; floats = []; flies = [];
  signs = LEVEL.signs.map((s) => ({ ...s, px: s.x * TS + 8, py: (s.y + 1) * TS }));
  let start = { x: 2, y: 17 };
  for (let y = 0; y < LH; y++) for (let x = 0; x < LW; x++) {
    const c = grid[y][x], px = x * TS + 8, py = (y + 1) * TS;
    if ("wGCpscdgbknX@".includes(c)) grid[y][x] = c === "d" ? "~" : " ";
    if (c === "w" || c === "G") worms.push({ x: px, y: py, gold: c === "G", got: false, ph: (x * 7 + y * 3) % 10 });
    else if (c === "C") chicks.push({ x: px, y: py, hx: px, hy: py, n: chicks.length, follow: false, home: false, face: 1, hop: 0 });
    else if (c === "n") nests.push({ x: px, y: py, on: false });
    else if (c === "@") start = { x: px, y: py };
    else if (c === "X") coop = { x: px, y: py };
    else if (c === "b") animals.push({ k: "b", x: px, y: py, hx: px, hy: py, vx: 0, vy: 0, fly: 0, face: 1, t: 0 });
    else if (c === "k") animals.push({ k: "k", x: px, y: py, wake: 0, t: 0 });
    else if (c === "d") animals.push({ k: "d", x: px, y: py - TS + 3, hx: px, hy: py - TS + 3, dx: 0, ph: x * 1.7, face: x % 2 ? 1 : -1, t: 0 });
    else if ("pscg".includes(c)) {
      const half = { p: 10, s: 10, c: 14, g: 7 }[c];
      const r = walkRange(x, y, c === "p" ? 0 : 7, half);
      animals.push({ k: c, x: px, y: py, hx: px, min: r.min, max: r.max, dir: x % 2 ? 1 : -1, dx: 0, pause: 30, squash: 0, dizzy: 0, chase: false, honk: 0, say: 0, t: 0, open: 0 });
    }
  }
  stats = { worms: 0, total: worms.filter((w) => !w.gold).length, gold: false, eggs: 0, steps: 0, chicks: 0 };
  check = { ...start };
  P = {
    x: start.x, y: start.y, w: 10, h: 15, vx: 0, vy: 0, face: 1, ground: true, coy: 0, buf: 0, flap: true,
    flutter: false, flapT: 0, climb: false, drop: 0, ride: null, inv: 0, knock: 0, feathers: 3, idle: 0,
    peck: 0, sleep: false, dead: 0, walkT: 0, happy: 0, eggDone: 0, said: 0
  };
  trail = [];
  for (let i = 0; i < 12; i++) flies.push(makeFly(i));
  cam.x = P.x - 160; cam.y = P.y - 120;
  cacheDirty = true;
  winT = 0;
}

function makeFly(i) {
  // butterflies flutter over the grass, each around its own home
  const x = (i * 15 + 6) % LW;
  let y = 0;
  while (y < LH - 1 && !isSolid(x, y)) y++;
  const hx = x * TS + 8, hy = y * TS - 20 - (i % 3) * 8;
  return { hx, hy, x: hx, y: hy, ph: i * 1.3, c: ["#ff7ac0", "#b78cff", "#7fd6ff", "#ffd45c"][i % 4] };
}

function startGame() {
  loadLevel();
  mode = "play";
  say(P.x, P.y - 24, T("Where are my chicks?!", "Waar zijn mijn kuikentjes?!"), "#ff4f9a");
  SFX.bawk();
}

// ---------- little helpers for effects ----------
function say(x, y, text, c = "#7a2d5b") { floats.push({ x, y, text, c, life: 90, max: 90 }); }
function burst(x, y, kind, n, spread = 1.5) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = Math.random() * spread + 0.3;
    parts.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - (kind === "heart" ? 1 : 0.5), kind,
      life: 40 + Math.random() * 30, c: ["#ff5fa8", "#ffd45c", "#b78cff", "#7fe0c0", "#7fd6ff"][i % 5]
    });
  }
}

// ---------- Tiny's physics ----------
function overlapsCells(x0, y0, x1, y1, test) {
  for (let cy = Math.floor(y0 / TS); cy <= Math.floor((y1 - 0.01) / TS); cy++)
    for (let cx = Math.floor(x0 / TS); cx <= Math.floor((x1 - 0.01) / TS); cx++) if (test(cx, cy)) return { cx, cy };
  return null;
}

function moveX(dx) {
  const p = P;
  p.x += dx;
  const half = p.w / 2;
  const hit = overlapsCells(p.x - half, p.y - p.h, p.x + half, p.y, isSolid);
  if (hit) {
    if (dx > 0) p.x = hit.cx * TS - half;
    else if (dx < 0) p.x = (hit.cx + 1) * TS + half;
    p.vx = 0;
    return true;
  }
  p.x = Math.max(half, Math.min(LW * TS - half, p.x));
  return false;
}

// platforms made of animals: their top, and how wide they are
function platOf(a) {
  const d = PLAT[a.k];
  if (!d) return null;
  if (a.k === "g" && a.dizzy > 0) return null;
  return { top: a.y - d.top + (a.squash > 0 ? 3 : 0), half: d.half };
}

function moveY(dy) {
  const p = P, half = p.w / 2 - 1;
  const prev = p.y;
  p.y += dy;
  p.ground = false;
  if (dy >= 0) {
    // tiles: a solid tile, or a ledge whose top we were above
    const row = Math.floor((p.y - 0.01) / TS);
    for (let cx = Math.floor((p.x - half) / TS); cx <= Math.floor((p.x + half) / TS); cx++) {
      if (isSolid(cx, row) || (p.drop <= 0 && isLedge(cx, row) && prev <= row * TS + 0.01 && !p.climb)) {
        p.y = row * TS; p.vy = 0; p.ground = true; p.ride = null;
        return;
      }
    }
    // animals you can land on
    for (const a of animals) {
      const pl = platOf(a);
      if (!pl || Math.abs(p.x - a.x) > pl.half + half) continue;
      if (prev <= pl.top + 2.5 && p.y >= pl.top) {
        if (a.k === "p" || a.k === "s" || a.k === "g") { bounceOn(a, pl.top); return; }
        p.y = pl.top; p.vy = 0; p.ground = true; p.ride = a;
        if (a.k === "d" && dy > 1) { SFX.quack(); say(a.x, a.y - 14, T("Quack!", "Kwak!"), "#d98a00"); }
        if (a.k === "c" && dy > 1 && a.say <= 0) { SFX.moo(); say(a.x, a.y - 28, T("Moooo!", "Boeeee!"), "#7a2d5b"); a.say = 200; }
        return;
      }
    }
    p.ride = null;
  } else {
    const row = Math.floor((p.y - p.h) / TS);
    for (let cx = Math.floor((p.x - half) / TS); cx <= Math.floor((p.x + half) / TS); cx++) {
      if (isSolid(cx, row)) { p.y = (row + 1) * TS + p.h; p.vy = 0; return; }
    }
  }
}

function bounceOn(a, top) {
  const p = P;
  const b = BOUNCE[a.k];
  p.y = top;
  p.vy = held.jump || held.up ? b[0] : b[1];
  p.flap = true; p.ground = false; p.ride = null;
  a.squash = 12;
  if (a.k === "p") { SFX.oink(); SFX.boing(); say(a.x, top - 8, T("Oink!", "Knor!"), "#e0457f"); burst(a.x, top, "heart", 5); }
  if (a.k === "s") { SFX.baa(); SFX.boing(); say(a.x, top - 8, T("Baaa!", "Bèèè!"), "#8a6aa8"); burst(a.x, top, "spark", 6); }
  if (a.k === "g") {
    a.dizzy = 220; a.chase = false;
    SFX.honk(); say(a.x, top - 8, T("Honk?!", "Gak?!"), "#7a2d5b"); burst(a.x, top, "star", 6);
  }
}

function hurt(fromX, msg) {
  const p = P;
  if (p.inv > 0 || p.dead) return;
  p.feathers--;
  p.inv = 100; p.knock = 16;
  p.vy = -4.8; p.vx = (p.x < fromX ? -1 : 1) * 2.4;
  p.climb = false; p.ride = null; p.sleep = false; p.idle = 0;
  SFX.hurt();
  burst(p.x, p.y - 8, "feather", 6, 1.2);
  say(p.x, p.y - 24, msg, "#e0245e");
  if (p.feathers <= 0) { p.dead = 50; say(p.x, p.y - 36, T("Oh dear, back to the nest!", "Oei, terug naar het nestje!"), "#e0245e"); }
}

function respawn() {
  const p = P;
  p.x = check.x; p.y = check.y; p.vx = p.vy = 0; p.feathers = 3; p.inv = 60; p.dead = 0; p.knock = 0;
  p.climb = false; p.ride = null; p.ground = true; p.flutter = false;
  trail = [];
  for (const c of chicks) if (c.follow) { c.x = p.x; c.y = p.y; }
  snapCam();
}

function nearLadder() {
  const cx = Math.floor(P.x / TS);
  return isLadder(cx, Math.floor((P.y - 4) / TS)) || (P.ground && isLadder(cx, Math.floor(P.y / TS)));
}

function stepPlayer() {
  const p = P;
  if (p.dead > 0) {
    p.dead--;
    p.vy = Math.min(p.vy + PHYS.grav, PHYS.maxFall);
    if (p.dead === 0) respawn();
    return;
  }
  if (p.inv > 0) p.inv--;
  if (p.knock > 0) p.knock--;
  if (p.drop > 0) p.drop--;
  if (p.peck > 0) p.peck--;
  if (p.happy > 0) p.happy--;
  if (p.flapT > 0) p.flapT--;

  const ladder = nearLadder();
  // ↑ jumps too, except where it climbs a ladder (so a jump on the arrow keys feels natural)
  const jumpEdge = edges.jump || (edges.up && !ladder && !p.climb);
  const jumpHeld = held.jump || (held.up && !ladder && !p.climb);
  const dir = p.knock > 0 ? 0 : (held.right ? 1 : 0) - (held.left ? 1 : 0);
  const anyInput = dir || held.jump || held.up || held.down;
  if (anyInput) { if (p.sleep) say(p.x, p.y - 24, T("Huh? I'm awake!", "Hè? Ik ben wakker!"), "#7a2d5b"); p.idle = 0; p.sleep = false; p.eggDone = 0; }

  // ---- the chicken ladder ----
  if (!p.climb && ladder && ((held.up && isLadder(Math.floor(p.x / TS), Math.floor((p.y - 4) / TS))) ||
      (held.down && p.ground && isLadder(Math.floor(p.x / TS), Math.floor(p.y / TS))))) {
    p.climb = true; p.vx = 0; p.vy = 0; p.ride = null;
  }
  if (p.climb) {
    const cx = Math.floor(p.x / TS);
    p.x += (cx * TS + 8 - p.x) * 0.3;
    const vy = held.up ? -PHYS.climb : held.down ? PHYS.climb : 0;
    p.walkT += vy ? 1 : 0;
    if (edges.jump || dir) {
      p.climb = false;
      if (edges.jump) { p.vy = PHYS.jump * 0.8; SFX.jump(); }
      p.vx = dir * PHYS.walk;
    } else {
      p.y += vy;
      const topRow = Math.floor((p.y - 4) / TS);
      if (vy < 0 && !isLadder(cx, topRow)) {
        // up past the top of the ladder: stand on it
        p.y = (topRow + 1) * TS; p.climb = false; p.ground = true;
      } else if (vy > 0 && isSolid(cx, Math.floor(p.y / TS))) {
        p.y = Math.floor(p.y / TS) * TS; p.climb = false; p.ground = true;
      } else if (!isLadder(cx, Math.floor((p.y - 2) / TS)) && !isLadder(cx, Math.floor(p.y / TS))) {
        p.climb = false;
      }
      p.ground = !p.climb;
      return;
    }
  }

  // ---- walking ----
  const target = dir * PHYS.walk;
  const acc = p.ground ? PHYS.accGround : PHYS.accAir;
  if (p.knock <= 0) p.vx += Math.max(-acc, Math.min(acc, target - p.vx));
  if (dir) p.face = dir;

  // ---- jumping, flapping, fluttering ----
  if (jumpEdge) p.buf = PHYS.buffer; else if (p.buf > 0) p.buf--;
  if (p.ground) { p.coy = PHYS.coyote; p.flap = true; } else if (p.coy > 0) p.coy--;
  if (p.buf > 0 && p.coy > 0) {
    p.vy = PHYS.jump; p.buf = 0; p.coy = 0; p.ground = false; p.ride = null;
    SFX.jump();
  } else if (jumpEdge && !p.ground && p.flap) {
    p.vy = Math.min(p.vy, PHYS.flap); p.flap = false; p.buf = 0; p.flapT = 16;
    SFX.flap();
    burst(p.x, p.y - 6, "feather", 3, 0.8);
  }
  // ↓: peck at the ground, or drop through a plank
  if (edges.down && p.ground && !p.ride) {
    const under = Math.floor(p.y / TS), cx = Math.floor(p.x / TS);
    if (isLedge(cx, under) && !isLadder(cx, under)) { p.drop = 10; p.y += 1; p.ground = false; }
    else if (p.peck <= 0) {
      p.peck = 14; SFX.peck();
      for (const w of worms) if (!w.got && Math.abs(w.x - (p.x + p.face * 8)) < 10 && Math.abs(w.y - p.y) < 8) eatWorm(w);
    }
  }

  let g = p.vy < 0 && !jumpHeld && p.knock <= 0 ? PHYS.gravCut : PHYS.grav;
  p.vy += g;
  p.flutter = !p.ground && p.vy > 0 && jumpHeld && p.knock <= 0;
  if (p.flutter) {
    p.vy = Math.min(p.vy, PHYS.flutter);
    if (TICK % 5 === 0) parts.push({ x: p.x - p.face * 6, y: p.y - 6, vx: -p.face * 0.3, vy: 0.2, kind: "spark", life: 26, c: ["#ff8fc6", "#b78cff", "#7fd6ff"][TICK % 3] });
  }
  p.vy = Math.min(p.vy, PHYS.maxFall);

  // riding an animal: it carries her along
  if (p.ride && p.ground) {
    const pl = platOf(p.ride);
    if (pl && Math.abs(p.x - p.ride.x) <= pl.half + p.w / 2 - 1) { moveX(p.ride.dx || 0); p.y = pl.top; }
    else p.ride = null;
  }

  moveX(p.vx);
  moveY(p.vy);
  // big animals are solid from the side: they gently push her out (she can only land on top)
  for (const a of animals) {
    const pl = platOf(a);
    if (!pl || a.k === "g" || a.k === "d" || p.ride === a) continue;
    const gap = pl.half + p.w / 2 - 2 - Math.abs(p.x - a.x);
    if (gap > 0 && p.y > pl.top + 3 && p.y - p.h < a.y) moveX(Math.sign(p.x - a.x || -p.face) * Math.min(gap, 2.5));
  }
  if (p.ground && Math.abs(p.vx) > 0.3) p.walkT++;
  if (p.ground && p.vy === 0 && p.prevAir > 14) burst(p.x, p.y, "dust", 4, 0.8);
  p.prevAir = p.ground ? 0 : (p.prevAir || 0) + 1;

  // ---- what she touches ----
  const box = { x0: p.x - 4, y0: p.y - p.h + 3, x1: p.x + 4, y1: p.y };
  const thorn = overlapsCells(box.x0, box.y0 + 4, box.x1, box.y1, (cx, cy) => cell(cx, cy) === "^");
  if (thorn && p.inv <= 0) { hurt(thorn.cx * TS + 8, T("Ouch, prickly!", "Au, prikkels!")); p.vy = -6; }
  if (cell(Math.floor(p.x / TS), Math.floor((p.y - 3) / TS)) === "~") {
    SFX.splash(); burst(p.x, p.y - 4, "drop", 14, 2);
    say(p.x, p.y - 20, T("Splash! Chickens can't swim!", "Plons! Kippen kunnen niet zwemmen!"), "#2b7fd6");
    p.dead = 1; p.feathers = Math.max(1, p.feathers); respawn();
    return;
  }

  // ---- idle: lay an egg, then doze off ----
  if (!anyInput && p.ground && !p.ride && Math.abs(p.vx) < 0.05) {
    p.idle++;
    if (p.idle === 300 && !p.eggDone) layEgg();
    if (p.idle === 620) { p.sleep = true; }
  } else if (!anyInput) p.idle = 0;
}

function layEgg() {
  const p = P;
  p.eggDone = 1;
  eggs.push({ x: p.x - p.face * 11, y: p.y, c: EGG_COLOURS[stats.eggs % EGG_COLOURS.length], t: 0 });
  if (eggs.length > 8) eggs.shift();
  stats.eggs++;
  SFX.plop(); SFX.bawk();
  say(p.x, p.y - 26, T("Plop! An egg?!", "Plop! Een ei?!"), "#ff4f9a");
  burst(p.x, p.y - 4, "heart", 4);
}

function eatWorm(w) {
  w.got = true;
  P.peck = 10;
  if (w.gold) {
    stats.gold = true;
    SFX.gold();
    say(w.x, w.y - 18, T("A GOLDEN worm!!", "Een GOUDEN worm!!"), "#d99a00");
    burst(w.x, w.y - 6, "star", 16, 2.2);
  } else {
    stats.worms++;
    SFX.slurp();
    say(w.x, w.y - 14, T("Slurp!", "Slurp!"), "#e0457f");
    burst(w.x, w.y - 4, "spark", 6);
  }
  onHud();
}

// ---------- worms, chicks, nests, the coop ----------
function stepThings() {
  const p = P;
  for (const w of worms) {
    if (w.got) continue;
    if (Math.abs(w.x - p.x) < 9 && p.y > w.y - 12 && p.y - p.h < w.y) eatWorm(w);
  }
  for (const n of nests) {
    if (!n.on && Math.abs(n.x - p.x) < 10 && Math.abs(n.y - p.y) < 6) {
      nests.forEach((m) => { m.on = false; });
      n.on = true; check = { x: n.x, y: n.y };
      p.feathers = 3;
      SFX.nest(); say(n.x, n.y - 22, T("Cosy nest saved!", "Knus nestje bewaard!"), "#ff4f9a");
      burst(n.x, n.y - 6, "heart", 6);
      onHud();
    }
  }
  // Tiny's trail, for the chicks that follow her (only when she moves, so they gather round her when she stops)
  const last = trail[trail.length - 1];
  if (!last || Math.hypot(last.x - p.x, last.y - p.y) > 0.6) {
    trail.push({ x: p.x, y: p.y, f: p.face });
    if (trail.length > 80) trail.shift();
  }
  let order = 0;
  for (const c of chicks) {
    if (c.home) continue;
    if (c.hop > 0) c.hop--;
    if (!c.follow) {
      if (Math.abs(c.x - p.x) < 12 && Math.abs(c.y - p.y) < 14 && !p.dead) {
        c.follow = true; stats.chicks++;
        SFX.chick(); p.happy = 40;
        say(c.x, c.y - 16, [T("Peep! Mummy!", "Piep! Mama!"), T("Peep peep! Found me!", "Piep piep! Gevonden!"), T("Yay! Cuddles!", "Joepie! Knuffel!")][stats.chicks - 1], "#e09a00");
        burst(c.x, c.y - 4, "heart", 10, 2);
        onHud();
      } else if (Math.abs(c.x - p.x) < 80 && TICK % 90 === c.n * 20) { SFX.peep(); say(c.x, c.y - 12, T("peep!", "piep!"), "#e09a00"); c.hop = 12; }
      if (p.x !== c.x) c.face = p.x > c.x ? 1 : -1;
      continue;
    }
    order++;
    const idx = Math.max(0, trail.length - 1 - order * CHICK_GAP);
    const tp = trail[idx] || { x: p.x, y: p.y };
    const ox = c.x;
    c.x += (tp.x - c.x) * 0.35;
    c.y += (tp.y - c.y) * 0.35;
    if (Math.abs(c.x - ox) > 0.2) { c.face = c.x > ox ? 1 : -1; if (c.hop <= 0) c.hop = 10; }
  }
  // the coop: everyone home?
  if (coop && mode === "play" && Math.abs(p.x - coop.x) < 12 && Math.abs(p.y - coop.y) < 8 && !p.dead) {
    if (stats.chicks === chicks.length) win();
    else if (p.said <= 0) {
      SFX.no(); p.said = 120;
      say(coop.x, coop.y - 40, T(`Not everyone is here yet! ${stats.chicks}/${chicks.length} chicks`, `Nog niet iedereen is er! ${stats.chicks}/${chicks.length} kuikentjes`), "#e0245e");
    }
  }
  if (p.said > 0) p.said--;
}

function win() {
  mode = "win"; winT = 0;
  SFX.win();
  P.happy = 400;
  say(coop.x, coop.y - 44, T("Hooray! Everyone is home!", "Hoera! Iedereen is thuis!"), "#ff4f9a");
}

function stepWin() {
  winT++;
  if (winT % 6 === 0) burst(coop.x + (Math.random() - 0.5) * 120, coop.y - 60 - Math.random() * 40, Math.random() < 0.5 ? "heart" : "confetti", 3, 1.6);
  // the chicks hop into the coop one by one
  chicks.forEach((c, i) => {
    if (c.home || winT < 20 + i * 25) return;
    c.x += (coop.x - c.x) * 0.12; c.y += (coop.y - c.y) * 0.12;
    if (c.hop <= 0) c.hop = 10;
    c.hop--;
    if (Math.abs(c.x - coop.x) < 2) { c.home = true; SFX.peep(); burst(coop.x, coop.y - 8, "heart", 4); }
  });
  if (winT === 150) { finishLevel(); }
}

// ---------- the animals ----------
function stepAnimals() {
  const p = P;
  for (const a of animals) {
    a.t++;
    a.dx = 0;
    if (a.squash > 0) a.squash--;
    if (a.say > 0) a.say--;
    const near = Math.abs(a.x - p.x), dy = Math.abs(a.y - p.y);
    switch (a.k) {
      case "p":
        if (a.t % 400 === 199 && near < 120) { SFX.oink(); say(a.x, a.y - 22, T("oink", "knor"), "#e0457f"); }
        break;
      case "s": wander(a, 0.35); if (a.t % 500 === 250 && near < 140) { SFX.baa(); say(a.x, a.y - 22, T("baa", "bè"), "#8a6aa8"); } break;
      case "c": wander(a, 0.45); if (a.t % 600 === 300 && near < 160 && P.ride !== a) { SFX.moo(); say(a.x, a.y - 30, T("moo", "boe"), "#7a2d5b"); } break;
      case "d": {
        const nx = a.hx + Math.sin(TICK * 0.012 + a.ph) * 10;
        a.dx = nx - a.x; a.x = nx;
        if (Math.abs(a.dx) > 0.01) a.face = a.dx > 0 ? 1 : -1;
        a.y = a.hy + Math.round(Math.sin(TICK * 0.05 + a.ph));
        break;
      }
      case "g": stepGoose(a, near, dy); break;
      case "b": stepBird(a, near, dy); break;
      case "k":
        if (a.wake > 0) a.wake--;
        if (near < 14 && dy < 20 && a.wake <= 0) { a.wake = 240; SFX.meow(); say(a.x, a.y - 16, T("Mrrrow? ...zzz", "Mrrrauw? ...zzz"), "#8a6aa8"); }
        break;
    }
  }
  for (const f of flies) {
    f.x = f.hx + Math.sin(TICK * 0.013 + f.ph) * 40 + Math.sin(TICK * 0.05 + f.ph * 2) * 6;
    f.y = f.hy + Math.sin(TICK * 0.021 + f.ph) * 12;
  }
}

function wander(a, sp) {
  if (a.pause > 0) { a.pause--; return; }
  const nx = a.x + a.dir * sp;
  if (nx < a.min || nx > a.max) { a.dir *= -1; a.pause = 50 + Math.floor(Math.random() * 80); return; }
  a.dx = nx - a.x; a.x = nx;
  if (Math.random() < 0.004) a.pause = 80 + Math.floor(Math.random() * 120);
}

function stepGoose(a, near, dy) {
  const p = P;
  if (a.honk > 0) a.honk--;
  if (a.dizzy > 0) { a.dizzy--; if (a.dizzy === 0) say(a.x, a.y - 30, T("Hmph!", "Hmpf!"), "#7a2d5b"); return; }
  const sees = near < 6 * TS && dy < 3 * TS && p.inv <= 0 && !p.dead && mode === "play";
  if (sees && !a.chase && a.honk <= 0) { SFX.honk(); say(a.x, a.y - 30, T("HONK!", "GAK GAK!"), "#e0245e"); a.honk = 140; }
  a.chase = sees;
  if (a.chase) {
    a.dir = p.x > a.x ? 1 : -1;
    const nx = Math.max(a.min, Math.min(a.max, a.x + a.dir * 1.1));
    a.dx = nx - a.x; a.x = nx; a.pause = 0;
  } else wander(a, 0.5);
  a.open = a.chase && TICK % 20 < 10 ? 1 : 0;
  // touching her (not from above) costs a feather
  if (Math.abs(p.x - a.x) < 10 && p.y > a.y - 18 && p.y - p.h < a.y - 2 && p.inv <= 0 && !(p.vy < 0 && p.y < a.y - 10)) {
    hurt(a.x, T("Ouch! Nipped by the goose!", "Au! Gebeten door de gans!"));
  }
}

function stepBird(a, near, dy) {
  if (a.fly > 0) {
    a.fly--;
    a.vy = Math.max(a.vy - 0.04, -1.4);
    a.x += a.vx; a.y += a.vy;
    if (a.fly === 0) { a.x = a.hx; a.y = a.hy - 140; a.back = true; }
    return;
  }
  if (a.back) { // flying home again
    a.y += 1.2;
    if (a.y >= a.hy) { a.y = a.hy; a.back = false; }
    return;
  }
  if (near < 3.5 * TS && dy < 3 * TS) {
    a.fly = 300; a.vx = a.x > P.x ? 1.4 : -1.4; a.face = Math.sign(a.vx); a.vy = -0.6;
    SFX.tweet();
    return;
  }
  if (a.t % 70 === 0) a.face = Math.random() < 0.5 ? 1 : -1;
}

function stepParts() {
  for (const q of parts) {
    q.x += q.vx; q.y += q.vy; q.life--;
    if (q.kind === "feather") { q.vy = Math.min(q.vy + 0.03, 0.5); q.vx *= 0.97; q.x += Math.sin(q.life * 0.2) * 0.3; }
    else if (q.kind === "heart") { q.vy -= 0.01; q.vx *= 0.96; }
    else if (q.kind === "drop" || q.kind === "confetti") q.vy += 0.12;
    else { q.vx *= 0.94; q.vy *= 0.94; }
  }
  parts = parts.filter((q) => q.life > 0);
  for (const f of floats) { f.y -= 0.35; f.life--; }
  floats = floats.filter((f) => f.life > 0);
  // blossom petals drift down by the orchard
  if (TICK % 9 === 0) parts.push({ x: 147 * TS + Math.random() * 14 * TS, y: 2 * TS, vx: 0.3, vy: 0.4, kind: "petal", life: 400, c: Math.random() < 0.5 ? "#ffc2de" : "#fff0f7" });
  for (const e of eggs) e.t++;
}

// ---------- the camera ----------
function camTarget() {
  const { vw, vh } = view();
  let x = P.x - vw / 2 + P.face * 20;
  let y = P.y - vh * 0.68;
  x = Math.max(0, Math.min(LW * TS - vw, x));
  y = Math.max(0, Math.min(21 * TS + 8 - vh, y)); // nothing happens below row 21: keep the view on the farm, not the soil
  return { x, y };
}
function snapCam() { const t = camTarget(); cam.x = t.x; cam.y = t.y; }

function step() {
  TICK++;
  if (mode === "play" || mode === "win" || mode === "title") {
    if (mode === "play") { stepPlayer(); stats.steps++; }
    else if (mode === "win") stepWin();
    stepAnimals();
    stepThings();
    stepParts();
    const t = camTarget();
    cam.x += (t.x - cam.x) * 0.12;
    cam.y += (t.y - cam.y) * 0.1;
  }
  for (const k in edges) edges[k] = false;
}
