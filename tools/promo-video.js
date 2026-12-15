#!/usr/bin/env node
// Makes the promo video from the game itself: Playwright plays short scenes (an autopilot walks and jumps, the tools
// are used where a scene asks), every frame is taken from the canvas at a fixed time step, and ffmpeg turns the frames
// into an MP4 of 2560×1440 (2K) at 60 frames per second, one game step per frame, in English and in Dutch, with the game's own music, sound effects and
// ambience: the game's Web Audio is played into an OfflineAudioContext whose clock follows the video (see audioSetup()),
// rendered at the end and muxed in as AAC. The voices are left out (the browser's speech cannot be recorded).
// Run with: npm run video (needs Playwright, like tools/icons.js, and ffmpeg).
//   LANGS=en        only one language
//   SCENE=factory   only one scene, as a contact sheet (docs/store-assets/video/sheet-<scene>.jpg), to tune a scene
// With "crazygames" (npm run crazygames) it makes the artwork CrazyGames asks for instead, in docs/store-assets/crazygames/:
// two preview videos of 18 s of play without text, cards or fades (landscape 1920×1080 and portrait 1080×1620, the 2:3
// CrazyGames wants), and three covers (1920×1080, 800×1200, 800×800) of a moment in a level with the logo at the bottom,
// away from the label zone CrazyGames puts in the top left corner.
// With "itch" (npm run itch) only the cover for itch.io (630×500), in docs/store-assets/itch/.
// With "short" (npm run short) a vertical short for YouTube Shorts instead: 1080×1920 at 60 fps, under a minute (a
// choice of the promo's scenes, a little shorter each), with sound and without (timmy-short-<lang>[-silent].mp4).
// The game has no fixed seed for its little random things (sparkles, birds), so two runs are alike but not identical.
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn, execFileSync } = require("child_process");
const { chromium } = require("playwright");

const root = path.join(__dirname, "..");
const PROFILE = ["crazygames", "itch", "short"].includes(process.argv[2]) ? process.argv[2] : "video";
const out = path.join(root, "docs", "store-assets", PROFILE === "short" ? "video" : PROFILE);
const PORT = 4196;
// the promo video: 60 frames per second, a 1280×720 page at device scale 2 (the game draws its pixels at a whole scale
// of the 2560×1440 canvas, and the captions and cards come out twice as sharp); the CrazyGames videos stay at 30
const FPS = ["video", "short"].includes(PROFILE) ? 60 : 30;
const PROMO = { w: 1280, h: 720, dpr: 2 };
// the short: an upright 540×960 page at device scale 2, the game at a whole scale of 3 (360×640 game pixels, like the
// CrazyGames portrait preview; the game itself would pick an uneven scale to show 16 columns)
const SHORT = { w: 540, h: 960, dpr: 2, scale: 3 };
const CRAZY_HIDE = ["title", "touch", "fps", "hud"]; // no HUD: CrazyGames puts its own label in the top left corner
const STEPS_PER_FRAME = 60 / FPS; // the game runs at 60 steps per second
const FADE = FPS / 5; // frames of fade in and out of a scene
const icon = `data:image/png;base64,${fs.readFileSync(path.join(root, "icons", "icon-512.png")).toString("base64")}`;

// A scene: the level (0-based), the room and the cell to start in, how long (seconds), what Timmy holds, the caption,
// and an optional script per step (s = the step in the scene) besides the autopilot.
const SCENES = [
  { id: "title", card: "title", secs: 3.2 },
  { id: "forest", lv: 0, room: "bos", x: 45, y: 20, secs: 4.2, dir: 1, keys: ["b"],
    cap: ["Find coloured keys and open matching locks", "Vind gekleurde sleutels en open sloten met dezelfde kleur"] },
  { id: "treetops", lv: 0, room: "tops", x: 24, y: 9, secs: 4.2, dir: 1, tool: "umbrella",
    cap: ["Float across with the umbrella", "Zweef eroverheen met de paraplu"] },
  { id: "castle", lv: 1, room: "kantelen", x: 3, y: 17, secs: 4.2, dir: 1, tool: "hook",
    cap: ["Swing over chasms with the grappling hook", "Slinger over ravijnen met de grijphaak"] },
  { id: "shaft", lv: 2, room: "schacht", x: 22, y: 40, secs: 4.5, dir: 1, act: "rope", lights: true,
    cap: ["Climb ropes deep down in the mine", "Klim in touwen diep in de mijn"] },
  { id: "mine", lv: 2, room: "kristal", x: 3, y: 17, secs: 4.2, dir: 1, tool: "lamp",
    cap: ["Light up hidden gems in the dark", "Laat verborgen edelstenen oplichten in het donker"] },
  { id: "snow", lv: 3, room: "kam", x: 3, y: 19, secs: 4, dir: 1,
    cap: ["Slide over ice on the frosty peaks", "Glijd over het ijs op de bevroren toppen"] },
  { id: "mill", lv: 4, room: "molen", x: 6, y: 10, secs: 4.2, dir: 1, act: "lever",
    cap: ["Pull the lever and set the old mill turning", "Trek aan de hendel en laat de oude molen draaien"] },
  { id: "bay", lv: 5, room: "steiger", x: 3, y: 19, secs: 4.2, dir: 1,
    cap: ["Explore jetties and shipwrecks by the sea", "Ontdek steigers en scheepswrakken aan zee"] },
  { id: "factory", lv: 6, room: "band", x: 3, y: 15, secs: 4.2, dir: 1,
    cap: ["Ride the conveyor belts in the toy factory", "Rijd mee op de lopende banden in de speelgoedfabriek"] },
  { id: "marsh", lv: 10, room: "oever", x: 37, y: 23, secs: 4.5, dir: 1, act: "swim",
    cap: ["Swim through the marsh, past the frogs", "Zwem door het moeras, langs de kikkers"] },
  { id: "candy", lv: 11, room: "laan", x: 49, y: 12, secs: 4.2, dir: 1, tool: "umbrella",
    cap: ["Float over the candy woods of the Sweet Lands", "Zweef over de snoepbossen van de Zoete Landen"] },
  { id: "train", lv: 14, room: "station", x: 3, y: 21, secs: 4.2, dir: 1, ride: 0,
    cap: ["Ride the toy train over candy canyons", "Rijd met de speelgoedtrein over snoepkloven"] },
  { id: "reef", lv: 15, room: "lagune", x: 18, y: 12, secs: 4.5, dir: 1, tool: "dive", swim: true,
    cap: ["Dive to the coral reef in your diving gear", "Duik naar het koraalrif in je duikpak"] },
  { id: "volcano", lv: 20, room: "velden", x: 3, y: 19, secs: 4.2, dir: 1, tool: "umbrella",
    cap: ["Jump lava and ride the geysers on the Volcano Isles", "Spring over lava en vlieg op geisers op de Vulkaaneilanden"] },
  { id: "giant", lv: 23, room: "hart", x: 16, y: 18, secs: 5.2, dir: 1,
    cap: ["Face the lava giant in the heart of the volcano", "Versla de lavareus in het hart van de vulkaan"] },
  { id: "film", film: "ending", from: 420, secs: 4,
    cap: ["A story from the dark lighthouse to the sleeping volcano", "Een verhaal van de donkere vuurtoren tot de slapende vulkaan"] },
  { id: "map", map: 25, walk: "left", secs: 4,
    cap: ["Twenty-four levels in six lands, in any order", "Vierentwintig levels in zes landen, in elke volgorde"] },
  { id: "end", card: "end", secs: 4 }
];

// the short: under a minute, so the train, the mine shaft, the snow, the factory, the marsh and the end film stay out
const SHORT_SCENES = [["title", 2.6], ["forest", 4], ["treetops", 4], ["castle", 4], ["mine", 4], ["mill", 4.2],
  ["bay", 4], ["candy", 4], ["reef", 4.5], ["volcano", 4], ["giant", 5.2], ["map", 4], ["end", 3.6]]
  .map(([id, secs]) => ({ ...SCENES.find((s) => s.id === id), secs }));

// CrazyGames shows its preview video when a player hovers over the cover: play from the first frame, no text, no fades
const CRAZY_SCENES = [
  { id: "treetops", lv: 0, room: "tops", x: 24, y: 9, secs: 3.6, dir: 1, tool: "umbrella" },
  { id: "castle", lv: 1, room: "kantelen", x: 3, y: 17, secs: 3.6, dir: 1, tool: "hook" },
  { id: "train", lv: 14, room: "station", x: 3, y: 21, secs: 3.6, dir: 1, ride: 0 },
  { id: "reef", lv: 15, room: "lagune", x: 18, y: 12, secs: 3.6, dir: 1, tool: "dive", swim: true },
  { id: "volcano", lv: 20, room: "velden", x: 3, y: 19, secs: 3.6, dir: 1, tool: "umbrella" }
];
const CRAZY_VIDEOS = [
  { name: "preview-landscape", w: 1920, h: 1080, scale: 3 },
  { name: "preview-portrait", w: 1080, h: 1620, scale: 3 }
];
// a cover: a scene played for `steps` steps, then the picture at `scale`, with the logo at the bottom
const CRAZY_COVERS = [
  { name: "cover-landscape", w: 1920, h: 1080, scale: 4, scene: CRAZY_SCENES[0], steps: 70 },
  { name: "cover-portrait", w: 800, h: 1200, scale: 3, scene: CRAZY_SCENES[0], steps: 70 },
  { name: "cover-square", w: 800, h: 800, scale: 3, scene: CRAZY_SCENES[0], steps: 70 }
];

const ITCH_COVERS = [
  { name: "cover", w: 630, h: 500, scale: 2, scene: CRAZY_SCENES[0], steps: 70 }
];

const TEXT = {
  tagline: ["Find the keys. Open the locks. Explore!", "Vind de sleutels. Open de sloten. Ga op ontdekking!"],
  free: ["Free · no ads · English and Dutch", "Gratis · geen reclame · Nederlands en Engels"],
  where: ["Play in your browser, on Android, on a Chromebook and on Linux", "Speel in je browser, op Android, op een Chromebook en op Linux"],
  url: ["w3nl.github.io/timmy", "w3nl.github.io/timmy"]
};

function serve() {
  const p = spawn(process.execPath, [path.join(root, "tools", "serve.js"), String(PORT)], { cwd: root, stdio: "ignore" });
  return p;
}

// in the page: the overlay for captions and cards, and the autopilot
function pageSetup() {
  window.requestAnimationFrame = () => 0; // the script steps and draws the game itself, frame by frame
  window.addEventListener("DOMContentLoaded", () => {
    const st = document.createElement("style");
    st.textContent = `
      #promo{position:fixed;inset:0;pointer-events:none;z-index:99;font-family:system-ui,Arial,sans-serif}
      #promoCap{position:absolute;left:50%;bottom:44px;transform:translateX(-50%);padding:14px 30px;border-radius:18px;
        background:rgba(20,15,37,.82);color:#fff8df;font-size:34px;font-weight:800;white-space:nowrap;
        box-shadow:0 6px 0 rgba(0,0,0,.25);border:3px solid #ffd84a}
      #promoCard{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;
        gap:18px;background:radial-gradient(ellipse at center,rgba(20,15,37,.55),rgba(20,15,37,.92));color:#fff8df;text-align:center}
      #promoCard img{width:190px;height:190px;border-radius:36px;box-shadow:0 10px 0 rgba(0,0,0,.3)}
      #promoCard h1{margin:0;font-size:96px;line-height:1;font-weight:900;letter-spacing:2px;text-shadow:0 6px 0 #6b3fa0}
      #promoCard p{margin:0;font-size:34px;font-weight:800;color:#ffe47c}
      #promoCard small{font-size:26px;font-weight:700;color:#d8d0ff}
      #promoCard .url{margin-top:8px;padding:10px 26px;border-radius:14px;background:#ffd84a;color:#2a1d4a;font-size:34px;font-weight:900}
      #promoFade{position:absolute;inset:0;background:#120e1e;opacity:0}
      #promoCard.cover{justify-content:flex-end;padding-bottom:6%;background:linear-gradient(transparent 55%,rgba(20,15,37,.75))}
      #promoCard.cover .logo{display:flex;align-items:center;gap:3vmin}
      #promoCard.cover img{width:15vmin;height:15vmin;border-radius:3vmin}
      #promo.tall #promoCap{white-space:normal;width:84%;box-sizing:border-box;text-align:center;bottom:25%;
        padding:12px 20px;font-size:27px;line-height:1.2}
      #promo.tall #promoCard{padding:0 30px}
      #promo.tall #promoCard img{width:150px;height:150px;border-radius:30px}
      #promo.tall #promoCard h1{font-size:84px}
      #promo.tall #promoCard p{font-size:28px}
      #promo.tall #promoCard small{font-size:22px}
      #promo.tall #promoCard .url{font-size:28px}
      #promoCard.cover h1{font-size:14vmin;letter-spacing:.3vmin;text-shadow:0 1vmin 0 #6b3fa0,0 0 3vmin rgba(0,0,0,.5)}`;
    document.head.appendChild(st);
    const d = document.createElement("div");
    d.id = "promo";
    d.innerHTML = '<div id="promoCard" hidden></div><div id="promoCap" hidden></div><div id="promoFade"></div>';
    document.body.appendChild(d);
  });
  // the sound, on the video's clock: AC becomes an OfflineAudioContext whose currentTime is the video time, timers run
  // on that clock too (pumped every frame), and nodes are never cut off early, since the whole graph is rendered at the end
  window.audioSetup = (secs) => {
    const OC = new OfflineAudioContext(2, Math.ceil((secs + 1) * 44100), 44100);
    let simT = 0;
    AC = new Proxy(OC, {
      get(o, k) {
        if (k === "currentTime") return simT;
        if (k === "state") return "running";
        if (k === "resume") return () => Promise.resolve();
        const v = o[k];
        return typeof v === "function" ? v.bind(o) : v;
      }
    });
    const master = OC.createGain();
    master.gain.value = 0;
    master.connect(OC.destination);
    for (const k of ["effects", "music", "ambience"]) { BUS[k] = OC.createGain(); BUS[k].gain.value = chanGain(k); BUS[k].connect(master); }
    // start() and stop() without a time mean "now" on the video's clock; disconnect() would remove a node from the
    // whole rendering, so it does nothing (stopped sounds have faded to silence by then anyway)
    for (const proto of [AudioScheduledSourceNode.prototype, AudioBufferSourceNode.prototype]) {
      for (const k of ["start", "stop"]) if (Object.prototype.hasOwnProperty.call(proto, k)) {
        const f = proto[k];
        proto[k] = function (when, ...rest) { return f.call(this, when === undefined ? simT : when, ...rest); };
      }
    }
    AudioNode.prototype.disconnect = function () {};
    // timers on the video's clock
    const timers = new Map();
    let ids = 1;
    window.setTimeout = (fn, ms = 0) => { const id = ids++; timers.set(id, { at: simT + ms / 1000, fn }); return id; };
    window.setInterval = (fn, ms = 0) => { const id = ids++; timers.set(id, { at: simT + ms / 1000, fn, every: Math.max(ms, 10) / 1000 }); return id; };
    window.clearTimeout = window.clearInterval = (id) => { timers.delete(id); };
    window.audioClock = (t) => {
      simT = t;
      for (;;) {
        let id = null, first = null;
        for (const [k, v] of timers) if (v.at <= simT && (!first || v.at < first.at)) { id = k; first = v; }
        if (!first) break;
        if (first.every) first.at += first.every; else timers.delete(id);
        first.fn();
      }
    };
    // a soft fade in and out of every scene, like the picture
    window.audioScene = (t0, t1) => {
      const g = master.gain, f = Math.min(0.2, (t1 - t0) / 4);
      g.setValueAtTime(0, t0); g.linearRampToValueAtTime(1, t0 + f);
      g.setValueAtTime(1, t1 - f); g.linearRampToValueAtTime(0, t1);
    };
    window.audioRender = async () => {
      const buf = await OC.startRendering();
      const n = buf.length, ch = [buf.getChannelData(0), buf.getChannelData(1)];
      const wav = new DataView(new ArrayBuffer(44 + n * 4));
      const str = (o, s) => { for (let i = 0; i < s.length; i++) wav.setUint8(o + i, s.charCodeAt(i)); };
      str(0, "RIFF"); wav.setUint32(4, 36 + n * 4, true); str(8, "WAVEfmt "); wav.setUint32(16, 16, true);
      wav.setUint16(20, 1, true); wav.setUint16(22, 2, true); wav.setUint32(24, 44100, true); wav.setUint32(28, 44100 * 4, true);
      wav.setUint16(32, 4, true); wav.setUint16(34, 16, true); str(36, "data"); wav.setUint32(40, n * 4, true);
      // the game plays softly (it shares the speakers with everything else); a video may be louder: lift the peak to -1 dB
      let peak = 0;
      for (let c = 0; c < 2; c++) for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(ch[c][i]));
      const gain = peak > 0 ? Math.min(16, 0.89 / peak) : 1;
      for (let i = 0; i < n; i++) for (let c = 0; c < 2; c++) wav.setInt16(44 + i * 4 + c * 2, Math.max(-1, Math.min(1, ch[c][i] * gain)) * 32767, true);
      const bytes = new Uint8Array(wav.buffer);
      let bin = "";
      for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
      return { wav: btoa(bin), peak, gain };
    };
    // the same, for a long sound track (the walkthroughs, tools/walkthrough.js): the samples stay in the page and are
    // fetched in pieces (audioPiece()), as one string of a few hundred megabytes is too much to hand over at once
    window.audioPcm = async () => {
      const buf = await OC.startRendering();
      const n = buf.length, ch = [buf.getChannelData(0), buf.getChannelData(1)];
      let peak = 0;
      for (let c = 0; c < 2; c++) for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(ch[c][i]));
      const gain = peak > 0 ? Math.min(16, 0.89 / peak) : 1;
      const pcm = new Int16Array(n * 2);
      for (let i = 0; i < n; i++) for (let c = 0; c < 2; c++) pcm[i * 2 + c] = Math.max(-1, Math.min(1, ch[c][i] * gain)) * 32767;
      window.audioPcmData = new Uint8Array(pcm.buffer);
      return { bytes: window.audioPcmData.length, peak, gain };
    };
    window.audioPiece = (from, len) => {
      const bytes = window.audioPcmData.subarray(from, from + len);
      let bin = "";
      for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
      return btoa(bin);
    };
  };
  // a fixed pixel scale for the artwork, whatever size the page is
  window.setScale = (s) => {
    scale = s;
    buf.width = Math.ceil(cv.width / s);
    buf.height = Math.ceil(cv.height / s);
    if (G && R) snapCam();
  };
  // the demo's own autopilot (autoPilot() in main.js): it looks ahead for walls, edges, creatures, rafts and the giant
  let pilot = null;
  window.autopilotReset = () => { pilot = null; };
  window.autopilot = (dir) => {
    if (!pilot) pilot = { dir, jumpT: 0, hangT: 0 };
    autoPilot(pilot);
  };
  // a scene's own moves (sc.act), for what the autopilot does not do by itself; else the autopilot
  let act = {};
  window.sceneAct = (sc, s) => {
    if (s === 0) act = {};
    const right = (sc.dir || 1) > 0 ? "right" : "left";
    if (sc.act === "rope" && !act.done) { // climb the rope to its top, then jump off onto the ledge beside it
      for (const k in held) held[k] = false;
      if (s < 12) return;
      if (act.top) { held[right] = true; held.jump = true; if (act.top++ === 1) edges.jump = true; if (P.onGround && act.top > 8) act.done = true; return; }
      held.up = true;
      if (P.climb && act.y !== undefined && Math.abs(P.y - act.y) < 0.1 && s > 30) act.top = 1;
      act.y = P.y;
      return;
    }
    if (sc.act === "lever" && !act.done) { // walk to the lever and pull it, then watch the cogs mesh
      if (act.pulled) { for (const k in held) held[k] = false; if (++act.pulled > 150) act.done = true; return; }
      const sw = switchHere();
      if (sw && sw.kind === "k" && P.onGround) { for (const k in held) held[k] = false; edges.up = true; act.pulled = 1; return; }
      return window.autopilot(sc.dir || 1);
    }
    if (sc.act === "swim" && P.swim) { // paddle along and climb out at the bank
      for (const k in held) held[k] = false;
      held[right] = true;
      if (canClimbOut()) { edges.jump = true; held.jump = true; }
      return;
    }
    window.autopilot(sc.dir || 1);
  };
}

// a page with the game, a game well on its way, the title hidden, sound set up for `total` seconds of video
async function openGame(browser, lang, W, H, total, errors, hide = ["title", "touch", "fps"], dpr = 1) {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: dpr });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.addInitScript(pageSetup);
  for (let i = 0; ; i++) { // wait for the server
    try { await page.goto(`http://127.0.0.1:${PORT}/?lang=${lang}`); break; } catch (e) { if (i > 50) throw e; await new Promise((r) => setTimeout(r, 100)); }
  }
  await page.evaluate((lang) => {
    localStorage.clear();
    localStorage.setItem("timmy-lang", lang);
    // a game well on its way: the first 23 levels done, so the world map shows flags all the way to the volcano
    const best = {};
    for (let i = 0; i < 23; i++) best[i] = { gems: 60 + (i * 37) % 90, total: 200, secrets: i % 4, secretsTotal: 3 };
    localStorage.setItem("timmy", JSON.stringify({ unlocked: 24, best, tools: ["umbrella", "hook", "lamp", "dive"], tool: "hands", at: 0 }));
    localStorage.setItem("timmy-intro", "1");
  }, lang);
  await page.reload();
  await page.waitForFunction(() => typeof mode !== "undefined" && mode === "title");
  await page.evaluate((hide) => {
    // the game shows them again when it changes screens, so a style keeps them away
    const st = document.createElement("style");
    st.textContent = hide.map((id) => `#${id}`).join(",") + "{visibility:hidden!important}";
    document.head.appendChild(st);
    render(1);
  }, hide);
  // music, effects and ambience on (the voices stay off: speech cannot be recorded)
  await page.evaluate((total) => {
    for (const k of ["effects", "music", "ambience"]) SOUND[k].on = true;
    SOUND.voices.on = false;
    window.audioSetup(total);
    soundFollow();
  }, total);
  return page;
}

// in the page: start a scene (a level, the world map, a film or a card over the title screen)
function startScene([sc, card, cap, t0, t1]) {
  window.audioScene(t0, t1);
  for (const k in held) held[k] = false;
  for (const k in edges) edges[k] = false;
  const c = document.getElementById("promoCard"), p = document.getElementById("promoCap");
  c.hidden = !card; c.innerHTML = card || "";
  p.hidden = !cap; p.textContent = cap || "";
  for (const id of ["introSkip", "introText"]) { const e = document.getElementById(id); if (e) e.style.visibility = sc.film ? "hidden" : ""; }
  if (sc.film) { // a moment from the intro or the end scene, with the video's own caption
    openFilm(sc.film, () => {});
    INTRO.t = sc.from;
  } else if (sc.card) { // the cards play over the title screen's slow tour of the first room
    setScreen("title");
    document.getElementById("title").hidden = true;
  } else if (sc.map !== undefined) {
    openMap(sc.map);
  } else {
    play(sc.lv);
    enterRoom(sc.room, sc.x, sc.y);
    if (sc.tool) owned.add(sc.tool);
    tool = sc.tool && TOOL_ORDER.includes(sc.tool) ? sc.tool : "hands"; // empty hands unless the scene shows a tool (the diving gear is worn)
    P.inv = 0;
    window.autopilotReset(); // a fresh autopilot per scene
    for (const k of sc.keys || []) G.keys.add(k); // keys found before the scene, for the locks it shows
    if (sc.lights) for (const l of R.lamps) l.on = true; // the room's lamps already switched on
    if (sc.keys) onHud();
    if (sc.act === "swim") owned.delete("dive"); // swimming at the surface, not diving (the scenes after it that dive add it again)
    for (let i = 0; i < 20; i++) step(); // settle on the ground
    if (sc.ride !== undefined) { // stand on a raft or train and let it carry Timmy
      const m = R.movers[sc.ride];
      P.x = P.px = m.x + 6; P.y = P.py = m.y - P.h - 1; P.vx = P.vy = 0;
      for (let i = 0; i < 10; i++) step();
    }
    snapCam();
  }
}

// in the page: one game step of a scene (s = the step in the scene)
function sceneStep([sc, s]) {
  if (sc.swim) { // dive down, then swim along the reef, up and down a little
    for (const k in held) held[k] = false;
    held.right = s > 20; held.down = s < 70 || s % 180 < 50; held.up = s > 70 && s % 180 >= 120 && s % 180 < 140;
  } else if (sc.ride !== undefined) {
    for (const k in held) held[k] = false; // just ride along
  } else if (sc.lv !== undefined) window.sceneAct(sc, s);
  if (sc.map !== undefined) held[sc.walk || "right"] = s > 16; // walk along the path, from stop to stop
  step();
  if (sc.lv !== undefined) P.hearts = 3; // never a game-over in the video
}

// plays the scenes into a silent video in `tmp` (the frames go straight to ffmpeg as PNG, so no frame is stored and
// none is compressed twice) and the sound track into sound.wav there (not for a contact sheet)
async function record(page, scenes, L, { fades = true, captions = true, sound = true, crf = 16 } = {}, tmp) {
  const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "png", "-framerate", String(FPS), "-i", "-",
    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", String(crf), "-preset", "slow", "-tune", "animation",
    "-g", String(FPS / 2), "-bf", "2", "-movflags", "+faststart", path.join(tmp, "video.mp4")], { stdio: ["pipe", "inherit", "inherit"] });
  const done = new Promise((ok, fail) => { ff.on("error", fail); ff.on("close", (c) => c === 0 ? ok() : fail(new Error(`ffmpeg stopped with ${c}`))); });
  const put = (png) => ff.stdin.write(png) ? null : new Promise((ok) => ff.stdin.once("drain", ok));
  let n = 0;
  for (const sc of scenes) {
    const frames = Math.round(sc.secs * FPS);
    const card = !captions ? "" : sc.card === "title" ? titleCard(L) : sc.card === "end" ? endCard(L) : "";
    await page.evaluate(`(${startScene})(${JSON.stringify([sc, card, captions && sc.cap ? sc.cap[L] : "", n / FPS, (n + frames) / FPS])})`);
    for (let f = 0; f < frames; f++) {
      await page.evaluate(([sc, f, frames, t, fades, stepFn, steps, fade]) => {
        window.audioClock(t); // the sound of this frame's steps starts at its own time in the video
        const one = new Function("return " + stepFn)();
        for (let i = 0; i < steps; i++) one([sc, f * steps + i]);
        render(1);
        // fade in and out over a fifth of a second
        const k = Math.min(f, frames - 1 - f);
        document.getElementById("promoFade").style.opacity = fades ? String(Math.max(0, 1 - k / fade)) : "0";
      }, [sc, f, frames, n / FPS, fades, sceneStep.toString(), STEPS_PER_FRAME, FADE]);
      await put(await page.screenshot({ type: "png" }));
      n++;
    }
  }
  ff.stdin.end();
  await done;
  console.log(`Frames: ${n} (${(n / FPS).toFixed(1)} s at ${FPS} fps)`);
  if (!sound) return null;
  const audio = await page.evaluate(() => window.audioRender());
  if (!(audio.peak > 0.01)) throw new Error("the sound track is silent");
  fs.writeFileSync(path.join(tmp, "sound.wav"), Buffer.from(audio.wav, "base64"));
  console.log(`Sound: peak ${audio.peak.toFixed(3)}, raised ${(20 * Math.log10(audio.gain)).toFixed(1)} dB`);
  return audio;
}

// the video and the sound in `tmp` become an MP4; made next to it first, so a failed run never spoils the video there
function encode(tmp, file) {
  const part = path.join(tmp, "out.mp4");
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", path.join(tmp, "video.mp4"),
    "-i", path.join(tmp, "sound.wav"), "-map", "0:v", "-map", "1:a",
    "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", part]);
  fs.copyFileSync(part, file);
  console.log("Video:", path.relative(root, file), `(${(fs.statSync(file).size / 1e6).toFixed(1)} MB)`);
}

// the silent video in `tmp` as it is, with no sound track (the picture is not encoded again)
function silent(tmp, file) {
  const part = path.join(tmp, "silent.mp4");
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", path.join(tmp, "video.mp4"), "-map", "0:v", "-c:v", "copy",
    "-an", "-movflags", "+faststart", part]);
  fs.copyFileSync(part, file);
  console.log("Video:", path.relative(root, file), `(${(fs.statSync(file).size / 1e6).toFixed(1)} MB, no sound)`);
}

const secsOf = (scenes) => scenes.reduce((t, s) => t + Math.round(s.secs * FPS), 0) / FPS;

async function promo(browser, short = false) {
  const langs = (process.env.LANGS || "en,nl").split(",");
  const only = process.env.SCENE;
  const name = short ? "timmy-short" : "timmy-promo", size = short ? SHORT : PROMO;
  for (const lang of only ? [langs[0]] : langs) {
    const L = lang === "nl" ? 1 : 0;
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "timmy-video-"));
    try { // the frames are removed afterwards, also when something fails
      const scenes = (short ? SHORT_SCENES : SCENES).filter((s) => !only || s.id === only);
      if (short && !only && secsOf(scenes) >= 60) throw new Error(`the short is ${secsOf(scenes)} s, a minute or more`);
      const errors = [];
      const page = await openGame(browser, lang, size.w, size.h, secsOf(scenes), errors, undefined, size.dpr);
      if (short) {
        await page.evaluate((s) => { window.setScale(s); document.getElementById("promo").classList.add("tall"); }, size.scale);
      }
      await record(page, scenes, L, { sound: !only }, tmp);
      await page.close();
      if (errors.length) throw new Error("errors in the page:\n" + errors.join("\n"));
      if (only) {
        const sheet = path.join(out, `sheet-${short ? "short-" : ""}${only}.jpg`);
        execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", path.join(tmp, "video.mp4"),
          "-vf", `select='not(mod(n\\,${FPS / 2}))',scale=${short ? "180:320" : "426:240"},tile=${short ? "6x2" : "3x4"}`, "-frames:v", "1", sheet]);
        console.log("Contact sheet:", path.relative(root, sheet));
      } else {
        encode(tmp, path.join(out, `${name}-${lang}.mp4`));
        // the same picture without sound, for places that play it muted or put their own music under it
        silent(tmp, path.join(out, `${name}-${lang}-silent.mp4`));
      }
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  }
}

async function artwork(browser, covers, videos) {
  const only = process.env.ONLY; // "covers" or "videos"
  if (only !== "videos") for (const c of covers) {
    const errors = [];
    const page = await openGame(browser, "en", c.w, c.h, 30, errors, CRAZY_HIDE);
    await page.evaluate((s) => window.setScale(s), c.scale);
    await page.evaluate(`(${startScene})(${JSON.stringify([c.scene, "", "", 0, 30])})`);
    await page.evaluate(([sc, steps, stepFn, icon]) => {
      const one = new Function("return " + stepFn)();
      for (let s = 0; s < steps; s++) one([sc, s]);
      render(1);
      const d = document.getElementById("promoCard");
      d.hidden = false;
      d.className = "cover";
      d.innerHTML = `<div class="logo"><img src="${icon}" alt=""><h1>Timmy</h1></div>`;
    }, [c.scene, c.steps, sceneStep.toString(), icon]);
    // taken next to it first, so a run with errors in the page never replaces the cover that is there
    // (in a private folder of its own, like the video frames, never at a name another user could guess)
    const file = path.join(out, `${c.name}.jpg`), tmp = fs.mkdtempSync(path.join(os.tmpdir(), "timmy-cover-"));
    try {
      const part = path.join(tmp, "cover.jpg");
      await page.screenshot({ path: part, type: "jpeg", quality: 92 });
      await page.close();
      if (errors.length) throw new Error("errors in the page:\n" + errors.join("\n"));
      fs.copyFileSync(part, file);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
    console.log("Cover:", path.relative(root, file));
  }
  if (only !== "covers") for (const v of videos) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "timmy-video-"));
    try {
      const errors = [];
      const page = await openGame(browser, "en", v.w, v.h, secsOf(CRAZY_SCENES), errors, CRAZY_HIDE);
      await page.evaluate((s) => window.setScale(s), v.scale);
      await record(page, CRAZY_SCENES, 0, { fades: false, captions: false, crf: 20 }, tmp);
      await page.close();
      if (errors.length) throw new Error("errors in the page:\n" + errors.join("\n"));
      const file = path.join(out, `${v.name}.mp4`);
      encode(tmp, file);
      if (fs.statSync(file).size > 50e6) throw new Error(`${v.name}.mp4 is over the 50 MB CrazyGames takes`);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  }
}

async function main() {
  fs.mkdirSync(out, { recursive: true });
  const server = serve();
  let browser = null;
  try {
    browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
    if (PROFILE === "crazygames") await artwork(browser, CRAZY_COVERS, CRAZY_VIDEOS);
    else if (PROFILE === "itch") await artwork(browser, ITCH_COVERS, []);
    else await promo(browser, PROFILE === "short");
  } finally {
    // the server always stops, also when the browser did not start or does not close cleanly
    try { if (browser) await browser.close(); } finally { server.kill(); }
  }
}

function titleCard(L) {
  return `<img src="${icon}" alt=""><h1>Timmy</h1><p>${TEXT.tagline[L]}</p>`;
}
function endCard(L) {
  return `<img src="${icon}" alt=""><h1>Timmy</h1><p>${TEXT.free[L]}</p><small>${TEXT.where[L]}</small><div class="url">${TEXT.url[L]}</div>`;
}

// tools/walkthrough.js uses the same page set-up (the video clock, the sound) and the same encoding
module.exports = { pageSetup, encode, silent };
if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
