# Timmy in the Microsoft Store (Windows)

The Windows app is the web app itself, wrapped by **PWABuilder** into an MSIX package: it loads the game from
`https://w3nl.github.io/timmy/` and plays offline with the service worker. Every update published to GitHub Pages
reaches the Windows app by itself; a new package is only needed when the manifest or the icons change.

- No Windows computer is needed to make the package: PWABuilder runs in the browser. A Windows computer is only handy to
  try the test package before sending it in.
- Registering as an individual developer in the Microsoft Store is free (Microsoft checks your identity).
- In the app, Timmy runs standalone, so the game hides *Play as an app* by itself (`STANDALONE()` in `js/settings.js`).
- Progress is saved in the app, apart from the website in a browser.

## The manifest

`manifest.webmanifest` has what PWABuilder and the Store read: a stable `id` (`./`, so the app stays the same app
whatever `start_url` becomes), `lang`, `categories` (`games`, `entertainment`, `kids`), the icons (192, 512 and a maskable
512; PWABuilder makes the Windows tile sizes from them) and four `screenshots` (1280×800, `form_factor: "wide"`, in
`icons/screenshots/`, copied from the Chrome screenshots by `npm run store`). `tests/pwa.spec.js` checks them.

## Sending it in

1. **Developer account:** sign up at <https://storedeveloper.microsoft.com> as an *individual developer* with a Microsoft account.
2. **Reserve the name** in Partner Center: *Apps and games → New product → MSIX or PWA app*, name `Timmy`.
3. Open *Product management → Product identity* and note the **Package/Identity name**, the **Publisher ID**
   (`CN=…`) and the **Publisher display name**.
4. **Make the package:** go to <https://www.pwabuilder.com>, enter `https://w3nl.github.io/timmy/`, choose
   *Package for stores → Windows*, and fill in those three values (version: `1.<GAME_VERSION>.0`, like the Chrome and
   Linux apps). Download the zip: it holds the `.msixbundle` for the Store and a test package with install instructions.
5. **Try it** (optional) on a Windows computer: unzip and follow the README of the test package.
6. **Submission** in Partner Center:
   - *Packages:* upload the `.msixbundle`.
   - *Pricing and availability:* free, all markets.
   - *Properties:* category **Games**, subcategory *Platformer* (or *Family & kids*); privacy policy
     `https://w3nl.github.io/timmy/privacy.html`; website `https://w3nl.github.io/timmy/`.
   - *Age ratings:* fill in the IARC questionnaire (no violence beyond cartoon creatures, no chat, no purchases, no data collected).
   - *Store listings* (English (United Kingdom), and Dutch): the descriptions from [`store-listings.md`](store-listings.md);
     screenshots: the 1280×800 JPEGs in [`store-assets/chrome/`](store-assets/chrome/) (the Store takes 1366×768 or
     larger as its recommended size, but accepts these); the trailer can be the promo video
     [`timmy-promo-en.mp4`](store-assets/video/timmy-promo-en.mp4).
7. Send it in. The certification usually takes a few days.

## A new version

Only after a change to `manifest.webmanifest` or the icons: make a new package in PWABuilder with a higher version and
upload it in a new submission. Changes to the game itself reach the app through GitHub Pages.
