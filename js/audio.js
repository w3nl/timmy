// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Timmy: sound. Four channels, each with its own switch and volume, saved on this device in
// localStorage['timmy-sound']: effects (on by default), music, ambience and voices (off by default).
// Effects, music and ambience each go through their own gain node (BUS), so a volume change is heard at once.
// Everything is made with Web Audio: no sound files.

const SOUND_KEY = "timmy-sound";
const SOUND = {
  effects: { on: true, vol: 0.8 },
  music: { on: false, vol: 0.6 },
  ambience: { on: false, vol: 0.6 },
  voices: { on: false, vol: 0.9 }
};
try {
  const s = JSON.parse(localStorage.getItem(SOUND_KEY) || "{}");
  for (const k in SOUND) if (s && s[k]) {
    if (typeof s[k].on === "boolean") SOUND[k].on = s[k].on;
    if (typeof s[k].vol === "number" && isFinite(s[k].vol)) SOUND[k].vol = Math.max(0, Math.min(1, s[k].vol));
  }
} catch (e) {}
function saveSound() { try { localStorage.setItem(SOUND_KEY, JSON.stringify(SOUND)); } catch (e) {} }

let AC = null;
const BUS = {};
// how loud a channel is: the slider is squared, which sounds more even to the ear
const chanGain = (k) => (SOUND[k].on ? SOUND[k].vol * SOUND[k].vol : 0);

function unlockAudio() {
  if (!AC) {
    try {
      AC = new (window.AudioContext || window.webkitAudioContext)();
      for (const k of ["effects", "music", "ambience"]) { BUS[k] = AC.createGain(); BUS[k].gain.value = chanGain(k); BUS[k].connect(AC.destination); }
    } catch (e) { AC = null; }
  }
  if (AC && AC.state === "suspended") AC.resume();
  if (typeof soundFollow === "function") soundFollow();
}

function applyVolumes() {
  if (!AC) return;
  for (const k in BUS) BUS[k].gain.setTargetAtTime(chanGain(k), AC.currentTime, 0.04);
}

// change a channel: on/off and/or volume (0..1)
function setSound(k, on, vol) {
  if (typeof on === "boolean") SOUND[k].on = on;
  if (typeof vol === "number") SOUND[k].vol = Math.max(0, Math.min(1, vol));
  saveSound();
  applyVolumes();
  if (typeof soundFollow === "function") soundFollow();
}

function tone(f, dur, type = "square", vol = 0.08, slide = 0, delay = 0) {
  if (!AC || !SOUND.effects.on) return;
  const t = AC.currentTime + delay, o = AC.createOscillator(), gn = AC.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, f + slide), t + dur);
  gn.gain.setValueAtTime(vol, t);
  gn.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(gn).connect(BUS.effects);
  o.start(t); o.stop(t + dur + 0.02);
}

// a short burst of filtered noise (for sliding and crackles)
let NOISE = null;
function noiseBuffer() {
  if (NOISE) return NOISE;
  NOISE = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate);
  const d = NOISE.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return NOISE;
}
function hiss(dur, freq, vol, bus = "effects", delay = 0, q = 1) {
  if (!AC || (bus === "effects" && !SOUND.effects.on)) return;
  const t = AC.currentTime + delay, src = AC.createBufferSource(), f = AC.createBiquadFilter(), gn = AC.createGain();
  src.buffer = noiseBuffer();
  f.type = "bandpass"; f.frequency.value = freq; f.Q.value = q;
  gn.gain.setValueAtTime(vol, t); gn.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f).connect(gn).connect(BUS[bus]);
  src.start(t, Math.random()); src.stop(t + dur + 0.02);
}

const SFX = {
  jump: () => tone(330, 0.14, "square", 0.05, 260),
  // n semitones up: a run of gems climbs the scale (GEM_STEPS in game.js)
  gem: (n = 0) => { const k = 2 ** (n / 12); tone(880 * k, 0.08, "triangle", 0.08); tone(1320 * k, 0.12, "triangle", 0.07, 0, 0.06); },
  key: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.14, "triangle", 0.09, 0, i * 0.08)),
  // a key found: brighter and happier than a gem, a run up and a little trill at the top
  jingle: () => { [659, 784, 988, 1319].forEach((f, i) => tone(f, 0.12, "triangle", 0.09, 0, i * 0.07)); [1568, 1319, 1568, 1976].forEach((f, i) => tone(f, 0.09, "sine", 0.05, 0, 0.3 + i * 0.06)); },
  land: () => { tone(120, 0.12, "triangle", 0.07, -50); hiss(0.1, 500, 0.06); }, // a soft thud after a long fall
  chip: () => tone(1500, 0.025, "square", 0.03, -500), // a block of an opened lock coming loose
  creak: () => { tone(170, 0.3, "sawtooth", 0.025, 70); tone(240, 0.22, "square", 0.015, -60, 0.08); }, // a door's hinges
  unlock: () => { tone(200, 0.25, "sawtooth", 0.05, -80); tone(600, 0.2, "triangle", 0.07, 300, 0.1); },
  locked: () => tone(140, 0.12, "square", 0.05),
  door: () => { tone(220, 0.12, "triangle", 0.07, 110); tone(330, 0.14, "triangle", 0.06, 0, 0.12); },
  stomp: () => tone(260, 0.12, "square", 0.07, -180),
  hurt: () => tone(200, 0.3, "sawtooth", 0.07, -150),
  slide: () => { hiss(0.45, 900, 0.18); tone(300, 0.2, "triangle", 0.04, -120); },
  // a creature spots you: a grumpy grumble (beetle) or a squeak (bat), softer further away
  spot: (kind, loud = 1) => {
    if (kind === "w") { tone(110, 0.18, "square", 0.05 * loud, 40); tone(90, 0.22, "square", 0.05 * loud, -30, 0.16); }
    else if (kind === "m") { tone(70, 0.3, "square", 0.06 * loud, 25); tone(55, 0.35, "triangle", 0.07 * loud, -15, 0.25); } // a deep croak
    else if (kind === "M") { tone(60, 0.6, "sawtooth", 0.05 * loud, 30); tone(45, 0.7, "sine", 0.08 * loud, -10, 0.2); hiss(0.5, 400, 0.08, "effects", 0.1, 0.6); } // a deep rumbling growl through the water
    else if (kind === "f") { tone(420, 0.07, "square", 0.035 * loud, 160); tone(380, 0.07, "square", 0.035 * loud, 140, 0.09); } // ribbit
    else { tone(1800, 0.06, "sine", 0.05 * loud, 600); tone(2100, 0.06, "sine", 0.05 * loud, 500, 0.08); }
  },
  umbrella: () => { hiss(0.25, 1400, 0.08); tone(500, 0.12, "triangle", 0.04, 200); },
  tongue: () => { tone(260, 0.14, "sawtooth", 0.04, 700); hiss(0.1, 1800, 0.05, "effects", 0.05); }, // a wet slurp
  hook: () => { hiss(0.22, 2600, 0.1, "effects", 0, 3); tone(700, 0.15, "square", 0.025, 500); },
  hookMiss: () => { hiss(0.2, 2400, 0.08, "effects", 0, 3); tone(500, 0.18, "triangle", 0.03, -250, 0.15); },
  clink: () => { tone(1800, 0.08, "triangle", 0.06); tone(2400, 0.12, "triangle", 0.04, 0, 0.03); },
  caught: () => { tone(900, 0.1, "triangle", 0.06, 300); tone(400, 0.35, "sine", 0.05, -200, 0.08); [1200, 1500, 1800].forEach((f, i) => tone(f, 0.06, "sine", 0.03, 0, 0.15 + i * 0.07)); },
  boing: () => { tone(180, 0.28, "sine", 0.09, 420); tone(360, 0.2, "triangle", 0.04, 500, 0.04); },
  chirp: () => [0, 0.09, 0.2].forEach((d, i) => tone(2600 + i * 300, 0.07, "sine", 0.03, 700, d)),
  coo: () => { tone(880, 0.1, "sine", 0.03, 200); tone(1175, 0.14, "sine", 0.025, 0, 0.09); },
  shutter: () => { tone(2400, 0.02, "square", 0.04); tone(1500, 0.03, "square", 0.035, 0, 0.07); }, // a phone camera: click-clack
  click: () => { tone(1200, 0.03, "square", 0.05); tone(700, 0.04, "square", 0.04, 0, 0.03); },
  lever: () => { tone(160, 0.2, "square", 0.06, -60); hiss(0.15, 900, 0.1, "effects", 0.05, 2); },
  gate: () => { for (let i = 0; i < 6; i++) tone(220 - i * 12, 0.12, "sawtooth", 0.035, -20, i * 0.12); },
  reveal: () => { tone(1568, 0.1, "sine", 0.05); tone(2093, 0.18, "sine", 0.04, 0, 0.07); },
  secret: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.16, "triangle", 0.07, 0, i * 0.09)),
  // a cloud starts to wobble (0) or puffs away (1)
  splash: () => (hiss(0.5, 900, 0.16, "effects", 0, 0.8), tone(320, 0.3, "sine", 0.05, -200)),
  puff: (k) => (k ? (hiss(0.4, 1300, 0.12, "effects", 0, 0.7), tone(500, 0.25, "sine", 0.03, -260)) : tone(700, 0.18, "sine", 0.03, 200)),
  tool: () => tone(660, 0.07, "triangle", 0.05, 120),
  crash: () => { tone(70, 0.4, "square", 0.08, -30); hiss(0.4, 600, 0.14, "effects", 0, 1); [900, 1200, 1500].forEach((f, i) => tone(f, 0.08, "sine", 0.03, 0, 0.25 + i * 0.08)); }, // the sea monster hits the rock: a bump and dizzy chimes
  sting: () => { tone(1400, 0.06, "square", 0.04, -600); hiss(0.12, 3000, 0.06); },
  crack: () => { hiss(0.12, 3200, 0.1, "effects", 0, 4); tone(1400, 0.05, "square", 0.02, -300, 0.06); },
  shatter: () => { hiss(0.25, 4200, 0.14, "effects", 0, 2); [2600, 3300, 2900].forEach((f, i) => tone(f, 0.12, "sine", 0.03, 0, 0.02 + i * 0.05)); },
  // the Volcano Isles: lava hisses, a geyser rumbles and whooshes, a lavafall pours, the lava giant stamps and roars
  sizzle: () => { hiss(0.6, 2200, 0.16, "effects", 0, 0.6); tone(180, 0.3, "sawtooth", 0.04, -120); },
  geyser: (k) => (k ? (hiss(0.9, 700, 0.16, "effects", 0, 0.5), tone(90, 0.5, "sine", 0.06, 120)) : (hiss(0.3, 500, 0.05, "effects", 0, 1), tone(70, 0.25, "sine", 0.04, 10))),
  pour: () => hiss(0.5, 380, 0.07, "effects", 0, 0.8),
  stamp: () => { tone(55, 0.45, "square", 0.08, -20); hiss(0.35, 300, 0.12, "effects", 0, 0.7); },
  roar: () => { tone(80, 0.8, "sawtooth", 0.07, -30); tone(120, 0.6, "square", 0.04, -50, 0.1); hiss(0.7, 500, 0.08, "effects", 0.05, 0.5); },
  win: () => [523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, "triangle", 0.09, 0, i * 0.11))
};
// @license-end
