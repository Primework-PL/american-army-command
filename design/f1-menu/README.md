# AAO285: in-game F1 menu in the original America's Army colors

Goal: the whole F1 menu looks like one piece with the original game. **Every tab**: Score (with the player card),
Weapon class, Team, Map, Server info, Match stats, Help, plus the tab bar and the bottom bar, all use the
original AA menu style (dark green bevel buttons, sage text, gold selection), on a blurred see-through panel.

The structure and columns are the ones we already designed; only the look changes to the original green.
Game logic and the values in the table stay exactly as they are.

## Files

| Path | What it is |
|---|---|
| `png/01…15` | Target look of every tab and the click flow (2× retina), each also at 1024×768. Match these. |
| `prototype/index.html` | Working reference: open in a browser. All 7 tabs work (click them or F1 / F2 / F3 / F5): click players, mute, vote kick, report, select a slot, join a team. |
| `prototype/f1-menu.css` | All styles and colors (variables at the top). |
| `prototype/f1-menu.js` | Logic for every tab: table, player card, voice, vote kick, report, weapon class, team, map, server info, match stats, help. Game/API calls are stubs at the bottom. |
| `prototype/data.js` | Sample data in the shape the screens need. |
| `data-contract.md` | What comes from the game and what from the aao285.gg API. |
| `strings.json` | Texts, English (default) and Polish. |
| `reference/original-*.png` | The original 2.8.5 menu: the colors were sampled from these. |
| `assets/` | Fonts (woff2), rank insignia, flags, role and voice icons. |

## Screens

| PNG | What |
|---|---|
| `01-score` | Score table, no card. Green speakers next to players who are talking. |
| `02-score-player-card` | Click a player → card next to the row. |
| `03-score-report-form` | Click Report → form slides open inside the card (hidden until then), reason picked. |
| `04-score-report-sent` | After Send: "Reported" + thank-you line. |
| `05-score-muted` | Mute voice → red "Muted" button, red MUTED chip next to the name. |
| `06-score-vote-kick` | Vote kick → server vote starts, vote strip under the header. |
| `07-weapon-class` | Weapon class (F2) in the same style. |
| `08`, `09`, `10` | Score, card and Weapon class at 1024×768. |
| `11-team` | Team (F3): West / East cards with briefing, players, Join / "You are on this team" / "Team full"; Auto select, Spectate. |
| `12-map` | Map (F5): overhead map with the game grid (10–70 / 70–130), objective pins, objectives list, tour. |
| `13-server-info` | Server info: name, address, Copy address, Add to favorites, MOTD, tiles, server rules, server details. |
| `14-match-stats` | Match stats: same counters as the original, tiles + accuracy table with bars. |
| `15-help` | Help: column definitions, icon legend (incl. speaking / muted), rank ladder, keys. |
| `…-1024x768` | Each of 11–15 in compact mode. |

## The original AA look (sampled from the 2.8.5 menu)

| Token | Value | Used for |
|---|---|---|
| Bevel gradient | `#24433a → #20392f (46%) → #1a2d29 (54%) → #162523` | tabs, buttons, table header bars |
| Selected / primary | `#33644f → #2a5141 → #20392f → #1b302a` + gold text | active tab, checked box, Yes |
| Bevel edges | top highlight `rgba(168,198,156,0.28)`, outer `#3d4d46`, shadow `#0e1715` | every button, tab, header |
| Sage text | `#a8c69c` (dim `#7f9a78`, faint `#5f775c`) | tab and button labels, secondary text, numbers |
| Cream | `#f3ecd9` | column headers, player names, titles |
| Gold | `#d9b134` | selected tab, local player row, ADMIN tag, "Your slot" |
| Teams | West `#d0485a`, East `#8a89e0`, Spectators `#74b07d` | team names, row tint (original hues, lifted to read on the dark panel) |
| Class boxes | `#1c1d18` with `#6f7a6c` edge, letter `#a3c38a` | R / AR / S and leader chevrons, as in the original |
| Panel | `rgba(20,29,26,0.62)` + `backdrop-filter: blur(22px) saturate(120%)`, radius 8 | big panels: the game behind is blurred |
| List well | `rgba(8,14,12,0.42)`, rows `rgba(168,198,156,0.05 / 0.085)` alternating | table body |
| Player card | `rgba(18,27,24,0.82)` + blur 28px | card |
| Other | honor `#9fc7d9`, K/D and speaking `#a3bf6b`, negative / report / muted `#e8705f` | |

Fonts stay the project ones: Barlow Condensed (tabs, buttons, headers, uppercase), Inter (text), IBM Plex Mono (numbers).
Radii are small like the original (3–4 px buttons, 8 px panels).

**Nested blur rule**: an element with `backdrop-filter` cannot blur through a parent that also has one. Panels carry
their glass on `::before` (see `.panel::before`), so the player card inside the Score panel can blur the rows behind it.

## Score

- Header: game type | map, server + address, timer + "Round x of y". Vote strip under it while a kick vote runs.
- Per team: cut-corner badge (rounds won), team name, alive, Σ score; table with a green bevel header bar
  (Honor, Class, Player, Score, Goals, Leader, Enemy, KIA, ROE, Ping) and rows in a dark well:
  ✕ dead (row 50 %), honor, rank insignia, class boxes, flag + clan tag + name + ADMIN / YOU + voice, numbers.
- Local player row gold. Spectators line at the bottom.
- **Voice**: green speaker right of the name while talking (live); red MUTED chip when you muted the player.

## Player card (click a player)

Same as before, now in green: avatar with the flag in the bottom-right corner, name + ADMIN, rank, Honor, ranked level
ring top right, tracker Kills / Deaths / K/D, buttons Mute voice / Vote kick / Report (hidden on your own card).
Report form hidden until Report is clicked. Close on row click / Esc / click outside. Opens down if it fits, otherwise up.

## Weapon class

Left: squad board stacked like the original: squad command (double chevron) then fireteams A–D with big faded letters;
each slot one line: leader chevron + class box, occupant (rank + name + honor) or "Open slot", then Select (bevel button) /
Taken / "Your slot" (gold row) / "Marksman qual.". Right: Unassigned table (same bevel header), Request medic class
(checkbox), Weapon loadout (Set 1–5).

## Team (F3)

Two panels side by side (Assault West red, Assault East blue): squad badge, name, "x / 8 players · n rounds won",
the map briefing in a scrollable well (same text the original shows), member names, and on the right
"You are on this team" (gold, panel gets a gold outline) / "Team full" (red) / **Join** (selected-green bevel).
Under them one bar: **Auto select** · hint · **Spectate**. Same actions as the original screen.

## Map (F5)

Overhead map image in a thin bevel frame with the game's grid numbers (top 10–70, left 130–70), objective pins A / B
in team colors. Right panel: Objectives (key, title, state: held by team / Contested in gold), Tour, Your position.

## Server info

Server name in gold (like the original), address, flag, **Copy address**, **Add to favorites**; MOTD in a well;
tiles Map, Round, Time left, Assault West x/8 (red), Assault East x/8 (blue); two lists Server rules and Server
(rows alternate like the table, ADMIN tag for admins online).

## Match stats

Title "Current match stats" + your name in gold; tiles Time played (alive), Rounds (survived and won / lost),
Objectives captured (deaths while capturing), Grenades thrown / hit; Accuracy table with the same bevel header:
Weapon group, Fired, Hit (green), bar + % (gold). Same counters as the original screen.

## Help

Scoreboard columns explained, icon legend (leader chevrons, R / AR / S, medic, ADMIN, speaking, muted, ✕),
rank ladder from aao285.gg, keys (F1 F2 F3 F5 F6 T Y M B V Esc `) as bevel key caps.

## Tab bar and bottom bar

Tabs are bevel buttons in one strip, selected tab = lighter green + gold text, with the key (F1, F2, F3, F5).
Bottom: T Say · Y Team say hints, then Add battle buddy (enabled when a player card is open), Favorite server, Settings,
Disconnect, Exit game (red text). Server label top right.

## Compact mode

Height ≤ 800 px or width ≤ 1100 px (1024×768 minimum): rows 24 px, smaller tabs, badges and buttons; Weapon class keeps
two columns. See PNG 08–10.

## Do not

- Do not change the table values, columns or the game logic.
- Do not use other colors than the tokens above (no blue launcher glass, no new accent colors).
- No extra buttons in the player card. Report form only after Report is clicked.
- Do not invent data; hide what is missing (see `data-contract.md`). No external CDNs.

## Done when

- [ ] Every tab (Score, Weapon class, Team, Map, Server info, Match stats, Help), the tab bar and the bottom bar look like the PNGs side by side (1440×900 and 1024×768).
- [ ] Panels are see-through and blurred; the player card blurs the rows behind it.
- [ ] All values are the same as the original menu showed for the same match.
- [ ] Player card flow works: open / close, Mute voice, Vote kick + strip, Report (collapsed until clicked) + sending.
- [ ] Green speaker live while talking, red MUTED chip for muted players.
- [ ] Weapon class: Select slot, Request medic class and Weapon loadout work as in the original.
- [ ] Team: Join, Auto select, Spectate work; Map shows the real map image, grid and objectives; Server info, Match stats and Help show the real server / match data.
- [ ] Texts from `strings.json`, English default, Polish works.
