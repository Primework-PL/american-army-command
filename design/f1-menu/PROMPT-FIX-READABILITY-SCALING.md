# Prompt for ChatGPT Astra: fix readability and scaling of the F1 menu

Replace `design/f1-menu/` in the repo with this updated folder (commit it), then paste:

---

Fix the in-game F1 menu we built on branch `feat/f1-menu-green`. Two problems in the game right now: (1) everything blends together, the game and the rows show through the panels and through the player card, and (2) it does not fit the screen at every resolution.

Read first: `design/f1-menu/README.md` section "Full screen, every resolution (800×600 to 1920×1080), readable without blur", the updated `design/f1-menu/prototype/f1-menu.css` and `f1-menu.js` (function `placeCard()`), and the screenshots in `design/f1-menu/png/resolutions/`.

Do this:
1. Surfaces: use the new values from `f1-menu.css` `:root` (panel 0.88, well 0.62, stronger team row tints, numbers #c9dcc0, player card 0.97). Everything must be readable without backdrop-filter, because the blur does not work over our game canvas.
2. Full screen like the original: the content panel fills the whole space between the tab bar and the bottom bar with the small margins from the CSS; no centered box, no max-width. Team tables share the height, rows keep their height, lists scroll inside their box if a team has more players.
3. Scaling: switch all sizes to rem and set `html { font-size: clamp(12.6px, min(1.1111vw, 1.7778vh), 20px); }`, plus the 3 breakpoints from the README (height ≤ 820, height ≤ 640, width ≤ 1100). Only 1 to 3 px borders stay in px.
4. Player card: `position: fixed`, placed next to the clicked row with `placeCard()` (below if it fits, otherwise above, always on screen), so the scrolling list never cuts it.
5. Apply the same to every tab (Score, Weapon class, Team, Map, Server info, Match stats, Help), the tab bar and the bottom bar.

Check in the game window at 800×600, 1024×768, 1280×720, 1366×768, 1440×900, 1600×900 and 1920×1080 (fullscreen): compare with `png/resolutions/`, nothing may go outside the screen, text must be readable at 800×600, and the card must never show rows through it. Send me screenshots at 800×600, 1366×768 and 1920×1080 with a player card open. Commit on the same branch.
