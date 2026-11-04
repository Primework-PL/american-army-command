# AAO285 competitive system: ranked matchmaking, Elo, seasons

The owner asked (2026-11-03) for a FACEIT-style competitive system on play.aao285.gg:

- ranked matches through matchmaking ("Find match") in 5v5, 4v4 and 1v1
- a ready check with a 20-second accept window and countdown music
- a lobby, map pools per mode, and a map veto
- Elo with levels, seasons and match stats
- a game server started for every match and locked to that match's players

The community pointed to aadrama.com.

The MVP is built and tested locally (section 12). Nothing is deployed yet.

Code:

- `work/input-probe/matchmaking.py` (tests: `test-matchmaking.py`)
- `work/input-probe/match-mode.mjs` (game server side)
- `work/input-probe/launcher/matchmaking.mjs`, `matchmaking.css` and `matchmaking-strings.json` (tests: `test-matchmaking-ui.mjs`)
- the Tracker "Ranked" tab in `launcher/tracker-ui.mjs`
- admin routes in `admin.py`
- two actions in the root helper `deploy/aac-control.py`

## 1. Research

### aadrama.com

Pages fetched on 2026-11-03. The Scrim and King of the Hill pages need a sign-in, so their flow was read from the site's own UI texts.

- **Scrims.** Someone creates a lobby, players ready up, and a scrim expires after 20 minutes if it does not start. Teams are made one of three ways:
  - "Skill Based": balanced by Elo, "100 random splits, best balance wins"
  - Random
  - Captains: the creator picks 2 captains, who draft in a snake pick
- **Maps in scrims.** One of three ways:
  - one fixed map
  - a weighted random map from a tiered pool (about 2/3 tier 1)
  - a vote: 4 maps are drawn and players vote while readying; a tie is a coin flip
- **Reroll and sides.** Players can vote to reroll the teams or the map. The team with the lower average Elo "gets the easiest side first".
- **Results.** Participants press End Game and then Submit Final Score. "Score will be finalized when 2 players submit the same score." Kills and deaths are attached by linking the server tracker's session IDs.
- **Filters.** Team sizes All / 4v4 / 5v5 / 6v6 / 7v7 / 8v8, and periods 7d / 30d / 90d / all / custom.
- **Elo.** The Elo page offers Cumulative (lifetime), Season 2 and Season 1 views, per map and per team size. Its columns are Elo, 7-day change, games, W-L-D and win %, so draws exist.
  - The formula, K-factor, start value and season rules are **not documented**.
  - The top players sit at about 1300-1526 after 100+ games.
- **King of the Hill** is "preset-map team fights": you start on team A, teammates join your side and challengers fill the other side. It keeps a separate team Elo for 1v1, 2v2 and 3v3, where the same roster shares one rating. **"1v1 is Pool Day only."**
- **Abuse handling.** The only measure visible is the badges, such as "Rage Quit", which is awarded by hand to early leavers.

### FACEIT (CS2)

From the official help center.

- **Levels by Elo:**

  | Level | Elo |
  |---|---|
  | 1 | 100-500 |
  | 2 | 501-750 |
  | 3 | 751-900 |
  | 4 | 901-1050 |
  | 5 | 1051-1200 |
  | 6 | 1201-1350 |
  | 7 | 1351-1530 |
  | 8 | 1531-1750 |
  | 9 | 1751-2000 |
  | 10 | 2001+ |

  The top 1000 players at level 10 are "Challenger". The Elo floor is 100 and new players start at 1000.
- **Elo per match** depends on the team's expected chance to win. FACEIT publishes no fixed range.
- **Accept timer.** Not officially documented; third parties say about 30 s. Missing it cancels the match, and repeated misses give a cooldown.
- **Connecting.** Players have 3 minutes to join the server, otherwise it is a no-show and the match is cancelled.
- **Leavers.** A player disconnected for more than 5 minutes in total is a leaver. Leavers and no-shows count on one penalty index over a rolling 30 days. The first offence is 30 minutes and later ones escalate.
  - A leaver whose team loses takes **twice the Elo loss**.
  - A leaver whose team wins gets **half the gain**.
- **Captains** are chosen by subscription, then highest Elo, then largest party. Teams come from the matchmaker.
- **Veto.** Captains ban one map at a time until one is left. Leagues give 30 s per ban, and a timeout means a random ban.
- **Parties.** No limit in the standard queue. Super and premium queues allow at most 2 players within **400 Elo** of each other.
- **Seasons** last about 4 months and end with a soft reset.

### ESL ladders

ESL Play has closed and its competitions moved to FACEIT. The surviving ladder rules:

- Everyone starts at 1000 points.
- Players enter their own results.
- Disputes go to admins through a protest ticket.
- Penalty points are given for no-shows and fake results.

### What we take

From FACEIT:

- the queue, accept, lobby, captain veto and server flow
- the 1000 start, the 100 floor and the 1-10 levels (with our own insignia)
- escalating cooldowns
- the leaver rule (2× loss, ½ gain)
- seasons with a soft reset

From aadrama:

- Elo-balanced teams
- team sizes 4v4 / 5v5 and the 1v1 duel
- draws as a result
- per-season and per-mode boards
- the lower-Elo team gets the first advantage (for us, the first ban)

Unlike aadrama, results are **server-authoritative**. The game server reports the score with a per-match key, so there is nothing for players to submit or dispute.

## 2. Modes and match format

| Mode | Team | Rounds (first to) | Round time | Pool |
|---|---|---|---|---|
| 1v1 | 1 | 7 (4) | 3 min | small maps |
| 4v4 | 4 | 9 (5) | 4 min | team maps |
| 5v5 | 5 | 9 (5) | 4 min | team maps |

The match ends when one team has more than half the rounds, or when all rounds have been played. Round wins are `TeamInfo.Score` counted from the moment every player is in.

The engine's own `RoundsPerMatch` is set to rounds + 10, so the engine never ends or restarts the match by itself.

`AAC_MM_ROUNDS` and `AAC_MM_TIME_LIMIT` shorten matches for local tests only.

## 3. Map pools

Only maps that really run on our dedicated server and in browser clients are in the live pool. The status of each map is the `MAPS` table in matchmaking.py.

| Map | Status | Evidence |
|---|---|---|
| Urban_Assault | **confirmed** | Dedicated server + 2 browser players: spawn, move, shoot, rounds (DEVICE-LOG 2026-11-03) |
| SFSnakePlain | **confirmed** | Runs on our servers (coordinator). Free roam in the browser hit a stack overflow on 2026-11-03: re-check a client join. |
| Tunnel, Insurgent_Camp, Pipeline, Rummage, Radio_Tower, Bridge, Weapons_Cache, MOUT_McKenna, HQ_Raid, JRTC_Farm, SFDockside, FLS, Mountain_Pass | testing | Free roam loads in the browser (preload list recorded); no dedicated-server match verified yet |
| Border, Canyon, Dusk, District, ES2*, Interdiction, River_Basin, Steamroller, Swamp_Raid, SFPCR, SFHospitalSE, Recruiting_Station … | not in a pool | Free roam fails on HEAD (untranslated function, allocator, stack, longjmp: DEVICE-LOG) |

Pools per mode, in matchmaking.py `POOLS`:

- **1v1:** Urban_Assault, SFSnakePlain + testing Tunnel, Insurgent_Camp, Pipeline, Rummage, Radio_Tower.
- **4v4:** Urban_Assault, SFSnakePlain + testing Bridge, Weapons_Cache, MOUT_McKenna, HQ_Raid, JRTC_Farm, SFDockside.
- **5v5:** the same as 4v4, plus FLS and Mountain_Pass.

How the pool works:

- By default only confirmed maps are active, so the live veto is one ban between Urban Assault and SF Snake Plain.
- `AAC_MM_TESTING_MAPS=1` adds the testing maps, for staff test nights. The lobby tags them "Test map".
- **Pool Day** (the community's 1v1 map at aadrama) is not part of 2.8.5. Once its package is in the game root and verified on a server, add it to `MAPS` and `POOLS['1v1']`.
- To promote a testing map: run a local dedicated server on it with two browser players (as on 2026-11-03), then set it to `confirmed`.

## 4. Flow

1. **Queue.** A player (or a party leader) presses Find match on a mode card. Matching rules:
   - A queue entry is a party with the average MMR of its members.
   - The matcher takes the oldest entry as the anchor and fills 2 × team size from entries within an Elo window: 100 + 10 per second waited, +400 for players requeued at the front.
   - Parties stay together.
   - Teams are split by brute force over the entries to the closest average MMR (`best_split`).
   - Queue bar on every screen: timer, Cancel, Open.
2. **Ready check (20 s).** Everyone gets the Match found window:
   - big ACCEPT, a 20 s ring and one dot per player
   - countdown music synthesized with WebAudio (original): a drone through a rising filter, a kick and ticks at 96 → 176 BPM, and a two-note sting
   - the music plays at master × music volume and stops on accept
   - When all accept, the match is created.
   - On a decline or a timeout, whoever did not accept gets a cooldown, and the accepted entries go back **to the front** with their original wait time.
3. **Lobby and veto.** The window shows:
   - Team A / Team B with flag, level insignia, Elo and the captain (★ = highest Elo in the team; nobody in 1v1)
   - the pool as picture tiles (launcher/assets/maps)

   How the veto runs:
   - The team with the **lower average Elo bans first**, then the teams alternate.
   - Each turn has 15 s (`AAC_MM_BAN_SECONDS`). When it runs out, the server bans a random map.
   - The last map left is played.
4. **Server.** Once the map is set, the match gets a game password (10 hex) and a match key (32 hex), and a reserved server is allocated (section 6).
   - The lobby shows "Starting the match server…" until the server is published on the relay.
   - **Connect** then joins it with the password, through the usual `launchGame` with `joinPassword`.
   - Native PC players get the console line `open <host>:<port>?password=<pw>` (section 7).
5. **Live.** match-mode.mjs on the server:
   - puts every player on his match team
   - kicks everyone else
   - once all players are in, cuts the round to 10 s and counts from the next round ("Ranked match live: first to N round wins")
6. **Result.** The server posts the score, and each player's kills, deaths, score and presence, to `POST /api/mm/server/<id>`.
   - Elo is updated.
   - The launcher shows Victory / Defeat / Draw with the score, the Elo change and both teams.
   - The server is stopped 90 s later.

## 5. Elo

- **Rating.** Standard Elo. Team rating = average MMR. E = 1 / (1 + 10^((Rb − Ra)/400)). S = 1 for a win, 0.5 for a draw, 0 for a loss.
- **Change per player:** round(K × (S − E)). A win is at least +1 and a loss at least −1.
- **K by rated matches in the mode:**

  | Rated matches | K |
  |---|---|
  | 0-9 (placement) | 50 |
  | 10-29 | 40 |
  | 30+ | 32 |

  Equal teams therefore move 25 / 20 / 16 points.
- **Start and floor.** Everyone starts at 1000 (level 4); the floor is 100.
- **Visible level vs MMR.** During the first 10 matches (placement) the level and Elo are hidden: the cards show "3 / 10" and the boards list only placed players. The hidden MMR is used for matching from the first match.
- **Ratings are per mode** (1v1, 4v4 and 5v5 are separate) **and per season.**
- **Leavers.** A player who is not present at the end takes twice the loss (or half the gain) and a 30-minute cooldown. His team gets no refund.
- **Decay** is not implemented. Option for later: −10 per week after 4 weeks without a ranked match, never below 1000, shown as "inactive".
- **Margin of victory** is not used. Option for later: a factor of 1 + 0.05 per round of difference.

### Penalties

| Event | Cooldown |
|---|---|
| decline or no accept | 1st in 24 h: 1 min · 2nd: 5 min · 3rd: 15 min · 4th: 60 min · more: 2 h |
| no-show | 30 min |
| leave | 30 min |

- **No-show:** not on the server within `AAC_MATCH_JOIN_SECONDS` (default 300 s; browser map loads take a minute or more, so FACEIT's 3 min would be too tight). The match is cancelled and nobody's Elo changes.
- **Forfeit:** if a team has had nobody on the server for 120 s, it forfeits.

## 6. Seasons

- The store keeps `season` and a list of `seasons` [{id, name, start, end}]. Ratings are keyed by season.
- **New season.** Admin `POST /api/admin/season` {name, soft} needs a step-up.
  - The soft reset is r = 1000 + (r − 1000) / 2 with the match count set to 0, so everyone plays placement again from a nearer start.
  - `soft:false` resets everyone to 1000.
- Old seasons stay readable: the Tracker has a season picker.
- Suggested length: 3-4 months, as on FACEIT.

## 7. Server allocation and locking

The interface in matchmaking.py is `allocate(match) -> {id, name, ...}` and `release(match)`.

### PoolAllocator (production)

- **Reserved ids.** The servers are `mm1..mm4` (`AAC_MM_SERVERS`), on the existing `aac-game@` template.
- **Request.** The launcher process (user aac) drops a request into `/opt/aac/control/`, the same channel the admin console uses. The root helper **aac-control** handles two new actions, which accept only `mm[0-9]{1,2}` ids:
  - `match`: validates every value, rewrites `/opt/aac/servers/mmN.env` from scratch (old file unlinked, `O_EXCL|O_NOFOLLOW`, root:aac 0640) and runs `systemctl restart aac-game@mmN`.
  - `matchstop`: `systemctl stop aac-game@mmN`.

  No sudoers rule is needed. The values in the .env:
  - `AAC_MAP`, `AAC_NAME` = "AAO285.gg | Ranked 5v5 #N"
  - `AAC_MATCH_ID`, `AAC_MATCH_KEY`, `AAC_GAME_PASSWORD`
  - `AAC_TIME_LIMIT`, `AAC_ROUNDS`, `AAC_TEAM_SIZE`, `AAC_MAX_PLAYERS`
  - `AAC_CONTROL_PORT` = 18810 + N
- **Startup and timeouts.**
  - The server is found once it publishes on the relay with `{"match": id}`.
  - If it is not up in 240 s (`AAC_MM_SERVER_WAIT`), the match is cancelled with no penalties.
  - It is stopped 90 s after the result (`AAC_MM_RELEASE_AFTER`).
  - A live match with no result after 2 h is cancelled.
- **Saved settings.** A match server ignores the saved admin settings (`/opt/aac/servers/mmN.json`). Its map and name come only from the match.

### LocalAllocator (development, `AAC_MM_ALLOCATOR=local`)

- Starts `node aa-server.mjs` itself with the same environment.
- Logs go to `<data>/match-logs/match-<id>.log`.
- `AAC_MM_RELAY` and `AAC_MM_LAUNCHER` point it at the local launcher.

### StubAllocator (`stub`)

- No server: the match goes "live" at once without an address. For tests and UI work.

### Choosing the allocator

The default is `pool` when `/opt/aac/servers` exists, otherwise `stub`. Set `AAC_MM_ALLOCATOR` to choose.

### Locking

- **Password.** `[Engine.AccessControl] GamePassword`. The launcher passes it for the match's players only, and `/api/mm/state` gives the password only to them.
- **Roster.** match-mode.mjs kicks:
  - any name that is not in the match
  - any browser or desktop player whose relay identity (`/api/game/identity`) is another account
- **Teams.** The engine's `MaxPlayers` = 2 × team size and `MaxTeamSize` = team size. Players are moved back to their match team if they switch.
- **Hidden.** Match servers are left out of the public `/api/servers` list. Our own servers still see them when they send the server key, which the class lookup needs for "(Official Server)".

### Cross-play (owner, 2026-11-03)

Browser, desktop-launcher and native PC players share the same queues and the same match servers.

- **Native ports.** Each `mmN` publishes its own public game ports through the relay's `portMap` (native-ports.mjs, the same rule as the public servers pl1 1716/1717/8777 and pl2 1718/1719/8778), so it does not clash with them:
  - game port 1718 + 2N
  - query port 1719 + 2N
  - 8778 + N

  For mm1 that is 1720, 1721 and 8779 (mm5: 1728, 1729, 8783). All of these are inside the open firewall ranges.
- **Native identity.** Native clients have no launcher session, so they are admitted by roster name + password (identity `native: true`). This is weaker than the browser check; see section 9.
- **Platform field.** The queue entry keeps a `platform` field (browser / desktop / native / mobile). Matching does not use it; it is there for a possible "mobile only" queue later.

## 8. Data model (`aa-matchmaking.json`, mode 600, atomic writes)

```
season: 1
seasons: [{id, name, start, end}]
ratings: {season: {mode: {accountId: {r, n, w, l, d, peak, last}}}}
matches: {id: {id, season, mode, status (veto|starting|live|finished|cancelled|void), created, teams [[ids],[ids]],
               captains, avg, mmr {id: r}, pool, bans [{map, team, auto, at}], turn, turnDeadline, map, rounds, timeLimit,
               serverKey, password, server {id, name, address, native}, result {score, winner, stats {id: {kills,
               deaths, score, present}}, reason}, elo {id: delta}, events [[ts, text]], endedAt, reason}}
penalties: {accountId: {events [[ts, kind]], until, reason}}
next: next match id
```

- Matches are keyed by account id, so name changes don't matter.
- Finished matches are kept up to 5000; the oldest are trimmed after that.
- Queues, parties and ready checks are in memory only. A restart empties the queues, but matches survive.

## 9. API

Player endpoints (session cookie). POSTs go through the shared cross_site check.

| Endpoint | Purpose |
|---|---|
| `GET /api/mm/state` | The poll: modes with your rating, status idle / queued / ready / match, your party and invites, your penalty, and the last match for 10 min |
| `POST /api/mm/queue` {mode, platform} | Start searching |
| `POST /api/mm/leave` | Stop searching |
| `POST /api/mm/accept` {id} | Accept a ready check |
| `POST /api/mm/decline` {id} | Decline a ready check |
| `POST /api/mm/ban` {match, map} | Ban a map in the veto |
| `POST /api/mm/party/invite` {player} | Invite a player to your party |
| `POST /api/mm/party/accept` {leader} | Accept a party invitation |
| `POST /api/mm/party/decline` {leader} | Decline a party invitation |
| `POST /api/mm/party/leave` | Leave your party |
| `POST /api/mm/party/kick` {player} | Remove a player from your party |
| `GET /api/mm/history/<name>` | A player's ratings and his last 20 ranked matches (jacket) |

Public endpoint:

- `GET /api/stats/ranked?mode=&season=&page=` is the leaderboard. It is under /api/stats/, so the website gets it through the existing nginx CORS block.

Game server endpoints (official key `X-Tracker-Key` + `X-Match-Key`):

- `GET /api/mm/server/<id>` returns the roster with teams, the rounds and the time limit.
- `POST /api/mm/server/<id>` {event: live | result | noshow | abandoned, score, players, present, reason} reports the match.
- These paths are exempt from the cross_site check (non-browser callers).

Admin endpoints (admin.aao285.gg):

| Endpoint | Purpose |
|---|---|
| `GET /api/admin/matches?status=active\|finished\|cancelled\|void&q=` | Match list |
| `POST /api/admin/match/<id>/cancel` {reason} | Cancel a match |
| `POST /api/admin/match/<id>/void` {reason, code} | Void a match; step-up, and the Elo is reverted |
| `POST /api/admin/season` {name, soft, code} | Start a new season (step-up) |

Every admin action goes to the audit log as `match.cancel`, `match.void` or `season.new`.

## 10. Anti-cheat and integrity

- **Server-authoritative results.** Only our official key plus that match's own random key can report a result, and only once. Players never post scores. A server restarted by systemd during a match cannot post a second result.
- **Locked servers.** Only official match servers (our key) are used; they are locked and not listed publicly.
- **Name lock.** Kills and deaths are attached by name only for roster players. Browser players are checked against their launcher account.
- **Native PC clients** are trusted by name + password. Risk: a match player could hand his password to someone else. Mitigations for later: per-player passwords, or a native ticket.
- **Moderation.** Admins can void a match (reverts the Elo) and cancel live matches. Banned accounts cannot queue.
- **Smurfing / boosting.** Not handled in the MVP. Ideas:
  - a minimum account age or honor to queue
  - a party Elo gap limit (FACEIT 400) for parties of 2+
  - a refund on proven cheaters (as FACEIT: the last 100 matches)

## 11. UI

- **Hub menu → Ranked (#/ranked):**
  - three mode cards: 1V1 / 4V4 / 5V5, subtitle, level insignia with a progress ring, Elo or placement n/10, record, pool thumbnails, format, number searching, Find match / Cancel + timer
  - Party panel: members, leader tag, invite by name with friends suggested, invitations
  - Levels panel: the 10 insignia with their Elo ranges
  - Recent ranked matches
- **On every screen:**
  - the queue bar
  - the Match found window
  - the lobby / veto window
  - the results window, shown once per match (localStorage `aaMmSeen`)
- **Level insignia.** Our own style: a hex shield in the tier colour (grey 1-3, olive 4-5, gold 6-7, orange 8-9, red 10 with a star), chevrons from level 4, and a progress ring to the next level.
- **Personnel jacket.** A "Ranked" side panel with each mode's Elo, level and record, plus the last matches. It is launcher only, through the `sidePanels` hook in launcher.js.
- **Tracker → Ranked tab** (launcher and aao285.gg/tracker, synced): mode switch, season picker, and columns #, player, level chip, Elo, matches, W-L-D, win %.
- **Languages.** The texts are in `launcher/matchmaking-strings.json` with all 8 UI languages. `test-matchmaking-ui.mjs` checks that every text exists in every language, that placeholders match and that no key is unused. The Tracker tab texts (tkr*) are in strings.json + i18n/*.json (test-tracker-ui.mjs).

## 12. Tested locally (2026-11-03)

- `test-matchmaking.py` covers:
  - the Elo math and levels
  - queue errors
  - decline penalties with escalation, and the front requeue
  - ready check timeout
  - a full 1v1: veto with captain turns, auto-ban, allocation, password visible only to players, match key, result, Elo ±25, history
  - release after the grace time, and void
  - a 5v5 with a party of 3, the Elo window widening, balance within 60, captains = highest Elo, lower average bans first, a leaver taking 2× the loss
  - no-show cancel, staff cancel
  - leaderboard placement filter, persistence and file mode, a soft-reset season
  - the confirmed-only pool, PoolAllocator control requests, a dict server address with the native port, no-server cancel
  - banned players, and the platform field
- **API and browser flow** (own port 18790, throwaway data, headless Chrome at 1440x900):
  - 1v1 queue → match found → accept → veto by clicks → lobby → result (Victory 4:2, +25)
  - 60 more API matches (1v1 and 4v4) to fill the leaderboard
  - a 4v4 with a party of 2
- **Real engine, two headless Chrome players** (separate browser contexts), Urban_Assault, 3 rounds of 1 minute:
  - The LocalAllocator started `aa-server.mjs` for the match. It published "AAO285.gg | Ranked 1v1 #N" (hidden from /api/servers) with the native port map (1716→1720) and fetched its roster.
  - The lobby showed Server ready, and both players pressed Connect.
  - Both joined with the match password and were put on their match teams. "All players in" sent `live`, and the round was cut so counting starts with the next round.
  - A round won by elimination raised TeamInfo.Score (0:1), and the result reached the launcher (match #64).
  - The roster lock works: a browser socket carrying another account's session was kicked. That happened by accident, when two tabs shared one cookie jar.
- **Engine bugs found, not matchmaking:**
  - The browser client crashes with `[untranslated]` (guest 0x30b7230 / 0x32df950) in the death/respawn path after a `suicide` in round 2. Both clients timed out at once.
  - Because of this, a full first-to-N match could not be played to the end locally.
- **Fixed after those runs:**
  - presence now comes from connection events, not the object scan
  - the team-object score fallback is used only for a missing team
  - "everybody left" becomes `abandoned` (cancelled without penalties) instead of a forfeit

## 13. Deploy checklist

Code: rsync work/input-probe as usual. The changed files are:

- matchmaking.py
- match-mode.mjs
- aa-server.mjs, server-control.mjs
- serve-isolated.py, udp_relay.py, admin.py
- launcher/{matchmaking.mjs, matchmaking.css, matchmaking-strings.json, launcher.js, tracker-ui.mjs, tracker-ui.css, strings.json, i18n/*.json}
- launcher.html
- site/tracker (synced copies)

Root helper: `install -m 755 work/input-probe/deploy/aac-control.py /opt/aac/bin/aac-control`. It adds the `match` and `matchstop` actions.

aac-launcher environment:

- `AAC_MM_ALLOCATOR=pool` (the default when /opt/aac/servers exists)
- `AAC_PUBLIC_HOST=play.aao285.gg`
- optional `AAC_MM_SERVERS=mm1,mm2,mm3,mm4`

Then restart aac-launcher.

Servers:

- No pre-created mmN.env is needed: the helper writes it on the first match.
- `aac-game@mmN` must **not** be enabled. They are started per match, and the template's Restart=always is fine while a match runs.

Firewall: nothing to change. The mm ports 1720-1729 and 8779-8783 are inside the open 1716-1730 / 8777-8790 ranges.

CPU: each running match server is one engine (about one core at 30 ticks/s). On the 4-vCPU VDS, keep at most 2-3 match servers next to pl1/pl2, so set `AAC_MM_SERVERS=mm1,mm2` to start with.

Admin UI: admin.aao285.gg → **Ranked matches**:
- filters Active / Finished / Cancelled / Voided / All, and a search by player or match number
- teams, score, server, and the queue counts
- Cancel (reason), Void (reason + step-up) and New season (step-up)
- EN/PL

Open items:

- the SFSnakePlain client join check
- promoting testing maps
- Pool Day
- the native ticket
- decay
- notifications (DM or browser notification) when a match is found while the tab is hidden
