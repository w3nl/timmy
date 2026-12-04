// On a phone: the touch buttons, the layout at phone size, and the world map with taps.
const { test, expect } = require("@playwright/test");
const { seed, noErrors } = require("./helpers");

test.beforeEach(async ({ page }) => { await seed(page); });

// press a touch button with a real pointer (so setPointerCapture has an active pointer), and keep it down
async function hold(page, sel) {
  const b = await page.locator(sel).boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
}
test.afterEach(async ({ page }) => { noErrors(page); });

test("a tap shows the touch buttons, and ▶ walks Timmy right", async ({ page }) => {
  await page.evaluate(() => play(0));
  await page.touchscreen.tap(200, 200);
  await expect(page.locator("#touch")).toBeVisible();
  const x0 = await page.evaluate(() => P.x);
  await hold(page, '#touch [data-k="right"]');
  await page.waitForTimeout(400);
  await page.mouse.up();
  expect(await page.evaluate(() => P.x)).toBeGreaterThan(x0 + 20);
});

test("the jump button makes Timmy jump", async ({ page }) => {
  await page.evaluate(() => play(0));
  await page.touchscreen.tap(200, 200);
  await hold(page, '#touch [data-k="jump"]');
  await expect.poll(() => page.evaluate(() => !P.onGround)).toBe(true);
  await page.mouse.up();
});

test("nothing sticks out sideways: title, settings, controls and the map fit the phone", async ({ page }) => {
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  expect(await fits()).toBe(true);
  for (const btn of ["#settingsBtn", "#helpBtn", "#saveBtn", "#titleInstall"]) {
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
  await hold(page, '#touch [data-k="right"]');
  await expect.poll(() => page.evaluate(() => MAPP.leg >= 0 || MAPP.node === 1)).toBe(true);
  await page.mouse.up();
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
