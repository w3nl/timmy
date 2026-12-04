// The world map: walking along the path, playing a level, flags, and the gate at the old bridge.
const { test, expect } = require("@playwright/test");
const { seed, noErrors } = require("./helpers");

test.afterEach(async ({ page }) => { noErrors(page); });

const gateNode = (page) => page.evaluate(() => MAP_NODES.findIndex((n) => n.gate));
const done = (levels) => Object.fromEntries(levels.map((li) => [li, { gems: 1, secrets: 0 }]));

// walk until Timmy stands still again (on the map he walks 3 px per step)
async function walk(page, d) {
  return page.evaluate((d) => {
    held.right = d > 0; held.left = d < 0;
    step(); held.right = held.left = false;
    for (let i = 0; i < 2000 && MAPP.leg >= 0; i++) step();
    return MAPP.node;
  }, d);
}

test("▶ Play opens the world map at Timmy's home, and he walks to the first level", async ({ page }) => {
  await seed(page);
  await page.click("#playBtn");
  await expect(page.locator("#map")).toBeVisible();
  expect(await page.evaluate(() => [mode, MAPP.node])).toEqual(["map", 0]);
  await expect(page.locator("#mapName")).toHaveText("Timmy's home");
  expect(await walk(page, 1)).toBe(1);
  await expect(page.locator("#mapName")).toContainText("1 ·");
  await page.click("#mapPlay");
  expect(await page.evaluate(() => [mode, G.li])).toEqual(["play", 0]);
});

test("the gate stays shut until every level before it has a flag", async ({ page }) => {
  await seed(page, { save: { unlocked: 4, best: done([0, 1, 2]), tools: [], tool: "hands", at: 0 } });
  const gate = await gateNode(page);
  await page.evaluate((gate) => openMap(gate), gate);
  await expect(page.locator("#mapInfo")).toContainText("3/4");
  expect(await walk(page, 1)).toBe(gate); // a rattle, and he stays
  expect(await page.evaluate(() => MAPP.bump > 0)).toBe(true);
  expect(await walk(page, -1)).toBe(gate - 1); // back is always fine
});

test("with every flag the gate is open and Timmy walks on to the highlands", async ({ page }) => {
  await seed(page, { save: { unlocked: 5, best: done([0, 1, 2, 3]), tools: [], tool: "hands", at: 0 } });
  const gate = await gateNode(page);
  await page.evaluate((gate) => openMap(gate), gate);
  await expect(page.locator("#mapInfo")).toContainText("open");
  expect(await walk(page, 1)).toBe(gate + 1);
  expect(await page.evaluate(() => MAP_NODES[MAPP.node].lv)).toBe(4);
});

test("finishing the last level before the gate says the gate is open", async ({ page }) => {
  await seed(page, { save: { unlocked: 4, best: done([0, 1, 2]), tools: [], tool: "hands", at: 0 } });
  await page.evaluate(() => { play(3); G.gems = 5; finishLevel(); });
  await expect(page.locator("#cardTitle")).toHaveText("Level complete!");
  await page.locator("#cardButtons button").first().click();
  await expect(page.locator("#mapInfo")).toContainText("The gate at the old bridge is open");
  expect(await page.evaluate(() => [mode, save.best[3].gems, MAP_NODES[MAPP.node].lv])).toEqual(["map", 5, 3]);
});

test("the map and its panel work in Dutch too", async ({ page }) => {
  await seed(page, { lang: "nl", save: { unlocked: 4, best: done([0]), tools: [], tool: "hands", at: 1 } });
  await page.click("#playBtn");
  await expect(page.locator("#mapInfo")).toContainText("Gehaald");
  await expect(page.locator("#mapPlay")).toHaveText("▶ Spelen");
});

test("every level has its own stop on the map, joined by the path, in order", async ({ page }) => {
  await seed(page);
  const r = await page.evaluate(() => ({
    lvs: MAP_NODES.map((n) => n.lv).filter((lv) => lv != null),
    legs: MAP_LEGS.length, nodes: MAP_NODES.length, n: LEVELS.length,
    inside: MAP_NODES.every((n) => n.x > 0 && n.x < MW && n.y > 0 && n.y < MH)
  }));
  expect(r.lvs).toEqual([...Array(r.n).keys()]);
  expect(r.legs).toBe(r.nodes - 1);
  expect(r.inside).toBe(true);
});
