// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Timmy: the settings (#settings, mode "settings"), opened from the title screen and from the pause card.
// Sound: effects, music, ambience and voices, each with a switch and a volume (audio.js). Language. Picture: the
// zoom (how many rows you see), an FPS counter, less shaking and flashing (calmFx in game.js), and install options.
// Everything is a button or a slider, so it works with a mouse, touch, the keyboard and a controller.

const GAME_VERSION = 75; // raise together with CACHE in sw.js on every change to the game
let settingsFrom = "title";
let showFps = false;
try { showFps = localStorage.getItem("timmy-fps") === "1"; } catch (e) {}

// ---------- installing as an app ----------
let installEvt = null;
// The Samsung TV app (Tizen, tizen/config.xml): the game is in the package and the tizen object is there.
const TIZEN = typeof window.tizen === "object" && !!window.tizen;
// On a television (the Samsung TV app, or the Android app on Google TV, which opens the game with ?tv=1): played with
// a controller or the remote, never by touch, and Back on the title screen leaves the app.
const TV = TIZEN || /[?&]tv=1\b/.test(location.search);
// In the Android app (a WebView), the Linux app (Electron, app://), the Chrome extension or on a Samsung TV, Timmy already is an app.
const IN_APP = TIZEN || location.hostname === "appassets.androidplatform.net" || /^(app|chrome-extension|moz-extension):$/.test(location.protocol);
const ANDROID_APP = location.hostname === "appassets.androidplatform.net";
// In a frame on someone else's page (itch.io, CrazyGames): no installing there, so no install screen with its store
// links, and no service worker (the site around it has its own way of serving the game).
const EMBEDDED = (() => { try { return window.top !== window.self; } catch (e) { return true; } })();
const STANDALONE = () => IN_APP || matchMedia("(display-mode: standalone)").matches || matchMedia("(display-mode: fullscreen)").matches || navigator.standalone === true;
const IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const INSTALL_UA = navigator.userAgent;
const INSTALL_ANDROID = /Android/i.test(INSTALL_UA);
const INSTALL_CHROMEOS = /\bCrOS\b/.test(INSTALL_UA);
const INSTALL_LINUX = /Linux/i.test(INSTALL_UA) && !INSTALL_ANDROID && !INSTALL_CHROMEOS && !IOS;
const INSTALL_FIREFOX = /Firefox\/(\d+)/.exec(INSTALL_UA);
const INSTALL_MAC_SAFARI = /Macintosh/.test(INSTALL_UA) && /Version\/.*Safari\//.test(INSTALL_UA) && !IOS && !/(Chrome|Chromium|Edg)\//.test(INSTALL_UA);
const INSTALL_CHROMIUM = /(?:Chrome|Chromium|Edg)\//.test(INSTALL_UA) && !IOS;
const CHROME_STORE = "https://chromewebstore.google.com/detail/geiodhfefnpakphpbbllpiiplmffkfpp";
let installFrom = "title";
// The service worker fetches the page and each script on its own, so around an update an older cached index.html can
// meet these newer scripts. Its title screen has no install button and there is no install screen: make what is missing,
// so the game still starts (and the install screen still works) with either page.
function installDom() {
  if (!document.getElementById("install")) {
    const d = document.createElement("div");
    d.id = "install"; d.className = "screen"; d.hidden = true;
    d.innerHTML = '<div class="panel settings"><h2 id="installTitle"></h2><div id="installBody"></div><div class="row"><button type="button" id="installBack"></button></div></div>';
    (document.getElementById("save") || document.body.lastElementChild).before(d);
  }
  const title = document.querySelector("#title .panel");
  if (!document.getElementById("titleInstall") && title) {
    const row = document.createElement("div");
    row.className = "row";
    row.innerHTML = '<button type="button" class="small" id="titleInstall" hidden></button>';
    title.insertBefore(row, title.querySelector(".credits"));
  }
}
installDom();
addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installEvt = e; if (mode === "install") buildInstall(); });
addEventListener("appinstalled", () => {
  installEvt = null;
  if (mode === "install") buildInstall();
  if (mode === "title") buildTitle();
});
if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol) && !IN_APP && !EMBEDDED) {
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
    <div class="row"><span class="lbl">FPS</span><button type="button" id="fpsTog" data-focus="fps" aria-pressed="${showFps}">${showFps ? on : off}</button></div>
    ${typeof calmFx === "undefined" ? "" : `<div class="row"><span class="lbl">${T("Less shaking and flashing", "Minder schudden en flitsen")}</span><button type="button" id="calmTog" data-focus="calm" aria-pressed="${calmFx}">${calmFx ? on : off}</button></div>`}</section>`;
  if (!EMBEDDED) h += `<section><h3>${T("Install", "Installeren")}</h3>${STANDALONE()
    ? `<p class="note">${T("Timmy is running as an app. ✓", "Timmy draait als app. ✓")}</p>`
    : `<button type="button" id="settingsInstall" data-focus="install">${T("📲 Play as an app", "📲 Speel als app")}</button>`}</section>`;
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
  const ct = $("calmTog");
  if (ct) ct.onclick = () => {
    calmFx = !calmFx;
    try { localStorage.setItem("timmy-calm", calmFx ? "1" : "0"); } catch (e) {}
    buildSettings();
  };
  const ib = $("settingsInstall");
  if (ib) ib.onclick = () => openInstall("settings");
  if (keep) box.querySelector(`[data-focus="${keep}"]`)?.focus();
}

function installHelp() {
  if (!/^https?:$/.test(location.protocol)) return T("Open Timmy from its website to install the web app.", "Open Timmy via de website om de web-app te installeren.");
  if (IOS) return T("Open Timmy in Safari if it is inside another app. Tap Share, then Add to Home Screen; choose Open as Web App if offered.", "Open Timmy in Safari als het in een andere app staat. Tik op Delen en dan op Zet op beginscherm; kies Open als webapp als dat kan.");
  if (INSTALL_ANDROID) return T("Open your browser's menu (⋮), then choose Install app or Add to Home screen. The result depends on your browser.", "Open het menu van je browser (⋮) en kies App installeren of Toevoegen aan startscherm. Het resultaat hangt af van je browser.");
  if (INSTALL_MAC_SAFARI) return T("In Safari, choose File → Add to Dock.", "Kies in Safari Archief → Voeg toe aan Dock.");
  if (INSTALL_FIREFOX && /Windows/.test(INSTALL_UA) && Number(INSTALL_FIREFOX[1]) >= 143) return T("In Firefox, use the icon in the address bar to pin the site to the taskbar.", "Gebruik in Firefox het pictogram in de adresbalk om de site aan de taakbalk vast te maken.");
  if (INSTALL_FIREFOX) return T("Firefox on this computer may not offer app installation. You can play in the browser or install with Chrome or Edge.", "Firefox op deze computer biedt mogelijk geen appinstallatie. Je kunt in de browser spelen of installeren met Chrome of Edge.");
  if (INSTALL_CHROMIUM) return T("Use the install icon in the address bar or your browser's menu to install the page as an app.", "Gebruik het installatiepictogram in de adresbalk of het browsermenu om de pagina als app te installeren.");
  return T("Use your browser's menu to install the page or add it to the home screen, if available.", "Gebruik het browsermenu om de pagina te installeren of aan het beginscherm toe te voegen, als dat kan.");
}

function openInstall(from) {
  installFrom = from;
  setScreen("install");
  buildInstall();
  $("install").querySelector("button, a[href]")?.focus();
}

function closeInstall() {
  if (installFrom === "settings") {
    setScreen("settings"); buildSettings(); $("settingsInstall")?.focus();
  } else {
    buildTitle(); setScreen("title"); (STANDALONE() ? $("settingsBtn") : $("titleInstall")).focus();
  }
}

function buildInstall(feedback = "") {
  $("installTitle").textContent = T("Play as an app", "Speel als app");
  $("installBack").textContent = T("Back", "Terug");
  let html = "";
  if (STANDALONE()) {
    html = `<p class="note">${T("Timmy is running as an app. ✓", "Timmy draait als app. ✓")}</p>`;
  } else {
    html = `<section><h3>${T("Web app", "Web-app")}</h3>
      <p class="note">${T("Play in your browser or install it. After visiting online, the game can also work offline.", "Speel in je browser of installeer het spel. Na een online bezoek kan het ook offline werken.")}</p>
      <p class="note">${installHelp()}</p>
      ${installEvt ? `<div class="row"><button type="button" id="installBtn">${T("📲 Install web app", "📲 Web-app installeren")}</button></div>` : ""}
      <p class="note" id="installFeedback" role="status">${feedback}</p></section>`;
    if (INSTALL_ANDROID || INSTALL_CHROMEOS) html += `<section><h3>${T("Android app", "Android-app")}</h3>
      <p class="note">${T("For phones, tablets and Chromebooks: install Timmy from Google Play, playable offline.", "Voor telefoons, tablets en Chromebooks: installeer Timmy via Google Play, ook offline te spelen.")}</p>
      <div class="row"><a href="https://play.google.com/store/apps/details?id=nl.w3nl.timmy" target="_blank" rel="noopener noreferrer">Google Play</a></div></section>`;
    if (INSTALL_CHROMIUM && !INSTALL_ANDROID) html += `<section><h3>${T("Chrome app", "Chrome-app")}</h3>
      <p class="note">${T("For Chrome on a computer or a Chromebook: Timmy as an extension, playable offline.", "Voor Chrome op een computer of Chromebook: Timmy als extensie, ook offline te spelen.")}</p>
      <div class="row"><a href="${CHROME_STORE}" target="_blank" rel="noopener noreferrer">Chrome Web Store</a></div></section>`;
    if (INSTALL_LINUX) html += `<section><h3>${T("Linux app", "Linux-app")}</h3>
      <p class="note">${T("For Ubuntu and other Linux systems: install Timmy from the Snap Store, playable offline.", "Voor Ubuntu en andere Linux-systemen: installeer Timmy via de Snap Store, ook offline te spelen.")}</p>
      <div class="row"><a href="https://snapcraft.io/timmy-game" target="_blank" rel="noopener noreferrer">Snap Store</a></div></section>`;
    html += `<p class="note">${T("Progress may be separate in each browser or app. Use Save games to transfer it.", "Voortgang kan per browser of app apart zijn. Zet die over met Savegames.")}</p>`;
  }
  $("installBody").innerHTML = html;
  $("installBack").onclick = closeInstall;
  const btn = $("installBtn");
  if (btn) btn.onclick = async (click) => {
    if (!click.isTrusted) {
      $("installFeedback").textContent = T("Use a mouse or touch, or follow the browser menu instructions above.", "Gebruik een muis of aanraakscherm, of volg de uitleg voor het browsermenu hierboven.");
      return;
    }
    const event = installEvt;
    installEvt = null;
    try {
      await event.prompt();
      const choice = await event.userChoice;
      if (mode === "install") buildInstall(choice.outcome === "accepted" ? "" : T("You can install later using the browser menu.", "Je kunt later installeren via het browsermenu."));
    } catch (err) {
      if (mode === "install") buildInstall(T("The install prompt could not be opened. Follow the browser instructions above.", "De installatievraag kon niet worden geopend. Volg de browseruitleg hierboven."));
    }
  };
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
  if (mode === "intro") { musicFollow(); ambStop(); return; } // a film has its own music and sounds, no ambience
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
// @license-end
