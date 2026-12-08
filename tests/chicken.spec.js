// Tiny Chicken (tiny-chicken/): the title, the hard moves of Candyfloss Farm, the animals and the end.
// Like Timmy's tests, everything is simulated with step() inside one page.evaluate, so it never depends on speed.
const { test, expect } = require("@playwright/test");

async function open(page, lang = "en") {
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") page.errors.push(m.text()); });
  await page.addInitScript(() => {
    try { localStorage.removeItem("tiny-chicken"); } catch (e) {}
    // run n steps, with fn(i) giving the keys to hold ({ right, jump, tap, ... }); stops early when until() is true
    window.run = (n, fn, until) => {
      for (let i = 0; i < n; i++) {
        const k = (fn && fn(i)) || {};
        for (const q in held) held[q] = !!k[q];
        if (k.tap) edges.jump = true;
        if (k.peck) edges.down = true;
        step();
        if (until && until()) return i;
      }
      return -1;
    };
    // put Tiny on a cell (feet on row y) and make it her checkpoint
    window.put = (x, y) => { P.x = x * TS + 8; P.y = (y + 1) * TS; P.vx = P.vy = 0; P.ground = true; check = { x: P.x, y: P.y }; };
  });
  await page.goto(`/tiny-chicken/?lang=${lang}`);
  await expect.poll(() => page.evaluate(() => typeof mode !== "undefined" && mode)).toBe("title");
}
const noErrors = (page) => expect(page.errors, page.errors.join("\n")).toEqual([]);

test("the title screen in English and Dutch", async ({ page }) => {
  await open(page, "en");
  await expect(page.locator("#playBtn")).toHaveText("▶ Play");
  await expect(page.locator("#levelName")).toHaveText("Candyfloss Farm");
  await open(page, "nl");
  await expect(page.locator("#playBtn")).toHaveText("▶ Spelen");
  await expect(page.locator("#levelName")).toHaveText("Suikerspinboerderij");
  await page.click("#playBtn");
  await expect(page.locator("#hud")).toBeVisible();
  await expect(page.locator("#chicks")).toHaveText("0/3");
  noErrors(page);
});

test("walking, jumping, flapping and fluttering", async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    startGame(); put(3, 17);
    run(30, () => ({ right: true }));
    const walked = P.x > 3 * TS + 8 + 30;
    run(1, () => ({ tap: true, jump: true }));
    let top = P.y; run(40, () => ({ jump: true }), () => { top = Math.min(top, P.y); return P.ground; });
    const jump = (18 * TS - top) / TS;
    put(3, 17); run(1, () => ({ tap: true, jump: true }));
    let top2 = P.y; run(60, (i) => ({ jump: true, tap: i === 18 }), () => { top2 = Math.min(top2, P.y); return P.ground; });
    const flap = (18 * TS - top2) / TS;
    // flutter: holding jump while falling keeps her falling slowly
    put(3, 10); P.ground = false; run(20, () => ({ jump: true }));
    const flutter = P.vy;
    return { walked, jump, flap, flutter };
  });
  expect(r.walked).toBe(true);
  expect(r.jump).toBeGreaterThan(3.2);
  expect(r.jump).toBeLessThan(4);
  expect(r.flap).toBeGreaterThan(r.jump + 1);
  expect(r.flutter).toBeLessThanOrEqual(0.7);
  noErrors(page);
});

test("the pig bounces Tiny up onto the haystack, where chick 1 waits", async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    startGame(); put(15, 17);
    const pig = animals.find((a) => a.k === "p");
    let bounced = false;
    run(600, (i) => {
      if (P.vy < -7) bounced = true;
      return bounced ? { jump: true, right: true } : { tap: i === 0, jump: true, right: P.x < pig.x - 2 };
    }, () => bounced && P.ground);
    run(30, () => ({ right: true }), () => stats.chicks > 0);
    return { y: P.y / TS, bounced, chicks: stats.chicks, follow: chicks.some((c) => c.follow) };
  });
  expect(r.bounced).toBe(true);
  expect(r.y).toBe(12); // on top of the haystack
  expect(r.chicks).toBe(1);
  expect(r.follow).toBe(true);
  noErrors(page);
});

test("ducks carry Tiny, the water sends her back to her nest", async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    startGame();
    const duck = animals.filter((a) => a.k === "d")[1];
    P.x = duck.x; P.y = duck.y - 40; P.vx = P.vy = 0;
    run(60);
    const rides = P.ride === duck;
    // the nest on the island is a checkpoint
    put(46, 17); const nest0 = nests.find((n) => n.x < 60 * TS);
    run(80, () => ({ right: true }), () => nest0.on);
    const nest = nest0.on;
    // into the water: back to the nest
    P.x = 40 * TS; P.y = 18 * TS; P.vx = P.vy = 0; P.ground = false;
    animals.filter((a) => a.k === "d").forEach((a) => { a.hx = a.x = 10 * TS; });
    run(60);
    return { rides, nest, x: Math.floor(P.x / TS), y: P.y / TS };
  });
  expect(r.rides).toBe(true);
  expect(r.nest).toBe(true);
  expect(r.x).toBe(47);
  expect(r.y).toBe(18);
  noErrors(page);
});

test("the chicken ladder goes up to the hayloft and chick 2", async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    startGame(); put(105, 17);
    run(200, () => ({ up: true }), () => P.ground && P.y <= 8 * TS);
    const loft = P.y / TS;
    run(300, () => ({ right: true, jump: P.x > 111 * TS && P.x < 113 * TS, tap: P.ground && P.x > 111 * TS && P.x < 112 * TS }), () => stats.chicks > 0);
    // and down again
    put(106, 7); P.x = 105 * TS + 8;
    run(200, () => ({ down: true }), () => P.ground && P.y >= 18 * TS);
    return { loft, chicks: stats.chicks, down: P.y / TS };
  });
  expect(r.loft).toBe(8);
  expect(r.chicks).toBe(1);
  expect(r.down).toBe(18);
  noErrors(page);
});

test("jump and flap onto the barn's haystack; the cow carries Tiny", async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    startGame();
    Math.random = () => 0.5; // no surprise pauses for the cow
    const cow = animals.find((a) => a.k === "c");
    cow.x = cow.min = cow.max = 108 * TS;
    put(121, 17);
    run(80, (i) => ({ right: true, jump: true, tap: i === 0 }));
    const noFlap = P.y <= 14 * TS && P.ground;
    put(121, 17);
    let flapped = false;
    run(200, (i) => {
      const k = { right: true, jump: true, tap: i === 0 };
      if (!flapped && i > 2 && P.vy > -1) { k.tap = true; flapped = true; }
      return k;
    }, () => P.ground && P.y <= 14 * TS);
    const withFlap = P.y / TS;
    cow.min = 106 * TS; cow.max = 120 * TS; cow.pause = 0;
    P.x = cow.x; P.y = cow.y - 40; P.vx = P.vy = 0;
    run(30);
    const x0 = P.x, cx0 = cow.x;
    run(120);
    return { noFlap, withFlap, rides: P.ride === cow, carried: Math.abs((P.x - x0) - (cow.x - cx0)) < 1 && cow.x !== cx0 };
  });
  expect(r.noFlap).toBe(false);
  expect(r.withFlap).toBe(14);
  expect(r.rides).toBe(true);
  expect(r.carried).toBe(true);
  noErrors(page);
});

test("thistles and the goose cost a feather; a stomp makes the goose dizzy", async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    startGame();
    put(63, 17); run(40, () => ({ right: true }));
    const thistle = P.feathers;
    const goose = animals.find((a) => a.k === "g" && a.y === 18 * TS); // the one in the sheep meadow
    put(goose.x / TS - 3, 17); P.inv = 0; P.feathers = 3;
    run(120, () => ({}), () => P.feathers < 3);
    const nipped = P.feathers;
    // drop onto her head
    P.inv = 0; P.x = goose.x; P.y = goose.y - 50; P.vx = P.vy = 0; P.ground = false;
    run(40, () => ({}), () => goose.dizzy > 0);
    // all feathers gone: back to the nest with three new ones
    const dizzy = goose.dizzy > 0;
    P.feathers = 1; P.inv = 0; hurt(P.x + 10, "test");
    run(60);
    return { thistle, nipped, dizzy, feathers: P.feathers, atCheck: Math.abs(P.x - check.x) < 1 };
  });
  expect(r.thistle).toBe(2);
  expect(r.nipped).toBe(2);
  expect(r.dizzy).toBe(true);
  expect(r.feathers).toBe(3);
  expect(r.atCheck).toBe(true);
  noErrors(page);
});

test("the blossom tree: branches up to chick 3 and the golden worm", async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    startGame();
    animals.filter((a) => a.k === "g").forEach((a) => { a.dizzy = 99999; });
    put(152, 13);
    run(90, (i) => ({ right: i > 2 && i < 30, jump: i < 25, tap: i === 0 }));
    const b1 = P.y / TS;
    run(90, (i) => ({ right: i < 10, jump: i < 25, tap: i === 0 }));
    const b2 = P.y / TS;
    run(60, () => ({ right: true }), () => stats.chicks > 0);
    const chick = stats.chicks;
    put(155, 7);
    run(90, (i) => ({ left: i > 3 && i < 30, jump: i < 25, tap: i === 0 }));
    const b3 = P.y / TS;
    run(60, () => ({ left: true }), () => stats.gold);
    return { b1, b2, b3, chick, gold: stats.gold };
  });
  expect(r.b1).toBe(11);
  expect(r.b2).toBe(8);
  expect(r.chick).toBe(1);
  expect(r.b3).toBe(5);
  expect(r.gold).toBe(true);
  noErrors(page);
});

test("worms, eggs and sleeping", async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    startGame(); put(5, 17);
    run(80, () => ({ right: true }), () => stats.worms > 0);
    const worm = stats.worms;
    run(20); // let her finish slurping
    // peck a worm in front of her
    const w = worms.find((v) => !v.got && !v.gold && v.y === 18 * TS);
    put(Math.floor(w.x / TS) - 1, w.y / TS - 1); P.x = w.x - 9; P.face = 1;
    run(2, (i) => ({ peck: i === 0 }));
    const pecked = w.got;
    run(320);
    const eggs = stats.eggs;
    run(320);
    return { worm, pecked, eggs, sleep: P.sleep };
  });
  expect(r.worm).toBe(1);
  expect(r.pecked).toBe(true);
  expect(r.eggs).toBe(1);
  expect(r.sleep).toBe(true);
  noErrors(page);
});

test("the coop: only with all three chicks, then the party card", async ({ page }) => {
  await open(page, "en");
  await page.click("#playBtn");
  const before = await page.evaluate(() => {
    put(170, 17);
    run(200, () => ({ right: true }), () => P.said > 0);
    return { mode, said: P.said > 0 };
  });
  expect(before).toEqual({ mode: "play", said: true });
  await page.evaluate(() => {
    for (const c of chicks) { c.follow = true; c.x = P.x; c.y = P.y; }
    stats.chicks = chicks.length;
    put(170, 17);
    run(400, () => ({ right: mode === "play" }), () => !document.getElementById("card").hidden);
  });
  await expect(page.locator("#card")).toBeVisible();
  await expect(page.locator("#cardTitle")).toContainText("Everyone is home");
  const best = await page.evaluate(() => JSON.parse(localStorage.getItem("tiny-chicken")));
  expect(best.total).toBeGreaterThan(30);
  await page.locator("#cardBtns button").first().click();
  await expect.poll(() => page.evaluate(() => mode)).toBe("play");
  noErrors(page);
});

test("pause card and touch buttons on a phone-sized screen", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 740, height: 360 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await open(page, "nl");
  await page.click("#playBtn");
  await expect(page.locator("#touch")).toBeVisible();
  await page.click("#pauseBtn");
  await expect(page.locator("#cardTitle")).toHaveText("Pauze");
  await page.locator("#cardBtns button").first().click();
  await expect.poll(() => page.evaluate(() => mode)).toBe("play");
  noErrors(page);
  await context.close();
});
