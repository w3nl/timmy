// Little sound effects with Web Audio: no files.
let AC = null, muted = false;
try { muted = localStorage.getItem("timmy-mute") === "1"; } catch (e) {}

function unlockAudio() {
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} }
  if (AC && AC.state === "suspended") AC.resume();
}

function tone(f, dur, type = "square", vol = 0.08, slide = 0, delay = 0) {
  if (muted || !AC) return;
  const t = AC.currentTime + delay, o = AC.createOscillator(), gn = AC.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, f + slide), t + dur);
  gn.gain.setValueAtTime(vol, t);
  gn.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(gn).connect(AC.destination);
  o.start(t); o.stop(t + dur + 0.02);
}

const SFX = {
  jump: () => tone(330, 0.14, "square", 0.05, 260),
  gem: () => { tone(880, 0.08, "triangle", 0.08); tone(1320, 0.12, "triangle", 0.07, 0, 0.06); },
  key: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.14, "triangle", 0.09, 0, i * 0.08)),
  unlock: () => { tone(200, 0.25, "sawtooth", 0.05, -80); tone(600, 0.2, "triangle", 0.07, 300, 0.1); },
  locked: () => tone(140, 0.12, "square", 0.05),
  door: () => { tone(220, 0.12, "triangle", 0.07, 110); tone(330, 0.14, "triangle", 0.06, 0, 0.12); },
  stomp: () => tone(260, 0.12, "square", 0.07, -180),
  hurt: () => tone(200, 0.3, "sawtooth", 0.07, -150),
  win: () => [523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, "triangle", 0.09, 0, i * 0.11))
};

function toggleMute() {
  muted = !muted;
  try { localStorage.setItem("timmy-mute", muted ? "1" : "0"); } catch (e) {}
}
