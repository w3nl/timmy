// Timmy on a television: the Samsung TV app (Tizen) and the Android app on Google TV, both with ?tv=1 or window.tizen.
// A controller plays as anywhere else; the remote is enough to play: OK jumps, Back pauses, the tool wheel from the pause card.
const { test, expect } = require("@playwright/test");
const fs = require("fs");
const path = require("path");
const { seed, noErrors } = require("./helpers");

test.afterEach(async ({ page }) => { if (page.errors) noErrors(page); }); // the build test has no page

async function tv(page, lang = "en") {
  await seed(page, { lang });
  await page.goto(`/?tv=1&lang=${lang}`);
  await expect.poll(() => page.evaluate(() => typeof mode !== "undefined" && mode)).toBe("title");
}

// Samsung's Back key (10009) has no key name a keyboard can press: send it as the TV does
async function tvKey(page, keyCode, key = "") {
  const cdp = await page.context().newCDPSession(page);
  for (const type of ["rawKeyDown", "keyUp"]) await cdp.send("Input.dispatchKeyEvent", { type, windowsVirtualKeyCode: keyCode, nativeVirtualKeyCode: keyCode, key });
}

test("on a TV the title recommends a controller and the controls list the remote, in English and Dutch", async ({ page }) => {
  await tv(page);
  await expect(page.locator("#tvTip")).toContainText("controller");
  await expect(page.locator("#tvTip")).toContainText("OK jumps");
  await page.evaluate(() => openHelp("title"));
  await expect(page.locator("#help")).toContainText("TV remote");
  await tv(page, "nl");
  await expect(page.locator("#tvTip")).toContainText("controller");
  await expect(page.locator("#tvTip")).toContainText("OK springt");
  // not on a computer, phone or tablet
  await seed(page);
  await expect(page.locator("#tvTip")).toHaveCount(0);
});

test("the remote: OK jumps while it is held, Back pauses and goes back, and the pause card opens the tool wheel", async ({ page }) => {
  await tv(page);
  await page.evaluate(() => { owned.add("umbrella"); arena(["#          #", "#    @     #", "############"]); setScreen("play"); });
  await page.keyboard.down("Enter");
  expect(await page.evaluate(() => held.jump)).toBe(true);
  await page.keyboard.up("Enter");
  expect(await page.evaluate(() => held.jump)).toBe(false);
  await tvKey(page, 10009);
  expect(await page.evaluate(() => mode)).toBe("pause");
  await page.locator("#card button", { hasText: "Tools" }).click();
  expect(await page.evaluate(() => mode)).toBe("wheel");
  await tvKey(page, 10009);
  expect(await page.evaluate(() => mode)).toBe("play");
});

test("the remote's OK fires the hook in the air when a ring is in reach", async ({ page }) => {
  await tv(page);
  const ok = await page.evaluate(() => {
    owned.add("hook"); tool = "hook";
    arena(["#            #", "#            #", "#        +   #", "#            #", "#            #", "#   @        #", "##############"]);
    setScreen("play");
    P.y -= 40; P.onGround = false; P.vy = -6; // in a jump
    window.realStep = step; step = () => {}; // the game's own loop must not land him before OK
    return !!hookTarget();
  });
  expect(ok).toBe(true);
  await page.keyboard.down("Enter");
  expect(await page.evaluate(() => ({ act: held.act, jump: held.jump }))).toEqual({ act: true, jump: false });
  await page.keyboard.up("Enter");
  expect(await page.evaluate(() => { step = realStep; return held.act; })).toBe(false);
});

test("a TV's D-pad on a controller without the standard mapping still walks (axis 9)", async ({ page }) => {
  await tv(page);
  const dirs = await page.evaluate(() => [-1, -3 / 7, 1 / 7, 5 / 7, 3.29].map((v) => {
    const h = padHat({ mapping: "", axes: [0, 0, 0, 0, 0, 0, 0, 0, 0, v] });
    return Object.keys(h).filter((k) => h[k]).join(",");
  }));
  expect(dirs).toEqual(["up", "right", "down", "left", ""]);
});

test("the Samsung TV app builds with a config.xml and without the service worker", async () => {
  const { build } = require("../tools/build-tizen.js");
  const tmp = fs.mkdtempSync(path.join(require("os").tmpdir(), "timmy-tizen-"));
  const { out, zip, version } = build(path.join(tmp, "tizen"), path.join(tmp, "timmy-tizen.zip"));
  const config = fs.readFileSync(path.join(out, "config.xml"), "utf8");
  const game = +fs.readFileSync(path.join(__dirname, "..", "js", "settings.js"), "utf8").match(/const GAME_VERSION = (\d+);/)[1];
  expect(version).toBe(`1.${game}.0`);
  expect(config).toContain(`version="1.${game}.0"`);
  expect(config).toContain('<tizen:profile name="tv-samsung"/>');
  expect(config).toContain("http://tizen.org/privilege/tv.inputdevice");
  expect(fs.existsSync(path.join(out, "index.html"))).toBe(true);
  expect(fs.existsSync(path.join(out, "icon.png"))).toBe(true);
  expect(fs.existsSync(path.join(out, "sw.js"))).toBe(false);
  expect(fs.statSync(zip).size).toBeGreaterThan(10000);
  fs.rmSync(tmp, { recursive: true, force: true });
});
