# Prompt for ChatGPT Astra: distinctions (staff, U.S. Army, tournament winner, supporter)

Replace `design/f1-menu/` in the repo with this updated folder (commit it), then paste:

---

Add player distinctions to the in-game F1 menu on branch `feat/f1-menu-green`, like the special icons in the original Class column. Read README section "Distinctions", `data-contract.md` section "Distinctions", the `DIST` / `distList` / `distIcon` code and the Class column width in `prototype/f1-menu.js` / `f1-menu.css`, and compare with `png/01`, `png/18` and `png/15-help.jpg`.

Do this:
1. Data: each player gets `distinctions: [{ type, label? }]` from our aao285.gg account API: `staff` (label = Founder / Moderator…), `army` (U.S. Army verified, set only by staff after checking proof), `tournament` (label = event name, added automatically when a tournament ends), `supporter` (donation). Add what is missing in the API and in the account/admin side so staff can set staff, army and supporter.
2. Scoreboard row: up to 2 icons in front of the class boxes (priority staff > army > tournament > supporter), same box size, outline in the icon colour, tooltip with name + label. Widen the Class column as in the CSS.
3. Player card: all distinctions as small labels under Honor.
4. Spectators line: first icon. Help tab: legend for all four. Server admin stays the gold ADMIN tag.
5. Use the icons from the prototype (our own SVGs), not the official U.S. Army logo.

Check at 800×600 and 1920×1080 that the Class column fits 2 icons + leader chevron + class letter + medic cross without wrapping. Send screenshots. Commit on the same branch.
