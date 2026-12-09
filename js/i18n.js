// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Two languages: English (en-GB) and Dutch. Every text the player sees is T("English", "Nederlands").
const LANG = (() => {
  try {
    const q = new URLSearchParams(location.search).get("lang");
    if (q === "en" || q === "nl") { localStorage.setItem("timmy-lang", q); return q; }
    const s = localStorage.getItem("timmy-lang");
    if (s === "en" || s === "nl") return s;
  } catch (e) {}
  return /^nl\b/i.test(navigator.language || "") ? "nl" : "en";
})();
document.documentElement.lang = LANG === "nl" ? "nl-NL" : "en-GB";

function T(en, nl) { return LANG === "nl" ? nl : en; }

function setLang(l) {
  try { localStorage.setItem("timmy-lang", l); } catch (e) {}
  location.reload();
}
// @license-end
