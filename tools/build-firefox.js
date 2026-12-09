#!/usr/bin/env node
// Makes the Firefox extension for Firefox Add-ons (AMO): the game files with a Manifest V3 extension around them, as
// dist/timmy-firefox.zip (and unpacked in dist/firefox/, for about:debugging → "Load Temporary Add-on"). Run: npm run build:firefox
// The same as the Chrome extension (tools/build-chrome.js), with Firefox's own background (an event page, firefox/) and
// the gecko settings AMO asks for: a fixed add-on id and the data the add-on collects (none).
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const { makeZip } = require("./build-chrome.js");

const root = path.join(__dirname, ".."), dist = path.join(root, "dist"), out = path.join(dist, "firefox");
const gameVersion = +fs.readFileSync(path.join(root, "js", "settings.js"), "utf8").match(/const GAME_VERSION = (\d+);/)[1];
const manifest = JSON.parse(fs.readFileSync(path.join(root, "manifest.webmanifest"), "utf8"));
const version = `1.${gameVersion}.0`;
const ID = "timmy-game@w3nl.github.io"; // never change it: AMO knows the add-on by it

fs.rmSync(out, { recursive: true, force: true });
execFileSync(process.execPath, [path.join(__dirname, "build-site.js")], { stdio: "ignore" });
fs.cpSync(path.join(root, "_site"), out, { recursive: true, filter: (f) => !["sw.js", ".nojekyll"].includes(path.basename(f)) });
fs.cpSync(path.join(root, "chrome", "chrome-icons"), path.join(out, "chrome-icons"), { recursive: true });
fs.cpSync(path.join(root, "firefox"), out, { recursive: true });

const icons = Object.fromEntries([16, 32, 48, 128].map((s) => [s, `chrome-icons/icon-${s}.png`]));
fs.writeFileSync(path.join(out, "manifest.json"), JSON.stringify({
  manifest_version: 3,
  name: "Timmy",
  short_name: "Timmy",
  version,
  description: manifest.description.slice(0, 132),
  homepage_url: "https://github.com/w3nl/timmy",
  icons,
  action: { default_title: "Play Timmy", default_icon: icons },
  background: { scripts: ["background.js"] },
  browser_specific_settings: {
    gecko: {
      id: ID,
      // 140 (the ESR) is the first Firefox that reads data_collection_permissions
      strict_min_version: "140.0",
      data_collection_permissions: { required: ["none"] }
    }
  }
}, null, 2) + "\n");

fs.mkdirSync(dist, { recursive: true });
const zip = path.join(dist, "timmy-firefox.zip");
fs.writeFileSync(zip, makeZip(out));
console.log(`Firefox extension ${version}: ${path.relative(root, zip)} (unpacked in ${path.relative(root, out)}/)`);
