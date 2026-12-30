# Timmy for Android

The Android app (phone, tablet and Chromebooks that run Android apps) is a small wrapper around the same game files as the website:

- `android/` is an Android app (Java) with one WebView. The workflow puts the game in it (`assets/game`), and it is loaded from `https://appassets.androidplatform.net/…`, so saving works and no internet is needed (only *Play together* goes online: the `INTERNET` permission is for that). Progress is saved in the app, separate from the website.
- **Controller:** the WebView does not pass on the Gamepad API on every device, so the app passes the controller on itself as `window.__nativePad` (standard layout, at most once per frame, with a press counter per button so a quick tap always counts). `pollPad()` in `js/main.js` reads it.
- **Back button:** calls `window.appBack()` (one step back: pause, close the wheel or a menu); on the title screen the app closes.
- **Links** (source code, licence) open in the browser. Another app in front: the game pauses and the sound stops.
- Package name `nl.w3nl.timmy`: fixed forever after the first upload to Google Play.

## Building

The workflow **Build the Android app** (`.github/workflows/android.yml`) builds the app on every pull request that changes the game or `android/`, and on `main`:

- The `.apk` is kept as the artifact `timmy-android` for 30 days.
- On `main` every build gets its own release, **android-v1.&lt;build&gt;** (the app's version; the build number is the version code), with `timmy.apk`. It is never marked as the latest release: that is the Linux snap.
- With a fixed key in the secrets (below) it also builds `timmy.aab` for Google Play. That bundle is **not public**: only in the artifact `timmy-google-play`, as a 7z file with your `ANDROID_KEYSTORE_PASSWORD` as password.

Build and download the signed Google Play bundle with:

```bash
npm run build:aab
```

This starts the **Build the Android app** workflow on `main`, waits for it to finish, downloads the encrypted `timmy-google-play` artifact and extracts `timmy.aab` to `dist/timmy-aab-<run>/`. Enter the Android signing-key password when 7-Zip asks for it. To build a branch instead, for example while testing a pull request:

```bash
npm run build:aab -- --ref my-branch
```

You need the GitHub CLI (`gh`, signed in with permission to run workflows), 7-Zip (`7z`) and the repository secrets `ANDROID_KEYSTORE_BASE64` and `ANDROID_KEYSTORE_PASSWORD`. The Android SDK and Gradle are provided by GitHub Actions; no local Android toolchain is needed. A signed `.aab` is required for Google Play releases; the `.apk` is enough for installing directly on a device.

For a local debug build, you need the Android SDK, Java 17 or newer and Gradle:

```bash
node tools/build-site.js && rm -rf android/app/src/main/assets && mkdir -p android/app/src/main/assets && cp -r _site android/app/src/main/assets/game
```

```bash
gradle -p android assembleDebug
```

## Installing the .apk

1. Download `timmy.apk` from the newest **Android app** release on GitHub, on the phone or tablet.
2. Open it. Android asks to allow installing from this source (your browser or file manager): allow it, then **Install**.

Without a fixed key GitHub signs every build with a different key: remove the old app first (your progress goes too). With the key below, an update installs over the old app.

## A fixed (upload) key

The key signs the app. With it, updates install over the old app, and Google Play accepts the bundle. Make it once on your own computer (with Java's `keytool`), outside any repository:

```bash
keytool -genkeypair -v -keystore timmy.jks -alias timmy -keyalg RSA -keysize 2048 -validity 10000
```

Choose a strong password (press Enter or type the same one when it asks for a key password). Keep `timmy.jks` and the password safe, for example in a password manager; **never** put them in the repository. Without this key you cannot update the app in Google Play.

Put it in GitHub as two secrets (Settings → Secrets and variables → Actions):

```bash
base64 -w0 timmy.jks | gh secret set ANDROID_KEYSTORE_BASE64 --repo w3nl/timmy
```

```bash
gh secret set ANDROID_KEYSTORE_PASSWORD --repo w3nl/timmy
```

On a Mac use `base64 -i timmy.jks | gh secret set …`. To use an existing key with another alias, set the repository variable `ANDROID_KEY_ALIAS`.

## Google Play

1. Follow the copy, category, artwork and policy checklist in [`store-listings.md`](store-listings.md): name "Timmy", default language English (United Kingdom) with Dutch as a translation, **Game → Adventure**, **free**.
2. Fill in the required questions truthfully. Progress is stored locally; the game has no account, ads, analytics or in-app purchases. Set the privacy-policy URL to `https://w3nl.github.io/timmy/privacy.html`, then review the current target-audience and data-safety requirements in Play Console before a public release.
3. **Production → Create new release:** upload `timmy.aab` from the artifact `timmy-google-play` (unpack the 7z with your password). Play App Signing is on by default: Google keeps the real signing key, you upload with your upload key. Timmy is live for everyone at `https://play.google.com/store/apps/details?id=nl.w3nl.timmy`; to try a build first, upload it under *Testing → Internal testing* and promote that release to Production.
4. A new version: upload the new `.aab` in a new Production release. The version code goes up by itself (the GitHub build number).

Good to know: Google Play raises the required Android version every year. The app targets API 36; if Play Console asks for more, raise `compileSdk` and `targetSdk` in `android/app/build.gradle.kts`. A public release on a new personal account first needed a closed test with at least 12 testers for 14 days; Timmy has passed it and is in production.

## Google TV

The same app runs on Google TV and Android TV (for example the Google TV Streamer), from the same `.aab`:

- `AndroidManifest.xml` declares `android.software.leanback` and touch as **not required** (so Play offers the app to
  TVs as well as phones), a `LEANBACK_LAUNCHER` entry and the home-screen banner `res/drawable-xhdpi/tv_banner.png`
  (320×180, made by `npm run icons`).
- On a TV (`UiModeManager` says *television*) `MainActivity` loads the game with `?tv=1`: `TV` in `js/settings.js`.
  The game then puts the controller and the remote first on the controls screen, puts a **Tools** button in the pause
  menu, and says on the title screen that a controller plays best (until one is used).
- **Controller first:** a PS4, PS5, Xbox or Stadia controller (Bluetooth, or USB on the Streamer) plays exactly as on
  a phone or computer, through `window.__nativePad`. The remote also plays: ◀ ▶ walk, **OK** jumps, ▲ goes through a
  door or up a ladder, ▼ slides, **Back** goes one step back. A remote key that a controller also sends (some TVs send
  Back for B) is ignored while a controller button is down.
- **Play Console:** opt in under **Advanced settings → Form factors → Android TV** and add the TV banner and TV
  screenshots ([`store-listings.md`](store-listings.md#google-tv-android-tv)). Google reviews TV apps separately
  against its TV app quality guidelines: everything reachable with the D-pad, no touch needed, the banner present,
  Back works on every screen. Timmy meets them; a rejection shows in the Play Console inbox with the reason.
- **Test** before release: install the `.apk` on the Streamer (enable *Developer options* by tapping *Android TV OS
  build* seven times under **Settings → System → About**, then **USB debugging** or **Network debugging**, and
  `adb connect <ip>` / `adb install timmy.apk`), and play it once with a controller and once with only the remote.
