// The things in a room: gems, keys and locks, doors, spikes, pits, tools, friends, clouds, icicles and secrets.
// Each test builds a small arena (see helpers.js) and plays it step by step.
const { test, expect } = require("@playwright/test");
const { seed, enter, noErrors } = require("./helpers");

const TS = 32;

test.beforeEach(async ({ page }) => { await seed(page); await enter(page, 0); });
test.afterEach(async ({ page }) => { noErrors(page); });

test("walking over a gem picks it up", async ({ page }) => {
  const r = await page.evaluate(() => {
    arena(["#            #", "# @  o  o    #", "##############"]);
    const g0 = G.gems;
    run(80, () => { held.right = true; });
    return { got: G.gems - g0, left: R.gems.filter((g) => !g.taken).length };
  });
  expect(r).toEqual({ got: 2, left: 0 });
});

test("a key opens the whole lock of its colour, and stays yours", async ({ page }) => {
  const r = await page.evaluate(() => {
    arena([
      "#              #",
      "#      RR      #",
      "# @ r  RR      #",
      "################"
    ]);
    run(90, () => { held.right = true; });
    return { key: G.keys.has("r"), locks: R.grid.flat().filter((c) => c === "R").length, x: P.x };
  });
  expect(r.key).toBe(true);
  expect(r.locks).toBe(0);
  expect(r.x).toBeGreaterThan(9 * TS);
});

test("a lock without its key stays shut", async ({ page }) => {
  const r = await page.evaluate(() => {
    arena(["#            #", "#     R      #", "# @   R      #", "##############"]);
    run(90, () => { held.right = true; });
    return { locks: R.grid.flat().filter((c) => c === "R").length, x: P.x };
  });
  expect(r.locks).toBe(2);
  expect(r.x).toBeLessThan(6 * TS);
});

test("↑ at a door takes Timmy through to its partner, which becomes the checkpoint", async ({ page }) => {
  const r = await page.evaluate(() => {
    const other = buildRoom("other", { name: "Other", theme: "cave", map: ["#         #", "#     9   #", "###########"] });
    G.rooms.other = other;
    arena(["#           #", "#   @  9    #", "#############"]);
    run(60, () => { held.right = P.x < 7 * TS; });
    run(1, () => { held.right = false; edges.up = true; held.up = true; });
    held.up = false;
    run(40);
    return { room: R.id, mode, check: G.check.room, x: Math.floor((P.x + P.w / 2) / TS) };
  });
  expect(r).toEqual({ room: "other", mode: "play", check: "other", x: 6 });
});

test("spikes cost a heart, a pit sends Timmy back to the checkpoint", async ({ page }) => {
  const r = await page.evaluate(() => {
    arena(["#              #", "# @    ^       #", "################"]);
    run(60, () => { held.right = true; });
    const afterSpikes = P.hearts;
    arena(["#              #", "# @            #", "####    ########"]);
    const start = P.x;
    for (let i = 0; i < 200 && mode === "play"; i++) {
      held.right = P.x < 6 * TS;
      step();
    }
    const dying = mode === "death";
    held.right = false;
    run(42);
    return { afterSpikes, dying, back: Math.abs(P.x - start) < 2, room: R.id };
  });
  expect(r.afterSpikes).toBeLessThan(3);
  expect(r.dying).toBe(true);
  expect(r.back).toBe(true);
  expect(r.room).toBe("arena");
});

test("the umbrella makes Timmy float down slowly", async ({ page }) => {
  const r = await page.evaluate(() => {
    const fall = (withUmbrella) => {
      owned.add("umbrella"); tool = withUmbrella ? "umbrella" : "hands";
      arena(["#     #", "#  @  #", "#  =  #", ...Array(14).fill("#     #"), "#######"]);
      P.y += 40; P.onGround = false; // off the plank, in the air
      let n = 0; run(300, () => { held.jump = true; if (!P.onGround) n++; });
      held.jump = false; return n;
    };
    return { plain: fall(false), umbrella: fall(true) };
  });
  expect(r.umbrella).toBeGreaterThan(r.plain * 2);
});

test("rising air lifts an open umbrella, but not empty hands", async ({ page }) => {
  const r = await page.evaluate(() => {
    const ride = (withUmbrella) => {
      owned.add("umbrella"); tool = withUmbrella ? "umbrella" : "hands";
      arena(["#     #", ...Array(12).fill("#     #"), "#  W  #", "#  @  #", "#######"]);
      const y0 = P.y; let top = y0;
      run(240, (i) => { held.jump = true; edges.jump = i === 0; top = Math.min(top, P.y); });
      held.jump = false; return y0 - top;
    };
    return { hands: ride(false), umbrella: ride(true) };
  });
  expect(r.hands).toBeLessThan(5 * TS);
  expect(r.umbrella).toBeGreaterThan(8 * TS);
});

test("the bog toad notices Timmy from further away than a beetle", async ({ page }) => {
  const r = await page.evaluate(() => {
    arena(["#                                  #", "#                                  #", "#                                  #", "#  m        @              w       #", "####################################"], "cave");
    const toad = R.enemies.find((e) => e.kind === "m"), beetle = R.enemies.find((e) => e.kind === "w");
    toad.cool = toad.hopT = 9999;
    run(10);
    return { toad: !!toad.chase, toadTowards: toad.dir > 0, beetle: !!beetle.chase };
  });
  expect(r).toEqual({ toad: true, toadTowards: true, beetle: false });
});

test("the bog toad only hops: it crouches, then leaps to where Timmy stands, little hops while it wanders", async ({ page }) => {
  const r = await page.evaluate(() => {
    arena(["#                                            #", "#                                            #", "#                                            #", "#                                            #", "#                                            #", "#  m     @                                   #", "##############################################"], "cave");
    const toad = R.enemies.find((e) => e.kind === "m");
    toad.cool = 9999; toad.hopT = 5;
    const x0 = toad.x, floor = toad.y, aim = P.x + P.w / 2;
    let top = toad.y, hopped = false, crouched = false, dodge = false;
    run(110, () => {
      if (toad.crouch > 0) crouched = true;
      if (toad.air) hopped = true;
      if (toad.air && !dodge) { dodge = true; held.right = true; } // step out of the way once it is in the air
      if (P.x > aim + 4 * TS) held.right = false;
      top = Math.min(top, toad.y);
    });
    held.right = false;
    const landed = !toad.air && toad.y === floor, mid = toad.x + toad.w / 2;
    const aimed = Math.abs(mid - aim) < 1.2 * TS && mid > x0 + 4 * TS;
    // it never slides along the ground: on the ground its x stays put, it only moves in hops
    let slid = false, hops = 0, wasAir = false;
    P.x = 42 * TS; toad.x = 3 * TS; // far out of sight: it wanders with little hops
    run(600, () => {
      const x = toad.x, air = toad.air;
      if (air && !wasAir) hops++;
      wasAir = air;
      if (!air && toad._lastX !== undefined && toad._lastGround && x !== toad._lastX) slid = true;
      toad._lastX = x; toad._lastGround = !air;
    });
    return { crouched, hopped, high: floor - top > 2 * TS, aimed, landed, slid, wanders: hops > 1, hearts: P.hearts };
  });
  expect(r).toEqual({ crouched: true, hopped: true, high: true, aimed: true, landed: true, slid: false, wanders: true, hearts: 3 });
});

test("the bog toad's leap shakes the ground and lands hard on Timmy if he stays put", async ({ page }) => {
  const r = await page.evaluate(() => {
    arena(["#                              #", "#                              #", "#                              #", "#                              #", "#                              #", "#  m    @                      #", "################################"], "cave");
    const toad = R.enemies.find((e) => e.kind === "m");
    toad.cool = 9999; toad.hopT = 5;
    let shook = false;
    run(120, () => { if (rumble > 0) shook = true; });
    return { shook, hurt: P.hearts < 3 };
  });
  expect(r).toEqual({ shook: true, hurt: true });
});

test("the bog toad's tongue slants up at Timmy on a ledge, and after a stomp it hops away from him", async ({ page }) => {
  const r = await page.evaluate(() => {
    arena(["#                              #", "#                              #", "#                              #", "#                              #", "#     @                        #", "#    =====                     #", "#                              #", "#  m                           #", "################################"], "cave");
    const toad = R.enemies.find((e) => e.kind === "m");
    toad.cool = 0; toad.hopT = 9999; toad.spotted = Infinity;
    let ang = 0;
    run(90, () => { if (toad.tongue) ang = Math.max(ang, toad.tongue.ang); });
    const licked = P.hearts < 3;
    // a stomp: when it gets up again it hops away from Timmy first
    toad.tongue = null; toad.cool = 9999; P.hearts = 3; P.inv = 0;
    P.x = toad.x + toad.w / 2 - P.w / 2 - 6; P.y = toad.y - P.h - 30; P.vy = 2; P.onGround = false;
    run(12);
    const hp = toad.hp, x0 = toad.x;
    held.left = true; run(30, () => { if (P.x < 2 * TS) held.left = false; }); held.left = false;
    let away = false;
    run(140, () => { if (toad.air && toad.vx > 0) away = true; });
    return { slanted: ang > 0.3, licked, hp, away, movedRight: toad.x > x0 + TS };
  });
  expect(r).toEqual({ slanted: true, licked: true, hp: 2, away: true, movedRight: true });
});

test("a player who dodges the leaps and jumps the tongue beats the bog toad without losing a heart", async ({ page }) => {
  const r = await page.evaluate(() => {
    arena(["#                                          #", "#                                          #", "#                                          #", "#                                          #", "#                                          #", "#                  m          @            #", "############################################"], "cave");
    const toad = R.enemies.find((e) => e.kind === "m");
    const ai = () => { // dodge the leap, jump the tongue, stomp it while it sits
      held.left = held.right = false; edges.jump = false;
      if (toad.dead) return;
      const dx = toad.x + toad.w / 2 - (P.x + P.w / 2), go = () => { if (dx > 0) held.right = true; else held.left = true; };
      if (toad.air || toad.crouch > 0) { if (Math.abs(dx) < 3.5 * TS) { if (dx > 0) held.left = true; else held.right = true; } return; }
      if (toad.tongue && toad.tongue.phase === "wind" && toad.tongue.t > 12 && P.onGround) { edges.jump = held.jump = true; go(); return; }
      if (!P.onGround) { held.jump = true; if (Math.abs(dx) > 4) go(); return; }
      held.jump = false;
      if (!toad.flinch && Math.abs(dx) < 3 * TS && Math.abs(dx) > TS) { edges.jump = held.jump = true; go(); return; }
      if (Math.abs(dx) > 3 * TS) go();
    };
    run(1500, ai);
    return { beaten: !R.enemies.includes(toad), hearts: P.hearts };
  });
  expect(r).toEqual({ beaten: true, hearts: 3 });
});

test("the big bog toad needs three stomps; sliding and the hook do not stop it", async ({ page }) => {
  const r = await page.evaluate(() => {
    arena(["#                    #", "#                    #", "#                    #", "#                    #", "#                    #", "#  @       m         #", "######################"], "cave");
    const toad = R.enemies.find((e) => e.kind === "m");
    toad.cool = 9999; toad.hopT = 9999; toad.spotted = Infinity; // no tongue and no hops in this test
    // a slide into it hurts Timmy instead
    P.x = toad.x - 60; held.right = true; run(10); edges.down = true; held.down = true; step(); held.down = false;
    let hurtBySlide = false;
    run(40, () => { if (P.hearts < 3) hurtBySlide = true; });
    held.right = false;
    const caught = catchTarget() === toad;
    // three stomps from above
    const stomps = [];
    for (let i = 0; i < 3; i++) {
      P.hearts = 3; P.inv = 0; toad.flinch = 0;
      P.x = toad.x + toad.w / 2 - P.w / 2; P.y = toad.y - P.h - 30; P.vy = 2; P.onGround = false;
      run(25);
      stomps.push(toad.hp);
    }
    run(50);
    return { hurtBySlide, caught, stomps, gone: !R.enemies.includes(toad) };
  });
  expect(r).toEqual({ hurtBySlide: true, caught: false, stomps: [2, 1, 0], gone: true });
});

test("the bog toad opens its mouth, then its tongue reaches Timmy; jumping over it is safe", async ({ page }) => {
  const r = await page.evaluate(() => {
    arena(["#                          #", "#                          #", "#                          #", "#                          #", "#                          #", "#  m                  @    #", "############################"], "cave");
    const toad = R.enemies.find((e) => e.kind === "m");
    toad.cool = 0; toad.hopT = 9999; toad.spotted = Infinity;
    P.x = toad.x + toad.w + 3 * TS; // three tiles in front of its mouth
    let wind = false, tongueOut = false;
    run(120, () => {
      if (toad.tongue && toad.tongue.phase === "wind") wind = true;
      if (toad.tongue && toad.tongue.len > 2 * TS) tongueOut = true;
    });
    const hurtByTongue = P.hearts < 3;
    // again, but jump just before the tongue shoots out: it passes under Timmy
    P.hearts = 3; P.inv = 0; P.x = toad.x + toad.w + 3 * TS; P.vx = 0; toad.tongue = null; toad.cool = 0;
    let jumped = false;
    run(140, () => {
      if (!jumped && toad.tongue && toad.tongue.phase === "wind" && toad.tongue.t > 18) { edges.jump = held.jump = true; jumped = true; }
      else if (P.vy > 0) held.jump = false;
    });
    const dodged = jumped && P.hearts === 3;
    // or walk away as soon as the mouth opens
    P.hearts = 3; P.inv = 0; P.x = toad.x + toad.w + 3 * TS; P.vx = 0; toad.tongue = null; toad.cool = 0;
    let walked = false;
    run(140, () => { if (toad.tongue) { held.right = true; walked = true; } });
    held.right = false;
    return { wind, tongueOut, hurtByTongue, dodged, backedOff: walked && P.hearts === 3 };
  });
  expect(r).toEqual({ wind: true, tongueOut: true, hurtByTongue: true, dodged: true, backedOff: true });
});

test("little frogs hop towards Timmy, never into spikes, and a jump knocks one out", async ({ page }) => {
  const r = await page.evaluate(() => {
    arena(["#                    #", "#                    #", "#                    #", "#                    #", "#  @     f    ^      #", "######################"], "cave");
    const frog = R.enemies.find((e) => e.kind === "f");
    const x0 = frog.x;
    let hopped = false, closest = Infinity;
    run(200, () => { if (!frog.ground) hopped = true; closest = Math.min(closest, frog.x); });
    const towards = closest < x0;
    // Timmy past the spikes: it hops after him but turns before the spikes
    P.x = 18 * TS; P.inv = 0;
    let maxX = frog.x;
    run(400, () => { maxX = Math.max(maxX, frog.x + frog.w); });
    const spikesSafe = maxX < 13 * TS;
    P.inv = 0; P.hearts = 3;
    P.x = frog.x + frog.w / 2 - P.w / 2; P.y = frog.y - P.h - 30; P.vy = 2; P.onGround = false;
    run(10);
    return { hopped, towards, spikesSafe, knocked: frog.dead > 0, hearts: P.hearts };
  });
  expect(r).toEqual({ hopped: true, towards: true, spikesSafe: true, knocked: true, hearts: 3 });
});

test("a spring mushroom throws Timmy up high", async ({ page }) => {
  const r = await page.evaluate(() => {
    // Timmy drops from two tiles up onto the mushroom
    arena(["#        #", ...Array(10).fill("#        #"), "#   @    #", "#        #", "#   *    #", "##########"]);
    const ground = 13 * TS; let top = ground;
    run(160, () => { held.jump = true; top = Math.min(top, P.y + P.h); });
    held.jump = false;
    return (ground - top) / TS;
  });
  expect(r).toBeGreaterThan(5);
});

test("in the toy factory a jack-in-the-box throws Timmy up high, like a spring mushroom", async ({ page }) => {
  const r = await page.evaluate(() => {
    arena(["#        #", ...Array(10).fill("#        #"), "#   @    #", "#        #", "#   *    #", "##########"], "factory");
    const ground = 13 * TS; let top = ground, popped = false;
    run(160, () => { held.jump = true; top = Math.min(top, P.y + P.h); popped = popped || R.springs[0].squash > 0; });
    held.jump = false;
    roomCache(R); render(1); // drawn as a jack-in-the-box, without errors
    return { up: (ground - top) / TS, popped };
  });
  expect(r.up).toBeGreaterThan(5);
  expect(r.popped).toBe(true);
});

test("a conveyor belt carries Timmy the way it runs: faster with it, slower against it, a wall stops it", async ({ page }) => {
  const r = await page.evaluate(() => {
    const ride = (map, fn, n) => { arena(map, "factory"); const x0 = P.x; run(n, fn); return (P.x - x0) / TS; };
    const right = ["#                #", "#   @            #", "#}}}}}}}}}}}}}}}#", "#################"];
    const still = ride(right, null, 60);             // standing still: carried to the right
    const withIt = ride(right, () => { held.right = true; }, 60); held.right = false;
    const against = ride(right, () => { held.left = true; }, 60); held.left = false;
    const plain = ride(["#                #", "#   @            #", "#################", "#################"], () => { held.right = true; }, 60); held.right = false;
    const left = ride(["#                #", "#   @            #", "#{{{{{{{{{{{{{{{#", "#################"], null, 200); // to the wall, and it stops him there
    const atWall = Math.abs(P.x - TS) < 1;
    // walking away from the wall the belt pushed him against still works (slowly, against the belt)
    const wallX = P.x;
    run(90, () => { held.right = true; }); held.right = false;
    const away = (P.x - wallX) / TS;
    // a missed rope flying back does not stop the belt
    arena(right, "factory"); owned.add("hook"); tool = "hook";
    run(2); const hx0 = P.x; edges.act = true;
    let missed = false;
    run(20, () => { if (P.hook && P.hook.phase === "miss") missed = true; });
    const hookRide = (P.x - hx0) / TS;
    tool = "hands";
    // in the air nothing pushes him
    arena(["#                #", "#                #", "#                #", "#   @            #", "#}}}}}}}}}}}}}}}#", "#################"], "factory");
    run(5);
    edges.jump = true; held.jump = true;
    let air = 0, x0 = null, x1 = null;
    run(30, () => { if (!P.onGround) { air++; if (x0 === null) x0 = P.x; x1 = P.x; } });
    held.jump = false;
    roomCache(R); render(1);
    return { still, withIt, against, plain, left, atWall, away, missed, hookRide, belts: R.belts.length, airDrift: air > 20 ? Math.abs(x1 - x0) / TS : -1 };
  });
  expect(r.still).toBeGreaterThan(2);          // 60 steps × 1.3 px
  expect(r.withIt).toBeGreaterThan(r.plain + 1.5);
  expect(r.against).toBeLessThan(0);
  expect(r.against).toBeGreaterThan(-r.plain);  // slower than walking
  expect(r.left).toBeLessThan(-2);
  expect(r.atWall).toBe(true);
  expect(r.away).toBeGreaterThan(1);
  expect(r.missed).toBe(true);
  expect(r.hookRide).toBeGreaterThan(0.7);   // 20 steps × 1.3 px, rope or not
  expect(r.belts).toBe(1);
  expect(r.airDrift).toBeGreaterThanOrEqual(0);
  expect(r.airDrift).toBeLessThan(0.1);
});

test("a sleepy cloud wobbles, puffs away and comes back", async ({ page }) => {
  const r = await page.evaluate(() => {
    arena(["#         #", "#   @     #", "#  ----   #", "#         #", "#         #", "##########"]);
    P.y = 2 * TS - P.h; P.onGround = true;
    const states = [];
    run(400, () => { const s = R.clouds[0].state; if (states[states.length - 1] !== s) states.push(s); });
    return { states, grid: R.grid[2].join("") };
  });
  expect(r.states.slice(0, 3)).toEqual(["on", "shake", "gone"]);
  expect(r.states).toContain("on");
  expect(r.grid).toContain("----");
});

test("an icicle falls when Timmy stands under it and knocks out a beetle", async ({ page }) => {
  const r = await page.evaluate(() => {
    arena(["#############", "#     !     #", "#           #", "#           #", "# @         #", "#############"], "ice");
    run(150, () => { held.right = P.x < 6 * TS; });
    const hit = P.hearts < 3 || R.icicles[0].state !== "hang";
    arena(["#############", "#     !     #", "#           #", "#           #", "#     w   @ #", "#############"], "ice");
    const beetle = R.enemies[0];
    beetle.x = 5 * TS + 3; beetle.vx = 0;
    R.icicles[0].state = "shake"; R.icicles[0].t = 1;
    run(80);
    return { hit, beetle: !!beetle.dead };
  });
  expect(r.hit).toBe(true);
  expect(r.beetle).toBe(true);
});

test("walking into a fake wall finds a secret place", async ({ page }) => {
  const r = await page.evaluate(() => {
    arena(["##########", "#     ####", "# @   ?__#", "#     ?__#", "##########"]);
    const s0 = G.secrets;
    run(90, () => { held.right = true; });
    return { found: G.secrets - s0, all: R.secrets.every((s) => s.found) };
  });
  expect(r).toEqual({ found: 1, all: true });
});

test("journal pages are found inside existing secret places and remain collected", async ({ page }) => {
  const found = await page.evaluate(() => {
    const results = [];
    for (const [li, room, wall, row] of [[0, "bos", 79, 19], [2, "mijningang", 31, 11], [5, "baai", 141, 18]]) {
      play(li); enterRoom(room, wall - 2, row + 1);
      const page = R.journal[0];
      const hidden = !!page.secret && !page.secret.found && !page.taken;
      run(80, () => { held.right = true; });
      results.push({ hidden, revealed: page.secret.found, taken: page.taken, saved: save.journal.includes(page.id), mode });
      held.right = false;
    }
    return results;
  });
  expect(found).toEqual(Array(3).fill({ hidden: true, revealed: true, taken: true, saved: true, mode: "play" }));
  await page.reload();
  expect(await page.evaluate(() => {
    play(0);
    return { pages: save.journal, taken: G.rooms.bos.journal[0].taken };
  })).toEqual({ pages: ["forest", "mine", "bay"], taken: true });
});

test("the maker's notes lie in secret hollows: hidden until found, then readable by standing next to them", async ({ page }) => {
  const notes = await page.evaluate(() => {
    owned.add("dive"); // one lies at the bottom of the trench
    const out = [], said = [], bubble = speechBubble;
    window.speechBubble = (x, y, text) => { said.push(text); bubble(x, y, text); };
    LEVELS.forEach((lv, li) => Object.entries(lv.rooms).forEach(([id, room]) => (room.notes || []).forEach((n) => {
      play(li); enterRoom(id, n.x, n.y + 1);
      const note = R.notes[0], hidden = !note.secret.found;
      run(3, () => {});
      const early = note.near; // the secret's own message first
      run(NOTE_WAIT, () => {});
      said.length = 0; render(0.5);
      out.push({ id, hidden, early, found: note.secret.found, near: note.near, read: note.read, bubble: said.includes(note.text), pieter: /Pieter|P\.W\./.test(note.text) });
    })));
    return out;
  });
  expect(notes.length).toBe(7);
  for (const n of notes) expect(n, n.id).toEqual({ id: n.id, hidden: true, early: false, found: true, near: true, read: true, bubble: true, pieter: true });
  // away from it, the text goes again after a while
  expect(await page.evaluate(() => { play(0); enterRoom("boom", 15, 21); run(NOTE_WAIT + 3, () => {}); const n = R.notes[0]; P.x -= 5 * TS; run(NOTE_SHOW + 2, () => {}); return n.near; })).toBe(false);
});

test("a caterpillar never crawls into a secret place: the fake wall stops it", async ({ page }) => {
  const r = await page.evaluate(() => {
    arena(["####################", "#               ####", "#               ?__#", "#@            c ?__#", "####################"]);
    const f = R.friends.find((x) => x.kind === "c");
    f.vx = Math.abs(f.vx) || 1;
    let far = 0;
    run(2000, () => { far = Math.max(far, f.x + f.w); });
    return { far, wall: 16 * TS, found: R.secrets.some((s) => s.found) };
  });
  expect(r.far).toBeLessThanOrEqual(r.wall);
  expect(r.found).toBe(false);
});

test("a little robot rolling up to Timmy stops at a fake wall, too", async ({ page }) => {
  const r = await page.evaluate(() => {
    arena(["##############", "#     #      #", "# @   ?      #", "#     ? n    #", "##############"]);
    const f = R.friends.find((x) => x.kind === "n");
    let near = 1e9;
    run(400, () => { near = Math.min(near, f.x); });
    return { near, wall: 7 * TS };
  });
  expect(r.near).toBeGreaterThanOrEqual(r.wall);
});

test("a few robot tips reveal the lighthouse story in English and Dutch", async ({ page }) => {
  const hints = async () => page.evaluate(() => {
    const lines = [];
    for (const [li, room] of [[0, "bos"], [5, "baai"], [6, "erf"]]) {
      play(li);
      lines.push(G.rooms[room].friends.find((f) => f.kind === "n")?.say);
    }
    return lines;
  });
  const en = await hints();
  expect(en[0]).toContain("keeper's map");
  expect(en[1]).toContain("lighthouse lens");
  expect(en[2]).toContain("spare lens");

  await seed(page, { lang: "nl" });
  const nl = await hints();
  expect(nl[0]).toContain("vuurtorenwachter");
  expect(nl[1]).toContain("vuurtorenlens");
  expect(nl[2]).toContain("reservelens");
});

test("a robot's tip moves on once its key, tool or lever is done", async ({ page }) => {
  const r = await page.evaluate(() => {
    play(0);
    const talk = [{ say: "find key", key: "y", then: "got key" }, { say: "find hook", tool: "hook", then: "got hook" }, { say: "pull lever", gates: true, then: "lever pulled" }];
    const room = buildRoom("arena", { name: "Arena", theme: "forest", map: ["#            #", "# @ n  n  n  #", "##############"], talk });
    G.rooms.arena = room; enterRoom("arena", room.start.x, room.start.y);
    const says = () => { run(1); return R.friends.filter((f) => f.kind === "n").map((f) => f.say); };
    const before = says();
    G.keys.add("y"); owned.add("hook"); openGates();
    const after = says();
    owned.add("umbrella"); play(4); // replayed with the umbrella already owned: it no longer lies on the rock
    const rock = G.rooms.eilanden.friends.find((f) => f.kind === "n").say;
    return { before, after, rock };
  });
  expect(r.before).toEqual(["find key", "find hook", "pull lever"]);
  expect(r.after).toEqual(["got key", "got hook", "lever pulled"]);
  expect(r.rock).not.toContain("on that rock");
});

test("a robot says its tip aloud once a level, and again only when asked: ↑ by it, or a click or tap on it", async ({ page }) => {
  const r = await page.evaluate(() => {
    window.said = []; speak = (text) => window.said.push(text); // listen instead of talking
    const room = buildRoom("arena", { name: "Arena", theme: "forest", talk: ["hello there"],
      map: ["#                              #", "# @  n                         #", "################################"] });
    G.rooms.arena = room; enterRoom("arena", room.start.x, room.start.y);
    const bot = R.friends.find((f) => f.kind === "n");
    run(60);
    const first = window.said.length;
    // walk far away and come back, as after a fall back to the checkpoint: no word, only the bubble
    P.x = 28 * TS; run(60); P.x = 2 * TS; run(60);
    const back = window.said.length, near = bot.near;
    edges.up = true; step(); // ↑ by the robot asks again, and does not look up
    const asked = window.said.length;
    render(1);
    const [x, y] = [bot.x + bot.w / 2 - viewAt.x, bot.y + bot.h / 2 - viewAt.y];
    const dpr = cv.width / cv.clientWidth;
    return { first, back, near, asked, click: { x: x * scale / dpr, y: y * scale / dpr } };
  });
  expect(r).toMatchObject({ first: 1, back: 1, near: true, asked: 2 });
  await page.mouse.click(r.click.x, r.click.y); // a click on the robot: it says it once more
  expect(await page.evaluate(() => window.said)).toEqual(["hello there", "hello there", "hello there"]);
});

test("a click on the picture does no harm with an older cached game.js or draw.js, without the robot helpers", async ({ page }) => {
  await page.evaluate(() => { window.robotAt = undefined; window.screenToRoom = undefined; });
  await page.mouse.click(480, 270);
  expect(await page.evaluate(() => mode)).toBe("play"); // and noErrors() after the test finds no error
});

test("a door outdoors sits in a little hill behind the path, wide where there is room, with no flowers or mushrooms under it", async ({ page }) => {
  const r = await page.evaluate(() => {
    arena(["#                    #", "#                    #", "#                    #", "#   @      1         #", "######################"], "forest");
    roomCache(R);
    const d = R.doors[0];
    return { house: !!doorHouse(d), wide: d.wide, clear: [-2, -1, 0, 1, 2].every((i) => R.busy.has(`${d.x + i},${d.y}`)), back: HOUSE_BACK.y < 0 };
  });
  expect(r).toEqual({ house: true, wide: true, clear: true, back: true });
});

test("outdoors a door with room around it sits in a little hill; against a wall or indoors it keeps its arch", async ({ page }) => {
  const r = await page.evaluate(() => {
    const open = ["#            #", "#            #", "#            #", "#            #", "#  @    1    #", "##############"];
    arena(open); const house = !!doorHouse(R.doors[0]); render(1);
    arena(open, "cave"); const indoors = doorHouse(R.doors[0]);
    arena(["#            #", "#            #", "#            #", "#        ####", "#  @    1####", "##############"]); const wall = doorHouse(R.doors[0]);
    arena(["#            #", "#            #", "#            #", "#            #", "#  @   1 1   #", "##############"]); const pair = doorHouse(R.doors[0]);
    return { house, indoors, wall, pair };
  });
  expect(r).toEqual({ house: true, indoors: null, wall: null, pair: null });
});

test("a lock in a ladder stops the climb until Timmy has its key; then it opens and leaves the ladder whole", async ({ page }) => {
  const r = await page.evaluate(() => {
    arena(["#       #", "#   |   #", "#   |   #", "#   |   #", "#   B   #", "#   |   #", "#   |   #", "# @ |   #", "#########"]);
    P.x = 4 * TS + (TS - P.w) / 2;
    run(150, () => { held.up = true; });
    const stuck = P.y > 4 * TS && cell(4, 4) === "B";
    G.keys.add("b");
    run(150, () => { held.up = true; });
    held.up = false;
    return { stuck, ladder: cell(4, 4), up: P.y + P.h < 3 * TS };
  });
  expect(r).toEqual({ stuck: true, ladder: "|", up: true });
});

test("the grappling hook pulls Timmy up to a ring", async ({ page }) => {
  const r = await page.evaluate(() => {
    owned.add("hook"); tool = "hook";
    arena(["#          #", "#     +    #", "#          #", "#          #", "#          #", "#   @      #", "############"]);
    P.face = 1;
    run(1, () => { edges.act = true; });
    run(60);
    return { phase: P.hook && P.hook.phase, y: P.y };
  });
  expect(r.phase).toBe("hang");
  expect(r.y).toBeLessThan(3 * TS);
});

test("the hook also catches the iron eye under a wooden plank, and a jump from there lands on the plank", async ({ page }) => {
  const r = await page.evaluate(() => {
    owned.add("hook"); tool = "hook";
    arena(["#          #", "#          #", "#     ===  #", "#          #", "#          #", "#          #", "#   @      #", "############"]);
    const eye = R.rings.find((x) => x.plank);
    P.face = 1;
    run(1, () => { edges.act = true; });
    run(60);
    const hung = P.hook && P.hook.phase === "hang" && P.hook.ring === eye;
    run(40, (i) => { held.jump = i < 20; edges.jump = i === 0; });
    run(30);
    return { eye: !!eye && eye.x === 7 && eye.y === 2, hung, onPlank: P.onGround && Math.round((P.y + P.h) / TS) === 2 };
  });
  expect(r).toEqual({ eye: true, hung: true, onPlank: true });
});

test("iron eyes sit under planks with room to hang below, one in the middle of a short run and spread evenly along a long one", async ({ page }) => {
  const eyes = await page.evaluate(() => [
    plankAnchors(["          ", " ===      ", "          ", "          "]),
    plankAnchors(["            ", " ========== ", "            ", "            "]),
    plankAnchors(["          ", " ===      ", " ###      ", "          "]),
    plankAnchors(["          ", " ===      ", "   +      ", "          "]) // a ring right next to it: no eye
  ]);
  expect(eyes).toEqual([[[2, 1]], [[2, 1], [6, 1], [9, 1]], [], []]);
});

test("rings hang under a high ceiling indoors, where there is ground to hook from, and the hook catches them", async ({ page }) => {
  const r = await page.evaluate(() => {
    const tall = ["############", "#          #", "#          #", "#          #", "#          #", "#          #", "#          #", "############"];
    const low = ["############", "#          #", "#          #", "#          #", "############"];
    const rings = { tall: ceilingAnchors(tall, "cave"), low: ceilingAnchors(low, "cave"), outdoors: ceilingAnchors(tall, "forest") };
    owned.add("hook"); tool = "hook";
    arena(["############", "#          #", "#          #", "#          #", "#          #", "#   @      #", "############"], "cave");
    const ring = R.rings.find((x) => x.ceiling);
    P.face = ring && ring.cx > P.x ? 1 : -1;
    run(1, () => { edges.act = true; });
    run(60);
    return { rings, hung: !!ring && P.hook && P.hook.phase === "hang" && P.hook.ring === ring };
  });
  expect(r.rings.tall.length).toBeGreaterThan(0);
  expect(r.rings.tall.every(([, y]) => y === 1)).toBe(true);
  expect(r.rings.low).toEqual([]); // a low corridor: you can jump there anyway
  expect(r.rings.outdoors).toEqual([]); // outdoors the top row is sky
  expect(r.hung).toBe(true);
});

test("a raft carries Timmy across the water", async ({ page }) => {
  const r = await page.evaluate(() => {
    arena(["#                  #", "#                  #", "#                  #", "# @                #", "####>>>,,,,,,,,,####", "###::::::::::::::###"], "beach");
    run(30, () => { held.right = P.x < 4.2 * TS; }); // step onto the raft and stand still
    held.right = false;
    const x0 = P.x, m = R.movers[0];
    run(300);
    return { moved: P.x - x0, riding: P.ride === m, hearts: P.hearts, raftAt: m.x / TS };
  });
  expect(r.riding).toBe(true);
  expect(r.moved).toBeGreaterThan(5 * TS);
  expect(r.hearts).toBe(3);
});

test("the toy train: a raft on rails carries Timmy over a canyon of spikes and is drawn as a train", async ({ page }) => {
  const r = await page.evaluate(() => {
    play(14); enterRoom("station", 18, 21); R.enemies.length = 0;
    const m = R.movers.find((mv) => !mv.lift);
    run(40, () => { held.right = P.x < m.x + 0.5 * TS; }); held.right = false;
    const x0 = P.x;
    run(500);
    // count the trains drawn: a raft in a train room is a train, a raft anywhere else is not
    const own = drawToyTrain; let trains = 0;
    window.drawToyTrain = (...a) => { trains++; return own(...a); };
    try {
      render(1);
      const before = { train: R.train, riding: P.ride === m, moved: (P.x - x0) / TS, hearts: P.hearts, inTrainRoom: trains };
      arena(["#                  #", "#                  #", "# @                #", "####>>>,,,,,,,,,####", "###::::::::::::::###"], "beach");
      trains = 0; render(1);
      return { ...before, elsewhere: trains, rafts: R.movers.length };
    } finally { window.drawToyTrain = own; }
  });
  expect(r.train).toBe(true);
  expect(r.riding).toBe(true);
  expect(r.moved).toBeGreaterThan(10);
  expect(r.hearts).toBe(3);
  expect(r.inTrainRoom).toBeGreaterThan(0);
  expect(r.rafts).toBe(1);
  expect(r.elsewhere).toBe(0);
});

test("a raft sails under a high jetty with Timmy on it, and the jetty has no piles in its way", async ({ page }) => {
  const r = await page.evaluate(() => {
    arena(["#                  #", "#                  #", "#        =====     #", "# @                #", "####>>>,,,,,,,,,####", "###::::::::::::::###"], "beach");
    run(30, () => { held.right = P.x < 4.2 * TS; });
    held.right = false;
    const x0 = P.x, m = R.movers[0];
    let under = false;
    run(300, () => { if (P.x > 9 * TS && P.x < 13 * TS) under = true; });
    const at = (x, y) => (R.grid[y] || [])[x] || "#";
    // the jetty's ends (columns 9 and 13) would stand on piles over open water; over the raft's track they do not
    return { moved: P.x - x0, riding: P.ride === m, hearts: P.hearts, under, pile: [pileDown(at, 9, 2, R), pileDown(at, 13, 2, R)], without: pileDown(at, 9, 2, { movers: [] }) };
  });
  expect(r.riding).toBe(true);
  expect(r.under).toBe(true);
  expect(r.moved).toBeGreaterThan(5 * TS);
  expect(r.hearts).toBe(3);
  expect(r.pile).toEqual([0, 0]);
  expect(r.without).toBeGreaterThan(TS);
});

test("a jetty over open water stands on piles that reach into the water", async ({ page }) => {
  const pile = await page.evaluate(() => {
    arena(["#            #", "# @          #", "####=====   #", "####::::::::#", "####::::::::#"], "beach");
    const at = (x, y) => (R.grid[y] || [])[x] || "#";
    return pileDown(at, 4, 2, R);
  });
  expect(pile).toBeGreaterThan(TS);
});

test("a lift carries Timmy up, and he can step off at the top", async ({ page }) => {
  const r = await page.evaluate(() => {
    arena([
      "#          #", "#          #", "#   ; ######", "#   ;      #", "#   ;      #", "#   ;      #",
      "#   ;      #", "#   ;      #", "# @ ;      #", "####>>######"
    ]);
    run(25, () => { held.right = P.x < 4.2 * TS; });
    held.right = false;
    let top = P.y;
    for (let i = 0; i < 400 && R.movers[0].y > R.movers[0].min; i++) { step(); top = Math.min(top, P.y); }
    run(60, () => { held.right = true; }); // step off onto the ledge at the top while the lift waits
    return { rose: (9 * TS - 40 - top) / TS, ledge: P.onGround && !P.ride && P.y + P.h === 2 * TS };
  });
  expect(r.rose).toBeGreaterThan(6.5);
  expect(r.ledge).toBe(true);
});

test("a lift never carries Timmy into a ceiling: he drops off instead", async ({ page }) => {
  const r = await page.evaluate(() => {
    arena([
      "#          #", "#          #", "#   ;      #", "#   ;      #", "#   ;#######", "#   ;      #",
      "#   ;      #", "#   ;      #", "# @ ;      #", "####>>######"
    ]);
    run(30, () => { held.right = P.x < 4.6 * TS; });
    held.right = false;
    let top = P.y;
    for (let i = 0; i < 300; i++) { step(); top = Math.min(top, P.y); }
    return { under: top >= 5 * TS - 0.01, rode: !P.ride };
  });
  expect(r).toEqual({ under: true, rode: true });
});

test("climbing a ladder from a raft leaves the raft behind", async ({ page }) => {
  const r = await page.evaluate(() => {
    arena([
      "#            #", "#            #", "#     |      #", "#     |      #", "#     |      #", "#  @  |      #",
      "# >>,,,,,,,, #", "##############"
    ]);
    for (let i = 0; i < 400 && !P.climb; i++) { held.up = P.x > 5.6 * TS; step(); }
    const climbed = P.climb;
    run(120, () => { held.up = true; });
    held.up = false;
    run(60);
    return { climbed, ride: P.ride, high: P.y + P.h <= 3 * TS };
  });
  expect(r).toEqual({ climbed: true, ride: null, high: true });
});

test("a lift coming down squashes Timmy when he stands under it: a heart, and back to the checkpoint", async ({ page }) => {
  const r = await page.evaluate(() => {
    arena(["#          #", "#   >>     #", "#   ;      #", "#   ;      #", "# @ ;      #", "############"]);
    const x0 = P.x;
    run(40, () => { held.right = P.x < 4.2 * TS; });
    held.right = false;
    run(10);
    const under = P.x > 4 * TS && P.x + P.w < 6 * TS && P.onGround;
    let hearts = 3;
    for (let i = 0; i < 300 && hearts === 3; i++) { step(); hearts = P.hearts; }
    if (mode === "death") run(42);
    return { under, hearts, back: Math.abs(P.x - x0) < 4 };
  });
  expect(r).toEqual({ under: true, hearts: 2, back: true });
});

test("a lift coming down pushes Timmy down when he jumps up under it, without squashing him", async ({ page }) => {
  const r = await page.evaluate(() => {
    arena(["#          #", "#   >>     #", "#   ;      #", "#   ;      #", "#   ;      #", "#   ;      #", "# @ ;      #", "############"]);
    run(40, () => { held.right = P.x < 4.2 * TS; });
    held.right = false;
    const m = R.movers[0];
    for (let i = 0; i < 200 && m.y < 2.5 * TS; i++) step(); // the lift is on its way down
    let inside = 0, jumped = false;
    run(24, (i) => { held.jump = i < 12; edges.jump = i === 0; if (!P.onGround) jumped = true; if (P.y < m.y + MOVER.thick - 0.5 && P.y + P.h > m.y + 2) inside++; });
    held.jump = false;
    return { hearts: P.hearts, jumped, inside };
  });
  expect(r).toEqual({ hearts: 3, jumped: true, inside: 0 });
});

test("in the windmill the hoist and the cogs stand still until the lever sets the mill going", async ({ page }) => {
  const r = await page.evaluate(() => {
    play(4); // the cloud isles: a level with a mill
    const room = buildRoom("arena", { name: "Arena", theme: "mill", power: true, map: [
      "#            #", "#   ;  ===== #", "#   ;        #", "#   ;        #", "#   ;        #", "# @ ;   k    #", "####>>########"
    ] });
    G.rooms.arena = room; enterRoom("arena", room.start.x, room.start.y);
    for (const k in held) held[k] = false;
    roomCache(R);
    const rings = R.rings.length, cogs = R.anim.filter((a) => a.k === "cog" && a.power).length;
    run(40, () => { held.right = P.x < 4.2 * TS; }); // onto the hoist
    held.right = false;
    const y0 = R.movers[0].y;
    let hint = false;
    run(200, () => { hint = hint || pops.some((p) => /cogs are standing still/.test(p.text)); });
    const still = R.movers[0].y === y0 && P.ride === R.movers[0];
    run(40, () => { held.right = P.x < 8 * TS; }); // off again, to the lever
    held.right = false;
    run(10);
    edges.up = true; step();
    const powered = G.powered, msg = pops.some((p) => /the mill is turning/.test(p.text));
    run(200);
    return { rings, cogs, still, hint, powered, msg, moved: R.movers[0].y < y0, turning: G.powerT > 100 };
  });
  expect(r).toEqual({ rings: 0, cogs: 5, still: true, hint: true, powered: true, msg: true, moved: true, turning: true });
});

test("the windmill of the cloud isles has power, no automatic eyes or rings, and a lever", async ({ page }) => {
  const r = await page.evaluate(() => {
    play(4);
    const m = G.rooms.molen;
    roomCache(m);
    return { power: m.power, still: m.anim.filter((a) => a.k === "cog").every((a) => a.power), rings: m.rings.length, lever: m.switches.filter((s) => s.kind === "k").length, lifts: m.movers.filter((l) => l.lift).length };
  });
  expect(r).toEqual({ power: true, still: true, rings: 0, lever: 1, lifts: 1 });
});

test("in deep water Timmy swims; lying still he runs out of breath and sinks: a heart, and back to the checkpoint", async ({ page }) => {
  const r = await page.evaluate(() => {
    arena(["#            #", "# @          #", "###::::::#####", "#############"], "beach");
    const x0 = P.x;
    let swam = false, still = 0, water = false;
    run(300, () => {
      held.right = P.hearts === 3 && !P.swim && P.x < 4 * TS;
      if (P.swim) { swam = true; if (!P.swim.sink) still++; }
      if (mode === "death") water = death.water;
    });
    return { swam, still: still > 60 && still < 100, water, hearts: P.hearts, back: Math.abs(P.x - x0) < 4 };
  });
  expect(r).toEqual({ swam: true, still: true, water: true, hearts: 2, back: true });
});

test("Timmy can paddle to a bank and jump out without losing a heart, but cannot hop across open water", async ({ page }) => {
  const r = await page.evaluate(() => {
    arena(["#                #", "#                #", "# @              #", "####    #########", "####::::#########", "#################"], "beach");
    let swam = false;
    run(260, () => {
      held.right = true;
      if (P.swim) swam = true;
      edges.jump = held.jump = !!P.swim && P.x > 6 * TS;
    });
    const out = { swam, hearts: P.hearts, onBank: P.onGround && P.x > 8 * TS && !P.swim };
    arena(["#                    #", "#                    #", "# @                  #", "####            #####", "####::::::::::::#####", "#####################"], "beach");
    P.x = 9 * TS; P.y = 3 * TS;
    run(20);
    const y = P.y;
    run(10, () => { edges.jump = held.jump = true; });
    return { ...out, stillSwimming: !!P.swim && Math.abs(P.y - y) < 6 };
  });
  expect(r).toEqual({ swam: true, hearts: 3, onBank: true, stillSwimming: true });
});

test("with the diving gear Timmy dives: he swims down to a gem on the bottom, through a low flooded tunnel, never runs out of air, and climbs out", async ({ page }) => {
  const r = await page.evaluate(() => {
    owned.add("dive");
    arena([
      "#                        #",
      "# @                      #",
      "####::::::::#####::::#####",
      "####::::::::#####::::#####",
      "####::::::::#####::::#####",
      "####:::::::::::::::::#####",
      "####::::o:###########:####",
      "##########################"], "beach");
    const g0 = G.gems;
    let dived = false, low = false, deep = 0;
    run(900, (i) => {
      held.right = !P.swim || P.x < 19 * TS || G.gems === g0;
      const back = G.gems > g0, tunnel = back && P.x < 17.5 * TS; // along the tunnel (row 5), then up and out
      held.down = !!P.swim && (back ? tunnel && P.y < 5 * TS : P.y < 6 * TS);
      held.up = !!P.swim && tunnel && P.y > 5.3 * TS;
      held.jump = edges.jump = !!P.swim && back && !tunnel && i % 2 === 0;
      if (P.swim && P.swim.under) { dived = true; deep = Math.max(deep, P.y); }
      if (P.swim && P.h < 30) low = true;
    });
    return { gem: G.gems - g0, dived, low, deep: deep > 5 * TS, hearts: P.hearts, out: !P.swim && P.onGround && P.x > 20 * TS, soaked: R.grid[6][8] };
  });
  expect(r).toEqual({ gem: 1, dived: true, low: true, deep: true, hearts: 3, out: true, soaked: ":" });
});

test("reaching the exit finishes the level", async ({ page }) => {
  const r = await page.evaluate(() => {
    arena(["#          #", "# @     X  #", "############"]);
    run(80, () => { held.right = true; edges.up = Math.floor((P.x + P.w / 2) / TS) === 8; held.up = edges.up; });
    return { mode, title: document.getElementById("cardTitle").textContent, best: !!save.best[0] };
  });
  expect(r).toEqual({ mode: "card", title: "Level complete!", best: true });
});

test("on a controller LT jumps like A, and RT uses the tool like Y", async ({ page }) => {
  const r = await page.evaluate(() => {
    // the Android app's controller (window.__nativePad), read by pollPad() as the game loop does every frame
    const pad = (on) => {
      const buttons = Array(17).fill(0), presses = (window.__nativePad && window.__nativePad.presses) || Array(17).fill(0);
      for (const i of on) { buttons[i] = 1; presses[i]++; }
      window.__nativePad = { buttons, presses: presses.slice(), axes: [0, 0, 0, 0] };
      pollPad();
    };
    arena(["#           #", "#           #", "#           #", "#           #", "#   @       #", "#############"]);
    run(20);
    const y0 = P.y;
    // LT held: a full jump, as high as one with A held
    let top = P.y;
    pad([6]); run(40, () => { top = Math.min(top, P.y); }); pad([]); run(60);
    const ltJump = (y0 - top) / TS;
    top = P.y;
    pad([0]); run(40, () => { top = Math.min(top, P.y); }); pad([]); run(60);
    const aJump = (y0 - top) / TS;
    // RT fires the grappling hook (it misses: no ring), as Y does
    owned.add("hook"); tool = "hook";
    pad([7]); run(2);
    const hook = !!P.hook;
    pad([]); run(60);
    // a light touch on a trigger is no press
    delete window.__nativePad;
    const real = navigator.getGamepads;
    navigator.getGamepads = () => [{ buttons: Array.from({ length: 8 }, (_, i) => ({ pressed: i === 6, value: i === 6 ? 0.2 : 0 })), axes: [0, 0] }];
    pollPad(); run(1);
    const lightJump = held.jump;
    navigator.getGamepads = real;
    return { ltJump: Math.round(ltJump * 10) / 10, same: Math.abs(ltJump - aJump) < 0.1, hook, lightJump, mode };
  });
  expect(r.ltJump).toBeGreaterThan(3);
  expect(r).toMatchObject({ same: true, hook: true, lightJump: false, mode: "play" });
});

test("LT and RT held through a menu or a released key still count as held", async ({ page }) => {
  const r = await page.evaluate(() => {
    const pad = (on) => {
      const buttons = Array(17).fill(0), presses = (window.__nativePad && window.__nativePad.presses) || Array(17).fill(0);
      for (const i of on) { buttons[i] = 1; presses[i]++; }
      window.__nativePad = { buttons, presses: presses.slice(), axes: [0, 0, 0, 0] };
      pollPad();
    };
    arena(["#           #", "#   @       #", "#############"]);
    run(10);
    pad([6, 7]); // LT and RT down, and kept down
    pause(); const inMenu = held.jump || held.act; // a menu lets go of everything
    resume(); pollPad();
    const afterMenu = { jump: held.jump, act: held.act };
    // Space (jump) and C (tool) pressed and let go on the keyboard while the triggers stay down
    for (const code of ["Space", "KeyC"]) {
      dispatchEvent(new KeyboardEvent("keydown", { code }));
      dispatchEvent(new KeyboardEvent("keyup", { code }));
    }
    const afterKeys = { jump: held.jump, act: held.act };
    pad([]); pollPad();
    const released = { jump: held.jump, act: held.act };
    return { inMenu, afterMenu, afterKeys, released };
  });
  expect(r).toEqual({ inMenu: false, afterMenu: { jump: true, act: true }, afterKeys: { jump: true, act: true }, released: { jump: false, act: false } });
});

test("in the great hall a second ring to the right of the high ring gets Timmy onto the ledge", async ({ page }) => {
  await enter(page, 1, "zaal", 35, 6);
  const r = await page.evaluate(() => {
    owned.add("hook"); tool = "hook";
    const ring0 = R.rings.find((q) => q.x === 35 && q.y === 1), ring1 = R.rings.find((q) => q.x === 41 && q.y === 1);
    // hang from the high ring (as if he got there): stand under it on a plank of our own for a moment
    R.grid[6][34] = R.grid[6][35] = R.grid[6][36] = "=";
    P.x = 35 * TS + TS / 2 - P.w / 2; P.y = 6 * TS - P.h; P.vy = 0; P.face = 1;
    run(1, () => { edges.act = true; }); run(60);
    const hung0 = !!P.hook && P.hook.ring === ring0 && P.hook.phase === "hang";
    // jump off forward, and hook the second ring in the air
    let hooked = false;
    run(60, (i) => { held.jump = i < 20; edges.jump = i === 0; held.right = i < 12;
      if (!hooked && hookTarget() === ring1) { edges.act = true; hooked = true; } });
    run(30);
    const hung1 = !!P.hook && P.hook.ring === ring1 && P.hook.phase === "hang";
    run(20, (i) => { edges.down = i === 0; held.down = i < 2; }); run(40);
    return { ring1: !!ring1, hung0, hung1, onLedge: P.onGround && Math.round((P.y + P.h) / TS) === 5 && P.x > 38 * TS };
  });
  expect(r).toEqual({ ring1: true, hung0: true, hung1: true, onLedge: true });
  noErrors(page);
});

const SEA = [
  "##############################",
  "#::::::::::::::::::::::::::::#",
  "#::::::::::::::::::::::::::::#",
  "#::::::::::::::::::::::::::::#",
  "#::::::::::::::::::::::::::::#",
  "#::::::::::::::::::::::::::::#",
  "#::::::::::::::::::::::::::::#",
  "#::@:::::::::::::::::::::::::#",
  "##############################"];

test("a jellyfish stings a diver and cannot be beaten", async ({ page }) => {
  const r = await page.evaluate((map) => {
    owned.add("dive");
    const m = map.slice(); m[3] = "#::::::J:::::::::::::::::::::#";
    arena(m, "reef");
    const jelly = R.enemies.find((e) => e.kind === "J");
    run(300, () => { const dx = jelly.x + jelly.w / 2 - (P.x + P.w / 2), dy = jelly.y + jelly.h / 2 - (P.y + P.h / 2); held.right = dx > 4; held.left = dx < -4; held.up = dy < -4; held.down = dy > 4; });
    return { hearts: P.hearts, alive: !jelly.dead, moved: jelly.bottom > jelly.top };
  }, SEA);
  expect(r.hearts).toBeLessThan(3);
  expect(r).toMatchObject({ alive: true, moved: true });
});

test("the sea monster warns, charges into the rock and gets dizzy; three bops send it off and open the gates", async ({ page }) => {
  const r = await page.evaluate((map) => {
    owned.add("dive");
    const m = map.slice(); m[6] = "#:::::::::::::::::::M::::::::#"; m[7] = "#::@::::::::::::::::::::::ZZ:#";
    m[6] = m[6].slice(0, 26) + "ZZ" + m[6].slice(28);
    arena(m, "deep");
    const e = R.enemies.find((e) => e.kind === "M");
    const seen = new Set();
    for (let i = 0; i < 600 && e.state !== "stun"; i++) { seen.add(e.state); held.up = e.state === "charge"; step(); }
    seen.add(e.state); held.up = false;
    for (let k = 0; k < 3; k++) { // swim down onto its head while it is dizzy
      e.state = "stun"; e.wait = 200; e.flinch = 0;
      P.x = e.x + e.w / 2 - P.w / 2; P.y = e.y - P.h - 2; P.py = P.y; P.vy = 2; if (P.swim) P.swim.vy = 2;
      run(10, () => { held.down = true; });
      held.down = false;
    }
    return { seen: [...seen].sort(), hp: e.hp, dead: e.dead > 0, gate: R.grid[7][26], hearts: P.hearts > 0 };
  }, SEA);
  expect(r).toEqual({ seen: ["charge", "stun", "swim", "warn"], hp: 0, dead: true, gate: ":", hearts: true });
});

test("a diver can pull a lever under water and the gate floods open", async ({ page }) => {
  const r = await page.evaluate((map) => {
    owned.add("dive");
    const m = map.slice(); m[7] = "#::@::k:::::ZZ::::::::::::::#".padEnd(30, ":").slice(0, 29) + "#"; m[6] = m[6].slice(0, 12) + "ZZ" + m[6].slice(14);
    arena(m, "sunken");
    run(80, () => { held.right = P.x < 6 * TS; held.down = true; });
    held.right = held.down = false;
    edges.up = true; step();
    return [R.grid[7][12], R.grid[6][13]];
  }, SEA);
  expect(r).toEqual([":", ":"]);
});

test("chocolate is too thick to dive in: with the gear Timmy still paddles at the top", async ({ page }) => {
  const r = await page.evaluate(() => {
    owned.add("dive");
    arena([
      "#                #",
      "# @              #",
      "####:::::::::#####",
      "####:::::::::#####",
      "##################"], "candy");
    run(80, () => { held.right = P.x < 7 * TS; });
    return { swim: !!P.swim, dive: !!(P.swim && P.swim.dive) };
  });
  expect(r).toEqual({ swim: true, dive: false });
});

test("little schools of fish swim in the sea rooms and dart away from Timmy", async ({ page }) => {
  const r = await page.evaluate(() => {
    play(15); enterRoom("lagune", 30, 18);
    const f = R.fish[0];
    const far = Math.hypot(f.x - (P.x + P.w / 2), f.y - (P.y + P.h / 2));
    P.x = f.x - P.w / 2; P.y = f.y - P.h / 2; step(); step();
    return { schools: R.fish.length, fled: f.flee > 0, far: far > 0 };
  });
  expect(r.schools).toBeGreaterThan(2);
  expect(r.fled).toBe(true);
});

// ---- the Volcano Isles: lava, geysers, lavafalls and the lava giant
const VOLC = [
  "##############################",
  "#                            #",
  "#                            #",
  "#                            #",
  "#                            #",
  "#                            #",
  "#                            #",
  "#                            #",
  "#  @                         #",
  "##############################"
];

test("lava sends Timmy back to the checkpoint with a heart less", async ({ page }) => {
  const r = await page.evaluate((map) => {
    const m = map.slice(); m[9] = "#######LLLL###################"; m[8] = "#  @                         #";
    arena(m, "volcano");
    const hearts = P.hearts;
    run(300, () => { held.right = P.hearts === hearts; });
    held.right = false;
    return { lost: hearts - P.hearts, back: Math.abs(P.x - R.start.x * TS) < TS * 2 };
  }, VOLC);
  expect(r).toEqual({ lost: 1, back: true });
});

test("lava and geysers keep the game running with an older audio script without the new sounds", async ({ page }) => {
  const r = await page.evaluate((map) => {
    for (const k of ["sizzle", "geyser", "pour", "stamp", "roar"]) delete SFX[k];
    const m = map.slice(); m[9] = "#######LLLL###################"; m[8] = "#  @     e                    #";
    arena(m, "volcano");
    const hearts = P.hearts;
    R.geysers[0].t = GEYSER.rest - 2;
    run(300, () => { held.right = P.hearts === hearts; });
    held.right = false;
    return { lost: hearts - P.hearts };
  }, VOLC);
  expect(r).toEqual({ lost: 1 });
});

test("a geyser rumbles, then throws Timmy high up", async ({ page }) => {
  const r = await page.evaluate((map) => {
    const m = map.slice(); m[8] = "#  @ e                        #";
    arena(m, "volcano");
    const gy = R.geysers[0];
    P.x = gy.x * TS + (TS - P.w) / 2; P.px = P.x;
    gy.t = GEYSER.rest - 2;
    const y0 = P.y; let top = P.y, warned = false;
    run(GEYSER.warn + 120, () => { warned = warned || geyserPhase(gy) === "warn"; top = Math.min(top, P.y); });
    return { warned, rose: Math.round((y0 - top) / TS) };
  }, VOLC);
  expect(r.warned).toBe(true);
  expect(r.rose).toBeGreaterThanOrEqual(5);
});

test("a lavafall pours now and then: dry it is safe, pouring it hurts", async ({ page }) => {
  const r = await page.evaluate((map) => {
    const m = map.slice(); m[1] = "#      V                     #";
    arena(m, "volcano");
    const f = R.lavafalls[0];
    P.x = f.x * TS + (TS - P.w) / 2; P.px = P.x;
    f.t = 0; const h0 = P.hearts;
    run(LAVAFALL.off - 5);
    const dry = P.hearts === h0;
    run(LAVAFALL.warn + 60);
    return { dry, hurt: P.hearts < h0 };
  }, VOLC);
  expect(r).toEqual({ dry: true, hurt: true });
});

test("the lava giant slams and gets stuck; three jumps on its head turn it to stone and open the gate", async ({ page }) => {
  const r = await page.evaluate((map) => {
    const m = map.slice(); m[8] = "#  @        K           ZZ   #"; m[7] = "#                       ZZ   #";
    arena(m, "volcano");
    const e = R.enemies.find((e) => e.kind === "K");
    e.cool = 0; const seen = new Set();
    for (let i = 0; i < 900 && e.state !== "stuck"; i++) { seen.add(e.state); P.inv = 0; step(); }
    seen.add(e.state);
    const waves = R.shots.filter((s) => s.k === "wave").length;
    for (let k = 0; k < 3; k++) { // jump onto its head while its fists are stuck
      e.state = "stuck"; e.wait = 200; e.flinch = 0;
      const hb = giantBox(e);
      P.x = hb.x + hb.w / 2 - P.w / 2; P.y = hb.y - P.h - 2; P.py = P.y; P.vy = 3; P.onGround = false;
      run(4);
    }
    run(200);
    return { stuck: seen.has("stuck"), raise: seen.has("raise"), waves, hp: e.hp, dead: e.dead > 0, gate: R.grid[8][23] };
  }, VOLC);
  expect(r).toEqual({ stuck: true, raise: true, waves: 2, hp: 0, dead: true, gate: " " });
});

// ---------- feedback on what Timmy does (game feel) ----------
// what a frame may never touch: drawing the effects leaves the game's state as it was
const feelState = () => JSON.stringify({ P, fxs: fxs.map((f) => ({ ...f, gm: f.gm && [f.gm.x, f.gm.y] })), parts, hitStop, rumble, time: G.time });

test("a fall of a few tiles lands with a puff of dust and a squash, a jump leaves with a stretch, and drawing them changes nothing", async ({ page }) => {
  const r = await page.evaluate((stateSrc) => {
    const state = new Function("return " + stateSrc)();
    arena(["#           #", "#           #", "# @         #", "####        #", "#           #", "#           #", "#           #", "#############"]);
    let land = null, unchanged = true;
    run(90, () => {
      held.right = P.x < 5 * TS;
      if (!land && P.squash && P.squash.k < 0) {
        land = { a: P.squash.a, dust: parts.length };
        const before = state(); render(0.5); unchanged = unchanged && state() === before;
      }
    });
    const after = P.squash; // gone again after a few steps
    run(1, () => { edges.jump = held.jump = true; });
    const stretch = P.squash && P.squash.k;
    const before = state(); render(0.5); unchanged = unchanged && state() === before;
    held.jump = false; run(60);
    // a hop down one tile: no squash
    arena(["#        #", "# @      #", "###      #", "#        #", "##########"]);
    let small = false;
    run(60, () => { held.right = true; if (P.squash && P.squash.k < 0) small = true; });
    return { land, after, stretch, unchanged, small };
  }, feelState.toString());
  expect(r.land).not.toBeNull();
  expect(r.land.dust).toBeGreaterThan(0);
  expect(r.after).toBeNull();
  expect(r.stretch).toBe(1);
  expect(r.unchanged).toBe(true);
  expect(r.small).toBe(false);
});

test("gems in a row climb the scale; after a pause the next one starts low again and pops", async ({ page }) => {
  const r = await page.evaluate(() => {
    arena(["#                         #", "# @ o o o            o    #", "###########################"]);
    const notes = [], gem = SFX.gem, pops = [];
    SFX.gem = (n) => notes.push(n);
    try { run(200, () => { held.right = true; if (fxs.some((f) => f.k === "gem")) pops.push(1); }); }
    finally { SFX.gem = gem; }
    return { notes, popped: pops.length > 0 };
  });
  expect(r.notes).toEqual([0, 2, 4, 0]);
  expect(r.popped).toBe(true);
});

test("with less shaking and flashing a key does not fly: its slot simply fills", async ({ page }) => {
  const flew = await page.evaluate(() => {
    calmFx = true;
    arena(["#            #", "# @ r        #", "##############"]);
    run(60, () => { held.right = true; });
    const n = document.querySelectorAll(".flyKey").length;
    calmFx = false;
    return n;
  });
  expect(flew).toBe(0);
  await expect(page.locator('#hudKeys [data-key="r"].has')).toHaveCount(1);
});

test("a key holds the game still for a moment and flies to its slot", async ({ page }) => {
  const r = await page.evaluate(() => {
    arena(["#            #", "# @ r        #", "##############"]);
    let xs = null;
    run(60, () => {
      held.right = true;
      if (!xs && G.keys.has("r")) xs = [];
      else if (xs && xs.length < FEEL.keyStop) xs.push(P.x);
    });
    return { still: new Set(xs).size, stop: FEEL.keyStop };
  });
  expect(r.still).toBe(1); // the same place all through the pause
  await expect(page.locator('#hudKeys [data-key="r"].has')).toHaveCount(1);
});

test("an opened lock falls apart block by block from where Timmy touched it, though the way is open at once", async ({ page }) => {
  const r = await page.evaluate(() => {
    arena(["#              #", "#      RR      #", "# @ r  RR      #", "################"]);
    let blocks = null;
    run(90, () => { held.right = true; if (!blocks && fxs.some((f) => f.k === "block")) blocks = fxs.filter((f) => f.k === "block").map((f) => [f.x, f.y, f.delay, f.click]); });
    return { blocks, locks: R.grid.flat().filter((c) => c === "R").length };
  });
  expect(r.locks).toBe(0);
  const delays = r.blocks.map((b) => b[2]), first = r.blocks.filter((b) => b[2] === Math.min(...delays)), last = r.blocks.filter((b) => b[2] === Math.max(...delays));
  expect([first.length, first[0][0], last.length, last[0][0]]).toEqual([1, 7, 1, 8]); // touched from the left: the near side goes first
  expect(Math.max(...r.blocks.map((b) => b[2]))).toBeLessThanOrEqual(15); // a quarter of a second at most
  expect(r.blocks.filter((b) => b[3]).length).toBe(new Set(r.blocks.map((b) => b[2])).size); // one click per turn
});

test("stomping a creature: a star at his feet and a moment of stillness", async ({ page }) => {
  const r = await page.evaluate(() => {
    arena(["#       #", "#   @   #", "#       #", "#       #", "#   w   #", "#########"]);
    let hit = null;
    run(60, () => { if (!hit && R.enemies.some((e) => e.dead)) hit = { stop: hitStop, star: fxs.some((f) => f.k === "star") }; });
    return hit;
  });
  expect(r).toEqual({ stop: 3, star: true });
});

test("a door creaks and swings open as the picture fades", async ({ page }) => {
  const r = await page.evaluate(() => {
    const other = buildRoom("other", { name: "Other", theme: "cave", map: ["#         #", "#     9   #", "###########"] });
    G.rooms.other = other;
    arena(["#           #", "#   @  9    #", "#############"], "cave");
    const door = R.doors[0], creak = SFX.creak; let creaks = 0;
    SFX.creak = () => creaks++;
    run(60, () => { held.right = P.x < 7 * TS; });
    run(1, () => { held.right = false; edges.up = true; });
    const from = fade && fade.from === door;
    run(4); render(0.5);
    SFX.creak = creak;
    return { from, creaks };
  });
  expect(r).toEqual({ from: true, creaks: 1 });
});

test("a lost heart flashes and shakes in the top bar, but not with less shaking and flashing", async ({ page }) => {
  const lost = (calm) => page.evaluate((calm) => {
    calmFx = calm;
    arena(["#           #", "#   @       #", "#############"]);
    P.inv = 0; hurt(P.x + 40);
    onHud(); // something else in the top bar changes (a gem): the heart keeps shaking
    return document.querySelectorAll("#hudHearts .lost").length;
  }, calm);
  expect(await lost(false)).toBe(1);
  await expect(page.locator("#hudHearts .lost")).toHaveCount(0); // and then it is empty
  expect(await lost(true)).toBe(0);
  const still = await page.evaluate(() => { // the screen keeps still when the ground shakes
    rumble = 9; render(1); const y = viewAt.y;
    rumble = 0; render(1);
    calmFx = false;
    return y === viewAt.y;
  });
  expect(still).toBe(true);
});
