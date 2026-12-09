// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Timmy: background music. A short, original looping tune for every kind of room (MUSIC_THEMES), played with
// Web Audio oscillators: a lead, a soft bass and, in some rooms, an echo. No files.
// It follows the room on screen (also the forest behind the title menu) or, during the intro and the end scene, the
// film's own scene (the film* tunes), stops when the page is hidden, and
// follows the music switch and volume in the settings (the BUS.music gain in audio.js).

const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10]
};
// mel: scale steps per eighth note (7 = an octave up, -1 = rest); chords: the bass note (a scale step) per bar of 4
const MUSIC_THEMES = {
  // the films (js/intro.js, js/ending.js): each scene picks one of these with its film's music(t)
  filmNight: { root: 64, scale: "major", beat: 0.3, lead: "sine", vol: 0.06, echo: 0.45, chords: [0, 5, 3, 4, 0, 5, 3, 0],
            mel: [4, -1, 2, -1, 0, -1, 2, 4, 5, -1, 4, -1, 2, -1, -1, -1, 4, -1, 7, -1, 5, 4, 2, -1, 1, -1, 2, -1, 0, -1, -1, -1] },
  filmStorm: { root: 50, scale: "minor", beat: 0.2, lead: "triangle", vol: 0.07, echo: 0.3, chords: [0, 0, 5, 5, 6, 6, 4, 4],
            mel: [0, 0, 3, -1, 0, 0, 4, -1, 0, 0, 5, 4, 3, -1, 2, -1, 0, 0, 3, -1, 5, 6, 7, -1, 6, 5, 4, 3, 2, -1, -1, -1] },
  filmDawn: { root: 67, scale: "major", beat: 0.22, lead: "triangle", vol: 0.06, chords: [0, 3, 4, 0, 5, 3, 4, 4],
            mel: [0, 2, 4, -1, 4, 5, 7, -1, 5, 4, 2, -1, 4, -1, -1, -1, 3, 4, 5, -1, 7, 5, 4, -1, 2, 4, 3, 2, 0, -1, -1, -1] },
  filmCalm: { root: 62, scale: "major", beat: 0.28, lead: "sine", vol: 0.065, echo: 0.4, chords: [0, 4, 5, 3, 0, 4, 3, 4],
            mel: [7, -1, 4, -1, 5, -1, 2, -1, 4, -1, 2, 0, 2, -1, -1, -1, 3, -1, 5, -1, 4, -1, 7, -1, 6, 5, 4, -1, 4, -1, -1, -1] },
  filmHome: { root: 65, scale: "major", beat: 0.18, lead: "square", vol: 0.028, echo: 0.2, chords: [0, 3, 4, 0, 0, 3, 4, 0],
            mel: [0, 2, 4, 7, 4, -1, 7, -1, 9, 7, 5, 4, 5, -1, -1, -1, 3, 5, 7, 9, 7, -1, 4, -1, 5, 4, 2, 1, 0, -1, 7, -1] },
  candy:  { root: 67, scale: "major", beat: 0.17, lead: "square", vol: 0.03, chords: [0, 5, 3, 4, 0, 5, 3, 4],
            mel: [0, 2, 4, 7, 4, 2, 4, -1, 5, 7, 9, 7, 5, -1, 4, -1, 3, 4, 5, 7, 5, 4, 2, -1, 4, 2, 1, 2, 0, -1, 0, -1] },
  fair:   { root: 60, scale: "major", beat: 0.2, lead: "square", vol: 0.03, echo: 0.22, chords: [0, 0, 4, 4, 3, 3, 4, 0],
            mel: [7, -1, 4, 4, 5, -1, 2, 2, 4, -1, 0, 0, 2, -1, -1, -1, 3, -1, 3, 4, 5, -1, 7, 7, 6, 5, 4, 2, 0, -1, -1, -1] },
  sweets: { root: 72, scale: "major", beat: 0.22, lead: "sine", vol: 0.065, echo: 0.35, chords: [0, 3, 4, 0, 5, 3, 4, 0],
            mel: [4, 2, 0, 2, 4, 4, 4, -1, 2, 2, 2, -1, 4, 7, 7, -1, 4, 2, 0, 2, 4, 4, 4, 4, 2, 2, 4, 2, 0, -1, -1, -1] },
  toys:   { root: 69, scale: "major", beat: 0.24, lead: "triangle", vol: 0.06, echo: 0.3, chords: [0, 4, 5, 3, 0, 4, 3, 4],
            mel: [0, 4, 7, 4, 9, 7, 4, -1, 5, 4, 2, 4, 0, -1, -1, -1, 2, 5, 9, 5, 7, 5, 4, -1, 2, 4, 1, 2, 0, -1, -1, -1] },
  autumn: { root: 62, scale: "dorian", beat: 0.22, lead: "triangle", vol: 0.055, chords: [0, 3, 5, 4, 0, 6, 3, 4],
            mel: [0, 2, 3, 5, 4, 2, 0, -1, 3, 5, 7, 5, 4, -1, 2, -1, 6, 5, 3, 2, 3, 5, 4, -1, 2, 3, 1, 2, 0, -1, -1, -1] },
  ruins: { root: 57, scale: "dorian", beat: 0.25, lead: "triangle", vol: 0.055, echo: 0.3, chords: [0, 0, 3, 4, 5, 3, 4, 0],
           mel: [0, -1, 3, 4, 5, -1, 3, -1, 2, 3, 5, 2, 1, -1, -1, -1, 4, 5, 7, -1, 6, 5, 3, -1, 2, 1, 2, 3, 0, -1, -1, -1] },
  observatory: { root: 65, scale: "major", beat: 0.26, lead: "sine", vol: 0.065, echo: 0.4, chords: [0, 5, 3, 4, 0, 3, 5, 4],
                 mel: [7, -1, 4, 2, 4, -1, 7, -1, 9, 7, 5, -1, 4, -1, -1, -1, 5, -1, 7, 9, 7, -1, 5, 4, 3, 2, 4, 1, 0, -1, -1, -1] },
  forest:  { root: 62, scale: "major",  beat: 0.19, lead: "square",   vol: 0.035, chords: [0, 3, 4, 0, 5, 3, 4, 4],
             mel: [0, 2, 4, 2, 4, 5, 4, -1, 2, 4, 7, 6, 4, -1, 2, -1, 3, 4, 5, 4, 2, 1, 0, -1, 4, 2, 3, 1, 0, -1, 0, -1] },
  wood:    { root: 60, scale: "major",  beat: 0.24, lead: "triangle", vol: 0.06, chords: [0, 0, 3, 4, 0, 5, 3, 4],
             mel: [4, -1, 2, 4, 5, 4, 2, -1, 0, 2, 4, 2, 1, -1, -1, -1, 4, -1, 5, 7, 5, 4, 2, -1, 3, 2, 1, 2, 0, -1, -1, -1] },
  cave:    { root: 57, scale: "minor",  beat: 0.3,  lead: "sine",     vol: 0.07, echo: 0.36, chords: [0, 0, 5, 5, 3, 3, 4, 4],
             mel: [0, -1, -1, 4, 2, -1, -1, -1, 3, -1, 2, -1, 0, -1, -1, -1, 4, -1, 6, -1, 7, -1, 4, -1, 5, 4, 2, -1, 1, -1, -1, -1] },
  castle:  { root: 59, scale: "dorian", beat: 0.2,  lead: "square",   vol: 0.03, chords: [0, 0, 6, 6, 5, 5, 4, 4],
             mel: [0, -1, 0, 2, 3, -1, 2, 0, 4, -1, 3, 2, 1, -1, -1, -1, 0, -1, 0, 2, 3, 4, 5, 4, 3, 2, 1, -1, 0, -1, -1, -1] },
  tower:   { root: 62, scale: "dorian", beat: 0.22, lead: "triangle", vol: 0.06, echo: 0.28, chords: [0, 3, 0, 4, 0, 3, 6, 4],
             mel: [0, 2, 4, 7, 4, 2, 3, -1, 1, 3, 5, 3, 2, -1, -1, -1, 4, 5, 6, 7, 6, 4, 3, -1, 2, 3, 1, -1, 0, -1, -1, -1] },
  dungeon: { root: 52, scale: "minor",  beat: 0.27, lead: "triangle", vol: 0.07, echo: 0.4, chords: [0, 0, 5, 5, 0, 0, 4, 4],
             mel: [0, -1, 0, -1, 2, -1, 0, -1, 3, -1, 2, -1, 1, -1, -1, -1, 0, -1, 4, -1, 3, -1, 2, -1, 1, -1, 0, -1, -1, -1, -1, -1] },
  hall:    { root: 60, scale: "major",  beat: 0.23, lead: "triangle", vol: 0.06, chords: [0, 4, 5, 3, 0, 3, 4, 0],
             mel: [7, -1, 4, 5, 7, -1, 9, 7, 5, 4, 2, -1, 4, -1, -1, -1, 3, 4, 5, -1, 4, 2, 0, -1, 1, 2, 4, 2, 0, -1, -1, -1] },
  snow:    { root: 67, scale: "major",  beat: 0.21, lead: "triangle", vol: 0.06, echo: 0.32, chords: [0, 5, 3, 4, 0, 5, 1, 4],
             mel: [4, -1, 7, -1, 6, 4, 2, -1, 3, -1, 5, -1, 4, -1, -1, -1, 2, -1, 4, 7, 9, -1, 7, 5, 4, 2, 3, 1, 0, -1, -1, -1] },
  sky:     { root: 65, scale: "major",  beat: 0.2,  lead: "triangle", vol: 0.06, echo: 0.3, chords: [0, 4, 5, 3, 0, 4, 3, 4],
             mel: [0, 2, 4, 7, -1, 7, 9, 7, 4, -1, 5, 4, 2, -1, -1, -1, 3, 5, 7, -1, 6, 4, 5, -1, 4, 2, 1, 2, 0, -1, -1, -1] },
  mill:    { root: 60, scale: "dorian", beat: 0.23, lead: "square",   vol: 0.03, chords: [0, 3, 0, 4, 0, 3, 6, 0],
             mel: [0, -1, 2, 3, 4, -1, 3, 2, 3, -1, 4, 5, 4, -1, -1, -1, 7, -1, 5, 4, 3, -1, 4, 2, 1, 2, 3, 1, 0, -1, -1, -1] },
  beach:   { root: 62, scale: "major",  beat: 0.18, lead: "square",   vol: 0.03, chords: [0, 3, 4, 0, 0, 3, 4, 4],
             mel: [4, -1, 4, 5, 7, -1, 4, 2, 0, -1, 2, 4, 2, -1, -1, -1, 5, -1, 5, 7, 9, 7, 5, 4, 2, 4, 2, 1, 0, -1, -1, -1] },
  hull:    { root: 57, scale: "dorian", beat: 0.25, lead: "triangle", vol: 0.06, echo: 0.3, chords: [0, 0, 3, 3, 6, 6, 4, 4],
             mel: [0, -1, 2, 4, 2, -1, 0, -1, 3, -1, 4, 5, 4, -1, -1, -1, 7, -1, 5, 4, 3, -1, 2, -1, 1, 2, 3, 1, 0, -1, -1, -1] },
  ice:     { root: 64, scale: "minor",  beat: 0.28, lead: "sine",     vol: 0.07, echo: 0.42, chords: [0, 0, 5, 5, 2, 2, 6, 4],
             mel: [7, -1, 4, -1, 9, -1, 7, -1, 6, 4, -1, 2, 4, -1, -1, -1, 7, -1, 11, -1, 9, 7, -1, 6, 5, -1, 4, -1, 2, -1, -1, -1] },
  // the Underwater Realm: a lazy, swaying reef tune; a mysterious one among the old stones; slow and deep in the trench
  reef:    { root: 64, scale: "major",  beat: 0.26, lead: "sine",     vol: 0.065, echo: 0.38, chords: [0, 5, 3, 4, 0, 5, 1, 4],
             mel: [4, -1, 2, 4, 7, -1, 4, -1, 5, 4, 2, -1, 0, -1, -1, -1, 2, -1, 4, 5, 7, 9, 7, -1, 5, 4, 2, 1, 0, -1, -1, -1] },
  sunken:  { root: 57, scale: "dorian", beat: 0.28, lead: "triangle", vol: 0.06, echo: 0.42, chords: [0, 0, 3, 3, 5, 5, 4, 4],
             mel: [0, -1, 2, 3, 4, -1, 2, -1, 5, -1, 4, 3, 2, -1, -1, -1, 7, -1, 5, -1, 4, 3, 2, -1, 3, 2, 1, -1, 0, -1, -1, -1] },
  deep:    { root: 50, scale: "minor",  beat: 0.34, lead: "sine",     vol: 0.075, echo: 0.48, chords: [0, 0, 5, 5, 3, 3, 4, 4],
             mel: [0, -1, -1, 3, 2, -1, -1, -1, 4, -1, 3, -1, 0, -1, -1, -1, 5, -1, 4, -1, 7, -1, 5, -1, 4, 3, 2, -1, 0, -1, -1, -1] },
  // the Volcano Isles: a bright jungle tune with a skip in it; a heavy, rolling one over the lava; a glassy one among
  // the crystals; a solemn one in the fire temple; and a driving one in the heart of the volcano
  jungle:  { root: 62, scale: "dorian", beat: 0.18, lead: "square",   vol: 0.03, chords: [0, 3, 0, 4, 0, 3, 6, 4],
             mel: [0, -1, 4, 5, 7, -1, 5, 4, 2, -1, 4, -1, 0, -1, -1, -1, 3, -1, 5, 7, 9, 7, 5, -1, 4, 2, 3, 1, 0, -1, 0, -1] },
  volcano: { root: 50, scale: "minor",  beat: 0.22, lead: "triangle", vol: 0.065, echo: 0.3, chords: [0, 0, 5, 5, 6, 6, 4, 4],
             mel: [0, 0, 3, -1, 2, 0, -1, -1, 5, 5, 4, -1, 3, 2, -1, -1, 0, 0, 3, -1, 5, 7, 6, -1, 5, 4, 3, 2, 0, -1, -1, -1] },
  crystal: { root: 69, scale: "minor",  beat: 0.27, lead: "sine",     vol: 0.07, echo: 0.45, chords: [0, 0, 5, 5, 3, 3, 6, 4],
             mel: [7, -1, 9, -1, 11, -1, 9, 7, 4, -1, -1, -1, 6, -1, 4, -1, 7, -1, 9, 11, 14, -1, 11, -1, 9, 7, 6, 4, 7, -1, -1, -1] },
  temple:  { root: 55, scale: "dorian", beat: 0.25, lead: "triangle", vol: 0.065, echo: 0.36, chords: [0, 0, 6, 6, 3, 3, 4, 4],
             mel: [0, -1, 2, 3, 4, -1, 3, -1, 2, -1, 0, -1, 1, -1, -1, -1, 4, -1, 5, 6, 7, -1, 6, 4, 3, 4, 2, 1, 0, -1, -1, -1] },
  // the toy factory: a bouncy, clockwork tune, like a music box that runs a bit too fast
  factory: { root: 64, scale: "major",  beat: 0.17, lead: "square",   vol: 0.03, chords: [0, 0, 3, 4, 0, 5, 3, 4],
             mel: [0, 4, 7, 4, 0, 4, 7, -1, 5, 4, 2, 4, 5, -1, -1, -1, 3, 5, 7, 5, 3, 5, 9, -1, 7, 5, 4, 2, 0, -1, 0, -1] }
};

let MUSIC = null;

function midiOf(th, step, octave = 0) {
  const sc = SCALES[th.scale], o = Math.floor(step / 7), d = ((step % 7) + 7) % 7;
  return th.root + sc[d] + 12 * (o + octave);
}

function musicNote(midi, when, dur, wave, vol, out) {
  const o = AC.createOscillator(), gn = AC.createGain();
  o.type = wave; o.frequency.value = 440 * Math.pow(2, (midi - 69) / 12);
  gn.gain.setValueAtTime(0.0001, when);
  gn.gain.exponentialRampToValueAtTime(vol, when + 0.015);
  gn.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  o.connect(gn).connect(out); o.start(when); o.stop(when + dur + 0.03);
}

function musicTick() {
  if (!MUSIC || document.hidden) return;
  const m = MUSIC, th = m.th;
  // plan the notes of the next 0.3 s, so the tune never stutters and stops quickly
  while (m.next < AC.currentTime + 0.3) {
    const i = m.step % th.mel.length, n = th.mel[i];
    if (n >= 0) musicNote(midiOf(th, n), m.next, th.beat * 0.9, th.lead, th.vol, m.out);
    if (i % 4 === 0 || i % 4 === 2) {
      const c = th.chords[Math.floor(i / 4) % th.chords.length];
      musicNote(midiOf(th, c, -2), m.next, th.beat * (i % 4 === 0 ? 1.8 : 1.2), "triangle", 0.09, m.out);
    }
    m.step++;
    m.next += th.beat;
  }
}

function musicStop() {
  if (!MUSIC) return;
  clearInterval(MUSIC.timer);
  const out = MUSIC.out;
  try { out.gain.setTargetAtTime(0.0001, AC.currentTime, 0.08); setTimeout(() => out.disconnect(), 500); } catch (e) {}
  MUSIC = null;
}

// start, change or stop the music to fit what is on screen
function musicFollow() {
  // a film plays its own music, scene by scene; otherwise the room on screen chooses
  const film = mode === "intro" && typeof INTRO !== "undefined" && INTRO && INTRO.film;
  const id = film ? (film.music ? film.music(INTRO.t) : null) : R && R.theme;
  const th = MUSIC_THEMES[id];
  if (!AC || !SOUND.music.on || document.hidden || !th) { musicStop(); return; }
  if (MUSIC && MUSIC.id === id) return;
  musicStop();
  const out = AC.createGain();
  out.gain.value = 1;
  if (th.echo) { // a soft echo for caves and stone rooms
    const dl = AC.createDelay(1), fb = AC.createGain();
    dl.delayTime.value = th.echo; fb.gain.value = 0.3;
    out.connect(dl); dl.connect(fb).connect(dl); fb.connect(BUS.music);
  }
  out.connect(BUS.music);
  MUSIC = { id, th, out, step: 0, next: AC.currentTime + 0.05, timer: null };
  musicTick();
  MUSIC.timer = setInterval(musicTick, 100);
}
// @license-end
