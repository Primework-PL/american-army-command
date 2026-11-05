# AAO285: scoreboard player card + voice indicators

Scope of this task, and nothing else:

1. **Clicking a player in the scoreboard (F1)** opens a small player card next to the row.
2. **Voice indicators in the table**: green speaker while a player talks, red MUTED chip when you muted them.

Everything else in the scoreboard (columns, values, layout, team badges) stays as it is in the game today.
The scoreboard in the prototype is only there so you can see the card in place.

## Files

| Path | What it is |
|---|---|
| `png/01…09` | The flow, step by step (2× retina). Match these. |
| `prototype/index.html` | Working reference: open it in a browser and click players. No build, no server needed. |
| `prototype/player-card.css` | Reference CSS: exact colors, sizes, glass, states, compact mode. |
| `prototype/player-card.js` | Reference logic: open/close, mute, vote kick, report, voice. Game/API stubs at the bottom. |
| `prototype/data.js` | Sample data in the shape the card needs. |
| `data-contract.md` | Which data comes from the game and which from the aao285.gg API. |
| `strings.json` | All texts, English (default) and Polish. |
| `reference/original-*.png` | How the original 2.8.5 scoreboard looks now. |
| `assets/` | Fonts (woff2), rank insignia, flags, role icons, voice icons (`voice-speaking.svg`, `voice-muted.svg`). |

## The flow (see the PNGs in order)

| PNG | Step |
|---|---|
| `01-table-no-card` | Scoreboard, no card. Green speakers next to the names of players who are talking right now. |
| `02-click-player-card-open` | Click a row → the row gets a white outline and the card opens under it. |
| `03-report-clicked-form-expands` | Click **Report** → the report form slides open inside the card (it is hidden until then). |
| `04-report-reason-picked` | Pick one or more reasons → "Send report" becomes active. |
| `05-report-sent` | Send → the button changes to "Reported" and a thank-you line shows. |
| `06-mute-voice-muted` | Click **Mute voice** → button turns red "Muted", red MUTED chip right of the name in the table. |
| `07-vote-kick-started` | Click **Vote kick** → the server vote starts; a vote strip appears under the scoreboard header. |
| `08`, `09` | Same card at 1024×768 (compact mode). |

## Player card spec

- **Open / close**: click a row to open; click the same row, press Esc, or click outside to close. Only one card at a time.
  Esc first closes the report form if it is open, then the card.
- **Position**: anchored to the clicked row, 150 px from the left of the team table (120 px compact), width 432 px.
  Opens downwards if it fits below the row, otherwise upwards. Never outside the screen.
- **Look**: glass `rgba(18,20,23,0.72)` + `backdrop-filter: blur(28px) saturate(140%)`, radius 16, 1 px inner outline
  `rgba(255,255,255,0.12)`, shadow `0 24px 60px rgba(0,0,0,0.55)`. The rows behind the card must look blurred.
  **Nested blur rule**: an element with `backdrop-filter` cannot blur through a parent that also has `backdrop-filter`.
  Put the scoreboard panel's glass on a `::before` layer (see `.sb::before` in the CSS), not on the panel itself.
- **Header**: avatar 60×60 (team color, first letter of the name, or the player's avatar image when available) with the
  **country flag in the bottom-right corner** (24×16, 2 px dark outline, country name only as tooltip);
  name (clan tag + name, Barlow Condensed 24 px) + ADMIN tag; rank insignia + rank name; "Honor N" (blue).
  **Top-right corner**: "RANKED / LEVEL N" next to a 46 px ring with the level number, the ring fills toward the next level.
  No team name, no country text.
- **Tracker · all time** (from aao285.gg): 3 tiles Kills, Deaths, K/D (green).
- **Buttons** (hidden on your own card): Mute voice · Vote kick · Report.
  - **Mute voice**: mutes that player's voice for you only. Muted: red button "Muted" with the crossed speaker; click again to unmute.
  - **Vote kick**: starts the game's existing kick vote for that player. One vote at a time: on the target the button shows
    "Vote running" (disabled), on other players it is disabled with a tooltip.
  - **Report**: toggles the report form **inside the card, collapsed by default**. Reasons (multi-select):
    Cheating, Teamkilling, Voice / chat, Griefing, Offensive name, Other. Cancel / Send report (disabled
    "Pick a reason" until one is picked). Sent with server, map, round, time, reporter and a scoreboard snapshot.
    After sending: "Reported" (disabled) + "Report sent. Thank you, admins will review it." One report per player per match.

## Voice indicators in the table

- Slot right of the name (after the ADMIN / YOU tags).
- **Speaking**: green speaker `#a3bf6b` with a soft pulsing glow, live while the player transmits voice; gone when they stop.
- **Muted by you**: red chip (crossed speaker + "MUTED", `#f07a74` on `rgba(240,122,116,0.14)`). Overrides speaking.

## Vote kick strip

Under the scoreboard header while a vote runs: "VOTE KICK" (red) · target · "started by X" · yes/no bar toward the needed
count · "N yes · N no · N needed" · countdown · Yes / No buttons (your choice stays highlighted). Hidden when no vote runs.
The game's own HUD vote prompt, if any, stays as it is.

## Fonts and colors (same as aao285.gg and the launcher)

Barlow Condensed (names, labels, buttons, uppercase) · Inter (text) · IBM Plex Mono (all numbers).
Honor `#6fa8dc` · K/D and speaking `#a3bf6b` · gold text `#e8bd68` · red `#f07a74` · labels `#9aa3ad` · text `#e9ecef`.
Level ring colors: 1 `#9aa3ad`, 2–3 `#a3bf6b`, 4–7 `#e8bd68`, 8–9 `#e0874a`, 10 `#f07a74`.

## Compact mode

Height ≤ 800 px or width ≤ 1100 px (1024×768 is the minimum): rows 24 px, smaller badges, card left offset 120 px.
The card keeps its size. See PNG 08 / 09.

## Do not

- Do not change scoreboard values, columns or game logic.
- Do not add other buttons to the card (no Jacket, Battle buddy, Message, admin actions, commendations).
- Do not show the report form before Report is clicked.
- Do not invent data: if tracker / rank / country data is missing, hide that element (see `data-contract.md`).
- No external CDNs; ship the fonts and icons from `assets/`.

## Done when

- [ ] Clicking a row opens the card exactly like PNG 02, in place, and it closes on row click / Esc / outside click.
- [ ] Rows behind the card are blurred, not just darkened.
- [ ] Report form is hidden until Report is clicked, then slides open (PNG 03–05) and really sends.
- [ ] Mute voice really mutes and shows the red states (PNG 06); unmute works.
- [ ] Vote kick starts the real server vote and shows the strip with live counts (PNG 07).
- [ ] Green speaker appears live next to talking players and never next to muted ones.
- [ ] Works at 1024×768 (PNG 08–09) and at 1920×1080 without overlapping the screen edge.
- [ ] Texts from `strings.json`, English default, Polish works.
