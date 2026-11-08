# Prompt for ChatGPT Astra: redo the classic Team select (F3)

Replace `design/f1-menu/` in the repo with this updated folder (commit it), then paste:

---

The Team (F3) tab you made on branch `feat/f1-menu-green` looks weak (too light, old scroll arrows, the header text is just a pink/white line, the Join button floats). Redo it exactly like `design/f1-menu/png/11-team.jpg`, `11b-team-not-joined.jpg`, `11c-team-other-full.jpg` and `png/resolutions/*-team.jpg`. Read README section "Team (F3), classic team select (latest)": it has the layout as screen fractions and all colours as RGBA 0 to 255, so it works in the engine GUI too. Code reference: `renderTeam()` in `prototype/f1-menu.js` and the "TEAM SELECT (classic, stacked like the original)" block in `prototype/f1-menu.css`.

1. West band on top, East band below, same height, filling the area; Auto select / hint / Spectate bar under them.
2. Each band: solid header strip with team colour badge (rounds won), team name, "x / max players", "n rounds won", gold "YOUR TEAM" tag + gold outline on your team.
3. Body: briefing left (dark box, readable text, scroll with wheel, no old arrow buttons), roster right (2 columns: rank, flag, name, honor, your name gold, "Open slot" for free places).
4. Under the roster: status text left and ONE Join button right: "✓ Joined" (gold, disabled) on your team, "Switch to …" on the other team, "Join …" when not on a team, "Team full" (disabled) when full, balance warning when it has more players.
5. Band background at menu opacity 0.75 (RGBA 30,48,41,191), not lighter.

Check at 800×600, 1280×1024 and 1920×1080, send screenshots, commit on the same branch.
