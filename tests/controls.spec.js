// Walking, jumping, running, the belly slide, planks, ladders and the menus, with the keyboard and in simulation.
const { test, expect } = require("@playwright/test");
const { seed, enter, noErrors } = require("./helpers");

const TS = 32;
const FLAT = [
  "#                                                  #",
  "#                                                  #",
  "#                                                  #",
  "#                                                  #",
  "#                                                  #",
  "#                                                  #",
  "#   @                                              #",
  "####################################################"
];

test.beforeEach(async ({ page }) => { await seed(page); });
test.afterEach(async ({ page }) => { noErrors(page); });

test("walk and jump with the keyboard", async ({ page }) => {
  await enter(page, 0);
  const x0 = await page.evaluate(() => P.x);
  await page.keyboard.down("ArrowRight");
  await page.waitForTimeout(400);
  await page.keyboard.up("ArrowRight");
  expect(await page.evaluate(() => P.x)).toBeGreaterThan(x0 + 30);
  await page.keyboard.down("Space");
  await expect.poll(() => page.evaluate(() => !P.onGround)).toBe(true);
  await page.keyboard.up("Space");
  await expect.poll(() => page.evaluate(() => P.onGround)).toBe(true);
});

test("Timmy jumps just over 3 tiles up and at least 4 across from walking", async ({ page }) => {
  await enter(page, 0);
  const r = await page.evaluate((FLAT) => {
    arena(FLAT);
    const feet = P.y + P.h; let top = feet;
    run(80, (i) => { held.jump = true; edges.jump = i === 0; top = Math.min(top, P.y + P.h); });
    held.jump = false; run(40);
    const up = feet - top;
    // across: walk a few steps (no run-up yet), then jump
    arena(FLAT);
    run(8, () => { held.right = true; });
    const x0 = P.x;
    let landed = null;
    run(80, (i) => { held.right = true; held.jump = true; edges.jump = i === 0; if (i > 4 && P.onGround && landed === null) landed = P.x; });
    return { up, across: landed - x0 };
  }, FLAT);
  expect(r.up).toBeGreaterThanOrEqual(3 * TS + 8); // enough to land on a block 3 tiles higher
  expect(r.up).toBeLessThan(4.5 * TS);
  expect(r.across).toBeGreaterThanOrEqual(4 * TS);
});

test("keep walking and Timmy speeds up to running by himself", async ({ page }) => {
  await enter(page, 0);
  const r = await page.evaluate((FLAT) => {
    arena(FLAT);
    run(10, () => { held.right = true; });
    const early = Math.abs(P.vx);
    run(90, () => { held.right = true; });
    return { early, late: Math.abs(P.vx), walk: PHYS.walk, top: PHYS.run };
  }, FLAT);
  expect(r.early).toBeLessThanOrEqual(r.walk + 0.01);
  expect(r.late).toBeGreaterThan(r.walk + 1);
  expect(r.late).toBeLessThanOrEqual(r.top + 0.01);
});

test("the belly slide knocks a beetle over without hurting Timmy", async ({ page }) => {
  await enter(page, 0);
  const r = await page.evaluate((FLAT) => {
    const map = FLAT.slice(); map[6] = "#   @      w                                       #";
    arena(map);
    run(12, () => { held.right = true; });
    edges.down = true; held.down = true; step(); held.down = false;
    const sliding = P.slide > 0;
    run(60, () => { held.right = true; });
    return { sliding, dead: R.enemies[0].dead > 0, hearts: P.hearts };
  }, FLAT);
  expect(r.sliding).toBe(true);
  expect(r.dead).toBe(true);
  expect(r.hearts).toBe(3);
});

test("look up scrolls the camera and Timmy sits when idle", async ({ page }) => {
  await enter(page, 0);
  const r = await page.evaluate(() => {
    const map = Array.from({ length: 20 }, (_, y) =>
      y === 13 ? "##############" : y === 12 ? "#   @        #" : "#            #");
    arena(map);
    run(12);
    const before = cam.y;
    held.up = true; run(20);
    const looking = cam.y;
    const lookingUp = P.look;
    run(310);
    const idleWhileLooking = P.idle;
    held.up = false; run(20);
    const neutral = cam.y;
    held.down = true; run(20);
    const lookingDown = cam.y;
    const lookingLower = P.look;
    held.down = false; run(320);
    return { before, looking, neutral, lookingDown, lookingUp, lookingLower, idleWhileLooking, idle: P.idle };
  });
  expect(r.looking).toBeLessThan(r.before - 80);
  expect(r.lookingUp).toBeLessThan(-100);
  expect(r.lookingDown).toBeGreaterThan(r.neutral + 20);
  expect(r.lookingLower).toBeGreaterThan(100);
  expect(r.idleWhileLooking).toBe(0);
  expect(r.idle).toBeGreaterThanOrEqual(300);
});

test("sitting faces the player and the phone appears after a longer wait", async ({ page }) => {
  const result = await page.evaluate((map) => {
    play(0); arena(map); run(320);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 96;
    const previous = g; g = canvas.getContext("2d");
    const picture = () => { g.clearRect(0, 0, 96, 96); drawSittingPlayer(37, 45, 50); return canvas.toDataURL(); };
    let front, otherDirection, phone;
    try {
      P.face = 1; P.idle = 479; front = picture();
      P.face = -1; otherDirection = picture();
      P.idle = 480; phone = picture();
    } finally { g = previous; }
    held.right = true; step();
    return { front, otherDirection, phone, idleAfterMoving: P.idle };
  }, FLAT);
  expect(result.front).toBe(result.otherDirection);
  expect(result.phone).not.toBe(result.front);
  expect(result.idleAfterMoving).toBe(0);
});

test("doing nothing longer: a photo with a flash every minute, a wave every five, and asleep after half an hour", async ({ page }) => {
  const r = await page.evaluate((map) => {
    play(0); arena(map); run(10);
    const poses = [300, 480, 3600, 3624, 3700, 7224, 18000, 18100, 18200, 21624, 107999, 108000, 200000].map((n) => idlePose(n));
    // the camera clicks once a minute, in step(), never on a five-minute wave
    let clicks = 0; const shutter = SFX.shutter; SFX.shutter = () => clicks++;
    P.idle = 3600; for (let i = 0; i < 60; i++) step();
    const oneMinute = clicks;
    P.idle = 18000; for (let i = 0; i < 60; i++) step();
    SFX.shutter = shutter;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 96;
    const previous = g; g = canvas.getContext("2d");
    const picture = (n, t = 50) => { P.idle = n; g.clearRect(0, 0, 96, 96); drawPlayer(37, 45, t); return canvas.toDataURL(); };
    let pics;
    try { pics = { phone: picture(600), photo: picture(3610), flash: picture(3626), wave: picture(18030), sleep: picture(108000), later: picture(108000, 110) }; }
    finally { g = previous; }
    held.right = true; step();
    return { poses, oneMinute, atFive: clicks - oneMinute, pics, idleAfterMoving: P.idle };
  }, FLAT);
  expect(r.poses).toEqual(["sit", "phone", "photo", "photo", "phone", "photo", "wave", "wave", "phone", "photo", "phone", "sleep", "sleep"]);
  expect(r.oneMinute).toBe(1);
  expect(r.atFive).toBe(0);
  const p = r.pics;
  expect(new Set([p.phone, p.photo, p.flash, p.wave, p.sleep]).size).toBe(5);
  expect(p.later).not.toBe(p.sleep); // the z's rise
  expect(r.idleAfterMoving).toBe(0);
});

test("the idle poses cope with a cached script one version older (no idlePose, idleSound or SFX.shutter)", async ({ page }) => {
  const r = await page.evaluate((map) => {
    play(0); arena(map); run(10);
    const shutter = SFX.shutter, pose = window.idlePose, sound = window.idleSound;
    const out = [];
    try {
      SFX.shutter = undefined; // an older audio.js: the photo still flashes, without a click
      P.idle = 3600; for (let i = 0; i < 60; i++) step();
      window.idlePose = undefined; // an older game.js: the new draw.js falls back on sitting and the phone
      P.idle = 600; render(1);
      window.idleSound = undefined; // and the new map.js walks on without it
      openMap(0); for (let i = 0; i < 10; i++) stepMap();
      out.push("ok");
    } catch (e) { out.push(e.message); }
    finally { SFX.shutter = shutter; window.idlePose = pose; window.idleSound = sound; mode = "play"; }
    return out;
  }, FLAT);
  expect(r).toEqual(["ok"]);
});

test("Timmy tilts his head towards his gaze facing either way", async ({ page }) => {
  const rotations = await page.evaluate(() => {
    arena(Array.from({ length: 20 }, (_, y) =>
      y === 13 ? "##############" : y === 12 ? "#   @        #" : "#            #"));
    run(12);
    const original = g.rotate;
    const result = [];
    try {
      g.rotate = function (angle) { result.push(angle); return original.call(this, angle); };
      for (const face of [1, -1]) {
        P.face = face; P.look = -LOOK_DISTANCE;
        drawPlayer(P.x, P.y, 10);
      }
    } finally { g.rotate = original; }
    return result;
  });
  expect(rotations).toHaveLength(2);
  expect(rotations[0]).toBeLessThan(0);
  expect(rotations[1]).toBeGreaterThan(0);
});

test("looking stops at the top and bottom edges of a room", async ({ page }) => {
  const r = await page.evaluate(() => {
    const top = Array.from({ length: 20 }, (_, y) =>
      y === 3 ? "##############" : y === 2 ? "#   @        #" : "#            #");
    arena(top);
    held.up = true; run(30);
    const topCam = cam.y;

    const bottom = Array.from({ length: 20 }, (_, y) =>
      y === 19 ? "##############" : y === 18 ? "#   @        #" : "#            #");
    arena(bottom);
    held.down = true; run(30);
    return { topCam, bottomCam: cam.y, bottomEdge: R.h * TS - view().vh };
  });
  expect(r.topCam).toBeGreaterThanOrEqual(0);
  expect(r.topCam).toBeLessThan(1);
  expect(r.bottomCam).toBeLessThanOrEqual(r.bottomEdge);
  expect(r.bottomCam).toBeGreaterThan(r.bottomEdge - 1);
});

test("holding down while still lets Timmy crawl under a low ceiling", async ({ page }) => {
  await enter(page, 0);
  const r = await page.evaluate(() => {
    arena([
      "#            #",
      "#            #",
      "#            #",
      "#            #",
      "#            #",
      "#    #####   #",
      "# @          #",
      "##############"
    ]);
    run(8);
    held.down = true; edges.down = true; step(); edges.down = false;
    const height = P.h;
    held.right = true; run(200);
    return { height, x: P.x, crawling: P.crawl, gait: P.walk };
  });
  expect(r.height).toBe(24);
  expect(r.crawling).toBe(true);
  expect(r.x).toBeGreaterThan(9 * TS);
  expect(r.gait).toBeGreaterThan(0);
});

test("a fall shows the death state before returning to the checkpoint", async ({ page }) => {
  await enter(page, 0);
  const r = await page.evaluate(() => {
    arena(["#      #", "#      #", "#  @   #", "########"]);
    P.hearts = 1;
    P.y = R.h * TS + 50;
    P.onGround = false;
    step();
    const dying = mode;
    run(42);
    return { dying, mode, hearts: P.hearts, checkpointY: (G.check.y + 1) * TS - P.h, y: P.y };
  });
  expect(r.dying).toBe("death");
  expect(r.mode).toBe("play");
  expect(r.hearts).toBe(3);
  expect(r.y).toBe(r.checkpointY);
});

test("arriving or respawning while crawling places Timmy on the checkpoint floor", async ({ page }) => {
  const result = await page.evaluate(() => {
    arena(["#      #", "#      #", "#  @   #", "########"]);
    P.crawl = true; P.h = CRAWL_H;
    enterRoom("arena", 3, 2);
    const arrival = { height: P.h, feet: P.y + P.h };
    P.crawl = true; P.h = CRAWL_H;
    respawn("Oops"); run(42);
    return { arrival, respawn: { height: P.h, feet: P.y + P.h } };
  });
  expect(result.arrival).toEqual({ height: 40, feet: 3 * TS });
  expect(result.respawn).toEqual(result.arrival);
});

test("held keyboard and controller movement resumes after death without replaying presses", async ({ page }) => {
  const result = await page.evaluate((map) => {
    const results = [];
    for (const [device, release] of [["keyboard", false], ["controller", false], ["keyboard", true], ["controller", true]]) {
      arena(map);
      keysDown.clear(); for (const k in padPrev) delete padPrev[k];
      window.__nativePad = null;
      respawn("Oops");
      if (device === "keyboard") {
        dispatchEvent(new KeyboardEvent("keydown", { code: "ArrowRight" }));
        dispatchEvent(new KeyboardEvent("keydown", { code: "Space" }));
      } else {
        window.__nativePad = { buttons: Array(16).fill(false), axes: [] };
        window.__nativePad.buttons[15] = window.__nativePad.buttons[0] = true; pollPad();
      }
      if (release) {
        if (device === "keyboard") {
          dispatchEvent(new KeyboardEvent("keyup", { code: "ArrowRight" }));
          dispatchEvent(new KeyboardEvent("keyup", { code: "Space" }));
        } else { window.__nativePad.buttons[15] = window.__nativePad.buttons[0] = false; pollPad(); }
      }
      run(42);
      const restored = held.right, pressed = !!edges.jump, x = P.x;
      run(10);
      results.push({ device, release, restored, pressed, moved: P.x > x });
    }
    keysDown.clear(); window.__nativePad = null;
    return results;
  }, FLAT);
  for (const r of result) {
    expect(r.restored, r.device).toBe(!r.release);
    expect(r.pressed, r.device).toBe(false);
    expect(r.moved, r.device).toBe(!r.release);
  }
});

test("↓ standing still on a plank drops Timmy through it", async ({ page }) => {
  await enter(page, 0);
  const r = await page.evaluate(() => {
    arena([
      "#          #",
      "#    @     #",
      "#  ======  #",
      "#          #",
      "#          #",
      "############"
    ]);
    run(10);
    const on = P.y + P.h;
    edges.down = true; held.down = true; step(); held.down = false;
    run(60);
    return { on, after: P.y + P.h, ground: P.onGround };
  });
  expect(r.on).toBe(2 * TS); // feet on the plank (row 2)
  expect(r.after).toBe(5 * TS);
  expect(r.ground).toBe(true);
});

test("climb a ladder up with ↑", async ({ page }) => {
  await enter(page, 0);
  const r = await page.evaluate(() => {
    arena([
      "#          #",
      "#          #",
      "#          #",
      "#   =|==   #",
      "#    |     #",
      "#    |     #",
      "#    |     #",
      "#    @     #",
      "############"
    ]);
    const y0 = P.y;
    run(240, () => { held.up = true; });
    held.up = false; run(10);
    return { feet: P.y + P.h, ground: P.onGround, climb: P.climb };
  });
  expect(r.feet).toBe(3 * TS); // on top of the ladder, on the plank at row 3
  expect(r.climb).toBe(false);
  expect(r.ground).toBe(true);
});

test("climb a rope both ways and jump between ropes without standing in mid-air", async ({ page }) => {
  await enter(page, 0);
  const r = await page.evaluate(() => {
    arena([
      "#              #",
      "#   q  q       #",
      "#   q  q       #",
      "#   q  q       #",
      "#   q  q       #",
      "#   q  q       #",
      "#   q  q       #",
      "#   @          #",
      "################"
    ]);
    held.up = true; run(200);
    const top = P.climb && !P.onGround && P.y + P.h <= 2 * TS;
    const y = P.y;
    held.up = false; held.down = true; run(25);
    const down = P.climb && P.y > y + 40;
    held.down = false; held.up = held.right = held.jump = edges.jump = true;
    let caught = false;
    for (let i = 0; i < 50; i++) {
      if (i) edges.jump = false;
      step();
      if (P.climb && centreCol() === 7) { caught = true; break; }
    }
    held.up = held.jump = false; held.right = true; step();
    const released = !P.climb;
    return { top, down, caught, released };
  });
  expect(r).toEqual({ top: true, down: true, caught: true, released: true });
});

test("Escape pauses and goes back to the game; Tab opens the tool wheel", async ({ page }) => {
  await enter(page, 0);
  await page.keyboard.press("Escape");
  await expect(page.locator("#card")).toBeVisible();
  expect(await page.evaluate(() => mode)).toBe("pause");
  await page.keyboard.press("Escape");
  await expect.poll(() => page.evaluate(() => mode)).toBe("play");
  await page.evaluate(() => { owned.add("umbrella"); });
  await page.keyboard.press("Tab");
  await expect(page.locator("#wheel")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect.poll(() => page.evaluate(() => mode)).toBe("play");
});
