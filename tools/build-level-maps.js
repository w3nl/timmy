#!/usr/bin/env node
const fs = require("fs");
const path = require("path");

global.T = (english, dutch) => dutch || english;
const { LEVELS } = require("../js/levels.js");

const root = path.join(__dirname, "..");
const out = path.join(root, "docs", "level-maps");
const CELL = 10;
const PAD = 28;
const ROOMS_TOP = 100;
const ROOM_HEADER = 38;
const ROOM_GAP = 36;
const LEGEND = [
  "# muur/grond   T boomstam   = plank   | ladder   q klimtouw   ^ stekels   W opstijgende lucht   - wolkje (puft weg)   ~ ijs   : diep water",
  "o edelsteen   r/g/b/y sleutels   R/G/B/Y sloten   1-9 gekoppelde deuren   @ start   X uitgang",
  "w kever   v vleermuis   a spinnetje   f kikkertje   m moeraspad   + haakring   * springpaddenstoel   j stuiterdrilletje",
  "J kwal   M zeemonster   K lavareus   c rupsje   n robotje   ! ijspegel   L lava   e geiser   V lavaval",
  "u paraplu   h enterhaak   l zaklamp   d duikpak   (gereedschap: Timmy houdt het voorgoed)",
  "? nepmuur   _ geheime holte   % verborgen edelsteen   H hartje   i/I lamp   s lichtschakelaar   k hendel   Z hek   D luik",
  "> vlot of lift   , vaarbaan van een vlot   ; liftschacht   { lopende band naar links   } lopende band naar rechts",
  "Labels: gele kaders = gereedschap, oranje = hendel en wat hij opent, blauw = deuren (met de kamer erachter), roze stippels = geheime plek"
];
const COLORS = {
  "#": "#596474",
  T: "#805736",
  "=": "#b88a4e",
  "-": "#f1ecff",
  "|": "#9a7046",
  q: "#d0a774",
  D: "#79563a",
  "^": "#df6276",
  W: "#83e6d3",
  "~": "#79c4e7",
  o: "#66d9e8",
  r: "#e35d65",
  g: "#65c47b",
  b: "#639fe8",
  y: "#ead15b",
  R: "#873b43",
  G: "#36734a",
  B: "#38568d",
  Y: "#817126",
  X: "#52bd77",
  "@": "#a8d75d",
  w: "#ad784b",
  f: "#7fcf5a",
  m: "#5c8a34",
  v: "#9b82d4",
  a: "#bd78bd",
  "+": "#f0d26c",
  "*": "#74bd69",
  j: "#6bbac4",
  u: "#a9cfef",
  h: "#e2b95f",
  l: "#e8d77b",
  "%": "#f2b844",
  "?": "#71468b",
  _: "#33213f",
  H: "#ed8197",
  i: "#65616c",
  I: "#f0cd62",
  s: "#81b8bb",
  k: "#d0ad60",
  Z: "#6d7789",
  c: "#70b880",
  n: "#93a9c5",
  "!": "#bce4f2",
  ":": "#3b8fd0",
  ">": "#a0673a",
  ",": "#a9d4f0",
  ";": "#d8cbb4",
  "{": "#4a4f5e",
  "}": "#4a4f5e",
  d: "#f08a3c",
  L: "#ff6a1f",
  e: "#d9e4ea",
  V: "#ff9c3a",
  K: "#3b2a2a",
  M: "#3f7f74",
  J: "#e59ad8"
};
const TOOLS = { u: "PARAPLU", h: "ENTERHAAK", l: "ZAKLAMP", d: "DUIKPAK" };
const KEYS = { r: "rode sleutel", g: "groene sleutel", b: "blauwe sleutel", y: "gele sleutel" };
const BOSSES = { m: "MOERASPAD", M: "ZEEMONSTER", K: "LAVAREUS" };
const NO_LABEL = new Set(["#"]);
const LIGHT_TEXT = new Set(["{", "}", "T", "|", "R", "G", "B", "Y", "w", "v", "a", "?", "_", "i", "Z", "W", ":", ">", "K", "M", "L"]);
const GRID_ID = "room-grid";
let PLACED = []; // the label boxes drawn so far in this map
let SVG_W = 1e9; // the width of the map being drawn, so a label never sticks out

function esc(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&apos;"
  })[char]);
}

function getDoorLinks(level) {
  const doors = new Map();
  for (const [roomId, room] of Object.entries(level.rooms)) {
    for (const row of room.map) {
      for (const digit of row) {
        if (!/^[1-9]$/.test(digit)) continue;
        if (!doors.has(digit)) doors.set(digit, []);
        doors.get(digit).push(room.name || roomId);
      }
    }
  }

  return [...doors.entries()]
    .sort(([a], [b]) => Number(a) - Number(b))
    .map(([digit, rooms]) => {
      if (rooms.length !== 2) {
        throw new Error(`Level "${level.name}" has ${rooms.length} doors marked ${digit}; expected 2.`);
      }
      return `${digit}: ${rooms[0]} ↔ ${rooms[1]}`;
    });
}

// secret places as the game counts them: a fake wall (?) and its hollow (_), with the gems or heart lying in it
function secretGroups(map) {
  const at = (x, y) => (map[y] || "")[x];
  const hollowBy = (x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => at(x + a, y + b) === "_");
  const part = (x, y) => at(x, y) === "?" || at(x, y) === "_" || ("oH%".includes(at(x, y) || "#") && hollowBy(x, y));
  const seen = new Set(), groups = [];
  map.forEach((row, y) => [...row].forEach((c, x) => {
    if ((c !== "?" && c !== "_") || seen.has(x + "," + y)) return;
    const cells = [], stack = [[x, y]];
    while (stack.length) {
      const [a, b] = stack.pop(), k = a + "," + b;
      if (seen.has(k) || !part(a, b)) continue;
      seen.add(k); cells.push([a, b]);
      stack.push([a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]);
    }
    groups.push(cells);
  }));
  return groups;
}

// a label in a little coloured box above (or below) a cell, with a ring round the cell itself
function marker(x, y, text, fill, ink, below) {
  const w = Math.max(18, text.length * 5.4 + 8), h = 12;
  const lx = Math.max(4, Math.min(SVG_W - w - 4, Math.round(x + CELL / 2 - w / 2)));
  let ly = below ? y + CELL + 3 : y - h - 3;
  // step further away from the cell while the box would cover another label
  for (let tries = 0; tries < 8 && PLACED.some((b) => lx < b.x + b.w + 2 && b.x < lx + w + 2 && ly < b.y + b.h + 1 && b.y < ly + h + 1); tries++) ly += below ? h + 2 : -(h + 2);
  PLACED.push({ x: lx, y: ly, w, h });
  return `<rect x="${x - 2}" y="${y - 2}" width="${CELL + 4}" height="${CELL + 4}" rx="3" fill="none" stroke="${fill}" stroke-width="1.6"/>` +
    `<line x1="${x + CELL / 2}" y1="${below ? y + CELL + 2 : y - 2}" x2="${x + CELL / 2}" y2="${below ? ly : ly + h}" stroke="${fill}" stroke-width="1"/>` +
    `<rect x="${lx}" y="${ly}" width="${w}" height="${h}" rx="3" fill="${fill}" stroke="#10141c" stroke-width="0.6"/>` +
    `<text x="${lx + w / 2}" y="${ly + h / 2 + 0.4}" fill="${ink}" font-size="8" font-weight="800" text-anchor="middle" dominant-baseline="central">${esc(text)}</text>`;
}

function drawCell(code, x, y, hiddenDoors) {
  const hiddenDoor = hiddenDoors.has(code);
  const fill = hiddenDoor ? "#6d3e72" : (COLORS[code] || "#8791a0");
  const stroke = code === "?" || code === "_" || hiddenDoor ? "#f0a3ed" : "#10141c";
  const dash = code === "?" || code === "_" || hiddenDoor ? ' stroke-dasharray="2 1"' : "";
  const rect = `<rect x="${x}" y="${y}" width="${CELL}" height="${CELL}" fill="${fill}" stroke="${stroke}" stroke-width="0.7"${dash}/>`;
  if (NO_LABEL.has(code)) return rect;
  const textColor = hiddenDoor || LIGHT_TEXT.has(code) ? "#f5f7fb" : "#10141c";
  const text = `<text x="${x + CELL / 2}" y="${y + CELL / 2 + 0.3}" fill="${textColor}" font-size="7.2" font-weight="800" text-anchor="middle" dominant-baseline="central">${esc(code)}</text>`;
  return rect + text;
}

function buildSvg(level, levelIndex) {
  const rooms = Object.entries(level.rooms);
  const maxWidth = Math.max(...rooms.map(([, room]) => Math.max(...room.map.map(row => row.length))));
  const width = PAD * 2 + maxWidth * CELL;
  SVG_W = width;
  PLACED = [];
  const roomContentHeight = rooms.reduce((total, [, room]) => total + ROOM_HEADER + room.map.length * CELL + ROOM_GAP, 0);
  const roomEnd = ROOMS_TOP + roomContentHeight;
  const doorLinks = getDoorLinks(level);
  const linksTop = roomEnd + 4;
  let legendTop = 0, height = 0; // known once the rooms and lists are laid out
  const parts = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    "SVG_OPEN",
    `<title>Plattegrond van level ${levelIndex + 1}: ${esc(level.name)}</title>`,
    `<desc>Alle kamers op schaal, met geheime plekken en verborgen inhoud zichtbaar.</desc>`,
    `<defs><pattern id="${GRID_ID}" width="${CELL}" height="${CELL}" patternUnits="userSpaceOnUse"><path d="M ${CELL} 0 H 0 V ${CELL}" fill="none" stroke="#293140" stroke-width="0.65"/></pattern></defs>`,
    `<rect width="100%" height="100%" fill="#111620"/>`,
    `<g font-family="system-ui, sans-serif" fill="#e9edf4">`,
    `<text x="${PAD}" y="38" font-size="26" font-weight="750">Level ${levelIndex + 1}: ${esc(level.name)}</text>`,
    `<text x="${PAD}" y="64" font-size="14" fill="#adb7c7">Kamers op schaal · geheime plekken (roze stippels), gereedschap, hendels en deuren zijn gemarkeerd; verborgen edelstenen en deuren zijn zichtbaar</text>`
  ];

  const doorRoom = {};
  for (const [roomId, room] of rooms) room.map.forEach((row) => [...row].forEach((c) => { if (/[1-9]/.test(c)) (doorRoom[c] = doorRoom[c] || []).push(room.name || roomId); }));
  const partner = (digit, name) => { const list = doorRoom[digit] || []; return list[0] === name ? list[1] : list[0]; };
  const gates = rooms.filter(([, room]) => room.map.some((row) => /[ZD]/.test(row))).map(([id, room]) => room.name || id);
  const found = { tools: [], levers: [], secrets: [] };
  let secretNo = 0;
  const layout = []; // where each room lies in the drawing, for the print page

  let roomY = ROOMS_TOP;
  for (const [roomId, room] of rooms) {
    const roomWidth = Math.max(...room.map.map(row => row.length));
    const roomHeight = room.map.length;
    const hiddenDoors = new Set((room.hiddenDoors || []).map(String));
    const details = [
      room.theme || "room",
      `${roomWidth} × ${roomHeight}`,
      room.dark ? "donker" : "",
      hiddenDoors.size ? `verborgen deur: ${[...hiddenDoors].join(", ")}` : ""
    ].filter(Boolean).join(" · ");

    parts.push(`<text class="room-title" x="${PAD}" y="${roomY + 15}" font-size="16" font-weight="700">${esc(room.name || roomId)} <tspan fill="#adb7c7" font-weight="400">(${esc(roomId)}) · ${esc(details)}</tspan></text>`);
    const mapY = roomY + ROOM_HEADER;
    layout.push({ id: roomId, name: room.name || roomId, details, y: mapY, cols: roomWidth, rows: roomHeight });
    parts.push(`<rect x="${PAD}" y="${mapY}" width="${roomWidth * CELL}" height="${roomHeight * CELL}" fill="#171e2a" stroke="#647084" stroke-width="1.2"/>`);
    parts.push(`<rect x="${PAD}" y="${mapY}" width="${roomWidth * CELL}" height="${roomHeight * CELL}" fill="url(#${GRID_ID})"/>`);
    for (let rowIndex = 0; rowIndex < roomHeight; rowIndex++) {
      const row = room.map[rowIndex].padEnd(roomWidth, " ");
      for (let column = 0; column < roomWidth; column++) {
        const code = row[column];
        if (code === " ") continue;
        parts.push(drawCell(code, PAD + column * CELL, mapY + rowIndex * CELL, hiddenDoors));
      }
    }
    // secret places: a dashed pink frame round each, with its number
    const name = room.name || roomId;
    for (const cells of secretGroups(room.map)) {
      secretNo++;
      const xs = cells.map(([x]) => x), ys = cells.map(([, y]) => y);
      const x0 = PAD + Math.min(...xs) * CELL - 3, y0 = mapY + Math.min(...ys) * CELL - 3;
      const w = (Math.max(...xs) - Math.min(...xs) + 1) * CELL + 6, h = (Math.max(...ys) - Math.min(...ys) + 1) * CELL + 6;
      const label = `GEHEIM ${secretNo}`, lw = label.length * 5.4 + 8;
      parts.push(`<rect x="${x0}" y="${y0}" width="${w}" height="${h}" rx="4" fill="#f0a3ed" fill-opacity="0.12" stroke="#ff7ef2" stroke-width="1.6" stroke-dasharray="4 2"/>`);
      parts.push(`<rect x="${x0}" y="${y0 + h + 2}" width="${lw}" height="12" rx="3" fill="#ff7ef2" stroke="#10141c" stroke-width="0.6"/><text x="${x0 + lw / 2}" y="${y0 + h + 8.4}" fill="#2a0f2a" font-size="8" font-weight="800" text-anchor="middle" dominant-baseline="central">✨ ${label}</text>`);
      const gems = cells.filter(([x, y]) => room.map[y][x] === "o").length, heart = cells.some(([x, y]) => room.map[y][x] === "H");
      found.secrets.push(`${secretNo}: ${name}, bij kolom ${Math.min(...xs)}, rij ${Math.min(...ys)}${gems ? ` · ${gems} edelstenen` : ""}${heart ? " · een hartje" : ""}`);
    }
    // labels for what matters: tools, levers, gates, doors, start, exit, keys and bosses
    for (let rowIndex = 0; rowIndex < roomHeight; rowIndex++) {
      [...room.map[rowIndex]].forEach((code, column) => {
        const x = PAD + column * CELL, y = mapY + rowIndex * CELL, below = rowIndex < 3;
        if (TOOLS[code]) { parts.push(marker(x, y, TOOLS[code], "#ffd84d", "#2b2200", below)); found.tools.push(`${TOOLS[code].toLowerCase()}: ${name}, kolom ${column}, rij ${rowIndex}`); }
        else if (code === "k") { parts.push(marker(x, y, "HENDEL", "#ff9f43", "#2b1400", below)); found.levers.push(`${name}, kolom ${column}, rij ${rowIndex} → opent de hekken en luiken in ${gates.join(", ") || "–"}`); }
        else if (code === "Z" || code === "D") { if ((room.map[rowIndex - 1] || "")[column] !== code && (room.map[rowIndex] || "")[column - 1] !== code) parts.push(marker(x, y, code === "Z" ? "HEK" : "LUIK", "#c9d2df", "#10141c", below)); }
        else if (/[1-9]/.test(code)) parts.push(marker(x, y, `${hiddenDoors.has(code) ? "verborgen " : ""}deur ${code} → ${partner(code, name)}`, hiddenDoors.has(code) ? "#d38bff" : "#7cc4ff", "#0b1a2a", below));
        else if (code === "@") parts.push(marker(x, y, "START", "#a8d75d", "#142400", below));
        else if (code === "X") parts.push(marker(x, y, "UITGANG", "#52bd77", "#05200f", below));
        else if (KEYS[code]) parts.push(marker(x, y, KEYS[code], COLORS[code], "#10141c", below));
        else if (BOSSES[code]) parts.push(marker(x, y, BOSSES[code], "#ff6a6a", "#2a0000", below));
      });
    }
    roomY = mapY + roomHeight * CELL + ROOM_GAP;
  }

  const summary = [
    ["Gereedschap", found.tools.length ? found.tools : ["geen (dit level heeft geen gereedschap nodig)"]],
    ["Hendels", found.levers.length ? found.levers : ["geen"]],
    ["Geheime plekken (in het spel zien ze eruit als gewone muur, met hooguit een klein scheurtje)", found.secrets]
  ];
  let sy = linksTop;
  for (const [head, lines] of summary) {
    parts.push(`<text x="${PAD}" y="${sy + 20}" font-size="18" font-weight="700">${esc(head)}</text>`);
    lines.forEach((line, index) => parts.push(`<text x="${PAD}" y="${sy + 44 + index * 22}" font-size="14">${esc(line)}</text>`));
    sy += 40 + lines.length * 22 + 12;
  }
  parts.push(`<text x="${PAD}" y="${sy + 20}" font-size="18" font-weight="700">Deurverbindingen (cijfers zijn alleen mapcodes; niet zichtbaar in het spel)</text>`);
  doorLinks.forEach((link, index) => {
    parts.push(`<text x="${PAD}" y="${sy + 44 + index * 22}" font-size="14">${esc(link)}</text>`);
  });
  legendTop = sy + 40 + doorLinks.length * 22 + 16;
  height = legendTop + 34 + LEGEND.length * 20 + PAD;
  parts[1] = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img">`;
  parts.push(`<text x="${PAD}" y="${legendTop + 18}" font-size="18" font-weight="700">Legenda</text>`);
  LEGEND.forEach((line, index) => {
    parts.push(`<text x="${PAD}" y="${legendTop + 44 + index * 20}" font-size="13">${esc(line)}</text>`);
  });
  parts.push(`</g></svg>`);
  return { svg: parts.join("\n"), body: parts.slice(4, -1).join("\n") + "\n</g>", width, height, layout, summary, doorLinks };
}

// A page to print: an overview of the whole level on the first page, then every room in pieces of at most
// PRINT_COLS × PRINT_ROWS tiles, all at one scale that fits landscape A4, as many on a page as fit (a piece is never cut),
// on white paper; then the lists and the legend. The drawing is in the page once and every piece shows part of it.
const PRINT_COLS = 90, PRINT_ROWS = 52, PRINT_OVERLAP = 2, PRINT_MARGIN = 34, PRINT_SIDE = 70; // room round a piece for its labels
function pieces(count, max) { // split count tiles into equal pieces of at most max, overlap included, overlapping a little
  if (count <= max) return [[0, count]];
  const n = Math.ceil((count - PRINT_OVERLAP) / (max - PRINT_OVERLAP)); // n pieces of max cover n·max − (n−1)·overlap tiles
  const size = Math.ceil((count + (n - 1) * PRINT_OVERLAP) / n), out = [];
  for (let i = 0; i < n; i++) {
    const start = i * (size - PRINT_OVERLAP);
    out.push([start, Math.min(count, start + size)]);
  }
  return out;
}
function buildPrint(level, levelIndex, map) {
  const title = `Level ${levelIndex + 1}: ${esc(level.name)}`, full = PRINT_COLS * CELL + PRINT_SIDE * 2;
  const html = [
    `<!doctype html>`,
    `<html lang="nl"><head><meta charset="utf-8"><title>${title} – om te printen</title>`,
    `<style>`,
    `@page { size: A4 landscape; margin: 10mm; }`,
    `* { box-sizing: border-box; }`,
    `body { margin: 0 auto; max-width: 277mm; padding: 6mm 0; font: 11pt system-ui, sans-serif; color: #10141c; background: #fff; }`,
    `h1 { font-size: 18pt; margin: 0 0 2mm; } h2 { font-size: 12pt; margin: 0 0 2mm; } h3 { font-size: 11pt; margin: 4mm 0 1mm; }`,
    `.hint { color: #555; margin: 0 0 4mm; } .hint kbd { border: 1px solid #999; border-radius: 3px; padding: 0 3px; }`,
    `.piece { break-inside: avoid; page-break-inside: avoid; margin-bottom: 5mm; } .overview { break-after: page; page-break-after: always; }`,
    `.piece svg { display: block; height: auto; max-height: 178mm; margin: 0 auto 0 0; }`,
    `.lists { break-before: page; } .lists ul { margin: 0; padding-left: 5mm; } .legend li { list-style: none; margin-left: -5mm; font-family: ui-monospace, monospace; font-size: 9pt; white-space: pre-wrap; }`,
    `.room-title { display: none; }`,
    // white paper: the dark background, rooms and grid of the screen version turn light, the rest keeps its colours
    `rect[fill="#111620"] { fill: #fff; } rect[fill="#171e2a"] { fill: #fff; } #${GRID_ID} path { stroke: #d6dbe3; }`,
    `@media print { .hint { display: none; } body { padding: 0; } }`,
    `</style></head><body>`,
    `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><g id="map">${map.body}</g></defs></svg>`,
    `<section class="piece overview"><h1>${title}</h1>`,
    `<p class="hint">Druk op <kbd>Ctrl</kbd>+<kbd>P</kbd> (of <kbd>⌘</kbd>+<kbd>P</kbd>) om te printen: liggend A4, elke kamer in stukken op dezelfde schaal, niets wordt afgesneden. Het eerste blad is een overzicht van het hele level.</p>`,
    `<svg viewBox="0 ${ROOMS_TOP - 10} ${map.width} ${map.layout.at(-1).y + map.layout.at(-1).rows * CELL + 20 - ROOMS_TOP}" width="100%" role="img" aria-label="Overzicht"><use href="#map"/></svg></section>`
  ];
  for (const room of map.layout) {
    const across = pieces(room.cols, PRINT_COLS), down = pieces(room.rows, PRINT_ROWS), total = across.length * down.length;
    let no = 0;
    for (const [r0, r1] of down) for (const [c0, c1] of across) {
      no++;
      const x = PAD + c0 * CELL - PRINT_SIDE, y = room.y + r0 * CELL - PRINT_MARGIN, w = (c1 - c0) * CELL + PRINT_SIDE * 2, h = (r1 - r0) * CELL + PRINT_MARGIN * 2;
      const part = total > 1 ? ` · deel ${no} van ${total} (kolom ${c0}–${c1 - 1}, rij ${r0}–${r1 - 1})` : "";
      html.push(`<section class="piece"><h2>${esc(room.name)} <small>(${esc(room.id)}) · ${esc(room.details)}${part}</small></h2>`,
        `<svg viewBox="${x} ${y} ${w} ${h}" style="width:${(w / full * 100).toFixed(2)}%" role="img" aria-label="${esc(room.name)}"><use href="#map"/></svg></section>`);
    }
  }
  html.push(`<section class="lists"><h2>${title}</h2>`);
  for (const [head, lines] of map.summary) html.push(`<h3>${esc(head)}</h3><ul>${lines.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>`);
  html.push(`<h3>Deurverbindingen</h3><ul>${map.doorLinks.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>`);
  html.push(`<h3>Legenda</h3><ul class="legend">${LEGEND.map((l) => `<li>${esc(l)}</li>`).join("")}</ul></section>`);
  html.push(`</body></html>`, "");
  return html.join("\n");
}

fs.mkdirSync(out, { recursive: true });
LEVELS.forEach((level, index) => {
  const file = path.join(out, `level-${index + 1}.svg`), print = path.join(out, `level-${index + 1}-print.html`);
  const map = buildSvg(level, index);
  fs.writeFileSync(file, map.svg);
  fs.writeFileSync(print, buildPrint(level, index, map));
  console.log(`Created ${path.relative(root, file)} and ${path.basename(print)}`);
});
