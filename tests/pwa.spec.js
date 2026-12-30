// The web app: the version numbers agree, every file the game needs is cached for offline play and copied into the site.
const { test, expect } = require("@playwright/test");
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(root, f), "utf8");

test("CACHE in sw.js and GAME_VERSION are raised together", () => {
  const cache = read("sw.js").match(/const CACHE = "timmy-v(\d+)"/)[1];
  const version = read("js/settings.js").match(/const GAME_VERSION = (\d+)/)[1];
  expect(cache).toBe(version);
});

test("every script and stylesheet of index.html is in CORE, and every CORE file exists", () => {
  const sw = read("sw.js");
  const core = JSON.parse("[" + sw.match(/const CORE = \[([\s\S]*?)\];/)[1] + "]");
  const html = read("index.html");
  const used = [...html.matchAll(/(?:src|href)="((?:js|css)\/[^"]+)"/g)].map((m) => m[1]);
  expect(used.length).toBeGreaterThan(10);
  for (const f of used) expect(core, f).toContain(f);
  for (const f of core) if (f !== "./") expect(fs.existsSync(path.join(root, f)), f).toBe(true);
});

test("the site build copies everything the game needs", () => {
  const files = read("tools/build-site.js").match(/const FILES = \[([^\]]*)\]/)[1];
  for (const f of ["index.html", "privacy.html", "LICENSE", "manifest.webmanifest", "sw.js", "css", "js", "icons", "vendor"]) expect(files).toContain(`"${f}"`);
});

test("the manifest and its icons are served", async ({ request }) => {
  const res = await request.get("/manifest.webmanifest");
  expect(res.ok()).toBe(true);
  const m = await res.json();
  expect(m.name).toContain("Timmy");
  for (const icon of m.icons) expect((await request.get("/" + icon.src.replace(/^\.?\//, ""))).ok(), icon.src).toBe(true);
});

test("the manifest is ready for the Microsoft Store (PWABuilder): an id, categories and screenshots that are served", async ({ request }) => {
  const m = await (await request.get("/manifest.webmanifest")).json();
  expect(m.id).toBe("./"); // the same app for good, whatever start_url becomes
  expect(m.categories).toContain("games");
  expect(m.lang).toBe("en-GB");
  expect(m.screenshots.length).toBeGreaterThanOrEqual(3);
  for (const shot of m.screenshots) {
    const res = await request.get("/" + shot.src);
    expect(res.ok(), shot.src).toBe(true);
    expect(res.headers()["content-type"]).toContain("image/jpeg");
    expect(shot.form_factor).toBe("wide");
    expect(shot.label).toBeTruthy();
  }
});

test("the zips for itch.io and CrazyGames hold the game without a service worker", () => {
  const { execFileSync } = require("child_process");
  for (const site of ["itch", "crazygames"]) {
    execFileSync(process.execPath, [path.join(root, "tools", "build-web-zip.js"), site], { stdio: "ignore" });
    const dir = path.join(root, "dist", site);
    expect(fs.existsSync(path.join(dir, "index.html")), site).toBe(true);
    expect(fs.existsSync(path.join(dir, "js", "main.js")), site).toBe(true);
    expect(fs.existsSync(path.join(dir, "sw.js")), site).toBe(false);
    const zip = fs.readFileSync(path.join(root, "dist", `timmy-${site}.zip`));
    expect(zip.readUInt32LE(0)).toBe(0x04034b50);
    expect(zip.includes(Buffer.from("index.html"))).toBe(true);
    expect(zip.includes(Buffer.from("sw.js"))).toBe(false);
  }
});

test("the Firefox extension has the gecko settings AMO asks for and Firefox's own background", () => {
  const { execFileSync } = require("child_process");
  execFileSync(process.execPath, [path.join(root, "tools", "build-firefox.js")], { stdio: "ignore" });
  const dir = path.join(root, "dist", "firefox");
  const m = JSON.parse(fs.readFileSync(path.join(dir, "manifest.json"), "utf8"));
  expect(m.manifest_version).toBe(3);
  expect(m.background).toEqual({ scripts: ["background.js"] }); // Firefox has no service_worker background
  expect(m.browser_specific_settings.gecko.id).toBe("timmy-game@w3nl.github.io");
  expect(m.browser_specific_settings.gecko.data_collection_permissions).toEqual({ required: ["none"] });
  expect(m.permissions).toBeUndefined();
  for (const icon of Object.values(m.icons)) expect(fs.existsSync(path.join(dir, icon)), icon).toBe(true);
  for (const f of ["index.html", "background.js", "js/main.js"]) expect(fs.existsSync(path.join(dir, f)), f).toBe(true);
  expect(fs.existsSync(path.join(dir, "sw.js"))).toBe(false);
  expect(fs.readFileSync(path.join(dir, "background.js"), "utf8")).toMatch(/browser\.action\.onClicked/);
  expect(read("js/settings.js")).toMatch(/moz-extension/); // in the add-on Timmy is an app: no install screen
});

test("GNU LibreJS sees every script as free: GPL-3.0 @license tags around the whole file", () => {
  // https://www.gnu.org/software/librejs/free-your-javascript.html: the whole file between the two lines, nothing outside
  const open = "// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0";
  const html = read("index.html") + read("privacy.html");
  const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
  expect(scripts.length).toBeGreaterThan(10);
  expect(html).not.toMatch(/<script(?![^>]*\ssrc=)[^>]*>/); // no inline scripts, which would need tags of their own
  expect(html).not.toMatch(/\son[a-z]+="/); // nor event handlers in the HTML
  for (const f of [...scripts, "sw.js", "chrome/background.js", "firefox/background.js"]) {
    const lines = read(f).trimEnd().split("\n");
    expect(lines[0], f).toBe(open);
    expect(lines[lines.length - 1], f).toBe("// @license-end");
    expect(lines.filter((l) => l.includes("@license")).length, f).toBe(2);
  }
});

test("the service worker installs and the game opens offline", async ({ page, context }) => {
  await page.goto("/?lang=en");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload(); // now the service worker controls the page and has cached every file
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator("#playBtn")).toContainText("Play");
  await context.setOffline(false);
});

test("the service worker never takes a stale file from the browser's HTTP cache", () => {
  // otherwise, right after an update, an old index.html or script can meet newer ones (a black screen on a phone)
  const sw = read("sw.js");
  expect(sw).toMatch(/addAll\(CORE\.map\(\(u\) => new Request\(u, \{ cache: "reload" \}\)\)\)/);
  expect(sw).toMatch(/fetch\(req, \{ cache: "no-cache" \}\)/);
});

test("npm run music knows every tune of the game by name, and records one with sound in it", async ({ page }) => {
  const { TRACKS, renderTune, trackList } = require("../tools/music.js");
  await page.goto("/?lang=en");
  const ids = await page.evaluate(() => Object.keys(MUSIC_THEMES));
  expect(trackList(ids)).toHaveLength(ids.length);
  for (const id of ids) {
    expect(TRACKS[id], `a name for the tune ${id} in tools/music.js`).toHaveLength(2);
    expect(TRACKS[id].every((name) => name.length > 2)).toBe(true);
  }
  const r = await page.evaluate(renderTune, { id: "forest", secs: 1 });
  expect(r.loops).toBe(3); // at least three times round
  expect(r.peak).toBeGreaterThan(0.01); // not silent
  expect(Buffer.from(r.b64, "base64").length).toBe(Math.ceil(r.secs * r.rate) * 4);
  expect(await page.evaluate(() => AC)).toBeNull(); // the game's own audio is left as it was
});
