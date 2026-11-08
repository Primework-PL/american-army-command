# Prompt for ChatGPT Astra: score columns spread like the original

Replace `design/f1-menu/` in the repo with this updated folder (commit it), then paste:

---

In the in-game scoreboard on branch `feat/f1-menu-green`, the number columns (Score, Goals, Leader, Enemy, KIA, ROE, Ping) are too close together. Spread them like the original: README section "Score column widths like the original" and the last block of `design/f1-menu/prototype/f1-menu.css`.

1. Use the new `--cols` for the header strip and the rows (normal and the max-width 1100px version): Player 2.4fr, Score / Goals / Leader / Enemy 1fr each (wide), KIA 0.55fr, ROE 0.6fr, Ping 0.7fr (narrow), with the min widths from the CSS.
2. Centre the numbers and their header labels in each number column (Honor stays right-aligned next to the rank insignia).
3. Same widths in both team tables so the columns line up.

Compare with `design/f1-menu/png/01-score.jpg` and `png/resolutions/`. Check 800×600, 1366×768 and 1920×1080, send screenshots, commit on the same branch.
