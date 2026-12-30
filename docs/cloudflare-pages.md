# Timmy on Cloudflare Pages: a preview of every pull request

The live game stays on GitHub Pages (`.github/workflows/pages.yml`). Cloudflare Pages builds the **same site** from every
pull request on a free URL of its own, so a change can be played on a phone or shared before it is merged. Nothing in the
repository is needed for it: the build is set up once in Cloudflare's dashboard.

- **Free:** unlimited sites, requests and bandwidth, 500 builds a month.
- **One origin per preview** (`https://<hash>.timmy-7it.pages.dev`): its saves (`localStorage`) and service worker never mix
  with the live game or with another preview.
- **A link on the pull request:** Cloudflare's GitHub app posts a comment with the preview URL and updates it on every push.

## Setting it up (once)

1. Sign up (free) at <https://dash.cloudflare.com/sign-up>.
2. *Workers & Pages* → *Create application* → *Pages* → *Import an existing Git repository* → *Connect GitHub*. Install
   the Cloudflare app on `w3nl/timmy` only (*Only select repositories*), then pick the repository.
3. **Set up builds and deployments:**
   - Project name: `timmy`. `timmy.pages.dev` was already taken (someone else's blog), so Cloudflare added a suffix: the
     project lives at **`timmy-7it.pages.dev`**.
   - Production branch: `main`.
   - Framework preset: *None*.
   - Build command: `node tools/build-site.js`
   - Build output directory: `_site`
   - Root directory: empty.
   - Environment variables (*Advanced*): `SKIP_DEPENDENCY_INSTALL` = `1` (the build needs nothing from npm; this skips
     installing Playwright for nothing). No `NODE_VERSION`: Cloudflare reads the Node version from `.nvmrc`, as the
     workflows do, so the two stay in step.
4. *Save and Deploy*. The first build deploys `main` to `https://timmy-7it.pages.dev`.

## Only previews, only when the game changes

In the project: *Settings* → *Builds*.

- **Branch control:** keep *Enable automatic production branch deployments* off if `timmy-7it.pages.dev` should not become a
  second live site (GitHub Pages stays the real one); set *Preview branch* to *All non-Production branches*.
- **Build watch paths:** *Include paths*:
  `index.html, privacy.html, LICENSE, manifest.webmanifest, sw.js, css/*, js/*, icons/*, vendor/*, tools/build-site.js`,
  the same list as the `paths` in `pages.yml`. A pull request that only touches docs, tests or the apps then builds
  nothing and saves builds for the month. Keep both lists in step when the game gets a new top-level file or folder
  (`FILES` in `tools/build-site.js`).

## Using a preview

- Open a pull request (or push to a branch): after a minute the Cloudflare bot comments with the URL, and the check
  *Cloudflare Pages* links to it. A branch pushed before the project was connected gets no preview until its next push
  that touches the game.
- Every push gets its own URL (`https://<hash>.timmy-7it.pages.dev`), and the branch a fixed one
  (`https://<branch>.timmy-7it.pages.dev`, with `/` and other odd characters turned into `-`, so `game-feel` becomes
  `https://game-feel.timmy-7it.pages.dev`): the branch URL always shows the latest push.
- A preview is a new origin, so it starts with no saves: use *Save games* to bring progress over from the live game
  (export there, import in the preview).
- `?lang=nl` or `?lang=en` works as on the live site.
- Pull requests from **forks** are not built (Cloudflare does not build them); a maintainer can push the branch to this
  repository to get a preview.

## Keeping previews private (optional)

Previews are public by default, though their URLs are not listed anywhere. To lock them: *Settings* → *General* →
*Access policy* → *Enable* puts Cloudflare Access (free for up to 50 users) in front of every preview URL, so only
the e-mail addresses you allow can open them.

## Removing it

*Settings* → *General* → *Delete project*, and uninstall the Cloudflare app under GitHub → *Settings* →
*Applications*.
