// Tiny Chicken: input (keyboard, touch, controller), the HUD, the title and end cards, saving and the game loop.
const $ = (id) => document.getElementById(id);

// ---------- saving: the best result, in localStorage['tiny-chicken'] (every access in try/catch) ----------
let best = null;
try { best = JSON.parse(localStorage.getItem("tiny-chicken") || "null"); } catch (e) {}
function saveBest() {
  const time = Math.round(stats.steps / 60);
  const now = { worms: stats.worms, total: stats.total, gold: stats.gold, time };
  if (!best || now.worms > best.worms || (now.worms === best.worms && (now.gold && !best.gold || time < best.time))) best = now;
  else best = { ...best, gold: best.gold || now.gold, time: Math.min(best.time, time) };
  try { localStorage.setItem("tiny-chicken", JSON.stringify(best)); } catch (e) {}
}

// ---------- keyboard ----------
const KEYMAP = {
  ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right",
  ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down",
  Space: "jump", KeyZ: "jump", KeyX: "jump", KeyK: "jump"
};
const keysDown = new Set();
function press(k) { if (!held[k]) edges[k] = true; held[k] = true; }
function release(k) { held[k] = false; }

addEventListener("keydown", (e) => {
  unlockAudio();
  const k = KEYMAP[e.code];
  if (k) {
    e.preventDefault();
    keysDown.add(e.code);
    if (mode === "play" && !e.repeat) press(k);
    else if (mode === "play") held[k] = true;
    return;
  }
  if (e.repeat) return;
  if (e.code === "Escape" || e.code === "KeyP") { if (mode === "play") pause(); else if (mode === "pause") resume(); }
  if (e.code === "KeyM") toggleMusic();
  if (e.code === "Enter" && mode === "title") play();
});
addEventListener("keyup", (e) => {
  const k = KEYMAP[e.code];
  if (!k) return;
  keysDown.delete(e.code);
  held[k] = [...keysDown].some((c) => KEYMAP[c] === k) || touchHeld(k);
});
addEventListener("blur", () => { keysDown.clear(); for (const k in held) held[k] = false; });

// ---------- touch buttons: each finger keeps its own button ----------
const fingers = new Map();
function touchHeld(k) { return [...fingers.values()].includes(k); }
function bindTouch() {
  for (const btn of document.querySelectorAll("#touch [data-k]")) {
    const k = btn.dataset.k;
    btn.addEventListener("pointerdown", (e) => {
      e.preventDefault(); unlockAudio();
      btn.setPointerCapture?.(e.pointerId);
      fingers.set(e.pointerId, k);
      btn.classList.add("on");
      if (mode === "play") press(k);
    });
    const up = (e) => {
      if (!fingers.has(e.pointerId)) return;
      fingers.delete(e.pointerId);
      btn.classList.remove("on");
      held[k] = touchHeld(k) || [...keysDown].some((c) => KEYMAP[c] === k);
    };
    btn.addEventListener("pointerup", up);
    btn.addEventListener("pointercancel", up);
  }
}
function showTouch() {
  const touch = matchMedia("(pointer: coarse)").matches || "ontouchstart" in window;
  $("touch").hidden = !(touch && mode === "play");
}

// ---------- controller ----------
const padPrev = {};
function pollPad() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  const p = [...pads].find(Boolean);
  if (!p) return;
  const bt = (i) => !!(p.buttons[i] && p.buttons[i].pressed);
  const ax = p.axes[0] || 0, ay = p.axes[1] || 0;
  const now = { left: bt(14) || ax < -0.5, right: bt(15) || ax > 0.5, up: bt(12) || ay < -0.6, down: bt(13) || ay > 0.6, jump: bt(0) || bt(1), start: bt(9) };
  for (const k of ["left", "right", "up", "down", "jump"]) {
    if (now[k] && !padPrev[k]) { if (mode === "play") press(k); }
    else if (!now[k] && padPrev[k]) held[k] = [...keysDown].some((c) => KEYMAP[c] === k) || touchHeld(k);
  }
  if (now.start && !padPrev.start) { if (mode === "play") pause(); else if (mode === "pause") resume(); else if (mode === "title") play(); }
  if (now.jump && !padPrev.jump && mode === "title") play();
  if (now.jump && !padPrev.jump && (mode === "pause" || (mode === "win" && !$("card").hidden))) document.querySelector("#cardBtns button")?.click();
  Object.assign(padPrev, now);
}

// ---------- the HUD ----------
function onHud() {
  if (!stats) return;
  $("feathers").innerHTML = [0, 1, 2].map((i) => `<span class="${i < P.feathers ? "" : "lost"}">🪶</span>`).join("");
  $("worms").textContent = `${stats.worms}/${stats.total}${stats.gold ? " ✨" : ""}`;
  $("chicks").textContent = `${stats.chicks}/${chicks.length}`;
}
let lastFeathers = -1;
function hudTick() { if (P && P.feathers !== lastFeathers) { lastFeathers = P.feathers; onHud(); } }

function setScreen() {
  $("title").hidden = mode !== "title";
  $("hud").hidden = mode === "title";
  showTouch();
}

// ---------- screens ----------
function buildTitle() {
  $("story").textContent = T(
    "Tiny the chicken has lost her three chicks somewhere on the farm! Bounce on the pig, hop over the ducks, dodge the grumpy goose, gobble up the worms and bring everyone home to the coop.",
    "Kip Tiny is haar drie kuikentjes kwijt op de boerderij! Stuiter op het varken, hop over de eendjes, ontwijk de chagrijnige gans, schrok de wormpjes op en breng iedereen thuis in het kippenhok."
  );
  $("playBtn").textContent = T("▶ Play", "▶ Spelen");
  $("keys").textContent = T(
    "← → walk · Space or ↑ jump · jump again to flap · hold jump to flutter · ↓ peck",
    "← → lopen · spatie of ↑ springen · nog eens om te flapperen · ingedrukt houden om te fladderen · ↓ pikken"
  );
  $("levelName").textContent = TT(LEVEL.name);
  if (best) $("best").textContent = T(`Best: 🪱 ${best.worms}/${best.total}${best.gold ? " · golden worm ✨" : ""} · ⏱ ${fmtTime(best.time)}`,
    `Beste: 🪱 ${best.worms}/${best.total}${best.gold ? " · gouden worm ✨" : ""} · ⏱ ${fmtTime(best.time)}`);
  for (const btn of document.querySelectorAll("[data-lang]")) btn.classList.toggle("on", btn.dataset.lang === LANG);
  $("musicBtn").title = T("Music (M)", "Muziek (M)");
  $("soundBtn").title = T("Sound effects", "Geluidseffecten");
  $("pauseBtn").title = T("Pause (P)", "Pauze (P)");
  audioButtons();
}
function fmtTime(s) { return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; }

function play() {
  unlockAudio();
  startGame();
  setScreen();
  $("card").hidden = true;
  lastFeathers = -1;
  onHud();
  snapCam();
}

function pause() {
  if (mode !== "play") return;
  mode = "pause";
  for (const k in held) held[k] = false;
  card(T("Pause", "Pauze"), `<p>${T("Tiny is having a little rest.", "Tiny neemt even pauze.")}</p>`, [
    [T("▶ Go on", "▶ Verder"), resume],
    [T("↺ Start again", "↺ Opnieuw"), play],
    [T("⌂ Title", "⌂ Begin"), toTitle]
  ]);
}
function resume() {
  if (mode !== "pause") return;
  $("card").hidden = true;
  mode = "play";
  for (const k in held) held[k] = [...keysDown].some((c) => KEYMAP[c] === k) || touchHeld(k);
}
function toTitle() {
  $("card").hidden = true;
  loadLevel();
  mode = "title";
  buildTitle();
  setScreen();
}

function finishLevel() {
  saveBest();
  const time = fmtTime(Math.round(stats.steps / 60));
  const eggs = stats.eggs ? `<li>🥚 ${T(`Eggs laid while waiting: ${stats.eggs}`, `Eitjes gelegd tijdens het wachten: ${stats.eggs}`)}</li>` : "";
  card(T("Hooray! Everyone is home! 🎉", "Hoera! Iedereen is thuis! 🎉"), `
    <div class="party">🐥🐔🐥🐥</div>
    <ul class="stats">
      <li>🪱 ${T("Worms", "Wormpjes")}: <b>${stats.worms}/${stats.total}</b></li>
      <li>✨ ${T("Golden worm", "Gouden worm")}: <b>${stats.gold ? T("found!", "gevonden!") : T("still hidden somewhere…", "nog ergens verstopt…")}</b></li>
      <li>⏱ ${T("Time", "Tijd")}: <b>${time}</b></li>${eggs}
    </ul>
    <p class="small">${T("More levels are coming soon!", "Er komen nog meer levels!")}</p>`, [
    [T("↺ Play again", "↺ Nog een keer"), play],
    [T("⌂ Title", "⌂ Begin"), toTitle]
  ]);
}

function card(title, html, buttons) {
  $("cardTitle").textContent = title;
  $("cardBody").innerHTML = html;
  const row = $("cardBtns");
  row.innerHTML = "";
  for (const [label, fn] of buttons) {
    const btn = document.createElement("button");
    btn.type = "button"; btn.textContent = label;
    btn.addEventListener("click", () => { unlockAudio(); fn(); });
    row.appendChild(btn);
  }
  $("card").hidden = false;
  $("touch").hidden = true;
  row.querySelector("button")?.focus();
}

function audioButtons() {
  $("musicBtn").classList.toggle("off", !AUDIO.music);
  $("soundBtn").textContent = AUDIO.sound ? "🔊" : "🔇";
  $("titleMusic").textContent = AUDIO.music ? T("🎵 Music on", "🎵 Muziek aan") : T("🎵 Music off", "🎵 Muziek uit");
}
function toggleMusic() { setAudio("music", !AUDIO.music); audioButtons(); }

$("playBtn").addEventListener("click", play);
$("musicBtn").addEventListener("click", () => { unlockAudio(); toggleMusic(); });
$("titleMusic").addEventListener("click", () => { unlockAudio(); toggleMusic(); });
$("soundBtn").addEventListener("click", () => { unlockAudio(); setAudio("sound", !AUDIO.sound); audioButtons(); });
$("pauseBtn").addEventListener("click", () => { unlockAudio(); pause(); });
for (const btn of document.querySelectorAll("[data-lang]")) btn.addEventListener("click", () => setLang(btn.dataset.lang));
addEventListener("pointerdown", unlockAudio, { passive: true });
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { if (mode === "play") pause(); if (AC) AC.suspend().catch(() => {}); }
  else if (AC) AC.resume().catch(() => {});
});

// ---------- the loop: a fixed step of 1/60 s ----------
const STEP = 1000 / 60;
let last = performance.now(), acc = 0;
function frame(now) {
  acc += Math.min(100, now - last);
  last = now;
  pollPad();
  while (acc >= STEP) { step(); acc -= STEP; }
  hudTick();
  musicTick();
  render();
  requestAnimationFrame(frame);
}

addEventListener("resize", () => { resize(); showTouch(); });
loadLevel();
resize();
bindTouch();
buildTitle();
setScreen();
requestAnimationFrame(frame);
