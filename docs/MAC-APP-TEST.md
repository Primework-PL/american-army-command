# macOS desktop app: end-to-end test (4 Nov 2026, MAC)

Tested build: the released **AAO285-0.1.1-mac-arm64.zip** from https://aao285.gg/downloads/ (as a player gets it),
on an Apple silicon Mac, macOS 26.7 (25G229), 2560x1600 Retina display. Fixes from this test are in git (desktop
0.1.2 source); they reach players only with a new macOS build (see "Needs a release" at the end).

Screenshots: `~/Documents/AAC-dev-scratch/mac-app-test-2026-11-04/` (on the MAC, not in git), with the CDP helper
scripts used to drive the app (`cdp.mjs` page, `main.mjs` main process, `shot.sh` capturePage).

## 1. Download, checksum, signature, Gatekeeper

| Step | Result |
|---|---|
| Download 118.7 MB | PASS, 5.8 s |
| SHA-256 = latest.json `macSha256` (2ea7d401...e086) | PASS |
| `ditto -x -k` | PASS, AAO285.app 261 MB, arm64 only, CFBundleShortVersionString 0.1.1, id gg.aao285.desktop |
| `codesign -v --deep --strict` | PASS (ad-hoc signature, valid; no Team ID) |
| `spctl -a -vv` | rejected (expected: not a Developer ID app, not notarized) |
| `syspolicy_check distribution` | "Adhoc Signed App" (warning), "Notary Ticket Missing" (fatal) |
| Quarantined copy (`com.apple.quarantine "0081;...;Safari;"` on the zip, then ditto: the app inherits it) | Gatekeeper blocks with a prompt (syspolicyd: `Prompt shown (6, 0)`), the app does not start |
| `xattr -dr com.apple.quarantine` on that copy | PASS, then it starts normally from Finder/`open` |

What a player sees on a fresh macOS 15+ after downloading with Safari/Chrome and double-clicking:
**"AAO285" Not Opened** - *Apple could not verify "AAO285" is free of malware that may harm your Mac or compromise
your privacy.* Buttons: Done / Move to Trash. **Not "damaged"** (the ad-hoc signature is valid, so the "is damaged and
can't be opened" message does not appear for this build) and not the old "unidentified developer" text (that is
macOS 14 and older).

First launch steps for players (now in desktop/README.md and the Downloads note in launcher.js):
1. Unzip, move AAO285.app to Applications.
2. Double-click once, click **Done**.
3. System Settings > Privacy & Security > scroll down: *"AAO285" was blocked to protect your Mac* > **Open Anyway**,
   confirm (password / Touch ID) > **Open**. Only once.
   macOS 14 and older: right-click > Open > Open. On macOS 15+ right-click Open no longer skips the check, so the old
   Downloads text ("right-click the app, Open") was wrong for current Macs - fixed.
4. Alternative: `xattr -dr com.apple.quarantine /Applications/AAO285.app` in Terminal.

## 2. App against play.aao285.gg (separate profile `--user-data=<scratch>`, `--remote-debugging-port`, `--inspect`)

| Check | Result |
|---|---|
| Splash (logo, "Connecting to play.aao285.gg...", version) | PASS (00-splash.png) |
| Start to launcher visible | PASS, about 1.0 s after the splash (production, page `complete`) |
| Window 1280x800 content (1280x832 with title bar), position remembered in settings.json | PASS |
| Retina | PASS, devicePixelRatio 2, captures 2560x1600, sharp text (02-prod-home.png) |
| crossOriginIsolated / SharedArrayBuffer | PASS / PASS |
| WebGPU adapter | PASS, vendor apple, architecture metal-3, 24 features |
| User agent | Chrome 156 without the Electron token |
| Sign-in gate (signed out: only the sign-in dialog) | PASS (did not sign in on production) |
| Server list (`/api/servers` from the page) | PASS, Official Server #1 Urban Assault, #2 SF Snake Plain |
| Language switch (system pl -> English) | PASS (03-prod-english.png) |
| F11 / View > Toggle Full Screen | PASS: native full screen 1728x1084, page gets `onFullscreen(true/false)`, back to 1280x800 |
| Menus | PASS with gaps, fixed: no Window menu (Cmd+M, Cmd+W did nothing), page title as window title |
| About | shows "AAO285 Desktop 0.1.1", build 20f89bd, server, game files folder (+ logs path, fixed) |
| Update check (latest.json 0.1.1) | PASS: `update check ... 0.1.1 same`, no dialog |
| External link (window.open https://aao285.gg/servers) | PASS: opened in the system browser, no app window |
| Offline (`--url` to a dead port) | PASS: "Can't reach the server" page with Try again (05-offline.png) |
| Logs | `<profile>/logs/main.log` (normal profile: ~/Library/Application Support/AAO285/logs/main.log) |

## 3. Sign-in gate + Game Files + play, against a local launcher

Local server: `serve-isolated.py --port 8791` with a throwaway `AAC_DATA_DIR` and the MAC game root; app with
`--url=http://127.0.0.1:8791/launcher.html`.

| Step | Result |
|---|---|
| Register throwaway account "MacTest63862" in the app | PASS, gate log `signed in as MacTest63862` |
| Game Files opens by itself in "Required to play" mode | PASS, within 0.6 s (07-game-files-required.png) |
| Install all game files from the local server | PASS, 4.48 GB / 862 files in about 4.3 s (~980 MB/s, localhost); 193 listed files the server does not serve skipped as designed |
| Pause during install | PASS, paused at 32 % (1.45 GB, 97 files) (09-paused.png) |
| Quit while paused, restart, continue | PASS: Game Files reopens itself, startup check of 97 files 104 ms, Install continues with the 3.04 GB left. Button said "Install" instead of "Resume" (fixed) |
| Restart with everything installed | PASS: no Game Files prompt, startup HEAD check of 862 files in 804 ms, 0 changed |
| Check files | PASS: 862 files checked, 0 changed; a truncated file is found and downloads again. A same-size byte change is **not** found (no SHA-256, known open item from the audit) |
| "All game files" row after a full install | showed "4.48 GB of 4.49 GB" instead of Installed (files the server does not have counted in the total) - fixed |
| Free roam Urban_Assault from disk | PASS: click to "game running" 39 s (engine start ~27 s, map ~12 s), **WebGPU, 50-59 fps** (steady 55) in a 1280x800 window; **0 raw-files requests to the server** while loading (all from disk) (12-urban-assault-free-roam.png) |
| Join local dedicated server (aa-server.mjs, Urban_Assault, relay ws://127.0.0.1:8791/net) | PASS: Join to playing 44 s, player auto-joined team 0, pawn with weapon, "Mission Preparation Period"; **40-45 fps** (14-dedicated-joined.png). The progress text stayed "Dołączanie do gry" behind the game (cosmetic, page side) |

## 4. Fixes (desktop source, in git)

- `src/main.js`:
  - `--user-data` is applied before the single-instance lock. Before, the lock always used the default profile, so a
    test or second profile could not run while the normal app was open (it only brought the other window forward).
  - Window title stays "AAO285" (title bar, Mission Control, Window menu) instead of the page's long SEO title.
  - macOS Window menu: Minimize (Cmd+M), Zoom, Close Window (Cmd+W), Bring All to Front; Help menu marked as the
    Help role (macOS search field).
  - macOS View menu: the standard Toggle Full Screen (Ctrl+Cmd+F, same native full screen as the green button);
    F11 still works (hidden item).
  - About also shows the logs folder.
- `ui/install.js`: "All game files" shows Installed when everything the server serves is installed; "Resume" after
  a restart with a partial install; Check files says "changed or damaged".
- `work/input-probe/launcher/launcher.js` (`dlUnsignedNote`, en + pl): macOS 15+ first start via Privacy & Security >
  Open Anyway (needs a static deploy of launcher.js).
- `desktop/README.md`: exact macOS first-launch text and steps, logs path, `--user-data` note.

Verified in a dev run (unpackaged Electron 45.2.1, same sources): two profiles side by side, title "AAO285", menus
as listed, full pack "Installed", Resume label, damaged file detection.

Not changed (kept on purpose): closing the launcher window quits the app (like a game launcher; Cmd+W on the Game
Files window closes only that window). Cross-play rules untouched: the app still loads the live play build, only
`raw-files/` from disk with size + ETag checks.

## Open

- Game Files window is English only (launcher is Polish by system language).
- No SHA-256 check of installed files (same-size corruption not detected) - audit item.
- Real Developer ID signing + notarization would remove the Privacy & Security step (README "Signing").
- Not tested here: Intel zip (no Intel Mac), the Gatekeeper dialog itself on screen (no screen recording
  permission for the agent; confirmed through syspolicyd log), real key presses for Cmd+Q / Cmd+W / green button
  (menu roles and `setFullScreen` tested programmatically).

## Needs a release

desktop/package.json is already 0.1.2 (Windows 0.1.2 is live). For macOS: build 0.1.2 from main
(`cd desktop && npm ci && npm run dist:mac`, and dist:linux), upload, then latest.json `version` 0.1.2 with the new
mac / macIntel / linux links + SHA-256, and `desktopLauncherMac/MacIntel/Linux` in launcher.js. Deploy launcher.js
for the new macOS first-start note.
