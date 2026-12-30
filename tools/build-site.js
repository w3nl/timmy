#!/usr/bin/env node
// Puts the files of the game in _site/ for GitHub Pages: node tools/build-site.js
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const out = path.join(root, "_site");
const FILES = ["index.html", "privacy.html", "LICENSE", "manifest.webmanifest", "sw.js", "css", "js", "icons", "vendor"];

// Copies the game's files straight into dir, leaving out the top-level files in skip. The app builds (Chrome, Firefox,
// itch.io, CrazyGames) use it for their own folder instead of copying _site/: the tests build them at the same time, and
// one build emptying the shared _site/ while another copied it made a test fail now and then.
function copyGame(dir, skip = []) {
  fs.mkdirSync(dir, { recursive: true });
  for (const f of FILES) if (!skip.includes(f)) fs.cpSync(path.join(root, f), path.join(dir, f), { recursive: true });
}

if (require.main === module) {
  fs.rmSync(out, { recursive: true, force: true });
  copyGame(out);
  fs.writeFileSync(path.join(out, ".nojekyll"), "");
  console.log(`Site in ${path.relative(root, out)}/: ${FILES.join(", ")}`);
}

module.exports = { FILES, copyGame };
