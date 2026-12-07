// Every level and every room: it loads, it draws without errors, and it follows the rules of the game.
const { test, expect } = require("@playwright/test");
const { execFileSync } = require("child_process");
const path = require("path");
const { seed, noErrors } = require("./helpers");

test.beforeEach(async ({ page }) => { await seed(page); });
test.afterEach(async ({ page }) => { noErrors(page); });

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

test("every level is named in English and Dutch", async ({ page }) => {
  const en = await page.evaluate(() => LEVELS.map((l) => l.name));
  await seed(page, { lang: "nl" });
  const nl = await page.evaluate(() => LEVELS.map((l) => l.name));
  expect(en.length).toBe(nl.length);
  en.forEach((name, i) => expect(name, `level ${i + 1}`).not.toBe(nl[i]));
});

test("each new level has several large rooms and a long final route", async ({ page }) => {
  const sizes = await page.evaluate(() => LEVELS.slice(7).map((level) =>
    Object.values(level.rooms).map((room) => ({ width: Math.max(...room.map.map((row) => row.length)), height: room.map.length }))));
  expect(sizes).toHaveLength(4);
  for (const rooms of sizes) {
    expect(rooms.length).toBeGreaterThanOrEqual(5);
    expect(rooms.reduce((sum, room) => sum + room.width, 0)).toBeGreaterThanOrEqual(450);
    expect(Math.max(...rooms.map((room) => room.height))).toBeGreaterThanOrEqual(25);
    expect(Math.max(...rooms.map((room) => room.width))).toBeGreaterThanOrEqual(150);
  }
});

test("the new levels start safely when Timmy waits at the entrance", async ({ page }) => {
  const states = await page.evaluate(() => [7, 8, 9, 10].map((li) => {
    play(li);
    for (let i = 0; i < 600; i++) step();
    return { hearts: P.hearts, mode };
  }));
  for (const state of states) expect(state).toEqual({ hearts: 3, mode: "play" });
});

test("the first side route of each new level is reachable on foot", async ({ page }) => {
  const states = await page.evaluate(() => [7, 8, 9].map((li) => {
    play(li);
    held.right = true;
    for (let i = 0; i < 200 && P.x < 20 * TS; i++) step();
    held.right = false;
    edges.up = true;
    for (let i = 0; i < 80; i++) step();
    return { room: R.id, mode, hearts: P.hearts };
  }));
  for (const state of states) expect(state).toEqual({ room: "red", mode: "play", hearts: 3 });
});

test("the forest treetops can be crossed by jumping between trees and clouds", async ({ page }) => {
  const result = await page.evaluate(() => {
    play(7);
    enterRoom("end", 17, 30);
    held.right = held.jump = true;
    const takeOff = [17, 20, 26, 32, 38, 44, 50, 56, 62];
    let jumps = 0;
    for (let i = 0; i < 1400 && P.x < 70 * TS && P.hearts === 3; i++) {
      edges.jump = P.onGround && jumps < takeOff.length && P.x / TS >= takeOff[jumps];
      if (edges.jump) jumps++;
      step();
    }
    return { crossed: P.x >= 70 * TS, hearts: P.hearts, jumps };
  });
  expect(result).toEqual({ crossed: true, hearts: 3, jumps: 9 });
});

test("the root cellar's spring reaches the high route to the yellow key", async ({ page }) => {
  const result = await page.evaluate(() => {
    play(7);
    enterRoom("yellow", 25, 28);
    held.right = held.jump = edges.jump = true;
    for (let i = 0; i < 120; i++) {
      if (i) edges.jump = false;
      if (P.x > 26.4 * TS) held.right = false;
      step();
    }
    const onLedge = P.onGround && P.x >= 27 * TS && P.x < 32 * TS && P.y + P.h === 23 * TS;
    const takeOff = [31, 38, 45, 54, 64], land = [36, 43, 50, 60, 70];
    let jump = 0, airborne = false;
    for (let i = 0; i < 1400 && jump < takeOff.length && P.hearts === 3; i++) {
      edges.jump = false;
      if (!airborne) {
        held.right = P.x / TS < takeOff[jump];
        if (P.onGround && !held.right) { edges.jump = held.right = true; airborne = true; }
      } else {
        held.right = P.x / TS < land[jump];
        if (P.onGround) { airborne = false; jump++; }
      }
      step();
    }
    held.right = true;
    edges.jump = false;
    for (let i = 0; i < 80 && P.hearts === 3 && !G.keys.has("y"); i++) step();
    return { onLedge, key: G.keys.has("y"), hearts: P.hearts };
  });
  expect(result).toEqual({ onLedge: true, key: true, hearts: 3 });
});

test("the ruins' moving platform carries Timmy across the broken hall", async ({ page }) => {
  const result = await page.evaluate(() => {
    play(8);
    enterRoom("red", 59, 28);
    held.right = held.jump = edges.jump = true;
    let phase = 0;
    for (let i = 0; i < 1400 && P.x < 92 * TS && P.hearts === 3; i++) {
      if (i) edges.jump = false;
      if (phase === 0 && P.x > 62 * TS) { held.right = false; phase = 1; }
      if (phase === 1 && P.ride && P.x > 85 * TS) { held.right = edges.jump = true; phase = 2; }
      step();
    }
    return { crossed: P.x >= 92 * TS, hearts: P.hearts, rode: phase === 2 };
  });
  expect(result).toEqual({ crossed: true, hearts: 3, rode: true });
});

test("the observatory's lift reaches the upper tower route", async ({ page }) => {
  const result = await page.evaluate(() => {
    play(9);
    enterRoom("red", 42, 28);
    held.right = held.jump = edges.jump = true;
    let phase = 0;
    for (let i = 0; i < 1000 && P.x < 54 * TS && P.hearts === 3; i++) {
      if (i) edges.jump = false;
      if (phase === 0 && P.x > 44.1 * TS) { held.right = false; phase = 1; }
      if (phase === 1 && P.ride && P.y + P.h < 11.1 * TS) { held.right = edges.jump = true; phase = 2; }
      step();
    }
    return { reached: P.x >= 54 * TS && P.y + P.h < 12 * TS, hearts: P.hearts, rode: phase === 2 };
  });
  expect(result).toEqual({ reached: true, hearts: 3, rode: true });
});

test("the ruins' return passage cannot bypass its blue lock", async ({ page }) => {
  const result = await page.evaluate(() => {
    play(8);
    enterRoom("yellow", 90, 24);
    held.right = true;
    for (let i = 0; i < 150; i++) step();
    const blocked = P.x + P.w <= 97 * TS && cell(97, 24) === "B";
    G.keys.add("b");
    for (let i = 0; i < 200; i++) step();
    return { blocked, crossed: P.x >= 99 * TS };
  });
  expect(result).toEqual({ blocked: true, crossed: true });
});

test("Amber locks are encountered on different routes and open with their keys", async ({ page }) => {
  const states = await page.evaluate(() => [
    [7, "yellow", 12, 28, 14, "B"],
    [7, "red", 12, 28, 14, "Y"],
    [8, "blue", 94, 28, 95, "R"],
    [9, "red", 23, 28, 25, "B"],
    [9, "end", 144, 30, 146, "Y"]
  ].map(([level, room, x, y, lockX, colour]) => {
    play(level); enterRoom(room, x, y);
    held.right = true; run(45);
    const blocked = P.x + P.w <= lockX * TS && cell(lockX, y) === colour;
    G.keys.add(colour.toLowerCase()); run(45);
    return { blocked, opened: cell(lockX, y) === " " };
  }));
  for (const state of states) expect(state).toEqual({ blocked: true, opened: true });
});

test("the red lock in the ruins still leaves a climb to the blue key", async ({ page }) => {
  const result = await page.evaluate(() => {
    play(8); enterRoom("blue", 93, 28); G.keys.add("r");
    held.right = true; run(50, () => { held.right = P.x < 96.2 * TS; });
    held.right = false; held.jump = edges.jump = true; step();
    run(60);
    const first = P.onGround && P.y + P.h === 27 * TS;
    held.right = held.jump = edges.jump = true; step();
    run(100, () => { held.right = P.x < 100.5 * TS; });
    return { first, key: G.keys.has("b"), hearts: P.hearts };
  });
  expect(result).toEqual({ first: true, key: true, hearts: 3 });
});

test("the marsh raft carries Timmy to the first island", async ({ page }) => {
  const result = await page.evaluate(() => {
    play(10);
    enterRoom("shore", 23, 28);
    held.right = held.jump = edges.jump = true;
    let phase = 0;
    for (let i = 0; i < 1200 && P.x < 42 * TS && P.hearts === 3; i++) {
      if (i) edges.jump = false;
      if (phase === 0 && P.x > 26 * TS) { held.right = false; phase = 1; }
      if (phase === 1 && P.ride && P.x > 37.4 * TS) { held.right = edges.jump = true; phase = 2; }
      step();
    }
    return { crossed: P.x >= 42 * TS, hearts: P.hearts, rode: phase === 2 };
  });
  expect(result).toEqual({ crossed: true, hearts: 3, rode: true });
});

test("the grotto lift reaches the door to the sluice", async ({ page }) => {
  const result = await page.evaluate(() => {
    play(10); enterRoom("grotto", 69, 28);
    held.right = held.jump = edges.jump = true;
    let phase = 0;
    for (let i = 0; i < 1400 && phase < 3 && P.hearts === 3; i++) {
      if (i) edges.jump = false;
      if (phase === 0 && P.x > 71.1 * TS) { held.right = false; phase = 1; }
      if (phase === 1 && P.ride && P.y + P.h < 18.1 * TS) {
        held.right = edges.jump = true; phase = 2;
      }
      if (phase === 2 && P.x >= 77 * TS && P.onGround) {
        held.right = false; phase = 3;
      }
      step();
    }
    held.right = true; run(50, () => { held.right = P.x < 79.5 * TS; });
    held.right = held.jump = edges.jump = true; step();
    run(80, () => { held.right = P.x < 86 * TS; });
    held.right = false; edges.up = true; step();
    run(40);
    return { reached: phase === 3 && R.id === "sluice", hearts: P.hearts };
  });
  expect(result).toEqual({ reached: true, hearts: 3 });
});

test("the grotto lever opens the sluice hatch and the distant gate", async ({ page }) => {
  const result = await page.evaluate(() => {
    play(10);
    const gate = G.rooms.causeway;
    const sluice = G.rooms.sluice;
    const blocked = gate.grid[30][107] === "Z" && sluice.grid[25][49] === "D";
    enterRoom("sluice", 49, 24); run(30);
    const supported = P.onGround && P.y + P.h === 25 * TS;
    enterRoom("grotto", 66, 28);
    edges.up = true;
    step();
    const opened = gate.grid[30][107] === " " && sluice.grid[25][49] === " " && R.switches[0].on;
    enterRoom("sluice", 49, 24); R.enemies.length = 0; run(150); // this test is about the hatch, not the toad below
    return { blocked, supported, opened, fell: P.onGround && P.y + P.h === 50 * TS };
  });
  expect(result).toEqual({ blocked: true, supported: true, opened: true, fell: true });
});

test("the red lock prevents entering the sluice from the far side first", async ({ page }) => {
  const result = await page.evaluate(() => {
    play(10); enterRoom("shore", 108, 28);
    held.right = true; run(80);
    return { blocked: P.x + P.w <= 112 * TS, lock: cell(112, 28), door: R.doors.find((d) => d.n === "5").x };
  });
  expect(result).toEqual({ blocked: true, lock: "R", door: 120 });
});

test("the sluice ropes let Timmy climb and jump over the wall to the red key", async ({ page }) => {
  const result = await page.evaluate(() => {
    play(10); enterRoom("grotto", 66, 28); edges.up = true; step();
    enterRoom("sluice", 62, 49);
    held.up = true;
    run(200);
    const climbed = P.climb && P.y + P.h < 38 * TS;
    held.right = held.jump = edges.jump = true;
    let caught = false;
    for (let i = 0; i < 80; i++) {
      if (i) edges.jump = false;
      step();
      if (P.climb && centreCol() === 65) { caught = true; break; }
    }
    held.right = held.jump = false; run(100);
    held.up = false; held.right = held.jump = edges.jump = true;
    run(100, (i) => { if (i) edges.jump = false; });
    const overWall = P.x > 70 * TS && P.hearts === 3;
    return { climbed, caught, overWall };
  });
  expect(result).toEqual({ climbed: true, caught: true, overWall: true });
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
