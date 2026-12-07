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
const ROOM_GAP = 28;
const LEGEND = [
  "# muur/grond   T boomstam   = plank   | ladder   q klimtouw   ^ stekels   W opstijgende lucht   - wolkje (puft weg)   ~ ijs   : diep water",
  "o edelsteen   r/g/b/y sleutels   R/G/B/Y sloten   1-9 gekoppelde deuren   @ start   X uitgang",
  "w kever   v vleermuis   a spinnetje   f kikkertje   m moeraspad   + haakring   * springpaddenstoel   j stuiterdrilletje",
  "? nepmuur   _ geheime holte   % verborgen edelsteen   H hartje   i/I lamp   s lichtschakelaar   k hendel   Z hek   D luik",
  "> vlot of lift   , vaarbaan van een vlot   ; liftschacht   { lopende band naar links   } lopende band naar rechts"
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
  "}": "#4a4f5e"
};
const NO_LABEL = new Set(["#"]);
const LIGHT_TEXT = new Set(["{", "}", "T", "|", "R", "G", "B", "Y", "w", "v", "a", "?", "_", "i", "Z", "W", ":", ">"]);
const GRID_ID = "room-grid";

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
  const roomContentHeight = rooms.reduce((total, [, room]) => total + ROOM_HEADER + room.map.length * CELL + ROOM_GAP, 0);
  const roomEnd = ROOMS_TOP + roomContentHeight;
  const doorLinks = getDoorLinks(level);
  const linksTop = roomEnd + 4;
  const legendTop = linksTop + 40 + doorLinks.length * 22 + 16;
  const height = legendTop + 34 + LEGEND.length * 20 + PAD;
  const parts = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img">`,
    `<title>Plattegrond van level ${levelIndex + 1}: ${esc(level.name)}</title>`,
    `<desc>Alle kamers op schaal, met geheime plekken en verborgen inhoud zichtbaar.</desc>`,
    `<defs><pattern id="${GRID_ID}" width="${CELL}" height="${CELL}" patternUnits="userSpaceOnUse"><path d="M ${CELL} 0 H 0 V ${CELL}" fill="none" stroke="#293140" stroke-width="0.65"/></pattern></defs>`,
    `<rect width="100%" height="100%" fill="#111620"/>`,
    `<g font-family="system-ui, sans-serif" fill="#e9edf4">`,
    `<text x="${PAD}" y="38" font-size="26" font-weight="750">Level ${levelIndex + 1}: ${esc(level.name)}</text>`,
    `<text x="${PAD}" y="64" font-size="14" fill="#adb7c7">Kamers op schaal · geheime ruimtes, verborgen edelstenen en verborgen deuren zijn zichtbaar</text>`
  ];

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

    parts.push(`<text x="${PAD}" y="${roomY + 15}" font-size="16" font-weight="700">${esc(room.name || roomId)} <tspan fill="#adb7c7" font-weight="400">(${esc(roomId)}) · ${esc(details)}</tspan></text>`);
    const mapY = roomY + ROOM_HEADER;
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
    roomY = mapY + roomHeight * CELL + ROOM_GAP;
  }

  parts.push(`<text x="${PAD}" y="${linksTop + 20}" font-size="18" font-weight="700">Deurverbindingen (cijfers zijn alleen mapcodes; niet zichtbaar in het spel)</text>`);
  doorLinks.forEach((link, index) => {
    parts.push(`<text x="${PAD}" y="${linksTop + 44 + index * 22}" font-size="14">${esc(link)}</text>`);
  });
  parts.push(`<text x="${PAD}" y="${legendTop + 18}" font-size="18" font-weight="700">Legenda</text>`);
  LEGEND.forEach((line, index) => {
    parts.push(`<text x="${PAD}" y="${legendTop + 44 + index * 20}" font-size="13">${esc(line)}</text>`);
  });
  parts.push(`</g></svg>`);
  return parts.join("\n");
}

fs.mkdirSync(out, { recursive: true });
LEVELS.forEach((level, index) => {
  const file = path.join(out, `level-${index + 1}.svg`);
  fs.writeFileSync(file, buildSvg(level, index));
  console.log(`Created ${path.relative(root, file)}`);
});
