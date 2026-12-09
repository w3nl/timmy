// Little helpers to play the game in the tests.
const { expect } = require("@playwright/test");

/**
 * Start with a clean browser: no progress (or the given save), the given language (English by default).
 * Collects page errors and console errors in page.errors, so every test can check there were none.
 */
async function seed(page, { lang = "en", save = null, sound = null, intro = false } = {}) {
  if (!page.errors) { // once per page: a second seed() keeps the errors of the first part of the test
    page.errors = [];
    page.on("pageerror", (e) => page.errors.push(e.message));
    page.on("console", (m) => { if (m.type() === "error") page.errors.push(m.text()); });
    await page.addInitScript(() => {
      // A test room of your own: arena(["#  @  #", "#######"], "forest") builds it into the level being played and puts
      // Timmy at its @. Simulate with step() inside one page.evaluate, so the test never depends on the computer's speed.
      window.arena = (map, theme = "forest") => {
        if (!G) play(0);
        const r = buildRoom("arena", { name: "Arena", theme, map });
        G.rooms.arena = r;
        enterRoom("arena", r.start.x, r.start.y);
        for (const k in held) held[k] = false;
        for (const k in edges) edges[k] = false;
        return r;
      };
      // run n steps of the game, calling fn(i) before each one (to hold or press keys)
      window.run = (n, fn) => { for (let i = 0; i < n; i++) { if (fn) fn(i); step(); } };
    });
  }
  await page.goto("/?lang=" + lang);
  await page.evaluate(([lang, save, sound, intro]) => {
    localStorage.clear();
    localStorage.setItem("timmy-lang", lang);
    if (!intro) localStorage.setItem("timmy-intro", "1"); // seen: ▶ Play goes straight to the map
    if (save) localStorage.setItem("timmy", JSON.stringify(save));
    if (sound) localStorage.setItem("timmy-sound", JSON.stringify(sound));
  }, [lang, save, sound, intro]);
  await page.reload();
  await expect.poll(() => page.evaluate(() => typeof mode !== "undefined" && mode)).toBe("title");
}

/** Play a level (0-based) and put Timmy in a room at a cell (feet on row y), with nothing held. */
async function enter(page, li, room = null, x = null, y = null) {
  await page.evaluate(([li, room, x, y]) => {
    play(li);
    if (room) enterRoom(room, x, y);
    for (const k in held) held[k] = false;
  }, [li, room, x, y]);
}

/** No errors in the page or the console. */
function noErrors(page) { expect(page.errors, page.errors.join("\n")).toEqual([]); }

/** A whole level's level description, for loops over every level and every room. */
async function levelInfo(page) {
  return page.evaluate(() => LEVELS.map((lv, li) => ({ li, start: lv.start, rooms: Object.keys(lv.rooms) })));
}

module.exports = { seed, enter, noErrors, levelInfo };
