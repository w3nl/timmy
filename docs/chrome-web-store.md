# Timmy in the Chrome Web Store

The Chrome extension is a small wrapper around the same game files as the website, like the Android and Linux apps:

- `chrome/background.js` opens the game in a tab when you click the Timmy button in the toolbar (and once right after installing). If the game is already open, it brings that tab to the front.
- The game is **inside the extension**, so it works offline, also on a Chromebook. There is no service worker: it only runs on http(s), and the extension doesn't need one.
- It asks for **no permissions** and runs no code from elsewhere. It needs Chrome 116 or newer (`minimum_chrome_version`).
- Progress is saved in the extension, separate from the website.
- The extension icons are in `chrome/chrome-icons/` (16, 32, 48 and 128 px), made by `npm run icons` from the game's own drawing of Timmy. The separate 128×128 Web Store listing icon is `docs/store-assets/chrome/store-icon.png`.

## Building

```bash
npm run build:chrome
```

This copies the site (`tools/build-site.js`, without `sw.js`) and makes `dist/timmy-chrome.zip` (to upload) and `dist/chrome/` (the same files unpacked). The workflow **Build the Chrome extension** does the same on every change and keeps the zip as the artifact `timmy-chrome`. The version follows the game: `GAME_VERSION` N becomes `1.N.0`. The Web Store only takes a higher version than the last upload, so raise `GAME_VERSION` before uploading again.

To try it first: open `chrome://extensions`, turn on **Developer mode**, choose **Load unpacked** and select `dist/chrome/`.

## Publishing, step by step

1. Sign in to the [Chrome Web Store developer dashboard](https://chromewebstore.google.com/devconsole) (a one-time registration fee applies).
2. **New item** → drop `dist/timmy-chrome.zip`.
3. **Store listing:** use the copy and assets in [`store-listings.md`](store-listings.md): category *Games*, the 128×128 `store-icon.png`, four 1280×800 screenshots and the 440×280 small promo tile. The optional 1400×560 marquee tile is there too.
4. **Privacy:** use the single purpose "Play Timmy, an offline platform game, in a Chrome tab."; no permissions to justify; no player data collected. Privacy policy: `https://w3nl.github.io/timmy/privacy.html`.
5. **Distribution:** public, all regions. Submit for review.

The item ID is `geiodhfefnpakphpbbllpiiplmffkfpp`: the listing is https://chromewebstore.google.com/detail/geiodhfefnpakphpbbllpiiplmffkfpp, linked from the install screen (`CHROME_STORE` in `js/settings.js`) on Chrome on a computer or Chromebook.

For an update: build again with a higher `GAME_VERSION`, then **Package → Upload new package** on the item in the dashboard.
