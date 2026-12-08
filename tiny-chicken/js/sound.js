// Tiny Chicken: every sound is made in code with Web Audio (no sound files). Effects and music each have a switch,
// remembered in localStorage['tiny-chicken-audio']. The AudioContext starts after the first key or tap.
const AUDIO = { sound: true, music: true };
try { Object.assign(AUDIO, JSON.parse(localStorage.getItem("tiny-chicken-audio") || "{}")); } catch (e) {}

let AC = null, SFX_BUS = null, MUSIC_BUS = null, NOISE = null;

function unlockAudio() {
  if (AC) { if (AC.state === "suspended") AC.resume().catch(() => {}); return; }
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  try {
    AC = new Ctx();
    const master = AC.createGain();
    master.gain.value = 0.8;
    master.connect(AC.destination);
    SFX_BUS = AC.createGain(); SFX_BUS.connect(master);
    MUSIC_BUS = AC.createGain(); MUSIC_BUS.connect(master);
    NOISE = AC.createBuffer(1, AC.sampleRate, AC.sampleRate);
    const d = NOISE.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    applyAudio();
  } catch (e) { AC = null; }
}

function applyAudio() {
  if (!AC) return;
  SFX_BUS.gain.value = AUDIO.sound ? 0.5 : 0;
  MUSIC_BUS.gain.value = AUDIO.music ? 0.16 : 0;
}

function setAudio(key, on) {
  AUDIO[key] = on;
  try { localStorage.setItem("tiny-chicken-audio", JSON.stringify(AUDIO)); } catch (e) {}
  applyAudio();
}

// one note: a frequency (gliding to `to`), a wave, a length, a volume; optional vibrato [rate, depth] and low-pass
function tone({ f = 440, to = 0, d = 0.1, type = "square", v = 0.3, at = 0, vib = null, lp = 0, bus = SFX_BUS }) {
  if (!AC || !bus) return;
  const t = AC.currentTime + at;
  const o = AC.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
  const g = AC.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(v, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  if (vib) {
    const l = AC.createOscillator(), lg = AC.createGain();
    l.frequency.value = vib[0]; lg.gain.value = vib[1];
    l.connect(lg); lg.connect(o.frequency);
    l.start(t); l.stop(t + d + 0.05);
  }
  let node = o;
  if (lp) { const fl = AC.createBiquadFilter(); fl.type = "lowpass"; fl.frequency.value = lp; o.connect(fl); node = fl; }
  node.connect(g); g.connect(bus);
  o.start(t); o.stop(t + d + 0.05);
}

function hiss({ d = 0.2, v = 0.3, f = 1000, type = "lowpass", at = 0 }) {
  if (!AC || !NOISE) return;
  const t = AC.currentTime + at;
  const s = AC.createBufferSource();
  s.buffer = NOISE;
  const fl = AC.createBiquadFilter(); fl.type = type; fl.frequency.value = f;
  const g = AC.createGain();
  g.gain.setValueAtTime(v, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  s.connect(fl); fl.connect(g); g.connect(SFX_BUS);
  s.start(t); s.stop(t + d + 0.05);
}

const note = (n) => 440 * 2 ** ((n - 69) / 12); // MIDI note number to Hz

const SFX = {
  jump() { tone({ f: 520, to: 900, d: 0.12, type: "triangle", v: 0.22 }); },
  flap() { hiss({ d: 0.12, v: 0.25, f: 2400, type: "bandpass" }); tone({ f: 760, to: 1000, d: 0.07, type: "triangle", v: 0.1 }); },
  cluck() { tone({ f: 950, to: 620, d: 0.07, v: 0.1, lp: 2500 }); tone({ f: 1050, to: 650, d: 0.08, v: 0.1, lp: 2500, at: 0.11 }); },
  bawk() { tone({ f: 800, to: 1300, d: 0.12, v: 0.12, lp: 2600 }); tone({ f: 1300, to: 700, d: 0.25, v: 0.12, lp: 2600, at: 0.12, vib: [20, 60] }); },
  slurp() { tone({ f: 1300, to: 260, d: 0.24, type: "sine", v: 0.28, vib: [32, 70] }); },
  gold() { [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => tone({ f: note(79 + n), d: 0.18, type: "triangle", v: 0.18, at: i * 0.055 })); },
  peep() { tone({ f: 2100, to: 2700, d: 0.07, type: "sine", v: 0.16 }); tone({ f: 2200, to: 2800, d: 0.07, type: "sine", v: 0.16, at: 0.1 }); },
  chick() { [0, 4, 7, 12].forEach((n, i) => tone({ f: note(84 + n), d: 0.14, type: "triangle", v: 0.18, at: i * 0.07 })); this.peep(); },
  oink() { tone({ f: 200, to: 120, d: 0.14, type: "sawtooth", v: 0.32, lp: 700 }); tone({ f: 210, to: 130, d: 0.12, type: "sawtooth", v: 0.28, lp: 700, at: 0.16 }); },
  boing() { tone({ f: 200, to: 700, d: 0.22, type: "sine", v: 0.25, vib: [18, 40] }); },
  baa() { tone({ f: 340, to: 300, d: 0.55, type: "sawtooth", v: 0.2, lp: 1600, vib: [9, 28] }); },
  moo() { tone({ f: 150, to: 105, d: 0.85, type: "sawtooth", v: 0.32, lp: 520, vib: [4, 4] }); },
  honk() { tone({ f: 330, to: 285, d: 0.12, v: 0.2, lp: 1500 }); tone({ f: 345, to: 280, d: 0.15, v: 0.2, lp: 1500, at: 0.16 }); },
  quack() { tone({ f: 540, to: 380, d: 0.1, v: 0.13, lp: 1900 }); },
  meow() { tone({ f: 620, to: 900, d: 0.15, type: "triangle", v: 0.14 }); tone({ f: 900, to: 520, d: 0.32, type: "triangle", v: 0.14, at: 0.15, vib: [6, 20] }); },
  tweet() { tone({ f: 2500, to: 3300, d: 0.06, type: "sine", v: 0.09 }); tone({ f: 2900, to: 3600, d: 0.05, type: "sine", v: 0.08, at: 0.08 }); },
  hurt() { tone({ f: 640, to: 200, d: 0.25, v: 0.18 }); },
  splash() { hiss({ d: 0.5, v: 0.4, f: 900 }); tone({ f: 300, to: 90, d: 0.3, type: "sine", v: 0.2 }); },
  plop() { tone({ f: 520, to: 140, d: 0.13, type: "sine", v: 0.32 }); },
  nest() { [0, 7, 12].forEach((n, i) => tone({ f: note(76 + n), d: 0.2, type: "triangle", v: 0.18, at: i * 0.09 })); },
  peck() { tone({ f: 1800, to: 1200, d: 0.03, type: "square", v: 0.06 }); },
  no() { tone({ f: 400, to: 330, d: 0.14, type: "triangle", v: 0.15 }); tone({ f: 330, to: 260, d: 0.18, type: "triangle", v: 0.15, at: 0.15 }); },
  win() {
    [0, 4, 7, 12, 7, 12, 16, 19, 24].forEach((n, i) => tone({ f: note(72 + n), d: 0.22, type: "square", v: 0.12, lp: 3000, at: i * 0.11 }));
    [0, 7, 12].forEach((n, i) => tone({ f: note(48 + n), d: 0.5, type: "triangle", v: 0.2, at: i * 0.33 }));
  }
};

// ---------- music: an original happy farm tune ----------
// Melody in semitones above C5 per eighth note (null: rest); bass roots per bar above C3. 8 bars, looping.
const SONG = {
  bpm: 138,
  mel: [
    0, 4, 7, 4, 9, 7, 4, 2,     0, 2, 4, 7, 4, null, 2, null,
    9, 7, 9, 12, 9, 7, 4, 7,    5, 4, 2, 4, 0, null, null, null,
    7, 9, 12, 9, 7, 4, 7, 9,    12, null, 9, 7, 9, null, 7, null,
    4, 5, 7, 4, 2, 4, 5, 2,     0, 4, 2, 4, 0, null, 12, null
  ],
  bass: [0, 0, 5, 7, 0, 5, 2, 7]
};
let musicNext = 0, musicPos = 0;

function musicTick() {
  if (!AC || !AUDIO.music || AC.state !== "running") return;
  const eighth = 60 / SONG.bpm / 2;
  if (musicNext < AC.currentTime) musicNext = AC.currentTime + 0.05;
  while (musicNext < AC.currentTime + 0.25) {
    const at = musicNext - AC.currentTime;
    const i = musicPos % SONG.mel.length;
    const m = SONG.mel[i];
    if (m !== null) {
      tone({ f: note(72 + m), d: eighth * 0.9, type: "square", v: 0.22, lp: 2600, at, bus: MUSIC_BUS });
      tone({ f: note(84 + m), d: eighth * 0.5, type: "sine", v: 0.06, at, bus: MUSIC_BUS }); // a little sparkle on top
    }
    const bar = Math.floor(i / 8), beat = i % 8;
    const root = 48 + SONG.bass[bar];
    if (beat % 2 === 0) tone({ f: note(beat % 4 === 0 ? root : root + 7), d: eighth * 1.2, type: "triangle", v: 0.45, at, bus: MUSIC_BUS });
    if (beat % 4 === 2) tone({ f: 6000, d: 0.03, type: "square", v: 0.03, at, bus: MUSIC_BUS }); // a soft tick
    musicNext += eighth;
    musicPos++;
  }
}
