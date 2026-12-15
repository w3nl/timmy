#!/usr/bin/env node
// Walkthrough videos: one video per level that shows the whole way through it, from the start to the exit.
//
// The game runs at a fixed time step of 1/60 s, so a run through a level can be kept as the buttons held in every step
// and played again exactly. That is what this script does, in three parts:
//
//   npm run walkthrough -- record 5        play level 5 yourself in a browser window; when Timmy reaches the exit the
//                                          run is saved in docs/walkthroughs/level-05.json (only the buttons per step,
//                                          a few kilobytes). Pause → Start again starts the recording over; close the
//                                          window to stop without saving. Needs a screen (run it on your computer).
//   npm run walkthrough -- verify [levels] plays the saved runs again without drawing (seconds per level) and checks
//                                          that each still reaches the exit, step for step as recorded. Run it after a
//                                          level or physics change: a run that no longer fits must be recorded again.
//   npm run walkthrough -- render [levels] makes the videos from the saved runs: dist/walkthroughs/timmy-level-05-en.mp4,
//                                          a card with the level's name, then the run, then the level-complete card
//                                          (after level 24 the end scene), 1920×1080, with the game's music, effects
//                                          and ambience (the voices are left out: speech cannot be recorded).
//
// [levels] is a level number (1–24), a range (1-7), a list (3,5,9) or "all" (the default: every recorded level), so
// "render all" makes 24 videos once all 24 levels are recorded. Environment variables:
//   LANGS=en       the language(s) of the videos, en (the default), nl, or en,nl for both
//   FPS=30         frames per second (30, the default, or 60: twice the frames, twice the time)
//   SOUND=0        no sound track
//   PW_CHROMIUM=…  a Chromium that is already installed
// Needs Playwright (the dev dependency) and, for render, ffmpeg.
//
// How a run stays exact: the script wraps the game's step() (also during the recording, where the game's own loop calls
// it) and gives every step the same random numbers (a seeded Math.random() while the step runs, see walkInstall()), so
// the creatures that pick a way at random pick the same one again. Every second of the run Timmy's room and position
// are kept as well (checks); verify and render stop with an error where the game no longer ends up in the same place.
const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const { spawn } = require("child_process");
const { chromium } = require("playwright");

const root = path.join(__dirname, "..");
global.T = (en) => en;
const { LEVELS } = require(path.join(root, "js", "levels.js"));

const RUNS = path.join(root, "docs", "walkthroughs");
const OUT = path.join(root, "dist", "walkthroughs");
const PORT = 4197;
const FPS = Number(process.env.FPS) === 60 ? 60 : 30;
const STEPS_PER_FRAME = 60 / FPS;
const VIEW = { w: 1280, h: 720, dpr: 1.5 }; // 1920×1080; the game draws its pixels at a whole scale (3) of it
const CHECK_EVERY = 60; // a check of Timmy's room and position every second of the run
const INTRO_SECS = 3, OUTRO_SECS = 4, FADE_SECS = 0.4;
const TOOL_LETTERS = { u: "umbrella", h: "hook", l: "lamp", d: "dive" }; // as in tools/check.js
const TEXT = {
  walkthrough: ["Walkthrough", "Zo haal je het"],
  level: ["Level", "Level"]
};

const pad = (n) => String(n).padStart(2, "0");
const runFile = (li) => path.join(RUNS, `level-${pad(li + 1)}.json`);
// a fingerprint of the level as it is drawn in js/levels.js: when it changes, a recorded run may no longer fit
const levelHash = (li) => crypto.createHash("sha256").update(JSON.stringify(LEVELS[li])).digest("hex").slice(0, 16);

// The tools Timmy has when he starts a level, playing the levels in order: those found in the levels before it
// (a tool already owned is not in the level any more, as in the game). Level 16 and on need the diving gear of level 11.
function toolsBefore(li) {
  const tools = new Set();
  for (let i = 0; i < li; i++) {
    for (const room of Object.values(LEVELS[i].rooms)) {
      const cells = room.map.join("");
      for (const [letter, t] of Object.entries(TOOL_LETTERS)) if (cells.includes(letter)) tools.add(t);
    }
  }
  return [...tools];
}

// the buttons of every step, run-length coded: "value" or "value*count", in base 36, 40 to a line
function packInput(input) {
  const runs = [];
  for (let i = 0; i < input.length;) {
    let j = i;
    while (j < input.length && input[j] === input[i]) j++;
    runs.push(j - i > 1 ? `${input[i].toString(36)}*${(j - i).toString(36)}` : input[i].toString(36));
    i = j;
  }
  const lines = [];
  for (let i = 0; i < runs.length; i += 40) lines.push(runs.slice(i, i + 40).join(" "));
  return lines;
}
function unpackInput(lines) {
  const input = [];
  for (const tok of lines.join(" ").split(" ").filter(Boolean)) {
    const [v, n] = tok.split("*");
    const value = parseInt(v, 36), count = n ? parseInt(n, 36) : 1;
    for (let k = 0; k < count; k++) input.push(value);
  }
  return input;
}

// ---------- in the page ----------
// Wraps the game for recording and playing a run of level li. A step's buttons are one number: the held buttons
// (bits 0–6), the one-shot presses (bits 7–10) and the tool in hand (bits 11 and up, its place in TOOL_ORDER).
function walkInstall([li, checkEvery]) {
  if (window.__walk) return;
  const W = { li, tools: [], recording: false, started: false, finished: false, input: [], checks: [] };
  let seed = 0;
  const rng = () => { // mulberry32: the same numbers every time from the same seed
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const HELD = ["left", "right", "up", "down", "jump", "run", "act"], EDGES = ["jump", "up", "down", "act"];
  const ACTIVE = ["play", "fade", "death"]; // the modes in which a step moves the game on (not a menu, the wheel or pause)
  const baseStep = step, baseStart = startLevel, baseFinish = finishLevel;
  // one step of the game with the seeded random numbers (the drawing keeps the real ones: it changes nothing)
  const realRandom = Math.random;
  W.seeded = () => {
    Math.random = rng;
    try { baseStep(); } finally { Math.random = realRandom; }
  };
  // The sound takes its own random numbers (the noise of hiss(), the ambience's birds and drips), never the game's:
  // whether the sound is on, or the noise buffer already made, must not change what the creatures do.
  for (const name of ["hiss", "noiseBuffer", "ambFollow", "ambEvent", "musicFollow", "soundFollow"]) {
    const f = window[name];
    if (typeof f !== "function") continue;
    window[name] = function (...args) {
      const r = Math.random;
      Math.random = realRandom;
      try { return f.apply(this, args); } finally { Math.random = r; }
    };
  }
  W.code = () => {
    let v = 0;
    HELD.forEach((k, i) => { if (held[k]) v |= 1 << i; });
    EDGES.forEach((k, i) => { if (edges[k]) v |= 1 << (7 + i); });
    return v | (Math.max(0, TOOL_ORDER.indexOf(tool)) << 11);
  };
  W.apply = (v) => {
    HELD.forEach((k, i) => { held[k] = !!(v & (1 << i)); });
    EDGES.forEach((k, i) => { edges[k] = !!(v & (1 << (7 + i))); });
    const t = TOOL_ORDER[v >> 11] || "hands";
    if (t !== tool) setTool(t); // chosen with the wheel or a number key during the recording
  };
  W.where = () => [R.id, Math.round(P.x * 100) / 100, Math.round(P.y * 100) / 100];
  // every start of a level starts the same random numbers; starting the recorded level again starts the recording over
  // the tools of the levels before it, as at the start of the run (so a tool found before Start again is in the level again)
  window.startLevel = (i) => {
    seed = 0x7133 + i * 7919;
    W.started = W.recording && i === li && !demo;
    if (W.started) { W.input = []; W.checks = []; W.finished = false; }
    if (i === li && !demo) { owned = new Set(W.tools); tool = "hands"; save.tools = [...owned]; save.tool = tool; }
    baseStart(i);
  };
  // while recording, the game's own loop calls this: each step of the level is kept, with its buttons
  window.step = () => {
    if (W.started && !W.finished && ACTIVE.includes(mode)) {
      if (W.input.length % checkEvery === 0) W.checks.push([W.input.length, ...W.where()]);
      W.input.push(W.code());
      W.seeded();
    } else baseStep();
  };
  finishLevel = () => {
    if (G && G.li === li) W.finished = true;
    baseFinish();
  };
  // playing a run: steps from..to of the input, checking where Timmy is; returns a mismatch, or null
  W.replay = (from, to) => {
    for (let i = from; i < to; i++) {
      const c = W.checkAt[i];
      if (c) {
        const [room, x, y] = W.where();
        if (room !== c[1] || Math.abs(x - c[2]) > 0.5 || Math.abs(y - c[3]) > 0.5) {
          return `step ${i} (${(i / 60).toFixed(1)} s): Timmy is in ${room} at ${x.toFixed(1)}, ${y.toFixed(1)}; the recording had ${c[1]} at ${c[2]}, ${c[3]}`;
        }
      }
      if (W.finished) return `the level was finished at step ${i}, before the end of the recording (${W.input.length} steps)`;
      W.apply(W.input[i]);
      W.seeded();
    }
    return null;
  };
  window.__walk = W;
}

// in the page: start the level with the tools Timmy has at that point of the game
function walkStart([li, tools, recording]) {
  __walk.tools = tools; // startLevel() hands them out
  __walk.recording = recording;
  play(li);
}

// ---------- the browser ----------
function serve() {
  return spawn(process.execPath, [path.join(root, "tools", "serve.js"), String(PORT)], { cwd: root, stdio: "ignore" });
}

async function openPage(browser, lang, li, { view = null, setup = null } = {}) {
  const page = await browser.newPage(view ? { viewport: { width: view.w, height: view.h }, deviceScaleFactor: view.dpr } : { viewport: null });
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") page.errors.push(m.text()); });
  if (setup) await page.addInitScript(setup);
  for (let i = 0; ; i++) { // wait for the server
    try { await page.goto(`http://127.0.0.1:${PORT}/?lang=${lang}`); break; } catch (e) { if (i > 50) throw e; await new Promise((r) => setTimeout(r, 100)); }
  }
  await page.evaluate(([lang, li]) => {
    localStorage.clear();
    localStorage.setItem("timmy-lang", lang);
    localStorage.setItem("timmy-intro", "1");
    // a game on its way to this level: the levels before it done
    const best = {};
    for (let i = 0; i < li; i++) best[i] = { gems: 0, total: 0, secrets: 0, secretsTotal: 0 };
    localStorage.setItem("timmy", JSON.stringify({ unlocked: Math.max(1, li + 1), best, tools: [], tool: "hands", at: 0 }));
  }, [lang, li]);
  await page.reload();
  await page.waitForFunction(() => typeof mode !== "undefined" && mode === "title");
  await page.evaluate(`(${walkInstall})(${JSON.stringify([li, CHECK_EVERY])})`);
  return page;
}

function launch(headless = true) {
  const opts = { headless };
  if (process.env.PW_CHROMIUM) opts.executablePath = process.env.PW_CHROMIUM;
  if (!headless) opts.args = ["--window-size=1280,800"];
  return chromium.launch(opts);
}

// ---------- record ----------
async function record(li) {
  const lv = LEVELS[li];
  console.log(`Recording level ${li + 1}, ${lv.name}.`);
  console.log("Play it to the exit in the browser window. Pause → Start again starts the recording over.");
  console.log("Close the window to stop without saving.");
  const browser = await launch(false);
  try {
    const page = await openPage(browser, process.env.LANGS ? process.env.LANGS.split(",")[0] : "en", li);
    await page.evaluate(() => { // a small label, only in this window
      const d = document.createElement("div");
      d.textContent = "● REC";
      d.style.cssText = "position:fixed;right:12px;bottom:12px;z-index:99;padding:4px 10px;border-radius:8px;background:#b00020;color:#fff;font:700 14px system-ui;pointer-events:none;opacity:.85";
      document.body.appendChild(d);
    });
    await page.evaluate(`(${walkStart})(${JSON.stringify([li, toolsBefore(li), true])})`);
    await page.bringToFront();
    let closed = false;
    page.on("close", () => { closed = true; });
    while (!closed) {
      const done = await page.evaluate(() => __walk.finished).catch(() => false);
      if (done) break;
      await new Promise((r) => setTimeout(r, 400));
    }
    if (closed) { console.log("Stopped: nothing saved."); return; }
    const { input, checks } = await page.evaluate(() => ({ input: __walk.input, checks: __walk.checks }));
    if (page.errors.length) console.warn("Errors in the page while recording:\n" + page.errors.join("\n"));
    const head = {
      level: li + 1, name: lv.name, version: await page.evaluate(() => typeof GAME_VERSION === "undefined" ? null : GAME_VERSION),
      levelHash: levelHash(li), tools: toolsBefore(li), fps: 60, steps: input.length
    };
    // one check and one line of input per line, so a new recording reads well in a diff
    const list = (a) => "[\n" + a.map((x) => "  " + JSON.stringify(x)).join(",\n") + "\n ]";
    const json = JSON.stringify(head, null, 1).slice(0, -2) + `,\n "checks": ${list(checks)},\n "input": ${list(packInput(input))}\n}\n`;
    fs.mkdirSync(RUNS, { recursive: true });
    fs.writeFileSync(runFile(li), json);
    console.log(`Saved ${path.relative(root, runFile(li))}: ${input.length} steps (${fmt(input.length / 60)}).`);
    await new Promise((r) => setTimeout(r, 1500)); // a moment to see the level-complete card
  } finally {
    await browser.close().catch(() => {});
  }
}

const fmt = (secs) => `${Math.floor(secs / 60)}:${pad(Math.round(secs % 60))}`;

function loadRun(li) {
  const run = JSON.parse(fs.readFileSync(runFile(li), "utf8"));
  run.inputs = unpackInput(run.input);
  if (run.inputs.length !== run.steps) throw new Error(`${path.relative(root, runFile(li))}: ${run.inputs.length} steps in the input, ${run.steps} expected`);
  if (run.levelHash !== levelHash(li)) console.warn(`Level ${li + 1} has changed since it was recorded: the run may no longer fit.`);
  return run;
}

// a page ready to play a recorded run (not started yet)
async function prepareRun(page, li, run) {
  await page.evaluate(([inputs, checks]) => {
    __walk.input = inputs;
    __walk.checkAt = {};
    for (const c of checks) __walk.checkAt[c[0]] = c;
  }, [run.inputs, run.checks]);
}

// ---------- verify ----------
async function verify(levels) {
  const browser = await launch();
  let bad = 0;
  try {
    for (const li of levels) {
      const run = loadRun(li);
      const page = await openPage(browser, "en", li, { setup: () => { window.requestAnimationFrame = () => 0; } }); // only the replay moves the game
      await prepareRun(page, li, run);
      await page.evaluate(`(${walkStart})(${JSON.stringify([li, run.tools, false])})`);
      let wrong = null;
      for (let i = 0; i < run.steps && !wrong; i += 3000) wrong = await page.evaluate(([a, b]) => __walk.replay(a, b), [i, Math.min(run.steps, i + 3000)]);
      const finished = await page.evaluate(() => __walk.finished);
      if (!wrong && !finished) wrong = "the run ends before the exit";
      if (!wrong && page.errors.length) wrong = "errors in the page:\n" + page.errors.join("\n");
      console.log(`Level ${pad(li + 1)} ${LEVELS[li].name}: ${wrong ? "✗ " + wrong : `✓ reaches the exit (${fmt(run.steps / 60)})`}`);
      if (wrong) bad++;
      await page.close();
    }
  } finally {
    await browser.close();
  }
  if (bad) { console.error(`${bad} run(s) no longer fit: record them again (npm run walkthrough -- record <level>).`); process.exitCode = 1; }
}

// ---------- render ----------
const OVERLAY_CSS = `
  #promoCard h1{font-size:64px!important;max-width:90%}
  #promoCard img{width:150px!important;height:150px!important;border-radius:30px!important}`;

async function render(levels) {
  const langs = (process.env.LANGS || "en").split(",").map((s) => s.trim()).filter(Boolean);
  const sound = process.env.SOUND !== "0";
  const { pageSetup, encode, silent } = require("./promo-video.js");
  const icon = `data:image/png;base64,${fs.readFileSync(path.join(root, "icons", "icon-512.png")).toString("base64")}`;
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await launch();
  try {
    for (const li of levels) {
      const run = loadRun(li);
      for (const lang of langs) {
        const L = lang === "nl" ? 1 : 0;
        const file = path.join(OUT, `timmy-level-${pad(li + 1)}-${lang}.mp4`);
        const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "timmy-walkthrough-"));
        try {
          const started = Date.now();
          const page = await openPage(browser, lang, li, { view: VIEW, setup: pageSetup });
          await prepareRun(page, li, run);
          const filmSteps = li === LEVELS.length - 1 ? await page.evaluate(() => typeof ENDING_LEN === "undefined" ? 0 : ENDING_LEN + 120) : 0;
          const total = INTRO_SECS + run.steps / 60 + filmSteps / 60 + OUTRO_SECS;
          await page.evaluate(([css, total, sound]) => {
            const st = document.createElement("style");
            st.textContent = "#title,#touch,#fps,#introSkip{visibility:hidden!important}" + css;
            document.head.appendChild(st);
            for (const k of ["effects", "music", "ambience"]) SOUND[k].on = sound;
            SOUND.voices.on = false;
            if (sound) { window.audioSetup(total); window.audioScene(0, total); }
          }, [OVERLAY_CSS, total, sound]);
          await page.evaluate(`(${walkStart})(${JSON.stringify([li, run.tools, false])})`);
          const name = await page.evaluate(() => G.lv.name);
          await page.evaluate(([html]) => {
            const c = document.getElementById("promoCard");
            c.hidden = false; c.innerHTML = html;
            soundFollow();
          }, [`<img src="${icon}" alt=""><h1>${name}</h1><p>${TEXT.level[L]} ${li + 1} · ${TEXT.walkthrough[L]}</p>`]);

          const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "png", "-framerate", String(FPS), "-i", "-",
            "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", "-preset", "medium", "-tune", "animation",
            "-g", String(FPS), "-movflags", "+faststart", path.join(tmp, "video.mp4")], { stdio: ["pipe", "inherit", "inherit"] });
          // an ffmpeg that fails (or is missing) stops the frames at once, and the error goes through the clean-up below
          let ffError = null;
          const done = new Promise((ok, fail) => {
            ff.on("error", (e) => { ffError = ffError || e; fail(e); });
            ff.on("close", (c) => { if (c === 0) ok(); else { ffError = ffError || new Error(`ffmpeg stopped with ${c}`); fail(ffError); } });
          });
          done.catch(() => {}); // seen through ffError while the frames are made, and awaited at the end
          ff.stdin.on("error", (e) => { ffError = ffError || e; });
          const put = (png) => {
            if (ffError) throw ffError;
            if (ff.stdin.write(png)) return null;
            return new Promise((ok, fail) => {
              const check = setInterval(() => { if (ffError) { clearInterval(check); fail(ffError); } }, 200);
              ff.stdin.once("drain", () => { clearInterval(check); ok(); });
            });
          };
          let frame = 0;
          const fadeFrames = Math.round(FADE_SECS * FPS);
          // one frame: the sound clock, the steps of the frame (fn in the page), the picture, the fade
          const shoot = async (stepsFn, fade) => {
            const res = await page.evaluate(([t, fade, fn]) => {
              if (window.audioClock && AC) window.audioClock(t);
              const r = fn ? new Function("return " + fn)()() : null;
              render(1);
              document.getElementById("promoFade").style.opacity = String(fade);
              return r;
            }, [frame / FPS, fade, stepsFn]);
            await put(await page.screenshot({ type: "png" }));
            frame++;
            return res;
          };
          // the card with the level's name, over the start of the level
          const introFrames = INTRO_SECS * FPS;
          for (let f = 0; f < introFrames; f++) await shoot(null, Math.max(0, 1 - f / fadeFrames));
          await page.evaluate(() => { document.getElementById("promoCard").hidden = true; });
          // the run itself
          let wrong = null, lastLog = Date.now();
          for (let i = 0; i < run.steps && !wrong; i += STEPS_PER_FRAME) {
            wrong = await shoot(`() => __walk.replay(${i}, ${Math.min(run.steps, i + STEPS_PER_FRAME)})`, 0);
            if (Date.now() - lastLog > 10000) {
              lastLog = Date.now();
              console.log(`  level ${li + 1} (${lang}): ${Math.round((i / run.steps) * 100)} %`);
            }
          }
          if (!wrong && !(await page.evaluate(() => __walk.finished))) wrong = "the run ends before the exit";
          if (wrong) throw new Error(`level ${li + 1}: the recorded run no longer fits: ${wrong}. Record it again.`);
          // after the last level the end scene plays, as in the game; then the card a little longer
          for (let s = 0; s < filmSteps && (await page.evaluate(() => mode === "intro")); s += STEPS_PER_FRAME) {
            await shoot(`() => { for (let k = 0; k < ${STEPS_PER_FRAME}; k++) step(); }`, 0);
          }
          const outroFrames = OUTRO_SECS * FPS;
          for (let f = 0; f < outroFrames; f++) await shoot(`() => { for (let k = 0; k < ${STEPS_PER_FRAME}; k++) step(); }`, Math.max(0, 1 - (outroFrames - 1 - f) / fadeFrames));
          ff.stdin.end();
          await done;
          if (page.errors.length) throw new Error("errors in the page:\n" + page.errors.join("\n"));
          if (sound) {
            const { bytes, peak } = await page.evaluate(() => window.audioPcm());
            if (!(peak > 0.01)) throw new Error("the sound track is silent");
            const fd = fs.openSync(path.join(tmp, "sound.wav"), "w");
            const head = Buffer.alloc(44);
            head.write("RIFF", 0); head.writeUInt32LE(36 + bytes, 4); head.write("WAVEfmt ", 8); head.writeUInt32LE(16, 16);
            head.writeUInt16LE(1, 20); head.writeUInt16LE(2, 22); head.writeUInt32LE(44100, 24); head.writeUInt32LE(44100 * 4, 28);
            head.writeUInt16LE(4, 32); head.writeUInt16LE(16, 34); head.write("data", 36); head.writeUInt32LE(bytes, 40);
            fs.writeSync(fd, head);
            const PIECE = 6 * 1024 * 1024;
            for (let at = 0; at < bytes; at += PIECE) fs.writeSync(fd, Buffer.from(await page.evaluate(([a, n]) => window.audioPiece(a, n), [at, PIECE]), "base64"));
            fs.closeSync(fd);
            encode(tmp, file);
          } else {
            silent(tmp, file);
          }
          await page.close();
          console.log(`  ${frame} frames (${fmt(frame / FPS)}), made in ${fmt((Date.now() - started) / 1000)}`);
        } finally {
          fs.rmSync(tmp, { recursive: true, force: true });
        }
      }
    }
  } finally {
    await browser.close();
  }
}

// ---------- the command line ----------
function parseLevels(arg, recordedOnly) {
  const n = LEVELS.length;
  let list;
  if (!arg || arg === "all") list = [...Array(n).keys()];
  else {
    list = [];
    for (const part of arg.split(",")) {
      const m = part.trim().match(/^(\d+)(?:-(\d+))?$/);
      if (!m) throw new Error(`not a level: ${part} (use 5, 1-7, 3,5,9 or all)`);
      const a = +m[1], b = m[2] ? +m[2] : a;
      for (let i = a; i <= b; i++) {
        if (i < 1 || i > n) throw new Error(`there is no level ${i} (1–${n})`);
        list.push(i - 1);
      }
    }
  }
  if (!recordedOnly) return list;
  const missing = list.filter((li) => !fs.existsSync(runFile(li)));
  if (missing.length && arg && arg !== "all") throw new Error(`not recorded yet: level ${missing.map((li) => li + 1).join(", ")} (npm run walkthrough -- record <level>)`);
  if (missing.length) console.log(`Not recorded yet, skipped: level ${missing.map((li) => li + 1).join(", ")}`);
  return list.filter((li) => !missing.includes(li));
}

async function main() {
  const [cmd, arg] = process.argv.slice(2);
  if (!["record", "verify", "render"].includes(cmd)) {
    console.log("Usage: npm run walkthrough -- record <level> | verify [levels] | render [levels]\n(see the top of tools/walkthrough.js)");
    process.exitCode = cmd ? 1 : 0;
    return;
  }
  if (cmd === "record" && !/^\d+$/.test(arg || "")) throw new Error("record takes one level number, e.g. record 5");
  const levels = parseLevels(arg, cmd !== "record");
  if (!levels.length) { console.log("Nothing to do: no level recorded yet."); return; }
  const server = serve();
  try {
    if (cmd === "record") await record(levels[0]);
    else if (cmd === "verify") await verify(levels);
    else await render(levels);
  } finally {
    server.kill();
  }
}

module.exports = { walkInstall, walkStart, packInput, unpackInput, toolsBefore };
if (require.main === module) main().catch((e) => { console.error(e.message || e); process.exit(1); });
