// The Firefox extension: the toolbar button (and the first install) opens the game in a tab, or brings back the one
// already open. Like chrome/background.js, but as an event page (Firefox runs Manifest V3 backgrounds as scripts) and
// with a fallback where runtime.getContexts() is missing.
const GAME_URL = browser.runtime.getURL("index.html");

async function openGame() {
  const open = browser.runtime.getContexts
    ? (await browser.runtime.getContexts({ contextTypes: ["TAB"], documentUrls: [GAME_URL] }))[0]
    : null;
  if (open && open.tabId >= 0) {
    await browser.tabs.update(open.tabId, { active: true });
    await browser.windows.update(open.windowId, { focused: true });
  } else {
    await browser.tabs.create({ url: GAME_URL });
  }
}

browser.action.onClicked.addListener(openGame);
browser.runtime.onInstalled.addListener((d) => { if (d.reason === "install") openGame(); });
