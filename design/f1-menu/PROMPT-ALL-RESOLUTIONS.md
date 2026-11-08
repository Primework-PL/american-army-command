# Prompt for ChatGPT Astra: exact fit at every resolution

Replace `design/f1-menu/` in the repo with this updated folder (commit it), then paste:

---

Make the in-game F1 menu on branch `feat/f1-menu-green` fit exactly at every resolution, like the prototype in `design/f1-menu/`. Read README section "Exact fit for every resolution" and use the current `prototype/f1-menu.css` (root font-size clamp up to 26px, Honor column width, the Help layout for short screens, breakpoints height ≤ 820, height ≤ 640, width ≤ 1100).

Test every tab in fullscreen at: 800×600, 1024×768, 1152×864, 1280×960, 1400×1050, 1440×1080, 1600×1200, 1280×1024, 1280×800, 1440×900, 1680×1050, 1920×1200, 1280×720, 1360×768, 1366×768, 1600×900, 1920×1080, 2560×1440.

At each one: nothing off screen, tabs never overlap the server label, bottom buttons in one row and not clipped, no clipped column header labels or numbers, 8 v 8 fits without scrolling, no tab needs inner scrolling, a full server (16 v 16) scrolls inside each team box. Compare with `png/resolutions/` (overview: `_overview-all.jpg`). Send me a table resolution × tab with OK / problem and screenshots of 800×600, 1280×1024, 1920×1080 and 2560×1440. Commit on the same branch.
