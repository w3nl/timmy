# Timmy in Microsoft Edge Add-ons

Edge runs Chrome extensions as they are, so the Edge add-on is **the Chrome extension's own zip**: nothing extra to build
or keep up. See [`chrome-web-store.md`](chrome-web-store.md) for what is in it (Manifest V3, no permissions, the game
inside it, offline).

## Sending it in

1. Register in Partner Center for the Microsoft Edge program: <https://partner.microsoft.com/dashboard/microsoftedge/>.
   Registering as a developer is free.
2. *Create new extension* → upload `dist/timmy-chrome.zip` (made by `npm run build:chrome`, or the `timmy-chrome`
   artifact of the workflow *Build the Chrome extension*).
3. **Availability:** public, all markets.
4. **Properties:** category **Entertainment** (Edge has no Games category for extensions); privacy policy
   `https://w3nl.github.io/timmy/privacy.html`; website `https://w3nl.github.io/timmy/`; support
   `https://github.com/w3nl/timmy/issues`. Mature content: no.
5. **Store listing** (English (United Kingdom), and Dutch): the descriptions from [`store-listings.md`](store-listings.md)
   (the description must be at least 250 characters: the full description is); store logo
   [`store-assets/edge/store-logo.png`](store-assets/edge/store-logo.png) (300×300, made by `npm run store`); small promotional
   tile [`small-promo-tile.jpg`](store-assets/chrome/small-promo-tile.jpg) (440×280); large promotional tile
   [`marquee-promo-tile.jpg`](store-assets/chrome/marquee-promo-tile.jpg) (1400×560); screenshots: the 1280×800 JPEGs in
   [`store-assets/chrome/`](store-assets/chrome/); YouTube video `https://www.youtube.com/watch?v=A3Ps9a6_drY`.
6. **Submission notes for certification:** "A platform game for children. Click the toolbar button to open the game in a
   tab. No permissions, no network access, no data collected." Then publish; the review takes up to a week.

## A new version

The same zip as for Chrome: after `npm run build:chrome`, upload it under *Extension overview → Update* (Edge wants a
higher version than the last one, which `GAME_VERSION` gives).
