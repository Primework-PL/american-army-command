# AAO285 for Android

A Trusted Web Activity (androidx.browser through Google's `androidbrowserhelper` 2.7.4): the app opens
https://play.aao285.gg/?app=android&av=<version> in the phone's Chrome, full screen and without the URL bar. The game
runs in Chrome itself (WebGPU / WebGL2, COOP/COEP, OPFS), **not** in a WebView. No Chrome (or no browser that supports
TWAs): the page opens in a Custom Tab instead.

Distribution: our own download only (owner, 4 Nov 2026), no Google Play: `https://aao285.gg/downloads/AAO285-<version>.apk`.

| | |
|---|---|
| Package | `gg.aao285.play`, label AAO285, minSdk 24 (Android 7), target/compile SDK 36 |
| Orientation | `sensorLandscape` (TWAs take the orientation from the app, not from the web manifest) |
| Display | `sticky-immersive` (no status / navigation bar), dark splash with the emblem |
| Icon | adaptive (emblem on #0B0C0E) + legacy PNGs, from `work/input-probe/launcher/assets/img/icon-512.png` |
| Deep links | `https://play.aao285.gg/...` (autoVerify through assetlinks.json) |

## Digital Asset Links

`work/input-probe/well-known/assetlinks.json` holds the release key's SHA-256. serve-isolated.py and nginx
(`deploy/nginx/aac-play.conf`, `location = /.well-known/assetlinks.json`) serve it at
https://play.aao285.gg/.well-known/assetlinks.json (200, application/json, no redirect). Without it the app still
works, but Chrome shows a URL bar on top.

## Updates (no store)

The launcher page checks https://aao285.gg/downloads/latest.json on start and every 30 minutes while it runs inside the
app (launcher/mobile-app.mjs). Keys:

```json
"android": "https://aao285.gg/downloads/AAO285-1.0.1.apk", "androidVersion": "1.0.1", "androidSha256": "<sha256 of the apk>"
```

If `androidVersion` is newer than the app's `versionName`, it shows "Update available"; the button downloads the APK and
Android installs it over the old version. That only works with **the same signing key**: never regenerate the keystore.
aao285.gg must send `Access-Control-Allow-Origin: https://play.aao285.gg` for latest.json (deploy/nginx/sites-available-aac.conf).

Release steps: bump `appVersionName` and `appVersionCode` in app/build.gradle, build, upload the APK, then update
latest.json and `PROJECT_LINKS.androidApk` / `androidApkMeta` in launcher.js (`androidApkReady:true` after the first upload).

## Signing

The release keystore is **outside the repo**: `~/Documents/AAC-dev-scratch/android-keystore/` on the MAC
(`aao285-release.jks`, PKCS12, alias `aao285`, RSA 4096, valid 10000 days; passwords in `keystore.properties` next to it,
both chmod 600). Back it up somewhere safe: losing it means users must uninstall and reinstall to get updates.
Another location: `AAO285_KEYSTORE_PROPS=/path/keystore.properties` (keys storeFile, storePassword, keyAlias, keyPassword).
Without the file, `assembleRelease` builds an unsigned APK.

Certificate SHA-256: `1C:6A:1A:73:D5:F1:94:54:60:FC:C7:96:FD:1A:11:F8:4E:4B:B8:DE:65:46:B5:C6:B1:18:0A:53:61:11:CE:3C`

## Build

Needs JDK 17 and the Android SDK (platforms;android-36, build-tools 35/36). Gradle comes through the wrapper (8.14.3,
checksum pinned). On the MAC the tools were installed into a scratch folder (Temurin 17.0.21+9, command-line tools
15859902, both SHA-256 checked); any JDK 17 and SDK work:

```sh
cd desktop/android
echo "sdk.dir=/path/to/android-sdk" > local.properties      # not committed
JAVA_HOME=/path/to/jdk-17 ./gradlew assembleRelease
mkdir -p dist && cp app/build/outputs/apk/release/app-release.apk dist/AAO285-<version>.apk
apksigner verify -v --print-certs dist/AAO285-<version>.apk
aapt dump badging dist/AAO285-<version>.apk
```

`dist/`, `build/`, `local.properties` and any keystore are gitignored.

## iPhone

No App Store: the iPhone "app" is the home-screen web app (Safari, Share, Add to Home Screen), with
`launcher/manifest.webmanifest`, the apple-touch-icon and `apple-mobile-web-app-*` meta tags; iOS Safari shows a
one-time hint (launcher/mobile-app.mjs).
