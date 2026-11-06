# AAO285: in-game menu restyle (F1 overlay)

Task brief for the developer or AI agent. Scope: **only the in-game menu** (scoreboard and the tabs next to it).
The launcher, website and everything else are out of scope.

## 1. Goal

Make the in-game F1 menu of America's Army 2.8.5 (running in the browser as AAO285) look like the screens in
`png/` and `screens/`. The game logic, scoring and the values shown stay exactly as they are today. We change the
look and layout, and add four markers: rank insignia, ADMIN tag, country flag, clan tag.

Compare: `reference/before/` = how it looks now (original game). `png/` = how it must look.

## 2. What is in this folder

| Path | What it is |
|---|---|
| `png/ingame-*.png` | Target look, one per screen (1680×1050, compact one 1024×768). The visual source of truth. |
| `screens/ingame-*.html` | Same screens as static HTML/CSS. Open in a browser, inspect sizes, colors, spacing. Sample data only. |
| `reference/before/*.png` | Screenshots of the original 2.x screens (what we are replacing). |
| `tokens.css` | Colors, type, radii, glass. Use the variables; in-game ones are prefixed `--ig-`. |
| `strings.json` | Every UI string, English (default) and Polish. |
| `data-contract.md` | Which data each element needs and where it comes from. Read before coding. |
| `ranks.json` | Rank ladder: score threshold → insignia file. |
| `assets/fonts/` | Barlow Condensed, Inter, IBM Plex Mono (woff2 + `fonts.css`). No Google Fonts at runtime. |
| `assets/ranks/` | 20 rank insignia SVGs (our own artwork). |
| `assets/flags/` | Country flags SVG (add more with the same 3:2 format, ISO code file names). |
| `assets/icons/` | AAO285 icon, squad leader double chevron, fireteam leader chevron, medic cross. |
| `assets/img/`, `assets/maps/` | Sample game background and overhead map used in the mockups only. |

## 3. Screens

| File | Tab | Key |
|---|---|---|
| `ingame-01-scoreboard` | Score, with the player quick-view open | F1 |
| `ingame-01b-scoreboard-1024x768` | Score in compact mode | F1 |
| `ingame-02-weapon-class` | Weapon class | F2 |
| `ingame-03-team-select` | Team | F3 |
| `ingame-04-map` | Map | F5 |
| `ingame-05-server-info` | Server info | |
| `ingame-06-match-stats` | Match stats | |
| `ingame-07-help` | Help | |

## 4. Screen specs

**Overlay chrome (all tabs)**
- The game stays visible behind; panels are glass: `--ig-glass` + `backdrop-filter: blur(22px)`, 1 px inner outline
  `rgba(255,255,255,0.09)`, radius 10 px (cards 6, chips 4).
- Tab bar top left: Score F1, Weapon class F2, Team F3, Map F5, Server info, Match stats, Help. Key hint shown in mono.
- Top right: server label, e.g. "(Official Server) 2.8.5".
- Bottom bar: key hints **T Say · Y Team say** (text only; chat is typed in game, there is no chat input in the menu),
  then buttons Add battle buddy (disabled until a player is selected), Favorite server, Settings, Disconnect, Exit game.

**Scoreboard**
- One panel. Removed: the old Summary / Assault West / Assault East / Spectators sub-tabs.
- Header: game type | map, server name + address, round timer, "Round x of y".
- Optional warning strip when scoring does not count (text from the game, see `strings.json` `warn_no_score`).
- Per team: cut-corner badge in team color with rounds won, team name, players alive, sum of scores.
- Row columns in this order: KIA ✕ (dead this round, row at 55 % opacity) · Honor (blue) · rank insignia 22 px ·
  class badges (squad leader double chevron, fireteam leader chevron, R / AR / S letter, medic cross) ·
  flag 18×12 · clan tag (muted) + name (ellipsis) + ADMIN (gold) + YOU tags · Score · Goals · Leader · Enemy (green) ·
  KIA · ROE · Ping. Numbers right-aligned in IBM Plex Mono.
- Local player row: gold tint + YOU tag. Spectators: one compact line under the teams, admins marked.
- **Player quick-view**: clicking a row opens a small card anchored to the row (not a full screen):
  avatar, name, ADMIN tag, rank + honor, flag + country, team, score / K-D / ping; buttons Jacket (opens the profile
  on aao285.gg), Battle buddy, Message, Mute voice, Vote kick, Report. "Admin actions" (To spectators, Kick, Ban)
  only when the viewer is admin. Rows 1–4 open the card downwards, rows 5–8 upwards. Click again or Esc to close.
  Background `--ig-popover` (almost opaque).

**Weapon class**
- Left: squad board. Blocks: Squad command (double chevron mark), Fireteams A–D (big red letter). Real slot layout
  from the game (e.g. FTL R, R, R, AR / FTL R, S).
- Each slot is ONE line, grid `56px minmax(0,1fr) 92px`: symbols (leader chevron column 24 px + class letter 26 px,
  **no role names**; full name only in the tooltip) · occupant: rank + name + honor, or "Open slot" ·
  action: Select / Your slot (gold) / Taken / "Marksman qual." when the player lacks the qualification.
- Right column: Unassigned players (flag, rank, name, honor, score, time in the queue), Request medic class
  (checkbox, with requirement hint), Weapon loadout (select Set 1–5). No role or weapon preview card.

**Team select**: two cards, red Assault West and blue Assault East: players x/max, rounds won, briefing text,
member names, button Join / "You are on this team" / "Team full". Under them: Auto select, Spectate.

**Map**: overhead image from the map with the game's grid and coordinate labels, objective markers, objective
list with state, tour info.

**Server info**: name, address (copy), flag, MOTD, tiles (map, round, time left, team counts), server rules
(honor, ROE limit, friendly fire, balance, vote kick), server details (version, tour, region, admins, Discord).

**Match stats**: the counters the game already has (time played / alive, rounds started / survived / won / lost,
objectives captured, deaths while capturing, grenades thrown / hit, shots fired / hit per weapon group) as tiles
and accuracy bars.

**Help**: column definitions, icon legend, rank legend, key list (F1 F2 F3 F5 F6, T, Y, M, B, V, Esc, `).

## 5. Responsive rules (1024×768 is the minimum)

- Panels: width 100 % minus 24 px margins, max 1240 px (scoreboard) / 1280 px (other tabs), centered.
- Scoreboard: fixed numeric columns; the name column takes the rest and truncates.
- Height ≤ 800 px or width ≤ 1100 px → compact mode (`ingame-01b`): rows 24 px instead of 28, 13 px text,
  team badge 76 px, tab bar 36 px. 8 players per team fit without scrolling; more scroll inside the team list.
- Weapon class below 1100 px width: the right column moves under the squad board.
- Test at 1024×768, 1280×720, 1366×768, 1680×1050, 1920×1080, 2560×1440.

## 6. How to implement (decide after reading the repo)

Find out first how the current in-game menu is drawn in this project, then pick one:

- **A. HTML/CSS overlay above the game canvas (preferred if the build allows it).** The engine keeps the game
  logic; a small bridge sends scoreboard / squad / server data to a DOM overlay (JSON per update, throttled) and
  sends actions back (select slot, join team, vote kick, etc.) by calling the same commands the original menu calls.
  Pixel-accurate to the mockups, easy responsive layout, uses `tokens.css` and the fonts directly.
  Input: when the overlay is open it takes mouse and keyboard; F1–F5 / Esc / T / Y still reach the game.
- **B. Restyle inside the engine** (UnrealScript GUI pages / textures). Use when there is no clean way to get
  the data out. Match the PNGs as closely as the engine allows; same layout, colors and order.

Either way: do not change server-side logic, scoring, honor or what values are sent. Original features stay
(battle buddy, favorite server, vote kick, weapon class rules, medic request, loadout sets).

## 7. Do not

- Do not invent data. If a NEW field (rank, country, clan tag, account admin role) is missing, hide that element.
- Do not add a chat input, role names next to the class symbols, or a role/weapon preview card.
- Do not bring back the Summary / Assault West / Assault East / Spectators sub-tabs.
- Do not use the official America's Army or U.S. Army logos; use `assets/icons/aao285-icon.svg`.
- Gold `--ig-gold` only for the local player, ADMIN tag and the primary action. Team colors only for team things.
- No external CDNs; ship fonts and icons from the build.

## 8. Acceptance checklist

- [ ] Side-by-side with each `png/` file at the same resolution: same layout, order, colors, type.
- [ ] Compact mode matches `ingame-01b` at 1024×768, nothing cut off, no horizontal scroll.
- [ ] Every value matches what the original menu showed for the same match (check against `reference/before/`).
- [ ] Quick-view opens next to the row, flips up for lower rows, admin actions only for admins.
- [ ] Weapon class: slot select works, restrictions respected, Unassigned list updates, medic and loadout work.
- [ ] Team select, Auto select, Spectate, Disconnect, Exit game work as before.
- [ ] Missing rank / flag / clan tag → element hidden, layout does not jump.
- [ ] Strings come from `strings.json`, English default, Polish switch works.
- [ ] No noticeable FPS drop with the menu open (update the overlay at most a few times per second).
