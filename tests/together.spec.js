// Playing together (js/net.js, js/coop.js): two players, each in a browser of their own. The P2P library is replaced by
// a stand-in that passes the messages on through the test, so no relay, TURN server or WebRTC is needed.
const { test, expect } = require("@playwright/test");
const { seed, noErrors } = require("./helpers");

const FAKE = `export function joinRoom(config, name) {
  const on = {}, id = window.__peer;
  window.__name = name; window.__config = config;
  const r = { makeAction: (n) => { const a = { send: async (d, o) => { window.__relay(name, id, n, JSON.stringify(d ?? null), o && o.target || ""); }, onMessage: (f) => { on[n] = f; } }; return a; },
    onPeerJoin: (f) => { on.$join = f; }, onPeerLeave: (f) => { on.$leave = f; }, onError: () => {}, getPeers: () => ({}),
    getSelf: async () => { setTimeout(() => window.__relay(name, id, "$join", "null", ""), 20); return { peerId: id }; },
    leave: async () => { window.__relay(name, id, "$leave", "null", ""); } };
  window.__in = (n, d, from) => { if (on[n]) n[0] === "$" ? on[n]({ peerId: from }) : on[n](JSON.parse(d), { peerId: from }); };
  return r;
}
export const getRelaySockets = () => ({});`;

// Closed after each test: a game left open plays on and slows down every test after it.
const open = [];
test.afterEach(async () => { await Promise.all(open.splice(0).map((c) => c.close())); });

// n players on pages of their own, joined by a little switchboard
async function players(browser, names, opts = {}) {
  const pages = [], inRoom = new Set();
  // Like netBusy() in the game: on a line that cannot keep up, positions and snapshots are skipped. Without it they pile
  // up on a busy computer, and what matters (a hello, a fact) waits behind hundreds of them.
  const waiting = names.map(() => 0);
  const pass = async (to, ...a) => {
    if (!inRoom.has(to) || ((a[0] === "pos" || a[0] === "snap") && waiting[to] > 2)) return;
    waiting[to]++;
    await pages[to].evaluate((x) => window.__in(...x), a).catch(() => {});
    waiting[to]--;
  };
  for (const [i, name] of names.entries()) {
    const ctx = await browser.newContext({ viewport: { width: 640, height: 360 }, serviceWorkers: "block" }), page = await ctx.newPage();
    open.push(ctx);
    pages.push(page);
    await page.route("**/vendor/trystero.min.js", (r) => r.fulfill({ contentType: "text/javascript", body: FAKE }));
    await page.route("https://svenska-rallyt-turn.hckrnews.workers.dev/**", (r) => r.fulfill({ json: { iceServers: [] } }));
    await page.exposeFunction("__relay", async (room, from, n, d, target) => {
      const me = Number(from.slice(1));
      if (n === "$leave") { inRoom.delete(me); for (const o of [...inRoom]) await pass(o, n, d, from); return; }
      if (n === "$join") { const there = [...inRoom]; inRoom.add(me); for (const o of there) { await pass(o, n, d, from); await pass(me, n, d, "p" + o); } return; }
      if (target) await pass(Number(target.slice(1)), n, d, from); else for (const o of [...inRoom]) if (o !== me) await pass(o, n, d, from);
    });
    await page.addInitScript((id) => { window.__peer = id; }, "p" + i);
    await seed(page, { lang: (opts.langs || [])[i] || "en" });
    await page.click("#togetherBtn");
    await page.fill("#toName", name);
  }
  return pages;
}
async function meet(browser, opts) {
  const [a, b] = await players(browser, ["Noor", "Sam"], opts);
  await a.click("#toHost");
  await expect(a.locator("#toStatus")).toContainText("Waiting for your friend");
  const code = await a.locator("#toRoom").textContent();
  expect(code).toMatch(/^[A-Z2-9]{5}$/);
  await b.fill("#toCode", code.toLowerCase());
  await b.click("#toJoin");
  await expect(a.locator("#toWho")).toContainText("Sam");
  await expect(b.locator("#toWho")).toContainText("Noor");
  return [a, b, code];
}
const inLevel = (p, li) => expect.poll(() => p.evaluate(() => [mode, G.li, !!mateHere()])).toEqual(["play", li, true]);
async function start(browser, li = 0, opts) {
  const [a, b, code] = await meet(browser, opts);
  await a.evaluate((n) => play(n), li);
  await inLevel(a, li); await inLevel(b, li);
  return [a, b, code];
}
const toExit = (p) => p.evaluate(() => {
  const [id, room] = Object.entries(G.rooms).find(([, r]) => r.exits.length);
  enterRoom(id, room.exits[0].x, room.exits[0].y);
  for (let i = 0; i < 20; i++) step();
  edges.up = true; step();
});

test.describe.configure({ timeout: 120_000 }); // two browsers at once, drawn in software

test("two players meet with a name and a code; the host's level starts for both and they see each other", async ({ browser }) => {
  const [a, b, code] = await start(browser);
  expect(await a.evaluate(() => [window.__name, window.__config.appId, location.search])).toEqual(["timmy-v1-" + code, "nl.w3nl.timmy", "?room=" + code]);
  // privacy.html names Cloudflare only: without this the library asks Google too
  expect(await a.evaluate(() => window.__config.rtcConfig.iceServers.map((s) => s.urls))).toEqual(["stun:stun.cloudflare.com:3478"]);
  await a.evaluate(() => { held.right = true; });
  await expect.poll(() => b.evaluate(() => COOP.mate.F.x - P.x)).toBeGreaterThan(30);
  await a.evaluate(() => { held.right = false; });
  // drawn, in colours of their own: the guest wears the other outfit on both screens
  expect(await a.evaluate(() => { render(0); let o; asMate(() => { o = OUTFIT; }); return [o === FRIEND_OUTFIT, myOutfit()]; })).toEqual([true, null]);
  expect(await b.evaluate(() => { render(0); let o = 1; asMate(() => { o = OUTFIT; }); return [o, myOutfit() === FRIEND_OUTFIT, OUTFIT]; })).toEqual([null, true, null]);
  expect(await b.evaluate(() => { OVERLAY.length = 0; const n = []; const p = OVERLAY.push; OVERLAY.push = (o) => { n.push(o.text); return p.call(OVERLAY, o); }; render(0); OVERLAY.push = p; return n; })).toContain("Noor");
  noErrors(a); noErrors(b);
});

test("keys, gems, locks, secrets and tools are shared, also from another room and by who comes in later", async ({ browser }) => {
  const [a, b] = await start(browser);
  const did = await a.evaluate(() => {
    const it = [], rooms = Object.values(G.rooms);
    const gm = R.gems.find((x) => !x.secret && !x.hidden); gm.taken = true; G.gems++;
    for (const r of rooms) for (const k of r.items) { k.taken = true; G.keys.add(k.k); it.push(k.k); }
    const sc = rooms.find((r) => r.secrets.length).secrets[0]; sc.found = true; G.secrets++;
    const tl = rooms.flatMap((r) => r.tools)[0]; tl.taken = true; owned.add(tl.t);
    const keep = R, id = Object.keys(G.rooms).find((k) => G.rooms[k].grid.some((row) => row.some((c) => "RGBY".includes(c))));
    R = G.rooms[id]; const y = R.grid.findIndex((row) => row.some((c) => "RGBY".includes(c))), x = R.grid[y].findIndex((c) => "RGBY".includes(c)), c = R.grid[y][x];
    openLock(x, y, c); R = keep;
    return { keys: it.sort(), tool: tl.t, id, x, y, c };
  });
  await expect.poll(() => b.evaluate(() => [G.gems, G.secrets, [...G.keys].sort()])).toEqual([1, 1, [...new Set(did.keys)]]);
  expect(await b.evaluate((d) => [owned.has(d.tool), save.tools.includes(d.tool), G.rooms[d.id].grid[d.y][d.x] === d.c], did)).toEqual([true, true, false]);
  // twice the same fact does nothing, and nonsense is ignored
  expect(await b.evaluate(() => {
    const m = COOP.mate.id, g = COOP.g;
    onNetMessage("facts", { g, f: [...COOP.known] }, m);
    for (const d of [null, 1, { g }, { g, f: 3 }, { g, f: [["x", 1], ["gates", -1], ["__proto__", 1], [null, 2]] }, { g, r: "constructor", c: 1, p: {} }, { g, r: R.id, e: [null, {}, { i: 0, x: "a", y: NaN }] }])
      for (const n of NET_ACTIONS) if (n !== "done" && n !== "stop" && n !== "full" && n !== "hello") onNetMessage(n, d, m);
    return [G.gems, G.gatesOpen];
  })).toEqual([1, false]);
  noErrors(a); noErrors(b);
});

test("a level is done when both stand at the exit, and then for both", async ({ browser }) => {
  const [a, b] = await start(browser);
  await toExit(a);
  expect(await a.evaluate(() => [mode, COOP.atExit])).toEqual(["play", true]);
  await expect.poll(() => b.evaluate(() => COOP.mate.exit)).toBe(true);
  await toExit(b);
  for (const p of [a, b]) {
    await expect(p.locator("#cardTitle")).toHaveText("Level complete!");
    expect(await p.evaluate(() => !!JSON.parse(localStorage.getItem("timmy")).best[0])).toBe(true);
    noErrors(p);
  }
  // and the host's next level takes the guest along
  await a.evaluate(() => play(1));
  await inLevel(b, 1);
});

test("rafts and lifts go by the shared clock, just as they do alone", async ({ page }) => {
  await seed(page);
  expect(await page.evaluate(() => {
    let worst = 0;
    for (let li = 0; li < LEVELS.length; li++) {
      play(li);
      for (const r of Object.values(G.rooms)) {
        if (!r.movers.length) continue;
        R = r; G.powered = true;
        for (const m of r.movers) m.from = { v: m.lift ? m.y : m.x, dir: m.dir };
        P.x = P.y = -5000; P.ride = null;
        for (let n = 1; n <= 1500; n++) { stepMovers(); for (const m of r.movers) worst = Math.max(worst, Math.abs(moverAt(m, n).at - (m.lift ? m.y : m.x))); }
      }
    }
    return worst;
  })).toBeLessThan(4.5); // rounding: at most a step per trip along the track, over 25 seconds
  noErrors(page);
});

test("both see the raft in the same place", async ({ browser }) => {
  const [a, b] = await start(browser, 5);
  for (const p of [a, b]) await p.evaluate(() => { const id = Object.keys(G.rooms).find((k) => G.rooms[k].movers.length), s = G.rooms[id].doors[0]; enterRoom(id, s.x, s.y); });
  await a.waitForTimeout(2500);
  const [x, y] = await Promise.all([a, b].map((p) => p.evaluate(() => [COOP.clock, Date.now()])));
  expect(Math.abs((x[0] - y[0]) - (x[1] - y[1]) * 0.06)).toBeLessThan(20);
  noErrors(a); noErrors(b);
});

test("a creature goes for the nearest player, and one the other beats is gone here too", async ({ browser }) => {
  const [a, b] = await start(browser);
  expect(await a.evaluate(() => {
    const F = COOP.mate.F, me = P, e = { x: F.x + 30, y: F.y, w: 20, h: 20 };
    COOP.mate.room = R.id; F.inv = 0; P.inv = 0; P.x = F.x - 400;
    const keep = coopAim(e), nearMate = keep === me && P !== me; if (keep) P = keep;
    const none = coopAim({ x: P.x + 10, y: P.y, w: 20, h: 20 });
    return [nearMate, none, P === me];
  })).toEqual([true, null, true]);
  const at = await a.evaluate(() => { const [id, r] = Object.entries(G.rooms).find(([, x]) => x.enemies.length); r.enemies[0].dead = 1; return [id, r.enemies[0].cid]; });
  await expect.poll(() => b.evaluate(([id, i]) => { const e = G.rooms[id].enemies.find((x) => x.cid === i); return !e || e.dead > 0; }, at)).toBe(true);
  noErrors(a); noErrors(b);
});

test("creatures are where the one longest in the room sees them, and a beaten boss is beaten for both", async ({ browser }) => {
  const [a, b] = await start(browser, 10); // the marsh, with the toad
  for (const p of [a, b]) { await p.evaluate(() => { const r = G.rooms.poel; enterRoom("poel", r.doors[0].x, r.doors[0].y); }); await p.waitForTimeout(400); }
  await expect.poll(async () => [await a.evaluate(() => leadRoom()), await b.evaluate(() => leadRoom())]).toEqual([true, false]);
  await a.evaluate(() => { const e = R.enemies.find((x) => x.kind === "m"); e.hp = 1; });
  await expect.poll(() => b.evaluate(() => R.enemies.find((x) => x.kind === "m")?.hp)).toBe(1);
  await b.evaluate(() => { R.enemies.find((x) => x.kind === "m").x += 90; });
  await expect.poll(async () => { const at = (p) => p.evaluate(() => R.enemies.find((x) => x.kind === "m").x), [x, y] = await Promise.all([at(a), at(b)]); return Math.abs(x - y); }).toBeLessThan(40);
  await b.evaluate(() => { const e = R.enemies.find((x) => x.kind === "m"); e.hp = 0; e.dead = 1; });
  await expect.poll(() => a.evaluate(() => R.enemies.some((x) => x.kind === "m" && !x.dead))).toBe(false);
  noErrors(a); noErrors(b);
});

test("when the other leaves you play on alone, and the exit works at once", async ({ browser }) => {
  const [a, b] = await start(browser);
  await a.evaluate(() => netLeave());
  await expect.poll(() => b.evaluate(() => COOP.mate)).toBe(null);
  expect(await b.evaluate(() => mode)).toBe("play");
  await toExit(b);
  await expect(b.locator("#cardTitle")).toHaveText("Level complete!");
  noErrors(a); noErrors(b);
});

// the line between the two drops, and comes back
const cut = async (a, b) => { await a.evaluate(() => onNetLeave("p1")); await b.evaluate(() => onNetLeave("p0")); };
const mend = async (a, b) => { await a.evaluate(() => onNetJoin("p1")); await b.evaluate(() => onNetJoin("p0")); };
const best = (p, li = 0) => p.evaluate((n) => { const s = JSON.parse(localStorage.getItem("timmy") || "{}").best?.[n]; return s ? [s.gems, s.secrets] : null; }, li);
// (toExit() itself picks up the gem that lies at the exit of level 1)
const takeGem = (p, i) => p.evaluate((n) => { const gm = Object.values(G.rooms).flatMap((r) => r.gems)[n]; gm.taken = true; G.gems++; }, i);

test("what was picked up just before the end counts for both", async ({ browser }) => {
  const [a, b] = await start(browser);
  await toExit(a);
  await expect.poll(() => b.evaluate(() => COOP.mate.exit)).toBe(true);
  // b takes a gem in the very step before the exit
  await b.evaluate(() => { const gm = Object.values(G.rooms).flatMap((r) => r.gems)[0]; gm.taken = true; G.gems++; coopFinish(true); });
  await expect.poll(() => best(a)).toEqual([2, 0]);
  // a fact that is still on its way when the level is over
  const late = await a.evaluate(() => { const x = [...COOP.over.at(-1).byName.keys()].find((n) => n.startsWith("g:") && !COOP.over.at(-1).known.has(n)), s = [...COOP.over.at(-1).byName.keys()].find((n) => n.startsWith("s:")); onNetMessage("facts", { g: COOP.over.at(-1).g, f: [[x, 1], [s, 1], ["nonsense", 1], null] }, COOP.mate.id); return x; });
  expect(late).toMatch(/^g:/);
  expect(await best(a)).toEqual([3, 1]);
  noErrors(a); noErrors(b);
});

test("who lost the line before the end gets the level when they are back, also when the host plays on", async ({ browser }) => {
  const [a, b] = await start(browser);
  await cut(a, b);
  await takeGem(a, 0); await takeGem(b, 1);
  await toExit(a);
  await expect(a.locator("#cardTitle")).toHaveText("Level complete!");
  await a.evaluate(() => { for (let n = 0; n < LEVELS.length + 2; n++) { play(1 + n % 2); coopFinish(true); } play(1); }); // many more levels in the meantime
  expect(await a.evaluate(() => COOP.over.length)).toBe(1); // only the one they shared is kept
  expect(await best(b)).toBe(null);
  await mend(a, b);
  await inLevel(b, 1); // taken along to the level of now
  expect(await best(b, 2)).toBe(null); // one that b never played stays open
  expect(await best(b)).toEqual([3, 0]);
  await expect.poll(() => best(a)).toEqual([3, 0]); // and what the other had found counts too
  noErrors(a); noErrors(b);
});

test("a guest whose host is away chooses levels alone, and is not pulled out of one", async ({ browser }) => {
  const [a, b] = await start(browser);
  await cut(a, b);
  await b.evaluate(() => pause());
  await expect(b.locator("#card button")).toHaveText(["Carry on", "Start again", "🎮 Controls", "⚙️ Settings", "🗺️ World map", "👋 Leave the room"]);
  await b.getByRole("button", { name: "World map" }).click();
  await b.evaluate(() => play(2));
  expect(await b.evaluate(() => [mode, G.li, coopOn()])).toEqual(["play", 2, false]);
  await mend(a, b);
  await expect.poll(() => b.evaluate(() => COOP.mate && COOP.mate.name)).toBe("Noor");
  await a.evaluate(() => play(1));
  await expect.poll(() => b.evaluate(() => COOP.mate.li)).toBe(1);
  expect(await b.evaluate(() => [mode, G.li])).toEqual(["play", 2]);
  await b.evaluate(() => { openMap(); play(3); }); // now the host chooses again
  await expect(b.locator("#toGo")).toBeVisible();
  await b.click("#toGo");
  await inLevel(b, 1);
  noErrors(a); noErrors(b);
});

test("a guest finds the host again who comes back under a new id before the old one has gone", async ({ browser }) => {
  const [a, b] = await start(browser);
  const hello = await a.evaluate(() => ({ ...myHello(), name: "Noor again", g: "", li: -1 }));
  expect(await b.evaluate((d) => {
    const to = [], keep = NET.send.hello;
    NET.send.hello = (x, id) => to.push(id);
    onNetJoin("p9"); onNetMessage("hello", d, "p9"); // nothing goes to somebody else while the host is there
    const before = [...to, COOP.mate.name];
    onNetLeave("p0");
    NET.send.hello = keep;
    const after = [...to, COOP.mate.name];
    // one who leaves first is not waited for
    onNetMessage("hello", d, "p8"); onNetLeave("p8"); onNetLeave("p9");
    return [before, after, COOP.mate];
  }, hello)).toEqual([["Noor"], ["p9", "Noor again"], null]);
  noErrors(a); noErrors(b);
});

test("the pause menu: the world goes on, and only the host starts again or goes to the map (which calls the guest back)", async ({ browser }) => {
  const [a, b] = await start(browser);
  await b.evaluate(() => pause());
  await expect(b.locator("#card button")).toHaveText(["Carry on", "🎮 Controls", "⚙️ Settings", "👋 Leave the room"]);
  await expect.poll(() => a.evaluate(() => COOP.mate.away)).toBe(true);
  const c = await b.evaluate(() => COOP.clock);
  await expect.poll(() => b.evaluate(() => COOP.clock)).toBeGreaterThan(c + 20);
  await a.evaluate(() => pause());
  await a.getByRole("button", { name: "World map" }).click();
  await expect(b.locator("#together")).toBeVisible();
  await expect(b.locator("#toStatus")).toContainText("Noor is choosing a level");
  await b.evaluate(() => play(2)); // the guest cannot start one alone
  expect(await b.evaluate(() => mode)).toBe("together");
  noErrors(a); noErrors(b);
});

test("a third player finds the room full", async ({ browser }) => {
  const [a, b, c] = await players(browser, ["Noor", "Sam", "Kim"]);
  await a.click("#toHost");
  const code = await a.locator("#toRoom").textContent();
  await b.fill("#toCode", code); await b.click("#toJoin");
  await expect(a.locator("#toWho")).toContainText("Sam");
  await c.fill("#toCode", code); await c.click("#toJoin");
  await expect(c.locator("#toStatus")).toContainText("already in that room");
  await expect(a.locator("#toWho")).toContainText("Sam");
  noErrors(a); noErrors(b); noErrors(c);
});

test("other levels in the other game: a clear message instead of a broken level", async ({ browser }) => {
  const [a, b] = await players(browser, ["Noor", "Sam"]);
  await b.evaluate(() => { printOnce = "other"; });
  await a.click("#toHost");
  await b.fill("#toCode", await a.locator("#toRoom").textContent()); await b.click("#toJoin");
  await expect(a.locator("#toStatus")).toContainText("different versions");
  await expect(b.locator("#toStatus")).toContainText("different versions");
  await expect(a.locator("#toGo")).toBeDisabled();
  noErrors(a); noErrors(b);
});

test("the screen: a name is kept and typed freely, a link fills in the code, in Dutch too, and Escape goes back", async ({ page }) => {
  await seed(page, { lang: "nl" });
  await page.click("#togetherBtn");
  await expect(page.locator("#toTitle2")).toHaveText("👥 Samen spelen");
  await page.fill("#toName", "");
  await page.locator("#toName").pressSequentially("Qp Daw m"); // letters that are game keys elsewhere, and a space
  await expect(page.locator("#toName")).toHaveValue("Qp Daw m");
  expect(await page.evaluate(() => [mode, localStorage.getItem("timmy-name"), coopName("a\u0000 very long name indeed")])).toEqual(["together", "Qp Daw m", "a very long na"]);
  await page.keyboard.press("Escape");
  await expect(page.locator("#title")).toBeVisible();
  await page.goto("/?room=abcde");
  await expect(page.locator("#toCode")).toHaveValue("ABCDE");
  await expect(page.locator("#toName")).toHaveValue("Qp Daw m");
  await expect(page.locator("#toJoin")).toBeFocused();
  for (const [width, height] of [[960, 540], [740, 360], [390, 844]]) {
    await page.setViewportSize({ width, height });
    expect(await page.evaluate(() => { const p = $("together").querySelector(".panel"); return p.scrollWidth <= p.clientWidth; }), `${width}x${height}`).toBe(true);
  }
  noErrors(page);
});
