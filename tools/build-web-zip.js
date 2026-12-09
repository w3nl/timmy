#!/usr/bin/env node
// Makes a zip of the game for a site that plays HTML5 games in a frame on its own pages: itch.io or CrazyGames.
//   npm run build:itch        dist/timmy-itch.zip
//   npm run build:crazygames  dist/timmy-crazygames.zip (and unpacked in dist/crazygames/, for "Select folder")
// The same files as the site (tools/build-site.js), with index.html at the root of the zip, as both sites want; without
// sw.js (there the game is part of someone else's site: no offline cache) and without the GitHub Pages marker.
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const { makeZip } = require("./build-chrome.js");

const SITES = ["itch", "crazygames"];
const site = process.argv[2];
if (!SITES.includes(site)) {
  console.error(`Usage: node tools/build-web-zip.js ${SITES.join("|")}`);
  process.exit(1);
}
const root = path.join(__dirname, ".."), dist = path.join(root, "dist"), out = path.join(dist, site);

execFileSync(process.execPath, [path.join(__dirname, "build-site.js")], { stdio: "ignore" });
fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(path.join(root, "_site"), out, { recursive: true, filter: (f) => !["sw.js", ".nojekyll"].includes(path.basename(f)) });
const zip = path.join(dist, `timmy-${site}.zip`);
fs.writeFileSync(zip, makeZip(out));
console.log(`${path.relative(root, zip)} (${(fs.statSync(zip).size / 1e6).toFixed(1)} MB, unpacked in ${path.relative(root, out)}/)`);
