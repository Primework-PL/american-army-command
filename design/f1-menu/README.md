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
| `reference/original-*.jpg` | The original 2.8.5 menu: the colors were sampled from these. |
| `assets/` | Fonts (woff2), rank insignia, flags, role and voice icons. |

## Screens

| screenshot | What |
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
  The "Add to favorites" button on the Server info tab uses the same state. See screenshot `16` and `17`.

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
- Own icons, not the official U.S. Army logo. See screenshot `18`.

## Column order (latest)

Like the original: **✕ (dead) · Class · Honor + rank insignia · Player · Score · Goals · Leader · Enemy · KIA · ROE · Ping.**
Class (distinction icons, leader chevron, class letter, medic) comes first, Honor is right-aligned with the rank insignia
right next to it, then flag + name. `--cols` at the end of `f1-menu.css` has the exact widths (and the narrow version).

## Logo in the menu

The scoreboard header uses our AAO285 logo exactly as supplied: `assets/icons/aao285-logo.jpg` (256×256, transparent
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
- Test: `prototype/index.html?many=1` (16 v 16). See screenshot `19`, `20` and `png/resolutions/*-full-server.jpg`.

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
`png/resolutions/_overview-all.jpg`.

## See-through like the original (latest, overrides "readable without blur")

In the game the blur does not work over the game canvas, and the old values (panel 0.88 + list well 0.62) stacked up
to almost black. The menu must be a light green-grey tint with the game clearly visible behind it, like the original.

- One variable: `--menu-alpha` (0 = fully see-through, 1 = solid), **default 0.75** (chosen look). Panel `rgba(30,48,41,var(--menu-alpha))`,
  list well `rgba(8,16,13, menu-alpha × 0.45)`, rows `rgba(168,198,156,0.07 / 0.12)`, team tints West
  `rgba(160,32,48,0.42)` / East `rgba(70,70,180,0.42)` fading to 0.12, bottom bar `menu-alpha + 0.15`.
- Do not stack more dark layers than these. Never solid black.
- Text gets a 1 px dark shadow (`0 1px 1px rgba(0,0,0,0.85), 0 0 2px rgba(0,0,0,0.6)`) so it reads over bright game parts;
  secondary text is brighter (`#bcd0b2`, `#cfdcc6`). Team names `#ec6475` / `#9d9cf0`.
- Player card stays almost solid (0.97).
- Blur is optional, off by default. The prototype now shows the menu exactly like in the game (no blur);
  `index.html?blur=1` adds blur, `index.html?alpha=0.4` previews another opacity.
- Good idea: a "Menu opacity" slider in the game settings that sets `--menu-alpha` (0.3 to 0.9, default 0.75).
  Comparison: `png/opacity/menu-alpha-0.3 … 0.85.jpg`.

## Score column widths like the original (latest)

The number columns are spread out like the original scoreboard instead of squeezed to the right:
Player is not the biggest column any more; **Score, Goals, Leader, Enemy are wide** (1 fr each), **KIA, ROE, Ping narrow**
(0.55 / 0.6 / 0.7 fr), Player 2.4 fr. Numbers and their header labels are **centred** in their column.

`--cols: 1.125rem 8.6rem 2.9rem 1.625rem minmax(10rem, 2.4fr) repeat(4, minmax(3rem, 1fr)) minmax(2.4rem, 0.55fr) minmax(2.6rem, 0.6fr) minmax(2.8rem, 0.7fr)`
(narrow screens ≤ 1100 px: `1rem 7.4rem 2.7rem 1.5rem minmax(7.5rem, 2.2fr) repeat(4, minmax(2.6rem, 1fr)) minmax(2.1rem, 0.55fr) minmax(2.4rem, 0.6fr) minmax(2.4rem, 0.7fr)`).
Original proportions for reference: Player ~23 %, Score / Goals / Leader / Enemy ~9 to 10 % each, KIA ~4.5 %, ROE ~5 %, Ping ~6.5 %.

## Deathmatch mode (free for all)

Open the prototype with `index.html?mode=dm`. Screenshots in `png/deathmatch/`. Same look, sizes and opacity as the
team modes; checked at all 18 resolutions.

- **Tab bar:** Team (F3) becomes **Join (F3)**. Everything else stays.
- **Score:** header "Deathmatch | <map>", "First to N kills", time left. **One list with all players**, sorted by score.
  Strip above it: "Free for all · Players x / max · Alive n" and on the right "Leader <name> · kills / limit".
  Columns: **# (place, 1 gold, 2 silver, 3 bronze) · Class (distinctions + weapon class box, no fireteam, no position) ·
  Honor + rank · Player · Score · Kills (green) · Deaths · K/D (green / gold / red) · Streak · Ping**.
  Widths: `--dm-cols` in the CSS (Player 2.6fr, Score / Kills / Deaths 1fr, K/D 0.9fr, Streak / Ping 0.7fr).
  No team colours on the rows. Player card, mute, vote kick, report, voice icons, spectators and scrolling work the same.
  Player card avatar is neutral green (no team).
- **Weapon class:** no squads, no slots, no teams. Cards for each weapon class (Rifleman M16A2, Automatic rifleman
  M249 SAW, Sniper M24), with the kit, how many players use it, limits (e.g. Sniper max 3, needs Marksman qual.),
  **Select** / **✓ Selected** / Full. Right: **Join match** (or "✓ Joined" when you are in), **Spectate**, Weapon loadout.
  A new weapon is used on the next respawn.
- **Join (F3):** one panel "Deathmatch": players x / max, frag limit, rules, player list, **Join match** /
  "✓ Joined" / "Server full", and Spectate. No team choice.
- Game data / actions: `gameType = "Deathmatch"`, frag limit, max players, per player kills, deaths, streak (score as
  the server counts it); actions `joinMatch(weaponClass)`, `selectWeaponClass(cls)`, `spectate()`.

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

## Team (F3), classic team select (latest)

Stacked like the original: **Assault West band on top, Assault East band below, Auto select / Spectate bar under them.**
Each band (same height, together they fill the content area):

1. **Header strip** (solid `#1e3530`, 1 px bottom line `#3f5f52`): square badge in team colour with rounds won
   (`#9b2232` / `#3a3a9a`), team name in team colour, "8 / 10 players", "3 rounds won", and on your team a gold
   "YOUR TEAM" tag on the right; your band also gets a 2 px gold outline.
2. **Body, two columns:** left 64 % = mission briefing in a dark scrollable box (`rgba(6,10,9,0.45)`, text `#dbe6d3`,
   headings white bold); right 36 % = roster (2 columns of players: rank insignia, flag, name, honor; your name in gold;
   free places shown as "Open slot") and under it a status line + **one Join button**:

| Situation | Status text (left) | Button (right) |
|---|---|---|
| you are on this team | "You are on this team" (gold) | **✓ Joined** (gold, disabled) |
| you are on the other team | "N free slots" | **Switch to Assault West/East** (green primary) |
| not on a team yet | "N free slots" | **Join Assault West/East** |
| team has more players | "More players than the other team. The server may balance you back." (gold) | Join / Switch |
| team full | "Team full (8 / 8)" (red) | **Team full** (disabled) |

No old scroll arrows: the briefing and the roster scroll with the mouse wheel and a slim green scrollbar.

### Engine layout (for an in-engine UnrealScript GUI), measured at 1920×1080, fractions of the screen

| Element | Left | Top | Width | Height |
|---|---|---|---|---|
| West band | 0.0075 | 0.0524 | 0.9850 | 0.3911 |
| East band | 0.0075 | 0.4542 | 0.9850 | 0.3911 |
| Header strip (inside each band, top) | band left | band top | band width | 0.0462 |
| Briefing box (West) | 0.0150 | 0.1120 | 0.6125 | 0.3183 |
| Roster (West) | 0.6350 | 0.1120 | 0.3500 | 0.2632 |
| Join button (West) | 0.8550 | 0.3840 | 0.1300 | 0.0462 |
| East: same as West, + 0.4018 on Top | | | | |
| Bottom bar (Auto select / Spectate) | 0.0075 | 0.8560 | 0.9850 | 0.0622 |
| Auto select | 0.0150 | 0.8649 | 0.1062 | 0.0444 |
| Spectate | 0.8788 | 0.8649 | 0.1062 | 0.0444 |

Colours as RGBA 0 to 255 for the engine: band background `30,48,41,191` (0.75), header strip `30,53,48,255`,
briefing box `6,10,9,115`, roster row `168,198,156,31`, your row `217,177,52,41` + gold line `217,177,52,140`,
West `236,100,117` text / `155,34,50` badge, East `157,156,240` text / `58,58,154` badge, primary button face `42,81,65,255`,
Joined button `217,177,52,41` with text `217,177,52`. Text: cream `243,236,217`, body `219,230,211`, labels `207,220,198`.
Fonts: any bold condensed for headers and buttons; text size about 1.7 % of screen height for the briefing.

## Map, Server info, Match stats, Help: one look (latest)

Every panel on these tabs starts with the same **solid header strip** as the Team bands: `#1e3530` (`30,53,48,255`),
1px bottom line `#3f5f52` (`63,95,82,255`), title in bold condensed caps `#d6e6cc`, optional sub-title / hint on the right.
Sub-sections inside a panel use a gold caps label with a thin `#3f5f52` line after it (`.sec`).
Panels keep the 0.75 see-through like all other tabs. No inner scrolling at any of the 18 resolutions (checked).

## Map (F5)

Header strip: map name + "Overhead map" + callout hint on the right. Overhead map image in a thin bevel frame with the
game's grid numbers (top 10–70, left 130–70), objective pins A / B in team colors. Right panel: header "Objectives" (count),
objective cards (key, title, state: held by team / Contested in gold), then Tour and Your position as sub-sections.

## Server info (NEW top part: AAO285 banner, our idea, Discord, useful links)

Two panels stacked:

1. **About AAO285** (top, auto height): our banner `assets/img/aao285-banner.jpg` (1360×480, logo + FREE TO PLAY +
   Windows / macOS / Linux, exactly like aao285.gg) on the left; in the middle the title "America's Army 2.8.5, alive again",
   two short lines about our idea (`about_p1`, `about_p2` in `strings.json`) and two buttons: **Join our Discord**
   (Discord blurple `#5865F2`, Discord logo) and **Open aao285.gg**; on the right **Useful links** (Website, Tracker and
   rankings, Server browser, Downloads, Host your own server, Rules of conduct, Contact the team).
   Every button / link opens the URL in the player's **system browser** (`game.openUrl(url)`), the game keeps running.
   On narrow screens (≤1100 px wide) the links go in 3 columns under the banner and the second idea line is hidden.
2. **This server** (fills the rest, scrolls only if a server has very long rules): header strip with flag, server name in
   gold, address, **Copy address**, **Add to favorites**; MOTD; tiles Map, Round, Time left, Assault West x/max (red),
   Assault East x/max (blue); Server rules and Server details lists (ADMIN tag for admins online, Discord row clickable).

Links (in `prototype/data.js`, `AAO_LINKS`):

| Button | URL |
|---|---|
| Join our Discord | https://discord.gg/seBRugCdmt |
| Open aao285.gg / Website | https://aao285.gg/ |
| Tracker and rankings | https://aao285.gg/tracker/ |
| Server browser | https://aao285.gg/servers/ |
| Downloads | https://aao285.gg/downloads/ |
| Host your own server | https://aao285.gg/host |
| Rules of conduct | https://aao285.gg/rules/ |
| Contact the team | mailto:admin@aao285.gg |

Keep the URLs in one config (not hard coded in the GUI) so we can change the Discord invite without a game update.

## Match stats

Header strip: "Current match stats" + your name in gold, reset hint on the right. Tiles Time played (alive), Rounds
(survived and won / lost), Objectives captured (deaths while capturing), Grenades thrown / hit. NEW row **Your score this
map**: Score (gold), Goals, Leader, Enemy, KIA, ROE (red when negative), Honor, the same numbers as your Score row.
Accuracy table with the bevel header: Weapon group, Fired, Hit (green), bar + % (gold); weapons not used are dimmed with "-".

## Help

Four panels with header strips: Scoreboard columns, Icons, Ranks (aao285.gg), Keys. Same content as before.
On short screens (≤820 px high) Scoreboard columns and Icons go in two columns so everything fits without scrolling.

## Tab bar and bottom bar

Tabs are bevel buttons in one strip, selected tab = lighter green + gold text, with the key (F1, F2, F3, F5).
Bottom: T Say · Y Team say hints, then Favorite server (heart, see above), Settings, Disconnect, Exit game (red text). Server label top right.

## Compact mode

Height ≤ 800 px or width ≤ 1100 px (1024×768 minimum): rows 24 px, smaller tabs, badges and buttons; Weapon class keeps
two columns. See screenshot 08–10.

## Do not

- Do not change the table values, columns or the game logic.
- Do not use other colors than the tokens above (no blue launcher glass, no new accent colors).
- No extra buttons in the player card. Report form only after Report is clicked.
- Do not invent data; hide what is missing (see `data-contract.md`). No external CDNs.

## Done when

- [ ] Every tab (Score, Weapon class, Team, Map, Server info, Match stats, Help), the tab bar and the bottom bar look like the screenshots side by side (1440×900 and 1024×768).
- [ ] Menu fills the screen with the original margins at 800×600, 1024×768, 1280×720, 1366×768, 1440×900, 1600×900, 1920×1080; nothing outside the screen; text readable at 800×600.
- [ ] Rows, panels and the player card are readable even without blur (nothing of the game or the rows behind shows through the card).
- [ ] All values are the same as the original menu showed for the same match.
- [ ] Player card flow works: open / close, Mute voice, Vote kick + strip, Report (collapsed until clicked) + sending.
- [ ] Green speaker live while talking, red MUTED chip for muted players.
- [ ] Weapon class: Select slot, Request medic class and Weapon loadout work as in the original.
- [ ] Team: Join, Auto select, Spectate work; Map shows the real map image, grid and objectives; Server info, Match stats and Help show the real server / match data.
- [ ] Texts from `strings.json`, English default, Polish works.
