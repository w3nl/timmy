# Timmy for Samsung TV (Tizen)

Samsung smart TVs run **Tizen**. The TV app is a Tizen web app: the same game files as the website, with a
`config.xml` around them, installed on the TV, so it plays offline and saves on the TV.

- **Controller first.** A PS4, PS5, Xbox or Stadia controller (Bluetooth or USB) plays exactly as on a computer: the
  same `pollPad()` in `js/main.js` reads it. The remote is enough to play, but a controller plays nicer, and the game
  says so on the title screen until one is used (`tvTip()`).
- **Remote:** ◀ ▶ walk, **OK** jumps, ▲ goes through a door or up a ladder (▲ ▼ climb), ▼ slides or crawls, **Back**
  goes one step back (pause, a menu; on the title screen the app closes), **▶/❚❚** pauses, the **red** button uses the
  tool, **green** opens the tool wheel, **CH ▲/▼** takes the next tool and **1–3** choose one. The controls screen
  shows them (`js/help.js`).
- **Which TVs:** `required_version="8.0"`, so Samsung TVs from **2024 and newer** (Tizen 8.0, Chromium 108 or newer).
  The game is written for modern browsers: Tizen 7.0 (2023) has Chromium 94, which lacks things the game uses (the
  films' speech bubbles draw with `roundRect`, Chromium 99). A 2025 QLED, such as the QE43Q7FAAUXXH, runs Tizen 9.
- **Fixed for ever:** the Tizen package `W3NLtimmy1` and application id `W3NLtimmy1.Timmy` (in
  `tools/build-tizen.js`), and your **author certificate**. An update with another package id or certificate is a
  different app.

## 1. Build the package

```bash
npm run build:tizen
```

This makes `dist/tizen/` (the game, `icon.png` and `config.xml`) and an unsigned `dist/timmy-tizen.zip`. The version
is `1.<GAME_VERSION>.0`, like the other apps. A TV and the Seller Office only take a **signed** `.wgt`, so sign it
(step 4).

`config.xml` (made by `tools/build-tizen.js`, do not edit it in `dist/`):

| Field | Value | Why |
|---|---|---|
| `<name>` | `Timmy` | Must be **exactly** the title in the Seller Office's default language, or the pre-test fails |
| `tizen:application` | `W3NLtimmy1.Timmy`, package `W3NLtimmy1` | 10 letters and digits; never change it |
| `version` | `1.<GAME_VERSION>.0` | Every upload needs a higher version |
| `required_version` | `8.0` | 2024 TVs and newer (Chromium 108) |
| `tizen:profile` | `tv-samsung` | A Samsung TV app |
| privileges | `tv.inputdevice`, `application.launch` | The remote's media and coloured keys; links open in the TV's browser. Both public, no partner level needed |
| `tizen:setting` | landscape, `hwkey-event="enable"` | The Back key reaches the game |

## 2. Accounts

1. A **Samsung account** (the one you use on the TV is fine).
2. Sign in to the **TV Seller Office**, <https://seller.samsungapps.com/tv>, and register as a seller: an individual
   needs no company number for the US, but the EU's Digital Services Act asks for seller details (name, address,
   e-mail, phone) that are shown on the TV.
3. **Partner Seller for the Netherlands and the EU.** A new account is a *Public Seller*, and a Public Seller can only
   release in the **United States**. To release in the Netherlands and the rest of Europe:
   1. Ask Samsung through **Support → 1:1 Q&A** for partnership (say it is a free game for TV, made by you, and that
      you want to release it in the Netherlands and the EU). They give you the e-mail address of a Samsung Content
      Manager.
   2. **Membership → Partnership** (only the group manager of the account sees it): fill in that e-mail address and
      create a seller group.
   3. When Samsung has accepted it, the Netherlands and the other countries appear in *Service Country*.

## 3. Tizen Studio and certificates (once)

1. Install **Tizen Studio** (with the CLI) from <https://developer.tizen.org/development/tizen-studio/download>.
2. In the **Package Manager**:
   - *Main SDK*: **Tizen SDK tools** (this has `sdb` and the `tizen` CLI);
   - *Extension SDK*: **Samsung Certificate Extension** and **TV Extensions** (the newest, for example *TV Extensions-9.0*).
3. Find the TV's **DUID**: on the TV, **Settings → Support → About This TV** (or *Device Care → Self Diagnosis*), or
   after step 5 with `sdb shell 0 getduid`.
4. **Tools → Certificate Manager → +** → **Samsung** → device type **TV**:
   - a certificate profile name, for example `timmy`;
   - **Author certificate:** *Create a new author certificate*, a name and a password, sign in with your Samsung
     account. **Back up `author.p12`** (in `~/SamsungCertificate/timmy/`) and its password somewhere safe: every
     update of Timmy must be signed with the same author certificate, for ever.
   - **Distributor certificate:** privilege level **Public**, and add the DUID of your TV (more TVs can be added
     later, up to 50). This certificate is only for installing on your own TVs; the Seller Office signs the store
     version with Samsung's own distributor certificate.

## 4. Sign: make `Timmy.wgt`

```bash
npm run build:tizen
tizen package -t wgt -s timmy -- dist/tizen
mv dist/tizen/Timmy.wgt dist/Timmy.wgt
```

`-s timmy` is the certificate profile from step 3. The Seller Office only takes a file name with letters, digits,
spaces and underscores, in lower-case `.wgt`, so `Timmy.wgt` is fine.

## 5. Play it on your own TV first

1. **Developer mode on the TV:** open **Apps**, press **1 2 3 4 5** on the remote (or with the on-screen number pad),
   set *Developer mode* **On**, fill in the IP address of your computer and restart the TV (hold the power button
   until the logo shows).
2. The TV and the computer on the same network. On the computer:

   ```bash
   sdb connect <ip-of-the-tv>
   sdb devices                        # shows the TV's name, for example QE43Q7FAAUXXH
   tizen install -n dist/Timmy.wgt -t <name-of-the-tv>
   ```

   Timmy appears among the apps. Starting it from the computer: `tizen run -p W3NLtimmy1.Timmy -t <name-of-the-tv>`.
3. **Test** (in English and Dutch, the language follows the TV's own language):
   - Pair a controller: **Settings → Connection → External Device Manager → Input Device Manager → Bluetooth Device
     List** (a PS4 controller: hold Share and PS until the light flashes; a Stadia controller with Bluetooth mode
     enabled: hold Stadia and Y). A USB cable works too.
   - With the controller: the title screen, the world map, a level, the tool wheel (LB), the pause menu (Start), a
     tool (Y), Back (B). It should feel the same as on a computer.
   - With only the remote: walk, jump (OK), a door (▲), pause (▶/❚❚), Back on every screen, and Back on the title
     screen closes the app.
   - Close the app and start it again: the progress is still there.
   - Debugging: Tizen Studio's *Run As → Tizen Web Application (Debug)* opens Chrome DevTools for the TV.

## 6. The Seller Office: create the app

**Applications → Create App**: application name `Timmy` (for the Seller Office only, it cannot be changed; if it is
taken, use `Timmy platform game`), app type **Tizen Web App**, default language **English**. Then fill in each
menu of the app:

### App Package

**Upload** → `dist/Timmy.wgt`. The pre-test runs at once; it must say **Pass** (it checks `config.xml`, the version,
the privileges and the title). If it fails it says what to fix.

### Title / Description on TV

Per language (**English** and **Dutch**; delete any other language that has no text, or the release is blocked):

| Field | What to fill in |
|---|---|
| Title | `Timmy` in both (identical to `<name>` in `config.xml`) |
| Description | The copy in [`store-listings.md`](store-listings.md#samsung-tv-tizen), up to 4000 characters |
| Tag | At least 3, separated by commas; see [`store-listings.md`](store-listings.md#samsung-tv-tizen) |

### Icon, screenshots and background

All files are in [`docs/store-assets/samsung/`](store-assets/samsung/) and are made by `npm run icons` and
`npm run store`:

| Seller Office field | File | Requirement |
|---|---|---|
| Icon 1920×1080: **logo** | [`icon-logo-1920x1080.png`](store-assets/samsung/icon-logo-1920x1080.png) | 32-bit PNG with transparency, ≤ 300 KB. The TV crops it to 16:9 and 1:1 and may round the corners, so Timmy stays in the middle |
| Icon 1920×1080: **background** | [`icon-background-1920x1080.jpg`](store-assets/samsung/icon-background-1920x1080.jpg) | JPG or 24-bit PNG, ≤ 300 KB |
| Icon **512×423** | [`icon-512x423.png`](store-assets/samsung/icon-512x423.png) | 24-bit PNG without transparency, ≤ 300 KB (the same picture as `tizen/icon.png` in the package) |
| **Screenshots** (at least 4) | [`screenshot-1-misty-forest.jpg`](store-assets/samsung/screenshot-1-misty-forest.jpg), [`screenshot-2-observatory.jpg`](store-assets/samsung/screenshot-2-observatory.jpg), [`screenshot-3-assembly-tower.jpg`](store-assets/samsung/screenshot-3-assembly-tower.jpg), [`screenshot-4-map.jpg`](store-assets/samsung/screenshot-4-map.jpg) | 1920×1080 JPG, ≤ 500 KB each. Upload them in this order; some TVs do not show the third |
| **Background image** (the app's page on the TV) | [`background-1920x1080.jpg`](store-assets/samsung/background-1920x1080.jpg) | 1920×1080 JPG, ≤ 2 MB. The TV lays a dark panel with the title and description over the left 40 %, so Timmy stands in the right 60 % |

### Service Info

| Field | What to fill in |
|---|---|
| Category | **Game** (sub-category *Action* or *Adventure* where it is asked) |
| Age rating | Answer the questions honestly: cartoon creatures and spikes, no blood, no fighting between people, no chat, no purchases. That is the lowest rating (3+ / PEGI 3) |
| App languages | English, Dutch |
| Privacy policy URL | `https://w3nl.github.io/timmy/privacy.html` |
| Seller information (DSA) | Your name, address, e-mail and phone number as a trader; an individual has no company number |
| Support e-mail / website | Your e-mail; `https://github.com/w3nl/timmy` |
| Accessibility (EAA) | For the EU: the *Declaration of Conformity* for the European Accessibility Act. Timmy has captions in the films, large text, a *Less shaking and flashing* setting and can be played with only a controller or only a remote |

### Service Country, Billing and App Feature Info

- **Service Country:** the United States at once; the Netherlands, Belgium and the rest of Europe once you are a
  Partner Seller (step 2).
- **Billing Info:** **Free**.
- **App Feature Info:** **External Devices** (it plays with a game controller). Not Caption, In-app AD, Player,
  Smart View, Overlay or TTS. Note: TVs under the US FCC rules ask for Caption and TTS; if the Seller Office will not
  let you choose those model groups, release to the others.

## 7. Release

1. **Applications → Timmy → Request New Release:** choose the uploaded version, the **model groups** (all from 2024
   on: *2024*, *2025* and newer), and a *What's new* (for the first release: `First release`).
2. Samsung tests the app on real TVs (usually one to three weeks). Problems appear under **Defect Resolve**: fix
   them, raise the version, build, sign and upload again, and reply to each defect.
3. When it passes, it appears in the **Apps** store on the TVs of the chosen countries. You can also choose *Beta
   test* first, for testers' Samsung accounts.

## 8. An update

1. Raise `GAME_VERSION` (and `CACHE` in `sw.js`) as for every release; the TV app becomes `1.<GAME_VERSION>.0`.
2. `npm run build:tizen` and sign with the **same** certificate profile (step 4).
3. Seller Office: **App Package → Upload**, then **Request New Release** with a *What's new*.

## Good to know

- **Performance:** the game draws into a small canvas and scales it up, so a 2024+ TV runs it at a steady 60 frames a
  second. Turn on *Show FPS* in the settings to see it. A TV's *Game Mode* (or *Auto Game Mode*) gives a controller
  the least delay.
- **Sound:** the music and the films' storyteller start after the first button press, as in a browser. Speech
  (`speechSynthesis`) is not on every Samsung TV; then the voices row is hidden.
- **Saving** is in the TV app's own storage, separate from the website. Progress moves with **Save games** (a code).
- **Links** (source code, licence, privacy) open in the TV's browser (`tizen.application.launchAppControl`).
- The game also runs in the TV's own **Internet** browser at `https://w3nl.github.io/timmy/?tv=1`, without
  installing (the controller works there too); handy for a quick test.
