#!/usr/bin/env node
// Makes the app icons from the game's own drawing of Timmy: node tools/icons.js
// icons/ (the website), chrome/chrome-icons/ (the Chrome extension) and the launcher icons of the Android app; and the
// wide ones for televisions: the Android TV banner (Google TV's home screen) and the Samsung TV app's icon (tizen/).
// Needs Playwright with Chromium (npx playwright install chromium), only for this tool.
const path = require("path");
const fs = require("fs");
const zlib = require("zlib");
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
const BANNERS = [[`${RES}/drawable-xhdpi/tv_banner.png`, 320, 180, true], ["tizen/icon.png", 512, 423, false]];
// Samsung's Seller Office: the 512×423 icon must be a 24-bit PNG (no alpha), the 1920×1080 icon is a transparent logo
// over a background of its own (each under 300 KB)
const SAMSUNG = "docs/store-assets/samsung";

// a PNG without an alpha channel, from RGBA pixels
function pngRGB(w, h, rgba) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, o = y * (w * 3 + 1) + 1 + x * 3;
    raw[o] = rgba[i]; raw[o + 1] = rgba[i + 1]; raw[o + 2] = rgba[i + 2];
  }
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0;
  });
  const crc = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type), data]), sum = Buffer.alloc(4); sum.writeUInt32BE(crc(body));
    return Buffer.concat([len, body, sum]);
  };
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head),
    chunk("IDAT", zlib.deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}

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
  for (const [name, w, h, text] of BANNERS) {
    const data = await page.evaluate(([w, h, text]) => {
      // drawn small, scaled up with crisp pixels like the game, then the name in big letters beside Timmy
      const ch = 64, cw = Math.round((ch * w) / h), c = document.createElement("canvas"); c.width = cw; c.height = ch;
      const old = g; g = c.getContext("2d");
      const gr = g.createLinearGradient(0, 0, 0, ch); gr.addColorStop(0, "#2f7fe0"); gr.addColorStop(1, "#bfe9ff");
      g.fillStyle = gr; g.fillRect(0, 0, cw, ch);
      g.fillStyle = "#fff2a8"; g.beginPath(); g.arc(cw - 12, 12, 7, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#170f24"; g.fillRect(0, 51, cw, 13); g.fillStyle = "#4fb236"; g.fillRect(0, 53, cw, 4); g.fillStyle = "#9a5a32"; g.fillRect(0, 57, cw, 7);
      const keep = { ...P };
      Object.assign(P, { w: 22, h: 40, face: 1, onGround: false, climb: false, slide: 0, inv: 0, vx: 0, walk: 0 });
      const tx0 = text ? 4 : Math.round(cw / 2 - 22);
      g.save(); g.translate(tx0, 6); g.scale(0.82, 0.82); drawPlayer(16, 10, 50); g.restore();
      if (!text) drawKey("y", tx0 + 37, 30, 0.9);
      Object.assign(P, keep); g = old;
      const out = document.createElement("canvas"); out.width = w; out.height = h;
      const x = out.getContext("2d"); x.imageSmoothingEnabled = false; x.drawImage(c, 0, 0, w, h);
      if (!text) return Array.from(x.getImageData(0, 0, w, h).data);
      const fs = Math.round(h * 0.27), tx = w * 0.68, ty = h * 0.47;
      x.font = `900 ${fs}px system-ui, sans-serif`; x.textAlign = "center"; x.textBaseline = "middle";
      x.lineJoin = "round"; x.lineWidth = fs * 0.18; x.strokeStyle = "#170f24"; x.strokeText("Timmy", tx, ty);
      x.fillStyle = "#ffd23f"; x.fillText("Timmy", tx, ty);
      return out.toDataURL("image/png");
    }, [w, h, text]);
    fs.mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
    fs.writeFileSync(path.join(root, name), Array.isArray(data) ? pngRGB(w, h, data) : Buffer.from(data.split(",")[1], "base64"));
    console.log(name);
  }
  // Samsung's 1920×1080 icon: Timmy with a key and his name on a transparent logo (inside the middle square, which the
  // TV also cuts out as a 1:1 icon and may round off), and the sky and grass behind it as a separate background
  const [logo, back] = await page.evaluate(() => {
    const W = 1920, H = 1080;
    const c = document.createElement("canvas"); c.width = 64; c.height = 64;
    const old = g; g = c.getContext("2d");
    const keep = { ...P };
    Object.assign(P, { w: 22, h: 40, face: 1, onGround: false, climb: false, slide: 0, inv: 0, vx: 0, walk: 0 });
    g.save(); g.translate(10, 6); g.scale(0.82, 0.82); drawPlayer(16, 10, 50); g.restore();
    drawKey("y", 47, 30, 0.9);
    Object.assign(P, keep);
    const out = document.createElement("canvas"); out.width = W; out.height = H;
    const x = out.getContext("2d"); x.imageSmoothingEnabled = false;
    x.drawImage(c, W / 2 - 330, 150, 640, 640);
    const fs = 150; x.font = `900 ${fs}px system-ui, sans-serif`; x.textAlign = "center"; x.textBaseline = "middle";
    x.lineJoin = "round"; x.lineWidth = fs * 0.18; x.strokeStyle = "#170f24"; x.strokeText("Timmy", W / 2, 850);
    x.fillStyle = "#ffd23f"; x.fillText("Timmy", W / 2, 850);
    const logo = out.toDataURL("image/png");
    const b = document.createElement("canvas"); b.width = 120; b.height = 68; g = b.getContext("2d");
    const gr = g.createLinearGradient(0, 0, 0, 68); gr.addColorStop(0, "#2f7fe0"); gr.addColorStop(1, "#bfe9ff");
    g.fillStyle = gr; g.fillRect(0, 0, 120, 68);
    g.fillStyle = "#fff2a8"; g.beginPath(); g.arc(98, 13, 7, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#170f24"; g.fillRect(0, 55, 120, 13); g.fillStyle = "#4fb236"; g.fillRect(0, 57, 120, 4); g.fillStyle = "#9a5a32"; g.fillRect(0, 61, 120, 7);
    g = old;
    const bo = document.createElement("canvas"); bo.width = W; bo.height = H;
    const bx = bo.getContext("2d"); bx.imageSmoothingEnabled = false; bx.drawImage(b, 0, 0, W, H);
    return [logo, bo.toDataURL("image/jpeg", 0.9)];
  });
  fs.mkdirSync(path.join(root, SAMSUNG), { recursive: true });
  for (const [name, data] of [["icon-logo-1920x1080.png", logo], ["icon-background-1920x1080.jpg", back]]) {
    fs.writeFileSync(path.join(root, SAMSUNG, name), Buffer.from(data.split(",")[1], "base64"));
    console.log(`${SAMSUNG}/${name}`);
  }
  fs.copyFileSync(path.join(root, "tizen/icon.png"), path.join(root, SAMSUNG, "icon-512x423.png"));
  console.log(`${SAMSUNG}/icon-512x423.png`);
  await browser.close();
  server.close();
})();
