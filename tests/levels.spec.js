// Every level and every room: it loads, it draws without errors, and it follows the rules of the game.
const { test, expect } = require("@playwright/test");
const { execFileSync } = require("child_process");
const path = require("path");
const { seed, noErrors } = require("./helpers");

test.beforeEach(async ({ page }) => { await seed(page); });
test.afterEach(async ({ page }) => { noErrors(page); });

test("docs/statistics.md is up to date with the levels (npm run stats)", () => {
  const fs = require("fs");
  const { render } = require("../tools/stats.js");
  expect(fs.readFileSync(path.join(__dirname, "..", "docs", "statistics.md"), "utf8")).toBe(render());
});

test("the level check passes (every key, door and exit can be reached, also in order)", () => {
  const root = path.join(__dirname, "..");
  for (const env of [{}, { ORDERED: "1" }]) {
    const out = execFileSync(process.execPath, ["tools/check.js"], { cwd: root, env: { ...process.env, ...env }, encoding: "utf8" });
    expect(out).toContain("All levels OK");
  }
});

test("every room of every level is drawn without errors, in every theme", async ({ page }) => {
  const r = await page.evaluate(() => {
    const seen = [];
    LEVELS.forEach((lv, li) => {
      play(li);
      for (const id of Object.keys(lv.rooms)) {
        const room = G.rooms[id];
        enterRoom(id, room.start ? room.start.x : 2, room.start ? room.start.y : 2);
        for (let i = 0; i < 20; i++) step();
        render(1);
        seen.push({ li, id, theme: room.theme || lv.rooms[id].theme, w: room.w, h: room.h, mode });
      }
    });
    return seen;
  });
  expect(r.length).toBeGreaterThan(15);
  for (const room of r) expect(room.w * room.h, `${room.li}:${room.id}`).toBeGreaterThan(0);
  const themes = new Set(r.map((x) => x.theme));
  for (const t of ["forest", "castle", "snow", "sky", "wood", "cave", "tower", "dungeon", "hall", "ice", "mill", "beach", "hull"]) expect(themes).toContain(t);
});

test("no ring floats: it hangs from rock or a plank, sits on a plate in the back wall, or hangs from an iron post", async ({ page }) => {
  const r = await page.evaluate(() => {
    const out = [];
    LEVELS.forEach((lv, li) => {
      play(li);
      for (const id of Object.keys(lv.rooms)) {
        const room = G.rooms[id];
        enterRoom(id, room.start ? room.start.x : 2, room.start ? room.start.y : 2);
        render(1);
        for (const m of room.ringMounts || []) out.push({ where: `${li + 1}:${id} (${m.x},${m.y})`, how: m.how });
      }
    });
    return out;
  });
  expect(r.length).toBeGreaterThan(10);
  for (const m of r) expect(m.how, m.where).not.toBe("float");
  const how = (where) => r.filter((m) => m.where.startsWith(where)).map((m) => m.how);
  expect(new Set(how("9:kelder "))).toEqual(new Set(["wall"]));
  expect(new Set(how("2:kantelen "))).toEqual(new Set(["post"]));
  expect(new Set(how("13:achtbaan "))).toEqual(new Set(["hang"]));
});

test("the forest mist leaves Timmy's surroundings clear and hides the distance", async ({ page }) => {
  const result = await page.evaluate(() => {
    play(7);
    const canvas = document.createElement("canvas");
    canvas.width = 600; canvas.height = 360;
    const previous = g;
    g = canvas.getContext("2d");
    try {
      const sample = (x, y) => g.getImageData(x, y, 1, 1).data[3];
      drawForestMist(0, 0, 0, 600, 360, 250, 186);
      const near = sample(250, 180), far = sample(500, 180), edge = sample(370, 180);
      g.clearRect(0, 0, 600, 360);
      drawForestMist(0, 0, 330, 600, 360, 250, 186);
      return { mist: R.mist, near, far, edge, drifting: edge !== sample(370, 180) };
    } finally { g = previous; }
  });
  expect(result.mist).toBe(true);
  expect(result.near).toBeLessThan(50);
  expect(result.far).toBeGreaterThan(235);
  expect(result.drifting).toBe(true);
});

test("mill and factory gears form belt drives that move with their power source", async ({ page }) => {
  const result = await page.evaluate(() => {
    play(4);
    const mill = G.rooms.molen;
    roomCache(mill);
    const belt = mill.gearBelts[0];
    const canvas = document.createElement("canvas");
    canvas.width = mill.w * TS; canvas.height = mill.h * TS;
    const previous = g;
    g = canvas.getContext("2d");
    const picture = (drive, t) => {
      g.clearRect(0, 0, canvas.width, canvas.height);
      drawGearBelt(drive, t);
      return canvas.toDataURL();
    };
    let stopped, running;
    try {
      G.powered = false; G.powerT = 0;
      const before = picture(belt, 0);
      stopped = before === picture(belt, 100);
      G.powered = true; G.powerT = 100;
      running = before !== picture(belt, 100);
    } finally { g = previous; }
    const connected = belt.a.power && belt.b.power && belt.a.dir === belt.b.dir;
    mill.dirty = true; roomCache(mill);
    const rebuilt = mill.gearBelts.length;

    play(6);
    const rooms = ["hal", "magazijn", "band"].map((id) => {
      const room = G.rooms[id]; roomCache(room);
      return {
        drives: room.gearBelts.length,
        allConnected: room.anim.filter((a) => a.k === "cog").every((a) =>
          room.gearBelts.some((b) => (b.a === a || b.b === a) && b.metal && b.a.dir === b.b.dir && b.a.n === b.b.n))
      };
    });
    const factory = G.rooms.hal.gearBelts[0];
    g = canvas.getContext("2d");
    let factoryMoves;
    try { factoryMoves = picture(factory, 0) !== picture(factory, 85); }
    finally { g = previous; }
    return { connected, stopped, running, rebuilt, rooms, factoryMoves };
  });
  expect(result.connected).toBe(true);
  expect(result.stopped).toBe(true);
  expect(result.running).toBe(true);
  expect(result.rebuilt).toBe(1);
  expect(result.factoryMoves).toBe(true);
  for (const room of result.rooms) {
    expect(room.drives).toBeGreaterThan(0);
    expect(room.allConnected).toBe(true);
  }
});

test("the mill belt remains behind the plank it crosses", async ({ page }) => {
  const result = await page.evaluate(() => {
    play(4); enterRoom("molen", 9, 10);
    cam.x = cam.px = 200; cam.y = cam.py = 0;
    roomCache(R);
    const belts = R.gearBelts;
    R.gearBelts = []; render(1);
    const without = g.getImageData(0, 0, buf.width, buf.height).data;
    R.gearBelts = belts; render(1);
    const withBelt = g.getImageData(0, 0, buf.width, buf.height).data;
    let all = 0, plank = 0;
    for (let y = 0; y < buf.height; y++) for (let x = 0; x < buf.width; x++) {
      const i = (y * buf.width + x) * 4;
      if (without[i] === withBelt[i] && without[i + 1] === withBelt[i + 1] && without[i + 2] === withBelt[i + 2]) continue;
      all++;
      if (x + 200 >= 19 * TS && x + 200 < 20 * TS && y >= 5 * TS && y < 5 * TS + 10) plank++;
    }
    return { all, plank };
  });
  expect(result.all).toBeGreaterThan(0);
  expect(result.plank).toBe(0);
});

test("one moon, one sun: no room shows the moon in more than one window", async ({ page }) => {
  const r = await page.evaluate(() => {
    const rooms = [];
    LEVELS.forEach((lv, li) => {
      play(li);
      for (const id of Object.keys(lv.rooms)) {
        const room = G.rooms[id];
        roomCache(room);
        rooms.push({ id, windows: (room.windows || []).length, moons: (room.windows || []).filter((w) => w.moon).length });
      }
    });
    return rooms;
  });
  const withWindows = r.filter((x) => x.windows > 1);
  expect(withWindows.length, "some rooms should have several windows").toBeGreaterThan(0);
  for (const room of r) expect(room.moons, room.id).toBeLessThanOrEqual(1);
  for (const room of withWindows) expect(room.moons, room.id).toBe(1);
});

test("the portholes of the shipwreck show the sea from their own height: sky up high, waves or the deep sea low down", async ({ page }) => {
  const ds = await page.evaluate(() => {
    const li = LEVELS.findIndex((l) => l.rooms.wrak);
    play(li);
    const room = G.rooms.wrak;
    roomCache(room);
    return room.windows.map((w) => w.d);
  });
  expect(ds.some((d) => d < -4), "a porthole high above the waterline").toBe(true);
  expect(ds.some((d) => d > -2.5), "a porthole near or under the waterline").toBe(true);
});

test("the windows of the dollhouse, the bakery, the mill and the factory look out from their own height", async ({ page }) => {
  const rooms = await page.evaluate(() => {
    const out = [];
    LEVELS.forEach((L, li) => { play(li); for (const id in G.rooms) { const room = G.rooms[id], th = THEMES[room.theme]; if (!["wallpaper", "wafer", "boards", "factory"].includes(th.back)) continue; roomCache(room); if (room.windows.length > 2) out.push({ id, ws: room.windows.map((w) => [w.y, w.up]) }); } });
    return out;
  });
  expect(rooms.length).toBeGreaterThan(4);
  for (const { id, ws } of rooms) {
    for (const [y, up] of ws) expect(up, id).toBeGreaterThanOrEqual(0);
    const hi = ws.reduce((a, b) => (b[0] < a[0] ? b : a)), lo = ws.reduce((a, b) => (b[0] > a[0] ? b : a));
    if (hi[0] < lo[0]) expect(hi[1], `${id}: a higher window looks out from higher up`).toBeGreaterThan(lo[1]);
  }
});

test("every level is named in English and Dutch", async ({ page }) => {
  const en = await page.evaluate(() => LEVELS.map((l) => l.name));
  await seed(page, { lang: "nl" });
  const nl = await page.evaluate(() => LEVELS.map((l) => l.name));
  expect(en.length).toBe(nl.length);
  en.forEach((name, i) => expect(name, `level ${i + 1}`).not.toBe(nl[i]));
});

test("each new level has several large rooms and a long final route", async ({ page }) => {
  const sizes = await page.evaluate(() => LEVELS.slice(7, 11).map((level) =>
    Object.values(level.rooms).map((room) => ({ width: Math.max(...room.map.map((row) => row.length)), height: room.map.length }))));
  expect(sizes).toHaveLength(4);
  for (const rooms of sizes) {
    expect(rooms.length).toBeGreaterThanOrEqual(5);
    expect(rooms.reduce((sum, room) => sum + room.width, 0)).toBeGreaterThanOrEqual(450);
    expect(Math.max(...rooms.map((room) => room.height))).toBeGreaterThanOrEqual(25);
    expect(Math.max(...rooms.map((room) => room.width))).toBeGreaterThanOrEqual(150);
  }
});

test("the sweet lands: four levels of four big rooms each, in the new themes", async ({ page }) => {
  const levels = await page.evaluate(() => LEVELS.slice(11, 15).map((level) => ({
    rooms: Object.values(level.rooms).map((room) => ({ theme: room.theme, train: !!room.train, width: Math.max(...room.map.map((row) => row.length)) })),
    tool: mapLevelTool(LEVELS.indexOf(level))
  })));
  expect(levels).toHaveLength(4);
  for (const level of levels) {
    expect(level.rooms.length).toBeGreaterThanOrEqual(4);
    expect(level.rooms.reduce((sum, room) => sum + room.width, 0)).toBeGreaterThanOrEqual(400);
    for (const room of level.rooms) expect(["candy", "fair", "sweets", "toys"]).toContain(room.theme);
  }
  expect(levels.map((level) => level.tool)).toEqual(["umbrella", "hook", "lamp", null]);
  expect(levels[3].rooms.every((room) => room.train)).toBe(true); // the toy train: every raft runs on rails
});

test("the new levels start safely when Timmy waits at the entrance", async ({ page }) => {
  const states = await page.evaluate(() => [7, 8, 9, 10, 11, 12, 13, 14].map((li) => {
    play(li);
    for (let i = 0; i < 600; i++) step();
    return { hearts: P.hearts, mode };
  }));
  for (const state of states) expect(state).toEqual({ hearts: 3, mode: "play" });
});

test("the misty forest: the wind lifts an open umbrella up into the branches, but not empty hands", async ({ page }) => {
  const result = await page.evaluate(() => {
    play(7); owned.add("umbrella"); tool = "umbrella"; enterRoom("start", 65, 19); R.enemies.length = 0;
    run(200, (i) => { held.jump = true; edges.jump = i === 0; held.right = P.y < 6 * TS || (held.right && P.x < 68 * TS); });
    held.jump = held.right = false; run(60);
    const branch = P.onGround && P.y + P.h === 9 * TS && P.x > 66 * TS;
    tool = "hands"; enterRoom("start", 65, 19);
    let top = P.y; run(200, (i) => { held.jump = true; edges.jump = i === 0; top = Math.min(top, P.y); }); held.jump = false;
    return { branch, hands: (P.y - top) / TS < 5 };
  });
  expect(result).toEqual({ branch: true, hands: true });
});

test("the forgotten ruins: the hook swings Timmy from ring to ring over the first ditch", async ({ page }) => {
  const result = await page.evaluate(() => {
    play(8); owned.add("hook"); tool = "hook"; enterRoom("plein", 22, 15); R.enemies.length = 0;
    P.face = 1;
    run(1, () => { edges.act = true; }); run(60);
    const first = !!P.hook && P.hook.phase === "hang" && P.hook.ring.x === 27;
    run(70, (i) => { held.right = true; held.jump = i < 25; edges.jump = i === 0; edges.act = i === 14; }); // let go, hook the next one in the air
    const second = !!P.hook && P.hook.phase === "hang" && P.hook.ring.x === 32;
    held.right = false; run(20);
    run(90, (i) => { held.right = true; held.jump = i < 25; edges.jump = i === 0; });
    held.right = false; run(30);
    return { first, second, across: P.onGround && P.x > 35 * TS && P.y + P.h === 22 * TS, hearts: P.hearts };
  });
  expect(result).toEqual({ first: true, second: true, across: true, hearts: 3 });
});

test("the observatory: the door to the gallery hides in the dark until the flashlight finds it", async ({ page }) => {
  const result = await page.evaluate(() => {
    play(9); owned.add("lamp"); tool = "hands"; enterRoom("koepel", 53, 15); R.enemies.length = 0;
    const door = R.doors.find((d) => d.n === "5" && d.y === 15);
    run(20);
    const hidden = door.hidden && !door.seen;
    edges.up = true; run(40);
    const stayed = P.y > 10 * TS;
    enterRoom("koepel", 54, 15); R.enemies.length = 0; tool = "lamp"; P.face = -1; run(30);
    const seen = door.seen;
    run(120, () => { held.left = P.x + P.w / 2 > (door.x + 0.5) * TS; });
    held.left = false; edges.up = true; run(60);
    return { hidden, stayed, seen, gallery: R.id === "koepel" && P.y + P.h <= 10 * TS + 1 };
  });
  expect(result).toEqual({ hidden: true, stayed: true, seen: true, gallery: true });
});

test("the marsh: the blue lock in the ladder up the cliff opens with its key and leaves the ladder whole", async ({ page }) => {
  const result = await page.evaluate(() => {
    play(10); enterRoom("oever", 52, 21); R.enemies.length = 0;
    held.up = true; run(150); held.up = false;
    const blocked = P.y > 13 * TS && cell(52, 13) === "B";
    G.keys.add("b"); held.up = true; run(200); held.up = false;
    const ladder = cell(52, 13);
    held.right = true; run(40); held.right = false; run(20);
    return { blocked, ladder, top: P.onGround && P.y + P.h === 6 * TS };
  });
  expect(result).toEqual({ blocked: true, ladder: "|", top: true });
});

test("the marsh: the grotto lever opens the gate on the causeway", async ({ page }) => {
  const result = await page.evaluate(() => {
    play(10);
    const dam = G.rooms.dam;
    const shut = dam.grid[18][60] === "Z" && dam.grid[19][60] === "Z";
    enterRoom("grot", 36, 9); R.enemies.length = 0;
    edges.up = true; step();
    return { shut, open: dam.grid[18][60] === " " && dam.grid[19][60] === " " };
  });
  expect(result).toEqual({ shut: true, open: true });
});

test("the toad's pool: the bog toad leaps and shoots its tongue, and a player who dodges beats it without a scratch", async ({ page }) => {
  const result = await page.evaluate(() => {
    play(10); enterRoom("poel", 20, 19);
    const toad = R.enemies.find((e) => e.kind === "m");
    let leaps = 0, tongues = 0, wasAir = false, wasTongue = false, hearts = 3, splayed = false;
    const ai = () => { // dodge the leap, jump the tongue, stomp it while it sits
      held.left = held.right = false; edges.jump = false;
      if (!R.enemies.includes(toad)) return;
      const dx = toad.x + toad.w / 2 - (P.x + P.w / 2), go = () => { if (dx > 0) held.right = true; else held.left = true; };
      if (toad.air || toad.crouch > 0) { if (Math.abs(dx) < 3.5 * TS) { if (dx > 0) held.left = true; else held.right = true; } return; }
      if (toad.tongue && toad.tongue.phase === "wind" && toad.tongue.t > 12 && P.onGround) { edges.jump = held.jump = true; go(); return; }
      if (!P.onGround) { held.jump = true; if (Math.abs(dx) > 4) go(); return; }
      held.jump = false;
      if (!toad.flinch && Math.abs(dx) < 3 * TS && Math.abs(dx) > TS) { edges.jump = held.jump = true; go(); return; }
      if (Math.abs(dx) > 3 * TS) go();
    };
    for (let i = 0; i < 3000 && R.enemies.includes(toad); i++) {
      ai(); step();
      if (toad.air && !wasAir) leaps++;
      wasAir = !!toad.air;
      const out = !!(toad.tongue && toad.tongue.len > TS);
      if (out && !wasTongue) tongues++;
      wasTongue = out;
      hearts = Math.min(hearts, P.hearts);
      if (toad.land > 0) splayed = true;
    }
    return { beaten: !R.enemies.includes(toad), leaps: leaps >= 2, tongues: tongues >= 1, hearts, splayed };
  });
  expect(result).toEqual({ beaten: true, leaps: true, tongues: true, hearts: 3, splayed: true });
});

test("each Amber level shows its theme: forest trees, ruins, the observatory's domes, dishes and telescope, and the marsh's pond and willows", async ({ page }) => {
  const r = await page.evaluate(() => {
    const scenes = [7, 8, 9, 10].map((li) => { play(li); return Object.values(G.rooms).filter((room) => room.scene).map((room) => room.scene); });
    play(9);
    const grounds = G.rooms.terrein; roomCache(grounds);
    const kinds = new Set([...grounds.landmarks, ...G.rooms.sterren.landmarks].map((l) => l.k));
    play(10);
    const pool = G.rooms.poel; roomCache(pool);
    const willows = Object.values(G.rooms).flatMap((room) => room.landmarks || []).filter((l) => l.k === "willow").length;
    const sky = (scene) => { const c = bgLayer("autumn", 1, scene); return [...c.getContext("2d").getImageData(0, 150, 768, 100).data].some((v, i) => i % 4 === 3 && v > 0); };
    return { scenes, kinds: [...kinds].sort(), beacons: grounds.anim.filter((a) => a.k === "beacon").length, pond: pool.water.length >= 10, willows, layers: ["forest", "ruins", "marsh"].every(sky) };
  });
  expect(r).toEqual({ scenes: [["forest", "forest", "forest"], ["ruins", "ruins", "ruins"], ["observatory", "observatory"], ["marsh", "marsh", "marsh"]],
    kinds: ["dish", "dome", "scope"], beacons: 2, pond: true, willows: 8, layers: true });
});

test("the bog toad is drawn in every pose: sitting, croaking, crouching, leaping, landing, its tongue rolled up, out and slanting", async ({ page }) => {
  const r = await page.evaluate(() => {
    play(10); enterRoom("poel", 20, 19);
    const toad = R.enemies.find((e) => e.kind === "m"), base = { ...toad };
    const poses = [{}, { crouch: 10, plan: { big: true } }, { air: true, vy: -6, vx: -3 }, { air: true, vy: 5, vx: -3 }, { land: 12 }, { flinch: 20 },
      { tongue: { phase: "wind", t: 14, len: 0, dir: -1, ang: 0 } }, { tongue: { phase: "hold", t: 8, len: 150, dir: -1, ang: 0 } }, { tongue: { phase: "in", t: 2, len: 20, dir: 1, ang: 0.5 } }];
    const canvas = document.createElement("canvas"); canvas.width = canvas.height = 400;
    const previous = g; g = canvas.getContext("2d");
    const painted = [];
    try {
      for (const [i, pose] of poses.entries()) for (const t of [0, 40, 100]) {
        Object.assign(toad, base, { air: false, vy: 0, vx: 0, crouch: 0, plan: null, land: 0, flinch: 0, tongue: null }, pose); g.clearRect(0, 0, 400, 400); // each pose from a clean start
        drawToad(toad, 150, 200, 1000 + t * 7 + i);
        painted.push(g.getImageData(0, 0, 400, 400).data.some((v, k) => k % 4 === 3 && v > 0));
      }
    } finally { g = previous; Object.assign(toad, base); }
    return painted.every(Boolean);
  });
  expect(r).toBe(true);
});

test("Amber locks are encountered on different routes and open with their keys", async ({ page }) => {
  const states = await page.evaluate(() => [
    [7, "red", 3, 43, 7, "Y"], [7, "yellow", 3, 27, 9, "B"], [7, "start", 100, 19, 104, "R"],
    [8, "plein", 50, 21, 54, "Y"], [8, "plein", 80, 21, 84, "B"], [8, "plein", 112, 21, 116, "R"],
    [9, "terrein", 43, 21, 46, "R"], [9, "terrein", 70, 21, 72, "B"], [9, "terrein", 104, 21, 108, "Y"],
    [10, "oever", 94, 21, 98, "Y"], [10, "oever", 124, 21, 128, "R"]
  ].map(([level, room, x, y, lockX, colour]) => {
    play(level); enterRoom(room, x, y); R.enemies.length = 0;
    held.right = true; run(60);
    const blocked = P.x + P.w <= lockX * TS && cell(lockX, y) === colour;
    G.keys.add(colour.toLowerCase()); run(45);
    return { blocked, opened: cell(lockX, y) === " " };
  }));
  for (const state of states) expect(state).toEqual({ blocked: true, opened: true });
});

test("the mine's deep shaft is climbed by rope, cage and a jump between ropes; the lever opens a hatch back down", async ({ page }) => {
  const result = await page.evaluate(() => {
    play(2); enterRoom("schacht", 19, 40);
    R.enemies.length = 0; // this test is about the climb, not the beetle at the foot of the rope
    const until = (keys, done, n = 400) => {
      for (let i = 0; i < n && !done() && P.hearts === 3 && mode === "play"; i++) {
        for (const k of ["left", "right", "up", "down", "jump"]) held[k] = !!keys[k];
        edges.jump = !!keys.jump && i === 0;
        step();
      }
      for (const k in held) held[k] = false;
      return done();
    };
    const steps = {};
    steps.rope = until({ right: true }, () => P.x >= 21.6 * TS) && until({ up: true }, () => P.climb && P.y + P.h <= 30 * TS);
    steps.ledge = until({ right: true, jump: true }, () => P.onGround && P.y + P.h === 29 * TS);
    steps.toEdge = until({ right: true }, () => P.x >= 29.7 * TS) && until({}, () => R.movers[0].wait > 0 && R.movers[0].y === 28 * TS, 900);
    steps.cage = until({ right: true, jump: true }, () => P.ride === R.movers[0], 120) && until({}, () => R.movers[0].y === 18 * TS, 900);
    steps.top = until({ right: true }, () => P.x >= 38.5 * TS) && until({}, () => P.onGround && !P.ride, 60) && P.y + P.h === 18 * TS;
    steps.edge2 = until({ left: true }, () => P.x <= 37.4 * TS) && until({}, () => Math.abs(P.vx) < 0.2, 30) && P.onGround && P.y + P.h === 18 * TS;
    steps.rope2 = until({ left: true, jump: true, up: true }, () => P.climb && centreCol() === 33) && until({ up: true }, () => P.y + P.h <= 10 * TS);
    steps.rope3 = until({ left: true, jump: true, up: true }, () => P.climb && centreCol() === 29) && until({ up: true }, () => P.y + P.h <= 7 * TS);
    steps.landing = until({ left: true, jump: true }, () => P.onGround && P.y + P.h === 6 * TS);
    steps.door = until({ left: true }, () => P.x <= 20.2 * TS, 120) && until({ left: true, jump: true }, () => P.onGround && P.y + P.h === 5 * TS, 120) &&
      until({ left: true }, () => P.x <= 3.3 * TS, 300) && P.onGround && P.y + P.h === 5 * TS;
    const shut = cell(10, 5) === "D";
    G.rooms.machinekamer.switches.find((s) => s.kind === "k") && useSwitch(G.rooms.machinekamer.switches.find((s) => s.kind === "k"));
    steps.hatch = shut && cell(10, 5) === " ";
    steps.drop = until({ right: true }, () => P.y + P.h >= 40 * TS, 400);
    return { steps, hearts: P.hearts };
  });
  expect(result).toEqual({ steps: { rope: true, ledge: true, toEdge: true, cage: true, top: true, edge2: true, rope2: true, rope3: true, landing: true, door: true, hatch: true, drop: true }, hearts: 3 });
});

test("the toy factory's lever in the warehouse opens the hatches on the belt line, down to a secret tunnel under it", async ({ page }) => {
  const result = await page.evaluate(() => {
    play(6); enterRoom("band", 3, 15);
    R.enemies.length = 0;
    const until = (keys, done, n = 400) => {
      for (let i = 0; i < n && !done() && P.hearts === 3 && mode === "play"; i++) {
        for (const k of ["left", "right", "up", "down", "jump"]) held[k] = !!keys[k];
        edges.jump = !!keys.jump && i === 0;
        step();
      }
      for (const k in held) held[k] = false;
      return done();
    };
    const steps = { shut: cell(7, 16) === "D" && cell(103, 16) === "D" };
    steps.walkOver = until({ right: true }, () => P.x >= 8 * TS, 200) && P.y + P.h === 16 * TS;
    until({ left: true }, () => P.x <= 5 * TS, 200);
    const lever = G.rooms.magazijn.switches.find((s) => s.kind === "k");
    useSwitch(lever);
    steps.open = cell(7, 16) === "|" && cell(103, 16) === "|";
    steps.down = until({ right: true }, () => centreCol() === 7, 60) && until({}, () => P.onGround || P.climb, 60) && until({ down: true }, () => P.y + P.h >= 20 * TS && P.onGround, 300);
    const gems = G.gems, found = G.secrets;
    steps.secret = until({ right: true }, () => G.secrets > found, 300);
    steps.tunnel = until({ right: true }, () => P.x >= 102.6 * TS, 2000) && G.gems - gems >= 14;
    until({ left: true }, () => centreCol() === 103, 60);
    steps.up = until({ up: true }, () => P.y + P.h <= 16 * TS, 300) && until({ up: true, right: true }, () => P.onGround && P.y + P.h === 16 * TS, 120);
    return { steps, hearts: P.hearts };
  });
  expect(result).toEqual({ steps: { shut: true, walkOver: true, open: true, down: true, secret: true, tunnel: true, up: true }, hearts: 3 });
});

test("Timmy can climb out of the glacier crevasses in the valley and on the ridge", async ({ page }) => {
  const result = await page.evaluate(() => {
    const until = (keys, done, n = 300) => {
      for (let i = 0; i < n && !done() && mode === "play"; i++) {
        for (const k of ["left", "right", "up", "jump"]) held[k] = !!keys[k];
        edges.jump = !!keys.jump && i === 0;
        step();
      }
      for (const k in held) held[k] = false;
      return done();
    };
    const settle = () => until({}, () => P.onGround && Math.abs(P.vx) < 0.05, 120);
    const feet = () => (P.y + P.h) / TS;
    play(3); enterRoom("dal", 137, 27); R.enemies.length = 0; settle();
    const valley = [
      until({ right: true, jump: true }, () => P.onGround && feet() === 25, 90) && settle(),
      until({ left: true, jump: true }, () => P.onGround && feet() === 22, 90) && settle(),
      until({ right: true, jump: true }, () => P.onGround && feet() === 20 && P.x >= 142 * TS - 4, 90)
    ];
    play(3); enterRoom("kam", 132, 18); R.enemies.length = 0; settle();
    const ridge = [
      until({ right: true, jump: true }, () => P.onGround && feet() === 16, 90) && settle(),
      until({ left: true, jump: true }, () => P.onGround && feet() === 13, 90) && settle(),
      until({ right: true, jump: true }, () => P.onGround && feet() === 12 && P.x >= 136 * TS - 4, 90)
    ];
    return { valley, ridge, hearts: P.hearts };
  });
  expect(result).toEqual({ valley: [true, true, true], ridge: [true, true, true], hearts: 3 });
});

test("the assembly tower is climbed floor by floor: belts, spikes, jack-in-the-boxes, the lift and the rope", async ({ page }) => {
  const result = await page.evaluate(() => {
    play(6); enterRoom("montagetoren", 3, 30); R.enemies.length = 0;
    const feet = () => (P.y + P.h) / TS;
    const until = (keys, done, n = 400) => {
      for (let i = 0; i < n && !done() && P.hearts === 3 && mode === "play"; i++) {
        for (const k of ["left", "right", "up", "jump"]) held[k] = !!keys[k];
        edges.jump = !!keys.jump && i === 0;
        step();
      }
      for (const k in held) held[k] = false;
      return done();
    };
    const lift = R.movers.find((m) => m.lift);
    const s = {};
    s.spikes1 = until({ right: true }, () => P.x >= 21.5 * TS) && until({ right: true, jump: true }, () => P.onGround && P.x >= 27 * TS);
    s.jack1 = until({ right: true }, () => P.x + P.w >= 34 * TS - 1) && until({}, () => Math.abs(P.vx) < 0.1, 30) &&
      until({ right: true, jump: true }, () => P.x + P.w / 2 >= 34.4 * TS, 60) && until({ jump: true }, () => P.vy < -12, 120) &&
      until({ left: true, jump: true }, () => P.onGround && feet() === 25, 200);
    s.lift = until({ left: true }, () => P.x <= 8.4 * TS, 600) && until({}, () => Math.abs(P.vx) < 0.05, 60) && until({}, () => lift.y === 25 * TS && lift.wait > 20, 900) &&
      until({ left: true }, () => P.ride === lift, 60) && until({}, () => lift.y === 19 * TS, 900) &&
      until({ right: true }, () => P.onGround && !P.ride && P.x >= 7 * TS && feet() === 19, 120);
    s.spikes2 = until({ right: true }, () => P.x >= 22.5 * TS) && until({ right: true, jump: true }, () => P.onGround && P.x >= 28 * TS && feet() === 19);
    s.rope = until({ right: true }, () => P.x >= 35.4 * TS) && until({ up: true }, () => P.climb && feet() <= 13) &&
      until({ left: true, jump: true }, () => P.onGround && feet() === 13, 120);
    s.jack2 = until({ left: true }, () => P.x <= 6.1 * TS, 600) && until({}, () => Math.abs(P.vx) < 0.1, 30) &&
      until({ left: true, jump: true }, () => P.x + P.w / 2 <= 5.6 * TS, 60) && until({ jump: true }, () => P.vy < -12, 120) &&
      until({ right: true, jump: true }, () => P.onGround && feet() === 7, 200);
    s.exit = until({ right: true }, () => P.x + P.w / 2 >= 35.35 * TS, 400) && until({}, () => Math.abs(P.vx) < 0.05, 60) && doorHere() === "exit";
    return { s, hearts: P.hearts };
  });
  expect(result).toEqual({ s: { spikes1: true, jack1: true, lift: true, spikes2: true, rope: true, jack2: true, exit: true }, hearts: 3 });
});

test("the treetops' ropes: down to the gem ledge and back up, and from rope to rope", async ({ page }) => {
  const result = await page.evaluate(() => {
    const feet = () => (P.y + P.h) / TS;
    const until = (keys, done, n = 300) => {
      for (let i = 0; i < n && !done() && P.hearts === 3 && mode === "play"; i++) {
        for (const k of ["left", "right", "up", "down", "jump"]) held[k] = !!keys[k];
        edges.jump = !!keys.jump && i === 0;
        step();
      }
      for (const k in held) held[k] = false;
      return done();
    };
    play(0); owned.clear(); tool = "hands";
    enterRoom("tops", 28, 11); R.enemies.length = 0;
    const one = [
      until({ right: true }, () => P.x + P.w / 2 >= 29.3 * TS, 60) && until({}, () => Math.abs(P.vx) < 0.05, 30) &&
        until({ down: true }, () => P.climb && centreCol() === 29, 30),
      until({ down: true }, () => P.onGround && feet() === 22, 160),
      until({ right: true }, () => P.onGround && feet() === 22 && P.x >= 31 * TS, 60),
      until({ left: true }, () => P.x + P.w / 2 <= 29.7 * TS, 60) && until({}, () => Math.abs(P.vx) < 0.05, 30) &&
        until({ up: true }, () => P.climb && feet() <= 13.05, 200),
      until({ jump: true }, () => P.onGround && feet() === 12, 60)
    ];
    enterRoom("tops", 53, 10); R.enemies.length = 0;
    const two = [
      until({ right: true }, () => P.x + P.w / 2 >= 54.3 * TS, 60) && until({}, () => Math.abs(P.vx) < 0.05, 30) &&
        until({ down: true }, () => P.climb && centreCol() === 54, 30),
      until({ down: true }, () => feet() >= 18, 120),
      until({ right: true, up: true, jump: true }, () => P.climb && centreCol() === 58, 80)
    ];
    return { one, two, hearts: P.hearts };
  });
  expect(result).toEqual({ one: [true, true, true, true, true], two: [true, true, true], hearts: 3 });
});

test("the bay's cliff is climbed in terraces to the lighthouse exit", async ({ page }) => {
  const result = await page.evaluate(() => {
    const feet = () => (P.y + P.h) / TS;
    const until = (keys, done, n = 300) => {
      for (let i = 0; i < n && !done() && P.hearts === 3 && mode === "play"; i++) {
        for (const k of ["left", "right", "jump"]) held[k] = !!keys[k];
        edges.jump = !!keys.jump && i === 0;
        step();
      }
      for (const k in held) held[k] = false;
      return done();
    };
    play(5); enterRoom("steiger", 126, 13); R.enemies.length = 0; R.friends.length = 0;
    const steps = [
      until({ right: true }, () => P.x + P.w >= 130 * TS - 1, 120) && until({ right: true, jump: true }, () => P.onGround && feet() === 11, 90),
      until({ right: true }, () => P.x + P.w >= 140 * TS - 1, 200) && until({ right: true, jump: true }, () => P.onGround && feet() === 9, 90),
      until({ right: true, jump: true }, () => P.onGround && feet() === 7, 90),
      until({ right: true }, () => P.x + P.w / 2 >= 163.4 * TS, 300) && until({}, () => Math.abs(P.vx) < 0.05, 60) && doorHere() === "exit"
    ];
    return { steps, hearts: P.hearts };
  });
  expect(result).toEqual({ steps: [true, true, true, true], hearts: 3 });
});

test("a level starts with three hearts, no keys and the start room on screen", async ({ page }) => {
  const r = await page.evaluate(() => LEVELS.map((lv, li) => {
    play(li);
    return { room: R.id, start: lv.start, hearts: P.hearts, keys: G.keys.size, total: G.total, hud: !document.getElementById("hud").hidden };
  }));
  for (const lv of r) {
    expect(lv.room).toBe(lv.start);
    expect(lv.hearts).toBe(3);
    expect(lv.keys).toBe(0);
    expect(lv.total).toBeGreaterThan(20);
    expect(lv.hud).toBe(true);
  }
});

test("the underwater realm: four levels under the sea, each with the diving gear, and the sea monster in the last", async ({ page }) => {
  const levels = await page.evaluate(() => LEVELS.slice(15, 19).map((level) => ({
    themes: [...new Set(Object.values(level.rooms).map((room) => room.theme))],
    rooms: Object.keys(level.rooms).length,
    tool: mapLevelTool(LEVELS.indexOf(level)),
    monster: Object.values(level.rooms).some((room) => room.map.some((row) => row.includes("M"))),
    dark: Object.values(level.rooms).some((room) => room.dark)
  })));
  expect(levels).toHaveLength(4);
  for (const level of levels) {
    expect(level.rooms).toBeGreaterThanOrEqual(4);
    for (const theme of level.themes) expect(["reef", "sunken", "deep"]).toContain(theme);
    expect(level.tool).toBe("dive");
  }
  expect(levels.map((level) => level.monster)).toEqual([false, false, false, true]);
  expect(levels[2].dark).toBe(true); // the deep trench is dark, with lamps to switch on
  expect(await page.evaluate(() => mapLevelTool(10))).toBe("dive"); // the gear itself lies in the marsh
});

test("the volcano isles: five levels with lava, geysers, lavafalls and the lava giant in the last", async ({ page }) => {
  const levels = await page.evaluate(() => LEVELS.slice(19, 24).map((level, i) => {
    const rooms = Object.values(level.rooms), has = (c) => rooms.some((room) => room.map.some((row) => row.includes(c)));
    return {
      themes: [...new Set(rooms.map((room) => room.theme))], rooms: rooms.length, tool: mapLevelTool(19 + i),
      lava: has("L"), geyser: has("e"), giant: has("K"),
      secrets: rooms.reduce((n, room) => n + buildRoom("x", room).secrets.length, 0),
      gems: rooms.reduce((n, room) => n + room.map.join("").split("").filter((c) => c === "o" || c === "%").length, 0)
    };
  }));
  expect(levels).toHaveLength(5);
  expect(levels.map((l) => l.tool)).toEqual(["hook", "umbrella", "lamp", null, null]);
  expect(levels.map((l) => l.giant)).toEqual([false, false, false, false, true]);
  expect(levels.map((l) => l.lava)).toEqual([true, true, false, true, true]); // the crystal caverns have hot springs instead
  expect(levels[2].geyser && levels[4].geyser).toBe(true); // the crystal caverns and the giant's hall have geysers
  for (const l of levels) {
    for (const theme of l.themes) expect(["jungle", "volcano", "crystal", "temple"]).toContain(theme);
    expect(l.rooms).toBeGreaterThanOrEqual(3);
    expect(l.secrets).toBe(3);
    expect(l.gems).toBeGreaterThanOrEqual(120);
  }
});

test("the sea levels start safely when Timmy waits at the entrance", async ({ page }) => {
  const states = await page.evaluate(() => [15, 16, 17, 18].map((li) => {
    play(li);
    for (let i = 0; i < 600; i++) step();
    return { hearts: P.hearts, mode };
  }));
  for (const state of states) expect(state).toEqual({ hearts: 3, mode: "play" });
});

test("sea creatures stay under the water and land animals stay out of it, also while they come for Timmy or flee from his light", async ({ page }) => {
  const bad = await page.evaluate(() => {
    const out = [];
    for (const li of [10, 15, 16, 17, 18]) for (const id of Object.keys(LEVELS[li].rooms)) {
      play(li); owned.add("dive");
      const r = G.rooms[id] || buildRoom(id, LEVELS[li].rooms[id]);
      const start = r.doors[0] || r.start || { x: 2, y: 2 };
      enterRoom(id, start.x, start.y);
      // visit every creature, school and friend in turn, so each one also chases, flees or comes to say hello
      const spots = [...R.enemies, ...R.friends, ...R.fish].map((c) => ({ x: c.x, y: c.y }));
      for (let i = 0; i < Math.max(1, spots.length) * 120; i++) {
        const s = spots[Math.floor(i / 120)];
        if (s && i % 120 === 0) { P.x = s.x + 2.5 * TS; P.y = s.y; P.vx = P.vy = 0; }
        if (i % 120 === 60) for (const e of R.enemies) if (e.kind === "v") e.scared = 40; // and flees from the flashlight, then calms down and comes for him again
        P.inv = 99; P.hearts = 3; for (const k in held) held[k] = false;
        step();
        if (mode !== "play") { mode = "play"; G.dying = null; }
        const where = (what, x, y) => out.push(`${LEVELS[li].name} ${id}: ${what} at ${Math.round(x)},${Math.round(y)}`);
        for (const f of R.fish) if (!fishRoom(f.x, f.y)) where("fish", f.x, f.y);
        for (const e of R.enemies) {
          if (e.dead || e.caught) continue;
          const cx = e.x + e.w / 2;
          if (R.sea && e.kind === "v" && !underWater(cx, e.y - 10)) where("pufferfish", cx, e.y);
          if (e.kind === "J" && !underWater(cx, e.y - 4)) where("jellyfish", cx, e.y);
          if (!R.sea && "wf".includes(e.kind) && [e.x + 2, e.x + e.w - 2].some((x) => cell(Math.floor(x / TS), Math.floor((e.y + e.h - 2) / TS)) === ":")) where(e.kind, e.x, e.y);
        }
        for (const f of R.friends) {
          if (f.kind === "t" && (!underWater(f.x + f.w / 2, f.y - 4) || !underWater(f.x + f.w / 2, f.y + f.h))) where("turtle", f.x, f.y);
          if ("cn".includes(f.kind) && [f.x + 2, f.x + f.w - 2].some((x) => cell(Math.floor(x / TS), Math.floor((f.y + f.h - 2) / TS)) === ":")) where(f.kind, f.x, f.y);
        }
        if (out.length > 20) return out;
      }
    }
    return out;
  });
  expect(bad).toEqual([]);
  // and there are sea turtles: the one in the shipwrecks swims instead of a caterpillar drowning
  const turtles = await page.evaluate(() => { play(18); enterRoom("wrakken", 2, 2); return R.friends.filter((f) => f.kind === "t").length; });
  expect(turtles).toBeGreaterThan(0);
  noErrors(page);
});

test("the reef's background follows the sea level: sky and islands above the water, only the sea deep down", async ({ page }) => {
  const r = await page.evaluate(() => {
    play(18); enterRoom("zee", 20, 26);
    const { vw, vh } = view();
    const light = (cy) => { // white clouds, the sun and the beaches of the islands: only ever in the sky
      g.clearRect(0, 0, vw, vh); drawSky(R, 0, cy, 0);
      const d = g.getImageData(0, 0, vw, vh).data; let n = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i] > 200 && d[i + 1] > 200 && d[i + 2] > 150) n++;
      return n;
    };
    return { sea: seaLevel(R), deep: light(R.h * TS - vh), surface: light(seaLevel(R) - vh / 2) };
  });
  expect(r.sea).toBeGreaterThan(0);
  expect(r.deep).toBe(0);
  expect(r.surface).toBeGreaterThan(100);
});

test("a reef room that is all water, with no surface, draws its sea without errors", async ({ page }) => {
  await page.evaluate(() => {
    owned.add("dive");
    arena(["##########", "#::::::::#", "#::@:::::#", "##########"], "reef");
    for (const cy of [0, 40, -40]) drawSky(R, 0, cy, 0);
    render(1);
  });
  expect(await page.evaluate(() => seaLevel(R))).toBe(0);
});
