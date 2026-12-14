# Timmy for Linux (Snap Store)

Timmy for Linux is a **snap**: the package format of the Snap Store, where Ubuntu's *App Center* gets its apps. Like the Android app, it is a small wrapper around the same game files as the website:

- `linux/main.js` opens one window with the game, on Electron (Chromium), so the keyboard, controllers and sound work as in Chrome.
- The game is served from `app://timmy/`, so saved progress has its own fixed place, separate from the website.
- Links that open a new window (*Source code*, *Licence*) open in your normal browser. The **Timmy** menu has **Full screen** (**F11**) and **Quit** (**Ctrl+Q**), in English or Dutch after the system language.
- `linux/package.json` holds the snap settings for electron-builder: the name `timmy-game` (the snap is named after `executableName`; the name `timmy` was already taken in the Snap Store), the summary, the category *Game* and the permissions (the default set plus *joystick* for controllers).

## Building

The workflow **Build the Linux app** (`.github/workflows/linux.yml`) builds both snaps on pull requests that change the game or Linux packaging, and on `main`. AMD64 uses electron-builder's snap target; ARM64 uses `snapcraft.yaml` on a native ARM64 runner:

- The artifacts `timmy-linux` (AMD64) and `timmy-linux-arm64` (ARM64) are kept for 30 days.
- On `main` every new version gets one release, `linux-v1.<GAME_VERSION>.0`, marked as the latest release. It contains both [`timmy.snap` (AMD64)](https://github.com/w3nl/timmy/releases/latest/download/timmy.snap) and [`timmy-arm64.snap` (ARM64)](https://github.com/w3nl/timmy/releases/latest/download/timmy-arm64.snap). Existing releases are not changed: the ARM64 asset first appears with the next new game version.
- With the secret `SNAPCRAFT_STORE_CREDENTIALS`, both snaps are uploaded to the Snap Store in **edge** (or the repository variable `SNAP_CHANNEL`). Players on **stable** get the revision for their architecture. Test and promote both revisions from edge to stable in *Releases*.

The snap's version follows the game: `GAME_VERSION` N becomes `1.N.0`.

To build it yourself on AMD64 Linux with electron-builder:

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

To build on ARM64 Linux, install Snapcraft and initialise LXD, then run from the repository root:

```bash
snapcraft pack --use-lxd --build-for=arm64 --output=timmy-arm64.snap
```

The same `snapcraft.yaml` also supports native AMD64 builds (`--build-for=amd64`) and the Snap Store's **Builds** service. Use one publishing route per version and architecture to avoid duplicate revisions.

## Installing the snap from a release (without the store)

Use `dpkg --print-architecture` on Debian, Ubuntu or Raspberry Pi OS to check which package you need. On other distributions, `uname -m` reports `x86_64` for AMD64 and `aarch64` for ARM64. A Raspberry Pi or Pinebook Pro needs a 64-bit system with a graphical desktop and working `snapd`; the ARM64 snap does not run on 32-bit ARM (`armhf`).

- AMD64: `sudo snap install --dangerous ./timmy.snap`
- ARM64: `sudo snap install --dangerous ./timmy-arm64.snap`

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
6. **Release:** after testing the edge revision on each architecture, promote both from *edge* to *stable* in *Releases*. Players then install the appropriate revision with `sudo snap install timmy-game`.

The snap includes Electron's browser. If your Linux distribution does not support snaps, install the web app through Chromium instead.
