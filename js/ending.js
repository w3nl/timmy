// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Timmy: the end scene, after the lava giant. Played by the film player of js/intro.js (mode "intro"), about 42 seconds:
//   1. the crater: the giant cools to stone, its cracks stop glowing, steam rises;
//   2. the volcano from outside: the smoke thins to a little white cloud, the sky clears, a rainbow;
//   3. the way home: the sea monster, happy in the cool water, carries Timmy across the sea;
//   4. the lands at peace: the star map over the observatory, the sugar bell, the mill;
//   5. evening in Sunny Bay: the lighthouse shines, the keeper waves, fireworks;
//   6. home: Timmy sits on the bench in front of his house, watches the beam and falls asleep. "The End", with the maker's credit below it.
// Then the score card (`showEndScore()`): what he found of everything there is. It plays every time level 24 is
// finished (`finishLevel` in main.js) and again with *🎬 The end* at Timmy's home on the map once the volcano sleeps.

const ENDING_LEN = 2520;
const ENDING_LINES = [
  [30, 350, T("With a last rumble, the lava giant turned to stone. The volcano fell quiet.", "Met een laatste gerommel werd de lavareus weer steen. De vulkaan werd stil.")],
  [390, 720, T("The smoke thinned to a little white cloud, and a rainbow rose over the isles.", "De rook werd een klein wit wolkje, en boven de eilanden verscheen een regenboog.")],
  [760, 1200, T("The sea monster, happy in the cool water again, carried Timmy home across the sea.", "Het zeemonster, weer blij in het koele water, bracht Timmy over de zee naar huis.")],
  [1240, 1680, T("Everywhere he passed, the lands were at peace again.", "Overal waar hij langskwam, was het weer rustig in het land.")],
  [1720, 2040, T("That evening the lighthouse shone over every land, and the keeper waved from the top.", "Die avond scheen de vuurtoren over elk land, en de wachter zwaaide van bovenaf.")],
  [2080, 2270, T("Timmy was home. He watched the beam sweep over the sea… and fell asleep.", "Timmy was thuis. Hij keek naar de lichtbundel boven de zee… en viel in slaap.")],
  [2290, 2500, T("The End<small>A game by Pieter Wigboldus</small>", "Einde<small>Een spel van Pieter Wigboldus</small>"), true]
];
if (typeof FILMS !== "undefined") FILMS.ending = { len: ENDING_LEN, lines: ENDING_LINES, draw: (t, vw, vh) => endingScenes(t, vw, vh), sound: (t) => endingSounds(t),
  music: (t) => t < 760 ? "filmCalm" : t < 1700 ? "filmDawn" : t < 2070 ? "filmHome" : "filmNight" }; // MUSIC_THEMES in js/music.js

function openEnding(then) { openFilm("ending", then); }

// the score: what Timmy found of everything there is
function endScore() {
  let flags = 0, gems = 0, gemsAll = 0, secrets = 0, secretsAll = 0;
  LEVELS.forEach((_, i) => {
    const b = save.best[i], tot = levelTotals(i);
    gemsAll += tot.gems; secretsAll += tot.secrets;
    if (!b) return;
    flags++; gems += Math.min(b.gems || 0, tot.gems); secrets += Math.min(b.secrets || 0, tot.secrets);
  });
  const pagesAll = typeof journalPages !== "undefined" && journalPages ? Object.keys(journalPages).length : 0;
  const pages = pagesAll ? (save.journal || []).filter((id) => Object.hasOwn(journalPages, id)).length : 0;
  return { flags, flagsAll: LEVELS.length, gems, gemsAll, secrets, secretsAll, pages, pagesAll };
}
// the total so far on one line, shown at Timmy's home on the world map
function scoreLine() {
  const s = endScore();
  return `🚩 ${s.flags}/${s.flagsAll} ${T("levels", "levels")} · 💎 ${s.gems}/${s.gemsAll} ${T("gems", "edelstenen")} · ✨ ${s.secrets}/${s.secretsAll} ${T("secret places", "geheime plekken")}` +
    (s.pagesAll ? ` · 📜 ${s.pages}/${s.pagesAll} ${T("journal pages", "dagboekbladzijden")}` : "");
}
function showEndScore(after) {
  const s = endScore(), all = s.flags === s.flagsAll && s.gems === s.gemsAll && s.secrets === s.secretsAll && s.pages === s.pagesAll;
  setScreen("card");
  showCard(T("The End", "Einde"),
    `🚩 ${s.flags}/${s.flagsAll} ${T("levels", "levels")}<br>💎 ${s.gems}/${s.gemsAll} ${T("gems", "edelstenen")}<br>✨ ${s.secrets}/${s.secretsAll} ${T("secret places", "geheime plekken")}` +
    (s.pagesAll ? `<br>📜 ${s.pages}/${s.pagesAll} ${T("journal pages", "dagboekbladzijden")}` : "") +
    "<br><br>" + (all ? T("You found everything! 🏆 Thank you for playing.", "Je hebt alles gevonden! 🏆 Bedankt voor het spelen.")
      : T("Thank you for playing! There is still more to find in the lands.", "Bedankt voor het spelen! In de landen valt nog meer te vinden.")),
    [[T("▶ Keep playing", "▶ Verder spelen"), after], [T("🎬 Watch again", "🎬 Nog eens kijken"), () => openEnding(() => showEndScore(after))]]);
}

function endingSounds(t) {
  if (t === 5) hiss(2.2, 120, 0.2, "effects", 0, 0.8); // the last rumble
  if (t > 120 && t < 360 && t % 50 === 0) hiss(1, 1600, 0.03, "effects", 0, 0.5); // steam
  if (t === 520) [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.3, "triangle", 0.035, 0, i * 0.18)); // the rainbow
  if (t > 740 && t < 1220 && t % 140 === 0) hiss(1.6, 500, 0.04, "effects", 0, 0.7); // the sea
  if (t === 1400 || t === 1440 || t === 1480) tone(t === 1440 ? 988 : 1319, 0.8, "sine", 0.05); // the sugar bell
  if (t > 1760 && t < 2040 && t % 70 === 30) { hiss(0.5, 900, 0.05, "effects", 0, 0.6); tone(300 + (t % 200), 0.2, "sine", 0.02, 600); } // fireworks
  if (t === 2290) [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i === 5 ? 0.6 : 0.2, "triangle", 0.05, 0, i * 0.16));
}

function endingScenes(t, vw, vh) {
  if (t < 370) endCrater(t, vw, vh);
  else if (t < 740) endVolcano(t, vw, vh);
  else if (t < 1220) endSea(t, vw, vh);
  else if (t < 1700) endLands(t, vw, vh);
  else if (t < 2060) endBay(t, vw, vh);
  else endHome(t, vw, vh);
  let dark = 0;
  if (t < 30) dark = 1 - t / 30;
  for (const b of [370, 740, 1220, 1380, 1540, 1700, 2060]) if (Math.abs(t - b) < 18) dark = Math.max(dark, 1 - Math.abs(t - b) / 18);
  if (t > 2460) dark = (t - 2460) / 60;
  if (dark > 0) { g.fillStyle = `rgba(8,6,16,${clamp01(dark)})`; g.fillRect(0, 0, vw, vh); }
}

// 1. the crater: the giant kneels and cools to stone, the lava lake crusts over, steam rises
function endCrater(t, vw, vh) {
  const gy = Math.round(vh * 0.74), cool = clamp01(t / 200), hot = 1 - cool;
  if (t < 40) g.translate(Math.round(Math.sin(t * 2.3) * (40 - t) / 8), 0); // the last rumble
  // the sky through the crater's mouth: red smoke, cooling to a dusk with the first stars
  filmSky(vw, gy, [mixHex("#2a0c0a", "#121828", cool), mixHex("#5a1a10", "#2a2a44", cool), mixHex("#c04a1a", "#5a4250", cool)]);
  filmStars(vw, gy * 0.35, t, 30, 50, clamp01((cool - 0.5) * 2) * 0.8);
  for (let i = 0; i < 6; i++) filmCloud(wrapX(hash(i, 51) * vw + t * (0.15 + i * 0.03), vw + 160) - 80, 18 + i * 14, 2 + hash(i, 52) * 1.5, mixCol("#7a3424", "#6a6278", cool), mixCol("#3a1610", "#3a3650", cool), 0.85);
  // the far crater wall, its glowing veins going dark
  filmHills(vw, gy - 34, 46, mixHex("#3a1814", "#2a2632", cool), 21, 0, gy, 1.5);
  filmHills(vw, gy - 14, 26, mixHex("#2a1210", "#201e26", cool), 23, 40, gy);
  if (hot > 0) { g.strokeStyle = `rgba(255,120,40,${0.7 * hot})`; g.lineWidth = 1; for (let i = 0; i < 8; i++) { const x = vw * (0.2 + i * 0.09); g.beginPath(); g.moveTo(x, hillY(x, gy - 34, 46, 21) + 4); g.lineTo(x + 6, gy - 30); g.lineTo(x + 2, gy - 18); g.stroke(); } }
  // the lava lake: it glows, bubbles, and crusts over plate by plate
  const lx0 = vw * 0.12, lx1 = vw * 0.88, ly = gy - 12;
  g.fillStyle = `rgba(255,110,30,${0.35 * hot})`; g.fillRect(0, gy - 70, vw, 70); // its glow on the air
  g.fillStyle = filmGrad(ly, gy, [mixHex("#ffd84a", "#4a2c28", cool), mixHex("#ff6a1a", "#2a1e20", cool)]); g.fillRect(lx0, ly, lx1 - lx0, 12);
  for (let i = 0; i < 16; i++) { // crust plates
    if (cool < hash(i, 53) * 0.9) continue;
    const x = lerp(lx0, lx1, (i + 0.5) / 16) + (hash(i, 54) - 0.5) * 10;
    g.fillStyle = "#2a2024"; g.beginPath(); g.ellipse(x, ly + 5, 12 + hash(i, 55) * 8, 3.5, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = `rgba(255,140,50,${0.8 * hot})`; g.lineWidth = 1; g.stroke();
  }
  if (hot > 0.15) for (let i = 0; i < 6; i++) { const p = ((t + i * 17) % 40) / 40, x = lerp(lx0, lx1, hash(i, 56)); g.strokeStyle = `rgba(255,230,140,${(1 - p) * hot})`; g.lineWidth = 1; g.beginPath(); g.arc(x, ly + 3, 1 + p * 4, Math.PI, 0); g.stroke(); }
  // the near crater walls, rocky, with veins that cool
  const wall = (pts, col, lite) => {
    g.fillStyle = col; g.beginPath(); pts.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.closePath(); g.fill();
    g.strokeStyle = lite; g.lineWidth = 2; g.beginPath(); pts.slice(1, -2).forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.stroke();
  };
  wall([[-20, -10], [vw * 0.2, -10], [vw * 0.13, gy * 0.3], [vw * 0.19, gy * 0.55], [vw * 0.14, gy * 0.8], [vw * 0.22, gy + 2], [-20, gy + 2]], mixCol("#2a1a1c", "#24202a", cool), mixCol("#6a2a1a", "#3a3440", cool));
  wall([[vw + 20, -10], [vw * 0.82, -10], [vw * 0.88, gy * 0.25], [vw * 0.84, gy * 0.5], [vw * 0.9, gy * 0.75], [vw * 0.79, gy + 2], [vw + 20, gy + 2]], mixCol("#2a1a1c", "#24202a", cool), mixCol("#6a2a1a", "#3a3440", cool));
  if (hot > 0) { g.strokeStyle = `rgba(255,140,40,${hot})`; g.lineWidth = 1.5; g.beginPath(); g.moveTo(vw * 0.06, gy * 0.2); g.lineTo(vw * 0.1, gy * 0.45); g.lineTo(vw * 0.07, gy * 0.7); g.moveTo(vw * 0.93, gy * 0.3); g.lineTo(vw * 0.9, gy * 0.55); g.lineTo(vw * 0.94, gy * 0.8); g.stroke(); }
  // the floor: dark basalt with glowing cracks, pebbles
  g.fillStyle = filmGrad(gy, vh, ["#2a2226", "#141012"]); g.fillRect(-20, gy, vw + 40, vh - gy);
  g.fillStyle = "#3e3438"; g.fillRect(-20, gy, vw + 40, 3);
  for (let i = 0; i < 30; i++) { g.fillStyle = i % 2 ? "#3a3034" : "#1e1a1c"; g.fillRect(Math.round(hash(i, 57) * vw), gy + 6 + Math.round(hash(i, 58) * (vh - gy - 8)), 3 + (i % 3), 2); }
  if (hot > 0) { g.strokeStyle = `rgba(255,120,30,${0.9 * hot})`; g.lineWidth = 1; g.beginPath(); for (const x of [0.32, 0.45, 0.7, 0.82]) { g.moveTo(vw * x, gy + 3); g.lineTo(vw * x + 8, gy + 12); g.lineTo(vw * x + 2, gy + 22); } g.stroke(); }
  // embers floating up, fewer and fewer
  for (let i = 0; i < 36; i++) {
    if (hash(i, 59) > hot * 1.2) continue;
    const p = ((t * (0.4 + hash(i, 60) * 0.5) + i * 23) % 200) / 200, x = vw * (0.15 + hash(i, 61) * 0.7) + Math.sin(t / 20 + i) * 8;
    g.fillStyle = (t + i) % 8 < 4 ? "#ffd060" : "#ff7a2a"; g.globalAlpha = 1 - p; g.fillRect(Math.round(x), Math.round(gy - 6 - p * gy * 0.8), 2, 2);
  }
  g.globalAlpha = 1;
  for (const [x, w, h] of [[0.04, 34, 26], [0.1, 20, 14], [0.92, 40, 30], [0.85, 18, 12], [0.44, 14, 8]]) { // boulders in front
    const bx = vw * x, by = gy + 10 + h * 0.3;
    g.beginPath(); g.moveTo(bx - w / 2, by); g.lineTo(bx - w * 0.4, by - h * 0.7); g.lineTo(bx - w * 0.1, by - h); g.lineTo(bx + w * 0.3, by - h * 0.85); g.lineTo(bx + w / 2, by); g.closePath(); outlined(g, "#2e2628", 1.5);
    g.fillStyle = "#463a3e"; g.beginPath(); g.moveTo(bx - w * 0.4, by - h * 0.7); g.lineTo(bx - w * 0.1, by - h); g.lineTo(bx, by - h * 0.5); g.lineTo(bx - w * 0.35, by - h * 0.3); g.fill();
    if (hot > 0) { g.fillStyle = `rgba(255,140,50,${0.5 * hot})`; g.fillRect(Math.round(bx + w * 0.1), Math.round(by - h * 0.5), 1, Math.round(h * 0.4)); }
  }
  const e = { state: "cool", wait: Math.min(60, t / 3), kneel: 1, w: GIANT.w, h: GIANT.h, dir: -1, t, flinch: 0, throwT: 0, hp: 0 };
  const gx = Math.round(vw * 0.58 - GIANT.w / 2);
  g.fillStyle = "rgba(0,0,0,.35)"; g.beginPath(); g.ellipse(vw * 0.58, gy + 2, 60, 6, 0, 0, Math.PI * 2); g.fill();
  drawGiant(e, gx, gy - GIANT.h, t);
  for (let i = 0; i < 10; i++) { // steam rising from the stone
    if (t < 80) break;
    const p = ((t - 80 + i * 19) % 170) / 170, x = vw * 0.58 + (i - 5) * 11 + Math.sin(t / 20 + i) * 6 + p * 10, y = gy - 100 - p * 120;
    g.fillStyle = `rgba(232,232,240,${0.4 * (1 - p) * clamp01((t - 80) / 60)})`; fDisc(x, y, 6 + p * 16);
    g.fillStyle = `rgba(255,255,255,${0.3 * (1 - p) * clamp01((t - 80) / 60)})`; fDisc(x - 2, y - 3, 3 + p * 9);
  }
  filmGlow(vw * 0.26, gy - 20, 40, "#ff8a3a", 0.35 * hot + 0.1);
  introTimmy(Math.round(vw * 0.26), gy, 1, false, t);
}

// 2. the volcano from outside: the smoke thins, the sky clears, the sun breaks through, a rainbow
function endVolcano(t, vw, vh) {
  const k = t - 370, clear = clamp01(k / 230), y0 = Math.round(vh * 0.66), cx = vw / 2;
  filmSky(vw, y0, [mixHex("#4a444c", "#3a8ae0", clear), mixHex("#6a6268", "#7cbcf0", clear), mixHex("#9a9088", "#d8eef8", clear)]);
  filmSun(vw * 0.82, vh * 0.16, 12, "#fff8d8", "#ffe8a0", clear);
  filmRays(vw * 0.82, vh * 0.16, vh * 0.8, 12, t, "#fff4c0", 0.12 * clamp01((clear - 0.3) * 2));
  for (let i = 0; i < 7; i++) { // the grey clouds whiten and drift apart
    const side = i % 2 ? 1 : -1, x = cx + side * (40 + i * 40 + k * 0.25 * (1 + i * 0.2));
    filmCloud(x, 24 + hash(i, 62) * y0 * 0.4, 2 + hash(i, 63) * 1.5, mixCol("#7a7278", "#ffffff", clear), mixCol("#4a444c", "#c8dcf0", clear), 1 - clear * 0.3);
  }
  const bow = clamp01((k - 150) / 150);
  if (bow > 0) {
    const r0 = vh * 0.54;
    filmGlow(cx, y0 + 10, r0 * 0.9, "#ffffff", 0.12 * bow);
    ["#ff4a4a", "#ff9a3a", "#ffe04a", "#5ad05a", "#4aa0ff", "#6a5ae8", "#b05ae0"].forEach((c, i) => {
      g.globalAlpha = bow * 0.55; g.strokeStyle = c; g.lineWidth = 3.4; g.beginPath(); g.arc(cx, y0 + 10, r0 - i * 3.2, Math.PI, 0); g.stroke();
    });
    g.globalAlpha = 1;
  }
  filmHills(vw, y0 + 1, 8, mixHex("#7a8090", "#8ab0d0", clear), 30, 0, y0 + 2, 1.5);
  filmSea(vw, y0, vh, mixHex("#4a6a80", "#2a88d0", clear), mixHex("#2a3a4a", "#155aa0", clear), t, "#e0f4ff", 0.2, 0);
  filmShimmer(vw * 0.82, y0, vh, 26, "#fff4c0", t, clear * 0.7);
  // the island: surf, a black beach, a belt of jungle and the volcano in the middle
  for (let i = 0; i < 14; i++) { const p = (t / 60 + i * 0.29) % 1, x = cx + (i / 13 - 0.5) * vw * 0.78; g.fillStyle = `rgba(240,250,255,${0.7 * (1 - p)})`; g.beginPath(); g.ellipse(x, y0 + 6 + p * 3, 8 + p * 8, 1.5, 0, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = "#2a2628"; g.beginPath(); g.ellipse(cx, y0 + 5, vw * 0.38, 12, 0, Math.PI, 0); g.fill();
  g.fillStyle = "#3e383a"; g.beginPath(); g.ellipse(cx, y0 + 5, vw * 0.38, 12, 0, Math.PI, Math.PI * 1.25); g.lineTo(cx, y0 + 5); g.fill();
  // the volcano, with curved flanks, ridges and old lava streams cooling
  const vt = y0 - 104, vb = y0 - 4;
  g.fillStyle = "#4a4250"; g.beginPath(); g.moveTo(cx - 130, vb); g.quadraticCurveTo(cx - 50, vb - 30, cx - 22, vt); g.lineTo(cx + 22, vt); g.quadraticCurveTo(cx + 50, vb - 30, cx + 130, vb); g.closePath(); g.fill();
  g.fillStyle = "#6a6070"; g.beginPath(); g.moveTo(cx - 130, vb); g.quadraticCurveTo(cx - 50, vb - 30, cx - 22, vt); g.lineTo(cx - 6, vt); g.quadraticCurveTo(cx - 30, vb - 40, cx - 60, vb); g.closePath(); g.fill();
  g.fillStyle = "#3a3440"; g.beginPath(); g.moveTo(cx + 22, vt); g.quadraticCurveTo(cx + 50, vb - 30, cx + 130, vb); g.lineTo(cx + 60, vb); g.quadraticCurveTo(cx + 26, vb - 40, cx + 12, vt); g.closePath(); g.fill();
  g.strokeStyle = "#5a5262"; g.lineWidth = 1; for (const dx of [-14, -4, 8]) { g.beginPath(); g.moveTo(cx + dx, vt + 4); g.quadraticCurveTo(cx + dx * 3, vb - 40, cx + dx * 6, vb - 6); g.stroke(); }
  const lava = mixCol("#ff7a2a", "#2e2a30", clear);
  g.strokeStyle = lava; g.lineWidth = 3; g.beginPath(); g.moveTo(cx + 8, vt + 2); g.quadraticCurveTo(cx + 30, vb - 50, cx + 22, vb - 30); g.quadraticCurveTo(cx + 14, vb - 14, cx + 40, vb - 4); g.stroke();
  g.beginPath(); g.moveTo(cx - 10, vt + 2); g.quadraticCurveTo(cx - 26, vb - 56, cx - 44, vb - 10); g.stroke();
  if (clear < 1) { g.strokeStyle = `rgba(255,200,80,${0.6 * (1 - clear)})`; g.lineWidth = 1; g.stroke(); }
  g.fillStyle = OL; g.beginPath(); g.ellipse(cx, vt + 1, 23, 4, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = mixCol("#ff8a3a", "#3a3440", clear); g.beginPath(); g.ellipse(cx, vt + 1, 19, 2.5, 0, 0, Math.PI * 2); g.fill();
  if (clear < 1) filmGlow(cx, vt, 30, "#ff8a3a", 0.5 * (1 - clear));
  for (let i = 0; i < 12; i++) { // the smoke, thinner and whiter, then one little cloud
    const p = ((t * 0.5 + i * 12) % 140) / 140, thick = 1 - clear * 0.85, x = cx + p * 34 * thick + Math.sin(i + t / 40) * 4, y = vt - 6 - p * 110 * thick, r = (5 + p * 18) * thick;
    g.fillStyle = rgbaHex(mixHex("#4a4650", "#ffffff", clear), 0.75 * (1 - p) * thick); fDisc(x, y, r);
    g.fillStyle = rgbaHex(mixHex("#7a7680", "#ffffff", clear), 0.6 * (1 - p) * thick); fDisc(x - r * 0.3, y - r * 0.3, r * 0.6);
  }
  if (clear > 0.6) filmCloud(cx + 26, vt - 30, 0.9, "#ffffff", "#d8e8f8", (clear - 0.6) * 2.5);
  // the jungle round its foot, palms in front
  g.save(); g.beginPath(); g.ellipse(cx, y0 + 6, vw * 0.36, 44, 0, Math.PI, 0); g.clip();
  filmHills(vw, y0 + 1, 24, OL, 150, 0, y0 + 12, 5);
  filmHills(vw, y0 + 2, 23, "#1f6a32", 150, 0, y0 + 12, 5);
  filmHills(vw, y0 + 5, 15, "#2e7e3a", 152, 40, y0 + 12, 4);
  filmHills(vw, y0 + 10, 6, "#46a046", 154, 90, y0 + 12, 3);
  for (let i = 0; i < 16; i++) { const x = cx + (hash(i, 155) - 0.5) * vw * 0.6, y = y0 - 4 + hash(i, 156) * 10; g.fillStyle = i % 3 ? "#5ab84e" : "#ff6a8a"; g.fillRect(Math.round(x), Math.round(y), i % 3 ? 3 : 2, 2); }
  g.restore();
  for (const [px, s, lean] of [[-200, 1.1, -1], [-150, 0.9, 1], [130, 1, -1], [175, 1.2, 1], [215, 0.85, 1]]) if (Math.abs(px) < vw * 0.4) filmPalm(cx + px, y0 + 2, s, t, lean);
  if (clear > 0.5) for (let i = 0; i < 4; i++) filmBird(wrapX(cx - 160 + i * 30 + k * 0.4, vw + 60) - 30, vh * 0.3 + Math.sin(t / 25 + i) * 6 + (i % 2) * 8, 1, t + i * 9, "#2a3450");
}

// 3. the way home on the sea monster's back
function endSea(t, vw, vh) {
  const k = t - 740, y0 = Math.round(vh * 0.56);
  filmSky(vw, y0, ["#3a8ae0", "#7ec0f0", "#e0f2fc"]);
  filmSun(vw * 0.82, vh * 0.14, 13, "#fff8d8", "#ffe8a0");
  for (let i = 0; i < 6; i++) filmCloud(wrapX(hash(i, 70) * (vw + 200) - k * (0.08 + i * 0.03), vw + 200) - 100, 20 + hash(i, 71) * y0 * 0.45, 1.2 + hash(i, 72) * 1.3, "#ffffff", "#c8dcf0");
  // far away: the isles behind (with their little white cloud), the lighthouse ahead at the end
  const ix = Math.round(vw * 0.16 - k * 0.12);
  g.fillStyle = "#7894ac"; g.beginPath(); g.moveTo(ix - 44, y0); g.quadraticCurveTo(ix - 16, y0 - 12, ix - 8, y0 - 26); g.lineTo(ix + 8, y0 - 26); g.quadraticCurveTo(ix + 16, y0 - 12, ix + 44, y0); g.fill();
  g.fillStyle = "#6a8aa0"; g.beginPath(); g.ellipse(ix, y0, 56, 4, 0, Math.PI, 0); g.fill();
  filmCloud(ix + 8, y0 - 36, 0.5, "#ffffff", "#dceaf6");
  g.fillStyle = "#86a0b4"; g.beginPath(); g.ellipse(ix + 110, y0, 22, 5, 0, Math.PI, 0); g.fill();
  if (k > 250) { const lx = Math.round(vw + 40 - (k - 250) * 0.35); g.fillStyle = "#6a7a8a"; g.beginPath(); g.ellipse(lx, y0, 22, 7, 0, Math.PI, 0); g.fill(); introLighthouse(lx, y0 - 5, 0.45, true, t, 0); }
  for (let i = 0; i < 3; i++) filmBird(vw * 0.5 + i * 22 + Math.sin(t / 40 + i) * 14, vh * 0.12 + i * 6 + Math.sin(t / 22 + i) * 3, 1, t + i * 11, "#2a3450"); // gulls following along
  // the sea: rays of light under the surface, a sandy floor with weed and coral scrolling by
  g.fillStyle = filmGrad(y0, vh, ["#3aa0dc", "#1f70b8", "#124a88"]); g.fillRect(-10, y0, vw + 20, vh - y0);
  for (let i = 0; i < 6; i++) {
    const x = wrapX(i * 110 - k * 0.3, vw + 200) - 100;
    const gr = g.createLinearGradient(0, y0, 0, vh); gr.addColorStop(0, "rgba(220,245,255,.22)"); gr.addColorStop(1, "rgba(220,245,255,0)");
    g.fillStyle = gr; g.beginPath(); g.moveTo(x, y0); g.lineTo(x + 18, y0); g.lineTo(x + 70, vh); g.lineTo(x + 34, vh); g.fill();
  }
  const sb = vh - 12;
  filmHills(vw, sb + 4, 10, "#c4a868", 80, k * 0.9, vh + 2);
  g.fillStyle = "rgba(255,240,200,.25)"; for (let i = 0; i < 20; i++) g.fillRect(Math.round(wrapX(hash(i, 81) * vw - k * 0.9, vw)), sb + 2 + Math.round(hash(i, 82) * 8), 3, 1);
  const span = vw + 80;
  for (let i = 0; i < 14; i++) { // seaweed and coral
    const x = wrapX(hash(i, 83) * span - k * 0.9, span) - 40, by = hillY(x + k * 0.9, sb + 4, 10, 80) + 2;
    if (i % 3) {
      g.strokeStyle = i % 2 ? "#2a8a5a" : "#3aa860"; g.lineWidth = 2; g.beginPath(); g.moveTo(x, by);
      for (let j = 1; j <= 5; j++) g.lineTo(x + Math.sin(t / 22 + j * 0.8 + i) * j * 1.2, by - j * 5);
      g.stroke();
    } else {
      const col = ["#ff7a8a", "#ffa04a", "#c86ae8"][i % 3 === 0 ? (i / 3) % 3 : 0];
      g.fillStyle = col; for (const [a, b, r] of [[0, -4, 3], [-4, -9, 2.5], [4, -10, 2.5], [-1, -14, 2], [6, -15, 1.6]]) fDisc(x + a, by + b, r);
      g.fillRect(Math.round(x) - 1, by - 12, 2, 12);
    }
  }
  for (let i = 0; i < 12; i++) { // bubbles
    const p = ((t * 0.5 + i * 31) % 160) / 160, x = vw * hash(i, 84) + Math.sin(t / 15 + i) * 3;
    g.strokeStyle = `rgba(230,250,255,${0.6 * (1 - p * 0.5)})`; g.lineWidth = 1; g.beginPath(); g.arc(x, vh - 10 - p * (vh - y0 - 14), 1.5 + (i % 3), 0, Math.PI * 2); g.stroke();
  }
  for (let i = 0; i < 2; i++) drawTurtle({ x: vw * (0.25 + i * 0.4) + Math.sin(t / 50 + i) * 20 - ((k * 0.2) % 40), y: y0 + 46 + i * 26, w: 26, h: 16, face: 1, t: t + i * 30, happy: true }, t);
  // the monster at the surface, Timmy sitting on its back
  const mx = Math.round(vw * 0.42), bob = Math.sin(t / 16) * 2, my = y0 - 4 + bob;
  // (a tiny `dead` hides its pearls of hit points, without fading it)
  drawSeaMonster({ w: SEA_MONSTER.w, h: SEA_MONSTER.h, y: my - SEA_MONSTER.h / 2, dir: 1, state: "patrol", flinch: 0, wait: 0, hp: 0, dead: 1e-6, t }, mx - SEA_MONSTER.w / 2, my - SEA_MONSTER.h / 2, t);
  g.fillStyle = "rgba(40,140,210,.5)"; g.fillRect(mx - SEA_MONSTER.w / 2 - 20, y0 + 2, SEA_MONSTER.w + 40, SEA_MONSTER.h); // the water over its lower half
  for (let i = 0; i < 12; i++) { // fish swimming along
    const fx = wrapX(hash(i, 51) * (vw + 80) - k * (0.6 + hash(i, 52) * 0.8), vw + 80) - 40, fy = y0 + 22 + hash(i, 53) * (vh - y0 - 44) + Math.sin(t / 20 + i) * 3;
    filmFish(fx, fy, i % 4, t + i * 7);
  }
  // the surface: a bright line, waves rushing by, glints of sun, foam round the monster and its wake
  g.fillStyle = "rgba(240,252,255,.75)"; g.fillRect(-10, y0, vw + 20, 1);
  for (let i = 0; i < 34; i++) {
    const wx = wrapX(hash(i, 54) * (vw + 40) - k * (1.2 + (i % 4) * 0.3), vw + 40) - 20;
    g.fillStyle = "rgba(235,248,255,.7)"; g.fillRect(Math.round(wx), y0 + 2 + (i % 5) * 4, 8 + (i % 3) * 4, 1);
  }
  for (let i = 0; i < 10; i++) if ((t + i * 13) % 50 < 6) { const x = Math.round(vw * hash(i, 85)), y = y0 + 2 + Math.round(hash(i, 86) * 16); g.fillStyle = "#ffffff"; g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3); }
  for (let i = 0; i < 8; i++) { const p = ((t * 2 + i * 12) % 60) / 60; g.fillStyle = `rgba(255,255,255,${0.85 * (1 - p)})`; g.beginPath(); g.ellipse(mx - 40 - p * 70, y0 + 2 + (i % 2) * 2, 4 + p * 8, 1.5 + p, 0, 0, Math.PI * 2); g.fill(); }
  for (let i = 0; i < 5; i++) { g.fillStyle = "rgba(255,255,255,.8)"; g.beginPath(); g.ellipse(mx + 30 + i * 4, y0 + 1 + Math.sin(t / 6 + i) * 1.5, 3, 1.5, 0, 0, Math.PI * 2); g.fill(); }
  endSitting(mx - 4, my - SEA_MONSTER.h / 2 + 12, t, 1);
}
function filmFish(x, y, kind, t) { // a little fish swimming to the left, its tail flicking
  const cols = [["#ffb03a", "#ffffff"], ["#ff6a8a", "#ffd0dc"], ["#ffe45a", "#3a6ad8"], ["#5ad0ff", "#ffffff"]][kind], wag = Math.sin(t / 4) * 2;
  g.beginPath(); g.moveTo(x + 5, y); g.lineTo(x + 11, y - 4 + wag); g.lineTo(x + 11, y + 4 + wag); g.closePath(); outlined(g, cols[0], 1);
  g.beginPath(); g.ellipse(x, y, 7, 4, 0, 0, Math.PI * 2); outlined(g, cols[0], 1);
  g.fillStyle = cols[1]; g.fillRect(Math.round(x) + 1, Math.round(y) - 3, 2, 6);
  g.fillStyle = "#ffffff"; g.fillRect(Math.round(x) - 5, Math.round(y) - 2, 2, 2); g.fillStyle = OL; g.fillRect(Math.round(x) - 5, Math.round(y) - 1, 1, 1);
}
function endSitting(x, groundY, t, face) { // Timmy sitting cross-legged, drawn with the game's own pose
  const keep = P;
  P = { x: x - 11, y: groundY - 40, px: x - 11, py: groundY - 40, w: 22, h: 40, vx: 0, vy: 0, onGround: true, face, walk: 0, inv: 0, slide: 0, climb: false, glide: false, hook: null, tilt: 0, idle: 300 };
  drawSittingPlayer(P.x, P.y, t);
  P = keep;
}

// 4. the lands at peace, one picture each
function endLands(t, vw, vh) {
  const k = t - 1220, gy = Math.round(vh * 0.72);
  if (k < 160) endObservatory(t, k, vw, vh, gy);
  else if (k < 320) endSugarBell(t, k - 160, vw, vh, gy);
  else endMill(t, k - 320, vw, vh, gy);
}
// the observatory under the star map it found, the Milky Way above
function endObservatory(t, k, vw, vh, gy) {
  filmSky(vw, gy, ["#060a22", "#141a48", "#3a2e64"]);
  for (let i = 0; i < 18; i++) { const p = i / 17; filmGlow(lerp(vw * 0.05, vw * 0.95, p), lerp(gy * 0.75, gy * 0.05, p) + Math.sin(i * 1.7) * 10, 46, i % 2 ? "#8a7ad8" : "#6a8ae0", 0.12); }
  for (let i = 0; i < 90; i++) { const p = hash(i, 66); g.fillStyle = "#e8e0ff"; g.globalAlpha = 0.5 + 0.5 * hash(i, 67); g.fillRect(Math.round(lerp(vw * 0.05, vw * 0.95, p) + (hash(i, 68) - 0.5) * 60), Math.round(lerp(gy * 0.75, gy * 0.05, p) + (hash(i, 69) - 0.5) * 40), 1, 1); }
  g.globalAlpha = 1;
  filmStars(vw, gy * 0.9, t, 60, 61);
  filmShootingStar(vw * 0.62, gy * 0.12, (k - 70) / 40);
  const pts = [[-150, -70], [-100, -110], [-40, -90], [10, -140], [60, -100], [120, -125]].map(([a, b]) => [vw / 2 + a, gy * 0.62 + b]);
  const shown = Math.min(pts.length, k / 18 + 1);
  g.strokeStyle = "rgba(255,236,170,.75)"; g.lineWidth = 1.5; g.beginPath();
  for (let i = 0; i < Math.floor(shown); i++) { const [a, b] = pts[i]; if (i) g.lineTo(a, b); else g.moveTo(a, b); }
  if (shown < pts.length && shown >= 1) { const i = Math.floor(shown), f = shown - i, [a0, b0] = pts[i - 1], [a1, b1] = pts[i]; g.lineTo(lerp(a0, a1, f), lerp(b0, b1, f)); }
  g.stroke();
  pts.slice(0, Math.floor(shown)).forEach(([a, b], i) => { filmGlow(a, b, 12, "#ffe7a0", 0.5); star(a, b, (t + i * 9) % 40 < 20 ? 5 : 4, "#ffe7a0"); });
  // hills, trees, and the observatory on the near hill
  filmHills(vw, gy - 10, 30, "#2a2450", 41, 0, vh, 2);
  filmHills(vw, gy + 6, 24, "#3a2e5a", 43, 50, vh, 0);
  const dx = Math.round(vw / 2 + 60), by = Math.round(hillY(vw / 2 + 110, gy + 6, 24, 43)) + 2;
  g.fillStyle = "#3a2e5a"; g.fillRect(dx - 60, by - 4, 130, vh - by + 4);
  // its building of stone blocks, lit windows, a door
  g.fillStyle = OL; g.fillRect(dx - 36, by - 46, 72, 46);
  g.fillStyle = "#cfc6dc"; g.fillRect(dx - 34, by - 44, 68, 44);
  g.fillStyle = "#a8a0c0"; g.fillRect(dx + 14, by - 44, 20, 44);
  g.fillStyle = "#b0a8c4"; for (let r = 0; r < 5; r++) { g.fillRect(dx - 34, by - 44 + r * 9 + 8, 68, 1); for (let c = 0; c < 6; c++) g.fillRect(dx - 34 + c * 12 + (r % 2) * 6, by - 44 + r * 9 - 1, 1, 9); }
  for (const wx of [-24, 16]) { g.fillStyle = OL; g.fillRect(dx + wx - 1, by - 36, 10, 12); g.fillStyle = "#ffd866"; g.fillRect(dx + wx, by - 35, 8, 10); g.fillStyle = "#ffeaa0"; g.fillRect(dx + wx, by - 35, 8, 3); filmGlow(dx + wx + 4, by - 30, 18, "#ffd866", 0.25); }
  g.fillStyle = OL; g.fillRect(dx - 7, by - 20, 14, 20); g.fillStyle = "#6a4428"; g.fillRect(dx - 6, by - 19, 12, 19);
  // the dome, with ribs, a highlight and its slit open, the telescope looking out at the stars
  g.beginPath(); g.arc(dx, by - 46, 34, Math.PI, 0); g.closePath(); outlined(g, "#b8c0d8", 2);
  g.save(); g.beginPath(); g.arc(dx, by - 46, 33, Math.PI, 0); g.clip();
  g.fillStyle = "#9098b8"; g.beginPath(); g.ellipse(dx + 14, by - 46, 22, 34, 0, -Math.PI / 2, Math.PI / 2); g.fill();
  g.strokeStyle = "#8088a8"; g.lineWidth = 1; for (const f of [-0.6, -0.25, 0.25, 0.6]) { g.beginPath(); g.ellipse(dx, by - 46, Math.abs(f) * 34, 34, 0, f < 0 ? Math.PI / 2 : -Math.PI / 2, f < 0 ? Math.PI * 1.5 : Math.PI / 2, f < 0); g.stroke(); }
  g.fillStyle = "rgba(255,255,255,.35)"; g.beginPath(); g.ellipse(dx - 16, by - 64, 8, 4, -0.6, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#1a1636"; g.beginPath(); g.moveTo(dx - 8, by - 46); g.lineTo(dx - 26, by - 74); g.lineTo(dx - 14, by - 80); g.lineTo(dx + 2, by - 46); g.fill();
  g.restore();
  g.save(); g.translate(dx - 8, by - 56); g.rotate(-0.6 - Math.PI / 2 + 0.05 * Math.sin(t / 60));
  g.fillStyle = OL; g.fillRect(-6, -2, 44, 12); g.fillStyle = "#c8a860"; g.fillRect(-5, -1, 42, 10); g.fillStyle = "#e8c880"; g.fillRect(-5, -1, 42, 3); g.fillStyle = "#8a6a30"; g.fillRect(32, -2, 6, 12);
  g.restore();
  // the radio dish beside it, its red light blinking
  const sx = dx - 70, sy = Math.round(hillY(sx + 50, gy + 6, 24, 43)) + 2;
  g.fillStyle = OL; g.fillRect(sx - 2, sy - 22, 4, 22); g.fillRect(sx - 8, sy - 2, 16, 3);
  g.save(); g.translate(sx, sy - 24); g.rotate(-0.5); g.beginPath(); g.ellipse(0, 0, 14, 6, 0, 0, Math.PI); g.closePath(); outlined(g, "#d8dce8", 1.5); g.fillStyle = OL; g.fillRect(-1, -10, 2, 10); g.restore();
  if (t % 60 < 30) { filmGlow(sx - 4, sy - 36, 8, "#ff4a4a", 0.8); g.fillStyle = "#ff6a6a"; g.fillRect(sx - 5, sy - 37, 2, 2); }
  for (let i = 0; i < 7; i++) { // fireflies
    const x = vw * hash(i, 75) + Math.sin(t / 30 + i) * 12, y = gy + 10 + hash(i, 76) * (vh - gy - 20) + Math.cos(t / 25 + i) * 6, on = 0.5 + 0.5 * Math.sin(t / 10 + i * 2);
    filmGlow(x, y, 6, "#d8ff6a", 0.6 * on); g.fillStyle = `rgba(230,255,140,${on})`; g.fillRect(Math.round(x), Math.round(y), 1, 1);
  }
}
// the sugar bell rings over the Sweet Lands, and the toys come home
function endSugarBell(t, kk, vw, vh, gy) {
  filmSky(vw, gy, ["#ff9ec8", "#ffc8e0", "#fff0e0"]);
  filmSun(vw * 0.15, gy * 0.25, 11, "#fffbe8", "#ffe0f0");
  for (let i = 0; i < 5; i++) filmCloud(wrapX(hash(i, 90) * vw + kk * 0.2, vw + 160) - 80, 20 + hash(i, 91) * gy * 0.35, 1.4 + hash(i, 92) * 1.2, "#ffffff", "#ffc0dc");
  // gumdrop hills with sugar on them
  filmHills(vw, gy - 26, 30, "#c8a0e8", 93, 0, gy + 4);
  filmHills(vw, gy - 8, 20, "#8ad8b0", 95, 70, gy + 4);
  g.fillStyle = "rgba(255,255,255,.7)"; for (let i = 0; i < 40; i++) { const x = hash(i, 96) * vw; g.fillRect(Math.round(x), Math.round(hillY(x + 70, gy - 8, 20, 95) + 3 + hash(i, 97) * 14), 1, 1); }
  // lollipops with swirls and candy canes
  for (let i = 0; i < 6; i++) {
    const lx = Math.round((i + 0.5) * (vw / 6)), lh = 40 + Math.round(hash(i, 63) * 30);
    if (Math.abs(lx - vw / 2) < 60) continue;
    if (i % 2) {
      g.fillStyle = OL; g.fillRect(lx - 3, gy - lh, 6, lh); g.fillStyle = "#f8f4ec"; g.fillRect(lx - 2, gy - lh, 4, lh);
      g.beginPath(); g.arc(lx, gy - lh, 15, 0, Math.PI * 2); outlined(g, ["#ff5a8a", "#5ad0ff", "#ffd84a"][i % 3], 2);
      g.strokeStyle = "rgba(255,255,255,.85)"; g.lineWidth = 2; g.beginPath(); for (let a = 0; a < 14; a += 0.3) { const r = a * 0.95; g.lineTo(lx + Math.cos(a + t / 30) * r, gy - lh + Math.sin(a + t / 30) * r); } g.stroke();
      g.fillStyle = "rgba(255,255,255,.5)"; g.beginPath(); g.ellipse(lx - 6, gy - lh - 7, 4, 2, -0.6, 0, Math.PI * 2); g.fill();
    } else {
      g.lineCap = "round"; g.strokeStyle = OL; g.lineWidth = 7; g.beginPath(); g.moveTo(lx, gy); g.lineTo(lx, gy - lh + 10); g.arc(lx + 9, gy - lh + 10, 9, Math.PI, 0); g.stroke();
      g.strokeStyle = "#ffffff"; g.lineWidth = 5; g.stroke();
      g.setLineDash([4, 4]); g.strokeStyle = "#e83a4a"; g.stroke(); g.setLineDash([]); g.lineCap = "butt";
    }
  }
  // the ground: biscuit with pink icing
  g.fillStyle = filmGrad(gy, vh, ["#f4c890", "#d8a068"]); g.fillRect(-10, gy, vw + 20, vh - gy);
  g.fillStyle = "#ff8ac0"; g.fillRect(-10, gy, vw + 20, 4);
  for (let x = -10; x < vw + 10; x += 14) { g.beginPath(); g.ellipse(x + 7, gy + 4, 4, 3 + (x % 3), 0, 0, Math.PI); g.fill(); }
  for (let i = 0; i < 30; i++) { g.fillStyle = ["#ff5a8a", "#5ad0ff", "#ffd84a", "#8ae86a"][i % 4]; g.fillRect(Math.round(hash(i, 98) * vw), gy + 10 + Math.round(hash(i, 99) * (vh - gy - 12)), 3, 1); }
  // the bell in its gingerbread arch, with icing, swinging
  const bx = Math.round(vw / 2), by = Math.round(gy * 0.32), sw = Math.sin(kk / 9) * 0.28;
  for (const [x, w] of [[bx - 54, 10], [bx + 44, 10]]) { g.fillStyle = OL; g.fillRect(x - 1, by - 24, w + 2, gy - by + 24); g.fillStyle = "#c87a3a"; g.fillRect(x, by - 24, w, gy - by + 24); g.fillStyle = "#a85a2a"; g.fillRect(x + w - 3, by - 24, 3, gy - by + 24); for (let y = by - 18, j = 0; y < gy - 4; y += 9, j++) { g.fillStyle = ["#ff5a8a", "#5ad0ff", "#ffd84a", "#8ae86a"][j % 4]; fDisc(x + w / 2, y, 2); } }
  g.beginPath(); g.moveTo(bx - 60, by - 18); g.quadraticCurveTo(bx, by - 52, bx + 60, by - 18); g.lineTo(bx + 60, by - 26); g.quadraticCurveTo(bx, by - 62, bx - 60, by - 26); g.closePath(); outlined(g, "#c87a3a", 2);
  g.strokeStyle = "#ffffff"; g.lineWidth = 3; g.beginPath(); g.moveTo(bx - 58, by - 24); g.quadraticCurveTo(bx, by - 58, bx + 58, by - 24); g.stroke();
  g.fillStyle = "#ffffff"; for (let i = -5; i <= 5; i++) { const x = bx + i * 10, y = by - 24 - 34 * (1 - (i / 6) * (i / 6)) * 0.9 + 3; g.beginPath(); g.ellipse(x, y + 2, 2, 3 + (i % 2) * 2, 0, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = "#ff5a8a"; fDisc(bx, by - 44, 5); g.fillStyle = "#ffd84a"; fDisc(bx - 22, by - 38, 3); fDisc(bx + 22, by - 38, 3);
  g.save(); g.translate(bx, by - 15); g.rotate(sw); g.scale(1.3, 1.3);
  g.fillStyle = OL; g.fillRect(-1, -12, 2, 12);
  g.beginPath(); g.moveTo(-6, 0); g.quadraticCurveTo(-22, 26, -26, 42); g.lineTo(26, 42); g.quadraticCurveTo(22, 26, 6, 0); g.closePath();
  const bg = g.createLinearGradient(-26, 0, 26, 0); bg.addColorStop(0, "#ffe680"); bg.addColorStop(0.35, "#ffd24a"); bg.addColorStop(1, "#c8901a");
  g.lineJoin = "round"; g.strokeStyle = OL; g.lineWidth = 2; g.stroke(); g.fillStyle = bg; g.fill();
  g.fillStyle = "#fff6c0"; g.fillRect(-14, 16, 3, 18); g.fillRect(-10, 8, 2, 6);
  g.beginPath(); g.ellipse(0, 42, 27, 4, 0, 0, Math.PI * 2); outlined(g, "#e8b030", 1.5);
  g.fillStyle = "#c8901a"; g.fillRect(-20, 30, 40, 2);
  g.beginPath(); g.arc(Math.sin(kk / 9 + 1) * 4, 46, 5, 0, Math.PI * 2); outlined(g, "#c8901a", 1.5);
  g.restore();
  if (kk % 40 < 18) { g.strokeStyle = `rgba(255,210,74,${0.8 * (1 - (kk % 40) / 18)})`; g.lineWidth = 2; for (let s = 0; s < 2; s++) for (const d of [-1, 1]) { const r = 46 + (kk % 40) * 2 + s * 10; g.beginPath(); g.arc(bx, by + 14, r, d > 0 ? -0.5 : Math.PI - 0.5, d > 0 ? 0.5 : Math.PI + 0.5); g.stroke(); } }
  for (let i = 0; i < 24; i++) { // confetti and sparkles
    const x = wrapX(hash(i, 100) * vw + Math.sin(t / 20 + i) * 10, vw), y = wrapX(hash(i, 101) * gy + kk * (0.6 + hash(i, 102) * 0.6), gy);
    g.fillStyle = ["#ff5a8a", "#5ad0ff", "#ffd84a", "#8ae86a", "#ffffff"][i % 5]; g.fillRect(Math.round(x), Math.round(y), (t + i) % 12 < 6 ? 3 : 1, 2);
  }
  for (let i = 0; i < 4; i++) { // toys hopping home: blocks with a letter mark and a teddy
    const tx = wrapX(kk * 1.1 + i * (vw / 4), vw + 40) - 20, hop = Math.abs(Math.sin(kk / 7 + i)) * 10, ty = gy - hop;
    g.fillStyle = "rgba(0,0,0,.2)"; g.beginPath(); g.ellipse(tx, gy + 2, 10 - hop * 0.4, 2, 0, 0, Math.PI * 2); g.fill();
    if (i === 2) { // the teddy
      g.beginPath(); g.arc(tx - 6, ty - 31, 3.5, 0, Math.PI * 2); outlined(g, "#b07a4a", 1.5); g.beginPath(); g.arc(tx + 6, ty - 31, 3.5, 0, Math.PI * 2); outlined(g, "#b07a4a", 1.5);
      g.beginPath(); g.arc(tx, ty - 11, 9, 0, Math.PI * 2); outlined(g, "#b07a4a", 1.5); g.fillStyle = "#e0b888"; fDisc(tx, ty - 9, 5);
      g.beginPath(); g.arc(tx, ty - 25, 8, 0, Math.PI * 2); outlined(g, "#b07a4a", 1.5);
      g.fillStyle = "#e0b888"; fDisc(tx, ty - 22, 3.5); g.fillStyle = OL; g.fillRect(Math.round(tx) - 4, Math.round(ty) - 28, 2, 2); g.fillRect(Math.round(tx) + 2, Math.round(ty) - 28, 2, 2); g.fillRect(Math.round(tx) - 1, Math.round(ty) - 24, 2, 2);
      g.fillStyle = "#e83a4a"; g.fillRect(Math.round(tx) - 4, Math.round(ty) - 18, 8, 2);
    } else {
      const c = ["#ff5a5a", "#5aa8ff", "#ffd84a", "#6ad86a"][i], x = Math.round(tx) - 9, y = Math.round(ty) - 18;
      g.fillStyle = OL; g.fillRect(x - 1, y - 1, 20, 20); g.fillStyle = c; g.fillRect(x, y, 18, 18);
      g.fillStyle = "rgba(255,255,255,.35)"; g.fillRect(x, y, 18, 3); g.fillStyle = "rgba(0,0,0,.18)"; g.fillRect(x + 15, y, 3, 18);
      g.fillStyle = "#ffffff"; g.fillRect(x + 4, y + 4, 10, 10); g.fillStyle = c;
      if (i === 0) { fDisc(x + 9, y + 9, 3); } else if (i === 1) { g.beginPath(); g.moveTo(x + 9, y + 5); g.lineTo(x + 13, y + 13); g.lineTo(x + 5, y + 13); g.fill(); } else { g.fillRect(x + 6, y + 6, 6, 6); }
    }
  }
}
// the windmill turns in the highlands at golden hour, sheep and tulips round it
function endMill(t, kk, vw, vh, gy) {
  filmSky(vw, gy, ["#e8905a", "#f8b878", "#ffe8b0"]);
  filmSun(vw * 0.8, gy * 0.55, 16, "#fff4c8", "#ffc870");
  for (let i = 0; i < 5; i++) filmCloud(wrapX(hash(i, 110) * vw + kk * 0.15, vw + 160) - 80, 18 + hash(i, 111) * gy * 0.3, 1.5 + hash(i, 112) * 1.4, "#ffd8b0", "#d88a6a");
  filmHills(vw, gy - 30, 26, "#b8a880", 113, 0, gy, 2);
  filmHills(vw, gy - 12, 22, "#98b070", 115, 60, gy + 30);
  // fields in stripes on the near slope
  g.save(); g.beginPath(); g.moveTo(-10, vh); for (let x = -10; x <= vw + 10; x += 4) g.lineTo(x, hillY(x, gy + 4, 18, 117)); g.lineTo(vw + 10, vh); g.closePath(); g.clip();
  g.fillStyle = "#7aa050"; g.fillRect(0, 0, vw, vh);
  for (let i = -20; i < vw / 10 + 20; i++) { g.fillStyle = i % 2 ? "#8ab45a" : "#6a9446"; g.beginPath(); g.moveTo(vw / 2 + i * 24, gy - 30); g.lineTo(vw / 2 + i * 24 + 12, gy - 30); g.lineTo(vw / 2 + i * 70 + 35, vh); g.lineTo(vw / 2 + i * 70, vh); g.fill(); }
  g.restore();
  // rows of tulips along the front
  for (let i = 0; i < 40; i++) { const x = (i + 0.5) * (vw / 40), y = vh - 14 + (i % 2) * 4; g.fillStyle = "#3a7a34"; g.fillRect(Math.round(x), Math.round(y) - 6, 1, 6); g.fillStyle = ["#e83a4a", "#ffd24a", "#ff6aa8", "#ff8a3a"][Math.floor(i / 5) % 4]; g.fillRect(Math.round(x) - 1, Math.round(y) - 9, 3, 4); g.fillRect(Math.round(x) - 2, Math.round(y) - 9, 1, 2); g.fillRect(Math.round(x) + 2, Math.round(y) - 9, 1, 2); }
  // the mill: a brick base, a white tower with boards, a stage with a railing, a cap and four latticed sails
  const mx = Math.round(vw * 0.5), my = Math.round(hillY(vw * 0.5, gy + 4, 18, 117)) + 2;
  g.fillStyle = OL; g.fillRect(mx - 30, my - 18, 60, 18); g.fillStyle = "#a85a44"; g.fillRect(mx - 29, my - 17, 58, 17);
  g.fillStyle = "#8a4434"; for (let r = 0; r < 4; r++) { g.fillRect(mx - 29, my - 17 + r * 4 + 3, 58, 1); for (let c = 0; c < 8; c++) g.fillRect(mx - 29 + c * 8 + (r % 2) * 4, my - 17 + r * 4, 1, 3); }
  g.fillStyle = OL; g.beginPath(); g.moveTo(mx - 25, my - 17); g.lineTo(mx - 15, my - 92); g.lineTo(mx + 15, my - 92); g.lineTo(mx + 25, my - 17); g.fill();
  g.fillStyle = "#f2e8d8"; g.beginPath(); g.moveTo(mx - 23, my - 18); g.lineTo(mx - 13, my - 90); g.lineTo(mx + 13, my - 90); g.lineTo(mx + 23, my - 18); g.fill();
  g.fillStyle = "#d8c8b0"; g.beginPath(); g.moveTo(mx + 8, my - 18); g.lineTo(mx + 5, my - 90); g.lineTo(mx + 13, my - 90); g.lineTo(mx + 23, my - 18); g.fill();
  g.fillStyle = "#e0d4c0"; for (let i = 1; i < 6; i++) g.fillRect(Math.round(mx - 22 + i * 1.6), my - 18 - i * 12, Math.round(44 - i * 3.2), 1);
  g.fillStyle = OL; g.fillRect(mx - 34, my - 46, 68, 4); g.fillRect(mx - 34, my - 56, 68, 1); for (let x = -34; x <= 34; x += 6) g.fillRect(mx + x, my - 56, 1, 10);
  g.fillStyle = "#8a6a44"; g.fillRect(mx - 33, my - 45, 66, 2);
  g.fillStyle = OL; g.fillRect(mx - 7, my - 18, 14, 18); g.fillStyle = "#6a4a30"; g.fillRect(mx - 6, my - 17, 12, 17); g.fillStyle = "#4a3420"; g.fillRect(mx - 1, my - 17, 1, 17);
  for (const [wx, wy] of [[-4, -36], [-3, -70]]) { g.fillStyle = OL; g.fillRect(mx + wx - 1, my + wy - 1, 10, 10); g.fillStyle = "#ffd88a"; g.fillRect(mx + wx, my + wy, 8, 8); g.fillStyle = OL; g.fillRect(mx + wx + 4, my + wy, 1, 8); }
  g.beginPath(); g.moveTo(mx - 19, my - 90); g.quadraticCurveTo(mx - 12, my - 110, mx, my - 112); g.quadraticCurveTo(mx + 12, my - 110, mx + 19, my - 90); g.closePath(); outlined(g, "#8a4a34", 2);
  g.fillStyle = "#a85a44"; g.beginPath(); g.moveTo(mx - 16, my - 91); g.quadraticCurveTo(mx - 10, my - 106, mx - 2, my - 109); g.lineTo(mx - 4, my - 91); g.fill();
  g.save(); g.translate(mx, my - 96); g.rotate(kk / 30);
  for (let i = 0; i < 4; i++) {
    g.rotate(Math.PI / 2);
    g.fillStyle = OL; g.fillRect(-2, 4, 4, 64);
    g.fillStyle = "#8a6a44"; g.fillRect(-1, 5, 2, 62);
    g.fillStyle = OL; g.fillRect(2, 14, 15, 52);
    g.fillStyle = "#f4ead4"; g.fillRect(3, 15, 13, 50);
    g.fillStyle = "#b89a74"; for (let j = 0; j < 7; j++) g.fillRect(3, 15 + j * 7 + 6, 13, 1); g.fillRect(9, 15, 1, 50);
  }
  g.fillStyle = OL; fDisc(0, 0, 6); g.fillStyle = "#8a6a44"; fDisc(0, 0, 4); g.restore();
  // a fence and sheep grazing
  filmFence(vw * 0.06, vw * 0.3, Math.round(hillY(vw * 0.18, gy + 4, 18, 117)) + 8, "#e8dcc0", "#a89878");
  for (let i = 0; i < 3; i++) {
    const sx = vw * (0.66 + i * 0.09) + Math.sin(kk / 60 + i) * 6, sy = Math.round(hillY(sx, gy + 4, 18, 117)) + 12 + i * 6, nod = Math.sin(kk / 12 + i * 2) > 0.3 ? 2 : 0;
    g.fillStyle = OL; g.fillRect(Math.round(sx) - 6, sy - 2, 2, 4); g.fillRect(Math.round(sx) + 4, sy - 2, 2, 4);
    g.fillStyle = OL; fDisc(sx, sy - 7, 8); g.fillStyle = "#ffffff"; for (const [a, b] of [[-4, -7], [0, -9], [4, -7], [0, -5]]) fDisc(sx + a, sy + b, 4);
    g.fillStyle = OL; g.beginPath(); g.ellipse(sx - 9, sy - 7 + nod, 4, 3, 0.3, 0, Math.PI * 2); g.fill(); g.fillStyle = "#ffffff"; g.fillRect(Math.round(sx) - 11, sy - 8 + nod, 1, 1);
  }
  for (let i = 0; i < 3; i++) filmBird(wrapX(kk * 0.8 + i * 120, vw + 40) - 20, 50 + i * 18 + Math.sin(kk / 10 + i) * 4, 1, t + i * 5);
}

// 5. evening in Sunny Bay: the lighthouse shines, the keeper waves, fireworks over the bay
function endBay(t, vw, vh) {
  const k = t - 1700, y0 = Math.round(vh * 0.62);
  filmSky(vw, y0, ["#1a1a4a", "#4a3478", "#b8507a", "#ffa060"]);
  filmStars(vw, y0 * 0.35, t, 30, 120, 0.7);
  filmSun(vw * 0.5, y0 + 4, 20, "#ffe0a0", "#ff8a5a");
  for (let i = 0; i < 6; i++) filmCloud(wrapX(hash(i, 121) * vw + k * 0.1, vw + 160) - 80, y0 * (0.25 + hash(i, 122) * 0.45), 1.4 + hash(i, 123) * 1.5, "#ffb898", "#8a4a7a", 0.9);
  const sea = () => filmSea(vw, y0, vh, "#7a5a9a", "#1a2a5a", t, "#ffc8a0", 0.2, 0);
  sea();
  filmShimmer(vw * 0.5, y0, vh, 46, "#ffb870", t, 0.85);
  // fireworks: a rocket climbs with a trail, bursts with a glow, sparks fall and fade, mirrored in the sea
  for (let i = 0; i < 7; i++) {
    const at = 20 + i * 48, p = (k - at) / 80;
    if (p < 0 || p > 1) continue;
    const fx = vw * (0.25 + hash(i, 71) * 0.5), fy = vh * (0.1 + hash(i, 72) * 0.2), col = ["#ffd84a", "#ff6a8a", "#6ad8ff", "#a8ff6a", "#ffffff"][i % 5];
    for (const mir of [1, -1]) {
      const yy = (y) => (mir > 0 ? y : y0 + (y0 - y) * 0.5);
      if (mir < 0) g.globalAlpha = 0.25;
      if (p < 0.3) { const q = p / 0.3; g.fillStyle = "#fff0c0"; g.fillRect(Math.round(fx), Math.round(yy(lerp(y0, fy, q))), 2, 2); g.fillStyle = "rgba(255,220,160,.5)"; g.fillRect(Math.round(fx), Math.round(yy(lerp(y0, fy, q)) + (mir > 0 ? 2 : -8)), 1, 6); }
      else {
        const q = (p - 0.3) / 0.7;
        if (mir > 0) filmGlow(fx, fy, 40 * (1 - q), col, 0.5 * (1 - q));
        g.globalAlpha = (mir > 0 ? 1 : 0.25) * (1 - q);
        for (let j = 0; j < 18; j++) {
          const a = (j / 18) * Math.PI * 2, r = 40 * Math.sqrt(q);
          const x = fx + Math.cos(a) * r, y = fy + Math.sin(a) * r + q * q * 18;
          g.fillStyle = col; g.fillRect(Math.round(x), Math.round(yy(y)), 2, 2);
          g.fillRect(Math.round(fx + Math.cos(a) * r * 0.8), Math.round(yy(fy + Math.sin(a) * r * 0.8 + q * q * 14)), 1, 1);
        }
      }
      g.globalAlpha = 1;
    }
  }
  // boats with lanterns coming home
  filmBoat(vw * 0.36 + Math.sin(t / 80) * 6, y0 + 20, 0.9, "#f4d8c0", true, t);
  filmBoat(vw * 0.62 - k * 0.05, y0 + 34, 1.1, "#ffe0d0", true, t + 30);
  // the hill with Timmy's house, lights strung from it to a pole
  const hx = vw * 0.17;
  g.fillStyle = "#c8a080"; g.beginPath(); g.moveTo(-10, vh); g.lineTo(-10, y0 - 18); g.quadraticCurveTo(hx - 10, y0 - 46, hx + 100, y0 - 12); g.quadraticCurveTo(hx + 140, y0, hx + 170, y0 + 4); g.lineTo(hx + 120, vh); g.fill();
  g.save(); g.translate(-6, -3); g.fillStyle = "#2a4a3a"; g.beginPath(); g.moveTo(-10, vh); g.lineTo(-10, y0 - 18); g.quadraticCurveTo(hx - 10, y0 - 46, hx + 100, y0 - 12); g.quadraticCurveTo(hx + 140, y0, hx + 170, y0 + 4); g.lineTo(hx + 120, vh); g.fill();
  g.fillStyle = "#4a6a4a"; g.beginPath(); g.moveTo(-10, y0 - 18); g.quadraticCurveTo(hx - 10, y0 - 46, hx + 100, y0 - 12); g.quadraticCurveTo(hx - 10, y0 - 38, -10, y0 - 10); g.fill(); g.restore();
  const hy = Math.round(y0 - 36);
  filmOak(hx - 54, hy + 4, 0.8, "#4a6a4a", "#2a4a3a", null, Math.sin(t / 30));
  filmGlow(hx + 8, hy - 12, 30, "#ffcf66", 0.25);
  introHouse(hx, hy, 1, true, 0, { t, smoke: true });
  const px = hx + 70, py = hy + 6;
  g.fillStyle = OL; g.fillRect(Math.round(px), py - 30, 2, 30);
  for (let i = 0; i <= 10; i++) { const f = i / 10, x = lerp(hx + 22, px, f), y = lerp(hy - 20, py - 30, f) + Math.sin(f * Math.PI) * 6, c = ["#ff5a5a", "#ffd84a", "#5ad0ff", "#8ae86a"][i % 4], on = (t / 10 + i) % 4 < 3; if (i) { g.strokeStyle = OL; g.lineWidth = 1; g.beginPath(); g.moveTo(lerp(hx + 22, px, f - 0.1), lerp(hy - 20, py - 30, f - 0.1) + Math.sin((f - 0.1) * Math.PI) * 6); g.lineTo(x, y); g.stroke(); } if (on) filmGlow(x, y + 2, 5, c, 0.7); g.fillStyle = c; g.fillRect(Math.round(x) - 1, Math.round(y) + 1, 2, 2); }
  // the lighthouse, shining, and the keeper on the gallery, waving
  const lx = Math.round(vw * 0.8), s = 1.25, ly = y0 - 36;
  introCliff(lx, y0, 0, t);
  g.fillStyle = "rgba(40,30,80,.5)"; g.fillRect(lx - 80, y0 + 10, 180, 22);
  introLighthouse(lx, ly, s, true, t, 0);
  filmShimmer(lx, y0, vh, 14, "#ffe9a0", t, 0.4);
  const kx = Math.round(lx + 9 * s + 2), ky = Math.round(ly - 46 * s - 3), wave = Math.sin(t / 6);
  g.fillStyle = OL; g.fillRect(kx - 3, ky - 13, 7, 13); g.fillRect(kx - 3, ky - 19, 7, 7);
  g.fillStyle = "#2a4a8a"; g.fillRect(kx - 2, ky - 12, 5, 9); g.fillStyle = "#1a2a5a"; g.fillRect(kx - 2, ky - 3, 5, 3);
  g.fillStyle = "#f4c9a0"; g.fillRect(kx - 2, ky - 18, 5, 5);
  g.fillStyle = "#e8e0d0"; g.fillRect(kx - 2, ky - 15, 5, 2); // his beard
  g.fillStyle = "#1a2a5a"; g.fillRect(kx - 3, ky - 20, 7, 3); g.fillRect(kx + 3, ky - 18, 2, 1); // his cap
  g.strokeStyle = OL; g.lineWidth = 3; g.beginPath(); g.moveTo(kx + 3, ky - 10); g.lineTo(kx + 8, ky - 15 - wave * 3); g.stroke();
  g.strokeStyle = "#2a4a8a"; g.lineWidth = 1.5; g.stroke(); g.fillStyle = "#f4c9a0"; g.fillRect(kx + 7, Math.round(ky - 17 - wave * 3), 2, 2);
}

// 6. home: Timmy on the bench, the beam sweeping over the sea, and he falls asleep
function endHome(t, vw, vh) {
  const k = t - 2060, y0 = Math.round(vh * 0.46), gy = Math.round(vh * 0.7);
  filmSky(vw, y0, ["#060a24", "#121e50", "#2a3f7a"]);
  filmStars(vw, y0 * 0.9, t, 70, 81);
  filmMoon(Math.round(vw * 0.56), Math.round(vh * 0.14), 10);
  filmShootingStar(vw * 0.2, vh * 0.06, (k - 230) / 45);
  for (let i = 0; i < 3; i++) filmCloud(wrapX(hash(i, 131) * vw + t * 0.08, vw + 140) - 70, y0 * (0.3 + i * 0.15), 1 + hash(i, 132), "#2e3e78", "#1c2858", 0.6);
  filmHills(vw, y0 + 1, 9, "#18204a", 133, 0, y0 + 2, 2);
  filmSea(vw, y0, gy - 30, "#1d3a74", "#142a5a", t, "#8ab0f0", 0.2, 0);
  filmShimmer(vw * 0.56, y0, gy - 30, 18, "#fff2c8", t, 0.6);
  const lx = Math.round(vw * 0.84);
  g.fillStyle = "#2a2838"; g.beginPath(); g.moveTo(lx - 36, y0 + 7); g.lineTo(lx - 22, y0 - 8); g.lineTo(lx + 20, y0 - 11); g.lineTo(lx + 40, y0 + 7); g.fill();
  introLighthouse(lx, y0 - 10, 0.6, true, t, 0);
  filmShimmer(lx, y0 + 6, gy - 30, 8, "#ffe9a0", t, 0.4);
  filmPath(vw, vh, gy, 0, "#2a4a2a", "#18301c", "#6a6a5a", "#4a4a40");
  g.fillStyle = "rgba(0,0,30,.25)"; g.fillRect(0, gy - 36, vw, vh - gy + 36);
  const hx = Math.round(vw * 0.22);
  filmOak(hx - 92, gy - 22, 1.5, "#2e5a3a", "#1c3a28", null, Math.sin(t / 50));
  filmFence(hx + 60, hx + 60 + vw * 0.32, gy - 22, "#8a8aa0", "#5a5a70");
  introHouse(hx, gy - 4, 2.2, true, 0, { t, smoke: true });
  const glow = g.createRadialGradient(hx + 30, gy, 0, hx + 30, gy, 90); glow.addColorStop(0, "rgba(255,210,110,.3)"); glow.addColorStop(1, "rgba(255,210,110,0)");
  g.fillStyle = glow; g.fillRect(hx - 60, gy - 60, 180, 100); // light from the window
  // a lamp post with a warm glow and moths round it
  const lpx = Math.round(hx + 170);
  g.fillStyle = OL; g.fillRect(lpx - 2, gy - 62, 4, 62); g.fillRect(lpx - 6, gy - 70, 12, 10); g.fillRect(lpx - 4, gy - 2, 8, 3);
  g.fillStyle = "#ffe08a"; g.fillRect(lpx - 4, gy - 68, 8, 6);
  filmGlow(lpx, gy - 65, 40, "#ffd070", 0.45);
  for (let i = 0; i < 3; i++) { g.fillStyle = "#fff0c0"; g.fillRect(Math.round(lpx + Math.cos(t / 9 + i * 2) * 9), Math.round(gy - 66 + Math.sin(t / 7 + i) * 6), 1, 1); }
  // the bench, and Timmy on it, falling asleep
  const bx = Math.round(hx + 112);
  filmBench(bx, gy);
  endSitting(bx, gy - 16, k < 160 ? t : 0, 1);
  if (k > 160) for (let i = 0; i < 3; i++) { // z z z
    const p = ((k - 160 + i * 30) % 90) / 90;
    g.globalAlpha = 1 - p; g.fillStyle = "#e8f0ff";
    const zx = Math.round(bx + 14 + p * 16), zy = Math.round(gy - 64 - p * 30), s = 4 + i;
    g.fillRect(zx, zy, s, 1); g.fillRect(zx, zy + s, s, 1); for (let j = 0; j < s; j++) g.fillRect(zx + s - 1 - j, zy + j, 1, 1);
    g.globalAlpha = 1;
  }
  for (let i = 0; i < 9; i++) { // fireflies
    const x = vw * hash(i, 135) + Math.sin(t / 30 + i) * 12, y = gy - 40 + hash(i, 136) * (vh - gy + 30) + Math.cos(t / 25 + i) * 6, on = 0.5 + 0.5 * Math.sin(t / 10 + i * 2);
    filmGlow(x, y, 6, "#d8ff6a", 0.6 * on); g.fillStyle = `rgba(230,255,140,${on})`; g.fillRect(Math.round(x), Math.round(y), 1, 1);
  }
}
// @license-end
