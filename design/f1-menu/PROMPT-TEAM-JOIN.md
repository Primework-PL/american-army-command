# Prompt for ChatGPT Astra: Team tab with Join always visible

Replace `design/f1-menu/` in the repo with this updated folder (commit it), then paste:

---

In the in-game F1 menu on branch `feat/f1-menu-green`, fix the Team (F3) tab: right now there is no Join button. Build it like `design/f1-menu/` README section "Team (F3)", `renderTeam()` in `prototype/f1-menu.js` and the "Team tab" block in `prototype/f1-menu.css`. Compare with screenshot `11-team`, `11b-team-not-joined`, `11c-team-other-full`.

1. Each team panel always has a Join button at the bottom right: "Join Assault West/East" when you can join, "Switch to …" when you are on the other team, gold disabled "✓ Joined" on your own team (plus a "Your team" tag and gold outline), disabled "Team full" when it is full. Clicking calls the same join command the original menu uses.
2. Header: "x / max players · n rounds won", max from the server. Member list with rank insignia, flag and name, your name in gold.
3. Note under the panel when joining would unbalance the teams.
4. Auto select and Spectate under the panels work as today.

Check at 800×600, 1280×1024 and 1920×1080, send screenshots, commit on the same branch.
