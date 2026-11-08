# Prompt for ChatGPT Astra: Map, Server info, Match stats, Help

Replace `design/f1-menu/` in the repo with this folder (commit it), then paste:

---

Task: restyle the last four tabs of the in-game F1 menu, **Map (F5), Server info, Match stats, Help**, to the design in
`design/f1-menu/`, and add the new **About AAO285** block (banner, our idea, Discord button, useful links) at the top of
Server info. Same branch `feat/f1-menu-green`. Do not change Score, Weapon class or Team.

Read first:
- `design/f1-menu/README.md` sections "Map, Server info, Match stats, Help: one look", "Map (F5)", "Server info",
  "Match stats", "Help", and "See-through like the original" (0.75 for every panel)
- `design/f1-menu/data-contract.md` (Server info + Match stats lines, new `openUrl`)
- PNGs: `png/12-map`, `13-server-info`, `14-match-stats`, `15-help` (+ `-1024x768`), `17-server-info-favorite-added`,
  and `png/resolutions/*-info.jpg`, `*-map.jpg`, `*-stats.jpg` (800×600 up to 2560×1440)
- `prototype/f1-menu.js` (`renderMap`, `renderInfo`, `renderStats`, `renderHelp`, `game.openUrl` stub) and the last
  blocks of `prototype/f1-menu.css` ("MAP / SERVER INFO / MATCH STATS / HELP" and "Server info"); `strings.json` new keys
  `about_*`, `links_title`, `link_*`, `map_*`, `stats_your_score`
- banner image: `design/f1-menu/assets/img/aao285-banner.jpg`

Build:
1. Every panel on these 4 tabs starts with the same solid header strip as the Team bands (`30,53,48,255`, 1px line
   `63,95,82,255`, title `214,230,204`). Sub-sections use the gold caps label with a thin line. Panels stay see-through 0.75.
2. Server info, top panel "About AAO285": banner left, title + 2 idea lines + **Join our Discord** (Discord blurple,
   Discord logo) + **Open aao285.gg** in the middle, **Useful links** list on the right. Each one opens the URL in the
   player's system browser (no in-game browser), the game keeps running. URLs from one config file, not hard coded:
   Discord https://discord.gg/seBRugCdmt, https://aao285.gg/, /tracker/, /servers/, /downloads/, /host, /rules/,
   mailto:admin@aao285.gg. On screens ≤1100 px wide the links go in 3 columns under the banner (see 800×600 PNG).
3. Server info, bottom panel "This server": header strip with flag, name in gold, address, Copy address, Add to
   favorites (heart, grey when already added); MOTD; 5 tiles; Server rules and Server details lists (Discord row clickable).
4. Map: header strip with map name, "Overhead map", callout hint; Objectives panel with its own strip.
5. Match stats: header strip with your name in gold; new row "Your score this map" (Score, Goals, Leader, Enemy, KIA,
   ROE red when negative, Honor) from your own scoreboard row; unused weapons dimmed with "-".
6. Help: header strips on its 4 panels, content unchanged.

Rules: real data only, hide what is missing; texts from `strings.json`; no new colors except the Discord blurple
`#5865F2`; nothing may need inner scrolling at 800×600, 1024×768, 1280×1024, 1280×720, 1920×1080, 2560×1440.

Steps:
1. Tell me how you will open a URL in the system browser from the game (which call / file), and your plan. Wait for my OK.
2. Build it tab by tab (Server info first), compare each tab with its PNG at 1920×1080 and 800×600, list differences.
3. Small commits, no push to main. Stop and wait when done.
