// On a phone: the touch buttons, the layout at phone size, and the world map with taps.
const { test, expect } = require("@playwright/test");
const { seed, noErrors } = require("./helpers");

test.beforeEach(async ({ page }) => { await seed(page); });
test.afterEach(async ({ page }) => { noErrors(page); });

test("a tap shows the touch buttons, and ▶ walks Timmy right", async ({ page }) => {
  await page.evaluate(() => play(0));
  await page.touchscreen.tap(200, 200);
  await expect(page.locator("#touch")).toBeVisible();
  const x0 = await page.evaluate(() => P.x);
  const right = page.locator('#touch [data-k="right"]');
  const box = await right.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(400);
  await page.mouse.up();
  expect(await page.evaluate(() => P.x)).toBeGreaterThan(x0 + 20);
});

test("the jump button makes Timmy jump", async ({ page }) => {
  await page.evaluate(() => play(0));
  await page.touchscreen.tap(200, 200);
  await page.locator('#touch [data-k="jump"]').dispatchEvent("pointerdown");
  await expect.poll(() => page.evaluate(() => !P.onGround)).toBe(true);
  await page.locator('#touch [data-k="jump"]').dispatchEvent("pointerup");
});

test("nothing sticks out sideways: title, settings, controls and the map fit the phone", async ({ page }) => {
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  expect(await fits()).toBe(true);
  for (const btn of ["#settingsBtn", "#helpBtn", "#saveBtn"]) {
    await page.click(btn);
    expect(await fits(), btn).toBe(true);
    await page.keyboard.press("Escape");
    await expect(page.locator("#title")).toBeVisible();
  }
  await page.click("#playBtn");
  await expect(page.locator("#map")).toBeVisible();
  const panel = await page.locator("#map").boundingBox();
  expect(panel.x).toBeGreaterThanOrEqual(0);
  expect(await fits()).toBe(true);
  // on a phone the map's arrows make room for the touch buttons: ▶ walks on
  await page.touchscreen.tap(200, 120);
  await expect(page.locator("#touch")).toBeVisible();
  const right = page.locator('#touch [data-k="right"]');
  await right.dispatchEvent("pointerdown");
  await expect.poll(() => page.evaluate(() => MAPP.leg >= 0 || MAPP.node === 1)).toBe(true);
  await right.dispatchEvent("pointerup");
  await expect.poll(() => page.evaluate(() => MAPP.node), { timeout: 15_000 }).toBe(1);
  await page.click("#mapPlay");
  expect(await page.evaluate(() => mode)).toBe("play");
});

test("the phone sideways (740×360) plays and pauses", async ({ page }) => {
  await page.setViewportSize({ width: 740, height: 360 });
  await page.evaluate(() => play(2));
  await page.touchscreen.tap(300, 200);
  await page.click("#pauseBtn");
  await expect(page.locator("#cardTitle")).toHaveText("Paused");
  const card = await page.locator("#card .panel").boundingBox();
  expect(card.height).toBeLessThanOrEqual(360);
});
