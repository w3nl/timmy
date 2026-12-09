#!/usr/bin/env node
// The game in numbers: counts what every level holds and writes docs/statistics.md.
//   npm run stats            writes the file
//   node tools/stats.js --print   prints it instead (the tests compare it with the file)
const fs = require("fs");
const path = require("path");

global.T = (english, dutch) => ({ en: english, nl: dutch });
const { LEVELS, JOURNAL_PAGES } = require("../js/levels.js");

const LANDS = [
  { en: "The Old Lands", nl: "De Oude Landen", first: 0, last: 3 },
  { en: "Windy Highlands", nl: "Winderige Hooglanden", first: 4, last: 6 },
  { en: "The Amber Lands", nl: "De Amberlanden", first: 7, last: 10 },
  { en: "The Sweet Lands", nl: "De Zoete Landen", first: 11, last: 14 },
  { en: "The Underwater Realm", nl: "Het Onderwaterrijk", first: 15, last: 18 },
  { en: "The Volcano Isles", nl: "De Vulkaaneilanden", first: 19, last: 23 }
];
const TOOL_OF = { u: "☂️ umbrella", h: "🪝 grappling hook", l: "🔦 flashlight", d: "🤿 diving gear" };
const BOSSES = { m: "the bog toad", M: "the sea monster", K: "the lava giant" };

const count = (rows, ch) => rows.join("").split(ch).length - 1;
function secretPlaces(rows) { // a fake wall (?) and its hollow (_), with the gems or heart lying in it, as tools/check.js counts them
  const seen = new Set(), at = (a, b) => (rows[b] || "")[a];
  const hollowBy = (a, b) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([p, q]) => at(a + p, b + q) === "_");
  const part = (a, b) => at(a, b) === "?" || at(a, b) === "_" || ("oH%".includes(at(a, b) || "#") && hollowBy(a, b));
  let n = 0;
  rows.forEach((row, y) => [...row].forEach((c, x) => {
    if ((c !== "?" && c !== "_") || seen.has(x + "," + y)) return;
    n++;
    const stack = [[x, y]];
    while (stack.length) {
      const [a, b] = stack.pop(), k = a + "," + b;
      if (seen.has(k) || !part(a, b)) continue;
      seen.add(k);
      stack.push([a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]);
    }
  }));
  return n;
}

function levelStats(level, li) {
  const s = { li, name: level.name, rooms: 0, dark: 0, doors: new Set(), gems: 0, hidden: 0, secrets: 0, hearts: 0, keys: 0, levers: 0,
    walkers: 0, bats: 0, spiders: 0, frogs: 0, jellyfish: 0, bosses: [], friends: 0, robots: 0, springs: 0, tools: [], journal: 0 };
  for (const room of Object.values(level.rooms)) {
    const m = room.map;
    s.rooms++;
    if (room.dark) s.dark++;
    if (room.journal) s.journal++;
    for (const c of m.join("")) if (c >= "1" && c <= "9") s.doors.add(c);
    s.gems += count(m, "o");
    s.hidden += count(m, "%");
    s.secrets += secretPlaces(m);
    s.hearts += count(m, "H");
    s.keys += ["r", "g", "b", "y"].reduce((a, c) => a + count(m, c), 0);
    s.levers += count(m, "k");
    s.walkers += count(m, "w");
    s.bats += count(m, "v");
    s.spiders += count(m, "a");
    s.frogs += count(m, "f");
    s.jellyfish += count(m, "J");
    for (const b in BOSSES) if (count(m, b)) s.bosses.push(BOSSES[b]);
    s.friends += count(m, "c") + count(m, "j");
    s.robots += count(m, "n");
    s.springs += count(m, "*");
    for (const t in TOOL_OF) if (count(m, t)) s.tools.push(TOOL_OF[t]);
  }
  s.doors = s.doors.size;
  s.allGems = s.gems + s.hidden;
  s.creatures = s.walkers + s.bats + s.spiders + s.frogs + s.jellyfish + s.bosses.length;
  return s;
}

function render() {
  const L = LEVELS.map(levelStats);
  const sum = (list, k) => list.reduce((a, s) => a + s[k], 0);
  const out = [];
  const total = (k) => sum(L, k);
  out.push("# Timmy in numbers", "",
    "Made by `npm run stats` from `js/levels.js`; do not edit by hand. Run it again after changing a level (the tests check that this file is up to date).", "",
    "## The whole game", "",
    "| | Total |", "|---|---:|",
    `| Lands | ${LANDS.length} |`,
    `| Levels | ${L.length} |`,
    `| Rooms | ${total("rooms")} (${total("dark")} dark) |`,
    `| Door pairs | ${total("doors")} |`,
    `| Gems | **${total("allGems")}** (${total("hidden")} of them hidden, only seen in the flashlight) |`,
    `| Secret places | **${total("secrets")}** |`,
    `| Journal pages | **${Object.keys(JOURNAL_PAGES).length}** |`,
    `| Hearts to pick up | ${total("hearts")} |`,
    `| Coloured keys | ${total("keys")} |`,
    `| Levers | ${total("levers")} |`,
    `| Tools | **${Object.keys(TOOL_OF).length}**: umbrella, grappling hook, flashlight, diving gear |`,
    `| Creatures | **${total("creatures")}** |`,
    `| Bosses | **${L.reduce((a, s) => a + s.bosses.length, 0)}**: ${Object.values(BOSSES).join(", ")} |`,
    `| Friends | ${total("friends")} caterpillars, jellies and turtles, ${total("robots")} little robots, ${total("springs")} spring mushrooms |`,
    "", "## Creatures", "",
    "| Creature | Number |", "|---|---:|",
    `| Beetles (crabs under the sea) | ${total("walkers")} |`,
    `| Bats (pufferfish under the sea) | ${total("bats")} |`,
    `| Jellyfish | ${total("jellyfish")} |`,
    `| Spiders | ${total("spiders")} |`,
    `| Little frogs | ${total("frogs")} |`,
    `| Bosses | ${L.reduce((a, s) => a + s.bosses.length, 0)} |`,
    "", "Fish schools and birds come by themselves and are not counted.",
    "", "## Per land", "",
    "| Land | Levels | Rooms | 💎 | ✨ | ❤️ | Creatures |", "|---|---|---:|---:|---:|---:|---:|");
  for (const land of LANDS) {
    const ls = L.slice(land.first, land.last + 1);
    out.push(`| ${land.en} (${land.nl}) | ${land.first + 1}–${land.last + 1} | ${sum(ls, "rooms")} | ${sum(ls, "allGems")} | ${sum(ls, "secrets")} | ${sum(ls, "hearts")} | ${sum(ls, "creatures")} |`);
  }
  out.push("", "## Per level", "",
    "| # | Level | Rooms | Doors | 💎 | ✨ | ❤️ | 🔑 | Creatures | Tool to find | Boss |",
    "|---:|---|---:|---:|---:|---:|---:|---:|---:|---|---|");
  for (const s of L) {
    const gems = s.hidden ? `${s.allGems} (${s.hidden} hidden)` : `${s.allGems}`;
    out.push(`| ${s.li + 1} | ${s.name.en} (${s.name.nl}) | ${s.rooms} | ${s.doors} | ${gems} | ${s.secrets} | ${s.hearts} | ${s.keys} | ${s.creatures} | ${s.tools.join(", ") || "–"} | ${s.bosses.join(", ") || "–"} |`);
  }
  const most = [...L].sort((a, b) => b.allGems - a.allGems)[0], least = [...L].sort((a, b) => a.allGems - b.allGems)[0];
  const fewer = L.filter((s) => s.secrets < 3).map((s) => `${s.li + 1} (${s.name.en}, ${s.secrets})`);
  out.push("", "## Everything there is to find", "",
    `- **${L.length} flags**, one for every level.`,
    `- **${total("allGems")} gems**: the most in ${most.name.en} (${most.allGems}), the fewest in ${least.name.en} (${least.allGems}).`,
    `- **${total("secrets")} secret places**: three in every level${fewer.length ? `, except level ${fewer.join(", ")}` : ""}.`,
    `- **${Object.keys(JOURNAL_PAGES).length} journal pages** from the lighthouse keeper, in secret places.`,
    "- **4 tools**, each kept for good once found.",
    "- **3 bosses**: the bog toad, the sea monster and the lava giant.",
    "- On the world map, every land changes when it is done: the lighthouse shines, a constellation twinkles over the observatory, the sugar bell swings, the sea monster is gone and the volcano sleeps under a rainbow.",
    "");
  return out.join("\n");
}

if (require.main === module) {
  const text = render();
  if (process.argv.includes("--print")) process.stdout.write(text);
  else {
    fs.writeFileSync(path.join(__dirname, "..", "docs", "statistics.md"), text);
    console.log("docs/statistics.md written");
  }
}
module.exports = { render };
