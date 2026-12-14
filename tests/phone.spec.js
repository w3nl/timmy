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

for (const [width, height] of [[320, 568], [390, 844]]) {
  test(`picking up the umbrella leaves every control usable at ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await expect(page.locator("#portraitTip")).toBeVisible();
    await page.evaluate(() => {
      play(0);
      arena(["#             #", "#             #", "#  @ u        #", "###############"]);
    });
    await page.touchscreen.tap(160, 200);
    const jump = page.locator('#touch [data-k="jump"]');
    const act = page.locator('#touch [data-k="act"]');
    await expect(act).toBeHidden();
    const jumpBefore = await jump.boundingBox();
    await hold(page, '#touch [data-k="right"]');
    await expect(act).toHaveText("☂️");
    await page.mouse.up();

    for (const button of await page.locator("#touch button, #hudTool, #pauseBtn").all()) {
      const { x, y, width: w, height: h } = await button.boundingBox();
      const label = await button.getAttribute("aria-label");
      expect(x, label).toBeGreaterThanOrEqual(0);
      expect(y, label).toBeGreaterThanOrEqual(0);
      expect(x + w, label).toBeLessThanOrEqual(width);
      expect(y + h, label).toBeLessThanOrEqual(height);
      expect(await button.evaluate((b) => {
        const r = b.getBoundingClientRect();
        return b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
      }), label).toBe(true);
    }
    expect(await jump.boundingBox()).toEqual(jumpBefore);
    await expect.poll(() => page.evaluate(() => P.onGround)).toBe(true);
    await jump.tap();
    await expect.poll(() => page.evaluate(() => !P.onGround)).toBe(true);
  });
}

test("nothing sticks out sideways: title, settings, controls and the map fit the phone", async ({ page }) => {
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  expect(await fits()).toBe(true);
  for (const btn of ["#settingsBtn", "#helpBtn", "#saveBtn", "#journalBtn", "#titleInstall"]) {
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
  await expect(page.locator("#portraitTip")).toBeHidden();
  const score = await page.locator("#scoreBtn").boundingBox(), app = await page.locator("#titleInstall").boundingBox();
  if (app) expect(Math.abs(score.y - app.y)).toBeLessThan(4); // 📊 Score and 📲 Play as an app share a row
  await expect(page.locator("#titleVer")).toBeInViewport(); // the version shows on the title screen, where the settings leave it out
  await page.evaluate(() => play(2));
  await page.touchscreen.tap(300, 200);
  await page.click("#pauseBtn");
  await expect(page.locator("#cardTitle")).toHaveText("Paused");
  const card = await page.locator("#card .panel").boundingBox();
  expect(card.height).toBeLessThanOrEqual(360);
});

test("touch controls choose a branch and jump starts its level", async ({ page }) => {
  await page.setViewportSize({ width: 740, height: 360 });
  await page.evaluate(() => { for (let i = 0; i < 7; i++) save.best[i] = { gems: 0 }; openMap(13); });
  await page.touchscreen.tap(200, 150);
  const down = await page.locator('#touch [data-k="down"]').boundingBox();
  await page.touchscreen.tap(down.x + down.width / 2, down.y + down.height / 2);
  await expect.poll(() => page.evaluate(() => MAPP.node), { timeout: 15000 }).toBe(10);
  const jump = await page.locator('#touch [data-k="jump"]').boundingBox();
  await page.touchscreen.tap(jump.x + jump.width / 2, jump.y + jump.height / 2);
  await expect.poll(() => page.evaluate(() => mode)).toBe("play");
  expect(await page.evaluate(() => G.li)).toBe(7);
});

test("the journal keeps its back button visible with all pages on a sideways phone", async ({ page }) => {
  await page.setViewportSize({ width: 740, height: 360 });
  await seed(page, { save: { unlocked: 1, best: {}, tools: [], tool: "hands", journal: ["forest", "mine", "bay"] } });
  await page.click("#journalBtn");
  const back = await page.locator("#journalBack").boundingBox();
  expect(back.y).toBeGreaterThanOrEqual(0);
  expect(back.y + back.height).toBeLessThanOrEqual(360);
  await page.click("#journalBack");
  await expect(page.locator("#title")).toBeVisible();
});

test("on a tablet the touch buttons are bigger; on a phone they stay 64 px", async ({ page }) => {
  await page.evaluate(() => play(0));
  await page.touchscreen.tap(200, 200);
  const size = () => page.locator('#touch [data-k="left"]').evaluate((b) => b.getBoundingClientRect().width);
  expect(await size()).toBe(64);
  await page.setViewportSize({ width: 1280, height: 800 }); // a tablet on its side
  expect(await size()).toBeGreaterThanOrEqual(90);
  const jump = await page.locator('#touch [data-k="jump"]').evaluate((b) => b.getBoundingClientRect().width);
  expect(jump).toBeGreaterThan(await size());
});

test("a tap just beside ◀ or in the gap next to ▶ still counts", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.evaluate(() => play(0));
  await page.touchscreen.tap(200, 200);
  const r = await page.locator('#touch [data-k="right"]').boundingBox();
  const l = await page.locator('#touch [data-k="left"]').boundingBox();
  // in the gap between the two, nearer ▶
  const gapX = (l.x + l.width + r.x) / 2 + 2;
  expect(await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.dataset.k, [gapX, r.y + r.height / 2])).toBe("right");
  // just above ▶, outside its circle
  expect(await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.dataset.k, [r.x + r.width / 2, r.y - 8])).toBe("right");
});

test("rolling the thumb from ◀ to ▶ without lifting it turns Timmy round", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.evaluate(() => play(0));
  await page.touchscreen.tap(200, 200);
  const l = await page.locator('#touch [data-k="left"]').boundingBox();
  const r = await page.locator('#touch [data-k="right"]').boundingBox();
  await page.mouse.move(l.x + l.width / 2, l.y + l.height / 2);
  await page.mouse.down();
  await expect.poll(() => page.evaluate(() => held.left)).toBe(true);
  await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2, { steps: 5 });
  await expect.poll(() => page.evaluate(() => [held.left, held.right])).toEqual([false, true]);
  await expect(page.locator('#touch [data-k="right"]')).toHaveClass(/on/);
  await expect(page.locator('#touch [data-k="left"]')).not.toHaveClass(/on/);
  const x0 = await page.evaluate(() => P.x);
  await expect.poll(() => page.evaluate(() => P.x)).toBeGreaterThan(x0 + 10);
  await page.mouse.up();
  expect(await page.evaluate(() => [held.left, held.right])).toEqual([false, false]);
  await expect(page.locator("#touch button.on")).toHaveCount(0);
});

test("two fingers: lifting a rolled finger keeps the direction another finger still holds", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.evaluate(() => play(0));
  await page.touchscreen.tap(200, 200);
  const l = await page.locator('#touch [data-k="left"]').boundingBox();
  const r = await page.locator('#touch [data-k="right"]').boundingBox();
  const L = { x: l.x + l.width / 2, y: l.y + l.height / 2 }, Rt = { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, points) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points });
  const held = () => page.evaluate(() => [held.left, held.right]);
  await touch("touchStart", [{ id: 1, ...Rt }]);                       // finger 1 holds ▶
  await expect.poll(held).toEqual([false, true]);
  await touch("touchStart", [{ id: 1, ...Rt }, { id: 2, ...L }]);      // finger 2 presses ◀
  await expect.poll(held).toEqual([true, true]);
  await touch("touchMove", [{ id: 1, ...Rt }, { id: 2, x: Rt.x - 4, y: Rt.y }]); // and rolls onto ▶
  await expect.poll(held).toEqual([false, true]);
  await touch("touchEnd", [{ id: 2, x: Rt.x - 4, y: Rt.y }]);         // finger 2 lifts (CDP: the points that end)
  await expect.poll(held).toEqual([false, true]);                      // finger 1 still holds ▶
  await expect(page.locator('#touch [data-k="right"]')).toHaveClass(/on/);
  await touch("touchEnd", []);
  await expect.poll(held).toEqual([false, false]);
  await expect(page.locator("#touch button.on")).toHaveCount(0);
});

test("two fingers on the same button: rolling one away keeps the other's direction", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.evaluate(() => play(0));
  await page.touchscreen.tap(200, 200);
  const l = await page.locator('#touch [data-k="left"]').boundingBox();
  const r = await page.locator('#touch [data-k="right"]').boundingBox();
  const L = { x: l.x + l.width / 2, y: l.y + l.height / 2 }, Rt = { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, points) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points });
  const held = () => page.evaluate(() => [held.left, held.right]);
  await touch("touchStart", [{ id: 1, ...L }]);                                  // finger 1 holds ◀
  await touch("touchStart", [{ id: 1, ...L }, { id: 2, x: L.x + 4, y: L.y }]);   // finger 2 also on ◀
  await touch("touchMove", [{ id: 1, ...L }, { id: 2, ...Rt }]);                 // finger 2 rolls onto ▶
  await expect.poll(held).toEqual([true, true]);
  await touch("touchEnd", [{ id: 2, ...Rt }]);                                   // finger 2 lifts (CDP: the points that end)
  await expect.poll(held).toEqual([true, false]);                                // finger 1 still holds ◀
  await expect(page.locator('#touch [data-k="left"]')).toHaveClass(/on/);
  await touch("touchEnd", []);
  await expect.poll(held).toEqual([false, false]);
  await expect(page.locator("#touch button.on")).toHaveCount(0);
});
