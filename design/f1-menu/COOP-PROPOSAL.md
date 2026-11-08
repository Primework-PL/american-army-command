# Co-op F1 menu: proposal (MAC, 8 Nov 2026, for the owner's OK)

Owner (8 Nov): "jak już zrobisz classic i deathmatch, to można już pomyśleć nad nowym designem na co-op".
Our Co-op server (pl2, `AAC_KIND=coop`, SF Snake Plain) is players against AI soldiers. Same look as classic and
deathmatch (colours, 0.75 see-through, header strips, fonts); what changes is what the tabs show.

## What is different in co-op

- One human side. The AI side has no names worth listing: it becomes a counter, not a table.
- The goal is the mission (objectives, enemies left), not beating the other team.
- Everyone plays together: the stats that matter are team stats (objectives, enemies down, losses).

## Score (F1)

```
+------------------------------------------------------------------------------------------+
| [logo] CO-OP | SF SNAKE PLAIN                                              12:40          |
|        AAO285.gg | Coop · play.aao285.gg:1728 · players vs AI              Time left      |
| YOUR UNIT  Alive 5 / 6                 MISSION  Objectives 1 / 3 · Enemies left 14 / 30   |
| [====== objective progress bar (gold) ======]  [===== enemies down bar (green) =====]     |
| # | CLASS | HONOR | PLAYER            | SCORE | GOALS | ENEMY | KIA | ROE | PING        |
| 1 | R     |  77 ^ | H.Blacksmith      |   130 |    50 |    80 | -20 |   0 |    5        |
| ...                                                                                       |
| ENEMY FORCES  OPFOR  alive 14 · down 16 (no names, no rows)                               |
| SPECTATORS ...                                                     Click a player ...     |
+------------------------------------------------------------------------------------------+
```

- Rows: only the human side, sorted by score; the place number like deathmatch (the best co-op player is shown,
  but no gold / silver / bronze: it is a team game).
- The AI side is one line ("Enemy forces"), alive / down, from the server (bots are known to aa-server).

## Weapon class (F2)

Unchanged from classic (squad, fireteams, slots, padlocks): co-op uses the real squad structure.

## Team (F3) becomes "Mission"

One band (not two): header strip "MISSION · SF Snake Plain", the briefing on the left (full height), the unit roster on
the right (2 columns, open slots), status + one button **Join the mission** / **✓ Joined**, then Spectate. No
"switch team" (the AI side cannot be joined).

## Map (F5)

Same as classic + objective states in colour (taken green, contested gold, not taken grey) and an "Enemies left" line.

## Server info / Match stats / Help

- Server info: Mode "Co-op mission, players vs AI", AI count, difficulty if the server sets one.
- Match stats: new tiles "Enemies neutralized (team)" and "Mission objectives", your own Accuracy table unchanged.
- Help: a short co-op block (no friendly fire on AI allies, revive / medic rules as on the server).

## Data needed from the game server (aa-server, like deathmatch's streak)

- Which team is human, AI alive / total per round (bots: PRI.bBot), objectives taken / total.
- Written into AAOGameState (`bCoop`, `AIAlive`, `AITotal`, `ObjTaken`, `ObjTotal`), replicated, so the original
  ArmyOps.exe shows it too.

## Open questions for the owner

1. "Mission" instead of "Team" for F3 on co-op: OK?
2. Place numbers in the co-op table: yes / no?
3. Should the enemy line show the AI kill count per player (who killed the most AI)? The ENEMY column already does.

## Owner's answers (8 Nov, 20:20)

1. F3 stays "Team" (original name), not "Mission".
2. No place numbers in the co-op table.
3. Asked what it means: explained (top AI killer on the "Enemy forces" line, e.g. "Top: zibi 12"); waiting for yes / no.
