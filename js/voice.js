// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Timmy: voices. When voices are on, Timmy says what he finds out loud with the browser's own speech (Web Speech
// API): a key, a locked door, ouch, and the level he starts and finishes. In the game's language (en-GB or nl-NL),
// with a matching device voice, a little higher, like a kid. Off by default; the switch and volume are in the
// settings. Where the browser cannot speak (often in an app's web view) the voices row is hidden.

const CAN_SPEAK = typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance === "function";
let voicePick = null;

function pickVoice() {
  if (!CAN_SPEAK) return null;
  const want = LANG === "nl" ? "nl" : "en", list = speechSynthesis.getVoices();
  const same = list.filter((v) => v.lang && v.lang.toLowerCase().startsWith(want));
  const exact = same.filter((v) => v.lang.toLowerCase().replace("_", "-") === (want === "nl" ? "nl-nl" : "en-gb"));
  const pool = exact.length ? exact : same;
  // a kid's voice is closer to a woman's than a man's; browsers do not say which, so guess from the name
  const female = pool.find((v) => /female|vrouw|woman|zira|hazel|susan|libby|sonia|maisie|fenna|colette|claire|lotte|ellen|google uk english female|google nederlands/i.test(v.name));
  return female || pool[0] || null;
}
if (CAN_SPEAK) { voicePick = pickVoice(); speechSynthesis.addEventListener?.("voiceschanged", () => { voicePick = pickVoice(); }); }

// narrate: the films' storyteller, a calmer voice, and lines queue up instead of cutting each other off
function speak(text, narrate) {
  if (!CAN_SPEAK || !SOUND.voices.on || !text) return;
  if (typeof demo !== "undefined" && demo) return; // the demo on the title screen plays without voices
  const clean = String(text).replace(/<small>/g, ". ").replace(/<[^>]*>/g, "").replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2190}-\u{21FF}]/gu, "").trim();
  if (!clean) return;
  try {
    if (!narrate) speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(clean);
    u.lang = LANG === "nl" ? "nl-NL" : "en-GB";
    if (voicePick) u.voice = voicePick;
    u.pitch = narrate ? 1.1 : 1.45; u.rate = narrate ? 1.08 : 1.05; u.volume = SOUND.voices.vol;
    speechSynthesis.speak(u);
  } catch (e) {}
}

function stopSpeaking() { if (CAN_SPEAK) try { speechSynthesis.cancel(); } catch (e) {} }
// @license-end
