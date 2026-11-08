# Prompt for ChatGPT Astra: alignment + favorite server

Replace `design/f1-menu/` in the repo with this updated folder (commit it), then paste:

---

Update the in-game F1 menu on branch `feat/f1-menu-green` to the latest design in `design/f1-menu/`. Read README section "Alignment, team strip, favorite server (latest changes)", the updated `prototype/f1-menu.css` (end of file), `prototype/f1-menu.js` (`teamHtml`, `renderFav`) and compare with `png/01`, `png/02`, `png/16`, `png/17` and `png/resolutions/`.

Do this:
1. Same left/right edge for the tab bar, the content panel and the bottom bar (T Say / Y Team say): one variable `--edge-x`, so all three line up exactly.
2. Remove the big team badge column. Put one info strip above each team table (small badge with rounds won, team name, Alive, Σ score, "Rounds won" on the right) and let the table use the full panel width, same edges as the title, vote strip and spectators line.
3. Make the columns line up: the header bar and the rows get exactly the same inner padding, the list has no side padding.
4. Bottom bar: remove Add battle buddy. Keep Favorite server (heart), Settings, Disconnect, Exit game.
5. Favorite server: if the server is not in the signed-in player's launcher favorites show the red outline heart + "Favorite server"; clicking adds it to the launcher favorites (same list the launcher server browser shows, via our aao285.gg API). If it is already there, show the greyed button with a filled grey heart "In favorites", not clickable. Use the same state for "Add to favorites" on the Server info tab. Hide the button when not signed in.

Check at 800×600, 1366×768 and 1920×1080 that all edges line up and every value sits under its column header; send me those 3 screenshots. Commit on the same branch.
