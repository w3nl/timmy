// Two languages: English (en-GB) and Dutch. Every text the player sees is T("English", "Nederlands").
const LANG = (() => {
  try {
    const q = new URLSearchParams(location.search).get("lang");
    if (q === "en" || q === "nl") { localStorage.setItem("tiny-chicken-lang", q); return q; }
    const s = localStorage.getItem("tiny-chicken-lang");
    if (s === "en" || s === "nl") return s;
  } catch (e) {}
  return /^nl\b/i.test(navigator.language || "") ? "nl" : "en";
})();
document.documentElement.lang = LANG === "nl" ? "nl-NL" : "en-GB";

function T(en, nl) { return LANG === "nl" ? nl : en; }
function TT(pair) { return T(pair[0], pair[1]); }

function setLang(l) {
  try { localStorage.setItem("tiny-chicken-lang", l); } catch (e) {}
  const url = new URL(location.href);
  url.searchParams.delete("lang");
  location.replace(url.toString());
}
