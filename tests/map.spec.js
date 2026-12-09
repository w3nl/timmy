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
  await expect(page.locator("#mapRegion")).toHaveText("The Old Lands");
  await expect(page.locator("#mapStory")).toContainText("lighthouse");
  expect(await walk(page, 1)).toBe(1);
  await expect(page.locator("#mapName")).toContainText("1 ·");
  await expect(page.locator("#mapStory")).toContainText("old oak");
  await page.click("#mapPlay");
  expect(await page.evaluate(() => [mode, G.li])).toEqual(["play", 0]);
});

test("standing still on the map, Timmy sits down after a while, then takes out his phone; walking on, he stands up", async ({ page }) => {
  await seed(page);
  const r = await page.evaluate(() => {
    openMap(0);
    const sat = [], draw = drawSittingPlayer;
    window.drawSittingPlayer = (...a) => { sat.push(P.idle); draw(...a); };
    const seen = (n) => { sat.length = 0; run(n); render(0.5); return sat.length ? sat[0] : 0; };
    const early = seen(200), sitting = seen(120), phone = seen(200);
    run(30, () => { held.right = true; }); held.right = false;
    const walking = seen(1);
    return { early, sitting: sitting >= 300, phone: phone >= 480, walking };
  });
  expect(r).toEqual({ early: 0, sitting: true, phone: true, walking: 0 });
});

test("the map shows the matching region and story for each land", async ({ page }) => {
  await seed(page);
  await page.evaluate(() => openMap(6));
  await expect(page.locator("#mapRegion")).toHaveText("Windy Highlands");
  await expect(page.locator("#mapStory")).toContainText("signal mirror");
  await page.evaluate(() => openMap(8));
  await expect(page.locator("#mapName")).toContainText("The Toy Factory");
  await expect(page.locator("#mapStory")).toContainText("spare lens");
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

test("region arrivals briefly introduce the story without stopping the map", async ({ page }) => {
  const progress = { unlocked: 7, best: done([0, 1, 2, 3, 4, 5, 6]), tools: [], tool: "hands", at: 5 };
  await seed(page, { save: progress });
  await page.evaluate(() => openMap(5));
  expect(await walk(page, 1)).toBe(6);
  await expect(page.locator("#mapInfo")).toContainText("Windmills turn");
  expect(await walk(page, 1)).toBe(7);
  await expect(page.locator("#mapInfo")).not.toContainText("Windmills turn");

  await seed(page, { lang: "nl", save: progress });
  await page.evaluate(() => openMap(9));
  expect(await walk(page, 1)).toBe(13);
  await expect(page.locator("#mapInfo")).toContainText("Stertekens verschijnen in de mist");
  expect(await walk(page, -1)).toBe(9);
  await expect(page.locator("#mapInfo")).not.toContainText("Stertekens verschijnen");
});

test("the second gate opens only after the highlands and leads to three separate branches", async ({ page }) => {
  await seed(page, { save: { unlocked: 7, best: done([0, 1, 2, 3, 4, 5]), tools: [], tool: "hands", at: 9 } });
  await page.evaluate(() => openMap(9));
  await expect(page.locator("#mapInfo")).toContainText("2/3");
  expect(await walk(page, 1)).toBe(9);
  await page.evaluate(() => { save.best[6] = { gems: 0 }; buildMapPanel(); });
  await expect(page.locator("#mapInfo")).toContainText("open");
  expect(await walk(page, 1)).toBe(13);
  await expect(page.locator("#mapName")).toContainText("crossroads");
  for (const [direction, back, node] of [["down", "up", 10], ["right", "left", 11], ["up", "down", 12]]) {
    const go = (d) => page.evaluate((dir) => {
      mapGo(dir);
      for (let i = 0; i < 2000 && MAPP.leg >= 0; i++) step();
      return MAPP.node;
    }, d);
    expect(await go(direction)).toBe(node);
    await expect(page.locator("#mapRegion")).toHaveText("The Amber Lands");
    if (node === 10) {
      await expect(page.locator("#mapPrev")).toBeEnabled(); // the path back sets off up and to the left
      await expect(page.locator("#mapNext")).toBeDisabled();
      await expect(page.locator("#mapUp")).toBeVisible();
    }
    expect(await go(back)).toBe(13);
  }
});

test("arrow keys choose a branch and Enter plays it", async ({ page }) => {
  await seed(page, { save: { unlocked: 7, best: done([0, 1, 2, 3, 4, 5, 6]), tools: [], tool: "hands", at: 13 } });
  await page.evaluate(() => openMap(13));
  await page.keyboard.press("ArrowUp");
  await expect.poll(() => page.evaluate(() => MAPP.node), { timeout: 15000 }).toBe(12);
  expect(await page.evaluate(() => mode)).toBe("map");
  await page.keyboard.press("Enter");
  expect(await page.evaluate(() => [mode, G.li])).toEqual(["play", 9]);
});

test("a controller can choose a vertical branch", async ({ page }) => {
  await seed(page, { save: { unlocked: 7, best: done([0, 1, 2, 3, 4, 5, 6]), tools: [], tool: "hands", at: 13 } });
  const node = await page.evaluate(() => {
    openMap(13);
    window.__nativePad = { buttons: Array(16).fill(false), axes: [] };
    window.__nativePad.buttons[13] = true; pollPad();
    window.__nativePad.buttons[13] = false; pollPad();
    for (let i = 0; i < 2000 && MAPP.leg >= 0; i++) step();
    window.__nativePad = null;
    return MAPP.node;
  });
  expect(node).toBe(10);
});

test("the amber story resolves when all four levels are finished, in any order", async ({ page }) => {
  await seed(page, { save: { unlocked: 10, best: done([0, 1, 2, 3, 4, 5, 6, 8, 9, 10]), tools: [], tool: "hands", at: 10 } });
  await page.evaluate(() => { play(7); finishLevel(); });
  await expect(page.locator("#cardText")).toContainText("star marks form a map");
});

test("the marsh can be reached from the ruins without playing them", async ({ page }) => {
  await seed(page, { save: { unlocked: 7, best: done([0, 1, 2, 3, 4, 5, 6]), tools: [], tool: "hands", at: 11 } });
  await page.evaluate(() => openMap(11));
  expect(await walk(page, 1)).toBe(14);
  await expect(page.locator("#mapName")).toContainText("The Reedwater Marsh");
  await expect(page.locator("#mapRegion")).toHaveText("The Amber Lands");
  await page.click("#mapPlay");
  expect(await page.evaluate(() => [mode, G.li])).toEqual(["play", 10]);
});

test("the candy-cane gate opens after the amber lands and leads on through the sweet lands", async ({ page }) => {
  await seed(page, { save: { unlocked: 11, best: done([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]), tools: [], tool: "hands", at: 15 } });
  await page.evaluate(() => openMap(15));
  await expect(page.locator("#mapName")).toHaveText("The candy-cane gate");
  await expect(page.locator("#mapRegion")).toHaveText("The Amber Lands → The Sweet Lands");
  await expect(page.locator("#mapInfo")).toContainText("3/4");
  expect(await walk(page, 1)).toBe(15); // shut
  await page.evaluate(() => { play(10); G.gems = 1; finishLevel(); });
  await page.locator("#cardButtons button").first().click();
  await expect(page.locator("#mapInfo")).toContainText("The candy-cane gate is open");
  expect(await walk(page, 1)).toBe(15); // from the marsh to the gate
  expect(await walk(page, 1)).toBe(16);
  await expect(page.locator("#mapName")).toContainText("12 · The Candy Woods");
  await expect(page.locator("#mapRegion")).toHaveText("The Sweet Lands");
  await expect(page.locator("#mapInfo")).toContainText("smells of sugar");
  for (const [node, name] of [[17, "The Funfair"], [18, "The Dollhouse"], [19, "The Toy Train"]]) {
    expect(await walk(page, 1)).toBe(node);
    await expect(page.locator("#mapName")).toContainText(name);
  }
  await expect(page.locator("#mapNext")).toBeDisabled();
  await page.click("#mapPlay");
  expect(await page.evaluate(() => [mode, G.li])).toEqual(["play", 14]);
});

test("the sugar bell rings when all four sweet levels are finished, in any order", async ({ page }) => {
  await seed(page, { save: { unlocked: 15, best: done([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14]), tools: [], tool: "hands", at: 18 } });
  await page.evaluate(() => { play(13); finishLevel(); });
  await expect(page.locator("#cardText")).toContainText("sugar bell rings");
  await expect(page.locator("#cardText")).not.toContainText("star marks");
  expect(await page.evaluate(() => sugarBellRings())).toBe(true);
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
  await expect(page.locator("#mapRegion")).toHaveText("De Oude Landen");
  await expect(page.locator("#mapStory")).toContainText("eik");
  await expect(page.locator("#mapPlay")).toHaveText("▶ Spelen");
});

test("finishing every level closes Timmy's lighthouse story", async ({ page }) => {
  await seed(page, { save: { unlocked: 7, best: done([0, 1, 2, 3, 4, 5]), tools: [], tool: "hands", at: 0 } });
  await page.evaluate(() => { play(6); finishLevel(); });
  await expect(page.locator("#cardText")).toContainText("relights the lighthouse");
});

test("the map story reflects the relit lighthouse in both languages", async ({ page }) => {
  for (const [lang, words] of [["en", ["again", "again", "again", "once more"]], ["nl", ["weer", "weer", "weer", "weer"]]]) {
    await seed(page, { lang, save: { unlocked: 7, best: done([0, 1, 2, 3, 4, 5, 6]), tools: [], tool: "hands", at: 0 } });
    for (const [i, node] of [0, 6, 7, 8].entries()) {
      await page.evaluate((node) => openMap(node), node);
      await expect(page.locator("#mapStory")).toContainText(words[i]);
    }
  }
});

test("landmarks change independently with their levels and the lighthouse waits for every level", async ({ page }) => {
  await seed(page);
  const result = await page.evaluate(() => {
    const snapshot = (node, dx, dy, w, h, time) => {
      openMap(node); MAPP.node = -1; tick = time; drawMap(1);
      const n = MAP_NODES[node], x = Math.round(n.x + dx - MAPP.cx), y = Math.round(n.y + dy - MAPP.cy);
      return Array.from(g.getImageData(x, y, w, h).data);
    };
    const different = (a, b) => a.some((value, i) => value !== b[i]);
    const state = {};
    for (const [name, node, li, dx, dy, w, h] of [
      ["mine", 3, 2, -40, -74, 22, 24],
      ["mill", 6, 4, -42, -96, 84, 42],
      ["factory", 8, 6, -65, -47, 22, 22]
    ]) {
      save.best = {};
      const before = snapshot(node, dx, dy, w, h, 100);
      const waiting = snapshot(node, dx, dy, w, h, 140);
      save.best[li] = { gems: 0 };
      const after = snapshot(node, dx, dy, w, h, 100);
      const moving = snapshot(node, dx, dy, w, h, 140);
      state[name] = { changed: different(before, after), animated: different(after, moving), waiting: different(before, waiting) };
    }
    save.best = Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((i) => [i, { gems: 0 }]));
    delete save.best[0];
    const dark = snapshot(7, 0, -110, 75, 50, 100);
    save.best[0] = { gems: 0 };
    const lit = snapshot(7, 0, -110, 75, 50, 100);
    delete save.best[6];
    const darkAgain = snapshot(7, 0, -110, 75, 50, 100);
    return { state, lighthouseLit: different(dark, lit), lighthouseReset: !different(dark, darkAgain) };
  });
  expect(result.state.mine.changed).toBe(true);
  expect(result.state.mill).toEqual({ changed: true, animated: true, waiting: false });
  expect(result.state.factory).toEqual({ changed: true, animated: true, waiting: false });
  expect(result.lighthouseLit).toBe(true);
  expect(result.lighthouseReset).toBe(true);
});

test("landmark progress remains visible after reloading a saved game", async ({ page }) => {
  await seed(page, { save: { unlocked: 7, best: done([2, 4, 6]), tools: [], tool: "hands", at: 6 } });
  const picture = () => page.evaluate(() => {
    openMap(6); tick = 100; drawMap(1);
    const n = MAP_NODES[6];
    return Array.from(g.getImageData(Math.round(n.x - 42 - MAPP.cx), Math.round(n.y - 96 - MAPP.cy), 84, 84).data);
  });
  const before = await picture();
  await page.reload();
  expect(await picture()).toEqual(before);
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

test("the diving dock by the lighthouse opens with the diving gear and leads through the Underwater Realm", async ({ page }) => {
  await seed(page, { save: { unlocked: 7, best: done([0, 1, 2, 3, 4, 5, 6]), tools: [], tool: "hands", at: 7 } });
  await page.evaluate(() => openMap(7));
  const go = (d) => page.evaluate((d) => { mapGo(d); for (let i = 0; i < 2000 && MAPP.leg >= 0; i++) step(); return MAPP.node; }, d);
  expect(await go("down")).toBe(20);
  await expect(page.locator("#mapName")).toHaveText("The diving dock");
  await expect(page.locator("#mapRegion")).toHaveText("Windy Highlands → The Underwater Realm");
  await expect(page.locator("#mapInfo")).toContainText("Reedwater Marsh");
  expect(await walk(page, 1)).toBe(20); // shut without the gear
  await page.evaluate(() => { save.tools = ["dive"]; buildMapPanel(); });
  await expect(page.locator("#mapInfo")).toContainText("Diving gear on");
  expect(await walk(page, 1)).toBe(21);
  await expect(page.locator("#mapName")).toContainText("16 · The Coral Reef");
  await expect(page.locator("#mapRegion")).toHaveText("The Underwater Realm");
  await expect(page.locator("#mapInfo")).toContainText("Bubbles");
  for (const [node, name] of [[22, "The Sunken City"], [23, "The Deep Trench"], [24, "The Monster's Lair"]]) {
    expect(await walk(page, 1)).toBe(node);
    await expect(page.locator("#mapName")).toContainText(name);
  }
  expect(await go("left")).toBe(23);
  await page.evaluate(() => openMap(24));
  await page.click("#mapPlay");
  expect(await page.evaluate(() => [mode, G.li])).toEqual(["play", 18]);
});

test("finding the diving gear in the marsh says the dock is open", async ({ page }) => {
  await seed(page, { save: { unlocked: 11, best: done([0, 1, 2, 3, 4, 5, 6]), tools: [], tool: "hands", at: 14 } });
  const where = await page.evaluate(() => {
    play(10);
    const pool = LEVELS[10].rooms.poel.map, y = pool.findIndex((row) => row.includes("d"));
    return { room: "poel", x: pool[y].indexOf("d"), y };
  });
  expect(where.y).toBeGreaterThan(0); // the gear lies in the toad's pool, by the red key
  await page.evaluate(() => { owned.add("dive"); onToolFound("dive"); finishLevel(); });
  await page.locator("#cardButtons button").first().click();
  await expect(page.locator("#mapInfo")).toContainText("the dock by the lighthouse is open");
  expect(await page.evaluate(() => save.tools.includes("dive") && mapGateOpen(MAP_NODES[20]))).toBe(true);
});

test("the underwater stops lie out in a wide open sea south of the lands, deeper than the strait", async ({ page }) => {
  await seed(page, { save: { unlocked: 19, best: done([...Array(15).keys()]), tools: ["dive"], tool: "hands", at: 20 } });
  const sea = await page.evaluate(() => {
    openMap(20);
    const stops = [21, 22, 23, 24].map((i) => MAP_NODES[i]);
    const cv = mapCache(), x = cv.getContext("2d");
    const px = (a, b) => [...x.getImageData(a, b, 1, 1).data];
    return {
      tall: MH > LAND_H,
      south: stops.every((n) => n.y > LAND_H + 100 && n.y > seaCoast(n.x) + 100), // well out from the beach
      wide: Math.max(...stops.map((n) => n.x)) - Math.min(...stops.map((n) => n.x)) > 2 * (AUTUMN_LAND - COAST) && Math.max(...stops.map((n) => n.x)) > AUTUMN_LAND + 400, // much wider than the strait, out past its far shore
      dockOnShore: Math.abs(MAP_NODES[20].y - seaCoast(MAP_NODES[20].x)) < 50,
      noTrees: stops.every((n) => !mapFree(n.x + 60, n.y + 60)), // nothing grows in the sea
      blue: [[2400, 1000], [1700, 900], [2900, 900]].every(([a, b]) => { const [r, g, bl] = px(a, b); return bl > r + 40 && bl > g; }),
      camDown: (() => { const c = mapCam(); MAPP.x = 2790; MAPP.y = 940; const d = mapCam(); return d[1] > c[1]; })()
    };
  });
  expect(sea).toEqual({ tall: true, south: true, wide: true, dockOnShore: true, noTrees: true, blue: true, camDown: true });
});

test("past the monster's lair lie the Volcano Isles: a beach gate, four stops round the island and the fire gate up the volcano", async ({ page }) => {
  const sea = [...Array(15).keys()];
  await seed(page, { save: { unlocked: 19, best: done(sea), tools: ["dive"], tool: "hands", at: 24 } });
  await page.evaluate(() => openMap(24));
  const go = (d) => page.evaluate((d) => { mapGo(d); for (let i = 0; i < 2000 && MAPP.leg >= 0; i++) step(); return MAPP.node; }, d);
  expect(await go("down")).toBe(25);
  await expect(page.locator("#mapName")).toHaveText("The black beach");
  await expect(page.locator("#mapRegion")).toHaveText("The Underwater Realm → The Volcano Isles");
  expect(await go("down")).toBe(25); // shut until the four sea levels have flags
  await expect(page.locator("#mapInfo")).toContainText("0/4");
  await page.evaluate(() => { [15, 16, 17, 18].forEach((li) => (save.best[li] = { gems: 1, secrets: 0 })); buildMapPanel(); });
  expect(await go("down")).toBe(26);
  await expect(page.locator("#mapName")).toContainText("20 · The Jungle Shore");
  await expect(page.locator("#mapRegion")).toHaveText("The Volcano Isles");
  await expect(page.locator("#mapInfo")).toContainText("volcano rumbles");
  for (const [node, name] of [[27, "The Lava Rivers"], [28, "The Crystal Caverns"], [29, "The Fire Temple"]]) {
    expect(await go("left")).toBe(node);
    await expect(page.locator("#mapName")).toContainText(name);
  }
  expect(await go("up")).toBe(30);
  await expect(page.locator("#mapName")).toHaveText("The fire gate");
  expect(await go("right")).toBe(30); // shut until the four isles are done
  await page.evaluate(() => { [19, 20, 21, 22].forEach((li) => (save.best[li] = { gems: 1, secrets: 0 })); buildMapPanel(); });
  await expect(page.locator("#mapInfo")).toContainText("fire gate is open");
  expect(await go("right")).toBe(31);
  await expect(page.locator("#mapName")).toContainText("24 · The Heart of the Volcano");
  await page.click("#mapPlay");
  expect(await page.evaluate(() => [mode, G.li])).toEqual(["play", 23]);
});

test("the isles lie in the sea, the trees stay on land, and the volcano sleeps once the lava giant is beaten", async ({ page }) => {
  await seed(page, { save: { unlocked: 24, best: done([...Array(23).keys()]), tools: ["dive"], tool: "hands", at: 31 } });
  const r = await page.evaluate(() => {
    openMap(31);
    const stops = [26, 27, 28, 29, 31].map((i) => MAP_NODES[i]);
    const before = volcanoAsleep();
    save.best[23] = { gems: 1, secrets: 0 }; buildMapPanel();
    return { south: stops.every((n) => n.y > 1040), sea: stops.every((n) => n.y > seaCoast(n.x)), before, after: volcanoAsleep(), story: document.getElementById("mapStory").textContent };
  });
  expect(r).toMatchObject({ south: true, sea: true, before: false, after: true });
  expect(r.story).toContain("every land");
});

test("Timmy's home tells his goal, and it follows the journey to the end", async ({ page }) => {
  const story = async (best, lang) => {
    await seed(page, { lang, save: { unlocked: 24, best: done(best), tools: [], tool: "hands", at: 0 } });
    await page.evaluate(() => openMap(0));
    return page.locator("#mapStory").textContent();
  };
  expect(await story([], "en")).toContain("find out where the storm came from");
  expect(await story([0, 1, 2, 3, 4, 5, 6], "en")).toContain("where did the ash storm come from?");
  expect(await story([...Array(24).keys()], "en")).toContain("Timmy is home again");
  expect(await story([], "nl")).toContain("waar die storm vandaan kwam");
  expect(await story([...Array(24).keys()], "nl")).toContain("Timmy is weer thuis");
});

test("Timmy's home shows the total score of everything found so far", async ({ page }) => {
  await seed(page, { save: { unlocked: 24, best: { 0: { gems: 20, secrets: 1 }, 1: { gems: 5, secrets: 0 } }, tools: [], tool: "hands", at: 0 } });
  const tot = await page.evaluate(() => { openMap(0); return endScore(); });
  expect(tot).toMatchObject({ flags: 2, flagsAll: 24, gems: 25, secrets: 1 });
  await expect(page.locator("#mapInfo")).toContainText(`🚩 2/24 levels`);
  await expect(page.locator("#mapInfo")).toContainText(`💎 25/${tot.gemsAll} gems`);
  await expect(page.locator("#mapInfo")).toContainText(`✨ 1/${tot.secretsAll} secret places`);
  await seed(page, { lang: "nl", save: { unlocked: 24, best: { 0: { gems: 20, secrets: 1 } }, tools: [], tool: "hands", at: 0 } });
  await page.evaluate(() => openMap(0));
  await expect(page.locator("#mapInfo")).toContainText(`💎 20/${tot.gemsAll} edelstenen`);
});

test("the star map points to the volcano once the amber lands are done, with a constellation over the observatory", async ({ page }) => {
  await seed(page, { save: { unlocked: 12, best: done([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]), tools: [], tool: "hands", at: 0 } });
  const before = await page.evaluate(() => { openMap(mapNodeOf(9)); return [starMapDone(), document.getElementById("mapStory").textContent]; });
  expect(before[0]).toBe(false);
  expect(before[1]).toContain("telescope");
  const after = await page.evaluate(() => { save.best[10] = { gems: 1, secrets: 0 }; buildMapPanel(); for (let i = 0; i < 5; i++) step(); return [starMapDone(), document.getElementById("mapStory").textContent]; });
  expect(after[0]).toBe(true);
  expect(after[1]).toContain("smoking volcano");
});

test("beating the sea monster opens the way south on the level-complete card", async ({ page }) => {
  await seed(page, { save: { unlocked: 19, best: done([...Array(18).keys()]), tools: ["dive"], tool: "hands", at: 0 } });
  await page.evaluate(() => { play(18); finishLevel(); });
  await expect(page.locator("#cardText")).toContainText("cool far ocean");
  await expect(page.locator("#cardText")).toContainText("Volcano Isles");
});

test("↑ and ↓ follow the path that really goes that way, also where the road has no junction", async ({ page }) => {
  await seed(page, { save: { unlocked: 24, best: done([...Array(24).keys()]), tools: [], tool: "hands", at: 0 } });
  const dest = (node, d) => page.evaluate(([n, d]) => mapDestination(n, d) ?? null, [node, d]);
  expect(await dest(7, "up")).toBe(8); // from the sunny bay north up the coast to the toy factory
  expect(await dest(7, "down")).toBe(20); // and south to the diving dock
  expect(await dest(8, "down")).toBe(7); // and back down again
  expect(await dest(4, "down")).toBe(5); // down from the frosty peaks to the old bridge
  expect(await dest(5, "up")).toBe(4);
  // the panel shows ▲ where ↑ goes somewhere, and walking there works
  await page.evaluate(() => openMap(8));
  await expect(page.locator("#mapDown")).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await page.evaluate(() => { for (let i = 0; i < 600 && MAPP.leg >= 0; i++) step(); });
  expect(await page.evaluate(() => MAPP.node)).toBe(7);
});
