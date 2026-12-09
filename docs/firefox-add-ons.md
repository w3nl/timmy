# Timmy in Firefox Add-ons (AMO)

The Firefox extension is the same small wrapper as the Chrome extension, around the same game files as the website:

- `firefox/background.js` opens the game in a tab when you click the Timmy button in the toolbar (and once right after
  installing); if the game is already open, it brings that tab to the front. Firefox runs a Manifest V3 background as a
  script (an event page), not as a service worker, hence its own file.
- The game is **inside the add-on**, so it works offline. There is no service worker (`moz-extension:` counts as an app
  in `IN_APP`, so the game shows no install screen either).
- It asks for **no permissions**, collects no data (`data_collection_permissions: { required: ["none"] }`) and runs no
  code from elsewhere. It needs Firefox 140 or newer (the ESR), the first that reads those data settings.
- The add-on id is `timmy-game@w3nl.github.io`. **Never change it:** AMO knows the add-on by it, and a new id is a new add-on.
- The icons are the Chrome extension's (`chrome/chrome-icons/`).
- Progress is saved in the add-on, apart from the website.

## Building

```bash
npm run build:firefox
```

This makes `dist/timmy-firefox.zip` (and `dist/firefox/` unpacked), version `1.<GAME_VERSION>.0` like the Chrome and
Linux apps. The workflow *Build the Firefox extension* (`.github/workflows/firefox.yml`) builds it on every change to the
game and keeps the zip as the artifact `timmy-firefox`. `tests/pwa.spec.js` checks the manifest.

To try it: open `about:debugging#/runtime/this-firefox`, choose *Load Temporary Add-on…* and pick
`dist/firefox/manifest.json`.

## Sending it in

1. Sign in at <https://addons.mozilla.org/developers/> with a Mozilla account. Publishing is free.
2. *Submit a New Add-on* → **On this site** (listed on AMO) → upload `dist/timmy-firefox.zip`. AMO's validator runs at once;
   fix any error it shows before going on.
3. **Source code:** the code is not minified or generated, so answer *No* to the question whether you need to send source
   code. The project page links to GitHub anyway.
4. **Listing:** name `Timmy`; summary: the short description from [`store-listings.md`](store-listings.md); description:
   the full description (English, and add Dutch as a translation); category **Games & Entertainment**; homepage
   `https://w3nl.github.io/timmy/`; support site `https://github.com/w3nl/timmy/issues`; licence **GNU General Public
   License v3.0**; privacy policy: `https://w3nl.github.io/timmy/privacy.html` (or paste its text).
5. **Screenshots:** the 1280×800 JPEGs in [`store-assets/chrome/`](store-assets/chrome/).
6. Send it in; the review usually takes from a few hours to a few days.

## A new version

Raise `GAME_VERSION` (as for every change to the game), run `npm run build:firefox` and upload the zip under
*Manage Status & Versions → Upload a New Version*.
