# AAO5 knowledge base, chapter 03: menus, HUD, visual design system

Written 13 Nov 2026 on the MAC from the AAO285 repo, for the person who builds AAO5's menus and HUD in UMG
(Unreal Engine 5.8) and has never seen this project. Read `docs/AAO5-PLAN.md` first (M5: "Menu and HUD after
`design/f1-menu` in UMG").

How to read the labels in this chapter:

- **LIVE** = runs on production today (2.8.5 game, launcher or site).
- **DESIGNED** = exists as a mock-up / prototype in `design/`, not (or not exactly) what is live.
- **PROPOSAL** = my suggestion for AAO5. Nobody approved it. Section 5 is all proposal.
- Sources are in brackets: a file path, or a `docs/DEVICE-LOG.md` entry as [DL machine date time].

The owner's brief for AAO5 (voice note, 13 Nov ~03:00): the whole game on Unreal Engine 5 "z totalnie innym menu ...
te same rzeczy, ale przerobione ... tym razem glassmorphism" [docs/NOW.md, MAC section]. So: the same screens, the
same content and values, rebuilt, and this time with real blurred glass.

---

## 1. Brand and design language

### 1.1 Two palettes exist today. Know which one you are looking at

| | Launcher / website / tracker | In-game menu (Esc / F1) |
|---|---|---|
| Idea | dark neutral glass over a photo, one gold action colour | the original America's Army menu colours: dark green bevel, sage text, gold selection |
| Source | `design/tokens.css` (= `work/input-probe/launcher/tokens.css`, identical top block), `design/README.md` | `design/f1-menu/prototype/f1-menu.css`, `design/f1-menu/README.md`; engine copy in `AAOScore.ApplySkin` |
| Gold | `#d9a441` | `#d9b134` |
| Status | LIVE | LIVE as "Skin 1" since 8 Nov 2026 [DL MAC 8 Nov 09:20] |

The in-game rule is explicit: "Do not use other colors than the tokens above (no blue launcher glass, no new accent
colors)" [design/f1-menu/README.md, "Do not"]. An earlier in-game look in the launcher's neutral glass
(`design/ingame-ui`, "Skin 0") was built first and replaced on the owner's order of 7 Nov: "dopasowane kolorystycznie
do oryginału" [AAOScore.uc header; DL MAC 7 Nov 19:50]. Skin 0 still exists behind a setting (launcher Settings >
Game & network > HUD > "In-game menu look": Original / Dark glass) [DL MAC 7 Nov 19:50].

Which palette AAO5's in-game menu uses is NOT decided (section 7).

### 1.2 Launcher tokens (copy of `design/tokens.css`)

| Token | Value | Use |
|---|---|---|
| `--aac-ground` | `#0b0c0e` | page base under the photo |
| `--aac-panel` | `#141619` | solid panel fallback |
| `--aac-glass` | `rgba(18,20,23,0.58)` | modals, menus, big panels |
| `--aac-glass-soft` | `rgba(18,20,23,0.50)` | cards on the photo, top-bar buttons |
| `--aac-tile` / `-strong` / `-active` | `rgba(255,255,255,0.045)` / `0.07` / `0.11` | rows and cards on glass; selected row |
| `--aac-seg-active` | `rgba(255,255,255,0.14)` | active segment / tab |
| `--aac-field` | `rgba(8,9,11,0.50)` | inputs, bar tracks |
| `--aac-edge` | `#2a2e33` | input border |
| `--aac-edge-glass` | `rgba(255,255,255,0.09)` | 1 px inner outline of glass |
| `--aac-dim` | `rgba(8,9,11,0.40)` | darkens the photo behind a modal |
| Text | `#e9ecef` text, `#c3cad1` text-2, `#b9c0c7` body, `#9aa3ad` muted, `#8a929b` faint | |
| `--aac-gold` / `-hover` / `-text` / `--aac-on-gold` | `#d9a441` / `#e8b65a` / `#e8bd68` / `#141619` | the one action colour; gold as text; text on gold |
| `--aac-olive` | `#4b5a2e` | TEST tag, avatar |
| `--aac-online` | `#a3bf6b` | online, good ping, kills |
| `--aac-honor` | `#6fa8dc` | honor, experience bar |
| `--aac-error` / `-text` | `#e0605a` / `#f07a74` | error outline, full server bar / error text, deaths, Exit |
| `--aac-discord` | `#5865f2` | Discord button only |
| Indicators | activity `#d9a441`, popularity `#a3bf6b`, experience `#6fa8dc` | profile bars |
| Blur | `blur(24px) saturate(140%)`; soft `blur(16px) saturate(140%)` | glass / glass-soft |
| Window shadow | `inset 0 0 0 1px rgba(255,255,255,0.09), 0 30px 90px rgba(0,0,0,0.5)` | modals, big panels |
| Play shadow | `0 14px 40px rgba(217,164,65,0.22)` | the big gold button |
| Selected ring | `inset 0 0 0 2px #d9a441` | |
| Radii | tag 4, control (buttons, inputs) 6, row / card / menu 10, window 14 px | |
| Spacing | 4 px base: 4, 8, 12, 16, 20, 24, 28, 32, 40 (page side padding) | |
| Control heights | play 68, button 52, small 44 px (inputs 44 to 48) | |
| Type sizes | hero 92 (web 112), h1 72, h2 38, h3 24, label 14 (weight 600, tracking 0.16em, uppercase), body-lg 17, body 15, small 13, data-xl 34, data 15 px | |
| Tracking | label 0.16em, button 0.14em | |

Background: a photo (`assets/img/winter-fortress.jpg`) with gradients and a radial vignette; behind a modal it is
darkened about 40 % "so the glass blur reads" [design/README.md section 4]. Designed at 1440x900, fluid, 1360 px max
container.

Other live launcher values worth keeping: K/D tier chip (also used in game, 1.5) and the kill feed rows
(`rgba(10,12,15,.72)`, own-kill row gold outline `rgba(217,164,65,.85)`, team kill orange outline, own team
`#7db7f0`, enemy `#f08a76`, me `#f2c96b`) [work/input-probe/launcher/kill-feed.css].

### 1.3 In-game menu tokens (copy of `design/f1-menu/prototype/f1-menu.css` and its README)

| Token | Value | Use |
|---|---|---|
| `--aa-btn` (bevel) | `linear-gradient(180deg,#24433a 0%,#20392f 46%,#1a2d29 54%,#162523 100%)` | tabs, buttons, header bars |
| `--aa-btn-on` | `linear-gradient(180deg,#33644f 0%,#2a5141 46%,#20392f 54%,#1b302a 100%)` + gold text | selected tab, primary button |
| Bevel edges | top highlight `inset 0 1px 0 rgba(168,198,156,0.28)`, outer 1 px `#3d4d46`, shadow `#0e1715` | every button, tab, header |
| Red button | `linear-gradient(180deg,#5a2a26,#4a221f 46%,#3b1b19 54%,#321716)`, text `#ffb3a6`, edge `#6d3a33` | "Muted" |
| `--sage` / dim / faint | `#a8c69c` / `#8fa988` / `#6f876b` (README table: dim `#7f9a78`, faint `#5f775c`) | tab and button labels, secondary text |
| `--cream` | `#f3ecd9` | column headers, player names, titles |
| `--gold` / `--gold-soft` | `#d9b134` / `rgba(217,177,52,0.16)` | selected tab, local player row, ADMIN, "Your slot" |
| Teams | West `#d0485a` (original `#741727`, lifted), East `#8a89e0` (original `#4f4e9a`), Spectators `#74b07d` | names; see-through version uses names `#ec6475` / `#9d9cf0` |
| Team badges | West `#9b2232`, East `#3a3a9a` | square badge with rounds won |
| `--green` / `--red` / `--honor` | `#a3bf6b` / `#e8705f` / `#9fc7d9` | K/D, speaking, good ping / negative, report, muted / honor |
| Class box | `#1c1d18`, edge `#6f7a6c`, letter `#a3c38a`, radius 3 px | R / AR / S, chevrons |
| Header strip | `#1e3530`, 1 px bottom line `#3f5f52`, title `#d6e6cc` | top of every panel / team band |
| Panel, glass version | `rgba(20,29,26,0.62)` + `blur(22px) saturate(120%)`, radius 8 px, edge `rgba(168,198,156,0.16)`, top light `rgba(168,198,156,0.22)`, shadow `0 1.5rem 4.375rem rgba(0,0,0,0.45)` | DESIGNED (first glass version) |
| Panel, see-through version | `rgba(30,48,41,var(--menu-alpha))`, `--menu-alpha: 0.75`; well `rgba(8,16,13, alpha x 0.45)`; rows `rgba(168,198,156,0.07 / 0.12)`; bottom bar `rgba(14,24,20, alpha + 0.15)` | DESIGNED, the chosen look without blur |
| Team row tints | West `rgba(160,32,48,0.42)`, East `rgba(70,70,180,0.42)`, fading to 0.12 | |
| Player card | `rgba(18,27,24,0.82)` + blur 28 px (glass) or `rgba(15,22,20,0.97)` (no blur) | must never show rows through |
| Text shadow | `0 1px 1px rgba(0,0,0,0.85), 0 0 2px rgba(0,0,0,0.6)` | all text over the game |
| Radii | buttons 3 to 4 px, panels 8 px; tab bar square | "small like the original" |
| Row height | 1.75 rem (1.5 rem at height <= 820, 1.38 rem at <= 640) | |

What the engine really draws today (LIVE, measured 1:1 from the original on 12 Nov, see 4): page frame fill
`rgba(23,33,27,.53)`, inner boxes `rgba(31,33,31,.80)`, square corners, three 1 px border lines. Engine colours
[AAOScore.ApplySkin]: gold 217,177,52; cream 243,236,217; sage 168,198,156; muted 127,154,120; penalty 232,112,95;
honor 159,199,217; own row 217,177,52 alpha 41 with edge alpha 160; West row 150,30,45 alpha 41; East row 70,70,170
alpha 46; khaki table edge 176,166,112 alpha 110.

### 1.4 Typography

- **Barlow Condensed** (500 / 600 / 700): headings, buttons, labels, tabs, always UPPERCASE with tracking.
- **Inter** (400 to 700): body text, player names.
- **IBM Plex Mono** (500 / 600): every number that changes (scores, clocks, ping).
- Files: woff2 in `design/assets/fonts/` (OFL), `fonts.css`; no CDN at run time [design/README.md section 4].
- In-game sizes are all in `rem` of one root size (1.6). Examples: tabs 0.9375 rem bold, tracking 0.12em; row text
  about 0.875 rem; server label 1.375 rem.

### 1.5 Iconography, ranks, flags, colour codes

- **Rank insignia**: our own drawings, never official artwork. Two ladders exist, do not mix them up:
  DESIGNED = 20 ranks by total ranked score, Recruit 0 ... General of the Army 7,500,000
  [design/f1-menu/ranks.json, "Proposal thresholds"]; LIVE = 13 ranks by honor level: Recruit 10, Private 20, PFC 30,
  Corporal 40, Sergeant 50, Staff Sergeant 60, SFC 70, Master Sergeant 80, Sergeant Major 90, Lieutenant 100,
  Captain 104, Major 107, General 110 [work/input-probe/aac_stats.py RANKS; AAOScore.uc RankHonor]. SVGs in
  `design/f1-menu/assets/ranks/`.
- **Rank as an icon for every player**, never a tag in the name; owner / developers get the rank icon AND a DEV
  icon; no ADMIN / MOD icons from the account role [docs/PROJECT-CONTEXT.md section 5]. The gold ADMIN tag in the
  design is the per-server admin, a different thing.
- **Flags**: SVG, 3:2, ISO code file names (`assets/flags/`); in a row before the name, on an avatar in the
  bottom-right corner with a 2 px dark outline; country name only as a tooltip [design/player-card/README.md].
- **Class cell** (as the original): fireteam letter A to D (empty for the squad leader), distinction icons (max 2),
  position icon (squad leader 3 chevrons, fireteam leader 2, member 1), weapon class box R / AR / S, medic cross
  [design/f1-menu/README.md].
- **Distinctions** (DESIGNED): staff star gold `#d9b134`, U.S. Army verified dog tag silver `#d7dde2`, tournament
  trophy `#e8bd68`, supporter diamond `#9fc7d9`; priority staff > army > tournament > supporter. LIVE uses account
  tiers (staff, VIP, veteran) plus the original AA group icons (e.g. U.S. Army Active) [AAOGameState.uc RankedLevel
  comment; AAOScore.DrawGroupIcon; docs/NOW.md 8 Nov 20:30].
- **K/D tier colours** (LIVE, site and in-game Tracker tab): below 1 red `#ff8a80`, below 1.7 orange `#f6b34d`,
  below 2 light green `#cdeb8b`, 2 and up green `#7ef0a0`; chip = tinted box + border in the tier colour; 0 kills
  and 0 deaths = 0.00 red [launcher/tracker-ui.css kd-low..kd-top; AAOScore.KDTier / KDInk; DL PC 13 Nov round 2].
- **Ping**: up to 60 ms green `163,191,107`, up to 150 gold, above red [AAOScore.PingColor].
- **Ranked level ring** (player card): 1 `#9aa3ad`, 2-3 `#a3bf6b`, 4-7 `#e8bd68`, 8-9 `#e0874a`, 10 `#f07a74`
  [design/player-card/README.md].
- **PAC (anti-cheat) status**: clean blue `121,180,242`, cheater red, linked orange [AAOScore.TrkPacChip].
- **Place 1 / 2 / 3**: gold / silver / bronze (Deathmatch table, Tracker list).
- Launcher style rules: no pill shapes, no status dots (online = green text), no divider lines (spacing and tone
  separate sections), no emoji, no generic stock icons [design/README.md section 2].

### 1.6 Logos

- Wide metal "AAO★285" badge (`aao285-logo.png`) on signed-out pages; square star emblem (`aao285-emblem.png`) once
  signed in; every AAO285 logo opens aao285.gg [docs/PROJECT-CONTEXT.md sections 1 and 5].
- In-game scoreboard header: the AAO285 logo "exactly as supplied", 2.75 rem, soft drop shadow
  [design/f1-menu/README.md "Logo in the menu"].
- The first launcher design used the official America's Army logo in the top bar by the owner's call
  [design/README.md section 2]; the first in-game brief said the opposite for the game menu [design/ingame-ui/README.md
  section 7]. For AAO5 this is open decision 1 of the plan (rights and brand): do not ship Army marks until settled.

### 1.7 Wording and languages

- **"Tracker", never "ranking"** in UI text. **"Hooah"** is spelled exactly so and never translated, in any language
  [docs/PROJECT-CONTEXT.md section 5; memory note aac-hooah-spelling].
- No em dashes in copy [design/README.md section 2].
- "Personnel jacket" = the player profile. "Honor" keeps its American spelling. Team names "Assault West" /
  "Assault East" come from the map.
- Menu title reads "America's Army 2.8.5 | <map>" (owner, 8 Nov) [DL MAC 8 Nov 14:30]. AAO5's title: not decided.
- **8 languages everywhere**: EN-US, EN-UK, PL, DE, NL, CS, HR, ES, FR; a test enforces that every UI text exists in
  all of them [docs/PROJECT-CONTEXT.md sections 4 and 6]. Sources: `launcher/strings.json` (en + pl per key),
  `launcher/i18n/{de,nl,cs,hr,es,fr}.json`; en-GB falls back to English. The in-game texts are generated from the
  same files into `AAOText.uc` [game-ui/build.py]. English is currently forced in the in-game menu for the owner's
  review [AAOScore.uc header].

---

## 2. Inventory of screens that exist today

### 2.1 Launcher and site (web technology; AAO5 reuses them, see the backend chapter)

AAO5 runs "on the same accounts, tracker, matchmaking, launcher and Discord" [docs/PROJECT-CONTEXT.md 7a], so these
are context, not UMG work, unless AAO5 gets its own in-game front end (section 7).

| Screen | Purpose and content | Data | Status |
|---|---|---|---|
| Sign-in | Full-screen sign-in "like the original game's login window", tabs Sign in / Register, Google / Discord, error state = red box + red field outline, Terms links, "Free to play" line | `/api/login`, `/api/register`, `/api/oauth/*` | LIVE; no start page since 6 Nov [PROJECT-CONTEXT 5]. Design: `design/02-`, `03-` |
| Left menu (hub) | Emblem, gold MATCHMAKING button on top, then Servers, Tracker, Chat, Profile, Help, Training, Settings, Downloads, Donate (hidden), Discord, Report a bug; players online, Sign out, "Game client 2.8.5". Phones: bottom island with 5 shortcuts | `/api/presence`, `/api/me` | LIVE [launcher.html #hubNav]. Follows the owner's "AA2 menu, sections on the left" decision of 1 Nov [memory aac-launcher-flow-decisions] |
| Servers | Rows: map thumbnail, flag, name, tags (Official, Test, Password), mode, map, players x / y with fill bar (red when full), ping colour (<60 green, <150 gold, else red); filters; detail panel with player list, password field, one Join button | `/api/servers`, `/api/server-favorites` | LIVE (restyled 6 Nov, one Join button 9 Nov). Design: `05-server-browser.html` |
| Join / loading | Loading screen on the launcher background with the original menu theme music, then straight into the map; no splash, no original main menu on the way in | game files | LIVE [memory aac-launcher-flow-decisions]. Design: `06-downloading.html`, `07-game-running.html` |
| Tracker list | Players / Clans, top-3 podium (1st in the middle), search, period All time / 30 days / 7 days, own row | `/api/stats/tracker`, `/api/stats/clans` | LIVE. Design ancestor: `toplist.html` |
| Personnel jacket | ID card (avatar + flag, name, "#N in Tracker", clan tag, status, own banner), honor strip with bar to the next level, tabs Overview / Stats / Matches / Maps / Medals / Friends / Anti-cheat | `/api/stats/player/<name>`, `/api/pac/player/<name>`, `/api/avatar/<name>`, `/api/banner` | LIVE. Designs: `profile.html`, `profile-v2-proposal.html` |
| Clan profile | Banner + logo, tag chip, tiles, members with roles, map stats; leader sets tag, logo, banner | `/api/stats/clan/<tag>`, `/api/clans` | LIVE since 12 Nov [DL PC 12 Nov 23:05]. Design: `clan-profile.html` |
| Matchmaking | 1v1 / 4v4 / 5v5 queues, 20 s accept with countdown music, map veto, Elo levels 1 to 10, seasons; address `#/matchmaking`; a page per match: hero with score, round strip (gold / blue / draw), table per team, veto list, Copy link | `/api/mm/state`, `/api/mm/queue`, `/api/mm/match/<id>`, `/api/mm/history/` | LIVE [DL PC 13 Nov 00:35]. Pictures: `design/matchmaking-match-page/` |
| Settings | One modal, tab list, footer Restore defaults / Cancel / Save; Video, Audio (sound card picker: owner insists), Controls, Game & network (incl. HUD group), .ini files, Game files. Saved to the account | `/api/settings` | LIVE. Designs: `settings-*.html`, table in design/README.md section 6 |
| Downloads | Desktop builds per platform, Host a server (server keys) | `latest.json`, `/api/host/keys` | LIVE |
| Chat, Friends, Help, Bug report, Suggest a change | Community modals | `/api/chat`, `/api/friends/*`, `/api/bugs`, `/api/ideas` | LIVE |
| Overlays over the browser game | Kill feed top right (weapon icon, headshot icon, TK tag), fps box, voice controls | `/api/kills` (long poll) | LIVE in the browser engine only [launcher/kill-feed.css; docs/KILL-FEED.md] |

### 2.2 In-game menu (Esc), LIVE in 2.8.5 as package `AAO285UI.u`

It replaces entry 0 of the original menu's tab list and re-skins the other stock tabs; game logic, values and hit
targets stay the engine's [AAOScore.uc header; AAOMenuStyle.uc]. Tabs and keys: **Score F1, Weapon class F2, Team F3,
Map F4, Server info, Match stats, Help, TRACKER**. Note: the design says "Map F5"; in 2.8.5 Map is F4 and F5 is vote
kick [DL MAC 7 Nov 19:50].

Common chrome: tab bar glued to the top-left corner, square tabs with a 1 px gap, selected = lighter green + gold
text, key hint after the caption (hidden on narrow screens); server label top right ("(Official Server) 2.8.5");
one shared page frame on every tab; bottom bar: T Say / Y Team say hints, then Favorite server (heart; grey "In
favorites"), Settings, Disconnect, Exit game (red text). No battle-buddy button [design/f1-menu/README.md].

**Score (F1), classic team modes.** Header: logo, "America's Army 2.8.5 | map", server name, round clock. Per team:
info strip (badge with rounds won, team name in team colour, "Alive x / y", "Rounds won n"; no score sum), then the
table. Columns in the original's order:

| Column | Shows | Source |
|---|---|---|
| x | dead this round (row dimmed to ~45-50 %) | replicated PRI |
| Class | fireteam letter, distinction / group icon, position chevrons, R / AR / S, medic | PRI.SquadName, PRI.sCurrentWeaponClass, PRI._Group; tier from AAOGameState |
| Honor + rank icon | honor number (blue), insignia from honor | PRI._iTrust (server syncs it from the account's profile) |
| Player Name | flag, name, YOU / ADMIN / MUTED tags, green speaker while talking | name from PRI; flag = AAOGameState.Players[].Country (authenticated account); speaker = SpeakIds |
| Score, Goals, Leader, Enemy, KIA, ROE | the original point columns. Enemy / KIA are POINTS, not counts | PRI (original scoring) |
| Ping | real milliseconds, colour coded | AAOGameState.PingMs (server-measured; the engine's own PRI.Ping is unreliable) [DL PC 13 Nov 00:20] |

Column widths: Class / Honor / rank fixed in rem; Player 2.3 : Score, Goals, Leader, Enemy 1 each : KIA 0.55 : ROE
0.58 : Ping 0.70 of the free width; numbers centred under their headers [AAOScore.LayoutColumns; owner 8 Nov].
Look "table v2": one bevelled header cell per column with a thin khaki edge and a small gap, the list in its own
box below with the same edge, no lines inside the list [AAOScore.GridHeader]. Own row gold. More players than fit:
the list scrolls inside its box, slim scrollbar, strip "v N MORE PLAYERS BELOW"; order stays the game's (by score).
Spectators: one line at the bottom in row order. Round wins come from TeamInfo.teamScore.

**Score, Deathmatch** (`AAOGameState.bFreeForAll`): one list for everyone, strip "Free for all · Players x / max ·
Alive n" and the leader with kills / limit. Columns: # (1 gold, 2 silver, 3 bronze), Class (no fireteam, no
position), Honor + rank, Player, Score, Kills (green), Deaths, K/D, Streak, Ping. No team colours. The Team tab
reads **JOIN**; Weapon class becomes cards per class (Rifleman, Automatic rifleman, Sniper) with Select / Selected /
Full and Join match / Spectate; a new weapon applies at the next respawn [design/f1-menu/README.md "Deathmatch";
AAOGameState.Streak; pictures `png/deathmatch/`].

**Score, Co-op** (`AAOGameState.bCoop`): the human team's band as classic but no place numbers, then an "Enemy
forces" panel: AI alive / down with a bar, mission objectives done / total with a gold bar and up to 4 objective
groups, "Top hunter". F3 stays "Team"; Weapon class unchanged [design/f1-menu/COOP-PROPOSAL.md incl. the owner's
answers; DL MAC 8 Nov 22:00]. Alpha 1 of AAO5 has no co-op (plan section 1).

**Player card** (click a row): opens next to the row, below if it fits, else above, always inside the screen; one at
a time; closes on row click / Esc / outside click / scrolling. Avatar (account picture, default soldier otherwise)
with the flag on its corner, name, rank icon + rank name, "Honor N", DEV mark for developers, "RANKED / LEVEL N" ring
top right, tiles "Tracker · all time" Kills / Deaths / K/D. Buttons (not on your own card): Mute voice, Vote kick
(the original's five reasons), Report (form hidden until clicked; reasons cheat, tk, voice, grief, name, other; one
report per player per match). No other buttons, by decision [design/player-card/README.md; AAOScore.DrawCardA].
The designed "vote strip" under the header (target, yes / no bar, countdown, Yes / No) is in the prototype; whether
the engine build draws it was not checked for this chapter.

**Weapon class (F2).** The original structure: outer frame, two bordered lists, two bordered boxes. Left: squad
board, squad command then fireteams A to D with big faded letters; each slot one line: position icon + class box,
occupant (rank, flag, name, honor) or "Open slot", then SELECT / Taken / YOUR SLOT (gold) / padlock on locked slots
(dimmed). Right: Unassigned list (name, honor, score, time). Under them: Request Medic Class (check box) and Loadout
(Set 1 to 5). All from the game; actions are the original calls.

**Team (F3).** Two bands stacked, West on top, East below, then a bar with Auto select and Spectate. Band: header
strip (badge with rounds won, team name in team colour, "9 / 12 players", "0 rounds won", gold YOUR TEAM tag; gold
outline on your band); the mission briefing over the FULL width with no box behind it, only its scroll bar; the
roster under it in rows (rank, flag, name, honor; yours gold); status line right-aligned over one button:

| Situation | Status | Button |
|---|---|---|
| on this team | "You are on this team" (gold) | JOINED (gold, disabled) |
| on the other team | "N free slots" | SWITCH TO ASSAULT WEST / EAST |
| no team yet | "N free slots" | JOIN ASSAULT WEST / EAST |
| team bigger than the other | warning that the server may balance | Join / Switch |
| full | "Team full" (red) | TEAM FULL (disabled) |

Players per team = `AAOGameState.TeamMax` (GameInfo.MaxPlayers / 2). Briefing text comes from the map.

**Map (F4).** Header strip with the map name; overhead map image in a thin bevel frame with the game's grid numbers;
objective pins in team colours; right panel: objectives (key, title, state), Tour, Your position. From the game.

**Server info.** Two panels. "About AAO285" (ours): banner, title "America's Army 2.8.5, alive again", two lines,
buttons Join our Discord (blurple) and Open aao285.gg, Useful links (Website, Tracker and rankings, Server browser,
Downloads, Host your own server, Rules of conduct, Contact the team); links open the system browser; URLs live in
config, not in the GUI [AAOScore defaultproperties LinkUrl]. "This server": flag, name in gold, address, Copy
address, Add to favorites, MOTD, tiles (Map, Round, Time left, West x / max, East x / max), Server rules and Server
details. Rows arrive as `AAOGameState.InfoRows` ("A|address", "C|country", "R|label|value", "D|label|value"), real
data only.

**Match stats.** Tiles: Time played (alive), Rounds (survived, won / lost), Objectives captured (deaths while
capturing), Grenades thrown / hit; a row "Your score this map" (Score gold, Goals, Leader, Enemy, KIA, ROE, Honor);
accuracy table per weapon group: Fired, Hit, bar + %. All from the original page's own counters.

**Help.** Four panels: Scoreboard columns (definitions, text in AAOScore defaultproperties HelpColText), Icons
legend, Ranks, Keys (F1 to F4, V team voice, T, Y, M medic, B binoculars, N night vision, Esc, console).

**TRACKER** (gold tab after Help, LIVE since 13 Nov [DL MAC 13 Nov 01:25]). The site's tracker inside the game:
list Players / Clans with period buttons, search box, pages of 20, own row gold, "My place" button; a click opens the
Personnel jacket (ID card with avatar, flag, banner, "#N in Tracker", online state, "In service since", "Country
place"; "Last seen" only when offline; honor strip; tabs Overview / Stats / Matches / Maps / Medals / Friends /
Anti-cheat; "Open on aao285.gg") or a clan page (logo, banner, tiles, members). Refreshes every 20 s while open;
states: waiting, "does not answer on this server" after 4 tries. Pictures:
`design/f1-menu/png/tracker-tab-2026-11-13/round-3/`. Nothing is edited from the game.

### 2.3 HUD overlays we added (LIVE)

- **Team voice radio card** [AAOVoiceHud.uc]: left edge, starting at 50 % of the screen height (above the radar), one
  row per team mate talking (max 6): radio icon that pulses, flag, rank icon, name; back `17,25,22` alpha 205 with a
  green `163,191,107` left edge. Your own row appears in the same frame as the push-to-talk key, name in gold, with a
  mic level bar under it. A row disappears 0.3 s after the voice stops. Team rooms only (everyone on Deathmatch).
  Owner: "radyjko ... obok jego nick z flaga i ranga", "od lewej" (8 Nov), shown exactly key down to key up (9 Nov).
- **Kill feed**: browser overlay only (2.1). An in-engine version does not exist.
- **Loading screen**: `AAOLevelLoading.uc` exists in the package sources but was noted as unused
  [DL PC2 9 Nov 08:46]; not reviewed here.

---

## 3. The original 2.8.5 UI and HUD that must survive

"The same things" means these stay recognisable. Sources are thin here: the repo holds one HUD crop
(`design/ingame-ui/reference/before/hud.png`), the menu references (`design/f1-menu/reference/original-*.png`,
`png/frames-2026-11-12/original-headers/`) and the list of HUD parts the launcher can hide. `docs/XINTERFACE.md` is
only an engine start-up note, no UI description.

**Original Esc menu** [reference/original-scoreboard.png]: tab bar in the top-left corner (Score, Weapon Class,
Team, Map, Server Info, Match Stats, Help), server label top right, a second row of sub-tabs on Score (Summary /
Assault West / Assault East / Spectators; we removed these on purpose), per team a coloured title and a table with
one bevelled header cell per column (Class, Honor, Player Name, Score, Goals, Leader, Enemy, KIA, ROE, Ping) over a
see-through dark list box, the game visible behind everything, a bottom row of big bevel buttons (chat box, Add
player as battle buddy, Add server to favorites, Settings, Disconnect, Exit game), tooltips in a cream-on-dark box.
Measured: outer panel about 0.53 to 0.60 alpha dark green, inner boxes about 0.80 [DL PC 12 Nov 19:20].

**Original HUD parts** (each can be hidden in Settings > Game & network > HUD, so each exists
[launcher.js bHUDHide* keys; DL PC 5 Nov "Settings > HUD live"]):

| Part | What the repo shows about it |
|---|---|
| Ammo count | exists (bHUDHideAmmoCount) |
| Weapon + weapon status | exists (bHUDHideWeapon, bHUDHideWeaponStatus) |
| Grenades | exists |
| Health | exists |
| Medical | exists |
| Compass | exists; works in the browser build [PROJECT-CONTEXT 4] |
| Radar (the SAI) | exists; bottom left (the voice card sits "above the radar"); on Deathmatch it shows only yourself [DL MAC 5 Nov] |
| Timer | top right: round clock in green under the rank icon [hud.png] |
| Objectives | top right: location name, then "OBJECTIVES" and lines "A: Secure Eastern cargo" in bright green [hud.png] |
| Server label | top right, white: "(Official Server) 2.8.5" [hud.png] |
| Fireteam letter + rank chevrons | top right, green [hud.png] |
| Message / chat console | top left: radio icon, lines such as "zibi shouted: Frag Out!!", "--- Mission Starting ---", "Mission Preparation Period. Check your gear while you wait for the 'Move Out' order in 5 seconds.", join messages, action refusals ("You cannot swap weapons while sprinting.") [hud.png] |
| HUD opacity | one setting, 30 to 100 % ([Engine.HUD] HudOpacity) |

Exact positions, sizes and art of ammo, weapon, grenades, health / medical, compass and radar are NOT documented in
this repo: capture them from the running 2.8.5 game (the MAC is "the measuring instrument", plan section 3) before
building. Fatigue is in the plan's scope (section 1) but no HUD element for it is documented here either.

---

## 4. The owner's design decisions (zibi), dated

Approved / ordered:

| Date | Decision | Source |
|---|---|---|
| 1 Nov | Launcher: English default; glass panels; one gold action colour; radii 14 / 10 / 6 / 4; no pills, dots, divider lines, emoji, em dashes; single player does not exist | design/README.md section 2 |
| 1 Nov | Join = loading screen with the original theme, straight into the map; launcher laid out like the AA2 menu (sections on the left); intro video off but kept | memory aac-launcher-flow-decisions |
| 3 Nov | "Hooah", never translated | memory aac-hooah-spelling |
| 4 Nov | Rank as an icon for everyone; owner / dev also the DEV icon; no ADMIN / MOD icons (final) | PROJECT-CONTEXT 5 |
| 5 Nov | The scoreboard lives inside the game's own Esc menu, "not an overlay" | AAOScore.uc header |
| 6 Nov | No start page: signed out = full-screen sign-in, signed in = Servers | PROJECT-CONTEXT 5 |
| 7 Nov | In-game menu in the original colours, old GUI kept, "only the look"; F keys as the original | DL MAC 7 Nov 19:50 |
| 8 Nov | Design archive 8 live: tab bar in the corner, full-screen panel, every resolution 800x600 to 2560x1440 | DL MAC 8 Nov 06:00, 09:20 |
| 8 Nov | Menu as see-through as the original; number columns spread like the old table ("jak tutaj 1:1"); padlocks on locked slots | DL MAC 8 Nov 12:10, 13:15 |
| 8 Nov | Title "America's Army 2.8.5"; speaker next to whoever talks; radio card on the LEFT | DL MAC 8 Nov 14:30, 15:55 |
| 8 Nov | Co-op: F3 stays "Team" (not "Mission"), no place numbers, Top hunter yes | COOP-PROPOSAL.md |
| 9 Nov | Voice row exactly key down to key up | DL PC2 9 Nov 08:35 |
| 9 Nov | Score table v2 = the original's look, **softer khaki** edge (alpha 200 -> 110): "no tak lepiej lecimy" | DL MAC 9 Nov 11:00, 11:40 |
| 9 Nov | Account avatar on the player card; every launcher menu section has an icon; MATCHMAKING on top | DL PC 9 Nov 13:05, 05:10 |
| 12 Nov | Frames and shades "jeden do jednego" with the original: borders round every section, same see-through | DL PC 12 Nov 19:20 |
| 12 Nov | Team: briefing over the full width with NO background or frame, roster under it; one outer frame on every tab aligned with the bottom bar; same gap under the tab bar on every tab | DL PC 12 Nov 17:50, 20:40, 23:40 |
| 12 Nov | Header caption "PLAYER NAME" (not "PLAYER") | DL PC 12 Nov 23:40 |
| 12-13 Nov | Clan profile direction "bardzo mi sie podoba"; clans get logo + banner; default banners | NOW.md; DL PC 13 Nov rounds 3-4 |
| 13 Nov | TRACKER as a gold tab after Help; K/D in tracker colours; tables widened like Score; jacket laid out like the site's, with avatar; no service number; flag next to the country; "Last seen" only when offline | DL PC 13 Nov (three entries) |
| 13 Nov | AAO5: same things, redone, glassmorphism | NOW.md MAC |

Rejected:

| Date | Rejected | Source |
|---|---|---|
| 5-6 Nov | Sub-tabs Summary / West / East / Spectators; chat input in the menu; role names next to class symbols | design/ingame-ui/README.md section 7 |
| 7 Nov | The neutral dark-glass in-game look as default (Skin 0) | DL MAC 7 Nov 19:50 |
| 8 Nov | Near-black stacked panels (0.88 + 0.62); score sum in the team strip; battle-buddy button; extra card buttons (Jacket, Message, admin actions) | f1-menu README; player-card README |
| 9 Nov | Table v2 first tries: full gold grid ("slabizna"), then gold lines + corner brackets | DL MAC 9 Nov 10:30, 11:00 |
| 12 Nov | Team roster as a vertical list on the right; a box behind the briefing; picking between opacity versions A to D (he wanted 1:1 instead) | DL PC 12 Nov 17:50, 19:20 |
| 13 Nov | PAC (anti-cheat) list inside the in-game Tracker tab; "Ranks" view there (it is in Help) | DL PC 13 Nov rounds 2-4 |

Defaults taken without an explicit answer: capitals in table headers (`HeadCase=0`; the original's "Class / Honor /
Player Name" version exists as a switch), 0-kill K/D shown as red 0.00, the jacket keeps its Anti-cheat tab
[DL MAC 13 Nov 01:25].

---

## 5. What UE2 forced us to fake, and what UMG allows (PROPOSAL from 5.2 on)

### 5.1 The UE2 limits that shaped today's menu

| Limit | What we did |
|---|---|
| No background blur at all (and CSS blur did not work over the WebGL canvas either) | Flat tinted surfaces; opacity tuned by hand; text shadows for legibility [f1-menu README "See-through"] |
| No rounded rectangles, gradients or shadows | Pre-rendered nine-slice textures per surface and state (`tools/build-chrome.py`, AAOChrome palette indices); square corners live |
| Fonts cannot be loaded at run time (another font name = GDI font creation = browser stop) | Glyph atlases baked at 1920x1080 for 12 faces, drawn scaled (`AAOType.Scale = AU / 19.2`); soft at extreme sizes |
| `TextSize` is native | Stock components' text cannot be resized; tab widths follow an engine font chosen per scale |
| Static arrays stop at 2048 entries | Glyph metrics split over two arrays |
| Replication bunch size | 64-row player array packed (level + tier in one byte); tracker answers sent a few rows per tick with the serial last [AAOGameState.uc; AAOTrackerLink.uc] |
| Script cannot decode images or call HTTP | A client helper writes pixels into slot textures (64x64 avatar, 512x128 banner, 32x32 logos); the game server bridges tracker requests [AAOAvatars.uc, AAOPicture.uc] |
| No colour limit awareness | A 32-entry colour cache silently drew nothing; raised to 128 [AAOScore.uc] |
| Stock pages own their logic | We swap each component's style object and draw over its background image; hit areas stay native [AAOMenuStyle.uc] |
| No animation system | Almost none: a pulse on the radio icon; the design's 0.14 s card-in is not in the engine |
| Menu cost | The design brief asked for "no noticeable FPS drop"; a menu FPS issue was isolated on 6 Nov [DL MAC 6 Nov] |

### 5.2 Scaling rule (keep it; it is tested at 18 resolutions)

Today: one root unit `U = clamp(12.6, min(W x 0.011111, H x 0.017778), 26)` px, 16 px at 1440x900, 19.2 at
1920x1080, 25.6 at 2560x1440; every size is a multiple of it; breakpoints height <= 820, height <= 640, width <=
1100 change row heights and hide key hints [AAOScore.SetupScale; f1-menu README "Exact fit"]. The menu always fills
the screen with the same small margins; no centred box.

PROPOSAL for UMG: author widgets at 1440x900 with 16 px = 1 rem and set the DPI scale to
`clamp(min(W / 1440, H / 900), 0.7875, 1.625)`. The built-in DPI curve follows one side only, so use a custom
scaling rule class that takes the minimum of both. Whether AAO5 must still support 800x600 and 4:3 is open
(section 7); if not, the lower clamp and the three breakpoints can be simplified.

### 5.3 Token to UMG mapping (PROPOSAL, starting values to tune by eye next to the PNGs)

| Web token | UMG piece | Starting value |
|---|---|---|
| Glass panel `rgba(18,20,23,0.58)` + `blur(24px)` (launcher) | `BackgroundBlur` with an `Image` / `Border` tint on top | Blur strength about 24 at 1440x900 authoring scale (scale it with DPI), tint (18,20,23) alpha 0.58 |
| In-game panel `rgba(20,29,26,0.62)` + `blur(22px)` | same | strength about 22, tint (20,29,26) alpha 0.62 |
| Player card `rgba(18,27,24,0.82)` + blur 28 px | same, own blur widget | strength about 28, alpha 0.82; must hide the rows behind |
| `saturate(140% / 120%)` | not available in `BackgroundBlur` | skip first; if the glass looks grey, a UI material sampling the scene behind (cost: check on the low profile) |
| 1 px inner outline `rgba(255,255,255,0.09)` / `rgba(168,198,156,0.16)` | Rounded Box brush outline | width 1, that colour |
| Radii 14 / 10 / 6 / 4 (launcher), 8 / 4 / 3 (in-game) | Rounded Box brush corner radii | same numbers in authoring px |
| Window shadow `0 30px 90px rgba(0,0,0,0.5)` | no native drop shadow for panels | 9-slice soft shadow image behind the panel |
| Bevel gradient (4 stops) + top highlight + edges | UI material or 9-slice texture | one material with the four stops as parameters; states normal / hover (brightness 1.18) / selected / disabled (opacity 0.4) |
| Fonts | Font assets from the TTF / OTF of Barlow Condensed, Inter, IBM Plex Mono | runtime (vector) glyph caching; uppercase + letter spacing per text style |
| Text shadow | Text block shadow offset (0,1), colour black alpha 0.85 | |
| Flags, rank icons, class icons (SVG) | textures from the SVGs at 2x, or a vector plugin | keep 3:2 flags |
| Avatars, banners, clan logos | async image download into a dynamic texture | sizes today 64x64, 512x128, 32x32: raise them |
| Scrolling lists (64 players, tracker) | `ListView` with entry widgets | rows snap to whole rows as today |
| Animations | UMG widget animations | card-in 0.14 s ease-out; speaking pulse; keep them short, honour "reduce motion" |

Nested blur: on the web a blurred child cannot blur through a blurred parent, which is why panels carry their glass
on a pseudo-element [f1-menu README "Nested blur rule"]. In UMG each `BackgroundBlur` samples what is already drawn
behind it, so the card over a panel should work, but every blur widget costs a pass: budget for at most a few on
screen (page panel, card, bottom bar) and measure on the plan's low-profile card (open decision 4).

Rules that still hold with real blur: text must stay readable over a bright scene (keep the shadow and the tint
floor: the original lets only about 10 % of the game through inside a section [DL PC 12 Nov 19:20]); never stack
dark layers to black; the player card stays near-solid.

---

## 6. Data contract summary

Rule from every design brief: never invent data; if a field is missing, hide the element and keep the layout still.

**From the game server (replicated game state).** In 2.8.5 these come from the stock PRI / GRI / TeamInfo plus our
`AAOGameState` [AAOGameState.uc; design/f1-menu/data-contract.md]:

| Need | Fields |
|---|---|
| Player row | id, name, team, honor, fireteam ("SL", A to D), squad role (SL / FTL / none), weapon class (R / AR / S), isMedic, isDead, score, goals, leader, enemy, kia, roe, isAdmin, isLocalPlayer |
| Added by our server | real kills / deaths counts, country code, account name (authenticated, never the display nick), ranked level 1 to 10 + progress, account tier, tracker kills / deaths for the card, ping in ms (server-measured), who is speaking (up to 16 ids) |
| Match | game type, map, round x of y, time left, rounds won per team, players per team max, vote kick state { target, startedBy, yes, no, needed, secondsLeft, myVote } |
| Deathmatch | free-for-all flag, frag limit, max players, streak per player |
| Co-op | AI alive / down, objectives done / total, up to 4 objective groups |
| Weapon class | units (squad command + fireteams), slots { id, lead, cls, role, player, needsQual, qualified }, own slot, unassigned players, medic request, loadout set 1 to 5 |
| Team | briefing text of the map, members, own team, join allowed |
| Map | overhead image, grid numbers, objectives { key, team, title, state, x %, y % }, tour text |
| Server info | name, address, country, MOTD, rules, details, admins online |
| Match stats | time played / alive, rounds, survived, won / lost, objectives captured, deaths while capturing, grenades thrown / hit, shots fired / hit per weapon group |
| Kill events | last 8: killer, victim, weapon, teams, headshot, suicide, team kill |
| Actions | select slot, request medic, set loadout, join team, auto select, spectate, vote kick + yes / no, (DM) joinMatch, selectWeaponClass |

**From the web API (launcher backend, same data as aao285.gg)** [work/input-probe/serve-isolated.py routes;
game-tracker.mjs]:

| Endpoint | Used for |
|---|---|
| `GET /api/stats/tracker?tab=players&period=&q=&per=&me=` | Tracker list, own place |
| `GET /api/stats/player/<name>` | Personnel jacket (all tabs), player banner |
| `GET /api/stats/clans`, `GET /api/stats/clan/<tag>` | Clan list, clan page, logo / banner |
| `GET /api/pac/player/<name>`, `/api/pac/search?q=` | Anti-cheat tab |
| `GET /api/avatar/<name>`, `/api/banner` | pictures |
| `GET /api/voice/talking`, `/api/voice/token` | who talks; voice room token (carries rank) |
| `GET /api/kills` | kill feed (long poll) |
| `/api/server-favorites` | Favorite server button state and add |
| `POST /api/report` | player report { target, reasons[], server, address, map, round, time, reporter, scoreboard[] } |
| `/api/servers`, `/api/mm/*`, `/api/settings`, `/api/me` | launcher screens |

In 2.8.5 the game cannot call HTTP, so the game server asks the API and replicates the answer. In UE5 the client
can call the API directly; which route AAO5 takes is a backend decision (see the backend chapter). The plan says
AAO5 reports with a `game=aao5` tag, separate from the 2.8.5 numbers until the owner merges them (plan M3): the
Tracker views must be able to show which game a number belongs to.

Honor and rank: honor points = Score - Leader - ROE; levels cost 500 per level up to 10, rising to 83,000 for 91
to 100 [design/README.md section 7; aac_stats.py]. The UI only displays them.

---

## 7. Unknown / not decided

1. **AAO5 in-game palette**: original AA green (today's live menu, and what plan M5 points at with
   `design/f1-menu`) or the launcher's neutral dark glass with gold, or something new. The owner said "totalnie inne
   menu" and "glassmorphism" but approved no AAO5 mock-up. Ask before building; do one screen (Score) first.
2. **Shape language with real glass**: the live menu is square-cornered 1:1 with the original (12 Nov); the glass
   designs use 8 px radii and soft shadows. Not decided for AAO5.
3. **Logos and names**: Army marks and the America's Army name are plan open decision 1. The AAO5 logo, the menu
   title and the server label wording do not exist yet.
4. **Main menu / front end**: 2.8.5 players never see the original main menu (the launcher replaces it). Whether
   AAO5 gets its own main menu, settings and key-binding screens in UMG, or the launcher keeps that role, is not
   written anywhere. Plan M5 lists "settings, key binds like 2.8.5" without a design.
5. **HUD**: no design work exists for an AAO5 HUD. The original HUD is documented here only by its parts list and
   one crop; positions, art, fatigue and health display must be captured from the game. Whether the kill feed becomes
   an in-engine HUD element is open.
6. **Resolution floor**: 800x600 and 4:3 were hard requirements for 2.8.5 (XP players). AAO5 has no XP and no
   browser; the minimum resolution and aspect ratios are not stated. Ultrawide was never tested.
7. **Header case**: capitals (live default) or the original's "Class / Honor / Player Name": the owner never chose.
8. **Rank ladder**: live 13 ranks by honor vs designed 20 by score. Which one AAO5 shows, and whether AAO5 honor is
   shared with 2.8.5, depends on the tracker merge decision.
9. **Tabs in Alpha 1**: co-op and matchmaking in game are out of Alpha 1; whether the Tracker tab, Server info's
   "About" block, distinctions and the Deathmatch layouts ship in the first UMG menu is not decided. Key for Map (F4
   as in 2.8.5 vs the design's F5) follows "key binds like 2.8.5" unless told otherwise.
10. **Languages in the game client**: the 8-language rule is stated for play and the site; the 2.8.5 in-game menu is
    forced to English for review. Assume all 8 for AAO5 and plan the string pipeline from `launcher/strings.json`.
11. **Not verified for this chapter**: whether the vote-kick strip and the "Menu opacity" slider from the design
    exist in the live package (a `Glass` config knob exists, left at 0); native ArmyOps.exe has no picture loader
    (default soldier / banners) and no mute / report bridge; small resolutions of the Tracker tab were never
    checked [DL MAC 13 Nov 01:25].
12. Saturation boost and blur cost on the low hardware profile (plan open decision 4) are untested assumptions in
    section 5.
