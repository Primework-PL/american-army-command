# AAO285 Classic: launcher for Windows XP SP3 .. Windows 11

Plan and reasons: docs/XP-LAUNCHER-PLAN.md (option A). One native 32-bit exe, no runtime to install.

- **TLS:** our own TLS 1.2 (mbedTLS 3.6.7, static) trusting only ISRG Root X1/X2 (src/roots.h): XP's Schannel stops
  at TLS 1.0, which play.aao285.gg refuses. Random numbers from RtlGenRandom (BCryptGenRandom needs Vista).
- **Look:** the play.aao285.gg launcher: winter fortress photo, glass panels, gold actions, Barlow Condensed
  (embedded, OFL, res/OFL.txt), drawn with GDI + GDI+ (gdiplus.dll ships with XP).
- **Flow:** sign in (account name + password, or a one-time sign-in code from play.aao285.gg Edit profile /
  Downloads for Google/Discord accounts: POST /api/login-code/redeem) ->
  game files (files.json, 4 parallel downloads, resume with Range + If-Range, Check files = HEAD size/ETag) ->
  servers with nativeAddress -> Join: ArmyOps.exe started as a debuggee, LAN flags written into Core.dll at load
  (same as desktop/native/aao285-run.cs), then detached. ArmyOps.log closes the game when it is back at its menu.
- **Settings:** the web launcher's tabs and account keys (Video, Audio, Controls, Game & network, .ini files with
  paste / from game / from file / clear, Game files). Saved to the account; applied to ArmyOps.ini / User.ini at
  start like launcher.js `nativeSettings`; ini files checked by /api/settings/check before and after the game;
  `[Core.System] Paths` always from Default.ini.
- **Pages (0.3.0, left navigation like the site, no Discord):** Servers (map thumbnails + country flags from
  play.aao285.gg, cached in %APPDATA%\AAO285-XP\cache, img.c), Personnel jacket (/api/stats/player), Tracker
  (/api/stats/tracker, pages), Help (text inside the launcher: XP's browser cannot open the site), Report a bug
  (POST /api/bugs with launcher + Windows version, My reports from /api/bugs/mine). EN/PL switch in the top bar
  (settings.txt `lang=`). The window has one fixed size (1180x760 client, shrunk to the work area on small screens).
  Flags: launcher/assets/flags/png/<cc>.png (64x48, rendered from the SVGs; GDI+ has no SVG).
- **Install errors:** the game folder is created and probed first (util.c dir_writable); a failure names the folder and
  the Windows reason; when C:\AAO285 is not writable the launcher moves to My Documents\AAO285 by itself.
- **Update:** https://aao285.gg/downloads/latest.json key `xp` = {version, url, sha256}.
- Data: %APPDATA%\AAO285-XP (settings.txt, session.bin protected with DPAPI, launcher.log). Game: C:\AAO285 default.

Build (PC): `sh build.sh` with winlibs i686 mingw-w64 (gcc 16.2, msvcrt) in /c/Users/Konrad/tools/mingw32 and
mbedtls-3.6.7 in /c/Users/Konrad/tools (override with TOOLS= / MBED=). `xpcheck.sh` fails the build when the exe
imports a Vista+ function. Output build/AAO285-Classic.exe (not in git).
