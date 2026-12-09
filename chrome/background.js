// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// The Chrome extension: the toolbar button (and the first install) opens the game in a tab, or brings back the one already open.
const GAME_URL = chrome.runtime.getURL("index.html");

async function openGame() {
  const [open] = await chrome.runtime.getContexts({ contextTypes: ["TAB"], documentUrls: [GAME_URL] });
  if (open && open.tabId >= 0) {
    await chrome.tabs.update(open.tabId, { active: true });
    await chrome.windows.update(open.windowId, { focused: true });
  } else {
    await chrome.tabs.create({ url: GAME_URL });
  }
}

chrome.action.onClicked.addListener(openGame);
chrome.runtime.onInstalled.addListener((d) => { if (d.reason === "install") openGame(); });
// @license-end
