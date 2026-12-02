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
const PHYS = { grav: 0.55, gravCut: 1.1, jump: -11.6, walk: 4.4, run: 6.2, maxFall: 12, coyote: 7, buffer: 8 };

// Input, filled by main.js: held keys and one-shot presses (edges) for the next step.
const held = { left: false, right: false, up: false, down: false, jump: false, run: false };
const edges = { jump: false, up: false, down: false };

let G = null;      // the level being played
let R = null;      // the room you are in
let P = null;      // the player
let mode = "title"; // title | play | fade | card | pause
let fade = null;
const cam = { x: 0, y: 0, px: 0, py: 0 };
const pops = [];   // floating texts
const parts = [];  // particles

// ---------- rooms ----------
function buildRoom(id, def) {
  const w = Math.max(...def.map.map((r) => r.length));
  const grid = def.map.map((r) => r.padEnd(w, " ").split(""));
  const room = {
    id, name: def.name, theme: def.theme, w, h: grid.length, grid,
    gems: [], items: [], doors: [], exits: [], enemies: [], start: null, cache: null, dirty: true
  };
  grid.forEach((row, y) => row.forEach((c, x) => {
    let keep = false;
    if (c === "o") room.gems.push({ x, y, taken: false });
    else if ("rgby".includes(c)) room.items.push({ k: c, x, y, taken: false });
    else if (/[1-9]/.test(c)) room.doors.push({ n: c, x, y, room: id });
    else if (c === "X") room.exits.push({ x, y });
    else if (c === "@") room.start = { x, y };
    else if (c === "w") room.enemies.push({ kind: "w", x: x * TS + 3, y: (y + 1) * TS - 22, w: 26, h: 22, vx: -0.9, vy: 0, dead: 0 });
    else if (c === "v") room.enemies.push({ kind: "v", x: x * TS + 4, y: y * TS + 8, y0: y * TS + 8, w: 24, h: 16, vx: 1.3, t: x * 0.7, dead: 0 });
    else keep = true;
    if (!keep) row[x] = " ";
  }));
  return room;
}

function cell(x, y) {
  if (x < 0 || x >= R.w || y < 0) return "#";
  if (y >= R.h) return " ";
  return R.grid[y][x];
}
const isSolid = (c) => c === "#" || c === "T" || c === "R" || c === "G" || c === "B" || c === "Y";
const isLadder = (x, y) => cell(x, y) === "|";
// you can stand on a plank and on the top of a ladder
const isLedge = (x, y) => cell(x, y) === "=" || (isLadder(x, y) && !isLadder(x, y - 1));

// ---------- levels ----------
function startLevel(li) {
  const lv = LEVELS[li];
  G = { li, lv, rooms: {}, keys: new Set(), gems: 0, total: 0, time: 0, check: null, lockMsg: 0 };
  for (const [id, def] of Object.entries(lv.rooms)) {
    const room = buildRoom(id, def);
    G.rooms[id] = room;
    G.total += room.gems.length;
  }
  P = { x: 0, y: 0, px: 0, py: 0, w: 22, h: 40, vx: 0, vy: 0, onGround: false, face: 1, coyote: 0, buffer: 0,
    inv: 0, hearts: 3, climb: false, drop: 0, walk: 0 };
  const sr = G.rooms[lv.start];
  enterRoom(lv.start, sr.start.x, sr.start.y);
  pops.length = parts.length = 0;
  mode = "play";
  onHud();
}

function enterRoom(id, cx, cy) {
  R = G.rooms[id];
  P.x = cx * TS + (TS - P.w) / 2;
  P.y = (cy + 1) * TS - P.h;
  P.vx = P.vy = 0; P.climb = false; P.drop = 0; P.onGround = true;
  P.px = P.x; P.py = P.y;
  G.check = { room: id, x: cx, y: cy };
  snapCam();
  onHud();
}

function partner(d) {
  for (const room of Object.values(G.rooms)) for (const o of room.doors) if (o.n === d.n && o !== d) return o;
  return null;
}

// ---------- camera ----------
function camTarget() {
  const { vw, vh } = view();
  let tx = P.x + P.w / 2 - vw / 2 + P.face * vw * 0.08;
  let ty = P.y + P.h / 2 - vh * 0.55;
  const rw = R.w * TS, rh = R.h * TS;
  tx = rw <= vw ? (rw - vw) / 2 : Math.max(0, Math.min(rw - vw, tx));
  ty = rh <= vh ? (rh - vh) / 2 : Math.max(0, Math.min(rh - vh, ty));
  return [tx, ty];
}
function snapCam() { [cam.x, cam.y] = camTarget(); cam.px = cam.x; cam.py = cam.y; }

// ---------- messages and particles ----------
function pop(text, x, y, col = "#fff") { pops.push({ text, x, y, t: 70, col }); }
function burst(x, y, col, n = 10) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = 1 + Math.random() * 3;
    parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1.5, t: 30 + Math.random() * 20, col });
  }
}

// ---------- the player ----------
const overlap = (a, b, m = 0) => a.x + m < b.x + b.w && a.x + a.w - m > b.x && a.y + m < b.y + b.h && a.y + a.h - m > b.y;
const centreCol = () => Math.floor((P.x + P.w / 2) / TS);
const feetRow = () => Math.floor((P.y + P.h - 1) / TS);

function ladderAtBody() {
  const cx = centreCol();
  if (Math.abs(P.x + P.w / 2 - (cx + 0.5) * TS) > 12) return false;
  for (let y = Math.floor(P.y / TS); y <= feetRow(); y++) if (isLadder(cx, y)) return true;
  return false;
}

function doorHere() {
  if (!P.onGround) return null;
  const mx = P.x + P.w / 2, feet = P.y + P.h;
  const near = (d) => Math.abs(mx - (d.x + 0.5) * TS) < 14 && Math.abs(feet - (d.y + 1) * TS) < 3;
  return R.doors.find(near) || (R.exits.find(near) ? "exit" : null);
}

function touchLock(x, y) {
  const c = cell(x, y);
  if (!"RGBY".includes(c) || c === " ") return;
  const k = c.toLowerCase();
  if (G.keys.has(k)) openLock(x, y, c);
  else if (G.time - G.lockMsg > 90) {
    G.lockMsg = G.time;
    pop(LOCK_NEED[k], (x + 0.5) * TS, y * TS - 8, KEY_COLOUR[k]);
    SFX.locked();
  }
}

function openLock(x, y, c) {
  const todo = [[x, y]];
  while (todo.length) {
    const [cx, cy] = todo.pop();
    if (cell(cx, cy) !== c) continue;
    R.grid[cy][cx] = " ";
    burst((cx + 0.5) * TS, (cy + 0.5) * TS, KEY_COLOUR[c.toLowerCase()], 6);
    todo.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
  }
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
        P.y = row * TS - P.h; P.vy = 0; P.onGround = true; return;
      }
    }
  } else if (dy < 0) {
    const row = Math.floor(P.y / TS);
    for (let x = l; x <= r; x++) if (isSolid(cell(x, row))) { touchLock(x, row); P.y = (row + 1) * TS; P.vy = 0; return; }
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
  P.climb = false;
  onHud();
}

// back to the last door you came through (or the start); keys and gems stay
function respawn(msg) {
  const c = G.check;
  if (R.id !== c.room) R = G.rooms[c.room];
  if (P.hearts <= 0) P.hearts = 3;
  enterRoom(c.room, c.x, c.y);
  P.inv = 90;
  if (msg) pop(msg, P.x + P.w / 2, P.y - 10, "#ffd0d0");
}

function step() {
  if (mode === "fade") return stepFade();
  if (mode !== "play") return;
  G.time++;
  P.px = P.x; P.py = P.y; cam.px = cam.x; cam.py = cam.y;
  if (P.inv > 0) P.inv--;
  if (P.drop > 0) P.drop--;
  const ax = (held.right ? 1 : 0) - (held.left ? 1 : 0);
  if (edges.jump) P.buffer = PHYS.buffer; else if (P.buffer > 0) P.buffer--;

  // doors and the exit (↑)
  if (edges.up) {
    const d = doorHere();
    if (d === "exit") { clearEdges(); return finishLevel(); }
    if (d) { clearEdges(); return useDoor(d); }
  }

  // ladders
  if (!P.climb) {
    if (held.up && ladderAtBody() && P.buffer === 0) P.climb = true;
    else if (held.down && P.onGround && isLadder(centreCol(), feetRow() + 1)) { P.climb = true; P.y += 4; }
    if (P.climb) { P.vx = 0; P.vy = 0; P.onGround = false; }
  }

  if (P.climb) stepClimb(ax);
  else stepWalk(ax);

  stepWorld();
  clearEdges();

  // the camera follows smoothly
  const [tx, ty] = camTarget();
  cam.x += (tx - cam.x) * 0.12;
  cam.y += (ty - cam.y) * 0.14;
}

function clearEdges() { edges.jump = edges.up = edges.down = false; }

function stepClimb(ax) {
  const cx = centreCol();
  P.x += ((cx + 0.5) * TS - P.w / 2 - P.x) * 0.3;
  if (P.buffer > 0) { // jump off the ladder
    P.climb = false; P.buffer = 0; P.vy = -8.5; P.vx = ax * 3; SFX.jump(); return;
  }
  if (ax && !held.up && !held.down) { P.climb = false; P.vx = ax * 2; return; }
  const vy = held.up ? -2.8 : held.down ? 2.8 : 0;
  if (!vy) return;
  P.walk += Math.abs(vy);
  P.y += vy;
  if (vy < 0 && isSolid(cell(cx, Math.floor(P.y / TS)))) P.y = (Math.floor(P.y / TS) + 1) * TS;
  const fr = feetRow();
  if (!isLadder(cx, fr)) {
    if (vy < 0 && isLadder(cx, fr + 1)) { // climbed out at the top
      P.y = (fr + 1) * TS - P.h; P.climb = false; P.onGround = true; P.vy = 0;
    } else if (vy > 0) { // reached the bottom
      if (isSolid(cell(cx, fr)) || isLedge(cx, fr)) P.y = fr * TS - P.h;
      P.climb = false;
      P.onGround = isSolid(cell(cx, fr)) || isLedge(cx, fr);
    }
  }
}

function stepWalk(ax) {
  const top = held.run ? PHYS.run : PHYS.walk;
  if (ax) {
    P.face = ax;
    const acc = P.onGround ? (Math.sign(P.vx) === -ax ? 0.9 : 0.55) : 0.38;
    P.vx += ax * acc;
    if (Math.abs(P.vx) > top) P.vx = Math.sign(P.vx) * Math.max(top, Math.abs(P.vx) - 0.25);
  } else {
    P.vx *= P.onGround ? 0.72 : 0.95;
    if (Math.abs(P.vx) < 0.1) P.vx = 0;
  }
  P.vy += P.vy < 0 && !held.jump ? PHYS.gravCut : PHYS.grav;
  if (P.vy > PHYS.maxFall) P.vy = PHYS.maxFall;
  P.coyote = P.onGround ? PHYS.coyote : P.coyote - 1;
  // ↓ on a plank drops you through it
  if (edges.down && P.onGround) {
    const l = Math.floor((P.x + 1) / TS), r = Math.floor((P.x + P.w - 1) / TS), row = feetRow() + 1;
    const onPlank = [l, r].every((x) => !isSolid(cell(x, row))) && [l, r].some((x) => cell(x, row) === "=");
    if (onPlank) { P.drop = 14; P.onGround = false; P.coyote = 0; }
  }
  if (P.buffer > 0 && P.coyote > 0) {
    P.vy = PHYS.jump; P.buffer = 0; P.coyote = 0; P.onGround = false; SFX.jump();
  }
  moveX(P.vx);
  P.onGround = false;
  moveY(P.vy);
  if (P.onGround) P.walk += Math.abs(P.vx);
}

function stepWorld() {
  const box = { x: P.x, y: P.y, w: P.w, h: P.h };
  // spikes: a heart less and back to the last door
  const l = Math.floor((P.x + 2) / TS), r = Math.floor((P.x + P.w - 2) / TS), fr = Math.floor((P.y + P.h - 2) / TS);
  for (let x = l; x <= r; x++) if (cell(x, fr) === "^" && P.y + P.h > fr * TS + 12) {
    P.inv = 0; P.hearts--; SFX.hurt();
    return respawn(P.hearts > 0 ? T("Ouch, spikes!", "Au, stekels!") : T("Ouch! Try again.", "Au! Probeer het nog eens."));
  }
  if (P.y > R.h * TS + 40) { P.hearts--; SFX.hurt(); return respawn(T("Whoops!", "Oeps!")); }

  for (const gm of R.gems) if (!gm.taken && overlap(box, { x: gm.x * TS + 8, y: gm.y * TS + 6, w: 16, h: 20 })) {
    gm.taken = true; G.gems++; SFX.gem(); burst((gm.x + 0.5) * TS, (gm.y + 0.5) * TS, "#9ff3ff", 6); onHud();
  }
  for (const it of R.items) if (!it.taken && overlap(box, { x: it.x * TS + 4, y: it.y * TS + 4, w: 24, h: 24 })) {
    it.taken = true; G.keys.add(it.k); SFX.key();
    burst((it.x + 0.5) * TS, (it.y + 0.5) * TS, KEY_COLOUR[it.k], 18);
    pop(KEY_NAME[it.k], (it.x + 0.5) * TS, it.y * TS - 6, KEY_COLOUR[it.k]);
    onHud();
  }

  for (const e of R.enemies) {
    if (e.dead) { e.dead++; continue; }
    if (e.kind === "w") stepWalker(e); else stepBat(e);
    if (!overlap(box, e, 3)) continue;
    const stomp = P.vy > 0 && P.py + P.h <= e.y + 10;
    if (stomp) {
      e.dead = 1; P.vy = held.jump ? -11 : -7; SFX.stomp();
      burst(e.x + e.w / 2, e.y + e.h / 2, e.kind === "w" ? "#c79cff" : "#a58ad8", 10);
    } else hurt(e.x + e.w / 2);
  }
  R.enemies = R.enemies.filter((e) => e.dead < 40);

  for (const p of parts) { p.x += p.vx; p.y += p.vy; p.vy += 0.15; p.t--; }
  for (let i = parts.length - 1; i >= 0; i--) if (parts[i].t <= 0) parts.splice(i, 1);
  for (const p of pops) { p.t--; p.y -= 0.5; }
  for (let i = pops.length - 1; i >= 0; i--) if (pops[i].t <= 0) pops.splice(i, 1);
}

// walkers turn at walls, edges and spikes
function stepWalker(e) {
  e.vy = Math.min(e.vy + PHYS.grav, PHYS.maxFall);
  e.y += e.vy;
  const row = Math.floor((e.y + e.h) / TS);
  const l = Math.floor(e.x / TS), r = Math.floor((e.x + e.w - 1) / TS);
  for (let x = l; x <= r; x++) if (isSolid(cell(x, row)) || isLedge(x, row)) { e.y = row * TS - e.h; e.vy = 0; break; }
  e.x += e.vx;
  const front = e.vx > 0 ? Math.floor((e.x + e.w) / TS) : Math.floor(e.x / TS);
  const fr = Math.floor((e.y + e.h - 1) / TS);
  const ground = isSolid(cell(front, fr + 1)) || isLedge(front, fr + 1);
  if (isSolid(cell(front, fr)) || cell(front, fr) === "^" || (e.vy === 0 && !ground)) { e.x -= e.vx; e.vx = -e.vx; }
}

function stepBat(e) {
  e.t += 0.05;
  e.x += e.vx;
  const front = e.vx > 0 ? Math.floor((e.x + e.w) / TS) : Math.floor(e.x / TS);
  if (isSolid(cell(front, Math.floor((e.y + e.h / 2) / TS)))) { e.x -= e.vx; e.vx = -e.vx; }
  e.y = e.y0 + Math.sin(e.t) * 14;
}

// ---------- doors ----------
function useDoor(d) {
  const to = partner(d);
  if (!to) return;
  SFX.door();
  mode = "fade";
  fade = { t: 0, to };
}

function stepFade() {
  fade.t++;
  if (fade.t === 14) {
    const hearts = P.hearts;
    enterRoom(fade.to.room, fade.to.x, fade.to.y);
    P.hearts = hearts;
  }
  if (fade.t >= 28) { mode = "play"; fade = null; }
}

// hooks filled in by main.js
let onHud = () => {};
let finishLevel = () => {};
