// Timmy on a television: the Samsung TV app (Tizen) and the Android app on Google TV, both with ?tv=1 or window.tizen.
// A controller plays as anywhere else; the remote is enough to play: OK jumps, Back pauses, the tool wheel from the pause card.
const { test, expect } = require("@playwright/test");
const fs = require("fs");
const path = require("path");
const { seed, noErrors } = require("./helpers");

test.afterEach(async ({ page }) => { if (page.errors) noErrors(page); }); // the build test has no page

async function tv(page, lang = "en", opts = {}) {
  await seed(page, { lang, ...opts });
  await page.goto(`/?tv=1&lang=${lang}`);
  await expect.poll(() => page.evaluate(() => typeof mode !== "undefined" && mode)).toBe("title");
}

// Samsung's Back key (10009) has no key name a keyboard can press: send it as the TV does. Some remotes send their
// arrows and OK without a code too: remoteDown()/remoteUp() send a key like that, with its key name but no code.
async function remoteSend(page, type, keyCode, key = "", extra = {}) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchKeyEvent", { type, windowsVirtualKeyCode: keyCode, nativeVirtualKeyCode: keyCode, key, ...extra });
  await cdp.detach();
}
const remoteDown = (page, keyCode, key) => remoteSend(page, "rawKeyDown", keyCode, key);
const remoteUp = (page, keyCode, key) => remoteSend(page, "keyUp", keyCode, key);
async function tvKey(page, keyCode, key = "") {
  await remoteDown(page, keyCode, key);
  if (keyCode === 13) { // OK also types a return, which is what clicks a focused button
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Input.dispatchKeyEvent", { type: "char", windowsVirtualKeyCode: 13, key, text: "\r", unmodifiedText: "\r" });
    await cdp.detach();
  }
  await remoteUp(page, keyCode, key);
}
const done = (levels) => Object.fromEntries(levels.map((i) => [i, { gems: 1, total: 1, secrets: 0, secretsTotal: 0 }]));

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

test("a remote whose OK and arrows have no code plays a level from the map, skips the intro and moves a slider", async ({ page }) => {
  await tv(page, "en", { save: { unlocked: 7, best: done([0, 1, 2, 3, 4, 5, 6]), tools: [], tool: "hands", at: 13 } });
  await page.evaluate(() => openMap(13));
  await tvKey(page, 38, "ArrowUp");
  await expect.poll(() => page.evaluate(() => MAPP.node), { timeout: 15000 }).toBe(12);
  await tvKey(page, 13, "Enter");
  expect(await page.evaluate(() => [mode, G.li])).toEqual(["play", 9]);
  // the intro
  await page.evaluate(() => { setScreen("title"); openIntro(); });
  expect(await page.evaluate(() => mode)).toBe("intro");
  await tvKey(page, 13, "Enter");
  expect(await page.evaluate(() => mode)).not.toBe("intro");
  // a focused volume slider: ◀ ▶ move it (the browser does that), and OK on a focused button still clicks it
  await page.evaluate(() => { setScreen("title"); openSettings("title"); });
  const slider = page.locator("#settings input[type=range]:not(:disabled)").first();
  await slider.focus();
  const before = +(await slider.inputValue());
  await tvKey(page, before >= 100 ? 37 : 39, before >= 100 ? "ArrowLeft" : "ArrowRight");
  expect(+(await slider.inputValue())).not.toBe(before);
  await page.locator("#settings button", { hasText: "Back" }).last().focus();
  await tvKey(page, 13, "Enter");
  expect(await page.evaluate(() => mode)).toBe("title");
});

test("the remote's OK stays held through the pause card, and a controller does not swallow another key's release", async ({ page }) => {
  await tv(page);
  await page.evaluate(() => { owned.add("umbrella"); arena(["#            #", "#    @       #", "##############"]); setScreen("play"); });
  await remoteDown(page, 13, "Enter");
  expect(await page.evaluate(() => held.jump)).toBe(true);
  await tvKey(page, 10009); // pause
  expect(await page.evaluate(() => [mode, held.jump])).toEqual(["pause", false]);
  await tvKey(page, 10009); // and back
  expect(await page.evaluate(() => [mode, held.jump])).toEqual(["play", true]);
  await remoteUp(page, 13, "Enter");
  expect(await page.evaluate(() => held.jump)).toBe(false);
  // → down, then a controller button, then → up: Timmy stops walking
  await page.keyboard.down("ArrowRight");
  expect(await page.evaluate(() => held.right)).toBe(true);
  await page.evaluate(() => {
    const buttons = Array.from({ length: 17 }, (_, i) => ({ pressed: i === 2, value: i === 2 ? 1 : 0 }));
    navigator.getGamepads = () => [{ mapping: "standard", axes: [0, 0, 0, 0], buttons }];
  });
  await page.keyboard.up("ArrowRight");
  expect(await page.evaluate(() => held.right)).toBe(false);
  // a remote key that comes while the controller button is down (a TV sending B as Back) is ignored, release and all
  await page.keyboard.down("ArrowLeft");
  expect(await page.evaluate(() => held.left)).toBe(false);
  await page.evaluate(() => { navigator.getGamepads = () => []; });
  await page.keyboard.up("ArrowLeft");
  expect(await page.evaluate(() => [held.left, keysDown.size])).toEqual([false, 0]);
});

test("remote, keyboard and controller share a held action: each release keeps what another still holds", async ({ page }) => {
  await tv(page);
  await page.evaluate(() => { owned.add("umbrella"); arena(["#            #", "#    @       #", "##############"]); setScreen("play"); });
  const pad = (i) => page.evaluate((i) => {
    const buttons = Array.from({ length: 17 }, (_, n) => ({ pressed: n === i, value: n === i ? 1 : 0 }));
    navigator.getGamepads = () => [{ mapping: "standard", axes: [0, 0, 0, 0], buttons }];
  }, i);
  // a code-less → held while playing and let go on the pause card: back in the game Timmy does not walk on
  await remoteDown(page, 39, "ArrowRight");
  expect(await page.evaluate(() => held.right)).toBe(true);
  await tvKey(page, 10009);
  await remoteUp(page, 39, "ArrowRight");
  await tvKey(page, 10009);
  expect(await page.evaluate(() => [mode, held.right, keysDown.size])).toEqual(["play", false, 0]);
  // → held, a controller button, → repeats, the button and → let go: no stuck walk
  await remoteDown(page, 39, "ArrowRight");
  await pad(2);
  await remoteDown(page, 39, "ArrowRight", { autoRepeat: true });
  await page.evaluate(() => { navigator.getGamepads = () => []; });
  await remoteUp(page, 39, "ArrowRight");
  await expect.poll(() => page.evaluate(() => [held.right, keysDown.size])).toEqual([false, 0]);
  // OK holds jump: Space or the controller's A pressed and let go meanwhile keep it held
  await remoteDown(page, 13, "Enter");
  await page.keyboard.down("Space"); await page.keyboard.up("Space");
  expect(await page.evaluate(() => held.jump)).toBe(true);
  await pad(0);
  await expect.poll(() => page.evaluate(() => padPrev.jump)).toBe(true);
  await pad(-1); // A let go, the controller still connected
  await expect.poll(() => page.evaluate(() => padPrev.jump)).toBe(false);
  expect(await page.evaluate(() => held.jump)).toBe(true);
  await remoteUp(page, 13, "Enter");
  expect(await page.evaluate(() => held.jump)).toBe(false);
});

test("the D-pad reaches the save code field, and ▲ ▼ leave it again", async ({ page }) => {
  await tv(page);
  await page.click("#saveBtn");
  await expect(page.locator("#save")).toBeVisible();
  for (let i = 0; i < 12 && !(await page.evaluate(() => document.activeElement?.id === "saveCodeIn")); i++) await page.keyboard.press("ArrowDown");
  expect(await page.evaluate(() => document.activeElement?.id)).toBe("saveCodeIn");
  await page.keyboard.press("ArrowDown");
  expect(await page.evaluate(() => document.activeElement?.id)).not.toBe("saveCodeIn");
});

test.describe("mixed update", () => {
  test.use({ serviceWorkers: "block" });
  test("the game still starts with a settings.js from before the TV (a mixed update)", async ({ page }) => {
    await page.route("**/js/settings.js", async (route) => {
      const res = await route.fetch();
      const current = await res.text();
      expect(current).toContain("const TIZEN =");
      expect(current).toContain("const TV =");
      expect(current).toContain("const IN_APP = TIZEN || ");
      const old = current.replace(/^const TIZEN =.*\n/m, "")
        .replace(/^const TV =.*\n/m, "")
        .replace("const IN_APP = TIZEN || ", "const IN_APP = ");
      await route.fulfill({ response: res, body: old });
    });
    await seed(page);
    await page.goto("/?tv=1");
    await expect.poll(() => page.evaluate(() => typeof mode !== "undefined" && mode)).toBe("title");
    expect(await page.evaluate(() => [typeof TIZEN, typeof TV])).toEqual(["undefined", "undefined"]);
    await page.click("#playBtn");
    await expect.poll(() => page.evaluate(() => mode)).toMatch(/^(map|intro)$/);
    await page.evaluate(() => openHelp("title"));
    await expect(page.locator("#help")).toBeVisible();
  });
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
  expect(config).toContain('required_version="8.0"'); // 2024 TVs and newer: Chromium 108
  expect(config).toContain("http://tizen.org/privilege/tv.inputdevice");
  expect(fs.existsSync(path.join(out, "index.html"))).toBe(true);
  expect(fs.existsSync(path.join(out, "icon.png"))).toBe(true);
  expect(fs.existsSync(path.join(out, "sw.js"))).toBe(false);
  expect(fs.statSync(zip).size).toBeGreaterThan(10000);
  fs.rmSync(tmp, { recursive: true, force: true });
});
