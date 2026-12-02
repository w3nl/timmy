#!/usr/bin/env node
// Checks every level in js/levels.js without a browser:
//  - every door digit appears exactly twice (one pair), one start, at least one exit;
//  - with the real jumps (3 tiles up; 4 across, less on a high jump) you can reach every key you need,
//    and the exit, from the start, going through doors and opening locks;
//  - reports gems you can never reach or touch mid-jump (a warning, not an error).
// Run: node tools/check.js

const path = require("path");
global.T = (en) => en;
const { LEVELS } = require(path.join(__dirname, "..", "js", "levels.js"));

// How far you get: 3 tiles up, and across 4 tiles on a flat or low jump, 3 when you also climb 2, 2 when you climb 3.
// (Measured with the walking speed of 3.3 px per step; running gets further, so this is on the safe side.)
const UP = 3, ACROSS = [4, 4, 3, 2];
let errors = 0;

function parse(room) {
  const w = Math.max(...room.map.map((r) => r.length));
  return room.map.map((r) => r.padEnd(w, " ").split(""));
}

function checkLevel(lv, li) {
  const rooms = {};
  const doors = {};
  let start = null, exits = [], keysAt = {}, gems = [];
  for (const [id, r] of Object.entries(lv.rooms)) {
    const g = parse(r);
    rooms[id] = g;
    g.forEach((row, y) => row.forEach((c, x) => {
      if (/[1-9]/.test(c)) (doors[c] = doors[c] || []).push({ room: id, x, y });
      if (c === "@") { if (start) err(`two starts`); start = { room: id, x, y }; }
      if (c === "X") exits.push({ room: id, x, y });
      if (/[rgby]/.test(c)) keysAt[c] = { room: id, x, y };
      if (c === "o") gems.push({ room: id, x, y });
    }));
  }
  function err(m) { console.log(`  ✗ level ${li + 1}: ${m}`); errors++; }
  if (!start) err("no start @");
  if (start && start.room !== lv.start) err(`start @ is in room "${start.room}", not in "${lv.start}"`);
  if (!exits.length) err("no exit X");
  for (const [d, list] of Object.entries(doors)) if (list.length !== 2) err(`door ${d} appears ${list.length}×, needs exactly 2`);
  for (const [k] of Object.entries(keysAt)) {
    const L = k.toUpperCase();
    if (!Object.values(rooms).some((g) => g.some((row) => row.includes(L)))) console.log(`  · level ${li + 1}: key ${k} opens nothing`);
  }
  if (!start) return;

  // reachability, growing the set of keys until nothing changes
  let keys = new Set(), reach;
  for (;;) {
    reach = search(rooms, doors, start, keys);
    const more = Object.entries(keysAt).filter(([k, p]) => !keys.has(k) && reach.has(`${p.room}:${p.x},${p.y}`));
    if (!more.length) break;
    more.forEach(([k]) => keys.add(k));
  }
  for (const e of exits) if (!reach.has(`${e.room}:${e.x},${e.y}`)) err(`exit in "${e.room}" (${e.x},${e.y}) is unreachable`);
  for (const [k, p] of Object.entries(keysAt)) if (!keys.has(k)) err(`key ${k} in "${p.room}" (${p.x},${p.y}) is unreachable`);
  const lost = gems.filter((p) => !reach.touched.has(`${p.room}:${p.x},${p.y}`));
  for (const p of lost) console.log(`  · level ${li + 1}: gem in "${p.room}" (${p.x},${p.y}) unreachable`);
  const cells = reach.size;
  console.log(`  ✓ level ${li + 1} (${lv.name}): ${Object.keys(rooms).length} rooms, ${Object.keys(doors).length} door pairs, keys ${[...keys].join("") || "-"}, ${gems.length - lost.length}/${gems.length} gems, ${cells} cells reachable`);
}

// A cell is where the player's feet are; the head is the cell above.
function search(rooms, doors, start, keys) {
  const solid = (g, x, y) => {
    if (y < 0 || x < 0 || x >= g[0].length) return true;
    if (y >= g.length) return false;
    const c = g[y][x];
    if (c === "#" || c === "T") return true;
    if (/[RGBY]/.test(c)) return !keys.has(c.toLowerCase());
    return false;
  };
  const ladder = (g, x, y) => y >= 0 && y < g.length && g[y][x] === "|";
  const floor = (g, x, y) => solid(g, x, y) || (y < g.length && g[y][x] === "=") || (ladder(g, x, y) && !ladder(g, x, y - 1));
  const free = (g, x, y) => !solid(g, x, y) && !solid(g, x, y - 1) && !(y < g.length && g[y][x] === "^");
  const stand = (g, x, y) => free(g, x, y) && (floor(g, x, y + 1) || ladder(g, x, y));
  // falls straight down from (x, y) until it lands; null in a pit or spikes
  const fall = (g, x, y) => {
    for (; y < g.length; y++) {
      if (!free(g, x, y)) return null;
      if (stand(g, x, y)) return y;
    }
    return null;
  };
  const seen = new Set(), q = [], touched = new Set();
  const touch = (room, x, y) => { touched.add(`${room}:${x},${y}`); touched.add(`${room}:${x},${y - 1}`); };
  const add = (room, x, y) => {
    const k = `${room}:${x},${y}`;
    touch(room, x, y);
    if (!seen.has(k)) { seen.add(k); q.push([room, x, y]); }
  };
  add(start.room, start.x, start.y);
  while (q.length) {
    const [room, x, y] = q.shift();
    const g = rooms[room];
    // ladders: up and down
    if (ladder(g, x, y) || ladder(g, x, y + 1)) {
      for (const dy of [-1, 1]) {
        const ny = y + dy;
        if ((ladder(g, x, ny) || ladder(g, x, ny + 1)) && free(g, x, ny)) add(room, x, ny);
      }
    }
    // drop through a plank
    if (y + 1 < g.length && g[y + 1][x] === "=") { const ly = fall(g, x, y + 2); if (ly != null) add(room, x, ly); }
    // jumps: rise straight up, move across at the top, fall down
    for (let r = 0; r <= UP; r++) {
      if (!free(g, x, y - r)) break;
      touch(room, x, y - r);
      for (const dir of [-1, 1]) {
        for (let d = 1; d <= ACROSS[r]; d++) {
          const nx = x + dir * d;
          if (!free(g, nx, y - r)) break;
          touch(room, nx, y - r);
          const ly = fall(g, nx, y - r);
          if (ly != null) add(room, nx, ly);
        }
      }
    }
    // doors (the digit is not part of the map once parsed, so look it up)
    const c = g[y][x];
    if (/[1-9]/.test(c)) for (const p of doors[c] || []) if (p.room !== room || p.x !== x || p.y !== y) add(p.room, p.x, p.y);
  }
  seen.touched = touched;
  return seen;
}

LEVELS.forEach(checkLevel);
if (errors) { console.log(`${errors} problem(s)`); process.exit(1); }
console.log("All levels OK");
