// The walkthrough videos (tools/walkthrough.js): a run recorded step by step plays again exactly, also when creatures
// pick their way at random, and the buttons survive packing into the run file.
const { test, expect } = require("@playwright/test");
const { seed, noErrors } = require("./helpers");
const { walkInstall, walkStart, toolsBefore, packInput, unpackInput } = require("../tools/walkthrough.js");

test("a recorded run plays again step for step", async ({ page }) => {
  await seed(page);
  const li = 5; // the sunny bay: water, rafts and creatures, with the tools of the levels before it
  await page.evaluate(`(${walkInstall})(${JSON.stringify([li, 60])})`);
  const res = await page.evaluate(([li, tools, start]) => {
    const W = window.__walk;
    // record: the game's step() records while the level runs; walk, jump, run, take the umbrella and turn back
    new Function("return " + start)()([li, tools, true]);
    for (let i = 0; i < 900; i++) {
      for (const k in held) held[k] = false;
      held.right = i < 500 || i > 700; held.left = i >= 500 && i <= 700; held.run = i > 750;
      held.jump = i % 90 < 20; edges.jump = i % 90 === 0;
      if (i === 120) setTool("umbrella");
      step();
    }
    const input = W.input.slice(), checks = W.checks.slice(), end = W.where();
    // play it again from a fresh start of the level, now with the sound on: the noise of the effects takes its own
    // random numbers, so the creatures still do the same
    W.recording = false;
    unlockAudio();
    new Function("return " + start)()([li, tools, false]);
    W.input = input; W.checkAt = {};
    for (const c of checks) W.checkAt[c[0]] = c;
    const wrong = W.replay(0, input.length);
    return { steps: input.length, checks: checks.length, kinds: new Set(input).size, wrong, end, again: W.where() };
  }, [li, toolsBefore(li), walkStart.toString()]);
  expect(res.steps).toBe(900);
  expect(res.checks).toBe(15);
  expect(res.kinds).toBeGreaterThan(4);
  expect(res.wrong).toBeNull();
  expect(res.again).toEqual(res.end);
  noErrors(page);
});

test("starting the recorded level again hands out the same tools", async ({ page }) => {
  await seed(page);
  await page.evaluate(`(${walkInstall})(${JSON.stringify([0, 60])})`);
  const owned0 = await page.evaluate((start) => {
    new Function("return " + start)()([0, [], true]);
    owned.add("umbrella"); tool = "umbrella"; // found in the level, then Pause → Start again
    play(0);
    return { owned: [...owned], tool };
  }, walkStart.toString());
  expect(owned0).toEqual({ owned: [], tool: "hands" });
  noErrors(page);
});

test("the sound never takes the game's random numbers", async ({ page }) => {
  await seed(page);
  await page.evaluate(`(${walkInstall})(${JSON.stringify([0, 60])})`);
  const used = await page.evaluate(() => {
    unlockAudio();
    const r = Math.random;
    let used = 0;
    Math.random = () => { used++; return 0.5; }; // as during a seeded step
    try { hiss(0.1, 800, 0.05); SFX.land(); soundFollow(); } finally { Math.random = r; }
    return used;
  });
  expect(used).toBe(0);
  noErrors(page);
});

test("the buttons of a run pack and unpack", () => {
  const input = [0, 0, 0, 2, 2, 130, 18, 2048, 2048, 2048, 4095, 1];
  expect(unpackInput(packInput(input))).toEqual(input);
  expect(toolsBefore(0)).toEqual([]);
  expect(toolsBefore(15)).toContain("dive");
});
