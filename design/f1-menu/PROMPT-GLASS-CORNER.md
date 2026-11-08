# Prompt for ChatGPT Astra: glass version, tab bar in the top left corner

Replace `design/f1-menu/` in the repo with this updated folder (commit it), then paste:

---

We keep the glass version of the in-game F1 menu (blurred see-through panels, green bevel tabs and buttons) on branch `feat/f1-menu-green`. If you already switched to a flat style, revert that and use `design/f1-menu/prototype/f1-menu.css` as it is now. Changes compared to the glass version:

1. Tab bar glued to the top left corner of the screen (0 px margin), tabs side by side with a 1 px gap, square corners, like the original. The content panel starts right under it. See README section "Tab bar in the top left corner" and the last block of `f1-menu.css`.
2. No Σ score sum in the team strip (keep Alive and Rounds won).
3. Class cell like the original: fireteam letter (A to D, empty for the squad leader), distinction icons (max 2), position icon (squad leader 3 chevrons, fireteam leader 2, member 1, `assets/icons/pos-*.svg`), weapon class box, medic cross.
4. Weapon class tab: header strip "Class · Player"; every slot shows its position icon + weapon class box; occupied slots show rank insignia, country flag, name and honor.
5. Spectators line in the same order as a table row: distinction icon (class area), Honor, rank insignia, flag, name, ADMIN.

6. Full server: each team list scrolls inside its own box (team strip and column headers stay fixed), slim green scrollbar with reserved space, rows snap to whole rows, flat strip under the list "▾ N more players below" when rows are hidden, scrolling closes the player card. See README section "Full server" and screenshot 19 / 20; test with 16 v 16.

Compare with all screenshots in `design/f1-menu/png/`. Check 800×600, 1366×768 and 1920×1080, send screenshots, commit on the same branch.
