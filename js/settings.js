// Timmy: the settings (#settings, mode "settings"), opened from the title screen and from the pause card.
// Sound: effects, music, ambience and voices, each with a switch and a volume (audio.js). Language. Picture: the
// zoom (how many rows you see), an FPS counter, and install options.
// Everything is a button or a slider, so it works with a mouse, touch, the keyboard and a controller.

const GAME_VERSION = 26; // raise together with CACHE in sw.js on every change to the game
let settingsFrom = "title";
let showFps = false;
try { showFps = localStorage.getItem("timmy-fps") === "1"; } catch (e) {}

// ---------- installing as an app ----------
let installEvt = null;
// In the Android app (a WebView), the Linux app (Electron, app://) or the Chrome extension, Timmy already is an app.
const IN_APP = location.hostname === "appassets.androidplatform.net" || /^(app|chrome-extension):$/.test(location.protocol);
const ANDROID_APP = location.hostname === "appassets.androidplatform.net";
const STANDALONE = () => IN_APP || matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installEvt = e; if (mode === "settings") buildSettings(); });
addEventListener("appinstalled", () => { installEvt = null; if (mode === "settings") buildSettings(); });
if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol) && !IN_APP) {
  addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}

// ---------- the screen ----------
const SOUND_ROWS = [
  ["effects", () => T("🔊 Effects", "🔊 Effecten")],
  ["music", () => T("🎵 Music", "🎵 Muziek")],
  ["ambience", () => T("🌲 Ambience", "🌲 Achtergrond")],
  ["voices", () => T("🗣️ Voices", "🗣️ Stemmen")]
];

function openSettings(from) {
  settingsFrom = from;
  setScreen("settings");
  buildSettings();
  $("settings").querySelector("button, input")?.focus();
}

function closeSettings() {
  if (settingsFrom === "pause") { setScreen("pause"); showPause(); }
  else { buildTitle(); setScreen("title"); $("settingsBtn")?.focus(); }
}

function buildSettings() {
  const box = $("settingsBody"), keep = document.activeElement?.dataset?.focus;
  $("settingsTitle").textContent = T("Settings", "Instellingen");
  const on = T("On", "Aan"), off = T("Off", "Uit");
  let h = `<section><h3>${T("Sound", "Geluid")}</h3>`;
  for (const [k, label] of SOUND_ROWS) {
    if (k === "voices" && !CAN_SPEAK) continue;
    const c = SOUND[k], pct = Math.round(c.vol * 100);
    h += `<div class="srow"><span class="lbl">${label()}</span>
      <button type="button" class="tog" data-ch="${k}" data-focus="tog-${k}" aria-pressed="${c.on}">${c.on ? on : off}</button>
      <input type="range" min="0" max="100" step="5" value="${pct}" data-ch="${k}" data-focus="vol-${k}" aria-label="${label()} ${T("volume", "volume")}" ${c.on ? "" : "disabled"}>
      <span class="pct">${pct}%</span></div>`;
  }
  h += `</section><section><h3>${T("Language", "Taal")}</h3><div class="row">
    <button type="button" data-lang="en" data-focus="lang-en" aria-pressed="${LANG === "en"}">English</button>
    <button type="button" data-lang="nl" data-focus="lang-nl" aria-pressed="${LANG === "nl"}">Nederlands</button></div></section>`;
  const z = [["near", T("Close", "Dichtbij")], ["normal", T("Normal", "Normaal")], ["far", T("Far", "Ver")]];
  h += `<section><h3>${T("Picture", "Beeld")}</h3><div class="row"><span class="lbl">${T("Zoom", "Zoom")}</span>
    ${z.map(([id, name]) => `<button type="button" data-zoom="${id}" data-focus="zoom-${id}" aria-pressed="${viewZoom === id}">${name}</button>`).join("")}</div>
    <div class="row"><span class="lbl">FPS</span><button type="button" id="fpsTog" data-focus="fps" aria-pressed="${showFps}">${showFps ? on : off}</button></div></section>`;
  h += `<section><h3>${T("Install", "Installeren")}</h3>${installHtml()}</section>`;
  box.innerHTML = h;
  $("settingsBack").textContent = T("Back", "Terug");
  $("settingsVer").textContent = `Timmy v${GAME_VERSION}`;

  box.querySelectorAll(".tog").forEach((b) => b.onclick = () => {
    unlockAudio();
    const k = b.dataset.ch;
    setSound(k, !SOUND[k].on);
    if (SOUND[k].on) testSound(k);
    buildSettings();
  });
  box.querySelectorAll("input[type=range]").forEach((r) => {
    r.oninput = () => {
      unlockAudio();
      setSound(r.dataset.ch, undefined, r.value / 100);
      r.nextElementSibling.textContent = `${r.value}%`;
    };
    r.onchange = () => testSound(r.dataset.ch);
  });
  box.querySelectorAll("[data-lang]").forEach((b) => b.onclick = () => setLang(b.dataset.lang));
  box.querySelectorAll("[data-zoom]").forEach((b) => b.onclick = () => {
    viewZoom = b.dataset.zoom;
    try { localStorage.setItem("timmy-zoom", viewZoom); } catch (e) {}
    resize(); buildSettings();
  });
  $("fpsTog").onclick = () => {
    showFps = !showFps;
    try { localStorage.setItem("timmy-fps", showFps ? "1" : "0"); } catch (e) {}
    $("fps").hidden = !showFps; buildSettings();
  };
  const ib = $("installBtn");
  if (ib) ib.onclick = async () => {
    const e = installEvt; installEvt = null;
    try { e.prompt(); await e.userChoice; } catch (err) {}
    buildSettings();
  };
  if (keep) box.querySelector(`[data-focus="${keep}"]`)?.focus();
}

function installHtml() {
  if (STANDALONE()) return `<p class="note">${T("Timmy is installed as an app. ✓", "Timmy is geïnstalleerd als app. ✓")}</p>`;
  if (installEvt) return `<div class="row"><button type="button" id="installBtn" data-focus="install">${T("📲 Install Timmy", "📲 Timmy installeren")}</button></div>
    <p class="note">${T("Then Timmy opens like an app and also plays offline.", "Dan opent Timmy als een app en speel je ook zonder internet.")}</p>`;
  if (!/^https?:$/.test(location.protocol)) return `<p class="note">${T("Open Timmy from its website to install it as an app.", "Open Timmy via de website om hem als app te installeren.")}</p>`;
  if (IOS) return `<p class="note">${T("On an iPhone or iPad: tap Share, then Add to Home Screen.", "Op een iPhone of iPad: tik op Delen en dan op Zet op beginscherm.")}</p>`;
  return `<p class="note">${T("Use your browser's menu: Install app, or Add to Home screen.", "Gebruik het menu van je browser: App installeren, of Toevoegen aan startscherm.")}</p>`;
}

// a little sound so you hear what you set
function testSound(k) {
  if (!SOUND[k].on) return;
  if (k === "effects") SFX.gem();
  else if (k === "voices") speak(T("Hello! I'm Timmy.", "Hallo! Ik ben Timmy."));
  else if (k === "ambience") ambEvent && AMBI && ambEvent(AMB[AMBI.id].events[0]);
}

// what plays: music and ambience follow the room on screen (also behind the title menu), voices stop when off
function soundFollow() {
  musicFollow();
  ambFollow();
  if (!SOUND.voices.on) stopSpeaking();
}
// hidden (another tab, another app on a phone): the sound stops and a game in progress pauses
addEventListener("visibilitychange", () => { soundFollow(); if (document.hidden) { stopSpeaking(); if (fade) fade.pause = true; else pause(); } });

// ---------- frames per second ----------
const FPS = { n: 0, since: 0 };
function countFps(now) {
  if (!showFps) return;
  if (!FPS.since || now - FPS.since > 2000) { FPS.since = now; FPS.n = 0; return; }
  FPS.n++;
  if (now - FPS.since >= 500) {
    const f = Math.round((FPS.n * 1000) / (now - FPS.since)), el = $("fps");
    el.textContent = `${f} fps · ${Math.round(scale * 100) / 100}×`;
    el.className = f >= 48 ? "good" : f >= 30 ? "ok" : "bad";
    FPS.since = now; FPS.n = 0;
  }
}
