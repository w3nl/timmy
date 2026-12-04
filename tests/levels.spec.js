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
