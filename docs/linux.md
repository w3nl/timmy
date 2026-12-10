# Timmy for Linux (Snap Store)

Timmy for Linux is a **snap**: the package format of the Snap Store, where Ubuntu's *App Center* gets its apps. Like the Android app, it is a small wrapper around the same game files as the website:

- `linux/main.js` opens one window with the game, on Electron (Chromium), so the keyboard, controllers and sound work as in Chrome.
- The game is served from `app://timmy/`, so saved progress has its own fixed place, separate from the website.
- Links that open a new window (*Source code*, *Licence*) open in your normal browser. The **Timmy** menu has **Full screen** (**F11**) and **Quit** (**Ctrl+Q**), in English or Dutch after the system language.
- `linux/package.json` holds the snap settings for electron-builder: the name `timmy-game` (the snap is named after `executableName`; the name `timmy` was already taken in the Snap Store), the summary, the category *Game* and the permissions (the default set plus *joystick* for controllers).

## Building

The workflow **Build the Linux app** (`.github/workflows/linux.yml`) builds the snap on every pull request that changes the game or `linux/`, and on `main`:

- The snap is kept as the artifact `timmy-linux` for 30 days.
- On `main` every new version gets its own release, `linux-v1.<GAME_VERSION>.0`, with the snap, marked as the latest release. The newest snap is always at `https://github.com/w3nl/timmy/releases/latest/download/timmy.snap`. Building the same game version again leaves its release as it is.
- With the secret `SNAPCRAFT_STORE_CREDENTIALS` every new version on `main` is uploaded to the Snap Store, in the channel **edge** (or the repository variable `SNAP_CHANNEL`). Players get the **stable** channel (`sudo snap install timmy-game`, the [Snap Store](https://snapcraft.io/timmy-game) and the App Center), so promote a tested version from edge to stable in *Releases*; to publish every version on `main` straight to stable, set the repository variable `SNAP_CHANNEL` to `stable`.

The snap's version follows the game: `GAME_VERSION` N becomes `1.N.0`.

To build it yourself on Linux:

```bash
node tools/build-site.js && rm -rf linux/game && cp -r _site linux/game
```

Give the app the game's version, as the workflow does (without this step the snap is version 1.0.0; this changes `linux/package.json`, so don't commit it):

```bash
cd linux && npm version "1.$(grep -oP 'GAME_VERSION = \K[0-9]+' ../js/settings.js).0" --no-git-tag-version --allow-same-version
```

```bash
npm ci && npm run snap
```

The snap is then in `linux/dist/`. To try the app without building a snap, run `npm start` in `linux/` after copying the game in.

The root `snapcraft.yaml` is a second route: it lets Snapcraft (`snapcraft pack --use-lxd`) and the Snap Store's **Builds** service build directly from this repository (amd64, `core22`, the GNOME extension). Use one route per version, or the store gets two revisions of the same commit.

## Installing the snap from a release (without the store)

```bash
sudo snap install --dangerous ./timmy.snap
```

`--dangerous` is needed because a snap from outside the store isn't signed by the store.

## Publishing in the Snap Store, step by step

1. **An account:** sign in at [snapcraft.io](https://snapcraft.io/) with an Ubuntu One account.
2. **The name:** install the tools and claim the name:
   ```bash
   sudo snap install snapcraft --classic
   ```
   ```bash
   snapcraft login
   ```
   ```bash
   snapcraft register timmy-game
   ```
   Snap names are shared by everyone; `timmy` was taken, so Timmy's snap is `timmy-game`. To use another name, change it in `linux/package.json` (`name`, `executableName`, `desktopName`), `linux/timmy-game.desktop` (and its file name), `snapcraft.yaml`, `tools/snap-credentials.js` and this page.
3. **A login for GitHub Actions** that may only upload this snap:
   ```bash
   snapcraft export-login --snaps=timmy-game --channels=edge,stable timmy-login.txt && gh secret set SNAPCRAFT_STORE_CREDENTIALS --repo w3nl/timmy < timmy-login.txt
   rm timmy-login.txt
   ```
   Do not pipe `export-login` straight into `gh secret set`: when the export fails, the pipe still runs and saves an empty secret. “Store operation failed: invalid-data” means the store refused the limits you asked for; usually the snap name in `--snaps` is not registered to your account (check with `snapcraft names`, register it with `snapcraft register timmy-game`).
   Save the output as it is. Snapcraft wants base64 of the Ubuntu One JSON (`{"t": "u1-macaroon", "v": {"r": …, "d": …}}`); `tools/snap-credentials.js` makes exactly that in the workflow from every way a login gets saved: the output of `export-login`, the same encoded once more, the decoded JSON, or an old `[login.ubuntu.com]` file (raw or in base64). The log of *Upload to the Snap Store* says which form it found, never the login itself. If it says the login is of another type (from `--experimental-login`) or not a login at all, export it again with the command above. If Snapcraft then still refuses it, the login itself has expired or was revoked: export a new one.
4. **The first upload:** run the workflow *Build the Linux app* on `main` (Actions → Run workflow), then test it:
   ```bash
   sudo snap install timmy-game --edge
   ```
5. **The store page** (snapcraft.io → *My snaps* → timmy-game → *Listing*): use the ready-to-copy description and fields in [`store-listings.md`](store-listings.md). Upload `icons/icon-512.png`, `docs/store-assets/snap/featured-banner.png` (720×240) and gameplay screenshots from `docs/screenshots/` (1280×720). Set category *Games*, source code `https://github.com/w3nl/timmy` and licence GPL-3.0.
6. **Release:** when the edge version works, promote it from *edge* to *stable* in *Releases*. Then it is in the App Center for everyone, and players install it with `sudo snap install timmy-game`.

Good to know: the snap is about 100 MB, because Electron brings its own browser, and it is only for amd64 (normal laptops and PCs).
