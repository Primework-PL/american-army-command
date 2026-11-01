# America's Army Command: launcher and website design handoff

Exported Nov 1, 2026 from the Claude design canvas "America's Army Command: Launcher"
(https://claude.ai/artifact/BdSRUzgFfHTPD4SuC3CceU). This folder is the source of truth for the
look, layout, copy and behaviour of the launcher, the stats pages and the website hero.
Read this whole file before writing code.

## 1. What the product is

- The original America's Army 2.8.5 running in the browser, no install. x86 code translated to WebAssembly,
  graphics through WebGL2 (WebGPU when available). Repo: github.com/konradwlodarczyk-hub/american-army-command.
- americasarmy.com servers no longer exist. We run our own account service. The player signs in once in the
  launcher and the game starts with that name.
- Goal: hundreds to thousands of players in the browser, with profiles, a server browser, a test server
  (Urban Assault), and Battletracker-style stats.
- Two surfaces:
  - `[domain].com`: public website. Header + hero (`website-hero.html`). PLAY opens the launcher.
  - `web.[domain].com` (or `app.`): the launcher app, every other screen here.

## 2. Decisions made by the owner (do not reverse without asking)

1. UI language: English by default, Polish second. Language switch in the top bar shows EN active, PL second.
   All copy for both languages is in `strings.json` (key: { en, pl }).
2. The official America's Army logo is used in the top bar (`assets/img/aa-logo.png`). This was the owner's call.
   A short fan-project disclaimer sits under the test-server card and in the website footer line.
3. Style: dark military, modern, readable. Glass panels with background blur (glassmorphism) for modals,
   menus and big panels. Lightly rounded corners: windows 14 px, rows/cards/menus 10 px, buttons/inputs 6 px,
   tags 4 px. One gold action colour (#d9a441). No pill shapes, no status dots (online state is green text),
   no divider lines (spacing and tone separate sections), no em dashes in copy, no emoji, no generic stock icons.
4. Single player does not exist. The main action is PLAY ONLINE.
5. Stats follow Battletracker (2009 to 2018) and today's AATracker.net: per-map stats, personnel jacket profile,
   player ranking, clan ranking, clan profiles, nickname history.
6. Settings: only what the original game supports (ArmyOps.ini, User.ini, in-game Settings) plus what a browser
   can actually do. Settings are saved to the account and loaded on any computer.
7. Sound cards: the owner explicitly wants players with non-standard sound cards to be able to use them.
   See section 6.

## 3. Files

| File | Screen | Canvas title |
|---|---|---|
| website-hero.html | Website header + hero, PLAY → launcher | Website: header + hero |
| 01-guest-home.html | Launcher home, signed out | 1 Guest home |
| 02-sign-in-register.html | Sign in / Register modal (tabs) | 2 Sign in / register |
| 03-sign-in-error.html | Sign-in error state | 3 Sign-in error |
| 04-signed-in-account-menu.html | Home signed in, account menu open | 4 Signed in, account menu |
| 05-server-browser.html | Server browser with detail panel | 5 Server browser |
| 06-downloading.html | Game file download | 6 Downloading game files |
| 07-game-running.html | Game running, top bar with fps, Fullscreen, Exit | 7 Game running |
| modal-friends.html | Friends modal | Modal: Friends |
| modal-help-support-discord.html | Help, Support, Discord modals | Modals: Help, Support, Discord |
| profile.html | Player personnel jacket | Player profile |
| toplist.html | Ranking: Players / Ranks / Clans tabs | Ranking |
| clan-profile.html | Clan profile: members, map stats | Clan profile |
| stats-model.html | Spec page: how points are collected | Stats model |
| settings-video.html … settings-game-files.html | Six settings tabs | Settings: … |
| design-system.html | Colours, type, glass, buttons, fields, server card | Design system |
| png/*.png | Screenshot of each screen at 1440 px wide (full page) | |
| tokens.css | All design tokens as CSS variables + base classes | |
| strings.json | ~590 UI strings, English and Polish | |
| assets/ | fonts (woff2, OFL), img, maps, flags, ranks (insignia), icons | |

Each HTML file is a static snapshot of one state, with styles inline exactly as designed. It is a visual
reference, not production code: rebuild it with `tokens.css` classes/variables and real components.
Interactive behaviour from the canvas (tabs, sorting, filters, expanding map rows) is described in section 5.

### Element IDs the existing launcher.js already uses (keep them)
`#playOnline #language #onlineCount #userButton #userMenu #auth #authForm #play #serverList #playGo #playBack
#progress #progressBar #settings #profile #friends #help #support #discord #game #screen #gameStatus
#fullscreenBtn #exitGame`. They are present in the exported screens.

## 4. Visual system (short)

- Background: `assets/img/winter-fortress.jpg` with a left/bottom/top gradient and a radial vignette.
  Behind a modal, the photo is darkened about 40% so the glass blur reads.
- Glass: `rgba(18,20,23,0.58)`, `backdrop-filter: blur(24px) saturate(140%)`, 1 px inner outline white 9%.
- Fonts: Barlow Condensed (headings, buttons, labels, always uppercase), Inter (body), IBM Plex Mono (numbers that change).
  Local woff2 files in `assets/fonts/` (`fonts.css`), no Google CDN needed.
- Colours: kills green #a3bf6b, deaths red #f07a74, honor blue #6fa8dc, score gold #e8bd68.
  Indicators: activity gold, popularity green, experience blue. Full list in `tokens.css`.
- Sizes: designed at 1440×900, must work at 1920×1080 and on laptops. Pages are fluid with a 1360 px max container.

## 5. Screens and behaviour

**Website hero**: header (logo, How to play, Ranking, Servers, Support, Discord, Sign in, EN/PL, PLAY),
headline, two buttons (Play in browser, View ranking), live numbers (players online, servers, rounds today,
ranked players), "On the front now" panel with the busiest servers and map thumbnails.

**Launcher home**: hero copy, PLAY ONLINE, live players-online count, test-server card (Urban Assault).
Top bar: logo, EN/PL, Ranking, Support, Help, Discord, account button (avatar, name, honor) → menu:
Profile, Friends, Settings, Change profile picture, Sign out.

**Auth**: tabs Sign in / Register. Register: player name (3 to 20 chars, used in game), password (min 8),
email optional (only for password reset). Note that accounts live on our server, old americasarmy.com accounts
do not work. Error state: red message box + red outline on fields.

**Server browser** (replaces the simple list): rows with map thumbnail, country flag, name, tags (Official,
Test, Password), mode and country, map name, players x/y with fill bar (red when full), colour-coded ping
(<60 green, <150 gold, else red). Filters: All / Official / Community, search server or map, map dropdown,
Hide empty, Hide full. Header numbers: players online, servers, friends in game, Refresh list.
Detail panel: large map image, server name + flag, IP:port, players, round x/y, time left, status
(Ready to join / Password required / Server full), player list (flag, name, honor, kills, KIA, scrolls),
password field for locked servers, Join as spectator (admin), Back, Join game (disabled when full).
Inspired by AA 2.5 Assist "Deploy" screen. Map thumbnails: only Urban Assault and Pipeline have real images
now; others show a two-letter placeholder until screenshots are added (`assets/maps/<map>.jpg`).

**Download**: title, percentage, progress bar, downloaded/total MB, speed, time left, current file, Cancel.
Files are cached in the browser (IndexedDB/OPFS), later launches are faster.

**Game running**: thin top bar: logo, "Game running · N fps", server · map, Fullscreen, Exit.
Hint: click to capture mouse, Esc releases it.

**Player profile ("Personnel jacket")**, after owner feedback:
- Header: avatar, rank insignia + rank name and abbreviation, name, Name history button (popover: each previous
  nickname with the date range it was used, current one tagged), country flag, clan link (goes to clan profile),
  online status, buttons Add friend, Open clan, Share profile.
- Honor box: current level → next level bar with % and "score needed" (AATracker style), global and country
  position, rank promotion progress.
- Only 4 headline stats: Kills, Deaths, K/D, Score (with per-hour values). Leader, objective, ROE and playtime
  were removed from the headline on purpose. Decorations/achievements were removed on purpose.
- Three indicator cards with drawn icons: Activity (stopwatch), Popularity (dog tags), Experience (chevrons).
- Daily score chart (30 days).
- Maps (N): searchable list. Each row: thumbnail, map name, score, kills, K/D, time, Details. Expanding a row
  shows Kills, Deaths, K/D, Time played, Score, Last seen (server + date) and the three indicator bars.
  One row open at a time.
- Match history: server · map, players you played with, date, score, kills/deaths, KDR, length.
  "Filter matches played with…" search, Load more matches, "Last tracked: …".
- Side column: service record, friends online (Join), COOP missions, community maps, player banner (BBCode).

**Ranking**: tabs Players, Ranks, Clans. Top 3 podium. Search, country, map, period (All time / 30 days / 7 days).
Players columns: #, flag + rank insignia + name (links to profile), Honor, Kills, Deaths, K/D, Score, Time played,
all sortable. Ranks tab: rank name + abbreviation, score, activity/popularity/experience bars.
Clans tab: flag, tag + name (links to clan profile), members, avg honor, kills, deaths, K/D, score, time.
Pager and "Show me" (jump to own row).
Data shown in the design is the real AATracker.net top 25 by kills on Nov 1, 2026 (names, kills, deaths, honor,
score, time). Countries were assigned at random (hints like -GB, [PL], -ro used where present). Header totals
3,555 players / 1,962,320 kills are AATracker's. In the real app all numbers come from our tracker.

**Clan profile** (Battletracker clan page): tag badge, name, flag, tag, registration date, ranking position,
Request to join, Clan Discord, Share. Tiles: members, avg honor, online now, time played. Totals: kills,
deaths, K/D, score. Tabs: Members (flag, insignia, name → profile, Leader tag, honor, kills, deaths, K/D,
score, joined date, time, online status) and Map stats. Clan stats are the sum of members; players join a clan
from their profile (the tag in a nickname is only a hint).

**Settings**: one modal, left tab list, footer Restore defaults / Cancel / Save. Saved to the account.
Options marked "Chrome and Edge" only work in those browsers.

## 6. Settings: what is in the design and how to implement it

| Tab | Option | Maps to | Notes |
|---|---|---|---|
| Video | Graphics engine (Auto/WebGPU/WebGL2) | renderer choice | Can be info-only + override for debugging |
| | Display mode (Window/Fullscreen) | StartupFullscreen; Fullscreen API | Fullscreen needs a user click |
| | Render resolution 50/75/100%/from ini | canvas scale, Windowed/FullscreenViewportX/Y | |
| | Frame limit | MinDesiredFrameRate / rAF throttle | Browser caps at monitor refresh |
| | Graphics detail, Texture quality, Widescreen FOV | ArmyOps.ini / in-game options | |
| | Brightness, Contrast, Gamma | in-game values / shader | Game window only |
| Audio | Sound card (device picker) | `AudioContext.setSinkId()` | Chrome/Edge 110+, needs one-time permission (`selectAudioOutput` or mic permission to list devices). Owner wants this. Hide in other browsers. |
| | Speaker layout Stereo / 3D headphones (HRTF) / 4.0 / 5.1 | `destination.maxChannelCount`, OpenAL-style panning | Offer 4.0/5.1 only if the device reports that many channels |
| | Sample rate, Audio latency | `new AudioContext({ sampleRate, latencyHint })` | Advanced; fine to hide behind "Advanced" |
| | Master (0 to 2.0), Effects, Music, Mute in background | SoundVolume, MusicVolume, visibilitychange | |
| Controls | Mouse sensitivity, Invert Y | User.ini | |
| | Raw mouse input | `requestPointerLock({ unadjustedMovement: true })` | Chrome/Edge |
| | Lock browser shortcuts | `navigator.keyboard.lock()` in fullscreen | Chrome/Edge; hold Esc to exit |
| | Key bindings (12 shown) | User.ini [Engine.Input] | Bindings in the design are examples, check real defaults |
| Game & network | Server list refresh, round-end sound, download mirror, FPS/ping bar | launcher only | |
| | SAI on/off, player names, SAI size | in-game options | |
| | Network speed Standard/High | ConfiguredInternetSpeed 10000 / 20000 | |
| .ini files | ArmyOps.ini / User.ini editor, import, export, reset, sync to account, previous versions | account storage | Changes from other tabs write into these files; keys added by hand are kept |
| Game files | status tiles, browser storage used, persistent storage, verify, repair, delete, copy diagnostics | `navigator.storage.persist()`, cache | |

It is fine to simplify, but do not drop the sound card picker without asking the owner.

## 7. Stats model (see stats-model.html)

- Points are counted by the game server exactly like the original. The tracker only records what the server
  reports per player: score, kills, deaths, objectives (goal), leader, ROE, time, map.
- Collection: query each ranked server every 15 s (GameSpy v2 query, like Battletracker/AATracker), add the
  differences to the player's session. Save on disconnect, map change, server crash. Reconnect within 3 min
  merges into the same session. A round enters history only with 3+ players.
- Aggregates: overall, per map, per mode (standard, COOP, community maps), per day. Clan = sum of members.
- Original AA 2.x scoring: kill +10, death −10 (COOP +1 / −4), objectives set by the map, leader points ± on
  win/loss and not counted for Honor, ROE penalties (kick around 400 ROE or badly hurting a teammate in the first 30 s).
- Honor points = Score − Leader − ROE. Points per honor level: 1-10: 500, 11-20: 1,000, 21-30: 2,500,
  31-40: 4,000, 41-50: 6,000, 51-60: 9,000, 61-70: 13,000, 71-80: 23,000, 81-90: 43,000, 91-100: 83,000.
  Players with old honor can restore it after verifying an old account.
- Indicators (our proposal, Battletracker never published formulas): Activity = hours in last 30 days / 30 h;
  Popularity = (friends × 5 + profile views in 30 days) / 500; Experience = total hours / 400 h.
  Per map: hours on map in 30 days / 10 h, rounds on map / rounds on most-played map, hours on map / 50 h.
- Ranks: 20 ranks by total ranked score (Recruit 0, Private 2,500 … General 6,200,000, General of the Army
  7,500,000). Insignia are our own drawings in `assets/ranks/`. Thresholds are a proposal.
- Accounts: one launcher account = one player, so nickname changes do not split stats; every name change is
  logged with its date (shown in Name history). Players can hide their profile.
- Ranked servers only: official + verified community servers with cheats off. Test server keeps separate stats.
  Unnatural streaks (e.g. K/D above 15 on public) go to manual review.
- Until the multiplayer server runs, show empty states, never invented numbers in the real app.

## 8. Sample data in the screens

Everything in the screens except the AATracker top 25 is placeholder: server names, IPs (203.0.113.x is a
documentation range), our own profile "Konrad", friends, clan [AAC], hardware names, storage numbers,
download size, key bindings. Placeholders to fill: support goal `[AMOUNT]€`, `discord.gg/[INVITE]`, `[domain]`.
