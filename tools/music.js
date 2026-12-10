#!/usr/bin/env node
// Saves the game's background music as audio files: every tune in MUSIC_THEMES (js/music.js), played by the game's own
// musicNote() into an OfflineAudioContext in Chromium (Playwright), so it sounds exactly as in the game, then turned
// into MP3 by ffmpeg (or kept as WAV without ffmpeg). Each tune is a short loop (5–11 s) in the game; here it is played
// over and over for about SECS seconds, faded out at the end and made louder (the game plays it softly, under the rest).
// Run with: npm run music. Writes dist/music/<lang>/NN - <name>.mp3 and dist/timmy-music-<lang>.zip.
//   LANGS=nl     only one language for the file names (default: en,nl)
//   SECS=90      longer tracks (default 50: as many whole loops as fit, at least 3)
// A new tune in MUSIC_THEMES is picked up by itself; give it a name in TRACKS, or it is named after its key.
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const root = path.join(__dirname, "..");
// in the order you meet them in the game; the films last
const TRACKS = {
  forest: ["The Forest", "Het bos"], wood: ["Wooden Rooms", "Houten kamers"], cave: ["The Cave", "De grot"],
  castle: ["The Castle at Night", "Het kasteel bij nacht"], tower: ["The Tower", "De toren"], dungeon: ["The Dungeon", "De kerker"],
  hall: ["The Great Hall", "De grote zaal"], snow: ["The Snow", "De sneeuw"], ice: ["The Ice Cave", "De ijsgrot"],
  sky: ["The Cloud Isles", "De wolkeneilanden"], mill: ["The Windmill", "De molen"], beach: ["The Beach", "Het strand"],
  hull: ["The Shipwreck", "Het scheepswrak"], factory: ["The Toy Factory", "De speelgoedfabriek"],
  autumn: ["The Autumn Forest", "Het herfstbos"], ruins: ["The Ruins", "De ruines"], observatory: ["The Observatory", "De sterrenwacht"],
  candy: ["The Candy Woods", "Het snoepbos"], sweets: ["The Bakery", "De bakkerij"], fair: ["The Funfair", "De kermis"],
  toys: ["The Dollhouse", "Het poppenhuis"], reef: ["The Coral Reef", "Het koraalrif"], sunken: ["The Sunken City", "De verzonken stad"],
  deep: ["The Deep Trench", "De diepe trog"], jungle: ["The Jungle", "De jungle"], volcano: ["The Volcano", "De vulkaan"],
  crystal: ["The Crystal Caverns", "De kristalgrotten"], temple: ["The Fire Temple", "De vuurtempel"],
  filmNight: ["Intro - Night", "Intro - nacht"], filmStorm: ["Intro - The Storm", "Intro - de storm"],
  filmDawn: ["Intro - Morning", "Intro - ochtend"], filmCalm: ["The End - Calm", "Einde - rust"], filmHome: ["The End - Home", "Einde - thuis"]
};

// Runs in the page (page.evaluate): renders one tune with the game's own notes and returns 16-bit stereo PCM as base64.
// The same notes as musicTick() and the same echo as musicFollow(), played `loops` times.
async function renderTune({ id, secs }) {
  const th = MUSIC_THEMES[id], loop = th.mel.length * th.beat;
  const loops = Math.max(3, Math.round(secs / loop)), len = loops * loop, tail = th.echo ? 3 : 1.2, rate = 44100;
  const OC = new OfflineAudioContext(2, Math.ceil((len + tail) * rate), rate);
  const before = AC;
  AC = OC; // musicNote() plays on the game's AC
  try {
    const out = OC.createGain(), master = OC.createGain();
    master.connect(OC.destination); out.connect(master);
    if (th.echo) {
      const dl = OC.createDelay(1), fb = OC.createGain();
      dl.delayTime.value = th.echo; fb.gain.value = 0.3;
      out.connect(dl); dl.connect(fb).connect(dl); fb.connect(master);
    }
    for (let step = 0, t = 0.05; step < loops * th.mel.length; step++, t += th.beat) {
      const i = step % th.mel.length, n = th.mel[i];
      if (n >= 0) musicNote(midiOf(th, n), t, th.beat * 0.9, th.lead, th.vol, out);
      if (i % 4 === 0 || i % 4 === 2) {
        const c = th.chords[Math.floor(i / 4) % th.chords.length];
        musicNote(midiOf(th, c, -2), t, th.beat * (i % 4 === 0 ? 1.8 : 1.2), "triangle", 0.09, out);
      }
    }
    // fade out over the second half of the last loop and the echo's tail
    master.gain.setValueAtTime(1, Math.max(0, len - loop / 2));
    master.gain.linearRampToValueAtTime(0, len + tail);
    const buf = await OC.startRendering();
    const L = buf.getChannelData(0), R = buf.getChannelData(1);
    let peak = 0;
    for (let k = 0; k < L.length; k++) peak = Math.max(peak, Math.abs(L[k]), Math.abs(R[k]));
    const gain = peak > 0 ? 0.89 / peak : 1; // about -1 dBFS
    const pcm = new Int16Array(L.length * 2);
    for (let k = 0; k < L.length; k++) { pcm[2 * k] = Math.round(L[k] * gain * 32767); pcm[2 * k + 1] = Math.round(R[k] * gain * 32767); }
    const u8 = new Uint8Array(pcm.buffer);
    let s = "";
    for (let k = 0; k < u8.length; k += 0x8000) s += String.fromCharCode(...u8.subarray(k, k + 0x8000));
    return { b64: btoa(s), rate, secs: len + tail, loop, loops, peak };
  } finally {
    AC = before;
  }
}

function wav(pcm, rate) {
  const h = Buffer.alloc(44);
  h.write("RIFF", 0); h.writeUInt32LE(36 + pcm.length, 4); h.write("WAVEfmt ", 8);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(rate, 24);
  h.writeUInt32LE(rate * 4, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

// every tune of the game, in the order of TRACKS, then any new one by its key
function trackList(ids) {
  const known = Object.keys(TRACKS).filter((id) => ids.includes(id));
  return known.concat(ids.filter((id) => !TRACKS[id]));
}

async function main() {
  const { chromium } = require("playwright");
  const { makeZip } = require("./build-chrome.js");
  const langs = (process.env.LANGS || "en,nl").split(",").map((l) => l.trim()).filter((l) => ["en", "nl"].includes(l));
  const secs = Number(process.env.SECS) || 50;
  let mp3 = true;
  try { execFileSync("ffmpeg", ["-version"], { stdio: "ignore" }); } catch (e) { mp3 = false; console.warn("No ffmpeg: saving WAV files instead of MP3."); }

  const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
  const page = await browser.newPage();
  await page.goto(`file://${path.join(root, "index.html")}`);
  await page.waitForFunction(() => typeof musicNote === "function" && typeof MUSIC_THEMES === "object");
  const ids = trackList(await page.evaluate(() => Object.keys(MUSIC_THEMES)));
  const nameOf = (id, li) => (TRACKS[id] ? TRACKS[id][li] : id).replace(/[\\/:*?"<>|]/g, "-");

  const dist = path.join(root, "dist"), outs = langs.map((l) => path.join(dist, "music", l));
  for (const dir of outs) { fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true }); }
  const tmp = fs.mkdtempSync(path.join(require("os").tmpdir(), "timmy-music-"));
  try {
    for (const [i, id] of ids.entries()) {
      const r = await page.evaluate(renderTune, { id, secs });
      const n = String(i + 1).padStart(2, "0"), file = path.join(tmp, `${n}.wav`);
      fs.writeFileSync(file, wav(Buffer.from(r.b64, "base64"), r.rate));
      for (const [k, lang] of langs.entries()) {
        const li = lang === "en" ? 0 : 1, name = nameOf(id, li), dest = path.join(outs[k], `${n} - ${name}.${mp3 ? "mp3" : "wav"}`);
        if (!mp3) { fs.copyFileSync(file, dest); continue; }
        execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", file, "-codec:a", "libmp3lame", "-b:a", "192k", "-id3v2_version", "3",
          "-metadata", `title=${name}`, "-metadata", "artist=Timmy",
          "-metadata", `album=${lang === "en" ? "Timmy - background music" : "Timmy - achtergrondmuziek"}`,
          "-metadata", `track=${i + 1}/${ids.length}`, "-metadata", `comment=MUSIC_THEMES.${id}`, dest]);
      }
      console.log(`${n} ${id.padEnd(12)} ${r.secs.toFixed(1)} s (${r.loops} × ${r.loop.toFixed(2)} s)${TRACKS[id] ? "" : "  (no name in TRACKS yet)"}`);
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
    await browser.close();
  }
  for (const [k, lang] of langs.entries()) {
    const zip = path.join(dist, `timmy-music-${lang}.zip`);
    fs.writeFileSync(zip, makeZip(outs[k]));
    console.log(`${ids.length} tunes: ${path.relative(root, outs[k])}/ and ${path.relative(root, zip)}`);
  }
}

module.exports = { TRACKS, renderTune, trackList };
if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
