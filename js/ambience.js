// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Timmy: background sounds that fit the room. A steady bed (filtered noise: a breeze, wind, a cave or a stone room)
// and little events now and then (birds, owls, crickets, drips, creaks, crackling torches, a far bell).
// All Web Audio, no files. It follows the room on screen and stops when the page is hidden;
// the ambience switch and volume in the settings drive BUS.ambience (audio.js).

const AMB = {
  candy:  { bed: [620, 0.5, 0.05], events: ["bird", "chime", "boing", "bird", "tinkle"], every: [1.5, 4] },
  fair:   { bed: [360, 0.7, 0.06], events: ["bell", "chime", "boing", "cricket", "tinkle"], every: [1.5, 4] },
  sweets: { bed: [260, 0.8, 0.04], events: ["tinkle", "creak", "chime", "drip"], every: [2.5, 6] },
  toys:   { bed: [240, 0.8, 0.04], events: ["creak", "squeak", "tinkle", "boing", "chime"], every: [2.5, 6] },
  autumn: { bed: [460, 0.6, 0.07], events: ["gust", "bird", "woodpecker", "gust"], every: [2, 5] },
  ruins: { bed: [300, 0.8, 0.07], events: ["gust", "owl", "drip", "bird"], every: [2, 5] },
  observatory: { bed: [220, 0.7, 0.04], events: ["creak", "chime", "gust", "tinkle"], every: [3, 7] },
  forest:  { bed: [500, 0.5, 0.05], events: ["bird", "bird", "bird", "woodpecker"], every: [1.2, 3.5] },
  wood:    { bed: [220, 0.7, 0.04], events: ["creak", "drip", "owl"], every: [3, 7] },
  cave:    { bed: [160, 1.2, 0.08], events: ["drip", "drip", "drip", "rumble"], every: [1, 3] },
  castle:  { bed: [380, 0.8, 0.09], events: ["owl", "cricket", "cricket", "bell"], every: [2, 5] },
  tower:   { bed: [300, 0.9, 0.08], events: ["crackle", "bell", "creak"], every: [2.5, 6] },
  dungeon: { bed: [140, 1.4, 0.07], events: ["drip", "chain", "crackle", "drip"], every: [1.5, 4] },
  hall:    { bed: [260, 0.9, 0.04], events: ["crackle", "crackle", "bell"], every: [2, 5] },
  snow:    { bed: [700, 0.6, 0.1], events: ["gust", "gust", "tinkle", "bird"], every: [2, 5] },
  sky:     { bed: [650, 0.5, 0.11], events: ["gust", "bird", "chime", "gust"], every: [1.5, 4.5] },
  mill:    { bed: [240, 0.8, 0.05], events: ["creak", "creak", "clatter", "gust"], every: [2, 5] },
  beach:   { bed: [420, 0.4, 0.13], events: ["wave", "gull", "wave", "gull"], every: [1.5, 4] },
  hull:    { bed: [180, 1.1, 0.06], events: ["creak", "creak", "drip", "wave"], every: [2, 5] },
  ice:     { bed: [200, 1.3, 0.07], events: ["drip", "tinkle", "tinkle", "crack"], every: [1.5, 4] },
  factory: { bed: [120, 1.6, 0.06], events: ["clank", "steam", "boing", "clank", "squeak"], every: [1.2, 3.5] },
  reef:    { bed: [300, 0.9, 0.08], events: ["bubble", "bubble", "glub", "tinkle"], every: [1.2, 3.5] },
  sunken:  { bed: [220, 1.1, 0.07], events: ["bubble", "glub", "bell", "creak"], every: [1.8, 4.5] },
  deep:    { bed: [110, 1.6, 0.08], events: ["whale", "bubble", "glub", "rumble"], every: [2.5, 6] },
  jungle:  { bed: [520, 0.5, 0.06], events: ["parrot", "bird", "frogs", "bird", "drip"], every: [1.2, 3.5] },
  volcano: { bed: [120, 1.4, 0.1], events: ["rumble", "bloop", "hissing", "rumble"], every: [1.5, 4] },
  crystal: { bed: [180, 1.2, 0.06], events: ["tinkle", "drip", "hissing", "tinkle"], every: [1.5, 4] },
  temple:  { bed: [160, 1.2, 0.06], events: ["crackle", "bloop", "rumble", "crackle"], every: [2, 5] }
};

let AMBI = null;

function ambStop() {
  if (!AMBI) return;
  clearTimeout(AMBI.timer);
  const { src, out, lfo } = AMBI;
  try { out.gain.setTargetAtTime(0.0001, AC.currentTime, 0.2); setTimeout(() => { try { src.stop(); } catch (e) {} try { lfo && lfo.stop(); } catch (e) {} out.disconnect(); }, 900); } catch (e) {}
  AMBI = null;
}

function ambFollow() {
  const id = R && R.theme, a = AMB[id];
  if (!AC || !SOUND.ambience.on || document.hidden || !a) { ambStop(); return; }
  if (AMBI && AMBI.id === id) return;
  ambStop();
  // the bed: looping noise through a filter, swelling slowly up and down
  const src = AC.createBufferSource(), f = AC.createBiquadFilter(), out = AC.createGain(), lfo = AC.createOscillator(), lg = AC.createGain();
  src.buffer = noiseBuffer(); src.loop = true;
  f.type = "lowpass"; f.frequency.value = a.bed[0]; f.Q.value = a.bed[1];
  out.gain.value = 0.0001;
  out.gain.setTargetAtTime(a.bed[2], AC.currentTime, 0.6);
  lfo.frequency.value = 0.09; lg.gain.value = a.bed[0] * 0.35;
  lfo.connect(lg).connect(f.frequency); lfo.start();
  src.connect(f).connect(out).connect(BUS.ambience);
  src.start();
  AMBI = { id, src, out, lfo, timer: null }; // the swell (lfo) is stopped with the bed in ambStop()
  const next = () => {
    if (!AMBI || AMBI.id !== id) return;
    ambEvent(a.events[Math.floor(Math.random() * a.events.length)]);
    AMBI.timer = setTimeout(next, (a.every[0] + Math.random() * (a.every[1] - a.every[0])) * 1000);
  };
  AMBI.timer = setTimeout(next, 800);
}

function ambTone(f, dur, type, vol, slide = 0, delay = 0) {
  const t = AC.currentTime + delay, o = AC.createOscillator(), gn = AC.createGain(), pan = AC.createStereoPanner ? AC.createStereoPanner() : null;
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + dur);
  gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(vol, t + 0.01); gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  if (pan) { pan.pan.value = AMBI ? AMBI.pan : 0; o.connect(gn).connect(pan).connect(BUS.ambience); } else o.connect(gn).connect(BUS.ambience);
  o.start(t); o.stop(t + dur + 0.03);
}

function ambEvent(k) {
  if (!AMBI) return;
  AMBI.pan = Math.random() * 1.6 - 0.8; // from somewhere left or right
  const r = Math.random;
  if (k === "bird") { const n = 2 + Math.floor(r() * 4), f = 2200 + r() * 1400; for (let i = 0; i < n; i++) ambTone(f + r() * 400, 0.08, "sine", 0.05, (r() - 0.3) * 900, i * 0.11); }
  else if (k === "woodpecker") for (let i = 0; i < 8; i++) hiss(0.03, 1800, 0.12, "ambience", i * 0.07, 4);
  else if (k === "owl") { ambTone(420, 0.35, "sine", 0.06, -40); ambTone(380, 0.5, "sine", 0.05, -50, 0.45); }
  else if (k === "cricket") for (let i = 0; i < 6; i++) ambTone(4200, 0.03, "square", 0.012, 0, i * 0.06);
  else if (k === "drip") { ambTone(1400 + r() * 600, 0.12, "sine", 0.07, -700); ambTone(900, 0.2, "sine", 0.02, -300, 0.25); }
  else if (k === "rumble") hiss(1.4, 90, 0.25, "ambience", 0, 0.8);
  else if (k === "creak") ambTone(180 + r() * 60, 0.5, "sawtooth", 0.015, 60);
  else if (k === "crackle") for (let i = 0; i < 5; i++) hiss(0.04, 2500 + r() * 2000, 0.08, "ambience", r() * 0.5, 2);
  else if (k === "chain") for (let i = 0; i < 3; i++) ambTone(2400 + r() * 800, 0.15, "triangle", 0.02, -200, i * 0.09);
  else if (k === "gust") hiss(0.95, 900 + r() * 500, 0.12, "ambience", 0, 0.6);
  else if (k === "tinkle") { const n = 3 + Math.floor(r() * 3); for (let i = 0; i < n; i++) ambTone(2600 + r() * 1800, 0.25, "sine", 0.018, 0, i * 0.09); }
  else if (k === "crack") { hiss(0.08, 3000, 0.1, "ambience", 0, 3); ambTone(110, 0.6, "sine", 0.03, -40, 0.05); }
  else if (k === "chime") { const n = 4 + Math.floor(r() * 3), base = [880, 988, 1175, 1319, 1568]; for (let i = 0; i < n; i++) ambTone(base[Math.floor(r() * 5)], 0.6, "sine", 0.02, 0, i * 0.14); } // a wind chime
  else if (k === "clatter") for (let i = 0; i < 6; i++) ambTone(150 + r() * 40, 0.08, "square", 0.012, -30, i * 0.1); // the millstone
  else if (k === "wave") hiss(2.2, 500 + r() * 300, 0.2, "ambience", 0, 0.5); // a wave rolling up the beach
  else if (k === "gull") { const n = 2 + Math.floor(r() * 3); for (let i = 0; i < n; i++) ambTone(1300 + r() * 300, 0.22, "sawtooth", 0.008, -500, i * 0.28); }
  else if (k === "clank") { const n = 2 + Math.floor(r() * 2); for (let i = 0; i < n; i++) { ambTone(520 + r() * 200, 0.12, "square", 0.012, -200, i * 0.32); hiss(0.05, 3200, 0.08, "ambience", i * 0.32, 3); } } // a machine stamping
  else if (k === "steam") hiss(0.7, 2400 + r() * 800, 0.08, "ambience", 0, 1.2); // a puff of steam from a pipe
  else if (k === "boing") ambTone(220 + r() * 80, 0.4, "sine", 0.03, 260); // a toy being tried out
  else if (k === "squeak") { ambTone(1800 + r() * 400, 0.1, "sine", 0.02, 500); ambTone(1600, 0.12, "sine", 0.015, -300, 0.14); } // a squeaky toy
  else if (k === "bubble") { const n = 2 + Math.floor(r() * 4); for (let i = 0; i < n; i++) ambTone(500 + r() * 500, 0.07, "sine", 0.03, 700, i * 0.1 + r() * 0.05); } // bubbles rising
  else if (k === "glub") { ambTone(260 + r() * 80, 0.18, "sine", 0.04, 240); ambTone(200, 0.2, "sine", 0.03, 180, 0.2); }
  else if (k === "whale") { ambTone(160 + r() * 40, 1.6, "sine", 0.035, 90); ambTone(240, 1.2, "sine", 0.02, -60, 1.3); } // a far, slow song in the deep
  else if (k === "parrot") { ambTone(1100 + r() * 300, 0.16, "sawtooth", 0.012, 600); ambTone(1500, 0.14, "sawtooth", 0.01, -500, 0.2); } // a parrot far off in the jungle
  else if (k === "frogs") for (let i = 0; i < 4; i++) ambTone(300 + r() * 80, 0.09, "square", 0.012, -60, i * 0.13); // tree frogs
  else if (k === "bloop") { ambTone(120 + r() * 40, 0.25, "sine", 0.05, 160); hiss(0.15, 600, 0.05, "ambience", 0.12, 1); } // lava bubbling
  else if (k === "hissing") hiss(1.2, 3000 + r() * 1000, 0.05, "ambience", 0, 0.9); // steam from a vent
  else if (k === "bell") { ambTone(392, 2.2, "sine", 0.04); ambTone(784, 1.5, "sine", 0.015); ambTone(1176, 1, "sine", 0.008); }
}
// @license-end
