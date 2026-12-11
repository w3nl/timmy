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
  await seed(page, { save: { unlocked: 3, best: { 0: { gems: 12, secrets: 1 }, 1: { gems: 4 } }, tools: ["umbrella", "hook"], tool: "hook", journal: ["forest", "bay"], at: 2 } });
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
  expect(s.journal).toEqual(["forest", "bay"]);
  expect(s.at).toBe(2);
});

test("journal pages can be reread in both languages and the pause menu returns to the game", async ({ page }) => {
  await seed(page, { save: { unlocked: 1, best: {}, tools: [], tool: "hands", journal: ["forest"] } });
  await page.click("#journalBtn");
  await expect(page.locator("#journalInfo")).toContainText("1 of 3");
  await expect(page.locator("#journalPages")).toContainText("old oak");
  await expect(page.locator("#journalPages")).not.toContainText("mine crystal");
  await page.keyboard.press("Escape");
  await expect(page.locator("#title")).toBeVisible();
  await page.evaluate(() => { play(0); pause(); });
  await page.getByRole("button", { name: "📜 Journal" }).click();
  await page.keyboard.press("Escape");
  await expect(page.locator("#cardTitle")).toHaveText("Paused");

  await seed(page, { lang: "nl", save: { unlocked: 1, best: {}, tools: [], tool: "hands", journal: ["forest"] } });
  await page.click("#journalBtn");
  await expect(page.locator("#journalInfo")).toContainText("1 van de 3");
  await expect(page.locator("#journalPages")).toContainText("oude eik");
});

test("journal pickups wait for a main script that can save them", async ({ page }) => {
  const oldMain = /\/js\/main\.js$/;
  await page.route(oldMain, async (route) => {
    const res = await route.fetch();
    const body = (await res.text()).replace(/onJournalFound = \(id\) => \{[\s\S]*?\n\};/, "");
    await route.fulfill({ response: res, body });
  });
  await seed(page);
  const before = await page.evaluate(() => {
    play(0); enterRoom("bos", 81, 19);
    for (const secret of R.secrets) secret.found = true;
    step();
    return { pages: R.journal.length, journal: save.journal };
  });
  expect(before).toEqual({ pages: 0, journal: [] });
  await page.unroute(oldMain);
  await page.reload();
  const after = await page.evaluate(() => {
    play(0); enterRoom("bos", 81, 19);
    for (const secret of R.secrets) secret.found = true;
    step();
    return { taken: R.journal[0].taken, saved: JSON.parse(localStorage.getItem("timmy")).journal };
  });
  expect(after).toEqual({ taken: true, saved: ["forest"] });
});

test("old save codes remain valid and unknown journal pages are rejected", async ({ page }) => {
  await seed(page);
  const result = await page.evaluate(() => {
    const old = decodeSave(encodeSave({ kind: "progress", progress: { unlocked: 1, best: {}, tools: [], tool: "hands" } }));
    const bad = decodeSave(encodeSave({ kind: "progress", progress: { unlocked: 1, journal: ["unknown"] } }));
    return { old: old.progress.journal, bad };
  });
  expect(result).toEqual({ old: [], bad: null });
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

test("with storage unavailable, less shaking and flashing still follows the system's reduce motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await seed(page);
  await page.addInitScript(() => { Storage.prototype.getItem = () => { throw new Error("blocked"); }; });
  await page.reload();
  await expect.poll(() => page.evaluate(() => typeof calmFx !== "undefined" && calmFx)).toBe(true);
});
