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
  for (const f of ["index.html", "privacy.html", "LICENSE", "manifest.webmanifest", "sw.js", "css", "js", "icons"]) expect(files).toContain(`"${f}"`);
});

test("the manifest and its icons are served", async ({ request }) => {
  const res = await request.get("/manifest.webmanifest");
  expect(res.ok()).toBe(true);
  const m = await res.json();
  expect(m.name).toContain("Timmy");
  for (const icon of m.icons) expect((await request.get("/" + icon.src.replace(/^\.?\//, ""))).ok(), icon.src).toBe(true);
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
