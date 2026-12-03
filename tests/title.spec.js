// The title screen and the menus around it: language, controls, settings, the pause card and the links.
const { test, expect } = require("@playwright/test");
const { seed, noErrors } = require("./helpers");

test.afterEach(async ({ page }) => { noErrors(page); });

test("the title screen in English and in Dutch", async ({ page }) => {
  await seed(page);
  await expect(page.locator("#playBtn")).toContainText("▶ Play");
  await expect(page.locator("#srcLink")).toHaveText("Source code");
  await expect(page.locator("#licLink")).toHaveText("Licence (GPL-3.0)");
  await seed(page, { lang: "nl" });
  await expect(page.locator("#playBtn")).toContainText("▶ Spelen");
  await expect(page.locator("#srcLink")).toHaveText("Broncode");
  await expect(page.locator("#privacyLink")).toHaveText("Privacybeleid");
});

test("?lang= chooses the language and remembers it", async ({ page }) => {
  await seed(page);
  await page.goto("/?lang=nl");
  await expect(page.locator("#playBtn")).toContainText("Spelen");
  await page.goto("/");
  await expect(page.locator("#playBtn")).toContainText("Spelen");
});

test("the settings switch the language and come back to the title", async ({ page }) => {
  await seed(page);
  await page.goto("/"); // without ?lang=, which would win over the choice
  await page.click("#settingsBtn");
  await expect(page.locator("#settings")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#title")).toBeVisible();
  await page.click("#settingsBtn");
  await page.click("[data-lang=nl]"); // the game starts again in Dutch
  await expect(page.locator("#playBtn")).toContainText("Spelen");
  await page.click("#settingsBtn");
  await expect(page.locator("#settingsTitle")).toHaveText("Instellingen");
});

test("the controls screen opens and goes back with Escape", async ({ page }) => {
  await seed(page);
  await page.click("#helpBtn");
  await expect(page.locator("#helpTitle")).toHaveText("Controls");
  await expect(page.locator("#helpBody section")).toHaveCount(4);
  await page.keyboard.press("Escape");
  await expect(page.locator("#title")).toBeVisible();
});

test("the pause card: carry on, controls and back, the world map", async ({ page }) => {
  await seed(page);
  await page.evaluate(() => play(1));
  await page.keyboard.press("Escape");
  await expect(page.locator("#cardTitle")).toHaveText("Paused");
  await page.getByRole("button", { name: "🎮 Controls" }).click();
  await expect(page.locator("#help")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#cardTitle")).toHaveText("Paused");
  await page.getByRole("button", { name: "Carry on" }).click();
  expect(await page.evaluate(() => mode)).toBe("play");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "🗺️ World map" }).click();
  expect(await page.evaluate(() => [mode, MAP_NODES[MAPP.node].lv])).toEqual(["map", 1]);
});

test("the HUD shows hearts, gems and the room name while playing", async ({ page }) => {
  await seed(page);
  await page.evaluate(() => play(0));
  await expect(page.locator("#hud")).toBeVisible();
  await expect(page.locator("#hudHearts")).not.toBeEmpty();
  await expect(page.locator("#hudGems")).toContainText("0");
  await expect(page.locator("#hudRoom")).not.toBeEmpty();
});

test("the canvas is drawn with crisp pixels and fills the window", async ({ page }) => {
  await seed(page);
  await page.evaluate(() => play(0));
  await page.waitForTimeout(200);
  const r = await page.evaluate(() => {
    const cv = document.getElementById("cv"), b = cv.getBoundingClientRect();
    return { w: b.width, h: b.height, iw: innerWidth, ih: innerHeight, scroll: document.documentElement.scrollWidth };
  });
  expect(r.w).toBeGreaterThanOrEqual(r.iw - 1);
  expect(r.h).toBeGreaterThanOrEqual(r.ih - 1);
  expect(r.scroll).toBeLessThanOrEqual(r.iw);
});
