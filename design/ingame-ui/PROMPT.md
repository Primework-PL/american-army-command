# Prompt to paste into Claude Code

Unzip this folder into the repo as `design/ingame-ui/`, then paste:

---

Task: restyle the in-game F1 menu (scoreboard + Weapon class, Team, Map, Server info, Match stats, Help tabs) of AAO285 to the new design in `design/ingame-ui/`.

1. Read `design/ingame-ui/README.md` and `design/ingame-ui/data-contract.md` fully. The PNGs in `design/ingame-ui/png/` are the target look, `design/ingame-ui/screens/*.html` show exact sizes/colors/spacing, `reference/before/` shows the current original screens.
2. Before writing code, find how the in-game menu is drawn today in this repo (UnrealScript GUI pages, our WASM/JS layer, any existing overlay). Report: where the scoreboard, weapon class and team select code lives, how their data gets there, and whether a DOM overlay above the game canvas is feasible (README section 6, option A) or we must restyle in-engine (option B). Then give me a short plan with the files you will touch and wait for my OK.
3. After my OK, implement screen by screen, starting with the scoreboard (normal + compact 1024×768), then the player quick-view, then Weapon class, Team, Map, Server info, Match stats, Help.
4. Rules: keep game logic, scoring and the values shown unchanged; use `tokens.css`, the local fonts and the SVG assets from the folder; strings from `strings.json` (English default, Polish second); hide rank/flag/clan tag when the data is missing, never invent values; no chat input in the menu (T / Y in game); no role names next to class symbols; no Summary/West/East/Spectators sub-tabs; no external CDNs.
5. After each screen, take screenshots at 1680×1050 and 1024×768 and compare them with the PNGs; list any differences and fix them. Finish with the acceptance checklist in README section 8, marking each item done or not and why.
6. Commit on a new branch `feat/ingame-ui`, small commits per screen. Do not push to main.
