# Prompt for ChatGPT Astra: see-through menu at opacity 0.75, all tabs

Replace `design/f1-menu/` in the repo with this updated folder (commit it), then paste:

---

In the game the F1 menu panel is now almost black. It must be see-through like the original, with the opacity we chose: 0.75. The blur does not work over our game canvas, and the dark layers stacked up. Fix it on branch `feat/f1-menu-green` for EVERY tab (Score, Weapon class, Team, Map, Server info, Match stats, Help), the tab bar and the bottom bar, using README section "See-through like the original" and the "SEE-THROUGH LIKE THE ORIGINAL" block plus the last lines at the end of `design/f1-menu/prototype/f1-menu.css`.

1. One CSS variable `--menu-alpha`, default 0.75, used by every panel: panel `rgba(30,48,41,var(--menu-alpha))`, list well `rgba(8,16,13, calc(var(--menu-alpha) * 0.45))`, rows and team tints exactly as in the CSS, bottom bar `menu-alpha + 0.15`. Remove any other dark background layers (no solid black anywhere, check every parent element of the panels).
2. Text shadow `0 1px 1px rgba(0,0,0,0.85), 0 0 2px rgba(0,0,0,0.6)` on panel, bottom bar and server label text; brighter secondary text and labels as in the CSS. Player card stays almost solid.
3. Turn off backdrop-filter in the game build (it does not work there).
4. Add a "Menu opacity" slider (0.3 to 0.9, default 0.75) in our game settings that sets `--menu-alpha` and is saved.

Compare every tab in the game with `design/f1-menu/png/` (rendered without blur at 0.75, like in the game) and `png/opacity/`. Send me screenshots of all 7 tabs at 1920×1080 and of Score at 800×600. Commit on the same branch.
