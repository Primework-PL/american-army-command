# itch.io page: aao285.itch.io/aao285-launcher

Owner, 9 Nov 2026: one stable download link that works anywhere in the world; the launcher keeps updating itself.

## Rules
- Only the launcher goes to itch.io. **Never game files**: the launcher downloads them from our servers (about 1.2 GB on
  the first start). A DMCA notice to itch.io would take the page down; keeping game files off it keeps that risk low.
- The page always says "unofficial, not affiliated with the U.S. Army" (same wording as site FAQ q5 and TERMS.md 2.2).
- itch.io does not remove the SmartScreen / Gatekeeper warning; only code signing does (OWNER-TASKS 28 / 38).
- An old copy from itch.io still updates itself (latest.json), so a stale itch build is never a dead end, but push every
  release anyway so first starts are short.

## Pushing builds
`python tools/itch_push.py` (or `--dry-run`, `--only windows`). It takes exactly what is LIVE in
https://aao285.gg/downloads/latest.json, checks every SHA-256, and runs `butler push` to the channels
`windows` (AAO285-Launcher.zip unpacked: Setup for Windows 10-11, Classic for XP-8, README), `mac` (Apple Silicon),
`mac-intel`, `linux` (AppImage), `android` (APK, the TWA app that opens play.aao285.gg), with the platform version as `--userversion`. butler lives in `~/bin/butler/` on the PC
and was logged in once with `butler login` (owner's itch account AAO285). Run it after every release upload to the VDS.

On the itch.io Edit page, per upload: tick the platform (the channel name already sets it) and rename the display
names to: "Windows 10-11 + Windows XP-8 (Classic)", "macOS (Apple Silicon)", "macOS (Intel)", "Linux (AppImage)", "Android (APK)".

## Page form (Edit game)
| Field | Value |
|---|---|
| Title | AAO285 |
| Project URL | aao285-launcher (never change it: it is the stable link) |
| Short description | Free community launcher for America's Army 2.8.5: servers, stats, team voice, auto-updates. |
| Classification / Kind | Games / Downloadable |
| Release status | In development |
| Pricing | $0 or donate |
| Genre | Shooter |
| Tags | fps, multiplayer, tactical, military, online, retro, classic, free-to-play, team-based, unreal-engine |
| AI generation disclosure | Yes (code written with AI help) |
| Community | Comments |
| Visibility | Draft until the downloads are tested on Windows, macOS and Linux, then Public |

## Look (owner 9 Nov: "w naszym stylu z logo AA")
Graphics in the aao285.gg style (dark ground, gold #d9a441, Barlow Condensed): sources `site/itch-src/` (`build.py` writes
the HTML, `render.cjs` renders 2x into `site/assets/itch/`, then convert to JPG), served from https://aao285.gg/assets/itch/
(banner, download, sec-features, features, sec-start, steps, sec-warning, sec-links). Upload new ones to
/var/www/aao285/assets/itch/ after a change (same file names, itch.io shows them from there).
Several map photos in site/assets/maps are broken textures (river-village, sf-floodgate, sf-old-town, sf-refinery,
smu-gh-*): do not use them.

Edit theme on itch.io: Banner = banner.jpg; Background #0b0c0e; Background 2 #141619; Text #b9c0c7; Link #d9a441;
Button #d9a441 (button text dark); Header font: "Oswald" or the closest condensed font offered; body "Inter" if offered.
Gameplay video field: https://www.youtube.com/watch?v=-T6ZNpWzHYE (shows above the description/next to screenshots).

## Description
Paste `site/itch-src/description.html` in the editor's source view (`<>`). Images come from aao285.gg, the YouTube video
is an iframe (itch.io allows YouTube embeds).
