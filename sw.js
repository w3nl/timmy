// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Timmy: the service worker, so the game installs as an app and plays offline.
// Network first (you always get the newest version when online), the cache when offline.
// Raise CACHE together with GAME_VERSION in js/settings.js on every change to the game, and put new files in CORE.
// Every file is fetched past the browser's own HTTP cache (GitHub Pages lets it keep files for 10 minutes): otherwise,
// right after an update, a stale index.html or script from that cache can meet newer ones and the game cannot start.
const CACHE = "timmy-v76";
const CORE = [
  "./", "index.html", "privacy.html", "manifest.webmanifest", "css/game.css",
  "js/i18n.js", "js/levels.js", "js/audio.js", "js/music.js", "js/ambience.js", "js/voice.js",
  "js/game.js", "js/draw.js", "js/settings.js", "js/help.js", "js/map.js", "js/intro.js", "js/ending.js",
  "js/net.js", "js/coop.js", "js/main.js",
  "icons/icon-32.png", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png", "icons/apple-touch-icon.png"
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE.map((u) => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith("timmy-") && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req, { cache: "no-cache" }) // ask the server whether the file changed, never take a stale copy as it is
      .then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || (req.mode === "navigate" ? caches.match("index.html") : undefined)))
  );
});
// @license-end
