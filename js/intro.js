// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Timmy: the intro. A short animated story before the world map, drawn in code like everything else:
//   1. night in Sunny Bay, the lighthouse keeps the ships safe;
//   2. a strange storm full of ash blows in from the south, and the light goes out;
//   3. in the morning Timmy steps out of his house and sees the dark lighthouse;
//   4. he sets off, and far in the south a mountain smokes in the sea.
// It plays once, the first time ▶ Play is pressed on a new game (`wantIntro()`), and again from Timmy's home on the
// world map. Skip it with the button, Escape, Enter, Space or jump, or A, B or Start on a controller.
// Mode "intro": stepIntro() counts the steps, drawIntro() draws a frame; the captions are text in #intro, so they stay sharp.

// The same player shows other films too (`FILMS`): js/ending.js adds the end scene after the lava giant.
const INTRO_LEN = 1600; // steps at 60 per second: about 27 seconds
const INTRO_LINES = [
  [30, 320, T("Sunny Bay. Every night, the lighthouse kept the ships safe.", "De Zonnige Baai. Elke nacht hield de vuurtoren de schepen veilig.")],
  [345, 545, T("Then, one night, a strange storm blew in from the south: grey, and full of ash.", "Tot er op een nacht een vreemde storm opstak uit het zuiden: grijs, en vol as.")],
  [550, 750, T("The lighthouse flickered… and went out.", "De vuurtoren flikkerde… en ging uit.")],
  [800, 1125, T("In the morning Timmy saw it: the lighthouse was dark, and ash lay everywhere.", "'s Ochtends zag Timmy het: de vuurtoren was donker, en overal lag as.")],
  [1150, 1395, T("He packed his bag. He would light the lighthouse again… and find out where that storm came from!", "Hij pakte zijn rugzak. Hij zou de vuurtoren weer aansteken… en uitzoeken waar die storm vandaan kwam!")],
  [1400, 1580, "Tim<span>my</span>", true]
];
const FILMS = {
  intro: { len: INTRO_LEN, lines: INTRO_LINES, draw: (t, vw, vh) => introScenes(t, vw, vh), sound: (t) => introSounds(t),
    music: (t) => t < 345 ? "filmNight" : t < 770 ? "filmStorm" : "filmDawn" } // MUSIC_THEMES in js/music.js
};
let INTRO = null;

function introSeen() { try { return localStorage.getItem("timmy-intro") === "1"; } catch { return true; } }
function wantIntro() { return !introSeen() && !LEVELS.some((_, i) => save.best[i]); } // a new game that has not seen it
function openIntro(then) {
  try { localStorage.setItem("timmy-intro", "1"); } catch {}
  openFilm("intro", then || (() => openMap(0)));
}
function openFilm(kind, then) {
  INTRO = { kind, film: FILMS[kind], t: 0, line: -1, then };
  if (!G) startLevel(0);
  setScreen("intro");
  introText("");
  const skip = $("introSkip");
  if (skip) { skip.textContent = T("Skip ⏭", "Overslaan ⏭"); skip.onclick = () => skipIntro(); skip.focus(); }
}
function skipIntro() {
  if (!INTRO) return;
  const then = INTRO.then;
  INTRO = null;
  if (typeof stopSpeaking === "function") stopSpeaking(); // the storyteller stops with the film
  then();
}
function introText(html, big) {
  const el = $("introText");
  if (!el) return;
  el.innerHTML = html;
  el.className = big ? "big" : "";
}

function stepIntro() {
  if (!INTRO) return;
  const t = ++INTRO.t, film = INTRO.film;
  const line = film.lines.findIndex(([a, b]) => t >= a && t < b); // [from, to, text, big]
  if (line !== INTRO.line) {
    INTRO.line = line;
    introText(line >= 0 ? film.lines[line][2] : "", line >= 0 && film.lines[line][3]);
    if (line >= 0 && typeof speak === "function") speak(film.lines[line][2], true); // with the voices on, a storyteller reads it
  }
  if (film.music && typeof musicFollow === "function" && (t === 1 || film.music(t) !== film.music(t - 1))) musicFollow(); // the next scene's tune
  if (typeof hiss === "function") film.sound(t);
  if (t >= film.len) skipIntro();
}
// sounds, on the effects channel: the sea, thunder, the light going out, a little tune at the end (the music, on the
// music channel, is the film's music(t): a tune from MUSIC_THEMES per scene; the voices read the captions)
function introSounds(t) {
  if (t < 760 && t % 150 === 20) hiss(1.8, t < 330 ? 420 : 700, t < 330 ? 0.03 : 0.06, "effects", 0, 0.7);
  if (t === 470 || t === 600) { hiss(1.6, 160, 0.22, "effects", 0.05, 0.8); hiss(0.25, 1800, 0.08, "effects"); }
  if (t === 700) tone(420, 0.5, "sine", 0.05, -300);
  if (t === 1400) [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, "triangle", 0.05, 0, i * 0.14));
}

// ---------- drawing: the scenery pieces, shared with js/ending.js ----------
const lerp = (a, b, k) => a + (b - a) * k;
const clamp01 = (k) => Math.max(0, Math.min(1, k));
const wrapX = (v, m) => ((v % m) + m) % m;
function mixCol(a, b, k) { // two "#rrggbb" colours
  const p = (c, i) => parseInt(c.slice(1 + i * 2, 3 + i * 2), 16);
  return `rgb(${[0, 1, 2].map((i) => Math.round(lerp(p(a, i), p(b, i), k))).join(",")})`;
}
function mixHex(a, b, k) { // the same, as "#rrggbb", so it can be mixed again
  const p = (c, i) => parseInt(c.slice(1 + i * 2, 3 + i * 2), 16);
  return "#" + [0, 1, 2].map((i) => Math.round(lerp(p(a, i), p(b, i), clamp01(k))).toString(16).padStart(2, "0")).join("");
}
function fDisc(x, y, r) { g.beginPath(); g.arc(x, y, Math.max(0.5, r), 0, Math.PI * 2); g.fill(); }
function filmGrad(y0, y1, stops) {
  const gr = g.createLinearGradient(0, y0, 0, y1);
  stops.forEach((c, i) => gr.addColorStop(i / (stops.length - 1), c));
  return gr;
}
function filmSky(vw, y1, stops) { g.fillStyle = filmGrad(0, y1, stops); g.fillRect(-20, -20, vw + 40, y1 + 20); }
function filmGlow(x, y, r, col, a) { // a soft round light
  const p = (i) => parseInt(col.slice(1 + i * 2, 3 + i * 2), 16), c = `${p(0)},${p(1)},${p(2)}`;
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, `rgba(${c},${a})`); gr.addColorStop(0.4, `rgba(${c},${a * 0.45})`); gr.addColorStop(1, `rgba(${c},0)`);
  g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
}
function filmStars(vw, ymax, t, n, seed, a = 1) { // twinkling, a few big ones with a cross of light
  if (a <= 0) return;
  for (let i = 0; i < n; i++) {
    const x = Math.round(hash(i, seed) * vw), y = Math.round(Math.pow(hash(i, seed + 1), 1.3) * ymax), big = hash(i, seed + 2) > 0.9;
    const tw = 0.55 + 0.45 * Math.sin(t / (12 + hash(i, seed + 3) * 30) + i * 5);
    g.fillStyle = i % 5 ? "#fff6d8" : "#cfe0ff";
    g.globalAlpha = a * tw;
    if (big) {
      g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3);
      g.globalAlpha = a * tw * 0.35; g.fillRect(x - 3, y, 7, 1); g.fillRect(x, y - 3, 1, 7);
    } else g.fillRect(x, y, 1, 1);
  }
  g.globalAlpha = 1;
}
function filmShootingStar(x, y, k, a = 1) { // k 0..1 along its way
  if (k <= 0 || k >= 1) return;
  const hx = x + k * 90, hy = y + k * 36, fade = a * Math.sin(k * Math.PI);
  const gr = g.createLinearGradient(hx - 40, hy - 16, hx, hy);
  gr.addColorStop(0, "rgba(255,250,220,0)"); gr.addColorStop(1, `rgba(255,250,220,${fade})`);
  g.strokeStyle = gr; g.lineWidth = 1.5; g.beginPath(); g.moveTo(hx - 40, hy - 16); g.lineTo(hx, hy); g.stroke();
  g.fillStyle = `rgba(255,255,255,${fade})`; g.fillRect(Math.round(hx) - 1, Math.round(hy) - 1, 2, 2);
}
function filmMoon(x, y, r, a = 1) { // a full moon with a halo and grey seas
  if (a <= 0) return;
  g.globalAlpha = a;
  filmGlow(x, y, r * 5, "#dfe6ff", 0.22);
  g.fillStyle = "#fff6dc"; fDisc(x, y, r);
  g.fillStyle = "#e6dcbc"; fDisc(x - r * 0.32, y - r * 0.18, r * 0.3); fDisc(x + r * 0.28, y + r * 0.32, r * 0.22); fDisc(x + r * 0.38, y - r * 0.38, r * 0.13); fDisc(x - r * 0.1, y + r * 0.5, r * 0.1);
  g.fillStyle = "rgba(170,150,120,.28)"; g.beginPath(); g.arc(x, y, r, -Math.PI / 2, Math.PI / 2); g.ellipse(x, y, r * 0.5, r, 0, Math.PI / 2, -Math.PI / 2, true); g.fill();
  g.globalAlpha = 1;
}
function filmSun(x, y, r, core, glow, a = 1) {
  g.globalAlpha = a;
  filmGlow(x, y, r * 6, glow, 0.35);
  filmGlow(x, y, r * 2.2, core, 0.6);
  g.fillStyle = core; fDisc(x, y, r);
  g.fillStyle = "rgba(255,255,255,.5)"; fDisc(x - r * 0.25, y - r * 0.25, r * 0.55);
  g.globalAlpha = 1;
}
function filmRays(x, y, len, n, t, col, a) { // slow turning beams of light
  if (a <= 0) return;
  g.save(); g.translate(x, y); g.rotate(t / 400);
  for (let i = 0; i < n; i++) {
    g.rotate((Math.PI * 2) / n);
    const gr = g.createLinearGradient(0, 0, len, 0);
    gr.addColorStop(0, rgbaHex(col, a)); gr.addColorStop(1, rgbaHex(col, 0));
    g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0); g.lineTo(len, -len * 0.09); g.lineTo(len, len * 0.09); g.fill();
  }
  g.restore();
}
function rgbaHex(col, a) { const p = (i) => parseInt(col.slice(1 + i * 2, 3 + i * 2), 16); return `rgba(${p(0)},${p(1)},${p(2)},${a})`; }

// a puffy cloud: its shaded underside first, then its lit top
const CLOUD_PUFFS = [[-1.7, 0.25, 0.72], [-0.95, -0.28, 1.02], [0.1, -0.62, 1.28], [1.15, -0.22, 1], [1.9, 0.25, 0.7]];
function filmCloud(x, y, s, top, bottom, a = 1) {
  if (a <= 0) return;
  const u = s * 10;
  g.globalAlpha = a;
  g.fillStyle = bottom;
  for (const [px, py, r] of CLOUD_PUFFS) fDisc(x + px * u, y + py * u, r * u);
  g.beginPath(); g.ellipse(x + 0.1 * u, y + 0.35 * u, 2.25 * u, 0.6 * u, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = top;
  for (const [px, py, r] of CLOUD_PUFFS) fDisc(x + px * u - 0.1 * u, y + py * u - r * u * 0.24, r * u * 0.8);
  g.globalAlpha = 1;
}
// a rolling line of hills (bumps make it a line of trees), filled down to `bottom`
function filmHills(vw, base, amp, col, seed, off = 0, bottom = 2000, bumps = 0) {
  g.fillStyle = col; g.beginPath(); g.moveTo(-10, bottom);
  for (let x = -10; x <= vw + 14; x += 3) g.lineTo(x, hillY(x + off, base, amp, seed, bumps));
  g.lineTo(vw + 14, bottom); g.closePath(); g.fill();
}
function hillY(u, base, amp, seed, bumps = 0) {
  let y = base - amp * (0.55 + 0.3 * Math.sin(u / 97 + seed) + 0.15 * Math.sin(u / 41 + seed * 3));
  if (bumps) y -= bumps * Math.abs(Math.sin(u / 6 + seed)) * (0.55 + 0.45 * Math.sin(u / 23 + seed));
  return y;
}
// the sea from the horizon down: a gradient, a bright horizon, and wavelets bigger and faster near by
function filmSea(vw, y0, y1, top, bottom, t, wave, speed = 0.3, rough = 0) {
  g.fillStyle = filmGrad(y0, y1, [top, bottom]); g.fillRect(-20, y0, vw + 40, y1 - y0);
  g.fillStyle = wave; g.globalAlpha = 0.45; g.fillRect(-20, y0, vw + 40, 1); g.globalAlpha = 1;
  const rows = 11;
  for (let r = 0; r < rows; r++) {
    const d = (r + 1) / rows, y = y0 + 2 + (y1 - y0 - 3) * Math.pow(d, 1.5), len = Math.round(3 + d * 15);
    for (let i = 0; i < 5 + r; i++) {
      const x = wrapX(hash(i, r * 7 + 3) * (vw + 60) + t * speed * (0.3 + d) * (i % 2 ? 1 : 0.7), vw + 60) - 30;
      const yy = Math.round(y + Math.sin(t / (22 - rough * 10) + i * 2 + r) * (0.4 + rough * 2.5 * d));
      g.globalAlpha = (0.2 + 0.5 * d) * (0.55 + 0.45 * Math.sin(t / 25 + i * 3 + r));
      g.fillStyle = wave; g.fillRect(Math.round(x), yy, len, 1);
      if (d > 0.45) g.fillRect(Math.round(x) + 2, yy - 1, len - 4, 1);
    }
  }
  g.globalAlpha = 1;
}
function filmShimmer(x, y0, y1, w, col, t, a = 1) { // a reflection of a light on the water
  if (a <= 0) return;
  g.fillStyle = col;
  for (let y = y0 + 1, i = 0; y < y1; y += 2 + (i % 3 === 0), i++) {
    const d = (y - y0) / Math.max(1, y1 - y0), ww = w * (0.3 + 0.7 * (0.5 + 0.5 * Math.sin(t / 8 + i * 1.7))) * (0.7 + d * 0.9);
    g.globalAlpha = a * (1 - d * 0.75);
    g.fillRect(Math.round(x - ww / 2 + Math.sin(t / 13 + i) * 2), y, Math.max(1, Math.round(ww)), 1);
  }
  g.globalAlpha = 1;
}
function filmBird(x, y, s, t, col = OL) { // a little gull, wings flapping
  const f = Math.sin(t / 5 + x) * 3 * s;
  g.strokeStyle = col; g.lineWidth = 1.3; g.beginPath();
  g.moveTo(x - 5 * s, y - f); g.quadraticCurveTo(x - 2 * s, y - 2 * s, x, y); g.quadraticCurveTo(x + 2 * s, y - 2 * s, x + 5 * s, y - f); g.stroke();
}
function filmOak(x, gy, s, light, dark, fruit, sway = 0) { // a round tree with an outline and light from the top left
  x = Math.round(x);
  const th = Math.round(24 * s), tw = Math.round(7 * s);
  g.fillStyle = OL; g.fillRect(x - tw / 2 - 1, gy - th, tw + 2, th + 1);
  g.fillStyle = "#7a5030"; g.fillRect(x - tw / 2, gy - th, tw, th);
  g.fillStyle = "#5a3820"; g.fillRect(x + Math.round(tw / 6), gy - th, Math.ceil(tw / 3), th);
  g.fillStyle = "#9a6a40"; g.fillRect(x - tw / 2 + 1, gy - th, 1, th);
  const blobs = [[0, -38, 15], [-12, -30, 11], [12, -30, 11], [-6, -47, 10], [8, -46, 10]];
  const at = (b, r, dx = 0, dy = 0) => fDisc(x + (b[0] + dx) * s + sway * (-b[1] / 40), gy + (b[1] + dy) * s, r);
  g.fillStyle = OL; for (const b of blobs) at(b, b[2] * s + 1.5);
  g.fillStyle = dark; for (const b of blobs) at(b, b[2] * s);
  g.fillStyle = light; for (const b of blobs) at(b, b[2] * s * 0.72, -2, -3);
  g.fillStyle = "rgba(255,255,255,.18)"; for (const b of blobs) at(b, b[2] * s * 0.28, -5, -7);
  if (fruit) { g.fillStyle = fruit; for (const [a, b] of [[-10, -32], [7, -40], [12, -27], [-3, -46]]) g.fillRect(Math.round(x + a * s), Math.round(gy + b * s), Math.max(2, Math.round(2 * s)), Math.max(2, Math.round(2 * s))); }
}
function filmPine(x, gy, s, light, dark, snow) {
  x = Math.round(x);
  g.fillStyle = OL; g.fillRect(x - 3 * s, gy - 10 * s, 6 * s, 10 * s);
  g.fillStyle = "#6a4428"; g.fillRect(x - 2 * s, gy - 10 * s, 4 * s, 10 * s);
  for (let i = 0; i < 3; i++) {
    const by = gy - 8 * s - i * 11 * s, w = (16 - i * 4) * s, h = 18 * s;
    g.beginPath(); g.moveTo(x - w, by); g.lineTo(x, by - h); g.lineTo(x + w, by); g.closePath(); outlined(g, dark, 1.5);
    g.fillStyle = light; g.beginPath(); g.moveTo(x - w + 2, by - 1); g.lineTo(x, by - h + 2); g.lineTo(x - 1, by - 1); g.fill();
    if (snow) { g.fillStyle = snow; g.beginPath(); g.moveTo(x - w * 0.4, by - h * 0.6); g.lineTo(x, by - h + 1); g.lineTo(x + w * 0.4, by - h * 0.6); g.fill(); }
  }
}
function filmPalm(x, by, s, t, lean = 1, col = "#2f8a3a", light = "#58b84a") {
  const sw = Math.sin(t / 30 + x) * 1.5, tx = x + lean * 8 * s + sw, ty = by - 34 * s;
  g.strokeStyle = OL; g.lineWidth = 4 * s; g.beginPath(); g.moveTo(x, by); g.quadraticCurveTo(x + lean * 8 * s, by - 18 * s, tx, ty); g.stroke();
  g.strokeStyle = "#8a6038"; g.lineWidth = 2.4 * s; g.stroke();
  g.strokeStyle = "#6a4428"; g.lineWidth = 1;
  for (let i = 1; i < 6; i++) { const k = i / 6, px = lerp(x, tx, k) + Math.sin(k * 3) * lean * 3 * s, py = lerp(by, ty, k); g.beginPath(); g.moveTo(px - 2 * s, py); g.lineTo(px + 2 * s, py - 1); g.stroke(); }
  for (const a of [-2.9, -2.3, -1.6, -0.9, -0.25]) {
    const ex = tx + Math.cos(a) * 18 * s, ey = ty + Math.sin(a) * 7 * s + 8 * s;
    g.strokeStyle = OL; g.lineWidth = 4 * s; g.beginPath(); g.moveTo(tx, ty); g.quadraticCurveTo(tx + Math.cos(a) * 11 * s, ty + Math.sin(a) * 9 * s - 3 * s, ex, ey); g.stroke();
    g.strokeStyle = col; g.lineWidth = 2.6 * s; g.stroke();
    g.strokeStyle = light; g.lineWidth = 1; g.stroke();
  }
  g.fillStyle = "#6a4428"; fDisc(tx - 1.5 * s, ty + 2 * s, 2 * s); fDisc(tx + 2 * s, ty + 2.5 * s, 2 * s);
}
function filmTufts(vw, gy, off, col, seed, n = 30, h = 4) { // grass blades along the ground, moving with it
  g.fillStyle = col;
  const span = vw + 40;
  for (let i = 0; i < n; i++) {
    const x = Math.round(wrapX(hash(i, seed) * span - off, span) - 20), y = Math.round(gy + hash(i, seed + 1) * 6);
    g.fillRect(x, y - h, 1, h); g.fillRect(x + 2, y - h + 1, 1, h - 1); g.fillRect(x - 2, y - h + 2, 1, h - 2);
  }
}
function filmFlower(x, y, col) {
  x = Math.round(x); y = Math.round(y);
  g.fillStyle = "#3a7a34"; g.fillRect(x, y - 4, 1, 4);
  g.fillStyle = col; g.fillRect(x - 1, y - 6, 3, 1); g.fillRect(x, y - 7, 1, 3);
  g.fillStyle = "#ffe066"; g.fillRect(x, y - 6, 1, 1);
}
function filmFence(x0, x1, gy, col = "#e8dcc0", dark = "#a89878") {
  g.fillStyle = OL; g.fillRect(Math.round(x0), gy - 11, Math.round(x1 - x0), 3); g.fillRect(Math.round(x0), gy - 5, Math.round(x1 - x0), 3);
  g.fillStyle = col; g.fillRect(Math.round(x0), gy - 10, Math.round(x1 - x0), 1); g.fillRect(Math.round(x0), gy - 4, Math.round(x1 - x0), 1);
  for (let x = x0; x <= x1; x += 12) {
    const px = Math.round(x);
    g.fillStyle = OL; g.fillRect(px - 1, gy - 15, 5, 15);
    g.fillStyle = col; g.fillRect(px, gy - 14, 3, 14); g.fillStyle = dark; g.fillRect(px + 2, gy - 13, 1, 13);
    g.fillStyle = OL; g.fillRect(px, gy - 16, 3, 1);
  }
}
function filmBench(bx, gy) {
  bx = Math.round(bx);
  g.fillStyle = OL; g.fillRect(bx - 27, gy - 19, 54, 7); g.fillRect(bx - 23, gy - 13, 5, 13); g.fillRect(bx + 18, gy - 13, 5, 13); g.fillRect(bx - 27, gy - 31, 54, 9); g.fillRect(bx - 25, gy - 31, 4, 13); g.fillRect(bx + 21, gy - 31, 4, 13);
  g.fillStyle = "#b07a40"; g.fillRect(bx - 26, gy - 18, 52, 2); g.fillRect(bx - 26, gy - 30, 52, 3); g.fillRect(bx - 26, gy - 26, 52, 3);
  g.fillStyle = "#8a5a2c"; g.fillRect(bx - 26, gy - 16, 52, 2); g.fillRect(bx - 22, gy - 12, 3, 12); g.fillRect(bx + 19, gy - 12, 3, 12);
}
function filmBoat(x, y, s, sail, lamp, t) { // a little sailing boat, rocking
  g.save(); g.translate(Math.round(x), Math.round(y)); g.rotate(Math.sin(t / 18) * 0.06); g.scale(s, s);
  g.beginPath(); g.moveTo(-14, -4); g.lineTo(14, -4); g.lineTo(10, 3); g.lineTo(-10, 3); g.closePath(); outlined(g, "#8a4a2a", 1.5);
  g.fillStyle = "#e8d8b0"; g.fillRect(-13, -4, 26, 1);
  g.fillStyle = OL; g.fillRect(-1, -28, 2, 24);
  g.beginPath(); g.moveTo(1, -27); g.lineTo(13, -6); g.lineTo(1, -6); g.closePath(); outlined(g, sail, 1);
  g.beginPath(); g.moveTo(-1, -24); g.lineTo(-10, -6); g.lineTo(-1, -6); g.closePath(); outlined(g, sail, 1);
  if (lamp) { filmGlow(-10, -8, 10, "#ffd066", 0.6); g.fillStyle = "#ffe08a"; g.fillRect(-11, -10, 3, 3); }
  g.restore();
}
function filmBolt(x, y0, y1, seed, a) { // a branching bolt of lightning with a glow
  const pts = [[x, y0]];
  let bx = x;
  for (let k = 1; k <= 8; k++) { bx += (hash(k, seed) - 0.5) * 26; pts.push([bx, y0 + ((y1 - y0) * k) / 8]); }
  const line = (p, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); p.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.stroke(); };
  const branch = [pts[3], [pts[3][0] + 18, pts[3][1] + 14], [pts[3][0] + 26, pts[3][1] + 30]];
  line(pts, 7, `rgba(200,210,255,${0.25 * a})`); line(branch, 5, `rgba(200,210,255,${0.2 * a})`);
  line(pts, 2, `rgba(255,255,245,${a})`); line(branch, 1, `rgba(255,255,245,${a})`);
}
function filmRain(vw, vh, t, n, a) {
  if (a <= 0) return;
  g.strokeStyle = `rgba(190,200,210,${0.35 * a})`; g.lineWidth = 1; g.beginPath();
  for (let i = 0; i < n; i++) {
    const x = wrapX(hash(i, 91) * (vw + 80) + t * 3, vw + 80) - 40, y = wrapX(hash(i, 92) * vh + t * 9, vh + 20) - 10;
    g.moveTo(x, y); g.lineTo(x - 4, y + 10);
  }
  g.stroke();
}
function filmBubble(x, y, w, h) { // a white speech bubble with an outline and a tail
  g.beginPath(); g.roundRect(Math.round(x - w / 2), Math.round(y - h), w, h, 4); outlined(g, "#ffffff", 2);
  g.beginPath(); g.moveTo(x - 3, y - 1); g.lineTo(x, y + 4); g.lineTo(x + 3, y - 1); g.fillStyle = "#ffffff"; g.fill();
  g.strokeStyle = OL; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 3, y); g.lineTo(x, y + 4); g.lineTo(x + 3, y); g.stroke();
}

function drawIntro(alpha) {
  const { vw, vh } = view();
  if (!INTRO) return;
  g.save();
  INTRO.film.draw(INTRO.t + alpha, vw, vh);
  g.restore();
  present();
}
function introScenes(t, vw, vh) {
  g.save();
  if (t < 785) introNight(t, vw, vh);
  else if (t < 1140) introMorning(t, vw, vh);
  else introJourney(t, vw, vh);
  g.restore();
  // fades: in from black, between the night and the morning, and out at the end
  let dark = 0;
  if (t < 40) dark = 1 - t / 40;
  else if (t > 755 && t < 815) dark = 1 - Math.abs(t - 785) / 30;
  else if (t > 1120 && t < 1160) dark = 1 - Math.abs(t - 1140) / 20;
  else if (t > 1540) dark = (t - 1540) / 60;
  if (dark > 0) { g.fillStyle = `rgba(8,6,16,${clamp01(dark)})`; g.fillRect(0, 0, vw, vh); }
}

// 1. the bay at night, and the storm
function introNight(t, vw, vh) {
  const storm = clamp01((t - 330) / 220), y0 = Math.round(vh * 0.6);
  const flash = [470, 600].reduce((m, at) => Math.max(m, t >= at && t < at + 16 ? 1 - (t - at) / 16 : 0), 0);
  filmSky(vw, y0, [mixHex("#070c26", "#121014", storm), mixHex("#16245a", "#221e24", storm), mixHex("#3a4c8a", "#4a4034", storm)]);
  filmStars(vw, y0 * 0.85, t, 70, 1, 1 - storm * 1.3);
  filmMoon(Math.round(vw * 0.14), Math.round(vh * 0.17), 11, 1 - storm * 1.4);
  filmShootingStar(vw * 0.35, vh * 0.08, (t - 140) / 50, 1 - storm);
  // a few thin clouds on a calm night
  for (let i = 0; i < 4; i++) filmCloud(wrapX(hash(i, 3) * vw + t * 0.1, vw + 120) - 60, y0 * (0.25 + i * 0.12), 0.8 + hash(i, 4) * 0.6, "#2e3e78", "#1c2858", (1 - storm) * 0.6);
  // the far shore, with the lights of a village
  filmHills(vw, y0 + 1, 12, mixHex("#1a2450", "#24222a", storm), 2, 0, y0 + 2, 2.5);
  for (let i = 0; i < 9; i++) {
    const x = vw * (0.32 + i * 0.035) + hash(i, 5) * 8, on = (t + i * 40) % 300 > 12 && (storm < 0.8 || i % 3 === 0);
    if (on) { g.fillStyle = "#ffd878"; g.fillRect(Math.round(x), Math.round(hillY(x, y0 + 1, 12, 2) + 3), 1, 1); }
  }
  // storm clouds roll in from the left (the south), lit from inside by the lightning
  if (storm > 0) {
    for (let i = 0; i < 16; i++) {
      const cx = -180 + (vw + 300) * clamp01(storm * 1.4 - i * 0.04) * (0.35 + hash(i, 5) * 0.75) + Math.sin(t / 60 + i) * 6;
      const cy = 10 + hash(i, 6) * y0 * 0.55, s = 2.2 + hash(i, 7) * 2.2;
      filmCloud(cx, cy, s, mixCol(i % 2 ? "#4a4248" : "#5a5056", "#d8d8f0", flash * 0.7), mixCol("#26222a", "#8a8aa8", flash * 0.6), 0.95);
    }
  }
  for (const at of [470, 600]) if (t >= at && t < at + 14) filmBolt(vw * (at === 470 ? 0.42 : 0.62), 20, y0, at, 1 - (t - at) / 14);
  // the sea, rougher in the storm, with the moon on it
  filmSea(vw, y0, vh, mixHex("#1c3570", "#2a3030", storm), mixHex("#081430", "#101416", storm), t, storm > 0.5 ? "#b8bcb4" : "#8ab0f0", 0.25 + storm * 0.9, storm);
  filmShimmer(vw * 0.14, y0, vh, 22, "#fff2c8", t, (1 - storm * 1.4) * 0.8);
  // a little sailing boat with its lamp, home before the storm
  if (t < 430) filmBoat(vw * 0.3 + t * 0.35, y0 + 16 + Math.sin(t / 14) * 1.5, 1, "#f4ead0", true, t);
  // Timmy's house on the hill to the left, its window lit
  const hx = vw * 0.17;
  const hillAt = (x) => { // the height of the hill's top at x (along the first curve)
    let best = y0, bd = 1e9;
    for (let i = 0; i <= 60; i++) { const k = i / 60, cx = (1 - k) * (1 - k) * -10 + 2 * k * (1 - k) * (hx - 10) + k * k * (hx + 100), cy = (1 - k) * (1 - k) * (y0 - 18) + 2 * k * (1 - k) * (y0 - 46) + k * k * (y0 - 12); if (Math.abs(cx - x) < bd) { bd = Math.abs(cx - x); best = cy; } }
    return Math.round(best - 3);
  };
  const hy = hillAt(hx) + 1;
  // the hill runs down to a little beach and on under the water
  const hill = () => { g.beginPath(); g.moveTo(-10, vh); g.lineTo(-10, y0 - 18); g.quadraticCurveTo(hx - 10, y0 - 46, hx + 100, y0 - 12); g.quadraticCurveTo(hx + 140, y0, hx + 170, y0 + 4); g.lineTo(hx + 120, vh); g.closePath(); };
  hill(); g.fillStyle = mixCol("#c8b88a", "#5a564c", storm); g.fill();
  g.save(); g.translate(-6, -3); hill(); g.fillStyle = mixCol("#1f4a2c", "#2c2e2a", storm); g.fill();
  g.fillStyle = mixCol("#2e6a3a", "#3a3c36", storm); g.beginPath(); g.moveTo(-10, y0 - 18); g.quadraticCurveTo(hx - 10, y0 - 46, hx + 100, y0 - 12); g.quadraticCurveTo(hx - 10, y0 - 38, -10, y0 - 10); g.fill(); g.restore();
  // a path winding down from the door to a little jetty, tufts of grass
  g.strokeStyle = mixCol("#8a9a6a", "#4a4a42", storm); g.lineWidth = 3; g.beginPath(); g.moveTo(hx - 12, hy + 2); g.quadraticCurveTo(hx + 10, y0 + 14, hx + 70, y0 + 6); g.quadraticCurveTo(hx + 120, y0, hx + 150, y0 + 1); g.stroke();
  g.fillStyle = mixCol("#3a7a46", "#3e4038", storm); for (let i = 0; i < 26; i++) { const x = Math.round(hash(i, 8) * (hx + 120)), y = Math.round(Math.max(hillAt(x) + 6, y0 - 10) + hash(i, 9) * (vh - y0)); g.fillRect(x, y, 1, 3); g.fillRect(x + 2, y + 1, 1, 2); }
  g.fillStyle = OL; g.fillRect(Math.round(hx + 148), y0 - 1, 46, 3); for (let i = 0; i < 4; i++) g.fillRect(Math.round(hx + 150 + i * 13), y0, 2, 8);
  g.fillStyle = mixCol("#8a6a44", "#4a4238", storm); g.fillRect(Math.round(hx + 149), y0 - 1, 44, 1);
  filmOak(hx - 54, hillAt(hx - 60) + 3, 0.8, mixCol("#2e6a3a", "#3e403a", storm), mixCol("#1c4a28", "#2a2c28", storm), null, Math.sin(t / 20) * (1 + storm * 4));
  filmGlow(hx + 8, hy - 12, 30, "#ffcf66", 0.25);
  introHouse(hx, hy, 1, true, storm, { t, smoke: storm < 0.5 });
  filmFence(hx + 32, hx + 80, hillAt(hx + 56) + 3, mixCol("#c8bca0", "#7a7468", storm), mixCol("#8a806a", "#5a564e", storm));
  // the lighthouse on its cliff to the right
  const lx = Math.round(vw * 0.8), ly = y0 - 36;
  const lit = t < 620 || (t < 700 && hash(Math.floor(t / 4), 9) > 0.45);
  introCliff(lx, y0, storm, t);
  g.fillStyle = storm > 0.5 ? "rgba(16,22,24,.55)" : "rgba(10,24,60,.55)"; g.fillRect(lx - 80, y0 + 10, 180, 22); // its foot under the water
  introLighthouse(lx, ly, 1.25, lit, t, storm);
  if (lit) filmShimmer(lx, y0, vh, 14, "#ffe9a0", t, 0.35);
  if (t >= 700 && t < 780) for (let i = 0; i < 6; i++) { // a puff of smoke from the dark lamp
    const k = (t - 700) / 80;
    g.fillStyle = `rgba(130,130,130,${0.6 * (1 - k)})`;
    fDisc(lx + (i - 3) * 3 + k * 12, ly - 72 - k * 34 - i * 2, 3 + k * 7);
  }
  filmRain(vw, vh, t, 90, clamp01((storm - 0.4) * 2));
  if (storm > 0) introAsh(t, vw, vh, Math.round(storm * 110), 1.2 + storm);
  if (flash > 0) { g.fillStyle = `rgba(240,240,255,${0.45 * flash})`; g.fillRect(0, 0, vw, vh); }
}

function introHill(cx, y, r, col) {
  g.fillStyle = col; g.beginPath(); g.ellipse(cx, y + 10, r, 34, 0, Math.PI, 0); g.fill();
  g.fillRect(cx - r, y + 10, r * 2, 400);
}
// a rocky headland: faces lit from the left, grass on top, the sea foaming at its foot
function introCliff(lx, y0, storm, t = 0) {
  const c = (a, b) => mixCol(a, b, storm);
  g.fillStyle = c("#262038", "#1e1c1e"); g.beginPath(); g.moveTo(lx - 78, y0 + 30); g.lineTo(lx - 54, y0 - 26); g.lineTo(lx - 20, y0 - 38); g.lineTo(lx + 34, y0 - 38); g.lineTo(lx + 58, y0 - 20); g.lineTo(lx + 96, y0 + 30); g.closePath(); g.fill();
  g.fillStyle = c("#3c3458", "#2e2c2e"); g.beginPath(); g.moveTo(lx - 74, y0 + 30); g.lineTo(lx - 52, y0 - 24); g.lineTo(lx - 22, y0 - 34); g.lineTo(lx - 30, y0 + 2); g.lineTo(lx - 48, y0 + 30); g.closePath(); g.fill();
  g.fillStyle = c("#4e4672", "#3a3838"); g.beginPath(); g.moveTo(lx - 22, y0 - 34); g.lineTo(lx + 10, y0 - 36); g.lineTo(lx - 4, y0 - 8); g.lineTo(lx - 30, y0 + 2); g.closePath(); g.fill();
  g.fillStyle = c("#1a1628", "#161416"); g.beginPath(); g.moveTo(lx + 34, y0 - 36); g.lineTo(lx + 58, y0 - 20); g.lineTo(lx + 96, y0 + 30); g.lineTo(lx + 50, y0 + 30); g.lineTo(lx + 30, y0 - 6); g.closePath(); g.fill();
  g.strokeStyle = c("#1a1430", "#141214"); g.lineWidth = 1; g.beginPath(); g.moveTo(lx - 40, y0 - 14); g.lineTo(lx - 34, y0 + 8); g.moveTo(lx + 6, y0 - 20); g.lineTo(lx + 16, y0 + 4); g.moveTo(lx - 60, y0 + 6); g.lineTo(lx - 50, y0 + 20); g.stroke();
  g.fillStyle = c("#2a5a3a", "#34382e"); g.beginPath(); g.moveTo(lx - 56, y0 - 26); g.lineTo(lx - 20, y0 - 40); g.lineTo(lx + 36, y0 - 40); g.lineTo(lx + 58, y0 - 22); g.lineTo(lx + 40, y0 - 30); g.lineTo(lx - 24, y0 - 33); g.closePath(); g.fill();
  g.fillStyle = c("#3e7a4a", "#44483a"); g.fillRect(lx - 20, y0 - 40, 50, 2);
  // foam at its foot, more in the storm
  for (let i = 0; i < 8; i++) {
    const p = (t / (50 - storm * 25) + i * 0.37) % 1, x = lx - 74 + i * 22 + Math.sin(i * 3) * 5;
    g.fillStyle = `rgba(230,240,255,${(0.5 + storm * 0.4) * (1 - p)})`;
    g.beginPath(); g.ellipse(x, y0 + 26 - p * (2 + storm * 10), 4 + p * (6 + storm * 6), 1 + p * (1 + storm * 2), 0, 0, Math.PI * 2); g.fill();
  }
}
// the lighthouse: white with red bands, a gallery with railings, a lamp room of glass and a dome; its beam turns round
function introLighthouse(lx, ly, s, lit, t, storm) {
  const w0 = 14 * s, w1 = 9 * s, h = 46 * s, lampY = ly - h - 8 * s;
  if (lit) {
    const a = t / 40, cs = Math.cos(a), len = 360 * s * Math.abs(cs), dir = cs > 0 ? 1 : -1, spread = (12 + 10 * Math.abs(Math.sin(a))) * s;
    for (const [w, al] of [[2.2, 0.16], [1, 0.4]]) {
      const gr = g.createLinearGradient(lx, 0, lx + dir * len, 0);
      gr.addColorStop(0, `rgba(255,238,160,${al})`); gr.addColorStop(1, "rgba(255,238,160,0)");
      g.fillStyle = gr; g.beginPath(); g.moveTo(lx, lampY); g.lineTo(lx + dir * len, lampY - spread * w); g.lineTo(lx + dir * len, lampY + spread * w); g.closePath(); g.fill();
    }
    filmGlow(lx, lampY, 34 * s, "#ffe48a", 0.5);
  }
  const band = (i) => mixCol(i % 2 ? "#d8473c" : "#f6f0e4", i % 2 ? "#6a3a34" : "#9a968c", storm * 0.6);
  g.fillStyle = OL; g.beginPath(); g.moveTo(lx - w0 - 2, ly + 2); g.lineTo(lx - w1 - 2, ly - h - 1); g.lineTo(lx + w1 + 2, ly - h - 1); g.lineTo(lx + w0 + 2, ly + 2); g.fill();
  for (let i = 0; i < 4; i++) {
    const ya = ly - (h * i) / 4, yb = ly - (h * (i + 1)) / 4, wa = lerp(w0, w1, i / 4), wb = lerp(w0, w1, (i + 1) / 4);
    g.fillStyle = band(i); g.beginPath(); g.moveTo(lx - wa, ya); g.lineTo(lx - wb, yb); g.lineTo(lx + wb, yb); g.lineTo(lx + wa, ya); g.fill();
  }
  // shade on the right side, a light stripe on the left
  g.fillStyle = "rgba(20,14,40,.28)"; g.beginPath(); g.moveTo(lx + w0 * 0.35, ly); g.lineTo(lx + w1 * 0.35, ly - h); g.lineTo(lx + w1, ly - h); g.lineTo(lx + w0, ly); g.fill();
  g.fillStyle = "rgba(255,255,255,.22)"; g.beginPath(); g.moveTo(lx - w0 * 0.7, ly); g.lineTo(lx - w1 * 0.7, ly - h); g.lineTo(lx - w1 * 0.45, ly - h); g.lineTo(lx - w0 * 0.45, ly); g.fill();
  // a door and two little windows
  g.fillStyle = OL; g.fillRect(Math.round(lx - 3 * s), Math.round(ly - 9 * s), Math.round(6 * s), Math.round(9 * s));
  g.fillStyle = "#6a4428"; g.fillRect(Math.round(lx - 2 * s), Math.round(ly - 8 * s), Math.round(4 * s), Math.round(8 * s));
  for (const wy of [0.45, 0.75]) { g.fillStyle = OL; g.fillRect(Math.round(lx - 2 * s), Math.round(ly - h * wy - 2 * s), Math.round(4 * s), Math.round(4 * s)); g.fillStyle = lit ? "#ffd866" : "#4a5468"; g.fillRect(Math.round(lx - s), Math.round(ly - h * wy - s), Math.round(2 * s), Math.round(2 * s)); }
  // the gallery with its railing
  g.fillStyle = OL; g.fillRect(Math.round(lx - w1 - 5 * s), Math.round(ly - h - 3), Math.round((w1 + 5 * s) * 2), 4);
  g.fillStyle = mixCol("#3a3a4a", "#2a2a2a", storm); g.fillRect(Math.round(lx - w1 - 4 * s), Math.round(ly - h - 2), Math.round((w1 + 4 * s) * 2), 2);
  g.fillStyle = OL; g.fillRect(Math.round(lx - w1 - 5 * s), Math.round(ly - h - 7 * s), Math.round((w1 + 5 * s) * 2), 1);
  for (let x = -w1 - 5 * s; x <= w1 + 5 * s; x += 3 * s) g.fillRect(Math.round(lx + x), Math.round(ly - h - 7 * s), 1, Math.round(5 * s));
  // the lamp room: glass panes between posts
  const lw = 7 * s, lh = 11 * s, top = ly - h - 3 - lh;
  g.fillStyle = OL; g.fillRect(Math.round(lx - lw - 1), Math.round(top - 1), Math.round(lw * 2 + 2), Math.round(lh + 2));
  if (lit) {
    const gr = g.createRadialGradient(lx, top + lh / 2, 0, lx, top + lh / 2, lw);
    gr.addColorStop(0, "#ffffff"); gr.addColorStop(0.5, "#fff0a0"); gr.addColorStop(1, "#ffc840");
    g.fillStyle = gr;
  } else g.fillStyle = mixCol("#3c4458", "#33353a", storm);
  g.fillRect(Math.round(lx - lw), Math.round(top), Math.round(lw * 2), Math.round(lh));
  if (!lit) { g.fillStyle = "rgba(200,220,255,.25)"; g.fillRect(Math.round(lx - lw + 1), Math.round(top + 1), Math.round(2 * s), Math.round(lh - 2)); }
  g.fillStyle = OL; for (const f of [-0.35, 0.35]) g.fillRect(Math.round(lx + f * lw * 2), Math.round(top), 1, Math.round(lh));
  // the dome, with a ball and a vane
  g.beginPath(); g.moveTo(lx - lw - 3 * s, top); g.quadraticCurveTo(lx - lw, top - 9 * s, lx, top - 10 * s); g.quadraticCurveTo(lx + lw, top - 9 * s, lx + lw + 3 * s, top); g.closePath();
  outlined(g, mixCol("#c23a30", "#5a302c", storm * 0.6), 1.5);
  g.fillStyle = "rgba(255,255,255,.3)"; g.fillRect(Math.round(lx - lw + 1), Math.round(top - 4 * s), Math.round(3 * s), Math.max(1, Math.round(2 * s)));
  g.fillStyle = OL; g.fillRect(Math.round(lx), Math.round(top - 15 * s), 1, Math.round(6 * s)); fDisc(lx + 0.5, top - 10 * s, 1.6 * s);
  g.fillRect(Math.round(lx - 3 * s), Math.round(top - 14 * s), Math.round(6 * s), 1);
}
// Timmy's house: a cottage with a gable, roof tiles, a chimney, a window with a flower box and a door
function introHouse(cx, by, s, lit, storm = 0, o = {}) {
  const w = 44 * s, h = 26 * s, x = Math.round(cx - w / 2), y = Math.round(by - h), rh = 22 * s, d = 8 * s;
  const st = storm * 0.7, wall = mixCol("#f2e2c0", "#8e8678", st), side = mixCol("#c8b490", "#6e6860", st), roof = mixCol("#c4443a", "#6a3a34", st), roofSide = mixCol("#9a3028", "#4e2c28", st);
  // the side wall and the roof going back, for depth
  g.fillStyle = OL; g.beginPath(); g.moveTo(x + w, y + h + 1); g.lineTo(x + w + d + 1, y + h - d * 0.5); g.lineTo(x + w + d + 1, y - d * 0.5); g.lineTo(cx + d, y - rh - d * 0.5 - 1); g.lineTo(cx, y - rh - 1); g.closePath(); g.fill();
  g.fillStyle = side; g.beginPath(); g.moveTo(x + w, y + h); g.lineTo(x + w + d, y + h - d * 0.5); g.lineTo(x + w + d, y - d * 0.5); g.lineTo(x + w, y); g.fill();
  g.fillStyle = roofSide; g.beginPath(); g.moveTo(cx, y - rh); g.lineTo(cx + d, y - rh - d * 0.5); g.lineTo(x + w + 6 * s + d, y + 1 - d * 0.5); g.lineTo(x + w + 6 * s, y + 1); g.fill();
  g.strokeStyle = mixCol("#7a2620", "#3e2420", st); g.lineWidth = 1;
  for (let i = 1; i < 4; i++) { const k = i / 4; g.beginPath(); g.moveTo(lerp(cx, x + w + 6 * s, k), lerp(y - rh, y + 1, k)); g.lineTo(lerp(cx, x + w + 6 * s, k) + d, lerp(y - rh, y + 1, k) - d * 0.5); g.stroke(); }
  // the chimney
  const chx = Math.round(x + w - 13 * s);
  g.fillStyle = OL; g.fillRect(chx - 1, Math.round(y - 21 * s), Math.round(8 * s) + 2, Math.round(14 * s));
  g.fillStyle = mixCol("#a85a44", "#5a4440", st); g.fillRect(chx, Math.round(y - 20 * s), Math.round(8 * s), Math.round(13 * s));
  g.fillStyle = mixCol("#8a4434", "#4a3634", st); for (let r = 0; r < 3; r++) g.fillRect(chx, Math.round(y - 20 * s + (r * 4 + 3) * s), Math.round(8 * s), 1);
  g.fillStyle = OL; g.fillRect(chx - 2, Math.round(y - 22 * s), Math.round(8 * s) + 4, Math.round(2 * s) + 1);
  if (o.smoke) for (let i = 0; i < 6; i++) {
    const p = ((o.t || 0) * 0.5 + i * 20) % 120 / 120;
    g.fillStyle = `rgba(220,220,230,${0.45 * (1 - p)})`; fDisc(chx + 4 * s + p * 18 * s + Math.sin(i + (o.t || 0) / 30) * 2, y - 24 * s - p * 30 * s, (2 + p * 5) * s);
  }
  // the front wall with its gable
  g.fillStyle = OL; g.fillRect(x - 1, y - 1, w + 2, h + 2);
  g.fillStyle = wall; g.fillRect(x, y, w, h);
  g.fillStyle = mixCol("#e2cfa8", "#7e766a", st); g.fillRect(x, y + h - 4 * s, w, 4 * s);
  g.fillStyle = mixCol("#b8a888", "#5e5850", st); for (let i = 0; i < w; i += 6 * s) g.fillRect(Math.round(x + i), Math.round(y + h - 4 * s), 1, Math.round(4 * s));
  g.beginPath(); g.moveTo(x + 2 * s, y); g.lineTo(cx, y - rh + 4 * s); g.lineTo(x + w - 2 * s, y); g.closePath(); g.fillStyle = wall; g.fill();
  if (s >= 1.5) { g.fillStyle = OL; fDisc(cx, y - rh * 0.4, 4 * s); g.fillStyle = lit ? "#ffd866" : mixCol("#7a8aa0", "#5a6070", st); fDisc(cx, y - rh * 0.4, 3 * s); g.fillStyle = OL; g.fillRect(Math.round(cx), Math.round(y - rh * 0.4 - 3 * s), 1, Math.round(6 * s)); }
  // the roof edges, thick, with tiles
  for (const [lw, col] of [[7 * s, OL], [5 * s, roof]]) { g.strokeStyle = col; g.lineWidth = lw; g.lineCap = "round"; g.beginPath(); g.moveTo(x - 4 * s, y + 2 * s); g.lineTo(cx, y - rh); g.lineTo(x + w + 4 * s, y + 2 * s); g.stroke(); }
  g.lineCap = "butt";
  g.strokeStyle = mixCol("#e8685a", "#7a4a44", st); g.lineWidth = Math.max(1, s); g.beginPath(); g.moveTo(x - 3 * s, y); g.lineTo(cx, y - rh - 1.5 * s); g.stroke();
  // ash on the roof
  if (o.ash) { g.strokeStyle = "rgba(196,194,188,.95)"; g.lineWidth = 2.5 * s; g.beginPath(); g.moveTo(x - 2 * s, y - 1 * s); g.lineTo(cx, y - rh - 2.5 * s); g.lineTo(x + w + 2 * s, y - 1 * s); g.stroke(); }
  // the door, with a frame, a knob and a step
  const dx = Math.round(x + 6 * s), dw = Math.round(10 * s), dh = Math.round(16 * s), dy = Math.round(y + h - dh);
  g.fillStyle = OL; g.fillRect(dx - 2, dy - 2, dw + 4, dh + 2);
  g.fillStyle = mixCol("#e8d8b0", "#7a7468", st); g.fillRect(dx - 1, dy - 1, dw + 2, dh + 1);
  if (o.open) { g.fillStyle = "#2a1a14"; g.fillRect(dx, dy, dw, dh); g.fillStyle = lit ? "rgba(255,200,100,.35)" : "rgba(255,220,160,.15)"; g.fillRect(dx, dy + dh - 3 * s, dw, 3 * s); }
  else {
    g.fillStyle = mixCol("#8a5a3a", "#4e3a30", st); g.fillRect(dx, dy, dw, dh);
    g.fillStyle = mixCol("#6a4428", "#3e2e26", st); g.fillRect(dx + Math.round(2 * s), dy + Math.round(2 * s), dw - Math.round(4 * s), Math.round(5 * s)); g.fillRect(dx + Math.round(2 * s), dy + Math.round(9 * s), dw - Math.round(4 * s), Math.round(5 * s));
    g.fillStyle = "#ffd24a"; g.fillRect(dx + dw - Math.round(3 * s), dy + Math.round(8 * s), Math.max(1, Math.round(s)), Math.max(1, Math.round(s)));
  }
  g.fillStyle = OL; g.fillRect(dx - 3 * s, y + h, dw + 6 * s, Math.max(2, 2 * s)); g.fillStyle = mixCol("#a8a090", "#6a6660", st); g.fillRect(dx - 2 * s, y + h, dw + 4 * s, Math.max(1, s));
  // the window: a frame, a cross, shutters and a box of flowers
  const wx = Math.round(x + w - 18 * s), wy = Math.round(y + 6 * s), ww = Math.round(10 * s), wh = Math.round(9 * s);
  g.fillStyle = mixCol("#3a7a8a", "#3a4a50", st); g.fillRect(wx - Math.round(4 * s), wy, Math.round(3 * s), wh); g.fillRect(wx + ww + Math.round(s), wy, Math.round(3 * s), wh);
  g.fillStyle = OL; g.fillRect(wx - 1, wy - 1, ww + 2, wh + 2);
  if (lit) { const gr = g.createLinearGradient(0, wy, 0, wy + wh); gr.addColorStop(0, "#fff0a0"); gr.addColorStop(1, "#ffb840"); g.fillStyle = gr; }
  else g.fillStyle = mixCol("#8aa4c0", "#5a6070", st);
  g.fillRect(wx, wy, ww, wh);
  if (!lit) { g.fillStyle = "rgba(255,255,255,.4)"; g.fillRect(wx + 1, wy + 1, Math.max(1, Math.round(2 * s)), Math.max(1, Math.round(2 * s))); }
  g.fillStyle = mixCol("#f6f0e0", "#8a8478", st); g.fillRect(wx + Math.round(ww / 2), wy, 1, wh); g.fillRect(wx, wy + Math.round(wh / 2), ww, 1);
  g.fillStyle = OL; g.fillRect(wx - 2, wy + wh, ww + 4, Math.max(2, Math.round(3 * s)));
  g.fillStyle = mixCol("#8a5a3a", "#4e3a30", st); g.fillRect(wx - 1, wy + wh + 1, ww + 2, Math.max(1, Math.round(2 * s)));
  if (s >= 1) for (let i = 0; i < 4; i++) { g.fillStyle = o.ash ? "#b8b0a8" : ["#ff6a8a", "#ffd24a", "#ff8a3a", "#c86ae8"][i]; fDisc(wx + 1 + i * (ww - 2) / 3, wy + wh, Math.max(1, s)); }
}
function introAsh(t, vw, vh, n, speed) { // grey flakes drifting down and to the right, some tumbling
  for (let i = 0; i < n; i++) {
    const x = wrapX(hash(i, 11) * (vw + 60) + t * speed * (0.6 + hash(i, 12)) + Math.sin(t / 30 + i) * 8, vw + 60) - 30;
    const y = wrapX(hash(i, 13) * vh + t * (0.5 + hash(i, 14) * 0.6), vh);
    g.fillStyle = i % 3 ? "rgba(178,174,168,.8)" : "rgba(110,106,104,.8)";
    if (i % 4 === 0) g.fillRect(Math.round(x), Math.round(y), (t + i * 7) % 20 < 10 ? 3 : 1, 2);
    else g.fillRect(Math.round(x), Math.round(y), 2, 2);
  }
}

// Timmy, with the game's own drawing of him
function introTimmy(x, groundY, face, walking, t) {
  g.fillStyle = "rgba(0,0,0,.25)"; g.beginPath(); g.ellipse(x, groundY + 2, 12, 4, 0, 0, Math.PI * 2); g.fill();
  const keep = P;
  P = { x: x - 11, y: groundY - 40, px: x - 11, py: groundY - 40, w: 22, h: 40, vx: walking ? face * 2 : 0, vy: 0, onGround: true, face, walk: walking ? t * 0.3 : 0, inv: 0, slide: 0, climb: false, glide: false, hook: null, tilt: 0 };
  drawPlayer(P.x, P.y, t);
  P = keep;
}
// the ground in front: a grassy bank, a sandy path with an edge of stones and pebbles
function filmPath(vw, vh, gy, off, grass, grassDark, sand, sandDark) {
  g.fillStyle = filmGrad(gy - 34, vh, [grass, grassDark]); g.fillRect(-10, gy - 34, vw + 20, vh - gy + 34);
  g.fillStyle = grassDark; for (let x = -10; x < vw + 10; x += 3) { const h = 1 + Math.round(hash(Math.floor(wrapX(x + off, 3000)), 33) * 2); g.fillRect(x, gy - 34 - h, 2, h); }
  g.fillStyle = sandDark; g.fillRect(-10, gy - 6, vw + 20, 14);
  g.fillStyle = sand; g.fillRect(-10, gy - 5, vw + 20, 11);
  const span = vw + 40;
  for (let i = 0; i < 40; i++) { // pebbles
    const x = Math.round(wrapX(hash(i, 34) * span - off, span) - 20), y = gy - 4 + Math.round(hash(i, 35) * 9);
    g.fillStyle = sandDark; g.fillRect(x, y, 2 + (i % 3 === 0), 1);
  }
  for (let i = 0; i < 26; i++) { // stones along the far edge
    const x = Math.round(wrapX(i * (span / 26) + hash(i, 36) * 10 - off, span) - 20);
    g.fillStyle = OL; g.fillRect(x - 1, gy - 8, 7, 4); g.fillStyle = "#b8b0a0"; g.fillRect(x, gy - 8, 5, 3); g.fillStyle = "#d8d0c0"; g.fillRect(x, gy - 8, 3, 1);
  }
}

// 2. the morning: ash on the grass, the house up close, Timmy steps out and sees the dark lighthouse far away
function introMorning(t, vw, vh) {
  const y0 = Math.round(vh * 0.46), gy = Math.round(vh * 0.7);
  filmSky(vw, y0, ["#8a94a2", "#b8b4ac", "#e6d4ac"]);
  filmSun(vw * 0.62, y0 - 34, 12, "#fff4d0", "#f0d8a0", 0.75);
  for (let i = 0; i < 5; i++) filmCloud(wrapX(hash(i, 20) * vw + t * 0.08, vw + 140) - 70, y0 * (0.18 + i * 0.13), 1.6 + hash(i, 21), "#b4aea6", "#8a8682", 0.75);
  for (let i = 0; i < 4; i++) { g.fillStyle = "rgba(200,190,170,.35)"; g.fillRect(0, Math.round(y0 * (0.55 + i * 0.1)), vw, 2); } // bands of haze
  // the far shore and the sea, grey with ash
  filmHills(vw, y0 + 1, 10, "#7a8494", 4, 0, y0 + 2, 2);
  filmSea(vw, y0, gy - 30, "#6a8296", "#7e94a4", t, "#c8d4dc", 0.2, 0);
  filmShimmer(vw * 0.62, y0, gy - 30, 18, "#fff0d0", t, 0.45);
  for (let i = 0; i < 14; i++) { g.fillStyle = "rgba(150,150,146,.55)"; g.beginPath(); g.ellipse(wrapX(hash(i, 27) * vw + t * 0.1, vw), y0 + 6 + hash(i, 28) * (gy - 40 - y0), 6 + hash(i, 29) * 10, 1.2, 0, 0, Math.PI * 2); g.fill(); }
  // the dark lighthouse far away on its rock, a wisp of smoke still curling from its lamp
  const lx = Math.round(vw * 0.84);
  g.fillStyle = "#4e4a5a"; g.beginPath(); g.moveTo(lx - 36, y0 + 7); g.lineTo(lx - 22, y0 - 8); g.lineTo(lx + 20, y0 - 11); g.lineTo(lx + 40, y0 + 7); g.fill();
  g.fillStyle = "#5e5a6a"; g.beginPath(); g.moveTo(lx - 36, y0 + 7); g.lineTo(lx - 22, y0 - 8); g.lineTo(lx - 6, y0 - 9); g.lineTo(lx - 14, y0 + 7); g.fill();
  g.fillStyle = "rgba(230,240,255,.6)"; for (let i = 0; i < 6; i++) g.fillRect(Math.round(lx - 34 + i * 13 + Math.sin(t / 20 + i) * 2), y0 + 6, 6, 1);
  introLighthouse(lx, y0 - 10, 0.6, false, t, 0.3);
  for (let i = 0; i < 4; i++) { const p = ((t * 0.4 + i * 25) % 100) / 100; g.fillStyle = `rgba(120,118,120,${0.5 * (1 - p)})`; fDisc(lx + p * 10, y0 - 50 - p * 20, 1.5 + p * 3); }
  // the grass, grey with ash, and the path
  filmPath(vw, vh, gy, 0, "#7a9058", "#5a6e40", "#d4c294", "#a8946a");
  for (let i = 0; i < 26; i++) { // drifts of ash
    g.fillStyle = i % 2 ? "rgba(186,184,176,.9)" : "rgba(160,158,152,.85)";
    g.beginPath(); g.ellipse(hash(i, 22) * vw, gy - 28 + hash(i, 23) * 18, 6 + hash(i, 24) * 14, 1.5 + hash(i, 25) * 1.5, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(hash(i, 26) * vw, gy + 12 + hash(i, 30) * (vh - gy - 12), 8 + hash(i, 24) * 16, 2 + hash(i, 25) * 2, 0, 0, Math.PI * 2); g.fill();
  }
  // the garden: an apple tree, a fence and drooping grey flowers
  const hx = Math.round(vw * 0.22);
  filmOak(hx - 92, gy - 22, 1.5, "#6a8a54", "#4a6a3c", "#a86a5a", Math.sin(t / 40) * 1.5);
  g.fillStyle = "rgba(190,188,180,.85)"; for (let i = 0; i < 7; i++) g.fillRect(Math.round(hx - 92 - 20 + i * 6), Math.round(gy - 22 - 72 + (i % 3) * 3), 5, 2);
  filmFence(hx + 60, hx + 60 + vw * 0.32, gy - 22, "#d8ceb4", "#a89c80");
  for (let i = 0; i < 7; i++) filmFlower(hx + 70 + i * 22 + hash(i, 37) * 8, gy - 22, "#a8a49c");
  // the mailbox
  const mb = hx + 70;
  g.fillStyle = OL; g.fillRect(mb - 1, gy - 30, 3, 26); g.fillRect(mb - 7, gy - 40, 14, 11);
  g.fillStyle = "#3a6ab0"; g.fillRect(mb - 6, gy - 39, 12, 9); g.fillStyle = "#c83a30"; g.fillRect(mb + 6, gy - 44, 1, 6); g.fillRect(mb + 6, gy - 44, 4, 3);
  g.fillStyle = "rgba(196,194,188,.95)"; g.fillRect(mb - 6, gy - 40, 12, 2);
  // the house up close: the door opens and Timmy steps out
  introHouse(hx, gy - 4, 2.2, false, 0, { open: t > 830, ash: true });
  const doorX = hx - 48 * 1.1 + 11;
  if (t > 845) {
    const k = clamp01((t - 845) / 80), x = doorX + 12 + k * 120;
    introTimmy(Math.round(x), gy, 1, k < 1, t);
    if (t > 960) { // he sees it: a "!" in a bubble over his head
      const by = gy - 50 + (t < 975 ? (975 - t) : 0);
      filmBubble(Math.round(x), by, 14, 18);
      g.fillStyle = OL; g.fillRect(Math.round(x) - 1, by - 15, 3, 8); g.fillRect(Math.round(x) - 1, by - 5, 3, 3);
    }
  }
  introAsh(t, vw, vh, 40, 0.4);
}

// 3. he sets off: the land scrolls by, and far in the south a mountain smokes in the sea
function introJourney(t, vw, vh) {
  const k = t - 1140, gy = Math.round(vh * 0.7), y0 = Math.round(vh * 0.46), off = k * 1.3;
  filmSky(vw, y0, ["#4a90d8", "#8cc0ec", "#dcefff"]);
  filmSun(vw * 0.12, vh * 0.12, 13, "#fff8d8", "#ffe8a0");
  for (let i = 0; i < 6; i++) filmCloud(wrapX(hash(i, 31) * (vw + 200) - off * (0.06 + i * 0.015), vw + 200) - 100, 22 + hash(i, 32) * y0 * 0.45, 1.2 + hash(i, 33) * 1.4, "#ffffff", "#c4daf0");
  for (let i = 0; i < 4; i++) filmBird(wrapX(vw * 0.2 + i * 18 + k * 0.6, vw + 80) - 40, vh * 0.16 + (i % 2) * 7 + Math.sin(k / 30 + i) * 2, 1, t + i * 7, "#2a3450");
  // far blue mountains, then the sea with the volcano coming into view, with its plume of smoke
  filmHills(vw, y0 - 2, 34, "#9ab8d8", 7, off * 0.04, y0 + 1);
  filmSea(vw, y0, gy - 30, "#3a88c8", "#5aa0d8", t, "#e0f0ff", 0.25, 0);
  const vx = Math.round(vw * 0.9 - k * 0.08);
  g.fillStyle = "#5a5060"; g.beginPath(); g.moveTo(vx - 54, y0 + 3); g.lineTo(vx - 9, y0 - 36); g.lineTo(vx + 9, y0 - 37); g.lineTo(vx + 54, y0 + 3); g.fill();
  g.fillStyle = "#7a7080"; g.beginPath(); g.moveTo(vx - 54, y0 + 3); g.lineTo(vx - 9, y0 - 36); g.lineTo(vx - 2, y0 - 36); g.lineTo(vx - 22, y0 + 3); g.fill();
  g.fillStyle = "#4a8a5a"; g.beginPath(); g.ellipse(vx, y0 + 3, 60, 5, 0, Math.PI, 0); g.fill();
  filmGlow(vx, y0 - 37, 14, "#ff8a3a", 0.7);
  g.fillStyle = "#ffa04a"; g.fillRect(vx - 7, y0 - 38, 14, 2);
  for (let i = 0; i < 14; i++) {
    const p = ((t * 0.6 + i * 10) % 140) / 140, px = vx + p * 46 + Math.sin(i + t / 40) * 4, py = y0 - 42 - p * 96, r = 5 + p * 17;
    g.fillStyle = `rgba(70,64,72,${0.7 * (1 - p)})`; fDisc(px, py, r);
    g.fillStyle = `rgba(130,124,130,${0.6 * (1 - p)})`; fDisc(px - r * 0.25, py - r * 0.3, r * 0.65);
  }
  // hills with lines of trees, a farm, and the near grass and the path
  filmHills(vw, gy - 30, 30, "#86b47a", 11, off * 0.25, gy, 3);
  for (let i = 0; i < 3; i++) { // little farms on the hills
    const span = vw + 300, fx = wrapX(i * 260 + 90 - off * 0.25, span) - 150, fy = hillY(fx + off * 0.25, gy - 30, 30, 11, 0) + 4;
    g.fillStyle = "#f2e8d0"; g.fillRect(Math.round(fx) - 6, Math.round(fy) - 6, 12, 6); g.fillStyle = "#c4443a"; g.beginPath(); g.moveTo(fx - 8, fy - 6); g.lineTo(fx, fy - 12); g.lineTo(fx + 8, fy - 6); g.fill();
  }
  filmHills(vw, gy - 24, 18, "#6aa45a", 13, off * 0.5, gy);
  filmPath(vw, vh, gy, off, "#5c9a48", "#3e7a34", "#dcc690", "#b09a68");
  const trees = Math.ceil((vw + 300) / 120), span = trees * 120;
  for (let i = 0; i < trees; i++) {
    const tx = wrapX(i * 120 + 60 - off, span) - 100;
    if (i % 3 === 1) filmPine(tx, gy - 30, 1.1, "#4a9a5a", "#2e7a44");
    else filmOak(tx, gy - 30, 1.1, i % 2 ? "#5ab84a" : "#4aa852", i % 2 ? "#3a8a3a" : "#2e8040", "#e04848", Math.sin(t / 30 + i));
  }
  filmTufts(vw, gy - 31, off, "#3e7a34", 38, 40);
  const fs = vw + 40;
  for (let i = 0; i < 22; i++) filmFlower(wrapX(hash(i, 39) * fs - off, fs) - 20, gy - 29 + hash(i, 40) * 18, ["#ff6a8a", "#ffd24a", "#ffffff", "#c86ae8"][i % 4]);
  for (let i = 0; i < 2; i++) { // butterflies
    const bx = vw * (0.5 + i * 0.25) + Math.sin(t / 40 + i * 3) * 40, by = gy - 50 + Math.sin(t / 17 + i) * 10, f = (t + i * 5) % 10 < 5;
    g.fillStyle = i ? "#ffd24a" : "#ff8ad0"; g.fillRect(Math.round(bx) - (f ? 3 : 2), Math.round(by) - 2, f ? 3 : 2, 3); g.fillRect(Math.round(bx) + 1, Math.round(by) - 2, f ? 3 : 2, 3);
    g.fillStyle = OL; g.fillRect(Math.round(bx), Math.round(by) - 2, 1, 4);
  }
  introTimmy(Math.round(vw * 0.36), gy, 1, true, t);
}
// @license-end
