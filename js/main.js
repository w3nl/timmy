// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Timmy: input (keyboard, touch, controller), screens, saving and the game loop.

const $ = (id) => document.getElementById(id);
const journalPages = typeof JOURNAL_PAGES === "undefined" ? null : JOURNAL_PAGES;

// A cached older page can meet newer scripts during an update.
function journalDom() {
  if (!$("journal")) {
    const screen = document.createElement("div");
    screen.id = "journal"; screen.className = "screen"; screen.hidden = true;
    screen.innerHTML = '<div class="panel settings"><h2 id="journalTitle"></h2><p class="note" id="journalInfo"></p><div id="journalPages"></div><div class="row"><button type="button" id="journalBack"></button></div></div>';
    document.body.appendChild(screen);
  }
  if (!$("journalBtn")) {
    const button = document.createElement("button");
    button.type = "button"; button.id = "journalBtn"; button.className = "small"; button.hidden = true;
    const row = $("titleInstall")?.parentElement;
    if (row) row.prepend(button);
    else document.querySelector("#title .panel")?.appendChild(button);
  }
}
journalDom();

// the score screen (#score, mode "score"): the total of everything found, and per land and level. Built here, so an
// older cached page has it too.
function scoreDom() {
  if (!$("score")) {
    const screen = document.createElement("div");
    screen.id = "score"; screen.className = "screen"; screen.hidden = true;
    screen.innerHTML = '<div class="panel settings"><h2 id="scoreTitle"></h2><p class="note" id="scoreTotal"></p><div id="scoreLands"></div><div class="row"><button type="button" id="scoreBack"></button></div></div>';
    document.body.appendChild(screen);
  }
  if (!$("scoreBtn")) {
    const button = document.createElement("button");
    button.type = "button"; button.id = "scoreBtn"; button.className = "small";
    const install = $("titleInstall"); // beside Play as an app, as in index.html
    const row = $("journalBtn")?.parentElement;
    if (install) install.before(button);
    else if (row) row.appendChild(button);
    else document.querySelector("#title .panel")?.appendChild(button);
  }
}
scoreDom();

// A secret on the title screen, like the makers' notes hidden in old platform games: type "pieter", or tap the title
// five times, and a card about the maker appears (#maker, mode "maker"). Built here, so an older cached page has it too.
let makerFrom = "", makerTaps = [];
function openMaker() {
  if (!$("maker")) {
    const screen = document.createElement("div");
    screen.id = "maker"; screen.className = "screen"; screen.hidden = true;
    screen.innerHTML = '<div class="panel settings"><h2 id="makerTitle"></h2><div id="makerBody"></div><div class="row"><button type="button" id="makerBack"></button></div></div>';
    document.body.appendChild(screen);
  }
  $("makerTitle").textContent = T("🔦 You found a secret!", "🔦 Je hebt een geheim gevonden!");
  const body = $("makerBody");
  body.replaceChildren();
  for (const text of [
    T("Timmy is made by Pieter Wigboldus.", "Timmy is gemaakt door Pieter Wigboldus."),
    T("Drawn in code, pixel by pixel, with plain HTML and JavaScript, and quite a lot of coffee.", "Getekend in code, pixel voor pixel, met gewone HTML en JavaScript, en best veel koffie."),
    T("Pieter left a few notes of his own in secret places across the lands. Look behind the walls that are not quite walls…", "Pieter liet in geheime plekken door de landen heen een paar briefjes van zichzelf achter. Kijk eens achter de muren die net geen muren zijn…")
  ]) { const p = document.createElement("p"); p.textContent = text; body.appendChild(p); }
  $("makerBack").textContent = T("Back", "Terug");
  $("makerBack").onclick = closeMaker;
  SFX.secret();
  setScreen("maker");
  $("makerBack").focus({ preventScroll: true });
}
function closeMaker() { buildTitle(); setScreen("title"); $("playBtn").focus({ preventScroll: true }); }
function makerKey(e) { // the last six letters typed on the title screen
  if (mode !== "title" || !/^[a-z]$/i.test(e.key || "")) return;
  makerFrom = (makerFrom + e.key.toLowerCase()).slice(-6);
  if (makerFrom === "pieter") { makerFrom = ""; openMaker(); }
}
function makerTap() { // five taps or clicks on the title within three seconds
  const now = performance.now();
  makerTaps = makerTaps.filter((t) => now - t < 3000).concat(now);
  if (makerTaps.length >= 5) { makerTaps = []; openMaker(); }
}

// ---------- saving (every access in try/catch: the game also works without storage) ----------
let demo = null; // the demo that plays itself on the title screen (see "the demo" below); it never saves
let save = { unlocked: 1, best: {}, tools: [], tool: "hands", journal: [] };
try { Object.assign(save, JSON.parse(localStorage.getItem("timmy") || "{}")); } catch (e) {}
if (!Array.isArray(save.journal)) save.journal = [];
save.journal = [...new Set(save.journal.filter((id) => typeof id === "string" && /^[a-z0-9-]{1,32}$/.test(id) && (!journalPages || Object.hasOwn(journalPages, id))))];
function persist() { if (demo) return; try { localStorage.setItem("timmy", JSON.stringify(save)); } catch (e) {} }
const MAX_SAVE_INPUT_LENGTH = 16_384;

function cleanProgress(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  const unlocked = data.unlocked === undefined ? 1 : data.unlocked;
  if (!Number.isInteger(unlocked) || unlocked < 1 || unlocked > LEVELS.length) return null;
  const bestSource = data.best === undefined ? {} : data.best;
  if (!bestSource || typeof bestSource !== "object" || Array.isArray(bestSource)) return null;
  const best = {};
  for (const [key, score] of Object.entries(bestSource)) {
    const li = Number(key);
    if (!Number.isInteger(li) || String(li) !== key || li < 0 || li >= LEVELS.length ||
      !score || typeof score !== "object" || Array.isArray(score) ||
      !Number.isInteger(score.gems) || score.gems < 0) return null;
    const secrets = score.secrets === undefined ? 0 : score.secrets;
    if (!Number.isInteger(secrets) || secrets < 0) return null;
    const totals = levelTotals(li);
    best[li] = {
      gems: Math.min(score.gems, totals.gems), total: totals.gems,
      secrets: Math.min(secrets, totals.secrets), secretsTotal: totals.secrets
    };
  }
  const toolsSource = data.tools === undefined ? [] : data.tools;
  if (!Array.isArray(toolsSource)) return null;
  const tools = [...new Set(toolsSource.filter((t) => (TOOL_ORDER.includes(t) || t === "dive") && t !== "hands"))]; // the diving gear is worn, not held
  const selectedTool = tools.includes(data.tool) && TOOL_ORDER.includes(data.tool) ? data.tool : "hands";
  const journal = data.journal === undefined ? [] : data.journal;
  if (!Array.isArray(journal) || journal.some((id) => typeof id !== "string" || !/^[a-z0-9-]{1,32}$/.test(id) || (journalPages && !Object.hasOwn(journalPages, id)))) return null;
  const clean = { unlocked, best, tools, tool: selectedTool, journal: [...new Set(journal)] };
  if (data.at !== undefined) {
    if (!Number.isInteger(data.at) || data.at < 0 || data.at >= MAP_NODES.length) return null;
    clean.at = data.at;
  }
  return clean;
}

function encodeSave(data) {
  let bytes = "";
  for (const byte of new TextEncoder().encode(JSON.stringify(data))) bytes += String.fromCharCode(byte);
  return `TM1.${btoa(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")}`;
}

function decodeSave(text) {
  if (typeof text !== "string" || text.length > MAX_SAVE_INPUT_LENGTH) return null;
  const match = text.match(/TM1\.([A-Za-z0-9_-]+)/);
  if (!match) return null;
  try {
    const base64 = match[1].replace(/-/g, "+").replace(/_/g, "/");
    const bytes = Uint8Array.from(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "=")), (c) => c.charCodeAt(0));
    const data = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    if (data?.kind !== "progress") return null;
    const progress = cleanProgress(data.progress);
    return progress ? { kind: "progress", progress } : null;
  } catch (e) {
    return null;
  }
}

async function copySaveCode() {
  const code = $("saveCodeOut").value;
  let copied = false;
  try { await navigator.clipboard.writeText(code); copied = true; } catch (e) {}
  if (!copied) {
    const field = $("saveCodeOut");
    field.focus(); field.select();
    try { copied = document.execCommand("copy"); } catch (e) {}
  }
  const fb = $("saveFeedback");
  fb.textContent = copied
    ? T("Save code copied.", "Savecode gekopieerd.")
    : T("Copy did not work. The code is selected so you can copy it yourself.", "Kopiëren lukte niet. De code is geselecteerd zodat je hem zelf kunt kopiëren.");
}

function downloadSaveFile() {
  const name = "timmy-save.txt";
  const text = T("Timmy save code. Paste this code into Timmy to import your progress.\n",
    "Timmy-savecode. Plak deze code in Timmy om je voortgang te importeren.\n") + $("saveCodeOut").value + "\n";
  try {
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url; link.download = name; document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    $("saveFeedback").textContent = T(`Download started: ${name}.`, `Download gestart: ${name}.`);
  } catch (e) {
    $("saveFeedback").textContent = T("The save file could not be downloaded.", "Het savebestand kon niet worden gedownload.");
  }
}

async function readSaveFile(e) {
  const input = e.target, file = input.files?.[0];
  input.value = "";
  if (!file) return;
  if (file.size > MAX_SAVE_INPUT_LENGTH) {
    $("saveFeedback").textContent = T("This save file is too large.", "Dit savebestand is te groot.");
    return;
  }
  try {
    $("saveCodeIn").value = await file.text();
    $("saveFeedback").textContent = T("File opened. Press Import save to use it.", "Bestand geopend. Druk op Save importeren om het te gebruiken.");
  } catch (err) {
    $("saveFeedback").textContent = T("This file could not be read.", "Dit bestand kon niet worden gelezen.");
  }
}

function importSaveCode() {
  const code = $("saveCodeIn").value;
  if (code.length > MAX_SAVE_INPUT_LENGTH) {
    $("saveFeedback").textContent = T("This save code is too large.", "Deze savecode is te groot.");
    return;
  }
  const data = decodeSave(code);
  if (!data) {
    $("saveFeedback").textContent = T("That is not a valid Timmy save code.", "Dat is geen geldige Timmy-savecode.");
    return;
  }
  try {
    localStorage.setItem("timmy", JSON.stringify(data.progress));
  } catch (e) {
    $("saveFeedback").textContent = T("The save could not be stored on this device.", "De save kon niet op dit apparaat worden opgeslagen.");
    return;
  }
  $("saveFeedback").textContent = T("Save imported. Restarting Timmy…", "Save geïmporteerd. Timmy wordt opnieuw gestart…");
  setTimeout(() => location.reload(), 250);
}

let saveReturn = "title";
function openSave(from) {
  saveReturn = from;
  buildSaveScreen();
  setScreen("save");
  document.querySelector("#save .panel").scrollTop = 0;
  $("saveCopy").focus({ preventScroll: true });
}

function closeSave() {
  if (saveReturn === "pause") { setScreen("pause"); showPause(); }
  else { buildTitle(); setScreen("title"); $("saveBtn").focus(); }
}

function buildSaveScreen() {
  $("saveTitle").textContent = T("Save games", "Savegames");
  $("saveExportTitle").textContent = T("Take your progress with you", "Neem je voortgang mee");
  $("saveExportHelp").textContent = ANDROID_APP
    ? T("Copy this code to move your progress to another device.", "Kopieer deze code om je voortgang naar een ander apparaat over te zetten.")
    : T("Copy this code or download a file. It includes your progress, tools and journal pages.", "Kopieer deze code of download een bestand. Je voortgang, gereedschap en dagboekpagina’s gaan mee.");
  $("saveCodeOut").value = encodeSave({ kind: "progress", progress: cleanProgress(save) });
  $("saveCodeOut").setAttribute("aria-label", T("Save code", "Savecode"));
  $("saveCopy").textContent = T("Copy code", "Code kopiëren");
  $("saveDownload").textContent = T("Download file", "Bestand downloaden");
  $("saveDownload").hidden = ANDROID_APP;
  $("saveImportTitle").textContent = T("Bring progress to this device", "Zet voortgang op dit apparaat");
  $("saveImportHelp").textContent = T("Paste a code or open a file. Importing replaces this device's progress; settings stay.",
    "Plak een code of open een bestand. Importeren vervangt de voortgang op dit apparaat; instellingen blijven staan.");
  $("saveCodeIn").value = "";
  $("saveCodeIn").setAttribute("aria-label", T("Paste a save code", "Plak een savecode"));
  $("saveCodeIn").placeholder = T("Paste a save code here", "Plak hier een savecode");
  $("saveOpen").textContent = T("Open file", "Bestand openen");
  $("saveOpen").hidden = ANDROID_APP;
  $("saveImport").textContent = T("Import save", "Save importeren");
  $("saveFeedback").textContent = "";
  $("saveBack").textContent = T("Back", "Terug");
  $("saveCopy").onclick = copySaveCode;
  $("saveDownload").onclick = downloadSaveFile;
  $("saveOpen").onclick = () => $("saveFile").click();
  $("saveFile").onchange = readSaveFile;
  $("saveImport").onclick = importSaveCode;
}

let journalFrom = "title";
function openJournal(from) {
  journalFrom = from;
  const found = Object.entries(journalPages || {}).filter(([id]) => save.journal.includes(id));
  $("journalTitle").textContent = T("The keeper's journal", "Het dagboek van de vuurtorenwachter");
  $("journalInfo").textContent = found.length
    ? T(`${found.length} of ${Object.keys(journalPages).length} pages found.`, `${found.length} van de ${Object.keys(journalPages).length} pagina’s gevonden.`)
    : T("Look for pages in secret places.", "Zoek pagina’s in geheime plekken.");
  const list = $("journalPages");
  list.replaceChildren();
  for (const [, text] of found) {
    const section = document.createElement("section"), p = document.createElement("p");
    p.textContent = text; section.appendChild(p); list.appendChild(section);
  }
  $("journalBack").textContent = T("Back", "Terug");
  $("journalBack").onclick = closeJournal;
  setScreen("journal");
  $("journalPages").scrollTop = 0;
  $("journalBack").focus({ preventScroll: true });
}
function closeJournal() {
  if (journalFrom === "pause") { setScreen("pause"); showPause(); }
  else { buildTitle(); setScreen("title"); $("journalBtn")?.focus(); }
}
function journalScroll(d) { $("journalPages").scrollBy({ top: d * 90, behavior: "smooth" }); }

let scoreFrom = "title";
function openScore(from) {
  scoreFrom = from;
  $("scoreTitle").textContent = T("📊 Score", "📊 Score");
  $("scoreTotal").textContent = typeof scoreLine === "function" ? scoreLine() : "";
  const list = $("scoreLands");
  list.replaceChildren();
  const lands = typeof MAP_REGIONS !== "undefined" ? MAP_REGIONS : [{ name: "", first: 0, last: LEVELS.length - 1 }];
  for (const land of lands) {
    const section = document.createElement("section"), h = document.createElement("h3");
    let flags = 0, gems = 0, gemsAll = 0, secrets = 0, secretsAll = 0;
    const rows = [];
    for (let li = land.first; li <= land.last && li < LEVELS.length; li++) {
      const b = save.best[li], tot = levelTotals(li);
      const g = b ? Math.min(b.gems || 0, tot.gems) : 0, sc = b ? Math.min(b.secrets || 0, tot.secrets) : 0;
      if (b) flags++;
      gems += g; gemsAll += tot.gems; secrets += sc; secretsAll += tot.secrets;
      const row = document.createElement("div"), name = document.createElement("span"), nums = document.createElement("span");
      row.className = "srow score"; if (!b) row.classList.add("todo");
      name.textContent = `${b ? "🚩" : "▫️"} ${li + 1} · ${LEVELS[li].name}`;
      nums.textContent = `💎 ${g}/${tot.gems}` + (tot.secrets ? ` · ✨ ${sc}/${tot.secrets}` : "");
      row.append(name, nums); rows.push(row);
    }
    h.textContent = `${land.name} · 🚩 ${flags}/${rows.length} · 💎 ${gems}/${gemsAll}` + (secretsAll ? ` · ✨ ${secrets}/${secretsAll}` : "");
    section.append(h, ...rows); list.appendChild(section);
  }
  $("scoreBack").textContent = T("Back", "Terug");
  $("scoreBack").onclick = closeScore;
  setScreen("score");
  list.scrollTop = 0;
  $("scoreBack").focus({ preventScroll: true });
}
function closeScore() {
  if (scoreFrom === "pause") { setScreen("pause"); showPause(); }
  else { buildTitle(); setScreen("title"); $("scoreBtn")?.focus(); }
}
function scoreScroll(d) { $("scoreLands").scrollBy({ top: d * 90, behavior: "smooth" }); }

// tools Timmy has found stay his (also in levels he plays again)
if (!Array.isArray(save.tools)) save.tools = [];
owned = new Set(save.tools.filter((t) => TOOLS[t] && t !== "hands"));
tool = owned.has(save.tool) && TOOL_ORDER.includes(save.tool) ? save.tool : "hands";

onToolFound = (t) => {
  save.tools = [...owned]; save.tool = tool; persist(); onHud();
};
onJournalFound = (id) => {
  if (!save.journal.includes(id)) { save.journal.push(id); persist(); }
};
function setTool(t) {
  if (t !== "hands" && !owned.has(t)) return;
  if (t !== tool) SFX.tool();
  tool = t; save.tool = t; persist(); onHud();
  if (P) P.glide = false;
}
// the next tool you have (controller RB), or a number key
function nextTool(d = 1) {
  const list = TOOL_ORDER.filter((t) => t === "hands" || owned.has(t));
  setTool(list[(list.indexOf(tool) + d + list.length) % list.length]);
}

// ---------- keyboard ----------
const KEYMAP = {
  ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right",
  ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down",
  Space: "jump", KeyZ: "jump", KeyK: "jump",
  ShiftLeft: "run", ShiftRight: "run", KeyX: "run",
  KeyC: "act", KeyE: "act", KeyF: "act"
};
// which keys are down right now, so held input comes back after a menu (syncHeld())
const keysDown = new Set();
// The world map with branches (MAP_BRANCHES) takes a direction name; an older cached map.js only knows ±1 along one road.
function mapWalk(direction) {
  if (!["left", "right", "up", "down"].includes(direction)) return;
  if (typeof MAP_BRANCHES !== "undefined") mapGo(direction);
  else if (direction === "left" || direction === "right") mapGo(direction === "right" ? 1 : -1);
}

addEventListener("keydown", (e) => {
  titleQuiet = 0;
  if (demo) { e.preventDefault(); demoKey = e.code; endDemo(); return; } // any key ends the demo
  if (e.code === demoKey) { e.preventDefault(); return; } // and is swallowed until it is let go (a held Enter must not press Play)
  unlockAudio();
  keysDown.add(e.code);
  if (mode === "death") { e.preventDefault(); return; }
  if (mode === "play" || mode === "fade") {
    const k = KEYMAP[e.code];
    if (k) {
      e.preventDefault();
      if (!e.repeat) press(k);
      return;
    }
    // a key held down repeats: only a real new press opens a menu, or a held key would open and close it again
    if (e.code === "Escape" || e.code === "KeyP") { e.preventDefault(); if (!e.repeat) pause(); }
    else if (e.code === "Tab" || e.code === "KeyQ") { e.preventDefault(); if (!e.repeat) openWheel(); }
    else if (/^Digit[1-9]$/.test(e.code)) { const list = TOOL_ORDER.filter((t) => t === "hands" || owned.has(t)); const t = list[+e.code.slice(5) - 1]; if (t) setTool(t); }
    return;
  }
  if (mode === "wheel") return wheelKey(e);
  if (mode === "intro") { // the intro: Escape, Enter, Space or jump skips it
    if (["Escape", "Enter", "NumpadEnter"].includes(e.code) || KEYMAP[e.code] === "jump") { e.preventDefault(); if (!e.repeat) skipIntro(); }
    return;
  }
  if (mode === "map") { // the world map: walk with the game's keys, Enter plays, Escape goes to the menu
    const k = KEYMAP[e.code];
    if (k === "jump" && e.code === "Space" && document.activeElement?.tagName === "BUTTON") return; // Space presses a focused button, like Enter
    if (k) { e.preventDefault(); if (!e.repeat) { press(k); mapWalk(k); } return; } // a short tap walks too
    if (e.code === "Enter" || e.code === "NumpadEnter") { if (document.activeElement?.tagName !== "BUTTON") { e.preventDefault(); if (!e.repeat) mapEnter(); } return; }
    if (e.code === "Escape") { e.preventDefault(); if (!e.repeat) toTitle(); }
    return;
  }
  makerKey(e);
  menuKey(e);
});
// LT and RT are a second jump and a second tool button on a controller: a game action is held while either is down
const PAD_ALSO = { jump: "hop", act: "tool" };
const padHeld = (k) => !!padPrev[k] || (k in PAD_ALSO && !!padPrev[PAD_ALSO[k]]);
// a game action still held by a key on the keyboard, or by OK or red on a TV remote (remoteHeld, below)
const keyHeld = (k) => [...keysDown].some((c) => KEYMAP[c] === k) || [...remoteHeld.values()].includes(k);
addEventListener("keyup", (e) => {
  keysDown.delete(e.code);
  if (e.code === demoKey) { demoKey = null; e.preventDefault(); }
  const k = KEYMAP[e.code];
  if (k) held[k] = keyHeld(k) || padHeld(k); // another key, the remote or the controller may still hold it
});
addEventListener("blur", () => { keysDown.clear(); Object.keys(held).forEach((k) => (held[k] = false)); });

// ---------- the TV remote (TV: the Samsung TV app, or the Android app on Google TV) ----------
// A controller plays best; the remote is enough to play: the arrows walk, look and climb, OK jumps, Back pauses and goes
// back (on the title screen it leaves the app), Play/Pause pauses. Where the remote has them, red uses the tool, green
// opens the tool wheel and the channel keys take the next tool. Some remotes send keys without a code: where the game
// reads codes (playing, the map, the intro, the wheel) they get one.
// TV and TIZEN come from settings.js: a page that still has the one from before them plays as on a computer.
const ON_TV = typeof TV !== "undefined" && TV, ON_TIZEN = typeof TIZEN !== "undefined" && TIZEN;
const REMOTE_CODES = { 13: "Enter", 37: "ArrowLeft", 38: "ArrowUp", 39: "ArrowRight", 40: "ArrowDown", 49: "Digit1", 50: "Digit2", 51: "Digit3" };
const REMOTE_BACK = [10009, 461]; // Samsung's Back, and the Back some other TV browsers send
const REMOTE_PAUSE = { 10252: 1, 415: 1, 19: 1, MediaPlayPause: 1, MediaPlay: 1, MediaPause: 1 };
const REMOTE_GAME = { 403: "act", ColorF0Red: "act", 404: "wheel", ColorF1Green: "wheel", 427: "next", 428: "next", ChannelUp: "next", ChannelDown: "next" };
const remoteHeld = new Map(); // remote keys down that hold a game action (OK: jump or the hook, red: the tool), for keyHeld()
const remoteAccepted = new Set(); // remote keys whose press the game took, until they are let go
const remoteCoded = new Map(); // code-less keys given a code when pressed: their release gets the same code, in any mode
const padSwallowed = new Set(); // remote keys whose press came while a controller button was down: their release goes too
const remoteId = (e) => e.keyCode || e.key;
function tvExit() {
  try { if (ON_TIZEN) window.tizen.application.getCurrentApplication().exit(); } catch (e) {}
}
// a code-less key gets a code only where the game reads codes; elsewhere the browser and menuKey() read e.key, so a
// focused button still clicks on OK and a focused slider still moves on ◀ ▶
function remoteNeedsCode(keyCode) {
  if (mode === "play" || mode === "fade" || mode === "wheel") return keyCode !== 13; // OK is handled below; the wheel's buttons click
  const el = document.activeElement?.tagName;
  if (mode === "map") return !(keyCode === 13 && el === "BUTTON");
  if (mode === "intro") return keyCode === 13;
  return false;
}
function remoteKey(e) {
  if (!e.isTrusted) return;
  const down = e.type === "keydown", id = remoteId(e);
  const stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
  // some TVs also send a remote key for a controller button (B as Back, A as OK): the controller alone counts then, so
  // it plays exactly as it does on a computer, phone or tablet. Only such a key's own release is swallowed with it: the
  // release of a key pressed before the controller button goes on, or it would stay held.
  if (down) {
    const pads = navigator.getGamepads ? [...navigator.getGamepads()] : [];
    if (padSwallowed.has(id)) { stop(); return; }
    if (pads.some((p) => p && [...p.buttons].some((b) => b && b.pressed))) {
      if (!remoteAccepted.has(id)) padSwallowed.add(id); // the repeat of a key taken before is no duplicate: its release must still count
      stop(); return;
    }
    remoteAccepted.add(id);
  } else {
    remoteAccepted.delete(id);
    if (padSwallowed.delete(id)) { stop(); return; }
  }
  // a remote key that holds a game action, let go (also after a menu): the action stays held only by what still holds it
  if (!down && remoteHeld.has(id)) {
    const k = remoteHeld.get(id);
    remoteHeld.delete(id); stop();
    held[k] = keyHeld(k) || padHeld(k);
    return;
  }
  // a code-less key re-sent with a code, so the game reads it like a keyboard key; its release keeps that code even when
  // the mode has changed in between (let go on the pause card), so keysDown never keeps a key that is up
  const coded = down ? (!e.code && REMOTE_CODES[e.keyCode] && remoteNeedsCode(e.keyCode) ? REMOTE_CODES[e.keyCode] : null) : remoteCoded.get(id);
  if (coded) {
    stop();
    if (down) remoteCoded.set(id, coded); else remoteCoded.delete(id);
    e.target.dispatchEvent(new KeyboardEvent(e.type, { key: coded.replace(/^Digit/, ""), code: coded, repeat: e.repeat, bubbles: true, cancelable: true }));
    return;
  }
  if (REMOTE_BACK.includes(e.keyCode) || e.key === "XF86Back" || e.key === "GoBack") {
    stop();
    if (down && !e.repeat) { if (demo) endDemo(); else if (!window.appBack()) tvExit(); }
    return;
  }
  if (REMOTE_PAUSE[e.keyCode] || REMOTE_PAUSE[e.key]) {
    stop();
    if (down && !e.repeat) { if (demo) endDemo(); else if (mode === "play") pause(); else if (mode === "pause") resume(); }
    return;
  }
  const game = REMOTE_GAME[e.keyCode] || REMOTE_GAME[e.key];
  const playing = mode === "play" || mode === "fade";
  const ok = e.key === "Enter" || e.keyCode === 13;
  if (down && playing && (game || ok) && !demo) {
    stop(); unlockAudio(); titleQuiet = 0;
    if (e.repeat) return;
    // OK in the air with the hook in hand and a ring in reach fires the hook (most remotes have no other button for it)
    const k = ok ? (tool === "hook" && !P.onGround && !P.hook && !P.swim && hookTarget() ? "act" : "jump") : game;
    if (k === "jump" || k === "act") { remoteHeld.set(id, k); press(k); }
    else (k === "wheel" ? openWheel : nextTool)();
  }
}
if (ON_TV) {
  addEventListener("keydown", remoteKey, true);
  addEventListener("keyup", remoteKey, true);
  addEventListener("blur", () => { remoteHeld.clear(); remoteAccepted.clear(); remoteCoded.clear(); padSwallowed.clear(); });
  // Samsung only sends the media and colour keys to an app that asks for them
  try { window.tizen.tvinputdevice.registerKeyBatch(["MediaPlayPause", "MediaPlay", "MediaPause", "ColorF0Red", "ColorF1Green", "ChannelUp", "ChannelDown", "1", "2", "3"]); } catch (e) {}
}
// A link in the Samsung TV app would replace the game: it opens in the TV's browser instead.
if (ON_TIZEN) addEventListener("click", (e) => {
  const a = e.target.closest?.("a[href^='http']");
  if (!a) return;
  e.preventDefault();
  try { window.tizen.application.launchAppControl(new window.tizen.ApplicationControl("http://tizen.org/appcontrol/operation/view", a.href), null, null, null); } catch (err) {}
}, true);

// Back in the game after a menu (the wheel, pause, settings): what is still held down on the keyboard, the controller
// or the touch buttons counts as held again, so floating or walking goes on. One-shot presses (edges) are not repeated.
function syncHeld() {
  for (const k of Object.keys(held)) held[k] = keyHeld(k) || padHeld(k);
  document.querySelectorAll("#touch button.on").forEach((b) => { if (b.dataset.k in held && b.dataset.k !== "act") held[b.dataset.k] = true; });
}

function press(k) {
  held[k] = true;
  if (k in edges) edges[k] = true;
}

// ---------- touch buttons ----------
function bindTouch() {
  const show = () => { $("touch").hidden = !(mode === "play" || mode === "fade" || mode === "map"); };
  addEventListener("touchstart", () => { document.body.classList.add("touched"); touchOn = true; show(); }, { passive: true });
  document.querySelectorAll("#touch button").forEach((b) => {
    const k = b.dataset.k;
    let longPress = null;
    const down = (e) => {
      e.preventDefault(); unlockAudio(); b.setPointerCapture?.(e.pointerId); b.classList.add("on"); press(k);
      // hold the tool button to open the tool wheel
      if (k === "act") longPress = setTimeout(() => { held.act = false; b.classList.remove("on"); openWheel(); }, 450);
    };
    const up = (e) => {
      clearTimeout(longPress);
      if (k in ROLL) { const f = fingers.get(e.pointerId); if (f) { fingers.delete(e.pointerId); drop(f); } return; }
      b.classList.remove("on"); held[k] = false;
    };
    // ◀ and ▶: roll the thumb from one to the other without lifting it and Timmy turns (the button keeps the pointer).
    // Each finger (pointerId) holds its own direction and DIR_FINGERS counts them, so lifting one never lets go of another's.
    const fingers = new Map();
    const move = (e) => {
      const f = fingers.get(e.pointerId);
      if (!f) return;
      const near = Math.abs(e.clientX - mid(touchBtn("left"))) < Math.abs(e.clientX - mid(touchBtn("right"))) ? "left" : "right";
      if (near === f) return;
      drop(f); fingers.set(e.pointerId, near); grab(near);
    };
    b.addEventListener("pointerdown", (e) => {
      if (!(k in ROLL)) return down(e);
      e.preventDefault(); unlockAudio(); b.setPointerCapture?.(e.pointerId);
      if (fingers.has(e.pointerId)) drop(fingers.get(e.pointerId));
      fingers.set(e.pointerId, k); grab(k);
    });
    b.addEventListener("pointermove", move);
    b.addEventListener("pointerup", up);
    b.addEventListener("pointercancel", up);
    b.addEventListener("lostpointercapture", up);
  });
}
let touchOn = false;
const ROLL = { left: "right", right: "left" };
const DIR_FINGERS = { left: 0, right: 0 };
function grab(d) { DIR_FINGERS[d]++; touchBtn(d).classList.add("on"); press(d); }
function drop(d) {
  DIR_FINGERS[d] = Math.max(0, DIR_FINGERS[d] - 1);
  if (!DIR_FINGERS[d]) { held[d] = false; touchBtn(d).classList.remove("on"); }
}
const touchBtn = (k) => document.querySelector(`#touch [data-k="${k}"]`);
const mid = (el) => { const r = el.getBoundingClientRect(); return r.left + r.width / 2; };

// ---------- controller (standard layout) ----------
const padPrev = {};
// The Android app passes a controller on itself as window.__nativePad (standard layout, with a press counter per button,
// so a tap shorter than a frame still counts, also a new press of a button that was already held at the last look),
// because the WebView does not pass on the Gamepad API on every device.
let nativePresses = [];
function nativePad() {
  const n = window.__nativePad;
  if (!n) return null;
  const pr = n.presses || [];
  const fresh = n.buttons.map((v, i) => (pr[i] || 0) !== (nativePresses[i] || 0));
  const pad = { buttons: n.buttons.map((v, i) => ({ pressed: !!v || fresh[i] })), axes: n.axes || [], fresh };
  nativePresses = pr.slice();
  return pad;
}
// A controller the browser has no layout for (mapping "", as a TV's browser may give a PS4 or Stadia controller) often
// reports its D-pad as one "hat" axis, usually the tenth: −1 is up, then clockwise in steps of 2/7, above 1 when released.
function padHat(p) {
  const v = p.mapping === "standard" ? undefined : p.axes[9];
  if (typeof v !== "number" || v < -1.01 || v > 1.01) return {};
  const s = (Math.round((v + 1) * 3.5) + 8) % 8; // 0 up, 2 right, 4 down, 6 left
  return { up: s === 7 || s <= 1, right: s >= 1 && s <= 3, down: s >= 3 && s <= 5, left: s >= 5 && s <= 7 };
}
function pollPad() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  const p = nativePad() || [...pads].find(Boolean);
  if (!p) return;
  const b = (i) => !!(p.buttons[i] && p.buttons[i].pressed);
  // the triggers are analogue: count them as pressed past halfway (a light touch is not a press)
  const trig = (i) => { const t = p.buttons[i]; return !!t && (typeof t.value === "number" ? t.value > 0.5 : t.pressed); };
  const ax = p.axes[0] || 0, ay = p.axes[1] || 0, hat = padHat(p);
  const now = {
    left: b(14) || ax < -0.5 || hat.left, right: b(15) || ax > 0.5 || hat.right, up: b(12) || ay < -0.6 || hat.up, down: b(13) || ay > 0.6 || hat.down,
    jump: b(0), run: b(2) || b(1), act: b(3), wheel: b(4), next: b(5), pause: b(9), back: b(1),
    hop: trig(6), tool: trig(7) // LT: jump (as A), RT: the tool (as Y)
  };
  const f = (i) => !!(p.fresh && p.fresh[i]); // pressed again since the last look (the Android app only)
  const tap = { left: f(14), right: f(15), up: f(12), down: f(13), jump: f(0), run: f(2) || f(1), act: f(3), wheel: f(4), next: f(5), pause: f(9), back: f(1), hop: f(6), tool: f(7) };
  const went = (k) => now[k] && (!padPrev[k] || tap[k]);
  // any button at all (also Select or a stick click, which the game does not use) ends the demo and restarts its wait
  const anyBtn = [...p.buttons].some((x) => x && x.pressed), anyNew = anyBtn && !padAnyPrev;
  padAnyPrev = anyBtn;
  if (anyNew || Object.keys(now).some(went)) {
    if (lastDevice !== "pad" && ON_TV && mode === "title") setTimeout(tvTip); // the Android app's controller shows itself only now
    lastDevice = "pad"; titleQuiet = 0;
    if (demo) { Object.assign(padPrev, now); endDemo(); return; }
  }
  if (mode === "death") { Object.assign(padPrev, now); return; }
  const gameButtons = (keys) => {
    for (const k of keys) {
      const a = PAD_ALSO[k], on = now[k] || (a && now[a]), was = padPrev[k] || (a && padPrev[a]);
      if (went(k) || (a && went(a))) press(k);
      else if (!on && was) held[k] = keyHeld(k); // a key or the remote may still hold it
    }
  };
  if (mode === "play" || mode === "fade") {
    gameButtons(["left", "right", "up", "down", "jump", "run", "act"]);
    if (went("pause")) pause();
    if (went("wheel")) openWheel();
    if (went("next")) nextTool();
  } else if (mode === "map") {
    gameButtons(["left", "right", "up", "down", "jump", "act"]);
    for (const direction of ["left", "right", "up", "down"]) if (went(direction)) { mapWalk(direction); break; }
    if (went("back") || went("pause")) toTitle();
  } else if (mode === "intro") {
    if (went("jump") || went("hop") || went("back") || went("pause")) skipIntro();
  } else if (mode === "wheel") {
    if (went("left") || went("up")) wheelMove(-1);
    if (went("right") || went("down")) wheelMove(1);
    if (went("jump") || went("hop") || went("wheel") || went("act") || went("tool")) closeWheel(true);
    if (went("back") || went("pause")) closeWheel(false);
  } else {
    const el = document.activeElement, slider = el && el.type === "range";
    if ((mode === "help" || mode === "journal" || mode === "score") && (went("up") || went("down"))) {
      (mode === "help" ? helpScroll : mode === "score" ? scoreScroll : journalScroll)(went("up") ? -1 : 1); Object.assign(padPrev, now); return;
    }
    if (slider && (went("left") || went("right"))) nudgeSlider(el, went("right") ? 1 : -1);
    else {
      if (went("up") || went("left")) moveFocus(-1);
      if (went("down") || went("right")) moveFocus(1);
    }
    if (went("jump") || went("hop")) el?.click?.(); // A or LT presses the button in focus
    if (went("back") || went("pause")) menuBack();
  }
  Object.assign(padPrev, now);
}

// ---------- menus: arrows move between buttons, Enter presses, Escape goes back ----------
function menuButtons() {
  const ins = $("install"); // missing in a page from before the install screen
  const scr = ins && !ins.hidden ? ins : !$("settings").hidden ? $("settings") : !$("save").hidden ? $("save") : !$("help").hidden ? $("help") : !$("journal").hidden ? $("journal") : !$("score").hidden ? $("score") : $("maker") && !$("maker").hidden ? $("maker") : $("together") && !$("together").hidden ? $("together") : !$("card").hidden ? $("card") : $("title");
  return [...scr.querySelectorAll("button:not(:disabled), input[type=range]:not(:disabled), textarea:not(:disabled), input[type=text]:not(:disabled), a[href]")]
    .filter((el) => !el.closest("[hidden]") && el.getClientRects().length > 0);
}
function nudgeSlider(r, d) {
  r.value = Math.max(0, Math.min(100, Number(r.value) + d * 5));
  r.oninput?.(); r.onchange?.();
}
function moveFocus(d) {
  const list = menuButtons();
  if (!list.length) return;
  const i = list.indexOf(document.activeElement);
  list[(i + d + list.length) % list.length].focus();
}
function menuKey(e) {
  if (document.activeElement?.tagName === "TEXTAREA" || document.activeElement?.type === "text") { // the save code: ◀ ▶ move in the text, ▲ ▼ leave it (a code is one line)
    if (e.key === "Escape") { e.preventDefault(); if (document.activeElement.type === "text") menuBack(); else document.activeElement.blur(); }
    else if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); moveFocus(e.key === "ArrowUp" ? -1 : 1); }
    return;
  }
  if ((mode === "help" || mode === "journal" || mode === "score") && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
    e.preventDefault(); (mode === "help" ? helpScroll : mode === "score" ? scoreScroll : journalScroll)(e.key === "ArrowUp" ? -1 : 1); return;
  }
  // a focused slider: ← → change it (the browser does that), ↑ ↓ leave it
  if (document.activeElement?.type === "range" && (e.key === "ArrowLeft" || e.key === "ArrowRight")) return;
  if (["ArrowUp", "ArrowLeft"].includes(e.key)) { e.preventDefault(); moveFocus(-1); }
  else if (["ArrowDown", "ArrowRight"].includes(e.key)) { e.preventDefault(); moveFocus(1); }
  else if (e.key === "Escape") { e.preventDefault(); if (!e.repeat) menuBack(); } // holding Escape does not flip pause on and off
}
// The Back button of the Android app: one step back (the map goes to the title screen, like Escape). On the title
// screen it returns false, and the app closes.
window.appBack = () => {
  if (mode === "title") return false;
  if (mode === "play") pause();
  else if (mode === "map") toTitle(); // like Escape or B on the map
  else if (mode === "intro") skipIntro();
  else if (mode === "wheel") closeWheel(false);
  else if (mode !== "fade") menuBack();
  return true;
};
function menuBack() {
  if (mode === "install") closeInstall();
  else if (mode === "settings") closeSettings();
  else if (mode === "save") closeSave();
  else if (mode === "help") closeHelp();
  else if (mode === "journal") closeJournal();
  else if (mode === "score") closeScore();
  else if (mode === "maker") closeMaker();
  else if (mode === "together") closeTogether();
  else if (mode === "pause") resume();
  else if (mode === "card") openMap(G ? mapNodeOf(G.li) : null);
}

// how many gems and secret places a level has (from its maps, so it is right also for older saves)
const TOTALS = {};
function levelTotals(i) {
  if (TOTALS[i]) return TOTALS[i];
  let gems = 0, secrets = 0;
  for (const room of Object.values(LEVELS[i].rooms)) {
    const g = room.map.map((r) => r.split("")), seen = new Set();
    g.forEach((row, y) => row.forEach((c, x) => {
      if (c === "o" || c === "%") gems++;
      if ((c !== "?" && c !== "_") || seen.has(`${x},${y}`)) return;
      secrets++;
      const todo = [[x, y]];
      while (todo.length) { const [a, b] = todo.pop(); if (seen.has(`${a},${b}`) || !g[b] || !(g[b][a] === "?" || g[b][a] === "_" || ("oH%".includes(g[b][a]) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([p, q]) => (g[b + q] || [])[a + p] === "_")))) continue; seen.add(`${a},${b}`); todo.push([a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]); }
    }));
  }
  return (TOTALS[i] = { gems, secrets });
}

// ---------- the top bar ----------
const KEY_SVG = '<svg viewBox="0 0 24 12" aria-hidden="true"><circle cx="6" cy="6" r="4.5"/><path d="M10 4.5h12v3h-2v3h-2.5v-3h-2v2h-2.5v-2H10z"/></svg>';
// A heart that is lost flashes red and shakes before it empties; a key flies to its slot, which flashes in its colour.
// Neither with fewer effects (calmFx): then the heart empties and the slot fills at once.
const hudFx = { p: null, hearts: 3, lost: null, flying: new Set(), flash: new Set() };
const calmHud = () => typeof calmFx !== "undefined" && calmFx;
const setHtml = (el, h) => { if (el && el.innerHTML !== h) el.innerHTML = h; }; // unchanged: its animation runs on
onHud = () => {
  if (!G) return;
  const n = Math.max(0, P.hearts);
  if (hudFx.p === P && n < hudFx.hearts && !calmHud()) {
    const lost = hudFx.lost = { from: n, to: hudFx.hearts };
    setTimeout(() => { if (hudFx.lost === lost) { hudFx.lost = null; onHud(); } }, 450);
  } else if (n > hudFx.hearts || hudFx.p !== P) hudFx.lost = null; // a heart back, or a new game; the same count lets it run on
  hudFx.p = P; hudFx.hearts = n;
  const lost = hudFx.lost;
  setHtml($("hudHearts"), [0, 1, 2].map((i) => i < n ? "❤️" : lost && i < lost.to ? '<span class="lost">❤️</span>' : "🤍").join(""));
  $("hudGems").textContent = `💎 ${G.gems}/${G.total}`;
  setHtml($("hudKeys"), "rgby".split("").map((k) => `<span class="slot${G.keys.has(k) && !hudFx.flying.has(k) ? " has" : ""}${hudFx.flash.has(k) ? " flash" : ""}" data-key="${k}" style="--k:${KEY_COLOUR[k]}">${KEY_SVG}</span>`).join(""));
  $("hudRoom").textContent = `${G.lv.name} · ${R.name}`;
  const tb = $("hudTool");
  const inHand = [...owned].some((t) => TOOL_ORDER.includes(t)); // gear you wear (diving gear) is not in the wheel
  tb.hidden = !inHand;
  tb.textContent = TOOLS[tool].icon;
  tb.title = TOOLS[tool].name + " · " + T("Tab / Q: tool wheel", "Tab / Q: gereedschapswiel");
  const tt = document.querySelector('#touch [data-k="act"]');
  if (tt) { tt.hidden = !inHand; tt.textContent = TOOLS[tool].icon; }
};
// the key found flies from where it lay (room pixels) to its slot in the top bar
onKeyFound = (k, rx, ry) => {
  const slot = document.querySelector(`#hudKeys [data-key="${k}"]`);
  if (!slot || typeof viewAt === "undefined" || !document.body.animate || calmHud()) return; // fewer effects: the slot just fills
  const dpr = cv.width / (cv.clientWidth || innerWidth), sx = (rx - viewAt.x) * scale / dpr, sy = (ry - viewAt.y) * scale / dpr;
  const to = slot.getBoundingClientRect(), fly = document.createElement("span");
  fly.className = "flyKey"; fly.style.setProperty("--k", KEY_COLOUR[k]); fly.innerHTML = KEY_SVG;
  document.body.append(fly);
  hudFx.flying.add(k); onHud();
  const land = () => {
    if (!fly.isConnected) return;
    fly.remove(); hudFx.flying.delete(k);
    if (!calmHud()) { hudFx.flash.add(k); setTimeout(() => { hudFx.flash.delete(k); onHud(); }, 400); }
    onHud();
  };
  const dx = to.left + to.width / 2 - sx, dy = to.top + to.height / 2 - sy;
  fly.style.left = `${sx}px`; fly.style.top = `${sy}px`;
  fly.animate([{ transform: "translate(-50%, -50%) scale(1.6)" }, { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(1)` }],
    { duration: 420, easing: "cubic-bezier(.5, 0, .75, .4)" }).onfinish = land;
  setTimeout(land, 700); // in case the animation never finishes (a hidden page)
};
onDeath = () => { $("touch").hidden = true; };
onRespawn = () => { $("touch").hidden = !touchOn; syncHeld(); };

// ---------- the tool wheel (Tab or Q, LB on a controller, hold 🧰 on a touch screen) ----------
let wheelPick = 0;
function wheelList() { return TOOL_ORDER.filter((t) => t === "hands" || owned.has(t)); }
function openWheel() {
  if (mode !== "play" || ![...owned].some((t) => TOOL_ORDER.includes(t))) return;
  setScreen("wheel");
  const list = wheelList();
  wheelPick = Math.max(0, list.indexOf(tool));
  const ring = $("wheelRing");
  ring.innerHTML = "";
  list.forEach((t, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / list.length, b = document.createElement("button");
    b.type = "button"; b.className = "wtool"; b.dataset.tool = t;
    b.style.left = `calc(50% + ${Math.cos(a) * 38}% )`; b.style.top = `calc(50% + ${Math.sin(a) * 38}%)`;
    b.innerHTML = `<span class="wi">${TOOLS[t].icon}</span><span class="wn">${TOOLS[t].name}</span>`;
    b.onclick = () => { wheelPick = i; closeWheel(true); };
    b.onmouseenter = () => { wheelPick = i; wheelShow(); };
    ring.appendChild(b);
  });
  $("wheelHint").textContent = T("← → choose · Enter, Tab or A: take it · Esc: back", "← → kiezen · Enter, Tab of A: pakken · Esc: terug");
  wheelShow();
}
function wheelShow() {
  const list = wheelList();
  document.querySelectorAll("#wheelRing .wtool").forEach((b, i) => b.classList.toggle("sel", i === wheelPick));
  $("wheelName").textContent = TOOLS[list[wheelPick]].name;
  document.querySelectorAll("#wheelRing .wtool")[wheelPick]?.focus();
}
function wheelMove(d) { const n = wheelList().length; wheelPick = (wheelPick + d + n) % n; wheelShow(); }
function closeWheel(take) {
  if (take) setTool(wheelList()[wheelPick]);
  setScreen("play");
  document.activeElement?.blur?.();
}
function wheelKey(e) {
  if (["ArrowLeft", "ArrowUp", "KeyA", "KeyW"].includes(e.code)) { e.preventDefault(); wheelMove(-1); }
  else if (["ArrowRight", "ArrowDown", "KeyD", "KeyS"].includes(e.code)) { e.preventDefault(); wheelMove(1); }
  else if (["Enter", "Space", "Tab", "KeyQ", "KeyC", "KeyE"].includes(e.code)) { e.preventDefault(); if (!e.repeat) closeWheel(true); } // a held key that opened the wheel does not close it
  else if (e.code === "Escape") { e.preventDefault(); closeWheel(false); }
  else if (/^Digit[1-9]$/.test(e.code)) { const i = +e.code.slice(5) - 1; if (i < wheelList().length) { wheelPick = i; closeWheel(true); } }
}

// ---------- screens ----------
function setScreen(m) {
  mode = m;
  const playing = m === "play" || m === "fade";
  $("title").hidden = m !== "title";
  $("settings").hidden = m !== "settings";
  if ($("install")) $("install").hidden = m !== "install";
  $("save").hidden = m !== "save";
  $("help").hidden = m !== "help";
  $("journal").hidden = m !== "journal";
  $("score").hidden = m !== "score";
  if ($("maker")) $("maker").hidden = m !== "maker";
  if ($("together")) $("together").hidden = m !== "together";
  $("card").hidden = !(m === "card" || m === "pause");
  $("wheel").hidden = m !== "wheel";
  $("hud").hidden = !(playing || m === "pause" || m === "wheel");
  $("map").hidden = m !== "map";
  const intro = $("intro"); // missing in a page from before the intro
  if (intro) intro.hidden = m !== "intro";
  $("touch").hidden = !((playing || m === "map") && touchOn);
  if (!playing) Object.keys(held).forEach((k) => (held[k] = false));
  else syncHeld();
  soundFollow();
}

// On a TV the title says that a controller plays best, and how the remote works until one is connected.
function tvTip() {
  let tip = $("tvTip");
  if (!ON_TV) { if (tip) tip.hidden = true; return; }
  if (!tip) {
    tip = document.createElement("p");
    tip.id = "tvTip"; tip.className = "tvTip";
    $("tagline").after(tip);
  }
  const pad = [...(navigator.getGamepads ? navigator.getGamepads() : [])].some(Boolean) || !!window.__nativePad;
  tip.textContent = pad
    ? T("🎮 Controller connected. Have fun!", "🎮 Controller verbonden. Veel plezier!")
    : T("🎮 Timmy plays best with a controller (PlayStation, Xbox, Stadia…): connect one over Bluetooth. The remote works too: OK jumps, ▲ opens doors and climbs, Back pauses.", "🎮 Timmy speelt het fijnst met een controller (PlayStation, Xbox, Stadia…): verbind er een via Bluetooth. De afstandsbediening werkt ook: OK springt, ▲ opent deuren en klimt, Terug pauzeert.");
}
addEventListener("gamepadconnected", () => { if (mode === "title") tvTip(); });
addEventListener("gamepaddisconnected", () => { if (mode === "title") tvTip(); });

function buildTitle() {
  const logo = $("title").querySelector("h1");
  if (logo) logo.onclick = makerTap;
  $("tagline").textContent = T("Help Timmy relight the lighthouse and find out where the ash storms come from.", "Help Timmy de vuurtoren weer aan te steken en te ontdekken waar de asstormen vandaan komen.");
  const pb = $("playBtn");
  const done = LEVELS.filter((_, i) => save.best[i]).length;
  pb.innerHTML = `${T("▶ Play", "▶ Spelen")}<small>🚩 ${done}/${LEVELS.length}</small>`;
  pb.setAttribute("aria-label", T(`Play: the world map, ${done} of ${LEVELS.length} levels done`, `Spelen: de wereldkaart, ${done} van ${LEVELS.length} levels gehaald`));
  pb.onclick = () => { unlockAudio(); if (typeof wantIntro === "function" && $("intro") && wantIntro()) openIntro(); else openMap(); }; // a new game starts with the intro
  tvTip();
  const portraitTip = $("portraitTip");
  if (portraitTip) {
    portraitTip.hidden = typeof STANDALONE === "function" && STANDALONE();
    portraitTip.textContent = T("Turn your phone sideways for a wider view.", "Draai je telefoon een kwartslag voor een breder beeld.");
  }
  $("srcLink").textContent = T("Source code", "Broncode");
  $("licLink").textContent = T("Licence (GPL-3.0)", "Licentie (GPL-3.0)");
  const privacyLink = $("privacyLink");
  if (privacyLink) privacyLink.textContent = T("Privacy policy", "Privacybeleid");
  const titleVer = $("titleVer"); // the version, also on a phone, where the settings leave it out
  if (titleVer) titleVer.textContent = `v${GAME_VERSION}`;
  const hb = $("helpBtn");
  hb.textContent = T("🎮 Controls", "🎮 Besturing");
  hb.onclick = () => { unlockAudio(); openHelp("title"); };
  const vb = $("saveBtn");
  vb.textContent = T("💾 Save games", "💾 Savegames");
  vb.onclick = () => openSave("title");
  const jb = $("journalBtn");
  if (jb) { jb.hidden = !journalPages; jb.textContent = T("📜 Journal", "📜 Dagboek"); jb.onclick = () => openJournal("title"); }
  const scb = $("scoreBtn");
  if (scb) { scb.textContent = T("📊 Score", "📊 Score"); scb.onclick = () => openScore("title"); }
  if (withFriend()) { // playing together; made here, so an older cached page has it too
    if (!$("togetherBtn")) {
      const b = document.createElement("button");
      b.type = "button"; b.id = "togetherBtn"; b.className = "small";
      pb.after(b);
    }
    $("togetherBtn").textContent = T("👥 Play together", "👥 Samen spelen");
    $("togetherBtn").onclick = () => { unlockAudio(); openTogether(); };
  }
  const sb = $("settingsBtn");
  sb.textContent = T("⚙️ Settings", "⚙️ Instellingen");
  sb.onclick = () => { unlockAudio(); openSettings("title"); };
  // a page or settings.js from before the install screen (a stale copy right after an update) has no button or screen
  const ib = $("titleInstall");
  if (ib) {
    ib.hidden = typeof openInstall !== "function" || STANDALONE() || (typeof EMBEDDED !== "undefined" && EMBEDDED);
    ib.textContent = T("📲 Play as an app", "📲 Speel als app");
    ib.onclick = () => openInstall("title");
  }
}

function toTitle() {
  buildTitle();
  startLevel(0); // the first room slowly scrolls by behind the menu
  setScreen("title");
  $("playBtn").focus();
}

const withFriend = () => typeof coopHook !== "undefined" && coopHook; // playing together (coop.js); an older cached game.js has no coopHook
function play(i) {
  if (withFriend() && !coopHook.mayPlay()) return; // together the host chooses the level
  startLevel(i);
  setScreen("play");
  if (withFriend()) coopHook.started(i);
  speak(LEVELS[i].name);
  document.activeElement?.blur?.();
}

function showCard(title, text, buttons) {
  $("cardTitle").textContent = title;
  $("cardText").innerHTML = text;
  const row = $("cardButtons");
  row.innerHTML = "";
  buttons.forEach(([label, fn]) => {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = label; b.onclick = fn;
    row.appendChild(b);
  });
  row.querySelector("button")?.focus();
}

function pause() {
  if (demo) return endDemo(); // the page hidden or the pause button: the demo stops, back to the title
  if (mode !== "play") return;
  setScreen("pause");
  showPause();
}
function showPause() {
  const shared = withFriend() && coopHook.pause();
  showCard(T("Paused", "Pauze"), G.lv.name + (shared ? "<br>" + T("Your friend plays on.", "Je vriend speelt door.") : ""), [
    [T("Carry on", "Verder"), resume],
    ...(shared || []),
    // on a TV the remote may have no button for the tool wheel
    ...(ON_TV && [...owned].some((t) => TOOL_ORDER.includes(t)) ? [[T("🧰 Tools", "🧰 Gereedschap"), () => { resume(); openWheel(); }]] : []),
    [T("Start again", "Opnieuw"), () => play(G.li)],
    [T("🎮 Controls", "🎮 Besturing"), () => openHelp("pause")],
    ...(journalPages ? [[T("📜 Journal", "📜 Dagboek"), () => openJournal("pause")]] : []),
    [T("📊 Score", "📊 Score"), () => openScore("pause")],
    [T("💾 Save games", "💾 Savegames"), () => openSave("pause")],
    [T("⚙️ Settings", "⚙️ Instellingen"), () => openSettings("pause")],
    [T("🗺️ World map", "🗺️ Wereldkaart"), () => openMap(mapNodeOf(G.li))]
  ].filter((_, i) => !shared || i <= shared.length));
}
function resume() { setScreen("play"); document.activeElement?.blur?.(); }

finishLevel = () => {
  if (demo) return endDemo();
  SFX.win();
  speak(T("Yes! I did it!", "Ja! Gelukt!"));
  const li = G.li, secs = Math.round(G.time / 60);
  // the best of each, kept apart: the most gems and the most secret places found in one go
  const first = !save.best[li];
  const prev = save.best[li] || { gems: 0, secrets: 0 };
  save.best[li] = { gems: Math.max(prev.gems || 0, G.gems), total: G.total, secrets: Math.max(prev.secrets || 0, G.secrets), secretsTotal: G.secretsTotal };
  save.unlocked = Math.max(save.unlocked, Math.min(LEVELS.length, li + 2));
  persist();
  setScreen("card");
  const all = li < 7 && [0, 1, 2, 3, 4, 5, 6].every((i) => save.best[i]);
  const amber = li >= 7 && li <= 10 && [7, 8, 9, ...(LEVELS.length >= 11 ? [10] : [])].every((i) => save.best[i]);
  const sweet = li >= 11 && li <= 14 && LEVELS.length >= 15 && [11, 12, 13, 14].every((i) => save.best[i]);
  const sea = li >= 15 && li <= 18 && LEVELS.length >= 19 && [15, 16, 17, 18].every((i) => save.best[i]);
  const text = T(
    `💎 ${G.gems} of ${G.total} gems · ⏱️ ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`,
    `💎 ${G.gems} van ${G.total} edelstenen · ⏱️ ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`
  ) + (G.secretsTotal ? `<br>✨ ${T("Secret places", "Geheime plekken")}: ${G.secrets}/${G.secretsTotal}` : "") + (li === 23 ? "<br>" + T("The lava giant cools down to stone, and the volcano falls asleep. No more ash storms: the lighthouse shines over every land, and a rainbow rises over the isles. Timmy has done it!", "De lavareus koelt af tot steen en de vulkaan valt in slaap. Geen asstormen meer: de vuurtoren schijnt over elk land, en boven de eilanden verschijnt een regenboog. Het is Timmy gelukt!") : all ? "<br>" + T("With every route explored, Timmy carries the spare lens to Sunny Bay and relights the lighthouse. Its beam reaches far over the sea, where star marks glow on a distant shore. Where did that ash come from?", "Nu alle routes zijn verkend, brengt Timmy de reservelens naar de Zonnige Baai en ontsteekt de vuurtoren opnieuw. De lichtbundel reikt ver over zee, waar stertekens oplichten op een verre kust. Waar kwam die as vandaan?") : sea ? "<br>" + T("The sea monster swims off to the cool far ocean. The way south is open: the Volcano Isles rise out of the warm sea.", "Het zeemonster zwemt weg naar de koele verre oceaan. De weg naar het zuiden is open: de Vulkaaneilanden rijzen op uit de warme zee.") : sweet ? "<br>" + T("The sugar bell rings out over the sweet lands! Every lost toy hears it and finds its way home, and far out at sea, something big hears it too.", "De suikerklok luidt over de zoete landen! Elk verdwaald speeltje hoort hem en vindt de weg naar huis, en ver op zee hoort iets groots hem ook.") : amber ? "<br>" + T("The star marks form a map! Its trail leads over the chocolate river and under the sea, to a smoking volcano far in the south.", "De stertekens vormen samen een kaart! Het spoor gaat over de chocoladerivier en onder de zee door, naar een rokende vulkaan ver in het zuiden.") : first ? "<br>" + T("A flag goes up on the world map!", "Op de wereldkaart gaat een vlag omhoog!") : "");
  if (li === 23 && typeof openEnding === "function" && typeof FILMS !== "undefined" && FILMS.ending) { // the lava giant is beaten (every time): the end scene, then the score
    openEnding(() => showEndScore(() => mapAfterLevel(li, first)));
    return;
  }
  showCard(T("Level complete!", "Level gehaald!"), text, (withFriend() && coopHook.card(li, first)) || [
    [T("🗺️ World map", "🗺️ Wereldkaart"), () => mapAfterLevel(li, first)],
    [T("Play again", "Nog een keer"), () => play(li)]
  ]);
};

$("pauseBtn").addEventListener("click", pause);
cv.addEventListener("pointerdown", (e) => { // a click or tap on a little robot: it says its tip again
  if (mode !== "play" || !R || typeof robotAt !== "function" || typeof screenToRoom !== "function") return; // an older cached game.js or draw.js
  const bot = robotAt(...screenToRoom(e.clientX, e.clientY));
  if (bot) { unlockAudio(); robotAsk(bot); }
});
$("hudTool").addEventListener("click", () => { unlockAudio(); openWheel(); });

// ---------- the demo: after a while of quiet on the title screen the game plays itself ----------
// Like the attract mode of the old arcade and DOS games: DEMO_WAIT steps without a key, a tap or a button on the
// title screen and a few short scenes play (DEMO_SCENES, DEMO_RUN of them per demo, a different few each time), walked
// by demoPilot(); then the title comes back. Any key, tap, click or controller button ends it at once. It never saves:
// persist() does nothing while demo is set, and the save, tools and tool in hand are put back as they were.
const DEMO_WAIT = 30 * 60, DEMO_SCENE = 8 * 60, DEMO_RUN = 4;
const DEMO_SCENES = [
  { lv: 0, room: "bos", x: 3, y: 20 },
  { lv: 0, room: "tops", x: 24, y: 9, tool: "umbrella" },
  { lv: 1, room: "kantelen", x: 3, y: 17, tool: "hook" },
  { lv: 3, room: "kam", x: 3, y: 19 },
  { lv: 5, room: "steiger", x: 3, y: 19 },
  { lv: 6, room: "band", x: 3, y: 15 },
  { lv: 11, room: "laan", x: 49, y: 12, tool: "umbrella" },
  { lv: 14, room: "station", x: 3, y: 21, ride: 0 },
  { lv: 15, room: "lagune", x: 18, y: 12, tool: "dive", swim: true },
  { lv: 20, room: "velden", x: 3, y: 19, tool: "umbrella" },
  { lv: 23, room: "hart", x: 16, y: 18 } // the lava giant: the autopilot jumps its shock waves and bops its head
];
let titleQuiet = 0, demoNext = 0, demoKey = null, padAnyPrev = false;
addEventListener("pointerdown", (e) => { // a tap or click ends the demo (and does nothing else)
  titleQuiet = 0;
  if (demo) { e.preventDefault(); e.stopPropagation(); endDemo(); }
}, true);
function demoBanner(show) {
  let el = $("demo");
  if (!el && show) {
    el = document.createElement("div"); el.id = "demo"; el.setAttribute("role", "status");
    document.body.appendChild(el);
  }
  if (!el) return;
  el.hidden = !show;
  el.innerHTML = `<b>${T("Demo", "Demo")}</b> ${T("Press any key or tap to play", "Druk op een toets of tik om te spelen")}`;
}
function startDemo() {
  if (demo || mode !== "title" || document.hidden) return;
  demo = { save: JSON.stringify(save), owned: [...owned], tool, n: 0, t: 0 };
  demoBanner(true);
  demoScene();
}
function demoScene() {
  const sc = DEMO_SCENES[demoNext++ % DEMO_SCENES.length];
  demo.sc = sc; demo.t = 0; demo.pilot = { dir: 1, jumpT: 0, hangT: 0 };
  startLevel(sc.lv);
  setScreen("play");
  $("touch").hidden = true;
  enterRoom(sc.room, sc.x, sc.y);
  if (sc.tool) owned.add(sc.tool);
  tool = sc.tool && TOOL_ORDER.includes(sc.tool) ? sc.tool : "hands"; // the diving gear is worn, not held
  P.inv = 0;
  if (sc.ride !== undefined && R.movers[sc.ride]) { // stand on the train and let it carry Timmy
    const m = R.movers[sc.ride];
    P.x = P.px = m.x + 6; P.y = P.py = m.y - P.h - 1; P.vx = P.vy = 0;
  }
  snapCam(); onHud();
}
function endDemo() {
  if (!demo) return;
  const d = demo;
  demo = null;
  save = JSON.parse(d.save); owned = new Set(d.owned); tool = d.tool;
  Object.keys(held).forEach((k) => (held[k] = false)); clearEdges();
  if (typeof death !== "undefined") death = null;
  fade = null;
  demoBanner(false);
  titleQuiet = 0;
  toTitle();
}
// the autopilot of the demo (and of the promo video, tools/promo-video.js): walk one way and look ahead, so Timmy
// never walks into a wall or a creature. A wall he can jump onto (3 rows or lower) he jumps in good time, a higher
// one (or being stuck for half a second) turns him round; a creature coming up in front at his height he jumps
// over or onto, and a bat at his head he waits for. At an edge, spikes, lava or water he jumps; in the air he holds
// jump (the umbrella floats then) and lets go of the direction when a wall is in the way. With the hook he hooks a
// ring at a gap, hangs a moment and jumps on. `st` keeps its state: { dir, jumpT, hangT, stuck, lastX, wait }.
function autoPilot(st) {
  for (const k in held) held[k] = false;
  if (!st.dir) st.dir = 1;
  const d = st.dir, feet = feetRow(), top = Math.floor(P.y / TS);
  const front = d > 0 ? P.x + P.w : P.x; // the edge of Timmy that leads
  const col = (px) => Math.floor(px / TS);
  // the hook: hang a moment, then jump on
  if (tool === "hook" && P.hook && P.hook.phase === "hang") {
    if (++st.hangT > 16) { press("jump"); st.hangT = 0; st.jumpT = 22; }
    return;
  }
  const grounded = P.onGround || P.ride;
  // the lava giant: keep away while it stands, jump its shock waves, and bop its head while it kneels
  const giant = (R.enemies || []).find((e) => e.kind === "K" && !e.dead && e.state !== "cool");
  if (giant) {
    const px = P.x + P.w / 2, gx = giant.x + giant.w / 2, side = gx > px ? 1 : -1, gap = Math.abs(gx - px) - giant.w / 2;
    const wave = (R.shots || []).some((w) => w.k === "wave" && Math.abs(w.x - px) < 70 && (w.x - px) * w.dir < 0);
    const slam = giant.state === "slam" && giant.wait <= 5; // in the air as its fists come down, over the shock wave
    if (grounded && (wave || slam) && st.jumpT <= 0) { press("jump"); st.jumpT = 22; }
    if (giant.state === "stuck") {
      held[side > 0 ? "right" : "left"] = true;
      if (grounded && gap < 36 && st.jumpT <= 0) { press("jump"); st.jumpT = 22; }
    } else if (gap < 1.5 * TS) held[side > 0 ? "left" : "right"] = true; // back off, but stay near enough that it slams (GIANT.reach)
    else if (gap > 2.5 * TS) held[side > 0 ? "right" : "left"] = true;
    held.jump = st.jumpT > 0 || (!P.onGround && P.vy > 0);
    if (st.jumpT > 0) st.jumpT--;
    if (gap < 10 * TS) return;
    for (const k in held) held[k] = false;
  }
  // a wall in the next tiles: how far, and how high it rises above his feet (a lock he has the key of is no wall: it opens)
  const lockOpen = (c) => "RGBY".includes(c) && G.keys.has(c.toLowerCase());
  let wallAt = Infinity, rise = 0;
  for (let px = 2; px <= 3 * TS; px += 4) {
    const cx = col(front + d * px);
    let hit = false;
    for (let y = top; y <= feet; y++) if (isSolid(cell(cx, y)) && !lockOpen(cell(cx, y))) hit = true;
    if (hit) {
      wallAt = px;
      rise = 0;
      while (rise < 6 && isSolid(cell(cx, feet - rise))) rise++;
      if (rise && (isSolid(cell(cx, feet - rise - 1)))) rise = 9; // no room to stand on top
      break;
    }
  }
  const ahead = col(front + d * 8);
  const below = cell(ahead, feet + 1), floor = isSolid(below) || isLedge(ahead, feet + 1);
  const danger = (c) => c === "^" || c === ":" || c === "L";
  const risky = !floor || danger(below) || danger(cell(ahead, feet)) || danger(cell(ahead + d, feet + 1));
  // creatures in front: one on the ground at his height to jump, one at his head to wait for
  let foe = false, overhead = false;
  for (const e of R.enemies || []) {
    if (e.dead || e.caught || e.kind === "K") continue;
    const dx = d > 0 ? e.x - (P.x + P.w) : P.x - (e.x + e.w);
    if (dx < -P.w || dx > 80) continue;
    const eFeet = e.y + e.h, pFeet = P.y + P.h;
    if (eFeet > pFeet - TS && e.y < pFeet + 4) {
      if (eFeet < P.y + 12 || (e.kind === "v" && e.y + e.h < pFeet - 10)) overhead = dx < 48; // up at his head
      else if (dx < 56) foe = true;
    }
  }
  // a jump from the edge only when there is somewhere to land: ground, a plank or a raft coming (with the umbrella
  // much further), else wait (for a raft) or turn round; a geyser close behind takes him up instead
  const glide = tool === "umbrella", far = glide ? 14 : 4;
  const edgeX = col(front + d * 8);
  const landing = (nearOnly) => {
    for (let i = 1; i <= (nearOnly ? 3 : far); i++) {
      const cx = edgeX + d * i;
      for (let y = feet - (i > 4 ? 0 : 3); y < R.h; y++) { // a drop is fine, as long as it ends on something safe
        const c = cell(cx, y);
        if ((isSolid(c) || isLedge(cx, y)) && !danger(c) && !isSolid(cell(cx, y - 1)) && !danger(cell(cx, y - 1))) return true;
        if (isSolid(c)) break; // rock in the way further down
      }
    }
    if (nearOnly) return false;
    for (const m of R.movers || []) { // a raft or lift in reach, or coming this way
      if (m === P.ride) continue;
      const near = d > 0 ? m.x - (edgeX + 1) * TS : edgeX * TS - (m.x + m.w), row = m.y / TS;
      if (row >= feet - 2 && row <= feet + 5 && near < (m.lift ? 2 : m.dir === -d ? 3.5 : 2.5) * TS && near > -m.w) return true;
    }
    return false;
  };
  const raftComing = () => (R.movers || []).some((m) => { // the track of a raft or lift starts right in front: it will come
    if (m === P.ride) return false;
    const a = m.lift ? m.x : m.min, b = m.lift ? m.x + m.w : m.max + m.w, row = m.y / TS;
    const near = d > 0 ? a - (edgeX + 1) * TS : edgeX * TS - b;
    return near < 2.5 * TS && near > -(b - a) && (m.lift || (row >= feet - 2 && row <= feet + 5));
  });
  const tooHigh = wallAt < Infinity && rise > 3 && !(tool === "hook" && hookAim());
  // stuck pressing against something for half a second, or a wall too high to jump: turn round
  if (grounded && st.pressed && Math.abs(P.x - (st.lastX ?? P.x)) < 0.4 && st.jumpT <= 0) st.stuck = (st.stuck || 0) + 1; else st.stuck = 0;
  st.lastX = P.x; st.pressed = false;
  if (st.turnT > 0) st.turnT--;
  const turn = () => { // not straight back again: if both ways are shut he simply waits
    if (st.turnT > 0) return;
    st.dir = -d; st.stuck = 0; st.jumpT = 0; st.turnT = 90;
  };
  if (grounded && ((tooHigh && wallAt < 24) || st.stuck > 30)) { turn(); return; }
  // on a raft or lift: ride along until firm ground is close in front
  if (P.ride && P.onGround && !landing(true)) return;
  // on a geyser that has not blown yet: wait for it
  if (st.geyser) {
    const gy = st.geyser;
    if (!grounded) { if (P.vy > 0 || P.y < (gy.y - 3) * TS) st.geyser = null; held.jump = true; held[d > 0 ? "right" : "left"] = P.y < (gy.y - 4) * TS; return; }
    const cx = (gy.x + 0.5) * TS - P.w / 2;
    if (Math.abs(P.x - cx) > 3) held[P.x < cx ? "right" : "left"] = true;
    st.stuck = 0;
    if (++st.geyserT < 400) return;
    st.geyser = null;
  }
  if (grounded && risky && floor !== undefined && !(tool === "hook" && hookAim()) && !landing(false)) {
    const gy = (R.geysers || []).find((g) => g.y === feet && Math.abs((g.x + 0.5) * TS - (P.x + P.w / 2)) < 6 * TS);
    if (gy) { st.geyser = gy; st.geyserT = 0; return; }
    if (!P.ride && !raftComing()) turn();
    return;
  }
  // a bat at his head: stand still a moment and let it come or go
  if (grounded && overhead && !foe && (st.wait = (st.wait || 0) + 1) < 50) return;
  if (!overhead) st.wait = 0;
  const go = d > 0 ? "right" : "left";
  held[go] = true;
  if (tool === "hook" && !P.hook && hookAim() && (risky || wallAt < 40 || !P.onGround) && P.vy >= -2) { edges.act = true; st.hangT = 0; return; }
  // a wall he can jump onto: jump while still a little way off, nearer the higher it is
  const wallJump = wallAt < Infinity && rise <= 3 && wallAt < 46 - rise * 8;
  if (grounded && (wallJump || risky || foe) && st.jumpT <= 0) { press("jump"); st.jumpT = 22; }
  held.jump = st.jumpT > 0 || (!P.onGround && P.vy > 0);
  if (st.jumpT > 0) st.jumpT--;
  st.pressed = true;
  // falling: where will he come down? if on spikes, lava or in the water, rather straight down or back
  if (!grounded && P.vy > 0 && !P.hook) {
    const lands = (dx) => {
      let x = P.x, y = P.y + P.h, vy = P.vy;
      for (let i = 0; i < 240; i++) {
        x += dx; vy = glide ? Math.min(vy + PHYS.grav, PHYS.glide) : Math.min(vy + PHYS.grav, PHYS.maxFall); y += vy;
        const cx = col(x + P.w / 2), cy = Math.floor(y / TS), c = cell(cx, cy);
        for (const m of R.movers || []) { // a raft or lift where it will be by then
          const mx = m.x + (m.lift ? 0 : m.dx * i), my = m.y + (m.lift ? m.dy * i : 0);
          if (y >= my && y - vy <= my + 4 && x + P.w > mx + 2 && x < mx + m.w - 2) return true;
        }
        if (danger(c)) return false;
        if (isSolid(c) || isLedge(cx, cy)) return true;
        if (cy >= R.h) return false;
      }
      return true;
    };
    const sp = Math.max(Math.abs(P.vx), 2);
    if (!lands(d * sp)) {
      if (lands(0)) held[go] = false;
      else if (lands(-d * sp)) { held[go] = false; held[d > 0 ? "left" : "right"] = true; }
    }
  }
  // in the air, a wall right in front that he is not yet above: let go of the direction rather than press against it
  if (!grounded && wallAt <= 4) held[go] = false;
}
function demoPilot() {
  const sc = demo.sc, s = demo.t;
  if (sc.swim) { for (const k in held) held[k] = false; held.right = s > 20; held.down = s < 70 || s % 180 < 50; held.up = s > 70 && s % 180 >= 120 && s % 180 < 140; return; }
  if (sc.ride !== undefined) { for (const k in held) held[k] = false; return; }
  autoPilot(demo.pilot);
}
// one step of the demo, before the game's own step(): count the quiet on the title, drive Timmy, change scenes
function demoStep() {
  if (!demo) {
    if (mode === "title" && !document.hidden && ++titleQuiet >= DEMO_WAIT) startDemo();
    else if (mode !== "title") titleQuiet = 0;
    return;
  }
  if (mode === "play") demoPilot();
  if (++demo.t >= DEMO_SCENE) {
    if (++demo.n >= DEMO_RUN) endDemo();
    else demoScene();
  }
}

// ---------- the loop: a fixed step of 1/60 s, drawn with interpolation ----------
const STEP = 1000 / 60;
let last = performance.now(), acc = 0;
function frame(now) {
  acc += Math.min(250, now - last);
  last = now;
  pollPad();
  countFps(now);
  while (acc >= STEP) { demoStep(); step(); acc -= STEP; }
  render(acc / STEP);
  requestAnimationFrame(frame);
}

addEventListener("resize", resize);
$("settingsBack").addEventListener("click", closeSettings);
$("saveBack").addEventListener("click", closeSave);
$("helpBack").addEventListener("click", closeHelp);
// which device you use, so the controls screen shows that one first
addEventListener("keydown", () => { lastDevice = "keys"; }, true);
addEventListener("touchstart", () => { lastDevice = "touch"; }, { passive: true, capture: true });
$("fps").hidden = !showFps;
resize();
bindTouch();
requestAnimationFrame(frame); // the loop first, so the game never stays black if setting up the title fails
toTitle();
if (typeof roomFromLink === "function") roomFromLink(); // opened from an invitation to play together

// for tests and debugging
window.__game = { get G() { return G; }, get R() { return R; }, get P() { return P; }, get mode() { return mode; }, startLevel: play, held, edges };
// @license-end
