// Saving: progress in localStorage, and save codes (TM1.) to take it to another device.
const { test, expect } = require("@playwright/test");
const { seed, noErrors } = require("./helpers");

test.afterEach(async ({ page }) => { noErrors(page); });

test("finishing a level saves the best score and the tools found", async ({ page }) => {
  await seed(page);
  await page.evaluate(() => {
    play(0);
    arena(["#         #", "# @  u    #", "###########"]); // walk over the umbrella to pick it up
    run(60, () => { held.right = true; });
    G.gems = 7; finishLevel();
  });
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("timmy")));
  expect(stored.best[0].gems).toBe(7);
  expect(stored.tools).toContain("umbrella");
  await page.reload();
  expect(await page.evaluate(() => [save.best[0].gems, owned.has("umbrella")])).toEqual([7, true]);
});

test("a better score is kept, a worse one does not replace it", async ({ page }) => {
  await seed(page, { save: { unlocked: 2, best: { 0: { gems: 20, secrets: 2 } }, tools: [], tool: "hands" } });
  await page.evaluate(() => { play(0); G.gems = 10; G.secrets = 3; finishLevel(); });
  expect(await page.evaluate(() => [save.best[0].gems, save.best[0].secrets])).toEqual([20, 3]);
});

test("a save code goes out and comes back in", async ({ page }) => {
  await seed(page, { save: { unlocked: 3, best: { 0: { gems: 12, secrets: 1 }, 1: { gems: 4 } }, tools: ["umbrella", "hook"], tool: "hook", at: 2 } });
  await page.click("#saveBtn");
  await expect(page.locator("#save")).toBeVisible();
  const code = await page.locator("#saveCodeOut").inputValue();
  expect(code).toMatch(/^TM1\./);
  // a fresh device: no progress, then import the code
  await seed(page);
  await page.click("#saveBtn");
  await page.fill("#saveCodeIn", code);
  await Promise.all([page.waitForEvent("load"), page.click("#saveImport")]); // listen before the reload can happen
  await expect.poll(() => page.evaluate(() => typeof mode !== "undefined" && mode)).toBe("title");
  const s = await page.evaluate(() => save);
  expect(s.best[0].gems).toBe(12);
  expect(s.best[1].gems).toBe(4);
  expect(s.tools).toEqual(["umbrella", "hook"]);
  expect(s.at).toBe(2);
});

test("a wrong save code is refused and changes nothing", async ({ page }) => {
  await seed(page, { save: { unlocked: 2, best: { 0: { gems: 3 } }, tools: [], tool: "hands" } });
  await page.click("#saveBtn");
  for (const bad of ["hello", "TM1.!!!", "TM1." + Buffer.from(JSON.stringify({ kind: "progress", progress: { unlocked: 99 } })).toString("base64")]) {
    await page.fill("#saveCodeIn", bad);
    await page.click("#saveImport");
    await expect(page.locator("#saveFeedback")).toHaveText("That is not a valid Timmy save code.");
  }
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("timmy")).best[0].gems)).toBe(3);
});

test("the game still works when storage is broken", async ({ page }) => {
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(e.message));
  await page.addInitScript(() => {
    const no = () => { throw new Error("no storage"); };
    Object.defineProperty(window, "localStorage", { get: no });
  });
  await page.goto("/?lang=en");
  await expect.poll(() => page.evaluate(() => typeof mode !== "undefined" && mode)).toBe("title");
  await page.click("#playBtn");
  await expect(page.locator("#map")).toBeVisible();
});
