#!/usr/bin/env node
// Checks every level in js/levels.js without a browser:
//  - every door digit appears exactly twice (one pair), one start, at least one exit;
//  - with the real jumps (3 tiles up; 4 across, less on a high jump) and the tools Timmy has (found in an earlier
//    level, or in this one), you can reach every key and tool, and the exit, from the start, going through doors and
//    opening locks;
//  - no traps or dead ends: from every place you can get to, you can get out again (see below);
//  - says which tools a level needs (the exit or a key cannot be reached without them);
//  - reports gems you can never reach or touch mid-jump (a warning, not an error).
// Run: node tools/check.js

const path = require("path");
global.T = (en) => en;
const { LEVELS, plankAnchors, ceilingAnchors, soakCells } = require(path.join(__dirname, "..", "js", "levels.js"));

// How far you get: 3 tiles up, and across 4 tiles on a flat or low jump, 3 when you also climb 2, 2 when you climb 3.
// (Measured with the walking speed of 3.3 px per step; running gets further, so this is on the safe side.)
const UP = 3, ACROSS = [4, 4, 3, 2];
// The umbrella: floating at 1.5 px down for 3.3 across, about 0.45 rows down for every tile across. The hook: the ring the
// game picks (see hookFrom()), standing or in the middle of a jump; you hang below it and can jump from there.
const GLIDE_ROWS_PER_COL = 0.45, GLIDE_MAX = 30, HOOK_RANGE = 7;
const TOOL_LETTERS = { u: "umbrella", h: "hook", l: "lamp", d: "dive" };
const SEA_THEMES = ["reef", "sunken", "deep"]; // as in game.js: there w is a crab and v a pufferfish
// A lever (k) works like a key for the gates (Z), in every room. A hidden door (a room's hiddenDoors) can only be
// found, and used, with the flashlight. Darkness itself changes nothing here: you can always see a little around you.
// Ice (~) is solid ground like any other: slippery in the game, but the jumps are the same.
// A spring mushroom (*) or a bouncy jelly (j) throws you up about 6 tiles when you hold jump (the jelly hops,
// but you can always catch it on the ground). Across 2 tiles on such a high bounce.
// A puffy cloud (-) is a plank you can stand on for a moment: in the search it is a plank.
// Deep water (:) is like spikes: you may not stand or fall into it. A raft or lift (>) is a plank all along its track.
// With the diving gear (d) water is open: you swim from any water cell to the cells around it (with room for your head,
// to be on the safe side, though a diver fits through a tunnel one tile high), and from the top of open water you climb
// out onto a bank or plank right beside you. A gem, key or creature in the water lies in water (soakCells()).
// A rising-air marker (W) can be entered during a jump and ridden upward only with the umbrella.
// Lava (L) is like spikes: you may not stand or fall into it (a raft on it is a plank all along its track, as on water).
// A geyser (e, on the ground) throws you GEYSER_UP rows up when it blows (wait for it on the vent): like a bouncer.
// A lavafall (V) pours only now and then: you can always wait until it stops, so it is air. The lava giant (K) is
// beaten like the sea monster (M): it opens the gates, so it works like a lever.
const BOUNCE_UP = 6, BOUNCERS = "*j", GEYSER_UP = 6;
let errors = 0;
const reached = []; // per level: the cells the search reached and touched (for tools that reshape rooms)

function parse(room) {
  const w = Math.max(...room.map.map((r) => r.length));
  const g = room.map.map((r) => r.padEnd(w, " ").split(""));
  // Rafts and lifts (>, with a track of , or ;): you can wait for one anywhere along its track, so in the search every
  // cell it passes is a plank: the whole row of a raft's track, every row of a lift's track.
  // a room with power (the windmill) has no automatic eyes or rings, as in the game (buildRoom())
  const anchors = new Set(room.power ? [] : [...plankAnchors(room.map), ...ceilingAnchors(room.map, room.theme)].map(([x, y]) => `${x},${y}`)); // from the map as drawn, before rafts and lifts become planks
  const planks = [];
  g.forEach((row, y) => row.forEach((c, x) => {
    if (c !== ">" || row[x - 1] === ">") return;
    let x1 = x; while (row[x1 + 1] === ">") x1++;
    let a = x, b = x1; while (row[a - 1] === ",") a--; while (row[b + 1] === ",") b++;
    if (a < x || b > x1) { for (let i = a; i <= b; i++) planks.push([i, y]); return; }
    let t = y, u = y; while (t > 0 && g[t - 1][x] === ";") t--; while (u + 1 < g.length && g[u + 1][x] === ";") u++;
    for (let r = t; r <= u; r++) for (let i = x; i <= x1; i++) planks.push([i, r, room.power && r !== y]);
  }));
  for (const row of g) row.forEach((c, x) => { if (c === "," || c === ";" || c === ">") row[x] = " "; });
  // never over a key, a door or a lock in its way; in a room with power a lift stands still where it is drawn until the
  // lever (the k key) sets the mill going: the rest of its track is P, a plank only with that key
  for (const [x, y, power] of planks) if (g[y][x] === " ") g[y][x] = power ? "P" : "=";
  g.anchors = anchors;
  g.rings = [];
  g.forEach((row, y) => row.forEach((c, x) => { if (c === "+" || anchors.has(`${x},${y}`)) g.rings.push([x, y]); }));
  g.choc = ["candy", "sweets"].includes(room.theme);
  // the water as the game sees it (buildRoom()): things lying in it, then a lock, gate or hatch beside the water that
  // floods once it opens (floodOpened()); the water stops at a closed one, as in the game
  const wm = wetMap(room.map), wet = new Set(soakCells(wm).map(([x, y]) => `${x},${y}`));
  const water = (x, y) => (wm[y] || [])[x] === ":" || wet.has(`${x},${y}`);
  for (let more = true; more;) {
    more = false;
    wm.forEach((row, y) => row.forEach((c, x) => { if ("RGBYZD".includes(c) && !wet.has(`${x},${y}`) && (water(x - 1, y) || water(x + 1, y) || water(x, y - 1))) { wet.add(`${x},${y}`); more = true; } }));
  }
  g.wet = wet;
  return g;
}

// the map as the game sees its water: a raft's track over deep water is water as well (as in buildRoom())
function wetMap(map, soak = false) {
  const m = map.map((r) => r.split(""));
  const wet = [];
  m.forEach((row, y) => row.forEach((c, x) => {
    if (c !== ">" || row[x - 1] === ">") return;
    let x1 = x; while (row[x1 + 1] === ">") x1++;
    let a = x, b = x1; while (row[a - 1] === ",") a--; while (row[b + 1] === ",") b++;
    if (a < x || b > x1) for (let i = a; i <= b; i++) if ((m[y + 1] || [])[i] === ":") wet.push([i, y]);
  }));
  for (const [x, y] of wet) m[y][x] = ":";
  for (const row of m) row.forEach((c, x) => { if (c === ">" || c === ",") row[x] = " "; });
  if (!soak) return m;
  for (const [x, y] of soakCells(m)) m[y][x] = ":";
  return m;
}

const toolsIn = (lv) => Object.values(lv.rooms).flatMap((r) => r.map.join("").split("").filter((c) => TOOL_LETTERS[c]).map((c) => TOOL_LETTERS[c]));

function checkLevel(lv, li) {
  const rooms = {};
  const doors = {};
  let start = null, exits = [], keysAt = {}, leversAt = [], toolsAt = {}, gems = [], secrets = 0;
  for (const [id, r] of Object.entries(lv.rooms)) {
    const g = parse(r);
    rooms[id] = g;
    g.forEach((row, y) => row.forEach((c, x) => {
      if (/[1-9]/.test(c)) (doors[c] = doors[c] || []).push({ room: id, x, y, hidden: (lv.rooms[id].hiddenDoors || []).includes(c) });
      if (c === "a" && ["snow", "ice"].includes(r.theme)) err(`spider in icy room "${id}"`);
      if (c === "@") { if (start) err(`two starts`); start = { room: id, x, y }; }
      if (c === "X") exits.push({ room: id, x, y });
      if (/[rgby]/.test(c)) keysAt[c] = { room: id, x, y };
      if (c === "k" || c === "M" || c === "K") leversAt.push({ room: id, x, y }); // any lever opens every gate
      if (c === "%") gems.push({ room: id, x, y, hidden: true }); // only to be had once the flashlight found it
      if (TOOL_LETTERS[c]) toolsAt[TOOL_LETTERS[c]] = { room: id, x, y };
      if (c === "o") gems.push({ room: id, x, y });

    }));
    // land animals stay out of the water: a creature in the water (soakCells(), as the game builds it) must be a sea
    // creature in a sea room: a crab (w), a pufferfish (v), a jellyfish (J), the sea monster (M), or a sea turtle (a
    // caterpillar c with water under it). A caterpillar, robot, frog, spider, toad, beetle or bat never lies in it.
    // (the water as the game builds it: a raft's track over the water is water too, wetMap(), and soaks what lies beside it)
    const sea = SEA_THEMES.includes(r.theme), grid = wetMap(r.map);
    const soaked = new Set(soakCells(grid).map(([x, y]) => `${x},${y}`));
    r.map.forEach((row, y) => [...row].forEach((c, x) => {
      if (!soaked.has(`${x},${y}`) || !"cnfamwvJM".includes(c)) return;
      const turtle = c === "c" && sea && (grid[y + 1] || [])[x] === ":";
      if (!turtle && !(sea && "wvJM".includes(c))) err(`land creature "${c}" in the water in "${id}" (${x},${y})`);
    }));
  }
  // secret places: groups of ? cells next to each other
  for (const g of Object.values(rooms)) {
    const seenQ = new Set();
    g.forEach((row, y) => row.forEach((c, x) => {
      if ((c !== "?" && c !== "_") || seenQ.has(`${x},${y}`)) return;
      secrets++;
      const todo = [[x, y]];
      while (todo.length) { const [a, b] = todo.pop(); if (seenQ.has(`${a},${b}`) || !g[b] || !(g[b][a] === "?" || g[b][a] === "_" || ("oH%".includes(g[b][a]) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([p, q]) => (g[b + q] || [])[a + p] === "_")))) continue; seenQ.add(`${a},${b}`); todo.push([a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]); }
    }));
  }
  function err(m) { console.log(`  ✗ level ${li + 1}: ${m}`); errors++; }
  // a secret is a fake wall (or ceiling), never a fake floor: Timmy should not suddenly drop through the ground.
  // So the cell above a ? may not be open air you can walk in.
  for (const [id, g] of Object.entries(rooms)) g.forEach((row, y) => row.forEach((c, x) => {
    if (c !== "?" || y === 0) return;
    const up = g[y - 1][x];
    const hollowThing = "oH%".includes(up) && [[1, 0], [-1, 0], [0, -1]].some(([p, q]) => (g[y - 1 + q] || [])[x + p] === "_");
    if (!("#T~?_".includes(up) || hollowThing)) err(`secret in "${id}" (${x},${y}) is a fake floor: make it a fake wall or ceiling`);
  }));
  // the maker's notes (room notes) hang in the hollow of a secret place, so they are only found by those who look
  for (const [id, room] of Object.entries(lv.rooms)) for (const n of room.notes || []) {
    if ((rooms[id][n.y] || [])[n.x] !== "_") err(`note in "${id}" (${n.x},${n.y}) is not in the hollow (_) of a secret place`);
  }
  if (!start) err("no start @");
  // deep water lies below its banks: where the surface meets the ground, the ground rises at least one row above it
  // (water level with the grass looked as if it stood higher than the land)
  // A raft's track over deep water is water too (buildRoom()), so it counts here as well: a raft sails in the first
  // row of water, never in the row of air above it (that would raise the water to the bank along its track).
  for (const [id, r] of Object.entries(lv.rooms)) wetMap(r.map, true).forEach((row, y, m) => row.forEach((c, x) => {
    if (c !== ":" || (m[y - 1] || [])[x] === ":" || "#T~?_RGBYZD{}".includes((m[y - 1] || [])[x] || " ")) return; // under rock the water has no surface
    for (const dir of [-1, 1]) {
      let nx = x + dir; while ((m[y] || [])[nx] === " " && (m[y + 1] || [])[nx] === ":") nx += dir; // over a lower surface
      if (nx !== x + dir) { err(`water in "${id}" (${x},${y}) stands higher than the water beside it (a raft in the air row?): lower the raft and its track one row`); break; }
      const bank = (m[y] || [])[nx];
      if (bank && "#~".includes(bank) && !"#~".includes((m[y - 1] || [])[nx] || " ")) err(`water in "${id}" (${x},${y}) is level with its bank: lower the water or raise the bank`);
    }
  }));
  if (start && start.room !== lv.start) err(`start @ is in room "${start.room}", not in "${lv.start}"`);
  if (!exits.length) err("no exit X");
  for (const [d, list] of Object.entries(doors)) if (list.length !== 2) err(`door ${d} appears ${list.length}×, needs exactly 2`);
  for (const [k] of Object.entries(keysAt)) {
    const L = k.toUpperCase();
    if (!Object.values(rooms).some((g) => g.some((row) => row.includes(L)))) console.log(`  · level ${li + 1}: key ${k} opens nothing`);
  }
  if (!start) return;

  // tools from earlier levels Timmy already has (levels unlock one after the other)
  const before = new Set(process.env.ORDERED ? LEVELS.slice(0, li).flatMap(toolsIn) : []); // levels can be played in any order: only tools found in this level

  // reachability, growing the set of keys and tools until nothing changes
  const run = (startTools, banned = null, generous = false) => {
    const keys = new Set(), tools = new Set(startTools);
    let reach;
    for (;;) {
      reach = search(rooms, doors, start, keys, tools, banned, generous);
      const k2 = Object.entries(keysAt).filter(([k, p]) => !keys.has(k) && reach.has(`${p.room}:${p.x},${p.y}`));
      if (!keys.has("k") && leversAt.some((p) => reach.has(`${p.room}:${p.x},${p.y}`))) k2.push(["k"]);
      const t2 = Object.entries(toolsAt).filter(([t, p]) => t !== banned && !tools.has(t) && reach.touched.has(`${p.room}:${p.x},${p.y}`));
      if (!k2.length && !t2.length) break;
      k2.forEach(([k]) => keys.add(k));
      t2.forEach(([t]) => tools.add(t));
    }
    return { reach, keys, tools };
  };
  const { reach, keys, tools } = run(before);
  reached[li] = reach;
  for (const e of exits) if (!reach.has(`${e.room}:${e.x},${e.y}`)) err(`exit in "${e.room}" (${e.x},${e.y}) is unreachable`);
  // traps: places you can get to but never get out of again (back to the start or on to the exit); a pit with spikes or
  // water is no trap (you go back to the last door), but a dry hole you drop into and cannot climb out of is
  // Checked for every set of things Timmy can hold, built up one pickup at a time from what he starts with: a way out
  // that needs a key or tool he may not have yet (from another branch) does not count. Picking up something new is a
  // way on: from there the search with that thing in hand takes over.
  reach.traps = new Set();
  {
    const items = [...Object.entries(keysAt).map(([k, p]) => ({ id: `key ${k}`, key: k, at: [p] })), ...Object.entries(toolsAt).map(([t, p]) => ({ id: `tool ${t}`, tool: t, at: [p] })),
      ...(leversAt.length && !keysAt.k ? [{ id: "lever", key: "k", at: leversAt }] : [])];
    const cellOf = (p) => `${p.room}:${p.x},${p.y}`;
    // a straight drop out of the room, onto spikes or into water he cannot dive in: back to the last door
    const fallsOut = (g, x, y, dive) => {
      for (let yy = y; yy < g.length; yy++) {
        const c = (g[yy] || [])[x] ?? "#";
        if (c === "^" || c === "L" || (!dive && (c === ":" || g.wet.has(`${x},${yy}`)))) return true;
        if (!" o%!-=".includes(c)) return false;
      }
      return true;
    };
    const seenInv = new Set(), queue = [[]];
    // every set of things Timmy can really hold is checked, however many there are: a cap would quietly leave some
    // unchecked. Only a runaway (far more than any level holds) stops it, and then the check fails instead of passing.
    const INV_LIMIT = 4096;
    while (queue.length) {
      if (seenInv.size >= INV_LIMIT) { err(`trap check stopped after ${INV_LIMIT} sets of items: too many to check them all`); break; }
      const inv = queue.shift(), name = inv.slice().sort().join("|");
      if (seenInv.has(name)) continue;
      seenInv.add(name);
      const has = new Set(inv), hold = items.filter((it) => has.has(it.id)), want = items.filter((it) => !has.has(it.id));
      const ks = new Set(hold.filter((it) => it.key).map((it) => it.key)), ts = new Set([...before, ...hold.filter((it) => it.tool).map((it) => it.tool)]);
      const r = search(rooms, doors, start, ks, ts, new Set(Object.keys(toolsAt).filter((t) => !ts.has(t)))); // it picks up nothing by itself here
      // spikes or deep water right beside you is a way out too: it sends you back to the last door
      const hazard = (g, x, y) => y < g.length && (g[y][x] === "^" || g[y][x] === "L" || (!(ts.has("dive") && !g.choc) && (g[y][x] === ":" || g.wet.has(`${x},${y}`))));
      const news = new Map(); for (const it of want) for (const p of it.at) news.set(cellOf(p), it);
      const newAt = (room, x, y) => news.get(`${room}:${x},${y}`) || news.get(`${room}:${x},${y - 1}`);
      const safe = (room, x, y) => (room === start.room && x === start.x && y === start.y) || exits.some((e) => e.room === room && e.x === x && e.y === y) || newAt(room, x, y);
      const risky = (room, x, y) => [x - 1, x, x + 1].some((cx) => fallsOut(rooms[room], cx, y, ts.has("dive") && !rooms[room].choc)) ||
        [[-1, 0], [1, 0], [0, 1], [-1, 1], [1, 1]].some(([dx, dy]) => hazard(rooms[room], x + dx, y + dy));
      const fwd = new Map();
      for (const [to, froms] of r.back) for (const f of froms) (fwd.get(f) || fwd.set(f, []).get(f)).push(to);
      const ok = new Set(), todo = [];
      const mark = (k) => { if (ok.has(k)) return; ok.add(k); todo.push(k); while (todo.length) for (const f of r.back.get(todo.pop()) || []) if (!ok.has(f)) { ok.add(f); todo.push(f); } };
      for (const [key, [room, x, y]] of r.states) if (safe(room, x, y)) mark(key);
      // spikes, a fall or deep water send him back to the checkpoint: the last door he came through (or the start). That
      // is a way out only if every such door he can have come through here has a way out of its own
      const cellKey = (room, x, y) => `${room}:${x},${y}`;
      const doorCells = new Set(Object.values(doors).flat().map((p) => cellKey(p.room, p.x, p.y)));
      const sources = [cellKey(start.room, start.x, start.y), ...doorCells];
      const from = new Map(); // checkpoint cell -> the states he can walk to from it without going through another door
      for (const src of sources) {
        const seen = new Set(), q = [];
        for (const [k, [room, x, y]] of r.states) if (cellKey(room, x, y) === src) { seen.add(k); q.push(k); }
        while (q.length) {
          const k = q.pop(), [room, x, y] = r.states.get(k);
          if (cellKey(room, x, y) !== src && doorCells.has(cellKey(room, x, y))) continue;
          for (const t of fwd.get(k) || []) if (!seen.has(t)) { seen.add(t); q.push(t); }
        }
        from.set(src, seen);
      }
      const srcOk = (src) => [...r.states].some(([k, [room, x, y]]) => cellKey(room, x, y) === src && ok.has(k));
      const riskyStates = [...r.states].filter(([, [room, x, y]]) => risky(room, x, y)).map(([k]) => k);
      for (let more = true; more;) {
        more = false;
        for (const k of riskyStates) {
          if (ok.has(k)) continue;
          const cps = sources.filter((src) => from.get(src).has(k));
          if (cps.length && cps.every(srcOk)) { mark(k); more = true; }
        }
      }
      // where Timmy can be while he holds just this: from the start or where he picked up what he holds, never on past
      // something new (he picks it up on the way)
      const held = new Set([`${start.room}:${start.x},${start.y}`, ...hold.flatMap((it) => it.at.map(cellOf))]);
      const here = new Set(), next = [];
      for (const [key, [room, x, y]] of r.states) if (held.has(`${room}:${x},${y}`) || held.has(`${room}:${x},${y - 1}`)) { here.add(key); next.push(key); }
      const found = new Set();
      while (next.length) {
        const k = next.pop(), [room, x, y] = r.states.get(k), it = newAt(room, x, y);
        if (it) { found.add(it.id); continue; }
        for (const t of fwd.get(k) || []) if (!here.has(t)) { here.add(t); next.push(t); }
      }
      for (const it of want) if (it.tool && !found.has(it.id) && it.at.some((p) => r.touched.has(cellOf(p)))) found.add(it.id); // a tool can be caught mid-jump
      for (const [key, [room, x, y, air]] of r.states) if (!air && here.has(key) && !ok.has(key)) reach.traps.add(`${room}:${x},${y}`);
      for (const id of found) queue.push([...inv, id]);
    }
  }
  const traps = {};
  for (const t of reach.traps) { const [room, c] = t.split(":"); (traps[room] = traps[room] || []).push(c); }
  for (const [room, cells] of Object.entries(traps)) err(`a trap in "${room}": ${cells.length} place(s) you cannot get out of again, e.g. ${cells.slice(0, 6).join(" ")}`);
  // dead ends: with every key and tool of the level, places from which no move leads back on your way to the exit,
  // with a normal jump and with a skilled player's (running jumps, a 4-tile climb). Unlike a trap above, losing your
  // hearts in spikes, water or a pit does not count as a way out here: falling into a spot you can only leave by dying
  // is no fun either.
  for (const generous of [false, true]) {
    const r = generous ? search(rooms, doors, start, keys, tools, null, true) : reach;
    const how = generous ? " (with running jumps)" : "";
    for (const [room, { cells, trap }] of Object.entries(deadEnds(r, exits))) {
      if (reach.traps && trap.every(([x, y]) => reach.traps.has(`${room}:${x},${y}`)) && cells.length === trap.length) continue; // already reported as a trap
      const soft = cells.filter((c) => !trap.includes(c)), list = (cs) => cs.slice(0, 6).map(([x, y]) => `(${x},${y})`).join(" ");
      if (trap.length) err(`dead end${how} in "${room}": ${trap.length} cells with no way out at all, e.g. ${list(trap)}`);
      if (soft.length) err(`dead end${how} in "${room}": ${soft.length} cells you only leave by losing your hearts, e.g. ${list(soft)}`);
      if (room === process.env.MAP) for (const [x, y] of cells) reach.traps.add(`${room}:${x},${y}`);
    }
  }
  // MAP=room: print that room with the cells you can stand on marked (·, • in water, ¤ where you are trapped), to see where a level gets stuck
  if (process.env.MAP && rooms[process.env.MAP] && (!process.env.LEVEL || +process.env.LEVEL === li + 1)) rooms[process.env.MAP].forEach((row, y) => console.log(String(y).padStart(3) + " " + row.map((c, x) => (reach.has(`${process.env.MAP}:${x},${y}`) && (c === " " || c === ":") ? (reach.traps && reach.traps.has(`${process.env.MAP}:${x},${y}`) ? "¤" : c === ":" ? "•" : "·") : c)).join("")));
  for (const [k, p] of Object.entries(keysAt)) if (!keys.has(k)) err(`key ${k} in "${p.room}" (${p.x},${p.y}) is unreachable`);
  for (const [t, p] of Object.entries(toolsAt)) if (!tools.has(t)) err(`tool ${t} in "${p.room}" (${p.x},${p.y}) is unreachable`);
  if (secrets > 3) err(`${secrets} secret places: at most 3 per level, keep the nicest`);
  const lost = gems.filter((p) => !reach.touched.has(`${p.room}:${p.x},${p.y}`) || (p.hidden && !tools.has("lamp")));
  if (leversAt.length && !keys.has("k")) err("no lever (k) can be reached");
  if (leversAt.length && !Object.values(rooms).some((g) => g.some((row) => row.includes("Z") || row.includes("D") || row.includes("P")))) console.log(`  · level ${li + 1}: a lever opens no gate or hatch`);
  for (const p of lost) console.log(`  · level ${li + 1}: gem in "${p.room}" (${p.x},${p.y}) unreachable`);
  // which tools does the level really need?
  const needs = [...tools].filter((t) => {
    const r = run([...before].filter((b) => b !== t), t, true).reach;
    return !exits.every((e) => r.has(`${e.room}:${e.x},${e.y}`));
  });
  console.log(`  ✓ level ${li + 1} (${lv.name}): ${Object.keys(rooms).length} rooms, ${Object.keys(doors).length} door pairs, keys ${[...keys].join("") || "-"}, tools ${[...tools].join(", ") || "-"}${needs.length ? ` (needs ${needs.join(", ")})` : ""}, ${gems.length - lost.length}/${gems.length} gems, ${secrets} secret places, ${reach.size} cells reachable`);
}

// Dead ends, per room: the places (feet on the ground) the search reached from which no move leads back to an exit.
// `trap`: those from which you cannot even jump into spikes, water or a pit to go back to the checkpoint.
function deadEnds(r, exits) {
  const grow = (set, within) => {
    const todo = [...set];
    while (todo.length) for (const a of r.back.get(todo.pop()) || []) if (!set.has(a) && (!within || within.has(a))) { set.add(a); todo.push(a); }
    return set;
  };
  const out = grow(new Set(exits.map((e) => `${e.room}:${e.x},${e.y}:ground`).filter((k) => r.states.has(k))));
  const stuck = {};
  for (const [k, [room, x, y, air]] of r.states) if (!air && !out.has(k)) (stuck[room] = stuck[room] || []).push([x, y, k]);
  const res = {};
  // you can lose your hearts from wherever a move (in the air too, through doors too) leads to a deadly state
  const rest = new Set([...r.states.keys()].filter((k) => !out.has(k)));
  const dies = grow(new Set([...r.deadly].filter((k) => rest.has(k))), rest);
  for (const [room, cells] of Object.entries(stuck)) {
    res[room] = { cells, trap: cells.filter((c) => !dies.has(c[2])) };
  }
  return res;
}

// A cell is where the player's feet are; the head is the cell above.
// `banned` is a tool the search may not pick up (to see whether a level needs it), or a set of them.
// `generous`: also count the longest jumps a skilled player makes (running, and further across on a long fall), to be
// sure that a level that needs a tool cannot be done without it.
function search(rooms, doors, start, keys, tools, banned = null, generous = false) {
  tools = new Set(tools);
  const solid = (g, x, y) => {
    if (y < 0 || x < 0 || x >= g[0].length) return true;
    if (y >= g.length) return false;
    const c = g[y][x];
    if (c === "#" || c === "T" || c === "~" || c === "{" || c === "}" || BOUNCERS.includes(c)) return true; // belts ({ }) are ground: a jump from one is the same
    if (/[RGBY]/.test(c)) return !keys.has(c.toLowerCase());
    if (c === "Z" || c === "D") return !keys.has("k");
    return false;
  };
  const ladder = (g, x, y) => y >= 0 && y < g.length && (g[y][x] === "|" || (g[y][x] === "D" && keys.has("k") && (g[y + 1] || [])[x] === "|")); // an open hatch over a ladder becomes ladder (openGates())
  const rope = (g, x, y) => y >= 0 && y < g.length && g[y][x] === "q";
  const climbable = (g, x, y) => ladder(g, x, y) || rope(g, x, y);
  const updraft = (g, x, y) => {
    if (!tools.has("umbrella") || y < 0 || y >= g.length) return false;
    for (let sy = y; sy < g.length; sy++) {
      if (g[sy][x] === "W") return true;
      if (solid(g, x, sy)) return false;
    }
    return false;
  };
  const dive = (g) => tools.has("dive") && !(g && g.choc); // no diving in chocolate
  const wetAt = (g, x, y) => y >= 0 && y < g.length && (g[y][x] === ":" || g.wet.has(`${x},${y}`));
  const plank = (g, x, y) => y < g.length && (g[y][x] === "=" || g[y][x] === "-" || (g[y][x] === "P" && keys.has("k")));
  const floor = (g, x, y) => solid(g, x, y) || plank(g, x, y) || (ladder(g, x, y) && !ladder(g, x, y - 1));
  const free = (g, x, y) => !solid(g, x, y) && !solid(g, x, y - 1) && !(y < g.length && (g[y][x] === "^" || g[y][x] === "L")) && (dive(g) || !wetAt(g, x, y)); // spikes and deep water
  const stand = (g, x, y) => free(g, x, y) && (floor(g, x, y + 1) || climbable(g, x, y) || (dive(g) && wetAt(g, x, y)));
  // falls straight down from (x, y) until it lands; null in a pit or spikes
  const fall = (g, x, y) => {
    for (; y < g.length; y++) {
      if (!free(g, x, y)) { if (!solid(g, x, y) && from) deadly.add(from); return null; } // spikes or water: back to the checkpoint
      if (stand(g, x, y)) return y;
    }
    if (from) deadly.add(from); // a pit
    return null;
  };
  // Keep airborne and grounded positions separate so an updraft cannot grant a fresh ground jump.
  const seen = new Set(), q = [], touched = new Set(), states = new Map();
  const back = new Map(); // for every state, the states it was reached from (to find places you cannot get out of)
  let from = null;
  const deadly = new Set(); // states from which you can jump into spikes, water or a pit (and so back to the checkpoint)
  const touch = (room, x, y) => { touched.add(`${room}:${x},${y}`); touched.add(`${room}:${x},${y - 1}`); };
  const add = (room, x, y, airborne = false) => {
    const k = `${room}:${x},${y}`;
    touch(room, x, y);
    seen.add(k);
    const stateKey = `${k}:${airborne ? "air" : "ground"}`;
    if (from) { if (!back.has(stateKey)) back.set(stateKey, new Set()); back.get(stateKey).add(from); }
    if (!states.has(stateKey)) {
      const state = [room, x, y, airborne];
      states.set(stateKey, state);
      q.push(state);
    }
  };
  // a line of sight between two cell centres, through anything that is not solid
  const sight = (g, x1, y1, x2, y2) => {
    const n = Math.ceil(Math.hypot(x2 - x1, y2 - y1) * 4);
    for (let i = 1; i < n; i++) if (solid(g, Math.floor(x1 + 0.5 + ((x2 - x1) * i) / n), Math.floor(y1 + 0.5 + ((y2 - y1) * i) / n))) return false;
    return true;
  };
  // The hook as in the game (hookTarget()): not "any ring in reach", but per facing the nearest ring within 7 tiles,
  // not below the hands, not behind, with a clear line (a ring in front counts a tile nearer). So a ring right by
  // your hands wins over the one above it you meant. Tried from the middle of the cell and a little to either side.
  const hookMemo = new Map();
  const hookFrom = (room, g, x, y, faces) => {
    const key = `${room}:${x},${y}:${faces}`;
    let pick = hookMemo.get(key);
    if (!pick) {
      pick = new Set();
      for (const ox of [-10, 0, 10]) {
        const hx = x * 32 + 16 + ox, hy = y * 32 + 4; // hands: P.y + 12, with Timmy 40 px tall
        const line = (x2, y2) => { const n = Math.ceil(Math.hypot(x2 - hx, y2 - hy) / 6); for (let i = 1; i < n - 1; i++) if (solid(g, Math.floor((hx + ((x2 - hx) * i) / n) / 32), Math.floor((hy + ((y2 - hy) * i) / n) / 32))) return false; return true; };
        for (const face of faces) {
          let best = null, bs = Infinity;
          for (const [rx, ry] of g.rings) {
            const dx = rx * 32 + 16 - hx, dy = ry * 32 + 16 - hy, d = Math.hypot(dx, dy);
            if (d > HOOK_RANGE * 32 || dy > 8 || dx * face < -32 || d < 8) continue;
            const sc = d - (dx * face > 0 ? 32 : 0);
            if (sc < bs && line(rx * 32 + 16, ry * 32 + 16)) { bs = sc; best = `${rx},${ry}`; }
          }
          if (best) pick.add(best);
        }
      }
      hookMemo.set(key, pick);
    }
    for (const k of pick) { const [rx, ry] = k.split(",").map(Number); if (free(g, rx, ry + 1)) add(room, rx, ry + 1); }
  };
  // pick up tools as soon as the search touches them (but not the banned one, or any in a banned set)
  const isBanned = (t) => (banned instanceof Set ? banned.has(t) : t === banned);
  const toolAt = {};
  for (const [id, g] of Object.entries(rooms)) g.forEach((row, y) => row.forEach((c, x) => { if (TOOL_LETTERS[c]) toolAt[`${id}:${x},${y}`] = TOOL_LETTERS[c]; }));
  const grab = () => {
    let more = false;
    for (const [k, t] of Object.entries(toolAt)) if (!isBanned(t) && !tools.has(t) && touched.has(k)) { tools.add(t); more = true; }
    return more;
  };

  add(start.room, start.x, start.y);
  for (;;) {
    while (q.length) {
      const [room, x, y, airborne] = q.shift();
      from = `${room}:${x},${y}:${airborne ? "air" : "ground"}`;
      const g = rooms[room];
      // ladders and ropes: up and down
      if (climbable(g, x, y) || climbable(g, x, y + 1)) {
        for (const dy of [-1, 1]) {
          const ny = y + dy;
          if ((climbable(g, x, ny) || climbable(g, x, ny + 1)) && free(g, x, ny)) add(room, x, ny);
        }
      }
      const swimming = dive(g) && wetAt(g, x, y);
      if (swimming) { // diving: to every cell around, and out of the water onto a bank right beside the surface
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          if ((!dx && !dy) || !free(g, x + dx, y + dy) || (dx && dy && (!free(g, x + dx, y) || !free(g, x, y + dy)))) continue;
          if (wetAt(g, x + dx, y + dy) || stand(g, x + dx, y + dy)) add(room, x + dx, y + dy);
        }
        if (!wetAt(g, x, y - 1) && !solid(g, x, y - 1)) for (let dx = -2; dx <= 2; dx++) for (const ny of [y - 1, y - 2]) {
          if (stand(g, x + dx, ny) && !wetAt(g, x + dx, ny) && sight(g, x, y - 1, x + dx, ny)) add(room, x + dx, ny);
        }
      }
      const inUpdraft = !swimming && updraft(g, x, y);
      if (inUpdraft && updraft(g, x, y - 1) && free(g, x, y - 1)) add(room, x, y - 1, true);
      if (swimming) {} // no jumps while swimming
      else if (airborne) {
        const ly = fall(g, x, y);
        if (ly != null) add(room, x, ly);
        if (inUpdraft) for (const dir of [-1, 1]) {
          for (let k = 1; k <= GLIDE_MAX; k++) {
            const nx = x + dir * k, fy = Math.floor(y + k * GLIDE_ROWS_PER_COL);
            if (fy >= g.length || !free(g, nx, fy)) break;
            touch(room, nx, fy);
            if (updraft(g, nx, fy)) add(room, nx, fy, true);
            if (stand(g, nx, fy)) { add(room, nx, fy); break; }
            const landing = fall(g, nx, fy);
            if (landing != null) add(room, nx, landing);
          }
        }
      } else {
        // drop through a plank
        if (plank(g, x, y + 1)) { const ly = fall(g, x, y + 2); if (ly != null) add(room, x, ly); }
        // jumps: rise straight up, move across at the top, fall down (or float down with the umbrella)
        const up = y + 1 < g.length && BOUNCERS.includes(g[y + 1][x]) ? BOUNCE_UP : g[y][x] === "e" ? GEYSER_UP : rope(g, x, y) && !floor(g, x, y + 1) ? 2 : generous ? UP + 1 : UP; // a skilled jump, pressed against the wall, just clears 4
        for (let r = 0; r <= up; r++) {
          if (!free(g, x, y - r)) break;
          touch(room, x, y - r);
          if (r && tools.has("hook")) hookFrom(room, g, x, y - r, [-1, 1]); // straight up: a ring by your hands drops below them, so the hook takes the next one
          for (const dir of [-1, 1]) {
            let d = 1;
            const across = ACROSS[r] ?? (generous && r === UP + 1 ? 1 : 2);
            for (; d <= across; d++) {
              const nx = x + dir * d;
              if (!free(g, nx, y - r)) break;
              touch(room, nx, y - r);
              if (tools.has("hook")) hookFrom(room, g, nx, y - r, [dir]); // fired in the air, facing the way you jump
              if (rope(g, nx, y - r)) add(room, nx, y - r);
              if (updraft(g, nx, y - r)) add(room, nx, y - r, true);
              const ly = fall(g, nx, y - r);
              if (ly != null) add(room, nx, ly);
            }
            if (tools.has("umbrella") && d > across) { // went all the way across: float on
              for (let k = 1; k <= GLIDE_MAX; k++) {
                const nx = x + dir * (across + k), fy = Math.floor(y - r + k * GLIDE_ROWS_PER_COL);
                if (fy >= g.length || !free(g, nx, fy)) break;
                touch(room, nx, fy);
                if (updraft(g, nx, fy)) add(room, nx, fy, true);
                if (stand(g, nx, fy)) { add(room, nx, fy); break; }
                const ly = fall(g, nx, fy);
                if (ly != null) add(room, nx, ly);
              }
            }
          }
        }
        // a skilled player: a running jump that falls a long way gets further across
        if (generous) {
          for (const dir of [-1, 1]) for (let d = 1; d <= 16; d++) {
            const nx = x + dir * d;
            if (nx < 0 || nx >= g[0].length) break;
            for (let ty = Math.max(1, y - UP); ty < g.length; ty++) {
              if (!stand(g, nx, ty)) continue;
              const drop = (ty - y) * 32, t = (11.6 + Math.sqrt(Math.max(0, 134.56 + 1.1 * drop))) / 0.55;
              if (d * 32 <= t * 4.8 + 30 && sight(g, x, y - 2, nx, ty - 1)) add(room, nx, ty);
              break;
            }
          }
        }
      }
      // the hook: the ring the game would pick (hookTarget()), facing either way; you hang with your feet one row below it
      if (tools.has("hook") && !swimming) hookFrom(room, g, x, y, [-1, 1]);
      // doors
      const c = g[y][x];
      // like the game: only the door you stand at has to be found (a hidden one needs the flashlight), not its partner
      const here = (doors[c] || []).find((p) => p.room === room && p.x === x && p.y === y);
      if (/[1-9]/.test(c) && here && (!here.hidden || tools.has("lamp"))) for (const p of doors[c] || []) if (p.room !== room || p.x !== x || p.y !== y) add(p.room, p.x, p.y);
    }
    // found a tool? search again from everything reached so far
    if (!grab()) break;
    for (const state of states.values()) q.push(state);
  }
  seen.touched = touched;
  seen.states = states; seen.back = back; seen.deadly = deadly;
  return seen;
}

function checkUpdraftMidairEntry() {
  const rooms = { wind: parse({ map: [
    "#           #",
    "#         X #",
    "# @       # #",
    "###         #",
    "###   W     #",
    "###   ^     #",
    "#############"
  ] }) };
  const start = { room: "wind", x: 2, y: 2 };
  const reachableWithUmbrella = search(rooms, {}, start, new Set(), new Set(["umbrella"]));
  const reachableWithoutUmbrella = search(rooms, {}, start, new Set(), new Set());
  if (!reachableWithUmbrella.has("wind:6,1") || reachableWithUmbrella.has("wind:10,1") ||
      reachableWithoutUmbrella.has("wind:6,1")) {
    console.log("  ✗ level checker updraft ground/air state regression");
    errors++;
  }
}

// a pit 4 deep with a floor is a trap; with spikes at the bottom it is no dead end; 2 deep you jump out again
function checkDeadEnds() {
  const pit = (bottom, deep) => {
    const map = ["#          #", "#          #", "# @      X #"];
    for (let i = 0; i < deep; i++) map.push("####  ######");
    map.push(`####${bottom}######`, "############");
    const rooms = { pit: parse({ map }) };
    const r = search(rooms, {}, { room: "pit", x: 2, y: 2 }, new Set(), new Set());
    const d = deadEnds(r, [{ room: "pit", x: 9, y: 2 }]).pit;
    return d ? (d.trap.length ? "trap" : "dead end") : "fine";
  };
  const got = [pit("##", 4), pit("^^", 4), pit("##", 2)].join(", ");
  if (got !== "trap, fine, fine") { console.log(`  ✗ level checker dead-end regression: ${got}`); errors++; }
  // a straight jump up from a ring lets the hook take the next ring above it, even in a shaft one tile wide
  const shaft = ["#########", "#       #", "#   X   #", "###+#####"];
  for (let y = 4; y <= 12; y++) shaft.push(y === 8 ? "###+#####" : "### #####");
  shaft.push("###@#####", "#########");
  const up = search({ shaft: parse({ map: shaft }) }, {}, { room: "shaft", x: 3, y: 13 }, new Set(), new Set(["hook"]));
  if (!up.has("shaft:4,2")) { console.log("  ✗ level checker: a straight jump from a ring does not reach the ring above"); errors++; }
}

if (require.main === module) {
  checkUpdraftMidairEntry();
  checkDeadEnds();
  LEVELS.forEach(checkLevel);
  if (errors) { console.log(`${errors} problem(s)`); process.exit(1); }
  console.log("All levels OK");
} else module.exports = { checkLevel, reached };
