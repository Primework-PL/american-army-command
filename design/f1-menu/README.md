# AAO285: in-game F1 menu in the original America's Army colours

> **Current version:** the glass version (blurred see-through panels, green bevel tabs and buttons) with the tab bar
> glued to the top left corner. See "Tab bar in the top left corner" below. An older flat engine-safe variant is not used.

## Tab bar in the top left corner (latest)

Like the original game: the tab bar starts at the very top left corner of the screen (0 px margin), tabs side by side
with a 1 px gap, square corners. The content panel starts right under it (2.95 rem from the top, 2.7 rem on short
screens). Everything else is the glass version. Block at the end of `prototype/f1-menu.css`.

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

## Full screen, every resolution (800×600 to 1920×1080), readable without blur

**Layout like the original:** the menu always fills the whole screen. Tab bar top left, server label top right,
the content panel fills everything between the tab bar and the bottom bar, with the same small margins on every side
(0.75 to 1.125 rem). No centered box with a max width. Team tables share the panel height; rows keep their height
and the rest of each table box stays empty, like the original boxes. If a team has more players than fit, its list
scrolls inside its box.

**One scale for everything:** every size in `f1-menu.css` is in `rem`, and the root size follows the screen:
`html { font-size: clamp(12.6px, min(1.1111vw, 1.7778vh), 20px); }`, which gives 16 px at 1440×900, about 19 px at
1920×1080 and 12.6 px (the minimum, still readable) at 1024×768 and 800×600. Do not mix fixed px sizes back in
(only 1 to 3 px borders stay in px).

**Breakpoints:**
- height ≤ 820 px (720p, 768p): tighter rows (1.5 rem), smaller header, team badge 4.4 rem.
- height ≤ 640 px (600p): rows 1.38 rem, smaller tab and bottom buttons.
- width ≤ 1100 px (800 and 1024 wide): narrow team badge column, narrower number columns, no F-key hints in tabs,
  no T/Y hints in the bottom bar, Help in 2 columns, Server info tiles in 3 columns.

**Readable without blur:** in the game the menu sits over the WebGL canvas, and `backdrop-filter` may not blur it
(in the in-game screenshot the rows showed the game through them). So every surface is almost solid on its own:
panel `rgba(17,25,22,0.88)`, list well `rgba(6,10,9,0.62)`, team row tint West `rgba(150,30,45,0.30)` /
East `rgba(70,70,170,0.32)`, numbers `#c9dcc0`, player card `rgba(15,22,20,0.97)`. Blur stays as a bonus when it works.

**Player card position:** the card is `position: fixed` and placed by JS next to the clicked row (below if it fits,
otherwise above, always inside the screen), so the scrolling team list never cuts it off. See `placeCard()` in `f1-menu.js`.

**Check:** `png/resolutions/` has Score with the card open and Weapon class at 800×600, 1024×768, 1280×720,
1366×768, 1440×900, 1600×900 and 1920×1080. Nothing may go outside the screen at any of them.

## Alignment, team strip, favorite server (latest changes)

- **One edge for everything:** tab bar, content panel and bottom bar (T Say / Y Team say) use the same left and right
  margin (`--edge-x: 0.75rem`), so their edges line up exactly.
- **Team tables use the full panel width:** the big team badge column is gone. Each team now has one info strip above its
  table: small badge with rounds won, team name, Alive x / y, and "Rounds won n" on the right (no Σ score sum). The column header
  bar, rows, vote strip, spectators line and the title all share the same left and right edges.
- **Columns line up:** the header bar and the rows have exactly the same inner padding (`0 0.75rem 0 0.625rem`) and the
  list has no side padding, so Honor, Class, Player and every number sit exactly under their header.
- **Bottom bar:** Add battle buddy is removed. Buttons: **Favorite server** (heart), Settings, Disconnect, Exit game.
- **Favorite server:** not in favorites → red outline heart + "Favorite server"; click adds the server to the
  **launcher favorites of the signed-in account** (`game.addFavoriteServer(address)` → aao285.gg API, the same list the
  launcher server browser shows). Already in favorites → greyed button, filled grey heart, "In favorites", not clickable.
  The "Add to favorites" button on the Server info tab uses the same state. See PNG `16` and `17`.

## Distinctions: staff, U.S. Army verified, tournament winner, supporter

Like the special icons in the original Class column, players with a special status get an icon in front of their class
boxes (same box size, outline in the icon colour):

| Type | Icon | Colour | Shown as | Given by |
|---|---|---|---|---|
| `staff` | star | gold `#d9b134` | "AAO285 Staff" + role label (Founder, Moderator…) | AAO285 team |
| `army` | dog tag with star | silver `#d7dde2` | "U.S. Army verified" | staff, after manual proof check (never self-claimed) |
| `tournament` | trophy | gold `#e8bd68` | "Tournament winner · <event name>" | automatically when a tournament ends |
| `supporter` | diamond | blue `#9fc7d9` | "Supporter" | donation |

- **Row:** at most 2 icons, priority staff > army > tournament > supporter; tooltip with the full name and label.
- **Player card:** all distinctions as small labels under Honor (icon + name + label).
- **Spectators line:** the first icon.
- **Help tab:** legend for all four.
- Server admin stays the gold ADMIN tag (it is a per-server role, not a distinction).
- Own icons, not the official U.S. Army logo. See PNG `18`.

## Column order (latest)

Like the original: **✕ (dead) · Class · Honor + rank insignia · Player · Score · Goals · Leader · Enemy · KIA · ROE · Ping.**
Class (distinction icons, leader chevron, class letter, medic) comes first, Honor is right-aligned with the rank insignia
right next to it, then flag + name. `--cols` at the end of `f1-menu.css` has the exact widths (and the narrow version).

## Logo in the menu

The scoreboard header uses our AAO285 logo exactly as supplied: `assets/icons/aao285-logo.png` (256×256, transparent
corners), 2.75 rem (2.2 rem on short screens), soft drop shadow.

## Class cell and Weapon class structure (like the original)

- **Position icon on every player and every slot**, like the original: squad leader = 3 chevrons
  (`pos-squad-leader.svg`), fireteam leader = 2 chevrons (`pos-fireteam-leader.svg`), fireteam member = 1 chevron
  (`pos-member.svg`). Then the weapon class box (R / AR / S), then the medic cross.
- **Scoreboard Class cell** in this order: fireteam letter (A to D, empty for the squad leader), distinction icons (max 2),
  position icon, weapon class box, medic cross. Class column 8.6 rem (7.4 rem on narrow screens).
- **Spectators line:** same order as a table row: distinction icon (in place of the class), Honor, rank insignia, flag, name, ADMIN.
- **Weapon class tab:** header strip "Class · Player" like the original; each slot: position icon + weapon class box,
  then rank insignia, **country flag**, name, honor, then Select / Taken / Your slot. Fireteam letters A to D on the left.
- Data: each player needs `fireteam` ("SL", "A", "B", "C", "D") and `squadRole` ("SL", "FTL" or none) from the game.

## Full server: more players than fit (scrolling)

- Each team list scrolls **inside its own box**; the team strip and the column header strip stay fixed, only the rows move.
- Slim green scrollbar on the right of the list (space always reserved, so columns never jump); rows snap to whole rows.
- When rows are hidden below, a flat strip under the list says "▾ N more players below" (never on top of the numbers).
- Scrolling a list closes an open player card. Mouse wheel over a team scrolls that team only.
- Your own row is never forced to the top; the order stays the game's order (by score).
- Test: `prototype/index.html?many=1` (16 v 16). See PNG `19`, `20` and `png/resolutions/*-full-server.png`.

## Exact fit for every resolution (latest)

Tested and checked automatically (nothing off screen, tabs never overlap the server label, no wrapping buttons,
no clipped header labels or numbers, 8 v 8 fits without scrolling, every tab without inner scrolling) at:

- **4:3** 800×600, 1024×768, 1152×864, 1280×960, 1400×1050, 1440×1080, 1600×1200
- **5:4** 1280×1024
- **16:10** 1280×800, 1440×900, 1680×1050, 1920×1200
- **16:9** 1280×720, 1360×768, 1366×768, 1600×900, 1920×1080, 2560×1440

Scale: `html { font-size: clamp(12.6px, min(1.1111vw, 1.7778vh), 26px); }` (12.6 px at 800×600 and 1024×768,
16 px at 1440×900, 19.2 px at 1920×1080, 25.6 px at 2560×1440). Row height follows (17 px at 800×600 up to 45 px at 1440p).
Breakpoints: height ≤ 820 px, height ≤ 640 px, width ≤ 1100 px. Help switches to a 2-column legend on short screens.
Screenshots of Score with the card, Weapon class and Help at every resolution: `png/resolutions/`, overview in
`png/resolutions/_overview-all.png`.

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

Two panels side by side (Assault West red, Assault East blue): squad badge, name, "x / max players · n rounds won",
the map briefing in a scrollable well (same text the original shows), the member list (rank insignia, flag, name;
your own name in gold) and **a Join button that is always there**, like the original:

| Situation | Button |
|---|---|
| not on this team, room left | **Join Assault West / East** (green, primary) |
| on the other team | **Switch to Assault East / West** |
| you are on this team | **✓ Joined** (gold, disabled) + "Your team" tag in the header, gold panel outline |
| team full | **Team full** (disabled, red text) |

If the team you would join already has more players, a small note says the server may move you back to balance.
Under the panels: **Auto select** · hint · **Spectate**. Same actions as the original screen. Max players per team
comes from the server (sample: 14). See PNG `11-team`, `11b-team-not-joined`, `11c-team-other-full`.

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
Bottom: T Say · Y Team say hints, then Favorite server (heart, see above), Settings, Disconnect, Exit game (red text). Server label top right.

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
- [ ] Menu fills the screen with the original margins at 800×600, 1024×768, 1280×720, 1366×768, 1440×900, 1600×900, 1920×1080; nothing outside the screen; text readable at 800×600.
- [ ] Rows, panels and the player card are readable even without blur (nothing of the game or the rows behind shows through the card).
- [ ] All values are the same as the original menu showed for the same match.
- [ ] Player card flow works: open / close, Mute voice, Vote kick + strip, Report (collapsed until clicked) + sending.
- [ ] Green speaker live while talking, red MUTED chip for muted players.
- [ ] Weapon class: Select slot, Request medic class and Weapon loadout work as in the original.
- [ ] Team: Join, Auto select, Spectate work; Map shows the real map image, grid and objectives; Server info, Match stats and Help show the real server / match data.
- [ ] Texts from `strings.json`, English default, Polish works.
