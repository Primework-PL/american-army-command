# Data for the player card and voice indicators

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
| avatarUrl | avatar image (optional); bind to authenticated account, refresh on change/removal | existing launcher soldier image (`default-avatar.jpg`), per owner amendment |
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
