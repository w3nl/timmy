#!/usr/bin/env node
// Makes the app icons from the game's own drawing of Timmy: node tools/icons.js
// icons/ (the website), chrome/chrome-icons/ (the Chrome extension) and the launcher icons of the Android app.
// Needs Playwright with Chromium (npx playwright install chromium), only for this tool.
const path = require("path");
const fs = require("fs");
const http = require("http");
const { chromium } = require("playwright");

const root = path.join(__dirname, "..");
const RES = "android/app/src/main/res";
const SIZES = [
  ["icons/icon-32.png", 32, false], ["icons/apple-touch-icon.png", 180, false], ["icons/icon-192.png", 192, false],
  ["icons/icon-512.png", 512, false], ["icons/icon-maskable-512.png", 512, true],
  ...[16, 32, 48, 128].map((s) => [`chrome/chrome-icons/icon-${s}.png`, s, false]),
  [`${RES}/mipmap-xhdpi/ic_launcher.png`, 96, false], [`${RES}/mipmap-xxxhdpi/ic_launcher.png`, 192, false]
];

(async () => {
  const server = http.createServer((req, res) => {
    const f = path.join(root, decodeURIComponent(new URL(req.url, "http://x").pathname).replace(/\/$/, "/index.html"));
    fs.readFile(f, (err, d) => { res.writeHead(err ? 404 : 200); res.end(d); });
  }).listen(0);
  const port = server.address().port;
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${port}/index.html?lang=en`);
  await page.waitForFunction(() => window.__game);
  for (const [name, size, mask] of SIZES) {
    const data = await page.evaluate(([size, mask]) => {
      const c = document.createElement("canvas"); c.width = c.height = 64;
      const old = g; g = c.getContext("2d");
      // sky, sun, a hill of grass, and Timmy jumping with a key
      const gr = g.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, "#2f7fe0"); gr.addColorStop(1, "#bfe9ff");
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
      g.fillStyle = "#fff2a8"; g.beginPath(); g.arc(50, 13, 7, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#170f24"; g.fillRect(0, 51, 64, 13); g.fillStyle = "#4fb236"; g.fillRect(0, 53, 64, 4); g.fillStyle = "#9a5a32"; g.fillRect(0, 57, 64, 7);
      const keep = { ...P };
      Object.assign(P, { w: 22, h: 40, face: 1, onGround: false, climb: false, slide: 0, inv: 0, vx: 0, walk: 0 });
      g.save(); g.translate(mask ? 9 : 6, mask ? 9 : 6); g.scale(mask ? 0.72 : 0.82, mask ? 0.72 : 0.82);
      drawPlayer(16, 10, 50); g.restore();
      drawKey("y", mask ? 44 : 47, mask ? 30 : 30, 0.9);
      Object.assign(P, keep); g = old;
      const out = document.createElement("canvas"); out.width = out.height = size;
      const x = out.getContext("2d"); x.imageSmoothingEnabled = size < 64; x.drawImage(c, 0, 0, size, size);
      return out.toDataURL("image/png");
    }, [size, mask]);
    fs.mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
    fs.writeFileSync(path.join(root, name), Buffer.from(data.split(",")[1], "base64"));
    console.log(name);
  }
  await browser.close();
  server.close();
})();
