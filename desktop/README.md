# AAO285 Desktop

The desktop launcher for AAO285 (America's Army 2.8.5). It opens **https://play.aao285.gg** in its own window,
exactly the same launcher as in the browser (sign-in, server list, training, tracker, chat), and adds:

- its own window: 1280x800 by default (minimum 1024x640), remembers its size and position, **F11** (or
  Ctrl+Cmd+F on macOS, View > Toggle Full Screen) switches fullscreen (on macOS also the green
  button), window title "AAO285", dark title bar, AAO285 icon, a splash screen with the logo while the launcher
  loads, and an "offline" page with Try again. macOS: AAO285 and Window menus (Cmd+M minimize, Cmd+W close, Cmd+Q quit;
  closing the launcher window quits the app)
- **game files on disk**: Game > Game Files... installs the game's raw files (all of them, about 4.5 GB, or the
  set one map needs) into a folder you choose. Downloads run 8 at a time with byte ranges, can be paused and
  resumed (also after closing the app), check free disk space first, and compare size and ETag with the server.
  The game then reads those files from disk instead of the network. Files that are not installed still come from
  the server, so the game works before anything is installed
- cross-origin isolation (COOP/COEP) added when a server does not send it, WebGPU (on by default in Chromium on
  macOS and Windows), persistent storage granted for the launcher's origin
- links to other sites (Discord, aao285.gg, ...) open in the system browser; Google and Discord sign-in run
  inside the window and come back to the launcher
- menu: Reload, Force Reload, Launcher Home, Clear Cache (web cache, or everything including sign-in), Toggle Full
  Screen, Developer Tools, Open Logs Folder, Open Game Files Folder, About (version, build, Electron/Chromium),
  Check for Updates

## Sign in, install, play (the play gate)

Like the old 25Assist client (a sign-in window first, then the client verifies the game files): the app shows only the
launcher's sign-in window until the player is signed in (Esc, Back and a click outside keep it open; a Google/Discord
sign-up keeps its name step). Once signed in, Game Files opens by itself if anything is missing, in "Required to play"
mode: only "All game files" can be chosen. The launcher stays usable (tracker, chat, profile...), but every game start
(server, training, free roam) goes through `launchGame`, which asks `aao285Desktop.gameFilesReady()` first and opens
Game Files instead while files are missing. When everything is installed the Game Files window says "Ready to play".

- "Every file" means every file in `files.json` the server actually serves: files it answers 404 for are skipped
  (logged as "not on the server (skipped)") and tried again by every install and by Check files.
- The page side is in `work/input-probe/launcher/launcher.js` (`DESKTOP`, only when `window.aao285Desktop.gate`
  exists; the browser launcher is unchanged). It needs that launcher.js deployed on play.aao285.gg. An app against an
  older page (no gate calls within 15 s) falls back to offering Game Files once at the first start.
- To try a page change before deploying it: `npm run dev -- --dev-override=/launcher/launcher.js=../work/input-probe/launcher/launcher.js`
  (unpackaged runs only; several as `path=file;path=file`).

## The original game on Apple silicon Macs (beta)

Owner's decision (4 Nov 2026): players never install Wine. On an Apple silicon Mac the app downloads its own tested
runtime (Wine 11.21 + an x86_64 KosmicKrisp Vulkan driver + DXVK 2.6.2 d3d9, ~140 MB, see `mac-runtime/README.md`)
together with the game files and then starts the original ArmyOps.exe the same way as on Windows (ini files,
User.ini name, aao285-run.exe LAN mode, launch card, ArmyOps.log watcher, PAC). Intel Macs keep the built-in engine.

- Game Files shows a **Mac runtime** card: it installs with Install/Resume (SHA-256 checked, resumable with HTTP
  ranges, also after a restart), Repair checks every file against the package's MANIFEST.sha256 and downloads again
  when something is wrong. Location `~/Library/Application Support/AAO285/runtime/<version>/`, prefix
  `.../AAO285/wine-prefix/` (made on the first Play, ~50 s, Windows XP mode), DXVK cache `.../AAO285/dxvk-cache/`.
  A newer runtime in latest.json downloads in the background at start.
- latest.json keys: `macRuntime` (URL), `macRuntimeVersion`, `macRuntimeSha256`, `macRuntimeSize` (optional).
- **Engine**: Settings > Video > "Game engine (Mac)" = Original game (beta) / Built-in engine (8 languages, page side
  `desktopMacEngine()` in launcher.js). Default: original once the runtime is installed. The page reloads itself
  when the engine changes and no game runs (`aao285Desktop.native` is read at page load).
- Rosetta 2 is checked (`arch -x86_64 /usr/bin/true`) before the first start; when it is missing the app asks and
  runs `softwareupdate --install-rosetta --agree-to-license` only after the click (or explains the Terminal command).
- Quit: `wine taskkill /IM ArmyOps.exe` (clean leave), `/F` after 8 s, `wineserver -k` for our prefix after 14 s.
  A crash (engine crash report or a non-zero exit the launcher did not ask for) shows a message and offers the
  built-in engine.
- The only file added to the game folder is `System/d3d9.dll` (DXVK); PAC accepts exactly that build on macOS.
- Bridge: `aao285Desktop.engine` {available, installed, engine, native}, `engineState()`, `setEngine('original'|'builtin')`,
  `onEngine(cb)`; native states also include `mac-prefix` (first start).
- Dev: `--mac-runtime-feed=http://127.0.0.1:<port>/latest.json` (http only for loopback; otherwise `--update-feed`
  or the production feed), `AAO285_WINEDEBUG=-all,trace+fps` puts Wine's FPS lines into main.log.
- About > Licences… lists Wine (LGPL-2.1+, source links), wine-mono, Mesa/KosmicKrisp (MIT), DXVK (zlib), MoltenVK
  (Apache-2.0) with the licence texts (`mac-runtime/licenses/`, packaged in the app).

## Cross-play with the browser version

The app has **no game build of its own**. Every run loads the live launcher page, the WebAssembly engine,
its workers, `files.json`, the server list and the `/net` relay WebSocket from play.aao285.gg, just like Chrome does.
That's why a desktop player and a browser player are always on the same game version, see the same servers and
join through the same relay (which is also how native PC clients on UDP 1716/1717/8777 reach those servers).
Only the game's data files (`raw-files/...`) can come from disk, and only when they match the server:

- a file is served from disk only while its size equals the size in the server's current `files.json`, and
- at every start the app sends a HEAD request for every installed file to the server (about 0.2 s for 1000 files)
  and compares size and ETag. Until a file passes this check it is loaded from the server. A changed file is
  deleted and downloads again on the next install.

When the game data changes on the server, the desktop app picks up the change at its next start, with no new app
release needed. A new app release is only needed when this shell itself changes.

## Build

Requirements: Node 20+ and npm. Build on macOS: the macOS zips need macOS, and the Windows zip also builds there
without wine (the exe is not signed and its icon/version resource is not edited, see `signAndEditExecutable`).

```sh
cd desktop
npm ci                 # electron 45.2.1 and electron-builder 26.18.0, pinned (node_modules is git-ignored)
npm run dev            # run against https://play.aao285.gg
npm run dev:local      # run against http://127.0.0.1:8767/launcher.html (serve-isolated.py)
npm run dist:mac       # dist/AAO285-<version>-mac-arm64.zip and dist/AAO285-<version>-mac-x64.zip
npm run dist:win       # dist/AAO285-<version>-win-x64.zip (portable: unzip, run AAO285.exe)
npm run dist:linux     # dist/AAO285-<version>-linux-x86_64.AppImage (+ .zip); runs scripts/appimage-runtime.js, see Linux below
npm run icons          # rebuild build/icon.icns, icon.ico, icon.png from the AAO285 emblem (macOS: sips, iconutil)
```

`dist:*` first run `scripts/sync-preload.js`, which copies the per-map file lists
(`work/input-probe/preload/*.json`) into `desktop/preload/` and writes `build-info.json` (git commit and date,
shown in About). Both are generated and git-ignored. `dist/` is git-ignored too.

To build an NSIS installer as well: `npx electron-builder --win nsis --x64` (needs wine on macOS, or build on
Windows). On Windows the exe can also get the AAO285 icon and version info:
`npx electron-builder --win nsis zip --x64 -c.win.signAndEditExecutable=true` (tested on the PC, 4 Nov 2026).
If `npm run dev` says Electron is not installed, run `node node_modules/electron/install.js` once.

## Linux

The Linux build is an AppImage (x86-64). electron-builder's own AppImage runtime needs `libfuse.so.2`, which
Ubuntu 22.04+, Fedora, SteamOS and most 2024+ distributions no longer install, so the launcher did not even start
there ("dlopen(): error loading libfuse.so.2"). `scripts/appimage-runtime.js` (run by `dist:linux`) swaps that
runtime for the static type2 runtime (`build/appimage-runtime-x86_64`, from
https://github.com/AppImage/type2-runtime; SHA-256 pinned in the script): it needs only the kernel's FUSE and
`fusermount3`, and extracts itself to a temp folder when even that is missing. The script also zips the AppImage
with its executable bit kept and prints both SHA-256 for latest.json.

Player side: download, make it executable (`chmod +x AAO285-*.AppImage`, or Properties > "Executable as program"),
run. Chromium runs without its SUID sandbox there (electron-builder's AppRun passes `--no-sandbox`), like every
Electron AppImage. The launcher updates itself in place: the new AppImage is downloaded next to the running one,
checked against `linuxSha256`, renamed over it when the app quits (or on Restart now) and started again; this
needs the AppImage and its folder to be writable by the user. Wayland sessions get a native Wayland window
(`--ozone-platform-hint=auto`; `--x11` for XWayland). Tested on Ubuntu 24.04 (Lima VM on the MAC, x86-64 AppImage
under Rosetta, Xvfb): sign-in, Game Files install, the built-in engine in a game; see DEVICE-LOG 2026-11-07 [MAC].

## Options

| Option | Meaning |
|---|---|
| `--url=<url>` | open another launcher, e.g. `--url=http://127.0.0.1:8767/launcher.html` (also `AAO285_URL=...`, or `"url"` in settings.json) |
| `--user-data=<dir>` | separate profile (settings, cookies, cache, game files by default); runs next to the normal app (own single-instance lock) |
| `--no-install-prompt` | don't open Game Files by itself on the first start |
| `--no-update-check` | skip the silent update check at start |
| `--update-feed=<url>` | another update manifest |
| `--unsafe-webgpu` | add Chromium's `--enable-unsafe-webgpu` (Linux, or GPUs Chromium blocks) |
| `--x11` | Linux: force an X11 (XWayland) window instead of native Wayland |
| `--test-script=<file.js>` | dev only (ignored in packaged builds): run a script in the main process after start |
| `--mac-runtime-feed=<url>` | another latest.json for the Mac runtime (http allowed only on 127.0.0.1/localhost) |
| `--no-native` | never start the original game (built-in engine only) |
| `--dev-override=<path>=<file>` | dev only: answer `<path>` of the launcher's origin from a local file (e.g. a launcher.js not deployed yet) |

Packaged app: macOS `open AAO285.app --args --url=...`; Windows `AAO285.exe --url=...`.

Profile folder (settings.json, logs/, game-files/): macOS `~/Library/Application Support/AAO285` (logs in
`~/Library/Application Support/AAO285/logs/main.log`, path also in About), Windows
`%APPDATA%\AAO285`. Logs: Help > Open Logs Folder (`main.log`: start, loads, page errors and warnings, downloads).

## Updates

Help (or the AAO285 menu on macOS) > Check for Updates reads `https://aao285.gg/downloads/latest.json`, and the
app also checks it silently 8 s after start. Example:

```json
{"version": "0.2.0", "notes": "Faster downloads.", "url": "https://aao285.gg/downloads/",
 "mac": "https://aao285.gg/downloads/AAO285-0.2.0-mac-arm64.zip", "win": "https://aao285.gg/downloads/AAO285-0.2.0-win-x64.zip"}
```

When the version is newer the app updates itself: Windows downloads the NSIS installer and runs it silently, macOS
downloads the zip and swaps the .app bundle, Linux downloads the AppImage (`linux` + `linuxSha256`; a zip with the
AppImage inside also works) and renames it over the running one (see `src/updates.js`). Without a hash or a
writable install location the download link opens in the browser instead. Put the files and latest.json in
`/downloads/` on aao285.gg when you release.

## Signing, and what players see on first launch

The builds are **not signed**.

**macOS** (tested on macOS 26 with the downloaded 0.1.1 zip, see docs/MAC-APP-TEST.md): the app is ad-hoc signed
(`scripts/after-pack.js`), so its signature is valid and macOS does **not** say "damaged". A zip downloaded with a
browser is quarantined, and the first double-click shows *"AAO285" Not Opened: Apple could not verify "AAO285" is free
of malware that may harm your Mac or compromise your privacy.* (buttons Done / Move to Trash). To open it:
1. Unzip (double-click the zip) and move AAO285.app to Applications.
2. Double-click it once and click **Done**.
3. System Settings > **Privacy & Security** > scroll down to *"AAO285" was blocked to protect your Mac* > **Open
   Anyway**, confirm with your password or Touch ID, then **Open**. macOS remembers this; later starts are normal.
   (macOS 14 and older: right-click / Control-click AAO285.app > **Open** > **Open** does the same. Since macOS 15
   that shortcut no longer skips the check.)
4. Alternative in Terminal: `xattr -dr com.apple.quarantine /Applications/AAO285.app` removes the quarantine, then
   the app opens with a double-click. Only needed if a copy was damaged in transit (the SHA-256 in latest.json then
   does not match, download again instead).

Download `-mac-arm64.zip` for Apple silicon (M1 and newer) and `-mac-x64.zip` for Intel Macs.
To remove these steps you need an Apple Developer ID ($99/year): set `mac.identity` and `hardenedRuntime: true` in
package.json, add an entitlements file (allow JIT and unsigned executable memory for WebAssembly), and notarize
(`notarize` in electron-builder with an App Store Connect API key). Then players can open it with a normal double-click.

**Windows**: unzip the whole folder (don't run it from inside the zip) and start `AAO285.exe`. SmartScreen shows
*"Windows protected your PC"*. Click **More info** > **Run anyway**. Some antivirus tools also warn about new
unsigned programs. To remove the warning you need a code-signing certificate (OV still shows the warning until the
app builds a reputation, EV or Azure Trusted Signing removes it sooner). Sign on Windows, or with
`win.signtoolOptions` / Azure Trusted Signing in electron-builder.

## Layout

```
desktop/
  package.json          scripts, pinned devDependencies, electron-builder config ("build")
  src/main.js           windows, menu, session (user agent, permissions), IPC, update check
  src/protocol.js       request handler: raw-files/ from disk, isolation headers, navigations with redirects
  src/game-files.js     install folder, index, chunked/resumable download, startup check, verify, remove
  src/config.js         settings.json, command-line options
  src/log.js            logs/main.log
  src/preload-app.js    window.aao285Desktop for the launcher page (+ <html data-desktop="1">)
  src/preload-ui.js     bridge for the app's own pages
  ui/                   splash, Game Files screen, offline page (colors from launcher/tokens.css)
  assets/               logo, emblem, Barlow Condensed (copies from work/input-probe/launcher/assets)
  build/                icon.icns, icon.ico, icon.png
  scripts/              make-icons.js, sync-preload.js
```

### Page bridge

The launcher page can detect the app without any change to it:

```js
if (window.aao285Desktop) {          // {isDesktop, platform}
  aao285Desktop.info();               // Promise<{version, build, platform, arch, url, fullscreen, gameFiles}>
  aao285Desktop.toggleFullscreen();   // native window fullscreen
  aao285Desktop.setFullscreen(true);
  aao285Desktop.openGameFiles();      // the Game Files window
  aao285Desktop.onFullscreen(on => {});
}
```

## Known limits

- The browser game cache (OPFS) still fills as the game plays, even when files come from disk, because the web
  launcher's page store keeps copies. Clear Cache > Clear everything empties it. A later small hook in the web
  launcher could skip OPFS when `window.aao285Desktop` is present.
- Only `raw-files/` are installed. The engine (`startup.wasm`, workers, scripts) always comes from the server,
  on purpose (see Cross-play), and uses the normal HTTP cache.
- Playing needs an internet connection: the launcher, sign-in and servers are online.
- Google may refuse sign-in in an app window ("This browser or app may not be secure"). The app sends Chrome's
  user agent without the Electron token, which is what Google checks. If Google still refuses, the fallback is to
  sign in in the system browser with a return link (not built yet). Discord works in the window.
- The Windows exe keeps Electron's default icon and version info inside the file (`signAndEditExecutable: false`
  because rcedit needs wine on macOS). The zip, folder and window icon are AAO285's. Build on Windows to embed it.
