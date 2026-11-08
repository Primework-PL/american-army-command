# Data for the F1 menu (all tabs)

See `prototype/data.js` for a full sample in this shape.

## From the game (already exists, the original scoreboard has it)

| Field | Used for |
|---|---|
| id, name, team | row, card title, avatar color |
| honor, squadRole, weaponClass, isMedic, isDead, score, goals, leader, enemy, kia, roe, ping | the row (unchanged) |
| isAdmin, isLocalPlayer | ADMIN / YOU tags; no action buttons on your own card |
| isSpeaking | green speaker, live (voice transmit start / stop) |
| vote { targetId, targetName, startedBy, yes, no, needed, secondsLeft, myVote } | vote kick strip, Vote kick button state |

## From the aao285.gg API (NEW)

| Field | Used for | Missing → |
|---|---|---|
| clanTag | muted prefix before the name | nothing |
| country { code, name } | flag in the row and on the avatar (tooltip = name) | no flag |
| rank { key, name } | insignia + rank name (`assets/ranks/<key>.svg`) | hide insignia |
| avatarUrl | avatar image (optional) | first letter on team color |
| tracker { kills, deaths, kd, rankedLevel 1–10 or null, levelProgress 0–1 } | tiles + level ring | hide tracker tiles and level badge; rankedLevel null → empty ring, "-", "Unranked" |

Fetch the tracker data when the card opens, cache per player for the match, show "-" while loading.
Use the LEVEL the tracker already shows in its Ranked table. Proposal only if the API returns just ELO:
level 1 < 801, 2 801, 3 951, 4 1101, 5 1251, 6 1401, 7 1551, 8 1701, 9 1851, 10 2001+.

## Actions

| Action | Call |
|---|---|
| Mute voice / unmute | the game's existing voice mute for that player (local, this client only, kept for the match) |
| Vote kick | the game's existing call to start a kick vote |
| Yes / No in the strip | the game's existing vote call |
| Send report | NEW `POST` to the aao285.gg API: `{ target, reasons[], server, address, map, round, time, reporter, scoreboard[] }`; one report per target per match |

Reasons keys: `cheat`, `tk`, `voice`, `grief`, `name`, `other`.

## Weapon class (all from the game, unchanged)

Squad layout of your team: units (squad command + fireteams A–D), each slot `{ id, lead: SL|FTL|null, cls: R|AR|S, role, player|null, needsQual?, qualified? }`,
your current slot, unassigned players `{ name, honor, score, time, country, rank }`, Request medic class (bool), Weapon loadout set (1–5).
Actions: select slot, request medic, set loadout: the same calls the original screen uses. See `SAMPLE_SQUAD` in `prototype/data.js`.

## Team, Map, Server info, Match stats, Help (all from the game / server, as the original screens show today)

- Team: per team name, players x / max, rounds won, briefing text of the map, member names, your team, join allowed.
  Actions: join team, auto select, spectate (the original calls). See `SAMPLE_BRIEFING` in `prototype/data.js`.
- Map: overhead image of the current map, grid numbers, objectives `{ key, team, title, state, x%, y% }`, tour text.
- Server info: name, address, country, MOTD, map, round, time left, team counts, rules, details, admins online.
  Actions: copy address, add to favorites.
  NEW top block "About AAO285": banner image, idea text (strings.json), Discord invite and useful links from one config
  (`AAO_LINKS` in `prototype/data.js`). Action NEW `openUrl(url)`: open in the system browser.
- Match stats: time played / alive, rounds, survived and won / lost, objectives captured, deaths while capturing,
  grenades thrown / hit, shots fired / hit per weapon group; plus your own Score row values (score, goals, leader, enemy, KIA, ROE, honor).
- Help: static texts + rank ladder (`ranks.json`, from aao285.gg).

## Favorite server

- `isFavorite` for the current server address: read from the signed-in account's launcher favorites when the menu opens.
- Action `addFavoriteServer(address)`: adds the server to that list (aao285.gg API), the launcher server browser shows it under Favorites.
  After success the button turns grey "In favorites". If the player is not signed in, hide the button.

## Distinctions (NEW, aao285.gg account)

`distinctions: [{ type: "staff" | "army" | "tournament" | "supporter", label?: string }]` per player.
`staff.label` = role (Founder, Moderator…), `tournament.label` = event name (one entry per won tournament). `army` is set only by staff after verification.
Missing or empty → no icon. Unknown type → ignore.
