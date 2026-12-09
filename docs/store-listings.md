# Store listings and artwork

This is the copy-and-upload checklist for Timmy's Google Play, Chrome Web Store and Snap Store pages. The game and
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
- **Promo video:** Play takes a YouTube link: `https://www.youtube.com/watch?v=yF36LKbzvcc` (the English [`timmy-promo-en.mp4`](store-assets/video/timmy-promo-en.mp4) on YouTube). A Dutch upload of [`timmy-promo-nl.mp4`](store-assets/video/timmy-promo-nl.mp4) can go with the Dutch listing.
- **App content:** answer the age-rating questionnaire truthfully for cartoon platform-game hazards and creatures. Progress stays local; there are no accounts, ads, analytics or in-app purchases. Recheck these answers if the app gains any network or tracking feature.
- **Privacy policy URL:** `https://w3nl.github.io/timmy/privacy.html`. Add it in Play Console and review the data-safety answers against the policy before release.
- **Audience and policy:** choose the intended age groups deliberately. If targeting children, the Play Families requirements apply. The game keeps progress on the device; GitHub Pages may process technical visit data under GitHub's privacy statement.
- **AAB:** build on `main` with the signing secrets configured, then use `timmy-google-play` from the Android workflow. See [`android.md`](android.md) for signing and upload steps.

## Chrome Web Store

- **Item name:** `Timmy`; **category:** **Games**; primary language English (United Kingdom), with Dutch listing text where available.
- **Summary / description:** the short description above. The full description can also be used if the dashboard allows a longer listing.
- **Single purpose:** `Play Timmy, an offline platform game, in a Chrome tab.`
- **Store icon:** [`docs/store-assets/chrome/store-icon.png`](store-assets/chrome/store-icon.png), exactly 128×128. It has 96×96 artwork with a 16 px transparent border. This is the listing image; the extension package separately uses `chrome/chrome-icons/icon-128.png`.
- **Screenshots:** upload the five 1280×800 JPEGs in [`docs/store-assets/chrome/`](store-assets/chrome/) (the most the store takes): `screenshot-title.jpg`, `screenshot-map.jpg`, `screenshot-misty-forest.jpg`, `screenshot-observatory.jpg` and `screenshot-assembly-tower.jpg`.
- **Promo video:** the YouTube field takes `https://www.youtube.com/watch?v=yF36LKbzvcc`.
- **Promotional tiles:** `small-promo-tile.jpg` is 440×280; `marquee-promo-tile.jpg` is 1400×560 if the dashboard offers the optional large tile.
- **Privacy policy URL:** `https://w3nl.github.io/timmy/privacy.html`. The extension requests no permissions, embeds the game and its code, and does not collect player data. Distribution can be public and all regions after review.
- **Upload:** run `npm run build:chrome` and upload `dist/timmy-chrome.zip`. Raise `GAME_VERSION` before uploading a new package. The extension's generated `manifest.json` description comes from `manifest.webmanifest`; its Web Store category and full listing are set separately in the dashboard.

## Snap Store (Linux)

- **Title:** `Timmy`; **category:** **Games** (the Electron package category is `Game`).
- **Summary and full description:** use the English copy above. The Dutch description can be added in the Store listing if localization is available.
- **Icon:** [`icons/icon-512.png`](../icons/icon-512.png), 512×512.
- **Featured banner:** [`docs/store-assets/snap/featured-banner.png`](store-assets/snap/featured-banner.png), 720×240.
- **Screenshots:** use the same English gameplay captures listed for Google Play; they are 1280×720.
- **Video:** the listing takes a YouTube, Vimeo or asciinema link: `https://www.youtube.com/watch?v=yF36LKbzvcc`, the same YouTube upload of [`timmy-promo-en.mp4`](store-assets/video/timmy-promo-en.mp4).
- **Website/source:** `https://github.com/w3nl/timmy`; **licence:** GPL-3.0.
- **Privacy policy:** `https://w3nl.github.io/timmy/privacy.html`.
- **Upload:** follow [`linux.md`](linux.md). Test the build on `edge` before promoting it to `stable`; only one publishing route should upload a given version.

## Generate and maintain the artwork

Run:

```bash
npm run store
```

This uses Playwright (the same optional tool as `npm run icons`) and Timmy's existing screenshots and icon. It creates
the feature graphic, Chrome store icon, Chrome screenshots and promotional tiles, and Snap featured banner in
`docs/store-assets/` (`PW_CHROMIUM=/path/to/chromium npm run store` uses a Chromium that is already installed). Run it again after changing the icon or the source screenshots. The English screenshots remain
in `docs/screenshots/` and are reused for the Play and Snap listings.

### The promo video

```bash
npm run video
```

This plays the game itself in Playwright (an autopilot walks and jumps, and uses the umbrella, the grappling hook and
the flashlight where a scene shows them; Timmy rides the toy train and dives at the reef) and records every frame at the game's fixed time step, so the video is smooth
whatever the computer's speed. ffmpeg turns the frames into [`docs/store-assets/video/timmy-promo-en.mp4`](store-assets/video/timmy-promo-en.mp4)
and [`timmy-promo-nl.mp4`](store-assets/video/timmy-promo-nl.mp4): 1280×720, 30 fps, about 74 seconds, with the game's own music, sound effects and ambience (no voices).
It opens with a title card, shows scenes from the levels with a caption (from the forest through the Sweet Lands and the reef to the lava giant), a moment of the end scene, walks along the world map of the Volcano Isles, and
ends on a card with where to play. The scenes and captions are the `SCENES` list in `tools/promo-video.js`; to tune
one, `SCENE=factory npm run video` makes a contact sheet of that scene only (`sheet-factory.jpg`, not to be committed).
It needs ffmpeg, and Playwright as for `npm run icons` (`PW_CHROMIUM=/path/to/chromium` uses a Chromium that is
already installed). Run it again after a visible change to the levels.

Store listing fields are entered in each vendor's dashboard; building the app package does not submit or update the
store page. Before a public release, verify current console dimensions, privacy disclosures, contact details, and
target-audience requirements.
