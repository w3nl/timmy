#!/usr/bin/env node
// Makes the store artwork from Timmy's own icon and existing game screenshots.
// Run with: npm run store (requires Playwright, like tools/icons.js).
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const root = path.join(__dirname, "..");
const out = path.join(root, "docs", "store-assets");
const icon = dataUri("icons/icon-512.png");
const shots = [
  { name: "title", file: "docs/screenshots/store-title-en.png" },
  { name: "map", file: "docs/screenshots/store-world-map-en.png" },
  { name: "misty-forest", file: "docs/screenshots/store-misty-forest-en.png" },
  { name: "observatory", file: "docs/screenshots/store-observatory-en.png" },
  { name: "assembly-tower", file: "docs/screenshots/store-assembly-tower-en.png" }
].map((shot) => ({ ...shot, src: dataUri(shot.file) }));

function dataUri(file, type = "image/png") {
  return `data:${type};base64,${fs.readFileSync(path.join(root, file)).toString("base64")}`;
}

function bannerHtml(width, height, background, badge) {
  const scale = Math.min(height, width * 0.4);
  return `<!doctype html><meta charset="utf-8"><style>
    *{box-sizing:border-box}html,body{margin:0;width:${width}px;height:${height}px;overflow:hidden}
    .banner{position:relative;width:100%;height:100%;overflow:hidden;color:#fff8df;font-family:Arial,sans-serif}
    .bg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
    .shade{position:absolute;inset:0;background:linear-gradient(90deg,rgba(20,15,37,.96),rgba(20,15,37,.77) 52%,rgba(20,15,37,.08))}
    .brand{position:absolute;left:${scale * 0.09}px;top:50%;transform:translateY(-50%);display:flex;align-items:center;gap:${scale * 0.07}px}
    .icon{width:${scale * 0.43}px;height:${scale * 0.43}px;border-radius:${scale * 0.07}px}
    h1{font-size:${scale * 0.17}px;line-height:1;margin:0;font-weight:800}
    p{font-size:${scale * 0.085}px;line-height:1.15;margin:${scale * 0.035}px 0 0;color:#ffe47c;font-weight:700}
  </style><div class="banner"><img class="bg" src="${background}"><div class="shade"></div>
    <div class="brand"><img class="icon" src="${icon}"><div><h1>Timmy</h1><p>${badge}</p></div></div>
  </div>`;
}

async function main() {
  for (const dir of ["play", "chrome", "snap", "edge", "samsung"]) fs.mkdirSync(path.join(out, dir), { recursive: true });
  const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
  try {
    const page = await browser.newPage({ deviceScaleFactor: 1 });
    const render = async (html, width, height, file, options = {}) => {
      await page.setViewportSize({ width, height });
      await page.setContent(html);
      await page.screenshot({ path: file, ...options });
    };

    await render(
      `<body style="margin:0;width:128px;height:128px;background:transparent;display:grid;place-items:center">
        <img src="${icon}" style="width:96px;height:96px"></body>`,
      128, 128, path.join(out, "chrome", "store-icon.png"), { omitBackground: true }
    );

    // the Edge Add-ons store logo: 300×300, the icon on its own colour
    await render(
      `<body style="margin:0;width:300px;height:300px;background:#1b1530;display:grid;place-items:center">
        <img src="${icon}" style="width:240px;height:240px;border-radius:40px"></body>`,
      300, 300, path.join(out, "edge", "store-logo.png")
    );

    // the Chrome Web Store takes at most five screenshots: remove ones from an earlier set
    for (const f of fs.readdirSync(path.join(out, "chrome"))) if (f.startsWith("screenshot-")) fs.rmSync(path.join(out, "chrome", f));
    for (const shot of shots) {
      const html = `<body style="margin:0;width:1280px;height:800px;background:#1b1530;display:grid;place-items:center">
        <img src="${shot.src}" style="display:block;width:1280px;height:720px"></body>`;
      await render(html, 1280, 800, path.join(out, "chrome", `screenshot-${shot.name}.jpg`), {
        type: "jpeg", quality: 92
      });
    }

    // the web app's manifest shows four of them too (an install dialog with pictures, and the Microsoft Store via PWABuilder)
    fs.mkdirSync(path.join(root, "icons", "screenshots"), { recursive: true });
    for (const name of ["title", "misty-forest", "observatory", "map"]) {
      fs.copyFileSync(path.join(out, "chrome", `screenshot-${name}.jpg`), path.join(root, "icons", "screenshots", `${name}.jpg`));
    }

    const promo = [
      ["play", "feature-graphic.png", 1024, 500, shots[3].src, "Find keys. Open locks. Explore!"],
      ["chrome", "small-promo-tile.jpg", 440, 280, shots[1].src, "Find keys. Open locks. Explore!"],
      ["chrome", "marquee-promo-tile.jpg", 1400, 560, shots[3].src, "Find keys. Open locks. Explore!"],
      ["snap", "featured-banner.png", 720, 240, shots[3].src, "Find keys. Open locks. Explore!"]
    ];
    for (const [dir, name, width, height, background, badge] of promo) {
      const file = path.join(out, dir, name);
      const isJpeg = name.endsWith(".jpg");
      await render(bannerHtml(width, height, background, badge), width, height, file,
        isJpeg ? { type: "jpeg", quality: 92 } : {});
    }

    // Samsung's Seller Office: four 1920×1080 screenshots (JPG, under 500 KB) and a background for the app's page on the
    // TV, whose left 40 % lies under the TV's own dark overlay with the name and description (JPG, under 2 MB)
    const big = (src) => `<body style="margin:0;width:1920px;height:1080px;overflow:hidden">
      <img src="${src}" style="display:block;width:1920px;height:1080px"></body>`;
    for (const [i, name] of ["misty-forest", "observatory", "assembly-tower", "map"].entries()) {
      await render(big(shots.find((s) => s.name === name).src), 1920, 1080,
        path.join(out, "samsung", `screenshot-${i + 1}-${name}.jpg`), { type: "jpeg", quality: 85 });
    }
    // the icon's sky and grass with Timmy and his name moved into the right 60 % (made by npm run icons)
    await render(`<body style="margin:0;width:1920px;height:1080px;overflow:hidden;position:relative">
      <img src="${dataUri("docs/store-assets/samsung/icon-background-1920x1080.jpg", "image/jpeg")}" style="position:absolute;inset:0;width:1920px;height:1080px">
      <img src="${dataUri("docs/store-assets/samsung/icon-logo-1920x1080.png")}" style="position:absolute;left:420px;top:0;width:1920px;height:1080px"></body>`,
      1920, 1080, path.join(out, "samsung", "background-1920x1080.jpg"), { type: "jpeg", quality: 90 });
    // Google Play's Android TV banner for the store listing (1280×720): the same picture, Timmy in the middle
    await render(`<body style="margin:0;width:1280px;height:720px;overflow:hidden;position:relative">
      <img src="${dataUri("docs/store-assets/samsung/icon-background-1920x1080.jpg", "image/jpeg")}" style="position:absolute;inset:0;width:1280px;height:720px">
      <img src="${dataUri("docs/store-assets/samsung/icon-logo-1920x1080.png")}" style="position:absolute;inset:0;width:1280px;height:720px"></body>`,
      1280, 720, path.join(out, "play", "tv-banner-1280x720.png"));
  } finally {
    await browser.close();
  }
  console.log(`Store artwork generated in ${path.relative(root, out)}/`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
