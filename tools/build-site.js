#!/usr/bin/env node
// Puts the files of the game in _site/ for GitHub Pages: node tools/build-site.js
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const out = path.join(root, "_site");
const FILES = ["index.html", "privacy.html", "LICENSE", "manifest.webmanifest", "sw.js", "css", "js", "icons"];

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out);
for (const f of FILES) fs.cpSync(path.join(root, f), path.join(out, f), { recursive: true });
fs.writeFileSync(path.join(out, ".nojekyll"), "");
console.log(`Site in ${path.relative(root, out)}/: ${FILES.join(", ")}`);
