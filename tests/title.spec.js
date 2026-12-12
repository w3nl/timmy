// The title screen and the menus around it: language, controls, settings, the pause card and the links.
const { test, expect } = require("@playwright/test");
const { seed, noErrors } = require("./helpers");

test.afterEach(async ({ page }) => { noErrors(page); });

test("the title screen in English and in Dutch", async ({ page }) => {
  await seed(page);
  await expect(page.locator("#playBtn")).toContainText("▶ Play");
  await expect(page.locator("#srcLink")).toHaveText("Source code");
  await expect(page.locator("#licLink")).toHaveText("Licence (GPL-3.0)");
  const ver = await page.evaluate(() => `v${GAME_VERSION}`);
  await expect(page.locator("#titleVer")).toHaveText(ver); // the version beside the links, on every screen size
  await expect(page.locator("#titleVer")).toBeVisible();
  await seed(page, { lang: "nl" });
  await expect(page.locator("#playBtn")).toContainText("▶ Spelen");
  await expect(page.locator("#srcLink")).toHaveText("Broncode");
  await expect(page.locator("#privacyLink")).toHaveText("Privacybeleid");
});

test("after a while of quiet on the title screen a demo plays itself, saves nothing, and any key, tap or button ends it", async ({ page }) => {
  const saved = { unlocked: 2, best: { 0: { gems: 3, total: 9, secrets: 0, secretsTotal: 3 } }, tools: [], tool: "hands", journal: [] };
  await seed(page, { save: saved, lang: "nl" });
  const quiet = (n) => { for (let i = 0; i < n; i++) { demoStep(); step(); } };
  const start = await page.evaluate((q) => {
    const go = new Function("return " + q)();
    titleQuiet = 0; // the page's own loop has been counting since it loaded; start from a known point
    go(DEMO_WAIT - 10); const before = !!demo;
    go(20);
    return { before, after: !!demo, mode, room: demo && demo.sc.room };
  }, quiet.toString());
  expect(start).toEqual({ before: false, after: true, mode: "play", room: "bos" });
  await expect(page.locator("#demo")).toBeVisible();
  await expect(page.locator("#demo")).toContainText("Druk op een toets of tik om te spelen");
  const played = await page.evaluate((q) => {
    const go = new Function("return " + q)(), rooms = [], x0 = P.x;
    let far = 0, hearts = P.hearts;
    for (let i = 0; i < DEMO_SCENE - 30; i++) { go(1); far = Math.max(far, P.x - x0); hearts = Math.min(hearts, P.hearts); }
    const moved = far > 5 * TS && hearts === 3; // it walks on, and never into a creature
    for (let i = 0; i < DEMO_RUN; i++) { if (demo) rooms.push(demo.sc.room); go(DEMO_SCENE); }
    return { moved, rooms, mode, demo: !!demo, tools: [...owned], tool, stored: JSON.parse(localStorage.getItem("timmy")) };
  }, quiet.toString());
  expect(played.moved).toBe(true); // the autopilot walks on, unhurt
  expect(played.rooms).toEqual(["bos", "tops", "kantelen", "kam"]);
  expect([played.mode, played.demo, played.tools, played.tool]).toEqual(["title", false, [], "hands"]); // back, with nothing kept
  expect(played.stored).toEqual(saved);
  await expect(page.locator("#demo")).toBeHidden();
  // the next demo shows other scenes; a key ends it at once, and a tap too
  await page.evaluate((q) => new Function("return " + q)()(DEMO_WAIT + 2), quiet.toString());
  const next = await page.evaluate(() => [mode, demo && demo.sc.room]);
  expect(next[0]).toBe("play");
  expect(played.rooms).not.toContain(next[1]);
  await page.keyboard.press("KeyA");
  expect(await page.evaluate(() => [mode, !!demo])).toEqual(["title", false]);
  await page.evaluate((q) => new Function("return " + q)()(DEMO_WAIT + 2), quiet.toString());
  await page.mouse.click(480, 270);
  expect(await page.evaluate(() => [mode, !!demo])).toEqual(["title", false]);
  await expect(page.locator("#demo")).toBeHidden();
  // a held Enter ends the demo but does not press ▶ Play as its key repeats; letting go frees it again
  await page.evaluate((q) => new Function("return " + q)()(DEMO_WAIT + 2), quiet.toString());
  await page.keyboard.down("Enter");
  for (let i = 0; i < 5; i++) await page.evaluate(() => document.activeElement.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", code: "Enter", repeat: true, bubbles: true, cancelable: true })));
  await page.keyboard.up("Enter");
  expect(await page.evaluate(() => [mode, !!demo, demoKey])).toEqual(["title", false, null]);
  // a controller button the game does not use (Select) ends it too
  await page.evaluate((q) => new Function("return " + q)()(DEMO_WAIT + 2), quiet.toString());
  expect(await page.evaluate(() => {
    const buttons = Array.from({ length: 17 }, (_, i) => ({ pressed: i === 8, value: i === 8 ? 1 : 0 }));
    navigator.getGamepads = () => [{ buttons, axes: [0, 0] }];
    pollPad();
    navigator.getGamepads = () => [];
    return [mode, !!demo];
  })).toEqual(["title", false]);
  // anything done on the title screen starts the wait again
  expect(await page.evaluate((q) => { const go = new Function("return " + q)(); go(DEMO_WAIT - 5); document.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", code: "ArrowDown", bubbles: true })); go(10); return [!!demo, titleQuiet]; }, quiet.toString())).toEqual([false, 10]);
});

test("the demo's autopilot never walks into a wall or a creature, never falls into spikes, lava or water, and bops the lava giant", async ({ page }) => {
  await seed(page);
  const runs = await page.evaluate(() => {
    const scenes = DEMO_SCENES.filter((sc) => !sc.swim && sc.ride === undefined).concat([
      { lv: 2, room: "kristal", x: 3, y: 17, tool: "lamp" }, { lv: 9, room: "sterren", x: 60, y: 9 }]); // and the video's
    const out = [];
    for (const sc of scenes) {
      demo = { save: JSON.stringify(save), owned: [...owned], tool, n: 0, t: 0 };
      DEMO_SCENES.splice(0, DEMO_SCENES.length, sc); demoNext = 0; demoScene();
      let hurtN = 0, bumps = 0, hearts = P.hearts, px = P.x, bopped = false, wet = 0;
      for (let i = 0; i < 360; i++) {
        demo.t = 1; demoPilot(); step();
        if (P.hearts < hearts || death) hurtN++;
        if (P.swim) wet++; // in the water at all, even if he climbs out again unhurt
        hearts = P.hearts;
        const dir = held.left ? -1 : held.right ? 1 : 0, ax = Math.floor((dir > 0 ? P.x + P.w + 2 : P.x - 2) / TS);
        let wall = false;
        for (let y = Math.floor(P.y / TS); y <= feetRow(); y++) if (dir && isSolid(cell(ax, y))) wall = true;
        if (wall && Math.abs(P.x - px) < 0.3) bumps++;
        px = P.x;
        const k = R.enemies.find((e) => e.kind === "K");
        if (k && k.hp < GIANT.hp) bopped = true;
      }
      out.push({ room: sc.room, hurtN, wet, bumps: bumps > 3, bopped: sc.room === "hart" ? bopped : true });
      endDemo();
    }
    return out;
  });
  for (const r of runs) expect(r, r.room).toEqual({ room: r.room, hurtN: 0, wet: 0, bumps: false, bopped: true });
});

test("a secret maker's card: type pieter, or tap the title five times", async ({ page }) => {
  await seed(page);
  await page.keyboard.type("pieter");
  await expect(page.locator("#maker")).toBeVisible();
  await expect(page.locator("#makerBody")).toContainText("Timmy is made by Pieter Wigboldus.");
  await expect(page.locator("#makerBack")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.locator("#title")).toBeVisible();
  await expect(page.locator("#maker")).toBeHidden();
  await page.keyboard.type("peter"); // only the right name opens it
  await expect(page.locator("#maker")).toBeHidden();
  await seed(page, { lang: "nl" });
  for (let i = 0; i < 5; i++) await page.click("#title h1");
  await expect(page.locator("#makerBody")).toContainText("Timmy is gemaakt door Pieter Wigboldus.");
  await page.click("#makerBack");
  await expect(page.locator("#title")).toBeVisible();
  expect(await page.evaluate(() => mode)).toBe("title");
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

test("the picture settings switch off shaking and flashing, and remember it", async ({ page }) => {
  await seed(page);
  await page.click("#settingsBtn");
  await expect(page.locator("#calmTog")).toHaveAttribute("aria-pressed", "false");
  await page.click("#calmTog");
  await expect(page.locator("#calmTog")).toHaveAttribute("aria-pressed", "true");
  expect(await page.evaluate(() => [calmFx, localStorage.getItem("timmy-calm")])).toEqual([true, "1"]);
  await page.reload();
  expect(await page.evaluate(() => calmFx)).toBe(true);
});

test("the install screen opens from title and settings and returns to its origin", async ({ page }) => {
  await seed(page);
  await page.click("#titleInstall");
  await expect(page.locator("#installTitle")).toHaveText("Play as an app");
  await expect(page.locator("#installBody")).toContainText("Save games");
  await page.keyboard.press("Escape");
  await expect(page.locator("#titleInstall")).toBeFocused();
  await page.click("#settingsBtn");
  await page.click("#settingsInstall");
  await page.keyboard.press("Escape");
  await expect(page.locator("#settings")).toBeVisible();
  await expect(page.locator("#settingsInstall")).toBeFocused();
});

test("in a frame on another site (itch.io, CrazyGames) there is no install screen and no service worker", async ({ page, baseURL }) => {
  const errors = page.errors = []; // checked after every test (noErrors)
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  // a page of another origin around the game, as on itch.io
  await page.setContent(`<iframe src="${baseURL}/?lang=en" style="width:960px;height:540px;border:0"></iframe>`);
  const frame = page.frameLocator("iframe");
  await expect(frame.locator("#playBtn")).toContainText("Play");
  await expect(frame.locator("#titleInstall")).toBeHidden();
  await frame.locator("#settingsBtn").click();
  await expect(frame.locator("#settingsTitle")).toHaveText("Settings");
  await expect(frame.locator("#settingsInstall")).toHaveCount(0);
  const f = page.frames().find((x) => x !== page.mainFrame());
  expect(await f.evaluate(() => EMBEDDED)).toBe(true);
  await page.waitForTimeout(300); // the service worker would register on load
  expect(await f.evaluate(async () => navigator.serviceWorker ? (await navigator.serviceWorker.getRegistrations()).length : 0)).toBe(0);
});

test("newer scripts still start with an older cached page without the install screen", async ({ page }) => {
  // the service worker can serve an index.html from before the install screen together with the newer scripts
  await page.route(/\/(index\.html)?(\?.*)?$/, async (route) => {
    const res = await route.fetch();
    const html = (await res.text())
      .replace(/\s*<button[^>]*id="titleInstall"[^>]*><\/button>/, "")
      .replace(/<div id="install" class="screen" hidden>[\s\S]*?<\/div>\s*<\/div>\s*<\/div>/, "");
    await route.fulfill({ response: res, body: html });
  });
  await seed(page);
  await expect(page.locator("#playBtn")).toContainText("▶ Play");
  await page.click("#titleInstall");
  await expect(page.locator("#installTitle")).toHaveText("Play as an app");
  await page.keyboard.press("Escape");
  await expect(page.locator("#title")).toBeVisible();
  await expect(page.locator("#titleInstall")).toBeFocused();
});

test("the journal works when a cached page predates its screen", async ({ page }) => {
  await page.route(/\/(index\.html)?(\?.*)?$/, async (route) => {
    const res = await route.fetch();
    const html = (await res.text())
      .replace(/<button[^>]*id="journalBtn"[^>]*><\/button>/, "")
      .replace(/<div id="journal" class="screen" hidden>[\s\S]*?<\/div>\s*<\/div>\s*<\/div>/, "");
    await route.fulfill({ response: res, body: html });
  });
  await seed(page);
  await page.click("#journalBtn");
  await expect(page.locator("#journalInfo")).toContainText("secret places");
  await page.keyboard.press("Escape");
  await expect(page.locator("#title")).toBeVisible();
});

test("the renderer works with a cached game script without look support", async ({ page }) => {
  await page.route(/\/js\/game\.js$/, async (route) => {
    const res = await route.fetch();
    await route.fulfill({ response: res, body: (await res.text()).replaceAll("LOOK_DISTANCE", "LEGACY_LOOK_DISTANCE") });
  });
  await seed(page);
  const result = await page.evaluate(() => {
    play(0);
    delete P.look;
    render(1);
    return { mode, look: playerLook() };
  });
  expect(result).toEqual({ mode: "play", look: 0 });
});

test("rooms still build with a cached levels.js from before the water helper", async ({ page }) => {
  await page.route(/\/js\/levels\.js$/, async (route) => {
    const res = await route.fetch();
    await route.fulfill({ response: res, body: (await res.text()).replace("function soakCells(grid)", "function legacySoakCells(grid)").replace(", soakCells }", " }") });
  });
  await seed(page);
  const result = await page.evaluate(() => { play(0); return { mode, helper: typeof soakCells }; });
  expect(result).toEqual({ mode: "play", helper: "undefined" });
});

test("the shipwrecks still play with a cached draw.js from before the sea turtle", async ({ page }) => {
  await page.route(/\/js\/draw\.js$/, async (route) => {
    const res = await route.fetch();
    await route.fulfill({ response: res, body: (await res.text()).replace("function drawTurtle(", "function legacyTurtle(").replace(", t: drawTurtle }", " }") });
  });
  await seed(page);
  const kinds = await page.evaluate(() => {
    play(18); owned.add("dive"); enterRoom("wrakken", 22, 16);
    for (let i = 0; i < 30; i++) { step(); render(1); }
    return R.friends.map((f) => f.kind);
  });
  expect(kinds).not.toContain("t"); // an old renderer cannot draw a turtle, so the caterpillar stays one
  noErrors(page);
});

test("the marsh's map panel still works with a cached game.js that has no diving gear", async ({ page }) => {
  await page.route(/\/js\/game\.js$/, async (route) => {
    const res = await route.fetch();
    await route.fulfill({ response: res, body: (await res.text()).replace(/\n  dive: \{ icon[^\n]*\n[^\n]*\n/, "\n") });
  });
  await seed(page, { save: { unlocked: 11, best: {}, tools: [], tool: "hands", at: 14 } });
  const result = await page.evaluate(() => { openMap(14); buildMapPanel(); return { dive: !!TOOLS.dive, tool: mapLevelTool(10), info: document.querySelector("#mapInfo").textContent }; });
  expect(result.dive).toBe(false);
  expect(result.tool).toBe("dive");
  expect(result.info).toContain("🧰");
});

test("map keys and the controller still walk with a cached map.js from before the branches", async ({ page }) => {
  // the previous map.js: no MAP_BRANCHES, and mapGo() took only a numeric step along one road
  await page.route(/\/js\/map\.js$/, async (route) => {
    const res = await route.fetch();
    const legacy = `
function mapGo(d) {
  const to = MAPP.node + d;
  if (MAPP.leg >= 0 || to < 0 || to >= MAP_NODES.length) return;
  const leg = d > 0 ? MAPP.node : to;
  Object.assign(MAPP, { leg, dir: d, i: d > 0 ? 0 : LEG_PTS[leg].length - 1, node: -1, target: to });
}`;
    const body = (await res.text()).replaceAll("MAP_BRANCHES", "LEGACY_MAP_BRANCHES")
      .replace('if (edges.up) mapGo("up");\n    else if (edges.down) mapGo("down");\n    else ', "");
    await route.fulfill({ response: res, body: body + legacy });
  });
  await seed(page);
  await page.evaluate(() => openMap(0));
  await page.keyboard.press("ArrowUp");
  const stayed = await page.evaluate(() => MAPP.leg);
  await page.keyboard.press("ArrowRight");
  const walking = await page.evaluate(() => ({ leg: MAPP.leg, target: MAPP.target }));
  // the controller: ↑ on the D-pad, then ← once Timmy has arrived at the first level
  const pad = await page.evaluate(() => {
    for (let i = 0; i < 600 && MAPP.leg >= 0; i++) step();
    const press = (i) => { const buttons = Array(17).fill(0); if (i >= 0) buttons[i] = 1; window.__nativePad = { buttons, presses: buttons.slice(), axes: [0, 0, 0, 0] }; pollPad(); };
    press(12); press(-1);
    const stayed = MAPP.leg;
    press(14);
    return { stayed, leg: MAPP.leg, target: MAPP.target };
  });
  expect(stayed).toBe(-1);
  expect(walking).toEqual({ leg: 0, target: 1 });
  expect(pad).toEqual({ stayed: -1, leg: 0, target: 0 });
});

test("the game still starts when both the page and settings.js are from before the install screen", async ({ page }) => {
  // a stale page and settings.js from the browser's cache right after an update, with a newer main.js (seen on a phone)
  await page.route(/\/(index\.html)?(\?.*)?$/, async (route) => {
    const res = await route.fetch();
    const html = (await res.text())
      .replace(/\s*<button[^>]*id="titleInstall"[^>]*><\/button>/, "")
      .replace(/<div id="install" class="screen" hidden>[\s\S]*?<\/div>\s*<\/div>\s*<\/div>/, "");
    await route.fulfill({ response: res, body: html });
  });
  await page.route(/\/js\/settings\.js$/, async (route) => {
    const res = await route.fetch();
    await route.fulfill({ response: res, body: (await res.text()).replace(/^installDom\(\);$/m, "").replace(/^function openInstall/m, "function oldNoInstall") });
  });
  await seed(page);
  await expect(page.locator("#playBtn")).toContainText("▶ Play");
  await expect(page.locator("#titleInstall")).toHaveCount(0);
  await page.click("#settingsBtn");
  await expect(page.locator("#settings")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.click("#playBtn");
  await expect.poll(() => page.evaluate(() => mode)).toBe("map");
  // the picture is drawn: not a black screen
  const px = await page.evaluate(() => { const c = document.querySelector("canvas"); return [...c.getContext("2d").getImageData(c.width >> 1, c.height >> 1, 1, 1).data].slice(0, 3); });
  expect(px.some((v) => v > 20)).toBe(true);
});

test("a synthetic controller click explains how to install without consuming the prompt", async ({ page }) => {
  await seed(page);
  await page.evaluate(() => {
    const e = new Event("beforeinstallprompt", { cancelable: true });
    e.prompt = () => { throw new Error("prompt should not be called"); };
    window.dispatchEvent(e);
  });
  await page.click("#titleInstall");
  await page.evaluate(() => document.getElementById("installBtn").click());
  await expect(page.locator("#installFeedback")).toContainText("browser menu");
  await expect(page.locator("#installBtn")).toBeVisible();
});

test("install prompt failures and dismissal provide browser instructions", async ({ page }) => {
  await seed(page);
  await page.evaluate(() => {
    const e = new Event("beforeinstallprompt", { cancelable: true });
    e.prompt = () => Promise.reject(new Error("not allowed"));
    window.dispatchEvent(e);
  });
  await page.click("#titleInstall");
  await page.click("#installBtn");
  await expect(page.locator("#installFeedback")).toContainText("could not be opened");
  await expect(page.locator("#installBtn")).toHaveCount(0);
  await page.evaluate(() => {
    const e = new Event("beforeinstallprompt", { cancelable: true });
    e.prompt = () => Promise.resolve();
    e.userChoice = Promise.resolve({ outcome: "dismissed" });
    window.dispatchEvent(e);
  });
  await page.click("#installBtn");
  await expect(page.locator("#installFeedback")).toContainText("install later");
});

test("fullscreen web apps are recognised as already running as an app", async ({ page }) => {
  await page.addInitScript(() => {
    const original = window.matchMedia;
    window.matchMedia = (query) => query === "(display-mode: fullscreen)" ? { matches: true } : original.call(window, query);
  });
  await seed(page);
  await expect(page.locator("#titleInstall")).toBeHidden();
  await page.click("#settingsBtn");
  await expect(page.locator("#settingsBody")).toContainText("running as an app");
  await expect(page.locator("#settingsInstall")).toHaveCount(0);
});

test("Android and Chromebook offer Google Play, Linux the snap, Chrome the Web Store", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "userAgent", { get: () => sessionStorage.getItem("test-ua") || "test" });
  });
  await seed(page);
  for (const [ua, android, linux, chrome] of [
    ["Mozilla/5.0 (Linux; Android 14) Chrome/130", true, false, false],
    ["Mozilla/5.0 (X11; CrOS x86_64) Chrome/130", true, false, true],
    ["Mozilla/5.0 (X11; Linux x86_64) Firefox/130", false, true, false],
    ["Mozilla/5.0 (Windows NT 10.0) Firefox/143", false, false, false],
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) AppleWebKit/605.1.15 Version/17.0 Mobile Safari/604.1", false, false, false],
    ["Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 Version/17.0 Safari/605.1.15", false, false, false],
    ["Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130 Safari/537.36", false, false, true]
  ]) {
    await page.evaluate((value) => sessionStorage.setItem("test-ua", value), ua);
    await page.reload();
    await page.click("#titleInstall");
    await expect(page.locator('a[href*="play.google.com/apps/testing"]')).toHaveCount(0);
    await expect(page.locator('a[href="https://play.google.com/store/apps/details?id=nl.w3nl.timmy"]')).toHaveCount(android ? 1 : 0);
    await expect(page.locator('a[href="https://snapcraft.io/timmy-game"]')).toHaveCount(linux ? 1 : 0);
    await expect(page.locator('a[href="https://chromewebstore.google.com/detail/geiodhfefnpakphpbbllpiiplmffkfpp"]')).toHaveCount(chrome ? 1 : 0);
    if (ua.includes("Firefox/143")) await expect(page.locator("#installBody")).toContainText("taskbar");
    if (linux) await expect(page.locator("#installBody")).toContainText("may not offer app installation");
    if (ua.includes("iPhone")) await expect(page.locator("#installBody")).toContainText("Add to Home Screen");
    if (ua.includes("Macintosh")) await expect(page.locator("#installBody")).toContainText("Add to Dock");
  }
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

// ---- the intro
test("a new game starts with the intro; it can be skipped and plays only once", async ({ page }) => {
  await seed(page, { intro: true });
  await page.click("#playBtn");
  expect(await page.evaluate(() => mode)).toBe("intro");
  await expect(page.locator("#introSkip")).toHaveText("Skip ⏭");
  await page.evaluate(() => { for (let i = 0; i < 60; i++) step(); });
  await expect(page.locator("#introText")).toContainText("Sunny Bay");
  await page.click("#introSkip");
  expect(await page.evaluate(() => [mode, MAPP.node])).toEqual(["map", 0]);
  await page.keyboard.press("Escape");
  await page.click("#playBtn");
  expect(await page.evaluate(() => mode)).toBe("map"); // seen: straight to the map
});

test("the films play their own music scene by scene, and with the voices on a storyteller reads the captions", async ({ page }) => {
  // a speech engine that only listens, so the test hears what would be said
  await page.addInitScript(() => {
    window.spoken = [];
    window.SpeechSynthesisUtterance = function (text) { this.text = text; };
    Object.defineProperty(window, "speechSynthesis", { configurable: true, value: {
      speak: (u) => window.spoken.push({ text: u.text, pitch: u.pitch }), cancel: () => { window.spoken.push("cancel"); },
      getVoices: () => [], addEventListener: () => {} } });
  });
  const on = { on: true, vol: 0.5 };
  await seed(page, { intro: true, sound: { effects: on, music: on, ambience: on, voices: on } });
  await page.click("#playBtn"); // a tap starts the sound
  const intro = await page.evaluate(() => {
    const tunes = [], said = () => window.spoken.filter((x) => x !== "cancel").map((x) => x.text);
    let ambience = false;
    while (mode === "intro") {
      step();
      if (mode === "intro" && MUSIC && tunes[tunes.length - 1] !== MUSIC.id) tunes.push(MUSIC.id);
      if (mode === "intro" && AMBI) ambience = true;
    }
    return { tunes, ambience, said: said(), pitch: window.spoken.find((x) => x.text).pitch, cancels: window.spoken.filter((x) => x === "cancel").length, after: [mode, MUSIC && MUSIC.id] };
  });
  expect(intro.tunes).toEqual(["filmNight", "filmStorm", "filmDawn"]);
  expect(intro.ambience).toBe(false); // no birds or wind over the film
  expect(intro.said).toEqual(["Sunny Bay. Every night, the lighthouse kept the ships safe.",
    "Then, one night, a strange storm blew in from the south: grey, and full of ash.", "The lighthouse flickered… and went out.",
    "In the morning Timmy saw it: the lighthouse was dark, and ash lay everywhere.",
    "He packed his bag. He would light the lighthouse again… and find out where that storm came from!", "Timmy"]);
  expect(intro.pitch).toBeLessThan(1.3); // a storyteller, not Timmy's own high voice
  expect(intro.cancels).toBe(1); // lines queue up; only the end of the film stops the storyteller
  expect(intro.after[0]).toBe("map");
  expect(intro.after[1]).not.toMatch(/^film/); // back on the map, the map's own sound follows
  const ending = await page.evaluate(() => {
    const tunes = [];
    openEnding(() => openMap(0));
    while (mode === "intro") { step(); if (mode === "intro" && MUSIC && tunes[tunes.length - 1] !== MUSIC.id) tunes.push(MUSIC.id); }
    return { tunes, last: window.spoken.filter((x) => x !== "cancel").pop().text };
  });
  expect(ending).toEqual({ tunes: ["filmCalm", "filmDawn", "filmHome", "filmNight"], last: "The End. A game by Pieter Wigboldus" }); // the maker's credit under "The End"
  noErrors(page);
});

test("the intro tells the story in Dutch too, draws every frame, ends by itself and skips with Escape", async ({ page }) => {
  await seed(page, { lang: "nl", intro: true });
  await page.click("#playBtn");
  await expect(page.locator("#introSkip")).toHaveText("Overslaan ⏭");
  const lines = await page.evaluate(() => {
    const seen = new Set();
    while (mode === "intro") { step(); if (INTRO && INTRO.t % 10 === 0) { render(0.5); seen.add(document.getElementById("introText").textContent); } }
    return [...seen];
  });
  expect(lines.join(" ")).toContain("vuurtoren");
  expect(lines.join(" ")).toContain("storm");
  expect(lines).toContain("Timmy");
  expect(await page.evaluate(() => [mode, MAPP.node])).toEqual(["map", 0]);
  await page.evaluate(() => openIntro());
  await page.keyboard.press("Escape");
  expect(await page.evaluate(() => mode)).toBe("map");
});

test("a game with progress skips the intro, and Timmy's home on the map plays it again", async ({ page }) => {
  await seed(page, { intro: true, save: { unlocked: 2, best: { 0: { gems: 1, secrets: 0 } }, tools: [], tool: "hands", at: 0 } });
  await page.click("#playBtn");
  expect(await page.evaluate(() => mode)).toBe("map");
  await expect(page.locator("#mapPlay")).toHaveText("🎬 Intro");
  await expect(page.locator("#mapPlay")).toBeEnabled();
  await page.click("#mapPlay");
  expect(await page.evaluate(() => mode)).toBe("intro");
  await page.keyboard.press("Enter");
  expect(await page.evaluate(() => [mode, MAPP.node])).toEqual(["map", 0]);
});

// ---- the end scene
const ALL_BUT_LAST = { unlocked: 24, best: Object.fromEntries([...Array(23)].map((_, i) => [i, { gems: 10, secrets: 1 }])), tools: ["umbrella", "hook", "lamp", "dive"], tool: "hands", at: 31 };
test("beating the lava giant plays the end scene, then the score card, every time", async ({ page }) => {
  await seed(page, { save: ALL_BUT_LAST });
  await page.evaluate(() => { play(23); G.gems = 5; finishLevel(); });
  expect(await page.evaluate(() => [mode, INTRO && INTRO.kind])).toEqual(["intro", "ending"]);
  await expect(page.locator("#introSkip")).toHaveText("Skip ⏭");
  const lines = await page.evaluate(() => {
    const seen = new Set();
    while (mode === "intro") { step(); if (INTRO && INTRO.t % 10 === 0) { render(0.5); seen.add(document.getElementById("introText").textContent); } }
    return [...seen];
  });
  expect(lines.join(" ")).toContain("lava giant");
  expect(lines.join(" ")).toContain("sea monster");
  expect(lines).toContain("The EndA game by Pieter Wigboldus"); // "The End", the maker's credit below it
  expect(await page.evaluate(() => mode)).toBe("card");
  await expect(page.locator("#card")).toContainText("24/24");
  await expect(page.locator("#card")).toContainText("Thank you for playing");
  // watch it again, skip it, and keep playing
  await page.getByRole("button", { name: "🎬 Watch again" }).click();
  expect(await page.evaluate(() => mode)).toBe("intro");
  await page.keyboard.press("Escape");
  expect(await page.evaluate(() => mode)).toBe("card");
  await page.getByRole("button", { name: "▶ Keep playing" }).click();
  expect(await page.evaluate(() => mode)).toBe("map");
  // a second time it plays again: skip it, and the score card follows
  await page.evaluate(() => { play(23); finishLevel(); });
  expect(await page.evaluate(() => [mode, INTRO && INTRO.kind])).toEqual(["intro", "ending"]);
  await page.keyboard.press("Escape");
  expect(await page.evaluate(() => mode)).toBe("card");
  await expect(page.locator("#card")).toContainText("24/24");
});

test("the end scene in Dutch, and Timmy's home replays it once the volcano sleeps", async ({ page }) => {
  await seed(page, { lang: "nl", save: { ...ALL_BUT_LAST, at: 0 } });
  await page.evaluate(() => openMap(0));
  await expect(page.locator("#mapEnd")).toBeHidden();
  await page.evaluate(() => { save.best[23] = { gems: 1, secrets: 0 }; openMap(0); });
  await expect(page.locator("#mapEnd")).toBeVisible();
  await expect(page.locator("#mapEnd")).toHaveText("🎬 Einde");
  await page.click("#mapEnd");
  expect(await page.evaluate(() => INTRO && INTRO.kind)).toBe("ending");
  await expect(page.locator("#introSkip")).toHaveText("Overslaan ⏭");
  await page.evaluate(() => { while (INTRO && INTRO.t < 2300) step(); });
  await expect(page.locator("#introText")).toHaveText("EindeEen spel van Pieter Wigboldus");
  await page.click("#introSkip");
  await expect(page.locator("#card")).toContainText("Bedankt voor het spelen");
  await page.getByRole("button", { name: "▶ Verder spelen" }).click();
  expect(await page.evaluate(() => [mode, MAPP.node])).toEqual(["map", 0]);
});

test("📊 Score shows the total of everything found, per land and level, from the title and the pause card", async ({ page }) => {
  await seed(page, { save: { unlocked: 24, best: { 0: { gems: 20, secrets: 1 }, 4: { gems: 7, secrets: 0 } }, tools: [], tool: "hands", at: 0 } });
  const tot = await page.evaluate(() => endScore());
  await page.click("#scoreBtn");
  expect(await page.evaluate(() => mode)).toBe("score");
  await expect(page.locator("#scoreTotal")).toContainText(`🚩 2/24 levels · 💎 27/${tot.gemsAll} gems · ✨ 1/${tot.secretsAll} secret places`);
  await expect(page.locator("#scoreLands section")).toHaveCount(await page.evaluate(() => MAP_REGIONS.length));
  await expect(page.locator("#scoreLands section").first().locator("h3")).toContainText("The Old Lands · 🚩 1/4 · 💎 20/");
  await expect(page.locator("#scoreLands .srow.score")).toHaveCount(24);
  await expect(page.locator("#scoreLands .srow.score.todo")).toHaveCount(22);
  await page.keyboard.press("Escape");
  expect(await page.evaluate(() => mode)).toBe("title");
  await expect(page.locator("#scoreBtn")).toBeFocused();
  await page.evaluate(() => { play(0); pause(); });
  await page.getByRole("button", { name: "📊 Score" }).click();
  expect(await page.evaluate(() => mode)).toBe("score");
  await page.click("#scoreBack");
  expect(await page.evaluate(() => mode)).toBe("pause");
});

test("the score screen in Dutch", async ({ page }) => {
  await seed(page, { lang: "nl" });
  await page.click("#scoreBtn");
  await expect(page.locator("#scoreTotal")).toContainText("🚩 0/24 levels · 💎 0/");
  await expect(page.locator("#scoreTotal")).toContainText("edelstenen");
  await expect(page.locator("#scoreLands h3").first()).toContainText("De Oude Landen");
  await expect(page.locator("#scoreBack")).toHaveText("Terug");
});
