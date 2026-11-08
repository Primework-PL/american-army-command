# Prompt for ChatGPT Astra: F1 menu for Deathmatch

Replace `design/f1-menu/` in the repo with this updated folder (commit it), then paste:

---

Add a Deathmatch (free for all) version of the in-game F1 menu on branch `feat/f1-menu-green`. Read README section "Deathmatch mode (free for all)", the DEATHMATCH code in `design/f1-menu/prototype/f1-menu.js` (`dmHtml`, `dmRowHtml`, `renderWCDM`, `renderJoinDM`) and the DEATHMATCH block in `f1-menu.css`. Open `prototype/index.html?mode=dm` to see it working, and compare with `png/deathmatch/`.

When the server runs Deathmatch:
1. Score: one list with all players sorted by score, columns # (place, top 3 gold/silver/bronze), Class (distinctions + weapon class), Honor + rank, Player, Score, Kills, Deaths, K/D, Streak, Ping, widths from `--dm-cols`. Strip above: Free for all, Players x / max, Alive, Leader with kills / frag limit. Header: Deathmatch | map, first to N kills, time left. No team colours. Player card, mute, vote kick, report, voice, spectators and scrolling stay the same.
2. Weapon class: no squads, slots or teams. Weapon class cards (Rifleman, Automatic rifleman, Sniper with its limit and qualification) with Select / Selected / Full, plus Join match / Joined, Spectate and Weapon loadout. The new weapon is used on the next respawn.
3. Team tab becomes "Join (F3)": one Deathmatch panel with players, frag limit, rules, player list and Join match / Joined / Server full, plus Spectate.
4. Data from the game: game type, frag limit, max players, kills, deaths, streak per player; actions join match with the chosen weapon class, select weapon class, spectate. Team modes stay exactly as they are.

Check at 800×600, 1280×1024, 1920×1080 and 2560×1440, send screenshots of Score, Weapon class and Join, commit on the same branch.
