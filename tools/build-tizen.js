#!/usr/bin/env node
// Makes the Samsung TV app (a Tizen web app): the game files with a config.xml around them, unpacked in dist/tizen/ and
// zipped as dist/timmy-tizen.zip (unsigned). Run: npm run build:tizen
// A TV only installs a signed .wgt: sign dist/tizen/ with a Samsung certificate in Tizen Studio or with its CLI,
// `tizen package -t wgt -s <profile> -- dist/tizen` (see docs/samsung-tv.md).
const fs = require("fs");
const path = require("path");
const { makeZip } = require("./build-chrome.js");
const { copyGame } = require("./build-site.js");

const root = path.join(__dirname, ".."), dist = path.join(root, "dist"), out = path.join(dist, "tizen");
const gameVersion = +fs.readFileSync(path.join(root, "js", "settings.js"), "utf8").match(/const GAME_VERSION = (\d+);/)[1];
const version = `1.${gameVersion}.0`;
// never change them: Samsung's Seller Office and an installed TV app know Timmy by them
const PACKAGE = "W3NLtimmy1", APP = `${PACKAGE}.Timmy`;

const config = `<?xml version="1.0" encoding="UTF-8"?>
<widget xmlns="http://www.w3.org/ns/widgets" xmlns:tizen="http://tizen.org/ns/widgets" id="https://w3nl.github.io/timmy" version="${version}" viewmodes="maximized">
  <tizen:application id="${APP}" package="${PACKAGE}" required_version="8.0"/>
  <tizen:profile name="tv-samsung"/>
  <content src="index.html"/>
  <icon src="icon.png"/>
  <name>Timmy</name>
  <description>A platform game: help Timmy find coloured keys, open locks and explore. Plays best with a controller.</description>
  <author href="https://github.com/w3nl/timmy">Pieter Wigboldus</author>
  <license href="https://www.gnu.org/licenses/gpl-3.0.html">GPL-3.0</license>
  <feature name="http://tizen.org/feature/screen.size.all"/>
  <tizen:privilege name="http://tizen.org/privilege/tv.inputdevice"/>
  <tizen:privilege name="http://tizen.org/privilege/application.launch"/>
  <tizen:setting screen-orientation="landscape" context-menu="disable" background-support="disable" encryption="disable" install-location="auto" hwkey-event="enable"/>
</widget>
`;

// dir and zip can be elsewhere (the tests build in a folder of their own, so builds at the same time never meet)
function build(dir = out, zip = path.join(dist, "timmy-tizen.zip")) {
  const out = dir;
  fs.rmSync(out, { recursive: true, force: true });
  copyGame(out, ["sw.js", "vendor"]); // the same files as the site, without sw.js: Tizen serves the app from the TV itself
  fs.copyFileSync(path.join(root, "tizen", "icon.png"), path.join(out, "icon.png"));
  fs.writeFileSync(path.join(out, "config.xml"), config);
  fs.mkdirSync(path.dirname(zip), { recursive: true });
  fs.writeFileSync(zip, makeZip(out));
  return { zip, out, version };
}

if (require.main === module) {
  const { zip } = build();
  console.log(`Samsung TV app ${version}: ${path.relative(root, zip)} (unpacked in ${path.relative(root, out)}/, sign it before installing)`);
}

module.exports = { build, config, version };
