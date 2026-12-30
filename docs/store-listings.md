# Store listings and artwork

This is the copy-and-upload checklist for Timmy's Google Play (also Google TV), Chrome Web Store, Edge Add-ons, Firefox Add-ons, Microsoft Store, Snap Store and Samsung TV pages, the browser-game sites itch.io and CrazyGames, and the promo video on YouTube. The game and
store artwork are original Timmy material. Use English (United Kingdom) as the primary language and Dutch
(Netherlands) as a translation where the store supports it.

## Copy-ready description

### English (en-GB)

**Name**

```text
Timmy
```

**Short description** (Google Play limit: 80 characters; also suitable for Chrome and Snap)

```text
Find coloured keys, open matching locks and explore Timmy's world.
```

**Full description**

```text
An ash storm has put out the lighthouse in Sunny Bay. Help Timmy light it again and find out where the storm came from. Explore a colourful platform world. Find coloured keys, open matching locks and discover connected rooms. Jump, climb and slide through twenty-four big levels in six lands: mossy forests, a castle, a dark mine, frosty peaks, cloud isles, a sunny bay, a toy factory, the misty Amber Lands with ruins, an observatory and a marsh, the Sweet Lands with candy woods, a funfair, a dollhouse and a toy train, and the Underwater Realm, where Timmy dives past coral reefs and a sunken city to the lair of a grumpy sea monster, and the Volcano Isles, with a jungle shore, lava rivers, crystal caves, a fire temple and a lava giant in the heart of the volcano. Climb ladders and ropes, ride lifts and rafts, collect gems, meet friendly creatures and find secret places.

Find an umbrella, a grappling hook, a flashlight and diving gear. Use them to cross long gaps, reach high ledges, reveal hidden doors and gems, and dive deep under the sea. Pick any level from the world map and explore at your own pace.

A short animated intro starts the journey, and an end film awaits whoever beats the lava giant. Turn on the voices and a storyteller reads them to you. Curious explorers will find a journal of the lighthouse keeper and a few notes left by the maker in secret places.

Play offline with crisp, code-drawn pixel art, original music and sound, and English or Dutch text. Use touch controls, a keyboard or a game controller.

No ads, in-app purchases or account required. Progress stays on your device.
```

### Nederlands (nl-NL)

**Naam**

```text
Timmy
```

**Korte beschrijving**

```text
Zoek gekleurde sleutels, open sloten en ontdek Timmys wereld.
```

**Volledige beschrijving**

```text
Een asstorm heeft de vuurtoren in de Zonnige Baai gedoofd. Help Timmy hem weer aan te steken en ontdek waar de storm vandaan kwam. Verken een kleurrijke platformwereld. Zoek gekleurde sleutels, open bijpassende sloten en ontdek verbonden kamers. Spring, klim en glijd door vierentwintig grote levels in zes landen: mossige bossen, een kasteel, een donkere mijn, ijzige toppen, wolkeneilanden, een zonnige baai, een speelgoedfabriek, de mistige Amberlanden met ruïnes, een sterrenwacht en een moeras, de Zoete Landen met een snoepbos, een kermis, een poppenhuis en een speelgoedtrein, en het Onderwaterrijk, waar Timmy langs koraalriffen en een verzonken stad naar het hol van een chagrijnig zeemonster duikt, en de Vulkaaneilanden, met een junglekust, lavarivieren, kristalgrotten, een vuurtempel en een lavareus in het hart van de vulkaan. Klim langs ladders en touwen, rijd mee op liften en vlotten, verzamel edelstenen, ontmoet vriendelijke wezens en vind geheime plekken.

Vind een paraplu, grijphaak, zaklamp en duikpak. Gebruik ze om grote afstanden te overbruggen, hoge richels te bereiken, verborgen deuren en edelstenen te ontdekken en diep onder zee te duiken. Kies zelf een level op de wereldkaart en verken op je eigen tempo.

Een korte animatie begint de reis, en wie de lavareus verslaat, krijgt een eindfilm. Zet de stemmen aan en een verteller leest ze voor. Nieuwsgierige ontdekkers vinden in geheime plekken een dagboek van de vuurtorenwachter en een paar briefjes van de maker.

Speel offline met scherpe, in code getekende pixelkunst, eigen muziek en geluid, en Engelse of Nederlandse teksten. Gebruik aanraakbediening, een toetsenbord of controller.

Geen advertenties, aankopen in de app of account nodig. Je voortgang blijft op je apparaat.
```

## Google Play (Android)

- **Create app:** name `Timmy`, default language English (United Kingdom), app type **Game**, free.
- **Category:** **Game → Adventure** (choose the closest available category in Play Console).
- **Short and full descriptions:** use the copy above. Add the Dutch translation under **Manage translations**.
- **App icon:** [`icons/icon-512.png`](../icons/icon-512.png), 512×512.
- **Feature graphic:** [`docs/store-assets/play/feature-graphic.png`](store-assets/play/feature-graphic.png), 1024×500.
- **Phone screenshots:** upload at least two gameplay captures. These English captures are 1280×720 and have no browser chrome:
  - [`store-title-en.png`](screenshots/store-title-en.png)
  - [`store-world-map-en.png`](screenshots/store-world-map-en.png)
  - [`store-misty-forest-en.png`](screenshots/store-misty-forest-en.png)
  - [`store-observatory-en.png`](screenshots/store-observatory-en.png)
  - [`store-assembly-tower-en.png`](screenshots/store-assembly-tower-en.png)
  - [`store-deep-shaft-en.png`](screenshots/store-deep-shaft-en.png)
  - [`store-battlements-en.png`](screenshots/store-battlements-en.png)
- **Promo video:** Play takes a YouTube link: `https://www.youtube.com/watch?v=A3Ps9a6_drY` (the English [`timmy-promo-en.mp4`](store-assets/video/timmy-promo-en.mp4) on YouTube). A Dutch upload of [`timmy-promo-nl.mp4`](store-assets/video/timmy-promo-nl.mp4) can go with the Dutch listing.
- **App content:** answer the age-rating questionnaire truthfully for cartoon platform-game hazards and creatures. Progress stays local; there are no accounts, ads, analytics or in-app purchases. Recheck these answers if the app gains any tracking feature.
- **Data safety and rating, since *Play together* (version 76):** playing alone sends nothing. Only making or joining a room goes online (permission `INTERNET`): a request to our key service at Cloudflare (no name or game data in it and nothing stored, but Cloudflare sees the IP address, as with its STUN server, which tells the device its own address), the set-up through public Nostr relays (encrypted; they see the IP address and a coded room name), and then, straight between the two devices and encrypted (WebRTC, or passed on by Cloudflare's TURN servers), the typed name and what happens in the game. We receive none of it. Suggested answers (check them against the current definitions): *collected* **yes**, declared conservatively: *Personal info → Name* and *App activity → Other actions*, **not shared**, optional, for app functionality, encrypted in transit; no deletion request needed, as nothing is held. In the rating questionnaire **users can interact: yes** (two players in a private room see each other's typed name; no chat). With an audience under 13, read what the Families policy asks of such a feature first.
- **Privacy policy URL:** `https://w3nl.github.io/timmy/privacy.html`. Add it in Play Console and review the data-safety answers against the policy before release.
- **Audience and policy:** choose the intended age groups deliberately. If targeting children, the Play Families requirements apply. The game keeps progress on the device; GitHub Pages may process technical visit data under GitHub's privacy statement.
- **AAB:** build on `main` with the signing secrets configured, then use `timmy-google-play` from the Android workflow. See [`android.md`](android.md) for signing and upload steps.

## Chrome Web Store

- **Item name:** `Timmy`; **category:** **Games**; primary language English (United Kingdom), with Dutch listing text where available.
- **Summary / description:** the short description above. The full description can also be used if the dashboard allows a longer listing.
- **Single purpose:** `Play Timmy, an offline platform game, in a Chrome tab.`
- **Store icon:** [`docs/store-assets/chrome/store-icon.png`](store-assets/chrome/store-icon.png), exactly 128×128. It has 96×96 artwork with a 16 px transparent border. This is the listing image; the extension package separately uses `chrome/chrome-icons/icon-128.png`.
- **Screenshots:** upload the five 1280×800 JPEGs in [`docs/store-assets/chrome/`](store-assets/chrome/) (the most the store takes): `screenshot-title.jpg`, `screenshot-map.jpg`, `screenshot-misty-forest.jpg`, `screenshot-observatory.jpg` and `screenshot-assembly-tower.jpg`.
- **Promo video:** the YouTube field takes `https://www.youtube.com/watch?v=A3Ps9a6_drY`.
- **Promotional tiles:** `small-promo-tile.jpg` is 440×280; `marquee-promo-tile.jpg` is 1400×560 if the dashboard offers the optional large tile.
- **Privacy policy URL:** `https://w3nl.github.io/timmy/privacy.html`. The extension requests no permissions, embeds the game and its code, and does not collect player data. Distribution can be public and all regions after review.
- **Upload:** run `npm run build:chrome` and upload `dist/timmy-chrome.zip`. Raise `GAME_VERSION` before uploading a new package. The extension's generated `manifest.json` description comes from `manifest.webmanifest`; its Web Store category and full listing are set separately in the dashboard.

## Microsoft Edge Add-ons

The Chrome extension's own zip, with a 300×300 store logo
([`docs/store-assets/edge/store-logo.png`](store-assets/edge/store-logo.png)). The steps and fields are in
[`edge-add-ons.md`](edge-add-ons.md).

## Firefox Add-ons (AMO)

`npm run build:firefox` makes `dist/timmy-firefox.zip`; category **Games & Entertainment**, licence GPL-3.0, the Chrome
screenshots. The steps and fields are in [`firefox-add-ons.md`](firefox-add-ons.md).

## Microsoft Store (Windows)

The web app, packaged by PWABuilder. The steps and fields are in [`microsoft-store.md`](microsoft-store.md).

## Snap Store (Linux)

- **Title:** `Timmy`; **category:** **Games** (the Electron package category is `Game`).
- **Summary and full description:** use the English copy above. The Dutch description can be added in the Store listing if localization is available.
- **Icon:** [`icons/icon-512.png`](../icons/icon-512.png), 512×512.
- **Featured banner:** [`docs/store-assets/snap/featured-banner.png`](store-assets/snap/featured-banner.png), 720×240.
- **Screenshots:** use the same English gameplay captures listed for Google Play; they are 1280×720.
- **Video:** the listing takes a YouTube, Vimeo or asciinema link: `https://www.youtube.com/watch?v=A3Ps9a6_drY`, the same YouTube upload of [`timmy-promo-en.mp4`](store-assets/video/timmy-promo-en.mp4).
- **Website/source:** `https://github.com/w3nl/timmy`; **licence:** GPL-3.0.
- **Privacy policy:** `https://w3nl.github.io/timmy/privacy.html`.
- **Upload:** follow [`linux.md`](linux.md). Test the build on `edge` before promoting it to `stable`; only one publishing route should upload a given version.

## Samsung TV (Tizen)

The steps, every Seller Office field and the certificates are in [`samsung-tv.md`](samsung-tv.md).

- **Title:** `Timmy` in English and Dutch, identical to `<name>` in the package's `config.xml`.
- **Description:** the full description above, with the controls paragraph replaced for the TV:

  ```text
  Play with crisp, code-drawn pixel art, original music and sound, and English or Dutch text. Timmy plays best with a game controller (PlayStation, Xbox, Stadia and others, by Bluetooth or USB); the remote works too.
  ```

  ```text
  Speel met scherpe, in code getekende pixelkunst, eigen muziek en geluid, en Engelse of Nederlandse teksten. Timmy speelt het fijnst met een gamecontroller (PlayStation, Xbox, Stadia en andere, via Bluetooth of USB); de afstandsbediening werkt ook.
  ```

- **Tags** (at least 3, separated by commas):

  ```text
  platform game, adventure, pixel art, family, kids, game controller, offline
  ```

  ```text
  platformspel, avontuur, pixelart, familie, kinderen, gamecontroller, offline
  ```

- **Category:** Game; **billing:** Free; **App Feature Info:** External Devices.
- **Artwork** in [`docs/store-assets/samsung/`](store-assets/samsung/): the 1920×1080 icon as a transparent logo
  (`icon-logo-1920x1080.png`) and its background (`icon-background-1920x1080.jpg`), the 512×423 icon
  (`icon-512x423.png`), four 1920×1080 screenshots (`screenshot-1-misty-forest.jpg` to `screenshot-4-map.jpg`) and
  the background of the app's page (`background-1920x1080.jpg`, Timmy in the right 60 %).
- **Privacy policy:** `https://w3nl.github.io/timmy/privacy.html`.
- **Upload:** `npm run build:tizen`, sign it as `Timmy.wgt` with Tizen Studio and upload it.

## Google TV (Android TV)

The Android app is also a Google TV app (it shows on the TV's home screen with its banner); the same `.aab` serves
both. In Play Console, **Advanced settings → Form factors → Android TV**, opt in and add:

- **TV banner:** [`docs/store-assets/play/tv-banner-1280x720.png`](store-assets/play/tv-banner-1280x720.png),
  1280×720.
- **TV screenshots:** the four 1920×1080 Samsung screenshots in [`docs/store-assets/samsung/`](store-assets/samsung/).
- The description can say it plays best with a game controller, as for Samsung above. See
  [`android.md`](android.md#google-tv) for what Google reviews.

## itch.io

The game is played in the browser on its itch.io page, `https://w3news.itch.io/timmy` (in a frame on itch.io's own servers). Progress there is saved
apart from the website.

- **Title:** `Timmy`; **short description or tagline:** the short description above.
- **Kind of project:** **HTML** (not *Downloadable*). **Release status:** *Released*. **Pricing:** *$0 or donate*, or *No payments*.
- **Upload:** run `npm run build:itch` and upload `dist/timmy-itch.zip`; tick **This file will be played in the browser**.
  The zip has `index.html` at its root and no service worker.
- **Embed options:** viewport **960 × 540**, **Mobile friendly** (landscape), **Fullscreen button** on, *Click to launch in
  fullscreen* off (the game fits its frame and has touch buttons). Leave *SharedArrayBuffer support* off.
- **Cover image:** [`docs/store-assets/itch/cover.jpg`](store-assets/itch/cover.jpg), 630×500 (itch.io's recommended size).
- **Gameplay video:** `https://www.youtube.com/watch?v=A3Ps9a6_drY`.
- **Screenshots:** the five 1280×800 JPEGs in [`docs/store-assets/chrome/`](store-assets/chrome/).
- **Description:** the full description above, **without "offline"** in its fourth paragraph ("Play with crisp, code-drawn
  pixel art…" / "Speel met scherpe, in code getekende pixelkunst…"): the game on itch.io has no service worker, so it
  needs a connection. Add that it also plays offline on the website and in the apps, with links to the website, Google Play,
  Firefox Add-ons, the Chrome Web Store, the Snap Store and the source code (`https://github.com/w3nl/timmy`, GPL-3.0).
- **Genre:** *Platformer*. **Tags** (at most 10): `2d`, `pixel-art`, `platformer`, `exploration`, `family-friendly`, `cute`,
  `singleplayer`, `open-source`, `keys`, `controller`. **Languages:** English, Dutch. **Inputs:** keyboard, gamepad, touchscreen.
- Save it as a **draft** first, play it on the page (also on a phone), then make it public.

## CrazyGames

The game is played in a frame on CrazyGames. They review every game and are strict about links to other stores and sites,
so expect a question about the install screen (Google Play, Snap Store, Chrome Web Store) and the source and privacy
links on the title screen.

- **Game name:** `Timmy`; **engine:** *HTML5*.
- **Upload:** run `npm run build:crazygames` and choose the folder `dist/crazygames/` with *Select folder*
  (or upload the files of `dist/timmy-crazygames.zip`). No service worker, `index.html` at the root.
- **Save progress:** *Yes, using LocalStorage*. **Mobile:** yes (touch buttons). **Multiplayer:** no.
  **Muting audio through SDK:** no (the CrazyGames SDK is not in the game).
- **Covers** (keep *Show label zone* on: the logo stays out of the top left corner where CrazyGames puts its label):
  [`cover-landscape.jpg`](store-assets/crazygames/cover-landscape.jpg) 1920×1080,
  [`cover-portrait.jpg`](store-assets/crazygames/cover-portrait.jpg) 800×1200 and
  [`cover-square.jpg`](store-assets/crazygames/cover-square.jpg) 800×800.
- **Preview videos** (shown when a player hovers over the cover; at most 20 s and 50 MB, 16:9 and 2:3):
  [`preview-landscape.mp4`](store-assets/crazygames/preview-landscape.mp4) 1920×1080 and
  [`preview-portrait.mp4`](store-assets/crazygames/preview-portrait.mp4) 1080×1620, both 18 s of play from the first
  frame, without text, cards or fades.

## YouTube (promo video)

The promo video goes on YouTube as two uploads, one per language: the captions and cards are in the picture, so each
language needs its own video. The English one is `https://www.youtube.com/watch?v=A3Ps9a6_drY` (used by the stores
above); upload [`timmy-promo-nl.mp4`](store-assets/video/timmy-promo-nl.mp4) as the Dutch one and link the two to each
other in their descriptions.

- **Quality:** upload the 2K files as they are. YouTube gives a 1440p upload its sharper VP9/AV1 encoding, also to
  viewers who watch at 1080p, and keeps the 60 fps; give it a little time after the upload before the HD versions appear.
- **Video language:** English or Dutch, matching the upload. **Category:** Gaming.
- **Altered or synthetic content:** no; everything is recorded from the game itself.
- **Made for kids:** decide this honestly for each upload. A video aimed mainly at children must be marked as made for
  kids (comments and notifications are then turned off); a trailer for families and parents usually is not.
- **Thumbnail:** 1280×720; start from [`feature-graphic.png`](store-assets/play/feature-graphic.png) or a still of the
  lava giant or the reef with the logo.
- **Chapters:** YouTube needs at least three, each at least 10 seconds long, the first at 0:00, so the scenes of
  `tools/promo-video.js` are grouped by land. The times follow from its `SCENES` (79.9 s in all); work them out again
  after changing a scene's length.
- **Tags** matter little; the title, the first two lines of the description and the first three hashtags (shown above
  the title) count most.
- Put both videos in a playlist with the other games, and pin a comment with the store links.

### English

**Title**

```text
Timmy – Platform Adventure Trailer | Keys, Locks & 24 Levels (Android, Chrome, Linux, Web)
```

**Description**

```text
An ash storm has put out the lighthouse in Sunny Bay. Help Timmy light it again and find out where the storm came from!

▶ Play free in your browser: https://w3nl.github.io/timmy/
📱 Android: https://play.google.com/store/apps/details?id=nl.w3nl.timmy
💻 Chrome: https://chromewebstore.google.com/detail/timmy/geiodhfefnpakphpbbllpiiplmffkfpp
🐧 Linux: https://snapcraft.io/timmy-game
🕹️ itch.io: https://w3news.itch.io/timmy

Find coloured keys, open matching locks and explore 24 big levels in six lands: mossy forests, a castle, a dark mine, frosty peaks, a toy factory, the Sweet Lands with a funfair and a toy train, the Underwater Realm with a grumpy sea monster, and the Volcano Isles with a lava giant. Find an umbrella, a grappling hook, a flashlight and diving gear, and look for secret places.

✔ No ads, no in-app purchases, no account
✔ Plays offline · touch, keyboard or controller
✔ English and Dutch · open source (GPL-3.0): https://github.com/w3nl/timmy

🇳🇱 Nederlandse versie: <link to the Dutch video>

0:00 Forest and castle: keys, locks, umbrella and hook
0:16 The dark mine and the frosty peaks
0:29 The windmill, the sunny bay and the toy factory
0:41 The marsh and the Sweet Lands
0:54 The Underwater Realm and the Volcano Isles
1:08 The story and the world map

#Timmy #PlatformGame #IndieGame
```

**Tags**

```text
Timmy, Timmy game, platform game, platformer, pixel art, indie game, family game, kids game, browser game, free game, no ads, offline game, Android game, Chrome game, Linux game, retro platformer, keys and locks, open source game
```

### Nederlands

**Titel**

```text
Timmy – Platformspel Trailer | Sleutels, sloten & 24 levels (Android, Chrome, Linux, Web)
```

**Beschrijving**

```text
Een asstorm heeft de vuurtoren in de Zonnige Baai gedoofd. Help Timmy hem weer aan te steken en ontdek waar de storm vandaan kwam!

▶ Gratis spelen in je browser: https://w3nl.github.io/timmy/?lang=nl
📱 Android: https://play.google.com/store/apps/details?id=nl.w3nl.timmy
💻 Chrome: https://chromewebstore.google.com/detail/timmy/geiodhfefnpakphpbbllpiiplmffkfpp
🐧 Linux: https://snapcraft.io/timmy-game
🕹️ itch.io: https://w3news.itch.io/timmy

Zoek gekleurde sleutels, open sloten met dezelfde kleur en verken 24 grote levels in zes landen: mossige bossen, een kasteel, een donkere mijn, ijzige toppen, een speelgoedfabriek, de Zoete Landen met een kermis en een speelgoedtrein, het Onderwaterrijk met een chagrijnig zeemonster en de Vulkaaneilanden met een lavareus. Vind een paraplu, grijphaak, zaklamp en duikpak, en zoek de geheime plekken.

✔ Geen advertenties, geen aankopen, geen account
✔ Speelt offline · aanraken, toetsenbord of controller
✔ Nederlands en Engels · open source (GPL-3.0): https://github.com/w3nl/timmy

🇬🇧 English version: https://www.youtube.com/watch?v=A3Ps9a6_drY

0:00 Bos en kasteel: sleutels, sloten, paraplu en grijphaak
0:16 De donkere mijn en de ijzige toppen
0:29 De molen, de zonnige baai en de speelgoedfabriek
0:41 Het moeras en de Zoete Landen
0:54 Het Onderwaterrijk en de Vulkaaneilanden
1:08 Het verhaal en de wereldkaart

#Timmy #Platformspel #IndieGame
```

**Tags**

```text
Timmy, Timmy spel, platformspel, platformgame, pixelart, indie game, spel voor kinderen, familiespel, browserspel, gratis spel, zonder reclame, offline spel, Android spel, Linux spel, Nederlands spel, open source spel
```

## Generate and maintain the artwork

Run:

```bash
npm run store
```

This uses Playwright (the same optional tool as `npm run icons`) and Timmy's existing screenshots and icon. It creates
the feature graphic, Google TV banner, Chrome store icon, Chrome screenshots and promotional tiles, Snap featured banner, and the Samsung TV screenshots and page background in
`docs/store-assets/` (`PW_CHROMIUM=/path/to/chromium npm run store` uses a Chromium that is already installed). Run it again after changing the icon or the source screenshots. The Samsung icons (the 1920×1080 logo and background, the 512×423 icon) and the Android TV banner in the app come from `npm run icons`; run that first. The English screenshots remain
in `docs/screenshots/` and are reused for the Play and Snap listings.

### The promo video

```bash
npm run video
```

This plays the game itself in Playwright (the title screen demo's autopilot, `autoPilot()` in `js/main.js`, walks and
jumps without walking into walls or creatures, opens a lock with its key, waits for rafts, rides geysers, uses the
umbrella, the grappling hook and the flashlight where a scene shows them, and bops the lava giant; a few scenes have
moves of their own (`act` in `SCENES`, `sceneAct()`): climbing a rope in the mine, pulling the windmill's lever, and
swimming across the marsh and climbing out; Timmy rides the toy train and dives at the reef) and records every frame at the game's fixed time step, so the video is smooth
whatever the computer's speed. The page is 1280×720 at device scale 2, so the game draws its pixels at a whole scale of
the 2560×1440 canvas and the captions and cards are as sharp as the game; every frame goes to ffmpeg as PNG (no frame is
compressed twice, and none is stored on disk), which encodes it with x264 (`-tune animation`). ffmpeg turns the frames into [`docs/store-assets/video/timmy-promo-en.mp4`](store-assets/video/timmy-promo-en.mp4)
and [`timmy-promo-nl.mp4`](store-assets/video/timmy-promo-nl.mp4): 2560×1440 (2K), 60 fps, one game step per frame, about 80 seconds, with the game's own music, sound effects and ambience (no voices).
Beside each there is the same picture without sound, [`timmy-promo-en-silent.mp4`](store-assets/video/timmy-promo-en-silent.mp4)
and [`timmy-promo-nl-silent.mp4`](store-assets/video/timmy-promo-nl-silent.mp4), for places that play a video muted or
put their own music under it (the picture is copied as it is, not encoded again).
It opens with a title card, shows scenes from the levels with a caption (from the forest through the Sweet Lands and the reef to the lava giant), a moment of the end scene, walks along the world map of the Volcano Isles, and
ends on a card with where to play. The scenes and captions are the `SCENES` list in `tools/promo-video.js`; to tune
one, `SCENE=factory npm run video` makes a contact sheet of that scene only (`sheet-factory.jpg`, not to be committed).

`npm run short` makes a vertical short for YouTube Shorts from the same scenes: [`timmy-short-en.mp4`](store-assets/video/timmy-short-en.mp4)
and [`timmy-short-nl.mp4`](store-assets/video/timmy-short-nl.mp4), 1080×1920 at 60 fps and about 52 seconds (under the
minute), with beside each the same picture without sound ([`timmy-short-en-silent.mp4`](store-assets/video/timmy-short-en-silent.mp4),
[`timmy-short-nl-silent.mp4`](store-assets/video/timmy-short-nl-silent.mp4)). Its scenes are `SHORT_SCENES`, a choice of
`SCENES` with their own lengths (the toy train, the mine shaft, the snow, the factory, the marsh and the end film stay
out); the script stops when they add up to a minute or more. The game is drawn at a whole scale of 3 (360×640 game
pixels) and the captions sit a quarter up from the bottom, above the title and buttons YouTube lays over a short.
`SCENE=castle npm run short` makes a contact sheet of one scene in the short's shape.
It needs ffmpeg, and Playwright as for `npm run icons` (`PW_CHROMIUM=/path/to/chromium` uses a Chromium that is
already installed). Run it again after a visible change to the levels.

### The artwork for CrazyGames and itch.io

```bash
npm run crazygames
npm run itch
```

The same script as the promo video (`tools/promo-video.js`), with the HUD hidden. `npm run crazygames` makes the three
covers (a moment in the treetops with the logo at the bottom) and the two preview videos (`CRAZY_SCENES`: the treetops,
the battlements, the toy train, the reef and the volcano, 3.6 s each, at a whole-number pixel scale) in
`docs/store-assets/crazygames/`; `ONLY=covers` or `ONLY=videos` makes only those. `npm run itch` makes the itch.io cover
in `docs/store-assets/itch/`. Run them again after a visible change to those rooms.

Store listing fields are entered in each vendor's dashboard; building the app package does not submit or update the
store page. Before a public release, verify current console dimensions, privacy disclosures, contact details, and
target-audience requirements.
