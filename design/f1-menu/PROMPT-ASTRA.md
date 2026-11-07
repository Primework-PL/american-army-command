# Prompts for ChatGPT Astra (in order)

Put this folder in the repo as `design/f1-menu/` (commit it). Then paste the prompts one at a time:
**Prompt 1 (F1 Score)** → test in game → **Prompt 2 (F2 Weapon class)** → test → **Prompt 3 (other tabs)**.
Send the next one only when the previous part works.

---

## Prompt 1: F1 Score

Task: restyle the in-game F1 menu of AAO285 (America's Army 2.8.5 in the browser), starting with **F1 Score only**, to the design in `design/f1-menu/`, in the original America's Army menu colors (dark green bevel, sage text, gold selection) on a blurred see-through panel. Keep the game logic and every value in the table exactly as it is today. Do not touch the other tabs yet.

Read first:
- `design/f1-menu/README.md` (color tokens, Score, player card, tab bar, bottom bar, rules, done checklist)
- `design/f1-menu/data-contract.md`
- PNGs `design/f1-menu/png/01` to `06`, `08`, `09`: the target look and the click flow
- `design/f1-menu/prototype/f1-menu.css` and `f1-menu.js`: working reference with exact values; game/API calls are stubs at the bottom of the JS
- `design/f1-menu/reference/original-scoreboard.png`: how it looks today

What to build in this step:
1. Shared green bevel style, the tab bar (all 7 tabs visible, Score selected; the other tabs keep their current screens for now) and the bottom bar.
2. Score table: same columns and values, green bevel header bars, rows in a dark well, gold local player row, team colors, spectators line.
3. Player card on click: avatar with flag, rank, Honor, ranked level ring, tracker Kills / Deaths / K/D, Mute voice / Vote kick / Report. Report form hidden until Report is clicked.
4. Mute voice really mutes (red MUTED chip in the table), green speaker while a player talks, Vote kick starts our existing vote + vote strip, Report sends to the aao285.gg API.

Rules: only the color tokens from the README; fonts and icons from `design/f1-menu/assets/`, no CDNs; nested blur rule from the README; texts from `strings.json` (English default, Polish second); never invent data, hide what is missing; 1024×768 must work.

Steps:
1. Find where the F1 menu (tab bar, scoreboard, bottom buttons) is rendered in our code and how its data gets there. Tell me the files, where voice mute, voice-talk events and vote kick live today, and your plan. Wait for my OK.
2. After my OK, build it, compare with the PNGs, list any difference you still see, and finish with the Score items of the README "Done when" checklist.
3. New branch `feat/f1-menu-green`, small commits. Do not push to main. Stop after Score and wait.

---

## Prompt 2: F2 Weapon class

F1 Score is done. Now restyle **F2 Weapon class** in the same green style, on the same branch `feat/f1-menu-green`.

Read: README section "Weapon class", PNGs `design/f1-menu/png/07` and `10`, the Weapon class part of `prototype/f1-menu.js` and `f1-menu.css`, `reference/original-weapon-class.png`.

Build: squad board stacked like the original (squad command, then fireteams A–D with big faded letters), each slot one line (leader chevron + class box, rank + name + honor or "Open slot", Select / Taken / Your slot / Marksman qual.), right column Unassigned table, Request medic class, Weapon loadout. Everything must work exactly as today (select slot, medic request, loadout set). Reuse the bevel style from step 1, no new colors.

Compare with PNGs 07 and 10, list differences, then stop and wait.

---

## Prompt 3: Team, Map, Server info, Match stats, Help

F1 and F2 are done. Now restyle the remaining tabs in the same green style, on the same branch, in this order: **F3 Team → F5 Map → Server info → Match stats → Help**.

Read: README sections for each tab, PNGs `design/f1-menu/png/11` to `15` (plus the `-1024x768` versions), the matching parts of `prototype/f1-menu.js` and `f1-menu.css`, `reference/original-*.png`.

Keep the real data and the same actions as today (Join, Auto select, Spectate, Copy address, Add to favorites). After each tab compare with its PNG and list differences. At the end go through the full README "Done when" checklist, each item done / not done and why.
