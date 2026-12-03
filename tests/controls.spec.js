// Walking, jumping, running, the belly slide, planks, ladders and the menus, with the keyboard and in simulation.
const { test, expect } = require("@playwright/test");
const { seed, enter, noErrors } = require("./helpers");

const TS = 32;
const FLAT = [
  "#                                                  #",
  "#                                                  #",
  "#                                                  #",
  "#                                                  #",
  "#                                                  #",
  "#                                                  #",
  "#   @                                              #",
  "####################################################"
];

test.beforeEach(async ({ page }) => { await seed(page); });
test.afterEach(async ({ page }) => { noErrors(page); });

test("walk and jump with the keyboard", async ({ page }) => {
  await enter(page, 0);
  const x0 = await page.evaluate(() => P.x);
  await page.keyboard.down("ArrowRight");
  await page.waitForTimeout(400);
  await page.keyboard.up("ArrowRight");
  expect(await page.evaluate(() => P.x)).toBeGreaterThan(x0 + 30);
  await page.keyboard.down("Space");
  await expect.poll(() => page.evaluate(() => !P.onGround)).toBe(true);
  await page.keyboard.up("Space");
  await expect.poll(() => page.evaluate(() => P.onGround)).toBe(true);
});

test("Timmy jumps just over 3 tiles up and at least 4 across from walking", async ({ page }) => {
  await enter(page, 0);
  const r = await page.evaluate((FLAT) => {
    arena(FLAT);
    const feet = P.y + P.h; let top = feet;
    run(80, (i) => { held.jump = true; edges.jump = i === 0; top = Math.min(top, P.y + P.h); });
    held.jump = false; run(40);
    const up = feet - top;
    // across: walk a few steps (no run-up yet), then jump
    arena(FLAT);
    run(8, () => { held.right = true; });
    const x0 = P.x;
    let landed = null;
    run(80, (i) => { held.right = true; held.jump = true; edges.jump = i === 0; if (i > 4 && P.onGround && landed === null) landed = P.x; });
    return { up, across: landed - x0 };
  }, FLAT);
  expect(r.up).toBeGreaterThanOrEqual(3 * TS + 8); // enough to land on a block 3 tiles higher
  expect(r.up).toBeLessThan(4.5 * TS);
  expect(r.across).toBeGreaterThanOrEqual(4 * TS);
});

test("keep walking and Timmy speeds up to running by himself", async ({ page }) => {
  await enter(page, 0);
  const r = await page.evaluate((FLAT) => {
    arena(FLAT);
    run(10, () => { held.right = true; });
    const early = Math.abs(P.vx);
    run(90, () => { held.right = true; });
    return { early, late: Math.abs(P.vx), walk: PHYS.walk, top: PHYS.run };
  }, FLAT);
  expect(r.early).toBeLessThanOrEqual(r.walk + 0.01);
  expect(r.late).toBeGreaterThan(r.walk + 1);
  expect(r.late).toBeLessThanOrEqual(r.top + 0.01);
});

test("the belly slide knocks a beetle over without hurting Timmy", async ({ page }) => {
  await enter(page, 0);
  const r = await page.evaluate((FLAT) => {
    const map = FLAT.slice(); map[6] = "#   @      w                                       #";
    arena(map);
    run(12, () => { held.right = true; });
    edges.down = true; held.down = true; step(); held.down = false;
    const sliding = P.slide > 0;
    run(60, () => { held.right = true; });
    return { sliding, dead: R.enemies[0].dead > 0, hearts: P.hearts };
  }, FLAT);
  expect(r.sliding).toBe(true);
  expect(r.dead).toBe(true);
  expect(r.hearts).toBe(3);
});

test("↓ standing still on a plank drops Timmy through it", async ({ page }) => {
  await enter(page, 0);
  const r = await page.evaluate(() => {
    arena([
      "#          #",
      "#    @     #",
      "#  ======  #",
      "#          #",
      "#          #",
      "############"
    ]);
    run(10);
    const on = P.y + P.h;
    edges.down = true; held.down = true; step(); held.down = false;
    run(60);
    return { on, after: P.y + P.h, ground: P.onGround };
  });
  expect(r.on).toBe(2 * TS); // feet on the plank (row 2)
  expect(r.after).toBe(5 * TS);
  expect(r.ground).toBe(true);
});

test("climb a ladder up with ↑", async ({ page }) => {
  await enter(page, 0);
  const r = await page.evaluate(() => {
    arena([
      "#          #",
      "#          #",
      "#          #",
      "#   =|==   #",
      "#    |     #",
      "#    |     #",
      "#    |     #",
      "#    @     #",
      "############"
    ]);
    const y0 = P.y;
    run(240, () => { held.up = true; });
    held.up = false; run(10);
    return { feet: P.y + P.h, ground: P.onGround, climb: P.climb };
  });
  expect(r.feet).toBe(3 * TS); // on top of the ladder, on the plank at row 3
  expect(r.climb).toBe(false);
  expect(r.ground).toBe(true);
});

test("Escape pauses and goes back to the game; Tab opens the tool wheel", async ({ page }) => {
  await enter(page, 0);
  await page.keyboard.press("Escape");
  await expect(page.locator("#card")).toBeVisible();
  expect(await page.evaluate(() => mode)).toBe("pause");
  await page.keyboard.press("Escape");
  await expect.poll(() => page.evaluate(() => mode)).toBe("play");
  await page.evaluate(() => { owned.add("umbrella"); });
  await page.keyboard.press("Tab");
  await expect(page.locator("#wheel")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect.poll(() => page.evaluate(() => mode)).toBe("play");
});
