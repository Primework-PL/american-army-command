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
`mac-intel`, `linux` (AppImage), with the platform version as `--userversion`. butler lives in `~/bin/butler/` on the PC
and was logged in once with `butler login` (owner's itch account AAO285). Run it after every release upload to the VDS.

On the itch.io Edit page, per upload: tick the platform (the channel name already sets it) and rename the display
names to: "Windows 10-11 + Windows XP-8 (Classic)", "macOS (Apple Silicon)", "macOS (Intel)", "Linux (AppImage)".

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

## Description (paste in the editor's source view `<>`)
```html
<h2>America's Army 2.8.5 is back online</h2>
<p><strong>AAO285</strong> is a free, non-commercial community project that keeps America's Army 2.8.5 alive:
the original game, community servers, one account on every device.</p>

<h3>What the launcher gives you</h3>
<ul>
<li><strong>The original 2.8.5</strong>, not a remake: same maps, weapons, ballistics, ROE and round flow.</li>
<li><strong>Server browser</strong> with Classic, Deathmatch and Co-op servers in Europe and the USA.</li>
<li><strong>Honor and personnel jacket</strong>: rank, per-map stats and the Tracker, like the Battletracker days.</li>
<li><strong>Team voice</strong> with push-to-talk, lobby chat and friends.</li>
<li><strong>Your settings follow you</strong>: resolution, mouse, sound and ini files load on any computer you sign in from.</li>
<li><strong>Fair play</strong>: ROE, Leavenworth for teamkillers, reports and a staff team on the servers.</li>
</ul>

<h3>How to start</h3>
<ol>
<li>Download the file for your system below.</li>
<li><strong>Windows 10-11</strong>: run <em>AAO285-Setup</em>. <strong>Windows XP-8</strong>: run <em>AAO285-Classic</em>.
<strong>macOS</strong>: unzip and move AAO285 to Applications. <strong>Linux</strong>: make the AppImage executable and start it.</li>
<li>Create a free account (or sign in with Google / Discord).</li>
<li>The launcher downloads the game files (about 1.2 GB, only once) and you are ready to join a server.</li>
</ol>
<p><strong>You download once.</strong> The launcher updates itself and its game files automatically, so this page is the
only link you ever need.</p>

<h3>"Windows protected your PC"?</h3>
<p>The launcher is not code-signed yet, so Windows may warn on the first start: click <em>More info</em> and
<em>Run anyway</em>. On macOS, if the app "cannot be opened", go to <em>System Settings &gt; Privacy &amp; Security</em>
and click <em>Open Anyway</em>. The SHA-256 of every file is listed on
<a href="https://aao285.gg/download/">aao285.gg/download</a>.</p>

<h3>Links</h3>
<p>Website: <a href="https://aao285.gg">aao285.gg</a> · Play in the browser: <a href="https://play.aao285.gg">play.aao285.gg</a>
· Host your own server: <a href="https://aao285.gg/host">aao285.gg/host</a></p>

<hr>
<p><small>AAO285 is an unofficial fan project. It is not affiliated with, endorsed or sponsored by the U.S. Army or the
U.S. Department of Defense. America's Army is a trademark of the U.S. Army. This download contains only the community
launcher; no game files are hosted on itch.io. See <a href="https://aao285.gg/terms/">aao285.gg/terms</a>.</small></p>
```
