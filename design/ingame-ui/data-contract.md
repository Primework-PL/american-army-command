# Data the in-game screens need

Everything here already exists in the game today (the original 2.8.5 scoreboard shows it), except the
fields marked **NEW**, which come from our AAO285 account service / tracker.

## Per player (scoreboard rows, team lists, quick-view card)

| Field | Shown as | Source |
|---|---|---|
| name | Player name, truncates with … | game (PlayerReplicationInfo) |
| clanTag | muted prefix before the name, e.g. `[HT]` | **NEW** account service (fallback: none) |
| team | West (red) / East (blue) / Spectator | game |
| honor | blue number | game (already in the Class/Honor column) |
| squadRole | `SL` squad leader, `FTL` fireteam leader, none | game (class slot) |
| weaponClass | `R`, `AR`, `S` (and any other class letter the game uses) | game (class slot) |
| isMedic | red cross badge | game (medic this round) |
| isDead | ✕ in first column, row at 55 % opacity | game (KIA this round) |
| score, goals, leader, enemy, kia, roe, ping | numeric columns, same values as today | game |
| isAdmin | gold `ADMIN` tag | game admin flag, or **NEW** account role |
| isLocalPlayer | gold row + `YOU` tag | game |
| rank | insignia 22 px next to honor | **NEW** aao285.gg API: total ranked score → `ranks.json` |
| country | flag 18×12 px | **NEW** account country (fallback: no flag) |

If a NEW field is missing, hide that element. Never invent values.

## Per team
name, players x / max, alive count, rounds won (big number in the team badge), sum of scores.

## Header / server
game type (Assault), map name, server name, address:port, honor-enabled flag, round x of y, time left.
Optional warning strip when scoring will not count (other team empty), text from the game.

## Weapon class
squad structure (squad command + fireteams A–D with their slots and class letters), occupant per slot,
your slot, slot restrictions (e.g. sniper needs marksman qualification), unassigned players
(name, honor, score, time), Request medic class (bool), Weapon loadout set (1–5).

## Team select
per team: name, players x/max, rounds won, briefing text from the map, member names, join allowed / full,
your current team. Actions: Join, Auto select, Spectate.

## Map / Server info / Match stats / Help
Map overhead image + grid + objective list from the map. Server rules and details from the server.
Match stats: the same counters the game already shows (shots fired/hit per weapon group, grenades thrown/hit,
time played/alive, rounds started/survived and won/survived and lost, objectives captured, deaths while capturing).
